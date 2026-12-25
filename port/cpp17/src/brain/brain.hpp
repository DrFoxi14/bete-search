// IDSR · port C++17 · STRATUL 4 (matematic / muzical), nativ — Checkpoint A (L4-0 … L4-2) + Checkpoint B (L4-3, L4-4).
//
// Intrarea: DOAR contractul nucleului Stratului 3, serializat (JSON-ul "relations" scris de src/relations/; în modul
// `idsr --brain`, același JSON dat din afară). Fără pixeli, fără res.lines, fără inspect.js: stratul nu are cum să
// atingă ceva de dedesubt. Din geometrie citește numai `u` (poziția de-a lungul portativului), și numai pentru ORDINE
// (comparații: care bară e înaintea cărei note); S, grosimi, unghiuri, lungimi — niciodată.
//
// Ce face:
//   • (A) măsurile din G: intervalul dintre două bare consecutive incidente portativului (ordonate după u); la începutul /
//     sfârșitul portativului intervalul e deschis (marginea portativului e o graniță de cerneală, nu o bară);
//   • (A) evenimentele: o tijă cu capetele ei (acordul = tijă comună, numărat o dată); durata nominală, exactă (Rat):
//     cap gol = 2 pătrimi, cap plin = 2^−k pătrimi (k = grinzile incidente tijei) — din faptele nucleului, nu din
//     G.heads.duration;
//   • (B, L4-3) citirile multiple expuse de Stratul 3 devin VARIABILE, fără nicio preferință între citiri:
//       grindă-ambiguă (P2b)  — O SINGURĂ variabilă comună tuturor tijelor numite de semnal (aceeași trăsătură de
//                               portativ e sau nu grindă pentru toate: nicio citire amestecată); poate lega măsuri;
//       umplere-ambiguă (D5)  — o alegere a capului (plin / gol), locală evenimentului;
//       contradicție-umplere  — cap gol pe o tijă cu grinzi (D-L4 a): două citiri, 2 sau 2^−k, ambele cu marcajul
//                               „contradicție-în-cerneală” (măsura nu poate fi niciodată „dovedit”);
//     acordul trebuie să fie consistent (toate capetele aceleiași tije, aceeași durată). Ecuația se rezolvă exact (căutare
//     exhaustivă pe sumele parțiale, numărări BigNat), pe componente de măsuri legate de variabile comune;
//   • (B, L4-4) tupletele: operator exact p/q pe un interval; EXPLICIT când faptul intră în nucleu (cheia opțională
//     G.tuplets), IMPLICIT doar pe grupe întregi de grinzi și doar când ecuația obișnuită a măsurii are 0 soluții — și
//     doar NUMIT, niciodată afirmat (D-L3 a revizuită, 2026-12-11: fără cifră / paranteză în nucleu tupletul implicit nu
//     e o explicație; o citire greșită a grinzilor dă același exces): măsura rămâne contradicție, cu semnalul
//     tuplet-implicit-interzis (fără-dovadă-vizuală) care numește grupele;
//   • ecuația Σ = T pe fiecare măsură, cu verdict explicit; metrul T vine din cerere sau, altfel, din consistența
//     măsurilor închise (D-L2 a, pe MULȚIMI de totaluri posibile: intersecția lor, verificată pe soluțiile comune); fără
//     vot majoritar, fără scoruri, fără priori.
//   • (2f) cerneala NEEXPLICATĂ a straturilor de dedesubt (G.unexplained — trăsăturile / masele neclasificate de Stratul
//     3; G.residual, G.disagree — Stratul 1, cu contextul Stratului 2) intră în verdict, prin incidență, fără nicio mărime:
//       (a2) un element pe un obiect purtător de ritm al măsurii — trăsătură / masă neclasificată pe capătul liber sau pe
//            corpul unei tije (partea pe care se prind grinzile și steagurile), ori residual / disagree neclasificat pe
//            un cap, o tijă sau o grindă — oprește orice verdict care afirmă (dovedit … parțială) și orice contradicție:
//            verdictul devine „incomplet”; scutit: contactul pe capătul liber al unei tije numite de grindă-ambiguă
//            (semnalul numește trăsătura de portativ, nu trăsătura neclasificată, deci scutirea e pe TIJĂ);
//       (b)  o lipsă / un exces (sau o anacruză) cu ORICE element neexplicat în măsură → „incomplet”, iar tupletul
//            implicit e interzis (nu „explică” o măsură în care lipsește cerneală);
//       (c)  elementele care ating doar rânduri de portativ, ori nimic, fără lipsă / exces: listate, fără efect; la fel cele
//            clasificate prin incidență (contur-masă, contur-conex, linie-suplimentară).
//     (2f′) onestitatea măsurii când lipsește cerneală (aceleași invariante: incidență, ordine, aritmetica exactă):
//       (a3) o trăsătură / masă neexplicată incidentă obiectelor de ritm (capete, tije) a CEL PUȚIN DOUĂ evenimente
//            blochează măsurile lor ca la a2: o punte între evenimente poate fi un obiect pierdut (P7#2);
//       (b2) o alegere a ecuației — „rezolvat-prin-ecuație” sau (L4-HONESTY) „ambiguu” — cu un element neexplicat în
//            măsură → „incomplet”: ecuația nu umple golul unei cerneli pe care nu o citim (S6φ0, F3, F7, W-27 p1 m3);
//       (b3) o măsură deschisă (fără bara ei) care afirmă un verdict, cu un element neexplicat → „incomplet”: bara pierdută
//            poate fi chiar acel element (S5φ0);
//       (H6) tupletul implicit e numit „fără-dovadă-vizuală” doar pe o grupă ale cărei evenimente au FIECARE o singură
//            citire (nicio variabilă); altfel motivul e „citiri-multiple” (F1); în ambele cazuri se expune lipsa / excesul;
//       (b5, L4-HONESTY) orice afirmație într-o măsură cu semnalul ipoteză-neevaluată → „incomplet”: Stratul 3 a propus
//            o a doua citire a unui eveniment al măsurii, iar garda ipotezelor n-a judecat-o (F3 corpus);
//       (b8, Blocul A) rezolvat-prin-ecuație / ambiguu într-o măsură cu un eveniment a cărui tijă ori grindă e dedusă din
//            atașamentele de cerneală (semnalele tijă-din-punte, grindă-din-punte) → „incomplet”: deducția poate susține
//            o dovadă directă (Σ = T), dar ecuația nu alege între citiri sprijinite pe o deducție;
//       (H5) citire-concurentă — o variabilă comună obiectelor cap + tijă numite de semnal: note (citirea dată) sau
//            simbolul alternativ (pauză: durata ei; alterație / cheie: niciun eveniment). Niciodată „dovedit” (F5).
//     O măsură cu cerneală neexplicată (blocată sau nu) nu e martor al metrului dedus și nu constrânge variabilele comune
//     ale altor măsuri: verdictul ei se calculează singur.
//   • (M3) sistemele cu mai multe portative, din cheile OBLIGATORII G.groups / G.compound / G.columns:
//       granița compusă — între barele aceleiași granițe compuse nu se face nicio măsură (bara dublă, bara finală,
//                         paranteza lipită de bara inițială); măsura merge de la ULTIMA bară a unității din stânga la PRIMA
//                         bară a celei din dreapta. Un eveniment între ele ar contrazice contractul: se expune
//                         (conținut-în-graniță-compusă), intervalul rămâne măsură;
//       coloanele        — fiecare coloană a contractului își numește măsurile (prin id-urile barelor), iar Stratul 4
//                         verifică egalitatea EXACTĂ a totalurilor lor reale posibile, cu proveniența alinierii copiată
//                         (cerneală / aliniere-prin-ordine); o măsură incompletă / necitită / goală e scoasă explicit;
//       portativ-ambiguu — o variabilă: evenimentul capului din golul dintre portative numără în măsura portativului A
//                         (citirea dată) sau în măsura portativului B din aceeași coloană; ecuațiile ambelor măsuri decid,
//                         niciodată „dovedit”.
#pragma once

