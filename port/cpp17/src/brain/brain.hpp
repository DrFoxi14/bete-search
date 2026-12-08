// IDSR · port C++17 · STRATUL 4 (matematic / muzical), nativ — Checkpoint A (L4-0 … L4-2).
//
// Intrarea: DOAR contractul nucleului Stratului 3, serializat (JSON-ul "relations" scris de src/relations/; în modul
// `idsr --brain`, același JSON dat din afară). Fără pixeli, fără res.lines, fără inspect.js: stratul nu are cum să
// atingă ceva de dedesubt. Din geometrie citește numai `u` (poziția de-a lungul portativului), și numai pentru ORDINE
// (comparații: care bară e înaintea cărei note); S, grosimi, unghiuri, lungimi — niciodată.
//
// Ce face (Checkpoint A):
//   • măsurile din G: intervalul dintre două bare consecutive incidente portativului (ordonate după u); la începutul /
//     sfârșitul portativului intervalul e deschis (marginea portativului e o graniță de cerneală, nu o bară);
//   • evenimentele: o tijă cu capetele ei (acordul = tijă comună, numărat o dată); durata nominală, exactă (Rat):
//     cap gol = 2 pătrimi, cap plin = 2^−k pătrimi (k = grinzile incidente tijei) — din faptele nucleului, nu din
//     G.heads.duration;
//   • ecuația obișnuită Σ = T pe fiecare măsură, cu verdict explicit; metrul T vine din cerere sau, altfel, din
//     consistența măsurilor închise (D-L2 a); fără vot majoritar, fără scoruri, fără priori.
// Ce NU face încă: variabilele din ambiguitățile Stratului 3 (P2b, D5, contradicție-umplere) și tupletele — Checkpoint
// B. Până atunci, un eveniment cu mai multe citiri posibile e „necitit”, iar măsura lui nu primește verdict pe ecuație.
#pragma once

#include <string>
#include <utility>
#include <vector>

#include "../io/json.hpp"
#include "rat.hpp"

namespace brain {

using JV = io::JV;

// ------------------------------------------------------------------ intrarea: contractul nucleului (ce citește Stratul 4)
struct IBar { int id = 0; std::vector<int> staves; std::vector<std::pair<int, double>> u; std::vector<int> uNull; };
struct IStem {
	int id = 0, staff = 0; double u = 0;
	int dir = 0;                      // 0 = nedecis (null), 1 = sus, 2 = jos
	std::vector<int> heads, beams; int beamCount = 0;
	std::vector<int> altBeamCounts;   // alternatives[].beamCount (ambiguitatea expusă de Stratul 3; „p” e ignorat)
};
struct IHead { int id = 0, staff = 0; double u = 0; bool hollow = false; std::vector<int> stems; bool altFill = false; };
struct ISignal { std::string kind; std::vector<int> stems, heads; };
struct In {
	std::vector<int> staves;
	std::vector<IBar> bars;
	std::vector<IStem> stems;
	std::vector<IHead> heads;
	std::vector<std::vector<int>> beamGroups;
	std::vector<ISignal> signals;
};
// citire STRICTĂ: o cheie lipsă, un tip greșit, un id necunoscut sau o legătură nesimetrică (cap ↔ tijă) = eroare
In fromJSON(const JV& G);

// ------------------------------------------------------------------ metrul
struct Meter {
	bool known = false;
	int64_t num = 0, den = 0;  // cifrele cerute ("n/d"); 0 dacă metrul e dedus
	Rat T;                     // durata măsurii, în pătrimi: 4·n/d
	std::string source;        // "cerere" | "consistență" | "necunoscut"
	std::string reason;        // (necunoscut) de ce nu se poate deduce
	std::vector<int> witnesses;                         // (consistență) măsurile închise care îl dau
	std::vector<std::pair<Rat, std::vector<int>>> totals; // (necunoscut, inconsistent) totalurile distincte și măsurile lor
};
// absent / null → necunoscut (de dedus); "n/d" cu n, d întregi pozitivi → cerere; altfel eroare explicită
Meter parseMeter(const JV* v);

// ------------------------------------------------------------------ ieșirea
struct Event {
	int id = 0, stem = -1;               // stem −1 = cap fără tijă
	std::vector<int> heads;
	int staff = 0; double u = 0; int dir = 0;
	int measure = -1;
	bool readable = false; Rat dur;
	std::string fill;                    // "gol" | "plin" | "mixt" | ""
	int beamCount = 0;
	std::vector<std::string> why;        // de ce nu se poate citi (gol dacă readable)
};
struct Measure {
	int id = 0, staff = 0, index = 0, barL = -1, barR = -1; // bară −1 = marginea portativului (interval deschis)
	std::vector<int> events;                                // în ordinea u, apoi id
	std::string verdict;
	bool hasTotal = false; Rat total;
	std::string gapKind; Rat gap;                           // "lipsă" | "exces" | ""
	std::vector<int> unread; Rat sumReadable;               // (necitit) evenimentele necitite și suma celorlalte
	BigNat readings;                                        // (cu total) citirile complete ale măsurii
	bool hasSolutions = false; BigNat solutions;            // (metru cunoscut) citirile care satisfac ecuația
	std::string overflow;                                   // (depășire-aritmetică) mesajul
	std::vector<JV> signals;
};
struct Out {
	Meter meter;
	std::vector<Measure> measures;
	std::vector<Event> events;
	std::vector<JV> signals; // la nivel de partitură (portativ nedelimitat, cap fără tijă …)
};
Out run(const In& in, const Meter& meter);
void write(io::JW& j, const Out& o);

namespace detail {
// (measures.cpp) evenimentele, măsurile și semnalele lor structurale; (solve.cpp) ecuația, metrul și verdictele
void buildMeasures(const In& in, Out& o);
}

// ------------------------------------------------------------------ valori JSON ordonate (semnalele)
inline JV jnum(double x) { JV v; v.kind = JV::Num; v.n = x; return v; }
inline JV jstr(const std::string& s) { JV v; v.kind = JV::Str; v.s = s; return v; }
inline JV jints(const std::vector<int>& a) { JV v; v.kind = JV::Arr; for (int x : a) v.a.push_back(jnum(x)); return v; }
inline JV jarr(std::vector<JV> a) { JV v; v.kind = JV::Arr; v.a = std::move(a); return v; }
inline JV jobj(std::vector<std::pair<std::string, JV>> kv) { JV v; v.kind = JV::Obj; v.o = std::move(kv); return v; }
void writeJV(io::JW& j, const JV& v);

} // namespace brain
