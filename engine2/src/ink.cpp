/* engine2 · cerneala continuă I(x, y) ∈ [0, 1]: singura sursă de adevăr a motorului.
   Hârtia și cerneala se măsoară LOCAL (pe plăci de câteva spații, interpolate între ele): hârtia = 0, cerneala cea mai
   închisă de prin apropiere = 1; umbra, îngălbenirea, tușul decolorat nu mai mută nimic. Câmpul se eșantionează apoi la
   aceeași densitate față de portativ (GRID eșantioane pe spațiu), cu un nucleu cubic: aceeași pagină scanată la 150 ori la
   600 dpi, mărită ori micșorată, ajunge același câmp. Conturul P.ink e linia de nivel ½ a câmpului (locul marginii unei
   trăsături, oricât de neclară), folosit doar pentru ce e legat de ce; măsurătorile citesc câmpul însuși. */
#include "core.hpp"

namespace e2 {

static constexpr double GRID = 29;

// valorile a două cuantile ale fiecărei plăci: cerneala (cea mai închisă urmă de 1%) și hârtia (mediana jumătății deschise)
static Fv normalize(const std::vector<uint8_t>& g, int W, int H, double& sigma) {
	const int T = std::max(8, std::min(W, H) / 32), nx = std::max(1, W / T), ny = std::max(1, H / T);
	std::vector<float> dark((size_t)nx * ny), paper((size_t)nx * ny);
	par(ny, [&](int j) {
		for (int i = 0; i < nx; i++) {
			int h[256] = {0}, n = 0;
			const int y1 = j + 1 == ny ? H : (j + 1) * T, x1 = i + 1 == nx ? W : (i + 1) * T;
			for (int y = j * T; y < y1; y++) for (int x = i * T; x < x1; x++, n++) h[g[(size_t)y * W + x]]++;
			int a = 0, c = 0;
			while (a < 255 && (c += h[a]) * 100 < n) a++;
			c = 0;
			int b = 255;
			while (b > 0 && (c += h[b]) * 4 < n) b--;
			dark[(size_t)j * nx + i] = (float)a; paper[(size_t)j * nx + i] = (float)b;
		}
	});
	// (o placă acoperită de cerneală — un cap de notă pe un decupaj mic — nu are hârtie a ei: o insulă de cel mult trei plăci
	// închise între plăci deschise ia hârtia vecinelor; o umbră e mai lată)
	{
		const std::vector<float> p0 = paper;
		for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) {
			std::vector<float> l; float lo = 255;
			for (int b = std::max(0, j - 1); b <= std::min(ny - 1, j + 1); b++) for (int a = std::max(0, i - 1); a <= std::min(nx - 1, i + 1); a++) if (a != i || b != j) { l.push_back(p0[(size_t)b * nx + a]); lo = std::min(lo, dark[(size_t)b * nx + a]); }
			if (l.size() < 3) continue;
			std::sort(l.begin(), l.end());
			const float mid = l[l.size() / 2], half = (mid + lo) / 2;
			if (p0[(size_t)j * nx + i] < half && std::count_if(l.begin(), l.end(), [&](float v) { return v < half; }) <= 2) paper[(size_t)j * nx + i] = mid;
		}
	}
	// cerneala de referință: cea mai închisă din plăcile vecine; o zonă fără cerneală ia contrastul paginii
	std::vector<float> con((size_t)nx * ny);
	for (size_t i = 0; i < con.size(); i++) con[i] = paper[i] - dark[i];
	std::vector<float> s = con;
	std::sort(s.begin(), s.end());
	const float page = std::max(1.f, s[(size_t)(0.9 * (double)(s.size() - 1))]);
	std::vector<float> loc((size_t)nx * ny);
	for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) {
		float m = 0;
		for (int b = std::max(0, j - 1); b <= std::min(ny - 1, j + 1); b++) for (int a = std::max(0, i - 1); a <= std::min(nx - 1, i + 1); a++) m = std::max(m, con[(size_t)b * nx + a]);
		loc[(size_t)j * nx + i] = std::max(m, 0.5f * page);
	}
	Fv I((size_t)W * H);
	par(H, [&](int y) {
		const double v = std::max(0.0, std::min(ny - 1.0, (y + 0.5) / T - 0.5));
		const int j = std::min(ny - 1, (int)v), j2 = std::min(ny - 1, j + 1); const float fv = (float)(v - j);
		for (int x = 0; x < W; x++) {
			const double u = std::max(0.0, std::min(nx - 1.0, (x + 0.5) / T - 0.5));
			const int i = std::min(nx - 1, (int)u), i2 = std::min(nx - 1, i + 1); const float fu = (float)(u - i);
			auto mix = [&](const std::vector<float>& a) { return (1 - fv) * ((1 - fu) * a[(size_t)j * nx + i] + fu * a[(size_t)j * nx + i2]) + fv * ((1 - fu) * a[(size_t)j2 * nx + i] + fu * a[(size_t)j2 * nx + i2]); };
			I[(size_t)y * W + x] = (mix(paper) - (float)g[(size_t)y * W + x]) / mix(loc);
		}
	});
	// zgomotul (granulația hârtiei, senzorul): diferența mediană dintre pixeli de hârtie apropiați, măsurată pe pagina
	// însăși; ce încape în el e hârtie curată, respectiv cerneală plină, iar linia de ½ rămâne pe loc
	std::vector<size_t> h(1001, 0); size_t n = 0;
	for (int y = 0; y < H; y += 2) for (int x = 0; x + 3 < W; x += 2) { const float a = I[(size_t)y * W + x], b = I[(size_t)y * W + x + 3]; if (std::max(a, b) < 0.4f) { h[(size_t)std::min(1000.f, 1000 * std::fabs(a - b))]++; n++; } }
	size_t m = 0;
	for (size_t c = 0; m < 1000 && (c += h[m]) * 2 < n; ) m++;
	sigma = 1.05e-3 * (double)m;
	const float q = (float)std::min(0.3, 2.67 * sigma); // (σ = 1.05 · mediana |a − b|; hârtia e luată la cuantila 75%, deci media ei e la 0.67 σ)
	par(H, [&](int y) { for (int x = 0; x < W; x++) { float& v = I[(size_t)y * W + x]; v = std::max(0.f, std::min(1.f, (v - q) / (1 - 2 * q))); } });
	return I;
}

