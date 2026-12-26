/* engine2 · a doua privire: pagina își învață singură capetele de notă și se întoarce cu ele la ce n-a citit bine.
   Pe o pagină gravată toate capetele de același fel sunt același semn. Din capetele citite sigur (o tijă cu un singur cap,
   nota întreagă singură) se face forma medie a fiecărui fel — plin, doime, întreagă — în cadrul portativului, fără pixelii
   liniilor și ai tijei. Un cap nou se acceptă doar pe o treaptă a portativului, lipit de o tijă (de o parte ori de alta,
   cum stau secundele unui acord), și doar dacă forma redesenată acolo e toată cerneală, iar golul ei e hârtie. Se repetă,
   cu formele învățate din nou, până nu se mai schimbă nimic. Pagina ale cărei capete nu seamănă între ele (scrisul de
   mână) nu are formă medie: acolo a doua privire nu face nimic. */
#include "core.hpp"
#include <array>

namespace e2 {

namespace {

enum { FULL = 0, HALF = 1, WHOLE = 2 };

struct Sample { Pt c; double axis = 1e9, sw = 0; int staff = 0; }; // axis: tija lui, față de centru (pe d0)

struct Again {
	Page& P;
	const double S, w;
	const int RX, RY, NX, NY;
	explicit Again(Page& p) : P(p), S(p.cal.S), w(p.cal.w), RX((int)std::ceil(1.3 * p.cal.S)), RY((int)std::ceil(0.8 * p.cal.S)), NX(2 * RX + 1), NY(2 * RY + 1) {}

	bool ink(Pt q) const { return P.on(q); }
	int staffOf(Pt c) const {
		int best = -1; double bd = 1e18;
		for (size_t k = 0; k < P.staves.size(); k++) { const Staff& f = P.staves[k]; const double d = std::fabs(c.y - 0.5 * (f.yAt(0, c.x) + f.yAt(4, c.x))); if (d < bd) { bd = d; best = (int)k; } }
		return best;
	}
	// treapta (în spații, 0 = prima linie) și ordonata ei
	double posOf(const Staff& f, Pt c) const { return 4 * (c.y - f.yAt(0, c.x)) / (f.yAt(4, c.x) - f.yAt(0, c.x)); }
	double yOf(const Staff& f, double x, double pos) const { return f.yAt(0, x) + pos * (f.yAt(4, x) - f.yAt(0, x)) / 4; }
	// pe rândul unei linii (ori al unei linii suplimentare, în afara portativului) pixelul nu spune nimic despre cap
	bool onLine(const Staff& f, Pt q) const {
		const double p = posOf(f, q), r = std::round(p);
		return std::fabs(p - r) * f.S <= 0.5 * std::max(P.cal.tl, (double)f.L[(size_t)std::max(0.0, std::min(4.0, r))].th) + 1;
	}

	// exemplarul: pe celulă (în cadrul portativului) cerneala continuă 0 … 1; −1 = nu se știe (rândul unei linii, tija
	// lui); rasterul are o margine de așezare
	struct Raster { std::vector<float> v; int sx = 0, sy = 0; double err = 0; };
	Raster raster(const Sample& e, int M) const {
		Raster r;
		const int nx = NX + 2 * M;
		r.v.resize((size_t)nx * (NY + 2 * M));
		for (int iy = -M; iy < NY + M; iy++) for (int ix = -M; ix < NX + M; ix++) {
			const Pt q = e.c + P.d0 * (double)(ix - RX) + P.n0 * (double)(iy - RY);
			r.v[(size_t)(iy + M) * nx + ix + M] = onLine(P.staves[(size_t)e.staff], q) || std::fabs(ix - RX - e.axis) <= 0.5 * e.sw + 1.5 ? -1.f : (float)P.at(q);
		}
		return r;
	}

	// formele paginii: exemplarele se strâng în grămezi de semne identice (un cap citit greșit n-are semene); fiecare grămadă
	// dă o formă medie. Întoarce formele, cu numărul de exemplare, de la cea mai deasă la cea mai rară
	std::vector<Face> learn(const std::vector<Sample>& ex) const {
		std::vector<Face> out;
		const int M = std::max(2, (int)(0.25 * S)), nx = NX + 2 * M, MY = (int)std::lround(0.5 * S), MX = (int)S;
		std::vector<Raster> R;
		R.resize(ex.size());
		par((int)ex.size(), [&](int i) { R[(size_t)i] = raster(ex[(size_t)i], M); });
		std::vector<float> on((size_t)NX * NY), all((size_t)NX * NY);
		auto val = [&](const Raster& r, int ix, int iy, int dx, int dy) { return r.v[(size_t)(iy + dy + M) * nx + ix + dx + M]; };
		// (ref: media de acum ori un alt exemplar; cea mai bună așezare la câțiva pixeli)
		std::vector<float> ref((size_t)NX * NY);
		auto fit = [&](const std::vector<float>& ref, const Raster& r, int& sx, int& sy, double lim) {
			double best = 1;
			for (int dy = -2; dy <= 2; dy++) for (int dx = -M; dx <= M; dx++) {
				double d = 0; int n = 0, cells = 0;
				for (int iy = RY - MY; iy <= RY + MY; iy++) {
					for (int ix = RX - MX; ix <= RX + MX; ix++) { cells++; const float z = ref[(size_t)iy * NX + ix]; const float v = val(r, ix, iy, dx, dy); if (z < 0 || v < 0) continue; d += std::fabs(v - z); n++; }
					if (d > 2 * lim * (2 * MY + 1) * (2 * MX + 1)) break;
				}
				if (cells < (2 * MY + 1) * (2 * MX + 1) || n < 0.4 * cells) continue;
				d = d / n + 1e-4 * (std::abs(dx) + std::abs(dy));
				if (d < best) { best = d; sx = dx; sy = dy; }
			}
			return best;
		};
		auto mean = [&](const std::vector<int>& id) {
			std::fill(on.begin(), on.end(), 0.f); std::fill(all.begin(), all.end(), 0.f);
			for (int k : id) for (int iy = 0; iy < NY; iy++) for (int ix = 0; ix < NX; ix++) { const float v = val(R[(size_t)k], ix, iy, R[(size_t)k].sx, R[(size_t)k].sy); if (v >= 0) { all[(size_t)iy * NX + ix]++; on[(size_t)iy * NX + ix] += v; } }
			for (size_t j = 0; j < ref.size(); j++) ref[j] = all[j] > 0 ? on[j] / all[j] : -1;
		};
		std::vector<int> left;
		for (size_t k = 0; k < R.size(); k++) left.push_back((int)k);
		const double LIKE = 0.05 + 0.4 * P.noise; // (granulația paginii deosebește și două semne identice)
		for (int g = 0; g < 6 && left.size() >= 2; g++) {
			// miezul: exemplarul cu cele mai multe semene
			const size_t st = std::max<size_t>(1, left.size() / 24);
			struct Seed { std::vector<int> id; std::vector<std::pair<int, int>> sh; double key = -1; };
			std::vector<Seed> seed((left.size() + st - 1) / st);
			par((int)seed.size(), [&](int s) {
				Seed& e = seed[(size_t)s];
				const size_t i = (size_t)s * st;
				std::vector<float> own((size_t)NX * NY);
				for (int iy = 0; iy < NY; iy++) for (int ix = 0; ix < NX; ix++) own[(size_t)iy * NX + ix] = val(R[(size_t)left[i]], ix, iy, 0, 0);
				double sum = 0;
				for (size_t k = 0; k < left.size(); k += st) { int x = 0, y = 0; const double d = k == i ? 0 : fit(own, R[(size_t)left[k]], x, y, LIKE); if (d <= LIKE) { e.id.push_back(left[k]); e.sh.push_back({x, y}); sum += d; } }
				e.key = (double)e.id.size() - sum;
			});
			std::vector<int> core; double key = -1;
			for (const Seed& e : seed) if (e.key > key) { key = e.key; core = e.id; for (size_t k = 0; k < e.id.size(); k++) { R[(size_t)e.id[k]].sx = e.sh[k].first; R[(size_t)e.id[k]].sy = e.sh[k].second; } }
			if (core.size() < 2) break;
			mean(core);
			std::vector<int> in, rest; std::vector<double> err;
			std::vector<std::array<int, 2>> at(left.size()); std::vector<double> dist(left.size());
			par((int)left.size(), [&](int i) { int x = 0, y = 0; dist[(size_t)i] = fit(ref, R[(size_t)left[(size_t)i]], x, y, LIKE); at[(size_t)i] = {x, y}; });
			for (size_t i = 0; i < left.size(); i++) { const int k = left[i]; Raster& r = R[(size_t)k]; const double d = dist[i]; if (d <= LIKE) { r.sx = at[i][0]; r.sy = at[i][1]; in.push_back(k); err.push_back(d); } else rest.push_back(k); }
			if (in.size() < 2) break;
			mean(in);
			Face F;
			F.err = median(err); F.n = (int)in.size(); F.pool = (int)ex.size();
			const bool good = shape(on, all, F);
			if (good) out.push_back(F);
			left = rest;
		}
		return out;
	}

