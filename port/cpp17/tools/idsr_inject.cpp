// IDSR · port C++17 · UNEALTĂ DE TEST (nu face parte din motor): codează un .idsr dintr-o imagine, cu semnale /
// elemente neexplicate ADĂUGATE în contractul Stratului 3 înainte de Stratul 4. Stratul 3 nu emite încă
// „citire-concurentă” (2f′ H5); test/idsr-format.js o injectează pe o tijă reală ca să verifice tot drumul
// Stratul 4 → MUSC (kind / symbol) → AMBG (variabila, alternativele) → PERF (pauza = liniște, nimic = sărit,
// nedecis = măsura neredată), în C++ și în decodorul JS.
//   idsr_inject           stdin: antetul JSON pe o linie (ca la idsr --encode-idsr, doar "gray-f32le"; "meter" opțional) cu
//                         "inject":{"signals":[…],"unexplained":[…],"flagAlt":[[tijă, k]…]} + octeții imaginii; stdout: octeții .idsr
//                         (Valul 1: flagAlt dă tijei alternativa de nivel „steag” beamCount + k, pereche cu un semnal steag-ambiguu)
//   idsr_inject --version → amprenta surselor (aceeași ca la idsr)
// Antetul HEAD poartă motorul „idsr-inject (test)”: un astfel de fișier nu se confundă cu ieșirea motorului.
#pragma STDC FP_CONTRACT OFF

#include <climits>
#include <cstdio>
#include <cstring>
#include <stdexcept>
#include <string>
#include <vector>

#include "../src/brain/brain.hpp"
#include "../src/format/idsr.hpp"
#include "../src/io/json.hpp"
#include "../src/lines/lines.hpp"
#include "../src/relations/relations.hpp"

#ifndef IDSR_SRC_FP
#define IDSR_SRC_FP "necunoscută"
#endif

static bool readHeader(std::string& line) {
	line.clear();
	for (;;) {
		const int c = std::getc(stdin);
		if (c == EOF) return !line.empty();
		if (c == '\n') return true;
		line += (char)c;
	}
}

static int need(const io::JV& h, const char* k) {
	const io::JV* v = h.get(k);
	if (!v || v->kind != io::JV::Num || !(v->n >= 1) || v->n != (double)(long long)v->n || v->n > 1e5) throw std::runtime_error(std::string("cererea: \"") + k + "\" trebuie să fie un întreg pozitiv");
	return (int)v->n;
}

int main(int argc, char** argv) {
	if (argc == 2 && !std::strcmp(argv[1], "--version")) { std::printf("{\"engine\":\"idsr-inject (test)\",\"src\":\"%s\"}\n", IDSR_SRC_FP); return 0; }
	if (argc != 1) { std::fprintf(stderr, "folosire: idsr_inject < cerere  |  idsr_inject --version\n"); return 2; }
	try {
		std::string hdr;
		if (!readHeader(hdr) || hdr.empty()) throw std::runtime_error("cererea: lipsește antetul JSON");
		const io::JV h = io::JR(hdr).parse();
		if (h.kind != io::JV::Obj) throw std::runtime_error("cererea: antetul trebuie să fie un obiect JSON");
		const int w = need(h, "width"), hh = need(h, "height");
		if ((long long)w * hh > INT_MAX) throw std::runtime_error("cererea: width·height depășește 2^31 − 1");
		const io::JV* fmt = h.get("format");
		if (!fmt || fmt->kind != io::JV::Str || fmt->s != "gray-f32le") throw std::runtime_error("cererea: \"format\" trebuie să fie \"gray-f32le\"");
		const brain::Meter meter = brain::parseMeter(h.get("meter"));
		format::Meta meta;
		if (const io::JV* m = h.get("meter")) if (m->kind == io::JV::Str) meta.requestedMeter = m->s;
		const io::JV* inj = h.get("inject");
		if (!inj || inj->kind != io::JV::Obj) throw std::runtime_error("cererea: lipsește \"inject\" (obiect)");
		const size_t n = (size_t)w * hh;
		std::vector<uint8_t> buf(n * 4);
		if (std::fread(buf.data(), 1, buf.size(), stdin) != buf.size()) throw std::runtime_error("cererea: imaginea e mai scurtă decât width·height·4 octeți");
		lines::Image img; img.width = w; img.height = hh;
		img.hasGray = true; img.gray = js::F32(n);
		for (size_t i = 0; i < n; i++) {
			const uint32_t u = (uint32_t)buf[4 * i] | ((uint32_t)buf[4 * i + 1] << 8) | ((uint32_t)buf[4 * i + 2] << 16) | ((uint32_t)buf[4 * i + 3] << 24);
			float f; std::memcpy(&f, &u, 4); img.gray.v[i] = f;
		}
		const lines::Result R = lines::detect(img);
		relations::Out G = relations::build(R);
		// injecția: semnalele / elementele adăugate la sfârșitul listelor (indicii existenți nu se schimbă)
		if (const io::JV* s = inj->get("signals")) { if (s->kind != io::JV::Arr) throw std::runtime_error("inject.signals trebuie să fie o listă"); for (const auto& x : s->a) G.signals.push_back(x); }
		if (const io::JV* f = inj->get("flagAlt")) {
			if (f->kind != io::JV::Arr) throw std::runtime_error("inject.flagAlt trebuie să fie o listă de perechi [tijă, k]");
			for (const auto& x : f->a) {
				if (x.kind != io::JV::Arr || x.a.size() != 2) throw std::runtime_error("inject.flagAlt: o pereche [tijă, k]");
				bool found = false;
				for (auto& s : G.stems) if (s.id == (int)x.a[0].n) { s.flagAlt = (int)x.a[1].n; found = true; }
				if (!found) throw std::runtime_error("inject.flagAlt: tijă inexistentă");
			}
		}
		if (const io::JV* u = inj->get("unexplained")) { if (u->kind != io::JV::Arr) throw std::runtime_error("inject.unexplained trebuie să fie o listă"); for (const auto& x : u->a) G.unexplained.push_back(x); }
		io::JW jr; relations::write(jr, G);
		brain::Out B;
		std::string brainError;
		bool brainOk = false;
		try { B = brain::run(brain::fromJSON(io::JR(jr.out).parse()), meter); brainOk = true; }
		catch (const std::exception& e) { brainError = std::string("Stratul 4: ") + e.what(); }
		const format::Doc d = format::fromEngine(R, G, brainOk ? &B : nullptr, brainError, meta, "idsr-inject (test)", IDSR_SRC_FP);
		const std::string bytes = format::encode(d);
		std::fwrite(bytes.data(), 1, bytes.size(), stdout);
		std::fflush(stdout);
		return 0;
	} catch (const format::Error& e) {
		std::fprintf(stderr, "idsr_inject: [%s] %s (octetul %lld)\n", e.code.c_str(), e.what(), e.offset);
		return 1;
	} catch (const std::exception& e) {
		std::fprintf(stderr, "idsr_inject: %s\n", e.what());
		return 1;
	}
}
