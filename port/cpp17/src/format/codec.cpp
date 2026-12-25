// IDSR · port C++17 · formatul `.idsr` v1 — codarea și decodarea binară (docs/idsr-format-v1.md).
// Toți întregii și f64 sunt little-endian; fără aliniere, fără compresie, fără ZIP. Decodarea e STRICTĂ: orice abatere de
// la specificație (trunchiere, magic, versiune, CRC, chunk, enumerare, fracție necanonică, UTF-8, referință) e o eroare
// explicită cu cod, mesaj și deplasament — niciodată o valoare reparată în tăcere.
#pragma STDC FP_CONTRACT OFF

#include <algorithm>
#include <cmath>
#include <cstring>
#include <set>
#include <unordered_map>
#include <unordered_set>

#include "idsr.hpp"

namespace format {

// ------------------------------------------------------------------ CRC-32 (IEEE)
uint32_t crc32(const uint8_t* p, size_t n, uint32_t crc) {
	static uint32_t table[256];
	static bool init = false;
	if (!init) {
		for (uint32_t i = 0; i < 256; i++) { uint32_t c = i; for (int k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320u ^ (c >> 1) : c >> 1; table[i] = c; }
		init = true;
	}
	crc = ~crc;
	for (size_t i = 0; i < n; i++) crc = table[(crc ^ p[i]) & 0xFF] ^ (crc >> 8);
	return ~crc;
}

namespace {

constexpr int NTAGS = 6;
const char* const TAGS[NTAGS] = {"HEAD", "GEOM", "MUSC", "SYST", "PERF", "AMBG"};
constexpr int NEXTRA = 4; // (v1.1, după AMBG, în această ordine: SCOR cel mult o dată, PAGE și FILE de câte ori e nevoie, SCRB cel mult o dată)
const char* const EXTRA[NEXTRA] = {"SCOR", "PAGE", "FILE", "SCRB"};

// UTF-8 strict (aceleași reguli ca TextDecoder fatal: fără supra-lungi, fără surogate, cel mult U+10FFFF)
bool validUtf8(const std::string& s) {
	const unsigned char* p = (const unsigned char*)s.data();
	const size_t n = s.size();
	size_t i = 0;
	while (i < n) {
		const unsigned c = p[i];
		if (c < 0x80) { i++; continue; }
		int len; unsigned cp, min;
		if (c >= 0xC2 && c <= 0xDF) { len = 2; cp = c & 0x1F; min = 0x80; }
		else if (c >= 0xE0 && c <= 0xEF) { len = 3; cp = c & 0x0F; min = 0x800; }
		else if (c >= 0xF0 && c <= 0xF4) { len = 4; cp = c & 0x07; min = 0x10000; }
		else return false;
		if (i + (size_t)len > n) return false;
		for (int k = 1; k < len; k++) { const unsigned d = p[i + (size_t)k]; if ((d & 0xC0) != 0x80) return false; cp = (cp << 6) | (d & 0x3F); }
		if (cp < min || cp > 0x10FFFF || (cp >= 0xD800 && cp <= 0xDFFF)) return false;
		i += (size_t)len;
	}
	return true;
}

uint64_t gcdU(uint64_t a, uint64_t b) { while (b) { const uint64_t t = a % b; a = b; b = t; } return a; }
bool canonical(const Rat64& r) {
	if (r.d < 1 || r.n == INT64_MIN) return false;
	if (r.n == 0) return r.d == 1;
	const uint64_t an = r.n < 0 ? (uint64_t)(-r.n) : (uint64_t)r.n;
	return gcdU(an, (uint64_t)r.d) == 1;
}

// ------------------------------------------------------------------ scrierea
class W {
public:
	std::string b;
	void u8(uint8_t v) { b += (char)v; }
	void i8(int8_t v) { u8((uint8_t)v); }
	void u16(uint16_t v) { for (int k = 0; k < 2; k++) b += (char)((v >> (8 * k)) & 0xFF); }
	void u32(uint32_t v) { for (int k = 0; k < 4; k++) b += (char)((v >> (8 * k)) & 0xFF); }
	void u64(uint64_t v) { for (int k = 0; k < 8; k++) b += (char)((v >> (8 * k)) & 0xFF); }
	void i32(int32_t v) { u32((uint32_t)v); }
	void i64(int64_t v) { u64((uint64_t)v); }
	void f64(double v) { uint64_t u; std::memcpy(&u, &v, 8); u64(u); }
	void count(size_t n) { if (n > 0xFFFFFFFFu) throw Error("structură", "codare: listă cu peste 2^32 − 1 elemente", (long long)b.size()); u32((uint32_t)n); }
	void str(const std::string& s) {
		if (!validUtf8(s)) throw Error("utf8", "codare: șir care nu e UTF-8 valid", (long long)b.size());
		count(s.size()); b += s;
	}
	void rat(const Rat64& r) {
		if (!canonical(r)) throw Error("rat", "codare: fracție necanonică " + std::to_string(r.n) + "/" + std::to_string(r.d), (long long)b.size());
		i64(r.n); i64(r.d);
	}
	void i32s(const I32s& a) { count(a.size()); for (int32_t x : a) i32(x); }
	void strs(const std::vector<std::string>& a) { count(a.size()); for (const auto& s : a) str(s); }
	void rats(const std::vector<Rat64>& a) { count(a.size()); for (const auto& r : a) rat(r); }
	void val(const Val& v, int depth = 0) {
		if (depth > VAL_MAX_DEPTH) throw Error("val", "codare: arbore de valori prea adânc", (long long)b.size());
		switch (v.kind) {
			case Val::Null: u8(0); break;
			case Val::Bool: u8(v.b ? 2 : 1); break;
			case Val::Num: u8(3); f64(v.n); break;
			case Val::Str: u8(4); str(v.s); break;
			case Val::Arr: u8(5); count(v.a.size()); for (const auto& x : v.a) val(x, depth + 1); break;
			case Val::Obj: {
				u8(6); count(v.o.size());
				std::set<std::string> seen;
				for (const auto& kv : v.o) {
					if (!seen.insert(kv.first).second) throw Error("val", "codare: cheie dublă în obiect: " + kv.first, (long long)b.size());
					str(kv.first); val(kv.second, depth + 1);
				}
				break;
			}
		}
	}
	void vals(const std::vector<Val>& a) { count(a.size()); for (const auto& v : a) val(v); }
};

// o fracție nefolosită (flag-ul ei e 0) se scrie 0/1
Rat64 unused() { return Rat64{0, 1}; }

void head(W& w, const Head& h) {
	w.str(h.engine); w.str(h.src); w.str(h.sourceName); w.str(h.requestedMeter);
	w.u32(h.sourceWidth); w.u32(h.sourceHeight);
	w.u8(h.hasFrame);
	for (double x : {h.theta, h.thetaStaff, h.d0x, h.d0y, h.n0x, h.n0y, h.S}) w.f64(x);
	w.i8(h.sign);
	w.count(h.staves.size());
	for (const auto& s : h.staves) { w.i32(s.id); w.i32(s.system); for (double x : {s.S, s.thickness, s.U0, s.U1, s.ox, s.oy}) w.f64(x); }
	w.count(h.systems.size());
	for (const auto& s : h.systems) { w.i32(s.id); w.i32s(s.staves); }
	const Meter& m = h.meter;
	w.u8(m.known); w.str(m.source); w.i32(m.num); w.i32(m.den); w.rat(m.T); w.str(m.reason); w.i32s(m.witnesses);
	w.count(m.totals.size());
	for (const auto& t : m.totals) { w.rat(t.total); w.i32s(t.measures); }
	w.rats(m.candidates);
}

void geom(W& w, const Geom& g) {
	w.count(g.staffLines.size());
	for (const auto& sl : g.staffLines) {
		w.i32(sl.staff); w.count(sl.rows.size());
		for (const auto& r : sl.rows) {
			w.f64(r.a); w.f64(r.b); w.count(r.pieces.size());
			for (const auto& p : r.pieces) { w.i32(p.lineId); w.u8(p.kind); w.f64(p.thickness); w.count(p.pts.size()); for (const auto& q : p.pts) { w.f64(q[0]); w.f64(q[1]); } }
		}
	}
	w.count(g.bars.size());
	for (const auto& b : g.bars) {
		w.i32(b.id); w.i32(b.lineId);
		for (double x : {b.x1, b.y1, b.x2, b.y2, b.thickness}) w.f64(x);
		w.i32s(b.staves); w.count(b.u.size());
		for (const auto& kv : b.u) { w.i32(kv.first); w.f64(kv.second); }
	}
	w.count(g.heads.size());
	for (const auto& h : g.heads) { w.i32(h.id); w.i32(h.staff); for (double x : {h.x, h.y, h.rx, h.ry, h.angle, h.u, h.v}) w.f64(x); w.u8(h.fill); w.u8(h.flags); }
	w.count(g.stems.size());
	for (const auto& s : g.stems) { w.i32(s.id); w.i32(s.staff); w.i32(s.lineId); for (double x : {s.x1, s.y1, s.x2, s.y2, s.thickness, s.u, s.vTop, s.vBottom}) w.f64(x); w.i8(s.headEnd); w.u8(s.dir); }
	w.count(g.beams.size());
	for (const auto& b : g.beams) { w.i32(b.id); w.i32(b.lineId); for (double x : {b.x1, b.y1, b.x2, b.y2, b.thickness, b.angle}) w.f64(x); w.i32s(b.stems); }
}

void musc(W& w, const Musc& m) {
	w.count(m.notes.size());
	for (const auto& n : m.notes) {
		w.i32(n.head); w.i32(n.staff); w.i32s(n.events); w.i32s(n.stems); w.f64(n.pos);
		w.i32(n.stepValid ? n.step : 0); w.u8(n.stepValid); w.rat(n.alter); w.u8(n.alterSource); w.u8(n.fill); w.u8(n.flags);
	}
	w.count(m.events.size());
	for (const auto& e : m.events) {
		w.i32(e.id); w.i32(e.stem); w.i32(e.staff); w.i32(e.measure); w.f64(e.u);
		w.u8(e.dir); w.u8(e.fill); w.u8(e.flags); w.u8(e.kind); w.i32(e.symbol); w.i32(e.beamCount); w.u8(e.hypFlags); w.u8(e.hypDots);
		w.rat(e.flags & 2 ? e.duration : unused()); w.rat(e.flags & 4 ? e.value : unused()); w.rat(e.factor);
		w.i32s(e.heads); w.i32s(e.tuplets); w.i32s(e.vars); w.rats(e.options);
		w.count(e.readings.size());
		for (const auto& r : e.readings) { w.rat(r.dur); w.u8(r.ink); w.count(r.when.size()); for (const auto& kv : r.when) { w.i32(kv.first); w.u8(kv.second); } }
		w.strs(e.sources); w.strs(e.why);
	}
	w.count(m.measures.size());
	for (const auto& x : m.measures) { w.i32(x.id); w.i32(x.staff); w.i32(x.index); w.i32(x.barL); w.i32(x.barR); w.u8(x.bounds); w.i32s(x.events); }
	w.count(m.headStem.size());
	for (const auto& l : m.headStem) { w.i32(l.stem); w.i32(l.head); w.u8(l.side); w.u8(l.end); }
	w.count(m.beamStem.size());
	for (const auto& l : m.beamStem) { w.i32(l.beam); w.i32(l.stem); }
	w.count(m.beamGroups.size());
	for (const auto& g : m.beamGroups) w.i32s(g);
	w.count(m.tuplets.size());
	for (const auto& t : m.tuplets) { w.i32(t.id); w.i32(t.measure); w.u8(t.kind); w.i64(t.p); w.i64(t.q); w.rat(t.nominal); w.rat(t.actual); w.i32s(t.stems); w.i32s(t.events); }
}

void sgroups(W& w, const std::vector<SGroup>& a) { w.count(a.size()); for (const auto& g : a) { w.i32(g.id); w.i32(g.system); w.i32s(g.staves); w.i32s(g.bars); } }

void syst(W& w, const Syst& y) {
	sgroups(w, y.groups);
	sgroups(w, y.compound);
	w.count(y.columns.size());
	for (const auto& c : y.columns) {
		w.i32(c.id); w.i32(c.system); w.i32(c.index); w.u8(c.alignment); w.u8(c.proofL); w.u8(c.proofR); w.i32(c.betweenL); w.i32(c.betweenR);
		w.u8(c.check); w.rats(c.common);
		w.count(c.measures.size());
		for (const auto& m : c.measures) { w.i32(m.staff); w.i32(m.barL); w.i32(m.barR); w.i32(m.measure); w.rats(m.totals); w.str(m.excluded); }
	}
	w.count(y.staffAmbiguous.size());
	for (const auto& a : y.staffAmbiguous) {
		w.i32(a.signal); w.i32(a.system); w.i32(a.staffA); w.i32(a.staffB); w.i32(a.var); w.i32s(a.heads); w.i32s(a.stems);
		w.count(a.events.size());
		for (const auto& e : a.events) { w.i32(e.event); w.i32(e.measureA); w.i32(e.measureB); }
	}
	w.count(y.barOrBracket.size());
	for (const auto& b : y.barOrBracket) { w.i32(b.signal); w.i32(b.system); w.i32(b.bar); w.i32(b.compound); w.u8(b.edge); w.i32s(b.staves); }
}

void perf(W& w, const Perf& p) {
	w.count(p.clefs.size());
	for (const auto& c : p.clefs) { w.i32(c.staff); w.str(c.clef); w.u8(c.status); }
	w.str(p.basis);
	w.count(p.tempos.size());
	for (const auto& t : p.tempos) { w.rat(t.at); w.f64(t.bpm); }
	w.count(p.spans.size());
	for (const auto& s : p.spans) { w.i32(s.measure); w.i32(s.staff); w.rat(s.start); w.rat(s.length); w.u8(s.played); w.str(s.reason); }
	w.count(p.notes.size());
	for (const auto& n : p.notes) {
		w.rat(n.onset); w.rat(n.dur); w.f64(n.onsetSec); w.f64(n.durSec); w.i32(n.midi); w.f64(n.cents); w.u8(n.velocity); w.u8(n.channel);
		w.i32(n.staff); w.i32(n.event); w.i32(n.head); w.i32(n.measure);
	}
	w.rat(p.total); w.f64(p.totalSec);
}

void uelem(W& w, const UElem& u) {
	w.u8(u.source); w.i32(u.id); w.str(u.kind); w.str(u.cls); w.u8(u.role);
	w.count(u.contacts.size()); for (const auto& c : u.contacts) { w.i32(c.stem); w.u8(c.at); }
	w.i32s(u.exempt); w.i32s(u.heads); w.i32s(u.stems); w.i32s(u.beams); w.i32(u.var);
}

void ambg(W& w, const Ambg& a) {
	w.u8(a.ok); w.str(a.error);
	w.count(a.measures.size());
	for (const auto& m : a.measures) {
		w.i32(m.measure); w.str(m.verdict); w.u8(m.flags);
		w.rat(m.flags & 1 ? m.total : unused()); w.rats(m.totals);
		w.str(m.gapKind); w.rat(m.gapKind.empty() ? unused() : m.gap);
		w.str(m.readings); w.str(m.solutions); w.str(m.via);
		w.i32s(m.vars); w.i32s(m.unread);
		w.rat(m.flags & 4 ? m.sumReadable : unused());
		w.str(m.overflow); w.str(m.search);
		w.val(m.detail); w.vals(m.signals);
		w.str(m.blocked); w.str(m.rule);
		w.count(m.unexplained.size()); for (const auto& u : m.unexplained) uelem(w, u);
	}
	w.count(a.vars.size());
	for (const auto& v : a.vars) { w.i32(v.id); w.str(v.kind); w.i32s(v.stems); w.i32s(v.events); w.i32s(v.measures); w.strs(v.readings); w.i32s(v.options); w.i32(v.value); }
	w.vals(a.layer3Signals);
	w.count(a.alternatives.size());
	for (const auto& x : a.alternatives) { w.i32(x.signal); w.str(x.kind); w.i32s(x.stems); w.i32s(x.heads); w.strs(x.readings); w.count(x.altPos.size()); for (double p : x.altPos) w.f64(p); }
	w.vals(a.staffSignals); w.vals(a.scoreSignals); w.strs(a.uncovered);
	w.count(a.unexplained.size()); for (const auto& u : a.unexplained) uelem(w, u);
}

// ------------------------------------------------------------------ v1.1: SCOR, PAGE, FILE
void snotes(W& w, const std::vector<SNote>& a) {
	w.count(a.size());
	for (const auto& n : a) {
		w.rat(n.on); w.rat(n.dur); w.u8(n.flags); w.u8(n.dir); w.i32(n.beam); w.u32(n.p); w.u32(n.q); w.i32(n.group); w.count(n.heads.size());
		for (const auto& h : n.heads) { w.i32(h.head); w.f64(h.pos); w.str(h.sign); w.u8(h.flags); w.f64(h.after); w.f64(h.x); w.f64(h.u); w.u8(h.tie); w.u8(h.pitch); w.i8(h.step); w.i8(h.oct); w.i8(h.alter); w.i32(h.midi); }
	}
}
void sfact(W& w, const SFact& f) { w.str(f.clef); w.u8(f.hasKey); w.i8(f.fifths); }
void scor(W& w, const Scor& s) {
	w.str(s.title); w.u32(s.cur); w.str(s.meter); w.u32(s.per);
	w.count(s.parts.size()); for (const auto& f : s.parts) sfact(w, f);
	w.count(s.staffFacts.size()); for (const auto& f : s.staffFacts) { w.i32(f.page); w.i32(f.staff); sfact(w, f.f); }
	w.count(s.rowFacts.size()); for (const auto& f : s.rowFacts) { w.i32(f.page); w.i32(f.staff); w.i32s(f.parts); }
	w.count(s.pages.size()); for (const auto& p : s.pages) { w.f64(p.originY); w.i32s(p.staves); }
	w.count(s.systems.size());
	for (const auto& y : s.systems) {
		w.i32(y.page); w.i32s(y.staves); w.i32s(y.parts); w.u8(y.seatSure); w.count(y.cols.size());
		for (const auto& c : y.cols) { w.u8(c.flags); w.rat(c.T); w.str(c.meter); w.u8(c.bar); w.u32(c.volta); w.u8(c.vflags); w.i32s(c.cells); }
	}
	w.count(s.measures.size());
	for (const auto& m : s.measures) {
		for (int32_t x : {m.page, m.staff, m.index, m.measure, m.system, m.column, m.part}) w.i32(x);
		w.u8(m.status); w.u8(m.by); w.u8(m.flags); w.str(m.verdict); w.str(m.why); w.str(m.clef); w.i8(m.fifths); w.rat(m.T); snotes(w, m.notes); w.count(m.options.size());
		for (const auto& o : m.options) { w.u8(o.flags); w.f64(o.cost); snotes(w, o.notes); }
	}
	w.count(s.decisions.size());
	for (const auto& d : s.decisions) { w.i32(d.page); w.i32(d.staff); w.i32(d.index); w.u8(d.by); w.i32(d.pick); w.u8(d.isShort); snotes(w, d.notes); }
}
void blob(W& w, const std::string& b) { w.count(b.size()); w.b += b; }
void page(W& w, const Page& p) { w.u8(p.state); w.u8(p.turn); w.i32(p.no); w.i32(p.file); w.str(p.carry); w.f64(p.width); w.f64(p.height); w.str(p.imageType); blob(w, p.image); w.val(p.reading); }
void file(W& w, const File& f) { w.str(f.name); w.str(f.type); blob(w, f.data); }

// ------------------------------------------------------------------ citirea
class Rd {
public:
	Rd(const uint8_t* p, size_t n, uint64_t base) : p(p), n(n), base(base) {}
	const uint8_t* p; size_t n; uint64_t base; size_t i = 0;
	[[noreturn]] void fail(const std::string& code, const std::string& m) const { throw Error(code, m, (long long)(base + i)); }
	void need(size_t k) { if (n - i < k) fail("structură", "chunk-ul se termină înaintea câmpului (lipsesc " + std::to_string(k - (n - i)) + " octeți)"); }
	uint8_t u8() { need(1); return p[i++]; }
	int8_t i8() { return (int8_t)u8(); }
	uint16_t u16() { need(2); uint16_t v = (uint16_t)(p[i] | (p[i + 1] << 8)); i += 2; return v; }
	uint32_t u32() { need(4); uint32_t v = 0; for (int k = 3; k >= 0; k--) v = (v << 8) | p[i + (size_t)k]; i += 4; return v; }
	uint64_t u64() { need(8); uint64_t v = 0; for (int k = 7; k >= 0; k--) v = (v << 8) | p[i + (size_t)k]; i += 8; return v; }
	int32_t i32() { return (int32_t)u32(); }
	int64_t i64() { return (int64_t)u64(); }
	double f64() { const uint64_t u = u64(); double v; std::memcpy(&v, &u, 8); return v; }
	// numărul de elemente al unei liste: fiecare element are cel puțin `minSize` octeți (o listă nu poate cere mai mult
	// decât a rămas în chunk — corupție, nu alocare uriașă)
	size_t count(size_t minSize) {
		const uint32_t c = u32();
		if (minSize && (uint64_t)c * minSize > (uint64_t)(n - i)) { i -= 4; fail("structură", "lista cere " + std::to_string(c) + " elemente, mai mult decât încape în chunk"); }
		return c;
	}
	std::string str() {
		const size_t len = count(1);
		std::string s((const char*)p + i, len);
		if (!validUtf8(s)) fail("utf8", "șir care nu e UTF-8 valid");
		i += len;
		return s;
	}
	Rat64 rat() {
		const size_t at = i;
		Rat64 r; r.n = i64(); r.d = i64();
		if (!canonical(r)) { i = at; fail("rat", "fracție necanonică " + std::to_string(r.n) + "/" + std::to_string(r.d) + " (numitor ≥ 1, ireductibilă)"); }
		return r;
	}
	Rat64 unusedRat(bool used) { const size_t at = i; Rat64 r = rat(); if (!used && !(r.n == 0 && r.d == 1)) { i = at; fail("rat", "fracție nefolosită diferită de 0/1"); } return r; }
	uint8_t e8(unsigned max, const char* what) { const size_t at = i; const uint8_t v = u8(); if (v > max) { i = at; fail("enum", std::string(what) + ": valoare necunoscută " + std::to_string(v)); } return v; }
	I32s i32s() { const size_t c = count(4); I32s a(c); for (size_t k = 0; k < c; k++) a[k] = i32(); return a; }
	std::vector<std::string> strs() { const size_t c = count(4); std::vector<std::string> a; a.reserve(c); for (size_t k = 0; k < c; k++) a.push_back(str()); return a; }
	std::vector<Rat64> rats() { const size_t c = count(16); std::vector<Rat64> a; a.reserve(c); for (size_t k = 0; k < c; k++) a.push_back(rat()); return a; }
	Val val(int depth = 0) {
		if (depth > VAL_MAX_DEPTH) fail("val", "arbore de valori prea adânc");
		const size_t at = i;
		const uint8_t t = u8();
		Val v;
		switch (t) {
			case 0: v.kind = Val::Null; break;
			case 1: v.kind = Val::Bool; v.b = false; break;
			case 2: v.kind = Val::Bool; v.b = true; break;
			case 3: v.kind = Val::Num; v.n = f64(); break;
			case 4: v.kind = Val::Str; v.s = str(); break;
			case 5: { v.kind = Val::Arr; const size_t c = count(1); for (size_t k = 0; k < c; k++) v.a.push_back(val(depth + 1)); break; }
			case 6: {
				v.kind = Val::Obj; const size_t c = count(5);
				std::set<std::string> seen;
				for (size_t k = 0; k < c; k++) {
					const size_t ka = i;
					std::string key = str();
					if (!seen.insert(key).second) { i = ka; fail("val", "cheie dublă în obiect: " + key); }
					Val x = val(depth + 1);
					v.o.emplace_back(std::move(key), std::move(x));
				}
				break;
			}
			default: i = at; fail("val", "tip de valoare necunoscut " + std::to_string(t));
		}
		return v;
	}
	std::vector<Val> vals() { const size_t c = count(1); std::vector<Val> a; a.reserve(c); for (size_t k = 0; k < c; k++) a.push_back(val()); return a; }
};

void head(Rd& r, Head& h) {
	h.engine = r.str(); h.src = r.str(); h.sourceName = r.str(); h.requestedMeter = r.str();
	h.sourceWidth = r.u32(); h.sourceHeight = r.u32();
	h.hasFrame = r.e8(1, "HEAD.hasFrame");
	h.theta = r.f64(); h.thetaStaff = r.f64(); h.d0x = r.f64(); h.d0y = r.f64(); h.n0x = r.f64(); h.n0y = r.f64(); h.S = r.f64();
	{ const size_t at = r.i; h.sign = r.i8(); if (h.sign != 1 && h.sign != -1) { r.i = at; r.fail("enum", "HEAD.sign: valoare necunoscută " + std::to_string(h.sign)); } }
	h.staves.resize(r.count(56));
	for (auto& s : h.staves) { s.id = r.i32(); s.system = r.i32(); s.S = r.f64(); s.thickness = r.f64(); s.U0 = r.f64(); s.U1 = r.f64(); s.ox = r.f64(); s.oy = r.f64(); }
	h.systems.resize(r.count(8));
	for (auto& s : h.systems) { s.id = r.i32(); s.staves = r.i32s(); }
	Meter& m = h.meter;
	m.known = r.e8(1, "HEAD.meter.known"); m.source = r.str(); m.num = r.i32(); m.den = r.i32(); m.T = r.unusedRat(m.known); m.reason = r.str(); m.witnesses = r.i32s();
	m.totals.resize(r.count(20));
	for (auto& t : m.totals) { t.total = r.rat(); t.measures = r.i32s(); }
	m.candidates = r.rats();
}

void geom(Rd& r, Geom& g) {
	g.staffLines.resize(r.count(8));
	for (auto& sl : g.staffLines) {
		sl.staff = r.i32(); sl.rows.resize(r.count(20));
		for (auto& row : sl.rows) {
			row.a = r.f64(); row.b = r.f64(); row.pieces.resize(r.count(17));
			for (auto& pc : row.pieces) {
				pc.lineId = r.i32(); pc.kind = r.e8(1, "GEOM.piece.kind"); pc.thickness = r.f64();
				pc.pts.resize(r.count(16));
				for (auto& q : pc.pts) { q[0] = r.f64(); q[1] = r.f64(); }
			}
		}
	}
	g.bars.resize(r.count(56));
	for (auto& b : g.bars) {
		b.id = r.i32(); b.lineId = r.i32(); b.x1 = r.f64(); b.y1 = r.f64(); b.x2 = r.f64(); b.y2 = r.f64(); b.thickness = r.f64();
		b.staves = r.i32s(); b.u.resize(r.count(12));
		for (auto& kv : b.u) { kv.first = r.i32(); kv.second = r.f64(); }
	}
	g.heads.resize(r.count(66));
	for (auto& h : g.heads) {
		h.id = r.i32(); h.staff = r.i32(); h.x = r.f64(); h.y = r.f64(); h.rx = r.f64(); h.ry = r.f64(); h.angle = r.f64(); h.u = r.f64(); h.v = r.f64();
		h.fill = r.e8(1, "GEOM.head.fill"); h.flags = r.e8(3, "GEOM.head.flags");
	}
	g.stems.resize(r.count(78));
	for (auto& s : g.stems) {
		s.id = r.i32(); s.staff = r.i32(); s.lineId = r.i32();
		s.x1 = r.f64(); s.y1 = r.f64(); s.x2 = r.f64(); s.y2 = r.f64(); s.thickness = r.f64(); s.u = r.f64(); s.vTop = r.f64(); s.vBottom = r.f64();
		{ const size_t at = r.i; s.headEnd = r.i8(); if (s.headEnd < -1 || s.headEnd > 1) { r.i = at; r.fail("enum", "GEOM.stem.headEnd: valoare necunoscută " + std::to_string(s.headEnd)); } }
		s.dir = r.e8(2, "GEOM.stem.dir");
	}
	g.beams.resize(r.count(60));
	for (auto& b : g.beams) { b.id = r.i32(); b.lineId = r.i32(); b.x1 = r.f64(); b.y1 = r.f64(); b.x2 = r.f64(); b.y2 = r.f64(); b.thickness = r.f64(); b.angle = r.f64(); b.stems = r.i32s(); }
}

void musc(Rd& r, Musc& m) {
	m.notes.resize(r.count(48));
	for (auto& n : m.notes) {
		n.head = r.i32(); n.staff = r.i32(); n.events = r.i32s(); n.stems = r.i32s(); n.pos = r.f64();
		const size_t at = r.i;
		n.step = r.i32(); n.stepValid = r.e8(1, "MUSC.note.stepValid");
		if (!n.stepValid && n.step != 0) { r.i = at; r.fail("structură", "MUSC.note.step nefolosit diferit de 0"); }
		n.alter = r.rat(); n.alterSource = r.e8(1, "MUSC.note.alterSource"); n.fill = r.e8(1, "MUSC.note.fill"); n.flags = r.e8(3, "MUSC.note.flags");
	}
	m.events.resize(r.count(112));
	for (auto& e : m.events) {
		e.id = r.i32(); e.stem = r.i32(); e.staff = r.i32(); e.measure = r.i32(); e.u = r.f64();
		e.dir = r.e8(2, "MUSC.event.dir"); e.fill = r.e8(3, "MUSC.event.fill"); e.flags = r.e8(7, "MUSC.event.flags");
		e.kind = r.e8(3, "MUSC.event.kind"); e.symbol = r.i32(); e.beamCount = r.i32();
		e.hypFlags = r.e8(62, "MUSC.event.hypFlags"); e.hypDots = r.e8(62, "MUSC.event.hypDots");
		e.duration = r.unusedRat(e.flags & 2); e.value = r.unusedRat(e.flags & 4); e.factor = r.rat();
		e.heads = r.i32s(); e.tuplets = r.i32s(); e.vars = r.i32s(); e.options = r.rats();
		e.readings.resize(r.count(21));
		for (auto& x : e.readings) {
			x.dur = r.rat(); x.ink = r.e8(1, "MUSC.reading.ink");
			x.when.resize(r.count(5));
			for (auto& kv : x.when) { kv.first = r.i32(); kv.second = r.e8(1, "MUSC.reading.when"); }
		}
		e.sources = r.strs(); e.why = r.strs();
	}
	m.measures.resize(r.count(25));
	for (auto& x : m.measures) { x.id = r.i32(); x.staff = r.i32(); x.index = r.i32(); x.barL = r.i32(); x.barR = r.i32(); x.bounds = r.e8(3, "MUSC.measure.bounds"); x.events = r.i32s(); }
	m.headStem.resize(r.count(10));
	for (auto& l : m.headStem) { l.stem = r.i32(); l.head = r.i32(); l.side = r.e8(1, "MUSC.headStem.side"); l.end = r.e8(2, "MUSC.headStem.end"); }
	m.beamStem.resize(r.count(8));
	for (auto& l : m.beamStem) { l.beam = r.i32(); l.stem = r.i32(); }
	m.beamGroups.resize(r.count(4));
	for (auto& g : m.beamGroups) g = r.i32s();
	m.tuplets.resize(r.count(65));
	for (auto& t : m.tuplets) {
		t.id = r.i32(); t.measure = r.i32(); t.kind = r.e8(1, "MUSC.tuplet.kind");
		const size_t at = r.i;
		t.p = r.i64(); t.q = r.i64();
		if (t.p < 1 || t.q < 1) { r.i = at; r.fail("valoare", "MUSC.tuplet: p și q trebuie să fie ≥ 1"); }
		t.nominal = r.rat(); t.actual = r.rat(); t.stems = r.i32s(); t.events = r.i32s();
	}
}

void sgroups(Rd& r, std::vector<SGroup>& a) {
	a.resize(r.count(16));
	for (auto& g : a) { g.id = r.i32(); g.system = r.i32(); g.staves = r.i32s(); g.bars = r.i32s(); }
}

void syst(Rd& r, Syst& y) {
	sgroups(r, y.groups);
	sgroups(r, y.compound);
	y.columns.resize(r.count(32));
	for (auto& c : y.columns) {
		c.id = r.i32(); c.system = r.i32(); c.index = r.i32();
		c.alignment = r.e8(1, "SYST.column.alignment"); c.proofL = r.e8(1, "SYST.column.proof"); c.proofR = r.e8(1, "SYST.column.proof");
		c.betweenL = r.i32(); c.betweenR = r.i32();
		c.check = r.e8(4, "SYST.column.check"); c.common = r.rats();
		c.measures.resize(r.count(24));
		for (auto& m : c.measures) { m.staff = r.i32(); m.barL = r.i32(); m.barR = r.i32(); m.measure = r.i32(); m.totals = r.rats(); m.excluded = r.str(); }
	}
	y.staffAmbiguous.resize(r.count(32));
	for (auto& a : y.staffAmbiguous) {
		a.signal = r.i32(); a.system = r.i32(); a.staffA = r.i32(); a.staffB = r.i32(); a.var = r.i32(); a.heads = r.i32s(); a.stems = r.i32s();
		a.events.resize(r.count(12));
		for (auto& e : a.events) { e.event = r.i32(); e.measureA = r.i32(); e.measureB = r.i32(); }
	}
	y.barOrBracket.resize(r.count(21));
	for (auto& b : y.barOrBracket) { b.signal = r.i32(); b.system = r.i32(); b.bar = r.i32(); b.compound = r.i32(); b.edge = r.e8(1, "SYST.barOrBracket.edge"); b.staves = r.i32s(); }
}

void perf(Rd& r, Perf& p) {
	p.clefs.resize(r.count(9));
	for (auto& c : p.clefs) { c.staff = r.i32(); c.clef = r.str(); c.status = r.e8(0, "PERF.clef.status"); }
	p.basis = r.str();
	p.tempos.resize(r.count(24));
	for (auto& t : p.tempos) {
		t.at = r.rat();
		const size_t at = r.i;
		t.bpm = r.f64();
		if (!(std::isfinite(t.bpm) && t.bpm > 0)) { r.i = at; r.fail("valoare", "PERF.tempo.bpm trebuie să fie finit și > 0"); }
	}
	p.spans.resize(r.count(45));
	for (auto& s : p.spans) { s.measure = r.i32(); s.staff = r.i32(); s.start = r.rat(); s.length = r.rat(); s.played = r.e8(1, "PERF.span.played"); s.reason = r.str(); }
	p.notes.resize(r.count(78));
	for (auto& n : p.notes) {
		n.onset = r.rat(); n.dur = r.rat(); n.onsetSec = r.f64(); n.durSec = r.f64();
		{ const size_t at = r.i; n.midi = r.i32(); if (n.midi < 0 || n.midi > 127) { r.i = at; r.fail("valoare", "PERF.note.midi în afara 0…127"); } }
		n.cents = r.f64(); n.velocity = r.e8(127, "PERF.note.velocity"); n.channel = r.e8(15, "PERF.note.channel");
		n.staff = r.i32(); n.event = r.i32(); n.head = r.i32(); n.measure = r.i32();
	}
	p.total = r.rat(); p.totalSec = r.f64();
}

void uelem(Rd& r, UElem& u) {
	u.source = r.e8(3, "AMBG.unexplained.source"); u.id = r.i32(); u.kind = r.str(); u.cls = r.str(); u.role = r.e8(3, "AMBG.unexplained.role");
	u.contacts.resize(r.count(5));
	for (auto& c : u.contacts) { c.stem = r.i32(); c.at = r.e8(3, "AMBG.unexplained.contact.at"); }
	u.exempt = r.i32s(); u.heads = r.i32s(); u.stems = r.i32s(); u.beams = r.i32s(); u.var = r.i32();
}

void ambg(Rd& r, Ambg& a) {
	a.ok = r.e8(1, "AMBG.ok"); a.error = r.str();
	a.measures.resize(r.count(110));
	for (auto& m : a.measures) {
		m.measure = r.i32(); m.verdict = r.str();
		{ const size_t at = r.i; m.flags = r.e8(63, "AMBG.measure.flags"); if (((m.flags & 8) != 0) + ((m.flags & 16) != 0) + ((m.flags & 32) != 0) > 1) { r.i = at; r.fail("valoare", "AMBG.measure.flags: tupletul implicit interzis din mai multe motive (cel mult unul dintre biții 3, 4, 5)"); } }
		m.total = r.unusedRat(m.flags & 1); m.totals = r.rats();
		m.gapKind = r.str(); m.gap = r.unusedRat(!m.gapKind.empty());
		m.readings = r.str(); m.solutions = r.str(); m.via = r.str();
		m.vars = r.i32s(); m.unread = r.i32s();
		m.sumReadable = r.unusedRat(m.flags & 4);
		m.overflow = r.str(); m.search = r.str();
		m.detail = r.val(); m.signals = r.vals();
		m.blocked = r.str(); m.rule = r.str();
		m.unexplained.resize(r.count(34));
		for (auto& u : m.unexplained) uelem(r, u);
	}
	a.vars.resize(r.count(32));
	for (auto& v : a.vars) { v.id = r.i32(); v.kind = r.str(); v.stems = r.i32s(); v.events = r.i32s(); v.measures = r.i32s(); v.readings = r.strs(); v.options = r.i32s(); v.value = r.i32(); }
	a.layer3Signals = r.vals();
	a.alternatives.resize(r.count(24));
	for (auto& x : a.alternatives) {
		x.signal = r.i32(); x.kind = r.str(); x.stems = r.i32s(); x.heads = r.i32s(); x.readings = r.strs();
		x.altPos.resize(r.count(8));
		for (auto& p : x.altPos) p = r.f64();
	}
	a.staffSignals = r.vals(); a.scoreSignals = r.vals(); a.uncovered = r.strs();
	a.unexplained.resize(r.count(34));
	for (auto& u : a.unexplained) uelem(r, u);
}

// ------------------------------------------------------------------ v1.1: SCOR, PAGE, FILE
std::vector<SNote> snotes(Rd& r) {
	std::vector<SNote> a(r.count(54));
	for (auto& n : a) {
		n.on = r.rat(); n.dur = r.rat(); n.flags = r.e8(3, "SCOR.note.flags"); n.dir = r.e8(2, "SCOR.note.dir"); n.beam = r.i32();
		const size_t at = r.i;
		n.p = r.u32(); n.q = r.u32(); n.group = r.i32();
		if ((n.p == 0) != (n.q == 0) || (n.p == 0 && n.group != -1)) { r.i = at; r.fail("valoare", "SCOR.note: tupletul cere p și q ≥ 1"); }
		n.heads.resize(r.count(50));
		for (auto& h : n.heads) {
			h.head = r.i32(); h.pos = r.f64(); h.sign = r.str(); h.flags = r.e8(7, "SCOR.head.flags"); h.after = r.f64(); h.x = r.f64(); h.u = r.f64();
			h.tie = r.e8(2, "SCOR.head.tie"); h.pitch = r.e8(15, "SCOR.head.pitch"); h.step = r.i8(); h.oct = r.i8(); h.alter = r.i8(); h.midi = r.i32();
		}
	}
	return a;
}
SFact sfact(Rd& r) { SFact f; f.clef = r.str(); f.hasKey = r.e8(1, "SCOR.fact.hasKey"); f.fifths = r.i8(); return f; }
void scor(Rd& r, Scor& s) {
	s.title = r.str(); s.cur = r.u32(); s.meter = r.str(); s.per = r.u32();
	s.parts.resize(r.count(6)); for (auto& f : s.parts) f = sfact(r);
	s.staffFacts.resize(r.count(14)); for (auto& f : s.staffFacts) { f.page = r.i32(); f.staff = r.i32(); f.f = sfact(r); }
	s.rowFacts.resize(r.count(12)); for (auto& f : s.rowFacts) { f.page = r.i32(); f.staff = r.i32(); f.parts = r.i32s(); }
	s.pages.resize(r.count(12)); for (auto& p : s.pages) { p.originY = r.f64(); p.staves = r.i32s(); }
	s.systems.resize(r.count(17));
	for (auto& y : s.systems) {
		y.page = r.i32(); y.staves = r.i32s(); y.parts = r.i32s(); y.seatSure = r.e8(1, "SCOR.system.seatSure"); y.cols.resize(r.count(31));
		for (auto& c : y.cols) { c.flags = r.e8(7, "SCOR.column.flags"); c.T = r.unusedRat(c.flags & 1); c.meter = r.str(); c.bar = r.e8(2, "SCOR.column.bar"); c.volta = r.u32(); c.vflags = r.e8(7, "SCOR.column.volta"); c.cells = r.i32s(); }
	}
	s.measures.resize(r.count(68));
	for (auto& m : s.measures) {
		m.page = r.i32(); m.staff = r.i32(); m.index = r.i32(); m.measure = r.i32(); m.system = r.i32(); m.column = r.i32(); m.part = r.i32();
		m.status = r.e8(3, "SCOR.measure.status"); m.by = r.e8(3, "SCOR.measure.by"); m.flags = r.e8(63, "SCOR.measure.flags"); m.verdict = r.str(); m.why = r.str(); m.clef = r.str(); m.fifths = r.i8(); m.T = r.unusedRat(m.flags & 1);
		m.notes = snotes(r); m.options.resize(r.count(13));
		for (auto& o : m.options) { o.flags = r.e8(3, "SCOR.option.flags"); o.cost = r.f64(); o.notes = snotes(r); }
	}
	s.decisions.resize(r.count(22));
	for (auto& d : s.decisions) {
		d.page = r.i32(); d.staff = r.i32(); d.index = r.i32();
		{ const size_t at = r.i; d.by = r.e8(3, "SCOR.decision.by"); if (!d.by) { r.i = at; r.fail("enum", "SCOR.decision.by: valoare necunoscută 0"); } }
		d.pick = r.i32(); d.isShort = r.e8(1, "SCOR.decision.short"); d.notes = snotes(r);
	}
}
std::string blob(Rd& r) { const size_t n = r.count(1); std::string b((const char*)r.p + r.i, n); r.i += n; return b; }
void page(Rd& r, Page& p) {
	p.state = r.e8(2, "PAGE.state"); p.turn = r.e8(3, "PAGE.turn"); p.no = r.i32(); p.file = r.i32(); p.carry = r.str(); p.width = r.f64(); p.height = r.f64(); p.imageType = r.str(); p.image = blob(r); p.reading = r.val();
}
void file(Rd& r, File& f) { f.name = r.str(); f.type = r.str(); f.data = blob(r); }

// partitura: fiecare referință există, fiecare stare e susținută de ce scrie în fișier
bool sameNotes(const std::vector<SNote>& a, const std::vector<SNote>& b) {
	if (a.size() != b.size()) return false;
	for (size_t i = 0; i < a.size(); i++) {
		if (!(a[i].on == b[i].on) || !(a[i].dur == b[i].dur) || a[i].flags != b[i].flags || a[i].heads.size() != b[i].heads.size()) return false;
		for (size_t k = 0; k < a[i].heads.size(); k++) if (a[i].heads[k].head != b[i].heads[k].head || a[i].heads[k].pos != b[i].heads[k].pos || a[i].heads[k].sign != b[i].heads[k].sign || a[i].heads[k].tie != b[i].heads[k].tie) return false;
	}
	return true;
}
void checkScore(const Doc& d, uint64_t at) {
	const Scor& s = d.scor;
	const auto ref = [&](const std::string& m) { throw Error("referință", m, (long long)at); };
	const auto bad = [&](const std::string& m) { throw Error("valoare", m, (long long)at); };
	const auto str = [](long long v) { return std::to_string(v); };
	std::unordered_set<int32_t> staves, heads, measures;
	for (const auto& x : d.head.staves) staves.insert(x.id);
	for (const auto& x : d.geom.heads) heads.insert(x.id);
	for (const auto& x : d.musc.measures) measures.insert(x.id);
	if (s.pages.size() != d.pages.size()) ref("SCOR.pages: " + str((long long)s.pages.size()) + " pagini, dar fișierul are " + str((long long)d.pages.size()) + " chunk-uri PAGE");
	if (s.cur && s.cur >= s.pages.size()) ref("SCOR.cur: pagina " + str(s.cur) + " nu există");
	std::unordered_set<int32_t> placed;
	for (const auto& p : s.pages) for (int32_t k : p.staves) { if (!staves.count(k)) ref("SCOR.page.staves: id necunoscut " + str(k)); if (!placed.insert(k).second) ref("SCOR.page.staves: portativul " + str(k) + " stă pe două pagini"); }
	if (placed.size() != staves.size()) ref("SCOR.page.staves: " + str((long long)(staves.size() - placed.size())) + " portative fără pagină");
	for (const auto& p : d.pages) if (p.file != -1 && (p.file < 0 || (size_t)p.file >= d.files.size())) ref("PAGE.file: fișierul " + str(p.file) + " nu există");
	const auto pageOk = [&](int32_t p, const char* what) { if (p < 0 || (size_t)p >= s.pages.size()) ref(std::string(what) + ": pagina " + str(p) + " nu există"); };
	const auto notesOk = [&](const std::vector<SNote>& a, const char* what) {
		for (const auto& n : a) {
			if (n.on.n < 0 || n.dur.n <= 0) bad(std::string(what) + ": o notă începe înaintea măsurii ori nu durează nimic");
			if (((n.flags & 1) != 0) != n.heads.empty()) bad(std::string(what) + ": o pauză n-are capete, iar o notă are cel puțin unul");
			for (const auto& h : n.heads) if (h.head != -1 && !heads.count(h.head)) ref(std::string(what) + ".head: id necunoscut " + str(h.head));
		}
	};
	const auto endOf = [](const std::vector<SNote>& a) { double z = 0; for (const auto& n : a) z = std::max(z, (double)n.on.n / (double)n.on.d + (double)n.dur.n / (double)n.dur.d); return z; };
	for (const auto& f : s.staffFacts) pageOk(f.page, "SCOR.staffFact");
	for (const auto& f : s.rowFacts) pageOk(f.page, "SCOR.rowFact");
	const auto key = [&](int32_t p, int32_t k, int32_t i) { return str(p) + ":" + str(k) + ":" + str(i); };
	std::unordered_map<std::string, const SDecision*> said;
	for (const auto& x : s.decisions) { pageOk(x.page, "SCOR.decision"); notesOk(x.notes, "SCOR.decision"); if (!said.emplace(key(x.page, x.staff, x.index), &x).second) ref("SCOR.decisions: măsura " + key(x.page, x.staff, x.index) + " are două decizii"); }
	std::unordered_set<std::string> seen;
	for (size_t i = 0; i < s.measures.size(); i++) {
		const auto& m = s.measures[i]; const std::string id = key(m.page, m.staff, m.index), w = "SCOR.measure " + id;
		pageOk(m.page, "SCOR.measure"); notesOk(m.notes, "SCOR.measure"); for (const auto& o : m.options) notesOk(o.notes, "SCOR.option");
		if (!seen.insert(id).second) ref("SCOR.measures: măsura " + id + " apare de două ori");
		if (m.measure != -1 && !measures.count(m.measure)) ref(w + ": măsura MUSC necunoscută " + str(m.measure));
		if (m.system < 0 || (size_t)m.system >= s.systems.size() || m.column < 0 || (size_t)m.column >= s.systems[(size_t)m.system].cols.size()) ref(w + ": coloana ei nu există");
		const auto& cells = s.systems[(size_t)m.system].cols[(size_t)m.column].cells;
		if (m.part < 0 || (size_t)m.part >= cells.size() || cells[(size_t)m.part] != (int32_t)i) ref(w + ": nu stă în coloana pe care o numește");
		// (o stare nu se poate scrie fără dovada ei: notele, suma, decizia omului)
		if ((m.status == 2) != !(m.flags & 2)) bad(w + ": deschisă înseamnă fără note hotărâte, iar orice altă stare cere notele");
		if (!(m.flags & 2) && !m.notes.empty()) bad(w + ": are note fără să fie hotărâte");
		const auto it = said.find(id);
		// (o decizie ale cărei note nu mai umplu măsura — metrul s-a schimbat după ea — rămâne scrisă, iar măsura redevine deschisă)
		if ((m.by != 0) != (it != said.end()) || (it != said.end() && (it->second->by != m.by || ((m.flags & 4) != 0) != (it->second->isShort != 0) || ((m.flags & 2) && !sameNotes(it->second->notes, m.notes))))) bad(w + ": nu se potrivește cu decizia omului");
		if ((m.status == 0 && m.by) || (m.status == 3 && !m.by)) bad(w + ": starea nu se potrivește cu cine a hotărât-o");
		if ((m.status == 0 || m.status == 3) && (!(m.flags & 8) || !(m.flags & 32))) bad(w + ": sigură fără cheie ori armură sigură");
		if ((m.status == 0 || m.status == 3) && (m.flags & 1)) {
			const double T = (double)m.T.n / (double)m.T.d, z = endOf(m.notes);
			if ((m.flags & 4) ? z > T + 2e-3 : std::fabs(z - T) > 2e-3) bad(w + ": sigură, dar notele nu umplu măsura");
		}
	}
	for (const auto& y : s.systems) {
		pageOk(y.page, "SCOR.system");
		if (y.staves.size() != y.parts.size()) bad("SCOR.system: fiecare portativ are o partidă");
		for (int32_t k : y.staves) if (!staves.count(k)) ref("SCOR.system.staves: id necunoscut " + str(k));
		for (const auto& c : y.cols) for (int32_t i : c.cells) if (i != -1 && (i < 0 || (size_t)i >= s.measures.size())) ref("SCOR.column.cells: măsura " + str(i) + " nu există");
	}
}

// ------------------------------------------------------------------ referințele dintre chunk-uri
struct Refs {
	uint64_t at;
	[[noreturn]] void fail(const std::string& m) const { throw Error("referință", m, (long long)at); }
	template <class T, class F> std::unordered_set<int32_t> ids(const std::vector<T>& v, F f, const char* what) const {
		std::unordered_set<int32_t> s;
		for (const auto& x : v) if (!s.insert(f(x)).second) fail(std::string(what) + ": id dublu " + std::to_string(f(x)));
		return s;
	}
	void in(const std::unordered_set<int32_t>& s, int32_t id, const char* what, bool allowNone = false) const {
		if (allowNone && id == -1) return;
		if (!s.count(id)) fail(std::string(what) + ": id necunoscut " + std::to_string(id));
	}
	void all(const std::unordered_set<int32_t>& s, const I32s& a, const char* what) const { for (int32_t x : a) in(s, x, what); }
};

void checkRefs(const Doc& d, uint64_t at) {
	Refs R{at};
	const auto staves = R.ids(d.head.staves, [](const Staff& s) { return s.id; }, "HEAD.staves");
	const auto systems = R.ids(d.head.systems, [](const System& s) { return s.id; }, "HEAD.systems");
	for (const auto& s : d.head.staves) R.in(systems, s.system, "HEAD.staff.system");
	for (const auto& s : d.head.systems) R.all(staves, s.staves, "HEAD.system.staves");
	const auto bars = R.ids(d.geom.bars, [](const Bar& b) { return b.id; }, "GEOM.bars");
	const auto heads = R.ids(d.geom.heads, [](const HeadG& h) { return h.id; }, "GEOM.heads");
	const auto stems = R.ids(d.geom.stems, [](const StemG& s) { return s.id; }, "GEOM.stems");
	const auto beams = R.ids(d.geom.beams, [](const BeamG& b) { return b.id; }, "GEOM.beams");
	for (const auto& sl : d.geom.staffLines) R.in(staves, sl.staff, "GEOM.staffLines.staff");
	for (const auto& b : d.geom.bars) { R.all(staves, b.staves, "GEOM.bar.staves"); for (const auto& kv : b.u) R.in(staves, kv.first, "GEOM.bar.u"); }
	for (const auto& h : d.geom.heads) R.in(staves, h.staff, "GEOM.head.staff");
	for (const auto& s : d.geom.stems) R.in(staves, s.staff, "GEOM.stem.staff");
	for (const auto& b : d.geom.beams) R.all(stems, b.stems, "GEOM.beam.stems");
	const auto notes = R.ids(d.musc.notes, [](const Note& n) { return n.head; }, "MUSC.notes");
	const auto events = R.ids(d.musc.events, [](const Event& e) { return e.id; }, "MUSC.events");
	const auto measures = R.ids(d.musc.measures, [](const Measure& m) { return m.id; }, "MUSC.measures");
	const auto vars = R.ids(d.ambg.vars, [](const Var& v) { return v.id; }, "AMBG.variables");
	std::unordered_map<int32_t, std::string> varKind;
	for (const auto& v : d.ambg.vars) varKind[v.id] = v.kind;
	for (const auto& n : d.musc.notes) { R.in(heads, n.head, "MUSC.note.head"); R.in(staves, n.staff, "MUSC.note.staff"); R.all(events, n.events, "MUSC.note.events"); R.all(stems, n.stems, "MUSC.note.stems"); }
	for (const auto& e : d.musc.events) {
		R.in(stems, e.stem, "MUSC.event.stem", true); R.in(staves, e.staff, "MUSC.event.staff"); R.in(measures, e.measure, "MUSC.event.measure", true);
		R.all(notes, e.heads, "MUSC.event.heads"); R.all(vars, e.vars, "MUSC.event.vars");
		for (const auto& x : e.readings) for (const auto& kv : x.when) R.in(vars, kv.first, "MUSC.reading.when");
		// (Valul 1) k steaguri / d puncte ⇔ exact o variabilă steag-ambiguu / punct-ambiguu în vars (ea decide ipoteza)
		for (int f = 0; f < 2; f++) {
			const char* kind = f == 0 ? "steag-ambiguu" : "punct-ambiguu";
			int n = 0;
			for (int32_t v : e.vars) { auto it = varKind.find(v); if (it != varKind.end() && it->second == kind) n++; }
			const int k = f == 0 ? e.hypFlags : e.hypDots;
			if ((k > 0) != (n == 1) || n > 1) R.fail(std::string(f == 0 ? "MUSC.event.hypFlags" : "MUSC.event.hypDots") + ": evenimentul " + std::to_string(e.id) + " are " + std::to_string(k) + " în ipoteză și " + std::to_string(n) + " variabile " + kind);
		}
		// (2f′ H5) o notă n-are simbol; pauza / nimic / nedecis numesc un semnal citire-concurentă al Stratului 3; (pauza de
		// măsură) o pauză fără tijă și fără capete numește semnalul ei pauză-de-măsură
		if (e.kind == 0) { if (e.symbol != -1) throw Error("valoare", "MUSC.event.symbol: evenimentul " + std::to_string(e.id) + " e o notă, dar numește simbolul " + std::to_string(e.symbol), (long long)at); }
		else if (!(e.kind == 2 && e.symbol == -1 && (e.stem != -1 || !e.heads.empty()))) { // (tija ori capul care nu e o notă: `nimic`, fără semnal)
			if (e.symbol < 0 || (size_t)e.symbol >= d.ambg.layer3Signals.size()) R.fail("MUSC.event.symbol: indice în afara semnalelor Stratului 3: " + std::to_string(e.symbol));
			const Val* k = d.ambg.layer3Signals[(size_t)e.symbol].get("kind");
			const bool rest = k && k->kind == Val::Str && (k->s == "pauză-de-măsură" || k->s == "pauză"); // (pauza) și simbolul de pauză al Stratului 3
			if (rest && ((e.kind != 1 && !(e.kind == 2 && k->s == "pauză")) || e.stem != -1 || !e.heads.empty())) throw Error("valoare", "MUSC.event.symbol: semnalul " + std::to_string(e.symbol) + " e o " + k->s + ", dar evenimentul " + std::to_string(e.id) + " nu e o pauză fără tijă și fără capete", (long long)at);
			if (!rest && (!k || k->kind != Val::Str || k->s != "citire-concurentă")) throw Error("valoare", "MUSC.event.symbol: semnalul " + std::to_string(e.symbol) + " (evenimentul " + std::to_string(e.id) + ") nu e o citire-concurentă", (long long)at);
		}
	}
	for (const auto& m : d.musc.measures) { R.in(staves, m.staff, "MUSC.measure.staff"); R.in(bars, m.barL, "MUSC.measure.barL", true); R.in(bars, m.barR, "MUSC.measure.barR", true); R.all(events, m.events, "MUSC.measure.events"); }
	for (const auto& l : d.musc.headStem) { R.in(stems, l.stem, "MUSC.headStem.stem"); R.in(heads, l.head, "MUSC.headStem.head"); }
	for (const auto& l : d.musc.beamStem) { R.in(beams, l.beam, "MUSC.beamStem.beam"); R.in(stems, l.stem, "MUSC.beamStem.stem"); }
	for (const auto& g : d.musc.beamGroups) R.all(stems, g, "MUSC.beamGroups");
	for (const auto& t : d.musc.tuplets) { R.in(measures, t.measure, "MUSC.tuplet.measure", true); R.all(stems, t.stems, "MUSC.tuplet.stems"); R.all(events, t.events, "MUSC.tuplet.events"); }
	// SYST: fiecare referință există; proveniența coloanei nu se re-etichetează („cerneală” doar cu ambele granițe prin
	// cerneală); portativele unei măsuri de coloană / unei apartenențe sunt ale sistemului numit
	const auto systemOfStaff = [&](int32_t st) { for (const auto& s : d.head.staves) if (s.id == st) return s.system; return -1; };
	const auto inSystem = [&](int32_t sys, int32_t st, const char* what) { R.in(staves, st, what); if (systemOfStaff(st) != sys) R.fail(std::string(what) + ": portativul " + std::to_string(st) + " nu e în sistemul " + std::to_string(sys)); };
	const auto sgroupRefs = [&](const std::vector<SGroup>& a, const char* what, const char* wSys, const char* wSt, const char* wBar) {
		R.ids(a, [](const SGroup& g) { return g.id; }, what);
		for (const auto& g : a) { R.in(systems, g.system, wSys); for (int32_t st : g.staves) inSystem(g.system, st, wSt); R.all(bars, g.bars, wBar); }
	};
	sgroupRefs(d.syst.groups, "SYST.groups", "SYST.group.system", "SYST.group.staves", "SYST.group.bars");
	sgroupRefs(d.syst.compound, "SYST.compound", "SYST.compound.system", "SYST.compound.staves", "SYST.compound.bars");
	const auto compound = R.ids(d.syst.compound, [](const SGroup& g) { return g.id; }, "SYST.compound");
	std::unordered_map<int32_t, int32_t> staffOfMeasure;
	for (const auto& m : d.musc.measures) staffOfMeasure[m.id] = m.staff;
	R.ids(d.syst.columns, [](const SColumn& c) { return c.id; }, "SYST.columns");
	for (const auto& c : d.syst.columns) {
		R.in(systems, c.system, "SYST.column.system");
		if (c.alignment != ((c.proofL | c.proofR) ? 1 : 0)) throw Error("valoare", "SYST.column.alignment: „" + std::string(c.alignment ? "aliniere-prin-ordine" : "cerneală") + "” nu se potrivește cu proof (coloana " + std::to_string(c.id) + ")", (long long)at);
		R.in(bars, c.betweenL, "SYST.column.between", true); R.in(bars, c.betweenR, "SYST.column.between", true);
		for (const auto& m : c.measures) {
			inSystem(c.system, m.staff, "SYST.column.measure.staff");
			R.in(bars, m.barL, "SYST.column.measure.barL"); R.in(bars, m.barR, "SYST.column.measure.barR");
			R.in(measures, m.measure, "SYST.column.measure.measure", true);
			if (m.measure != -1 && staffOfMeasure[m.measure] != m.staff) R.fail("SYST.column.measure.measure: măsura " + std::to_string(m.measure) + " nu e a portativului " + std::to_string(m.staff));
		}
	}
	for (const auto& a : d.syst.staffAmbiguous) {
		if (a.signal < 0 || (size_t)a.signal >= d.ambg.layer3Signals.size()) R.fail("SYST.staffAmbiguous.signal: indice în afara semnalelor Stratului 3: " + std::to_string(a.signal));
		R.in(systems, a.system, "SYST.staffAmbiguous.system");
		inSystem(a.system, a.staffA, "SYST.staffAmbiguous.staffA"); inSystem(a.system, a.staffB, "SYST.staffAmbiguous.staffB");
		if (a.staffA == a.staffB) throw Error("valoare", "SYST.staffAmbiguous: portativele A și B coincid (" + std::to_string(a.staffA) + ")", (long long)at);
		R.in(vars, a.var, "SYST.staffAmbiguous.var", true);
		R.all(heads, a.heads, "SYST.staffAmbiguous.heads"); R.all(stems, a.stems, "SYST.staffAmbiguous.stems");
		for (const auto& e : a.events) { R.in(events, e.event, "SYST.staffAmbiguous.event"); R.in(measures, e.measureA, "SYST.staffAmbiguous.measureA", true); R.in(measures, e.measureB, "SYST.staffAmbiguous.measureB", true); }
	}
	for (const auto& b : d.syst.barOrBracket) {
		if (b.signal < 0 || (size_t)b.signal >= d.ambg.layer3Signals.size()) R.fail("SYST.barOrBracket.signal: indice în afara semnalelor Stratului 3: " + std::to_string(b.signal));
		R.in(systems, b.system, "SYST.barOrBracket.system"); R.in(bars, b.bar, "SYST.barOrBracket.bar"); R.in(compound, b.compound, "SYST.barOrBracket.compound");
		for (int32_t st : b.staves) inSystem(b.system, st, "SYST.barOrBracket.staves");
	}
	// PERF: o cheie pentru fiecare portativ, o singură dată
	{
		std::unordered_set<int32_t> seen;
		for (const auto& c : d.perf.clefs) { R.in(staves, c.staff, "PERF.clef.staff"); if (!seen.insert(c.staff).second) R.fail("PERF.clefs: portativul " + std::to_string(c.staff) + " are două chei"); }
		if (seen.size() != staves.size()) R.fail("PERF.clefs: " + std::to_string(staves.size() - seen.size()) + " portative fără cheie");
	}
	for (const auto& s : d.perf.spans) { R.in(measures, s.measure, "PERF.span.measure"); R.in(staves, s.staff, "PERF.span.staff"); }
	for (const auto& n : d.perf.notes) { R.in(staves, n.staff, "PERF.note.staff"); R.in(events, n.event, "PERF.note.event"); R.in(notes, n.head, "PERF.note.head"); R.in(measures, n.measure, "PERF.note.measure"); }
	for (const auto& m : d.ambg.measures) { R.in(measures, m.measure, "AMBG.measure"); R.all(vars, m.vars, "AMBG.measure.vars"); R.all(events, m.unread, "AMBG.measure.unread"); }
	const auto uRefs = [&](const UElem& u) {
		for (const auto& c : u.contacts) R.in(stems, c.stem, "AMBG.unexplained.contact.stem");
		R.all(stems, u.exempt, "AMBG.unexplained.exempt"); R.all(heads, u.heads, "AMBG.unexplained.heads");
		R.all(stems, u.stems, "AMBG.unexplained.stems"); R.all(beams, u.beams, "AMBG.unexplained.beams");
		// (Valul 1) variabila ipotezei care cuprinde cerneala: −1 sau o variabilă steag-ambiguu / punct-ambiguu
		R.in(vars, u.var, "AMBG.unexplained.var", true);
		if (u.var != -1 && varKind[u.var] != "steag-ambiguu" && varKind[u.var] != "punct-ambiguu") R.fail("AMBG.unexplained.var: variabila " + std::to_string(u.var) + " nu e o ipoteză steag-ambiguu / punct-ambiguu");
	};
	for (const auto& m : d.ambg.measures) for (const auto& u : m.unexplained) uRefs(u);
	for (const auto& u : d.ambg.unexplained) uRefs(u);
	for (const auto& v : d.ambg.vars) { R.all(stems, v.stems, "AMBG.variable.stems"); R.all(events, v.events, "AMBG.variable.events"); R.all(measures, v.measures, "AMBG.variable.measures"); }
	for (const auto& x : d.ambg.alternatives) {
		if (x.signal < 0 || (size_t)x.signal >= d.ambg.layer3Signals.size()) R.fail("AMBG.alternative.signal: indice în afara semnalelor Stratului 3: " + std::to_string(x.signal));
		R.all(stems, x.stems, "AMBG.alternative.stems"); R.all(heads, x.heads, "AMBG.alternative.heads");
	}
}

void putU32(std::string& b, size_t at, uint32_t v) { for (int k = 0; k < 4; k++) b[at + (size_t)k] = (char)((v >> (8 * k)) & 0xFF); }

} // namespace

// ------------------------------------------------------------------ fișierul
std::string encode(const Doc& d) {
	W w;
	const FileHeader& F = d.file;
	if (F.precision > 2) throw Error("antet", "codare: precizia scării necunoscută", 28);
	if (F.precision == 0 ? F.mmPerUnit != 0 : !(std::isfinite(F.mmPerUnit) && F.mmPerUnit > 0)) throw Error("antet", "codare: mm_per_unit trebuie să fie 0 (relative_only) sau finit și > 0", 48);
	uint32_t flags = 0;
	if (!d.head.staves.empty()) flags |= FLAG_HAS_STAVES;
	if (d.ambg.ok) flags |= FLAG_L4_OK;
	if (d.head.meter.known) flags |= FLAG_METER_KNOWN;
	if (F.minor == 0 && (d.hasScor || !d.pages.empty() || !d.files.empty() || d.hasScribe)) throw Error("versiune", "codare: SCOR, PAGE, FILE și SCRB cer v1.1", 6);
	w.b += "IDSR"; w.u16(MAJOR); w.u16(std::min(F.minor, MINOR)); w.u32(HEADER_SIZE); w.u32(flags);
	w.u64(0); w.u32(0); // lungimea și CRC-ul: completate la sfârșit
	w.u8(F.precision); w.u8(0); w.u16(0);
	w.f64(F.width); w.f64(F.height); w.f64(F.mmPerUnit);
	auto chunk = [&](const char* tag, const std::string& payload) {
		if (payload.size() > 0xFFFFFFFFu) throw Error("chunk", std::string("codare: chunk-ul ") + tag + " depășește 2^32 − 1 octeți", (long long)w.b.size());
		w.b.append(tag, 4); w.u32((uint32_t)payload.size()); w.b += payload;
	};
	{ W c; head(c, d.head); chunk("HEAD", c.b); }
	{ W c; geom(c, d.geom); chunk("GEOM", c.b); }
	{ W c; musc(c, d.musc); chunk("MUSC", c.b); }
	{ W c; syst(c, d.syst); chunk("SYST", c.b); }
	{ W c; perf(c, d.perf); chunk("PERF", c.b); }
	{ W c; ambg(c, d.ambg); chunk("AMBG", c.b); }
	if (d.hasScor) { W c; scor(c, d.scor); chunk("SCOR", c.b); }
	for (const auto& p : d.pages) { W c; page(c, p); chunk("PAGE", c.b); }
	for (const auto& f : d.files) { W c; file(c, f); chunk("FILE", c.b); }
	if (d.hasScribe) { W c; c.val(d.scribe); chunk("SCRB", c.b); }
	const uint64_t size = w.b.size();
	for (int k = 0; k < 8; k++) w.b[16 + (size_t)k] = (char)((size >> (8 * k)) & 0xFF);
	putU32(w.b, 24, crc32((const uint8_t*)w.b.data(), w.b.size()));
	return w.b;
}

Doc decode(const std::string& bytes) {
	const uint8_t* p = (const uint8_t*)bytes.data();
	const size_t n = bytes.size();
	Doc d;
	if (n < 4) throw Error("trunchiat", "fișierul are " + std::to_string(n) + " octeți: lipsește magic-ul", (long long)n);
	if (std::memcmp(p, "IDSR", 4) != 0) throw Error("magic", "magic greșit (aștept \"IDSR\")", 0);
	if (n < 8) throw Error("trunchiat", "fișierul se termină în antetul fix", (long long)n);
	Rd h(p, n, 0);
	h.i = 4;
	FileHeader& F = d.file;
	F.major = h.u16(); F.minor = h.u16();
	if (F.major != MAJOR) throw Error("versiune", "versiunea majoră " + std::to_string(F.major) + " nu e citită de acest cititor (v" + std::to_string(MAJOR) + ")", 4);
	if (n < HEADER_SIZE) throw Error("trunchiat", "fișierul se termină în antetul fix (" + std::to_string(n) + " < " + std::to_string(HEADER_SIZE) + " octeți)", (long long)n);
	F.headerSize = h.u32(); F.flags = h.u32(); F.fileSize = h.u64(); F.crc = h.u32();
	F.precision = h.u8(); F.unit = h.u8();
	const uint16_t reserved = h.u16();
	F.width = h.f64(); F.height = h.f64(); F.mmPerUnit = h.f64();
	const bool strict = F.minor <= MINOR;
	if (F.headerSize < HEADER_SIZE) throw Error("antet", "dimensiunea antetului " + std::to_string(F.headerSize) + " < " + std::to_string(HEADER_SIZE), 8);
	if (F.fileSize > n) throw Error("trunchiat", "fișierul are " + std::to_string(n) + " octeți, antetul declară " + std::to_string(F.fileSize), (long long)n);
	if (F.fileSize < n) throw Error("lungime", "octeți după sfârșitul declarat al fișierului (" + std::to_string(n) + " > " + std::to_string(F.fileSize) + ")", (long long)F.fileSize);
	if (F.headerSize > n) throw Error("trunchiat", "antetul declarat depășește fișierul", (long long)n);
	{
		std::string z = bytes;
		putU32(z, 24, 0);
		const uint32_t c = crc32((const uint8_t*)z.data(), z.size());
		if (c != F.crc) {
			char b[64]; std::snprintf(b, sizeof b, "CRC-32 %08x ≠ %08x declarat", c, F.crc);
			throw Error("crc", b, 24);
		}
	}
	if (F.precision > 2) throw Error("antet", "precizia scării necunoscută " + std::to_string(F.precision), 28);
	if (F.unit != 0) throw Error("antet", "unitate necunoscută " + std::to_string(F.unit), 29);
	if (strict && reserved != 0) throw Error("antet", "câmpul rezervat trebuie să fie 0", 30);
	if (F.precision == 0 ? F.mmPerUnit != 0 : !(std::isfinite(F.mmPerUnit) && F.mmPerUnit > 0)) throw Error("antet", "mm_per_unit trebuie să fie 0 (relative_only) sau finit și > 0", 48);
	if (!(std::isfinite(F.width) && F.width >= 0 && std::isfinite(F.height) && F.height >= 0)) throw Error("antet", "dimensiunile paginii trebuie să fie finite și ≥ 0", 32);
	if (strict && (F.flags & ~7u)) throw Error("antet", "flag-uri necunoscute în v1." + std::to_string(F.minor), 12);

	// chunk-urile: TLV până la sfârșitul exact al fișierului
	size_t at = F.headerSize;
	int extra = 0; // (v1.1) cel mai din urmă fel de chunk adăugat, citit până acum
	int next = 0; // următorul chunk cunoscut așteptat (ordinea HEAD, GEOM, MUSC, SYST, PERF, AMBG)
	while (at < n) {
		if (n - at < 8) throw Error("chunk", "antet de chunk trunchiat la sfârșitul fișierului", (long long)at);
		std::string tag((const char*)p + at, 4);
		for (char c : tag) if ((unsigned char)c < 0x20 || (unsigned char)c > 0x7E) throw Error("chunk", "tag de chunk care nu e ASCII tipăribil", (long long)at);
		uint32_t len = 0;
		for (int k = 3; k >= 0; k--) len = (len << 8) | p[at + 4 + (size_t)k];
		if ((uint64_t)len > (uint64_t)(n - at - 8)) throw Error("chunk", "chunk-ul " + tag + " depășește sfârșitul fișierului", (long long)at);
		ChunkInfo ci; ci.tag = tag; ci.offset = at; ci.length = len;
		int known = -1;
		for (int k = 0; k < NTAGS; k++) if (tag == TAGS[k]) known = k;
		ci.known = known >= 0;
		if (known >= 0) {
			if (known < next) throw Error("chunk", "chunk-ul " + tag + " e dublu sau în afara ordinii HEAD, GEOM, MUSC, SYST, PERF, AMBG", (long long)at);
			if (known > next) throw Error("chunk", std::string("lipsește chunk-ul ") + TAGS[next] + " înaintea lui " + tag, (long long)at);
			Rd r(p + at + 8, len, at + 8);
			switch (known) {
				case 0: head(r, d.head); break;
				case 1: geom(r, d.geom); break;
				case 2: musc(r, d.musc); break;
				case 3: syst(r, d.syst); break;
				case 4: perf(r, d.perf); break;
				case 5: ambg(r, d.ambg); break;
			}
			if (strict && r.i != r.n) r.fail("structură", "octeți în plus la sfârșitul chunk-ului " + tag);
			next++;
		} else if (F.minor >= 1) {
			for (int k = 0; k < NEXTRA; k++) if (tag == EXTRA[k]) {
				if (next < NTAGS || k < extra || (k == 0 && d.hasScor) || (k == 3 && d.hasScribe)) throw Error("chunk", "chunk-ul " + tag + " e dublu sau în afara ordinii AMBG, SCOR, PAGE, FILE, SCRB", (long long)at);
				extra = k; ci.known = true;
				Rd r(p + at + 8, len, at + 8);
				if (k == 0) { d.hasScor = true; scor(r, d.scor); }
				else if (k == 1) { d.pages.emplace_back(); page(r, d.pages.back()); }
				else if (k == 2) { d.files.emplace_back(); file(r, d.files.back()); }
				else { d.hasScribe = true; d.scribe = r.val(); }
				if (strict && r.i != r.n) r.fail("structură", "octeți în plus la sfârșitul chunk-ului " + tag);
			}
		}
		d.chunks.push_back(ci);
		at += 8 + (size_t)len;
	}
	if (next < NTAGS) throw Error("chunk", std::string("lipsește chunk-ul ") + TAGS[next], (long long)n);
	if (((F.flags & FLAG_HAS_STAVES) != 0) != !d.head.staves.empty() || ((F.flags & FLAG_L4_OK) != 0) != (d.ambg.ok != 0) || ((F.flags & FLAG_METER_KNOWN) != 0) != (d.head.meter.known != 0))
		throw Error("antet", "flag-urile antetului nu se potrivesc cu conținutul", 12);
	checkRefs(d, F.headerSize);
	if (d.hasScor) checkScore(d, F.headerSize);
	else if (!d.pages.empty() || !d.files.empty() || d.hasScribe) throw Error("chunk", "lipsește chunk-ul SCOR înaintea paginilor", (long long)n);
	return d;
}

} // namespace format
