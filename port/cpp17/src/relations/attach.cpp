// IDSR · port C++17 · granița Straturilor 2 / 3 · PROFILUL DE ATAȘAMENTE PE CERNEALĂ (Blocul A; mandatul CLAUDE.md §7).
//
// 1. Liniile pure ale portativelor ies din masca de cerneală: pe fiecare rând modelat (V = a + b·U, cadrul θ), la fiecare
//    pas pe direcția lui, rularea de cerneală pe normală care conține linia se șterge dacă nu e mai groasă decât linia
//    însăși — mediana rulărilor ACELUI rând (auto-calibrată) plus un pas de raster. Ce e mai gros rămâne întreg (un cap,
//    o grindă, o tijă care taie linia). Fâșia rândului (jumătate din grosimea lui + un pas) e ținută minte: o componentă
//    aflată în întregime în ea e rest de linie, nu cerneală de simbol.
// 2. PANGLICA fiecărei trăsături transversale: axa ei (muchiile scheletului, un punct la fiecare pas) îngroșată pe
//    direcția portativului cu jumătate din lățimea ei — mediana rulărilor de cerneală ale trăsăturii pe acea direcție
//    (auto-calibrată pe trăsătură; nicio grosime presupusă, nicio comparație între trăsături). Panglicile își revendică
//    cerneala în ordinea primită; unde două se suprapun, ies din aceeași cerneală (contact DIRECT).
// 3. VECINĂTATEA fiecărui capăt de panglică: discul de ½ S din fața lui — fără ce stă în spatele capătului, de-a lungul
//    corpului trăsăturii (golul de hârtie îngăduit, în orice direcție, între tija scrisă în grabă și
//    ce poartă ea — aceeași mărime ca la regulile prin gol din noteCore; S al portativului, calibrat pe pagină).
// 4. CERNEALA LIBERĂ = cerneala fără linii pure și fără panglici; componentele ei conexe (8 vecini). Pentru fiecare
//    componentă și fiecare panglică atinsă: intervalul lipit de-a lungul panglicii, golul până la ea în vecinătatea
//    fiecărui capăt și cât iese lateral din coarda trăsăturii.
// 5. SONDA: de la fiecare capăt, pe prelungirea axei, cel mult cât lungimea trăsăturii înseși: ce cerneală întâlnește,
//    în ordine (alte panglici, componente libere).
// Invariantul: incidența cernelii de-a lungul trăsăturii și ordinea pe axa ei. Pen Test: o trăsătură scrisă în grabă își
// păstrează ce e prins de ea și la care capăt; nicio lungime, grosime absolută, unghi ori pixel (doar S al portativului,
// grosimea liniei rândului și lățimea trăsăturii înseși, toate măsurate pe pagină). Rotația: totul în cadrul θ.
#pragma STDC FP_CONTRACT OFF

#include "attach.hpp"

#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <map>

