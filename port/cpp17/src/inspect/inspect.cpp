// IDSR · port C++17 · inspect.js, 1:1 (calea DEFAULTS). Comentariile regulilor stau în inspect.js; aici portarea lor.
//   • Float32Array (cov, budget, dl): js::F32 — stocare float, comparații în double, ca în JS; cozile JS de numere
//     (qb) rămân double.
//   • Indicii „(y + dy) * w + x + dx” se calculează ca în JS, inclusiv când x + dx iese din rând (cheia nimerește
//     atunci în rândul vecin, exact ca în Map/Set-ul din JS).
//   • Set-urile iterate (roots, parts, cand) păstrează ordinea inserției.
#pragma STDC FP_CONTRACT OFF

#include "inspect.hpp"

#include <algorithm>
#include <array>
#include <functional>
#include <stdexcept>
#include <unordered_map>
#include <unordered_set>

namespace inspect {

using lines::PX;
using js::F32;
using Pair = std::array<double, 2>;
constexpr double DEG = js::PI / 180;
inline double U(double t) { return t > PX ? t : PX; }
inline double clamp01(double v) { return js::max2(0, js::min2(1, v)); } // Math.max(0, Math.min(1, v))

struct Opts {
	double contrast = 0.08, waist = 0.75, hollowFrac = 0.1, minMinor = 2, attach = 1.5, endRadius = 4;
	double coreFrac = 0.45, rimFrac = 0.7, centerEmpty = 0.5;
};

namespace {

// ------------------------------------------------------------------ algebră mică
using V3 = std::array<double, 3>;
using M3 = std::array<V3, 3>;
bool inv3(const M3& M, M3& out) {
	const double a = M[0][0], b = M[0][1], c = M[0][2], d = M[1][0], e = M[1][1], f = M[1][2], g = M[2][0], h = M[2][1], i = M[2][2];
	const double A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
	const double det = a * A + b * B + c * C;
	if (!(js::abs(det) > 1e-300)) return false;
	out = M3{{V3{{A / det, -(b * i - c * h) / det, (b * f - c * e) / det}},
		V3{{B / det, (a * i - c * g) / det, -(a * f - c * d) / det}},
		V3{{C / det, -(a * h - b * g) / det, (a * e - b * d) / det}}}};
	return true;
}
M3 mul3(const M3& X, const M3& Y) {
	M3 R;
	for (int r = 0; r < 3; r++) for (int j = 0; j < 3; j++) R[r][j] = X[r][0] * Y[0][j] + X[r][1] * Y[1][j] + X[r][2] * Y[2][j];
	return R;
}
M3 tr3(const M3& X) { M3 R; for (int j = 0; j < 3; j++) R[j] = V3{{X[0][j], X[1][j], X[2][j]}}; return R; }
V3 cross(const V3& u, const V3& v) { return V3{{u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]}}; }
// rădăcinile reale ale lui λ³ + p2·λ² + p1·λ + p0
std::vector<double> cubicRoots(double p2, double p1, double p0) {
	const double q = (3 * p1 - p2 * p2) / 9, r = (9 * p2 * p1 - 27 * p0 - 2 * p2 * p2 * p2) / 54, D = q * q * q + r * r, sh = -p2 / 3;
	if (D > 0) { const double s = js::cbrt(r + js::sqrt(D)), t = js::cbrt(r - js::sqrt(D)); return {sh + s + t}; }
	if (q == 0) return {sh};
	const double th = js::acos(js::max2(-1, js::min2(1, r / js::sqrt(-q * q * q)))), m = 2 * js::sqrt(-q);
	return {sh + m * js::cos(th / 3), sh + m * js::cos((th + 2 * js::PI) / 3), sh + m * js::cos((th + 4 * js::PI) / 3)};
}
bool nullVec(const M3& M, V3& out) { // vectorul nul al unei matrice 3×3 singulare (cel mai bine condiționat produs vectorial)
	const V3 c[3] = {cross(M[0], M[1]), cross(M[0], M[2]), cross(M[1], M[2])};
	V3 best = c[0]; double bn = 0;
	for (const V3& v : c) { const double n = js::hypot3(v[0], v[1], v[2]); if (n > bn) { bn = n; best = v; } }
	if (!(bn > 0)) return false;
	out = V3{{best[0] / bn, best[1] / bn, best[2] / bn}};
	return true;
}

// ------------------------------------------------------------------ ELIPSĂ (Fitzgibbon–Pilu–Fisher, forma Halír–Flusser)
struct Conic { double cx = 0, cy = 0, a = 0, b = 0, theta = 0; };
bool conicToEllipse(double A, double B, double C, double D, double E, double F, Conic& out) {
	const double den = B * B - 4 * A * C;
	if (!(den < 0)) return false;
	const double xc = (2 * C * D - B * E) / den, yc = (2 * A * E - B * D) / den;
	const double F0 = A * xc * xc + B * xc * yc + C * yc * yc + D * xc + E * yc + F;
	const double tr = A + C, rt = js::hypot(A - C, B), l1 = (tr + rt) / 2, l2 = (tr - rt) / 2;
	const double q1 = -F0 / l1, q2 = -F0 / l2;
	if (!(q1 > 0 && q2 > 0)) return false;
	const double r1 = js::sqrt(q1), r2 = js::sqrt(q2);
	const double lm = js::abs(l1) < js::abs(l2) ? l1 : l2, a = js::max2(r1, r2), b = js::min2(r1, r2);
	double vx = B / 2, vy = lm - A;
	if (js::abs(vx) + js::abs(vy) < 1e-12) { vx = lm - C; vy = B / 2; }
	if (js::abs(vx) + js::abs(vy) < 1e-12) { vx = 1; vy = 0; }
	out = Conic{xc, yc, a, b, js::atan2(vy, vx)};
	return true;
}
struct EFit { double cx = 0, cy = 0, a = 0, b = 0, theta = 0, mx = 0, my = 0, s = 0; double conic[6] = {0, 0, 0, 0, 0, 0}; };
// distanța Sampson (în coordonatele imaginii)
double edist(const EFit& f, const Pair& P) {
	const double x = (P[0] - f.mx) / f.s, y = (P[1] - f.my) / f.s;
	const double A = f.conic[0], B = f.conic[1], C = f.conic[2], D = f.conic[3], E = f.conic[4];
	const double q = A * x * x + B * x * y + C * y * y + D * x + E * y + f.conic[5];
	const double gx = 2 * A * x + B * y + D, gy = B * x + 2 * C * y + E, g = js::hypot(gx, gy);
	return g > 0 ? js::abs(q) / g * f.s : js::INF;
}
bool fitEllipseOnce(const std::vector<Pair>& pts, EFit& out) {
	const size_t n = pts.size(); if (n < 6) return false;
	double mx = 0, my = 0; for (const auto& p : pts) { mx += p[0]; my += p[1]; } mx /= n; my /= n;
	double s = 0; for (const auto& p : pts) { const double dx = p[0] - mx, dy = p[1] - my; s += dx * dx + dy * dy; }
	s = js::sqrt(s / n); if (!(s > 0)) return false;
	M3 S1{}, S2{}, S3{};
	for (const auto& p : pts) {
		const double x = (p[0] - mx) / s, y = (p[1] - my) / s;
		const double d1[3] = {x * x, x * y, y * y}, d2[3] = {x, y, 1};
		for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) { S1[i][j] += d1[i] * d1[j]; S2[i][j] += d1[i] * d2[j]; S3[i][j] += d2[i] * d2[j]; }
	}
	M3 S3i; if (!inv3(S3, S3i)) return false;
	M3 T = mul3(S3i, tr3(S2));
	for (auto& r : T) for (auto& v : r) v = -v;
	const M3 S2T = mul3(S2, T);
	M3 M; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) M[i][j] = S1[i][j] + S2T[i][j];
	M3 Mp; for (int j = 0; j < 3; j++) { Mp[0][j] = M[2][j] / 2; Mp[1][j] = -M[1][j]; Mp[2][j] = M[0][j] / 2; } // C1⁻¹·M
	const double tr = Mp[0][0] + Mp[1][1] + Mp[2][2];
	const double m2 = Mp[0][0] * Mp[1][1] - Mp[0][1] * Mp[1][0] + Mp[0][0] * Mp[2][2] - Mp[0][2] * Mp[2][0] + Mp[1][1] * Mp[2][2] - Mp[1][2] * Mp[2][1];
	const double det = Mp[0][0] * (Mp[1][1] * Mp[2][2] - Mp[1][2] * Mp[2][1]) - Mp[0][1] * (Mp[1][0] * Mp[2][2] - Mp[1][2] * Mp[2][0]) + Mp[0][2] * (Mp[1][0] * Mp[2][1] - Mp[1][1] * Mp[2][0]);
	bool has = false; V3 a1{}; double bestCond = 0;
	for (double lam : cubicRoots(-tr, m2, -det)) {
		M3 X; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) X[i][j] = Mp[i][j] - (i == j ? lam : 0);
		V3 v; if (!nullVec(X, v)) continue;
		const double cond = 4 * v[0] * v[2] - v[1] * v[1];
		if (cond > bestCond) { bestCond = cond; a1 = v; has = true; }
	}
	if (!has) return false;
	V3 a2; for (int r = 0; r < 3; r++) a2[r] = T[r][0] * a1[0] + T[r][1] * a1[1] + T[r][2] * a1[2];
	Conic e; if (!conicToEllipse(a1[0], a1[1], a1[2], a2[0], a2[1], a2[2], e)) return false;
	out.mx = mx; out.my = my; out.s = s;
	const double cn[6] = {a1[0], a1[1], a1[2], a2[0], a2[1], a2[2]};
	for (int k = 0; k < 6; k++) out.conic[k] = cn[k];
	out.cx = mx + s * e.cx; out.cy = my + s * e.cy; out.a = s * e.a; out.b = s * e.b; out.theta = e.theta;
	return true;
}
bool fitEllipse(const std::vector<Pair>& points, Ellipse& out) {
	std::vector<Pair> pts = points; EFit f; bool ok = fitEllipseOnce(pts, f);
	for (int it = 0; it < 2 && ok; it++) {
		std::vector<double> d; d.reserve(pts.size()); for (const auto& p : pts) d.push_back(edist(f, p));
		const double mad = 1.4826 * lines::percentile(d, 0.5), lim = js::max2(3 * mad, 0.5 * PX);
		std::vector<Pair> keep; for (size_t k = 0; k < pts.size(); k++) if (d[k] <= lim) keep.push_back(pts[k]);
		if (keep.size() == pts.size() || keep.size() < 6) break;
		EFit g; if (!fitEllipseOnce(keep, g)) break;
		pts = keep; f = g;
	}
	if (!ok) return false;
	double ss = 0; for (const auto& p : pts) { const double v = edist(f, p); ss = ss + v * v; }
	out.cx = f.cx; out.cy = f.cy; out.a = f.a; out.b = f.b;
	out.angle = js::mod(js::mod(-f.theta / DEG, 180) + 180, 180); // grade, cu y în sus (ca la liniile din lines.js)
	out.rms = js::sqrt(ss / pts.size()); out.used = (int)pts.size(); out.total = (int)points.size();
	return true;
}

