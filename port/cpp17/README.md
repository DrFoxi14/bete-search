# IDSR · port C++17

Port 1:1 al motorului IDSR (calea `DEFAULTS`), fără îmbunătățiri: aceleași reguli, același strat, aceeași ieșire.
Doar STL, `clang++ -std=c++17 -O3 -ffp-contract=off`, indentare cu tab.

| Punct de control | Conținut | Stare |
|---|---|---|
| CP1 | `js/` (semantica numerică JS), `io/` (JSON), protocolul `--batch`, `lines.js` → `res.lines` | gata: `res.lines` identic bit cu bit pe 29/29 scene |
| CP2 | `res.graph` (strokeGraph) + `src/inspect/` decuplat (`want`) | — |
| CP3 | nucleul `relations.js` + regula minimă de durată | — |

## Construcție

    ./build.sh          # verifică întâi std::to_chars(double), apoi → build/idsr

## Protocol

    build/idsr --batch

Pe stdin, pentru fiecare cerere: o linie JSON (antetul), apoi octeții imaginii.

    {"id":"P1a#1","width":W,"height":H,"format":"gray-f32le","opts":{}}

- `gray-f32le`: W·H float32 little-endian (Float32Array, 0 = negru … 1 = alb).
- `rgba8`: W·H·4 octeți (ImageData.data).

Pe stdout: câte o linie NDJSON pe cerere, `{"id":…,"ok":true,"res":{lines, chains, tokens, stats}}` sau
`{"id":…,"ok":false,"error":"…"}`. Orice cheie în `opts` e refuzată explicit (D-C3). `want` vine în CP2.

## Paritate

    node test/pentest.js --parity        # ambele motoare, comparație exactă (fără toleranță) + matricea JS
    node test/pentest.js --engine=cpp    # matricea din motorul C++ (de la CP3; până atunci res.graph lipsește, explicit)
    IDSR_BIN=/alt/idsr node test/pentest.js --parity

Adaptorul: `test/parity/engine-cpp.js` (un singur proces `--batch` pentru tot lotul), `test/parity/view.js`
(prima diferență, cu drumul ei). Rezultatul complet: `test/out/parity.json`.

## Funcțiile Math.*

Toate stau pe `<cmath>`, cu o singură excepție: `js::hypot` (decizia D-C4 (a)). Funcția e scrisă de la zero, ca
`Math.hypot` din Node: pătratele normalizate la maxim, apoi √ × maxim. `std::hypot` diferea cu ~1 ulp în 36% din
apeluri și strica paritatea pe `circle.rms`. Dacă altă funcție `Math.*` strică paritatea, se decide separat, pe cazul ei.
