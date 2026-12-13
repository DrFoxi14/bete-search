// IDSR · port C++17 · Stratul 2 · portativele din imagine (sprint MUSCIMA, Blocul 1; mandatul CLAUDE.md §7).
// Identitatea portativului: 5 linii paralele, echidistante, mai lungi decât înălțimea lor. Totul în cadrul θ al paginii,
// θ căutat pe toate direcțiile (nicio orizontală presupusă); mărimile sunt calibrate pe pagină: t = moda grosimii rulărilor
// de cerneală pe normală, D = moda distanței dintre rulările subțiri (≤ 2t) consecutive. Fără px absoluți.
//   1. θ = argmax Σ h² · L / n² (h = histograma proiecției cernelii pe normală, n = cerneala, L = întinderea proiecției:
//      concentrarea adimensională), grosier pe 180°, apoi fin în jurul maximului.
//   2. Masca rotită în cadrul (u, v) (cel mai apropiat vecin).
//   3. Pe fiecare coloană u: pieptenele = 5 rulări subțiri cu pasul D ± max(t, D/5) (lanțul lacom de jos în sus pe v).
//   4. Pistele: un pieptene continuă pista (gol ≤ 6 D) cu linia de sus la ≤ max(t, D/5); pistele aceleiași poziții se unesc
//      peste goluri;
//      două piste care se suprapun și pe u și pe v (piepteni care împart linii: fereastra decalată) nu pot fi amândouă
//      portative — rămâne cea cu mai multe coloane; un portativ e mai lung decât înalt (întinderea ≥ 4 D).
//   5. Liniile: mediana pe coșuri de lățime D; întinderea se prelungește cât timp majoritatea liniilor (≥ 3 din 5) are
//      cerneală la poziția lor (golurile ≤ D).
// Fuziunea cu candidații din graf (staffCore), doar dacă direcția rândurilor lor e la ≤ 6° de θ: rândurile primesc
// trăsăturile deschise ale Stratului 1 care stau la ≤ 1.5 t de o linie (cel mult t puncte în afară) și sunt alungite de-a
// lungul ei, fără vârf liber în interiorul portativului și, la un candidat existent, dincolo de întinderea rândului
// lui ori, în interior, doar dacă cerneala liniei nu e îngroșată de-a lungul ei (< 2 × grosimea mediană a liniei) și
// bucata nu e urma unui simbol pe linie (continuarea unei trăsături oprite pe linie, peretele unei fețe); un
// candidat aliniat (rang k ↔ linia k, în ordine sau inversă) se unește, unul contrazis (rangurile pe alte linii:
// fereastra decalată) cade, iar un portativ din imagine fără candidat devine portativ nou dacă fiecare linie are cel
// puțin o trăsătură.
#pragma STDC FP_CONTRACT OFF

#include <algorithm>
#include <cmath>
#include <map>

#include "relations.hpp"

