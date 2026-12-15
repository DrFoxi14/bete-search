# IDSR · capete și grinzi pe MUSCIMA++ V1

15 decembrie 2026 · ramura `codex/idsr-lansare` · motor C++17 `0c201c94a2a6b9ba` → `8e9d14dfeab4f742`

[Comparația vizuală locală](../data/recuperari-v1.html) arată toate cele 14 obiecte recuperate. [Raportul integral al evaluatorului](../data/muscima-pp/eval/K/v1/report.md) și [inventarul schimbărilor](../data/K.delta) rămân în copia de lucru. Datele nu se publică.

## Ce s-a recuperat

Am comparat aceleași 15 pagini V1 după identificatorii MuNG, separat pe fiecare pagină. Lotul a fost folosit în dezvoltare. O potrivire după toleranțele evaluatorului nu certifică identitatea muzicală a întregii pagini.

| Element | Referință | Inițial | Acum | Câștigate | Pierdute |
|---|---:|---:|---:|---:|---:|
| Capete principale | 2.542 | 2.025 | 2.029 | 4 | 0 |
| Grinzi | 703 | 439 | 449 | 10 | 0 |
| Legături cap–tijă | 2.540 | 1.997 | 2.001 | 4 | 0 |
| Legături tijă–grindă | 1.902 | 1.210 | 1.234 | 24 | 0 |
| Puncte de prelungire cu ipoteză pe cerneala corectă | 212 | 112 | 112 | 0 | 0 |
| Steaguri cu ipoteză pe cerneala corectă | 262 | 88 | 88 | 0 | 0 |

Din cele 388 de capete inițial încadrate la cerneală neexplicată s-au recuperat două, W-01 / 77 și W-45 / 133. Celelalte două recuperări, W-01 / 108 și W-45 / 710, erau în categoria „fără proprietar”. Rămân **386 din cohorta originală** și **513 capete principale lipsă în total**. Un obiect intră la „neexplicat” dacă suficientă cerneală din masca sa este marcată astfel de evaluator. Aceasta nu înseamnă că este deja separat ca regiune în motor.

Au dispărut cinci localizări false de capete, fără apariția altora. Totalul a scăzut de la 451 la 446. Grinzile false au rămas la 49. Pe 2.097 tije potrivite, numărul de grinzi a trecut de la 1.471 la 1.488 cazuri exacte, de la 246 la 250 ambigue cu adevărul inclus și de la 380 la 359 greșite.

## Contradicția care rămâne

Legăturile tijă–grindă considerate greșite de evaluator au crescut de la 20 la 21. Pe W-40_N-19, capul 64 numește tija 28, dar nu grinda 100. Capul 65 numește tija 29 și grinda 100. MuNG definește indirect perechile prin aceste liste. Masca grinzii 100 are 72 de pixeli comuni cu masca tijei 28 și 70 cu cea a tijei 29. Motorul le leagă pe ambele. Suprapunerea fizică singură nu tranșează semnificația muzicală. Scorul păstrează discrepanța. Cele 137 de legături neverificabile se contabilizează separat.

## Ce s-a schimbat în motor

1. Când vechiul cap atinge o punte comună cu o altă tijă, motorul verifică ordinea contactelor. Pentru schimbarea sensului cere o componentă exclusivă la capătul opus, cu masă unică sau cu trăsătură cu capăt propriu. Un fragment care se închide prin masa astfel recuperată nu justifică singur o linie suplimentară.
2. O componentă cu traseu prin regiuni neatribuite poate lega direct vârfurile tijelor. Pentru o punte care cuprinde o grindă interioară, motorul păstrează grupurile distincte când există și cerneală separată. Pe W-45, grinda 369 deservește cinci tije, iar 370 numai trei.
3. Semnalele folosesc contractul existent pentru deducțiile din punți. Formatul binar nu s-a schimbat. Pentru nouă grinzi axa este calculată din contacte sau din cerneala laterală, fără grosime măsurată. Câmpul de grosime este 0 și aplicația folosește o linie subțire de afișare. Desenul acestor grinzi nu este încă un facsimil.

## Câtă verificare manuală mai trebuie

**100 din 212 puncte de prelungire nu au nici măcar o ipoteză corectă.** Dintre ipoteze, 29 sunt false. Nici o ipoteză pe cerneala corectă nu garantează atașarea la evenimentul corect. Acest rezultat nu permite ascunderea zonelor neverificate.

Cu metru extern pe cele șapte pagini cu semnătură univocă, cele 15 afirmații au păstrat verdictul, totalul, ordinea evenimentelor, tipurile, valorile, opțiunile și capetele comparate. Testul verifică stabilitatea față de referință. Fără metru extern au rămas 403 măsuri delimitate, una consistentă și una rezolvată prin ecuație. Restul sunt nedeterminate, necitite, goale sau incomplete.

## Reproducere locală

Directorul ignorat `data/muscima-pp/out/HEAD` conține rularea inițială salvată. Nu îl suprascrie în această comparație. Ambele evaluări trebuie făcute cu versiunea actuală a evaluatorului, care salvează identificatorii găsiți. Din rădăcina copiei izolate, cu datele V1 instalate și referința disponibilă, rulează

```sh
port/cpp17/build.sh
node tools/muscima/run.js v1 --out=data/muscima-pp/out/K
node tools/muscima/evaluate.js v1 --out=data/muscima-pp/out/HEAD
node tools/muscima/evaluate.js v1 --out=data/muscima-pp/out/K
node tools/muscima/diag/delta-v1.js HEAD K
node tools/muscima/diag/verify-v1.js HEAD K
node tools/muscima/diag/review-v1.js HEAD K >data/recuperari-v1.html
```

## Verificări și limite pentru lansare

- Cele 15 fișiere `.idsr` au trecut verificarea de recodificare octet cu octet. Am comparat și legăturile cap–tijă și tijă–grindă cu ieșirea motorului.
- Au trecut 1.039 verificări în `brain-cpp`, 2.269 în `idsr-format` și 262 în `app-e2e`. Amprentele `pentest`, P9 și P10 au rămas identice.
- Pe corpusul sintetic, `corpus-l4 --mutate` a detectat toate cele 821 de modificări introduse. Cele 102 afirmații au conținut muzical corect după criteriul testului. În opt cazuri o bară de măsură este greșită. Pentru lansare, o delimitare greșită trebuie contabilizată chiar când duratele ies corect.
- Pentru un utilizator care vrea să evite reverificarea, aș măsura separat câte măsuri declarate complete conțin o eroare nesemnalată și câte măsuri trebuie verificate manual. O măsură cu punct de prelungire omis, atașare greșită sau bară greșită intră la erori dacă aplicația o prezintă drept completă. Rezultatele de mai sus nu certifică încă acest criteriu pe manuscrise.
- `relations-cpp` are cinci eșecuri identice cu cele reproduse prin recompilarea separată a versiunii `2463d13`. La 0° și 19° lipsesc grinzi și legături la șaisprezecimi. În scena F2.mână-rapid.2 apare un cap fals pe o pată. Aceste defecte rămân deschise.
