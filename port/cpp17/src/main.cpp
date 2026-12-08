// IDSR · port C++17 · executabilul: protocolul --batch (cereri pe stdin, răspunsuri NDJSON pe stdout).
//
//   idsr --batch
//     stdin : pentru fiecare cerere, o linie JSON (antetul) terminată cu '\n', urmată imediat de octeții imaginii:
//             {"id":…, "width":W, "height":H, "format":"gray-f32le"|"rgba8", "opts":{}, "want":[…]}
//             gray-f32le = W·H valori float32 little-endian (0 = negru … 1 = alb), rând cu rând (Float32Array);
//             rgba8      = W·H·4 octeți RGBA, rând cu rând (ImageData.data).
//     stdout: câte o linie JSON pe cerere:
//             {"id":…,"ok":true,"res":{lines, chains, tokens, graph, stats},"relations":{…},"brain":{…}[,"inspect":[…]]}
//             sau {"id":…,"ok":false,"error":"…"} — o cerere greșită nu oprește lotul (un antet de nefolosit, da:
//             lungimea imaginii nu mai e sigură).
//             "relations" = nucleul lui relations.js (src/relations/, CP3) pe res.lines + res.graph: portative, capete,
//             tije, grinzi, bare, sisteme, durata minimă (D-C1 a) și semnalele nucleului; fără carantina LEGACY și fără
//             inspect.js (rulează și în executabilul construit cu INSPECT=0).
//             "brain" = Stratul 4 nativ (src/brain/), calculat DOAR din JSON-ul "relations" (contractul serializat):
//             măsurile, evenimentele, ecuația exactă și verdictele (sau {"error":"…"}, fără să ascundă restul răspunsului).
//             "meter" (opțional, în antet, NU în "opts"): metrul
//             dat ca fapt extern, "n/d"; fără el, metrul se deduce din consistența măsurilor închise sau rămâne necunoscut.
//     Limita: width · height ≤ 2^31 − 1 (indicii de pixel ai motorului sunt int32); peste ea, antetul e refuzat explicit.
//
//   idsr --brain
//     Stratul 4 singur, pe un G dat din afară (teste izolate de Straturile 1–3). stdin: o linie JSON pe cerere,
//     {"id":…, "meter":"n/d"|null, "relations":{…G, contractul nucleului…}}; stdout: {"id":…,"ok":true,"brain":{…}} sau
//     {"id":…,"ok":false,"error":"…"} (o linie greșită nu oprește lotul). G poate avea, opțional, "tuplets":
//     [{"stems":[…],"p":p,"q":q}] — tupletele explicite (p în timpul lui q), pe care Stratul 3 nu le dă încă.
//
//   idsr --version
//     {"engine":"idsr-cpp17","src":"<amprenta surselor src/** + tools/** + build.sh, calculată de build.sh>","inspect":true|false}
//
// D-C3: doar calea DEFAULTS. Orice cheie în "opts" e refuzată explicit (nu se ignoră în tăcere).
// "want": întrebările pentru inspect.js (src/inspect/, decuplat de motor; vezi inspect.hpp). Fără "want" (sau gol),
// inspecția nu rulează deloc; răspunsurile vin în "inspect", în ordinea întrebărilor. Un executabil construit cu
// INSPECT=0 (IDSR_NO_INSPECT) refuză explicit orice "want" nevid.
#pragma STDC FP_CONTRACT OFF

#include <climits>
#include <cstdio>
#include <cstring>
#include <stdexcept>
#include <string>

#include "brain/brain.hpp"
#include "io/json.hpp"
#include "lines/lines.hpp"
#include "relations/relations.hpp"
#ifndef IDSR_NO_INSPECT
#include "inspect/inspect.hpp"
#endif
#ifndef IDSR_SRC_FP
#define IDSR_SRC_FP "necunoscută"
#endif

