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
	for (int A : ids) {
		const Comp& ca = cs[A];
		size_t k = std::lower_bound(ay.begin(), ay.end(), ca.b.y - w) - ay.begin();
		for (; k < ids.size() && ay[k] <= ca.b.y + gmax + w; k++) {
			int B = ids[k];
			if (B == A) continue;
			const Comp& cb = cs[B];
			const Comp& L = ca.len >= cb.len ? ca : cb;
			auto lat = [&](Pt p) { return std::fabs(cross(L.u, p - L.c)); };
			if (lat(ca.b) > w || lat(cb.a) > w) continue;
			double g = dot(cb.a - ca.b, L.u);
			if (g < -w || g > gmax || dot(cb.c - ca.c, L.u) <= 0) continue;
			if (ca.len >= 0.5 * S && cb.len >= 0.5 * S && std::fabs(cross(ca.u, cb.u)) > sin10) continue;
			int ra = find(A), rb = find(B);
			if (ra != rb) par[std::max(ra, rb)] = std::min(ra, rb);
		}
	}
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
		// miezul: pixelii legați de vârf cu DT ≥ ½ vârf; o grindă îl întinde mult peste un cap
		stamp++;
		q.clear();
		q.push_back(R * side + R);
		vis[R * side + R] = stamp;
		bool elong = false;
		const float thr = 0.5f * k.v;
		const double maxd2 = 0.8 * S * 0.8 * S;
		for (size_t h = 0; h < q.size() && !elong; h++) {
			int lx = q[h] % side, ly = q[h] / side;
			for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
				int nx = lx + dx, ny = ly + dy;
				if (nx < 0 || ny < 0 || nx >= side || ny >= side) { elong = true; continue; }
				int gx = k.x + nx - R, gy = k.y + ny - R;
				if (gx < 0 || gy < 0 || gx >= W || gy >= H) continue;
				int li = ny * side + nx;
				if (vis[li] == stamp || P.dc[(size_t)gy * W + gx] < thr) continue;
				vis[li] = stamp;
				if ((double)(nx - R) * (nx - R) + (double)(ny - R) * (ny - R) > maxd2) elong = true;
				q.push_back(li);
			}
		}
		if (elong) continue;
		// forma: reuniunea discurilor înscrise ale miezului → elipsa momentelor ei
		std::fill(paint.begin(), paint.end(), 0);
		for (int li : q) {
			int lx = li % side, ly = li / side;
			float r = P.dc[(size_t)(k.y + ly - R) * W + k.x + lx - R];
			int ri = (int)std::ceil(r);
			for (int dy = -ri; dy <= ri; dy++) for (int dx = -ri; dx <= ri; dx++) {
				int px = lx + dx, py = ly + dy;
				if (px < 0 || py < 0 || px >= side || py >= side || dx * dx + dy * dy > r * r) continue;
				paint[(size_t)py * side + px] = 1;
			}
		}
		Mom m;
		for (int py = 0; py < side; py++) for (int px = 0; px < side; px++) if (paint[(size_t)py * side + px]) m.add(k.x + px - R, k.y + py - R);
		double l1, l2; Pt u;
		m.pca(l1, l2, u);
		Head hd;
		hd.c = p; hd.peak = k.v; hd.a = 2 * std::sqrt(l1); hd.b = 2 * std::sqrt(l2); hd.ang = std::atan2(u.y, u.x); hd.area = m.n;
		out.push_back(hd);
	}
}

