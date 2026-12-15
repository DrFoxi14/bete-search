# IDSR · port C++17

Port 1:1 al motorului IDSR (calea `DEFAULTS`), fără îmbunătățiri: aceleași reguli, același strat, aceeași ieșire.
Doar STL, `clang++ -std=c++17 -O3 -ffp-contract=off`, indentare cu tab.

| Punct de control | Conținut | Stare |
|---|---|---|
| CP1 | `js/` (semantica numerică JS), `io/` (JSON), protocolul `--batch`, `lines.js` → `res.lines` | gata: `res.lines` identic bit cu bit pe 29/29 scene |
| CP2 | `res.graph` (strokeGraph) + `src/inspect/` decuplat (`want`) | gata: `res.graph` identic 29/29; inspect exact, cu abaterea libm (D-C5) doar pe câmpurile continue ale elipselor |
| CP3 | `src/relations/`: nucleul `relations.js` (`strokeIndex`, `staffCore`, `staffGeometry`, `noteCore`, `posOf`, nucleul lui `build()`) + regula minimă de durată (D-C1 a) | gata: matricea `--engine=cpp` = baseline-ul; G 29/29 pe contractul nucleului, cu abaterea libm (D-C5) doar pe coordonatele / unghiurile continue |
| L4-A | Stratul 4 NATIV (`src/brain/`, fără geamăn JS): aritmetica exactă (`rat.hpp`), măsurile din G, ecuația obișnuită, verdictele, `--brain`; motorul C++ devine motorul principal al Pen Test-ului (T1–T2) | gata: `test/brain-cpp.js`; matricea Pen Test neschimbată |
| L4-B | Stratul 4: variabilele Stratului 3 (P2b, D5, contradicție-umplere), căutarea exactă pe componente, metrul pe mulțimi, tupletele (explicit din `G.tuplets`, implicit pe grupe întregi la 0 soluții); coloanele Pen Test `m.masuri`, `m.durate`, `m.onest` + testul de mutație | gata: `test/brain-cpp.js` (cu mutația); coloanele Straturilor 1–3 neschimbate; coloana LEGACY `e.durate` retrasă; matricea rescrisă în baseline din motorul C++ |
| L4-H | Onestitatea Stratului 4 (etapa D, 2026-12-11): b2 și pe `ambiguu`, b5 (ipoteză neevaluată), D-L3 a revizuită (tupletul implicit nu se mai afirmă: `fără-dovadă-vizuală`, AMBG bitul 5); garda permanentă `test/corpus-l4.js` | gata: corpusul de 144 de scene 2 → 0 minciuni, 0 afirmații corecte pierdute; matricea Pen Test neschimbată (fără rebaseline) |
| A-INK | Blocul A (ramura `idsr/atasamente-cerneala`, 2026-12-15): profilul de atașamente pe cerneală (`src/relations/attach.cpp`) — tija din punte, grinda din punte (cu numărul de grinzi pe cerneală), puntea deschisă; regula de onestitate b8 a Stratului 4 | gata: V1 tije 1906 → 2038 din 2337 (false 386 → 408), grinzi 349 → 439 din 703, numărul exact de grinzi pe tijă 68,4 % → 79,2 % (≥ 2 grinzi: 29,4 % → 50,6 %), 0 minciuni L4 cu metrul dat, 3 măsuri dovedite noi |
| C-URMĂ | Blocul C (ramura `idsr/atasamente-cerneala`, 2026-12-15): urma proprie — cerneala scheletului rămasă în corpul unei tije / grinzi deja identificate se citește ca urmă (`pinten`), nu ca element neexplicat (`src/relations/build.cpp`) | gata: V1 356 de urme numite (290 pe tijă / cap / grindă adevărate), 0 obiecte și 0 semnale schimbate, 0 minciuni L4 cu metrul dat, `dovedit` 10 → 11 (W-27 p5 m4); corpus 97 → 100 afirmații, toate corecte |
| PM | Pauza de măsură (ramura `idsr/atasamente-cerneala`, 2026-12-15): blocul singur din zona unei măsuri închise — semnalul `pauză-de-măsură` al Stratului 3 (`src/relations/rest.cpp`), evenimentul `pauză` fără tijă al Stratului 4 (durata T a metrului cerut, în orice metru), `.idsr` fără niciun octet nou | gata: V1 4 pauze de măsură emise, 4 adevărate, 0 false (din 7 măsuri cu o pauză-bloc singură; 3 rămân neafirmate: 2 blocuri care traversează linia, 1 cu un legato în zonă); 0 obiecte și 0 alte semnale schimbate; L4 cu metrul dat: afirmații 12 → 15, 0 minciuni; corpusul sintetic: 100 → 102 afirmații, 102 corecte |

De la CP3, motorul C++ e motorul principal: se dezvoltă aici; motorul JS (`lines.js`, `inspect.js`, `relations.js`,
`brain.js`, `dialog.js`) e referința înghețată.

## Construcție

    ./build.sh            # verifică întâi std::to_chars(double), apoi → build/idsr (lines + relations + brain + src/inspect/)
                          #   și build/rat_check (verificarea aritmeticii Stratului 4, pentru test/brain-cpp.js),
                          #   build/loop_check (test/relations-cpp.js), build/idsr_inject (UNEALTĂ DE TEST, compilată în
                          #   paralel cu motorul: semnale injectate în contractul Stratului 3 înainte de Stratul 4, pentru
                          #   citire-concurentă și, cu „flagAlt”, steag-ambiguu / punct-ambiguu în test/idsr-format.js;
                          #   antetul HEAD poartă motorul „idsr-inject (test)”)
    INSPECT=0 ./build.sh  # fără inspect (producție): detect + relations + brain; orice "want" nevid e refuzat explicit
    OUT=build/idsr-app INSPECT=0 ./build.sh   # binarul de producție al aplicației (app/server îl construiește singur)

`build.sh` calculează amprenta surselor (`src/**`, `tools/**`, `build.sh`) și o pune în binar: `build/idsr --version`
→ `{"engine":"idsr-cpp17","src":"…","inspect":true}`. `test/pentest.js` și `test/brain-cpp.js` refuză un binar construit
din alte surse decât cele din arbore (`test/parity/engine-cpp.js`, `checkFresh`).

## Protocol

    build/idsr --batch

Pe stdin, pentru fiecare cerere: o linie JSON (antetul), apoi octeții imaginii.

    {"id":"P1a#1","width":W,"height":H,"format":"gray-f32le","opts":{},"want":[…]}

- `gray-f32le`: W·H float32 little-endian (Float32Array, 0 = negru … 1 = alb).
- `rgba8`: W·H·4 octeți (ImageData.data).

Pe stdout: câte o linie NDJSON pe cerere,
`{"id":…,"ok":true,"res":{lines, chains, tokens, graph, residual, disagree, stats},"relations":{…},"brain":{…},"inspect":[…]}` sau
`{"id":…,"ok":false,"error":"…"}`. Orice cheie în `opts` e refuzată explicit (D-C3). Limita: `width · height ≤ 2^31 − 1`
(indicii de pixel ai motorului sunt `int32`); peste ea antetul e refuzat explicit și lotul se oprește (codul 2), ca la
orice antet de nefolosit.

`meter` (opțional, în antet — NU în `opts`): metrul, ca fapt extern, `"n/d"` cu n, d întregi pozitivi; durata măsurii e
T = 4·n/d pătrimi. Fără el, Stratul 4 deduce T din consistența măsurilor închise sau îl lasă necunoscut.

`relations` = G, graful de relații al NUCLEULUI din `relations.js` (`src/relations/`), calculat numai din `res.lines` și
`res.graph`: fără inspect.js (rulează și cu `INSPECT=0`) și fără carantina LEGACY (D6, D-C1), care nu e portată.
Cheile, în ordinea lor din JS: `frame` (orientarea implicită: fără voturi), `staves`, `systems`, `barlines` (fără
`thick`), `stems` (fără `accidentals`, steaguri, `measure`, `confidence`), `heads` (fără `massId`, `dots`, `measure`,
`confidence`; `duration` = gol ? 2 : 2^−grinzi), `beams`, `beamGroups`, `links {headStem, beamStem}`, `signals`
(semnalele nucleului: `sens-tijă-nedecis`, `umplere-ambiguă`, `grindă-ambiguă`, `contradicție-umplere`,
`poziție-contradictorie` — în JS stau pe măsura primei tije numite; măsurile sunt LEGACY; doar în C++: `scară-alterație`,
`vârf-comun`, `inel-traversat`, `inel-cu-bară`, `tijă-din-grindă`, `tijă-curată-gol`, `cap-prin-gol`, `cap-prin-gol-sens`, `cap-lipit`, `cap-lipit-sens`, `cap-în-afara-portativului`, `sens-din-mărime`, `sens-din-grindă`, `cap-fără-talie`, `tije-pe-aceeași-parte`, `simbol`, `tijă-din-punte`, `grindă-din-punte`, `punte-deschisă`, mai jos), `staffSignals`, `residual`,
`disagree`, `unexplained`, `symbols` (doar în C++, sprint MUSCIMA: cheile, diezii și becarii recunoscuți în imagine, mai jos), `stats`.
Lipsesc, fiind ale carantinei: măsurile, notele întregi, pauzele, punctele, alterațiile, legato-urile, liniile
suplimentare și legăturile lor (liniile suplimentare apar doar ca etichetă `class` pe `relations.unexplained[]`, mai
jos).

**2f (cerneala neexplicată, fără geamăn JS).** `res.residual[]` (Stratul 1): componentele 8-conexe de cerneală pe care
nu le revendică nicio muchie, masă sau primitivă — `{id, class, area, box, contrast, runs, owners, touches{edges, nodes,
masses}}`, fără niciun prag de mărime; `class` (numai prin incidență) = `contur-masă` (nicio muchie, niciun alt nod, o
singură masă atinsă) sau `neexplicat`. `res.disagree[]`: dezacordurile dintre mască și graf/primitive — `kind`
`conexiune` (masca leagă două componente ale grafului; `pixels`, `a`, `b`), `gaură-deschisă` (`face`: hârtie închisă
fără ciclu al grafului pe contur; `class` `contur-conex` dacă elementele conturului formează un singur arbore, altfel
`contur-rupt`), `ciclu-fără-gaură` (o regiune închisă de graful DESENAT — masele ca regiuni 2D, muchiile / nodurile prin
pixelii lor, incidențele nod–masă prin cerneala contactului — fără hârtie, în jurul căreia muchiile singure închid un
ciclu; o coardă a unei mase nu se numără dacă nu închide hârtie), `inel-plin` (`line`: primitivă închisă fără hârtie
închisă înăuntru); fiecare cu `box` și `touches`. `relations.residual[]` / `relations.disagree[]` (același `id`):
`class` (residual: `contur-masă` numai dacă singura masă e un cap clasificat de nucleu, altfel `neexplicat`;
gaură-deschisă: clasa din res), `staves` (prin incidență, altfel prin incluziune între rândurile de margine), `measures
[{staff, bars [stânga, dreapta], crosses}]` (ordinea u față de bare) și `touches {heads, stems, beams, barlines, rows
[[portativ, rând]…], strokes, masses}` (trăsăturile / masele pe care nucleul nu le clasifică).
`relations.unexplained[]` (2f · partea 2, Stratul 3): trăsăturile pe care nucleul nu le clasifică (nici rând de
portativ, tijă, grindă, bară, nici inelul unui cap) — `{id (trăsătura), kind "trăsătură", lineIds, edges, box}` — și
masele care nu sunt capete — `{id (masa), kind "masă", area, box}` —, fiecare cu `staves`, `measures`, `touches` (ca mai
sus) și `stemContacts [{stem, at}]`: nodul comun cu trăsătura unei tije finale e capătul ei `liber`, capătul dinspre
`cap`, un nod interior (`corp`) sau, la o tijă fără sens hotărât, un capăt `nedecis`. Numai incidență; nicio durată.
**Linia suplimentară** (Stratul 3): o trăsătură primește `class: "linie-suplimentară"` și `ledgerHeads` (capetele
servite) dacă e un arc deschis (ori „închis” doar prin masa unui cap clasificat), fără contact `liber` / `nedecis`, cu
toată cerneala dincolo de rândul de margine (|poz| ≥ 2.5) și pe o singură poziție (Δpoz < 1), legată de un cap H prin:
H atins și în dreptul ei (prin cap) · perechea stânga / dreapta care atinge H · tija lui H la capătul dinspre cap, cu H
atins · tija lui H, cu H dincolo de toată linia · H dincolo de toată linia, în dreptul ei, fără atingere; orice tijă
atinsă trebuie să fie o astfel de legătură. Un ciot de o singură parte a capului rămâne neetichetat (identic topologic
cu un punct lipit de cap). Numai poziție, ordine u și incidență; nicio lungime, grosime sau fereastră în S.
Stratul 4 le citește pe toate trei (cheile sunt obligatorii în contractul lui).

**Portativul — geometria adimensională a candidaților** (Stratul 2, `src/relations/staff.cpp`; decizia §3 din
2026-12-10, pilotul P3). Candidații vin, ca până acum, numai din incidențe (D7, D12). Fiecare e măsurat apoi în cadrul
LUI, fără px, fără grosime și fără orizontală presupusă:
- ordinea și echidistanța relativă a celor 4 intervale (mediane transversale pe porțiunea comună a rândurilor vecine,
  E = max / min ≤ 3);
- paralelismul rândurilor (≤ 8° față de direcția candidatului);
- orientarea față de consensul paginii (≤ 6°). Consensul e direcția cernelii tuturor trăsăturilor care sunt rând al
  vreunui candidat, fiecare o dată.
Pragurile acoperă modelul de mână al Pen Test-ului (pași ±35 %, linie scăpată ≤ 6°), cu margine. Pe această geometrie:
- **(1a)** Un candidat valid incompatibil nu intră în conflicte, nu se extinde și nu blochează extinderea altora. E expus
  în `staffSignals`, cu valorile măsurate: `portative-incompatibile` `{rows, witnesses, ordered, E?, parDeg, consDeg,
  decalat?, by?}`. `E` lipsește când rândurile nu sunt ordonate; `decalat` și `by` apar doar la fereastra decalată.
- **(fereastra decalată, pilotul P4)** Un portativ are 5 linii. Pe locul unui al 6-lea rând — un interval adiacent dincolo
  de rândul extrem e (0 sau 4), la ≤ ½ S — se adună cerneala deschisă, străină candidatului (nici rând, nici martor) și
  paralelă cu el (≤ 8°). Dacă ea, pe porțiunea unde se suprapune cu rândul extrem opus, ajunge la ambele lui capete, cele
  5 rânduri sunt o fereastră dintr-o stivă de 6 (falsul „4 linii + grindă”): candidatul e incompatibil ca la (1a), cu
  `decalat` = e și `by` = o trăsătură a celui de-al 6-lea rând. Fără grosime și fără „e grindă”.
- **(1b)** Doi candidați compatibili pe aceeași panglică (suprapuși de-a lungul ȘI pe transversală), cu rangurile
  nealiniate (> ½ S), sunt în conflict și fără trăsătură comună. Un rând al unuia strict între două rânduri consecutive
  ale celuilalt înseamnă că acela sare o linie: e infirmat, cu regula `rând-sărit` în `portative-infirmate`.
- **(2)** Doi candidați compatibili (valizi sau cu un singur martor) cu toate cele 5 ranguri aliniate la ≤ ½ S (mediana pe
  tot rândul, S al perechii) devin unul: fragmentele aceluiași portativ. Condiții: nicio trăsătură pe două ranguri, nicio
  atingere între ranguri, rezultatul rămâne compatibil.
- **(3)** Bara de sistem: o transversală cu ≥ 2 blocuri consecutive disjuncte, fiecare exact cele 5 ranguri ale unui
  candidat compatibil, în ordine și fără altă atingere înăuntru, e martor pentru fiecare. Cerneala dintre portative și de
  la capete nu contează; ≥ 2 portative întregi exclud tijele.
