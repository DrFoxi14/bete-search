/* engine2 · sinteza R(M): fontul scribului și costul fiecărei citiri, pe cerneala originală.
   Fontul = petice reale de cerneală de pe aceeași pagină: ce stă la capătul unei tije (capul de la rădăcină, vârful gol,
   vârful cu n steaguri), în cadrul tijei (originea la capăt, de-a lungul tijei × direcția portativului), pe un raster de
   S/6. O citire a unei tije (sensul, steagurile) se redesenează punând la fiecare capăt cel mai apropiat petic al clasei
   ei; costul = cerneala neexplicată + cerneala inventată, în trăsături de pix de lungime S (S · w). Nicio regulă de formă:
   doar diferența față de ce a scris aceeași mână în altă parte a paginii. */
#include "core.hpp"
#include <array>

namespace e2 {

namespace {

constexpr int NT = 18, NX = 22, CELL = 6; // peticul: 3 S de-a lungul tijei × 3⅔ S de-a curmezișul, S/6 pe celulă
constexpr int NC = NT * NX;
using Cells = std::array<uint8_t, NC>; // cerneala medie a fiecărei celule, 0 … 255
struct Patch { Cells on{}, fat{}; std::array<Cells, 9> mv{}, mvFat{}; int src = -1; }; // fat: cu o celulă de toleranță; mv: așezările la ± o celulă

Cells shift(const Cells& b, int dt, int dx) {
	Cells o{};
	for (int t = std::max(0, dt); t < std::min(NT, NT + dt); t++) for (int x = std::max(0, dx); x < std::min(NX, NX + dx); x++) o[(size_t)(t * NX + x)] = b[(size_t)((t - dt) * NX + x - dx)];
	return o;
}
Cells fatten(const Cells& b) { Cells o{}; for (int dt = -1; dt <= 1; dt++) for (int dx = -1; dx <= 1; dx++) { const Cells q = shift(b, dt, dx); for (int i = 0; i < NC; i++) o[(size_t)i] = std::max(o[(size_t)i], q[(size_t)i]); } return o; }
void finish(Patch& p) {
	p.fat = fatten(p.on);
	for (int k = 0; k < 9; k++) { p.mv[(size_t)k] = shift(p.on, k / 3 - 1, k % 3 - 1); p.mvFat[(size_t)k] = fatten(p.mv[(size_t)k]); }
}
// ‖I − R‖ în celule, la cea mai bună așezare: cerneala neexplicată și cea inventată întregi, cea din toleranță un sfert
double gap(const Patch& I, const Patch& R) {
	uint32_t best = UINT32_MAX;
	const uint8_t *i = I.on.data(), *f = I.fat.data();
	for (int k = 0; k < 9; k++) {
		const uint8_t *r = R.mv[(size_t)k].data(), *g = R.mvFat[(size_t)k].data();
		uint32_t far = 0, near = 0;
		for (int c = 0; c < NC; c++) { far += (uint32_t)(i[c] > g[c] ? i[c] - g[c] : 0) + (uint32_t)(r[c] > f[c] ? r[c] - f[c] : 0); near += (uint32_t)(i[c] > r[c] ? i[c] - r[c] : r[c] - i[c]); }
		best = std::min(best, 4 * far + (near - far));
	}
	return best / (4 * 255.0);
}

} // namespace

Synth synthesize(const Page& P, const std::vector<int>& lab, const std::vector<uint8_t>& freeInk, const std::vector<int>& flagN, const std::vector<uint8_t>& beamed, int anchors) {
	const double S = P.cal.S, w = P.cal.w, unit = CELL * CELL * w / S;
	const int W = P.W, H = P.H;
	Synth out;
	// peticul unui capăt: cerneala tijei și cea a nimănui; cadrul: t spre celălalt capăt, x pe direcția portativului
	// (vârful unei tije în jos e oglinda verticală a vârfului unei tije în sus; rădăcina — rotirea cu 180°)
	auto patch = [&](int s, Pt e, Pt o, double sx) {
		const Pt u = (o - e) * (1 / norm(o - e)), d = P.d0 * sx;
		std::array<double, NC> cnt{};
		const double st = std::max(0.5, S / CELL / 4);
		for (double t = -S * 1.25; t < S * 1.75; t += st) for (double x = -S * NX / 12.0; x < S * NX / 12.0; x += st) {
			const Pt q = e + u * t + d * x;
			const int px = (int)std::lround(q.x), py = (int)std::lround(q.y);
			if (px < 0 || py < 0 || px >= W || py >= H) continue;
			const size_t i = (size_t)py * W + px;
			if (P.I[i] <= 0 || P.pure[i] || (lab[i] && freeInk[(size_t)lab[i]])) continue;
			const int r = P.rendered[i], w0 = P.owner[i];
			if ((r == R_STEM && w0 != s) || r == R_BEAM || r == R_BAR || (r == R_HEAD && P.heads[(size_t)w0].stem != s)) continue;
			const int ct = (int)((t + S * 1.25) / S * CELL), cx = (int)((x + S * NX / 12.0) / S * CELL);
			if (ct >= 0 && cx >= 0 && ct < NT && cx < NX) cnt[(size_t)(ct * NX + cx)] += P.I[i];
		}
		const double full = std::pow(S / CELL / st, 2);
		Patch p;
		for (size_t c = 0; c < cnt.size(); c++) p.on[c] = (uint8_t)std::lround(255 * std::min(1.0, cnt[c] / full));
		finish(p); p.src = s;
		return p;
	};
	auto diff = [&](const Patch& I, const Patch& R) { return gap(I, R) / unit; };
	// peticele tuturor tijelor, în ambele roluri; ancorele: citirea detecției
	const int n = (int)P.stems.size();
	std::vector<std::array<Patch, 4>> pt((size_t)n); // [capătul de sus: vârf, rădăcină; cel de jos: vârf, rădăcină]
	std::vector<std::vector<const Patch*>> font(5);         // [0] = rădăcina, [1 + n] = vârful cu n steaguri
	std::vector<Fit> label((size_t)n);               // citirea de acum a fiecărei tije
	auto root = [&](int s, int dir) -> const Patch& { return pt[(size_t)s][dir > 0 ? 3 : 1]; };
	auto tip = [&](int s, int dir) -> const Patch& { return pt[(size_t)s][dir > 0 ? 0 : 2]; };
	par(n, [&](int s) {
		const Stem& t = P.stems[(size_t)s];
		const Pt a = t.dir > 0 ? t.tip : t.root, b = t.dir > 0 ? t.root : t.tip;
		pt[(size_t)s] = {patch(s, a, b, 1), patch(s, a, b, 1), patch(s, b, a, 1), patch(s, b, a, -1)};
		label[(size_t)s].dir = t.dir; label[(size_t)s].flags = std::min(3, flagN[(size_t)s]);
	});
	// steagul de rezervă, când pagina nu are exemplare: o trăsătură de pix care pleacă din vârf și atârnă (dreaptă ori cârlig)
	std::vector<std::vector<Patch>> spare(5);
	for (int k = 1; k <= 3; k++) for (int shape = 0; shape < 6; shape++) for (double t0 : {0.0, 0.35}) for (double stp : {0.6, 0.8}) {
		static const double Q[6][4][2] = {{{0, 0}, {0.35, 0.3}, {0.65, 0.65}, {0.9, 1}}, {{0, 0}, {0.6, 0.45}, {0.9, 0.9}, {0.55, 1.4}}, {{0, 0}, {0.5, 0.2}, {0.9, 0.5}, {0.9, 0.9}}, {{0, 0}, {0.45, 0.15}, {0.8, 0.3}, {1.2, 0.5}}, {{0, 0}, {0.45, 0.5}, {0.8, 1}, {0.35, 1.3}}, {{0, 0}, {0.3, 0.5}, {0.5, 0.95}, {0.2, 1.3}}};
		Patch p;
		auto dab = [&](double x, double t) { for (int ct = 0; ct < NT; ct++) for (int cx = 0; cx < NX; cx++) if (std::hypot((cx + 0.5) / CELL - NX / 12.0 - x, (ct + 0.5) / CELL - 1.25 - t) <= 0.5 * w / S + 0.03) p.on[(size_t)(ct * NX + cx)] = 255; };
		for (double t = 0; t < 1.75; t += 0.05) dab(0, t);
		for (int f = 0; f < k; f++) for (int g = 0; g < 3; g++) for (double q = 0; q <= 1; q += 0.1) dab(Q[shape][g][0] * (1 - q) + Q[shape][g + 1][0] * q, t0 + f * stp + Q[shape][g][1] * (1 - q) + Q[shape][g + 1][1] * q);
		finish(p); spare[(size_t)k + 1].push_back(p);
	}
	// capul de rezervă, plin ori inel, la capătul tijei, pe partea convenției (pagina poate avea prea puține note goale)
	for (double a : {0.5, 0.65}) for (double b : {0.35, 0.5}) for (int ring = 0; ring < 2; ring++) {
		Patch p;
		for (int ct = 0; ct < NT; ct++) for (int cx = 0; cx < NX; cx++) {
			const double x = (cx + 0.5) / CELL - NX / 12.0, t = (ct + 0.5) / CELL - 1.25, ca = std::cos(0.45), sa = std::sin(0.45), dx = x - a, dt = t + 0.1;
			const double r = std::hypot((dx * ca - dt * sa) / a, (dx * sa + dt * ca) / b);
			if ((std::fabs(x) <= 0.5 * w / S + 0.03 && t >= 0) || (r <= 1 && (!ring || (1 - r) * b <= w / S))) p.on[(size_t)(ct * NX + cx)] = 255;
		}
		finish(p); spare[0].push_back(p);
	}
	// capul acestui scrib, pe feluri (bilă, inel, liniuță): axele, unghiul și golul, medianele ancorelor paginii
	struct Form { double a, b, ang, ring; };
	std::array<Form, 3> form;
	const auto kind = [](const Head& h) { return h.hollow ? 1 : h.dash ? 2 : 0; };
	for (int k = 0; k < 3; k++) {
		std::vector<double> q[4];
		for (const Head& h : P.heads) if (h.stem >= 0 && h.stem < anchors && kind(h) == k) { q[0].push_back(h.a); q[1].push_back(h.b); q[2].push_back(std::remainder(h.ang, PI)); q[3].push_back(h.ring); }
		form[(size_t)k] = q[0].empty() ? Form{0, 0, 0, 0} : Form{median(q[0]), median(q[1]), median(q[2]), median(q[3])};
	}
	// capetele unei tije redesenate la locul lor cu primitiva scribului: un acord întreg, o liniuță, un inel — nu o ștampilă
	auto shaped = [&](int s) {
		const Stem& st = P.stems[(size_t)s];
		const Pt e = st.root, u = (st.tip - st.root) * (1 / norm(st.tip - st.root)), d = P.d0 * (st.dir > 0 ? -1.0 : 1.0);
		Patch p;
		constexpr int Q = 3;
		for (int ct = 0; ct < NT; ct++) for (int cx = 0; cx < NX; cx++) {
			int on = 0;
			for (int a = 0; a < Q; a++) for (int b = 0; b < Q; b++) {
				const double t = ((ct + (a + 0.5) / Q) / CELL - 1.25) * S, x = ((cx + (b + 0.5) / Q) / CELL - NX / 12.0) * S;
				bool in = std::fabs(x) <= 0.5 * w && t >= 0;
				const Pt q = e + u * t + d * x;
				for (size_t k = 0; k < st.heads.size() && !in; k++) {
					const Head& h = P.heads[(size_t)st.heads[k]];
					const Form& m = form[(size_t)kind(h)];
					const Pt o = q - h.c, ax{std::cos(m.ang), std::sin(m.ang)};
					const double rw = h.hollow ? std::max(m.ring, w) : 0, ha = std::max(m.a, 0.5 * w), hb = std::max(m.b, 0.5 * w);
					const double r = std::hypot(dot(o, ax) / (ha + rw), cross(ax, o) / (hb + rw)), hole = h.hollow ? std::hypot(dot(o, ax) / ha, cross(ax, o) / hb) : 2;
					in = r <= 1 && hole >= 1;
				}
				on += in;
			}
			p.on[(size_t)(ct * NX + cx)] = (uint8_t)(255 * on / (Q * Q));
		}
		finish(p);
		return p;
	};
	std::vector<double> self((size_t)n, 1e9);
	std::vector<uint8_t> plainHead((size_t)n, 0); // (o singură bilă: o descrie fontul)
	for (int s = 0; s < n; s++) { const auto& h = P.stems[(size_t)s].heads; plainHead[(size_t)s] = h.size() == 1 && kind(P.heads[(size_t)h[0]]) == 0; }
	par(n, [&](int s) { if (!P.stems[(size_t)s].heads.empty()) self[(size_t)s] = diff(root(s, P.stems[(size_t)s].dir), shaped(s)); });
	// (câte steaguri are o ancoră cu steag: forma de rezervă cea mai apropiată — un cârlig întors spre tijă e tot unul)
	for (int s = 0; s < n; s++) if (label[(size_t)s].flags) {
		// (numărul citit de detecție rămâne dacă nicio altă formă nu e mai aproape cu cel puțin o trăsătură: steagul tipărit e lung și ondulat)
		double by[4] = {0, 1e9, 1e9, 1e9};
		for (int k = 1; k <= 3; k++) for (const Patch& r : spare[(size_t)k + 1]) by[k] = std::min(by[k], diff(tip(s, label[(size_t)s].dir), r));
		const int k = (int)(std::min_element(by + 1, by + 4) - by);
		if (by[k] < by[label[(size_t)s].flags] - 1) label[(size_t)s].flags = k;
	}
	// costul unei clase la un capăt: al doilea cel mai apropiat exemplar al altei tije (unul singur poate fi o citire greșită)
	auto cost = [&](const Patch& I, size_t cls, int s) {
		double b1 = 1e9, b2 = 1e9, b3 = 1e9;
		for (const Patch* r : font[cls]) if (r->src != s) { const double d = diff(I, *r); if (d < b1) { b2 = b1; b1 = d; } else b2 = std::min(b2, d); }
		for (const Patch& r : spare[cls]) b3 = std::min(b3, diff(I, r));
		return std::min(b2, b3);
	};
	// (vârful „gol” e exemplar doar dacă e gol: fără cerneală nimănui cât o trăsătură lângă axa tijei — acolo poate sta un steag necitit)
	auto bare = [&](const Patch& I) {
		int off = 0;
		for (int t = CELL; t < NT; t++) for (int x = 0; x < NX; x++) if (std::fabs(x + 0.5 - NX / 2.0) > 1.5) off += I.on[(size_t)(t * NX + x)];
		return off < 255 * unit;
	};
	// fontul se curăță singur: exemplarele se reașază după citirea pe care o susține restul paginii (cel mult 4 treceri)
	for (int it = 0; it < 4; it++) {
		for (auto& f : font) f.clear();
		for (int s = 0; s < anchors; s++) { // (tijele candidate se redesenează, dar nu intră în font)
			const Fit& l = label[(size_t)s];
			font[0].push_back(&root(s, l.dir));
			if (!beamed[(size_t)s] && (l.flags || bare(tip(s, l.dir)))) font[(size_t)l.flags + 1].push_back(&tip(s, l.dir));
		}
		out.stems.assign((size_t)n, {});
		bool moved = false;
		par(n, [&](int s) {
			auto& o = out.stems[(size_t)s];
			for (int dir : {1, -1}) {
				const double r = std::min(cost(root(s, dir), 0, s), dir == P.stems[(size_t)s].dir && plainHead[(size_t)s] == 0 ? self[(size_t)s] : 1e9);
				for (int k = 0; k <= 3; k++) o.push_back({dir, k, r, cost(tip(s, dir), (size_t)k + 1, s)});
			}
		});
		for (int s = 0; s < n; s++) {
			const auto& o = out.stems[(size_t)s];
			if (beamed[(size_t)s]) continue;
			const Fit b = *std::min_element(o.begin(), o.end(), [](const Fit& a, const Fit& c) { return a.root + a.tip < c.root + c.tip; });
			double cur = 1e9;
			Fit& l = label[(size_t)s];
			for (const Fit& f : o) if (f.dir == l.dir && f.flags == l.flags) cur = f.root + f.tip;
			if (s < anchors && cur - b.root - b.tip > 0.5) { l = b; moved = true; }
		}
		if (!moved) break;
	}
	// numărul de grinzi la o tijă legată: profilul cernelii pe direcția tijei, mediat pe coloanele de lângă ea (pe fiecare
	// parte pe care o ține o grindă, de-a lungul grinzii), redesenat ca j benzi de grosimea grinzilor paginii; j benzi
	// lipite, subțiri ori despărțite de un fir de hârtie se compară toate cu aceeași cerneală
	std::vector<double> ts;
	for (const Beam& b : P.beams) if (!b.level) ts.push_back(b.t);
	const double tB = ts.empty() ? w : median(ts), hs = 0.5;
	auto bands = [&](const Stem& st, const Beam& bm, bool left, double (&c)[6]) {
		const Pt u = (st.root - st.tip) * (1 / norm(st.root - st.tip));
		const Pt p0 = left ? bm.b : bm.a, p1 = left ? bm.a : bm.b;
		const double L = norm(p1 - p0), D = std::min(2.8 * S, norm(st.root - st.tip) - 0.9 * S);
		const Pt v = (p1 - p0) * (1 / std::max(1.0, L));
		const int m = std::max(2, (int)((D + 0.6 * S) / hs));
		std::vector<double> pr((size_t)m, 0);
		int cols = 0;
		for (double x = 1.5 * w; x <= std::min(S, 0.5 * L); x += 1, cols++) for (int q = 0; q < m; q++) {
			const Pt z = p0 + v * x + u * (q * hs - 0.6 * S);
			const int px = (int)std::lround(z.x), py = (int)std::lround(z.y);
			if (px < 0 || py < 0 || px >= W || py >= H) continue;
			const size_t i = (size_t)py * W + px;
			if (!(P.pure[i] && P.vr[i] < 1.5 * P.cal.tl) && P.rendered[i] != R_HEAD && P.rendered[i] != R_BAR) pr[(size_t)q] += P.I[i];
		}
		if (!cols) return false;
		std::vector<double> A((size_t)m + 1, 0), B((size_t)m + 1, 0); // sume prefix: cerneala; hârtia
		for (int q = 0; q < m; q++) { A[(size_t)q + 1] = A[(size_t)q] + pr[(size_t)q] / cols; B[(size_t)q + 1] = B[(size_t)q] + 1 - pr[(size_t)q] / cols; }
		// best[j][q] = costul minim cu j benzi, ultima terminată la q (cerneala de după e încă neexplicată)
		const double far = 1e9;
		std::vector<std::vector<double>> best(6, std::vector<double>((size_t)m + 1, far));
		c[0] = A[(size_t)m];
		for (int j = 1; j <= 5; j++) {
			c[j] = far;
			for (int q = 1; q <= m; q++) for (double f : {0.75, 1.0, 1.25}) {
				const int h = std::max(1, (int)std::lround(f * tB / hs)), a = q - h;
				if (a < 0) continue;
				double pre = far;
				if (j == 1) { if (a * hs <= 1.1 * S) pre = A[(size_t)a]; }
				else for (int e = std::max(1, a - (int)(1.0 * S / hs)); e <= a; e++) if (best[(size_t)j - 1][(size_t)e] < far) pre = std::min(pre, best[(size_t)j - 1][(size_t)e] + A[(size_t)a] - A[(size_t)e] + (e == a ? 0.3 * tB / hs : 0));
				if (pre >= far) continue;
				const double v1 = pre + B[(size_t)q] - B[(size_t)a] + std::fabs(f - 1) * 0.5 * tB / hs;
				best[(size_t)j][(size_t)q] = std::min(best[(size_t)j][(size_t)q], v1);
				c[j] = std::min(c[j], v1 + A[(size_t)m] - A[(size_t)q]);
			}
		}
		for (double& x : c) x *= hs / w;
		return true;
	};
	for (int s = 0; s < n; s++) {
		if (!beamed[(size_t)s]) continue;
		const Stem& t = P.stems[(size_t)s];
		double side[2][6] = {{0, 1e9, 1e9, 1e9, 1e9, 1e9}, {0, 1e9, 1e9, 1e9, 1e9, 1e9}};
		for (const Beam& b : P.beams) if (!b.level && b.s1 != b.s2 && (b.s1 == s || b.s2 == s)) { double c[6]; const bool left = b.s2 == s; if (bands(t, b, left, c)) for (int j = 0; j < 6; j++) side[left][j] = j ? c[j] : 1e9; }
		double r = 1e9;
		for (const Fit& f : out.stems[(size_t)s]) if (f.dir == t.dir) r = std::min(r, f.root);
		out.stems[(size_t)s].clear();
		for (int k = 1; k <= 5; k++) {
			double c = 1e9;
			for (int a = 0; a <= k; a++) c = std::min({c, side[0][k] + side[1][a], side[0][a] + side[1][k]});
			if (c < 1e8) out.stems[(size_t)s].push_back({t.dir, k, r, c});
		}
	}
	return out;
}

} // namespace e2
