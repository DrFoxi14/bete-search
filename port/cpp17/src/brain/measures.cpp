// IDSR · port C++17 · STRATUL 4 — evenimentele, citirile lor, variabilele comune și măsurile, direct din G.
//
// §5 · invariantul (A): INCIDENȚA (o bară e a portativului dacă îl taie; un cap e al tijei dacă se ating; o grindă e a
// tijei dacă se ating) și ORDINEA RELATIVĂ de-a lungul portativului (u: care bară vine înaintea cărei note). Pen Test: o
// bară trasă strâmb, scurtă sau înclinată tot separă notele de o parte și de alta; distanța dintre ele nu contează și nu
// se citește. `u` apare doar în comparații (<, ==), niciodată în aritmetică; S, grosimi, unghiuri — deloc.
// §5 · invariantul (B, L4-3): citirile unui eveniment sunt EXACT cele declarate de contractul Stratului 3
// (stems[].alternatives, heads[].alternatives) — nicio citire inventată, niciuna preferată; legarea lor vine din semnalul
// grindă-ambiguă: o singură trăsătură de portativ, incidentă capetelor libere ale tuturor tijelor numite, e grindă pentru
// toate sau pentru niciuna (identitatea trăsăturii e topologică). Contradicția de umplere: un cap gol (hârtie închisă) pe
// o tijă cu grinzi (incidență) — două citiri, niciuna aleasă. Pen Test: nicio mărime desenată nu intră; o grindă trasă
// strâmb pe linie e tot o trăsătură comună. Grupele de grinzi candidate la tuplet: conectivitate (grinzile comune), nu
// distanțe. Strat: 4 (citește doar contractul serializat al Stratului 3).
#include <algorithm>
#include <map>
#include <set>
#include <string>

#include "brain.hpp"