// aria înfășurătoarei convexe a unui set de pixeli (pătrate de latură 1), ca la Pick
struct IP { double x, y; };
inline double crossP(const IP& o, const IP& a, const IP& b) { return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); }
std::vector<IP> convexHull(std::vector<IP> P) {
	std::sort(P.begin(), P.end(), [](const IP& a, const IP& b) { return a.x != b.x ? a.x < b.x : a.y < b.y; });
	std::vector<IP> lo, hi;
	for (const IP& p : P) { while (lo.size() >= 2 && crossP(lo[lo.size() - 2], lo[lo.size() - 1], p) <= 0) lo.pop_back(); lo.push_back(p); }
	for (long k = (long)P.size() - 1; k >= 0; k--) { const IP p = P[k]; while (hi.size() >= 2 && crossP(hi[hi.size() - 2], hi[hi.size() - 1], p) <= 0) hi.pop_back(); hi.push_back(p); }
	std::vector<IP> H(lo.begin(), lo.end() - 1);
	H.insert(H.end(), hi.begin(), hi.end() - 1);
	return H;
}
double hullArea(const std::vector<IP>& P0) {
	if (P0.size() < 3) return (double)P0.size();
	const std::vector<IP> H = convexHull(P0);
	double a2 = 0, per = 0;
	for (size_t k = 0; k < H.size(); k++) { const IP p = H[k], q = H[(k + 1) % H.size()]; a2 += p.x * q.y - q.x * p.y; per += js::hypot(q.x - p.x, q.y - p.y); }
	return js::abs(a2) / 2 + per / 2 + 1;
}

// insertion-ordered set de întregi (Set din JS, iterat)
struct OSet {
	std::vector<int> v; std::unordered_set<int> s;
	void add(int x) { if (s.insert(x).second) v.push_back(x); }
	bool has(int x) const { return s.count(x) > 0; }
	size_t size() const { return v.size(); }
};

} // namespace

// ------------------------------------------------------------------ contextul
struct Seg { int li; double ax, ay, bx, by, r, t; };
struct Ctx {
	Opts o; int w = 0, h = 0; const F32* gray = nullptr; lines::InkModelP model;
	const std::vector<lines::LineP>* lines = nullptr;
	std::vector<Seg> segs; std::unordered_map<int64_t, std::vector<int>> grid; int GC = 32;
};
struct Box { int x0, y0, x1, y1; };
struct Part { std::vector<int> pix; std::shared_ptr<const std::vector<int>> wall; };

