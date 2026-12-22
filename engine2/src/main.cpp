/* engine2 · intrarea și ieșirea.
   stdin: o linie JSON {"width":W,"height":H,"format":"gray8"|"rgba8"} urmată de exact W·H (gray8, 0 = negru) sau W·H·4
   (rgba8, compus pe alb) octeți. Cerneala = pixelii mai întunecați decât pragul Otsu al paginii; "prag" (−100 … 100,
   opțional) îl mută spre media cernelii / a hârtiei, în procente: aceeași pagină privită încă o dată, cu alt ochi.
   stdout: un JSON cu calibrarea scribului, obiectele reconstruite și cerneala reziduală (rulaje [y, x0, x1]). */
#include "core.hpp"
#include <cstdio>
#include <cstdlib>
#include <iostream>
#include <iterator>
#include <sstream>

using namespace e2;

static long field(const std::string& h, const char* key, long def = -1) {
	size_t p = h.find(std::string("\"") + key + "\"");
	if (p == std::string::npos) return def;
	p = h.find(':', p);
	return p == std::string::npos ? def : std::strtol(h.c_str() + p + 1, nullptr, 10);
}
static std::string sfield(const std::string& h, const char* key) {
	size_t p = h.find(std::string("\"") + key + "\"");
	if (p == std::string::npos) return "";
	p = h.find('"', h.find(':', p));
	size_t e = h.find('"', p + 1);
	return h.substr(p + 1, e - p - 1);
}
static void fail(const std::string& m) { std::printf("{\"ok\":false,\"error\":\"%s\"}\n", m.c_str()); std::exit(2); }

struct Out {
	std::string s;
	void raw(const char* t) { s += t; }
	void num(double v) { char b[32]; std::snprintf(b, sizeof b, "%.2f", v); s += b; }
	void key(const char* k) { s += '"'; s += k; s += "\":"; }
	void pt(Pt p) { s += '['; num(p.x); s += ','; num(p.y); s += ']'; }
};

