# IDSR · port C++17

Port 1:1 al motorului IDSR (calea `DEFAULTS`), fără îmbunătățiri: aceleași reguli, același strat, aceeași ieșire.
Doar STL, `clang++ -std=c++17 -O3 -ffp-contract=off`, indentare cu tab.

| Punct de control | Conținut | Stare |
|---|---|---|
| CP1 | `js/` (semantica numerică JS), `io/` (JSON), protocolul `--batch`, `lines.js` → `res.lines` | gata: `res.lines` identic bit cu bit pe 29/29 scene |
| CP2 | `res.graph` (strokeGraph) + `src/inspect/` decuplat (`want`) | gata: `res.graph` identic 29/29; inspect exact, cu abaterea libm (D-C5) doar pe câmpurile continue ale elipselor |
| CP3 | `src/relations/`: nucleul `relations.js` (`strokeIndex`, `staffCore`, `staffGeometry`, `noteCore`, `posOf`, nucleul lui `build()`) + regula minimă de durată (D-C1 a) | gata: matricea `--engine=cpp` = baseline-ul; G 29/29 pe contractul nucleului, cu abaterea libm (D-C5) doar pe coordonatele / unghiurile continue |

## Construcție

    ./build.sh            # verifică întâi std::to_chars(double), apoi → build/idsr (lines + relations + src/inspect/)
    INSPECT=0 ./build.sh  # fără inspect (producție): detect + relations; orice "want" nevid e refuzat explicit

## Protocol

    build/idsr --batch

Pe stdin, pentru fiecare cerere: o linie JSON (antetul), apoi octeții imaginii.

    {"id":"P1a#1","width":W,"height":H,"format":"gray-f32le","opts":{},"want":[…]}

- `gray-f32le`: W·H float32 little-endian (Float32Array, 0 = negru … 1 = alb).
- `rgba8`: W·H·4 octeți (ImageData.data).

Pe stdout: câte o linie NDJSON pe cerere,
`{"id":…,"ok":true,"res":{lines, chains, tokens, graph, stats},"relations":{…},"inspect":[…]}` sau
`{"id":…,"ok":false,"error":"…"}`. Orice cheie în `opts` e refuzată explicit (D-C3).

`relations` = G, graful de relații al NUCLEULUI din `relations.js` (`src/relations/`), calculat numai din `res.lines` și
`res.graph`: fără inspect.js (rulează și cu `INSPECT=0`) și fără carantina LEGACY (D6, D-C1), care nu e portată.
Cheile, în ordinea lor din JS: `frame` (orientarea implicită: fără voturi), `staves`, `systems`, `barlines` (fără
`thick`), `stems` (fără `accidentals`, steaguri, `measure`, `confidence`), `heads` (fără `massId`, `dots`, `measure`,
`confidence`; `duration` = gol ? 2 : 2^−grinzi), `beams`, `beamGroups`, `links {headStem, beamStem}`, `signals`
(semnalele nucleului: `sens-tijă-nedecis`, `umplere-ambiguă`, `grindă-ambiguă`, `contradicție-umplere`,
`poziție-contradictorie` — în JS stau pe măsura primei tije numite; măsurile sunt LEGACY), `staffSignals`, `stats`.
Lipsesc, fiind ale carantinei: măsurile, notele întregi, pauzele, punctele, alterațiile, legato-urile, liniile
suplimentare și legăturile lor.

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

## Paritate

    node test/pentest.js --parity        # ambele motoare, comparație exactă (fără toleranță) + matricea JS
    node test/pentest.js --engine=cpp    # matricea din motorul C++: res.lines, res.graph, inspect și G din C++
    IDSR_BIN=/alt/idsr node test/pentest.js --parity

`--parity` compară patru părți, separat: res (lines, chains, tokens, stats fără timpi), `res.graph`, inspect și G. Pentru
inspect: întrebările judecătorului (lotul 1, cu `"*"`) și, înregistrate, TOATE întrebările puse lui inspect.js pe
rezultatul JS (judecătorul și relations.js; lotul 2), cu răspunsul JS de la momentul întrebării.
res și `res.graph` se compară exact. În inspect, la fel tot ce e structură, întreg, boolean, șir sau null; doar câmpurile
continue din `LIBM_FIELDS` (`test/parity/view.js`: elipsele, momentele și, în coridor, coordonatele luate din centrul
elipsei) acceptă |Δ| ≤ 1e-11 (D-C5). G (CP3): G-ul JS proiectat pe contractul nucleului (`CORE`) se compară cu
`relations` din C++ — cheile identice, în aceeași ordine; nicio cheie C++ în afara contractului; semnalele nucleului ca
multimulțime față de cele de pe măsurile JS. Doar coordonatele și unghiurile continue derivate din θ și axa capului
(`G_LIBM_FIELDS`) acceptă |Δ| ≤ 1e-11; id-urile, `pos`, durata, sensul, latura, umplerea, listele și semnalele — exact.
`--engine=cpp` se compară cu baseline-ul exact, celulă cu celulă.

Adaptorul: `test/parity/engine-cpp.js` (un proces `--batch` pe lot; `inspectOf` = P din răspunsurile C++, doar pentru
întrebările puse; `recording` = jurnalul întrebărilor JS), `test/parity/view.js` (prima diferență, cu drumul ei).
Rezultatul complet: `test/out/parity.json`.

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
