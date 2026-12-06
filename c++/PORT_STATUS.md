# Starea migrării C++17

Status general: trei componente C++ native există; proiectul complet nu este încă portat.

## Module

| Sursă actuală | Destinație | Status real |
|---|---|---|
| `brain.js` | `src/brain.cpp` + `src/brain_parts/*.inc` | Parțial portat: fracții exacte, DP ritmic, tuplete, o parte din reparații/probe, PitchTracker și tie carry |
| primitive din `lines.js` | `include/bete/image.hpp` + `src/image.cpp` | Portate: grayscale, resampling, downsampling, bilinear, nuclee Gaussiene și convoluție X/Y |
| detectarea din `lines.js` | `include/bete/lines.hpp` + `src/lines.cpp` | Parțial portată: Steger ridge/valley pe o scară, recuperare centru sub-pixel, blob extremum, accumulator fine/coarse, Canny/Devernay edge scan |
| restul `lines.js` | `src/lines.cpp` | Neportat: estimateNoise, modelul cernelii, suppression, tracking/linking, bridge, segmentare și clasificare completă |
| `inspect.js` | `src/inspect.cpp` | Neportat |
| `relations.js` | `src/relations.cpp` | Neportat |
| `dialog.js` | `src/dialog.cpp` | Neportat |
| JS inline din `index.html` | `src/wasm/bindings.cpp` + bootstrap | Neportat |
| `test/*.js` | `tests/*.cpp` | Suite native inițiale pentru Brain, Image și Lines; paritatea completă lipsește |

## Implementat

- Brain: aritmetică rațională exactă, solver ritmic forward/backward cu numărare exactă, tuplete, ipoteze de reparare/probe, mapare de note, armuri, alterații și tie carry.
- Image: RGBA/grayscale, integrare pe arie, downsampling, bilinear, nuclee Gaussiene integrate pe pixel și convoluție separabilă.
- Lines: Steger ridge/valley cu pas sub-pixel, recuperare de centru între pixeli, accumulator pe straturi fine/coarse și extragere sub-pixel a marginilor Canny/Devernay.
- CMake construiește bibliotecile `bete_brain`, `bete_image` și `bete_lines` în C++17.
- Testele native Debug pentru cele trei componente trec local: 3/3.

## Găuri rămase

- restul pipeline-ului de detecție din `lines.js` și paritatea lui pe pagini reale;
- inspectarea componentelor de cerneală;
- graful geometric și muzical `relations`;
- separarea multi-voce și `solveScore` complet;
- interacțiunile dialog/browser și bindings WebAssembly;
- comparație automată între testele JS și implementarea C++ pe fixture-uri comune.

## Reguli de migrare

1. HTML/CSS rămân; logica de procesare migrează în C++17.
2. Browserul va folosi WebAssembly; va rămâne o punte minimă de încărcare și transfer de date.
3. Niciun modul JS nu este șters înainte ca echivalentul C++ să existe și să treacă testele.
4. Compilarea nu demonstrează paritate; trebuie comparate aceleași imagini, aceleași intrări și aceleași ieșiri.
