# MUSCIMA++ V1 · Capete cu grinzi sau steaguri, alterații și pauze

15 decembrie 2026 · `codex/idsr-v1-evidence` · C5 (`de1c0e4`, motor `8bedc682431552e4`) → D5 (motor `104cbdc2b119a1c5`)

[17 localizări înainte și după](../data/linked-v1.html) · [Inventar individual](../data/linked-v1.json) · [Diferențe](../data/D5.delta) · [Evaluare completă](../data/muscima-pp/eval/D5/v1/report.md)

## Rezultat

Din cele 39 de capete vizate, trei au fost recuperate. Rămân 26 cu grinzi și zece cu steaguri. Toate cele trei câștiguri sunt la un singur autor, pe W-07_N-08. V1 a servit și la dezvoltare. Rezultatul măsoară aceste 15 pagini.

| Cap MuNG | Poziție în spații | Tijă | Relație verificată |
|---|---:|---:|---|
| 106 | −0,5 | 329 | Grinzile 444, 445 și 446 erau deja legate de tijă. Motorul a regăsit capul la extremitatea opusă |
| 118 | −2,5 | 338 | Steagul 385 rămâne ipoteză. Ramura capului atinge primul rând din exterior |
| 120 | −0,5 | 343 | Steagul 386 rămâne ipoteză. Liniuța capului continuă printr-un cot de grad doi |

Pentru ambele steaguri am verificat sensul, tija, nivelul și intersecția cu masca adnotată. Durata finală rămâne neconfirmată. Auditul nu certifică toate proprietățile evenimentelor, de exemplu legătura de prelungire de la 106 sau articulația de la 118.

| Indicator | C5 | D5 |
|---|---:|---:|
| Capete principale găsite din 2.542 | 2.053 | 2.056 |
| Capete principale lipsă | 489 | 486 |
| Localizări false | 425 | 411 |
| Localizări false pe alterații | 89 | 78 |
| Localizări false pe pauze | 72 | 69 |
| Tije distincte regăsite | 2.046 | 2.048 |
| Tije false | 387 | 375 |
| Legături cap–tijă regăsite | 2.018 | 2.021 |
| Legături cap–tijă greșite | 10 | 10 |
| Grinzi regăsite | 449 | 449 |
| Legături tijă–grindă greșite | 21 | 21 |
| Steaguri acoperite de ipoteze | 88 | 90 |
| Ipoteze false de steag | 127 | 127 |
| Puncte acoperite de ipoteze | 114 | 114 |
| Ipoteze false de punct | 27 | 27 |

## Cum am separat semnele

În stratul de relații, motorul urmărește ramura de la capătul unei tije fără cap. Pentru o tijă nouă poate exista o singură ramură care revine spre cap dinspre vârful liber. Dacă tija rămâne în exterior, portativul propus la cot trebuie să corespundă rândului atins de ramură.

Un buzunar închis cu ajutorul altei trăsături, pe partea opusă capului obișnuit, oferă o citire concurentă de alterație. La o posibilă pauză, un braț pleacă din masa de cerneală și se termină liber, deasupra ei, între extremitatea descendentă și corpul semnului în ordinea portativului. Pentru bucla de alterație, capătul opus trebuie să fie liber. Pentru pauze, dacă o linie traversează masa, se cere și un buzunar închis cu ajutorul altei trăsături. O ramură la vârful liber protejează tija. Aceste reguli se abțin de la atribuirea unei note și expun motivul în graf. Nu atribuie automat sunetul, tipul alterației sau durata pauzei.

Au dispărut 14 localizări false pe 12 simboluri distincte. Șapte erau pe bemoli, două pe becari, două pe un diez, una pe o pauză de optime și două pe o pauză de pătrime. Două semne generau fiecare câte două capete false pe aceeași tijă. Rezultatul dovedește eliminarea confuziilor de cap de notă pe V1. La alte manuscrise, o buclă de notă pe partea neobișnuită sau o întoarcere de condei poate cere o interpretare diferită.

## Regresii depistate și respinse

