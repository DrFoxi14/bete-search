// IDSR · port C++17 · lines.js §13b: GRAFUL TRĂSĂTURILOR (res.graph) — localCore, strokeGraph, mapGraph, 1:1 cu JS.
// Stratul 1: numai cerneală, nicio interpretare muzicală. Invarianții (conexitate, incluziune, relativi la grosimea
// locală a cernelii) și comentariile lor stau în lines.js; aici doar portarea lor fidelă.
//   • Map/Set din JS: unde ordinea contează (iterare) — vector/OMap în ordinea inserției; unde se sortează după
//     (masele unui nod, cheile golurilor) — std::set/std::map, aceeași ordine finală.
//   • Float32Array (halfW, bestD, dt): js::F32 — stocare float, comparații în double, ca în JS.
//   • nodurile și muchiile stau în std::deque: referințele rămân valide când se adaugă altele (ca obiectele JS).
#pragma STDC FP_CONTRACT OFF

#include <algorithm>
#include <cstdlib>
#include <deque>
#include <map>
#include <set>
#include <stdexcept>
#include <unordered_map>
#include <unordered_set>

#include "lines.hpp"

namespace lines {

namespace {

// ------------------------------------------------------------------ pata 2D LOCALĂ (amendamentul D10 la Pasul 1)
std::vector<uint8_t> localCore(const InkModel& model, const std::vector<LineP>& lines, const std::vector<uint8_t>& core0, bool hasCore0, bool& any) {
	const int W = model.W, H = model.H, N = W * H; const auto& ink = model.m; const F32& dt = model.dt;
	std::vector<uint8_t> claimed((size_t)N, 0); F32 halfW((size_t)N);
	for (const auto& Lp : lines) {
		const Line& L = *Lp;
		const auto& p = L.points; const double hw = U(L.thickness) / 2, r = hw + PX;
		auto seg = [&](double ax, double ay, double bx, double by) {
			const int x0 = (int)js::max2(0, js::floor(js::min2(ax, bx) - r)), x1 = (int)js::min2(W - 3, js::ceil(js::max2(ax, bx) + r));
			const int y0 = (int)js::max2(0, js::floor(js::min2(ay, by) - r)), y1 = (int)js::min2(H - 3, js::ceil(js::max2(ay, by) + r));
			for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
				const int i = (y + 1) * W + x + 1; if (!ink[i] || distToSeg(x, y, ax, ay, bx, by) > r) continue;
				claimed[i] = 1; if (hw > halfW[i]) halfW[i] = hw;
			}
		};
		for (size_t k = 1; k < p.size(); k++) if (!gapAt(L, k)) seg(p[k - 1][0], p[k - 1][1], p[k][0], p[k][1]);
		if (L.closed && p.size() > 2) seg(p.back()[0], p.back()[1], p[0][0], p[0][1]);
	}
	const int NB[8] = {-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1};
	const double CH[8] = {1, 1.414, 1, 1.414, 1, 1.414, 1, 1.414};
	auto freeP = [&](int i) { return ink[i] && !claimed[i] && !(hasCore0 && core0[i]); };
	std::vector<uint8_t> seen((size_t)N, 0), out((size_t)N, 0);
	any = false;
	for (int i0 = 0; i0 < N; i0++) {
		if (seen[i0] || !freeP(i0)) continue;
		std::vector<int> C{i0}; seen[i0] = 1;
		for (size_t h = 0; h < C.size(); h++) for (int d : NB) { const int b = C[h] + d; if (!seen[b] && freeP(b)) { seen[b] = 1; C.push_back(b); } }
		// referința: cea mai lată trăsătură care atinge componenta (fără niciuna: doar podeaua de eșantionare)
		double ref = 0;
		for (int a : C) for (int d : NB) { const int b = a + d; if (claimed[b] && halfW[b] > ref) ref = halfW[b]; }
		const double R0 = ref + PX;
		std::vector<int> G; for (int a : C) if (dt[a] > R0) G.push_back(a);
		if (G.empty()) continue;
		// reuniunea discurilor: miezul (mai gros decât R0 și decât orice primitivă care îl explică) …
		std::unordered_set<int> inG(G.begin(), G.end());
		for (size_t h = 0; h < G.size(); h++) for (int d : NB) {
			const int b = G[h] + d;
			if (inG.count(b) || !ink[b] || !(dt[b] > R0) || (claimed[b] && !(dt[b] > halfW[b] + PX))) continue;
			inG.insert(b); G.push_back(b);
		}
		// … plus raza (R0 + PX), pe cerneală (distanța de șanfren, ca în coreOf)
		const double lim = R0 + PX;
		std::unordered_map<int, double> dist; std::vector<int> q;
		for (int a : G) { dist[a] = 0; q.push_back(a); }
		for (size_t h = 0; h < q.size(); h++) {
			const int a = q[h]; const double da = dist[a];
			for (int k = 0; k < 8; k++) {
				const int b = a + NB[k]; const double nd = da + CH[k];
				if (!ink[b] || nd > lim) continue;
				auto it = dist.find(b);
				if (it != dist.end() && it->second <= nd) continue;
				dist[b] = nd; q.push_back(b);
			}
		}
		for (const auto& kv : dist) out[kv.first] = 1;
		any = true;
	}
	return out;
}

struct Node { std::string kind; std::vector<int> px; bool alive = true; std::set<int> masses; bool hasLineIds = false; int lineIds[2] = {0, 0}; };
struct Edge { std::vector<int> p; int a = 0, b = 0; bool alive = true; std::vector<int> extra; };
struct Cut { int at = 0, id = 0; };
struct MassW { std::vector<int> px; int holes = 0; std::vector<int> faces; };
struct FaceW { double x = 0, y = 0; int area = 0; std::vector<Run> runs; std::vector<int> E, Ms; };
struct Nb { int n = 0; int v[8]; };

inline int indexOf(const std::vector<int>& a, int x) { for (size_t i = 0; i < a.size(); i++) if (a[i] == x) return (int)i; return -1; }

} // namespace

