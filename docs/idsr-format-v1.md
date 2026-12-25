# Formatul nativ `.idsr` — versiunea 1.1

`.idsr` e formatul binar de salvare și schimb al IDSR: sursa de adevăr a unei reconstrucții. Nu e ZIP, nu e XML, nu are
dependențe: un antet fix urmat de chunk-uri TLV. MusicXML / MIDI rămân, cel mult, exporturi secundare.

Ce păstrează, fără pierderi și fără alegeri ascunse:

- **geometria 1:1** a originalului, în unitățile paginii (pixelul imaginii sursă): dacă între două bare sunt 3 cm pe
  hârtie, distanța lor în fișier e exact aceeași (nicio re-paginare);
- **muzica exactă**: duratele și tupletele ca fracții `Rat` (int64/int64), fără `divisions` rotunjite; evenimentele nu
  stau în „cutii de măsuri” (barele sunt obiecte independente, măsura e doar o delimitare care numește barele și
  evenimentele); grinzile sunt obiecte libere care numesc direct tijele;
- **onestitatea**: verdictele Stratului 4 pe măsuri, variabilele și alternativele Stratului 3, contradicțiile și
  cerneala pe care straturile de dedesubt n-o explică — nimic colapsat într-o ghicire;
- **structura sistemelor** (`SYST`): grupele de bare, granițele compuse, coloanele de măsuri cu proveniența alinierii
  (cerneală sau ordine) și verificarea totalurilor, apartenențele ambigue — copiate din Straturile 3 și 4;
- **redarea** (`PERF`): un strat MIDI+ cronologic, derivat determinist (provizoriu), sincronizat pe coloane.

Implementări de referință: `port/cpp17/src/format/` (C++17: cod, decodare, JSON de diagnostic) și
`app/web/idsr-decoder.js` (decoderul web, același JSON). Testul: `node test/idsr-format.js`.

## 1. Convenții

| tip | octeți | codare |
|---|---|---|
| `u8` / `i8` | 1 | întreg fără / cu semn |
| `u16` | 2 | little-endian |
| `u32` / `i32` | 4 | little-endian (`i32`: complement față de 2) |
| `u64` / `i64` | 8 | little-endian |
| `f64` | 8 | IEEE-754 binary64, little-endian (biții exacți ai valorii motorului) |
| `str` | 4 + L | `u32` L (lungimea în octeți), apoi L octeți UTF-8 **valid** (fără supra-lungi, fără surogate, ≤ U+10FFFF; un BOM e un caracter ca oricare altul) |
| `rat` | 16 | `i64` numărător, `i64` numitor; **canonic**: numitor ≥ 1, cmmdc(\|n\|, d) = 1, n ≠ −2⁶³, iar 0 se scrie 0/1 |
| `list<T>` | 4 + … | `u32` N, apoi N elemente T |
| `ids` | 4 + 4N | `list<i32>` |
| `val` | ≥ 1 | arbore de valori (§1.1) |

Nicio aliniere, nicio umplutură. Un id „niciunul” se scrie `-1`. O fracție **nefolosită** (flag-ul ei e 0) se scrie
obligatoriu `0/1` — astfel un document are o singură codare (dus-întorsul e identic octet cu octet).

### 1.1 `val` — arbore de valori

Pentru conținutul deschis (semnale, detaliul exact al unei măsuri), copiat neschimbat din ieșirea Straturilor 3–4:

| octet de tip | conținut |
|---|---|
| `0` | null |
| `1` / `2` | false / true |
| `3` | `f64` |
| `4` | `str` |
| `5` | tablou: `u32` N, apoi N `val` |
| `6` | obiect: `u32` N, apoi N perechi (`str` cheie, `val`); cheile sunt unice, ordinea lor se păstrează |

Adâncimea maximă: 64. Orice alt octet de tip, o cheie dublă sau o adâncime mai mare = eroare `val`.

## 2. Antetul fix (56 de octeți în v1.0)

| deplasament | tip | câmp | regulă |
|---|---|---|---|
| 0 | 4 × u8 | magic | `49 44 53 52` = `"IDSR"` |
| 4 | u16 | major | `1`; alt major = fișier necitibil (eroare `versiune`) |
| 6 | u16 | minor | `1` când fișierul are partitura aplicației (§8b–8d), altfel `0`; un minor mai mare e citit (vezi §9) |
| 8 | u32 | headerSize | `56` în v1.0; ≥ 56; chunk-urile încep la `headerSize` |
| 12 | u32 | flags | bit 0 `HAS_STAVES` (≥ 1 portativ în HEAD) · bit 1 `L4_OK` (Stratul 4 a rulat) · bit 2 `METER_KNOWN` (metrul e cunoscut); restul 0 în v1.0. Trebuie să corespundă conținutului |
| 16 | u64 | fileSize | lungimea totală a fișierului, în octeți |
| 24 | u32 | crc | CRC-32 IEEE (polinom reflectat `0xEDB88320`, valoare inițială și finală inversate — ca în PNG / zlib) al **întregului fișier**, calculat cu acești 4 octeți citiți ca zero |
| 28 | u8 | precision | precizia scării: `0` relative_only · `1` calibrated_paper · `2` exact_pdf |
| 29 | u8 | unit | `0` = pixelul imaginii sursă (singura unitate v1) |
| 30 | u16 | rezervat | `0` |
| 32 | f64 | pageWidth | lățimea paginii, în unități (finită, ≥ 0) |
| 40 | f64 | pageHeight | înălțimea paginii, în unități (finită, ≥ 0) |
| 48 | f64 | mm_per_unit | milimetri pe unitate: `0` dacă precision = relative_only; altfel finit și > 0 |

Toate coordonatele din fișier sunt în unități; distanța fizică = distanța × `mm_per_unit` (când precizia nu e
`relative_only`).

## 3. Chunk-urile

De la `headerSize` până exact la `fileSize`, o succesiune de chunk-uri:

| deplasament | tip | câmp |
|---|---|---|
| 0 | 4 × u8 | tag: 4 caractere ASCII tipăribile (0x20…0x7E) |
| 4 | u32 | lungimea payload-ului (L) |
| 8 | L octeți | payload |

Chunk-urile cunoscute în v1: `HEAD`, `GEOM`, `MUSC`, `SYST`, `PERF`, `AMBG` — fiecare **exact o dată, în această
ordine**. Orice
alt tag e un chunk necunoscut: cititorul îl **sare** (lungimea îi spune cât) și îl raportează în tabelul de chunk-uri;
chunk-urile necunoscute pot sta oriunde. Un payload cunoscut trebuie consumat exact (§9 pentru minorii viitori).

## 4. `HEAD` — metadate, portative, sisteme, metru

