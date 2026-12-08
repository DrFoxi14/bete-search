// IDSR · port C++17 · executabilul: protocolul --batch (cereri pe stdin, răspunsuri NDJSON pe stdout).
//
//   idsr --batch
//     stdin : pentru fiecare cerere, o linie JSON (antetul) terminată cu '\n', urmată imediat de octeții imaginii:
//             {"id":…, "width":W, "height":H, "format":"gray-f32le"|"rgba8", "opts":{}, "want":[]}
//             gray-f32le = W·H valori float32 little-endian (0 = negru … 1 = alb), rând cu rând (Float32Array);
//             rgba8      = W·H·4 octeți RGBA, rând cu rând (ImageData.data).
//     stdout: câte o linie JSON pe cerere: {"id":…,"ok":true,"res":{lines, chains, tokens, stats}}
//             sau {"id":…,"ok":false,"error":"…"} — o cerere greșită nu oprește lotul.
//
// D-C3: doar calea DEFAULTS. Orice cheie în "opts" e refuzată explicit (nu se ignoră în tăcere). "want" (inspect)
// și res.graph sosesc în CP2; până atunci "want" nevid e refuzat explicit.
#pragma STDC FP_CONTRACT OFF

#include <cstdio>
#include <cstring>
#include <stdexcept>
#include <string>

#include "io/json.hpp"
#include "lines/lines.hpp"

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
			if (const io::JV* wnt = h.get("want")) {
				if (wnt->kind != io::JV::Arr) throw std::runtime_error("cererea: \"want\" trebuie să fie un tablou");
				if (!wnt->a.empty()) throw std::runtime_error("neportat încă: \"want\" (inspect.js vine în CP2)");
			}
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
			j.key("stats"); writeStats(j, R.stats);
			j.endObj();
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

} // namespace

int main(int argc, char** argv) {
	bool isBatch = false;
	for (int i = 1; i < argc; i++) {
		if (!std::strcmp(argv[i], "--batch")) isBatch = true;
		else { std::fprintf(stderr, "idsr: argument necunoscut: %s\n", argv[i]); return 2; }
	}
	if (!isBatch) { std::fprintf(stderr, "folosire: idsr --batch  (vezi antetul din src/main.cpp)\n"); return 2; }
	return batch();
}