namespace relations {

double ImgStaff::vAt(int k, double u) const {
	const auto& U = us;
	const auto& Vk = vs[k];
	if (U.empty()) return 0;
	if (u <= U.front()) return Vk.front();
	if (u >= U.back()) return Vk.back();
	size_t i = std::upper_bound(U.begin(), U.end(), u) - U.begin();
	const double a = (u - U[i - 1]) / (U[i] - U[i - 1]);
	return Vk[i - 1] * (1 - a) + Vk[i] * a;
}

namespace {
double medianD(std::vector<double> a) {
	if (a.empty()) return 0;
	std::sort(a.begin(), a.end());
	return a[a.size() >> 1];
}
int modeOf(const std::map<int, long long>& h) {
	int k = 0;
	long long b = -1;
	for (const auto& kv : h) if (kv.second > b) { b = kv.second; k = kv.first; } // (egalitate: valoarea mai mică)
	return k;
}
} // namespace

ImgStaves staffImage(const lines::InkModel& M, double fx, double fy) {
	ImgStaves out;
	out.fx = fx; out.fy = fy;
	const int W = M.W, H = M.H, w = W - 2, h = H - 2;
	if (w <= 0 || h <= 0 || M.m.size() != (size_t)W * H) return out;
	auto ink = [&](long x, long y) { return x >= 0 && y >= 0 && x < w && y < h && M.m[(size_t)(y + 1) * W + x + 1]; };
	std::vector<int> px;
	for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) if (ink(x, y)) { px.push_back(x); px.push_back(y); }
	const size_t np = px.size() / 2;
	if (np < 16) return out;
	// 1. θ
	const long off = (long)w + h + 2;
	std::vector<double> hist((size_t)(2 * off + 2), 0.0);
	auto energy = [&](double th, size_t step) {
		std::fill(hist.begin(), hist.end(), 0.0);
		const double c = js::cos(th), s = js::sin(th);
		for (size_t i = 0; i < np; i += step) {
			const long b = std::lround(-px[2 * i] * s + px[2 * i + 1] * c) + off;
			if (b >= 0 && b < (long)hist.size()) hist[(size_t)b] += 1;
		}
		// (concentrarea adimensională: Σ h² raportat la cerneala răspândită uniform pe întinderea L a proiecției, n² / L —
		//  altfel direcția cu mai puține coșuri, latura scurtă a paginii, ar câștiga singură)
		double e = 0, n = 0;
		long lo = -1, hi = -1;
		for (size_t b = 0; b < hist.size(); b++) if (hist[b] > 0) { e += hist[b] * hist[b]; n += hist[b]; if (lo < 0) lo = (long)b; hi = (long)b; }
		return n > 0 ? e * (double)(hi - lo + 1) / (n * n) : 0.0;
	};
	const double DEG = js::PI / 180;
	double bestA = 0, bestE = -1;
	for (int i = 0; i < 360; i++) { const double a = -90 + 0.5 * i, e = energy(a * DEG, 2); if (e > bestE) { bestE = e; bestA = a; } }
	{
		const double a0 = bestA;
		bestE = -1;
		for (int i = 0; i <= 50; i++) { const double a = a0 - 0.5 + 0.02 * i, e = energy(a * DEG, 1); if (e > bestE) { bestE = e; bestA = a; } }
	}
	const double th = bestA * DEG, c = js::cos(th), s = js::sin(th);
	out.th = th;
	// 2. masca rotită
	double umin = 1e300, umax = -1e300, vmin = 1e300, vmax = -1e300;
	for (const auto& q : std::vector<std::array<double, 2>>{{0, 0}, {(double)w, 0}, {0, (double)h}, {(double)w, (double)h}}) {
		const double u = q[0] * c + q[1] * s, v = -q[0] * s + q[1] * c;
		umin = std::min(umin, u); umax = std::max(umax, u); vmin = std::min(vmin, v); vmax = std::max(vmax, v);
	}
	const long u0 = (long)std::floor(umin), v0 = (long)std::floor(vmin);
	const long RW = (long)std::ceil(umax) - u0 + 1, RH = (long)std::ceil(vmax) - v0 + 1;
	std::vector<uint8_t> R((size_t)RW * RH, 0);
	for (long v = 0; v < RH; v++) for (long u = 0; u < RW; u++) {
		const double U = (double)(u + u0), V = (double)(v + v0);
		if (ink(std::lround(U * c - V * s), std::lround(U * s + V * c))) R[(size_t)v * RW + u] = 1;
	}
	auto at = [&](long u, long v) { return u >= 0 && v >= 0 && u < RW && v < RH && R[(size_t)v * RW + u]; };
	// rulările unei coloane: [început, lungime]
	std::vector<std::array<long, 2>> runs;
	auto colRuns = [&](long u) {
		runs.clear();
		long v = 0;
		while (v < RH) {
			if (!R[(size_t)v * RW + u]) { v++; continue; }
			const long a = v;
			while (v < RH && R[(size_t)v * RW + u]) v++;
			runs.push_back({a, v - a});
		}
	};
	std::map<int, long long> hb;
	for (long u = 0; u < RW; u++) { colRuns(u); for (const auto& r : runs) hb[(int)r[1]]++; }
	const int t = modeOf(hb);
	if (t < 1) return out;
	std::map<int, long long> hd;
	std::vector<double> cs;
	for (long u = 0; u < RW; u++) {
		colRuns(u);
		cs.clear();
		for (const auto& r : runs) if (r[1] <= 2 * t) cs.push_back((double)r[0] + (double)(r[1] - 1) / 2);
		for (size_t i = 1; i < cs.size(); i++) hd[(int)std::lround(cs[i] - cs[i - 1])]++;
	}
	const int D = modeOf(hd);
	if (D <= 2 * t) return out;
	const double eps = std::max((double)t, (double)D / 5);
	out.t = t; out.D = D;
	// 3. pieptenii
	struct Hit { long u; std::array<double, 5> c; };
	std::vector<Hit> hits;
	for (long u = 0; u < RW; u++) {
		colRuns(u);
		cs.clear();
		for (const auto& r : runs) if (r[1] <= 2 * t) cs.push_back((double)r[0] + (double)(r[1] - 1) / 2);
		for (size_t i = 0; i < cs.size(); i++) {
			std::array<double, 5> cc{};
			cc[0] = cs[i];
			int n = 1;
			size_t j = i;
			while (n < 5) {
				size_t nx = cs.size();
				for (size_t k = j + 1; k < cs.size(); k++) {
					const double d = cs[k] - cc[n - 1];
					if (d > D + eps) break;
					if (std::fabs(d - D) <= eps) { nx = k; break; }
				}
				if (nx == cs.size()) break;
				cc[n++] = cs[nx];
				j = nx;
			}
			if (n == 5) hits.push_back(Hit{u, cc});
		}
	}
	// 4. pistele
	struct Track { std::vector<int> hs; long uF = 0, uL = 0; double c0L = 0, cm = 0; };
	std::vector<Track> tracks;
	for (int i = 0; i < (int)hits.size(); i++) {
		const Hit& Hh = hits[i];
		int tb = -1;
		double bd = 1e300;
		for (int k = 0; k < (int)tracks.size(); k++) {
			const Track& T = tracks[k];
			if ((double)(Hh.u - T.uL) > 6.0 * D) continue;
			const double d = std::fabs(T.c0L - Hh.c[0]);
			if (d <= eps && d < bd) { bd = d; tb = k; }
		}
		if (tb < 0) { tracks.push_back(Track{}); tb = (int)tracks.size() - 1; tracks[tb].uF = Hh.u; }
		tracks[tb].hs.push_back(i);
		tracks[tb].uL = Hh.u;
		tracks[tb].c0L = Hh.c[0];
	}
	// (capătul pistei: mediana pieptenilor din ultimul / primul pas D al ei)
	auto endC = [&](const Track& T, bool last) {
		std::vector<double> a;
		for (int i : T.hs) if (last ? (double)(T.uL - hits[i].u) <= D : (double)(hits[i].u - T.uF) <= D) a.push_back(hits[i].c[0]);
		return medianD(a);
	};
	auto medC = [&](const Track& T) { std::vector<double> a; for (int i : T.hs) a.push_back(hits[i].c[0]); return medianD(a); };
	for (bool merged = true; merged;) {
		merged = false;
		std::stable_sort(tracks.begin(), tracks.end(), [](const Track& a, const Track& b) { return a.uF < b.uF; });
		for (size_t i = 0; i < tracks.size() && !merged; i++) for (size_t j = 0; j < tracks.size() && !merged; j++) {
			if (i == j) continue;
			Track& A = tracks[i];
			const Track& B = tracks[j];
			if (B.uF <= A.uL) continue;
			const double ca = endC(A, true);
			if (std::fabs(ca - endC(B, false)) > eps) continue;
			bool between = false;
			for (size_t k = 0; k < tracks.size(); k++) if (k != i && k != j && tracks[k].uF > A.uL && tracks[k].uL < B.uF && std::fabs(medC(tracks[k]) - ca) <= eps) between = true;
			if (between) continue;
			A.hs.insert(A.hs.end(), B.hs.begin(), B.hs.end());
			A.uL = B.uL; A.c0L = B.c0L;
			tracks.erase(tracks.begin() + (long)j);
			merged = true;
		}
	}
	for (auto& T : tracks) T.cm = medC(T);
	std::stable_sort(tracks.begin(), tracks.end(), [](const Track& a, const Track& b) { return a.hs.size() != b.hs.size() ? a.hs.size() > b.hs.size() : a.uF < b.uF; });
	std::vector<const Track*> keep;
	for (const auto& T : tracks) {
		if ((double)(T.uL - T.uF) < 4.0 * D) continue;
		bool bad = false;
		for (const Track* K : keep) if (std::fabs(T.cm - K->cm) <= 4.0 * D + eps && T.uF <= K->uL && T.uL >= K->uF) bad = true;
		if (!bad) keep.push_back(&T);
	}
	std::stable_sort(keep.begin(), keep.end(), [](const Track* a, const Track* b) { return a->cm < b->cm; });
	// 5. liniile și întinderea
	for (const Track* T : keep) {
		ImgStaff S;
		std::map<long, std::array<std::vector<double>, 6>> bins; // coș → u, linia 0..4
		for (int i : T->hs) {
			auto& b = bins[(hits[i].u - T->uF) / D];
			b[5].push_back((double)hits[i].u);
			for (int k = 0; k < 5; k++) b[k].push_back(hits[i].c[k]);
		}
		for (auto& kv : bins) {
			S.us.push_back(medianD(kv.second[5]) + (double)u0);
			for (int k = 0; k < 5; k++) S.vs[k].push_back(medianD(kv.second[k]) + (double)v0);
		}
		// (coșuri cu aceeași mediană u: păstrează ordinea strict crescătoare)
		for (size_t i = 1; i < S.us.size(); i++) if (!(S.us[i] > S.us[i - 1])) S.us[i] = S.us[i - 1] + 0.5;
		auto inkCount = [&](long u) {
			int n = 0;
			for (int k = 0; k < 5; k++) {
				const double vv = S.vAt(k, (double)(u + u0)) - (double)v0;
				bool any = false;
				for (long dv = -t; dv <= t && !any; dv++) if (at(u, std::lround(vv) + dv)) any = true;
				if (any) n++;
			}
			return n;
		};
		long lo = T->uF, hi = T->uL;
		for (long u = T->uF - 1, miss = 0; u >= 0 && miss <= D; u--) { if (inkCount(u) >= 3) { lo = u; miss = 0; } else miss++; }
		for (long u = T->uL + 1, miss = 0; u < RW && miss <= D; u++) { if (inkCount(u) >= 3) { hi = u; miss = 0; } else miss++; }
		S.u0 = (double)(lo + u0); S.u1 = (double)(hi + u0);
		S.cols = (int)T->hs.size();
		out.staves.push_back(std::move(S));
	}
	out.ok = true;
	return out;
}

