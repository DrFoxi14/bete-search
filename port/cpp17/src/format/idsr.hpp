// IDSR · port C++17 · FORMATUL NATIV `.idsr` v1 — modelul documentului, codec-ul binar și scrierea JSON de diagnostic.
//
// Specificația exactă pe octeți: docs/idsr-format-v1.md (rădăcina depozitului). Pe scurt:
//   • antet fix (56 de octeți în v1): magic "IDSR", versiunea major.minor, dimensiunea antetului, flag-uri, lungimea
//     totală a fișierului, CRC-32 al întregului fișier (cu câmpul CRC citit ca zero), precizia scării, dimensiunile
//     paginii și factorul fizic mm_per_unit;
//   • apoi chunk-uri TLV: tag de 4 octeți ASCII + lungime uint32 little-endian + payload. Un cititor sare peste orice
//     chunk necunoscut; cele cunoscute (HEAD, GEOM, MUSC, SYST, PERF, AMBG) apar exact o dată, în această ordine;
//   • v1.1 (partitura): după ele, SCOR (partitura cu stările și deciziile omului), câte un PAGE pe pagină (imaginea și
//     citirea ei) și câte un FILE pe fișierul de pornire. Un cititor v1.0 le sare.
//
// Stratul formatului NU interpretează nimic: copiază fidel ieșirea Straturilor 1–4 (geometria 1:1 în unitățile paginii,
// fracțiile exacte Rat, verdictele, variabilele și alternativele, structura sistemelor) și derivă determinist doar stratul de
// redare PERF (provizoriu: cheia Sol implicită pe portativ, marcată „provizorie”, 120 BPM, sincronizare pe coloane, fără
// nicio alegere între citiri). Nu modifică și nu re-rulează
// logica din src/lines/, src/relations/ sau src/brain/: le citește doar ieșirea.
#pragma once
#pragma STDC FP_CONTRACT OFF

#include <array>
#include <cstdint>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

#include "../brain/brain.hpp"
#include "../io/json.hpp"
#include "../lines/lines.hpp"
#include "../relations/relations.hpp"

