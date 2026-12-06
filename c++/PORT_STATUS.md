# Starea migrării C++17

**Status: schelet de portare creat; conversia funcțională nu este completă.**

Acest branch conține acum directorul `c++/` și documentația arhitecturii țintă. Nu pretinde că modulele JS au fost deja transpuse.

| Sursă actuală | Destinație C++17 | Status |
|---|---|---|
| `lines.js` | `src/lines.cpp` | Neportat integral |
| `inspect.js` | `src/inspect.cpp` | Neportat integral |
| `relations.js` | `src/relations.cpp` | Neportat integral |
| `brain.js` | `src/brain.cpp` | Neportat integral |
| `dialog.js` | `src/dialog.cpp` | Neportat integral |
| `test/*.js` | `tests/*.cpp` | Neportat |
| JS inline din `index.html` | `src/wasm/bindings.cpp` + bootstrap WASM | Neportat |

## Reguli de acceptare

1. Niciun modul JS de logică nu este șters înainte ca echivalentul C++17 să existe și să fie testat.
2. Fiecare test JS original primește echivalent C++ sau este documentat precis ca test de browser/UI.
3. Ambele implementări rulează pe aceleași fixture-uri, cu toleranțe numerice explicite.
4. HTML/CSS se păstrează; browserul rulează codul C++ prin WebAssembly.
5. Nu se declară paritate până când testele de rotație, scară, zgomot, fotografie, notație densă și solver muzical nu trec.

Directorul a fost creat pe branch-ul `port/cpp17`, separat de branch-ul principal.
