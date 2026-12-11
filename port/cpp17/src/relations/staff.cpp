// IDSR · port C++17 · relations.js staffCore (Pasul 2.4; D7, D12) și staffGeometry. Portativul DOAR din incidențele
// trăsăturilor: propunătorul (secvența întreagă de atingeri = exact 5 trăsături deschise care nu se ating), unirea
// propunerilor, martorii (≥ 2, D12 ii), extinderea portativelor valide, conflictele expuse (D12 iii). Geometria vine
// după, doar pentru ieșire și ordine.
// Sisteme cu mai multe portative (M1; D-M1, D-M2): Etapa A e regula de mai sus; Etapa B rulează doar dacă o bară comună
// a k portative — un LANȚ de 5k atingeri — nu e explicată de Etapa A, și o împarte în k propuneri, blocurile ei consecutive
// de câte 5. La conflict, un candidat infirmat de cerneală (separarea rândurilor, continuarea rândului prin cap) cade
// singur; candidații infirmați ai unei componente de conflicte se expun într-un singur semnal agregat.
// Geometria adimensională a candidaților (§3 pentru Stratul 2, aprobat 2026-12-10; pilotul P3): fiecare candidat măsurat
// în cadrul LUI — ordinea și echidistanța relativă a celor 4 intervale (E = max/min ≤ 3), paralelismul rândurilor (≤ 8°),
// orientarea față de consensul paginii (≤ 6°) —, fără px, fără grosime, fără orizontală presupusă. Pe ea: (1a) un candidat
// valid incompatibil nu intră în conflicte și nu blochează pe nimeni (expus: portative-incompatibile); (1b) conflictul și
// pe panglica comună cu rangurile nealiniate (> ½ S), cu infirmarea rândului sărit; (2) unirea rang cu rang (≤ ½ S) a
// fragmentelor aceluiași portativ; (3) bara de sistem — o transversală prin ≥ 2 portative compatibile, întregi și în
// ordine — e martor pentru fiecare.
// Pilotul P4 (2026-12-10): (2g) coerența rândului la creștere — o bucată intră într-un rang doar dacă, unde se suprapune
// de-a lungul cu o bucată a lui, coincide cu ea pe transversală la ≤ ½ S; (fereastra decalată) cerneala paralelă străină
// de pe locul unui al 6-lea rând care acoperă rândul extrem opus face din candidat o fereastră dintr-o stivă de 6 —
// incompatibil (expus: portative-incompatibile, `decalat`).
#pragma STDC FP_CONTRACT OFF

#include <cmath>
#include <functional>
#include <map>
#include <set>
#include <stdexcept>

#include "relations.hpp"

