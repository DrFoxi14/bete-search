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
//   (rezolvat-prin-tuplet-implicit NU se mai emite — D-L3 a revizuită, 2026-12-11: fără un fapt de cerneală de tuplet
//                                 (G.tuplets: cifră, paranteză) tupletul implicit nu e o afirmație; el ar explica doar
//                                 lipsa / excesul, pe care o citire greșită a grinzilor îl dă la fel. Măsura rămâne
//                                 contradicție, cu grupele care l-ar fi dat numite: tuplet-implicit-interzis)
//   ambiguu                       mai multe soluții ale ecuației: se dau opțiunile, nu se alege;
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
//                                 pe un obiect purtător de ritm al măsurii (regula a2), o punte între evenimente (a3, 2f′),
//                                 ori o lipsă / un exces / o anacruză cu orice element neexplicat în măsură (regula b;
//                                 tupletul implicit e atunci interzis); (2f′) o alegere a ecuației (b2: rezolvat-prin-ecuație
//                                 sau ambiguu) ori o măsură deschisă care afirmă (b3), cu un element neexplicat în măsură;
//                                 (b5) orice afirmație într-o măsură cu o ipoteză de ritm neevaluată (ipoteză-neevaluată);
//                                 (b8, Blocul A) o alegere a ecuației într-o măsură cu o tijă ori o grindă dedusă din
//                                 atașamentele de cerneală (tijă-din-punte, grindă-din-punte).
//                                 Se dau verdictul împiedicat („blocked”), totalurile și lipsa / excesul citite, elementele;
//                                 nicio durată reală (values) și nicio soluție nu se afirmă.
// Marcajul „contradicție-în-cerneală”: o soluție admisă citește un cap gol pe o tijă cu grinzi (D-L4 a); o asemenea
// măsură nu e niciodată „dovedit” / „consistent” (cel mult rezolvat-prin-ecuație).
#include <algorithm>
#include <functional>
#include <map>
#include <set>
#include <string>

#include "brain.hpp"

#include <functional>