StaffCore fuseImageStaves(const Topo& T, const StaffCore& SC, const ImgStaves& IS, const lines::InkModel* M) {
	if (!IS.ok || IS.staves.empty()) return SC;
	const auto& strokes = T.strokes;
	const auto& edges = T.g->edges;
	const int N = (int)strokes.size();
	// (siguranța: dacă graful are deja portative, direcția lor — media pe unghi dublu a rândurilor, ponderată cu cerneala —
	//  trebuie să fie cea din imagine, la ≤ 6°: pragul de consens aprobat pentru Stratul 2; altfel imaginea nu se folosește)
	{
		double sx = 0, sy = 0;
		for (const auto& St : SC.staves) for (const auto& r : St.rows) {
			std::vector<Pair> p;
			for (int z : r) for (int e : strokes[z].edges) for (const auto& q : edges[e].points) p.push_back(q);
			if (p.size() < 2) continue;
			double mx = 0, my = 0;
			for (const auto& q : p) { mx += q[0]; my += q[1]; }
			mx /= (double)p.size(); my /= (double)p.size();
			double xx = 0, yy = 0, xy = 0;
			for (const auto& q : p) { const double dx = q[0] - mx, dy = q[1] - my; xx += dx * dx; yy += dy * dy; xy += dx * dy; }
			const double a2 = js::atan2(2 * xy, xx - yy);
			sx += (double)p.size() * js::cos(a2); sy += (double)p.size() * js::sin(a2);
		}
		if (sx != 0 || sy != 0) {
			const double thG = js::atan2(sy, sx) / 2, thI = js::atan2(js::sin(IS.th) * IS.fy, js::cos(IS.th) * IS.fx);
			double d = std::fmod(std::fabs(thG - thI), js::PI);
			if (d > js::PI / 2) d = js::PI - d;
			if (d > 6 * js::PI / 180) return SC;
		}
	}
	const double c = js::cos(IS.th), s = js::sin(IS.th), tol = 1.5 * IS.t, D = IS.D;
	// trăsăturile deschise în cadrul (u, v) de lucru
	struct UV { std::vector<std::array<double, 2>> p, e; double ua = 1e300, ub = -1e300, va = 1e300, vb = -1e300; };
	std::vector<UV> uv(N);
	for (const auto& z : strokes) {
		if (z.closed || z.ends.size() != 2) continue;
		UV& o = uv[z.id];
		for (int n : z.ends) {
			const auto& Nd = T.g->nodes[n];
			const double xw = (Nd.x + 0.5) / IS.fx - 0.5, yw = (Nd.y + 0.5) / IS.fy - 0.5;
			o.e.push_back({xw * c + yw * s, -xw * s + yw * c});
		}
		for (int e : z.edges) for (const auto& q : edges[e].points) {
			const double xw = (q[0] + 0.5) / IS.fx - 0.5, yw = (q[1] + 0.5) / IS.fy - 0.5;
			const double u = xw * c + yw * s, v = -xw * s + yw * c;
			o.p.push_back({u, v});
			o.ua = std::min(o.ua, u); o.ub = std::max(o.ub, u); o.va = std::min(o.va, v); o.vb = std::max(o.vb, v);
		}
	}
	// banda fiecărei linii: trăsăturile întregi la ≤ tol de linie, alungite de-a lungul ei
	// (abaterile scheletului la joncțiunile cu simboluri groase: cel mult t puncte în afara benzii — zgomotul de lungimea
	//  grosimii liniei)
	// (cerneala pe linie · sprint MUSCIMA) Zgomotul se iartă doar unei trăsături care stă pe linie: cel puțin un punct al
	//  ei e în bandă. Altfel o trăsătură de cel mult t puncte (o muchie scurtă între două joncțiuni, oriunde pe pagină)
	//  trecea testul fără să atingă linia și intra în banda liniei 0 a fiecărui portativ peste care trece pe u —
	//  rândurile primeau bucăți de pe alte portative (W-46 p0: rândul 0 cu bucăți de la 600–1700 px).
	// (cotul capătului · sprint MUSCIMA) O trăsătură respinsă doar de punctele aflate la < ½ D (un pas al portativului din
	//  imagine) de capetele ei — acolo scheletul liniei cotește spre nodul joncțiunii cu simbolul care o taie — intră în bandă
	//  dacă are un trup pe linie (punctele din bandă aflate la ≥ ½ D de ambele capete se întind pe u cel puțin un spațiu D:
	//  o bucată de linie, nu un fragment de cap ori de grindă lipit de ea) și nicio altă trăsătură din banda aceleiași
	//  linii nu i se suprapune pe u: o grindă culcată pe linie, cu capetele cotite în tije, stă peste bucata liniei de
	//  dedesubt; bucățile liniei, rupte la joncțiuni, sunt disjuncte. Invariantul: incidența la capete + ordinea pe linie.
	// (deriva · sprint MUSCIMA) Tot ca „cot” (deci cu aceeași gardă de suprapunere pe u) intră și bucata cu trup pe linie
	//  care nu-și părăsește poziția: TOATE punctele ei stau la < ¼ D de linia k (mai aproape de linie decât de jumătatea
	//  pasului spre spațiul vecin), oricâte depășesc banda — linia trasă ori scanată derivă lent cu 1–2 grosimi față de
	//  pieptene (V1: ~120 de bucăți lungi respinse de 3–47 puncte la 3,1–5,5 px, ~65 rămâneau fără rând).
	const int NS = (int)IS.staves.size();
	std::vector<std::array<std::vector<int>, 5>> band(NS), elbow(NS);
	// (interiorul rândului · maratonul #2) grosimea liniei k din imagine la abscisa u: rularea pe normală care conține
	// cerneala cea mai apropiată de linie (la ≤ tol), plafonată la D de fiecare parte; mediana ei pe toată întinderea
	// portativului e grosimea liniei (auto-calibrată pe linie, mandatul §7). O bucată din bandă e „subțire” dacă mediana
	// grosimii liniei de-a lungul ei (fără câte D/4 la capete, unde o taie simbolurile) rămâne sub dublul ei.
	auto inkW = [&](double U, double V) { if (!M) return false; const long x = std::lround(U * c - V * s), y = std::lround(U * s + V * c); return x >= 0 && y >= 0 && x < M->W - 2 && y < M->H - 2 && M->m[(size_t)(y + 1) * M->W + x + 1] != 0; };
	auto runAt = [&](const ImgStaff& S, int k, double u) {
		const double v = S.vAt(k, u);
		double v0 = 0;
		bool f = false;
		for (int d = 0; d <= (int)std::ceil(tol) && !f; d++) for (int sg : {1, -1}) { if (d == 0 && sg < 0) continue; if (inkW(u, v + sg * d)) { v0 = v + sg * d; f = true; break; } }
		if (!f) return 0.0;
		int lo = 0, hi = 0;
		while (hi - lo <= D && inkW(u, v0 + lo - 1)) lo--;
		while (hi - lo <= D && inkW(u, v0 + hi + 1)) hi++;
		return (double)(hi - lo + 1);
	};
	std::map<std::pair<int, int>, double> lineMed;
	auto lineMedian = [&](int si, int k) {
		const auto key = std::make_pair(si, k);
		auto it = lineMed.find(key);
		if (it != lineMed.end()) return it->second;
		const ImgStaff& S = IS.staves[si];
		std::vector<double> v;
		for (double u = S.u0; u <= S.u1; u += 1) { const double r = runAt(S, k, u); if (r > 0) v.push_back(r); }
		return lineMed[key] = medianD(v);
	};
	auto thinOnLine = [&](int si, int k, int z) {
		if (!M) return false;
		const double m = lineMedian(si, k);
		if (!(m > 0)) return false;
		std::vector<double> v;
		const double ea = uv[z].ua + D / 4, eb = uv[z].ub - D / 4;
		for (double u = ea; u <= eb; u += 1) v.push_back(runAt(IS.staves[si], k, u));
		if (v.empty()) return false;
		return medianD(v) < 2 * m;
	};
	// (interiorul rândului · maratonul #2) bucata nu e o urmă a unui simbol desenată pe linie. Partea unui capăt de bucată:
	// trăsăturile din nodul lui (afară de ea) care ies din banda liniei — punctul lor cel mai depărtat de linie, pe
	// normală, dincolo de tol — după partea în care ies (1 = +n, 2 = −n, 3 = ambele, 0 = niciuna). Refuzate:
	//  (i) un capăt fără nimic care iese (0, fără masă) și celălalt atins dintr-o singură parte (1 / 2): bucata continuă pe
	//      linie trăsătura care se oprește pe ea — grinda trasă din vârful tijei de-a lungul liniei (P2a#2), conturul unui
	//      cap pe linie (P4b#2); sub Single-Pen linia singură nu le deosebește;
	//  (ii) peretele: ambele capete atinse din aceeași singură parte, iar trăsăturile lor se leagă printr-o cerneală care
	//      nu e linie (trăsăturile benzii ori ale rândurilor de-a lungul lui θ nu contează), în întinderea bucății ± D —
	//      bucata închide atunci o față cu ele: peretele unui cap gol culcat pe linie (P9 P1-1.S8.φ0).
	//  Bucata dintre două simboluri care traversează ori ating linia, ori cea care atinge o masă, rămâne „subțire”.
	std::vector<char> isBand(N, 0);
	auto sideMask = [&](int si, int k, int z, int n) {
		int mask = 0;
		for (int y : T.strokesAt[n]) {
			if (y == z || uv[y].p.empty()) continue;
			double best = 0;
			for (const auto& q : uv[y].p) { const double dv = q[1] - IS.staves[si].vAt(k, q[0]); if (std::fabs(dv) > std::fabs(best)) best = dv; }
			if (std::fabs(best) > tol) mask |= best > 0 ? 1 : 2;
		}
		return mask;
	};
	auto notSymbolTrace = [&](int si, int k, int z) {
		if (strokes[z].ends.size() != 2) return false;
		const int a = strokes[z].ends[0], b = strokes[z].ends[1];
		const int ma = sideMask(si, k, z, a), mb = sideMask(si, k, z, b);
		const bool Ma = !T.g->nodes[a].masses.empty(), Mb = !T.g->nodes[b].masses.empty();
		if ((!ma && !Ma && (mb == 1 || mb == 2)) || (!mb && !Mb && (ma == 1 || ma == 2))) return false; // (i)
		if (ma != mb || ma == 0 || ma == 3) return true;
		// (ii) peretele
		const double lo = uv[z].ua - D, hi = uv[z].ub + D;
		auto inside = [&](int y) { if (uv[y].p.empty()) return false; for (const auto& q : uv[y].p) if (q[0] < lo || q[0] > hi) return false; return true; };
		auto lineLike = [&](int y) { if (!isBand[y]) return false; if (uv[y].e.size() != 2) return true; return std::fabs(uv[y].e[1][1] - uv[y].e[0][1]) <= std::fabs(uv[y].e[1][0] - uv[y].e[0][0]); };
		std::vector<char> seen(N, 0);
		std::vector<int> st;
		for (int y : T.strokesAt[a]) if (y != z && !lineLike(y) && inside(y)) { seen[y] = 1; st.push_back(y); }
		while (!st.empty()) {
			const int y = st.back(); st.pop_back();
			for (int n : strokes[y].ends) {
				if (n == b) return false;
				for (int w : T.strokesAt[n]) if (w != z && !seen[w] && !lineLike(w) && inside(w)) { seen[w] = 1; st.push_back(w); }
			}
		}
		return true;
	};
	const double hD = 0.5 * D;
	for (int z = 0; z < N; z++) {
		const UV& o = uv[z];
		if (o.p.empty() || o.ub - o.ua < o.vb - o.va) continue;
		auto nearEnd = [&](const std::array<double, 2>& q) { for (const auto& e : o.e) if (std::hypot(q[0] - e[0], q[1] - e[1]) < hD) return true; return false; };
		for (int si = 0; si < NS; si++) {
			const ImgStaff& S = IS.staves[si];
			if (o.ua < S.u0 - D || o.ub > S.u1 + D) continue;
			int kE = -1;
			bool placed = false;
			for (int k = 0; k < 5 && !placed; k++) {
				int outN = 0, outF = 0;
				double bLo = 1e300, bHi = -1e300, dmx = 0;
				for (const auto& q : o.p) {
					const double dq = std::fabs(q[1] - S.vAt(k, q[0]));
					dmx = std::max(dmx, dq);
					const bool in = dq <= tol, ne = nearEnd(q);
					if (in && !ne) { bLo = std::min(bLo, q[0]); bHi = std::max(bHi, q[0]); }
					if (!in) { outN++; if (!ne) outF++; }
				}
				const bool body = bHi - bLo >= D;
				if (outN <= IS.t && outN < (int)o.p.size()) { band[si][k].push_back(z); placed = true; }
				else if (kE < 0 && body && (outF <= IS.t || dmx < 0.25 * D)) kE = k;
			}
			if (!placed && kE >= 0) elbow[si][kE].push_back(z);
		}
	}
	for (int si = 0; si < NS; si++) for (int k = 0; k < 5; k++) {
		std::vector<int> acc;
		for (int z : elbow[si][k]) {
			bool over = false;
			for (const auto* L : {&band[si][k], &elbow[si][k]}) for (int y : *L) if (y != z && uv[y].ub > uv[z].ua && uv[y].ua < uv[z].ub) over = true;
			if (!over) acc.push_back(z);
		}
		for (int z : acc) band[si][k].push_back(z);
	}
	// rangul fiecărei trăsături în candidații din graf
	struct RK { int st = -1, r = -1; };
	std::vector<RK> rankOf(N);
	for (int j = 0; j < (int)SC.staves.size(); j++) for (int r = 0; r < 5; r++) for (int z : SC.staves[j].rows[r]) rankOf[z] = RK{j, r};
	for (const auto& A : band) for (const auto& L : A) for (int z : L) isBand[z] = 1;
	for (int j = 0; j < (int)SC.staves.size(); j++) for (int r = 0; r < 5; r++) for (int z : SC.staves[j].rows[r]) isBand[z] = 1;
	std::vector<char> consumed(SC.staves.size(), 0), taken(N, 0);
	StaffCore out;
	out.signals = SC.signals;
	std::vector<CoreStaff> made;
	int nChanged = 0;
	for (int si = 0; si < NS; si++) {
		// candidații de pe acest portativ: pe fiecare rang, linia cu cele mai multe puncte
		std::map<int, std::array<std::array<double, 5>, 5>> on;
		for (int k = 0; k < 5; k++) for (int z : band[si][k]) {
			const RK& q = rankOf[z];
			if (q.st < 0 || consumed[q.st]) continue;
			auto it = on.find(q.st);
			if (it == on.end()) { std::array<std::array<double, 5>, 5> zero{}; it = on.emplace(q.st, zero).first; }
			it->second[q.r][k] += (double)uv[z].p.size();
		}
		std::vector<std::pair<int, int>> aligned; // (candidat, sens: +1 rang k ↔ linia k, −1 rang k ↔ linia 4 − k)
		std::vector<int> contra;
		for (const auto& kv : on) {
			bool up = true, dn = true;
			int def = 0;
			for (int r = 0; r < 5; r++) {
				int bk = -1;
				double bn = 0;
				for (int k = 0; k < 5; k++) if (kv.second[r][k] > bn) { bn = kv.second[r][k]; bk = k; }
				if (bk < 0) continue;
				def++;
				if (bk != r) up = false;
				if (bk != 4 - r) dn = false;
			}
			if (def && (up || dn)) aligned.push_back({kv.first, up ? 1 : -1});
			else contra.push_back(kv.first);
		}
		CoreStaff St;
		for (const auto& a : aligned) {
			const CoreStaff& C = SC.staves[a.first];
			for (int r = 0; r < 5; r++) {
				const int k = a.second > 0 ? r : 4 - r;
				for (int z : C.rows[r]) if (!taken[z]) { St.rows[k].push_back(z); taken[z] = 1; }
			}
			for (int z : C.witnesses) St.witnesses.push_back(z);
			for (int z : C.proposers) St.proposers.push_back(z);
			consumed[a.first] = 1;
		}
		for (int j : contra) consumed[j] = 1;
		// eliberează trăsăturile candidaților contraziși (nu sunt rânduri ale altui portativ)
		// continuitatea liniei: o trăsătură din bandă intră în rând doar dacă la FIECARE capăt linia continuă — o altă trăsătură
		// a aceluiași rând sau din banda aceleiași linii pleacă din nodul capătului — ori capătul e la marginea portativului
		// (≤ D de capetele lui). Tăierea e punctul fix cel mai mare: lanțurile atârnate (un steag, un fragment izolat, o grindă
		// care pleacă din linie spre vârful unei tije) cad cu totul.
		int added = 0;
		const ImgStaff& IMS = IS.staves[si];
		auto nodeU = [&](int n) { const auto& Nd = T.g->nodes[n]; const double xw = (Nd.x + 0.5) / IS.fx - 0.5, yw = (Nd.y + 0.5) / IS.fy - 0.5; return xw * c + yw * s; };
		for (int k = 0; k < 5; k++) {
			std::vector<char> inRow(N, 0), elig(N, 0);
			// (un candidat din graf aliniat își păstrează interiorul: rândul lui crește doar dincolo de capetele întinderii lui —
			//  în interior, cerneala din bandă poate fi peretele comun al unui cap cu linia, ambiguu sub Single-Pen)
			// (interiorul rândului · maratonul #2) ... afară de bucata SUBȚIRE: în interior, o bucată din bandă intră în rând
			//  dacă imaginea nu arată o a doua urmă de peniță pe linie de-a lungul ei (grosimea mediană a liniei sub dublul
			//  grosimii ei pe tot portativul). O grindă ori peretele unui cap culcat pe linie îngroașă cerneala liniei; bucata
			//  liniei dintre două simboluri rămâne cât linia. Fără ea, bucățile liniei dintre tijele unui grup cu grinzi (W-07,
			//  W-43) rămâneau trăsături neexplicate și murdăreau tijele care le ating. Pen Test: o linie e linie cu orice
			//  peniță; o grindă ori un cap trase pe linie adaugă cerneală pe normală; o trăsătură suprapusă exact peste linie nu
			//  se vede pentru nimeni (ca la grinda pe linie și la poarta pintenului). Invariantul: banda liniei (neschimbată) și
			//  comparația cu grosimea aceleiași linii pe pagină; nicio mărime în pixeli. Stratul 2.
			//  Linia singură nu deosebește însă o urmă de același pix suprapusă exact peste ea: bucata care continuă pe linie
			//  o trăsătură oprită pe linie ori închide o față cu cerneala de la capetele ei rămâne în afara rândului
			//  (`notSymbolTrace`; incidența, partea pe normală, conexiunea în întinderea bucății ± D).
			double ra = 1e300, rb = -1e300;
			for (int z : St.rows[k]) { inRow[z] = 1; if (!uv[z].p.empty()) { ra = std::min(ra, uv[z].ua); rb = std::max(rb, uv[z].ub); } }
			std::vector<int> cand;
			for (int z : band[si][k]) if (!taken[z] && (rankOf[z].st < 0 || consumed[rankOf[z].st])) {
				if (!aligned.empty() && ra <= rb && !(uv[z].ub <= ra || uv[z].ua >= rb) && !(thinOnLine(si, k, z) && notSymbolTrace(si, k, z))) continue;
				cand.push_back(z); elig[z] = 1;
			}
			// (vârful liber: un capăt din interiorul portativului fără nicio altă trăsătură și fără masă — un fragment de steag,
			//  o liniuță, un punct; o linie de portativ nu se termină în mijlocul portativului)
			// (ordinea pe linie · sprint MUSCIMA) Nici capătul care, pe linia pieptenelui, (a) are în față bucata următoare a
			//  aceleiași linii peste un gol pe care nicio altă bucată din banda liniei nu-l acoperă — cele două sunt consecutive
			//  pe linie: linia tipărită are goluri de hârtie, iar scheletul se rupe sub un simbol plin așezat pe ea (pauza
			//  doime) —, ori (b) nu are dincolo de el nicio bucată a liniei — e capătul liniei însăși (întinderea pieptenelui
			//  poate include acolada sistemului). Un fragment de steag de lângă o linie continuă are capetele acoperite de
			//  bucata liniei: rămâne vârf liber. Invariantul: ordinea bucăților pe linie (nicio lungime, nicio cerneală).
			std::vector<int> rowZ(St.rows[k].begin(), St.rows[k].end());
			rowZ.insert(rowZ.end(), cand.begin(), cand.end());
			auto lineOrder = [&](int z, double un) {
				const bool right = std::fabs(un - uv[z].ub) < std::fabs(un - uv[z].ua); // capătul din dreapta (pe u) al lui z
				bool beyond = false;
				int ny = -1;
				for (int y : rowZ) {
					if (y == z || uv[y].p.empty()) continue;
					if (right ? uv[y].ub > uv[z].ub : uv[y].ua < uv[z].ua) beyond = true;
					if (right ? uv[y].ua < uv[z].ub : uv[y].ub > uv[z].ua) continue; // y nu e în întregime dincolo de capăt
					if (ny < 0 || (right ? uv[y].ua < uv[ny].ua : uv[y].ub > uv[ny].ub)) ny = y;
				}
				if (!beyond) return true; // (b)
				if (ny < 0) return false;
				const double lo = right ? uv[z].ub : uv[ny].ub, hi = right ? uv[ny].ua : uv[z].ua;
				for (int y : rowZ) if (y != z && y != ny && !uv[y].p.empty() && uv[y].ub > lo && uv[y].ua < hi) return false;
				return true; // (a)
			};
			std::vector<char> keepZ(N, 0);
			for (int z : cand) {
				bool ok = true;
				for (int n : strokes[z].ends) {
					const double un = nodeU(n);
					if (un <= IMS.u0 + D || un >= IMS.u1 - D) continue;
					if (!T.g->nodes[n].masses.empty()) continue;
					bool other = false;
					for (int y : T.strokesAt[n]) if (y != z) { other = true; break; }
					if (!other && !lineOrder(z, un)) { ok = false; break; }
				}
				keepZ[z] = ok ? 1 : 0;
			}
			for (int z : cand) elig[z] = keepZ[z];
			for (int z : cand) if (elig[z]) { St.rows[k].push_back(z); taken[z] = 1; added++; }
		}
		bool full = true;
		for (int k = 0; k < 5; k++) if (St.rows[k].empty()) full = false;
		const char* action = aligned.empty() ? "nou" : aligned.size() > 1 ? "unit" : "completat";
		if (!full) {
			for (int k = 0; k < 5; k++) for (int z : St.rows[k]) taken[z] = 0;
			for (const auto& a : aligned) consumed[a.first] = 0;
			for (int j : contra) consumed[j] = 0;
			nChanged++;
			out.signals.push_back(jobj({{"kind", jstr("portativ-din-imagine")}, {"action", jstr("fără-rânduri")}, {"cols", jnum(IS.staves[si].cols)}, {"note", jstr("pieptenele de 5 linii nu are trăsături ale Stratului 1 pe fiecare linie")}}));
			continue;
		}
		for (int k = 0; k < 5; k++) St.rows[k] = sortedInts(St.rows[k]);
		// martorii unui portativ nou: trăsăturile care ating toate cele 5 rânduri
		if (St.witnesses.empty()) {
			std::vector<int> rk(N, -1);
			for (int k = 0; k < 5; k++) for (int z : St.rows[k]) rk[z] = k;
			for (const auto& z : strokes) {
				if (rk[z.id] >= 0 || z.closed) continue;
				int mask = 0;
				for (int n : z.nodes) for (int y : T.strokesAt[n]) if (y != z.id && rk[y] >= 0) mask |= 1 << rk[y];
				if (mask == 31) St.witnesses.push_back(z.id);
			}
		}
		St.witnesses = sortedInts(St.witnesses);
		St.proposers = sortedInts(St.proposers);
		std::vector<int> dropped(contra.begin(), contra.end());
		const bool changed = aligned.size() != 1 || added > 0 || !dropped.empty();
		if (changed) { nChanged++; out.signals.push_back(jobj({{"kind", jstr("portativ-din-imagine")}, {"action", jstr(action)}, {"cols", jnum(IS.staves[si].cols)}, {"added", jnum(added)}, {"dropped", jnum((double)dropped.size())}, {"note", jstr("5 linii echidistante în imagine (θ, t, D calibrate pe pagină); rândurile = trăsăturile din banda liniilor")}})); }
		made.push_back(std::move(St));
	}
	for (auto& St : made) out.staves.push_back(std::move(St));
	for (size_t j = 0; j < SC.staves.size(); j++) if (!consumed[j]) {
		bool clash = false;
		for (const auto& r : SC.staves[j].rows) for (int z : r) if (taken[z]) clash = true;
		if (!clash) out.staves.push_back(SC.staves[j]);
	}
	if (nChanged) out.signals.push_back(jobj({{"kind", jstr("portative-imagine")}, {"thetaDeg", jnum(IS.th * 180 / js::PI)}, {"t", jnum(IS.t)}, {"D", jnum(IS.D)}, {"staves", jnum((double)NS)}}));
	return out;
}

} // namespace relations