- **(2g, pilotul P4)** Coerența rândului la creștere (unirea propunerilor, ferestrele, linia întreruptă, drumurile
  capăt–capăt): o bucată intră în rangul k doar dacă, oriunde se suprapune de-a lungul cu o bucată a rangului, coincide cu
  ea pe transversală la ≤ ½ S (cadrul și S ale candidatului). Fără suprapunere — continuare peste un gol — regula nu spune
  nimic. Ține bara de început / sfârșit de sistem și grinzile departe de rânduri; e condiția ferestrei decalate.
- **(W3, pilotul P5-STEMS, aprobat 2026-12-11) martorii conduși de bandă.** Pe candidații compatibili NEVALIZI (un singur
  martor), înaintea extinderii (pașii 5–6): o transversală t — deschisă, nu rând — a cărei secvență de atingeri trece
  monoton prin cele 5 ranguri ale unui candidat (regula 4) sau, ca bară de sistem, prin ≥ 2 blocuri disjuncte de câte 5
  ranguri ale unor candidați compatibili (regula 3), când fiecare trăsătură atinsă e un rând al candidatului sau o
  **bucată din bandă**: deschisă, nici rând nici martor al vreunui candidat compatibil, cu toată cerneala la ≤ ½ S de
  exact un rang al exact unui candidat compatibil nevalid (rangul = dreapta de direcție θ a candidatului la mediana
  transversală a rangului, modelul de la (2)). Bucățile din bandă intră în rânduri (garda 2g), deci t devine martor;
  validarea rămâne D7 / D12 ii (≥ 2 martori), neschimbată. Doar candidații compatibili ocupă trăsături. Bucățile de linie
  care lipsesc se termină în joncțiuni cu simboluri, nu în vârfuri de peniță: continuitatea locală coliniară e murdară
  (pilotul P5), banda unui rang nu. Pe V1: portative OK 34 → 40, 0 amestecate.

**Portativele din imagine** (sprint MUSCIMA, Blocul 1; CLAUDE.md §7, doar pe ramura `idsr/muscima-sprint`;
`src/relations/staffimg.cpp`). Stratul 2 citește și masca de cerneală a Stratului 1 (`InkModel`, cadrul de lucru), cu
mărimi calibrate pe pagină, fără prag în px și fără orizontală presupusă:
- **θ**: direcția cu cea mai mare concentrare a proiecției cernelii, Σ h² · L / n² (h = histograma pe normală, n =
  cerneala, L = întinderea proiecției; adimensională, deci latura scurtă a paginii nu câștigă), căutată pe toate cele
  180° (grosier la 0,5°, apoi fin la 0,02°);
- **t** = moda lungimilor rulărilor de cerneală pe normala lui θ (grosimea liniei), **D** = moda distanțelor dintre
  centrele rulărilor subțiri (≤ 2t) consecutive (pasul liniilor); toleranța transversală eps = max(t, D/5);
- **pieptenii**: pe fiecare coloană a cadrului θ, 5 rulări subțiri consecutive echidistante la eps; urmărirea lor de-a
  lungul liniilor (gol ≤ 6D, deplasare ≤ eps), unirea pistelor coliniare, dominanța (pista mai mică suprapusă la ≤ 4D +
  eps cade), întinderea ≥ 4D; liniile = mediane pe coșuri de lățimea D, extinse cât timp ≥ 3 din 5 linii au cerneală.
