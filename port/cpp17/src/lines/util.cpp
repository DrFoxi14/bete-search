// IDSR · port C++17 · lines.js §0–§2, §3a (scări, zgomot), §12 (modelul cernelii): funcții pure, 1:1 cu JS.
#pragma STDC FP_CONTRACT OFF

#include "lines.hpp"

namespace lines {

// ------------------------------------------------------------------ 0. matematică mică
// tamponul refolosit al sortărilor prin inserție (în JS: _pbuf, Float64Array de cel puțin 400)
static std::vector<double> _pbuf(400);

static inline size_t pIdx(double p, size_t n) { return (size_t)clamp(js::round(p * (double)(n - 1)), 0, (double)(n - 1)); }

static double erf_(double x) { // Abramowitz-Stegun 7.1.26
	const double s = x < 0 ? -1 : 1; x = js::abs(x);
	const double t = 1 / (1 + 0.3275911 * x);
	const double y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * js::exp(-x * x);
	return s * y;
}
static inline double Phi(double x) { return 0.5 * (1 + erf_(x / js::SQRT2)); }
static inline double pdf(double u) { return js::exp(-0.5 * u * u) / js::sqrt(2 * js::PI); }

static void insertSort(const double* arr, size_t n) {
	if (n > _pbuf.size()) _pbuf.assign(2 * n, 0);
	for (size_t i = 0; i < n; i++) {
		const double v = arr[i]; long j = (long)i - 1;
		while (j >= 0 && _pbuf[j] > v) { _pbuf[j + 1] = _pbuf[j]; j--; }
		_pbuf[j + 1] = v;
	}
}
double percentileN(const double* buf, int n, double p) {
	if (!n) return 0;
	insertSort(buf, (size_t)n);
	return _pbuf[pIdx(p, (size_t)n)];
}
double median(const std::vector<double>& arr) {
	const size_t n = arr.size();
	if (!n) return 0;
	const size_t m = n >> 1;
	if (n > 64) {
		std::vector<double> a(arr);
		js::sortNumeric(a);
		return n % 2 ? a[m] : 0.5 * (a[m - 1] + a[m]);
	}
	insertSort(arr.data(), n);
	return n % 2 ? _pbuf[m] : 0.5 * (_pbuf[m - 1] + _pbuf[m]);
}
double percentile(const std::vector<double>& arr, double p) {
	const size_t n = arr.size();
	if (!n) return 0;
	if (n > 256) {
		std::vector<double> a(arr);
		js::sortNumeric(a);
		return a[pIdx(p, n)];
	}
	insertSort(arr.data(), n);
	return _pbuf[pIdx(p, n)];
}
double distToSeg(double px, double py, double x1, double y1, double x2, double y2) {
	const double dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
	const double t = L2 > 0 ? clamp(((px - x1) * dx + (py - y1) * dy) / L2, 0, 1) : 0;
	return js::hypot(px - x1 - t * dx, py - y1 - t * dy);
}
double angBetween(double ax, double ay, double bx, double by) { return js::acos(clamp(ax * bx + ay * by, -1, 1)); }
LoopCorner loopCorner(const std::vector<SkPt>& dense, long mm) {
	const long N = (long)dense.size() - 1;
	LoopCorner r;
	// fereastra lui k (mm puncte înainte, mm după) are 2·mm + 1 puncte distincte numai dacă 2·mm < N; altfel brațele se
	// suprapun pe buclă (sau indicele iese din ea, ca în lines.js: dense[−2]) și cotitura nu e definită: bucla rămâne
	// întreagă, fără o tăietură inventată (abatere de la lines.js, S1-A · A1)
	if (2 * mm >= N) return r;
	for (long k = 0; k < N; k++) {
		const long ia = (k - mm + N) % N, ic = (k + mm) % N;
		const SkPt& a = dense[ia]; const SkPt& q = dense[k]; const SkPt& c = dense[ic];
		const double l1 = js::orv(js::hypot(q.x - a.x, q.y - a.y), 1), l2 = js::orv(js::hypot(c.x - q.x, c.y - q.y), 1);
		const double t = angBetween((q.x - a.x) / l1, (q.y - a.y) / l1, (c.x - q.x) / l2, (c.y - q.y) / l2);
		if (t > r.turn) { r.turn = t; r.k = k; }
	}
	return r;
}

// ------------------------------------------------------------------ 1. imagine → gri
F32 toGray(const std::vector<uint8_t>& rgba, int w, int h) {
	F32 g((size_t)w * h);
	for (size_t i = 0, j = 0; i < g.size(); i++, j += 4) {
		const double a = rgba[j + 3] / 255.0;
		const double y = (0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2]) / 255;
		g[i] = y * a + (1 - a);
	}
	return g;
}

