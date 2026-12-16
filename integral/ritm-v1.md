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

## Prima încercare de infirmare, înainte de revizuirea pauzelor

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

## Revizuirea celor două contraexemple

Pe W‑27 și W‑38, o ramificație între rândurile portativului și succesiunea contactelor cu rândurile susțin câte o pauză de pătrime. Pe W‑27, o buclă și o ramură formau anterior un cap fals și o tijă falsă. Graful păstrează înregistrarea veche și alternativa de notă. Pe W‑38 rămâne posibilă și neatribuirea cernelii.

În șase locuri de pe cinci pagini, rândul traversează o masă cu un gol interior, iar tija are un contact separat. Motorul păstrează ambele umpleri. Auditul identifică șase capete pline în referință. Patru lecturi ritmice suplimentare devin disponibile. Când eliminăm din copie cerneala folosită ca dovadă, ipotezele respective dispar.

Pe W‑27, două propuneri de grindă urmează portativul. Toate tijele partenere propuse sunt dincolo de o bară de măsură. Testăm două scenarii, deoarece o grindă poate trece peste bară. În ambele presupunem monofonie locală, inventarul complet și prezența tuturor nivelurilor ritmice rămase în scenariu.

| Scenariu | W‑27, barele 3 → 6 | W‑38, barele 5 → 1 | Intervale unice conforme |
|---|---|---|---|
| Acceptăm și ramurile ambigue peste bară | greșit | corect | 6 din 7 |
| Omitem local acele niveluri fără legătură confirmată | 2 portative, 6 evenimente corecte | 2 portative, 11 evenimente corecte | 7 din 7 |

Al doilea scenariu acoperă 20 de părți în 7 intervale. Auditul verifică ordinea, intrările, duratele, punctele, steagurile și grinzile pentru 115 apariții ale celor 110 evenimente distincte. Celelalte 11 dintre cele 18 intervale testate nu au soluție sub aceste ipoteze. Aceste intervale reprezintă o parte din V1. Înălțimile și identitatea partiturilor complete rămân de demonstrat. Cele două scenarii diverg pe W‑27, deci rezultatul rămâne condiționat.

Pe toate cele 15 pagini, secvențele de portativ cu cel puțin o potrivire cresc de la 27 la 30. Detecțiile false de cap scad de la 234 la 233, cele de tijă de la 209 la 208. Se păstrează 2.342 de legături cap–tijă corecte și o discrepanță pe W‑40. Rămân 17 grinzi false și 15 contacte tijă–grindă greșite. Auditul final păstrează toate cele 1.897 de lecturi de referință disponibile, inclusiv cele 28 pe care sincronizarea condiționată le-ar exclude. Alte 119 lipsesc din domenii.

După etapa precedentă, rulează `sh integral/pen-quarter-fork.sh`. În `data/int-results/score-pen-quarter-fork/`, fișierele `*.across.json` păstrează controlul, iar `*.joint.json` includ ipoteza locală și martorii ei. Auditul compară separat cu adnotările și cu potrivirile etapei precedente. Nicio ipoteză nu este exportată ca reconstrucție definitivă.

### Reverificarea unei singure alegeri

În cele 11 intervale fără soluție, motorul verifică dacă relaxarea ipotezei la un singur eveniment deja observat permite sincronizarea întregului lanț. Câmpul `review` conține două cereri. Pe W‑27, între barele 9 și 6, tija 124 cu capul 118 admite o diferență de o optime. Pe W‑38, între barele 2 și 5, tija 68 are două capete, 69 și 70. Nu există o durată locală de comparație sub ipoteza strictă. Niciuna dintre cele două secvențe propuse nu are o confirmare completă în auditul monofonic, care nu verifică acorduri. Nicio cerere nu modifică partitura. Celelalte nouă intervale cer investigarea altor cauze.

Testul sintetic cu patru pătrimi pe un portativ și trei tije pe altul verifică ambele situații. Un cap cu ambele umpleri disponibile permite pătrime–doime–pătrime. Trei pătrimi fără alternative lasă sistemul fără soluție.

## Traseul până la cap și verificarea acordurilor

După etapa de mai sus, `sh integral/pen-port-path.sh` urmărește tija de la capătul liber până la primul contact cu masa capului legat reciproc. Când două ramuri rămân după eliminarea perechilor deja stabilite într-o joncțiune, motorul verifică dacă pot continua pe același traseu de cerneală. Verificarea cere pixeli consecutivi până la contact și păstrează segmentul original. La mai multe continuări posibile se abține. Testele acoperă rotația, inversarea, întreruperea cernelii și contacte concurente.

Pe W‑27, tija internă 121 era deja legată de capul 115. Segmentul drept părăsea cerneala. Traseul continuu permite asocierea cu tija adnotată 273. Pe 15 pagini, tijele localizate cresc de la 2.237 la 2.238, cele false scad de la 208 la 207, iar legăturile cap–tijă corecte cresc de la 2.342 la 2.343. Rămân o legătură cap–tijă greșită și 15 contacte tijă–grindă greșite. Auditul verifică păstrarea tuturor asocierilor anterioare de capete, tije și grinzi. Secvențele cu o potrivire strictă cresc de la 30 la 31.

Motorul recalculează lanțul temporal pentru fiecare cerere de reverificare a unui singur eveniment. Păstrează lectura inițială și marchează separat orice revizuire a umplerii. Auditul grupează capetele care au aceeași tijă în referință, verifică fiecare durată și cere acoperirea întregului inventar între bare. Pentru o pauză fără muchii, verifică dacă masa atinge un singur simbol dintre pauze și capete și dacă toți lobii aparțin măștii pauzei.

| Pagină și bare | Ipoteză reverificată | Portative conforme | Evenimente |
|---|---|---:|---:|
| W‑27, 9 → 6 | Tija 124 fără steagul propus | 4/4 | 12 |
| W‑38, 2 → 5 | Tija 68 fără steag, capul 70 plin alături de 69 | 5/5 | 24 |

Pe W‑38, intrările portativului intern 2 sunt pauză de doime, pauză de pătrime și acord de pătrime. Cele două capete adnotate 44 și 154 împart tija 310. Revizuirea capului 70 rămâne o ipoteză muzicală în conflict cu citirea vizuală.

Împreună cu cele șapte intervale verificate anterior, există lecturi condiționate conforme pentru 9 din 18 intervale testate, cu 151 de apariții ale 146 de evenimente distincte. Unicitatea se referă la fiecare scenariu local. Compatibilitatea simultană a tuturor scenariilor rămâne de verificat. Nouă intervale nu au încă o lectură prin această procedură. Rezultatele se află în `data/int-results/score-pen-port-path/`, separat de auditul din `audit.json`.
