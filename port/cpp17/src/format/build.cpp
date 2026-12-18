// IDSR · port C++17 · formatul `.idsr` v1 — documentul din ieșirea motorului (Straturile 1–4), DOAR citită.
//
// Ce se copiază, fără nicio interpretare nouă:
//   HEAD  ← res.stats (dimensiunile sursei), G.frame, G.staves (S local, extinderea U0…U1, originea), G.systems,
//           brain.meter;
//   GEOM  ← G.staves[].rows (dreapta potrivită a, b în sistemul portativului + primitivele lor din res.lines: segmentul
//           unei drepte, punctele unei curbe), G.barlines, G.heads (centru, semiaxe = size·S/2, axa), G.stems (ambele
//           capete; grosimea = a primitivei lor), G.beams (capete, grosime, unghi);
//   MUSC  ← G.heads (pos), brain.events (duratele Rat, citirile, opțiunile), brain.measures (delimitările), G.links,
//           G.beamGroups, tupletele implicite din soluțiile Stratului 4;
//   SYST  ← G.groups, G.compound, G.columns (proveniența alinierii, neschimbată) + brain.columns (măsurile Stratului 4 și
//           verificarea totalurilor), semnalele portativ-ambiguu (+ variabila Stratului 4 și măsurile A / B) și
//           bară-sau-paranteză;
//   AMBG  ← brain.measures (verdictele, cu detaliul lor exact), brain.variables, G.signals (+ indexul tipizat al
//           alternativelor), G.staffSignals, brain.signals, brain.uncovered.
// Singurul strat DERIVAT e PERF (redarea): vezi perfOf.
#pragma STDC FP_CONTRACT OFF

#include <algorithm>
#include <cmath>
#include <map>
#include <set>
#include <unordered_map>

#include "idsr.hpp"