#include <algorithm>
#include <array>
#include <functional>
#include <map>
#include <set>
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
	std::vector<int> altBeamCounts;   // alternatives[].beamCount (ambiguitatea expusă de Stratul 3; „p” e ignorat), afară de cele cu source "steag"
	int flagAlt = -1;                 // (Valul 1) alternatives[] cu source "steag": beamCount-ul citirii cu steaguri (−1 = niciuna)
	int dots = 0;                     // (engine2) punctele de prelungire FAPT ale tijei (cerneala clară în slotul capului): × (2 − 2^−dots)
};
struct IHead { int id = 0, staff = 0; double u = 0; bool hollow = false; std::vector<int> stems; bool altFill = false; bool hasPos = false; double pos = 0; int chord = -1; double lack = 0; }; // pos: treapta pe portativ (opțională); chord: capul fără tijă al cărui acord îl completează
// (2f′, H5) citire-concurentă: simbolul pe care Stratul 3 îl vede ca alternativă a obiectului cap + tijă — clasa și
// faptele lui de formă (NICIO durată: duratele le dă Stratul 4, în measures.cpp)
struct IAltSymbol { std::string cls, shape; int hooks = 0; };   // cls: pauză | alterație | cheie; shape (pauză): bloc-așezat | zigzag | cârlig (hooks ≥ 1)
// (Valul 1) steag-ambiguu / punct-ambiguu: ipotezele de ritm ale Stratului 3 — k steaguri (flags) / d puncte (dots) pe o
// tijă, cu cerneala care le-ar fi (items: indici în In::unexplained)
// inactive: ipoteza nu se evaluează (solve.cpp: măsura evenimentului lipsește, e deschisă sau are altă cerneală neexplicată)
// (pauza de măsură) pauză-de-măsură: blocul singur din zona unei măsuri închise (Stratul 3, rest.cpp) — portativul, cele
// două bare ale măsurii, locul u și forma („bloc-agățat” · „bloc-așezat”); NICIO durată (o dă Stratul 4: measures.cpp)
struct ISignal { std::string kind; std::vector<int> stems, heads, staves; IAltSymbol alt; int flags = 0, dots = 0; std::vector<int> items; bool inactive = false;
	int restStaff = -1, restBarL = -1, restBarR = -1, restGroup = -1; double restU = 0; std::string restShape; bool restHasPos = false; double restPos = 0; bool restLook = false; }; // (restLook: forma cernelii e, clar, a unei pauze)