	bool shape(const std::vector<float>& on, const std::vector<float>& all, Face& F) const {
		F.RX = RX; F.RY = RY;
		F.v.assign((size_t)NX * NY, -1); F.m.assign((size_t)NX * NY, -1);
		const float need = F.n >= 6 ? 2 : 1;
		for (size_t j = 0; j < F.v.size(); j++) if (all[j] >= need) { const float p = on[j] / all[j]; F.m[j] = p; F.v[j] = p >= 0.85f ? 1 : p <= 0.15f ? 0 : -1; }
		// capul: cerneala legată de mijloc; vecinii (o legătură, un punct, alt cap al acordului) nu sunt ai lui
		std::vector<uint8_t> in((size_t)NX * NY, 0);
		std::vector<int> q;
		for (int iy = RY - (int)(0.35 * S); iy <= RY + (int)(0.35 * S); iy++) for (int ix = RX - (int)(0.6 * S); ix <= RX + (int)(0.6 * S); ix++) if (F.v[(size_t)iy * NX + ix] == 1) { in[(size_t)iy * NX + ix] = 1; q.push_back(iy * NX + ix); }
		for (size_t h = 0; h < q.size(); h++) for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
			const int x = q[h] % NX + dx, y = q[h] / NX + dy;
			if (x < 0 || y < 0 || x >= NX || y >= NY || in[(size_t)y * NX + x] || F.v[(size_t)y * NX + x] == 0 || std::abs(y - RY) > 0.62 * S) continue;
			in[(size_t)y * NX + x] = 1; q.push_back(y * NX + x);
		}
		int x0 = NX, x1 = -1, y0 = NY, y1 = -1;
		for (int iy = 0; iy < NY; iy++) for (int ix = 0; ix < NX; ix++) { int8_t& z = F.v[(size_t)iy * NX + ix]; if (z == 1 && !in[(size_t)iy * NX + ix]) z = -1; if (z == 1) { x0 = std::min(x0, ix); x1 = std::max(x1, ix); y0 = std::min(y0, iy); y1 = std::max(y1, iy); } }
		if (x1 < 0) return false;
		F.hw = 0.5 * (x1 - x0 + 1); F.cx = 0.5 * (x0 + x1) - RX;
		// golul: hârtia cu cerneala capului de o parte și de alta, pe rândul și pe coloana ei; restul e în afara capului
		for (int iy = 0; iy < NY; iy++) for (int ix = 0; ix < NX; ix++) {
			int8_t& z = F.v[(size_t)iy * NX + ix];
			if (z == 1) { F.nInk++; continue; }
			if (z && !(F.m[(size_t)iy * NX + ix] >= 0 && F.m[(size_t)iy * NX + ix] <= 0.6f)) continue; // (golul îngust, văzut neclar, e doar mai deschis decât inelul)
			bool l = false, r = false, u = false, d = false;
			for (int k = 0; k < NX; k++) if (F.v[(size_t)iy * NX + k] == 1) (k < ix ? l : r) = true;
			// (sus și jos capul se poate închide exact pe o linie a portativului, unde nu se vede nimic)
			for (int k = 0; k < NY; k++) if (F.v[(size_t)k * NX + ix] == 1 || (F.m[(size_t)k * NX + ix] < 0 && std::abs(k - RY) >= 0.35 * S && std::abs(k - RY) <= 0.55 * S)) (k < iy ? u : d) = true;
			if (l && r && u && d) { z = 2; F.nHole++; }
		}
		for (int iy = 0; iy < NY; iy++) for (int ix = 0; ix < NX; ix++) { const int z = F.v[(size_t)iy * NX + ix]; if (z != 1 && z != 2) continue; const Pt o = P.d0 * (ix - RX - F.cx) + P.n0 * (double)(iy - RY); (z == 1 ? F.ink : F.hole).push_back(o); (z == 1 ? F.inkM : F.holeM).push_back(F.m[(size_t)iy * NX + ix]); }
		const double wide = 2 * F.hw / S, tall = (y1 - y0 + 1) / S;
		// (capul stă centrat pe treapta lui, înalt cât un spațiu, și se îngustează la vârf: golul dintre două capete stivuite,
		// lat la ½ S în sus și în jos cât capetele înseși, nu e un cap)
		bool blunt = false;
		for (int iy = 0; iy < NY; iy++) if (std::abs(iy - RY) >= 0.5 * S) {
			int a = NX, b = -1;
			for (int ix = 0; ix < NX; ix++) if (F.v[(size_t)iy * NX + ix] == 1) { a = std::min(a, ix); b = std::max(b, ix); }
			blunt = blunt || b - a + 1 > 1.5 * F.hw;
		}
		F.ok = !blunt && wide >= 0.8 && wide <= 2.2 && tall >= 0.7 && tall <= 1.35 && std::fabs(0.5 * (y0 + y1) - RY) <= 0.12 * S && F.nInk > 0.2 * S * S;
		return F.ok;
	}

