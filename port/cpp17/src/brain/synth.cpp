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

namespace brain {

namespace detail {

namespace {

constexpr double LIMIT = 0.75, MARGIN = 1, ALT = 0.5, VOICES = 1.3; // în trăsături de pix de lungime S; ALT: altă citire decât a detecției; VOICES: marja unei citiri pe mai multe voci
constexpr size_t STEPS = 3000000, CHECKS = 600;

struct Opt { double c = 0; Rat d; int dir = 0, l = 0, r = 0; };                     // d = 0: obiectul nu e un semn de ritm; l, r: nivelurile de grindă spre tija din stânga și spre cea din dreapta
struct Obj { int ev = -1, cand = -1; bool note = false, need = false; double u = 0, pos = 2; std::vector<std::pair<int, int>> items; std::vector<Opt> o; }; // ev = −1: cerneală necitită ori (cand ≥ 0) notă candidată; need: „nimic” cere nota candidată din aceeași cerneală

struct Best { bool found = false, incomplete = false; double c1 = 0, c2 = 0; std::vector<Opt> pick; std::string how; };

// citirile unei tije: singură, cu steaguri, ori legată prin grinzi (câte niveluri spre fiecare vecin)
void readings(const IReads& e, int dir, bool left, bool right, std::vector<Opt>& o) {
	for (int d = 0; d < 2; d++) for (int hollow = 0; hollow < 2; hollow++) {
		if (hollow && !e.fill) continue;
		const double c = (d ? e.dot1 : e.dot0) + (hollow ? e.hollow : e.full);
		const Rat dot = d ? Rat::of(3, 2) : Rat(1);
		for (const IFit& f : e.r) if (!hollow || f.k == 0) o.push_back({c + f.c, (hollow ? Rat(2) : Rat::of(1, (int64_t)1 << f.k)) * dot, f.dir, 0, 0});
		if (hollow || e.foot > 1e8 || e.r.empty()) continue;
		for (int l = 0; l <= (left ? 4 : 0); l++) for (int r = l ? 0 : 1; r <= (right ? 4 : 0); r++) o.push_back({c + e.foot + (e.level && std::max(l, r) != e.level ? e.alt : 0), Rat::of(1, (int64_t)1 << std::max(l, r)) * dot, dir, l, r});
	}
}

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

	const auto barU = [&](int id, int staff) { for (const auto& b : in.bars) if (b.id == id) for (const auto& u : b.u) if (u.first == staff) return u.second; return 1e18; };
	const auto inGroup = [&](int stem) {
		const IStem* me = nullptr;
		for (const auto& t : in.stems) if (t.id == stem) me = &t;
		bool left = false, right = false;
		if (me) for (const auto& t : in.stems) if (t.id != stem && t.staff == me->staff && !t.heads.empty())
			for (int b : t.beams) if (std::find(me->beams.begin(), me->beams.end(), b) != me->beams.end()) (t.u < me->u ? left : right) = true;
		return left && right;
	};
	std::map<std::pair<int, int>, const IGap*> gapOf;
	std::set<int> hasL, hasR;
	for (const IGap& g : in.synth.gaps) { gapOf[{g.a, g.b}] = &g; hasR.insert(g.a); hasL.insert(g.b); }
	const auto linked = [&](int stem, bool right) { return (right ? hasR : hasL).count(stem) > 0; };
	const auto shared = [](const Obj& a, const Obj& b) { for (const auto& x : a.items) if (std::find(b.items.begin(), b.items.end(), x) != b.items.end()) return true; return false; };

