/* engine2 · extragerea primară din grosime și continuitate.
   - fâșii drepte: pixelii subțiri (rulajul orizontal ≤ 2 w) a căror orientare urmează normala portativului; fâșiile
     coliniare se unesc peste goluri mai scurte de 2 w (o linie suplimentară, un legato), iar liniile portativului nici
     nu le întrerup, fiindcă doar rulajul lor subțire a ieșit din cerneală;
   - unghiul tijelor scribului = mediana fâșiilor lungi și curate; fâșiile care deviază drastic de la el se resping;
   - capete pline = maxime reale ale DT (≥ ¾ w), compacte (miezul lor nu se întinde ca o grindă);
   - capete goale = cavități închise cu aria proporțională cu S²;
   - tijă = fâșie cu cap la un capăt (capul de partea convenției: tija în sus la dreapta capului, în jos la stânga);
   - bară = fâșie fără cap, de la prima linie a unui portativ la ultima linie a lui (sau a unui portativ de dedesubt);
   - grindă = bandă de cerneală continuă între capetele libere a două tije vecine, cu grosimea ei măsurată. */
#include "core.hpp"
#include <map>
#include <cstdio>
#include <cstdlib>

namespace e2 {

void findSegments(Page& P) {
	const int W = P.W, H = P.H;
	const size_t N = (size_t)W * H;
	const double S = P.cal.S, w = P.cal.w;
	const double cosMax = std::cos(30 * PI / 180), cosComp = std::cos(35 * PI / 180);
	Mask V(N, 0);
	for (size_t i = 0; i < N; i++) {
		if (!P.inkNL[i] || P.hr[i] > 2 * w || P.coh[i] < 0.2f) continue;
		Pt d{std::cos((double)P.ori[i]), std::sin((double)P.ori[i])};
		if (std::fabs(dot(d, P.n0)) >= cosMax) V[i] = 1;
	}
	std::vector<int> lab;
	int n = label(V, W, H, true, lab);
	struct Comp { Mom m; Pt c, u, a, b; double tmin = 1e18, tmax = -1e18, len = 0; bool ok = false; };
	std::vector<Comp> cs(n + 1);
	for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { int L = lab[(size_t)y * W + x]; if (L) cs[L].m.add(x, y); }
	for (int L = 1; L <= n; L++) {
		Comp& c = cs[L];
		if (c.m.n < 2) continue;
		double l1, l2;
		c.m.pca(l1, l2, c.u);
		if (dot(c.u, P.n0) < 0) c.u = c.u * -1;
		if (dot(c.u, P.n0) < cosComp) continue;
		c.ok = true;
		c.c = c.m.mean();
	}
	for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
		int L = lab[(size_t)y * W + x];
		if (!L || !cs[L].ok) continue;
		double t = dot(Pt{(double)x, (double)y} - cs[L].c, cs[L].u);
		cs[L].tmin = std::min(cs[L].tmin, t);
		cs[L].tmax = std::max(cs[L].tmax, t);
	}
	std::vector<int> ids;
	for (int L = 1; L <= n; L++) if (cs[L].ok) {
		Comp& c = cs[L];
		c.a = c.c + c.u * c.tmin; c.b = c.c + c.u * c.tmax; c.len = c.tmax - c.tmin + 1;
		ids.push_back(L);
	}
	std::sort(ids.begin(), ids.end(), [&](int p, int q) { return cs[p].a.y < cs[q].a.y; });
	std::vector<double> ay;
	for (int L : ids) ay.push_back(cs[L].a.y);
	std::vector<int> par(n + 1);
	for (int L = 0; L <= n; L++) par[L] = L;
	auto find = [&](int a) { while (par[a] != a) { par[a] = par[par[a]]; a = par[a]; } return a; };
	const double gmax = 2 * w, sin10 = std::sin(10 * PI / 180);
	// trăsătura ruptă (copie ștearsă, pix care sare): între două bucăți ale ei rămân puncte rotunde, fără direcție proprie. Golul
	// se măsoară în hârtie, pe axa bucății mai lungi: cel mai lung rulaj fără cerneală subțire la o jumătate de pix de ea (un cap ori o grindă nu leagă două tije)
	// (semnătura rupturii: măcar un punct izolat din cerneala paginii, cât pixul, stă pe axă; cerneala curată nu lasă așa ceva)
	std::vector<int> spot;
	const int ns = label(P.ink, W, H, true, spot);
	std::vector<int> spotN((size_t)ns + 1, 0);
	for (size_t i = 0; i < N; i++) if (spot[i]) spotN[(size_t)spot[i]]++;
	bool faded = false;
	auto broken = [&](Pt a, Pt b) {
		bool dot1 = false;
		const double n = norm(b - a);
		if (n > 1.5 * S) return false;
		const Pt u = (b - a) * (1 / n), v{-u.y, u.x};
		double run = 0;
		for (double t = 0; t <= n; t += 0.5) {
			bool on = false;
			for (double o = -0.5 * w; o <= 0.5 * w && !on; o += 0.5) { const Pt q = a + u * t + v * o; const int x = (int)std::lround(q.x), y = (int)std::lround(q.y); const size_t i = (size_t)y * W + x; on = x >= 0 && y >= 0 && x < W && y < H && (P.pure[i] || (P.inkNL[i] && P.hr[i] <= 2 * w)); if (on && spotN[(size_t)spot[i]] <= 4 * w * w) dot1 = true; }
			run = on ? 0 : run + 0.5;
			if (run > gmax) return false;
		}
		return dot1 || faded;
	};
	// pagina ștearsă (copie după copie): rupturile cu punct izolat se repetă (pe o pagină curată apar cel mult întâmplător). Pe ea și
	// golul fără punct e o ruptură
	auto join = [&] {
	size_t dotted = 0;
	for (int A : ids) {
		const Comp& ca = cs[A];
		size_t k = std::lower_bound(ay.begin(), ay.end(), ca.b.y - w) - ay.begin();
		for (; k < ids.size() && ay[k] <= ca.b.y + 1.5 * S + w; k++) {
			int B = ids[k];
			if (B == A) continue;
			const Comp& cb = cs[B];
			const Comp& L = ca.len >= cb.len ? ca : cb;
			auto lat = [&](Pt p) { return std::fabs(cross(L.u, p - L.c)); };
			if (lat(ca.b) > w || lat(cb.a) > w) continue;
			double g = dot(cb.a - ca.b, L.u);
			if (g < -w || dot(cb.c - ca.c, L.u) <= 0 || (g > gmax && !broken(ca.b, cb.a))) continue;
			if (ca.len >= 0.5 * S && cb.len >= 0.5 * S && std::fabs(cross(ca.u, cb.u)) > sin10) continue;
			if (g > gmax) dotted++;
			int ra = find(A), rb = find(B);
			if (ra != rb) par[std::max(ra, rb)] = std::min(ra, rb);
		}
	}
	return dotted;
	};
	if (join() >= 8) { faded = true; join(); }
	std::vector<Mom> gm(n + 1);
	std::vector<std::vector<int>> mem(n + 1);
	for (int L : ids) { int r = find(L); gm[r].add(cs[L].m); mem[r].push_back(L); }
	for (int r = 1; r <= n; r++) {
		if (mem[r].empty()) continue;
		double l1, l2; Pt u;
		gm[r].pca(l1, l2, u);
		if (dot(u, P.n0) < 0) u = u * -1;
		Pt c = gm[r].mean();
		double tmin = 1e18, tmax = -1e18;
		for (int L : mem[r]) { tmin = std::min(tmin, dot(cs[L].a - c, u)); tmax = std::max(tmax, dot(cs[L].b - c, u)); }
		Seg s;
		s.a = c + u * tmin; s.b = c + u * tmax; s.len = tmax - tmin + 1;
		if (s.len < 0.75 * S) continue;
		s.ang = std::atan2(dot(u, P.d0), dot(u, P.n0));
		s.rms = std::sqrt(l2);
		s.w = gm[r].n / s.len;
		P.segs.push_back(s);
	}
}

// grila spațială a capetelor (celule de S), pentru vecinătăți
struct Grid {
	double cell; int nx, ny; std::vector<std::vector<int>> c;
	Grid(double cs, int W, int H) : cell(cs), nx((int)(W / cs) + 1), ny((int)(H / cs) + 1), c((size_t)nx * ny) {}
	void add(Pt p, int id) { c[(size_t)clampY(p.y) * nx + clampX(p.x)].push_back(id); }
	int clampX(double x) const { return std::min(nx - 1, std::max(0, (int)(x / cell))); }
	int clampY(double y) const { return std::min(ny - 1, std::max(0, (int)(y / cell))); }
	template <class F> void near(Pt p, double r, F f) const {
		for (int gy = clampY(p.y - r); gy <= clampY(p.y + r); gy++) for (int gx = clampX(p.x - r); gx <= clampX(p.x + r); gx++)
			for (int id : c[(size_t)gy * nx + gx]) f(id);
	}
};

// portativul unui punct: cel cu mijlocul cel mai apropiat (−1: pagina n-are portative)
static int staffOf(const Page& P, Pt c) {
	int best = -1; double bd = 1e18;
	for (size_t k = 0; k < P.staves.size(); k++) { const Staff& f = P.staves[k]; const double d = std::fabs(c.y - 0.5 * (f.yAt(0, c.x) + f.yAt(4, c.x))); if (d < bd) { bd = d; best = (int)k; } }
	return best;
}

static bool beamInk(const Page& P, size_t i) { return P.closed[i] || (P.pure[i] && P.vr[i] >= 1.5 * P.cal.tl); }

static void filledHeads(Page& P, std::vector<Head>& out) {
	const int W = P.W, H = P.H;
	const double S = P.cal.S, w = P.cal.w, tau = 0.75 * w;
	struct C { float v; int x, y; };
	std::vector<C> cand;
	for (int y = 1; y + 1 < H; y++) for (int x = 1; x + 1 < W; x++) {
		size_t i = (size_t)y * W + x;
		float v = P.dc[i];
		if (v < tau) continue;
		bool mx = true;
		for (int dy = -1; dy <= 1 && mx; dy++) for (int dx = -1; dx <= 1; dx++) if (P.dc[i + (long)dy * W + dx] > v) { mx = false; break; }
		if (mx) cand.push_back({v, x, y});
	}
	std::sort(cand.begin(), cand.end(), [](const C& a, const C& b) { return a.v > b.v || (a.v == b.v && (a.y < b.y || (a.y == b.y && a.x < b.x))); });
	Grid seen(S, W, H);
	std::vector<Pt> seenPts;
	const double nms = 0.45 * S;
	const int R = (int)std::ceil(1.2 * S), side = 2 * R + 1;
	std::vector<int> vis((size_t)side * side, 0), q;
	std::vector<uint8_t> paint((size_t)side * side);
	int stamp = 0;
	for (const C& k : cand) {
		Pt p{(double)k.x, (double)k.y};
		bool sup = false;
		seen.near(p, nms, [&](int id) { if (norm(seenPts[id] - p) < nms) sup = true; });
		if (sup) continue;
		seen.add(p, (int)seenPts.size());
		seenPts.push_back(p);
		// miezul: pixelii legați de vârf cu DT ≥ ½ vârf. O grindă îl întinde de o parte și de alta a vârfului mult peste un
		// cap (direcțiile depărtărilor ≥ 0.8 S se opun); un cap lipit de o tijă, de un alt cap al acordului sau de o linie
		// suplimentară îl întinde doar într-o parte: capul rămâne, slab (îl leagă doar o tijă care n-are cap tare)
		stamp++;
		q.clear();
		q.push_back(R * side + R);
		vis[R * side + R] = stamp;
		// (acordul: capetele stivuite se întind de-a lungul tijei, nu al portativului — direcția aceea nu e a unei grinzi)
		bool elong = false, two = false, along = false;
		int bins = 0;
		const float thr = 0.5f * k.v;
		const double maxd2 = 0.8 * S * 0.8 * S;
		auto far = [&](int dx, int dy) {
			int b = (int)std::floor((std::atan2((double)dy, (double)dx) + PI) / (2 * PI) * 16) & 15;
			elong = true;
			if (std::fabs(dot(Pt{(double)dx, (double)dy}, P.d0)) <= 0.85 * S) return;
			along = true;
			for (int o = 6; o <= 10; o++) if (bins & (1 << ((b + o) & 15))) two = true;
			bins |= 1 << b;
		};
		for (size_t h = 0; h < q.size() && !two; h++) {
			int lx = q[h] % side, ly = q[h] / side;
			for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
				int nx = lx + dx, ny = ly + dy;
				if (nx < 0 || ny < 0 || nx >= side || ny >= side) { far(nx - R, ny - R); continue; }
				int gx = k.x + nx - R, gy = k.y + ny - R;
				if (gx < 0 || gy < 0 || gx >= W || gy >= H) continue;
				int li = ny * side + nx;
				if (vis[li] == stamp || P.dc[(size_t)gy * W + gx] < thr) continue;
				vis[li] = stamp;
				if ((double)(nx - R) * (nx - R) + (double)(ny - R) * (ny - R) > maxd2) far(nx - R, ny - R);
				q.push_back(li);
			}
		}
		if (two) continue;
		// (capul din acord: doar felia lui, o jumătate de spațiu de o parte și de alta a vârfului; restul sunt vecinii)
		const bool pile = elong && !along;
		auto slice = [&](int li, double lim) { return std::fabs(dot(Pt{(double)(li % side - R), (double)(li / side - R)}, P.n0)) <= lim; };
		if (pile) { std::vector<int> keep; for (int li : q) if (slice(li, 0.3 * S)) keep.push_back(li); q.swap(keep); }
		// forma: reuniunea discurilor înscrise ale miezului → elipsa momentelor ei
		std::fill(paint.begin(), paint.end(), 0);
		for (int li : q) {
			int lx = li % side, ly = li / side;
			float r = P.dc[(size_t)(k.y + ly - R) * W + k.x + lx - R];
			int ri = (int)std::ceil(r);
			for (int dy = -ri; dy <= ri; dy++) for (int dx = -ri; dx <= ri; dx++) {
				int px = lx + dx, py = ly + dy;
				if (px < 0 || py < 0 || px >= side || py >= side || dx * dx + dy * dy > r * r) continue;
				if (!pile || slice(py * side + px, 0.5 * S)) paint[(size_t)py * side + px] = 1;
			}
		}
		Mom m;
		for (int py = 0; py < side; py++) for (int px = 0; px < side; px++) if (paint[(size_t)py * side + px]) m.add(k.x + px - R, k.y + py - R);
		double l1, l2; Pt u;
		m.pca(l1, l2, u);
		Head hd;
		hd.c = p; hd.peak = k.v; hd.a = 2 * std::sqrt(l1); hd.b = 2 * std::sqrt(l2); hd.ang = std::atan2(u.y, u.x); hd.area = m.n; hd.weak = elong; hd.stack = pile;
		out.push_back(hd);
	}
}

// capul tras dintr-o mișcare cu un vârf lat: o pană înclinată, mai lungă decât un cap rotund, cu mai multe vârfuri de grosime — luate
// pe rând par bucăți de grindă. Pata se judecă întreagă: miezul mai gros decât pixul, scurt, iar mărimea și înclinarea lui sunt
// ale paginii (pata care se repetă cel mai des). Doar pagina care scrie așa majoritatea capetelor le citește; întoarce câte sunt
static size_t wedgeHeads(const Page& P, std::vector<Head>& full) {
	const int W = P.W, H = P.H;
	const double S = P.cal.S, w = P.cal.w;
	Mask core((size_t)W * H, 0);
	for (size_t i = 0; i < core.size(); i++) core[i] = P.dc[i] > 0.6 * w;
	std::vector<int> lab;
	const int n = label(core, W, H, true, lab);
	std::vector<Mom> m((size_t)n + 1); std::vector<float> top((size_t)n + 1, 0);
	for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) if (const int L = lab[(size_t)y * W + x]) { m[(size_t)L].add(x, y); top[(size_t)L] = std::max(top[(size_t)L], P.dc[(size_t)y * W + x]); }
	struct B { int L; Head h; double tilt; };
	std::vector<B> bs;
	for (int L = 1; L <= n; L++) {
		if (m[(size_t)L].n < 0.05 * S * S) continue;
		double l1, l2; Pt u;
		m[(size_t)L].pca(l1, l2, u);
		if (dot(u, P.d0) < 0) u = u * -1;
		Head h; h.c = m[(size_t)L].mean(); h.peak = top[(size_t)L]; h.a = 2 * std::sqrt(l1); h.b = 2 * std::sqrt(l2); h.ang = std::atan2(u.y, u.x); h.area = m[(size_t)L].n;
		const int k = staffOf(P, h.c);
		if (k < 0 || h.a < 0.3 * S || h.a > 1.1 * S || h.a < 1.6 * h.b) continue;
		const Staff& st = P.staves[(size_t)k];
		if (h.c.x < st.x0 || h.c.x > st.x1 || h.c.y < st.yAt(0, h.c.x) - 3 * S || h.c.y > st.yAt(4, h.c.x) + 3 * S) continue;
		bs.push_back({L, h, std::atan2(cross(P.d0, u), dot(P.d0, u))});
	}
	if (bs.size() < 20) return 0;
	std::vector<double> as, ts;
	for (const B& b : bs) { as.push_back(b.h.a); ts.push_back(b.tilt); }
	const double a0 = median(as), t0 = median(ts);
	bs.erase(std::remove_if(bs.begin(), bs.end(), [&](const B& b) { return b.h.a < 0.6 * a0 || b.h.a > 1.5 * a0 || std::fabs(b.tilt - t0) > 25 * PI / 180; }), bs.end());
	std::vector<uint8_t> own((size_t)n + 1, 0);
	for (const B& b : bs) own[(size_t)b.L] = 1;
	auto of = [&](const Head& h) { return lab[(size_t)std::lround(h.c.y) * W + (size_t)std::lround(h.c.x)]; };
	size_t split = 0; std::vector<int> cnt((size_t)n + 1, 0);
	for (const Head& h : full) if (h.weak) cnt[(size_t)of(h)]++;
	for (const B& b : bs) split += cnt[(size_t)b.L] >= 2;
	if (split < 20 || 2 * split < bs.size()) return 0;
	full.erase(std::remove_if(full.begin(), full.end(), [&](const Head& h) { return own[(size_t)of(h)] != 0; }), full.end());
	for (const B& b : bs) full.push_back(b.h);
	return bs.size();
}