namespace format {

namespace {

Rat64 r64(const brain::Rat& r) { return Rat64{r.num(), r.den()}; }
brain::Rat rOf(const Rat64& r) { return brain::Rat::of(r.n, r.d); }
I32s i32s(const std::vector<int>& a) { I32s r; r.reserve(a.size()); for (int x : a) r.push_back((int32_t)x); return r; }
Val jobj(std::vector<std::pair<std::string, Val>> kv) { Val v; v.kind = Val::Obj; v.o = std::move(kv); return v; }

uint8_t fillCode(const std::string& f) { return f == "plin" ? 0 : f == "gol" ? 1 : f == "mixt" ? 2 : 3; }
uint8_t boundsCode(const brain::Measure& m) { return m.barL >= 0 && m.barR >= 0 ? 0 : m.barL < 0 && m.barR >= 0 ? 1 : m.barL >= 0 ? 2 : 3; }

// pasul diatonic față de linia din mijloc (în sus) = −2·pos, dacă pos e un multiplu exact de ½ (Stratul 3 dă mereu așa)
bool stepOf(double pos, int32_t& step) {
	if (!std::isfinite(pos)) return false;
	const double t = -2 * pos;
	if (t != std::floor(t) || std::fabs(t) > 1e6) return false;
	step = (int32_t)t;
	return true;
}

// înălțimea MIDI față de reperul diatonic al liniei din mijloc; pasul diatonic → semitonuri în do major
// (fără armură, fără alterații: nucleul nu le dă)
bool midiOf(int middle, int32_t step, int32_t& midi) {
	static const int SCALE[7] = {0, 2, 4, 5, 7, 9, 11};
	const long long D = (long long)middle + step; // Do0 = 0
	const long long oct = D >= 0 ? D / 7 : -((-D + 6) / 7);
	const long long letter = D - 7 * oct;
	const long long m = 12 * (oct + 1) + SCALE[letter];
	if (m < 0 || m > 127) return false;
	midi = (int32_t)m;
	return true;
}

// secunde la începutul pătrimii q, pe tabelul de tempo (bucăți constante, ordonate după `at`)
double secondsAt(const std::vector<Tempo>& tempos, const brain::Rat& q) {
	double sec = 0;
	for (size_t k = 0; k < tempos.size(); k++) {
		const brain::Rat a = rOf(tempos[k].at);
		if (q <= a) break;
		const bool last = k + 1 == tempos.size();
		const brain::Rat b = last ? q : std::min(q, rOf(tempos[k + 1].at));
		const brain::Rat len = b - a;
		sec += (double)len.num() / (double)len.den() * 60.0 / tempos[k].bpm;
	}
	return sec;
}

const char* const BASIS = "redare provizorie după semnalele de cheie din AMBG pe fiecare portativ. Fa pe linia 4 are Re3 la mijloc, Sol pe linia 2 are Si4. În lipsa cheii se folosește Sol implicită numai pentru audiție. Cheia Do fără linie identificată sau cheile concurente opresc redarea notelor. fără armură și fără alterații (nucleul nu le dă), velocity 80, canal = portativ mod 16, un singur tempo de 120 de pătrimi pe minut; evenimentele unei măsuri se redau în ordinea u, fiecare cu durata lui reală (valoarea unică din soluțiile Stratului 4) sau, fără ea, cu durata nominală unică; o măsură necitit / gol / incomplet / căutare-incompletă / depășire-aritmetică sau cu un eveniment fără durată unică nu se redă (durează T dacă metrul e cunoscut, altfel 0); sincronizarea pe coloane (SYST): în fiecare sistem, măsurile unei coloane pornesc toate la începutul coloanei = cel mai târziu sfârșit al conținutului anterior pe portativele ei, iar o măsură din afara coloanelor urmează măsura anterioară a portativului ei, deci o măsură neredată sau un metru necunoscut nu desincronizează celelalte portative; capul din golul dintre portative (portativ-ambiguu) se redă pe portativul pe care îl pune variabila lui, cu înălțimea citită față de acel portativ, iar cu variabila nehotărâtă măsurile ei nu se redau";

// (2f) un element neexplicat al Stratului 4 → AMBG (enumerările au aceleași valori)
UElem uelem(const brain::UItem& u) {
	UElem e;
	e.source = (uint8_t)u.source; e.role = (uint8_t)u.role; e.id = u.id; e.kind = u.kind; e.cls = u.cls;
	for (const auto& c : u.contacts) e.contacts.push_back(UContact{c.first, (uint8_t)c.second});
	e.exempt = i32s(u.exempt); e.heads = i32s(u.heads); e.stems = i32s(u.stems); e.beams = i32s(u.beams);
	e.var = u.var;
	return e;
}

// Semnalele din AMBG păstrează proveniența. Do este mobilă și familia
// singură nu dă linia. Nu propagăm o cheie între portative sau sisteme.
std::vector<Clef> clefsOf(const Doc& d) {
	std::map<int, std::set<std::string>> signs;
	for (const auto& sg : d.ambg.layer3Signals) {
		const Val *kind = sg.get("kind"), *symbol = sg.get("symbol"), *staff = sg.get("staff");
		if (!kind || kind->s != "simbol" || !symbol || !staff || staff->kind != Val::Num) continue;
		if (symbol->s.compare(0, 6, "cheie-") == 0) signs[(int)staff->n].insert(symbol->s);
	}
	std::vector<Clef> result;
	for (const auto& s : d.head.staves) {
		const auto& keys = signs[s.id];
		std::string name = "sol-implicită";
		if (keys.size() > 1) name = "chei-concurente";
		else if (keys.count("cheie-fa")) name = "fa-4";
		else if (keys.count("cheie-sol")) name = "sol-2";
		else if (!keys.empty()) name = *keys.begin() + "-fără-linie";
		result.push_back(Clef{s.id, name, 0});
	}
	return result;
}

// PERF: stratul de redare, derivat DETERMINIST din MUSC + SYST + verdictele AMBG + metru, fără nicio alegere între citiri.
// Sincronizarea pe coloane: în fiecare sistem, coloanele (SYST, în ordinea indexului) se parcurg în ordine; pe fiecare
// portativ al coloanei se redau întâi măsurile lui încă nepuse dinaintea măsurii din coloană (în ordinea indexului),
// apoi coloana pornește la cel mai târziu sfârșit al portativelor ei și toate măsurile ei pornesc acolo. Măsurile rămase
// (după ultima coloană, ori fără coloane) urmează fiecare măsura anterioară a portativului ei. Sistemul următor pornește
// după cel mai lung portativ. Fără coloane (un singur portativ, Stratul 4 eșuat) — exact redarea secvențială.
Perf perfOf(const Doc& d, const brain::Out& B) {
	Perf p;
	p.clefs = clefsOf(d);
	std::map<int, int> middle;
	for (const auto& c : p.clefs) {
		if (c.clef == "fa-4") middle[c.staff] = 22; // Re3, Fa3 la două trepte deasupra
		if (c.clef == "sol-2" || c.clef == "sol-implicită") middle[c.staff] = 34; // Si4
	}
	p.basis = BASIS;
	p.tempos.push_back(Tempo{Rat64{0, 1}, 120});
	std::unordered_map<int, const Note*> noteOf;
	for (const auto& n : d.musc.notes) noteOf[n.head] = &n;
	// (portativ-ambiguu) poziția fiecărui cap față de portativul B, din alternativa semnalului Stratului 3
	std::unordered_map<int, double> posB;
	for (const auto& sa : d.syst.staffAmbiguous) {
		const Val& sg = d.ambg.layer3Signals[(size_t)sa.signal];
		const Val* alts = sg.get("alternatives");
		const Val* ps = alts && !alts->a.empty() ? alts->a[0].get("pos") : nullptr;
		if (!ps) continue;
		for (size_t k = 0; k < sa.heads.size() && k < ps->a.size(); k++) posB[sa.heads[k]] = ps->a[k].n;
	}
	const auto memberValue = [&](const brain::Event& e) { return e.member < 0 ? -2 : B.vars[(size_t)e.member].value; };
	// redarea unei măsuri la momentul t: notele și lungimea (sau motivul pentru care nu se redă)
	const auto render = [&](const brain::Measure& m, const brain::Rat& t, std::vector<PNote>& out, std::string& reason) -> brain::Rat {
		const std::string& v = m.verdict;
		if (v == "necitit" || v == "gol" || v == "incomplet" || v == "căutare-incompletă" || v == "depășire-aritmetică") reason = "verdict " + v;
		// evenimentele redate aici: ale măsurii (fără cele pe care variabila lor le pune pe B), apoi oaspeții puși aici,
		// în ordinea u; o apartenență nehotărâtă oprește redarea
		std::vector<std::pair<const brain::Event*, bool>> evs;
		if (reason.empty()) {
			for (int eid : m.events) {
				const brain::Event& e = B.events[(size_t)eid];
				const int mv = memberValue(e);
				if (mv == -1) { reason = "apartenența evenimentului " + std::to_string(e.id) + " e nehotărâtă (portativ-ambiguu)"; break; }
				if (mv == 1) continue;
				evs.emplace_back(&e, false);
			}
			for (int eid : m.guests) {
				if (!reason.empty()) break;
				const brain::Event& e = B.events[(size_t)eid];
				const int mv = memberValue(e);
				if (mv == -1) { reason = "apartenența evenimentului " + std::to_string(e.id) + " e nehotărâtă (portativ-ambiguu)"; break; }
				if (mv == 1) evs.emplace_back(&e, true);
			}
			std::stable_sort(evs.begin(), evs.end(), [](const auto& a, const auto& b) { return a.first->u < b.first->u; });
			if (reason.empty() && evs.empty()) reason = "fără evenimente";
		}
		brain::Rat tt = t;
		if (reason.empty()) {
			try {
				for (const auto& pe : evs) {
					const brain::Event& e = *pe.first;
					// (2f′ H5) citirea concurentă: nehotărâtă → măsura nu se redă; „nimic” (alterație / cheie) nu ocupă timp
					if (e.kind == "nedecis") { reason = "citirea evenimentului " + std::to_string(e.id) + " e nehotărâtă (citire-concurentă)"; break; }
					if (e.kind == "nimic") continue;
					brain::Rat dur;
					if (e.hasValue) dur = e.value;
					else if (e.readable && e.single) dur = e.dur * e.factor;
					else { reason = "eveniment " + std::to_string(e.id) + " fără durată unică (" + v + ")"; break; }
					if (e.kind == "pauză") { tt = tt + dur; continue; } // (H5) pauza: liniște, durata ei
					for (int h : e.heads) {
						int32_t step = 0, midi = 0;
						bool ok = false;
						if (pe.second) { auto it = posB.find(h); ok = it != posB.end() && stepOf(it->second, step); }
						else { auto it = noteOf.find(h); ok = it != noteOf.end() && it->second->stepValid; if (ok) step = it->second->step; }
						if (!middle.count(m.staff)) { reason = "cheie fără reper unic pe portativul " + std::to_string(m.staff); break; }
						if (!ok || !midiOf(middle.at(m.staff), step, midi)) { reason = "capul " + std::to_string(h) + " fără înălțime redabilă"; break; }
						PNote n;
						n.onset = r64(tt); n.dur = r64(dur); n.midi = midi; n.cents = 0; n.velocity = 80; n.channel = (uint8_t)(m.staff % 16);
						n.staff = m.staff; n.event = e.id; n.head = h; n.measure = m.id;
						out.push_back(n);
					}
					if (!reason.empty()) break;
					tt = tt + dur;
				}
			} catch (const brain::Overflow&) { reason = "depășire-aritmetică"; }
		}
		if (!reason.empty()) { out.clear(); const brain::Rat* mT = brain::measureT(B.meter, m); return mT ? *mT : brain::Rat(0); } // (D-L2 b) T-ul măsurii: cel cerut ori al segmentului ei
		return tt - t;
	};
	brain::Rat cursor(0);
	for (const auto& sys : d.head.systems) {
		const brain::Rat start = cursor;
		std::map<int, std::vector<const brain::Measure*>> ms;
		std::map<int, size_t> next;
		std::map<int, brain::Rat> end;
		for (int32_t k : sys.staves) { ms[k]; next[k] = 0; end[k] = start; }
		for (const auto& m : B.measures) if (ms.count(m.staff)) ms[m.staff].push_back(&m);
		for (auto& kv : ms) std::stable_sort(kv.second.begin(), kv.second.end(), [](const brain::Measure* a, const brain::Measure* b) { return a->index < b->index; });
		std::set<int> placed;
		const auto place = [&](const brain::Measure& m, const brain::Rat& t) {
			std::vector<PNote> out;
			std::string reason;
			const brain::Rat len = render(m, t, out, reason);
			Span sp;
			sp.measure = m.id; sp.staff = m.staff; sp.start = r64(t); sp.length = r64(len); sp.played = reason.empty() ? 1 : 0; sp.reason = reason;
			for (auto& n : out) p.notes.push_back(n);
			p.spans.push_back(sp);
			placed.insert(m.id);
			end[m.staff] = t + len;
		};
		// până la (exclusiv) măsura dată, măsurile încă nepuse ale portativului ei, secvențial
		const auto upTo = [&](int k, int mid) {
			auto& L = ms[k];
			while (next[k] < L.size() && L[next[k]]->id != mid) {
				const brain::Measure& m = *L[next[k]++];
				if (!placed.count(m.id)) place(m, end[k]);
			}
			if (next[k] < L.size()) next[k]++;
		};
		std::vector<const brain::Column*> cols;
		for (const auto& c : B.columns) if (c.system == sys.id) cols.push_back(&c);
		std::stable_sort(cols.begin(), cols.end(), [](const brain::Column* a, const brain::Column* b) { return a->index < b->index; });
		for (const brain::Column* c : cols) {
			std::vector<const brain::Measure*> mem;
			for (int mid : c->measures) if (mid >= 0 && !placed.count(mid) && ms.count(B.measures[(size_t)mid].staff)) mem.push_back(&B.measures[(size_t)mid]);
			if (mem.empty()) continue;
			brain::Rat cs = start;
			for (const brain::Measure* m : mem) { upTo(m->staff, m->id); if (end[m->staff] > cs) cs = end[m->staff]; }
			for (const brain::Measure* m : mem) place(*m, cs);
		}
		for (int32_t k : sys.staves) upTo(k, -1);
		brain::Rat sysEnd = start;
		for (const auto& kv : end) if (kv.second > sysEnd) sysEnd = kv.second;
		cursor = sysEnd;
	}
	std::stable_sort(p.notes.begin(), p.notes.end(), [](const PNote& a, const PNote& b) {
		const brain::Rat oa = rOf(a.onset), ob = rOf(b.onset);
		if (oa != ob) return oa < ob;
		if (a.staff != b.staff) return a.staff < b.staff;
		if (a.midi != b.midi) return a.midi < b.midi;
		if (a.head != b.head) return a.head < b.head;
		return a.event < b.event;
	});
	for (auto& n : p.notes) {
		const brain::Rat on = rOf(n.onset);
		n.onsetSec = secondsAt(p.tempos, on);
		n.durSec = secondsAt(p.tempos, on + rOf(n.dur)) - n.onsetSec;
	}
	p.total = r64(cursor);
	p.totalSec = secondsAt(p.tempos, cursor);
	return p;
}

// SYST: structura sistemelor, copiată din contractul Stratului 3 și din coloanele Stratului 4 (B = nullptr: neverificat)
int32_t intIn(const Val& v, const char* k) { const Val* x = v.get(k); return x && x->kind == Val::Num ? (int32_t)x->n : -1; }
I32s intsIn(const Val& v, const char* k) { I32s r; if (const Val* x = v.get(k)) for (const auto& e : x->a) r.push_back((int32_t)e.n); return r; }
uint8_t proofCode(const Val* v) { return v && v->kind == Val::Str && v->s == "cerneală" ? 0 : 1; }
Syst systOf(const relations::Out& G, const brain::Out* B) {
	Syst y;
	const auto family = [](const std::vector<Val>& src, std::vector<SGroup>& out) {
		for (const auto& g : src) out.push_back(SGroup{intIn(g, "id"), intIn(g, "system"), intsIn(g, "staves"), intsIn(g, "bars")});
	};
	family(G.groups, y.groups);
	family(G.compound, y.compound);
	for (size_t i = 0; i < G.columns.size(); i++) {
		const Val& c = G.columns[i];
		SColumn o;
		o.id = intIn(c, "id"); o.system = intIn(c, "system"); o.index = intIn(c, "index");
		o.alignment = proofCode(c.get("alignment"));
		if (const Val* pr = c.get("proof")) { o.proofL = proofCode(pr->a.size() > 0 ? &pr->a[0] : nullptr); o.proofR = proofCode(pr->a.size() > 1 ? &pr->a[1] : nullptr); }
		if (const Val* bt = c.get("between")) {
			if (bt->a.size() > 0 && bt->a[0].kind == Val::Num) o.betweenL = (int32_t)bt->a[0].n;
			if (bt->a.size() > 1 && bt->a[1].kind == Val::Num) o.betweenR = (int32_t)bt->a[1].n;
		}
		const brain::Column* bc = B && i < B->columns.size() && B->columns[i].id == o.id ? &B->columns[i] : nullptr;
		if (bc) { o.check = bc->check == "egale" ? 0 : bc->check == "diferite" ? 1 : bc->check == "nedecis" ? 2 : 4; for (const auto& r : bc->common) o.common.push_back(r64(r)); }
		if (const Val* ms = c.get("measures")) for (size_t k = 0; k < ms->a.size(); k++) {
			SColMeasure m;
			m.staff = intIn(ms->a[k], "staff");
			const I32s b = intsIn(ms->a[k], "bars");
			if (b.size() == 2) { m.barL = b[0]; m.barR = b[1]; }
			if (bc && k < bc->measures.size()) {
				m.measure = bc->measures[k];
				for (const auto& r : bc->totals[k]) m.totals.push_back(r64(r));
				m.excluded = bc->excluded[k];
			} else m.excluded = "neverificat";
			o.measures.push_back(std::move(m));
		}
		y.columns.push_back(std::move(o));
	}
	std::unordered_map<int, int> systemOf;
	for (const auto& s : G.staves) systemOf[s.id] = s.system;
	for (size_t i = 0; i < G.signals.size(); i++) {
		const Val& s = G.signals[i];
		const Val* k = s.get("kind");
		if (!k || k->kind != Val::Str) continue;
		if (k->s == "portativ-ambiguu") {
			SStaffAmb a;
			a.signal = (int32_t)i;
			const I32s st = intsIn(s, "staves");
			a.staffA = st.size() > 0 ? st[0] : -1; a.staffB = st.size() > 1 ? st[1] : -1;
			a.system = systemOf.count(a.staffA) ? systemOf[a.staffA] : -1;
			a.heads = intsIn(s, "heads"); a.stems = intsIn(s, "stems");
			if (B) for (const auto& v : B->vars) if (v.kind == "portativ-ambiguu" && v.signal == (int)i) {
				a.var = v.id;
				for (int e : v.events) a.events.push_back(SMember{e, B->events[(size_t)e].measure, B->events[(size_t)e].away});
			}
			y.staffAmbiguous.push_back(std::move(a));
		} else if (k->s == "bară-sau-paranteză") {
			SBarBracket b;
			b.signal = (int32_t)i; b.system = intIn(s, "system");
			const I32s bl = intsIn(s, "barlines");
			b.bar = bl.empty() ? -1 : bl[0];
			const I32s cb = intsIn(s, "compound");
			b.compound = -1;
			for (const auto& c : y.compound) if (c.bars == cb) b.compound = c.id;
			const Val* e = s.get("edge");
			b.edge = e && e->kind == Val::Str && e->s == "sfârșit" ? 1 : 0;
			b.staves = intsIn(s, "staves");
			y.barOrBracket.push_back(std::move(b));
		}
	}
	return y;
}

// alternativele Stratului 3, indexate tipizat (semnalul rămâne întreg în layer3Signals)
void altsOf(Ambg& a) {
	for (size_t i = 0; i < a.layer3Signals.size(); i++) {
		const Val& s = a.layer3Signals[i];
		const Val* k = s.get("kind");
		if (!k || k->kind != Val::Str) continue;
		if (k->s != "grindă-ambiguă" && k->s != "umplere-ambiguă" && k->s != "cap-sau-acord" && k->s != "contradicție-umplere" && k->s != "portativ-ambiguu" && k->s != "citire-concurentă" && k->s != "steag-ambiguu" && k->s != "punct-ambiguu") continue;
		Alt x;
		x.signal = (int32_t)i; x.kind = k->s;
		if (const Val* v = s.get("stems")) for (const auto& e : v->a) x.stems.push_back((int32_t)e.n);
		if (const Val* v = s.get("heads")) for (const auto& e : v->a) x.heads.push_back((int32_t)e.n);
		if (const Val* v = s.get("readings")) for (const auto& e : v->a) if (e.kind == Val::Str) x.readings.push_back(e.s);
		if (k->s == "contradicție-umplere") {
			// D-L4 a: două citiri, ambele cu marcajul contradicție-în-cerneală (Stratul 4 le rezolvă ca variabilă)
			int bc = 0;
			if (const Val* v = s.get("beamCount")) bc = (int)v->n;
			x.readings = {"cap gol: 2 pătrimi (contradicție-în-cerneală)", std::to_string(bc) + " grinzi: " + brain::Rat::pow2neg(bc).str() + " pătrimi (contradicție-în-cerneală)"};
		}
		if (k->s == "citire-concurentă") {
			// (2f′ H5) citirea dată și simbolul alternativ, cum îl descrie Stratul 3 (clasa, forma; nicio durată)
			std::string alt = "?";
			if (const Val* al = s.get("alternative")) {
				const Val* c = al->get("class"); const Val* sh = al->get("shape"); const Val* hk = al->get("hooks");
				if (c && c->kind == Val::Str) alt = c->s;
				if (sh && sh->kind == Val::Str) alt += " " + sh->s;
				if (hk && hk->kind == Val::Num) alt += " ×" + std::to_string((long long)hk->n);
			}
			x.readings = {"notă (cap + tijă)", alt};
		}
		if (const Val* v = s.get("alternatives")) for (const auto& alt : v->a) if (const Val* ps = alt.get("pos")) for (const auto& q : ps->a) x.altPos.push_back(q.n);
		a.alternatives.push_back(std::move(x));
	}
}

} // namespace

Doc fromEngine(const lines::Result& R, const relations::Out& G, const brain::Out* B, const std::string& brainError, const Meta& meta, const std::string& engine, const std::string& src) {
	Doc d;
	std::unordered_map<int, const lines::Line*> lineById;
	for (const auto& L : R.lines) lineById[L->id] = L.get();

	// antetul fix: pagina = imaginea sursă, unitatea = pixelul ei
	d.file.width = R.stats.width; d.file.height = R.stats.height;
	d.file.precision = meta.precision; d.file.mmPerUnit = meta.mmPerUnit;

	// HEAD
	Head& h = d.head;
	h.engine = engine; h.src = src; h.sourceName = meta.sourceName; h.requestedMeter = meta.requestedMeter;
	h.sourceWidth = (uint32_t)R.stats.width; h.sourceHeight = (uint32_t)R.stats.height;
	if (!G.empty) {
		h.hasFrame = 1;
		h.theta = G.theta; h.thetaStaff = G.thetaStaff; h.d0x = G.d0[0]; h.d0y = G.d0[1]; h.n0x = G.n0[0]; h.n0y = G.n0[1]; h.S = G.S; h.sign = (int8_t)G.sign;
	}
	for (const auto& s : G.staves) {
		Staff o;
		o.id = s.id; o.system = s.system; o.S = s.S; o.thickness = s.thickness; o.U0 = s.U0; o.U1 = s.U1;
		// originea: începutul portativului în sensul timpului (U0 dacă sign > 0, altfel U1), pe rândul din mijloc
		const double U = G.sign > 0 ? s.U0 : s.U1;
		const relations::GRow& mid = s.rows.size() >= 3 ? s.rows[2] : s.rows.front();
		const double V = mid.a + mid.b * U;
		o.ox = U * G.d0[0] + V * G.n0[0]; o.oy = U * G.d0[1] + V * G.n0[1];
		h.staves.push_back(o);
	}
	for (const auto& s : G.systems) h.systems.push_back(System{s.id, i32s(s.staves)});
	Meter& M = h.meter;
	if (B) {
		const brain::Meter& bm = B->meter;
		M.known = bm.known ? 1 : 0; M.source = bm.source; M.num = (int32_t)bm.num; M.den = (int32_t)bm.den;
		if (bm.known) M.T = r64(bm.T);
		if (!bm.known) M.reason = bm.reason.empty() ? "fără-metru-în-cerere" : bm.reason;
		M.witnesses = i32s(bm.witnesses);
		for (const auto& t : bm.totals) M.totals.push_back(MeterTotal{r64(t.first), i32s(t.second)});
		for (const auto& c : bm.candidates) M.candidates.push_back(r64(c));
	} else { M.source = "necunoscut"; M.reason = "eroare-strat-4"; }

	// GEOM
	Geom& g = d.geom;
	for (const auto& s : G.staves) {
		StaffLines sl; sl.staff = s.id;
		for (const auto& row : s.rows) {
			Row r; r.a = row.a; r.b = row.b;
			for (int id : row.ids) {
				auto it = lineById.find(id);
				if (it == lineById.end()) continue;
				const lines::Line& L = *it->second;
				Piece pc; pc.lineId = id; pc.thickness = L.thickness;
				if (L.type == "straight") { pc.kind = 0; pc.pts = {{{L.seg.x1, L.seg.y1}}, {{L.seg.x2, L.seg.y2}}}; }
				else { pc.kind = 1; pc.pts = L.points; }
				r.pieces.push_back(std::move(pc));
			}
			sl.rows.push_back(std::move(r));
		}
		g.staffLines.push_back(std::move(sl));
	}
	for (const auto& b : G.barlines) {
		Bar o; o.id = b.id; o.lineId = b.lineId; o.x1 = b.x1; o.y1 = b.y1; o.x2 = b.x2; o.y2 = b.y2; o.thickness = b.thickness; o.staves = i32s(b.staves);
		auto u = b.u;
		std::stable_sort(u.begin(), u.end(), [](const std::pair<int, double>& p, const std::pair<int, double>& q) { return p.first < q.first; });
		for (const auto& kv : u) o.u.emplace_back((int32_t)kv.first, kv.second);
		g.bars.push_back(std::move(o));
	}
	for (const auto& x : G.heads) {
		const double S = G.staves[(size_t)x.staff].S;
		HeadG o; o.id = x.id; o.staff = x.staff; o.x = x.x; o.y = x.y; o.rx = x.size0 * S / 2; o.ry = x.size1 * S / 2; o.angle = x.axis; o.u = x.u; o.v = x.v;
		o.fill = x.hollow ? 1 : 0; o.flags = (uint8_t)((x.split ? 1 : 0) | (x.hasFillAlt ? 2 : 0));
		g.heads.push_back(o);
	}
	for (const auto& s : G.stems) {
		StemG o; o.id = s.id; o.staff = s.staff; o.lineId = s.lineId; o.x1 = s.x1; o.y1 = s.y1; o.x2 = s.x2; o.y2 = s.y2;
		auto it = lineById.find(s.lineId);
		o.thickness = it == lineById.end() ? 0 : it->second->thickness;
		o.u = s.u; o.vTop = s.vTop; o.vBottom = s.vBottom;
		o.headEnd = !s.hasHead ? -1 : (s.headPoint[0] == s.x1 && s.headPoint[1] == s.y1) ? 0 : 1;
		o.dir = (uint8_t)s.dir;
		g.stems.push_back(o);
	}
	for (const auto& b : G.beams) {
		BeamG o; o.id = b.id; o.lineId = b.lineId; o.x1 = b.x1; o.y1 = b.y1; o.x2 = b.x2; o.y2 = b.y2; o.thickness = b.thickness; o.angle = b.angle; o.stems = i32s(b.stems);
		g.beams.push_back(std::move(o));
	}

	// MUSC
	Musc& m = d.musc;
	std::map<int, I32s> eventsOfHead;
	if (B) for (const auto& e : B->events) for (int hh : e.heads) eventsOfHead[hh].push_back(e.id);
	for (const auto& x : G.heads) {
		Note n; n.head = x.id; n.staff = x.staff; n.stems = i32s(x.stems); n.pos = x.pos;
		auto it = eventsOfHead.find(x.id);
		if (it != eventsOfHead.end()) n.events = it->second;
		n.stepValid = stepOf(x.pos, n.step) ? 1 : 0;
		if (!n.stepValid) n.step = 0;
		n.fill = x.hollow ? 1 : 0; n.flags = (uint8_t)((x.split ? 1 : 0) | (x.hasFillAlt ? 2 : 0));
		m.notes.push_back(n);
	}
	if (B) {
		for (const auto& e : B->events) {
			Event o;
			o.id = e.id; o.stem = e.stem; o.staff = e.staff; o.measure = e.measure; o.u = e.u; o.dir = (uint8_t)e.dir; o.fill = fillCode(e.fill);
			const bool hasDur = e.readable && e.single;
			o.flags = (uint8_t)((e.readable ? 1 : 0) | (hasDur ? 2 : 0) | (e.hasValue ? 4 : 0));
			o.kind = (uint8_t)(e.kind == "pauză" ? 1 : e.kind == "nimic" ? 2 : e.kind == "nedecis" ? 3 : 0);
			o.symbol = e.symbol;
			o.beamCount = e.beamCount;
			o.hypFlags = (uint8_t)e.flags; o.hypDots = (uint8_t)e.dots;
			if (hasDur) o.duration = r64(e.dur);
			if (e.hasValue) o.value = r64(e.value);
			o.factor = r64(e.factor);
			o.heads = i32s(e.heads); o.tuplets = i32s(e.tuplets); o.vars = i32s(e.vars);
			for (const auto& x : e.options) o.options.push_back(r64(x));
			if (e.readable)
				for (size_t b = 0; b < e.byBeta.size(); b++) for (const auto& rd : e.byBeta[b]) {
					Reading x; x.dur = r64(rd.dur); x.ink = rd.flag ? 1 : 0;
					for (size_t k = 0; k < e.vars.size(); k++) x.when.emplace_back((int32_t)e.vars[k], (uint8_t)((b >> k) & 1u));
					o.readings.push_back(std::move(x));
				}
			o.sources = e.sources; o.why = e.why;
			m.events.push_back(std::move(o));
		}
		for (const auto& x : B->measures) {
			Measure o; o.id = x.id; o.staff = x.staff; o.index = x.index; o.barL = x.barL; o.barR = x.barR; o.bounds = boundsCode(x); o.events = i32s(x.events);
			m.measures.push_back(std::move(o));
			// tupletele implicite din soluția unică a măsurii (Stratul 4, L4-4): fapte ale soluției, nu alegeri
			for (const auto& kv : x.detail) {
				if (kv.first != "solution") continue;
				const Val* ts = kv.second.get("tuplets");
				if (!ts) continue;
				for (const auto& t : ts->a) {
					Tuplet tp; tp.id = (int32_t)m.tuplets.size(); tp.measure = x.id; tp.kind = 1;
					const std::string ratio = t.get("ratio")->s;
					const size_t c = ratio.find(':');
					tp.p = std::stoll(ratio.substr(0, c)); tp.q = std::stoll(ratio.substr(c + 1));
					tp.nominal = r64(brain::Rat::parse(t.get("nominal")->s)); tp.actual = r64(brain::Rat::parse(t.get("actual")->s));
					for (const auto& e : t.get("stems")->a) tp.stems.push_back((int32_t)e.n);
					for (const auto& e : t.get("events")->a) tp.events.push_back((int32_t)e.n);
					m.tuplets.push_back(std::move(tp));
				}
			}
		}
	}
	for (const auto& l : G.headStem) m.headStem.push_back(HeadStem{l.stemId, l.headId, (uint8_t)(l.left ? 0 : 1), (uint8_t)l.end});
	for (const auto& l : G.beamStem) m.beamStem.push_back(BeamStem{l.beamId, l.stemId});
	for (const auto& grp : G.beamGroups) m.beamGroups.push_back(i32s(grp));

	// AMBG
	Ambg& a = d.ambg;
	a.ok = B ? 1 : 0; a.error = brainError;
	a.layer3Signals = G.signals;
	a.staffSignals = G.staffSignals;
	altsOf(a);
	if (B) {
		for (const auto& x : B->measures) {
			MVerdict v;
			v.measure = x.id; v.verdict = x.verdict;
			v.flags = (uint8_t)((x.hasTotal ? 1 : 0) | (x.inkContradiction ? 2 : 0) | (x.hasSumReadable ? 4 : 0) | (x.tupletForbidden == "cerneală-neexplicată" ? 8 : 0) | (x.tupletForbidden == "citiri-multiple" ? 16 : 0) | (x.tupletForbidden == "fără-dovadă-vizuală" ? 32 : 0));
			if (x.hasTotal) v.total = r64(x.total);
			for (const auto& t : x.totals) v.totals.push_back(r64(t));
			v.gapKind = x.gapKind; if (!x.gapKind.empty()) v.gap = r64(x.gap);
			if (x.counted) v.readings = x.readings.str();
			if (x.hasSolutions) v.solutions = x.solutions.str();
			v.via = x.via; v.vars = i32s(x.vars); v.unread = i32s(x.unread);
			if (x.hasSumReadable) v.sumReadable = r64(x.sumReadable);
			v.overflow = x.overflow; v.search = x.search;
			v.detail = jobj(x.detail);
			v.signals = x.signals;
			if (x.verdict == "incomplet") { v.blocked = x.blocked; v.rule = x.rule; }
			for (const auto& u : x.unexplained) v.unexplained.push_back(uelem(u));
			a.measures.push_back(std::move(v));
		}
		for (const auto& u : B->unexplained) a.unexplained.push_back(uelem(u));
		for (const auto& x : B->vars) {
			Var v; v.id = x.id; v.kind = x.kind; v.stems = i32s(x.stems); v.events = i32s(x.events); v.measures = i32s(x.measures);
			v.readings = x.labels; v.options = i32s(x.options); v.value = x.value;
			a.vars.push_back(std::move(v));
		}
		a.scoreSignals = B->signals;
		// (clasele neacoperite: lista scrisă de Stratul 4 în ieșirea lui serializată — vezi brain/write.cpp)
		io::JW jb; brain::write(jb, *B);
		const Val bj = io::JR(jb.out).parse();
		if (const Val* u = bj.get("uncovered")) for (const auto& s : u->a) a.uncovered.push_back(s.s);
	}
	// SYST (înainte de PERF: redarea se sincronizează pe coloanele lui)
	d.syst = systOf(G, B);
	if (B) d.perf = perfOf(d, *B);
	else { d.perf.clefs = clefsOf(d); d.perf.basis = BASIS; d.perf.tempos.push_back(Tempo{Rat64{0, 1}, 120}); }
	return d;
}

} // namespace format
