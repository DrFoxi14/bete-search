/* engine2 · profilul scribului: exemplare din cerneala lui (capete, steaguri, puncte, pauze, chei, alterații), la scara
   portativului, plus felul în care ține penița. Motorul le culege de pe pagină cu nota de care țin; cine le păstrează (numai din
   măsuri dovedite ori hotărâte de om) le dă înapoi la citirea paginilor următoare, unde stau lângă desenele știute.
   Scrisul unui exemplar: felul:lățime:înălțime:celulele, câte un bit, pe rânduri, în baza 64 (o celulă = S / 12). */
#include "core.hpp"

namespace e2 {

static const char* B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

Mark markOf(const Page& P, const std::vector<int>& px, char k) {
	Mark m; m.k = k;
	if (px.empty()) return m;
	const int W = P.W; const double c = P.cal.S / MARK;
	int x0 = W, x1 = -1, y0 = 1 << 30, y1 = -1;
	for (int i : px) { x0 = std::min(x0, i % W); x1 = std::max(x1, i % W); y0 = std::min(y0, i / W); y1 = std::max(y1, i / W); }
	m.w = std::max(1, (int)std::lround((x1 - x0 + 1) / c)); m.h = std::max(1, (int)std::lround((y1 - y0 + 1) / c));
	if (m.w > 63 || m.h > 127) { m.w = m.h = 0; return m; }
	const double cx = (double)(x1 - x0 + 1) / m.w, cy = (double)(y1 - y0 + 1) / m.h;
	std::vector<double> n((size_t)m.w * m.h, 0);
	for (int i : px) n[(size_t)std::min(m.h - 1, (int)((i / W - y0 + 0.5) / cy)) * m.w + std::min(m.w - 1, (int)((i % W - x0 + 0.5) / cx))]++;
	m.on.resize(n.size());
	for (size_t q = 0; q < n.size(); q++) m.on[q] = n[q] >= 0.5 * cx * cy;
	return m;
}

std::string writeMark(const Mark& m) {
	std::string s = std::string(1, m.k) + ":" + std::to_string(m.w) + ":" + std::to_string(m.h) + ":";
	for (size_t i = 0; i < m.on.size(); i += 6) { int v = 0; for (size_t b = 0; b < 6; b++) v = v * 2 + (i + b < m.on.size() && m.on[i + b]); s += B64[v]; }
	return s;
}

// exemplarele primite, despărțite prin „;”; unul stricat e sărit
std::vector<Mark> readMarks(const std::string& s) {
	std::vector<Mark> all;
	for (size_t p = 0; p < s.size() && all.size() < 4000;) {
		const size_t e = std::min(s.find(';', p), s.size());
		Mark m; int n = 0;
		if (e > p + 6 && std::sscanf(s.c_str() + p, "%c:%d:%d:%n", &m.k, &m.w, &m.h, &n) == 3 && n > 0 && m.w > 0 && m.h > 0 && m.w < 64 && m.h < 128) {
			const size_t need = (size_t)m.w * m.h;
			bool ok = e - p - (size_t)n == (need + 5) / 6;
			for (size_t q = p + (size_t)n; q < e && ok; q++) { const char* c = std::strchr(B64, s[q]); ok = c && *c; for (int b = 5; b >= 0 && ok; b--) if (m.on.size() < need) m.on.push_back((uint8_t)(((c - B64) >> b) & 1)); }
			if (ok) all.push_back(m);
		}
		p = e + 1;
	}
	return all;
}

// tiparul unui desen, pe cutia lui normată; at(x, y): e cerneală acolo
Cell cellOf(const Mask& m, int w, int h, double& sum) {
	Cell c; std::array<int, GX * GT> hit{}, all{};
	const int f = std::max(1, (int)std::ceil(2 * std::max((double)GX / w, (double)GT / h)));
	for (int y = 0; y < h * f; y++) for (int x = 0; x < w * f; x++) { const size_t q = (size_t)((int)((y + 0.5) / (h * f) * GT) * GX + (int)((x + 0.5) / (w * f) * GX)); all[q]++; hit[q] += m[(size_t)(y / f) * w + x / f]; }
	sum = 0;
	for (size_t q = 0; q < hit.size(); q++) { c.on[q] = all[q] ? (uint8_t)(255 * hit[q] / all[q]) : 0; sum += c.on[q] / 255.0; }
	c.finish();
	return c;
}

// exemplarele devin desene de comparat, alături de cele știute
void adopt(Page& P, std::vector<Mark> all) {
	P.hand.swap(all);
	for (const Mark& m : P.hand) if (std::strchr("#bn-FAGqest", m.k)) { Ideal I; I.cls = m.k; I.w = (double)m.w / MARK; I.h = (double)m.h / MARK; I.r = cellOf(m.on, m.w, m.h, I.sum); P.own.push_back(I); }
	// (un semn nou e al clasei lui numai dacă e la fel de aproape de un exemplar cât sunt exemplarele clasei între ele)
	for (const char* k = "#bn-FAGqest"; *k; k++) {
		std::vector<double> near;
		for (const Ideal& a : P.own) if (a.cls == *k) { double d = 9; for (const Ideal& b : P.own) if (&a != &b && b.cls == *k) d = std::min(d, unlike(a.r, a.sum, a.w / a.h, b)); near.push_back(d); }
		std::sort(near.begin(), near.end());
		const double far = near.size() < 3 ? 0.15 : std::max(0.15, std::min(0.2, near[4 * near.size() / 5]));
		for (Ideal& a : P.own) if (a.cls == *k) a.far = far;
	}
}

} // namespace e2