	// o tijă la marginea capului (coloană de cerneală, dreaptă, cu hârtie de ambele părți pe mai mult de un spațiu): nota
	// întreagă n-are așa ceva
	bool stemBy(Pt c, double hw) const {
		for (int side = -1; side <= 1; side += 2) for (double o = -0.2 * S; o <= 0.2 * S; o += 1) {
			const Pt q = c + P.d0 * (side * (hw + o));
			int thin = 0;
			for (int sg = -1; sg <= 1; sg += 2) for (int t = 0; t < 6 * S; t++) {
				const Pt z = q + P.n0 * (double)(sg * t);
				if (!ink(z)) break;
				thin += !ink(z + P.d0 * (0.3 * S)) && !ink(z - P.d0 * (0.3 * S));
			}
			if (thin >= 1.2 * S) return true;
		}
		return false;
	}

	// tija proprie a unui cap: la dreapta lui în sus, la stânga lui în jos, dincolo de cap, cu hârtie de ambele părți
	bool ownStem(Pt c, double hw, int dir) const {
		for (double o = -0.2 * S; o <= 0.2 * S; o += 1) {
			const Pt q = c + P.d0 * (dir * (hw + o)), step = P.n0 * (double)-dir;
			int thin = 0;
			for (int t = 0; t < 3 * S; t++) {
				const Pt z = q + step * (double)t;
				if (t > 0.3 * S && !ink(z)) break;
				thin += t > 0.6 * S && !ink(z + P.d0 * (0.3 * S)) && !ink(z - P.d0 * (0.3 * S));
			}
			if (thin >= S) return true;
		}
		return false;
	}

	struct Hit { Pt c; double pos = 0, miss = 1, hole = 0; int k = 0; };
	// |I − R| pentru forma redesenată cu mijlocul în c: câtă cerneală inventează ea și cât din golul ei e plin
	void test(const Face& F, const Staff& f, Pt c, Hit& h, double cap) const {
		double bad = 0, full = 0, hole = 0;
		h.miss = 1;
		for (size_t pass = 0; pass < 7; pass++) for (size_t j = pass; j < F.ink.size(); j += 7) if ((bad += std::max(0.0, F.inkM[j] - P.at(c + F.ink[j]))) > cap * F.nInk) return;
		for (size_t j = 0; j < F.hole.size(); j++) if (!onLine(f, c + F.hole[j])) { hole += 1 - F.holeM[j]; full += std::max(0.0, P.at(c + F.hole[j]) - F.holeM[j]); }
		h.miss = bad / F.nInk; h.hole = hole > 0 ? full / hole : 0;
	}
	bool fits(int cls, const Staff& f, double x, double pos, double slack, Hit& best) const {
		const Face& F = P.faces[cls];
		best.miss = 1;
		double bs = 1e9;
		auto put = [&](double dx, double dy) {
			Hit h; const double xx = x + dx;
			h.c = Pt{xx, yOf(f, xx, pos) + dy}; h.pos = pos;
			test(F, f, h.c, h, 0.25);
			const double s = h.miss + 0.5 * h.hole + 0.002 * (std::fabs(dx) + std::fabs(dy));
			if (h.miss < 1 && s < bs) { bs = s; best = h; return true; }
			return false;
		};
		double bx = 0, by = 0;
		for (double dx = -slack; dx <= slack; dx += 1) for (int dy = -1; dy <= 1; dy++) if (put(dx, dy)) { bx = dx; by = dy; }
		if (best.miss < 1) for (int ix = -1; ix <= 1; ix++) for (int iy = -1; iy <= 1; iy++) put(bx + 0.5 * ix, by + 0.5 * iy); // (între eșantioane)
		return best.miss <= 0.07 && best.hole <= (cls == FULL ? 1 : 0.2);
	}

	// capetele unei tije: fiecare treaptă de lângă ea, de ambele părți, cu o singură formă pentru tot acordul
	bool chord(const Seg& s, int dir, std::vector<Hit>& out, int& cls) const {
		out.clear();
		const Pt u = (s.b - s.a) * (1 / std::max(1.0, norm(s.b - s.a)));
		Pt tip = dir > 0 ? s.a : s.b, root = dir > 0 ? s.b : s.a;
		const Pt go = dir > 0 ? u : u * -1;
		const Pt raw = root;
		// (tija tăiată de capetele acordului: axa ei se urmează prin cerneală până la capăt)
		for (int miss = 0, n = 0; n < 12 * S && miss <= 2; n++) { const Pt q = root + go; if (ink(q) || ink(q + P.d0) || ink(q - P.d0)) { root = q; miss = 0; } else { miss++; root = q; } }
		const int k = staffOf(root);
		if (k < 0) return false;
		const Staff& f = P.staves[(size_t)k];
		if (root.x < f.x0 || root.x > f.x1) return false;
		const double pr = posOf(f, root), pt = posOf(f, tip), p0 = posOf(f, raw);
		double bestN = 0, best0 = 0;
		for (int c = 0; c < 2; c++) {
			const Face& F = P.faces[c];
			if (!F.ok) continue;
			std::vector<Hit> all;
			for (int h2 = (int)std::ceil(2 * std::min(pr, pt) - 2); h2 <= 2 * std::max(pr, pt) + 2; h2++) {
				const double pos = 0.5 * h2;
				if (std::fabs(pos - pt) < 1.5 || (pos - pt) * (pr - pt) < 0) continue;
				const Pt ax = tip + go * std::fabs((yOf(f, tip.x, pos) - tip.y) / std::max(0.5, std::fabs(go.y)));
				for (int side = -1; side <= 1; side += 2) { Hit h; if (fits(c, f, ax.x + side * (F.hw - 0.5 * s.w), pos, w, h)) {
					// (golul îngust al unei doimi nu se umple din toleranță: unde se potrivește doimea, cu hârtie în gol, nu e un cap plin)
					Hit o;
					if (c == FULL && P.faces[HALF].ok && fits(HALF, f, ax.x + side * (P.faces[HALF].hw - 0.5 * s.w), pos, w, o)) continue;
					// (capul de pe partea cealaltă care are tija lui e altă notă, nu secunda acestui acord)
					if (side == dir && ownStem(h.c, F.hw, dir)) continue;
					h.k = side; all.push_back(h);
				} }
			}
			if (all.empty()) continue;
			// (două forme peste aceeași cerneală: rămâne cea mai exactă)
			std::sort(all.begin(), all.end(), [](const Hit& a, const Hit& b) { return a.miss + 0.5 * a.hole < b.miss + 0.5 * b.hole; });
			std::vector<Hit> set;
			for (const Hit& h : all) if (std::none_of(set.begin(), set.end(), [&](const Hit& o) { return o.k == h.k && std::fabs(o.pos - h.pos) < 0.75; })) set.push_back(h);
			// (rădăcina tijei stă la un cap: între capătul bucății văzute și capătul ei urmat prin cerneală)
			if (std::none_of(set.begin(), set.end(), [&](const Hit& h) { return h.pos >= std::min(pr, p0) - 0.8 && h.pos <= std::max(pr, p0) + 0.8; })) continue;
			// (tija în sus are capul la stânga ei, tija în jos la dreapta; de cealaltă parte stă doar secunda unui acord)
			if (std::none_of(set.begin(), set.end(), [&](const Hit& h) { return h.k == (dir > 0 ? -1 : 1); })) continue;
			double n = 0;
			for (const Hit& h : set) n += F.nInk * (1 - h.miss - (c ? h.hole : 0));
			// (forma care are un cap chiar unde se termină tija; la egalitate, cea care explică mai multă cerneală)
			double l0 = 1e9;
			for (const Hit& h : set) l0 = std::min(l0, std::fabs(h.pos - p0));
			if (out.empty() || l0 < best0 - 0.4 || (l0 < best0 + 0.4 && n > bestN)) { bestN = n; best0 = l0; out = set; cls = c; }
		}
		return !out.empty();
	}

