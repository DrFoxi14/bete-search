# Integral pe o pagină V1

Comparația pornește de la [măsurarea inițială a6213f3](../docs/lansare-25-decembrie.md). D5 este punctul intermediar din care s-a construit graful folosit aici. Toate valorile din tabel folosesc evaluarea tijelor prin segment. V1 a servit și la dezvoltare.

| Element | Original | D5 | Integral | False inițial → acum |
|---|---:|---:|---:|---:|
| Capete principale din 2542 | 2025 | 2056 | 2398 | 451 → 206 |
| Tije din 2337 | 2038 | 2048 | 2254 | 408 → 192 |
| Grinzi din 703 | 439 | 449 | 653 | 49 → 15 |
| Bare din 309 | 254 | 254 | 284 | 19 → 5 |
| Linii suplimentare din 717 | 309 | 311 | 381 | 243 → 201 |

Separat, motorul regăsește 12 din 28 de capete mici, 183 din 262 de steaguri și 167 din 212 puncte.

Legăturile recuperate cap–tijă cresc de la 1997 la 2384, iar tijă–grindă de la 1210 la 1726. Pentru cap–tijă rămân o atribuire greșită și 231 neverificabile. Pentru tijă–grindă rămân 15 greșite și 36 neverificabile. Potrivirea traseului în locul segmentului dă separat 2259 tije, 2387 relații cap–tijă și 1728 tijă–grindă.

## Utilizare

Din rădăcina proiectului, cu imaginea binară și graful corespunzător de la finalul etapei ledger-fragments, se poate rula o pagină fără adnotări sau fișiere intermediare suplimentare.

```sh
node integral/page-cli.js pagina.png ledger-fragments.json rezultat.json
```

Fișierul de ieșire trebuie să fie nou. Funcția processPage din page-engine.js copiază graful, prelucrează cele 107 etape în memorie și returnează graful și 12 rezultate de analiză. Câmpul priorBrain este istoric. Rezultatele ritmice sunt condiționate de interpretările admise. Niciun eveniment nou nu este exportat în .idsr. Intrarea necesită încă prelucrarea anterioară derivată din D5.

## Reproducere pe cele 15 pagini

Cu rezultatele etapelor separate disponibile până la pen-head-junction, se rulează

```sh
node integral/page-engine-audit.js
node integral/page-compare.js
node integral/score-evidence-audit.js --pen-head-junction
node integral/score-flag-domain-audit.js --pen-head-junction
```

Primul test compară integral graful final și cele 12 rezultate cu fișierele produse anterior. Opțiunea --trace verifică și fiecare graf intermediar. Al doilea reevaluează D5, Integral prin segment și Integral prin traseu, în această ordine. Ultimele două verifică separat păstrarea opțiunilor ritmice pentru evenimente fără steag și cu steag. Egalitatea dintre implementări nu certifică fidelitatea muzicală. Vezi și [ambiguitățile ritmice](ritm-v1.md).