// (M3) structura sistemelor, din contractul Stratului 3 (cheile OBLIGATORII G.groups, G.compound, G.columns):
//   grupa      — barele cu aceeași mulțime de portative (o familie de bare);
//   granița compusă — bare vecine peste aceleași portative, fără nicio cerneală între ele: O SINGURĂ graniță (între barele
//                ei nu e nicio măsură);
//   coloana    — măsurile portativelor unui sistem cuprinse între aceleași granițe: dovedită prin cerneală (bare comune) sau
//                aliniată prin ORDINE (a i-a graniță proprie cu a i-a) — proveniența se păstrează, nu se re-etichetează.
struct IGroup { int id = 0, system = 0; std::vector<int> staves, bars; };
struct IColMeasure { int staff = 0, barL = -1, barR = -1; };
struct IColumn {
	int id = 0, system = 0, index = 0;
	bool ink = false;                        // alignment: "cerneală" (true) | "aliniere-prin-ordine"
	bool proofL = false, proofR = false;     // fiecare graniță: dovedită prin cerneală (true) sau prin ordine
	int betweenL = -1, betweenR = -1;        // ancorele segmentului (−1 = segment deschis)
	std::vector<IColMeasure> measures;
};
// tuplet EXPLICIT (cheia opțională G.tuplets — Stratul 3 nu o dă încă): „p în timpul lui q” pe tijele numite: fiecare
// durată nominală se înmulțește exact cu q/p
// (engine2) staff, u0, u1: locul lui pe portativ — pauzele și notele candidate de acolo sunt și ele ale lui
struct ITuplet { std::vector<int> stems; int64_t p = 0, q = 0; int staff = -1; double u0 = 0, u1 = -1; };
// (2f) un element neexplicat al straturilor de dedesubt, cu contextul Stratului 2: ce atinge (prin incidență), portativul
// și măsurile lui (bara de o parte și de alta — −1 = marginea portativului — și barele traversate) și, pentru o trăsătură /
// masă neclasificată de Stratul 3, contactul cu fiecare tijă
struct IUMeasure { int staff = 0, left = -1, right = -1; std::vector<int> crosses; };
enum { U_STROKE = 0, U_MASS = 1, U_RESIDUAL = 2, U_DISAGREE = 3 };         // sursa
enum { AT_FREE = 0, AT_BODY = 1, AT_HEAD = 2, AT_UNDECIDED = 3 };           // locul contactului pe tijă
struct IUnexplained {
	int source = 0, id = 0;
	std::string kind, cls;                       // disagree: felul; residual / disagree: clasa dată prin incidență; trăsătură: "linie-suplimentară" (Stratul 3) sau ""
	std::vector<int> staves, heads, stems, beams, barlines;
	bool rows = false;                           // atinge rânduri de portativ
	std::vector<IUMeasure> measures;
	std::vector<std::pair<int, int>> contacts;   // (tijă, loc)
};
// (engine2 · sinteza) energiile citirilor, date de producătorul care redesenează cerneala (cheia opțională G.synth): pentru o
// tijă, r = (sens 1 sus / 2 jos, steaguri, energie) când stă singură, foot = energia ei când vârful e legat de o grindă, cu
// level nivelurile citite de detecție și alt prețul altei citiri; dot = energia fără / cu punct, none = energia „nu e o notă”;
// gaps = energia cernelii dintre două tije cu i niveluri de grindă lângă prima și j lângă a doua (−1 = imposibil); ink =
// energia citirii unui element neexplicat ca semn de ritm de durată necunoscută
struct IFit { int dir = 0, k = 0; double c = 0; };
// ICand: nota candidată — o tijă marcată „candidate” în contract (cu capul ei), pe care o vede doar solverul; items = cerneala
// ei (sursă, id), din care un semn citit altfel (pauza, elementul neexplicat) nu mai poate exista odată cu ea
struct IReads { std::vector<IFit> r; double foot = 1e9, alt = 0, dot0 = 0, dot1 = 0, none = 0, full = 0, hollow = 0; int level = 0; bool fill = false; };
struct ICand { IStem stem; IHead head; IReads e; std::vector<std::pair<int, int>> items; std::vector<double> left; }; // left: cât costă fiecare bucată a ei lăsată neexplicată
struct IGap { int a = -1, b = -1; double e[25] = {}; };
// rivals: perechi de tije (candidate ori citite) care sunt aceeași trăsătură: cel mult una e notă
struct ISynth { std::vector<ICand> cand; std::map<int, IReads> stems; std::vector<IGap> gaps; std::set<std::pair<int, int>> rivals; std::map<std::pair<int, int>, double> ink, inkU, rest; }; // rest: cerneala fiecărei pauze
struct In {
	bool hasSynth = false;
	ISynth synth;
	std::vector<int> staves;
	std::vector<IBar> bars;
	std::vector<IStem> stems;
	std::vector<IHead> heads;
	std::vector<std::vector<int>> beamGroups;
	std::vector<ISignal> signals;
	std::vector<ITuplet> tuplets;
	int tupletAt(int staff, double u) const { for (size_t i = 0; i < tuplets.size(); i++) if (tuplets[i].staff == staff && u >= tuplets[i].u0 && u <= tuplets[i].u1) return (int)i; return -1; }
	Rat factorAt(int staff, double u) const { const int i = tupletAt(staff, u); return i < 0 ? Rat(1) : Rat::of(tuplets[(size_t)i].q, tuplets[(size_t)i].p); }
	std::vector<IUnexplained> unexplained;   // G.unexplained, apoi G.residual, apoi G.disagree
	std::vector<IGroup> groups, compound;    // (M3) G.groups, G.compound
	std::vector<IColumn> columns;            // (M3) G.columns
	bool propose = false;                    // (produs) cererea vrea și propunerile
	bool strict = false;                     // (engine2) G.strict: producătorul cere doar citiri unice — un „ambiguu” devine incomplet (b5)
};
// citire STRICTĂ: o cheie lipsă, un tip greșit, un id necunoscut sau o legătură nesimetrică (cap ↔ tijă) = eroare
In fromJSON(const JV& G);

