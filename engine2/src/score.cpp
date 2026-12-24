/* engine2 · R(M): redesenarea unei măsuri și energia ei Chamfer față de cerneala originală, în ambele sensuri.
   E(I, R) = Σ cerneală · min(1, d(cerneală, R) / τ) + Σ R · min(1, d(R, cerneală) / τ), în trăsături de pix de lungime S
   (S · w): tremuratul mâinii costă cât s-a abătut, o trăsătură lipsă ori inventată costă întreagă.
   Capetele, tijele și steagurile se redesenează cu petice reale de pe aceeași pagină (fontul scribului) și cu primitive
   deformabile de rezervă; grinzile, ca benzi libere între vârfurile a două tije vecine, cu orice număr de niveluri întregi și
   de cârlige la fiecare capăt. Nimic nu se decide aici: Stratul 4 caută peste toată măsura citirea validă cea mai ieftină. */
#include "core.hpp"
#include <array>

namespace e2 {

namespace {

constexpr int NT = 18, NX = 22, CELL = 6; // peticul: 3 S de-a lungul tijei × 3⅔ S de-a curmezișul, S/6 pe celulă
constexpr int NC = NT * NX;
using Cells = std::array<uint8_t, NC>; // cerneala medie a fiecărei celule, 0 … 255
struct Patch { Cells on{}; std::array<Cells, 9> mv{}, near{}; int src = -1; }; // mv: așezările la ± o celulă; near: distanța până la cerneala lor, trunchiată la τ
constexpr double BAND = 0.3; // o bandă în plus: explicația mai simplă câștigă la cerneală egal explicată
constexpr double TAU = 3; // în celule: ≈ grosimea a două penițe

Cells shift(const Cells& b, int dt, int dx) {
	Cells o{};
	for (int t = std::max(0, dt); t < std::min(NT, NT + dt); t++) for (int x = std::max(0, dx); x < std::min(NX, NX + dx); x++) o[(size_t)(t * NX + x)] = b[(size_t)((t - dt) * NX + x - dx)];
	return o;
}
// câmpul de distanță al unui petic: min(1, d / τ), 0 … 255; cerneala parțială a unei celule e o distanță parțială
Cells reach(const Cells& b) {
	Cells o;
	o.fill(255);
	const int R = (int)TAU;
	for (int t = 0; t < NT; t++) for (int x = 0; x < NX; x++) if (const int v = b[(size_t)(t * NX + x)]) for (int dt = -R; dt <= R; dt++) for (int dx = -R; dx <= R; dx++) {
		if (t + dt < 0 || x + dx < 0 || t + dt >= NT || x + dx >= NX) continue;
		uint8_t& z = o[(size_t)((t + dt) * NX + x + dx)];
		z = (uint8_t)std::min((int)z, 255 - (int)(v * std::max(0.0, 1 - std::sqrt(dt * dt + dx * dx) / TAU)));
	}
	return o;
}
void finish(Patch& p) { for (int k = 0; k < 9; k++) { p.mv[(size_t)k] = shift(p.on, k / 3 - 1, k % 3 - 1); p.near[(size_t)k] = reach(p.mv[(size_t)k]); } }
// energia în celule, la cea mai bună așezare: cerneala neexplicată + cerneala inventată
double gap(const Patch& I, const Patch& R) {
	uint32_t best = UINT32_MAX;
	const uint8_t *i = I.on.data(), *f = I.near[4].data();
	for (int k = 0; k < 9; k++) {
		const uint8_t *r = R.mv[(size_t)k].data(), *g = R.near[(size_t)k].data();
		uint32_t e = 0;
		for (int c = 0; c < NC; c++) e += (uint32_t)i[c] * g[c] + (uint32_t)r[c] * f[c];
		best = std::min(best, e);
	}
	return best / (255.0 * 255.0);
}

} // namespace

Synth score(const Page& P, const std::vector<int>& lab, const std::vector<uint8_t>& freeInk, const std::vector<int>& flagN, const std::vector<uint8_t>& beamed, int anchors, const std::vector<std::vector<int>>& own) {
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
			if (P.I[i] <= 0 || P.pure[i] || (lab[i] && freeInk[(size_t)lab[i]] && std::find(own[(size_t)s].begin(), own[(size_t)s].end(), lab[i]) == own[(size_t)s].end())) continue; // (cerneala altui semn; cea lipită de tijă ori din care e făcută nota candidată e a ei)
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
	// tija care nu e o notă: toată cerneala celor două capete și a corpului dintre ele rămâne neexplicată
	for (int s = 0; s < n; s++) {
		const Stem& t = P.stems[(size_t)s];
		double q = 0;
		for (const Patch* p : {&root(s, t.dir), &tip(s, t.dir)}) for (int c = 0; c < NC; c++) q += p->on[(size_t)c] / 255.0;
		out.none.push_back(q / unit + std::max(0.0, norm(t.root - t.tip) / S - 3.5));
	}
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
	return out;
}

std::vector<Gap> beamsBetween(const Page& P, const std::vector<int>& lab, const std::vector<uint8_t>& freeInk, const std::vector<Stem>& stems, const std::vector<std::pair<int, int>>& pairs) {
	const double S = P.cal.S, w = P.cal.w;
	const int W = P.W, H = P.H;
	std::vector<Gap> out;
	// grinzile dintre două tije vecine ale aceluiași sens: cerneala dintre vârfuri, îndreptată (coloane de la o tijă la alta,
	// rânduri de-a lungul tijelor), redesenată cu benzi libere de grosimea grinzilor paginii. O bandă merge de la o tijă la
	// alta ori e un cârlig la un capăt; fiecare explică cerneala la cel mult τ de ea și plătește hârtia pe care stă.
	// E[a][b] = energia cu a niveluri la tija din stânga și b la cea din dreapta (min(a, b) întregi, restul cârlige)
	Mask bi((size_t)W * H, 0);
	for (size_t i = 0; i < bi.size(); i++) bi[i] = P.ink[i] && !(P.pure[i] && P.vr[i] < 1.5 * P.cal.tl);
	Fv d2;
	edt(bi, W, H, d2);
	std::vector<double> ts;
	for (const Beam& b : P.beams) if (!b.level) ts.push_back(b.t);
	const double tB = ts.empty() ? 1.5 * w : median(ts), tau = std::max(1.0, w);
	auto between = [&](const Stem& A, const Stem& B, Gap& g) {
		const double hx = S / 10, hy = std::max(0.5, S / 24), L = norm(B.tip - A.tip);
		Pt ua = (A.root - A.tip) * (1 / norm(A.root - A.tip)), ub = (B.root - B.tip) * (1 / norm(B.root - B.tip));
		if (dot(ua, ub) < 0) ub = ua; // (grinda dintre o tijă în sus și una în jos)
		const double y0 = -0.8 * S, len = std::min(2.8 * S, std::min(norm(A.root - A.tip), norm(B.root - B.tip)) - 0.7 * S);
		const int nx = (int)((L - 2 * w) / hx), ny = (int)((len - y0) / hy);
		if (nx < 4 || ny < 8) return false;
		std::vector<float> J((size_t)nx * ny, 0), D((size_t)nx * ny, 1);
		double all = 0;
		for (int x = 0; x < nx; x++) for (int y = 0; y < ny; y++) {
			const double q = (w + (x + 0.5) * hx) / L;
			const Pt z = A.tip * (1 - q) + B.tip * q + (ua * (1 - q) + ub * q) * (y0 + (y + 0.5) * hy);
			const int px = (int)std::lround(z.x), py = (int)std::lround(z.y);
			if (px < 0 || py < 0 || px >= W || py >= H) continue;
			const size_t i = (size_t)py * W + px, k = (size_t)x * ny + y;
			D[k] = (float)std::min(1.0, std::sqrt((double)d2[i]) / tau);
			if (bi[i] && !(lab[i] && freeInk[(size_t)lab[i]]) && P.rendered[i] != R_HEAD && P.rendered[i] != R_BAR && P.rendered[i] != R_STEM) all += J[k] = P.I[i];
		}
		const double cell = hx * hy / (S * w);
		const int rT = (int)std::ceil(tau / hy), off = (int)(0.6 * S / hy), stepL = std::max(1, (int)(0.12 * S / hy));
		struct Line { int a = 0, b = 0, h = 0; double full = -1e9, left = -1e9, right = -1e9; int nl = 0, nr = 0; };
		std::vector<float> G((size_t)nx * ny);
		std::vector<double> pre((size_t)nx + 1);
		// banda cu cel mai mare câștig (cerneală explicată − hârtie acoperită), pe tot intervalul ori ca un cârlig (½–1¼ S)
		auto seek = [&](const std::vector<float>& J1, int what, int first) {
			Line best;
			double bv = -1e9;
			for (double f : {0.7, 1.0, 1.3}) {
				const int h = std::max(1, (int)std::lround(0.5 * f * tB / hy));
				for (int x = 0; x < nx; x++) {
					const float *j = &J1[(size_t)x * ny], *d = &D[(size_t)x * ny];
					for (int c = 0; c < ny; c++) {
						double v = 0;
						for (int y = std::max(0, c - h - rT); y <= std::min(ny - 1, c + h + rT); y++) { const int o = std::max(0, std::abs(y - c) - h); if (j[y] > 0) v += j[y] * std::max(0.0, 1 - o * hy / tau); if (!o) v -= d[y]; }
						if (c - h < 0 || c + h >= ny) v -= h;
						G[(size_t)x * ny + c] = (float)v;
					}
				}
				const int base = (int)(-y0 / hy);
				for (int a = first < 0 ? std::max(0, base - off) : first; a <= (first < 0 ? std::min(ny - 1, base + off) : ny - 1); a += stepL) for (int b = first < 0 ? std::max(0, base - off) : std::max(0, a - (int)(S / hy)); b <= (first < 0 ? std::min(ny - 1, base + off) : std::min(ny - 1, a + (int)(S / hy))); b += stepL) {
					for (int x = 0; x < nx; x++) pre[(size_t)x + 1] = pre[(size_t)x] + G[(size_t)x * ny + (size_t)std::min(ny - 1, std::max(0, (int)std::lround(a + (b - a) * (x + 0.5) / nx)))];
					if (what == 0) { if (pre[(size_t)nx] > bv) { bv = pre[(size_t)nx]; best.a = a; best.b = b; best.h = h; best.full = bv; } continue; }
					for (int n = (int)(0.4 * S / hx); n <= std::min((int)(0.65 * nx), (int)(1.3 * S / hx)); n++) {
						const double v = what == 1 ? pre[(size_t)n] : pre[(size_t)nx] - pre[(size_t)(nx - n)];
						if (v > bv) { bv = v; best.a = a; best.b = b; best.h = h; best.full = v; best.nl = n; }
					}
				}
			}
			return best;
		};
		auto paint = [&](std::vector<float>& J1, const Line& l, int what) {
			for (int x = what == 2 ? nx - l.nl : 0; x < (what == 1 ? l.nl : nx); x++) {
				const int c = (int)std::lround(l.a + (l.b - l.a) * (x + 0.5) / nx);
				for (int y = std::max(0, c - l.h - rT); y <= std::min(ny - 1, c + l.h + rT); y++) J1[(size_t)x * ny + y] *= (float)std::min(1.0, std::max(0, std::abs(y - c) - l.h) * hy / tau);
			}
		};
		double acc = all;
		std::vector<float> J1 = J;
		int top = -1;
		for (int m = 0; m <= 4; m++) {
			if (m) { const Line l = seek(J1, 0, top); if (l.full < -1e8) break; acc -= l.full - BAND / cell; paint(J1, l, 0); if (m == 1) top = std::max(0, std::min(l.a, l.b) - (int)(0.5 * S / hy)); }
			g.e[m][m] = std::max(0.0, acc * cell);
			if (!m) continue; // (un cârlig stă doar lângă o grindă întreagă)
			for (int what = 1; what <= 2; what++) {
				std::vector<float> J2 = J1;
				double c = acc;
				for (int n = 1; n <= 2 && m + n <= 4; n++) { const Line l = seek(J2, what, top); if (l.full < -1e8) break; c -= l.full - BAND / cell; paint(J2, l, what); (what == 1 ? g.e[m + n][m] : g.e[m][m + n]) = std::max(0.0, c * cell); }
			}
		}
		return true;
	};
	std::vector<Gap> gaps;
	for (const auto& q : pairs) { Gap g; g.a = q.first; g.b = q.second; for (auto& r : g.e) for (double& x : r) x = 1e9; gaps.push_back(g); }
	std::vector<uint8_t> ok(gaps.size(), 0);
	par((int)gaps.size(), [&](int k) { Gap& g = gaps[(size_t)k]; ok[(size_t)k] = between(stems[(size_t)g.a], stems[(size_t)g.b], g); });
	for (size_t k = 0; k < gaps.size(); k++) if (ok[k]) out.push_back(gaps[k]);
	return out;
}

} // namespace e2
