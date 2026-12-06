# bete-search — port C++17

Portarea mută nucleul de procesare muzicală în C++17. HTML și CSS rămân în pagina existentă; integrarea finală în browser va folosi WebAssembly prin Emscripten.

## Cod C++ existent

### Brain — `src/brain.cpp`
- aritmetică rațională exactă cu întregi mari (`Boost.Multiprecision`);
- solver ritmic cu DP forward/backward și numărare exactă a combinațiilor;
- tuplete explicite și implicite (3:2, 5:4, 6:4, 7:4 și rapoarte compuse);
- ipoteze de reparare pentru fill, beams/flags, puncte și note grație;
- callback pentru verificarea ipotezelor;
- mapare înălțime–portativ, armuri, alterații locale și tie carry.

### Image — `src/image.cpp`
- conversie RGBA → grayscale cu transparența compusă pe alb;
- resampling prin integrare pe arie;
- box downsampling cu tratarea corectă a blocurilor de margine;
- interpolare biliniară;
- nuclee Gaussiene integrate pe pixel: smoothing și derivatele I/II;
- convoluție separabilă X/Y, cu margini replicate.

### Lines — `src/lines.cpp`
- generarea scărilor de detecție și acumulatoare separate fine/coarse;
- răspuns Steger ridge/valley la o scară dată, inclusiv normala proprie și centrul sub-pixel;
- recuperarea cazului în care centrul unei linii cade între doi pixeli;
- detectarea extremelor izolate;
- scanare Canny-style a marginilor și corecție sub-pixel parabolică (Devernay).

Fragmentele `src/brain_parts/*.inc` formează o singură unitate de compilare inclusă de `brain.cpp`. API-urile sunt în `include/bete/`.

## Build și teste native

Dependențe: compilator C++17, CMake 3.16+ și headerele Boost pentru Multiprecision.

Din rădăcina repository-ului:

```bash
cmake -S c++ -B c++/build -DCMAKE_BUILD_TYPE=Debug
cmake --build c++/build -j
ctest --test-dir c++/build --output-on-failure
```

Suite native: Brain, Image și Lines. Build-ul local Debug și toate cele 3 suite trec.

## Ce rămâne de portat

- restul detectorului din `lines.js`: estimarea zgomotului, suppression, tracking/linking, bridging, segmentare, clasificare și pipeline-ul complet;
- `inspect.js`: mase de cerneală, verificări locale și interogări vizuale;
- `relations.js`: portative, simboluri și graful relațiilor;
- restul `brain.js`: separare multi-voce și rezolvarea completă a scorului;
- `dialog.js`, logica browser și bindings WASM.

Portarea nu este completă și nu există încă paritate completă cu testele JavaScript. Fișierele JS originale rămân intacte până la validarea înlocuitorilor C++ pe fixture-uri comune.