// ------------------------------------------------------------------ metrul
// (D-L2 b) un segment al metrului dedus, pe un portativ: T-ul lui, ancorele (martorii cu un singur total posibil), toți
// martorii dintre prima și ultima ancoră și măsurile care îl primesc (cele de la prima la ultima ancoră, în ordinea barelor)
struct MeterSegment { int staff = -1; Rat T; std::vector<int> anchors, witnesses, measures; };
struct Meter {
	bool tried = false;                    // un metru încercat, nu scris: duratele grupelor de pauze le hotărăște toată pagina, nu el
	std::map<int, int> rest;               // grupa de pauze (prima ei variabilă) → durata hotărâtă (¼, ½, 1, 2; 4: nimic)
	bool known = false;
	int64_t num = 0, den = 0;  // cifrele cerute ("n/d"); 0 dacă metrul e dedus
	Rat T;                     // durata măsurii, în pătrimi: 4·n/d
	std::string source;        // "cerere" | "consistență" | "necunoscut"
	std::string reason;        // (necunoscut) de ce nu se poate deduce
	std::vector<int> witnesses;                         // (consistență) măsurile închise care îl dau
	std::vector<std::pair<Rat, std::vector<int>>> totals; // (necunoscut, inconsistent) totalurile posibile și măsurile care le pot da
	std::vector<Rat> candidates;                        // (necunoscut, metru-ambiguu) totalurile comune tuturor măsurilor
	std::vector<int> scope;                             // măsurile în care e valabil metrul (gol = toate): doar ele votează grupele de pauze
	bool covers(int id) const { return scope.empty() || std::find(scope.begin(), scope.end(), id) != scope.end(); }
	std::vector<MeterSegment> segments;                 // (consistență, D-L2 b) segmentele metrului dedus, pe portative, în ordinea barelor
};
// absent / null → necunoscut (de dedus); "n/d" cu n, d întregi pozitivi → cerere; altfel eroare explicită
Meter parseMeter(const JV* v);

// ------------------------------------------------------------------ ieșirea
// o citire a unui eveniment: durata (cu factorul tupletelor explicite) și dacă cere „contradicție-în-cerneală” (toate
// drumurile spre durata asta trec printr-un cap gol citit pe o tijă cu grinzi)
struct Reading { Rat dur; bool flag = false; };