// tija ștearsă a capului tras cu vârf lat: pana e dovada sigură, iar tija se caută din marginea ei — dreapta în sus, stânga în jos —
// pe unghiul tijelor paginii. Cerneala subțire de pe axă (liniile portativului nu numără nici pentru, nici contra) o ține cât timp
// golul de hârtie rămâne sub jumătate de spațiu; e tijă dacă are cel puțin un spațiu dincolo de cap și cerneală pe jumătate din el
static void wedgeStems(Page& P, const std::vector<Head>& wedges, double phi, double tol) {
	const int W = P.W, H = P.H;
	const double S = P.cal.S, w = P.cal.w;
	const Pt u = P.n0 * std::cos(phi) + P.d0 * std::sin(phi), v{-u.y, u.x};
	struct F { Pt a, b; double len, cover; };
	auto run = [&](Pt from, double dir) {
		F r{from, from, 0, 0};
		int ink = 0, all = 0, inkEnd = 0, allEnd = 0; double gap = 0, end = 0;
		for (double t = 0; gap <= 0.5 * S && t <= 8 * S; t += 0.5) {
			const Pt c = from + u * (dir * t);
			bool on = false, line = false, in = false;
			for (double o = -0.6 * w; o <= 0.6 * w; o += 0.5) {
				const int x = (int)std::lround(c.x + v.x * o), y = (int)std::lround(c.y + v.y * o);
				if (x < 0 || y < 0 || x >= W || y >= H) continue;
				in = true;
				const size_t i = (size_t)y * W + x;
				if (P.pure[i]) line = true; else if (P.ink[i]) on = true;
			}
			if (!in) break;
			if (on) { ink++; all++; gap = 0; end = t; inkEnd = ink; allEnd = all; }
			else if (!line) { all++; gap += 0.5; }
		}
		r.len = end; r.cover = allEnd ? (double)inkEnd / allEnd : 0;
		const Pt e = from + u * (dir * end);
		if (dir > 0) r.b = e; else r.a = e;
		return r;
	};
	for (const Head& h : wedges) {
		const Pt ax{std::cos(h.ang), std::sin(h.ang)}, right = dot(ax, P.d0) > 0 ? ax : ax * -1;
		F best; best.len = 0; double score = 0;
		for (int dir : {-1, +1}) for (double off = 0.8 * h.a; off <= h.a + 0.5 * S; off += 0.5) {
			const F r = run(h.c + right * (dir < 0 ? off : -off), dir);
			const double q = r.len * r.cover;
			if (r.len >= 1.3 * S && r.cover >= 0.5 && q > score) { score = q; best = r; }
		}
		if (score <= 0) continue;
		// (fâșia găsită deja acolo rămâne ea, dacă nu e doar o bucată din tijă)
		bool have = false;
		for (Seg& g : P.segs) {
			if (std::fabs(g.ang - phi) > tol) continue;
			const double t0 = dot(g.a - best.a, u), t1 = dot(g.b - best.a, u), lap = std::min(t1, best.len) - std::max(t0, 0.0);
			if (lap <= 0 || std::fabs(dot((g.a + g.b) * 0.5 - best.a, v)) > 0.3 * S) continue;
			if (g.len >= 0.7 * best.len) have = true; else g.len = 0;
		}
		if (have) continue;
		Seg g; g.a = best.a; g.b = best.b; g.len = best.len; g.ang = phi; g.rms = 0; g.w = w;
		P.segs.erase(std::remove_if(P.segs.begin(), P.segs.end(), [](const Seg& q) { return q.len <= 0; }), P.segs.end());
		P.segs.push_back(g);
	}
}

// (rows: cu rândurile puse la loc — capul lipit sub ori peste un rând îl are drept tavan ori podea, iar odată cu rândul se
// taie și buza lui subțire)
static void hollowHeads(const Page& P, const Mask& on, int rows, std::vector<Head>& out) { // (rows 2: cerneala originală întreagă, doar pe pagina gravată — golul notei întregi are chiar rândurile drept tavan și podea)
	const int W = P.W, H = P.H;
	const size_t N = (size_t)W * H;
	const double S = P.cal.S;
	// (linia suplimentară care trece prin capul gol nu-i taie cavitatea: o trăsătură subțire, mai lungă decât capul)
	Mask bg(N);
	for (size_t i = 0; i < N; i++) bg[i] = !on[i] || (!rows && P.hr[i] >= 1.6 * S && P.vr[i] < 1.5 * P.cal.tl);
	std::vector<int> lab;
	int n = label(bg, W, H, false, lab);
	std::vector<Mom> m(n + 1);
	std::vector<int> x0(n + 1, W), x1(n + 1, -1), y0(n + 1, H), y1(n + 1, -1);
	std::vector<uint8_t> edge(n + 1, 0);
	for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
		int L = lab[(size_t)y * W + x];
		if (!L) continue;
		if (x == 0 || y == 0 || x == W - 1 || y == H - 1) edge[L] = 1;
		if (edge[L] || m[L].n > S * S) continue;
		m[L].add(x, y);
		x0[L] = std::min(x0[L], x); x1[L] = std::max(x1[L], x); y0[L] = std::min(y0[L], y); y1[L] = std::max(y1[L], y);
	}
	for (int L = 1; L <= n; L++) {
		double A = m[L].n;
		if (edge[L] || A < 0.05 * S * S || A > 0.9 * S * S) continue;
		double bw = x1[L] - x0[L] + 1, bh = y1[L] - y0[L] + 1;
		if (bw > 1.4 * S || bh > 1.1 * S) continue;
		double l1, l2; Pt u;
		m[L].pca(l1, l2, u);
		if (A < 0.8 * 4 * PI * std::sqrt(l1 * l2)) continue; // (cavitatea unui cap își umple elipsa, oricât de înclinată)
		Head hd;
		hd.hollow = true; hd.c = m[L].mean(); hd.a = 2 * std::sqrt(l1); hd.b = 2 * std::sqrt(l2); hd.ang = std::atan2(u.y, u.x); hd.area = A;
		if (hd.a > 0.8 * S) continue;
		// grosimea inelului: pe 16 direcții, cerneala de dincolo de cavitate, până la ½ S
		std::vector<double> rs;
		for (int k = 0; k < 16; k++) {
			double t = 2 * PI * k / 16, cx = std::cos(t), cy = std::sin(t);
			int ink = 0; bool out1 = false;
			for (double r = 0; r < 1.2 * S; r += 0.5) {
				int px = (int)std::lround(hd.c.x + cx * r), py = (int)std::lround(hd.c.y + cy * r);
				if (px < 0 || py < 0 || px >= W || py >= H) break;
				bool c = on[(size_t)py * W + px];
				if (!out1) { if (c) out1 = true; else continue; }
				if (!c || ink >= S) break;
				ink++;
			}
			rs.push_back(ink * 0.5);
		}
		hd.ring = median(rs);
		// (cu rândurile puse la loc: doar cavitatea căreia un rând îi e tavan ori podea — cea închisă și fără el s-a găsit deja)
		if (rows && std::any_of(out.begin(), out.end(), [&](const Head& o) { return norm(o.c - hd.c) < 0.6 * S; })) continue;
		// golul dintre două grinzi (închis de tije) nu e un cap: de ambele părți ale cavității (pe normala portativului),
		// cerneala care o mărginește se continuă de-a lungul portativului cu cel puțin S dincolo de cavitate (o bandă
		// lungă); inelul unui cap se închide în jurul lui
		const double half = 0.5 * std::fabs(dot(Pt{bw, 0}, P.d0)) + 0.5 * std::fabs(dot(Pt{0, bh}, P.d0));
		int longSides = 0;
		for (int sg = -1; sg <= 1; sg += 2) {
			Pt q = hd.c;
			int k = 0;
			auto inkAt = [&](Pt r) { int px = (int)std::lround(r.x), py = (int)std::lround(r.y); return px >= 0 && py >= 0 && px < W && py < H && on[(size_t)py * W + px]; };
			auto row = [&](Pt r) { const size_t i = (size_t)std::lround(r.y) * W + (size_t)std::lround(r.x); return P.pure[i] && P.vr[i] < 1.5 * P.cal.tl; };
			while (k < 2 * S && !inkAt(q)) { q = q + P.n0 * (0.5 * sg); k++; }
			if (!inkAt(q)) continue;
			Pt a = q;
			while (inkAt(q + P.n0 * (0.5 * sg))) q = q + P.n0 * (0.5 * sg);
			q = (a + q) * 0.5;
			double best = 0;
			for (int dir = -1; dir <= 1; dir += 2) {
				Pt r = q;
				double t = 0;
				for (; t < half + 2 * S; t += 1) {
					Pt nx = r + P.d0 * (double)dir;
					bool f = false;
					for (int o = 0; o <= 2 && !f; o++) for (int sgn = -1; sgn <= 1 && !f; sgn += 2) { Pt c2 = nx + P.n0 * (double)(o * sgn); if (inkAt(c2) && !(rows && row(c2))) { r = c2; f = true; } } // (rândul portativului e lung prin firea lui)
					if (!f) break;
				}
				best = std::max(best, t);
			}
			if (best >= half + S) longSides++;
		}
		if (rows < 2 && longSides >= (rows ? 1 : 2)) continue; // (între un rând și o grindă: e destul să fie lungă grinda)
		out.push_back(hd);
	}
}

// grinzile secundare și cârligele: în coridorul dintre două tije legate de o grindă, spre rădăcini, după banda celei mai
// interioare grinzi și un fir de hârtie, o a doua bandă de cerneală (cel mult cât o grindă de groasă) care merge alături de
// ea, la ≤ 1.2 S, cel puțin ½ S, și pleacă dintr-o tijă (cârlig) sau le leagă pe amândouă (grindă). Capetele tijelor nu
// sunt cerneala ei. Se repetă din banda găsită (grinzi terțiare).
// cerneala unei grinzi: cea închisă, plus cerneala de pe o linie a portativului acolo unde rulajul ei e mai gros decât
// linia (≥ 1½ din grosimea liniei paginii) — grinda trasă peste linie nu se mai taie odată cu linia pură

// grinzile dintre două tije: benzile de cerneală care merg neîntrerupt de la vârful uneia la vârful celeilalte
std::vector<Beam> beamsBetween(const Page& P, int ia, int ib) {
	const double S = P.cal.S, w = P.cal.w;
	const Stem &A = P.stems[(size_t)ia], &B = P.stems[(size_t)ib];
	std::vector<Beam> out;
	auto inkAt = [&](Pt p) { int x = (int)std::lround(p.x), y = (int)std::lround(p.y); return x >= 0 && y >= 0 && x < P.W && y < P.H && beamInk(P, (size_t)y * P.W + x); };
	const double margin = 1.5 * w, thick = 0.8 * S;
	const int d0 = (int)std::floor(-1.8 * S), gapMax = (int)std::ceil(w);
	const int d1 = (int)std::ceil(1.6 * S), D = d1 - d0 + 1;
	std::vector<uint8_t> gl;
	using Run = std::pair<int, int>;
	Pt va = (A.tip - A.root) * (1 / norm(A.tip - A.root)), vb = (B.tip - B.root) * (1 / norm(B.tip - B.root));
	double L = norm(B.tip - A.tip);
	int T = (int)std::floor(L - 2 * margin) + 1;
	if (T < 2) return out;
	auto at = [&](int ti, double di) {
		double s = (margin + ti) / L;
		return A.tip + (B.tip - A.tip) * s + (va * (1 - s) + vb * s) * (d0 + di);
	};
	gl.assign((size_t)T * D, 0);
	for (int ti = 0; ti < T; ti++) for (int di = 0; di < D; di++) gl[(size_t)ti * D + di] = inkAt(at(ti, di));
	auto colRuns = [&](int ti) {
		std::vector<Run> r;
		for (int di = 0; di < D; di++) if (gl[(size_t)ti * D + di] && (di == 0 || !gl[(size_t)ti * D + di - 1])) { int e = di; while (e + 1 < D && gl[(size_t)ti * D + e + 1]) e++; r.push_back({di, e}); }
		return r;
	};
	// (tija oprită la grinda dinăuntru: cerneala ei merge neîntreruptă mai departe, prin a doua grindă)
	const auto reach = [&](const Stem& s, Pt v) { double q = 0; while (q < 1.6 * S && inkAt(s.tip + v * (q + 1))) q++; return std::max(0.8 * S, q); };
	const double ra = reach(A, va), rb = reach(B, vb);
	struct Lev { double c0, c1, mean, th; std::vector<Pt> pts; };
	std::vector<Lev> levs;
	const int step = std::max(1, (int)std::lround(S / 4));
	std::vector<std::pair<int, Run>> seeds;
	for (Run r0 : colRuns(0)) {
		if (r0.second - r0.first + 1 <= thick) seeds.push_back({0, r0});
	}
	// (grinda scrisă repede nu atinge tija: poate începe și se poate opri la cel mult ½ S de ea)
	const int lead = std::min(T / 4, (int)std::lround(0.5 * S));
	for (int ti = 1; ti <= lead; ti++) {
		const std::vector<Run> pr = colRuns(ti - 1);
		const std::vector<Run> cr = colRuns(ti);
		for (Run r : cr) {
			bool cont = r.second - r.first + 1 > thick;
			// (două benzi topite la colțul tijei și despărțite după câțiva pixeli: fiecare pornește de unde se desparte)
			for (Run q : pr) {
				const auto from = [&](Run z) { return z.second - z.first + 1 <= thick && z.first <= q.second + 1 && z.second >= q.first - 1; };
				cont = cont || (from(r) && !(q.second - q.first + 1 > thick && std::count_if(cr.begin(), cr.end(), from) >= 2));
			}
			if (!cont) seeds.push_back({ti, r});
		}
	}
	for (const auto& sd : seeds) {
		const Run r0 = sd.second;
		Run cur = r0;
		int gap = 0;
		bool ok = true;
		Lev v;
		std::vector<double> th{(double)(r0.second - r0.first + 1)};
		double sum = (r0.first + r0.second) / 2.0;
		v.pts.push_back(at(sd.first, sum));
		int nc = 1;
		for (int ti = sd.first + 1; ti < T && ok; ti++) {
			double cc = (cur.first + cur.second) / 2.0, bd = 1e9;
			Run best{-1, -1};
			bool cut = false;
			for (Run r : colRuns(ti)) {
				if (r.second < cur.first - 1 || r.first > cur.second + 1) continue;
				Run piece = r;
				bool c = r.second - r.first + 1 > thick;
				if (c) piece = {std::max(r.first, cur.first - 1), std::min(r.second, cur.second + 1)};
				double d = std::fabs((piece.first + piece.second) / 2.0 - cc);
				if (d < bd) { bd = d; best = piece; cut = c; }
			}
			if (best.first < 0) { if (++gap > gapMax) { if (ti - gap >= T - 1 - lead) break; ok = false; } continue; }
			gap = 0; nc++;
			cur = best;
			if (!cut) th.push_back(cur.second - cur.first + 1);
			sum += (cur.first + cur.second) / 2.0;
			if (ti % step == 0 || ti == T - 1) v.pts.push_back(at(ti, (cur.first + cur.second) / 2.0));
		}
		if (!ok) continue;
		v.c0 = d0 + (r0.first + r0.second) / 2.0; v.c1 = d0 + (cur.first + cur.second) / 2.0; v.mean = d0 + sum / nc; v.th = median(th);
		bool dup = false;
		for (const Lev& o : levs) if (std::fabs(o.mean - v.mean) < 0.25 * S) dup = true;
		// (drumul pornit ori oprit departe de tijă nu e grindă dacă e un cap: mijlocul lui cade într-un cap citit)
		if (sd.first || gap > gapMax) { const Pt q = v.pts[v.pts.size() / 2]; dup = dup || nc < 0.5 * S; for (const Head& h : P.heads) dup = dup || norm(h.c - q) < h.a; }
		if (!dup) levs.push_back(v);
	}
	// prima grindă: cea mai apropiată de capetele libere; următoarele, spre capete, la ≤ 1.2 S una de alta
	std::sort(levs.begin(), levs.end(), [](const Lev& a, const Lev& b) { return a.mean > b.mean; });
	double prev = 1e9; int level = 0;
	for (const Lev& v : levs) {
		if (level == 0 ? (v.c0 < -0.8 * S || v.c0 > ra || v.c1 < -0.8 * S || v.c1 > rb) : prev - v.mean > 1.2 * S) { if (level == 0) continue; break; }
		Beam bm;
		bm.a = A.tip + va * v.c0; bm.b = B.tip + vb * v.c1; bm.t = v.th; bm.s1 = ia; bm.s2 = ib; bm.level = level++;
		bm.pts.push_back(bm.a);
		for (Pt p : v.pts) bm.pts.push_back(p);
		bm.pts.push_back(bm.b);
		out.push_back(bm);
		prev = v.mean;
	}
	return out;
}

