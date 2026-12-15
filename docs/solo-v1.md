# MUSCIMA++ V1 · Cele 160 de capete fără masă și fără tijă comună

15 decembrie 2026 · `codex/idsr-lansare` · comparație cu O (`9ea356e`). Cele 15 pagini V1 au servit și la dezvoltare.

[Decupaje înainte și după](../data/solo-v1.html) · [Inventar individual](../data/solo-v1.json) · [Diferențe](../data/Y.delta) · [Evaluare](../data/muscima-pp/eval/Y/v1/report.md)

## Ce au în comun

Pe fiecare din cele 160 de măști lipsește suprapunerea cu masele extrase de primul strat. Niciun cap nu are o tijă adnotată comună cu altul. Totuși, în 73 de cazuri chiar măștile capului și tijei au cerneală comună. A căuta exclusiv întreruperi între ele ar rata aproape jumătate din grup.

| Cap după referință | Suprapunere cu tija | Adiacență prin latură sau colț | Măști separate | Fără tijă adnotată | Total |
|---|---:|---:|---:|---:|---:|
| Plin | 56 | 2 | 55 | 1 | 114 |
| De doime | 17 | 4 | 10 | 0 | 31 |
| De întreagă | 0 | 0 | 0 | 15 | 15 |
| Total | 73 | 6 | 65 | 16 | 160 |

Separarea măștilor adnotate nu dovedește o ruptură în imagine. Inventarul folosește adnotările doar la evaluare.

## Reguli în stratul de relații

- `inel-prin-gol` asociază conturul izolat cu o singură tijă disponibilă și invers. Proiecțiile în reperul portativului se intersectează și se poate ajunge de la capăt la contur fără a traversa alt rând.
- `inel-liber` urmărește fețele interioare ale conturului în raport cu singurul rând incident. Pe ambele părți înseamnă pe rând, pe o singură parte indică spațiul corespunzător. Fără o tijă atribuită, motorul expune `cap-fără-tijă` și lasă durata necitită.
- `cap-pe-ramură` urmărește drumul de la tijă printr-un cot până la rând. Un al doilea arc între rânduri poate închide o doime. Un cap deja atribuit dincolo de capăt poate însemna că urmărim un steag. În ambele situații se respinge recuperarea. Aceste controale au eliminat trei detecții false în scenele F3 în cursul dezvoltării.

Criteriile folosesc incidența, ordinea și închiderea contururilor în reperul portativului. Nu cer un anumit condei, o înclinare a paginii sau un prag de lungime. Când desenul nu oferă configurația cerută, regula se abține.

## Rezultate pentru motorul 832661021437aaec

Din 160 s-au recuperat 12. Rămân 112 pline, 28 de doime și 8 de întreagă. Dintre cele 148 rămase, 71 au suprapunere cu tija, 62 au măști separate, 6 au adiacență și 9 nu au tijă adnotată. Următorul grup de investigat cuprinde cele 54 de capete pline rămase care se suprapun cu tija.

| Pagina | Identificatori MuNG | Ce s-a verificat |
|---|---|---|
| W-04_N-09 | 85 | Cap gol, tijă 214 |
| W-47_N-12 | 1, 47 | Capete goale, tije 193 și 187 |
| W-48_N-02 | 121, 123, 124, 125, 126, 131, 133 | Capete goale pe treapta corectă, fără tijă. Duratele rămân necitite |
| W-07_N-08 | 21, 155 | Capete pline, tije 220 și 317. La 21, motorul păstrează și alternativa cu o grindă în loc de zero. Punctul 463 apare ca ipoteză |
| W-05_N-11 | 30 | Cap plin, tijă 253. Caz suplimentar din categoria fără proprietar, în afara celor 160 |

Pe fiecare cap nou s-au verificat portativul, treapta, umplerea și legătura cu tija sau absența ei. Cele șapte întregi din referință contează ca regăsiri grafice. Lipsa tijei nu certifică singură durata unei note întregi. Nici durata lui 21 de pe W-07 nu este confirmată prin acest audit.

| Indicator V1 | O | Y |
|---|---:|---:|
| Capete distincte din 2.542 | 2.038 | 2.051 |
| Capete false | 446 | 446 |
| Tije distincte | 2.038 | 2.044 |
| Tije false | 408 | 408 |
| Legături cap–tijă regăsite | 2.010 | 2.016 |
| Legături cap–tijă greșite | 10 | 10 |
| Grinzi regăsite | 449 | 449 |
| Legături tijă–grindă greșite | 21 | 21 |
| Puncte acoperite de ipoteze | 113 | 114 |
| Ipoteze false de punct | 29 | 29 |

Niciun cap anterior pierdut sau schimbat la poziție, portativ, umplere, tije, durată și alternative. Au rămas 491 de capete lipsă în total. Din categoria inițială de 380 neexplicate au rămas 368.

## Reproducere locală

Cu rularea O păstrată local, din rădăcina copiei de lucru se pot regenera fișierele din data, care nu sunt incluse în Git.

```sh
port/cpp17/build.sh
node tools/muscima/run.js v1 --out=data/muscima-pp/out/Y
node tools/muscima/evaluate.js v1 --out=data/muscima-pp/out/Y
node tools/muscima/diag/delta-v1.js O Y >data/Y.delta
node tools/muscima/diag/chords-v1.js O Y --solo >data/solo-v1.json
node tools/muscima/diag/review-v1.js O Y data/solo-v1.json >data/solo-v1.html
node tools/muscima/diag/verify-v1.js O Y
node test/solo-heads.js
```

## Controale și diferențe față de referință

- `solo-heads` a controlat 144 de scene, inclusiv măsurile fără verdict muzical. Toate cele șase capete adăugate au centrul într-un contur real unic, treapta și umplerea corecte, fără tijă și fără durată atribuită.
- `corpus-l4 --mutate` a ieșit cu cod 2. Șase măsuri F4 anterior goale au devenit necitite. În F4.mână-îngrijit.2, măsura dovedită cu valorile 2 și 2 a trecut de la indicele 2 la 3. Am păstrat referința originală. Sunt 102 din 102 afirmații corecte după criteriul suitei și 824 din 824 de mutații prinse. Cele opt cazuri cu o bară greșită existau deja.
- `pentest`, P9 și P10 și-au păstrat amprentele. Au trecut 1.045 verificări în `brain-cpp`, 2.269 în `idsr-format` și 262 în `app-e2e`.
- Verificarea suplimentară la decodificarea fișierului W-48 a confirmat pentru toate cele șapte capete fără tijă câte un singur eveniment cu `readable=false`, `duration=null` și `value=null`.
- Cele 15 fișiere `.idsr` se recodifică identic octet cu octet. Numărul de capete și legăturile cap–tijă și tijă–grindă au trecut comparația cu motorul. Cele 15 afirmații de pe cele șapte pagini cu metru extern sunt neschimbate.

- `relations-cpp` a ieșit cu cod 1. Toate cele cinci eșecuri sunt identice cu O. Patru țin de grinzile duble și legăturile cu tijele la 0° și 19°, iar unul de un cap fals în F2.mână-rapid.2.

## Ce înseamnă aceeași partitură

Două manuscrise care exprimă aceleași note, voci, durate și semne ar trebui să producă rezultate muzicale echivalente. Geometria scrisului poate rămâne diferită în fișiere. Recodificarea identică a fiecărui fișier verifică stabilitatea formatului. Pentru echivalența dintre autori trebuie comparate evenimentele și relațiile muzicale între manuscrise, cu orice lipsă sau ambiguitate raportată separat. Această rundă a măsurat recuperarea capetelor.
