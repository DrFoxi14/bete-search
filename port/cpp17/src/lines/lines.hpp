// IDSR · port C++17 · STRATUL 1 (lines.js): primitive de cerneală, zero interpretare muzicală.
// Port 1:1 al căii DEFAULTS din lines.js (D-C3). Obiectele JS cu identitate (puncte, lanțuri, linii) sunt
// shared_ptr: o mutație se vede, ca în JS, în toate tablourile care țin același obiect.
#pragma once
#pragma STDC FP_CONTRACT OFF

#include <array>
#include <functional>
#include <memory>
#include <string>
#include <vector>

#include "../js/js.hpp"

namespace lines {

using F32 = js::F32;
constexpr double PX = 1;
constexpr double DEG = js::PI / 180;
inline double U(double t) { return t > PX ? t : PX; } // grosimea, cu podeaua de eșantionare
inline double clamp(double v, double a, double b) { return v < a ? a : v > b ? b : v; }
using Pair = std::array<double, 2>;

// ------------------------------------------------------------------ intrarea
struct Image {
	int width = 0, height = 0;
	js::F32 gray;              // 0 = negru … 1 = alb (Float32Array), sau gol dacă intrarea e RGBA
	std::vector<uint8_t> rgba; // RGBA8, rând cu rând (image.data)
	bool hasGray = false;
	bool binaryInk = false;
};

// ------------------------------------------------------------------ punctul unui lanț (obiectul JS { x, y, nx, … })
// Câmpurile numerice absente în JS (undefined) sunt NaN: aritmetica și comparațiile se comportă la fel, iar
// „x || y” se scrie js::orv.
struct Pt {
	double x = js::NaN, y = js::NaN, nx = js::NaN, ny = js::NaN, S = js::NaN, sig = js::NaN, pol = js::NaN, d = js::NaN;
	double A = js::NaN, c = js::NaN, v = js::NaN, wid = js::NaN, widC = js::NaN;
	bool tok = false, gap = false, covered = false, snapped = false, ext = false;
};
using PtP = std::shared_ptr<Pt>;
using Pts = std::vector<PtP>;
inline PtP copyPt(const PtP& p) { return std::make_shared<Pt>(*p); }
inline PtP copyGap(const PtP& p, bool gap) { auto q = std::make_shared<Pt>(*p); q->gap = gap; return q; }

struct Chain {
	Pts pts;
	bool closed = false, tokenLine = false, gapClose = false, dashed = false;
};
using ChainP = std::shared_ptr<Chain>;

// ------------------------------------------------------------------ linia (obiectul din res.lines)
struct Seg { double x1 = 0, y1 = 0, x2 = 0, y2 = 0; };
struct Circle { double cx = 0, cy = 0, r = 0, rms = 0; };
struct Line {
	std::string type, polarity;
	bool closed = false;
	double length = 0, angle = 0, thickness = 0, contrast = 0, maxDev = 0, rms = 0, gaps = 0, gapLength = 0, tokens = 0;
	Seg seg;
	std::vector<std::array<double, 2>> points;
	std::vector<int> gapFlags;
	bool hasCircle = false; Circle circle;
	bool skeleton = false, hidden = false;
	int id = 0;
	// (interne, șterse în JS înainte de ieșire)
	bool hasRaw = false; Pts raw;
	double bb[4] = {0, 0, 0, 0};
	bool stub = false;
};
using LineP = std::shared_ptr<Line>;

// ------------------------------------------------------------------ opțiunile (DEFAULTS + pragurile derivate)
struct End; // capătul unui lanț (bridge)
struct Opts {
	double minWidth = 1;
	bool maxWidthAuto = true; double maxWidth = 0;
	double maxWidthFrac = 0.2, contrast = 0.08, edgeSigma = 1.2, gapRatio = 12, gapAngle = 12;
	bool bridgeWhite = false, dotted = true;
	double minAspect = 2, straightTol = 0.75, cornerAngle = 35, maxTurn = 30;
	bool commonInk = false;
	double maxPixels = 6e6;
	bool binaryInk = false;
	bool inkRef = true;
	double minStrokePx = 2;
	bool autoNoise = true, innerDetail = false, peel = true, skeleton = true;
	// derivate / interne
	double thrHigh = 0, thrLow = 0, noiseHigh = 0, noiseLow = 0;
	double noiseSigma = js::NaN, psf = js::NaN, skMaxWidth = js::NaN;
	bool hasFixedNoise = false; double fixedNoise = 0;
	bool edge = false, coveredOnly = false;
	std::function<bool(const End&, double, double)> covered;   // golul a → (bx, by) e acoperit de cerneală
	std::function<bool(const End&, double, double)> turnsAway; // dincolo de capăt, cerneala o ia în lateral
	std::function<bool(const End&)> freeEnd;                    // capăt liber (doar hârtie dincolo de el)
};

// ------------------------------------------------------------------ punctele detectate (P) și indexul lor (G)
struct PointsP {
	int n = 0;
	std::vector<int32_t> pix;
	std::vector<uint8_t> layer, d, kind;
	std::vector<int8_t> pol;
	js::F32 x, y, nx, ny, S, sig, nz, A, c, v;
	bool hasStriped = false; std::vector<uint8_t> striped;
};
struct GridG { int w = 0, h = 0; std::vector<int32_t> maps[2]; };
struct Det {
	PointsP P; GridG G;
	int pol = 0;
	std::vector<double> scales;
	int rawPoints = 0, alivePoints = 0;
	double noise = 0, psf = 0;
	bool hasP95 = false; double p95 = 0;
};

// ------------------------------------------------------------------ modelul cernelii (inkModel)
struct InkModel {
	bool dark = true;
	const js::F32* gray = nullptr; int w = 0, h = 0;
	std::shared_ptr<const js::F32> grayKeep; // (opțional) ține în viață imaginea la care arată `gray`: modelul rămâne valid oricum s-ar muta rezultatul
	int T = 0, tx = 0, ty = 0;
	js::F32 Pm;
	double Q = 0, minC = 0;
	int W = 0, H = 0;
	std::vector<uint8_t> m;
	js::F32 dt;
	double sv(double x, double y) const;
	double svi(int i) const;
	double Pat(double x, double y) const;
	double inkAt(double x, double y) const;
};
using InkModelP = std::shared_ptr<InkModel>;

// ------------------------------------------------------------------ rezultatul
struct Stats {
	int width = 0, height = 0, processedWidth = 0, processedHeight = 0;
	double scale = 1, scaleX = 1, scaleY = 1;
	std::string scaleReason;
	bool hasThinnest = false; double thinnestStroke = 0;
	bool budgetExceeded = false;
	double maxWidth = 0;
	std::string polarity;
	std::vector<double> scales;
	int rawPoints = 0, points = 0;
	double noise = 0, psf = 0;
	int chains = 0, tokens = 0;
	bool hasCoverage = false; double coveragePct = 0;
	long long msDetect = 0, msGroup = 0;
};
struct SkRaw { std::vector<uint8_t> m; double mW = 0; };

// ------------------------------------------------------------------ graful trăsăturilor (res.graph, §13b) — numai cerneală
// (coordonatele sunt double: după mapBack/finalize, pixelii și șirurile devin numere oarecare)
using IPair = std::array<int, 2>;
using Run = std::array<double, 3>; // [y, x0, x1]
struct GNode {
	int id = 0; std::string kind; double x = 0, y = 0;
	std::vector<Pair> pixels; int degree = 0; double width = 0;
	std::vector<IPair> through; std::vector<int> masses;
	bool hasLineIds = false; IPair lineIds{{0, 0}};
};
struct GEdge { int id = 0, a = 0, b = 0; std::vector<Pair> points; std::vector<double> widths; double length = 0; std::vector<int> lineIds; };
// lobii unei mase (S1-B · B1): maximele regionale ale razei discului înscris (dt) pe masă, fiecare cu punctul și raza
// lui; șeile: unde se întâlnesc, coborând pe dt, două componente cu lobi (a, b = lobii reprezentanți, cel mai înalt întâi)
struct GLobe { double x = 0, y = 0, r = 0; };
struct GSaddle { int a = 0, b = 0; double x = 0, y = 0, r = 0; };
struct GMass { int id = 0; double x = 0, y = 0, area = 0; std::vector<Run> runs; std::vector<int> nodes; int holes = 0; std::vector<int> faces; std::vector<IPair> through; std::vector<GLobe> lobes; std::vector<GSaddle> saddles; };
struct GFace { int id = 0; double x = 0, y = 0, area = 0; std::vector<Run> runs; std::vector<int> edges, masses; };
struct GGap { int line = 0, k = 0; Pair a{{0, 0}}, b{{0, 0}}; double ink = 0; };
// (2f) cerneala NEEXPLICATĂ și DEZACORDURILE dintre reprezentări — numai incidență, conexitate și incluziune, fără niciun
// prag de mărime: Stratul 1 nu hotărăște nimic, doar expune. Cutia: [x0, y0, x1, y1] pe centrele pixelilor.
struct GTouch { std::vector<int> edges, nodes, masses; };
// residual: o componentă 8-conexă de cerneală pe care n-o revendică nicio muchie, nicio masă și nicio primitivă (token):
// pixelii unui nod izolat (grad 0) în afara benzii oricărei primitive; owners = nodurile izolate care o dețin, touches = ce
// atinge (vecin-8), contrast = hârtia − griul celui mai adânc pixel (aceeași unitate ca Line.contrast); cls (numai prin
// incidență) = „contur-masă” (nicio muchie, niciun alt nod, o singură masă atinsă) sau „neexplicat”
struct GResidual { int id = 0; double area = 0, contrast = 0; std::array<double, 4> box{{0, 0, 0, 0}}; std::vector<Run> runs; std::vector<int> owners; GTouch touches; std::string cls; };
// disagree: kind „conexiune” (masca leagă două componente ale grafului: a | b, pixelii de contact), „gaură-deschisă” (o față
// a măștii fără niciun ciclu al grafului pe conturul ei; cls „contur-conex” = elementele conturului formează un singur
// arbore, „contur-rupt” = altfel), „ciclu-fără-gaură” (o regiune închisă de graful desenat, fără hârtie, în jurul căreia
// muchiile singure — fără mase — închid un ciclu), „inel-plin” (o primitivă închisă fără hârtie închisă în interior)
struct GDisagree {
	int id = 0; std::string kind, cls; std::array<double, 4> box{{0, 0, 0, 0}}; std::vector<Pair> pixels;
	GTouch a, b, touches; int face = -1, line = -1;
};
struct Graph { std::vector<GNode> nodes; std::vector<GEdge> edges; std::vector<GMass> masses; std::vector<GFace> faces; std::vector<GGap> gaps; std::vector<GResidual> residual; std::vector<GDisagree> disagree; };

struct Result {
	std::vector<LineP> lines;
	int chains = 0, tokens = 0;
	bool hasGraph = false; Graph graph; // (JS: res.graph = null fără model sau fără schelet brut)
	Stats stats;
	InkModelP model; bool hasRaw = false; SkRaw raw;
	std::shared_ptr<const js::F32> gray; int w = 0, h = 0; double fx = 1, fy = 1, f = 1; // (gray: imaginea de lucru, pe heap)
};

// opțiunile cererii: doar calea DEFAULTS (orice altă opțiune e refuzată înainte de apel, D-C3)
Result detect(const Image& image);

// ------------------------------------------------------------------ funcții pure folosite între fișiere
double median(const std::vector<double>& arr);
double percentile(const std::vector<double>& arr, double p);
double percentileN(const double* buf, int n, double p);
double distToSeg(double px, double py, double x1, double y1, double x2, double y2);
double angBetween(double ax, double ay, double bx, double by);
double bilinear(const F32& g, int w, int h, double x, double y);
F32 toGray(const std::vector<uint8_t>& rgba, int w, int h);
F32 resampleArea(const F32& src, int w, int h, int W, int H);
struct BoxDown { F32 img; int W = 0, H = 0; };
BoxDown boxDown(const F32& src, int w, int h, int d);
struct Kernels { int r = 0; F32 g, k1, k2; };
Kernels makeKernels(double sigma);
std::vector<double> scaleList(double minW, double maxW);
struct NoiseOpts { double contrast = js::NaN; double tile = js::NaN; int pol = 0; };
double estimateNoise(const F32& g, int w, int h, const NoiseOpts& op);
int tileOf(const Opts& o, int w, int h, Det* det);
double widthP95(Det* det);
// distanța până la hârtie (chamfer 1 / √2) pe o mască cu chenar de 1 px
template <class Src> void chamferDT(int W, int H, Src src, F32& dst) {
	const size_t N = (size_t)W * H;
	for (size_t i = 0; i < N; i++) dst[i] = src((int)i) ? 1e6 : 0;
	for (int y = 1; y < H - 1; y++) for (int x = 1; x < W - 1; x++) { const size_t i = (size_t)y * W + x; if ((double)dst[i] != 0) dst[i] = js::min({(double)dst[i], dst[i - 1] + 1.0, dst[i - W] + 1.0, dst[i - W - 1] + 1.414, dst[i - W + 1] + 1.414}); }
	for (int y = H - 2; y >= 1; y--) for (int x = W - 2; x >= 1; x--) { const size_t i = (size_t)y * W + x; if ((double)dst[i] != 0) dst[i] = js::min({(double)dst[i], dst[i + 1] + 1.0, dst[i + W] + 1.0, dst[i + W + 1] + 1.414, dst[i + W - 1] + 1.414}); }
}
void convX3(const F32& src, int w, int h, const Kernels& K, float* dG, float* d1, float* d2);
void convY5(const float* tG, const float* t1, const float* t2, int w, int h, const Kernels& K, float* rx, float* ry, float* rxx, float* rxy, float* ryy);
InkModelP inkModel(const F32& gray, int w, int h, double noise, int pol, double tile, double frac);
int inkAxes(InkModel& M, const std::vector<LineP>& lines, double noiseFloor);
std::vector<uint8_t> coreOf(const InkModel& model, double mW, bool& any);
// graful trăsăturilor (graph.cpp): pe coordonatele de lucru, înainte de mapBack/finalize
Graph strokeGraph(const InkModel& model, const SkRaw& raw, const std::vector<LineP>& lines);
// coordonatele grafului: P puncte, S mărimi fără direcție, A arii; R (la rotunjire) și pe lungimi și fracții;
// fără R (nullptr), lungimea muchiei se măsoară din nou pe punctele transformate
void mapGraph(Graph& g, const std::function<Pair(const Pair&)>& P, const std::function<double(double)>& S, const std::function<double(double)>& A, const std::function<double(double)>* R);
// golul k (între punctele k − 1 și k) al unei linii: ca „L.gapFlags && L.gapFlags[k]” din JS
inline bool gapAt(const Line& L, size_t k) { return k < L.gapFlags.size() && L.gapFlags[k] != 0; }

// ------------------------------------------------------------------ geometria lanțurilor (§9), pe orice fel de punct
// (în JS aceleași funcții primesc obiecte { x, y, … }: aici un accesor gx/gy pe fiecare tip)
struct XY { double x = 0, y = 0; };
struct SkPt { double x = 0, y = 0, w = js::NaN; bool tip = false; }; // punctul unei ramuri de schelet { x, y, w, tip }
// colțul cel mai ascuțit al unei bucle închise de schelet (dense[0] = dense[N], N = dense.size() − 1): punctul k în care
// cotitura dintre brațul de mm puncte dinainte și cel de mm puncte de după e cea mai mare (skeleton.cpp, pasul 8);
// k = −1 dacă nu există niciunul sau dacă fereastra nu încape în buclă (2·mm ≥ N: bucla rămâne întreagă)
struct LoopCorner { long k = -1; double turn = 0; };
LoopCorner loopCorner(const std::vector<SkPt>& dense, long mm);
inline double gx(const PtP& p) { return p->x; } inline double gy(const PtP& p) { return p->y; }
inline double gx(const XY& p) { return p.x; } inline double gy(const XY& p) { return p.y; }
inline double gx(const SkPt& p) { return p.x; } inline double gy(const SkPt& p) { return p.y; }
inline double gx(const Pair& p) { return p[0]; } inline double gy(const Pair& p) { return p[1]; }
// Object.assign({}, p, { gap: false }): o copie (pentru punctele fără „gap”, copia e identică)
inline PtP ungap(const PtP& p) { return copyGap(p, false); }
inline XY ungap(const XY& p) { return p; }
inline SkPt ungap(const SkPt& p) { return p; }

struct Fit { double x1 = 0, y1 = 0, x2 = 0, y2 = 0, maxDev = 0, rms = 0, ux = 0, uy = 0; };

template <class V> double chainLen(const V& pts) {
	double L = 0;
	for (size_t i = 1; i < pts.size(); i++) L += js::hypot(gx(pts[i]) - gx(pts[i - 1]), gy(pts[i]) - gy(pts[i - 1]));
	return L;
}
template <class V> std::vector<double> arcLengths(const V& pts) {
	std::vector<double> s(pts.size(), 0);
	for (size_t i = 1; i < pts.size(); i++) s[i] = s[i - 1] + js::hypot(gx(pts[i]) - gx(pts[i - 1]), gy(pts[i]) - gy(pts[i - 1]));
	return s;
}
template <class V> XY pointAt(const V& pts, const std::vector<double>& s, double t) {
	if (t <= 0) return XY{gx(pts[0]), gy(pts[0])};
	if (t >= s[s.size() - 1]) return XY{gx(pts[pts.size() - 1]), gy(pts[pts.size() - 1])};
	size_t lo = 0, hi = s.size() - 1;
	while (hi - lo > 1) { const size_t m = (lo + hi) >> 1; if (s[m] <= t) lo = m; else hi = m; }
	const double f = (t - s[lo]) / js::max2(1e-9, s[hi] - s[lo]);
	return XY{gx(pts[lo]) + f * (gx(pts[hi]) - gx(pts[lo])), gy(pts[lo]) + f * (gy(pts[hi]) - gy(pts[lo]))};
}
template <class V> double turnAt(const V& pts, const std::vector<double>& s, size_t i, double W) {
	const XY A = pointAt(pts, s, s[i] - W), B = pointAt(pts, s, s[i] + W);
	const double Px = gx(pts[i]), Py = gy(pts[i]);
	const double ax = Px - A.x, ay = Py - A.y, bx = B.x - Px, by = B.y - Py;
	const double la = js::hypot(ax, ay), lb = js::hypot(bx, by);
	if (la < 1e-6 || lb < 1e-6) return 0;
	return angBetween(ax / la, ay / la, bx / lb, by / lb);
}
template <class V> std::vector<V> splitCorners(const V& pts, double W, double thetaC) {
	const size_t n = pts.size();
	const std::vector<double> s = arcLengths(pts);
	const double L = s[n - 1];
	if (n < 5 || L < 4 * W) return {pts};
	std::vector<double> t1(n, 0);
	std::vector<size_t> cand;
	for (size_t i = 0; i < n; i++) {
		if (s[i] < W || s[i] > L - W) continue;
		t1[i] = turnAt(pts, s, i, W);
		if (t1[i] < thetaC) continue;
		if (s[i] >= 2 * W && s[i] <= L - 2 * W) {
			const double t2 = turnAt(pts, s, i, 2 * W);
			if (t2 > 1.6 * t1[i]) continue;
		}
		const double Wb = js::min({4 * W, s[i], L - s[i]});
		if (Wb > W && turnAt(pts, s, i, Wb) < 0.7 * thetaC) continue;
		cand.push_back(i);
	}
	std::vector<size_t> cuts;
	for (size_t i : cand) {
		bool isMax = true;
		for (size_t j : cand) if (j != i && js::abs(s[j] - s[i]) <= W && (t1[j] > t1[i] || (t1[j] == t1[i] && j < i))) { isMax = false; break; }
		if (isMax) cuts.push_back(i);
	}
	if (cuts.empty()) return {pts};
	std::vector<V> out; size_t start = 0;
	for (size_t c : cuts) { out.emplace_back(pts.begin() + start, pts.begin() + c + 1); start = c; }
	out.emplace_back(pts.begin() + start, pts.end());
	for (size_t k = 1; k < out.size(); k++) out[k][0] = ungap(out[k][0]);
	return out;
}
template <class V> Fit fitLine(const V& pts) {
	const size_t n = pts.size();
	double mx = 0, my = 0;
	for (const auto& p : pts) { mx += gx(p); my += gy(p); }
	mx /= n; my /= n;
	double sxx = 0, syy = 0, sxy = 0;
	for (const auto& p : pts) { const double dx = gx(p) - mx, dy = gy(p) - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
	const double th = 0.5 * js::atan2(2 * sxy, sxx - syy), ux = js::cos(th), uy = js::sin(th);
	double maxDev = 0, ss = 0, tmin = js::INF, tmax = -js::INF;
	for (const auto& p : pts) {
		const double dx = gx(p) - mx, dy = gy(p) - my, dv = -dx * uy + dy * ux, t = dx * ux + dy * uy;
		ss += dv * dv; if (js::abs(dv) > maxDev) maxDev = js::abs(dv);
		if (t < tmin) tmin = t; if (t > tmax) tmax = t;
	}
	const double tf = (gx(pts[0]) - mx) * ux + (gy(pts[0]) - my) * uy, tl = (gx(pts[n - 1]) - mx) * ux + (gy(pts[n - 1]) - my) * uy;
	const double t0 = tf <= tl ? tmin : tmax, t1 = tf <= tl ? tmax : tmin;
	Fit f;
	f.x1 = mx + t0 * ux; f.y1 = my + t0 * uy; f.x2 = mx + t1 * ux; f.y2 = my + t1 * uy;
	f.maxDev = maxDev; f.rms = js::sqrt(ss / n); f.ux = ux; f.uy = uy;
	return f;
}
template <class V> bool fitCircle(const V& pts, Circle& out) {
	const size_t n = pts.size(); if (n < 5) return false;
	double mx = 0, my = 0; for (const auto& p : pts) { mx += gx(p); my += gy(p); } mx /= n; my /= n;
	double Mxx = 0, Myy = 0, Mxy = 0, Mxz = 0, Myz = 0, Mzz = 0;
	for (const auto& p : pts) {
		const double X = gx(p) - mx, Y = gy(p) - my, Z = X * X + Y * Y;
		Mxy += X * Y; Mxx += X * X; Myy += Y * Y; Mxz += X * Z; Myz += Y * Z; Mzz += Z * Z;
	}
	Mxx /= n; Myy /= n; Mxy /= n; Mxz /= n; Myz /= n; Mzz /= n;
	const double Mz = Mxx + Myy, Cov = Mxx * Myy - Mxy * Mxy, Var = Mzz - Mz * Mz;
	const double A3 = 4 * Mz, A2 = -3 * Mz * Mz - Mzz;
	const double A1 = Var * Mz + 4 * Cov * Mz - Mxz * Mxz - Myz * Myz;
	const double A0 = Mxz * (Mxz * Myy - Myz * Mxy) + Myz * (Myz * Mxx - Mxz * Mxy) - Var * Cov;
	double x = 0, y = A0;
	for (int it = 0; it < 99; it++) {
		const double Dy = A1 + x * (2 * A2 + 3 * A3 * x), xn = x - y / Dy;
		if (xn == x || !std::isfinite(xn)) break;
		const double yn = A0 + xn * (A1 + xn * (A2 + xn * A3));
		if (js::abs(yn) >= js::abs(y)) break;
		x = xn; y = yn;
	}
	const double DET = x * x - x * Mz + Cov;
	if (!(js::abs(DET) > 1e-12)) return false;
	const double Xc = (Mxz * (Myy - x) - Myz * Mxy) / DET / 2, Yc = (Myz * (Mxx - x) - Mxz * Mxy) / DET / 2;
	const double R = js::sqrt(Xc * Xc + Yc * Yc + Mz), cx = Xc + mx, cy = Yc + my;
	if (!std::isfinite(R)) return false;
	double ss = 0; for (const auto& p : pts) { const double e = js::hypot(gx(p) - cx, gy(p) - cy) - R; ss += e * e; }
	out.cx = cx; out.cy = cy; out.r = R; out.rms = js::sqrt(ss / n);
	return true;
}
// îngustarea spre capete a unei bucăți (raport de lățimi, fără unități); inkF(x, y) → 0…1
template <class F> double taperRatio(F inkF, double x1, double y1, double x2, double y2, double thick) {
	const double L = js::hypot(x2 - x1, y2 - y1); if (!(L > 0)) return 1;
	const double ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux, R = 1.5 * thick + 2 * PX, st = 0.25 * PX;
	auto at = [&](double f) {
		const double cx = x1 + ux * L * f, cy = y1 + uy * L * f;
		double s = js::max2(0, js::min2(1, inkF(cx, cy))) * st;
		for (int sg : {1, -1}) for (double q = st; q <= R; q += st) {
			const double v = js::max2(0, js::min2(1, inkF(cx + sg * nx * q, cy + sg * ny * q)));
			if (v < 0.25) break;
			s += v * st;
		}
		return s;
	};
	auto wf = [&](double f) { return (at(f - 0.04) + at(f) + at(f + 0.04)) / 3; };
	const double w50 = wf(0.5);
	return w50 > 0 ? js::min2(wf(0.2), wf(0.8)) / w50 : 1;
}

inline double sigma0(const Opts& o) { return js::max({0.75 * PX, js::orv(o.minWidth, 1) / 2, js::orv(o.psf, 0)}); }
inline double minLen(const Opts& o, double t) { return js::max2(o.minAspect * js::orv(t, 0), 6 * sigma0(o)); }
inline double tolS(const Opts& o, double L, double t) { return js::max2(PX, o.straightTol * js::orv(t, 0)) + 0.005 * L; }
inline double gapOf(const Opts& o, double t) { return o.gapRatio * U(t); }

// etapele (detect.cpp, group.cpp, peel.cpp, skeleton.cpp)
void thresholds(Opts& o);
Det detectStage(const F32& gray, int w, int h, Opts& o);
struct GroupRes { std::vector<LineP> lines; int chains = 0, tokens = 0; };
GroupRes groupStage(const F32& gray, int w, int h, Det& det, const Opts& o);
std::vector<LineP> peelPass(const F32& gray, int w, int h, const std::vector<LineP>& lines, const Opts& o, double noise, const InkModel* model);
struct SkRes { std::vector<LineP> add; std::vector<Line*> drop; bool hasRaw = false; SkRaw raw; };
SkRes skeletonPass(const F32& gray, int w, int h, const std::vector<LineP>& lines, const Opts& o, double noise, int pol, const InkModel* model);
double thinnestStroke(const F32& gray, int w, int h, const Opts& o, bool& found);

// ------------------------------------------------------------------ capetele de lanț, tokenii, punțile (§7–§8)
struct End {
	int ci = -1, end = 0;
	double mw = js::NaN;      // (absent în JS → NaN: „e.mw || …” = js::orv)
	bool tokenLine = false;
	bool hasPts = false; double Lc = js::NaN; // chainLenC(e.pts)
	double x = 0, y = 0, dx = 0, dy = 0, len = 0; PtP p;
	bool hasRef = false; double refX = 0, refY = 0;
};
End endInfo(const Pts& pts, int end);
struct Token { double x = 0, y = 0, S = 0, sig = 0, c = 0, wid = 0; double pol = 0; };
void smoothCoarse(Chain& ch);
void trimHooks(Chain& ch);
std::vector<ChainP> dedupe(std::vector<ChainP>& objs, int w, int h);
bool nearClaim(const std::vector<uint8_t>& claim, int w, int h, double x, double y, double r);
std::vector<ChainP> bridge(const std::vector<ChainP>& chains, const std::vector<Token>& tokens, const Opts& o);

struct Blob { bool ok = false; double x = 0, y = 0, A = 0, c = 0, elong = 0; };
Blob measureBlob(const F32& gray, int w, int h, double x, double y, double sig, int pol);
struct LinkRes { std::vector<std::vector<int>> chains; std::vector<uint8_t> used; };
LinkRes link(PointsP& P, GridG& G, int w, int h, const Opts& o);

inline bool isAlive(const PointsP& P, const GridG& G, int i) { return G.maps[P.layer[i]][P.pix[i]] == i; }
inline void kill(const PointsP& P, GridG& G, int i) { G.maps[P.layer[i]][P.pix[i]] = -1; }

} // namespace lines
