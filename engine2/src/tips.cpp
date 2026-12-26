/* engine2 · semnele ancorate de nota lor: petele mici (punctul de prelungire) și cârligele de la vârful liber al unei tije.
   Se caută pe cerneala originală, din locul unde le pune mâna: nu pete căutate oriunde, apoi legate de o notă. */
#include "core.hpp"
#include <map>
#include <set>

namespace e2 {

// petele mici ale paginii: cerneală care nu e linie de portativ, tijă, grindă ori bară, de cel mult 0.55 S pe ambele direcții.
// Punctul așezat pe o linie își păstrează toată cerneala (rulajul e mai gros decât linia)
std::vector<Spot> spots(const Page& P) {
	const int W = P.W, H = P.H; const double S = P.cal.S, w = P.cal.w;
	Mask D((size_t)W * H, 0);
	for (size_t i = 0; i < D.size(); i++) D[i] = P.ink[i] && !P.pure[i] && P.vr[i] <= 0.6 * S && P.rendered[i] != R_STEM && P.rendered[i] != R_BEAM && P.rendered[i] != R_BAR;
	std::vector<int> dl;
	const int nd = label(D, W, H, true, dl);
	std::vector<Spot> all((size_t)nd + 1);
	for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) if (const int L = dl[(size_t)y * W + x]) {
		Spot& s = all[(size_t)L]; const size_t i = (size_t)y * W + x;
		s.m.add(x, y); s.x0 = std::min(s.x0, x); s.x1 = std::max(s.x1, x); s.y0 = std::min(s.y0, y); s.y1 = std::max(s.y1, y);
		s.head += P.rendered[i] == R_HEAD; s.row += P.rendered[i] == R_ROW; s.dc = std::max(s.dc, (double)P.dc[i]);
	}
	for (int y = 1; y + 1 < H; y++) for (int x = 1; x + 1 < W; x++) { // (lipită de altă cerneală decât un rând: bucata unui semn, nu un punct)
		const size_t i = (size_t)y * W + x;
		if (!P.ink[i] || dl[i] || P.pure[i] || (P.hr[i] > 0.6 * S && P.vr[i] <= 2 * P.cal.tl)) continue;
		int q = 0;
		for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) q = std::max(q, dl[(size_t)(y + dy) * W + x + dx]);
		if (q) all[(size_t)q].att += P.rendered[i] >= R_STEM && P.rendered[i] != R_HEAD ? 100 : 1; // (lipită de o tijă, de o grindă ori de o bară: a ei)
	}
	std::vector<Spot> out;
	for (int L = 1; L <= nd; L++) {
		Spot& s = all[(size_t)L];
		if (s.m.n < 0.35 * w * w || std::max(s.x1 - s.x0, s.y1 - s.y0) > 0.55 * S) continue;
		for (int y = s.y0; y <= s.y1; y++) for (int x = s.x0; x <= s.x1; x++) if (dl[(size_t)y * W + x] == L) s.px.push_back(y * W + x);
		// hârtia dimprejur: cât din inelul de o jumătate de S de lângă pată e altă cerneală decât liniile
		const Pt z = s.m.mean(); double ring = 0, dark = 0; const double r0 = 0.5 * std::max(s.x1 - s.x0, s.y1 - s.y0) + 2, r1 = r0 + 0.3 * S;
		for (int y = std::max(0, (int)(z.y - r1)); y <= std::min(H - 1, (int)(z.y + r1)); y++) for (int x = std::max(0, (int)(z.x - r1)); x <= std::min(W - 1, (int)(z.x + r1)); x++) {
			const size_t i = (size_t)y * W + x; const double d = norm(Pt{(double)x, (double)y} - z);
			if (d < r0 || d > r1 || dl[i] == L) continue;
			ring++; dark += P.ink[i] && !P.pure[i];
		}
		s.near = ring ? dark / ring : 0;
		out.push_back(s);
	}
	return out;
}

