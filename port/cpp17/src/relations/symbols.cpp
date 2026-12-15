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
// 4. DIEZUL ȘI BECARUL. Invariantul: o componentă (fără cerneală între liniile altui portativ, în afara cheilor) cu O
//    SINGURĂ celulă — hârtie închisă de ea, de cel puțin t² pixeli —, aflată în jumătatea din mijloc a componentei pe
//    ambele axe (șinele o trec de ambele părți; o notă lipită de o alterație deplasează celula spre margine), și cu ȘINE:
//    brațele libere ale scheletului ei (de la un vârf la prima joncțiune) mai lungi decât lățimea peniței componentei,
//    transversale (la ≤ 45° de normala portativului, |ΔV| > |ΔU| — decizia §3 pentru tije, în cadrul θ), cu vârful
//    dincolo de celulă pe normală și pornite din celulă (joncțiunea pe bucla scheletului din jurul ei, ori la cel mult o
//    lățime de peniță de ea pe u: tija unei note lipite pornește din capul ei). Partea (stânga / dreapta) = față de centrul
//    celulei. Diez: șine în sus și în jos de ambele părți, ori trei din cele patru cu o diagonală (o șină scurtă lipsește);
//    becar-sau-diez: o parte în sus și cealaltă în jos, numai (un diez cu două șine arată la fel). Lățimea peniței =
//    2 · aria / perimetrul componentei (auto-calibrată pe componentă). Bemolul e topologic o doime cu tija în sus (P6c
//    interzice partea capului): nu are regulă aici.
//    Pen Test: un diez grăbit își păstrează cele două șine care trec două trepte în jurul unei celule; ordinea, mărimea
//    celulei și lungimea șinelor sunt libere; testul părții e simetric la oglindire (nicio chiralitate).
//    Limita deschisă: la șaisprezecimea tipărită, două steaguri care se ating închid cu tija o lentilă citită ca becar
//    (vârful steagului și ciotul tijei sunt șinele; capul nu are vârf liber). Separatoarele încercate (chiralitatea,
//    întinderea șinelor, joncțiunea pe normală, cerneala de dincolo de celulă, masa de dincolo de celulă) pierd alterații
//    reale pe V1 ori pică Pen Test-ul — README, „Diezii și becarii din imagine”.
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
// (4) forma de diez / becar a unei componente: "" ori felul. P = pixelii (indici în masca de lucru de lățime w), C = cutia;
// toUV = coordonatele (U, V) ale pixelului de lucru; tw = t în pixeli de lucru; stepG = un pixel de lucru în unitățile grafului
template <class F>
std::string accidentalShape(const std::vector<int>& P, const SymCC& C, int w, double tw, double stepG, F toUV) {
	const int bw = C.x1 - C.x0 + 3, bh = C.y1 - C.y0 + 3;
	std::vector<uint8_t> m((size_t)bw * bh, 0);
	for (int q : P) m[(size_t)((q / w) - C.y0 + 1) * bw + (q % w) - C.x0 + 1] = 1;
	auto uvOf = [&](int i, double& U, double& V) { const int x = (i % bw) + C.x0 - 1, y = (i / bw) + C.y0 - 1; toUV(y * w + x, U, V); };
	// celulele: hârtia 4-conexă a cutiei care nu atinge marginea, de cel puțin t² pixeli — exact una
	std::vector<int> bg((size_t)bw * bh, -1);
	int cell = -1, nCells = 0, nb = 0;
	{
		std::vector<int> stk;
		for (int i = 0; i < bw * bh; i++) {
			if (m[(size_t)i] || bg[(size_t)i] >= 0) continue;
			int n = 0; bool edge = false;
			bg[(size_t)i] = nb; stk.push_back(i);
			while (!stk.empty()) {
				const int q = stk.back(); stk.pop_back(); n++;
				const int x = q % bw, y = q / bw;
				if (x == 0 || y == 0 || x == bw - 1 || y == bh - 1) edge = true;
				const int d4[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
				for (const auto& d : d4) {
					const int xx = x + d[0], yy = y + d[1];
					if (xx < 0 || yy < 0 || xx >= bw || yy >= bh) continue;
					const int qq = yy * bw + xx;
					if (!m[(size_t)qq] && bg[(size_t)qq] < 0) { bg[(size_t)qq] = nb; stk.push_back(qq); }
				}
			}
			if (!edge && n >= tw * tw) { nCells++; cell = nb; }
			nb++;
		}
	}
	if (nCells != 1) return "";
	// întinderile componentei și ale celulei (U, V), centrul celulei în jumătatea din mijloc a componentei
	double u0 = js::INF, u1 = -js::INF, v0 = js::INF, v1 = -js::INF, hu0 = js::INF, hu1 = -js::INF, hv0 = js::INF, hv1 = -js::INF;
	for (int i = 0; i < bw * bh; i++) {
		if (!m[(size_t)i] && bg[(size_t)i] != cell) continue;
		double U, V; uvOf(i, U, V);
		if (m[(size_t)i]) { u0 = std::min(u0, U); u1 = std::max(u1, U); v0 = std::min(v0, V); v1 = std::max(v1, V); }
		else { hu0 = std::min(hu0, U); hu1 = std::max(hu1, U); hv0 = std::min(hv0, V); hv1 = std::max(hv1, V); }
	}
	if (!(u1 > u0) || !(v1 > v0)) return "";
	const double hc = (hu0 + hu1) / 2, cu = (hc - u0) / (u1 - u0), cv = ((hv0 + hv1) / 2 - v0) / (v1 - v0);
	if (js::abs(cu - 0.5) > 0.25 || js::abs(cv - 0.5) > 0.25) return "";
	// lățimea peniței: 2 · aria / perimetru (pixelii de cerneală cu un vecin-4 hârtie)
	int per = 0;
	for (int i = 0; i < bw * bh; i++) if (m[(size_t)i] && (!m[(size_t)i - 1] || !m[(size_t)i + 1] || !m[(size_t)i - bw] || !m[(size_t)i + bw])) per++;
	const double pw = std::max(1.0, 2.0 * (double)P.size() / std::max(1, per)), pwG = pw * stepG;
	// scheletul (Zhang–Suen)
	std::vector<uint8_t> sk = m;
	auto nbr = [&](int i, int* p) { p[0] = sk[(size_t)(i - bw)]; p[1] = sk[(size_t)(i - bw + 1)]; p[2] = sk[(size_t)(i + 1)]; p[3] = sk[(size_t)(i + bw + 1)]; p[4] = sk[(size_t)(i + bw)]; p[5] = sk[(size_t)(i + bw - 1)]; p[6] = sk[(size_t)(i - 1)]; p[7] = sk[(size_t)(i - bw - 1)]; };
	for (bool changed = true; changed;) {
		changed = false;
		for (int pass = 0; pass < 2; pass++) {
			std::vector<int> del;
			for (int y = 1; y < bh - 1; y++) for (int x = 1; x < bw - 1; x++) {
				const int i = y * bw + x;
				if (!sk[(size_t)i]) continue;
				int p[8]; nbr(i, p);
				int B = 0; for (int k = 0; k < 8; k++) B += p[k];
				if (B < 2 || B > 6) continue;
				int A = 0; for (int k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) A++;
				if (A != 1) continue;
				if (pass == 0 ? (p[0] * p[2] * p[4] == 0 && p[2] * p[4] * p[6] == 0) : (p[0] * p[2] * p[6] == 0 && p[0] * p[4] * p[6] == 0)) del.push_back(i);
			}
			for (int i : del) sk[(size_t)i] = 0;
			if (!del.empty()) changed = true;
		}
	}
	const int N8[8] = {-bw - 1, -bw, -bw + 1, -1, 1, bw - 1, bw, bw + 1};
	auto deg = [&](int i) { int d = 0; for (int k = 0; k < 8; k++) d += sk[(size_t)(i + N8[k])] ? 1 : 0; return d; };
	// bucla celulei: pixelii scheletului vecini-4 cu fața scheletului care conține celula
	std::vector<uint8_t> face((size_t)bw * bh, 0), cyc((size_t)bw * bh, 0);
	{
		std::vector<int> stk;
		for (int i = 0; i < bw * bh; i++) if (!m[(size_t)i] && bg[(size_t)i] == cell) { face[(size_t)i] = 1; stk.push_back(i); }
		while (!stk.empty()) {
			const int k = stk.back(); stk.pop_back();
			const int x = k % bw;
			for (int d : {1, -1, bw, -bw}) {
				const int kk = k + d;
				if (kk < 0 || kk >= bw * bh) continue;
				if ((d == 1 && x == bw - 1) || (d == -1 && x == 0)) continue;
				if (sk[(size_t)kk]) { cyc[(size_t)kk] = 1; continue; }
				if (!face[(size_t)kk]) { face[(size_t)kk] = 1; stk.push_back(kk); }
			}
		}
	}
	auto onCyc = [&](int i) { if (cyc[(size_t)i]) return true; for (int k = 0; k < 8; k++) if (cyc[(size_t)(i + N8[k])]) return true; return false; };
	// brațele: de la fiecare vârf (un singur vecin) până la primul pixel cu ≥ 3 vecini
	bool UL = false, UR = false, DL = false, DR = false;
	for (int i = 0; i < bw * bh; i++) {
		if (!sk[(size_t)i] || deg(i) != 1) continue;
		int prev = -1, cur = i, len = 0;
		while (true) {
			int nx = -1, cnt = 0;
			for (int k = 0; k < 8; k++) { const int j = cur + N8[k]; if (sk[(size_t)j] && j != prev) { cnt++; nx = j; } }
			if (cnt != 1 || len > 4 * bw * bh) break;
			prev = cur; cur = nx; len++;
			if (deg(cur) >= 3) break;
		}
		if (!(len > pw)) continue;
		double U1, V1, U0, V0; uvOf(i, U1, V1); uvOf(cur, U0, V0);
		if (!(js::abs(V1 - V0) > js::abs(U1 - U0))) continue;                 // transversală
		const bool up = V1 < hv0, dn = V1 > hv1;
		if (!up && !dn) continue;                                               // vârful dincolo de celulă
		const double ju = js::max({0, hu0 - U0, U0 - hu1});
		if (!onCyc(cur) && ju > pwG) continue;                                  // pornește din celulă
		const bool L = U1 < hc;
		if (up) (L ? UL : UR) = true; else (L ? DL : DR) = true;
	}
	if (UL && UR && DL && DR) return "diez";
	if ((UL && DR && !UR && !DL) || (UR && DL && !UL && !DR)) return "becar-sau-diez";
	if ((UL && DR) || (UR && DL)) return "diez";
	return "";
}
} // namespace

