// IDSR · port C++17 · formatul `.idsr` v1 — JSON-ul de diagnostic (`idsr --decode-idsr`). Aceeași formă, cheie cu cheie,
// ca app/web/idsr-decoder.js → toDiagnostic(): testul test/idsr-format.js le compară pe toate scenele. Convenții:
// fracțiile Rat → șir "n" sau "n/d"; întregii pe 64 de biți → șir zecimal; id-urile „niciunul” (−1) → null; codurile
// mici → cuvintele lor; numerele ne-finite → null (ca JSON.stringify).
#pragma STDC FP_CONTRACT OFF

#include <cmath>

#include "idsr.hpp"

namespace format {

namespace {

void num(io::JW& j, double x) { if (std::isfinite(x)) j.num(x); else j.null(); }
void kn(io::JW& j, const char* k, double x) { j.key(k); num(j, x); }
void kid(io::JW& j, const char* k, int32_t id) { j.key(k); if (id == -1) j.null(); else j.integer(id); }
void krat(io::JW& j, const char* k, const Rat64& r) { j.ks(k, r.str()); }
void kratOr(io::JW& j, const char* k, bool has, const Rat64& r) { j.key(k); if (has) j.str(r.str()); else j.null(); }
void ints(io::JW& j, const I32s& a) { j.beginArr(); for (int32_t x : a) j.integer(x); j.endArr(); }
void kints(io::JW& j, const char* k, const I32s& a) { j.key(k); ints(j, a); }
void kstrs(io::JW& j, const char* k, const std::vector<std::string>& a) { j.key(k); j.beginArr(); for (const auto& s : a) j.str(s); j.endArr(); }
void krats(io::JW& j, const char* k, const std::vector<Rat64>& a) { j.key(k); j.beginArr(); for (const auto& r : a) j.str(r.str()); j.endArr(); }
void val(io::JW& j, const Val& v) {
	switch (v.kind) {
		case Val::Null: j.null(); break;
		case Val::Bool: j.boolean(v.b); break;
		case Val::Num: num(j, v.n); break;
		case Val::Str: j.str(v.s); break;
		case Val::Arr: j.beginArr(); for (const auto& x : v.a) val(j, x); j.endArr(); break;
		case Val::Obj: j.beginObj(); for (const auto& kv : v.o) { j.key(kv.first.c_str()); val(j, kv.second); } j.endObj(); break;
	}
}
void kvals(io::JW& j, const char* k, const std::vector<Val>& a) { j.key(k); j.beginArr(); for (const auto& v : a) val(j, v); j.endArr(); }
void pt(io::JW& j, double x, double y) { j.beginArr(); num(j, x); num(j, y); j.endArr(); }

const char* PRECISION[3] = {"relative_only", "calibrated_paper", "exact_pdf"};
const char* FILL[4] = {"plin", "gol", "mixt", ""};
const char* EVENT_KINDS[4] = {"notă", "pauză", "nimic", "nedecis"};
const char* BOUNDS[4] = {"închisă", "deschisă-la-început", "deschisă-la-sfârșit", "deschisă"};
void blob(io::JW& j, const char* k, const std::string& b) { char h[16]; std::snprintf(h, sizeof h, "%08x", crc32((const uint8_t*)b.data(), b.size())); j.key(k); j.beginObj(); j.ki("size", (long long)b.size()); j.ks("crc", h); j.endObj(); }
void kstrOr(io::JW& j, const char* k, const std::string& s) { j.key(k); if (s.empty()) j.null(); else j.str(s); } // ("" = nimic)
void kdir(io::JW& j, const char* k, uint8_t d) { j.key(k); if (d == 0) j.null(); else j.str(d == 1 ? "sus" : "jos"); }

// (v1.1) partitura
void snotes(io::JW& j, const std::vector<SNote>& a) {
	j.key("notes"); j.beginArr();
	for (const auto& n : a) {
		j.beginObj(); krat(j, "on", n.on); krat(j, "duration", n.dur); j.kb("rest", n.flags & 1); j.kb("unread", n.flags & 2); kdir(j, "dir", n.dir); kid(j, "beam", n.beam);
		j.key("tuplet"); if (!n.p) j.null(); else { j.beginObj(); j.ki("p", n.p); j.ki("q", n.q); kid(j, "group", n.group); j.endObj(); }
		j.key("heads"); j.beginArr();
		for (const auto& h : n.heads) {
			j.beginObj(); kid(j, "head", h.head); kn(j, "pos", h.pos); kstrOr(j, "sign", h.sign);
			j.key("after"); if (h.flags & 1) num(j, h.after); else j.null();
			j.kb("near", h.flags & 2);
			j.key("place"); if (h.flags & 4) pt(j, h.x, h.u); else j.null();
			j.key("tie"); if (h.tie) j.boolean(h.tie == 1); else j.null();
			j.key("pitch"); if (!(h.pitch & 1)) j.null(); else { j.beginObj(); j.ki("step", h.step); j.ki("oct", h.oct); j.ki("alter", h.alter); j.ki("midi", h.midi); j.kb("sure", h.pitch & 2); j.kb("tieIn", h.pitch & 4); j.kb("tieOut", h.pitch & 8); j.endObj(); }
			j.endObj();
		}
		j.endArr(); j.endObj();
	}
	j.endArr();
}
void sfact(io::JW& j, const SFact& f) { kstrOr(j, "clef", f.clef); j.key("fifths"); if (f.hasKey) j.integer(f.fifths); else j.null(); }
void scor(io::JW& j, const Scor& s) {
	static const char* const BAR[] = {"simplă", "dublă", "finală"};
	static const char* const STATUS[] = {"dovedită", "înălțime-nesigură", "deschisă", "verificată"};
	static const char* const BY[] = {"", "aleasă", "corectată", "semn-spus"};
	const auto by = [&](uint8_t b) { j.key("by"); if (b) j.str(BY[b]); else j.null(); };
	j.key("scor"); j.beginObj();
	j.ks("title", s.title); j.ki("cur", s.cur); kstrOr(j, "meter", s.meter); j.ki("per", s.per);
	j.key("parts"); j.beginArr(); for (const auto& f : s.parts) { j.beginObj(); sfact(j, f); j.endObj(); } j.endArr();
	j.key("staffFacts"); j.beginArr(); for (const auto& f : s.staffFacts) { j.beginObj(); j.ki("page", f.page); j.ki("staff", f.staff); sfact(j, f.f); j.endObj(); } j.endArr();
	j.key("rowFacts"); j.beginArr(); for (const auto& f : s.rowFacts) { j.beginObj(); j.ki("page", f.page); j.ki("staff", f.staff); kints(j, "parts", f.parts); j.endObj(); } j.endArr();
	j.key("pages"); j.beginArr(); for (const auto& p : s.pages) { j.beginObj(); kn(j, "originY", p.originY); kints(j, "staves", p.staves); j.endObj(); } j.endArr();
	j.key("systems"); j.beginArr();
	for (const auto& y : s.systems) {
		j.beginObj(); j.ki("page", y.page); kints(j, "staves", y.staves); kints(j, "parts", y.parts); j.kb("seatSure", y.seatSure);
		j.key("columns"); j.beginArr();
		for (const auto& c : y.cols) {
			j.beginObj(); kratOr(j, "T", c.flags & 1, c.T); kstrOr(j, "meter", c.meter); j.kb("repeatStart", c.flags & 2); j.kb("repeatEnd", c.flags & 4); j.ks("bar", BAR[c.bar]);
			j.key("volta"); if (!c.volta) j.null(); else { j.beginObj(); j.ki("number", c.volta); j.kb("start", c.vflags & 1); j.kb("stop", c.vflags & 2); j.kb("closed", c.vflags & 4); j.endObj(); }
			j.key("cells"); j.beginArr(); for (int32_t i : c.cells) if (i == -1) j.null(); else j.integer(i); j.endArr();
			j.endObj();
		}
		j.endArr(); j.endObj();
	}
	j.endArr();
	j.key("measures"); j.beginArr();
	for (const auto& m : s.measures) {
		j.beginObj(); j.ki("page", m.page); j.ki("staff", m.staff); j.ki("index", m.index); kid(j, "measure", m.measure); j.ki("system", m.system); j.ki("column", m.column); j.ki("part", m.part);
		j.ks("status", STATUS[m.status]); by(m.by); j.kb("resolved", m.flags & 2); j.kb("short", m.flags & 4); j.ks("verdict", m.verdict); j.ks("why", m.why);
		kstrOr(j, "clef", m.clef); j.kb("clefSure", m.flags & 8); j.key("fifths"); if (m.flags & 16) j.integer(m.fifths); else j.null(); j.kb("keySure", m.flags & 32); kratOr(j, "T", m.flags & 1, m.T);
		snotes(j, m.notes);
		j.key("options"); j.beginArr(); for (const auto& o : m.options) { j.beginObj(); j.key("cost"); if (o.flags & 1) num(j, o.cost); else j.null(); j.kb("short", o.flags & 2); snotes(j, o.notes); j.endObj(); } j.endArr();
		j.endObj();
	}
	j.endArr();
	j.key("decisions"); j.beginArr();
	for (const auto& d : s.decisions) { j.beginObj(); j.ki("page", d.page); j.ki("staff", d.staff); j.ki("index", d.index); by(d.by); kid(j, "pick", d.pick); j.kb("short", d.isShort); snotes(j, d.notes); j.endObj(); }
	j.endArr();
	j.endObj();
}
void pages(io::JW& j, const Doc& d) {
	static const char* const STATE[] = {"necitită", "citită", "fără-portative"};
	j.key("pages"); j.beginArr();
	for (const auto& p : d.pages) {
		j.beginObj(); j.ks("state", STATE[p.state]); j.ki("turn", p.turn); j.key("no"); if (p.no) j.integer(p.no); else j.null(); kid(j, "file", p.file); kstrOr(j, "carry", p.carry);
		kn(j, "width", p.width); kn(j, "height", p.height); j.ks("imageType", p.imageType); blob(j, "image", p.image); j.key("reading"); val(j, p.reading); j.endObj();
	}
	j.endArr();
	j.key("files"); j.beginArr(); for (const auto& f : d.files) { j.beginObj(); j.ks("name", f.name); j.ks("type", f.type); blob(j, "data", f.data); j.endObj(); } j.endArr();
	if (d.hasScribe) { j.key("scribe"); val(j, d.scribe); }
}

} // namespace

void writeJSON(io::JW& j, const Doc& d) {
	const FileHeader& F = d.file;
	j.beginObj();
	j.kb("ok", true);
	j.key("file"); j.beginObj();
	j.ki("size", (long long)F.fileSize); j.ki("major", F.major); j.ki("minor", F.minor); j.ki("headerSize", F.headerSize);
	j.key("flags"); j.beginObj(); j.ki("value", F.flags); j.kb("hasStaves", F.flags & FLAG_HAS_STAVES); j.kb("l4ok", F.flags & FLAG_L4_OK); j.kb("meterKnown", F.flags & FLAG_METER_KNOWN); j.endObj();
	{ char b[16]; std::snprintf(b, sizeof b, "%08x", F.crc); j.ks("crc", b); }
	j.ks("precision", PRECISION[F.precision]); j.ks("unit", "pixel-sursă");
	kn(j, "width", F.width); kn(j, "height", F.height); kn(j, "mmPerUnit", F.mmPerUnit);
	j.endObj();
	j.key("chunks"); j.beginArr();
	for (const auto& c : d.chunks) { j.beginObj(); j.ks("tag", c.tag); j.ki("offset", (long long)c.offset); j.ki("length", c.length); j.kb("known", c.known); j.endObj(); }
	j.endArr();

	// HEAD
	const Head& h = d.head;
	j.key("head"); j.beginObj();
	j.ks("engine", h.engine); j.ks("src", h.src); j.ks("sourceName", h.sourceName); j.ks("requestedMeter", h.requestedMeter);
	j.ki("sourceWidth", h.sourceWidth); j.ki("sourceHeight", h.sourceHeight);
	j.key("frame");
	if (!h.hasFrame) j.null();
	else { j.beginObj(); kn(j, "theta", h.theta); kn(j, "thetaStaff", h.thetaStaff); j.key("d0"); pt(j, h.d0x, h.d0y); j.key("n0"); pt(j, h.n0x, h.n0y); kn(j, "S", h.S); j.ki("sign", h.sign); j.endObj(); }
	j.key("staves"); j.beginArr();
	for (const auto& s : h.staves) { j.beginObj(); j.ki("id", s.id); j.ki("system", s.system); kn(j, "S", s.S); kn(j, "thickness", s.thickness); kn(j, "U0", s.U0); kn(j, "U1", s.U1); j.key("origin"); pt(j, s.ox, s.oy); j.endObj(); }
	j.endArr();
	j.key("systems"); j.beginArr(); for (const auto& s : h.systems) { j.beginObj(); j.ki("id", s.id); kints(j, "staves", s.staves); j.endObj(); } j.endArr();
	const Meter& M = h.meter;
	j.key("meter"); j.beginObj();
	j.kb("known", M.known); j.ks("source", M.source); j.ki("num", M.num); j.ki("den", M.den); kratOr(j, "T", M.known, M.T); j.ks("reason", M.reason);
	kints(j, "witnesses", M.witnesses);
	j.key("totals"); j.beginArr(); for (const auto& t : M.totals) { j.beginObj(); krat(j, "total", t.total); kints(j, "measures", t.measures); j.endObj(); } j.endArr();
	krats(j, "candidates", M.candidates);
	j.endObj();
	j.endObj();

	// GEOM
	const Geom& g = d.geom;
	j.key("geom"); j.beginObj();
	j.key("staffLines"); j.beginArr();
	for (const auto& sl : g.staffLines) {
		j.beginObj(); j.ki("staff", sl.staff);
		j.key("rows"); j.beginArr();
		for (const auto& r : sl.rows) {
			j.beginObj(); kn(j, "a", r.a); kn(j, "b", r.b);
			j.key("pieces"); j.beginArr();
			for (const auto& p : r.pieces) {
				j.beginObj(); kid(j, "lineId", p.lineId); j.ks("kind", p.kind ? "curve" : "straight"); kn(j, "thickness", p.thickness);
				j.key("points"); j.beginArr(); for (const auto& q : p.pts) pt(j, q[0], q[1]); j.endArr();
				j.endObj();
			}
			j.endArr(); j.endObj();
		}
		j.endArr(); j.endObj();
	}
	j.endArr();
	j.key("bars"); j.beginArr();
	for (const auto& b : g.bars) {
		j.beginObj(); j.ki("id", b.id); kid(j, "lineId", b.lineId);
		kn(j, "x1", b.x1); kn(j, "y1", b.y1); kn(j, "x2", b.x2); kn(j, "y2", b.y2); kn(j, "thickness", b.thickness);
		kints(j, "staves", b.staves);
		j.key("u"); j.beginArr(); for (const auto& kv : b.u) { j.beginArr(); j.integer(kv.first); num(j, kv.second); j.endArr(); } j.endArr();
		j.endObj();
	}
	j.endArr();
	j.key("heads"); j.beginArr();
	for (const auto& x : g.heads) {
		j.beginObj(); j.ki("id", x.id); j.ki("staff", x.staff);
		kn(j, "x", x.x); kn(j, "y", x.y); kn(j, "rx", x.rx); kn(j, "ry", x.ry); kn(j, "angle", x.angle); kn(j, "u", x.u); kn(j, "v", x.v);
		j.ks("fill", FILL[x.fill]); j.kb("split", x.flags & 1); j.kb("fillAmbiguous", x.flags & 2);
		j.endObj();
	}
	j.endArr();
	j.key("stems"); j.beginArr();
	for (const auto& s : g.stems) {
		j.beginObj(); j.ki("id", s.id); j.ki("staff", s.staff); kid(j, "lineId", s.lineId);
		kn(j, "x1", s.x1); kn(j, "y1", s.y1); kn(j, "x2", s.x2); kn(j, "y2", s.y2); kn(j, "thickness", s.thickness); kn(j, "u", s.u); kn(j, "vTop", s.vTop); kn(j, "vBottom", s.vBottom);
		kid(j, "headEnd", s.headEnd); kdir(j, "dir", s.dir);
		j.endObj();
	}
	j.endArr();
	j.key("beams"); j.beginArr();
	for (const auto& b : g.beams) {
		j.beginObj(); j.ki("id", b.id); kid(j, "lineId", b.lineId);
		kn(j, "x1", b.x1); kn(j, "y1", b.y1); kn(j, "x2", b.x2); kn(j, "y2", b.y2); kn(j, "thickness", b.thickness); kn(j, "angle", b.angle);
		kints(j, "stems", b.stems);
		j.endObj();
	}
	j.endArr();
	j.endObj();

	// MUSC
	const Musc& m = d.musc;
	j.key("musc"); j.beginObj();
	j.key("notes"); j.beginArr();
	for (const auto& n : m.notes) {
		j.beginObj(); j.ki("head", n.head); j.ki("staff", n.staff); kints(j, "events", n.events); kints(j, "stems", n.stems);
		kn(j, "pos", n.pos); j.key("step"); if (n.stepValid) j.integer(n.step); else j.null();
		krat(j, "alter", n.alter); j.ks("alterSource", n.alterSource ? "observată" : "neobservată");
		j.ks("fill", FILL[n.fill]); j.kb("split", n.flags & 1); j.kb("fillAmbiguous", n.flags & 2);
		j.endObj();
	}
	j.endArr();
	j.key("events"); j.beginArr();
	for (const auto& e : m.events) {
		j.beginObj(); j.ki("id", e.id); kid(j, "stem", e.stem); j.ki("staff", e.staff); kid(j, "measure", e.measure); kn(j, "u", e.u);
		kdir(j, "dir", e.dir); j.ks("fill", FILL[e.fill]); j.kb("readable", e.flags & 1);
		j.ks("kind", EVENT_KINDS[e.kind]); kid(j, "symbol", e.symbol); j.ki("beamCount", e.beamCount); j.ki("flags", e.hypFlags); j.ki("dots", e.hypDots);
		kratOr(j, "duration", e.flags & 2, e.duration); kratOr(j, "value", e.flags & 4, e.value); krat(j, "factor", e.factor);
		kints(j, "heads", e.heads); kints(j, "tuplets", e.tuplets); kints(j, "vars", e.vars); krats(j, "options", e.options);
		j.key("readings"); j.beginArr();
		for (const auto& r : e.readings) {
			j.beginObj(); krat(j, "duration", r.dur); j.kb("ink", r.ink);
			j.key("when"); j.beginArr(); for (const auto& kv : r.when) { j.beginArr(); j.integer(kv.first); j.integer(kv.second); j.endArr(); } j.endArr();
			j.endObj();
		}
		j.endArr();
		kstrs(j, "sources", e.sources); kstrs(j, "why", e.why);
		j.endObj();
	}
	j.endArr();
	j.key("measures"); j.beginArr();
	for (const auto& x : m.measures) {
		j.beginObj(); j.ki("id", x.id); j.ki("staff", x.staff); j.ki("index", x.index);
		j.key("bars"); j.beginArr(); if (x.barL == -1) j.null(); else j.integer(x.barL); if (x.barR == -1) j.null(); else j.integer(x.barR); j.endArr();
		j.ks("bounds", BOUNDS[x.bounds]); kints(j, "events", x.events);
		j.endObj();
	}
	j.endArr();
	j.key("headStem"); j.beginArr();
	for (const auto& l : m.headStem) { j.beginObj(); j.ki("stem", l.stem); j.ki("head", l.head); j.ks("side", l.side ? "dreapta" : "stânga"); kdir(j, "end", l.end); j.endObj(); }
	j.endArr();
	j.key("beamStem"); j.beginArr(); for (const auto& l : m.beamStem) { j.beginObj(); j.ki("beam", l.beam); j.ki("stem", l.stem); j.endObj(); } j.endArr();
	j.key("beamGroups"); j.beginArr(); for (const auto& grp : m.beamGroups) ints(j, grp); j.endArr();
	j.key("tuplets"); j.beginArr();
	for (const auto& t : m.tuplets) {
		j.beginObj(); j.ki("id", t.id); kid(j, "measure", t.measure); j.ks("kind", t.kind ? "implicit" : "explicit");
		j.ks("p", std::to_string(t.p)); j.ks("q", std::to_string(t.q)); krat(j, "nominal", t.nominal); krat(j, "actual", t.actual);
		kints(j, "stems", t.stems); kints(j, "events", t.events);
		j.endObj();
	}
	j.endArr();
	j.endObj();

	// SYST
	const Syst& y = d.syst;
	static const char* const PROOF[2] = {"cerneală", "aliniere-prin-ordine"};
	static const char* const CHECK[5] = {"egale", "diferite", "nedecis", "neverificat", "fără-pereche"};
	const auto sgroups = [&](const char* k, const std::vector<SGroup>& a) {
		j.key(k); j.beginArr();
		for (const auto& g : a) { j.beginObj(); j.ki("id", g.id); j.ki("system", g.system); kints(j, "staves", g.staves); kints(j, "bars", g.bars); j.endObj(); }
		j.endArr();
	};
	j.key("syst"); j.beginObj();
	sgroups("groups", y.groups);
	sgroups("compound", y.compound);
	j.key("columns"); j.beginArr();
	for (const auto& c : y.columns) {
		j.beginObj(); j.ki("id", c.id); j.ki("system", c.system); j.ki("index", c.index);
		j.ks("alignment", PROOF[c.alignment]);
		j.key("proof"); j.beginArr(); j.str(PROOF[c.proofL]); j.str(PROOF[c.proofR]); j.endArr();
		j.key("between"); j.beginArr(); if (c.betweenL == -1) j.null(); else j.integer(c.betweenL); if (c.betweenR == -1) j.null(); else j.integer(c.betweenR); j.endArr();
		j.ks("check", CHECK[c.check]); krats(j, "common", c.common);
		j.key("measures"); j.beginArr();
		for (const auto& m : c.measures) {
			j.beginObj(); j.ki("staff", m.staff);
			j.key("bars"); j.beginArr(); j.integer(m.barL); j.integer(m.barR); j.endArr();
			kid(j, "measure", m.measure); krats(j, "totals", m.totals); j.ks("excluded", m.excluded);
			j.endObj();
		}
		j.endArr();
		j.endObj();
	}
	j.endArr();
	j.key("staffAmbiguous"); j.beginArr();
	for (const auto& a : y.staffAmbiguous) {
		j.beginObj(); j.ki("signal", a.signal); j.ki("system", a.system);
		j.key("staves"); j.beginArr(); j.integer(a.staffA); j.integer(a.staffB); j.endArr();
		kid(j, "var", a.var); kints(j, "heads", a.heads); kints(j, "stems", a.stems);
		j.key("events"); j.beginArr();
		for (const auto& e : a.events) { j.beginObj(); j.ki("event", e.event); j.key("measures"); j.beginArr(); if (e.measureA == -1) j.null(); else j.integer(e.measureA); if (e.measureB == -1) j.null(); else j.integer(e.measureB); j.endArr(); j.endObj(); }
		j.endArr();
		j.endObj();
	}
	j.endArr();
	j.key("barOrBracket"); j.beginArr();
	for (const auto& b : y.barOrBracket) {
		j.beginObj(); j.ki("signal", b.signal); j.ki("system", b.system); j.ki("bar", b.bar); j.ki("compound", b.compound);
		j.ks("edge", b.edge ? "sfârșit" : "început"); kints(j, "staves", b.staves);
		j.endObj();
	}
	j.endArr();
	j.endObj();

	// PERF
	const Perf& p = d.perf;
	j.key("perf"); j.beginObj();
	j.key("clefs"); j.beginArr();
	for (const auto& c : p.clefs) { j.beginObj(); j.ki("staff", c.staff); j.ks("clef", c.clef); j.ks("status", "provizorie"); j.endObj(); }
	j.endArr();
	j.ks("basis", p.basis);
	j.key("tempos"); j.beginArr(); for (const auto& t : p.tempos) { j.beginObj(); krat(j, "at", t.at); kn(j, "bpm", t.bpm); j.endObj(); } j.endArr();
	j.key("spans"); j.beginArr();
	for (const auto& s : p.spans) { j.beginObj(); j.ki("measure", s.measure); j.ki("staff", s.staff); krat(j, "start", s.start); krat(j, "length", s.length); j.kb("played", s.played); j.ks("reason", s.reason); j.endObj(); }
	j.endArr();
	j.key("notes"); j.beginArr();
	for (const auto& n : p.notes) {
		j.beginObj(); krat(j, "onset", n.onset); krat(j, "duration", n.dur); kn(j, "onsetSec", n.onsetSec); kn(j, "durationSec", n.durSec);
		j.ki("midi", n.midi); kn(j, "cents", n.cents); j.ki("velocity", n.velocity); j.ki("channel", n.channel);
		j.ki("staff", n.staff); j.ki("event", n.event); j.ki("head", n.head); j.ki("measure", n.measure);
		j.endObj();
	}
	j.endArr();
	krat(j, "total", p.total); kn(j, "totalSec", p.totalSec);
	j.endObj();

	// AMBG
	const Ambg& a = d.ambg;
	static const char* const SOURCES[] = {"trăsătură", "masă", "residual", "disagree"};
	static const char* const ROLES[] = {"explicat", "neexplicat", "blochează", "scutit"};
	static const char* const PLACES[] = {"liber", "corp", "cap", "nedecis"};
	const auto uelems = [&](const char* k, const std::vector<UElem>& L) {
		j.key(k); j.beginArr();
		for (const auto& u : L) {
			j.beginObj(); j.ks("source", SOURCES[u.source]); j.ki("id", u.id); j.ks("kind", u.kind); j.ks("class", u.cls); j.ks("role", ROLES[u.role]);
			j.key("contacts"); j.beginArr(); for (const auto& c : u.contacts) { j.beginObj(); j.ki("stem", c.stem); j.ks("at", PLACES[c.at]); j.endObj(); } j.endArr();
			kints(j, "exempt", u.exempt); kints(j, "heads", u.heads); kints(j, "stems", u.stems); kints(j, "beams", u.beams); kid(j, "var", u.var);
			j.endObj();
		}
		j.endArr();
	};
	j.key("ambg"); j.beginObj();
	j.kb("ok", a.ok); j.ks("error", a.error);
	j.key("measures"); j.beginArr();
	for (const auto& x : a.measures) {
		j.beginObj(); j.ki("measure", x.measure); j.ks("verdict", x.verdict);
		kratOr(j, "total", x.flags & 1, x.total); krats(j, "totals", x.totals);
		j.ks("gapKind", x.gapKind); kratOr(j, "gap", !x.gapKind.empty(), x.gap); j.kb("inkContradiction", x.flags & 2);
		j.ks("readings", x.readings); j.ks("solutions", x.solutions); j.ks("via", x.via);
		kints(j, "vars", x.vars); kints(j, "unread", x.unread); kratOr(j, "sumReadable", x.flags & 4, x.sumReadable);
		j.ks("overflow", x.overflow); j.ks("search", x.search);
		j.key("detail"); val(j, x.detail);
		kvals(j, "signals", x.signals);
		j.ks("blocked", x.blocked); j.ks("rule", x.rule); j.kb("tupletForbidden", x.flags & 56);
		j.ks("tupletForbiddenWhy", x.flags & 8 ? "cerneală-neexplicată" : x.flags & 16 ? "citiri-multiple" : x.flags & 32 ? "fără-dovadă-vizuală" : "");
		uelems("unexplained", x.unexplained);
		j.endObj();
	}
	j.endArr();
	j.key("variables"); j.beginArr();
	for (const auto& v : a.vars) {
		j.beginObj(); j.ki("id", v.id); j.ks("kind", v.kind); kints(j, "stems", v.stems); kints(j, "events", v.events); kints(j, "measures", v.measures);
		kstrs(j, "readings", v.readings); kints(j, "options", v.options); kid(j, "value", v.value);
		j.endObj();
	}
	j.endArr();
	kvals(j, "layer3Signals", a.layer3Signals);
	j.key("alternatives"); j.beginArr();
	for (const auto& x : a.alternatives) {
		j.beginObj(); j.ki("signal", x.signal); j.ks("kind", x.kind); kints(j, "stems", x.stems); kints(j, "heads", x.heads); kstrs(j, "readings", x.readings);
		j.key("altPos"); j.beginArr(); for (double q : x.altPos) num(j, q); j.endArr();
		j.endObj();
	}
	j.endArr();
	kvals(j, "staffSignals", a.staffSignals); kvals(j, "scoreSignals", a.scoreSignals); kstrs(j, "uncovered", a.uncovered);
	uelems("unexplained", a.unexplained);
	j.endObj();
	if (d.hasScor) { scor(j, d.scor); pages(j, d); }
	j.endObj();
}

} // namespace format