// cerneala care pleacă din vârful liber al tijei t spre dreapta: crește pe cerneala originală din fâșia de lângă vârf, trece peste
// liniile portativului și peste un gol cât penița, și se oprește la obiectele altora. `mine`: capul propriu care poate fi, de
// fapt, cerneala steagului (stă la vârf) ori −1; t: tija din citire (−1: o fâșie încă necitită)
Tip tipInk(const Page& P, const Stem& s, int t) {
	const int W = P.W, H = P.H; const double S = P.cal.S, w = P.cal.w;
	Tip o; o.len = norm(s.root - s.tip);
	const Pt u = (s.root - s.tip) * (1 / std::max(1e-9, o.len));
	const auto al = [&](int x, int y) { return dot(Pt{(double)x, (double)y} - s.tip, u); };
	const auto sd = [&](int x, int y) { const Pt q = Pt{(double)x, (double)y} - s.tip; return dot(q - u * dot(q, u), P.d0); };
	const double far = 2.4 * S, down = std::min(o.len, 4 * S), up = (t < 0 || (s.heads.size() == 1 && P.stems[(size_t)t].dir != s.dir) ? 1.0 : 0.6) * S; // (fâșia necitită se poate opri unde începe bucla)
	const auto line = [&](size_t i) { return P.pure[i] && P.vr[i] < 1.5 * P.cal.tl; };
	const auto open = [&](int x, int y) {
		if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return false;
		const size_t i = (size_t)y * W + x;
		if (!P.ink[i]) return false;
		const double a = al(x, y), d = sd(x, y);
		if (d <= 0.5 * w || d > far || a < -up || a > down) return false;
		if (P.rendered[i] == R_BEAM || P.rendered[i] == R_BAR || (P.rendered[i] == R_STEM && P.owner[i] != t)) return false;
		if (P.rendered[i] == R_HEAD) { const Head& h = P.heads[(size_t)P.owner[i]]; if (h.stem != t || dot(h.c - s.tip, u) > 0.5 * o.len) return false; }
		return true;
	};
	std::set<int> in;
	std::vector<int> q;
	const auto push = [&](int x, int y) { if (open(x, y) && !line((size_t)y * W + x) && in.insert(y * W + x).second) q.push_back(y * W + x); };
	const double near = 0.5 * w + std::max(w, 0.3 * S);
	for (double a = -0.4 * S; a <= 0.6 * S; a += 0.5) for (double d = 0.5 * w; d <= near; d += 0.5) { const Pt z = s.tip + u * a + P.d0 * d; push((int)std::lround(z.x), (int)std::lround(z.y)); }
	const int R = (int)std::ceil(P.cal.tl + 1);
	for (size_t h = 0; h < q.size(); h++) {
		const int x = q[h] % W, y = q[h] / W;
		for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) push(x + dx, y + dy);
		for (int e : {-1, 1}) if (y + e > 0 && y + e < H && line((size_t)(y + e) * W + x)) for (int g = 2; g <= R + 1; g++) for (int dx = -1; dx <= 1; dx++) if (y + e * g > 0 && y + e * g < H && x + dx > 0 && x + dx < W && !line((size_t)(y + e * g) * W + x + dx)) push(x + dx, y + e * g);
	}
	for (int i : in) {
		const int x = i % W, y = i / W; const double a = al(x, y), d = sd(x, y);
		o.px.push_back(i); o.a0 = std::min(o.a0, a); o.a1 = std::max(o.a1, a); o.d1 = std::max(o.d1, d); o.dc = std::max(o.dc, (double)P.dc[(size_t)i]);
		o.head += P.rendered[(size_t)i] == R_HEAD; o.stub += P.rendered[(size_t)i] == R_STEM;
	}
	for (int h : s.heads) if (dot(P.heads[(size_t)h].c - s.tip, u) < 0.5 * o.len) o.mine = h;
	// cârligele: bucățile de dincolo de o paralelă la tijă, numărate unde se despart cele mai multe (rândul de linie dintre două
	// bucăți ale aceleiași trăsături nu le desparte)
	for (double at = 0.5 * w + 0.15 * S; at <= 0.75 * S; at += 0.05 * S) {
		std::set<int> seen; std::vector<std::vector<int>> out;
		for (int i : o.px) if (sd(i % W, i / W) >= at && !seen.count(i)) {
			std::vector<int> c{i}; seen.insert(i); bool cut = false;
			const auto go = [&](int x, int y) { const int j = y * W + x; if (in.count(j) && sd(x, y) >= at && seen.insert(j).second) c.push_back(j); };
			for (size_t h = 0; h < c.size(); h++) {
				const int x = c[h] % W, y = c[h] / W;
				cut = cut || sd(x, y) < at + 1.5;
				for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) go(x + dx, y + dy);
				for (int e : {-1, 1}) if (line((size_t)(y + e) * W + x)) for (int g = 2; g <= R + 1; g++) for (int dx = -1; dx <= 1; dx++) go(x + dx, y + e * g);
			}
			if (cut && (double)c.size() >= w * w) out.push_back(c);
		}
		if (out.size() > o.hooks.size()) o.hooks = out;
	}
	// steag: atârnă de la vârf spre rădăcină cel puțin 0.6 S, nu fuge în lături (arcul, grinda) și e o trăsătură de peniță. Capul
	// propriu de la vârf e al lui doar dacă nu e plin ca un cap al scribului
	o.flag = !o.hooks.empty() && (int)o.hooks.size() <= 4 && o.a1 >= 0.6 * S && o.a1 <= std::max(0.8 * o.len, o.len - 0.4 * S) && o.d1 <= 1.7 * S && o.d1 >= 0.35 * S && (double)o.px.size() >= 0.8 * S * w && (o.mine < 0 || (o.dc < 0.85 * P.cal.headR && (P.heads[(size_t)o.mine].dash || !P.heads[(size_t)o.mine].hollow)));
	o.like = !o.hooks.empty() && o.hooks.size() <= 4 && o.a1 >= 0.35 * S && o.a1 - o.a0 >= 0.6 * S && o.d1 <= 1.8 * S && o.d1 >= 0.45 * S && o.dc < 0.9 * P.cal.headR && (double)o.px.size() >= S * w;
	const bool most = o.flag;
	o.flag = o.flag || (o.like && o.a1 - o.a0 >= 0.8 * S && o.d1 >= 0.6 * S && (o.mine < 0 || P.heads[(size_t)o.mine].dash)); // (bucla largă, cârligul lung cât tija: rămân ipoteze)
	o.sure = most && o.a0 <= 0.3 * S && o.d1 <= 1.4 * S && o.d1 - 0.4 * S <= o.a1 - o.a0;
	return o;
}

