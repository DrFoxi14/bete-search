/* engine2 · bucla închisă: cerneala neexplicată I \ R(M) propune semnele care lipsesc, judecate cu scrisul paginii însăși.
   Alfabetul scribului nu e desenat de noi: fiecare bucată de cerneală a paginii (tot ce nu e tijă, grindă, bară ori rând)
   e un exemplar, cu clasa pe care i-o dă citirea de până acum — cap, steag, punct, pauză, alterație, arc, neritmic. O bucată
   necitită ia clasa celor mai apropiate exemplare (distanța Chamfer în ambele sensuri, raportată la cerneala lor), toate
   clasele concurând deodată. Un cap găsit astfel intră în citire doar acolo unde scribul își pune capetele față de tijă:
   locul lui, măsurat față de rădăcina tijei, cade în norul locurilor de pe pagină. Apoi pagina se redesenează și se reia. */
#include "core.hpp"
#include <map>

namespace e2 {

// tijele scoase (cu capetele și grinzile lor) și capetele scoase ies din pagină; indicii celorlalte se refac
void discard(Page& P, const Mask& out, Mask drop) {
	drop.resize(P.heads.size(), 0);
	std::vector<int> sm(P.stems.size(), -1), hm(P.heads.size(), -1);
	std::vector<Stem> ns; std::vector<Head> nh;
	for (size_t s = 0; s < P.stems.size(); s++) if (!out[s]) { sm[s] = (int)ns.size(); ns.push_back(P.stems[s]); ns.back().heads.clear(); } else P.segs[(size_t)P.stems[s].seg].used = 0;
	for (size_t q = 0; q < P.heads.size(); q++) if (Head h = P.heads[q]; !drop[q] && (h.stem < 0 || sm[(size_t)h.stem] >= 0)) { hm[q] = (int)nh.size(); if (h.stem >= 0) { h.stem = sm[(size_t)h.stem]; ns[(size_t)h.stem].heads.push_back((int)nh.size()); } nh.push_back(h); }
	P.beams.erase(std::remove_if(P.beams.begin(), P.beams.end(), [&](const Beam& b) { return (b.s1 >= 0 && out[(size_t)b.s1]) || (b.s2 >= 0 && out[(size_t)b.s2]); }), P.beams.end());
	for (Beam& b : P.beams) { if (b.s1 >= 0) b.s1 = sm[(size_t)b.s1]; if (b.s2 >= 0) b.s2 = sm[(size_t)b.s2]; }
	P.signs.erase(std::remove_if(P.signs.begin(), P.signs.end(), [&](const Sign& z) { return z.head >= 0 && z.head < (int)hm.size() && hm[(size_t)z.head] < 0; }), P.signs.end());
	for (Sign& z : P.signs) if (z.head >= 0 && z.head < (int)hm.size()) z.head = hm[(size_t)z.head];
	P.stems.swap(ns); P.heads.swap(nh);
}

namespace {

constexpr int GW = 22, GH = 26, GC = 6, NC = GW * GH; // tiparul: 3⅔ S × 4⅓ S, S/6 pe celulă
struct Piece : Raster<GW, GH> { Mom m; int x0 = 1 << 30, x1 = -1, y0 = 1 << 30, y1 = -1, cls = C_NONE, id = 0, head = -1, stem = -1; std::array<double, C_N> vote{}; double mass = 0;
	void add(int x, int y) { m.add(x, y); x0 = std::min(x0, x); x1 = std::max(x1, x); y0 = std::min(y0, y); y1 = std::max(y1, y); }
};

// cuantila q a valorilor (0 dacă nu sunt)
double quantile(std::vector<double> v, double q) { std::sort(v.begin(), v.end()); return v.empty() ? 0 : v[(size_t)(q * (double)(v.size() - 1))]; }

// capul scris de o pată: elipsa momentelor ei
Head headOf(const Mom& m, bool hollow) {
	Head h; double l1, l2; Pt ax;
	m.pca(l1, l2, ax);
	h.c = m.mean(); h.a = 2 * std::sqrt(l1); h.b = 2 * std::sqrt(l2); h.ang = std::atan2(ax.y, ax.x); h.area = m.n; h.hollow = hollow; h.dash = !hollow;
	return h;
}

// partea din cerneala celor două pe care cealaltă n-o explică: 0 = același semn, 1 = nimic comun
double apart(const Piece& a, const Piece& b) { return a.gap(b) / std::max(1e-9, a.mass + b.mass); }

struct Alphabet {
	static constexpr int K = 9;
	std::vector<int> lab; // pixel → bucata
	std::vector<Piece> G;
	bool ok = false;
	double R = 0; // raza paginii: cât e de departe, de obicei, o notă de al K-lea exemplar
	std::array<double, C_N> many{};
	double share(const Piece& q, int c) const { double sum = 0; for (double v : q.vote) sum += v; return sum > 0 ? q.vote[(size_t)c] / sum : 0; }
	int wins(const Piece& q) const { for (int c = 1; c < C_N; c++) if (share(q, c) > 0.5) return c; return C_NONE; }
	// votul celor mai apropiate K exemplare din rază; o clasă cu multe exemplare are oricum vecini apropiați: votul unuia se
	// împarte la √ numărul lor
	void hear(Piece& q, const std::array<std::pair<double, int>, K>& nb) const { for (const auto& e : nb) if (e.second >= 0 && e.first <= R) { const size_t c = (size_t)G[(size_t)e.second].cls; q.vote[c] += 1 / std::sqrt(many[c]); } }
	std::array<std::pair<double, int>, K> closest(const Piece& q, int self) const {
		std::array<std::pair<double, int>, K> o;
		o.fill({1e9, -1});
		for (size_t j = 0; j < G.size(); j++) if ((int)j != self && G[j].cls != C_NONE) { const double d = apart(q, G[j]); if (d < o[K - 1].first) { o[K - 1] = {d, (int)j}; std::sort(o.begin(), o.end()); } }
		return o;
	}
};

// tiparul unei bucăți: cerneala ei, pe celulele semnului, în jurul mijlocului ei
void cast(const Page& P, const std::vector<int>& lab, Piece& q) {
	const double S = P.cal.S;
	const Pt c{(q.x0 + q.x1) / 2.0, (q.y0 + q.y1) / 2.0};
	std::array<double, NC> s{};
	for (int y = q.y0; y <= q.y1; y++) for (int x = q.x0; x <= q.x1; x++) if (const size_t i = (size_t)y * P.W + x; lab[i] == q.id) {
		const Pt d = Pt{(double)x, (double)y} - c;
		const int a = (int)std::floor(dot(d, P.d0) / S * GC + GW / 2.0), b = (int)std::floor(dot(d, P.n0) / S * GC + GH / 2.0);
		if (a >= 0 && b >= 0 && a < GW && b < GH) s[(size_t)(b * GW + a)] += P.I[i];
	}
	for (size_t i = 0; i < NC; i++) { q.on[i] = (uint8_t)std::lround(255 * std::min(1.0, s[i] * GC * GC / (S * S))); q.mass += q.on[i] / 255.0; }
	q.finish();
}

// un exemplar al profilului scribului, pe celulele alfabetului
void lay(const Mark& m, Piece& q) {
	std::array<double, NC> s{};
	const double r = (double)GC / MARK;
	for (int y = 0; y < m.h; y++) for (int x = 0; x < m.w; x++) if (m.on[(size_t)(y * m.w + x)]) {
		const int a = (int)std::floor((x + 0.5 - m.w / 2.0) * r + GW / 2.0), b = (int)std::floor((y + 0.5 - m.h / 2.0) * r + GH / 2.0);
		if (a >= 0 && b >= 0 && a < GW && b < GH) s[(size_t)(b * GW + a)] += r * r;
	}
	for (size_t i = 0; i < NC; i++) { q.on[i] = (uint8_t)std::lround(255 * std::min(1.0, s[i])); q.mass += q.on[i] / 255.0; }
	q.finish();
}

// alfabetul paginii: bucățile de cerneală, clasa citirii și votul celor mai apropiate exemplare. `whole`: cu tija la un loc
// (nota întreagă, alterația, litera); altfel fără tije (capul, steagul, punctul, liniuța)
Alphabet learn(const Page& P, bool whole) {
	const double S = P.cal.S, w = P.cal.w;
	const int W = P.W, H = P.H;
	constexpr int K = Alphabet::K;
	Alphabet A;
	Mask g((size_t)W * H, 0);
	for (size_t i = 0; i < g.size(); i++) g[i] = P.ink[i] && !(P.pure[i] && P.vr[i] < 1.5 * P.cal.tl) && (whole || P.rendered[i] != R_STEM) && P.rendered[i] != R_BEAM && P.rendered[i] != R_BAR;
	const int n = label(g, W, H, true, A.lab);
	std::vector<Piece> all((size_t)n + 1);
	std::vector<std::array<int, C_N>> tally((size_t)n + 1);
	std::vector<int> size(P.heads.size(), 0); // (exemplarul unui cap e capul întreg, nu fărâma lui tăiată de un rând)
	for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) if (const size_t i = (size_t)y * W + x; const int l = A.lab[i]) {
		Piece& q = all[(size_t)l];
		q.add(x, y);
		if (P.rendered[i] == R_HEAD) { size[(size_t)P.owner[i]]++; if (P.heads[(size_t)P.owner[i]].stem >= 0) { tally[(size_t)l][C_HEAD]++; q.head = P.owner[i]; } }
		else if (P.rendered[i] == R_STEM) q.stem = P.owner[i];
		else if (P.read[i]) tally[(size_t)l][P.read[i]]++;
	}
	for (int l = 1; l <= n; l++) {
		Piece& q = all[(size_t)l];
		if (q.m.n < 0.5 * w * w || q.x1 - q.x0 > 4 * S || q.y1 - q.y0 > 5 * S) continue;
		const auto& t = tally[(size_t)l];
		const int c = whole && q.stem >= 0 ? C_HEAD : (int)(std::max_element(t.begin(), t.end()) - t.begin());
		if (t[(size_t)c] > 0 && (whole || c != C_HEAD || q.head < 0 || t[C_HEAD] >= 0.6 * size[(size_t)q.head])) q.cls = c;
		q.id = l;
		A.G.push_back(q);
	}
	std::vector<Piece>& G = A.G;
	par((int)G.size(), [&](int k) { cast(P, A.lab, G[(size_t)k]); });
	// (și exemplarele aceleiași mâini de pe alte pagini, ori hotărâte de om; bucata lor nu e pe pagina aceasta: id 0)
	const size_t here = G.size();
	if (!whole) for (const Mark& m : P.hand) {
		const int c = std::strchr("HO", m.k) ? C_HEAD : std::strchr("fgh", m.k) ? C_FLAG : m.k == 'p' ? C_DOT : std::strchr("qestw", m.k) ? C_REST : std::strchr("#bn", m.k) ? C_SIGN : m.k == '-' ? C_OTHER : C_NONE;
		if (c != C_NONE) { Piece q; q.cls = c; q.mass = 0; G.push_back(q); lay(m, G.back()); }
	}
	std::vector<std::array<std::pair<double, int>, K>> nb(G.size());
	par((int)G.size(), [&](int k) { nb[(size_t)k] = A.closest(G[(size_t)k], k); });
	std::vector<double> rad;
	for (size_t k = 0; k < here; k++) if (G[k].cls == C_HEAD) rad.push_back(nb[k][K - 1].first);
	if (rad.size() < 2 * K) return A;
	A.R = quantile(rad, 0.95);
	for (const Piece& q : G) A.many[(size_t)q.cls]++;
	for (size_t k = 0; k < G.size(); k++) A.hear(G[k], nb[k]);
	A.ok = true;
	return A;
}

} // namespace

