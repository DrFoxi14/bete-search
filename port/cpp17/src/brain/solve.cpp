// IDSR · port C++17 · STRATUL 4 — ecuația pe fiecare măsură, variabilele comune, tupletele, metrul și verdictele.
//
// §5 · invariantul: suma exactă a duratelor evenimentelor unei măsuri (aritmetică pe Rat / RatSum, fără rotunjire) față
// de durata măsurii T, pe TOATE citirile declarate de Stratul 3. Căutarea e exhaustivă și exactă: programare dinamică pe
// sumele parțiale (cheie = fracția exactă), numărări BigNat, fără scoruri, fără priori, fără ordine de preferință între
// citiri. Pen Test: nu depinde de nicio mărime desenată — doar de ce evenimente sunt în măsură și de citirile lor. Strat: 4.
//
// Verdictele (o măsură are exact unul):
//   dovedit                       metrul e dat în cerere, Σ = T, o singură citire, fără contradicție în cerneală;
//   consistent                    la fel, dar T e dedus chiar din măsuri (D-L2 a): „dovedit” ar fi circular;
//   rezolvat-prin-ecuație         mai multe citiri, EXACT una satisface ecuația: se dau soluția și citirile eliminate;
//   rezolvat-prin-tuplet-implicit ecuația obișnuită n-are soluții; exact o explicație cu tuplete implicite (L4-4);
//   ambiguu                       mai multe soluții (prin ecuație sau prin tuplete): se dau opțiunile, nu se alege;
//   parțială                      interval deschis cu Σ < T (unica soluție): anacruză sau măsură continuată — nu e
//                                 contradicție; se dă lipsa exactă;
//   contradicție                  nicio citire (nicio explicație) nu satisface ecuația: lipsa / excesul exact (sau toate
//                                 totalurile posibile); ori, „prin cuplaj”, măsura are soluții, dar nu și împreună cu
//                                 măsurile legate de aceeași variabilă comună. Nu se inventează nicio pauză, niciun punct,
//                                 nicio bară;
//   nedeterminat                  T necunoscut: se dau totalurile posibile;
//   necitit                       un eveniment n-are nicio citire din faptele nucleului (Event::why);
//   gol                           interval închis fără niciun eveniment (bară compusă SAU conținut absent din nucleu);
//   căutare-incompletă            căutarea exactă a depășit limita de RESURSE (SEARCH_LIMIT): nu se știe — NICIODATĂ
//                                 raportat drept contradicție (defectul lui brain.js `truncated` nu se repetă);
//   depășire-aritmetică           o valoare exactă nu încape în 64 de biți: explicit, nicio aproximare;
//   incomplet                     (2f) cerneala neexplicată a straturilor de dedesubt împiedică un verdict sigur: un element
//                                 pe un obiect purtător de ritm al măsurii (regula a2), ori o lipsă / un exces / o anacruză
//                                 cu orice element neexplicat în măsură (regula b; tupletul implicit e atunci interzis).
//                                 Se dau verdictul împiedicat („blocked”), totalurile și lipsa / excesul citite, elementele;
//                                 nicio durată reală (values) și nicio soluție nu se afirmă.
// Marcajul „contradicție-în-cerneală”: o soluție admisă citește un cap gol pe o tijă cu grinzi (D-L4 a); o asemenea
// măsură nu e niciodată „dovedit” / „consistent” (cel mult rezolvat-prin-ecuație).
#include <algorithm>
#include <map>
#include <set>
#include <string>

#include "brain.hpp"