	Head make(int cls, const Hit& h, int stem) const {
		const Face& F = P.faces[cls];
		Head d = F.like;
		d.c = h.c; d.stem = stem; d.face = cls + 1; d.dash = d.weak = d.stack = false; d.hollow = cls != FULL;
		return d;
	}

	// cât diferă două forme: celulele cu cerneală în una și hârtie în cealaltă, din cerneala lor
	double unlike(const Face& A, const Face& B) const {
		double best = 1;
		for (int sy = -1; sy <= 1; sy++) for (int sx = -2; sx <= 2; sx++) {
			const int o = (int)std::lround(B.cx - A.cx) + sx;
			int d = 0, n = 0;
			for (int iy = 1; iy + 1 < NY; iy++) for (int ix = 0; ix < NX; ix++) {
				if (ix + o < 0 || ix + o >= NX) continue;
				const int8_t a = A.v[(size_t)iy * NX + ix], b = B.v[(size_t)(iy + sy) * NX + ix + o];
				if (a < 0 || b < 0) continue;
				n += a == 1 || b == 1; d += (a == 1) != (b == 1);
			}
			best = std::min(best, (double)d / std::max(1, n));
		}
		return best;
	}

	// doimile unei pagini care are puține singure pe tijă: lângă fiecare fâșie, pe fiecare treaptă, conturul capului plin e
	// cerneală, iar mijlocul lui e hârtie
	std::vector<Sample> outlines() const {
		const Face& F = P.faces[FULL];
		std::vector<Pt> rim, core;
		const int r = std::max(1, (int)std::lround(0.06 * S));
		for (int iy = 0; iy < NY; iy++) for (int ix = 0; ix < NX; ix++) if (F.v[(size_t)iy * NX + ix] == 1) {
			const Pt o{ix - RX - F.cx, (double)(iy - RY)};
			if (std::fabs(o.x) <= 0.3 * F.hw && std::fabs(o.y) <= 0.15 * S) { core.push_back(P.d0 * o.x + P.n0 * o.y); continue; }
			bool edge = false;
			for (int dy = -r; dy <= r; dy++) for (int dx = -r; dx <= r; dx++) { const int x = ix + dx, y = iy + dy; edge = edge || x < 0 || y < 0 || x >= NX || y >= NY || F.v[(size_t)y * NX + x] == 0; }
			if (edge) rim.push_back(P.d0 * o.x + P.n0 * o.y);
		}
		std::vector<Sample> out;
		for (const Seg& s : P.segs) {
			if (s.len < 1.5 * S || std::fabs(s.ang - P.cal.stemAng) > P.cal.stemTol) continue;
			const int k = staffOf((s.a + s.b) * 0.5);
			if (k < 0) continue;
			const Staff& f = P.staves[(size_t)k];
			const double x = 0.5 * (s.a.x + s.b.x);
			if (x < f.x0 || x > f.x1) continue;
			for (int h2 = -1; h2 <= 9; h2++) for (int side = -1; side <= 1; side += 2) {
				Sample best; double bm = 0.15;
				for (double dx = -w; dx <= w; dx += 1) {
					const double cx = x + side * (F.hw - 0.5 * s.w) + dx;
					const Pt c{cx, yOf(f, cx, 0.5 * h2)};
					if (c.y < s.a.y - S || c.y > s.b.y + S) continue;
					double miss = 0, n = 0, in = 0, m = 0;
					for (Pt o : rim) if (!onLine(f, c + o)) { n++; miss += 1 - P.at(c + o); }
					for (Pt o : core) if (!onLine(f, c + o)) { m++; in += P.at(c + o); }
					if (!n || !m || miss / n >= bm || in > 0.4 * m) continue;
					bm = miss / n; best.c = c; best.staff = k; best.axis = x - cx; best.sw = s.w;
				}
				if (bm < 0.15) out.push_back(best);
			}
		}
		return out;
	}

	// formele se învață din ce a citit prima privire; plin ori gol o spune forma însăși, nu citirea ei
	bool faces() {
		std::vector<Sample> ex[2];
		std::vector<Head> like[3];
		for (const Head& h : P.heads) {
			const int k = staffOf(h.c);
			if (k < 0) continue;
			const Staff& f = P.staves[(size_t)k];
			const double p = posOf(f, h.c), q = std::round(2 * p) / 2;
			if (q < -0.5 || q > 4.5 || std::fabs(p - q) > 0.2 || h.c.x < f.x0 || h.c.x > f.x1 || (h.stem < 0 && (!h.hollow || stemBy(h.c, 0.65 * S) || stemBy(h.c, 0.85 * S)))) continue;
			Sample e; e.c = Pt{h.c.x, yOf(f, h.c.x, q)}; e.staff = k;
			if (h.stem >= 0) {
				const Stem& t = P.stems[(size_t)h.stem];
				const Pt u = (t.s.b - t.s.a) * (1 / std::max(1.0, norm(t.s.b - t.s.a)));
				e.axis = dot(t.s.a + u * dot(e.c - t.s.a, u) - e.c, P.d0); e.sw = t.s.w;
			}
			ex[h.stem < 0].push_back(e); like[h.stem < 0 ? WHOLE : h.hollow ? HALF : FULL].push_back(h);
		}
		int n[2] = {0, 0};
		for (int stemless = 0; stemless < 2; stemless++) for (Face& F : learn(ex[stemless])) {
			const int cls = F.nHole < 0.1 * F.nInk ? FULL : stemless ? WHOLE : HALF;
			if (stemless ? cls != WHOLE : false) continue;
			// (doimea are conturul capului plin; nota întreagă are alt gol: capetele unui acord de doimi, prinse fără tijă, nu sunt
			// note întregi, iar două capete lipite nu sunt unul)
			if (cls == HALF && P.faces[FULL].ok && std::fabs(F.hw / P.faces[FULL].hw - 1) > 0.15) continue;
			if (cls == WHOLE && P.faces[HALF].ok && unlike(F, P.faces[HALF]) < 0.12) continue;
			if (cls == WHOLE && P.faces[FULL].ok && F.hw < P.faces[FULL].hw) continue;
			if (cls != WHOLE) n[cls] += F.n;
			if (P.faces[cls].ok) continue;
			std::vector<double> a, b, r, pk, ar;
			for (const Head& h : like[cls]) { a.push_back(h.a); b.push_back(h.b); r.push_back(h.ring); pk.push_back(h.peak); ar.push_back(h.area); }
			if (like[cls].empty()) { F.like.a = 0.6 * F.hw; F.like.b = 0.2 * S; F.like.ring = w; F.like.area = F.nHole; F.like.peak = P.cal.headR; }
			else { F.like = like[cls][0]; F.like.a = median(a); F.like.b = median(b); F.like.ring = median(r); F.like.peak = median(pk); F.like.area = median(ar); }
			P.faces[cls] = F;
		}
		// (doimile rare singure pe tijă: din două-trei exemple forma e a lor, nu a semnului; conturul le adună și pe cele din acorduri)
		if (P.faces[FULL].ok && (!P.faces[HALF].ok || P.faces[HALF].n < 6)) for (Face& F : learn(outlines())) if (F.n > P.faces[HALF].n && F.nHole >= 0.1 * F.nInk && std::fabs(F.hw / P.faces[FULL].hw - 1) <= 0.15) {
			F.like = P.faces[FULL].like; F.like.ring = w; F.like.hollow = true;
			P.faces[HALF] = F; n[HALF] += F.n; // (aceeași formă, de atâtea ori: și ele dovedesc pagina gravată, chiar dacă prima privire le-a citit altfel)
			break;
		}
		// pagina gravată: capetele de același fel sunt același semn, nu doar câteva din întâmplare
		const int pool = (int)ex[0].size();
		if (!P.faces[FULL].ok || n[FULL] < 6) return false;
		// (tijele: trase la riglă, toate în același unghi, iar cele două forme acoperă împreună o bună parte din capete)
		std::vector<double> dev;
		for (const Stem& t : P.stems) if (t.s.len >= 2 * S) dev.push_back(std::fabs(t.s.ang - P.cal.stemAng));
		return dev.size() >= 6 && median(dev) <= PI / 180 && n[FULL] + n[HALF] >= 0.4 * pool;
	}

