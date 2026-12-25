/* engine2 · semnele care leagă notele între ele, citite din cerneala rămasă: tupletul (cifra, cu acolada ei ori la mijlocul
   grupei de grinzi) și arcul de prelungire. Fapte de cerneală cu locul lor; durata o dă Stratul 4 (factorul q/p). */
#include "core.hpp"
#include <map>

namespace e2 {

namespace {
struct Bit { std::vector<int> px; double x0 = 1e18, x1 = -1e18, y0 = 1e18, y1 = -1e18, dc = 0; bool on = false; double cx() const { return (x0 + x1) / 2; } double cy() const { return (y0 + y1) / 2; } double w() const { return x1 - x0; } double h() const { return y1 - y0; } };
// bucățile cernelii rămase, în cadrul paginii; on: lipită de o notă, o tijă, o grindă ori o bară
std::vector<Bit> bits(const Page& P, const std::vector<int>& lab, int nc) {
	std::vector<Bit> B((size_t)nc + 1);
	for (int y = 0; y < P.H; y++) for (int x = 0; x < P.W; x++) {
		const size_t i = (size_t)y * P.W + x;
		if (!lab[i] || P.rendered[i]) continue;
		Bit& b = B[(size_t)lab[i]];
		const Pt p{(double)x, (double)y}; const double u = dot(p, P.d0), v = dot(p, P.n0);
		b.px.push_back((int)i);
		b.x0 = std::min(b.x0, u); b.x1 = std::max(b.x1, u); b.y0 = std::min(b.y0, v); b.y1 = std::max(b.y1, v); b.dc = std::max(b.dc, (double)P.dc[i]);
		for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) { const int xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < P.W && yy < P.H) { const uint8_t r = P.rendered[(size_t)yy * P.W + xx]; b.on = b.on || (r && r != R_ROW); } }
	}
	return B;
}
// (portativul cel mai apropiat de un loc, distanța până la el și poziția pe el)
int nearest(const Page& P, Pt at, double& d, double& pos) {
	int k0 = -1; d = 1e18;
	for (size_t k = 0; k < P.staves.size(); k++) { const Staff& f = P.staves[k]; const double a = f.yAt(0, at.x), b = f.yAt(4, at.x), z = at.y < a ? a - at.y : at.y > b ? at.y - b : 0; if (z < d) { d = z; k0 = (int)k; pos = 4 * (at.y - a) / (b - a); } }
	return k0;
}
} // namespace

// punctele de repetiție: câte unul în spațiile din mijloc, unul sub altul, lângă bară, la cel mult 1.3 S de marginea ei.
// Volta: o linie subțire deasupra portativului, cel puțin cât 3 S, care coboară la capătul din stânga, cu numărul sub ea
std::vector<BarSign> readBars(const Page& P, const std::vector<int>& lab, int nc, const std::vector<std::vector<int>>& barSt, std::vector<Volta>& voltas, std::vector<int>& used) {
	const double S = P.cal.S;
	const std::vector<Bit> B = bits(P, lab, nc);
	std::vector<BarSign> out(P.bars.size());
	struct Spot { double u, pos; int k, L; };
	std::vector<Spot> dots;
	const auto pt = [&](double u, double v) { return P.d0 * u + P.n0 * v; };
	for (int L = 1; L <= nc; L++) {
		const Bit& b = B[(size_t)L];
		if (b.on || b.w() > 0.65 * S || b.h() > 0.65 * S || b.w() < 0.15 * S || b.h() < 0.15 * S) continue;
		double d, pos; const int k = nearest(P, pt(b.cx(), b.cy()), d, pos);
		if (k >= 0 && (std::fabs(pos - 1.5) <= 0.35 || std::fabs(pos - 2.5) <= 0.35)) dots.push_back({b.cx(), pos, k, L});
	}
	for (size_t b = 0; b < P.bars.size(); b++) {
		const double u = dot((P.bars[b].s.a + P.bars[b].s.b) * 0.5, P.d0), t = 0.5 * P.bars[b].s.w;
		int n[2] = {0, 0};
		std::vector<int> ink[2];
		for (int k : barSt[b]) for (int side = 0; side < 2; side++) for (const Spot& p : dots) if (p.k == k && p.pos < 2) for (const Spot& q : dots) if (q.k == k && q.pos > 2 && std::fabs(p.u - q.u) <= 0.25 * S) {
			const double g = (side ? p.u - u : u - p.u) - t;
			if (g < 0.15 * S || g > 1.3 * S) continue;
			n[side]++; ink[side].push_back(p.L); ink[side].push_back(q.L);
		}
		for (int side = 0; side < 2; side++) if (2 * n[side] > (int)barSt[b].size()) { (side ? out[b].right : out[b].left) = true; used.insert(used.end(), ink[side].begin(), ink[side].end()); }
	}
	for (int L = 1; L <= nc; L++) {
		const Bit& b = B[(size_t)L];
		if (b.w() < 3 * S || b.h() < 0.7 * S || b.h() > 4 * S || b.dc > 1.6 * P.cal.w) continue;
		double d, pos; const int k = nearest(P, pt(b.cx(), b.cy()), d, pos);
		if (k < 0 || pos > -0.7 || d > 8 * S) continue;
		// linia de sus, dreaptă, și cârligul din stânga
		int top = 0, hook = 0, tail = 0; double x0 = b.x0, y0 = 1e18;
		for (int i : b.px) { const Pt p{(double)(i % P.W), (double)(i / P.W)}; const double u = dot(p, P.d0), v = dot(p, P.n0); if (u <= x0 + 3 * P.cal.w) y0 = std::min(y0, v); }
		for (int i : b.px) { const Pt p{(double)(i % P.W), (double)(i / P.W)}; const double u = dot(p, P.d0), v = dot(p, P.n0); if (std::fabs(v - y0) <= 2.5 * P.cal.w) top++; else if (u <= x0 + 2 * P.cal.w && v > y0) hook++; else if (u >= b.x1 - 2 * P.cal.w && v > y0) tail++; }
		if (top + hook + tail < 0.95 * (double)b.px.size() || hook < 0.5 * S || top < 0.8 * b.w()) continue;
		Volta v; v.staff = k; v.u0 = b.x0; v.u1 = b.x1; v.shut = tail > 0.5 * S;
		double best = 1e18;
		for (int M = 1; M <= nc; M++) if (M != L) { const Bit& c = B[(size_t)M]; if (c.on || c.cx() < b.x0 || c.cx() > b.x0 + 3.5 * S || c.cy() < y0 || c.cy() > y0 + 3 * S || c.h() > 2.6 * S || c.w() > 2 * S) continue; used.push_back(M); if (c.h() < 0.8 * S) continue; double e = 0; const int n = voltaDigit(P, k, c.px, &e); if (n && e < best) { best = e; v.n = n; } }
		used.push_back(L);
		voltas.push_back(v);
	}
	return out;
}

