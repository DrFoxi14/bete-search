/* engine2 · alterația după topologie: o buclă închisă și brațele care pleacă din ea. Diezul are câte două brațe sus și jos și
   bare care trec de buclă; becarul unul sus, pe stânga, și unul jos, pe dreapta; bemolul numai unul sus, pe stânga. Oricât de
   strâmb e desenat semnul, brațele pleacă din aceleași colțuri. */
#include "core.hpp"

namespace e2 {

Knot knot(const Page& P, const std::vector<int>& px, double S) {
	Knot k;
	const int W = P.W, R = std::max(1, (int)std::ceil(0.17 * S)), g = R + 2;
	int x0 = W, x1 = -1, y0 = 1 << 30, y1 = -1;
	for (int i : px) { x0 = std::min(x0, i % W); x1 = std::max(x1, i % W); y0 = std::min(y0, i / W); y1 = std::max(y1, i / W); }
	x0 -= g; y0 -= g;
	const int w = x1 - x0 + g + 1, h = y1 - y0 + g + 1;
	if (px.empty() || w > 6 * S || h > 8 * S) return k;
	Mask ink((size_t)w * h, 0);
	for (int i : px) ink[(size_t)(i / W - y0) * w + i % W - x0] = 1;
	// componentele unei mulțimi de puncte: eticheta fiecăruia și punctele fiecărei componente
	const auto parts = [&](const auto& in) {
		std::vector<std::vector<int>> all; Mask seen(ink.size(), 0);
		for (int s = 0; s < (int)ink.size(); s++) if (!seen[(size_t)s] && in(s)) {
			std::vector<int> l{s}; seen[(size_t)s] = 1;
			for (size_t q = 0; q < l.size(); q++) { const int x = l[q] % w, y = l[q] / w; for (int d : {-1, 1, -w, w}) { const int j = l[q] + d; if ((d == -1 && !x) || (d == 1 && x == w - 1) || (d == -w && !y) || (d == w && y == h - 1) || seen[(size_t)j] || !in(j)) continue; seen[(size_t)j] = 1; l.push_back(j); } }
			all.push_back(l);
		}
		return all;
	};
	// câte trăsături se văd deodată pe un rând, pe o coloană
	const auto runs = [&](bool row) { std::vector<int> n; for (int a = 0; a < (row ? h : w); a++) { int c = 0; bool was = false; for (int b = 0; b < (row ? w : h); b++) { const bool on = ink[(size_t)(row ? a * w + b : b * w + a)]; c += on && !was; was = on; } n.push_back(c); } return (double)std::count_if(n.begin(), n.end(), [](int c) { return c > 1; }) / S; };
	k.rows = runs(true); k.cols = runs(false);
	// bucla: hârtia închisă de semn; un colț care nu se atinge se închide cu cea mai mică îngroșare a trăsăturii
	std::vector<int> hole; int r = 0;
	for (; r <= R && hole.empty(); r++) {
		Mask fat = ink;
		if (r) for (int i = 0; i < (int)ink.size(); i++) if (ink[(size_t)i]) for (int dy = -r; dy <= r; dy++) for (int dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) fat[(size_t)(i + dy * w + dx)] = 1;
		for (const auto& l : parts([&](int i) { return !fat[(size_t)i]; })) if (l[0] && l.size() >= 0.012 * S * S && l.size() > hole.size()) hole = l;
	}
	r--;
	// (bucla plină de cerneală: miezul mai gros decât trăsătura)
	if (hole.empty()) {
		r = 0;
		const double e = 0.75 * P.cal.w; const int q = (int)std::ceil(e);
		for (const auto& l : parts([&](int i) { if (!ink[(size_t)i]) return false; for (int dy = -q; dy <= q; dy++) for (int dx = -q; dx <= q; dx++) if (dx * dx + dy * dy <= e * e && !ink[(size_t)(i + dy * w + dx)]) return false; return true; })) if (l.size() > hole.size()) hole = l;
		if ((double)hole.size() < 0.012 * S * S) return k;
		k.full = true;
	}
	int a0 = w, a1 = -1, b0 = h, b1 = -1; double sx = 0, sy = 0;
	for (int i : hole) { a0 = std::min(a0, i % w); a1 = std::max(a1, i % w); b0 = std::min(b0, i / w); b1 = std::max(b1, i / w); sx += i % w; sy += i / w; }
	const double cx = sx / (double)hole.size();
	k.y = y0 + sy / (double)hole.size(); k.gap = r / S; k.hole = (double)hole.size() / (S * S); k.closed = true;
	const double pen = r + 1.2 * P.cal.w;
	// brațele de deasupra și de dedesubt, fiecare după locul din care pleacă
	double root_x[2] = {cx, cx};
	struct Arm { double len = 0, x = 0, y = 0, tx = 0, ty = 0; }; // lungimea, rădăcina, vârful
	Arm big[2]; std::vector<double> len[2];
	for (bool up : {true, false}) for (const auto& l : parts([&](int i) { return ink[(size_t)i] && (up ? i / w < b0 - pen : i / w > b1 + pen); })) {
		int far = 0; double at = 0, n = 0, root = 1e9;
		for (int i : l) { const int d = up ? b0 - i / w : i / w - b1; far = std::max(far, d); root = std::min(root, (double)d); }
		for (int i : l) if ((up ? b0 - i / w : i / w - b1) <= root + 1) { at += i % w; n++; }
		if (far - r > 0.3 * S) { root_x[up ? 0 : 1] = at / n; }
		len[up ? 0 : 1].push_back((far - r) / S);
		if (Arm& z = big[up ? 0 : 1]; (far - r) / S > z.len) {
			z = {(far - r) / S, at / n, up ? b0 - root : b1 + root, 0, up ? (double)(b0 - far) : (double)(b1 + far)};
			double m = 0; for (int i : l) if (std::fabs(i / w - z.ty) <= 1) { z.tx += i % w; m++; }
			z.tx /= std::max(1.0, m);
		}
		double& arm = k.arm[(up ? 0 : 2) + (at / n < cx ? 0 : 1)];
		arm = std::max(arm, (far - r) / S);
	}
	k.turn = (root_x[1] - root_x[0]) / S;
	// cât e brațul de jos la dreapta prelungirii celui de sus, după înclinarea trăsăturilor înseși
	if (big[0].len > 0 && big[1].len > 0) {
		const double dy = (big[0].ty - big[0].y) + (big[1].y - big[1].ty), dx = (big[0].tx - big[0].x) + (big[1].x - big[1].tx);
		k.even = std::min(big[0].len, big[1].len) / std::max(big[0].len, big[1].len);
		k.shift = (big[1].x - big[0].x - (std::fabs(dy) > 1 ? dx / dy : 0) * (big[1].y - big[0].y)) / S;
	}
	for (int e : {0, 1}) for (double l : len[e]) k.count[e] += l >= 0.2 * (h - 2 * g) / S;
	for (int i = 0; i < (int)ink.size(); i++) if (ink[(size_t)i] && i / w >= b0 - 0.35 * S && i / w <= b1 + 0.35 * S) { k.side[0] = std::max(k.side[0], (a0 - i % w - r) / S); k.side[1] = std::max(k.side[1], (i % w - a1 - r) / S); }
	// (un braț e lung ori scurt față de înălțimea semnului însuși)
	const double tall = (h - 2 * g) / S;
	double arm[4]; for (int a = 0; a < 4; a++) arm[a] = k.arm[a] / tall;
	const auto one = [&](int a) { return (arm[a] >= 0.2) != (arm[a + 1] >= 0.2); };
	const double up = std::max(arm[0], arm[1]), dn = std::max(arm[2], arm[3]);
	const bool wide = std::min(k.side[0], k.side[1]) >= 0.4;
	if ((!one(0) && !one(2) && up >= 0.2 && dn >= 0.2) || (wide && ((!one(0) && up >= 0.2) || (!one(2) && dn >= 0.2)))) k.cls = '#';
	else if (arm[0] >= 0.2 && arm[1] <= 0.15 && one(2) && std::min(arm[2], arm[3]) <= 0.15 && k.turn > 0.1 && !wide) k.cls = 'n';
	else if (arm[0] >= 0.25 && arm[1] <= 0.15 && !wide && (dn <= 0.15 || (arm[0] > 1.3 * dn && k.turn <= 0.1))) k.cls = 'b';
	return k;
}

} // namespace e2
