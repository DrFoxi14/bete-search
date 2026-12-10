// IDSR · port C++17 · relations.js strokeIndex (Pasul 2.0): res.graph citit ca trăsături și atingeri — nicio măsură,
// nicio muzică. Trăsătura = drumul maxim de muchii care trece printr-un nod doar pe o pereche `through`, pe a doua trecere
// a unei încrucișări X, peste o masă pe o pereche a ei, sau printr-un nod de grad 2 care nu e colț. Perechea unei mase e O
// SINGURĂ trecere a primitivei: nu se ia de două ori în aceeași trăsătură, nici când k și f se unesc deja într-un nod al masei,
// nici când saltul ei ar retrasa k sau f (întoarcerea prin masă în nodul din care a venit), iar o muchie-partener cu ambele
// capete pe masă iese prin capătul unde primitiva continuă prin incidență de nod.
#pragma STDC FP_CONTRACT OFF

#include <algorithm>
#include <array>
#include <deque>

#include "relations.hpp"

namespace relations {

namespace {
// perechea lui k într-o listă de perechi (prima care îl conține); −1 = null
int partnerAt(const std::vector<lines::IPair>& pairs, int k) {
	for (const auto& p : pairs) { if (p[0] == k) return p[1]; if (p[1] == k) return p[0]; }
	return -1;
}
} // namespace

void strokeIndex(const lines::Graph& g, Topo& T) {
	const auto& nodes = g.nodes;
	const auto& edges = g.edges;
	const auto& masses = g.masses;
	T.g = &g;
	T.inc.assign(nodes.size(), {});
	for (const auto& e : edges) { T.inc[e.a].push_back(e.id); T.inc[e.b].push_back(e.id); }
	auto other = [&](int e, int n) { return edges[e].a == n ? edges[e].b : edges[e].a; };
	// a doua trecere a unei încrucișări X: nod cu 4 muchii distincte și o singură pereche declarată; celelalte două alternează
	// cu ea în ordinea ciclică și sunt revendicate amândouă de aceeași primitivă (alta decât a perechii). Unghiurile dau
	// doar ORDINEA ciclică.
	std::vector<std::vector<lines::IPair>> cross(nodes.size());
	for (const auto& v : nodes) {
		const auto& es = T.inc[v.id];
		if (es.size() != 4 || v.through.size() != 1) continue;
		bool distinct = true;
		for (size_t i = 0; i < 4; i++) for (size_t j = i + 1; j < 4; j++) if (es[i] == es[j]) distinct = false;
		if (!distinct) continue;
		const int p = v.through[0][0], q = v.through[0][1];
		std::vector<int> rest;
		for (int e : es) if (e != p && e != q) rest.push_back(e);
		if (rest.size() != 2) continue;
		// own = { lineIds[0] al lui p, al lui q } (o muchie fără primitive nu adaugă nimic: undefined nu e un id)
		std::vector<int> own;
		if (!edges[p].lineIds.empty()) own.push_back(edges[p].lineIds[0]);
		if (!edges[q].lineIds.empty()) own.push_back(edges[q].lineIds[0]);
		bool shared = false;
		for (int id : edges[rest[0]].lineIds) if (!contains(own, id) && contains(edges[rest[1]].lineIds, id)) { shared = true; break; }
		if (!shared) continue;
		std::unordered_map<int, double> ang;
		for (int e : es) {
			const auto& E = edges[e];
			const size_t n = E.points.size();
			double tx = v.x, ty = v.y; // (pts[min(n − 1, 2)] || [v.x, v.y])
			if (n > 0) {
				const size_t i = std::min(n - 1, (size_t)2);
				const Pair& t = E.a == v.id ? E.points[i] : E.points[n - 1 - i];
				tx = t[0]; ty = t[1];
			}
			ang[e] = js::atan2(ty - v.y, tx - v.x);
		}
		std::vector<int> ord = es;
		js::sortBy(ord, [&](int a, int b) { return ang[a] - ang[b]; });
		int ip = -1, iq = -1;
		for (int i = 0; i < 4; i++) { if (ord[i] == p && ip < 0) ip = i; if (ord[i] == q && iq < 0) iq = i; }
		if ((ip - iq + 4) % 4 == 2) cross[v.id].push_back(lines::IPair{{rest[0], rest[1]}});
	}
	// pasul următor din nodul n, venind pe muchia k: { e, from, mass } sau nimic
	struct Step { int e = -1, from = -1, mass = -1; };
	const std::vector<lines::IPair> noPairs;
	// muchia în care trece primitiva venită pe k prin INCIDENȚĂ DE NOD în q (perechea `through` a nodului, a doua trecere a
	// unei încrucișări X, sau un nod de grad 2 care nu e colț — pașii lui next() fără cel peste masă); −1 = niciuna
	auto nodeStep = [&](int k, int q) {
		const auto& v = nodes[q];
		const int p = partnerAt(v.through, k);
		if (p >= 0) return p;
		const int c = partnerAt(cross[q], k);
		if (c >= 0) return c;
		if (v.kind != "corner" && v.degree == 2) for (int e : T.inc[q]) if (e != k) return e;
		return -1;
	};
	auto next = [&](int k, int n, Step& s) -> bool {
		const auto& v = nodes[n];
		if (edges[k].a == edges[k].b) return false;
		const int p = partnerAt(v.through, k);
		if (p >= 0) { s = Step{p, n, -1}; return true; }
		const int c = partnerAt(cross[n], k);
		if (c >= 0) { s = Step{c, n, -1}; return true; }
		// (peste o masă: perechea ei spune că aceeași primitivă intră și iese — și când intrarea e un colț)
		for (int mi : v.masses) {
			const auto& thr = mi >= 0 && mi < (int)masses.size() ? masses[mi].through : noPairs;
			const int f = partnerAt(thr, k);
			if (f < 0) continue;
			const auto& fe = edges[f];
			// (perechea masei e o SINGURĂ trecere a primitivei) dacă k și f se unesc deja prin incidență de nod într-un capăt comun
			// q ≠ n aflat pe aceeași masă, trecerea prin masă ESTE nodul q: a lua perechea din nou, de la celălalt capăt al lui k,
			// ar fi a doua trecere a aceleiași primitive — o întoarcere, nu un ciclu de cerneală
			bool passed = false;
			for (int q : {edges[k].a, edges[k].b})
				if (q != n && (q == fe.a || q == fe.b) && contains(nodes[q].masses, mi) && nodeStep(k, q) == f) passed = true;
			if (passed) continue;
			int from = contains(nodes[fe.a].masses, mi) ? fe.a : fe.b;
			// muchia-partener cu AMBELE capete pe masă: trecerea iese prin capătul unde primitiva continuă prin incidență de nod
			// (deci intră prin celălalt); când niciun capăt sau amândouă continuă astfel, rămâne alegerea de mai sus
			if (fe.a != fe.b && contains(nodes[fe.a].masses, mi) && contains(nodes[fe.b].masses, mi)) {
				const bool la = nodeStep(f, fe.a) >= 0, lb = nodeStep(f, fe.b) >= 0;
				if (la != lb) from = la ? fe.b : fe.a;
			}
			// (perechea masei e o SINGURĂ trecere — și în nodul n) trecerea sare din n (capătul lui k) în from (capătul lui f);
			// dacă una dintre muchiile perechii unește deja exact n și from — f (ar ieși prin from și ar reveni pe f chiar în n)
			// sau k (k a venit chiar din from: aceeași configurație citită dinspre f) —, pasul retrasează o muchie a trăsăturii:
			// o întoarcere prin masă într-un nod pe care trăsătura îl ține deja, nu o trecere. Nu se ia (trăsătura nu depinde de
			// muchia de la care pornește drumul); după un salt, muchia următoare nu mai poate atinge nodul de dinaintea saltului
			if (from != n && (other(f, from) == n || other(k, n) == from)) continue;
			s = Step{f, from, mi};
			return true;
		}
		if (v.kind == "corner") return false;
		if (v.degree == 2) for (int e : T.inc[n]) if (e != k) { s = Step{e, n, -1}; return true; }
		return false;
	};
	T.strokeOf.assign(edges.size(), -1);
	T.strokes.clear();
	struct Sq { int edge, a, b, massBefore; };
	for (const auto& e0 : edges) {
		if (T.strokeOf[e0.id] >= 0) continue;
		const int id = (int)T.strokes.size();
		std::deque<Sq> seq{Sq{e0.id, e0.a, e0.b, -1}};
		T.strokeOf[e0.id] = id;
		bool closed = false;
		// perechea unei mase e o singură trecere: trăsătura o folosește cel mult o dată (a doua oară se oprește, nu se închide)
		std::vector<std::array<int, 3>> crossed;
		// spre capătul b (pașii se pun la sfârșit), apoi spre capătul a (pașii se pun în față, întorși)
		for (int dir : {1, -1}) {
			int k = e0.id, n = dir > 0 ? e0.b : e0.a;
			for (;;) {
				Step s;
				if (!next(k, n, s)) break;
				if (s.mass >= 0) {
					const std::array<int, 3> key{{s.mass, std::min(k, s.e), std::max(k, s.e)}};
					if (std::find(crossed.begin(), crossed.end(), key) != crossed.end()) break;
					crossed.push_back(key);
				}
				// (închisă doar când drumul revine pe muchia de pornire)
				if (T.strokeOf[s.e] == id) { if (s.e == e0.id && dir > 0) closed = true; break; }
				if (T.strokeOf[s.e] >= 0) break;
				T.strokeOf[s.e] = id;
				const int to = other(s.e, s.from), m = s.mass;
				if (dir > 0) seq.push_back(Sq{s.e, s.from, to, m});
				else { seq[0].massBefore = m; seq.push_front(Sq{s.e, to, s.from, -1}); }
				k = s.e; n = to;
			}
			if (closed) break;
		}
		Stroke S;
		S.id = id; S.closed = closed;
		S.nodes.push_back(seq[0].a);
		for (size_t i = 0; i < seq.size(); i++) {
			if (i > 0 && seq[i - 1].b != seq[i].a) S.nodes.push_back(seq[i].a);
			S.nodes.push_back(seq[i].b);
			S.edges.push_back(seq[i].edge);
		}
		if (!closed) S.ends = {S.nodes.front(), S.nodes.back()};
		T.strokes.push_back(std::move(S));
	}
	// atingerile: în fiecare nod, trăsăturile care se întâlnesc acolo (fiecare o dată)
	T.strokesAt.assign(nodes.size(), {});
	for (const auto& v : nodes) {
		auto& out = T.strokesAt[v.id];
		for (int e : T.inc[v.id]) { const int z = T.strokeOf[e]; if (!contains(out, z)) out.push_back(z); }
	}
}

} // namespace relations