namespace brain {

namespace detail {

namespace {

void addWhy(Event& e, const std::string& w) { if (std::find(e.why.begin(), e.why.end(), w) == e.why.end()) e.why.push_back(w); }
void addSrc(Event& e, const std::string& w) { if (std::find(e.sources.begin(), e.sources.end(), w) == e.sources.end()) e.sources.push_back(w); }

// durate distincte (forma redusă e unică) → citirea; o durată e „curată” dacă CEL PUȚIN un drum spre ea e curat
using DurMap = std::map<std::pair<int64_t, int64_t>, Reading>;
void put(DurMap& m, const Rat& d, bool flag) {
	const auto key = std::make_pair(d.num(), d.den());
	auto it = m.find(key);
	if (it == m.end()) m[key] = Reading{d, flag};
	else it->second.flag = it->second.flag && flag;
}

// citirile unui acord cu k grinzi pe tijă. Fiecare cap: plin → 2^−k; gol → 2 dacă k = 0, iar pe o tijă cu grinzi (D-L4 a)
// 2 SAU 2^−k, ambele cu contradicție-în-cerneală (cerneala se contrazice; nu se alege). Un cap cu umplerea ambiguă (D5) dă
// citirile ambelor umpleri. Acordul (tijă comună) = duratele comune tuturor capetelor; cere contradicție dacă vreun cap o cere.
DurMap chordReadings(const IStem& s, int k, const std::map<int, const IHead*>& headById) {
	std::vector<DurMap> per;
	for (int hid : s.heads) {
		const IHead& h = *headById.at(hid);
		DurMap m;
		const bool fills[2] = {h.hollow, !h.hollow};
		for (int f = 0; f < (h.altFill ? 2 : 1); f++) {
			if (!fills[f]) put(m, Rat::pow2neg(k), false);
			else if (k == 0) put(m, Rat(2), false);
			else { put(m, Rat(2), true); put(m, Rat::pow2neg(k), true); }
		}
		per.push_back(std::move(m));
	}
	DurMap out;
	if (per.empty()) return out;
	for (const auto& kv : per[0]) {
		bool all = true, flag = kv.second.flag;
		for (size_t i = 1; i < per.size() && all; i++) {
			auto it = per[i].find(kv.first);
			if (it == per[i].end()) all = false; else flag = flag || it->second.flag;
		}
		if (all) out[kv.first] = Reading{kv.second.dur, flag};
	}
	return out;
}

// limita enumerării atribuirilor unei singure tije (o tijă numită de foarte multe semnale grindă-ambiguă): o limită de
// RESURSE, nu un criteriu muzical — dincolo de ea, „căutare-incompletă”, niciodată o citire aleasă
constexpr size_t STEM_VARS_LIMIT = 16;

// evenimentul unei tije: capetele ei și citirile ei pentru fiecare atribuire a variabilelor comune care o numesc
Event stemEvent(const IStem& s, const std::vector<int>& vars, const Rat& factor, const std::map<int, const IHead*>& headById) {
	Event e;
	e.stem = s.id; e.heads = s.heads; e.staff = s.staff; e.u = s.u; e.dir = s.dir; e.beamCount = s.beamCount;
	e.vars = vars; e.factor = factor;
	if (s.heads.empty()) addWhy(e, "tijă-fără-cap");
	int nHollow = 0;
	bool altFill = false;
	for (int hid : s.heads) {
		const IHead& h = *headById.at(hid);
		if (h.staff != s.staff) addWhy(e, "eveniment-între-portative");
		if (h.stems.size() > 1) addWhy(e, "cap-pe-mai-multe-tije"); // (polifonie: în afara modelului monofonic v1)
		if (h.hollow) nHollow++;
		altFill = altFill || h.altFill;
	}
	e.fill = s.heads.empty() ? "" : nHollow == (int)s.heads.size() ? "gol" : nHollow == 0 ? "plin" : "mixt";
	if (!vars.empty()) addSrc(e, "grindă-ambiguă");
	else if (!s.altBeamCounts.empty()) addSrc(e, "grindă-alternativă"); // (alternativă fără semnal de legare: alegere locală)
	if (altFill) addSrc(e, "umplere-ambiguă");
	if (!e.why.empty()) return e;
	if (vars.size() > STEM_VARS_LIMIT) { addWhy(e, "căutare-incompletă"); return e; }
	std::set<int> allowed = {s.beamCount};
	for (int c : s.altBeamCounts) allowed.insert(c);
	try {
		std::set<std::pair<int64_t, int64_t>> distinct;
		bool any = false, flagged = false;
		for (size_t beta = 0; beta < ((size_t)1 << vars.size()); beta++) {
			// grinzile tijei: citirea de bază + câte o grindă pentru fiecare variabilă activă; atribuirea e consistentă doar
			// dacă numărul rezultat e unul declarat de contract (altfel: nicio citire pentru ea)
			std::vector<int> ks;
			if (!vars.empty()) { const int k = s.beamCount + __builtin_popcountll((unsigned long long)beta); if (allowed.count(k)) ks.push_back(k); }
			else ks.assign(allowed.begin(), allowed.end());
			DurMap acc;
			for (int k : ks) for (const auto& kv : chordReadings(s, k, headById)) put(acc, kv.second.dur, kv.second.flag);
			std::vector<Reading> rs;
			for (const auto& kv : acc) rs.push_back(Reading{kv.second.dur * factor, kv.second.flag});
			std::sort(rs.begin(), rs.end(), [](const Reading& a, const Reading& b) { return a.dur < b.dur; });
			for (const auto& r : rs) { distinct.insert({r.dur.num(), r.dur.den()}); flagged = flagged || r.flag; }
			any = any || !rs.empty();
			e.byBeta.push_back(std::move(rs));
		}
		if (!any) { addWhy(e, "acord-contradictoriu"); e.byBeta.clear(); return e; }
		if (flagged) addSrc(e, "contradicție-umplere");
		if (distinct.size() == 1) { e.single = true; e.dur = Rat::of(distinct.begin()->first, distinct.begin()->second); }
	} catch (const Overflow&) { addWhy(e, "depășire-aritmetică"); e.byBeta.clear(); return e; }
	e.readable = true;
	return e;
}

JV s3Signal(const ISignal& sg) {
	return jobj({{"kind", jstr(sg.kind)}, {"stems", jints(sg.stems)}, {"heads", jints(sg.heads)}, {"source", jstr("Stratul 3")}});
}

// pozițiile (în ordinea măsurii) ale evenimentelor unui set de tije: într-o singură măsură și contiguu, sau motivul
struct Span { int measure = -1; std::vector<int> pos, between; std::vector<int> measures; };
Span spanOf(const std::vector<int>& stems, const std::map<int, int>& eventOfStem, const Out& o) {
	Span sp;
	std::vector<int> evs;
	std::set<int> ms;
	for (int sid : stems) { const int e = eventOfStem.at(sid); evs.push_back(e); ms.insert(o.events[e].measure); }
	for (int m : ms) if (m >= 0) sp.measures.push_back(m);
	if (ms.size() > 1 || ms.count(-1)) return sp;
	sp.measure = *ms.begin();
	const Measure& m = o.measures[sp.measure];
	for (int e : evs) sp.pos.push_back((int)(std::find(m.events.begin(), m.events.end(), e) - m.events.begin()));
	std::sort(sp.pos.begin(), sp.pos.end());
	sp.pos.erase(std::unique(sp.pos.begin(), sp.pos.end()), sp.pos.end());
	for (int p = sp.pos.front(); p <= sp.pos.back(); p++) if (std::find(evs.begin(), evs.end(), m.events[p]) == evs.end()) sp.between.push_back(m.events[p]);
	return sp;
}

} // namespace

void buildMeasures(const In& in, Out& o) {
	std::map<int, const IHead*> headById;
	for (const auto& h : in.heads) headById[h.id] = &h;
	std::vector<const IStem*> stems;
	for (const auto& s : in.stems) stems.push_back(&s);
	std::sort(stems.begin(), stems.end(), [](const IStem* a, const IStem* b) { return a->id < b->id; });
	std::vector<const IHead*> heads;
	for (const auto& h : in.heads) heads.push_back(&h);
	std::sort(heads.begin(), heads.end(), [](const IHead* a, const IHead* b) { return a->id < b->id; });

	// 0. variabilele comune (L4-3, P2b): una pe semnal grindă-ambiguă; semnalele cu ACEEAȘI mulțime de tije dau aceeași
	//    citire (o grindă în plus pe exact acele tije) — o singură variabilă. Ordinea: după mulțimea tijelor (nu după
	//    ordinea tablourilor din G)
	std::set<std::vector<int>> varStems;
	for (const auto& sg : in.signals) {
		if (sg.kind != "grindă-ambiguă") continue;
		std::vector<int> st = sg.stems;
		std::sort(st.begin(), st.end());
		st.erase(std::unique(st.begin(), st.end()), st.end());
		varStems.insert(st);
	}
	std::map<int, std::vector<int>> varsOfStem;
	for (const auto& st : varStems) {
		Var v;
		v.id = (int)o.vars.size(); v.kind = "grindă-ambiguă"; v.stems = st;
		for (int sid : st) varsOfStem[sid].push_back(v.id);
		o.vars.push_back(std::move(v));
	}
	// tupletele explicite: factorul exact q/p pe fiecare tijă numită (tuplete încuibate: produsul)
	std::map<int, Rat> factorOf;
	std::map<int, std::vector<int>> tupletsOf;
	std::set<int> factorOverflow;
	for (size_t t = 0; t < in.tuplets.size(); t++) {
		std::vector<int> st = in.tuplets[t].stems;
		std::sort(st.begin(), st.end());
		st.erase(std::unique(st.begin(), st.end()), st.end());
		for (int sid : st) {
			tupletsOf[sid].push_back((int)t);
			try { factorOf[sid] = (factorOf.count(sid) ? factorOf[sid] : Rat(1)) * Rat::of(in.tuplets[t].q, in.tuplets[t].p); }
			catch (const Overflow&) { factorOverflow.insert(sid); }
		}
	}

	// 1. evenimentele: o tijă cu capetele ei; un cap fără tijă e un eveniment fără citire (ex. notă întreagă — clasă pe
	//    care nucleul nu o dă încă; nu i se ghicește durata)
	std::map<int, int> eventOfStem, eventOfHead;
	for (const IStem* s : stems) {
		auto vi = varsOfStem.find(s->id);
		Event e = stemEvent(*s, vi == varsOfStem.end() ? std::vector<int>{} : vi->second, factorOf.count(s->id) ? factorOf[s->id] : Rat(1), headById);
		if (tupletsOf.count(s->id)) e.tuplets = tupletsOf[s->id];
		if (factorOverflow.count(s->id)) { addWhy(e, "depășire-aritmetică"); e.readable = false; e.byBeta.clear(); }
		e.id = (int)o.events.size();
		eventOfStem[s->id] = e.id;
		for (int h : s->heads) if (!eventOfHead.count(h)) eventOfHead[h] = e.id;
		o.events.push_back(std::move(e));
	}
	for (const IHead* h : heads) {
		if (!h->stems.empty()) continue;
		Event e;
		e.id = (int)o.events.size(); e.heads = {h->id}; e.staff = h->staff; e.u = h->u; e.fill = h->hollow ? "gol" : "plin";
		addWhy(e, "cap-fără-tijă");
		eventOfHead[h->id] = e.id;
		o.signals.push_back(jobj({{"kind", jstr("cap-fără-tijă")}, {"heads", jints({h->id})}, {"note", jstr("capul nu e incident niciunei tije: durata lui nu se citește din nucleu (nu se ghicește)")}}));
		o.events.push_back(std::move(e));
	}

	// 2. măsurile fiecărui portativ: intervalele dintre barele incidente, în ordinea lui u
	std::vector<int> staves = in.staves;
	std::sort(staves.begin(), staves.end());
	for (int s : staves) {
		std::vector<std::pair<double, int>> bars; // (u pe portativ, id)
		std::vector<int> unplaced;
		for (const auto& b : in.bars) {
			if (std::find(b.staves.begin(), b.staves.end(), s) == b.staves.end()) continue;
			if (std::find(b.uNull.begin(), b.uNull.end(), s) != b.uNull.end()) { unplaced.push_back(b.id); continue; }
			for (const auto& kv : b.u) if (kv.first == s) bars.emplace_back(kv.second, b.id);
		}
		std::vector<int> evs;
		for (const auto& e : o.events) if (e.staff == s) evs.push_back(e.id);
		if (!unplaced.empty()) { // o bară fără poziție pe portativ: intervalele nu se pot delimita (nu se ghicește unde e)
			std::sort(unplaced.begin(), unplaced.end());
			o.signals.push_back(jobj({{"kind", jstr("portativ-nedelimitat")}, {"staff", jnum(s)}, {"bars", jints(unplaced)}, {"note", jstr("bara n-are poziție pe portativ: măsurile lui nu se pot delimita")}}));
			continue;
		}
		std::sort(bars.begin(), bars.end());
		const int n = (int)bars.size();
		// intervalul unui punct: câte bare sunt strict înaintea lui; pe o bară (u egal) = nedecis
		const auto slot = [&](double u, bool& onBar) {
			int k = 0;
			for (const auto& b : bars) { if (b.first < u) k++; else if (b.first == u) onBar = true; }
			return k;
		};
		std::vector<std::vector<int>> inSlot(n + 1);
		for (int id : evs) {
			Event& e = o.events[id];
			bool onBar = false;
			const int k = slot(e.u, onBar);
			for (int h : e.heads) { bool ob = false; if (slot(headById.at(h)->u, ob) != k || ob) onBar = true; }
			if (onBar) { addWhy(e, "eveniment-pe-bară"); e.readable = false; }
			inSlot[k].push_back(id);
		}
		int index = 0;
		for (int k = 0; k <= n; k++) {
			const bool closed = k > 0 && k < n;
			if (inSlot[k].empty() && !closed) continue; // (marginea portativului fără nimic: nu e măsură)
			Measure m;
			m.id = (int)o.measures.size(); m.staff = s; m.index = index++;
			m.barL = k > 0 ? bars[k - 1].second : -1;
			m.barR = k < n ? bars[k].second : -1;
			m.events = inSlot[k];
			std::sort(m.events.begin(), m.events.end(), [&](int a, int b) { const Event &x = o.events[a], &y = o.events[b]; return x.u < y.u || (x.u == y.u && a < b); });
			for (size_t i = 1; i < m.events.size(); i++)
				if (o.events[m.events[i - 1]].u == o.events[m.events[i]].u)
					m.signals.push_back(jobj({{"kind", jstr("ordine-egală")}, {"events", jints({m.events[i - 1], m.events[i]})}, {"note", jstr("aceeași poziție de-a lungul portativului: ordinea lor nu e dată de cerneală")}}));
			for (int id : m.events) o.events[id].measure = m.id;
			o.measures.push_back(std::move(m));
		}
	}

	// 3. grupele de grinzi: într-o singură măsură și consecutive (monofonic, v1) — altfel se semnalează (nu se mută nimic).
	//    O grupă ÎNTREAGĂ (o măsură, contiguă, evenimente citibile, fără tuplet explicit, fără suprapunere cu alta) e
	//    candidată la tupletul implicit (L4-4, D-L3 a)
	std::vector<std::pair<std::vector<int>, Span>> whole;
	for (const auto& g : in.beamGroups) {
		const Span sp = spanOf(g, eventOfStem, o);
		if (sp.measure < 0) {
			for (int m : sp.measures) o.measures[m].signals.push_back(jobj({{"kind", jstr("grupă-peste-măsuri")}, {"stems", jints(g)}, {"measures", jints(sp.measures)}}));
			continue;
		}
		Measure& m = o.measures[sp.measure];
		if (!sp.between.empty()) { m.signals.push_back(jobj({{"kind", jstr("grupă-necontiguă")}, {"stems", jints(g)}, {"between", jints(sp.between)}, {"note", jstr("alte evenimente stau între tijele grupei (polifonie sau eroare de legătură)")}})); continue; }
		bool ok = sp.pos.size() >= 2;
		for (int p : sp.pos) { const Event& e = o.events[m.events[p]]; ok = ok && e.readable && e.tuplets.empty(); }
		if (ok) whole.push_back({g, sp});
	}
	std::sort(whole.begin(), whole.end(), [](const std::pair<std::vector<int>, Span>& a, const std::pair<std::vector<int>, Span>& b) {
		return a.second.measure < b.second.measure || (a.second.measure == b.second.measure && a.second.pos.front() < b.second.pos.front());
	});
	for (const auto& w : whole) {
		Measure& m = o.measures[w.second.measure];
		const int a = w.second.pos.front(), b = w.second.pos.back();
		bool overlap = false;
		for (const auto& g : m.groups) overlap = overlap || !(b < g.first || a > g.second);
		std::vector<int> gs = w.first;
		std::sort(gs.begin(), gs.end());
		if (overlap) { m.signals.push_back(jobj({{"kind", jstr("grupă-suprapusă")}, {"stems", jints(gs)}, {"note", jstr("grupa se suprapune cu altă grupă: nu e candidată la tuplet implicit")}})); continue; }
		m.groups.push_back({a, b});
		m.groupStems.push_back(gs);
	}

	// 4. tupletele explicite: în afara unei singure măsuri sau necontigue — semnalate (factorul rămâne aplicat: e faptul cernelii)
	for (size_t t = 0; t < in.tuplets.size(); t++) {
		const Span sp = spanOf(in.tuplets[t].stems, eventOfStem, o);
		const std::string ratio = std::to_string(in.tuplets[t].p) + ":" + std::to_string(in.tuplets[t].q);
		if (sp.measure < 0) { for (int m : sp.measures) o.measures[m].signals.push_back(jobj({{"kind", jstr("tuplet-peste-măsuri")}, {"tuplet", jnum((double)t)}, {"ratio", jstr(ratio)}, {"measures", jints(sp.measures)}})); continue; }
		if (!sp.between.empty()) o.measures[sp.measure].signals.push_back(jobj({{"kind", jstr("tuplet-necontiguu")}, {"tuplet", jnum((double)t)}, {"ratio", jstr(ratio)}, {"between", jints(sp.between)}}));
	}

	// 5. variabilele comune: evenimentele și măsurile lor; măsurile își știu variabilele
	for (auto& v : o.vars) {
		std::set<int> ms;
		for (int sid : v.stems) { const int e = eventOfStem.at(sid); v.events.push_back(e); if (o.events[e].measure >= 0) ms.insert(o.events[e].measure); }
		v.measures.assign(ms.begin(), ms.end());
		for (int m : v.measures) o.measures[m].vars.push_back(v.id);
	}
	for (auto& m : o.measures) { std::sort(m.vars.begin(), m.vars.end()); m.vars.erase(std::unique(m.vars.begin(), m.vars.end()), m.vars.end()); }

	// 6. semnalele Stratului 3, pe măsurile evenimentelor pe care le numesc (urmărire)
	for (const auto& sg : in.signals) {
		std::set<int> ms;
		for (int sid : sg.stems) { auto it = eventOfStem.find(sid); if (it != eventOfStem.end()) ms.insert(o.events[it->second].measure); }
		for (int hid : sg.heads) { auto it = eventOfHead.find(hid); if (it != eventOfHead.end()) ms.insert(o.events[it->second].measure); }
		for (int m : ms) if (m >= 0) o.measures[m].signals.push_back(s3Signal(sg));
	}
}

} // namespace detail

} // namespace brain
