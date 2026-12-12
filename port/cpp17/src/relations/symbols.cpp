// IDSR · port C++17 · Stratul 3 · modulul de simboluri din imagine (sprint MUSCIMA, Blocul 2; mandatul CLAUDE.md §7).
//
// 1. Liniile portativelor se scot din masca de cerneală a paginii: pe fiecare linie modelată (V = a + b·U, cadrul θ), la
//    fiecare pixel de pe direcția ei, rularea de cerneală pe normală care conține linia (căutată la ≤ ⌈t⌉ de ea) se șterge
//    dacă nu e mai lungă decât 2t + 1 (t = grosimea liniilor portativului, calibrată pe pagină). O trăsătură care TAIE linia
//    are pe normală o rulare lungă și rămâne; o trăsătură culcată pe linie pierde doar porțiunea suprapusă.
// 2. Componentele conexe (8 vecini) ale cernelii rămase. Fiecare primește portativul centrului ei (ca provAt: cea mai mică
//    |poziție|, cu penalizarea ieșirii de pe întinderea liniilor) și, în cadrul lui: întinderea pe u (în S, de la U0) și pe
//    poziții (în S: 0 = linia din mijloc, ±2 = liniile de margine), găurile (hârtia închisă de componentă, cel puțin t²
//    pixeli: nu un por al peniței), traversările celor 4 spații interioare (numărul de rulări ale componentei pe linia din
//    mijlocul fiecărui spațiu) și dacă are cerneală între liniile altui portativ (acoladă, bara sistemului).
// 3. CHEILE. Invariantul: ORDINEA pe direcția portativului (cheia e primul simbol al portativului; nu se sare decât peste
//    ce nu e simbol: rămășițele care nu-și părăsesc treapta, |Δpoz| < ½, o transversală care taie tot portativul o singură
//    dată în fiecare spațiu, fără gaură — bara de început —, componentele altor portative) și FORMA, din topologie și
//    poziții pe portativ:
//    · sol — trece de linia de sus, coboară sub linia de jos mai mult de o treaptă (coada), închide hârtie (bucla), taie
//      spațiile interioare de mai mult de o trăsătură (Σ traversări ≥ 6: o transversală dă 4, cu un cap gol 5) și de cel mult
//      4 ori fiecare (coloana, cele două laturi ale spiralei, bucla interioară) — o componentă care a înghițit note taie mai
//      des și rămâne necitită;
//    · do — ajunge la ambele linii de margine fără să le depășească cu o treaptă și taie FIECARE spațiu de cel puțin două
//      ori (două trăsături pe toată înălțimea portativului: coloanele, ori coloana și lobii);
//    · fa — corpul taie linia fa (poz −1), stă în portativ deasupra ei (nu trece de linia de sus cu mai mult de o treaptă:
//      o tijă de notă care urcă peste portativ nu e bucla cheii) și e urmat IMEDIAT (primele trei componente de după
//      începutul lui) de două puncte care nu-și părăsesc spațiul (|Δpoz| < 1), unul în spațiul de deasupra liniei fa,
//      celălalt dedesubt, suprapuse pe u.
//    Bucățile aceleiași chei rupte de ștergerea liniilor (centrul în cutia cheii, pe u și pe poziții) intră în cheie.
//    Pen Test: o cheie scrisă în grabă își păstrează bucla, coada, coloanele, punctele de o parte și de alta a liniei fa și
//    locul în fața notelor; nicio lungime, grosime de trăsătură sau prag în pixeli (doar S și t ale portativului).
#pragma STDC FP_CONTRACT OFF

#include "symbols.hpp"

#include <algorithm>
#include <cmath>
#include <cstdlib>

