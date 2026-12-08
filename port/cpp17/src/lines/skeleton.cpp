// IDSR · port C++17 · lines.js §12 skeletonPass (Zhang–Suen + ramuri + unire prin îmbinări) și coreOf, 1:1 cu JS.
// Stratul 1: defectele cunoscute (eroziunea Zhang–Suen a arcelor scurte) se portează NEATINSE (portare fidelă).
#pragma STDC FP_CONTRACT OFF

#include <memory>
#include <stdexcept>
#include <unordered_map>
#include <unordered_set>

#include "lines.hpp"

namespace lines {

std::vector<uint8_t> coreOf(const InkModel& model, double mW, bool& any) {
	const int W = model.W, H = model.H; const auto& m = model.m; const F32& dt = model.dt; const double R0 = mW / 2 + PX;
	any = false;
	for (size_t i = 0; i < (size_t)W * H; i++) if (dt[i] > R0) { any = true; break; }
	if (!any) return {};
	F32 d2((size_t)W * H); std::vector<uint8_t> core((size_t)W * H, 0);
	chamferDT(W, H, [&](int i) { return !(dt[i] > R0); }, d2);
	for (size_t i = 0; i < (size_t)W * H; i++) if (m[i] && d2[i] <= R0 + PX) core[i] = 1;
	return core;
}

namespace {

struct Br { std::vector<int> p; bool alive = true; };
struct Ref { Br* b; int e; };
struct Piece { std::vector<SkPt> pts; double wd = 0, wdDT = 0; bool closed = false; bool free[2] = {false, false}; };
// o intrare a grilei de acoperire: [L, ax, ay, bx, by, r, ux, uy]
struct CovE { Line* L; double ax, ay, bx, by, r, ux, uy; };

} // namespace

SkRes skeletonPass(const F32& gray, int w, int h, const std::vector<LineP>& lines, const Opts& o, double noise, int pol, const InkModel* modelIn) {
	SkRes none;
	if (o.innerDetail || !o.skeleton) return none;
	InkModelP own;
	if (!modelIn) { own = inkModel(gray, w, h, noise, pol, tileOf(o, w, h, nullptr), 0); modelIn = own.get(); }
	if (!modelIn) return none;
	const InkModel& model = *modelIn;
	const bool dark = model.dark; const double Q = model.Q; const int W = model.W, H = model.H; const F32& dt = model.dt;
	auto inkAt = [&](double x, double y) { return model.inkAt(x, y); };
	const double mW = js::orv(o.skMaxWidth, o.maxWidth);
	std::vector<uint8_t> m = model.m;
	std::vector<int> cand;
	{
		bool anyCore = false;
		const std::vector<uint8_t> core = coreOf(model, mW, anyCore);
		if (anyCore) for (size_t i = 0; i < (size_t)W * H; i++) if (core[i]) m[i] = 0;
		for (int i = 0; i < W * H; i++) if (m[i]) cand.push_back(i);
		std::vector<int> del;
		for (int it = 0, itMax = (int)js::ceil(mW / PX) + 8; it < itMax; it++) {
			size_t changed = 0;
			for (int step = 0; step < 2; step++) {
				del.clear();
				for (size_t k = 0; k < cand.size(); k++) {
					const int i = cand[k]; if (!m[i]) continue;
					const int p0 = m[i - W], p1 = m[i - W + 1], p2 = m[i + 1], p3 = m[i + W + 1], p4 = m[i + W], p5 = m[i + W - 1], p6 = m[i - 1], p7 = m[i - W - 1];
					const int B = p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7;
					if (B < 2 || B > 6) continue;
					const int A = (1 - p0) * p1 + (1 - p1) * p2 + (1 - p2) * p3 + (1 - p3) * p4 + (1 - p4) * p5 + (1 - p5) * p6 + (1 - p6) * p7 + (1 - p7) * p0;
					if (A != 1) continue;
					if (step == 0 ? (p0 * p2 * p4 || p2 * p4 * p6) : (p0 * p2 * p6 || p0 * p4 * p6)) continue;
					del.push_back(i);
				}
				for (int i : del) m[i] = 0;
				changed += del.size();
			}
			std::vector<int> nc; for (int i : cand) if (m[i]) nc.push_back(i);
			cand = std::move(nc);
			if (!changed) break;
		}
	}
	const std::vector<int> sk = cand;
	if (sk.empty()) { SkRes r; r.hasRaw = true; r.raw.m = m; r.raw.mW = mW; return r; }

	// 4. noduri
	const int NB[8] = {-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1};
	std::vector<uint8_t> node((size_t)W * H, 0); std::vector<int32_t> jid((size_t)W * H, -1);
	auto crossN = [&](int i) { int A = 0; for (int j = 0; j < 8; j++) A += (1 - m[i + NB[j]]) * m[i + NB[(j + 1) & 7]]; return A; };
	for (int i : sk) {
		int B = 0; for (int j = 0; j < 8; j++) B += m[i + NB[j]];
		if (!B) { m[i] = 0; continue; }
		const int c = crossN(i);
		if (c <= 1) node[i] = 1; else if (c >= 3) node[i] = 2;
	}
	int nJ = 0;
	for (int i : sk) {
		if (node[i] != 2 || jid[i] >= 0) continue;
		std::vector<int> st{i}; jid[i] = nJ;
		while (st.size()) { const int a = st.back(); st.pop_back(); for (int d : NB) { const int b = a + d; if (node[b] == 2 && jid[b] < 0) { jid[b] = nJ; st.push_back(b); } } }
		nJ++;
	}
	auto adj = [&](int a, int b) { return std::abs((a % W) - (b % W)) <= 1 && std::abs(a / W - b / W) <= 1; };

	// 5. ramuri
	std::vector<uint8_t> vis((size_t)W * H, 0);
	std::vector<std::vector<int>> branches;
	auto trace = [&](int a, int b) {
		std::vector<int> p{a, b}; int prev = a, cur = b;
		if (!node[b]) vis[b] = 1;
		for (long guard = 0; guard < (long)W * H && !node[cur]; guard++) {
			std::vector<int> cs;
			for (int d : NB) {
				const int q = cur + d;
				if (!m[q] || q == prev) continue;
				if (node[q]) { if (p.size() < 4 && (q == a || (node[q] == 2 && jid[q] == jid[a]))) continue; cs.push_back(q); }
				else if (!vis[q]) cs.push_back(q);
			}
			if (cs.empty()) break;
			int nx = -1; for (int q : cs) if (node[q]) { nx = q; break; }
			if (nx < 0) {
				std::vector<int> far; for (int q : cs) if (!adj(q, prev)) far.push_back(q);
				nx = far.size() ? far[0] : cs[0];
				for (int q : cs) {
					if (q == nx || node[q]) continue;
					bool only = true;
					for (int d : NB) { const int r = q + d; if (m[r] && r != cur && r != nx && r != prev) { only = false; break; } }
					if (only) vis[q] = 1;
				}
			}
			p.push_back(nx); if (!node[nx]) vis[nx] = 1; prev = cur; cur = nx;
		}
		return p;
	};
	std::unordered_set<int64_t> seen;
	for (int i : sk) {
		if (!node[i] || !m[i]) continue;
		for (int d : NB) {
			const int q = i + d; if (!m[q]) continue;
			if (node[q]) {
				if (node[i] == 2 && node[q] == 2 && jid[i] == jid[q]) continue;
				const int64_t key = (int64_t)std::min(i, q) * ((int64_t)W * H) + std::max(i, q);
				if (!seen.count(key)) { seen.insert(key); branches.push_back({i, q}); }
				continue;
			}
			if (vis[q]) continue;
			branches.push_back(trace(i, q));
		}
	}
	for (int i : sk) {
		if (node[i] || vis[i] || !m[i]) continue;
		int q = -1; for (int d : NB) { const int r = i + d; if (m[r] && !vis[r] && !node[r]) { q = r; break; } }
		if (q < 0) continue;
		node[i] = 3; vis[i] = 1;
		branches.push_back(trace(i, q));
	}
	SkRaw raw; raw.m = m; raw.mW = mW;

	// 6. curățare: mustățile
	std::vector<std::unique_ptr<Br>> BR;
	for (auto& p : branches) if (p.size() >= 2) { auto b = std::make_unique<Br>(); b->p = p; BR.push_back(std::move(b)); }
	auto endJ = [&](int i) -> long { return node[i] == 2 ? jid[i] : node[i] == 3 ? -2L - i : -1; };
	js::OMap<long, int> tipAt; std::unordered_map<int, std::array<double, 2>> tipDir;
	auto dirFrom = [&](const Br& b, int e, int J) -> std::array<double, 2> {
		const auto& p = b.p; const size_t n = p.size();
		auto at = [&](size_t k) { return e ? p[n - 1 - k] : p[k]; };
		const double Lmax = js::max2(3 * PX, 4 * dt[J] + PX);
		size_t k = 1; double acc = 0;
		for (; k < n; k++) {
			const int a = at(k - 1), c = at(k);
			acc += js::hypot((c % W) - (a % W), c / W - a / W);
			if (acc > Lmax && k > 1) { k--; break; }
			if (tipDir.count(c)) break;
		}
		k = std::min(k, n - 1);
		const int a = at(0), c = at(k); const double dx = (c % W) - (a % W), dy = c / W - a / W, l = js::orv(js::hypot(dx, dy), 1);
		return {dx / l, dy / l};
	};
	auto endsMap = [&]() {
		js::OMap<long, std::vector<Ref>> M;
		for (auto& b : BR) if (b->alive) for (int e : {0, 1}) {
			const long j = endJ(e ? b->p.back() : b->p[0]); if (j < 0) continue;
			M.at(j).push_back(Ref{b.get(), e});
		}
		return M;
	};
	for (int pass = 0; pass < 2; pass++) {
		auto M = endsMap();
		for (auto& bp : BR) {
			Br& b = *bp;
			if (!b.alive) continue;
			const int a = b.p[0], z = b.p.back(); const bool fa = node[a] == 1, fz = node[z] == 1;
			if (fa == fz) continue;
			const int J = fa ? z : a; const long j = endJ(J);
			std::vector<Ref> refs;
			if (j >= 0) { const auto* lst = M.get(j); if (lst) for (const Ref& r : *lst) if (r.b->alive && r.b != &b) refs.push_back(r); }
			if (refs.size() < 2) continue;
			const int E = fa ? a : z;
			if (refs.size() == 2 && b.p.size() <= 1.2 * dt[J] + 2 * PX && !tipAt.has(j)) {
				const int JA = refs[0].e ? refs[0].b->p.back() : refs[0].b->p[0], JB = refs[1].e ? refs[1].b->p.back() : refs[1].b->p[0];
				const auto d1 = dirFrom(*refs[0].b, refs[0].e, JA), d2 = dirFrom(*refs[1].b, refs[1].e, JB), ds = dirFrom(b, fa ? 1 : 0, J);
				const double sx = d1[0] + d2[0], sy = d1[1] + d2[1], sl = js::hypot(sx, sy);
				const double a1 = js::acos(clamp(-(ds[0] * d1[0] + ds[1] * d1[1]), -1, 1)), a2 = js::acos(clamp(-(ds[0] * d2[0] + ds[1] * d2[1]), -1, 1));
				if (refs[0].b != refs[1].b && d1[0] * d2[0] + d1[1] * d2[1] > js::cos(80 * DEG) && sl > 1e-6 &&
						-(ds[0] * sx + ds[1] * sy) / sl >= js::cos(40 * DEG) && js::abs(a1 - a2) < 35 * DEG) {
					b.alive = false; tipAt.set(j, E); tipDir[E] = {-sx / sl, -sy / sl}; continue;
				}
			}
			const double prot = js::hypot((E % W) - (J % W), E / W - J / W) + dt[E] - dt[J];
			if (prot < js::max2(1.2 * PX, 0.6 * dt[J])) b.alive = false;
		}
	}

	// 7. unire prin îmbinări
	auto endsAt = endsMap();
	for (size_t ei = 0; ei < endsAt.items.size(); ei++) {
		const long j = endsAt.items[ei].first;
		for (int guard = 0; guard < 20; guard++) {
			std::vector<Ref> list; for (const Ref& r : endsAt.items[ei].second) if (r.b->alive) list.push_back(r);
			if (list.size() < 2) break;
			bool has = false; Ref bA{nullptr, 0}, bC{nullptr, 0}; double bang = 0;
			for (size_t a = 0; a < list.size(); a++) for (size_t c = a + 1; c < list.size(); c++) {
				const Ref A = list[a], C = list[c]; if (A.b == C.b) continue;
				const int JA = A.e ? A.b->p.back() : A.b->p[0], JC = C.e ? C.b->p.back() : C.b->p[0];
				const auto da = dirFrom(*A.b, A.e, JA), dc = dirFrom(*C.b, C.e, JC);
				const double ang = js::acos(clamp(-(da[0] * dc[0] + da[1] * dc[1]), -1, 1));
				if (!has || ang < bang) { has = true; bA = A; bC = C; bang = ang; }
			}
			if (!has || bang > (list.size() > 2 ? 45 : tipAt.has(j) ? 180 : 150) * DEG) break;
			const Ref A = bA, C = bC;
			std::vector<int> pa = A.b->p; if (!A.e) std::reverse(pa.begin(), pa.end());
			std::vector<int> pc = C.b->p; if (C.e) std::reverse(pc.begin(), pc.end());
			std::vector<int> joined;
			if (list.size() == 2 && tipAt.has(j)) {
				const int J = pa.back(); const int k = (int)js::max2(1, js::round(dt[J]));
				pa.resize((size_t)std::max(2, (int)pa.size() - k));
				pc.erase(pc.begin(), pc.begin() + std::min((int)pc.size() - 2, k));
				joined = pa; joined.push_back(*tipAt.get(j)); joined.insert(joined.end(), pc.begin(), pc.end());
			} else {
				joined = pa;
				const size_t from = adj(pa.back(), pc[0]) && pa.back() != pc[0] ? 0 : 1;
				joined.insert(joined.end(), pc.begin() + from, pc.end());
			}
			auto nbp = std::make_unique<Br>(); nbp->p = joined; Br* nb = nbp.get();
			A.b->alive = false; C.b->alive = false; BR.push_back(std::move(nbp));
			const Ref olds[2] = {Ref{A.b, 1 - A.e}, Ref{C.b, 1 - C.e}}; const int nes[2] = {0, 1};
			for (int q = 0; q < 2; q++) {
				const Br* old = olds[q].b; const int oe = olds[q].e;
				const long jj = endJ(oe ? old->p.back() : old->p[0]);
				if (jj >= 0 && endsAt.has(jj)) endsAt.get(jj)->push_back(Ref{nb, nes[q]});
			}
		}
	}

	// 8. ramuri → puncte sub-pixel și grosime
	auto toX = [&](int i) -> double { return (i % W) - 1; };
	auto toY = [&](int i) -> double { return i / W - 1; };
	std::vector<Piece> pieces;
	for (auto& bp : BR) {
		const Br& b = *bp;
		if (!b.alive) continue;
		const auto& p = b.p; const long n = (long)p.size();
		if (n < 3) continue;
		const bool free0 = node[p[0]] == 1, free1 = node[p[n - 1]] == 1;
		const bool closed = p[0] == p[n - 1];
		std::vector<std::array<double, 2>> nrm; std::vector<double> offs, wids;
		for (long k = 0; k < n; k++) {
			const int a = p[std::max(0L, k - 3)], c = p[std::min(n - 1, k + 3)];
			double dx = toX(c) - toX(a), dy = toY(c) - toY(a); const double l = js::orv(js::hypot(dx, dy), 1); dx /= l; dy /= l;
			const double x = toX(p[k]), y = toY(p[k]), nx = -dy, ny = dx, R = dt[p[k]] + 1.5 * PX;
			double sw = inkAt(x, y), sq = 0;
			for (int sg : {1, -1}) for (double t = 0.25; t <= R + 1e-9; t += 0.25) {
				const double v = inkAt(x + sg * nx * t, y + sg * ny * t); if (v < 0.25) break;
				sw += v; sq += sg * v * t;
			}
			const double lim = js::max2(1.2 * PX, 0.75 * dt[p[k]]);
			nrm.push_back({nx, ny}); offs.push_back(sw > 0 ? clamp(sq / sw, -lim, lim) : 0); wids.push_back(sw * 0.25);
		}
		const long z0 = free0 || closed ? 0 : (long)js::min2(js::round(dt[p[0]]), js::floor((n - 1) / 3.0));
		const long z1 = free1 || closed ? 0 : (long)js::min2(js::round(dt[p[n - 1]]), js::floor((n - 1) / 3.0));
		for (long k = 0; k < z0; k++) offs[k] = offs[z0];
		for (long k = n - z1; k < n; k++) offs[k] = offs[n - 1 - z1];
		std::vector<SkPt> pts(n);
		for (long k = 0; k < n; k++) { pts[k].x = toX(p[k]) + nrm[k][0] * offs[k]; pts[k].y = toY(p[k]) + nrm[k][1] * offs[k]; pts[k].w = k < z0 || k >= n - z1 ? js::NaN : wids[k]; }
		for (long k = 0; k < n; k++) {
			const int i = p[k]; auto f = tipDir.find(i); if (f == tipDir.end() || k == 0 || k == n - 1) continue;
			const auto& d = f->second;
			double t = 0;
			for (double s2 = 0.25 * PX; s2 <= dt[i] + 2.5 * PX; s2 += 0.25 * PX) { if (inkAt(toX(i) + d[0] * s2, toY(i) + d[1] * s2) < 0.5) break; t = s2; }
			pts[k] = SkPt{toX(i) + d[0] * t, toY(i) + d[1] * t, js::NaN, true};
		}
		if (n >= 5) {
			std::vector<SkPt> np(n);
			for (long k = 0; k < n; k++) {
				const SkPt& q = pts[k];
				if (k == 0 || k == n - 1 || q.tip) np[k] = q;
				else np[k] = SkPt{0.25 * pts[k - 1].x + 0.5 * q.x + 0.25 * pts[k + 1].x, 0.25 * pts[k - 1].y + 0.5 * q.y + 0.25 * pts[k + 1].y, q.w, false};
			}
			pts = np;
		}
		auto inK = [&](long k) { return k >= js::min2(n / 3.0, dt[p[0]]) && k <= n - 1 - js::min2(n / 3.0, dt[p[n - 1]]); };
		std::vector<double> inner, dIn, dAll;
		for (long k = 0; k < n; k++) if (inK(k)) { inner.push_back(wids[k]); dIn.push_back(dt[p[k]]); }
		for (long k = 0; k < n; k++) dAll.push_back(dt[p[k]]);
		const double wdDT = js::max2(0, 2 * median(dIn.size() ? dIn : dAll) - PX);
		const double wd = js::max2(0.5, median(inner.size() ? inner : wids));
		auto extend = [&](bool atEnd) {
			const SkPt q = atEnd ? pts.back() : pts[0]; const SkPt r = atEnd ? pts[(size_t)std::max(0L, (long)pts.size() - 5)] : pts[std::min(pts.size() - 1, (size_t)4)];
			double ux = q.x - r.x, uy = q.y - r.y; const double l = js::hypot(ux, uy); if (l < 1e-6) return;
			ux /= l; uy /= l;
			double t = 0;
			for (double s = 0.25 * PX; s <= wd / 2 + 2 * PX; s += 0.25 * PX) { if (inkAt(q.x + ux * s, q.y + uy * s) < 0.5) break; t = s; }
			if (t >= 0.25) { const SkPt e{q.x + ux * t, q.y + uy * t, js::NaN, false}; if (atEnd) pts.push_back(e); else pts.insert(pts.begin(), e); }
		};
		if (!closed) { if (free1) extend(true); if (free0) extend(false); }
		std::vector<SkPt> dense{pts[0]};
		for (size_t k = 1; k < pts.size(); k++) {
			const SkPt& q = pts[k];
			if (js::hypot(q.x - dense.back().x, q.y - dense.back().y) >= 0.5) dense.push_back(q);
			else if (q.tip) dense.back() = q;
		}
		if (dense.size() < 2) continue;
		bool closedLoop = closed;
		if (closed && o.cornerAngle > 0 && dense.size() >= 8) {
			const long N = (long)dense.size() - 1, mm = (long)js::max2(2, js::round(wd / PX + 1));
			long bk = -1; double bt = 0;
			for (long k = 0; k < N; k++) {
				const long ia = (k - mm + N) % N, ic = (k + mm) % N;
				if (ia < 0) throw std::runtime_error("TypeError (JS): dense[" + std::to_string(ia) + "] în skeletonPass (bucla cu colțuri)");
				const SkPt& a = dense[ia]; const SkPt& q = dense[k]; const SkPt& c = dense[ic];
				const double l1 = js::orv(js::hypot(q.x - a.x, q.y - a.y), 1), l2 = js::orv(js::hypot(c.x - q.x, c.y - q.y), 1);
				const double t = angBetween((q.x - a.x) / l1, (q.y - a.y) / l1, (c.x - q.x) / l2, (c.y - q.y) / l2);
				if (t > bt) { bt = t; bk = k; }
			}
			if (bt >= o.cornerAngle * DEG) {
				std::vector<SkPt> rot(dense.begin() + bk, dense.begin() + N);
				rot.insert(rot.end(), dense.begin(), dense.begin() + bk + 1);
				dense = rot; closedLoop = false;
			}
		}
		std::vector<std::vector<SkPt>> byTip;
		size_t st = 0;
		for (size_t k = 0; k < dense.size(); k++) if (dense[k].tip && k > st && k < dense.size() - 1) { byTip.emplace_back(dense.begin() + st, dense.begin() + k + 1); st = k; }
		byTip.emplace_back(dense.begin() + st, dense.end());
		std::vector<std::vector<SkPt>> parts;
		for (const auto& bt : byTip) {
			if (o.cornerAngle > 0 && !closedLoop) for (auto& pc : splitCorners(bt, js::max2(2.5 * PX, 0.8 * wd + PX), o.cornerAngle * DEG)) parts.push_back(pc);
			else parts.push_back(bt);
		}
		for (size_t k = 0; k < parts.size(); k++) {
			const auto& pc = parts[k];
			if (pc.size() < 2) continue;
			std::vector<double> iv; for (const auto& q : pc) iv.push_back(inkAt(q.x, q.y));
			const double cpk = js::max2(0.3, percentile(iv, 0.9));
			std::vector<double> ws; for (const auto& q : pc) if (!std::isnan(q.w)) ws.push_back(q.w / cpk);
			Piece P;
			P.free[0] = (k == 0 && free0 && !closed) || pc[0].tip;
			P.free[1] = (k == parts.size() - 1 && free1 && !closed) || pc.back().tip;
			const double wq = ws.size() >= 2 ? (P.free[0] || P.free[1] || closed ? median(ws) : percentile(ws, ws.size() <= 5 ? 0 : 0.3)) : wd;
			P.pts = pc; P.wd = js::max2(0.5, wq); P.wdDT = wdDT; P.closed = closedLoop && parts.size() == 1;
			pieces.push_back(P);
		}
	}

	// 9. ce a găsit deja prima trecere
	const double GC = 8;
	std::unordered_map<int64_t, std::vector<CovE>> grid;
	auto addSeg = [&](Line* L, double ax, double ay, double bx, double by, double dx, double dy) {
		const double r = U(js::orv(L->thickness, 1)) / 2 + PX, l = js::hypot(bx - ax, by - ay), dl = js::hypot(dx, dy); if (l < 1e-6 || dl < 1e-6) return;
		const CovE e{L, ax, ay, bx, by, r, dx / dl, dy / dl};
		for (double cy = js::floor((js::min2(ay, by) - r) / GC); cy <= js::floor((js::max2(ay, by) + r) / GC); cy++)
			for (double cx = js::floor((js::min2(ax, bx) - r) / GC); cx <= js::floor((js::max2(ax, bx) + r) / GC); cx++) grid[js::key2(cx, cy)].push_back(e);
	};
	for (const auto& Lp : lines) {
		Line* L = Lp.get();
		const auto& p = L->points; const long n = (long)p.size(); const bool st = L->type == "straight";
		for (long k = 1; k < n; k++) {
			const Pair& a = p[std::max(0L, k - 3)]; const Pair& c = p[std::min(n - 1, k + 2)];
			if (L->gapFlags.size() && L->gapFlags[k]) continue;
			addSeg(L, p[k - 1][0], p[k - 1][1], p[k][0], p[k][1], st ? L->seg.x2 - L->seg.x1 : c[0] - a[0], st ? L->seg.y2 - L->seg.y1 : c[1] - a[1]);
		}
	}
	const double COS = js::cos(30 * DEG);
	auto dirAtPt = [](const std::vector<SkPt>& pc, size_t k) -> std::array<double, 2> {
		const SkPt& a = pc[k >= 2 ? k - 2 : 0]; const SkPt& c = pc[std::min(pc.size() - 1, k + 2)]; const double l = js::orv(js::hypot(c.x - a.x, c.y - a.y), 1);
		return {(c.x - a.x) / l, (c.y - a.y) / l};
	};
	auto sideOf = [&](const std::vector<SkPt>& pc, size_t k, double wd, double extra = 1.2) -> std::array<double, 2> {
		const auto u = dirAtPt(pc, k); const SkPt& q = pc[k]; const double so = wd / 2 + extra;
		return {inkAt(q.x - u[1] * so, q.y + u[0] * so), inkAt(q.x + u[1] * so, q.y - u[0] * so)};
	};
	auto longEnough = [&](const std::vector<SkPt>& pc, double wd, const bool* free) -> bool {
		const double L = chainLen(pc);
		if (free[0] || free[1]) return L >= minLen(o, wd);
		if (L < js::max2(2 * PX, o.minAspect * wd)) return false;
		for (size_t k = 1; k + 1 < pc.size(); k++) { const auto ab = sideOf(pc, k, wd, 0.7); if (js::max2(ab[0], ab[1]) < 0.5) return true; }
		return false;
	};
	auto coverersAt = [&](double x, double y, double ux, double uy) {
		std::vector<Line*> out;
		auto f = grid.find(js::key2(js::floor(x / GC), js::floor(y / GC)));
		if (f == grid.end()) return out;
		for (const CovE& e : f->second) {
			if (std::find(out.begin(), out.end(), e.L) != out.end()) continue;
			if (js::abs(ux * e.ux + uy * e.uy) >= COS && distToSeg(x, y, e.ax, e.ay, e.bx, e.by) <= e.r) out.push_back(e.L);
		}
		return out;
	};
	auto containedIn = [&](const Line& M, const std::vector<SkPt>& q, double wd) -> bool {
		if (js::orv(M.length, 0) > 40 * U(wd) || chainLen(q) + 2 * PX < js::orv(M.length, 0)) return false;
		const double tr = js::max2(js::orv(M.thickness, 1), wd) / js::max2(0.5 * PX, js::min2(js::orv(M.thickness, 1), wd));
		if (tr > 1.6) return false;
		const double tol = U(wd) / 2 + PX;
		size_t inside = 0; const long nm = (long)M.points.size();
		for (long k = 0; k < nm; k++) {
			const double x = M.points[k][0], y = M.points[k][1];
			double best = js::INF; size_t bk = 0;
			for (size_t j = 1; j < q.size(); j++) { const double d = distToSeg(x, y, q[j - 1].x, q[j - 1].y, q[j].x, q[j].y); if (d < best) { best = d; bk = j; } }
			if (best > tol) continue;
			const Pair& a = M.points[std::max(0L, k - 1)]; const Pair& c = M.points[std::min(nm - 1, k + 1)];
			const double l = js::hypot(c[0] - a[0], c[1] - a[1]), ux = js::truthy(l) ? (c[0] - a[0]) / l : 0, uy = js::truthy(l) ? (c[1] - a[1]) / l : 0;
			const auto v = dirAtPt(q, bk);
			if (!js::truthy(l) || js::abs(ux * v[0] + uy * v[1]) >= COS) inside++;
		}
		return inside >= 0.8 * M.points.size();
	};
	std::vector<LineP> add; std::vector<Line*> drop;
	auto dropHas = [&](const Line* M) { return std::find(drop.begin(), drop.end(), M) != drop.end(); };
	auto robustLine = [&](const std::vector<SkPt>& pc, double wd, double L) -> bool {
		const size_t n = pc.size(); if (n < 6 || L < js::max2(3 * PX, 5 * U(wd))) return false;
		const double snap = js::max2(0.6 * PX, 0.3 * wd), maxRun = 8 * U(wd);
		std::vector<SkPt> inl = pc; Fit f; double mx = 0, my = 0;
		for (int it = 0; it < 3; it++) {
			f = fitLine(inl);
			mx = 0; for (const auto& q : inl) mx = mx + q.x; mx /= inl.size();
			my = 0; for (const auto& q : inl) my = my + q.y; my /= inl.size();
			std::vector<SkPt> nx; for (const auto& q : pc) if (js::abs(-(q.x - mx) * f.uy + (q.y - my) * f.ux) <= snap) nx.push_back(q);
			if (nx.size() < 3) return false;
			inl = nx;
		}
		if (inl.size() < 0.7 * n) return false;
		std::vector<double> dev; for (const auto& q : pc) dev.push_back(js::abs(-(q.x - mx) * f.uy + (q.y - my) * f.ux));
		if (js::maxOf(dev) > js::max2(2 * PX, 2 * wd)) return false;
		const std::vector<double> sa = arcLengths(pc);
		for (size_t k = 0; k < n;) {
			if (dev[k] <= snap) { k++; continue; }
			size_t e = k; while (e + 1 < n && dev[e + 1] > snap) e++;
			if (k == 0 || e == n - 1 || sa[std::min(n - 1, e + 1)] - sa[k - 1] > maxRun) return false;
			k = e + 1;
		}
		return true;
	};
	auto isStraight = [&](const std::vector<SkPt>& pc, double wd, const Fit& f, double L) {
		return (f.maxDev <= js::min2(tolS(o, L, wd), 0.3 * PX + 0.12 * L) && f.rms <= js::max2(0.35 * PX, 0.15 * wd)) ||
			(wd >= 2 * PX && L >= 3 * wd && f.maxDev <= 0.5 * wd && f.rms <= 0.25 * wd) || robustLine(pc, wd, L);
	};
	auto ovalBlob = [&](const std::vector<SkPt>& pc, double wd) -> bool {
		const double L = chainLen(pc);
		if (wd < 3 * PX || L >= 3 * wd || pc.size() < 2) return false;
		const Fit f = fitLine(pc);
		return taperRatio([&](double x, double y) { return inkAt(x, y); }, f.x1, f.y1, f.x2, f.y2, wd) < 0.9;
	};
	auto angleOf = [](const Fit& f) { return js::mod(js::mod(js::atan2(-(f.y2 - f.y1), f.x2 - f.x1) / DEG, 180) + 180, 180); };
	auto emit = [&](const std::vector<SkPt>& pc, double wd, bool closedP) {
		const double L = chainLen(pc); const Fit f = fitLine(pc);
		const bool straight = !closedP && isStraight(pc, wd, f, L);
		std::vector<double> cs; for (const auto& q : pc) cs.push_back(inkAt(q.x, q.y) * (model.Pat(q.x, q.y) - Q));
		auto N = std::make_shared<Line>();
		N->type = straight ? "straight" : "curve"; N->closed = closedP; N->polarity = dark ? "dark" : "light";
		N->length = straight ? js::hypot(f.x2 - f.x1, f.y2 - f.y1) : L; N->angle = angleOf(f); N->thickness = wd; N->contrast = median(cs);
		N->maxDev = f.maxDev; N->rms = f.rms; N->gaps = 0; N->gapLength = 0; N->tokens = 0;
		N->seg = Seg{f.x1, f.y1, f.x2, f.y2};
		for (const auto& q : pc) { N->points.push_back(Pair{q.x, q.y}); N->gapFlags.push_back(0); }
		N->skeleton = true;
		add.push_back(N);
	};
	for (const Piece& P : pieces) {
		const double wmax = js::max2(P.wd, P.wdDT);
		if (P.wd > mW || !longEnough(P.pts, wmax, P.free)) continue;
		if (!P.closed && ovalBlob(P.pts, wmax)) continue;
		const auto& pc = P.pts; const size_t n = pc.size();
		std::vector<std::vector<Line*>> cov(n);
		for (size_t k = 0; k < n; k++) { const auto u = dirAtPt(pc, k); cov[k] = coverersAt(pc[k].x, pc[k].y, u[0], u[1]); }
		std::vector<double> freshK(n, 0);
		for (size_t k = 0; k < n; k++) {
			if (cov[k].size()) { freshK[k] = 0; continue; }
			const auto ab = sideOf(pc, k, P.wd);
			freshK[k] = js::min2(ab[0], ab[1]) < 0.3 ? (k ? js::hypot(pc[k].x - pc[k - 1].x, pc[k].y - pc[k - 1].y) : 0.5) : 0;
		}
		double fresh = 0; for (double v : freshK) fresh = fresh + v;
		bool anyCov = false; for (const auto& c : cov) if (c.size()) { anyCov = true; break; }
		if (fresh < (anyCov ? js::max2(2 * PX, 0.6 * P.wd) : 0.5 * PX)) continue;
		std::vector<Line*> coverers; std::unordered_set<Line*> covSet;
		for (const auto& c : cov) for (Line* M : c) if (!covSet.count(M)) { covSet.insert(M); coverers.push_back(M); }
		const bool pStraight = !P.closed && isStraight(pc, P.wd, fitLine(pc), chainLen(pc));
		std::vector<Line*> contained; std::unordered_set<Line*> contSet;
		for (Line* M : coverers) if ((pStraight || P.closed || M->type != "straight") && containedIn(*M, pc, P.wd)) { contained.push_back(M); contSet.insert(M); }
		std::vector<bool> pers(n);
		for (size_t k = 0; k < n; k++) { bool s = false; for (Line* M : cov[k]) if (!contSet.count(M)) { s = true; break; } pers[k] = s; }
		for (size_t k = 0; k < n;) {
			if (pers[k]) { k++; continue; }
			size_t e = k; while (e + 1 < n && !pers[e + 1]) e++;
			const size_t a = k > 0 ? k - 1 : 0, z = std::min(n - 1, e + 1);
			const std::vector<SkPt> run(pc.begin() + a, pc.begin() + z + 1);
			const bool whole = a == 0 && z == n - 1; const bool free[2] = {P.free[0] && a == 0, P.free[1] && z == n - 1};
			double rf = 0; for (size_t j = a; j <= z; j++) rf += freshK[j];
			if (run.size() >= 2 && longEnough(run, wmax, free) && !ovalBlob(run, wmax) && (whole || (chainLen(run) >= js::max2(3 * PX, 1.5 * P.wd) && rf >= js::max2(2 * PX, 0.6 * P.wd)))) {
				emit(run, P.wd, whole && P.closed);
				for (Line* M : contained) if (!dropHas(M) && containedIn(*M, run, P.wd)) drop.push_back(M);
			}
			k = e + 1;
		}
	}
	if (add.empty()) { SkRes r; r.hasRaw = true; r.raw = raw; return r; }

	// 10. capăt la capăt
	auto endDir = [](const std::vector<Pair>& pts, int atEnd, double th) -> std::array<double, 2> {
		const size_t n = pts.size(); const Pair& q = atEnd ? pts[n - 1] : pts[0]; const double dd = 3 * U(th);
		Pair r = q; double acc = 0;
		for (size_t k = 1; k < n; k++) {
			const Pair& c = atEnd ? pts[n - 1 - k] : pts[k]; const Pair& pr = atEnd ? pts[n - k] : pts[k - 1];
			acc += js::hypot(c[0] - pr[0], c[1] - pr[1]); r = c;
			if (acc >= dd) break;
		}
		const double l = js::orv(js::hypot(q[0] - r[0], q[1] - r[1]), 1);
		return {(q[0] - r[0]) / l, (q[1] - r[1]) / l};
	};
	const double EG = 16 * PX;
	struct ER { Line* M; int e; };
	std::unordered_map<int64_t, std::vector<ER>> ends;
	for (const auto& Mp : lines) {
		Line* M = Mp.get();
		if (dropHas(M) || M->closed || js::orv(M->length, 0) > 40 * U(M->thickness)) continue;
		for (int e : {0, 1}) {
			const Pair& q = e ? M->points.back() : M->points[0];
			ends[js::key2(js::floor(q[0] / EG), js::floor(q[1] / EG))].push_back(ER{M, e});
		}
	}
	for (auto& Np : add) {
		Line& N = *Np;
		if (N.closed) continue;
		for (int atEnd : {1, 0}) {
			const Pair q = atEnd ? N.points.back() : N.points[0]; const auto dN = endDir(N.points, atEnd, N.thickness);
			const double tol = js::max2(1.5 * PX, N.thickness / 2 + PX);
			bool has = false; ER best{nullptr, 0}; double bturn = 0;
			for (double gy_ = js::floor((q[1] - tol) / EG); gy_ <= js::floor((q[1] + tol) / EG); gy_++)
				for (double gx_ = js::floor((q[0] - tol) / EG); gx_ <= js::floor((q[0] + tol) / EG); gx_++) {
					auto f = ends.find(js::key2(gx_, gy_)); if (f == ends.end()) continue;
					for (const ER& r : f->second) {
						if (dropHas(r.M)) continue;
						const Pair& mm = r.e ? r.M->points.back() : r.M->points[0]; const double d = js::hypot(mm[0] - q[0], mm[1] - q[1]);
						if (d > tol) continue;
						const double tr = js::max2(js::orv(r.M->thickness, 1), N.thickness) / js::max2(0.5, js::min2(js::orv(r.M->thickness, 1), N.thickness));
						if (tr > 1.6) continue;
						const auto dM = endDir(r.M->points, r.e, r.M->thickness);
						const double turn = js::acos(clamp(-(dN[0] * dM[0] + dN[1] * dM[1]), -1, 1));
						if (turn > o.cornerAngle * DEG) continue;
						if (!has || turn < bturn) { has = true; best = r; bturn = turn; }
					}
				}
			if (!has) continue;
			std::vector<Pair> mp = best.M->points; if (best.e) std::reverse(mp.begin(), mp.end());
			std::vector<Pair> pts;
			if (atEnd) { pts = N.points; pts.insert(pts.end(), mp.begin(), mp.end()); }
			else { std::reverse(mp.begin(), mp.end()); pts = mp; pts.insert(pts.end(), N.points.begin(), N.points.end()); }
			std::vector<XY> pc; for (const auto& pq : pts) pc.push_back(XY{pq[0], pq[1]});
			const double L = chainLen(pc); const Fit f = fitLine(pc);
			std::vector<SkPt> pcs; for (const auto& pq : pts) pcs.push_back(SkPt{pq[0], pq[1], js::NaN, false});
			const bool straight = isStraight(pcs, N.thickness, f, L);
			if (best.M->type == "straight" && !straight) {
				std::vector<XY> np; for (const auto& pq : N.points) np.push_back(XY{pq[0], pq[1]});
				if (chainLen(np) < js::max2(3 * U(N.thickness), 4 * PX)) N.stub = true;
				continue;
			}
			drop.push_back(best.M);
			N.type = straight ? "straight" : "curve"; N.length = straight ? js::hypot(f.x2 - f.x1, f.y2 - f.y1) : L;
			N.angle = angleOf(f); N.maxDev = f.maxDev; N.rms = f.rms;
			N.seg = Seg{f.x1, f.y1, f.x2, f.y2}; N.points = pts; N.gapFlags.assign(pts.size(), 0);
		}
	}
	SkRes r;
	for (auto& N : add) if (!N->stub) r.add.push_back(N);
	r.drop = drop; r.hasRaw = true; r.raw = raw;
	return r;
}

} // namespace lines