	// tija tăiată de capetele acordului: bucăți pe aceeași axă, legate prin cerneală — una singură
	void joinStems() {
		auto linked = [&](const Seg& A, const Seg& B) { // (A deasupra lui B)
			const Pt u = (B.b - A.a) * (1 / std::max(1.0, norm(B.b - A.a)));
			if (std::fabs(cross(u, A.b - A.a)) > w || std::fabs(cross(u, B.a - A.a)) > w || dot(B.a - A.a, u) <= 0 || dot(B.a - A.b, u) > 6 * S) return false;
			int miss = 0;
			for (double t = 0; t <= dot(B.a - A.b, u); t += 1) { const Pt q = A.b + u * t; if (ink(q) || ink(q + P.d0) || ink(q - P.d0)) miss = 0; else if (++miss > 1) return false; }
			return true;
		};
		std::vector<int> to(P.stems.size());
		for (size_t i = 0; i < to.size(); i++) to[i] = (int)i;
		auto grow = [&](Stem& t, const Seg& o) { if (o.a.y < t.s.a.y) t.s.a = o.a; if (o.b.y > t.s.b.y) t.s.b = o.b; t.s.len = norm(t.s.b - t.s.a) + 1; };
		for (size_t i = 0; i < P.stems.size(); i++) for (size_t j = 0; j < P.stems.size(); j++) {
			if (i == j || to[i] != (int)i || to[j] != (int)j || !linked(P.stems[i].s, P.stems[j].s)) continue;
			Stem &A = P.stems[i], &B = P.stems[j];
			if (A.heads.empty() || B.heads.empty()) continue;
			// (două voci pe aceeași axă: una urcă, alta coboară, fiecare cu tija ei liberă; o singură tijă are capetele la un capăt)
			auto reach = [&](const Stem& t) { double r = 1e18; for (int h : t.heads) r = std::min(r, norm(t.tip - P.heads[(size_t)h].c)); return r; };
			if (A.dir > 0 && B.dir < 0 && reach(A) >= 1.5 * S && reach(B) >= 1.5 * S) continue;
			// (sensul: al bucății al cărei vârf e mai departe de capetele ei)
			const double ta = norm(A.tip - P.heads[(size_t)A.heads[0]].c), tb = norm(B.tip - P.heads[(size_t)B.heads[0]].c);
			A.dir = ta >= tb ? A.dir : B.dir;
			grow(A, B.s);
			A.tip = A.dir > 0 ? A.s.a : A.s.b; A.root = A.dir > 0 ? A.s.b : A.s.a;
			for (int h : B.heads) { A.heads.push_back(h); P.heads[(size_t)h].stem = (int)i; }
			B.heads.clear(); to[j] = (int)i;
			j = (size_t)-1;
		}
		for (Seg& g : P.segs) if (!g.used && g.len >= S) for (size_t i = 0; i < P.stems.size(); i++) if (to[i] == (int)i && (linked(P.stems[i].s, g) || linked(g, P.stems[i].s))) {
			Stem& A = P.stems[i];
			if (norm(g.a - A.s.a) + norm(g.b - A.s.b) < 2) continue;
			grow(A, g); g.used = 1;
			A.tip = A.dir > 0 ? A.s.a : A.s.b; A.root = A.dir > 0 ? A.s.b : A.s.a;
			break;
		}
		squash(to);
	}
	// tijele contopite (to[i] = tija care rămâne) ies din listă; grinzile și capetele le urmează
	void squash(const std::vector<int>& to) {
		std::vector<Stem> keep; std::vector<int> id(P.stems.size(), -1);
		for (size_t i = 0; i < P.stems.size(); i++) if (to[i] == (int)i) { id[i] = (int)keep.size(); keep.push_back(P.stems[i]); }
		for (size_t i = 0; i < P.stems.size(); i++) if (id[i] < 0) { int r = (int)i; while (to[(size_t)r] != r) r = to[(size_t)r]; id[i] = id[(size_t)r]; }
		for (Beam& b : P.beams) { b.s1 = id[(size_t)b.s1]; b.s2 = id[(size_t)b.s2]; }
		for (Head& h : P.heads) if (h.stem >= 0) h.stem = id[(size_t)h.stem];
		P.stems.swap(keep);
	}

	// formele paginii sunt știute bine (destule exemplare): ce nu seamănă cu ele nu e cap de notă
	bool known(int cls) const { return P.faces[cls].ok && P.faces[cls].n >= 6; }

	// două voci pe aceeași coloană (tijă în sus și tijă în jos): un cap e al unei singure tije — cele de sus ale vocii de sus,
	// cele de jos ale vocii de jos, tăietura fiind acolo unde se termină tijele. Un singur cap cu două tije e un unison
	void share(std::vector<Head>& heads) {
		for (size_t i = 0; i < P.stems.size(); i++) for (size_t j = 0; j < P.stems.size(); j++) {
			Stem &A = P.stems[i], &B = P.stems[j];
			if (A.heads.empty() || B.heads.empty() || A.dir <= 0 || B.dir >= 0 || norm(A.root - B.root) > 5 * S) continue;
			auto same = [&](int g, int h) { return norm(heads[(size_t)g].c - heads[(size_t)h].c) <= 0.4 * S; };
			std::vector<std::pair<double, std::pair<int, int>>> sh; // (ordonata, capul la A, capul la B)
			for (int g : A.heads) for (int h : B.heads) if (same(g, h)) { sh.push_back({heads[(size_t)g].c.y, {g, h}}); break; }
			if (sh.empty() || (A.heads.size() == 1 && B.heads.size() == 1 && heads[(size_t)A.heads[0]].hollow == heads[(size_t)B.heads[0]].hollow)) continue;
			std::sort(sh.begin(), sh.end());
			auto off = [&](const Stem& t, double y) { return std::max(0.0, std::max(t.s.a.y - y, y - t.s.b.y)); };
			size_t cut = 0; double best = 1e18;
			for (size_t c = 0; c <= sh.size(); c++) {
				if ((c == 0 && A.heads.size() == sh.size()) || (c == sh.size() && B.heads.size() == sh.size())) continue;
				double d = 0;
				for (size_t q = 0; q < sh.size(); q++) d += off(q < c ? A : B, sh[q].first);
				if (d < best) { best = d; cut = c; }
			}
			if (best > 1e17) continue;
			for (size_t q = 0; q < sh.size(); q++) {
				Stem& t = q < cut ? B : A; const int h = q < cut ? sh[q].second.second : sh[q].second.first;
				t.heads.erase(std::find(t.heads.begin(), t.heads.end(), h));
				heads[(size_t)h].stem = -2;
			}
		}
	}

