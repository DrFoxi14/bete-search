# Verificare ritmică pe MUSCIMA++ V1

Pe pagina W‑21 N‑05, între barele interne 3 și 0, motorul a produs o singură lectură ritmică în ipoteza că fiecare portativ are o singură voce și toate evenimentele și nivelurile ritmice propuse sunt prezente. A calculat o durată comună de patru pătrimi fără să primească metrul. Auditul separat a verificat toate cele 40 de evenimente după adnotări.

## Cele șase portative

Fiecare celulă arată momentul intrării în unități de 1/16 dintr-o pătrime, urmat de eveniment. O pătrime durează 16 unități, o optime 8 și o șaisprezecime 4. Toate vocile ajung la 64.

| Portativ, de sus în jos | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| 1 | 0 · optime cu punct | 12 · șaisprezecime | 16 · pătrime | 32 · pătrime | 48 · pauză de optime | 56 · optime | |
| 2 | 0 · pătrime | 16 · pătrime | 32 · optime cu punct | 44 · șaisprezecime | 48 · optime cu punct | 60 · șaisprezecime | |
| 3 | 0 · optime cu punct | 12 · șaisprezecime | 16 · optime cu punct | 28 · șaisprezecime | 32 · pătrime | 48 · pauză de optime | 56 · optime |
| 4 | 0 · optime cu punct | 12 · șaisprezecime | 16 · optime cu punct | 28 · șaisprezecime | 32 · pătrime | 48 · pauză de optime | 56 · optime |
| 5 | 0 · optime cu punct | 12 · șaisprezecime | 16 · optime cu punct | 28 · șaisprezecime | 32 · pătrime | 48 · pauză de optime | 56 · optime |
| 6 | 0 · optime cu punct | 12 · șaisprezecime | 16 · optime cu punct | 28 · șaisprezecime | 32 · pătrime | 48 · pauză de optime | 56 · optime |

Verificarea acoperă inventarul, ordinea, legăturile cu tijele, umplerea capetelor, nivelurile de steaguri, numărul grinzilor, punctele, pauzele, duratele și momentele de intrare. Opt soluții temporale ale lanțului mai larg admit simultan aceste lecturi locale. Rămân de demonstrat inclusiv înălțimile, alterațiile, ornamentația, metrul scris și identitatea muzicală completă.

## Încercarea de infirmare

Pe cele 15 pagini V1, modelul a putut testa 18 intervale de sistem din lanțurile temporale disponibile. În șapte a găsit o singură variantă sub ipotezele de mai sus. Cinci variante trec verificarea ritmică pe toate portativele participante. Celelalte două ar fi greșite dacă ar fi publicate automat. Intervalele pot avea bare sau evenimente în comun. Rezultatul nu măsoară procentul din întregul corpus reconstruit.

| Pagină | Bare interne | Portative conforme / participante | Evenimente în varianta propusă |
|---|---|---:|---:|
| W‑21 N‑05 | 3 → 0 | 6/6 | 40 |
| W‑27 N‑03 | 7 → 1 | 3/3 | 9 |
| W‑27 N‑03 | 3 → 6 | 0/2 | 6 |
| W‑27 N‑03 | 4 → 5 | 3/3 | 13 |
| W‑38 N‑18 | 5 → 1 | 0/2 | 10 |
| W‑47 N‑12 | 3 → 0 | 2/2 | 10 |
| W‑47 N‑12 | 3 → 1 | 2/2 | 26 |

Pe W‑27, intervalul 3 → 6 conține o pauză de pătrime lipsă din inventarul citit și o doime falsă. Două ramuri ambigue scurtează notele finale. Pe W‑38, în intervalul 5 → 1, lipsește o pauză de pătrime pe un portativ, iar pe celălalt o doime devine pătrime. Egalitatea sumelor ascunde astfel erori de inventar. Toate rezultatele rămân condiționate.

## Reproducere

După etapa perechilor de steaguri, comanda `sh integral/pen-group-review.sh` rulează calculele și verificările pe V1. În `data/int-results/score-pen-group-review/`, fișierele `*.joint.json` provin din graf și din ecuații. Fișierele `*.sequence-check.json` și `joint-audit.json` sunt produse separat cu adnotările de referință. Motorul nu primește răspunsurile auditului.
