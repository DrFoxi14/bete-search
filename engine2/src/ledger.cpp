/* engine2 · liniile suplimentare: treapta unui cap din afara portativului, numărată pe liniile trase de scrib, nu măsurată.
   Scribul trage linia suplimentară unde îi vine, rar la un spațiu întreg de cea dinainte; ce rămâne adevărat oricât de urât
   e scrisă e ordinea: câte linii sunt între portativ și cap, și dacă ultima trece prin cap ori capul stă dincolo de ea. */
#include "core.hpp"

namespace e2 {

// c: centrul capului; stem: încotro îi pleacă tija de la cap (+1 în jos pe pagină, −1 în sus, 0 fără); body: cerneala capetelor, a tijelor, a grinzilor și a barelor (linia trece prin ele, dar ele nu o dovedesc)
Climb climb(const Page& P, const Staff& st, Pt c, int stem, const Mask& body) {
	Climb o;
	const int W = P.W, H = P.H;
	const double S = st.S, one = 1 / S, thin = std::max(2.0 * P.cal.w, 3.0 * P.cal.tl), reach = 0.95;
	const auto pos = [&](Pt q) { const double y0 = st.yAt(0, q.x), y4 = st.yAt(4, q.x); return 4 * (q.y - y0) / (y4 - y0); };
	const double at = pos(c);
	o.up = at < 2;
	o.far = o.t = o.up ? -at : at - 4;
	if (o.far < 0.1) return o;
	const double y0 = st.yAt(o.up ? 0 : 4, c.x), dir = o.up ? -1 : 1;
	// dreapta prin punctul aflat la v spații de portativ sub ori deasupra capului, cu panta s: cât se întinde trăsătura subțire
	// care o urmează, fără întrerupere, de o parte și de alta a capului
	struct Hit { double v = 0, len = 0, s = 0; bool through = false; };
	const auto trace = [&](double v, double s) {
		Hit h; h.v = v; h.s = s;
		const auto look = [&](double u, bool& ink, bool& mine) {
			const int x = (int)std::lround(c.x + u * S), y = (int)std::lround(y0 + dir * v * S + s * u * S);
			ink = mine = false;
			if (x < 0 || y < 0 || x >= W || y >= H) return;
			const size_t i = (size_t)y * W + x;
			ink = P.ink[i] || body[i]; mine = P.ink[i] && !body[i] && P.vr[i] <= thin;
		};
		double seed = 9; int in = 0, all = 0;
		for (double u = 0; u <= 0.35; u += one) for (double q : {u, -u}) { bool i, m; look(q, i, m); if (i && seed > 1) seed = q; all++; in += i && !m; }
		if (seed > 1) return h;
		h.through = 2 * in > all;
		for (int side : {1, -1}) { double gap = 0; for (double u = seed + (side > 0 ? 0 : -one); std::fabs(u) <= reach && gap <= 0.06; u += side * one) { bool i, m; look(u, i, m); gap = i ? 0 : gap + one; h.len += m ? one : 0; } }
		return h;
	};
	std::vector<Hit> all;
	for (double v = 0.3; v <= o.far + 0.38; v += one) {
		Hit b;
		for (double s = -0.3; s <= 0.301; s += 0.05) { const Hit h = trace(v, s); if (h.len > b.len) b = h; }
		if (b.len >= (b.through ? 0.2 : 0.45)) all.push_back(b);
	}
	std::vector<Hit> rung;
	std::sort(all.begin(), all.end(), [](const Hit& a, const Hit& b) { return a.len > b.len; });
	for (const Hit& h : all) if (std::none_of(rung.begin(), rung.end(), [&](const Hit& r) { return std::fabs(r.v - h.v) < 0.42 || std::fabs(r.v - h.v) <= reach * std::fabs(r.s - h.s); })) rung.push_back(h); // (două linii care s-ar încrucișa lângă cap sunt una singură)
	for (const Hit& h : rung) if (h.v > o.last) { o.last = h.v; o.wide = h.len; o.tilt = h.s; }
	std::sort(rung.begin(), rung.end(), [](const Hit& a, const Hit& b) { return a.v < b.v; });
	for (size_t k = 0; k < rung.size(); k++) { const double g = rung[k].v - (k ? rung[k - 1].v : 0); o.most = std::max(o.most, g); o.least = std::min(o.least, g); }
	o.n = (int)rung.size();
	o.t = o.far - o.last;
	// cerneala capului de o parte și de alta a ultimei linii, rând cu rând, lipită de ea; pe partea tijei, fără grosimea ei
	if (o.n) for (int side : {1, -1}) {
		const bool stemmed = stem && side == (stem == dir ? 1 : -1);
		double sum = 0, raw = 0, deep = 0, miss = 0;
		for (double d = 0.5 * std::max(P.cal.tl, P.cal.w) * one + one; d <= 0.8 && miss <= 0.08; d += one) {
			double best = 0, run = 0;
			for (double u = -0.75; u <= 0.75; u += one) {
				const int x = (int)std::lround(c.x + u * S), y = (int)std::lround(y0 + dir * (o.last + side * d) * S + o.tilt * u * S);
				run = x >= 0 && y >= 0 && x < W && y < H && P.ink[(size_t)y * W + x] ? run + one : 0;
				if (run > best && u - run <= 0.5 && u >= -0.5) best = run;
			}
			miss = best > 0 ? 0 : miss + one;
			raw += best * one;
			if (best > 0) deep = d;
			sum += std::max(0.0, best - (stemmed ? 1.3 * P.cal.w * one : 0)) * one;
		}
		(side > 0 ? o.out : o.in) = sum;
		if (side < 0) { o.raw = raw; o.deep = deep; }
	}
	return o;
}

// dash: capul e o liniuță, fără pată proprie
double rung(const Page& P, const Climb& q, bool hollow, bool dash, bool* sure) {
	const double on = q.n, off = q.n + 0.5;
	*sure = false;
	if (!q.n) { *sure = q.t >= 0.15 && q.t <= 0.62; return *sure ? 0.5 : std::max(0.5, std::round(2 * q.far) / 2); }
	// linii la depărtări prea inegale: una lipsește sau una nu e a capului
	const bool even = q.most <= 1.45 && q.most <= 1.7 * q.least && (q.n > 1 || q.last >= 0.45) && q.t >= -0.2 && q.t <= 0.56 && (!dash || hollow || q.deep <= 0.7);
	if (!hollow && q.deep < 0.17) { *sure = even && q.out >= 0.1 && q.far - off <= 0.45 && (off - q.far <= 0.45 || q.in <= 0.02); return off; } // (tot capul stă dincolo de linie: oricât de strânse ar fi liniile scribului, dincoace nu e cerneală)
	if (q.t <= P.onto) { *sure = even && q.out <= 0.3 && q.out >= 0.03 && q.deep >= 0.2; return on; }
	*sure = even && q.t >= P.past;
	return q.t >= (P.onto + P.past) / 2 ? off : on;
}

} // namespace e2
