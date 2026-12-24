/* engine2 · bucla închisă: cerneala neexplicată I \ R(M) propune semnele care lipsesc, judecate cu scrisul paginii însăși.
   Alfabetul scribului nu e desenat de noi: fiecare bucată de cerneală a paginii (tot ce nu e tijă, grindă, bară ori rând)
   e un exemplar, cu clasa pe care i-o dă citirea de până acum — cap, steag, punct, pauză, alterație, arc, neritmic. O bucată
   necitită ia clasa celor mai apropiate exemplare (distanța Chamfer în ambele sensuri, raportată la cerneala lor), toate
   clasele concurând deodată. Un cap găsit astfel intră în citire doar acolo unde scribul își pune capetele față de tijă:
   locul lui, măsurat față de rădăcina tijei, cade în norul locurilor de pe pagină. Apoi pagina se redesenează și se reia. */
#include "core.hpp"
#include <map>

namespace e2 {

namespace {

constexpr int GW = 22, GH = 26, GC = 6, NC = GW * GH; // tiparul: 3⅔ S × 4⅓ S, S/6 pe celulă
struct Piece : Raster<GW, GH> { Mom m; int x0 = 1 << 30, x1 = -1, y0 = 1 << 30, y1 = -1, cls = C_NONE, id = 0, head = -1, stem = -1; std::array<double, C_N> vote{}; double mass = 0; };

// partea din cerneala celor două pe care cealaltă n-o explică: 0 = același semn, 1 = nimic comun
double apart(const Piece& a, const Piece& b) { return a.gap(b) / std::max(1e-9, a.mass + b.mass); }

struct Alphabet {
	static constexpr int K = 9;
	std::vector<int> lab; // pixel → bucata
	std::vector<Piece> G;
	bool ok = false;
	double share(const Piece& q, int c) const { double sum = 0; for (double v : q.vote) sum += v; return sum > 0 ? q.vote[(size_t)c] / sum : 0; }
	int wins(const Piece& q) const { for (int c = 1; c < C_N; c++) if (share(q, c) > 0.5) return c; return C_NONE; }
};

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
		q.m.add(x, y); q.x0 = std::min(q.x0, x); q.x1 = std::max(q.x1, x); q.y0 = std::min(q.y0, y); q.y1 = std::max(q.y1, y);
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
	par((int)G.size(), [&](int k) {
		Piece& q = G[(size_t)k];
		const Pt c{(q.x0 + q.x1) / 2.0, (q.y0 + q.y1) / 2.0};
		std::array<double, NC> s{};
		for (int y = q.y0; y <= q.y1; y++) for (int x = q.x0; x <= q.x1; x++) if (const size_t i = (size_t)y * W + x; A.lab[i] == q.id) {
			const Pt d = Pt{(double)x, (double)y} - c;
			const int a = (int)std::floor(dot(d, P.d0) / S * GC + GW / 2.0), b = (int)std::floor(dot(d, P.n0) / S * GC + GH / 2.0);
			if (a >= 0 && b >= 0 && a < GW && b < GH) s[(size_t)(b * GW + a)] += P.I[i];
		}
		for (size_t i = 0; i < NC; i++) { q.on[i] = (uint8_t)std::lround(255 * std::min(1.0, s[i] * GC * GC / (S * S))); q.mass += q.on[i] / 255.0; }
		q.finish();
	});
	// cele mai apropiate K exemplare citite ale altor bucăți; raza paginii: cât e de departe, de obicei, o notă de al K-lea
	struct Near { std::array<std::pair<double, int>, K> q; };
	std::vector<Near> nb(G.size());
	par((int)G.size(), [&](int k) {
		auto& o = nb[(size_t)k].q;
		o.fill({1e9, -1});
		for (size_t j = 0; j < G.size(); j++) if ((int)j != k && G[j].cls != C_NONE) { const double d = apart(G[(size_t)k], G[j]); if (d < o[K - 1].first) { o[K - 1] = {d, (int)j}; std::sort(o.begin(), o.end()); } }
	});
	std::vector<double> rad;
	for (size_t k = 0; k < G.size(); k++) if (G[k].cls == C_HEAD) rad.push_back(nb[k].q[K - 1].first);
	if (rad.size() < 2 * K) return A;
	std::sort(rad.begin(), rad.end());
	const double R = rad[(size_t)(0.95 * (double)(rad.size() - 1))];
	// (o clasă cu multe exemplare are oricum vecini apropiați: votul unui exemplar se împarte la √ numărul lor)
	std::array<double, C_N> many{};
	for (const Piece& q : G) many[(size_t)q.cls]++;
	for (size_t k = 0; k < G.size(); k++) for (const auto& q : nb[k].q) if (q.second >= 0 && q.first <= R) { const size_t c = (size_t)G[(size_t)q.second].cls; G[k].vote[c] += 1 / std::sqrt(many[c]); }
	A.ok = true;
	return A;
}

} // namespace

