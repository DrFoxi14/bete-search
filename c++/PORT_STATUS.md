# Starea migrării C++17

Status general: portare funcțională începută; proiectul complet nu este încă portat.

## Module

| Sursă actuală | Destinație | Status real |
|---|---|---|
| brain.js | src/brain.cpp | Parțial portat: fracții exacte, DP ritmic, tuplete, o parte din reparații/probe, PitchTracker și tie carry |
| lines.js | src/lines.cpp | Neportat |
| inspect.js | src/inspect.cpp | Neportat |
| relations.js | src/relations.cpp | Neportat |
| dialog.js | src/dialog.cpp | Neportat |
| JS inline din index.html | src/wasm/bindings.cpp + bootstrap | Neportat |
| test/*.js | tests/*.cpp | Portare de teste începută doar pentru Brain |

## Ce este implementat în Brain

- Rational: normalizare, parsare fracții/zecimale și operații exacte cu Boost.Multiprecision;
- solver ritmic DAG/DP: forward/backward, numărare exactă, top-k și suport per candidat;
- muchii de tuplet explicite și implicite;
- ipoteze de reparare pentru umplere cap notă, beams/flags, puncte, grace/spurious și cerneală neclasificată;
- verificarea ipotezelor prin callback;
- mapare diatonică pentru chei și portative, stare locală de alterație, ambiguități de glifă și legături tie.

## Găuri rămase în Brain

- separarea multi-voce completă din implementarea JS;
- comportamentul complet de anacruză și fuziune a măsurilor la nivel de partitură;
- solveScore ca API de scor complet;
- compararea automată a tuturor cazurilor din test/brain.js cu rezultate de referință JS.

## Verificare

- există build nativ CMake cu standard C++17;
- există teste native pentru fracții, solver 4/4, tuplete, fill-flip și PitchTracker/tie-uri;
- testele trebuie rulate în configurație Debug pentru ca assert să rămână active;
- paritatea cu motorul JS nu este declarată până la rularea fixture-urilor comune.

## Reguli de migrare

1. HTML/CSS rămân; logica de procesare migrează în C++17.
2. C++ va fi expus în browser prin WebAssembly; browserul necesită în continuare o punte minimă de încărcare și transfer al datelor.
3. Niciun modul JS nu este șters înainte ca echivalentul C++ să existe și să treacă testele.
4. Nu se declară paritate pe baza compilării; trebuie comparate aceleași imagini, aceleași intrări și aceleași ieșiri.