namespace {

void writeLine(io::JW& j, const lines::Line& L) {
	j.beginObj();
	j.ks("type", L.type); j.kb("closed", L.closed); j.ks("polarity", L.polarity);
	j.kn("length", L.length); j.kn("angle", L.angle); j.kn("thickness", L.thickness); j.kn("contrast", L.contrast);
	j.kn("maxDev", L.maxDev); j.kn("rms", L.rms); j.kn("gaps", L.gaps); j.kn("gapLength", L.gapLength); j.kn("tokens", L.tokens);
	j.key("seg"); j.beginObj(); j.kn("x1", L.seg.x1); j.kn("y1", L.seg.y1); j.kn("x2", L.seg.x2); j.kn("y2", L.seg.y2); j.endObj();
	j.key("points"); j.beginArr();
	for (const auto& p : L.points) { j.beginArr(); j.num(p[0]); j.num(p[1]); j.endArr(); }
	j.endArr();
	j.key("gapFlags"); j.beginArr(); for (int g : L.gapFlags) j.integer(g); j.endArr();
	if (L.hasCircle) { j.key("circle"); j.beginObj(); j.kn("cx", L.circle.cx); j.kn("cy", L.circle.cy); j.kn("r", L.circle.r); j.kn("rms", L.circle.rms); j.endObj(); }
	if (L.skeleton) j.kb("skeleton", true);
	if (L.hidden) j.kb("hidden", true);
	j.ki("id", L.id);
	j.endObj();
}

void writeStats(io::JW& j, const lines::Stats& S) {
	j.beginObj();
	j.ki("width", S.width); j.ki("height", S.height); j.ki("processedWidth", S.processedWidth); j.ki("processedHeight", S.processedHeight);
	j.kn("scale", S.scale); j.kn("scaleX", S.scaleX); j.kn("scaleY", S.scaleY);
	j.ks("scaleReason", S.scaleReason);
	j.key("thinnestStroke"); if (S.hasThinnest) j.num(S.thinnestStroke); else j.null();
	j.kb("budgetExceeded", S.budgetExceeded);
	j.kn("maxWidth", S.maxWidth);
	j.ks("polarity", S.polarity);
	j.key("scales"); j.beginArr(); for (double s : S.scales) j.num(s); j.endArr();
	j.ki("rawPoints", S.rawPoints); j.ki("points", S.points);
	j.kn("noise", S.noise); j.kn("psf", S.psf);
	j.ki("chains", S.chains); j.ki("tokens", S.tokens);
	j.key("coveragePct"); if (S.hasCoverage) j.num(S.coveragePct); else j.null();
	j.ki("msDetect", S.msDetect); j.ki("msGroup", S.msGroup);
	j.endObj();
}

void writePair(io::JW& j, const lines::Pair& p) { j.beginArr(); j.num(p[0]); j.num(p[1]); j.endArr(); }
void writeInts(io::JW& j, const std::vector<int>& v) { j.beginArr(); for (int x : v) j.integer(x); j.endArr(); }
void writeIPairs(io::JW& j, const std::vector<lines::IPair>& v) { j.beginArr(); for (const auto& p : v) { j.beginArr(); j.integer(p[0]); j.integer(p[1]); j.endArr(); } j.endArr(); }
void writeRuns(io::JW& j, const std::vector<lines::Run>& v) { j.beginArr(); for (const auto& r : v) { j.beginArr(); j.num(r[0]); j.num(r[1]); j.num(r[2]); j.endArr(); } j.endArr(); }

// res.graph, cu cheile în ordinea din lines.js (strokeGraph §10)
void writeGraph(io::JW& j, const lines::Graph& g) {
	j.beginObj();
	j.key("nodes"); j.beginArr();
	for (const auto& v : g.nodes) {
		j.beginObj();
		j.ki("id", v.id); j.ks("kind", v.kind); j.kn("x", v.x); j.kn("y", v.y);
		j.key("pixels"); j.beginArr(); for (const auto& p : v.pixels) writePair(j, p); j.endArr();
		j.ki("degree", v.degree); j.kn("width", v.width);
		j.key("through"); writeIPairs(j, v.through);
		j.key("masses"); writeInts(j, v.masses);
		if (v.hasLineIds) { j.key("lineIds"); j.beginArr(); j.integer(v.lineIds[0]); j.integer(v.lineIds[1]); j.endArr(); }
		j.endObj();
	}
	j.endArr();
	j.key("edges"); j.beginArr();
	for (const auto& e : g.edges) {
		j.beginObj();
		j.ki("id", e.id); j.ki("a", e.a); j.ki("b", e.b);
		j.key("points"); j.beginArr(); for (const auto& p : e.points) writePair(j, p); j.endArr();
		j.key("widths"); j.beginArr(); for (double w : e.widths) j.num(w); j.endArr();
		j.kn("length", e.length);
		j.key("lineIds"); writeInts(j, e.lineIds);
		j.endObj();
	}
	j.endArr();
	j.key("masses"); j.beginArr();
	for (const auto& M : g.masses) {
		j.beginObj();
		j.ki("id", M.id); j.kn("x", M.x); j.kn("y", M.y); j.kn("area", M.area);
		j.key("runs"); writeRuns(j, M.runs);
		j.key("nodes"); writeInts(j, M.nodes);
		j.ki("holes", M.holes);
		j.key("faces"); writeInts(j, M.faces);
		j.key("through"); writeIPairs(j, M.through);
		j.key("lobes"); j.beginArr();
		for (const auto& L : M.lobes) { j.beginObj(); j.kn("x", L.x); j.kn("y", L.y); j.kn("r", L.r); j.endObj(); }
		j.endArr();
		j.key("saddles"); j.beginArr();
		for (const auto& S : M.saddles) { j.beginObj(); j.ki("a", S.a); j.ki("b", S.b); j.kn("x", S.x); j.kn("y", S.y); j.kn("r", S.r); j.endObj(); }
		j.endArr();
		j.endObj();
	}
	j.endArr();
	j.key("faces"); j.beginArr();
	for (const auto& F : g.faces) {
		j.beginObj();
		j.ki("id", F.id); j.kn("x", F.x); j.kn("y", F.y); j.kn("area", F.area);
		j.key("runs"); writeRuns(j, F.runs);
		j.key("boundary"); j.beginObj(); j.key("edges"); writeInts(j, F.edges); j.key("masses"); writeInts(j, F.masses); j.endObj();
		j.endObj();
	}
	j.endArr();
	j.key("gaps"); j.beginArr();
	for (const auto& G : g.gaps) {
		j.beginObj();
		j.ki("line", G.line); j.ki("k", G.k); j.key("a"); writePair(j, G.a); j.key("b"); writePair(j, G.b); j.kn("ink", G.ink);
		j.endObj();
	}
	j.endArr();
	j.endObj();
}

void writeId(io::JW& j, const io::JV* id) {
	j.key("id");
	if (!id || id->kind == io::JV::Null) j.null();
	else if (id->kind == io::JV::Str) j.str(id->s);
	else if (id->kind == io::JV::Num) j.num(id->n);
	else throw std::runtime_error("cererea: \"id\" trebuie să fie șir sau număr");
}

bool readHeader(std::string& line) {
	line.clear();
	for (;;) {
		const int c = std::getc(stdin);
		if (c == EOF) return !line.empty();
		if (c == '\n') return true;
		line += (char)c;
	}
}

int need(const io::JV& h, const char* k) {
	const io::JV* v = h.get(k);
	if (!v || v->kind != io::JV::Num || !(v->n >= 1) || v->n != (double)(long long)v->n || v->n > 1e5) throw std::runtime_error(std::string("cererea: \"") + k + "\" trebuie să fie un întreg pozitiv");
	return (int)v->n;
}

int batch() {
	std::string hdr;
	while (readHeader(hdr)) {
		if (hdr.empty()) continue;
		io::JW j;
		io::JV h; const io::JV* id = nullptr;
		bool payloadRead = false;
		try {
			h = io::JR(hdr).parse();
			if (h.kind != io::JV::Obj) throw std::runtime_error("cererea: antetul trebuie să fie un obiect JSON");
			id = h.get("id");
			if (id && id->kind != io::JV::Null && id->kind != io::JV::Str && id->kind != io::JV::Num) { id = nullptr; throw std::runtime_error("cererea: \"id\" trebuie să fie șir sau număr"); }
			const int w = need(h, "width"), hh = need(h, "height");
			if ((long long)w * hh > INT_MAX) throw std::runtime_error("cererea: width·height = " + std::to_string((long long)w * hh) + " pixeli depășește 2^31 − 1 (indicii de pixel ai motorului sunt int32): refuzat explicit");
			const io::JV* fmt = h.get("format");
			if (!fmt || fmt->kind != io::JV::Str || (fmt->s != "gray-f32le" && fmt->s != "rgba8")) throw std::runtime_error("cererea: \"format\" trebuie să fie \"gray-f32le\" sau \"rgba8\"");
			const size_t nb = (size_t)w * hh * 4;
			std::vector<uint8_t> buf(nb);
			if (std::fread(buf.data(), 1, nb, stdin) != nb) throw std::runtime_error("cererea: imaginea e mai scurtă decât width·height·4 octeți");
			payloadRead = true;
			if (const io::JV* o = h.get("opts")) {
				if (o->kind != io::JV::Obj) throw std::runtime_error("cererea: \"opts\" trebuie să fie un obiect");
				if (!o->o.empty()) throw std::runtime_error("neportat: opțiunea \"" + o->o[0].first + "\" (D-C3: doar calea DEFAULTS)");
			}
			const io::JV* wnt = h.get("want");
			if (wnt && wnt->kind != io::JV::Arr) throw std::runtime_error("cererea: \"want\" trebuie să fie un tablou");
			const bool wantInspect = wnt && !wnt->a.empty();
			const brain::Meter meter = brain::parseMeter(h.get("meter"));
#ifdef IDSR_NO_INSPECT
			if (wantInspect) throw std::runtime_error("cererea: \"want\" cere inspect.js, dar executabilul e construit fără el (INSPECT=0)");
#else
			const std::vector<inspect::Query> queries = wantInspect ? inspect::parseWant(*wnt) : std::vector<inspect::Query>();
#endif
			lines::Image img; img.width = w; img.height = hh;
			if (fmt->s == "gray-f32le") {
				img.hasGray = true; img.gray = js::F32((size_t)w * hh);
				for (size_t i = 0; i < (size_t)w * hh; i++) {
					const uint32_t u = (uint32_t)buf[4 * i] | ((uint32_t)buf[4 * i + 1] << 8) | ((uint32_t)buf[4 * i + 2] << 16) | ((uint32_t)buf[4 * i + 3] << 24);
					float f; std::memcpy(&f, &u, 4); img.gray.v[i] = f;
				}
			} else img.rgba = std::move(buf);
			const lines::Result R = lines::detect(img);
			j.beginObj(); writeId(j, id); j.kb("ok", true);
			j.key("res"); j.beginObj();
			j.key("lines"); j.beginArr(); for (const auto& L : R.lines) writeLine(j, *L); j.endArr();
			j.ki("chains", R.chains); j.ki("tokens", R.tokens);
			j.key("graph"); if (R.hasGraph) writeGraph(j, R.graph); else j.null();
			j.key("stats"); writeStats(j, R.stats);
			j.endObj();
			// Stratul 3 → JSON; Stratul 4 citește DOAR acest JSON (contractul serializat), nu structurile interne
			io::JW jr; relations::write(jr, relations::build(R));
			j.key("relations"); j.raw(jr.out);
			// (o eroare a Stratului 4 — ex. un G respins de citirea strictă — nu ascunde ieșirea Straturilor 1–3: stă în "brain")
			io::JW jb;
			try { brain::write(jb, brain::run(brain::fromJSON(io::JR(jr.out).parse()), meter)); }
			catch (const std::exception& e) { jb = io::JW(); jb.beginObj(); jb.ks("error", std::string("Stratul 4: ") + e.what()); jb.endObj(); }
			j.key("brain"); j.raw(jb.out);
#ifndef IDSR_NO_INSPECT
			if (wantInspect) { // inspect.js pe imaginea ORIGINALĂ și pe rezultatul final, doar citit
				const js::F32 g0 = img.hasGray ? img.gray : lines::toGray(img.rgba, w, hh);
				inspect::Inspector P(g0, w, hh, R.lines, R.stats.polarity == "light");
				j.key("inspect"); inspect::writeAnswers(j, P, queries, R.lines);
			}
#endif
			j.endObj();
		} catch (const std::exception& e) {
			if (!payloadRead) { std::fprintf(stderr, "idsr: antet de nefolosit, lotul se oprește: %s\n", e.what()); io::JW k; k.beginObj(); k.key("id"); k.null(); k.kb("ok", false); k.ks("error", e.what()); k.endObj(); std::fputs((k.out + "\n").c_str(), stdout); return 2; }
			io::JW k; k.beginObj(); writeId(k, id); k.kb("ok", false); k.ks("error", e.what()); k.endObj();
			j = k;
		}
		std::fwrite(j.out.data(), 1, j.out.size(), stdout); std::fputc('\n', stdout); std::fflush(stdout);
	}
	return 0;
}

// Stratul 4 singur: o linie JSON pe cerere, fără imagine
int brainOnly() {
	std::string line;
	while (readHeader(line)) {
		if (line.empty()) continue;
		io::JW j;
		const io::JV* id = nullptr;
		io::JV q;
		try {
			q = io::JR(line).parse();
			if (q.kind != io::JV::Obj) throw std::runtime_error("cererea: linia trebuie să fie un obiect JSON");
			id = q.get("id");
			if (id && id->kind != io::JV::Null && id->kind != io::JV::Str && id->kind != io::JV::Num) { id = nullptr; throw std::runtime_error("cererea: \"id\" trebuie să fie șir sau număr"); }
			const brain::Meter meter = brain::parseMeter(q.get("meter"));
			const io::JV* G = q.get("relations");
			if (!G) throw std::runtime_error("cererea: lipsește \"relations\" (G, contractul nucleului)");
			const brain::Out o = brain::run(brain::fromJSON(*G), meter);
			j.beginObj(); writeId(j, id); j.kb("ok", true);
			j.key("brain"); brain::write(j, o);
			j.endObj();
		} catch (const std::exception& e) {
			io::JW k; k.beginObj(); writeId(k, id); k.kb("ok", false); k.ks("error", e.what()); k.endObj();
			j = k;
		}
		std::fwrite(j.out.data(), 1, j.out.size(), stdout); std::fputc('\n', stdout); std::fflush(stdout);
	}
	return 0;
}

} // namespace

int main(int argc, char** argv) {
	int mode = 0; // 1 = --batch, 2 = --brain, 3 = --version
	for (int i = 1; i < argc; i++) {
		const int m = !std::strcmp(argv[i], "--batch") ? 1 : !std::strcmp(argv[i], "--brain") ? 2 : !std::strcmp(argv[i], "--version") ? 3 : 0;
		if (!m || (mode && mode != m)) { std::fprintf(stderr, "idsr: argument necunoscut sau în plus: %s\n", argv[i]); return 2; }
		mode = m;
	}
	if (mode == 1) return batch();
	if (mode == 2) return brainOnly();
	if (mode == 3) {
#ifdef IDSR_NO_INSPECT
		const char* insp = "false";
#else
		const char* insp = "true";
#endif
		std::printf("{\"engine\":\"idsr-cpp17\",\"src\":\"%s\",\"inspect\":%s}\n", IDSR_SRC_FP, insp);
		return 0;
	}
	std::fprintf(stderr, "folosire: idsr --batch | --brain | --version  (vezi antetul din src/main.cpp)\n");
	return 2;
}