// scara de linii suplimentare din fața rădăcinii unei tije și capul de pe ultima ei treaptă. Linia: un rând lung cât un cap și subțire
// cât penița; capul: cerneala care rămâne, lipită de ultima linie ori imediat dincolo de ea. Scara se scrie doar pentru un cap
Ladder ladder(const Page& P, const Stem& s, int t) {
	const int W = P.W, H = P.H; const double S = P.cal.S, w = P.cal.w;
	Ladder o;
	if (P.staves.empty()) return o;
	double bd = 1e18; const Staff* f = nullptr;
	for (const Staff& q : P.staves) { const double d = std::fabs(s.root.y - 0.5 * (q.yAt(0, s.root.x) + q.yAt(4, s.root.x))); if (d < bd) { bd = d; f = &q; } }
	const double out = s.root.y < s.tip.y ? -1 : 1; // (încotro e capul: în susul ori în josul paginii)
	const auto off = [&](double x, double y) { return out * (y - f->yAt(out < 0 ? 0 : 4, x)) / f->S; }; // cât dincolo de linia de margine, în S
	const double r0 = off(s.root.x, s.root.y);
	if (r0 < -1.6 || r0 > 6) return o; // (tija se poate opri în portativ, înaintea scării)
	const Pt c0 = s.root - P.d0 * (0.35 * S * s.dir);
	const int x0 = std::max(1, (int)(c0.x - 1.1 * S)), x1 = std::min(W - 2, (int)(c0.x + 1.1 * S));
	const auto row = [&](double v, double x) { return f->yAt(out < 0 ? 0 : 4, x) + out * v * f->S; };
	const auto ink = [&](int x, int y) { const size_t i = (size_t)y * W + x; return P.ink[i] && P.rendered[i] != R_BEAM && P.rendered[i] != R_BAR && !(P.rendered[i] == R_STEM && P.owner[i] != t) && !(P.rendered[i] == R_HEAD && (t < 0 || P.heads[(size_t)P.owner[i]].stem != t) && P.heads[(size_t)P.owner[i]].stem >= 0); };
	const auto flat = [&](size_t i) { return P.hr[i] >= 0.6 * S && P.vr[i] <= std::max(1.8 * w, 2.5 * P.cal.tl); };
	// treptele: câte coloane ale ferestrei au, la aceeași înălțime (± aplecarea mâinii), cerneală de linie
	std::vector<std::pair<double, double>> rung; // (v, lungimea)
	for (double v = 0.5; v <= 7; v += 0.05) {
		double best = 0;
		for (double tilt = -0.2; tilt <= 0.21; tilt += 0.05) {
			double run = 0, gap = 0;
			for (int x = x0; x <= x1; x++) {
				const int y = (int)std::lround(row(v, x) + tilt * (x - c0.x));
				if (y < 2 || y >= H - 2) break;
				bool on = false;
				for (int e = -1; e <= 1; e++) on = on || (ink(x, y + e) && (flat((size_t)(y + e) * W + x) || P.vr[(size_t)(y + e) * W + x] > 1.8 * w));
				if (on) { run++; gap = 0; } else if (++gap > 0.12 * S) { best = std::max(best, run); run = 0; }
			}
			best = std::max(best, run);
		}
		rung.push_back({v, best / S});
	}
	// capul: cerneala care nu e linie, de la ½ S înaintea liniei până la 1.3 S dincolo de ea
	const auto body = [&](double at) {
		std::set<int> in; Mom big;
		const auto mine = [&](int x, int y) { if (x < x0 || x > x1 || y < 1 || y >= H - 1) return false; const size_t i = (size_t)y * W + x; const double v = off(x, y); return v >= at - 0.55 && v <= at + 1.3 && ink(x, y) && !flat(i) && !P.pure[i] && P.rendered[i] != R_STEM; };
		const int ya = (int)row(at - 0.6, c0.x), yb = (int)row(at + 1.35, c0.x);
		for (int y = std::max(1, std::min(ya, yb) - 3); y <= std::min(H - 2, std::max(ya, yb) + 3); y++) for (int x = x0; x <= x1; x++) if (mine(x, y) && in.insert(y * W + x).second) {
			std::vector<int> q{y * W + x}; Mom m; double a = 1e9, b = -1e9, cut = 0;
			for (size_t h = 0; h < q.size(); h++) for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) if (const int X = q[h] % W + dx, Y = q[h] / W + dy; mine(X, Y) && in.insert(Y * W + X).second) q.push_back(Y * W + X);
			for (int i : q) { m.add(i % W, i / W); a = std::min(a, (double)(i / W)); b = std::max(b, (double)(i / W)); cut += i % W == x0 || i % W == x1; }
			if (b - a + 1 < 0.35 * S || b - a + 1 > 1.7 * S || cut > w || std::fabs(m.mean().x - c0.x) > 0.7 * S || std::fabs(off(m.mean().x, m.mean().y) - at) > 0.95) continue;
			if (m.n > big.n) big = m;
		}
		return big;
	};
	// linia următoare a scării, la mai puțin de un spațiu și jumătate de cea dinainte; scara se termină la capul de pe ea
	for (double at = 0;;) {
		int b = -1;
		for (size_t k = 0; k < rung.size(); k++) if (rung[k].first >= at + 0.55 && rung[k].first <= at + 1.5 && rung[k].second >= 0.75) {
			if (b >= 0 && rung[k].first > rung[(size_t)b].first + 0.4) break;
			int thin = 0, all = 0; // (o linie: subțire, cu hârtie deasupra ori dedesubt pe cea mai mare parte a ei)
			for (int x = x0; x <= x1; x++) for (int e = -2; e <= 2; e++) { const int y = (int)std::lround(row(rung[k].first, x)) + e; if (y < 1 || y >= H - 1) continue; const size_t i = (size_t)y * W + x; if (ink(x, y)) { all++; thin += flat(i); } }
			if (2 * thin < all) continue;
			if (b < 0 || rung[k].second > rung[(size_t)b].second) b = (int)k;
		}
		if (b < 0) return o;
		o.last = at = rung[(size_t)b].first; o.n++;
		if (const Mom m = body(at); m.n >= 0.5 * S * w && m.n >= 0.25 * PI * P.cal.headR * P.cal.headR) { o.m = m; o.ok = true; return o; }
	}
}

