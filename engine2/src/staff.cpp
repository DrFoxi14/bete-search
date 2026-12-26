/* engine2 · portativele: calibrarea din rulaje (tl = grosimea liniei, S = spațierea), detecția pe benzi verticale ale
   paginii, urmărirea fiecărei linii coloană cu coloană. Cerneala care traversează o linie NU se șterge: se marchează
   ca „linie pură” doar rulajul vertical subțire al liniei înseși; orice rulaj mai lung (tijă, cap, bară) rămâne întreg. */
#include "core.hpp"

namespace e2 {

// moda unei histograme în [lo, hi], rafinată cu media ponderată a vecinilor ei (subpixel)
static double modeOf(const std::vector<double>& h, int lo, int hi) {
	hi = std::min(hi, (int)h.size() - 1);
	int b = lo;
	for (int i = lo; i <= hi; i++) if (h[i] > h[b]) b = i;
	double s = 0, sw = 0;
	for (int i = std::max(lo, b - 1); i <= std::min(hi, b + 1); i++) { s += i * h[i]; sw += h[i]; }
	return sw > 0 ? s / sw : b;
}

void calibRuns(Page& P) {
	const int W = P.W, H = P.H;
	runs(P.ink, W, H, true, P.vr);
	std::vector<double> hb(H + 2, 0), hp(H + 2, 0);
	for (int x = 0; x < W; x++) {
		int y = 0, prevB = -1;
		while (y < H) {
			bool b = P.ink[(size_t)y * W + x];
			int e = y;
			while (e < H && (bool)P.ink[(size_t)e * W + x] == b) e++;
			if (b) { hb[e - y]++; prevB = e - y; }
			else if (prevB > 0 && e < H) { hp[prevB + (e - y)]++; prevB = -1; }
			y = e;
		}
	}
	P.cal.tl = modeOf(hb, 1, H / 4);
	P.cal.S = modeOf(hp, 2, H / 4);
}

void findStaves(Page& P) {
	const int W = P.W, H = P.H;
	const double S = P.cal.S, tl = P.cal.tl;
	const int thinMax = std::max(2, (int)std::lround(2 * tl));
	auto thin = [&](size_t i) { return P.ink[i] && P.vr[i] <= thinMax; };
	const int sw = std::max(8, (int)std::lround(4 * S));
	const int nStrips = (W + sw - 1) / sw;
	struct Frag { int k; double xm; double y[5]; };
	std::vector<Frag> frags;
	std::vector<double> prof(H);
	const int pr = std::max(1, (int)std::lround(S / 3)), cr = std::max(1, (int)std::lround(tl));
	// profilul unei benzi se adună de-a lungul pantei `tilt`: pe o pagină înclinată, rândul adunat drept se întinde pe înălțimea
	// a câtorva rânduri de pixeli și nu se mai deosebește de fundal
	auto scan = [&](double tilt) {
	frags.clear();
	for (int k = 0; k < nStrips; k++) {
		int xa = k * sw, xb = std::min(W, xa + sw);
		std::fill(prof.begin(), prof.end(), 0.0);
		for (int x = xa; x < xb; x++) { const int off = (int)std::lround(tilt * (x - (xa + xb - 1) / 2.0)); for (int y = std::max(0, off); y < std::min(H, H + off); y++) if (thin((size_t)y * W + x)) prof[y - off] += P.I[(size_t)y * W + x]; }
		double thr = 0.4 * (xb - xa);
		std::vector<double> peaks;
		for (int y = 0; y < H; y++) {
			if (prof[y] < thr) continue;
			bool mx = true;
			for (int q = std::max(0, y - pr); q <= std::min(H - 1, y + pr) && mx; q++) if (prof[q] > prof[y] || (prof[q] == prof[y] && q < y)) mx = false;
			if (!mx) continue;
			double s = 0, sw2 = 0;
			for (int q = std::max(0, y - cr); q <= std::min(H - 1, y + cr); q++) { s += q * prof[q]; sw2 += prof[q]; }
			peaks.push_back(s / sw2);
		}
		for (size_t i = 0; i < peaks.size();) {
			std::vector<size_t> ch{i};
			while (true) {
				size_t best = 0; double bd = 1e9;
				for (size_t j = ch.back() + 1; j < peaks.size(); j++) {
					double g = peaks[j] - peaks[ch.back()];
					if (g > 1.3 * S) break;
					if (g >= 0.7 * S && std::fabs(g - S) < bd) { bd = std::fabs(g - S); best = j; }
				}
				if (!best) break;
				ch.push_back(best);
			}
			// (mai mult de cinci rânduri la rând: și o linie suplimentară. Care cinci sunt ale portativului hotărăsc benzile vecine)
			for (size_t c = 0; c + 5 <= ch.size(); c++) {
				Frag f{k, (xa + xb - 1) / 2.0, {}};
				for (int l = 0; l < 5; l++) f.y[l] = peaks[ch[c + l]];
				frags.push_back(f);
			}
			i = ch.size() >= 5 ? ch.back() + 1 : i + 1;
		}
	}
	};
	// panta paginii: mediana pantelor dintre fragmentele cele mai apropiate ale benzilor alăturate
	auto tiltOf = [&] {
	std::vector<double> slopes;
	for (const Frag& f : frags) {
		double bd = 0.5 * S, sl = 0;
		for (const Frag& g : frags) if (g.k == f.k - 1 && std::fabs(f.y[2] - g.y[2]) < bd) { bd = std::fabs(f.y[2] - g.y[2]); sl = (f.y[2] - g.y[2]) / (f.xm - g.xm); }
		if (bd < 0.5 * S) slopes.push_back(sl);
	}
	return slopes.empty() ? 0.0 : median(slopes);
	};
	scan(0);
	double slope = tiltOf();
	if (std::fabs(slope) * sw > tl) { scan(slope); slope = tiltOf(); } // (sub grosimea unei linii pe bandă, panta nu întinde nimic)
	// fragmentele unei benzi se leagă de șirurile dinaintea ei după prima și ultima linie, cele mai apropiate întâi; abaterea
	// de la panta paginii rămâne mereu sub o spațiere: un șir nu alunecă pe rândul vecin, oricât de lung e golul
	std::vector<std::vector<int>> tracks;
	for (size_t i = 0, e = 0; i < frags.size(); i = e) {
		while (e < frags.size() && frags[e].k == frags[i].k) e++;
		struct Pair { double d; int f, t; };
		std::vector<Pair> pairs;
		for (size_t q = i; q < e; q++) for (int t = 0; t < (int)tracks.size(); t++) {
			const Frag &f = frags[q], &g = frags[tracks[t].back()];
			const double dx = f.xm - g.xm, tol = std::min(0.75 * S, 0.5 * S + 0.05 * dx);
			const double d = std::max(std::fabs(f.y[0] - g.y[0] - slope * dx), std::fabs(f.y[4] - g.y[4] - slope * dx));
			if (d <= tol) pairs.push_back({d, (int)q, t});
		}
		std::stable_sort(pairs.begin(), pairs.end(), [](const Pair& a, const Pair& b) { return a.d < b.d; });
		std::vector<int> taken;
		const auto clash = [&](int q) { return std::any_of(taken.begin(), taken.end(), [&](int o) { return frags[o].y[0] <= frags[q].y[4] && frags[q].y[0] <= frags[o].y[4]; }); };
		for (const Pair& p : pairs) if (frags[tracks[p.t].back()].k < frags[p.f].k && !clash(p.f)) { tracks[p.t].push_back(p.f); taken.push_back(p.f); }
		std::vector<int> fresh;
		for (size_t q = i; q < e; q++) if (!clash((int)q)) fresh.push_back((int)q);
		for (int q : fresh) tracks.push_back({q});
	}
	for (auto& tr : tracks) {
		if (tr.size() < 3) continue;
		// interpolarea liniară între nodurile benzilor (constantă în afara lor)
		auto yp = [&](int li, double x) {
			const Frag& a = frags[tr.front()]; const Frag& b = frags[tr.back()];
			if (x <= a.xm) return a.y[li];
			if (x >= b.xm) return b.y[li];
			for (size_t j = 1; j < tr.size(); j++) {
				const Frag& p = frags[tr[j - 1]]; const Frag& q = frags[tr[j]];
				if (x <= q.xm) return p.y[li] + (q.y[li] - p.y[li]) * (x - p.xm) / (q.xm - p.xm);
			}
			return b.y[li];
		};
		int x0 = (int)frags[tr.front()].xm, x1 = (int)frags[tr.back()].xm;
		// dincolo de primul și de ultimul nod rândurile merg pe panta paginii, iar abaterea lor comună se urmărește coloană cu coloană
		std::vector<float> shift((size_t)W, 0);
		auto grow = [&](int from, int dir, int& end) {
			double sh = 0;
			for (int x = from + dir, gap = 0; x >= 0 && x < W && gap <= S / 2; x += dir) {
				sh += slope * dir;
				std::vector<double> dev; int seen = 0; // (rândul acoperit de o grindă ori de un cap e tot acolo; doar rândul subțire spune unde)
				for (int li = 0; li < 5; li++) {
					const double yc = yp(li, x) + sh; const int r = std::max(1, (int)std::lround(tl));
					double m = 0, my = 0; bool on = false;
					for (int y = std::max(0, (int)std::lround(yc) - r); y <= std::min(H - 1, (int)std::lround(yc) + r); y++) if (on |= P.ink[(size_t)y * W + x]; thin((size_t)y * W + x)) { const double v = P.I[(size_t)y * W + x]; m += v; my += v * y; }
					seen += on;
					if (m > 0) dev.push_back(my / m - yc);
				}
				if (seen >= 3) { end = x; gap = 0; } else gap++;
				if (dev.size() >= 2) sh += 0.1 * median(dev);
				shift[(size_t)x] = (float)sh;
			}
		};
		grow(x0, -1, x0); grow(x1, +1, x1);
		Staff st;
		st.x0 = x0; st.x1 = x1;
		const int n = x1 - x0 + 1, win = std::max(1, (int)std::lround(std::max(tl, 0.25 * S))), hw = std::max(1, (int)std::lround(S / 2));
		for (int li = 0; li < 5; li++) {
			StaffLine& L = st.L[li];
			std::vector<float> meas(n, NAN);
			L.r0.assign(n, -1); L.r1.assign(n, -1);
			std::vector<float> ths;
			for (int x = x0; x <= x1; x++) {
				double p = yp(li, x) + shift[(size_t)x];
				int ya = std::max(0, (int)std::floor(p - win)), yb = std::min(H - 1, (int)std::ceil(p + win));
				double bd = 1e9; int r0 = -1, r1 = -1;
				for (int y = ya; y <= yb; y++) {
					size_t i = (size_t)y * W + x;
					if (!thin(i) || (y > 0 && thin(i - W))) continue;
					int e = y;
					while (e + 1 < H && thin((size_t)(e + 1) * W + x)) e++;
					double c = (y + e) / 2.0;
					if (std::fabs(c - p) < bd) { bd = std::fabs(c - p); r0 = y; r1 = e; }
				}
				if (r0 >= 0) { // (axa liniei: centrul de greutate al cernelii continue din secțiune, nu mijlocul conturului)
					double m = 0, my = 0;
					for (int y = std::max(0, r0 - 1); y <= std::min(H - 1, r1 + 1); y++) { const double v = P.I[(size_t)y * W + x]; m += v; my += v * y; }
					meas[x - x0] = (float)(my / m); L.r0[x - x0] = (int16_t)r0; L.r1[x - x0] = (int16_t)r1; ths.push_back((float)(r1 - r0 + 1));
				}
			}
			L.th = ths.empty() ? (float)tl : median(ths);
			L.y.assign(n, 0);
			std::vector<float> buf;
			for (int i = 0; i < n; i++) {
				buf.clear();
				for (int j = std::max(0, i - hw); j <= std::min(n - 1, i + hw); j++) if (!std::isnan(meas[j])) buf.push_back(meas[j]);
				L.y[i] = buf.empty() ? NAN : median(buf);
			}
			// coloanele fără niciun rulaj subțire în fereastră: interpolare între vecinii măsurați
			int last = -1;
			for (int i = 0; i <= n; i++) {
				if (i < n && std::isnan(L.y[i])) continue;
				for (int j = last + 1; j < i; j++) {
					if (last < 0 && i >= n) L.y[j] = (float)(yp(li, x0 + j) + shift[(size_t)(x0 + j)]);
					else if (last < 0) L.y[j] = L.y[i];
					else if (i >= n) L.y[j] = L.y[last];
					else L.y[j] = L.y[last] + (L.y[i] - L.y[last]) * (float)(j - last) / (float)(i - last);
				}
				last = i;
			}
		}
		std::vector<double> gaps;
		for (int i = 0; i < n; i += std::max(1, n / 32)) for (int li = 1; li < 5; li++) gaps.push_back(st.L[li].y[i] - st.L[li - 1].y[i]);
		st.S = median(gaps);
		P.staves.push_back(std::move(st));
	}
	// două portative nu se suprapun: al doilea e același portativ, alunecat cu o linie pe liniile suplimentare ale notelor.
	// Rămâne cel ale cărui cinci linii au mai multă cerneală sub ele
	{
		auto ink = [](const Staff& s) { size_t n = 0; for (const StaffLine& L : s.L) for (auto r : L.r0) n += r >= 0; return n; };
		std::stable_sort(P.staves.begin(), P.staves.end(), [&](const Staff& a, const Staff& b) { return ink(a) > ink(b); });
		std::vector<Staff> keep;
		for (Staff& s : P.staves) {
			const bool twice = std::any_of(keep.begin(), keep.end(), [&](const Staff& o) {
				const int a = std::max(s.x0, o.x0), b = std::min(s.x1, o.x1);
				if (b - a < 0.5 * std::min(s.x1 - s.x0, o.x1 - o.x0)) return false;
				std::vector<double> d;
				for (int x = a; x <= b; x += std::max(1, (b - a) / 32)) d.push_back(std::fabs(s.L[2].y[(size_t)(x - s.x0)] - o.L[2].y[(size_t)(x - o.x0)]));
				return median(d) < 3 * o.S;
			});
			if (!twice) keep.push_back(std::move(s));
		}
		P.staves.swap(keep);
	}
	std::sort(P.staves.begin(), P.staves.end(), [](const Staff& a, const Staff& b) { return a.L[0].y[0] < b.L[0].y[0]; });
	// linia pură: rulajul subțire măsurat, centrat pe linia netezită; doar el iese din cerneala simbolurilor
	P.pure.assign((size_t)W * H, 0);
	std::vector<double> angs;
	for (const Staff& st : P.staves) for (int li = 0; li < 5; li++) {
		const StaffLine& L = st.L[li];
		for (int i = 0; i < (int)L.y.size(); i++) {
			if (L.r0[i] < 0) continue;
			if (std::fabs((L.r0[i] + L.r1[i]) / 2.0 - L.y[i]) > std::max(1.0, 0.5 * tl)) continue;
			for (int y = L.r0[i]; y <= L.r1[i]; y++) {
				const size_t q = (size_t)y * W + st.x0 + i;
				if (!P.pure[q]) P.vr[q] = (decltype(P.vr)::value_type)std::lround(P.vr[q] * std::min(1.0, tl / L.th)); // (grosimea rândului se judecă față de a lui: un rând tras mai gros nu e o grindă)
				P.pure[q] = 1;
			}
		}
		angs.push_back(std::atan2(L.y.back() - L.y.front(), (double)(st.x1 - st.x0)));
	}
	P.cal.staffAng = angs.empty() ? 0 : median(angs);
	P.d0 = {std::cos(P.cal.staffAng), std::sin(P.cal.staffAng)};
	P.n0 = {-P.d0.y, P.d0.x};
	if (!P.staves.empty()) { std::vector<double> ss; for (auto& s : P.staves) ss.push_back(s.S); P.cal.S = median(ss); }
}

} // namespace e2
