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
// §5 · invariantul (M3): granița compusă = bare vecine în ORDINE pe fiecare portativ, fără cerneală între ele (contractul
// Stratului 3) — între ele nu e nicio măsură; coloana își numește măsurile prin id-urile barelor (egalitate de id-uri, nicio
// poziție); apartenența ambiguă a capului din gol e o variabilă cu exact cele două citiri ale contractului (A dat, B
// alternativ), măsura lui B fiind cea din aceeași coloană. Pen Test: o bară dublă trasă în grabă, oricât de apropiate ori
// groase ar fi barele, rămâne o pereche vecină fără cerneală între ele; poziția capului în gol (mai aproape de A sau de B)
// nu se citește. Strat: 4.
#include <algorithm>
#include <map>
#include <set>
#include <stdexcept>
#include <string>
#include <tuple>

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

// evenimentul unei tije: capetele ei și citirile ei pentru fiecare atribuire a variabilelor comune care o numesc.
// (2f′ H5) alt[k] ≥ 0: vars[k] e variabila citire-concurentă a tijei, iar altDur durata simbolului alternativ (0 = niciun
// eveniment); când ea e 1, citirea evenimentului e EXACT acea durată (× factorul tupletelor explicite), oricare ar fi
// celelalte variabile; când e 0, citirile de notă, ca fără ea.
// (Valul 1) hb.flagBit ≥ 0: vars[flagBit] e variabila steag-ambiguu — la 1, nivelul tijei e beamCount + flags (exact,
// fără alegere locală); hb.dotBit ≥ 0: vars[dotBit] e variabila punct-ambiguu — la 1, fiecare citire de notă × (2 − 2^−dots)
struct HypBits { int flagBit = -1, flags = 0, dotBit = -1, dots = 0; };
Event stemEvent(const IStem& s, const std::vector<int>& vars, int altBit, const Rat& altDur, const Rat& factor, const std::map<int, const IHead*>& headById, const HypBits& hb) {
	Event e;
	e.stem = s.id; e.heads = s.heads; e.staff = s.staff; e.u = s.u; e.dir = s.dir; e.beamCount = s.beamCount;
	e.vars = vars; e.factor = factor;
	if (altBit >= 0) e.concurrent = vars[(size_t)altBit];
	if (hb.flagBit >= 0) e.flags = hb.flags;
	if (hb.dotBit >= 0) e.dots = hb.dots;
	if (s.dots > 0) e.dots = s.dots; // (engine2) punctul FAPT: fără variabilă, în fiecare citire
	unsigned long long grindMask = 0;
	for (size_t k = 0; k < vars.size(); k++) if ((int)k != altBit && (int)k != hb.flagBit && (int)k != hb.dotBit) grindMask |= 1ull << k;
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
	if (grindMask) addSrc(e, "grindă-ambiguă");
	else if (!s.altBeamCounts.empty()) addSrc(e, "grindă-alternativă"); // (alternativă fără semnal de legare: alegere locală)
	if (altFill) addSrc(e, "umplere-ambiguă");
	if (altBit >= 0) addSrc(e, "citire-concurentă");
	if (hb.flagBit >= 0) addSrc(e, "steag-ambiguu");
	if (hb.dotBit >= 0) addSrc(e, "punct-ambiguu");
	if (!e.why.empty()) return e;
	if (vars.size() > STEM_VARS_LIMIT) { addWhy(e, "căutare-incompletă"); return e; }
	std::set<int> allowed = {s.beamCount};
	for (int c : s.altBeamCounts) allowed.insert(c);
	try {
		std::set<std::pair<int64_t, int64_t>> distinct;
		bool any = false, flagged = false;
		for (size_t beta = 0; beta < ((size_t)1 << vars.size()); beta++) {
			std::vector<Reading> rs;
			if (altBit >= 0 && ((beta >> altBit) & 1u)) rs.push_back(Reading{altDur * factor, false}); // (H5) simbolul alternativ
			else {
				// grinzile tijei: citirea de bază + câte o grindă pentru fiecare variabilă grindă-ambiguă activă; atribuirea e
				// consistentă doar dacă numărul rezultat e unul declarat de contract (altfel: nicio citire pentru ea)
				// (Valul 1) cu variabila steag-ambiguu, nivelul e beamCount + (bitul ? flags : 0) — Stratul 3 nu pune un steag
				// pe o tijă cu grindă expusă (input.cpp), deci nicio altă alegere de nivel; cu punct-ambiguu la 1, × (2 − 2^−dots)
				std::vector<int> ks;
				if (hb.flagBit >= 0) ks.push_back(s.beamCount + (((beta >> hb.flagBit) & 1u) ? hb.flags : 0));
				else if (grindMask) { const int k = s.beamCount + __builtin_popcountll((unsigned long long)beta & grindMask); if (allowed.count(k)) ks.push_back(k); }
				else ks.assign(allowed.begin(), allowed.end());
				const bool dotted = s.dots > 0 || (hb.dotBit >= 0 && ((beta >> hb.dotBit) & 1u));
				const Rat dotF = dotted ? Rat(2) - Rat::pow2neg(s.dots > 0 ? s.dots : hb.dots) : Rat(1);
				DurMap acc;
				for (int k : ks) for (const auto& kv : chordReadings(s, k, headById)) put(acc, dotted ? kv.second.dur * dotF : kv.second.dur, kv.second.flag);
				for (const auto& kv : acc) rs.push_back(Reading{kv.second.dur * factor, kv.second.flag});
				std::sort(rs.begin(), rs.end(), [](const Reading& a, const Reading& b) { return a.dur < b.dur; });
				any = any || !rs.empty(); // (citirea de notă: dacă nu există în nicio atribuire, acordul se contrazice — și
				                          // simbolul alternativ nu „repară” un eveniment necitit)
			}
			for (const auto& r : rs) { distinct.insert({r.dur.num(), r.dur.den()}); flagged = flagged || r.flag; }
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

void buildMeasures(const In& in, Out& o, const Meter& meter) {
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
		v.id = (int)o.vars.size(); v.kind = "grindă-ambiguă"; v.stems = st; v.labels = {"fără grindă", "grindă pe linie"};
		for (int sid : st) varsOfStem[sid].push_back(v.id);
		o.vars.push_back(std::move(v));
	}
	// 0b. (2f′ H5) citire-concurentă: o variabilă pe semnal (o tijă e numită de cel mult unul — input.cpp). Duratele
	//     simbolului alternativ le dă Stratul 4, din clasa și forma lui: pauza „bloc-așezat” = 2 pătrimi, „zigzag” = 1,
	//     „cârlig” ×k = 2^−k; alterația și cheia nu sunt evenimente (0). Ordinea: după mulțimea tijelor.
	std::map<std::vector<int>, size_t> altSignal;
	for (size_t si = 0; si < in.signals.size(); si++) {
		if (in.signals[si].kind != "citire-concurentă") continue;
		std::vector<int> st = in.signals[si].stems;
		std::sort(st.begin(), st.end());
		altSignal[st] = si;
	}
	std::map<int, std::pair<int, Rat>> altOfStem; // tijă → (variabila, durata alternativă)
	for (const auto& kv : altSignal) {
		const ISignal& sg = in.signals[kv.second];
		Var v;
		v.id = (int)o.vars.size(); v.kind = "citire-concurentă"; v.stems = kv.first; v.signal = (int)kv.second;
		Rat d(0);
		std::string lab;
		if (sg.alt.cls == "pauză") {
			d = sg.alt.shape == "bloc-așezat" ? Rat(2) : sg.alt.shape == "zigzag" ? Rat(1) : Rat::pow2neg(sg.alt.hooks);
			v.alt = "pauză";
			lab = "pauză " + sg.alt.shape + (sg.alt.shape == "cârlig" ? " ×" + std::to_string(sg.alt.hooks) : "") + ": " + d.str() + " pătrimi";
		} else { v.alt = "nimic"; lab = sg.alt.cls + ": niciun eveniment"; }
		v.labels = {"notă (cap + tijă: citirea dată)", lab};
		for (int sid : v.stems) { varsOfStem[sid].push_back(v.id); altOfStem[sid] = {v.id, d}; }
		o.vars.push_back(std::move(v));
	}
	// 0c. (Valul 1) ipotezele de ritm ale Stratului 3: o variabilă pe semnal steag-ambiguu (k steaguri) / punct-ambiguu
	//     (d puncte), fiecare pe o singură tijă (input.cpp). Ordinea: după tijă, steagul înaintea punctului.
	std::map<std::pair<int, int>, size_t> hypSignal; // (tijă, 0 steag / 1 punct) → semnal
	for (size_t si = 0; si < in.signals.size(); si++) {
		const ISignal& sg = in.signals[si];
		if (sg.inactive) continue; // (neevaluată: solve.cpp, garda 2f′ a ipotezelor)
		if (sg.kind == "steag-ambiguu") hypSignal[{sg.stems[0], 0}] = si;
		else if (sg.kind == "punct-ambiguu") hypSignal[{sg.stems[0], 1}] = si;
	}
	std::map<int, HypBits> hypOfStem; // (biții se fixează mai jos, la eveniment: aici, id-urile variabilelor)
	std::map<int, std::pair<int, int>> hypVarOfStem; // tijă → (variabila steag, variabila punct), −1
	for (const auto& kv : hypSignal) {
		const ISignal& sg = in.signals[kv.second];
		const bool flag = kv.first.second == 0;
		Var v;
		v.id = (int)o.vars.size(); v.kind = sg.kind; v.stems = {kv.first.first}; v.signal = (int)kv.second;
		const int n = flag ? sg.flags : sg.dots;
		v.labels = flag ? std::vector<std::string>{"fără steag", n == 1 ? "1 steag" : std::to_string(n) + " steaguri"}
		                : std::vector<std::string>{"fără punct", n == 1 ? "1 punct" : std::to_string(n) + " puncte"};
		varsOfStem[kv.first.first].push_back(v.id);
		auto& hv = hypVarOfStem.emplace(kv.first.first, std::make_pair(-1, -1)).first->second;
		HypBits& hb = hypOfStem[kv.first.first];
		if (flag) { hv.first = v.id; hb.flags = n; } else { hv.second = v.id; hb.dots = n; }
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
	// (RBAR, runda F8d) un cap al cărui inel e închis de cerneala unei bare (semnalul inel-cu-bară al Stratului 3) nu dă un
	// fapt de durată: evenimentul tijei lui rămâne fără citire
	std::set<int> barHeads;
	for (const auto& sg : in.signals) if (!sg.inactive && sg.kind == "inel-cu-bară") for (int h : sg.heads) barHeads.insert(h);
	for (const IStem* s : stems) {
		auto vi = varsOfStem.find(s->id);
		const std::vector<int> sv = vi == varsOfStem.end() ? std::vector<int>{} : vi->second;
		auto ai = altOfStem.find(s->id);
		const int altBit = ai == altOfStem.end() ? -1 : (int)(std::find(sv.begin(), sv.end(), ai->second.first) - sv.begin());
		HypBits hb;
		if (auto hi = hypVarOfStem.find(s->id); hi != hypVarOfStem.end()) {
			hb = hypOfStem[s->id];
			if (hi->second.first >= 0) hb.flagBit = (int)(std::find(sv.begin(), sv.end(), hi->second.first) - sv.begin());
			if (hi->second.second >= 0) hb.dotBit = (int)(std::find(sv.begin(), sv.end(), hi->second.second) - sv.begin());
		}
		Event e = stemEvent(*s, sv, altBit, ai == altOfStem.end() ? Rat(0) : ai->second.second, factorOf.count(s->id) ? factorOf[s->id] : Rat(1), headById, hb);
		if (tupletsOf.count(s->id)) e.tuplets = tupletsOf[s->id];
		if (factorOverflow.count(s->id)) { addWhy(e, "depășire-aritmetică"); e.readable = false; e.byBeta.clear(); }
		for (int h : s->heads) if (barHeads.count(h)) { addWhy(e, "inel-cu-bară"); e.readable = false; e.byBeta.clear(); break; }
		e.id = (int)o.events.size();
		eventOfStem[s->id] = e.id;
		for (int h : s->heads) if (!eventOfHead.count(h)) eventOfHead[h] = e.id;
		o.events.push_back(std::move(e));
	}
	for (const IHead* h : heads) {
		if (!h->stems.empty() || h->chord >= 0) continue;
		Event e;
		e.id = (int)o.events.size(); e.heads = {h->id}; e.staff = h->staff; e.u = h->u; e.fill = h->hollow ? "gol" : "plin";
		addWhy(e, "cap-fără-tijă");
		for (const IHead* g : heads) if (g->chord == h->id) e.heads.push_back(g->id);
		std::sort(e.heads.begin(), e.heads.end());
		for (int g : e.heads) eventOfHead[g] = e.id;
		o.signals.push_back(jobj({{"kind", jstr("cap-fără-tijă")}, {"heads", jints(e.heads)}, {"note", jstr("capul nu e incident niciunei tije: durata lui nu se citește din nucleu (nu se ghicește)")}}));
		o.events.push_back(std::move(e));
	}

	// 1c. (PAUZA DE MĂSURĂ) semnalul pauză-de-măsură al Stratului 3 → un eveniment fără tijă și fără capete, de felul
	//     „pauză”, cu simbolul = semnalul. §5 · invariantul: CONȚINEREA și ORDINEA — blocul e SINGURA cerneală a măsurii lui
	//     (contractul Stratului 3) și stă între barele ei; nicio mărime. Durata (dată mai jos, după ce măsurile există):
	//     blocul singur umple măsura — T, în orice metru —, deci cere metrul CERUT (fapt extern, D-L6); cu metrul dedus ori
	//     necunoscut evenimentul n-are citire (o pauză de măsură nu poate fi martor al metrului: e compatibilă cu orice T).
	//     Forma: „bloc-agățat” e semnul pauzei de măsură — o singură citire, T. „bloc-așezat” e semnul doimii-pauză (2
	//     pătrimi): dacă T = 2 e aceeași citire; altfel două citiri, {2, T} — pauza de măsură scrisă așezat (pe V1, W-43
	//     scrie întreaga așezată) —, iar ecuația măsurii alege (rezolvat-prin-ecuație, niciodată „dovedit”). Pen Test: partea
	//     blocului față de linie e o convenție de scriere pe care un autor o poate inversa fără ca pauza să-și piardă
	//     identitatea când e singură în măsură; de aceea partea nu hotărăște singură. Strat: 4.
	std::vector<int> restEvents;
	for (size_t si = 0; si < in.signals.size(); si++) {
		const ISignal& sg = in.signals[si];
		if (sg.kind != "pauză-de-măsură") continue;
		Event e;
		e.id = (int)o.events.size(); e.staff = sg.restStaff; e.u = sg.restU; e.kind = "pauză"; e.symbol = (int)si; e.hasPos = sg.restHasPos; e.pos = sg.restPos;
		restEvents.push_back(e.id);
		o.events.push_back(std::move(e));
	}

	// 1d. (PAUZA · ramura claude/idsr-vizual) semnalul `pauză` al Stratului 3: un simbol de pauză citit pe cerneală (portativul,
	//     locul u, forma) → un eveniment „pauză” fără tijă și fără capete, cu simbolul = semnalul; măsura lui e intervalul
	//     dintre bare în care cade u-ul (pasul 2, ca la orice eveniment). Durata o dă Stratul 4 din formă: cârlig ×k = 2^−k
	//     pătrimi (k = numărul cârligelor, o incidență), zigzag = 1; BLOCUL = două citiri, {2, 4} — partea lui față de linie e
	//     o convenție pe care un autor o poate inversa fără ca pauza să-și piardă identitatea (Pen Test, ca la 1c), deci nu
	//     hotărăște singură: ecuația măsurii alege (rezolvat-prin-ecuație, niciodată „dovedit” prin bloc). §5 · invariantul:
	//     ORDINEA u + forma ca fapt de cerneală al Stratului 3; nicio mărime. Strat: 4.
	for (size_t si = 0; si < in.signals.size(); si++) {
		const ISignal& sg = in.signals[si];
		if (sg.kind != "pauză") continue;
		Event e;
		e.id = (int)o.events.size(); e.staff = sg.restStaff; e.u = sg.restU; e.kind = "pauză"; e.symbol = (int)si; e.hasPos = sg.restHasPos; e.pos = sg.restPos;
		e.factor = in.factorAt(e.staff, e.u); // (pauza de sub un tuplet)
		std::vector<Reading> rs;
		if (sg.restShape == "cârlig") rs.push_back(Reading{Rat::pow2neg(sg.alt.hooks), false});
		else if (sg.restShape == "zigzag") rs.push_back(Reading{Rat(1), false});
		else if (sg.restShape == "bloc-așezat" && sg.restLook) rs.push_back(Reading{Rat(2), false}); // (așezat limpede pe linia din mijloc)
		else { rs.push_back(Reading{Rat(2), false}); rs.push_back(Reading{Rat(4), false}); addSrc(e, "pauză-bloc"); }
		for (Reading& r : rs) r.dur = r.dur * e.factor;
		if (rs.size() == 1) { e.single = true; e.dur = rs[0].dur; }
		e.byBeta.push_back(std::move(rs));
		e.readable = true;
		o.events.push_back(std::move(e));
	}

	// 1e. (pauza-ipoteză · engine2) cerneala izolată din portativ, grupată de Stratul 3 după formă (aceeași grupă = același
	//     simbol, scris de același scrib): un eveniment „pauză” pe membru, cu durata NECUNOSCUTĂ a grupei — două variabile
	//     comune grupei, patru citiri: ¼, ½, 1, 2 pătrimi. Ecuațiile tuturor măsurilor-martor ale grupei aleg împreună
	//     (rezolvat-prin-ecuație, niciodată „dovedit”); nicio formă nu dă durata. Cerneala care nu e o pauză nu are nicio
	//     citire: măsurile ei se contrazic și nu afirmă nimic. Strat: 4.
	std::map<int, std::vector<int>> groupVars;
	for (size_t si = 0; si < in.signals.size(); si++) {
		const ISignal& sg = in.signals[si];
		if (sg.kind != "pauză-ipoteză") continue;
		auto gv = groupVars.find(sg.restGroup);
		if (gv == groupVars.end()) {
			int ids[2];
			for (int k = 0; k < 2; k++) {
				Var v;
				v.id = (int)o.vars.size(); v.kind = "pauză-ipoteză"; v.signal = (int)si;
				const std::string g = "pauza grupei " + std::to_string(sg.restGroup) + ": ";
				v.labels = k == 0 ? std::vector<std::string>{g + "¼ sau 1", g + "½ sau 2"} : std::vector<std::string>{g + "¼ sau ½", g + "1 sau 2"};
				ids[k] = v.id;
				o.vars.push_back(std::move(v));
			}
			gv = groupVars.emplace(sg.restGroup, std::vector<int>{ids[0], ids[1]}).first;
		}
		Event e;
		e.id = (int)o.events.size(); e.staff = sg.restStaff; e.u = sg.restU; e.kind = "pauză"; e.symbol = (int)si; e.hasPos = sg.restHasPos; e.pos = sg.restPos;
		e.vars = gv->second; e.factor = in.factorAt(e.staff, e.u);
		for (Rat d : {Rat::pow2neg(2), Rat::pow2neg(1), Rat(1), Rat(2)}) e.byBeta.push_back({Reading{d * e.factor, false}}); // β: bitul 0 = vars[0], bitul 1 = vars[1]
		addSrc(e, "pauză-ipoteză");
		e.readable = true;
		for (int v : gv->second) o.vars[(size_t)v].events.push_back(e.id);
		o.events.push_back(std::move(e));
	}

	// 2. măsurile fiecărui portativ: intervalele dintre barele incidente, în ordinea lui u. (M3) Între barele aceleiași
	//    granițe compuse nu e nicio măsură: contractul spune că între ele nu stă cerneală; dacă totuși un eveniment cade
	//    acolo, contractul se contrazice — intervalul rămâne măsură și contradicția se expune (conținut-în-graniță-compusă)
	std::map<int, int> unitOf; // bară → indicele graniței compuse (în in.compound)
	for (size_t c = 0; c < in.compound.size(); c++) for (int b : in.compound[c].bars) unitOf[b] = (int)c;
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
		// (M3) barele unei granițe compuse trebuie să fie consecutive pe portativ (contractul Stratului 3 le leagă tocmai prin
		// vecinătate pe fiecare portativ al lor); intervalul k e „în graniță” dacă barele lui sunt ale aceleiași unități
		std::map<int, std::vector<int>> posOfUnit;
		for (int k = 0; k < n; k++) { auto u = unitOf.find(bars[k].second); if (u != unitOf.end()) posOfUnit[u->second].push_back(k); }
		for (const auto& pu : posOfUnit) {
			const IGroup& c = in.compound[(size_t)pu.first];
			if (pu.second.size() != c.bars.size() || pu.second.back() - pu.second.front() + 1 != (int)pu.second.size())
				throw std::runtime_error("G (contractul nucleului): compound[" + std::to_string(c.id) + "]: barele nu sunt consecutive pe portativul " + std::to_string(s));
		}
		const auto inner = [&](int k) {
			if (k <= 0 || k >= n) return -1;
			auto a = unitOf.find(bars[k - 1].second), b = unitOf.find(bars[k].second);
			return a != unitOf.end() && b != unitOf.end() && a->second == b->second ? a->second : -1;
		};
		int index = 0;
		for (int k = 0; k <= n; k++) {
			const bool closed = k > 0 && k < n;
			// (marginea portativului fără nimic nu e măsură; cu o notă necitită în ea, e o măsură necitită, nu una care lipsește)
			const auto unread = [&] {
				return in.strict && k == 0 && n > 0 && std::any_of(in.unexplained.begin(), in.unexplained.end(), [&](const IUnexplained& u) {
					return (u.cls == "cap-posibil" || u.cls == "candidat-tijă") && std::any_of(u.measures.begin(), u.measures.end(), [&](const IUMeasure& q) { return q.staff == s && q.left < 0 && q.right == bars[0].second; });
				});
			};
			if (inSlot[k].empty() && !closed && !unread()) continue;
			const int unit = inner(k);
			if (unit >= 0 && inSlot[k].empty()) continue; // (între barele aceleiași granițe compuse: nicio măsură)
			Measure m;
			m.id = (int)o.measures.size(); m.staff = s; m.index = index++;
			m.barL = k > 0 ? bars[k - 1].second : -1;
			m.barR = k < n ? bars[k].second : -1;
			m.events = inSlot[k];
			std::sort(m.events.begin(), m.events.end(), [&](int a, int b) { const Event &x = o.events[a], &y = o.events[b]; return x.u < y.u || (x.u == y.u && a < b); });
			for (size_t i = 1; i < m.events.size(); i++)
				if (o.events[m.events[i - 1]].u == o.events[m.events[i]].u)
					m.signals.push_back(jobj({{"kind", jstr("ordine-egală")}, {"events", jints({m.events[i - 1], m.events[i]})}, {"note", jstr("aceeași poziție de-a lungul portativului: ordinea lor nu e dată de cerneală")}}));
			if (unit >= 0)
				m.signals.push_back(jobj({{"kind", jstr("conținut-în-graniță-compusă")}, {"compound", jnum(in.compound[(size_t)unit].id)}, {"bars", jints({m.barL, m.barR})}, {"events", jints(m.events)},
					{"note", jstr("contractul Stratului 3 spune că între barele acestei granițe compuse nu e cerneală, dar evenimentele stau între ele: intervalul rămâne măsură (nu se mută nimic)")}}));
			for (int id : m.events) o.events[id].measure = m.id;
			o.measures.push_back(std::move(m));
		}
	}

	// 2a. (PAUZA DE MĂSURĂ) citirile evenimentului (1c): doar dacă Stratul 4 îl găsește în măsura numită de contract (aceleași
	//     două bare — perechea e neordonată), singur în ea, și metrul e cerut; altfel n-are nicio citire, cu motivul scris
	//     (măsura lui e „necitit”: nu se afirmă nimic).
	for (int id : restEvents) {
		Event& e = o.events[(size_t)id];
		const ISignal& sg = in.signals[(size_t)e.symbol];
		const Measure* m = e.measure >= 0 ? &o.measures[(size_t)e.measure] : nullptr;
		const bool same = m && ((m->barL == sg.restBarL && m->barR == sg.restBarR) || (m->barL == sg.restBarR && m->barR == sg.restBarL));
		if (!e.why.empty()) continue; // (eveniment-pe-bară)
		if (!same) { addWhy(e, "pauză-de-măsură-în-altă-măsură"); continue; }
		if (m->events.size() != 1) { addWhy(e, "pauză-de-măsură-cu-alte-evenimente"); continue; }
		if (!meter.known) { addWhy(e, "pauză-de-măsură-fără-metru-cerut"); continue; }
		const Rat half(2);
		std::vector<Reading> rs;
		if (sg.restShape == "bloc-așezat" && !(meter.T == half)) {
			rs.push_back(Reading{half, false}); rs.push_back(Reading{meter.T, false});
			std::sort(rs.begin(), rs.end(), [](const Reading& a, const Reading& b) { return a.dur < b.dur; });
			addSrc(e, "bloc-așezat");
		} else { rs.push_back(Reading{meter.T, false}); e.single = true; e.dur = meter.T; }
		e.byBeta.push_back(std::move(rs));
		e.readable = true;
	}

	// 2b. (M3) coloanele contractului: măsura fiecărui portativ, prin id-urile barelor (aceeași pereche — ultima bară a
	//     unității din stânga, prima a celei din dreapta); nicio geometrie. Perechea e neordonată: sensul lui u e o convenție
	//     (măsura citită invers e aceeași măsură). O măsură e în cel mult o coloană.
	{
		const auto keyOf = [](int staff, int a, int b) { return std::make_tuple(staff, std::min(a, b), std::max(a, b)); };
		std::map<std::tuple<int, int, int>, int> measureAt;
		for (const auto& m : o.measures) if (m.barL >= 0 && m.barR >= 0) measureAt[keyOf(m.staff, m.barL, m.barR)] = m.id;
		for (const auto& c : in.columns) {
			Column col;
			col.id = c.id; col.system = c.system; col.index = c.index; col.ink = c.ink; col.proofL = c.proofL; col.proofR = c.proofR;
			col.betweenL = c.betweenL; col.betweenR = c.betweenR;
			for (const auto& cm : c.measures) {
				col.staves.push_back(cm.staff);
				col.bars.emplace_back(cm.barL, cm.barR);
				auto it = measureAt.find(keyOf(cm.staff, cm.barL, cm.barR));
				const int mid = it == measureAt.end() ? -1 : it->second;
				if (mid >= 0) {
					if (o.measures[mid].column >= 0) throw std::runtime_error("G (contractul nucleului): măsura portativului " + std::to_string(cm.staff) + " dintre barele " + std::to_string(cm.barL) + " și " + std::to_string(cm.barR) + " e în două coloane (" + std::to_string(o.columns[(size_t)o.measures[mid].column].id) + ", " + std::to_string(c.id) + ")");
					o.measures[mid].column = (int)o.columns.size();
				}
				col.measures.push_back(mid);
			}
			o.columns.push_back(std::move(col));
		}
	}
	// 2c. (M3) portativ-ambiguu → o variabilă de APARTENENȚĂ: evenimentul (tija) cu TOATE capetele în golul dintre portative
	//     numără în măsura lui A (valoarea 0, citirea dată) sau în măsura portativului B din aceeași coloană (valoarea 1, ca
	//     „oaspete”). Doar pentru evenimente citibile, cu măsură: altfel măsura e deja necitită, iar semnalul rămâne urmărit.
	//     Un cap din gol pe o tijă care are și alte capete nu schimbă ritmul (acordul e al tijei): doar înălțimea e ambiguă.
	for (size_t si = 0; si < in.signals.size(); si++) {
		const ISignal& sg = in.signals[si];
		if (sg.kind != "portativ-ambiguu") continue;
		const std::set<int> H(sg.heads.begin(), sg.heads.end());
		std::vector<int> evs, sts;
		for (int sid : sg.stems) {
			auto it = eventOfStem.find(sid);
			if (it == eventOfStem.end()) continue;
			const Event& e = o.events[it->second];
			bool all = !e.heads.empty() && e.staff == sg.staves[0];
			for (int h : e.heads) all = all && H.count(h);
			if (!all || !e.readable || e.measure < 0 || e.member >= 0) continue;
			evs.push_back(e.id); sts.push_back(sid);
		}
		if (evs.empty()) continue;
		std::sort(evs.begin(), evs.end()); evs.erase(std::unique(evs.begin(), evs.end()), evs.end());
		std::sort(sts.begin(), sts.end()); sts.erase(std::unique(sts.begin(), sts.end()), sts.end());
		Var v;
		v.id = (int)o.vars.size(); v.kind = "portativ-ambiguu"; v.stems = sts; v.events = evs; v.staves = sg.staves; v.signal = (int)si;
		v.labels = {"portativul " + std::to_string(sg.staves[0]), "portativul " + std::to_string(sg.staves[1])};
		std::set<int> ms;
		for (int id : evs) {
			Event& e = o.events[id];
			e.member = v.id;
			ms.insert(e.measure);
			const int c = o.measures[e.measure].column;
			if (c >= 0) {
				const Column& col = o.columns[(size_t)c];
				for (size_t k = 0; k < col.staves.size(); k++) if (col.staves[k] == sg.staves[1]) e.away = col.measures[k];
			}
			if (e.away >= 0) { o.measures[e.away].guests.push_back(id); ms.insert(e.away); }
		}
		v.measures.assign(ms.begin(), ms.end());
		for (int m : v.measures) o.measures[m].vars.push_back(v.id);
		o.vars.push_back(std::move(v));
	}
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
		if (v.kind == "portativ-ambiguu") continue; // (apartenența: legată la 2c)
		std::set<int> ms;
		if (v.kind == "pauză-ipoteză") { // (1e) evenimentele grupei sunt deja ale variabilei
			for (int e : v.events) if (o.events[e].measure >= 0) ms.insert(o.events[e].measure);
			v.measures.assign(ms.begin(), ms.end());
			for (int m : v.measures) o.measures[m].vars.push_back(v.id);
			continue;
		}
		// (M3) și măsura lui B în care evenimentul poate număra ca oaspete (apartenență ambiguă): variabila îi aparține și ei
		for (int sid : v.stems) { const int e = eventOfStem.at(sid); v.events.push_back(e); if (o.events[e].measure >= 0) ms.insert(o.events[e].measure); if (o.events[e].away >= 0) ms.insert(o.events[e].away); }
		v.measures.assign(ms.begin(), ms.end());
		for (int m : v.measures) o.measures[m].vars.push_back(v.id);
	}
	for (auto& m : o.measures) { std::sort(m.vars.begin(), m.vars.end()); m.vars.erase(std::unique(m.vars.begin(), m.vars.end()), m.vars.end()); }

	// 6. semnalele Stratului 3, pe măsurile evenimentelor pe care le numesc (urmărire)
	for (const auto& sg : in.signals) {
		std::set<int> ms;
		for (int sid : sg.stems) { auto it = eventOfStem.find(sid); if (it != eventOfStem.end()) ms.insert(o.events[it->second].measure); }
		for (int hid : sg.heads) { auto it = eventOfHead.find(hid); if (it != eventOfHead.end()) ms.insert(o.events[it->second].measure); }
		// (M3) portativ-ambiguu: și măsura portativului B în care evenimentul ar număra (citirea cealaltă)
		if (sg.kind == "portativ-ambiguu") for (int sid : sg.stems) { auto it = eventOfStem.find(sid); if (it != eventOfStem.end()) ms.insert(o.events[it->second].away); }
		for (int m : ms) if (m >= 0) o.measures[m].signals.push_back(s3Signal(sg));
	}
}

} // namespace detail

} // namespace brain
