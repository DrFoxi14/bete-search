/* IDSR · Stratul 4 · solverul generativ pe măsură: M* = argmin cost(I, R(M)), peste citirile valide M (Σ(M) = T).
   Producătorul (engine2) redesenează fiecare obiect al măsurii în toate citirile lui, cu fontul scribului luat de pe
   aceeași pagină, și dă costul fiecăreia pe cerneala originală (G.synth: cerneală neexplicată + cerneală inventată). Aici
   nu se mai decide nimic pe obiect: notele complete propuse de cerneală (și mai multe pe aceeași tijă), pauzele și notele
   citite concurează pe toată măsura; fiecare bucată de cerneală se plătește o dată, dacă nimic din citire n-o explică. O
   citire e validă dacă e un graf de timp 0 → T (timegraph.cpp). O măsură e dovedită doar dacă
   prima citire validă e unică și detașată: a doua citire validă, cu alte durate, costă cu cel puțin MARGIN mai mult, iar
   prima cere cel mult LIMIT peste cea mai bună redesenare liberă. Orice cerneală rămasă intră în căutare ca semn de ritm
   de durată necunoscută: dacă o notă necitită ar explica măsura la fel de bine, nu se afirmă nimic. */
#include "brain.hpp"

#include <algorithm>
#include <cmath>
#include <unordered_map>