namespace {

const std::vector<int> kEmpty;
inline const std::vector<int>& wallOf(const Part& p) { return p.wall ? *p.wall : kEmpty; }
inline int64_t gkey(double cx, double cy) { return js::key2(cx, cy); }

// harta „explicat” într-o fereastră: grosimea liniei (dintre cele acceptate de `use`) care acoperă fiecare pixel
F32 covIn(const Ctx& ctx, const Box& box, const std::function<bool(int)>& use) {
	const int bw = box.x1 - box.x0 + 1, bh = box.y1 - box.y0 + 1;
	if ((long long)bw * bh < 0) throw std::runtime_error("RangeError: Invalid typed array length (fereastra inspectată e în afara imaginii)");
	F32 cov((size_t)((long long)bw * bh));
	std::unordered_set<int> seen;
	for (double cy = js::floor(box.y0 / (double)ctx.GC); cy <= js::floor(box.y1 / (double)ctx.GC); cy++) for (double cx = js::floor(box.x0 / (double)ctx.GC); cx <= js::floor(box.x1 / (double)ctx.GC); cx++) {
		auto it = ctx.grid.find(gkey(cx, cy)); if (it == ctx.grid.end()) continue;
		for (int k : it->second) {
			if (!seen.insert(k).second) continue;
			const Seg& S = ctx.segs[k];
			if (!use(S.li)) continue;
			const int sx0 = (int)js::max2(box.x0, js::floor(js::min2(S.ax, S.bx) - S.r)), sx1 = (int)js::min2(box.x1, js::ceil(js::max2(S.ax, S.bx) + S.r));
			const int sy0 = (int)js::max2(box.y0, js::floor(js::min2(S.ay, S.by) - S.r)), sy1 = (int)js::min2(box.y1, js::ceil(js::max2(S.ay, S.by) + S.r));
			for (int y = sy0; y <= sy1; y++) for (int x = sx0; x <= sx1; x++) {
				const size_t j = (size_t)(y - box.y0) * bw + x - box.x0;
				if (cov[j] < S.t && lines::distToSeg(x, y, S.ax, S.ay, S.bx, S.by) <= S.r) cov[j] = S.t;
			}
		}
	}
	return cov;
}

// fereastra unei inspecții: accesorii comuni (ink, dtOf, covAt, explained) ca închiderile din massesIn
struct Win {
	const Ctx& ctx; const Box& box; const F32& cov; int bw;
	const lines::InkModel& model;
	bool inkXY(int x, int y) const { return model.m[(size_t)((y + 1) * model.W + x + 1)] == 1; }
	bool ink(int i) const { return inkXY(i % ctx.w, i / ctx.w); }
	double dtOf(int i) const { return model.dt[(size_t)((i / ctx.w + 1) * model.W + (i % ctx.w) + 1)]; }
	double covAt(int x, int y) const { return cov[(size_t)((y - box.y0) * bw + x - box.x0)]; }
	bool explained(int i) const { const int x = i % ctx.w, y = i / ctx.w; return x >= box.x0 && y >= box.y0 && x <= box.x1 && y <= box.y1 && covAt(x, y) > 0; }
	double inkAt(double x, double y) const { return model.inkAt(x, y); }
};

// Pixelii explicați de linii aflați ÎN INTERIORUL masei fac parte din masă; ZIDURILE închid găurile ei
Part withEnclosed(const Win& W, const std::vector<int>& pix, double cMax) {
	const int w = W.ctx.w; const Box& box = W.box;
	Part out; out.pix = pix;
	auto noWall = [&]() { out.wall = std::make_shared<const std::vector<int>>(); return out; };
	if (pix.size() < 3) return noWall();
	std::vector<IP> P; P.reserve(pix.size());
	for (int i : pix) P.push_back(IP{(double)(i % w), (double)(i / w)});
	const std::vector<IP> hull = convexHull(P);
	if (hull.size() < 3) return noWall();
	double x0 = js::INF, y0 = js::INF, x1 = -js::INF, y1 = -js::INF;
	for (const IP& p : hull) { x0 = js::min2(x0, p.x); y0 = js::min2(y0, p.y); x1 = js::max2(x1, p.x); y1 = js::max2(y1, p.y); }
	x0 = js::max2(x0, box.x0); y0 = js::max2(y0, box.y0); x1 = js::min2(x1, box.x1); y1 = js::min2(y1, box.y1);
	auto inside = [&](int x, int y) { const IP q{(double)x, (double)y}; for (size_t k = 0; k < hull.size(); k++) if (crossP(hull[k], hull[(k + 1) % hull.size()], q) < -1e-9) return false; return true; };
	for (int y = (int)y0; y <= (int)y1; y++) for (int x = (int)x0; x <= (int)x1; x++) { const int i = y * w + x; if (W.covAt(x, y) > 0 && W.ink(i) && inside(x, y)) out.pix.push_back(i); }
	auto dHull = [&](int x, int y) {
		if (inside(x, y)) return 0.0;
		double d = js::INF;
		for (size_t k = 0; k < hull.size(); k++) { const IP a = hull[k], b = hull[(k + 1) % hull.size()]; d = js::min2(d, lines::distToSeg(x, y, a.x, a.y, b.x, b.y)); }
		return d;
	};
	const double mg = js::ceil(js::orv(cMax, 0) + PX);
	const int ex0 = (int)js::max2(box.x0, x0 - mg), ey0 = (int)js::max2(box.y0, y0 - mg), ex1 = (int)js::min2(box.x1, x1 + mg), ey1 = (int)js::min2(box.y1, y1 + mg);
	std::vector<int> wall;
	for (int y = ey0; y <= ey1; y++) for (int x = ex0; x <= ex1; x++) {
		const int i = y * w + x; const double c = W.covAt(x, y);
		if (c > 0 && W.ink(i) && !inside(x, y) && dHull(x, y) <= c + PX) wall.push_back(i);
	}
	out.wall = std::make_shared<const std::vector<int>>(std::move(wall));
	return out;
}

// un zid mai subțire de un eșantion (pixel acoperit măcar un sfert, lipit de masă) tot închide gaura
template <class OwnF> bool faintWall(int x, int y, OwnF isOwn, const lines::InkModel& model) {
	if (model.inkAt(x, y) < 0.25) return false;
	for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) if ((dx || dy) && isOwn(x + dx, y + dy)) return true;
	return false;
}

// Despărțirea la TALII, apoi reunirea INELELOR
std::vector<Part> splitAtWaists(const Win& Wn, const Part& part) {
	const Opts& o = Wn.ctx.o; const int w = Wn.ctx.w;
	const std::vector<int>& pix = part.pix; const std::vector<int>& wallV = wallOf(part);
	std::unordered_map<int, int> idx; for (size_t k = 0; k < pix.size(); k++) idx[pix[k]] = (int)k;
	const std::unordered_set<int> wallSet(wallV.begin(), wallV.end());
	std::vector<int> order(pix.size()); for (size_t k = 0; k < pix.size(); k++) order[k] = (int)k;
	js::sortBy(order, [&](int a, int b) { return Wn.dtOf(pix[b]) - Wn.dtOf(pix[a]); });
	std::vector<int32_t> lab(pix.size(), -1); std::vector<int> parent; std::vector<double> peak;
	auto find = [&](int a) { while (parent[a] != a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
	auto nbs = [&](int i, int* out) {
		const int x = i % w, y = i / w; int n = 0;
		for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; auto it = idx.find((y + dy) * w + x + dx); if (it != idx.end()) out[n++] = it->second; }
		return n;
	};
	for (int k : order) {
		const int i = pix[k]; const double d = Wn.dtOf(i);
		OSet roots; int up = -1; double upD = -js::INF;
		int nb[8]; const int nn = nbs(i, nb);
		for (int t = 0; t < nn; t++) { const int kk = nb[t]; if (lab[kk] >= 0) { roots.add(find(lab[kk])); const double dd = Wn.dtOf(pix[kk]); if (dd > upD) { upD = dd; up = kk; } } }
		if (!roots.size()) { const int r = (int)parent.size(); parent.push_back(r); peak.push_back(d); lab[k] = r; continue; }
		const int r0 = find(lab[up]);
		for (int r : roots.v) if (r != r0 && d >= o.waist * js::min2(peak[r0], peak[r])) { parent[r] = r0; peak[r0] = js::max2(peak[r0], peak[r]); }
		lab[k] = find(r0);
	}
	// INELELE: părțile care înconjoară împreună o gaură închisă se reunesc (regula hollowFrac)
	{
		double fx0 = js::INF, fy0 = js::INF, fx1 = -js::INF, fy1 = -js::INF;
		auto ext = [&](int i) { const int x = i % w, y = i / w; fx0 = js::min2(fx0, x); fy0 = js::min2(fy0, y); fx1 = js::max2(fx1, x); fy1 = js::max2(fy1, y); };
		for (int i : pix) ext(i);
		for (int i : wallV) ext(i);
		const int x0 = (int)fx0 - 1, y0 = (int)fy0 - 1, x1 = (int)fx1 + 1, y1 = (int)fy1 + 1;
		const int bw = x1 - x0 + 1, bh = y1 - y0 + 1;
		std::vector<int32_t> st((size_t)bw * bh, 0); // 0 necunoscut, 1 afară, 2.. găuri
		auto isOwn = [&](int xx, int yy) { return idx.count(yy * w + xx) > 0; };
		auto own = [&](int x, int y) { return idx.count(y * w + x) > 0 || wallSet.count(y * w + x) > 0 || faintWall(x, y, isOwn, Wn.model); };
		std::vector<int> q;
		for (int x = x0; x <= x1; x++) for (int y : {y0, y1}) { const int j = (y - y0) * bw + x - x0; if (!st[j] && !own(x, y)) { st[j] = 1; q.push_back(j); } }
		for (int y = y0; y <= y1; y++) for (int x : {x0, x1}) { const int j = (y - y0) * bw + x - x0; if (!st[j] && !own(x, y)) { st[j] = 1; q.push_back(j); } }
		const int D4[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
		auto flood = [&](int mark) {
			while (!q.empty()) {
				const int j = q.back(); q.pop_back();
				const int x = (j % bw) + x0, y = (j / bw) + y0;
				for (const auto& dd : D4) {
					const int nx = x + dd[0], ny = y + dd[1];
					if (nx < x0 || ny < y0 || nx > x1 || ny > y1 || own(nx, ny)) continue;
					const int jj = (ny - y0) * bw + nx - x0; if (!st[jj]) { st[jj] = mark; q.push_back(jj); }
				}
			}
		};
		flood(1);
		int next = 2;
		for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
			const int j = (y - y0) * bw + x - x0;
			if (st[j] || own(x, y)) continue;
			const int mark = next++; st[j] = mark; q.push_back(j); flood(mark);
			OSet parts; int hole = 0;
			for (int yy = y0; yy <= y1; yy++) for (int xx = x0; xx <= x1; xx++) {
				if (st[(yy - y0) * bw + xx - x0] != mark) continue;
				hole++;
				for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) { auto it = idx.find((yy + dy) * w + xx + dx); if (it != idx.end()) parts.add(find(lab[it->second])); }
			}
			if (parts.size() < 2) continue;
			int area = 0; for (size_t k = 0; k < pix.size(); k++) if (parts.has(find(lab[k]))) area++;
			if (hole < o.hollowFrac * (area + hole)) continue;
			const std::vector<int> rs = parts.v; const int r0 = find(rs[0]);
			for (size_t t = 1; t < rs.size(); t++) { const int rr = find(rs[t]); if (rr != r0) { parent[rr] = r0; peak[r0] = js::max2(peak[r0], peak[rr]); } }
		}
	}
	js::OMap<int, Part> groups;
	for (size_t k = 0; k < pix.size(); k++) {
		const int r = find(lab[k]);
		Part* g = groups.get(r);
		if (!g) { Part ng; ng.wall = part.wall ? part.wall : std::make_shared<const std::vector<int>>(); g = &groups.set(r, std::move(ng)); }
		g->pix.push_back(pix[k]);
	}
	std::vector<Part> out; for (auto& kv : groups.items) out.push_back(std::move(kv.second));
	return out;
}