namespace brain {

namespace {

// limita de RESURSE a căutării exacte: stări pe pas (sume parțiale distincte) și atribuiri enumerate ale variabilelor
// comune. Nu e un criteriu muzical și nu schimbă niciun verdict sub ea; peste ea, verdictul e „căutare-incompletă”.
constexpr size_t SEARCH_LIMIT = (size_t)1 << 16;
constexpr size_t VARS_LIMIT = 16; // 2^16 atribuiri = SEARCH_LIMIT

struct Incomplete { std::string what; };

bool closedM(const Measure& m) { return m.barL >= 0 && m.barR >= 0; }
// (Valul 1) variabilele-ipoteză ale Stratului 3 (steag-ambiguu, punct-ambiguu) și măsurile care le poartă
bool hypVar(const Var& v) { return v.kind == "steag-ambiguu" || v.kind == "punct-ambiguu"; }
bool hypM(const Out& o, const Measure& m) { for (int v : m.vars) if (hypVar(o.vars[(size_t)v])) return true; return false; }
// (engine2 · voci) un exces al citirii monofonice, explicat EXACT de simultaneitate. Doar într-o măsură închisă, cu fiecare
// eveniment o notă cu tijă și o singură citire, ori o pauză. (a) acordul pe tije separate: tije (în orice sens) la aceeași
// coloană (semnalul „aliniate” al Stratului 3), pe trepte diferite, cu aceeași durată — un singur moment. (b) două voci după
// sensul tijelor (sus / jos, convenția scrierii pe două voci): fiecare voce, cu acordurile ei, umple exact T, iar momentele
// celor două voci respectă ordinea (aliniate → același moment; mai la stânga → nu mai târziu), citită de la un capăt ori de
// la celălalt. O pauză intră în vocea de sus (scrisă peste rândul al doilea, treapta ≤ 1) ori în cea de jos (sub rândul al
// patrulea, treapta ≥ 3); între ele, în ambele (se enumeră). Pauzele-ipoteză își iau durata din variabilele grupei, în
// limitele lăsate de soluțiile comune. Toate combinațiile care explică măsura trebuie să dea ACELEAȘI durate; altfel nimic:
// excesul rămâne expus. Invariant: ordinea u + sensul tijei + coloana + treapta pauzei (fapte), nicio mărime. Strat: 4.
// (k voci) Altfel, scrierea pe mai multe voci (pian, cor pe un portativ): cel mult două voci pe fiecare sens al tijelor, o
// pauză în una ori comună pentru două voci (un singur semn pentru amândouă). Fiecare voce folosită umple exact T și are cel
// puțin o notă; între voci, două note în același moment stau în aceeași coloană (aliniate), iar două note din coloane diferite
// au momente diferite, în ordinea de pe portativ (strict); o pauză doar nu încalcă ordinea (stă lângă nota cu care sună).
// Două voci ale aceluiași sens nu se încrucișează: cât sună împreună, notele vocii de sus sunt mai sus. Variabilele (pauze-
// ipoteză, puncte, steaguri, grinzi-ipoteză) se enumeră; valorile lor din explicații se întorc (sv) pentru cerneala ipotezelor.
bool simultaneous(const In& in, Out& o, Measure& m, const Rat& T, const std::map<int, std::set<int>>& varOpt, bool& byVar, std::map<int, std::set<int>>& sv, bool dry = false) {
	if (!m.guests.empty() || m.events.empty() || m.vars.size() > 9) return false;
	for (int v : m.vars) { const std::string& k = o.vars[(size_t)v].kind; if (k != "pauză-ipoteză" && k != "punct-ambiguu" && k != "steag-ambiguu" && k != "grindă-ambiguă") return false; }
	// (o pauză-ipoteză intră doar cu durata hotărâtă în altă parte — de soluțiile comune ale grupei ei: vocile nu aleg durata
	// unei pauze, fiindcă o pauză pe care scribul n-a scris-o ar fi umplută de ea)
	for (int v : m.vars) if (o.vars[(size_t)v].kind == "pauză-ipoteză") { const auto f = varOpt.find(v); if (f == varOpt.end() || f->second.size() != 1) return false; }
	std::string how;
	std::vector<Rat> pick;
	try { // (o sumă care nu încape în 64 de biți: nicio explicație prin simultaneitate)
	std::map<int, const IHead*> hd;
	for (const auto& h : in.heads) hd[h.id] = &h;
	// aliniate: fapt al Stratului 3 (semnalul „aliniate”: tijele aceleiași coloane a portativului); u servește doar ordinii
	std::map<int, int> col;
	for (size_t i = 0; i < in.signals.size(); i++) if (in.signals[i].kind == "aliniate") for (int sid : in.signals[i].stems) col[sid] = (int)i;
	// (notele legate de aceeași grindă se cântă una după alta: sunt ale unei singure voci și niciodată același moment)
	std::map<int, int> bg;
	const std::function<int(int)> root = [&](int x) { const auto f = bg.find(x); return f == bg.end() || f->second == x ? x : root(f->second); };
	std::map<int, int> firstOf; // grinda → prima ei tijă
	for (const auto& t : in.stems) for (int b : t.beams) { const auto f = firstOf.emplace(b, t.id); if (!f.second) bg[root(t.id)] = root(f.first->second); }
	const auto tied = [&](int s1, int s2) { return s1 >= 0 && s2 >= 0 && s1 != s2 && root(s1) == root(s2); };
	const auto aligned = [&](int s1, int s2) { auto a = col.find(s1), b = col.find(s2); return !tied(s1, s2) && s1 >= 0 && s2 >= 0 && a != col.end() && b != col.end() && a->second == b->second; };
	// fără-ordine: fapt al Stratului 3 (două note prea apropiate pe portativ ca mâna să fi scris o ordine între ele)
	std::set<std::pair<int, int>> unordered;
	for (const auto& g : in.signals) if (g.kind == "fără-ordine" && g.stems.size() == 2) unordered.insert({std::min(g.stems[0], g.stems[1]), std::max(g.stems[0], g.stems[1])});
	const auto loose = [&](int s1, int s2) { return !aligned(s1, s2) && unordered.count({std::min(s1, s2), std::max(s1, s2)}) > 0; };
	// două tije sunt un acord doar dacă notele lor sunt pe trepte diferite (aceeași treaptă = cap citit de două ori)
	const auto distinct = [&](const Event* a, const Event* b) {
		if (a->heads.empty() || b->heads.empty()) return false;
		for (int x : a->heads) for (int y : b->heads) {
			const IHead *p = hd.at(x), *q = hd.at(y);
			if (!p->hasPos || !q->hasPos || std::fabs(p->pos - q->pos) < 0.5) return false;
		}
		return true;
	};
	std::vector<const Event*> ev;
	std::vector<int> amb; // pauzele cu ambele voci posibile (indici în ev)
	int nRest = 0;
	for (int id : m.events) {
		const Event& e = o.events[(size_t)id];
		if (!e.readable || e.concurrent >= 0 || e.member >= 0 || !(e.factor == Rat(1))) return false;
		if (e.kind == "pauză") {
			if (!e.hasPos || (!e.single && e.vars.empty())) return false;
			if (e.pos > 1 && e.pos < 3) amb.push_back((int)ev.size());
			nRest++;
		} else if (e.stem < 0 || (!e.single && e.vars.empty()) || e.kind != "notă" || (e.dir != 1 && e.dir != 2)) return false;
		ev.push_back(&e);
	}
	if (amb.size() > 6) return false;
	// ordinea pe portativ (u), fixă pentru toate combinațiile
	std::vector<int> ix(ev.size());
	for (size_t i = 0; i < ix.size(); i++) ix[i] = (int)i;
	std::sort(ix.begin(), ix.end(), [&](int a, int b) { return ev[a]->u < ev[b]->u || (ev[a]->u == ev[b]->u && ev[a]->id < ev[b]->id); });
	struct On { double u; int stem; Rat at, end; };
	std::vector<Rat> dur(ev.size());
	std::vector<int> side(ev.size()); // 1 = sus, 2 = jos
	// momentele unei voci (acordurile pe tije separate contopite) și suma ei; mates = tijele contopite într-un acord
	const auto voice = [&](int dir, std::vector<On>& on, Rat& sum, int& mates, int& notes) {
		const Event* prev = nullptr; Rat pd;
		sum = Rat(0);
		for (int i : ix) {
			const Event* e = ev[(size_t)i];
			if (dir && side[(size_t)i] != dir) continue;
			if (dur[(size_t)i] == Rat(0)) continue; // (pauza-ipoteză citită „nimic”)
			if (e->kind == "notă") notes++;
			if (prev && e->kind == "notă" && (!dir || prev->dir == e->dir) && aligned(prev->stem, e->stem) && pd == dur[(size_t)i] && distinct(prev, e)) { mates++; continue; }
			on.push_back({e->u, e->stem, sum, sum + dur[(size_t)i]});
			sum = sum + dur[(size_t)i];
			prev = e->kind == "notă" ? e : nullptr; pd = dur[(size_t)i];
		}
	};
	const auto explains = [&](std::string& h) {
		std::vector<On> all, a, b;
		Rat sAll, sa, sb;
		int mAll = 0, ma = 0, mb = 0, n0 = 0, na = 0, nb = 0;
		voice(0, all, sAll, mAll, n0);
		if (mAll > 0 && sAll == T) { h = "acord"; return true; }
		voice(1, a, sa, ma, na); voice(2, b, sb, mb, nb);
		if (!na || !nb || !(sa == T) || !(sb == T)) return false;
		// ordinea se verifică în ambele sensuri de citire (u servește doar ordinii: oglindirea nu schimbă verdictul):
		// de la stânga, momentele de început; de la dreapta, cele de sfârșit
		const auto order = [&](bool fwd) {
			for (const On& x : a) for (const On& y : b) {
				const Rat &p = fwd ? x.at : x.end, &q = fwd ? y.at : y.end;
				if (aligned(x.stem, y.stem)) { if (!(p == q)) return false; }
				else if (!loose(x.stem, y.stem) && (x.u < y.u ? q < p : p < q)) return false;
			}
			return true;
		};
		if (!order(true) && !order(false)) return false;
		h = "voci";
		return true;
	};
	// (k voci) unitățile: notele aliniate cu aceeași durată, pe același sens și pe trepte diferite = un moment (acord)
	const auto multi = [&]() {
		struct Unit { std::vector<int> e; Rat d; bool note; int dir; double u, lo, hi, pos; int stem; };
		std::vector<Unit> U;
		for (int i : ix) {
			const Event* e = ev[(size_t)i];
			if (dur[(size_t)i] == Rat(0)) continue; // (pauza-ipoteză citită „nimic”)
			double lo = 1e9, hi = -1e9;
			for (int h : e->heads) { const IHead* p = hd.at(h); if (!p->hasPos) return false; lo = std::min(lo, p->pos); hi = std::max(hi, p->pos); }
			if (e->kind == "notă" && !U.empty() && U.back().note && U.back().dir == e->dir && U.back().d == dur[(size_t)i] && aligned(U.back().stem, e->stem) && distinct(ev[(size_t)U.back().e.back()], e)) {
				U.back().e.push_back(i); U.back().lo = std::min(U.back().lo, lo); U.back().hi = std::max(U.back().hi, hi); continue;
			}
			U.push_back({{i}, dur[(size_t)i], e->kind == "notă", e->dir, e->u, lo, hi, e->pos, e->stem});
		}
		const size_t n = U.size();
		if (n > 16) return false;
		std::vector<int> mask(n, 0); // vocile: biții 0, 1 (tije în sus), 2, 3 (tije în jos)
		Rat sum[4];
		size_t nodes = 0;
		const auto check = [&]() {
			int notes[4] = {0, 0, 0, 0};
			std::vector<Rat> at(n * 4), en(n * 4);
			Rat t[4];
			for (size_t a = 0; a < n; a++) for (int v = 0; v < 4; v++) if (mask[a] >> v & 1) { at[a * 4 + v] = t[v]; t[v] = t[v] + U[a].d; en[a * 4 + v] = t[v]; notes[v] += U[a].note; }
			for (int v = 0; v < 4; v++) if (!(t[v] == Rat(0)) && (!(t[v] == T) || !notes[v])) return false;
			for (size_t a = 0; a < n; a++) for (size_t b = a + 1; b < n; b++) if (tied(U[a].stem, U[b].stem) && !(mask[a] & mask[b])) return false;
			for (size_t a = 0; a < n; a++) { int v1 = -1; for (int v = 0; v < 4; v++) if (mask[a] >> v & 1) { if (v1 >= 0 && !(at[a * 4 + v] == at[a * 4 + v1])) return false; v1 = v; } } // (pauza comună: același moment)
			const auto order = [&](bool fwd) {
				for (size_t a = 0; a < n; a++) for (size_t b = a + 1; b < n; b++) for (int va = 0; va < 4; va++) for (int vb = 0; vb < 4; vb++) {
					if (!(mask[a] >> va & 1) || !(mask[b] >> vb & 1) || va == vb) continue;
					const Rat &p = fwd ? at[a * 4 + va] : en[a * 4 + va], &q = fwd ? at[b * 4 + vb] : en[b * 4 + vb];
					if (loose(U[a].stem, U[b].stem)) continue;
					if (U[a].note && U[b].note) { if (aligned(U[a].stem, U[b].stem) ? !(p == q) : !(p < q)) return false; } // (U e în ordinea u)
					else if (q < p) return false;
				}
				return true;
			};
			if (!order(true) && !order(false)) return false;
			for (int sd = 0; sd < 4; sd += 2) for (size_t a = 0; a < n; a++) for (size_t b = 0; b < n; b++) { // (vocea de sus a sensului e mai sus cât sună împreună)
				if (!U[a].note || !U[b].note || !(mask[a] >> sd & 1) || !(mask[b] >> (sd + 1) & 1)) continue;
				if (at[a * 4 + sd] < en[b * 4 + sd + 1] && at[b * 4 + sd + 1] < en[a * 4 + sd] && !(U[a].hi < U[b].lo)) return false;
			}
			return true;
		};
		std::function<bool(size_t)> rec = [&](size_t a) {
			if (++nodes > SEARCH_LIMIT) throw Incomplete{"voci"};
			if (a == n) return check();
			std::vector<int> opts;
			if (U[a].note) { const int b = U[a].dir == 1 ? 0 : 2; opts = {1 << b, 2 << b}; }
			else for (int mk = 1; mk < 16; mk++) {
				const int bits = (mk & 1) + (mk >> 1 & 1) + (mk >> 2 & 1) + (mk >> 3 & 1);
				if (bits > 2 || (U[a].pos <= 1 && (mk & 12)) || (U[a].pos >= 3 && (mk & 3))) continue;
				opts.push_back(mk);
			}
			for (int mk : opts) {
				bool fits = true;
				for (int v = 0; v < 4; v++) if (mk >> v & 1) fits = fits && !(T < sum[v] + U[a].d);
				if (!fits) continue;
				mask[a] = mk;
				for (int v = 0; v < 4; v++) if (mk >> v & 1) sum[v] = sum[v] + U[a].d;
				const bool ok = rec(a + 1);
				for (int v = 0; v < 4; v++) if (mk >> v & 1) sum[v] = sum[v] - U[a].d;
				if (ok) return true;
			}
			return false;
		};
		try { return rec(0); } catch (const Incomplete&) { return false; }
	};
	const size_t nv = m.vars.size();
	bool found = false, many = false;
	std::map<int, std::set<int>> vals;
	for (uint32_t beta = 0; beta < (1u << nv) && !many; beta++) {
		bool ok = true;
		for (size_t k = 0; k < nv && ok; k++) { auto f = varOpt.find(m.vars[k]); if (f != varOpt.end() && !f->second.count((int)((beta >> k) & 1))) ok = false; }
		for (size_t i = 0; i < ev.size() && ok; i++) {
			const Event* e = ev[i];
			if (e->vars.empty()) { dur[i] = e->dur; continue; }
			uint32_t eb = 0;
			for (size_t q = 0; q < e->vars.size(); q++) {
				size_t k = std::find(m.vars.begin(), m.vars.end(), e->vars[q]) - m.vars.begin();
				if (k == nv) { ok = false; break; }
				eb |= ((beta >> k) & 1u) << q;
			}
			if (!ok || eb >= e->byBeta.size() || e->byBeta[eb].size() != 1) { ok = false; break; }
			dur[i] = e->byBeta[eb][0].dur;
		}
		if (!ok) continue;
		bool explained = false;
		for (uint32_t sb = 0; sb < (1u << amb.size()) && !many; sb++) {
			for (size_t i = 0; i < ev.size(); i++) side[i] = ev[i]->kind == "notă" ? ev[i]->dir : ev[i]->pos <= 1 ? 1 : 2;
			for (size_t k = 0; k < amb.size(); k++) side[(size_t)amb[k]] = (sb >> k) & 1 ? 2 : 1;
			std::string h;
			if (!explains(h)) continue;
			if (!found) { found = true; pick = dur; how = h; }
			else if (pick != dur) many = true;
			for (size_t k = 0; k < nv; k++) vals[m.vars[k]].insert((int)((beta >> k) & 1u));
			explained = true;
			if (h == "acord" && nRest == 0) break; // (fără pauze nimic nu depinde de vocea unei pauze)
		}
		if (!explained && !many && multi()) {
			if (!found) { found = true; pick = dur; how = "k-voci"; }
			else if (pick != dur) many = true;
			for (size_t k = 0; k < nv; k++) vals[m.vars[k]].insert((int)((beta >> k) & 1u));
		}
	}
	if (!found || many) return false;
	if (dry) return true;
	m.via = how;
	sv = vals;
	} catch (const Overflow&) { return false; }
	byVar = !m.vars.empty();
	for (size_t i = 0; i < m.events.size(); i++) { Event& e = o.events[(size_t)m.events[i]]; e.hasValue = true; e.value = pick[i]; } // (ev urmează ordinea lui m.events)
	m.signals.push_back(jobj({{"kind", jstr(how == "acord" ? "acord-pe-tije-separate" : how == "k-voci" ? "mai-multe-voci" : "două-voci")}, {"events", jints(m.events)},
		{"note", jstr(how == "acord" ? "tije aliniate, pe trepte diferite, cu aceeași durată: un singur moment — măsura e exact T" : how == "k-voci" ? "mai multe voci (cel mult două pe fiecare sens al tijelor; o pauză poate fi comună pentru două voci) umplu fiecare exact T; notele simultane stau în aceeași coloană, celelalte în ordinea de pe portativ" : "vocea tijelor în sus și vocea tijelor în jos (cu pauzele de deasupra, respectiv de dedesubt) umplu fiecare exact T, iar momentele lor respectă ordinea pe portativ")}}));
	return true;
}

bool hasWhy(const Event& e, const char* w) { return std::find(e.why.begin(), e.why.end(), w) != e.why.end(); }

struct Cnt { BigNat all, clean; }; // citiri; citiri fără contradicție-în-cerneală
void addCnt(Cnt& a, const Cnt& b) { a.all = a.all + b.all; a.clean = a.clean + b.clean; }
using Dist = std::vector<std::pair<Rat, Cnt>>; // total exact → numărări, ordonat după total

// restricțiile unei numărări: durata nominală impusă evenimentului din poziția pos; starea impusă unei grupe
struct Fix { int pos = -1; Rat dur; int group = -1; int state = -1; };

// (M3) citirea unui eveniment ABSENT din măsură (variabila lui de apartenență îl pune în cealaltă măsură): durata 0
const std::vector<Reading>& absentReading() { static const std::vector<Reading> z = {Reading{Rat(0), false}}; return z; }

// o măsură pregătită pentru căutare: evenimentele în ordine (apoi oaspeții, M3), legătura variabilelor lor cu variabilele
// măsurii, grupele
struct MP {
	std::vector<const Event*> ev;
	std::vector<int> ids;                 // id-urile evenimentelor din ev (Measure::events, apoi Measure::guests)
	std::vector<std::vector<int>> bits;   // per eveniment: pentru fiecare variabilă a lui, bitul ei în Measure::vars
	std::vector<int> presBit, presWhen;   // (M3) per eveniment: bitul variabilei de apartenență (−1) și valoarea la care e AICI
	std::vector<int> groupAt, groupEnd;   // per poziție: grupa (index în Measure::groups) / grupa care se încheie aici; −1
	// (2f′ H6) grupa poate fi tuplet implicit doar dacă fiecare eveniment al ei are EXACT o citire (nicio variabilă, nicio
	// apartenență ambiguă): tupletul nu se combină cu o alegere între citiri. h6 = false doar în sonda care întreabă dacă
	// un tuplet ar fi explicat măsura fără restricție (pentru a expune interdicția)
	std::vector<char> groupOk;
	bool h6 = true;
	bool present(size_t i, uint32_t beta) const { return presBit[i] < 0 || (int)((beta >> presBit[i]) & 1u) == presWhen[i]; }
	const std::vector<Reading>& readings(size_t i, uint32_t beta) const {
		if (!present(i, beta)) return absentReading();
		uint32_t mask = 0;
		for (size_t k = 0; k < bits[i].size(); k++) if ((beta >> bits[i][k]) & 1u) mask |= 1u << k;
		return ev[i]->byBeta[mask];
	}
};
MP prepare(const Out& o, const Measure& m) {
	MP P;
	const auto bitOf = [&](int v) { return (int)(std::find(m.vars.begin(), m.vars.end(), v) - m.vars.begin()); };
	const auto add = [&](int id, int when) {
		const Event& e = o.events[id];
		P.ev.push_back(&e); P.ids.push_back(id);
		std::vector<int> b;
		for (int v : e.vars) b.push_back(bitOf(v));
		P.bits.push_back(std::move(b));
		P.presBit.push_back(e.member >= 0 ? bitOf(e.member) : -1);
		P.presWhen.push_back(when);
	};
	for (int id : m.events) add(id, 0);
	for (int id : m.guests) add(id, 1);
	P.groupAt.assign(P.ev.size(), -1); P.groupEnd.assign(P.ev.size(), -1);
	P.groupOk.assign(m.groups.size(), 1);
	for (size_t g = 0; g < m.groups.size(); g++) {
		for (int i = m.groups[g].first; i <= m.groups[g].second; i++) {
			P.groupAt[i] = (int)g;
			const Event& e = *P.ev[i];
			if (!(e.vars.empty() && e.member < 0 && e.byBeta.size() == 1 && e.byBeta[0].size() == 1)) P.groupOk[g] = 0;
		}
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
			if ((fx.group != g || fx.state == 1) && (!P.h6 || P.groupOk[g]) && detail::implicitTuplet(gv, act, p, q)) { TKey b = k; b.s.add(act); b.g = RatSum(); b.used = true; put(b, kv.second, r.flag); }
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
	std::vector<Cnt> sol;            // per beta: soluțiile admise
	Cnt own;                         // Σ_beta sol (fără cuplaj)
	std::set<uint32_t> betaSet;      // atribuirile locale compatibile cu soluțiile comune ale componentei
	int coupled = 0;                 // 0 ok, 1 contradicție prin cuplaj, 2 căutare-incompletă (componenta)
	std::vector<int> partners;       // (cuplaj) măsurile componentei
	std::vector<int> partnerVars;
};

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
		// Frontiera păstrează numai variabilele văzute care mai apar după pasul curent.
		// Două prefixe cu aceeași frontieră admit exact aceleași continuări.
		std::map<int, size_t> last;
		for (size_t i = 0; i < C.size(); ++i)
			for (int v : o.measures[C[i]].vars) last[v] = i;
		using State = std::map<int, int>;
		struct Edge { size_t from, to; uint32_t beta; };
		std::vector<std::vector<Edge>> layers(C.size());
		std::map<State, size_t> current{{State{}, 0}};
		bool limited = false;
		for (size_t i = 0; i < C.size() && !current.empty() && !limited; ++i) {
			const auto& vars = o.measures[C[i]].vars;
			const auto& sol = me[C[i]].sol;
			std::map<State, size_t> next;
			// Index pe intersecție: nu construim produsul cartezian cu prefixele.
			std::map<uint32_t, std::vector<uint32_t>> rows;
			uint32_t shared = 0;
			for (size_t k = 0; k < vars.size(); ++k)
				if (current.begin()->first.count(vars[k])) shared |= 1u << k;
			for (uint32_t b = 0; b < sol.size(); ++b)
				if (!sol[b].all.isZero()) rows[b & shared].push_back(b);
			for (const auto& entry : current) {
				uint32_t key = 0;
				for (size_t k = 0; k < vars.size(); ++k)
					if (shared & (1u << k)) key |= uint32_t(entry.first.at(vars[k])) << k;
				auto it = rows.find(key);
				if (it == rows.end()) continue;
				for (uint32_t b : it->second) {
					if (layers[i].size() == SEARCH_LIMIT) { limited = true; break; }
					State out = entry.first;
					for (size_t k = 0; k < vars.size(); ++k) {
						if (last.at(vars[k]) == i) out.erase(vars[k]);
						else out[vars[k]] = (b >> k) & 1u;
					}
					const size_t id = next.emplace(std::move(out), next.size()).first->second;
					layers[i].push_back({entry.second, id, b});
				}
				if (limited) break;
			}
			current.swap(next);
		}
		if (limited) { mark(2); J.incomplete = true; continue; }
		if (current.empty()) { mark(1); continue; }
		// La final frontiera este vidă. Parcurgerea inversă elimină prefixele
		// fără continuare, păstrând toate alternativele, inclusiv pe cicluri.
		std::set<size_t> live{0};
		for (size_t i = C.size(); i-- > 0;) {
			std::set<size_t> prev;
			const auto& vars = o.measures[C[i]].vars;
			for (const auto& edge : layers[i]) if (live.count(edge.to)) {
				prev.insert(edge.from);
				me[C[i]].betaSet.insert(edge.beta);
				for (size_t k = 0; k < vars.size(); ++k)
					J.varOptions[vars[k]].insert((edge.beta >> k) & 1u);
			}
			live.swap(prev);
		}
		if (C.size() > 1) mark(0);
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
	for (const auto& m : o.measures) if (closedM(m) && me[m.id].countable && !m.anyUnexplained() && !hypM(o, m)) closed.push_back(m.id); // (2f, 2f′: o măsură cu cerneală neexplicată nu e martor; Valul 1: nici una cu o ipoteză de ritm)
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

// (D-L2 b) metrul pe segmente contigue — DOAR când regula paginii (D-L2 a) dă metru-inconsistent (o măsură ruptă ori o
// schimbare reală de metru anulează toată pagina). Pe fiecare portativ, în ordinea barelor lui (Measure::index, ordinea
// timpului pe acel portativ, fără nicio presupunere despre ordinea sistemelor pe pagină): martorii sunt exact cei ai
// regulii D-L2 a (închiși, citibili, fără cerneală neexplicată, fără ipoteză de ritm); ancorele sunt martorii cu un SINGUR
// total posibil. Două ancore VECINE ale portativului se leagă dacă au același total t și fiecare martor dintre ele îl
// admite (t e printre totalurile lui posibile). Un segment = un lanț maximal de ancore legate, cu cel puțin două ancore;
// măsurile portativului de la prima la ultima lui ancoră (inclusiv) primesc T = t. Nimic în afara parantezei (fără
// extrapolare: schimbarea poate sta oriunde după ultima ancoră), nimic între două ancore care se contrazic (nu se știe
// unde e schimbarea), fără vot: o singură ancoră diferită rupe lanțul. Ipoteza folosită e cea a regulii D-L2 a, mai slabă:
// între două ancore egale ale aceluiași portativ, fără martor care să contrazică, metrul nu se schimbă de două ori.
// Verificarea comună (variabilele leagă măsuri): fiecare martor al fiecărui segment cu T-ul segmentului lui; o cuplare
// imposibilă sau o căutare incompletă anulează TOATE segmentele. Verdictele sub un T dedus rămân „consistent”.
std::vector<MeterSegment> meterSegments(const Out& o, std::vector<ME>& me) {
	std::vector<MeterSegment> segs;
	const auto witness = [&](const Measure& m) { return closedM(m) && me[m.id].countable && !m.anyUnexplained() && !hypM(o, m); };
	std::map<int, std::vector<int>> byStaff; // portativ → măsurile lui în ordinea barelor
	for (const auto& m : o.measures) byStaff[m.staff].push_back(m.id);
	for (auto& kv : byStaff) {
		std::vector<int>& ms = kv.second;
		std::sort(ms.begin(), ms.end(), [&](int a, int b) { return o.measures[(size_t)a].index < o.measures[(size_t)b].index; });
		std::vector<size_t> anc; // pozițiile ancorelor în ms
		for (size_t k = 0; k < ms.size(); k++) { const Measure& m = o.measures[(size_t)ms[k]]; if (witness(m) && m.totals.size() == 1) anc.push_back(k); }
		const auto linked = [&](size_t a, size_t b) {
			const Rat& t = o.measures[(size_t)ms[a]].totals[0];
			if (!(o.measures[(size_t)ms[b]].totals[0] == t)) return false;
			for (size_t k = a + 1; k < b; k++) {
				const Measure& m = o.measures[(size_t)ms[k]];
				if (witness(m) && std::find(m.totals.begin(), m.totals.end(), t) == m.totals.end()) return false;
			}
			return true;
		};
		for (size_t i = 0; i < anc.size();) {
			size_t j = i;
			while (j + 1 < anc.size() && linked(anc[j], anc[j + 1])) j++;
			if (j > i) {
				MeterSegment S;
				S.staff = kv.first;
				S.T = o.measures[(size_t)ms[anc[i]]].totals[0];
				for (size_t k = i; k <= j; k++) S.anchors.push_back(ms[anc[k]]);
				for (size_t k = anc[i]; k <= anc[j]; k++) { const Measure& m = o.measures[(size_t)ms[k]]; S.measures.push_back(m.id); if (witness(m)) S.witnesses.push_back(m.id); }
				segs.push_back(std::move(S));
			}
			i = j + 1;
		}
	}
	if (segs.empty()) return segs;
	std::vector<int> all;
	for (const auto& S : segs) for (int id : S.witnesses) {
		ME& x = me[(size_t)id];
		x.sol.clear(); for (const Dist& d : x.dist) x.sol.push_back(admissible(d, S.T, true)); x.betaSet.clear(); x.coupled = 0;
		all.push_back(id);
	}
	const JointOut J = joint(o, me, all);
	bool ok = !J.incomplete;
	for (int id : all) ok = ok && me[(size_t)id].coupled == 0;
	for (int id : all) { ME& x = me[(size_t)id]; x.sol.clear(); x.betaSet.clear(); x.coupled = 0; x.partners.clear(); x.partnerVars.clear(); }
	if (!ok) segs.clear();
	return segs;
}

// duratele nominale distincte ale evenimentului i, pe atribuirile date în care e în măsură (M3: nu și cele în care variabila
// lui de apartenență îl pune în cealaltă măsură)
std::vector<Rat> distinctDurs(const MP& P, size_t i, const std::set<uint32_t>& betas) {
	std::vector<Rat> out;
	for (uint32_t b : betas) if (P.present(i, b)) for (const Reading& r : P.readings(i, b)) if (std::find(out.begin(), out.end(), r.dur) == out.end()) out.push_back(r.dur);
	std::sort(out.begin(), out.end());
	return out;
}
std::set<uint32_t> allBetas(const Measure& m) { std::set<uint32_t> s; for (uint32_t b = 0; b < (1u << m.vars.size()); b++) s.insert(b); return s; }

// soluțiile măsurii cu o restricție: Σ pe atribuirile compatibile
Cnt countFix(const ME& x, const Measure& m, const Rat& T, const Fix& fx) {
	Cnt c;
	for (uint32_t b : x.betaSet) if (!x.sol[b].all.isZero()) addCnt(c, admissible(dpStd(x.P, b, fx), T, closedM(m)));
	return c;
}

// (M3) cine scrie durata reală a unui eveniment cu apartenență ambiguă: măsura lui A (acasă), afară de cazul în care
// soluțiile comune îl pun DOAR în măsura lui B (variabila are o singură opțiune, 1) — atunci oaspetele din măsura lui B
bool owns(const Event& e, bool guest, const std::set<int>& away) { return e.member < 0 ? !guest : guest == (away.count(e.member) > 0); }
JV varLabel(const Out& o, int var, int v) { return jstr(o.vars[(size_t)var].labels[(size_t)v]); }

// soluția unică: atribuirea, durata fiecărui eveniment; duratele reale și totalul
void solveUnique(Out& o, const ME& x, Measure& m, const Rat& T, Rat& total, const std::set<int>& away) {
	uint32_t beta = 0;
	for (uint32_t b : x.betaSet) if (!x.sol[b].all.isZero()) beta = b;
	const std::set<uint32_t> one = {beta};
	const size_t n = x.P.ev.size();
	std::vector<Rat> dur(n);
	std::vector<bool> flag(n, false);
	for (size_t i = 0; i < n; i++) for (const Reading& r : x.P.readings(i, beta)) {
		Fix fx; fx.pos = (int)i; fx.dur = r.dur;
		Cnt c;
		addCnt(c, admissible(dpStd(x.P, beta, fx), T, closedM(m)));
		if (!c.all.isZero()) { dur[i] = r.dur; flag[i] = r.flag; }
	}
	RatSum ts;
	std::vector<JV> evj;
	for (size_t i = 0; i < n; i++) {
		if (!x.P.present(i, beta)) continue; // (M3: soluția pune evenimentul în cealaltă măsură)
		Event& e = o.events[x.P.ids[i]];
		const bool guest = i >= m.events.size();
		if (owns(e, guest, away)) { e.hasValue = true; e.value = dur[i]; }
		ts.add(dur[i]);
		std::vector<std::pair<std::string, JV>> kv = {{"event", jnum(e.id)}, {"duration", jstr(dur[i].str())}};
		if (flag[i]) kv.push_back({"contradicție-în-cerneală", jbool(true)});
		if (guest) kv.push_back({"guest", jbool(true)});
		evj.push_back(jobj(kv));
	}
	total = ts.value();
	m.hasReal = true; m.real = total;
	std::vector<JV> vj;
	for (size_t k = 0; k < m.vars.size(); k++) { const int v = (int)((beta >> k) & 1u); vj.push_back(jobj({{"var", jnum(m.vars[k])}, {"value", jnum(v)}, {"reading", varLabel(o, m.vars[k], v)}})); }
	std::vector<std::pair<std::string, JV>> sol = {{"total", jstr(total.str())}, {"events", jarr(evj)}, {"vars", jarr(vj)}};
	m.detail.push_back({"solution", jobj(sol)});
	// citirile eliminate: ce mai declara Stratul 3 pentru fiecare eveniment / variabilă și nu e în soluție (un eveniment pe
	// care soluția îl pune în cealaltă măsură: eliminată e citirea variabilei lui de apartenență, nu duratele lui)
	std::vector<JV> el;
	const std::set<uint32_t> every = allBetas(m);
	for (size_t i = 0; i < n; i++) {
		if (!x.P.present(i, beta)) continue;
		std::vector<Rat> rest;
		for (const Rat& d : distinctDurs(x.P, i, every)) if (d != dur[i]) rest.push_back(d);
		if (!rest.empty()) el.push_back(jobj({{"event", jnum(x.P.ids[i])}, {"durations", jrats(rest)}}));
	}
	for (size_t k = 0; k < m.vars.size(); k++) { const int v = (int)((beta >> k) & 1u); el.push_back(jobj({{"var", jnum(m.vars[k])}, {"values", jints({1 - v})}})); }
	if (!el.empty()) m.detail.push_back({"eliminated", jarr(el)});
}

// mai multe soluții: opțiunile fiecărui eveniment și ale fiecărei variabile; nu se alege nimic
void listOptions(Out& o, const ME& x, Measure& m, const Rat& T, const std::set<int>& away) {
	const size_t n = x.P.ev.size();
	// (opțiunile se dau doar evenimentelor cu mai multe citiri: unul cu o singură citire are valoarea ei, dacă e reală)
	std::vector<JV> evj;
	for (size_t i = 0; i < n; i++) {
		Event& e = o.events[x.P.ids[i]];
		const bool guest = i >= m.events.size();
		const std::vector<Rat> durs = distinctDurs(x.P, i, x.betaSet);
		if (durs.empty()) continue; // (M3: în nicio soluție a măsurii evenimentul nu e aici)
		std::vector<Rat> opts;
		for (const Rat& d : durs) {
			Fix fx; fx.pos = (int)i; fx.dur = d;
			if (durs.size() == 1 || !countFix(x, m, T, fx).all.isZero()) opts.push_back(d);
		}
		if (!owns(e, guest, away)) continue;
		if (opts.size() == 1) { e.hasValue = true; e.value = opts[0]; }
		if (durs.size() > 1) { e.options = opts; evj.push_back(jobj({{"event", jnum(e.id)}, {"durations", jrats(opts)}})); }
	}
	std::vector<JV> vj;
	for (size_t k = 0; k < m.vars.size(); k++) {
		std::vector<int> vals;
		for (int v = 0; v < 2; v++) { bool any = false; for (uint32_t b : x.betaSet) any = any || (((b >> k) & 1u) == (uint32_t)v && !x.sol[b].all.isZero()); if (any) vals.push_back(v); }
		vj.push_back(jobj({{"var", jnum(m.vars[k])}, {"values", jints(vals)}}));
	}
	std::vector<std::pair<std::string, JV>> op = {{"events", jarr(evj)}, {"vars", jarr(vj)}};
	m.detail.push_back({"options", jobj(op)});
}

} // namespace

const Rat* measureT(const Meter& M, const Measure& m) {
	if (M.known) return &M.T;
	if (m.segment >= 0 && (size_t)m.segment < M.segments.size()) return &M.segments[(size_t)m.segment].T;
	return nullptr;
}

bool detail::voicesFill(const In& in, Out& o, Measure& m, const Rat& T) {
	bool byVar = false;
	std::map<int, std::set<int>> sv;
	return simultaneous(in, o, m, T, {}, byVar, sv, true);
}

static Out runWith(const In& in0, const Meter& meter) {
	Out o;
	detail::buildMeasures(in0, o, meter);
	detail::attachUnexplained(in0, o);
	// 0. (Valul 1 · garda 2f′ a ipotezelor de ritm) o ipoteză steag-ambiguu / punct-ambiguu se modelează ca variabilă DOAR
	//    într-o măsură pe care ecuația o poate valida: evenimentul ei are o măsură, măsura e închisă (Σ = T, nu inegalitatea
	//    unei anacruze) și în ea nu stă altă cerneală necitită (niciun element neexplicat / care blochează — cerneala unei
	//    note pierdute ar face ca opțiunile să nu mai conțină adevărul). Altfel ipoteza e NEEVALUATĂ: Stratul 4 o ignoră
	//    explicit (semnalul ipoteză-neevaluată), iar cerneala ei are rolul fără ipoteză — măsura e exact ca fără semnal.
	//    Punct fix: o ipoteză scoasă îi lasă cerneala necitită în măsurile ei, ceea ce poate scoate o alta.
	In inA;
	std::map<size_t, std::string> off; // semnal → motivul
	for (;;) {
		bool more = false;
		for (const auto& v : o.vars) {
			if (!hypVar(v) || off.count((size_t)v.signal)) continue;
			std::string why;
			if (v.measures.empty()) why = "fără-măsură";
			for (int m : v.measures) {
				const Measure& M = o.measures[(size_t)m];
				if (!closedM(M)) { why = "măsură-deschisă"; break; }
				for (const auto& u : M.unexplained) if (u.role == R_UNEXPLAINED || u.role == R_BLOCKS) why = "cerneală-neexplicată";
				if (!why.empty()) break;
			}
			if (why.empty()) continue;
			off[(size_t)v.signal] = why;
			more = true;
		}
		if (!more) break;
		inA = in0;
		for (const auto& kv : off) inA.signals[kv.first].inactive = true;
		o = Out();
		detail::buildMeasures(inA, o, meter);
		detail::attachUnexplained(inA, o);
	}
	std::set<int> hypOff; // (b5) măsurile cu o ipoteză de ritm neevaluată
	for (const auto& kv : off) {
		const ISignal& sg = in0.signals[kv.first];
		JV x = jobj({{"kind", jstr("ipoteză-neevaluată")}, {"signal", jnum((double)kv.first)}, {"hypothesis", jstr(sg.kind)}, {"stems", jints(sg.stems)}, {"reason", jstr(kv.second)},
			{"note", jstr(kv.second == "măsură-deschisă" ? "măsura evenimentului e deschisă: ecuația e o inegalitate (anacruza) care nu validează ipoteza — cerneala ei rămâne neexplicată"
				: kv.second == "cerneală-neexplicată" ? "în măsura evenimentului stă altă cerneală necitită: ipoteza nu se validează peste ea — cerneala ei rămâne neexplicată"
				: "evenimentul tijei nu e în nicio măsură: nimic nu validează ipoteza")}});
		bool placed = false;
		for (const auto& e : o.events) if (e.stem == sg.stems[0] && e.measure >= 0) { o.measures[(size_t)e.measure].signals.push_back(x); placed = true; hypOff.insert(e.measure); }
		if (!placed) o.signals.push_back(x);
	}
	std::vector<ME> me(o.measures.size());

	// 1. fiecare măsură: citirile complete și distribuția totalurilor nominale (sau de ce nu există)
	for (auto& m : o.measures) {
		ME& x = me[m.id];
		if (m.events.empty() && m.guests.empty()) { m.verdict = "gol"; continue; }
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
	// (D-L2 b) pagina inconsistentă: metrul pe segmente contigue ale portativelor (fiecare cu T-ul lui), altfel nimic
	if (!o.meter.known && o.meter.reason == "metru-inconsistent") {
		std::vector<MeterSegment> segs = meterSegments(o, me);
		if (!segs.empty()) {
			Meter& W = o.meter;
			W.source = "consistență";
			W.reason = "metru-pe-segmente";
			W.witnesses.clear();
			for (size_t k = 0; k < segs.size(); k++) {
				for (int id : segs[k].measures) o.measures[(size_t)id].segment = (int)k;
				W.witnesses.insert(W.witnesses.end(), segs[k].witnesses.begin(), segs[k].witnesses.end());
			}
			std::sort(W.witnesses.begin(), W.witnesses.end());
			W.segments = std::move(segs);
		}
	}
	const Meter& M = o.meter;
	const auto Tof = [&](const Measure& m) { return measureT(M, m); };

	// 3. fără metru: nicio ecuație — totalurile posibile, nimic ales (D-L6); (D-L2 b) la fel o măsură din afara segmentelor
	for (auto& m : o.measures) if (me[m.id].countable && !Tof(m)) m.verdict = "nedeterminat";

	// 4. cu metru: soluțiile fiecărei măsuri. Tupletele implicite se încearcă doar dacă ecuația obișnuită n-are niciuna și
	//    doar ca să fie NUMITE, niciodată afirmate (D-L3 a revizuită: fără cifră / paranteză în nucleu nu e o explicație)
	std::vector<int> constraining;
	for (auto& m : o.measures) {
		ME& x = me[m.id];
		if (!x.countable || !Tof(m)) continue;
		const Rat& mT = *Tof(m);
		try {
			x.sol.clear(); x.own = Cnt();
			for (const Dist& d : x.dist) { x.sol.push_back(admissible(d, mT, closedM(m))); addCnt(x.own, x.sol.back()); }
			if (x.own.all.isZero() && !m.groups.empty()) {
				const auto tupletSols = [&](std::vector<Cnt>& ts, Cnt& own) {
					for (uint32_t b = 0; b < (1u << m.vars.size()); b++) { ts.push_back(admissible(dpTup(x.P, b, Fix()), mT, closedM(m))); addCnt(own, ts.back()); }
				};
				std::vector<Cnt> ts, tsAll;
				Cnt own, ownAll;
				tupletSols(ts, own);
				bool h6 = false; // (H6) doar grupele cu citiri multiple ar fi explicat măsura
				if (own.all.isZero() && std::find(x.P.groupOk.begin(), x.P.groupOk.end(), 0) != x.P.groupOk.end()) {
					x.P.h6 = false; tupletSols(tsAll, ownAll); x.P.h6 = true;
					h6 = !ownAll.all.isZero();
				}
				// tupletul implicit NU explică lipsa / excesul; lipsa / excesul se expune ca atare (contradicție), cu motivul:
				// (2f, regula b) cerneală neexplicată în măsură; (D-L3 a revizuită) nicio dovadă vizuală — un tuplet nescris
				// (nicio cifră, nicio paranteză) dă același exces ca o citire greșită a grinzilor: se numesc grupele care l-ar
				// fi dat; (2f′ H6) doar o grupă cu citiri multiple l-ar fi dat: se numesc evenimentele cu mai multe citiri
				if (!own.all.isZero() || h6) {
					if (m.anyUnexplained()) m.tupletForbidden = "cerneală-neexplicată";
					else if (!own.all.isZero()) {
						m.tupletForbidden = "fără-dovadă-vizuală";
						std::vector<int> gst, evs;
						for (size_t g = 0; g < m.groups.size(); g++) {
							bool any = false;
							for (uint32_t b = 0; b < (1u << m.vars.size()) && !any; b++) { Fix fx; fx.group = (int)g; fx.state = 1; any = !admissible(dpTup(x.P, b, fx), mT, closedM(m)).all.isZero(); }
							if (!any) continue;
							gst.insert(gst.end(), m.groupStems[g].begin(), m.groupStems[g].end());
							for (int i = m.groups[g].first; i <= m.groups[g].second; i++) evs.push_back(x.P.ids[(size_t)i]);
						}
						m.signals.push_back(jobj({{"kind", jstr("tuplet-implicit-interzis")}, {"reason", jstr("fără-dovadă-vizuală")}, {"stems", jints(gst)}, {"events", jints(evs)},
							{"note", jstr("doar un tuplet implicit (nescris: nicio cifră, nicio paranteză în cerneală) ar fi explicat măsura: o citire greșită a grinzilor dă același exces — lipsa / excesul rămâne expus")}}));
					}
					else {
						m.tupletForbidden = "citiri-multiple";
						std::vector<int> gst, evs;
						for (size_t g = 0; g < m.groups.size(); g++) {
							if (x.P.groupOk[g]) continue;
							gst.insert(gst.end(), m.groupStems[g].begin(), m.groupStems[g].end());
							for (int i = m.groups[g].first; i <= m.groups[g].second; i++) {
								const Event& e = *x.P.ev[(size_t)i];
								if (!(e.vars.empty() && e.member < 0 && e.byBeta.size() == 1 && e.byBeta[0].size() == 1)) evs.push_back(x.P.ids[(size_t)i]);
							}
						}
						m.signals.push_back(jobj({{"kind", jstr("tuplet-implicit-interzis")}, {"reason", jstr("citiri-multiple")}, {"stems", jints(gst)}, {"events", jints(evs)},
							{"note", jstr("doar un tuplet implicit pe o grupă cu evenimente care au mai multe citiri ar fi explicat măsura: tupletul nu se combină cu o alegere între citiri — lipsa / excesul rămâne expus")}}));
					}
				}
			}
			if (!x.own.all.isZero() && !m.anyUnexplained() && !hypM(o, m)) constraining.push_back(m.id); // (2f, 2f′: o măsură cu cerneală neexplicată nu constrânge variabilele; Valul 1: nici una cu o ipoteză de ritm — ipoteza o decide ecuația ei)
		} catch (const Overflow& w) { m.verdict = "depășire-aritmetică"; m.overflow = w.what(); x.countable = false; }
		catch (const Incomplete& w) { m.verdict = "căutare-incompletă"; m.search = w.what; x.countable = false; }
	}
	// (engine2 · pauzele pe pagină) durata unei grupe de pauze-ipoteză (aceeași formă a scribului) se încearcă pe rând —
	// ¼, ½, 1, 2 — peste TOATE măsurile închise și curate ale paginii care o conțin (fără cerneală neexplicată, fără
	// ipoteze de ritm), monofonice ori pe mai multe voci. O durată e dovedită dacă e SINGURA care închide cel puțin două
	// măsuri și nu contrazice nicio măsură curată; atunci se aplică tuturor aparițiilor grupei
	std::map<int, std::set<int>> forced;
	{
		// (engine2) valorile grupei: c = 0..3 → ¼, ½, 1, 2 (biții 0, 1 ai celor două variabile)
		const auto bitsOf = [](int c, int k) { return (c >> k) & 1; };
		std::set<std::vector<int>> groups;
		for (const auto& e : o.events) if (e.kind == "pauză" && e.vars.size() == 2 && o.vars[(size_t)e.vars[0]].kind == "pauză-ipoteză") groups.insert(e.vars);
		for (bool again = M.source == "cerere"; again;) { // (sub un metru doar încercat, durata cere trei măsuri închise)
		again = false;
		for (const auto& gr : groups) {
			if (forced.count(gr[0])) continue;
			std::set<int> ms;
			for (int v : gr) for (int mid : o.vars[(size_t)v].measures) ms.insert(mid);
			// (o măsură pe care nicio valoare a grupei n-o închide e citită greșit în altă parte: nu discriminează între
			// valori, nu e nici martor, nici contradicție; contradicția unei valori e o măsură pe care O ALTĂ valoare o închide)
			std::map<int, std::vector<char>> clos;
			for (int c = 0; c < 4; c++) {
				for (int mid : ms) {
					Measure& m = o.measures[(size_t)mid];
					const ME& x = me[(size_t)mid];
					bool dirty = false; // (cerneala neexplicată care nu e a unei ipoteze a măsurii: ipotezele le enumeră ecuația)
					for (const auto& u : m.unexplained) dirty = dirty || ((u.role == R_BLOCKS || u.role == R_UNEXPLAINED) && u.var < 0);
					if (!closedM(m) || !x.countable || !Tof(m) || dirty || x.sol.empty()) continue;
					size_t kb[2];
					for (int k = 0; k < 2; k++) kb[k] = (size_t)(std::find(m.vars.begin(), m.vars.end(), gr[(size_t)k]) - m.vars.begin());
					if (kb[0] == m.vars.size()) continue;
					bool closes = false;
					for (uint32_t b = 0; b < x.sol.size() && !closes; b++) {
						bool fit = !x.sol[b].all.isZero();
						for (int k = 0; k < 2 && fit; k++) fit = (int)((b >> kb[k]) & 1u) == bitsOf(c, k);
						closes = fit;
					}
					if (!closes) {
						// (celelalte grupe nehotărâte ale măsurii se încearcă împreună cu ea: măsura se închide cu c dacă o valoare a lor
						// o închide — o pauză nu se hotărăște singură când lângă ea stă pauza altei grupe, în altă voce)
						std::vector<std::vector<int>> oth;
						for (const auto& g2 : groups) if (g2 != gr && !forced.count(g2[0]) && std::find(m.vars.begin(), m.vars.end(), g2[0]) != m.vars.end()) oth.push_back(g2);
						if (oth.size() > 2) oth.clear();
						for (int combo = 0; combo < (1 << (2 * (int)oth.size())) && !closes; combo++) {
							std::map<int, std::set<int>> vo = forced, sv;
							for (int k = 0; k < 2; k++) vo[gr[(size_t)k]] = {bitsOf(c, k)};
							for (size_t q = 0; q < oth.size(); q++) for (int k = 0; k < 2; k++) vo[oth[q][(size_t)k]] = {bitsOf((combo >> (2 * q)) & 3, k)};
							bool bv = false;
							try { closes = simultaneous(in0, o, m, *Tof(m), vo, bv, sv, true); } catch (...) { closes = false; }
						}
					}
					clos[mid].resize(4, 0);
					clos[mid][(size_t)c] = closes;
				}
			}
			int pick = -1, nPick = 0;
			for (int c = 0; c < 4; c++) {
				int nClose = 0, nContra = 0;
				for (const auto& kv : clos) {
					int any = 0;
					for (char f : kv.second) any += f;
					if (kv.second[(size_t)c]) nClose++;
					else if (any) nContra++;
				}
				if (nClose >= (M.tried ? 3 : 2) && nClose >= 2 * nContra) { pick = c; nPick++; }
			}
			if (nPick != 1) continue;
			for (int k = 0; k < 2; k++) forced[gr[(size_t)k]] = {bitsOf(pick, k)};
			again = true;
			for (int mid : ms) {
				Measure& m = o.measures[(size_t)mid];
				ME& x = me[(size_t)mid];
				size_t kb[2];
				for (int k = 0; k < 2; k++) kb[k] = (size_t)(std::find(m.vars.begin(), m.vars.end(), gr[(size_t)k]) - m.vars.begin());
				if (!x.countable || kb[0] == m.vars.size()) continue;
				x.own = Cnt();
				for (uint32_t b = 0; b < x.sol.size(); b++) {
					bool fit = true;
					for (int k = 0; k < 2 && fit; k++) fit = (int)((b >> kb[k]) & 1u) == bitsOf(pick, k);
					if (!fit) x.sol[b] = Cnt();
					addCnt(x.own, x.sol[b]);
				}
			}
		}
		}
		constraining.erase(std::remove_if(constraining.begin(), constraining.end(), [&](int id) { return me[(size_t)id].own.all.isZero(); }), constraining.end());
	}
	JointOut J;
	if (!constraining.empty()) J = joint(o, me, constraining);
	for (const auto& kv : forced) J.varOptions[kv.first] = kv.second;
	// (2f, 2f′) o măsură cu cerneală neexplicată: soluțiile ei luate singură (verdictul ei, ori cel pe care elementele
	// neexplicate îl împiedică) — ea nu fixează variabilele altor măsuri, iar ele nu o „rezolvă” pe ea
	// (Valul 1) la fel o măsură cu o ipoteză de ritm (steag-ambiguu, punct-ambiguu): ipoteza e locală evenimentului ei, iar
	// dacă ecuația o respinge, cerneala ei redevine neexplicată — măsura nu trebuie să fi fixat variabilele altor măsuri
	for (const auto& m : o.measures) if (me[m.id].countable && Tof(m) && (m.anyUnexplained() || hypM(o, m)) && !me[m.id].own.all.isZero()) joint(o, me, {m.id});
	// (M3) variabilele de apartenență pe care soluțiile comune le pun DOAR pe portativul B: durata reală a evenimentului o
	// scrie atunci măsura lui B (unde e oaspete), nu cea a lui A
	std::set<int> away;
	for (const auto& kv : J.varOptions) if (o.vars[(size_t)kv.first].kind == "portativ-ambiguu" && kv.second == std::set<int>{1}) away.insert(kv.first);

	// 5. verdictele pe ecuație
	std::map<int, std::set<int>> simVals; // (voci) variabilele măsurilor explicate prin simultaneitate → valorile lor
	for (auto& m : o.measures) {
		ME& x = me[m.id];
		if (!x.countable || !Tof(m)) continue;
		const Rat& mT = *Tof(m);
		if (x.coupled == 2) { m.verdict = "căutare-incompletă"; m.search = "frontiera componentei: peste " + std::to_string(SEARCH_LIMIT) + " tranziții la un pas"; continue; }
		m.hasSolutions = true;
		if (x.own.all.isZero()) { // nicio citire, nicio explicație
			m.verdict = "contradicție"; m.via = "ecuație"; m.solutions = BigNat(0);
			if (m.hasTotal) {
				const int c = cmp(m.total, mT);
				m.gapKind = c < 0 ? "lipsă" : "exces"; m.gap = c < 0 ? mT - m.total : m.total - mT;
			}
			// D-L5: un exces cu tije în ambele sensuri poate veni dintr-o scriere pe mai multe voci (în afara v1). Un deficit
			// nu: fiecare voce e o submulțime a evenimentelor, deci suma ei ≤ Σ < T.
			bool excess = !m.totals.empty();
			for (const Rat& t : m.totals) excess = excess && t > mT;
			bool up = false, down = false;
			for (int id : m.events) { up = up || o.events[id].dir == 1; down = down || o.events[id].dir == 2; }
			bool byVar = false;
			std::map<int, std::set<int>> sv;
			if (excess && closedM(m) && simultaneous(in0, o, m, mT, J.varOptions, byVar, sv)) { for (const auto& kv : sv) simVals[kv.first] = kv.second; m.verdict = byVar ? "rezolvat-prin-ecuație" : M.source == "cerere" ? "dovedit" : "consistent"; m.gapKind.clear(); m.solutions = BigNat(1); continue; }
			if (excess && up && down) m.signals.push_back(jobj({{"kind", jstr("posibil-polifonie")}, {"note", jstr("exces cu tije în ambele sensuri: o scriere pe mai multe voci (în afara modelului monofonic v1) l-ar putea explica")}}));
			continue;
		}
		m.via = "ecuație";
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
				solveUnique(o, x, m, mT, total, away);
				const bool single = m.readings.isOne() && !m.inkContradiction;
				if (!closedM(m) && total < mT) { m.verdict = "parțială"; m.gapKind = "lipsă"; m.gap = mT - total; }
				else if (single) m.verdict = M.source == "cerere" ? "dovedit" : "consistent";
				else m.verdict = "rezolvat-prin-ecuație";
			} else {
				m.verdict = "ambiguu";
				listOptions(o, x, m, mT, away);
			}
		} catch (const Overflow& w) { m.verdict = "depășire-aritmetică"; m.overflow = w.what(); m.detail.clear(); }
		catch (const Incomplete& w) { m.verdict = "căutare-incompletă"; m.search = w.what; m.detail.clear(); }
	}
	// 5a. (Valul 1) cerneala ipotezelor de ritm: rolul ei din valoarea variabilei în soluțiile măsurii (betaSet): toate o
	//     citesc (1) → explicat; niciuna (0) → rolul fără ipoteză (neexplicat / blochează: regulile de mai jos se aplică
	//     exact ca fără ipoteză); ambele → scutit (modelat ca variabilă: măsura nu afirmă o citire unică); nicio soluție
	//     (contradicție, ori fără metru / necitit / căutare incompletă) → rolul fără ipoteză — o contradicție nu se
	//     afirmă peste o cerneală pe care nicio citire propusă nu o explică. Validează DOAR o măsură închisă (Σ = T): într-una
	//     deschisă ecuația e o inegalitate (Σ ≤ T, anacruza) care admite și citiri greșite — acolo ipoteza nu se decide, iar
	//     cerneala ei are rolul fără ipoteză (regulile a2 / b3 se aplică exact ca fără ea). O ipoteză respinsă lasă măsura EXACT ca fără ea:
	//     dacă toate variabilele măsurii sunt ipoteze respinse, citirea de bază e unică și curată, verdictul e cel al citirii
	//     unice (dovedit / consistent), nu „rezolvat-prin-ecuație” — ecuația n-a ales nimic din cerneala citită.
	std::map<int, std::set<int>> hypVals; // variabila-ipoteză → valorile ei în soluțiile măsurii ei
	for (auto& m : o.measures) {
		if (!hypM(o, m)) continue;
		const ME& x = me[m.id];
		const std::string& v = m.verdict;
		const bool solved = Tof(m) && closedM(m) && x.countable && m.hasSolutions && x.coupled != 1 && x.coupled != 2 && !x.own.all.isZero()
			&& (v == "dovedit" || v == "consistent" || v == "rezolvat-prin-ecuație" || v == "ambiguu");
		std::map<int, std::set<int>> vals;
		for (size_t k = 0; k < m.vars.size(); k++) {
			const int var = m.vars[k];
			if (!hypVar(o.vars[(size_t)var])) continue;
			std::set<int>& S = vals[var];
			if (solved) for (uint32_t b : x.betaSet) if (!x.sol[b].all.isZero()) S.insert((int)((b >> k) & 1u));
			if (!solved && simVals.count(var) && (v == "dovedit" || v == "consistent" || v == "rezolvat-prin-ecuație")) S = simVals[var];
			for (int val : S) hypVals[var].insert(val);
		}
		for (auto& u : m.unexplained) {
			if (u.var < 0 || u.role != R_EXEMPT || !vals.count(u.var)) continue;
			const std::set<int>& S = vals[u.var];
			if (S == std::set<int>{1}) u.role = R_EXPLAINED;
			else if (S.size() == 2) continue;
			else {
				u.role = u.baseRole;
				if (u.role == R_BLOCKS) { if (u.baseA2) m.blockA2 = true; else if (u.baseA3) m.blockA3 = true; }
			}
		}
		// (citirea de bază: fiecare variabilă a măsurii e o ipoteză respinsă, iar fără ele fiecare eveniment are o singură citire)
		if (v != "rezolvat-prin-ecuație" || m.inkContradiction) continue;
		bool base = true;
		for (int var : m.vars) base = base && hypVar(o.vars[(size_t)var]) && vals[var] == std::set<int>{0};
		for (size_t i = 0; i < x.P.ev.size() && base; i++) base = x.P.present(i, 0) && x.P.readings(i, 0).size() == 1;
		if (base) m.verdict = M.source == "cerere" ? "dovedit" : "consistent";
	}
	// 5b. (2f) cerneala neexplicată: (a2) un element pe un obiect de ritm al măsurii — (a3, 2f′) ori o punte între două
	//     evenimente — oprește orice afirmație și orice contradicție; (b) o lipsă / un exces (contradicție pe ecuație, nu
	//     prin cuplaj) sau o anacruză (parțială), cu orice element neexplicat în măsură; (2f′) cu un element NEEXPLICAT
	//     (rolul 1; cel scutit e modelat ca variabilă): (b3) o măsură deschisă care afirmă un verdict — bara ei poate fi
	//     chiar cerneala necitită; (b2) o alegere a ecuației (rezolvat-prin-ecuație; ambiguu, L4-HONESTY) — ecuația nu umple
	//     golul unei cerneli pe care nu o citim. (b5, L4-HONESTY) orice afirmație într-o măsură cu o ipoteză de ritm
	//     neevaluată: Stratul 3 a propus o a doua citire a unui eveniment, garda ipotezelor n-a judecat-o — citirile măsurii
	//     nu sunt complete (indicele b4 nu e folosit: regula respinsă în pilotul P-SYM1). (b6, sprint MUSCIMA) orice afirmație
	//     într-o măsură acoperită de un candidat de tijă neexplicat (clasa „candidat-tijă” a Stratului 3: o trăsătură
	//     transversală care schimbă treapta, nescoasă ca alterație / vârf comun): poate fi tija unei note necitite. (b7, sprint
	//     MUSCIMA) orice afirmație într-o măsură acoperită de o masă neexplicată de mărimea unui cap (clasa „cap-posibil” a
	//     Stratului 3: raza înscrisă ≥ 0,2 S, nu colț ori vârf comun): poate fi capul unei note necitite. Verdictul împiedicat
	//     rămâne scris; duratele reale și soluția nu se afirmă.
	// (b8, Blocul A) o alegere a ecuației (rezolvat-prin-ecuație, ambiguu) într-o măsură cu un eveniment a cărui tijă ori
	//     grindă e DEDUSĂ din atașamentele de cerneală (semnalele „tijă-din-punte”, „grindă-din-punte” ale Stratului 3):
	//     deducția poate susține o dovadă directă (Σ = T, fără nicio alegere), dar ecuația nu alege între citiri sprijinite
	//     pe o deducție — două necunoscute (ce n-a citit Stratul 3 și ce a dedus) se pot compensa în sumă (V1 W-07 p3 m4:
	//     punctul de prelungire nevăzut pe linia portativului + vocea a doua; trei „soluții”, niciuna adevărată).
	// O ramură nouă pe aceeași tijă nu schimbă suma duratelor.
	// Ecuația nu îi verifică existența, nici în măsura gazdă.
	std::set<int> branchStems, branchMeasures;
	for (const auto& sg : in0.signals) if (sg.kind == "ramură-acord") for (int sid : sg.stems) branchStems.insert(sid);
	for (const auto& e : o.events) if (branchStems.count(e.stem)) {
		if (e.measure >= 0) branchMeasures.insert(e.measure);
		if (e.away >= 0) branchMeasures.insert(e.away);
	}
	std::set<int> deducedM;
	{
		std::set<int> ded;
		for (const auto& sg : in0.signals) if (sg.kind == "tijă-din-punte" || sg.kind == "grindă-din-punte") for (int sid : sg.stems) ded.insert(sid);
		for (const auto& e : o.events) if (ded.count(e.stem)) { if (e.measure >= 0) deducedM.insert(e.measure); if (e.away >= 0) deducedM.insert(e.away); }
	}
	for (auto& m : o.measures) {
		const std::string& v = m.verdict;
		const bool claims = v == "dovedit" || v == "consistent" || v == "rezolvat-prin-ecuație" || v == "ambiguu" || v == "parțială";
		const bool gap = (v == "contradicție" && me[m.id].coupled != 1) || v == "parțială";
		std::string rule;
		if (m.blocking() && (claims || v == "contradicție")) rule = m.blockA2 ? "a2" : "a3";
		else if (m.anyUnexplained() && gap) rule = "b";
		else if (m.anyNeexplicat() && !closedM(m) && claims) rule = "b3";
		else if (m.anyNeexplicat() && (v == "rezolvat-prin-ecuație" || v == "ambiguu")) rule = "b2";
		else if (claims && (hypOff.count(m.id) || (!closedM(m) && [&] { for (int vv : m.vars) if (o.vars[(size_t)vv].kind == "pauză-ipoteză") { const auto f = J.varOptions.find(vv); if (f == J.varOptions.end() || f->second.size() != 1) return true; } return false; }())
			|| (v == "ambiguu" && in0.strict) || (v == "parțială" && in0.strict)
			|| (in0.strict && (M.source != "cerere" || M.tried) && [&] { for (int vv : m.vars) if (o.vars[(size_t)vv].kind == "pauză-ipoteză" && !forced.count(vv)) return true; return false; }()))) rule = "b5"; // (engine2) o pauză-ipoteză nehotărâtă de pagină într-o măsură deschisă: Σ ≤ T nu o decide; (G.strict) producătorul nu admite decât citiri unice: mai multe soluții = nehotărât; o lipsă într-o măsură deschisă e anacruză doar la începutul piesei (altundeva e o citire ratată); sub un metru dedus, durata unei grupe de pauze nu se hotărăște (ar fi a doua deducție pe aceleași date)
		else if (claims && [&] { // (b10 · nota-ipoteză) cerneala propusă ca notă: doar soluția unică a notei (ori a ornamentului), sub metrul dat, într-o măsură închisă; respinsă, rămâne o tijă necitită
			for (int vv : m.vars) {
				const Var& V = o.vars[(size_t)vv];
				if (V.kind != "citire-concurentă") continue;
				const std::string& cls = in0.signals[(size_t)V.signal].alt.cls;
				if (cls != "necitit" && cls != "ornament") continue;
				const auto f = J.varOptions.find(vv);
				if (M.source != "cerere" || !closedM(m) || f == J.varOptions.end() || f->second.size() != 1 || (cls == "necitit" && *f->second.begin() == 1)) return true;
			}
			return false;
		}()) rule = "b10";
		else if (claims && m.anyStemInk()) rule = "b6";
		else if (claims && m.anyHeadInk()) rule = "b7";
		else if (claims && m.anyRhythmInk()) rule = "b9"; // (engine2) un punct ori un steag necitit compensează exact o altă durată
		else if ((v == "rezolvat-prin-ecuație" || v == "ambiguu") && deducedM.count(m.id)) rule = "b8";
		else if ((claims || v == "rezolvat-prin-tuplet-implicit") && branchMeasures.count(m.id)) rule = "ramură-acord";
		if (rule.empty()) continue;
		m.blocked = m.verdict; m.verdict = "incomplet"; m.rule = rule;
		for (int id : m.events) { Event& e = o.events[id]; if (owns(e, false, away)) { e.hasValue = false; e.options.clear(); } }
		for (int id : m.guests) { Event& e = o.events[id]; if (owns(e, true, away)) { e.hasValue = false; e.options.clear(); } }
		m.hasReal = false;
		m.detail.erase(std::remove_if(m.detail.begin(), m.detail.end(), [](const std::pair<std::string, JV>& kv) { return kv.first == "solution" || kv.first == "options" || kv.first == "eliminated"; }), m.detail.end());
	}
	for (auto& v : o.vars) {
		auto it = J.varOptions.find(v.id);
		if (it == J.varOptions.end()) continue;
		v.options.assign(it->second.begin(), it->second.end());
		if (v.options.size() == 1) v.value = v.options[0];
	}
	// (Valul 1) variabilele-ipoteză: opțiunile din soluțiile măsurii lor, doar dacă măsura afirmă ceva după 5b (o măsură
	// „incomplet” nu decide nimic: cerneala ipotezei rămâne cu rolul ei, variabila nehotărâtă)
	for (auto& v : o.vars) {
		if (!hypVar(v)) continue;
		bool asserted = !v.measures.empty();
		for (int m : v.measures) asserted = asserted && o.measures[(size_t)m].verdict != "incomplet";
		const auto it = hypVals.find(v.id);
		if (!asserted || it == hypVals.end() || it->second.empty()) {
			for (int m : v.measures) for (auto& u : o.measures[(size_t)m].unexplained) if (u.var == v.id && u.role == R_EXPLAINED) u.role = R_EXEMPT;
			continue;
		}
		v.options.assign(it->second.begin(), it->second.end());
		if (v.options.size() == 1) v.value = v.options[0];
	}
	// (2f′ H5) felul evenimentelor cu citire concurentă, din valoarea variabilei: 0 → notă; 1 → simbolul alternativ (pauză
	// / nimic); nehotărâtă → nedecis (nicio citire nu se afirmă)
	for (auto& e : o.events) {
		if (e.concurrent < 0) continue;
		const Var& v = o.vars[(size_t)e.concurrent];
		if (v.value == 0) { e.kind = "notă"; e.symbol = -1; }
		else { e.kind = v.value == 1 ? v.alt : "nedecis"; e.symbol = v.signal; }
	}