int main(int argc, char** argv) {
	std::ios::sync_with_stdio(false);
	if (argc > 1 && std::string(argv[1]) == "--version") { std::printf("{\"engine\":\"engine2\",\"version\":1}\n"); return 0; }
	std::string head;
	if (!std::getline(std::cin, head)) fail("lipsește antetul JSON");
	long W = field(head, "width"), H = field(head, "height");
	std::string fmt = sfield(head, "format");
	if (W < 8 || H < 8 || W > 100000 || H > 100000) fail("width / height invalide");
	int bpp = fmt == "gray8" ? 1 : fmt == "rgba8" ? 4 : 0;
	if (!bpp) fail("format: gray8 sau rgba8");
	std::vector<uint8_t> raw((size_t)W * H * bpp);
	std::cin.read((char*)raw.data(), (std::streamsize)raw.size());
	if ((size_t)std::cin.gcount() != raw.size()) fail("imaginea are mai puțini octeți decât width·height·bpp");
	Clock clk, all;
	Page P;
	P.W = (int)W; P.H = (int)H;
	std::vector<uint8_t> g((size_t)W * H);
	for (size_t i = 0; i < g.size(); i++) {
		if (bpp == 1) g[i] = raw[i];
		else {
			const uint8_t* q = &raw[4 * i];
			double a = q[3] / 255.0, l = 0.299 * q[0] + 0.587 * q[1] + 0.114 * q[2];
			g[i] = (uint8_t)std::lround(l * a + 255 * (1 - a));
		}
	}
	// recitirea la altă mărime (scara, în procente): triunghi separabil — biliniar la mărire, medie ponderată la micșorare
	if (const long sc = field(head, "scara", 100); sc != 100) {
		if (sc < 25 || sc > 400) fail("scara: 25…400");
		auto taps = [](int n, int m) {
			std::vector<std::vector<std::pair<int, float>>> r((size_t)m);
			const double s = (double)n / m, R = std::max(1.0, s);
			for (int i = 0; i < m; i++) {
				const double c = (i + 0.5) * s - 0.5;
				double sum = 0;
				for (int j = (int)std::ceil(c - R); j <= c + R; j++) if (const double q = 1 - std::fabs(j - c) / R; q > 0) { r[(size_t)i].push_back({std::max(0, std::min(n - 1, j)), (float)q}); sum += q; }
				for (auto& t : r[(size_t)i]) t.second /= (float)sum;
			}
			return r;
		};
		const int w2 = (int)std::lround(W * sc / 100.0), h2 = (int)std::lround(H * sc / 100.0);
		const auto tx = taps((int)W, w2), ty = taps((int)H, h2);
		std::vector<float> mid((size_t)w2 * H), row((size_t)w2);
		for (long y = 0; y < H; y++) for (int x = 0; x < w2; x++) { float v = 0; for (const auto& t : tx[(size_t)x]) v += t.second * g[(size_t)y * W + t.first]; mid[(size_t)y * w2 + x] = v; }
		g.assign((size_t)w2 * h2, 0);
		for (int y = 0; y < h2; y++) {
			std::fill(row.begin(), row.end(), 0.f);
			for (const auto& t : ty[(size_t)y]) for (int x = 0; x < w2; x++) row[(size_t)x] += t.second * mid[(size_t)t.first * w2 + x];
			for (int x = 0; x < w2; x++) g[(size_t)y * w2 + x] = (uint8_t)std::lround(row[(size_t)x]);
		}
		W = w2; H = h2; P.W = w2; P.H = h2;
	}
	const size_t N = (size_t)W * H;
	// pragul Otsu al paginii
	std::vector<double> hist(256, 0);
	for (uint8_t v : g) hist[v]++;
	double sum = 0, sumB = 0, wB = 0, best = -1, inkM = 0, paperM = 255;
	int thr = 127;
	for (int i = 0; i < 256; i++) sum += i * hist[i];
	for (int t = 0; t < 256; t++) {
		wB += hist[t];
		if (wB == 0 || wB == N) continue;
		sumB += t * hist[t];
		double mB = sumB / wB, mF = (sum - sumB) / (N - wB), v = wB * (N - wB) * (mB - mF) * (mB - mF);
		if (v > best) { best = v; thr = t; inkM = mB; paperM = mF; }
	}
	const long shift = std::max(-100L, std::min(100L, field(head, "prag", 0)));
	thr += (int)std::lround(shift / 100.0 * (shift < 0 ? thr - inkM : paperM - thr));
	P.ink.resize(N);
	for (size_t i = 0; i < N; i++) P.ink[i] = g[i] <= thr;
	P.ms.push_back({"citire", clk.lap()});
	calibRuns(P);
	findStaves(P);
	P.ms.push_back({"portative", clk.lap()});
	if (!P.staves.empty()) {
		prepareField(P);
		P.ms.push_back({"camp", clk.lap()});
		findSegments(P);
		P.ms.push_back({"fasii", clk.lap()});
		findSymbols(P);
		lookAgain(P);
		findSigns(P);
		P.ms.push_back({"simboluri", clk.lap()});
	}
	renderSubtract(P);
	P.ms.push_back({"render", clk.lap()});
	const std::string G = P.staves.empty() ? "null" : contractJSON(P);
	P.ms.push_back({"contract", clk.lap()});
	P.ms.push_back({"total", all.lap()});

	Out o;
	o.raw("{\"ok\":true,\"engine\":\"engine2\",");
	o.key("width"); o.num(W); o.raw(","); o.key("height"); o.num(H); o.raw(",");
	o.key("calib"); o.raw("{");
	o.key("S"); o.num(P.cal.S); o.raw(","); o.key("tl"); o.num(P.cal.tl); o.raw(","); o.key("w"); o.num(P.cal.w); o.raw(",");
	o.key("staffAngDeg"); o.num(P.cal.staffAng * 180 / PI); o.raw(","); o.key("stemAngDeg"); o.num(P.cal.stemAng * 180 / PI); o.raw(",");
	o.key("stemTolDeg"); o.num(P.cal.stemTol * 180 / PI); o.raw(","); o.key("headR"); o.num(P.cal.headR); o.raw(",");
	o.key("headStems"); o.num(P.cal.nHeadStems); o.raw(","); o.key("dashCand"); o.num(P.cal.nDashCand); o.raw(","); o.key("farDash"); o.num(P.cal.nFarDash); o.raw(",");
	o.key("otsu"); o.num(thr); o.raw(",");
	o.key("engraved"); o.raw(P.engraved ? "true" : "false"); o.raw(","); o.key("looks"); o.num(P.looks); o.raw(",");
	o.key("faces"); o.raw("[");
	for (int k = 0; k < 3; k++) { if (k) o.raw(","); o.raw("{"); o.key("n"); o.num(P.faces[k].n); o.raw(","); o.key("pool"); o.num(P.faces[k].pool); o.raw(","); o.key("err"); o.num(100 * P.faces[k].err); o.raw(","); o.key("ok"); o.raw(P.faces[k].ok ? "true" : "false"); o.raw("}"); }
	o.raw("]},");
	o.key("staves"); o.raw("[");
	for (size_t k = 0; k < P.staves.size(); k++) {
		const Staff& st = P.staves[k];
		if (k) o.raw(",");
		o.raw("{"); o.key("x0"); o.num(st.x0); o.raw(","); o.key("x1"); o.num(st.x1); o.raw(","); o.key("S"); o.num(st.S); o.raw(","); o.key("lines"); o.raw("[");
		for (int li = 0; li < 5; li++) {
			const StaffLine& L = st.L[li];
			if (li) o.raw(",");
			o.raw("{"); o.key("th"); o.num(L.th); o.raw(","); o.key("pts"); o.raw("[");
			int step = std::max(1, (int)std::lround(P.cal.S / 4)), n = (int)L.y.size();
			for (int i = 0; i < n; i += step) { if (i) o.raw(","); o.pt({(double)st.x0 + i, L.y[i]}); }
			if ((n - 1) % step) { o.raw(","); o.pt({(double)st.x0 + n - 1, L.y[n - 1]}); }
			o.raw("]}");
		}
		o.raw("]}");
	}
	o.raw("],");
	o.key("heads"); o.raw("[");
	for (size_t i = 0; i < P.heads.size(); i++) {
		const Head& h = P.heads[i];
		if (i) o.raw(",");
		o.raw("{"); o.key("x"); o.num(h.c.x); o.raw(","); o.key("y"); o.num(h.c.y); o.raw(","); o.key("hollow"); o.raw(h.hollow ? "true" : "false"); o.raw(",");
		o.key("a"); o.num(h.a); o.raw(","); o.key("b"); o.num(h.b); o.raw(","); o.key("ang"); o.num(h.ang); o.raw(","); o.key("ring"); o.num(h.ring); o.raw(",");
		o.key("peak"); o.num(h.peak); o.raw(","); o.key("stem"); o.num(h.stem); if (h.dash) o.raw(",\"dash\":1"); if (h.weak) o.raw(",\"weak\":1"); o.raw("}");
	}
	o.raw("],");
	o.key("stems"); o.raw("[");
	for (size_t i = 0; i < P.stems.size(); i++) {
		const Stem& s = P.stems[i];
		if (i) o.raw(",");
		o.raw("{"); o.key("a"); o.pt(s.s.a); o.raw(","); o.key("b"); o.pt(s.s.b); o.raw(","); o.key("w"); o.num(s.s.w); o.raw(","); o.key("dir"); o.num(s.dir); o.raw(",");
		o.key("heads"); o.raw("[");
		for (size_t k = 0; k < s.heads.size(); k++) { if (k) o.raw(","); o.num(s.heads[k]); }
		o.raw("]}");
	}
	o.raw("],");
	o.key("beams"); o.raw("[");
	for (size_t i = 0; i < P.beams.size(); i++) {
		const Beam& b = P.beams[i];
		if (i) o.raw(",");
		o.raw("{"); o.key("a"); o.pt(b.a); o.raw(","); o.key("b"); o.pt(b.b); o.raw(","); o.key("t"); o.num(b.t); o.raw(",");
		o.key("stems"); o.raw("["); o.num(b.s1); o.raw(","); o.num(b.s2); o.raw("],"); o.key("level"); o.num(b.level); o.raw(","); o.key("pts"); o.raw("[");
		for (size_t k = 0; k < b.pts.size(); k++) { if (k) o.raw(","); o.pt(b.pts[k]); }
		o.raw("]}");
	}
	o.raw("],");
	o.key("bars"); o.raw("[");
	for (size_t i = 0; i < P.bars.size(); i++) {
		if (i) o.raw(",");
		o.raw("{"); o.key("a"); o.pt(P.bars[i].s.a); o.raw(","); o.key("b"); o.pt(P.bars[i].s.b); o.raw(","); o.key("w"); o.num(P.bars[i].s.w); o.raw(","); o.key("att"); o.num(P.bars[i].att); o.raw("}");
	}
	o.raw("],");
	o.key("residual"); o.raw("{"); o.key("inkPx"); o.num(P.inkPx); o.raw(","); o.key("px"); o.num(P.residPx); o.raw(","); o.key("runs"); o.raw("[");
	bool first = true;
	for (int y = 0; y < P.H; y++) for (int x = 0; x < P.W;) {
		size_t i = (size_t)y * P.W + x;
		if (!P.ink[i] || P.rendered[i]) { x++; continue; }
		int e = x;
		while (e + 1 < P.W && P.ink[i + (e + 1 - x)] && !P.rendered[i + (e + 1 - x)]) e++;
		char b[48];
		std::snprintf(b, sizeof b, "%s%d,%d,%d", first ? "" : ",", y, x, e);
		o.s += b;
		first = false;
		x = e + 1;
	}
	o.raw("]},");
	o.key("relations"); o.s += G; o.raw(",");
	o.key("ms"); o.raw("{");
	for (size_t i = 0; i < P.ms.size(); i++) { if (i) o.raw(","); o.key(P.ms[i].first.c_str()); o.num(P.ms[i].second); }
	o.raw("}}\n");
	std::fwrite(o.s.data(), 1, o.s.size(), stdout);
	return 0;
}
