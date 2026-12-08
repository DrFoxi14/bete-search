// IDSR · port C++17 · STRATUL 4 — intrarea: contractul nucleului Stratului 3 (JSON) și metrul cerut.
// Citire strictă: Stratul 4 nu completează și nu repară G; ce lipsește sau se contrazice e o eroare a cererii.
#include <algorithm>
#include <cmath>
#include <map>
#include <set>
#include <stdexcept>
#include <string>

#include "brain.hpp"

namespace brain {

namespace {

[[noreturn]] void bad(const std::string& m) { throw std::runtime_error("G (contractul nucleului): " + m); }

const JV& need(const JV& o, const char* k, const std::string& at) {
	if (o.kind != JV::Obj) bad(at + " trebuie să fie un obiect");
	const JV* v = o.get(k);
	if (!v) bad("lipsește " + at + "." + k);
	return *v;
}
int toInt(const JV& v, const std::string& at) {
	if (v.kind != JV::Num || v.n != std::floor(v.n) || std::fabs(v.n) > 2147483647.0) bad(at + " trebuie să fie un întreg");
	return (int)v.n;
}
int intOf(const JV& o, const char* k, const std::string& at) { return toInt(need(o, k, at), at + "." + k); }
double numOf(const JV& o, const char* k, const std::string& at) {
	const JV& v = need(o, k, at);
	if (v.kind != JV::Num || !std::isfinite(v.n)) bad(at + "." + k + " trebuie să fie un număr finit");
	return v.n;
}
const JV& arrOf(const JV& o, const char* k, const std::string& at) {
	const JV& v = need(o, k, at);
	if (v.kind != JV::Arr) bad(at + "." + k + " trebuie să fie un tablou");
	return v;
}
std::vector<int> intsOf(const JV& o, const char* k, const std::string& at) {
	std::vector<int> r;
	const JV& a = arrOf(o, k, at);
	for (size_t i = 0; i < a.a.size(); i++) r.push_back(toInt(a.a[i], at + "." + k + "[" + std::to_string(i) + "]"));
	return r;
}
std::string at(const char* list, size_t i) { return std::string(list) + "[" + std::to_string(i) + "]"; }

} // namespace

In fromJSON(const JV& G) {
	if (G.kind != JV::Obj) bad("trebuie să fie un obiect");
	In in;
	std::set<int> staffIds;
	const JV& st = arrOf(G, "staves", "G");
	for (size_t i = 0; i < st.a.size(); i++) {
		const int id = intOf(st.a[i], "id", at("staves", i));
		if (!staffIds.insert(id).second) bad("portativul " + std::to_string(id) + " apare de două ori");
		in.staves.push_back(id);
	}
	const auto knownStaff = [&](int s, const std::string& where) { if (!staffIds.count(s)) bad(where + ": portativul " + std::to_string(s) + " nu există"); };

	std::set<int> barIds;
	const JV& bl = arrOf(G, "barlines", "G");
	for (size_t i = 0; i < bl.a.size(); i++) {
		const JV& b = bl.a[i];
		const std::string w = at("barlines", i);
		IBar o;
		o.id = intOf(b, "id", w);
		if (!barIds.insert(o.id).second) bad("bara " + std::to_string(o.id) + " apare de două ori");
		o.staves = intsOf(b, "staves", w);
		for (int s : o.staves) knownStaff(s, w);
		const JV& u = need(b, "u", w);
		if (u.kind != JV::Obj) bad(w + ".u trebuie să fie un obiect (portativ → u)");
		for (int s : o.staves) {
			const JV* x = u.get(std::to_string(s));
			if (!x) bad(w + ".u nu are poziția pe portativul " + std::to_string(s));
			if (x->kind == JV::Null) o.uNull.push_back(s);
			else if (x->kind == JV::Num && std::isfinite(x->n)) o.u.emplace_back(s, x->n);
			else bad(w + ".u[" + std::to_string(s) + "] trebuie să fie un număr sau null");
		}
		for (const auto& kv : u.o) {
			bool incident = false;
			for (int s : o.staves) if (std::to_string(s) == kv.first) incident = true;
			if (!incident) bad(w + ".u dă o poziție pe portativul " + kv.first + ", care nu e în staves");
		}
		in.bars.push_back(std::move(o));
	}

	std::map<int, size_t> stemAt, headAt;
	const JV& sm = arrOf(G, "stems", "G");
	for (size_t i = 0; i < sm.a.size(); i++) {
		const JV& s = sm.a[i];
		const std::string w = at("stems", i);
		IStem o;
		o.id = intOf(s, "id", w);
		if (stemAt.count(o.id)) bad("tija " + std::to_string(o.id) + " apare de două ori");
		o.staff = intOf(s, "staff", w); knownStaff(o.staff, w);
		o.u = numOf(s, "u", w);
		const JV& d = need(s, "dir", w);
		if (d.kind == JV::Null) o.dir = 0;
		else if (d.kind == JV::Str && d.s == "sus") o.dir = 1;
		else if (d.kind == JV::Str && d.s == "jos") o.dir = 2;
		else bad(w + ".dir trebuie să fie \"sus\", \"jos\" sau null");
		o.heads = intsOf(s, "heads", w);
		o.beams = intsOf(s, "beams", w);
		o.beamCount = intOf(s, "beamCount", w);
		if (o.beamCount < 0) bad(w + ".beamCount negativ");
		const JV& al = arrOf(s, "alternatives", w);
		for (size_t k = 0; k < al.a.size(); k++) {
			const JV* bc = al.a[k].kind == JV::Obj ? al.a[k].get("beamCount") : nullptr;
			if (!bc) continue;
			const int c = toInt(*bc, w + ".alternatives[" + std::to_string(k) + "].beamCount");
			if (c < 0) bad(w + ".alternatives: beamCount negativ");
			if (c != o.beamCount && std::find(o.altBeamCounts.begin(), o.altBeamCounts.end(), c) == o.altBeamCounts.end()) o.altBeamCounts.push_back(c);
		}
		stemAt[o.id] = in.stems.size();
		in.stems.push_back(std::move(o));
	}
	const JV& hd = arrOf(G, "heads", "G");
	for (size_t i = 0; i < hd.a.size(); i++) {
		const JV& h = hd.a[i];
		const std::string w = at("heads", i);
		IHead o;
		o.id = intOf(h, "id", w);
		if (headAt.count(o.id)) bad("capul " + std::to_string(o.id) + " apare de două ori");
		o.staff = intOf(h, "staff", w); knownStaff(o.staff, w);
		o.u = numOf(h, "u", w);
		const JV& hol = need(h, "hollow", w);
		if (hol.kind != JV::Bool) bad(w + ".hollow trebuie să fie boolean");
		o.hollow = hol.b;
		o.stems = intsOf(h, "stems", w);
		const JV& al = arrOf(h, "alternatives", w);
		for (const auto& a : al.a) {
			const JV* f = a.kind == JV::Obj ? a.get("fill") : nullptr;
			if (!f) continue;
			if (f->kind != JV::Str || (f->s != "gol" && f->s != "plin")) bad(w + ".alternatives: fill trebuie să fie \"gol\" sau \"plin\"");
			if ((f->s == "gol") != o.hollow) o.altFill = true;
		}
		headAt[o.id] = in.heads.size();
		in.heads.push_back(std::move(o));
	}
	// legăturile cap ↔ tijă: aceleași din ambele părți
	for (const auto& s : in.stems) for (int h : s.heads) {
		auto it = headAt.find(h);
		if (it == headAt.end()) bad("tija " + std::to_string(s.id) + " numește capul " + std::to_string(h) + ", care nu există");
		const auto& hs = in.heads[it->second].stems;
		if (std::find(hs.begin(), hs.end(), s.id) == hs.end()) bad("tija " + std::to_string(s.id) + " numește capul " + std::to_string(h) + ", dar capul nu numește tija");
	}
	for (const auto& h : in.heads) for (int s : h.stems) {
		auto it = stemAt.find(s);
		if (it == stemAt.end()) bad("capul " + std::to_string(h.id) + " numește tija " + std::to_string(s) + ", care nu există");
		const auto& sh = in.stems[it->second].heads;
		if (std::find(sh.begin(), sh.end(), h.id) == sh.end()) bad("capul " + std::to_string(h.id) + " numește tija " + std::to_string(s) + ", dar tija nu numește capul");
	}
	const JV& bg = arrOf(G, "beamGroups", "G");
	for (size_t i = 0; i < bg.a.size(); i++) {
		if (bg.a[i].kind != JV::Arr) bad(at("beamGroups", i) + " trebuie să fie un tablou de tije");
		std::vector<int> g;
		for (size_t k = 0; k < bg.a[i].a.size(); k++) {
			const int s = toInt(bg.a[i].a[k], at("beamGroups", i));
			if (!stemAt.count(s)) bad(at("beamGroups", i) + ": tija " + std::to_string(s) + " nu există");
			g.push_back(s);
		}
		in.beamGroups.push_back(std::move(g));
	}
	const JV& sg = arrOf(G, "signals", "G");
	for (size_t i = 0; i < sg.a.size(); i++) {
		const JV& s = sg.a[i];
		const std::string w = at("signals", i);
		const JV& k = need(s, "kind", w);
		if (k.kind != JV::Str) bad(w + ".kind trebuie să fie un șir");
		ISignal o;
		o.kind = k.s;
		if (s.get("stems")) o.stems = intsOf(s, "stems", w);
		if (s.get("heads")) o.heads = intsOf(s, "heads", w);
		// grindă-ambiguă DEFINEȘTE o variabilă a Stratului 4: tijele ei trebuie să existe și să-și declare citirea cealaltă
		// (alternatives[].beamCount) — un semnal fără ele ar fi un contract care se contrazice
		if (o.kind == "grindă-ambiguă") {
			if (o.stems.empty()) bad(w + ": grindă-ambiguă fără tije");
			for (int sid : o.stems) {
				auto it = stemAt.find(sid);
				if (it == stemAt.end()) bad(w + ": grindă-ambiguă numește tija " + std::to_string(sid) + ", care nu există");
				if (in.stems[it->second].altBeamCounts.empty()) bad(w + ": grindă-ambiguă numește tija " + std::to_string(sid) + ", care nu are alternatives[].beamCount");
			}
		}
		in.signals.push_back(std::move(o));
	}
	// tupletele EXPLICITE (cheie opțională: Stratul 3 nu le dă încă; când apar, sunt fapte de cerneală — cifră, paranteză)
	if (const JV* tp = G.get("tuplets")) {
		if (tp->kind != JV::Arr) bad("G.tuplets trebuie să fie un tablou");
		for (size_t i = 0; i < tp->a.size(); i++) {
			const JV& t = tp->a[i];
			const std::string w = at("tuplets", i);
			ITuplet o;
			o.stems = intsOf(t, "stems", w);
			if (o.stems.empty()) bad(w + ": tuplet fără tije");
			for (int sid : o.stems) if (!stemAt.count(sid)) bad(w + ": tija " + std::to_string(sid) + " nu există");
			o.p = intOf(t, "p", w); o.q = intOf(t, "q", w);
			if (o.p <= 0 || o.q <= 0) bad(w + ": p și q trebuie să fie întregi strict pozitivi (p în timpul lui q)");
			in.tuplets.push_back(std::move(o));
		}
	}
	return in;
}

Meter parseMeter(const JV* v) {
	Meter m;
	if (!v || v->kind == JV::Null) { m.source = "necunoscut"; return m; }
	const auto fail = [](const std::string& why) -> Meter { throw std::runtime_error("cererea: \"meter\" " + why); };
	if (v->kind != JV::Str) return fail("trebuie să fie un șir \"n/d\" (sau null)");
	const std::string& s = v->s;
	const size_t sl = s.find('/');
	if (sl == std::string::npos || sl == 0 || sl + 1 == s.size()) return fail("trebuie să aibă forma \"n/d\"");
	const auto pos = [&](const std::string& t) -> int64_t {
		if (t.empty() || t.size() > 18) fail("trebuie să aibă forma \"n/d\" cu n, d întregi pozitivi (cel mult 18 cifre)");
		int64_t x = 0;
		for (char c : t) { if (c < '0' || c > '9') fail("trebuie să aibă forma \"n/d\" cu n, d întregi pozitivi"); x = x * 10 + (c - '0'); }
		if (x <= 0) fail("trebuie să aibă n, d strict pozitivi");
		return x;
	};
	m.num = pos(s.substr(0, sl));
	m.den = pos(s.substr(sl + 1));
	m.T = Rat::of((i128)4 * m.num, (i128)m.den); // (pătrimi; poate arunca Overflow — eroare a cererii)
	m.known = true;
	m.source = "cerere";
	return m;
}

} // namespace brain