| câmp | tip | sens |
|---|---|---|
| engine | str | `"idsr-cpp17"` |
| src | str | amprenta surselor motorului care a scris fișierul |
| sourceName | str | numele fișierului sursă (metadată; poate fi gol) |
| requestedMeter | str | metrul cerut (`"n/d"`), sau gol = „Auto” |
| sourceWidth, sourceHeight | u32, u32 | dimensiunile imaginii sursă, în pixeli |
| hasFrame | u8 | 0/1: există un sistem de coordonate al portativelor |
| theta, thetaStaff | f64, f64 | unghiul portativului (grade) |
| d0x, d0y, n0x, n0y | 4 × f64 | baza ortonormată a sistemului portativului: U = x·d0x + y·d0y, V = x·n0x + y·n0y |
| S | f64 | pasul portativului (mediana) |
| sign | i8 | ±1: sensul timpului de-a lungul lui d0 |
| staves | list | fiecare: `i32 id`, `i32 system`, `f64 S` (S local), `f64 thickness`, `f64 U0`, `f64 U1` (extinderea în U), `f64 ox`, `f64 oy` (originea: începutul portativului în sensul timpului — U0 dacă sign > 0, altfel U1 — pe rândul din mijloc) |
| systems | list | fiecare: `i32 id`, `ids staves` (de sus în jos) |
| meter.known | u8 | 0/1 |
| meter.source | str | `"cerere"` · `"consistență"` · `"necunoscut"` |
| meter.num, meter.den | i32, i32 | cifrele cerute (0 dacă metrul e dedus sau necunoscut) |
| meter.T | rat | durata măsurii în pătrimi (nefolosită = 0/1 dacă necunoscut) |
| meter.reason | str | (necunoscut) de ce; (consistență cu `known` = 0) `"metru-pe-segmente"`: T dedus doar pe segmente contigue ale portativelor (D-L2 b), nu pe toată pagina |
| meter.witnesses | ids | (consistență) măsurile închise care îl dau (pe segmente: martorii tuturor segmentelor) |
| meter.totals | list | fiecare: `rat total`, `ids measures` — totalurile posibile (metru necunoscut / inconsistent) |
| meter.candidates | list<rat> | (metru-ambiguu) totalurile comune |

## 5. `GEOM` — geometria exactă 1:1

Toate coordonatele sunt în unitățile paginii (`f64`, biții exacți ai motorului). Nimic nu e re-așezat.

| listă | element |
|---|---|
| staffLines | `i32 staff`, apoi `list rows`; un rând: `f64 a`, `f64 b` (dreapta potrivită V = a + b·U în sistemul portativului), `list pieces`; o bucată = o primitivă a rândului: `i32 lineId`, `u8 kind` (0 dreaptă: 2 puncte = segmentul ei · 1 curbă: toate punctele), `f64 thickness`, `list<(f64 x, f64 y)> points` |
| bars | `i32 id`, `i32 lineId`, `f64 x1, y1, x2, y2` (capetele), `f64 thickness`, `ids staves` (portativele incidente), `list<(i32 staff, f64 u)>` (poziția pe fiecare portativ, în S de la origine) |
| heads | `i32 id`, `i32 staff`, `f64 x, y` (centrul), `f64 rx, ry` (semiaxele), `f64 angle` (axa mare, radiani, 0…π, în sistemul imaginii cu y în jos), `f64 u, v` (poziția în sistemul portativului, în S), `u8 fill` (0 plin · 1 gol), `u8 flags` (bit 0 split = parte a unei mase despicate prin incidență · bit 1 umplere-ambiguă) |
| stems | `i32 id`, `i32 staff`, `i32 lineId`, `f64 x1, y1, x2, y2` (AMBELE capete), `f64 thickness` (a primitivei), `f64 u, vTop, vBottom`, `i8 headEnd` (−1 fără cap · 0 capătul 1 · 1 capătul 2), `u8 dir` (0 nedecis · 1 sus · 2 jos) |
| beams | `i32 id`, `i32 lineId`, `f64 x1, y1, x2, y2` (capetele), `f64 thickness`, `f64 angle` (față de portativ, grade), `ids stems` (tijele legate DIRECT, prin id) |

## 6. `MUSC` — structura muzicală exactă

| listă | element |
|---|---|
| notes | o notă = un cap: `i32 head`, `i32 staff`, `ids events` (evenimentele care îl conțin), `ids stems`, `f64 pos` (poziția pe portativ: 0 = linia din mijloc, ±2 = liniile de margine, pozitiv în jos; întreg = pe linie, jumătate = în spațiu), `i32 step` + `u8 stepValid` (pasul diatonic față de linia din mijloc, în sus = −2·pos, dacă pos e un multiplu exact de ½; altfel step = 0, stepValid = 0), `rat alter` (alterația în semitonuri, fracție — pregătită pentru microtonii), `u8 alterSource` (0 neobservată: nucleul nu dă încă alterații · 1 observată), `u8 fill` (0 plin · 1 gol), `u8 flags` (bit 0 split · bit 1 umplere-ambiguă) |
| events | `i32 id`, `i32 stem` (−1 = cap fără tijă; și pauza de măsură, care n-are nici capete), `i32 staff`, `i32 measure` (−1 = nedelimitat), `f64 u`, `u8 dir`, `u8 fill` (0 plin · 1 gol · 2 mixt · 3 nedat), `u8 flags` (bit 0 readable · bit 1 hasDuration · bit 2 hasValue), `u8 kind` (2f′ H5: 0 `notă` · 1 `pauză` · 2 `nimic` — simbolul alternativ nu e un eveniment, ex. alterație / cheie · 3 `nedecis` — citirea concurentă nehotărâtă), `i32 symbol` (semnalul `citire-concurentă` al Stratului 3 care descrie simbolul, indice în `AMBG.layer3Signals`; la o pauză de măsură — `kind` 1, `stem` −1, niciun cap — semnalul ei `pauză-de-măsură`; −1 la o notă — și numai la ea), `i32 beamCount`, `u8 hypFlags` (Valul 1: k ≤ 62 steaguri ale ipotezei `steag-ambiguu` pe tija evenimentului, 0 = niciuna; JSON `flags`), `u8 hypDots` (Valul 1: d ≤ 62 puncte de augmentare ale ipotezei `punct-ambiguu`, 0 = niciuna; JSON `dots`) — fiecare > 0 exact când `vars` conține o variabilă de felul ei, care o decide, `rat duration` (nominală, dacă e una singură), `rat value` (durata REALĂ din soluțiile Stratului 4, dacă e aceeași în toate), `rat factor` (produsul tupletelor explicite), `ids heads` (acordul), `ids tuplets`, `ids vars`, `list<rat> options` (duratele rămase în soluții, la evenimentele cu mai multe citiri), `list readings` (fiecare: `rat duration`, `u8 ink` = contradicție-în-cerneală, `list<(i32 var, u8 value)> when`), `list<str> sources`, `list<str> why` |
| measures | delimitarea, nu o cutie: `i32 id`, `i32 staff`, `i32 index`, `i32 barL`, `i32 barR` (−1 = marginea portativului), `u8 bounds` (0 închisă · 1 deschisă-la-început · 2 deschisă-la-sfârșit · 3 deschisă), `ids events` (în ordinea u) |
| headStem | `i32 stem`, `i32 head`, `u8 side` (0 stânga · 1 dreapta), `u8 end` (0 nedecis · 1 sus · 2 jos) |
| beamStem | `i32 beam`, `i32 stem` |
| beamGroups | `ids` (tijele legate prin grinzi) |
| tuplets | `i32 id`, `i32 measure`, `u8 kind` (0 explicit · 1 implicit — din soluția unică a Stratului 4), `i64 p`, `i64 q` („p în timpul lui q”, ≥ 1, nereduse), `rat nominal`, `rat actual`, `ids stems`, `ids events` |

Unitatea tuturor duratelor: **pătrimea**.

## 6b. `SYST` — structura sistemelor cu mai multe portative

Copiată, fără nicio interpretare nouă, din contractul Stratului 3 (`G.groups`, `G.compound`, `G.columns`, semnalele
`portativ-ambiguu` și `bară-sau-paranteză`) și din verificarea coloanelor a Stratului 4 (`brain.columns`). Un sistem cu un
singur portativ are aceeași formă (coloane cu o singură măsură).