	// obiectele unei măsuri, cu citirile lor; costurile relative la cea mai ieftină citire a obiectului
	const auto objects = [&](const Measure& m, std::vector<Obj>& O) {
		for (int id : m.events) {
			const Event& e = o.events[(size_t)id];
			Obj b; b.ev = id; b.u = e.u; b.note = e.kind != "pauză" && e.stem >= 0; b.pos = e.hasPos ? e.pos : 2;
			if (b.note) {
				const auto r = in.synth.stems.find(e.stem);
				if (r == in.synth.stems.end() || e.heads.empty() || e.member >= 0 || !(e.factor == Rat(1)) || e.fill.empty()) return false;
				IReads q = r->second;
				(e.fill == "gol" ? q.full : q.hollow) += ALT; // (umplerea se redesenează și ea; citirea detecției are mărturia ei)
				if (!q.fill) { q.full = 0; if (e.fill == "gol") { q.hollow = 0; q.fill = true; q.full = 1e9; q.foot = 1e9; } }
				readings(q, e.dir, linked(e.stem, false), linked(e.stem, true), b.o);
				// (o notă legată prin grinzi și de vecina din stânga, și de cea din dreapta e în mijlocul unui grup: nu se aruncă)
				if (!inGroup(e.stem)) b.o.push_back({r->second.none + (e.fill == "plin" ? 0 : 1.5), Rat(0)}); // (inelul e o formă închisă: greu de luat drept altceva)
			} else if (e.kind == "pauză" && e.vars.size() == 2) {
				const auto r = rest.find(e.vars[0]);
				if (e.symbol >= 0) for (int q : in.signals[(size_t)e.symbol].items) b.items.push_back({in.unexplained[(size_t)q].source, in.unexplained[(size_t)q].id});
				if (r != rest.end()) b.o = {{0, restD[r->second], 0}, {2, Rat(0)}};
				else { // (o formă nehotărâtă din afara portativului e mai degrabă o literă, un ornament: ca orice cerneală nerecunoscută)
					b.o = {{0, Rat(0)}};
					for (const Rat& d : restD) b.o.push_back({b.pos >= 0 && b.pos <= 4 ? ALT : ALT + 1, d});
				}
			} else if (e.kind != "pauză" && e.stem < 0) b.o = {{0, e.readable && e.single ? e.dur : Rat(4), e.dir}, {!e.heads.empty() && hd.count(e.heads[0]) && hd.at(e.heads[0])->sure ? LIMIT + VOICES + 1 : 0, Rat(0)}}; // (capul fără tijă: nota întreagă, ori bucla altui semn — bemol, cifră)
			else if (e.readable && e.single) b.o = {{0, e.dur, e.dir}};
			else return false;
			O.push_back(b);
		}
		for (const auto& u : m.unexplained) {
			const auto c = in.synth.ink.find({u.source, u.id});
			if (c == in.synth.ink.end()) continue;
			if (c->second < 0) return false; // (cerneală care e sigur un semn de ritm necitit)
			Obj b; b.o = {{0, Rat(0)}}; b.items = {{u.source, u.id}};
			for (const Rat& d : {Rat(3), Rat(2), Rat::of(3, 2), Rat(1), Rat::of(3, 4), Rat::of(1, 2), Rat::of(1, 4)}) b.o.push_back({c->second, d});
			O.push_back(b);
		}
		// notele candidate din intervalul măsurii; un semn citit altfel pe cerneala lor există doar fără ele
		for (size_t q = 0; q < in.synth.cand.size(); q++) {
			const ICand& c = in.synth.cand[q];
			if (c.stem.staff != m.staff || (m.barL >= 0 && c.stem.u <= barU(m.barL, m.staff)) || c.stem.u >= barU(m.barR, m.staff)) continue;
			Obj b; b.cand = (int)q; b.note = true; b.u = c.stem.u; b.pos = c.head.pos; b.items = c.items;
			double none = c.e.none;
			for (Obj& x : O) if (x.ev >= 0 && !x.note && shared(x, b)) for (Opt& z : x.o) if (z.d == Rat(0) && z.c > 0) { z.c = 0; x.need = true; none -= 2.5; }
			readings(c.e, c.e.r[0].dir, linked(c.stem.id, false), linked(c.stem.id, true), b.o);
			b.o.push_back({std::max(0.0, none), Rat(0)});
			O.push_back(b);
		}
		for (Obj& b : O) { // (aceeași durată, același sens și aceleași grinzi: doar cea mai ieftină)
			std::stable_sort(b.o.begin(), b.o.end(), [](const Opt& x, const Opt& y) { return x.c < y.c; });
			std::vector<Opt> k;
			for (const Opt& x : b.o) if (x.c < 1e8 && std::none_of(k.begin(), k.end(), [&](const Opt& y) { return y.d == x.d && y.dir == x.dir && y.l == x.l && y.r == x.r; })) k.push_back(x);
			b.o = k;
		}
		return O.size() <= 24;
	};

	const auto stemId = [&](const Obj& b) { return b.cand >= 0 ? in.synth.cand[(size_t)b.cand].stem.id : b.ev >= 0 ? o.events[(size_t)b.ev].stem : -1; };