int closeLoop(Page& P, int pass) {
	const double S = P.cal.S;
	constexpr int K = Alphabet::K;
	P.says.assign(P.ink.size(), C_NONE);
	int found = 0;
	// 1. notele întregi: tija fără grindă a cărei bucată seamănă cu semnele care nu sunt note mai mult decât aproape orice
	// notă sigură a paginii (cea legată prin grinzi) iese din citire
	const Alphabet N = learn(P, true);
	std::vector<uint8_t> out(P.stems.size(), 0), tied(P.stems.size(), 0);
	for (const Beam& b : P.beams) for (int s : {b.s1, b.s2}) if (s >= 0) tied[(size_t)s] = 1;
	if (N.ok) {
		const auto odd = [&](const Piece& q) { return N.share(q, C_SIGN) + N.share(q, C_REST) + N.share(q, C_OTHER); };
		std::vector<double> sure;
		for (const Piece& q : N.G) if (q.stem >= 0 && tied[(size_t)q.stem]) sure.push_back(odd(q));
		std::sort(sure.begin(), sure.end());
		const double lim = std::max(0.5, sure.empty() ? 1.0 : sure[(size_t)(0.95 * (double)(sure.size() - 1))]);
		for (const Piece& q : N.G) if (q.stem >= 0 && !tied[(size_t)q.stem]) {
			double note = 1e9, other = 1e9;
			for (const Piece& r : N.G) if (&r != &q) { if (r.cls == C_HEAD) note = std::min(note, apart(q, r)); else if (r.cls == C_SIGN || r.cls == C_OTHER) other = std::min(other, apart(q, r)); }
			if (odd(q) > lim && other < note) out[(size_t)q.stem] = 1;
		}
	}
	// (nota citită invers: steagul luat drept cap; cerneala ei se propune din nou, în ambele sensuri)
	if (!pass) for (size_t s = 0; s < out.size(); s++) if (!tied[s] && P.stems[s].heads.size() == 1 && P.turned[s] > 0.5) { out[s] = 1; Offer o; o.st = P.stems[s]; o.hd = P.heads[(size_t)P.stems[s].heads[0]]; P.parked.push_back(o); }
	// bucățile fără tije
	const Alphabet A = learn(P, false);
	if (!A.ok) return 0;
	std::vector<int> cls((size_t)*std::max_element(A.lab.begin(), A.lab.end()) + 1, C_NONE);
	for (const Piece& q : A.G) if (q.cls == C_NONE || q.cls == C_OTHER) cls[(size_t)q.id] = A.wins(q);
	for (size_t i = 0; i < P.says.size(); i++) if (A.lab[i]) P.says[i] = (uint8_t)cls[(size_t)A.lab[i]];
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
		std::vector<Offer> in;
		std::sort(P.offers.begin(), P.offers.end(), [](const Offer& a, const Offer& b) { return a.e < b.e; });
		for (const Offer& o : P.offers) {
			if (o.e >= 0.8 * o.none) continue;
			const double v = std::max(N.ok ? at(N, o.st.root, o.st.tip, 0) : 0, at(A, o.hd.c - P.n0 * (0.3 * S), o.hd.c + P.n0 * (0.3 * S), 0.3 * S));
			if (v < (o.tie.empty() ? 0.7 : 0.5)) continue;
			if (std::any_of(in.begin(), in.end(), [&](const Offer& q) { return norm(q.hd.c - o.hd.c) <= 0.5 * S || norm((q.st.tip + q.st.root - o.st.tip - o.st.root) * 0.5) <= 0.5 * S; })) continue;
			in.push_back(o);
		}
		if (pass) {
			for (const Offer& p : P.parked) if (std::none_of(in.begin(), in.end(), [&](const Offer& q) { return norm((q.st.tip + q.st.root - p.st.tip - p.st.root) * 0.5) <= S; })) in.push_back(p);
			P.parked.clear();
		}
		for (Offer& o : in) {
			const int s = (int)P.stems.size();
			o.hd.stem = s; o.st.heads = {(int)P.heads.size()}; P.segs[(size_t)o.st.seg].used = 1;
			P.heads.push_back(o.hd); P.stems.push_back(o.st); out.push_back(0); found++;
			// (nota dintre două tije deja legate: grinda lor trece prin ea)
			if (o.tie.size() == 2) { const int l = o.tie[1].s1, r = o.tie[0].s2; P.beams.erase(std::remove_if(P.beams.begin(), P.beams.end(), [&](const Beam& b) { return b.s1 == l && b.s2 == r; }), P.beams.end()); }
			for (Beam b : o.tie) { (b.s1 < 0 ? b.s1 : b.s2) = s; if (!out[(size_t)b.s1] && !out[(size_t)b.s2]) P.beams.push_back(b); }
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
	std::sort(self.begin(), self.end());
	const double Q = self[(size_t)(0.95 * (double)(self.size() - 1))];
	// 3. capetele care lipsesc tijelor citite
	for (const Piece& q : A.G) {
		if (q.head >= 0 || !(q.cls == C_HEAD || A.wins(q) == C_HEAD)) continue;
		Head h; double l1, l2; Pt ax; Mom m = q.m;
		m.pca(l1, l2, ax);
		h.c = m.mean();
		if (std::any_of(P.heads.begin(), P.heads.end(), [&](const Head& o) { return norm(o.c - h.c) <= 0.3 * S; })) continue;
		h.a = 2 * std::sqrt(l1); h.b = 2 * std::sqrt(l2); h.ang = std::atan2(ax.y, ax.x); h.area = m.n; h.dash = true;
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
	if (std::find(out.begin(), out.end(), 1) == out.end()) return found;
	std::vector<int> sm(P.stems.size(), -1);
	std::vector<Stem> ns; std::vector<Head> nh;
	for (size_t s = 0; s < P.stems.size(); s++) if (!out[s]) { sm[s] = (int)ns.size(); ns.push_back(P.stems[s]); ns.back().heads.clear(); } else P.segs[(size_t)P.stems[s].seg].used = 0;
	for (Head h : P.heads) if (h.stem < 0 || sm[(size_t)h.stem] >= 0) { if (h.stem >= 0) { h.stem = sm[(size_t)h.stem]; ns[(size_t)h.stem].heads.push_back((int)nh.size()); } nh.push_back(h); }
	for (Beam& b : P.beams) { if (b.s1 >= 0) b.s1 = sm[(size_t)b.s1]; if (b.s2 >= 0) b.s2 = sm[(size_t)b.s2]; }
	P.stems.swap(ns); P.heads.swap(nh);
	return found + 1;
}

} // namespace e2