// aceeași pată citită de două ori: pe aceeași parte a tijei, două capete stau la cel puțin o terță (S) unul de altul. Din două mai
// apropiate rămâne cel cu mai multă cerneală în elipsa lui
bool oneEach(Page& P) {
	const double S = P.cal.S;
	Mask out(P.stems.size(), 0), drop(P.heads.size(), 0);
	bool any = false;
	const auto fill = [&](const Head& h) {
		double all = 0, on = 0;
		const double cs = std::cos(h.ang), sn = std::sin(h.ang), a = std::max(0.3 * S, h.a + h.ring), b = std::max(0.2 * S, h.b + h.ring);
		for (int y = std::max(0, (int)(h.c.y - S)); y <= std::min(P.H - 1, (int)(h.c.y + S)); y++) for (int x = std::max(0, (int)(h.c.x - S)); x <= std::min(P.W - 1, (int)(h.c.x + S)); x++) { const double dx = x - h.c.x, dy = y - h.c.y; if (std::hypot((dx * cs + dy * sn) / a, (dy * cs - dx * sn) / b) <= 1) { all++; on += P.ink[(size_t)y * P.W + x]; } }
		return on / std::max(1.0, all);
	};
	for (Stem& t : P.stems) for (size_t a = 0; a < t.heads.size(); a++) for (size_t b = a + 1; b < t.heads.size(); b++) {
		const int p = t.heads[a], q = t.heads[b];
		const Head &g = P.heads[(size_t)p], &h = P.heads[(size_t)q];
		if (drop[(size_t)p] || drop[(size_t)q] || norm(g.c - h.c) >= 0.65 * S || std::fabs(dot(g.c - h.c, P.d0)) > 0.5 * S) continue;
		drop[(size_t)(g.hollow != h.hollow ? (g.hollow ? q : p) : fill(g) >= fill(h) ? q : p)] = 1; any = true;
	}
	if (!any) return false;
	for (size_t h = 0; h < P.heads.size(); h++) if (drop[h] && P.heads[h].stem >= 0) { auto& g = P.stems[(size_t)P.heads[h].stem].heads; g.erase(std::remove(g.begin(), g.end(), (int)h), g.end()); P.heads[h].stem = -1; }
	discard(P, out, drop);
	return true;
}