namespace format {

constexpr uint16_t MAJOR = 1;
constexpr uint16_t MINOR = 1;         // cel mai nou minor citit strict; un fișier scrie minorul de care are nevoie (Doc.file.minor)
constexpr uint32_t HEADER_SIZE = 56;  // antetul fix scris de v1.0
constexpr int VAL_MAX_DEPTH = 64;     // adâncimea maximă a unui arbore de valori (VAL)

// eroare de decodare / codare: cod scurt (stabil, comparat de teste între C++ și JS), mesaj, deplasament în fișier
struct Error : std::runtime_error {
	std::string code;
	long long offset;
	Error(const std::string& c, const std::string& m, long long off) : std::runtime_error(m), code(c), offset(off) {}
};

// fracție exactă canonică (numitor ≥ 1, ireductibilă, numărător ≠ −2^63); 0 = 0/1
struct Rat64 {
	int64_t n = 0, d = 1;
	std::string str() const { return std::to_string(n) + (d == 1 ? "" : "/" + std::to_string(d)); }
	bool operator==(const Rat64& o) const { return n == o.n && d == o.d; }
};

using Val = io::JV; // arbore de valori (codarea VAL): null / bool / f64 / șir / tablou / obiect cu chei ordonate
using I32s = std::vector<int32_t>;

// ------------------------------------------------------------------ antetul fix
struct FileHeader {
	uint16_t major = MAJOR, minor = 0;
	uint32_t headerSize = HEADER_SIZE;
	uint32_t flags = 0;          // bit 0 HAS_STAVES · bit 1 L4_OK · bit 2 METER_KNOWN (restul: 0 în v1.0)
	uint64_t fileSize = 0;
	uint32_t crc = 0;
	uint8_t precision = 0;       // 0 relative_only · 1 calibrated_paper · 2 exact_pdf
	uint8_t unit = 0;            // 0 = pixelul imaginii sursă (singura unitate v1)
	double width = 0, height = 0, mmPerUnit = 0;
};
constexpr uint32_t FLAG_HAS_STAVES = 1u, FLAG_L4_OK = 2u, FLAG_METER_KNOWN = 4u;

// ------------------------------------------------------------------ HEAD
struct Staff { int32_t id = 0, system = 0; double S = 0, thickness = 0, U0 = 0, U1 = 0, ox = 0, oy = 0; };
struct System { int32_t id = 0; I32s staves; };
struct MeterTotal { Rat64 total; I32s measures; };
struct Meter {
	uint8_t known = 0;
	std::string source;          // "cerere" | "consistență" | "necunoscut"
	int32_t num = 0, den = 0;    // cifrele cerute (0 dacă metrul e dedus sau necunoscut)
	Rat64 T;                     // durata măsurii în pătrimi (0 dacă necunoscut)
	std::string reason;          // (necunoscut) motivul
	I32s witnesses;              // (consistență) măsurile care îl dau
	std::vector<MeterTotal> totals;
	std::vector<Rat64> candidates;
};
struct Head {
	std::string engine, src, sourceName, requestedMeter;
	uint32_t sourceWidth = 0, sourceHeight = 0;
	uint8_t hasFrame = 0;
	double theta = 0, thetaStaff = 0, d0x = 0, d0y = 0, n0x = 0, n0y = 0, S = 0;
	int8_t sign = 1;
	std::vector<Staff> staves;
	std::vector<System> systems;
	Meter meter;
};

// ------------------------------------------------------------------ GEOM
struct Piece { int32_t lineId = -1; uint8_t kind = 0; double thickness = 0; std::vector<std::array<double, 2>> pts; }; // kind 0 straight · 1 curve
struct Row { double a = 0, b = 0; std::vector<Piece> pieces; };
struct StaffLines { int32_t staff = 0; std::vector<Row> rows; };
struct Bar { int32_t id = 0, lineId = -1; double x1 = 0, y1 = 0, x2 = 0, y2 = 0, thickness = 0; I32s staves; std::vector<std::pair<int32_t, double>> u; };
struct HeadG { int32_t id = 0, staff = 0; double x = 0, y = 0, rx = 0, ry = 0, angle = 0, u = 0, v = 0; uint8_t fill = 0, flags = 0; }; // fill 0 plin · 1 gol; flags bit 0 split · bit 1 umplere-ambiguă
struct StemG { int32_t id = 0, staff = 0, lineId = -1; double x1 = 0, y1 = 0, x2 = 0, y2 = 0, thickness = 0, u = 0, vTop = 0, vBottom = 0; int8_t headEnd = -1; uint8_t dir = 0; };
struct BeamG { int32_t id = 0, lineId = -1; double x1 = 0, y1 = 0, x2 = 0, y2 = 0, thickness = 0, angle = 0; I32s stems; };
struct Geom {
	std::vector<StaffLines> staffLines;
	std::vector<Bar> bars;
	std::vector<HeadG> heads;
	std::vector<StemG> stems;
	std::vector<BeamG> beams;
};

// ------------------------------------------------------------------ MUSC
struct Note {
	int32_t head = 0, staff = 0;
	I32s events, stems;
	double pos = 0;
	int32_t step = 0; uint8_t stepValid = 0; // pasul diatonic față de linia din mijloc (= −2·pos, în sus), dacă pos e jumătate de întreg
	Rat64 alter; uint8_t alterSource = 0;    // alterația, în semitonuri (fracție: microtonii); 0 = neobservată (nucleul nu dă alterații)
	uint8_t fill = 0, flags = 0;
};
struct Reading { Rat64 dur; uint8_t ink = 0; std::vector<std::pair<int32_t, uint8_t>> when; };
struct Event {
	int32_t id = 0, stem = -1, staff = 0, measure = -1;
	double u = 0;
	uint8_t dir = 0, fill = 0, flags = 0;   // fill 0 plin · 1 gol · 2 mixt · 3 nedat; flags bit 0 readable · 1 hasDuration · 2 hasValue
	// (2f′ H5) felul: 0 notă · 1 pauză · 2 nimic (simbolul alternativ nu e un eveniment) · 3 nedecis (citire-concurentă
	// nehotărâtă); symbol = semnalul Stratului 3 care descrie simbolul (indice în AMBG.layer3Signals; −1 la o notă)
	uint8_t kind = 0;
	int32_t symbol = -1;
	int32_t beamCount = 0;
	// (Valul 1) ipotezele de ritm ale Stratului 3 pe tija evenimentului: k steaguri (steag-ambiguu) / d puncte de augmentare
	// (punct-ambiguu), 0 = nicio ipoteză; le decide variabila Stratului 4 de același fel din vars (citirile poartă bitul ei)
	uint8_t hypFlags = 0, hypDots = 0;
	Rat64 duration, value, factor;
	I32s heads, tuplets, vars;
	std::vector<Rat64> options;
	std::vector<Reading> readings;
	std::vector<std::string> sources, why;
};
struct Measure { int32_t id = 0, staff = 0, index = 0, barL = -1, barR = -1; uint8_t bounds = 0; I32s events; }; // bounds 0 închisă · 1 deschisă-la-început · 2 deschisă-la-sfârșit · 3 deschisă
struct HeadStem { int32_t stem = 0, head = 0; uint8_t side = 0, end = 0; }; // side 0 stânga · 1 dreapta; end 0 null · 1 sus · 2 jos
struct BeamStem { int32_t beam = 0, stem = 0; };
struct Tuplet { int32_t id = 0, measure = -1; uint8_t kind = 0; int64_t p = 0, q = 0; Rat64 nominal, actual; I32s stems, events; }; // kind 0 explicit · 1 implicit
struct Musc {
	std::vector<Note> notes;
	std::vector<Event> events;
	std::vector<Measure> measures;
	std::vector<HeadStem> headStem;
	std::vector<BeamStem> beamStem;
	std::vector<I32s> beamGroups;
	std::vector<Tuplet> tuplets;
};

// ------------------------------------------------------------------ SYST (M3, D-M5)
// structura sistemelor cu mai multe portative, copiată din contractul Stratului 3 (G.groups, G.compound, G.columns, semnalele
// portativ-ambiguu și bară-sau-paranteză) și din verificarea coloanelor a Stratului 4 (brain.columns). Nimic derivat aici.
struct SGroup { int32_t id = 0, system = 0; I32s staves, bars; };       // grupa de bare / granița compusă
// măsura unei coloane pe un portativ: barele contractului, măsura Stratului 4 (−1 = lipsește), totalurile reale posibile
// comparate și motivul excluderii ("" = comparată)
struct SColMeasure { int32_t staff = 0, barL = -1, barR = -1, measure = -1; std::vector<Rat64> totals; std::string excluded; };
// alignment, proofL, proofR: 0 cerneală · 1 aliniere-prin-ordine; check: 0 egale · 1 diferite · 2 nedecis · 3 neverificat
// (Stratul 4 n-a rulat) · 4 fără-pereche (coloana are un singur portativ: nimic de comparat); between: ancorele segmentului
// (−1 = segment deschis)
struct SColumn {
	int32_t id = 0, system = 0, index = 0, betweenL = -1, betweenR = -1;
	uint8_t alignment = 0, proofL = 0, proofR = 0, check = 3;
	std::vector<Rat64> common;
	std::vector<SColMeasure> measures;
};
// apartenența ambiguă a unui cap din golul dintre portative (portativ-ambiguu): semnalul (indice în AMBG.layer3Signals),
// portativele A (citirea dată) și B, variabila Stratului 4 (−1 = niciuna: evenimentul nu e citibil / fără măsură) și, pe
// eveniment, măsura lui A și măsura lui B din aceeași coloană (−1)
struct SMember { int32_t event = 0, measureA = -1, measureB = -1; };
struct SStaffAmb { int32_t signal = 0, system = 0, staffA = 0, staffB = 0, var = -1; I32s heads, stems; std::vector<SMember> events; };
// bară-sau-paranteză: transversala exterioară a unei granițe compuse de la marginea portativelor (edge 0 început · 1 sfârșit)
struct SBarBracket { int32_t signal = 0, system = 0, bar = 0, compound = 0; uint8_t edge = 0; I32s staves; };
struct Syst {
	std::vector<SGroup> groups, compound;
	std::vector<SColumn> columns;
	std::vector<SStaffAmb> staffAmbiguous;
	std::vector<SBarBracket> barOrBracket;
};

// ------------------------------------------------------------------ PERF
// cheia fiecărui portativ (anti-OMR): status 0 = provizorie (nicio cheie nu e citită din cerneală și niciuna nu se deduce
// din poziția portativului în sistem); singura valoare a v1.0
struct Clef { int32_t staff = 0; std::string clef; uint8_t status = 0; };
struct Tempo { Rat64 at; double bpm = 0; };
struct Span { int32_t measure = 0, staff = 0; Rat64 start, length; uint8_t played = 0; std::string reason; };
struct PNote { Rat64 onset, dur; double onsetSec = 0, durSec = 0; int32_t midi = 0; double cents = 0; uint8_t velocity = 0, channel = 0; int32_t staff = 0, event = 0, head = 0, measure = 0; };
struct Perf {
	std::vector<Clef> clefs;  // una pe portativ, în ordinea HEAD.staves
	std::string basis;
	std::vector<Tempo> tempos;
	std::vector<Span> spans;
	std::vector<PNote> notes;
	Rat64 total; double totalSec = 0;
};

// ------------------------------------------------------------------ AMBG
// (2f) un element neexplicat al straturilor de dedesubt, cum îl vede Stratul 4: sursa (0 trăsătură · 1 masă ·
// 2 residual · 3 disagree), id-ul în lista sursei, felul (disagree) / clasa, rolul (0 explicat · 1 neexplicat ·
// 2 blochează · 3 scutit), contactele cu tijele (loc: 0 liber · 1 corp · 2 cap · 3 nedecis), tijele scutite, obiectele
// purtătoare de ritm atinse
struct UContact { int32_t stem = 0; uint8_t at = 0; };
// var: (Valul 1) variabila steag-ambiguu / punct-ambiguu a cărei ipoteză cuprinde cerneala; −1 = niciuna
struct UElem { uint8_t source = 0, role = 0; int32_t id = 0, var = -1; std::string kind, cls; std::vector<UContact> contacts; I32s exempt, heads, stems, beams; };
struct MVerdict {
	int32_t measure = 0;
	std::string verdict;
	uint8_t flags = 0;                      // bit 0 hasTotal · bit 1 contradicție-în-cerneală · bit 2 hasSumReadable · bit 3 tuplet-implicit-interzis (2f: cerneală neexplicată) · bit 4 tuplet-implicit-interzis (2f′ H6: citiri multiple)
	Rat64 total, gap, sumReadable;
	std::vector<Rat64> totals;
	std::string gapKind, readings, solutions, via, overflow, search;
	I32s vars, unread;
	Val detail;                             // soluția / citirile eliminate / opțiunile / cuplajul — obiect VAL
	std::vector<Val> signals;
	std::string blocked, rule;              // (2f) incomplet: verdictul împiedicat și regula (a2 · a3 · b · b2 · b3); altfel ""
	std::vector<UElem> unexplained;         // (2f) elementele neexplicate ale măsurii, cu rolul lor
};
struct Var { int32_t id = 0, value = -1; std::string kind; I32s stems, events, measures, options; std::vector<std::string> readings; };
struct Alt { int32_t signal = 0; std::string kind; I32s stems, heads; std::vector<std::string> readings; std::vector<double> altPos; };
struct Ambg {
	uint8_t ok = 0;
	std::string error;
	std::vector<MVerdict> measures;
	std::vector<Var> vars;
	std::vector<Val> layer3Signals;   // G.signals, neschimbate
	std::vector<Alt> alternatives;    // indexul tipizat al alternativelor Stratului 3 (în layer3Signals)
	std::vector<Val> staffSignals;    // G.staffSignals
	std::vector<Val> scoreSignals;    // brain.signals (la nivel de partitură)
	std::vector<std::string> uncovered;
	std::vector<UElem> unexplained;   // (2f) elementele neexplicate din afara oricărei măsuri
};

// ------------------------------------------------------------------ v1.1: SCOR, PAGE, FILE (§8b–8d)
// un cap al unei note: head = GEOM.heads (−1 = scris de om); flags bit 0 hasAfter · 1 near · 2 hasPlace (x, u, în
// coordonatele paginii); tie 0 nespus · 1 legată · 2 nelegată (spus de om); pitch bit 0 hasPitch · 1 sigură · 2 ține
// nota dinainte · 3 ținută de următoarea
struct SHead { int32_t head = -1; double pos = 0; std::string sign; uint8_t flags = 0; double after = 0, x = 0, u = 0; uint8_t tie = 0, pitch = 0; int8_t step = 0, oct = 0, alter = 0; int32_t midi = 0; };
// o notă (acord) ori o pauză: flags bit 0 pauză · 1 semn necitit; dir 0 nedecis · 1 sus · 2 jos; p = 0: fără tuplet
struct SNote { Rat64 on, dur; uint8_t flags = 0, dir = 0; int32_t beam = -1; uint32_t p = 0, q = 0; int32_t group = -1; std::vector<SHead> heads; };
struct SOption { uint8_t flags = 0; double cost = 0; std::vector<SNote> notes; }; // flags bit 0 hasCost · 1 măsură scurtă
struct SFact { std::string clef; uint8_t hasKey = 0; int8_t fifths = 0; };        // ce a spus omul ("" / 0 = nimic)
struct SStaffFact { int32_t page = 0, staff = 0; SFact f; };
struct SRowFact { int32_t page = 0, staff = 0; I32s parts; };
struct SDecision { int32_t page = 0, staff = 0, index = 0; uint8_t by = 0; int32_t pick = -1; uint8_t isShort = 0; std::vector<SNote> notes; };
// flags bit 0 hasT · 1 începe o repetiție · 2 se întoarce; bar 0 simplă · 1 dublă · 2 finală; volta 0 = niciuna; vflags
// bit 0 început · 1 sfârșit · 2 închisă
struct SCol { uint8_t flags = 0; Rat64 T; std::string meter; uint8_t bar = 0; uint32_t volta = 0; uint8_t vflags = 0; I32s cells; };
struct SSystem { int32_t page = 0; I32s staves, parts; uint8_t seatSure = 0; std::vector<SCol> cols; };
// status 0 dovedită · 1 înălțime nesigură · 2 deschisă (portocalie) · 3 verificată de om; by 0 motorul · 1 aleasă · 2 corectată
// · 3 semn spus; flags bit 0 hasT · 1 hasNotes · 2 scurtă · 3 cheia sigură · 4 hasKey · 5 armura sigură
struct SMeasure { int32_t page = 0, staff = 0, index = 0, measure = -1, system = 0, column = 0, part = 0; uint8_t status = 0, by = 0, flags = 0; std::string verdict, why, clef; int8_t fifths = 0; Rat64 T; std::vector<SNote> notes; std::vector<SOption> options; };
struct SPage { double originY = 0; I32s staves; }; // locul paginii în GEOM (paginile stau una sub alta) și portativele ei
struct Scor {
	std::string title; uint32_t cur = 0; std::string meter; uint32_t per = 0;
	std::vector<SFact> parts; std::vector<SStaffFact> staffFacts; std::vector<SRowFact> rowFacts;
	std::vector<SPage> pages; std::vector<SSystem> systems; std::vector<SMeasure> measures; std::vector<SDecision> decisions;
};
// state 0 necitită · 1 citită · 2 fără portative; no = pagina din PDF (0 = nu e PDF); reading = ieșirea motorului (Val)
struct Page { uint8_t state = 0, turn = 0; int32_t no = 0, file = -1; std::string carry; double width = 0, height = 0; std::string imageType, image; Val reading; };
struct File { std::string name, type, data; };

// ------------------------------------------------------------------ documentul
struct ChunkInfo { std::string tag; uint64_t offset = 0; uint32_t length = 0; bool known = false; };
struct Doc {
	FileHeader file;
	Head head;
	Geom geom;
	Musc musc;
	Syst syst;
	Perf perf;
	Ambg ambg;
	bool hasScor = false;             // v1.1
	Scor scor;
	std::vector<Page> pages;
	std::vector<File> files;
	bool hasScribe = false;           // profilul scribului (SCRB)
	Val scribe;
	std::vector<ChunkInfo> chunks; // (doar la decodare) tabelul chunk-urilor citite, cunoscute și sărite
};

// cererea de codare: ce vine din afară (nu din motor)
struct Meta {
	std::string sourceName, requestedMeter;
	uint8_t precision = 0;
	double mmPerUnit = 0;
};

// ------------------------------------------------------------------ API
// documentul din ieșirea motorului (doar citită). B = nullptr dacă Stratul 4 a eșuat (brainError = motivul)
Doc fromEngine(const lines::Result& R, const relations::Out& G, const brain::Out* B, const std::string& brainError, const Meta& meta, const std::string& engine, const std::string& src);
// octeții fișierului (antetul fix completat: lungimea, CRC-ul și flag-urile se calculează aici)
std::string encode(const Doc& d);
// citire STRICTĂ; orice abatere = Error cu cod, mesaj și deplasament
Doc decode(const std::string& bytes);
// JSON-ul de diagnostic (aceeași formă ca app/web/idsr-decoder.js → toDiagnostic)
void writeJSON(io::JW& j, const Doc& d);
// CRC-32 (IEEE 802.3, polinomul reflectat 0xEDB88320)
uint32_t crc32(const uint8_t* p, size_t n, uint32_t crc = 0);

} // namespace format
