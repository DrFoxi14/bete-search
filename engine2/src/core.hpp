/* engine2 · nucleul: tipuri, transformata de distanță euclidiană exactă, netezire, rulaje, etichetare.
   C++17, numai biblioteca standard. Nicio scheletizare: motorul lucrează pe cerneala reală (pixeli, distanțe, momente).
   Toate mărimile sunt relative la S (spațierea portativului) și la parametrii scribului măsurați pe pagină. */
#pragma once
#include <array>
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstring>
#include <cstdint>
#include <cstdio>
#include <set>
#include <string>
#include <thread>
#include <utility>
#include <vector>

namespace e2 {

using Mask = std::vector<uint8_t>;
using Fv = std::vector<float>;
using U16 = std::vector<uint16_t>;
constexpr double PI = 3.14159265358979323846;

// f(0) … f(n − 1) pe toate firele procesorului (fiecare i scrie doar ce e al lui: rezultatul nu depinde de ordine)
template <class F> void par(int n, F f) {
	const int T = std::max(1, std::min({n, 8, (int)std::thread::hardware_concurrency()}));
	std::vector<std::thread> t;
	for (int k = 1; k < T; k++) t.emplace_back([=, &f] { for (int i = (int)((long)n * k / T); i < (int)((long)n * (k + 1) / T); i++) f(i); });
	for (int i = 0; i < (int)((long)n / T); i++) f(i);
	for (auto& x : t) x.join();
}

// [0, n) împărțit în felii, fiecare pe firul ei (tampoanele de lucru sunt ale feliei)
template <class F> void slices(int n, F f) { const int T = std::min(n, 16); par(T, [&](int k) { f((int)((long)n * k / T), (int)((long)n * (k + 1) / T)); }); }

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

struct Calib { double S = 0, tl = 0, w = 0, staffAng = 0, stemAng = 0, stemTol = 0, headR = 0; int nHeadStems = 0; };
struct Seg { Pt a, b; double w = 0, len = 0, ang = 0, rms = 0; int used = 0; }; // a = capătul de sus (spre −n0)
struct Head { Pt c; bool hollow = false, dash = false, weak = false, stack = false, sure = false; double a = 0, b = 0, ang = 0, peak = 0, ring = 0, area = 0; int stem = -1, face = 0; }; // face: 1 + felul formei învățate cu care s-a recitit
struct Stem { Seg s; std::vector<int> heads; int dir = 0, seg = -1; Pt tip, root; int as = -1; }; // dir +1: capetele jos (tija în sus); as: altă notă pe aceeași tijă
struct Beam { Pt a, b; double t = 0; int s1 = -1, s2 = -1, level = 0; std::vector<Pt> pts; }; // pts: axa reală a benzii
struct Bar { Seg s; double att = 0; bool thick = false; };
struct Face { std::vector<int8_t> v; int RX = 0, RY = 0, nInk = 0, nHole = 0, n = 0, pool = 0; double hw = 0, cx = 0, err = 1; bool ok = false; Head like; std::vector<Pt> ink, hole; std::vector<float> m, inkM, holeM; }; // forma medie a unui fel de cap, m = cerneala medie pe celulă (−1 nu se știe); v: 1 cerneală, 2 golul, 0 în afară, −1 margine
struct Sign { Pt c; int kind = 0, head = -1; }; // alterația dinaintea unui cap: +1 diez, −1 bemol, 2 becar

enum { C_NONE, C_HEAD, C_FLAG, C_DOT, C_REST, C_SIGN, C_ARC, C_OTHER, C_N }; // clasa cernelii rămase, după citirea contractului
enum { R_ROW = 1, R_STEM = 2, R_HEAD = 3, R_BEAM = 4, R_BAR = 5 }; // clasa pixelului redesenat

// tiparul de comparat al unui semn: X × T celule, cerneala medie a fiecăreia 0 … 255, cu cele 9 așezări la ± o celulă și câmpul
// de distanță al fiecăreia, trunchiat la τ = 3 celule (≈ grosimea a două penițe); cerneala parțială e o distanță parțială
template <int X, int T> struct Raster {
	static constexpr double TAU = 3;
	using Cells = std::array<uint8_t, (size_t)(X * T)>;
	Cells on{};
	std::array<Cells, 9> mv{}, near{};
	void finish() {
		for (int k = 0; k < 9; k++) {
			Cells &m = mv[(size_t)k], &o = near[(size_t)k];
			const int st = k / 3 - 1, sx = k % 3 - 1, R = (int)TAU;
			m.fill(0); o.fill(255);
			for (int t = std::max(0, st); t < std::min(T, T + st); t++) for (int x = std::max(0, sx); x < std::min(X, X + sx); x++) m[(size_t)(t * X + x)] = on[(size_t)((t - st) * X + x - sx)];
			for (int t = 0; t < T; t++) for (int x = 0; x < X; x++) if (const int v = m[(size_t)(t * X + x)]) for (int dt = -R; dt <= R; dt++) for (int dx = -R; dx <= R; dx++) {
				if (t + dt < 0 || x + dx < 0 || t + dt >= T || x + dx >= X) continue;
				uint8_t& z = o[(size_t)((t + dt) * X + x + dx)];
				z = (uint8_t)std::min((int)z, 255 - (int)(v * std::max(0.0, 1 - std::sqrt(dt * dt + dx * dx) / TAU)));
			}
		}
	}
	// energia Chamfer în ambele sensuri, în celule, la cea mai bună așezare: cerneala neexplicată + cerneala inventată
	double gap(const Raster& R) const {
		uint32_t best = UINT32_MAX;
		const uint8_t *i = on.data(), *f = near[4].data();
		for (size_t k = 0; k < 9; k++) {
			const uint8_t *r = R.mv[k].data(), *g = R.near[k].data();
			uint32_t e = 0;
			for (int c = 0; c < X * T; c++) e += (uint32_t)i[c] * g[c] + (uint32_t)r[c] * f[c];
			best = std::min(best, e);
		}
		return best / (255.0 * 255.0);
	}
};

// desenul unui semn pe cutia lui normată, cu mărimea lui în S
constexpr int GX = 16, GT = 24;
using Cell = Raster<GX, GT>;
struct Ideal { char cls; Cell r; double sum = 0, w = 0, h = 0, far = 9; }; // far: cât de departe de el mai e același semn (pentru exemplarele scribului)
// cât diferă două desene: cerneala neexplicată a amândurora și forma cutiei
inline double unlike(const Cell& c, double sum, double flat, const Ideal& I) { return c.gap(I.r) / (sum + I.sum) + 0.25 * std::max(0.0, std::fabs(std::log(flat / (I.w / I.h))) - 0.2); }
// un exemplar al scribului: felul (# b n alterații, - cerneală care nu e semn, F A G chei, q e s t pauze, H O capete plin / gol, f g h steaguri 1 / 2 / 3, p punct), pe celule de S / 12
constexpr int MARK = 12;
struct Mark { char k = 0; int w = 0, h = 0; Mask on; };
struct Found { Mark m; int head = -1, stem = -1, staff = -1; double u = 0, e = 0; }; // un exemplar cules de pe pagină, cu nota ori locul lui; '?' = necitit

struct Offer { Stem st; Head hd; double e = 0, none = 0; std::vector<Beam> tie; double lack = 0; }; // nota propusă de cerneala rămasă: energia ei și a lipsei ei, grinzile spre vecine (−1 = ea)
// (doubt: cerneala cheii necitite)
struct Preamble { std::string clef; int key = 99; std::vector<std::pair<double, std::string>> times, turns; std::vector<std::vector<int>> ink; std::vector<int> mark, signs, doubt; std::vector<double> trios; std::vector<std::pair<double, int>> keys; }; // cheia, armura (99 = necitită), metrii (u, scrierea), cheile noi de pe rând (u, cheia; „” = necitită); cerneala lor (mark: a cheii, signs: a armurii); trios: locul fiecărui „3” scris lângă note; keys: armurile noi de pe rând (99 = necitită)
// (alt: cealaltă treaptă posibilă a capului; may: cât de departe e semnul necitit de diez, bemol, becar; more: treptele unde poate sta un cap necitit al acordului)
struct Tone { Pt c; int kind = 0, skip = 0; bool near = false, odd = false; std::vector<Pt> also; double alt = 99; std::array<double, 3> may{{9, 9, 9}}; std::vector<double> more; }; // un cap, pentru înălțime: centrul petei lui, alterația (1, −1, 2; 99 = cerneală necitită în locul ei), skip: 1 = aceeași pată ca alt cap al tijei, 2 = e chiar semnul din fața capului; near: între două trepte; also: alte capete ale aceleiași tije, găsite în pata lui; odd: împărțirea petei nu e sigură
struct Page {
	std::vector<Preamble> pre;
	std::vector<Tone> tone;
	int W = 0, H = 0, srcW = 0, srcH = 0;
	double k = 1; // eșantioane ale câmpului pe un pixel al imaginii primite
	double noise = 0; // σ a granulației hârtiei, din contrastul cernelii
	Fv edge;      // marginea cernelii în fiecare punct: jumătate din vârful local al lui I, deasupra granulației paginii
	Fv I, src;    // cerneala continuă, la densitatea de lucru; aceeași, pe pixelii imaginii primite
	Mask ink, inkNL, pure, closed, rendered, read, says; // read: clasa cernelii rămase (C_*); says: clasa pe care i-o dă alfabetul scribului
	std::vector<Offer> offers, rivals, parked; // rivals: altă notă pe o tijă citită (st.as), e / none = energia ei / a celei citite; parked: notele scoase ca întoarse; revin dacă nimic mai bun nu se propune în locul lor
	std::vector<double> turned; // pe tijă fără grindă: cu cât costă mai puțin nota întoarsă (capul la celălalt capăt) decât cea citită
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
	bool engraved = false; // pagina gravată: capetele de același fel sunt același semn, tijele sunt trase la riglă
	int looks = 0;         // de câte ori s-a mai uitat motorul pe pagină
	std::vector<int> owner; // obiectul redesenat care deține pixelul (indice în lista clasei din rendered), −1 = niciunul
	double inkPx = 0, residPx = 0; // masa cernelii (ΣI) și partea ei pe care niciun obiect redesenat n-o acoperă
	std::vector<std::pair<std::string, double>> ms;
	std::string log;
	std::vector<Mark> hand; std::vector<Ideal> own; // profilul scribului primit și desenele din el
	double onto = 0.12, past = 0.28; // cât trece capul scribului de ultima linie suplimentară când stă pe ea (cel mult) și când stă dincolo (cel puțin)
	std::vector<std::array<double, 2>> climbs; // pe cap: cât trece de ultima linie (99 = nu e la o linie suplimentară ori liniile sunt neregulate)
	double shift = 0; // cu cât își așază scribul capetele mai jos decât treapta lor, în S
	std::vector<Found> found; // exemplarele de pe pagina aceasta
	// cerneala într-un punct oarecare (interpolare biliniară)
	double at(Pt q) const {
		const double x = std::floor(q.x), y = std::floor(q.y);
		if (!(x >= 0 && y >= 0 && x < W - 1 && y < H - 1)) return 0;
		const size_t i = (size_t)y * W + (size_t)x;
		const double fx = q.x - x, fy = q.y - y;
		return (1 - fy) * ((1 - fx) * I[i] + fx * I[i + 1]) + fy * ((1 - fx) * I[i + W] + fx * I[i + W + 1]);
	}
	// e cerneală acolo: peste marginea locală, nu peste o valoare a paginii întregi
	bool on(Pt q) const {
		const int x = (int)std::lround(q.x), y = (int)std::lround(q.y);
		return x >= 0 && y >= 0 && x < W && y < H && at(q) >= edge[(size_t)y * W + x];
	}
	// înapoi pe imaginea primită
	Pt out(Pt p) const { return {(p.x + 0.5) / k - 0.5, (p.y + 0.5) / k - 0.5}; }
};

struct Clock {
	std::chrono::steady_clock::time_point t = std::chrono::steady_clock::now();
	double lap() { auto n = std::chrono::steady_clock::now(); double d = std::chrono::duration<double, std::milli>(n - t).count(); t = n; return d; }
};

// pătratul distanței euclidiene de la fiecare pixel la cel mai apropiat pixel cu feat ≠ 0 (Felzenszwalb–Huttenlocher, exact)
inline void edt(const Mask& feat, int W, int H, Fv& d2) {
	const double INF = 1e20;
	d2.assign((size_t)W * H, 0);
	const int n = std::max(W, H);
	struct Work {
		std::vector<double> f, d, z; std::vector<int> v;
		explicit Work(int n) : f((size_t)n), d((size_t)n), z((size_t)n + 1), v((size_t)n) {}
		void pass(int len) {
			const double INF = 1e20;
			int k = 0;
			v[0] = 0; z[0] = -INF; z[1] = INF;
			for (int q = 1; q < len; q++) {
				double s = ((f[q] + (double)q * q) - (f[v[k]] + (double)v[k] * v[k])) / (2.0 * q - 2.0 * v[k]);
				while (s <= z[k]) { k--; s = ((f[q] + (double)q * q) - (f[v[k]] + (double)v[k] * v[k])) / (2.0 * q - 2.0 * v[k]); }
				k++; v[k] = q; z[k] = s; z[k + 1] = INF;
			}
			k = 0;
			for (int q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (double)(q - v[k]) * (q - v[k]) + f[v[k]]; }
		}
	};
	slices(W, [&](int x0, int x1) {
		Work k(n);
		for (int x = x0; x < x1; x++) {
			for (int y = 0; y < H; y++) k.f[y] = feat[(size_t)y * W + x] ? 0 : INF;
			k.pass(H);
			for (int y = 0; y < H; y++) d2[(size_t)y * W + x] = (float)std::min(k.d[y], 1e19);
		}
	});
	slices(H, [&](int y0, int y1) {
		Work k(n);
		for (int y = y0; y < y1; y++) {
			float* row = &d2[(size_t)y * W];
			for (int x = 0; x < W; x++) k.f[x] = row[x];
			k.pass(W);
			for (int x = 0; x < W; x++) row[x] = (float)k.d[x];
		}
	});
}

// netezire gaussiană aproximată prin trei medii glisante (σ în pixeli, derivat din w de apelant)
inline void gauss(Fv& a, int W, int H, double sigma) {
	int r = std::max(1, (int)std::lround((std::sqrt(4 * sigma * sigma + 1) - 1) / 2));
	Fv tmp((size_t)W * H);
	for (int it = 0; it < 3; it++) {
		slices(H, [&](int y0, int y1) {
			std::vector<double> pre((size_t)W + 1);
			for (int y = y0; y < y1; y++) {
				const float* row = &a[(size_t)y * W];
				pre[0] = 0;
				for (int x = 0; x < W; x++) pre[x + 1] = pre[x] + row[x];
				float* out = &tmp[(size_t)y * W];
				for (int x = 0; x < W; x++) { int l = std::max(0, x - r), h = std::min(W - 1, x + r); out[x] = (float)((pre[h + 1] - pre[l]) / (h - l + 1)); }
			}
		});
		slices(W, [&](int x0, int x1) {
			std::vector<double> acc((size_t)(x1 - x0), 0.0);
			int cnt = 0;
			for (int y = 0; y <= std::min(r, H - 1); y++, cnt++) for (int x = x0; x < x1; x++) acc[x - x0] += tmp[(size_t)y * W + x];
			for (int y = 0; y < H; y++) {
				float* out = &a[(size_t)y * W];
				for (int x = x0; x < x1; x++) out[x] = (float)(acc[x - x0] / cnt);
				if (y + r + 1 < H) { for (int x = x0; x < x1; x++) acc[x - x0] += tmp[(size_t)(y + r + 1) * W + x]; cnt++; }
				if (y - r >= 0) { for (int x = x0; x < x1; x++) acc[x - x0] -= tmp[(size_t)(y - r) * W + x]; cnt--; }
			}
		});
	}
}

// lungimea rulajului vertical (vert = true) sau orizontal care conține fiecare pixel al măștii; 0 pe fundal
inline void runs(const Mask& m, int W, int H, bool vert, U16& out) {
	out.assign((size_t)W * H, 0);
	int n1 = vert ? W : H, n2 = vert ? H : W;
	slices(n1, [&](int a0, int a1) { for (int a = a0; a < a1; a++) {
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
	} });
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
void inkField(Page& P, const std::vector<uint8_t>& gray, int W, int H);
void calibRuns(Page& P);
void findStaves(Page& P);
void prepareField(Page& P);
void findSegments(Page& P);
int signAt(const Page& P, Pt c, const std::vector<Seg>* known = nullptr, const std::vector<int>* lab = nullptr, Pt* eye = nullptr, const std::vector<std::pair<int, int>>* tall = nullptr); // alterația al cărei ochi are centrul în c (0 = niciuna)
void findSigns(Page& P);
double chordLeft(const Page& P, int h);
void findSymbols(Page& P);
void findBars(Page& P); // barele printre fâșiile libere (se adaugă la cele știute)
void censusBeams(Page& P); // nivelurile grinzilor fiecărei perechi de tije
bool isEngraved(Page& P); // capetele de același fel sunt identice pe toată pagina?
void lookAgain(Page& P); // pagina gravată: a doua privire, cu capetele învățate de pe ea
std::vector<Beam> beamsBetween(const Page& P, int ia, int ib);
bool dropLoose(Page& P); // „capul” despărțit prin hârtie de acordul lui
void oneKind(Page& P); // capetele unei tije au toate aceeași durată
bool dropPassing(Page& P); // arcul care trece pe lângă vârful tijelor nu e grinda lor
bool tieTips(Page& P); // grinda rămasă necitită între vârfurile a două tije vecine
void renderSubtract(Page& P);
struct Fit { int dir = 0, flags = 0; double root = 0, tip = 0; }; // o citire a tijei și costul ei (S · w de cerneală)
struct Gap { int a = -1, b = -1; double e[5][5]; }; // energia cernelii dintre două tije vecine, cu i niveluri de grindă la stânga și j la dreapta
struct Synth { std::vector<std::vector<Fit>> stems; std::vector<double> none; };
Synth score(const Page& P, const std::vector<int>& lab, const std::vector<uint8_t>& freeInk, const std::vector<int>& flagN, const std::vector<uint8_t>& beamed, int anchors, const std::vector<std::vector<int>>& own);
std::vector<Gap> beamsBetween(const Page& P, const std::vector<int>& lab, const std::vector<uint8_t>& freeInk, const std::vector<Stem>& stems, const std::vector<std::pair<int, int>>& pairs);
void censusBeams(Page& P);
int closeLoop(Page& P, int pass); // semnele propuse de cerneala neexplicată; întoarce câte au intrat
void readTones(Page& P, const Mask& busy, const Mask& bow, const std::vector<int>& headSt); // treapta și alterația fiecărui cap
int voltaDigit(const Page& P, int k, const std::vector<int>& px, double* e);
char digitShape(const Page& P, int k, const std::vector<int>& px, double* e);
// (marks.cpp) tupletul: p note în timpul a q; u0, u1: locul lui de-a lungul portativului (în puncte), stems: tijele de sub el;
// comps: cerneala cifrei și a acoladei
struct Tuplet { int staff = -1, p = 3, q = 2; double u = 0, u0 = 0, u1 = -1; std::vector<int> stems, comps; };
// bara cu semnele ei: punctele de repetiție din stânga ori din dreapta ei; volta: paranteza de deasupra portativului, cu numărul ei
struct BarSign { bool left = false, right = false; };
struct Volta { int staff = -1, n = 0; double u0 = 0, u1 = 0; bool shut = false; };
// arcul: capetele lui pe portativ (u în cadrul paginii, p = poziția pe rânduri), încotro se boltește; tie: leagă două capete de pe
// aceeași treaptă ori pornește de la un cap și iese din rând (hotărârea, cu timpul notelor, e a modelului de partitură)
struct Arc { int staff = -1; double u0 = 0, p0 = 0, u1 = 0, p1 = 0; bool up = false, tie = false; std::vector<int> comps; };
std::vector<Arc> readArcs(const Page& P, const std::vector<int>& lab, int nc);
std::vector<BarSign> readBars(const Page& P, const std::vector<int>& lab, int nc, const std::vector<std::vector<int>>& barSt, std::vector<Volta>& voltas, std::vector<int>& used);
std::vector<Tuplet> readTuplets(const Page& P, const std::vector<int>& lab, int nc, const std::vector<int>& stemSt, const std::vector<int>& group);
// (tips.cpp) o pată mică: cerneala ei, câtă e a unui cap redesenat ori a unui rând, cât e lipită de alt semn, cât de plin e în jur
struct Spot { Mom m; int x0 = 1 << 30, x1 = -1, y0 = 1 << 30, y1 = -1, att = 0; double head = 0, row = 0, dc = 0, near = 0; std::vector<int> px; };
std::vector<Spot> spots(const Page& P);
// (tips.cpp) cerneala din dreapta vârfului liber al unei tije: pixelii, întinderea de-a lungul tijei (a0…a1) și în lături (d1), cârligele
struct Tip { std::vector<int> px; std::vector<std::vector<int>> hooks; double len = 0, a0 = 1e9, a1 = -1e9, d1 = 0, dc = 0, head = 0, stub = 0; int mine = -1; bool flag = false, sure = false, like = false; }; // like: poate fi un steag, dacă tija are și capul la celălalt capăt
Tip tipInk(const Page& P, const Stem& s, int t);
// (tips.cpp) scara de linii suplimentare dinaintea rădăcinii: câte linii, unde e ultima (în S de la portativ) și cerneala capului de pe ea
struct Ladder { int n = 0; double last = 0; Mom m; bool ok = false; };
Ladder ladder(const Page& P, const Stem& s, int t);
bool isRung(const Page& P, const Head& h);
bool climbDown(Page& P); // (loop.cpp)
bool oneEach(Page& P);
bool dropSigns(Page& P);
double ledgerLack(const Page& P, double hp, Pt c);
// (rests.cpp) desenul unei pauze: golfurile siluetei la stânga și la dreapta, înălțimea și lățimea în S; cls: 'q' pătrime, 'e' optime, 's' șaisprezecime, 'h' doime, 'w' întreagă, 0 = neclar; weak: pătrime cu un golf lipsă
struct RestForm { char cls = 0; bool weak = false, sure = false; int left = 0, right = 0; double h = 0, w = 0, fill = 0; };
RestForm restForm(const Page& P, const std::vector<int>& px);
Mark markOf(const Page& P, const std::vector<int>& px, char k);
std::string writeMark(const Mark& m);
std::vector<Mark> readMarks(const std::string& s);
Cell cellOf(const Mask& m, int w, int h, double& sum);
void adopt(Page& P, std::vector<Mark> all);
struct Knot { char cls = 0; bool closed = false, full = false; int count[2] = {0, 0}; double shift = 0, even = 0, turn = 0, y = 0, gap = 0, hole = 0, arm[4] = {0, 0, 0, 0}, side[2] = {0, 0}, rows = 0, cols = 0; }; // bucla unui semn și brațele ei, în S: sus-stânga, sus-dreapta, jos-stânga, jos-dreapta; cât trec barele de ea; pe câte rânduri și coloane se văd cel puțin două trăsături
Knot knot(const Page& P, const std::vector<int>& px, double S);
struct Ask { double runs[2] = {0, 0}, thick[2] = {0, 0}, paper = 0, light = 0, dot = 0, wide = 0, tall = 0, dx = 0, dy = 0; }; // cerneala din jurul unei note: trăsăturile de la vârful tijei (dreapta, stânga; în grosimi de peniță), hârtia din cap, pata de la dreapta lui (S)
Ask askInk(const Page& P, int stem);
struct Climb { int n = 0; double t = 0, last = 0, tilt = 0, far = 0, wide = 0, in = 0, out = 0, raw = 0, deep = 0, most = 0, least = 9; bool up = false; }; // liniile suplimentare de la portativ până la cap: câte, cât trece capul de ultima (S)
Climb climb(const Page& P, const Staff& st, Pt c, int stem, const Mask& body);
double rung(const Page& P, const Climb& q, bool hollow, bool dash, bool* sure); // spațiile dintre portativ și cap, din liniile numărate: întreg = pe linie, jumătate = dincolo de ultima
char restShape(const Page& P, int k, const std::vector<int>& px, double* e = nullptr); // desenul unei pauze
void readPreambles(Page& P); // cheile, armurile, cifrele metrului
void discard(Page& P, const Mask& out, Mask drop);
std::string contractJSON(Page& P); // (adaugă și scoate la loc notele-ipoteză)

// scriitorul de JSON
struct J {
	std::string s;
	J& raw(const char* t) { s += t; return *this; }
	J& num(double v) { char b[40]; std::snprintf(b, sizeof b, "%.9g", v); s += b; return *this; }
	J& i(long v) { s += std::to_string(v); return *this; }
	J& key(const char* k) { s += '"'; s += k; s += "\":"; return *this; }
	J& ints(const std::vector<int>& a) { s += '['; for (size_t k = 0; k < a.size(); k++) { if (k) s += ','; s += std::to_string(a[k]); } s += ']'; return *this; }
};

} // namespace e2