// reeșantionare separabilă cu nucleul cubic (Catmull–Rom; la micșorare, întins cât pasul: media ponderată)
static Fv resample(const Fv& a, int W, int H, int w2, int h2) {
	struct Tap { int at; std::vector<float> k; };
	auto taps = [](int n, int m) {
		std::vector<Tap> r((size_t)m);
		const double s = (double)n / m, R = std::max(1.0, s);
		for (int i = 0; i < m; i++) {
			const double c = (i + 0.5) * s - 0.5;
			Tap& t = r[(size_t)i];
			t.at = (int)std::ceil(c - 2 * R);
			double sum = 0;
			for (int j = t.at; j <= c + 2 * R; j++) {
				const double d = std::fabs(j - c) / R, q = d < 1 ? 1.5 * d * d * d - 2.5 * d * d + 1 : d < 2 ? -0.5 * d * d * d + 2.5 * d * d - 4 * d + 2 : 0;
				t.k.push_back((float)q); sum += q;
			}
			for (float& q : t.k) q /= (float)sum;
		}
		return r;
	};
	const auto tx = taps(W, w2), ty = taps(H, h2);
	Fv mid((size_t)w2 * H), out((size_t)w2 * h2);
	par(H, [&](int y) {
		const float* row = &a[(size_t)y * W];
		for (int x = 0; x < w2; x++) { const Tap& t = tx[(size_t)x]; float v = 0; for (size_t q = 0; q < t.k.size(); q++) v += t.k[q] * row[std::max(0, std::min(W - 1, t.at + (int)q))]; mid[(size_t)y * w2 + x] = v; }
	});
	par(h2, [&](int y) {
		const Tap& t = ty[(size_t)y];
		float* o = &out[(size_t)y * w2];
		for (size_t q = 0; q < t.k.size(); q++) { const float* row = &mid[(size_t)std::max(0, std::min(H - 1, t.at + (int)q)) * w2]; for (int x = 0; x < w2; x++) o[x] += t.k[q] * row[x]; }
		for (int x = 0; x < w2; x++) o[x] = std::max(0.f, std::min(1.f, o[x]));
	});
	return out;
}