// capul citit e, de fapt, o linie suplimentară: în elipsa lui nu e aproape nimic altceva decât rânduri lungi și subțiri
bool isRung(const Page& P, const Head& h) {
	const double S = P.cal.S, w = P.cal.w, cs = std::cos(h.ang), sn = std::sin(h.ang);
	double all = 0, flat = 0;
	for (int y = std::max(0, (int)(h.c.y - S)); y <= std::min(P.H - 1, (int)(h.c.y + S)); y++) for (int x = std::max(0, (int)(h.c.x - S)); x <= std::min(P.W - 1, (int)(h.c.x + S)); x++) {
		const size_t i = (size_t)y * P.W + x; const double dx = x - h.c.x, dy = y - h.c.y;
		if (!P.ink[i] || P.rendered[i] == R_STEM || std::hypot((dx * cs + dy * sn) / std::max(1.0, h.a), (dy * cs - dx * sn) / std::max(1.0, h.b)) > 1.15) continue;
		all++; flat += P.hr[i] >= 0.6 * S && P.vr[i] <= std::max(1.8 * w, 2.5 * P.cal.tl);
	}
	return all > 0 && flat >= 0.75 * all;
}

// alterația citită drept notă: o bucată de cerneală de sine stătătoare, cu ochi de hârtie și brațe de diez, becar ori bemol, așezată
// chiar înaintea unui cap de pe treapta ochiului. „Capetele” și „tijele” din ea sunt trăsăturile ei
bool dropSigns(Page& P) {
	const int W = P.W; const double S = P.cal.S;
	std::vector<int> lab;
	const int n = label(P.closed, W, P.H, true, lab);
	std::vector<std::vector<int>> px((size_t)n + 1);
	for (size_t i = 0; i < lab.size(); i++) if (lab[i] > 0) px[(size_t)lab[i]].push_back((int)i);
	const auto ofHead = [&](const Head& h) { // bucata care ține cea mai multă cerneală a capului
		std::map<int, int> m; int best = 0;
		const double cs = std::cos(h.ang), sn = std::sin(h.ang);
		for (int y = std::max(0, (int)(h.c.y - S)); y <= std::min(P.H - 1, (int)(h.c.y + S)); y++) for (int x = std::max(0, (int)(h.c.x - S)); x <= std::min(W - 1, (int)(h.c.x + S)); x++) if (const int l = lab[(size_t)y * W + x]; l > 0) { const double dx = x - h.c.x, dy = y - h.c.y; if (std::hypot((dx * cs + dy * sn) / std::max(1.0, h.a), (dy * cs - dx * sn) / std::max(1.0, h.b)) <= 1.1) m[l]++; }
		for (const auto& k : m) if (!best || k.second > m[best]) best = k.first;
		return best;
	};
	const auto ofStem = [&](const Stem& t) { std::map<int, int> m; int best = 0; for (double q = 0; q <= 1; q += 0.02) { const Pt z = t.s.a + (t.s.b - t.s.a) * q; const int x = (int)std::lround(z.x), y = (int)std::lround(z.y); if (x >= 0 && y >= 0 && x < W && y < P.H) if (const int l = lab[(size_t)y * W + x]; l > 0) m[l]++; } for (const auto& k : m) if (!best || k.second > m[best]) best = k.first; return best; };
	std::vector<int> hl, sl;
	for (const Head& h : P.heads) hl.push_back(ofHead(h));
	for (const Stem& t : P.stems) sl.push_back(ofStem(t));
	Mask out(P.stems.size(), 0), drop(P.heads.size(), 0);
	std::set<int> seen;
	bool any = false;
	for (int l : hl) if (l && seen.insert(l).second) {
		int x0 = 1 << 30, x1 = -1, y0 = 1 << 30, y1 = -1;
		for (int i : px[(size_t)l]) { x0 = std::min(x0, i % W); x1 = std::max(x1, i % W); y0 = std::min(y0, i / W); y1 = std::max(y1, i / W); }
		const double w = (x1 - x0 + 1) / S, h = (y1 - y0 + 1) / S, full = (double)px[(size_t)l].size() / ((x1 - x0 + 1.0) * (y1 - y0 + 1.0));
		if (w > 2.6 || h > 4.6 || h < 1.25 || w < 0.4) continue;
		const Knot k = knot(P, px[(size_t)l], S);
		// (capul de după semn, pe treapta ochiului ori, fără ochi citit, în dreptul semnului)
		const bool eye = k.cls && !k.full;
		bool next = false, tail = false;
		for (size_t q = 0; q < P.heads.size(); q++) {
			const Head& z = P.heads[q];
			if (hl[q] == l) tail = tail || (z.stem >= 0 && sl[(size_t)z.stem] == l);
			else next = next || (z.stem >= 0 && z.c.x > x1 && z.c.x - z.a - x1 < 1.2 * S && (eye ? std::fabs(z.c.y - k.y) <= 0.6 * S : z.c.y >= y0 && z.c.y <= y1));
		}
		if (!next || (!eye && (tail || full >= 0.6))) continue; // (nota adevărată își ține tija în aceeași bucată de cerneală)
		for (size_t q = 0; q < P.heads.size(); q++) if (hl[q] == l) { drop[q] = 1; if (P.heads[q].stem >= 0) { auto& g = P.stems[(size_t)P.heads[q].stem].heads; g.erase(std::remove(g.begin(), g.end(), (int)q), g.end()); P.heads[q].stem = -1; } any = true; }
		for (size_t t = 0; t < P.stems.size(); t++) if (sl[t] == l) out[t] = 1;
	}
	// (tija rămasă fără niciun cap iese și ea)
	for (size_t t = 0; t < P.stems.size(); t++) if (P.stems[t].heads.empty() && std::any_of(P.heads.begin(), P.heads.end(), [&](const Head& z) { return drop[(size_t)(&z - P.heads.data())] && norm(z.c - P.stems[t].root) <= 2 * S; })) out[t] = 1;
	if (any) discard(P, out, drop);
	return any;
}

// cât lipsește din liniile suplimentare cerute de un cap aflat la poziția hp (0 … 4 = liniile portativului), în linii
double ledgerLack(const Page& P, double hp, Pt c) {
	const double S = P.cal.S; const int W = P.W, H = P.H;
	double lack = 0;
	for (int l = hp < 0 ? -1 : 5; hp < 0 ? l >= hp - 0.25 : l <= hp + 0.25; l += hp < 0 ? -1 : 1) {
		double got = 0, tot = 0;
		for (double q = -0.75 * S; q <= 0.75 * S; q += 1, tot++) {
			const Pt z = c + P.d0 * q + P.n0 * ((l - hp) * S);
			bool in = false;
			for (double r = -0.25 * S; r <= 0.25 * S && !in; r += 0.5) { const int x = (int)std::lround(z.x + P.n0.x * r), y = (int)std::lround(z.y + P.n0.y * r); in = x >= 0 && y >= 0 && x < W && y < H && P.ink[(size_t)y * W + x]; }
			got += in;
		}
		lack += 1 - got / tot;
	}
	return lack;
}

} // namespace e2