	const auto search = [&](const Measure& m, const std::vector<Obj>& O) {
		Best B;
		const size_t n = O.size();
		size_t checks = 0;
		In local; // (verificarea vocilor vede doar capetele și coloanele măsurii)
		{
			std::set<int> hs, ss;
			for (const Obj& b : O) if (b.cand >= 0) local.heads.push_back(in.synth.cand[(size_t)b.cand].head); else if (b.note) { const Event& e = o.events[(size_t)b.ev]; hs.insert(e.heads.begin(), e.heads.end()); ss.insert(e.stem); }
			for (const auto& h : in.heads) if (hs.count(h.id)) local.heads.push_back(h);
			for (const auto& t : in.stems) if (ss.count(t.id)) local.stems.push_back(t);
			for (const auto& g : in.signals) if ((g.kind == "aliniate" || g.kind == "fără-ordine") && std::any_of(g.stems.begin(), g.stems.end(), [&](int s) { return ss.count(s) > 0; })) local.signals.push_back(g);
		}
		// o citire e validă: o voce (nicio pereche de note din aceeași coloană) cu suma T, ori mai multe voci
		const auto valid = [&](const std::vector<uint8_t>& ix, std::string& how) {
			for (size_t i = 0; i < n; i++) { // (cerneala unei note candidate nu e și alt semn; nota ei nu stă în coloana alteia)
				const bool on = !(O[i].o[ix[i]].d == Rat(0));
				bool held = !O[i].need || on;
				if (O[i].cand < 0 && held) continue;
				static const std::vector<int> NONE;
				const std::vector<int>& near = O[i].cand >= 0 ? in.synth.cand[(size_t)O[i].cand].near : NONE;
				for (size_t j = 0; j < n; j++) {
					if (j == i || O[j].o[ix[j]].d == Rat(0)) continue;
					if (!on) held = held || (O[j].cand >= 0 && shared(O[i], O[j]));
					else if ((O[j].cand < 0 && shared(O[i], O[j])) || (O[j].note && std::find(near.begin(), near.end(), stemId(O[j])) != near.end())) return false;
				}
				if (!held) return false;
			}
			Rat sum(0);
			std::map<int, int> used;
			bool stacked = false, notes = false;
			for (size_t i = 0; i < n; i++) {
				const Opt& x = O[i].o[ix[i]];
				if (x.d == Rat(0)) continue;
				sum = sum + x.d;
				notes = notes || O[i].note || (O[i].ev >= 0 && o.events[(size_t)O[i].ev].kind != "pauză"); // (și capul gol fără tijă: nota întreagă)
				if (!O[i].note) continue;
				if (O[i].cand >= 0) continue;
				const auto c = col.find(o.events[(size_t)O[i].ev].stem);
				if (c != col.end()) stacked = stacked || used[c->second]++ > 0;
			}
			if (!notes || sum < T) return false;
			if (sum == T) { how = "o voce"; return !stacked; }
			// (nota întreagă care ține toată măsura e o voce a ei: începe odată cu măsura, deci nimic nu stă la stânga ei, iar
			// restul trebuie să umple singur măsura)
			std::vector<uint8_t> held(n, 0);
			{
				int nh = 0;
				Rat rest(0);
				double uh = -1e18;
				for (size_t i = 0; i < n; i++) {
					const Opt& x = O[i].o[ix[i]];
					if (x.d == Rat(0)) continue;
					if (O[i].ev >= 0 && !O[i].note && o.events[(size_t)O[i].ev].kind != "pauză" && x.d == T) { held[i] = 1; nh++; uh = std::max(uh, O[i].u); } else rest = rest + x.d;
				}
				if (nh) {
					for (size_t i = 0; i < n; i++) if (!held[i] && !(O[i].o[ix[i]].d == Rat(0)) && O[i].u < uh - 2) return false;
					how = "voci";
					if (rest == Rat(0) || (rest == T && !stacked)) return true;
					if (rest < T) return false;
				}
			}
			// (refuz ieftin: fără pauze și fără note aliniate, fiecare sens umple una ori două voci întregi)
			if (!stacked) {
				Rat side[3];
				bool rests = false;
				for (size_t i = 0; i < n; i++) { const Opt& x = O[i].o[ix[i]]; if (x.d == Rat(0) || held[i]) continue; if (O[i].note) side[x.dir] = side[x.dir] + x.d; else rests = true; }
				for (int k = 1; k <= 2; k++) if (side[k] > T + T || (!rests && !(side[k] == Rat(0) || side[k] == T || side[k] == T + T))) return false;
			}
			if (++checks > CHECKS) { B.incomplete = true; return false; }
			Out t; Measure q;
			for (size_t i = 0; i < n; i++) {
				const Opt& x = O[i].o[ix[i]];
				if (x.d == Rat(0) || held[i]) continue;
				Event e;
				if (O[i].ev >= 0) e = o.events[(size_t)O[i].ev];
				else if (O[i].cand >= 0) { const ICand& c = in.synth.cand[(size_t)O[i].cand]; e.stem = c.stem.id; e.heads = c.stem.heads; e.u = c.stem.u; }
				else { e.kind = "pauză"; e.hasPos = true; e.pos = 2; e.u = m.events.empty() ? 0 : o.events[(size_t)m.events.front()].u; }
				e.id = (int)t.events.size(); e.kind = O[i].note ? "notă" : "pauză"; e.concurrent = -1; e.vars.clear(); e.readable = e.single = true; e.dur = x.d;
				if (O[i].note) e.dir = x.dir;
				q.events.push_back(e.id); t.events.push_back(e);
			}
			how = "voci";
			return voicesFill(local, t, q, T);
		};
		// energia unei citiri întregi: Σ energiile obiectelor + Σ energiile dintre notele vecine; se enumeră, cu tăiere după
		// marginea de jos, toate citirile la cel mult LIMIT + VOICES peste cea mai ieftină, apoi se validează în ordine
		struct Pair { size_t a; const IGap* g; double base; };
		std::vector<std::vector<Pair>> to(n);
		for (size_t b = 0; b < n; b++) for (size_t a = 0; a < n; a++) if (O[a].note && O[b].note) {
			const auto g = gapOf.find({stemId(O[a]), stemId(O[b])});
			if (g != gapOf.end()) to[std::max(a, b)].push_back({std::min(a, b), g->second, *std::min_element(g->second->e, g->second->e + 25)});
		}
		std::vector<double> rest(n + 1, 0);
		for (size_t i = n; i-- > 0;) rest[i] = rest[i + 1] + O[i].o[0].c;
		std::vector<uint8_t> cur(n, 0);
		std::vector<std::pair<double, std::vector<uint8_t>>> all;
		std::map<std::vector<uint8_t>, size_t> seen;
		double low = 1e9;
		size_t steps = 0;
		bool collect = false;
		const auto on = [&](size_t i) { return !(O[i].o[cur[i]].d == Rat(0)); };
		// (vecinul: între cele două nu mai stă altă notă activă a aceluiași șir)
		const auto apart = [&](size_t a, size_t b) { for (size_t c = std::min(a, b) + 1; c < std::max(a, b); c++) if (O[c].note && on(c) && (gapOf.count({stemId(O[a]), stemId(O[c])}) || gapOf.count({stemId(O[c]), stemId(O[a])})) && (gapOf.count({stemId(O[c]), stemId(O[b])}) || gapOf.count({stemId(O[b]), stemId(O[c])}))) return true; return false; };
		std::function<void(size_t, double)> walk = [&](size_t i, double c) {
			if (B.incomplete || c + rest[i] > (collect ? low + LIMIT + VOICES : low - 1e-9)) return;
			if (++steps > STEPS) { B.incomplete = true; return; }
			if (i == n) {
				for (size_t b = 0; b < n; b++) if (O[b].note && (O[b].o[cur[b]].l || O[b].o[cur[b]].r)) { // (fiecare grindă ajunge la o vecină)
					bool l = !O[b].o[cur[b]].l, r = !O[b].o[cur[b]].r;
					for (size_t q = 0; q < n; q++) for (const Pair& p : to[q]) { if (!on(p.a) || !on(q) || apart(p.a, q)) continue; l = l || p.g->b == stemId(O[b]); r = r || p.g->a == stemId(O[b]); }
					if (!l || !r) return;
				}
				if (!collect) { low = c; return; }
				// (aceleași durate și sensuri, prin alte grinzi: o singură citire, cu cea mai mică energie)
				std::vector<uint8_t> key;
				for (size_t b = 0; b < n; b++) { uint8_t k = 0; while (!(O[b].o[k].d == O[b].o[cur[b]].d && O[b].o[k].dir == O[b].o[cur[b]].dir)) k++; key.push_back(k); }
				const auto g = seen.emplace(key, all.size());
				if (g.second) all.push_back({c, cur}); else if (c < all[g.first->second].first) all[g.first->second] = {c, cur};
				return;
			}
			for (size_t k = 0; k < O[i].o.size(); k++) {
				cur[i] = (uint8_t)k;
				const Opt& x = O[i].o[k];
				double z = c + x.c;
				if (z + rest[i + 1] > (collect ? low + LIMIT + VOICES : low)) break;
				if (O[i].note && !(x.d == Rat(0))) for (const Pair& p : to[i]) if (on(p.a) && !apart(p.a, i)) {
					const bool fwd = p.g->b == stemId(O[i]); // (tija din stânga e obiectul de dinainte)
					const Opt& y = O[p.a].o[cur[p.a]];
					z += p.g->e[fwd ? 5 * y.r + x.l : 5 * x.r + y.l] - p.base;
				}
				walk(i + 1, z);
			}
			cur[i] = 0;
		};
		walk(0, 0);
		if (low > 1e8) B.incomplete = true;
		collect = true; steps = 0;
		if (!B.incomplete) walk(0, 0);
		std::sort(all.begin(), all.end());
		std::vector<uint8_t> first;
		for (const auto& x : all) {
			const double c = x.first - low;
			if (B.incomplete || c > (B.found ? B.c1 + (B.how == "voci" ? VOICES : MARGIN) : LIMIT)) break;
			bool same = B.found;
			for (size_t i = 0; i < n && same; i++) same = O[i].o[x.second[i]].d == O[i].o[first[i]].d;
			std::string how;
			if (same || !valid(x.second, how)) continue;
			if (B.found) { B.c2 = c; break; }
			B.found = true; B.c1 = c; B.c2 = 1e9; B.how = how; first = x.second;
			for (size_t i = 0; i < n; i++) { B.pick.push_back(O[i].o[first[i]]); B.pick.back().c -= O[i].o[0].c; }
		}
		return B;
	};