namespace relations {

int AttMap::compAt(double x, double y) const {
	if (!ok) return -1;
	const long X = std::lround((x + 0.5) / fx - 0.5), Y = std::lround((y + 0.5) / fy - 0.5);
	if (X < 0 || Y < 0 || X >= w || Y >= h) return -1;
	return lab[(size_t)Y * w + X];
}

int AttMap::runsAt(double U, double V0, double V1, const std::vector<int>& cs) const {
	int c = 0; bool run = false;
	for (double V = V0; V <= V1; V += 1) {
		const long X = std::lround(U * ux - V * uy), Y = std::lround(U * uy + V * ux);
		const bool on = X >= 0 && Y >= 0 && X < w && Y < h && contains(cs, lab[(size_t)Y * w + X]);
		if (on && !run) c++;
		run = on;
	}
	return c;
}

namespace {
// mediana de sus (elementul din mijloc al șirului sortat): o rulare întreagă, nu o medie
double upperMedian(std::vector<double> a) {
	if (a.empty()) return 0;
	std::stable_sort(a.begin(), a.end(), [](double p, double q) { return p - q < 0; });
	return a[a.size() >> 1];
}
} // namespace

AttMap inkAttachments(const lines::InkModel& M, double fx, double fy, const StaffGeom& SG, const Topo& T, const std::vector<int>& order) {
	AttMap A;
	A.fx = fx; A.fy = fy;
	const int W = M.W, H = M.H, w = W - 2, h = H - 2;
	if (w <= 0 || h <= 0 || M.m.size() != (size_t)W * H || SG.staves.empty() || !T.g) return A;
	for (const auto& St : SG.staves) if (St.rows.size() != 5 || !(St.S > 0)) return A;
	A.w = w; A.h = h;
	std::vector<uint8_t> ink((size_t)w * h); // 1 = cerneală, 2 = linie pură de portativ
	for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) ink[(size_t)y * w + x] = M.m[(size_t)(y + 1) * W + x + 1] ? 1 : 0;
	const auto d0 = SG.d0, n0 = SG.n0;
	const double step = std::min(fx, fy);
	auto pxAt = [&](double U, double V) -> long {
		const double x = U * d0[0] + V * n0[0], y = U * d0[1] + V * n0[1];
		const long X = std::lround((x + 0.5) / fx - 0.5), Y = std::lround((y + 0.5) / fy - 0.5);
		return X >= 0 && Y >= 0 && X < w && Y < h ? Y * w + X : -1;
	};
	// 1. liniile pure și fâșiile rândurilor
	std::vector<uint8_t> band((size_t)w * h, 0);
	struct LR { double U, v0; int lo, hi; };
	for (const auto& St : SG.staves) {
		const double t = std::max(step, St.thickness);
		const int tolN = (int)std::ceil(t / step), cap = (int)std::ceil(St.S / step);
		for (const auto& row : St.rows) {
			std::vector<LR> runs;
			std::vector<double> lens;
			for (double U = St.U0; U <= St.U1; U += step) {
				const double V = row.a + row.b * U;
				bool found = false;
				double v0 = V;
				for (int k = 0; k <= tolN && !found; k++) for (int sg : {-1, 1}) {
					if (k == 0 && sg > 0) continue;
					const long q = pxAt(U, V + sg * k * step);
					if (q >= 0 && ink[(size_t)q]) { v0 = V + sg * k * step; found = true; break; }
				}
				if (!found) continue;
				int lo = 0, hi = 0;
				while (hi - lo < cap) { const long q = pxAt(U, v0 + (lo - 1) * step); if (q < 0 || !ink[(size_t)q]) break; lo--; }
				while (hi - lo < cap) { const long q = pxAt(U, v0 + (hi + 1) * step); if (q < 0 || !ink[(size_t)q]) break; hi++; }
				runs.push_back(LR{U, v0, lo, hi});
				lens.push_back(hi - lo + 1);
			}
			if (runs.empty()) continue;
			const double tRow = upperMedian(lens);
			const int hb = (int)std::ceil(tRow / 2) + 1;
			for (const auto& r : runs) {
				if (r.hi - r.lo + 1 <= tRow + 1) for (int k = r.lo; k <= r.hi; k++) { const long q = pxAt(r.U, r.v0 + k * step); if (q >= 0) ink[(size_t)q] = 2; }
				const double V = row.a + row.b * r.U;
				for (int k = -hb; k <= hb; k++) { const long q = pxAt(r.U, V + k * step); if (q >= 0) band[(size_t)q] = 1; }
			}
		}
	}
	// 2. panglicile
	const auto& g = *T.g;
	A.ribOf.assign(T.strokes.size(), -1);
	const int NS = (int)SG.staves.size();
	auto staffOf = [&](double U, double V) {
		int bk = -1; double bs = 0;
		for (int k = 0; k < NS; k++) {
			const GStaff& St = SG.staves[k];
			const double pv = staffPosProv(St, U, V), o = js::max({0, St.U0 - 2 * St.S - U, U - St.U1 - 2 * St.S}) / St.S, sc = js::abs(pv) + 4 * o;
			if (bk < 0 || sc < bs) { bk = k; bs = sc; }
		}
		return bk;
	};
	double dux = d0[0] / fx, duy = d0[1] / fy; // un pas pe direcția portativului, în pixelii de lucru
	{ const double m = std::hypot(dux, duy); if (m > 0) { dux /= m; duy /= m; } }
	A.ux = dux; A.uy = duy;
	auto pix = [&](double x, double y) -> long {
		const long X = std::lround(x), Y = std::lround(y);
		return X >= 0 && Y >= 0 && X < w && Y < h ? Y * w + X : -1;
	};
	for (int sid : order) {
		if (sid < 0 || sid >= (int)T.strokes.size() || A.ribOf[(size_t)sid] >= 0) continue;
		const Stroke& s = T.strokes[(size_t)sid];
		if (s.closed || s.edges.empty()) continue;
		std::vector<std::array<double, 2>> raw;
		for (size_t i = 0; i < s.edges.size(); i++) {
			const auto& E = g.edges[(size_t)s.edges[i]];
			const bool fwd = i < s.nodes.size() && E.a == s.nodes[i];
			const size_t n = E.points.size();
			for (size_t k = 0; k < n; k++) { const auto& q = E.points[fwd ? k : n - 1 - k]; raw.push_back({{(q[0] + 0.5) / fx - 0.5, (q[1] + 0.5) / fy - 0.5}}); }
		}
		if (raw.size() < 2) continue;
		AttRibbon r;
		r.stroke = sid;
		r.pts.push_back(raw[0]);
		for (size_t i = 1; i < raw.size(); i++) {
			const auto &a = raw[i - 1], &b = raw[i];
			const int n = std::max(1, (int)std::ceil(std::hypot(b[0] - a[0], b[1] - a[1])));
			for (int k = 1; k <= n; k++) r.pts.push_back({{a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n}});
		}
		r.len = (int)r.pts.size() - 1;
		{
			const auto& mp = r.pts[r.pts.size() / 2];
			const double x = (mp[0] + 0.5) * fx - 0.5, y = (mp[1] + 0.5) * fy - 0.5;
			const int k = staffOf(x * d0[0] + y * d0[1], x * n0[0] + y * n0[1]);
			r.S = SG.staves[(size_t)k].S / step;
		}
		const int capW = std::max(2, (int)std::ceil(r.S));
		std::vector<double> hr;
		for (const auto& p : r.pts) {
			const long q = pix(p[0], p[1]);
			if (q < 0 || !ink[(size_t)q]) continue;
			int a = 0, b = 0;
			while (a < capW) { const long qq = pix(p[0] - (a + 1) * dux, p[1] - (a + 1) * duy); if (qq < 0 || !ink[(size_t)qq]) break; a++; }
			while (b < capW) { const long qq = pix(p[0] + (b + 1) * dux, p[1] + (b + 1) * duy); if (qq < 0 || !ink[(size_t)qq]) break; b++; }
			hr.push_back(a + b + 1);
		}
		r.w = hr.empty() ? 1 : std::max(1.0, upperMedian(hr));
		r.hw = (int)std::ceil(r.w / 2) + 1;
		r.zone = std::min(r.S / 2, r.len / 3.0);
		A.ribOf[(size_t)sid] = (int)A.ribs.size();
		A.ribs.push_back(std::move(r));
	}
	const int NR = (int)A.ribs.size();
	std::vector<int> owner((size_t)w * h, 0), sOf((size_t)w * h, 0);
	for (int ri = 0; ri < NR; ri++) {
		AttRibbon& r = A.ribs[(size_t)ri];
		for (int si = 0; si < (int)r.pts.size(); si++) {
			const auto& p = r.pts[(size_t)si];
			for (int dir : {-1, 1}) for (int k = (dir < 0 ? 0 : 1); k <= r.hw; k++) {
				const long q = pix(p[0] + dir * k * dux, p[1] + dir * k * duy);
				if (q < 0) break;
				if (!ink[(size_t)q]) { if (k > 1) break; continue; }
				if (!owner[(size_t)q]) { owner[(size_t)q] = ri + 1; sOf[(size_t)q] = si; }
				else if (owner[(size_t)q] != ri + 1 && !contains(r.direct, owner[(size_t)q] - 1)) r.direct.push_back(owner[(size_t)q] - 1);
			}
		}
	}
	// 3. vecinătatea capetelor (pixeli virtuali: hârtie ori cerneală liberă la ≤ ½ S de capăt, nu în spatele lui)
	auto axisOf = [&](const AttRibbon& r, int end, double& ex, double& ey, double& ax, double& ay) {
		const int n = (int)r.pts.size(), k = std::min(n - 1, std::max(2, (int)std::lround(r.S / 2)));
		const auto &e = end ? r.pts[(size_t)n - 1] : r.pts[0], &q = end ? r.pts[(size_t)(n - 1 - k)] : r.pts[(size_t)k];
		ex = e[0]; ey = e[1]; ax = e[0] - q[0]; ay = e[1] - q[1];
		const double m = std::hypot(ax, ay);
		if (m > 0) { ax /= m; ay /= m; }
	};
	std::vector<int> extOwner((size_t)w * h, 0), extG((size_t)w * h, 0);
	for (int ri = 0; ri < NR; ri++) for (int end = 0; end < 2; end++) {
		const AttRibbon& r = A.ribs[(size_t)ri];
		double ex, ey, ax, ay;
		axisOf(r, end, ex, ey, ax, ay);
		const int G = (int)std::lround(r.S / 2);
		for (int oy = -G; oy <= G; oy++) for (int ox = -G; ox <= G; ox++) {
			const double d = std::hypot(ox, oy);
			if (d > G || ox * ax + oy * ay < -r.hw) continue; // în spatele capătului e corpul trăsăturii, nu vecinătatea capătului
			const long q = pix(std::lround(ex) + ox, std::lround(ey) + oy);
			if (q < 0 || owner[(size_t)q]) continue;
			const int gp = std::max(1, (int)std::lround(d));
			if (!extOwner[(size_t)q] || ((extOwner[(size_t)q] >> 1) - 1 == ri && (extOwner[(size_t)q] & 1) == end && gp < extG[(size_t)q])) { extOwner[(size_t)q] = (ri + 1) * 2 + end; extG[(size_t)q] = gp; }
		}
	}
	// 4. cerneala liberă: componentele și contactele lor
	A.lab.assign((size_t)w * h, -1);
	{
		std::vector<int> stk, px;
		for (int i0 = 0; i0 < w * h; i0++) {
			if (ink[(size_t)i0] != 1 || owner[(size_t)i0] || A.lab[(size_t)i0] >= 0) continue;
			const int id = (int)A.comps.size();
			AttComp c;
			std::map<int, AttContact> con;
			px.clear();
			A.lab[(size_t)i0] = id; stk.push_back(i0);
			while (!stk.empty()) {
				const int q = stk.back(); stk.pop_back();
				px.push_back(q); c.n++;
				{ const double U = (q % w) * dux + (q / w) * duy, V = -(q % w) * duy + (q / w) * dux; if (c.n == 1) { c.u0 = c.u1 = U; c.v0 = c.v1 = V; } else { c.u0 = std::min(c.u0, U); c.u1 = std::max(c.u1, U); c.v0 = std::min(c.v0, V); c.v1 = std::max(c.v1, V); } }
				if (!band[(size_t)q]) c.inBand = false;
				if (extOwner[(size_t)q]) { const int rib = (extOwner[(size_t)q] >> 1) - 1, end = extOwner[(size_t)q] & 1; AttContact& a = con[rib]; if (a.gap[end] < 0 || extG[(size_t)q] < a.gap[end]) a.gap[end] = extG[(size_t)q]; }
				const int x = q % w, y = q / w;
				for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
					if (!dx && !dy) continue;
					const int xx = x + dx, yy = y + dy;
					if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
					const int qq = yy * w + xx;
					if (owner[(size_t)qq]) { AttContact& a = con[owner[(size_t)qq] - 1]; const int si = sOf[(size_t)qq]; if (a.s0 < 0 || si < a.s0) a.s0 = si; if (si > a.s1) a.s1 = si; }
					else if (ink[(size_t)qq] == 1 && A.lab[(size_t)qq] < 0) { A.lab[(size_t)qq] = id; stk.push_back(qq); }
				}
			}
			for (auto& kv : con) {
				AttRibbon& r = A.ribs[(size_t)kv.first];
				AttContact a = kv.second;
				a.comp = id;
				const auto &p0 = r.pts.front(), &p1 = r.pts.back();
				double cx = p1[0] - p0[0], cy = p1[1] - p0[1];
				const double m = std::hypot(cx, cy);
				if (m > 0) { cx /= m; cy /= m; }
				double lat = 0;
				for (int q : px) { const double du = (q % w) - p0[0], dv = (q / w) - p0[1]; lat = std::max(lat, js::abs(du * cy - dv * cx)); }
				a.lat = lat;
				r.atts.push_back(a);
				c.ribs.push_back(kv.first);
			}
			A.comps.push_back(std::move(c));
		}
	}
	// 5. sonda pe axă
	for (int ri = 0; ri < NR; ri++) for (int end = 0; end < 2; end++) {
		AttRibbon& r = A.ribs[(size_t)ri];
		double ex, ey, ax, ay;
		axisOf(r, end, ex, ey, ax, ay);
		std::vector<int> seenR, seenC;
		for (int gp = 1; gp <= r.len && r.probe[end].size() < 5; gp++) for (int dx = -r.hw; dx <= r.hw; dx++) {
			const long q = pix(std::lround(ex + ax * gp) + dx * dux, std::lround(ey + ay * gp) + dx * duy);
			if (q < 0 || ink[(size_t)q] != 1) continue;
			if (owner[(size_t)q]) { const int o = owner[(size_t)q] - 1; if (o == ri || contains(seenR, o)) continue; seenR.push_back(o); r.probe[end].push_back(AttProbe{gp, o, -1}); continue; }
			const int c = A.lab[(size_t)q];
			if (c < 0 || contains(seenC, c)) continue;
			seenC.push_back(c);
			r.probe[end].push_back(AttProbe{gp, -1, c});
		}
	}
	A.ink = ink;
	A.ok = true;
	return A;
}

} // namespace relations