namespace relations {

int SymbolMap::symAt(double x, double y, int r) const {
	if (!ok) return -1;
	const long X = std::lround((x + 0.5) / fx - 0.5), Y = std::lround((y + 0.5) / fy - 0.5);
	for (int d = 0; d <= r; d++) {
		for (int dy = -d; dy <= d; dy++) for (int dx = -d; dx <= d; dx++) {
			if (std::max(std::abs(dx), std::abs(dy)) != d) continue;
			const long xx = X + dx, yy = Y + dy;
			if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
			const int l = lab[(size_t)yy * w + xx];
			if (l >= 0) return symOfCC[(size_t)l];
		}
	}
	return -2;
}

namespace {
// V pe normala portativului la poziția pos (−2 ≤ pos ≤ 2) și abscisa U: interpolare între rândurile vecine
double vAtPos(const GStaff& St, double U, double pos) {
	int k = (int)std::floor(pos + 2);
	if (k < 0) k = 0;
	if (k > 3) k = 3;
	const double f = pos + 2 - k, a = St.rows[k].a + St.rows[k].b * U, b = St.rows[k + 1].a + St.rows[k + 1].b * U;
	return a + f * (b - a);
}
} // namespace

SymbolMap findSymbols(const lines::InkModel& M, double fx, double fy, const StaffGeom& SG) {
	SymbolMap out;
	out.fx = fx; out.fy = fy;
	const int W = M.W, H = M.H, w = W - 2, h = H - 2;
	if (w <= 0 || h <= 0 || M.m.size() != (size_t)W * H || SG.staves.empty()) return out;
	for (const auto& St : SG.staves) if (St.rows.size() != 5 || !(St.S > 0)) return out;
	out.w = w; out.h = h;
	std::vector<uint8_t> ink((size_t)w * h);
	for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) ink[(size_t)y * w + x] = M.m[(size_t)(y + 1) * W + x + 1] ? 1 : 0;
	const auto d0 = SG.d0, n0 = SG.n0;
	auto toPx = [&](double U, double V, long& X, long& Y) {
		const double x = U * d0[0] + V * n0[0], y = U * d0[1] + V * n0[1];
		X = std::lround((x + 0.5) / fx - 0.5); Y = std::lround((y + 0.5) / fy - 0.5);
		return X >= 0 && Y >= 0 && X < w && Y < h;
	};
	auto inkUV = [&](double U, double V) { long X, Y; return toPx(U, V, X, Y) && ink[(size_t)Y * w + X]; };
	// 1. liniile portativelor scoase (pas = un pixel de lucru, în unitățile grafului)
	std::vector<uint8_t> clean = ink;
	const double step = std::min(fx, fy);
	for (const auto& St : SG.staves) {
		const double t = std::max(step, St.thickness), maxRun = 2 * t + step;
		const int tolN = (int)std::ceil(t / step);
		for (const auto& row : St.rows) {
			for (double U = St.U0 - St.S; U <= St.U1 + St.S; U += step) {
				const double V = row.a + row.b * U;
				bool found = false;
				double v0 = V;
				for (int k = 0; k <= tolN && !found; k++) for (int sg : {-1, 1}) {
					if (k == 0 && sg < 0) continue;
					if (inkUV(U, V + sg * k * step)) { v0 = V + sg * k * step; found = true; break; }
				}
				if (!found) continue;
				int lo = 0, hi = 0;
				while ((hi - lo) * step <= maxRun && inkUV(U, v0 + (lo - 1) * step)) lo--;
				while ((hi - lo) * step <= maxRun && inkUV(U, v0 + (hi + 1) * step)) hi++;
				if ((hi - lo + 1) * step > maxRun) continue;
				for (int k = lo; k <= hi; k++) { long X, Y; if (toPx(U, v0 + k * step, X, Y)) clean[(size_t)Y * w + X] = 0; }
			}
		}
	}
	// 2. componentele conexe (8 vecini)
	out.lab.assign((size_t)w * h, -1);
	std::vector<std::vector<int>> pix;
	{
		std::vector<int> stk;
		for (int i = 0; i < w * h; i++) {
			if (!clean[(size_t)i] || out.lab[(size_t)i] >= 0) continue;
			const int id = (int)pix.size();
			pix.emplace_back();
			out.lab[(size_t)i] = id;
			stk.push_back(i);
			while (!stk.empty()) {
				const int q = stk.back(); stk.pop_back();
				pix[(size_t)id].push_back(q);
				const int x = q % w, y = q / w;
				for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
					const int xx = x + dx, yy = y + dy;
					if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
					const int qq = yy * w + xx;
					if (clean[(size_t)qq] && out.lab[(size_t)qq] < 0) { out.lab[(size_t)qq] = id; stk.push_back(qq); }
				}
			}
		}
	}
	const int NS = (int)SG.staves.size();
	auto gx = [&](int q) { return ((q % w) + 0.5) * fx - 0.5; };
	auto gy = [&](int q) { return ((q / w) + 0.5) * fy - 0.5; };
	auto staffOf = [&](double U, double V) {
		int bk = -1; double bs = 0;
		for (int k = 0; k < NS; k++) {
			const GStaff& St = SG.staves[k];
			const double pv = staffPosProv(St, U, V), o = js::max({0, St.U0 - 2 * St.S - U, U - St.U1 - 2 * St.S}) / St.S, sc = js::abs(pv) + 4 * o;
			if (bk < 0 || sc < bs) { bk = k; bs = sc; }
		}
		return bk;
	};
	out.ccs.resize(pix.size());
	for (size_t c = 0; c < pix.size(); c++) {
		SymCC& C = out.ccs[c];
		const auto& P = pix[c];
		C.id = (int)c; C.n = (int)P.size();
		C.x0 = w; C.y0 = h; C.x1 = -1; C.y1 = -1;
		double su = 0, sv = 0;
		for (int q : P) {
			const int x = q % w, y = q / w;
			C.x0 = std::min(C.x0, x); C.x1 = std::max(C.x1, x); C.y0 = std::min(C.y0, y); C.y1 = std::max(C.y1, y);
			const double X = gx(q), Y = gy(q);
			su += X * d0[0] + Y * d0[1]; sv += X * n0[0] + Y * n0[1];
		}
		su /= C.n; sv /= C.n;
		C.staff = staffOf(su, sv);
		const GStaff& St = SG.staves[C.staff];
		C.u0 = js::INF; C.u1 = -js::INF; C.p0 = js::INF; C.p1 = -js::INF;
		for (int q : P) {
			const double X = gx(q), Y = gy(q), U = X * d0[0] + Y * d0[1], V = X * n0[0] + Y * n0[1];
			const double u = (U - St.U0) / St.S, p = staffPosProv(St, U, V);
			C.u0 = std::min(C.u0, u); C.u1 = std::max(C.u1, u); C.p0 = std::min(C.p0, p); C.p1 = std::max(C.p1, p);
		}
		C.uc = (su - St.U0) / St.S; C.pc = staffPosProv(St, su, sv);
		// cerneală între liniile altui portativ (în întinderea liniilor lui)
		if (C.p0 < -2 || C.p1 > 2) {
			for (int k = 0; k < NS && !C.multi; k++) {
				if (k == C.staff) continue;
				const GStaff& Sk = SG.staves[k];
				for (int q : P) {
					const double X = gx(q), Y = gy(q), U = X * d0[0] + Y * d0[1], V = X * n0[0] + Y * n0[1];
					if (U >= Sk.U0 && U <= Sk.U1 && js::abs(staffPosProv(Sk, U, V)) <= 2) { C.multi = true; break; }
				}
			}
		}
		// găurile: fundalul (4 vecini) din cutia lărgită cu un pixel care nu atinge marginea cutiei, de cel puțin t² pixeli
		{
			const int bw = C.x1 - C.x0 + 3, bh = C.y1 - C.y0 + 3;
			std::vector<uint8_t> m((size_t)bw * bh, 0);
			for (int q : P) m[(size_t)((q / w) - C.y0 + 1) * bw + (q % w) - C.x0 + 1] = 1;
			std::vector<char> seen((size_t)bw * bh, 0);
			const double tw = std::max(1.0, St.thickness / step);
			std::vector<int> stk;
			for (int i = 0; i < bw * bh; i++) {
				if (m[(size_t)i] || seen[(size_t)i]) continue;
				int n = 0; bool edge = false;
				seen[(size_t)i] = 1; stk.push_back(i);
				while (!stk.empty()) {
					const int q = stk.back(); stk.pop_back(); n++;
					const int x = q % bw, y = q / bw;
					if (x == 0 || y == 0 || x == bw - 1 || y == bh - 1) edge = true;
					const int nb[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
					for (const auto& d : nb) {
						const int xx = x + d[0], yy = y + d[1];
						if (xx < 0 || yy < 0 || xx >= bw || yy >= bh) continue;
						const int qq = yy * bw + xx;
						if (!m[(size_t)qq] && !seen[(size_t)qq]) { seen[(size_t)qq] = 1; stk.push_back(qq); }
					}
				}
				if (!edge && n >= tw * tw) C.holes++;
			}
		}
		// traversările spațiilor interioare: rulările componentei pe linia din mijlocul spațiului, pe întinderea ei pe u
		{
			const double Ua = St.U0 + C.u0 * St.S - step, Ub = St.U0 + C.u1 * St.S + step;
			const double ps[4] = {-1.5, -0.5, 0.5, 1.5};
			for (int s = 0; s < 4; s++) {
				int r = 0; bool in = false;
				for (double U = Ua; U <= Ub; U += step / 2) {
					long X, Y;
					const bool on = toPx(U, vAtPos(St, U, ps[s]), X, Y) && out.lab[(size_t)Y * w + X] == (int)c;
					if (on && !in) r++;
					in = on;
				}
				C.sp[s] = r;
			}
		}
	}
	out.symOfCC.assign(pix.size(), -1);
	// 3. cheile, portativ cu portativ
	for (int k = 0; k < NS; k++) {
		const GStaff& St = SG.staves[k];
		const double tw = std::max(1.0, St.thickness / step);
		std::vector<int> cand;
		for (const auto& C : out.ccs) {
			if (C.staff != k || C.multi) continue;
			if (C.p1 < -2.5 || C.p0 > 2.5) continue;               // în afara portativului cu mai mult de o treaptă
			if (C.p1 - C.p0 < 0.5) continue;                        // nu-și părăsește treapta: rămășiță, punct
			const bool bar = C.p0 <= -1.9 && C.p1 >= 1.9 && C.holes == 0 && std::all_of(C.sp.begin(), C.sp.end(), [](int x) { return x <= 1; });
			if (bar) continue;                                      // o transversală pe tot portativul (bara de început)
			cand.push_back(C.id);
		}
		if (cand.empty()) continue;
		std::stable_sort(cand.begin(), cand.end(), [&](int a, int b) { return out.ccs[a].u0 < out.ccs[b].u0; });
		const SymCC& B = out.ccs[cand[0]];
		int sum = 0, mx = 0, mn = 1 << 30;
		for (int x : B.sp) { sum += x; mx = std::max(mx, x); mn = std::min(mn, x); }
		Symbol S;
		S.staff = k;
		S.ccs.push_back(B.id);
		if (B.p0 < -2 && B.p1 > 2.5 && B.holes > 0 && sum >= 6 && mx <= 4) {
			S.kind = "cheie-sol";
			S.note = "primul simbol al portativului: trece de linia de sus, coboară sub cea de jos cu mai mult de o treaptă, închide hârtie și taie spațiile de mai multe ori (de cel mult 4)";
		} else if (B.p0 >= -2.5 && B.p0 <= -1.5 && B.p1 >= 1.5 && B.p1 <= 2.5 && mn >= 2) {
			S.kind = "cheie-do";
			S.note = "primul simbol al portativului: ajunge la ambele linii de margine fără să le depășească cu o treaptă și taie fiecare spațiu de cel puțin două ori";
		} else if (B.p0 >= -2.5 && B.p0 < -1 && B.p1 > -1) {
			// (fa) corpul se încolăcește în portativ în jurul liniei fa: nu iese peste linia de sus cu mai mult de o treaptă
			// (o tijă în sus a unei note care taie linia fa iese — F3.mână-rapid.0, nota cu punct și o pată deasupra)
			// punctele: primele trei componente (de cel puțin t² pixeli) cu centrul după începutul corpului, în banda din jurul
			// liniei fa; un punct nu-și părăsește spațiul
			std::vector<int> nx;
			for (const auto& C : out.ccs) {
				if (C.staff != k || C.id == B.id || C.multi || C.n < tw * tw) continue;
				if (!(C.uc > B.u0) || !(C.p1 > -2.5) || !(C.p0 < 0.5)) continue;
				nx.push_back(C.id);
			}
			std::stable_sort(nx.begin(), nx.end(), [&](int a, int b) { return out.ccs[a].u0 < out.ccs[b].u0; });
			if (nx.size() > 3) nx.resize(3);
			std::vector<int> up, dn;
			for (int id : nx) {
				const SymCC& C = out.ccs[id];
				if (C.p1 - C.p0 >= 1) continue;
				const double p = (C.p0 + C.p1) / 2;
				if (p > -2 && p < -1) up.push_back(id); else if (p > -1 && p < 0) dn.push_back(id);
			}
			bool got = false;
			for (int a : up) { for (int b : dn) { const SymCC &A = out.ccs[a], &Bd = out.ccs[b]; if (A.u0 <= Bd.u1 && Bd.u0 <= A.u1) { S.ccs.push_back(a); S.ccs.push_back(b); got = true; break; } } if (got) break; }
			if (got) {
				S.kind = "cheie-fa";
				S.note = "primul simbol al portativului: corpul taie linia fa și e urmat imediat de două puncte, unul în spațiul de deasupra liniei fa, celălalt dedesubt, suprapuse pe direcția portativului";
			}
		}
		if (S.kind.empty()) continue;
		S.u0 = B.u0; S.u1 = B.u1; S.p0 = B.p0; S.p1 = B.p1;
		// bucățile aceleiași chei rupte de ștergerea liniilor: centrul în cutia cheii (u și poziții)
		for (const auto& C : out.ccs) {
			if (C.staff != k || contains(S.ccs, C.id) || C.multi) continue;
			if (C.uc >= B.u0 && C.uc <= B.u1 && C.pc >= B.p0 && C.pc <= B.p1) S.ccs.push_back(C.id);
		}
		for (int id : S.ccs) {
			const SymCC& C = out.ccs[id];
			S.u0 = std::min(S.u0, C.u0); S.u1 = std::max(S.u1, C.u1); S.p0 = std::min(S.p0, C.p0); S.p1 = std::max(S.p1, C.p1);
			out.symOfCC[(size_t)id] = (int)out.syms.size();
		}
		out.syms.push_back(std::move(S));
	}
	out.ok = true;
	return out;
}

} // namespace relations