// arcul: o trăsătură subțire, culcată, boltită într-o singură parte. Tijele, grinzile și barele pe care le trece îl taie în
// bucăți: bucățile care se continuă de o parte și de alta a unui obiect redesenat sunt același arc
std::vector<Arc> readArcs(const Page& P, const std::vector<int>& lab, int nc) {
	const double S = P.cal.S, w = P.cal.w;
	const std::vector<Bit> B = bits(P, lab, nc);
	std::vector<Arc> out;
	std::vector<int> thin;
	std::vector<std::pair<double, double>> tip((size_t)nc + 1); // înălțimea la capătul din stânga și la cel din dreapta
	const auto uv = [&](int i) { const Pt p{(double)(i % P.W), (double)(i / P.W)}; return std::pair<double, double>{dot(p, P.d0), dot(p, P.n0)}; };
	for (int L = 1; L <= nc; L++) {
		const Bit& b = B[(size_t)L];
		if (b.px.empty() || b.w() < 0.25 * S || b.dc > std::max(0.22 * S, 1.2 * w) || (double)b.px.size() > 0.35 * S * (b.w() + b.h())) continue;
		double a = 0, z = 0; int na = 0, nz = 0;
		for (int i : b.px) { const auto q = uv(i); if (q.first <= b.x0 + w) { a += q.second; na++; } if (q.first >= b.x1 - w) { z += q.second; nz++; } }
		tip[(size_t)L] = {a / na, z / nz}; thin.push_back(L);
	}
	std::sort(thin.begin(), thin.end(), [&](int a, int b) { return B[(size_t)a].x0 < B[(size_t)b].x0; });
	const auto solid = [&](double u0, double u1, double v) { for (double u = u0; u <= u1; u++) { const Pt p = P.d0 * u + P.n0 * v; const int x = (int)std::lround(p.x), y = (int)std::lround(p.y); if (x >= 0 && y >= 0 && x < P.W && y < P.H && P.rendered[(size_t)y * P.W + x] > R_ROW) return true; } return false; };
	std::vector<char> used((size_t)nc + 1, 0);
	for (int f : thin) if (!used[(size_t)f]) {
		std::vector<std::vector<int>> tries{{f}};
		for (;;) { // (lanțul bucăților: fiecare începe unde se oprește cealaltă, de partea cealaltă a unui obiect)
			const int e = tries.back().back(); const Bit& a = B[(size_t)e]; int next = 0; double best = 0.35 * S;
			for (int g : thin) if (!used[(size_t)g] && g != e) {
				const Bit& b = B[(size_t)g]; const double gap = b.x0 - a.x1, dv = std::fabs(tip[(size_t)g].first - tip[(size_t)e].second);
				if (gap < 0 || gap > 0.8 * S || dv > best || !solid(a.x1, b.x0, (tip[(size_t)g].first + tip[(size_t)e].second) / 2)) continue;
				best = dv; next = g;
			}
			if (!next || tries.back().size() > 12) break;
			tries.push_back(tries.back()); tries.back().push_back(next);
		}
		for (size_t q = tries.size(); q-- > 0;) { // (cel mai lung lanț care e un arc)
			const std::vector<int>& c = tries[q];
			const Bit &a = B[(size_t)c.front()], &z = B[(size_t)c.back()];
			const double u0 = a.x0, u1 = z.x1, v0 = tip[(size_t)c.front()].first, v1 = tip[(size_t)c.back()].second, W = u1 - u0;
			if (W < 0.6 * S || std::fabs(v1 - v0) > W) continue;
			double n = 0, over = 0, under = 0, sag = 0;
			for (int L : c) for (int i : B[(size_t)L].px) { const auto p = uv(i); const double d = p.second - (v0 + (v1 - v0) * (p.first - u0) / W); n++; if (d < -0.5 * w) over++; if (d > 0.5 * w) under++; if (std::fabs(d) > std::fabs(sag)) sag = d; }
			if (std::fabs(sag) < std::max(0.14 * S, w) || std::fabs(sag) > 0.75 * W || std::min(over, under) > 0.1 * std::max(over, under) || n > 0.35 * S * W) continue;
			Arc r; r.u0 = u0; r.u1 = u1; r.up = sag < 0; r.comps = c;
			const Pt A = P.d0 * u0 + P.n0 * v0, Z = P.d0 * u1 + P.n0 * v1;
			// portativul: cel mai apropiat dintre cele cu note la capetele lui. Arcul de prelungire e drept culcat, de la un cap la altul (ori iese din rând)
			double best = 1e18;
			const auto pos = [&](size_t k, Pt p) { const double t = P.staves[k].yAt(0, p.x), b = P.staves[k].yAt(4, p.x); return 4 * (p.y - t) / (b - t); };
			for (size_t k = 0; k < P.staves.size(); k++) {
				const Staff& f = P.staves[k];
				const double pa = pos(k, A), pz = pos(k, Z), off = r.up ? 0.4 : -0.4, mid = std::fabs((pa + pz) / 2 - 2);
				const double e0 = dot(Pt{(double)f.x0, f.yAt(2, f.x0)}, P.d0), e1 = dot(Pt{(double)f.x1, f.yAt(2, f.x1)}, P.d0);
				if (mid > 8) continue;
				bool l = false, m = u1 >= e1 - 1.2 * S;
				int before = 0;
				for (const Head& h : P.heads) {
					const double hu = dot(h.c, P.d0), hp = pos(k, h.c);
					if (hu > e0 && hu < u0 && hp > -4 && hp < 8) before++;
					if (std::fabs((pa + pz) / 2 + off - hp) > 2.2) continue;
					l = l || (hu >= u0 - 1.6 * S && hu <= u0 + 0.6 * S); m = m || (hu >= u1 - 0.6 * S && hu <= u1 + 1.6 * S);
				}
				const bool tie = std::fabs(pa - pz) <= 0.35 && m && (l || !before);
				if (r.staff >= 0 && (r.tie > tie || (r.tie == tie && mid >= best))) continue;
				best = mid; r.tie = tie; r.staff = (int)k; r.p0 = pa; r.p1 = pz;
			}
			if (r.staff < 0) break;
			out.push_back(r);
			for (int L : c) used[(size_t)L] = 1;
			break;
		}
	}
	return out;
}