struct Wts { std::vector<int> js; std::vector<double> ws; };
static std::vector<Wts> rsWeights(int n, int N) {
	const double f = (double)n / N;
	std::vector<Wts> list;
	for (int X = 0; X < N; X++) {
		const double a = X * f, b = js::min2(n, (X + 1) * f);
		Wts e;
		for (double j = js::floor(a); j < js::ceil(b) && j < n; j++) {
			const double ov = js::min2(b, j + 1) - js::max2(a, j);
			if (ov > 1e-9) { e.js.push_back((int)j); e.ws.push_back(ov / (b - a)); }
		}
		list.push_back(std::move(e));
	}
	return list;
}
F32 resampleArea(const F32& src, int w, int h, int W, int H) {
	const auto wx = rsWeights(w, W), wy = rsWeights(h, H);
	F32 tmp((size_t)W * h);
	for (int y = 0; y < h; y++) {
		const size_t o = (size_t)y * w, oo = (size_t)y * W;
		for (int X = 0; X < W; X++) {
			const auto& e = wx[X]; double s = 0;
			for (size_t k = 0; k < e.js.size(); k++) s += src[o + e.js[k]] * e.ws[k];
			tmp[oo + X] = s;
		}
	}
	F32 out((size_t)W * H);
	for (int Y = 0; Y < H; Y++) {
		const auto& e = wy[Y]; const size_t oo = (size_t)Y * W;
		for (size_t k = 0; k < e.js.size(); k++) {
			const size_t o = (size_t)e.js[k] * W; const double wk = e.ws[k];
			for (int X = 0; X < W; X++) out[oo + X] += (double)tmp.v[o + X] * wk;
		}
	}
	return out;
}

BoxDown boxDown(const F32& src, int w, int h, int d) {
	BoxDown r;
	r.W = (int)js::ceil((double)w / d); r.H = (int)js::ceil((double)h / d);
	r.img = F32((size_t)r.W * r.H);
	for (int V = 0; V < r.H; V++) {
		const int y0 = V * d, y1 = std::min(h, y0 + d);
		for (int Uu = 0; Uu < r.W; Uu++) {
			const int x0 = Uu * d, x1 = std::min(w, x0 + d);
			double s = 0;
			for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) s += src[(size_t)y * w + x];
			r.img[(size_t)V * r.W + Uu] = s / ((double)(y1 - y0) * (x1 - x0));
		}
	}
	return r;
}

double bilinear(const F32& g, int w, int h, double x, double y) {
	x = clamp(x, 0, w - 1.0001); y = clamp(y, 0, h - 1.0001);
	const int x0 = js::toInt32(x), y0 = js::toInt32(y);
	const double fx = x - x0, fy = y - y0;
	const size_t i = (size_t)y0 * w + x0;
	return (g[i] * (1 - fx) + g[i + 1] * fx) * (1 - fy) + (g[i + w] * (1 - fx) + g[i + w + 1] * fx) * fy;
}

// ------------------------------------------------------------------ 2. nuclee gaussiene integrate pe pixel
Kernels makeKernels(double sigma) {
	Kernels K;
	const int r = (int)js::max2(2, js::ceil(3.5 * sigma + 0.5)), n = 2 * r + 1;
	K.r = r; K.g = F32(n); K.k1 = F32(n); K.k2 = F32(n);
	F32 &g = K.g, &k1 = K.k1, &k2 = K.k2;
	auto ps = [&](double u) { return pdf(u / sigma) / sigma; };
	auto dps = [&](double u) { return (-u / (sigma * sigma)) * ps(u); };
	for (int i = 0; i < n; i++) {
		const double x = i - r;
		g[i] = Phi((x + 0.5) / sigma) - Phi((x - 0.5) / sigma);
		k1[i] = ps(x - 0.5) - ps(x + 0.5);
		k2[i] = dps(x + 0.5) - dps(x - 0.5);
	}
	double sg = 0; for (int i = 0; i < n; i++) sg += (double)g[i];
	for (int i = 0; i < n; i++) g[i] /= sg;
	double m1 = 0; for (int i = 0; i < n; i++) m1 += (double)(i - r) * (double)k1[i];
	for (int i = 0; i < n; i++) k1[i] /= m1;
	double s2 = 0; for (int i = 0; i < n; i++) s2 += (double)k2[i];
	double m2 = 0;
	for (int i = 0; i < n; i++) { k2[i] -= s2 * (double)g[i]; m2 += (double)(i - r) * (i - r) * (double)k2[i]; }
	for (int i = 0; i < n; i++) k2[i] *= 2 / m2;
	return K;
}

