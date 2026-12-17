// IDSR · port C++17 · lines.js §3a–§6 + detectStage / validate / thresholds (calea DEFAULTS: mode 'lines',
// polarity 'auto'), 1:1 cu JS. Stratul 1: numai puncte de cerneală.
#pragma STDC FP_CONTRACT OFF

#include "lines.hpp"

namespace lines {

namespace {

// ------------------------------------------------------------------ acumulatorul pe două straturi
struct Coarse { double S, x, y, nx, ny, sig; int d, pol, kind; double nz; };
struct Acc {
	F32 S, x, y, nx, ny, sig, nz;
	std::vector<uint8_t> d, kind;
	std::vector<int8_t> pol;
	js::OMap<int, Coarse> coarse;
	explicit Acc(size_t N) : S(N), x(N), y(N), nx(N), ny(N), sig(N), nz(N), d(N, 0), kind(N, 0), pol(N, 0) {}
};
void accPut(Acc& acc, int w, int h, double X, double Y, double nx, double ny, double S, double sig, int d, int pol, int kind, double nz) {
	const double px = js::round(X), py = js::round(Y);
	if (px < 0 || py < 0 || px >= w || py >= h) return;
	const int k = (int)(py * w + px);
	if (d > 1) {
		const Coarse* c = acc.coarse.get(k);
		if (c && S <= c->S) return;
		acc.coarse.set(k, Coarse{S, X, Y, nx, ny, sig, d, pol, kind, nz});
		return;
	}
	if (S <= (double)acc.S[k]) return;
	acc.S[k] = S; acc.x[k] = X; acc.y[k] = Y; acc.nx[k] = nx; acc.ny[k] = ny;
	acc.sig[k] = sig; acc.d[k] = js::toUint8(d); acc.pol[k] = js::toInt8(pol); acc.kind[k] = js::toUint8(kind); acc.nz[k] = nz;
}

double kernelNoiseGain(const F32& a, const F32& b) {
	double sa = 0, sb = 0;
	for (size_t i = 0; i < a.size(); i++) { const double v = a[i]; sa += v * v; }
	for (size_t i = 0; i < b.size(); i++) { const double v = b[i]; sb += v * v; }
	return js::sqrt(sa * sb);
}

struct Ridge { int p = 0; double S = 0, nx = 0, ny = 0, ev = 0, iso = 0, ox = 0, oy = 0; };

void scanRidgeScale(const F32& gray, int w, int h, double sigma, int polMode, double thrLow, Acc& acc, std::vector<std::vector<float>>& buf, double noiseSigma, double noiseLow) {
	const int d = sigma >= 3.5 ? (int)js::max2(1, js::floor(sigma / 1.75)) : 1;
	const F32* img = &gray; int W = w, H = h;
	BoxDown bd;
	if (d > 1) { bd = boxDown(gray, w, h, d); img = &bd.img; W = bd.W; H = bd.H; }
	const double sd = sigma / d;
	const double se = js::sqrt(js::max2(0.36, sd * sd - (d > 1 ? 1.0 / 12 : 0)));
	const Kernels K = makeKernels(se);
	float *tG = buf[0].data(), *t1 = buf[1].data(), *t2 = buf[2].data();
	float *rx = buf[3].data(), *ry = buf[4].data();
	float *rxx = buf[5].data(), *rxy = buf[6].data(), *ryy = buf[7].data();
	convX3(*img, W, H, K, tG, t1, t2);
	convY5(tG, t1, t2, W, H, K, rx, ry, rxx, rxy, ryy);
	const double s2 = se * se, half = (d - 1) * 0.5;
	const double nz = (s2 * kernelNoiseGain(K.k2, K.g) / d) * noiseSigma;
	thrLow = js::max2(thrLow, noiseLow * nz);
	Ridge R, Rn;
	auto ridgeAt = [&](size_t i, Ridge& out) -> bool {
		const double a = rxx[i], b = rxy[i], c = ryy[i];
		const double m = (a + c) * 0.5, q = js::sqrt((a - c) * (a - c) * 0.25 + b * b);
		const double l1 = m + q, l2 = m - q;
		int p;
		if (polMode == 1) p = 1; else if (polMode == -1) p = -1; else p = l1 >= -l2 ? 1 : -1;
		const double lam = p == 1 ? l1 : -l2, lamT = p == 1 ? l2 : -l1, ev = p == 1 ? l1 : l2;
		const double S = s2 * lam;
		if (S < thrLow) return false;
		double nx, ny;
		const double ax = b, ay = ev - a, bx = ev - c, by = b;
		if (ax * ax + ay * ay >= bx * bx + by * by) { nx = ax; ny = ay; } else { nx = bx; ny = by; }
		double nn = js::hypot(nx, ny);
		if (nn < 1e-12) { if (js::abs(a - ev) <= js::abs(c - ev)) { nx = 1; ny = 0; } else { nx = 0; ny = 1; } nn = 1; }
		nx /= nn; ny /= nn;
		const double t = -((double)rx[i] * nx + (double)ry[i] * ny) / ev;
		out.p = p; out.S = S; out.nx = nx; out.ny = ny; out.ev = ev; out.iso = lamT / lam; out.ox = t * nx; out.oy = t * ny;
		return true;
	};
	auto inPix = [](const Ridge& r) { return !(r.ox > 0.5 || r.ox < -0.5 || r.oy > 0.5 || r.oy < -0.5); };
	const double AXIS = js::cos(3 * DEG);
	for (int v = 1; v < H - 1; v++) {
		for (int u = 1; u < W - 1; u++) {
			const size_t i = (size_t)v * W + u;
			if (!ridgeAt(i, R)) continue;
			const Ridge& r = R;
			const int p = r.p; const double S = r.S, nx = r.nx, ny = r.ny, iso = r.iso;
			const double a = rxx[i], b = rxy[i], c = ryy[i];
			if (iso <= 0.55) {
				if (inPix(r)) { accPut(acc, w, h, (u + r.ox) * d + half, (v + r.oy) * d + half, nx, ny, S, sigma, d, p, 0, nz); continue; }
				if (js::abs(r.ox) > 1 || js::abs(r.oy) > 1 || js::max2(js::abs(nx), js::abs(ny)) < AXIS) continue;
				const int ex = r.ox > 0.5 ? 1 : r.ox < -0.5 ? -1 : 0, ey = r.oy > 0.5 ? 1 : r.oy < -0.5 ? -1 : 0;
				const int uj = u + ex, vj = v + ey; if (uj < 1 || vj < 1 || uj >= W - 1 || vj >= H - 1) continue;
				const size_t j = (size_t)vj * W + uj; if (j < i) continue;
				if (!ridgeAt(j, Rn)) continue;
				const Ridge& rj = Rn;
				if (rj.p != p || rj.iso > 0.55 || inPix(rj) || js::abs(rj.nx * nx + rj.ny * ny) < 0.9) continue;
				if (rj.ox * ex + rj.oy * ey > -0.5 || js::abs(rj.ox) > 1 || js::abs(rj.oy) > 1) continue;
				const double gi = (double)rx[i] * nx + (double)ry[i] * ny, gj = (double)rx[j] * nx + (double)ry[j] * ny;
				if (!(gi * gj < 0)) continue;
				const double sc = gi / (gi - gj);
				const double Sm = js::min2(S, rj.S);
				accPut(acc, w, h, (u + sc * ex) * d + half, (v + sc * ey) * d + half, nx, ny, Sm, sigma, d, p, 0, nz);
			} else {
				const double det = a * c - b * b;
				if (js::abs(det) < 1e-12) continue;
				const double dx = -(c * (double)rx[i] - b * (double)ry[i]) / det, dy = -(a * (double)ry[i] - b * (double)rx[i]) / det;
				if (!(dx > 0.5 || dx < -0.5 || dy > 0.5 || dy < -0.5)) { accPut(acc, w, h, (u + dx) * d + half, (v + dy) * d + half, nx, ny, S, sigma, d, p, 1, nz); continue; }
				if (js::abs(dx) > 1 || js::abs(dy) > 1) continue;
				const double u0 = js::floor(u + dx), v0 = js::floor(v + dy);
				if (u0 != u || v0 != v || u0 + 1 >= W - 1 || v0 + 1 >= H - 1) continue;
				bool own = false;
				const size_t ks[3] = {i + 1, i + W, i + W + 1};
				for (size_t k : ks) {
					const double a2 = rxx[k], b2 = rxy[k], c2 = ryy[k], dt2 = a2 * c2 - b2 * b2; if (js::abs(dt2) < 1e-12) continue;
					const double ddx = -(c2 * (double)rx[k] - b2 * (double)ry[k]) / dt2, ddy = -(a2 * (double)ry[k] - b2 * (double)rx[k]) / dt2;
					if (!(ddx > 0.5 || ddx < -0.5 || ddy > 0.5 || ddy < -0.5)) { own = true; break; }
				}
				if (!own) accPut(acc, w, h, (u + dx) * d + half, (v + dy) * d + half, nx, ny, S, sigma, d, p, 1, nz);
			}
		}
	}
}

// ------------------------------------------------------------------ 4. strângerea punctelor
void collect(const Acc& acc, int w, int h, double thrLow, PointsP& P, GridG& G) {
	std::vector<int> pix;
	for (int k = 0; k < w * h; k++) if (acc.S[k] >= thrLow) pix.push_back(k);
	std::vector<const std::pair<int, Coarse>*> coarse;
	for (const auto& kc : acc.coarse.items) if (kc.second.S >= thrLow) coarse.push_back(&kc);
	const int nF = (int)pix.size(), n = nF + (int)coarse.size();
	P.n = n; P.pix.assign(n, 0); P.layer.assign(n, 0);
	P.x = F32(n); P.y = F32(n); P.nx = F32(n); P.ny = F32(n); P.S = F32(n); P.sig = F32(n);
	P.d.assign(n, 0); P.pol.assign(n, 0); P.kind.assign(n, 0); P.nz = F32(n);
	G.w = w; G.h = h; G.maps[0].assign((size_t)w * h, -1); G.maps[1].assign((size_t)w * h, -1);
	for (int i = 0; i < nF; i++) {
		const int k = pix[i];
		P.pix[i] = k;
		P.x.v[i] = acc.x.v[k]; P.y.v[i] = acc.y.v[k]; P.nx.v[i] = acc.nx.v[k]; P.ny.v[i] = acc.ny.v[k];
		P.S.v[i] = acc.S.v[k]; P.sig.v[i] = acc.sig.v[k]; P.d[i] = acc.d[k]; P.pol[i] = acc.pol[k]; P.kind[i] = acc.kind[k];
		P.nz.v[i] = acc.nz.v[k]; G.maps[0][k] = i;
	}
	for (size_t j = 0; j < coarse.size(); j++) {
		const int i = nF + (int)j, k = coarse[j]->first; const Coarse& c = coarse[j]->second;
		P.pix[i] = k; P.layer[i] = 1;
		P.x[i] = c.x; P.y[i] = c.y; P.nx[i] = c.nx; P.ny[i] = c.ny; P.S[i] = c.S; P.sig[i] = c.sig;
		P.d[i] = js::toUint8(c.d); P.pol[i] = js::toInt8(c.pol); P.kind[i] = js::toUint8(c.kind); P.nz[i] = c.nz; G.maps[1][k] = i;
	}
}

int suppress(PointsP& P, GridG& G, int w, int h, const Opts& o) {
	auto& maps = G.maps;
	const double inner = o.innerDetail ? 2.5 : 1, cos30 = js::cos(30 * DEG), cos20 = js::cos(20 * DEG);
	F32 Wrob(P.n);
	for (int i = 0; i < P.n; i++) {
		if (!isAlive(P, G, i) || !(P.c[i] > 0)) continue;
		double m = P.A[i] / P.c[i];
		const int cx = (int)js::round(P.x[i]), cy = (int)js::round(P.y[i]), Rw = (int)js::ceil(js::max2(2 * PX, 2.5 * P.sig[i]));
		for (int yy = std::max(0, cy - Rw); yy <= std::min(h - 1, cy + Rw); yy++)
			for (int xx = std::max(0, cx - Rw); xx <= std::min(w - 1, cx + Rw); xx++) {
				const int j = maps[P.layer[i]][(size_t)yy * w + xx];
				if (j < 0 || j == i || !(P.c[j] > 0) || js::abs(P.nx[j] * P.nx[i] + P.ny[j] * P.ny[i]) < cos20) continue;
				const double dx = P.x[j] - P.x[i], dy = P.y[j] - P.y[i];
				if (js::abs(dx * P.nx[i] + dy * P.ny[i]) > js::max2(0.75 * PX, 0.3 * P.sig[i])) continue;
				m = js::min2(m, P.A[j] / P.c[j]);
			}
		Wrob[i] = m;
	}
	std::vector<int> order(P.n);
	for (int i = 0; i < P.n; i++) order[i] = i;
	js::sortBy(order, [&](int a, int b) { return (double)P.S[b] - (double)P.S[a]; });
	std::vector<uint8_t> dead(P.n, 0);
	const double cos25 = js::cos(25 * DEG);
	for (int i = 0; i < P.n; i++) if (!isAlive(P, G, i)) dead[i] = 1;
	for (int i : order) {
		if (dead[i]) continue;
		const double sx = P.x[i], sy = P.y[i], s = P.sig[i], Si = P.S[i];
		const int cx = (int)js::round(sx), cy = (int)js::round(sy);
		if (P.kind[i] == 1) {
			// 2c: nucleul blobului e numai scara lui proprie (1.2·s), fără marja absolută de +PX care înghițea brațele
			// trăsăturilor ce trec prin el la DPI mic; raza de influență (Rrad) și reach rămân neschimbate (vezi raportul 2c)
			const double Rcore = 1.2 * s, Rrad = 6 * s + 2 * PX; const int R = (int)js::ceil(Rrad);
			for (int yy = std::max(0, cy - R); yy <= std::min(h - 1, cy + R); yy++) {
				for (int xx = std::max(0, cx - R); xx <= std::min(w - 1, cx + R); xx++) for (int mi = 0; mi < 2; mi++) {
					const int j = maps[mi][(size_t)yy * w + xx];
					if (j < 0 || j == i || dead[j] || P.S[j] >= Si || P.pol[j] != P.pol[i]) continue;
					const double dx = P.x[j] - sx, dy = P.y[j] - sy, dist = js::hypot(dx, dy);
					if (dist <= Rcore) { dead[j] = 1; continue; }
					const double reach = 1.5 * js::hypot(P.sig[j], s) + PX;
					if (dist <= js::min2(Rrad, reach) && P.kind[j] == 0) {
						const double c = js::abs(-P.ny[j] * dx + P.nx[j] * dy) / dist;
						if (c > cos25) dead[j] = 1;
					}
				}
			}
		} else {
			const double Wm = Wrob[i];
			const double hwScale = 1.2 * s + 0.5, hwReal = Wm > 0 ? js::min2(hwScale, 0.5 * Wm + 0.25) : hwScale;
			const double hw = inner > 1 ? hwScale : hwReal, along = js::max2(1, 0.75 * P.d[i]);
			const int R = (int)js::ceil(js::max2(hw, along) + 0.5); const double nx = P.nx[i], ny = P.ny[i];
			for (int yy = std::max(0, cy - R); yy <= std::min(h - 1, cy + R); yy++) {
				for (int xx = std::max(0, cx - R); xx <= std::min(w - 1, cx + R); xx++) for (int mi = 0; mi < 2; mi++) {
					const int j = maps[mi][(size_t)yy * w + xx];
					if (j < 0 || j == i || dead[j] || P.sig[j] > s) continue;
					if (P.hasStriped && P.striped[i] && P.d[j] == 1) continue;
					if (P.S[j] >= Si && (inner == 1 || P.S[j] >= inner * Si || P.sig[j] > 0.5 * s ||
						js::abs(P.nx[j] * nx + P.ny[j] * ny) < cos30)) continue;
					const double dx = P.x[j] - sx, dy = P.y[j] - sy;
					const double dn = js::abs(dx * nx + dy * ny), dt = js::abs(-dx * ny + dy * nx);
					const double lim = js::abs(P.nx[j] * nx + P.ny[j] * ny) >= cos30 ? hw : hwReal;
					if (dn >= (P.S[j] >= Si ? 0 : 0.75) && dn <= lim && dt <= along) dead[j] = 1;
				}
			}
		}
	}
	int alive = 0;
	for (int i = 0; i < P.n; i++) { if (dead[i]) kill(P, G, i); else if (P.hasStriped && P.striped[i] && isAlive(P, G, i)) kill(P, G, i); else if (isAlive(P, G, i)) alive++; }
	return alive;
}

// ------------------------------------------------------------------ 6. profilul transversal
std::vector<double> _mpV(2 * 321), _mpL(321), _mpR(321);
struct Prof { bool ok = false; double off = 0, A = 0, c = 0, v = 0; bool conv = false; };
Prof measureProfile(const F32& gray, int w, int h, double x, double y, double nx, double ny, double sig, int pol, double searchR = 0.75) {
	const double step = 0.25 * PX, so = js::max2(1.3 * sig + 1.5 * PX, searchR + 2 * PX), R = so + sig + 2 * PX;
	const int nS = (int)js::ceil(R / step);
	if ((size_t)(2 * nS + 1) > _mpV.size()) { _mpV.assign(2 * nS + 1, 0); _mpL.assign(nS + 1, 0); _mpR.assign(nS + 1, 0); }
	std::vector<double>& v = _mpV;
	for (int k = -nS; k <= nS; k++) {
		const double I = bilinear(gray, w, h, x + k * step * nx, y + k * step * ny);
		v[k + nS] = pol >= 0 ? 1 - I : I;
	}
	const int kO = (int)js::ceil(so / step);
	int nL = 0;
	for (int k = kO; k <= nS; k++) { _mpL[nL] = v[nS - k]; _mpR[nL] = v[nS + k]; nL++; }
	const double bgL = percentileN(_mpL.data(), nL, 0.25), bgR = percentileN(_mpR.data(), nL, 0.25);
	auto base = [&](int k) { return bgL + (bgR - bgL) * (k + nS) / (2 * nS); };
	int kc = 0; double vc = -js::INF;
	const int kS = (int)js::round(searchR / step);
	for (int k = -kS; k <= kS; k++) { const double e = v[k + nS] - base(k); if (e > vc) { vc = e; kc = k; } }
	Prof out;
	if (vc <= 0.01) return out;
	auto walk = [&](int dir) {
		double mn = js::INF; int last = kc;
		for (int k = kc; std::abs(k) <= std::min(nS, kO + 4); k += dir) {
			const double e = v[k + nS] - base(k);
			if (e <= 0.04 * vc) return k;
			if (e > mn + 0.12 * vc + 0.01 && std::abs(k - kc) * step > 0.5 * PX) return last;
			if (e < mn) { mn = e; last = k; }
		}
		return last;
	};
	const int kL = walk(-1), kR = walk(1);
	double A = 0, M1 = 0, M2 = 0;
	for (int k = kL; k <= kR; k++) {
		const double e = v[k + nS] - base(k);
		if (e > 0) { const double ks = k * step; A += e * step; M1 += e * step * k * step; M2 += e * step * (ks * ks); }
	}
	if (A <= 0) return out;
	const double off = M1 / A;
	out.ok = true; out.off = off; out.A = A; out.c = vc; out.v = js::max2(0, M2 / A - off * off);
	return out;
}

double bodyContrast(const F32& gray, int w, int h, double x, double y, double nx, double ny, double W, int pol, double frac = 0.4) {
	const double hw = js::max2(0.75 * PX, frac * W), o1 = 0.5 * W + PX, o2 = o1 + js::max2(2 * PX, 0.25 * W), st = js::max2(0.25 * PX, hw / 12);
	double b = 0, f = 0; int nb = 0, nf = 0;
	for (double s = -o2; s <= o2 + 1e-9; s += st) {
		const double a = js::abs(s);
		if (a > hw && a < o1) continue;
		const double I = bilinear(gray, w, h, x + s * nx, y + s * ny), v = pol >= 0 ? 1 - I : I;
		if (a <= hw) { b += v; nb++; } else { f += v; nf++; }
	}
	return nb && nf ? b / nb - f / nf : 0;
}

} // namespace

Blob measureBlob(const F32& gray, int w, int h, double x, double y, double sig, int pol) {
	Blob out;
	const double r = 1.3 * sig + 1.5 * PX, r2 = r + 2 * PX;
	std::vector<double> ring;
	const int x0 = (int)js::max2(0, js::floor(x - r2)), x1 = (int)js::min2(w - 1, js::ceil(x + r2));
	const int y0 = (int)js::max2(0, js::floor(y - r2)), y1 = (int)js::min2(h - 1, js::ceil(y + r2));
	for (int yy = y0; yy <= y1; yy++) for (int xx = x0; xx <= x1; xx++) {
		const double dd = js::hypot(xx - x, yy - y);
		if (dd >= r && dd <= r2) ring.push_back(pol >= 0 ? 1 - gray[(size_t)yy * w + xx] : gray[(size_t)yy * w + xx]);
	}
	const double bg = median(ring);
	double A = 0, mx = 0, my = 0, top = 0, sxx = 0, syy = 0, sxy = 0;
	for (int yy = y0; yy <= y1; yy++) for (int xx = x0; xx <= x1; xx++) {
		if (js::hypot(xx - x, yy - y) >= r) continue;
		const double e = (pol >= 0 ? 1 - gray[(size_t)yy * w + xx] : gray[(size_t)yy * w + xx]) - bg;
		if (e > 0) { A += e; mx += e * xx; my += e * yy; sxx += e * xx * xx; syy += e * yy * yy; sxy += e * xx * yy; if (e > top) top = e; }
	}
	if (A <= 0 || top < 0.02) return out;
	const double cx = mx / A, cy = my / A, vxx = sxx / A - cx * cx + 1.0 / 12, vyy = syy / A - cy * cy + 1.0 / 12, vxy = sxy / A - cx * cy;
	const double tr = vxx + vyy, rt = js::hypot(vxx - vyy, 2 * vxy), l2 = js::max2(1e-9, (tr - rt) / 2);
	out.ok = true; out.x = cx; out.y = cy; out.A = A; out.c = top; out.elong = js::sqrt(((tr + rt) / 2) / l2);
	return out;
}

namespace {

void validate(const F32& gray, int w, int h, PointsP& P, GridG& G, const Opts& o) {
	const double cMin = js::max2(0.6 * o.contrast, 2.5 * js::orv(o.noiseSigma, 0));
	std::vector<std::pair<int, BoxDown>> ds;
	auto level = [&](int d) -> const BoxDown& {
		for (auto& e : ds) if (e.first == d) return e.second;
		ds.emplace_back(d, boxDown(gray, w, h, d));
		return ds.back().second;
	};
	for (int i = 0; i < P.n; i++) {
		if (!isAlive(P, G, i)) continue;
		bool ok = false;
		if (P.kind[i] == 0) {
			const int d = P.d[i];
			Prof m = measureProfile(gray, w, h, P.x[i], P.y[i], P.nx[i], P.ny[i], P.sig[i], P.pol[i], d > 1 ? 0.5 * d + 0.75 : 0.75);
			if (d > 1) {
				const BoxDown& L = level(d); const double h2 = (d - 1) / 2.0;
				const Prof md = measureProfile(L.img, L.W, L.H, ((double)P.x[i] - h2) / d, ((double)P.y[i] - h2) / d, P.nx[i], P.ny[i], (double)P.sig[i] / d, P.pol[i]);
				Prof mm;
				if (md.ok) { mm.ok = true; mm.off = md.off * d; mm.A = md.A * d; mm.c = md.c; mm.v = md.v * d * d; }
				const double Wd = mm.ok ? mm.A / mm.c : 0;
				const double bc = mm.ok ? bodyContrast(gray, w, h, P.x[i] + mm.off * P.nx[i], P.y[i] + mm.off * P.ny[i], P.nx[i], P.ny[i], Wd, P.pol[i]) : 0;
				const double cc = mm.ok ? bodyContrast(gray, w, h, P.x[i] + mm.off * P.nx[i], P.y[i] + mm.off * P.ny[i], P.nx[i], P.ny[i], Wd, P.pol[i], 0.15) : 0;
				if (!mm.ok || bc < js::max2(0.5 * cMin, 0.4 * mm.c) || cc < 0.15 * mm.c) { m = Prof(); }
				else if (!(m.ok && m.A >= 0.7 * mm.A)) m = mm;
			}
			if (m.ok && m.c > 0 && m.A / m.c >= 3 * PX) {
				const double Wm = m.A / m.c, cx0 = P.x[i] + m.off * P.nx[i], cy0 = P.y[i] + m.off * P.ny[i];
				const double pa = bilinear(gray, w, h, cx0 + P.nx[i] * (Wm / 2 + 1.5 * PX), cy0 + P.ny[i] * (Wm / 2 + 1.5 * PX));
				const double pb = bilinear(gray, w, h, cx0 - P.nx[i] * (Wm / 2 + 1.5 * PX), cy0 - P.ny[i] * (Wm / 2 + 1.5 * PX));
				const double paper = P.pol[i] >= 0 ? js::max2(pa, pb) : js::min2(pa, pb);
				const double pnx = P.nx[i], pny = P.ny[i]; const int ppol = P.pol[i]; const double mc = m.c;
				auto inkF = [&](double t) { const double I = bilinear(gray, w, h, cx0 + pnx * t, cy0 + pny * t); return (ppol >= 0 ? paper - I : I - paper) / mc; };
				std::vector<double> prof; for (double t = -Wm / 2 + 0.5 * PX; t <= Wm / 2 - 0.5 * PX + 1e-9; t += 0.5 * PX) prof.push_back(inkF(t));
				int gaps = 0; bool seenInk = false, inGap = false;
				for (size_t k = 0; k < prof.size(); k++) {
					if (prof[k] >= 0.6) { if (inGap) gaps++; seenInk = true; inGap = false; }
					else if (prof[k] < 0.3 && seenInk) inGap = true;
				}
				if (gaps >= 1) { if (!P.hasStriped) { P.hasStriped = true; P.striped.assign(P.n, 0); } P.striped[i] = 1; }
			}
			if (m.ok && d == 1 && js::abs(m.off) > 0.75 * PX && js::abs(m.off) <= 1.6 * PX && m.c >= cMin) {
				const double x2 = P.x[i] + m.off * P.nx[i], y2 = P.y[i] + m.off * P.ny[i];
				const Prof m2 = measureProfile(gray, w, h, x2, y2, P.nx[i], P.ny[i], P.sig[i], P.pol[i]);
				if (m2.ok && js::abs(m2.off) <= 0.3 * PX) { Prof mc2; mc2.ok = true; mc2.off = m.off + m2.off; mc2.A = m2.A; mc2.c = m2.c; mc2.v = m2.v; mc2.conv = true; m = mc2; }
			}
			const bool centered = m.ok && (m.conv || js::abs(m.off) <= js::max({0.75 * PX, 0.6 * P.d[i], d > 1 ? 0.3 * m.A / m.c : 0}));
			if (m.ok && m.c >= cMin && centered && m.A / m.c >= 0.3 * P.sig[i] - 0.3) {
				P.x[i] += m.off * P.nx[i]; P.y[i] += m.off * P.ny[i]; P.A[i] = m.A; P.c[i] = m.c; P.v[i] = js::orv(m.v, 0); ok = true;
			} else {
				if (m.ok) P.c[i] = m.c;
			}
		} else {
			const Blob m = measureBlob(gray, w, h, P.x[i], P.y[i], P.sig[i], P.pol[i]);
			if (m.ok && m.c >= cMin && js::hypot(m.x - P.x[i], m.y - P.y[i]) <= js::max2(1.5 * PX, 0.75 * P.sig[i])) {
				P.x[i] = m.x; P.y[i] = m.y; P.A[i] = m.A; P.c[i] = m.c; ok = true;
			}
		}
		if (!ok) kill(P, G, i);
	}
	for (int i = 0; i < P.n; i++) {
		if (!isAlive(P, G, i)) continue;
		const double px = js::round(P.x[i]), py = js::round(P.y[i]);
		if (px < 0 || py < 0 || px >= w || py >= h) continue;
		const int k = (int)(py * w + px); auto& M = G.maps[P.layer[i]];
		if (k == P.pix[i] || M[k] >= 0) continue;
		M[P.pix[i]] = -1; M[k] = i; P.pix[i] = k;
	}
}

} // namespace

void thresholds(Opts& o) {
	const double c = js::max2(0.005, o.contrast);
	const double thrHigh = 0.30 * c;
	o.thrHigh = thrHigh; o.thrLow = 0.5 * thrHigh; o.noiseHigh = 5; o.noiseLow = 3;
}

Det detectStage(const F32& gray, int w, int h, Opts& o) {
	const int N = w * h;
	Acc acc(N);
	NoiseOpts no; no.contrast = o.contrast; no.tile = tileOf(o, w, h, nullptr); no.pol = 0;
	const double noise = o.hasFixedNoise ? o.fixedNoise : o.autoNoise ? estimateNoise(gray, w, h, no) : 0;
	o.noiseSigma = noise;
	std::vector<std::vector<float>> buf(8, std::vector<float>(N, 0.0f));
	Det det;
	std::vector<double> sample;
	for (int i = 0; i < N; i += std::max(1, js::toInt32((double)N / 20000))) sample.push_back(gray[i]);
	const int pol = (o.binaryInk || median(sample) >= 0.5) ? 1 : -1;
	const std::vector<double> scales = scaleList(o.minWidth, o.maxWidth);
	for (double s : scales) scanRidgeScale(gray, w, h, s, pol, o.thrLow, acc, buf, noise, o.noiseLow);
	PointsP& P = det.P; GridG& G = det.G;
	collect(acc, w, h, o.thrLow, P, G);
	P.A = F32(P.n); P.c = F32(P.n); P.v = F32(P.n);
	validate(gray, w, h, P, G, o);
	const int alive = suppress(P, G, w, h, o);
	double psf = 0;
	std::vector<double> vs;
	for (int i = 0; i < P.n; i++) if (P.kind[i] == 0 && P.d[i] == 1 && P.v[i] > 0 && P.c[i] > 0 && isAlive(P, G, i)) {
		const double wa = P.A[i] / P.c[i];
		vs.push_back(P.v[i] - wa * wa / 12);
	}
	if (vs.size() >= 50) psf = js::sqrt(js::max2(0, percentile(vs, 0.5) - PX * PX / 4));
	det.pol = pol; det.scales = scales; det.rawPoints = P.n; det.alivePoints = alive; det.noise = noise; det.psf = psf;
	return det;
}

// ------------------------------------------------------------------ 5. urmărirea (folosită de groupStage)
LinkRes link(PointsP& P, GridG& G, int w, int h, const Opts& o) {
	auto& maps = G.maps;
	LinkRes res;
	std::vector<uint8_t>& used = res.used; used.assign(P.n, 0);
	const double cosTurn = js::cos(o.maxTurn * DEG), cos15 = js::cos(15 * DEG);
	auto lowOf = [&](int i) { return js::max2(o.thrLow, o.noiseLow * P.nz[i]); };
	auto highOf = [&](int i) { return js::max2(o.thrHigh, o.noiseHigh * P.nz[i]); };
	std::vector<int> seeds;
	for (int i = 0; i < P.n; i++) if (isAlive(P, G, i) && P.kind[i] == 0 && P.S[i] >= highOf(i)) seeds.push_back(i);
	js::sortBy(seeds, [&](int a, int b) { return (double)P.S[b] - (double)P.S[a]; });
	auto widOf = [&](int i) -> double { return P.c[i] > 0 ? P.A[i] / P.c[i] : 1; };
	int maxD = 1; for (int i = 0; i < P.n; i++) if (P.d[i] > maxD) maxD = P.d[i];
	const bool edge = o.edge;

	auto follow = [&](int seed, int sgn) {
		std::vector<int> out;
		int cur = seed; double dx = -P.ny[seed] * sgn, dy = P.nx[seed] * sgn;
		double widen = 1;
		std::vector<double> wHist{widOf(seed)}, cHist{(double)P.c[seed]};
		double wRun = wHist[0], cRun = cHist[0];
		std::vector<double> hx{(double)P.x[seed]}, hy{(double)P.y[seed]};
		bool hasFit = false; double fmx = 0, fmy = 0, fux = 0, fuy = 0;
		auto refit = [&]() {
			hasFit = false;
			const size_t n = hx.size(); if (n < 8) return;
			double mx = 0, my = 0; for (size_t k = 0; k < n; k++) { mx += hx[k]; my += hy[k]; } mx /= n; my /= n;
			double sxx = 0, syy = 0, sxy = 0;
			for (size_t k = 0; k < n; k++) { const double a = hx[k] - mx, b = hy[k] - my; sxx += a * a; syy += b * b; sxy += a * b; }
			const double th = 0.5 * js::atan2(2 * sxy, sxx - syy), ux = js::cos(th), uy = js::sin(th);
			double ss = 0; for (size_t k = 0; k < n; k++) { const double dv = -(hx[k] - mx) * uy + (hy[k] - my) * ux; ss += dv * dv; }
			const double span = js::hypot(hx[n - 1] - hx[0], hy[n - 1] - hy[0]);
			if (span >= 4 * U(wRun) && js::sqrt(ss / n) < 0.08 + 0.03 * wRun) { hasFit = true; fmx = mx; fmy = my; fux = ux; fuy = uy; }
		};
		std::vector<std::pair<int, double>> seen;
		for (int guard = 0; guard < 1000000; guard++) {
			const double r = (1.2 * P.d[cur] + 1.5 * PX) * widen; const int R = (int)js::ceil(r);
			const int cx = (int)js::round(P.x[cur]), cy = (int)js::round(P.y[cur]);
			const double latTol = js::max2(0.8 * PX, 0.5 * widOf(cur));
			int best = -1; double bestCost = js::INF;
			seen.clear();
			for (int yy = std::max(0, cy - R); yy <= std::min(h - 1, cy + R); yy++) {
				for (int xx = std::max(0, cx - R); xx <= std::min(w - 1, cx + R); xx++) for (int mi = 0; mi < 2; mi++) {
					const int q = maps[mi][(size_t)yy * w + xx];
					if (q < 0 || q == cur || P.kind[q] != 0 || used[q] == 2) continue;
					if (P.pol[q] != P.pol[cur] || P.S[q] < lowOf(q)) continue;
					const double vx = P.x[q] - P.x[cur], vy = P.y[q] - P.y[cur], dist = js::hypot(vx, vy);
					if (dist > r) continue;
					double c = -P.ny[q] * dx + P.nx[q] * dy;
					if (edge) { if (c <= 0) continue; } else c = js::abs(c);
					const double proj = vx * dx + vy * dy, lat = js::abs(-vx * dy + vy * dx);
					if (!used[q] && c > cos15 && lat < latTol) seen.emplace_back(q, proj);
					if (c < cosTurn || dist < 1e-3 || proj / dist < 0.5) continue;
					if (widen > 1 && (P.d[q] <= P.d[cur] || dist > 1.2 * P.d[q] + 1.5 * PX)) continue;
					if (!edge && (widOf(q) > 1.8 * wRun + 0.6 * PX || widOf(q) < 0.55 * wRun - 0.3 * PX)) continue;
					if (!edge && cRun > 0 && P.c[q] > 0 && (P.c[q] < 0.5 * cRun || P.c[q] > 2 * cRun + 0.05)) continue;
					if (hasFit && js::abs(-(P.x[q] - fmx) * fuy + (P.y[q] - fmy) * fux) > js::max2(0.6 * PX, 0.3 * wRun)) continue;
					const double cost = dist + 2.5 * lat + 6 * (1 - c);
					if (cost < bestCost) { bestCost = cost; best = q; }
				}
			}
			const double pb = best >= 0 ? (P.x[best] - P.x[cur]) * dx + (P.y[best] - P.y[cur]) * dy : 0.6;
			for (const auto& sp : seen) if (sp.first != best && sp.second > -0.6 && sp.second < pb + 0.4) used[sp.first] = 2;
			if (best < 0 && widen == 1 && maxD > 1) { widen = js::min2(2.5, (1.2 * maxD + 1.5 * PX) / (1.2 * P.d[cur] + 1.5 * PX)); if (widen > 1.05) continue; }
			widen = 1;
			if (best < 0 || used[best] == 1) break;
			used[best] = 1; out.push_back(best);
			wHist.push_back(widOf(best)); if (wHist.size() > 15) wHist.erase(wHist.begin());
			wRun = median(wHist);
			if (P.c[best] > 0) { cHist.push_back(P.c[best]); if (cHist.size() > 15) cHist.erase(cHist.begin()); cRun = median(cHist); }
			hx.push_back(P.x[best]); hy.push_back(P.y[best]);
			while (hx.size() > 3 && js::hypot(hx[hx.size() - 1] - hx[0], hy[hy.size() - 1] - hy[0]) > 8 * U(wRun)) { hx.erase(hx.begin()); hy.erase(hy.begin()); }
			refit();
			double tx = -P.ny[best], ty = P.nx[best];
			if (tx * dx + ty * dy < 0) { tx = -tx; ty = -ty; }
			const double sx = 0.55 * dx + 0.45 * tx, sy = 0.55 * dy + 0.45 * ty;
			const double sl = js::orv(js::hypot(sx, sy), 1);
			dx = sx / sl; dy = sy / sl; cur = best;
		}
		return out;
	};

	for (int s : seeds) {
		if (used[s]) continue;
		used[s] = 1;
		std::vector<int> fw = follow(s, 1), bw = follow(s, -1);
		std::reverse(bw.begin(), bw.end());
		bw.push_back(s);
		bw.insert(bw.end(), fw.begin(), fw.end());
		res.chains.push_back(std::move(bw));
	}
	return res;
}

} // namespace lines