	// (prima măsură a unui portativ nu are bară la stânga: începutul rândului o închide; o anacruză nu umple T)
	const auto open = [&](const Measure& m) { return (m.barL >= 0 || m.index == 0) && m.barR >= 0 && m.guests.empty() && !m.events.empty() && m.verdict != "dovedit" && m.verdict != "consistent" && m.verdict != "rezolvat-prin-ecuație"; };
	// o ecuație: o măsură cu Σ = T, ori două bucăți ale aceleiași măsuri (anacruza și finalul secțiunii) cu Σ₁ + Σ₂ = T
	const auto solve = [&](const std::vector<Measure*>& ms) {
		std::vector<Obj> O;
		std::vector<size_t> part{0};
		for (Measure* m : ms) { if (!objects(*m, O)) return; part.push_back(O.size()); }
		Best B;
		try { B = search(*ms[0], O); } catch (const Overflow&) { return; }
		if (!B.found || B.incomplete) return;
		const bool voices = B.how == "voci";
		if (B.c2 < B.c1 + (voices ? VOICES : MARGIN) || (voices && (B.c1 > MARGIN / 4 || ms.size() > 1))) return;
		for (size_t i = 0; i < O.size(); i++) {
			if (voices && O[i].ev < 0 && O[i].cand < 0) return; // (nici cerneală rămasă)
			const bool none = B.pick[i].d == Rat(0);
			if (none && voices && O[i].note && O[i].cand < 0) return; // (vocile dau mai multă libertate decât o singură voce: acolo nu se aruncă nicio notă citită)
			if (!none && O[i].cand < 0 && (O[i].ev < 0 || (!O[i].note && o.events[(size_t)O[i].ev].vars.size() == 2 && !rest.count(o.events[(size_t)O[i].ev].vars[0])))) return; // (un semn necitit, ori o pauză a cărei grupă n-are durată hotărâtă pe pagină)
		}
		std::vector<Rat> sum(ms.size(), Rat(0));
		for (size_t q = 0; q < ms.size(); q++) {
			for (size_t i = part[q]; i < part[q + 1]; i++) sum[q] = sum[q] + B.pick[i].d;
			if (sum[q] == Rat(0)) return;
			for (size_t i = part[q]; i < part[q + 1]; i++) if (O[i].cand >= 0 && !(B.pick[i].d == Rat(0))) for (UItem& u : ms[q]->unexplained) if (std::find(O[i].items.begin(), O[i].items.end(), std::make_pair(u.source, u.id)) != O[i].items.end()) u.role = R_EXPLAINED;
			if (ms[q]->anyHeadInk()) return; // (rezidual curat: o masă neexplicată cât un cap ține măsura, garda b7)
		}
		for (size_t q = 0; q < ms.size(); q++) {
			Measure& m = *ms[q];
			m.verdict = "rezolvat-prin-ecuație"; m.via = "sinteză"; m.blocked.clear(); m.rule.clear(); m.gapKind.clear(); m.unread.clear();
			m.hasSolutions = true; m.solutions = BigNat(1); m.hasReal = true; m.real = ms.size() > 1 ? sum[q] : T;
			std::vector<JV> ev;
			for (size_t i = part[q]; i < part[q + 1]; i++) {
				if (O[i].cand >= 0 && !(B.pick[i].d == Rat(0))) { // (nota candidată câștigătoare devine eveniment al măsurii)
					const ICand& c = in.synth.cand[(size_t)O[i].cand];
					Event n; n.id = O[i].ev = (int)o.events.size(); n.stem = c.stem.id; n.heads = c.stem.heads; n.staff = m.staff; n.u = c.stem.u; n.measure = m.id; n.fill = "plin"; n.readable = true;
					n.dir = B.pick[i].dir;
					o.events.push_back(n);
					m.events.insert(std::find_if(m.events.begin(), m.events.end(), [&](int id) { return o.events[(size_t)id].u > n.u; }), n.id);
				}
				if (O[i].ev < 0) continue;
				Event& e = o.events[(size_t)O[i].ev];
				e.hasValue = true; e.value = B.pick[i].d; e.options.clear();
				if (B.pick[i].d == Rat(0)) e.kind = "nimic"; else if (O[i].note) e.kind = "notă";
				ev.push_back(jobj({{"event", jnum(e.id)}, {"duration", jstr(B.pick[i].d.str())}, {"cost", jnum(std::round(100 * B.pick[i].c) / 100)}}));
			}
			m.detail.clear();
			m.detail.push_back({"solution", jobj({{"total", jstr(m.real.str())}, {"events", jarr(ev)}, {"vars", jarr({})}})});
			m.signals.push_back(jobj({{"kind", jstr("sinteză")}, {"cost", jnum(std::round(100 * B.c1) / 100)}, {"voices", jstr(B.how)},
				{"note", jstr(ms.size() > 1 ? "anacruza și ultima măsură a secțiunii se completează: împreună țin exact o măsură, iar citirea e unică" : "citirea validă care redesenează cel mai exact cerneala, unică: orice altă citire care umple măsura costă cu cel puțin o trăsătură de lungime S mai mult")}}));
		}
	};
	for (auto& m : o.measures) if (open(m)) solve({&m});
	// secțiunile (pagina cu un portativ pe sistem, în ordinea citirii): între începutul paginii, o bară dublă (granița
	// compusă din contract) și sfârșitul paginii. Prima și ultima măsură a unei secțiuni, amândouă nedovedite și
	// fără citire proprie cu Σ = T, sunt cele două bucăți ale unei măsuri
	if (std::all_of(in.bars.begin(), in.bars.end(), [](const IBar& b) { return b.staves.size() <= 1; })) {
		std::vector<Measure*> sec;
		const auto close = [&] {
			const auto part = [&](const Measure& m) { return m.barR >= 0 && m.guests.empty() && m.verdict != "dovedit" && m.verdict != "consistent" && m.verdict != "rezolvat-prin-ecuație"; };
			if (sec.size() >= 3 && part(*sec.front()) && part(*sec.back())) solve({sec.front(), sec.back()});
			sec.clear();
		};
		for (auto& m : o.measures) {
			if (!sec.empty() && sec.back()->staff == m.staff && sec.back()->barR != m.barL) close(); // (graniță compusă)
			sec.push_back(&m);
		}
		close();
	}
}

} // namespace detail

} // namespace brain
