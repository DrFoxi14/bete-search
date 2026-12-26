/* engine2 · contractul Stratului 4 (G, citit strict de `idsr --brain`). Obiectele reconstruite devin faptele nucleului:
   portativele (cu rândurile lor V = a + b·U în cadrul θ al paginii), barele, tijele cu capetele și grinzile lor, grupele
   de grinzi. Cerneala reziduală (Render-and-Subtract) intră întreagă, ca elemente cu incidența lor (ce cap / tijă /
   grindă / bară / rând ating): o așchie lipită de un obiect, nicăieri mai departe de un pix de el, e conturul lui
   (explicat); restul e cerneală neexplicată, pe care Stratul 4 o folosește ca să nu afirme. Din cerneala reziduală curată
   se propun doar ipoteze (punctul de prelungire, steagul), niciodată fapte: ecuația măsurii le judecă.
   Geometria intră în Stratul 4 doar ca ordine: u = poziția pe direcția portativului, în S. */
#include "core.hpp"
#include <cstdlib>
#include <set>
#include <numeric>
#include <array>
#include <bitset>
#include <map>

namespace e2 {

namespace {

struct Frame { double U0 = 0, U1 = 0, S = 0, a[5] = {}, b[5] = {}; };

} // namespace

// semnul tăiat de o linie de portativ: două bucăți care se privesc peste rândul ei, pe aceleași coloane, sunt una singură
static int across(const Page& P, std::vector<int>& lab, int nc) {
	std::vector<int> up((size_t)nc + 1);
	for (int i = 0; i <= nc; i++) up[(size_t)i] = i;
	const auto root = [&](int a) { while (up[(size_t)a] != a) a = up[(size_t)a]; return a; };
	const double half = 0.5 * P.cal.tl + 0.5 * P.cal.w + 1.5;
	for (const Staff& f : P.staves) for (int li = 0; li < 5; li++) {
		std::map<std::pair<int, int>, int> face;
		const int x0 = std::max(0, f.x0), n = std::min(P.W - 1, f.x1) - x0 + 1, R = (int)std::ceil(half);
		if (n < 1) continue;
		std::vector<int> side[2]; // prima cerneală liberă de deasupra și de sub rând, pe fiecare coloană
		for (int s = 0; s < 2; s++) for (int i = 0; i < n; i++) {
			int z = 0;
			for (int d = 0; d <= half && !z; d++) { const int q = (int)std::lround(f.yAt(li, x0 + i) + (s ? d : -d)); if (q >= 0 && q < P.H && !P.rendered[(size_t)q * P.W + x0 + i]) z = lab[(size_t)q * P.W + x0 + i]; }
			side[s].push_back(z);
		}
		// (o trăsătură oblică iese de cealaltă parte a rândului puțin mai încolo: cel mult cât e rândul de gros)
		for (int i = 0; i < n; i++) if (const int a = side[0][(size_t)i]) {
			for (int d = 0; d <= R; d++) { int b = 0; for (int t : {i - d, i + d}) if (!b && t >= 0 && t < n) b = side[1][(size_t)t]; if (b) { if (b != a) face[{a, b}]++; break; } }
		}
		for (const auto& z : face) if (z.second >= P.cal.tl) up[(size_t)std::max(root(z.first.first), root(z.first.second))] = std::min(root(z.first.first), root(z.first.second));
	}
	std::vector<int> id((size_t)nc + 1, 0);
	int n = 0;
	for (int i = 1; i <= nc; i++) if (root(i) == i) id[(size_t)i] = ++n;
	for (int& l : lab) if (l) l = id[(size_t)root(l)];
	return n;
}

std::string contractJSON(Page& P) {
	P.found.clear();
	const double S = P.cal.S, w = P.cal.w;
	const int W = P.W, H = P.H;
	const double ik = 1 / P.k; // (ieșirea e în pixelii imaginii primite)
	const Pt org = P.out({0, 0});
	auto UV = [&](Pt p) { return Pt{dot(p, P.d0), dot(p, P.n0)}; };
	// cadrul fiecărui portativ: rândurile ca drepte V = a + b·U (cele mai mici pătrate pe linia măsurată)
	std::vector<Frame> F(P.staves.size());
	for (size_t k = 0; k < P.staves.size(); k++) {
		const Staff& st = P.staves[k];
		F[k].S = st.S; F[k].U0 = 1e18; F[k].U1 = -1e18;
		for (int li = 0; li < 5; li++) {
			double n = 0, su = 0, sv = 0, suu = 0, suv = 0;
			for (size_t i = 0; i < st.L[li].y.size(); i += 2) {
				Pt q = UV({(double)st.x0 + i, st.L[li].y[i]});
				n++; su += q.x; sv += q.y; suu += q.x * q.x; suv += q.x * q.y;
				F[k].U0 = std::min(F[k].U0, q.x); F[k].U1 = std::max(F[k].U1, q.x);
			}
			double den = n * suu - su * su;
			F[k].b[li] = std::fabs(den) > 1e-9 ? (n * suv - su * sv) / den : 0;
			F[k].a[li] = (sv - F[k].b[li] * su) / std::max(1.0, n);
		}
	}
	// portativul unui punct = cel al cărui bandă de rânduri e cea mai apropiată pe normală; u = (U − U0) / S
	auto locate = [&](Pt p, double* band = nullptr, double* pos = nullptr) {
		int best = 0; double bd = 1e18;
		for (size_t k = 0; k < F.size(); k++) {
			const Staff& st = P.staves[k]; // (liniile urmărite, nu dreapta prin ele: hârtia se curbează)
			double y0 = st.yAt(0, p.x), y4 = st.yAt(4, p.x), d = p.y < y0 ? y0 - p.y : p.y > y4 ? p.y - y4 : 0;
			if (d < bd) { bd = d; best = (int)k; }
		}
		if (band) *band = bd;
		if (pos) { const Staff& st = P.staves[(size_t)best]; const double y0 = st.yAt(0, p.x); *pos = 4 * (p.y - y0) / (st.yAt(4, p.x) - y0); }
		return best;
	};
	auto posOn = [&](int k, Pt p) { const Staff& st = P.staves[(size_t)k]; const double y0 = st.yAt(0, p.x), y4 = st.yAt(4, p.x); return 4 * (p.y - y0) / (y4 - y0); }; // (pe liniile urmărite, care se curbează odată cu hârtia, nu pe dreapta prin ele)
	auto uOf = [&](int k, Pt p) { return (UV(p).x - F[k].U0) / F[k].S; };
	// barele: portativele pe care le traversează de la prima la ultima linie
	std::vector<std::vector<int>> barSt(P.bars.size());
	std::vector<std::vector<std::pair<double, int>>> barsOn(F.size());
	for (size_t b = 0; b < P.bars.size(); b++) {
		Pt qa = UV(P.bars[b].s.a), qb = UV(P.bars[b].s.b);
		double U = (qa.x + qb.x) / 2, lo = std::min(qa.y, qb.y) - 0.6 * S, hi = std::max(qa.y, qb.y) + 0.6 * S;
		for (size_t k = 0; k < F.size(); k++) {
			const double xm = (P.bars[b].s.a.x + P.bars[b].s.b.x) / 2, v0 = UV({xm, P.staves[k].yAt(0, xm)}).y, v4 = UV({xm, P.staves[k].yAt(4, xm)}).y;
			if (U < F[k].U0 - S || U > F[k].U1 + S || std::min(v0, v4) < lo || std::max(v0, v4) > hi) continue;
			barSt[b].push_back((int)k);
			barsOn[k].push_back({uOf((int)k, (P.bars[b].s.a + P.bars[b].s.b) * 0.5), (int)b});
		}
	}
	for (auto& v : barsOn) std::sort(v.begin(), v.end());
	// tijele și capetele: portativul tijei = al capului ei cel mai apropiat de un portativ (celelalte urcă ori coboară de la el
	// pe linii suplimentare); capetele tijei stau pe el
	std::vector<int> stemSt(P.stems.size()), headSt(P.heads.size());
	for (size_t h = 0; h < P.heads.size(); h++) headSt[h] = locate(P.heads[h].c);
	for (size_t s = 0; s < P.stems.size(); s++) {
		const Stem& st = P.stems[s];
		double bd = 1e18;
		for (int h : st.heads) { double d; const int k = locate(P.heads[h].c, &d); if (d < bd) { bd = d; stemSt[s] = k; } }
		for (int h : st.heads) headSt[h] = stemSt[s];
	}
	std::vector<std::vector<int>> stemBeams(P.stems.size());
	std::vector<int> beamCount(P.stems.size(), 0), par(P.stems.size());
	for (size_t s = 0; s < par.size(); s++) par[s] = (int)s;
	auto find = [&](int a) { while (par[a] != a) { par[a] = par[par[a]]; a = par[a]; } return a; };
	for (size_t b = 0; b < P.beams.size(); b++) for (int s : {P.beams[b].s1, P.beams[b].s2}) {
		stemBeams[s].push_back((int)b);
		beamCount[s] = std::max(beamCount[s], P.beams[b].level + 1);
		par[find(s)] = find(P.beams[b].s1);
	}
	// cerneala reziduală: componente (8 vecini); un punct de pix e cea mai mică urmă cu sens, sub ½ w² e praf. Conectivitate
	// nedistructivă: la traversarea unei linii de portativ, cerneala originală a rândului (pixelii lui ne-puri: rulajul nu
	// e subțire, un simbol trece prin el) rămâne a simbolului — o tijă, o pauză, un arc tăiat de rânduri e o singură
	// componentă; o componentă doar din rând (fără cerneală liberă) e linia însăși
	const size_t N = (size_t)W * H;
	// punctul de prelungire, căutat de la cap: o pată rotundă, mică, cu hârtie în jur, în dreapta capetelor unei tije, la cel mult ¾
	// dintr-un spațiu de treapta unuia dintre ele. Cerneala ei e a punctului, oricâtă din ea a fost redesenată ca rând ori ca marginea
	// unui cap. Pata de deasupra ori de sub un cap (staccato) și cea de lângă bară (repetiția) nu sunt ale lui
	struct AugDot { std::vector<int> px; int head; bool sure; };
	std::vector<AugDot> aug;
	{
		struct Try { AugDot d; double du; };
		std::vector<Try> tries;
		const std::vector<Spot> spot = spots(P);
		for (const Spot& s : spot) {
			const double e1 = s.x1 - s.x0 + 1, e2 = s.y1 - s.y0 + 1;
			if (s.att > 0.5 * w || s.near > 0.35 || std::max(e1, e2) > 2 * std::min(e1, e2) || s.m.n < 0.45 * w * w) continue;
			const Pt z = s.m.mean(); double zp; const int k = locate(z, nullptr, &zp); const double zu = uOf(k, z);
			int best = -1; double bs = 1e18, bd = 0, bp = 0; bool over = false;
			for (size_t h = 0; h < P.heads.size(); h++) {
				if (headSt[h] != k) continue;
				const double hp = posOn(k, P.heads[h].c), hu = uOf(k, P.heads[h].c), gap = std::fabs(hp - zp);
				over = over || (std::fabs(hu - zu) <= 0.45 && gap > 0.5 && gap <= 2.5);
				if (P.heads[h].stem < 0 || zu - hu <= 0.25 || zu - hu > 3.5) continue;
				double uh = hu;
				for (int g : P.stems[(size_t)P.heads[h].stem].heads) if (const double ug = uOf(k, P.heads[(size_t)g].c); ug < zu - 0.25) uh = std::max(uh, ug);
				if (zu - uh > 2.4 || gap > 0.9 || gap + zu - uh >= bs) continue;
				bool clear = true;
				for (const auto& b : barsOn[k]) clear = clear && !(b.first > uh && b.first < zu);
				for (size_t g = 0; g < P.heads.size() && clear; g++) if (g != h && headSt[g] == k) { const double u2 = uOf(k, P.heads[g].c); clear = !(u2 > uh + 0.25 && u2 < zu + 0.5 && std::fabs(posOn(k, P.heads[g].c) - zp) < 1); }
				if (clear) { best = (int)h; bs = gap + zu - uh; bd = zu - uh; bp = gap; }
			}
			if (best < 0 || (over && (bp > 0.3 || bd > 1.2))) continue;
			// (două puncte unul sub altul, la un spațiu, fără un cap de acord pentru celălalt: cheia de Fa ori semnul de repetiție)
			bool pair = false;
			for (const Spot& o : spot) if (&o != &s && o.att <= 0.5 * w && o.near <= 0.35 && o.m.n >= 0.45 * w * w) {
				const Pt q = o.m.mean(); double qp; if (locate(q, nullptr, &qp) != k) continue;
				if (std::fabs(uOf(k, q) - zu) > 0.3 || std::fabs(qp - zp) < 0.6 || std::fabs(qp - zp) > 1.5) continue;
				pair = pair || std::none_of(P.stems[(size_t)P.heads[(size_t)best].stem].heads.begin(), P.stems[(size_t)P.heads[(size_t)best].stem].heads.end(), [&](int g) { return std::fabs(posOn(k, P.heads[(size_t)g].c) - qp) <= 0.75; });
			}
			if (pair) continue;
			tries.push_back({{s.px, best, !over && bp <= 0.75 && s.near <= 0.25 && std::max(e1, e2) <= 1.7 * std::min(e1, e2)}, bd});
		}
		std::vector<double> at; // (cât de departe de cap își pune scribul punctele)
		for (const Try& t : tries) if (t.d.sure) at.push_back(t.du);
		const double far = at.size() >= 5 ? std::max(1.4, std::min(2.4, 1.6 * median(at))) : 1.8;
		std::vector<double> mass; for (const Try& t : tries) if (t.d.sure) mass.push_back((double)t.d.px.size());
		const double least = mass.size() >= 5 ? 0.4 * median(mass) : 0; // (praful e mult mai mic decât punctele scribului)
		for (Try& t : tries) { if ((double)t.d.px.size() < least) continue; if (t.du > far) { if (t.du > 1.3 * far) continue; t.d.sure = false; } for (int i : t.d.px) { P.rendered[(size_t)i] = 0; P.owner[(size_t)i] = -1; } aug.push_back(t.d); }
	}
	// steagul, căutat de la tijă: cerneala din dreapta vârfului liber al fiecărei tije fără grindă, oricâtă din ea a fost tăiată de rânduri
	std::vector<Tip> tips(P.stems.size());
	e2::par((int)P.stems.size(), [&](int t) { if (stemBeams[(size_t)t].empty() && !P.stems[(size_t)t].heads.empty()) tips[(size_t)t] = tipInk(P, P.stems[(size_t)t], t); });
	// (pe pagina gravată steagul e o formă repetată: aceeași cerneală, la același loc față de vârf, la cel puțin trei tije)
	if (P.engraved) {
		const std::vector<Tip> was = tips;
		for (Tip& z : tips) if (z.flag && z.mine < 0) z.sure = z.sure || std::count_if(was.begin(), was.end(), [&](const Tip& o) { return o.flag && o.mine < 0 && o.hooks.size() == z.hooks.size() && std::max({std::fabs(o.a0 - z.a0), std::fabs(o.a1 - z.a1), std::fabs(o.d1 - z.d1)}) <= 0.15 * P.cal.S; }) >= 3;
	}
	Mask res(N, 0), ren(N, 0);
	for (size_t i = 0; i < N; i++) { res[i] = P.ink[i] && (!P.rendered[i] || (P.rendered[i] == R_ROW && !P.pure[i])); ren[i] = P.rendered[i] != 0; }
	std::vector<int> lab;
	int nc = label(res, W, H, true, lab);
	nc = across(P, lab, nc);
	std::vector<int> tipOf((size_t)nc + 1, -1);
	{
		std::vector<int> size((size_t)nc + 1, 0), into((size_t)nc + 1, 0);
		for (int l : lab) if (l) size[(size_t)l]++;
		const int old = nc;
		for (size_t t = 0; t < tips.size(); t++) if (tips[t].flag && (tips[t].mine < 0 || P.stems[t].heads.size() > 1)) {
			nc++; tipOf.push_back((int)t);
			std::map<int, int> was;
			for (int i : tips[t].px) if (P.rendered[(size_t)i] <= R_ROW && lab[(size_t)i] <= old) { if (lab[(size_t)i]) was[lab[(size_t)i]]++; lab[(size_t)i] = nc; P.rendered[(size_t)i] = 0; P.owner[(size_t)i] = -1; }
			for (const auto& k : was) if (k.second >= 0.7 * size[(size_t)k.first]) into[(size_t)k.first] = nc; // (bucata aproape întreagă e a steagului: și marginea ei)
		}
		for (int& l : lab) if (l && l <= old && into[(size_t)l]) l = into[(size_t)l];
	}
	tipOf.resize((size_t)nc + aug.size() + 1, -1);
	std::vector<int> augOf((size_t)nc + 1, -1);
	for (size_t q = 0; q < aug.size(); q++) { nc++; augOf.push_back((int)q); for (int i : aug[q].px) lab[(size_t)i] = nc; }
	// tupletele: cifra și acolada lor nu mai sunt cerneală neexplicată (nici pauze, nici steaguri, nici note posibile)
	std::vector<int> beamed(P.stems.size(), -1);
	for (size_t s = 0; s < P.stems.size(); s++) if (!stemBeams[s].empty()) beamed[s] = find((int)s);
	std::vector<Volta> voltas;
	std::vector<int> barInk;
	const std::vector<BarSign> barSign = readBars(P, lab, nc, barSt, voltas, barInk);
	const std::vector<Tuplet> tup = readTuplets(P, lab, nc, stemSt, beamed);
	{
		std::vector<uint8_t> gone((size_t)nc + 1, 0);
		for (const Tuplet& t : tup) if (!t.stems.empty()) for (int L : t.comps) gone[(size_t)L] = 1;
		for (int L : barInk) gone[(size_t)L] = 1;
		for (int& l : lab) if (l && gone[(size_t)l]) l = 0;
	}
	const std::vector<Arc> arcs = readArcs(P, lab, nc);
	std::vector<uint8_t> tieInk((size_t)nc + 1, 0);
	for (const Arc& q : arcs) if (q.tie) for (int L : q.comps) tieInk[(size_t)L] = 1;
	Fv d2;
	edt(ren, W, H, d2);
	struct Comp { Mom m, ma; double maxd = 0, dc = 0, e[4] = {1e18, -1e18, 1e18, -1e18}, ea[4] = {1e18, -1e18, 1e18, -1e18}; int x0 = 1 << 30, x1 = -1, y0 = 1 << 30, y1 = -1, free = 0, ax0 = 1 << 30, ax1 = -1, ay0 = 1 << 30, ay1 = -1; std::vector<int> touch[6]; std::vector<std::pair<int, Pt>> stemPx; }; // ma, ea, a*: toată cerneala componentei (și cea a rândului, ne-pură)
	// direcția tijelor scribului (v) și perpendiculara ei (vp), pentru întinderea cernelii reziduale
	const Pt v = P.n0 * std::cos(P.cal.stemAng) + P.d0 * std::sin(P.cal.stemAng), vp{-v.y, v.x};
	std::vector<Comp> C(nc + 1);
	auto addU = [](std::vector<int>& v, int x) { if (std::find(v.begin(), v.end(), x) == v.end()) v.push_back(x); };
	for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
		size_t i = (size_t)y * W + x;
		int L = lab[i];
		if (!L) continue;
		Comp& c = C[L];
		{
			const Pt p{(double)x, (double)y};
			c.ma.add(x, y);
			c.ea[0] = std::min(c.ea[0], dot(p, v)); c.ea[1] = std::max(c.ea[1], dot(p, v)); c.ea[2] = std::min(c.ea[2], dot(p, vp)); c.ea[3] = std::max(c.ea[3], dot(p, vp));
			c.ax0 = std::min(c.ax0, x); c.ax1 = std::max(c.ax1, x); c.ay0 = std::min(c.ay0, y); c.ay1 = std::max(c.ay1, y);
		}
		if (P.rendered[i]) continue; // (pixelii rândului de la traversare: doar legătura; forma și incidența sunt ale cernelii libere)
		c.m.add(x, y);
		c.free++;
		c.maxd = std::max(c.maxd, (double)d2[i]);
		c.dc = std::max(c.dc, (double)P.dc[i]);
		const Pt p{(double)x, (double)y};
		c.e[0] = std::min(c.e[0], dot(p, v)); c.e[1] = std::max(c.e[1], dot(p, v)); c.e[2] = std::min(c.e[2], dot(p, vp)); c.e[3] = std::max(c.e[3], dot(p, vp));
		c.x0 = std::min(c.x0, x); c.x1 = std::max(c.x1, x); c.y0 = std::min(c.y0, y); c.y1 = std::max(c.y1, y);
		for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
			int xx = x + dx, yy = y + dy;
			if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
			size_t j = (size_t)yy * W + xx;
			if (!P.rendered[j] || P.owner[j] < 0) continue;
			addU(c.touch[P.rendered[j]], P.owner[j]);
			if (P.rendered[j] == R_STEM) c.stemPx.push_back({P.owner[j], Pt{(double)xx, (double)yy}});
		}
	}
	// măsurile unui element pe un portativ: intervalele dintre bare pe care le acoperă domeniul lui u
	auto measures = [&](J& j, const std::vector<int>& st, const Comp& c) {
		j.key("measures").raw("[");
		bool first = true;
		for (int k : st) {
			double u0 = 1e18, u1 = -1e18;
			for (Pt p : {Pt{(double)c.x0, (double)c.y0}, Pt{(double)c.x1, (double)c.y0}, Pt{(double)c.x0, (double)c.y1}, Pt{(double)c.x1, (double)c.y1}}) { double u = uOf(k, p); u0 = std::min(u0, u); u1 = std::max(u1, u); }
			const auto& B = barsOn[k];
			int i0 = 0;
			while (i0 < (int)B.size() && B[i0].first <= u0) i0++;
			int i1 = i0;
			while (i1 < (int)B.size() && B[i1].first < u1) i1++;
			for (int g = i0; g <= i1; g++) {
				if (!first) j.raw(",");
				first = false;
				j.raw("{").key("staff").i(k).raw(",").key("bars").raw("[");
				if (g > 0) j.i(B[g - 1].second); else j.raw("null");
				j.raw(",");
				if (g < (int)B.size()) j.i(B[g].second); else j.raw("null");
				j.raw("],").key("crosses").raw("[]}");
			}
		}
		j.raw("]");
	};
	// (bare: cerneala unui punct de prelungire — capul lui îl numește semnalul, rândul pe care stă nu e o incidență de ritm)
	auto touches = [&](J& j, const Comp& c, bool bare = false) {
		j.key("touches").raw("{").key("heads").ints(bare ? std::vector<int>{} : c.touch[R_HEAD]).raw(",").key("stems").ints(bare ? std::vector<int>{} : c.touch[R_STEM]).raw(",").key("beams").ints(bare ? std::vector<int>{} : c.touch[R_BEAM]);
		j.raw(",").key("barlines").ints(bare ? std::vector<int>{} : c.touch[R_BAR]).raw(",").key("rows").raw(bare || c.touch[R_ROW].empty() ? "[]" : "[[0,0]]").raw("}");
	};
	// unde atinge tija: la vârful liber, la capul ei sau pe corp (cel mai apropiat capăt, la ≤ S)
	auto contactAt = [&](int s, Pt q) {
		const Stem& st = P.stems[s];
		double dt = norm(q - st.tip), dr = norm(q - st.root);
		return dt <= S && dt <= dr ? "liber" : dr <= S ? "cap" : "corp";
	};
	// arcul (legato / legătură de prelungire): o curbă subțire, lungă (coarda ≥ 1½ S), culcată (axa la ≥ 45° de tije), arcuită
	// de o singură parte a coardei (săgeata ≥ ⅛ din coardă și cât două grosimi; ≤ 10% din cerneală de partea cealaltă) și
	// subțire față de lungime (aria ≤ coarda × 0.4 S). O grindă e dreaptă, un inel are cerneală de ambele părți. Arcul
	// tăiat de rânduri e o singură componentă (cerneala rândului de la traversare); forma lui se judecă pe cerneala liberă.
	auto bowed = [&](int L, const Comp& c) {
		auto in = [L](int l) { return l == L; };
		// (doar cerneala liberă: pixelii rândului de la traversare țin componenta legată, dar nu sunt ai arcului)
		Mom mm;
		for (int y = c.y0; y <= c.y1; y++) for (int x = c.x0; x <= c.x1; x++) if (in(lab[(size_t)y * W + x]) && !P.rendered[(size_t)y * W + x]) mm.add(x, y);
		if (mm.n < 0.5 * w * w) return false;
		double l1, l2; Pt ax;
		const double area = mm.n;
		const Pt mu = mm.mean();
		mm.pca(l1, l2, ax);
		if (std::fabs(dot(ax, v)) > std::cos(PI / 4)) return false;
		double t0 = 1e18, t1 = -1e18;
		for (int y = c.y0; y <= c.y1; y++) for (int x = c.x0; x <= c.x1; x++) if (in(lab[(size_t)y * W + x]) && !P.rendered[(size_t)y * W + x]) { double t = dot(Pt{(double)x, (double)y} - mu, ax); t0 = std::min(t0, t); t1 = std::max(t1, t); }
		Pt A{0, 0}, B{0, 0}; double na = 0, nb = 0;
		for (int y = c.y0; y <= c.y1; y++) for (int x = c.x0; x <= c.x1; x++) if (in(lab[(size_t)y * W + x]) && !P.rendered[(size_t)y * W + x]) {
			Pt p{(double)x, (double)y}; double t = dot(p - mu, ax);
			if (t <= t0 + w) { A = A + p; na++; }
			if (t >= t1 - w) { B = B + p; nb++; }
		}
		A = A * (1 / na); B = B * (1 / nb);
		const double ch = norm(B - A);
		if (ch < 1.5 * S || area > ch * 0.4 * S) return false;
		const Pt u = (B - A) * (1 / ch), nrm{-u.y, u.x};
		const double h = std::max(c.dc, 0.5 * w);
		double sag = 0, pos = 0, neg = 0;
		for (int y = c.y0; y <= c.y1; y++) for (int x = c.x0; x <= c.x1; x++) if (in(lab[(size_t)y * W + x]) && !P.rendered[(size_t)y * W + x]) {
			double d = dot(Pt{(double)x, (double)y} - A, nrm);
			if (d > h + 0.5) pos++; else if (d < -h - 0.5) neg++;
			sag = std::max(sag, std::fabs(d));
		}
		// (arcul e o singură curbă: cerneala care merge în paralel cu el pe mai mult de ½ S — o grindă, un cap de care se atinge — nu e a lui)
		std::map<int, std::vector<double>> cut;
		for (int y = c.y0; y <= c.y1; y++) for (int x = c.x0; x <= c.x1; x++) if (in(lab[(size_t)y * W + x]) && !P.rendered[(size_t)y * W + x]) { const Pt p = Pt{(double)x, (double)y} - A; cut[(int)std::floor(dot(p, u))].push_back(dot(p, nrm)); }
		int twice = 0;
		for (auto& z : cut) { std::sort(z.second.begin(), z.second.end()); bool far = false; for (size_t i = 1; i < z.second.size(); i++) far = far || z.second[i] - z.second[i - 1] > std::max(0.5 * S, 2 * P.cal.tl + 2); twice += far; }
		return sag >= ch / 8 && sag >= 2 * h && std::min(pos, neg) <= 0.1 * std::max(pos, neg) && twice <= 0.5 * S;
	};
	// trăsătura dreaptă a unei tije: componenta poartă (pe cel puțin S din lungime) o fâșie a detecției (cerneala fără
	// liniile pure) dreaptă ca o tijă a scribului — la unghiul tijelor paginii (± toleranța lor), abaterea ≤ 0.6 w. Zigzagul
	// unei pauze, un cârlig, o cifră nu au una
	auto straight = [&](int L, const Comp& c) {
		for (const Seg& sg : P.segs) {
			if (sg.len < S || std::fabs(sg.ang - P.cal.stemAng) > P.cal.stemTol || sg.rms > 0.6 * w) continue;
			if (std::max(sg.a.x, sg.b.x) < c.x0 - w || std::min(sg.a.x, sg.b.x) > c.x1 + w || std::max(sg.a.y, sg.b.y) < c.y0 - w || std::min(sg.a.y, sg.b.y) > c.y1 + w) continue;
			int on = 0;
			for (double t = 0; t <= sg.len; t += 1) {
				const Pt q = sg.a + (sg.b - sg.a) * (t / sg.len);
				const int x = (int)std::lround(q.x), y = (int)std::lround(q.y);
				bool hit = false;
				for (int dy = -1; dy <= 1 && !hit; dy++) for (int dx = -1; dx <= 1 && !hit; dx++) { const int xx = x + dx, yy = y + dy; hit = xx >= 0 && yy >= 0 && xx < W && yy < H && lab[(size_t)yy * W + xx] == L; }
				on += hit;
			}
			if (on >= S) return true;
		}
		return false;
	};
	// linia suplimentară: o trăsătură subțire (≤ ⅓ S de-a lungul tijelor) culcată pe direcția portativului (axa la ≤ 20° de
	// rânduri), ¼–3 S, în afara portativului, care atinge capul pe care îl servește
	// — nu o tijă (o grindă ori un steag ar atinge-o)
	const auto any0 = [&](const Comp& c) { return !c.touch[R_HEAD].empty() || !c.touch[R_STEM].empty() || !c.touch[R_BEAM].empty() || !c.touch[R_BAR].empty(); };
	auto ledger = [&](const Comp& c, double band) {
		double l1, l2; Pt ax;
		Mom mm = c.m;
		mm.pca(l1, l2, ax);
		const double e1 = c.e[1] - c.e[0], e2 = c.e[3] - c.e[2];
		return band > 0 && band <= 3.5 * S && std::fabs(dot(ax, v)) <= std::sin(20 * PI / 180) && e1 <= 0.35 * S && e2 >= 0.25 * S && e2 <= 3 * S
			&& !c.touch[R_HEAD].empty();
	};
	// cerneala alterațiilor citite (P.signs): bucățile care încap toate în locul semnului
	std::vector<uint8_t> signOf(nc + 1, 0);
	for (const Sign& z : P.signs) for (int L = 1; L <= nc; L++) {
		const Comp& c = C[L];
		if (!c.ma.n || !c.touch[R_STEM].empty() || !c.touch[R_BEAM].empty() || !c.touch[R_BAR].empty()) continue;
		const double t0 = c.ea[0] - dot(z.c, v), t1 = c.ea[1] - dot(z.c, v), s = dot(c.ma.mean() - z.c, P.d0);
		if (std::fabs(s) <= 0.7 * S && c.ea[3] - c.ea[2] <= 1.7 * S && t0 >= (z.kind < 0 ? -2.2 : -1.8) * S && t1 <= (z.kind < 0 ? 1.1 : 1.8) * S) signOf[L] = 1;
	}
	// un cap în afara portativului cere câte o linie suplimentară până la el: câte trăsături de lungimea unui cap lipsesc
	const auto ledgerLack = [&](double hp, Pt c) { return e2::ledgerLack(P, hp, c); };
	// pata din afara portativului cu toată scara ei de linii suplimentare scrisă: scara se scrie doar pentru un cap de notă
	auto laddered = [&](int L, const Comp& c, int k) {
		if (c.dc < P.cal.headR * 2 / 3 || c.ea[3] - c.ea[2] > 2 * S) return false; // (nota mică: un cap de ⅔, nu mai lată decât linia ei; un cuvânt e lat)
		Mom m;
		for (int y = c.y0; y <= c.y1; y++) for (int x = c.x0; x <= c.x1; x++) if (lab[(size_t)y * W + x] == L && P.dc[(size_t)y * W + x] >= 0.8 * c.dc) m.add(x, y);
		const Pt z = m.mean();
		const double hp = posOn(k, z);
		return (hp <= -1.25 || hp >= 5.25) && ledgerLack(hp, z) <= 0.25 * std::floor((hp < 0 ? -hp : hp - 4) + 0.25); // (cel mult un sfert din fiecare linie)
	};
	// alterația: cerneală liberă (nu atinge nicio tijă), cât o alterație (½–3½ S de-a lungul tijelor, 0.4–1½ S de-a
	// curmezișul: nu un punct, nu o așchie de linie ori de bară), întinsă peste treapta unui cap cu tijă și în stânga lui, la ≤ 2 S
	auto accidental = [&](int k, Pt ctr, double pos, double e1, double e2) {
		if (e1 > 3.5 * S || e2 > 2.5 * S || e1 < 0.5 * S || e2 < 0.4 * S) return false; // (diezul grăbit e lat cât două spații)
		const double uc = uOf(k, ctr);
		for (size_t h = 0; h < P.heads.size(); h++) {
			if (headSt[h] != k || P.heads[h].stem < 0) continue;
			double hp, du = uOf(k, P.heads[h].c) - uc;
			if (du <= 0 || du > 2) continue;
			locate(P.heads[h].c, nullptr, &hp);
			if (std::fabs(hp - pos) <= std::max(0.35, e1 / (2 * S))) return true; // (o bucată tăiată de rânduri: treapta capului e în întinderea ei)
		}
		return false;
	};
	// cerneala liberă (nu atinge niciun obiect, cel mult rânduri) care poate purta ritm necitit: un steag desprins (lângă
	// vârful liber al unei tije fără grindă, la ≤ 1½ S, de partea dreaptă)
	auto rhythmic = [&](int k, const Comp& c, Pt ctr) {
		const double uc = uOf(k, ctr);
		if (!c.touch[R_HEAD].empty() || !c.touch[R_STEM].empty() || !c.touch[R_BEAM].empty() || !c.touch[R_BAR].empty()) return false; // (lipită de un obiect: conturul lui)
		for (size_t t = 0; t < P.stems.size(); t++)
			if (stemBeams[t].empty() && stemSt[t] == k && norm(ctr - P.stems[t].tip) <= 1.5 * S && uc > uOf(k, P.stems[t].tip) - 0.25) return true;
		return false;
	};
	J un, rz, sg;
	int nu = 0, nr = 0;
	struct Item { int comp; std::string body; bool stroke; std::string cls; std::vector<int> lh; int k = 0, nFree = 0, nBody = 0; double band = 0, pos = 0; int chord = -1; };
	std::vector<Item> items;
	std::vector<double> ha;
	for (const Head& h : P.heads) if (!h.hollow && h.peak > 0) ha.push_back(h.area);
	const double headArea = ha.empty() ? 0.5 * S * S : median(ha);
	struct RestC { int item, comp, staff; double u, q, th, f, sz; bool early, block; int bl = -1, br = -1; double pos = 2, hs = 0, ws = 0; uint64_t g = 0; bool acc = false, late = false, rect = false, solid = false, ring = false; RestForm draw{}; char fact = 0; }; // draw: desenul din drumul peniței; fact: ce pauză e, ca fapt; late: doar recrutat de o grupă formată
	std::vector<RestC> rc;
	// forma grosieră: cerneala componentelor pe un raster 8×8 al cutiei lor în cadrul portativului, înălțimea și lățimea în S
	auto raster = [&](RestC& r, const std::vector<int>& ls) {
		double u0 = 1e18, u1 = -1e18, v0 = 1e18, v1 = -1e18;
		r.g = 0;
		for (int pass = 0; pass < 2; pass++) for (int L : ls) for (int y = C[L].ay0; y <= C[L].ay1; y++) for (int x = C[L].ax0; x <= C[L].ax1; x++) {
			if (lab[(size_t)y * W + x] != L) continue;
			const double pu = dot(Pt{(double)x, (double)y}, P.d0), pv = dot(Pt{(double)x, (double)y}, P.n0);
			if (!pass) { u0 = std::min(u0, pu); u1 = std::max(u1, pu); v0 = std::min(v0, pv); v1 = std::max(v1, pv); continue; }
			const int gx = std::min(7, (int)(8 * (pu - u0) / (u1 - u0 + 1))), gy = std::min(7, (int)(8 * (pv - v0) / (v1 - v0 + 1)));
			r.g |= 1ull << (gy * 8 + gx);
		}
		r.hs = (v1 - v0 + 1) / S; r.ws = (u1 - u0 + 1) / S;
	};
	std::vector<double> firstU(F.size(), 1e18);
	for (size_t s = 0; s < P.stems.size(); s++) firstU[stemSt[s]] = std::min(firstU[stemSt[s]], uOf(stemSt[s], P.stems[s].root));
	struct Dot { int comp, head; };
	std::map<int, std::vector<Dot>> dots;
	std::vector<std::pair<int, int>> flags; // (tija, componenta)
	std::vector<int> flagK(P.stems.size(), 0);
	std::vector<int> compId(nc + 1, -1);
	// cârligele unui steag: bucățile de cerneală de dincolo de o paralelă la tijă, tăiate de ea. O buclă care se întoarce la
	// tijă taie paralela de două ori, dar dincolo de ea e una singură; două cârlige sunt legate doar prin tijă
	// (paralela: oriunde între miezul tijei și lățimea unui steag, acolo unde se despart cele mai multe)
	auto hooks = [&](const Stem& t, int L) {
		const Comp& c = C[L];
		const Pt u = (t.root - t.tip) * (1 / norm(t.root - t.tip));
		auto side = [&](int x, int y) { return dot(Pt{(double)x, (double)y} - t.tip - u * dot(Pt{(double)x, (double)y} - t.tip, u), P.d0); };
		std::vector<std::vector<int>> best;
		for (double at = 0.25 * S; at <= 0.6 * S; at += 0.05 * S) {
		std::vector<std::vector<int>> out;
		std::set<int> seen;
		for (double d = -0.5 * S; d <= 0.7 * norm(t.root - t.tip); d += 0.5) {
			const Pt z = t.tip + u * d + P.d0 * (at);
			for (int e = 0; e < 2; e++) {
				const int x = (int)std::lround(z.x) + e, y = (int)std::lround(z.y);
				if (x < c.x0 || y < c.y0 || x > c.x1 || y > c.y1 || lab[(size_t)y * W + x] != L || side(x, y) < at || !seen.insert(y * W + x).second) continue;
				std::vector<int> q{y * W + x};
				for (size_t h = 0; h < q.size(); h++) for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
					const int nx = q[h] % W + dx, ny = q[h] / W + dy;
					if (nx >= c.x0 && nx <= c.x1 && ny >= c.y0 && ny <= c.y1 && lab[(size_t)ny * W + nx] == L && side(nx, ny) >= at && seen.insert(ny * W + nx).second) q.push_back(ny * W + nx);
				}
				if ((double)q.size() >= w * w) out.push_back(q);
			}
		}
		if (out.size() > best.size()) best = out;
		}
		return best;
	};
	const auto hooksOf = [&](int s, int L) { // (cele două numărători: pe cerneala urmărită din vârf și pe bucata întreagă)
		auto h = hooks(P.stems[(size_t)s], L);
		if (tipOf[(size_t)L] >= 0 && (h.size() <= tips[(size_t)s].hooks.size() || h.size() > 4)) return tips[(size_t)s].hooks;
		return h;
	};
	// glasul alfabetului: clasa pe care exemplarele paginii o dau celei mai mari părți din componentă
	std::vector<std::array<int, C_N>> voted(nc + 1);
	if (!P.says.empty()) for (size_t i = 0; i < N; i++) if (lab[i]) voted[lab[i]][P.says[i]]++;
	const auto voice = [&](int L) { int n = 0; for (int v : voted[L]) n += v; for (int k = 1; k < C_N; k++) if (2 * voted[L][k] > n) return k; return (int)C_NONE; };
	std::vector<uint8_t> edge(nc + 1, 0); // punctele / steagurile de frontieră: rămân ipoteze
	for (int L = 1; L <= nc; L++) {
		Comp c = C[L];
		if (c.ma.n < 0.5 * w * w) continue;
		const bool weak = c.m.n < 0.5 * w * w || c.free < 0.5 * w * w; // (aproape toată în banda unui rând: doar ca punct)
		if (weak) { c.m = c.ma; std::copy(c.ea, c.ea + 4, c.e); c.x0 = c.ax0; c.x1 = c.ax1; c.y0 = c.ay0; c.y1 = c.ay1; }
		double band, pos;
		const Pt ctr = c.m.mean();
		int k = locate(ctr, &band, &pos);
		std::vector<int> st;
		if (band <= 4 * S) st.push_back(k);
		bool any = false;
		for (int t = 1; t <= 5; t++) any = any || !c.touch[t].empty();
		// conturul: lipit de un obiect redesenat și nicăieri mai departe de un pix de el; la capătul unei grinzi (lipit de
		// grindă și de vârful tijei ei), depășirea penei: nu mai mare decât grosimea grinzii ori, dincolo de tijă (în afara
		// grinzii), cel mult ½ S (un cârlig e mai lung și stă înăuntru); nicăieri mai departe de ½ grosime de grindă + un pix
		double reach = w;
		const double ext = std::max(c.x1 - c.x0, c.y1 - c.y0) + 1;
		if (!c.touch[R_BEAM].empty() && !c.touch[R_HEAD].size())
			for (const auto& sp : c.stemPx) {
				if (stemBeams[sp.first].empty()) continue;
				for (int b : c.touch[R_BEAM])
				{
					const Beam& bm = P.beams[b];
					if (bm.s1 != sp.first && bm.s2 != sp.first) continue;
					const int o = bm.s1 == sp.first ? bm.s2 : bm.s1;
					const bool beyond = o != sp.first && dot(c.m.mean() - P.stems[sp.first].tip, P.stems[sp.first].tip - P.stems[o].tip) > 0;
					if (ext <= bm.t || (beyond && ext <= 0.5 * S)) reach = std::max(reach, 0.5 * bm.t + w);
				}
			}
		const int ad = augOf[(size_t)L], td = tipOf[(size_t)L];
		int dh = ad >= 0 ? aug[(size_t)ad].head : -1;
		if (weak && dh < 0) continue;
		if (td >= 0) { for (auto& t : c.touch) t.clear(); c.touch[R_STEM] = {td}; c.stemPx = {{td, P.stems[(size_t)td].tip}}; } // (al tijei lui, oricâtă altă cerneală îl atinge)
		if (dh < 0 && td < 0 && any && std::sqrt(c.maxd) <= reach) {
			if (nr++) rz.raw(",");
			rz.raw("{").key("id").i(nr - 1).raw(",").key("class").raw("\"contur-masă\",").key("staves").ints(st).raw(",");
			measures(rz, st, c);
			rz.raw(",");
			touches(rz, c);
			rz.raw("}");
			continue;
		}
		compId[L] = nu++;
		J body;
		body.key("box").raw("[").i((long)(c.x0 * ik)).raw(",").i((long)(c.y0 * ik)).raw(",").i((long)(c.x1 * ik)).raw(",").i((long)(c.y1 * ik)).raw("],").key("staves").ints(st).raw(",");
		measures(body, st, c);
		body.raw(",");
		touches(body, c, dh >= 0);
		body.raw(",").key("stemContacts").raw("[");
		std::map<int, std::string> at;
		if (dh < 0) for (const auto& sp : c.stemPx) { // (punctul nu atinge nimic: capul lui îl numește semnalul)
			std::string a = contactAt(sp.first, sp.second);
			auto it = at.find(sp.first);
			if (it == at.end()) at[sp.first] = a;
			else if (it->second != a) it->second = "corp";
		}
		bool first = true;
		for (const auto& kv : at) { if (!first) body.raw(","); first = false; body.raw("{").key("stem").i(kv.first).raw(",").key("at").raw("\"").raw(kv.second.c_str()).raw("\"}"); }
		body.raw("]");
		// cerneala care poate fi o notă ratată: transversală (≥ S în direcția tijelor scribului, cel puțin cât e de lată) →
		// candidat de tijă; compactă (≤ 1½ S) cu aria a cel puțin jumătate de cap ori groasă cât un cap → cap posibil
		const double e1 = c.e[1] - c.e[0], e2 = c.e[3] - c.e[2];
		Item it{L, body.s, false, "", {}, k, 0, 0, band, pos};
		for (const auto& kv : at) { it.nFree += kv.second == "liber"; it.nBody += kv.second == "corp"; }
		bool flagLike = false;
		for (const auto& kv : at) flagLike = flagLike || kv.second == "liber";
		// (pauza se citește din drumul peniței, când cerneala stă singură în mijlocul portativului)
		RestForm sign;
		if (!any0(c) && !signOf[L] && !tieInk[(size_t)L]) {
			std::vector<int> px;
			for (int y = c.y0; y <= c.y1; y++) for (int x = c.x0; x <= c.x1; x++) if (lab[(size_t)y * W + x] == L && !P.rendered[(size_t)y * W + x]) px.push_back(y * W + x);
			sign = restForm(P, px);
			// (la marginea portativului, doar desenul pătrimii; în afara lui stau literele și nuanțele: desenul rămâne de confirmat de grupa lui)
			if (sign.cls != 'q' && (pos < 0.8 || pos > 3.2)) { if (pos >= -0.5 && pos <= 4.5) sign.cls = 0; else if (sign.cls != 'e' && sign.cls != 's') sign.cls = 0; }
		}
		if (ad >= 0 || td >= 0) {} // (punctul, steagul)
		else if (tieInk[(size_t)L] || (!flagLike && bowed(L, c))) { it.stroke = true; it.cls = "legătură"; }
		else if (c.touch[R_STEM].empty() && ledger(c, band)) { it.stroke = true; it.cls = "linie-suplimentară"; it.lh = c.touch[R_HEAD]; }
		// ciotul liniei suplimentare care iese din capul redesenat: o așchie (≤ 0.35 S) lipită doar de un cap, în afara
		// portativului, exact pe poziția unei linii (punctul de prelungire stă într-un spațiu, nu pe linie)
		else if (c.touch[R_STEM].empty() && c.touch[R_BEAM].empty() && c.touch[R_BAR].empty() && !c.touch[R_HEAD].empty() && band >= 0.5 * S && e1 <= 0.35 * S && e2 <= 0.35 * S && std::fabs(pos - std::round(pos)) <= 0.2) { it.stroke = true; it.cls = "linie-suplimentară"; it.lh = c.touch[R_HEAD]; }
		else if (signOf[L]) { it.stroke = e1 >= S && e1 >= e2; it.cls = "alterație"; }
		else if (c.touch[R_STEM].empty() && st.size() && !sign.cls && accidental(k, ctr, pos, e1, e2) && !laddered(L, c, k)) { it.stroke = e1 >= S && e1 >= e2; it.cls = "alterație"; }
		// capul de acord: cât un cap al scribului (≤ 1½ S, cel puțin jumătate din aria mediană), lipit doar de corpul unei
		// singure tije care are deja cap(ete), în jumătatea dinspre capete: încă o treaptă a aceleiași note, aceeași durată
		else if (c.touch[R_STEM].size() == 1 && c.touch[R_BEAM].empty() && c.touch[R_BAR].empty() && at.size() == 1 && at.begin()->second != "liber" && !P.stems[c.touch[R_STEM][0]].heads.empty()
			&& e1 <= 1.5 * S && e2 <= 1.5 * S && (c.m.n >= 0.5 * headArea || c.dc >= 0.75 * P.cal.headR || (std::max(c.ea[1] - c.ea[0], c.ea[3] - c.ea[2]) >= 0.5 * S && c.ma.n >= 0.25 * headArea)) && [&] { // (capul-liniuță al scribului: o trăsătură scurtă, nu o pată)
				const Stem& t = P.stems[c.touch[R_STEM][0]];
				const Pt u = (t.root - t.tip) * (1 / norm(t.root - t.tip));
				const double along = dot(ctr - t.tip, u), side = dot(ctr - t.tip - u * along, P.d0) * -t.dir;
				return along >= 0.5 * norm(t.root - t.tip) || (side > 0.2 * S && along >= S); // (de partea capetelor, dincolo de locul steagului)
			}()) { it.chord = c.touch[R_STEM][0]; it.cls = "cap-posibil"; } // (capul de acord se hotărăște după lanțul treptelor)
		else if (e1 >= S && e1 >= e2 && straight(L, c)) { it.stroke = true; it.cls = "candidat-tijă"; }
		else if (e1 <= 1.5 * S && e2 <= 1.5 * S && (c.m.n >= 0.5 * headArea || c.dc >= 0.75 * P.cal.headR)) it.cls = "cap-posibil";
		else if (st.size() && rhythmic(k, c, ctr)) it.cls = "ritm-posibil";
		// (la stânga barei care deschide sistemul nu e muzică: acolada, numele instrumentului)
		const bool before = !barsOn[k].empty() && barsOn[k][0].first <= 0.5 && uOf(k, ctr) < barsOn[k][0].first;
		if (before) it.cls = "preambul";
		items.push_back(it);
		if ((st.empty() || before) && td < 0) continue;
		double l1, l2; Pt ax;
		Mom mm = c.m;
		mm.pca(l1, l2, ax);
		// candidatul de pauză: cerneală izolată (atinge cel mult rânduri), în interiorul portativului, cel puțin cât o
		// jumătate de cap, nu un punct; descriptorul formei e invariant la scară: alungirea, unghiul față de tije, umplerea
		// elipsei momentelor și mărimea (comparată doar ca raport între membri)
		// locul plauzibil (ordinea pe portativ): în interiorul portativului, după prima tijă (nu în zona cheii / armurii /
		// metrului) și nu imediat la stânga unui cap, la înălțimea lui (locul unei alterații)
		if (it.cls != "legătură" && it.cls != "linie-suplimentară" && (!any || (c.touch[R_HEAD].empty() && c.touch[R_STEM].empty() && c.touch[R_BEAM].empty() && c.touch[R_BAR].empty()))) {
			const double uc = uOf(k, ctr);
			const bool acc = it.cls == "alterație"; // (alterația citită: exemplarul formei ei pe pagină, niciodată pauză)
			bool late = it.cls == "candidat-tijă", place = pos >= -2 && pos <= 6; // (în portativ ori la ≤ 2 trepte în afara lui: pauza unei a doua voci stă peste ori sub portativ)
			// (înaltă cât o notă întreagă, cu un cap plin al scribului în ea: o notă a cărei tijă nu s-a citit, nu o pauză)
			if (e1 > 3 * S) for (const Head& h : P.loose) { const int x = (int)std::lround(h.c.x), y = (int)std::lround(h.c.y); if (x >= 0 && y >= 0 && x < W && y < H && lab[(size_t)y * W + x] == L) place = false; }
			// (o singură linie — lungă cât de cinci ori grosimea ei: tija unei note ratate, linia suplimentară, legătura de
			// prelungire — nu e o pauză; nici bucata de arc: o trăsătură cât penița, culcată peste direcția tijelor)
			const double th = std::acos(std::min(1.0, std::fabs(dot(ax, v))));
			const bool line = std::sqrt(l2 / std::max(1e-9, l1)) < 0.2, arc = 2 * c.dc <= 1.6 * w && th >= 40 * PI / 180;
			// (blocul de pauză e un DREPTUNGHI plin, culcat: umple cutia lui; capul-liniuță e o elipsă)
			const bool rect = th >= 80 * PI / 180 && c.m.n >= 0.85 * (e1 + 1) * (e2 + 1) && e2 >= 1.5 * e1 && e1 >= std::max(0.2 * S, 1.2 * P.cal.tl) && c.m.n >= 0.25 * headArea;
			// (pauza de optime / șaisprezecime: subțire, dar înaltă de aproape 1½ S — cu tot cu cerneala ei de pe linii — și în portativ; doar o grupă de forme o face pauză)
			const bool slim = std::max(e1, c.ea[1] - c.ea[0]) >= 1.4 * S && e2 >= 0.6 * S && c.m.n >= 0.25 * headArea && pos >= 0 && pos <= 4;
			// (nicio pauză nu închide hârtie în ea: inelul e o notă goală necitită ori o alterație)
			auto ring = [&] {
				const int x0 = std::max(0, c.ax0 - 1), y0 = std::max(0, c.ay0 - 1), bw = std::min(W - 1, c.ax1 + 1) - x0 + 1, bh = std::min(H - 1, c.ay1 + 1) - y0 + 1;
				std::vector<uint8_t> out((size_t)bw * bh, 0);
				std::vector<int> q;
				// (peretele: cerneala liberă a semnului; pe rândul unei linii, doar unde semnul trece de partea cealaltă)
				const int R = (int)std::ceil(0.5 * P.cal.tl + 0.5 * w + 1);
				auto wall = [&](int x, int y) {
					const size_t i = (size_t)y * W + x;
					if (!P.rendered[i]) return lab[i] == L;
					bool up = false, dn = false;
					for (int d = 1; d <= 2 * R; d++) { up = up || (y >= d && lab[i - (size_t)d * W] == L && !P.rendered[i - (size_t)d * W]); dn = dn || (y + d < H && lab[i + (size_t)d * W] == L && !P.rendered[i + (size_t)d * W]); }
					return up && dn;
				};
				auto go = [&](int x, int y) {
					if (x < 0 || y < 0 || x >= bw || y >= bh || out[(size_t)y * bw + x]) return;
					out[(size_t)y * bw + x] = 1;
					if (!wall(x0 + x, y0 + y)) q.push_back(y * bw + x);
				};
				for (int x = 0; x < bw; x++) { go(x, 0); go(x, bh - 1); }
				for (int y = 0; y < bh; y++) { go(0, y); go(bw - 1, y); }
				for (size_t h = 0; h < q.size(); h++) { const int x = q[h] % bw, y = q[h] / bw; go(x - 1, y); go(x + 1, y); go(x, y - 1); go(x, y + 1); }
				double n = 0;
				for (int y = 0; y < bh; y++) for (int x = 0; x < bw; x++) n += !out[(size_t)y * bw + x] && !wall(x0 + x, y0 + y);
				return n >= 0.04 * S * S;
			};
			const bool looped = place && ring();
			if (sign.cls || sign.weak || (place && !(!rect && (pos < 0 || pos > 4) && sign.h > 0 && sign.h < 1.05 && sign.fill < 0.5) && (rect || (!line && !arc)) && (rect || slim || c.m.n >= 0.5 * headArea) && 2 * std::sqrt(l1) > 0.5 * S && e1 <= 3.5 * S && e2 <= 3 * S)) {
				rc.push_back({(int)items.size() - 1, L, k, uOf(k, ctr), std::sqrt(l2 / std::max(1e-9, l1)), th, c.m.n / (PI * 4 * std::sqrt(l1 * l2) + 1e-9), std::sqrt(c.m.n), uc <= firstU[k], false, -1, -1, pos});
				rc.back().acc = acc; rc.back().ring = looped; rc.back().late = (late || looped) && !acc;
				raster(rc.back(), {L});
				// (blocul plin: umple elipsa momentelor ori e gros cât e de înalt — o coadă de pix nu-l golește)
				// (și miezul lui e cerneală: nota întreagă are acolo hârtie)
				int core = 0, ink = 0;
				for (int y = (int)(c.m.mean().y - 0.25 * (c.y1 - c.y0)); y <= c.m.mean().y + 0.25 * (c.y1 - c.y0); y++) for (int x = (int)(c.m.mean().x - 0.25 * (c.x1 - c.x0)); x <= c.m.mean().x + 0.25 * (c.x1 - c.x0); x++) { core++; ink += P.ink[(size_t)y * P.W + x]; }
				rc.back().block = th >= 70 * PI / 180 && (rc.back().f >= 0.7 || 2 * c.dc >= 0.6 * e1) && 2 * ink >= core;
				rc.back().rect = rect;
				rc.back().draw = sign;
				if (sign.cls) rc.back().late = false;
			}
		}
		if (dh >= 0) { dots[P.heads[dh].stem].push_back({L, dh}); edge[L] = !aug[(size_t)ad].sure; }
		// ipoteza de steag: cerneala atinge doar o tijă fără grinzi, doar la vârful ei liber, și stă de partea dreaptă a tijei
		// (în ordinea u); atârnă de-a lungul tijei (≥ ¼ S) și nu e mai lată decât un cap și ceva (≤ 1.2 S: o bucată de grindă,
		// o linie suplimentară ori o legătură sunt late și plate); k = câte trăsături ale ei taie o paralelă la tijă la ½ S
		// (desprins: nu atinge nimic, dar începe la ≤ ½ S de vârful liber al unei tije și atârnă cel puțin ½ S — pana a sărit)
		int fs = td; double off = 1e9;
		if (td >= 0) {}
		else if (e1 >= 0.25 * S && e2 >= 1.5 * w && (e2 <= 1.2 * S || (e2 <= 1.5 * S && e1 >= 1.2 * e2) || (e2 <= 2 * S && e1 >= 0.75 * e2)) && c.touch[R_HEAD].empty() && c.touch[R_BEAM].empty() && c.touch[R_BAR].empty() && c.touch[R_STEM].size() == 1 && at.size() == 1 && at.begin()->second == "liber") fs = c.touch[R_STEM][0]; // (un steag lat atârnă mai mult decât e de lat; cârligul larg al scribului, până la 2 S, atârnă aproape cât e de lat)
		else if (const bool tail = e1 >= 1.5 * S && e2 <= 1.5 * S && e1 >= 1.8 * e2 && [&] { // (steagul lung: atârnă pe toată tija și îi poate atinge corpul ori capul — doar pe ale ei)
				int own = -1;
				for (int t : c.touch[R_STEM]) { if (own >= 0 && own != t) return false; own = t; }
				for (int h : c.touch[R_HEAD]) { const int t = P.heads[h].stem; if (t < 0 || (own >= 0 && own != t)) return false; own = t; }
				return true;
			}(); c.touch[R_BEAM].empty() && c.touch[R_BAR].empty() && (tail || (c.touch[R_HEAD].empty() && c.touch[R_STEM].empty() && !weak && e1 >= 0.5 * S && e2 >= 1.5 * w && e2 <= 1.2 * S))) {
			double bd = tail ? S : 0.5 * S;
			for (size_t t = 0; t < P.stems.size(); t++) {
				const Pt tp = P.stems[t].tip;
				if (tail && ((!c.touch[R_STEM].empty() && c.touch[R_STEM][0] != (int)t) || (!c.touch[R_HEAD].empty() && P.heads[c.touch[R_HEAD][0]].stem != (int)t))) continue;
				if (!stemBeams[t].empty() || tp.x < c.x0 - S || tp.x > c.x1 + S || tp.y < c.y0 - S || tp.y > c.y1 + S) continue;
				for (int y = c.y0; y <= c.y1; y++) for (int x = c.x0; x <= c.x1; x++) if (lab[(size_t)y * W + x] == L) { const double d = norm(Pt{(double)x, (double)y} - tp); if (d <= bd) { bd = off = d; fs = (int)t; } }
			}
			if (fs >= 0) { const Stem& t = P.stems[fs]; const Pt u = (t.root - t.tip) * (1 / norm(t.root - t.tip)); const double a = dot(ctr - t.tip, u); if (a < -0.25 * S || a > (tail ? 1 : 0.7) * norm(t.root - t.tip)) fs = -1; }
		}
		// (forma ei e a steagurilor acestui scrib, la vârful unei tije: steag, oricum i-ar fi lipită cerneala)
		bool told = false;
		if (fs < 0 && dh < 0 && voice(L) == C_FLAG) {
			double bd = S;
			for (size_t t = 0; t < P.stems.size(); t++) {
				const Pt tp = P.stems[t].tip;
				if (!stemBeams[t].empty() || flagK[t] || tp.x < c.x0 - S || tp.x > c.x1 + S || tp.y < c.y0 - S || tp.y > c.y1 + S) continue;
				for (int y = c.y0; y <= c.y1; y++) for (int x = c.x0; x <= c.x1; x++) if (lab[(size_t)y * W + x] == L) { const double d = norm(Pt{(double)x, (double)y} - tp); if (d <= bd) { bd = d; fs = (int)t; told = true; } }
			}
		}
		if (fs >= 0) {
			int s = fs;
			edge[L] = (c.touch[R_STEM].empty() && off > 1.5 * w) || told; // (frontiera: steagul desprins de tijă cu mai mult decât grosimea pixului)
			const Stem& stm = P.stems[s];
			if (td >= 0) { edge[L] = !tips[(size_t)td].sure; flagK[s] = (int)hooksOf(s, L).size(); flags.push_back({s, L}); }
			else if (stemBeams[s].empty() && !flagK[s] && uOf(stemSt[s], ctr) > uOf(stemSt[s], stm.tip) && dot(ctr - stm.tip, stm.root - stm.tip) >= -0.25 * S * norm(stm.root - stm.tip)) { // (atârnă spre rădăcină: centrul nu trece de vârf cu mai mult de ¼ S)
				const int runs = (int)hooks(stm, L).size();
				if (runs >= 1 && runs <= 4) { flagK[s] = runs; flags.push_back({s, L}); }
			}
		}
	}
	// scara unui cap din afara portativului: liniile suplimentare dintre portativ și el, oricum s-ar rupe de tijă ori de cap —
	// trăsături subțiri și culcate, în coloana lui. Mai multe decât cere înălțimea lui: una e altceva, rămân toate necitite
	for (size_t h = 0; h < P.heads.size(); h++) if (P.heads[h].stem >= 0) {
		double hp = 0;
		const int k = headSt[h];
		if (k < 0) continue;
		locate(P.heads[h].c, nullptr, &hp);
		const double far = hp < 0 ? -hp : hp - 4;
		if (far < 0.75) continue;
		std::vector<std::pair<double, size_t>> on;
		for (size_t i = 0; i < items.size(); i++) {
			const Item& it = items[i]; const Comp& c = C[it.comp];
			const double d = it.pos < 0 ? -it.pos : it.pos - 4, e2 = c.e[3] - c.e[2];
			if (it.k != k || (it.pos < 2) != (hp < 2) || d < 0.6 || d > far + 0.3 || !c.touch[R_BEAM].empty() || !c.touch[R_BAR].empty() || c.e[1] - c.e[0] > 0.5 * S || e2 > 2.2 * S || 2 * c.dc > 1.8 * w) continue;
			Mom mm = c.m; double l1, l2; Pt ax; mm.pca(l1, l2, ax);
			if (e2 >= 0.4 * S && std::fabs(dot(ax, v)) > std::sin(20 * PI / 180)) continue;
			if (std::fabs(dot(mm.mean() - P.heads[h].c, P.d0)) > 1.1 * S) continue;
			on.push_back({d, i});
		}
		std::sort(on.begin(), on.end());
		int n = 0; double last = -9;
		for (const auto& q : on) { n += q.first - last > 0.4; last = q.first; }
		if (n > (int)std::floor(far + 0.35)) continue;
		for (const auto& q : on) if (Item& it = items[q.second]; it.cls != "linie-suplimentară") { it.stroke = true; it.cls = "linie-suplimentară"; it.chord = -1; it.lh = {(int)h}; }
	}
	// lanțul acordului: un cap de acord stă la cel mult 1.3 S de un cap al aceleiași tije ori de un cap de acord deja primit
	// (secunda, terța: o treaptă, două); altfel e alt cap (al unei note ratate) și rămâne cerneală
	for (bool grew = true; grew;) {
		grew = false;
		for (Item& it : items) {
			if (it.chord < 0 || it.cls == "cap-de-acord") continue;
			const Pt q = C[it.comp].m.mean();
			const Stem& ct = P.stems[(size_t)it.chord];
			const Pt cu = (ct.root - ct.tip) * (1 / norm(ct.root - ct.tip));
			bool near = dot(q - ct.tip - cu * dot(q - ct.tip, cu), P.d0) * -ct.dir > 0.2 * S && !(stemBeams[(size_t)it.chord].empty() && dot(q - ct.tip, P.d0) > 0 && 2 * dot(q - ct.tip, cu) < norm(ct.root - ct.tip)); // (acordul larg: de aceeași parte a tijei cu celelalte capete, oricât de departe, dar nu în locul steagului)
			for (int h : P.stems[it.chord].heads) near = near || norm(P.heads[h].c - q) <= 1.3 * S;
			for (const Item& o : items) near = near || (o.chord == it.chord && o.cls == "cap-de-acord" && norm(C[o.comp].m.mean() - q) <= 1.3 * S);
			if (near) { it.cls = "cap-de-acord"; grew = true; }
		}
	}
	// cerneala neexplicată; cea numită de o ipoteză rămâne fără clasă (garda ipotezelor o judecă)
	std::vector<uint8_t> hyp(nc + 1, 0);
	for (const auto& kv : dots) for (const Dot& d : kv.second) hyp[d.comp] = 1;
	// cârligele următoare: cerneala liberă de lângă primul, pe aceeași tijă și de aceeași parte, cât el de mare și subțire ca el
	// (un cap e plin); fiecare mai scurtează nota o dată
	for (size_t i = 0; i < flags.size(); i++) {
		const auto f = flags[i];
		if (edge[f.second] && tipOf[(size_t)f.second] < 0) continue;
		const Stem& t = P.stems[(size_t)f.first];
		const Comp& a = C[f.second];
		for (Item& it : items) {
			const Comp& b = C[it.comp];
			if (!(it.cls.empty() || it.cls == "cap-posibil" || it.cls == "ritm-posibil" || it.cls == "neritmic") || flagK[(size_t)f.first] >= 4) continue;
			if (std::find_if(flags.begin(), flags.end(), [&](const auto& g) { return g.second == it.comp; }) != flags.end()) continue;
			if (!b.touch[R_HEAD].empty() || !b.touch[R_BEAM].empty() || !b.touch[R_BAR].empty() || b.touch[R_STEM].size() > 1 || (b.touch[R_STEM].size() == 1 && b.touch[R_STEM][0] != f.first)) continue;
			if (norm(a.m.mean() - b.m.mean()) > 1.2 * S || std::max(a.m.n, b.m.n) > 3 * std::min(a.m.n, b.m.n) || b.dc >= 0.75 * P.cal.headR) continue;
			const Pt u = (t.root - t.tip) * (1 / norm(t.root - t.tip)), q = b.m.mean() - t.tip;
			const double al = dot(q, u), sd = dot(q - u * al, P.d0);
			if (al >= -S && al <= 0.7 * norm(t.root - t.tip) && sd > 0 && sd <= S) { flagK[(size_t)f.first]++; edge[it.comp] = 0; flags.push_back({f.first, it.comp}); }
		}
	}
	for (const auto& f : flags) hyp[f.second] = 1;
	// grupele de forme: același simbol al scribului de pe pagină (legătură completă pe forma grosieră); o grupă de cel puțin doi membri devine ipoteză de pauză cu durata necunoscută a grupei
	// pauza de măsură: un bloc plin, culcat de-a lungul portativului (axa la ≤ 20° de rânduri), SINGURUL bloc dintre două
	// bare vecine ale portativului (nicio tijă, niciun cap, niciun alt bloc; oriunde pe portativ, și înaintea primei tije:
	// un portativ poate începe cu măsuri de pauză); durata o dă Stratul 4 din măsură
	for (size_t i = 0; i < rc.size(); i++) {
		RestC& r = rc[i];
		if (hyp[r.comp] || !r.block || r.acc || r.late) continue;
		const auto& B = barsOn[r.staff];
		size_t g = 0;
		while (g < B.size() && B[g].first < r.u) g++;
		if (g == 0 || g == B.size()) continue;
		const double ul = B[g - 1].first, ur = B[g].first;
		bool alone = true;
		for (size_t h = 0; h < P.heads.size() && alone; h++) { double u = uOf(headSt[h], P.heads[h].c); if (headSt[h] == r.staff && u > ul && u < ur) alone = false; }
		for (size_t t = 0; t < P.stems.size() && alone; t++) { double u = uOf(stemSt[t], P.stems[t].root); if (stemSt[t] == r.staff && u > ul && u < ur) alone = false; }
		for (size_t j = 0; j < rc.size() && alone; j++) if (j != i && rc[j].staff == r.staff && rc[j].u > ul && rc[j].u < ur && rc[j].block) alone = false;
		if (alone) { r.bl = B[g - 1].second; r.br = B[g].second; items[r.item].cls = "pauză-de-măsură"; }
		else if (r.rect) { r.solid = true; items[r.item].cls = "pauză"; } // (pauza-bloc dintre alte semne: doime ori întreagă, decide ecuația)
	}
	// legătură completă: două grupe se unesc doar dacă FIECARE pereche de membri e asemănătoare (fără lanțuri; un membru
	// străin ar face grupa de nehotărât)
	// forma: rasterul 8×8 al cutiei (Jaccard, cea mai bună deplasare cu o celulă — mâna nu așază trăsăturile la fel),
	// proporția înălțime / lățime (≤ 1.6) și înălțimea în S (≤ 1.8): grosimea pixului și liniile tăiate nu schimbă rasterul
	auto rdist = [&](const RestC& a, const RestC& b) {
		if (a.ring != b.ring) return 9.0; // (semnul care închide hârtie în el și cel care nu închide nu sunt același)
		double J = 0;
		for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
			uint64_t g = b.g;
			if (dx > 0) g = (g << 1) & ~0x0101010101010101ull; else if (dx < 0) g = (g >> 1) & ~0x8080808080808080ull;
			if (dy > 0) g <<= 8; else if (dy < 0) g >>= 8;
			J = std::max(J, (double)std::bitset<64>(a.g & g).count() / std::max<size_t>(1, std::bitset<64>(a.g | g).count()));
		}
		return std::max({(1 - J) / 0.3, std::fabs(std::log(a.hs * b.ws / (a.ws * b.hs))) / std::log(1.6), std::fabs(std::log(a.hs / b.hs)) / std::log(1.8)});
	};
	std::vector<std::vector<int>> cl;
	// (o masă de mărimea unui cap intră și ea: dacă e capul unei note necitite, ipoteza de pauză a grupei ei e judecată de
	// ecuație în toate măsurile grupei; singură, rămâne „cap-posibil”)
	for (size_t i = 0; i < rc.size(); i++) if (!hyp[rc[i].comp] && rc[i].bl < 0 && !rc[i].late) cl.push_back({(int)i});
	for (;;) {
		double bd = 1; size_t ba = 0, bb = 0;
		for (size_t a = 0; a < cl.size(); a++) for (size_t b = a + 1; b < cl.size(); b++) {
			double d = 0, mx = 0;
			for (int x : cl[a]) for (int y : cl[b]) { const double r = rdist(rc[x], rc[y]); d += r; mx = std::max(mx, r); }
			d /= (double)(cl[a].size() * cl[b].size());
			if (d <= bd && mx <= 1.6) { bd = d; ba = a; bb = b; }
		}
		if (ba == bb) break;
		cl[ba].insert(cl[ba].end(), cl[bb].begin(), cl[bb].end());
		cl.erase(cl.begin() + bb);
	}
	std::vector<int> restOf(nc + 1, -1);
	// (unde începe muzica pe pagină: cheia și armura stau în aceeași coloană pe toate portativele, chiar când pe unul din ele
	// un semn al lor a trecut drept notă)
	std::vector<double> starts;
	for (double u : firstU) if (u < 1e8) starts.push_back(u);
	const double begin = starts.empty() ? -1e9 : median(starts);
	// (o grupă doar din cerneala dinaintea primei tije — cheile, cifrele metrului de pe fiecare portativ — nu e o pauză: forma
	// trebuie să apară și în corpul unui portativ)
	for (size_t g = 0; g < cl.size(); g++) {
		bool body = false;
		size_t acc = 0;
		for (int i : cl[g]) { body = body || (!rc[i].early && !rc[i].acc && rc[i].u > begin); acc += rc[i].acc; }
		// (grupa cu cel puțin două alterații citite, cel puțin o șesime din ea: aceeași formă a scribului — alterații, fără
		// durată; altfel alterațiile ies din grupă, iar restul rămâne grupa de pauze)
		if (acc >= 2 && 6 * acc >= cl[g].size()) { for (int i : cl[g]) items[rc[i].item].cls = "alterație"; continue; }
		if (cl[g].size() - acc >= 2 && body) for (int i : cl[g]) if (!rc[i].acc) { restOf[rc[i].comp] = (int)g; items[rc[i].item].cls = "pauză"; }
	}
	// (semnul fără pereche pe pagină: grupa lui e el singur, dacă desenul lui e limpede al unei pauze, în mijlocul portativului)
	for (size_t g = 0; g < cl.size(); g++) if (cl[g].size() == 1) {
		const RestC& r = rc[(size_t)cl[g][0]];
		const Comp& c = C[r.comp];
		if (r.acc || r.early || r.ring || r.solid || r.block || restOf[r.comp] >= 0 || r.u <= begin || r.pos < 1 || r.pos > 3) continue;
		if (!c.touch[R_HEAD].empty() || !c.touch[R_STEM].empty() || !c.touch[R_BEAM].empty() || !c.touch[R_BAR].empty()) continue;
		std::vector<int> px;
		for (int y = c.ay0; y <= c.ay1; y++) for (int x = c.ax0; x <= c.ax1; x++) { const size_t q = (size_t)y * W + x; if (P.ink[q] && !(P.pure[q] && P.vr[q] < 1.5 * P.cal.tl)) px.push_back((int)q); }
		double e[2] = {9, 9};
		if (px.empty() || !restShape(P, r.staff, px, e) || e[0] > 0.3) continue;
		restOf[r.comp] = (int)g; items[r.item].cls = "pauză";
	}
	// recrutarea: cerneala rămasă (ori lângă un cap, ori aproape dreaptă, ori cu o margine mâncată de rând) se compară cu
	// exemplarele grupelor deja formate; intră în cea mai apropiată grupă de cel puțin trei pauze, dacă nicio alterație
	// citită nu-i seamănă mai mult
	std::vector<uint8_t> restLook(nc + 1, 0); // (o alterație citită care seamănă și cu o pauză a paginii: rămâne îndoială)
	for (size_t i = 0; i < rc.size(); i++) {
		RestC& r = rc[i];
		if (hyp[r.comp] || r.bl >= 0 || r.solid || r.early || restOf[r.comp] >= 0) continue;
		double ad = 1e9, bd = 1e9; int bg = -1;
		for (const RestC& o : rc) if (o.acc && &o != &r) ad = std::min(ad, rdist(r, o));
		for (size_t g = 0; g < cl.size(); g++) {
			std::vector<double> d;
			for (int j : cl[g]) if (restOf[rc[(size_t)j].comp] == (int)g) d.push_back(rdist(r, rc[(size_t)j]));
			if (d.size() >= 3) if (const double m = median(d); m < bd) { bd = m; bg = (int)g; }
		}
		if (bg >= 0 && !r.ring && bd <= (r.acc ? 1 : 1.2) && bd < ad) { restOf[r.comp] = bg; items[(size_t)r.item].cls = "pauză"; }
		else if (r.acc && bg >= 0 && bd <= 1.2 && bd < ad + 0.3) restLook[r.comp] = 1;
	}
	// pauza tăiată de un rând în două bucăți: uniunea a două bucăți libere, una lângă alta, se compară la fel cu exemplarele
	for (size_t i = 0; i < items.size(); i++) for (size_t j = 0; j < items.size(); j++) {
		const Comp &a = C[items[i].comp], &b = C[items[j].comp];
		if (i == j || items[i].k != items[j].k || a.m.n < b.m.n) continue;
		bool ok = std::max(a.x0, b.x0) - std::min(a.x1, b.x1) <= w && std::max(a.y0, b.y0) - std::min(a.y1, b.y1) <= w;
		for (size_t q : {i, j}) {
			const Item& it = items[q]; const Comp& c = C[it.comp];
			ok = ok && uOf(it.k, c.m.mean()) > firstU[it.k] && !hyp[it.comp] && restOf[it.comp] < 0 && it.cls != "alterație" && it.cls != "pauză-de-măsură" && it.cls != "pauză" && it.cls != "preambul" && c.x1 - c.x0 <= 3 * S && c.y1 - c.y0 <= 3 * S
				&& c.touch[R_HEAD].empty() && c.touch[R_STEM].empty() && c.touch[R_BEAM].empty() && c.touch[R_BAR].empty();
		}
		if (!ok) continue;
		RestC r{};
		raster(r, {items[i].comp, items[j].comp});
		double bd = 1; int bg = -1;
		for (size_t g = 0; g < cl.size(); g++) {
			std::vector<double> d;
			for (int x : cl[g]) if (restOf[rc[(size_t)x].comp] == (int)g) d.push_back(rdist(r, rc[(size_t)x]));
			if (d.size() >= 3) if (const double md = median(d); md <= bd) { bd = md; bg = (int)g; }
		}
		if (bg < 0) continue;
		// (pauza e purtată de bucata mai mare; dacă bucata nu era încă un candidat, intră acum)
		const Pt c = (a.m.mean() * a.m.n + b.m.mean() * b.m.n) * (1 / (a.m.n + b.m.n));
		r.item = (int)i; r.comp = items[i].comp; r.staff = items[i].k; r.u = uOf(r.staff, c); r.sz = std::sqrt(a.m.n + b.m.n);
		locate(c, nullptr, &r.pos);
		size_t at = 0;
		while (at < rc.size() && rc[at].comp != r.comp) at++;
		if (at < rc.size()) rc[at] = r; else rc.push_back(r);
		restOf[r.comp] = bg; items[i].cls = "pauză"; items[j].cls = "neritmic";
	}
	// PAUZA CITITĂ: desenul ei e limpede (rests.cpp) și nimic din aceeași formă de pe pagină nu-l contrazice. Forma unui scrib se
	// repetă: membrul cu desen neclar al unei grupe în care cel puțin trei și două treimi sunt limpezi, toate la fel, e la fel
	{
		std::vector<int> of(C.size(), 0), in(C.size(), 0);
		for (int L : lab) if (L > 0) of[(size_t)L]++;
		for (const Preamble& q : P.pre) {
			for (const auto& l : q.ink) for (int i : l) if (lab[(size_t)i] > 0) in[(size_t)lab[(size_t)i]]++;
			for (const auto* l : {&q.mark, &q.signs}) for (int i : *l) if (lab[(size_t)i] > 0) in[(size_t)lab[(size_t)i]]++;
		}
		std::map<int, std::map<char, int>> say;
		std::vector<double> tall; // înălțimile pătrimilor limpezi din portativ
		for (const RestC& r : rc) if (r.draw.cls == 'q' && r.pos >= -0.5 && r.pos <= 4.5) tall.push_back(r.draw.h);
		std::sort(tall.begin(), tall.end());
		for (const RestC& r : rc) if (restOf[r.comp] >= 0) say[restOf[r.comp]][r.draw.cls]++;
		for (RestC& r : rc) {
			if ((r.solid && !r.draw.cls) || r.bl >= 0 || r.acc || hyp[r.comp] || 2 * in[(size_t)r.comp] > of[(size_t)r.comp]) continue;
			// (înaintea primei note a rândului: doar după o cheie și o armură citite — altfel poate fi o cifră a metrului)
			if (r.early) {
				const Preamble& q = P.pre[(size_t)r.staff];
				if (q.clef.empty() || q.key == 99 || r.u < 5) continue;
			}
			char c = r.draw.cls;
			if (restOf[r.comp] >= 0 && c != 'h' && c != 'w') { // (blocul: locul lui pe linii, nu forma)
				char most = 0; int n = 0, all = 0, clear = 0;
				for (const auto& z : say[restOf[r.comp]]) { all += z.second; if (z.first) { clear += z.second; if (z.second > n) { n = z.second; most = z.first; } } }
				if (c && c != most) c = 0;
				else if (!c && n >= 3 && n == clear && 3 * n >= 2 * all && most != 'h' && most != 'w') c = most;
				if (3 * n < 2 * clear) c = 0;
			}
			// (pătrimea căreia îi lipsește un golf: cât pătrimile limpezi ale aceleiași mâini)
			if (!c && r.draw.weak && tall.size() >= 3 && std::fabs(r.draw.h - tall[tall.size() / 2]) <= 0.25 * tall[tall.size() / 2]) c = 'q';
			if (!c) continue;
			if (r.pos < (c == 'q' ? 0 : 0.8) || r.pos > (c == 'q' ? 4 : 3.2)) { // (în afara portativului: a treia oară același semn, niciodată altul)
				const auto g = restOf[r.comp] >= 0 ? say.find(restOf[r.comp]) : say.end();
				int n = 0, all = 0;
				if (g != say.end()) for (const auto& z : g->second) { all += z.second; if (z.first == c) n = z.second; }
				if (n < 3 || 3 * n < 2 * all) continue;
				// (pauza ridicată din portativ e a unei a doua voci, ale cărei tăceri nu se scriu mereu toate: desenul ei e citit, suma vocii nu obligă)
				r.draw.sure = true; continue;
			}
			// (pauza cu punct: durata ei nu e cea a semnului singur — rămâne de hotărât)
			const Comp& a = C[r.comp];
			bool dotted = false;
			for (const Item& o : items) if (const Comp& b = C[o.comp]; o.comp != r.comp && o.k == r.staff && b.m.n >= 0.5 * w * w && b.e[1] - b.e[0] <= 0.5 * S && b.e[3] - b.e[2] <= 0.5 * S && !any0(b)) { const double g = dot(b.m.mean() - a.m.mean(), P.d0); dotted = dotted || (g > 0 && g <= 1.6 * S && std::fabs(o.pos - r.pos) <= 1.2); }
			if (dotted) continue;
			// (pauza e un semn desprins de orice altceva: o trăsătură necitită cât o tijă, care intră în locul ei, poate fi tija al cărei steag e)
			if (std::any_of(items.begin(), items.end(), [&](const Item& o) { const Comp& b = C[o.comp]; return o.comp != r.comp && o.k == r.staff && !any0(b) && restOf[o.comp] < 0 && (o.cls.empty() || o.cls == "candidat-tijă" || o.cls == "cap-posibil" || o.cls == "ritm-posibil") && std::max(b.e[1] - b.e[0], b.e[3] - b.e[2]) >= S && b.m.n >= S * w && std::max(a.x0, b.x0) <= std::min(a.x1, b.x1) && std::max(a.y0, b.y0) <= std::min(a.y1, b.y1); })) continue;
			r.fact = c; r.solid = true; items[(size_t)r.item].cls = "pauză"; restLook[r.comp] = 0;
		}
	}
	// preambulul portativului (ordinea pe portativ: cheia, armura, metrul vin înaintea oricărui eveniment): cerneala liberă
	// a portativului care se termină înaintea primului eveniment citit al lui (o tijă, un cap, o pauză) nu poartă durată
	{
		std::vector<double> first(F.size(), 1e18);
		for (size_t h = 0; h < P.heads.size(); h++) first[headSt[h]] = std::min(first[headSt[h]], uOf(headSt[h], P.heads[h].c) - (P.heads[h].a + P.heads[h].ring) / S);
		for (size_t t = 0; t < P.stems.size(); t++) first[stemSt[t]] = std::min(first[stemSt[t]], uOf(stemSt[t], P.stems[t].root));
		for (const RestC& r : rc) if (r.bl >= 0 || r.solid || restOf[r.comp] >= 0) first[r.staff] = std::min(first[r.staff], r.u - 0.5 * r.sz / S);
		std::vector<std::pair<int, double>> pre; // (elementul, u) candidații preambulului
		for (size_t q = 0; q < items.size(); q++) {
			Item& it = items[q];
			if (hyp[it.comp] || !(it.cls.empty() || it.cls == "candidat-tijă" || it.cls == "cap-posibil" || it.cls == "ritm-posibil" || it.cls == "alterație")) continue;
			const Comp& c = C[it.comp];
			int k = locate(c.m.mean());
			double ur = -1e18;
			for (Pt p : {Pt{(double)c.x0, (double)c.y0}, Pt{(double)c.x1, (double)c.y0}, Pt{(double)c.x0, (double)c.y1}, Pt{(double)c.x1, (double)c.y1}}) ur = std::max(ur, uOf(k, p));
			if (c.touch[R_HEAD].empty() && c.touch[R_STEM].empty() && c.touch[R_BEAM].empty() && (ur < first[k] || uOf(k, c.m.mean()) < 0)) pre.push_back({(int)q, uOf(k, c.m.mean())}); // (ori în stânga liniilor: acolada)
		}
		// (o măsură are cel puțin un eveniment. Dacă nimic nu s-a citit până la prima bară care închide, cerneala cea mai din
		// dreapta dinaintea ei, cu ce stă în coloana ei, e evenimentul necitit, nu preambulul)
		for (size_t k = 0; k < F.size(); k++) {
			double bar = 1e18, last = -1e18;
			for (const auto& b : barsOn[k]) if (b.first > 0.5) { bar = b.first; break; }
			if (first[k] < bar || bar > 1e17) continue;
			for (const auto& o : pre) if (items[(size_t)o.first].k == (int)k && o.second < bar && C[items[(size_t)o.first].comp].m.n >= 0.2 * headArea) last = std::max(last, o.second);
			pre.erase(std::remove_if(pre.begin(), pre.end(), [&](const std::pair<int, double>& o) {
				Item& it = items[(size_t)o.first];
				if (it.k != (int)k || o.second >= bar || o.second < last - 1.5) return false;
				it.cls = it.stroke ? "candidat-tijă" : "cap-posibil";
				return true;
			}), pre.end());
		}
		// (o pauză poate deschide prima măsură: cerneala cât o pauză a scribului — de-a lungul tijelor ½–3½ S, îngustă —, singură,
		// rămâne cerneală; cifrele metrului stau perechi una peste alta, alterațiile armurii una lângă alta, la ≤ 1½ S)
		for (const auto& pq : pre) {
			Item& it = items[(size_t)pq.first];
			const Comp& c = C[it.comp];
			const double e1 = c.e[1] - c.e[0] + 1, e2 = c.e[3] - c.e[2] + 1;
			bool restLike = c.m.n >= 0.5 * headArea && e1 >= 0.5 * S && e1 <= 3.5 * S && e2 <= 1.5 * S && pq.second >= 5;
			for (const auto& o : pre) if (o.first != pq.first && items[(size_t)o.first].k == it.k && std::fabs(o.second - pq.second) <= 1.5) restLike = false;
			if (!restLike) it.cls = "preambul";
		}
	}
	// cerneala citită ca metru (cifrele, C), cheie ori armură nu poartă durată
	{
		std::vector<int> in(C.size(), 0), of(C.size(), 0);
		for (int L : lab) if (L > 0) of[(size_t)L]++;
		for (const Preamble& p : P.pre) for (const auto& l : p.ink) for (int i : l) if (lab[(size_t)i] > 0) in[(size_t)lab[(size_t)i]]++;
		std::vector<int> own(C.size(), 0); // (cheia și armura de la începutul rândului: nici pauză, nici punct, nici steag)
		for (const Preamble& p : P.pre) if (!p.clef.empty() && p.key != 99) for (const auto* l : {&p.mark, &p.signs}) for (int i : *l) if (lab[(size_t)i] > 0) own[(size_t)lab[(size_t)i]]++;
		for (Item& it : items) if (const bool mine = 2 * own[it.comp] > of[it.comp]; it.cls != "preambul" && (mine || (restOf[it.comp] < 0 && !hyp[it.comp] && !signOf[it.comp]))) {
			const Comp& c = C[it.comp];
			if (!c.touch[R_HEAD].empty() || !c.touch[R_STEM].empty() || !c.touch[R_BEAM].empty()) continue;
			if (mine || 2 * in[(size_t)it.comp] > of[(size_t)it.comp]) { it.cls = "preambul"; restOf[it.comp] = -1; hyp[it.comp] = 0; }
		}
	}
	// sloturile ritmice: cerneala reziduală poate purta un ritm necitit doar acolo unde scribul îl scrie — în slotul
	// punctului (în dreapta unui cap), la vârful liber al unei tije (steag, grindă), ori ca o notă (un cap gros cât al
	// scribului, o tijă) sau o pauză în corpul portativului. Restul cernelii libere — deasupra / sub portativ, fără
	// legătură cu o tijă ori un cap (dinamici, text, arcuri, furculițe), linia suplimentară goală, bucata subțire din
	// portativ, așchia lipită de corpul unei tije, prelungirea vârfului unei tije, bucata de alterație din stânga unui cap
	// — e cerneală fără durată („neritmic”). Nicio clasă de simbol: doar locul față de capete și tije, la mărimile scribului

	auto slotFree = [&](const Item& it) {
		const Comp& c = C[it.comp];
		const Pt ctr = c.m.mean();
		const double e1 = c.e[1] - c.e[0] + 1, e2 = c.e[3] - c.e[2] + 1;
		double l1, l2; Pt ax;
		Mom mm = c.m;
		mm.pca(l1, l2, ax);
		const bool thick = c.dc >= 0.75 * P.cal.headR, outside = it.band > 0.5 * S;
		if (outside && laddered(it.comp, c, it.k)) return false;
		// (urma lungă: mai lată decât orice cap și subțire cât penița — arc, furculiță, mordent; o grindă ar ajunge la două vârfuri)
		const bool trace = e2 > 1.5 * S && 2 * c.dc <= 1.6 * w && e1 <= e2;
		if (!c.touch[R_BAR].empty() && !(trace && c.touch[R_STEM].empty() && c.touch[R_BEAM].empty())) return false;
		if (!c.touch[R_BEAM].empty()) return c.touch[R_HEAD].empty() && it.nFree && !it.nBody && e2 <= 1.5 * w && e1 <= S; // (vârful tijei trecut de grindă, în axa ei)
		// alterația: întinsă peste treapta unui cap cu tijă, în stânga lui (≤ 2 S), subțire (nu un cap ratat)
		auto accSlot = [&]() {
			if (thick || (e1 < 1.5 * e2 && e2 < 2 * e1 && std::max(e1, e2) > 0.5 * S)) return false; // (bara, trăsătura ori bucata ei — nu un inel rotund)
			for (size_t h = 0; h < P.heads.size(); h++) {
				if (headSt[h] != it.k || P.heads[h].stem < 0) continue;
				double hp, du = uOf(it.k, P.heads[h].c) - uOf(it.k, ctr);
				locate(P.heads[h].c, nullptr, &hp);
				if (du > 0.25 && du <= 2 && std::fabs(hp - it.pos) <= 1.5) return true;
			}
			return false;
		};
		auto inDot = [&]() {
			if (std::max(e1, e2) > 0.5 * S) return false;
			for (size_t h = 0; h < P.heads.size(); h++) {
				if (headSt[h] != it.k) continue;
				double hp, du = uOf(it.k, ctr) - uOf(it.k, P.heads[h].c);
				locate(P.heads[h].c, nullptr, &hp);
				if (du > 0.25 && du <= 1.6 && std::fabs(hp - it.pos) <= 0.75) return true; // (slotul punctului)
			}
			return false;
		};
		const bool ledgerLike = outside && e1 <= 0.35 * S && e2 >= e1 && std::fabs(it.pos - std::round(it.pos)) <= 0.3;
		if (!c.touch[R_STEM].empty()) {
			if (it.nFree + it.nBody == 0) return ledgerLike || accSlot() || (std::max(e1, e2) <= 0.5 * S && !inDot()); // (lipită doar de capătul cu cap al tijei: ciotul liniei, alterația, o așchie în afara slotului punctului)
			if (ledgerLike && c.touch[R_HEAD].empty() && !it.nFree) return true; // (linia suplimentară tăiată de corpul tijei)
			if (!c.touch[R_HEAD].empty() || (it.nFree && it.nBody)) return false;
			if (it.nBody) return std::max(e1, e2) <= 0.5 * S; // (o așchie pe corpul tijei: nici steag, nici grindă)
			return e2 <= 1.5 * w && e1 <= S; // (prelungirea vârfului, în axa tijei: nu se îndepărtează de ea)
		}
		// (slotul steagului: o urmă scurtă lângă vârful unei tije; al grinzii: o urmă lungă care ajunge la vârfurile a două
		// tije; capul ratat al unei tije, în afara portativului, lângă rădăcina ei)
		if (std::max(e1, e2) <= 1.5 * S) { for (const Stem& t : P.stems) if (norm(ctr - t.tip) <= 1.5 * S || (outside && norm(ctr - t.root) <= 1.5 * S)) return false; }
		else {
			int near = 0;
			for (const Stem& t : P.stems) {
				if (t.tip.x < c.x0 - S || t.tip.x > c.x1 + S || t.tip.y < c.y0 - S || t.tip.y > c.y1 + S) continue;
				bool hit = false;
				for (int y = std::max(0, (int)(t.tip.y - 0.75 * S)); y <= std::min(H - 1, (int)(t.tip.y + 0.75 * S)) && !hit; y++)
					for (int x = std::max(0, (int)(t.tip.x - 0.75 * S)); x <= std::min(W - 1, (int)(t.tip.x + 0.75 * S)) && !hit; x++) hit = lab[(size_t)y * W + x] == it.comp && norm(Pt{(double)x, (double)y} - t.tip) <= 0.75 * S;
				near += hit;
			}
			if (near >= 2) return false;
		}
		if (outside && std::max(e1, e2) <= 1.5 * S && ledgerLack(it.pos, ctr) >= 0.5) return true; // (nici notă, nici pauză: litera, nuanța, digitația)
		if (inDot()) return false;
		if (trace && (outside || !c.touch[R_HEAD].empty() || !c.touch[R_BAR].empty())) return true;
		if (outside) return !thick;
		if (accSlot()) return true;
		const bool headLike = e1 <= 1.5 * S && e2 <= 1.5 * S && (c.m.n >= 0.5 * headArea || thick) && l2 >= 0.16 * l1;
		const bool restLike = c.m.n >= 0.5 * headArea && e1 >= 0.5 * S && e1 <= 3.5 * S && e2 <= 1.5 * S;
		// (lată și groasă ca o grindă, cu cel puțin cerneala unui cap: poate o grindă cu tija ei rămasă necitită — nu e fără durată)
		const bool beamLike = c.m.n >= headArea && e2 > 1.5 * S && 2 * c.dc > 1.6 * w;
		return !headLike && !restLike && !beamLike && it.cls != "candidat-tijă";
	};
	// (restul unui cap citit ori secunda lui: o bucată mai mică decât un cap, lipită doar de capetele aceleiași note, în
	// afara slotului punctului — același moment, aceeași durată)
	auto same = [&](const Item& it) {
		const Comp& c = C[it.comp];
		if (c.touch[R_HEAD].empty() || !c.touch[R_STEM].empty() || !c.touch[R_BEAM].empty() || !c.touch[R_BAR].empty() || c.m.n >= 0.5 * headArea) return false;
		const int s = P.heads[(size_t)c.touch[R_HEAD][0]].stem;
		for (int h : c.touch[R_HEAD]) if (s < 0 || P.heads[(size_t)h].stem != s || std::fabs(dot(c.ma.mean() - P.heads[(size_t)h].c, P.d0)) > 0.75 * S) return false;
		return true;
	};
	// (litera: în afara portativului, nelipită de nimic, cu cel puțin două vecine la fel pe rândul ei de scris, fără ca
	// vreuna să fie o linie suplimentară)
	auto loose = [&](const Item& it) {
		const Comp& c = C[it.comp];
		return it.band >= 0.5 * S && c.touch[R_STEM].empty() && c.touch[R_HEAD].empty() && c.touch[R_BEAM].empty() && c.touch[R_BAR].empty() && it.cls != "linie-suplimentară" && it.cls != "punct" && c.e[1] - c.e[0] > 0.35 * S && c.ea[1] - c.ea[0] <= 2 * S && c.ea[3] - c.ea[2] <= 3 * S;
	};
	auto letter = [&](const Item& it) {
		if (!loose(it)) return false;
		std::vector<const Item*> w{&it};
		for (size_t i = 0; i < w.size() && w.size() < 3; i++) for (const Item& o : items) if (o.k == it.k && loose(o) && std::find(w.begin(), w.end(), &o) == w.end()) {
			const Comp &a = C[w[i]->comp], &b = C[o.comp];
			const double gap = std::max(a.ea[2], b.ea[2]) - std::min(a.ea[3], b.ea[3]), both = std::min(a.ea[1], b.ea[1]) - std::max(a.ea[0], b.ea[0]);
			if (gap <= 0.75 * S && both >= 0.5 * std::min(a.ea[1] - a.ea[0], b.ea[1] - b.ea[0])) w.push_back(&o);
		}
		return w.size() >= 3;
	};
	for (Item& it : items) if (!hyp[it.comp] && (it.cls.empty() || it.cls == "cap-posibil" || it.cls == "ritm-posibil" || it.cls == "candidat-tijă") && (slotFree(it) || same(it) || letter(it))) it.cls = "neritmic";
	// (pata necitită, din portativ, cu cerneala și cu grosimea unui cap, mai mare decât orice pauză: oricât de lungă, poate ține un
	// acord lipit de un arc — măsura ei nu se afirmă. În afara portativului o pată poate fi și text; martorul notei e linia
	// suplimentară trasă până la ea: o liniuță fără cap, pe prima treaptă suplimentară, între portativ și pată)
	auto rung = [&](const Item& it, const Comp& c) {
		for (const Item& o : items) {
			const Comp& l = C[o.comp];
			const double len = l.e[3] - l.e[2] + 1, thick = l.e[1] - l.e[0] + 1, p = o.pos < 2 ? -1 - o.pos : o.pos - 5;
			if (o.comp == it.comp || o.k != it.k || hyp[o.comp] || any0(l) || len < 0.8 * S || len > 2.5 * S || thick > 0.5 * S || std::fabs(p) > 0.4 || (o.pos < 2) != (it.pos < 2)) continue;
			const Pt z = l.m.mean();
			if (z.x < c.x0 - 0.5 * S || z.x > c.x1 + 0.5 * S) continue;
			// (pata continuă sub liniuță, la cel mult un spațiu)
			for (double d = 0; d <= 1.5 * S; d++) { const Pt q = z + P.n0 * (it.pos < 2 ? -d : d); const int x = (int)std::lround(q.x), y = (int)std::lround(q.y); if (x >= 0 && y >= 0 && x < W && y < P.H && lab[(size_t)y * W + x] == it.comp) return true; }
		}
		return false;
	};
	for (Item& it : items) if (const Comp& c = C[it.comp]; !hyp[it.comp] && it.cls.empty() && !it.stroke && c.m.n >= headArea && c.dc >= 0.75 * P.cal.headR && (c.e[1] - c.e[0] + 1 > 3.5 * S || c.e[3] - c.e[2] + 1 > 1.5 * S) && (it.band <= 0.5 * S || rung(it, c))) it.cls = "cap-posibil";
	// faptele de ritm: un punct clar în slotul capului, un steag clar la vârful liber al tijei — intră în durata tijei
	// (obligatorii în ecuație); doar cazurile de frontieră rămân ipoteze
	std::vector<uint8_t> dotFact(P.stems.size(), 0), flagFact(P.stems.size(), 0);
	{
		std::vector<int> itemOf(nc + 1, -1);
		for (size_t q = 0; q < items.size(); q++) itemOf[items[q].comp] = (int)q;
		// (așchia unui arc, tăiată de linia portativului: mult mai mică decât punctele scribului și lipită de linie)
		std::vector<double> size;
		for (const auto& kv : dots) for (const Dot& d : kv.second) size.push_back(C[d.comp].m.n);
		const double usual = size.size() >= 3 ? median(size) : 0;
		for (auto& kv : dots) kv.second.erase(std::remove_if(kv.second.begin(), kv.second.end(), [&](const Dot& d) {
			const Comp& c = C[d.comp];
			if (c.m.n > 0.4 * usual) return false;
			bool row = false;
			for (int x = c.x0; x <= c.x1 && !row; x++) for (int y : {c.y0 - 1, c.y1 + 1}) row = row || (y >= 0 && y < H && P.pure[(size_t)y * W + x]);
			if (!row) return false;
			hyp[d.comp] = 0; if (itemOf[d.comp] >= 0) items[itemOf[d.comp]].cls = "neritmic";
			return true;
		}), kv.second.end());
		for (auto it = dots.begin(); it != dots.end();) it = it->second.empty() ? dots.erase(it) : std::next(it);
		for (const auto& kv : dots) {
			bool clear = true;
			for (const Dot& d : kv.second) clear = clear && !edge[d.comp];
			if (clear) for (const Dot& d : kv.second) { dotFact[kv.first] = 1; hyp[d.comp] = 0; if (itemOf[d.comp] >= 0) items[itemOf[d.comp]].cls = "punct"; }
		}
		for (const auto& f : flags) if (!edge[f.second]) { flagFact[f.first] = 1; hyp[f.second] = 0; if (itemOf[f.second] >= 0) items[itemOf[f.second]].cls = "steag"; }
		// (o trăsătură care atinge și capul altei note, o grindă ori o bară nu e doar steagul tijei: rămâne cerneală necitită)
		flags.erase(std::remove_if(flags.begin(), flags.end(), [&](const std::pair<int, int>& f) {
			const Comp& c = C[(size_t)f.second]; const std::vector<int>& own = P.stems[(size_t)f.first].heads;
			if (flagFact[(size_t)f.first] || (c.touch[R_BEAM].empty() && c.touch[R_BAR].empty() && std::all_of(c.touch[R_HEAD].begin(), c.touch[R_HEAD].end(), [&](int h) { return std::find(own.begin(), own.end(), h) != own.end(); }))) return false;
			hyp[(size_t)f.second] = 0; flagK[(size_t)f.first] = 0;
			return true;
		}), flags.end());
	}
	std::vector<uint8_t> isStroke(nc + 1, 0), clsOf(nc + 1, C_NONE);
	for (const Item& it : items) clsOf[it.comp] = it.cls == "steag" ? C_FLAG : it.cls == "punct" ? C_DOT : it.cls == "pauză" || it.cls == "pauză-de-măsură" ? C_REST : it.cls == "alterație" ? C_SIGN : it.cls == "legătură" || it.cls == "linie-suplimentară" ? C_ARC : it.cls == "neritmic" || it.cls == "preambul" ? C_OTHER : C_NONE;
	P.read.assign(N, C_NONE);
	for (size_t i = 0; i < N; i++) if (lab[i]) P.read[i] = clsOf[lab[i]];
	for (const Preamble& p : P.pre) if (!p.clef.empty() && p.key != 99) for (int i : p.signs) if (lab[(size_t)i] && P.read[(size_t)i] == C_OTHER) P.read[(size_t)i] = C_SIGN; // (semnele armurii sunt alterații)
	for (size_t q = 0; q < items.size(); q++) {
		const Item& it = items[q];
		isStroke[it.comp] = it.stroke;
		if (q) un.raw(",");
		un.raw("{").key("id").i(compId[it.comp]).raw(",").key("kind").raw(it.stroke ? "\"trăsătură\"," : "\"masă\",");
		if (!hyp[it.comp] && !it.cls.empty()) un.raw("\"class\":\"").raw(it.cls.c_str()).raw("\",");
		if (!hyp[it.comp] && it.cls == "linie-suplimentară" && !it.lh.empty()) un.key("ledgerHeads").ints(it.lh).raw(",");
		un.raw(it.body.c_str()).raw("}");
	}
	// steagul cu mai multe cârlige: fiecare cârlig e un element, cu cerneala mai aproape de el (pe drum prin cerneală) decât de
	// celelalte; bucata păstrează primul, celelalte urmează
	for (const auto& f : flags) if (flagFact[(size_t)f.first]) {
		const Comp& c = C[f.second];
		std::map<int, int> own; // pixel → cârligul lui
		std::vector<int> q;
		const auto hk = hooksOf(f.first, f.second);
		const int k = (int)hk.size() - 1;
		for (int o = 0; o <= k; o++) for (int i : hk[(size_t)o]) { own[i] = o; q.push_back(i); }
		std::vector<std::array<int, 4>> box((size_t)k + 1, {1 << 30, 1 << 30, -1, -1});
		for (size_t h = 0; h < q.size(); h++) {
			const int x = q[h] % W, y = q[h] / W, o = own[q[h]];
			auto& b = box[(size_t)o]; b = {std::min(b[0], x), std::min(b[1], y), std::max(b[2], x), std::max(b[3], y)};
			for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) { const int nx = x + dx, ny = y + dy; if (nx >= c.x0 && nx <= c.x1 && ny >= c.y0 && ny <= c.y1 && lab[(size_t)ny * W + nx] == f.second && own.emplace(ny * W + nx, o).second) q.push_back(ny * W + nx); }
		}
		for (const Item& it : items) if (it.comp == f.second) for (int o = 1; o <= k; o++) {
			const auto& b = box[(size_t)o];
			un.raw(",{").key("id").i(nu++).raw(",").key("kind").raw("\"masă\",\"class\":\"steag\",").key("box").raw("[").i((long)(b[0] * ik)).raw(",").i((long)(b[1] * ik)).raw(",").i((long)(b[2] * ik)).raw(",").i((long)(b[3] * ik)).raw("]").raw(it.body.c_str() + it.body.find(']') + 1).raw("}");
		}
	}
	// semnalele ipotezelor (Valul 1): punct-ambiguu pe tija capului; steag-ambiguu cu citirea tijei declarată
	bool firstSg = true;
	for (const auto& kv : dots) {
		if (dotFact[kv.first]) continue;
		std::vector<int> hs, its;
		for (const Dot& d : kv.second) { if (std::find(hs.begin(), hs.end(), d.head) == hs.end()) hs.push_back(d.head); its.push_back(compId[d.comp]); }
		if (!firstSg) sg.raw(",");
		firstSg = false;
		sg.raw("{").key("kind").raw("\"punct-ambiguu\",").key("stems").ints({kv.first}).raw(",").key("heads").ints(hs).raw(",").key("dots").i(1).raw(",").key("items").raw("[");
		for (size_t q = 0; q < its.size(); q++) { if (q) sg.raw(","); sg.raw("{").key("kind").raw(isStroke[kv.second[q].comp] ? "\"trăsătură\"," : "\"masă\",").key("id").i(its[q]).raw("}"); }
		sg.raw("]}");
	}
	for (const auto& f : flags) {
		if (flagFact[f.first]) continue;
		if (!firstSg) sg.raw(",");
		firstSg = false;
		// (al doilea martor: cerneala steagului pleacă chiar din vârful tijei — o desparte de ea doar un rând tăiat)
		double gap = 1e18;
		{ const Comp& c = C[f.second]; const Stem& t = P.stems[(size_t)f.first]; for (int y = c.ay0; y <= c.ay1; y++) for (int x = c.ax0; x <= c.ax1; x++) if (lab[(size_t)y * W + x] == f.second) gap = std::min(gap, norm(Pt{(double)x, (double)y} - t.tip)); }
		sg.raw("{").key("kind").raw("\"steag-ambiguu\",").key("look").raw(gap <= 1.5 * w ? "true," : "false,").key("stems").ints({f.first}).raw(",").key("heads").ints(P.stems[f.first].heads).raw(",").key("flags").i(flagK[f.first]);
		sg.raw(",").key("source").raw("\"separat\",").key("items").raw("[{").key("kind").raw(isStroke[f.second] ? "\"trăsătură\"," : "\"masă\",").key("id").i(compId[f.second]).raw("}]}");
	}
	// coloanele: tijele aceluiași portativ cu câte un cap suprapus pe direcția portativului (distanța dintre centre ≤
	// jumătatea de lungime a celui mai lung dintre ele: capetele stau unul deasupra altuia; un acord scris în trepte se
	// leagă din aproape în aproape) — același moment scris: acord pe tije separate ori două voci. Fapt geometric pentru
	// Stratul 4, care folosește u doar ca ordine
	{
		std::vector<int> cp(P.stems.size());
		for (size_t t = 0; t < cp.size(); t++) cp[t] = (int)t;
		auto cf = [&](int a) { while (cp[a] != a) { cp[a] = cp[cp[a]]; a = cp[a]; } return a; };
		for (size_t s1 = 0; s1 < P.stems.size(); s1++) for (size_t s2 = s1 + 1; s2 < P.stems.size(); s2++) {
			if (stemSt[s1] != stemSt[s2]) continue;
			bool al = false;
			for (int h1 : P.stems[s1].heads) for (int h2 : P.stems[s2].heads) {
				const Head &a = P.heads[h1], &b = P.heads[h2];
				al = al || std::fabs(dot(a.c - b.c, P.d0)) <= std::max(a.a + a.ring, b.a + b.ring);
			}
			if (al) cp[cf((int)s2)] = cf((int)s1);
		}
		std::map<int, std::vector<int>> cols;
		for (size_t t = 0; t < cp.size(); t++) cols[cf((int)t)].push_back((int)t);
		for (const auto& kv : cols) {
			if (kv.second.size() < 2) continue;
			if (!firstSg) sg.raw(",");
			firstSg = false;
			sg.raw("{").key("kind").raw("\"aliniate\",").key("stems").ints(kv.second).raw("}");
		}
	}
	// două note ale aceluiași portativ, cu capetele alăturate (cel mult două lățimi de cap, 2 S, între centre): secunda
	// decalată, tija în sus lângă tija în jos — pot fi același moment, ordinea lor nu e scrisă
	const auto beside = [&](size_t a, size_t b) {
		if (stemSt[a] != stemSt[b]) return false;
		for (int x : P.stems[a].heads) for (int y : P.stems[b].heads) if (std::fabs(uOf(stemSt[a], P.heads[(size_t)x].c) - uOf(stemSt[a], P.heads[(size_t)y].c)) <= 2) return true;
		return std::fabs(uOf(stemSt[a], P.stems[a].root) - uOf(stemSt[a], P.stems[b].root)) <= 0.5;
	};
	for (size_t s1 = 0; s1 < P.stems.size(); s1++) for (size_t s2 = s1 + 1; s2 < P.stems.size(); s2++) if (beside(s1, s2)) {
		if (!firstSg) sg.raw(",");
		firstSg = false;
		sg.raw("{").key("kind").raw("\"fără-ordine\",").key("stems").ints({(int)s1, (int)s2}).raw("}");
	}
	for (const RestC& r : rc) {
		if (r.bl < 0) continue;
		if (!firstSg) sg.raw(",");
		firstSg = false;
		sg.raw("{").key("kind").raw("\"pauză-de-măsură\",").key("staff").i(r.staff).raw(",").key("bars").ints({r.bl, r.br}).raw(",").key("shape").raw("\"bloc-așezat\",").key("u").num(r.u).raw(",");
		sg.key("items").raw("[{").key("kind").raw(isStroke[r.comp] ? "\"trăsătură\"," : "\"masă\",").key("id").i(compId[r.comp]).raw("}]}");
	}
	std::vector<uint8_t> solidC(nc + 1, 0);
	for (const RestC& r : rc) {
		if (!r.solid || solidC[r.comp]) continue;
		solidC[r.comp] = 1;
		if (!firstSg) sg.raw(",");
		firstSg = false;
		sg.raw("{").key("kind").raw("\"pauză\",").key("staff").i(r.staff).raw(",").key("shape").raw(r.fact == 'h' ? "\"bloc-așezat\",\"look\":\"2\"," : r.fact == 'w' ? "\"bloc-agățat\",\"look\":\"4\"," : !r.fact ? "\"bloc-așezat\"," : r.fact == 'q' ? "\"zigzag\"," : r.fact == 'e' ? "\"cârlig\",\"hooks\":1," : "\"cârlig\",\"hooks\":2,").key("u").num(r.u).raw(",").key("pos").num(std::round(2 * r.pos) / 2).raw(",");
		sg.key("items").raw("[{").key("kind").raw(isStroke[r.comp] ? "\"trăsătură\"," : "\"masă\",").key("id").i(compId[r.comp]).raw("}]}");
	}
	for (size_t i = 0; i < rc.size(); i++) {
		if (restOf[rc[i].comp] < 0 || solidC[rc[i].comp]) continue;
		if (!firstSg) sg.raw(",");
		firstSg = false;
		sg.raw("{").key("kind").raw("\"pauză-ipoteză\",").key("staff").i(rc[i].staff).raw(",").key("u").num(rc[i].u).raw(",").key("group").i(restOf[rc[i].comp]).raw(",").key("pos").num(std::round(2 * rc[i].pos) / 2).raw(",");
		{
			const Comp& c = C[rc[i].comp];
			std::vector<int> px;
			for (int y = c.ay0; y <= c.ay1; y++) for (int x = c.ax0; x <= c.ax1; x++) { const size_t q = (size_t)y * W + x; if (P.ink[q] && !(P.pure[q] && P.vr[q] < 1.5 * P.cal.tl)) px.push_back((int)q); }
			double e[2] = {9, 9};
			const char look = rc[i].draw.sure ? rc[i].draw.cls : px.empty() ? 0 : restShape(P, rc[i].staff, px, e);
			if (look) sg.raw("\"look\":\"").raw(look == 'q' ? "1" : look == 'e' ? "1/2" : look == 's' ? "1/4" : "1/8").raw("\",");
		}
		sg.key("items").raw("[{").key("kind").raw(isStroke[rc[i].comp] ? "\"trăsătură\"," : "\"masă\",").key("id").i(compId[rc[i].comp]).raw("}]}");
	}
	J sy;
	// nota candidată: o fâșie liberă pe direcția tijelor cu o pată de cerneală la rădăcină (lipită ori desprinsă), în sensul
	// convenției, eventual legată prin cerneală de vârful unei tije vecine. Stratul 4 o vede doar în solverul pe măsură
	struct CandN { Stem st; Head hd; int staff = 0; std::vector<Fit> r; std::vector<int> comps; std::vector<double> left; bool dot = false, tied = false; double none = 0; }; // none: costul lipsei notei (cerneala tijei și a capului, câtă nu e deja explicată)
	std::vector<CandN> notes;
	{
		std::vector<uint8_t> fr(nc + 1, 0), bmd(P.stems.size(), 0);
		for (const Item& it : items) fr[it.comp] = it.cls == "legătură" || it.cls == "linie-suplimentară" || it.cls == "alterație" || it.cls == "preambul" || it.cls == "punct" || (it.cls == "pauză" && solidC[it.comp]) || it.cls == "pauză-de-măsură"; // (o pauză-ipoteză poate fi capul unei note: cerneala ei cere o explicație)
		for (size_t t = 0; t < P.stems.size(); t++) bmd[t] = !stemBeams[t].empty();
		std::vector<int> fl = flagK;
		const size_t nS = P.stems.size(), nB = P.beams.size();
		std::vector<double> bt;
		for (const Beam& b : P.beams) if (!b.level) bt.push_back(b.t);
		const double tB = bt.empty() ? w : median(bt);
		auto inkNear = [&](Pt z, Pt u, double r) { // (cerneală de grindă la cel mult r de z, pe direcția tijei)
			for (double q = -r; q <= r; q += 0.5) { const int x = (int)std::lround(z.x + u.x * q), y = (int)std::lround(z.y + u.y * q); if (x >= 0 && y >= 0 && x < W && y < H && P.ink[(size_t)y * W + x] && !(P.pure[(size_t)y * W + x] && P.vr[(size_t)y * W + x] < 1.5 * P.cal.tl)) return true; }
			return false;
		};
		std::vector<uint8_t> open(nc + 1, 0);
		for (const Item& it : items) open[it.comp] = !hyp[it.comp] && (it.cls.empty() || it.cls == "cap-posibil" || it.cls == "ritm-posibil" || it.cls == "candidat-tijă" || restLook[it.comp]);
		for (const RestC& r : rc) if (restOf[r.comp] >= 0) open[r.comp] = 1;
		struct Try { size_t s; CandN n; int seg; std::vector<Beam> tie; }; // (o fâșie dă cel mult câte o citire pe fiecare sens)
		std::vector<Try> tries;
		const auto propose = [&](const Seg& g, const std::map<int, int>& own, int on, int as) {
			const Pt u = (g.b - g.a) * (1 / g.len);
			for (int dir : {1, -1}) {
				const Pt E = dir > 0 ? g.b : g.a, T = dir > 0 ? g.a : g.b, o = u * dir; // o: dinspre vârf spre rădăcină
				// pata: cerneala proprie din afara fâșiei, altfel cea mai apropiată componentă compactă
				std::map<int, Mom> near;
				for (int y = std::max(0, (int)(E.y - 3.5 * S)); y <= std::min(H - 1, (int)(E.y + 3.5 * S)); y++) for (int x = std::max(0, (int)(E.x - 2.5 * S)); x <= std::min(W - 1, (int)(E.x + 2.5 * S)); x++) {
					const int L = lab[(size_t)y * W + x];
					if (!L) continue;
					const Pt z{(double)x, (double)y}; const double al = dot(z - E, o), lt = std::fabs(dot(z - E, P.d0));
					if (al < -0.6 * S || al > (own.count(L) ? 2 : 3) * S || lt > 1.4 * S || (al <= 0 && std::fabs(dot(z - E - o * al, P.d0)) <= 0.5 * g.w + 0.5 * w)) continue;
					near[L].add(x, y);
				}
				for (const bool mine : {true, false}) { // (pata de pe tijă ori capul desprins de ea: două note posibile)
				int hc = 0; double bd = 1e18; Head hd;
				for (auto& kv : near) {
					const Comp& c = C[kv.first];
					if (mine != (own.count(kv.first) > 0)) continue;
					if (kv.second.n < 0.25 * S * w || (!mine && (c.e[1] - c.e[0] > 1.5 * S || c.e[3] - c.e[2] > 1.5 * S || kv.second.n < 0.8 * c.m.n))) continue;
					Mom m = kv.second; double q1, q2; Pt ax; m.pca(q1, q2, ax);
					const double e1 = 2 * std::sqrt(q1), d = norm(m.mean() - E);
					if (as >= 0 && !open[kv.first]) continue;
					if (dot(m.mean() - E, o) > 2 * S || e1 > S || e1 < 0.25 * S || dot(m.mean() - E, P.d0) * dir > 0.35 * S || d >= bd) continue; // (sus în dreapta, jos în stânga)
					bd = d; hc = kv.first; hd = Head(); hd.c = m.mean(); hd.a = e1; hd.b = 2 * std::sqrt(q2); hd.ang = std::atan2(ax.y, ax.x); hd.area = m.n; hd.dash = true;
				}
				if (!hc) continue;
				CandN n; n.hd = hd; n.st.s = g; n.st.dir = dir; n.st.tip = T; n.st.root = E; n.staff = locate(hd.c); n.st.as = as;
				int free = 0; for (const auto& kv : own) free += open[kv.first] ? kv.second : 0;
				for (const auto& kv : own) { n.comps.push_back(kv.first); n.left.push_back((free > 0.5 * on && open[kv.first] ? g.len / S * kv.second / free : 0) + (kv.first == hc && open[hc] ? 2.5 : 0)); }
				if (!own.count(hc)) { n.comps.push_back(hc); n.left.push_back(open[hc] ? 2.5 : 0); }
				for (const Comp& c : C) if (c.m.n >= 0.35 * w * w && c.e[1] - c.e[0] <= 0.55 * S && c.e[3] - c.e[2] <= 0.55 * S) { Mom m = c.m; const Pt z = m.mean() - hd.c; n.dot = n.dot || (dot(z, P.d0) > hd.a && dot(z, P.d0) <= 2 * S && std::fabs(dot(z, P.n0)) <= 0.6 * S); }
				n.none = (as >= 0 || free > 0.5 * on ? g.len / S : 0) + (open[hc] ? 2.5 : 0);
				const int id = (int)P.stems.size();
				bool tied = false;
				std::vector<Beam> tie;
				Pt B = T; // (scribul ridică pixul: vârful poate sta la cel mult S de grindă)
				for (double q = 0; q <= S; q += 1) { const Pt z = T - o * q; if (inkNear(z, P.d0, 0) && inkNear(z + P.d0 * (0.4 * S), u, 0.2 * S) + inkNear(z - P.d0 * (0.4 * S), u, 0.2 * S)) { B = z; break; } }
				for (int side : {1, -1}) { // legătura cu vârful vecinului cel mai apropiat
					int nb = -1; double nd = 8 * S;
					for (size_t t = 0; t < nS; t++) { const double d = dot(P.stems[t].tip - T, P.d0) * side; if (stemSt[t] == n.staff && P.stems[t].dir == dir && d > 0.5 * S && d < nd) { nd = d; nb = (int)t; } }
					if (nb < 0) continue;
					int in = 0, tot = 0;
					for (double q = 0.05; q <= 0.95; q += 0.02, tot++) in += inkNear(B + (P.stems[(size_t)nb].tip - B) * q, u, 0.4 * S);
					if (in < 0.95 * tot) continue;
					Beam b; b.t = tB; b.a = side > 0 ? B : P.stems[(size_t)nb].tip; b.b = side > 0 ? P.stems[(size_t)nb].tip : B; (side > 0 ? b.s1 : b.s2) = id;
					P.beams.push_back(b); tied = true;
					(side > 0 ? b.s1 : b.s2) = -1; (side > 0 ? b.s2 : b.s1) = nb; b.pts = {b.a, b.b}; tie.push_back(b);
				}
				n.tied = tied; tries.push_back({P.stems.size(), n, as < 0 ? (int)(&g - P.segs.data()) : -1, tie}); P.stems.push_back(n.st); fl.push_back(0); bmd.push_back(tied);
				}
			}
		};
		for (const Seg& g : P.segs) {
			if (g.len < 0.6 * S || std::fabs(g.ang - P.cal.stemAng) > 2 * P.cal.stemTol) continue; // (o tijă scurtă se înclină mai mult)
			std::map<int, int> own;
			int on = 0, all = 0;
			for (double t = 0; t <= g.len; t += 1, all++) { const Pt z = g.a + (g.b - g.a) * (t / g.len); const int x = (int)std::lround(z.x), y = (int)std::lround(z.y); if (x < 0 || y < 0 || x >= W || y >= H) continue; const size_t i = (size_t)y * W + x; if (P.ink[i] && !P.rendered[i]) { on++; if (lab[i]) own[lab[i]]++; } }
			if (on < 0.6 * all || own.empty()) continue;
			bool loop = false; // (cerneala care ține o buclă fără tijă: o cifră, un bemol)
			for (const auto& kv : own) for (int h : C[kv.first].touch[R_HEAD]) loop = loop || P.heads[(size_t)h].stem < 0;
			if (loop) continue;
			propose(g, own, on, -1);
		}
		// (tija citită, fără grindă: și ea poate fi altă notă, cu un cap desprins necitit la unul din capete)
		for (size_t s = 0; s < nS; s++) if (!bmd[s] && P.stems[s].heads.size() == 1) {
			Seg g = P.stems[s].s;
			g.a = P.stems[s].dir > 0 ? P.stems[s].tip : P.stems[s].root; g.b = P.stems[s].dir > 0 ? P.stems[s].root : P.stems[s].tip; g.len = norm(g.b - g.a);
			propose(g, {}, 0, (int)s);
		}
		std::vector<std::vector<int>> mine(P.stems.size()); // cerneala fiecărei tije: componentele lipite de ea, ori cele din care e făcută nota candidată
		for (int c = 1; c <= nc; c++) for (int t : C[(size_t)c].touch[R_STEM]) mine[(size_t)t].push_back(c);
		for (const Try& t : tries) mine[t.s] = t.n.comps;
		const Synth Y = score(P, lab, fr, fl, bmd, (int)nS, mine);
		P.stems.resize(nS); P.beams.resize(nB);
		P.turned.assign(nS, 0);
		for (size_t s = 0; s < nS; s++) if (!bmd[s]) {
			double now = 1e9, back = 1e9;
			for (const Fit& f : Y.stems[s]) { double& e = f.dir == P.stems[s].dir ? now : back; e = std::min(e, f.root + f.tip); }
			P.turned[s] = now - back;
		}
		// (nota intră doar dacă redesenarea ei explică mai multă cerneală decât inventează; din două fâșii pe aceeași pată, cea mai ieftină)
		P.offers.clear();
		P.rivals.clear();
		for (Try& t : tries) {
			t.n.r = Y.stems[t.s];
			// (nota din afara portativului cere câte o linie suplimentară până la ea: fiecare nescrisă e o trăsătură inventată)
			const double lack = ledgerLack(posOn(t.n.staff, t.n.hd.c), t.n.hd.c);
			for (Fit& f : t.n.r) f.root += lack;
			double e = 1e9;
			for (const Fit& f : t.n.r) if (f.dir == t.n.st.dir) e = std::min(e, f.root + (t.n.tied ? 0 : f.tip));
			t.n.st.seg = t.seg;
			if (t.seg < 0) { // (pe o tijă deja citită: cât costă mai puțin nota aceasta decât cea citită)
				double now = 1e9, other = 1e9;
				for (const Fit& f : Y.stems[(size_t)t.n.st.as]) if (f.dir == P.stems[(size_t)t.n.st.as].dir) now = std::min(now, f.root + f.tip);
				for (const Fit& f : t.n.r) if (f.dir == t.n.st.dir) other = std::min(other, f.root + f.tip);
				P.rivals.push_back({t.n.st, t.n.hd, other, now, {}});
			}
			else P.offers.push_back({t.n.st, t.n.hd, e, Y.none[t.s], t.tie, lack});
			t.n.r.erase(std::remove_if(t.n.r.begin(), t.n.r.end(), [&](const Fit& f) { return f.dir != t.n.st.dir || f.root + (t.n.tied ? 0 : f.tip) > t.n.none + 1; }), t.n.r.end());
			auto best = [](const CandN& n) { double c = 1e9; for (const Fit& f : n.r) c = std::min(c, f.root + (n.tied ? 0 : f.tip)); return c; };
			if (t.n.r.empty()) continue;
			bool put = true;
			for (CandN& o : notes) { // (aceeași notă: cea care explică mai multă cerneală; pe aceeași tijă, alt cap: citiri rivale)
				if (norm(o.hd.c - t.n.hd.c) > 0.5 * S) continue;
				put = false;
				if (best(t.n) - t.n.none < best(o) - o.none) o = t.n;
				break;
			}
			if (put) notes.push_back(t.n);
		}
		// perechile de tije între care poate sta o grindă: vecine pe portativ, de același sens (ori legate deja), fără bară între
		// ele; peste o tijă ori două, fiindcă fiecare dintre ele poate să nu fie o notă
		std::vector<std::pair<int, int>> pairs;
		std::vector<Stem> all = P.stems;
		{
			std::vector<int> ord, st = stemSt;
			for (const CandN& n : notes) { all.push_back(n.st); st.push_back(n.staff); }
			for (size_t t = 0; t < all.size(); t++) ord.push_back((int)t);
			std::vector<double> u(all.size());
			for (int t : ord) u[(size_t)t] = uOf(st[(size_t)t], all[(size_t)t].root);
			std::sort(ord.begin(), ord.end(), [&](int a, int b) { return st[(size_t)a] != st[(size_t)b] ? st[(size_t)a] < st[(size_t)b] : u[(size_t)a] != u[(size_t)b] ? u[(size_t)a] < u[(size_t)b] : a < b; });
			for (size_t i = 0; i < ord.size(); i++) for (size_t j = i + 1, seen = 0; j < ord.size() && seen < 3; j++) {
				const int a = ord[i], b = ord[j];
				if (st[(size_t)a] != st[(size_t)b] || u[(size_t)b] - u[(size_t)a] > 10) break;
				bool bar = false, tied = false;
				for (const auto& x : barsOn[(size_t)st[(size_t)a]]) bar = bar || (x.first > u[(size_t)a] && x.first < u[(size_t)b]);
				if (bar) break;
				for (const Beam& m : P.beams) tied = tied || (m.s1 == a && m.s2 == b) || (m.s1 == b && m.s2 == a);
				if (u[(size_t)b] - u[(size_t)a] < 0.5 || (all[(size_t)a].dir != all[(size_t)b].dir && !tied)) continue;
				if (b < (int)nS) seen++;
				pairs.push_back({a, b});
			}
		}
		const std::vector<Gap> gaps = beamsBetween(P, lab, fr, all, pairs);
		// punctul posibil: o pată mică (≤ 0.55 S pe ambele direcții, cel puțin cât o treime de pătrat de pix) în dreapta
		// capetelor tijei, citită direct pe cerneală (și peste rând, și lipită de altceva) — fără altă notă ori bară între ele
		std::vector<double> blob(P.stems.size(), 0);
		{
			Mask D((size_t)W * H, 0);
			for (size_t i = 0; i < D.size(); i++) D[i] = P.ink[i] && !P.pure[i] && P.vr[i] <= 0.6 * S && P.rendered[i] != R_STEM && P.rendered[i] != R_BEAM && P.rendered[i] != R_BAR;
			std::vector<int> dl;
			const int nd = label(D, W, H, true, dl);
			std::vector<Mom> dm((size_t)nd + 1);
			std::vector<std::array<int, 4>> db((size_t)nd + 1, {1 << 30, -1, 1 << 30, -1});
			for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) if (const int L = dl[(size_t)y * W + x]) { dm[(size_t)L].add(x, y); auto& b = db[(size_t)L]; b = {std::min(b[0], x), std::max(b[1], x), std::min(b[2], y), std::max(b[3], y)}; }
			std::vector<int> att((size_t)nd + 1, 0); // (lipită de altă cerneală decât un rând: bucata unui semn, nu un punct)
			for (int y = 1; y + 1 < H; y++) for (int x = 1; x + 1 < W; x++) {
				const size_t i = (size_t)y * W + x;
				if (!P.ink[i] || dl[i] || P.pure[i] || (P.hr[i] > 0.6 * S && P.vr[i] <= 2 * P.cal.tl)) continue;
				int q = 0;
				for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) q = std::max(q, dl[(size_t)(y + dy) * W + x + dx]);
				if (q) att[(size_t)q]++;
			}
			for (int L = 1; L <= nd; L++) {
				if (att[(size_t)L] > w || dm[(size_t)L].n < 0.35 * w * w || std::max(db[(size_t)L][1] - db[(size_t)L][0], db[(size_t)L][3] - db[(size_t)L][2]) > 0.55 * S) continue;
				const Pt z = dm[(size_t)L].mean();
				double zp; const int k = locate(z, nullptr, &zp);
				const double zu = uOf(k, z);
				int bs = -1; double bu = -1e18; bool near = false; // (la înălțimea unui cap citit; ori a unui cap de acord necitit)
				for (size_t h = 0; h < P.heads.size(); h++) {
					const Head& hd = P.heads[h];
					double hp; locate(hd.c, nullptr, &hp);
					const double hu = uOf(k, hd.c);
					if (headSt[h] == k && hd.stem >= 0 && hu < zu - 0.25 && hu > bu && std::fabs(hp - zp) <= 2) { bu = hu; bs = zu - hu <= 2 ? hd.stem : -1; near = std::fabs(hp - zp) <= 0.75; }
				}
				for (const auto& b : barsOn[k]) if (b.first > bu && b.first < zu) bs = -1;
				if (bs >= 0) { // (ori lângă corpul tijei, la cel mult 1½ S de ea: punctul unui cap de acord necitit)
					const Stem& t = P.stems[(size_t)bs]; const Pt v = (t.root - t.tip) * (1 / norm(t.root - t.tip)); const double al = dot(z - t.tip, v);
					near = near || (al > S && al < norm(t.root - t.tip) + 0.5 * S && dot(z - t.tip - v * al, P.d0) <= 1.5 * S);
				}
				if (bs >= 0) blob[(size_t)bs] = std::max(blob[(size_t)bs], near ? 1.0 : 0.5);
			}
		}
		// costurile citirilor fiecărei tije, pentru solverul pe măsură al Stratului 4: r = [sens, niveluri, cost], d = costul
		// fără punct / cu punct, x = costul tijei care nu e o notă (toată cerneala ei, tijă și cap, rămâne neexplicată). Citirea detecției are
		// mărturia ei: orice altă citire plătește ALT în plus. Unitatea: o trăsătură de pix de lungime S
		const double ALT = 0.5, DOT = 1.5;
		// umplerea capetelor unei tije, redesenată: citit plin, un inel cere cerneală în toată cavitatea lui; citit gol, un cap
		// plin lasă neexplicat miezul lui (cerneala mai adâncă decât o trăsătură) și cere restul conturului unui inel
		auto fill = [&](const Stem& st) {
			std::array<double, 2> f{0, 0};
			for (int h : st.heads) {
				const Head& hd = P.heads[(size_t)h];
				double core = 0, all = 0, hole = 0;
				for (int y = std::max(0, (int)(hd.c.y - S)); y <= std::min(H - 1, (int)(hd.c.y + S)); y++) for (int x = std::max(0, (int)(hd.c.x - S)); x <= std::min(W - 1, (int)(hd.c.x + S)); x++) {
					const size_t i = (size_t)y * W + x;
					if (hd.hollow) hole += !P.closed[i] && norm(Pt{(double)x, (double)y} - hd.c) <= hd.ring;
					else if (P.rendered[i] == R_HEAD && P.owner[i] == h && P.ink[i]) { all++; core += P.dc[i] > 0.75 * w; }
				}
				if (hd.hollow) { f[0] += hole / (S * w); continue; }
				f[1] += core / (S * w) + std::max(0.0, 2.4 - all / (S * w));
			}
			return f;
		};
		// golul de după fiecare tijă: până la următorul cap al portativului care nu e același moment
		std::vector<double> after(P.stems.size(), 1e9), gapsAll;
		for (size_t t = 0; t < P.stems.size(); t++) {
			if (stemSt[t] < 0) continue;
			double a = -1e9;
			for (int h : P.stems[t].heads) a = std::max(a, uOf(stemSt[t], P.heads[(size_t)h].c));
			for (size_t h = 0; h < P.heads.size(); h++) if (P.heads[h].stem >= 0 && P.heads[h].stem != (int)t && headSt[h] == stemSt[t]) if (const double g = uOf(stemSt[t], P.heads[h].c) - a; g > 0.7) after[t] = std::min(after[t], g);
			if (a > -1e8 && after[t] < 1e8) gapsAll.push_back(after[t]);
		}
		const double usual = gapsAll.empty() ? 0 : median(gapsAll);
		sy.raw("\"stems\":[");
		for (size_t t = 0; t < P.stems.size(); t++) {
			// r: tija singură, cu 0 … 3 steaguri; b: rădăcina ei când vârful e legat de o grindă (energia grinzii stă în „gaps”)
			const int k0 = bmd[t] ? 0 : flagFact[t] ? flagK[t] : 0;
			double foot = 1e9;
			sy.raw(t ? ",{" : "{").key("id").i((int)t).raw(",").key("r").raw("[");
			for (size_t q = 0; q < Y.stems[t].size(); q++) {
				const Fit& f = Y.stems[t][q];
				if (f.dir == P.stems[t].dir) foot = std::min(foot, f.root + f.tip); // (cerneala vârfului pe care niciun steag n-o explică rămâne neexplicată și sub grindă)
				sy.raw(q ? ",[" : "[").i(f.dir).raw(",").i(f.flags).raw(",").num(f.root + f.tip + (bmd[t] || f.dir != P.stems[t].dir || f.flags != k0 ? ALT : 0)).raw("]");
			}
			sy.raw("],").key("b").raw("[").num(foot + (bmd[t] ? 0 : ALT)).raw(",").i(beamCount[t]).raw(",").num(ALT);
			// nota mică: fără grindă, cu steag redesenat mai bine decât fără, lipită de nota pe care o împodobește — n-are timpul
			// ei pe portativ (golul de după ea e sub cel obișnuit al paginii). Citită ca ornament (durată 0), cerneala ei e
			// explicată la fel de bine; plătește cu cât golul e mai aproape de al unei note
			sy.raw("]");
			double orn = 1e9, own = 1e9, bareTip = 1e9;
			for (const Fit& f : Y.stems[t]) if (f.dir == P.stems[t].dir) (f.flags ? own : bareTip) = std::min(f.flags ? own : bareTip, f.root + f.tip);
			if (!bmd[t] && own < bareTip && after[t] < usual) orn = own + ALT * after[t] / usual;
			const bool hasDot = dots.count((int)t) > 0;
			sy.raw(",").key("d").raw("[").num(hasDot ? dotFact[t] ? DOT : 0.5 : 0).raw(",").num(hasDot || blob[t] >= 1 ? 0 : blob[t] > 0 ? 0.5 : 2 * DOT).raw("],").key("f").raw("[").num(fill(P.stems[t])[0]).raw(",").num(fill(P.stems[t])[1]).raw("],").key("x").num(std::min(orn, Y.none[t])).raw("}");
		}
		sy.raw("],").key("cand").raw("[");
		for (size_t q = 0; q < notes.size(); q++) {
			const CandN& n = notes[q];
			const auto tipOf = [](const CandN& c) { double t = 1e9; for (const Fit& f : c.r) t = std::min(t, f.tip); return t; };
			sy.raw(q ? ",{" : "{").key("id").i((long)(P.stems.size() + q)).raw(",").key("r").raw("[");
			for (size_t f = 0; f < n.r.size(); f++) sy.raw(f ? ",[" : "[").i(n.r[f].dir).raw(",").i(n.r[f].flags).raw(",").num(n.r[f].root + n.r[f].tip).raw("]");
			sy.raw("],").key("b").raw("[").num(std::min_element(n.r.begin(), n.r.end(), [](const Fit& x, const Fit& y) { return x.root + x.tip < y.root + y.tip; })->root + tipOf(n)).raw(",0,0],").key("d").raw("[").num(n.dot ? 0.5 : 0).raw(",").num(n.dot ? 0 : 2 * DOT).raw("],").key("x").num(n.none).raw(",").key("items").raw("[");
			bool f1 = true;
			for (size_t k = 0; k < n.comps.size(); k++) if (const int c = n.comps[k]; compId[c] >= 0) { sy.raw(f1 ? "[" : ",[").i(isStroke[c]).raw(",").i(compId[c]).raw(",").num(n.left[k]).raw("]"); f1 = false; }
			sy.raw("]}");
		}
		// citirile rivale: două note pe aceeași tijă, din care cel mult una e scrisă
		sy.raw("],").key("rivals").raw("[");
		{
			bool fv = true;
			const auto pair = [&](size_t a, size_t b) { sy.raw(fv ? "[" : ",[").i((long)a).raw(",").i((long)b).raw("]"); fv = false; };
			for (size_t q = 0; q < notes.size(); q++) {
				const Stem& a = notes[q].st;
				if (a.as >= 0) pair((size_t)a.as, P.stems.size() + q);
				for (size_t r = 0; r < q; r++) { const Stem& b = notes[r].st; if ((a.as >= 0 && a.as == b.as) || norm((a.tip + a.root) * 0.5 - (b.tip + b.root) * 0.5) <= 0.5 * S) pair(P.stems.size() + r, P.stems.size() + q); }
			}
		}
		sy.raw("],").key("gaps").raw("[");
		for (size_t q = 0; q < gaps.size(); q++) {
			sy.raw(q ? ",[" : "[").i(gaps[q].a).raw(",").i(gaps[q].b).raw(",[");
			for (int k = 0; k < 25; k++) { if (k) sy.raw(","); const double e = gaps[q].e[k / 5][k % 5]; sy.num(e > 1e8 ? -1 : e); }
			sy.raw("]]");
		}
		// cerneala rămasă: cât costă s-o citești ca semn de ritm necunoscut (notă ori pauză de orice durată)
		// (−1: o bandă groasă cât o grindă, lungă de cel puțin S, între vârfurile a două tije: grindă necitită — măsura ei nu se rezolvă)
		auto band = [&](const Item& it) {
			const Comp& c = C[it.comp];
			const double e1 = c.e[1] - c.e[0], e2 = c.e[3] - c.e[2];
			return it.cls.empty() && c.touch[R_STEM].size() >= 2 && c.touch[R_HEAD].empty() && c.touch[R_BEAM].empty() && it.nFree >= 2 && e2 >= S && e2 >= 2 * e1 && 2 * c.dc >= 0.6 * tB;
		};
		// (și o trăsătură înaltă cât o tijă, lipită de un cap plin al scribului rămas nelegat: o notă necitită)
		auto note = [&](const Item& it) {
			const Comp& c = C[it.comp];
			if (c.e[1] - c.e[0] < 2.5 * S || !(it.cls.empty() || it.cls == "candidat-tijă" || it.cls == "ritm-posibil")) return false;
			for (const CandN& n : notes) if (std::find(n.comps.begin(), n.comps.end(), it.comp) != n.comps.end()) return false; // (solverul o are deja drept candidată)
			if (c.m.n >= (c.e[1] - c.e[0]) * w + 1.5 * headArea) return true; // (cu cerneala a cel puțin unui cap pe lângă tijă: un acord întreg necitit)
			for (const Head& h : P.loose) if (h.c.x > c.x0 - S && h.c.x < c.x1 + S && h.c.y > c.y0 - S && h.c.y < c.y1 + S) return true;
			return false;
		};
		constexpr double SMALL = 2;
		sy.raw("],").key("ink").raw("[");
		bool fi = true;
		for (const Item& it : items) {
			if (hyp[it.comp] || !(it.cls.empty() || it.cls == "cap-posibil" || it.cls == "ritm-posibil" || it.cls == "candidat-tijă" || restLook[it.comp])) continue;
			sy.raw(fi ? "[" : ",[").i(it.stroke ? 1 : 0).raw(",").i(compId[it.comp]).raw(",").num(band(it) || note(it) || laddered(it.comp, C[it.comp], it.k) ? -1 : it.cls.empty() ? 1.5 : restLook[it.comp] ? 0.5 : std::max(C[it.comp].e[1] - C[it.comp].e[0], C[it.comp].e[3] - C[it.comp].e[2]) < S ? SMALL : 1).raw(",").num(uOf(locate(C[it.comp].m.mean()), C[it.comp].m.mean())).raw("]");
			fi = false;
		}
		// pauza: cerneala ei, câtă rămâne neexplicată dacă nu e o pauză
		sy.raw("],").key("rest").raw("[");
		fi = true;
		for (const Item& it : items) if (it.cls == "pauză") { sy.raw(fi ? "[" : ",[").i(it.stroke ? 1 : 0).raw(",").i(compId[it.comp]).raw(",").num(C[it.comp].m.n / (S * w)).raw("]"); fi = false; }
		sy.raw("]");
	}
	// granița compusă: bare vecine ale acelorași portative, la cel mult 1½ S, fără niciun obiect între ele (bara dublă)
	J cb;
	{
		std::vector<uint8_t> in(P.bars.size(), 0);
		bool f1 = true;
		int id = 0;
		for (size_t b = 0; b < P.bars.size(); b++) {
			if (in[b] || barSt[b].empty()) continue;
			std::vector<int> run;
			const auto& L = barsOn[(size_t)barSt[b][0]];
			size_t q = 0;
			while (q < L.size() && L[q].second != (int)b) q++;
			run.push_back((int)b);
			for (; q + 1 < L.size(); q++) {
				const size_t c = (size_t)L[q + 1].second;
				bool ok = !in[c] && barSt[c] == barSt[b];
				for (size_t z = 0; z < barSt[b].size() && ok; z++) {
					const int k = barSt[b][z];
					double u0 = -1e18, u1 = -1e18;
					for (const auto& v : barsOn[(size_t)k]) { if (v.second == L[q].second) u0 = v.first; if (v.second == (int)c) u1 = v.first; }
					ok = u1 > u0 && u1 - u0 <= 1.5;
					for (const auto& v : barsOn[(size_t)k]) ok = ok && !(v.first > u0 && v.first < u1);
					for (size_t h = 0; h < P.heads.size(); h++) if (headSt[h] == k) { const double u = uOf(k, P.heads[h].c); ok = ok && !(u > u0 && u < u1); }
					for (size_t t = 0; t < P.stems.size(); t++) if (stemSt[t] == k) { const double u = uOf(k, P.stems[t].root); ok = ok && !(u > u0 && u < u1); }
				}
				if (!ok) break;
				run.push_back((int)c);
			}
			if (run.size() < 2) continue;
			for (int c : run) in[(size_t)c] = 1;
			cb.raw(f1 ? "{" : ",{").key("id").i(id++).raw(",").key("system").i(0).raw(",").key("staves").ints(barSt[b]).raw(",").key("bars").ints(run).raw("}");
			f1 = false;
		}
	}
	// G
	{
		Mask busy(P.closed.size(), 0);
		std::vector<uint8_t> no(C.size(), 0);
		for (const Item& it : items) no[(size_t)it.comp] = it.cls == "punct" || it.cls == "steag" || it.cls == "legătură" || it.cls.rfind("pauză", 0) == 0 || restOf[it.comp] >= 0;
		for (const auto& f : flags) no[(size_t)f.second] = 1;
		for (size_t i = 0; i < busy.size(); i++) busy[i] = lab[i] > 0 && no[(size_t)lab[i]];
		Mask bow(N, 0);
		for (const Arc& q : arcs) for (int L : q.comps) for (int y = C[(size_t)L].y0; y <= C[(size_t)L].y1; y++) for (int x = C[(size_t)L].x0; x <= C[(size_t)L].x1; x++) if (lab[(size_t)y * W + x] == L) bow[(size_t)y * W + x] = busy[(size_t)y * W + x] = 1;
		readTones(P, busy, bow, headSt);
		// (două capete pe aceeași treaptă, de o parte și de alta a tijei, iar unul ține și alte capete lipite de el: acela e acordul tijei vecine)
		for (const Stem& t : P.stems) for (int a : t.heads) for (int b : t.heads) if (a < b && headSt[(size_t)a] == headSt[(size_t)b]) {
			const Pt d = P.heads[(size_t)a].c - P.heads[(size_t)b].c;
			if ((!P.tone[(size_t)a].also.empty() || !P.tone[(size_t)b].also.empty()) && std::fabs(dot(d, P.n0)) < 0.25 * S && std::fabs(dot(d, P.d0)) > 0.75 * S) P.tone[(size_t)a].near = P.tone[(size_t)b].near = true;
		}
		// (lipită de cap, cerneală neexplicată cât un cap: poate capul adevărat, când cel citit e linia suplimentară care taie tija)
		for (const Item& it : items) if ((it.cls.empty() || it.cls == "cap-posibil") && !hyp[(size_t)it.comp]) {
			const Comp& c = C[(size_t)it.comp];
			if (c.m.n >= 0.5 * headArea && c.dc >= 0.6 * P.cal.headR) for (int h : c.touch[R_HEAD]) P.tone[(size_t)h].near = true;
		}
	}
	// exemplarele scribului: pauzele, steagurile, punctele și cheile, cu locul ori nota lor (capetele și alterațiile: readTones)
	{
		std::vector<std::vector<int>> of(nc + 1);
		std::vector<uint8_t> want(nc + 1, 0);
		for (const RestC& r : rc) if (restOf[r.comp] >= 0 || r.solid) want[r.comp] = 1;
		for (const auto& f : flags) want[(size_t)f.second] = 1;
		for (const auto& kv : dots) for (const Dot& d : kv.second) want[(size_t)d.comp] = 1;
		for (size_t i = 0; i < N; i++) if (lab[i] && want[(size_t)lab[i]] && P.ink[i] && !(P.pure[i] && P.vr[i] < 1.5 * P.cal.tl)) of[(size_t)lab[i]].push_back((int)i);
		for (const RestC& r : rc) if (want[r.comp] && !of[r.comp].empty()) { want[r.comp] = 0; const char c = r.fact ? r.fact : r.solid ? 'w' : restShape(P, r.staff, of[r.comp], nullptr); P.found.push_back({markOf(P, of[r.comp], c ? c : 'r'), -1, -1, r.staff, r.u, 0}); }
		for (const auto& f : flags) P.found.push_back({markOf(P, of[(size_t)f.second], (char)('e' + std::max(1, std::min(3, flagK[(size_t)f.first])))), -1, f.first, -1, 0, 0});
		for (const auto& kv : dots) for (const Dot& d : kv.second) P.found.push_back({markOf(P, of[(size_t)d.comp], 'p'), -1, kv.first, -1, 0, 0});
		for (size_t k = 0; k < P.pre.size(); k++) if (const Preamble& p = P.pre[k]; !p.mark.empty()) P.found.push_back({markOf(P, p.mark, p.clef == "sol" ? 'G' : p.clef == "fa" ? 'F' : 'A'), -1, -1, (int)k, 0, 0}); else if (!p.doubt.empty()) P.found.push_back({markOf(P, p.doubt, '?'), -1, -1, (int)k, 0, 0});
	}
	J j;
	j.raw("{").key("strict").raw("true,").key("frame").raw("{").key("d0").raw("[").num(P.d0.x).raw(",").num(P.d0.y).raw("],").key("n0").raw("[").num(P.n0.x).raw(",").num(P.n0.y).raw("],").key("sign").i(1).raw("},");
	j.key("staves").raw("[");
	for (size_t k = 0; k < F.size(); k++) {
		if (k) j.raw(",");
		j.raw("{").key("id").i((long)k).raw(",").key("S").num(F[k].S * ik).raw(",").key("U0").num(F[k].U0 * ik + dot(org, P.d0)).raw(",").key("U1").num(F[k].U1 * ik + dot(org, P.d0)).raw(",").key("rows").raw("[");
		for (int li = 0; li < 5; li++) { if (li) j.raw(","); j.raw("{").key("a").num(F[k].a[li] * ik + dot(org, P.n0) - F[k].b[li] * dot(org, P.d0)).raw(",").key("b").num(F[k].b[li]).raw("}"); }
		j.raw("]");
		const Preamble& p = P.pre[k];
		if (!p.clef.empty()) j.raw(",").key("clef").raw(("\"" + p.clef + "\"").c_str());
		if (p.key != 99) j.raw(",").key("fifths").i(p.key);
		if (!p.turns.empty()) { j.raw(",").key("turns").raw("["); for (size_t q = 0; q < p.turns.size(); q++) j.raw(q ? "," : "").raw("{").key("u").num(p.turns[q].first).raw(",").key("clef").raw((p.turns[q].second.empty() ? "null}" : "\"" + p.turns[q].second + "\"}").c_str()); j.raw("]"); }
		if (!p.keys.empty()) { j.raw(",").key("keys").raw("["); for (size_t q = 0; q < p.keys.size(); q++) j.raw(q ? "," : "").raw("{").key("u").num(p.keys[q].first).raw(",").key("f").raw((p.keys[q].second == 99 ? "null}" : std::to_string(p.keys[q].second) + "}").c_str()); j.raw("]"); }
		std::vector<double> trios; // (cifrele care nu și-au găsit notele: ritmul de lângă ele nu e dovedit)
		for (double u : p.trios) if (std::none_of(tup.begin(), tup.end(), [&](const Tuplet& t) { return !t.stems.empty() && std::fabs(t.u / F[k].S - F[k].U0 / F[k].S - u) <= 0.7; })) trios.push_back(u);
		for (const Tuplet& t : tup) if (t.stems.empty() && t.p == 3 && t.staff == (int)k) trios.push_back((t.u - F[k].U0) / F[k].S);
		if (!trios.empty()) { j.raw(",").key("trios").raw("["); for (size_t q = 0; q < trios.size(); q++) j.raw(q ? "," : "").num(trios[q]); j.raw("]"); }
		if (!p.times.empty()) { j.raw(",").key("times").raw("["); for (size_t q = 0; q < p.times.size(); q++) j.raw(q ? "," : "").raw("{").key("u").num(p.times[q].first).raw(",").key("t").raw(("\"" + p.times[q].second + "\"}").c_str()); j.raw("]"); }
		j.raw("}");
	}
	j.raw("],").key("barlines").raw("[");
	for (size_t b = 0; b < P.bars.size(); b++) {
		if (b) j.raw(",");
		j.raw("{").key("id").i((long)b).raw(",").key("staves").ints(barSt[b]).raw(",").key("u").raw("{");
		for (size_t q = 0; q < barSt[b].size(); q++) { if (q) j.raw(","); j.raw("\"").i(barSt[b][q]).raw("\":").num(uOf(barSt[b][q], (P.bars[b].s.a + P.bars[b].s.b) * 0.5)); }
		j.raw("},");
		if (P.bars[b].thick) j.key("thick").raw("true,");
		if (barSign[b].left) j.key("dotsLeft").raw("true,");
		if (barSign[b].right) j.key("dotsRight").raw("true,");
		j.key("x1").num(P.out(P.bars[b].s.a).x).raw(",").key("y1").num(P.out(P.bars[b].s.a).y).raw(",").key("x2").num(P.out(P.bars[b].s.b).x).raw(",").key("y2").num(P.out(P.bars[b].s.b).y).raw("}");
	}
	j.raw("],").key("stems").raw("[");
	for (size_t s = 0; s < P.stems.size(); s++) {
		const Stem& st = P.stems[s];
		if (s) j.raw(",");
		j.raw("{").key("id").i((long)s).raw(",").key("staff").i(stemSt[s]).raw(",").key("u").num(uOf(stemSt[s], st.root)).raw(",").key("dir").raw(st.dir > 0 ? "\"sus\"" : "\"jos\"").raw(",");
		j.key("heads").ints(st.heads).raw(",").key("beams").ints(stemBeams[s]).raw(",").key("beamCount").i(beamCount[s] + (flagFact[s] ? flagK[s] : 0)).raw(",");
		if (dotFact[s]) j.key("dots").i(1).raw(",");
		{ const Ask q = askInk(P, (int)s); j.key("ask").raw("["); bool more = false; for (double v : {q.runs[0], q.thick[0], q.runs[1], q.thick[1], q.paper, q.light, q.dot, q.wide, q.tall, q.dx, q.dy}) { if (more) j.raw(","); more = true; j.num(v); } j.raw("],"); }
		j.key("alternatives").raw("[");
		if (flagK[s] && !flagFact[s]) j.raw("{").key("beamCount").i(beamCount[s] + flagK[s]).raw(",").key("source").raw("\"steag\"}");
		j.raw("],").key("x1").num(P.out(st.tip).x).raw(",").key("y1").num(P.out(st.tip).y).raw(",").key("x2").num(P.out(st.root).x).raw(",").key("y2").num(P.out(st.root).y).raw("}");
	}
	for (size_t q = 0; q < notes.size(); q++) { // (candidate: văzute doar de solverul pe măsură)
		const CandN& n = notes[q];
		if (q || !P.stems.empty()) j.raw(",");
		j.raw("{").key("id").i((long)(P.stems.size() + q)).raw(",").key("candidate").raw("true,").key("staff").i(n.staff).raw(",").key("u").num(uOf(n.staff, n.st.root)).raw(",").key("dir").raw(n.st.dir > 0 ? "\"sus\"," : "\"jos\",").key("heads").ints({(int)(P.heads.size() + q)}).raw(",").key("beams").raw("[],").key("beamCount").i(0).raw(",").key("alternatives").raw("[],");
		j.key("x1").num(P.out(n.st.tip).x).raw(",").key("y1").num(P.out(n.st.tip).y).raw(",").key("x2").num(P.out(n.st.root).x).raw(",").key("y2").num(P.out(n.st.root).y).raw("}");
	}
	j.raw("],").key("heads").raw("[");
	// (notele întregi ale unui acord gravat, cu secundele deplasate: lanțul capetelor stivuite ori lipite în lateral pe trepte vecine)
	std::vector<int> wholeOf(P.heads.size());
	for (size_t h = 0; h < wholeOf.size(); h++) wholeOf[h] = (int)h;
	for (bool more = true; more;) {
		more = false;
		for (size_t a = 0; a < P.heads.size(); a++) for (size_t b = 0; b < a; b++) {
			const Head &x = P.heads[a], &y = P.heads[b];
			if (x.face != 3 || y.face != 3 || headSt[a] != headSt[b] || wholeOf[a] == wholeOf[b]) continue;
			const double du = std::fabs(dot(x.c - y.c, P.d0)), dv = std::fabs(dot(x.c - y.c, P.n0)), wd = 2 * P.faces[2].hw;
			if (!(du <= 0.5 * S || (du <= wd + 0.3 * S && dv <= 0.75 * S))) continue;
			wholeOf[a] = wholeOf[b] = std::min(wholeOf[a], wholeOf[b]); more = true;
		}
	}
	for (size_t h = 0; h < P.heads.size(); h++) {
		const Head& hd = P.heads[h];
		if (h) j.raw(",");
		const double pos = posOn(headSt[h], P.tone[h].c); // (pe portativul acordului: capul de sus poate fi mai aproape de portativul vecin)
		j.raw("{").key("id").i((long)h).raw(",").key("staff").i(headSt[h]).raw(",").key("u").num(uOf(headSt[h], hd.c)).raw(",").key("hollow").raw(hd.hollow ? "true" : "false").raw(",");
		const Tone& tone = P.tone[h];
		int kind = tone.kind;
		for (const Sign& z : P.signs) if (z.head == (int)h && (kind == 0 || kind == 99)) kind = z.kind;
		if (kind) j.key("sign").raw(kind == 1 ? "\"diez\"," : kind == 2 ? "\"becar\"," : kind == -1 ? "\"bemol\"," : "\"necitit\",");
		if (tone.skip) j.key("skip").raw(tone.skip == 1 ? "\"dublu\"," : "\"semn\",");
		if (tone.near) j.key("near").raw("true,");
		if (tone.odd) j.key("odd").raw("true,");
		if (tone.near && tone.alt != 99) j.key("alt").num(tone.alt).raw(",");
		if (kind == 99 && tone.may[0] < 9) j.key("may").raw("[").num(tone.may[0]).raw(",").num(tone.may[1]).raw(",").num(tone.may[2]).raw("],");
		if (tone.odd && !tone.more.empty()) { j.key("more").raw("["); for (size_t q = 0; q < tone.more.size(); q++) j.raw(q ? "," : "").num(std::round(2 * tone.more[q]) / 2); j.raw("],"); }
		if (!tone.also.empty()) { j.key("also").raw("["); for (size_t q = 0; q < tone.also.size(); q++) j.raw(q ? "," : "").num(std::round(2 * posOn(headSt[h], tone.also[q])) / 2); j.raw("],"); }
		j.key("stems").raw("[");
		if (hd.stem >= 0) j.i(hd.stem);
		j.raw("],");
		if (hd.face == 3) { if (wholeOf[h] != (int)h) j.key("chord").i((long)wholeOf[h]).raw(","); j.key("sure").raw("true,"); }
		else if (hd.stem < 0) for (size_t g = 0; g < h; g++) if (P.heads[g].stem < 0 && P.heads[g].face != 3 && P.heads[g].hollow && hd.hollow && headSt[g] == headSt[h] && std::fabs(uOf(headSt[h], hd.c) - uOf(headSt[h], P.heads[g].c)) <= 0.5) { j.key("chord").i((long)g).raw(","); break; }
		if (hd.stem < 0 && hd.face != 3 && hd.hollow && (pos <= -0.75 || pos >= 4.75)) j.key("lack").num(1.5 * ledgerLack(pos, hd.c)).raw(","); // (în trăsături de lungime S)
		j.key("alternatives").raw("[],").key("x").num(P.out(hd.c).x).raw(",").key("y").num(P.out(hd.c).y).raw(",").key("pos").num(std::round(2 * pos) / 2).raw("}");
	}
	for (size_t q = 0; q < notes.size(); q++) {
		const CandN& n = notes[q]; double pos;
		locate(n.hd.c, nullptr, &pos);
		if (q || !P.heads.empty()) j.raw(",");
		j.raw("{").key("id").i((long)(P.heads.size() + q)).raw(",").key("candidate").raw("true,").key("staff").i(n.staff).raw(",").key("u").num(uOf(n.staff, n.hd.c)).raw(",").key("hollow").raw("false,").key("stems").ints({(int)(P.stems.size() + q)}).raw(",").key("alternatives").raw("[],").key("x").num(P.out(n.hd.c).x).raw(",").key("y").num(P.out(n.hd.c).y).raw(",").key("pos").num(std::round(2 * pos) / 2).raw("}");
	}
	j.raw("],").key("beamGroups").raw("[");
	std::map<int, std::vector<int>> groups;
	for (size_t s = 0; s < P.stems.size(); s++) if (!stemBeams[s].empty()) groups[find((int)s)].push_back((int)s);
	bool fg = true;
	for (const auto& g : groups) { if (g.second.size() < 2) continue; if (!fg) j.raw(","); fg = false; j.ints(g.second); }
	j.raw("],").key("arcs").raw("[");
	for (size_t q = 0; q < arcs.size(); q++) { const Arc& a = arcs[q]; const Frame& f = F[(size_t)a.staff]; j.raw(q ? ",{" : "{").key("staff").i(a.staff).raw(",").key("up").raw(a.up ? "true," : "false,").key("tie").raw(a.tie ? "true," : "false,").key("u0").num((a.u0 - f.U0) / f.S).raw(",").key("p0").num(a.p0).raw(",").key("u1").num((a.u1 - f.U0) / f.S).raw(",").key("p1").num(a.p1).raw("}"); }
	j.raw("],").key("voltas").raw("[");
	for (size_t q = 0; q < voltas.size(); q++) { const Volta& v = voltas[q]; const Frame& f = F[(size_t)v.staff]; j.raw(q ? ",{" : "{").key("staff").i(v.staff).raw(",").key("n").i(v.n).raw(",").key("shut").raw(v.shut ? "true," : "false,").key("u0").num((v.u0 - f.U0) / f.S).raw(",").key("u1").num((v.u1 - f.U0) / f.S).raw("}"); }
	j.raw("],").key("tuplets").raw("[");
	bool ft = true;
	for (const Tuplet& t : tup) if (!t.stems.empty()) {
		const Frame& f = F[(size_t)t.staff];
		j.raw(ft ? "{" : ",{").key("p").i(t.p).raw(",").key("q").i(t.q).raw(",").key("staff").i(t.staff).raw(",").key("u0").num((t.u0 - f.U0) / f.S).raw(",").key("u1").num((t.u1 - f.U0) / f.S).raw(",").key("stems").ints(t.stems).raw("}");
		ft = false;
	}
	j.raw("],").key("signals").raw("[").raw(sg.s.c_str()).raw("],").key("unexplained").raw("[").raw(un.s.c_str()).raw("],");
	j.key("residual").raw("[").raw(rz.s.c_str()).raw("],").key("disagree").raw("[],").key("groups").raw("[],").key("compound").raw("[").raw(cb.s.c_str()).raw("],").key("columns").raw("[],").key("synth").raw("{").raw(sy.s.c_str()).raw("}}");
	return j.s;
}

} // namespace e2
