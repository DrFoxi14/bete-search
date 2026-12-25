// IDSR · port C++17 · STRATUL 4 — scrierea ieșirii ("brain"). Toate duratele sunt fracții exacte în pătrimi, ca șiruri
// "n" sau "n/d"; numărările (citiri, soluții) sunt naturali zecimali, ca șiruri (pot depăși 2^53).
#include <cmath>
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
const char* const UNCOVERED[] = {"pauze", "steaguri și puncte de augmentare sigure (Stratul 3 le dă doar ca ipoteze — steag-ambiguu, punct-ambiguu — decise de ecuație)", "note întregi", "cifre și paranteze de tuplet (G.tuplets e citit, dar nucleul nu-l dă încă)", "tuplete implicite față de un timp compus 3·2^k (ex. 5:6 în 6/8)", "note ornamentale", "cifra de metru"};
// („rezolvat-prin-tuplet-implicit” nu se mai emite de la D-L3 a revizuită, 2026-12-11: rămâne numărat — mereu 0 — ca
// ieșirea și enumerarea formatului .idsr v1.0 să nu se schimbe)
const char* const VERDICTS[] = {"dovedit", "consistent", "rezolvat-prin-ecuație", "rezolvat-prin-tuplet-implicit", "ambiguu", "parțială", "contradicție", "incomplet", "nedeterminat", "necitit", "gol", "căutare-incompletă", "depășire-aritmetică"};
const char* const SOURCES[] = {"trăsătură", "masă", "residual", "disagree"};
const char* const ROLES[] = {"explicat", "neexplicat", "blochează", "scutit"};
const char* const PLACES[] = {"liber", "corp", "cap", "nedecis"};