| listă | element |
|---|---|
| groups | o familie de bare (bare cu aceeași mulțime de portative): `i32 id`, `i32 system`, `ids staves`, `ids bars` |
| compound | o graniță compusă (bare vecine pe aceleași portative, fără cerneală între ele — bara dublă, bara finală, paranteza lipită de bara inițială; între barele ei nu e nicio măsură): `i32 id`, `i32 system`, `ids staves`, `ids bars` |
| columns | `i32 id`, `i32 system`, `i32 index`, `u8 alignment` (0 `cerneală` — ambele granițe sunt bare comune tuturor portativelor · 1 `aliniere-prin-ordine` — cel puțin o graniță e a i-a bară proprie a fiecărui portativ), `u8 proofL`, `u8 proofR` (aceeași enumerare, pe fiecare graniță; `alignment` = 0 dacă și numai dacă ambele sunt 0), `i32 betweenL`, `i32 betweenR` (ancorele segmentului; −1 = segment deschis), `u8 check` (verificarea Stratului 4: 0 `egale` — un singur total real comun, toate măsurile comparate · 1 `diferite` — niciun total comun: semnalul `portative-nealiniate` · 2 `nedecis` — o măsură scoasă din comparație sau mai multe totaluri comune posibile · 3 `neverificat` — Stratul 4 n-a rulat · 4 `fără-pereche` — un singur portativ, nimic de comparat), `list<rat> common` (intersecția totalurilor comparate), `list measures` (pe portativ: `i32 staff`, `i32 barL`, `i32 barR` — barele contractului, `i32 measure` — măsura Stratului 4 cu aceste bare, −1 dacă lipsește, `list<rat> totals` — totalurile reale posibile comparate, `str excluded` — de ce e scoasă din comparație: verdictul ei, `fără-măsură`, `neverificat`; `""` = comparată) |
| staffAmbiguous | capul din golul dintre două portative ale aceluiași sistem: `i32 signal` (indice în `AMBG.layer3Signals`), `i32 system`, `i32 staffA` (citirea dată), `i32 staffB` (cealaltă), `i32 var` (variabila de apartenență a Stratului 4, −1 dacă nu există: evenimentul nu e citibil sau n-are măsură), `ids heads`, `ids stems`, `list events` (`i32 event`, `i32 measureA`, `i32 measureB` — măsura lui A și măsura lui B din aceeași coloană, −1) |
| barOrBracket | transversala exterioară a unei granițe compuse de la marginea portativelor: `i32 signal`, `i32 system`, `i32 bar`, `i32 compound` (id-ul graniței compuse), `u8 edge` (0 început · 1 sfârșit), `ids staves` |

Variabila de apartenență (`AMBG.variables`, `kind` = `portativ-ambiguu`, citirile „portativul A” · „portativul B”): cu
valoarea 0 evenimentul numără în măsura lui A, cu 1 în măsura lui B (unde e „oaspete”); ecuațiile ambelor măsuri decid,
iar o măsură cu o astfel de variabilă nu e niciodată `dovedit`.

## 7. `PERF` — stratul de redare MIDI+ (derivat, provizoriu)

| câmp | tip | sens |
|---|---|---|
| clefs | list | o cheie pe portativ, în ordinea `HEAD.staves`: `i32 staff`, `str clef` (`sol-implicită`, `sol-2`, `fa-4`, `cheie-do-fără-linie` sau `chei-concurente`), `u8 status` (0 `provizorie`: singura valoare a v1.0, inclusiv pentru cheile observate) |
| basis | str | regulile exacte cu care s-a derivat stratul (text) |
| tempos | list | `rat at` (pătrimi), `f64 bpm` (pătrimi pe minut, finit > 0); v1: un singur tempo, 0 → 120 |
| spans | list | pe măsură: `i32 measure`, `i32 staff`, `rat start`, `rat length`, `u8 played`, `str reason` (de ce nu se redă) |
| notes | list, cronologic | `rat onset`, `rat duration` (pătrimi, exacte), `f64 onsetSec`, `f64 durationSec` (la tabelul de tempo), `i32 midi` (0…127), `f64 cents` (micro-detune), `u8 velocity` (≤ 127), `u8 channel` (≤ 15), `i32 staff`, `i32 event`, `i32 head`, `i32 measure` |
| total | rat | lungimea totală, în pătrimi |
| totalSec | f64 | aceeași, în secunde |

Regula v1 (fără nicio alegere între citiri):

1. sistemele se redau unul după altul; portativele unui sistem pornesc împreună; un sistem durează cât cel mai lung
   portativ al lui;
2. pe un portativ, măsurile în ordinea `index`; evenimentele unei măsuri în ordinea `u`, unul după altul (monofonic);
   un acord = toate capetele evenimentului, la același onset; **sincronizarea pe coloane** (`SYST.columns`, în ordinea
   `index`): pe fiecare portativ al coloanei se redau întâi măsurile lui încă nepuse dinaintea măsurii din coloană, apoi
   toate măsurile coloanei pornesc la același moment = cel mai târziu sfârșit al portativelor ei; o măsură din afara
   coloanelor urmează măsura anterioară a portativului ei — astfel o măsură neredată sau un metru necunoscut pe un
   portativ nu desincronizează celelalte portative;
2b. un eveniment cu apartenență ambiguă (`SYST.staffAmbiguous`) se redă în măsura în care îl pune variabila lui (cu
   valoarea 1: pe portativul B, în ordinea `u` printre evenimentele lui B, cu înălțimea citită față de B — poziția
   alternativă a semnalului); cu variabila nehotărâtă, nici măsura lui A, nici cea a lui B nu se redau;
3. durata unui eveniment = `value` (durata reală unică din soluții) sau, fără ea, `duration` × `factor` (citirea
   nominală unică); (2f′ H5) un eveniment `pauză` se redă ca liniște pe durata lui, unul `nimic` nu ocupă timp, iar
   unul `nedecis` oprește redarea măsurii lui; o măsură **nu se redă** dacă are verdictul `necitit`, `gol`, `incomplet`, `căutare-incompletă` sau
   `depășire-aritmetică`, dacă nu are evenimente sau dacă vreun eveniment nu are o durată unică (ex. `ambiguu`) ori
   vreun cap nu are o înălțime redabilă; ea durează atunci T (metrul cunoscut) sau 0 și își notează motivul;
4. Pentru fiecare portativ, PERF consultă semnalele de cheie din AMBG. La Fa pe linia a patra,
   linia din mijloc este Re3 (MIDI 50). La Sol pe linia a doua este Si4 (71). Pentru Do fără linie
   ori semnale concurente, măsurile cu note nu se redau. Fără semnal rămâne convenția de audiție
   `sol-implicită`. Toate cheile sunt provizorii. Schimbările în interiorul portativului, armura și
   alterațiile nu sunt rezolvate. Valorile rămân cents 0, velocity 80 și canalul portativ mod 16.
5. ordinea notelor: onset, portativ, midi, cap, eveniment.

## 8. `AMBG` — onestitatea: verdicte, variabile, alternative