namespace relations {

// secvența atingerilor de-a lungul unei trăsături (fiecare atingere o dată pe loc)
static std::vector<int> touchSeq(const Topo& T, const Stroke& s) {
	std::vector<int> q;
	for (int n : s.nodes) for (int z : T.strokesAt[n]) if (z != s.id && (q.empty() || q.back() != z)) q.push_back(z);
	return q;
}

// gate == nullptr: Etapa A (propunătorul = exact 5); altfel Etapa B: și lanțurile de 5k (k ≥ 2) fără niciun membru marcat
// în gate (rândurile și martorii portativelor Etapei A neinfirmate). contested (doar pentru poartă): pentru fiecare portativ
// al ieșirii, dacă cerneala îl infirmă (aceleași reguli ca la conflict) — nu schimbă ieșirea
static StaffCore staffCoreImpl(const Topo& T, const std::vector<char>* gate, std::vector<char>* contested) {
	const auto& strokes = T.strokes;
	const auto& strokesAt = T.strokesAt;
	const auto& nodes = T.g->nodes;
	const int N = (int)strokes.size();
	// atingerile fiecărei trăsături (o mulțime: aici contează doar apartenența)
	std::vector<std::vector<int>> touchSet(N);
	for (const auto& s : strokes) {
		auto& z = touchSet[s.id];
		for (int n : s.nodes) for (int t : strokesAt[n]) if (t != s.id) z.push_back(t);
		std::sort(z.begin(), z.end());
		z.erase(std::unique(z.begin(), z.end()), z.end());
	}
	auto touch = [&](int a, int b) { return std::binary_search(touchSet[a].begin(), touchSet[a].end(), b); };
	// secvența atingerilor de-a lungul unei trăsături (fiecare atingere o dată pe loc)
	std::vector<std::vector<int>> seqs(N);
	for (const auto& s : strokes) seqs[s.id] = touchSeq(T, s);
	auto apart = [&](const int* w, int len) {
		for (int i = 0; i < len; i++) for (int j = i + 1; j < len; j++) if (w[i] == w[j]) return false;
		for (int i = 0; i < len; i++) if (strokes[w[i]].closed) return false;
		for (int i = 0; i < len; i++) for (int j = i + 1; j < len; j++) if (touch(w[i], w[j])) return false;
		return true;
	};
	// 1. propunerile: secvența întreagă a unei trăsături deschise = exact 5 trăsături deschise, distincte, care nu se ating.
	//    Etapa B (M1, D-M1): și un LANȚ de 5k (k ≥ 2) — bara comună a k portative — fără niciun membru explicat de Etapa A:
	//    k propuneri, blocurile CONSECUTIVE de câte 5 (ordinea atingerilor; capetele lanțului fixează faza, nu se alege nicio
	//    fereastră). Fiecare bloc rămâne o propunere ca oricare alta: unirea, martorii (D12 ii) și conflictele o judecă la fel.
	struct Prop { int w; std::vector<int> m; };
	std::vector<Prop> props;
	for (const auto& s : strokes) {
		const auto& q = seqs[s.id];
		if (s.closed || q.size() < 5 || q.size() % 5 != 0) continue;
		if (q.size() > 5) {
			if (!gate) continue;
			bool explained = false;
			for (int z : q) if ((*gate)[z]) explained = true;
			if (explained) continue;
		}
		if (!apart(q.data(), (int)q.size())) continue;
		for (size_t b = 0; b < q.size(); b += 5) props.push_back(Prop{s.id, std::vector<int>(q.begin() + b, q.begin() + b + 5)});
	}
	// 2. continuările: stricte = se termină în același nod sau pe aceeași masă; largi = și una se termină pe un nod al celeilalte
	std::map<long long, std::vector<int>> ending; // ('n' + nod) → 2·nod, ('m' + masă) → 2·masă + 1
	for (const auto& s : strokes) if (!s.closed) for (int n : s.ends) {
		ending[2LL * n].push_back(s.id);
		for (int m : nodes[n].masses) ending[2LL * m + 1].push_back(s.id);
	}
	std::vector<std::set<int>> strict(N), loose(N);
	for (const auto& kv : ending) for (int a : kv.second) for (int b : kv.second) if (a != b) { strict[a].insert(b); loose[a].insert(b); }
	for (const auto& s : strokes) if (!s.closed) for (int n : s.ends) for (int z : strokesAt[n]) if (z != s.id && !strokes[z].closed) { loose[s.id].insert(z); loose[z].insert(s.id); }
	// drumul de continuări de la `from` la o trăsătură din `to`, fără cele interzise: interiorul (fără capete) sau nimic
	auto path = [&](int from, const std::function<bool(int)>& to, const std::vector<char>& forbid, const std::vector<std::set<int>>& C, std::vector<int>& out) -> bool {
		std::vector<int> prev(N, -2), q{from};
		prev[from] = -1;
		for (size_t h = 0; h < q.size(); h++) for (int y : C[q[h]]) { // (în ordinea crescătoare a id-urilor)
			if (prev[y] != -2 || forbid[y]) continue;
			prev[y] = q[h];
			if (to(y)) { out.clear(); for (int z = prev[y]; z != -1 && z != from; z = prev[z]) out.push_back(z); return true; }
			q.push_back(y);
		}
		return false;
	};
	using Rows = std::array<ISet, 5>;
	// (interzise pentru rangul k: celelalte ranguri, martorii și orice trăsătură care atinge alt rang — o transversală)
	auto forbidFor = [&](const Rows& rows, int k, const std::vector<int>& wit) {
		std::vector<char> f(N, 0);
		for (int w : wit) f[w] = 1;
		for (int j = 0; j < 5; j++) {
			if (j == k) continue;
			for (int y : rows[j].v) { f[y] = 1; for (int z : touchSet[y]) if (!rows[k].has(z)) f[z] = 1; }
		}
		return f;
	};
	// 3. propunerile care sunt același portativ
	struct Group { Rows rows; ISet wit; std::vector<int> props; ISet witnesses; };
	std::vector<Group> groups;
	// Geometria adimensională a candidaților (§3, Stratul 2). Fiecare candidat în cadrul LUI: direcția θ (media pe unghi dublu
	// a direcțiilor rândurilor, ponderată cu cerneala), paralelismul (unghiul maxim rând ↔ θ), intervalele (diferențe de
	// MEDIANE transversale pe porțiunea comună a rândurilor vecine; ordinea = semn constant), E = max|d| / min|d|, consensul
	// paginii (direcția cernelii tuturor trăsăturilor care sunt rând al vreunui candidat, fiecare O DATĂ — necircular).
	// Numai rapoarte și unghiuri relative: nicio lungime în px, nicio grosime, nicio orizontală presupusă.
	const auto& edges = T.g->edges;
	const double DEGR = js::PI / 180;
	// (pragurile aprobate 2026-12-10, adimensionale: modelul de mână al Pen Test-ului — pași ±35 %, E ≤ 2.08, linie scăpată
	//  ≤ 6° — cu margine; ½ S = granița dintre „aceeași linie” și „linia vecină”)
	const double E_MAX = 3.0, PAR_MAX = 8 * DEGR, CONS_MAX = 6 * DEGR, RANK_TOL = 0.5;
	std::vector<std::vector<Pair>> spts(N);
	for (const auto& s : strokes) for (int e : s.edges) for (const auto& q : edges[e].points) spts[s.id].push_back(q);
	auto dirOf = [](const std::vector<Pair>& P) {
		double mx = 0, my = 0;
		for (const auto& q : P) { mx += q[0]; my += q[1]; }
		mx /= (double)P.size(); my /= (double)P.size();
		double xx = 0, yy = 0, xy = 0;
		for (const auto& q : P) { const double dx = q[0] - mx, dy = q[1] - my; xx += dx * dx; yy += dy * dy; xy += dx * dy; }
		return js::atan2(2 * xy, xx - yy) / 2;
	};
	auto acute = [](double a, double b) { double d = std::fmod(js::abs(a - b), js::PI); if (d > js::PI / 2) d = js::PI - d; return d; };
	auto medianOf = [](std::vector<double> a) { if (a.empty()) return std::nan(""); std::sort(a.begin(), a.end()); return a[a.size() >> 1]; };
	std::vector<double> sdir(N, 0);
	for (int z = 0; z < N; z++) if (spts[z].size() >= 2) sdir[z] = dirOf(spts[z]);
	auto consensus = [&]() {
		std::vector<char> seen(N, 0);
		double x = 0, y = 0;
		for (const auto& G : groups) for (const auto& r : G.rows) for (int z : r.v) {
			if (seen[z] || spts[z].size() < 2) continue;
			seen[z] = 1;
			const double w = (double)spts[z].size();
			x += w * js::cos(2 * sdir[z]); y += w * js::sin(2 * sdir[z]);
		}
		return js::atan2(y, x) / 2;
	};
	struct Geo { bool ok = false, ordered = false; double th = 0, par = 0, cons = 0, E = js::INF, H = 0; int shift = -1, shiftBy = -1; };
	struct UV { std::vector<double> u, v; double lo = js::INF, hi = -js::INF; };
	auto uvOf = [&](const ISet& r, double th) {
		UV o;
		const double dx = js::cos(th), dy = js::sin(th);
		for (int z : r.v) for (const auto& q : spts[z]) { const double u = q[0] * dx + q[1] * dy, v = -q[0] * dy + q[1] * dx; o.u.push_back(u); o.v.push_back(v); o.lo = js::min2(o.lo, u); o.hi = js::max2(o.hi, u); }
		return o;
	};
	auto medIn = [&](const UV& a, double lo, double hi) {
		std::vector<double> v;
		if (lo <= hi) for (size_t i = 0; i < a.u.size(); i++) if (a.u[i] >= lo && a.u[i] <= hi) v.push_back(a.v[i]);
		if (v.empty()) v = a.v;
		return medianOf(v);
	};
	auto geoOf = [&](const Group& G, double thP) {
		Geo g;
		double sx = 0, sy = 0;
		std::array<double, 5> th{};
		for (int k = 0; k < 5; k++) {
			std::vector<Pair> P;
			for (int z : G.rows[k].v) for (const auto& q : spts[z]) P.push_back(q);
			if (P.size() < 2) return g;
			th[k] = dirOf(P);
			sx += (double)P.size() * js::cos(2 * th[k]); sy += (double)P.size() * js::sin(2 * th[k]);
		}
		g.th = js::atan2(sy, sx) / 2;
		for (int k = 0; k < 5; k++) g.par = js::max2(g.par, acute(th[k], g.th));
		g.cons = acute(g.th, thP);
		std::array<UV, 5> R;
		for (int k = 0; k < 5; k++) R[k] = uvOf(G.rows[k], g.th);
		std::array<double, 4> d{};
		bool pos = true, neg = true;
		double mx = 0, mn = js::INF;
		for (int k = 0; k < 4; k++) {
			const double lo = js::max2(R[k].lo, R[k + 1].lo), hi = js::min2(R[k].hi, R[k + 1].hi);
			d[k] = medIn(R[k + 1], lo, hi) - medIn(R[k], lo, hi);
			if (!(d[k] > 0)) pos = false;
			if (!(d[k] < 0)) neg = false;
			mx = js::max2(mx, js::abs(d[k])); mn = js::min2(mn, js::abs(d[k]));
			g.H += js::abs(d[k]);
		}
		g.ordered = pos || neg;
		g.E = g.ordered && mn > 0 ? mx / mn : js::INF;
		g.ok = g.ordered && g.E <= E_MAX && g.par <= PAR_MAX && g.cons <= CONS_MAX;
		// (fereastra decalată, P4) un portativ are 5 linii. Pe poziția unui al 6-lea rând — un interval adiacent dincolo de
		// rândul extrem e, la ≤ ½ S —, cerneala deschisă, străină candidatului (nici rând, nici martor) și paralelă cu θ
		// (≤ 8°) care, pe porțiunea unde se suprapune cu rândul extrem OPUS o, ajunge la ambele lui capete de-a lungul, face
		// din cele 5 rânduri o fereastră dintr-o stivă de 6: candidatul nu e compatibil (expus: decalat = e, by = o trăsătură
		// a celui de-al 6-lea rând). Doar ordinea proiecțiilor, un interval al candidatului însuși, ½ S și 8° (aprobate);
		// fără px, fără grosime, fără orizontală, fără „e grindă”.
		if (g.ok) {
			std::array<double, 5> vm{}, lo{}, hi{};
			for (int k = 0; k < 5; k++) { const UV r = uvOf(G.rows[k], g.th); vm[k] = medianOf(r.v); lo[k] = r.lo; hi[k] = r.hi; }
			const double tol = RANK_TOL * g.H / 4;
			for (int e : {0, 4}) {
				const int o = 4 - e, inn = e == 0 ? 1 : 3;
				const double target = vm[e] + (vm[e] - vm[inn]);
				double yLo = js::INF, yHi = -js::INF;
				int by = -1;
				for (int z = 0; z < N; z++) {
					if (strokes[z].closed || spts[z].size() < 2 || acute(sdir[z], g.th) > PAR_MAX || G.witnesses.has(z)) continue;
					bool mine = false;
					for (const auto& r : G.rows) if (r.has(z)) { mine = true; break; }
					if (mine) continue;
					ISet one;
					one.add(z);
					const UV Z = uvOf(one, g.th);
					if (Z.hi < lo[o] || Z.lo > hi[o]) continue;
					if (js::abs(medianOf(Z.v) - target) > tol) continue;
					yLo = js::min2(yLo, Z.lo); yHi = js::max2(yHi, Z.hi);
					if (by < 0) by = z;
				}
				if (yLo <= lo[o] && yHi >= hi[o]) { g.ok = false; g.shift = e; g.shiftBy = by; break; }
			}
		}
		return g;
	};
	// alinierea a doi candidați în cadrul lor comun: mediana fiecărui rang pe TOT rândul (pe o fereastră comună, câteva bucăți
	// de grindă / tijă ar domina mediana); suprapunerea panglicilor (de-a lungul ȘI pe transversală); rangurile aliniate =
	// fiecare rang la ≤ ½ S (S al perechii); rândul sărit = un rând al celuilalt strict între două rânduri consecutive (la
	// > ½ S de amândouă)
	struct Align { bool overlap = false, aligned = false, flip = false; int skipA = -1, skipB = -1; };
	auto alignOf = [&](const Group& A, const Geo& ga, const Group& B, const Geo& gb) {
		Align a;
		const double th = js::atan2(js::sin(2 * ga.th) + js::sin(2 * gb.th), js::cos(2 * ga.th) + js::cos(2 * gb.th)) / 2;
		std::array<UV, 5> RA, RB;
		double aLo = js::INF, aHi = -js::INF, bLo = js::INF, bHi = -js::INF;
		for (int k = 0; k < 5; k++) {
			RA[k] = uvOf(A.rows[k], th); RB[k] = uvOf(B.rows[k], th);
			aLo = js::min2(aLo, RA[k].lo); aHi = js::max2(aHi, RA[k].hi); bLo = js::min2(bLo, RB[k].lo); bHi = js::max2(bHi, RB[k].hi);
		}
		const double lo = js::max2(aLo, bLo), hi = js::min2(aHi, bHi);
		std::array<double, 5> va{}, vb{};
		for (int k = 0; k < 5; k++) { va[k] = medianOf(RA[k].v); vb[k] = medianOf(RB[k].v); }
		const double S = (ga.H + gb.H) / 8, tol = RANK_TOL * S;
		const double vaLo = js::min2(va[0], va[4]), vaHi = js::max2(va[0], va[4]), vbLo = js::min2(vb[0], vb[4]), vbHi = js::max2(vb[0], vb[4]);
		a.overlap = lo <= hi && js::max2(vaLo, vbLo) < js::min2(vaHi, vbHi);
		a.flip = (va[4] > va[0]) != (vb[4] > vb[0]);
		double off = 0;
		for (int k = 0; k < 5; k++) off = js::max2(off, js::abs(va[k] - vb[a.flip ? 4 - k : k]));
		a.aligned = off <= tol;
		for (int k = 0; k < 4; k++) for (int j = 0; j < 5; j++) {
			if (vb[j] > js::min2(va[k], va[k + 1]) + tol && vb[j] < js::max2(va[k], va[k + 1]) - tol) a.skipA = j;
			if (va[j] > js::min2(vb[k], vb[k + 1]) + tol && va[j] < js::max2(vb[k], vb[k + 1]) - tol) a.skipB = j;
		}
		return a;
	};
	// (2g, P4) coerența unui rând la creștere: o bucată z intră în rangul k doar dacă, oriunde se suprapune DE-A LUNGUL cu
	// o bucată a rangului k, cele două coincid pe transversală la ≤ ½ S (cadrul și S ale candidatului); fără suprapunere —
	// continuare peste un gol — regula nu spune nimic
	auto rowFits = [&](const Group& G, int k, int z) {
		if (G.rows[k].has(z)) return true;
		const Geo g = geoOf(G, 0);
		if (!(g.H > 0)) return true;
		const double tol = RANK_TOL * g.H / 4;
		ISet one;
		one.add(z);
		const UV Z = uvOf(one, g.th);
		for (int y : G.rows[k].v) {
			ISet oy;
			oy.add(y);
			const UV Y = uvOf(oy, g.th);
			const double lo = js::max2(Z.lo, Y.lo), hi = js::min2(Z.hi, Y.hi);
			if (!(lo <= hi)) continue;
			if (js::abs(medIn(Z, lo, hi) - medIn(Y, lo, hi)) > tol) return false;
		}
		return true;
	};
	auto joined = [&](const Group& G, const Prop& P, Rows& out) -> bool {
		const std::vector<int> rev(P.m.rbegin(), P.m.rend());
		for (const std::vector<int>* mp : {&P.m, &rev}) {
			const auto& m = *mp;
			bool skip = false;
			for (const auto& r : G.rows) if (r.has(P.w)) skip = true;
			for (int z : m) if (G.wit.has(z)) skip = true;
			if (skip) continue;
			bool otherRank = false; // aceeași trăsătură pe alt rang
			for (int k = 0; k < 5; k++) for (int j = 0; j < 5; j++) if (j != k && G.rows[j].has(m[k])) otherRank = true;
			if (otherRank) continue;
			bool anySame = false;
			for (int k = 0; k < 5; k++) if (G.rows[k].has(m[k])) anySame = true;
			if (!anySame) {
				ISet wit = G.wit;
				wit.add(P.w);
				bool all = true;
				for (int k = 0; k < 5 && all; k++) {
					Rows rows;
					for (int j = 0; j < 5; j++) { rows[j] = G.rows[j]; if (j != k) rows[j].add(m[j]); }
					std::vector<int> tmp;
					if (!path(m[k], [&](int y) { return G.rows[k].has(y); }, forbidFor(rows, k, wit.v), loose, tmp)) all = false;
				}
				if (!all) continue;
			}
			bool fits = true;
			for (int k = 0; k < 5 && fits; k++) if (!rowFits(G, k, m[k])) fits = false;
			if (!fits) continue;
			Rows rows;
			for (int k = 0; k < 5; k++) { rows[k] = G.rows[k]; rows[k].add(m[k]); }
			bool bad = false;
			for (int i = 0; i < 5 && !bad; i++) for (int j = i + 1; j < 5 && !bad; j++) for (int a : rows[i].v) {
				bool any = false;
				for (int b : rows[j].v) if (touch(a, b)) { any = true; break; }
				if (any) { bad = true; break; }
			}
			if (!bad) { out = rows; return true; }
		}
		return false;
	};
	for (const auto& P : props) {
		int gi = -1;
		Rows rows;
		for (size_t h = 0; h < groups.size(); h++) if (joined(groups[h], P, rows)) { gi = (int)h; break; }
		if (gi >= 0) { auto& G = groups[gi]; G.rows = rows; G.wit.add(P.w); G.props.push_back(P.w); }
		else {
			Group G;
			for (int k = 0; k < 5; k++) G.rows[k].add(P.m[k]);
			G.wit.add(P.w);
			G.props.push_back(P.w);
			groups.push_back(std::move(G));
		}
	}
	// 4. martorii (propunătorii + transversalele pure)
	auto witnessesOf = [&]() {
		std::vector<char> anyRow(N, 0);
		for (const auto& G : groups) for (const auto& r : G.rows) for (int z : r.v) anyRow[z] = 1;
		for (auto& G : groups) {
			G.witnesses = G.wit;
			std::vector<int> rankOf(N, -1);
			for (int k = 0; k < 5; k++) for (int z : G.rows[k].v) rankOf[z] = k;
			for (const auto& s : strokes) {
				if (s.closed || rankOf[s.id] >= 0 || G.witnesses.has(s.id) || seqs[s.id].empty()) continue;
				bool all = true;
				for (int z : seqs[s.id]) if (!anyRow[z]) { all = false; break; }
				if (!all) continue;
				std::vector<int> q;
				for (int z : seqs[s.id]) if (rankOf[z] >= 0 && (q.empty() || q.back() != rankOf[z])) q.push_back(rankOf[z]);
				std::vector<int> u = q;
				std::sort(u.begin(), u.end());
				u.erase(std::unique(u.begin(), u.end()), u.end());
				bool up = true, down = true;
				for (size_t i = 1; i < q.size(); i++) { if (!(q[i] > q[i - 1])) up = false; if (!(q[i] < q[i - 1])) down = false; }
				if (u.size() == 5 && (up || down)) G.witnesses.add(s.id);
			}
		}
		// (3) bara de sistem: o transversală cu ≥ 2 blocuri consecutive disjuncte, fiecare exact cele 5 ranguri ale unui
		// candidat COMPATIBIL, în ordine monotonă și fără altă atingere înăuntru, e martor pentru fiecare; cerneala dintre
		// blocuri și de la capete nu contează
		const double thP = consensus();
		std::vector<int> compat;
		for (size_t i = 0; i < groups.size(); i++) if (geoOf(groups[i], thP).ok) compat.push_back((int)i);
		if (compat.size() < 2) return;
		std::vector<std::vector<std::pair<int, int>>> rowsOf(N); // trăsătură → (candidat compatibil, rang)
		for (int gi : compat) for (int k = 0; k < 5; k++) for (int z : groups[gi].rows[k].v) rowsOf[z].push_back({gi, k});
		for (const auto& s : strokes) {
			if (s.closed || !rowsOf[s.id].empty()) continue;
			const auto& q = seqs[s.id];
			if (q.size() < 10) continue;
			struct Block { int g, a, b; };
			std::vector<Block> blocks;
			for (int gi : compat) {
				int a = -1, b = -1;
				for (int i = 0; i < (int)q.size(); i++) for (const auto& o : rowsOf[q[i]]) if (o.first == gi) { if (a < 0) a = i; b = i; }
				if (a < 0) continue;
				std::vector<int> rr;
				bool pure = true;
				for (int i = a; i <= b && pure; i++) {
					int r = -1;
					for (const auto& o : rowsOf[q[i]]) if (o.first == gi) r = o.second;
					if (r < 0) { pure = false; break; }
					if (rr.empty() || rr.back() != r) rr.push_back(r);
				}
				if (!pure || rr.size() != 5) continue;
				bool up = true, down = true;
				for (size_t i = 1; i < rr.size(); i++) { if (!(rr[i] > rr[i - 1])) up = false; if (!(rr[i] < rr[i - 1])) down = false; }
				if (up || down) blocks.push_back(Block{gi, a, b});
			}
			if (blocks.size() < 2) continue;
			bool disjoint = true;
			for (size_t i = 0; i < blocks.size(); i++) for (size_t j = i + 1; j < blocks.size(); j++) if (!(blocks[i].b < blocks[j].a || blocks[j].b < blocks[i].a)) disjoint = false;
			if (!disjoint) continue;
			for (const auto& B : blocks) groups[B.g].witnesses.add(s.id);
		}
	};
	witnessesOf();
	auto valid = [](const Group& G) { return G.witnesses.size() >= 2; };
	// (2) unirea rang cu rang: doi candidați compatibili (valizi sau cu un martor) cu toate rangurile aliniate la ≤ ½ S devin
	// unul — rândurile reunite, propunătorii adunați —, dacă nicio trăsătură nu ajunge pe două ranguri, rândurile de ranguri
	// diferite nu se ating și unirea rămâne compatibilă
	auto mergeAligned = [&]() {
		const double thP = consensus();
		std::vector<Geo> gg(groups.size());
		for (size_t i = 0; i < groups.size(); i++) gg[i] = geoOf(groups[i], thP);
		std::vector<char> dead(groups.size(), 0);
		bool any = false;
		for (size_t i = 0; i < groups.size(); i++) {
			if (dead[i] || !gg[i].ok) continue;
			for (size_t j = i + 1; j < groups.size(); j++) {
				if (dead[j] || !gg[j].ok) continue;
				const Align a = alignOf(groups[i], gg[i], groups[j], gg[j]);
				if (!a.aligned) continue;
				Rows rows = groups[i].rows;
				bool bad = false;
				for (int k = 0; k < 5 && !bad; k++) for (int z : groups[j].rows[a.flip ? 4 - k : k].v) {
					for (int o = 0; o < 5; o++) if (o != k && rows[o].has(z)) bad = true;
					rows[k].add(z);
				}
				for (int i2 = 0; i2 < 5 && !bad; i2++) for (int j2 = i2 + 1; j2 < 5 && !bad; j2++) for (int x : rows[i2].v) {
					for (int y : rows[j2].v) if (touch(x, y)) { bad = true; break; }
					if (bad) break;
				}
				if (bad) continue;
				Group M = groups[i];
				M.rows = rows;
				for (int z : groups[j].wit.v) M.wit.add(z);
				for (int p : groups[j].props) M.props.push_back(p);
				const Geo gm = geoOf(M, thP);
				if (!gm.ok) continue;
				groups[i] = std::move(M); gg[i] = gm; dead[j] = 1; any = true;
			}
		}
		if (!any) return;
		std::vector<Group> keep;
		for (size_t i = 0; i < groups.size(); i++) if (!dead[i]) keep.push_back(std::move(groups[i]));
		groups = std::move(keep);
		witnessesOf();
	};
	// (1a) compatibilitatea: un candidat valid INCOMPATIBIL nu blochează extinderea altora (nu intră în `role`), nu se extinde
	// și nu intră în conflicte; e expus (portative-incompatibile)
	std::vector<char> geoOk(groups.size(), 1);
	auto refreshGeo = [&]() {
		geoOk.assign(groups.size(), 1);
		const double thP = consensus();
		for (size_t i = 0; i < groups.size(); i++) geoOk[i] = geoOf(groups[i], thP).ok ? 1 : 0;
	};
	mergeAligned();
	// (W3, pilotul P5-STEMS, aprobat 2026-12-11) martorii conduși de bandă: pe candidații compatibili NEVALIZI, o transversală
	// t (deschisă, nu rând) devine martor dacă secvența atingerilor ei trece monoton prin cele 5 ranguri ale unui candidat
	// (regula 4) — sau, ca bară de sistem, prin ≥ 2 blocuri disjuncte de câte 5 ranguri ale unor candidați compatibili
	// (regula 3) — când fiecare trăsătură atinsă e un rând al candidatului sau o BUCATĂ DIN BANDĂ: deschisă, nici rând nici
	// martor al vreunui candidat compatibil, cu toată cerneala la ≤ ½ S de exact un rang al exact unui candidat compatibil
	// nevalid (rangul = dreapta de direcție θ a candidatului la mediana transversală a rangului: modelul din alignOf).
	// Doar candidații COMPATIBILI ocupă trăsături. Bucățile din bandă intră în rânduri (garda 2g, rowFits); validarea rămâne
	// witnessesOf (≥ 2 martori), neschimbată. Incidență și ordine în cadrul θ, adimensional (decizia §3 pentru Stratul 2).
	for (int round = 0;; round++) {
		// (gardă: fiecare rundă care continuă adaugă ≥ 1 bucată unui rând; nu e un prag de identitate)
		if (round > 4 * N + 4) throw std::runtime_error("staffCore W3: martorii conduși de bandă nu ajung la un punct fix");
		refreshGeo();
		const double thP = consensus();
		std::vector<int> C; // candidații compatibili
		for (size_t gi = 0; gi < groups.size(); gi++) if (geoOk[gi]) C.push_back((int)gi);
		bool anyOpen = false;
		for (int gi : C) if (!valid(groups[gi])) anyOpen = true;
		if (!anyOpen) break;
		std::vector<char> rowAny(N, 0), owned(N, 0);
		for (int gi : C) {
			const auto& G = groups[gi];
			for (const auto& r : G.rows) for (int z : r.v) { rowAny[z] = 1; owned[z] = 1; }
			for (int z : G.witnesses.v) owned[z] = 1;
		}
		struct RG { double th = 0, S = 0; std::array<double, 5> vm{}; bool open = false; };
		std::vector<RG> rg(C.size());
		for (size_t c = 0; c < C.size(); c++) {
			const Geo g = geoOf(groups[C[c]], thP);
			rg[c].th = g.th; rg[c].S = g.H / 4; rg[c].open = !valid(groups[C[c]]);
			for (int k = 0; k < 5; k++) rg[c].vm[k] = medianOf(uvOf(groups[C[c]].rows[k], g.th).v);
		}
		std::vector<std::pair<int, int>> own(N, {-1, -1}); // trăsătura → (candidat din C, rang)
		std::vector<char> isBand(N, 0);
		for (const auto& s : strokes) {
			if (owned[s.id] || s.closed || s.ends.size() != 2 || spts[s.id].empty()) continue;
			int hc = -1, hk = -1, hits = 0;
			for (size_t c = 0; c < C.size() && hits < 2; c++) {
				if (!rg[c].open || !(rg[c].S > 0)) continue;
				const double dx = js::cos(rg[c].th), dy = js::sin(rg[c].th), tol = RANK_TOL * rg[c].S;
				for (int k = 0; k < 5; k++) {
					bool in = true;
					for (const auto& q : spts[s.id]) { const double v = -q[0] * dy + q[1] * dx; if (!(js::abs(v - rg[c].vm[k]) <= tol)) { in = false; break; } }
					if (in) { hits++; hc = (int)c; hk = k; }
				}
			}
			if (hits == 1) { own[s.id] = {hc, hk}; isBand[s.id] = 1; }
		}
		for (size_t c = 0; c < C.size(); c++) for (int k = 0; k < 5; k++) for (int z : groups[C[c]].rows[k].v) own[z] = {(int)c, k};
		auto mono5 = [](const std::vector<int>& rq) {
			if (rq.size() != 5) return false;
			bool up = true, dn = true;
			for (size_t i = 1; i < rq.size(); i++) { if (!(rq[i] > rq[i - 1])) up = false; if (!(rq[i] < rq[i - 1])) dn = false; }
			return up || dn;
		};
		std::vector<std::vector<std::pair<int, int>>> add(C.size());
		for (const auto& t : strokes) {
			if (t.closed || rowAny[t.id] || isBand[t.id]) continue;
			const auto& q = seqs[t.id];
			if (q.empty()) continue;
			// regula 4
			{
				bool all = true;
				for (int z : q) if (own[z].first < 0 || own[z].first != own[q[0]].first) { all = false; break; }
				const int c = all ? own[q[0]].first : -1;
				if (c >= 0 && rg[c].open && !groups[C[c]].witnesses.has(t.id)) {
					std::vector<int> rq;
					for (int z : q) if (rq.empty() || rq.back() != own[z].second) rq.push_back(own[z].second);
					if (mono5(rq)) for (int z : q) if (isBand[z]) add[c].push_back({z, own[z].second});
				}
			}
			// regula 3 (bara de sistem)
			if (q.size() < 10) continue;
			struct Block { int c, a, b; };
			std::vector<Block> blocks;
			for (size_t c = 0; c < C.size(); c++) {
				int a = -1, b = -1;
				for (int i = 0; i < (int)q.size(); i++) if (own[q[i]].first == (int)c) { if (a < 0) a = i; b = i; }
				if (a < 0) continue;
				bool pure = true;
				std::vector<int> rq;
				for (int i = a; i <= b; i++) {
					if (own[q[i]].first != (int)c) { pure = false; break; }
					if (rq.empty() || rq.back() != own[q[i]].second) rq.push_back(own[q[i]].second);
				}
				if (pure && mono5(rq)) blocks.push_back(Block{(int)c, a, b});
			}
			if (blocks.size() < 2) continue;
			for (const auto& B : blocks) if (rg[B.c].open) for (int i = B.a; i <= B.b; i++) if (isBand[q[i]]) add[B.c].push_back({q[i], own[q[i]].second});
		}
		bool grewW = false;
		for (size_t c = 0; c < C.size(); c++) {
			auto& G = groups[C[c]];
			for (const auto& zk : add[c]) {
				bool elsewhere = false;
				for (int k = 0; k < 5; k++) if (k != zk.second && G.rows[k].has(zk.first)) elsewhere = true;
				if (elsewhere || G.rows[zk.second].has(zk.first) || !rowFits(G, zk.second, zk.first)) continue;
				G.rows[zk.second].add(zk.first);
				grewW = true;
			}
		}
		if (!grewW) break;
		witnessesOf();
		mergeAligned();
	}
	// 5. extinderea portativelor valide prin ferestrele altor trăsături
	for (bool changed = true; changed;) {
		changed = false;
		refreshGeo();
		std::vector<char> role(N, 0);
		for (size_t gi = 0; gi < groups.size(); gi++) { const auto& G = groups[gi]; if (valid(G) && geoOk[gi]) { for (const auto& r : G.rows) for (int z : r.v) role[z] = 1; for (int z : G.witnesses.v) role[z] = 1; } }
		for (const auto& W : strokes) {
			const auto& q = seqs[W.id];
			if (W.closed || q.size() < 5) continue;
			// (atinse doar într-un capăt al lui W în care se termină și ele: nu sunt traversate de W)
			std::unordered_map<int, std::vector<int>> at;
			for (int n : W.nodes) for (int z : strokesAt[n]) if (z != W.id) at[z].push_back(n);
			auto endOnly = [&](int z) {
				for (int n : at[z]) if (!contains(W.ends, n) || !contains(strokes[z].ends, n)) return false;
				return true;
			};
			for (size_t gi = 0; gi < groups.size(); gi++) {
				auto& G = groups[gi];
				if (!valid(G) || !geoOk[gi]) continue;
				bool inRow = false;
				for (const auto& r : G.rows) if (r.has(W.id)) inRow = true;
				if (inRow) continue;
				for (size_t i = 0; i + 5 <= q.size(); i++) {
					if (!apart(&q[i], 5)) continue;
					const std::vector<int> fw(q.begin() + i, q.begin() + i + 5), bw(fw.rbegin(), fw.rend());
					for (const std::vector<int>* mp : {&fw, &bw}) {
						const auto& m = *mp;
						int known = 0;
						for (int k = 0; k < 5; k++) if (G.rows[k].has(m[k])) known++;
						if (known < 2) continue;
						bool clash = false;
						for (int k = 0; k < 5; k++) if (!G.rows[k].has(m[k]) && role[m[k]]) clash = true;
						if (clash) continue;
						auto rk = [&](int z) {
							for (int j = 0; j < 5; j++) if (m[j] == z) return j;
							for (int k = 0; k < 5; k++) if (G.rows[k].has(z)) return k;
							return -1;
						};
						std::vector<int> rr;
						for (int z : q) { const int r = rk(z); if (r >= 0 && (rr.empty() || rr.back() != r)) rr.push_back(r); }
						bool up = true, down = true;
						for (size_t i2 = 1; i2 < rr.size(); i2++) { if (!(rr[i2] > rr[i2 - 1])) up = false; if (!(rr[i2] < rr[i2 - 1])) down = false; }
						if (!up && !down) continue;
						bool fits = true;
						for (int k = 0; k < 5 && fits; k++) if (!G.rows[k].has(m[k]) && !endOnly(m[k]) && !rowFits(G, k, m[k])) fits = false;
						if (!fits) continue;
						for (int k = 0; k < 5; k++) { const int z = m[k]; if (!G.rows[k].has(z) && !endOnly(z)) { G.rows[k].add(z); role[z] = 1; changed = true; } }
					}
				}
			}
		}
		// (linia întreruptă de o trăsătură Z: o bucată a rândului k se termină pe Z în nodul a, iar Y se termină pe Z în
		//  același nod — dacă Z e martor — sau în nodul vecin al lui a pe Z; Y continuă rândul dacă e singura acolo și nu
		//  atinge alt rang)
		for (size_t gi = 0; gi < groups.size(); gi++) {
			auto& G = groups[gi];
			if (!valid(G) || !geoOk[gi]) continue;
			for (const auto& Z : strokes) {
				bool inRow = false;
				for (const auto& r : G.rows) if (r.has(Z.id)) inRow = true;
				if (inRow) continue;
				auto endsAt = [&](int n) {
					std::vector<int> out;
					for (int y : strokesAt[n]) if (y != Z.id && !strokes[y].closed && contains(strokes[y].ends, n)) out.push_back(y);
					return out;
				};
				auto through = [&](int n) { return n >= 0 && !contains(Z.ends, n); }; // (Z trece prin nod; în capătul ei nu taie nimic)
				for (size_t i = 0; i < Z.nodes.size(); i++) {
					const int a = Z.nodes[i];
					if (!through(a)) continue;
					const std::vector<int> ea = endsAt(a);
					int k = -1;
					for (int kk = 0; kk < 5 && k < 0; kk++) for (int x : ea) if (G.rows[kk].has(x)) { k = kk; break; }
					if (k < 0) continue;
					const std::vector<char> f = forbidFor(G.rows, k, G.witnesses.v);
					std::vector<int> bs;
					if (G.witnesses.has(Z.id)) bs.push_back(a);
					const int prv = i > 0 ? Z.nodes[i - 1] : -1, nxt = i + 1 < Z.nodes.size() ? Z.nodes[i + 1] : -1;
					for (int b : {prv, nxt}) if (through(b) && b != a) bs.push_back(b);
					for (int b : bs) {
						std::vector<int> ys;
						for (int y : endsAt(b)) if (!G.rows[k].has(y)) ys.push_back(y);
						if (ys.size() == 1 && !role[ys[0]] && !f[ys[0]] && rowFits(G, k, ys[0])) { G.rows[k].add(ys[0]); role[ys[0]] = 1; changed = true; }
					}
				}
			}
		}
		if (changed) witnessesOf();
	}
	// 6. bucățile dintre două bucăți ale aceluiași rând, legate capăt–capăt
	refreshGeo();
	for (size_t gi = 0; gi < groups.size(); gi++) {
		auto& G = groups[gi];
		if (!valid(G) || !geoOk[gi]) continue;
		for (int k = 0; k < 5; k++) for (bool again = true; again;) {
			again = false;
			const std::vector<int> r = G.rows[k].v;
			const std::vector<char> f = forbidFor(G.rows, k, G.witnesses.v);
			for (size_t i = 1; i < r.size(); i++) {
				std::vector<int> p;
				const int target = r[i];
				if (path(r[0], [&](int y) { return y == target; }, f, strict, p)) {
					bool fits = true;
					for (int z : p) if (!rowFits(G, k, z)) fits = false;
					if (fits) for (int z : p) if (G.rows[k].add(z)) again = true;
				}
			}
		}
	}
	witnessesOf();
	mergeAligned();
	refreshGeo();
	// 7. validarea și conflictele (D12 iii). La conflict — și numai acolo (D-M2: infirmarea nu e un criteriu de identitate) —
	//    un candidat infirmat de cerneală cade singur:
	//    (separarea)   rândurile unui portativ sunt ordonate: rangul k separă rangurile k − 1 și k + 1, deci o trăsătură care,
	//                  în ordinea atingerilor ei, trece de la rangul r la rangul r ± 2 fără rangul dintre ele îl infirmă;
	//    (continuarea) un rând trece printr-un cap: dacă o bucată a rangului k se termină pe o masă, altă bucată a aceluiași
	//                  rang se termină tot pe ea (o tijă se termină în cap și nu continuă) — altfel candidatul e infirmat.
	//    (rândul sărit, 1b) doi candidați compatibili pe aceeași panglică — suprapuși de-a lungul ȘI pe transversală — cu
	//                  rangurile nealiniate (> ½ S) sunt în conflict și fără trăsătură comună; dacă un rând al unuia stă strict
	//                  între două rânduri consecutive ale celuilalt (la > ½ S de amândouă), acela sare o linie: e infirmat.
	//    Doi candidați neinfirmați în conflict se exclud amândoi și se expun (portative-în-conflict), ca până acum; un candidat
	//    infirmat cade (și când celălalt e infirmat și el). Starea fiecăruia se calculează o dată, înaintea perechilor:
	//    rezultatul nu depinde de ordinea lor. Numai candidații valizi ȘI compatibili (1a) intră aici.
	StaffCore out;
	std::vector<int> ok;
	for (size_t i = 0; i < groups.size(); i++) if (valid(groups[i]) && geoOk[i]) ok.push_back((int)i);
	std::vector<char> bad(groups.size(), 0);
	auto rowsJV = [&](const Group& G) { std::vector<JV> a; for (const auto& r : G.rows) a.push_back(jints(sortedInts(r.v))); return jarr(a); };
	// (1a) candidații valizi incompatibili: expuși cu mărimile măsurate (nu intră în conflicte, nu blochează pe nimeni)
	const double thPage = consensus();
	std::vector<Geo> geo(groups.size());
	for (size_t i = 0; i < groups.size(); i++) geo[i] = geoOf(groups[i], thPage);
	for (size_t i = 0; i < groups.size(); i++) {
		if (!valid(groups[i]) || geoOk[i]) continue;
		const Geo& g = geo[i];
		std::vector<std::pair<std::string, JV>> kv{{"kind", jstr("portative-incompatibile")}, {"rows", rowsJV(groups[i])}, {"witnesses", jints(sortedInts(groups[i].witnesses.v))}, {"ordered", jnum(g.ordered ? 1 : 0)}};
		if (std::isfinite(g.E)) kv.push_back({"E", jnum(g.E)});
		kv.push_back({"parDeg", jnum(g.par / DEGR)});
		kv.push_back({"consDeg", jnum(g.cons / DEGR)});
		if (g.shift >= 0) {
			kv.push_back({"decalat", jnum(g.shift)});
			kv.push_back({"by", jnum(g.shiftBy)});
			kv.push_back({"note", jstr("candidat valid incompatibil (§3, Stratul 2): fereastră decalată — cerneala paralelă de pe locul unui al 6-lea rând, dincolo de rândul extrem `decalat` (0 sau 4), acoperă rândul extrem opus: cele 5 rânduri sunt o fereastră dintr-o stivă de 6")});
		} else kv.push_back({"note", jstr("candidat valid incompatibil geometric (§3, Stratul 2): rânduri neordonate sau intervale inegale (E > 3), rânduri neparalele (> 8°) sau direcție străină paginii (> 6°)")});
		out.signals.push_back(jobj(kv));
	}
	struct Refute { int by = -1; const char* rule = ""; };
	auto refuted = [&](const Group& G) -> Refute {
		std::vector<int> rk(N, -1);
		for (int k = 0; k < 5; k++) for (int z : G.rows[k].v) rk[z] = k;
		for (int k = 0; k < 5; k++) for (int z : G.rows[k].v) for (int n : strokes[z].ends) for (int m : nodes[n].masses) {
			bool cont = false;
			for (int z2 : G.rows[k].v) if (z2 != z) for (int n2 : strokes[z2].ends) for (int m2 : nodes[n2].masses) if (m2 == m) cont = true;
			if (!cont) return Refute{z, "continuare"};
		}
		for (const auto& s : strokes) {
			if (rk[s.id] >= 0) continue;
			int last = -1;
			for (int z : seqs[s.id]) {
				const int r = rk[z];
				if (r < 0) continue;
				if (last >= 0 && (r - last >= 2 || last - r >= 2)) return Refute{s.id, "separare"};
				last = r;
			}
		}
		return Refute{};
	};
	struct Clash { int a, b; std::vector<int> shared; };
	std::vector<Clash> clashes;
	std::vector<int> skipBy(groups.size(), -1); // (1b) candidat → o trăsătură a rândului celuilalt dintre două rânduri ale lui
	for (size_t i = 0; i < ok.size(); i++) for (size_t j = i + 1; j < ok.size(); j++) {
		const Group &A = groups[ok[i]], &B = groups[ok[j]];
		ISet rowsA, rowsB;
		for (const auto& r : A.rows) for (int z : r.v) rowsA.add(z);
		for (const auto& r : B.rows) for (int z : r.v) rowsB.add(z);
		std::vector<int> shared;
		for (int z : rowsA.v) if (rowsB.has(z) || B.witnesses.has(z)) shared.push_back(z);
		for (int z : rowsB.v) if (A.witnesses.has(z)) shared.push_back(z);
		// (1b) aceeași panglică (suprapuse de-a lungul ȘI pe transversală) cu rangurile nealiniate = conflict, și fără trăsătură
		// comună; un rând al unuia strict între două rânduri consecutive ale celuilalt = acela sare o linie (infirmat)
		bool ribbon = false;
		const Align al = alignOf(A, geo[ok[i]], B, geo[ok[j]]);
		if (al.overlap && !al.aligned) {
			ribbon = true;
			if (al.skipA >= 0 && skipBy[ok[i]] < 0) skipBy[ok[i]] = B.rows[al.skipA].v[0];
			if (al.skipB >= 0 && skipBy[ok[j]] < 0) skipBy[ok[j]] = A.rows[al.skipB].v[0];
		}
		if (!shared.empty() || ribbon) clashes.push_back(Clash{ok[i], ok[j], shared});
	}
	std::vector<Refute> ref(groups.size());
	std::vector<char> clashed(groups.size(), 0);
	for (const auto& C : clashes) clashed[C.a] = clashed[C.b] = 1;
	for (size_t gi = 0; gi < groups.size(); gi++) if (clashed[gi]) {
		ref[gi] = refuted(groups[gi]);
		if (ref[gi].by < 0 && skipBy[gi] >= 0) ref[gi] = Refute{skipBy[gi], "rând-sărit"};
	}
	// (componentele de conflicte: barele comune leagă candidații portativelor unui sistem — un singur semnal agregat pe
	//  componentă, nu câte unul pe candidat infirmat)
	std::vector<int> cpar(groups.size());
	for (size_t gi = 0; gi < cpar.size(); gi++) cpar[gi] = (int)gi;
	auto croot = [&](int x) { while (cpar[x] != x) { cpar[x] = cpar[cpar[x]]; x = cpar[x]; } return x; };
	std::map<int, ISet> refutedStrokes; // componentă → trăsăturile comune ale conflictelor cu un candidat infirmat
	for (const auto& C : clashes) {
		cpar[croot(C.a)] = croot(C.b);
		const bool ra = ref[C.a].by >= 0, rb = ref[C.b].by >= 0;
		if (ra) bad[C.a] = 1;
		if (rb) bad[C.b] = 1;
		if (ra || rb) continue;
		bad[C.a] = 1; bad[C.b] = 1;
		ISet u;
		for (int z : C.shared) u.add(z);
		std::vector<JV> cands;
		for (const Group* G : {&groups[C.a], &groups[C.b]}) cands.push_back(jobj({{"rows", rowsJV(*G)}, {"witnesses", jints(sortedInts(G->witnesses.v))}}));
		out.signals.push_back(jobj({{"kind", jstr("portative-în-conflict")}, {"candidates", jarr(cands)}, {"strokes", jints(sortedInts(u.v))}}));
	}
	for (const auto& C : clashes) if (ref[C.a].by >= 0 || ref[C.b].by >= 0) for (int z : C.shared) refutedStrokes[croot(C.a)].add(z);
	std::map<int, std::vector<int>> refutedOf; // componentă → candidații infirmați, în ordinea lor
	for (int gi : ok) if (ref[gi].by >= 0) refutedOf[croot(gi)].push_back(gi);
	for (const auto& kv : refutedOf) {
		std::vector<JV> cands;
		for (int gi : kv.second) cands.push_back(jobj({{"rows", rowsJV(groups[gi])}, {"witnesses", jints(sortedInts(groups[gi].witnesses.v))}, {"by", jnum(ref[gi].by)}, {"rule", jstr(ref[gi].rule)}}));
		out.signals.push_back(jobj({{"kind", jstr("portative-infirmate")}, {"count", jnum((int)kv.second.size())}, {"candidates", jarr(cands)}, {"strokes", jints(sortedInts(refutedStrokes[kv.first].v))},
			{"note", jstr("candidați în conflict infirmați de cerneală: o trăsătură sare peste un rând (separare), un rând se oprește într-un cap fără să continue (continuare) sau un rând al celuilalt candidat stă între două rânduri consecutive ale lui (rând-sărit)")}}));
	}
	std::vector<char> roleOk(N, 0);
	for (int gi : ok) { for (const auto& r : groups[gi].rows) for (int z : r.v) roleOk[z] = 1; for (int z : groups[gi].witnesses.v) roleOk[z] = 1; }
	for (const auto& G : groups) {
		if (valid(G)) continue;
		bool touched = false;
		for (const auto& r : G.rows) for (int z : r.v) if (roleOk[z]) touched = true;
		for (int z : G.witnesses.v) if (roleOk[z]) touched = true;
		if (touched) continue;
		out.signals.push_back(jobj({{"kind", jstr("portativ-nedetectabil")}, {"rows", rowsJV(G)}, {"witnesses", jints(sortedInts(G.witnesses.v))}, {"note", jstr("un singur martor (D7, D12 ii)")}}));
	}
	for (int gi : ok) {
		if (bad[gi]) continue;
		if (contested) contested->push_back(ref[gi].by >= 0 || (!clashed[gi] && refuted(groups[gi]).by >= 0) ? 1 : 0);
		CoreStaff St;
		for (int k = 0; k < 5; k++) St.rows[k] = sortedInts(groups[gi].rows[k].v);
		St.witnesses = sortedInts(groups[gi].witnesses.v);
		St.proposers = groups[gi].props;
		out.staves.push_back(std::move(St));
	}
	// (contradicție expusă, nu rezolvată: o bucată de rând care atinge o bucată a altui rang — „himera” din Stratul 1)
	for (const auto& St : out.staves) for (int i = 0; i < 5; i++) for (int j = i + 1; j < 5; j++) for (int a : St.rows[i]) for (int b : St.rows[j]) if (touch(a, b))
		out.signals.push_back(jobj({{"kind", jstr("rânduri-atinse")}, {"strokes", jints({a, b})}, {"note", jstr("două rânduri ale aceluiași portativ se ating")}}));
	return out;
}

// Etapa A = regula de până acum. Etapa B (M1, D-M1) rulează DOAR dacă există un lanț de 5k atingeri (k ≥ 2) fără niciun
// membru explicat de Etapa A — rând sau martor al unui portativ al ei pe care cerneala NU-l infirmă — bara comună a unui
// sistem pe care Etapa A nu-l vede; altfel ieșirea e exact a Etapei A. (Un portativ al Etapei A infirmat de cerneală nu
// explică un lanț: e dualul D12 al barelor comune și al tijelor, nevăzut în conflict doar pentru că portativele adevărate
// lipsesc din Etapa A. Infirmarea e aici doar declanșatorul Etapei B; identitatea rămâne a lui D12 și a conflictului.)
StaffCore staffCore(const Topo& T) {
	std::vector<char> contested;
	StaffCore A = staffCoreImpl(T, nullptr, &contested);
	std::vector<char> gate(T.strokes.size(), 0);
	for (size_t i = 0; i < A.staves.size(); i++) {
		if (contested[i]) continue;
		const auto& St = A.staves[i];
		for (const auto& r : St.rows) for (int z : r) gate[z] = 1;
		for (int z : St.witnesses) gate[z] = 1;
	}
	for (const auto& s : T.strokes) {
		if (s.closed) continue;
		const std::vector<int> q = touchSeq(T, s);
		if (q.size() < 10 || q.size() % 5 != 0) continue;
		bool explained = false;
		for (int z : q) if (gate[z]) explained = true;
		if (!explained) return staffCoreImpl(T, &gate, nullptr);
	}
	return A;
}

// Geometria portativelor găsite în graf — DOAR pentru ieșire (u, v, S) și ORDINE; nicio decizie de identitate.
StaffGeom staffGeometry(const Topo& T, const StaffCore& SC, const std::vector<lines::LineP>& lines) {
	const auto& strokes = T.strokes;
	const auto& edges = T.g->edges;
	std::unordered_map<int, const lines::Line*> byId;
	for (const auto& L : lines) byId.emplace(L->id, L.get()); // (Map: ultimul id câștigă; id-urile sunt unice)
	auto ptsOf = [&](const std::vector<int>& zs) {
		std::vector<Pair> p;
		for (int z : zs) for (int e : strokes[z].edges) for (const auto& q : edges[e].points) p.push_back(q);
		return p;
	};
	double sx = 0, sy = 0;
	for (const auto& St : SC.staves) for (const auto& r : St.rows) {
		const auto p = ptsOf(r);
		if (p.size() < 2) continue;
		double mx = 0, my = 0;
		for (const auto& q : p) { mx += q[0]; my += q[1]; }
		mx /= p.size(); my /= p.size();
		double xx = 0, yy = 0, xy = 0;
		for (const auto& q : p) { const double dx = q[0] - mx, dy = q[1] - my; xx += dx * dx; yy += dy * dy; xy += (q[0] - mx) * (q[1] - my); }
		const double a2 = js::atan2(2 * xy, xx - yy);
		sx += p.size() * js::cos(a2); sy += p.size() * js::sin(a2);
	}
	// (convenția axei: d0 spre dreapta imaginii, θ în (−90°, 90°] — doar alegerea sensului de coordonate)
	StaffGeom G;
	double th = js::atan2(sy, sx) / 2;
	if (th <= -js::PI / 2) th += js::PI;
	G.th = th;
	G.d0 = {{js::cos(th), js::sin(th)}};
	G.n0 = {{-G.d0[1], G.d0[0]}};
	const auto d0 = G.d0, n0 = G.n0;
	// primitivele rândurilor: stăpâna celor mai multe muchii ale rândului, mai mult decât în rest, necuprinsă în alta
	std::vector<RowRef> rankOf(strokes.size());
	for (size_t k = 0; k < SC.staves.size(); k++) for (int j = 0; j < 5; j++) for (int z : SC.staves[k].rows[j]) rankOf[z] = RowRef{(int)k, j};
	struct RowKey { int id, staff, row; bool operator==(const RowKey& o) const { return id == o.id && staff == o.staff && row == o.row; } };
	struct RowKeyHash { size_t operator()(const RowKey& k) const { return std::hash<long long>()(((long long)k.id << 24) ^ ((long long)k.staff << 4) ^ k.row); } };
	js::OMap<RowKey, double, RowKeyHash> onRow;
	std::unordered_map<int, double> offRow;
	std::unordered_map<int, std::unordered_set<int>> edgesOfPrim;
	for (const auto& s : strokes) for (int e : s.edges) {
		const double L = js::orv(edges[e].length, 0);
		const RowRef R = rankOf[s.id];
		const auto& ids = edges[e].lineIds;
		if (ids.empty()) continue;
		for (int id : ids) edgesOfPrim[id].insert(e);
		if (R.staff < 0) { auto it = offRow.find(ids[0]); offRow[ids[0]] = (it == offRow.end() ? 0 : js::orv(it->second, 0)) + L; continue; }
		double& w = onRow.at(RowKey{ids[0], R.staff, R.row});
		w = js::orv(w, 0) + L;
	}
	struct Best { double w; int staff, row; };
	js::OMap<int, Best> best;
	for (const auto& kv : onRow.items) {
		const Best* b = best.get(kv.first.id);
		if (!b || kv.second > b->w) best.set(kv.first.id, Best{kv.second, kv.first.staff, kv.first.row});
	}
	std::vector<std::pair<int, Best>> cand;
	for (const auto& kv : best.items) { auto it = offRow.find(kv.first); const double off = it == offRow.end() ? 0 : js::orv(it->second, 0); if (kv.second.w > off) cand.push_back(kv); }
	js::OMap<int, RowRef> rowOf;
	for (const auto& c : cand) {
		const auto& E = edgesOfPrim[c.first];
		bool inside = false;
		for (const auto& c2 : cand) {
			if (c2.first == c.first || c2.second.staff != c.second.staff || c2.second.row != c.second.row) continue;
			const auto& E2 = edgesOfPrim[c2.first];
			if (!(E2.size() > E.size())) continue;
			bool all = true;
			for (int e : E) if (!E2.count(e)) { all = false; break; }
			if (all) { inside = true; break; }
		}
		if (!inside) rowOf.set(c.first, RowRef{c.second.staff, c.second.row});
	}
	for (size_t k = 0; k < SC.staves.size(); k++) {
		const auto& St = SC.staves[k];
		GStaff out;
		for (int j = 0; j < 5; j++) {
			const auto& r = St.rows[j];
			std::vector<Pair> p;
			for (const auto& q : ptsOf(r)) p.push_back(Pair{{q[0] * d0[0] + q[1] * d0[1], q[0] * n0[0] + q[1] * n0[1]}});
			double su = 0, sv = 0, suu = 0, suv = 0;
			for (const auto& q : p) { su += q[0]; sv += q[1]; suu += q[0] * q[0]; suv += q[0] * q[1]; }
			const double n = p.empty() ? 1 : (double)p.size(), den = n * suu - su * su, b = js::abs(den) > 1e-9 ? (n * suv - su * sv) / den : 0, a = (sv - b * su) / n;
			std::vector<int> ids;
			for (const auto& kv : rowOf.items) if (kv.second.staff == (int)k && kv.second.row == j) ids.push_back(kv.first);
			ids = sortedInts(ids);
			// (grosimea rândului: mediana grosimilor primitivelor lui, ponderată cu lungimea — doar pentru ieșire)
			std::vector<const lines::Line*> ps;
			for (int id : ids) { auto it = byId.find(id); if (it != byId.end() && it->second->thickness > 0) ps.push_back(it->second); }
			js::sortBy(ps, [](const lines::Line* P, const lines::Line* Q) { return P->thickness - Q->thickness; });
			double tot = 0;
			for (const auto* L : ps) tot = tot + js::orv(L->length, 0);
			double acc = 0, t = ps.empty() ? 0 : ps.back()->thickness;
			for (const auto* L : ps) { acc += js::orv(L->length, 0); if (acc >= tot / 2) { t = L->thickness; break; } }
			// (întinderea rândului: capetele măsurate ale primitivelor lui, altfel din trăsături)
			std::vector<double> us;
			if (!ps.empty()) { for (const auto* L : ps) { Pair e0, e1; if (endsOf(*L, e0, e1)) { us.push_back(e0[0] * d0[0] + e0[1] * d0[1]); us.push_back(e1[0] * d0[0] + e1[1] * d0[1]); } } }
			else for (const auto& q : p) us.push_back(q[0]);
			GRow R;
			R.a = a; R.b = b; R.u0 = js::minOf(us); R.u1 = js::maxOf(us); R.t = t; R.ids = ids; R.strokes = r;
			out.rows.push_back(std::move(R));
		}
		std::vector<double> u0s, u1s;
		for (const auto& R : out.rows) { u0s.push_back(R.u0); u1s.push_back(R.u1); }
		out.U0 = median(u0s); out.U1 = median(u1s);
		const double um = (out.U0 + out.U1) / 2;
		if (out.rows[0].a + out.rows[0].b * um > out.rows[4].a + out.rows[4].b * um) std::reverse(out.rows.begin(), out.rows.end()); // (rangurile în ordinea normalei)
		std::vector<double> gaps, ts, bs;
		for (int j = 1; j <= 4; j++) gaps.push_back((out.rows[j].a + out.rows[j].b * um) - (out.rows[j - 1].a + out.rows[j - 1].b * um));
		for (const auto& R : out.rows) { ts.push_back(R.t); bs.push_back(R.b); }
		out.S = median(gaps); out.thickness = median(ts); out.slope = median(bs);
		out.witnesses = St.witnesses;
		out.mid = out.rows[2].a + out.rows[2].b * um;
		G.staves.push_back(std::move(out));
	}
	js::sortBy(G.staves, [](const GStaff& A, const GStaff& B) { return A.mid - B.mid; });
	G.rowOfStroke.assign(strokes.size(), RowRef{});
	for (size_t k = 0; k < G.staves.size(); k++) for (int j = 0; j < (int)G.staves[k].rows.size(); j++) for (int z : G.staves[k].rows[j].strokes) G.rowOfStroke[z] = RowRef{(int)k, j};
	for (size_t k = 0; k < G.staves.size(); k++) for (int j = 0; j < (int)G.staves[k].rows.size(); j++) for (int id : G.staves[k].rows[j].ids) G.rowOf.set(id, RowRef{(int)k, j});
	return G;
}

} // namespace relations
