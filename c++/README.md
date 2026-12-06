# bete-search — port C++17

Acesta este portul C++17 al nucleului de procesare muzicală. HTML și CSS rămân în interfața existentă; logica de analiză este mutată treptat în biblioteci C++, cu ținta finală de a fi compilată în WebAssembly prin Emscripten.

## Ce există acum

Primul modul funcțional este Brain (src/brain.cpp):

- aritmetică rațională exactă cu întregi mari (boost::multiprecision::cpp_int);
- solver ritmic cu DP forward/backward și numărare exactă a combinațiilor;
- tuplete explicite și implicite (inclusiv 3:2, 5:4, 6:4, 7:4 și rapoarte compuse);
- generare de ipoteze de reparare pentru fill, beams/flags, puncte și note grație;
- callback de verificare a ipotezelor;
- mapare înălțime–portativ, armuri, alterații locale și tie carry.

Implementarea este un port C++ nativ real, nu un wrapper care apelează brain.js. API-ul public este în include/bete/brain.hpp.

## Build și teste native

Dependență: compilator C++17, CMake 3.16+ și headerele Boost (pentru Multiprecision).

Din rădăcina repository-ului:

```bash
cmake -S c++ -B c++/build -DCMAKE_BUILD_TYPE=Debug
cmake --build c++/build -j
ctest --test-dir c++/build --output-on-failure
```

Testele curente verifică aritmetica fracțiilor, măsuri 4/4, tuplete implicite, repararea fill-ului cu probe și PitchTracker/tie-uri.

## Următoarele module

- lines.js → src/lines.cpp: detectorul geometric și procesarea imaginii;
- inspect.js → src/inspect.cpp: modelul cernelii și masele reziduale;
- relations.js → src/relations.cpp: portative, simboluri și graful relațiilor;
- dialog.js + logica UI → model de acțiuni C++ și bindings WASM;
- testele originale → teste echivalente și fixture-uri comune.

## Limita importantă

Portarea nu este completă. Brain este parțial portat; separarea multi-voce, unele verificări la nivel de partitură, integrarea WASM și celelalte patru module sunt încă de făcut. Fișierele JavaScript originale nu se șterg până când înlocuitorii C++ trec testele de paritate.