// variabilă comună: (P2b, „grindă-ambiguă”) aceeași trăsătură de portativ e grindă (1) sau nu (0) pentru TOATE tijele ei;
// (M3, „portativ-ambiguu”) capul din golul dintre două portative ale aceluiași sistem e al portativului A (0, citirea dată de
// Stratul 3) sau al lui B (1): evenimentul lui numără în măsura lui A sau în măsura lui B din ACEEAȘI coloană;
// (2f′ H5, „citire-concurentă”) obiectele cap + tijă numite de semnal sunt note (0, citirea dată) sau, TOATE împreună,
// simbolul alternativ al semnalului (1): o pauză (durata ei) ori o alterație / o cheie (niciun eveniment: durata 0)
struct Var {
	int id = 0;
	std::string kind;                      // "grindă-ambiguă" | "portativ-ambiguu" | "citire-concurentă" | "steag-ambiguu" | "punct-ambiguu" | "pauză-ipoteză"
	std::vector<std::string> labels;       // citirea valorii 0 și a valorii 1
	std::vector<int> staves;               // (portativ-ambiguu) [A, B]
	int signal = -1;                       // (portativ-ambiguu, citire-concurentă) indicele semnalului în G.signals
	std::string alt;                       // (citire-concurentă) felul evenimentelor la valoarea 1: "pauză" | "nimic"
	std::vector<int> stems, events, measures;
	std::vector<int> options;              // valorile care apar în soluții (după ecuație); gol = neevaluat
	int value = -1;                        // valoarea unică din soluții, −1 = nehotărât
};