// (2f) un element neexplicat: sursa, id-ul în lista ei, felul (disagree; altfel "") / clasa (residual, disagree; altfel ""),
// rolul, contactele cu tijele (trăsătură / masă), tijele scutite, obiectele de ritm atinse, (Valul 1) variabila ipotezei
// de ritm care îl numește (null = niciuna) — toate cheile, mereu
void item(io::JW& j, const UItem& u) {
	j.beginObj();
	j.ks("source", SOURCES[u.source]); j.ki("id", u.id); j.ks("kind", u.kind); j.ks("class", u.cls); j.ks("role", ROLES[u.role]);
	j.key("contacts"); j.beginArr();
	for (const auto& c : u.contacts) { j.beginObj(); j.ki("stem", c.first); j.ks("at", PLACES[c.second]); j.endObj(); }
	j.endArr();
	j.key("exempt"); ints(j, u.exempt);
	j.key("heads"); ints(j, u.heads); j.key("stems"); ints(j, u.stems); j.key("beams"); ints(j, u.beams);
	j.key("var"); if (u.var < 0) j.null(); else j.integer(u.var);
	j.endObj();
}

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
		if (!M.candidates.empty()) { j.key("candidates"); writeJV(j, jrats(M.candidates)); }
	}
	if (!M.segments.empty()) { // (D-L2 b) metrul pe segmente contigue ale portativelor
		j.key("segments"); j.beginArr();
		for (const auto& g : M.segments) {
			j.beginObj(); j.ki("staff", g.staff); j.ks("T", g.T.str());
			j.key("anchors"); ints(j, g.anchors); j.key("witnesses"); ints(j, g.witnesses); j.key("measures"); ints(j, g.measures);
			j.endObj();
		}
		j.endArr();
	}
	j.endObj();

	if (!o.rank.empty() && !o.proposals.empty()) {
		j.key("meterRank"); j.beginArr();
		for (const auto& r : o.rank) { j.beginObj(); j.ks("text", std::to_string(r.first.first) + "/" + std::to_string(r.first.second)); j.key("cost"); j.num(std::round(100 * r.second) / 100); j.endObj(); }
		j.endArr();
	}
	if (!o.proposals.empty()) { // (produs) citirile propuse omului: niciuna nu e o afirmație
		j.key("proposals"); j.beginArr();
		for (const auto& p : o.proposals) {
			j.beginObj(); j.ki("measure", p.measure); j.ks("T", p.T.str()); j.kb("assumed", p.assumed);
			j.key("options"); j.beginArr();
			for (const auto& x : p.options) {
				j.beginObj(); j.key("cost"); j.num(std::round(100 * x.cost) / 100);
				j.key("dropped"); ints(j, x.dropped);
				j.key("notes"); j.beginArr();
				for (const auto& n : x.notes) {
					j.beginObj(); idOrNull(j, "event", n.event); idOrNull(j, "stem", n.stem); j.key("heads"); ints(j, n.heads);
					j.kb("rest", n.rest); if (n.unread) j.kb("unread", true);
					j.ks("duration", n.dur.str()); j.ks("on", n.on.str()); j.ks("dir", n.dir == 1 ? "sus" : n.dir == 2 ? "jos" : ""); j.key("u"); j.num(n.u);
					j.endObj();
				}
				j.endArr(); j.endObj();
			}
			j.endArr(); j.endObj();
		}
		j.endArr();
	}
	j.key("measures"); j.beginArr();
	for (const auto& m : o.measures) {
		j.beginObj();
		j.ki("id", m.id); j.ki("staff", m.staff); j.ki("index", m.index);
		j.key("bars"); j.beginArr(); if (m.barL < 0) j.null(); else j.integer(m.barL); if (m.barR < 0) j.null(); else j.integer(m.barR); j.endArr();
		j.ks("bounds", bounds(m));
		j.key("events"); ints(j, m.events);
		j.ks("verdict", m.verdict);
		if (m.verdict == "incomplet") { j.ks("blocked", m.blocked); j.ks("rule", m.rule); }
		if (!m.tupletForbidden.empty()) { j.kb("tupletForbidden", true); j.ks("tupletForbiddenWhy", m.tupletForbidden); }
		j.key("total"); if (m.hasTotal) j.str(m.total.str()); else j.null();
		if (m.totals.size() > 1) { j.key("totals"); writeJV(j, jrats(m.totals)); }
		if (!m.gapKind.empty()) j.ks(m.gapKind.c_str(), m.gap.str());
		if (m.counted) j.ks("readings", m.readings.str());
		if (m.hasSolutions) j.ks("solutions", m.solutions.str());
		if (!m.via.empty()) j.ks("via", m.via);
		if (m.inkContradiction) { j.key("modifiers"); j.beginArr(); j.str("contradicție-în-cerneală"); j.endArr(); }
		if (!m.vars.empty()) { j.key("vars"); ints(j, m.vars); }
		if (!m.guests.empty()) { j.key("guests"); ints(j, m.guests); }
		if (m.column >= 0) j.ki("column", o.columns[(size_t)m.column].id);
		if (m.segment >= 0) j.ki("meterSegment", m.segment); // (D-L2 b) indicele în meter.segments
		for (const auto& kv : m.detail) { j.key(kv.first.c_str()); writeJV(j, kv.second); }
		if (m.verdict == "necitit") { j.key("unread"); ints(j, m.unread); if (m.hasSumReadable) j.ks("sumReadable", m.sumReadable.str()); }
		if (m.verdict == "depășire-aritmetică") j.ks("overflow", m.overflow);
		if (m.verdict == "căutare-incompletă") j.ks("search", m.search);
		if (m.verdict == "gol") { j.key("alternatives"); j.beginArr(); j.str("bară compusă (două trăsături)"); j.str("măsură al cărei conținut nu apare în nucleu (ex. pauză, notă întreagă, note nerecunoscute de straturile de dedesubt)"); j.endArr(); }
		j.key("signals"); j.beginArr(); for (const auto& s : m.signals) writeJV(j, s); j.endArr();
		j.key("unexplained"); j.beginArr(); for (const auto& u : m.unexplained) item(j, u); j.endArr();
		j.endObj();
	}
	j.endArr();

	j.key("events"); j.beginArr();
	for (const auto& e : o.events) {
		j.beginObj();
		j.ki("id", e.id); idOrNull(j, "stem", e.stem); j.key("heads"); ints(j, e.heads);
		// (2f′ H5) felul evenimentului (notă · pauză · nimic · nedecis) și semnalul Stratului 3 care descrie simbolul lui
		j.ks("kind", e.kind); idOrNull(j, "symbol", e.symbol);
		j.ki("staff", e.staff); idOrNull(j, "measure", e.measure);
		j.key("dir"); if (e.dir == 0) j.null(); else j.str(e.dir == 1 ? "sus" : "jos");
		j.ks("fill", e.fill); j.ki("beamCount", e.beamCount);
		// (Valul 1) ipotezele de ritm ale tijei: k steaguri / d puncte (variabila lor spune dacă soluțiile le citesc)
		if (e.flags > 0) j.ki("flags", e.flags);
		if (e.dots > 0) j.ki("dots", e.dots);
		// durata nominală, dacă e una singură; altfel citirile (pentru fiecare atribuire a variabilelor comune ale tijei)
		j.key("duration"); if (e.readable && e.single) j.str(e.dur.str()); else j.null();
		if (e.readable) {
			j.key("readings"); j.beginArr();
			for (size_t b = 0; b < e.byBeta.size(); b++) for (const Reading& r : e.byBeta[b]) {
				j.beginObj();
				j.ks("duration", r.dur.str());
				if (!e.vars.empty()) { j.key("when"); j.beginArr(); for (size_t k = 0; k < e.vars.size(); k++) { j.beginArr(); j.integer(e.vars[k]); j.integer((int)((b >> k) & 1u)); j.endArr(); } j.endArr(); }
				if (r.flag) j.kb("contradicție-în-cerneală", true);
				j.endObj();
			}
			j.endArr();
		}
		if (!e.sources.empty()) { j.key("sources"); j.beginArr(); for (const auto& w : e.sources) j.str(w); j.endArr(); }
		if (!e.vars.empty()) { j.key("vars"); ints(j, e.vars); }
		if (!e.tuplets.empty()) { j.key("tuplets"); ints(j, e.tuplets); j.ks("factor", e.factor.str()); }
		// (M3) apartenența ambiguă: variabila, măsura lui A (citirea dată, = measure) și măsura lui B din aceeași coloană
		if (e.member >= 0) { j.key("membership"); j.beginObj(); j.ki("var", e.member); j.key("measures"); j.beginArr(); j.integer(e.measure); if (e.away < 0) j.null(); else j.integer(e.away); j.endArr(); j.endObj(); }
		// durata REALĂ din soluțiile măsurii (aceeași în toate), sau null
		j.key("value"); if (e.hasValue) j.str(e.value.str()); else j.null();
		if (!e.options.empty()) { j.key("options"); writeJV(j, jrats(e.options)); }
		j.key("why"); j.beginArr(); for (const auto& w : e.why) j.str(w); j.endArr();
		j.endObj();
	}
	j.endArr();

	j.key("variables"); j.beginArr();
	for (const auto& v : o.vars) {
		j.beginObj();
		j.ki("id", v.id); j.ks("kind", v.kind);
		j.key("stems"); ints(j, v.stems); j.key("events"); ints(j, v.events); j.key("measures"); ints(j, v.measures);
		if (!v.staves.empty()) { j.key("staves"); ints(j, v.staves); }
		if (v.signal >= 0) j.ki("signal", v.signal);
		j.key("readings"); j.beginArr(); for (const auto& r : v.labels) j.str(r); j.endArr();
		j.key("options"); ints(j, v.options);
		j.key("value"); if (v.value < 0) j.null(); else j.integer(v.value);
		j.endObj();
	}
	j.endArr();

	// (M3) coloanele contractului Stratului 3, cum le vede Stratul 4: măsurile (id, null = lipsă), proveniența alinierii
	// (copiată), verificarea totalurilor reale
	j.key("columns"); j.beginArr();
	for (const auto& c : o.columns) {
		j.beginObj();
		j.ki("id", c.id); j.ki("system", c.system); j.ki("index", c.index);
		j.ks("alignment", c.ink ? "cerneală" : "aliniere-prin-ordine");
		j.key("proof"); j.beginArr(); j.str(c.proofL ? "cerneală" : "aliniere-prin-ordine"); j.str(c.proofR ? "cerneală" : "aliniere-prin-ordine"); j.endArr();
		j.key("between"); j.beginArr(); if (c.betweenL < 0) j.null(); else j.integer(c.betweenL); if (c.betweenR < 0) j.null(); else j.integer(c.betweenR); j.endArr();
		j.key("staves"); ints(j, c.staves);
		j.key("bars"); j.beginArr(); for (const auto& b : c.bars) { j.beginArr(); j.integer(b.first); j.integer(b.second); j.endArr(); } j.endArr();
		j.key("measures"); j.beginArr(); for (int m : c.measures) { if (m < 0) j.null(); else j.integer(m); } j.endArr();
		j.ks("check", c.check);
		j.key("totals"); j.beginArr(); for (const auto& t : c.totals) { if (t.empty()) j.null(); else writeJV(j, jrats(t)); } j.endArr();
		j.key("excluded"); j.beginArr(); for (const auto& x : c.excluded) { if (x.empty()) j.null(); else j.str(x); } j.endArr();
		j.key("common"); writeJV(j, jrats(c.common));
		j.endObj();
	}
	j.endArr();
	j.key("signals"); j.beginArr(); for (const auto& s : o.signals) writeJV(j, s); j.endArr();
	j.key("unexplained"); j.beginArr(); for (const auto& u : o.unexplained) item(j, u); j.endArr();
	j.key("uncovered"); j.beginArr(); for (const char* u : UNCOVERED) j.str(u); j.endArr();
	j.key("stats"); j.beginObj();
	j.ki("measures", (long long)o.measures.size()); j.ki("events", (long long)o.events.size()); j.ki("variables", (long long)o.vars.size());
	j.key("verdicts"); j.beginObj();
	for (const char* v : VERDICTS) { long long c = 0; for (const auto& m : o.measures) if (m.verdict == v) c++; j.ki(v, c); }
	j.endObj();
	j.endObj();
	j.endObj();
}

} // namespace brain