Graph strokeGraph(const InkModel& model, const SkRaw& raw, const std::vector<LineP>& lines) {
	const int W = model.W, H = model.H, N = W * H; const auto& ink = model.m; const F32& dt = model.dt;
	// petele: cele scoase din schelet înainte de subțiere (coreOf) și cele LOCALE (localCore); pixelii de schelet din
	// petele locale ies din graf, ca și cum ar fi fost scoși înainte de subțiere
	bool hasCore0 = false, hasLoc = false;
	const std::vector<uint8_t> core0 = coreOf(model, raw.mW, hasCore0);
	const std::vector<uint8_t> loc = localCore(model, lines, core0, hasCore0, hasLoc);
	bool hasCore = hasCore0;
	std::vector<uint8_t> core = core0, sk = raw.m; // (raw.m există mereu în JS: un Uint8Array, deci „sk” e mereu adevărat)
	if (hasLoc) {
		if (!hasCore0) core.assign((size_t)N, 0);
		hasCore = true;
		for (int i = 0; i < N; i++) if (loc[i]) { core[i] = 1; sk[i] = 0; }
	}
	const int NB[8] = {-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1};
	auto toX = [&](int i) { return (i % W) - 1; };
	auto toY = [&](int i) { return (i / W) - 1; };
	auto dist = [&](int a, int b) { return js::hypot((a % W) - (b % W), (a / W) - (b / W)); };
	auto adj = [&](int a, int b) { return a != b && std::abs((a % W) - (b % W)) <= 1 && std::abs((a / W) - (b / W)) <= 1; };
	auto rest = [&](int i) { return ink[i] && !(hasCore && core[i]); };

	// 0. ramurile șterse de subțiere (abatere de la lines.js, S1-A · A2): scheletul își reconstituie cerneala ca reuniune
	//    a discurilor înscrise (pixelul s, raza dt[s], cu podeaua de eșantionare PX), iar masele o au pe a lor. Cerneala
	//    din afara reuniunii e o ramură pe care subțierea a topit-o fără urmă (Zhang–Suen șterge o ramură de 2 px pe
	//    diagonală, cu capăt liber, de la vârf până la îmbinare). Fiecare bucată 8-conexă de astfel de cerneală își leagă
	//    vârful (pixelul cel mai depărtat pe cerneală de schelet și de mase) înapoi, pe drumul cel mai scurt prin cerneală,
	//    de pixelul de schelet sau de masa de care atârnă; ramura intră în schelet numai dacă iese din discul punctului de
	//    care atârnă cu mai mult decât podeaua de eșantionare — regula mustăților de la pasul 3, întoarsă. O bucată fără
	//    niciun drum prin cerneală spre schelet sau spre o masă rămâne cum era (pasul 7: un nod izolat).
	{
		const double CH[8] = {1, 1.414, 1, 1.414, 1, 1.414, 1, 1.414};
		auto anchorP = [&](int i) { return sk[i] || (hasCore && core[i]); };
		for (bool again = true; again;) {
			again = false;
			std::vector<uint8_t> cov((size_t)N, 0);
			for (int s = 0; s < N; s++) {
				if (!sk[s]) continue;
				const double r = dt[s] + PX; const int R = (int)js::ceil(r), sx = s % W, sy = s / W;
				for (int dy = -R; dy <= R; dy++) for (int dx = -R; dx <= R; dx++) {
					const int x = sx + dx, y = sy + dy;
					if (x < 0 || y < 0 || x >= W || y >= H || dx * dx + dy * dy > r * r) continue;
					cov[(size_t)y * W + x] = 1;
				}
			}
			auto orphan = [&](int i) { return ink[i] && !cov[i] && !(hasCore && core[i]); };
			std::vector<std::vector<int>> parts;
			{
				std::vector<uint8_t> seen((size_t)N, 0);
				for (int i = 0; i < N; i++) {
					if (seen[i] || !orphan(i)) continue;
					std::vector<int> C{i}; seen[i] = 1;
					for (size_t h = 0; h < C.size(); h++) for (int d : NB) { const int b = C[h] + d; if (!seen[b] && orphan(b)) { seen[b] = 1; C.push_back(b); } }
					parts.push_back(std::move(C));
				}
			}
			if (parts.empty()) break;
			// distanța pe cerneală (șanfren 1 / √2) de la schelet și de la mase; la egalitate, indicele mai mic
			std::vector<double> g((size_t)N, js::INF); std::vector<int32_t> from((size_t)N, -1);
			std::set<std::pair<double, int>> open;
			for (int i = 0; i < N; i++) if (ink[i] && anchorP(i)) { g[i] = 0; open.insert({0, i}); }
			while (!open.empty()) {
				const auto [da, a] = *open.begin(); open.erase(open.begin());
				for (int k = 0; k < 8; k++) {
					const int b = a + NB[k]; if (!ink[b]) continue;
					const double nd = da + CH[k];
					if (nd < g[b]) { if (g[b] < js::INF) open.erase({g[b], b}); g[b] = nd; from[b] = a; open.insert({nd, b}); }
				}
			}
			for (const auto& C : parts) {
				int t = C[0]; for (int c : C) if (g[c] > g[t]) t = c;
				if (!(g[t] < js::INF)) continue;
				int a = t; while (from[a] >= 0) a = from[a];
				if (dist(t, a) + dt[t] <= dt[a] + PX) continue; // mustață: rămâne în discul punctului de care atârnă
				for (int c = t; c != a; c = from[c]) if (!(hasCore && core[c])) sk[c] = 1;
				again = true;
			}
		}
	}

	// 1. masele: componentele 8-conexe ale petelor 2D
	std::vector<int32_t> massOf((size_t)N, -1);
	std::vector<MassW> masses;
	if (hasCore) for (int i = 0; i < N; i++) {
		if (!core[i] || massOf[i] >= 0) continue;
		MassW M; M.px.push_back(i); massOf[i] = (int)masses.size();
		for (size_t h = 0; h < M.px.size(); h++) for (int d : NB) { const int b = M.px[h] + d; if (core[b] && massOf[b] < 0) { massOf[b] = (int)masses.size(); M.px.push_back(b); } }
		masses.push_back(std::move(M));
	}

	// 2. graful pixelilor de schelet (vezi lines.js): vecinii pe latură, plus vecinii pe diagonală fără vecin comun pe latură
	std::deque<Node> nodes; std::deque<Edge> edges;
	auto mkNode = [&](const std::string& kind, std::vector<int> px) { Node n; n.kind = kind; n.px = std::move(px); nodes.push_back(std::move(n)); return (int)nodes.size() - 1; };
	auto mkEdge = [&](std::vector<int> p, int a, int b, std::vector<int> extra) { Edge e; e.p = std::move(p); e.a = a; e.b = b; e.extra = std::move(extra); edges.push_back(std::move(e)); return (int)edges.size() - 1; };
	// tăierea unei muchii în noduri noi (colțuri, atașări); o buclă fără nod se rotește ca să înceapă din prima tăietură
	auto splitEdge = [&](int k, std::vector<Cut> cuts) {
		Edge& e = edges[k];
		std::vector<int> p = e.p; int a = e.a, b = e.b;
		std::stable_sort(cuts.begin(), cuts.end(), [](const Cut& u, const Cut& v) { return u.at < v.at; });
		if (a == b && nodes[a].kind == "loop") {
			const int c0 = cuts[0].at;
			nodes[a].alive = false;
			std::vector<int> np(p.begin() + c0, p.end());
			np.insert(np.end(), p.begin() + std::min<size_t>(1, p.size()), p.begin() + std::min<size_t>((size_t)c0 + 1, p.size()));
			p = np;
			for (auto& c : cuts) c.at -= c0;
			a = b = cuts[0].id; cuts.erase(cuts.begin());
		}
		e.alive = false;
		const std::vector<int> extra = e.extra;
		std::vector<int> made;
		int s = 0, from = a;
		for (const Cut& c : cuts) { made.push_back(mkEdge(std::vector<int>(p.begin() + s, p.begin() + c.at + 1), from, c.id, {})); s = c.at; from = c.id; }
		made.push_back(mkEdge(std::vector<int>(p.begin() + s, p.end()), from, b, {}));
		for (int i : extra) { // pixelii absorbiți merg la bucata cea mai apropiată
			int bk = made[0]; double bd = js::INF;
			for (int mk : made) for (int j : edges[mk].p) { const double dd = dist(i, j); if (dd < bd) { bd = dd; bk = mk; } }
			edges[bk].extra.push_back(i);
		}
	};

	{
		const int E4[4] = {-W, 1, W, -1};
		const int DG[4][3] = {{-W + 1, -W, 1}, {W + 1, W, 1}, {W - 1, W, -1}, {-W - 1, -W, -1}};
		auto block = [&](int i) { return sk[i + W] && sk[i + W + 1]; }; // latura de sus (i, i + 1) a unui pătrat 2×2 plin
		auto nbr = [&](int i) {
			Nb out;
			for (int d : E4) {
				if (!sk[i + d]) continue;
				if ((d == 1 && block(i)) || (d == -1 && block(i - 1))) continue;
				out.v[out.n++] = i + d;
			}
			for (const auto& g : DG) if (sk[i + g[0]] && !sk[i + g[1]] && !sk[i + g[2]]) out.v[out.n++] = i + g[0];
			return out;
		};
		std::vector<uint8_t> deg((size_t)N, 0); std::vector<int32_t> nodeOf((size_t)N, -1); std::vector<int> pxs;
		for (int i = 0; i < N; i++) if (sk[i]) { pxs.push_back(i); deg[i] = (uint8_t)nbr(i).n; }
		for (int i : pxs) {
			if (deg[i] == 2 || nodeOf[i] >= 0) continue;
			if (deg[i] < 3) { nodeOf[i] = mkNode(deg[i] == 1 ? "end" : "dot", {i}); continue; }
			const int id = mkNode("junction", {});
			std::vector<int> st{i};
			nodeOf[i] = id;
			while (!st.empty()) {
				const int c = st.back(); st.pop_back(); nodes[id].px.push_back(c);
				const Nb nb = nbr(c);
				for (int t = 0; t < nb.n; t++) { const int q = nb.v[t]; if (deg[q] >= 3 && nodeOf[q] < 0) { nodeOf[q] = id; st.push_back(q); } }
			}
		}
		std::vector<uint8_t> vis((size_t)N, 0); std::unordered_set<int64_t> seen;
		auto walk = [&](int a, int b) {
			std::vector<int> p{a, b};
			for (int prev = a, cur = b; nodeOf[cur] < 0;) {
				vis[cur] = 1;
				const Nb nb = nbr(cur); int nx = -1;
				for (int t = 0; t < nb.n; t++) if (nb.v[t] != prev) { nx = nb.v[t]; break; }
				if (nx < 0) throw std::runtime_error("strokeGraph: lanț de schelet fără continuare (imposibil în JS)");
				p.push_back(nx); prev = cur; cur = nx;
			}
			return p;
		};
		for (int i : pxs) {
			if (nodeOf[i] < 0) continue;
			const Nb nb = nbr(i);
			for (int t = 0; t < nb.n; t++) {
				const int q = nb.v[t];
				if (nodeOf[q] >= 0) { // două noduri vecine: o muchie de doi pixeli (nu în interiorul aceleiași îmbinări)
					const int64_t key = (int64_t)std::min(i, q) * N + std::max(i, q);
					if (nodeOf[q] != nodeOf[i] && !seen.count(key)) { seen.insert(key); mkEdge({i, q}, nodeOf[i], nodeOf[q], {}); }
					continue;
				}
				if (vis[q]) continue;
				const std::vector<int> p = walk(i, q);
				mkEdge(p, nodeOf[i], nodeOf[p.back()], {});
			}
		}
		for (int i : pxs) { // lanțuri închise fără niciun nod: o buclă
			if (nodeOf[i] >= 0 || vis[i]) continue;
			nodeOf[i] = mkNode("loop", {i});
			const std::vector<int> p = walk(i, nbr(i).v[0]);
			mkEdge(p, nodeOf[i], nodeOf[i], {});
		}
	}
	auto incidence = [&]() {
		std::vector<std::vector<int>> A(nodes.size());
		for (size_t k = 0; k < edges.size(); k++) { const Edge& e = edges[k]; if (e.alive) { A[e.a].push_back((int)k); A[e.b].push_back((int)k); } }
		return A;
	};
	auto endAt = [&](const Edge& e, int id) { return e.a == id ? e.p[0] : e.p.back(); };

	// 3. mustățile: ramura cu capăt liber care nu iese din pata îmbinării se topește în îmbinare
	for (bool changed = true; changed;) {
		changed = false;
		const auto A = incidence();
		for (size_t id = 0; id < A.size(); id++) {
			Node& J = nodes[id];
			if (!J.alive || J.kind != "junction" || A[id].size() < 3) continue;
			std::vector<int> spurs;
			for (int k : A[id]) {
				const Edge& e = edges[k]; if (e.a == e.b) continue;
				const int o = e.a == (int)id ? e.b : e.a; if (nodes[o].kind != "end" || A[o].size() != 1) continue;
				const int j = endAt(e, (int)id), E = endAt(e, o);
				if (dist(E, j) + dt[E] <= dt[j] + PX) spurs.push_back(k);
			}
			if (spurs.empty() || spurs.size() == A[id].size()) continue; // o stea doar din mustăți rămâne cum e
			for (int k : spurs) {
				Edge& e = edges[k]; const int o = e.a == (int)id ? e.b : e.a;
				e.alive = false; nodes[o].alive = false;
				for (int i : e.p) if (indexOf(J.px, i) < 0) J.px.push_back(i);
			}
			changed = true;
		}
	}

	// 4. punțile: două îmbinări legate de o ramură care stă în pata lor sunt o singură îmbinare
	for (bool changed = true; changed;) {
		changed = false;
		for (size_t k = 0; k < edges.size(); k++) {
			Edge& e = edges[k];
			if (!e.alive || e.a == e.b || nodes[e.a].kind != "junction" || nodes[e.b].kind != "junction") continue;
			Node& A = nodes[e.a]; Node& B = nodes[e.b]; const int gone = e.b;
			auto inDisc = [&](int i, const std::vector<int>& px) { for (int q : px) if (dist(i, q) <= dt[q]) return true; return false; };
			bool every = true;
			for (int i : e.p) if (!(inDisc(i, A.px) || inDisc(i, B.px))) { every = false; break; }
			if (!every) continue;
			e.alive = false; B.alive = false;
			std::vector<int> cat = e.p; cat.insert(cat.end(), B.px.begin(), B.px.end());
			for (int i : cat) if (indexOf(A.px, i) < 0) A.px.push_back(i);
			for (auto& f : edges) if (f.alive) { if (f.a == gone) f.a = e.a; if (f.b == gone) f.b = e.a; }
			changed = true;
		}
	}

	// 5. îmbinările rămase cu două ramuri (după mustăți) nu mai sunt noduri: ramurile se leagă prin pata lor
	auto linkIn = [&](const std::vector<int>& px, int s, int t) -> std::vector<int> { // drumul (fără capete) de la s la t
		if (s == t || adj(s, t)) return {};
		const std::unordered_set<int> set(px.begin(), px.end());
		std::unordered_map<int, int> prev; prev[s] = -1;
		std::vector<int> q{s};
		for (size_t h = 0; h < q.size() && !prev.count(t); h++) for (int d : NB) { const int b = q[h] + d; if (set.count(b) && !prev.count(b)) { prev[b] = q[h]; q.push_back(b); } }
		if (!prev.count(t)) return {};
		std::vector<int> out; for (int c = prev[t]; c != s; c = prev[c]) out.push_back(c);
		std::reverse(out.begin(), out.end());
		return out;
	};
	for (bool changed = true; changed;) {
		changed = false;
		const auto A = incidence();
		for (size_t id = 0; id < nodes.size() && !changed; id++) {
			Node& J = nodes[id]; if (!J.alive || J.kind != "junction") continue;
			const size_t d = A[id].size();
			if (d == 0) J.kind = "dot";
			else if (d == 1) J.kind = "end";
			else if (d == 2 && A[id][0] == A[id][1]) J.kind = "loop";
			else if (d == 2) {
				Edge& e1 = edges[A[id][0]]; Edge& e2 = edges[A[id][1]];
				std::vector<int> p1 = e1.p, p2 = e2.p;
				if (e1.b != (int)id) std::reverse(p1.begin(), p1.end());
				if (e2.a != (int)id) std::reverse(p2.begin(), p2.end());
				const int c1 = p1.back(), c2 = p2[0];
				const std::vector<int> mid = linkIn(J.px, c1, c2);
				std::vector<int> p = p1;
				p.insert(p.end(), mid.begin(), mid.end());
				p.insert(p.end(), p2.begin() + (c1 == c2 ? 1 : 0), p2.end());
				const std::unordered_set<int> on(p.begin(), p.end());
				std::vector<int> extra = e1.extra;
				extra.insert(extra.end(), e2.extra.begin(), e2.extra.end());
				for (int i : J.px) if (!on.count(i)) extra.push_back(i);
				e1.alive = false; e2.alive = false; J.alive = false;
				const int na = e1.b == (int)id ? e1.a : e1.b, nb = e2.a == (int)id ? e2.b : e2.a;
				mkEdge(p, na, nb, extra);
				changed = true;
			}
		}
	}

	// 6. colțurile: ce primitivă (din res.lines) revendică fiecare pixel al ramurilor
	std::vector<uint8_t> want((size_t)N, 0);
	for (const auto& e : edges) if (e.alive) for (int i : e.p) want[i] = 1;
	std::vector<int32_t> bestL((size_t)N, -1); F32 bestD((size_t)N); bestD.fill(js::INF);
	std::unordered_map<int, std::vector<int>> claims; // (Set: liniile vin în ordine crescătoare, deci fără dubluri cu back())
	for (size_t li = 0; li < lines.size(); li++) {
		const Line& L = *lines[li];
		const auto& p = L.points; const double r = U(L.thickness) / 2 + PX;
		auto seg = [&](double ax, double ay, double bx, double by) {
			const int x0 = (int)js::max2(0, js::floor(js::min2(ax, bx) - r)), x1 = (int)js::min2(W - 3, js::ceil(js::max2(ax, bx) + r));
			const int y0 = (int)js::max2(0, js::floor(js::min2(ay, by) - r)), y1 = (int)js::min2(H - 3, js::ceil(js::max2(ay, by) + r));
			for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
				const int i = (y + 1) * W + x + 1; if (!want[i]) continue;
				const double d = distToSeg(x, y, ax, ay, bx, by); if (d > r) continue;
				auto& c = claims[i]; if (c.empty() || c.back() != (int)li) c.push_back((int)li);
				if (d < bestD[i]) { bestD[i] = d; bestL[i] = (int)li; }
			}
		};
		for (size_t k = 1; k < p.size(); k++) if (!gapAt(L, k)) seg(p[k - 1][0], p[k - 1][1], p[k][0], p[k][1]);
		if (L.closed && p.size() > 2) seg(p.back()[0], p.back()[1], p[0][0], p[0][1]);
	}
	auto claimedBy = [&](int i, int li) { auto it = claims.find(i); return it != claims.end() && indexOf(it->second, li) >= 0; };
	for (size_t k = 0, nE = edges.size(); k < nE; k++) {
		const Edge& e = edges[k]; if (!e.alive) continue;
		const std::vector<int>& p = e.p; const int n = (int)p.size();
		auto inJ = [&](int j, int end) { const int q = end == e.a ? p[0] : p[n - 1]; return nodes[end].kind == "junction" && dist(p[j], q) <= dt[q]; };
		struct RunL { int l, k0, k1; };
		std::vector<RunL> runs;
		for (int j = 0; j < n; j++) {
			const int l = bestL[p[j]]; if (l < 0 || inJ(j, e.a) || inJ(j, e.b)) continue;
			if (!runs.empty() && runs.back().l == l) runs.back().k1 = j;
			else runs.push_back({l, j, j});
		}
		// granița A|B e colț numai dacă ramura iese de ambele părți din revendicarea celeilalte (vezi lines.js)
		std::vector<Cut> cuts;
		for (size_t r = 1; r < runs.size(); r++) {
			const RunL R = runs[r - 1], S = runs[r];
			bool ownR = false, ownS = false;
			for (int j = 0; j <= R.k1 && !ownR; j++) if (!claimedBy(p[j], S.l)) ownR = true;
			for (int j = S.k0; j < n && !ownS; j++) if (!claimedBy(p[j], R.l)) ownS = true;
			if (!ownR || !ownS) continue;
			const int at = (int)js::round((R.k1 + S.k0) / 2.0);
			if (at <= 0 || at >= n - 1 || (!cuts.empty() && cuts.back().at == at)) continue;
			const int id = mkNode("corner", {p[at]}); nodes[id].hasLineIds = true; nodes[id].lineIds[0] = R.l; nodes[id].lineIds[1] = S.l;
			cuts.push_back({at, id});
		}
		if (!cuts.empty()) splitEdge((int)k, cuts);
	}

	// 7. cui aparține fiecare pixel de cerneală subțire: celui mai apropiat pixel de schelet (pe cerneală); bucățile
	//    fără schelet devin un nod izolat
	std::vector<int32_t> own((size_t)N, -1);
	{
		std::vector<int> q;
		for (int i = 0; i < N; i++) if (sk[i]) { own[i] = i; q.push_back(i); }
		for (size_t h = 0; h < q.size(); h++) for (int d : NB) { const int b = q[h] + d; if (own[b] < 0 && rest(b)) { own[b] = own[q[h]]; q.push_back(b); } }
	}
	for (int i = 0; i < N; i++) {
		if (own[i] >= 0 || !rest(i)) continue;
		std::vector<int> comp{i}; own[i] = i;
		for (size_t h = 0; h < comp.size(); h++) for (int d : NB) { const int b = comp[h] + d; if (own[b] < 0 && rest(b)) { own[b] = i; comp.push_back(b); } }
		int c = i; for (int j : comp) if (dt[j] > dt[c]) c = j;
		for (int j : comp) own[j] = c;
		mkNode("dot", {c});
	}
	// pixelii de schelet care nu țin de nicio ramură și nu ating niciuna: un nod izolat
	{
		std::vector<uint8_t> on((size_t)N, 0), seenL((size_t)N, 0);
		for (const auto& e : edges) if (e.alive) { for (int i : e.p) on[i] = 1; for (int i : e.extra) on[i] = 1; }
		for (const auto& v : nodes) if (v.alive) for (int i : v.px) on[i] = 1;
		for (int i = 0; i < N; i++) {
			if (!sk[i] || on[i] || seenL[i]) continue;
			std::vector<int> g{i}; bool touches = false;
			seenL[i] = 1;
			for (size_t h = 0; h < g.size(); h++) for (int d : NB) { const int b = g[h] + d; if (!sk[b]) continue; if (on[b]) touches = true; else if (!seenL[b]) { seenL[b] = 1; g.push_back(b); } }
			if (!touches) mkNode("dot", g);
		}
	}
	std::vector<int32_t> elAt((size_t)N, 0); // muchia k → k + 1, nodul id → −(id + 1)
	auto buildEl = [&]() {
		std::fill(elAt.begin(), elAt.end(), 0);
		for (size_t k = 0; k < edges.size(); k++) {
			const Edge& e = edges[k]; if (!e.alive) continue;
			for (size_t j = 1; j + 1 < e.p.size(); j++) elAt[e.p[j]] = (int)k + 1;
			for (int i : e.extra) elAt[i] = (int)k + 1;
		}
		for (size_t id = 0; id < nodes.size(); id++) if (nodes[id].alive) for (int i : nodes[id].px) elAt[i] = -((int)id + 1);
		std::vector<int> left; // pixelii de schelet rămași în afara ramurilor (colțul unei trepte): elementul unui vecin
		for (int i = 0; i < N; i++) if (sk[i] && !elAt[i]) left.push_back(i);
		while (!left.empty()) {
			std::vector<int> next;
			for (int i : left) {
				bool got = false;
				for (int d : NB) if (elAt[i + d] && sk[i + d]) { elAt[i] = elAt[i + d]; got = true; break; }
				if (!got) next.push_back(i);
			}
			if (next.size() == left.size()) break;
			left = next;
		}
	};
	buildEl();

	// 8. atașările la mase: cerneala subțire care atinge o masă își dă pixelul de schelet; pe muchie, contactul devine
	//    capătul ei (dacă e în discul capătului) sau un nod nou de atașare
	std::map<int, std::vector<Cut>> cutsOf;
	for (size_t mi = 0; mi < masses.size(); mi++) {
		std::unordered_set<int> seen; std::map<int, std::map<int, int>> hits;
		for (int a : masses[mi].px) for (int d : NB) {
			const int c = a + d; if (!rest(c) || seen.count(c)) continue;
			seen.insert(c);
			const int s = own[c], el = elAt[s];
			if (el < 0) { nodes[-el - 1].masses.insert((int)mi); continue; }
			if (!el) continue;
			const int k = el - 1; const std::vector<int>& p = edges[k].p;
			int j = indexOf(p, s);
			if (j < 0) { double bd = js::INF; for (size_t jj = 0; jj < p.size(); jj++) { const double dd = dist(s, p[jj]); if (dd < bd) { bd = dd; j = (int)jj; } } }
			hits[k][j]++;
		}
		for (auto& kh : hits) {
			const int k = kh.first; const std::map<int, int>& hj = kh.second;
			const Edge& e = edges[k]; const std::vector<int>& p = e.p; const int n = (int)p.size();
			std::vector<std::vector<int>> groups;
			for (const auto& jc : hj) {
				const int j = jc.first;
				if (!groups.empty() && j - groups.back().back() <= 1 + dt[p[groups.back().back()]]) groups.back().push_back(j);
				else groups.push_back({j});
			}
			for (const auto& g : groups) {
				bool n0 = false, n1 = false;
				for (int j : g) if (dist(p[j], p[0]) <= dt[p[0]] + PX) { n0 = true; break; }
				for (int j : g) if (dist(p[j], p[n - 1]) <= dt[p[n - 1]] + PX) { n1 = true; break; }
				if (n0) nodes[e.a].masses.insert((int)mi);
				if (n1) nodes[e.b].masses.insert((int)mi);
				if (n0 || n1) continue;
				int at = g[0]; for (int j : g) if (hj.at(j) > hj.at(at)) at = j;
				std::vector<Cut>& cs = cutsOf[k];
				const Cut* old = nullptr; for (const Cut& c : cs) if (c.at == at) { old = &c; break; }
				if (old) { nodes[old->id].masses.insert((int)mi); continue; }
				const int id = mkNode("attach", {p[at]}); nodes[id].masses.insert((int)mi);
				cs.push_back({at, id});
			}
		}
	}
	for (auto& kc : cutsOf) splitEdge(kc.first, kc.second);
	// 8b. (abatere de la lines.js, S1-B · B1) nodul izolat (pasul 7) care atinge EXACT două mase e o incidență între ele:
	//     muchia masă–masă. Drumul ei: cel mai scurt prin cerneala nodului (lățime întâi, vecinii în ordinea NB), de la un
	//     pixel care atinge prima masă la unul care o atinge pe a doua; capetele, două noduri de atașare (câte unul pe
	//     fiecare masă). Cerneala nodului trece la pixelul de drum cel mai apropiat (pe cerneală). Cu trei sau mai multe
	//     mase nodul rămâne cum era (expus, nicio alegere).
	for (size_t id = 0, n0 = nodes.size(); id < n0; id++) {
		if (!nodes[id].alive || nodes[id].kind != "dot" || nodes[id].masses.size() != 2) continue;
		const int mA = *nodes[id].masses.begin(), mB = *std::next(nodes[id].masses.begin());
		const std::unordered_set<int> mine(nodes[id].px.begin(), nodes[id].px.end());
		std::vector<int> comp;
		std::unordered_set<int> inC;
		for (int c : nodes[id].px) { const int o = own[c]; if (o >= 0 && mine.count(o) && inC.insert(c).second) comp.push_back(c); }
		for (size_t h = 0; h < comp.size(); h++) for (int d : NB) { const int b = comp[h] + d; if (rest(b) && own[b] >= 0 && mine.count(own[b]) && inC.insert(b).second) comp.push_back(b); }
		std::sort(comp.begin(), comp.end());
		auto touchM = [&](int i, int m) { for (int d : NB) if (hasCore && core[i + d] && massOf[i + d] == m) return true; return false; };
		std::unordered_map<int, int> prev; std::vector<int> q;
		for (int i : comp) if (touchM(i, mA)) { prev[i] = -1; q.push_back(i); }
		int end = -1;
		for (size_t h = 0; h < q.size(); h++) {
			const int a = q[h];
			if (touchM(a, mB)) { end = a; break; }
			for (int d : NB) { const int b = a + d; if (!inC.count(b) || prev.count(b)) continue; prev[b] = a; q.push_back(b); }
		}
		if (end < 0) continue;
		std::vector<int> P;
		for (int i = end; i != -1; i = prev[i]) P.push_back(i);
		std::reverse(P.begin(), P.end());
		if (P.size() == 1) P.push_back(P[0]);
		nodes[id].alive = false;
		const int na = mkNode("attach", {P.front()}), nb = mkNode("attach", {P.back()});
		nodes[na].masses.insert(mA); nodes[nb].masses.insert(mB);
		mkEdge(P, na, nb, {});
		std::vector<int> fr;
		std::unordered_set<int> done;
		for (int i : P) if (done.insert(i).second) { own[i] = i; fr.push_back(i); }
		for (size_t h = 0; h < fr.size(); h++) for (int d : NB) { const int b = fr[h] + d; if (inC.count(b) && done.insert(b).second) { own[b] = own[fr[h]]; fr.push_back(b); } }
	}
	for (auto& v : nodes) if (v.alive && v.kind == "end" && !v.masses.empty()) v.kind = "attach";
	buildEl();
	const auto inc = incidence();

	// pixelii unei regiuni ca șiruri pe rânduri: [y, x0, x1]
	auto runsOf = [&](const std::vector<int>& px) {
		std::map<int, std::vector<int>> rows; std::vector<Run> runs;
		for (int a : px) rows[toY(a)].push_back(toX(a));
		for (auto& yr : rows) {
			std::vector<int>& xs = yr.second;
			std::stable_sort(xs.begin(), xs.end());
			int x0 = xs[0];
			for (size_t j = 1; j <= xs.size(); j++) if (j == xs.size() || xs[j] != xs[j - 1] + 1) { runs.push_back(Run{{(double)yr.first, (double)x0, (double)xs[j - 1]}}); if (j < xs.size()) x0 = xs[j]; }
		}
		return runs;
	};
	// 9. fețele: hârtia 4-conexă închisă (componenta care atinge chenarul e hârtia de afară)
	std::vector<int32_t> fid((size_t)N, -1); std::vector<FaceW> faces;
	for (int i = 0, comp = 0; i < N; i++) {
		if (ink[i] || fid[i] >= 0) continue;
		std::vector<int> px{i}; fid[i] = comp;
		for (size_t h = 0; h < px.size(); h++) {
			const int a = px[h], x = a % W;
			const int bs[4] = {x > 0 ? a - 1 : -1, x < W - 1 ? a + 1 : -1, a - W, a + W};
			for (int b : bs) if (b >= 0 && b < N && !ink[b] && fid[b] < 0) { fid[b] = comp; px.push_back(b); }
		}
		if (comp++ == 0) continue;
		std::set<int> E, Ms;
		double sx = 0, sy = 0;
		for (int a : px) {
			sx += toX(a); sy += toY(a);
			for (int d : NB) {
				const int c = a + d; if (!ink[c]) continue;
				if (hasCore && core[c]) { Ms.insert(massOf[c]); continue; }
				const int el = elAt[own[c]];
				if (el > 0) E.insert(el - 1); else if (el < 0) for (int k : inc[-el - 1]) E.insert(k);
			}
		}
		FaceW F; F.x = sx / (double)px.size(); F.y = sy / (double)px.size(); F.area = (int)px.size(); F.runs = runsOf(px);
		F.E.assign(E.begin(), E.end()); F.Ms.assign(Ms.begin(), Ms.end());
		faces.push_back(std::move(F));
	}
	// gaura unei mase: hârtia închisă de masă împreună cu coardele ei PROPRII (vezi lines.js)
	auto lineIdsOf = [&](const Edge& e) {
		std::map<int, int> cnt;
		for (int i : e.p) if (bestL[i] >= 0) cnt[bestL[i]]++;
		std::vector<std::pair<int, int>> v(cnt.begin(), cnt.end());
		std::stable_sort(v.begin(), v.end(), [](const std::pair<int, int>& u, const std::pair<int, int>& w) { return w.second != u.second ? w.second < u.second : u.first < w.first; });
		std::vector<int> out; for (const auto& lc : v) out.push_back(lc.first);
		return out;
	};
	std::vector<std::vector<int>> lid(edges.size());
	for (size_t k = 0; k < edges.size(); k++) if (edges[k].alive) lid[k] = lineIdsOf(edges[k]);
	// cerneala comună (abatere de la lines.js, S1-A · A3): o muchie revendicată de două trăsături (o grindă care intră
	// într-o linie și se contopește cu ea) aparține trăsăturii care o TRAVERSEAZĂ, nu celei care se TERMINĂ în ea. Numărul
	// de pixeli i-o dă uneori celei care se termină: atunci, dacă la fiecare capăt al muchiei o singură altă trăsătură
	// deține o muchie vecină (o continuă de ambele părți), ea devine prima revendicantă. „Se termină în muchie” = la unul
	// dintre capete nicio altă muchie nu mai e revendicată de ea; „deține” = e prima revendicantă (aceeași noțiune ca la
	// perechile `through`). Altfel (proprietarul continuă și el, sau nu există un singur traversator — ex. două trăsături
	// care se încrucișează razant, P2c) rămâne numărul de pixeli, ca în lines.js. Totul pe revendicările de dinainte.
	{
		auto claimsAt = [&](int l, int F, int n) { for (int f : inc[n]) if (f != F && edges[f].alive && indexOf(lid[f], l) >= 0) return true; return false; };
		auto ownsAt = [&](int l, int F, int n) { for (int f : inc[n]) if (f != F && edges[f].alive && !lid[f].empty() && lid[f][0] == l) return true; return false; };
		std::vector<int> owner(edges.size(), -1);
		for (size_t k = 0; k < edges.size(); k++) {
			const Edge& F = edges[k];
			if (!F.alive || F.a == F.b || lid[k].size() < 2) continue;
			const int p = lid[k][0];
			if (claimsAt(p, (int)k, F.a) && claimsAt(p, (int)k, F.b)) continue; // proprietarul continuă de ambele părți
			std::vector<int> through;
			for (size_t j = 1; j < lid[k].size(); j++) { const int l = lid[k][j]; if (ownsAt(l, (int)k, F.a) && ownsAt(l, (int)k, F.b)) through.push_back(l); }
			if (through.size() == 1) owner[k] = through[0];
		}
		for (size_t k = 0; k < edges.size(); k++) if (owner[k] >= 0) {
			std::vector<int>& v = lid[k];
			v.erase(v.begin() + indexOf(v, owner[k]));
			v.insert(v.begin(), owner[k]);
		}
	}
	// pintenul de la joncțiune (P9 · 2b). Invariantul: o trăsătură care TRECE printr-un nod îi folosește exact două muchii
	// (una intră, una iese). Dacă o primitivă e prima revendicantă pe mai mult de două muchii ale aceluiași nod, cele în plus
	// nu sunt trecerea ei: muchia ei care se oprește într-un colț (nodul de la celălalt capăt are exact două muchii) unde ea
	// nu continuă, dar continuă acolo o altă revendicantă a muchiei, e a acelei revendicante — cerneala unei joncțiuni T
	// deplasate cu un pixel (bara își păstrează trecerea, linia își recapătă bucata). Se aplică doar dacă după mutări
	// primitivei îi rămân exact două muchii la nod. Numai incidență și revendicări (fără lungimi, unghiuri, grosimi), pe
	// revendicările de după regula A3; aceeași noțiune de „deține” ca la perechile `through`.
	{
		auto ownsAt = [&](int l, int F, int n) { for (int f : inc[n]) if (f != F && edges[f].alive && !lid[f].empty() && lid[f][0] == l) return true; return false; };
		std::vector<int> owner(edges.size(), -1);
		for (size_t n = 0; n < inc.size(); n++) {
			std::map<int, std::vector<int>> by; // prima revendicantă → muchiile ei (distincte) la nod
			for (int f : inc[n]) if (edges[f].alive && edges[f].a != edges[f].b && !lid[f].empty()) { auto& v = by[lid[f][0]]; if (indexOf(v, f) < 0) v.push_back(f); }
			for (const auto& kv : by) {
				if (kv.second.size() <= 2) continue;
				std::vector<std::pair<int, int>> moves;
				for (int f : kv.second) {
					const int far = edges[f].a == (int)n ? edges[f].b : edges[f].a;
					if (inc[far].size() != 2 || ownsAt(kv.first, f, far)) continue;
					int to = -1, cnt = 0;
					for (size_t j = 1; j < lid[f].size(); j++) if (ownsAt(lid[f][j], f, far)) { to = lid[f][j]; cnt++; }
					if (cnt == 1) moves.push_back({f, to});
				}
				if (kv.second.size() - moves.size() == 2) for (const auto& mv : moves) owner[mv.first] = mv.second;
			}
		}
		for (size_t k = 0; k < edges.size(); k++) if (owner[k] >= 0) {
			std::vector<int>& v = lid[k];
			v.erase(v.begin() + indexOf(v, owner[k]));
			v.insert(v.begin(), owner[k]);
		}
	}
	std::unordered_map<int, std::vector<int>> elPix;
	for (int i = 0; i < N; i++) if (rest(i)) { const int el = elAt[own[i]]; if (el) elPix[el].push_back(i); }
	for (size_t mi = 0; mi < masses.size(); mi++) {
		MassW& M = masses[mi];
		auto on = [&](int id) { return nodes[id].masses.count((int)mi) > 0; };
		std::vector<int> att;
		for (size_t k = 0; k < edges.size(); k++) { const Edge& e = edges[k]; if (e.alive && (on(e.a) || on(e.b))) att.push_back((int)k); }
		std::vector<int> wall = M.px;
		for (int k : att) {
			const Edge& e = edges[k];
			if (!on(e.a) || !on(e.b)) continue;
			if (!lid[k].empty()) {
				const int l = lid[k][0];
				bool other = false;
				auto chk = [&](int f) { if (f != k && !lid[f].empty() && lid[f][0] == l) other = true; };
				for (int f : att) { chk(f); if (other) break; }
				if (!other) for (int f : inc[e.a]) { chk(f); if (other) break; }
				if (!other) for (int f : inc[e.b]) { chk(f); if (other) break; }
				if (other) continue;
			}
			for (int el : {k + 1, -(e.a + 1), -(e.b + 1)}) { auto it = elPix.find(el); if (it != elPix.end()) wall.insert(wall.end(), it->second.begin(), it->second.end()); }
		}
		int x0 = W, y0 = H, x1 = 0, y1 = 0;
		for (int i : wall) { const int x = i % W, y = i / W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
		x0 = std::max(0, x0 - 1); y0 = std::max(0, y0 - 1); x1 = std::min(W - 1, x1 + 1); y1 = std::min(H - 1, y1 + 1);
		const int bw = x1 - x0 + 1, bh = y1 - y0 + 1;
		std::vector<uint8_t> st((size_t)bw * bh, 0); std::vector<int> q; // 1 perete, 2 hârtie de afară, 3 gaură
		for (int i : wall) st[(size_t)((i / W) - y0) * bw + (i % W) - x0] = 1;
		auto go = [&](int c, uint8_t v) { if (!st[c]) { st[c] = v; q.push_back(c); } };
		for (int x = 0; x < bw; x++) { go(x, 2); go((bh - 1) * bw + x, 2); }
		for (int y = 0; y < bh; y++) { go(y * bw, 2); go(y * bw + bw - 1, 2); }
		for (size_t h = 0; h < q.size(); h++) {
			const int c = q[h], x = c % bw; const uint8_t v = st[c];
			if (x > 0) go(c - 1, v);
			if (x < bw - 1) go(c + 1, v);
			if (c >= bw) go(c - bw, v);
			if (c + bw < bw * bh) go(c + bw, v);
		}
		q.clear();
		std::set<int> fs;
		int holes = 0;
		for (int c = 0; c < bw * bh; c++) { // componentele închise care au și hârtie (nu doar cerneala altor trăsături)
			if (st[c]) continue;
			std::vector<int> comp{c};
			st[c] = 3;
			for (size_t h = 0; h < comp.size(); h++) {
				const int d = comp[h], x = d % bw;
				const int bs[4] = {x > 0 ? d - 1 : -1, x < bw - 1 ? d + 1 : -1, d >= bw ? d - bw : -1, d + bw < bw * bh ? d + bw : -1};
				for (int b : bs) if (b >= 0 && !st[b]) { st[b] = 3; comp.push_back(b); }
			}
			bool paper = false;
			for (int d : comp) { const int i = (y0 + d / bw) * W + x0 + (d % bw); if (!ink[i]) { paper = true; if (fid[i] > 0) fs.insert(fid[i] - 1); } }
			if (paper) holes++;
		}
		M.holes = holes; M.faces.assign(fs.begin(), fs.end());
	}

	// 10. ieșirea: id-uri compacte; primitivele care revendică fiecare muchie (cea mai revendicată întâi); `through`
	std::vector<int> nodeId(nodes.size(), -1), edgeId(edges.size(), -1);
	{ int c = 0; for (size_t id = 0; id < nodes.size(); id++) if (nodes[id].alive) nodeId[id] = c++; }
	{ int c = 0; for (size_t k = 0; k < edges.size(); k++) if (edges[k].alive) edgeId[k] = c++; }
	auto NID = [&](int id) { if (nodeId[id] < 0) throw std::runtime_error("strokeGraph: muchie vie spre un nod mort (JS ar scrie undefined)"); return nodeId[id]; };
	auto pairs = [&](const std::vector<int>& ks) { // muchiile (distincte) revendicate în primul rând de aceeași primitivă, câte două
		std::vector<int> uniq; std::unordered_set<int> sk2;
		for (int k : ks) if (sk2.insert(k).second) uniq.push_back(k);
		js::OMap<int, std::vector<int>> by;
		for (int k : uniq) { if (lid[k].empty()) continue; by.at(lid[k][0]).push_back(k); }
		std::vector<IPair> out;
		for (const auto& g : by.items) if (g.second.size() == 2) { int u = edgeId[g.second[0]], v = edgeId[g.second[1]]; if (v < u) std::swap(u, v); out.push_back(IPair{{u, v}}); }
		return out;
	};
	auto pos = [&](const std::vector<int>& px) {
		double sx = 0, sy = 0; for (int i : px) { sx += toX(i); sy += toY(i); }
		sx /= (double)px.size(); sy /= (double)px.size();
		int c = px[0]; double bd = js::INF;
		for (int i : px) { const double dx = toX(i) - sx, dy = toY(i) - sy, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; c = i; } }
		return c;
	};
	// punctele muchiilor: centrul cernelii pe normala locală (mijlocul porțiunii continue cu cel puțin jumătate de cerneală)
	std::unordered_map<int, Pair> ref;
	auto centerOn = [&](const std::vector<int>& p, int j) -> Pair {
		const int i = p[j]; const double x = toX(i), y = toY(i);
		const int a = p[std::max(0, j - 2)], b = p[std::min((int)p.size() - 1, j + 2)];
		double ux = toX(b) - toX(a), uy = toY(b) - toY(a);
		const double l = js::hypot(ux, uy);
		if (l < 1e-9) return Pair{{x, y}};
		ux /= l; uy /= l;
		const double nx = -uy, ny = ux, smax = dt[i] + PX, st = PX / 4;
		auto side = [&](double sg) {
			double prev = model.inkAt(x, y), s = 0;
			for (; s + st <= smax; s += st) {
				const double v = model.inkAt(x + sg * (s + st) * nx, y + sg * (s + st) * ny);
				if (v < 0.5) return s + st * (prev - 0.5) / js::max2(1e-9, prev - v);
				prev = v;
			}
			return s;
		};
		const double s1 = side(1), s2 = side(-1), c = (s1 - s2) / 2;
		return Pair{{x + c * nx, y + c * ny}};
	};
	// lobii și șeile unei mase (abatere de la lines.js, S1-B · B1). Lobul: un platou 8-conex de dt egal pe masă, fără niciun
	// vecin de cerneală mai gros (maximul regional al razei discului înscris); punctul lui e pixelul platoului cel mai
	// apropiat de centrul platoului, raza e dt. Șaua: coborând pe dt (la egalitate, indicele pixelului), pixelul care
	// unește două componente ale masei care au fiecare câte un lob — a = lobul cel mai gros al uneia, b al celeilalte
	// (cel mai gros întâi; la egalitate, indicele mai mic). Fiecare maxim e un lob: niciun prag de adâncime, de raport
	// sau de mărime; ce înseamnă lobii hotărăște Stratul 3, prin incidență.
	auto lobesOf = [&](const MassW& M, std::vector<GLobe>& lobes, std::vector<GSaddle>& saddles) {
		const std::vector<int>& px = M.px; const int n = (int)px.size();
		std::unordered_map<int, int> at;
		for (int k = 0; k < n; k++) at[px[k]] = k;
		std::vector<int> lobeOf((size_t)n, -1), peak;
		std::vector<char> seen((size_t)n, 0);
		for (int k0 = 0; k0 < n; k0++) {
			if (seen[k0]) continue;
			const double d0 = dt[px[k0]];
			std::vector<int> P{k0}; seen[k0] = 1; bool top = true;
			for (size_t h = 0; h < P.size(); h++) for (int d : NB) {
				const int b = px[P[h]] + d; if (!ink[b]) continue;
				if (dt[b] > d0) top = false;
				auto it = at.find(b);
				if (it == at.end() || seen[it->second] || !(dt[b] == d0)) continue;
				seen[it->second] = 1; P.push_back(it->second);
			}
			if (!top) continue;
			std::vector<int> pp; for (int k : P) pp.push_back(px[k]);
			const int L = (int)peak.size();
			peak.push_back(pos(pp));
			for (int k : P) lobeOf[k] = L;
		}
		// (ordinea lobilor: cel mai gros întâi; la egalitate, indicele pixelului)
		std::vector<int> ord(peak.size()), rank(peak.size());
		for (size_t L = 0; L < peak.size(); L++) ord[L] = (int)L;
		std::stable_sort(ord.begin(), ord.end(), [&](int u, int v) { return dt[peak[u]] != dt[peak[v]] ? dt[peak[u]] > dt[peak[v]] : peak[u] < peak[v]; });
		for (size_t r = 0; r < ord.size(); r++) { rank[ord[r]] = (int)r; const int c = peak[ord[r]]; lobes.push_back(GLobe{(double)toX(c), (double)toY(c), (double)dt[c]}); }
		for (int& L : lobeOf) if (L >= 0) L = rank[L];
		std::vector<int> byDt((size_t)n);
		for (int k = 0; k < n; k++) byDt[k] = k;
		std::stable_sort(byDt.begin(), byDt.end(), [&](int u, int v) { return dt[px[u]] != dt[px[v]] ? dt[px[u]] > dt[px[v]] : px[u] < px[v]; });
		std::vector<int> par((size_t)n, -1), rep((size_t)n, -1);
		auto find = [&](int k) { while (par[k] != k) { par[k] = par[par[k]]; k = par[k]; } return k; };
		for (int k : byDt) {
			par[k] = k; rep[k] = lobeOf[k];
			for (int d : NB) {
				auto it = at.find(px[k] + d);
				if (it == at.end() || par[it->second] < 0) continue;
				const int a = find(k), b = find(it->second); if (a == b) continue;
				const int la = rep[a], lb = rep[b];
				par[b] = a;
				if (la >= 0 && lb >= 0 && la != lb) {
					const int hi = std::min(la, lb), lo = std::max(la, lb); // (rangul: cel mai gros întâi)
					saddles.push_back(GSaddle{hi, lo, (double)toX(px[k]), (double)toY(px[k]), (double)dt[px[k]]});
					rep[a] = hi;
				} else rep[a] = la >= 0 ? la : lb;
			}
		}
	};
	Graph G;
	for (size_t k = 0; k < edges.size(); k++) {
		const Edge& e = edges[k]; if (!e.alive) continue;
		GEdge o; o.id = edgeId[k]; o.a = NID(e.a); o.b = NID(e.b);
		for (size_t j = 0; j < e.p.size(); j++) { const Pair q = centerOn(e.p, (int)j); if (!ref.count(e.p[j])) ref[e.p[j]] = q; o.points.push_back(q); }
		double len = 0; for (size_t j = 1; j < o.points.size(); j++) len += js::hypot(o.points[j][0] - o.points[j - 1][0], o.points[j][1] - o.points[j - 1][1]);
		for (int i : e.p) o.widths.push_back(js::max2(PX, 2 * dt[i] - PX));
		o.length = len;
		for (int l : lid[k]) o.lineIds.push_back(l + 1);
		G.edges.push_back(std::move(o));
	}
	for (size_t id = 0; id < nodes.size(); id++) {
		const Node& v = nodes[id]; if (!v.alive) continue;
		const int c = pos(v.px);
		GNode o; o.id = nodeId[id]; o.kind = v.kind;
		auto it = ref.find(c);
		if (it != ref.end()) { o.x = it->second[0]; o.y = it->second[1]; } else { o.x = toX(c); o.y = toY(c); }
		for (int i : v.px) o.pixels.push_back(Pair{{(double)toX(i), (double)toY(i)}});
		o.degree = (int)inc[id].size(); o.width = js::max2(PX, 2 * dt[c] - PX);
		if (inc[id].size() >= 3) {
			std::vector<int> ks;
			for (size_t j = 0; j < inc[id].size(); j++) { const int k = inc[id][j]; if (indexOf(inc[id], k) == (int)j && edges[k].a != edges[k].b) ks.push_back(k); }
			o.through = pairs(ks);
		}
		o.masses.assign(v.masses.begin(), v.masses.end());
		if (v.hasLineIds) { o.hasLineIds = true; o.lineIds = IPair{{v.lineIds[0] + 1, v.lineIds[1] + 1}}; }
		G.nodes.push_back(std::move(o));
	}
	for (size_t mi = 0; mi < masses.size(); mi++) {
		const MassW& M = masses[mi];
		double sx = 0, sy = 0; for (int i : M.px) { sx += toX(i); sy += toY(i); }
		GMass o; o.id = (int)mi; o.x = sx / (double)M.px.size(); o.y = sy / (double)M.px.size(); o.area = (double)M.px.size(); o.runs = runsOf(M.px);
		std::vector<int> ks;
		for (size_t id = 0; id < nodes.size(); id++) if (nodes[id].alive && nodes[id].masses.count((int)mi)) { o.nodes.push_back(nodeId[id]); for (int k : inc[id]) ks.push_back(k); }
		o.holes = M.holes; o.faces = M.faces;
		std::vector<int> ks2; for (int k : ks) if (edges[k].a != edges[k].b) ks2.push_back(k);
		o.through = pairs(ks2);
		lobesOf(M, o.lobes, o.saddles);
		G.masses.push_back(std::move(o));
	}
	for (size_t fi = 0; fi < faces.size(); fi++) {
		const FaceW& F = faces[fi];
		GFace o; o.id = (int)fi; o.x = F.x; o.y = F.y; o.area = F.area; o.runs = F.runs;
		for (int k : F.E) o.edges.push_back(edgeId[k]);
		o.masses = F.Ms;
		G.faces.push_back(std::move(o));
	}
	// golurile primitivelor (hârtie sau cerneala altcuiva): `ink` = cât din gol stă pe cerneală
	for (size_t li = 0; li < lines.size(); li++) {
		const Line& L = *lines[li];
		if (L.gapFlags.empty()) continue;
		for (size_t k = 1; k < L.points.size(); k++) {
			if (!gapAt(L, k)) continue;
			const double ax = L.points[k - 1][0], ay = L.points[k - 1][1], bx = L.points[k][0], by = L.points[k][1];
			const int n = (int)js::max2(2, js::ceil(js::hypot(bx - ax, by - ay) / PX) + 1);
			int on = 0;
			for (int j = 0; j < n; j++) {
				const double x = js::round(ax + (bx - ax) * j / (n - 1)), y = js::round(ay + (by - ay) * j / (n - 1));
				if (x >= 0 && y >= 0 && x < W - 2 && y < H - 2 && ink[(size_t)((y + 1) * W + x + 1)]) on++;
			}
			GGap g; g.line = (int)li + 1; g.k = (int)k; g.a = Pair{{ax, ay}}; g.b = Pair{{bx, by}}; g.ink = (double)on / n;
			G.gaps.push_back(g);
		}
	}

	// 11. (2f) CERNEALA NEEXPLICATĂ și DEZACORDURILE dintre reprezentări. Stratul 1 nu hotărăște nimic: expune tot, fără
	//     niciun prag de mărime sau de contrast (un pixel neexplicat e raportat ca oricare altul). Invarianții: apartenența
	//     fiecărui pixel de cerneală (masa, muchia sau nodul care îl deține — pasul 7), conexitatea 8 a măștii, regiunile
	//     închise de graful desenat (conexitate 8/4), ciclurile din incidențe și incluziunea (punct în poligon); nicio
	//     lungime, grosime, unghi sau raport. Clasele (residual, gaură-deschisă) se dau tot numai prin incidență.
	{
		const int nN = (int)nodes.size(), nE = (int)edges.size(), nM = (int)masses.size();
		// proprietarul unui pixel de cerneală: masa m → m; muchia k → nM + k; nodul id → nM + nE + id; −1 = niciunul
		auto ownerOf = [&](int i) -> int {
			if (hasCore && core[i] && massOf[i] >= 0) return massOf[i];
			const int o = own[i];
			if (o < 0) return -1;
			const int el = elAt[o];
			return el > 0 ? nM + el - 1 : el < 0 ? nM + nE + (-el - 1) : -1;
		};
		auto isolated = [&](int id) { return (size_t)id >= inc.size() || inc[id].empty(); };
		auto touchOut = [&](const std::set<int>& es, const std::set<int>& ns, const std::set<int>& ms) {
			GTouch t;
			for (int k : es) t.edges.push_back(edgeId[k]);
			for (int id : ns) t.nodes.push_back(nodeId[id]);
			t.masses.assign(ms.begin(), ms.end());
			std::sort(t.edges.begin(), t.edges.end()); std::sort(t.nodes.begin(), t.nodes.end());
			return t;
		};
		auto addOwner = [&](int q, std::set<int>& es, std::set<int>& ns, std::set<int>& ms) {
			if (q < 0) return;
			if (q < nM) ms.insert(q); else if (q < nM + nE) es.insert(q - nM); else ns.insert(q - nM - nE);
		};
		auto boxOf = [&](const std::vector<int>& px) {
			std::array<double, 4> b{{js::INF, js::INF, -js::INF, -js::INF}};
			for (int i : px) { const double x = toX(i), y = toY(i); b[0] = js::min2(b[0], x); b[1] = js::min2(b[1], y); b[2] = js::max2(b[2], x); b[3] = js::max2(b[3], y); }
			return b;
		};

		// 11a. residual: pixelii deținuți de un nod izolat (grad 0: nicio muchie) sau de niciun element, în afara benzii oricărei
		//      primitive (aceeași bandă cu care pasul 6 dă pixelii primitivelor; o primitivă de un singur punct — discul ei)
		std::vector<uint8_t> cand((size_t)N, 0);
		for (int i = 0; i < N; i++) {
			if (!ink[i]) continue;
			const int q = ownerOf(i);
			if (q < 0 || (q >= nM + nE && isolated(q - nM - nE))) cand[i] = 1;
		}
		for (const auto& Lp : lines) {
			const Line& L = *Lp;
			const auto& p = L.points; const double r = U(L.thickness) / 2 + PX;
			auto seg = [&](double ax, double ay, double bx, double by) {
				const int x0 = (int)js::max2(0, js::floor(js::min2(ax, bx) - r)), x1 = (int)js::min2(W - 3, js::ceil(js::max2(ax, bx) + r));
				const int y0 = (int)js::max2(0, js::floor(js::min2(ay, by) - r)), y1 = (int)js::min2(H - 3, js::ceil(js::max2(ay, by) + r));
				for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
					const int i = (y + 1) * W + x + 1;
					if (cand[i] && distToSeg(x, y, ax, ay, bx, by) <= r) cand[i] = 0;
				}
			};
			for (size_t k = 1; k < p.size(); k++) if (!gapAt(L, k)) seg(p[k - 1][0], p[k - 1][1], p[k][0], p[k][1]);
			if (L.closed && p.size() > 2) seg(p.back()[0], p.back()[1], p[0][0], p[0][1]);
			if (p.size() == 1) seg(p[0][0], p[0][1], p[0][0], p[0][1]);
		}
		std::vector<int32_t> rz((size_t)N, -1);
		for (int i0 = 0; i0 < N; i0++) {
			if (!cand[i0] || rz[i0] >= 0) continue;
			const int id = (int)G.residual.size();
			std::vector<int> C{i0}; rz[i0] = id;
			for (size_t h = 0; h < C.size(); h++) for (int d : NB) { const int b = C[h] + d; if (cand[b] && rz[b] < 0) { rz[b] = id; C.push_back(b); } }
			std::sort(C.begin(), C.end());
			GResidual R; R.id = id; R.area = (double)C.size(); R.runs = runsOf(C); R.box = boxOf(C);
			std::set<int> ow, es, ns, ms;
			double c = -js::INF;
			for (int a : C) {
				const int x = toX(a), y = toY(a);
				c = js::max2(c, model.Pat(x, y) - model.svi(y * model.w + x));
				const int q = ownerOf(a);
				if (q >= nM + nE) { const int nd = q - nM - nE; ow.insert(nd); for (int m : nodes[nd].masses) ms.insert(m); }
				for (int d : NB) { const int b = a + d; if (ink[b] && rz[b] != id) addOwner(ownerOf(b), es, ns, ms); }
			}
			R.contrast = c;
			// clasa, numai prin incidență: nicio muchie și niciun alt nod în jur (nici primitivă — e în afara benzilor) și O
			// SINGURĂ masă atinsă (direct sau prin nodul care deține cerneala) = cerneala de contur a acelei mase
			R.cls = es.empty() && ns.empty() && ms.size() == 1 ? "contur-masă" : "neexplicat";
			for (int nd : ow) R.owners.push_back(nodeId[nd]);
			std::sort(R.owners.begin(), R.owners.end());
			R.touches = touchOut(es, ns, ms);
			G.residual.push_back(std::move(R));
		}

		// componentele grafului: nodurile și masele, unite de muchii și de incidențele nod–masă
		std::vector<int> par((size_t)nN + nM);
		for (size_t v = 0; v < par.size(); v++) par[v] = (int)v;
		auto root = [&](int v) { while (par[v] != v) { par[v] = par[par[v]]; v = par[v]; } return v; };
		auto unite = [&](int u, int v) { u = root(u); v = root(v); if (u == v) return false; par[v] = u; return true; };
		for (const auto& e : edges) if (e.alive) unite(e.a, e.b);
		for (int id = 0; id < nN; id++) if (nodes[id].alive) for (int m : nodes[id].masses) unite(id, nN + m);
		auto compOf = [&](int q) { return q < 0 ? -1 : q < nM ? root(nN + q) : q < nM + nE ? root(edges[q - nM].a) : root(q - nM - nE); };

		// 11b. conexiune: o componentă 8-conexă a măștii care ține două componente ale grafului (contactul lor, pe perechi)
		std::map<std::pair<int, int>, std::vector<std::pair<int, int>>> seam;
		const int FW[4] = {1, W - 1, W, W + 1};
		for (int i = 0; i < N; i++) {
			if (!ink[i]) continue;
			const int ci = compOf(ownerOf(i)); if (ci < 0) continue;
			for (int d : FW) {
				const int j = i + d; if (j >= N || !ink[j]) continue;
				const int cj = compOf(ownerOf(j)); if (cj < 0 || cj == ci) continue;
				if (ci < cj) seam[{ci, cj}].push_back({i, j}); else seam[{cj, ci}].push_back({j, i});
			}
		}
		for (const auto& kv : seam) {
			GDisagree D; D.kind = "conexiune";
			std::set<int> pa, pb, ea, na, ma, eb, nb, mb;
			for (const auto& ij : kv.second) { pa.insert(ij.first); pb.insert(ij.second); }
			for (int i : pa) addOwner(ownerOf(i), ea, na, ma);
			for (int i : pb) addOwner(ownerOf(i), eb, nb, mb);
			std::set<int> all(pa.begin(), pa.end()); all.insert(pb.begin(), pb.end());
			const std::vector<int> px(all.begin(), all.end());
			D.box = boxOf(px);
			for (int i : px) D.pixels.push_back(Pair{{(double)toX(i), (double)toY(i)}});
			D.a = touchOut(ea, na, ma); D.b = touchOut(eb, nb, mb);
			std::set<int> et = ea, nt = na, mt = ma; et.insert(eb.begin(), eb.end()); nt.insert(nb.begin(), nb.end()); mt.insert(mb.begin(), mb.end());
			D.touches = touchOut(et, nt, mt);
			G.disagree.push_back(std::move(D));
		}

		// 11c. gaură-deschisă: o față a măștii (hârtie închisă) pe al cărei contur graful n-are niciun ciclu — muchiile și masele
		//      care o mărginesc (pasul 9) formează o pădure — și care nu e gaura proprie a unei mase
		auto massHole = [&](const FaceW& F, int fi) { for (int m : F.Ms) if (indexOf(masses[m].faces, fi) >= 0) return true; return false; };
		auto faceBox = [&](const FaceW& F) {
			std::array<double, 4> b{{js::INF, js::INF, -js::INF, -js::INF}};
			for (const auto& r : F.runs) { b[0] = js::min2(b[0], r[1]); b[1] = js::min2(b[1], r[0]); b[2] = js::max2(b[2], r[2]); b[3] = js::max2(b[3], r[0]); }
			return b;
		};
		for (size_t fi = 0; fi < faces.size(); fi++) {
			const FaceW& F = faces[fi];
			if (massHole(F, (int)fi)) continue;
			std::map<int, int> lp;
			auto lf = [&](int v) { if (!lp.count(v)) lp[v] = v; while (lp[v] != v) { lp[v] = lp[lp[v]]; v = lp[v]; } return v; };
			auto lu = [&](int u, int v) { u = lf(u); v = lf(v); if (u == v) return false; lp[v] = u; return true; };
			bool cycle = false;
			std::set<std::pair<int, int>> links;
			for (int k : F.E) {
				const Edge& e = edges[k]; if (!e.alive) continue;
				if (e.a == e.b || !lu(e.a, e.b)) { cycle = true; break; }
				for (int v : {e.a, e.b}) for (int m : nodes[v].masses) if (indexOf(F.Ms, m) >= 0) links.insert({v, m});
			}
			if (!cycle) for (const auto& l : links) if (!lu(l.first, nN + l.second)) { cycle = true; break; }
			if (cycle) continue;
			// clasa, numai prin incidență: elementele conturului (muchiile cu nodurile lor, masele) formează UN singur arbore
			// („contur-conex”: graful are toate legăturile, masca are doar mai multe contacte între ele) sau mai mulți
			// („contur-rupt”: graful nu leagă conturul pe care masca îl închide; și conturul fără niciun element)
			std::set<int> parts;
			for (int k : F.E) if (edges[k].alive) parts.insert(lf(edges[k].a));
			for (int m : F.Ms) parts.insert(lf(nN + m));
			GDisagree D; D.kind = "gaură-deschisă"; D.face = (int)fi; D.box = faceBox(F);
			D.cls = parts.size() == 1 ? "contur-conex" : "contur-rupt";
			std::set<int> es, ns, ms(F.Ms.begin(), F.Ms.end());
			for (int k : F.E) if (edges[k].alive) { es.insert(k); ns.insert(edges[k].a); ns.insert(edges[k].b); }
			D.touches = touchOut(es, ns, ms);
			G.disagree.push_back(std::move(D));
		}

		// 11d. ciclu-fără-gaură: graful DESENAT în plan — fiecare masă ca regiune 2D (pixelii nucleului ei), fiecare muchie și
		//      fiecare nod prin pixelii lor (elAt), fiecare incidență nod–masă prin cerneala contactului ei (celula pasului 7 a
		//      pixelului de schelet a cărui cerneală atinge masa, când elementul lui e incident cu ea — pasul 8). Regiunile pe
		//      care desenul le închide (componentele 4-conexe ale restului, fără cea a chenarului) au fie hârtie (o gaură pe care
		//      o are și masca), fie numai cerneală. O regiune fără hârtie e un ciclu al GRAFULUI fără gaură numai dacă muchiile
		//      de pe conturul ei, fără mase, închid un ciclu; dacă ciclul are nevoie de o masă, el trece prin regiunea 2D a
		//      masei — o coardă care nu închide hârtie nu se numără. Numai incidență, conexitate 8/4 și apartenență.
		{
			std::vector<uint8_t> drawn((size_t)N, 0), seed((size_t)N, 0);
			std::vector<int32_t> lab((size_t)N, -1);   // proprietarul desenat, în codul lui ownerOf
			auto code = [&](int el) { return el > 0 ? nM + el - 1 : nM + nE + (-el - 1); };
			for (int i = 0; i < N; i++) {
				if (!ink[i]) continue;
				if (hasCore && core[i] && massOf[i] >= 0) { drawn[i] = 1; lab[i] = massOf[i]; continue; }
				if (elAt[i]) { drawn[i] = 1; lab[i] = code(elAt[i]); }
			}
			auto incident = [&](int el, int m) {
				if (el < 0) return nodes[-el - 1].masses.count(m) > 0;
				const Edge& e = edges[el - 1];
				return nodes[e.a].masses.count(m) > 0 || nodes[e.b].masses.count(m) > 0;
			};
			for (int m = 0; m < nM; m++) for (int a : masses[m].px) for (int d : NB) {
				const int c = a + d; if (!rest(c)) continue;
				const int s = own[c]; if (s < 0 || !elAt[s]) continue;
				if (incident(elAt[s], m)) seed[s] = 1;
			}
			for (int i = 0; i < N; i++) if (!drawn[i] && rest(i) && own[i] >= 0 && seed[own[i]]) { drawn[i] = 1; lab[i] = code(elAt[own[i]]); }
			std::vector<int32_t> reg((size_t)N, -1);
			for (int i0 = 0, rc = 0; i0 < N; i0++) {
				if (drawn[i0] || reg[i0] >= 0) continue;
				std::vector<int> px{i0}; reg[i0] = rc;
				for (size_t h = 0; h < px.size(); h++) {
					const int a = px[h], x = a % W;
					const int bs[4] = {x > 0 ? a - 1 : -1, x < W - 1 ? a + 1 : -1, a - W, a + W};
					for (int b2 : bs) if (b2 >= 0 && b2 < N && !drawn[b2] && reg[b2] < 0) { reg[b2] = rc; px.push_back(b2); }
				}
				if (rc++ == 0) continue; // afară (chenarul)
				bool paper = false;
				for (int a : px) if (!ink[a]) { paper = true; break; }
				if (paper) continue;
				std::set<int> es, ns, ms;
				for (int a : px) for (int d : NB) { const int b2 = a + d; if (drawn[b2]) addOwner(lab[b2], es, ns, ms); }
				std::map<int, int> lp;
				auto lf = [&](int v) { if (!lp.count(v)) lp[v] = v; while (lp[v] != v) { lp[v] = lp[lp[v]]; v = lp[v]; } return v; };
				bool cycle = false;
				for (int k : es) {
					const Edge& e = edges[k]; if (!e.alive) continue;
					const int u = lf(e.a), v = lf(e.b);
					if (u == v) { cycle = true; break; }
					lp[v] = u;
				}
				if (!cycle) continue;
				GDisagree D; D.kind = "ciclu-fără-gaură"; D.box = boxOf(px);
				D.touches = touchOut(es, ns, ms);
				G.disagree.push_back(std::move(D));
			}
		}

		// 11e. inel-plin: o primitivă închisă în al cărei interior (punct în poligon, regula par–impar) nu cade niciun pixel de
		//      hârtie închisă — închisă printre primitive, plină în mască; se dau elementele grafului a căror cerneală e înăuntru
		for (size_t li = 0; li < lines.size(); li++) {
			const Line& L = *lines[li];
			const auto& p = L.points;
			if (!L.closed || p.size() < 3) continue;
			double bx0 = js::INF, by0 = js::INF, bx1 = -js::INF, by1 = -js::INF;
			for (const auto& q : p) { bx0 = js::min2(bx0, q[0]); by0 = js::min2(by0, q[1]); bx1 = js::max2(bx1, q[0]); by1 = js::max2(by1, q[1]); }
			auto inside = [&](double x, double y) {
				bool in = false;
				for (size_t a = 0, b = p.size() - 1; a < p.size(); b = a++) {
					const double ya = p[a][1], yb = p[b][1];
					if ((ya > y) != (yb > y) && x < (p[b][0] - p[a][0]) * (y - ya) / (yb - ya) + p[a][0]) in = !in;
				}
				return in;
			};
			const int x0 = (int)js::max2(0, js::floor(bx0)), x1 = (int)js::min2(W - 3, js::ceil(bx1));
			const int y0 = (int)js::max2(0, js::floor(by0)), y1 = (int)js::min2(H - 3, js::ceil(by1));
			bool hole = false;
			std::set<int> es, ns, ms;
			for (int y = y0; y <= y1 && !hole; y++) for (int x = x0; x <= x1; x++) {
				if (!inside(x, y)) continue;
				const int i = (y + 1) * W + x + 1;
				if (!ink[i]) { if (fid[i] > 0) { hole = true; break; } continue; }
				addOwner(ownerOf(i), es, ns, ms);
			}
			if (hole) continue;
			GDisagree D; D.kind = "inel-plin"; D.line = (int)li + 1; D.box = {{bx0, by0, bx1, by1}};
			D.touches = touchOut(es, ns, ms);
			G.disagree.push_back(std::move(D));
		}
		for (size_t k = 0; k < G.disagree.size(); k++) G.disagree[k].id = (int)k;
	}
	return G;
}

