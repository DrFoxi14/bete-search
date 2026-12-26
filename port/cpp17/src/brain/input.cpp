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
	if (const JV* sy = G.get("synth")) {
		const std::string w = "G.synth";
		if (sy->kind != JV::Obj) bad(w + " trebuie să fie obiect");
		const auto num = [&](const JV& v) { if (v.kind != JV::Num || !(v.n >= 0)) bad(w + ": un cost trebuie să fie un număr ≥ 0"); return v.n; };
		in.hasSynth = true;
		const auto reads = [&](const JV& t) {
			IReads e;
			for (const JV& r : arrOf(t, "r", w).a) {
				if (r.kind != JV::Arr || r.a.size() != 3) bad(w + "[].r trebuie să aibă [sens, steaguri, energie]");
				const int d = toInt(r.a[0], w), k = toInt(r.a[1], w);
				if ((d != 1 && d != -1) || k < 0 || k > 62) bad(w + "[].r: sens ±1, steaguri între 0 și 62");
				e.r.push_back({d == 1 ? 1 : 2, k, num(r.a[2])});
			}
			const JV& d = arrOf(t, "d", w);
			if (d.a.size() != 2) bad(w + "[].d trebuie să aibă două energii");
			if (t.get("b")) {
				const JV& b = arrOf(t, "b", w);
				if (b.a.size() != 3) bad(w + "[].b trebuie să fie [energie, niveluri, altă citire]");
				e.foot = num(b.a[0]); e.level = toInt(b.a[1], w); e.alt = num(b.a[2]);
			}
			e.dot0 = num(d.a[0]); e.dot1 = num(d.a[1]); e.none = numOf(t, "x", w);
			if (t.get("f")) { // (umplerea: energia citirii plin / gol)
				const JV& f = arrOf(t, "f", w);
				if (f.a.size() != 2) bad(w + "[].f trebuie să aibă două energii");
				e.fill = true; e.full = num(f.a[0]); e.hollow = num(f.a[1]);
			}
			return e;
		};
		for (const JV& t : arrOf(*sy, "stems", w).a) in.synth.stems[intOf(t, "id", w)] = reads(t);
		if (sy->get("cand")) for (const JV& t : arrOf(*sy, "cand", w).a) {
			ICand c; c.stem.id = intOf(t, "id", w); c.e = reads(t);
			if (c.e.r.empty()) bad(w + ".cand[] trebuie să aibă cel puțin o citire r");
			for (const JV& q : arrOf(t, "items", w).a) { if (q.kind != JV::Arr || (q.a.size() != 2 && q.a.size() != 3)) bad(w + ".cand[].items trebuie să aibă [trăsătură, id, costul ei neexplicată]"); c.left.push_back(q.a.size() == 3 ? num(q.a[2]) : 0); c.items.push_back({toInt(q.a[0], w) ? U_STROKE : U_MASS, toInt(q.a[1], w)}); }
			in.synth.cand.push_back(std::move(c));
		}
		if (sy->get("rivals")) for (const JV& t : arrOf(*sy, "rivals", w).a) {
			if (t.kind != JV::Arr || t.a.size() != 2) bad(w + ".rivals[] trebuie să fie [tijă, tijă]");
			const int a = toInt(t.a[0], w), b = toInt(t.a[1], w);
			in.synth.rivals.insert({std::min(a, b), std::max(a, b)});
		}
		if (sy->get("gaps")) for (const JV& t : arrOf(*sy, "gaps", w).a) {
			if (t.kind != JV::Arr || t.a.size() != 3 || t.a[2].kind != JV::Arr || t.a[2].a.size() != 25) bad(w + ".gaps[] trebuie să fie [tijă, tijă, 25 de energii]");
			IGap g; g.a = toInt(t.a[0], w); g.b = toInt(t.a[1], w);
			for (int k = 0; k < 25; k++) { const JV& v = t.a[2].a[(size_t)k]; g.e[k] = v.kind == JV::Num && v.n == -1 ? 1e9 : num(v); }
			in.synth.gaps.push_back(g);
		}
		if (sy->get("rest")) for (const JV& t : arrOf(*sy, "rest", w).a) {
			if (t.kind != JV::Arr || t.a.size() != 3) bad(w + ".rest[] trebuie să fie [trăsătură, id, cerneală]");
			in.synth.rest[{toInt(t.a[0], w) ? U_STROKE : U_MASS, toInt(t.a[1], w)}] = num(t.a[2]);
		}
		for (const JV& t : arrOf(*sy, "ink", w).a) {
			if (t.kind != JV::Arr || t.a.size() < 3 || t.a.size() > 4) bad(w + ".ink trebuie să aibă [trăsătură, id, cost, locul u]");
			if (t.a.size() == 4 && t.a[3].kind == JV::Num) in.synth.inkU[{toInt(t.a[0], w) ? U_STROKE : U_MASS, toInt(t.a[1], w)}] = t.a[3].n;
			in.synth.ink[{toInt(t.a[0], w) ? U_STROKE : U_MASS, toInt(t.a[1], w)}] = t.a[2].kind == JV::Num && t.a[2].n == -1 ? -1 : num(t.a[2]); // (−1: sigur un semn de ritm necitit)
		}
	}
	if (const JV* sx = G.get("strict")) { if (sx->kind != JV::Bool) bad("G.strict trebuie să fie boolean"); in.strict = sx->b; }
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
		if (s.get("dots")) { o.dots = intOf(s, "dots", w); if (o.dots < 0 || o.dots > 62) bad(w + ".dots trebuie să fie între 0 și 62"); }
		const JV& al = arrOf(s, "alternatives", w);
		for (size_t k = 0; k < al.a.size(); k++) {
			const JV* bc = al.a[k].kind == JV::Obj ? al.a[k].get("beamCount") : nullptr;
			if (!bc) continue;
			const int c = toInt(*bc, w + ".alternatives[" + std::to_string(k) + "].beamCount");
			if (c < 0) bad(w + ".alternatives: beamCount negativ");
			// (Valul 1) citirea cu steaguri a ipotezei steag-ambiguu: nu e o alegere locală — o leagă variabila semnalului
			const JV* src = al.a[k].get("source");
			if (src && src->kind == JV::Str && src->s == "steag") {
				if (o.flagAlt >= 0) bad(w + ".alternatives: două citiri cu source \"steag\"");
				if (c <= o.beamCount) bad(w + ".alternatives: citirea \"steag\" trebuie să adauge cel puțin un nivel (beamCount > " + std::to_string(o.beamCount) + ")");
				o.flagAlt = c;
				continue;
			}
			if (c != o.beamCount && std::find(o.altBeamCounts.begin(), o.altBeamCounts.end(), c) == o.altBeamCounts.end()) o.altBeamCounts.push_back(c);
		}
		if (s.get("candidate")) { // (nota candidată nu e un fapt: rămâne în afara contractului obișnuit)
			ICand* c = nullptr;
			for (auto& q : in.synth.cand) if (q.stem.id == o.id) c = &q;
			if (!c || o.heads.size() != 1) bad(w + ": o tijă candidată cere un cap și costurile ei (G.synth.cand)");
			c->stem = o;
			continue;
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
		if (h.get("chord")) { // (acordul de note întregi: fapt al producătorului; numește primul cap, fără tijă, de pe același portativ)
			o.chord = intOf(h, "chord", w);
			const auto f = headAt.find(o.chord);
			if (f == headAt.end() || !o.stems.empty() || !in.heads[f->second].stems.empty() || in.heads[f->second].chord >= 0 || in.heads[f->second].staff != o.staff || !o.hollow || !in.heads[f->second].hollow) bad(w + ".chord trebuie să numească un cap gol fără tijă, citit înainte, de pe același portativ");
		}
		if (h.get("lack")) { // (inelul fără tijă din afara portativului: liniile suplimentare care i-ar lipsi unei note întregi)
			o.lack = numOf(h, "lack", w);
			if (!(o.lack >= 0) || !o.stems.empty() || !o.hollow) bad(w + ".lack e doar pentru un cap gol fără tijă");
		}
		if (const JV* ps = h.get("pos")) { if (ps->kind != JV::Num) bad(w + ".pos trebuie să fie număr"); o.hasPos = true; o.pos = ps->n; }
		const JV& al = arrOf(h, "alternatives", w);
		for (const auto& a : al.a) {
			const JV* f = a.kind == JV::Obj ? a.get("fill") : nullptr;
			if (!f) continue;
			if (f->kind != JV::Str || (f->s != "gol" && f->s != "plin")) bad(w + ".alternatives: fill trebuie să fie \"gol\" sau \"plin\"");
			if ((f->s == "gol") != o.hollow) o.altFill = true;
		}
		if (h.get("candidate")) {
			ICand* c = nullptr;
			for (auto& q : in.synth.cand) if (q.stem.heads == std::vector<int>{o.id}) c = &q;
			if (!c) bad(w + ": un cap candidat cere tija lui candidată");
			c->head = o;
			continue;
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
	std::set<int> concurrentStems; // (H5) o tijă e numită de cel mult un semnal citire-concurentă
	std::set<int> p2bStems, flagStems, dotStems; // (Valul 1) o tijă: cel mult un steag-ambiguu și un punct-ambiguu; steagul nu stă pe o tijă cu grindă-ambiguă
	std::vector<std::pair<size_t, std::vector<std::pair<int, int>>>> hypItems; // (semnal, [(sursă, id)]) — verificate după G.unexplained
	std::vector<std::pair<size_t, std::vector<std::pair<int, int>>>> restItems; // (pauza de măsură) la fel: cerneala blocului
	std::vector<std::pair<size_t, std::vector<std::pair<int, int>>>> restSymItems; // (pauza) la fel: cerneala simbolului
	for (size_t i = 0; i < sg.a.size(); i++) {
		const JV& s = sg.a[i];
		const std::string w = at("signals", i);
		const JV& k = need(s, "kind", w);
		if (k.kind != JV::Str) bad(w + ".kind trebuie să fie un șir");
		ISignal o;
		o.kind = k.s;
		if (s.get("stems")) o.stems = intsOf(s, "stems", w);
		if (s.get("heads")) o.heads = intsOf(s, "heads", w);
		// (M3) portativ-ambiguu DEFINEȘTE o variabilă a Stratului 4: capetele, tijele și cele două portative (A — citirea
		// dată —, B) trebuie să existe; capetele sunt ale lui A în contract
		if (o.kind == "portativ-ambiguu") {
			o.staves = intsOf(s, "staves", w);
			if (o.staves.size() != 2 || o.staves[0] == o.staves[1]) bad(w + ": portativ-ambiguu cere două portative distincte (A, B)");
			for (int st : o.staves) knownStaff(st, w);
			if (!s.get("heads")) bad("lipsește " + w + ".heads");
			if (!s.get("stems")) bad("lipsește " + w + ".stems");
			if (o.heads.empty()) bad(w + ": portativ-ambiguu fără capete");
			for (int hid : o.heads) {
				auto it = headAt.find(hid);
				if (it == headAt.end()) bad(w + ": portativ-ambiguu numește capul " + std::to_string(hid) + ", care nu există");
				if (in.heads[it->second].staff != o.staves[0]) bad(w + ": portativ-ambiguu numește capul " + std::to_string(hid) + ", care nu e pe portativul A (" + std::to_string(o.staves[0]) + ")");
			}
			for (int sid : o.stems) if (!stemAt.count(sid)) bad(w + ": portativ-ambiguu numește tija " + std::to_string(sid) + ", care nu există");
		}
		// grindă-ambiguă DEFINEȘTE o variabilă a Stratului 4: tijele ei trebuie să existe și să-și declare citirea cealaltă
		// (alternatives[].beamCount) — un semnal fără ele ar fi un contract care se contrazice
		if (o.kind == "grindă-ambiguă") {
			if (o.stems.empty()) bad(w + ": grindă-ambiguă fără tije");
			for (int sid : o.stems) {
				auto it = stemAt.find(sid);
				if (it == stemAt.end()) bad(w + ": grindă-ambiguă numește tija " + std::to_string(sid) + ", care nu există");
				if (in.stems[it->second].altBeamCounts.empty()) bad(w + ": grindă-ambiguă numește tija " + std::to_string(sid) + ", care nu are alternatives[].beamCount");
				p2bStems.insert(sid);
			}
		}
		// (Valul 1) steag-ambiguu / punct-ambiguu DEFINESC o variabilă binară a Stratului 4 pe O tijă: k steaguri (nivelul
		// tijei + k) sau d puncte (×(2 − 2^−d)), ori nimic. Contractul dă numărul și cerneala care le-ar fi (items: elemente
		// din G.unexplained), NICIO durată. Steagul: tija își declară citirea cu steaguri (alternatives[] cu source "steag",
		// beamCount + k), nu are grinzi și nu e numită de grindă-ambiguă (o grindă expusă nu primește încă un nivel).
		if (o.kind == "steag-ambiguu" || o.kind == "punct-ambiguu") {
			const bool flag = o.kind == "steag-ambiguu";
			if (!s.get("stems")) bad("lipsește " + w + ".stems");
			if (!s.get("heads")) bad("lipsește " + w + ".heads");
			if (o.stems.size() != 1) bad(w + ": " + o.kind + " numește exact o tijă");
			const auto it = stemAt.find(o.stems[0]);
			if (it == stemAt.end()) bad(w + ": " + o.kind + " numește tija " + std::to_string(o.stems[0]) + ", care nu există");
			const IStem& S0 = in.stems[it->second];
			if (S0.heads.empty()) bad(w + ": " + o.kind + " pe o tijă fără capete");
			std::set<int> hs;
			for (int hid : o.heads) {
				if (!headAt.count(hid)) bad(w + ": " + o.kind + " numește capul " + std::to_string(hid) + ", care nu există");
				if (!hs.insert(hid).second) bad(w + ": capul " + std::to_string(hid) + " numit de două ori");
				if (std::find(S0.heads.begin(), S0.heads.end(), hid) == S0.heads.end()) bad(w + ": capul " + std::to_string(hid) + " nu e al tijei " + std::to_string(S0.id));
			}
			if (o.heads.empty()) bad(w + ": " + o.kind + " fără capete");
			if (flag) {
				if (hs != std::set<int>(S0.heads.begin(), S0.heads.end())) bad(w + ": steag-ambiguu trebuie să numească exact capetele tijei lui");
				o.flags = intOf(s, "flags", w);
				if (o.flags < 1 || o.flags > 62) bad(w + ".flags trebuie să fie între 1 și 62");
				if (!flagStems.insert(S0.id).second) bad(w + ": tija " + std::to_string(S0.id) + " e numită de două ori de steag-ambiguu");
				if (!S0.beams.empty() || !S0.altBeamCounts.empty()) bad(w + ": steag-ambiguu pe tija " + std::to_string(S0.id) + ", care are grinzi sau o grindă expusă");
				if (S0.flagAlt != S0.beamCount + o.flags) bad(w + ": tija " + std::to_string(S0.id) + " trebuie să declare citirea cu steaguri (alternatives[]: beamCount " + std::to_string(S0.beamCount + o.flags) + ", source \"steag\")");
				if (s.get("dots")) bad(w + ".dots are sens doar la punct-ambiguu");
			} else {
				o.dots = intOf(s, "dots", w);
				if (o.dots < 1 || o.dots > 62) bad(w + ".dots trebuie să fie între 1 și 62");
				if (!dotStems.insert(S0.id).second) bad(w + ": tija " + std::to_string(S0.id) + " e numită de două ori de punct-ambiguu");
				if (s.get("flags")) bad(w + ".flags are sens doar la steag-ambiguu");
			}
			const JV& its = arrOf(s, "items", w);
			std::vector<std::pair<int, int>> L;
			for (size_t k = 0; k < its.a.size(); k++) {
				const std::string wi = w + ".items[" + std::to_string(k) + "]";
				const JV& kk = need(its.a[k], "kind", wi);
				if (kk.kind != JV::Str || (kk.s != "trăsătură" && kk.s != "masă")) bad(wi + ".kind trebuie să fie \"trăsătură\" sau \"masă\"");
				L.emplace_back(kk.s == "trăsătură" ? U_STROKE : U_MASS, intOf(its.a[k], "id", wi));
			}
			if (!flag && L.empty()) bad(w + ": punct-ambiguu fără cerneală (items)");
			hypItems.emplace_back(in.signals.size(), std::move(L));
		} else if (s.get("flags") || s.get("dots")) bad(w + ": flags / dots au sens doar la steag-ambiguu / punct-ambiguu");
		// (2f′ H5) citire-concurentă DEFINEȘTE o variabilă a Stratului 4: obiectele cap + tijă numite (tijele, cu EXACT
		// capetele lor) sunt note sau, toate împreună, simbolul alternativ. Contractul dă clasa simbolului și faptele lui de
		// formă, NICIO durată (duratele sunt ale Stratului 4). Pauza de măsură întreagă (bloc agățat de rând) nu intră încă:
		// durata ei e T, a măsurii — Pasul 5.
		if (o.kind == "citire-concurentă") {
			if (!s.get("stems")) bad("lipsește " + w + ".stems");
			if (!s.get("heads")) bad("lipsește " + w + ".heads");
			if (o.stems.empty()) bad(w + ": citire-concurentă fără tije");
			std::set<int> hs, want;
			for (int sid : o.stems) {
				auto it = stemAt.find(sid);
				if (it == stemAt.end()) bad(w + ": citire-concurentă numește tija " + std::to_string(sid) + ", care nu există");
				if (!concurrentStems.insert(sid).second) bad(w + ": tija " + std::to_string(sid) + " e numită de două ori de citire-concurentă (o tijă are cel mult o citire concurentă)");
				for (int h : in.stems[it->second].heads) want.insert(h);
			}
			for (int hid : o.heads) { if (!headAt.count(hid)) bad(w + ": citire-concurentă numește capul " + std::to_string(hid) + ", care nu există"); if (!hs.insert(hid).second) bad(w + ": capul " + std::to_string(hid) + " numit de două ori"); }
			if (hs != want) bad(w + ": citire-concurentă trebuie să numească exact capetele tijelor ei");
			const JV& al = need(s, "alternative", w);
			const std::string wa = w + ".alternative";
			const JV& c = need(al, "class", wa);
			if (c.kind != JV::Str || (c.s != "pauză" && c.s != "alterație" && c.s != "cheie")) bad(wa + ".class trebuie să fie \"pauză\", \"alterație\" sau \"cheie\"");
			o.alt.cls = c.s;
			if (c.s == "pauză") {
				if (o.stems.size() != 1) bad(w + ": o pauză concurentă numește exact o tijă (un simbol = un eveniment)");
				const JV& sh = need(al, "shape", wa);
				if (sh.kind != JV::Str) bad(wa + ".shape trebuie să fie un șir");
				if (sh.s == "bloc-agățat") bad(wa + ".shape \"bloc-agățat\" (pauza de măsură întreagă): durata ei e T, a măsurii — neacceptată până la Pasul 5");
				if (sh.s != "bloc-așezat" && sh.s != "zigzag" && sh.s != "cârlig") bad(wa + ".shape trebuie să fie \"bloc-așezat\", \"zigzag\" sau \"cârlig\"");
				o.alt.shape = sh.s;
				if (sh.s == "cârlig") {
					o.alt.hooks = intOf(al, "hooks", wa);
					if (o.alt.hooks < 1 || o.alt.hooks > 62) bad(wa + ".hooks trebuie să fie între 1 și 62 (2^−hooks pătrimi, exact pe 64 de biți)");
				} else if (al.get("hooks")) bad(wa + ".hooks are sens doar la \"cârlig\"");
			} else if (al.get("shape") || al.get("hooks")) bad(wa + ": shape / hooks au sens doar la o pauză");
		}
		// (pauza de măsură) pauză-de-măsură: un FAPT al Stratului 3 — blocul e singura cerneală din zona măsurii dintre barele
		// numite, pe portativul numit; forma lui (agățat / așezat) e raportată, durata o dă Stratul 4. Cerneala lui (items) e
		// în G.unexplained cu clasa `pauză-de-măsură` (verificat după citirea lui G.unexplained).
		if (o.kind == "pauză-de-măsură") {
			o.restStaff = intOf(s, "staff", w);
			knownStaff(o.restStaff, w);
			const std::vector<int> bs = intsOf(s, "bars", w);
			if (bs.size() != 2 || bs[0] == bs[1]) bad(w + ".bars: o pauză de măsură numește exact două bare diferite");
			for (int b : bs) if (!barIds.count(b)) bad(w + ": bara " + std::to_string(b) + " nu există");
			o.restBarL = bs[0]; o.restBarR = bs[1];
			const JV& sh = need(s, "shape", w);
			if (sh.kind != JV::Str || (sh.s != "bloc-agățat" && sh.s != "bloc-așezat")) bad(w + ".shape trebuie să fie \"bloc-agățat\" sau \"bloc-așezat\"");
			o.restShape = sh.s;
			o.restU = numOf(s, "u", w);
			if (const JV* ps = s.get("pos")) { if (ps->kind != JV::Num) bad(w + ".pos trebuie să fie număr"); o.restHasPos = true; o.restPos = ps->n; }
			const JV& its = arrOf(s, "items", w);
			std::vector<std::pair<int, int>> L;
			for (size_t k = 0; k < its.a.size(); k++) {
				const std::string wi = w + ".items[" + std::to_string(k) + "]";
				const JV& kk = need(its.a[k], "kind", wi);
				if (kk.kind != JV::Str || (kk.s != "trăsătură" && kk.s != "masă")) bad(wi + ".kind trebuie să fie \"trăsătură\" sau \"masă\"");
				L.emplace_back(kk.s == "trăsătură" ? U_STROKE : U_MASS, intOf(its.a[k], "id", wi));
			}
			if (L.empty()) bad(w + ": pauză-de-măsură fără cerneală (items)");
			restItems.emplace_back(in.signals.size(), std::move(L));
		} else if (o.kind == "pauză") {
			// (pauza · ramura claude/idsr-vizual) un simbol de pauză citit de Stratul 3 pe cerneală: portativul, locul u, forma
			// (cârlig ×hooks · zigzag · bloc-așezat · bloc-agățat) și cerneala lui (items, în G.unexplained cu clasa `pauză`).
			// NICIO durată: o dă Stratul 4 din formă (measures.cpp, 1d).
			o.restStaff = intOf(s, "staff", w);
			knownStaff(o.restStaff, w);
			const JV& sh = need(s, "shape", w);
			if (sh.kind != JV::Str || (sh.s != "cârlig" && sh.s != "zigzag" && sh.s != "bloc-așezat" && sh.s != "bloc-agățat")) bad(w + ".shape trebuie să fie \"cârlig\", \"zigzag\", \"bloc-așezat\" sau \"bloc-agățat\"");
			o.restShape = sh.s;
			if (sh.s == "cârlig") {
				o.alt.hooks = intOf(s, "hooks", w);
				if (o.alt.hooks < 1 || o.alt.hooks > 62) bad(w + ".hooks trebuie să fie între 1 și 62 (2^−hooks pătrimi, exact pe 64 de biți)");
			} else if (s.get("hooks")) bad(w + ".hooks are sens doar la \"cârlig\"");
			o.restU = numOf(s, "u", w);
			if (const JV* lk = s.get("look")) { if (lk->kind != JV::Str || (lk->s != "2" && lk->s != "4")) bad(w + ".look trebuie să fie \"2\" sau \"4\""); o.restLook = true; } // (blocul care stă limpede pe linia lui: așezat = doime)
			if (const JV* ps = s.get("pos")) { if (ps->kind != JV::Num) bad(w + ".pos trebuie să fie număr"); o.restHasPos = true; o.restPos = ps->n; }
			const JV& its = arrOf(s, "items", w);
			std::vector<std::pair<int, int>> L;
			for (size_t k = 0; k < its.a.size(); k++) {
				const std::string wi = w + ".items[" + std::to_string(k) + "]";
				const JV& kk = need(its.a[k], "kind", wi);
				if (kk.kind != JV::Str || (kk.s != "trăsătură" && kk.s != "masă")) bad(wi + ".kind trebuie să fie \"trăsătură\" sau \"masă\"");
				L.emplace_back(kk.s == "trăsătură" ? U_STROKE : U_MASS, intOf(its.a[k], "id", wi));
			}
			if (L.empty()) bad(w + ": pauză fără cerneală (items)");
			restSymItems.emplace_back(in.signals.size(), std::move(L));
		} else if (o.kind == "pauză-ipoteză") {
			// (pauza-ipoteză · engine2) cerneala izolată din portativ, grupată de Stratul 3 după formă: portativul, locul u,
			// grupa (același simbol) și cerneala (items, în G.unexplained cu clasa `pauză`). NICIO durată și nicio formă: durata
			// grupei e o necunoscută a Stratului 4 (measures.cpp, 1e).
			o.restStaff = intOf(s, "staff", w);
			knownStaff(o.restStaff, w);
			o.restU = numOf(s, "u", w);
			if (const JV* ps = s.get("pos")) { if (ps->kind != JV::Num) bad(w + ".pos trebuie să fie număr"); o.restHasPos = true; o.restPos = ps->n; }
			o.restGroup = intOf(s, "group", w);
			if (o.restGroup < 0) bad(w + ".group trebuie să fie ≥ 0");
			o.restLook = s.get("look") != nullptr;
			const JV& its = arrOf(s, "items", w);
			std::vector<std::pair<int, int>> L;
			for (size_t k = 0; k < its.a.size(); k++) {
				const std::string wi = w + ".items[" + std::to_string(k) + "]";
				const JV& kk = need(its.a[k], "kind", wi);
				if (kk.kind != JV::Str || (kk.s != "trăsătură" && kk.s != "masă")) bad(wi + ".kind trebuie să fie \"trăsătură\" sau \"masă\"");
				L.emplace_back(kk.s == "trăsătură" ? U_STROKE : U_MASS, intOf(its.a[k], "id", wi));
			}
			if (L.empty()) bad(w + ": pauză-ipoteză fără cerneală (items)");
			restSymItems.emplace_back(in.signals.size(), std::move(L));
		} else if (s.get("shape")) bad(w + ": shape are sens doar la pauză-de-măsură și la pauză");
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
			if (t.get("staff")) { o.staff = intOf(t, "staff", w); o.u0 = numOf(t, "u0", w); o.u1 = numOf(t, "u1", w); }
			in.tuplets.push_back(std::move(o));
		}
	}
	// (2f) cerneala neexplicată — cheile OBLIGATORII G.unexplained, G.residual, G.disagree (Straturile 1–3): o cheie lipsă
	// nu înseamnă „nimic neexplicat”, ci un contract incomplet
	{
		const auto known = [&](const std::map<int, size_t>& at, int id, const std::string& what, const std::string& w) { if (!at.count(id)) bad(w + ": " + what + " " + std::to_string(id) + " nu există"); };
		const auto common = [&](const JV& x, const std::string& w, IUnexplained& u) {
			u.id = intOf(x, "id", w);
			u.staves = intsOf(x, "staves", w);
			for (int s : u.staves) knownStaff(s, w);
			const JV& ms = arrOf(x, "measures", w);
			for (size_t k = 0; k < ms.a.size(); k++) {
				const std::string wm = w + ".measures[" + std::to_string(k) + "]";
				IUMeasure m;
				m.staff = intOf(ms.a[k], "staff", wm); knownStaff(m.staff, wm);
				const JV& b = arrOf(ms.a[k], "bars", wm);
				if (b.a.size() != 2) bad(wm + ".bars trebuie să aibă două elemente (stânga, dreapta)");
				int lr[2] = {-1, -1};
				for (int e = 0; e < 2; e++) {
					if (b.a[e].kind == JV::Null) continue;
					lr[e] = toInt(b.a[e], wm + ".bars");
					if (!barIds.count(lr[e])) bad(wm + ": bara " + std::to_string(lr[e]) + " nu există");
				}
				m.left = lr[0]; m.right = lr[1];
				m.crosses = intsOf(ms.a[k], "crosses", wm);
				for (int c : m.crosses) if (!barIds.count(c)) bad(wm + ": bara " + std::to_string(c) + " nu există");
				u.measures.push_back(std::move(m));
			}
			const JV& t = need(x, "touches", w);
			u.heads = intsOf(t, "heads", w + ".touches"); for (int h : u.heads) known(headAt, h, "capul", w);
			u.stems = intsOf(t, "stems", w + ".touches"); for (int s : u.stems) known(stemAt, s, "tija", w);
			u.beams = intsOf(t, "beams", w + ".touches");
			u.barlines = intsOf(t, "barlines", w + ".touches"); for (int b : u.barlines) if (!barIds.count(b)) bad(w + ": bara " + std::to_string(b) + " nu există");
			u.rows = !arrOf(t, "rows", w + ".touches").a.empty();
		};
		const JV& ux = arrOf(G, "unexplained", "G");
		for (size_t i = 0; i < ux.a.size(); i++) {
			const std::string w = at("unexplained", i);
			IUnexplained u;
			const JV& k = need(ux.a[i], "kind", w);
			if (k.kind != JV::Str || (k.s != "trăsătură" && k.s != "masă")) bad(w + ".kind trebuie să fie \"trăsătură\" sau \"masă\"");
			u.source = k.s == "trăsătură" ? U_STROKE : U_MASS;
			common(ux.a[i], w, u);
			// (linia suplimentară, Stratul 3) clasa dată prin poziție și incidență: doar pe o trăsătură, cu capetele servite
			// (b6 · sprint MUSCIMA) „candidat-tijă”: o trăsătură transversală care schimbă treapta, rămasă neexplicată (fără câmpuri)
			// (b7 · sprint MUSCIMA) „cap-posibil”: o masă de mărimea unui cap rămasă neexplicată (fără câmpuri; doar pe o masă)
			// (maratonul #2) „pinten”: urma scheletului la vârful liber al unei tije (fără câmpuri; doar pe o trăsătură) — explicată
			if (const JV* c = ux.a[i].get("class")) {
				// (pauza de măsură) „pauză-de-măsură”: cerneala blocului numit de semnalul cu același nume (trăsătură ori masă) — explicată
				// (pauza) „pauză”: cerneala simbolului numit de semnalul cu același nume (trăsătură ori masă) — explicată
				if (c->kind != JV::Str || (c->s != "linie-suplimentară" && c->s != "candidat-tijă" && c->s != "cap-posibil" && c->s != "pinten" && c->s != "pauză-de-măsură" && c->s != "pauză" && c->s != "legătură" && c->s != "alterație" && c->s != "ritm-posibil" && c->s != "preambul" && c->s != "neritmic" && c->s != "cap-de-acord" && c->s != "steag" && c->s != "punct")) bad(w + ".class trebuie să fie \"linie-suplimentară\", \"candidat-tijă\", \"cap-posibil\", \"pinten\", \"pauză-de-măsură\", \"pauză\", \"legătură\", \"alterație\", \"ritm-posibil\", \"preambul\", \"neritmic\", \"cap-de-acord\", \"steag\" sau \"punct\"");
				if (c->s != "pauză-de-măsură" && c->s != "pauză" && c->s != "legătură" && c->s != "alterație" && c->s != "ritm-posibil" && c->s != "preambul" && c->s != "neritmic" && c->s != "cap-de-acord" && c->s != "steag" && c->s != "punct" && (c->s == "cap-posibil" ? u.source != U_MASS : u.source != U_STROKE)) bad(w + ": doar " + (c->s == "cap-posibil" ? "o masă poate fi cap posibil" : std::string("o trăsătură poate fi ") + (c->s == "candidat-tijă" ? "candidat de tijă" : c->s == "pinten" ? "pinten de tijă" : "linie suplimentară")));
				u.cls = c->s;
				if (c->s == "linie-suplimentară") {
					const std::vector<int> lh = intsOf(ux.a[i], "ledgerHeads", w);
					if (lh.empty()) bad(w + ".ledgerHeads: o linie suplimentară servește cel puțin un cap");
					for (int h : lh) known(headAt, h, "capul", w + ".ledgerHeads");
				} else if (ux.a[i].get("ledgerHeads")) bad(w + ".ledgerHeads fără class \"linie-suplimentară\"");
			} else if (ux.a[i].get("ledgerHeads")) bad(w + ".ledgerHeads fără class \"linie-suplimentară\"");
			const JV& sc = arrOf(ux.a[i], "stemContacts", w);
			for (size_t c = 0; c < sc.a.size(); c++) {
				const std::string wc = w + ".stemContacts[" + std::to_string(c) + "]";
				const int st = intOf(sc.a[c], "stem", wc); known(stemAt, st, "tija", wc);
				const JV& a = need(sc.a[c], "at", wc);
				int where = -1;
				if (a.kind == JV::Str) where = a.s == "liber" ? AT_FREE : a.s == "corp" ? AT_BODY : a.s == "cap" ? AT_HEAD : a.s == "nedecis" ? AT_UNDECIDED : -1;
				if (where < 0) bad(wc + ".at trebuie să fie \"liber\", \"corp\", \"cap\" sau \"nedecis\"");
				u.contacts.emplace_back(st, where);
			}
			in.unexplained.push_back(std::move(u));
		}
		const JV& rz = arrOf(G, "residual", "G");
		for (size_t i = 0; i < rz.a.size(); i++) {
			const std::string w = at("residual", i);
			IUnexplained u;
			u.source = U_RESIDUAL;
			const JV& c = need(rz.a[i], "class", w);
			if (c.kind != JV::Str || (c.s != "contur-masă" && c.s != "neexplicat")) bad(w + ".class trebuie să fie \"contur-masă\" sau \"neexplicat\"");
			u.cls = c.s;
			common(rz.a[i], w, u);
			in.unexplained.push_back(std::move(u));
		}
		const JV& dg = arrOf(G, "disagree", "G");
		for (size_t i = 0; i < dg.a.size(); i++) {
			const std::string w = at("disagree", i);
			IUnexplained u;
			u.source = U_DISAGREE;
			const JV& k = need(dg.a[i], "kind", w);
			if (k.kind != JV::Str || k.s.empty()) bad(w + ".kind trebuie să fie un șir nevid");
			u.kind = k.s;
			if (const JV* c = dg.a[i].get("class")) {
				if (c->kind != JV::Str || (c->s != "contur-conex" && c->s != "contur-rupt")) bad(w + ".class trebuie să fie \"contur-conex\" sau \"contur-rupt\"");
				u.cls = c->s;
			}
			common(dg.a[i], w, u);
			in.unexplained.push_back(std::move(u));
		}
	}
	// (Valul 1) cerneala ipotezelor: fiecare element există în G.unexplained, o singură dată, și e numit de cel mult o
	// ipoteză; incidența lui e cea a ipotezei (steagul: doar tija lui, pe capătul liber sau pe corp, și rânduri; punctul:
	// nimic). O tijă cu citirea "steag" declarată fără semnal e un contract care se contrazice.
	{
		std::map<std::pair<int, int>, size_t> idx;
		for (size_t i = 0; i < in.unexplained.size(); i++) {
			const IUnexplained& u = in.unexplained[i];
			if (u.source != U_STROKE && u.source != U_MASS) continue;
			if (!idx.emplace(std::make_pair(u.source, u.id), i).second) bad(std::string("G.unexplained: ") + (u.source == U_STROKE ? "trăsătura " : "masa ") + std::to_string(u.id) + " apare de două ori");
		}
		// (pauza de măsură) cerneala fiecărui bloc: în G.unexplained, cu clasa `pauză-de-măsură`, numită de un singur semnal;
		// și invers — un element cu clasa aceasta fără semnal e un contract care se contrazice
		{
			std::set<size_t> named;
			for (const auto& h : restItems) for (const auto& it : h.second) {
				const std::string w = "G.signals[" + std::to_string(h.first) + "]", what = std::string(it.first == U_STROKE ? "trăsătura " : "masa ") + std::to_string(it.second);
				const auto f = idx.find(it);
				if (f == idx.end()) bad(w + ": " + what + " nu e în G.unexplained");
				if (in.unexplained[f->second].cls != "pauză-de-măsură") bad(w + ": " + what + " nu are clasa \"pauză-de-măsură\"");
				if (!named.insert(f->second).second) bad(w + ": " + what + " e numită de două pauze de măsură");
			}
			for (size_t i = 0; i < in.unexplained.size(); i++) if (in.unexplained[i].cls == "pauză-de-măsură" && !named.count(i)) bad("G.unexplained[" + std::to_string(i) + "]: clasa \"pauză-de-măsură\" fără semnalul ei");
		}
		// (pauza) cerneala fiecărui simbol de pauză: în G.unexplained, cu clasa `pauză`, numită de un singur semnal; și invers
		{
			std::set<size_t> named;
			for (const auto& h : restSymItems) for (const auto& it : h.second) {
				const std::string w = "G.signals[" + std::to_string(h.first) + "]", what = std::string(it.first == U_STROKE ? "trăsătura " : "masa ") + std::to_string(it.second);
				const auto f = idx.find(it);
				if (f == idx.end()) bad(w + ": " + what + " nu e în G.unexplained");
				if (in.unexplained[f->second].cls != "pauză") bad(w + ": " + what + " nu are clasa \"pauză\"");
				if (!named.insert(f->second).second) bad(w + ": " + what + " e numită de două pauze");
			}
			for (size_t i = 0; i < in.unexplained.size(); i++) if (in.unexplained[i].cls == "pauză" && !named.count(i)) bad("G.unexplained[" + std::to_string(i) + "]: clasa \"pauză\" fără semnalul ei");
		}
		std::set<size_t> claimed;
		for (const auto& h : hypItems) {
			ISignal& sgl = in.signals[h.first];
			const std::string w = at("signals", h.first);
			const bool flag = sgl.kind == "steag-ambiguu";
			const int sid = sgl.stems[0];
			for (const auto& it : h.second) {
				const std::string what = std::string(it.first == U_STROKE ? "trăsătura " : "masa ") + std::to_string(it.second);
				const auto f = idx.find(it);
				if (f == idx.end()) bad(w + ": " + what + " nu e în G.unexplained");
				if (!claimed.insert(f->second).second) bad(w + ": " + what + " e numită de două ipoteze (o cerneală, o singură citire propusă)");
				const IUnexplained& u = in.unexplained[f->second];
				if (!u.cls.empty() && u.cls != "candidat-tijă" && u.cls != "cap-posibil") bad(w + ": " + what + " e deja clasificată (" + u.cls + ")"); // (b6: candidatul neexplicat poate fi cerneala unei ipoteze)
				// (steagul lung atârnă până la capul propriei tije: atingerea lui nu leagă alt obiect; orice alt cap rămâne refuzat)
				const std::vector<int>& own = in.stems[stemAt[sid]].heads;
				const bool alien = std::any_of(u.heads.begin(), u.heads.end(), [&](int x) { return !flag || std::find(own.begin(), own.end(), x) == own.end(); });
				if (alien || !u.beams.empty() || !u.barlines.empty()) bad(w + ": " + what + " atinge un cap, o grindă sau o bară");
				if (flag) {
					for (int t : u.stems) if (t != sid) bad(w + ": " + what + " atinge tija " + std::to_string(t) + ", nu doar tija steagului");
					for (const auto& c : u.contacts) if (c.first != sid || (c.second != AT_FREE && c.second != AT_BODY)) bad(w + ": " + what + " are un contact care nu e pe partea liberă a tijei " + std::to_string(sid));
				} else if (!u.stems.empty() || !u.contacts.empty() || u.rows) bad(w + ": " + what + " atinge ceva (un punct de prelungire nu atinge nimic)");
				sgl.items.push_back((int)f->second);
			}
			std::sort(sgl.items.begin(), sgl.items.end());
		}
		std::set<int> flagged;
		for (const auto& sg2 : in.signals) if (sg2.kind == "steag-ambiguu") flagged.insert(sg2.stems[0]);
		for (const auto& st2 : in.stems) if (st2.flagAlt >= 0 && !flagged.count(st2.id)) bad("tija " + std::to_string(st2.id) + " declară citirea \"steag\" fără semnalul steag-ambiguu");
		(void)p2bStems;
	}
	// (M3) structura sistemelor — cheile OBLIGATORII G.groups, G.compound, G.columns (Stratul 3, M2): o cheie lipsă nu
	// înseamnă „nicio graniță compusă” / „nicio coloană”, ci un contract incomplet. Fiecare referință trebuie să existe, iar
	// structura să fie coerentă cu barele (aceleași portative, incidență); nimic nu se completează
	{
		std::map<int, const IBar*> barById;
		for (const auto& b : in.bars) barById[b.id] = &b;
		const auto sorted = [](std::vector<int> a) { std::sort(a.begin(), a.end()); return a; };
		const auto knownBar = [&](int b, const std::string& w) -> const IBar& { auto it = barById.find(b); if (it == barById.end()) bad(w + ": bara " + std::to_string(b) + " nu există"); return *it->second; };
		const auto distinct = [](const std::vector<int>& a) { std::set<int> s(a.begin(), a.end()); return s.size() == a.size(); };
		// grupa și granița compusă: aceeași formă (id, system, staves, bars); fiecare bară are EXACT portativele declarate
		const auto family = [&](const char* key, std::vector<IGroup>& out, size_t minBars) {
			std::set<int> ids;
			const JV& a = arrOf(G, key, "G");
			for (size_t i = 0; i < a.a.size(); i++) {
				const std::string w = at(key, i);
				IGroup g;
				g.id = intOf(a.a[i], "id", w);
				if (!ids.insert(g.id).second) bad(w + ": id-ul " + std::to_string(g.id) + " apare de două ori");
				g.system = intOf(a.a[i], "system", w);
				g.staves = intsOf(a.a[i], "staves", w);
				g.bars = intsOf(a.a[i], "bars", w);
				if (g.staves.empty() || !distinct(g.staves)) bad(w + ".staves trebuie să fie nevid, fără repetiții");
				for (int s : g.staves) knownStaff(s, w);
				if (g.bars.size() < minBars || !distinct(g.bars)) bad(w + ".bars trebuie să aibă cel puțin " + std::to_string(minBars) + " bare distincte");
				for (int b : g.bars) if (sorted(knownBar(b, w).staves) != sorted(g.staves)) bad(w + ": bara " + std::to_string(b) + " nu are exact portativele declarate");
				out.push_back(std::move(g));
			}
		};
		family("groups", in.groups, 1);
		family("compound", in.compound, 2);
		std::set<int> inCompound;
		for (const auto& c : in.compound) for (int b : c.bars) if (!inCompound.insert(b).second) bad("compound: bara " + std::to_string(b) + " e în două granițe compuse");
		std::set<int> colIds;
		const JV& cs = arrOf(G, "columns", "G");
		for (size_t i = 0; i < cs.a.size(); i++) {
			const JV& c = cs.a[i];
			const std::string w = at("columns", i);
			IColumn o;
			o.id = intOf(c, "id", w);
			if (!colIds.insert(o.id).second) bad(w + ": id-ul " + std::to_string(o.id) + " apare de două ori");
			o.system = intOf(c, "system", w);
			o.index = intOf(c, "index", w);
			const auto proofOf = [&](const JV& v, const std::string& wv) {
				if (v.kind != JV::Str || (v.s != "cerneală" && v.s != "aliniere-prin-ordine")) bad(wv + " trebuie să fie \"cerneală\" sau \"aliniere-prin-ordine\"");
				return v.s == "cerneală";
			};
			o.ink = proofOf(need(c, "alignment", w), w + ".alignment");
			const JV& pr = arrOf(c, "proof", w);
			if (pr.a.size() != 2) bad(w + ".proof trebuie să aibă două elemente (stânga, dreapta)");
			o.proofL = proofOf(pr.a[0], w + ".proof[0]");
			o.proofR = proofOf(pr.a[1], w + ".proof[1]");
			// proveniența: „cerneală” doar dacă AMBELE granițe sunt dovedite prin cerneală (altfel coloana s-ar re-eticheta)
			if (o.ink != (o.proofL && o.proofR)) bad(w + ": alignment „" + std::string(o.ink ? "cerneală" : "aliniere-prin-ordine") + "” nu se potrivește cu proof");
			const JV& bt = arrOf(c, "between", w);
			if (bt.a.size() != 2) bad(w + ".between trebuie să aibă două elemente (stânga, dreapta)");
			int lr[2] = {-1, -1};
			for (int e = 0; e < 2; e++) {
				if (bt.a[e].kind == JV::Null) continue;
				lr[e] = toInt(bt.a[e], w + ".between");
				knownBar(lr[e], w + ".between");
			}
			o.betweenL = lr[0]; o.betweenR = lr[1];
			const JV& ms = arrOf(c, "measures", w);
			if (ms.a.empty()) bad(w + ".measures e gol");
			std::set<int> stavesSeen;
			for (size_t k = 0; k < ms.a.size(); k++) {
				const std::string wm = w + ".measures[" + std::to_string(k) + "]";
				IColMeasure m;
				m.staff = intOf(ms.a[k], "staff", wm); knownStaff(m.staff, wm);
				if (!stavesSeen.insert(m.staff).second) bad(wm + ": portativul " + std::to_string(m.staff) + " apare de două ori în coloană");
				const JV& b = arrOf(ms.a[k], "bars", wm);
				if (b.a.size() != 2) bad(wm + ".bars trebuie să aibă două elemente (stânga, dreapta)");
				m.barL = toInt(b.a[0], wm + ".bars[0]"); m.barR = toInt(b.a[1], wm + ".bars[1]");
				for (int x : {m.barL, m.barR}) {
					const IBar& B = knownBar(x, wm);
					if (std::find(B.staves.begin(), B.staves.end(), m.staff) == B.staves.end()) bad(wm + ": bara " + std::to_string(x) + " nu e incidentă portativului " + std::to_string(m.staff));
				}
				o.measures.push_back(m);
			}
			in.columns.push_back(std::move(o));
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
