/* engine2 · intrarea și ieșirea.
   stdin: o linie JSON {"width":W,"height":H,"format":"gray8"|"rgba8"} urmată de exact W·H (gray8, 0 = negru) sau W·H·4
   (rgba8, compus pe alb) octeți. Orice mărime, orice lumină: motorul lucrează pe câmpul
   continuu de cerneală (ink.cpp), iar coordonatele ieșirii sunt ale imaginii primite.
   stdout: un JSON cu calibrarea scribului, obiectele reconstruite și cerneala reziduală (rulaje [y, x0, x1]). */
#include "core.hpp"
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

struct Out : J {
	void num(double v) { char b[32]; std::snprintf(b, sizeof b, "%.2f", v); s += b; }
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
	std::vector<uint8_t> g((size_t)W * H);
	for (size_t i = 0; i < g.size(); i++) {
		if (bpp == 1) g[i] = raw[i];
		else {
			const uint8_t* q = &raw[4 * i];
			double a = q[3] / 255.0, l = 0.299 * q[0] + 0.587 * q[1] + 0.114 * q[2];
			g[i] = (uint8_t)std::lround(l * a + 255 * (1 - a));
		}
	}
	adopt(P, readMarks(sfield(head, "scribe")));
	{ double a = 0, b = 0; if (std::sscanf(sfield(head, "rung").c_str(), "%lf,%lf", &a, &b) == 2 && a >= 0 && a < b && b <= 0.5) { P.onto = std::max(P.onto, a); P.past = std::min(P.past, b); } }
	inkField(P, g, (int)W, (int)H);
	P.ms.push_back({"citire", clk.lap()});
	findStaves(P);
	P.ms.push_back({"portative", clk.lap()});
	if (!P.staves.empty()) {
		prepareField(P);
		P.ms.push_back({"camp", clk.lap()});
		findSegments(P);
		P.ms.push_back({"fasii", clk.lap()});
		findSymbols(P);
		if (isEngraved(P)) { // (se citește din nou de la început, ca pagină gravată)
			P.engraved = true;
			P.segs.clear(); P.heads.clear(); P.loose.clear(); P.stems.clear(); P.beams.clear(); P.bars.clear(); P.cal.nHeadStems = 0;
			findSegments(P); findSymbols(P); lookAgain(P);
		}
		findSigns(P);
		readPreambles(P);
		P.ms.push_back({"simboluri", clk.lap()});
	}
	renderSubtract(P);
	if (!P.staves.empty() && int(climbDown(P)) + int(dropLoose(P)) + int(dropSigns(P)) + int(oneEach(P))) { findSigns(P); renderSubtract(P); }
	if (!P.staves.empty() && int(tieTips(P)) + int(dropPassing(P))) renderSubtract(P);
	P.ms.push_back({"render", clk.lap()});
	oneKind(P);
	std::string G = P.staves.empty() ? "null" : contractJSON(P);
	for (int it = 0; it < 3 && !P.staves.empty(); it++) { const int in = closeLoop(P, it); if (it && !in) break; if (in) { climbDown(P); dropLoose(P); dropSigns(P); oneEach(P); findSigns(P); } renderSubtract(P); if (int(tieTips(P)) + int(dropPassing(P))) renderSubtract(P); oneKind(P); G = contractJSON(P); }
	P.ms.push_back({"contract", clk.lap()});
	P.ms.push_back({"total", all.lap()});