namespace brain {

namespace detail {

namespace {

constexpr double LIMIT = 0.75, MARGIN = 1, ALT = 0.5, VOICES = 1.3; // în trăsături de pix de lungime S; ALT: altă citire decât a detecției; VOICES: marja unei citiri pe mai multe voci
constexpr double NEAR = 2;                             // în S: capetele alăturate, poate același moment

struct Opt { double c = 0; Rat d; int dir = 0, l = 0, r = 0; };                     // d = 0: obiectul nu e un semn de ritm; l, r: nivelurile de grindă spre tija din stânga și spre cea din dreapta
struct Obj { int ev = -1, cand = -1, part = 0; bool note = false; double u = 0, pos = 2; std::vector<std::pair<int, int>> items; std::vector<double> left; std::vector<Opt> o; }; // ev = −1: cerneală necitită ori (cand ≥ 0) notă candidată; left: costul fiecărei bucăți (items) lăsate neexplicate

struct Best { std::vector<std::vector<Opt>> all; std::vector<double> cost; bool found = false; double c1 = 0, c2 = 0, low = 1e9; std::vector<Opt> pick; std::vector<uint8_t> held; std::string how; }; // held: cerneala semnului e a unei note candidate din citire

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

void synthesis(const In& in, Out& o, const std::map<int, Rat>* ask) {
	std::map<int, const IHead*> hd;
	for (const auto& h : in.heads) hd[h.id] = &h;
	TimeFacts F(in);
	for (const ICand& c : in.synth.cand) { // (coloana notei candidate: aceleași fapte, după locul capului ei)
		F.head[c.head.id] = &c.head;
		const auto put = [&](int a, double u) {
			const double d = std::fabs(u - c.head.u);
			if (d > NEAR) return;
			const auto p = F.near.emplace(std::make_pair(std::min(a, c.stem.id), std::max(a, c.stem.id)), TimeFacts::offset(d));
			p.first->second = std::min(p.first->second, TimeFacts::offset(d));
		};
		for (const auto& t : in.stems) if (t.staff == c.stem.staff) for (int h : t.heads) put(t.id, hd.at(h)->u);
		for (const ICand& q : in.synth.cand) if (q.stem.id < c.stem.id && q.stem.staff == c.stem.staff) put(q.stem.id, q.head.u);
	}
	Rat T = o.meter.T;
	const Rat restD[4] = {Rat::of(1, 4), Rat::of(1, 2), Rat(1), Rat(2)};
	std::map<int, int> rest = o.meter.rest; // grupa de pauze (prima ei variabilă) → indicele duratei hotărâte
	std::set<int> common; // grupele de pauze ale paginii (cel puțin trei semne, măcar unul în portativ): forma e a unei pauze oriunde ar sta — vocile o împing afară
	{
		std::map<int, std::pair<int, int>> k;
		for (const auto& e : o.events) if (e.kind == "pauză" && e.vars.size() == 2 && e.hasPos) { auto& q = k[e.vars[0]]; q.first++; q.second += e.pos >= 0 && e.pos <= 4; if (q.first >= 3 && q.second) common.insert(e.vars[0]); }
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

	// (doar pentru propuneri) semnul fără redesenare: citirile lui declarate, ori orice durată obișnuită
	const auto vague = [](const Event& e, Obj& b) {
		b.o = {{2, Rat(0)}};
		for (const auto& v : e.byBeta) for (const Reading& r : v) b.o.push_back({0, r.dur, e.dir});
		if (b.o.size() == 1) for (const Rat& d : {Rat(1), Rat::of(1, 2), Rat(2), Rat::of(1, 4)}) b.o.push_back({1, d, e.dir});
	};
	// obiectele unei măsuri, cu citirile lor; costurile relative la cea mai ieftină citire a obiectului
	const auto objects = [&](const Measure& m, std::vector<Obj>& O, double& base) { // base: cerneala pe care nicio citire a măsurii n-o mai explică (forme hotărâte „nimic”)
		for (int id : m.events) {
			const Event& e = o.events[(size_t)id];
			Obj b; b.ev = id; b.u = e.u; b.note = e.kind != "pauză" && e.stem >= 0; b.pos = e.hasPos ? e.pos : 2;
			if (b.note) {
				const auto r = in.synth.stems.find(e.stem);
				if (r == in.synth.stems.end() || e.heads.empty() || e.member >= 0 || e.fill.empty()) { if (!ask) return false; vague(e, b); O.push_back(b); continue; }
				IReads q = r->second;
				(e.fill == "gol" ? q.full : q.hollow) += ALT; // (umplerea se redesenează și ea; citirea detecției are mărturia ei)
				if (!q.fill) { q.full = 0; if (e.fill == "gol") { q.hollow = 0; q.fill = true; q.full = 1e9; q.foot = 1e9; } }
				readings(q, e.dir, linked(e.stem, false), linked(e.stem, true), b.o);
				for (Opt& x : b.o) x.d = x.d * e.factor;
				// (o notă legată prin grinzi și de vecina din stânga, și de cea din dreapta e în mijlocul unui grup: nu se aruncă)
				// (nici capul, tija și steagul ei — ori bucata de grindă de la vârful ei —, găsite fiecare separat; două tije scrise una peste alta sunt una singură)
				const auto self = std::find_if(in.stems.begin(), in.stems.end(), [&](const IStem& t) { return t.id == e.stem; });
				const bool flagged = self != in.stems.end() && (self->beamCount > 0 || std::any_of(in.unexplained.begin(), in.unexplained.end(), [&](const IUnexplained& q) { return !q.beams.empty() && std::find(q.contacts.begin(), q.contacts.end(), std::make_pair(e.stem, (int)AT_FREE)) != q.contacts.end(); })) && std::none_of(in.stems.begin(), in.stems.end(), [&](const IStem& t) { return t.id != e.stem && t.staff == self->staff && !t.heads.empty() && std::fabs(t.u - self->u) < 1; });
				if (!flagged && !inGroup(e.stem)) b.o.push_back({r->second.none + (e.fill == "plin" ? 0 : 1.5), Rat(0)}); // (inelul e o formă închisă: greu de luat drept altceva)
			} else if (e.kind == "pauză" && e.vars.size() == 2) {
				const auto r = rest.find(e.vars[0]);
				if (e.symbol >= 0) for (int q : in.signals[(size_t)e.symbol].items) b.items.push_back({in.unexplained[(size_t)q].source, in.unexplained[(size_t)q].id});
				const bool in5 = b.pos >= 0 && b.pos <= 4;
				double left = 0; // (cerneala ei, neexplicată dacă nu e o pauză; cel puțin o trăsătură)
				for (const auto& x : b.items) { const auto c = in.synth.rest.find(x); if (c != in.synth.rest.end()) left += c->second; }
				left = std::max(1.0, left);
				if (r != rest.end() && r->second == 4) { b.o = {{0, Rat(0)}}; base += in5 ? left : 0; } // (pagina a hotărât: forma nu e o pauză)
				else if (r != rest.end()) b.o = {{0, restD[r->second] * e.factor, 0}, {2, Rat(0)}};
				else { // (forma din portativ e cerneală care cere o explicație: „nimic” o lasă neexplicată; în afara lui e mai degrabă o literă, un ornament)
					b.o = {{in5 ? left : 0, Rat(0)}};
					for (const Rat& d : restD) b.o.push_back({in5 ? 0 : common.count(e.vars[0]) ? ALT : ALT + 1, d * e.factor});
				}
			} else if (e.kind != "pauză" && e.stem < 0) b.o = {{!e.heads.empty() && hd.count(e.heads[0]) ? hd.at(e.heads[0])->lack : 0, e.readable && e.single ? e.dur : Rat(4), e.dir}, {0, Rat(0)}}; // (capul fără tijă: nota întreagă, cu liniile ei suplimentare, ori bucla altui semn — bemol, cifră, literă)
			else if (e.readable && e.single) b.o = {{0, e.dur, e.dir}};
			else if (ask) vague(e, b);
			else return false;
			O.push_back(b);
		}
		for (const auto& u : m.unexplained) {
			const auto c = in.synth.ink.find({u.source, u.id});
			if (c == in.synth.ink.end()) continue;
			if (c->second < 0 && !ask) return false; // (cerneală care e sigur un semn de ritm necitit)
			Obj b; b.o = {{0, Rat(0)}}; b.items = {{u.source, u.id}}; b.u = in.synth.inkU.count({u.source, u.id}) ? in.synth.inkU.at({u.source, u.id}) : 0;
			for (const Rat& d : {Rat(3), Rat(2), Rat::of(3, 2), Rat(1), Rat::of(3, 4), Rat::of(1, 2), Rat::of(1, 4)}) b.o.push_back({std::max(0.0, c->second), d * in.factorAt(m.staff, b.u)});
			O.push_back(b);
		}
		// notele candidate din intervalul măsurii; un semn citit altfel pe cerneala lor există doar fără ele
		for (size_t q = 0; q < in.synth.cand.size(); q++) {
			const ICand& c = in.synth.cand[q];
			if (c.stem.staff != m.staff || (m.barL >= 0 && c.stem.u <= barU(m.barL, m.staff)) || c.stem.u >= barU(m.barR, m.staff)) continue;
			Obj b; b.cand = (int)q; b.note = true; b.u = c.stem.u; b.pos = c.head.pos; b.items = c.items;
			b.left = c.left; // (fără notă, cerneala ei rămâne neexplicată, bucată cu bucată: o plătește căutarea)
			readings(c.e, c.e.r[0].dir, linked(c.stem.id, false), linked(c.stem.id, true), b.o);
			for (Opt& x : b.o) x.d = x.d * in.factorAt(m.staff, c.head.u);
			b.o.push_back({0, Rat(0)});
			O.push_back(b);
		}
		for (Obj& b : O) { // (aceeași durată, același sens și aceleași grinzi: doar cea mai ieftină)
			std::stable_sort(b.o.begin(), b.o.end(), [](const Opt& x, const Opt& y) { return x.c < y.c; });
			std::vector<Opt> k;
			for (const Opt& x : b.o) if (x.c < 1e8 && std::none_of(k.begin(), k.end(), [&](const Opt& y) { return y.d == x.d && y.dir == x.dir && y.l == x.l && y.r == x.r; })) k.push_back(x);
			b.o = k;
		}
		return true;
	};

	const auto stemId = [&](const Obj& b) { return b.cand >= 0 ? in.synth.cand[(size_t)b.cand].stem.id : b.ev >= 0 ? o.events[(size_t)b.ev].stem : -1; };

	const auto rival = [&](const Obj& a, const Obj& b) { const int x = stemId(a), y = stemId(b); return x >= 0 && y >= 0 && in.synth.rivals.count({std::min(x, y), std::max(x, y)}) > 0; };
	// cele mai ieftine două citiri valide cu durate diferite, exact: programare dinamică pe semnele măsurii în ordinea
	// portativului. Starea ține doar ce mai contează pentru semnele următoare — cerneala încă disputată, grinzile fără
	// vecină, frontiera de timp a vocilor (timegraph.cpp) — iar două începuturi cu aceeași stare se contopesc: rămân cele
	// mai ieftine două cu durate diferite. Întâi doar cerneala (toate citirile, valide ori nu): de aici costul minim exact
	// al semnelor rămase din orice stare, marginea de jos cu care se taie căutarea cu timp
	// want > 0: propuneri pentru om — cele mai ieftine `want` citiri valide, fără prag și fără marjă, cu straturi limitate
	const auto search = [&](std::vector<Obj> O, size_t want = 0, size_t many = 1200) {
		const size_t K = want ? want : 2, wide = want ? many / 4 : SIZE_MAX;
		Best B;
		const size_t n = O.size();
		std::vector<TimeNode> node;
		for (const Obj& b : O) node.push_back({b.u, b.note || (b.ev >= 0 && o.events[(size_t)b.ev].kind != "pauză"), stemId(b), b.part, b.cand >= 0 ? in.synth.cand[(size_t)b.cand].stem.heads : b.ev >= 0 ? o.events[(size_t)b.ev].heads : std::vector<int>()}); // (și capul gol fără tijă e notă: nota întreagă)
		const TimeGraph G(F, node);
		{ std::vector<Obj> q; for (size_t i : G.order()) q.push_back(O[i]); O.swap(q); } // (de aici încolo, ordinea portativului)
		// fiecare bucată de cerneală se plătește o singură dată, când niciun semn al citirii n-o explică: bucățile notelor
		// candidate, forma unei pauze, tija unei note citite care are și alte citiri
		struct Piece { double c; std::vector<size_t> by; };
		std::vector<Piece> ps;
		std::vector<std::vector<size_t>> against(n), pieces(n);
		{
			std::map<std::pair<int, int>, Piece> ink;
			for (size_t i = 0; i < n; i++) for (size_t j = 0; j < i; j++) if (rival(O[i], O[j]) || ((O[i].cand >= 0) != (O[j].cand >= 0) && shared(O[i], O[j]))) against[i].push_back(j); // (cerneala unei note candidate nu e și alt semn)
			for (size_t i = 0; i < n; i++) if (O[i].cand < 0 && O[i].ev >= 0) { // (semnul citit: „nimic” costă doar dacă nici nota candidată din cerneala lui nu e)
				Piece p{0, {i}};
				for (size_t j = 0; j < n; j++) if (O[j].cand >= 0 && (O[i].note ? rival(O[i], O[j]) : shared(O[i], O[j]))) p.by.push_back(j);
				if (p.by.size() == 1) continue;
				for (Opt& z : O[i].o) if (z.d == Rat(0)) { p.c = z.c; z.c = 0; }
				if (p.c > 0) ps.push_back(p);
			}
			for (size_t i = 0; i < n; i++) if (O[i].cand >= 0) for (size_t k = 0; k < O[i].items.size(); k++) {
				if (std::any_of(O.begin(), O.end(), [&](const Obj& x) { return x.cand < 0 && x.ev >= 0 && std::find(x.items.begin(), x.items.end(), O[i].items[k]) != x.items.end(); })) continue;
				Piece& p = ink[O[i].items[k]];
				p.c = p.by.empty() ? O[i].left[k] : std::max(p.c, O[i].left[k]); p.by.push_back(i);
			}
			for (const auto& k : ink) if (k.second.c > 0) ps.push_back(k.second);
			for (size_t p = 0; p < ps.size(); p++) { std::sort(ps[p].by.begin(), ps[p].by.end()); for (size_t i : ps[p].by) pieces[i].push_back(p); }
		}
		struct Gap { size_t a; const IGap* g; double base; bool fwd; }; // fwd: a e tija din stânga
		std::vector<std::vector<Gap>> to(n);
		const auto gap = [&](size_t a, size_t b, bool& fwd) -> const IGap* {
			const auto x = gapOf.find({stemId(O[a]), stemId(O[b])}), y = gapOf.find({stemId(O[b]), stemId(O[a])});
			fwd = x != gapOf.end();
			return fwd ? x->second : y != gapOf.end() ? y->second : nullptr;
		};
		for (size_t b = 0; b < n; b++) for (size_t a = 0; a < b; a++) if (O[a].note && O[b].note) { bool f; if (const IGap* g = gap(a, b, f)) to[b].push_back({a, g, *std::min_element(g->e, g->e + 25), f}); }
		const auto tied = [&](size_t a, size_t b) { return std::any_of(to[b].begin(), to[b].end(), [&](const Gap& g) { return g.a == a; }); };
		std::vector<size_t> last(n, 0); // ultimul semn care mai întreabă de fiecare
		for (size_t i = 0; i < n; i++) { for (size_t a : against[i]) last[a] = std::max(last[a], i); for (const Gap& g : to[i]) last[g.a] = std::max(last[g.a], i); }

		struct Live { size_t i; int l, r; bool lk, rk; };                   // semn din citire de care mai întreabă altul; l, r: nivelurile lui, lk, rk: au vecina
		struct Ink { std::vector<Live> on; std::vector<size_t> held; };     // held: bucățile încă disputate, deja explicate
		const auto inkStep = [&](const Ink& s, size_t i, const Opt& x, Ink& q, double& c) {
			const bool on = !(x.d == Rat(0));
			c = x.c;
			const auto live = [&](size_t a) { return std::any_of(s.on.begin(), s.on.end(), [&](const Live& e) { return e.i == a; }); };
			if (on) for (size_t a : against[i]) if (live(a)) return false;
			q = s;
			for (size_t p : pieces[i]) {
				const auto h = std::find(q.held.begin(), q.held.end(), p);
				const bool had = h != q.held.end(), end = ps[p].by.back() == i;
				if (end && !had && !on) c += ps[p].c;
				if (end && had) q.held.erase(h); else if (!end && !had && on) q.held.insert(std::lower_bound(q.held.begin(), q.held.end(), p), p);
			}
			if (on && O[i].note) {
				Live me{i, x.l, x.r, !x.l, !x.r};
				for (const Gap& g : to[i]) for (Live& a : q.on) if (a.i == g.a) {
					// (vecina: între cele două nu mai stă altă notă din citire a aceluiași șir)
					if (std::any_of(s.on.begin(), s.on.end(), [&](const Live& e) { return e.i > g.a && tied(g.a, e.i) && tied(e.i, i); })) continue;
					c += g.g->e[g.fwd ? 5 * a.r + x.l : 5 * x.r + a.l] - g.base;
					(g.fwd ? a.rk : a.lk) = true; (g.fwd ? me.lk : me.rk) = true;
				}
				q.on.push_back(me);
			} else if (on) q.on.push_back({i, 0, 0, true, true});
			bool ok = true; // (fiecare grindă ajunge la o vecină)
			q.on.erase(std::remove_if(q.on.begin(), q.on.end(), [&](const Live& e) { if (last[e.i] > i) return false; ok = ok && e.lk && e.rk; return true; }), q.on.end());
			// (nivelurile unei note fără vecină posibilă de acum încolo nu mai contează)
			if (ok) for (Live& e : q.on) {
				bool more = false;
				for (size_t b = i + 1; b < n && !more; b++) more = tied(e.i, b) && std::none_of(q.on.begin(), q.on.end(), [&](const Live& m) { return m.i > e.i && tied(e.i, m.i) && tied(m.i, b); });
				if (more) continue;
				if (!e.lk || !e.rk) return false;
				e.l = e.r = 0;
			}
			return ok;
		};
		const auto inkKey = [](const Ink& s) {
			std::string k;
			for (const Live& e : s.on) { k.push_back((char)e.i); k.push_back((char)(e.l + 8 * e.r)); k.push_back((char)(e.lk + 2 * e.rk)); }
			k.push_back((char)255);
			for (size_t p : s.held) { k.push_back((char)(p & 255)); k.push_back((char)(p >> 8)); }
			return k;
		};
		struct Edge { uint8_t k; double c; int to; };
		struct Node { Ink s; std::vector<Edge> out; double g = 1e9, h = 1e9; }; // g: cel mai mic cost până aici; h: al semnelor rămase
		std::vector<double> floor(n + 1, 0); // costul celei mai ieftine variante a fiecărui semn rămas
		for (size_t i = n; i-- > 0;) { double lo = 1e9; for (const Opt& x : O[i].o) lo = std::min(lo, x.c); floor[i] = floor[i + 1] + lo; }
		std::vector<std::vector<Node>> L;
		// straturile de stări cu g + floor ≤ most, cel mult `wide` pe strat; întoarce costul minim al unei citiri
		const auto layers = [&](double most, size_t wide) {
			L.assign(n + 1, {});
			L[0].push_back(Node()); L[0][0].g = 0;
			for (size_t i = 0; i < n; i++) {
				if (L[i].size() > wide) { std::nth_element(L[i].begin(), L[i].begin() + (long)wide, L[i].end(), [](const Node& a, const Node& b) { return a.g < b.g; }); L[i].resize(wide); }
				std::unordered_map<std::string, int> id;
				for (Node& v : L[i]) for (size_t k = 0; k < O[i].o.size(); k++) {
					Ink q; double c;
					if (v.g + O[i].o[k].c + floor[i + 1] > most || !inkStep(v.s, i, O[i].o[k], q, c) || v.g + c + floor[i + 1] > most) continue;
					const auto f = id.emplace(inkKey(q), (int)L[i + 1].size());
					if (f.second) { L[i + 1].push_back(Node()); L[i + 1].back().s = q; }
					Node& w = L[i + 1][(size_t)f.first->second];
					w.g = std::min(w.g, v.g + c);
					v.out.push_back({(uint8_t)k, c, f.first->second});
				}
			}
			for (Node& v : L[n]) v.h = 0;
			for (size_t i = n; i-- > 0;) for (Node& v : L[i]) for (const Edge& e : v.out) v.h = std::min(v.h, e.c + L[i + 1][(size_t)e.to].h);
			return L[0][0].h;
		};
		double range = LIMIT + VOICES, low = layers(1e8, 200); // (o trecere îngustă dă o margine de sus; cea exactă pornește de la ea)
		low = layers(low + range + 1e-6, wide);
		if (low > 1e8) return B;

		// citirile cu timp: (starea cernelii, frontiera de timp) → cele mai ieftine două începuturi cu durate diferite
		std::vector<std::vector<int64_t>> dur(n);
		for (size_t i = 0; i < n; i++) for (const Opt& x : O[i].o) dur[i].push_back(ticks(x.d));
		const int64_t whole = ticks(T);
		struct Path { double ink, s; uint64_t sig; int back; bool note; double c() const { return ink + s; } }; // sig: duratele de până aici; back: drumul în `trail`
		struct Cell { int ink; TimeGraph::State t; std::vector<Path> best; };
		std::vector<std::pair<int, uint8_t>> trail;
		const auto keep = [K](std::vector<Path>& v, const Path& x) {
			const auto less = [](const Path& a, const Path& b) { return a.c() < b.c() - 1e-9 || (a.c() < b.c() + 1e-9 && a.ink < b.ink); };
			for (Path& y : v) if (y.sig == x.sig) { if (less(x, y)) { y = x; std::sort(v.begin(), v.end(), less); } return; }
			v.push_back(x);
			std::sort(v.begin(), v.end(), less);
			if (v.size() > K) v.pop_back();
		};
		// (o citire cu o voce nescrisă are nevoie de o rază mai mare, ca rivala ei să fie văzută)
		for (;; range += FORK, layers(low + range + 1e-6, wide)) {
			trail.clear();
			std::unordered_map<std::string, Cell> now, next;
			now[""] = {0, TimeGraph::State(), {{0, 0, 0, -1, false}}};
			for (size_t i = 0; i < n; i++) {
				next.clear();
				for (const auto& kv : now) {
					const Cell& v = kv.second;
					for (const Edge& e : L[i][(size_t)v.ink].out) {
						const double most = low + range + 1e-6 - e.c - L[i + 1][(size_t)e.to].h;
						if (v.best[0].c() > most || dur[i][e.k] < 0) continue;
						std::vector<Path> go;
						for (const Path& x : v.best) if (x.c() <= most) { trail.push_back({x.back, e.k}); go.push_back({x.ink + e.c, x.s, x.sig * 1099511628211ull + (uint64_t)dur[i][e.k] + 1, (int)trail.size() - 1, x.note || (dur[i][e.k] > 0 && node[G.order()[i]].note)}); }
						G.add(v.t, i, dur[i][e.k], O[i].o[e.k].dir, whole, [&](const TimeGraph::State& t, double z) {
							if (go[0].c() + z + L[i + 1][(size_t)e.to].h > low + range + 1e-6) return;
							std::string key = std::to_string(e.to) + ":" + TimeGraph::key(t);
							Cell& w = next[key];
							if (w.best.empty()) { w.ink = e.to; w.t = t; }
							for (Path x : go) { x.s += z; keep(w.best, x); }
						});
					}
				}
				now.swap(next);
				if (want && now.size() > many) { // (propunerile n-au nevoie de dovadă: rămân începuturile cele mai ieftine)
					std::vector<std::pair<double, std::string>> q;
					for (const auto& kv : now) q.push_back({kv.second.best[0].c() + L[i + 1][(size_t)kv.second.ink].h, kv.first});
					std::sort(q.begin(), q.end());
					for (size_t x = many; x < q.size(); x++) now.erase(q[x].second);
				}
			}
			std::vector<Path> end;
			for (const auto& kv : now) if (TimeGraph::done(kv.second.t, whole)) for (const Path& x : kv.second.best) if (x.note) keep(end, x);
			if (want) {
				if (end.size() < want && range < 9) continue;
				for (const Path& x : end) {
					std::vector<Opt> pick(n);
					for (int p = x.back, i = (int)n - 1; p >= 0; p = trail[(size_t)p].first, i--) pick[G.order()[(size_t)i]] = O[(size_t)i].o[trail[(size_t)p].second];
					B.all.push_back(pick); B.cost.push_back(x.c() - low);
				}
				return B;
			}
			if (end.empty()) return B;
			const Path& b = end[0];
			B.low = b.c() - low;
			if (b.ink - low > LIMIT || std::fmod(B.low, FORK) > LIMIT) return B; // (cerneala și decalajele)
			if (B.low + VOICES > range + 1e-9 && range <= LIMIT + VOICES + 2 * FORK) continue;
			B.found = true; B.c1 = B.low; B.c2 = end.size() > 1 ? end[1].c() - low : 1e9;
			std::vector<uint8_t> pick(n);
			int64_t sum = 0;
			for (int p = b.back, i = (int)n - 1; p >= 0; p = trail[(size_t)p].first, i--) { pick[(size_t)i] = trail[(size_t)p].second; sum += dur[(size_t)i][trail[(size_t)p].second]; }
			B.how = sum == whole ? "o voce" : "voci";
			B.pick.resize(n); B.held.resize(n);
			for (size_t i = 0; i < n; i++) {
				const size_t to = G.order()[i];
				B.pick[to] = O[i].o[pick[i]]; B.pick[to].c -= O[i].o[0].c;
				B.held[to] = std::any_of(O.begin(), O.end(), [&](const Obj& x) { return x.cand >= 0 && !(x.o[pick[(size_t)(&x - O.data())]].d == Rat(0)) && shared(x, O[i]); });
			}
			return B;
		}
	};

	// (prima măsură a unui portativ nu are bară la stânga: începutul rândului o închide; o anacruză nu umple T)
	const auto open = [&](const Measure& m) { return (m.barL >= 0 || m.index == 0) && m.barR >= 0 && m.guests.empty() && !m.events.empty() && m.verdict != "dovedit" && m.verdict != "consistent" && m.verdict != "rezolvat-prin-ecuație"; };
	// o ecuație: o măsură cu Σ = T, ori două bucăți ale aceleiași măsuri (anacruza și finalul secțiunii) cu Σ₁ + Σ₂ = T
	const auto solve = [&](const std::vector<Measure*>& ms) {
		std::vector<Obj> O;
		std::vector<size_t> part{0};
		double base = 0;
		for (Measure* m : ms) { if (!objects(*m, O, base)) return; for (size_t i = part.back(); i < O.size(); i++) O[i].part = (int)part.size(); part.push_back(O.size()); }
		Best B;
		try { B = search(O); } catch (const Overflow&) { return; }
		if (ms.size() == 1) ms[0]->fit = B.low + base;
		if (!B.found) return;
		const bool voices = B.how == "voci";
		if (B.c2 < B.c1 + (voices ? VOICES : MARGIN) || (voices && ms.size() > 1)) return;
		for (size_t i = 0; i < O.size(); i++) {
			const bool none = B.pick[i].d == Rat(0);
			// (metrul doar încercat: o pauză posibilă din portativ n-are încă durată — aruncată, orice metru s-ar potrivi)
			if (none && o.meter.tried && O[i].ev >= 0 && !O[i].note && !B.held[i] && O[i].pos >= 0 && O[i].pos <= 4) return;
			// (o pauză cu forma citită nu dispare ca să iasă suma: altceva din măsură e citit greșit)
			if (none && O[i].ev >= 0 && !O[i].note && !B.held[i]) { const int z = o.events[(size_t)O[i].ev].symbol; if (z >= 0 && in.signals[(size_t)z].restLook) return; }
			// (steagurile și grinzile unei tije citite într-un singur fel sunt fapte: suma nu le numără din nou. Un punct scăpat, da)
			if (!none && O[i].ev >= 0 && O[i].note) {
				const Event& e = o.events[(size_t)O[i].ev];
				if (e.readable && e.single && e.fill == "plin" && !(B.pick[i].d == e.factor * Rat(2)) && !(B.pick[i].d == e.factor * Rat(4))) for (int k : {2, 4, 8, 16}) if (B.pick[i].d * Rat(k) == e.dur || e.dur * Rat(k) == B.pick[i].d) return;
			}
			// (nici un cap citit pe portativ, fără tijă: e bucla altui semn doar înaintea primei note a rândului — cifrele metrului, armura)
			if (none && O[i].ev >= 0 && !O[i].note) {
				const Event& e = o.events[(size_t)O[i].ev];
				if (e.stem < 0 && !e.heads.empty() && O[i].pos >= 0 && O[i].pos <= 4 && (o.measures[(size_t)e.measure].index > 0 || std::any_of(O.begin(), O.end(), [&](const Obj& x) { return x.note && x.u < O[i].u; }))) return;
			}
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
	// durata unei grupe de pauze (aceeași formă a scribului) pe toată pagina: cea cu suma energiilor cea mai mică peste
	// măsurile care o conțin, detașată de a doua cu câte o marjă întreagă; o măsură cântărește cel mult CAP. Sub un metru
	// doar încercat se scriu numai energiile: hotărăște `run`, peste toate metrele
	const auto vote = [&] {
		constexpr double CAP = 2;
		std::map<int, std::vector<Measure*>> groups;
		for (auto& m : o.measures) if (open(m) && o.meter.covers(m.id)) for (int id : m.events) { const Event& e = o.events[(size_t)id]; if (e.kind == "pauză" && e.vars.size() == 2 && !rest.count(e.vars[0])) { auto& g = groups[e.vars[0]]; if (g.empty() || g.back() != &m) g.push_back(&m); } }
		for (const auto& g : groups) {
			if (g.second.size() < 2) continue;
			double sum[5] = {0, 0, 0, 0, 0};
			int own[5] = {0, 0, 0, 0, 0};
			for (Measure* m : g.second) {
				std::array<double, 5> e;
				double lo = 1e9;
				for (size_t c = 0; c < 5; c++) {
					rest[g.first] = (int)c;
					std::vector<Obj> O;
					e[c] = 1e9;
					double base = 0;
					try { if (objects(*m, O, base)) e[c] = search(O).low + base; } catch (const Overflow&) {}
					lo = std::min(lo, e[c]);
				}
				rest.erase(g.first);
				m->restFit[g.first] = e;
				if (lo > CAP) continue; // (o măsură pe care nicio durată n-o închide nu e martor)
				for (size_t c = 0; c < 5; c++) { const double d = std::min(CAP, e[c] - lo); sum[c] += d; own[c] += d == 0 && std::count_if(e.begin(), e.end(), [&](double x) { return x - lo < 0.5; }) == 1; }
			}
			const int c = (int)(std::min_element(sum, sum + 5) - sum);
			double next = 1e9;
			for (int q = 0; q < 5; q++) if (q != c) next = std::min(next, sum[q]);
			if (!o.meter.tried && own[c] >= 2 && next >= sum[c] + 2 * MARGIN) rest[g.first] = c;
		}
	};
	if (ask) {
		constexpr size_t TOP = 3;
		// momentele semnelor unei citiri: o singură voce (suma face totalul) → unul după altul; altfel graful de timp
		const auto times = [&](const std::vector<TimeNode>& nd, const std::vector<Rat>& d, const std::vector<int>& dir, const Rat& whole, std::vector<Rat>& on) {
			const TimeGraph G(F, nd);
			Rat sum(0);
			on.assign(nd.size(), Rat(0));
			for (size_t i : G.order()) if (!(d[i] == Rat(0))) { on[i] = sum; sum = sum + d[i]; }
			if (sum == whole) return true;
			std::vector<int64_t> t;
			for (const Rat& x : d) t.push_back(ticks(x));
			std::vector<int64_t> at;
			if (std::any_of(t.begin(), t.end(), [](int64_t x) { return x < 0; }) || G.cost(t, dir, ticks(whole), &at) < 0) return false;
			for (size_t i = 0; i < nd.size(); i++) on[i] = Rat::of(at[i], TICK);
			return true;
		};
		for (Measure& m : o.measures) {
			const auto a = ask->find(m.id);
			if (a == ask->end()) continue;
			T = a->second;
			Proposal P; P.measure = m.id; P.T = T;
			std::vector<Obj> O;
			double base = 0;
			const bool claim = m.verdict == "dovedit" || m.verdict == "consistent" || m.verdict == "rezolvat-prin-ecuație";
			const auto node = [&](const std::vector<int>& heads, int stem, double u, bool note) { return TimeNode{u, note, stem, 0, heads}; };
			try {
				if (claim) { // (măsura afirmată: aceeași citire, cu momentele ei)
					std::vector<TimeNode> nd; std::vector<Rat> d, on; std::vector<int> dir; ProposalOption x;
					for (int id : m.events) {
						const Event& e = o.events[(size_t)id];
						const Rat v = e.kind == "nimic" ? Rat(0) : e.hasValue ? e.value : e.dur;
						if (v == Rat(0)) continue;
						nd.push_back(node(e.heads, e.stem, e.u, e.kind != "pauză")); d.push_back(v); dir.push_back(e.dir);
						x.notes.push_back({id, e.stem, e.heads, e.kind == "pauză", false, v, Rat(0), e.dir, e.u});
					}
					if (!times(nd, d, dir, m.hasReal ? m.real : T, on)) continue;
					for (size_t i = 0; i < on.size(); i++) x.notes[i].on = on[i];
					P.options.push_back(x);
				} else if (objects(m, O, base)) {
					Best B = search(O, 4 * TOP);
					if (B.all.empty() && O.size() <= 20) B = search(O, 4 * TOP, 3000);
					std::set<std::string> seen;
					for (size_t q = 0; q < B.all.size() && P.options.size() < TOP; q++) {
						std::vector<TimeNode> nd; std::vector<Rat> d, on; std::vector<int> dir; ProposalOption x;
						x.cost = B.cost[q] + base;
						for (size_t i = 0; i < O.size(); i++) {
							const Opt& z = B.all[q][i];
							const Event* e = O[i].ev >= 0 ? &o.events[(size_t)O[i].ev] : nullptr;
							if (z.d == Rat(0)) { if (e) x.dropped.push_back(e->id); continue; }
							const IStem* c = O[i].cand >= 0 ? &in.synth.cand[(size_t)O[i].cand].stem : nullptr;
							const std::vector<int> heads = c ? c->heads : e ? e->heads : std::vector<int>();
							const bool rest = !c && (!e || e->kind == "pauză");
							nd.push_back(node(heads, stemId(O[i]), O[i].u, !rest)); d.push_back(z.d); dir.push_back(z.dir);
							x.notes.push_back({e ? e->id : -1, stemId(O[i]), heads, rest, !e && !c, z.d, Rat(0), z.dir, O[i].u});
						}
						if (!times(nd, d, dir, T, on)) continue;
						for (size_t i = 0; i < on.size(); i++) x.notes[i].on = on[i];
						std::stable_sort(x.notes.begin(), x.notes.end(), [](const ProposalNote& a, const ProposalNote& b) { return a.on < b.on; });
						// (aceeași muzică din altă cerneală nu e altă variantă)
						std::vector<std::string> k;
						for (const ProposalNote& y : x.notes) {
							std::string w = y.on.str() + ":" + y.dur.str() + (y.rest ? "r" : "");
							std::vector<int> ps;
							for (int h : y.heads) if (const auto f = F.head.find(h); f != F.head.end()) ps.push_back((int)std::lround(2 * f->second->pos));
							std::sort(ps.begin(), ps.end());
							for (int p : ps) w += "," + std::to_string(p);
							k.push_back(w);
						}
						std::sort(k.begin(), k.end());
						std::string all;
						for (const auto& w : k) all += w + ";";
						if (seen.insert(all).second) P.options.push_back(x);
					}
				}
			} catch (const Overflow&) { P.options.clear(); }
			o.proposals.push_back(P);
		}
		return;
	}
	vote();
	o.meter.rest = rest;
	for (auto& m : o.measures) if (open(m)) solve({&m}); else if (m.verdict == "dovedit" || m.verdict == "rezolvat-prin-ecuație") m.fit = 0;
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