// scara: linia suplimentară citită drept cap iese, iar capul de pe ultima ei treaptă intră în locul ei
bool climbDown(Page& P) {
	const double S = P.cal.S;
	Mask out(P.stems.size(), 0), drop(P.heads.size(), 0);
	bool any = false;
	const auto within = [&](const Head& h, Pt c) { const double cs = std::cos(h.ang), sn = std::sin(h.ang), dx = c.x - h.c.x, dy = c.y - h.c.y; return std::hypot((dx * cs + dy * sn) / std::max(1.0, h.a), (dy * cs - dx * sn) / std::max(1.0, h.b)) <= 1.1; };
	for (size_t s = 0; s < P.stems.size(); s++) if (!P.stems[s].heads.empty()) {
		const Ladder l = ladder(P, P.stems[s], (int)s);
		if (!l.n) continue;
		const Pt c = l.ok ? l.m.mean() : Pt{0, 0};
		std::vector<int> stay, gone;
		for (int h : P.stems[s].heads) (isRung(P, P.heads[(size_t)h]) || (l.ok && P.heads[(size_t)h].dash && norm(P.heads[(size_t)h].c - c) > 0.3 * S && within(P.heads[(size_t)h], c)) ? gone : stay).push_back(h);
		if (gone.empty() || (!l.ok && stay.empty())) continue;
		if (l.ok && std::any_of(P.heads.begin(), P.heads.end(), [&](const Head& h) { return h.stem >= 0 && h.stem != (int)s && norm(h.c - c) <= 0.6 * S; })) continue;
		for (int h : gone) { drop[(size_t)h] = 1; P.heads[(size_t)h].stem = -1; }
		P.stems[s].heads = stay; any = true;
		if (!l.ok || std::any_of(stay.begin(), stay.end(), [&](int h) { return norm(P.heads[(size_t)h].c - c) <= 0.5 * S; })) continue;
		Head h = headOf(l.m, false); h.stem = (int)s;
		for (size_t k = 0; k < P.heads.size(); k++) if (P.heads[k].stem < 0 && norm(P.heads[k].c - h.c) <= 0.5 * S) drop[k] = 1;
		P.stems[s].heads.push_back((int)P.heads.size()); P.heads.push_back(h); drop.push_back(0);
	}
	if (any) discard(P, out, drop);
	return any;
}

