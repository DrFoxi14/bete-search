/* IDSR · Stratul 4 · solverul generativ pe măsură: M* = argmin cost(I, R(M)), peste citirile valide M (Σ(M) = T).
   Producătorul (engine2) redesenează fiecare obiect al măsurii în toate citirile lui, cu fontul scribului luat de pe
   aceeași pagină, și dă costul fiecăreia pe cerneala originală (G.synth: cerneală neexplicată + cerneală inventată). Aici
   nu se mai decide nimic pe obiect: se caută, în ordinea costului total, combinațiile care umplu exact măsura — o voce, ori
   mai multe voci (acord pe tije separate, două / k voci), cu regulile vocilor din solve.cpp. O măsură e dovedită doar dacă
   prima citire validă e unică și detașată: a doua citire validă, cu alte durate, costă cu cel puțin MARGIN mai mult, iar
   prima cere cel mult LIMIT peste cea mai bună redesenare liberă. Orice cerneală rămasă intră în căutare ca semn de ritm
   de durată necunoscută: dacă o notă necitită ar explica măsura la fel de bine, nu se afirmă nimic. */
#include "brain.hpp"

#include <algorithm>
#include <cmath>
#include <functional>
#include <queue>

namespace brain {

namespace detail {

namespace {

constexpr double LIMIT = 1, MARGIN = 1; // trăsături de pix de lungime S
constexpr size_t POPS = 60000, CHECKS = 600;

struct Opt { double c = 0; Rat d; int dir = 0; };                                   // d = 0: obiectul nu e un semn de ritm
struct Obj { int ev = -1; bool note = false; double u = 0, pos = 2, raw = 0; std::vector<Opt> o; }; // ev = −1: cerneală necitită

struct Best { bool found = false, incomplete = false; double c1 = 0, c2 = 0; std::vector<Opt> pick; std::string how; };

} // namespace

void synthesis(const In& in, Out& o, const std::map<int, std::set<int>>& restValues) {
	std::map<int, const IHead*> hd;
	for (const auto& h : in.heads) hd[h.id] = &h;
	std::map<int, int> col;
	for (size_t i = 0; i < in.signals.size(); i++) if (in.signals[i].kind == "aliniate") for (int s : in.signals[i].stems) col[s] = (int)i;
	const Rat T = o.meter.T;
	const Rat restD[4] = {Rat::of(1, 4), Rat::of(1, 2), Rat(1), Rat(2)};
	std::map<int, int> rest; // grupa de pauze (prima ei variabilă) → indicele duratei hotărâte
	for (const auto& e : o.events) if (e.kind == "pauză" && e.vars.size() == 2) {
		const auto a = restValues.find(e.vars[0]), b = restValues.find(e.vars[1]);
		if (a != restValues.end() && b != restValues.end() && a->second.size() == 1 && b->second.size() == 1) rest[e.vars[0]] = *a->second.begin() + 2 * *b->second.begin();
	}

	// obiectele unei măsuri, cu citirile lor; costurile relative la cea mai ieftină citire a obiectului
	const auto objects = [&](const Measure& m, std::vector<Obj>& O) {
		for (int id : m.events) {
			const Event& e = o.events[(size_t)id];
			Obj b; b.ev = id; b.u = e.u; b.note = e.kind != "pauză" && e.stem >= 0; b.pos = e.hasPos ? e.pos : 2;
			if (b.note) {
				const auto r = in.synth.r.find(e.stem);
				if (r == in.synth.r.end() || e.heads.empty() || e.member >= 0 || !(e.factor == Rat(1)) || e.fill.empty()) return false;
				const auto dt = in.synth.dot.at(e.stem);
				for (int hollow = 0; hollow < 2; hollow++) { // (un acord citit și gol, și plin: ambele citiri intră în căutare)
					if (e.fill == (hollow ? "plin" : "gol")) continue;
					for (const IFit& f : r->second) for (int d = 0; d < 2; d++) {
						if (hollow && f.k > 0) continue;
						const Rat v = (hollow ? Rat(2) : Rat::of(1, (int64_t)1 << f.k)) * (d ? Rat::of(3, 2) : Rat(1));
						b.o.push_back({f.c + (d ? dt.second : dt.first), v, f.dir});
					}
				}
				b.o.push_back({in.synth.none.at(e.stem) + (e.fill == "gol" ? 1.5 : 0), Rat(0), 0}); // (inelul e o formă închisă: greu de luat drept altceva)
			} else if (e.kind == "pauză" && e.vars.size() == 2) {
				const auto r = rest.find(e.vars[0]);
				if (r != rest.end()) b.o = {{0, restD[r->second], 0}, {2, Rat(0), 0}};
				else { b.o = {{0, Rat(0), 0}}; for (const Rat& d : restD) b.o.push_back({0.5, d, 0}); }
			} else if (e.readable && e.single) b.o = {{0, e.dur, e.dir}};
			else return false;
			O.push_back(b);
		}
		for (const auto& u : m.unexplained) {
			const auto c = in.synth.ink.find({u.source, u.id});
			if (c == in.synth.ink.end()) continue;
			Obj b; b.o = {{0, Rat(0), 0}};
			for (const Rat& d : {Rat(3), Rat(2), Rat::of(3, 2), Rat(1), Rat::of(3, 4), Rat::of(1, 2), Rat::of(1, 4)}) b.o.push_back({c->second, d, 0});
			O.push_back(b);
		}
		for (Obj& b : O) {
			std::stable_sort(b.o.begin(), b.o.end(), [](const Opt& x, const Opt& y) { return x.c < y.c; });
			const double c0 = b.raw = b.o[0].c;
			std::vector<Opt> k; // (aceeași durată și același sens: doar cea mai ieftină)
			for (Opt x : b.o) { x.c -= c0; bool dup = false; for (const Opt& y : k) dup = dup || (y.d == x.d && y.dir == x.dir); if (!dup && x.c <= LIMIT + MARGIN) k.push_back(x); }
			b.o = k;
		}
		return O.size() <= 24;
	};

	const auto search = [&](const Measure& m, const std::vector<Obj>& O) {
		Best B;
		const size_t n = O.size();
		size_t checks = 0;
		In local; // (verificarea vocilor vede doar capetele și coloanele măsurii)
		{
			std::set<int> hs, ss;
			for (const Obj& b : O) if (b.note) { const Event& e = o.events[(size_t)b.ev]; hs.insert(e.heads.begin(), e.heads.end()); ss.insert(e.stem); }
			for (const auto& h : in.heads) if (hs.count(h.id)) local.heads.push_back(h);
			for (const auto& g : in.signals) if (g.kind == "aliniate" && std::any_of(g.stems.begin(), g.stems.end(), [&](int s) { return ss.count(s) > 0; })) local.signals.push_back(g);
		}
		// o citire e validă: o voce (nicio pereche de note din aceeași coloană) cu suma T, ori mai multe voci
		const auto valid = [&](const std::vector<uint8_t>& ix, std::string& how) {
			Rat sum(0);
			std::map<int, int> used;
			bool stacked = false, notes = false;
			for (size_t i = 0; i < n; i++) {
				const Opt& x = O[i].o[ix[i]];
				if (x.d == Rat(0)) continue;
				sum = sum + x.d;
				if (!O[i].note) continue;
				notes = true;
				const auto c = col.find(o.events[(size_t)O[i].ev].stem);
				if (c != col.end()) stacked = stacked || used[c->second]++ > 0;
			}
			if (!notes || sum < T) return false;
			if (sum == T) { how = "o voce"; return !stacked; }
			// (refuz ieftin: fără pauze și fără note aliniate, fiecare sens umple una ori două voci întregi)
			if (!stacked) {
				Rat side[3];
				bool rests = false;
				for (size_t i = 0; i < n; i++) { const Opt& x = O[i].o[ix[i]]; if (x.d == Rat(0)) continue; if (O[i].note) side[x.dir] = side[x.dir] + x.d; else rests = true; }
				for (int k = 1; k <= 2; k++) if (side[k] > T + T || (!rests && !(side[k] == Rat(0) || side[k] == T || side[k] == T + T))) return false;
			}
			if (++checks > CHECKS) { B.incomplete = true; return false; }
			Out t; Measure q;
			for (size_t i = 0; i < n; i++) {
				const Opt& x = O[i].o[ix[i]];
				if (x.d == Rat(0)) continue;
				Event e;
				if (O[i].ev >= 0) e = o.events[(size_t)O[i].ev];
				else { e.kind = "pauză"; e.hasPos = true; e.pos = 2; e.u = m.events.empty() ? 0 : o.events[(size_t)m.events.front()].u; }
				e.id = (int)t.events.size(); e.kind = O[i].note ? "notă" : "pauză"; e.concurrent = -1; e.vars.clear(); e.readable = e.single = true; e.dur = x.d;
				if (O[i].note) e.dir = x.dir;
				q.events.push_back(e.id); t.events.push_back(e);
			}
			how = "voci";
			return voicesFill(local, t, q, T);
		};
		struct Node { double c; std::vector<uint8_t> ix; size_t last; };
		const auto later = [](const Node& a, const Node& b) { return a.c > b.c || (a.c == b.c && a.ix > b.ix); };
		std::priority_queue<Node, std::vector<Node>, decltype(later)> Q(later);
		Q.push({0, std::vector<uint8_t>(n, 0), 0});
		size_t pops = 0;
		std::vector<uint8_t> first;
		while (!Q.empty() && !B.incomplete) {
			const Node x = Q.top(); Q.pop();
			if (x.c > (B.found ? B.c1 + MARGIN : LIMIT)) { if (B.found) B.c2 = x.c; break; }
			if (++pops > POPS) { B.incomplete = true; break; }
			std::string how;
			if (valid(x.ix, how)) {
				bool same = B.found;
				for (size_t i = 0; i < n && same; i++) same = O[i].o[x.ix[i]].d == O[i].o[first[i]].d;
				if (!B.found) { B.found = true; B.c1 = x.c; B.c2 = 1e9; B.how = how; first = x.ix; for (size_t i = 0; i < n; i++) B.pick.push_back(O[i].o[x.ix[i]]); }
				else if (!same) { B.c2 = x.c; break; }
			}
			// urmașii: o singură poziție avansează, de la ultima avansată încolo (fiecare combinație apare o singură dată)
			for (size_t i = x.last; i < n; i++) if ((size_t)x.ix[i] + 1 < O[i].o.size()) {
				Node y = x; y.ix[i]++; y.last = i; y.c += O[i].o[y.ix[i]].c - O[i].o[x.ix[i]].c;
				if (y.c <= LIMIT + MARGIN) Q.push(std::move(y));
			}
		}
		return B;
	};

	// (prima măsură a unui portativ de după primul nu are bară la stânga: începutul rândului o închide)
	const auto open = [&](const Measure& m) { return (m.barL >= 0 || (m.staff > 0 && m.index == 0)) && m.barR >= 0 && m.guests.empty() && !m.events.empty() && m.verdict != "dovedit" && m.verdict != "consistent" && m.verdict != "rezolvat-prin-ecuație"; };
	for (auto& m : o.measures) {
		if (!open(m)) continue;
		std::vector<Obj> O;
		if (!objects(m, O)) continue;
		Best B;
		try { B = search(m, O); } catch (const Overflow&) { continue; }
		// rezidual curat: citirea câștigătoare nu conține un semn necitit, iar o masă neexplicată cât un cap ține măsura (garda b7)
		bool ink = false;
		for (size_t i = 0; i < B.pick.size(); i++) {
			if (B.pick[i].d == Rat(0)) continue;
			ink = ink || O[i].ev < 0 || (!O[i].note && o.events[(size_t)O[i].ev].vars.size() == 2 && !rest.count(o.events[(size_t)O[i].ev].vars[0])); // (ori o pauză a cărei grupă n-are durată hotărâtă pe pagină)
		}
		// (vocile dau mai multă libertate decât o singură voce: acolo nu se aruncă nicio notă citită și nu se plătește aproape nimic)
		bool strict = B.how == "voci" && (B.c1 > MARGIN / 4 || B.c2 < B.c1 + 1.3 * MARGIN);
		for (size_t i = 0; i < B.pick.size(); i++) strict = strict || (B.how == "voci" && O[i].note && B.pick[i].d == Rat(0));
		if (!B.found || B.incomplete || strict || ink || m.anyHeadInk() || B.c2 < B.c1 + MARGIN) continue;
		m.verdict = "rezolvat-prin-ecuație"; m.via = "sinteză"; m.blocked.clear(); m.rule.clear(); m.gapKind.clear(); m.unread.clear();
		m.hasSolutions = true; m.solutions = BigNat(1); m.hasReal = true; m.real = T;
		std::vector<JV> ev;
		for (size_t i = 0; i < O.size(); i++) {
			if (O[i].ev < 0) continue;
			Event& e = o.events[(size_t)O[i].ev];
			e.hasValue = true; e.value = B.pick[i].d; e.options.clear();
			if (B.pick[i].d == Rat(0)) e.kind = "nimic"; else if (O[i].note) e.kind = "notă";
			ev.push_back(jobj({{"event", jnum(e.id)}, {"duration", jstr(B.pick[i].d.str())}, {"cost", jnum(std::round(100 * B.pick[i].c) / 100)}}));
		}
		m.detail.clear();
		m.detail.push_back({"solution", jobj({{"total", jstr(T.str())}, {"events", jarr(ev)}, {"vars", jarr({})}})});
		m.signals.push_back(jobj({{"kind", jstr("sinteză")}, {"cost", jnum(std::round(100 * B.c1) / 100)}, {"voices", jstr(B.how)},
			{"note", jstr("citirea validă care redesenează cel mai exact cerneala, unică: orice altă citire care umple măsura costă cu cel puțin o trăsătură de lungime S mai mult")}}));
	}
}

} // namespace detail

} // namespace brain