void mapGraph(Graph& g, const std::function<Pair(const Pair&)>& P, const std::function<double(double)>& S, const std::function<double(double)>& A, const std::function<double(double)>* R) {
	for (auto& v : g.nodes) {
		const Pair q = P(Pair{{v.x, v.y}}); v.x = q[0]; v.y = q[1];
		for (auto& p : v.pixels) p = P(p);
		v.width = S(v.width);
	}
	for (auto& e : g.edges) {
		for (auto& p : e.points) p = P(p);
		for (auto& w : e.widths) w = S(w);
		double len = 0; for (size_t j = 1; j < e.points.size(); j++) len += js::hypot(e.points[j][0] - e.points[j - 1][0], e.points[j][1] - e.points[j - 1][1]);
		e.length = R ? (*R)(e.length) : len;
	}
	auto runs = [&](std::vector<Run>& rs) {
		for (auto& r : rs) { const Pair a = P(Pair{{r[1], r[0]}}), b = P(Pair{{r[2], r[0]}}); r = Run{{a[1], a[0], b[0]}}; }
	};
	for (auto& M : g.masses) {
		const Pair q = P(Pair{{M.x, M.y}}); M.x = q[0]; M.y = q[1]; M.area = A(M.area); runs(M.runs);
		for (auto& L : M.lobes) { const Pair c = P(Pair{{L.x, L.y}}); L.x = c[0]; L.y = c[1]; L.r = S(L.r); }
		for (auto& Sd : M.saddles) { const Pair c = P(Pair{{Sd.x, Sd.y}}); Sd.x = c[0]; Sd.y = c[1]; Sd.r = S(Sd.r); }
	}
	for (auto& F : g.faces) { const Pair q = P(Pair{{F.x, F.y}}); F.x = q[0]; F.y = q[1]; F.area = A(F.area); runs(F.runs); }
	for (auto& G : g.gaps) { G.a = P(G.a); G.b = P(G.b); if (R) G.ink = (*R)(G.ink); }
	// (2f) cutiile, pixelii și șirurile cernelii neexplicate și ale dezacordurilor, ca restul grafului
	auto box = [&](std::array<double, 4>& b) { const Pair a = P(Pair{{b[0], b[1]}}), c = P(Pair{{b[2], b[3]}}); b = {{a[0], a[1], c[0], c[1]}}; };
	for (auto& Rz : g.residual) { box(Rz.box); Rz.area = A(Rz.area); runs(Rz.runs); if (R) Rz.contrast = (*R)(Rz.contrast); }
	for (auto& D : g.disagree) { box(D.box); for (auto& p : D.pixels) p = P(p); }
}

} // namespace lines