	// grinda ratată (tije găsite abia acum, ori prea depărtate): între vârfurile a două tije vecine, o bandă plină de cerneală,
	// mai groasă decât o linie de portativ, de la o tijă la alta
	bool rebeam() {
		std::vector<int> ord;
		for (size_t i = 0; i < P.stems.size(); i++) if (std::any_of(P.stems[i].heads.begin(), P.stems[i].heads.end(), [&](int h) { return P.heads[(size_t)h].face == 1; })) ord.push_back((int)i);
		std::sort(ord.begin(), ord.end(), [&](int a, int b) { return P.stems[(size_t)a].tip.x < P.stems[(size_t)b].tip.x; });
		bool any = false;
		for (size_t i = 0; i < ord.size(); i++) {
			const Stem& A = P.stems[(size_t)ord[i]];
			const int k = staffOf(P.heads[(size_t)A.heads[0]].c);
			for (size_t j = i + 1; j < ord.size(); j++) {
				const Stem& B = P.stems[(size_t)ord[j]];
				if (B.dir != A.dir || staffOf(P.heads[(size_t)B.heads[0]].c) != k) continue;
				const Pt ch = B.tip - A.tip; const double L = norm(ch);
				if (L < 2 * P.faces[FULL].hw || std::fabs(dot(ch, P.n0)) > 0.6 * std::fabs(dot(ch, P.d0))) break;
				if (std::any_of(P.beams.begin(), P.beams.end(), [&](const Beam& b) { return (b.s1 == ord[i] && b.s2 == ord[j]) || (b.s1 == ord[j] && b.s2 == ord[i]); })) break;
				// (o tijă se poate opri la marginea de sus a grinzii, alta la cea de jos: panta benzii se caută și ea)
				const int R = (int)(0.8 * S), Q = (int)(0.6 * S);
				int best = 0, end = 0, tilt = 0;
				for (int q = -Q; q <= Q; q++) {
					int run = 0;
					for (int v = -R; v <= R + 1; v++) {
						int bad = 0, n = 0;
						if (v <= R) for (double t = 0.5 * w + 1; t < L - 0.5 * w - 1 && bad <= 0.02 * L; t += 1) { n++; bad += !ink(A.tip + ch * (t / L) + P.n0 * (v + q * t / L)); }
						if (n && bad <= 0.02 * L) run++; else { if (run > best || (run == best && std::abs(q) < std::abs(tilt))) { best = run; end = v - 1; tilt = q; } run = 0; }
					}
				}
				if (best < 0.3 * S || best < 2 * P.cal.tl || best > 0.9 * S) break;
				Beam b;
				const Pt o = P.n0 * (end - 0.5 * (best - 1));
				b.a = A.tip + o; b.b = B.tip + o + P.n0 * (double)tilt; b.t = best; b.s1 = ord[i]; b.s2 = ord[j]; b.pts = {b.a, b.b};
				P.beams.push_back(b); any = true;
				break;
			}
		}
		return any;
	}

