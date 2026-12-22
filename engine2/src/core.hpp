/* engine2 · nucleul: tipuri, transformata de distanță euclidiană exactă, netezire, rulaje, etichetare.
   C++17, numai biblioteca standard. Nicio scheletizare: motorul lucrează pe cerneala reală (pixeli, distanțe, momente).
   Toate mărimile sunt relative la S (spațierea portativului) și la parametrii scribului măsurați pe pagină. */
#pragma once
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <string>
#include <utility>
#include <vector>

namespace e2 {

using Mask = std::vector<uint8_t>;
using Fv = std::vector<float>;
using U16 = std::vector<uint16_t>;
constexpr double PI = 3.14159265358979323846;

struct Pt { double x = 0, y = 0; };
inline Pt operator+(Pt a, Pt b) { return {a.x + b.x, a.y + b.y}; }
inline Pt operator-(Pt a, Pt b) { return {a.x - b.x, a.y - b.y}; }
inline Pt operator*(Pt a, double k) { return {a.x * k, a.y * k}; }
inline double dot(Pt a, Pt b) { return a.x * b.x + a.y * b.y; }
inline double cross(Pt a, Pt b) { return a.x * b.y - a.y * b.x; }
inline double norm(Pt a) { return std::sqrt(dot(a, a)); }

template <class T> T median(std::vector<T> v) {
	if (v.empty()) return T();
	size_t k = v.size() / 2;
	std::nth_element(v.begin(), v.begin() + k, v.end());
	return v[k];
}

// momentele de ordin 0–2 ale unei mulțimi de pixeli (aditive: se pot uni fără a reciti pixelii)
struct Mom {
	double n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
	void add(double x, double y) { n++; sx += x; sy += y; sxx += x * x; sxy += x * y; syy += y * y; }
	void add(const Mom& o) { n += o.n; sx += o.sx; sy += o.sy; sxx += o.sxx; sxy += o.sxy; syy += o.syy; }
	Pt mean() const { return {sx / n, sy / n}; }
	// valorile proprii ale covarianței (l1 ≥ l2) și direcția proprie a lui l1
	void pca(double& l1, double& l2, Pt& u) const {
		double mx = sx / n, my = sy / n;
		double cxx = sxx / n - mx * mx, cxy = sxy / n - mx * my, cyy = syy / n - my * my;
		double tr = cxx + cyy, det = cxx * cyy - cxy * cxy, disc = std::sqrt(std::max(0.0, tr * tr / 4 - det));
		l1 = tr / 2 + disc;
		l2 = std::max(0.0, tr / 2 - disc);
		double a = 0.5 * std::atan2(2 * cxy, cxx - cyy);
		u = {std::cos(a), std::sin(a)};
	}
};

struct StaffLine { std::vector<float> y; std::vector<int16_t> r0, r1; float th = 0; }; // y[x − x0]; rulajul subțire măsurat
struct Staff {
	int x0 = 0, x1 = 0;
	double S = 0;
	StaffLine L[5];
	double yAt(int li, double x) const {
		int n = (int)L[li].y.size();
		if (!n) return 0;
		double t = x - x0;
		if (t <= 0) return L[li].y[0];
		if (t >= n - 1) return L[li].y[n - 1];
		int i = (int)t;
		double f = t - i;
		return L[li].y[i] * (1 - f) + L[li].y[i + 1] * f;
	}
};

struct Calib { double S = 0, tl = 0, w = 0, staffAng = 0, stemAng = 0, stemTol = 0, headR = 0; int nHeadStems = 0, nDashCand = 0, nFarDash = 0; };
struct Seg { Pt a, b; double w = 0, len = 0, ang = 0, rms = 0; int used = 0; }; // a = capătul de sus (spre −n0)
struct Head { Pt c; bool hollow = false, dash = false, weak = false, stack = false; double a = 0, b = 0, ang = 0, peak = 0, ring = 0, area = 0; int stem = -1, face = 0; }; // face: 1 + felul formei învățate cu care s-a recitit
struct Stem { Seg s; std::vector<int> heads; int dir = 0, seg = -1; Pt tip, root; }; // dir +1: capetele jos (tija în sus)
struct Beam { Pt a, b; double t = 0; int s1 = -1, s2 = -1, level = 0; std::vector<Pt> pts; }; // pts: axa reală a benzii
struct Bar { Seg s; double att = 0; };
struct Face { std::vector<int8_t> v; int RX = 0, RY = 0, nInk = 0, nHole = 0, n = 0, pool = 0; double hw = 0, cx = 0, err = 1; bool ok = false; Head like; std::vector<Pt> ink, hole; }; // forma medie a unui fel de cap: 1 cerneală, 2 golul, 0 în afară, −1 nu se știe
struct Sign { Pt c; int kind = 0, head = -1; }; // alterația dinaintea unui cap: +1 diez, −1 bemol, 2 becar

enum { R_ROW = 1, R_STEM = 2, R_HEAD = 3, R_BEAM = 4, R_BAR = 5 }; // clasa pixelului redesenat

struct Page {
	int W = 0, H = 0;
	Mask ink, inkNL, pure, closed, rendered;
	U16 vr, hr;
	Fv dc, ori, coh;
	Calib cal;
	Pt d0{1, 0}, n0{0, 1};
	std::vector<Staff> staves;
	std::vector<Seg> segs;
	std::vector<Stem> stems;
	std::vector<Head> heads, loose; // loose: capete pline ca ale scribului, rămase fără tijă
	std::vector<Beam> beams;
	std::vector<Bar> bars;
	std::vector<Sign> signs;
	Face faces[3]; // plin, doime, întreagă
	bool engraved = false; // pagină gravată: capetele de același fel sunt același semn
	int looks = 0;         // de câte ori s-a mai uitat motorul pe pagină
	std::vector<int> owner; // obiectul redesenat care deține pixelul (indice în lista clasei din rendered), −1 = niciunul
	long inkPx = 0, residPx = 0;
	std::vector<std::pair<std::string, double>> ms;
	std::string log;
};

struct Clock {
	std::chrono::steady_clock::time_point t = std::chrono::steady_clock::now();
	double lap() { auto n = std::chrono::steady_clock::now(); double d = std::chrono::duration<double, std::milli>(n - t).count(); t = n; return d; }
};

// pătratul distanței euclidiene de la fiecare pixel la cel mai apropiat pixel cu feat ≠ 0 (Felzenszwalb–Huttenlocher, exact)
inline void edt(const Mask& feat, int W, int H, Fv& d2) {
	const double INF = 1e20;
	d2.assign((size_t)W * H, 0);
	int n = std::max(W, H);
	std::vector<double> f(n), d(n), z(n + 1);
	std::vector<int> v(n);
	auto pass = [&](int len) {
		int k = 0;
		v[0] = 0; z[0] = -INF; z[1] = INF;
		for (int q = 1; q < len; q++) {
			double s = ((f[q] + (double)q * q) - (f[v[k]] + (double)v[k] * v[k])) / (2.0 * q - 2.0 * v[k]);
			while (s <= z[k]) { k--; s = ((f[q] + (double)q * q) - (f[v[k]] + (double)v[k] * v[k])) / (2.0 * q - 2.0 * v[k]); }
			k++; v[k] = q; z[k] = s; z[k + 1] = INF;
		}
		k = 0;
		for (int q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (double)(q - v[k]) * (q - v[k]) + f[v[k]]; }
	};
	for (int x = 0; x < W; x++) {
		for (int y = 0; y < H; y++) f[y] = feat[(size_t)y * W + x] ? 0 : INF;
		pass(H);
		for (int y = 0; y < H; y++) d2[(size_t)y * W + x] = (float)std::min(d[y], 1e19);
	}
	for (int y = 0; y < H; y++) {
		float* row = &d2[(size_t)y * W];
		for (int x = 0; x < W; x++) f[x] = row[x];
		pass(W);
		for (int x = 0; x < W; x++) row[x] = (float)d[x];
	}
}

// netezire gaussiană aproximată prin trei medii glisante (σ în pixeli, derivat din w de apelant)
inline void gauss(Fv& a, int W, int H, double sigma) {
	int r = std::max(1, (int)std::lround((std::sqrt(4 * sigma * sigma + 1) - 1) / 2));
	Fv tmp((size_t)W * H);
	std::vector<double> pre(W + 1), acc(W);
	for (int it = 0; it < 3; it++) {
		for (int y = 0; y < H; y++) {
			const float* row = &a[(size_t)y * W];
			pre[0] = 0;
			for (int x = 0; x < W; x++) pre[x + 1] = pre[x] + row[x];
			float* out = &tmp[(size_t)y * W];
			for (int x = 0; x < W; x++) { int l = std::max(0, x - r), h = std::min(W - 1, x + r); out[x] = (float)((pre[h + 1] - pre[l]) / (h - l + 1)); }
		}
		std::fill(acc.begin(), acc.end(), 0.0);
		int cnt = 0;
		for (int y = 0; y <= std::min(r, H - 1); y++, cnt++) for (int x = 0; x < W; x++) acc[x] += tmp[(size_t)y * W + x];
		for (int y = 0; y < H; y++) {
			float* out = &a[(size_t)y * W];
			for (int x = 0; x < W; x++) out[x] = (float)(acc[x] / cnt);
			if (y + r + 1 < H) { for (int x = 0; x < W; x++) acc[x] += tmp[(size_t)(y + r + 1) * W + x]; cnt++; }
			if (y - r >= 0) { for (int x = 0; x < W; x++) acc[x] -= tmp[(size_t)(y - r) * W + x]; cnt--; }
		}
	}
}

// lungimea rulajului vertical (vert = true) sau orizontal care conține fiecare pixel al măștii; 0 pe fundal
inline void runs(const Mask& m, int W, int H, bool vert, U16& out) {
	out.assign((size_t)W * H, 0);
	int n1 = vert ? W : H, n2 = vert ? H : W;
	for (int a = 0; a < n1; a++) {
		int b = 0;
		while (b < n2) {
			auto at = [&](int k) { return vert ? (size_t)k * W + a : (size_t)a * W + k; };
			if (!m[at(b)]) { b++; continue; }
			int e = b;
			while (e < n2 && m[at(e)]) e++;
			uint16_t L = (uint16_t)std::min(e - b, 65535);
			for (int k = b; k < e; k++) out[at(k)] = L;
			b = e;
		}
	}
}

// componente conexe (union-find, 4 sau 8 vecini) → etichete 1..n
inline int label(const Mask& m, int W, int H, bool eight, std::vector<int>& lab) {
	lab.assign((size_t)W * H, 0);
	std::vector<int> par(1, 0);
	auto find = [&](int a) { while (par[a] != a) { par[a] = par[par[a]]; a = par[a]; } return a; };
	auto unite = [&](int a, int b) { a = find(a); b = find(b); if (a < b) par[b] = a; else if (b < a) par[a] = b; };
	for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
		size_t i = (size_t)y * W + x;
		if (!m[i]) continue;
		int best = 0;
		auto see = [&](int xx, int yy) {
			if (xx < 0 || yy < 0 || xx >= W) return;
			int L = lab[(size_t)yy * W + xx];
			if (!L) return;
			if (!best) best = L; else unite(best, L);
		};
		see(x - 1, y); see(x, y - 1);
		if (eight) { see(x - 1, y - 1); see(x + 1, y - 1); }
		if (!best) { best = (int)par.size(); par.push_back(best); }
		lab[i] = best;
	}
	std::vector<int> rem(par.size(), 0);
	int n = 0;
	for (size_t k = 1; k < par.size(); k++) { int r = find((int)k); rem[k] = (r == (int)k) ? ++n : rem[r]; }
	for (auto& L : lab) if (L) L = rem[L];
	return n;
}

// modulele motorului
void calibRuns(Page& P);
void findStaves(Page& P);
void prepareField(Page& P);
void findSegments(Page& P);
int signAt(const Page& P, Pt c, const std::vector<Seg>* known = nullptr, const std::vector<int>* lab = nullptr); // alterația al cărei ochi are centrul în c (0 = niciuna)
void findSigns(Page& P);
void findSymbols(Page& P);
void censusBeams(Page& P); // nivelurile grinzilor fiecărei perechi de tije
void lookAgain(Page& P); // a doua privire, cu capetele învățate de pe pagină
void renderSubtract(Page& P);
struct Fit { int dir = 0, flags = 0; double root = 0, tip = 0; }; // o citire a tijei și costul ei (S · w de cerneală)
struct Synth { std::vector<std::vector<Fit>> stems; };
Synth synthesize(const Page& P, const std::vector<int>& lab, const std::vector<uint8_t>& freeInk, const std::vector<int>& flagN, const std::vector<uint8_t>& beamed, int anchors);
std::string contractJSON(Page& P); // (adaugă și scoate la loc notele-ipoteză)

} // namespace e2
