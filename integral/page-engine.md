# Integral pe o pagină V1

Comparația pornește de la [măsurarea inițială a6213f3](../docs/lansare-25-decembrie.md). D5 este punctul intermediar din care s-a construit graful folosit aici. Toate valorile din tabel folosesc evaluarea tijelor prin segment. V1 a servit și la dezvoltare.

| Element | Original | D5 | Integral | False inițial → acum |
|---|---:|---:|---:|---:|
| Capete principale din 2542 | 2025 | 2056 | 2406 | 451 → 184 |
| Tije din 2337 | 2038 | 2048 | 2258 | 408 → 178 |
| Grinzi din 703 | 439 | 449 | 653 | 49 → 15 |
| Bare din 309 | 254 | 254 | 299 | 19 → 5 |
| Linii suplimentare din 717 | 309 | 311 | 381 | 243 → 201 |

Separat, motorul regăsește 15 din 28 de capete mici, 198 din 262 de steaguri și 167 din 212 puncte.

Legăturile recuperate cap–tijă cresc de la 1997 la 2392, iar tijă–grindă de la 1210 la 1726. Pentru cap–tijă rămân o atribuire greșită și 210 neverificabile. Pentru tijă–grindă rămân 15 greșite și 36 neverificabile. Potrivirea traseului în locul segmentului dă separat 2263 tije, 2395 relații cap–tijă și 1728 tijă–grindă.

## Utilizare

Din rădăcina proiectului, pregătește cele trei executabile C++17 o singură dată. Repetă după modificarea surselor lor.

```sh
sh port/cpp17/build.sh
mkdir -p data
c++ -std=c++17 -Wall -Wextra -O3 integral/graph.cpp -o data/integral
c++ -std=c++17 -Wall -Wextra -O3 integral/shared.cpp -o data/int-shared
```

Intrarea este un PNG binar în tonuri de gri, cu portativele intacte, în convenția V1 cu cerneală 255 și hârtie 0. Un fișier care conține valori intermediare este respins. Polaritatea trebuie cunoscută. Fotografiile și conversia automată a polarității rămân în afara acestei verificări.

```sh
node integral/page-cli.js pagina.png rezultat.json
```

Fișierul de ieșire trebuie să fie nou. Funcția `fromInk` din [page-ink.js](page-ink.js) calculează graful de intervale și rulează motorul C++ D5 pe aceeași imagine. [Secvența inițială](page-sequence.js) cuprinde 207 etape până la ledger-fragments inclusiv. O observație salvată trebuie să rămână independentă de modificările ulterioare ale unei liste de capete, motiv pentru care relațiile modificate se serializează în memorie. Nu se scriu grafuri intermediare pe disc. Timpii de execuție msDetect, msGroup și ms nu sunt incluși în rezultat.

Funcția `processPage` din [page-engine.js](page-engine.js) copiază graful, prelucrează încă 128 de etape și returnează graful și 14 rezultate de analiză. Rezultatul `score.systemBars` include legăturile propuse între bare și portative, intervalele recalculate și conflictele de durată. `score.local` păstrează delimitarea inițială. Câmpul priorBrain este istoric. Rezultatele ritmice sunt condiționate de interpretările admise. `conditional=true` și `reconstructed=false` semnalează că reconstrucția completă rămâne deschisă. Niciun eveniment nou nu este exportat în .idsr. Pentru reluarea de la un graf deja calculat rămâne disponibilă comanda `node integral/page-cli.js pagina.png ledger-fragments.json rezultat.json`.

## Reproducere pe cele 15 pagini

Testul `node integral/page-ink-test.js` repetă de două ori analiza unei imagini anonime, blochează citirile suplimentare prin fs.readFileSync din directorul de date și compară amprentele SHA-256. Verifică separat păstrarea fiecărui pixel. Pentru comparația cu rezultatele etapelor separate sunt necesare datele locale V1 și fișierele de referință generate până la pen-rest-split-tip.

```sh
sh integral/page-verify.sh
node integral/page-compare.js
node integral/score-evidence-audit.js --pen-rest-split-tip
node integral/score-flag-domain-audit.js --pen-rest-split-tip
```

Prima comandă rulează `node integral/page-engine-audit.js --png` în patru loturi disjuncte. Compară grafurile D5, ledger-fragments, pen-row-pair, pen-row-loop și pen-rest-split-tip și cele 14 rezultate per pagină cu fișierele produse anterior. Opțiunea `--trace` a auditorului verifică și fiecare graf intermediar. A doua comandă reevaluează D5, Integral prin segment și Integral prin traseu, în această ordine. Ultimele două verifică separat păstrarea opțiunilor ritmice pentru evenimente fără steag și cu steag. Egalitatea dintre implementări nu certifică fidelitatea muzicală. Vezi și [ambiguitățile ritmice](ritm-v1.md).

## Verificarea intrării directe

Pe cele 15 pagini V1, toate cele cinci grafuri de control și cele 210 rezultate de analiză coincid cu rularea pe fișiere după eliminarea timpilor de execuție. Pixelii de intrare sunt identici înainte și după analiză. Pe W40, prima încercare de unificare modifica retroactiv o listă de capete dintr-o observație anterioară. Separarea listelor la trecerea dintre etape a eliminat diferența. Verificarea compară și explicațiile și istoricul avertismentelor. Nu s-au modificat fișierele de referință.

În verificarea ritmică, 1931 de observații de control fără steag rămân disponibile. Dintre cele 221 de tije de referință cu steag, 167 au lectura adnotată printre opțiuni și toate cele 167 o păstrează după rezolvare. Prezența între opțiuni nu implică o soluție unică.

### Ramura de verificare a steagurilor

Când există o singură atribuire a unui steag în locul unei note concurente, `score.systemBars.flagTrial` poate conține o a doua analiză condițională. `score.systemBars.model` păstrează ambiguitatea inițială. Un rezultat nul în ramura secundară înseamnă că nu există o ipoteză eligibilă. [Raportul ritmic](ritm-v1.md) descrie separat măsurile recuperate și cazurile încă incomplete.