struct Event {
	int id = 0, stem = -1;               // stem −1 = cap fără tijă; (pauza de măsură) fără tijă și fără capete: kind „pauză”, symbol = semnalul pauză-de-măsură
	std::vector<int> heads;
	int staff = 0; double u = 0; int dir = 0;
	bool hasPos = false; double pos = 0; // (pauza) treapta pe portativ (0 = rândul de sus, 4 = cel de jos), dacă Stratul 3 o dă
	int measure = -1;
	std::string fill;                    // "gol" | "plin" | "mixt" | ""
	int beamCount = 0;
	std::vector<std::string> why;        // de ce nu are nicio citire (structural; gol dacă readable)
	std::vector<std::string> sources;    // de unde vin citirile multiple (ambiguitățile Stratului 3)
	std::vector<int> vars;               // variabilele comune care numesc tija (ordonate)
	std::vector<std::vector<Reading>> byBeta; // citirile pentru fiecare atribuire a lui vars (bitul i = vars[i])
	bool readable = false;
	bool single = false; Rat dur;        // exact o citire, în toate atribuirile (durata nominală)
	Rat factor = Rat(1);                 // produsul tupletelor explicite
	std::vector<int> tuplets;            // tupletele explicite care îl cuprind
	bool hasValue = false; Rat value;    // durata REALĂ din soluțiile măsurii, dacă e aceeași în toate
	std::vector<Rat> options;            // (ambiguu) duratele nominale care apar în soluții
	// (M3) apartenența ambiguă (portativ-ambiguu): variabila, măsura ei (portativul A — citirea dată; aici e în `measure`) și
	// măsura din aceeași coloană a portativului B (−1 dacă nicio coloană nu le leagă); evenimentul numără în măsura lui A
	// când variabila e 0 și în cea a lui B când e 1
	int member = -1, away = -1;
	// (2f′ H5) variabila citire-concurentă a tijei (−1 = niciuna) și felul evenimentului după soluții: "notă" (fără
	// variabilă, ori cu valoarea 0), "pauză" / "nimic" (valoarea 1), "nedecis" (variabila nehotărâtă); symbol = semnalul
	// Stratului 3 care descrie simbolul (indice în G.signals) pentru pauză / nimic / nedecis, −1 pentru notă
	int concurrent = -1;
	std::string kind = "notă";
	int symbol = -1;
	// (Valul 1) ipotezele de ritm ale tijei: k steaguri (nivel +k când variabila e 1) și d puncte (×(2 − 2^−d) când variabila
	// e 1); 0 = nicio ipoteză. Valoarea variabilei (Out::vars) spune dacă ipoteza e citirea soluțiilor.
	int flags = 0, dots = 0;
};
// (2f) un element neexplicat, cum îl vede o măsură (sau partitura) — rolul lui în verdict:
//   0 explicat   clasificat prin incidență (contur-masă, contur-conex): listat, nu contează; (Valul 1) cerneala unei
//                ipoteze steag-ambiguu / punct-ambiguu pe care soluțiile măsurii o citesc TOATE drept steag / punct;
//   1 neexplicat contează doar cu o lipsă / un exces / o anacruză (regula b);
//   2 blochează  atinge un obiect purtător de ritm AL ACESTEI măsuri (regula a2);
//   3 scutit     singurele lui contacte de blocare sunt capete libere de tije numite de grindă-ambiguă; (Valul 1) ori e
//                cerneala unei ipoteze de ritm a cărei variabilă (var) e încă deschisă în măsură — modelată ca variabilă
enum { R_EXPLAINED = 0, R_UNEXPLAINED = 1, R_BLOCKS = 2, R_EXEMPT = 3 };
struct UItem {
	int source = 0, id = 0, role = R_UNEXPLAINED;
	std::string kind, cls;
	std::vector<std::pair<int, int>> contacts;   // (tijă, loc)
	std::vector<int> exempt;                     // tijele pe care contactul liber e scutit
	std::vector<int> heads, stems, beams;        // obiectele purtătoare de ritm atinse
	// (Valul 1) variabila ipotezei de ritm care numește elementul (−1 = niciuna) și rolul lui FĂRĂ ipoteză (cel pe care îl
	// ia când ecuația respinge ipoteza sau nu o poate decide): neexplicat / blochează (a2 · a3)
	int var = -1, baseRole = R_UNEXPLAINED;
	bool baseA2 = false, baseA3 = false;
};
struct Measure {
	int id = 0, staff = 0, index = 0, barL = -1, barR = -1; // bară −1 = marginea portativului (interval deschis)
	std::vector<int> events;                                // în ordinea u, apoi id
	std::vector<std::pair<int, int>> groups;                // grupele întregi de grinzi (poziții în events, [a, b]) — candidații tupletului implicit
	std::vector<std::vector<int>> groupStems;
	std::string verdict;
	bool hasTotal = false; Rat total;                       // un singur total nominal posibil
	std::vector<Rat> totals;                                // toate totalurile nominale posibile (ordonate)
	std::string gapKind; Rat gap;                           // "lipsă" | "exces" | ""
	std::vector<int> unread; bool hasSumReadable = false; Rat sumReadable; // (necitit)
	bool counted = false; BigNat readings;                  // citirile complete ale măsurii (local)
	bool hasSolutions = false; BigNat solutions;            // (metru cunoscut) citirile care satisfac ecuația
	std::string via;                                        // "ecuație" | "tuplet-implicit"
	bool inkContradiction = false;                          // marcajul contradicție-în-cerneală
	std::vector<int> vars;
	std::string overflow, search;                           // (depășire-aritmetică / căutare-incompletă) mesajul
	std::vector<std::pair<std::string, JV>> detail;         // soluția, citirile eliminate, opțiunile, cuplajul
	std::vector<JV> signals;
	std::vector<UItem> unexplained;                         // (2f) elementele neexplicate ale măsurii, cu rolul lor
	std::string blocked;                                    // (incomplet) verdictul pe care elementele îl împiedică
	std::string rule;                                       // (incomplet) a2 · a3 · b · b2 · b3 · b5 (solve.cpp, pasul 5b)
	bool blockA2 = false, blockA3 = false;                  // (2f′) de ce blochează elementele: contact / incidență (a2), punte între evenimente (a3)
	// un tuplet implicit ar fi „explicat” măsura, dar nu se afirmă: "cerneală-neexplicată" (regula b), "fără-dovadă-vizuală"
	// (D-L3 a revizuită: nicio cifră / paranteză în nucleu) sau "citiri-multiple" (2f′ H6: un eveniment al grupei are mai
	// multe citiri — tupletul nu se combină cu o alegere între citiri); "" altfel
	std::string tupletForbidden;
	std::vector<int> guests;                                // (M3) evenimentele altui portativ care numără aici când variabila lor de apartenență e 1
	std::map<int, std::array<double, 5>> restFit;           // (sinteza) la fel, pentru fiecare durată a unei grupe de pauze din măsură
	double fit = 1e9;                                       // (sinteza) energia celei mai ieftine citiri care umple T, peste citirea liberă
	int segment = -1;                                       // (D-L2 b) segmentul metrului dedus (indice în Meter::segments), −1 = fără T dedus
	int column = -1;                                        // (M3) coloana contractului (indice în Out::columns), −1
	bool hasReal = false; Rat real;                         // totalul REAL al soluției unice (cu tupletele implicite), dacă există
	bool blocking() const { for (const auto& u : unexplained) if (u.role == R_BLOCKS) return true; return false; }
	bool anyUnexplained() const { for (const auto& u : unexplained) if (u.role == R_BLOCKS || u.role == R_UNEXPLAINED) return true; return false; }
	bool anyNeexplicat() const { for (const auto& u : unexplained) if (u.role == R_UNEXPLAINED) return true; return false; }
	bool anyHeadInk() const { for (const auto& u : unexplained) if ((u.role == R_BLOCKS || u.role == R_UNEXPLAINED) && u.cls == "cap-posibil") return true; return false; }
	// (engine2) cerneală care poate fi un punct de prelungire ori un steag necitit: oprește orice afirmație (regula b9)
	bool anyRhythmInk() const { for (const auto& u : unexplained) if ((u.role == R_BLOCKS || u.role == R_UNEXPLAINED) && u.cls == "ritm-posibil") return true; return false; }
	bool anyStemInk() const { for (const auto& u : unexplained) if ((u.role == R_BLOCKS || u.role == R_UNEXPLAINED) && u.cls == "candidat-tijă") return true; return false; }
};
// (M3) o coloană a contractului, cum o vede Stratul 4: măsurile ei (−1 = portativul n-are măsura cu acele bare, ex.
// portativ-nedelimitat) și verificarea egalității totalurilor reale — „egale” (un singur total comun, toate măsurile
// comparabile), „diferite” (nicio valoare comună: semnalul portative-nealiniate), „nedecis” (o măsură scoasă din comparație
// sau mai multe totaluri comune posibile). Proveniența alinierii (cerneală / aliniere-prin-ordine) e copiată neschimbată.
struct Column {
	int id = 0, system = 0, index = 0;
	bool ink = false, proofL = false, proofR = false;
	int betweenL = -1, betweenR = -1;
	std::vector<int> staves, measures;
	std::vector<std::pair<int, int>> bars;     // (barL, barR) pe fiecare portativ
	std::string check;                         // "egale" | "diferite" | "nedecis" | "fără-pereche" (un singur portativ)
	std::vector<std::vector<Rat>> totals;      // per măsură: totalurile reale posibile (gol = scoasă din comparație)
	std::vector<std::string> excluded;         // per măsură: de ce e scoasă (verdictul ei, „fără-măsură”), "" = comparată
	std::vector<Rat> common;                   // intersecția totalurilor măsurilor comparate
};
// (produs) propunerile pentru om, cerute explicit (In::propose): cele mai ieftine citiri valide ale fiecărei măsuri
// neafirmate, fiecare semn cu durata și momentul lui; pentru o măsură afirmată, citirea ei cu momentele. Nu sunt afirmații
struct ProposalNote { int event = -1, stem = -1; std::vector<int> heads; bool rest = false, unread = false; Rat dur, on; int dir = 0; double u = 0; }; // unread: cerneală necitită luată drept pauză
struct ProposalOption { double cost = 0; std::vector<ProposalNote> notes; std::vector<int> dropped; }; // dropped: evenimentele citite pe care varianta nu le ia drept note
struct Proposal { int measure = -1; Rat T; bool assumed = false; std::vector<ProposalOption> options; }; // assumed: metrul măsurii e presupus, nu scris ori dedus
struct Out {
	std::vector<Proposal> proposals;
	std::vector<std::pair<std::pair<int, int>, double>> rank; // (fără metru dat) metrele standard și energia paginii sub fiecare
	Meter meter;
	std::vector<Measure> measures;
	std::vector<Event> events;
	std::vector<Var> vars;
	std::vector<Column> columns;  // (M3) coloanele contractului, în ordinea lui
	std::vector<JV> signals; // la nivel de partitură (portativ nedelimitat, cap fără tijă …)
	std::vector<UItem> unexplained; // (2f) elementele neexplicate din afara oricărei măsuri
};
Out run(const In& in, const Meter& meter);
// (D-L2 b) T-ul măsurii m: cel cerut (toată pagina), ori cel al segmentului metrului dedus în care stă; nullptr = necunoscut
const Rat* measureT(const Meter& M, const Measure& m);
void write(io::JW& j, const Out& o);