// trăsătura mai subțire decât neclaritatea imaginii nu ajunge la cerneala plină: ea își are marginea la jumătatea vârfului
// EI. Creasta: pe rând ori pe coloană, un vârf care cade sub jumătatea lui de ambele părți, la cel mult o penă distanță
static void ridges(Page& P) {
	const int W = P.W, H = P.H, r = std::max(2, (int)std::lround(0.14 * P.cal.S));
	const float least = (float)std::max(0.25, 4 * P.noise); // (sub atât nu se deosebește de o pată a hârtiei)
	const Fv& I = P.I;
	// etalonul: liniile portativului sunt cerneală plină; vârful lor median spune cât pierde pe pagina asta o trăsătură subțire
	std::vector<size_t> hist(101, 0); size_t n = 0;
	for (int x = 0; x < W; x += 3) for (int y = 0; y < H;) {
		if (I[(size_t)y * W + x] < 0.5f) { y++; continue; }
		float m = 0; int e = y;
		while (e < H && I[(size_t)e * W + x] >= 0.5f) m = std::max(m, I[(size_t)e++ * W + x]);
		if (e - y <= 1.5 * P.cal.tl * P.k + 1) { hist[(size_t)std::lround(100 * m)]++; n++; }
		y = e;
	}
	size_t c = 0; int md = 0;
	while (md < 100 && (c += hist[(size_t)md]) * 2 < n) md++;
	const float full = (float)(md / 100.0);
	if (full >= 0.95f) return;
	Fv out = I;
	slices(H, [&](int y0, int y1) {
		for (int y = std::max(r, y0); y < std::min(H - r, y1); y++) for (int x = r; x < W - r; x++) {
			const size_t i = (size_t)y * W + x;
			const float v = I[i];
			if (v < 0.5f * least || v >= 0.95f) continue;
			for (const size_t st : {(size_t)1, (size_t)W}) {
				float m = v;
				for (int q = 1; q <= r; q++) m = std::max({m, I[i - q * st], I[i + q * st]});
				if (m < least || v < 0.5f * m) continue;
				bool a = false, b = false;
				for (int q = 1; q <= r; q++) { a = a || I[i - q * st] < 0.5f * m; b = b || I[i + q * st] < 0.5f * m; }
				if (a && b) out[i] = std::max(out[i], v / std::max(m, full * full)); // (tija e mai subțire decât linia: pierde de două ori)
			}
		}
	});
	P.I.swap(out);
}

// conturul: cerneală e ce trece de jumătatea vârfului local al câmpului (cel mai înalt I la cel mult ¼ S), oricât de
// ștearsă e trăsătura, atâta timp cât vârful ei se deosebește de granulația hârtiei. Până se știe S, vârful e al paginii
static void contour(Page& P) {
	const int W = P.W, H = P.H, r = (int)std::lround(0.25 * P.cal.S);
	const float least = (float)std::max(0.25, 4 * P.noise);
	Fv top(P.I.size(), 1.f);
	if (r > 0) {
		Fv mid(P.I.size());
		par(H, [&](int y) { const size_t o = (size_t)y * W; for (int x = 0; x < W; x++) { float m = 0; for (int q = std::max(0, x - r); q <= std::min(W - 1, x + r); q++) m = std::max(m, P.I[o + q]); mid[o + x] = m; } });
		par(H, [&](int y) {
			float* t = &top[(size_t)y * W];
			std::fill(t, t + W, 0.f);
			for (int q = std::max(0, y - r); q <= std::min(H - 1, y + r); q++) { const float* m = &mid[(size_t)q * W]; for (int x = 0; x < W; x++) t[x] = std::max(t[x], m[x]); }
		});
	}
	P.edge.resize(P.I.size()); P.ink.resize(P.I.size());
	for (size_t i = 0; i < P.I.size(); i++) { P.edge[i] = top[i] >= least ? 0.5f * top[i] : least; P.ink[i] = P.I[i] >= P.edge[i]; }
}

void inkField(Page& P, const std::vector<uint8_t>& g, int W, int H) {
	P.srcW = P.W = W; P.srcH = P.H = H;
	P.src = normalize(g, W, H, P.noise);
	P.I = P.src;
	contour(P);
	calibRuns(P);
	if (P.cal.S < 3) return; // (nicio pagină de portative)
	const double k = GRID / P.cal.S;
	const int w2 = std::max(8, (int)std::lround(W * k)), h2 = std::max(8, (int)std::lround(H * k));
	if (std::fabs(k - 1) >= 0.01) { // (altfel e deja la densitatea de lucru)
		P.I = resample(P.src, W, H, w2, h2);
		P.W = w2; P.H = h2; P.k = (double)w2 / W;
		P.cal.S *= P.k;
	}
	ridges(P);
	contour(P);
	calibRuns(P);
}

} // namespace e2
