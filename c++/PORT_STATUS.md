# Starea migrării C++17

Status general: două componente C++ native există; proiectul complet nu este încă portat.

## Module

| Sursă actuală | Destinație | Status real |
|---|---|---|
| brain.js | src/brain.cpp + src/brain_parts/*.inc | Parțial portat: fracții exacte, DP ritmic, tuplete, o parte din reparații/probe, PitchTracker și tie carry |
| începutul utilitarelor din lines.js | include/bete/image.hpp + src/image.cpp | Portat: grayscale, resampling pe arie, box-downsample, bilinear, nuclee Gaussiene și convoluție X/Y |
| restul lines.js | src/lines.cpp | Neportat: detectorul multi-scală, Steger, acumulatoare, conectare și clasificare |
| inspect.js | src/inspect.cpp | Neportat |
| relations.js | src/relations.cpp | Neportat |
| dialog.js | src/dialog.cpp | Neportat |
| JS inline din index.html | src/wasm/bindings.cpp + bootstrap | Neportat |
| test/*.js | tests/*.cpp | Acoperire nativă începută pentru Brain și primitivele Image; paritatea completă lipsește |

## Implementat

- Brain: aritmetică rațională exactă, solver ritmic forward/backward cu numărare exactă, tuplete, ipoteze de reparare/probe, mapare de note, armuri, alterații și tie carry.
- Image: conversie RGBA/grayscale, integrare pe arie, downsampling, bilinear, nuclee Gaussiene integrate pe pixel și convoluție separabilă.
- CMake construiește bibliotecile bete_brain și bete_image în C++17.
- Teste native pentru cele două componente.

## Găuri rămase

- detectorul de linii complet și toate căile multi-scală/Steger;
- inspectarea componentelor de cerneală;
- graful geometric și muzical relations;
- separarea multi-voce și solveScore complet;
- interacțiunile dialog/browser și bindings WebAssembly;
- comparație automată între toate testele JS și implementarea C++ pe fixture-uri comune.

## Reguli de migrare

1. HTML/CSS rămân; logica de procesare migrează în C++17.
2. C++ va fi expus în browser prin WebAssembly; browserul necesită în continuare o punte minimă de încărcare și transfer al datelor.
3. Niciun modul JS nu este șters înainte ca echivalentul C++ să existe și să treacă testele.
4. Compilarea nu demonstrează paritate; trebuie comparate aceleași imagini, aceleași intrări și aceleași ieșiri.
