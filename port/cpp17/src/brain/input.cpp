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
	std::set<int> concurrentStems; // (H5) o tijă e numită de cel mult un semnal citire-concurentă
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
			}
		}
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
			if (const JV* c = ux.a[i].get("class")) {
				if (c->kind != JV::Str || c->s != "linie-suplimentară") bad(w + ".class trebuie să fie \"linie-suplimentară\"");
				if (u.source != U_STROKE) bad(w + ": doar o trăsătură poate fi linie suplimentară");
				u.cls = c->s;
				const std::vector<int> lh = intsOf(ux.a[i], "ledgerHeads", w);
				if (lh.empty()) bad(w + ".ledgerHeads: o linie suplimentară servește cel puțin un cap");
				for (int h : lh) known(headAt, h, "capul", w + ".ledgerHeads");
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