int closeLoop(Page& P, int pass) {
	const double S = P.cal.S;
	const int was = (int)P.heads.size();
	constexpr int K = Alphabet::K;
	P.says.assign(P.ink.size(), C_NONE);
	int found = 0;
	// 1. notele întregi: tija fără grindă a cărei bucată seamănă cu semnele care nu sunt note mai mult decât aproape orice
	// notă sigură a paginii (cea legată prin grinzi) iese din citire (o singură dată: pe citirea detecției)
	const Alphabet N = learn(P, true);
	std::vector<uint8_t> out(P.stems.size(), 0), tied(P.stems.size(), 0);
	for (const Beam& b : P.beams) for (int s : {b.s1, b.s2}) if (s >= 0) tied[(size_t)s] = 1;
	if (N.ok && !pass) {
		const auto odd = [&](const Piece& q) { return N.share(q, C_SIGN) + N.share(q, C_REST) + N.share(q, C_OTHER); };
		std::vector<double> sure;
		for (const Piece& q : N.G) if (q.stem >= 0 && tied[(size_t)q.stem]) sure.push_back(odd(q));
		const double lim = sure.empty() ? 1 : std::max(0.5, quantile(sure, 0.95));
		for (const Piece& q : N.G) if (q.stem >= 0 && !tied[(size_t)q.stem]) {
			double note = 1e9, other = 1e9;
			for (const Piece& r : N.G) if (&r != &q) { if (r.cls == C_HEAD) note = std::min(note, apart(q, r)); else if (r.cls == C_SIGN || r.cls == C_OTHER) other = std::min(other, apart(q, r)); }
			if (odd(q) > lim && other < note) out[(size_t)q.stem] = 1;
		}
	}
	// (nota citită invers: steagul luat drept cap; cerneala ei se propune din nou, în ambele sensuri)
	const auto park = [&](size_t s) { out[s] = 1; Offer o; o.st = P.stems[s]; o.hd = P.heads[(size_t)P.stems[s].heads[0]]; P.parked.push_back(o); };
	if (!pass) for (size_t s = 0; s < out.size(); s++) if (!tied[s] && P.stems[s].heads.size() == 1 && P.turned[s] > 0.5) park(s);
	// bucățile fără tije
	const Alphabet A = learn(P, false);
	if (!A.ok) return 0;
	std::vector<int> cls((size_t)*std::max_element(A.lab.begin(), A.lab.end()) + 1, C_NONE);
	for (const Piece& q : A.G) if (q.cls == C_NONE || q.cls == C_OTHER) cls[(size_t)q.id] = A.wins(q);
	for (size_t i = 0; i < P.says.size(); i++) if (A.lab[i]) P.says[i] = (uint8_t)cls[(size_t)A.lab[i]];
	// steag ori cap: „capul” unei tije fără grindă, scris mai degrabă ca steagurile paginii decât ca notele ei, și pe care
	// întoarcerea notei nu-l contrazice, e un steag
	std::vector<uint8_t> hook(P.stems.size(), 0);
	for (const Piece& q : A.G) if (q.head >= 0) if (const int s = P.heads[(size_t)q.head].stem; s >= 0 && !tied[(size_t)s] && P.stems[(size_t)s].heads.size() == 1) {
		const double d = A.share(q, C_FLAG) - A.share(q, C_HEAD);
		hook[(size_t)s] = d > 0 && P.turned[(size_t)s] + d > 0;
	}
	// (nota dintr-un grup — grinzi, tije și capete la un loc, mai mare decât orice semn — nu are bucata ei: votează
	// cerneala capului propus, singură)
	std::vector<int> cut(P.ink.size(), 0);
	const auto alone = [&](const Head& h) {
		Piece q; q.id = 1;
		std::vector<size_t> on;
		const double cs = std::cos(h.ang), sn = std::sin(h.ang);
		for (int y = std::max(0, (int)(h.c.y - S)); y <= std::min(P.H - 1, (int)(h.c.y + S)); y++) for (int x = std::max(0, (int)(h.c.x - S)); x <= std::min(P.W - 1, (int)(h.c.x + S)); x++) {
			const size_t i = (size_t)y * P.W + x; const double dx = x - h.c.x, dy = y - h.c.y;
			if (!P.ink[i] || (P.pure[i] && P.vr[i] < 1.5 * P.cal.tl) || P.rendered[i] >= R_STEM || std::hypot((dx * cs + dy * sn) / (h.a + 0.15 * S), (dy * cs - dx * sn) / (h.b + 0.15 * S)) > 1) continue;
			cut[i] = 1; on.push_back(i); q.add(x, y);
		}
		if (on.empty()) return 0.0;
		cast(P, cut, q); A.hear(q, A.closest(q, -1));
		for (size_t i : on) cut[i] = 0;
		return A.share(q, C_HEAD);
	};
	// (cerneala unui steag citit de la tija lui nu mai e capul altei note)
	Mask held(P.ink.size(), 0);
	for (size_t s = 0; s < P.stems.size(); s++) if (!tied[s] && !P.stems[s].heads.empty()) if (const Tip q = tipInk(P, P.stems[s], (int)s); q.flag && q.mine < 0) for (int i : q.px) held[(size_t)i] = 1;
	const auto flagged = [&](const Head& h) {
		int all = 0, on = 0;
		const double cs = std::cos(h.ang), sn = std::sin(h.ang);
		for (int y = std::max(0, (int)(h.c.y - S)); y <= std::min(P.H - 1, (int)(h.c.y + S)); y++) for (int x = std::max(0, (int)(h.c.x - S)); x <= std::min(P.W - 1, (int)(h.c.x + S)); x++) if (const size_t i = (size_t)y * P.W + x; P.ink[i] && !P.pure[i]) { const double dx = x - h.c.x, dy = y - h.c.y; if (std::hypot((dx * cs + dy * sn) / std::max(1.0, h.a), (dy * cs - dx * sn) / std::max(1.0, h.b)) <= 1.2) { all++; on += held[i]; } }
		return 2 * on > all;
	};
	// 2. notele propuse de cerneala rămasă (fâșie + pată la rădăcină): intră cele a căror bucată, întreagă ori doar capul, e
	// scrisă ca notele paginii și care, redesenate, lasă mult mai puțină cerneală neexplicată decât lipsa lor
	{
		const auto at = [&](const Alphabet& Z, Pt a, Pt b, double r) { // votul bucății care ține cea mai multă cerneală în jurul lui ab
			std::map<int, int> m; int l = 0;
			for (double q = 0; q <= 1; q += 0.02) for (double x = -r; x <= r; x += 1) { const Pt z = a + (b - a) * q + P.d0 * x; const int px = (int)std::lround(z.x), py = (int)std::lround(z.y); if (px >= 0 && py >= 0 && px < P.W && py < P.H) if (const int L = Z.lab[(size_t)py * P.W + px]) m[L]++; }
			for (const auto& k : m) if (!l || k.second > m[l]) l = k.first;
			for (const Piece& q : Z.G) if (q.id == l && (q.cls != C_HEAD || q.head < 0)) return Z.share(q, C_HEAD);
			return 0.0;
		};
		// (cerneala cheii, a armurii și a cifrelor metrului e citită: nu mai poate fi o notă)
		const auto figure = [&](Pt c) {
			const auto on = [&](const std::vector<int>& l) { int x0 = P.W, x1 = -1, y0 = P.H, y1 = -1; for (int i : l) { x0 = std::min(x0, i % P.W); x1 = std::max(x1, i % P.W); y0 = std::min(y0, i / P.W); y1 = std::max(y1, i / P.W); } return c.x >= x0 && c.x <= x1 && c.y >= y0 && c.y <= y1; };
			return std::any_of(P.pre.begin(), P.pre.end(), [&](const Preamble& p) { return (p.key != 99 && on(p.signs)) || std::any_of(p.ink.begin(), p.ink.end(), on); });
		};
		std::vector<Offer> in;
		std::sort(P.offers.begin(), P.offers.end(), [](const Offer& a, const Offer& b) { return a.e < b.e; });
		for (const Offer& o : P.offers) {
			if (o.e >= 0.8 * o.none || figure(o.hd.c) || flagged(o.hd)) continue;
			double v = std::max(N.ok ? at(N, o.st.root, o.st.tip, 0) : 0, at(A, o.hd.c - P.n0 * (0.3 * S), o.hd.c + P.n0 * (0.3 * S), 0.3 * S));
			if (!o.tie.empty()) v = std::max(v, alone(o.hd)); // (grinda care o leagă de vecină e al doilea martor)
			if (v < (o.tie.empty() ? 0.7 : 0.5)) continue;
			if (std::any_of(in.begin(), in.end(), [&](const Offer& q) { return norm(q.hd.c - o.hd.c) <= 0.5 * S || norm((q.st.tip + q.st.root - o.st.tip - o.st.root) * 0.5) <= 0.5 * S; })) continue;
			in.push_back(o);
		}
		if (pass) {
			for (const Offer& p : P.parked) if (std::none_of(in.begin(), in.end(), [&](const Offer& q) { return norm((q.st.tip + q.st.root - p.st.tip - p.st.root) * 0.5) <= S; }) && std::none_of(P.stems.begin(), P.stems.end(), [&](const Stem& t) { return !out[(size_t)(&t - P.stems.data())] && norm((t.tip + t.root - p.st.tip - p.st.root) * 0.5) <= 0.5 * S; })) in.push_back(p); // (dacă între timp fâșia ei n-a primit nota întreagă)
			P.parked.clear();
		}
		for (Offer& o : in) {
			const int s = (int)P.stems.size();
			o.hd.stem = s; o.st.heads = {(int)P.heads.size()}; P.segs[(size_t)o.st.seg].used = 1;
			P.heads.push_back(o.hd); P.stems.push_back(o.st); out.push_back(0); found++;
			// (nota dintre două tije deja legate: grinda lor trece prin ea)
			if (o.tie.size() == 2) { const int l = o.tie[1].s1, r = o.tie[0].s2; P.beams.erase(std::remove_if(P.beams.begin(), P.beams.end(), [&](const Beam& b) { return b.s1 == l && b.s2 == r; }), P.beams.end()); }
			for (Beam b : o.tie) {
				(b.s1 < 0 ? b.s1 : b.s2) = s;
				if (out[(size_t)b.s1] || out[(size_t)b.s2]) continue;
				const std::vector<Beam> got = beamsBetween(P, b.s1, b.s2); // (banda ei adevărată, curbată cum a tras-o mâna; altfel dreapta dintre vârfuri)
				if (got.empty()) P.beams.push_back(b); else P.beams.insert(P.beams.end(), got.begin(), got.end());
			}
		}
		P.offers.clear();
		if (!in.empty()) censusBeams(P);
	}
	// locul capului: față de capătul dinspre rădăcină, de-a lungul tijei (spre vârf) și lateral (de partea convenției), în S
	auto place = [&](const Stem& s, Pt c) { const Pt u = (s.tip - s.root) * (1 / std::max(1e-9, norm(s.tip - s.root))), v = c - s.root; const double t = dot(v, u); return Pt{t / S, dot(v - u * t, P.d0) * -s.dir / S}; };
	std::vector<Pt> spots;
	for (const Head& h : P.heads) if (h.stem >= 0) spots.push_back(place(P.stems[(size_t)h.stem], h.c));
	auto fit = [&](Pt q) { std::vector<double> d; for (const Pt& s : spots) d.push_back(norm(s - q)); std::nth_element(d.begin(), d.begin() + K, d.end()); return d[K]; };
	std::vector<double> self;
	for (const Pt& s : spots) self.push_back(fit(s));
	const double Q = quantile(self, 0.95);
	// (nota cu steag citită pe jumătate: steagul trece drept cap, iar capul adevărat, desprins, rămâne nelegat; pe tijă intră
	// nota întreagă — cap, tijă, steag — a cărei redesenare lasă mai puțină cerneală neexplicată)
	std::vector<uint8_t> drop(P.heads.size(), 0);
	bool turn = false;
	std::sort(P.rivals.begin(), P.rivals.end(), [](const Offer& a, const Offer& b) { return a.none - a.e > b.none - b.e; });
	for (const Offer& o : P.rivals) {
		const size_t s = (size_t)o.st.as;
		if ((o.none - o.e <= 0.5 && !hook[s]) || out[s] || std::any_of(P.stems[s].heads.begin(), P.stems[s].heads.end(), [&](int h) { return drop[(size_t)h] || h >= was; })) continue;
		// (capul e al ei: nu e al altei tije și niciuna, citită, nu-l are mai la locul lui)
		const double at = fit(place(o.st, o.hd.c));
		bool taken = at > Q || std::any_of(P.heads.begin(), P.heads.end(), [&](const Head& h) { return h.stem >= 0 && h.stem != (int)s && norm(h.c - o.hd.c) < 0.5 * S; });
		for (size_t t = 0; t < P.stems.size() && !taken; t++) taken = t != s && !out[t] && fit(place(P.stems[t], o.hd.c)) < at;
		for (const Seg& g : P.segs) if (!taken && !g.used && g.len >= 0.6 * S && std::fabs(g.ang - P.cal.stemAng) <= 2 * P.cal.stemTol && std::min(norm(g.a - o.st.tip), norm(g.b - o.st.tip)) > 0.5 * S) for (int dir : {1, -1}) {
			Stem t; t.dir = dir; t.tip = dir > 0 ? g.a : g.b; t.root = dir > 0 ? g.b : g.a; // (nici disputat de o fâșie încă necitită)
			taken = taken || fit(place(t, o.hd.c)) <= Q;
		}
		if (taken) continue;
		for (int h : P.stems[s].heads) { drop[(size_t)h] = 1; P.heads[(size_t)h].stem = -1; }
		size_t k = 0;
		while (k < P.heads.size() && !(P.heads[k].stem < 0 && norm(P.heads[k].c - o.hd.c) < 0.5 * S)) k++;
		if (k == P.heads.size()) { P.heads.push_back(o.hd); drop.push_back(0); }
		P.heads[k].stem = (int)s;
		P.stems[s].dir = o.st.dir; P.stems[s].tip = o.st.tip; P.stems[s].root = o.st.root; P.stems[s].heads = {(int)k};
		turn = true; found++;
	}
	P.rivals.clear();
	// (steagul unei tije în jos, citit drept altă notă: tijuța urcă pe lângă ea, la dreapta, iar capul ei stă chiar în vârful tijei.
	// Doi scribi nu pun un cap acolo: ar fi un acord al tijei)
	for (size_t s = 0; s < P.stems.size(); s++) if (const Stem& b = P.stems[s]; !out[s] && b.heads.size() == 1 && std::none_of(P.beams.begin(), P.beams.end(), [&](const Beam& g) { return g.s1 == (int)s || g.s2 == (int)s; })) {
		const Pt h = P.heads[(size_t)b.heads[0]].c;
		out[s] = std::any_of(P.stems.begin(), P.stems.end(), [&](const Stem& a) {
			if (&a == &b || out[(size_t)(&a - P.stems.data())] || a.heads.empty() || a.dir != -b.dir || norm(h - a.tip) > 0.9 * S || norm(b.tip - b.root) > norm(a.tip - a.root)) return false;
			const Pt u = (a.root - a.tip) * (1 / std::max(1e-9, norm(a.root - a.tip)));
			for (Pt e : {b.tip, b.root}) { const Pt v = e - a.tip; const double t = dot(v, u), d = dot(v - u * t, P.d0) / S; if (d < 0.2 || d > 1.4 || t < -0.5 * S || t > norm(a.tip - a.root) + 0.5 * S) return false; }
			return true;
		});
	}
	// (cârligul unui steag citit drept o tijuță legată cu o grindă de vârful tijei din stânga lui: mai scurtă decât aproape
	// toate tijele paginii și la cel mult un steag de ea)
	{
		std::vector<double> len;
		for (const Stem& t : P.stems) len.push_back(norm(t.tip - t.root));
		const double least = quantile(len, 0.05);
		for (const Beam& b : P.beams) if (b.s1 >= 0 && b.s2 >= 0 && !out[(size_t)b.s1] && !out[(size_t)b.s2]) {
			const Stem &t = P.stems[(size_t)b.s2], &l = P.stems[(size_t)b.s1];
			if (norm(t.tip - t.root) < least && norm(l.tip - l.root) >= least && norm(t.tip - l.tip) <= 1.5 * S && std::none_of(P.beams.begin(), P.beams.end(), [&](const Beam& o) { return o.s1 == b.s2; })) out[(size_t)b.s2] = 1;
		}
		P.beams.erase(std::remove_if(P.beams.begin(), P.beams.end(), [&](const Beam& b) { return (b.s1 >= 0 && out[(size_t)b.s1]) || (b.s2 >= 0 && out[(size_t)b.s2]); }), P.beams.end());
	}
	// 3. capetele care lipsesc tijelor citite
	for (const Piece& q : A.G) {
		if (!q.id || q.head >= 0 || !(q.cls == C_HEAD || A.wins(q) == C_HEAD)) continue;
		Head h = headOf(q.m, false);
		if (std::any_of(P.heads.begin(), P.heads.end(), [&](const Head& o) { return norm(o.c - h.c) <= 0.3 * S; })) continue;
		int best = -1; double bd = Q;
		for (size_t t = 0; t < P.stems.size(); t++) {
			const Stem& st = P.stems[t];
			if (out[t] || st.heads.empty() || norm(h.c - (st.root + st.tip) * 0.5) > 0.5 * norm(st.root - st.tip) + 2 * S) continue;
			const double d = fit(place(st, h.c));
			if (d <= bd) { bd = d; best = (int)t; }
		}
		if (best < 0) continue;
		h.stem = best; P.stems[(size_t)best].heads.push_back((int)P.heads.size()); P.heads.push_back(h); found++;
	}
	// 3b. celelalte capete ale tijei citite: petele cu miezul plin al capetelor scribului, cât ele de mari, lipite de tijă pe
	// partea și la depărtarea la care el pune capetele, dincolo de steaguri, pe cerneală neexplicată
	if (P.cal.headR >= P.cal.w) {
		std::vector<double> lat, area;
		for (const Head& h : P.heads) if (h.stem >= 0 && !h.hollow && P.stems[(size_t)h.stem].heads.size() == 1) { lat.push_back(place(P.stems[(size_t)h.stem], h.c).y); area.push_back(h.area); }
		const double l0 = quantile(lat, 0.05), l1 = quantile(lat, 0.95);
		const auto taken = [&](Pt c, double r) { return std::any_of(P.heads.begin(), P.heads.end(), [&](const Head& h) { return !drop[(size_t)(&h - P.heads.data())] && norm(h.c - c) < r; }); };
		for (size_t s = 0; s < P.stems.size(); s++) if (!out[s] && !P.stems[s].heads.empty()) {
			const Stem t = P.stems[s];
			const Pt u = (t.tip - t.root) * (1 / std::max(1e-9, norm(t.tip - t.root)));
			const double len = norm(t.tip - t.root) / S;
			for (;;) {
				double best = 0; Pt at;
				for (double a = -1.2; a <= len - 1.5; a += 0.05) for (double b = l0; b <= l1; b += 0.05) {
					const Pt z = t.root + u * (a * S) + P.d0 * (-t.dir * b * S); const int x = (int)std::lround(z.x), y = (int)std::lround(z.y);
					if (x < 0 || y < 0 || x >= P.W || y >= P.H) continue;
					const size_t i = (size_t)y * P.W + x;
					if (P.dc[i] > best && P.dc[i] >= 0.8 * P.cal.headR && P.rendered[i] < R_STEM && !taken(z, 0.8 * S)) { best = P.dc[i]; at = z; }
				}
				if (!best) break;
				Mom m; const double r = 0.75 * S;
				for (int y = std::max(0, (int)(at.y - r)); y <= std::min(P.H - 1, (int)(at.y + r)); y++) for (int x = std::max(0, (int)(at.x - r)); x <= std::min(P.W - 1, (int)(at.x + r)); x++) if (const size_t i = (size_t)y * P.W + x; P.ink[i] && !(P.pure[i] && P.vr[i] < 1.5 * P.cal.tl) && P.rendered[i] < R_STEM) m.add(x, y);
				Head h = headOf(m, false); h.stem = (int)s;
				h.c = at;
				P.stems[s].heads.push_back((int)P.heads.size()); P.heads.push_back(h); drop.push_back(0); found++;
			}
		}
	}
	// 3c. nota pornită de la cap: un miez plin cât al capetelor scribului, neexplicat, din care pleacă, la locul tijei, o trăsătură
	// dreaptă cât tijele lui, pe direcția lor
	if (!pass && P.cal.headR >= P.cal.w) {
		std::vector<double> lat, len;
		for (const Stem& t : P.stems) if (!t.heads.empty()) len.push_back(norm(t.tip - t.root));
		for (const Head& h : P.heads) if (h.stem >= 0 && !h.hollow && P.stems[(size_t)h.stem].heads.size() == 1) lat.push_back(place(P.stems[(size_t)h.stem], h.c).y);
		const double l0 = quantile(lat, 0.05), l1 = quantile(lat, 0.95), least = quantile(len, 0.05);
		std::vector<std::pair<double, int>> top;
		for (int y = 1; y < P.H - 1; y++) for (int x = 1; x < P.W - 1; x++) if (const size_t i = (size_t)y * P.W + x; P.dc[i] >= 0.8 * P.cal.headR && P.rendered[i] < R_STEM && P.dc[i] >= P.dc[i - 1] && P.dc[i] >= P.dc[i + 1] && P.dc[i] >= P.dc[i - (size_t)P.W] && P.dc[i] >= P.dc[i + (size_t)P.W]) top.push_back({-P.dc[i], (int)i});
		std::sort(top.begin(), top.end());
		// (după cheie, armură și metru, iar în afara portativului cu liniile suplimentare scrise)
		const auto open = [&](Pt c) {
			size_t k = 0; double bd = 1e18;
			for (size_t f = 0; f < P.staves.size(); f++) { const double d = std::fabs(c.y - 0.5 * (P.staves[f].yAt(0, c.x) + P.staves[f].yAt(4, c.x))); if (d < bd) { bd = d; k = f; } }
			const Staff& st = P.staves[k];
			double from = 1e18;
			for (const Head& h : P.heads) if (h.stem >= 0 && h.c.y > st.yAt(0, h.c.x) - 3 * S && h.c.y < st.yAt(4, h.c.x) + 3 * S) from = std::min(from, h.c.x - S);
			if (k < P.pre.size() && !P.pre[k].clef.empty() && P.pre[k].key != 99) { from = st.x0; for (const auto* l : {&P.pre[k].mark, &P.pre[k].signs}) for (int i : *l) from = std::max(from, (double)(i % P.W)); }
			const double hp = 4 * (c.y - st.yAt(0, c.x)) / (st.yAt(4, c.x) - st.yAt(0, c.x));
			return c.x > from && ledgerLack(P, hp, c) <= 0.25 * std::max(1.0, std::floor((hp < 0 ? -hp : hp - 4) + 0.25));
		};
		std::vector<int> blob;
		std::vector<std::array<int, 4>> box((size_t)label(P.closed, P.W, P.H, true, blob) + 1, {P.W, -1, P.H, -1});
		for (size_t i = 0; i < blob.size(); i++) if (blob[i] > 0) { auto& b = box[(size_t)blob[i]]; const int x = (int)(i % (size_t)P.W), y = (int)(i / (size_t)P.W); b = {std::min(b[0], x), std::max(b[1], x), std::min(b[2], y), std::max(b[3], y)}; }
		bool fresh = false;
		std::vector<Pt> seen;
		for (const auto& z : top) {
			const Pt c{(double)(z.second % P.W), (double)(z.second / P.W)};
			if (std::any_of(seen.begin(), seen.end(), [&](Pt o) { return norm(o - c) < 0.8 * S; }) || std::any_of(P.heads.begin(), P.heads.end(), [&](const Head& h) { return !drop[(size_t)(&h - P.heads.data())] && norm(h.c - c) < 0.8 * S; })) continue;
			seen.push_back(c);
			// (pata: cât un cap, nu un capăt de grindă)
			const auto ink = [&](Pt q) { const int x = (int)std::lround(q.x), y = (int)std::lround(q.y); return x >= 0 && y >= 0 && x < P.W && y < P.H && P.ink[(size_t)y * P.W + x]; };
			double best = 0; int bdir = 0; Pt bt, br;
			for (int dir : {1, -1}) for (double b = l0; b <= l1; b += 0.05) for (int k = -4; k <= 4; k++) {
				const double an = P.cal.stemAng + 0.5 * k * P.cal.stemTol;
				const Pt u = (P.n0 * -std::cos(an) + P.d0 * -std::sin(an)) * dir, r = c + P.d0 * (dir * b * S);
				double t = 0, gap = 0, last = 0;
				for (; gap <= 0.15 * S; t += 1) { const bool on = ink(r + u * t); gap = on ? 0 : gap + 1; if (on) last = t; }
				// (trăsătură, nu pată: hârtie de o parte și de alta, pe cea mai mare parte a ei)
				double thin = 0, all = 0;
				for (double q = 0.6 * S; q <= last; q += 1) { all++; thin += !ink(r + u * q + P.d0 * (1.2 * P.cal.w)) && !ink(r + u * q - P.d0 * (1.2 * P.cal.w)); }
				if (last >= least && all && thin >= 0.6 * all && last > best) { best = last; bdir = dir; br = r; bt = r + u * last; }
			}
			if (!bdir || !open(c) || P.read[(size_t)z.second] == C_REST || P.read[(size_t)z.second] == C_SIGN) continue;
			// (alterația: o bucată mică de sine stătătoare, chiar înaintea unui cap din dreptul ei)
			if (const int l = blob[(size_t)z.second]; l > 0) {
				const auto& b = box[(size_t)l];
				if (b[1] - b[0] <= 2.6 * S && b[3] - b[2] <= 4.6 * S && std::any_of(P.heads.begin(), P.heads.end(), [&](const Head& h) { return h.stem >= 0 && h.c.x > b[1] && h.c.x - h.a - b[1] < 1.2 * S && h.c.y >= b[2] && h.c.y <= b[3]; })) continue;
			}
			Mom m; const double r = 0.7 * S;
			for (int y = std::max(0, (int)(c.y - r)); y <= std::min(P.H - 1, (int)(c.y + r)); y++) for (int x = std::max(0, (int)(c.x - r)); x <= std::min(P.W - 1, (int)(c.x + r)); x++) if (const size_t i = (size_t)y * P.W + x; P.ink[i] && !(P.pure[i] && P.vr[i] < 1.5 * P.cal.tl) && P.rendered[i] < R_STEM && P.dc[i] >= 0.3 * P.cal.headR) m.add(x, y);
			Head h = headOf(m, false); h.c = c; h.peak = -z.first;
			Seg g; g.a = bdir > 0 ? bt : br; g.b = bdir > 0 ? br : bt; g.w = P.cal.w; g.len = best; g.ang = P.cal.stemAng; g.used = 1;
			// (tija e a unei note citite: capul e încă un membru al ei; altfel, o notă nouă)
			int own = -1;
			for (size_t s = 0; s < P.stems.size() && own < 0; s++) if (!out[s]) { const Seg& e = P.stems[s].s; const Pt u = (e.b - e.a) * (1 / std::max(1.0, e.len)), mid = (bt + br) * 0.5; const double t = dot(mid - e.a, u); if (t > -0.3 * S && t < e.len + 0.3 * S && norm(e.a + u * t - mid) <= 0.35 * S) own = (int)s; }
			if (flagged(h) || alone(h) < 0.5 || (own >= 0 && P.stems[(size_t)own].dir != bdir)) continue;
			if (own < 0) {
				Stem t; t.s = g; t.dir = bdir; t.tip = bt; t.root = br; t.seg = (int)P.segs.size();
				for (size_t e = 0; e < P.segs.size(); e++) if (!P.segs[e].used && norm((P.segs[e].a + P.segs[e].b - bt - br) * 0.5) <= 0.5 * std::max(S, best) && std::fabs(dot((P.segs[e].a + P.segs[e].b - bt - br) * 0.5, P.d0)) <= 0.35 * S) P.segs[e].used = 1;
				P.segs.push_back(g); own = (int)P.stems.size(); P.stems.push_back(t); out.push_back(0); tied.push_back(0); fresh = true;
			}
			h.stem = own; P.stems[(size_t)own].heads.push_back((int)P.heads.size()); P.heads.push_back(h); drop.push_back(0); found++;
		}
		if (fresh) censusBeams(P);
	}
	// 4. acordul lipit: din pata unui cap citit rămâne, dincolo de el, încă un cap al scribului — alt membru al aceleiași tije,
	// același moment
	{
		Mask g(P.ink.size(), 0);
		for (size_t i = 0; i < g.size(); i++) g[i] = P.ink[i] && !(P.pure[i] && P.vr[i] < 1.5 * P.cal.tl) && P.rendered[i] < R_STEM;
		std::vector<int> lab;
		const int n = label(g, P.W, P.H, true, lab);
		std::vector<Piece> R((size_t)n + 1);
		std::vector<int> whole((size_t)n + 1, 0), hold((size_t)*std::max_element(A.lab.begin(), A.lab.end()) + 1, -1);
		for (const Piece& q : A.G) if (q.head >= 0 && P.heads[(size_t)q.head].stem >= 0) hold[(size_t)q.id] = P.heads[(size_t)q.head].stem;
		for (int y = 0; y < P.H; y++) for (int x = 0; x < P.W; x++) if (const size_t i = (size_t)y * P.W + x; lab[i]) {
			Piece& q = R[(size_t)lab[i]];
			q.id = lab[i]; q.add(x, y);
			whole[(size_t)lab[i]] = A.lab[i];
		}
		std::vector<double> side;
		for (const Pt& p : spots) side.push_back(p.y);
		const double lo = quantile(side, 0.05), hi = quantile(side, 0.95);
		for (int l = 1; l <= n; l++) {
			Piece& q = R[(size_t)l];
			const int s = hold[(size_t)whole[(size_t)l]];
			if (s < 0 || out[(size_t)s] || q.m.n < 0.25 * P.cal.headR * P.cal.headR * PI || q.x1 - q.x0 > 2 * S || q.y1 - q.y0 > 2 * S) continue;
			const Stem& st = P.stems[(size_t)s];
			const Pt c = q.m.mean(), z = place(st, c);
			if (z.y < lo || z.y > hi || std::any_of(P.heads.begin(), P.heads.end(), [&](const Head& o) { return norm(o.c - c) <= 0.4 * S; })) continue;
			cast(P, lab, q);
			A.hear(q, A.closest(q, -1));
			if (A.wins(q) != C_HEAD) continue;
			Head h = headOf(q.m, P.heads[(size_t)st.heads[0]].hollow);
			h.stem = s;
			P.stems[(size_t)s].heads.push_back((int)P.heads.size()); P.heads.push_back(h); found++;
		}
	}
	// nota cu doi martori: steagul la un capăt al tijei și, la celălalt, o pată plină cât capetele paginii, acolo unde își pune scribul
	// capetele. Intră fâșia încă necitită și se întoarce tija al cărei „cap” e chiar trăsătura steagului
	drop.resize(P.heads.size(), 0);
	{
		std::vector<double> as, bs;
		for (const Head& h : P.heads) if (h.stem >= 0 && !h.hollow) { as.push_back(h.a); bs.push_back(h.b); }
		const double ma = as.empty() ? 0 : median(as), mb = bs.empty() ? 0 : median(bs);
		struct Blob { Head h; int old; };
		std::vector<Blob> blobs;
		for (const Piece& q : A.G) if (q.id && q.head < 0 && q.stem < 0) {
			const Head h = headOf(q.m, false);
			if (h.a >= 0.5 * ma && h.a <= 1.7 * ma && h.b >= 0.5 * mb && h.b <= 1.7 * mb && h.area >= 0.7 * PI * h.a * h.b) blobs.push_back({h, -1});
		}
		for (size_t h = 0; h < P.heads.size(); h++) if (P.heads[h].stem < 0 && !P.heads[h].hollow && !drop[h]) blobs.push_back({P.heads[h], (int)h});
		const auto owned = [&](const Head& h) { return std::any_of(P.heads.begin(), P.heads.end(), [&](const Head& o) { return o.stem >= 0 && norm(o.c - h.c) <= 0.4 * S; }); };
		const auto root = [&](const Stem& s) { // (de partea convenției, la cel mult 2 S de capătul tijei; a tijei celei mai apropiate)
			int b = -1; double bd = 2.1;
			for (size_t k = 0; k < blobs.size(); k++) {
				const Pt c = blobs[k].h.c, z = place(s, c);
				if (z.x < -2 || z.x > 0.6 || z.y < 0 || z.y > 1.5 || norm(z) >= bd || owned(blobs[k].h)) continue;
				if (std::any_of(P.stems.begin(), P.stems.end(), [&](const Stem& o) { return !out[(size_t)(&o - P.stems.data())] && norm(o.root - s.root) > 0.3 * S && norm(o.root - s.tip) > 0.3 * S && std::min(norm(c - o.root), norm(c - o.tip)) < norm(c - s.root); })) continue;
				bd = norm(z); b = (int)k;
			}
			return b;
		};
		const auto take = [&](int k, int s) { Head h = blobs[(size_t)k].h; h.stem = s; h.dash = true; if (const int o = blobs[(size_t)k].old; o >= 0) { P.heads[(size_t)o].stem = s; return o; } P.heads.push_back(h); drop.push_back(0); return (int)P.heads.size() - 1; };
		const auto reach = [&](Stem& r, const Tip& q) { if (q.a0 < -0.3 * S) { const Pt u = (r.root - r.tip) * (1 / std::max(1e-9, norm(r.root - r.tip))); r.tip = r.tip + u * (q.a0 + 0.5 * P.cal.w); (r.dir > 0 ? r.s.a : r.s.b) = r.tip; r.s.len = norm(r.root - r.tip); } }; // (tija începe unde începe bucla steagului)
		for (size_t s = 0; s < tied.size(); s++) if (!out[s] && !tied[s] && P.stems[s].heads.size() == 1 && P.heads[(size_t)P.stems[s].heads[0]].dash && P.heads[(size_t)P.stems[s].heads[0]].peak == 0) {
			Stem r = P.stems[s]; r.dir = -r.dir; std::swap(r.tip, r.root);
			const Tip q = tipInk(P, r, (int)s);
			if (!q.like || q.mine != r.heads[0]) continue;
			const int b = root(r);
			if (b < 0) continue;
			drop[(size_t)r.heads[0]] = 1; P.heads[(size_t)r.heads[0]].stem = -1;
			r.heads = {take(b, (int)s)}; reach(r, q); P.stems[s] = r; turn = true; found++;
		}
		std::vector<double> len;
		for (const Stem& t : P.stems) len.push_back(norm(t.tip - t.root));
		const double least = quantile(len, 0.05);
		for (size_t g = 0; g < P.segs.size(); g++) if (const Seg& e = P.segs[g]; !e.used && e.len >= least && std::fabs(e.ang - P.cal.stemAng) <= 2 * P.cal.stemTol) for (int dir : {1, -1}) {
			Stem r; r.s = e; r.seg = (int)g; r.dir = dir; r.tip = dir > 0 ? e.a : e.b; r.root = dir > 0 ? e.b : e.a;
			if (std::any_of(P.stems.begin(), P.stems.end(), [&](const Stem& o) { return !out[(size_t)(&o - P.stems.data())] && norm((o.tip + o.root - r.tip - r.root) * 0.5) <= 0.5 * S; })) break;
			const Tip q = tipInk(P, r, -1);
			if (!q.like) continue;
			const int b = root(r);
			if (b < 0) continue;
			const int s = (int)P.stems.size();
			r.heads = {take(b, s)}; reach(r, q); P.segs[g].used = 1; P.stems.push_back(r); out.push_back(0); found++;
			break;
		}
	}
	// (capul de la vârful tijei care are deja capul ei la rădăcină: trăsătura steagului, nu un cap)
	for (size_t s = 0; s < tied.size(); s++) if (!out[s] && !tied[s] && P.stems[s].heads.size() > 1) if (const Tip q = tipInk(P, P.stems[s], (int)s); q.flag && q.mine >= 0 && std::any_of(P.stems[s].heads.begin(), P.stems[s].heads.end(), [&](int h) { return h != q.mine && !drop[(size_t)h]; })) { drop[(size_t)q.mine] = 1; turn = true; }
	if (!turn && std::find(out.begin(), out.end(), 1) == out.end()) return found;
	discard(P, out, drop);
	return found + 1;
}

} // namespace e2
