// IDSR · port C++17 · STRATUL 3 · PAUZA DE MĂSURĂ prin excludere pe cerneală (mandatul CLAUDE.md §7: modul dedicat
// pauzelor, pe imaginea reală — componentele conexe ale cernelii libere din profilul de atașamente, attach.hpp).
//
// Ce spune Stratul 3 (și numai atât): „în zona acestei măsuri închise, TOATĂ cerneala afară de rânduri și de cele două
// bare e UN bloc lipit de un rând, de o singură parte a lui”. Nicio durată: că blocul umple măsura (T) o spune Stratul 4.
//
// ZONA unei măsuri a portativului k: punctele dintre cele două bare vecine pe k (ordinea pe direcția portativului) care
// sunt ale portativului k — mai aproape de el decât de oricare alt portativ, în pozițiile lui de portativ (aceeași
// regulă „al cui e punctul” ca la panglicile din attach.cpp). O notă a portativului k lasă cerneală în zona lui: capul
// ei ori, dacă e departe, prima ei linie suplimentară (liniile suplimentare pornesc de la portativ).
//
// REGULA (toate, pe masca de cerneală):
//   (1) în zonă nu trece nicio PANGLICĂ afară de barele măsurii (nicio trăsătură transversală care schimbă treapta:
//       niciun băț-candidat, nicio tijă, nicio bară străină);
//   (2) în zonă stă EXACT O componentă de cerneală liberă, iar ea e toată în zonă și nu e prinsă de nicio panglică. Nu
//       se numără cerneala LINIEI (resturile aflate cu totul în fâșia unui rând) și cerneala BAREI: o componentă prinsă
//       numai de bare, cu fiecare pixel la cel mult o lățime a barei de axa ei (pata de la capătul barei — corpul ei,
//       ca la „urma proprie”; lățimea e a barei înseși, măsurată; orice semn — punct de repetiție, cap, pauză — e mai
//       lat decât bara și nu încape acolo);
//   (3) componenta atinge fâșia UNUI SINGUR rând al portativului și e de o singură parte a lui: de partea cealaltă iese
//       cel mult cât un strat de grosimea liniei pe lungimea ei (depășirea peniței peste linie);
//   (4) e lipită de rând pe majoritatea lungimii ei (un oval dintr-un spațiu atinge rândul într-un punct, nu de-a
//       lungul lui) și e mai întinsă de-a lungul rândului decât de-a curmezișul;
//   (5) nu are gaură: nicio hârtie închisă de componenta însăși (un cap gol — nota întreagă, doimea — are gaură). Porul
//       de raster dintre bloc și linie nu e gaură (îl închide linia, nu blocul); un inel deschis spre linie atinge rândul
//       doar prin cele două brațe și cade la (4).
// De ce o singură parte (3) e criteriu: nota întreagă stă PE o linie (de ambele părți) ori ÎNTR-un spațiu (atinge linia
// într-un punct): un bloc de o singură parte, lipit de-a lungul liniei, nu poate fi niciuna — nici cu gaura umplută de
// cerneală. Un bloc care TRAVERSEAZĂ linia (scris ca o bară groasă pe ea) nu se poate despărți sigur de un oval plin pe
// linie: nu se emite (rămâne cerneală neexplicată).
//
// §5 · invariantul: CONȚINEREA (singura cerneală a zonei), INCIDENȚA (lipită de un rând, de-a lungul lui) și ORDINEA
// (între două bare vecine; de o parte a rândului). Pen Test: o pauză-bloc scrisă în grabă rămâne o bară plină agățată de
// linie ori așezată pe ea — poate fi mai lungă, mai groasă, strâmbă ori trecută puțin peste linie; desprinsă de linie
// sau centrată pe ea nu mai e citibilă nici de un om, și atunci nu se afirmă nimic. Mărimi auto-calibrate: grosimea
// liniei portativului (măsurată pe pagină) și pasul rasterului; niciun pixel fix, nicio lungime, niciun unghi (cadrul θ:
// d0, n0). Strat: 3 (nicio durată, niciun verdict). Partea (agățat / așezat) e un fapt de cerneală raportat, nu un
// criteriu de identitate: pe V1 același autor (W-43) scrie întreaga așezată și doimea agățată.
#pragma STDC FP_CONTRACT OFF

#include "rest.hpp"