static void hollowHeads(Page& P, std::vector<Head>& out) {
	const int W = P.W, H = P.H;
	const size_t N = (size_t)W * H;
	const double S = P.cal.S;
	Mask bg(N);
	for (size_t i = 0; i < N; i++) bg[i] = !P.closed[i];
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
		if (bw > 1.4 * S || bh > 1.1 * S || A / (bw * bh) < 0.45) continue;
		double l1, l2; Pt u;
		m[L].pca(l1, l2, u);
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
				bool c = P.closed[(size_t)py * W + px];
				if (!out1) { if (c) out1 = true; else continue; }
				if (!c || ink >= S) break;
				ink++;
			}
			rs.push_back(ink * 0.5);
		}
		hd.ring = median(rs);
		out.push_back(hd);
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
	hollowHeads(P, hol);
	std::vector<uint8_t> dropF(full.size(), 0), dropH(hol.size(), 0);
	for (size_t j = 0; j < hol.size(); j++) for (size_t i = 0; i < full.size(); i++) {
		if (dropF[i] || norm(full[i].c - hol[j].c) > 0.5 * S) continue;
		if (hol[j].area >= 0.1 * S * S) dropF[i] = 1; else dropH[j] = 1;
	}
	std::vector<Head> heads;
	for (size_t i = 0; i < full.size(); i++) if (!dropF[i]) heads.push_back(full[i]);
	for (size_t j = 0; j < hol.size(); j++) if (!dropH[j]) heads.push_back(hol[j]);
	std::vector<int> segDir, headOf;
	std::vector<std::vector<int>> segHeads;
	auto associate = [&](const std::vector<Head>& heads) {
		Grid hg(S, P.W, P.H);
		for (int i = 0; i < (int)heads.size(); i++) hg.add(heads[i].c, i);
		// tije: fâșie ≥ 1½ S în unghiul scribului, cu cap la un capăt, de partea convenției
		struct L { int s, h, end; double cost; };
		std::vector<L> links;
		std::vector<int> stemSeg;
		for (int si = 0; si < (int)P.segs.size(); si++) {
			const Seg& s = P.segs[si];
			if (s.len < 1.5 * S || std::fabs(s.ang - phi) > tol || s.rms > 0.6 * w) continue;
			Pt u = (s.b - s.a) * (1 / norm(s.b - s.a));
			hg.near((s.a + s.b) * 0.5, s.len / 2 + 1.2 * S, [&](int hi) {
				Pt v = heads[hi].c - s.a;
				double t = dot(v, u), l = -cross(u, v);
				if (t - s.len >= -0.35 * S && t - s.len <= 0.8 * S && l >= -1.0 * S && l <= 0.15 * S) links.push_back({si, hi, +1, norm(heads[hi].c - s.b)});
				else if (t >= -0.8 * S && t <= 0.35 * S && l >= -0.15 * S && l <= 1.0 * S) links.push_back({si, hi, -1, norm(heads[hi].c - s.a)});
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
	// trecerea 1 → profilul capetelor scribului (vârful DT și semiaxa mare ale capetelor pline legate de tije);
	// trecerea 2: doar capetele care seamănă cu ale lui (pline: vârf ≥ ¾ din al lui; goale: cavitate cel mult cât
	// capul lui și nu alungită ca golul dintre două grinzi)
	associate(heads);
	std::vector<double> pk1, ax1;
	for (int i = 0; i < (int)heads.size(); i++) if (headOf[i] >= 0 && !heads[i].hollow) { pk1.push_back(heads[i].peak); ax1.push_back(heads[i].a); }
	const double headR = median(pk1), headA = median(ax1);
	if (!pk1.empty()) {
		std::vector<Head> keep;
		for (const Head& h : heads) if (h.hollow ? (h.a <= 0.85 * headA && h.a <= 2.5 * h.b) : h.peak >= 0.75 * headR) keep.push_back(h);
		heads.swap(keep);
		associate(heads);
	}
	for (int si = 0; si < (int)P.segs.size(); si++) if (!segHeads[si].empty()) P.cal.nHeadStems++;
	// capul-liniuță: o fâșie de tijă fără cap, la al cărei capăt (≤ 0.9 S, lipită sau nu) stă o cerneală compactă și
	// alungită (semiaxa ¼–0.8 S, toată la ≤ 1.6 S de capăt, de partea convenției): scribul a tras capul ca o liniuță.
	// Modul scribului: liniuțele se acceptă doar dacă sunt o parte din vocabularul lui (≥ 1/8 din capetele ancorate ale
	// paginii); la un scrib cu capete groase, puținele „liniuțe” sunt diezi, chei, legato-uri.
	{
		struct DashHit { int si, end; Head hd; };
		std::vector<DashHit> dh;
		const int W = P.W, H = P.H, R = (int)std::ceil(1.6 * S), side = 2 * R + 1;
		std::vector<int> vis((size_t)side * side, 0), qd;
		int stamp = 0;
		for (int si = 0; si < (int)P.segs.size(); si++) {
			const Seg& s = P.segs[si];
			if (!segHeads[si].empty() || s.len < 1.5 * S || std::fabs(s.ang - phi) > tol || s.rms > 0.6 * w) continue;
			Pt u = (s.b - s.a) * (1 / norm(s.b - s.a));
			const double cap = 0.5 * s.w + 0.5 * w;
			auto inCap = [&](Pt p) { double t = std::max(0.0, std::min(s.len, dot(p - s.a, u))); return norm(s.a + u * t - p) <= cap; };
			struct EndHit { int end; Mom m; };
			std::vector<EndHit> hits;
			for (int end : {-1, +1}) {
				Pt E = end > 0 ? s.b : s.a;
				int ex = (int)std::lround(E.x), ey = (int)std::lround(E.y);
				stamp++;
				qd.clear();
				for (int dy = -R; dy <= R; dy++) for (int dx = -R; dx <= R; dx++) {
					int x = ex + dx, y = ey + dy;
					if (x < 0 || y < 0 || x >= W || y >= H || !P.closed[(size_t)y * W + x]) continue;
					Pt p{(double)x, (double)y};
					if (norm(p - E) > 0.9 * S || inCap(p)) continue;
					vis[(size_t)(dy + R) * side + dx + R] = stamp;
					qd.push_back((dy + R) * side + dx + R);
				}
				bool open = qd.empty();
				Mom m;
				for (size_t h = 0; h < qd.size() && !open; h++) {
					int lx = qd[h] % side, ly = qd[h] / side;
					m.add(ex + lx - R, ey + ly - R);
					for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
						int nx = lx + dx, ny = ly + dy, x = ex + nx - R, y = ey + ny - R;
						if (nx < 0 || ny < 0 || nx >= side || ny >= side) { open = true; continue; }
						if (x < 0 || y < 0 || x >= W || y >= H || vis[(size_t)ny * side + nx] == stamp || !P.closed[(size_t)y * W + x]) continue;
						Pt p{(double)x, (double)y};
						if (inCap(p)) continue;
						if (norm(p - E) > 1.6 * S) { open = true; continue; }
						vis[(size_t)ny * side + nx] = stamp;
						qd.push_back(ny * side + nx);
					}
				}
				if (open || m.n < 0.25 * S * w) continue;
				double q1, q2; Pt qa;
				m.pca(q1, q2, qa);
				if (2 * std::sqrt(q1) < 0.25 * S || 2 * std::sqrt(q1) > 0.8 * S) continue; // o liniuță (nu un punct), compactă
				Pt c = m.mean(), v = c - s.a;
				double t = dot(v, u), l = -cross(u, v);
				bool ok = end > 0 ? (t - s.len >= -0.6 * S && t - s.len <= 1.3 * S && l <= 0.15 * S && l >= -1.0 * S)
				                  : (t >= -1.3 * S && t <= 0.6 * S && l >= -0.15 * S && l <= 1.0 * S);
				if (ok && norm(c - E) >= 0.15 * S) hits.push_back({end, m});
			}
			if (hits.size() != 1) continue;
			double l1, l2; Pt ax;
			hits[0].m.pca(l1, l2, ax);
			Head hd;
			hd.c = hits[0].m.mean(); hd.a = 2 * std::sqrt(l1); hd.b = 2 * std::sqrt(l2); hd.ang = std::atan2(ax.y, ax.x); hd.area = hits[0].m.n; hd.dash = true;
			dh.push_back({si, hits[0].end, hd});
		}
		P.cal.nDashCand = (int)dh.size();
		P.cal.dashMode = 8 * dh.size() >= dh.size() + (size_t)P.cal.nHeadStems;
		if (P.cal.dashMode) for (const DashHit& d : dh) {
			headOf.push_back(d.si); segDir[d.si] = d.end; segHeads[d.si].push_back((int)heads.size());
			heads.push_back(d.hd);
		}
	}
	std::vector<int> stemOfSeg(P.segs.size(), -1), newId(heads.size(), -1);
	for (int si = 0; si < (int)P.segs.size(); si++) {
		if (segHeads[si].empty()) continue;
		Stem st;
		st.s = P.segs[si]; st.dir = segDir[si];
		st.tip = st.dir > 0 ? st.s.a : st.s.b;
		st.root = st.dir > 0 ? st.s.b : st.s.a;
		P.segs[si].used = 1;
		stemOfSeg[si] = (int)P.stems.size();
		P.stems.push_back(st);
	}
	// capete acceptate: cele legate de o tijă; nota întreagă = cavitate fără tijă, mai lată decât înaltă, în portativ
	std::vector<double> peaks;
	for (int i = 0; i < (int)heads.size(); i++) {
		Head h = heads[i];
		if (headOf[i] >= 0) h.stem = stemOfSeg[headOf[i]];
		else {
			if (!h.hollow || h.area < 0.1 * S * S) continue;
			bool inStaff = false, wide = std::fabs(std::cos(h.ang)) > std::cos(PI / 4);
			for (const Staff& st : P.staves) if (h.c.x >= st.x0 && h.c.x <= st.x1 && h.c.y >= st.yAt(0, h.c.x) - 2.5 * S && h.c.y <= st.yAt(4, h.c.x) + 2.5 * S) inStaff = true;
			if (!inStaff || !wide) continue;
		}
		if (!h.hollow && h.stem >= 0 && h.peak > 0) peaks.push_back(h.peak);
		newId[i] = (int)P.heads.size();
		if (h.stem >= 0) P.stems[h.stem].heads.push_back((int)P.heads.size());
		P.heads.push_back(h);
	}
	P.cal.headR = median(peaks);
	// bare: fâșii fără cap, care încep pe prima linie a unui portativ și se termină pe ultima linie a lui sau a altuia de
	// dedesubt, și care stau singure: cerneala lipită de ele (≤ S de axă) e cel mult ¼ din cerneala lor
	for (const Seg& s : P.segs) {
		if (s.used || s.len < 3 * S || s.rms > 0.6 * w) continue;
		bool ok = false;
		for (size_t k = 0; k < P.staves.size() && !ok; k++) {
			const Staff& st = P.staves[k];
			double xm = (s.a.x + s.b.x) / 2;
			if (xm < st.x0 - S || xm > st.x1 + S || std::fabs(s.a.y - st.yAt(0, s.a.x)) > 0.6 * S) continue;
			for (size_t m = k; m < P.staves.size() && !ok; m++) if (std::fabs(s.b.y - P.staves[m].yAt(4, s.b.x)) <= 0.6 * S) ok = true;
		}
		if (!ok) continue;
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
		int extra = 0;
		for (size_t h = 0; h < q.size(); h++) {
			int lx = q[h] % bw, ly = q[h] / bw;
			for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
				int x = x0 + lx + dx, y = y0 + ly + dy;
				if (x < x0 || x > x1 || y < y0 || y > y1) continue;
				size_t li = (size_t)(y - y0) * bw + x - x0;
				if (vb[li] || !P.inkNL[(size_t)y * P.W + x] || dist({(double)x, (double)y}) > S) continue;
				vb[li] = 1; q.push_back((int)li); extra++;
			}
		}
		Bar br{s};
		br.att = extra / (s.len * w);
		if (br.att > 0.25) continue; // bara e o trăsătură de sine stătătoare; lipită de bucle / cap / acoladă e alt simbol
		P.bars.push_back(br);
	}
	// grinzi: drumul de cerneală care pleacă din zona capătului liber al unei tije și ajunge, coloană cu coloană, la tija
	// vecină cu aceeași direcție (grila: t de-a lungul dintre tije × δ de-a lungul tijelor). Pe fiecare coloană drumul ia
	// rulajul de cerneală suprapus celui de dinainte; o trăsătură care îl taie (o tijă din mijloc) e traversată la
	// lățimea drumului; un gol mai scurt decât pixul se sare. Trasă gros sau dintr-o linie de pix, dreaptă sau curbă.
	std::vector<int> ord(P.stems.size());
	for (size_t i = 0; i < ord.size(); i++) ord[i] = (int)i;
	std::sort(ord.begin(), ord.end(), [&](int a, int b) { return P.stems[a].tip.x < P.stems[b].tip.x; });
	auto inkAt = [&](Pt p) { int x = (int)std::lround(p.x), y = (int)std::lround(p.y); return x >= 0 && y >= 0 && x < P.W && y < P.H && P.closed[(size_t)y * P.W + x]; };
	const double margin = 1.5 * w, thick = 0.8 * S;
	const int d0 = (int)std::floor(-1.8 * S), d1 = (int)std::ceil(0.8 * S), D = d1 - d0 + 1, gapMax = (int)std::ceil(w);
	std::vector<uint8_t> gl;
	using Run = std::pair<int, int>;
	for (size_t oi = 0; oi < ord.size(); oi++) {
		const Stem& A = P.stems[ord[oi]];
		int tries = 0;
		for (size_t oj = oi + 1; oj < ord.size() && tries < 2; oj++) {
			const Stem& B = P.stems[ord[oj]];
			double dx = B.tip.x - A.tip.x;
			if (dx > 7 * S) break;
			if (dx < 0.5 * S || B.dir != A.dir) continue;
			Pt dd = B.tip - A.tip;
			if (std::fabs(dot(dd, P.n0)) > 0.75 * std::fabs(dot(dd, P.d0)) + S) continue; // panta unei grinzi, nu alt portativ
			tries++;
			Pt va = (A.tip - A.root) * (1 / norm(A.tip - A.root)), vb = (B.tip - B.root) * (1 / norm(B.tip - B.root));
			double L = norm(B.tip - A.tip);
			int T = (int)std::floor(L - 2 * margin) + 1;
			if (T < 2) continue;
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
			struct Lev { double c0, c1, mean, th; std::vector<Pt> pts; };
			std::vector<Lev> levs;
			const int step = std::max(1, (int)std::lround(S / 4));
			for (Run r0 : colRuns(0)) {
				if (r0.second - r0.first + 1 > thick) continue;
				Run cur = r0;
				int gap = 0;
				bool ok = true;
				Lev v;
				std::vector<double> th{(double)(r0.second - r0.first + 1)};
				double sum = (r0.first + r0.second) / 2.0;
				v.pts.push_back(at(0, sum));
				for (int ti = 1; ti < T && ok; ti++) {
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
					if (best.first < 0) { if (++gap > gapMax) ok = false; continue; }
					gap = 0;
					cur = best;
					if (!cut) th.push_back(cur.second - cur.first + 1);
					sum += (cur.first + cur.second) / 2.0;
					if (ti % step == 0 || ti == T - 1) v.pts.push_back(at(ti, (cur.first + cur.second) / 2.0));
				}
				if (!ok) continue;
				v.c0 = d0 + (r0.first + r0.second) / 2.0; v.c1 = d0 + (cur.first + cur.second) / 2.0; v.mean = d0 + sum / T; v.th = median(th);
				bool dup = false;
				for (const Lev& o : levs) if (std::fabs(o.mean - v.mean) < 0.25 * S) dup = true;
				if (!dup) levs.push_back(v);
			}
			// prima grindă: cea mai apropiată de capetele libere; următoarele, spre capete, la ≤ 1.2 S una de alta
			std::sort(levs.begin(), levs.end(), [](const Lev& a, const Lev& b) { return a.mean > b.mean; });
			double prev = 1e9; int level = 0;
			for (const Lev& v : levs) {
				if (level == 0 ? (std::fabs(v.c0) > 0.8 * S || std::fabs(v.c1) > 0.8 * S) : prev - v.mean > 1.2 * S) { if (level == 0) continue; break; }
				Beam bm;
				bm.a = A.tip + va * v.c0; bm.b = B.tip + vb * v.c1; bm.t = v.th; bm.s1 = ord[oi]; bm.s2 = ord[oj]; bm.level = level++;
				bm.pts.push_back(bm.a);
				for (Pt p : v.pts) bm.pts.push_back(p);
				bm.pts.push_back(bm.b);
				P.beams.push_back(bm);
				prev = v.mean;
			}
			if (level) break;
		}
	}
}

} // namespace e2