// recensământul grinzilor unei perechi de tije: coridorul dintre ele, tăiat pas cu pas pe direcția tijelor; urmele de cerneală
// separate prin hârtie se leagă din coloană în coloană (suprapunere), iar fiecare urmă care ajunge la o tijă prin cerneală
// (colțul plin de lângă tijă e al tuturor) e un nivel: întreg dacă ajunge la ambele, fracțiune dacă ajunge la una. Dacă
// numără mai multe niveluri decât drumul de la vârf la vârf, urmele înlocuiesc grinzile perechii
void censusBeams(Page& P) {
	const double S = P.cal.S, w = P.cal.w;
	auto inkAt = [&](Pt p) { int x = (int)std::lround(p.x), y = (int)std::lround(p.y); return x >= 0 && y >= 0 && x < P.W && y < P.H && P.ink[(size_t)y * P.W + x] && !(P.pure[(size_t)y * P.W + x] && P.vr[(size_t)y * P.W + x] < 1.5 * P.cal.tl); }; // (cerneala originală: firul de hârtie dintre două grinzi nu se închide)
	struct Track { int t0, t1; std::vector<double> c, th; bool A, B; };
	const std::vector<Beam> base = P.beams;
	std::vector<uint8_t> drop(base.size(), 0);
	std::vector<Beam> add;
	for (const Beam& bm : base) {
		if (bm.level || bm.s1 == bm.s2) continue;
		const Stem &A = P.stems[bm.s1], &B = P.stems[bm.s2];
		const Pt ra = (A.root - A.tip) * (1 / norm(A.root - A.tip)), rb = (B.root - B.tip) * (1 / norm(B.root - B.tip)), ch = bm.b - bm.a;
		const int T = (int)std::ceil(norm(ch)) + 1;
		if (T < S) continue;
		auto rAt = [&](int t) { const Pt r = ra * (1 - (double)t / (T - 1)) + rb * ((double)t / (T - 1)); return r * (1 / norm(r)); };
		auto at = [&](int t, double d) { return bm.a + ch * ((double)t / (T - 1)) + rAt(t) * d; };
		std::vector<Track> tr;
		std::vector<int> open;
		for (int t = 0; t < T; t++) {
			std::vector<std::pair<double, double>> runs;
			for (double d = -1.5 * S; d <= 2.5 * S; d += 0.5) {
				if (!inkAt(at(t, d))) continue;
				const double d0 = d;
				while (d <= 3.5 * S && inkAt(at(t, d + 0.5))) d += 0.5;
				if (d - d0 + 0.5 <= 0.8 * S) runs.push_back({d0, d});
			}
			std::vector<int> next;
			std::vector<uint8_t> used(runs.size(), 0);
			for (int o : open) {
				Track& k = tr[o];
				int best = -1; double bd = 0.25 * S;
				for (size_t q = 0; q < runs.size(); q++) { const double d = std::fabs((runs[q].first + runs[q].second) / 2 - k.c.back()); if (!used[q] && d <= bd) { bd = d; best = (int)q; } }
				if (best >= 0) { used[best] = 1; while (k.t1 < t) { k.c.push_back((runs[best].first + runs[best].second) / 2); k.th.push_back(runs[best].second - runs[best].first + 0.5); k.t1++; } }
				if (t - k.t1 <= w) next.push_back(o);
			}
			for (size_t q = 0; q < runs.size(); q++) if (!used[q]) { next.push_back((int)tr.size()); tr.push_back({t, t, {(runs[q].first + runs[q].second) / 2}, {runs[q].second - runs[q].first + 0.5}, false, false}); }
			open = next;
		}
		// urma ajunge la tijă: prin cerneală, prelungită cu panta ei
		// (dincolo de vârf: tija însăși continuă în cerneală până la urmă — textul, arcul, furculița de sub grindă nu o ating)
		auto stemTo = [&](double c, bool toA) {
			if (c >= -0.5 * bm.t - w) return true;
			int miss = 0; double o = 0; // (vârful curbat: axa urmează cerneala, cel mult un pix pe pas)
			for (double d = 0; d >= c; d -= 0.5) {
				double mv = 1e9;
				for (double q = -w; q <= w; q += 0.5) if (std::fabs(q) < std::fabs(mv) && inkAt(at(toA ? 0 : T - 1, d) + ch * ((o + q) / norm(ch)))) mv = q;
				if (mv < 1e9) { miss = 0; o += std::max(-0.5, std::min(0.5, mv)); } else if (0.5 * ++miss > 0.5 * w) return false;
			}
			return std::fabs(o) <= S;
		};
		auto reach = [&](const Track& k, bool toA) {
			if (!stemTo(toA ? k.c.front() : k.c.back(), toA)) return false;
			const int n = (int)k.c.size(), m = std::min(n - 1, (int)S), q0 = toA ? k.t0 : T - 1 - k.t1;
			if (q0 <= 2 * w) return true;
			if (q0 > 1.2 * S) return false;
			const double c0 = toA ? k.c.front() : k.c.back(), sl = m > 0 ? (toA ? k.c[m] - k.c[0] : k.c[n - 1 - m] - k.c[n - 1]) / m : 0; // (spre interior)
			int miss = 0;
			for (int q = 1; q <= q0; q++) { miss = inkAt(at(toA ? k.t0 - q : k.t1 + q, c0 - sl * q)) ? 0 : miss + 1; if (miss > w) return false; }
			return true;
		};
		std::vector<Track> lv;
		int full = 0, cA = 0, cB = 0;
		for (Track& k : tr) {
			k.A = reach(k, true); k.B = reach(k, false);
			const int len = (k.B ? T - 1 : k.t1) - (k.A ? 0 : k.t0) + 1;
			if (!(k.A || k.B) || len < 0.5 * S || (double)k.c.size() < std::max(w, 0.3 * S)) continue;
			const Pt q = at((k.t0 + k.t1) / 2, k.c[k.c.size() / 2]);
			bool head = false;
			for (const Head& h : P.heads) head = head || norm(h.c - q) < h.a + 0.5 * w;
			if (head) continue;
			lv.push_back(k);
		}
		std::sort(lv.begin(), lv.end(), [](const Track& a, const Track& b) { return a.c[a.c.size() / 2] < b.c[b.c.size() / 2]; });
		// un singur mănunchi: nivelurile stau la ≤ 1.2 S unul de altul, în jurul unei urme întregi
		int f = -1;
		for (size_t i = 0; i < lv.size(); i++) if (lv[i].A && lv[i].B && (f < 0 || std::fabs(median(lv[i].c)) < std::fabs(median(lv[f].c)))) f = (int)i;
		if (f < 0) continue;
		// (fracțiunea stă lângă grindă, cu hârtie între ele, pe toată lungimea ei: o bucată din aceeași grindă nu e alt nivel)
		{
			const Track ft = lv[f];
			lv.erase(std::remove_if(lv.begin(), lv.end(), [&](const Track& k) {
				if (k.A && k.B) return false;
				int apart = 0;
				for (int t = k.t0; t <= k.t1; t++) if (t >= ft.t0 && t <= ft.t1) apart += std::fabs(k.c[t - k.t0] - ft.c[t - ft.t0]) >= 0.5 * (k.th[t - k.t0] + ft.th[t - ft.t0]) + 1;
				return apart < 0.7 * (double)k.c.size();
			}), lv.end());
			f = 0;
			for (size_t i = 0; i < lv.size(); i++) if (lv[i].A && lv[i].B && lv[i].t0 == ft.t0 && lv[i].c.front() == ft.c.front()) f = (int)i;
		}
		int lo = f, hi = f;
		while (lo > 0 && median(lv[lo].c) - median(lv[lo - 1].c) <= 1.2 * S) lo--;
		while (hi + 1 < (int)lv.size() && median(lv[hi + 1].c) - median(lv[hi].c) <= 1.2 * S) hi++;
		while (!(lv[lo].A && lv[lo].B)) lo++; // (fracțiunea stă mereu înăuntrul grinzii întregi, spre capete)
		for (int i = lo; i <= hi; i++) { full += lv[i].A && lv[i].B; cA += lv[i].A; cB += lv[i].B; }
		int nA = 0, nB = 0;
		std::vector<int> mine;
		for (size_t i = 0; i < base.size(); i++) {
			const Beam& o = base[i];
			const bool pair = o.s1 == bm.s1 && o.s2 == bm.s2, part = o.s1 == o.s2 && (o.s1 == bm.s1 || o.s1 == bm.s2) && dot((o.a + o.b) * 0.5 - bm.a, ch) > 0 && dot((o.a + o.b) * 0.5 - bm.b, ch) < 0;
			if (!pair && !part) continue;
			mine.push_back((int)i);
			nA += pair || o.s1 == bm.s1; nB += pair || o.s1 == bm.s2;
		}
		if (cA < nA || cB < nB || (cA == nA && cB == nB) || cA > 5 || cB > 5) continue;
		for (int i : mine) drop[i] = 1;
		std::vector<int> ordL;
		for (int pass = 0; pass < 2; pass++) for (int i = lo; i <= hi; i++) if ((lv[i].A && lv[i].B) == (pass == 0)) ordL.push_back(i);
		int lA = full, lB = full, lf = 0;
		for (int i : ordL) {
			const Track& k = lv[i];
			Beam nb;
			nb.t = median(k.th);
			nb.s1 = k.A ? bm.s1 : bm.s2; nb.s2 = k.B ? bm.s2 : bm.s1;
			nb.level = k.A && k.B ? lf++ : k.A ? lA++ : lB++;
			if (k.A && k.t0 > 0) nb.pts.push_back(at(0, k.c.front()));
			for (size_t q = 0; q < k.c.size(); q += (size_t)std::max(1.0, 0.25 * S)) nb.pts.push_back(at(k.t0 + (int)q, k.c[q]));
			nb.pts.push_back(at(k.t1, k.c.back()));
			if (k.B && k.t1 < T - 1) nb.pts.push_back(at(T - 1, k.c.back()));
			nb.a = nb.pts.front(); nb.b = nb.pts.back();
			add.push_back(nb);
		}
	}
	std::vector<Beam> out;
	for (size_t i = 0; i < base.size(); i++) if (!drop[i]) out.push_back(base[i]);
	out.insert(out.end(), add.begin(), add.end());
	P.beams = out;
}

// nota întreagă: un inel mai lat decât înalt, singur pe treapta lui — oricât de strâmtă ori de înclinată i-ar fi cavitatea.
// Întoarce semilățimea ei (0: nu e). Din centru, spre stânga și spre dreapta, după inel e hârtie (o linie suplimentară nu numără); conturul lui e o elipsă
static double wholeRing(const Page& P, const Mask& on, const Head& h) {
	const double S = P.cal.S;
	auto at = [&](Pt q) { const int x = (int)std::lround(q.x), y = (int)std::lround(q.y); if (x < 0 || y < 0 || x >= P.W || y >= P.H) return false; const size_t i = (size_t)y * P.W + x; return on[i] && !((P.pure[i] || P.hr[i] > 2.4 * S) && P.vr[i] < 1.5 * P.cal.tl); };
	double side[2] = {0, 0};
	for (int s = 0; s < 2; s++) for (double v = -0.2; v <= 0.21; v += 0.1) { // (marginea inelului, pe cinci rânduri din mijlocul lui)
		double t = 0; const Pt o = h.c + P.n0 * (v * S), u = P.d0 * (s ? 1.0 : -1.0);
		while (t < 1.3 * S && !at(o + u * t)) t += 0.5;
		while (t < 1.6 * S && at(o + u * t)) t += 0.5;
		side[s] = std::max(side[s], t);
	}
	const double A = 0.5 * (side[0] + side[1]);
	if (A < 0.65 * S || A > 1.15 * S || std::fabs(side[0] - side[1]) > 0.5 * A) return 0;
	const Pt c = h.c + P.d0 * (0.5 * (side[1] - side[0]));
	int in = 0, out = 0, n = 0, m = 0;
	for (int k = 0; k < 72; k++) {
		const double t = k * PI / 36, x = std::cos(t), y = std::sin(t);
		const Pt e = c + P.d0 * (0.82 * A * x) + P.n0 * (0.42 * S * y); const int ex = (int)std::lround(e.x), ey = (int)std::lround(e.y);
		n++; in += ex >= 0 && ey >= 0 && ex < P.W && ey < P.H && (on[(size_t)ey * P.W + ex] || P.ink[(size_t)ey * P.W + ex]); // (buza lipită de un rând e chiar rândul)
		if (std::fabs(x) > 0.75) { m++; out += at(c + P.d0 * (1.2 * A * x) + P.n0 * (0.6 * S * y)); }
	}
	return in >= 0.9 * n && out <= 0.2 * m ? A : 0;
}

// din inel pleacă o trăsătură, în sus ori în jos: „p”, bucla unui steag, a unei cifre — nu o notă întreagă. (Un alt cap al
// acordului, deasupra ori dedesubt, are două laturi)
static bool tailed(const Page& P, Pt c) {
	const double S = P.cal.S;
	const auto in = [&](Pt q) { const int x = (int)std::lround(q.x), y = (int)std::lround(q.y); if (x < 0 || y < 0 || x >= P.W || y >= P.H) return false; const size_t i = (size_t)y * P.W + x; return P.ink[i] && !((P.pure[i] || P.hr[i] > 1.6 * S) && P.vr[i] < 1.5 * P.cal.tl); };
	for (int dir : {-1, 1}) {
		double r = 0; while (r < 1.3 * S && !in(c + P.n0 * (dir * r))) r += 0.5;
		while (r < 1.8 * S && in(c + P.n0 * (dir * r))) r += 0.5;
		int one = 0; double was = 0;
		for (double e : {0.15, 0.3, 0.45}) {
			int runs = 0; double x0 = 0, at = 0, wide = 0; bool on = false;
			for (double x = -1.1 * S; x <= 1.1 * S; x += 0.5) { const bool v = in(c + P.n0 * (dir * (r + e * S)) + P.d0 * x); if (v && !on) { runs++; x0 = x; } if (v) { at = 0.5 * (x0 + x); wide = std::max(wide, x - x0); } on = v; }
			if (runs != 1 || wide > 2.2 * P.cal.w || (one && std::fabs(at - was) > 0.3 * S)) break;
			one++; was = at;
		}
		if (one == 3) return true;
	}
	return false;
}

// nota întreagă desenată oricum — rotundă, înaltă, aplecată: un inel închis, singur, din care nu pleacă nicio trăsătură în sus ori în
// jos. Din mijlocul lui, în orice direcție, e întâi cerneală și apoi hârtie (o linie suplimentară poate ieși doar în lături)
static double soloRing(const Page& P, const Mask& on, Head& h) {
	const double S = P.cal.S;
	for (const Seg& g : P.segs) if (g.len >= 1.5 * S && std::fabs(g.ang - P.cal.stemAng) <= P.cal.stemTol) { // (bucla dintre tijă și steagul ei)
		const Pt u = (g.b - g.a) * (1 / g.len), v = h.c - g.a; const double t = dot(v, u);
		if (t > 0 && t < g.len && std::fabs(cross(u, v)) < 0.9 * S) return 0;
	}
	const auto in = [&](Pt q, bool row) { const int x = (int)std::lround(q.x), y = (int)std::lround(q.y); if (x < 0 || y < 0 || x >= P.W || y >= P.H) return false; const size_t i = (size_t)y * P.W + x; return (on[i] || P.ink[i]) && (row || !((P.pure[i] || P.hr[i] > 2.4 * S) && P.vr[i] < 1.5 * P.cal.tl)); };
	double lo[2] = {0, 0}, hi[2] = {0, 0}; int shut = 0, side = 0, thick = 0;
	for (int k = 0; k < 72; k++) {
		const double t = k * PI / 36, x = std::cos(t), y = std::sin(t);
		const Pt u = P.d0 * x + P.n0 * y;
		double r = 0; while (r < 1.3 * S && !in(h.c + u * r, false)) r += 0.5;
		if (r >= 1.3 * S) { continue; }
		const double from = r; while (r < 1.8 * S && in(h.c + u * r, false)) r += 0.5;
		shut++; thick += r - from > 0.6 * S;
		bool far = false; for (double e = 0.15; e <= 0.46; e += 0.1) far = far || in(h.c + u * (r + e * S), false);
		int more = 0; for (double e = 0.1; e <= 0.46 && std::fabs(y) > 0.75; e += 0.05) more += in(h.c + u * (r + e * S), false);
		if (more >= 4) return 0; // (cerneală care ține mai departe, nu marginea unui rând)
		if (far || r >= 1.8 * S) continue;
		lo[0] = std::min(lo[0], r * x); hi[0] = std::max(hi[0], r * x); lo[1] = std::min(lo[1], r * y); hi[1] = std::max(hi[1], r * y);
	}
	const double a = 0.5 * (hi[0] - lo[0]), b = 0.5 * (hi[1] - lo[1]);
	if (shut < 65 || side > 14 || thick > 14 || std::min(a, b) < 0.38 * S || std::max(a, b) > 1.15 * S || std::max(a, b) > 2.2 * std::min(a, b)) return 0;
	if (tailed(P, h.c)) return 0;
	h.c = h.c + P.d0 * (0.5 * (hi[0] + lo[0])) + P.n0 * (0.5 * (hi[1] + lo[1]));
	return std::max(a, 0.5 * S);
}

// linia suplimentară care trece prin inel îi împarte hârtia în două, iar cavitatea găsită e doar o jumătate: după ea, la mai puțin
// decât un spațiu de portativ, e din nou inelul. Centrul și înălțimea devin ale inelului întreg
static void wholeCentre(const Page& P, Head& h) {
	const double S = P.cal.S;
	const auto in = [&](Pt q) { const int x = (int)std::lround(q.x), y = (int)std::lround(q.y); if (x < 0 || y < 0 || x >= P.W || y >= P.H) return false; const size_t i = (size_t)y * P.W + x; return P.ink[i] && !((P.pure[i] || P.hr[i] > 2.4 * S) && P.vr[i] < 1.5 * P.cal.tl); };
	double end[2] = {0, 0}; bool cut = false;
	for (int d : {0, 1}) {
		std::vector<double> to; int more = 0;
		for (double x : {-0.2, 0.0, 0.2}) {
			const Pt o = h.c + P.d0 * (x * S), u = P.n0 * (d ? 1.0 : -1.0);
			double r = 0; while (r < S && !in(o + u * r)) r += 0.5;
			while (r < 1.5 * S && in(o + u * r)) r += 0.5;
			double g = 0; while (g < 0.6 * S && !in(o + u * (r + g))) g += 0.5;
			if (g >= 0.12 * S && g < 0.6 * S) { more++; r += g; while (r < 2 * S && in(o + u * r)) r += 0.5; }
			to.push_back(r);
		}
		end[d] = median(to); cut = cut || more >= 2;
	}
	if (cut && end[0] + end[1] < 1.6 * S) { h.c = h.c + P.n0 * (0.5 * (end[1] - end[0])); h.b = std::max(h.b, 0.5 * (end[0] + end[1]) - h.ring); h.ang = std::atan2(P.d0.y, P.d0.x); }
}

// cavitatea tăiată: linia portativului care trece prin capul gol îl împarte în două fante pe care închiderea cernelii le
// astupă, iar capul pare plin. Pe cerneala originală miezul lui (elipsa la jumătate) e însă hârtie în cel puțin 2/5 din
// arie; miezul unui cap plin e cerneală. Capul devine gol, cu cavitatea = hârtia dinăuntrul lui
static void splitCavity(const Page& P, Head& h) {
	const double c = std::cos(h.ang), s = std::sin(h.ang);
	Mom cav;
	int core = 0, paper = 0;
	const int R = (int)std::ceil(h.a);
	for (int dy = -R; dy <= R; dy++) for (int dx = -R; dx <= R; dx++) {
		const int x = (int)std::lround(h.c.x) + dx, y = (int)std::lround(h.c.y) + dy;
		if (x < 0 || y < 0 || x >= P.W || y >= P.H) continue;
		const double u = ((x - h.c.x) * c + (y - h.c.y) * s) / h.a, v = ((y - h.c.y) * c - (x - h.c.x) * s) / h.b, r = u * u + v * v;
		if (r > 0.72) continue; // (elipsa la 0.85: fără marginea capului)
		const bool ink = P.ink[(size_t)y * P.W + x];
		if (r <= 0.25) { core++; if (!ink) paper++; }
		if (!ink) cav.add(x, y);
	}
	if (paper < 0.4 * core || cav.n < 4) return;
	double l1, l2; Pt u;
	cav.pca(l1, l2, u);
	h.hollow = true;
	h.ring = std::max(P.cal.w, h.a - 2 * std::sqrt(l1));
	h.a = 2 * std::sqrt(l1); h.b = 2 * std::sqrt(l2); h.ang = std::atan2(u.y, u.x); h.area = cav.n;
}

