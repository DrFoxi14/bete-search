# Starea migrării C++17

Portarea este în progres. Originalele JavaScript sunt păstrate nemodificate; toate funcțiile de mai jos sunt completări în branch-ul separat port/cpp17.

## Module

| Sursă JavaScript | Destinație C++ | Status |
|---|---|---|
| brain.js | src/brain.cpp + src/brain_parts/*.inc | Port extins: fracții exacte, DP ritmic, tuplete, suport de candidați, reparații, probe Minimax, separare multi-voce, bară ratată, anacruză, îmbinare de măsuri, ancore temporale, PitchTracker și tie carry. Necesită testare completă de paritate și revizuire. |
| primitive din lines.js | include/bete/image.hpp + src/image.cpp | Portate: RGBA/grayscale, resampling, downsampling, bilinear, nuclee Gaussiene și convoluție X/Y. |
| detector din lines.js | include/bete/lines.hpp + src/lines.cpp | Parțial: scale list, acumulatoare fine/coarse, răspuns Steger ridge/valley la o scară, recuperare sub-pixel, scanare edge, estimare zgomot și model local hârtie–cerneală cu mască și distanță chamfer. |
| restul lines.js | src/lines.cpp | Neportat: orchestrarea multiscale completă, modelul de noise în detecție, suppression, tracking/linking, bridging, segmentare, clasificare, skeleton/peel, sesiuni/cache și explanations. |
| inspect.js | include/bete/inspect.hpp + src/inspect.cpp + src/inspect_mass.cpp | Parțial: potrivire robustă Halír–Flusser, componente de cerneală reziduală, traversare limitată peste benzi explicate, închidere convexă, separare la talii, găuri, elipse de contur, momente și descriptori. API-urile prepare/inspectEnd/inspectRegion/inspectAlong și unele detalii de semantică rămân neportate. |
| relations.js | src/relations.cpp | Neportat. |
| dialog.js și logica UI | nucleu C++ + punte browser minimală | Neportat / încă neclasificat complet între logică de domeniu și interacțiune UI. |
| JS inline din index.html | bindings WASM + bootstrap | Neportat. HTML/CSS rămân. |
| test/*.js | tests/*.cpp | Teste native inițiale pentru modulele portate; lipsește încă un harness automat JS ↔ C++ pe fixtures identice. |

## Extinderi recente în Brain

- solve_measure include escaladarea pentru voci independente cu tije opuse, tratând unisonul comun în ambele voci.
- solve_score procesează succesiunea de măsuri și verifică anacruza și posibilele bare false.
- system_anchors influențează scorarea pozițiilor de onset în DP.
- Measure transportă datele de înălțime pentru PitchTracker, inclusiv alterații locale și tie carry.
- Cazurile de ambiguitate directă păstrează întrebările Minimax; cerneala reziduală puternică împiedică o concluzie prematură la nivelul 0.
- Testele native includ cazuri pentru multi-voce, scor pe mai multe măsuri, anacruza, bara falsă, ancore, probe și pitch.

## Extinderi în Lines și Inspect

- estimate_noise reproduce estimarea zgomotului din Laplacian și diferențele de fundal.
- build_ink_model estimează hârtia locală pe tile-uri, nivelul global de cerneală, masca la prag configurabil și distanța chamfer.
- fit_ellipse folosește potrivire carteziană robustă, cu două treceri MAD și distanță Sampson.
- inspect_masses extrage componente reziduale, completează pixelii acoperiți de linii în interiorul înfășurătoarei convexe și calculează descriptori ai formei.

## Verificare

Comenzile de build sunt:

```bash
cmake -S c++ -B c++/build -DCMAKE_BUILD_TYPE=Debug -DBETE_BUILD_TESTS=ON
cmake --build c++/build --parallel 2
ctest --test-dir c++/build --output-on-failure
```

**Nu există încă o rulare de compilare/testare confirmată pentru commit-urile curente.** În această sesiune, checkout-ul local nu a putut accesa GitHub (rezoluția DNS a eșuat), iar workflow-ul GitHub Actions din branch nu a pornit un job. Testele au fost extinse, dar rezultatul lor nu trebuie considerat trecut până la o execuție reală.

## Reguli de migrare

1. HTML/CSS rămân în forma originală.
2. Logica de procesare și inferență migrează în C++17; browserul va păstra doar bootstrap-ul necesar pentru WebAssembly și transferul de date.
3. Niciun modul JS original nu este șters sau modificat.
4. Fiecare port trebuie comparat cu implementarea JS pe aceleași intrări și fixtures; compilarea singură nu demonstrează paritate.