// Observăm ordinea componentelor după separarea portativului. Coada
// desprinsă poate preceda arcul. Căutăm o singură continuare, fără
// a consuma o notă intermediară sau a cere ca punctele să fie aliniate.
static std::vector<int> bassPieces(const SymCC& first, const std::vector<SymCC>& components) {
	const auto onFa = [](const SymCC& c) { return c.p0 > -2 && c.p0 < -1 && c.p1 > -1; };
	const auto above = [](const SymCC& c) { return c.p0 > -2 && c.p1 < -1; };
	const auto below = [](const SymCC& c) { return c.p0 > -1 && c.p1 < 0; };
	const SymCC* arc = &first;
	std::vector<int> ids;
	if (first.p0 > 0) {
		for (const auto& c : components) {
			if (c.staff != first.staff || c.multi || c.u0 > first.u1 || c.u1 < first.u0 || !onFa(c)) continue;
			if (!ids.empty()) return {};
			ids.push_back(c.id);
			arc = &c;
		}
	}
	if (!onFa(*arc)) return {};
	std::vector<const SymCC*> next;
	for (const auto& c : components) {
		if (c.staff != first.staff || c.multi || c.u0 <= arc->u1 || c.p1 <= -2 || c.p0 >= 0) continue;
		next.push_back(&c);
	}
	std::stable_sort(next.begin(), next.end(), [](const SymCC* a, const SymCC* b) { return a->u0 < b->u0; });
	size_t i = 0;
	if (arc->p1 < 0) {
		if (next.empty() || !onFa(*next.front()) || next.front()->p1 <= 0) return {};
		ids.push_back(next.front()->id);
		++i;
	}
	if (next.size() < i + 2) return {};
	const auto& a = *next[i];
	const auto& b = *next[i + 1];
	if (!((above(a) && below(b)) || (above(b) && below(a)))) return {};
	if (next.size() > i + 2 && next[i + 2]->u0 <= std::max(a.u1, b.u1)) return {};
	ids.push_back(a.id);
	ids.push_back(b.id);
	return ids;
}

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
	// O insulă creată prin ștergerea portativului nu dovedește un punct.
	// Păstrăm aceeași conectivitate cu opt vecini ca la etichetare.
	const auto independent = [&](int id) {
		for (int q : pix[id]) {
			const int x = q % w, y = q / w;
			for (int dy = -1; dy <= 1; ++dy) for (int dx = -1; dx <= 1; ++dx) {
				const int xx = x + dx, yy = y + dy;
				if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
				const size_t r = (size_t)yy * w + xx;
				if (ink[r] && !clean[r]) return false;
			}
		}
		return true;
	};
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
		if (S.kind.empty()) {
			const auto pieces = bassPieces(B, out.ccs);
			if (pieces.size() >= 2 && independent(pieces.back()) && independent(pieces[pieces.size() - 2])) {
				S.kind = "cheie-fa";
				S.ccs.insert(S.ccs.end(), pieces.begin(), pieces.end());
				S.note = "arc pe linia Fa urmat de două componente în spațiile vecine ale liniei, cu coada întreagă sau desprinsă";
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
	// 4. diezii și becarii: componentele fiecărui portativ, în afara cheilor
	for (size_t c = 0; c < pix.size(); c++) {
		const SymCC& C = out.ccs[c];
		if (C.multi || out.symOfCC[c] >= 0 || C.holes < 1) continue;
		const GStaff& St = SG.staves[C.staff];
		const double tw = std::max(1.0, St.thickness / step);
		const std::string kind = accidentalShape(pix[c], C, w, tw, step, [&](int q, double& U, double& V) { const double X = gx(q), Y = gy(q); U = X * d0[0] + Y * d0[1]; V = X * n0[0] + Y * n0[1]; });
		if (kind.empty()) continue;
		Symbol S;
		S.kind = kind;
		S.staff = C.staff;
		S.ccs.push_back(C.id);
		S.u0 = C.u0; S.u1 = C.u1; S.p0 = C.p0; S.p1 = C.p1;
		S.note = kind == "diez"
			? "o singură celulă de hârtie în mijlocul componentei, cu șine transversale care pornesc din ea în sus și în jos de ambele părți"
			: "o singură celulă de hârtie în mijlocul componentei, cu o șină transversală în sus de o parte și una în jos de cealaltă (becar; ori diez cu două șine)";
		out.symOfCC[c] = (int)out.syms.size();
		out.syms.push_back(std::move(S));
	}
	out.ok = true;
	return out;
}

} // namespace relations