// nota întreagă tipărită: golul ei e înalt și înclinat, iar inelul gros în lateral, deci se judecă forma întreagă — pata de
// cerneală din jurul golului stă singură (fără rânduri), e lată cel puțin cât un cap plin al paginii, mai lată decât înaltă,
// înaltă cât un spațiu și plină ca o elipsă; o cifră, o literă, un bemol au altă siluetă ori trăsături care ies din ea
static bool ringAlone(const Page& P, const Head& h, double headA, bool pile = false) { // (pile: în acord — doar felia ei, o jumătate de spațiu de o parte și de alta)
	const double S = P.cal.S;
	bool inStaff = false;
	for (const Staff& st : P.staves) if (h.c.x >= st.x0 && h.c.x <= st.x1 && h.c.y >= st.yAt(0, h.c.x) - 2.5 * S && h.c.y <= st.yAt(4, h.c.x) + 2.5 * S) inStaff = true;
	if (!inStaff || !(headA > 0)) return false;
	const int R = (int)std::ceil(1.5 * S), D = 2 * R + 1, cx = (int)std::lround(h.c.x), cy = (int)std::lround(h.c.y);
	std::vector<uint8_t> in((size_t)D * D, 0);
	std::vector<int> q;
	// (din centrul golului în afară, pe 16 direcții: prima cerneală e inelul)
	for (int k = 0; k < 16; k++) for (double r = 0; r < S; r += 0.5) {
		const int x = R + (int)std::lround(r * std::cos(k * PI / 8)), y = R + (int)std::lround(r * std::sin(k * PI / 8)), X = cx + x - R, Y = cy + y - R;
		if (X < 0 || Y < 0 || X >= P.W || Y >= P.H) return false;
		if (!P.inkNL[(size_t)Y * P.W + X]) continue;
		if (!in[(size_t)y * D + x]) { in[(size_t)y * D + x] = 1; q.push_back(y * D + x); }
		break;
	}
	double u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
	for (size_t i = 0; i < q.size(); i++) {
		const int x = q[i] % D, y = q[i] / D;
		if (x == 0 || y == 0 || x == D - 1 || y == D - 1) return false; // (pata continuă: nu stă singură)
		const Pt p{(double)(x - R), (double)(y - R)};
		u0 = std::min(u0, dot(p, P.d0)); u1 = std::max(u1, dot(p, P.d0)); v0 = std::min(v0, dot(p, P.n0)); v1 = std::max(v1, dot(p, P.n0));
		for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
			const int nx = x + dx, ny = y + dy, X = cx + nx - R, Y = cy + ny - R;
			if (X < 0 || Y < 0 || X >= P.W || Y >= P.H || in[(size_t)ny * D + nx] || !P.inkNL[(size_t)Y * P.W + X]) continue;
			if (pile && std::fabs(dot(Pt{(double)(nx - R), (double)(ny - R)}, P.n0)) > 0.5 * S) continue;
			in[(size_t)ny * D + nx] = 1; q.push_back(ny * D + nx);
		}
	}
	const double wd = u1 - u0 + 1, ht = v1 - v0 + 1;
	const double fill = ((double)q.size() + h.area) / (PI / 4 * wd * ht);
	if (wd < 1.6 * headA || wd > 2 * S || ht < 0.75 * S || fill < 0.85) return false;
	// (inelul gros, plin ca o elipsă și mult mai lat decât un cap, poate fi aproape rotund)
	return (ht <= 1.3 * S && wd >= 1.15 * ht) || (ht <= 1.45 * S && wd >= 1.05 * ht && wd >= 1.8 * headA && fill >= 0.95);
}

// alterațiile după trăsăturile lor: un ochi de hârtie închis din toate părțile, din care ies în sus / în jos trăsături
// drepte pe stânga / pe dreapta. Diezul: toate patru; becarul: stânga sus și dreapta jos; bemolul: doar stânga sus.
// (un cap gol are cel mult una, dreapta sus ori stânga jos)
// (known: tijele și barele din jur, care nu sunt ale semnului; lab: componentele cernelii — trăsăturile sunt doar ale ochiului)
// (eye: centrul ochiului pe verticală — el arată treapta semnului)
int signAt(const Page& P, Pt c, const std::vector<Seg>* known, const std::vector<int>* lab, Pt* eye, const std::vector<std::pair<int, int>>* tall) {
	int own[2] = {0, 0};
	const double S = P.cal.S;
	auto on = [&](Pt q, bool lines) {
		if (known) for (const Seg& s : *known) { const Pt u = (s.b - s.a) * (1 / norm(s.b - s.a)); const double t = std::max(0.0, std::min(norm(s.b - s.a), dot(q - s.a, u))); if (norm(s.a + u * t - q) <= 0.5 * s.w + 1) return false; }
		const int x = (int)std::lround(q.x), y = (int)std::lround(q.y); if (x < 0 || y < 0 || x >= P.W || y >= P.H) return false; const size_t i = (size_t)y * P.W + x; if (lab && (*lab)[i] < 0) return false; if (own[0] && P.closed[i] && (*lab)[i] != own[0] && (*lab)[i] != own[1]) return false; return P.closed[i] || (lines && P.ink[i]); };
	const Pt v = P.n0 * -std::cos(P.cal.stemAng) + P.d0 * -std::sin(P.cal.stemAng);
	if (on(c, false)) return 0;
	auto hit = [&](Pt u, double far) { for (double t = 0.5; t <= far * S; t += 0.5) if (on(c + u * t, false)) return t; return 1e9; };
	auto shut = [&](Pt u) { // (marginea ochiului așezată pe o linie a portativului: acolo linia e mai groasă)
		for (double t = 0.5; t <= 0.9 * S; t += 0.5) { const Pt q = c + u * t; const int x = (int)std::lround(q.x), y = (int)std::lround(q.y); if (x >= 0 && y >= 0 && x < P.W && y < P.H && beamInk(P, (size_t)y * P.W + x)) return t; }
		return 1e9;
	};
	const double hu = shut(v), hd = shut(v * -1), high = hu + hd, wr = hit(P.d0, 0.7), wl = hit(P.d0 * -1, 0.7), wide = wr + wl;
	if (high > 2 * S || wide > 2 * S) return 0;
	if (eye) *eye = c + v * (0.5 * (hu - hd));
	if (lab) {
		auto at = [&](Pt q) { return (*lab)[(size_t)std::lround(q.y) * P.W + std::lround(q.x)]; };
		const int l = at(c - P.d0 * wl), r = at(c + P.d0 * wr);
		if (l <= 0 || r <= 0) return 0;
		own[0] = l; own[1] = r;
		if (tall && std::max((*tall)[(size_t)l].second, (*tall)[(size_t)r].second) - std::min((*tall)[(size_t)l].first, (*tall)[(size_t)r].first) < 1.5 * S) return 0;
	}
	auto cover = [&](int side, int up, double t1) {
		double best = 0;
		for (double off = 0.08 * S; off <= 0.62 * S; off += 0.5) for (int k = -2; k <= 2; k++) {
			int in = 0, all = 0;
			for (double t = 0.7 * S; t <= t1 * S; t += 0.5, all++) in += on(c + P.d0 * (side * off + 0.1 * k * t) + v * (up * t), true);
			best = std::max(best, (double)in / std::max(1, all));
		}
		return best;
	};
	const double tl = cover(-1, 1, 1.15), tr = cover(1, 1, 1.15), bl = cover(-1, -1, 1.15), br = cover(1, -1, 1.15);
	auto yes = [](double z) { return z >= 0.9; };
	auto no = [](double z) { return z <= 0.6; };
	if (yes(tl) && yes(br) && wide > 1.2 * high) return 0; // (ochiul lat e al unui cap)
	if (yes(tl) && yes(tr) && yes(bl) && yes(br)) return 1;
	if (yes(tl) && no(tr) && no(bl) && yes(br)) return 2;
	if (yes(tl) && no(tr) && no(bl) && no(br) && yes(cover(-1, 1, 1.35))) return -1;
	return 0;
}

// cât de departe în stânga capului începe acordul lui: capetele aceleiași tije, ori lanțul notelor întregi
double chordLeft(const Page& P, int h) {
	const Head& a = P.heads[(size_t)h];
	double left = 0;
	auto mate = [&](const Head& b) { left = std::max(left, dot(a.c - b.c, P.d0)); };
	if (a.stem >= 0) for (int g : P.stems[(size_t)a.stem].heads) mate(P.heads[(size_t)g]);
	else if (a.face == 3) { // (tot lanțul acordului: capetele stivuite și secundele lipite de ele)
		std::vector<int> in{h};
		for (size_t q = 0; q < in.size(); q++) for (int g = 0; g < (int)P.heads.size(); g++) {
			const Head& b = P.heads[(size_t)g];
			if (b.face != 3 || b.stem >= 0 || std::find(in.begin(), in.end(), g) != in.end()) continue;
			const Pt d = P.heads[(size_t)in[q]].c - b.c;
			const double du = std::fabs(dot(d, P.d0)), dv = std::fabs(dot(d, P.n0));
			if ((du <= 0.5 * P.cal.S && dv <= 4 * P.cal.S) || (du <= 2 * P.faces[2].hw + 0.3 * P.cal.S && dv <= 0.75 * P.cal.S)) { in.push_back(g); mate(b); }
		}
	}
	return left;
}

// alterația fiecărui cap: pe treapta lui, în stânga acordului întreg; semnele unui acord se pot așeza pe mai multe coloane
void findSigns(Page& P) {
	const double S = P.cal.S;
	P.signs.clear();
	// (cerneala unui cap citit ori a tijei lui nu e a niciunei alterații: golurile dintre ele nu sunt ochiuri)
	Mask free = P.closed;
	const double tol = 0.12 * S;
	for (const Head& h : P.heads) {
		const double a = h.a + h.ring + tol, b = h.b + h.ring + tol, ca = std::cos(h.ang), sa = std::sin(h.ang);
		for (int y = std::max(0, (int)(h.c.y - a)); y <= std::min(P.H - 1, (int)(h.c.y + a)); y++) for (int x = std::max(0, (int)(h.c.x - a)); x <= std::min(P.W - 1, (int)(h.c.x + a)); x++) {
			const double dx = x - h.c.x, dy = y - h.c.y;
			if (std::hypot((dx * ca + dy * sa) / a, (dy * ca - dx * sa) / b) <= 1) free[(size_t)y * P.W + x] = 0;
		}
	}
	for (const Stem& t : P.stems) if (!t.heads.empty()) {
		const double len = norm(t.s.b - t.s.a), r = 0.5 * t.s.w + 1;
		if (len < 1) continue;
		const Pt u = (t.s.b - t.s.a) * (1 / len);
		for (int y = std::max(0, (int)(std::min(t.s.a.y, t.s.b.y) - r)); y <= std::min(P.H - 1, (int)(std::max(t.s.a.y, t.s.b.y) + r)); y++) for (int x = std::max(0, (int)(std::min(t.s.a.x, t.s.b.x) - r)); x <= std::min(P.W - 1, (int)(std::max(t.s.a.x, t.s.b.x) + r)); x++) {
			const Pt q = Pt{(double)x, (double)y} - t.s.a;
			if (std::fabs(q.x * u.y - q.y * u.x) <= r) free[(size_t)y * P.W + x] = 0;
		}
	}
	std::vector<int> lab;
	const int nl = label(free, P.W, P.H, true, lab);
	for (size_t i = 0; i < free.size(); i++) if (P.closed[i] && !free[i]) lab[i] = -1;
	// (semnul e un obiect întreg: cerneala lui se întinde de-a lungul trăsăturilor cel puțin cât ochiul și o coadă, 1½ S)
	std::vector<std::pair<int, int>> tall((size_t)nl + 1, {P.H, -1});
	for (size_t i = 0; i < free.size(); i++) if (lab[i] > 0) { auto& t = tall[(size_t)lab[i]]; const int y = (int)(i / (size_t)P.W); t.first = std::min(t.first, y); t.second = std::max(t.second, y); }
	// (cerneala dintre prima și ultima linie a portativului, exact cât el, sunt cifrele metrului, una peste alta: nu e un semn)
	for (const Staff& st : P.staves) {
		std::vector<int> x0((size_t)nl + 1, P.W);
		const int xa = std::max(0, st.x0), xb = std::min(P.W - 1, st.x1), ya = std::max(0, (int)(st.L[0].y[0] - 2 * S)), yb = std::min(P.H - 1, (int)(st.L[4].y[0] + 2 * S));
		for (int y = ya; y <= yb; y++) for (int x = xa; x <= xb; x++) { const int l = lab[(size_t)y * P.W + x]; if (l > 0) x0[(size_t)l] = std::min(x0[(size_t)l], x); }
		for (int l = 1; l <= nl; l++) if (x0[(size_t)l] < P.W) {
			const size_t i = (size_t)(x0[(size_t)l] - st.x0);
			auto& t = tall[(size_t)l];
			if (i < st.L[0].y.size() && std::fabs(t.first - st.L[0].y[i]) <= 0.3 * S && std::fabs(t.second - st.L[4].y[i]) <= 0.3 * S) t = {P.H, -1};
		}
	}
	std::vector<int> sure(P.heads.size(), 0); // câte centre confirmă semnul fiecărui cap
	auto scan = [&](int h, double from, double to, Sign& out) {
		const Head& hd = P.heads[(size_t)h];
		const double ext = std::max(0.45 * S, std::min(0.9 * S, hd.a + hd.ring));
		const double left = chordLeft(P, h);
		std::vector<Seg> known;
		auto add = [&](const Seg& s) { const Pt q = hd.c - P.d0 * (left + S); if (std::min(s.a.y, s.b.y) < q.y + 3 * S && std::max(s.a.y, s.b.y) > q.y - 3 * S && std::min(s.a.x, s.b.x) < q.x + 3 * S && std::max(s.a.x, s.b.x) > q.x - 3 * S) known.push_back(s); };
		for (const Stem& t : P.stems) if (norm(t.s.b - t.s.a) > 1 && !t.heads.empty()) add(t.s);
		for (const Bar& b : P.bars) if (norm(b.s.b - b.s.a) > 1) add(b.s);
		// ochiul e pe treapta altui cap al acordului ori pe o treaptă fără cap: semnul nu e al acestui cap
		auto other = [&](Pt e) {
			const double mine = std::fabs(dot(e - hd.c, P.n0));
			if (mine > 0.25 * S) return true;
			if (hd.stem >= 0) for (int g : P.stems[(size_t)hd.stem].heads) if (std::fabs(dot(e - P.heads[(size_t)g].c, P.n0)) < mine) return true;
			return false;
		};
		std::map<int, std::pair<int, Pt>> n; // felul → (câte centre îl confirmă, suma lor)
		for (double d = ext + from * S; d <= left + ext + to * S; d += 0.5) for (int k = -4; k <= 4; k++) {
			const Pt c = hd.c - P.d0 * d + P.n0 * (0.05 * k * S);
			Pt eye;
			const int z = signAt(P, c, &known, &lab, &eye, &tall);
			if (z && !other(eye)) { n[z].first++; n[z].second = n[z].second + eye; }
		}
		int kind = 0;
		for (const auto& e : n) if (!kind || e.second.first > n[kind].first) kind = e.first;
		// (centrele care îl confirmă acoperă o pată din ochi, nu un punct întâmplător)
		if (!kind || n[kind].first < 2 || n[kind].first * 0.5 * 0.05 * S < 0.025 * S * S) return false;
		out = {n[kind].second * (1.0 / n[kind].first), kind, h};
		sure[(size_t)h] = n[kind].first;
		return true;
	};
	std::vector<uint8_t> has(P.heads.size(), 0);
	std::vector<Sign> found(P.heads.size());
	const auto all = [&](const std::vector<int>& hs, double from, double to) { par((int)hs.size(), [&](int i) { const size_t h = (size_t)hs[(size_t)i]; has[h] = scan((int)h, from, to, found[h]); }); };
	std::vector<int> ids, far;
	for (size_t h = 0; h < P.heads.size(); h++) ids.push_back((int)h);
	all(ids, 0.15, 1.1);
	for (const Stem& t : P.stems) {
		bool any = false;
		for (int h : t.heads) any = any || has[(size_t)h];
		if (any && t.heads.size() > 1) for (int h : t.heads) if (!has[(size_t)h]) far.push_back(h);
	}
	for (size_t h = 0; h < P.heads.size(); h++) if (P.heads[h].face == 3 && P.heads[h].stem < 0 && !has[h]) for (size_t g = 0; g < P.heads.size(); g++) // (acordul de note întregi: același loc pe orizontală)
		if (has[g] && P.heads[g].face == 3 && std::fabs(dot(P.heads[g].c - P.heads[h].c, P.d0)) <= 2 * P.faces[2].hw && std::fabs(dot(P.heads[g].c - P.heads[h].c, P.n0)) <= 5 * S) { far.push_back((int)h); break; }
	all(far, 1.1, 2.6);
	// (un semn e al unui singur cap. Aceeași cerneală, cu ochiul în același loc, cerută de două capete ale
	// acordului, rămâne a celui mai bine confirmat)
	std::vector<int> ink(P.heads.size(), 0);
	for (size_t h = 0; h < P.heads.size(); h++) if (has[h]) for (double t = 0; t <= S && ink[h] <= 0; t += 0.5) {
		const Pt q = found[h].c - P.d0 * t; const int x = (int)std::lround(q.x), y = (int)std::lround(q.y);
		if (x >= 0 && y >= 0 && x < P.W && y < P.H) ink[h] = lab[(size_t)y * P.W + x];
	}
	for (size_t a = 0; a < P.heads.size(); a++) for (size_t b = 0; b < P.heads.size(); b++)
		if (a != b && has[a] && has[b] && ink[a] > 0 && ink[a] == ink[b] && std::fabs(dot(found[a].c - found[b].c, P.n0)) < 0.9 * S && (sure[a] > sure[b] || (sure[a] == sure[b] && a < b))) has[b] = 0;
	for (size_t h = 0; h < P.heads.size(); h++) if (has[h]) P.signs.push_back(found[h]);
}

// (o așchie de-a lungul tijei e capătul unui steag ori al tijei, nu un cap-liniuță)
static bool needle(double q1, double q2, Pt ax, Pt u) { return q1 > 9 * q2 && std::fabs(dot(ax, u)) > 0.94; }