| câmp | tip | sens |
|---|---|---|
| ok | u8 | 0/1: Stratul 4 a rulat |
| error | str | eroarea Stratului 4 (dacă ok = 0) |
| measures | list | pe măsură: `i32 measure`, `str verdict` (`dovedit`, `consistent`, `rezolvat-prin-ecuație`, `rezolvat-prin-tuplet-implicit` — nu se mai emite de la revizuirea D-L3 a, păstrat în enumerare —, `ambiguu`, `parțială`, `contradicție`, `incomplet`, `nedeterminat`, `necitit`, `gol`, `căutare-incompletă`, `depășire-aritmetică`), `u8 flags` (bit 0 hasTotal · bit 1 contradicție-în-cerneală · bit 2 hasSumReadable · bit 3 tuplet-implicit-interzis: un tuplet implicit ar fi „explicat” lipsa / excesul, dar în măsură e cerneală neexplicată · bit 4 tuplet-implicit-interzis (2f′ H6): doar o grupă cu evenimente cu mai multe citiri l-ar fi dat · bit 5 tuplet-implicit-interzis (D-L3 a revizuită): un tuplet implicit ar fi „explicat” lipsa / excesul, dar nicio cifră / paranteză din cerneală nu-l dovedește; cel mult unul dintre biții 3, 4, 5), `rat total`, `list<rat> totals`, `str gapKind` (`""` / `lipsă` / `exces`), `rat gap` (nefolosit dacă gapKind e gol), `str readings`, `str solutions` (numărări exacte, zecimal: pot depăși 2⁶⁴), `str via`, `ids vars`, `ids unread`, `rat sumReadable`, `str overflow`, `str search`, `val detail` (obiect: `solution`, `eliminated`, `options`, `cuplaj` — exact cum le dă Stratul 4), `list<val> signals`, `str blocked` (verdictul pe care `incomplet` îl împiedică; `""` altfel), `str rule` (la `incomplet`: `"a2"` · `"a3"` · `"b"` · `"b2"` · `"b3"` · `"b5"` · `"b6"`; `""` altfel), `list<uelem> unexplained` (elementele neexplicate ale măsurii) |
| variables | list | `i32 id`, `str kind` (`grindă-ambiguă` · `portativ-ambiguu` · `citire-concurentă` · `steag-ambiguu` · `punct-ambiguu`), `ids stems`, `ids events`, `ids measures`, `list<str> readings` (citirea valorii 0 și a valorii 1: „fără grindă” · „grindă pe linie”, respectiv „portativul A” · „portativul B”, respectiv „notă (cap + tijă: citirea dată)” · simbolul alternativ cu durata dată de Stratul 4 — ex. „pauză bloc-așezat: 2 pătrimi”, „alterație: niciun eveniment”, respectiv „fără steag” · „1 steag” / „k steaguri”, respectiv „fără punct” · „1 punct” / „d puncte”), `ids options`, `i32 value` (−1 = nehotărât) |
| layer3Signals | list<val> | semnalele Stratului 3 (G.signals), neschimbate |
| alternatives | list | indexul tipizat al alternativelor Stratului 3: `i32 signal` (indice în layer3Signals), `str kind` (`grindă-ambiguă` · `umplere-ambiguă` · `cap-sau-acord` · `contradicție-umplere` — sursa marcajului contradicție-în-cerneală · `portativ-ambiguu` · `citire-concurentă` — 2f′ H5: citirile „notă (cap + tijă)” și clasa / forma simbolului alternativ, fără durată · `steag-ambiguu` · `punct-ambiguu` — Valul 1: citirile semnalului, „fără …” și ipoteza), `ids stems`, `ids heads`, `list<str> readings`, `list<f64> altPos` (cap-sau-acord: poziția citirii „un cap”; portativ-ambiguu: poziția fiecărui cap față de portativul B) |
| staffSignals | list<val> | semnalele portativelor (G.staffSignals), neschimbate: `niciun-portativ`, `portativ-nedetectabil`, `portative-în-conflict`, `portative-infirmate` (regula: `separare` · `continuare` · `rând-sărit`), `portative-incompatibile` (candidat valid incompatibil geometric: `ordered`, `E` dacă rândurile sunt ordonate, `parDeg`, `consDeg`; la fereastra decalată — un al 6-lea rând paralel acoperă rândul extrem opus — și `decalat` (rândul extrem 0 sau 4) și `by` (o trăsătură a celui de-al 6-lea rând)), `rânduri-atinse`, `portativ-din-imagine` (sprint MUSCIMA: `action` `nou` · `completat` · `unit` · `fără-rânduri`, `cols`, `added`, `dropped`, `note`), `portative-imagine` (`thetaDeg`, `t`, `D`, `staves`) … |
| scoreSignals | list<val> | semnalele Stratului 4 la nivel de partitură (ex. `cap-fără-tijă`) |
| uncovered | list<str> | clasele de simboluri pe care nucleul nu le dă încă: verdictele sunt relative la faptele observate |
| unexplained | list<uelem> | elementele neexplicate din afara oricărei măsuri |

`uelem` — un element de cerneală pe care Straturile 1–3 nu-l explică (2f), cum îl vede Stratul 4: `u8 source`
(0 `trăsătură` · 1 `masă` — neclasificate de Stratul 3, `G.unexplained`; 2 `residual` · 3 `disagree` — Stratul 1, cu
contextul Stratului 2), `i32 id` (în lista sursei; nu e un id al fișierului), `str kind` (disagree: `gaură-deschisă`,
`ciclu-fără-gaură` …; altfel `""`), `str class` (residual: `contur-masă` / `neexplicat`; disagree: `contur-conex` /
`contur-rupt`; trăsătură: `linie-suplimentară` — Stratul 3, cerneală ne-ritmică, rol `explicat` · `pinten` — Stratul 3
(maratonul #2): urma scheletului la vârful LIBER al unei singure tije (arc deschis care, în afara rândurilor, atinge doar
acel vârf; scheletul nu e mai lung decât lățimea peniței măsurată pe el; în imagine, rândul cel mai apropiat nu e îngroșat
lângă vârf — o grindă ori un steag absorbit de linie), cerneală ne-ritmică, rol `explicat` · `candidat-tijă` — sprint
MUSCIMA: un candidat de tijă izolat (transversal, schimbă treapta, fără regiune și fără contact, curat, capetele libere de
altă cerneală decât rândurile, unul în hârtie, nu scară și nu vârf comun) rămas neexplicat, rolul lui rămâne cel calculat
(`neexplicat` / `blochează`), iar regula b6 se aplică; masă: `cap-posibil` — sprint MUSCIMA: o masă de mărimea unui cap
(raza discului înscris ≥ 0,2 S, nu colț de scară, nu vârf comun) rămasă neexplicată, rolul ei rămâne cel calculat, iar
regula b7 se aplică; altfel `""`), `u8 role` (0 `explicat` — clasificat prin incidență, doar listat · 1 `neexplicat` — contează
doar cu o lipsă / un exces / o anacruză · 2 `blochează` — atinge un obiect purtător de ritm al măsurii · 3 `scutit` —
singurele contacte de blocare sunt capete libere de tije numite de `grindă-ambiguă`, sau — Valul 1 — e cerneala unei
ipoteze `steag-ambiguu` / `punct-ambiguu` pe care ecuația n-a hotărât-o), `list contacts` (`i32 stem`,
`u8 at`: 0 `liber` · 1 `corp` · 2 `cap` · 3 `nedecis`), `ids exempt` (tijele cu contactul liber scutit), `ids heads`,
`ids stems`, `ids beams` (obiectele purtătoare de ritm atinse), `i32 var` (Valul 1: variabila `steag-ambiguu` /
`punct-ambiguu` a ipotezei care cuprinde elementul; −1 = niciuna). Un element apare la fiecare măsură pe care o acoperă sau o
blochează, cu rolul lui acolo.

