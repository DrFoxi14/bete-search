# Starea migrării C++17

Status general: portare în progres. Nucleul muzical a fost extins; pipeline-ul complet al detectorului și modulele de analiză/relatare nu sunt încă portate.

## Module

| Sursă JavaScript | Destinație C++ | Status |
|---|---|---|
| brain.js | src/brain.cpp + src/brain_parts/*.inc | Port extins: fracții exacte, DP ritmic, tuplete, suport de candidați, reparații, probe Minimax, separare multi-voce, bară ratată, anacruză, îmbinare de măsuri, ancore temporale, PitchTracker și tie carry. Necesită încă testare de paritate completă. |
| primitive din lines.js | include/bete/image.hpp + src/image.cpp | Implementate: RGBA/grayscale, resampling, downsampling, bilinear, nuclee Gaussiene și convoluție X/Y. |
| detectarea din lines.js | include/bete/lines.hpp + src/lines.cpp | Parțial: Steger ridge/valley la o scară, recuperare sub-pixel, accumulator fine/coarse și scanare edge cu corecție sub-pixel. |
| restul lines.js | src/lines.cpp | Neportat: model de zgomot/cernelă, suppression, tracking/linking, bridging, segmentare, clasificare, skeleton/peel, sesiuni/cache și explicații. |
| inspect.js | src/inspect.cpp | Neportat. |
| relations.js | src/relations.cpp | Neportat. |
| dialog.js și logica UI | nucleu C++ + punte browser minimală | Neportat / încă neclasificat complet între logică de domeniu și interacțiune UI. |
| JS inline din index.html | bindings WASM + bootstrap | Neportat. HTML/CSS rămân. |
| test/*.js | tests/*.cpp | Teste native inițiale; încă nu există comparație automată completă JS ↔ C++ pe fixtures comune. |

## Extinderi recente în Brain

- solve_measure include escaladarea pentru voci independente cu tije opuse, tratând unisonul comun în ambele voci.
- solve_score procesează succesiunea de măsuri și verifică anacruza și posibilele bare false.
- system_anchors influențează scorarea pozițiilor de onset în DP.
- Measure transportă datele de înălțime pentru PitchTracker, inclusiv alterații locale și tie carry.
- Cazurile de ambiguitate directă păstrează întrebările Minimax; cerneala reziduală puternică împiedică o concluzie prematură la nivelul 0.
- Au fost adăugate teste pentru multi-voce, scor pe mai multe măsuri, anacruza, bara falsă, ancore și probe.

## Verificare

Comenzile de build sunt:

```bash
cmake -S c++ -B c++/build -DCMAKE_BUILD_TYPE=Debug -DBETE_BUILD_TESTS=ON
cmake --build c++/build --parallel 2
ctest --test-dir c++/build --output-on-failure
```

**Nu există încă o rulare de compilare/testare confirmată pentru commit-urile curente.** În această sesiune, checkout-ul local nu a putut accesa GitHub (rezoluția DNS a eșuat), iar workflow-ul GitHub Actions din branch nu a pornit un job. Prin urmare, testele nou adăugate sunt scrise, dar rezultatul lor nu trebuie considerat trecut până la o execuție reală.

## Reguli de migrare

1. HTML/CSS rămân în forma originală.
2. Logica de procesare și inferență migrează în C++17; browserul va păstra doar bootstrap-ul necesar pentru WebAssembly și transferul de date.
3. Niciun modul JS original nu este șters sau modificat în această etapă.
4. Fiecare port trebuie comparat cu implementarea JS pe aceleași intrări și fixtures; compilarea singură nu demonstrează paritate.