void convX3(const F32& src, int w, int h, const Kernels& K, float* dG, float* d1, float* d2) {
	const int r = K.r; const F32 &g = K.g, &k1 = K.k1, &k2 = K.k2;
	for (int y = 0; y < h; y++) {
		const size_t o = (size_t)y * w;
		for (int x = 0; x < w; x++) {
			const size_t j = o + x; const double c = src[j];
			double sg = g[r] * c, s1 = 0, s2 = k2[r] * c;
			if (x >= r && x < w - r) {
				for (int i = 1; i <= r; i++) { const double A = src[j + i], B = src[j - i]; sg += g[r + i] * (A + B); s1 += k1[r + i] * (A - B); s2 += k2[r + i] * (A + B); }
			} else {
				for (int i = 1; i <= r; i++) {
					const int xa = x + i >= w ? w - 1 : x + i, xb = x - i < 0 ? 0 : x - i;
					const double A = src[o + xa], B = src[o + xb];
					sg += g[r + i] * (A + B); s1 += k1[r + i] * (A - B); s2 += k2[r + i] * (A + B);
				}
			}
			if (dG) dG[j] = (float)sg;
			d1[j] = (float)s1;
			if (d2) d2[j] = (float)s2;
		}
	}
}
void convY5(const float* tG, const float* t1, const float* t2, int w, int h, const Kernels& K, float* rx, float* ry, float* rxx, float* rxy, float* ryy) {
	const int r = K.r; const F32 &g = K.g, &k1 = K.k1, &k2 = K.k2;
	for (int y = 0; y < h; y++) {
		const size_t o = (size_t)y * w; const double g0 = g[r], q0 = k2[r];
		for (int x = 0; x < w; x++) {
			rx[o + x] = (float)(g0 * (double)t1[o + x]); rxy[o + x] = 0; ry[o + x] = 0; ryy[o + x] = (float)(q0 * (double)tG[o + x]);
			if (rxx) rxx[o + x] = (float)(g0 * (double)t2[o + x]);
		}
		for (int i = 1; i <= r; i++) {
			const size_t a = (size_t)(y + i >= h ? h - 1 : y + i) * w, b = (size_t)(y - i < 0 ? 0 : y - i) * w;
			const double gi = g[r + i], ki = k1[r + i], qi = k2[r + i];
			for (int x = 0; x < w; x++) {
				const double A1 = t1[a + x], B1 = t1[b + x], AG = tG[a + x], BG = tG[b + x];
				rx[o + x] = (float)((double)rx[o + x] + gi * (A1 + B1)); rxy[o + x] = (float)((double)rxy[o + x] + ki * (A1 - B1));
				ry[o + x] = (float)((double)ry[o + x] + ki * (AG - BG)); ryy[o + x] = (float)((double)ryy[o + x] + qi * (AG + BG));
				if (rxx) rxx[o + x] = (float)((double)rxx[o + x] + gi * ((double)t2[a + x] + (double)t2[b + x]));
			}
		}
	}
}

// ------------------------------------------------------------------ 3a. scările, zgomotul, plăcile
std::vector<double> scaleList(double minW, double maxW) {
	const double s0 = js::max2(0.75, minW / 2), s1 = js::max2(s0, maxW / 2) * 1.15;
	std::vector<double> out;
	for (double s = s0; s <= s1 + 1e-9; s *= js::SQRT2) out.push_back(js::toFixedNum(s, 3));
	return out;
}