	Out o;
	const double ik = 1 / P.k;
	auto pt = [&](Pt p) { o.pt(P.out(p)); };
	auto len = [&](double v) { o.num(v * ik); };
	o.raw("{\"ok\":true,\"engine\":\"engine2\",");
	o.key("width"); o.num(W); o.raw(","); o.key("height"); o.num(H); o.raw(",");
	o.key("calib"); o.raw("{");
	o.key("S"); len(P.cal.S); o.raw(","); o.key("tl"); len(P.cal.tl); o.raw(","); o.key("w"); len(P.cal.w); o.raw(",");
	o.key("staffAngDeg"); o.num(P.cal.staffAng * 180 / PI); o.raw(","); o.key("stemAngDeg"); o.num(P.cal.stemAng * 180 / PI); o.raw(",");
	o.key("stemTolDeg"); o.num(P.cal.stemTol * 180 / PI); o.raw(","); o.key("headR"); len(P.cal.headR); o.raw(",");
	o.key("headStems"); o.num(P.cal.nHeadStems); o.raw(",");
	o.key("grid"); o.num(P.k); o.raw(",");
	o.key("engraved"); o.raw(P.engraved ? "true" : "false"); o.raw("},");
	o.key("staves"); o.raw("[");
	for (size_t k = 0; k < P.staves.size(); k++) {
		const Staff& st = P.staves[k];
		if (k) o.raw(",");
		o.raw("{"); o.key("x0"); o.num(P.out({(double)st.x0, 0}).x); o.raw(","); o.key("x1"); o.num(P.out({(double)st.x1, 0}).x); o.raw(","); o.key("S"); len(st.S); o.raw(","); o.key("lines"); o.raw("[");
		for (int li = 0; li < 5; li++) {
			const StaffLine& L = st.L[li];
			if (li) o.raw(",");
			o.raw("{"); o.key("th"); len(L.th); o.raw(","); o.key("pts"); o.raw("[");
			int step = std::max(1, (int)std::lround(P.cal.S / 4)), n = (int)L.y.size();
			for (int i = 0; i < n; i += step) { if (i) o.raw(","); pt({(double)st.x0 + i, L.y[i]}); }
			if ((n - 1) % step) { o.raw(","); pt({(double)st.x0 + n - 1, L.y[n - 1]}); }
			o.raw("]}");
		}
		o.raw("]}");
	}
	o.raw("],");
	o.key("heads"); o.raw("[");
	for (size_t i = 0; i < P.heads.size(); i++) {
		const Head& h = P.heads[i];
		if (i) o.raw(",");
		o.raw("{"); o.key("x"); o.num(P.out(h.c).x); o.raw(","); o.key("y"); o.num(P.out(h.c).y); o.raw(","); o.key("hollow"); o.raw(h.hollow ? "true" : "false"); o.raw(",");
		o.key("a"); len(h.a); o.raw(","); o.key("b"); len(h.b); o.raw(","); o.key("ang"); o.num(h.ang); o.raw(","); o.key("ring"); len(h.ring); o.raw(",");
		o.key("peak"); len(h.peak); o.raw(","); o.key("stem"); o.num(h.stem); if (h.dash) o.raw(",\"dash\":1"); if (h.weak) o.raw(",\"weak\":1"); o.raw("}");
	}
	o.raw("],");
	o.key("stems"); o.raw("[");
	for (size_t i = 0; i < P.stems.size(); i++) {
		const Stem& s = P.stems[i];
		if (i) o.raw(",");
		o.raw("{"); o.key("a"); pt(s.s.a); o.raw(","); o.key("b"); pt(s.s.b); o.raw(","); o.key("w"); len(s.s.w); o.raw(","); o.key("dir"); o.num(s.dir); o.raw(",");
		o.key("heads"); o.raw("[");
		for (size_t k = 0; k < s.heads.size(); k++) { if (k) o.raw(","); o.num(s.heads[k]); }
		o.raw("]}");
	}
	o.raw("],");
	o.key("beams"); o.raw("[");
	for (size_t i = 0; i < P.beams.size(); i++) {
		const Beam& b = P.beams[i];
		if (i) o.raw(",");
		o.raw("{"); o.key("a"); pt(b.a); o.raw(","); o.key("b"); pt(b.b); o.raw(","); o.key("t"); len(b.t); o.raw(",");
		o.key("stems"); o.raw("["); o.num(b.s1); o.raw(","); o.num(b.s2); o.raw("],"); o.key("level"); o.num(b.level); o.raw(","); o.key("pts"); o.raw("[");
		for (size_t k = 0; k < b.pts.size(); k++) { if (k) o.raw(","); pt(b.pts[k]); }
		o.raw("]}");
	}
	o.raw("],");
	o.key("bars"); o.raw("[");
	for (size_t i = 0; i < P.bars.size(); i++) {
		if (i) o.raw(",");
		o.raw("{"); o.key("a"); pt(P.bars[i].s.a); o.raw(","); o.key("b"); pt(P.bars[i].s.b); o.raw(","); o.key("w"); len(P.bars[i].s.w); o.raw(","); o.key("att"); o.num(P.bars[i].att); o.raw("}");
	}
	o.raw("],");
	o.key("residual"); o.raw("{"); o.key("inkPx"); o.num(P.inkPx); o.raw(","); o.key("px"); o.num(P.residPx); o.raw(","); o.key("runs"); o.raw("[");
	bool first = true;
	auto left = [&](int x, int y) { // (pixelul imaginii primite: cerneală pe care niciun obiect redesenat n-o acoperă)
		const int xx = std::min(P.W - 1, (int)((x + 0.5) * P.k)), yy = std::min(P.H - 1, (int)((y + 0.5) * P.k));
		const size_t i = (size_t)yy * P.W + xx;
		return P.src[(size_t)y * W + x] >= P.edge[i] && !P.rendered[i];
	};
	for (int y = 0; y < H; y++) for (int x = 0; x < W;) {
		if (!left(x, y)) { x++; continue; }
		int e = x;
		while (e + 1 < W && left(e + 1, y)) e++;
		char b[48];
		std::snprintf(b, sizeof b, "%s%d,%d,%d", first ? "" : ",", y, x, e);
		o.s += b;
		first = false;
		x = e + 1;
	}
	o.raw("]},");
	// exemplarele scribului de pe pagina aceasta, fiecare cu nota ori locul lui, și cum ține penița
	o.key("scribe"); o.raw("{"); o.key("marks"); o.raw("[");
	for (size_t i = 0; i < P.found.size(); i++) {
		const Found& f = P.found[i];
		o.raw(i ? ",{" : "{"); o.key("m"); o.raw("\""); o.s += writeMark(f.m); o.raw("\"");
		if (f.head >= 0) { o.raw(","); o.key("head"); o.s += std::to_string(f.head); }
		if (f.stem >= 0) { o.raw(","); o.key("stem"); o.s += std::to_string(f.stem); }
		if (f.staff >= 0) { o.raw(","); o.key("staff"); o.s += std::to_string(f.staff); o.raw(","); o.key("u"); o.num(f.u); }
		o.raw("}");
	}
	o.raw("],"); o.key("rungs"); o.raw("[");
	{ bool first = true; for (size_t h = 0; h < P.climbs.size() && h < P.heads.size(); h++) if (P.climbs[h][0] < 99) { o.raw(first ? "[" : ",["); first = false; o.s += std::to_string(h) + ","; o.num(P.climbs[h][0]); o.raw(","); o.num(P.climbs[h][1]); o.raw("]"); } }
	o.raw("],"); o.key("pen"); o.raw("{");
	if (P.cal.S > 0) { o.key("w"); o.num(P.cal.w / P.cal.S); o.raw(","); o.key("lean"); o.num(P.cal.stemAng * 180 / PI); o.raw(","); o.key("spread"); o.num(P.cal.stemTol * 180 / PI); o.raw(","); o.key("head"); o.num(P.cal.headR / P.cal.S); o.raw(","); o.key("shift"); o.num(P.shift); }
	o.raw("}},");
	o.key("relations"); o.s += G; o.raw(",");
	o.key("ms"); o.raw("{");
	for (size_t i = 0; i < P.ms.size(); i++) { if (i) o.raw(","); o.key(P.ms[i].first.c_str()); o.num(P.ms[i].second); }
	o.raw("}}\n");
	std::fwrite(o.s.data(), 1, o.s.size(), stdout);
	return 0;
}