#include <algorithm>
#include <cmath>
#include <map>
#include <set>

namespace relations {

std::vector<MeasureRest> measureRests(const lines::InkModel& M, const AttMap& A, const StaffGeom& SG, const std::vector<RestBar>& bars) {
	std::vector<MeasureRest> out;
	if (!A.ok || SG.staves.empty()) return out;
	const int w = A.w, h = A.h, NS = (int)SG.staves.size(), NC = (int)A.comps.size();
	if (M.W != w + 2 || M.H != h + 2 || M.m.size() != (size_t)M.W * M.H) return out;
	for (const auto& St : SG.staves) if (St.rows.size() != 5 || !(St.S > 0)) return out;
	const auto d0 = SG.d0, n0 = SG.n0;
	const double step = std::min(A.fx, A.fy);
	struct UV { double U, V; };
	auto uvOf = [&](double X, double Y) {
		const double x = (X + 0.5) * A.fx - 0.5, y = (Y + 0.5) * A.fy - 0.5;
		return UV{x * d0[0] + y * d0[1], x * n0[0] + y * n0[1]};
	};
	// al cui e punctul (aceeași regulă ca în attach.cpp)
	auto staffOf = [&](double U, double V) {
		int bk = -1; double bs = 0;
		for (int k = 0; k < NS; k++) {
			const GStaff& St = SG.staves[(size_t)k];
			const double pv = staffPosProv(St, U, V), o = js::max({0, St.U0 - 2 * St.S - U, U - St.U1 - 2 * St.S}) / St.S, sc = js::abs(pv) + 4 * o;
			if (bk < 0 || sc < bs) { bk = k; bs = sc; }
		}
		return bk;
	};
	// barele fiecărui portativ, în ordinea lor pe direcția portativului: locul barei = media axei ei din zona portativului
	std::vector<std::vector<std::pair<double, int>>> barsOf((size_t)NS);
	std::vector<char> undelimited((size_t)NS, 0);
	std::vector<int> barOfRib(A.ribs.size(), -1);
	for (size_t bi = 0; bi < bars.size(); bi++) {
		const RestBar& b = bars[bi];
		const int ri = b.stroke >= 0 && b.stroke < (int)A.ribOf.size() ? A.ribOf[(size_t)b.stroke] : -1;
		if (ri < 0) { for (int k : b.staves) if (k >= 0 && k < NS) undelimited[(size_t)k] = 1; continue; }
		barOfRib[(size_t)ri] = (int)bi;
		std::vector<double> su((size_t)NS, 0);
		std::vector<int> cnt((size_t)NS, 0);
		for (const auto& p : A.ribs[(size_t)ri].pts) {
			const UV q = uvOf(p[0], p[1]);
			const int k = staffOf(q.U, q.V);
			if (k >= 0) { su[(size_t)k] += q.U; cnt[(size_t)k]++; }
		}
		for (int k : b.staves) {
			if (k < 0 || k >= NS) continue;
			if (!cnt[(size_t)k]) undelimited[(size_t)k] = 1; else barsOf[(size_t)k].emplace_back(su[(size_t)k] / cnt[(size_t)k], (int)bi);
		}
	}
	for (auto& v : barsOf) std::sort(v.begin(), v.end());
	auto keyOf = [&](int k, double U) {
		int i = 0;
		for (const auto& b : barsOf[(size_t)k]) if (b.first < U) i++;
		return (long)k * 65536 + i;
	};
	// cerneala barei: componenta prinsă numai de bare, cu fiecare pixel la cel mult o lățime a barei de axa ei
	std::vector<char> barBody((size_t)NC, 0);
	{
		std::vector<std::vector<int>> pxOf((size_t)NC);
		std::vector<char> cand((size_t)NC, 0);
		for (int c = 0; c < NC; c++) {
			const AttComp& q = A.comps[(size_t)c];
			if (q.inBand || q.ribs.empty()) continue;
			bool all = true;
			for (int ri : q.ribs) all = all && barOfRib[(size_t)ri] >= 0;
			cand[(size_t)c] = all;
		}
		for (int i = 0; i < w * h; i++) { const int c = A.lab[(size_t)i]; if (c >= 0 && cand[(size_t)c]) pxOf[(size_t)c].push_back(i); }
		for (int c = 0; c < NC; c++) {
			if (!cand[(size_t)c]) continue;
			bool own = true;
			for (int i : pxOf[(size_t)c]) {
				const double X = i % w, Y = i / w;
				bool near = false;
				for (int ri : A.comps[(size_t)c].ribs) {
					const AttRibbon& r = A.ribs[(size_t)ri];
					// pixelul e un pătrat de latură 1 al rastrului: distanța se ia de la marginea lui (centru − ½), ca lățimea w a
					// panglicii, numărată și ea în pixeli întregi
					for (const auto& p : r.pts) if (std::hypot(p[0] - X, p[1] - Y) - 0.5 <= r.w) { near = true; break; }
					if (near) break;
				}
				if (!near) { own = false; break; }
			}
			barBody[(size_t)c] = own;
		}
	}
	// (2) componentele libere ale fiecărei zone (fără cerneala liniei și a barei), cu cutia lor în pixeli
	struct CI { long key = -1, last = -1; bool multi = false; int n = 0, x0 = 0, x1 = 0, y0 = 0, y1 = 0; };
	std::vector<CI> ci((size_t)NC);
	std::map<long, std::set<int>> compsOf;
	for (int Y = 0; Y < h; Y++) for (int X = 0; X < w; X++) {
		const int c = A.lab[(size_t)Y * w + X];
		if (c < 0 || A.comps[(size_t)c].inBand || barBody[(size_t)c]) continue;
		const UV q = uvOf(X, Y);
		const int k = staffOf(q.U, q.V);
		const long key = k < 0 ? -2 : keyOf(k, q.U);
		CI& x = ci[(size_t)c];
		if (!x.n) { x.key = key; x.x0 = x.x1 = X; x.y0 = x.y1 = Y; }
		else { x.x0 = std::min(x.x0, X); x.x1 = std::max(x.x1, X); x.y0 = std::min(x.y0, Y); x.y1 = std::max(x.y1, Y); if (key != x.key) x.multi = true; }
		x.n++;
		if (key != x.last) { compsOf[key].insert(c); x.last = key; }
	}
	// (1) panglicile din fiecare zonă, afară de barele portativului zonei (ele îi mărginesc măsurile)
	std::set<long> ribKeys;
	for (size_t ri = 0; ri < A.ribs.size(); ri++) {
		const int bi = barOfRib[ri];
		long last = -1;
		for (const auto& p : A.ribs[ri].pts) {
			const UV q = uvOf(p[0], p[1]);
			const int k = staffOf(q.U, q.V);
			if (k < 0) continue;
			if (bi >= 0 && contains(bars[(size_t)bi].staves, k)) continue;
			const long key = keyOf(k, q.U);
			if (key != last) { ribKeys.insert(key); last = key; }
		}
	}
	for (int k = 0; k < NS; k++) {
		if (undelimited[(size_t)k]) continue;
		const GStaff& St = SG.staves[(size_t)k];
		const double t = js::max2(step, St.thickness), bandHalf = t / 2 + step;
		const int nb = (int)barsOf[(size_t)k].size();
		for (int i = 1; i < nb; i++) { // măsurile închise: între bara i − 1 și bara i
			const long key = (long)k * 65536 + i;
			if (ribKeys.count(key)) continue;
			const auto it = compsOf.find(key);
			if (it == compsOf.end() || it->second.size() != 1) continue;
			const int c = *it->second.begin();
			const CI& x = ci[(size_t)c];
			if (x.multi || !A.comps[(size_t)c].ribs.empty()) continue;
			// (3) rândurile atinse
			struct Px { double U, V; };
			std::vector<Px> px;
			std::array<int, 5> touch{{0, 0, 0, 0, 0}};
			double sx = 0, sy = 0;
			for (int Y = x.y0; Y <= x.y1; Y++) for (int X = x.x0; X <= x.x1; X++) {
				if (A.lab[(size_t)Y * w + X] != c) continue;
				const UV q = uvOf(X, Y);
				px.push_back(Px{q.U, q.V});
				sx += X; sy += Y;
				for (int j = 0; j < 5; j++) if (js::abs(q.V - (St.rows[(size_t)j].a + St.rows[(size_t)j].b * q.U)) <= bandHalf) touch[(size_t)j]++;
			}
			if (px.empty()) continue;
			int j0 = -1, nt = 0;
			for (int j = 0; j < 5; j++) if (touch[(size_t)j]) { nt++; j0 = j; }
			if (nt != 1) continue;
			const GRow& row = St.rows[(size_t)j0];
			long pos = 0, neg = 0;
			double u0 = js::INF, u1 = -js::INF, v0 = js::INF, v1 = -js::INF;
			std::map<long, std::pair<double, double>> cols; // pasul pe direcția portativului → (cea mai mică, cea mai mare) depărtare de rând
			for (const auto& q : px) {
				const double dd = q.V - (row.a + row.b * q.U);
				if (dd > bandHalf) pos++; else if (dd < -bandHalf) neg++;
				u0 = js::min2(u0, q.U); u1 = js::max2(u1, q.U); v0 = js::min2(v0, q.V); v1 = js::max2(v1, q.V);
				const long col = std::lround(q.U / step);
				auto f = cols.find(col);
				if (f == cols.end()) cols.emplace(col, std::make_pair(dd, dd));
				else { f->second.first = js::min2(f->second.first, dd); f->second.second = js::max2(f->second.second, dd); }
			}
			const double layer = t / step * (double)cols.size(); // un strat de grosimea liniei, pe lungimea blocului (pixeli)
			const int side = (double)neg <= layer && pos > neg ? 1 : (double)pos <= layer && neg > pos ? -1 : 0;
			if (!side) continue;
			// (4) lipit de rând pe majoritatea lungimii; întins de-a lungul rândului
			int reach = 0;
			for (const auto& kv : cols) if (kv.second.first <= bandHalf && kv.second.second >= -bandHalf) reach++;
			if (!(2 * reach > (int)cols.size())) continue;
			if (!(u1 - u0 > v1 - v0)) continue;
			// (5) nicio gaură: inundare (4 vecini) prin tot ce nu e componenta, de pe marginea cutiei lărgite cu un pixel
			{
				const int X0 = std::max(0, x.x0 - 1), X1 = std::min(w - 1, x.x1 + 1), Y0 = std::max(0, x.y0 - 1), Y1 = std::min(h - 1, x.y1 + 1);
				const int bw = X1 - X0 + 1, bh = Y1 - Y0 + 1;
				std::vector<char> seen((size_t)bw * bh, 0);
				std::vector<int> stk;
				auto push = [&](int X, int Y) {
					if (X < X0 || X > X1 || Y < Y0 || Y > Y1 || A.lab[(size_t)Y * w + X] == c) return;
					char& s = seen[(size_t)(Y - Y0) * bw + (X - X0)];
					if (s) return;
					s = 1; stk.push_back((Y - Y0) * bw + (X - X0));
				};
				for (int X = X0; X <= X1; X++) { push(X, Y0); push(X, Y1); }
				for (int Y = Y0; Y <= Y1; Y++) { push(X0, Y); push(X1, Y); }
				while (!stk.empty()) {
					const int q = stk.back(); stk.pop_back();
					const int X = X0 + q % bw, Y = Y0 + q / bw;
					push(X - 1, Y); push(X + 1, Y); push(X, Y - 1); push(X, Y + 1);
				}
				bool hole = false;
				for (int Y = x.y0; Y <= x.y1 && !hole; Y++) for (int X = x.x0; X <= x.x1; X++) if (A.lab[(size_t)Y * w + X] != c && !seen[(size_t)(Y - Y0) * bw + (X - X0)]) { hole = true; break; }
				if (hole) continue;
			}
			MeasureRest r;
			r.staff = k; r.barL = bars[(size_t)barsOf[(size_t)k][(size_t)i - 1].second].id; r.barR = bars[(size_t)barsOf[(size_t)k][(size_t)i].second].id;
			r.row = j0; r.side = side; r.comp = c;
			r.x = (sx / (double)px.size() + 0.5) * A.fx - 0.5; r.y = (sy / (double)px.size() + 0.5) * A.fy - 0.5;
			r.box = {{(x.x0 + 0.5) * A.fx - 0.5, (x.y0 + 0.5) * A.fy - 0.5, (x.x1 + 0.5) * A.fx - 0.5, (x.y1 + 0.5) * A.fy - 0.5}};
			r.contact = (double)reach / (double)cols.size();
			out.push_back(r);
		}
	}
	return out;
}

} // namespace relations
