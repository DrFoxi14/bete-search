/* engine2 · întrebările locale: ce spune cerneala, la locul ei, despre durata fiecărei note — câte trăsături pleacă din tijă de
   o parte și de alta a vârfului, cât sunt de groase la un loc, câtă hârtie e în cap, ce pată stă la dreapta lui. Nu decid
   nimic și nu știu nimic de metru: cântăresc variantele pe care le vede omul. */
#include "core.hpp"

namespace e2 {

Ask askInk(const Page& P, int s) {
	Ask q;
	const Stem& st = P.stems[(size_t)s];
	const double S = P.cal.S, w = P.cal.w;
	const Pt ax = (st.root - st.tip) * (1 / std::max(1.0, norm(st.root - st.tip)));
	const double len = norm(st.root - st.tip);
	const auto in = [&](Pt z) { const int x = (int)std::lround(z.x), y = (int)std::lround(z.y); return x >= 0 && y >= 0 && x < P.W && y < P.H ? (long)y * P.W + x : -1L; };
	// trăsăturile de lângă vârf, pe coloane paralele cu tija
	for (int side : {0, 1}) {
		std::vector<double> runs, thick;
		for (double d : {0.3, 0.4, 0.5, 0.6, 0.7}) {
			const Pt o = st.tip + P.d0 * ((side ? -d : d) * S);
			int n = 0; double sum = 0, run = 0;
			for (double t = -0.5 * S; t <= std::min(len - 0.6 * S, 2.6 * S); t++) {
				const long i = in(o + ax * t);
				const bool on = i >= 0 && P.inkNL[(size_t)i] && P.rendered[(size_t)i] != R_BAR && (P.rendered[(size_t)i] != R_STEM || P.owner[(size_t)i] == s) && P.rendered[(size_t)i] != R_HEAD;
				if (on) run++;
				if (!on || t + 1 > std::min(len - 0.6 * S, 2.6 * S)) { if (run >= 0.5 * w) { n++; sum += run; } run = 0; }
			}
			runs.push_back(n); thick.push_back(sum / w);
		}
		std::sort(runs.begin(), runs.end()); std::sort(thick.begin(), thick.end());
		q.runs[side] = runs[2]; q.thick[side] = thick[2];
	}
	for (int h : st.heads) {
		const Head& hd = P.heads[(size_t)h];
		const double ca = std::cos(hd.ang), sa = std::sin(hd.ang), a = 0.6 * (hd.a + hd.ring), b = 0.6 * (hd.b + hd.ring);
		int all = 0, off = 0; double least = 9, most = 0;
		for (int y = (int)(hd.c.y - a); y <= (int)(hd.c.y + a); y++) for (int x = (int)(hd.c.x - a); x <= (int)(hd.c.x + a); x++) {
			const double dx = x - hd.c.x, dy = y - hd.c.y; if (std::hypot((dx * ca + dy * sa) / a, (dy * ca - dx * sa) / b) > 1) continue;
			const long i = in({(double)x, (double)y}); if (i < 0) continue;
			all++; off += !P.ink[(size_t)i]; least = std::min(least, (double)P.I[(size_t)i]); most = std::max(most, (double)P.I[(size_t)i]);
		}
		if (all) { q.paper = std::max(q.paper, (double)off / all); q.light = std::max(q.light, 1 - least / std::max(1e-9, most)); }
		// pata de la dreapta capului: întreagă, mică, desprinsă de el
		const double ra = hd.a + (hd.hollow ? hd.ring : 0);
		std::vector<long> seen;
		const auto free = [&](long i) { return i >= 0 && P.inkNL[(size_t)i] && (!P.rendered[(size_t)i] || P.rendered[(size_t)i] == R_ROW); };
		for (double dx = ra + 0.15 * S; dx <= ra + 1.4 * S; dx += 1) for (double dy = -0.9 * S; dy <= 0.7 * S; dy += 1) {
			const long i = in(hd.c + P.d0 * dx + P.n0 * dy);
			if (!free(i) || std::find(seen.begin(), seen.end(), i) != seen.end()) continue;
			std::vector<long> l{i}; seen.push_back(i); long x0 = i % P.W, x1 = x0, y0 = i / P.W, y1 = y0;
			for (size_t k = 0; k < l.size() && l.size() < 0.8 * S * S; k++) for (long e : {-1L, 1L, -(long)P.W, (long)P.W}) { const long j = l[k] + e; if (j < 0 || j >= (long)P.inkNL.size() || !free(j) || std::find(seen.begin(), seen.end(), j) != seen.end()) continue; seen.push_back(j); l.push_back(j); x0 = std::min(x0, j % P.W); x1 = std::max(x1, j % P.W); y0 = std::min(y0, j / P.W); y1 = std::max(y1, j / P.W); }
			const double n = (double)l.size() / (S * S), ww = (x1 - x0 + 1) / S, hh = (y1 - y0 + 1) / S;
			if (n < 0.015 || n > 0.5 || std::max(ww, hh) > 0.8 || n <= q.dot) continue;
			q.dot = n; q.wide = ww; q.tall = hh;
			const Pt z{(double)(x0 + x1) / 2, (double)(y0 + y1) / 2}; q.dx = (dot(z - hd.c, P.d0) - ra) / S; q.dy = dot(z - hd.c, P.n0) / S;
		}
	}
	return q;
}

} // namespace e2