double estimateNoise(const F32& g, int w, int h, const NoiseOpts& op) {
	const int N = w * h;
	int pol = op.pol;
	if (pol != 1 && pol != -1) {
		std::vector<double> sample;
		for (int i = 0; i < N; i += std::max(1, js::toInt32((double)N / 20000))) sample.push_back(g[i]);
		pol = median(sample) >= 0.5 ? 1 : -1;
	}
	auto sv = [&](size_t i) -> double { return pol == 1 ? g[i] : 1 - g[i]; };
	// 1a. σ0 din cuartila inferioară a |L|
	std::vector<double> lap;
	const int stepL = (int)js::max2(1, js::floor((double)N / 250000));
	for (int k = 0; k < N; k += stepL) {
		const int x = k % w, y = js::toInt32((double)k / w);
		if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
		const size_t i = (size_t)y * w + x;
		lap.push_back(js::abs(g[i - w - 1] - 2 * g[i - w] + g[i - w + 1] - 2 * g[i - 1] + 4 * g[i] - 2 * g[i + 1] + g[i + w - 1] - 2 * g[i + w] + g[i + w + 1]));
	}
	if (lap.empty()) return 0;
	const double sigma0v = percentile(lap, 0.25) / 0.3186 / 6;
	// 1b. hârtia locală
	const int T = (int)js::max2(8 * PX, js::round(js::orv(op.tile, js::max2(8, 0.06 * std::min(w, h)))));
	const int tx = (int)js::ceil((double)w / T), ty = (int)js::ceil((double)h / T);
	F32 tp((size_t)tx * ty);
	std::vector<double> buf;
	for (int j = 0; j < ty; j++) for (int i = 0; i < tx; i++) {
		buf.clear();
		for (int y = j * T; y < std::min(h, (j + 1) * T); y += 2) for (int x = i * T; x < std::min(w, (i + 1) * T); x += 2) buf.push_back(sv((size_t)y * w + x));
		tp[(size_t)j * tx + i] = buf.size() ? percentile(buf, 0.9) : 1;
	}
	F32 Pm((size_t)tx * ty);
	for (int j = 0; j < ty; j++) for (int i = 0; i < tx; i++) {
		buf.clear();
		for (int dj = -1; dj <= 1; dj++) for (int di = -1; di <= 1; di++) { const int jj = j + dj, ii = i + di; if (jj >= 0 && ii >= 0 && jj < ty && ii < tx) buf.push_back(tp[(size_t)jj * tx + ii]); }
		Pm[(size_t)j * tx + i] = js::max2(tp[(size_t)j * tx + i], median(buf));
	}
	// 2. masca de fundal
	const double tau = js::max2(4 * sigma0v, 0.5 * (!std::isnan(op.contrast) ? op.contrast : 0.08));
	std::vector<uint8_t> bg(N, 0);
	for (int y = 0; y < h; y++) {
		const int j = std::min(ty - 1, js::toInt32((double)y / T));
		for (int x = 0; x < w; x++) { const size_t i = (size_t)y * w + x; if (sv(i) >= Pm[(size_t)j * tx + std::min(tx - 1, js::toInt32((double)x / T))] - tau) bg[i] = 1; }
	}
	// 3. structura diferențelor pe fundal, la distanțele 1, 2, 3
	double V[3] = {0, 0, 0};
	const size_t cap = 200000;
	bool enough = true;
	for (int k = 1; k <= 3; k++) {
		std::vector<double> d;
		const int stride = (int)js::max2(1, js::floor(((double)N * 2) / (cap * 4)));
		for (int i = 0; i < N && d.size() < cap; i += stride) {
			if (!bg[i]) continue;
			const int x = i % w;
			if (x + k < w && bg[i + k]) d.push_back(js::abs(g[i + k] - g[i]));
			if (i + k * w < N && bg[i + k * w]) d.push_back(js::abs(g[i + k * w] - g[i]));
		}
		if (d.size() < 500) { enough = false; break; }
		const double s = 1.4826 * percentile(d, 0.5);
		V[k - 1] = s * s;
	}
	if (!enough) return sigma0v;
	double two = 3 * V[0] - 3 * V[1] + V[2];
	two = clamp(two, 0, V[0]);
	return js::sqrt(two / 2);
}