// Descrierea unei mase (false = null)
bool describe(const Win& Wn, const Part& part, Mass& M) {
	const Opts& o = Wn.ctx.o; const int w = Wn.ctx.w, h = Wn.ctx.h;
	const std::vector<int>& pix = part.pix; const std::vector<int>& wallV = wallOf(part);
	double A = 0, sx = 0, sy = 0, peak = 0, x0 = js::INF, y0 = js::INF, x1 = -js::INF, y1 = -js::INF;
	for (int i : pix) {
		const int x = i % w, y = i / w; const double f = clamp01(Wn.inkAt(x, y));
		A += f; sx += f * x; sy += f * y; peak = js::max2(peak, Wn.dtOf(i));
		x0 = js::min2(x0, x); y0 = js::min2(y0, y); x1 = js::max2(x1, x); y1 = js::max2(y1, y);
	}
	if (!(A > 0)) return false;
	const double cx = sx / A, cy = sy / A;
	double cxx = 0, cyy = 0, cxy = 0;
	for (int i : pix) {
		const int x = i % w, y = i / w; const double f = clamp01(Wn.inkAt(x, y));
		const double ddx = x - cx, ddy = y - cy;
		cxx += f * (ddx * ddx); cyy += f * (ddy * ddy); cxy += f * (x - cx) * (y - cy);
	}
	cxx = cxx / A + 1.0 / 12; cyy = cyy / A + 1.0 / 12; cxy /= A;
	const double tr = cxx + cyy, rt = js::hypot(cxx - cyy, 2 * cxy), l1 = (tr + rt) / 2, l2 = js::max2(0, (tr - rt) / 2);
	M.ma = 2 * js::sqrt(l1); M.mb = 2 * js::sqrt(l2); M.mangle = js::mod(js::mod(-0.5 * js::atan2(2 * cxy, cxx - cyy) / DEG, 180) + 180, 180);
	if (2 * M.mb < o.minMinor * PX) return false; // o așchie de margine, nu o masă 2D
	// găurile
	const std::unordered_set<int> own(pix.begin(), pix.end());
	double wx0 = x0, wy0 = y0, wx1 = x1, wy1 = y1;
	for (int i : wallV) { const int x = i % w, y = i / w; wx0 = js::min2(wx0, x); wy0 = js::min2(wy0, y); wx1 = js::max2(wx1, x); wy1 = js::max2(wy1, y); }
	const int bx0 = (int)js::max2(0, wx0 - 1), by0 = (int)js::max2(0, wy0 - 1), bx1 = (int)js::min2(w - 1, wx1 + 1), by1 = (int)js::min2(h - 1, wy1 + 1);
	const int bw = bx1 - bx0 + 1, bh = by1 - by0 + 1;
	std::vector<uint8_t> seen((size_t)bw * bh, 0); std::vector<int> st;
	const std::unordered_set<int> wallSet(wallV.begin(), wallV.end());
	auto isOwn = [&](int xx, int yy) { return own.count(yy * w + xx) > 0; };
	auto wall = [&](int x, int y) { return own.count(y * w + x) > 0 || wallSet.count(y * w + x) > 0 || faintWall(x, y, isOwn, Wn.model); };
	for (int x = bx0; x <= bx1; x++) for (int y : {by0, by1}) if (!wall(x, y)) { const int k = (y - by0) * bw + x - bx0; if (!seen[k]) { seen[k] = 1; st.push_back(k); } }
	for (int y = by0; y <= by1; y++) for (int x : {bx0, bx1}) if (!wall(x, y)) { const int k = (y - by0) * bw + x - bx0; if (!seen[k]) { seen[k] = 1; st.push_back(k); } }
	const int D4[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
	while (!st.empty()) {
		const int k = st.back(); st.pop_back();
		const int x = (k % bw) + bx0, y = (k / bw) + by0;
		for (const auto& dd : D4) {
			const int nx = x + dd[0], ny = y + dd[1];
			if (nx < bx0 || ny < by0 || nx > bx1 || ny > by1 || wall(nx, ny)) continue;
			const int kk = (ny - by0) * bw + nx - bx0; if (!seen[kk]) { seen[kk] = 1; st.push_back(kk); }
		}
	}
	auto outside = [&](int x, int y) { return x < bx0 || y < by0 || x > bx1 || y > by1 || seen[(size_t)((y - by0) * bw + x - bx0)] == 1; };
	double holeArea = 0;
	for (int y = by0; y <= by1; y++) for (int x = bx0; x <= bx1; x++) {
		if (seen[(size_t)((y - by0) * bw + x - bx0)] || wall(x, y)) continue;
		holeArea += 1 - clamp01(Wn.inkAt(x, y));
	}
	// conturul sub-pixel: exterior (spre hârtia de afară) → elipsa masei; interior (spre o gaură) → elipsa găurii
	std::vector<Pair> outer, inner;
	for (int i : pix) {
		const int x = i % w, y = i / w; const double fi = Wn.inkAt(x, y);
		for (const auto& dd : D4) {
			const int dx = dd[0], dy = dd[1], bx = x + dx, by = y + dy;
			if (bx < 0 || by < 0 || bx >= w || by >= h) continue;
			const int b = by * w + bx;
			if (own.count(b) || Wn.ink(b) || wallSet.count(b)) continue;
			const double fb = Wn.inkAt(bx, by), t = fi > fb ? clamp01((fi - 0.5) / (fi - fb)) : 0.5;
			(outside(bx, by) || outside(bx + dx, by + dy) ? outer : inner).push_back(Pair{{x + dx * t, y + dy * t}});
		}
	}
	const double half = 0.5 * js::hypot(x1 - x0 + 1, y1 - y0 + 1) + PX;
	auto sane = [&](const Ellipse& E) { return E.cx >= x0 - PX && E.cx <= x1 + PX && E.cy >= y0 - PX && E.cy <= y1 + PX && E.a <= half && E.b > 0; };
	M.hasEllipse = outer.size() >= 6 && fitEllipse(outer, M.ellipse) && sane(M.ellipse);
	M.hasHoleEllipse = inner.size() >= 6 && holeArea > 0 && fitEllipse(inner, M.holeEllipse) && sane(M.holeEllipse);
	const double fill = A / (A + holeArea);
	// CENTRU GOL fără gaură etanșă: densitatea cernelii în miez față de coroană, pe elipsa exterioară (sau a momentelor)
	const double Ecx = M.hasEllipse ? M.ellipse.cx : cx, Ecy = M.hasEllipse ? M.ellipse.cy : cy;
	const double Ea = M.hasEllipse ? M.ellipse.a : M.ma, Eb = M.hasEllipse ? M.ellipse.b : M.mb, Eang = M.hasEllipse ? M.ellipse.angle : M.mangle;
	const double th = -Eang * DEG, ct = js::cos(th), sn = js::sin(th), step = 0.5 * PX;
	double coreS = 0, rimS = 0; int coreN = 0, rimN = 0;
	for (double y = y0 - 1; y <= y1 + 1 + 1e-9; y += step) for (double x = x0 - 1; x <= x1 + 1 + 1e-9; x += step) {
		const double u = ((x - Ecx) * ct + (y - Ecy) * sn) / Ea, v = (-(x - Ecx) * sn + (y - Ecy) * ct) / Eb, rr = js::hypot(u, v);
		if (rr > 1) continue;
		const double px = js::round(x), py = js::round(y);
		if (px < 0 || py < 0 || px >= w || py >= h) continue;
		const int i = (int)py * w + (int)px;
		if (Wn.explained(i)) continue; // (și cei înglobați în masă de withEnclosed: sunt ai liniei, nu ai masei)
		const double f = own.count(i) || wallSet.count(i) ? clamp01(Wn.inkAt(x, y)) : 0;
		if (rr <= o.coreFrac) { coreS += f; coreN++; } else if (rr >= o.rimFrac) { rimS += f; rimN++; }
	}
	M.hasCenterRatio = coreN && rimN && rimS > 0;
	if (M.hasCenterRatio) M.centerRatio = (coreS / coreN) / (rimS / rimN);
	std::vector<IP> P; P.reserve(pix.size()); for (int i : pix) P.push_back(IP{(double)(i % w), (double)(i / w)});
	const double hullA = hullArea(P);
	M.hasSolidity = hullA > 0;
	if (M.hasSolidity) M.solidity = js::min2(1, pix.size() / hullA);
	M.x = cx; M.y = cy; M.area = A; M.inscribed = js::max2(0, 2 * peak - PX);
	M.holeArea = holeArea; M.fill = fill; M.hollow = holeArea >= o.hollowFrac * (A + holeArea);
	M.centerEmpty = M.hasCenterRatio && M.centerRatio <= o.centerEmpty;
	M.bbox[0] = (int)x0; M.bbox[1] = (int)y0; M.bbox[2] = (int)x1; M.bbox[3] = (int)y1;
	M.pix = pix;
	return true;
}

// MASE într-o fereastră: componentele cernelii NEEXPLICATE (o linie se poate traversa cât grosimea ei + 2 eșantioane)
struct Disc { bool circle = false; double x = 0, y = 0, r = 0; const std::function<bool(int, int)>* inside = nullptr; };
std::vector<Mass> massesIn(const Ctx& ctx, const Box& box, const F32& cov, const Disc* disc) {
	const int w = ctx.w;
	if (!ctx.model) return {};
	const int x0 = box.x0, y0 = box.y0, x1 = box.x1, y1 = box.y1, bw = x1 - x0 + 1, bh = y1 - y0 + 1;
	if ((long long)bw * bh < 0) throw std::runtime_error("RangeError: Invalid typed array length (fereastra inspectată e în afara imaginii)");
	const Win Wn{ctx, box, cov, bw, *ctx.model};
	auto inB = [&](int x, int y) {
		return x >= x0 && y >= y0 && x <= x1 && y <= y1 && (!disc || (disc->inside ? (*disc->inside)(x, y) : (x - disc->x) * (x - disc->x) + (y - disc->y) * (y - disc->y) <= disc->r * disc->r));
	};
	const size_t sz = (size_t)((long long)bw * bh);
	std::vector<int32_t> comp(sz, -1); F32 budget(sz); budget.fill(-1);
	const int NBd[8][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}, {1, 1}, {1, -1}, {-1, 1}, {-1, -1}};
	const double NBs[8] = {1, 1, 1, 1, js::SQRT2, js::SQRT2, js::SQRT2, js::SQRT2};
	std::vector<std::vector<int>> comps;
	for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
		const int j0 = (y - y0) * bw + x - x0;
		if (comp[j0] >= 0 || !inB(x, y) || !Wn.inkXY(x, y) || Wn.covAt(x, y) > 0) continue;
		const int id = (int)comps.size(); std::vector<int> pix, touched;
		std::vector<int> qx{x}, qy{y}; std::vector<double> qb{js::INF}; comp[j0] = id;
		while (!qx.empty()) {
			const int ax = qx.back(), ay = qy.back(); const double ba = qb.back();
			qx.pop_back(); qy.pop_back(); qb.pop_back();
			if (ba == js::INF) pix.push_back(ay * w + ax);
			for (int t = 0; t < 8; t++) {
				const int bx = ax + NBd[t][0], by = ay + NBd[t][1]; const double stp = NBs[t];
				if (!inB(bx, by) || !Wn.inkXY(bx, by)) continue;
				const int j = (by - y0) * bw + bx - x0; const double c = cov[j];
				if (!(c > 0)) { if (comp[j] < 0) { comp[j] = id; qx.push_back(bx); qy.push_back(by); qb.push_back(js::INF); } continue; }
				// pixel explicat de o linie: se poate traversa cât grosimea ei + 2 eșantioane
				const double nb = (ba == js::INF ? c + 2 * PX : ba) - stp;
				if (nb < 0 || nb <= budget[j]) continue;
				if (budget[j] < 0) touched.push_back(j);
				budget[j] = nb; qx.push_back(bx); qy.push_back(by); qb.push_back(nb);
			}
		}
		for (int j : touched) budget[j] = -1;
		comps.push_back(std::move(pix));
	}
	double cMax = 0; for (size_t j = 0; j < cov.size(); j++) if (cov[j] > cMax) cMax = cov[j];
	std::vector<Mass> masses;
	for (const auto& pix : comps) {
		for (const Part& part : splitAtWaists(Wn, withEnclosed(Wn, pix, cMax))) {
			Mass d; if (describe(Wn, part, d)) masses.push_back(std::move(d));
		}
	}
	return masses;
}