// cifra se citește din desenul ei. Acolada: câte o trăsătură subțire de o parte și de alta a cifrei, la înălțimea ei; ce stă
// sub ea (ori deasupra) e al tupletului. Fără acoladă, cifra stă la mijlocul grupei ei de grinzi
std::vector<Tuplet> readTuplets(const Page& P, const std::vector<int>& lab, int nc, const std::vector<int>& stemSt, const std::vector<int>& group) {
	const double S = P.cal.S;
	const std::vector<Bit> B = bits(P, lab, nc);
	std::vector<Tuplet> out;
	for (int L = 1; L <= nc; L++) {
		const Bit& d = B[(size_t)L];
		const double w = d.x1 - d.x0, h = d.y1 - d.y0, cx = (d.x0 + d.x1) / 2, cy = (d.y0 + d.y1) / 2;
		if (d.on || d.px.size() < 0.1 * S * S || h < 0.7 * S || h > 2.4 * S || w < 0.35 * S || w > 2 * S) continue;
		const Pt at = P.d0 * cx + P.n0 * cy;
		double kd, pos;
		const int k0 = nearest(P, at, kd, pos);
		if (k0 < 0 || kd < 0.5 * h - 0.25 * S) continue; // (cifra stă în afara portativului; pe rândurile lui, același desen e o pauză)
		double e = 0;
		const char c = digitShape(P, k0, d.px, &e);
		if (!c) continue;
		Tuplet t;
		t.p = c - '0'; t.q = t.p == 3 ? 2 : 4; t.u = cx; t.comps = {L};
		int left = 0, right = 0;
		double gl = 1.5 * S, gr = 1.5 * S;
		for (int M = 1; M <= nc; M++) if (M != L) {
			const Bit& b = B[(size_t)M];
			if (b.on || b.x1 - b.x0 < 0.3 * S || b.y1 - b.y0 > 2 * S || b.dc > 1.6 * P.cal.w || b.y1 < cy - S || b.y0 > cy + S) continue;
			if (d.x0 - b.x1 > -0.2 * S && d.x0 - b.x1 < gl) { gl = d.x0 - b.x1; left = M; }
			if (b.x0 - d.x1 > -0.2 * S && b.x0 - d.x1 < gr) { gr = b.x0 - d.x1; right = M; }
		}
		double best = 4.5 * S;
		// (portativul: al notelor celor mai apropiate de cifră)
		const auto far = [&](const std::vector<int>& in) { double z = 1e18; for (int s : in) { const Stem& st = P.stems[(size_t)s]; const double a = dot(st.tip, P.n0), b = dot(st.root, P.n0); z = std::min(z, cy < std::min(a, b) ? std::min(a, b) - cy : cy > std::max(a, b) ? cy - std::max(a, b) : 0); } return z; };
		// (o jumătate de acoladă s-a lipit de alt semn: cifra stă la mijloc, deci cealaltă jumătate e cât ea; la amândouă capetele
		// trebuie să fie câte o notă)
		bool half = false;
		if (!left != !right) {
			t.u0 = left ? B[(size_t)left].x0 : 2 * cx - B[(size_t)right].x1; t.u1 = right ? B[(size_t)right].x1 : 2 * cx - B[(size_t)left].x0;
			bool a = false, z = false;
			for (const Head& q : P.heads) if (q.stem >= 0 && std::fabs(dot(q.c, P.n0) - cy) < 8 * S) { const double u = dot(q.c, P.d0); a = a || (u > t.u0 - 0.6 * S && u < t.u0 + 1.4 * S); z = z || (u > t.u1 - 1.4 * S && u < t.u1 + 0.6 * S); }
			half = a && z && t.u1 - t.u0 > 2.5 * S;
		}
		if (half || (left && right)) {
			if (!half) { t.u0 = B[(size_t)left].x0; t.u1 = B[(size_t)right].x1; }
			std::map<int, std::vector<int>> in;
			for (size_t s = 0; s < P.stems.size(); s++) if (!P.stems[s].heads.empty()) {
				double u = 0; for (int q : P.stems[s].heads) u += dot(P.heads[(size_t)q].c, P.d0) / (double)P.stems[s].heads.size();
				if (u >= t.u0 - 0.4 * S && u <= t.u1 + 0.4 * S) in[stemSt[s]].push_back((int)s);
			}
			for (const auto& q : in) if (const double z = far(q.second); z < best) { best = z; t.staff = q.first; t.stems = q.second; }
			t.u0 -= 0.4 * S; t.u1 += 0.4 * S;
			for (int M : {left, right}) if (M) t.comps.push_back(M);
		} else {
			std::map<int, std::vector<int>> g;
			for (size_t s = 0; s < P.stems.size(); s++) if (group[s] >= 0 && !P.stems[s].heads.empty()) g[group[s]].push_back((int)s);
			for (const auto& q : g) if (q.second.size() >= 2) {
				double a0 = 1e18, a1 = -1e18, b0 = 1e18, b1 = -1e18;
				for (int s : q.second) { const Stem& st = P.stems[(size_t)s]; const double a = dot((st.tip + st.root) * 0.5, P.d0); a0 = std::min(a0, a); a1 = std::max(a1, a); for (int z : st.heads) { const double b = dot(P.heads[(size_t)z].c, P.d0); b0 = std::min(b0, b); b1 = std::max(b1, b); } }
				const double off = std::min(std::fabs(cx - (a0 + a1) / 2), std::fabs(cx - (b0 + b1) / 2)), z = far(q.second);
				if (off > std::max(0.8 * S, 0.12 * (a1 - a0)) || z >= best) continue;
				best = z; t.staff = stemSt[(size_t)q.second[0]]; t.stems = q.second; t.u0 = std::min(a0, b0) - 0.4 * S; t.u1 = std::max(a1, b1) + 0.4 * S;
			}
		}
		if (t.staff < 0) t.staff = k0;
		out.push_back(t);
	}
	return out;
}

} // namespace e2
