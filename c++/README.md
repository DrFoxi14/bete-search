# bete-search — port C++17

Acesta este portul C++17 al nucleului de procesare muzicală. HTML și CSS rămân în interfața existentă; logica de analiză este mutată treptat în biblioteci C++, cu ținta finală de a fi compilată în WebAssembly prin Emscripten.

## Cod C++ existent

### Brain — src/brain.cpp
- aritmetică rațională exactă cu întregi mari (Boost.Multiprecision);
- solver ritmic cu DP forward/backward și numărare exactă a combinațiilor;
- tuplete explicite și implicite (3:2, 5:4, 6:4, 7:4 și rapoarte compuse);
- ipoteze de reparare pentru fill, beams/flags, puncte și note grație;
- callback de verificare a ipotezelor;
- mapare înălțime–portativ, armuri, alterații locale și tie carry.

### Image — src/image.cpp
- conversie RGBA → grayscale cu transparența compusă pe alb;
- resampling prin integrare pe arie;
- box downsampling cu tratarea corectă a blocurilor de margine;
- interpolare biliniară;
- nuclee Gaussiene integrate pe pixel: smoothing, derivata I și derivata II;
- convoluție separabilă pe axele X și Y, cu margini replicate.

Fragmentele din src/brain_parts/*.inc sunt incluse în brain.cpp ca o singură unitate de compilare. API-urile publice sunt în include/bete/.

## Build și teste native

Dependențe: compilator C++17, CMake 3.16+ și headerele Boost (pentru Multiprecision).

Din rădăcina repository-ului:

```bash
cmake -S c++ -B c++/build -DCMAKE_BUILD_TYPE=Debug
cmake --build c++/build -j
ctest --test-dir c++/build --output-on-failure
```

Testele acoperă fracții exacte, solver 4/4, tuplete implicite, reparare fill-flip cu probe, PitchTracker/tie-uri, grayscale, alpha, resampling, downsampling, bilinear și nuclee/convoluții Gaussiene.

## Ce rămâne de portat

- restul detectorului din lines.js: răspunsuri multi-scală Steger, acumularea crestelor/văilor, conectarea și clasificarea segmentelor;
- inspect.js: mase de cerneală, verificări locale și interogări vizuale;
- relations.js: portative, simboluri și graful relațiilor;
- restul brain.js: separare multi-voce completă și rezolvarea completă a scorului;
- dialog.js și bindings WASM pentru integrarea cu pagina HTML.

Portarea nu este completă. Fișierele JavaScript originale nu se șterg până când înlocuitorii C++ trec testele de paritate pe aceleași fixture-uri.