Box boxAround(const Ctx& ctx, double x, double y, double r) {
	return Box{(int)js::max2(0, js::floor(x - r)), (int)js::max2(0, js::floor(y - r)), (int)js::min2(ctx.w - 1, js::ceil(x + r)), (int)js::min2(ctx.h - 1, js::ceil(y + r))};
}

// INSPECȚIE LOCALĂ într-un disc (liniile scurte care încep sau se termină în disc sunt cerneala maselor)
std::vector<Mass> localMasses(const Ctx& ctx, double x, double y, double r, const int* exclude, const std::vector<int>* keep) {
	const auto& lines = *ctx.lines;
	const Box box = boxAround(ctx, x, y, r);
	std::unordered_set<int> local; OSet cand;
	for (double cy = js::floor(box.y0 / (double)ctx.GC); cy <= js::floor(box.y1 / (double)ctx.GC); cy++) for (double cx = js::floor(box.x0 / (double)ctx.GC); cx <= js::floor(box.x1 / (double)ctx.GC); cx++) {
		auto it = ctx.grid.find(gkey(cx, cy)); if (it == ctx.grid.end()) continue;
		for (int k : it->second) cand.add(ctx.segs[k].li);
	}
	for (int li : cand.v) {
		const lines::Line& L = *lines[li];
		if (exclude && L.id == *exclude) continue;
		if (keep && std::find(keep->begin(), keep->end(), L.id) != keep->end()) { local.insert(li); continue; }
		const auto& p = L.points;
		auto inD = [&](double qx, double qy) { const double dx = qx - x, dy = qy - y; return dx * dx + dy * dy <= r * r; };
		if (p.empty()) continue;
		if (L.closed) { double cx = 0, cy = 0; for (const auto& q : p) { cx += q[0]; cy += q[1]; } if (inD(cx / p.size(), cy / p.size())) local.insert(li); }
		else if ((inD(p[0][0], p[0][1]) || inD(p.back()[0], p.back()[1])) && js::orv(L.length, 0) <= 4 * r) local.insert(li); // (nu una care doar pleacă de aici departe)
	}
	const F32 cov = covIn(ctx, box, [&](int li) { return !local.count(li); });
	Disc disc; disc.circle = true; disc.x = x; disc.y = y; disc.r = r;
	std::vector<Mass> ms = massesIn(ctx, box, cov, &disc);
	js::sortBy(ms, [&](const Mass& a, const Mass& b) { return js::hypot(a.x - x, a.y - y) - js::hypot(b.x - x, b.y - y); });
	return ms;
}