- D2 retrăgea pe W-04 o localizare falsă de pe o grindă împreună cu o tijă reală. D5 păstrează tija și localizarea veche, încă greșită.
- D3 recupera nr. 118, dar pierdea punctul de prelungire 482 de la nr. 114. La verificarea ordinii, cele două tije exterioare de părți opuse ale portativului se blocau reciproc. În D5 cerneala punctului rămâne atașată aceluiași cap ca în C5.
- D4 elimina 20 de localizări false, dar pe W-21 redarea pierdea trei evenimente de pe pauze, muta în timp 24 de evenimente și începea să redea șase note cu ritmul neverificat. La unele lipseau puncte sau grinzi. D5 păstrează cele șase localizări false de pe această pagină. Noua verificare de redare compară separat poziția sursă, portativul, numărul MIDI, începutul și durata fiecărei note. O redare identică poate păstra erori vechi și nu certifică toate notele detectate.
- Auditul verifică toate cele 136 de ipoteze anterioare de punct și 215 de steag, inclusiv cerneala și capetele cărora le aparțin. D2 și D3 eșuează la acest control sau la comparația identificatorilor. D5 trece fără localizări false noi sau pierderi de capete, tije ori legături corecte în comparațiile efectuate.

## Reproducere

Rularea C5 se generează separat cu motorul de referință, folosind aceleași comenzi de rulare și evaluare. Fișierele din data rămân locale. Pentru comparația redării, data/prev39 este o copie a binarului C5 verificată prin amprenta surselor.

```sh
port/cpp17/build.sh
node tools/muscima/run.js v1 --out=data/muscima-pp/out/D5
node tools/muscima/evaluate.js v1 --out=data/muscima-pp/out/D5
node tools/muscima/diag/delta-v1.js C5 D5 >data/D5.delta
node tools/muscima/diag/chords-v1.js C5 D5 --linked >data/linked-v1.json
node tools/muscima/diag/review-v1.js C5 D5 data/linked-v1.json >data/linked-v1.html
node tools/muscima/diag/verify-v1.js C5 D5 --clefs
node tools/muscima/diag/playback-v1.js C5 D5 data/prev39
node test/solo-heads.js
node test/brain-cpp.js
node test/idsr-format.js
node test/bass-clef.js
node test/app-e2e.js
node test/pentest.js
node test/corpus-l4.js --mutate
node test/relations-cpp.js
```

## Controale

- Pe toate cele 15 pagini, cele 453 de evenimente MIDI exportate în C5 se regăsesc identic în D5. Nu se adaugă evenimente. Verificarea compară mulțimile cu multiplicitate, inclusiv începutul și durata în secunde. Cele trei recuperări grafice nu au deblocat măsurile pentru redare.
- Cele 15 fișiere `.idsr` se recodifică identic octet cu octet. Cele 15 afirmații pe șapte pagini cu metru extern sunt neschimbate. Cheile explicite corecte rămân 61/85, cu zero chei explicite greșite.
- `pentest` păstrează amprentele principale, P9 și P10 și 86/86 la `m.onest`.
- Pe 143 din 144 de scene sintetice am găsit aceleași centre, trepte, umpleri și durate de cap, extremități de tije, numere de grinzi și surse ale ipotezelor de punct și steag. În F7.tipar-greu.2 dispare capul fals de pe bemol și tija sa. Noul test verifică toate cele opt capete reale și cele patru evenimente din prima măsură.
- `corpus-l4 --mutate` păstrează 103 afirmații corecte din 103, 95/300 măsuri după criteriul ritmic strict și 924/924 mutații prinse. Codul 2 indică diferențele față de referința originală. Față de C5, singura diferență de amprentă este F7.tipar-greu.2, prima măsură, din incomplet/b cu cinci evenimente în incomplet/b7 cu patru. Referința a rămas intactă.
- `relations-cpp` iese cu cod 1. Aceleași cinci eșecuri ca în C5 privesc grinzile duble și legăturile cu tijele la 0° și 19°, plus capul fals din F2.mână-rapid.2.
- Au trecut 1.067 verificări în `brain-cpp`, 2.345 în `idsr-format`, 262 în `app-e2e`, 18 în `bass-clef` și testul `solo-heads`.