namespace detail {
// (measures.cpp) evenimentele, citirile lor, variabilele comune, măsurile și semnalele lor structurale;
// (solve.cpp) ecuația, metrul și verdictele; (tuplet.cpp) regula tupletului implicit
void buildMeasures(const In& in, Out& o, const Meter& meter);
// (unexplained.cpp) elementele neexplicate: măsurile pe care le acoperă / blochează și rolul lor (2f)
void attachUnexplained(const In& in, Out& o);
// (synth.cpp) solverul pe măsură: M* = argmin cost, peste citirile valide ale cernelii (Σ = T, pe una ori mai multe voci)
// cu `ask` (măsura → durata ei) nu hotărăște nimic: scrie doar propunerile (Out::proposals)
void synthesis(const In& in, Out& o, const std::map<int, Rat>* ask = nullptr);
// (timegraph.cpp) graful de timp: evenimentele cu durate date, fiecare pe un lanț complet 0 → T, în ordinea coloanelor
struct TimeNode { double u = 0; bool note = false; int stem = -1, part = 0; std::vector<int> heads; }; // part: bucata măsurii (anacruza și finalul)
struct TimeFacts {
	std::map<int, const IHead*> head;
	const In* in = nullptr;
	std::map<int, int> col, beam;             // tija → coloana ei (semnalul „aliniate”), respectiv grupa ei de grinzi
	std::map<std::pair<int, int>, double> near; // tije cu capetele alăturate, fără ordine scrisă → energia decalajului
	explicit TimeFacts(const In& in);
	static double offset(double d);
};
constexpr double FORK = 2;                    // energia unei voci care apare ori dispare fără pauză scrisă (o notă duce două voci)
constexpr int64_t ODD = 105, TICK = 1024 * ODD; // pătrimea în unități: puterile lui 2 și tupletele de 3, 5, 7 încap exact
int64_t ticks(const Rat& d);                  // durata în unități de timp; −1 dacă nu încape exact
class TimeGraph {
public:
	// frontiera unei citiri pe jumătate: capetele încă necontinuate (cu vocile lor), grupele de grinzi deschise și ultimele
	// coloane, în care mai pot intra semne. Tot ce urmează depinde doar de ea: două începuturi cu aceeași frontieră sunt
	// același viitor
	struct Pend { int64_t end; int f; bool ok, need; };         // f: vocile care se termină aici; ok: lanțul are deja o notă; need: o pauză încă fără notă
	struct Group { int g; int64_t end; bool rest; };            // end: capătul ultimei note a grupei (−1: a trecut); rest: acolo a început o pauză
	struct Item { size_t i; int64_t d; int dir, col; };
	struct State { bool begun = false; int cols = 0; std::vector<Pend> pend; std::vector<Group> group; std::vector<Item> item; bool trace = false; std::vector<std::pair<size_t, int64_t>> at; }; // at: (doar cu trace) momentele semnelor așezate
	using Emit = std::function<void(const State&, double)>;     // starea următoare și energia structurii adăugată