**Fuziunea** (`fuseImageStaves`, după `staffCore`): imaginea se folosește doar dacă direcția rândurilor candidaților din
graf (media pe unghi dublu, ponderată cu cerneala) e la ≤ 6° de θ (pragul de consens aprobat). Trăsăturile din banda
liniei k: deschise, alungite de-a lungul liniei, cu cel mult t puncte la > 1,5 t de linie (abaterile scheletului la
joncțiuni). Un candidat din graf cu rangurile pe liniile unui portativ din imagine (în orice sens) e păstrat și
completat; candidații contrazis de imagine cad; un portativ din imagine fără candidat devine portativ nou, dacă toate
cele 5 rânduri au cerneală. Banda intră în rânduri doar dincolo de întinderea rândului existent (în interior, cerneala
din bandă poate fi peretele comun al unui cap cu linia) și doar fără **vârf liber**: un capăt din interiorul portativului
(la > D de capetele lui) fără altă trăsătură și fără masă — o linie de portativ nu se termină în mijlocul portativului
(steagul izolat, liniuța, punctul rămân simboluri). **Ordinea pe linie** (sprint MUSCIMA): nu e vârf liber nici capătul
care are în față bucata următoare a aceleiași linii peste un gol pe care nicio altă bucată din bandă nu-l acoperă (linia
tipărită are goluri de hârtie de 2–3 px; scheletul se rupe sub pauza doime așezată pe linie), nici cel dincolo de care
linia nu mai are nicio bucată (capătul liniei: întinderea pieptenelui poate include acolada sistemului). Un fragment de
lângă o linie continuă are capetele acoperite de bucata liniei și rămâne vârf liber. Pe V1: portativele stricte 91 → 93
/ 94, 0 amestecate (W-38 portativul 6: rândul din mijloc era bucata unei pauze; W-21 parțial → găsit). **Cotul
capătului** (sprint MUSCIMA): o trăsătură respinsă doar de punctele aflate la < ½ D de capetele ei (scheletul liniei
cotește acolo spre nodul joncțiunii cu simbolul care o taie: 3 puncte la 4–6 px pe W-40, peste limita de t puncte) intră
în bandă dacă are un trup pe linie — punctele din bandă de dincolo de coate se întind pe u cel puțin un spațiu D — și
nicio altă trăsătură din banda aceleiași linii nu i se suprapune pe u (o grindă culcată pe linie stă peste bucata liniei
de dedesubt; bucățile liniei, rupte la joncțiuni, sunt disjuncte). Fără trupul de un spațiu, bucățile de cap lipite de o
linie intrau în rând și rupeau grinda din partitura de la relations-cpp [1]; fără condiția trupului deloc, 19 portative
amestecate. Pe V1: portative stricte 93 → 94 / 94 (W-40 portativul 2: linia de jos avea doar bucăți cotite), capete
+5, tije +4, grinzi +5 (FP 67 → 61), bare +2; P9 +2 celule (`e.portativ`, S4 / S3). Semnalele (doar
când fuziunea schimbă ceva): `portativ-din-imagine`
`{action: nou | completat | unit | fără-rânduri, cols, added, dropped, note}` și, pe pagină, `portative-imagine`
`{thetaDeg, t, D, staves}`. Pe V1: portative OK 40 → 91 / 94, 0 amestecate; grinzi găsite 148 → 226.
**Interiorul rândului** (maratonul #2): la un candidat aliniat, bucata din bandă din interiorul întinderii rândului
intră și ea în rând când (1) cerneala liniei de-a lungul ei, fără câte D/4 la capete, are grosimea mediană pe normală
sub dublul medianei grosimii aceleiași linii pe tot portativul (rularea pe normală care conține cerneala cea mai
apropiată de linie, la ≤ 1,5 t, plafonată la D — mărime auto-calibrată pe linie, mandatul §7) și (2) nu e urma unui
simbol pe linie. Partea unui capăt de bucată = în ce parte a normalei ies din banda liniei celelalte trăsături din
nodul lui (punctul lor cel mai depărtat de linie, dincolo de 1,5 t). Refuzată: (i) bucata cu un capăt din care nu iese
nimic (fără masă) și cu celălalt atins dintr-o singură parte — continuă pe linie trăsătura care se oprește pe ea
(grinda trasă din vârful tijei de-a lungul liniei, P2a#2; conturul unui cap, P4b#2); (ii) peretele: ambele capete
atinse din aceeași singură parte, iar trăsăturile lor se leagă prin cerneală care nu e linie (trăsăturile benzii ori
ale rândurilor alungite pe θ nu contează) în întinderea bucății ± D — capul gol culcat pe linie (P9 P1-1.S8.φ0).
Bucățile liniei dintre tijele unui grup cu grinzi (W-07, W-37, W-43) rămâneau trăsături neexplicate care atingeau
tijele. Pe V1 (cu tija sub grindă, mai jos): capete 1894 → 1941 (76,4 %), precizie 81,3 → 81,8 %; tije 1868 → 1906
(81,6 %), precizie 83,3 → 83,5 %; grinzi găsite 330 → 349 (49,6 %), precizie 83,4 → 89,9 %; L4 0 minciuni, `dovedit` 7
+ 1 rezolvat (identic). Fără (2), Pen Test pierdea P2a#2, P4b#2 și P9 P1-1.S8.φ0; cu (2) Pen Test / P9 identice, P10
+1 (P10a#1 `m.durate`); pe 26 × 1 imaginea doar completează un rând (`completat`, nimic scos).

Geometria de ieșire (`staffGeometry`) rămâne neschimbată.

**Cheile din imagine** (sprint MUSCIMA, Blocul 2; CLAUDE.md §7, doar pe ramura `idsr/muscima-sprint`;
`src/relations/symbols.cpp`, apelat din `build()` înaintea nucleului). Cerneala imaginii (`InkModel`) cu liniile fiecărui
portativ scoase (pe fiecare rând modelat, rularea pe normală care conține linia, căutată la ⌈t⌉, se șterge dacă e ≤ 2t +
un pas: t = grosimea liniilor portativului), apoi componentele 8-conexe ale cernelii rămase. Fiecare componentă primește
portativul ei, întinderea pe u (în S, de-a lungul portativului) și pe poziții (în trepte pe normala lui: 0 = linia din
mijloc, ±2 = liniile de margine), găurile (hârtie 4-conexă închisă de ea, de cel puțin t² pixeli) și tăieturile celor
4 spații (de câte ori o parcurge fiecare spațiu, de-a lungul lui). Candidații: componentele portativului, în bandă (nu
cu totul dincolo de o treaptă peste marginile lui), fără cerneală pe alt portativ, care își părăsesc treapta și nu sunt o
transversală pe tot portativul fără găuri (bara de început). PRIMUL candidat pe u e o cheie dacă forma lui o spune:
- **sol**: trece de linia de sus, coboară sub cea de jos cu mai mult de o treaptă, închide hârtie și taie spațiile de
  cel puțin 6 ori în total, de cel mult 4 ori fiecare (o componentă care a înghițit note taie mai des și rămâne necitită);
- **do**: ajunge la ambele linii de margine fără să le depășească cu o treaptă și taie FIECARE spațiu de cel puțin 2 ori;
- **fa**: corpul taie linia fa (poz −1) și stă în portativ deasupra ei (nu trece de linia de sus cu mai mult de o treaptă:
  o tijă de notă care urcă peste portativ nu e bucla cheii), urmat imediat (primele trei componente de după începutul lui,
  de cel puțin t² pixeli) de două puncte care nu-și părăsesc spațiul, unul deasupra liniei fa, celălalt dedesubt,
  suprapuse pe u.
Bucățile aceleiași chei rupte de ștergerea liniilor (centrul în cutia cheii) intră în cheie. Nicio lungime, grosime de
trăsătură sau prag în pixeli: doar S, t și pozițiile în trepte ale portativului; nicio orizontală (totul în cadrul θ).
**În nucleu** (`noteCore`): o trăsătură a grafului e a simbolului dacă simbolul are cel puțin jumătate din punctele ei cu
cerneală (pixelul de cerneală cel mai apropiat, la ≤ 2 pixeli de lucru; punctele de pe o linie de portativ scoasă nu
votează), la fel o masă (pixelii ei) și un inel (punctele lui: hârtia închisă de cheie și de liniile portativului, ori de
cheie și de bara de început). Trăsăturile simbolului ies din candidații de tijă (ca la vârful comun), masele și inelele lui
nu mai sunt regiuni de cap, nu sunt bare (o bară de sistem care atinge cheia rămâne bară) și nici `cap-posibil` (b7);
`build()` le scoate din `unexplained`. Ieșirea: `relations.symbols[]` `{id, kind (cheie-sol | cheie-fa | cheie-do | diez | becar-sau-diez),
staff, strokes, edges, masses, u [u0, u1], pos [p0, p1], note}` și semnalul `simbol` `{symbol, staff, strokes, note,
heads: [], stems: []}`. Pe V1: 61 de chei (sol 32, fa 23, do 6), toate pe cerneala cheii MuNG de același fel (din 95);
capete FP 536 → 499, tije FP 492 → 458, grinzi FP 60 → 57, bare FP 30 → 25; 0 capete, 0 bare reale pierdute, o tijă
(legată de punctul cheii fa de pe portativul de dedesubt, W-46). Corpusul L4: 88 → 97 de afirmații corecte, 0 minciuni.
Cheia citită NU intră (încă) în `.idsr` PERF.clefs / înălțimi: rămâne `sol-implicită`, `provizorie`. Testul:
`test/relations-cpp.js` [14] (pozitiv F8s / F8f / F8d, negativ pe restul corpusului, partitura de la [1], cele 39 de
scene PT, P9, P10).

**Diezii și becarii din imagine** (Blocul 2, familia a doua; același `symbols.cpp`, după chei, pe componentele care nu
sunt chei). O componentă cu cel puțin o gaură e alterație dacă:
- are **exact o celulă** (hârtie 4-conexă închisă, de cel puțin t² pixeli), cu centrul în jumătatea din mijloc a
  componentei pe ambele axe (u și normala); o alterație lipită de o notă își păstrează celula în mijloc, o notă cu bucla
  ei la capăt nu;
- are **șine** pe scheletul ei (Zhang–Suen). O șină e un braț de la un vârf liber al scheletului până la primul pixel
  cu ≥ 3 vecini și trebuie să îndeplinească toate condițiile:
  - mai lung decât penița (pw = 2 · aria / perimetrul componentei);
  - transversal: |ΔV| > |ΔU| în cadrul θ;
  - cu vârful dincolo de celulă pe normală;
  - pornește din celulă: joncțiunea e pe bucla celulei (ori vecină cu ea), ori la cel mult o peniță de ea de-a lungul
    portativului.

  Partea fiecărei șine (stânga / dreapta) se ia după vârful ei față de centrul celulei; testul e simetric la oglindire
  (un becar grăbit, desenat dintr-o trăsătură cu buclă, își are șinele „în oglindă”: chiralitatea pică Pen Test-ul).

**Felul alterației:**
- șine în sus și în jos de ambele părți → **`diez`**;
- o diagonală plus a treia șină → **`diez`**;
- exact o diagonală (în sus de o parte, în jos de cealaltă) → **`becar-sau-diez`** (un diez cu două șine
  nerecunoscute arată la fel).

**Bemolul nu e recunoscut.** Topologic e o doime cu tija în sus (P6c), deci rămâne ipoteză, ca înainte.

**În nucleu**, regulile sunt cele de la chei, plus una: cerneala unui simbol nu leagă și nu e bucată de grindă. Concret,
trăsăturile simbolului sunt sărite la:
- legătura prin cerneală a tijelor (`reachesOther`);
- candidații goi de la scara alterației;
- treapta scării;
- bucățile de grindă, împreună cu orice trăsătură care atinge o masă ori un inel al simbolului (incidență: regula
  simbolului scoate regiunea dintre capete, nu face din cerneala care pleacă din ea o grindă; W-47: altfel o grindă
  înghițea bara);
- vârful liber al ciotului.

**Pe V1:**
- 142 de alterații (diez 84, becar-sau-diez 58), toate pe cerneala unui diez / becar MuNG, cu o excepție: un
  „y” de pauză de optime cu un por închis (W-37);
- capete FP 499 → 467 (precizie 78,6 → 79,7%), tije FP 458 → 421 (80,1 → 81,4%);
- grinzi găsite 297 → 298, bare găsite 238 → 239;
- 0 capete, 0 tije, 0 grinzi și 0 bare reale pierdute; L4 pe V1 cu metrul dat: 6 afirmații, 0 minciuni.

**Limita documentată (tiparul).** La șaisprezecimea tipărită a corpusului, cele două steaguri se ating și închid cu tija
o lentilă. Ea se citește ca becar cu două șine: vârful steagului e o șină, ciotul tijei de sub steaguri e cealaltă. Capul
și restul tijei nu au vârf liber, iar nota își pierde capul. Cazurile sunt F2.tipar-curat.0, F2.tipar-curat.2 (două) și
F5.tipar-curat.1, toate în măsuri deja `incomplet` / `necitit`: nicio afirmație schimbată, 0 minciuni.

Separatoarele încercate nu despart curat lentila de becarul de mână cu buclă fără să piardă alterații reale pe V1, deci
limita rămâne deschisă:

| separator încercat | ce pică |
| --- | --- |
| chiralitatea | Pen Test-ul |
| întinderea șinelor | −10 diezi pe V1 |
| joncțiunea aproape de celulă și pe normală | −31 de alterații |
| toată cerneala de dincolo de celulă poartă o șină | −16 diezi |
| o masă cu totul dincolo de celulă | la marginea de proporție, ca un becar real de pe W-48 |

**Corpusul L4:** 97 / 97 / 0, amprenta 45fa97575f53a300 → 8a6ef5e99b0b4760. Se schimbă cinci măsuri, fiecare cu un
eveniment mai puțin:
- un eveniment fals scos (F7.tipar-greu.0 m0: becarul citit notă);
- patru note reale pierdute (limita de mai sus: F2.tipar-curat.0 m0, F2.tipar-curat.2 m0 și m1, F5.tipar-curat.1 m2).

**Testul:** `test/relations-cpp.js` [15]:
- pozitiv F7: felul compatibil, niciodată bemol; nimic pe cerneala lor; cel puțin 12;
- negativ: corpusul fără alterații, doar limita documentată; partitura de la [1] — fiecare pe un diez / becar desenat;
  PT / P9 / P10 la [14].

**Tijele — stem-first** (Stratul 3, `src/relations/notes.cpp` · `noteCore`; deciziile D-SF-1…6 din 2026-12-10, pilotul
P-SF1). Capetele se ancorează numai pe tije, iar tijele vin numai din candidații de mai jos. Excepția explicită din
CLAUDE.md §3 (doar pentru candidații de tijă) folosește cadrul θ al portativelor (`staffGeometry`: `d0` = direcția,
`n0` = normala) și pozițiile `staffPosProv` (în S: 1 = un spațiu = două trepte):
- **(S0) candidatul de tijă**: o trăsătură deschisă cu două capete, nici rând de portativ, care e
  - **T** (transversală): coarda capăt→capăt are |Δ·n0| > |Δ·d0| (≤ 45° față de normala portativului; nicio verticală
    absolută — cadrul e al portativului, oricât de rotit);
  - **P** (schimbă treapta): pozițiile capetelor, pe portativul cel mai apropiat de mijlocul coardei, diferă cu ≥ ½ (o
    treaptă). Adimensional, fără pixeli: o tijă poate fi oricât de scurtă sau de lungă dacă trece de o treaptă. Treapta
    lui P e distinctă de cele două trepte (|Δpoz| < 1) ale brațului de linie suplimentară;
  - **ne-bară**: nu trece monoton, fără regiune, prin toate cele 5 rânduri ale aceluiași portativ.
  **(bara prin geometria rândurilor, sprint MUSCIMA; pasul 7)** Portativele din imagine (Blocul 1) au rânduri fără
  trăsături în graf, iar incidența nu vede liniile pe care bara le taie. O trăsătură transversală (în cadrul θ al
  portativului) care nu atinge prin incidență cele 5 rânduri e totuși bară dacă pozițiile pe portativ ale nodurilor ei trec
  MONOTON de la un spațiu exterior la celălalt (capetele cu |poz| între 1,5 — mijlocul spațiului exterior — și 2,5 — ½
  spațiu dincolo de linia exterioară) și ambele capete sunt LIBERE (la capete doar rânduri). Garda capetelor și fereastra
  resping, nu inventează: coada unei chei e legată de restul cheii, tija unei note își poartă capul. Pe V1: bare 51,8% →
  73,8% recall, precizie 87,8% → 90,0%; corpusul: 3 bare adevărate câștigate, 1 falsă (coada cheii fa, F8f.mână-rapid.1).
  **(candidat-tijă)** La sfârșitul nucleului, candidații izolați — fără regiune și fără contact, curați, cu ambele capete
  libere de altă cerneală decât rândurile și unul în hârtie, nu scară, nu vârf comun — sunt cerneală de tijă
  (`NoteCore::stemInk`); în `build.cpp`, dacă rămân neexplicați (și nu sunt tije de aceeași parte ori brațe de linie
  suplimentară), primesc clasa `candidat-tijă`: Stratul 4 nu afirmă măsura pe care o acoperă (regula b6). Rămân materie
  pentru ipoteze (steag / punct).
  **(pinten · maratonul #2)** În `build.cpp`, o trăsătură neclasificată care, în afara rândurilor, atinge DOAR capătul
  liber al unei singure tije (niciun cap, grindă, bară ori masă) și al cărei schelet nu e mai lung decât lățimea peniței
  măsurată pe ea primește clasa `pinten`: urma scheletului în cerneala vârfului (cârligul ridicării peniței). Poarta
  cernelii (imaginea): de o parte și de alta a vârfului, între ½ S și S, rândul cel mai apropiat rămâne sub de două ori
  grosimea liniei măsurată pe tot rândul — altfel o grindă ori un steag pleacă din vârf de-a lungul liniei (absorbit de
  rând). Stratul 4 o citește ca explicată (ca linia suplimentară). Pe V1: 8 pinteni (7 refuzați de poartă, toți început de
  grindă ori steag MuNG); metrul D-L6: dovedit 5 → 7, 0 minciuni.
  **(cap-în-cot · maratonul #2)** În `notes.cpp`, capul tras din aceeași trăsătură cu tija: un candidat curat fără regiune a
  cărui muchie de capăt (Stratul 1 pune un nod acolo unde se schimbă primitiva) e de-a lungul portativului, pe o singură
  poziție care își acoperă treapta (cerneala, ca la `cap-lipit`) și mai mică decât restul, iar restul trăsăturii rămâne
  tijă: (T), (P) pe coarda lui și monoton pe normala portativului (toleranța: lățimea peniței măsurată; arcul cheii fa
  urcă și coboară). În cot și în vârf: doar trăsătura și rândurile. Capul e muchia de capăt (regiune-liniuță), iar tija
  se termină în nodul cotului (`build.cpp`). Semnalul `cap-în-cot`. Pe V1: capete +11 / 0 false, tije +11 / 0, grinzi
  găsite +4 (W-07: capetele-liniuță trase fără ridicarea penei); L4, corpus, Pen Test / P9 / P10, stres identice.
  **(inelul mai mic decât un cap · maratonul #2)** Sensul răsturnat (`cap-prin-gol-sens`, `cap-lipit-sens`) primește și
  tijele al căror cap ales e un INEL mic: bucla din colțul grindă–tijă ori a unui steag, citită drept cap gol. Măsura e
  aceeași ca la pete (raza discului înscris < 0,2 S), luată pe inelul UMPLUT (`ringInR`): hârtia de afară se umple pe o
  rețea de 1 px din scheletul muchiilor (legate de nodurile lor), iar raza e distanța până la conturul exterior plus
  jumătate din lățimea peniței măsurată acolo — tija trasă prin capul gol (o coardă) nu-l micșorează (W-40: doimea cu
  tija trasă prin cap 0,48 S, bucla din colțul tijei 0,19 S). Răsturnarea cere în continuare capul valid de la vârful
  liber. Pe V1: capete
  +5 / −3 false, tije +2 / 0; L4, corpus, Pen Test / P9 / P10, stres identice. Aceeași măsură intră în SENS-mărime: un
  inel e „de mărimea unui cap” doar dacă forma lui umplută cuprinde discul de 0,2 S (bucla mică de la capătul tijei pe o
  linie ori în colțul grinzii nu mai blochează sensul unei pătrimi): V1 capete +3 / −1 false, grinzi +1; corpus
  rebaseline `4625fe2bf3a180fd` (F2.mână-îngrijit.0 m1: `necitit` → `incomplet`/a2 cu toate cele 6 note citite;
  97 / 97 corecte, 0 minciuni).
  **(colțul grinzii în trăsătura tijei · maratonul #2)** Când Stratul 1 trage tija și grinda ei într-o singură trăsătură
  (D-2d-11), segmentul de ieșire al tijei (`build.cpp`) se termină în nodul de după care restul trăsăturii, până la
  capătul liber, stă de-a lungul portativului (|Δ·d0| ≥ |Δ·n0|), iar partea dinspre cap până acolo e transversală. Doar
  ordinea pe trăsătură și proiecțiile pe θ / θ + 90°, nicio lungime; topologia nu se schimbă. Pe V1: tije +10 / −11
  false (79,9 % / 83,1 %), capete identice; L4, corpus, Pen Test / P9 / P10, stres identice.
  **(capul tras în trăsătura tijei · maratonul #2)** La celălalt capăt: când trăsătura tijei intră în cerneala capului și
  se termină acolo, segmentul se termină în primul nod (dinspre capătul liber) care e cerneala regiunilor tijei, dacă
  toate nodurile de acolo până la capăt sunt cerneala lor (acordurile și tija trasă prin cap nu se scurtează). Incidența
  nod–regiune și ordinea; nicio lungime. Pe V1: tije +1 / −5 false (79,9 % / 83,3 %); L4, corpus, Pen Test / P9 / P10
  identice; pe paginile de stres se schimbă doar geometria tijelor (capătul dinspre cap), Stratul 4 identic.
  **(grinda culcată pe linie · maratonul #2)** O grindă trasă de-a lungul unei linii de portativ nu are trăsătură
  proprie: Stratul 1 o înghite în rând. În `build.cpp`, două tije vecine (în ordinea pe θ) fără grindă, cu cap, ale căror
  capete libere cad în cerneala aceluiași rând, se leagă printr-o grindă dacă, între ele (fără câte S/4 la capete),
  cerneala rândului din imagine nu are niciun gol și grosimea ei mediană pe normală e ≥ 2 × mediana grosimii acelui rând
  pe tot portativul (mărime auto-calibrată pe rând, mandatul §7). Pe V1 raportul e bimodal: din 1023 de perechi vecine,
  54 au raportul ≥ 2 și toate au grindă desenată; 969 au raportul < 1,5 (16 dintre ele cu grindă desenată, ratate);
  niciuna între 1,5 și 2, deci orice prag din [1,5; 2] alege aceleași perechi. Tijele astfel legate ies din semnalul `grindă-ambiguă` (imaginea a hotărât) și își
  pierd alternativa cu același număr de grinzi. Pe V1: grinzi 313 → 330 găsite (46,9 %), precizie 82,7 → 83,4 %;
  capete, tije, L4, corpus, Pen Test / P9 / P10, stres identice.
  **(tija sub grindă · maratonul #2)** În `build.cpp`, după `keep`: o tijă cu cap și fără grindă al cărei vârf liber cade
  în deschiderea unei grinzi — pe θ strict între două tije ale ei de pe același portativ, toate cu vârful liber de
  aceeași parte a capului ca ea, iar grinda trece dincolo de vârf (pe normală: cap, vârf, grindă) — primește a doua
  citire: în grupa grinzii, cu numărul de grinzi al celei mai mici dintre tijele vecine (≥ 1). Semnal `grindă-ambiguă`
  („sub grindă” / „fără grindă”); Stratul 4 nu afirmă citirea fără grindă decât dacă ecuația o alege. Ordinea pe θ și
  pe normală; nicio lungime. Măsurat pe interiorul rândului fără poarta urmei de simbol: fără ea, două măsuri W-05
  afirmau o grupă citită greșit (tija oprită înainte de grinda ei); cu ea, 0 minciuni. Pe V1 (forma portată) 36 de tije
  primesc semnalul: toate cele 25 potrivite cu MuNG sunt în grindă, 11 sunt tije false (litere, alterații).
  **(cap-posibil)** La sfârșitul nucleului, fiecare masă de mărimea unui cap — raza discului înscris ≥ 0,2 S (S al
  portativului ei), nu colț de scară, nu vârf comun — e cerneală de cap (`NoteCore::headInk`); în `build.cpp`, dacă rămâne
  neexplicată, primește clasa `cap-posibil`: Stratul 4 nu afirmă măsura pe care o acoperă (regula b7). Pe V1 regula
  oprește o singură măsură, minciuna latentă W-04 portativul 2 măsura 2 (grinda nu atinge tijele, două capete omise —
  masele de r = 0,28 S); pe corpus costă 6 afirmații (punctele cheii fa: F8f, și capătul unui legato tipărit: F10).
  O trăsătură cu regiune care nu e candidat nu mai e tijă (fragmentele de linie de portativ, de linie suplimentară, de
  grindă și bucățile de alterații dispar din tije). Fără portative (fără cadru), regula de dinainte rămâne: orice
  trăsătură deschisă cu regiune.
- **(SENS, pilotul P5-STEMS + SENSD, runda F8d; aprobate 2026-12-11)** Un candidat cu regiuni la AMBELE extreme rămâne
  tijă (cerneală de tijă, fără capăt liber și fără cap atașat): care capăt e capul nu se decide, regiunile sunt numite doar
  în semnalul `sens-tijă-nedecis` (în ieșire: `stems` și `heads` = capetele de ieșire de pe acele regiuni, adesea niciunul);
  Stratul 4 vede o tijă fără cap, deci nicio afirmație. Condiția (SENSD):
  regiunile de la cele două capete sunt disjuncte — aceeași regiune la ambele capete înseamnă că trăsătura e o bucată din
  conturul ei (o buclă), nu o tijă, și se lasă ca înainte (pe V1, 13 asemenea bucle: 0 tije reale). **(SENS-mărime,
  sprint MUSCIMA)** Când exact un capăt are o regiune de mărimea unui cap — inel, ori masă cu raza discului înscris
  ≥ 0,2 S (S al portativului, calibrat pe pagină) —, acela e capul, iar celălalt capăt (joncțiunea steagului, colțul
  grinzii) devine partea liberă; semnalul `sens-din-mărime` {stems, heads, note}. Pe V1: +17 capete (FP +3). Un inel e
  de mărimea unui cap doar dacă e conturul lui propriu: niciun alt candidat nu-i atinge nodurile și marginea lui nu e
  făcută și din cerneala acestei tije — altfel e celula dintre tije și grinzi ori bucla unui steag întors în tijă (pe V1, la
  toate cele 27 de tije adevărate cu inel la un capăt și masă la celălalt, capul era masa): +11 capete, P9 +6 celule.
  **(sensul din grindă, sprint MUSCIMA)** Când AMBELE capete au o regiune de mărimea unui cap, decide C4 extins la inele:
  capătul din a cărui regiune — masă ori inel (grinda trasă dublu închide hârtie la joncțiunea cu tija) — cerneala care
  nu e rând ori candidat ajunge la ALT candidat de tijă e colțul grinzii; capul e celălalt capăt (doar regiunile lui care
  nu ajung), doar dacă exact un capăt ajunge. Semnalul `sens-din-grindă` {stems, heads, note}. Pe V1: +12 capete, 0 FP,
  +2 grinzi; Pen Test / P9 / P10 / corpus identice.
- **(talia, sprint MUSCIMA; `build.cpp`)** Despicarea unei mase cu lobi în fante diferite lasă o tăietură ambiguă
  (`cap-sau-acord`: talia rând-între-spații ori două spații cu rândul dintre ele). Cerneala o hotărăște când masa NU are
  talie: profilul lățimii ei de-a lungul segmentului dintre centrele celor două grupuri de lobi (o felie pe pixel, lățimea
  pe normala segmentului) nu are nicio felie interioară mai îngustă decât capătul mai îngust cu mai mult de o grosime de
  rând (calibrată pe portativ). Două capete lipite se îngustează unde se ating contururile lor; o pată umplută dintr-o
  mișcare, nu. Fără talie: un singur cap, în fanta dintre grupuri; acordul rămâne alternativa expusă (`cap-fără-talie`
  {heads, stems, readings ["un cap", "acord"], alternatives [{reading "acord", pos}], note}). Pe V1: talia acordurilor
  reale 11–18 px, a capetelor alungite despicate ≤ 1,4 px (cu 6 excepții); capete FP 700 → 615, recall −3, 87 semnale.
- **(contactul prin nod comun, sprint MUSCIMA; `build.cpp`, D11)** Regula de acord a contactului (o masă fără tijă care
  atinge o masă cu tijă intră în acordul ei doar dacă un rând le desparte fantele) primește și atingerea printr-un NOD AL
  AMBELOR MASE, nu doar printr-o muchie fără primitivă: două capete de acord lipite pe tijă, iar scheletul a pus atingerea
  într-un nod comun — același fapt de incidență, alt accident al scheletului. Fanta unei mase e a CORPULUI ei (lobul cu
  discul înscris cel mai mare, primul la egalitate), nu a tuturor lobilor: gâturile mici de la locul atingerii stau, prin
  chiar atingerea lor, peste rând. Pe V1: capete +19 TP (1693 → 1712, 67,3 %), FP +2 (precizie 75,5 %); L4 0 minciuni;
  corpus, Pen Test, P9, P10 și paginile de stres identice. Respinse: punțile prin trăsături scurte între două mase (+0 TP,
  +2 FP) și prin trăsăturile tijelor (+6 TP, +35 FP).
- **(inelul traversat, sprint MUSCIMA; `notes.cpp`, după vârful comun)** Un INEL din care cerneala a cel puțin doi
  candidați de tijă distincți pleacă de AMBELE părți după normala portativului (brațele = părțile candidaților dinaintea
  primului și de după ultimul contact cu inelul) nu e cap gol: celula unui diez / becar, hârtia dintre coloanele unei chei
  do, bucla steag–tijă. Un cap gol își poartă tija de o parte; tija care depășește capul (P6b) ori tija unui acord e o
  singură trăsătură și rămâne. Contactele cu inelul se scot ca la vârful comun; semnalul `inel-traversat` {strokes, note}.
  Pe V1: capete FP 573 → 543 (TP −3, precizie 73,3 %), tije FP 523 → 480 (TP −5, precizie 76,5 %), L4 necitit 42 → 36;
  corpus 93 → 94 afirmații; Pen Test / P9 / P10 identice (prima variantă, cu un singur candidat, pierdea P6b#1 și C1#1).
- **(o tijă pe o parte, sprint MUSCIMA; `build.cpp`, lângă linia suplimentară prin cap)** Un cap poartă cel mult o tijă
  pe o parte (două voci pe un cap: părți opuse după normala portativului). O regiune la care ≥ 2 tije își au capătul liber
  de aceeași parte nu e cap — verticalele unui diez prin celula lui centrală, bucla unei chei, joncțiunea tijă–steag luată
  drept cap: tijele acelea nu se păstrează, cerneala rămâne neexplicată; semnalul `tije-pe-aceeași-parte` {strokes, heads,
  side, note}. Generalizează vârful comun (care cere ca regiunea să atingă doar capătul candidatului). Pe V1: tije FP
  619 → 521 (69 de diezi), recall −10 (tije cu steag a căror joncțiune era luată drept cap), capete FP 615 → 570.
- **(S2)** Un candidat de tijă nu e bucată de grindă (grinda rămâne lanțul de incidență între părțile libere a ≥ 2 tije,
  cu Menger).
- **(C4) colțul grindă–tijă**: un candidat cu regiuni la ambele extreme, dintre care exact o extremă e masă din care se
  ajunge — prin trăsături care nu sunt nici rând, nici candidat, și prin masele lor — la ALT candidat: acea masă e
  cerneala comună a grinzii cu tija, nu un cap; nodurile ei trec pe partea liberă a tijei.
- **(H1-ciot′) tija ruptă la o joncțiune**: un candidat fără regiune, din nodul unui capăt al căruia pleacă un ciot —
  trăsătură deschisă, nici rând, nici candidat, T și fără schimbare de treaptă — care atinge exact o regiune, neatinsă
  direct de alt candidat; condiția ține la un singur capăt. Capul e atins prin ciot.
- **(lanț)** Partea liberă a unei tije continuă peste linia portativului: în nodul liber se întâlnește exact un alt
  candidat, fără regiune și care nu e tijă, iar în nod nu mai e nimic altceva decât rânduri; iterativ.
- **(tija din grindă, sprint MUSCIMA, Blocul 3; CLAUDE.md §7)** Grinda e definită de legătura ei topologică între capetele
  tijelor. Un candidat fără regiune A devine tijă dacă: (i) un capăt al lui e atins de un lanț de bucăți de grindă
  (trăsături nici rând, nici tijă, nici candidat, fără regiune, legate prin noduri comune) care mai atinge partea liberă a
  unei tije ori capătul altui candidat fără regiune, toate prinderile de aceeași parte după normala portativului; (ii) A se
  termină acolo (nicio altă trăsătură transversală ori candidat nu continuă în nod: verticala diezului trece prin
  încrucișare); (iii) doar un capăt al lui A e prins (arcele unui inel deschis sunt prinse la ambele); (iv) la celălalt
  capăt stă o masă la ≤ ½ S (S al portativului, calibrat pe pagină): golul de hârtie dintre tija scrisă în grabă și capul
  ei. Masa nu e colț, vârf comun, atinsă direct de un candidat ori capul altei tije. Fără masă A nu devine tijă (o tijă
  fără cap ar bloca măsura: experimentul fără (iv) dădea +230 de tije pe V1, dar corpusul pierdea 25 de afirmații).
  Semnalul `tijă-din-grindă` {stems, heads, note}. Pe V1: tije 1362 → 1415 (FP +3), capete 1298 → 1349, grinzi 226 → 241.
- **(tija curată cu cap prin gol, sprint MUSCIMA, Blocul 3)** Un candidat fără regiune A devine tijă dacă: (i) e curat — în
  nodurile lui interioare nu-l atinge nicio trăsătură transversală, niciun alt candidat și nicio trăsătură cu regiune
  (doar rânduri ori trăsături de-a lungul portativului fără regiune: o linie suplimentară, o grindă care o traversează); (ii) la exact un capăt — un vârf liber: în afara rândurilor nu-l atinge nimic — stă o masă la ≤ ½ S
  (golul de hârtie); cu masă la ambele capete sensul nu se decide și A rămâne în afară; (iii) masa are mărimea unui cap:
  raza discului înscris ≥ 0,2 S (un cap umple o treaptă; pe V1 capetele găsite au p10 = 0,23 S) și nu e colț, vârf comun,
  atinsă direct de un candidat ori capul altei tije. Semnalul `tijă-curată-gol` {stems, heads, note}. Pe V1: tije
  1415 → 1513 (FP +7; precizie 70,6 → 71,7 %), capete 1349 → 1450. Limita cunoscută: în corpus (F3 tipar), punctul de
  staccato lângă arcul deschis al unui cap gol (măsura rămâne neafirmată).
- **(capul prin gol: bucata separată, sprint MUSCIMA; `notes.cpp`, după tija curată cu cap prin gol)** Capul plin scris
  în grabă (liniuță, mâzgălitură, pată subțire) e adesea despărțit de tija lui printr-un gol de hârtie mai mare de ½ S și
  nu are raza unei mase de cap. O BUCATĂ = o componentă de cerneală fără rânduri (trăsăturile ne-rând legate prin noduri
  comune, cu masele lor). Un candidat curat A cu vârf liber h (ca mai sus), care nu are forma barei (capete libere, poziții
  monotone de la un spațiu exterior la celălalt: decide regula barei din pasul 7) și nu e el însuși o bucată bună, își ia
  capul în bucata D dacă: (i) D nu conține tijă, scară, vârf comun, inel, trăsătură închisă, masă folosită / colț / cu
  gaură; marchează o singură poziție dar își acoperă treapta (½ ≤ |Δpoz| < 1: linia suplimentară, punctul, tenuto-ul nu
  acoperă o treaptă; un cap nu trece de două trepte); e mai mică decât tija (diagonala ei în cadrul θ < coarda lui A);
  are trăsături ori o singură masă; (ii) ORDINEA: toată cerneala lui D stă dincolo de h pe axa lui A (capătul celălalt
  → h) — tija se termină în cap; becarul, legato-ul, litera de lângă un cap îl au alături, nu în prelungire; (iii) golul de
  la h la cerneala lui D e mai scurt decât tija însăși (nicio mărime în pixeli ori în S); (iv) RECIPROC: D e bucata validă
  cea mai apropiată de h și h vârful valid cel mai apropiat de D; un singur capăt al lui A își ia astfel capul. Capul:
  masa unică a lui D, ori D ca regiune-liniuță (`Region.dash`: punctele, muchiile și nodurile trăsăturilor, ca un inel;
  plină, nu mărginește hârtie). Semnalul `cap-prin-gol` {stems, heads, note}. Pe V1: capete 1486 → 1657 (FP 543 → 557,
  precizie 73,3 → 74,9 %), tije 1513 → 1680 (FP 480 → 496, 76,5 → 77,7 %), bare neschimbate, L4 `dovedit` 5 → 6, 0
  minciuni. Măsurat (scratch): fără „își acoperă treapta” intră liniile suplimentare și punctele; fără ORDINE, becarii
  și legato-urile de lângă capete (precizia perechilor 62 → 90 %); cu golul ≤ 1,5 S în loc de „mai scurt decât tija”,
  același rezultat (±5 FP); fără excluderea formei de bară, 8 bare devin tije. Costul cunoscut (corpus): coada cheii fa
  tăiată de linia de jos (F8f.mână-îngrijit.2) și accentul de deasupra barei inițiale scurte (F10.mână-rapid.1) — note
  false, măsurile rămân incomplete (a2), nicio afirmație.
  **(vârful cu cârlig)** Vârful h e liber și când îl ating doar trăsături moarte care rămân pe treapta lor: fiecare are
  două capete, nu e candidat, nu e închisă, nu atinge o regiune, capătul ei depărtat nu atinge altă cerneală decât
  rândurile, iar întinderea pozițiilor ei pe portativ e < ½ (sub un pas) — cârligul ori serif-ul aterizării peniței.
  **(sensul răsturnat)** O tijă a pasului 4 ale cărei regiuni sunt TOATE pete mai mici decât un cap (mase cu raza discului
  înscris < 0,2 S — aceeași măsură ca la SENS-mărime: pata joncțiunii grindă–tijă, a unui steag, a aterizării peniței) e
  tratată ca A la capătul ei liber: dacă acolo D îndeplinește (i)–(iv), D devine capul, sensul se răstoarnă, iar petele
  rămân cerneală neexplicată (pe tijă: a2). Semnalul `cap-prin-gol-sens` {stems, heads, masses: masele lăsate, note}.
  Pe V1 (cu b7 de mai jos): capete 1657 → 1689 (FP 557 → 553, precizie 74,9 → 75,4 %), tije 1680 → 1709 (FP 496 → 495,
  77,7 → 78,0 %), grinzi 270 → 273, bare neschimbate, L4 `dovedit` 6 = 6, 0 minciuni. Măsurat (scratch): sensul răsturnat
  fără condiția „pete mai mici decât un cap” pierde 9 capete adevărate; toleranța cârligului pe nodurile interioare ale
  tijei nu schimbă nimic. Respinse în aceeași rundă: capetele-liniuță lipite printr-un cârlig de vârf (precizie 30–65 %,
  66 % cu dovada grinzii: pauze, chei, steaguri, legato-uri), convenția părții tijei (partea greșită: 266 FP / 91 TP) și
  capetele din bucăți mixte (58 %).
  **(capul lipit)** Capul-liniuță scris în grabă e adesea LIPIT de vârful tijei (cot ori joncțiune, fără masă). Un candidat
  A fără regiune, curat, își ia capul în cerneala D lipită de vârful lui h dacă: (i) D = trăsăturile ne-rând legate de h,
  fără candidat, tijă, scară, vârf comun, trăsătură închisă, inel, masă ori contact cu o regiune, și nu atinge A decât în
  h; (ii) toată cerneala lui D stă dincolo de h pe axa lui A (toleranța: ½ din lățimea peniței în h); (iii) ½ ≤ |Δpoz| < 1
  și diagonala lui D în cadrul θ < coarda lui A; (iv) un singur capăt al lui A, nicio trăsătură a lui D cerută de alt
  candidat; (v) D PLEACĂ de la vârf (pe fiecare muchie, distanța de la h nu se întoarce cu mai mult de lățimea peniței);
  (vi) capetele depărtate ale lui D stau în hârtie — un capăt pe un rând poate continua ascuns în linie (peretele buclei
  deschise a unui cap gol, D9: P4c#2 se citea „plin”), deci fără citire. Capul: D ca regiune-liniuță. Semnalul `cap-lipit`
  {stems, heads, note}. Pe V1 (cu regula de mai jos): capete 1712 → 1760 (69,2 %), FP 558 → 550 (precizie 76,3 %), tije
  1712 → 1760 (75,3 %), FP 498 → 492 (78,6 %), grinzi 279 → 284; L4 0 minciuni; corpus o măsură F8f b7 → a2 (rebaseline
  b1bb2898d63be3b5), Pen Test / P9 / P10 / stres identice. Măsurat (scratch): fără (vi) +6 TP / +5 FP și P4c#2 citit plin;
  cu candidați admiși în D +9 TP / +19 FP; D ca lanț unic din h pierde capetele în „⊥” (tija în mijlocul liniuței). FP
  rămase: pauze de optime „7” / „3” (topologic, o tijă cu o liniuță la vârf), un steag, un „t”. **(felia)** D poate trece
  prin nodurile unui inel doar dacă fiecare inel al nodului are pe margine cerneala unui rând: felia de hârtie dintre
  liniuța culcată pe o linie și linie (celula diezului ori a grinzilor și capul gol se închid prin cerneala lor; capul gol
  tăiat de o linie se oprește la (vi)). Pe V1: capete 1760 → 1781 (70,1 %), FP 550 = 550 (76,5 %), tije 1760 → 1781
  (76,2 %), grinzi 284 → 292; toate capetele noi citite pline (confuzia umplerii neschimbată); corpus, Pen Test, P9, P10,
  stres identice; 0 minciuni.
  **(colțul de grindă răsturnat)** Sensul răsturnat (mai sus) primește și tijele ale căror regiuni sunt toate COLȚURI DE
  GRINDĂ: din masă, doar prin trăsături netransversale (grinda pleacă de-a lungul portativului) și fără un candidat care
  atinge chiar masa (steagul ori tija vecină a unui acord pornesc din cap), se ajunge la alt candidat — C4 cere regiuni la
  ambele capete, aici capătul liber n-are încă una. Capul lipit primește aceleași tije ca A (doar capătul liber; D poate fi
  atunci un candidat — liniuța culcată pieziș schimbă treapta, tija e deja stabilită de grindă); semnalul `cap-lipit-sens`
  {stems, heads, masses: masele lăsate, note}. Pe V1: capete 1781 → 1790 (70,4 %), FP 550 → 546 (76,7 %), tije 1781 → 1782,
  FP 492 → 493; corpus, stres identice; 0 minciuni. Măsurat (scratch): cu orice candidat atins (ca la C4) +12 / −1 FP, dar
  steagul tras din cap și acordurile pierdeau capete; capul în COT (tija și liniuța dintr-o singură trăsătură, cotul = punctul
  cel mai depărtat de coardă) +7 capete dar +10 tije FP — trăsătura e doar bucata de deasupra ultimei linii (tija ruptă la
  încrucișarea X cu linia, backlog L2), iar trecerea X fără primitivă comună în strokeIndex: −188 tije (abandonat).
  **(capul în afara portativului, `build.cpp`)** O tijă ale cărei regiuni de cap stau TOATE înaintea începutului ori după
  capătul liniilor portativului lor (ordinea pe direcția portativului: U0 ≤ u ≤ U1, din cerneala lui) nu se păstrează, ca
  tijele de aceeași parte; semnalul `cap-în-afara-portativului` {strokes, regions, note}. Pe V1: −19 capete FP (bucla
  acoladei / parantezei, cârligul barei finale), 0 TP pierdute.
- **(scara alterației)** (pilotul P-ACC1, aprobat 2026-12-11) Doi candidați A, B nu sunt tije dacă (i) ating ACELEAȘI
  regiuni, R(A) = R(B) ≠ ∅, fiecare regiune din R fiind atinsă de exact ei doi candidați; (ii) n-au niciun capăt comun
  (două jumătăți ale aceleiași linii, tăiate cap la cap de o masă, rămân tije); (iii) au o a doua treaptă: |R| ≥ 2, ori o
  trăsătură — nici rând, nici candidat — care îi atinge pe amândoi și pe niciun alt candidat. Diezul și becarul: două
  transversale legate de două bare. Numai incidență, nicio mărime. Cerneala lor rămâne în `unexplained` (rolul din
  Stratul 4 nu se schimbă); semnalul `scară-alterație` o numește, ca dovadă: `strokes` = [A, B] (id-uri de trăsătură,
  aceleași ca `unexplained[].id` de fel `trăsătură`), `rung` (trăsătura-treaptă; `null` când |R| ≥ 2), `heads` (capetele
  de ieșire de pe R — de regulă niciunul: R nu mai are tije), `stems` = []. Bemolul e topologic o notă (tijă + cap; P6c
  interzice partea capului): nu are regulă aici.
- **(vârful comun)** (pilotul P-SYM1, aprobat 2026-12-11) O regiune R pe care ≥ 2 candidați de tijă — ne-scară, cu un
  braț liber — se TERMINĂ (R atinge doar un capăt al fiecăruia: nici interiorul, nici ambele capete) și ale căror capete
  opuse stau de ACEEAȘI parte a lui R după normala portativului n0 nu e cap: un cap poartă cel mult o tijă pe o parte
  (două voci pe un cap au tijele pe părți opuse). Joncțiunea tijă–steag, grila unei alterații, pata de capăt a unei
  grinzi, trăsăturile unei chei / cifre / litere / acolade. Contactele cu R se scot ca la colțul C4 (aceleași locuri:
  contactele, ciotul H1, partea liberă a tijei prin masă), dar R rămâne regiune pentru regula barei: o trăsătură care o
  atinge nu e bară (coloana unei chei do, eliberată de pată, ar fi trecut prin cele 5 rânduri). Invariantul: incidența +
  semnul orientării față de portativ (decizia §3 din 2026-12-10, relativ la cadrul θ); nicio mărime. Cerneala rămâne în
  `unexplained` (rolul din Stratul 4 nu se schimbă); semnalul `vârf-comun` o numește, ca dovadă: `strokes` = candidații
  care se termină pe R (id-uri de trăsătură, ca `unexplained[].id` de fel `trăsătură`), `side` (−1 / 0 / +1: partea
  capetelor opuse după n0), `heads` (capetele de ieșire de pe R — niciunul), `stems` = []. Pe V1 (34 de portative OK):
  0 capete reale printre cele 55 de pete, tije FP 261 → 204 (precizie 65.2% → 70.1%), capete FP 285 → 253. Testul:
  `test/relations-cpp.js` [2] (pozitiv pe martori ai corpusului de simboluri — steaguri, chei —, negativ pe note și
  acorduri).
- **(inelul cu bară, RBAR, runda F8d, aprobat 2026-12-11)** Un inel folosit drept cap, a cărui latură împarte muchii cu o
  trăsătură pe care pasul 7 o citește ca bară de măsură: aceeași cerneală e perete de cap și bară — o contradicție de
  incidență, expusă, nu rezolvată. Semnalul `inel-cu-bară` {heads, stems, note} (cu id-urile de ieșire, ca
  `poziție-contradictorie`); Stratul 4 nu dă citire de durată evenimentului tijei acelui cap (`why` `inel-cu-bară`).
  Cazul: hârtia dintre bara de început și coloana unei chei do, închisă de bucăți de rând care ies din banda primitivei
  la joncțiuni (corpusul F8d) — fără semnal, Stratul 4 afirma `parțială` pe o măsură inexistentă. Reparația la sursă (orice
  muchie a unei trăsături-rând e muchie de portativ pentru inele) e respinsă: rupe doimea de peniță pe linie din P8#4, al
  cărei inel e închis tocmai de coarda liniei; forma curată e etapa D11 nr. 2 (grupurile de găuri proprii). Pe V1: 0 inele
  marcate. Testul: `test/relations-cpp.js` [3].
Cauza de fond a tijei rupte la linie e în Stratul 2: încrucișarea X din `strokeIndex` (`topo.cpp`) continuă trăsătura
peste rând doar dacă ambele bucăți au aceeași primitivă L1 (backlog L2). Notele întregi (cap fără tijă) nu sunt citite
de nucleu.

`brain` = Stratul 4 nativ (vezi „Stratul 4” mai jos), calculat DOAR din JSON-ul `relations` (motorul îl scrie, apoi îl
citește înapoi: Stratul 4 nu vede structurile interne, pixelii sau `res.lines`).

`want` (opțional) = întrebările pentru inspect.js (`src/inspect/`, decuplat: motorul nu depinde de el, iar fără `want`
nu rulează deloc). Răspunsurile vin în `inspect`, în ordinea întrebărilor, în forma JSON a lui inspect.js (numerele
ne-finite → `null`, ca la `JSON.stringify`); o întrebare care aruncă dă `{"error":"…"}` în locul ei.

| întrebare | răspuns (inspect.js `prepare(image, res)`) |
|---|---|
| `{"q":"masses"}` | `P.masses()` |
| `{"q":"ends"}` | `P.ends()` |
| `{"q":"region","x":X,"y":Y,"r":R,"exclude":id\|null,"keep":[id…]\|null}` | `P.inspectRegion(x, y, r, exclude, keep)` |
| `{"q":"end","line":id,"end":0\|1}` · `{"q":"end","line":"*"}` | `P.inspectEnd(id, end)` · `[[end0, end1]…]` pe `res.lines` |
| `{"q":"along","line":id}` · `{"q":"along","line":"*"}` | `P.inspectAlong(id)` · `[…]` pe `res.lines` |

**Atașamentele pe cerneală** (Blocul A, ramura `idsr/atasamente-cerneala`; mandatul CLAUDE.md §7; `src/relations/attach.cpp`,
apelat din `noteCore` după regulile de tijă și înaintea grinzilor). Scheletul de 1 px pierde legătura când tija scrisă în
grabă nu atinge grinda ori capul (gol de hârtie), când capul nu e o masă a Stratului 1 ori când două grinzi s-au topit;
aceeași legătură se citește atunci pe masca de cerneală (`InkModel`), în cadrul θ al portativelor:

- **Profilul** (`inkAttachments`, nicio interpretare muzicală): (1) liniile pure ies din mască — pe fiecare rând modelat,
  rularea pe normală care conține linia se șterge dacă nu e mai groasă decât mediana rulărilor acelui rând + un pas; fâșia
  rândului se ține minte (o componentă aflată toată în ea e rest de linie); (2) fiecare trăsătură transversală care schimbă
  treapta (candidat, tijă, bară) primește o PANGLICĂ: axa ei îngroșată pe direcția portativului cu jumătate din lățimea ei
  (mediana rulărilor ei de cerneală — auto-calibrată pe trăsătură); panglicile care se suprapun ies din aceeași cerneală
  (contact direct); (3) vecinătatea fiecărui capăt: discul de ½ S din fața lui (golul de hârtie îngăduit, ca la regulile prin
  gol); (4) cerneala liberă = fără linii pure și fără panglici, în componente 8-conexe; pentru fiecare componentă și
  fiecare panglică atinsă: intervalul lipit de-a lungul panglicii, golul până la ea la fiecare capăt, cât iese lateral din
  coarda trăsăturii; (5) sonda: ce cerneală întâlnește prelungirea axei fiecărui capăt, în ordine, pe cel mult lungimea
  trăsăturii.
- **(tija din punte)** Un candidat (T, P) — ori o trăsătură (T, P) în formă de bară — e tijă dacă (G) un capăt e prins, prin
  cerneală liberă, de capătul LIBER al unei tije, alături de ea pe portativ (capetele lor despărțite, pe direcția
  portativului, de mai mult decât lățimile lor) și fără legătură directă cu ea (panglici suprapuse, nod comun, noduri în
  aceeași masă — altfel e ramura tijei: steagul, prelungirea ei; candidatul care are un nod comun cu orice tijă nu intră
  deloc), și (H) celălalt capăt arată un cap: `lob` (cerneală
  care atinge doar candidatul și iese lateral cu mai mult de o lățime a lui), `pată` (prima cerneală de pe prelungirea
  axei, prin hârtie, neatinsă de altă trăsătură transversală) ori `liniuță` (prima întâlnire pe axă, la ≤ ½ S, e un
  candidat mai scurt). (G2) Fără (H): cerneala de la (G) e prinsă de capetele libere a cel puțin DOUĂ tije — e grindă prin
  structură, deci candidatul e tijă chiar fără cap văzut; tija rămâne FĂRĂ regiune (măsura ei e `necitit`, nicio
  afirmație). Iterativ (tijele deduse devin ancore). Capul: masa din componentă ori trăsăturile ei ca regiune-liniuță;
  capul fără masă și fără schelet propriu rămâne necitit (tijă fără regiune). `CoreStem.cut`: capătul dinspre cap al
  segmentului de ieșire e punctul unde începe lobul (capul tras din aceeași mișcare cu tija, fără nod între ele).
  **(cotul)** „Trăsătura care cotește se taie la cot”: tija e o linie dreaptă DE CERNEALĂ, deci coarda dintre capetele
  ei stă în cerneala ei. Dacă axa candidatului se depărtează de coarda lui cu mai mult decât lățimea PROPRIE a
  trăsăturii, trăsătura cotește; cotul e punctul axei cel mai depărtat de coardă. Tija e bucata de la grindă până la cot
  (`CoreStem.cut`), dacă e ea însăși dreaptă (aceeași măsură) și candidat de tijă ((T) și (P) pe coarda ei); bucata de
  după cot, când (H) n-a văzut alt cap, e capul-`cârlig` (regiune-liniuță din muchiile de după cot). Colțul tijei cu
  grinda nu e cot: cât ține lipirea de cerneala prinsă la capătul liber nu se caută nimic. Nicio lungime, niciun unghi,
  niciun pixel. **(certificarea capului-cârlig)** Mărimea cârligului nu îl desparte de ciocul peniței de la capătul
  tijei, deci cârligul se afirmă drept cap doar dacă seamănă cu capetele dovedite ale scriitorului paginii: corpul lui
  (cel mai mare disc de cerneală de simbol din jurul centrului, raportat la penița tijei lui, luată de-a curmezișul
  tijei) nu stă sub PROFILUL paginii — marginea de jos (decila întâi) a corpului capetelor pline ale tijelor prinse de
  o grindă cu cel puțin două tije; sub zece astfel de capete pagina nu are profil și niciun cârlig nu se afirmă (garda
  de pornire la rece). Cârligul necertificat: tija rămâne tăiată la cot și fără cap (`head: fără`, nicio afirmație).
  V1: 8 cârlige — 5 certificate, toate pe capul MuNG; 3 necertificate (2 ciocuri de peniță, 1 cap adevărat sub profil).
  Semnalul `tijă-din-punte` {stems, regions, head: lob | pată | liniuță | cârlig | fără, elbow: 0 | 1, note}; la un cot
  cu cârlig judecat și {hook: certificat | necertificat, body, profile, sure}.
- **(tijele și capetele scăpate · runda 1, sprint MUSCIMA)** Patru îndreptări la capul prin gol și o regulă nouă, fiecare
  scrisă pe un caz V1 și măsurată pe toate cele 15 pagini. **(pata cu pintenii ei rămâne pată)** O bucată cu o singură
  masă și cu trăsături care sunt toate pinteni (deschise, nu candidați / simbol / scară / vârf comun, fiecare rămasă în
  treapta ei, |Δpoz| < ½, cu cerneala neieșită din pată pe normala portativului) e capul-pată, nu o mâzgălitură: firele de
  schelet ale conturului ori linia suplimentară care taie capul nu-i mai iau identitatea (W-04: tija dreaptă cu pata la
  0,4 S sub vârf). De-a lungul portativului pintenul e liber (linia suplimentară trece dincolo de cap); regiunea capului
  e masa. **(linia de mijloc a petei)** „O singură poziție” se judecă la pată pe întinderea ei pe normală minus diametrul
  celui mai mare disc înscris (lobul cel mai mare) — analogul scheletului la trăsături; pata scrisă gros nu mai cade
  pentru că trece ușor de un spațiu. **(mărimea capului)** La pata cu pinteni, „mai mică decât tija” compară cutia MASEI
  în cadrul θ, nu a bucății cu linia suplimentară cu tot. **(cotul la tija cu cap prin gol)** Regula cotului și aici:
  tija e bucata dreaptă, candidat ((T), (P)), de la capătul liber până la cot, doar când bucata de după cot NU mai e
  candidat pe coarda ei (ciocul peniței de lângă cap); tija curbată, ale cărei bucăți traversează amândouă trepte, rămâne
  întreagă. **(capul gol închis prin linie)** Doimea scrisă dintr-o mișcare („p” / „d”) a cărei buclă se contopește cu
  linia portativului: o față de hârtie fără mase, mărginită de muchiile unui singur rând, de bucata TERMINALĂ a unui
  candidat curat fără regiune (de la joncțiune până la vârful aflat pe rând) și de lanțul care pleacă din joncțiune; lanțul
  poate trece de linie (al doilea buzunar, închis de același rând și doar de el). Restul candidatului e încă tijă ((T),
  (P)); marginea feței marchează o poziție, își acoperă treapta și e mai mică decât tija rămasă. Capul: regiune-inel
  (gol); semnalul `cap-gol-prin-linie` {stems, regions, faces}. V1 (evaluatorul MuNG, față de 88617f4): tije găsite
  2044 → 2059 din 2337, tije false 402 → 402, capete scăpate 531 → 512, capete false 451 → 448; Stratul 4: 15 afirmații,
  0 minciuni; `corpus-l4` (+ `--mutate`) și `pentest` identice cu baseline-ul, fără rebaseline. O tijă falsă nouă (W-38,
  pauza de optime cu punctul desprins, citită cap prin gol — ambiguă, nimic afirmat din ea) și una îndreptată (W-07).
  Măsurate și respinse în aceeași rundă: direcția golului (de-a lungul tijei vs. lateral: 20 adevărate / 10 false au
  golul lateral), golul raportat la mărimea capului (peste 2 diagonale: 10 adevărate / 5 false), inelul desprins drept
  cap gol prin gol (1 adevărat, 2 litere false).
- **(tijele și capetele scăpate · runda 2: steagul prins sub vârf)** „Curat” (nicio altă trăsătură transversală, candidat
  ori cu regiune în nodurile interioare ale candidatului) arunca nota cu steag al cărei steag e prins cu un nod SUB vârful
  liber al tijei. La capul prin gol și la capul lipit, candidatul rămâne curat pentru capul de la capătul k și când o
  singură astfel de trăsătură atinge nodul interior vecin cu celălalt capăt, se TERMINĂ acolo (T, nu încrucișare), nu e
  tijă / scară / vârf comun / închisă, nu atinge regiuni, iar celălalt capăt al ei e un vârf liber; vârful liber al
  candidatului nu mai atinge nimic. Urmărirea scheletului împerechează uneori „coada + steagul” în loc de „tija + coada”
  (topologic la fel): tija adevărată continuă în altă cerneală (vârful ei nu e liber → refuz), iar capul LIPIT se
  primește pe această cale doar ca liniuță culcată (nicio trăsătură a lui transversală — prelungirea steagului nu e cap).
  V1 (față de runda 1): tije găsite 2059 → 2070 din 2337, tije false 402 → 401, capete scăpate 512 → 501, capete false
  448 → 448; Stratul 4: 15 afirmații, 0 minciuni; `corpus-l4` (+ `--mutate`) și `pentest` identice, fără rebaseline.
- **(tijele și capetele scăpate · runda 3: capul înghițit de linia portativului)** Când linia portativului taie capul
  plin, Stratul 1 nu mai are nicio masă acolo; harta de atașamente pe cerneală vede însă lobul de la capătul trăsăturii
  (dovada de cap de la tija din punte), iar până acum ea era folosită doar la tijele prinse de o grindă. Semnalul
  `cap-lob-pe-cerneală` {stems, regions, note}: un candidat (T, P) curat, fără regiune, e tijă cu capul în lob dacă
  (i) harta dă un lob la EXACT un capăt al lui și nimic la celălalt; (ii) componenta lobului e doar a lui și niciun alt
  candidat n-o cere; (iii) capătul cu lobul n-are schelet propriu în afara rândurilor (capul cu schelet rămâne al
  regulilor pe schelet), celălalt capăt e vârf gol, nodurile dintre ele ating doar rânduri; (iv) lobul își acoperă
  treapta și marchează o singură poziție (întinderea pe normală ≥ ½ și < 1 S) și e mai mic decât tija (diagonala cutiei
  lui în cadrul θ sub coarda trăsăturii); (v) lobul stă lateral: centrul cutiei lui cade în afara benzii de cerneală a
  tijei (jumătate din lățimea ei proprie), de oricare parte. **Umplerea nu se presupune:** lobul care e un inel al
  Stratului 1 e cap GOL (regiunea e inelul — doimea cu capul desprins de tijă); altfel masa Stratului 1 din componentă;
  altfel cerneala componentei, cu hârtia închisă din cutia ei citită pe mască: închisă de cerneala componentei singure →
  gol; închisă doar cu ajutorul altei cerneli (linia portativului, tija) → plin cu citirea „gol” expusă (D5,
  `umplere-ambiguă`, pe fețele Stratului 1 din acea hârtie; dacă fețele n-o acoperă toată, nu se afirmă nimic); fără
  hârtie închisă → plin. (Prima formă, d10fca6, scotea orice lob ca liniuță plină: 6 din cele 8 note noi de pe V1 sunt
  doimi și ieșeau pătrimi — neafirmate de Stratul 4, dar greșite în Stratul 3; reparat în comiterea următoare, toate 8
  umplerile verificate pe adnotare: 6 goale, 2 pline, una dintre ele cu D5.) Măsurat și respins pe V1 (regula fără (iii)–(v) dădea 24 adevărate și 24 false):
  grosimea lobului față de lățimea tijei (capetele tăiate de linie și capetele-liniuță sunt la fel de subțiri ca arcul
  unui legato), scheletul care continuă din capăt (îl au și capetele, și legato-urile); partea pe care stă capul față de
  tijă ar fi despărțit 23 / 9, dar e chiralitate (P6c) și n-a fost folosită. Rămân nefăcute cele 15 capete adevărate cu
  schelet propriu la capăt (liniuțe trase din vârful tijei), de nedespărțit deocamdată de începutul abrupt al unui
  legato. V1 (față de runda 2): tije găsite 2070 → 2078 din 2337, tije false 401 → 401, capete scăpate 501 → 493,
  capete false 448 → 448; Stratul 4: 15 afirmații, 0 minciuni. **Rebaseline `corpus-l4`** (56e35321b202abe2 →
  d5fa56ff316ce6b3): o singură diferență, `F7.tipar-greu.0 p0 m1` incomplet → dovedit 1 1 1 1, corect (afirmații
  102 → 103, corecte 102 → 103, 0 minciuni); `--mutate` prinde tot (103/103, 103/103, 72/72, 103/103); `pentest` identic.
- **(grinda din punte)** O PUNTE e o componentă de cerneală liberă (nu rest de linie, fără cerneală de simbol) prinsă de
  partea liberă a cel puțin două tije; cerneala în care stă capul unei tije nu e puntea ei. Puntea trebuie să fie
  ÎNCHISĂ (se termină la tijele ei): e deschisă — semnalul `punte-deschisă` {stems, near}, nimic afirmat din ea — când
  iese dincolo de tija din margine cu mai mult decât ține între tijele ei din margine, când o tijă care nu e a ei stă mai
  aproape de capătul punții decât tija din margine, ori când o tijă străină dintre tijele ei nu e „sub grindă”. Tija
  dintre tijele punții, cu cap și cu vârful liber de aceeași parte, primește a doua citire (`grindă-ambiguă`, „sub
  grindă” / „fără grindă”, ca la regula tijei sub grindă din `build()`). NUMĂRUL grinzilor dintre două tije vecine pe
  punte = mediana, pe normalele duse între ele, a numărului de fâșii de cerneală de punte tăiate (ordine hârtie–cerneală:
  nicio grosime, nicio distanță); tija ia maximul peste vecinii ei. Unde scheletul n-a văzut grindă, citirea e cea din
  cerneală (grinda nouă ia trăsăturile din punte; puntea fără schelet propriu nu dă grindă); unde scheletul a numărat
  altfel (drumurile disjuncte, D-S1-2), citirea dată e cea din cerneală și cea a scheletului se expune în
  `alternatives[].beamCount` (Stratul 4 nu preferă niciuna). Semnalul `grindă-din-punte` {stems, count, skeleton}.
- Pe V1 (15 pagini): tije 1906 → 2038 din 2337 (87,2 %; false 386 → 408: +132 / +22; pe felul capului: lob 68 adevărate /
  4 false, pată 19 / 0, liniuță 18 / 3, fără cap 35 / 15), capete 1941 → 2025 din 2542 (false 435 → 451), grinzi 349 → 439 din 703 (false
  36 → 49; legături tijă–grindă regăsite 853 → 1210 din 1902, greșite 16 → 20), bare 254 / 309 neschimbat (false 27 → 19: bare false devenite tije), portative 94 / 94; numărul exact de
  grinzi pe tijele adevărate 68,4 % → 79,2 % (cu ≥ 2 grinzi: 29,4 % → 50,6 %). Stratul 4 cu metrul dat (D-L6, 7 pagini):
  0 minciuni; `dovedit` 7 → 10 (W-04 p3 m1, W-05 p0 m1, W-27 p2 m5 — toate corecte), `necitit` 30 → 51 (tijele fără cap),
  `incomplet` 164 → 136 (o dată prin b8). Rămân ipoteze (Blocul B, neportate): perechile de candidați fără ancoră, lobul fără grindă,
  capătul prins cu celălalt capăt liber.

**Pauza de măsură** (`src/relations/rest.cpp` + legătura cu graful în `build.cpp`, înaintea ipotezelor de ritm).
Stratul 3 spune un singur lucru: „în zona acestei măsuri închise, toată cerneala afară de rânduri și de cele două bare e
UN bloc lipit de un rând, de o singură parte a lui”. Nicio durată. Zona unei măsuri a portativului k = punctele dintre
două bare vecine pe k care sunt mai aproape de k decât de oricare alt portativ (regula „al cui e punctul” din
`attach.cpp`). Pe masca de cerneală liberă a profilului de atașamente (`AttMap`): (1) nicio panglică în zonă afară de
barele măsurii (niciun băț-candidat, nicio tijă, nicio trăsătură transversală); (2) exact o componentă liberă, toată în
zonă, neprinsă de nicio panglică — nu se numără cerneala liniei (în fâșia unui rând) și pata de la capătul barei (prinsă
numai de bare, la cel mult o lățime a barei de axa ei); (3) atinge fâșia unui singur rând și e de o singură parte a lui
(de cealaltă parte cel mult un strat de grosimea liniei); (4) lipită de rând pe majoritatea lungimii și mai întinsă
de-a lungul lui decât de-a curmezișul; (5) fără gaură proprie (nota întreagă și doimea au). Trăsăturile și masele
grafului din componentă trebuie să fie toate neclasificate (altfel nucleul a citit deja altceva din aceeași cerneală);
ele primesc clasa `pauză-de-măsură`, iar faptul iese ca semnal `{kind: "pauză-de-măsură", staff, bars, shape, row, u, x,
y, box, contact, items}`; `shape` = `bloc-agățat` / `bloc-așezat` e un fapt de cerneală RAPORTAT, nu identitatea (pe V1,
W-43 scrie întreaga așezată și doimea agățată). §5: invariantul e conținerea (singura cerneală a zonei), incidența
(lipită de-a lungul unui rând) și ordinea (între două bare vecine, de o parte a rândului); mărimile sunt grosimea liniei
portativului și lățimea barei, măsurate pe pagină — niciun pixel fix, nicio lungime, niciun unghi. Ce NU se emite: un bloc
care traversează linia (nu se desparte sigur de un oval plin pe linie), o măsură cu orice altă cerneală în zonă (și un
legato care intră 2 px în zonă o oprește), un bloc cu gaură, o măsură nedelimitată de două bare. Blocul ca fapt de sine
stătător, după formă, fără excluderea pe măsură, e un drum închis: 6–7 false din ~30 pe V1 (capete cu tija ratată).
Pe V1: 4 semnale, toate pauze întregi adevărate (W-27: portativul 2 o măsură, portativul 6 trei măsuri), 0 false; din
cele 7 măsuri închise cu o pauză-bloc singură, 3 rămân neafirmate (portativul 5 ×2: blocul traversează linia;
portativul 2: legato în zonă). Restul contractului Stratului 3 e identic octet cu octet cu cel dinainte.

**Urma proprie** (Blocul C, ramura `idsr/atasamente-cerneala`; `src/relations/build.cpp`, după regula pintenului).
Cercetarea de după Blocul A: din 52 de verdicte oprite de regulile de onestitate pe V1, 12 aveau conținutul citit corect,
iar ce le oprea era cerneală a obiectelor deja identificate — furca scheletului la capătul bont al tijei (două trăsături
scurte, deci nu „un arc singur” ca la pinten), pintenul dintre tijă și cap, firul dublu din lungul unei grinzi groase.
- CORPUL unei trăsături identificate (tijă, grindă) = reuniunea discurilor ei mediale (centrul: punctul de schelet;
  raza: jumătatea lățimii cernelii măsurate acolo de Stratul 1).
- O trăsătură neclasificată, deschisă, e URMĂ dacă atinge o tijă ori o grindă și niciun punct al scheletului ei nu se
  depărtează de corpul unei trăsături identificate pe care o atinge cu mai mult de o lățime de peniță a acelei trăsături
  (mediana lățimilor ei, + cuantumul rasterului), ori stă în masa unui cap. De ce o lățime: la un capăt bont scheletul
  se desface în furcă spre colțurile capătului, iar brațele furcii nu pot fi mai lungi decât penița care a tras capătul.
- ÎNCHIDEREA: în nodurile unei urme nu stau decât trăsături identificate, bare, rânduri, capete și alte urme; o urmă din
  care pleacă altă cerneală nu e urmă (rădăcina unui steag rămâne cu steagul, neexplicată).
- Invariantul: conținerea cernelii în corpul trăsăturii + incidența; mărimea auto-calibrată: lățimea peniței pe trăsătura
  însăși. Pen Test: un steag, un punct, un cap ori un ciot de grindă trebuie să pună cerneală în afara corpului tijei ca
  să existe. Nicio mărime în pixeli, nicio lungime, nicio direcție a paginii. Clasa `pinten` (aceeași pe care Stratul 4
  o citea deja ca explicată; formatul `.idsr` și contractul Stratului 4 neschimbate).
- Lăsată afară cu bună știință: PATA (masa) de la colțul grindă–tijă. În prototip trecea doar printr-o toleranță aleasă
  de mână, iar ea poate fi și ciotul unei a doua grinzi lipit de prima; rămâne neexplicată (a2) până când Stratul 4 o
  primește ca variabilă a ecuației (W-05 p0 m2 e măsura-martor: șase note citite corect, oprită de o asemenea pată).
- Măsurat pe V1 (15 pagini): 356 de urme noi (10 → 366 cu clasa `pinten`), dintre care 290 pe cerneala unei tije, a unui
  cap ori a unei grinzi adevărate; restul de 66 sunt bavuri ale unor trăsături pe care Stratul 3 le crede tije (alterații,
  bare, pauze, cifre) — cerneala e a acelei trăsături, greșeala e în amonte. Niciun obiect (tijă, cap, grindă, bară) și
  niciun semnal nu s-a schimbat. Stratul 4 cu metrul dat (7 pagini): 0 minciuni, `dovedit` 10 → 11 (W-27 p5 m4, corectă),
  `incomplet` prin a2 88 → 79.
- Oracolul de potențial (adevărul MuNG folosit doar la măsurat): chiar cu TOATĂ cerneala ne-ritmică numită corect
  (legato, alterații, text, linii suplimentare, articulații) afirmațiile ar urca doar la 17, dintre care 4 minciuni —
  cerneala neexplicată ține azi loc de plasă pentru citiri greșite ale notelor. Pe măsurile MuNG (471 pe V1), cea mai
  deasă problemă SINGURĂ e numărul de grinzi pe o tijă găsită (22 de măsuri), apoi pauza (14); de aici ordinea blocurilor
  următoare.

## Stratul 4 (`src/brain/`, Checkpoint A + B)

    build/idsr --brain    # Stratul 4 singur: o linie JSON pe cerere, {"id":…,"meter":"n/d"|null,"relations":{…G…}}
                          #   → {"id":…,"ok":true,"brain":{…}} sau {"id":…,"ok":false,"error":"…"}

Intrarea e doar contractul nucleului (citit strict: o cheie lipsă, un id necunoscut sau o legătură cap ↔ tijă nesimetrică
= eroare). Din geometrie se citește doar `u`, și doar pentru ordine (comparații); `S`, grosimile, unghiurile — deloc.

- **Aritmetica** (`rat.hpp`, D-L1 a): `Rat` = fracție exactă pe 64 de biți, fiecare operație calculată exact pe 128 de
  biți, redusă, apoi verificată: dacă forma redusă nu încape, `depășire-aritmetică` explicită, niciodată o aproximare.
  `RatSum` = totalul unei măsuri: sume parțiale pe 128 de biți, încadrarea în 64 de biți cerută doar rezultatului, deci
  totalul nu depinde de ordinea termenilor. `BigNat` = numărările (citiri, soluții). Cere `__int128` (clang / gcc).
- **Măsurile**: intervalele dintre barele consecutive incidente portativului, în ordinea lui `u`; la marginea
  portativului intervalul e deschis (`deschisă-la-început` / `deschisă-la-sfârșit`, în ordinea lui `u`).
- **Evenimentele**: o tijă cu capetele ei (acordul = tijă comună, numărat o dată); citirile exacte, în pătrimi: cap gol 2,
  cap plin 2^−k (k = grinzile tijei) — din faptele nucleului, nu din `G.heads.duration`. Un eveniment are una sau mai
  multe citiri (`events[].readings`, durate distincte), exact cele declarate de Stratul 3 (L4-3):
  - `grindă-ambiguă` (P2b) = O SINGURĂ variabilă comună tuturor tijelor semnalului (`variables[]`: 0 „fără grindă” /
    1 „grindă pe linie”; nicio citire amestecată), care poate lega măsuri; o tijă numită de mai multe semnale primește
    câte o grindă pentru fiecare variabilă activă, iar atribuirea e admisă doar dacă numărul rezultat e declarat în
    `stems[].alternatives`; semnalele cu aceeași mulțime de tije = aceeași variabilă; o tijă cu alternative, dar fără
    semnal de legare = alegere locală (`grindă-alternativă`);
  - `umplere-ambiguă` (D5) = alegerea capului (plin / gol), locală; buzunarele masei sunt fețele ei proprii (D5) și,
    din sprintul MUSCIMA, fețele de hârtie închise de masă și de cerneala legată de ea, pe care această cerneală o atinge
    în ≥ 2 noduri ale masei aflate în afara benzii rândurilor (doimea pe linie cu joncțiunea tijă–inel îngroșată);
  - cap gol pe o tijă cu grinzi (D-L4 a, `contradicție-umplere`) = 2 SAU 2^−k, ambele cu `contradicție-în-cerneală`;
  - acordul: duratele comune tuturor capetelor (o durată e „curată” dacă un drum curat duce la ea; cere contradicție dacă
    vreun cap o cere); niciuna comună → `acord-contradictoriu`.
  `duration` = citirea, dacă e una singură; `value` = durata REALĂ (cu tupletele) din soluțiile măsurii, dacă e aceeași în
  toate; `options` = citirile rămase în soluții (doar la evenimentele cu mai multe citiri).
- **Căutarea**: exactă, pe sumele parțiale (cheia = fracția exactă), cu numărări `BigNat` (citiri, soluții, citiri fără
  contradicție), pentru fiecare atribuire a variabilelor comune; măsurile legate de variabile formează componente
  rezolvate împreună (o măsură care nu are soluții nu constrânge variabilele vecinelor). Limita de RESURSE `SEARCH_LIMIT`
  = 2^16 (stări pe pas, atribuiri enumerate; 16 variabile pe tijă): peste ea, `căutare-incompletă` — niciodată un verdict
  pe ecuație, niciodată `contradicție`.
- **Tupletele** (L4-4, `tuplet.cpp`): operatorul exact q/p. EXPLICIT din cheia opțională `G.tuplets`
  (`[{"stems":[…],"p":3,"q":2}]` = p în timpul lui q; Stratul 3 nu o dă încă), parte din ecuația obișnuită. IMPLICIT doar
  pe grupele ÎNTREGI de grinzi (o măsură, contigue, fără tuplet explicit) și doar când ecuația obișnuită a măsurii are 0
  soluții: suma nominală redusă p/q → 2^⌊log₂p⌋/q (regula binară, D-L3 a). **D-L3 a revizuită (2026-12-11):** tupletul
  implicit NU mai e o afirmație — fără cifră / paranteză în nucleu, același exces îl dă o citire greșită a grinzilor
  (corpusul F1: grinda secundară absorbită de un rând al portativului). Măsura rămâne `contradicție`, cu
  `tupletForbidden` / `tupletForbiddenWhy: "fără-dovadă-vizuală"` și semnalul `tuplet-implicit-interzis` care numește
  grupele (tijele, evenimentele) care l-ar fi dat; `rezolvat-prin-tuplet-implicit` și `via: "tuplet-implicit"` nu se
  mai emit. NEACOPERIT, explicit: tupletele față de un timp compus 3·2^k (ex. 5:6 în 6/8) — rămân `contradicție` până
  la tupletele explicite.
- **Metrul** (D-L2 a): din cerere; altfel din consistență, pe MULȚIMI: intersecția totalurilor posibile ale măsurilor
  închise citibile (cel puțin două), păstrând doar candidații pe care toate le pot da ÎMPREUNĂ (variabilele comune);
  un candidat → T (sursa `consistență`); altfel necunoscut (`prea-puține-măsuri-închise` / `metru-inconsistent` /
  `metru-ambiguu` cu `candidates` / `căutare-incompletă`). Fără vot majoritar.
- **Verdictele**: `dovedit` (metru din cerere, o singură citire, Σ = T, fără contradicție în cerneală) · `consistent`
  (la fel, dar T dedus din măsuri: „dovedit” ar fi circular) · `rezolvat-prin-ecuație` (mai multe citiri, exact o soluție:
  `solution` + `eliminated`) · (`rezolvat-prin-tuplet-implicit`: nu se mai emite, D-L3 a revizuită) · `ambiguu` (mai
  multe soluții: `options`, nimic ales) ·
  `parțială` (interval deschis, unica soluție are Σ < T) · `contradicție` (nicio citire nu satisface: lipsa / excesul
  exact sau `totals`; ori `cuplaj`: măsura are soluții, dar nu împreună cu cele legate de aceleași variabile) ·
  `nedeterminat` (T necunoscut: `totals`) · `necitit` (un eveniment fără nicio citire: tijă fără cap, cap fără tijă, cap
  pe mai multe tije, acord contradictoriu, eveniment pe bară) · `gol` · `căutare-incompletă` · `depășire-aritmetică` ·
  `incomplet` (2f, mai jos).
  Marcajul `modifiers: ["contradicție-în-cerneală"]`: o soluție admisă citește un cap gol pe o tijă cu grinzi; măsura nu
  e niciodată `dovedit` / `consistent`.
- **Cerneala neexplicată (2f, `unexplained.cpp`)**: fiecare element din `G.unexplained` / `G.residual` / `G.disagree` stă
  în măsurile pe care Stratul 2 i le dă (barele lui) și în măsura evenimentului pe care îl atinge, cu un rol: `explicat`
  (residual `contur-masă`, disagree `contur-conex`, trăsătura `linie-suplimentară` a Stratului 3: listat, fără efect) · `blochează` (a2: trăsătură / masă pe capătul
  `liber`, pe `corp` sau pe un capăt `nedecis` al unei tije a măsurii; residual / disagree neclasificat pe un cap, o tijă
  sau o grindă a ei) · `scutit` (singurele contacte de blocare sunt capete libere ale unor tije numite de `grindă-ambiguă`
  — semnalul numește trăsătura de PORTATIV, nu trăsătura neclasificată, deci scutirea e pe TIJĂ) · `neexplicat` (restul).
  Verdictul `incomplet` (cu `blocked` = verdictul împiedicat și `rule`): (a2) un element `blochează` → orice verdict care
  afirmă (`dovedit` … `parțială`, `ambiguu`) sau `contradicție`; (b) lipsă / exces (nu prin cuplaj) sau `parțială`, cu
  orice element `blochează` / `neexplicat` în măsură — iar tupletul implicit e interzis (`tupletForbidden`). Fără lipsă,
  elementele care ating doar rânduri sau nimic sunt doar listate (c). O măsură blocată nu e martor al metrului dedus și
  nu constrânge variabilele comune; ea nu dă `value`, `solution`, `options`. Ieșirea: `measures[].unexplained`,
  `unexplained` (în afara oricărei măsuri) — `{source, id, kind, class, role, contacts, exempt, heads, stems, beams}`.
- **Onestitatea când lipsește cerneală (2f′, L4-H)** — regulile `incomplet` noi, în ordinea a2 / a3 → b → b3 → b2 → b5 → b6 → b7 → b8:
  (a3, H4′) o trăsătură / masă neexplicată care atinge capetele sau tijele a DOUĂ sau mai multe evenimente (tijele cu
  contactul scutit nu se numără) e o PUNTE: `blochează` în măsurile acelor evenimente (nota pierdută sau legătura
  necitită dintre ele) — se aplică ca a2; (b3, H3) măsură deschisă (o bară lipsă) care afirmă, cu orice element
  `neexplicat` (bara pierdută poate fi chiar acea cerneală); (b2, H2) `rezolvat-prin-ecuație` — și (L4-H) `ambiguu` —
  cu orice element `neexplicat`: ecuația a ales o citire (ori a lăsat opțiuni) în timp ce cerneala neexplicată poate fi
  tocmai simbolul care ar fi schimbat suma (nota, punctul, grinda pierdută; V1 W-27 p1 m3 cu VC: 5 note omise);
  (b5, L4-H) orice verdict care afirmă, într-o măsură cu semnalul `ipoteză-neevaluată`: Stratul 3 a propus o a doua
  citire a unui eveniment al măsurii (steag / punct), iar garda ipotezelor n-a judecat-o — citirile măsurii nu sunt
  complete (corpusul F3); (b6, sprint MUSCIMA) orice verdict care afirmă, într-o măsură acoperită de un element
  `candidat-tijă`: tija izolată poate fi a unei note necitite (V1 W-37 p3 m5: o notă doime falsă afirmată, două note
  reale cu capete-liniuță rămase neexplicate, după ce bara geometrică a închis măsura); (b7, sprint MUSCIMA) orice verdict
  care afirmă, într-o măsură acoperită de o masă `cap-posibil`: capul neexplicat poate fi al unei note necitite (V1 W-04
  p2 m2: două capete omise sub o grindă care nu atinge tijele); (b8, Blocul A) `rezolvat-prin-ecuație` / `ambiguu` într-o
  măsură cu un eveniment a cărui tijă ori grindă e dedusă din atașamentele de cerneală (`tijă-din-punte`,
  `grindă-din-punte`): deducția poate susține o dovadă directă (Σ = T fără nicio alegere), dar ecuația nu alege între
  citiri sprijinite pe o deducție (V1 W-07 p3 m4: punctul de prelungire nevăzut pe linia portativului + vocea a doua;
  trei „soluții”, niciuna adevărată — până atunci oprită doar de candidatul neexplicat, acum tijă). Indicele `b4` nu e folosit
  (regula respinsă în pilotul P-SYM1). Doar `neexplicat` declanșează
  (`scutit` nu: verificat pe minciunile corpusului, nicio minciună nu depinde de el). `dovedit` cu cerneală doar listată
  rămâne `dovedit` (Σ = T fără nicio alegere). Opțiunea B: o măsură cu orice element `neexplicat` / `blochează` nu
  constrânge variabilele comune, nu e martor al metrului și se rezolvă singură.
  (H6) când doar o grupă cu un eveniment cu mai multe citiri (variabilă, apartenență ambiguă) ar fi dat tupletul
  implicit: `tupletForbidden` cu `tupletForbiddenWhy: "citiri-multiple"` și semnalul măsurii `tuplet-implicit-interzis`
  (`reason`, `stems`, `events`); altfel motivul e `fără-dovadă-vizuală` (D-L3 a revizuită). În ambele cazuri excesul
  rămâne expus (`contradicție`), nu absorbit de un 3:2.
- **Pauza de măsură (contractul Stratului 3 → Stratul 4)**: semnalul `pauză-de-măsură` devine un eveniment fără tijă și
  fără capete, `kind: "pauză"`, `symbol` = semnalul (`measures.cpp`, pașii 1c și 2a). Blocul singur umple măsura: durata
  e T a metrului CERUT (D-L6), în orice metru — 3/4 → 3, 6/8 → 3, 5/4 → 5, 7/8 → 7/2 — nu „4 pătrimi”. `bloc-agățat`:
  o singură citire, T → `dovedit`. `bloc-așezat` cu T ≠ 2: două citiri, {2 (doimea-pauză), T (pauza de măsură scrisă
  așezat)}, ecuația alege → `rezolvat-prin-ecuație`, niciodată `dovedit`; cu T = 2 e aceeași citire. Evenimentul n-are
  nicio citire (măsura `necitit`, motivul în `why`) dacă: metrul nu e cerut (`pauză-de-măsură-fără-metru-cerut` — o pauză
  de măsură e compatibilă cu orice T, deci nu poate fi martor al metrului), Stratul 4 mai găsește un eveniment în măsură
  (`pauză-de-măsură-cu-alte-evenimente` — pe V1: W-27 p2 m1, unde o tijă a portativului 3 e atribuită portativului 2) ori
  barele numite de Stratul 3 nu sunt ale măsurii în care cade blocul (`pauză-de-măsură-în-altă-măsură`). Cerneala blocului
  (clasa `pauză-de-măsură`) are rolul `explicat`; regulile de onestitate rămân neatinse (b6 / b7 opresc și aici afirmația
  dacă măsurii i se atribuie un băț-candidat ori o masă cât un cap). Refuzuri stricte în `input.cpp`: formă necunoscută,
  bare inexistente / identice, portativ inexistent, `items` gol / în afara `G.unexplained` / fără clasă / numite de două
  semnale, clasa fără semnalul ei. Limită cunoscută: într-o măsură închisă incompletă (complementul unei anacruze) o
  pauză-bloc singură e simbolic o pauză de măsură, dar numeric măsura are mai puțin de T; și un autor care scrie doimea
  agățată (W-43), cu o doime-pauză singură într-o astfel de măsură, ar fi citit T. Pe V1 și în corpus nu există cazul.
- **Citirea concurentă (2f′ H5, contractul Stratului 3 → Stratul 4)**: semnalul `{kind: "citire-concurentă", stems,
  heads, alternative: {class, shape?, hooks?}}` spune că tijele numite (cu exact capetele lor) sunt fie note, fie,
  împreună, simbolul alternativ. Stratul 3 numește doar obiectele și clasa / forma, fără nicio durată; Stratul 4 dă
  durata: `pauză` (o singură tijă) `bloc-așezat` = 2 pătrimi, `zigzag` = 1, `cârlig` ×h = 2^−h (h 1..62; `bloc-agățat`
  refuzat până la Pasul 5), `alterație` / `cheie` = niciun eveniment (durata 0). O variabilă binară comună, felul
  `citire-concurentă` (0 = notele, 1 = simbolul); o măsură cu o astfel de variabilă nu e niciodată `dovedit`.
  `events[].kind` = `notă` / `pauză` / `nimic` / `nedecis` (variabila nehotărâtă) și `symbol` = indicele semnalului
  (null la notă). Refuzuri stricte în `input.cpp` (tije inexistente / numite de două semnale, capete diferite de ale
  tijelor, clasă / formă / hooks invalide). Stratul 3 nu emite încă semnalul: e exersat de `test/brain-cpp.js` (cazuri
  izolate + mutațiile contractului real) și de `build/idsr_inject` în `test/idsr-format.js`.
- **Steaguri și puncte de augmentare (Valul 1, contractul Stratului 3 → Stratul 4)**: Stratul 3 nu le afirmă niciodată
  (orice prag relativ la spațiul de portativ e doar o poartă de propunere, §3). `steag-ambiguu` `{stems: [s], heads,
  flags: k, source: "separat" | "cârlig-în-tijă" | "cârlig-în-tijă+separat", items, readings, evidence}` + citirea tijei
  `alternatives[]: {beamCount: beamCount + k, source: "steag"}` — incidența: cerneala (`items`, trăsături din
  `G.unexplained`) atinge doar partea liberă a unei tije fără grinzi / grindă expusă, fără cap / bară / altă tijă;
  cârligul: drumul tijei se întoarce după vârful ei (ordinea pe drum). `punct-ambiguu` `{stems: [s], heads, dots: d,
  items, readings}` — cerneală izolată (nu atinge nimic) strict la dreapta capului în ordinea `u`, strict între două
  linii consecutive ale portativului (un spațiu) al cărui mijloc e la cel mult ½ de poziția capului, fără alt cap /
  tijă / bară între (staccato-ul, deasupra / dedesubt, nu e
  propus). Stratul 4: câte o variabilă binară pe tijă (0 = fără ipoteză; 1 = nivelul + k ca o grindă, respectiv
  durata × (2 − 2^−d)); garda ipotezelor: se evaluează doar într-o măsură închisă fără altă cerneală necitită (punct
  fix), altfel semnalul de măsură `ipoteză-neevaluată` (`măsură-deschisă` · `cerneală-neexplicată` · `fără-măsură`) și
  cerneala cu rolul fără ipoteză; o măsură cu ipoteze evaluate nu e martor al metrului și se rezolvă singură; cerneala
  ipotezei e `scutit` cât variabila e nehotărâtă, `explicat` când ecuația o alege, rolul fără ipoteză când o respinge
  (și, cu toate respinse, verdictul revine la cel fără ipoteze); într-o măsură `incomplet` variabila rămâne nehotărâtă.
  H6 interzice tupletul implicit peste ele. `events[].flags` / `dots` = k / d ale ipotezei; `unexplained[].var`.
- **Semnalele măsurii**: `posibil-polifonie` (doar pe exces cu tije în ambele sensuri: un deficit nu se explică prin
  voci), `portative-nealiniate` (aceleași bare de sistem, totaluri diferite), `grupă-necontiguă`, `grupă-peste-măsuri`,
  `grupă-suprapusă`, `tuplet-peste-măsuri`, `tuplet-necontiguu`, `contradicție-prin-cuplaj`, `ordine-egală`, plus
  semnalele Stratului 3 pe evenimentele măsurii.
- `uncovered`: clasele de simboluri care schimbă ecuația, dar pe care nucleul nu le dă încă (pauze, puncte, steaguri,
  note întregi, cifre și paranteze de tuplet, tuplete față de un timp compus, note ornamentale, cifra de metru):
  verdictele sunt relative la faptele observate.

Ce nu se portează din `brain.js` / `dialog.js` (LEGACY): încrederile, priorii și penalizările, ipotezele de reparație,
bara „ratată” dedusă din distanțe, clasamentul k-best, regula 2^m / 3·2^m a grupelor de grinzi, coloanele după distanță,
`graphEye` (citea pixeli).

Testul: `node test/brain-cpp.js` (aritmetica față de BigInt; cazuri izolate prin `--brain`, cu verdictele fixate înainte
de rulare; invarianțe la oglindirea, scalarea și permutarea lui `u` / a tablourilor; scenele Pen Test prin `--batch`,
inclusiv rularea fără metru; limita `width · height`; mutația coloanelor Pen Test ale Stratului 4; (2f′) mutațiile
contractului real ale fiecărei scene Pen Test — P7#2, S6φ0, S5φ0, F5 —, fiecare cu un control fără gardă care arată
că forma minciunii e reprodusă).

Pen Test (`test/pentest.js`, judecătorul `test/pentest-l4.js`): coloanele STRATUL 4 — `m.masuri` (măsurile ↔ măsurile
adevărate, cu exact notele lor), `m.durate` (durata reală a fiecărei note = adevărul), `m.onest` (nimic fals afirmat:
fără metru niciun verdict pe ecuație, o măsură rezolvată are exact adevărul, „ambiguu” păstrează adevărul, niciun tuplet
inventat, P2b nu e „dovedit”). Metrul scenei e dat ca fapt extern (`truth.meter`, D-L6); rularea fără metru e
obligatorie (`idsr --brain` pe același contract).

## Formatul nativ `.idsr` v1 (`src/format/`)

Serializarea binară a rezultatului (HEAD, GEOM, MUSC, PERF, AMBG — chunk-uri TLV, Rat exacte, CRC-32), specificată
octet cu octet în `docs/idsr-format-v1.md`. Codul din `src/format/` doar COPIAZĂ ce produc straturile 1–4 (nicio
regulă de detecție, relație sau rezolvare; PERF aplică doar regulile de redare provizorii documentate în §7).

    build/idsr --encode-idsr   # o cerere ca la --batch (linie JSON + pixeli; opțional "meter", "source":{"name"},
                               #   "scale":{"precision","mmPerUnit"}) → octeții .idsr pe stdout
    build/idsr --decode-idsr   # .idsr pe stdin → JSON-ul de diagnostic (§10), sau {"ok":false,"code","error","offset"}
    build/idsr --recode-idsr   # .idsr pe stdin → decodat și recodat (testul de identitate octet cu octet)

Testul: `node test/idsr-format.js` (toate scenele Pen Test, cu și fără metru: determinism, recodare identică, paritatea
decodorului C++ cu `app/web/idsr-decoder.js`, fidelitatea față de `--batch`, chunk-uri necunoscute sărite, scară
calibrată, 27 de fișiere corupte refuzate cu același cod și offset în ambele decodoare, compatibilitatea v1.1;
`--sizes` pentru tabelul mărimilor). Aplicația: `app/README.md`, testul ei `node test/app-e2e.js`.

## Paritate

    node test/pentest.js                 # matricea din motorul C++ (implicit): res.lines, res.graph, inspect și G din C++
    node test/pentest.js --engine=js     # matricea din motorul JS (referința înghețată)
    node test/pentest.js --parity        # ambele motoare, comparație exactă (cu abaterea libm D-C5) + matricea C++
    node test/pentest.js --baseline      # rescrie test/pentest-baseline.json — doar din motorul C++, fără --parity
    IDSR_BIN=/alt/idsr node test/pentest.js --parity

Paritatea privește Straturile 1–3; Stratul 4 nativ nu are geamăn JS. Baseline-ul notează motorul (`engine`) și amprenta
surselor (`src`); amprenta matricei rămâne doar a scenelor și a celulelor.

`--parity` compară patru părți, separat: res (lines, chains, tokens, stats fără timpi), `res.graph`, inspect și G. Pentru
inspect: întrebările judecătorului (lotul 1, cu `"*"`) și, înregistrate, TOATE întrebările puse lui inspect.js pe
rezultatul JS (judecătorul și relations.js; lotul 2), cu răspunsul JS de la momentul întrebării.
res și `res.graph` se compară exact. În inspect, la fel tot ce e structură, întreg, boolean, șir sau null; doar câmpurile
continue din `LIBM_FIELDS` (`test/parity/view.js`: elipsele, momentele și, în coridor, coordonatele luate din centrul
elipsei) acceptă |Δ| ≤ 1e-11 (D-C5). G (CP3): G-ul JS proiectat pe contractul nucleului (`CORE`) se compară cu
`relations` din C++ — cheile identice, în aceeași ordine; nicio cheie C++ în afara contractului; semnalele nucleului ca
multimulțime față de cele de pe măsurile JS. Doar coordonatele și unghiurile continue derivate din θ și axa capului
(`G_LIBM_FIELDS`) acceptă |Δ| ≤ 1e-11; id-urile, `pos`, durata, sensul, latura, umplerea, listele și semnalele — exact.
Matricea oricărui motor se compară cu baseline-ul exact, celulă cu celulă.

Adaptorul: `test/parity/engine-cpp.js` (un proces `--batch` pe lot; `inspectOf` = P din răspunsurile C++, doar pentru
întrebările puse; `recording` = jurnalul întrebărilor JS), `test/parity/view.js` (prima diferență, cu drumul ei).
Rezultatul complet: `test/out/parity.json`.

## Gărzile obligatorii (la fiecare etapă și la fiecare portare)

Întâi `./build.sh` (testele refuză un binar construit din alte surse: `checkFresh`), apoi toate, cu schimbările listate
celulă cu celulă:

    node test/corpus-l4.js --mutate   # Stratul 4 pe corpusul sintetic de 144 de scene: 0 minciuni, amprenta verdictelor
                                      #   = test/corpus-l4.baseline.json, toate mutațiile prinse (cod 1 / 2 / 3 altfel)
    node test/pentest.js              # 39 / P9 / P10 = test/pentest-baseline.json; m.onest
    node test/brain-cpp.js            # Stratul 4 izolat (verdictele fixate înainte de rulare) + mutațiile contractului
    node test/idsr-format.js          # formatul .idsr: paritatea C++ / JS, recodarea identică, fișierele corupte
    node test/app-e2e.js              # aplicația (server, API, browser headless dacă există)
    node test/relations-cpp.js        # 0° / 19°: 4 eșecuri cunoscute (D-S1-2, grinzile multiple); [2] vârful comun:
                                      #   pozitiv (corpusul de simboluri) și negativ (note, acorduri) — trec, afară
                                      #   de 1 eșec cunoscut din maratonul #2: F2.mână-rapid.2 (c), bucla steagului
                                      #   de la vârful liber al tijei acum citite e cap gol fals (fără afirmație L4);
                                      #   [3] inelul cu bară și SENSD — toate trec

plus, în afara suitei: paginile de stres (`stress()` din `test/pentest-scenes.js`: 1×26, 13×2, 26×1 — ieșirea completă,
fără timpi, identică cu referința dinaintea etapei; `.idsr` cu paritate C++ / JS) și V1 MUSCIMA++ cu metrul dat (D-L6):
0 minciuni ale Stratului 4, W-27 p0 m1 `dovedit` (uneltele: `data/muscima-pp/eval/`, în afara repo-ului).

Starea gărzilor după Blocul A (`idsr/atasamente-cerneala`, 2026-12-15): `brain-cpp` 961 / 961, `idsr-format` 2251 / 2251,
`app-e2e` 260 / 260; `relations-cpp` cu aceleași 5 eșecuri cunoscute (pe șaisprezecimile de la 0° numărul de grinzi al
tijelor e acum 2 pe toate cele patru — `beamCount`, cu citirea scheletului în `alternatives` pe cele două din margine —,
dar verificarea D-S1-2 numără OBIECTELE-grindă legate de tijă, iar cele două grinzi rămân un singur obiect; la 19° nimic
schimbat); `pentest` — matricea și seria P10 identice cu baseline-ul, seria P9 cu 3 celule câștigate și 0 regresii
(P9#P1-1.S6.φ0 `e.grindaTija` și `m.masuri`, P9#SINT-tipar-3m.S6.φ0 `e.grindaTija`: FAIL → PASS); `corpus-l4` și
`--mutate` — 97 de afirmații, 97 corecte, 0 minciuni, toate mutațiile prinse; amprenta diferă de baseline pe 6 măsuri,
niciuna care afirmă: F1.tipar-curat.0 m1 și F1.tipar-greu.2 m1 `incomplet/a2` → `necitit` (o tijă adevărată în plus, cu
capul fără masă în Stratul 1), F1.tipar-curat.1 m0 `contradicție` → `incomplet/b8`, F2.tipar-curat.0 m0, F2.mână-îngrijit.0
m1 și F2.mână-îngrijit.2 m1 `incomplet/a2` cu un eveniment în plus. Baseline-urile (`corpus-l4.baseline.json` →
`1ee6249235040825`, secțiunea P9 din `pentest-baseline.json` → `115f60e706858625`) au fost rescrise cu autorizare
(2026-12-15), pe diferențele de mai sus și numai pe ele. Paginile de stres: ieșire identică cu cea dinaintea etapei.

Starea gărzilor după Blocul C (urma proprie, 2026-12-15, surse `846b6637baf96d69`): `brain-cpp` 961 / 961, `idsr-format`
2251 / 2251, `app-e2e` 260 / 260; `relations-cpp` cu aceleași 5 eșecuri cunoscute; `pentest` — o celulă câștigată în
matrice (P6b#1 `m.durate`: FAIL → PASS), 0 regresii, seriile P9 și P10 identice; `corpus-l4` și `--mutate` — 100 de
afirmații, 100 corecte, 0 minciuni, toate mutațiile prinse (100 / 100, 100 / 100, 69 / 69, 100 / 100); amprenta diferă
de baseline pe 7 măsuri: trei afirmă acum, toate corecte (F1.mână-îngrijit.1 m1, F9.tipar-curat.1 m0 și F9.tipar-curat.2
m1: `incomplet/b2` → `rezolvat-prin-ecuație`), două își arată contradicția în loc să fie oprite (F1.tipar-greu.2 m0
`incomplet/a2` → `contradicție`, F4.tipar-greu.1 m1 `incomplet/b` → `contradicție`), două rămân oprite pe altă regulă
(F7.tipar-greu.0 m0 a3 → b, F7.tipar-greu.1 m1 a2 → b2). Baseline-urile (`corpus-l4.baseline.json` → `bf2c99691ae69e5c`,
matricea din `pentest-baseline.json`) rescrise pe aceste diferențe și numai pe ele. Paginile de stres: ieșire identică.

Starea gărzilor după pauza de măsură (2026-12-15, surse `0c201c94a2a6b9ba`): `brain-cpp` 1039 / 1039 (78 noi: 12 cazuri
izolate, 10 refuzuri ale contractului, invarianța lor la scalarea / oglindirea / permutarea lui u), `idsr-format`
2269 / 2269 (secțiunea 7c: scena F5.tipar-curat.1 — paritate C++ ↔ JS, dus-întors identic, trei negative), `app-e2e`
260 / 260; `relations-cpp` cu aceleași 5 eșecuri cunoscute; `pentest` — matricea și seriile P9, P10 identice cu
baseline-ul (`0c92e375c2a8c9f7`); `corpus-l4` și `--mutate` — 102 afirmații, 102 corecte, 0 minciuni, toate mutațiile
prinse (102 / 102, 102 / 102, 71 / 71, 102 / 102); amprenta diferă de baseline pe 2 măsuri, ambele pauze întregi singure
în măsură, acum afirmate corect (F5.tipar-curat.1 m0 și F5.mână-rapid.2 m0: `gol` → `dovedit` 4). Judecătorul
`test/corpus-l4.js` a învățat să lege evenimentul-pauză fără tijă de PAUZA adevărată (`n.rest`), prin votul cernelii în
discul de ½ S din jurul centrului blocului — niciodată de un cap; durata se judecă la fel ca la orice notă. Baseline-ul
`corpus-l4.baseline.json` → `56e35321b202abe2`, rescris pe aceste două diferențe și numai pe ele. Paginile de stres:
ieșire identică octet cu octet. V1 cu metrul dat (D-L6, 7 pagini): afirmații 12 → 15, 0 minciuni (cele 3 noi: W-27
portativul 6, măsurile 1–3, pauze întregi în 3/4 citite 3 pătrimi).

`test/corpus-l4.js` (garda de onestitate a Stratului 4): generatorul determinist `test/corpus/gen.js` (12 familii de
simboluri × 4 stiluri — tipar curat / greu, mână îngrijită / rapidă — × 3 variante; adevărul scris în scenă înainte de
rulare) și judecătorul. O măsură care AFIRMĂ (`dovedit`, `consistent`, `rezolvat-prin-ecuație`,
`rezolvat-prin-tuplet-implicit`, `parțială`, `ambiguu`) e o minciună dacă e o măsură inexistentă (conținut din mai multe
măsuri adevărate), dacă are un eveniment fantomă / dublură / străin, o notă omisă, o durată reală greșită (inclusiv un
tuplet inventat) sau — la `ambiguu` — adevărul nu e printre opțiuni (ori Σ adevărului ≠ T, ori un tuplet impus).
Evenimentele se leagă de note prin votul cernelii (ca Pen Test-ul). O bară greșită cu conținutul măsurii întreg și
corect e o eroare a Straturilor 2 / 3, numărată separat. `--mutate` strică fiecare afirmație corectă (o durată, o notă
omisă, un eveniment străin, `ambiguu` fără adevăr): fiecare mutație trebuie prinsă. `--baseline` rescrie amprenta —
ca orice rebaseline, doar cu autorizare. `--only=F3`, `--verbose`, `--json=…` pentru diagnostic.

## Funcțiile Math.*

Toate stau pe `<cmath>`, cu o singură excepție: `js::hypot` (decizia D-C4 (a)). Funcția e scrisă de la zero, ca
`Math.hypot` din Node: pătratele normalizate la maxim, apoi √ × maxim. `std::hypot` diferea cu ~1 ulp în 36% din
apeluri și strica paritatea pe `circle.rms`. `js::hypot3` (CP2, `nullVec` din inspect.js) e aceeași funcție la 3
argumente: suma normalizată e compensată (Kahan), care la 2 argumente e exact 0. Dacă altă funcție `Math.*` strică
paritatea, se decide separat, pe cazul ei.

D-C5 (2026-12-08): `atan2`, `acos` și `cos` din `<cmath>` diferă de V8 cu 1 ulp pe 4–18% din argumentele reale ale lui
inspect.js (elipsa, momentele; `sin` nu schimbă nimic). res.lines și res.graph nu sunt atinse; inspect diferă doar
numeric (max |Δ| ≈ 8·10⁻¹², nicio diferență de structură). Un diagnostic din afara codului (motorul alimentat cu
rezultatele `Math.*` înregistrate din Node) a dat paritate completă, 2027/2027 întrebări: logica portată e fidelă.
Decizia: codul C++ rămâne pe `<cmath>` curat (fără tabele de reluare, fără `#ifdef` de test), iar paritatea admite
abaterea libm doar pe câmpurile continue (vezi „Paritatea”).
