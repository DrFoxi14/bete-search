#include "core.hpp"
#include <algorithm>
#include <cmath>

// DESENUL PAUZEI, din drumul peniței: pauza e o singură trăsătură, trasă de sus în jos. Câte golfuri de hârtie lasă ea la
// stânga și la dreapta (întoarcerile peniței) și dacă se termină într-o singură coadă spun ce semn e, oricât de strâmb,
// de lat ori de înclinat l-ar scrie mâna: pătrimea se întoarce de cel puțin trei ori, optimea are un cârlig și o coadă,
// șaisprezecimea două cârlige și o coadă. Diezul, becarul, bemolul au jos două trăsături ori o buclă, nu o coadă.

namespace e2 {

namespace {

// golfurile unei siluete: vârfurile ei mai adânci cu cel puțin d decât malurile de ambele părți
int bays(const std::vector<double>& a, double d, int* first = nullptr) {
	int n = 0, at = 0;
	double lo = a[0], hi = a[0];
	bool up = false; // (urcăm de la un mal destul de jos)
	for (size_t i = 0; i < a.size(); i++) {
		const double z = a[i];
		if (up) { if (z > hi) { hi = z; at = (int)i; } if (hi - z >= d) { if (!n++ && first) *first = at; up = false; lo = z; } }
		else { lo = std::min(lo, z); if (z - lo >= d) { up = true; hi = z; at = (int)i; } }
	}
	return n;
}

} // namespace

RestForm restForm(const Page& P, const std::vector<int>& px) {
	RestForm f;
	const double S = P.cal.S; const int W = P.W;
	if (px.empty()) return f;
	double u0 = 1e18, u1 = -1e18, v0 = 1e18, v1 = -1e18;
	std::vector<Pt> z;
	z.reserve(px.size());
	for (int i : px) {
		const Pt p{(double)(i % W), (double)(i / W)};
		z.push_back({dot(p, P.d0), dot(p, P.n0)});
		u0 = std::min(u0, z.back().x); u1 = std::max(u1, z.back().x); v0 = std::min(v0, z.back().y); v1 = std::max(v1, z.back().y);
	}
	const int nu = (int)std::lround(u1 - u0) + 1, nv = (int)std::lround(v1 - v0) + 1;
	f.h = nv / S; f.w = nu / S; f.fill = (double)px.size() / ((double)nu * nv);
	std::vector<std::vector<int>> row((size_t)nv);
	std::vector<double> top((size_t)nu, 1e9);
	for (const Pt& p : z) {
		const int u = (int)std::lround(p.x - u0), v = (int)std::lround(p.y - v0);
		row[(size_t)v].push_back(u);
		top[(size_t)u] = std::min(top[(size_t)u], (double)v);
	}
	for (size_t i = 0; i < top.size(); i++) if (top[i] > 1e8) top[i] = i ? top[i - 1] : nv;
	std::vector<double> l((size_t)nv, 1e9), r((size_t)nv, 1e9);
	int rows = 0, two = 0, low = 0, fork = 0;
	for (int v = 0; v < nv; v++) {
		std::vector<int>& a = row[(size_t)v];
		if (a.empty()) continue;
		std::sort(a.begin(), a.end());
		l[(size_t)v] = a.front(); r[(size_t)v] = -a.back();
		bool split = false;
		for (size_t i = 1; i < a.size(); i++) split = split || a[i] - a[i - 1] > 1 + 0.08 * S;
		rows++; two += split;
		if (v > 0.55 * (nv - 1)) { low++; fork += split; }
	}
	// (rândurile tăiate de o linie a portativului: silueta trece drept peste ele)
	for (std::vector<double>* a : {&l, &r}) for (size_t i = 0; i < a->size(); i++) if ((*a)[i] > 1e8) {
		size_t j = i;
		while ((*a)[j] > 1e8) j++;
		for (size_t k = i; k < j; k++) (*a)[k] = (*a)[i - 1] + ((*a)[j] - (*a)[i - 1]) * (double)(k - i + 1) / (double)(j - i + 1);
	}
	int la = 0, ra = 0;
	f.left = bays(l, 0.18 * S, &la); f.right = bays(r, 0.18 * S, &ra);
	const int fl = bays(l, 0.07 * S), fr = bays(r, 0.07 * S), all = f.left + f.right;
	const bool tail = fork <= 0.03 * low;
	// (blocul: plin, culcat; doimea stă pe linia din mijloc cu marginea de jos, întreaga atârnă de linia a doua cu cea de sus)
	if (f.h <= 1.05 && f.w >= 1.1 && f.w <= 2.8 && f.w >= 1.3 * f.h && f.fill >= 0.5) {
		const Pt c = P.d0 * (0.5 * (u0 + u1)) + P.n0 * (0.5 * (v0 + v1)), a = c - P.n0 * (0.5 * (v1 - v0)), b = c + P.n0 * (0.5 * (v1 - v0));
		const Staff* st = nullptr; double best = 1e18;
		for (const Staff& q : P.staves) { const double d = std::fabs(c.y - 0.5 * (q.yAt(0, c.x) + q.yAt(4, c.x))); if (d < best) { best = d; st = &q; } }
		const auto at = [&](Pt z) { const double y0 = st->yAt(0, z.x), y4 = st->yAt(4, z.x); return 4 * (z.y - y0) / (y4 - y0); };
		if (!st) return f;
		const double t = at(a), d = at(b), sit = std::max(0.0, 2 - d), hang = std::max(0.0, t - 1);
		if (t >= 1 && sit + 0.2 <= hang && d - 2 <= 0.35 * (d - t)) f.cls = 'h';
		else if (d <= 2 && hang + 0.2 <= sit && 1 - t <= 0.35 * (d - t)) f.cls = 'w';
		return f;
	}
	if (f.h < std::max(1.05, 0.95 * f.w) || f.w < 0.6) return f;
	if (all >= 3 && f.left && f.h >= 1.7 && f.h <= 3.6 && f.w <= 2.3 && two <= 0.4 * rows) f.cls = 'q';
	// (întoarcere la dreapta, apoi la stânga, fără a treia: poate fi o pătrime scrisă în grabă)
	else if (f.left == 1 && f.right == 1 && ra < la && f.h >= 1.7 && f.h <= 3.6 && f.w <= 2.3 && two <= 0.15 * rows) f.weak = true;
	else if (tail && f.h <= 2.8 && f.w <= 1.6) {
		if (f.left == 2 && !f.right && f.h <= 2.2) f.cls = 's';
		else if (((f.left == 1 && !f.right) || (!all && bays(top, 0.18 * S))) && fl <= 1 && fr <= 1) f.cls = 'e';
	}
	return f;
}

} // namespace e2
