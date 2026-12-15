// IDSR · port C++17 · STRATUL 3 (relations.js) — DOAR NUCLEUL: strokeIndex, staffCore, staffGeometry, noteCore, posOf,
// partea de nucleu din build() și regula minimă de durată (D-C1 a). Fără carantina LEGACY (alterații, armură, steaguri,
// note întregi, puncte, pauze, legato-uri, măsuri, cerneala neexplicată) și fără inspect.js: nucleul citește numai
// res.lines și res.graph. Port 1:1, aceleași reguli; ordinea iterărilor (Set / Map din JS) e păstrată acolo unde contează.
#pragma once
#pragma STDC FP_CONTRACT OFF

#include <array>
#include <memory>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <vector>

#include "../io/json.hpp"
#include "../js/js.hpp"
#include "../lines/lines.hpp"

namespace relations {

using JV = io::JV;
using Pair = lines::Pair;

// ------------------------------------------------------------------ Set din JS: mulțime de întregi în ordinea inserției
struct ISet {
	std::vector<int> v;
	std::unordered_set<int> s;
	bool has(int x) const { return s.count(x) > 0; }
	bool add(int x) { if (!s.insert(x).second) return false; v.push_back(x); return true; }
	size_t size() const { return v.size(); }
};
inline bool contains(const std::vector<int>& a, int x) { for (int y : a) if (y == x) return true; return false; }
inline std::vector<int> sortedInts(std::vector<int> a) { std::stable_sort(a.begin(), a.end(), [](int x, int y) { return x - y < 0; }); return a; }

// ------------------------------------------------------------------ valori JSON ordonate (semnalele: forma lor e a JS)
inline JV jnum(double x) { JV v; v.kind = JV::Num; v.n = x; return v; }
inline JV jstr(const std::string& s) { JV v; v.kind = JV::Str; v.s = s; return v; }
inline JV jints(const std::vector<int>& a) { JV v; v.kind = JV::Arr; for (int x : a) v.a.push_back(jnum(x)); return v; }
inline JV jstrs(std::initializer_list<const char*> l) { JV v; v.kind = JV::Arr; for (const char* s : l) v.a.push_back(jstr(s)); return v; }
inline JV jarr(std::vector<JV> a) { JV v; v.kind = JV::Arr; v.a = std::move(a); return v; }
inline JV jobj(std::vector<std::pair<std::string, JV>> kv) { JV v; v.kind = JV::Obj; v.o = std::move(kv); return v; }
// o[k] = x (cheia existentă își păstrează locul; altfel se adaugă la sfârșit) · delete o[k]
inline void jset(JV& o, const std::string& k, JV x) { for (auto& kv : o.o) if (kv.first == k) { kv.second = std::move(x); return; } o.o.emplace_back(k, std::move(x)); }
inline void jdel(JV& o, const std::string& k) { for (size_t i = 0; i < o.o.size(); i++) if (o.o[i].first == k) { o.o.erase(o.o.begin() + i); return; } }
inline std::vector<int> jintsOf(const JV& a) { std::vector<int> r; for (const auto& x : a.a) r.push_back((int)x.n); return r; }
// scrierea, ca JSON.stringify: numerele ne-finite devin null
void writeJV(io::JW& j, const JV& v);
inline void numOrNull(io::JW& j, double x) { if (std::isfinite(x)) j.num(x); else j.null(); }

// ------------------------------------------------------------------ geometrie mică (relations.js, începutul fabricii)
inline double median(std::vector<double> a) {
	if (a.empty()) return 0;
	std::stable_sort(a.begin(), a.end(), [](double p, double q) { return p - q < 0; });
	const size_t m = a.size() >> 1;
	return a.size() % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
inline double distToSeg(double x, double y, double ax, double ay, double bx, double by) {
	const double dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
	const double t = l2 > 0 ? js::max2(0, js::min2(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
	return js::hypot(x - ax - t * dx, y - ay - t * dy);
}
// capetele unei linii: segmentul dreptei (straight) sau primul și ultimul punct; false = fără puncte (null)
inline bool endsOf(const lines::Line& L, Pair& p, Pair& q) {
	if (L.type == "straight") { p = Pair{{L.seg.x1, L.seg.y1}}; q = Pair{{L.seg.x2, L.seg.y2}}; return true; }
	if (L.points.empty()) return false;
	p = L.points.front(); q = L.points.back(); return true;
}
// banda unei primitive: aceeași cu care Stratul 1 revendică pixelii (jumătate din grosime + un eșantion), fără golurile ei
inline bool lineBand(const lines::Line& L, double x, double y) {
	const auto& p = L.points;
	const double r = js::max2(js::orv(L.thickness, 0), 1) / 2 + 1;
	for (size_t k = 1; k < p.size(); k++) if (!lines::gapAt(L, k) && distToSeg(x, y, p[k - 1][0], p[k - 1][1], p[k][0], p[k][1]) <= r) return true;
	return p.size() == 1 && js::hypot(x - p[0][0], y - p[0][1]) <= r;
}

// ------------------------------------------------------------------ 1. indexul topologic (strokeIndex, Pasul 2.0)
struct Stroke { int id = 0; std::vector<int> edges, nodes, ends; bool closed = false; };
struct Topo {
	const lines::Graph* g = nullptr;
	std::vector<std::vector<int>> inc;       // capetele de muchii din fiecare nod (o buclă de două ori)
	std::vector<Stroke> strokes;
	std::vector<int> strokeOf;               // muchie → trăsătură
	std::vector<std::vector<int>> strokesAt; // nod → trăsăturile care se întâlnesc acolo (fiecare o dată, în ordine)
};
void strokeIndex(const lines::Graph& g, Topo& T);

// ------------------------------------------------------------------ 2. portativul din graf (staffCore, Pasul 2.4; D7, D12)
struct CoreStaff { std::array<std::vector<int>, 5> rows; std::vector<int> witnesses, proposers; };
struct StaffCore { std::vector<CoreStaff> staves; std::vector<JV> signals; };
StaffCore staffCore(const Topo& T);
// (sprint MUSCIMA, Blocul 1) portativele din imagine: θ din energia proiecției cernelii (toate direcțiile), t și D din
// rulările pe normală (calibrate pe pagină), pieptenele de 5 rulări subțiri echidistante pe coloanele cadrului θ, urmărit
// pe direcția liniilor; liniile = mediane pe coșuri de lățime D (cadrul de lucru al măștii, u = x cos θ + y sin θ)
struct ImgStaff { double u0 = 0, u1 = 0; int cols = 0; std::vector<double> us; std::array<std::vector<double>, 5> vs; double vAt(int k, double u) const; };
struct ImgStaves { bool ok = false; double th = 0, t = 0, D = 0, fx = 1, fy = 1; std::vector<ImgStaff> staves; };
ImgStaves staffImage(const lines::InkModel& M, double fx, double fy);
// fuziunea: candidații Stratului 2 aliniați cu un portativ din imagine se unesc și primesc trăsăturile din banda liniilor;
// cei contrazis de imagine (ferestre decalate) cad; un portativ din imagine fără candidat devine portativ nou
StaffCore fuseImageStaves(const Topo& T, const StaffCore& SC, const ImgStaves& IS, const lines::InkModel* M = nullptr);

// ------------------------------------------------------------------ 3. geometria portativelor (doar ieșire și ordine)
struct RowRef { int staff = -1, row = -1; };
struct GRow { double a = 0, b = 0, u0 = 0, u1 = 0, t = 0; std::vector<int> ids, strokes; };
struct GStaff { std::vector<GRow> rows; double S = 0, thickness = 0, U0 = 0, U1 = 0, slope = 0, mid = 0; std::vector<int> witnesses; };
struct StaffGeom {
	double th = 0;
	std::array<double, 2> d0{{0, 0}}, n0{{0, 0}};
	std::vector<GStaff> staves;
	js::OMap<int, RowRef> rowOf;     // primitivă → rând (în ordinea portativelor sortate, a rândurilor și a id-urilor)
	std::vector<RowRef> rowOfStroke; // trăsătură → rând (staff −1 = nu e rând)
};
StaffGeom staffGeometry(const Topo& T, const StaffCore& SC, const std::vector<lines::LineP>& lines);
// Coordonatele de portativ ale unui punct (sistemul provizoriu, cadrul θ): 0 = linia din mijloc, ±2 = liniile de margine,
// în S (1 = un spațiu = două trepte); folosite de build() (poziția capului) și de noteCore (condiția P a tijelor)
inline double staffPosProv(const GStaff& St, double U, double V) {
	double r[5];
	for (int k = 0; k < 5; k++) r[k] = St.rows[k].a + St.rows[k].b * U;
	if (V <= r[0]) return -2 - (r[0] - V) / js::max2(1e-9, r[1] - r[0]);
	if (V >= r[4]) return 2 + (V - r[4]) / js::max2(1e-9, r[4] - r[3]);
	for (int k = 0; k < 4; k++) if (V <= r[k + 1]) return k - 2 + (V - r[k]) / js::max2(1e-9, r[k + 1] - r[k]);
	return 2;
}

// ------------------------------------------------------------------ 4. nucleul notelor (noteCore, Pașii 2.1–2.3)
struct Region {
	int contactStaff = -1, contactStep = 0; // treapta față de primul rând, prin incidență
	int id = 0;
	bool ring = false;            // „inel” (ciclu de trăsături) sau „masă”
	int mass = -1;
	int holes = 0;
	std::vector<int> pockets;     // fețele-buzunar (D5)
	double x = 0, y = 0, area = 0;
	std::vector<lines::Run> runs; // masa
	std::vector<Pair> points;     // inelul
	ISet edges;                   // inelul: muchiile lui
	std::vector<int> nodes;
	bool frame = false;
	bool privateContact = false;  // regiune recuperată prin incidența opusă punții
	bool dash = false;            // capul-liniuță (sprint): o componentă de trăsături ținută ca un inel (points / edges / nodes), plin
	bool hollow = false;          // fill === 'gol'
	bool hasFillAlt = false;      // fillAlternatives = [{ fill: 'gol', source, faces: pockets }]
};
struct CoreStem {
	int id = 0, stroke = 0;
	std::vector<double> pos;
	std::vector<int> regions;
	int iLo = 0, iHi = 0;
	int free = -1;                // −1 = null (sens nedecis)
	std::vector<int> beams;
	int beamCount = 0;
	std::vector<int> altBeamCounts; // alternatives: [{ beamCount, source: 'grindă pe linie' }]
	// (tija din punte) capătul dinspre cap al segmentului de ieșire: punctul de pe trăsătură unde începe lobul capului
	// (capul tras din aceeași mișcare cu tija, fără nod între ele); doar geometria de ieșire
	bool cut = false;
	double cutX = 0, cutY = 0;
};
struct CoreBeam { int id = 0; std::vector<int> strokes, stems; std::array<double, 2> start{}, end{}; };
struct CoreBar { int id = 0, stroke = 0; std::vector<int> staves; };
struct AttMap; // (attach.hpp) profilul de atașamente pe cerneală
struct NoteCore { std::shared_ptr<const AttMap> att; /* profilul de atașamente al paginii (gol fără mască / portative): build() citește din el componentele de cerneală liberă (pauza de măsură, rest.hpp) */ std::vector<Region> regions; std::vector<CoreStem> stems; std::vector<CoreBeam> beams; std::vector<CoreBar> bars; std::vector<JV> signals; std::vector<int> symStroke, symMass; /* (simboluri) trăsătura / masa → simbolul din imagine (−1) */ std::vector<JV> symbols; std::vector<char> stemInk; /* (b6) trăsătura e candidat de tijă (T, P, ne-bară), nu scară și nu vârf comun */ std::vector<char> headInk; /* (b7) masa are mărimea unui cap (raza înscrisă ≥ 0,2 S), nu e colț ori vârf comun */ };
// SG: cadrul θ și portativele (staffGeometry) pentru candidații de tijă (T, P); fără portative, nicio trăsătură nu e filtrată
struct SymbolMap; // (symbols.hpp) simbolurile din imagine: cerneala lor iese din piscina capetelor, tijelor și barelor
// M, fx, fy: masca de cerneală a paginii (R.model) și pasul ei în unitățile grafului — pentru profilul de atașamente (attach.hpp)
NoteCore noteCore(const Topo& T, const js::OMap<int, RowRef>& rowOf, const std::vector<lines::LineP>& lines, const std::vector<RowRef>& rowOfStroke, const StaffGeom* SG, const SymbolMap* SY = nullptr, const lines::InkModel* M = nullptr, double fx = 1, double fy = 1);

// ------------------------------------------------------------------ 5. ieșirea (contractul nucleului, CP3)
struct OStaff { int id = 0; double S = 0, thickness = 0, U0 = 0, U1 = 0; std::vector<GRow> rows; int system = 0; };
struct OSystem { int id = 0; std::vector<int> staves; };
struct OStem {
	int id = 0, lineId = -1; std::vector<int> lineIds; int staff = 0;
	double x1 = 0, y1 = 0, x2 = 0, y2 = 0;
	bool hasHead = false; Pair headPoint{{0, 0}}, freePoint{{0, 0}};
	double u = 0, vTop = 0, vBottom = 0, length = 0;
	int dir = 0; // 0 = null, 1 = 'sus', 2 = 'jos'
	std::vector<int> heads, beams; int beamCount = 0;
	std::vector<int> altBeamCounts;
	int flagAlt = 0; // (steag-ambiguu) k > 0: citirea cealaltă are beamCount + k (alternatives: [{ beamCount, source: 'steag' }])
};
struct OHead {
	int id = 0; double x = 0, y = 0; int staff = 0; double u = 0, v = 0, pos = 0; bool hollow = false;
	double area = 0, size0 = 0, size1 = 0, axis = 0; bool split = false; std::vector<int> stems; double duration = 0;
	bool hasFillAlt = false; std::vector<int> altFaces;
};
struct OBeam { int id = 0, lineId = -1; std::vector<int> lineIds; double x1 = 0, y1 = 0, x2 = 0, y2 = 0, thickness = 0; std::vector<int> stems, strokes; double angle = 0, thicknessS = 0; };
struct OBar { int id = 0, lineId = -1; std::vector<int> lineIds, staves; double thickness = 0, x1 = 0, y1 = 0, x2 = 0, y2 = 0, U = 0; int stroke = 0; double thicknessS = 0; std::vector<std::pair<int, double>> u; bool multi = false; };
struct OHeadStem { int stemId = 0, headId = 0; bool left = false; int end = 0; /* 0 null, 1 sus, 2 jos */ bool hollow = false; double v = 0, pos = 0; bool split = false; };
struct OBeamStem { int beamId = 0, stemId = 0; };
struct Out {
	bool empty = true;
	// frame (gol: theta / thetaStaff / S nule, semn 1, orientare „nedeterminată”)
	double theta = 0, thetaStaff = 0, S = 0; std::array<double, 2> d{{0, 0}}, n{{0, 0}}, d0{{0, 0}}, n0{{0, 0}}; int sign = 1, votes = 0;
	std::vector<OStaff> staves;
	std::vector<OSystem> systems;
	// (M2 · D-M4) grupele: mulțimile distincte de portative legate de aceeași bară; coloanele: per sistem, intervalele dintre
	// granițele lui — ancorele (o bară incidentă TUTUROR portativelor sistemului: cerneală) și barele proprii aliniate prin
	// ordine (aliniere-prin-ordine, doar la număr egal pe toate portativele). Numai incidență și ordine; nicio măsură.
	// compound: granițele compuse — bare vecine peste aceleași portative, fără nicio cerneală între ele (o singură graniță).
	std::vector<JV> groups, columns, compound;
	std::vector<OBar> barlines;
	std::vector<OStem> stems;
	std::vector<OHead> heads;
	std::vector<OBeam> beams;
	std::vector<std::vector<int>> beamGroups;
	std::vector<OHeadStem> headStem;
	std::vector<OBeamStem> beamStem;
	std::vector<JV> signals;      // semnalele nucleului (nucleu + umplere + poziție), cu id-urile de ieșire
	std::vector<JV> staffSignals;
	// (2f) contextul fiecărui element din res.residual / res.disagree (același id): portativul, măsura (între ce bare cade)
	// și obiectele atinse — numai incidență și ordine; nicio durată, niciun verdict
	std::vector<JV> residual, disagree;
	// (2f · partea 2) trăsăturile și masele pe care nucleul nu le clasifică: ce ating, unde (portativ, măsură) și contactul
	// cu fiecare tijă finală (liber · corp · cap · nedecis); fără portativ validat (D7) lista e goală — nucleul nu clasifică
	// nimic, iar semnalul niciun-portativ o spune
	std::vector<JV> unexplained;
	std::vector<JV> symbols;      // (sprint MUSCIMA, Blocul 2) simbolurile recunoscute în imagine (symbols.cpp): {id, kind, staff, strokes, masses, u, pos, note}
	long long ms = 0; int inspected = 0, strokes = 0;
};
// lanțul nucleului pe rezultatul lui lines.js (doar citit): res.lines + res.graph
Out build(const lines::Result& R);
void write(io::JW& j, const Out& G);

} // namespace relations