double thinnestStroke(const F32& gray, int w, int h, const Opts& o, bool& found) {
	found = false;
	const int N = w * h;
	std::vector<double> sample;
	for (int i = 0; i < N; i += std::max(1, js::toInt32((double)N / 20000))) sample.push_back(gray[i]);
	const int pol = median(sample) >= 0.5 ? 1 : -1; // (polarity: 'auto', calea DEFAULTS)
	NoiseOpts no; no.contrast = o.contrast; no.pol = pol;
	const double noise = estimateNoise(gray, w, h, no);
	auto model = inkModel(gray, w, h, noise, pol, tileOf(o, w, h, nullptr), 0.25);
	if (!model) return 0;
	const int W = model->W, H = model->H;
	const auto& m = model->m; const F32& dt = model->dt;
	std::vector<double> vals;
	for (int y = 1; y < H - 1; y++) for (int x = 1; x < W - 1; x++) {
		const size_t i = (size_t)y * W + x; if (!m[i]) continue;
		const double d = dt[i];
		if (dt[i - 1] > d || dt[i + 1] > d || dt[i - W] > d || dt[i + W] > d || dt[i - W - 1] > d || dt[i - W + 1] > d || dt[i + W - 1] > d || dt[i + W + 1] > d) continue;
		vals.push_back(2 * d - 1);
	}
	if (vals.size() >= 50) { found = true; return percentile(vals, 0.1); }
	return 0;
}

int tileOf(const Opts& o, int w, int h, Det* det) {
	(void)o;
	double T = js::max2(8 * PX, js::round(0.04 * std::min(w, h)));
	const double p95 = widthP95(det);
	if (p95 > 0) T = js::max2(T, js::round(2.5 * p95));
	return (int)T;
}
double widthP95(Det* det) {
	if (!det) return 0;
	if (det->hasP95) return det->p95;
	const PointsP& P = det->P; const GridG& G = det->G;
	std::vector<double> ws;
	for (int i = 0; i < P.n; i++) if (P.kind[i] == 0 && P.c[i] > 0 && isAlive(P, G, i)) ws.push_back(P.A[i] / P.c[i]);
	det->hasP95 = true;
	det->p95 = ws.size() ? percentile(ws, 0.95) : 0;
	return det->p95;
}

// ------------------------------------------------------------------ 12. modelul cernelii
double InkModel::sv(double x, double y) const { const double v = bilinear(*gray, w, h, x, y); return dark ? v : 1 - v; }
double InkModel::svi(int i) const { return dark ? (*gray)[i] : 1 - (*gray)[i]; }
double InkModel::Pat(double x, double y) const {
	const F32& P = Pm;
	const double fx = clamp((x + 0.5) / T - 0.5, 0, tx - 1), fy = clamp((y + 0.5) / T - 0.5, 0, ty - 1);
	const int i0 = (int)js::floor(fx), j0 = (int)js::floor(fy), i1 = std::min(tx - 1, i0 + 1), j1 = std::min(ty - 1, j0 + 1);
	const double ax = fx - i0, ay = fy - j0;
	return (P[(size_t)j0 * tx + i0] * (1 - ax) + P[(size_t)j0 * tx + i1] * ax) * (1 - ay) + (P[(size_t)j1 * tx + i0] * (1 - ax) + P[(size_t)j1 * tx + i1] * ax) * ay;
}
double InkModel::inkAt(double x, double y) const { const double P = Pat(x, y); return P - Q < minC ? 0 : clamp((P - sv(x, y)) / (P - Q), 0, 1); }