// capetele unei linii deschise: punctul și direcția spre exterior
struct EP { double x, y, dx, dy; };
std::array<EP, 2> endPoints(const lines::Line& L) {
	const auto& p = L.points; const size_t n = p.size(); const bool st = L.type == "straight"; // (L.seg există mereu în res.lines)
	const Pair E[2] = {st ? Pair{{L.seg.x1, L.seg.y1}} : p[0], st ? Pair{{L.seg.x2, L.seg.y2}} : p[n - 1]};
	const Pair F[2] = {st ? Pair{{L.seg.x2, L.seg.y2}} : p[std::min(n - 1, (size_t)3)], st ? Pair{{L.seg.x1, L.seg.y1}} : p[n >= 4 ? n - 4 : 0]};
	std::array<EP, 2> out;
	for (int e = 0; e < 2; e++) {
		const double x = E[e][0], y = E[e][1], dl = js::orv(js::hypot(x - F[e][0], y - F[e][1]), 1);
		out[e] = EP{x, y, (x - F[e][0]) / dl, (y - F[e][1]) / dl};
	}
	return out;
}

void inspectEndCtx(const Ctx& ctx, const lines::Line& L, int e, EndRes& out) {
	const Opts& o = ctx.o; const int w = ctx.w; const double t = js::orv(L.thickness, 0);
	const EP ep = endPoints(L)[e]; const double x = ep.x, y = ep.y;
	const double R = t / 2 + o.attach * PX;
	bool has = false; Mass mass; double md = js::INF, rad = o.endRadius * U(t);
	const double rMax = js::max2(rad, js::min2(2 * js::orv(L.length, 0), 8 * rad)); // cel mult 3 dublări, cel mult 2 × lungimea liniei
	const int lid = L.id;
	for (int guard = 0; guard < 4; guard++) {
		has = false; md = js::INF;
		std::vector<Mass> ms = localMasses(ctx, x, y, rad, &lid, nullptr);
		for (auto& M : ms) {
			double d = js::INF;
			for (int i : M.pix) { const double dd = js::hypot((i % w) - x, (i / w) - y); if (dd < d) d = dd; }
			if (d <= R && d < md) { md = d; mass = M; has = true; }
		}
		if (!has || rad >= rMax) break;
		double far = 0; for (int i : mass.pix) far = js::max2(far, js::hypot((i % w) - x, (i / w) - y));
		if (far < rad - 1.5 * PX) break;
		rad = js::min2(rMax, 2 * rad);
	}
	out.line = L.id; out.end = e; out.x = x; out.y = y; out.dx = ep.dx; out.dy = ep.dy;
	out.hasMass = has; if (has) { out.mass = mass; out.massDist = md; }
	out.radius = rad;
}