	bool pass() {
		// (o „grindă” între două tije mai apropiate decât lățimea unui cap: steagul unei note ori golul unui acord, nu o grindă; cârligul scurt are o singură tijă)
		P.beams.erase(std::remove_if(P.beams.begin(), P.beams.end(), [&](const Beam& b) { if (b.s1 == b.s2) return false; const Seg &x = P.stems[(size_t)b.s1].s, &y = P.stems[(size_t)b.s2].s; return std::fabs(dot((x.a + x.b - y.a - y.b) * 0.5, P.d0)) < 2 * P.faces[FULL].hw; }), P.beams.end());
		joinStems();
		// ipotezele: fiecare axă (tija citită ori o fâșie dreaptă rămasă liberă), în ambele sensuri, cu acordul redesenat pe ea
		struct Hyp { int stem = -1, seg = -1, dir = 1, cls = 0; Seg s; std::vector<Hit> hs; double own = 0; bool done = false; };
		std::vector<Hyp> H;
		std::vector<uint8_t> done(P.heads.size(), 0), read(P.stems.size(), 0);
		for (size_t i = 0; i < P.stems.size(); i++) for (int d : {1, -1}) { Hyp h; h.stem = (int)i; h.dir = d; h.s = P.stems[i].s; H.push_back(h); }
		for (size_t i = 0; i < P.segs.size(); i++) {
			const Seg& s = P.segs[i];
			if (s.used || s.len < 2 * S || std::fabs(s.ang - P.cal.stemAng) > P.cal.stemTol || s.rms > 0.6 * w) continue;
			if (std::any_of(P.bars.begin(), P.bars.end(), [&](const Bar& b) { return norm(b.s.a - s.a) < 1 && norm(b.s.b - s.b) < 1; })) continue;
			for (int d : {1, -1}) { Hyp h; h.seg = (int)i; h.dir = d; h.s = s; H.push_back(h); }
		}
		par((int)H.size(), [&](int i) { Hyp& h = H[(size_t)i]; if (!chord(h.s, h.dir, h.hs, h.cls)) h.done = true; });
		for (const Beam& b : P.beams) for (int k : {b.s1, b.s2}) for (Hyp& h : H) if (h.stem == k && h.dir == P.stems[(size_t)k].dir) h.own += 0.5 * b.t * S; // (grinda din vârf e și ea explicată)
		// alegerea: pe rând, ipoteza care explică cea mai multă cerneală neexplicată încă. Tija trebuie să aibă și cerneala ei,
		// dincolo de capete (marginea unui acord de doimi n-are); un cap ales deja e al altei tije, doar două voci — una în
		// sus, alta în jos — îl pot cere amândouă
		std::vector<Head> heads;
		std::vector<int> chosen;
		const auto near = [&](Pt c) { for (size_t i = 0; i < heads.size(); i++) if (const Pt d = heads[i].c - c; norm(d) <= 0.6 * S || (std::fabs(dot(d, P.n0)) <= 0.3 * S && std::fabs(dot(d, P.d0)) <= 1.6 * P.faces[FULL].hw)) return (int)i; return -1; };
		const auto gain = [&](const Hyp& h) {
			const Face& F = P.faces[h.cls];
			double g = h.own, bare = 0;
			for (const Hit& q : h.hs) {
				const int o = near(q.c);
				if (o >= 0) { const Hyp& z = H[(size_t)chosen[(size_t)heads[(size_t)o].stem]]; if (z.dir == h.dir) return 0.0; continue; }
				g += F.nInk * (1 - q.miss - (h.cls ? q.hole : 0));
			}
			const Pt u = (h.s.b - h.s.a) * (1 / std::max(1.0, norm(h.s.b - h.s.a)));
			for (double t = 0; t <= h.s.len; t += 1) {
				const Pt q = h.s.a + u * t;
				const auto held = [&](Pt c) { return std::fabs(dot(q - c, P.n0)) <= 0.6 * S && std::fabs(dot(q - c, P.d0)) <= 1.3 * P.faces[HALF].hw + w; };
				if (std::any_of(h.hs.begin(), h.hs.end(), [&](const Hit& z) { return held(z.c); }) || std::any_of(heads.begin(), heads.end(), [&](const Head& z) { return held(z.c); })) continue;
				if (std::any_of(chosen.begin(), chosen.end(), [&](int c) { const Seg& z = H[(size_t)c].s; return std::fabs(cross(z.b - z.a, q - z.a)) <= 1.5 * w * norm(z.b - z.a) && q.y >= z.a.y && q.y <= z.b.y; })) continue;
				bare += 1;
			}
			return bare < S ? 0.0 : g + bare * w;
		};
		std::vector<double> g(H.size(), 0);
		par((int)H.size(), [&](int i) { if (!H[(size_t)i].done) g[(size_t)i] = gain(H[(size_t)i]); });
		for (;;) {
			const size_t i = (size_t)(std::max_element(g.begin(), g.end()) - g.begin());
			if (g.empty() || g[i] <= 0) break;
			const double now = gain(H[i]); // (câștigul doar scade pe măsură ce pagina se umple)
			if (now < g[i]) { g[i] = now; continue; }
			g[i] = 0;
			Hyp& h = H[i];
			for (size_t j = 0; j < H.size(); j++) if ((h.stem >= 0 && H[j].stem == h.stem) || (h.seg >= 0 && H[j].seg == h.seg)) g[j] = 0;
			for (const Hit& q : h.hs) heads.push_back(make(h.cls, q, (int)chosen.size()));
			chosen.push_back((int)i);
		}
		// tijele alese, apoi tijele primei priviri pe care nicio formă nu le-a explicat: rămân cum au fost citite, dacă pagina
		// nu-și știe încă bine formele ori le ține o grindă, iar capetele lor nu sunt deja ale altora
		std::vector<Stem> stems; std::vector<int> to(P.stems.size(), -1);
		// („grinda” făcută din capete alese: aceeași cerneală nu poate fi și grindă)
		P.beams.erase(std::remove_if(P.beams.begin(), P.beams.end(), [&](const Beam& b) {
			int in = 0;
			for (int q = 0; q < 40; q++) { const Pt z = b.a + (b.b - b.a) * ((q + 0.5) / 40); in += std::any_of(heads.begin(), heads.end(), [&](const Head& h) { return std::fabs(dot(z - h.c, P.d0)) <= P.faces[h.face - 1].hw && std::fabs(dot(z - h.c, P.n0)) <= 0.5 * S; }); }
			return in >= 16;
		}), P.beams.end());
		std::vector<uint8_t> beam(P.stems.size(), 0);
		for (const Beam& b : P.beams) beam[(size_t)b.s1] = beam[(size_t)b.s2] = 1;
		for (int c : chosen) {
			const Hyp& h = H[(size_t)c];
			Stem t;
			if (h.stem >= 0) { t = P.stems[(size_t)h.stem]; read[(size_t)h.stem] = 1; if (t.dir == h.dir) to[(size_t)h.stem] = (int)stems.size(); } else { t.s = h.s; t.seg = h.seg; P.segs[(size_t)h.seg].used = 1; }
			t.dir = h.dir; t.tip = h.dir > 0 ? h.s.a : h.s.b; t.root = h.dir > 0 ? h.s.b : h.s.a; t.heads.clear();
			for (size_t k = 0; k < heads.size(); k++) if (heads[k].stem == (int)stems.size()) t.heads.push_back((int)k);
			stems.push_back(t);
		}
		for (size_t i = 0; i < P.stems.size(); i++) {
			Stem t = P.stems[i];
			for (int o : t.heads) done[(size_t)o] = 1;
			if (read[i]) continue;
			std::vector<int> ids;
			// (capul-liniuță e al scrisului de mână: pe pagina gravată capul plin are formă, iar liniuța e altă cerneală)
			for (int o : t.heads) if (!(P.heads[(size_t)o].dash && P.faces[FULL].ok) && (beam[i] || !P.faces[P.heads[(size_t)o].hollow ? HALF : FULL].ok) && near(P.heads[(size_t)o].c) < 0) { ids.push_back((int)heads.size()); heads.push_back(P.heads[(size_t)o]); heads.back().stem = (int)stems.size(); }
			if (ids.empty()) { if (t.seg >= 0) P.segs[(size_t)t.seg].used = 0; continue; }
			t.heads = ids; to[i] = (int)stems.size(); stems.push_back(t);
		}
		{ std::vector<Beam> bk; for (Beam b : P.beams) { b.s1 = to[(size_t)b.s1]; b.s2 = to[(size_t)b.s2]; if (b.s1 >= 0 && b.s2 >= 0) bk.push_back(b); } P.beams.swap(bk); }
		P.stems.swap(stems);
		share(heads);
		{ // (tijele rămase fără cap și capetele date celeilalte voci ies din listă)
			std::vector<Stem> keep; std::vector<int> id(P.stems.size(), -1);
			for (size_t i = 0; i < P.stems.size(); i++) { if (!P.stems[i].heads.empty()) { id[i] = (int)keep.size(); keep.push_back(P.stems[i]); } else if (P.stems[i].seg >= 0) P.segs[(size_t)P.stems[i].seg].used = 0; }
			std::vector<Head> hk; std::vector<int> hid(heads.size(), -1);
			for (size_t h = 0; h < heads.size(); h++) if (heads[h].stem != -2 && (heads[h].stem < 0 || id[(size_t)heads[h].stem] >= 0)) { hid[h] = (int)hk.size(); hk.push_back(heads[h]); if (heads[h].stem >= 0) hk.back().stem = id[(size_t)heads[h].stem]; }
			for (Stem& t : keep) for (int& h : t.heads) h = hid[(size_t)h];
			std::vector<Beam> bk;
			for (Beam b : P.beams) { b.s1 = id[(size_t)b.s1]; b.s2 = id[(size_t)b.s2]; if (b.s1 >= 0 && b.s2 >= 0) bk.push_back(b); }
			P.beams.swap(bk); P.stems.swap(keep); heads.swap(hk);
		}
		// 3. notele întregi: pe fiecare treaptă, de-a lungul portativului, unde nu stă alt cap
		if (P.faces[WHOLE].ok) {
			const Face& F = P.faces[WHOLE];
			std::vector<Hit> all;
			constexpr int ST = 23; // treptele −3½ … 7½
			std::vector<std::vector<Hit>> rows(P.staves.size() * ST);
			par((int)rows.size(), [&](int job) {
				const int k = job / ST, h2 = job % ST - 7;
				const Staff& f = P.staves[(size_t)k];
				for (double x = f.x0 + 3.5 * S; x <= f.x1 - F.hw; x += 2) {
					Hit h;
					h.c = Pt{x, yOf(f, x, 0.5 * h2)};
					if (staffOf(h.c) != (int)k) continue;
					// (întâi capetele inelului și mijlocul lui: hârtie la mijloc, cerneală în stânga și în dreapta)
					if (!ink(h.c + P.d0 * (0.8 * F.hw)) || !ink(h.c - P.d0 * (0.8 * F.hw))) continue;
					test(F, f, h.c, h, 0.2);
					if (h.miss >= 1 || !fits(WHOLE, f, x, 0.5 * h2, 2, h)) continue;
					// (doimea și întreaga concurează pe aceeași cerneală; fără forma doimii, tija de lângă inel hotărăște)
					if (P.faces[HALF].ok) { Hit o; if (fits(HALF, f, h.c.x, 0.5 * h2, 0.3 * S, o) && o.miss + 0.5 * o.hole <= h.miss + 0.5 * h.hole) continue; }
					else if (stemBy(h.c, F.hw)) continue;
					h.k = (int)k; rows[(size_t)job].push_back(h);
				}
			});
			for (const auto& r : rows) all.insert(all.end(), r.begin(), r.end());
			std::sort(all.begin(), all.end(), [](const Hit& a, const Hit& b) { return a.miss + 0.5 * a.hole < b.miss + 0.5 * b.hole; });
			std::vector<Hit> set;
			auto clash = [&](Pt a, Pt b) { return std::fabs(dot(a - b, P.n0)) < 0.75 * S && std::fabs(dot(a - b, P.d0)) < 1.5 * F.hw; };
			for (const Hit& h : all) if (std::none_of(set.begin(), set.end(), [&](const Hit& o) { return clash(o.c, h.c); }) && std::none_of(heads.begin(), heads.end(), [&](const Head& o) { return clash(o.c, h.c); })) set.push_back(h);
			for (const Hit& h : set) heads.push_back(make(WHOLE, h, -1));
		}
		// (capul fără tijă citit la prima privire peste un cap redesenat: același cap)
		for (size_t i = 0; i < P.heads.size(); i++) if (!done[i] && !P.faces[WHOLE].ok && std::none_of(heads.begin(), heads.end(), [&](const Head& o) { return o.face && std::fabs(dot(o.c - P.heads[i].c, P.n0)) <= 0.45 * S && std::fabs(dot(o.c - P.heads[i].c, P.d0)) <= P.faces[o.face - 1].hw; })) heads.push_back(P.heads[i]);
		{ // (golurile unei cifre — 6, 8 — nu sunt note întregi: cerneala lor urcă ori coboară mai departe, nota se termină la ½ S)
			std::vector<Head> keep; std::vector<int> id(heads.size(), -1);
			for (size_t i = 0; i < heads.size(); i++) {
				const Head& h = heads[i];
				bool digit = false;
				for (int sg = -1; sg <= 1 && !digit && h.stem < 0 && !h.face; sg += 2) {
					const int k = staffOf(h.c);
					if (k < 0) break;
					int n = 0, on = 0;
					for (double v = 0.8 * S; v <= 1.15 * S; v += 1) for (double u = -0.5 * S; u <= 0.5 * S; u += 1) { const Pt q = h.c + P.d0 * u + P.n0 * (sg * v); if (onLine(P.staves[(size_t)k], q)) continue; n++; on += ink(q); }
					const Pt q = h.c + P.n0 * (sg * S);
					digit = on > 0.15 * n && std::none_of(heads.begin(), heads.end(), [&](const Head& o) { return &o != &h && norm(o.c - q) <= 0.75 * S && (o.stem >= 0 || o.face || std::fabs(std::fabs(dot(o.c - h.c, P.n0)) - S) < 0.03 * S); });
				}
				// (golurile dintre linia subțire și cea groasă a barei finale)
				if (h.stem < 0) if (const int k = staffOf(h.c); k >= 0 && P.staves[(size_t)k].x1 - h.c.x < 1.2 * S)
					digit = digit || std::any_of(P.bars.begin(), P.bars.end(), [&](const Bar& b) { const Pt m = (b.s.a + b.s.b) * 0.5; return std::fabs(dot(h.c - m, P.n0)) <= 0.5 * b.s.len && h.c.x > m.x && h.c.x - m.x < 1.2 * S; });
				if (!digit) { id[i] = (int)keep.size(); keep.push_back(h); }
			}
			for (Stem& t : P.stems) for (int& h : t.heads) h = id[(size_t)h];
			heads.swap(keep);
		}
		// s-a schimbat ceva? (aceleași capete, în același loc, pe aceleași tije: gata)
		auto sign = [&](const std::vector<Head>& v) { std::vector<std::array<int, 4>> z; for (const Head& h : v) z.push_back({(int)std::lround(h.c.x), (int)std::lround(h.c.y), h.stem, h.face}); std::sort(z.begin(), z.end()); return z; };
		const bool moved = sign(P.heads) != sign(heads);
		P.heads.swap(heads);
		return moved;
	}
};

} // namespace