Verdictul `incomplet` (Stratul 4, 2f): (a2) un element pe capătul liber / corpul unei tije a măsurii, ori un residual /
disagree neclasificat pe un cap, o tijă sau o grindă a ei, oprește orice verdict care afirmă (`dovedit` … `parțială`,
`ambiguu`) și orice `contradicție`; (a3, 2f′) la fel o trăsătură / masă neexplicată incidentă obiectelor de ritm a cel
puțin două evenimente (o punte: poate fi un obiect pierdut); (b) o lipsă / un exces (sau o anacruză `parțială`) cu orice
element neexplicat în măsură → `incomplet`, iar tupletul implicit e interzis; (2f′) cu un element `neexplicat` (rolul 1)
în măsură: (b3) o măsură deschisă care afirmă un verdict, (b2) o alegere a ecuației — `rezolvat-prin-ecuație` sau
`ambiguu` → `incomplet`; (b5) orice verdict care afirmă, într-o măsură cu semnalul `ipoteză-neevaluată` (o a doua citire
propusă de Stratul 3 pe care garda ipotezelor n-a judecat-o) → `incomplet`; (b6, sprint MUSCIMA) orice verdict care
afirmă, într-o măsură acoperită de un element `candidat-tijă` (`neexplicat` / `blochează`) → `incomplet`: tija izolată
poate fi a unei note necitite; (b7, sprint MUSCIMA) orice verdict care afirmă, într-o măsură acoperită de un element
`cap-posibil` (`neexplicat` / `blochează`) → `incomplet`: capul neexplicat poate fi al unei note necitite. O măsură cu cerneală neexplicată (blocată sau nu) nu e martor al metrului dedus și nu constrânge
variabilele comune ale altor măsuri (verdictul ei se calculează singur); o măsură `incomplet` nu dă durate reale
(`value`), nici soluții; `solutions` / `readings` rămân cele ale verdictului împiedicat.

(D-L3 a revizuită, 2026-12-11) Tupletul implicit nu mai e o afirmație: fără un fapt de cerneală de tuplet (cifră,
paranteză — `G.tuplets`), lipsa / excesul pe care doar el l-ar fi explicat se expune (`contradicție`), cu bitul 5 și
semnalul de măsură `tuplet-implicit-interzis` (`reason` `fără-dovadă-vizuală`, tijele și evenimentele grupelor care l-ar
fi dat); o citire greșită a grinzilor dă același exces. Verdictul `rezolvat-prin-tuplet-implicit` și `via`
`tuplet-implicit` nu mai apar; un cititor îi acceptă (fișiere mai vechi). (2f′ H6) Când doar o grupă ale cărei evenimente
au mai multe citiri l-ar fi dat: bitul 4 și semnalul cu `reason` `citiri-multiple` (tijele grupei, evenimentele cu mai
multe citiri).

(pauza de măsură) `pauză-de-măsură` — semnal al Stratului 3 (`staff`, `bars` = cele două bare ale măsurii, `shape`
`bloc-agățat` · `bloc-așezat`, `row`, `u`, `x`, `y`, `box`, `contact`, `items` = cerneala blocului, cu clasa
`pauză-de-măsură` în `uelems`; nicio durată): blocul e singura cerneală din zona unei măsuri închise, afară de rânduri și
de bare. Stratul 4 îl face un eveniment `pauză` fără tijă și fără capete (`stem` −1, `symbol` = semnalul), singurul al
măsurii lui, cu durata T a metrului cerut — în orice metru (3/4 → 3 pătrimi, 6/8 → 3, 5/4 → 5); fără metru cerut,
evenimentul n-are durată (măsura e `necitit`). `bloc-agățat`: o singură citire, T. `bloc-așezat` cu T ≠ 2: două citiri
(2 = doimea-pauză, T = pauza de măsură scrisă așezat), ecuația măsurii alege (`rezolvat-prin-ecuație`). Formatul nu
adaugă niciun octet: e același `event` (§MUSC), iar redarea (`PERF`) îl tratează ca pe orice pauză — liniște, durata ei.

(pauza) `pauză` — semnal al Stratului 3 pentru un simbol de pauză citit pe cerneală (`staff`, `u`, `shape` `cârlig` (cu
`hooks` ≥ 1) · `zigzag` · `bloc-așezat` · `bloc-agățat`, `items` = cerneala simbolului, cu clasa `pauză` în `uelems`;
nicio durată). Stratul 4 îl face un eveniment `pauză` fără tijă și fără capete (`stem` −1, `symbol` = semnalul), în
măsura în care cade `u`: `cârlig` ×k → 2^−k pătrimi, `zigzag` → 1; un bloc → două citiri, {2, 4} (partea lui față de
linie e o convenție pe care un autor o poate inversa), ecuația măsurii alege. Formatul nu adaugă niciun octet.

(2f′ H5) `citire-concurentă` — semnal al Stratului 3 (`stems`, `heads` = exact capetele tijelor, `alternative`: `class`
`pauză` · `alterație` · `cheie`; la o pauză și `shape` `bloc-așezat` · `zigzag` · `cârlig` (+ `hooks` ≥ 1), o singură
tijă; nicio durată). Stratul 4 îl face o variabilă comună obiectelor numite: 0 = note (citirea dată), 1 = simbolul
alternativ, cu durata pe care o dă el (pauza: 2, 1, respectiv 2^−hooks pătrimi; alterația / cheia: niciun eveniment,
durata 0). O măsură cu o asemenea variabilă nu e niciodată `dovedit`. Pauza de măsură întreagă (`bloc-agățat`, durata
T) e refuzată până la Pasul 5.

(P-ACC1) `scară-alterație` — semnal-dovadă al Stratului 3, fără citiri: doi candidați de tijă pe exact aceleași regiuni,
legați încă o dată între ei (diez / becar), care NU sunt tije. `strokes` = [A, B] (id-urile trăsăturilor, aceleași ca
`G.unexplained[].id` de fel `trăsătură`), `rung` (trăsătura-treaptă, `null` când treapta e o a doua regiune comună),
`heads` (capetele de ieșire de pe regiunile comune — de regulă niciunul), `stems` = []. Stratul 4 nu face din el nicio
variabilă și niciun eveniment (nu e în `alternatives`); îl poartă doar ca urmă pe măsurile capetelor numite. Cerneala
rămâne în `G.unexplained`, cu rolul ei (2f / 2f′). Formatul binar nu se schimbă (`layer3Signals` = `list<val>`).

(P-SYM1) `vârf-comun` — semnal-dovadă al Stratului 3, fără citiri: o pată pe care ≥ 2 candidați de tijă se termină
plecând de aceeași parte după normala portativului (joncțiunea tijă–steag, o alterație, capătul unei grinzi, o cheie, o
cifră, o literă) NU e cap. `strokes` = candidații care se termină pe pată (id-urile trăsăturilor, aceleași ca
`G.unexplained[].id` de fel `trăsătură`), `side` (−1 / 0 / +1, partea capetelor opuse după n0), `heads` (capetele de
ieșire de pe pată — niciunul), `stems` = []. Ca `scară-alterație`: Stratul 4 nu face din el nicio variabilă și niciun
eveniment; cerneala rămâne în `G.unexplained`, cu rolul ei (2f / 2f′). Formatul binar nu se schimbă; paritatea C++ / JS
și recodarea identică sunt verificate pe pagini V1 care îl poartă.