// DE-A LUNGUL corpului unei linii deschise: masele lipite de ea oriunde, cu aceeași analiză locală
void alongCtx(const Ctx& ctx, const lines::Line& L, std::vector<Along>& out) {
	const Opts& o = ctx.o; const int w = ctx.w, h = ctx.h; const auto& lines = *ctx.lines;
	const auto& p = L.points; const size_t n = p.size();
	out.clear();
	if (L.closed || n < 2) return;
	const double t = js::orv(L.thickness, 0), R = t / 2 + o.attach * PX;
	std::vector<double> sArc{0};
	for (size_t k = 1; k < n; k++) sArc.push_back(sArc[k - 1] + js::hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
	const double total = js::orv(sArc[n - 1], 1);
	struct Foot { double d, s, fx, fy, ux, uy; };
	auto foot = [&](double x, double y) { // piciorul perpendicularei pe polilinie
		Foot best{}; bool has = false;
		for (size_t k = 1; k < n; k++) {
			const double ax = p[k - 1][0], ay = p[k - 1][1], bx = p[k][0], by = p[k][1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
			const double u = l2 > 0 ? js::max2(0, js::min2(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
			const double fx = ax + u * dx, fy = ay + u * dy, d = js::hypot(x - fx, y - fy);
			if (!has || d < best.d) { const double l = js::orv(js::sqrt(l2), 1); best = Foot{d, sArc[k - 1] + u * l, fx, fy, dx / l, dy / l}; has = true; }
		}
		return best;
	};
	double r = 2 * o.endRadius * U(t);
	struct Found { Mass M; double d; };
	std::vector<Found> found;
	for (int guard = 0; guard < 3; guard++) {
		double bx0 = js::INF, by0 = js::INF, bx1 = -js::INF, by1 = -js::INF;
		for (const auto& q : p) { bx0 = js::min2(bx0, q[0]); by0 = js::min2(by0, q[1]); bx1 = js::max2(bx1, q[0]); by1 = js::max2(by1, q[1]); }
		const Box box{(int)js::max2(0, js::floor(bx0 - r)), (int)js::max2(0, js::floor(by0 - r)), (int)js::min2(w - 1, js::ceil(bx1 + r)), (int)js::min2(h - 1, js::ceil(by1 + r))};
		const int bw = box.x1 - box.x0 + 1, bh = box.y1 - box.y0 + 1;
		if ((long long)bw * bh < 0) throw std::runtime_error("RangeError: Invalid typed array length (coridorul e în afara imaginii)");
		F32 dl((size_t)((long long)bw * bh)); dl.fill(js::INF);
		for (size_t k = 1; k < n; k++) { // distanța fiecărui pixel din coridor până la linie
			const double ax = p[k - 1][0], ay = p[k - 1][1], cx = p[k][0], cy = p[k][1];
			const int ya = (int)js::max2(box.y0, js::floor(js::min2(ay, cy) - r)), yb = (int)js::min2(box.y1, js::ceil(js::max2(ay, cy) + r));
			const int xa = (int)js::max2(box.x0, js::floor(js::min2(ax, cx) - r)), xb = (int)js::min2(box.x1, js::ceil(js::max2(ax, cx) + r));
			for (int y = ya; y <= yb; y++) for (int x = xa; x <= xb; x++) {
				const size_t j = (size_t)(y - box.y0) * bw + x - box.x0; const double d = lines::distToSeg(x, y, ax, ay, cx, cy);
				if (d < dl[j]) dl[j] = d;
			}
		}
		const std::function<bool(int, int)> inside = [&](int x, int y) { return dl[(size_t)((y - box.y0) * bw + x - box.x0)] <= r; };
		auto near = [&](double qx, double qy) { return qx >= box.x0 && qy >= box.y0 && qx <= box.x1 && qy <= box.y1 && inside((int)js::round(qx), (int)js::round(qy)); };
		std::unordered_set<int> local;
		for (size_t li = 0; li < lines.size(); li++) {
			const lines::Line& M = *lines[li];
			if (&M == &L || M.id == L.id) continue;
			const auto& q = M.points; if (q.empty()) continue;
			if (M.closed) { double cx = 0, cy = 0; for (const auto& v : q) { cx += v[0]; cy += v[1]; } if (near(cx / q.size(), cy / q.size())) local.insert((int)li); }
			else if ((near(q[0][0], q[0][1]) || near(q.back()[0], q.back()[1])) && js::orv(M.length, 0) <= 4 * r) local.insert((int)li);
		}
		const F32 cov = covIn(ctx, box, [&](int li) { return !local.count(li); });
		Disc disc; disc.inside = &inside;
		std::vector<Mass> ms = massesIn(ctx, box, cov, &disc);
		found.clear(); bool touchesEdge = false;
		for (auto& M : ms) {
			double d = js::INF, far = 0;
			for (int i : M.pix) { const double v = dl[(size_t)((i / w - box.y0) * bw + (i % w) - box.x0)]; if (v < d) d = v; if (v > far) far = v; }
			if (d > R) continue;
			found.push_back(Found{M, d});
			if (far >= r - 1.5 * PX) touchesEdge = true;
		}
		if (!touchesEdge) break;
		r *= 2;
	}
	for (const auto& fd : found) {
		const Mass& M = fd.M;
		const double c0 = M.hasEllipse ? M.ellipse.cx : M.x, c1 = M.hasEllipse ? M.ellipse.cy : M.y;
		const Foot f = foot(c0, c1);
		double s0 = js::INF, s1 = -js::INF;
		for (int i : M.pix) { const Foot g = foot(i % w, i / w); if (g.d <= R) { s0 = js::min2(s0, g.s); s1 = js::max2(s1, g.s); } }
		const double crs = (c0 - f.fx) * f.uy - (c1 - f.fy) * f.ux; // > 0: stânga (pe ecran, y în jos), < 0: dreapta
		Along a;
		a.mass = M; a.s = f.s; a.t = f.s / total;
		a.side = f.d <= t / 2 ? "pe linie" : crs > 0 ? "stânga" : "dreapta";
		a.offset = (crs >= 0 ? 1 : -1) * f.d; a.contact = fd.d; a.s0 = s0; a.s1 = s1; a.cx = c0; a.cy = c1;
		a.hollow = M.hollow; a.centerEmpty = M.centerEmpty; a.area = M.area;
		out.push_back(std::move(a));
	}
	js::sortBy(out, [](const Along& a, const Along& b) { return a.s - b.s; });
}

} // namespace

// ------------------------------------------------------------------ API (prepare)
Inspector::Inspector(const js::F32& gray, int w, int h, const std::vector<lines::LineP>& lines, bool light) : ctx(new Ctx) {
	Ctx& c = *ctx;
	c.w = w; c.h = h; c.gray = &gray; c.lines = &lines;
	const int pol = light ? -1 : 1;
	lines::NoiseOpts no; no.pol = pol; no.contrast = c.o.contrast;
	const double noise = lines::estimateNoise(gray, w, h, no);
	std::vector<double> ths; for (const auto& L : lines) { const double t = js::orv(L->thickness, 0); if (t > 0) ths.push_back(t); }
	// plăcile pentru nivelul local al hârtiei: 4% din latura mică, dar mai mari decât trăsăturile cele mai groase
	const double tile = js::max({8 * PX, js::round(0.04 * std::min(w, h)), js::round(2.5 * (ths.size() ? lines::percentile(ths, 0.95) : 0))});
	c.model = lines::inkModel(gray, w, h, noise, pol, tile, 0);
	// segmentele fiecărei linii (fără golurile albe), cu raza benzii pe care o explică
	for (size_t li = 0; li < lines.size(); li++) {
		const lines::Line& L = *lines[li];
		const auto& p = L.points; const double r = js::orv(L.thickness, 0) / 2 + 0.5 * PX, t = U(js::orv(L.thickness, 0));
		auto add = [&](const Pair& a, const Pair& b) {
			const int k = (int)c.segs.size(); c.segs.push_back(Seg{(int)li, a[0], a[1], b[0], b[1], r, t});
			for (double cy = js::floor((js::min2(a[1], b[1]) - r) / c.GC); cy <= js::floor((js::max2(a[1], b[1]) + r) / c.GC); cy++)
				for (double cx = js::floor((js::min2(a[0], b[0]) - r) / c.GC); cx <= js::floor((js::max2(a[0], b[0]) + r) / c.GC); cx++) c.grid[gkey(cx, cy)].push_back(k);
		};
		for (size_t k = 1; k < p.size(); k++) if (!lines::gapAt(L, k)) add(p[k - 1], p[k]);
		if (L.closed && p.size() > 2) add(p.back(), p[0]);
	}
}
Inspector::~Inspector() {}

void Inspector::residual() {
	if (hasGlobal) return;
	const Ctx& c = *ctx;
	const Box box{0, 0, c.w - 1, c.h - 1};
	const F32 cov = covIn(c, box, [](int) { return true; });
	global = massesIn(c, box, cov, nullptr);
	label.assign((size_t)c.w * c.h, 0);
	for (size_t k = 0; k < global.size(); k++) { for (int i : global[k].pix) label[i] = (int)k + 1; global[k].hasId = true; global[k].id = (int)k + 1; }
	hasGlobal = true;
}
const std::vector<Mass>& Inspector::masses() { residual(); return global; }

std::vector<EndFast> Inspector::ends() {
	residual();
	const Ctx& c = *ctx; const int w = c.w, h = c.h;
	std::vector<EndFast> out;
	for (const auto& Lp : *c.lines) {
		const lines::Line& L = *Lp;
		if (L.closed || L.points.size() < 2) continue;
		const double R = js::orv(L.thickness, 0) / 2 + c.o.attach * PX;
		const auto eps = endPoints(L);
		for (int e = 0; e < 2; e++) {
			const double x = eps[e].x, y = eps[e].y;
			int mass = 0; double md = js::INF;
			for (int yy = (int)js::max2(0, js::floor(y - R)); yy <= (int)js::min2(h - 1, js::ceil(y + R)); yy++)
				for (int xx = (int)js::max2(0, js::floor(x - R)); xx <= (int)js::min2(w - 1, js::ceil(x + R)); xx++) {
					const int id = label[(size_t)yy * w + xx]; const double d = js::hypot(xx - x, yy - y);
					if (id > 0 && d <= R && d < md) { md = d; mass = id; }
				}
			EndFast f; f.line = L.id; f.end = e; f.x = x; f.y = y; f.dx = eps[e].dx; f.dy = eps[e].dy;
			f.hasMass = mass != 0; f.mass = mass; f.massDist = md;
			out.push_back(f);
		}
	}
	return out;
}

static const lines::Line* byId(const Ctx& c, int id) { // new Map(lines.map((L) => [L.id, L])): la id-uri repetate câștigă ultima
	const lines::Line* r = nullptr;
	for (const auto& L : *c.lines) if (L->id == id) r = L.get();
	return r;
}
bool Inspector::inspectEnd(int lineId, int end, EndRes& out) {
	const lines::Line* L = byId(*ctx, lineId);
	if (!(L && !L->closed && L->points.size() >= 2)) return false;
	inspectEndCtx(*ctx, *L, end ? 1 : 0, out);
	return true;
}
std::vector<Mass> Inspector::inspectRegion(double x, double y, double r, const int* exclude, const std::vector<int>* keep) {
	return localMasses(*ctx, x, y, r, exclude, keep);
}
bool Inspector::inspectAlong(int lineId, std::vector<Along>& out) {
	const lines::Line* L = byId(*ctx, lineId);
	if (!L) return false;
	alongCtx(*ctx, *L, out);
	return true;
}

// ------------------------------------------------------------------ JSON (ca JSON.stringify din JS: numerele ne-finite → null)
namespace {

void numJ(io::JW& j, double v) { if (std::isfinite(v)) j.num(v); else j.null(); }
void knJ(io::JW& j, const char* k, double v) { j.key(k); numJ(j, v); }
void writeEllipse(io::JW& j, const Ellipse& E) {
	j.beginObj();
	knJ(j, "cx", E.cx); knJ(j, "cy", E.cy); knJ(j, "a", E.a); knJ(j, "b", E.b); knJ(j, "angle", E.angle); knJ(j, "rms", E.rms);
	j.ki("used", E.used); j.ki("total", E.total);
	j.endObj();
}
void writeMass(io::JW& j, const Mass& M) { // publicMass (fără pix)
	j.beginObj();
	knJ(j, "x", M.x); knJ(j, "y", M.y); knJ(j, "area", M.area); knJ(j, "inscribed", M.inscribed);
	j.key("moments"); j.beginObj(); knJ(j, "a", M.ma); knJ(j, "b", M.mb); knJ(j, "angle", M.mangle); j.endObj();
	j.key("ellipse"); if (M.hasEllipse) writeEllipse(j, M.ellipse); else j.null();
	j.key("holeEllipse"); if (M.hasHoleEllipse) writeEllipse(j, M.holeEllipse); else j.null();
	knJ(j, "holeArea", M.holeArea); knJ(j, "fill", M.fill); j.kb("hollow", M.hollow);
	j.key("centerRatio"); if (M.hasCenterRatio) numJ(j, M.centerRatio); else j.null();
	j.key("solidity"); if (M.hasSolidity) numJ(j, M.solidity); else j.null();
	j.kb("centerEmpty", M.centerEmpty);
	j.key("bbox"); j.beginArr(); for (int v : M.bbox) j.integer(v); j.endArr();
	if (M.hasId) j.ki("id", M.id);
	j.endObj();
}
void writeEndRes(io::JW& j, const EndRes& E) {
	j.beginObj();
	j.ki("line", E.line); j.ki("end", E.end); knJ(j, "x", E.x); knJ(j, "y", E.y); knJ(j, "dx", E.dx); knJ(j, "dy", E.dy);
	j.key("mass"); if (E.hasMass) writeMass(j, E.mass); else j.null();
	j.key("massDist"); if (E.hasMass) numJ(j, E.massDist); else j.null();
	knJ(j, "radius", E.radius);
	j.endObj();
}
void writeAlongs(io::JW& j, const std::vector<Along>& v) {
	j.beginArr();
	for (const auto& a : v) {
		j.beginObj();
		j.key("mass"); writeMass(j, a.mass);
		knJ(j, "s", a.s); knJ(j, "t", a.t); j.ks("side", a.side); knJ(j, "offset", a.offset); knJ(j, "contact", a.contact);
		j.key("span"); j.beginArr(); numJ(j, a.s0); numJ(j, a.s1); j.endArr();
		j.key("center"); j.beginArr(); numJ(j, a.cx); numJ(j, a.cy); j.endArr();
		j.kb("hollow", a.hollow); j.kb("centerEmpty", a.centerEmpty); knJ(j, "area", a.area);
		j.endObj();
	}
	j.endArr();
}
void answer(io::JW& j, Inspector& P, const Query& q, const std::vector<lines::LineP>& lines) {
	if (q.q == "masses") { j.beginArr(); for (const auto& M : P.masses()) writeMass(j, M); j.endArr(); return; }
	if (q.q == "ends") {
		j.beginArr();
		for (const auto& e : P.ends()) {
			j.beginObj();
			j.ki("line", e.line); j.ki("end", e.end); knJ(j, "x", e.x); knJ(j, "y", e.y); knJ(j, "dx", e.dx); knJ(j, "dy", e.dy);
			j.key("mass"); if (e.hasMass) j.integer(e.mass); else j.null();
			j.key("massDist"); if (e.hasMass) numJ(j, e.massDist); else j.null();
			j.endObj();
		}
		j.endArr();
		return;
	}
	if (q.q == "region") {
		const std::vector<Mass> ms = P.inspectRegion(q.x, q.y, q.r, q.hasExclude ? &q.exclude : nullptr, q.hasKeep ? &q.keep : nullptr);
		j.beginArr(); for (const auto& M : ms) writeMass(j, M); j.endArr();
		return;
	}
	if (q.q == "end") {
		auto one = [&](int id, int e) { EndRes r; if (P.inspectEnd(id, e, r)) writeEndRes(j, r); else j.null(); };
		if (!q.all) { one(q.line, q.end); return; }
		j.beginArr(); for (const auto& L : lines) { j.beginArr(); one(L->id, 0); one(L->id, 1); j.endArr(); } j.endArr();
		return;
	}
	if (q.q == "along") {
		auto one = [&](int id) { std::vector<Along> v; if (P.inspectAlong(id, v)) writeAlongs(j, v); else j.null(); };
		if (!q.all) { one(q.line); return; }
		j.beginArr(); for (const auto& L : lines) one(L->id); j.endArr();
		return;
	}
	throw std::runtime_error("inspect: întrebare necunoscută \"" + q.q + "\"");
}

int intOf(const io::JV& v, const char* what) {
	if (v.kind != io::JV::Num || v.n != (double)(long long)v.n || js::abs(v.n) > 2e9) throw std::runtime_error(std::string("want: \"") + what + "\" trebuie să fie un întreg");
	return (int)v.n;
}
double numOf(const io::JV* v, const char* what) {
	if (!v || v->kind != io::JV::Num) throw std::runtime_error(std::string("want: \"") + what + "\" trebuie să fie un număr");
	return v->n;
}

} // namespace

std::vector<Query> parseWant(const io::JV& want) {
	if (want.kind != io::JV::Arr) throw std::runtime_error("cererea: \"want\" trebuie să fie un tablou");
	std::vector<Query> out;
	for (const auto& w : want.a) {
		if (w.kind != io::JV::Obj) throw std::runtime_error("want: fiecare întrebare e un obiect {\"q\":…}");
		const io::JV* q = w.get("q");
		if (!q || q->kind != io::JV::Str) throw std::runtime_error("want: lipsește \"q\"");
		Query Q; Q.q = q->s;
		auto allowed = [&](std::initializer_list<const char*> ks) {
			for (const auto& kv : w.o) {
				bool ok = kv.first == "q";
				for (const char* k : ks) if (kv.first == k) ok = true;
				if (!ok) throw std::runtime_error("want: cheie necunoscută \"" + kv.first + "\" la \"" + Q.q + "\"");
			}
		};
		auto lineOf = [&]() {
			const io::JV* l = w.get("line");
			if (!l) throw std::runtime_error("want: lipsește \"line\" la \"" + Q.q + "\"");
			if (l->kind == io::JV::Str && l->s == "*") { Q.all = true; return; }
			Q.line = intOf(*l, "line");
		};
		if (Q.q == "masses" || Q.q == "ends") allowed({});
		else if (Q.q == "region") {
			allowed({"x", "y", "r", "exclude", "keep"});
			Q.x = numOf(w.get("x"), "x"); Q.y = numOf(w.get("y"), "y"); Q.r = numOf(w.get("r"), "r");
			if (const io::JV* e = w.get("exclude")) if (e->kind != io::JV::Null) { Q.hasExclude = true; Q.exclude = intOf(*e, "exclude"); }
			if (const io::JV* k = w.get("keep")) if (k->kind != io::JV::Null) {
				if (k->kind != io::JV::Arr) throw std::runtime_error("want: \"keep\" trebuie să fie un tablou de id-uri sau null");
				Q.hasKeep = true; for (const auto& v : k->a) Q.keep.push_back(intOf(v, "keep"));
			}
		} else if (Q.q == "end") {
			allowed({"line", "end"}); lineOf();
			if (!Q.all) {
				const io::JV* e = w.get("end");
				if (!e) throw std::runtime_error("want: lipsește \"end\" (0 | 1) la \"end\"");
				Q.end = intOf(*e, "end"); if (Q.end != 0 && Q.end != 1) throw std::runtime_error("want: \"end\" e 0 sau 1");
			} else if (w.get("end")) throw std::runtime_error("want: \"end\" nu se dă la \"line\":\"*\" (vin ambele capete)");
		} else if (Q.q == "along") { allowed({"line"}); lineOf(); }
		else throw std::runtime_error("want: întrebare necunoscută \"" + Q.q + "\" (masses | ends | region | end | along)");
		out.push_back(std::move(Q));
	}
	return out;
}

void writeAnswers(io::JW& j, Inspector& P, const std::vector<Query>& qs, const std::vector<lines::LineP>& lines) {
	j.beginArr();
	for (const auto& q : qs) {
		io::JW one;
		try { answer(one, P, q, lines); }
		catch (const std::exception& e) { one = io::JW(); one.beginObj(); one.ks("error", e.what()); one.endObj(); }
		j.raw(one.out);
	}
	j.endArr();
}

} // namespace inspect