namespace brain {

namespace {

// limita de RESURSE a căutării exacte: stări pe pas (sume parțiale distincte) și atribuiri enumerate ale variabilelor
// comune. Nu e un criteriu muzical și nu schimbă niciun verdict sub ea; peste ea, verdictul e „căutare-incompletă”.
constexpr size_t SEARCH_LIMIT = (size_t)1 << 16;
constexpr size_t VARS_LIMIT = 16; // 2^16 atribuiri = SEARCH_LIMIT

struct Incomplete { std::string what; };

bool closedM(const Measure& m) { return m.barL >= 0 && m.barR >= 0; }
bool hasWhy(const Event& e, const char* w) { return std::find(e.why.begin(), e.why.end(), w) != e.why.end(); }

struct Cnt { BigNat all, clean; }; // citiri; citiri fără contradicție-în-cerneală
void addCnt(Cnt& a, const Cnt& b) { a.all = a.all + b.all; a.clean = a.clean + b.clean; }
using Dist = std::vector<std::pair<Rat, Cnt>>; // total exact → numărări, ordonat după total

// restricțiile unei numărări: durata nominală impusă evenimentului din poziția pos; starea impusă unei grupe
struct Fix { int pos = -1; Rat dur; int group = -1; int state = -1; };

// o măsură pregătită pentru căutare: evenimentele în ordine, legătura variabilelor lor cu variabilele măsurii, grupele
struct MP {
	std::vector<const Event*> ev;
	std::vector<std::vector<int>> bits;   // per eveniment: pentru fiecare variabilă a lui, bitul ei în Measure::vars
	std::vector<int> groupAt, groupEnd;   // per poziție: grupa (index în Measure::groups) / grupa care se încheie aici; −1
	const std::vector<Reading>& readings(size_t i, uint32_t beta) const {
		uint32_t mask = 0;
		for (size_t k = 0; k < bits[i].size(); k++) if ((beta >> bits[i][k]) & 1u) mask |= 1u << k;
		return ev[i]->byBeta[mask];
	}
};
MP prepare(const Out& o, const Measure& m) {
	MP P;
	for (int id : m.events) {
		const Event& e = o.events[id];
		P.ev.push_back(&e);
		std::vector<int> b;
		for (int v : e.vars) b.push_back((int)(std::find(m.vars.begin(), m.vars.end(), v) - m.vars.begin()));
		P.bits.push_back(std::move(b));
	}
	P.groupAt.assign(m.events.size(), -1); P.groupEnd.assign(m.events.size(), -1);
	for (size_t g = 0; g < m.groups.size(); g++) {
		for (int i = m.groups[g].first; i <= m.groups[g].second; i++) P.groupAt[i] = (int)g;
		P.groupEnd[m.groups[g].second] = (int)g;
	}
	return P;
}

template <class K>
Dist finish(const std::map<K, Cnt>& cur, RatSum (*sumOf)(const K&), bool (*keep)(const K&)) {
	std::map<std::pair<int64_t, int64_t>, std::pair<Rat, Cnt>> acc;
	for (const auto& kv : cur) {
		if (!keep(kv.first)) continue;
		const Rat t = sumOf(kv.first).value(); // (Overflow dacă totalul nu încape în 64 de biți: explicit)
		auto& slot = acc[{t.num(), t.den()}];
		slot.first = t;
		addCnt(slot.second, kv.second);
	}
	Dist d;
	for (auto& kv : acc) d.push_back(std::move(kv.second));
	std::sort(d.begin(), d.end(), [](const std::pair<Rat, Cnt>& a, const std::pair<Rat, Cnt>& b) { return a.first < b.first; });
	return d;
}
void guard(size_t n, const char* what) { if (n > SEARCH_LIMIT) throw Incomplete{std::string(what) + ": peste " + std::to_string(SEARCH_LIMIT) + " stări"}; }

// ecuația obișnuită: distribuția totalurilor nominale pentru atribuirea beta a variabilelor măsurii
Dist dpStd(const MP& P, uint32_t beta, const Fix& fx) {
	std::map<RatSum, Cnt> cur;
	cur[RatSum()] = Cnt{BigNat(1), BigNat(1)};
	for (size_t i = 0; i < P.ev.size(); i++) {
		std::map<RatSum, Cnt> nxt;
		const auto& rs = P.readings(i, beta);
		for (const auto& kv : cur) for (const Reading& r : rs) {
			if (fx.pos == (int)i && r.dur != fx.dur) continue;
			RatSum t = kv.first; t.add(r.dur);
			Cnt& c = nxt[t];
			c.all = c.all + kv.second.all;
			if (!r.flag) c.clean = c.clean + kv.second.clean;
		}
		guard(nxt.size(), "sumele parțiale ale măsurii");
		cur.swap(nxt);
	}
	return finish<RatSum>(cur, [](const RatSum& s) { return s; }, [](const RatSum&) { return true; });
}

// explicațiile cu tuplete implicite (cel puțin o grupă-tuplet): la sfârșitul fiecărei grupe întregi, suma ei nominală
// intră fie așa, fie înlocuită de durata reală a regulii binare (tuplet.cpp)
struct TKey {
	RatSum s, g; bool used = false;
	bool operator<(const TKey& o) const { return s < o.s || (s == o.s && (g < o.g || (g == o.g && used < o.used))); }
};
Dist dpTup(const MP& P, uint32_t beta, const Fix& fx) {
	std::map<TKey, Cnt> cur;
	cur[TKey()] = Cnt{BigNat(1), BigNat(1)};
	for (size_t i = 0; i < P.ev.size(); i++) {
		std::map<TKey, Cnt> nxt;
		const auto& rs = P.readings(i, beta);
		const int g = P.groupAt[i];
		const auto put = [&](const TKey& k, const Cnt& n, bool flag) { Cnt& c = nxt[k]; c.all = c.all + n.all; if (!flag) c.clean = c.clean + n.clean; };
		for (const auto& kv : cur) for (const Reading& r : rs) {
			if (fx.pos == (int)i && r.dur != fx.dur) continue;
			TKey k = kv.first;
			if (g < 0) { k.s.add(r.dur); put(k, kv.second, r.flag); continue; }
			k.g.add(r.dur);
			if (P.groupEnd[i] != g) { put(k, kv.second, r.flag); continue; }
			const Rat gv = k.g.value();
			if (fx.group != g || fx.state == 0) { TKey a = k; a.s.add(gv); a.g = RatSum(); put(a, kv.second, r.flag); }
			Rat act; int64_t p = 0, q = 0;
			if ((fx.group != g || fx.state == 1) && detail::implicitTuplet(gv, act, p, q)) { TKey b = k; b.s.add(act); b.g = RatSum(); b.used = true; put(b, kv.second, r.flag); }
		}
		guard(nxt.size(), "sumele parțiale ale măsurii (cu tuplete)");
		cur.swap(nxt);
	}
	return finish<TKey>(cur, [](const TKey& k) { return k.s; }, [](const TKey& k) { return k.used; });
}

// soluțiile ecuației din distribuție: închis → Σ = T; deschis → Σ ≤ T (lipsa nu e contradicție)
Cnt admissible(const Dist& d, const Rat& T, bool closed) {
	Cnt c;
	for (const auto& kv : d) if (closed ? kv.first == T : kv.first <= T) addCnt(c, kv.second);
	return c;
}

// starea unei măsuri în căutare
struct ME {
	bool countable = false;          // are toate evenimentele citibile; distribuțiile calculate
	MP P;
	std::vector<Dist> dist;          // per beta: ecuația obișnuită (toate totalurile)
	bool tuplet = false;             // soluțiile vin din tuplete implicite
	std::vector<Cnt> sol;            // per beta: soluțiile admise
	Cnt own;                         // Σ_beta sol (fără cuplaj)
	std::set<uint32_t> betaSet;      // atribuirile locale compatibile cu soluțiile comune ale componentei
	int coupled = 0;                 // 0 ok, 1 contradicție prin cuplaj, 2 căutare-incompletă (componenta)
	std::vector<int> partners;       // (cuplaj) măsurile componentei
	std::vector<int> partnerVars;
};

Dist distOf(const ME& x, uint32_t beta, const Fix& fx) { return x.tuplet ? dpTup(x.P, beta, fx) : dpStd(x.P, beta, fx); }

// componentele de măsuri legate de variabile comune; pentru fiecare, atribuirile variabilelor pentru care TOATE măsurile
// ei au soluții (sol). Rezultat: betaSet pe măsură, opțiunile fiecărei variabile, componentele fără soluție comună
struct JointOut { std::map<int, std::set<int>> varOptions; bool incomplete = false; };
JointOut joint(const Out& o, std::vector<ME>& me, const std::vector<int>& ms) {
	JointOut J;
	std::map<int, int> par;
	const auto find = [&](int x) { while (par[x] != x) x = par[x] = par[par[x]]; return x; };
	for (int m : ms) par[m] = m;
	for (const auto& v : o.vars) {
		int first = -1;
		for (int m : v.measures) { if (!par.count(m)) continue; if (first < 0) first = m; else par[find(m)] = find(first); }
	}
	std::map<int, std::vector<int>> comps;
	for (int m : ms) comps[find(m)].push_back(m);
	for (auto& kv : comps) {
		const std::vector<int>& C = kv.second;
		std::vector<int> V;
		for (int m : C) for (int v : o.measures[m].vars) V.push_back(v);
		std::sort(V.begin(), V.end()); V.erase(std::unique(V.begin(), V.end()), V.end());
		const auto mark = [&](int c) { for (int m : C) { me[m].coupled = c; me[m].partners = C; me[m].partnerVars = V; } };
		if (V.size() > VARS_LIMIT) { mark(2); J.incomplete = true; continue; }
		std::vector<std::vector<int>> pos(C.size()); // per măsură: poziția fiecărei variabile a ei în V
		for (size_t i = 0; i < C.size(); i++) for (int v : o.measures[C[i]].vars) pos[i].push_back((int)(std::find(V.begin(), V.end(), v) - V.begin()));
		bool any = false;
		for (uint32_t b = 0; b < (1u << V.size()); b++) {
			std::vector<uint32_t> loc(C.size(), 0);
			bool ok = true;
			for (size_t i = 0; i < C.size() && ok; i++) {
				for (size_t k = 0; k < pos[i].size(); k++) if ((b >> pos[i][k]) & 1u) loc[i] |= 1u << k;
				ok = !me[C[i]].sol[loc[i]].all.isZero();
			}
			if (!ok) continue;
			any = true;
			for (size_t i = 0; i < C.size(); i++) me[C[i]].betaSet.insert(loc[i]);
			for (size_t k = 0; k < V.size(); k++) J.varOptions[V[k]].insert((int)((b >> k) & 1u));
		}
		if (!any) mark(1);
		else if (C.size() > 1) for (int m : C) { me[m].partners = C; me[m].partnerVars = V; }
	}
	return J;
}

// metrul dedus din consistență (D-L2 a), pe MULȚIMI: fiecare măsură ÎNCHISĂ citibilă (cel puțin două) dă mulțimea
// totalurilor ei posibile; candidații = intersecția lor, păstrați doar dacă toate măsurile închise pot da ÎMPREUNĂ acel
// total (variabilele comune le leagă). Fără vot majoritar: un candidat unic → T; niciunul → metru-inconsistent; mai mulți
// → metru-ambiguu (nu se alege).
Meter inferMeter(const Out& o, std::vector<ME>& me) {
	Meter M;
	M.source = "necunoscut";
	std::vector<int> closed;
	for (const auto& m : o.measures) if (closedM(m) && me[m.id].countable && !m.blocking()) closed.push_back(m.id); // (2f: o măsură blocată nu e martor)
	std::vector<std::pair<Rat, std::vector<int>>> totals;
	for (int id : closed) for (const Rat& t : o.measures[id].totals) {
		auto it = std::find_if(totals.begin(), totals.end(), [&](const std::pair<Rat, std::vector<int>>& x) { return x.first == t; });
		if (it == totals.end()) totals.push_back({t, {id}}); else it->second.push_back(id);
	}
	std::sort(totals.begin(), totals.end(), [](const std::pair<Rat, std::vector<int>>& a, const std::pair<Rat, std::vector<int>>& b) { return a.first < b.first; });
	M.totals = totals;
	if (closed.size() < 2) { M.reason = "prea-puține-măsuri-închise"; return M; }
	std::vector<Rat> cand;
	for (const auto& t : totals) if (t.second.size() == closed.size()) cand.push_back(t.first);
	std::vector<Rat> ok;
	bool incomplete = false;
	for (const Rat& T : cand) {
		for (int id : closed) { me[id].sol.clear(); for (const Dist& d : me[id].dist) me[id].sol.push_back(admissible(d, T, true)); me[id].betaSet.clear(); me[id].coupled = 0; }
		const JointOut J = joint(o, me, closed);
		bool all = true;
		for (int id : closed) all = all && me[id].coupled == 0;
		if (J.incomplete) incomplete = true;
		else if (all) ok.push_back(T);
	}
	for (int id : closed) { me[id].sol.clear(); me[id].betaSet.clear(); me[id].coupled = 0; me[id].partners.clear(); me[id].partnerVars.clear(); }
	if (incomplete) { M.reason = "căutare-incompletă"; return M; }
	if (ok.empty()) { M.reason = "metru-inconsistent"; return M; }
	if (ok.size() > 1) { M.reason = "metru-ambiguu"; M.candidates = ok; return M; }
	M.known = true;
	M.T = ok[0];
	M.source = "consistență";
	M.witnesses = closed;
	M.totals.clear();
	return M;
}

JV varReading(int v) { return jstr(v ? "grindă pe linie" : "fără grindă"); }

// duratele nominale distincte ale evenimentului i, pe atribuirile date
std::vector<Rat> distinctDurs(const MP& P, size_t i, const std::set<uint32_t>& betas) {
	std::vector<Rat> out;
	for (uint32_t b : betas) for (const Reading& r : P.readings(i, b)) if (std::find(out.begin(), out.end(), r.dur) == out.end()) out.push_back(r.dur);
	std::sort(out.begin(), out.end());
	return out;
}
std::set<uint32_t> allBetas(const Measure& m) { std::set<uint32_t> s; for (uint32_t b = 0; b < (1u << m.vars.size()); b++) s.insert(b); return s; }

// soluțiile măsurii cu o restricție: Σ pe atribuirile compatibile
Cnt countFix(const ME& x, const Measure& m, const Rat& T, const Fix& fx) {
	Cnt c;
	for (uint32_t b : x.betaSet) if (!x.sol[b].all.isZero()) addCnt(c, admissible(distOf(x, b, fx), T, closedM(m)));
	return c;
}

// soluția unică: atribuirea, durata fiecărui eveniment, starea fiecărei grupe; duratele reale și totalul
void solveUnique(Out& o, const ME& x, Measure& m, const Rat& T, Rat& total) {
	uint32_t beta = 0;
	for (uint32_t b : x.betaSet) if (!x.sol[b].all.isZero()) beta = b;
	const std::set<uint32_t> one = {beta};
	const size_t n = x.P.ev.size();
	std::vector<Rat> dur(n);
	std::vector<bool> flag(n, false);
	for (size_t i = 0; i < n; i++) for (const Reading& r : x.P.readings(i, beta)) {
		Fix fx; fx.pos = (int)i; fx.dur = r.dur;
		Cnt c;
		addCnt(c, admissible(distOf(x, beta, fx), T, closedM(m)));
		if (!c.all.isZero()) { dur[i] = r.dur; flag[i] = r.flag; }
	}
	std::vector<int> state(m.groups.size(), 0);
	if (x.tuplet) for (size_t g = 0; g < m.groups.size(); g++) {
		Fix fx; fx.group = (int)g; fx.state = 1;
		if (!admissible(distOf(x, beta, fx), T, closedM(m)).all.isZero()) state[g] = 1;
	}
	std::vector<Rat> value = dur;
	std::vector<JV> tup;
	for (size_t g = 0; g < m.groups.size(); g++) {
		if (!state[g]) continue;
		RatSum gs;
		for (int i = m.groups[g].first; i <= m.groups[g].second; i++) gs.add(dur[i]);
		const Rat nominal = gs.value();
		Rat act; int64_t p = 0, q = 0;
		detail::implicitTuplet(nominal, act, p, q);
		const Rat f = act / nominal;
		std::vector<int> evs;
		for (int i = m.groups[g].first; i <= m.groups[g].second; i++) { value[i] = dur[i] * f; evs.push_back(m.events[i]); }
		tup.push_back(jobj({{"stems", jints(m.groupStems[g])}, {"events", jints(evs)}, {"ratio", jstr(std::to_string(p) + ":" + std::to_string(q))}, {"nominal", jstr(nominal.str())}, {"actual", jstr(act.str())}}));
	}
	RatSum ts;
	std::vector<JV> evj;
	for (size_t i = 0; i < n; i++) {
		Event& e = o.events[m.events[i]];
		e.hasValue = true; e.value = value[i];
		ts.add(value[i]);
		std::vector<std::pair<std::string, JV>> kv = {{"event", jnum(e.id)}, {"duration", jstr(value[i].str())}};
		if (value[i] != dur[i]) kv.push_back({"nominal", jstr(dur[i].str())});
		if (flag[i]) kv.push_back({"contradicție-în-cerneală", jbool(true)});
		evj.push_back(jobj(kv));
	}
	total = ts.value();
	std::vector<JV> vj;
	for (size_t k = 0; k < m.vars.size(); k++) { const int v = (int)((beta >> k) & 1u); vj.push_back(jobj({{"var", jnum(m.vars[k])}, {"value", jnum(v)}, {"reading", varReading(v)}})); }
	std::vector<std::pair<std::string, JV>> sol = {{"total", jstr(total.str())}, {"events", jarr(evj)}, {"vars", jarr(vj)}};
	if (x.tuplet) sol.push_back({"tuplets", jarr(tup)});
	m.detail.push_back({"solution", jobj(sol)});
	// citirile eliminate: ce mai declara Stratul 3 pentru fiecare eveniment / variabilă și nu e în soluție
	std::vector<JV> el;
	const std::set<uint32_t> every = allBetas(m);
	for (size_t i = 0; i < n; i++) {
		std::vector<Rat> rest;
		for (const Rat& d : distinctDurs(x.P, i, every)) if (d != dur[i]) rest.push_back(d);
		if (!rest.empty()) el.push_back(jobj({{"event", jnum(m.events[i])}, {"durations", jrats(rest)}}));
	}
	for (size_t k = 0; k < m.vars.size(); k++) { const int v = (int)((beta >> k) & 1u); el.push_back(jobj({{"var", jnum(m.vars[k])}, {"values", jints({1 - v})}})); }
	if (!el.empty()) m.detail.push_back({"eliminated", jarr(el)});
}

// mai multe soluții: opțiunile fiecărui eveniment, ale fiecărei variabile și ale fiecărei grupe; nu se alege nimic
void listOptions(Out& o, const ME& x, Measure& m, const Rat& T) {
	const size_t n = x.P.ev.size();
	std::vector<std::vector<int>> gopt(m.groups.size());
	if (x.tuplet) for (size_t g = 0; g < m.groups.size(); g++) for (int s = 0; s < 2; s++) {
		Fix fx; fx.group = (int)g; fx.state = s;
		if (!countFix(x, m, T, fx).all.isZero()) gopt[g].push_back(s);
	}
	// (opțiunile se dau doar evenimentelor cu mai multe citiri: unul cu o singură citire are valoarea ei, dacă e reală)
	std::vector<JV> evj;
	for (size_t i = 0; i < n; i++) {
		Event& e = o.events[m.events[i]];
		const std::vector<Rat> durs = distinctDurs(x.P, i, x.betaSet);
		std::vector<Rat> opts;
		for (const Rat& d : durs) {
			Fix fx; fx.pos = (int)i; fx.dur = d;
			if (durs.size() == 1 || !countFix(x, m, T, fx).all.isZero()) opts.push_back(d);
		}
		const int g = x.P.groupAt[i];
		const bool nominalIsReal = !x.tuplet || g < 0 || gopt[g] == std::vector<int>{0};
		if (opts.size() == 1 && nominalIsReal) { e.hasValue = true; e.value = opts[0]; }
		if (durs.size() > 1) { e.options = opts; evj.push_back(jobj({{"event", jnum(e.id)}, {"durations", jrats(opts)}})); }
	}
	std::vector<JV> vj;
	for (size_t k = 0; k < m.vars.size(); k++) {
		std::vector<int> vals;
		for (int v = 0; v < 2; v++) { bool any = false; for (uint32_t b : x.betaSet) any = any || (((b >> k) & 1u) == (uint32_t)v && !x.sol[b].all.isZero()); if (any) vals.push_back(v); }
		vj.push_back(jobj({{"var", jnum(m.vars[k])}, {"values", jints(vals)}}));
	}
	std::vector<std::pair<std::string, JV>> op = {{"events", jarr(evj)}, {"vars", jarr(vj)}};
	if (x.tuplet) {
		std::vector<JV> tj;
		for (size_t g = 0; g < m.groups.size(); g++) { std::vector<JV> st; for (int s : gopt[g]) st.push_back(jbool(s == 1)); tj.push_back(jobj({{"stems", jints(m.groupStems[g])}, {"tuplet", jarr(st)}})); }
		op.push_back({"tuplets", jarr(tj)});
	}
	m.detail.push_back({"options", jobj(op)});
}

} // namespace

Out run(const In& in, const Meter& meter) {
	Out o;
	detail::buildMeasures(in, o);
	detail::attachUnexplained(in, o);
	std::vector<ME> me(o.measures.size());

	// 1. fiecare măsură: citirile complete și distribuția totalurilor nominale (sau de ce nu există)
	for (auto& m : o.measures) {
		ME& x = me[m.id];
		if (m.events.empty()) { m.verdict = "gol"; continue; }
		bool overflow = false, incomplete = false;
		for (int id : m.events) {
			const Event& e = o.events[id];
			if (e.readable) continue;
			m.unread.push_back(id);
			overflow = overflow || hasWhy(e, "depășire-aritmetică");
			incomplete = incomplete || hasWhy(e, "căutare-incompletă");
		}
		if (overflow) { m.verdict = "depășire-aritmetică"; m.overflow = "o durată nominală nu încape în 64 de biți"; continue; }
		if (incomplete) { m.verdict = "căutare-incompletă"; m.search = "o tijă e numită de prea multe variabile comune"; continue; }
		if (!m.unread.empty()) {
			m.verdict = "necitit";
			bool all = true;
			try {
				RatSum s;
				for (int id : m.events) { const Event& e = o.events[id]; if (!e.readable) continue; if (!e.single) all = false; else s.add(e.dur); }
				if (all) { m.sumReadable = s.value(); m.hasSumReadable = true; }
			} catch (const Overflow& w) { m.verdict = "depășire-aritmetică"; m.overflow = w.what(); }
			continue;
		}
		if (m.vars.size() > VARS_LIMIT) { m.verdict = "căutare-incompletă"; m.search = "variabilele comune ale măsurii: peste " + std::to_string(SEARCH_LIMIT) + " atribuiri"; continue; }
		x.P = prepare(o, m);
		try {
			BigNat readings;
			std::map<std::pair<int64_t, int64_t>, Rat> tot;
			for (uint32_t b = 0; b < (1u << m.vars.size()); b++) {
				BigNat prod(1);
				for (size_t i = 0; i < x.P.ev.size(); i++) prod = prod * BigNat(x.P.readings(i, b).size());
				readings = readings + prod;
				x.dist.push_back(dpStd(x.P, b, Fix()));
				for (const auto& kv : x.dist.back()) tot[{kv.first.num(), kv.first.den()}] = kv.first;
			}
			m.readings = readings; m.counted = true;
			for (const auto& kv : tot) m.totals.push_back(kv.second);
			std::sort(m.totals.begin(), m.totals.end());
			if (m.totals.size() == 1) { m.hasTotal = true; m.total = m.totals[0]; }
			x.countable = true;
		} catch (const Overflow& w) { m.verdict = "depășire-aritmetică"; m.overflow = w.what(); x.dist.clear(); }
		catch (const Incomplete& w) { m.verdict = "căutare-incompletă"; m.search = w.what; x.dist.clear(); }
	}

	// 2. metrul: din cerere, altfel din consistență (pe mulțimi de totaluri posibile)
	o.meter = meter.known ? meter : inferMeter(o, me);
	const Meter& M = o.meter;

	// 3. fără metru: nicio ecuație — totalurile posibile, nimic ales (D-L6)
	if (!M.known) for (auto& m : o.measures) if (me[m.id].countable) m.verdict = "nedeterminat";

	// 4. cu metru: soluțiile fiecărei măsuri; tupletele implicite doar dacă ecuația obișnuită n-are niciuna (D-L3 a)
	std::vector<int> constraining;
	if (M.known) for (auto& m : o.measures) {
		ME& x = me[m.id];
		if (!x.countable) continue;
		try {
			x.sol.clear(); x.own = Cnt();
			for (const Dist& d : x.dist) { x.sol.push_back(admissible(d, M.T, closedM(m))); addCnt(x.own, x.sol.back()); }
			if (x.own.all.isZero() && !m.groups.empty()) {
				std::vector<Cnt> ts;
				Cnt own;
				for (uint32_t b = 0; b < (1u << m.vars.size()); b++) { ts.push_back(admissible(dpTup(x.P, b, Fix()), M.T, closedM(m))); addCnt(own, ts.back()); }
				// (2f, regula b) cu cerneală neexplicată în măsură, tupletul implicit NU explică lipsa / excesul: se notează doar
				// că ar fi „explicat-o”
				if (!own.all.isZero()) { if (m.anyUnexplained()) m.tupletForbidden = true; else { x.tuplet = true; x.sol = ts; x.own = own; } }
			}
			if (!x.own.all.isZero() && !m.blocking()) constraining.push_back(m.id); // (2f: o măsură blocată nu constrânge variabilele)
		} catch (const Overflow& w) { m.verdict = "depășire-aritmetică"; m.overflow = w.what(); x.countable = false; }
		catch (const Incomplete& w) { m.verdict = "căutare-incompletă"; m.search = w.what; x.countable = false; }
	}
	JointOut J;
	if (M.known) J = joint(o, me, constraining);
	// (2f) o măsură blocată: soluțiile ei luate singură (verdictul pe care elementele neexplicate îl împiedică)
	if (M.known) for (const auto& m : o.measures) if (me[m.id].countable && m.blocking() && !me[m.id].own.all.isZero()) joint(o, me, {m.id});

	// 5. verdictele pe ecuație
	if (M.known) for (auto& m : o.measures) {
		ME& x = me[m.id];
		if (!x.countable) continue;
		if (x.coupled == 2) { m.verdict = "căutare-incompletă"; m.search = "variabilele comune ale componentei: peste " + std::to_string(SEARCH_LIMIT) + " atribuiri"; continue; }
		m.hasSolutions = true;
		if (x.own.all.isZero()) { // nicio citire, nicio explicație
			m.verdict = "contradicție"; m.via = "ecuație"; m.solutions = BigNat(0);
			if (m.hasTotal) {
				const int c = cmp(m.total, M.T);
				m.gapKind = c < 0 ? "lipsă" : "exces"; m.gap = c < 0 ? M.T - m.total : m.total - M.T;
			}
			// D-L5: un exces cu tije în ambele sensuri poate veni dintr-o scriere pe mai multe voci (în afara v1). Un deficit
			// nu: fiecare voce e o submulțime a evenimentelor, deci suma ei ≤ Σ < T.
			bool excess = !m.totals.empty();
			for (const Rat& t : m.totals) excess = excess && t > M.T;
			bool up = false, down = false;
			for (int id : m.events) { up = up || o.events[id].dir == 1; down = down || o.events[id].dir == 2; }
			if (excess && up && down) m.signals.push_back(jobj({{"kind", jstr("posibil-polifonie")}, {"note", jstr("exces cu tije în ambele sensuri: o scriere pe mai multe voci (în afara modelului monofonic v1) l-ar putea explica")}}));
			continue;
		}
		m.via = x.tuplet ? "tuplet-implicit" : "ecuație";
		if (x.coupled == 1) { // are soluții, dar nu împreună cu măsurile legate de aceleași variabile
			m.verdict = "contradicție"; m.solutions = BigNat(0);
			m.detail.push_back({"cuplaj", jobj({{"vars", jints(x.partnerVars)}, {"measures", jints(x.partners)}, {"note", jstr("fiecare măsură are soluții, dar nicio atribuire a variabilelor comune nu le satisface pe toate")}})});
			m.signals.push_back(jobj({{"kind", jstr("contradicție-prin-cuplaj")}, {"vars", jints(x.partnerVars)}, {"measures", jints(x.partners)}}));
			continue;
		}
		Cnt S;
		for (uint32_t b : x.betaSet) addCnt(S, x.sol[b]);
		m.solutions = S.all;
		m.inkContradiction = !(S.all == S.clean);
		if (x.partners.size() > 1) m.detail.push_back({"cuplaj", jobj({{"vars", jints(x.partnerVars)}, {"measures", jints(x.partners)}})});
		try {
			if (S.all.isOne()) {
				Rat total;
				solveUnique(o, x, m, M.T, total);
				const bool single = m.readings.isOne() && !m.inkContradiction;
				if (x.tuplet) m.verdict = "rezolvat-prin-tuplet-implicit";
				else if (!closedM(m) && total < M.T) { m.verdict = "parțială"; m.gapKind = "lipsă"; m.gap = M.T - total; }
				else if (single) m.verdict = M.source == "cerere" ? "dovedit" : "consistent";
				else m.verdict = "rezolvat-prin-ecuație";
			} else {
				m.verdict = "ambiguu";
				listOptions(o, x, m, M.T);
			}
		} catch (const Overflow& w) { m.verdict = "depășire-aritmetică"; m.overflow = w.what(); m.detail.clear(); }
		catch (const Incomplete& w) { m.verdict = "căutare-incompletă"; m.search = w.what; m.detail.clear(); }
	}
	// 5b. (2f) cerneala neexplicată: (a2) un element pe un obiect de ritm al măsurii oprește orice afirmație și orice
	//     contradicție; (b) o lipsă / un exces (contradicție pe ecuație, nu prin cuplaj) sau o anacruză (parțială), cu orice
	//     element neexplicat în măsură. Verdictul împiedicat rămâne scris; duratele reale și soluția nu se afirmă.
	for (auto& m : o.measures) {
		const std::string& v = m.verdict;
		const bool claims = v == "dovedit" || v == "consistent" || v == "rezolvat-prin-ecuație" || v == "rezolvat-prin-tuplet-implicit" || v == "ambiguu" || v == "parțială";
		const bool gap = (v == "contradicție" && me[m.id].coupled != 1) || v == "parțială";
		char rule = 0;
		if (m.blocking() && (claims || v == "contradicție")) rule = 'a';
		else if (m.anyUnexplained() && gap) rule = 'b';
		if (!rule) continue;
		m.blocked = m.verdict; m.verdict = "incomplet"; m.rule = rule;
		for (int id : m.events) { Event& e = o.events[id]; e.hasValue = false; e.options.clear(); }
		m.detail.erase(std::remove_if(m.detail.begin(), m.detail.end(), [](const std::pair<std::string, JV>& kv) { return kv.first == "solution" || kv.first == "options" || kv.first == "eliminated"; }), m.detail.end());
	}
	for (auto& v : o.vars) {
		auto it = J.varOptions.find(v.id);
		if (it == J.varOptions.end()) continue;
		v.options.assign(it->second.begin(), it->second.end());
		if (v.options.size() == 1) v.value = v.options[0];
	}

	// 6. portativele aceluiași sistem, între aceleași două bare (bare comune, cerneală): totaluri egale. Nu depinde de metru.
	std::map<std::pair<int, int>, std::vector<int>> cols;
	for (const auto& m : o.measures) if (closedM(m) && m.hasTotal) cols[{m.barL, m.barR}].push_back(m.id);
	for (const auto& kv : cols) {
		const auto& ids = kv.second;
		std::set<std::pair<int64_t, int64_t>> ts;
		std::set<int> staves;
		for (int id : ids) { ts.insert({o.measures[id].total.num(), o.measures[id].total.den()}); staves.insert(o.measures[id].staff); }
		if (ts.size() < 2 || staves.size() < 2) continue;
		std::vector<JV> tv;
		for (int id : ids) tv.push_back(jstr(o.measures[id].total.str()));
		for (int id : ids) o.measures[id].signals.push_back(jobj({{"kind", jstr("portative-nealiniate")}, {"measures", jints(ids)}, {"totals", jarr(tv)}, {"note", jstr("aceleași bare comune, totaluri diferite pe portative")}}));
	}
	return o;
}

} // namespace brain