(sprint MUSCIMA) `inel-traversat` — semnal-dovadă al Stratului 3, fără citiri: un inel din care cerneala a cel puțin doi
candidați de tijă distincți pleacă de ambele părți după normala portativului (celula unui diez / becar, hârtia dintre
coloanele unei chei do, bucla steag–tijă) NU e cap gol. `strokes` = candidații care ating inelul (id-urile trăsăturilor),
`heads` = [] (inelul nu iese cap), `stems` = []. Ca `vârf-comun`: Stratul 4 nu face din el nicio variabilă și niciun
eveniment; cerneala rămâne în `G.unexplained`. Formatul binar nu se schimbă.

(runda F8d) `inel-cu-bară` — semnal-contradicție al Stratului 3: un inel folosit drept cap a cărui latură împarte
cerneala cu o trăsătură citită ca bară de măsură (aceeași cerneală e perete de cap și bară). `heads` (capul de ieșire al
inelului), `stems` (tijele lui), `note`. Stratul 4 nu face din el o variabilă: evenimentul tijei capului
numit rămâne fără citire (`flags` fără readable, `why` conține `inel-cu-bară`), deci măsura lui nu afirmă. (SENS)
`sens-tijă-nedecis` numește acum și tije cu regiuni distincte la ambele capete, fără cap atașat (care capăt e capul nu se
decide): `stems` = [tija], `heads` = capetele de ieșire de pe acele regiuni (adesea niciunul). Formatul binar nu se schimbă (`layer3Signals` = `list<val>`, `why` = `list<str>`).

