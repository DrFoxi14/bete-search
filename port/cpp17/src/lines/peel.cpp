// IDSR · port C++17 · lines.js §11 peelPass („decojire”: linii ascunse sub alte linii), 1:1 cu JS. Stratul 1.
#pragma STDC FP_CONTRACT OFF

#include <unordered_map>
#include <unordered_set>

#include "lines.hpp"

namespace lines {

std::vector<LineP> peelPass(const F32& gray, int w, int h, const std::vector<LineP>& lines, const Opts& o, double noise, const InkModel* model) {
	std::vector<LineP> none;
	F32 res = gray; std::vector<uint8_t> peeled((size_t)w * h, 0); F32 occTh((size_t)w * h);
	auto paperAt = [&](double x, double y) -> double { return model ? model->Pat(x, y) : 1; };
	auto darkness = [&](double I, double x, double y, bool dk) { const double P = paperAt(x, y); return dk ? P - I : I - (1 - P); };
	if (!o.peel || o.innerDetail) return none;
	auto bil = [&](double x, double y) { return bilinear(gray, w, h, x, y); };
	bool any = false;
	std::vector<double> occList;
	for (const auto& Lp : lines) {
		const Line& L = *Lp;
		if (L.type != "straight" || L.polarity == "edge" || L.length < js::max2(3 * PX, 4 * U(L.thickness))) continue;
		const bool dark = L.polarity != "light"; const double c = js::max2(0.05, js::orv(L.contrast, 0.3)), th = U(L.thickness);
		const double x1 = L.seg.x1, y1 = L.seg.y1, x2 = L.seg.x2, y2 = L.seg.y2, len = js::hypot(x2 - x1, y2 - y1);
		if (len < PX) continue;
		const double ux = (x2 - x1) / len, uy = (y2 - y1) / len, nx = -uy, ny = ux, hw = th / 2 + 0.9 * PX, so = th / 2 + PX;
		const double st = 0.5 * PX; const int nT = (int)js::floor(len / st) + 1;
		std::vector<uint8_t> vis(nT, 0); F32 papers(nT), sAs(nT), sBs(nT);
		for (int k = 0; k < nT; k++) {
			const double cx = x1 + ux * k * st, cy = y1 + uy * k * st;
			sAs[k] = bil(cx + nx * so, cy + ny * so); sBs[k] = bil(cx - nx * so, cy - ny * so);
		}
		std::vector<double> sideBest(nT);
		for (int k = 0; k < nT; k++) sideBest[k] = dark ? js::max2(sAs[k], sBs[k]) : js::min2(sAs[k], sBs[k]);
		const double paperRef = percentile(sideBest, dark ? 0.9 : 0.1);
		for (int k = 0; k < nT; k++) {
			papers[k] = paperRef;
			vis[k] = dark ? (js::min2(sAs[k], sBs[k]) >= paperRef - 0.35 * c ? 1 : 0) : (js::max2(sAs[k], sBs[k]) <= paperRef + 0.35 * c ? 1 : 0);
		}
		const double minRun = js::max2(3 * PX, th);
		for (int k = 0; k < nT; k++) {
			if (!vis[k]) continue;
			int a = k, b = k;
			while (a > 0 && vis[a - 1]) a--;
			while (b < nT - 1 && vis[b + 1]) b++;
			if ((b - a + 1) * st < minRun) { k = b; continue; }
			for (int j = a; j <= b; j++) vis[j] = 2;
			k = b;
		}
		bool used = false;
		for (int k = 0; k < nT; k++) {
			if (vis[k] != 2) continue;
			const double t = k * st, cx = x1 + ux * t, cy = y1 + uy * t, paper = papers[k];
			for (double q = -hw; q <= hw + 1e-9; q += st) {
				const double px = js::round(cx + nx * q), py = js::round(cy + ny * q);
				if (px < 0 || py < 0 || px >= w || py >= h) continue;
				const size_t kk = (size_t)(py * w + px);
				res[kk] = paper; peeled[kk] = 1; if (th > occTh[kk]) occTh[kk] = th; any = true; used = true;
			}
		}
		if (used) occList.push_back(th);
	}
	if (!any) return none;
	const int RN = (int)(2 * PX);
	F32 nearTh((size_t)w * h), tmp((size_t)w * h);
	for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
		double m = 0; for (int d = -RN; d <= RN; d++) { const int xx = x + d; if (xx >= 0 && xx < w && occTh[(size_t)y * w + xx] > m) m = occTh[(size_t)y * w + xx]; }
		tmp[(size_t)y * w + x] = m;
	}
	for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
		double m = 0; for (int d = -RN; d <= RN; d++) { const int yy = y + d; if (yy >= 0 && yy < h && tmp[(size_t)yy * w + x] > m) m = tmp[(size_t)yy * w + x]; }
		nearTh[(size_t)y * w + x] = m;
	}
	const double inkThr = 0.6;
	size_t nLight = 0; for (const auto& L : lines) if (L->polarity == "light") nLight++;
	const bool lightMode = lines.size() && (double)nLight > lines.size() / 2.0;
	auto isInk = [&](size_t k) -> bool {
		if (model) {
			const int x = (int)(k % w), y = js::toInt32((double)k / w); const double P = model->Pat(x, y);
			if (P - model->Q < model->minC) return false;
			return (model->dark ? (double)res[k] : 1 - res[k]) < 0.5 * (P + model->Q);
		}
		return lightMode ? res[k] > 1 - inkThr : res[k] < inkThr;
	};
	const int W2 = w + 2, H2 = h + 2; F32 dtR((size_t)W2 * H2);
	chamferDT(W2, H2, [&](int i) { const int x = (i % W2) - 1, y = js::toInt32((double)i / W2) - 1; return x >= 0 && y >= 0 && x < w && y < h && !peeled[(size_t)y * w + x] && isInk((size_t)y * w + x); }, dtR);
	auto dtAt = [&](int x, int y) -> double { return dtR[(size_t)(y + 1) * W2 + x + 1]; };
	const int C = (int)js::max2(8 * PX, js::round(10 * median(occList))), gw = (int)js::ceil((double)w / C), gh = (int)js::ceil((double)h / C);
	std::vector<uint8_t> cell((size_t)gw * gh, 0);
	F32 cellTh((size_t)gw * gh), cellTx((size_t)gw * gh); cellTh.fill(js::INF);
	for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
		const size_t k = (size_t)y * w + x;
		if (peeled[k]) continue;
		const double d = dtAt(x, y);
		if (d < 1.5 * PX) continue;
		const size_t ci = (size_t)js::floor((double)y / C) * gw + (size_t)js::floor((double)x / C); const double tn = nearTh[k];
		if (tn > 0 && d >= js::max2(1.5 * PX, 0.8 * tn)) {
			cell[ci] = 2;
			if (tn < cellTh[ci]) cellTh[ci] = tn;
			if (tn > cellTx[ci]) cellTx[ci] = tn;
		} else if (!cell[ci]) cell[ci] = 1;
	}
	struct Box { int bx0, by0, bx1, by1; double minW, maxW; };
	std::vector<uint8_t> seen((size_t)gw * gh, 0); std::vector<Box> boxes;
	for (int i = 0; i < gw * gh; i++) {
		if (cell[i] != 2 || seen[i]) continue;
		double x0 = js::INF, y0 = js::INF, x1 = -1, y1 = -1, tMin = js::INF, tMax = 0;
		std::vector<int> st{i}; seen[i] = 1;
		while (st.size()) {
			const int j = st.back(); st.pop_back(); const int cx = j % gw, cy = js::toInt32((double)j / gw);
			x0 = js::min2(x0, cx); y0 = js::min2(y0, cy); x1 = js::max2(x1, cx); y1 = js::max2(y1, cy);
			if (cell[j] == 2) { tMin = js::min2(tMin, cellTh[j]); tMax = js::max2(tMax, cellTx[j]); }
			for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
				const int ax = cx + dx, ay = cy + dy, a = ay * gw + ax;
				if (ax >= 0 && ay >= 0 && ax < gw && ay < gh && cell[a] && !seen[a]) { seen[a] = 1; st.push_back(a); }
			}
		}
		const double minW = js::max2(o.minWidth, 1.6 * tMin), maxW = js::max2(minW, js::min2(o.maxWidth, 8 * tMax));
		const double M = js::ceil(1.2 * maxW + 2 * PX);
		boxes.push_back(Box{(int)js::max2(0, x0 * C - M), (int)js::max2(0, y0 * C - M), (int)js::min2(w, (x1 + 1) * C + M), (int)js::min2(h, (y1 + 1) * C + M), minW, maxW});
	}
	std::vector<LineP> extra;
	for (const Box& B : boxes) {
		const int bx0 = B.bx0, by0 = B.by0, bx1 = B.bx1, by1 = B.by1; const double minW = B.minW;
		const int cw = bx1 - bx0, ch = by1 - by0;
		Opts o2 = o; o2.peel = false; o2.hasFixedNoise = true; o2.fixedNoise = js::orv(noise, 0); o2.gapRatio = 0; o2.minWidth = B.minW; o2.maxWidth = B.maxW;
		F32 sub((size_t)cw * ch);
		for (int y = 0; y < ch; y++) for (int x = 0; x < cw; x++) sub.v[(size_t)y * cw + x] = res.v[(size_t)(by0 + y) * w + bx0 + x];
		Det det = detectStage(sub, cw, ch, o2);
		GroupRes r = groupStage(sub, cw, ch, det, o2);
		for (const auto& Lp : r.lines) {
			Line& L = *Lp;
			if (L.type != "straight" || L.thickness < minW || L.gaps > 0 || L.length < o.minAspect * L.thickness) continue;
			{
				const Seg sg = L.seg; const double ll = js::orv(js::hypot(sg.x2 - sg.x1, sg.y2 - sg.y1), 1), ux = (sg.x2 - sg.x1) / ll, uy = (sg.y2 - sg.y1) / ll;
				const double so2 = L.thickness / 2 + 1.2 * PX; const bool dk = L.polarity != "light"; const double cc = js::max2(0.05, js::orv(L.contrast, 0.3));
				double vs = 0; int nt = 0;
				for (double t = 0.5; t < ll; t += 1) {
					const double px = sg.x1 + bx0 + ux * t, py = sg.y1 + by0 + uy * t;
					const double a = bil(px - uy * so2, py + ux * so2), b = bil(px + uy * so2, py - ux * so2);
					const double paperA = darkness(a, px, py, dk), paperB = darkness(b, px, py, dk);
					const bool wa = paperA < 0.35 * cc, wb = paperB < 0.35 * cc;
					vs += wa && wb ? 1 : wa || wb ? 0.5 : 0; nt++;
				}
				if (nt && vs < 0.5 * nt) continue;
				std::vector<double> wsamp, cent; const double R = L.thickness / 2 + 1.5 * PX;
				for (double t = 0.5; t < ll; t += 1) {
					const double px = sg.x1 + bx0 + ux * t, py = sg.y1 + by0 + uy * t, I0 = bil(px, py);
					cent.push_back(darkness(I0, px, py, dk));
					double a = 0;
					for (double q = -R; q <= R + 1e-9; q += 0.5) { const double I = bil(px - uy * q, py + ux * q); a += js::max2(0, darkness(I, px, py, dk)) * 0.5; }
					wsamp.push_back(a);
				}
				const double c0 = js::max2(0.05, percentile(cent, 0.9));
				for (auto& v : wsamp) v /= c0;
				if (wsamp.size() && median(wsamp) < 0.7 * L.thickness) continue;
				if (wsamp.size() >= 5) {
					const size_t a0 = (size_t)js::floor(0.2 * wsamp.size()), a1 = (size_t)js::ceil(0.8 * wsamp.size());
					std::vector<double> mid(wsamp.begin() + a0, wsamp.begin() + std::min(a1, wsamp.size()));
					if (js::minOf(mid) < 0.6 * median(wsamp)) continue;
				}
				if (ll < 3 * L.thickness && L.thickness >= 3 * PX) {
					auto inkO = [&](double x, double y) { return darkness(bil(x, y), x, y, dk) / c0; };
					const double sgx = sg.x1 + bx0, sgy = sg.y1 + by0;
					if (taperRatio(inkO, sgx, sgy, sgx + ux * ll, sgy + uy * ll, L.thickness) < 0.9) continue;
				}
				{
					const double Rm = 1.5 * L.thickness + 2 * PX;
					std::vector<std::pair<double, double>> sides[2];
					for (double t = 0.1 * ll; t <= 0.9 * ll + 1e-9; t += PX) {
						const double px = sg.x1 + bx0 + ux * t, py = sg.y1 + by0 + uy * t;
						for (int si = 0; si < 2; si++) {
							const int sgn = si == 0 ? 1 : -1;
							bool has = false; double e = 0;
							for (double q = 0; q <= Rm; q += 0.25 * PX) { const double I = bilinear(res, w, h, px - sgn * uy * q, py + sgn * ux * q); if (darkness(I, px, py, dk) < 0.5 * c0) { e = q; has = true; break; } }
							if (has) sides[si].emplace_back(t, e);
						}
					}
					bool bad = false;
					for (const auto& sd : sides) {
						if (sd.size() < 5) continue;
						double mt = 0, me = 0; for (const auto& te : sd) { mt += te.first; me += te.second; } mt /= sd.size(); me /= sd.size();
						double stt = 0, ste = 0; for (const auto& te : sd) { const double dt = te.first - mt; stt += dt * dt; ste += (te.first - mt) * (te.second - me); }
						const double k = stt > 0 ? ste / stt : 0;
						std::vector<double> rr; for (const auto& te : sd) rr.push_back(js::abs(te.second - me - k * (te.first - mt)));
						if (1.4826 * median(rr) > js::max2(0.5 * PX, 0.06 * L.thickness)) bad = true;
					}
					if (bad) continue;
				}
			}
			bool touches = false;
			for (const auto& p : L.points) { const double x = p[0], y = p[1]; if ((x < 1.5 * PX && bx0 > 0) || (y < 1.5 * PX && by0 > 0) || (x > cw - 2.5 * PX && bx1 < w) || (y > ch - 2.5 * PX && by1 < h)) { touches = true; break; } }
			if (touches) continue;
			for (auto& p : L.points) { p[0] = p[0] + bx0; p[1] = p[1] + by0; }
			L.seg = Seg{L.seg.x1 + bx0, L.seg.y1 + by0, L.seg.x2 + bx0, L.seg.y2 + by0};
			if (L.hasCircle) { L.circle.cx = L.circle.cx + bx0; L.circle.cy = L.circle.cy + by0; }
			L.hidden = true;
			extra.push_back(Lp);
		}
	}
	// dubluri față de prima trecere
	const double GC = 32;
	std::unordered_map<int64_t, std::vector<size_t>> grid;
	for (size_t li = 0; li < lines.size(); li++) {
		std::unordered_set<int64_t> seen2;
		for (const auto& p : lines[li]->points) {
			const int64_t key = js::key2(js::floor(p[0] / GC), js::floor(p[1] / GC));
			if (seen2.count(key)) continue; seen2.insert(key);
			grid[key].push_back(li);
		}
	}
	auto dSeg = [](const Line& L, double x, double y) {
		if (L.type == "straight") return distToSeg(x, y, L.seg.x1, L.seg.y1, L.seg.x2, L.seg.y2);
		double b = js::INF; const auto& q = L.points;
		for (size_t k = 1; k < q.size(); k++) b = js::min2(b, distToSeg(x, y, q[k - 1][0], q[k - 1][1], q[k][0], q[k][1]));
		return b;
	};
	std::vector<LineP> out;
	for (const auto& Np : extra) {
		const Line& N = *Np;
		std::vector<size_t> cand; std::unordered_set<size_t> cs;
		for (const auto& p : N.points) { auto f = grid.find(js::key2(js::floor(p[0] / GC), js::floor(p[1] / GC))); if (f == grid.end()) continue; for (size_t li : f->second) if (!cs.count(li)) { cs.insert(li); cand.push_back(li); } }
		bool keep = true;
		for (size_t li : cand) {
			const Line& M = *lines[li];
			if (js::max2(M.thickness, N.thickness) > 1.6 * js::max2(0.5, js::min2(M.thickness, N.thickness))) continue;
			if (M.type == "straight" && N.type == "straight") {
				double da = js::mod(js::abs(M.angle - N.angle), 180); da = js::min2(da, 180 - da);
				if (da > 8) continue;
			}
			const double tol = js::max2(1, 0.5 * js::max2(M.thickness, N.thickness)) + 0.75;
			size_t onIt = 0; for (const auto& p : N.points) if (dSeg(M, p[0], p[1]) <= tol) onIt++;
			if ((double)onIt >= 0.6 * N.points.size()) { keep = false; break; }
		}
		if (keep) out.push_back(Np);
	}
	return out;
}

} // namespace lines