InkModelP inkModel(const F32& gray, int w, int h, double noise, int pol, double tile, double frac) {
	auto M = std::make_shared<InkModel>();
	InkModel& md = *M;
	md.dark = pol != -1; md.gray = &gray; md.w = w; md.h = h;
	frac = js::orv(frac, 0.5);
	const int T = (int)js::max2(8 * PX, js::round(js::orv(tile, 48))), tx = (int)js::ceil((double)w / T), ty = (int)js::ceil((double)h / T);
	md.T = T; md.tx = tx; md.ty = ty;
	F32 tp((size_t)tx * ty), tmin((size_t)tx * ty);
	std::vector<double> buf;
	for (int j = 0; j < ty; j++) for (int i = 0; i < tx; i++) {
		buf.clear();
		for (int y = j * T; y < std::min(h, (j + 1) * T); y += 2) for (int x = i * T; x < std::min(w, (i + 1) * T); x += 2) buf.push_back(md.svi(y * w + x));
		js::sortBy(buf, [](double a, double b) { return a - b; });
		tp[(size_t)j * tx + i] = buf[(size_t)js::floor(0.9 * (double)(buf.size() - 1))];
		tmin[(size_t)j * tx + i] = buf[std::min(buf.size() - 1, (size_t)2)];
	}
	md.Pm = F32((size_t)tx * ty);
	std::vector<double> inkT;
	for (int j = 0; j < ty; j++) for (int i = 0; i < tx; i++) {
		buf.clear();
		for (int dj = -1; dj <= 1; dj++) for (int di = -1; di <= 1; di++) {
			const int jj = j + dj, ii = i + di; if (jj >= 0 && ii >= 0 && jj < ty && ii < tx) buf.push_back(tp[(size_t)jj * tx + ii]);
		}
		const size_t k = (size_t)j * tx + i;
		md.Pm[k] = js::max2(tp[k], median(buf));
		if ((double)tmin[k] < (double)md.Pm[k] - 0.2) inkT.push_back(tmin[k]);
	}
	if (inkT.empty()) return nullptr;
	md.Q = median(inkT); md.minC = js::max2(0.15, 6 * js::orv(noise, 0));
	const int W = w + 2, H = h + 2;
	md.W = W; md.H = H; md.m.assign((size_t)W * H, 0);
	int nInk = 0;
	for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
		const double P = md.Pat(x, y); if (P - md.Q < md.minC) continue;
		if (md.svi(y * w + x) < P - frac * (P - md.Q)) { md.m[(size_t)(y + 1) * W + x + 1] = 1; nInk++; }
	}
	if (!nInk) return nullptr;
	md.dt = F32((size_t)W * H);
	const auto& mm = md.m;
	chamferDT(W, H, [&](int i) { return mm[i] != 0; }, md.dt);
	return M;
}

// ------------------------------------------------------------------ 12b. axa trăsăturilor validate în mască (P9 · 2a)
// Masca de mai sus (pragul: jumătatea drumului dintre hârtie și Q) pierde trăsăturile mai înguste decât un pixel: niciun
// pixel al lor nu se întunecă până acolo, deși creasta lor e validată în gri (contrast față de zgomot). Invariantul: axa
// unei primitive validate e o curbă CONTINUĂ de cerneală. Fiecare pixel prin care trece (fără golurile punte ale
// primitivei) intră în mască dacă e cel mai întunecat de pe normala locală (±½ px: cuanta de eșantionare) și contrastul
// lui față de hârtie atinge jumătate din contrastul PROPRIU al primitivei (același ½ ca în mască, dar al propriului profil,
// nu al celei mai groase cerneli din placă) și podeaua de zgomot a detectorului. Fără lățime, fără px absoluți, fără
// orientare (Single-Pen: linia subțire nu depinde de grosimea grinzii de lângă ea); doar primitivele de polaritatea
// cernelii modelului. Întoarce câți pixeli s-au adăugat (distanța la hârtie se recalculează dacă e cazul).
int inkAxes(InkModel& M, const std::vector<LineP>& lines, double noiseFloor) {
	const int w = M.w, h = M.h, MW = M.W;
	int added = 0;
	for (const auto& Lp : lines) {
		const Line& L = *Lp;
		if ((L.polarity == "dark") != M.dark) continue;
		const auto& p = L.points;
		const double need = js::max2(noiseFloor, 0.5 * L.contrast);
		for (size_t k = 1; k < p.size(); k++) {
			if (gapAt(L, k)) continue;
			const double ax = p[k - 1][0], ay = p[k - 1][1], len = js::hypot(p[k][0] - ax, p[k][1] - ay);
			if (len < 1e-9) continue;
			const double ux = (p[k][0] - ax) / len, uy = (p[k][1] - ay) / len, nx = -uy, ny = ux;
			const int n = (int)js::ceil(len / 0.25);
			for (int s = 0; s <= n; s++) {
				const double t = js::min2(0.25 * s, len), x = ax + ux * t, y = ay + uy * t;
				int bi = -1; double bc = -1;
				for (int j = -2; j <= 2; j++) {
					const int X = (int)js::round(x + 0.25 * j * nx), Y = (int)js::round(y + 0.25 * j * ny);
					if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
					const double c = M.Pat(X, Y) - M.svi(Y * w + X);
					if (c > bc) { bc = c; bi = Y * w + X; }
				}
				if (bi < 0 || !(bc >= need)) continue;
				const size_t m = (size_t)(bi / w + 1) * MW + (bi % w) + 1;
				if (!M.m[m]) { M.m[m] = 1; added++; }
			}
		}
	}
	if (added) { const auto& mm = M.m; chamferDT(M.W, M.H, [&](int i) { return mm[i] != 0; }, M.dt); }
	return added;
}

} // namespace lines
