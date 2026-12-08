// IDSR · port C++17 · STRATUL 4 — scrierea ieșirii ("brain"). Toate duratele sunt fracții exacte în pătrimi, ca șiruri
// "n" sau "n/d"; numărările (citiri, soluții) sunt naturali zecimali, ca șiruri (pot depăși 2^53).
#include <string>

#include "brain.hpp"

namespace brain {

void writeJV(io::JW& j, const JV& v) {
	switch (v.kind) {
		case JV::Null: j.null(); break;
		case JV::Bool: j.boolean(v.b); break;
		case JV::Num: j.num(v.n); break;
		case JV::Str: j.str(v.s); break;
		case JV::Arr: j.beginArr(); for (const auto& x : v.a) writeJV(j, x); j.endArr(); break;
		case JV::Obj: j.beginObj(); for (const auto& kv : v.o) { j.key(kv.first.c_str()); writeJV(j, kv.second); } j.endObj(); break;
	}
}

namespace {

void ints(io::JW& j, const std::vector<int>& a) { j.beginArr(); for (int x : a) j.integer(x); j.endArr(); }
void idOrNull(io::JW& j, const char* k, int id) { j.key(k); if (id < 0) j.null(); else j.integer(id); }

// clasele de simboluri care schimbă ecuația unei măsuri, dar pe care nucleul Stratului 3 nu le dă încă: verdictele sunt
// relative la faptele observate, iar o lipsă sau un exces se dă exact, fără să fie „explicat” de un simbol neobservat
const char* const UNCOVERED[] = {"pauze", "puncte de augmentare", "steaguri", "note întregi", "cifre și paranteze de tuplet", "note ornamentale", "cifra de metru"};
const char* const VERDICTS[] = {"dovedit", "consistent", "parțială", "contradicție", "nedeterminat", "necitit", "gol", "depășire-aritmetică"};

const char* bounds(const Measure& m) {
	if (m.barL < 0 && m.barR < 0) return "deschisă";
	if (m.barL < 0) return "deschisă-la-început";
	if (m.barR < 0) return "deschisă-la-sfârșit";
	return "închisă";
}

} // namespace

void write(io::JW& j, const Out& o) {
	j.beginObj();
	j.ks("unit", "pătrime");
	const Meter& M = o.meter;
	j.key("meter"); j.beginObj();
	j.ks("source", M.source);
	if (M.source == "cerere") j.ks("text", std::to_string(M.num) + "/" + std::to_string(M.den));
	j.key("T"); if (M.known) j.str(M.T.str()); else j.null();
	if (M.source == "consistență") { j.key("measures"); ints(j, M.witnesses); }
	if (!M.known) {
		j.ks("reason", M.reason.empty() ? "fără-metru-în-cerere" : M.reason);
		j.key("totals"); j.beginArr();
		for (const auto& t : M.totals) { j.beginObj(); j.ks("total", t.first.str()); j.key("measures"); ints(j, t.second); j.endObj(); }
		j.endArr();
	}
	j.endObj();

	j.key("measures"); j.beginArr();
	for (const auto& m : o.measures) {
		j.beginObj();
		j.ki("id", m.id); j.ki("staff", m.staff); j.ki("index", m.index);
		j.key("bars"); j.beginArr(); if (m.barL < 0) j.null(); else j.integer(m.barL); if (m.barR < 0) j.null(); else j.integer(m.barR); j.endArr();
		j.ks("bounds", bounds(m));
		j.key("events"); ints(j, m.events);
		j.ks("verdict", m.verdict);
		j.key("total"); if (m.hasTotal) j.str(m.total.str()); else j.null();
		if (!m.gapKind.empty()) j.ks(m.gapKind.c_str(), m.gap.str());
		if (m.hasTotal) j.ks("readings", m.readings.str());
		if (m.hasSolutions) j.ks("solutions", m.solutions.str());
		if (m.verdict == "necitit") { j.key("unread"); ints(j, m.unread); j.ks("sumReadable", m.sumReadable.str()); }
		if (m.verdict == "depășire-aritmetică") j.ks("overflow", m.overflow);
		if (m.verdict == "gol") { j.key("alternatives"); j.beginArr(); j.str("bară compusă (două trăsături)"); j.str("măsură al cărei conținut nu apare în nucleu (ex. pauză, notă întreagă, note nerecunoscute de straturile de dedesubt)"); j.endArr(); }
		j.key("signals"); j.beginArr(); for (const auto& s : m.signals) writeJV(j, s); j.endArr();
		j.endObj();
	}
	j.endArr();

	j.key("events"); j.beginArr();
	for (const auto& e : o.events) {
		j.beginObj();
		j.ki("id", e.id); idOrNull(j, "stem", e.stem); j.key("heads"); ints(j, e.heads);
		j.ki("staff", e.staff); idOrNull(j, "measure", e.measure);
		j.key("dir"); if (e.dir == 0) j.null(); else j.str(e.dir == 1 ? "sus" : "jos");
		j.ks("fill", e.fill); j.ki("beamCount", e.beamCount);
		j.key("duration"); if (e.readable) j.str(e.dur.str()); else j.null();
		j.key("why"); j.beginArr(); for (const auto& w : e.why) j.str(w); j.endArr();
		j.endObj();
	}
	j.endArr();

	j.key("signals"); j.beginArr(); for (const auto& s : o.signals) writeJV(j, s); j.endArr();
	j.key("uncovered"); j.beginArr(); for (const char* u : UNCOVERED) j.str(u); j.endArr();
	j.key("stats"); j.beginObj();
	j.ki("measures", (long long)o.measures.size()); j.ki("events", (long long)o.events.size());
	j.key("verdicts"); j.beginObj();
	for (const char* v : VERDICTS) { long long c = 0; for (const auto& m : o.measures) if (m.verdict == v) c++; j.ki(v, c); }
	j.endObj();
	j.endObj();
	j.endObj();
}

} // namespace brain