bool isEngraved(Page& P) {
	const bool yes = !P.staves.empty() && Again(P).faces();
	for (Face& f : P.faces) f = Face();
	return yes;
}

void lookAgain(Page& P) {
	Again A(P);
	if (!A.faces()) return;
	while (P.looks < 6) { P.looks++; const bool moved = A.pass(); if (!moved) break; A.faces(); }
	A.rebeam();
	censusBeams(P);
	findBars(P); // (o bară luată la prima vedere drept tijă)
	// (coloana capetelor unui acord strâns umple portativul ca o bară groasă: capetele recunoscute după forma lor nu sunt bară)
	P.bars.erase(std::remove_if(P.bars.begin(), P.bars.end(), [&](const Bar& b) { return b.thick && std::count_if(P.heads.begin(), P.heads.end(), [&](const Head& h) { return h.face && h.c.y > b.s.a.y - 0.5 * P.cal.S && h.c.y < b.s.b.y + 0.5 * P.cal.S && std::fabs(h.c.x - 0.5 * (b.s.a.x + b.s.b.x)) <= 0.5 * P.cal.S; }) >= 2; }), P.bars.end());
	// (inelul închis de o tijă, de steagul ei și de o linie: nota întreagă nu atinge nicio tijă)
	for (size_t h = P.heads.size(); h-- > 0;) {
		const Head& o = P.heads[h];
		if (o.face || !o.hollow || o.stem >= 0 || std::none_of(P.stems.begin(), P.stems.end(), [&](const Stem& t) { const Pt d = t.root - t.tip; const double L = norm(d), a = dot(o.c - t.tip, d) / std::max(1e-9, L); return a > 0 && a < L && norm(o.c - t.tip - d * (a / L)) <= o.a + P.cal.w; })) continue;
		P.heads.erase(P.heads.begin() + (long)h);
		for (Stem& t : P.stems) for (int& q : t.heads) if (q > (int)h) q--;
	}
	P.loose.erase(std::remove_if(P.loose.begin(), P.loose.end(), [&](const Head& l) { return std::any_of(P.heads.begin(), P.heads.end(), [&](const Head& h) { return norm(h.c - l.c) <= 0.8 * P.cal.S; }); }), P.loose.end());
}

} // namespace e2