	TimeGraph(const TimeFacts& F, std::vector<TimeNode> n, bool mirror = false);
	const std::vector<size_t>& order() const { return ord; }
	// al p-lea semn în ordinea portativului intră cu durata d (0: nu e în citire); T: durata măsurii
	void add(const State& s, size_t p, int64_t d, int dir, int64_t T, const Emit& emit) const;
	static bool done(const State& s, int64_t T);
	static std::string key(const State& s);
	// < 0 = nicio așezare validă; altfel energia structurii: FORK pentru fiecare voce nescrisă + decalajele capetelor
	// socotite simultane; d = duratele nodurilor (0 = absent), dir = sensurile tijelor; at: momentele semnelor în ea
	double cost(const std::vector<int64_t>& d, const std::vector<int>& dir, int64_t T, std::vector<int64_t>* at = nullptr) const;
private:
	struct Rel { double col = -1, anti = -1; bool tied = false, twice = false, second = false, loose = false; };
	void settle(const State& s, size_t p, int64_t T, double c, const Emit& emit) const; // închide coloanele în care nu mai poate intra nimic
	void close(const State& s, int64_t T, double c, const Emit& emit) const;            // prima coloană deschisă își primește momentul
	std::vector<TimeNode> n;
	std::vector<size_t> ord;
	std::vector<int> grp;   // grupa de grinzi a fiecărui semn (−1: niciuna)
	std::vector<int> tup;   // tupletul fiecărui semn (−1: niciunul)
	std::vector<char> lead; // primul semn al tupletului lui
	std::vector<Rel> rel;
};
// regula binară a tupletului implicit (D-L3 a; doar pentru a NUMI grupele, niciodată afirmată): suma nominală redusă
// p/q → durata reală 2^⌊log₂p⌋/q; false dacă grupa e
// deja binară (p putere a lui 2) sau suma nu e diadică
bool implicitTuplet(const Rat& sum, Rat& actual, int64_t& p, int64_t& inTimeOf);
}

// ------------------------------------------------------------------ valori JSON ordonate (semnalele)
inline JV jnum(double x) { JV v; v.kind = JV::Num; v.n = x; return v; }
inline JV jstr(const std::string& s) { JV v; v.kind = JV::Str; v.s = s; return v; }
inline JV jbool(bool b) { JV v; v.kind = JV::Bool; v.b = b; return v; }
inline JV jnull() { JV v; v.kind = JV::Null; return v; }
inline JV jints(const std::vector<int>& a) { JV v; v.kind = JV::Arr; for (int x : a) v.a.push_back(jnum(x)); return v; }
inline JV jarr(std::vector<JV> a) { JV v; v.kind = JV::Arr; v.a = std::move(a); return v; }
inline JV jobj(std::vector<std::pair<std::string, JV>> kv) { JV v; v.kind = JV::Obj; v.o = std::move(kv); return v; }
inline JV jrats(const std::vector<Rat>& a) { JV v; v.kind = JV::Arr; for (const Rat& x : a) v.a.push_back(jstr(x.str())); return v; }
void writeJV(io::JW& j, const JV& v);

} // namespace brain