	// 5c. (sinteza) măsurile pe care citirea directă nu le-a dovedit: solverul pe costurile redesenării
	if (in0.hasSynth && M.source == "cerere") detail::synthesis(in0, o, forced);

	// 6. (M3) coloanele: măsurile aceluiași interval de timp pe portativele unui sistem au totaluri REALE egale. Coloanele
	//    vin din contractul Stratului 3 (cerneală sau aliniere-prin-ordine, proveniența copiată); în plus, regula de cerneală
	//    a Stratului 4 (aceleași două bare comune pe mai multe portative) pentru perechile pe care nicio coloană a
	//    contractului nu le cuprinde. Totalurile reale posibile ale unei măsuri: totalul soluției unice; T pentru o măsură
	//    închisă „ambiguu” (fiecare soluție are Σ = T); altfel totalurile nominale posibile (fără metru, contradicție). Scoase
	//    din comparație, explicit: incomplet, necitit, gol, căutare-incompletă, depășire-aritmetică (totalul lor nu e citit),
	//    și măsura care lipsește. Intersecție goală → „diferite” + portative-nealiniate; un singur total comun, nimic scos →
	//    „egale”; o coloană cu un singur portativ → „fără-pereche” (nimic de comparat); altfel „nedecis”. Nu depinde de geometrie; cu metrul cunoscut, măsurile cu soluții au toate Σ = T.
	const auto possible = [&](const Measure& m, std::string& why) -> std::vector<Rat> {
		const std::string& v = m.verdict;
		if (v == "incomplet" || v == "necitit" || v == "gol" || v == "căutare-incompletă" || v == "depășire-aritmetică" || v.empty()) { why = v.empty() ? "fără-verdict" : v; return {}; }
		if (m.hasReal) return {m.real};
		if (v == "ambiguu" && Tof(m) && closedM(m)) return {*Tof(m)};
		if (m.totals.empty()) { why = v; return {}; }
		return m.totals;
	};
	struct Cmp { std::string check; std::vector<std::vector<Rat>> totals; std::vector<std::string> excluded; std::vector<Rat> common; };
	const auto compare = [&](const std::vector<int>& ids) {
		Cmp c;
		std::vector<Rat> inter;
		bool first = true;
		int compared = 0;
		bool allSingle = true;
		for (int id : ids) {
			std::string why;
			std::vector<Rat> P;
			if (id < 0) why = "fără-măsură";
			else P = possible(o.measures[(size_t)id], why);
			c.totals.push_back(P);
			c.excluded.push_back(P.empty() ? why : "");
			if (P.empty()) continue;
			compared++;
			allSingle = allSingle && P.size() == 1;
			if (first) { inter = P; first = false; continue; }
			std::vector<Rat> keep;
			for (const Rat& t : inter) if (std::find(P.begin(), P.end(), t) != P.end()) keep.push_back(t);
			inter = keep;
		}
		std::sort(inter.begin(), inter.end());
		c.common = compared ? inter : std::vector<Rat>{};
		bool anyExcluded = false;
		for (const auto& e : c.excluded) anyExcluded = anyExcluded || !e.empty();
		if (ids.size() < 2) c.check = "fără-pereche"; // (un singur portativ: nimic de comparat)
		else if (compared >= 2 && inter.empty()) c.check = "diferite";
		else if (compared >= 2 && !anyExcluded && allSingle) c.check = "egale";
		else c.check = "nedecis";
		return c;
	};
	const auto totalsJV = [](const std::vector<std::vector<Rat>>& T) { std::vector<JV> a; for (const auto& t : T) a.push_back(t.empty() ? jnull() : jrats(t)); return jarr(a); };
	const auto measuresJV = [](const std::vector<int>& ids) { std::vector<JV> a; for (int id : ids) a.push_back(id < 0 ? jnull() : jnum(id)); return jarr(a); };
	for (auto& col : o.columns) {
		const Cmp c = compare(col.measures);
		col.check = c.check; col.totals = c.totals; col.excluded = c.excluded; col.common = c.common;
		if (c.check != "diferite") continue;
		const char* al = col.ink ? "cerneală" : "aliniere-prin-ordine";
		for (size_t k = 0; k < col.measures.size(); k++) {
			if (col.measures[k] < 0 || !c.excluded[k].empty()) continue;
			o.measures[(size_t)col.measures[k]].signals.push_back(jobj({{"kind", jstr("portative-nealiniate")}, {"column", jnum(col.id)}, {"alignment", jstr(al)},
				{"proof", jarr({jstr(col.proofL ? "cerneală" : "aliniere-prin-ordine"), jstr(col.proofR ? "cerneală" : "aliniere-prin-ordine")})},
				{"measures", measuresJV(col.measures)}, {"totals", totalsJV(c.totals)},
				{"note", jstr(col.ink ? "coloană dovedită prin cerneală (aceleași bare comune): totalurile reale ale portativelor nu pot fi egale"
					: "coloană aliniată prin ORDINE (nu prin cerneală): totalurile reale ale portativelor nu pot fi egale — fie măsurile nu sunt aliniate, fie conținutul lor e citit greșit")}}));
		}
	}
	std::map<std::pair<int, int>, std::vector<int>> cols;
	for (const auto& m : o.measures) if (closedM(m)) cols[{m.barL, m.barR}].push_back(m.id);
	for (const auto& kv : cols) {
		const auto& ids = kv.second;
		std::set<int> staves, inCol;
		for (int id : ids) { staves.insert(o.measures[(size_t)id].staff); inCol.insert(o.measures[(size_t)id].column); }
		if (staves.size() < 2 || (inCol.size() == 1 && *inCol.begin() >= 0)) continue; // (toate într-o coloană a contractului: verificate mai sus)
		const Cmp c = compare(ids);
		if (c.check != "diferite") continue;
		for (size_t k = 0; k < ids.size(); k++) {
			if (!c.excluded[k].empty()) continue;
			o.measures[(size_t)ids[k]].signals.push_back(jobj({{"kind", jstr("portative-nealiniate")}, {"column", jnull()}, {"alignment", jstr("cerneală")}, {"measures", jints(ids)}, {"totals", totalsJV(c.totals)}, {"note", jstr("aceleași bare comune, totaluri diferite pe portative")}}));
		}
	}
	return o;
}

// (sinteza) metrul nescris: solverul încearcă pe rând fiecare măsură standard T peste toată pagina. O măsură pe care un singur
// T o redesenează curat e martor pentru el; un șir de cel puțin trei martori consecutivi ai aceluiași T, neîntrerupt de o măsură
// pe care doar alte metre o închid, e un segment cu metrul T, iar citirile lui T dintre prima și ultima lui măsură se afirmă
Out run(const In& in, const Meter& meter) {
	Out o = runWith(in, meter);
	if (meter.known || o.meter.known || !in.hasSynth || o.measures.empty()) return o;
	const auto claimed = [](const Measure& m) { return m.verdict == "dovedit" || m.verdict == "rezolvat-prin-ecuație"; };
	std::vector<Out> alt;
	std::vector<std::vector<size_t>> by(o.measures.size());
	for (const auto& nd : std::vector<std::pair<int, int>>{{3, 8}, {2, 4}, {3, 4}, {4, 4}, {9, 8}, {5, 4}, {3, 2}}) {
		Meter M;
		M.known = true; M.num = nd.first; M.den = nd.second; M.T = Rat::of(4 * nd.first, nd.second); M.source = "cerere"; M.tried = true;
		alt.push_back(runWith(in, M));
		for (size_t k = 0; k < o.measures.size(); k++) if (o.measures[k].barR >= 0 && claimed(alt.back().measures[k])) by[k].push_back(alt.size() - 1);
	}
	std::vector<size_t> ord(o.measures.size());
	for (size_t k = 0; k < ord.size(); k++) ord[k] = k;
	std::sort(ord.begin(), ord.end(), [&](size_t a, size_t b) { const Measure &x = o.measures[a], &y = o.measures[b]; return x.staff != y.staff ? x.staff < y.staff : x.index < y.index; });
	for (size_t i = 0; i < ord.size();) {
		// (șirul începe la primul martor care admite T, chiar dacă nu numai pe el)
		size_t u = i;
		while (u < ord.size() && by[ord[u]].size() != 1) u++;
		if (u == ord.size()) break;
		const size_t q = by[ord[u]][0];
		const auto fits = [&](size_t k) { const auto& b = by[ord[k]]; return std::find(b.begin(), b.end(), q) != b.end(); };
		size_t f = u;
		for (size_t k = u; k-- > i && (by[ord[k]].empty() || fits(k));) if (fits(k)) f = k;
		i = f;
		size_t last = u, n = 1, j = u + 1;
		for (; j < ord.size() && (by[ord[j]].empty() || fits(j)); j++) if (fits(j)) { last = j; n += by[ord[j]].size() == 1; }
		if (n >= 3) {
			Meter& W = o.meter;
			for (size_t k = i; k <= last; k++) {
				const size_t id = ord[k];
				Measure& m = o.measures[id];
				if (W.segments.empty() || W.segments.back().staff != m.staff || k == i) { MeterSegment g; g.staff = m.staff; g.T = alt[q].meter.T; W.segments.push_back(g); }
				MeterSegment& g = W.segments.back();
				g.measures.push_back(m.id);
				if (by[id].size() == 1) { g.anchors.push_back(m.id); g.witnesses.push_back(m.id); W.witnesses.push_back(m.id); }
				const bool take = std::find(by[id].begin(), by[id].end(), q) != by[id].end() && m.verdict != "consistent";
				if (take) {
					Measure t = alt[q].measures[id];
					if (t.verdict == "dovedit") t.verdict = "consistent";
					std::map<int, int> now; // (notele candidate devin evenimente noi)
					for (int& e : t.events) {
						Event x = alt[q].events[(size_t)e];
						if (x.stem >= 0 && std::none_of(in.stems.begin(), in.stems.end(), [&](const IStem& s) { return s.id == x.stem; })) { now[e] = x.id = (int)o.events.size(); o.events.push_back(x); e = x.id; }
						else o.events[(size_t)e] = x;
					}
					std::function<void(JV&)> fix = [&](JV& v) { for (auto& c : v.a) fix(c); for (auto& kv : v.o) { if (kv.first == "event" && kv.second.kind == JV::Num && now.count((int)kv.second.n)) kv.second = jnum(now[(int)kv.second.n]); else fix(kv.second); } };
					for (auto& kv : t.detail) fix(kv.second);
					m = t;
				}
				m.segment = (int)W.segments.size() - 1;
			}
			W.source = "consistență"; W.reason = "metru-pe-segmente";
		}
		i = n >= 3 ? j : u + 1;
	}
	std::sort(o.meter.witnesses.begin(), o.meter.witnesses.end());
	o.meter.witnesses.erase(std::unique(o.meter.witnesses.begin(), o.meter.witnesses.end()), o.meter.witnesses.end());
	return o;
}

} // namespace brain