(sprint MUSCIMA, Blocul 3) `tijă-din-grindă` — un candidat de tijă fără regiune, prins la un capăt de o grindă care leagă
capete de tije de aceeași parte, devine tijă cu capul dat de masa de la ≤ ½ S de celălalt capăt (golul de hârtie):
`stems` = [tija], `heads` = [capul], `note`. `tijă-curată-gol` — un candidat curat (doar rândurile îl ating în interior), cu
o masă de mărimea unui cap (raza discului înscris ≥ 0,2 S) la ≤ ½ S de exact un capăt (vârf liber), devine tijă cu acel cap:
aceleași câmpuri. `sens-din-mărime` — o tijă cu regiuni la ambele capete, dintre care exact unul are o regiune de mărimea
unui cap (inelul propriu — neatins de alt candidat, fără cerneala tijei în margine, iar forma lui umplută cuprinde un disc
de 0,2 S, maratonul #2 — ori masa cu raza înscrisă ≥ 0,2 S): sensul
e decis, capul e acolo; aceleași câmpuri. `cap-fără-talie` — o masă cu
lobi în fante diferite (tăietura ar fi fost `cap-sau-acord`) fără talie între grupurile de lobi (nicio felie a profilului
lățimii nu e mai îngustă decât capătul mai îngust cu mai mult de o grosime de rând): un singur cap în fanta dintre ele;
`heads` = [capul], `stems`, `readings` = ["un cap", "acord"], `alternatives` = [{reading "acord", pos: pozițiile grupurilor
cu o singură fantă}], `note`. Nu intră în indexul `alternatives` al fișierului (doar în layer3Signals).
(sprint MUSCIMA) `cap-prin-gol` — un candidat de tijă curat, cu vârf liber, devine tijă cu capul într-o bucată separată de
cerneală (componentă fără rânduri, pe o singură poziție care își acoperă treapta, mai mică decât tija), aflată în întregime
dincolo de vârf pe axa tijei, la un gol mai scurt decât tija, reciproc cea mai apropiată: `stems` = [tija], `heads` =
[capul], `note`. Capul e plin; când bucata are trăsături (nu o masă), regiunea lui e o „liniuță” (punctele trăsăturilor,
ca un inel, fără hârtie închisă) — în fișier, un cap ca oricare altul. Vârful e liber și când îl ating doar trăsături
moarte rămase pe treapta lor (întinderea pozițiilor < ½: cârligul peniței). `cap-prin-gol-sens` — o tijă ale cărei regiuni
erau toate pete mai mici decât un cap (raza înscrisă < 0,2 S), inele mici (maratonul #2: nici forma umplută a inelului —
fețele lui și scheletul, față de conturul exterior, plus jumătate din lățimea peniței — nu cuprinde un disc de 0,2 S;
bucla din colțul grindă–tijă ori a unui steag) ori colțuri de grindă (din masă, doar prin trăsături
netransversale, se ajunge la altă tijă) își ia capul prin gol dincolo de vârful ei liber: `stems` =
[tija], `heads` = [capul nou], `masses` = masele petelor / colțurilor lăsate (ca în `G.unexplained`), `note`. Formatul binar nu se schimbă.
`cap-lipit` — un candidat de tijă curat fără regiune devine tijă cu capul în cerneala lipită de vârful lui (izolată în
rest, cu celelalte capete în hârtie, în întregime dincolo de vârf și plecând de la el, pe o singură poziție care își acoperă
treapta, mai mică decât tija): `stems` = [tija], `heads` = [capul — o „liniuță”, plin], `note`. `cap-lipit-sens` — la fel,
pentru o tijă ale cărei regiuni erau toate pete mai mici decât un cap, inele mici ori colțuri de grindă (ca la `cap-prin-gol-sens`):
capul lipit de vârful ei liber o înlocuiește, sensul se răstoarnă: `stems`, `heads` = [capul nou], `masses` = masele
lăsate, `note`. `cap-în-cot` — capul tras din ACEEAȘI trăsătură cu tija (maratonul #2): un candidat curat fără regiune a
cărui muchie de capăt (după ultimul nod al trăsăturii) e de-a lungul portativului, pe o singură poziție care își acoperă
treapta și mai mică decât restul, iar restul trăsăturii e tijă (transversal, își schimbă treapta, monoton pe normală);
în cot și în vârf doar trăsătura și rândurile: `stems` = [tija], `heads` = [capul — o „liniuță”, plin], `note`. Tija se
termină în nodul cotului (`x1`…`y2`). `cap-în-afara-portativului`
— o tijă ale cărei regiuni de cap stau toate înaintea începutului ori după capătul liniilor portativului lor nu se păstrează:
`strokes`, `heads` (de regulă niciunul), `note`. Formatul binar nu se schimbă.
`tije-pe-aceeași-parte` — o regiune la care ≥ 2 tije și-ar avea capătul liber de aceeași parte (după normala portativului)
nu e cap: tijele nu se păstrează; `strokes` = trăsăturile lor, `heads` = capul regiunii doar dacă o tijă de partea cealaltă
îl poartă, `side`, `note`. Formatul binar nu se schimbă.

(Valul 1) `steag-ambiguu` / `punct-ambiguu` — ipoteze de ritm ale Stratului 3 pe o singură tijă (`stems` = [s], `heads` =
capetele ei; `flags` = k, respectiv `dots` = d; `items` = elementele `G.unexplained` care sunt cerneala ipotezei). Stratul 3
nu le afirmă niciodată (pragurile relative la spațiul de portativ sunt doar porți de propunere): Stratul 4 le face câte o
variabilă binară — 0 = fără ipoteză, 1 = nivelul tijei + k (ca o grindă), respectiv durata × (2 − 2^−d). Garda 2f′ a
ipotezelor: o ipoteză se evaluează doar într-o măsură **închisă** fără altă cerneală necitită (niciun element
`neexplicat` / `blochează`, punct fix); altfel e **neevaluată** — semnalul de măsură `ipoteză-neevaluată` (`signal`,
`hypothesis`, `stems`, `reason` `măsură-deschisă` · `cerneală-neexplicată` · `fără-măsură`), iar cerneala ei are rolul
fără ipoteză. O măsură cu ipoteze evaluate nu e martor al metrului și se calculează singură; elementele ipotezei sunt
`scutit` cât timp variabila e nehotărâtă și `explicat` când ecuația alege ipoteza (valoarea 1) sau, la ipoteza respinsă
(valoarea 0), au rolul fără ipoteză. Dacă toate ipotezele măsurii sunt respinse și fiecare eveniment are o singură
citire, verdictul `rezolvat-prin-ecuație` revine la cel fără ipoteze (`dovedit` / `consistent`). Tupletul implicit
peste o ipoteză e interzis de H6 (evenimentul are două citiri).

## 8b. `SCOR` — partitura (v1.1)

Ce vede și ce hotărăște omul: partida, sistemele, măsurile cu starea lor, candidații, deciziile. O dată, după `AMBG`, înaintea
paginilor. Un fișier cu `SCOR` are minorul ≥ 1; chunk-urile de bază descriu atunci **toate** paginile deodată: paginile stau una sub
alta în `GEOM` (`originY` = suma înălțimilor dinainte) și au un singur spațiu de id-uri. **Sursa** sunt citirile din `PAGE` și deciziile
omului; `SCOR` și chunk-urile de bază sunt derivate determinist din ele. La deschidere aplicația le reface și spune câte măsuri ies altfel
(0 pentru un fișier scris de aceeași versiune). MusicXML și MIDI sunt exporturi generate din fișier, niciodată sursă.

| câmp | tip | |
|---|---|---|
| title, cur, meter, per | `str`, `u32`, `str`, `u32` | titlul, pagina deschisă, metrul spus de om (`""` = cel citit), portative pe rând spuse de om (0 = citite) |
| parts | list(`fact`) | ce a spus omul despre fiecare partidă; `fact` = `str clef`, `u8 hasKey`, `i8 fifths` |
| staffFacts | list(`i32 page`, `i32 staff`, `fact`) | ce a spus despre un portativ anume (`staff` = poziția lui **în pagină**) |
| rowFacts | list(`i32 page`, `i32 staff`, list(`i32`) parts) | ce partide are un rând cu portative ascunse |
| pages | list(`f64 originY`, list(`i32`) staves) | locul paginii și portativele ei (id-uri `HEAD`); fiecare portativ stă pe exact o pagină |
| systems | list | `i32 page`, list(`i32`) staves (`HEAD`), list(`i32`) parts, `u8 seatSure`, list(`column`) |
| measures | list(`measure`) | în ordinea partiturii |
| decisions | list | `i32 page, staff, index`, `u8 by` (1–3, ca la măsură), `i32 pick`, `u8 short`, list(`note`) |

`column` = `u8 flags` (1 are T · 2 repetiția începe · 4 se termină), `rat T`, `str meter`, `u8 bar` (simplă, dublă, finală),
`u32 volta` (0 = niciuna), `u8` (1 începe · 2 se termină · 4 e închisă), list(`i32`) cells: indicele măsurii pe fiecare partidă, −1 = tace.

`measure` = `i32 page, staff, index, measure` (id `MUSC`, −1 = niciuna), `system, column, part`; `u8 status` (0 dovedită, 1 înălțime nesigură,
2 deschisă, 3 verificată), `u8 by` (0 motorul, 1 aleasă, 2 corectată, 3 un semn spus de om), `u8 flags` (1 are T · 2 hotărâtă · 4 incompletă cu voie · 8 cheia sigură · 16 are armură ·
32 armura sigură), `str verdict, why, clef`, `i8 fifths`, `rat T`, list(`note`) notes, list(`option`) = `u8` (1 are cost · 2 incompletă),
`f64 cost`, list(`note`): candidații, cel mai ieftin întâi.

`note` = `rat on, duration` (în pătrimi, exacte: o optime de triolet e `1/3`), `u8 flags` (1 pauză · 2 necitită), `u8 dir`, `i32 beam`,
`u32 p, q`, `i32 group` (tupletul; 0, 0, −1 = niciunul), list(`head`). `head` = `i32 head` (id `GEOM`, −1 = scris de om), `f64 pos`,
`str sign`, `u8 flags`, `f64 after, x, u`, `u8 tie` (nespus, legată, nelegată de om), `u8` (1 are înălțime · 2 sigură · 4 legată de
dinainte · 8 legată de următoarea), `i8 step, oct, alter`, `i32 midi`.

**Ce verifică cititorul** (cod `referință` sau `valoare`): id-urile există; deschisă ⇔ fără note hotărâte; dovedită / verificată cer cheie și
armură sigure, iar notele umplu exact T (sau cel mult T, dacă e incompletă cu voie); dovedită ⇒ nehotărâtă de om, verificată ⇒ hotărâtă
de om; notele unei măsuri hotărâte de om sunt cele din decizia lui. Dacă metrul s-a schimbat după decizie și notele ei nu mai umplu
măsura, decizia rămâne scrisă, iar măsura e din nou deschisă. Un fișier care declară dovedit ceva ce nu se susține e refuzat.

## 8c. `PAGE` — pagina citită (v1.1)

Câte un chunk pe pagină, în ordine: `u8 state` (0 necitită, 1 citită, 2 fără portative), `u8 turn` (sferturi de rotire), `i32 no` (pagina din
PDF, 0 = imagine), `i32 file` (indicele `FILE`, −1), `str carry` (metrul purtat de pe pagina dinainte), `f64 width, height`,
`str imageType`, `blob image` (imaginea citită), `val reading` (citirea motorului, întreagă). `blob` = `u32` lungimea + octeții.

## 8d. `FILE` — fișierul de pornire (v1.1)

Câte un chunk pe fișier, după pagini: `str name`, `str type`, `blob data` (PDF-ul sau poza, neatinse). O pagină necitită se citește de aici.

## 8e. `SCRB` — profilul scribului (v1.1, opțional)

Cel mult unul, ultimul, scris doar când documentul are un profil. Payload: un singur `val` (§1.1), un obiect:
`v` = 1; `base` — profilul încărcat de om, de la care s-a pornit (ori `null`); `profile` — ce se știe acum despre mâna
aceasta (ori `null`); `learned` — ce a ieșit din recitirea cu profilul: `{ "pagină:portativ:măsură": citirea }`, doar
pentru măsuri care nu erau sigure și pe care omul nu le-a hotărât.
Un profil: `{ v: 1, name, marks: [{ k, m, by }], pen, space, rungs: { on, off } }`. `marks` sunt exemplare de cerneală
(`k` = felul: `H` cap plin, `O` cap gol, `f` `g` `h` steaguri, `q` `e` `s` `t` `w` pauze, `p` punct, `G` `F` `A` chei,
`#` `b` `n` alterații, `-` cerneală care nu e semn; `m` = `lățime:înălțime:biți` în base64, în unități
de S; `by` = 1 când felul l-a hotărât omul), cel mult 48 de un fel; `pen` — grosimea, înclinarea și
împrăștierea tijelor, mărimea și deplasarea capului; `space` — spațierea duratelor; `rungs` — locul capetelor față de
ultima linie suplimentară. Fișierul `.scrib` e același profil ca JSON, cu `"idsr": "profil-scrib"`.
Un cititor care nu cunoaște chunk-ul îl sare: partitura din `SCOR` e completă fără el.

## 9. Citirea (strictă) și compatibilitatea

Un cititor v1.0 verifică, în această ordine, și refuză explicit (cod de eroare stabil, mesaj, deplasament):

1. < 4 octeți → `trunchiat`; magic greșit → `magic`; < 8 octeți → `trunchiat`; major ≠ 1 → `versiune`;
   < 56 octeți → `trunchiat`;
2. headerSize < 56 → `antet`; fileSize > lungime → `trunchiat`; fileSize < lungime → `lungime`;
   headerSize > lungime → `trunchiat`; CRC → `crc`;
3. precision > 2, unit ≠ 0, rezervat ≠ 0, regula mm_per_unit, dimensiuni ne-finite sau negative, flag-uri
   necunoscute → `antet`;
4. chunk-urile: antet de chunk trunchiat, tag ne-ASCII, lungime peste sfârșit, chunk cunoscut dublu / lipsă / în afara
   ordinii (`HEAD`, `GEOM`, `MUSC`, `SYST`, `PERF`, `AMBG`) → `chunk`;
5. în payload: câmp după sfârșitul chunk-ului, listă care nu încape, octeți în plus → `structură`; enumerare →
   `enum` (inclusiv `SYST` alignment / proof / check / edge și `PERF` clef.status ≠ 0); fracție necanonică sau
   nefolosită ≠ 0/1 → `rat`; UTF-8 → `utf8`; `val` → `val`; bpm ≤ 0, midi în afara 0…127, p/q < 1 → `valoare`;
6. flag-urile antetului ≠ conținut → `antet`; apoi referințele, în ordinea chunk-urilor: un id necunoscut sau dublu
   între chunk-uri, un portativ din `SYST` care nu e al sistemului numit, măsura unei coloane care nu e a portativului
   ei, un semnal `SYST` în afara `AMBG.layer3Signals`, o cheie `PERF` lipsă / dublă pe un portativ → `referință`;
   o coloană a cărei `alignment` nu se potrivește cu `proof` (proveniența re-etichetată) sau un `staffAmbiguous` cu
   A = B → `valoare`; (2f′) un eveniment `notă` cu `symbol` ≠ −1, ori unul `pauză` / `nimic` / `nedecis` al cărui
   `symbol` nu e un semnal `citire-concurentă`, `pauză-de-măsură` ori `pauză` → `valoare` (în afara `AMBG.layer3Signals` → `referință`);
   fac excepție evenimentele `nimic`: cu tijă ori capete și `symbol` −1 (cerneala lor nu e o notă), și cele fără tijă și fără
   capete care numesc un semnal `pauză` (cerneala nu e o pauză); altfel un eveniment care numește un semnal `pauză-de-măsură` ori `pauză` fără să fie o `pauză` cu `stem` −1 și fără capete → `valoare`; doi sau trei
   dintre biții 3, 4, 5 ai flag-urilor unei măsuri `AMBG` împreună → `valoare` (la citire; bitul 6 sau 7 → `enum`); (Valul 1) un eveniment cu `hypFlags` > 0 fără
   exact o variabilă `steag-ambiguu` în `vars` (sau invers; la fel `hypDots` / `punct-ambiguu`), ori un `uelem.var` ≠ −1
   care nu e o variabilă `steag-ambiguu` / `punct-ambiguu` → `referință`; `hypFlags` / `hypDots` > 62 → `enum`.

**Compatibilitate.** Un major nou = schimbare incompatibilă (refuz `versiune`). Un minor nou = doar adăugiri: chunk-uri
noi (sărite de cititorii vechi) și câmpuri noi la **sfârșitul** payload-ului unui chunk cunoscut sau al antetului
(`headerSize` crește). Un cititor v1.0 care citește un fișier v1.x (x > 0) ignoră octeții de după câmpurile cunoscute
ale unui chunk, câmpul rezervat și flag-urile necunoscute; pe un fișier v1.0 ele sunt erori.

`SCOR`, `PAGE`, `FILE` și `SCRB` se citesc doar de la minorul 1 în sus; un cititor v1.0 le sare și citește partitura din chunk-urile de bază.
Un fișier fără ele se scrie cu minorul 0, octet cu octet ca înainte.

**Dus-întors.** Decodare → codare dă exact aceiași octeți (fracțiile nefolosite sunt 0/1, listele în ordinea dată,
chunk-urile cunoscute în ordinea fixă); chunk-urile necunoscute nu se re-scriu.

## 10. JSON-ul de diagnostic

`idsr --decode-idsr` (C++) și `IDSR.decode()` (web) dau aceeași formă: `{ ok, file, chunks, head, geom, musc, syst,
perf, ambg }`. Convenții: `rat` → șir `"n"` sau `"n/d"`; `i64` → șir zecimal; id-ul −1 → `null`; codurile mici → cuvintele lor
(`"plin"`, `"sus"`, `"închisă"`, `"curve"` …); `f64` ne-finit → `null`; o fracție nefolosită → `null`. O eroare:
`{ ok: false, code, error, offset }` (C++, codul de ieșire 1) / `IdsrError { code, message, offset }` (web). În
`ambg.measures`, biții 3 / 4 / 5 ai flag-urilor devin `tupletForbidden` și `tupletForbiddenWhy` (`"cerneală-neexplicată"` ·
`"citiri-multiple"` · `"fără-dovadă-vizuală"` · `""`); un eveniment `musc.events` are `kind` (cuvântul) și `symbol` (−1 → `null`), iar după `beamCount` — `flags` și `dots`
(`hypFlags` / `hypDots`); un `uelem` → `{ source, id, kind, class, role, contacts: [{ stem, at }], exempt, heads, stems,
beams, var }` (−1 → `null`), cu cuvintele enumerărilor. `syst` → `{ groups, compound,
columns: [{ id, system, index, alignment, proof: [L, R], between: [L, R], check, common, measures: [{ staff, bars: [L, R],
measure, totals, excluded }] }], staffAmbiguous: [{ signal, system, staves: [A, B], var, heads, stems, events: [{ event,
measures: [A, B] }] }], barOrBracket: [{ signal, system, bar, compound, edge, staves }] }`; `perf.clefs` → `[{ staff,
clef, status: "provizorie" }]`.

(v1.1) `scor`, `pages`, `files`: câmpurile din §8b–8d; un `blob` → `{ size, crc }`; `scribe` (doar când există `SCRB`): `val`-ul din §8e.

## 11. Producerea

`idsr --encode-idsr` primește o cerere ca `--batch` (antet JSON pe o linie + octeții imaginii, `gray-f32le` sau `rgba8`),
cu câmpurile opționale `meter` (`"n/d"`), `source.name` și `scale` (`{ "precision": "calibrated_paper", "mmPerUnit": x }`),
rulează Straturile 1–4 (`INSPECT=0` e suficient) și scrie octeții `.idsr` pe stdout. Codarea e deterministă: aceeași
imagine și aceeași cerere → aceiași octeți (fără timpi, fără dată).

În aplicație, `app/web/document.js` scrie și citește fișierul (peste `idsr-encoder.js` și `idsr-decoder.js`); verificarea: `test/idsr-document.js`.
