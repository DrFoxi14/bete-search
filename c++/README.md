# bete-search — port C++17

Portarea mută logica de procesare și inferență din JavaScript în C++17. HTML și CSS rămân în pagina existentă; integrarea finală în browser va folosi WebAssembly prin Emscripten și o punte minimă de transfer de date.

## Cod C++ existent

### Brain — src/brain.cpp
- aritmetică rațională exactă cu întregi mari (Boost.Multiprecision);
- solver ritmic cu DP forward/backward și numărare exactă a combinațiilor;
- tuplete explicite și implicite;
- ipoteze de reparare pentru fill, beams/flags, puncte, note grație și elemente neclasificate;
- interogări Minimax și callback de verificare;
- separare multi-voce după direcția tijelor;
- detectare de bară ratată, anacruză, bară falsă și procesare pe scor;
- aliniere cu ancorele temporale ale sistemului;
- mapare înălțime–portativ, armuri, alterații locale și tie carry.

### Image — src/image.cpp
- conversie RGBA → grayscale cu transparența compusă pe alb;
- resampling prin integrare pe arie;
- box downsampling cu tratarea blocurilor de margine;
- interpolare biliniară;
- nuclee Gaussiene integrate pe pixel și convoluție separabilă X/Y.

### Lines — src/lines.cpp
- generarea scărilor și acumulatoare fine/coarse;
- răspuns Steger ridge/valley la o scară, cu normală și centru sub-pixel;
- recuperarea cazurilor în care centrul cade între doi pixeli;
- detectarea extremelor izolate;
- scanare edge Canny-style cu corecție sub-pixel;
- estimarea zgomotului de fond;
- model local de hârtie și cerneală, mască binară și transformata de distanță chamfer.

### Inspect — src/inspect.cpp și src/inspect_mass.cpp
- ajustare robustă de elipsă Halír–Flusser, cu distanță Sampson și filtrare MAD;
- mască de cerneală reziduală și acoperire calculată din liniile primite;
- componente conexe cu buget limitat de traversare peste liniile explicate;
- completarea pixelilor acoperiți în interiorul înfășurătoarei convexe;
- separare de componente la „talii”, cu reîmbinare când un gol închis indică un inel;
- arie ponderată, centru, momente, elipsă de contur, gol, fill, hollow, center ratio și solidity.

Fragmentele src/brain_parts/*.inc formează o singură unitate de compilare inclusă de brain.cpp. API-urile sunt în include/bete/.

## Build și teste native

Dependențe: compilator C++17, CMake 3.16+ și headerele Boost pentru Multiprecision.

Din rădăcina repository-ului:

```bash
cmake -S c++ -B c++/build -DCMAKE_BUILD_TYPE=Debug -DBETE_BUILD_TESTS=ON
cmake --build c++/build --parallel 2
ctest --test-dir c++/build --output-on-failure
```

**Atenție:** testele au fost extinse pentru Brain, Image, Lines și Inspect, dar build-ul și testele pentru starea curentă a branch-ului nu au fost încă verificate într-un runner. Nu considera testele trecute până când comenzile de mai sus nu rulează cu succes.

## Ce rămâne de portat

- restul detectorului din lines.js: orchestrarea multiscale, suppression, tracking/linking, bridging, segmentare, clasificare, skeleton/peel, cache și explanations;
- inspect.js: prepare, inspect, inspectRegion, inspectEnd, inspectAlong și toate detaliile contextului/indexării locale;
- relations.js: portative, simboluri, clasificare și graful relațiilor;
- dialog.js și logica de interacțiune a browserului, după separarea logicii de domeniu de UI;
- bindings WASM și comparația automată JS ↔ C++ pe fixtures reale și sintetice.

Fișierele JavaScript originale rămân intacte. Portarea nu este completă și nu există încă paritate integrală.