void findBars(Page& P) {
	const double S = P.cal.S, w = P.cal.w;
	// bare: fâșii fără cap, care încep pe prima linie a unui portativ și se termină pe ultima linie a lui sau a altuia de
	// dedesubt, și care stau singure: cerneala lipită de ele (≤ S de axă) e cel mult ¼ din cerneala lor
	const auto spans = [&](const Seg& s) {
		for (size_t k = 0; k < P.staves.size(); k++) {
			const Staff& st = P.staves[k];
			const double xm = (s.a.x + s.b.x) / 2;
			if (xm < st.x0 - S || xm > st.x1 + S || std::fabs(s.a.y - st.yAt(0, s.a.x)) > 0.6 * S) continue;
			for (size_t m = k; m < P.staves.size(); m++) if (std::fabs(s.b.y - P.staves[m].yAt(4, s.b.x)) <= 0.6 * S) return true;
		}
		return false;
	};
	for (const Seg& s : P.segs) {
		// (bara e trasă dintr-o mișcare: axa ei nu șerpuiește cu 0.4 pixuri, ca arpeggioul; o linie dreaptă groasă de s.w are rms = s.w / √12)
		if (s.used || s.len < 3 * S || s.rms * s.rms - s.w * s.w / 12 > 0.16 * w * w || std::any_of(P.bars.begin(), P.bars.end(), [&](const Bar& b) { return norm(b.s.a - s.a) < 1 && norm(b.s.b - s.b) < 1; })) continue;
		if (!spans(s)) continue;
		// (bara dublă: cealaltă trăsătură a ei, la fel de lungă, nu e cerneală lipită)
		std::vector<const Seg*> twin;
		for (const Seg& o : P.segs) if (&o != &s && std::fabs(o.a.x - s.a.x) <= S && std::fabs(o.b.x - s.b.x) <= S && std::fabs(o.a.y - s.a.y) <= 0.4 * S && std::fabs(o.b.y - s.b.y) <= 0.4 * S && std::fabs(o.a.x - s.a.x) > 1.5 * w && spans(o)) twin.push_back(&o);
		// cerneala lipită de bară (legată de ea, la ≤ S de axă, în afara fâșiei), raportată la cerneala fâșiei
		Pt u = (s.b - s.a) * (1 / norm(s.b - s.a));
		auto dist = [&](Pt p) { double t = std::max(0.0, std::min(s.len, dot(p - s.a, u))); return norm(s.a + u * t - p); };
		const double cap = 0.5 * s.w + 0.5 * w;
		int x0 = (int)std::floor(std::min(s.a.x, s.b.x) - S), x1 = (int)std::ceil(std::max(s.a.x, s.b.x) + S);
		int y0 = (int)std::floor(std::min(s.a.y, s.b.y) - S), y1 = (int)std::ceil(std::max(s.a.y, s.b.y) + S);
		x0 = std::max(0, x0); y0 = std::max(0, y0); x1 = std::min(P.W - 1, x1); y1 = std::min(P.H - 1, y1);
		const int bw = x1 - x0 + 1;
		std::vector<uint8_t> vb((size_t)bw * (y1 - y0 + 1), 0);
		std::vector<int> q;
		for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) if (P.inkNL[(size_t)y * P.W + x] && dist({(double)x, (double)y}) <= cap) { vb[(size_t)(y - y0) * bw + x - x0] = 1; q.push_back((y - y0) * bw + x - x0); }
		const auto other = [&](Pt p, double r) { for (const Seg* o : twin) { const Pt v = (o->b - o->a) * (1 / o->len); if (std::fabs(cross(p - o->a, v)) <= 0.5 * o->w + 0.5 * w + r) return true; } return false; };
		int extra = 0;
		const size_t own = q.size();
		for (size_t h = 0; h < q.size(); h++) {
			int lx = q[h] % bw, ly = q[h] / bw;
			for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
				int x = x0 + lx + dx, y = y0 + ly + dy;
				if (x < x0 || x > x1 || y < y0 || y > y1) continue;
				size_t li = (size_t)(y - y0) * bw + x - x0;
				if (vb[li] || !P.inkNL[(size_t)y * P.W + x] || dist({(double)x, (double)y}) > S || other({(double)x, (double)y}, 0)) continue;
				vb[li] = 1; q.push_back((int)li); extra++;
			}
		}
		// (arcul care trece peste bară nu e al ei: o trăsătură subțire care iese și la stânga, și la dreapta, la același loc; la capătul fâșiei ar fi grinda unei tije)
		{
			struct Side { double n = 0, far = 0, t = 0, near = 1e9; int s = 0; bool hit = false; };
			std::map<int, int> up;
			std::vector<int> lab((size_t)bw * (y1 - y0 + 1), 0);
			std::vector<Side> part(1);
			const auto side = [&](int li) { return dot(Pt{(double)(x0 + li % bw), (double)(y0 + li / bw)} - s.a, Pt{-u.y, u.x}) > 0 ? 1 : -1; };
			for (size_t h = own; h < q.size(); h++) if (!lab[(size_t)q[h]]) {
				part.push_back({}); Side& z = part.back(); z.s = side(q[h]);
				std::vector<int> go{q[h]}; lab[(size_t)q[h]] = (int)part.size() - 1;
				for (size_t g = 0; g < go.size(); g++) {
					const Pt p{(double)(x0 + go[g] % bw), (double)(y0 + go[g] / bw)}; const double d = std::fabs(dot(p - s.a, Pt{-u.y, u.x}));
					z.n++; z.far = std::max(z.far, d); z.hit = z.hit || other(p, 2); if (d < z.near) { z.near = d; z.t = dot(p - s.a, u); }
					for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
						const int lx = go[g] % bw + dx, ly = go[g] / bw + dy;
						if (lx < 0 || ly < 0 || lx >= bw || ly > y1 - y0) continue;
						const size_t li = (size_t)ly * bw + lx;
						if (!vb[li] || lab[li] || dist({(double)(x0 + lx), (double)(y0 + ly)}) <= cap || side((int)li) != z.s) continue;
						lab[li] = (int)part.size() - 1; go.push_back((int)li);
					}
				}
			}
			std::vector<char> gone(part.size(), 0);
			const auto thin = [&](const Side& a) { return a.t > 0.4 * S && a.t < s.len - 0.4 * S && (a.far >= 0.9 * S || a.hit) && a.n <= 2.2 * w * S; };
			for (size_t a = 1; a < part.size(); a++) for (size_t b = a + 1; b < part.size(); b++) if (!gone[a] && !gone[b] && part[a].s != part[b].s && thin(part[a]) && thin(part[b]) && std::fabs(part[a].t - part[b].t) <= 0.4 * S) { gone[a] = gone[b] = 1; extra -= (int)(part[a].n + part[b].n); }
		}
		Bar br{s};
		br.att = extra / (s.len * w);
		if (br.att > 0.25) continue; // bara e o trăsătură de sine stătătoare; lipită de bucle / cap / acoladă e alt simbol
		P.bars.push_back(br);
	}
	// bara groasă (de repetiție, finală): coloane pline de cerneală de la prima la ultima linie, unele lângă altele pe ⅓–1 S,
	// care se opresc la liniile de la margine ori merg până la portativul de dedesubt
	const auto solid = [&](int x, double y0, double y1) { int n = 0, on = 0; for (int y = (int)std::ceil(y0); y <= y1; y++, n++) on += y >= 0 && y < P.H && x >= 0 && x < P.W && P.ink[(size_t)y * P.W + x]; return n > 0 && on >= 0.97 * n; };
	struct Full { size_t k; int x; double end, t; };
	std::vector<Full> full; // coloanele pline cât portativul, cu altă cerneală lipită de ele
	for (size_t k = 0; k < P.staves.size(); k++) {
		const Staff& st = P.staves[k];
		for (int x = std::max(0, st.x0 - (int)S); x <= std::min(P.W - 1, st.x1 + (int)S); x++) {
			int z = x;
			while (z < P.W && z <= st.x1 + S && solid(z, st.yAt(0, z), st.yAt(4, z))) z++;
			const double t = z - x;
			if (t < 1 || t > S) { x = z; continue; }
			const int m = (x + z - 1) / 2;
			const double a = st.yAt(0, m), b = st.yAt(4, m);
			double end = b;
			if (k + 1 < P.staves.size() && solid(m, b, P.staves[k + 1].yAt(0, m))) end = P.staves[k + 1].yAt(4, m);
			const bool up = solid(m, a - 0.6 * S, a), down = end == b && solid(m, b, b + 0.6 * S);
			if (t < 0.33 * S) {
				// (bara subțire tăiată de ligaturi: dreaptă și plină de sus până jos, iar lângă ea trec doar trăsături subțiri — nici cap, nici grindă)
				bool alone = !up && !down && t >= 0.75 * w;
				for (const Bar& o : P.bars) alone = alone && !(o.s.a.y <= a + S && o.s.b.y >= b - S && std::fabs(o.s.a.x + (o.s.b.x - o.s.a.x) * (0.5 * (a + b) - o.s.a.y) / std::max(1.0, o.s.b.y - o.s.a.y) - m) <= 0.5 * S);
				for (int y = (int)(a - 0.5 * S); y <= end + 0.5 * S && alone; y++) for (int q = (int)(x - 0.7 * S); q <= z + 0.7 * S && alone; q++) if ((q < x - 1 || q > z) && y >= 0 && y < P.H && q >= 0 && q < P.W) alone = P.dc[(size_t)y * P.W + q] <= 0.16 * S;
				if (alone) { Seg g; g.a = {(double)m, a}; g.b = {(double)m, end}; g.len = end - a; g.w = t; g.ang = P.cal.stemAng; P.bars.push_back(Bar{g}); }
				else if ((!up || (k > 0 && solid(m, P.staves[k - 1].yAt(4, m), a))) && !down && t >= 0.75 * w) full.push_back({k, m, end, t});
				x = z; continue;
			}
			bool had = false;
			for (const Bar& o : P.bars) had = had || (o.thick && std::fabs((o.s.a.x + o.s.b.x) / 2 - m) <= S && o.s.a.y <= a + S && o.s.b.y >= b - S);
			if (!had && !up && !down) {
				P.bars.erase(std::remove_if(P.bars.begin(), P.bars.end(), [&](const Bar& o) { return o.s.a.x >= x - w && o.s.a.x <= z + w && o.s.a.y >= a - S && o.s.b.y <= end + S; }), P.bars.end());
				Seg g; g.a = {(double)m, a}; g.b = {(double)m, end}; g.len = end - a; g.w = t; g.ang = P.cal.stemAng;
				Bar br{g}; br.thick = true; P.bars.push_back(br);
			}
			x = z;
		}
	}
	// linia care deschide sistemul: o coloană plină de la primul până la ultimul lui portativ, la capătul liniilor
	for (size_t k = 0; k + 1 < P.staves.size();) {
		size_t to = k; int at = -1;
		for (int x = std::max(0, (int)(P.staves[k].x0 - 0.5 * S)); x <= P.staves[k].x0 + 0.5 * S; x++) {
			size_t e = k;
			while (e + 1 < P.staves.size() && solid(x, P.staves[k].yAt(0, x), P.staves[e + 1].yAt(4, x))) e++;
			if (e > to) { to = e; at = x; }
		}
		if (to == k) { k++; continue; }
		const double y0 = P.staves[k].yAt(0, at), y1 = P.staves[to].yAt(4, at);
		if (std::none_of(P.bars.begin(), P.bars.end(), [&](const Bar& o) { return std::fabs(o.s.a.x - at) <= S && o.s.a.y <= y0 + S && o.s.b.y >= y1 - S; })) {
			P.bars.erase(std::remove_if(P.bars.begin(), P.bars.end(), [&](const Bar& o) { return std::fabs(o.s.a.x - at) <= 0.5 * S && o.s.a.y >= y0 - S && o.s.b.y <= y1 + S; }), P.bars.end());
			Seg g; g.a = {(double)at, y0}; g.b = {(double)at, y1}; g.len = y1 - y0; g.w = w; g.ang = P.cal.stemAng;
			P.bars.push_back(Bar{g});
		}
		k = to + 1;
	}
	// barele unui sistem stau una sub alta: unde un portativ al lui are bară, la același loc pe vecinul lui ajunge o coloană plină de sus
	// până jos, oricâte arce ar trece pe lângă ea
	std::vector<size_t> sys(P.staves.size());
	for (size_t k = 0; k < sys.size(); k++) sys[k] = k;
	const auto at = [&](const Bar& b, size_t k) { const Staff& st = P.staves[k]; const double x = (b.s.a.x + b.s.b.x) / 2, y0 = st.yAt(0, x), y1 = st.yAt(4, x); return b.s.a.y <= y0 + S && b.s.b.y >= y1 - S ? b.s.a.x + (b.s.b.x - b.s.a.x) * (0.5 * (y0 + y1) - b.s.a.y) / std::max(1.0, b.s.b.y - b.s.a.y) : -1; };
	for (const Bar& b : P.bars) for (size_t k = 0; k + 1 < sys.size(); k++) if (at(b, k) >= 0 && at(b, k + 1) >= 0) { const size_t o = sys[k + 1], f = sys[k]; for (size_t& g : sys) if (g == o) g = f; }
	// (coloana plină, la același loc pe fiecare portativ al sistemului, e o bară)
	for (const Full& f : full) {
		const size_t many = (size_t)std::count(sys.begin(), sys.end(), sys[f.k]);
		size_t same = 0; bool had = false;
		for (size_t q = 0; q < sys.size(); q++) if (sys[q] == sys[f.k]) {
			same += std::any_of(full.begin(), full.end(), [&](const Full& o) { return o.k == q && std::abs(o.x - f.x) <= 0.3 * S; }) || std::any_of(P.bars.begin(), P.bars.end(), [&](const Bar& o) { return at(o, q) >= 0 && std::fabs(at(o, q) - f.x) <= 0.3 * S; });
			had = had || (q == f.k && std::any_of(P.bars.begin(), P.bars.end(), [&](const Bar& o) { return at(o, q) >= 0 && std::fabs(at(o, q) - f.x) <= 0.5 * S; }));
		}
		if (had || many < 2 || same < many) continue;
		Seg g; g.a = {(double)f.x, P.staves[f.k].yAt(0, f.x)}; g.b = {(double)f.x, f.end}; g.len = f.end - g.a.y; g.w = f.t; g.ang = P.cal.stemAng;
		P.bars.push_back(Bar{g});
	}
	const size_t seen = P.bars.size();
	for (size_t k = 0; k < sys.size(); k++) for (size_t b = 0; b < seen; b++) {
		const Bar o = P.bars[b];
		double from = -1;
		for (size_t q = 0; q < sys.size() && from < 0; q++) if (q != k && sys[q] == sys[k]) from = at(o, q);
		if (o.thick || from < 0) continue;
		bool had = false;
		for (const Bar& z : P.bars) { const double x = at(z, k); had = had || (x >= 0 && std::fabs(x - from) <= 0.7 * S); }
		if (had) continue;
		for (int x = (int)(from - 0.4 * S); x <= from + 0.4 * S; x++) {
			int z = x;
			while (z < P.W && solid(z, P.staves[k].yAt(0, z), P.staves[k].yAt(4, z))) z++;
			if (z - x < 0.75 * w || z - x > 0.33 * S) { x = std::max(x, z); continue; }
			const int m = (x + z - 1) / 2; const double a = P.staves[k].yAt(0, m), e = P.staves[k].yAt(4, m);
			double end = e;
			if (k + 1 < P.staves.size() && solid(m, e, P.staves[k + 1].yAt(0, m))) end = P.staves[k + 1].yAt(4, m);
			if (solid(m, a - 0.6 * S, a) || (end == e && solid(m, e, e + 0.6 * S))) break;
			Seg g; g.a = {(double)m, a}; g.b = {(double)m, end}; g.len = end - a; g.w = z - x; g.ang = P.cal.stemAng;
			P.bars.push_back(Bar{g});
			break;
		}
	}
}

