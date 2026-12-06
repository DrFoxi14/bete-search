# bete-search — port C++17

Acesta este directorul pentru migrarea nativă a logicii din proiect în C++17.

## Decizia de arhitectură

- **HTML și CSS rămân HTML și CSS.** Nu există un beneficiu în a le rescrie în C++.
- Logica aplicației din `lines.js`, `inspect.js`, `relations.js`, `brain.js` și `dialog.js` se mută în module C++17.
- Interfața din `index.html` va apela nucleul C++ compilat în **WebAssembly** prin Emscripten.
- Codul JavaScript scris manual trebuie eliminat din interfață, pe cât posibil. Rămâne doar bootstrap-ul generat/necesar pentru încărcarea WebAssembly și transferul datelor către browser.
- Testele JavaScript se rescriu în C++ și se compară cu fixture-uri comune, nu se păstrează ca implementare alternativă.

## Structura țintă

```text
c++/
  CMakeLists.txt
  README.md
  PORT_STATUS.md
  include/bete/
    image.hpp
    lines.hpp
    inspect.hpp
    relations.hpp
    brain.hpp
    dialog.hpp
  src/
    image.cpp
    lines.cpp
    inspect.cpp
    relations.cpp
    brain.cpp
    dialog.cpp
    wasm/
      bindings.cpp
  tests/
    test_lines.cpp
    test_inspect.cpp
    test_relations.cpp
    test_brain.cpp
    test_dialog.cpp
    fixtures/
```

## Validare

Portul nu se consideră complet doar pentru că proiectul compilează. Pentru fiecare modul trebuie să existe teste C++ echivalente cu testele JS originale și comparații pe aceleași imagini/fixture-uri, inclusiv rotație, scară, zgomot, fotografii și notație densă.

Vezi [PORT_STATUS.md](PORT_STATUS.md) pentru starea reală a migrării.