void findSymbols(Page& P) {
	const double S = P.cal.S, w = P.cal.w;
	if (P.staves.empty()) return;
	// unghiul tijelor scribului: fâșiile lungi și drepte ale paginii
	std::vector<double> angs, dev;
	for (const Seg& s : P.segs) if (s.len >= 2.5 * S && s.rms <= 0.6 * w) angs.push_back(s.ang);
	double phi = median(angs);
	for (double a : angs) dev.push_back(std::fabs(a - phi));
	double tol = std::max(3.5 * 1.4826 * median(dev), 5 * PI / 180);
	P.cal.stemAng = phi; P.cal.stemTol = tol;
	// capetele: pline din DT, goale din cavități; un cap găsit de ambele rămâne o dată
	std::vector<Head> full, hol;
	filledHeads(P, full);
	if (const size_t nw = wedgeHeads(P, full)) wedgeStems(P, std::vector<Head>(full.end() - (long)nw, full.end()), phi, tol);
	hollowHeads(P, P.closed, 0, hol);
	std::vector<Head> whole; // (pagina gravată: golurile notelor întregi dintre rânduri; le judecă ringAlone, după profilul capetelor)
	if (P.engraved) hollowHeads(P, P.ink, 2, whole);
	std::vector<uint8_t> dropF(full.size(), 0), dropH(hol.size(), 0);
	for (size_t j = 0; j < hol.size(); j++) for (size_t i = 0; i < full.size(); i++) {
		if (dropF[i] || norm(full[i].c - hol[j].c) > 0.5 * S) continue;
		if (hol[j].area >= 0.1 * S * S) dropF[i] = 1; else dropH[j] = 1;
	}
	// (hârtia prinsă între două capete pline stivuite și tijă nu e un cap gol)
	auto piled = [&](const Head& a, const Head& b) {
		const Pt v = b.c - a.c;
		const double n = std::fabs(dot(v, P.n0));
		return n >= 0.65 * S && n <= 1.3 * S && std::fabs(dot(v, P.d0)) <= 0.35 * S;
	};
	for (size_t j = 0; j < hol.size(); j++) if (!dropH[j] && hol[j].area < 0.15 * S * S) for (size_t a = 0; a < full.size(); a++) for (size_t b = a + 1; b < full.size(); b++)
		if (norm(full[a].c - hol[j].c) <= S && norm(full[b].c - hol[j].c) <= S && piled(full[a], full[b])) dropH[j] = 1;
	std::vector<Head> heads;
	// acordul: capete la fel de groase, stivuite la un spațiu unul de altul pe direcția tijelor (terța le lipește într-o pată)
	for (size_t i = 0; i < full.size(); i++) if (full[i].stack && full[i].peak >= 0.35 * S)
		for (size_t j = 0; j < full.size() && full[i].weak; j++) if (j != i && std::min(full[i].peak, full[j].peak) >= 0.8 * std::max(full[i].peak, full[j].peak) && (full[j].stack || !full[j].weak) && piled(full[i], full[j])) full[i].weak = false;
	for (size_t i = 0; i < full.size(); i++) if (!dropF[i] && !full[i].weak) heads.push_back(full[i]);
	for (size_t j = 0; j < hol.size(); j++) if (!dropH[j]) heads.push_back(hol[j]);
	for (Head& h : heads) if (!h.hollow) splitCavity(P, h);
	std::vector<int> segDir, headOf;
	std::vector<Head> pileW; // (golurile care arată a notă întreagă în felia lor: vecinele din acord)
	std::vector<std::vector<int>> segHeads;
	auto associate = [&](const std::vector<Head>& heads) {
		Grid hg(S, P.W, P.H);
		for (int i = 0; i < (int)heads.size(); i++) hg.add(heads[i].c, i);
		// tije: fâșie în unghiul scribului cu cap la un capăt, de partea convenției, lipit sau desprins (≤ 1.3 S dincolo de
		// capăt); un cap alege întâi o fâșie de cel puțin 1½ S și un capăt apropiat (o tijă poate fi oricât de scurtă, dar cea
		// scurtă rămâne provizorie până o leagă o grindă)
		struct L { int s, h, end; double cost; };
		std::vector<L> links;
		for (int si = 0; si < (int)P.segs.size(); si++) {
			const Seg& s = P.segs[si];
			if (std::fabs(s.ang - phi) > tol || s.rms > 0.6 * w) continue;
			Pt u = (s.b - s.a) * (1 / norm(s.b - s.a));
			const double pri = s.len < 1.5 * S ? 1e3 : 0;
			hg.near((s.a + s.b) * 0.5, s.len / 2 + 2 * S, [&](int hi) {
				Pt v = heads[hi].c - s.a;
				double t = dot(v, u), l = -cross(u, v);
				double g1 = t - s.len, g0 = -t;
				if (g1 >= -0.35 * S && g1 <= 1.3 * S && l >= -1.0 * S && l <= 0.15 * S) links.push_back({si, hi, +1, pri + (g1 > 0.8 * S ? 1e4 : 0) + norm(heads[hi].c - s.b)});
				else if (g0 >= -0.35 * S && g0 <= 1.3 * S && l >= -0.15 * S && l <= 1.0 * S) links.push_back({si, hi, -1, pri + (g0 > 0.8 * S ? 1e4 : 0) + norm(heads[hi].c - s.a)});
			});
		}
		std::sort(links.begin(), links.end(), [](const L& a, const L& b) { return a.cost < b.cost || (a.cost == b.cost && (a.s < b.s || (a.s == b.s && a.h < b.h))); });
		segDir.assign(P.segs.size(), 0); headOf.assign(heads.size(), -1);
		segHeads.assign(P.segs.size(), {});
		for (const L& k : links) {
			if (headOf[k.h] >= 0 || (segDir[k.s] && segDir[k.s] != k.end)) continue;
			headOf[k.h] = k.s; segDir[k.s] = k.end; segHeads[k.s].push_back(k.h);
		}
		// acordul: capetele înșirate de-a lungul tijei, fiecare la ≤ 1.3 S de un cap deja legat
		for (int si = 0; si < (int)P.segs.size(); si++) {
			if (!segDir[si]) continue;
			const Seg& s = P.segs[si];
			Pt u = (s.b - s.a) * (1 / norm(s.b - s.a));
			for (bool grew = true; grew;) {
				grew = false;
				hg.near((s.a + s.b) * 0.5, s.len / 2 + 4 * S, [&](int hi) {
					if (headOf[hi] >= 0) return;
					Pt v = heads[hi].c - s.a;
					double t = dot(v, u), l = -cross(u, v);
					if (std::fabs(l) > 1.0 * S) return;
					if (segDir[si] > 0 ? t < 0.5 * s.len : t > 0.5 * s.len) return;
					for (int k : segHeads[si]) if (std::fabs(t - dot(heads[k].c - s.a, u)) <= 1.3 * S) { headOf[hi] = si; segHeads[si].push_back(hi); grew = true; return; }
				});
			}
		}
	};
	// trecerea 1 → profilul capetelor scribului (vârful DT și semiaxa mare ale capetelor pline legate de tije); trecerea
	// 2: doar capetele care seamănă cu ale lui (pline: vârf ≥ ¾ din al lui; goale: cavitate cel mult cât capul lui și nu
	// alungită ca golul dintre două grinzi — ori, dacă e o fantă, cu inelul ei exact cât un cap plin al lui: doimea tipărită). Capetele slabe nu se leagă aici: doar la rădăcina unei tije dovedite de grindă.
	// bemolul: un gol cu trăsătura lui proprie, care urcă din partea stângă a inelului cel puțin 1¼ S (tija unei note ar coborî
	// de acolo); tija de la dreapta e a vecinului din armură. Capul gol nu are așa ceva
	auto flat = [&](const Head& h) {
		if (!h.hollow || h.area < 0.05 * S * S) return false;
		const Pt v = P.n0 * -std::cos(phi) + P.d0 * -std::sin(phi);
		auto inkAt = [&](Pt q) { const int x = (int)std::lround(q.x), y = (int)std::lround(q.y); return x >= 0 && y >= 0 && x < P.W && y < P.H && (P.ink[(size_t)y * P.W + x] || P.closed[(size_t)y * P.W + x]); };
		for (double off = 0.15 * S; off <= 0.9 * S; off += 0.5) {
			int miss = 0, all = 0;
			for (double t = 0; t <= 1.4 * S; t += 0.5, all++) miss += !inkAt(h.c - P.d0 * off + v * t);
			if (miss <= 0.08 * all) return true;
		}
		return false;
	};
	associate(heads);
	{
		std::vector<Head> keep;
		for (size_t i = 0; i < heads.size(); i++) if (!((headOf[i] < 0 || segDir[(size_t)headOf[i]] > 0) && flat(heads[i])) && !(heads[i].hollow && !heads[i].stack && !(heads[i].a > 1.8 * heads[i].b && std::fabs(std::cos(heads[i].ang) * P.d0.x + std::sin(heads[i].ang) * P.d0.y) > 0.5) && [&] { const int z = signAt(P, heads[i].c); return z > 0 && (headOf[i] < 0 || P.segs[(size_t)headOf[i]].len <= 2.9 * S); }())) keep.push_back(heads[i]);
		if (keep.size() < heads.size()) { heads.swap(keep); associate(heads); }
	}
	std::vector<double> pk1, ax1, bx1;
	for (int i = 0; i < (int)heads.size(); i++) if (headOf[i] >= 0 && !heads[i].hollow) pk1.push_back(heads[i].peak);
	int solo = 0; // (capetele din acorduri sunt tăiate la felia lor: axele profilului sunt ale capetelor singure, dacă pagina are)
	auto whole1 = [&](const Head& h) { return !h.stack && h.peak >= 0.8 * median(pk1); };
	for (int i = 0; i < (int)heads.size(); i++) solo += headOf[i] >= 0 && !heads[i].hollow && whole1(heads[i]);
	for (int i = 0; i < (int)heads.size(); i++) if (headOf[i] >= 0 && !heads[i].hollow && (solo < 3 || !heads[i].stack)) { ax1.push_back(heads[i].a); bx1.push_back(heads[i].b); }
	const double headR = median(pk1), headA = median(ax1), headB = median(bx1);
	// capul gol lipit de un rând: gaura și inelul ei fac împreună capul plin al paginii (aceeași elipsă, cerneală până la
	// margine), iar de jur împrejur e hârtie — nu bucla unei chei, a unui steag ori a unui semn
	if (solo >= 3) {
		std::vector<double> an; // (înclinarea capetelor singure)
		for (int i = 0; i < (int)heads.size(); i++) if (headOf[i] >= 0 && !heads[i].hollow && !heads[i].stack) an.push_back(std::remainder(heads[i].ang, PI));
		const double cs = std::cos(median(an)), sn = std::sin(median(an));
		Mask on = P.closed;
		for (size_t i = 0; i < on.size(); i++) on[i] |= P.ink[i];
		// gaura și inelul ei fac împreună capul paginii (aceeași elipsă, cerneală până la margine), iar la stânga și la dreapta
		// lui e hârtie (deasupra și dedesubt pot sta celelalte capete ale acordului)
		// (bucla unui steag: un inel lipit de capătul unei tije, pe partea pe care nu stă niciodată un cap)
		auto loop = [&](const Head& h) {
			bool bad = false;
			for (const Seg& g : P.segs) if (g.len >= 1.5 * S) {
				const Pt u = (g.b - g.a) * (1 / g.len), v = h.c - g.a;
				const double t = dot(v, u), l = -cross(u, v);
				const bool low = std::fabs(t - g.len) <= S, top = std::fabs(t) <= S;
				if ((low && l >= -S && l < -0.15 * S) || (top && l > 0.15 * S && l <= S)) return false;
				if ((low && l > 0.15 * S && l <= S) || (top && l < -0.15 * S && l >= -S)) bad = true;
			}
			return bad;
		};
		auto fits = [&](const Head& h) {
			int in = 0, paper = 0, out = 0, ink = 0;
			for (int y = (int)(h.c.y - 1.3 * S); y <= h.c.y + 1.3 * S; y++) for (int x = (int)(h.c.x - 1.3 * S); x <= h.c.x + 1.3 * S; x++) if (x >= 0 && y >= 0 && x < P.W && y < P.H) {
				const double u = ((x - h.c.x) * cs + (y - h.c.y) * sn) / headA, v = ((y - h.c.y) * cs - (x - h.c.x) * sn) / headB, z = std::sqrt(u * u + v * v);
				const size_t i = (size_t)y * P.W + x;
				if (z <= 0.9) { in++; paper += !on[i]; }
				else if (z >= 1.15 && z <= 1.5 && std::fabs(dot(Pt{x - h.c.x, y - h.c.y}, P.n0)) <= 0.35 * S) { out++; ink += P.closed[i]; }
			}
			return paper - h.area <= 0.08 * in && h.area <= 0.75 * in && ink <= 0.35 * out;
		};
		std::vector<Head> more;
		for (const Head& h : hol) if (h.a <= 0.85 * headA) more.push_back(h); // (cavitatea prea mare s-a unit cu hârtia de lângă ea: rândul o închide)
		const size_t had = more.size();
		hollowHeads(P, on, 1, more);
		for (size_t q = 0; q < more.size(); q++) {
			Head& h = more[q];
			h.sure = (fits(h) && !loop(h)) || (q >= had && (wholeRing(P, on, h) > 0 || [&] { Head z = h; return soloRing(P, on, z) > 0; }()));
			if (q < had) { if (h.sure) for (Head& o : heads) if (o.hollow && norm(o.c - h.c) < 1) o.sure = true; continue; }
			if (!h.sure) continue;
			heads.erase(std::remove_if(heads.begin(), heads.end(), [&](const Head& o) { return norm(o.c - h.c) <= 0.5 * S; }), heads.end());
			heads.push_back(h);
		}
		associate(heads);
	}
	if (!pk1.empty()) {
		std::vector<Head> keep;
		// (inelul singur, fără tijă, e o notă întreagă oricât de mare față de capetele pline)
		for (size_t i = 0; i < heads.size(); i++) if (Head z = heads[i]; z.hollow && headOf[i] < 0 && soloRing(P, P.closed, z) > 0) heads[i].sure = true;
		for (const Head& h : heads) if (h.sure || (h.hollow ? ((h.a <= 0.85 * headA && h.a <= 2.5 * h.b) || (h.a <= 0.95 * headA && std::fabs(h.b + h.ring - headB) <= 0.25 * headB)) : h.peak >= 0.75 * headR)) keep.push_back(h);
		heads.swap(keep);
		associate(heads);
		// (doimea dintre două rânduri: golul ei are rândurile drept tavan și podea, deci lipsește din cerneala fără rânduri;
		// intră doar fanta al cărei inel e cât un cap plin al paginii și care stă la capătul unei tije)
		const size_t n0 = heads.size();
		for (const Head& h : whole) {
			bool known = h.area < 0.1 * S * S || h.a < 2.2 * h.b || h.a < 0.7 * headA || h.a > 0.95 * headA || std::fabs(h.b + h.ring - headB) > 0.25 * headB || flat(h);
			for (size_t i = 0; i < n0; i++) known = known || norm(heads[i].c - h.c) <= 0.5 * S;
			if (!known) heads.push_back(h);
		}
		if (heads.size() > n0) {
			const std::vector<std::vector<int>> had = segHeads;
			associate(heads);
			std::vector<Head> on;
			// (o fâșie care avea deja capul ei nu primește încă unul de alt fel: doar treapta vecină a aceluiași acord gol)
			auto fits = [&](size_t i) {
				if (headOf[i] < 0) return false;
				const auto& hs = had[(size_t)headOf[i]];
				return hs.empty() || std::any_of(hs.begin(), hs.end(), [&](int h) { return heads[(size_t)h].hollow && piled(heads[(size_t)h], heads[i]); });
			};
			for (size_t i = 0; i < heads.size(); i++) if (i < n0 || fits(i)) on.push_back(heads[i]);
			if (on.size() < heads.size()) { heads.swap(on); associate(heads); }
		}
	}
	for (int si = 0; si < (int)P.segs.size(); si++) if (!segHeads[si].empty()) P.cal.nHeadStems++;
	auto clean = [&](const Seg& s) { return std::fabs(s.ang - phi) <= tol && s.rms <= 0.6 * w; };
	// capul ca pată de cerneală la un capăt de fâșie (liniuța, capul desprins, capul mâzgălit): cerneala închisă de lângă
	// capăt (≤ 0.9 S, în afara fâșiei), crescută până la 1.6 S de el, de partea convenției. Strict (capul unei fâșii fără
	// altă dovadă): pata e închisă în fereastră, are masă de trăsătură și e o liniuță compactă (¼–0.8 S). Ancorat (tija e
	// dovedită de o grindă): ajunge cerneala de lângă rădăcină (crescută până la S).
	const int RB = (int)std::ceil(1.6 * S), sideB = 2 * RB + 1;
	std::vector<int> visB((size_t)sideB * sideB, 0), qd;
	int stampB = 0;
	// creșterea petei de la capătul unei fâșii: cerneala închisă de lângă capăt (≤ 0.9 S, în afara fâșiei), crescută până la
	// 1.6 S (strict) ori S; întoarce deschiderea (a ieșit din fereastră) și cea mai mare distanță la marginea cernelii
	auto grow = [&](const Seg& s, int end, bool strict, Mom& m, double& dcMax) {
		const int W = P.W, H = P.H;
		Pt u = (s.b - s.a) * (1 / norm(s.b - s.a)), E = end > 0 ? s.b : s.a;
		const double cap = 0.5 * s.w + 0.5 * w;
		auto inCap = [&](Pt p) { double t = std::max(0.0, std::min(s.len, dot(p - s.a, u))); return norm(s.a + u * t - p) <= cap; };
		int ex = (int)std::lround(E.x), ey = (int)std::lround(E.y);
		stampB++;
		qd.clear();
		for (int dy = -RB; dy <= RB; dy++) for (int dx = -RB; dx <= RB; dx++) {
			int x = ex + dx, y = ey + dy;
			if (x < 0 || y < 0 || x >= W || y >= H || !P.closed[(size_t)y * W + x]) continue;
			Pt p{(double)x, (double)y};
			if (norm(p - E) > 0.9 * S || inCap(p)) continue;
			visB[(size_t)(dy + RB) * sideB + dx + RB] = stampB;
			qd.push_back((dy + RB) * sideB + dx + RB);
		}
		// (pata e o singură bucată de cerneală: dintre cele de lângă capăt, cea mai apropiată cu masa unei trăsături — nu și
		// coada unui legato ori un punct care trec pe acolo)
		std::vector<int> seeds;
		seeds.swap(qd);
		for (int i : seeds) visB[(size_t)i] = 0;
		bool open = true, got = false;
		double bd = 1e18;
		Mom bm;
		dcMax = 0;
		for (int sd : seeds) {
			if (visB[(size_t)sd] == stampB) continue;
			visB[(size_t)sd] = stampB;
			qd.assign(1, sd);
			bool op = false;
			double dc = 0, near = 1e18;
			Mom q;
			for (size_t h = 0; h < qd.size(); h++) {
				int lx = qd[h] % sideB, ly = qd[h] / sideB;
				q.add(ex + lx - RB, ey + ly - RB);
				near = std::min(near, norm(Pt{(double)(ex + lx - RB), (double)(ey + ly - RB)} - E));
				dc = std::max(dc, (double)P.dc[(size_t)(ey + ly - RB) * W + ex + lx - RB]);
				for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
					int nx = lx + dx, ny = ly + dy, x = ex + nx - RB, y = ey + ny - RB;
					if (nx < 0 || ny < 0 || nx >= sideB || ny >= sideB) { op = true; continue; }
					if (x < 0 || y < 0 || x >= W || y >= H || visB[(size_t)ny * sideB + nx] == stampB || !P.closed[(size_t)y * W + x]) continue;
					Pt p{(double)x, (double)y};
					if (inCap(p)) continue;
					if (norm(p - E) > (strict ? 1.6 : 1.0) * S) { op = true; continue; }
					visB[(size_t)ny * sideB + nx] = stampB;
					qd.push_back(ny * sideB + nx);
				}
			}
			const bool full = q.n >= 0.25 * S * w;
			if (strict) { bm.add(q); open = seeds.empty() || (got && open) || op; got = true; dcMax = std::max(dcMax, dc); } // (fără altă dovadă: tot ce stă lângă capăt)
			else if (full > got || (full == got && near < bd)) { got = full; bd = near; bm = q; open = op; dcMax = dc; }
		}
		m = bm;
		return open;
	};
	// cârligul de la un capăt: cerneala închisă în 1.6 S, o trăsătură de pix (aria cel mult de trei ori pixul pe lungimea ei,
	// fără grosimea unui cap plin), în dreapta fâșiei (spre +d0), atârnând spre celălalt capăt
	auto hookAt = [&](const Seg& sg, int end) {
		Mom m; double dm, q1, q2; Pt qa;
		const bool op = grow(sg, end, true, m, dm);
		if (op || m.n < 0.25 * S * w || dm >= headR) return false;
		m.pca(q1, q2, qa);
		const Pt E = end > 0 ? sg.b : sg.a, c = m.mean();
		return m.n <= 3 * w * std::sqrt(3.0) * 2 * std::sqrt(q1) && dot(c - E, (sg.a + sg.b) * 0.5 - E) >= 0 && dot(c - E, P.d0) >= 0.2 * S;
	};
	auto blobAt = [&](const Seg& s, int end, bool strict, Head& hd, bool* opened = nullptr) {
		Mom m; double dcMax;
		const bool open = grow(s, end, strict, m, dcMax);
		const Pt u = (s.b - s.a) * (1 / norm(s.b - s.a)), E = end > 0 ? s.b : s.a;
		if (opened) *opened = open;
		if ((strict && open) || m.n < 0.25 * S * w) return false;
		double q1, q2; Pt qa;
		m.pca(q1, q2, qa);
		if (2 * std::sqrt(q1) < 0.25 * S || 2 * std::sqrt(q1) > (strict ? 0.8 : 1.25) * S || needle(q1, q2, qa, u)) return false;
		Pt c = m.mean(), v = c - s.a;
		double t = dot(v, u), l = -cross(u, v);
		bool ok = end > 0 ? (t - s.len >= -0.6 * S && t - s.len <= 1.3 * S && l <= 0.15 * S && l >= -1.0 * S)
		                  : (t >= -1.3 * S && t <= 0.6 * S && l >= -0.15 * S && l <= 1.0 * S);
		if (!ok || norm(c - E) < 0.15 * S) return false;
		hd = Head();
		hd.c = c; hd.a = 2 * std::sqrt(q1); hd.b = 2 * std::sqrt(q2); hd.ang = std::atan2(qa.y, qa.x); hd.area = m.n; hd.dash = true;
		return true;
	};
	// capul desprins al unei tije dovedite de grindă: cea mai apropiată cerneală dincolo de rădăcină (≤ 1.6 S, în conul
	// tijei), componenta ei închisă în 2.4 S, compactă (¼–1 S), de partea convenției — liniuța scrisă departe de tijă
	const int RF = (int)std::ceil(2.4 * S), sideF = 2 * RF + 1;
	std::vector<int> visF((size_t)sideF * sideF, 0);
	int stampF = 0;
	auto farBlob = [&](const Seg& s, int end, Head& hd, bool proven = false) { // (proven: tija ținută de o grindă — capul poate sta de oricare parte)
		const int W = P.W, H = P.H;
		const Pt u = (s.b - s.a) * (1 / norm(s.b - s.a)), E = end > 0 ? s.b : s.a, uo = u * (double)end;
		const double cap = 0.5 * s.w + 0.5 * w, reach = 1.6 * S;
		auto inCap = [&](Pt p) { double t = std::max(0.0, std::min(s.len, dot(p - s.a, u))); return norm(s.a + u * t - p) <= cap; };
		const int ex = (int)std::lround(E.x), ey = (int)std::lround(E.y);
		int bx = 0, by = 0; double bd = 1e18;
		const int R0 = (int)std::ceil(reach);
		for (int dy = -R0; dy <= R0; dy++) for (int dx = -R0; dx <= R0; dx++) {
			int x = ex + dx, y = ey + dy;
			if (x < 0 || y < 0 || x >= W || y >= H || !P.closed[(size_t)y * W + x]) continue;
			Pt p{(double)x, (double)y};
			double d = norm(p - E);
			if (d > reach || d >= bd || inCap(p) || dot(p - E, uo) < -0.25 * S) continue;
			bd = d; bx = dx; by = dy;
		}
		if (bd > reach) return false;
		stampF++;
		std::vector<int> q{(by + RF) * sideF + bx + RF};
		visF[(size_t)q[0]] = stampF;
		Mom m;
		for (size_t h = 0; h < q.size(); h++) {
			int lx = q[h] % sideF, ly = q[h] / sideF;
			m.add(ex + lx - RF, ey + ly - RF);
			for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
				int nx = lx + dx, ny = ly + dy, x = ex + nx - RF, y = ey + ny - RF;
				if (nx < 0 || ny < 0 || nx >= sideF || ny >= sideF) return false;
				if (x < 0 || y < 0 || x >= W || y >= H || visF[(size_t)ny * sideF + nx] == stampF || !P.closed[(size_t)y * W + x]) continue;
				Pt p{(double)x, (double)y};
				if (inCap(p)) return false; // legată de tijă: nu e desprinsă (a văzut-o pata de lângă rădăcină)
				if (norm(p - E) > 2.4 * S) return false;
				visF[(size_t)ny * sideF + nx] = stampF;
				q.push_back(ny * sideF + nx);
			}
		}
		if (m.n < 0.25 * S * w) return false;
		double q1, q2; Pt qa;
		m.pca(q1, q2, qa);
		if (2 * std::sqrt(q1) < 0.25 * S || 2 * std::sqrt(q1) > 1.0 * S || needle(q1, q2, qa, u)) return false;
		const Pt c = m.mean(), v = c - s.a;
		const double t = dot(v, u), l = -cross(u, v), along = end > 0 ? t - s.len : -t;
		const bool side = proven ? std::fabs(l) <= S : end > 0 ? (l >= -1.0 * S && l <= 0.15 * S) : (l >= -0.15 * S && l <= 1.0 * S);
		if (along < -0.6 * S || along > reach + 0.5 * S || !side) return false;
		hd = Head();
		hd.c = c; hd.a = 2 * std::sqrt(q1); hd.b = 2 * std::sqrt(q2); hd.ang = std::atan2(qa.y, qa.x); hd.area = m.n; hd.dash = true;
		return true;
	};
	// capul-liniuță al unei fâșii lungi fără cap: o pată strictă la exact un capăt
	for (int si = 0; si < (int)P.segs.size(); si++) {
		const Seg& s = P.segs[si];
		if (!segHeads[si].empty() || s.len < 1.5 * S || !clean(s)) continue;
		Head h0, h1;
		bool e0 = blobAt(s, -1, true, h0), e1 = blobAt(s, +1, true, h1);
		if (e0 == e1) continue;
		headOf.push_back(si); segDir[si] = e0 ? -1 : +1; segHeads[si].push_back((int)heads.size());
		heads.push_back(e0 ? h0 : h1);
	}
	// scribul care desparte capul de tijă: liniuța compactă, închisă, dincolo de exact un capăt al unei fâșii lungi fără cap
	// (≤ 1.6 S de el). Profilul paginii o cere: asemenea fâșii sunt cel puțin un sfert din tijele cu cap ale paginii — un
	// scrib care lipește capul de tijă nu le are decât întâmplător, iar atunci nu se citesc
	{
		std::vector<std::pair<int, Head>> fd;
		std::vector<int> fdEnd;
		for (int si = 0; si < (int)P.segs.size(); si++) {
			const Seg& s = P.segs[si];
			if (!segHeads[si].empty() || s.len < 1.5 * S || !clean(s)) continue;
			Head h0, h1;
			bool e0 = farBlob(s, -1, h0), e1 = farBlob(s, +1, h1);
			if (e0 == e1) continue;
			fd.push_back({si, e0 ? h0 : h1}); fdEnd.push_back(e0 ? -1 : +1);
		}
		if (fd.size() >= 8 && 4 * fd.size() >= (size_t)P.cal.nHeadStems) for (size_t k = 0; k < fd.size(); k++) {
			const int si = fd[k].first;
			headOf.push_back(si); segDir[si] = fdEnd[k]; segHeads[si].push_back((int)heads.size());
			heads.push_back(fd[k].second);
		}
	}
	// profilul capului scribului, măsurat pe tijele cu un singur cap: unde stă capul față de rădăcină (dincolo de ea, de-a
	// lungul tijei, și lateral, în convenția sensului) și cât e de mare. O fâșie lungă fără cap primește capul dacă pata de
	// la exact unul dintre capete (crescută ca la o tijă ancorată) cade în profil: la ≤ 0.3 S de locul median, ambele
	// semiaxe între ½ și de două ori cele mediane (o linie suplimentară e prea subțire, o grindă prea lungă)
	std::vector<uint8_t> hooked(P.segs.size(), 0); // (fâșiile dovedite de steag: nu sunt provizorii)
	{
		auto offs = [&](const Seg& sg, int end, Pt c, double& along, double& side) {
			Pt u = (sg.b - sg.a) * (1 / norm(sg.b - sg.a)), v = c - sg.a;
			double t = dot(v, u), l = -cross(u, v);
			along = end > 0 ? t - sg.len : -t;
			side = end > 0 ? l : -l;
		};
		std::vector<double> pa, ps, pz, pb;
		for (int i = 0; i < (int)heads.size(); i++) {
			const int si = headOf[i];
			if (si < 0 || segHeads[si].size() != 1 || P.segs[si].len < 1.5 * S) continue;
			double a, b;
			offs(P.segs[si], segDir[si], heads[i].c, a, b);
			pa.push_back(a); ps.push_back(b); pz.push_back(heads[i].a); pb.push_back(heads[i].b);
		}
		if (pa.size() >= 8) {
			const double ma = median(pa), ms = median(ps), mz = median(pz), mb = median(pb);
			for (int si = 0; si < (int)P.segs.size(); si++) {
				const Seg& sg = P.segs[si];
				if (!segHeads[si].empty() || sg.len < 1.5 * S || !clean(sg)) continue;
				Head hh[2];
				int fit = 0, which = 0;
				for (int k = 0; k < 2; k++) {
					const int end = k ? +1 : -1;
					if (!blobAt(sg, end, false, hh[k])) continue;
					double a, b;
					offs(sg, end, hh[k].c, a, b);
					if (std::fabs(a - ma) <= 0.3 * S && std::fabs(b - ms) <= 0.3 * S && hh[k].a >= 0.5 * mz && hh[k].a <= 3 * mz && hh[k].b >= 0.5 * mb && hh[k].b <= 2 * mb) { fit++; which = end; }
				}
				if (fit != 1) continue;
				headOf.push_back(si); segDir[si] = which; segHeads[si].push_back((int)heads.size());
				heads.push_back(hh[which > 0 ? 1 : 0]);
			}
			// (steagul ca dovadă) o fâșie curată de cel puțin S cu un cârlig la exact un capăt — închis în 1.6 S, o trăsătură de
			// pix (aria cel mult de trei ori pixul pe lungimea ei, fără grosimea unui cap plin), în dreapta fâșiei (spre +d0),
			// atârnând spre celălalt capăt — iar la celălalt capăt o pată în profilul capului: nota cu steag, chiar scurtă
			// (steagul îi ia din tijă). Capul citit la cârlig era steagul: tija se întoarce
			for (int si = 0; si < (int)P.segs.size(); si++) {
				const Seg& sg = P.segs[si];
				if (segHeads[si].size() > 1 || sg.len < S || !clean(sg)) continue;
				int hook = 0, nh = 0;
				for (int end : {-1, +1}) if (hookAt(sg, end)) { hook = end; nh++; }
				if (nh != 1) continue;
				const int oe = -hook;
				Head hq;
				bool fit = false;
				for (int t = 0; t < 3 && !fit; t++) { // (pata strictă, pata crescută, capul desprins: prima care cade în profil)
					double a, b;
					if (!(t < 2 ? blobAt(sg, oe, t == 0, hq) : farBlob(sg, oe, hq))) continue;
					offs(sg, oe, hq.c, a, b);
					fit = std::fabs(a - ma) <= 0.3 * S && std::fabs(b - ms) <= 0.3 * S && hq.a >= 0.5 * mz && hq.a <= 2 * mz && hq.b >= 0.5 * mb && hq.b <= 2 * mb;
				}
				if (!fit) continue;
				hooked[si] = 1;
				if (!segHeads[si].empty() && segDir[si] == oe) continue;
				if (!segHeads[si].empty()) headOf[segHeads[si][0]] = -1;
				segDir[si] = oe; segHeads[si] = {(int)heads.size()};
				headOf.push_back(si); heads.push_back(hq);
			}
		}
	}
	// tijele: fâșiile cu cap; cele scurte sunt provizorii: rămân doar dacă le leagă o grindă. Scurt = sub 0.6 din mediana
	// tijelor lungi ale scribului (≥ 1½ S), cel mult 1½ S: un scrib cu tije scurte le scurtează pe toate
	std::vector<double> lens;
	for (int si = 0; si < (int)P.segs.size(); si++) if (!segHeads[si].empty() && P.segs[si].len >= 1.5 * S) lens.push_back(P.segs[si].len);
	const double shortL = lens.size() >= 8 ? std::min(1.5 * S, 0.6 * median(lens)) : 1.5 * S;
	std::vector<int> stemOfSeg(P.segs.size(), -1), newId(heads.size(), -1);
	std::vector<uint8_t> prov;
	for (int si = 0; si < (int)P.segs.size(); si++) {
		if (segHeads[si].empty()) continue;
		Stem st;
		st.s = P.segs[si]; st.dir = segDir[si]; st.seg = si;
		st.tip = st.dir > 0 ? st.s.a : st.s.b;
		st.root = st.dir > 0 ? st.s.b : st.s.a;
		P.segs[si].used = 1;
		stemOfSeg[si] = (int)P.stems.size();
		P.stems.push_back(st);
		prov.push_back(st.s.len < shortL && !hooked[si]);
	}
	// golurile notelor întregi dintre rânduri: cele care nu sunt deja într-un cap; vecina la un spațiu = acord
	{
		std::vector<Head> all = whole, ring;
		for (const Head& h : heads) if (h.hollow) all.push_back(h);
		for (const Head& h : whole) {
			bool known = h.area < 0.1 * S * S, two = false;
			for (const Head& o : heads) known = known || norm(o.c - h.c) <= 0.5 * S;
			for (const Head& o : ring) known = known || norm(o.c - h.c) <= 0.5 * S;
			for (const Head& o : all) two = two || (o.area >= 0.1 * S * S && piled(h, o) && ringAlone(P, o, headA, true));
			if (!known && (ringAlone(P, h, headA) || (two && ringAlone(P, h, headA, true)))) ring.push_back(h);
		}
		for (const Head& h : ring) { heads.push_back(h); headOf.push_back(-1); newId.push_back(-1); }
		for (const Head& h : all) if (h.area >= 0.1 * S * S && ringAlone(P, h, headA, true)) pileW.push_back(h);
	}
	// capete acceptate: cele legate de o tijă; nota întreagă = cavitate fără tijă, mai lată decât înaltă, în portativ
	std::vector<double> peaks;
	for (int i = 0; i < (int)heads.size(); i++) {
		Head h = heads[i];
		// (capul prins ca pată la capătul tijei: cât un cap plin al scribului, nu o liniuță, poate fi tot o doime tăiată de linie)
		if (h.dash && !h.hollow && headB > 0 && h.a >= 0.75 * headA && h.b >= 0.75 * headB) splitCavity(P, h);
		if (headOf[i] >= 0) h.stem = stemOfSeg[headOf[i]];
		else if (h.hollow && h.area >= 0.1 * S * S && (ringAlone(P, h, headA) || (std::any_of(pileW.begin(), pileW.end(), [&](const Head& o) { return piled(h, o); }) && ringAlone(P, h, headA, true)))) { /* nota întreagă tipărită */ }
		else {
			if (!h.hollow || h.area < 0.1 * S * S) continue;
			bool inStaff = false;
			double ring = wholeRing(P, P.closed, h);
			if (tailed(P, h.c)) continue;
			wholeCentre(P, h);
			if (ring == 0) ring = soloRing(P, P.closed, h);
			const bool wide = std::fabs(std::cos(h.ang)) > std::cos(PI / 4);
			for (const Staff& st : P.staves) if (h.c.x >= st.x0 && h.c.x <= st.x1 && h.c.y >= st.yAt(0, h.c.x) - 2.5 * S && h.c.y <= st.yAt(4, h.c.x) + 2.5 * S) inStaff = true;
			if (!inStaff || (!wide && ring == 0)) continue;
			if (!wide) { h.ring = 0.25 * S; h.a = ring - h.ring; h.b = 0.5 * S - h.ring; h.ang = std::atan2(P.d0.y, P.d0.x); } // (cavitatea stă în picioare, capul e culcat)
			// (inelul notei întregi e închis: pe elipsa de lângă el, dincolo de cerneala inelului, cel mult o trăsătură îl atinge —
			// o legătură; diezul și becarul au cavitatea între trăsături care trec mai departe, în două ori patru direcții;
			// nota întreagă n-are tijă: nimic nu iese din inel pe direcția tijelor — doar linia suplimentară, lateral; bucla
			// unei cifre, gaura becarului au trăsătura care pleacă în sus ori în jos)
			int runs = 0, first = -1, prev = -1, vert = 0;
			for (int k = 0; k < 72; k++) {
				const double t = k * PI / 36, ca = std::cos(h.ang), sa = std::sin(h.ang);
				const double ex = (h.a + 2 * w) * std::cos(t), ey = (h.b + 2 * w) * std::sin(t);
				const int x = (int)std::lround(h.c.x + ex * ca - ey * sa), y = (int)std::lround(h.c.y + ex * sa + ey * ca);
				const int on = x >= 0 && y >= 0 && x < P.W && y < P.H && P.inkNL[(size_t)y * P.W + x];
				if (k == 0) first = on; else if (on && !prev) runs++;
				const Pt off{ex * ca - ey * sa, ex * sa + ey * ca};
				if (on && std::fabs(dot(off, P.d0)) <= 0.7 * norm(off)) { // (pe direcția tijelor, la ≥ 45° de rânduri, și continuă în afară
					const Pt q = h.c + off + P.n0 * (dot(off, P.n0) > 0 ? 0.5 * S : -0.5 * S); // încă ½ S pe normală: o tijă, nu o linie suplimentară tangentă)
					const int x2 = (int)std::lround(q.x), y2 = (int)std::lround(q.y);
					if (x2 >= 0 && y2 >= 0 && x2 < P.W && y2 < P.H && P.inkNL[(size_t)y2 * P.W + x2]) vert = 1;
				}
				prev = on;
			}
			if (prev && !first) runs++;
			if (runs == 0 && prev && first) runs = 1;
			if (ring == 0 && (runs >= 3 || vert)) continue;
		}
		if (!h.hollow && h.stem >= 0 && h.peak > 0) peaks.push_back(h.peak);
		newId[i] = (int)P.heads.size();
		if (h.stem >= 0) P.stems[h.stem].heads.push_back((int)P.heads.size());
		P.heads.push_back(h);
	}
	P.cal.headR = median(peaks);
	findBars(P);
	// grinzi: drumul de cerneală care pleacă din zona capătului liber al unei tije și ajunge, coloană cu coloană, la tija
	// vecină cu aceeași direcție (grila: t de-a lungul dintre tije × δ de-a lungul tijelor). Pe fiecare coloană drumul ia
	// rulajul de cerneală suprapus celui de dinainte; o trăsătură care îl taie (o tijă din mijloc) e traversată la
	// lățimea drumului; un gol mai scurt decât pixul se sare. Trasă gros sau dintr-o linie de pix, dreaptă sau curbă.
	// fâșiile curate fără cap intră în căutarea grinzilor ca tije provizorii, în ambele orientări: cercul cap → tijă → grindă
	// se rupe — grinda care le leagă vârful de vârful altei tije le dovedește, iar capul se caută abia apoi, la capătul opus
	const size_t nsHead = P.stems.size();
	{
		auto isBar = [&](const Seg& sg) { for (const Bar& b : P.bars) if (norm(b.s.a - sg.a) < 1 && norm(b.s.b - sg.b) < 1) return true; return false; };
		// portativul unui punct (cel mai apropiat centru) și prima tijă cu cap a fiecărui portativ: înaintea ei stau cheia,
		// armura, acolada — nicio grupă de note
		std::vector<double> firstX(P.staves.size(), 1e18);
		for (size_t i = 0; i < nsHead; i++) { const Pt c = (P.stems[i].s.a + P.stems[i].s.b) * 0.5; int k = staffOf(P, c); if (k >= 0) firstX[k] = std::min(firstX[k], c.x); }
		for (int si = 0; si < (int)P.segs.size(); si++) {
			const Seg& sg = P.segs[si];
			if (sg.used || !segHeads[si].empty() || !clean(sg) || sg.len < shortL || isBar(sg)) continue;
			const Pt c = (sg.a + sg.b) * 0.5;
			const int k = staffOf(P, c);
			if (k < 0 || c.x < firstX[k]) continue;
			for (int dir : {+1, -1}) {
				Stem st;
				st.s = sg; st.seg = si; st.dir = dir; st.tip = dir > 0 ? sg.a : sg.b; st.root = dir > 0 ? sg.b : sg.a;
				P.stems.push_back(st);
				prov.push_back(0);
			}
		}
	}
	// și tijele cu un singur cap plin, întoarse: cerneala de la rădăcină poate fi capătul grinzii care vine de la vârful
	// altei tije — drumul de cerneală dintre cele două vârfuri o dovedește, iar capul e atunci la celălalt capăt
	const size_t nsProv = P.stems.size();
	std::vector<int> flipOf;
	for (size_t i = 0; i < nsHead; i++) {
		if (P.stems[i].heads.size() != 1 || P.heads[P.stems[i].heads[0]].hollow) continue;
		Stem st = P.stems[i];
		st.dir = -st.dir; std::swap(st.tip, st.root); st.heads.clear();
		P.stems.push_back(st); prov.push_back(0); flipOf.push_back((int)i);
	}
	std::vector<int> ord(P.stems.size());
	for (size_t i = 0; i < ord.size(); i++) ord[i] = (int)i;
	std::sort(ord.begin(), ord.end(), [&](int a, int b) { return P.stems[a].tip.x < P.stems[b].tip.x; });
	for (size_t oi = 0; oi < ord.size(); oi++) {
		const Stem& A = P.stems[ord[oi]];
		int tries = 0;
		for (size_t oj = oi + 1; oj < ord.size() && tries < 3; oj++) {
			const Stem& B = P.stems[ord[oj]];
			double dx = B.tip.x - A.tip.x;
			if (dx > 7 * S) break;
			if (dx < 0.5 * S || B.dir != A.dir) continue;
			if ((ord[oi] >= (int)nsHead || ord[oj] >= (int)nsHead) && dx < S) continue; // tija dovedită doar de grindă: nu verticala vecină a unei alterații
			Pt dd = B.tip - A.tip;
			if (std::fabs(dot(dd, P.n0)) > 0.75 * std::fabs(dot(dd, P.d0)) + S) continue; // panta unei grinzi, nu alt portativ
			if (ord[oj] < (int)nsHead) tries++;
			const std::vector<Beam> got = beamsBetween(P, ord[oi], ord[oj]);
			P.beams.insert(P.beams.end(), got.begin(), got.end());
			if (!got.empty()) break;
		}
	}
	// capul la rădăcina unei tije dovedite de grindă: un cap rămas nelegat, un cap slab (miezul scurs pe tijă sau pe capul
	// vecin), pata de cerneală de lângă rădăcină, altfel liniuța desprinsă dincolo de ea
	auto rootHead = [&](const Seg& s, int rootEnd, Head& hd) { return blobAt(s, rootEnd, false, hd) || farBlob(s, rootEnd, hd, true); };
	// tijele provizorii fără cap rămân doar legate de o grindă într-o singură orientare și cu capul găsit la rădăcină;
	// celelalte ies, cu grinzile lor
	{
		const size_t ns0 = P.stems.size();
		std::vector<int> nbm(ns0, 0), sm(ns0, -1);
		for (const Beam& b : P.beams) { nbm[b.s1]++; nbm[b.s2]++; }
		std::vector<Head> got(ns0);
		std::vector<Stem> keep(P.stems.begin(), P.stems.begin() + nsHead);
		std::vector<uint8_t> pk(prov.begin(), prov.begin() + nsHead);
		for (size_t i = 0; i < nsHead; i++) sm[i] = (int)i;
		// (întoarcerea: grinda ține tija doar în orientarea întoarsă, iar la celălalt capăt e cerneala capului)
		for (size_t i = nsProv; i < ns0; i++) {
			const int o = flipOf[i - nsProv];
			if (!nbm[i] || nbm[o]) continue;
			Head hd;
			if (!blobAt(P.stems[i].s, P.stems[i].dir, false, hd)) continue;
			sm[i] = hd.stem = o;
			P.heads[keep[o].heads[0]] = hd;
			keep[o].dir = P.stems[i].dir; keep[o].tip = P.stems[i].tip; keep[o].root = P.stems[i].root;
		}
		for (size_t i = nsHead; i < nsProv; i++) {
			const size_t tw = nsHead + ((i - nsHead) ^ 1);
			if (!nbm[i] || nbm[tw]) continue;
			const Stem& st = P.stems[i];
			Head hd;
			if (!rootHead(st.s, st.dir, hd)) continue;
			bool other = false; // (cerneala capului altei tije: verticala unei alterații de lângă el)
			for (const Head& h : P.heads) other = other || (h.stem >= 0 && norm(h.c - hd.c) < 0.6 * S);
			if (other) continue;
			sm[i] = (int)keep.size();
			hd.stem = sm[i];
			keep.push_back(st);
			keep.back().heads.push_back((int)P.heads.size());
			P.heads.push_back(hd);
			pk.push_back(0);
			P.segs[st.seg].used = 1;
		}
		std::vector<Beam> bk;
		for (Beam b : P.beams) { if (sm[b.s1] < 0 || sm[b.s2] < 0) continue; b.s1 = sm[b.s1]; b.s2 = sm[b.s2]; bk.push_back(b); }
		P.beams.swap(bk); P.stems.swap(keep); prov.swap(pk);
	}
	// tija dovedită de grindă: o fâșie curată fără cap al cărei capăt stă pe banda unei grinzi (în interiorul ei, nu la
	// tijele care o țin) și care coboară de partea rădăcinilor acelor tije. Capul ei se caută la rădăcină: un cap rămas
	// nelegat, un cap slab (miezul scurs pe tijă sau pe capul vecin), altfel pata de cerneală de lângă rădăcină. Grinda
	// se împarte la ea, pe toate nivelurile perechii.
	{
		Grid sg(S, P.W, P.H);
		std::vector<int> cs;
		for (int si = 0; si < (int)P.segs.size(); si++) {
			const Seg& s = P.segs[si];
			if (s.used || !clean(s)) continue;
			sg.add(s.a, (int)cs.size()); sg.add(s.b, (int)cs.size());
			cs.push_back(si);
		}
		std::vector<uint8_t> segDone(cs.size(), 0);
		std::vector<std::vector<int>> cuts(P.beams.size());
		const size_t nb = P.beams.size();
		for (size_t bi = 0; bi < nb; bi++) {
			const Beam& bm = P.beams[bi];
			if (bm.level) continue;
			const Stem& A = P.stems[bm.s1];
			const Pt rd = (A.root - A.tip) * (1 / norm(A.root - A.tip));
			const int dirA = A.dir;
			for (size_t k = 1; k < bm.pts.size(); k++) {
				const Pt p0 = bm.pts[k - 1], p1 = bm.pts[k];
				sg.near((p0 + p1) * 0.5, norm(p1 - p0) / 2 + S, [&](int ci) {
					if (segDone[ci]) return;
					const Seg& s = P.segs[cs[ci]];
					for (int end : {-1, +1}) {
						const Pt E = end > 0 ? s.b : s.a, O = end > 0 ? s.a : s.b, d = p1 - p0, uo = (E - O) * (1 / norm(E - O));
						if (dot(O - E, rd) < 0.5 * s.len) continue;
						// axa fâșiei, prelungită dincolo de capăt, taie banda grinzii la cel mult 1.3 S (grinda poate sta desprinsă,
						// ca și capul; grinda însăși e deja dovedită de tijele ei)
						double den = cross(uo, d);
						if (std::fabs(den) < 1e-9) continue;
						double t = cross(p0 - E, uo) / den, g = cross(p0 - E, d) / den;
						if (t < 0 || t > 1 || g < -(0.5 * bm.t + w) || g > 1.3 * S) continue;
						Pt q = p0 + d * t;
						if (norm(q - bm.a) < 0.5 * S || norm(q - bm.b) < 0.5 * S) continue;
						const int rootEnd = -end;
						Head hd;
						if (!rootHead(s, rootEnd, hd)) continue;
						segDone[ci] = 1;
						P.segs[cs[ci]].used = 1;
						Stem st;
						st.s = s; st.seg = cs[ci]; st.dir = dirA; st.tip = E; st.root = O;
						hd.stem = (int)P.stems.size();
						st.heads.push_back((int)P.heads.size());
						P.heads.push_back(hd);
						P.stems.push_back(st);
						prov.push_back(0);
						cuts[bi].push_back(hd.stem);
						return;
					}
				});
			}
		}
		// tijele fără grindă, cu aceeași direcție, al căror vârf privește grinda de la cel mult 1.3 S: grinda desprinsă e a lor
		{
			std::vector<uint8_t> beamed(P.stems.size(), 0);
			for (size_t bi = 0; bi < nb; bi++) beamed[P.beams[bi].s1] = beamed[P.beams[bi].s2] = 1;
			for (size_t bi = 0; bi < nb; bi++) for (int c : cuts[bi]) beamed[c] = 1;
			const size_t ns0 = P.stems.size();
			for (size_t si = 0; si < ns0; si++) {
				if (beamed[si]) continue;
				const Stem& C = P.stems[si];
				const Pt uo = (C.tip - C.root) * (1 / norm(C.tip - C.root));
				int bestB = -1; double bestG = 1e18;
				for (size_t bi = 0; bi < nb; bi++) {
					const Beam& bm = P.beams[bi];
					if (bm.level || P.stems[bm.s1].dir != C.dir) continue;
					for (size_t k = 1; k < bm.pts.size(); k++) {
						const Pt p0 = bm.pts[k - 1], d = bm.pts[k] - p0;
						double den = cross(uo, d);
						if (std::fabs(den) < 1e-9) continue;
						double t = cross(p0 - C.tip, uo) / den, g = cross(p0 - C.tip, d) / den;
						if (t < 0 || t > 1 || g < -(0.5 * bm.t + w) || g > 1.3 * S) continue;
						Pt q = p0 + d * t;
						if (norm(q - bm.a) < 0.5 * S || norm(q - bm.b) < 0.5 * S) continue;
						if (g < bestG) { bestG = g; bestB = (int)bi; }
					}
				}
				if (bestB >= 0) { cuts[bestB].push_back((int)si); beamed[si] = 1; continue; }
			}
		}
		// împărțirea grinzilor: fiecare nivel al perechii (s1, s2) se taie la tijele noi, în ordinea lor pe grindă
		std::vector<Beam> out;
		for (size_t bi = 0; bi < nb; bi++) {
			const Beam& b0 = P.beams[bi];
			const std::vector<int>* cl = nullptr;
			for (size_t bj = 0; bj < nb; bj++) if (!cuts[bj].empty() && P.beams[bj].s1 == b0.s1 && P.beams[bj].s2 == b0.s2) cl = &cuts[bj];
			if (!cl) { out.push_back(b0); continue; }
			std::vector<std::pair<int, int>> mem;
			for (int c : *cl) {
				// indicele pe acest nivel: punctul polilinei cel mai apropiat de axa tijei noi
				const Stem& C = P.stems[c];
				Pt u = (C.root - C.tip) * (1 / norm(C.root - C.tip));
				int kb = 0; double bd = 1e18;
				for (size_t k = 0; k < b0.pts.size(); k++) { double dd = std::fabs(cross(u, b0.pts[k] - C.tip)); if (dd < bd) { bd = dd; kb = (int)k; } }
				mem.push_back({kb, c});
			}
			std::sort(mem.begin(), mem.end());
			int prevS = b0.s1, prevK = 0;
			for (size_t m = 0; m <= mem.size(); m++) {
				int nextS = m < mem.size() ? mem[m].second : b0.s2, nextK = m < mem.size() ? mem[m].first : (int)b0.pts.size() - 1;
				if (nextK <= prevK) { prevS = nextS; continue; }
				Beam b = b0;
				b.s1 = prevS; b.s2 = nextS;
				b.pts.assign(b0.pts.begin() + prevK, b0.pts.begin() + nextK + 1);
				b.a = b.pts.front(); b.b = b.pts.back();
				out.push_back(b);
				prevS = nextS; prevK = nextK;
			}
		}
		P.beams.swap(out);
	}
	// tija acordului tăiată de capetele ei: două fâșii cu cap, pe aceeași dreaptă, cu cerneală neîntreruptă de la una la alta,
	// sunt o singură tijă. Sensul: grinda stă la vârf; fără grindă, partea pe care stau capetele (stânga = tija în sus)
	for (bool more = true; more;) {
		more = false;
		for (size_t i = 0; i < P.stems.size() && !more; i++) for (size_t j = 0; j < P.stems.size() && !more; j++) {
			Stem &A = P.stems[i], &B = P.stems[j];
			if (i == j || A.heads.empty() || B.heads.empty() || dot(B.s.a - A.s.a, P.n0) <= 0 || std::fabs(dot(B.s.a - A.s.b, P.d0)) > w) continue;
			const Pt g = B.s.a - A.s.b;
			if (dot(g, P.n0) < -w || dot(g, P.n0) > S) continue;
			bool ba = false, bb = false;
			for (const Beam& b : P.beams) { ba = ba || b.s1 == (int)i || b.s2 == (int)i; bb = bb || b.s1 == (int)j || b.s2 == (int)j; }
			int left = 0, right = 0;
			const Pt u = (B.s.b - A.s.a) * (1 / norm(B.s.b - A.s.a));
			for (const Stem* t : {&A, &B}) for (int h : t->heads) (cross(u, P.heads[(size_t)h].c - A.s.a) > 0 ? left : right)++;
			const int dir = A.dir == B.dir ? A.dir : left && right ? 0 : left ? 1 : -1;
			if (!dir || (dir > 0 ? bb : ba) || (A.dir != B.dir && A.dir < 0)) continue; // (capete la ambele capete depărtate: două note)
			bool ink = true;
			for (double q = 0; q <= 1 && ink; q += 1 / std::max(1.0, 2 * norm(g))) {
				ink = false;
				for (int o = -1; o <= 1 && !ink; o++) ink = P.on(A.s.b + g * q + P.d0 * (double)o);
			}
			if (!ink) continue;
			Stem &K = dir > 0 ? A : B, &D = dir > 0 ? B : A; // rămâne cea cu vârful
			const int k = (int)(&K - P.stems.data());
			const Pt top = A.dir > 0 ? A.tip : A.s.a, low = B.dir < 0 ? B.tip : B.s.b;
			K.s.a = top; K.s.b = low; K.s.len = norm(low - top); K.dir = dir; K.tip = dir > 0 ? top : low; K.root = dir > 0 ? low : top;
			for (int h : D.heads) { P.heads[(size_t)h].stem = k; K.heads.push_back(h); }
			D.heads.clear(); prov[(size_t)(&D - P.stems.data())] = 1; prov[(size_t)k] = 0; more = true;
		}
	}
	// tija continuă dincolo de un cap de acord: o fâșie liberă pe aceeași dreaptă, legată prin cerneală de capătul ei, e tot ea
	for (size_t i = 0; i < P.stems.size(); i++) {
		Stem& t = P.stems[i];
		if (t.heads.empty()) continue;
		bool held = false;
		for (const Beam& b : P.beams) held = held || b.s1 == (int)i || b.s2 == (int)i;
		if (held) continue;
		for (Seg& g : P.segs) {
			if (g.used || g.len < 0.3 * S || g.rms > 0.6 * w) continue;
			for (int up : {1, -1}) {
				const Pt a = up > 0 ? t.s.a : t.s.b, b = up > 0 ? g.b : g.a, far = up > 0 ? g.a : g.b;
				const double d = dot(a - b, P.n0) * up;
				const Pt o = up > 0 ? t.s.b : t.s.a, v = (far - o) * (1 / std::max(1.0, norm(far - o)));
				// (aceeași dreaptă: niciun capăt din mijloc nu iese cu mai mult de un pix din dreapta întreagă)
				if (std::fabs(cross(v, a - o)) > w || std::fabs(cross(v, b - o)) > w || d < -w || d > S || dot(a - far, P.n0) * up <= w) continue;
				bool ink = true;
				for (double q = 0; q <= 1 && ink; q += 1 / std::max(1.0, 2 * norm(b - a))) { ink = false; for (int o = -1; o <= 1 && !ink; o++) ink = P.on(a + (b - a) * q + P.d0 * (double)o); }
				if (!ink) continue;
				g.used = 1;
				(up > 0 ? t.s.a : t.s.b) = far; t.s.len = norm(t.s.b - t.s.a);
				t.tip = t.dir > 0 ? t.s.a : t.s.b; t.root = t.dir > 0 ? t.s.b : t.s.a;
				prov[i] = 0;
				break;
			}
		}
	}
	// tijele provizorii (scurte) fără grindă ies, cu capetele lor
	std::vector<uint8_t> hasBeam(P.stems.size(), 0);
	for (const Beam& b : P.beams) hasBeam[b.s1] = hasBeam[b.s2] = 1;
	std::vector<int> sMap(P.stems.size(), -1), hMap(P.heads.size(), -1);
	std::vector<Stem> ns;
	// o notă se scrie pe portativ: tija fără grindă ale cărei capete stau toate înaintea începutului ori după capătul
	// rândurilor portativului lor (acolada, marginea) nu e o notă
	auto offStaff = [&](const Head& h) {
		const int best = staffOf(P, h.c);
		if (best < 0) return false;
		const Staff& f = P.staves[best];
		return h.c.x < f.x0 - 0.5 * f.S || h.c.x > f.x1 + 0.5 * f.S;
	};
	auto keyZone = [&](Pt c) {
		const int best = staffOf(P, c);
		if (best < 0) return false;
		const Staff& f = P.staves[best];
		return dot(c - Pt{(double)f.x0, f.yAt(0, f.x0)}, P.d0) < 3.5 * f.S;
	};
	for (size_t i = 0; i < P.stems.size(); i++) {
		bool off = !hasBeam[i] && !P.stems[i].heads.empty();
		for (int h : P.stems[i].heads) off = off && offStaff(P.heads[h]);
		// (ordinea pe portativ: cheia se scrie prima, la începutul rândurilor — o fâșie fără grindă cuprinsă în primii 5 S ai
		// portativului ei e o trăsătură a cheii, nu o notă)
		if (!off && !hasBeam[i] && !P.stems[i].heads.empty()) {
			const Head& h0 = P.heads[P.stems[i].heads[0]];
			const int best = staffOf(P, h0.c);
			if (best >= 0) {
				const Staff& f = P.staves[best];
				const Pt o{(double)f.x0, f.yAt(0, f.x0)};
				off = dot(P.stems[i].root - o, P.d0) < 5 * f.S && dot(P.stems[i].tip - o, P.d0) < 5 * f.S;
			}
		}
		if ((prov[i] && !hasBeam[i]) || off) { P.segs[P.stems[i].seg].used = 0; continue; }
		sMap[i] = (int)ns.size();
		ns.push_back(P.stems[i]);
	}
	// (pe aceeași treaptă a unei tije nu stau două capete: cel gol din stânga unuia plin e miezul semnului din fața lui)
	std::vector<uint8_t> mark(P.heads.size(), 0);
	for (const Stem& t : P.stems) for (int a : t.heads) for (int b : t.heads) {
		const Pt d = P.heads[(size_t)b].c - P.heads[(size_t)a].c;
		if (P.heads[(size_t)a].hollow && !P.heads[(size_t)b].hollow && std::fabs(dot(d, P.n0)) < 0.35 * S && dot(d, P.d0) > 0.5 * S && dot(d, P.d0) < 2.4 * S) mark[(size_t)a] = 1;
	}
	std::vector<Head> nh;
	for (size_t i = 0; i < P.heads.size(); i++) {
		Head h = P.heads[i];
		if (mark[i]) continue;
		if (h.stem >= 0) { h.stem = sMap[h.stem]; if (h.stem < 0) continue; }
		else if (keyZone(h.c)) continue; // (bucla cheii ori a numărului de măsură: nicio notă nu stă înaintea cheii)
		hMap[i] = (int)nh.size();
		nh.push_back(h);
	}
	for (Stem& st : ns) { std::vector<int> hs; for (int h : st.heads) if (hMap[h] >= 0) hs.push_back(hMap[h]); st.heads = hs; }
	for (Beam& b : P.beams) { b.s1 = sMap[b.s1]; b.s2 = sMap[b.s2]; }
	P.stems.swap(ns); P.heads.swap(nh);
	for (size_t i = 0; i < full.size(); i++) if (!full[i].weak && !keyZone(full[i].c) && full[i].peak >= 0.85 * headR && full[i].a <= 1.3 * headA && full[i].b >= 0.75 * headB && std::none_of(P.heads.begin(), P.heads.end(), [&](const Head& h) { return norm(h.c - full[i].c) <= 0.6 * S; })) P.loose.push_back(full[i]);
	censusBeams(P);
}

} // namespace e2
