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

## Compatibilitatea temporală a lecturilor

După etapa `pen-port-path`, comanda `sh integral/pen-flag-triangle.sh` produce grafurile și verifică cele 15 pagini. În `data/int-results/score-pen-flag-triangle/coexist/`, fiecare fișier de pagină conține alegerile locale, ipotezele aferente, intervalele în așteptare și exemple de axe temporale compatibile. Fișierul `audit.json` este separat de calcul.

Pe W‑27, între barele 0 și 7, trei propuneri de tije aparțin și unei interpretări de antet comun. Sub această ipoteză, cele trei portative au fiecare câte trei evenimente și ajung la trei pătrimi. Nu am dedus identitatea semnelor din antet. Varianta care le interpretează drept note rămâne în model.

Pentru fiecare lanț de bare, solverul fixează simultan opțiunile din lecturile verificate individual și caută extensii pentru celelalte intervale. Dacă același eveniment are intrarea locală x după bara A și y după bara B, adaugă ecuația B − A = x − y. Verifică și identitatea alegerilor pentru toate variabilele comune. Coordonatele absolute sunt în unități de 1 / (unit × scale) dintr-o pătrime, cu originea aleasă de solver. Fiecare exemplu demonstrează compatibilitatea. Unicitatea globală rămâne deschisă.

| Pagină | Intervale verificate împreună | Evenimente distincte | Vectori de durate compatibili în lanț |
|---|---:|---:|---:|
| W‑21 | 1 | 40 | 8 |
| W‑27 | 5 | 49 | 1 |
| W‑38 | 2 | 35 | 2 |
| W‑47 | 2 | 31 | 1 |

Totalul este de 10 din 18 intervale active, 160 de apariții și 155 de evenimente distincte. Cinci evenimente sunt comune pe W‑47. Auditul verifică ordinea, fiecare durată și apartenența la portativ după adnotări, iar intrările prin cumul și comparație între intervalele suprapuse. Am corectat și evaluarea unei note concurente cu o pauză. Trei opțiuni pe W‑27 primeau anterior credit pentru pauză deși alegeau nota. Toate cele trei secvențe păstrează o variantă corectă de pauză. Niciuna dintre cele nouă lecturi verificate anterior nu se pierde.

### Cele opt intervale rămase

Șase nu au o sumă comună în ipoteza unei voci per portativ. Sunt W‑01 (7 → 8), W‑07 (17 → 14), W‑21 (0 → 2 și 4 → 3), W‑38 (6 → 2) și W‑43 (4 → 1). Pe W‑43 (2 → 27) există o sumă comună, dar ordinea de pe un portativ rămâne nedemonstrată. Pe W‑21 (2 → 1) există sume comune de 68 și 80 de unități, incompatibile cu lectura completă a nivelurilor propuse. Dintre șapte portative, șase permit și 64 de unități. Portativul cu indicele 3 are un presupus acord la tija 35, unde un cap se suprapune unui steag în referință. Cererile de reverificare sunt calculate exclusiv din domeniile duratelor. O sumă lipsă nu introduce note.

### Steaguri cu cerneală comună

Pe W‑21, tija 106 are o ramură liberă și o revenire printr-o joncțiune comună cu portativul. Ciclul permite o ipoteză de două steaguri. Ambele ramuri aparțin aceluiași cap în adnotări. Numărul de steaguri localizate pe V1 crește de la 132 la 133, nivelurile corecte de la 124 la 126, iar cele 84 de ipoteze false rămân. Șaisprezecimea devine disponibilă alături de optime și pătrime. Auditul verifică păstrarea domeniilor anterioare și dispariția ipotezei la eliminarea fiecărei ramuri pe o copie. Testele sintetice acoperă 364 de scene. Detectorul păstrează rândul portativului.

## Revizuirea steagurilor care se întorc prin portativ

După etapa `pen-flag-triangle`, rulează în ordine `sh integral/pen-flag-return-row.sh` și `sh integral/pen-row-arc.sh`. Rezultatele intermediare și finale sunt în `data/int-results/score-pen-flag-return-row/` și `data/int-results/score-pen-row-arc/`. Ambele etape păstrează imaginea și graful de cerneală. Detectorul citește exclusiv graful și imaginea. Adnotările intră în auditurile separate.

Pe W‑21 între barele 2 și 1, tija 35 părea să susțină un acord. Una dintre mase se află la intersecția tijei cu un rând continuu. O ramură revine la capătul tijei prin rândul vecin. Portativul păstrează ambele rânduri. Alegerea fără steag păstrează cele două capete ale acordului. Lectura cu steaguri folosește un singur cap. Masca masei interioare se suprapune steagului de șaisprezecime. Evaluatorul de trasee numără doar steagul exterior, iar auditul masei verifică separat steagul interior.

Pe tija 154, presupusa grindă și presupusa a doua tijă formează ramura exterioară cu capăt liber. O a doua ramură pornește din corpul tijei și se întoarce prin rând. Ipoteza anterioară de două optimi rămâne în graful etapei precedente și în câmpul `prior` al semnalului. Scenariul nou folosește în locul ei o singură tijă. Pauza de optime are propriul traseu între trei rânduri, cu opțiune de neatribuire. Cele două grafuri sunt evaluate separat. Diferențele structurale față de inventarul vechi al motorului cresc de la 296 la 298. Auditurile păstrează toate asocierile corecte anterioare de capete, tije și grinzi pe V1.

| Indicator pe 15 pagini | Inițial | După tija 35 | După tija 154 și pauză |
|---|---:|---:|---:|
| Capete false | 233 | 232 | 231 |
| Tije false | 207 | 207 | 206 |
| Grinzi false | 17 | 17 | 16 |
| Steaguri localizate | 133 | 134 | 136 |
| Niveluri de steag corecte | 126 | 127 | 129 |
| Steaguri false | 84 | 84 | 84 |
| Secvențe de portativ cu cel puțin o potrivire | 31 | 33 | 34 |

Rămân 2.356 de capete principale, 2.238 de tije și 648 de grinzi localizate corect. Există 2.343 de legături cap–tijă conforme și una greșită, 1.716 contacte tijă–grindă conforme și 15 greșite. Auditul final al domeniilor fără steaguri nu exclude nicio lectură de referință dintre cele 1.897 disponibile. Au trecut cele 364 de scene sintetice și verificările pe copii cu trasee întrerupte.

### Ce demonstrează suma de patru timpi

Fișierele `*.partial.json` păstrează soluțiile pentru fiecare interval deschis, cu alegerile anterioare fixate. Fiecare portativ trebuie să aibă o ordine completă într-o singură voce. Pentru fiecare vector de durate, acolo unde toate nivelurile propuse pot fi prezente, le testăm împreună. Păstrăm celelalte posibilități în modelul inițial. Aplicăm separat ipoteza că durata se repetă față de un interval deja citit pe portative comune. Fișierul `partial-audit.json` verifică rezultatele unice, inclusiv erorile.

Pe W‑21, durata de 64 de unități a devenit posibilă după revizuirea tijei 35. Pe portativul cu indicele 4, prima lectură de 64 era greșită în ciuda sumei corecte. După revizuirea tijei 154 și a pauzei, toate cele trei lecturi unice la 64 corespund adnotărilor. O pătrime are 16 unități.

| Indice portativ | Durate în ordine |
|---|---|
| 3 | 12, 4, 12, 4, 16, 16 |
| 4 | 16, 12, 4, 16, 8 (pauză), 8 |
| 5 | 16, 12, 4, 16, 8 (pauză), 8 |

Celelalte patru portative admit respectiv 2, 13, 4 și 2 lecturi în acest scenariu. Fără ipoteza duratei repetate, sumele comune sunt 60, 64, 68 și 80. Prin urmare, cele 18 evenimente condiționate rămân separate de cele 155 de evenimente distincte din cele 10 intervale complete verificate. Opt dintre cele 18 intervale active rămân deschise.

## W‑21, intervalul 2 → 1 pe toate cele șapte portative

După etapa `pen-row-arc`, comenzile de reproducere sunt `sh integral/pen-gap-return.sh`, `sh integral/pen-group-arm.sh` și `sh integral/pen-beam-seat.sh`, în această ordine. Fiecare rulează pe cele 15 pagini V1. Rezultatele finale sunt în `data/int-results/score-pen-beam-seat/coexist/`. Fișierele pe pagini provin din motor, iar `audit.json` din comparația separată cu adnotările.

Pe ultimul portativ, o trăsătură între două rânduri continuă prin întreruperea celui următor. La capăt, o ramură se întoarce spre acea întrerupere. În interior există o componentă izolată. Motorul verifică separat continuitatea celor două componente. Păstrează ipoteza de neatribuire și variantele de durată. Centrul propus al capului este un punct de pe trăsătură, fără estimarea înălțimii.

În grupurile cu mai multe tije, două ramuri secundare apar între tije consecutive după o notă cu punct. Una este separată, cealaltă folosește un segment comun cu portativul. Fiecare ramură poate contribui la durată numai cu grinda principală prezentă. Alte două capete propuse la final de grup ocupau o buclă de grindă sau o masă cu ramură interioară. În fiecare caz există o singură masă disponibilă cu două contacte pe rândul următor, dincolo de capătul tijei, între aceiași vecini. Graful păstrează vechea poziție în `prior`. Ramura din masă adaugă un contact verificat, fără suficientă acoperire pentru a număra încă o grindă complet localizată.

### Steag sau grindă

Pe al doilea portativ există două soluții de reverificare cu aceleași durate, intrări și alegeri la celelalte evenimente. Ambele dau 64 de unități. Pentru tija 124, una are o grindă propusă fără legătură confirmată, cealaltă are un steag cu traseu la capăt pe rândul portativului. Motorul testează separat lectura cu steag și păstrează cealaltă în `control`. Auditul confirmă că steagul aparține capului și că varianta cu grindă eșuează. Dacă se schimbă timpul, alte alegeri, numărul dovezilor sau legătura grinzii, testul acestei ipoteze se abține.

Lectura comună rezultă din ipotezele locale de inventar, o voce pe portativ și niveluri ritmice propuse, cu reverificarea steagului. Nu impune durata măsurii precedente. O pătrime are 16 unități. R indică o pauză.

| Portativ, de sus în jos | Durate în ordine | Total |
|---|---|---:|
| 1 | 12, 4, 12, 4, 16, 16 | 64 |
| 2 | 16, R8, 8, 12, 4, 12, 4 | 64 |
| 3 | 24, 8, 12, 4, 12, 4 | 64 |
| 4 | 12, 4, 12, 4, 16, 16 | 64 |
| 5 | 16, 12, 4, 16, R8, 8 | 64 |
| 6 | 16, 12, 4, 16, R8, 8 | 64 |
| 7 | 16, 12, 4, 16, R8, 8 | 64 |

Cele 43 de evenimente includ cele 18 raportate separat în etapa precedentă. Împreună cu cele 40 din intervalul 3 → 0, cele 83 de evenimente de pe W‑21 admit patru vectori de durate pentru întregul lanț. Pe V1 sunt acum 11 intervale din 18 active cu lecturi ritmice condiționate verificate, 203 apariții și 198 de evenimente distincte. Fiecare dintre cele șapte intervale deschise are cel puțin un portativ fără o secvență monofonică ordonată completă în model. Acest rezultat nu verifică încă înălțimi, chei sau identitatea partiturii.

| Indicator V1 | Înainte | Acum |
|---|---:|---:|
| Capete principale localizate | 2.356 | 2.359 |
| Capete false | 231 | 229 |
| Tije localizate | 2.238 | 2.239 |
| Tije false | 206 | 206 |
| Legături cap–tijă corecte / greșite | 2.343 / 1 | 2.346 / 1 |
| Grinzi localizate / false | 648 / 16 | 650 / 16 |
| Contacte tijă–grindă corecte / greșite | 1.716 / 15 | 1.719 / 15 |
| Steaguri localizate / false | 136 / 84 | 138 / 84 |
| Secvențe de portativ cu cel puțin o potrivire | 34 | 38 |

Au trecut testele pe cele 364 de scene sintetice, verificarea asocierilor anterioare și eliminarea dovezilor pe copii ale imaginilor. Auditul final pentru domeniile fără steaguri păstrează toate cele 1.901 de variante de referință disponibile, inclusiv 29 expuse excluderii condiționate. Alte 117 lipsesc. Inventarul vechi nu conține tija nouă, deci numărul tijelor absente din acel inventar trece de la 142 la 143.

## De la interval la tijă și la cerneala comună

După etapa `pen-beam-seat`, rulează în ordine `sh integral/pen-row-turn.sh` și `sh integral/pen-rest-fork.sh`. Rezultatele sunt în `data/int-results/score-pen-rest-fork`. Imaginile și graful de cerneală rămân intacte. Motorul folosește rândurile inclusiv când un segment aparține și unui steag.

Pe W-21, o buclă între două rânduri avea o lectură de cap gol. Noua ipoteză păstrează în istoric capul, tija și legătura veche. A doua structură are două ramuri, una cu traseu comun cu portativul. La ambele, masa de cerneală separată de tijă este un candidat unic între evenimentele vecine. Două furci cu traversări consecutive au fost verificate separat ca pauze de optime. Ambele păstrează posibilitatea de a lăsa cerneala neatribuită.

| Verificare pe 15 pagini | Înainte | După |
|---|---:|---:|
| Capete principale / false | 2359 / 229 | 2361 / 228 |
| Tije / false | 2239 / 206 | 2240 / 206 |
| Legături cap–tijă distincte corecte / greșite | 2346 / 1 | 2348 / 1 |
| Steaguri / false | 138 / 84 | 141 / 84 |
| Grinzi / false | 650 / 16 | 650 / 16 |
| Contacte tijă–grindă corecte / greșite | 1719 / 15 | 1719 / 15 |

Cele două pauze corespund unor măști distincte. Ștergerea pe copii a fiecărui segment al probelor noi retrage propunerea respectivă. Testele pe scenele sintetice nu au produs propuneri suplimentare. Cele 1901 de variante de referință disponibile în auditul temporal fără steaguri rămân admisibile. Inventarul anterior omite acum 144 de tije candidate, inclusiv cea adăugată aici.

În fișierele `*.note-context.json`, fiecare cerere include o combinație compatibilă a celorlalte portative în `witness`. Pentru fiecare total monofonic local, `mono` păstrează variantele, diferența cu semn și duratele necesare dacă se modifică un singur eveniment. Zero ar însemna retragerea lui. Diferența pozitivă poate însemna și o omisiune. Aceste calcule nu stabilesc metrul, nu validează compatibilitatea unei modificări cu grinzile și nu schimbă durata. Din 124 de cereri, 76 admit cel puțin un deficit. Cererile se pot suprapune.

În graful final, 33 de tije solicită cap și 168 au mai multe capete candidate. Pentru semnele anterioare noi, ordinea singură dă 72 de asocieri compatibile, 75 incompatibile și 13 neconcludente. Subsetul prioritar are 41 compatibile și una neconcludentă. Pentru liniile izolate cu proprietar unic sunt 28 compatibile și 20 neconcludente. Pentru punctele posterioare sunt 145 compatibile și 19 neconcludente.

Pe W-21, între barele interne 0 și 2, totalurile comune sunt 64 și 72 la 16 unități pe pătrime. Dacă repetăm ipotetic 64, portativele cu indicii 0 și 4 corespund fiecare în toate cele șapte evenimente. Indicii 3, 5 și 6 dau secvențe unice greșite în acest scenariu, iar pentru indicele 2 rămân alternative. Întregul interval rămâne deschis. Auditul comun păstrează 11 intervale condiționate cu 198 de evenimente distincte și 7 intervale în așteptare. Acesta este un subset al paginilor.

## Tije desprinse și steaguri care revin pe rând

După etapa `pen-rest-fork` rulează `sh integral/pen-row-span.sh`, apoi `sh integral/pen-row-hook.sh`. Rezultatele sunt în `data/int-results/score-pen-row-hook`. Ambele etape păstrează portativul. Prima propune un cap separat prin succesiunea rândurilor traversate de tijă și de masă, un alt cap la o tijă cu buclă și arc separat și o pauză cu ramuri care ating același rând din părți opuse. A doua urmărește arcul unei posibile continuări la capătul liber al unei tije existente. Fiecare pereche nouă rămâne opțională, iar fiecare propunere de steag păstrează alternativa fără steag.

| Pe cele 15 pagini | Înainte | După |
|---|---:|---:|
| Capete principale / false | 2361 / 228 | 2363 / 228 |
| Tije / false | 2240 / 206 | 2242 / 206 |
| Legături cap–tijă distincte corecte / greșite | 2348 / 1 | 2350 / 1 |
| Steaguri / false | 141 / 84 | 145 / 84 |
| Steaguri cu nivel corect | 134 | 138 |
| Grinzi / false | 650 / 16 | 650 / 16 |
| Secvențe cu cel puțin o potrivire | 40 | 41 |

Câștigurile provin de pe W-21. Pauza nouă are suport în masca unei optimi. Verificarea fiecărei muchii prin eliminare pe copii și scenele sintetice au trecut. Rămân 15 contacte tijă–grindă greșite. Auditul final fără steaguri păstrează cele 1902 variante disponibile, inclusiv 29 expuse excluderii intermediare. Lipsesc 117. Inventarul anterior omite 146 de tije candidate. Cele 126 de cereri matematice includ 78 cu deficit posibil.

Între barele interne 0 și 2, după adăugarea perechilor și a pauzei, singura sumă comună era 72 în proba cu inventar integral. Ambele steaguri desprinse readuc suma de 64 alături de 72. În scenariul de 64, portativele cu indicii 0, 4 și 5 corespund în 7, 7 și 6 evenimente. Indicii 3 și 6 au încă lecturi unice greșite în acest scenariu. Indicele 2 păstrează mai multe lecturi. De investigat capul confundat cu un steag la indicele 6 și interferența cu alterația la indicele 2. Intervalul rămâne deschis. Cele 11 intervale condiționate însumează în continuare 198 de evenimente distincte și rămân 7 intervale în așteptare.

## W-21, șase portative între barele interne 0 și 2

După `pen-row-hook`, rulează `sh integral/pen-row-ownership.sh` și `sh integral/pen-row-pair.sh`. Rezultatele se află în `data/int-results/score-pen-row-pair`. Detectorul primește graful și imaginea intactă. Referințele sunt folosite la audit.

În prima etapă, două joncțiuni întrerup același rând, care continuă pe ambele părți ale capului candidat. La o tijă, vechiul cap făcea parte dintr-o masă prin care trec tija și portativul. Ramura liberă a masei devine candidat pentru al doilea steag. La cealaltă tijă, vechiul cap era în zona unei bucle legate de rând. Auditul indică un becar în acea zonă. Identificarea becarului rămâne deschisă. Ambele propuneri păstrează în istoric capul și asocierea anterioară. Lacuna dintre tijă și cap rămâne explicită.

În a doua etapă, o ramură liberă în aceeași regiune cu două tije și o masă pe rând înaintea celui de-al doilea cap propun o grindă secundară pe a doua tijă și un punct după primul cap. Separat, o ramură liberă la originea unui arc de steag se desparte de traseul exterior. Auditul verifică proprietarii ambelor niveluri. Semnele rămân opționale. O asociere prin ordine și regiune poate avea explicații concurente.

| V1, 15 pagini | Înainte | După |
|---|---:|---:|
| Capete principale / false | 2363 / 228 | 2365 / 226 |
| Legături cap–tijă corecte / greșite | 2350 / 1 | 2352 / 1 |
| Tije / false | 2242 / 206 | 2242 / 206 |
| Grinzi / false | 650 / 16 | 651 / 16 |
| Contacte tijă–grindă corecte / greșite | 1719 / 15 | 1720 / 15 |
| Steaguri / false | 145 / 84 | 147 / 84 |
| Puncte / false | 165 / 17 | 166 / 17 |
| Secvențe cu cel puțin o potrivire | 41 | 44 |
| Intervale condiționate verificate / rămase | 11 / 7 | 12 / 6 |
| Evenimente distincte în intervalele verificate | 198 | 237 |

Toate câștigurile vizuale sunt pe W-21. Au trecut scenele sintetice și retragerea pe copii a dovezilor folosite. Auditul temporal final fără steaguri păstrează 1905 variante disponibile, inclusiv 30 pe care sincronizarea intermediară le-ar fi exclus. Lipsesc 115. Nu se modifică referințele.

În intervalul recuperat se verifică 7, 6, 7, 7, 6 și 6 evenimente în ordinea portativelor participante. Fiecare secvență însumează 64 de unități la 16 unități pe pătrime. Scenariul `review` revizuiește evenimentul 85 la unitatea 32, cu durata 12. Auditul verifică intervalul împreună cu celelalte două secvențe de sistem deja recuperate pe W-21. Cele trei însumează 122 de evenimente. Rezultatul presupune inventarul de semne și contacte disponibil, gruparea actuală a acordurilor, voci complete și absența diviziunilor excepționale. Nu demonstrează metrul, înălțimile sau reconstrucția integrală. Cele 18 intervale sunt un subset al corpusului.

## W-43, buclă între portative și notă cu ramificație terminală

După etapa `pen-row-pair`, rulează `sh integral/pen-row-fork.sh`. Rezultatele se află în `data/int-results/score-pen-row-fork`.

Pe W-43 între barele interne 4 și 1, niciuna dintre variantele monofonice de pe primul portativ nu se sincroniza cu al doilea. Pe al doilea, un traseu între două rânduri continuă prin alte două până la o ramificație liberă. Cele două capete ale ramificației nu aveau portativ atribuit. Incidențele întregului traseu îl leagă de portativ. Auditul confirmă capul 83 și tija 282. Pe primul portativ, o buclă izolată cu o singură ramură și apartenență ambiguă avea o lectură de doime. Referința adnotează acolo litera P. Graful păstrează candidatul fals. Modelul admite și varianta de cerneală neatribuită. Detectorul nu identifică litera.

În proba cu toate nivelurile ritmice propuse, fiecare dintre cele două portative are succesiunea de durate 32, 16, 12, 4 în unități de 1/16 din pătrime. Cele opt evenimente corespund referinței în ordine, durate și momente de intrare relative. Alte combinații de durate rămân posibile când relaxăm ipotezele. Auditul verifică pentru fiecare eveniment omis motivul, alegerea explicită și durata zero. Testele sintetice acoperă inclusiv o buclă care trebuie păstrată pentru sincronizare și un caz în care ambele variante rămân posibile.

Pe cele 15 pagini, capetele corecte cresc de la 2365 la 2366, tijele de la 2242 la 2243, legăturile cap–tijă de la 2352 la 2353 și secvențele cu cel puțin o potrivire de la 44 la 46. Rămân 226 capete false, 206 tije false, o legătură cap–tijă greșită și 15 contacte tijă–grindă greșite. S-au păstrat toate cele 1906 variante de referință disponibile în auditul final fără steaguri, inclusiv 30 expuse excluderii intermediare. Lipsesc 115. Testele de retragere a dovezilor pe copii și scenele sintetice au trecut.

Auditul comun trece de la 12 la 13 intervale condiționate și de la 237 la 245 de evenimente distincte. Cinci intervale rămân deschise. W-01, W-07, W-21 și W-38 au cel puțin un portativ fără variantă monofonică sincronizată. Pe W-43 între barele 2 și 27 există variante monofonice, dar ordinea strictă se blochează la suprapuneri. Aceste rezultate nu stabilesc singure numărul de voci.

## W-21, patru intervale sincronizate

După etapa `pen-row-fork`, rulează `sh integral/pen-row-curl.sh` și `sh integral/pen-curl-levels.sh`. Rezultatele se află în `data/int-results/score-pen-curl-levels`. Detectorul parcurge graful de cerneală fără adnotări.

Prima etapă urmărește tija prin rânduri și întoarcerea arcului pe portativ. O masă liberă din intervalul dintre evenimente poate deveni cap asociat printr-un gol. Dacă un al doilea fragment de pe rând este legat de primul prin același segment și apare după el, rămâne posibil și un punct de prelungire. Toate cele trei perechi noi păstrează alegerea de cerneală neatribuită. A doua etapă separă trasee care revin în masa tijei sau închid o buclă. Două observații anterioare cumulau ramuri diferite într-un singur semnal. Istoricul păstrează semnalele și alternativele inițiale. La o buclă închisă, segmentul de întoarcere conține cerneală din ambele steaguri. Evaluarea prin suprapunere nu stabilește o separare pixel cu pixel.

| V1, 15 pagini | Înainte | Acum |
|---|---:|---:|
| Capete principale / false | 2366 / 226 | 2369 / 226 |
| Tije / false | 2243 / 206 | 2246 / 206 |
| Legături cap–tijă corecte / greșite | 2353 / 1 | 2356 / 1 |
| Steaguri / false | 147 / 84 | 156 / 84 |
| Steaguri cu nivel corect | 140 | 151 |
| Puncte / false | 166 / 17 | 167 / 17 |
| Secvențe cu cel puțin o potrivire | 46 | 48 |
| Intervale condiționate verificate / rămase | 13 / 5 | 14 / 4 |
| Evenimente distincte | 245 | 258 |

Câștigurile provin de pe W-21. Între barele interne 4 și 3 se verifică două secvențe de 6 și 7 evenimente. Scenariul revizuiește tija 36 la începutul intervalului, cu durata 12. Cele patru intervale analizate pe pagină au 40, 43, 39 și 13 evenimente, câte 64 de unități pe interval. Există o singură combinație comună după fixarea lecturilor condiționate. Acest rezultat nu certifică toate măsurile paginii, înălțimile sau metrul. Pe V1, toate cele 250 de apariții verificate anterior își păstrează identitatea evenimentului, capetele, poziția temporală, durata, punctele, grinzile și steagurile. Rămân deschise intervale pe W-01, W-07, W-38 și W-43.

Solverul intersectează totalurile disponibile după restrângerea variantelor fiecărui portativ, înainte de enumerarea combinațiilor. Pe etapa intermediară au coincis toate cele 4261 de rezultate cu versiunea anterioară, inclusiv variantele permise și primul martor. Auditul exhaustiv final verifică 4849 de vectori de durate. Auditul separat pentru evenimente fără steaguri păstrează 1906 alternative disponibile, inclusiv 30 expuse excluderii intermediare. Lipsesc 115. Au trecut testele sintetice și cele de retragere a dovezilor pe copii ale imaginilor.

## W-38, pauză condiționată și puncte duplicate

După etapa `pen-curl-levels`, rulează `sh integral/pen-row-rest-domain.sh`. Rezultatele se află în `data/int-results/score-pen-row-rest-domain`. Comparația separată este în `coexist/ink-comparison.json`. Comanda strictă `node integral/score-coexist-audit.js --pen-row-rest-domain` eșuează la W-38, intervalul 2, secvența 11. Referințele originale sunt intacte.

Stratul de relații găsește trei mase cu două ieșiri pe același rând și cerneală în spațiul imediat următor. Auditul identifică un cap pe W-04 și două pauze pe W-38. Fără un interval comun activ nu există cerere de reexaminare. Astfel au rămas neatribuite capul și o pauză de întreagă. A doua pauză se află pe portativul cu indicele 2 între barele 6 și 2. Celelalte două portative pot susține simultan 64 de unități. Aici există o secvență de 32, dar lipsește una de 64. Verificarea păstrează acordul pe toate variabilele comune. Motorul deschide trei alternative pentru masa de cerneală, cu durate de 32, 64 și zero. Nu atribuie durata definitiv.

În scenariul comun, se revizuiește tija 181 la momentul 32 cu durata 16. Cele trei portative au 4, 2 și 5 evenimente. Primul conține trei acorduri și pauza de doime. Ultimul conține o optime cu punct pentru care adnotările 401 și 500 au aceeași mască, poziție, dimensiuni și legături cu nota 174. Numărarea ambelor adnotări dă 14 unități pentru notă și 66 pentru portativ. O singură urmă dă 12 și respectiv 64. Această diferență aparține verificării. Motorul nu citește adnotările. Au mai fost găsite două perechi identice în afara intervalelor verificate, W-38 400/498 și W-48 524/557.

| Verificare condiționată pe V1 | Intervale conforme | Evenimente distincte în intervalele conforme |
|---|---:|---:|
| Adnotări brute | 14 | 258 |
| O singură legătură pentru punctele cu mască și relații identice | 15 | 269 |

Toate cele 263 de apariții din intervalele anterioare păstrează identitatea evenimentului, capetele, poziția temporală, durata, punctele, grinzile și steagurile. Alte trei intervale rămân fără lectură comună pe W-01, W-07 și W-43. Auditul exhaustiv a verificat 4857 de vectori de durate. Auditul separat fără steaguri a păstrat toate cele 1906 alternative disponibile, inclusiv 30 expuse excluderii intermediare. Au trecut testele pentru variante incompatibile între portative, retragerea dovezii de cerneală, scenele sintetice și verificarea că punctele diferite rămân separate.

### Continuitatea barelor între portative

Reproducere cu `sh integral/pen-bar-link.sh`. Verificarea pe 15 pagini confirmă șapte legături suplimentare între bare existente și portative, șase pe W-01 și una pe W-07. Fiecare are un separator comun în referință și pierde suportul la ștergerea oricărei muchii necesare. Localizările și legăturile cap–tijă și tijă–grindă rămân identice.

Pe W-01, intervalul 7–8 se desparte la bara 10. Între 10 și 8 ambele portative admit 96 de unități. Verificarea separată confirmă șase evenimente pe portativul 3. Portativul 2 rămâne ambiguu. Sunt acum cinci intervale în așteptare. Cele 14 lecturi conforme cu datele brute și a cincisprezecea cu masca duplicată coalescentă se păstrează. Verificarea fără steaguri păstrează toate cele 1906 alternative disponibile.

### De la grindă la cap prin tijă

Reproducere cu `sh integral/pen-shaft-end.sh` după etapa de continuitate a barelor. Un contact cu o grindă deja legată de mai multe tije orientează parcurgerea. Muchiile tijei trec prin intersecții cu rânduri succesive. La extremitatea opusă, o ramură neatribuită poate completa un acord sau înlocui ipoteza unui cap desprins. Relațiile se păstrează în ambele sensuri și în registrul legăturilor. Poziția raportată este o probă din ramura terminală. Centrul exact, treapta, umplerea și durata noului cap rămân de stabilit.

| V1, 15 pagini | Înainte | După |
|---|---:|---:|
| Capete principale din 2542 | 2369 | 2371 |
| Localizări false de capete | 226 | 225 |
| Legături distincte cap–tijă confirmate | 2356 | 2358 |
| Legături contrazise de adnotări | 1 | 1 |
| Legături cu extremități neverificabile | 249 | 248 |
| Tije din 2337 | 2246 | 2246 |
| Grinzi din 703 | 651 | 651 |

Pe W-01, capul 90 se adaugă la acordul tijei 244, iar capul 83 înlocuiește o localizare falsă la tija 240. Auditul verifică toate corespondențele anterioare, măștile noilor capete și invalidarea la întreruperea fiecărei muchii. Cele 24 de scene sintetice acoperă înclinarea, rotația, ramura deja revendicată și pierderea continuității. Verificarea ritmică fără steaguri păstrează cele 1906 alternative disponibile, inclusiv 31 protejate de excluderea condiționată. Numărul intervalelor conforme rămâne 14 cu adnotările brute și 15 după verificarea măștii duplicate. Nu a rezultat o măsură completă nouă.

Pe W-40, măștile capului 308 și tijei 176 au 141 de pixeli comuni. Capul indică grinda 249 și liniile suplimentare 382 și 383. Celelalte două capete, 309 și 310, indică aceeași grindă și tija 176. Capul 308 nu indică explicit nicio tijă. Discrepanța rămâne în scor. Suprapunerea singură nu dovedește intenția autorului.

Ordinea de citire este folosită pentru reexaminare. Din propunerile noi de alterații, 72 corespund, 75 sunt incompatibile și 13 nu pot fi verificate. Restrângerea la prioritatea unică prin poziția pe portativ și contextul de după antet dă 41 de potriviri și un caz neverificabil. Pentru liniile izolate cu țintă unică sunt 28 de potriviri și 20 neverificabile. Aceste rezultate nu autorizează completarea automată. Din cele 119 cereri de reexaminare între portative, 76 includ un posibil deficit. Cererile pot aparține unor ipoteze alternative pentru același interval.

### Circuit între două tije, o grindă și un rând comun

Reproducere cu `sh integral/pen-row-circuit.sh`. Trei tije au contact cu o porțiune distinctă din același rând. Două continuă prin joncțiunile unei grinzi deja recunoscute. Traseul închis oferă o grindă suplimentară opțională, iar graful portativului rămâne intact. Modelul de incidență are o variabilă comună celor trei tije. Cele 24 de scene sintetice verifică rotații, înclinări, inversarea perechii și pierderea continuității. În V1 întreruperea fiecărei muchii necesare retrage propunerea corespunzătoare.

Pe W-01, referința confirmă grinzile 323 și 325 și toate cele șase contacte cu tijele 235–237 și 240–242. Pe 15 pagini, grinzile găsite cresc de la 651 la 653 din 703, cu 16 localizări false. Contactele confirmate cresc de la 1720 la 1726, cu 15 erori și 37 neverificabile. Numărul de tije pentru care lipsește nivelul corect din domeniu scade de la 121 la 117. Verificarea fără steaguri păstrează cele 1910 alternative disponibile, inclusiv 31 protejate de excluderea condiționată.

În scenariul monofonic cu inventarul propus, între barele 7 și 10 sunt acum 15 evenimente conforme cu adnotările brute, pe două portative. În total sunt 15 intervale conforme cu datele brute și 273 evenimente distincte. Cu masca duplicată tratată separat sunt 16 intervale și 284 evenimente distincte. Patru intervale rămân în așteptare. Interpretările sunt condiționate de inventar și de ipotezele de voce.

### Semn separat și inventarul grinzilor

Reproducere cu `sh integral/pen-interstaff-mark.sh`, după etapa circuitelor. Când un cap gol este în contradicție cu o grindă deja sprijinită de cel puțin două tije de pe alt portativ, verificăm dacă presupusa tijă aparține unei componente separate cu mai multe cicluri. În această ramură semnul rămâne neatribuit. Graful original și interpretarea retrasă sunt păstrate. Un acord între portative sau un semn scris cu întreruperi ar putea rămâne ambiguu. Cele 24 de teste sintetice verifică și cazurile în care există contactul cu grinda sau tijele sunt pe același portativ.

Pe W-01, în această ramură, semnul din spațiul dintre portative pierde o localizare falsă de cap și una de tijă. Referința indică literele e și d din text. Pe V1 rămân 224 localizări false de capete și 205 de tije, cu toate corespondențele anterioare păstrate. Numărul de grupuri din lista de incidență se actualizează și când o grindă de pe rând unește tije anterior separate. Toate cele 1910 alternative verificabile fără steaguri rămân disponibile.

Între barele 10 și 8, pentru 96 de unități rămân cinci variante pe portativul 2 și una pe portativul 3. Scenariul opțional `--single-tracks` cere ca fiecare grindă din inventarul comun să contribuie o singură dată, fără niveluri suplimentare fără contact. O singură variantă satisface condiția. Auditul verifică numărul de contacte al fiecărei tije direct în graf și ordinea, durata și proprietățile tuturor celor 15 evenimente în adnotările brute. Lecturile celor două intervale consecutive 7–10 și 10–8 coexistă, cu 30 de evenimente. Alternativa unei grinzi duble contopite rămâne în modelul inițial.

| Verificare condiționată pe toate cele 15 pagini | Intervale conforme | Evenimente distincte |
|---|---:|---:|
| Adnotări brute | 16 | 288 |
| Măști duplicate cu aceleași legături reunite | 17 | 299 |

În sistemele analizate, trei intervale nu au încă o ordine monofonică completă, W-01 între 8 și 11, W-07 între 17 și 14 și W-43 între 2 și 27. Aceste intervale sunt doar o parte din pagini. Niciun rezultat condiționat nu este exportat ca partitură definitivă.

### Continuitatea metrului și semne izolate cu ramuri

Reproducere cu `sh integral/pen-radial-mark.sh`, după etapa semnelor dintre portative. Într-o componentă izolată, două ramuri ale aceleiași mase au fost citite ca tijă, iar alte ramuri și trasee interne ca linii suplimentare. Nu există contact cu alt cap sau cu o grindă. Interpretarea alternativă păstrează semnul fără identitate muzicală și arhivează citirea inițială. Pe W-01, referința conține în acea zonă un semn specific instrumentului, ID 530. Motorul nu îi atribuie automat o funcție de pedală.

Pe toate cele 15 pagini, localizările false scad de la 224 la 223 pentru capete, de la 205 la 204 pentru tije și de la 207 la 202 pentru liniile suplimentare. Corespondențele anterioare se păstrează, inclusiv 378 de linii suplimentare. Auditul verifică retragerea propunerii la întreruperea fiecărei muchii. Cele 24 de scene sintetice includ rotații, înclinări, ramuri prelungite spre alte joncțiuni și linii revendicate de un al doilea cap.

**Ipoteză infirmată.** Între barele 8 și 11, acceptarea tuturor nivelurilor propuse produce 88 de unități pe ambele portative. Auditul brut respinge lectura. Egalitatea totalurilor între portative nu este suficientă. Sub ipoteza măsurilor complete, monofonice și cu metru constant, domeniile ordonate pentru 7–10, 10–8 și 8–11 sunt {96}, {96} și {88,96}. Intersecția este {96}. Duratele tijelor 79 și 77 trec de la 4 la 8 unități, iar cea a tijei 117 de la 8 la 16 unități. Citirea de 88 și martorul ei comun rămân în fișierul de diagnostic. O anacruză sau o schimbare de metru ar necesita o analiză separată.

Cu opțiunea `--uniform`, cele trei măsuri consecutive au 47 de evenimente conforme cu adnotările brute, inclusiv 17 noi. În V1 sunt acum 17 intervale conforme cu datele brute și 305 evenimente distincte. După reunirea măștilor duplicate sunt 18 intervale și 316 evenimente distincte. Două intervale din sistemele analizate sunt în așteptare, W-07 și W-43. Verificarea fără steaguri a păstrat toate cele 1910 alternative verificabile. Acoperirea este parțială, iar lectura de 96 este condiționată. Testele resping alegerea unui total în caz de egalitate între variante, portative schimbate, măsuri incomplete și succesiuni de bare incompatibile.

### Acorduri cu ramuri care împart cerneală cu rânduri succesive

Reproducere cu `sh integral/pen-row-stack.sh` după etapa semnelor izolate. De la capătul liber al tijei, traseul traversează portativul în ordinea rândurilor. În porțiunea cu ramuri succesive, fiecare rând se continuă printr-o bifurcație cu ieșiri libere. Când nu există încă o tijă atribuită se cere și o ramură terminală cu ieșiri libere. Orice steag retras are toate fragmentele incluse în dovada de cerneală. Lectura anterioară rămâne în semnal. Poziția muzicală, umplerea noilor capete și durata rămân deschise.

Pe W-43, adnotările confirmă acordurile complete pe tijele 336 (43–46), 339 (53–55) și 340 (56–58). Opt capete și tija 339 sunt noi. Auditul verifică măștile, proprietatea reciprocă și inventarul exact al fiecărui acord, precum și dispariția propunerii la întreruperea fiecărei muchii. Cele 24 de teste sintetice acoperă înclinări, rotații, ordinea rândurilor și existența unei tije anterioare.

Pe V1 sunt acum 2379/2542 capete, 2247/2337 tije și 2366 legături cap–tijă confirmate. Localizările false rămân 223 și 204, cu o discrepanță cap–tijă. Steagurile false scad de la 84 la 82, cu 156 regăsite. Verificarea ritmică fără steaguri păstrează 1911 alternative disponibile din 1911.

Numărul lecturilor conforme cu adnotările brute rămâne 17, cu 305 evenimente distincte. Raportul include acum și sistemele fără durată comună. Cu reunirea măștilor duplicate sunt 18 intervale conforme condiționat, unul în așteptare și cinci nesincronizate din cele 24 analizate. W-43 între barele 2 și 27 a trecut din așteptare la nesincronizat. Pe portativul inferior lipsește cel puțin o pauză din inventar, iar pe cel superior mai multe evenimente se suprapun. Nu se poate declara măsura rezolvată din recuperarea acordurilor.

### Pauză pe traseul comun cu rândul

Reproducere cu `sh integral/pen-row-bridge-rest.sh` după etapa acordurilor. Două joncțiuni împart o porțiune de rând cu o urmă care se termină liber de ambele părți. Stratul de relații verifică incidențele, ordinea în cadrul portativului și continuitatea cernelii. Stratul matematic redeschide semnul doar dacă există un deficit compatibil cu una dintre durate și un martor comun pe celelalte portative. Auditul pe 15 pagini găsește un singur candidat. Cele trei muchii ating masca pauzei 333 de pe W-43. Cele 24 de scene sintetice și întreruperea fiecărei muchii verifică dependența de dovezi.

Pe W-43, între barele 2 și 27, cele trei propuneri monofonice au deficit de 64 de unități. Referința indică o pauză de doime de 32 de unități. Semnul păstrează variantele 0, 32 și 64, fără durată afirmată. O selecție exclusiv după sincronizare ar elimina inclusiv varianta corectă cu punct de pe tija 139. Această excludere intermediară este detectată și blocată. Toate cele 1911 alternative verificabile fără steaguri rămân disponibile, inclusiv 27 protejate de excluderea condiționată. Suprapunerea vocilor și apartenența la portativ necesită investigație în continuare.

Dintre cele 24 de intervale analizate, 17 sunt conforme cu datele brute, unul suplimentar numai cu masca duplicată reunită, două nu au ordine monofonică completă și patru nu au total comun. Semnul nou nu adaugă o măsură verificată.

### Bară fragmentată și lectură condiționată pe trei voci

Reproducere cu `sh integral/pen-bar-chain.sh` după etapa pauzei cu două joncțiuni. Un traseu este urmărit între două portative vecine de la primul până la ultimul rând, prin perechile de continuări ale joncțiunilor. Se admite schimbarea identificatorului primitivei pe drum. Auditul pe 15 pagini confirmă legătura suplimentară a barei 335 cu portativul 766 de pe W-43, prin separatorul 723. Cele zece contacte sunt ordonate, iar întreruperea oricărei muchii necesare retrage propunerea. Cele 24 de teste sintetice includ parcurgerea în ambele sensuri, rotații, înclinări și inversarea rândurilor.

Acest rezultat schimbă interpretarea deficitului anterior. Între barele interne 2 și 27 erau două măsuri. Pauza 333 se află în 2–3. Cele trei valori propuse pentru ea rămân deschise și sistemul refuză în continuare o lectură completă a acestei măsuri, unde un portativ conține numai o propunere opțională. Deficitul de 64 calculat pe intervalul vechi nu mai poate servi la alegerea duratei pauzei. Noua incidență nu schimbă localizările sau domeniile independente. Sunt păstrate toate cele 1911 alternative disponibile în auditul fără steaguri, inclusiv 26 protejate de excluderea condiționată.

În intervalul 3–27, proba separă o voce în spațiul dintre portative. Ipoteza folosește capete aflate între rândurile exterioare și tije care nu reintră în portativul de sus. Păstrează fiecare grup cu grinzi pe o singură voce. Ordinea fiecărei voci trebuie să fie strictă. Variantele compatibile cu ecuațiile de incidență și fără niveluri nelegate sunt verificate prin sume întregi. Motorul nu atribuie definitiv vocea intermediară unui portativ.

| Total comun în unități de 1/16 din pătrime | Variante | Rezultatul auditului brut |
|---|---:|---|
| 64 | 1 | 6 + 4 + 5 evenimente, toate cele 20 de capete și duratele conforme |
| 80 | 2 | Patru capete cu durată greșită în fiecare variantă |

Ipoteza de metru constant față de intervalul anterior 4–1 selectează 64. Există măsuri intermediare nerezolvate. Datele brute confirmă inventarul, ordinea în fiecare voce, legăturile cu tijele, numerele de grinzi, punctele și duratele. Referința atribuie vocea intermediară portativului superior, inclusiv capul 96 de pe tija 358. Împărțirea exactă pe voci și momentele absolute nu au o referință independentă în acest audit. Variantele de 80 rămân în fișierul de diagnostic. Cele 15 evenimente se raportează separat de cele 305 evenimente distincte din verificarea monofonică brută. Numărătoarea pe 24 de intervale active nu include măsuri cu proprietate deschisă sau un portativ fără evenimente obligatorii.

### Două interpretări în spațiul dintre portative pe W-07

Reproducere cu `sh integral/pen-gap-turn.sh` după etapa barelor fragmentate. Două tije cu portativ ambiguu și grinda lor alcătuiesc un arbore izolat fără mase. Fiecare nod de contact cu grinda are și o ramură liberă. Într-o lectură concurentă, motorul retrage grupul și propune o pauză de pătrime pe celălalt portativ candidat. Semnul poate rămâne neatribuit. Grupul inițial și legăturile retrase sunt arhivate. Separat, o tijă liberă trece într-o ramură printr-o muchie comună. Ramura se continuă în primul rând al portativului. Această legătură permite o propunere de cap și tijă fără a le fixa durata.

Auditul pe toate cele 15 pagini confirmă semnul 521 ca pauză de pătrime și capul 103 cu tija 332. Cele 24 de teste sintetice acoperă înclinări, rotații, întreruperea cernelii și aplicarea repetată. Au fost verificate toate corespondențele anterioare și eliminarea dovezii când fiecare muchie necesară este întreruptă.

| Indicator V1 | Înainte | După |
|---|---:|---:|
| Capete principale | 2379 | 2380 |
| Tije | 2247 | 2248 |
| Legături cap–tijă | 2366 | 2367 |
| Capete false | 223 | 221 |
| Tije false | 204 | 202 |
| Grinzi false | 16 | 15 |
| Linii suplimentare false | 202 | 201 |

Verificarea fără steaguri păstrează toate cele 1912 alternative disponibile, inclusiv 26 protejate de excluderea condiționată. W-07 între barele 17 și 14 rămâne fără ordine monofonică completă. Referința confirmă localizările, iar ipoteza de pauză nu determină singură repartizarea pe voci.

### Alterație concurentă cu o notă și voce cu pauză pe W-07

Reproducere cu `sh integral/pen-cross-sign.sh` după etapa pauzei dintre portative. Pe două rânduri succesive, două trasee de cerneală sunt legate printr-un circuit. Una dintre joncțiuni fusese interpretată drept cap cu tijă. În noua variantă, interpretarea anterioară se arhivează și se verifică alternativa becar sau diez. Testele acoperă 24 de scene sintetice, inclusiv întreruperea circuitului. În auditul V1 toate cele 12 muchii ating masca diezului 498. Singura țintă propusă în ordinea de citire este capul 105, confirmat de referință. Motorul nu fixează tipul alterației și nu o aplică definitiv. Localizările false scad de la 221 la 220 pentru capete și de la 202 la 201 pentru tije. Cele 1912 alternative ritmice disponibile fără steaguri se păstrează.

O probă polifonică suplimentară permite ca pauza dintre portative să facă parte din vocea intermediară. Se cer ordinea strictă în fiecare voce, un singur rol pentru fiecare eveniment, incidențe compatibile și durate egale. Pe W-07 între barele 17 și 14, o singură combinație din inventarul propus satisface condițiile. În unități de 1/8 din pătrime, secvențele sunt următoarele.

| Voce | Durate | Total |
|---|---|---:|
| Superioară | 2, 2, 2, 2, 4, 8, 1, 1, 2 | 24 |
| Intermediară | 8, 8, 8 | 24 |
| Inferioară | 24 | 24 |

Auditul confirmă duratele celor 12 capete și ale pauzei 521. Inventarul complet eșuează deoarece lipsește capul mic 177. Vocea intermediară conține simboluri atribuite ambelor portative în adnotări, deci nu se poate certifica apartenența întregii voci unui singur portativ. Rezultatul rămâne separat de intervalele conforme. Pe W-43 sunt păstrate cele trei variante de 64, 80 și 80 de unități. Citirea condiționată de 64 rămâne conformă pentru toate cele 20 de capete.

### Tijă cu două ramuri și ornament înaintea unei note

Rulare cu `sh integral/pen-fork-turn.sh` după `pen-cross-sign.sh`. În graful integral al paginii, o tijă traversează două joncțiuni cu ramuri în ordine de la capătul liber. Capul împarte un traseu cu rândul vecin. Fiecare ramură are propriul identificator și aceeași tijă. Separat, o urmă liberă trece prin joncțiuni de portativ și se termină înaintea capului următor din aceeași măsură. Asocierea rămâne ipotetică. Forma aceasta acoperă o singură apariție V1. Testele includ 24 de scene sintetice și întreruperea fiecărei muchii martor pe imaginea V1.

| Indicator pe 15 pagini | Înainte | După |
|---|---:|---:|
| Capete principale | 2380 | 2380 |
| Capete mici | 10 | 11 |
| Tije | 2248 | 2249 |
| Steaguri | 156 | 158 |
| Steaguri cu nivel corect | 151 | 153 |
| Grinzi | 653 | 653 |
| Legături greșite cap–tijă | 1 | 1 |

Localizările false rămân 220 la capete, 201 la tije, 82 la steaguri și 15 la grinzi. Numărătorul de 2367 de legături cap–tijă recuperate include exclusiv capete principale. Auditul separat verifică și noua legătură 177–326. Din 1912 observații disponibile în controlul ritmic, zero sunt excluse.

Pe W07 între barele 17 și 14, stratul muzical compară evenimentul obișnuit cu un ornament atașat succesorului imediat. Păstrează durata nominală, lasă durata interpretării necunoscută și nu avansează timpul metric pentru ornament. Ambele variante de ornament echilibrează trei voci la 24 de unități. Citirea cu un steag lasă ramura 980 fără explicație și greșește față de referință. Citirea cu două steaguri explică ramurile 383 și 384, capul mic 177, tija 326, arcul 602 și includerea ornamentului la nota 105. În această ipoteză sunt prezente toate cele 13 capete și pauza 521. Adnotările confirmă inventarul și relațiile verificate. Identitatea vocilor, metrul și timpul efectiv al ornamentului rămân deschise. Vocea intermediară conține simboluri de pe ambele portative. Intervalul rămâne condițional.

**Controlul legăturilor.** Auditul parcurge toate legăturile cu ambele extremități identificate. Pe W40, relația 308–176 lipsește din referință. Măștile acestor două obiecte au 141 de pixeli comuni. Capetele 309 și 310 sunt asociate explicit cu tija 176 și împart grinda 249 cu 308. Suprapunerea justifică verificarea adnotării, dar lasă relația disputată. Scorul brut păstrează eroarea. Nicio mască de referință nu participă la detecție.

În contextul celor 2464 de tije propuse, auditul găsește 2380 de relații confirmate, una disputată și 243 cu cel puțin o extremitate neverificată. 33 de tije cer căutarea unui cap. Pentru alterații, 42 de priorități coincid cu referința și una rămâne neverificată. Dintre candidații mai largi, 75 de asocieri sunt greșite. Ordinea de citire este insuficientă pentru atribuirea automată. Pentru puncte apar 147 de potriviri și 19 cazuri neverificate. Testul separat `node test/pentest.js` al nucleului C++ păstrează matricele de referință și 86/86 la `m.onest`.

### Capătul tijei pe un rând comun cu portativul

Reproducere cu `sh integral/pen-row-bend.sh` după `pen-fork-turn.sh`. Pornesc de la un grup cu grindă confirmată reciproc în graf și cu cel puțin o altă tijă având cap. Pe tija încă liberă urmăresc trecerea printr-un rând până la joncțiunea cu rândul vecin. Una dintre cele două ramuri ale acestui rând continuă printr-un nod de grad doi. Traseul comun propune un cap. El rămâne ipotetic, cu umplere și durată deschise. Nu presupun că orice cap ar avea această structură.

Pe 15 pagini, cele două propuneri de pe W47 se potrivesc cu relațiile 27–166 și 377–320. Capetele principale cresc de la 2380 la 2382 din 2542, legăturile recuperate de la 2367 la 2369. Rămân 220 localizări false la capete, 201 la tije, 15 la grinzi și o relație cap–tijă disputată. Controlul ritmic are 1914 observații disponibile și zero excluse. Testul nou acoperă 48 de scene. Auditul întrerupe pe rând fiecare muchie din dovada locală și verifică retragerea propunerii.

Inventarul `data/int-results/row-bend-pending.json` distinge 31 de tije fără cap asociat. Dintre ele, 16 nu au corespondent V1 și 15 sunt potrivite. Din cele 15, 12 au cel puțin un cap lipsă și 5 au cel puțin un cap deja localizat. Două sunt comune celor două categorii. Atribuirea automată a câte unui cap pentru fiecare tijă ar introduce erori.

### Capete desprinse și linii suplimentare între portative

Rulare cu `sh integral/pen-loose-fork.sh` după `pen-row-bend.sh`. În exteriorul portativului caut o joncțiune cu două ramuri libere care se continuă și încadrează în ordinea de citire capătul unei singure tije din grup. Capul este propus pe ramura rămasă sau la intersecția cu perechea care traversează linia. Prima încercare de a folosi mereu joncțiunea a eșuat la verificarea pixelului din mască. Între portative adiacente aceeași urmă poate fi revendicată din ambele părți. În fiecare componentă testez distribuiri injective complete cu ordinea păstrată pentru direcții opuse. Doar asocierile comune tuturor distribuirilor devin ipoteze. Acoperirea completă a tijelor candidate rămâne o condiție explicită a probei.

Pe W33 sunt confirmate tripletele cap / tijă / linie suplimentară 401 / 410 / 409, 509 / 520 / 517, 606 / 614 / 610 și 723 / 747 / 729. Două linii aveau deja proprietari propuși. Aceștia sunt păstrați ca alternative. Pe 15 pagini capetele principale cresc de la 2382 la 2386, legăturile recuperate de la 2369 la 2373 și liniile suplimentare de la 378 la 380. Rămân 220 capete false, 201 linii suplimentare false și o legătură cap–tijă disputată. Dintre 27 de tije fără cap, 11 au corespondent, iar 8 dintre ele au cel puțin un cap încă absent. Auditul ritmic păstrează 1918 observații din 1918. Sunt testate 48 de scene și cinci cazuri de atribuire concurentă. Pentru capul 723 rămâne deschisă alegerea între două și trei grinzi. Imaginea păstrează hârtie între capătul tijei și a treia grindă. Referința o include.

### Capăt liber în interiorul unui circuit de grindă

Rulare cu `sh integral/pen-beam-cell.sh` după `pen-loose-fork.sh`. Pentru o tijă care are deja două numere de grinzi candidate, caut capătul liber în interiorul unui circuit de cerneală. Rândul de portativ traversat de tijă, două tije vecine cu grinzi comune și segmentul de grindă dintre ele trebuie să închidă circuitul. Verific separarea de exterior prin inundare pe patru vecini și păstrez indiciul ca legătură opțională peste hârtie. Se păstrează portativul și toate muchiile inițiale. Testul sintetic are 48 de configurații cu rotații, înclinări, capăt interior sau exterior și cerneală absentă.

Pe V1 se adaugă o singură relație, între tija 747 și grinda 755 pe W33. Ambele capete indicate de referință pentru această tijă includ grinda. Relațiile tijă–grindă recuperate cresc de la 1726 la 1727, cu 15 erori preexistente. Numărul de grinzi detectate rămâne 653 din 703. Cele 1918 observații disponibile în controlul ritmic sunt păstrate. Solverul menține opțiunile cu și fără contact. Varianta cu trei grinzi nu mai necesită o legătură neidentificată. Durata rămâne nedecisă. Asocierea celui de-al doilea cap 724 cu această tijă rămâne de verificat independent.

### Două capete de traseu opuse și o singură notă

Rulare cu `sh integral/pen-opposed-tip.sh` după `pen-beam-cell.sh`. Urmăresc o tijă fără cap prin două rânduri consecutive până la o extremitate liberă. În continuarea ei caut un cap reprezentat printr-o masă izolată sau prin bucle la nodul de contact, atribuit anterior unui traseu fără grinda proprie. Orice cap sau bară intermediară blochează asocierea. Dacă dispare singurul obstacol semnalat la o grindă deschisă, verific și traseul prin rândul comun până la tija vecină. O ramură a grinzii care se termină între cele două extremități permite un contact opțional peste hârtie. Graful anterior rămâne în etapa precedentă, iar semnalul local păstrează elementele schimbate. Portativele și imaginea rămân intacte.

Pe W05 am regăsit relațiile 111–322 și 148–364. Urmele retrase din rolul de tijă corespund în adnotări unui cap plin și unui arc. Grinda 465 este compatibilă cu tija 322. Ambele durate rămân deschise. Umplerea atribuită inițial capului 111 trece de la gol la nedecis. Referința indică plin. Înlocuirea propusă este o ipoteză a acestei etape, fără alegerea automată a lecturii muzicale finale.

| Indicator V1 | Înainte | După |
|---|---:|---:|
| Relații principale cap–tijă | 2373 | 2375 |
| Relații tijă–grindă | 1727 | 1728 |
| Tije false | 201 | 199 |
| Steaguri false | 82 | 81 |
| Observații ritmice disponibile | 1918 | 1920 |
| Observații disponibile excluse | 0 | 0 |

Rămân 2386 capete principale, 2249 tije, 653 grinzi și 158 steaguri regăsite. Relațiile greșite rămân la una pentru cap–tijă și 15 pentru tijă–grindă. Testele noi acoperă 48 de configurații sintetice și întreruperea fiecărei muchii martor pe V1.

Inventarul `data/int-results/opposed-pairs.json` numără relații de referință lipsă, nu simboluri distincte. Lipsește doar capul în 73 de relații, doar tija în 15 și ambele în 73. În celelalte patru cazuri sunt detectate ambele extremități. Pe W01 capetele 30 și 32 sunt asociate și cu tija 157 în referință. Pe W33 situația se repetă cu 719–744 și 724–747. În fiecare caz cealaltă tijă este deja asociată, măștile perechii suplimentare nu se suprapun, iar membrii grupului au aceleași grinzi adnotate. Aceste dovezi nu decid a doua asociere. Toate patru rămân în deficitul oficial.

### Steaguri cu circuit închis prin portativ

Rulare cu `sh integral/pen-flag-window.sh` după `pen-opposed-tip.sh`. Din cele 73 de relații pierdute la ambele extremități, 31 aveau steag și 42 nu aveau nici steag, nici grindă în referință. O relație se numără pentru fiecare cap, inclusiv în acorduri.

Pe un traseu continuu prin două joncțiuni, ramura care revine la rândul traversat trebuie să închidă cu acesta și cu tija o regiune cu hârtie. Pe rândul precedent caut o singură urmă desprinsă în ordinea delimitată de tijă și ramură. O bară intermediară sau o revendicare concurentă blochează propunerea. Atunci când ramura a fost citită drept tijă, cer ca semnalul ei de steag să indice exact traseul tijei propuse. Păstrez interpretarea veche și cerneala. Interpretarea nouă lasă umplerea și durata deschise.

Pe W37 sunt confirmate tripletele cap / tijă / steag 12 / 66 / 74, 6 / 257 / 280, 14 / 261 / 276 și 292 / 267 / 277. Ultimele două corectează roluri inversate. Pe toate cele 15 pagini capetele principale cresc de la 2386 la 2390, tijele de la 2249 la 2253, steagurile de la 158 la 162 și relațiile cap–tijă de la 2375 la 2379. Localizările false scad de la 220 la 218 la capete, de la 199 la 197 la tije și de la 81 la 79 la steaguri. Rămân 69 de relații cu ambele extremități lipsă. Auditul verifică toate potrivirile anterioare, pixelii capetelor, proprietarii steagurilor și întreruperea fiecărei muchii martor. Cele 48 de scene sintetice includ rotații, deformări și conflicte. Controlul ritmic general păstrează 1920 din 1920 observații. Acest control nu include toate steagurile, deci auditul etapei verifică separat că fiecare din cele patru citiri cu steag rămâne admisibilă.

### Două capete pe o tijă care traversează portativul

Rulare cu `sh integral/pen-paired-leaves.sh` după `pen-flag-window.sh`. Prima ramură liberă apare la o joncțiune unde se continuă și tija, și rândul. A doua pornește din capătul tijei, de aceeași parte. Poziția fiecărui capăt se compară cu rândul local. Testul sintetic cu înclinare a invalidat prima versiune care confunda o linie suplimentară cu o ramură de cap. Când rândul este fragmentat, verific apartenența celor două muchii la aceeași linie și contactul tijei și al ramurii cu același rând. Dacă există o altă pereche continuă de ramuri libere care încadrează joncțiunea în afara portativului, aceasta propune o linie suplimentară.

Pe W43 se regăsesc exact capetele 71 și 72 pe tija 377, respectiv 251 și 252 pe tija 680. Linia suplimentară 393 aparține capului 72. Auditul verifică inventarul integral al fiecărei tije, pixelii capetelor și ambele brațe ale liniei. Fiecare acord introduce o singură variabilă de durată. Citirea cu capete pline rămâne posibilă, fără durată declarată. Cele 48 de scene sintetice includ înclinarea care a expus eroarea.

Pe 15 pagini capetele principale cresc de la 2390 la 2394, tijele de la 2253 la 2255, legăturile recuperate de la 2379 la 2383 și liniile suplimentare de la 380 la 381. Nicio creștere a localizărilor false în aceste categorii. Controlul ritmic păstrează 1922 din 1922 observații. Inventarul `data/int-results/paired-pairs.json` mai conține 65 de relații cu ambele extremități lipsă, pentru 51 de tije distincte. Dintre acestea, 25 sunt note singulare cu steag, 14 sunt note singulare fără steag, 11 sunt acorduri fără steag și una aparține unui acord cu steag. Separat, în 73 de relații lipsește doar capul, în 15 doar tija, iar în 4 lipsesc doar legăturile.

### Steag întors spre o masă de cerneală

Rulare cu `sh integral/pen-flag-return-mass.sh` după `pen-paired-leaves.sh`. Pornesc de la o tijă care traversează un rând, apoi urmăresc ramura de la capătul ei până la o masă de cerneală. Pe partea opusă caut o urmă de cap desprinsă care atinge un rând ulterior. Ordinea pe portativ trebuie să separe un singur candidat de celelalte urme. O bară, o tijă sau un cap intervenit blochează asocierea. Nicio durată nu este fixată de această regulă.

Pe W37 sunt confirmate tripletele cap / tijă / steag 3 / 56 / 69, 1 / 54 / 67, 9 / 62 / 70 și 290 / 269 / 279. Pe 15 pagini capetele principale cresc de la 2394 la 2398, tijele de la 2255 la 2259, steagurile de la 162 la 166 și legăturile recuperate de la 2383 la 2387. Rămân 218 capete, 197 tije și 79 steaguri false. Cele 1922 de observații din controlul ritmic sunt păstrate, iar auditul separat confirmă toate cele patru citiri cu steag în domeniile solverului. Testul nou acoperă 48 de configurații sintetice. În inventar rămân 61 de relații cu ambele extremități lipsă.

### Bemol înaintea capului, pe un rând comun

Rulare cu `sh integral/pen-flat-neighbor.sh` după `pen-flag-return-mass.sh`. Pornesc de la un cap cu legătură reciprocă la tijă și urmăresc în sens invers citirii perechea continuă de muchii ale rândului de portativ. La celălalt capăt caut o buclă sau un corp compact cu traseu intern și o ramură care se termină liber deasupra. O bară între semn și cap blochează legătura. Prima variantă respingea și capete aflate în alt registru dacă se interpuneau în proiecția pe direcția portativului. Pe W37 o localizare falsă de pe alt rând bloca astfel nota 9. Acum verific intervenția direct pe traseul comun. În analiza contextuală legăturile cu această dovadă păstrează proprietarul indicat de traseu. Atribuirea rămâne ipotetică.

Pe cele 15 pagini apar două propuneri. Auditul verifică toate muchiile semnului în măștile de referință, tipul, relația cu capul și relația capului cu tija. Pe W37 bemolul 42 precedă capul 9 și bemolul 41 precedă capul 14. Asocierile explicite corecte cresc de la 45 la 47, cu 5 greșite preexistente. Capetele, tijele, grinzile, steagurile, barele, punctele și liniile suplimentare păstrează aceleași potriviri. Controlul ritmic păstrează 1922 din 1922 observații. Cele 48 de scene sintetice includ întreruperi ale rândului și bare intermediare. Delimitarea armurii pentru nota 9 rămâne deschisă. La nota 3, semnul dinaintea capului rămâne ambiguu între becar și diez. Nu este declarată nicio modificare de înălțime.

### Traseu comun unei tije și unei bare între portative

După pen-flat-neighbor se rulează `sh integral/pen-bar-overlap.sh`. Etapa 100 pornește de la aceeași primitivă revendicată de o tijă și de una sau mai multe bare. Pe drumul unic dintre capetele tijei verifică cerneala și ordinea contactelor cu rândurile interioare ale unor portative succesive. Un rând poate avea contacte multiple, însă ordinea grupurilor de contacte trebuie să fie strictă. Sunt excluse tijele cu grinzi sau relații externe care ar rămâne fără proprietar. Tija, capetele, legăturile și semnalele anterioare trec în istoricul conflictului. Barele rămân candidate. Stratul matematic marchează zona cu proprietar nedeterminat și păstrează evenimentul anterior în istoricul citirilor retrase.

Pe W07, W38 și W47 se retrag patru capete, trei tije și două steaguri false. Pe 15 pagini rămân 214 capete false, 199 tije false prin segment sau 194 prin traseu și 77 steaguri false. Auditul individual verifică ambele moduri de potrivire. Cele 1922 de observații ritmice disponibile sunt păstrate. Rămân 17 intervale condiționale în comparația brută și 18 dacă măștile identice sunt reunite. Cele 24 de scene sintetice variază rotația, înclinarea și ordinea parcurgerii, cu controale pentru cerneală întreruptă, rânduri amestecate, grindă și primitive diferite.

Auditul separat `pen-unverified-audit.js` descompune cele 235 de legături cap–tijă neverificabile prin traseu. Pentru 173 lipsesc ambele potriviri, pentru 48 doar capul și pentru 14 doar tija. În 85 din cele 173, centrul capului și ambele extremități ale tijei cad într-o singură mască comună după excluderea portativelor și a spațiilor. Printre acestea sunt 19 alterații, 17 pauze, 14 chei și 12 steaguri. Cele trei puncte pot coincide întâmplător cu alt simbol. Acest inventar folosește adnotările exclusiv în audit.

### Steag confundat cu o notă la capătul altei tije

După pen-bar-overlap se rulează `sh integral/pen-flag-joint.sh`. Etapa 101 caută două drumuri de cerneală cu primitive și noduri distincte. Unul se termină cu extremitatea liberă în aceeași masă în care celălalt își plasează capul. Celelalte extremități sunt în afara masei. Fiecare legătură cap–tijă trebuie să fie reciprocă și independentă. W07 ilustrează riscul de a număra două segmente ale aceleiași primitive. Pe W46, două tije revendică același cap. Ambele configurații sunt excluse. Cele 48 de scene sintetice verifică și rotații, deformări, întreruperi de cerneală, grinzi și ramuri interioare.

Citirea cu steag este o ipoteză. Semnalele și evenimentele anterioare rămân disponibile. Pe W33, alternativa de grindă include încă o tijă, iar blocarea concluziilor ritmice acoperă și poziția ei. Pe W38 o altă ramură atinge interiorul tijei pe un traseu separat. Domeniul păstrează și lectura cu un singur steag. În tabel apar identificatorii referinței, disponibili numai la evaluare.

| Pagină | Cap | Tijă | Steag exterior | Interior | Eșantioane exterioare în mască |
|---|---:|---:|---:|---:|---:|
| W33 | 369 | 372 | 375 | — | 39/39 |
| W37 | 169 | 182 | 197 | — | 45/45 |
| W38 | 27 | 288 | 344 | 345 | 24/24 |
| W45 | 26 | 185 | 436 | — | 31/31 |

Pe 15 pagini steagurile găsite cresc de la 166 la 170 din 262, cu 77 false. Capetele false scad de la 214 la 210. Tijele false scad de la 194 la 190 prin traseu și de la 199 la 195 prin segment. Legăturile cap–tijă neverificabile scad de la 235 la 231 prin traseu. Toate potrivirile anterioare de capete, tije, grinzi, bare, puncte, steaguri și linii suplimentare se păstrează. Controlul fără steag păstrează 1922/1922 observații. Comparația brută rămâne la 17 intervale condiționale, respectiv 18 după reunirea măștilor identice.

Auditul `node integral/score-flag-domain-audit.js` compară pe fiecare tijă din referință semnele de durată ale capetelor cu steag, inclusiv capetele mici. Dintre 221 tije, 170 au o potrivire cu proprietarii ceruți. Citirea adnotată se află între opțiunile păstrate pentru 141, față de 137 anterior. Toate cele 141 erau disponibile înainte de filtrarea opțiunilor și niciuna nu a fost exclusă. Această verificare nu dovedește unicitatea citirii. Din cele 80 de cazuri rămase, 51 nu au potrivire completă, 18 nu au nicio propunere de steag sau grindă, 4 au o grindă propusă și 7 au deja cel puțin un steag. Inventarul este în `data/int-results/score-pen-flag-joint/flag-domain.json`.

### Ramuri întoarse, urme fragmentate și tije fără capăt liber marcat

După pen-flag-joint, comanda `sh integral/pen-flag-recovery.sh` reproduce cele trei etape, analizele și comparațiile pentru fiecare etapă. Fiecare test sintetic are 48 de configurații și include controale negative.

1. **pen-flag-return-tip** urmărește două trasee de la capetele propuse către o masă comună sau o joncțiune unde una dintre ramuri continuă prin capătul celeilalte. Rândurile întâlnite de ramură trebuie să formeze o parte finală strictă, nevidă, a succesiunii întâlnite de tijă. Proprietarii alternativi, nota retrasă și citirea ritmică anterioară se păstrează în istoric. Citirea cu steag rămâne condițională. Pe W37 și W46 dispar trei capete și trei tije false.
2. **pen-flag-stitch** urmărește de la vârful tijei fragmente care formează o ramură cu capăt liber. Traseul și tija trebuie să întâlnească în ordine aceleași rânduri de la vârf până la ultimul contact al ramurii. Pe W46, o muchie comună cu un rând unește fragmentele. Ambele capete ale muchiei trebuie să fie incidente cu același rând. Muchia rămâne pe portativ și apare în dovada traseului.
3. **pen-flag-shared-end** tratează tije fără marcaje de capăt în graf. Identifică traseul prin primitiva tijei, verifică poziția capului în cadrul portativului și caută un al doilea traseu către aceeași masă. Ramura trebuie să întâlnească ultimele rânduri ale tijei în aceeași ordine. La W05, două eșantioane din afara măștii steagului sunt pe linia portativului. Auditul cere ca fiecare muchie a ramurii să intersecteze steagul și verifică individual toate eșantioanele din afara lui. Celelalte două etape păstrează verificarea strictă a fiecărui eșantion în masca steagului.

| Etapă | Pagină | Cap | Tijă | Steag | Eșantioane în mască |
|---|---|---:|---:|---:|---:|
| 102 | W37 | 340 | 334 | 341 | 51/51 |
| 102 | W46 | 93 | 349 | 647 | 29/29 |
| 102 | W46 | 94 | 350 | 648 | 37/37 |
| 103 | W33 | 580 | 597 | 573 | 66/66 |
| 103 | W46 | 58 | 317 | 629 | 80/80 |
| 103 | W46 | 59 | 318 | 630 | 76/76 |
| 104 | W05 | 122 | 333 | 430 | 61/63 |
| 104 | W45 | 28 | 187 | 438 | 28/28 |

Identificatorii sunt ai adnotărilor și sunt folosiți exclusiv la evaluare. Eșantioanele sunt puncte de pe muchii, nu un număr de pixeli distincți. Pe 15 pagini sunt găsite 178/262 steaguri față de 170 inițial, cu 77 false în ambele rulări. Rămân 207 capete false și 187 tije false prin traseu, respectiv 192 tije false prin segment. Numărul legăturilor cap–tijă neverificabile prin traseu scade de la 231 la 228. Rămâne relația disputată de pe W40.

Controlul pe 221 de tije cu steag păstrează citirea de referință ca opțiune pentru 149, față de 141 înainte. Dintre cele 72 rămase, 51 nu au potrivire completă a proprietarilor, 10 nu au propuneri de steag sau grindă, 4 au o propunere de grindă și 7 au o propunere de steag. Controlul separat fără steag păstrează 1922/1922 observații. Nu a crescut numărul intervalelor ritmice verificate condiționat. Acesta rămâne 17 în evaluarea brută și 18 după reunirea măștilor identice. Testul Pen Test al nucleului C++ păstrează 86/86 la m.onest și matricele de referință.

**Steaguri reunite în aceeași propunere.** `node integral/pen-flag-bundle-audit.js` verifică trăsăturile individuale ale fiecărui semnal, folosind numai proprietari cap–tijă confirmați. Pe W21 la tija de referință 314 și pe W38 la tijele 305 și 284 există trăsături atribuite integral unor măști diferite ale aceleiași note. Nivelul propus este unu, doi, respectiv unu. Aceste constatări nu adaugă steaguri la scor. Auditul scrie identificatorii și numărul eșantioanelor în `data/int-results/integral-pen-flag-shared-end/bundles.json`. Separarea în motor necesită o dovadă independentă de măștile de referință.

### Separarea ramurilor care aparțin aceleiași tije

Etapele 105 și 106 se reproduc cu `sh integral/pen-flag-recovery.sh` după pen-flag-joint. Comparațiile folosesc toate cele 15 pagini V1, atât prin segmentul tijei, cât și prin traseul de cerneală. Adnotările sunt disponibile exclusiv în audit. V1 a fost folosit și pentru dezvoltare.

**Etapa 105.** În graful local al obiectelor dintr-o singură propunere, fiecare punct de atașare la tijă devine o limită între ramuri. Masele păstrează conexiunile dintre trăsăturile incidente. Verificarea de continuitate include pixelii din interiorul maselor. Două componente cu rădăcini distincte se ordonează de la capătul liber al tijei. La o rădăcină comună, ipoteza de ramură exterioară se bazează pe revenirea la același rând sau pe trecerea printr-o masă și un rând suplimentar înainte de contactul comun. Dacă aceste relații nu disting ramurile, semnalul inițial rămâne activ.

**Etapa 106.** O bifurcație în continuarea tijei poate despărți două ramuri cu terminații libere. O ramură care ajunge într-o masă poate continua pe un segment de portativ, identificat prin ambele contacte și revenirea pe un traseu liber. O trăsătură continuă care traversează separat tija și steagul rămâne în istoricul propunerii și în cerneala paginii. Rolul ei muzical este deschis. În fiecare caz semnalul vechi este păstrat, iar durata rămâne nulă. Auditul verifică toate nivelurile anterioare păstrate în domeniul ritmic.

| Pagină | Tija de referință | Nivel propus anterior | Steag exterior | Interior | Observație |
|---|---:|---:|---:|---:|---|
| W21 | 314 | 1 | 391 | 390 | Masă și rând comun |
| W38 | 305 | 2 | 351 | 352 | Două rădăcini, nivelul doi era deja în domeniu |
| W38 | 284 | 1 | 355 | 354 | Întoarcere la rândul de la vârf |
| W07 | 183 | 1 | 362 | 363 | Capul mic 168 rămâne nelocalizat pentru această tijă |
| W33 | 435 | 1 | 437 | 439 | Segment de portativ partajat |
| W43 | 698 | 2 | 703 | — | Trăsătură care traversează și tija, și steagul |

Pe W07 tija 183 este identificată doar prin traseu. Pe W43 adnotarea atribuie cerneala transversală semnului de acciaccatură 705. Motorul nu declară automat un ornament. Identificatorii sunt ai referinței.

În evaluarea prin traseu, steagurile regăsite cresc de la 178 la 181 și apoi la 183 din 262. Pe toate cele 183 regăsite sunt confirmate atât tija, cât și nivelul. Prin segment sunt confirmate 181 tije asociate și 183 niveluri. Rămân 77 de propuneri false. Citirea adnotată se află între opțiuni pentru 153 dintre cele 221 de tije cu steag, față de 149 inițial. Cele 1922 de observații fără steag rămân disponibile. Numărul de intervale condiționale rămâne 17 în evaluarea brută și 18 după reunirea măștilor identice.

Suprapunerea pixelilor este parțială. În etapa 105, 256 dintre cele 294 de eșantioane se află în steagul indicat, 37 suplimentare se află în tijă și unul rămâne în afara ambelor măști. În etapa 106, 164 din 196 sunt în masca steagului, 31 suplimentare în tijă și unul în afara ambelor. Aceste sume numără eșantioane de muchii și pot include repetări. Detaliile sunt în `score-pen-flag-bundle/split-audit.json` și `score-pen-flag-crossing/crossing-audit.json` sub `data/int-results`. Testele sintetice acoperă 96 și 72 de configurații, inclusiv rotații, deformări și întreruperi ale cernelii.

## Etapa 107 · Ancoră comună pe portativ

La o intersecție unde ambele brațe ale rândului aparțin și primitivei tijei, verificăm continuitatea cernelii. Păstrăm propunerea desprinsă ca alternativă. În modelul ritmic, zona dintre ancore rămâne deschisă. Testul sintetic acoperă 48 de configurații.

Pe W07, ancora nouă este în masca exactă a capului mic 168. Evaluarea prin traseu confirmă tija 183 și steagurile 362 și 363. Evaluarea prin segment lasă tija neasociată. Pe V1, capetele mici regăsite cresc de la 11 la 12 din 28, iar localizările false de capete scad de la 207 la 206. Durata rămâne nedeterminată. Citirea adnotată rămâne disponibilă pentru 154 din 221 tije cu steag, față de 153 anterior. Toate cele 1922 de observații de control fără steag sunt păstrate.

Inventarul de evaluare din `pen-flag-inventory.js` descompune cele 79 de steaguri lipsă. În 28 de cazuri avem legătura cap–tijă, în 11 numai tija, în 4 numai capul, în 35 niciunul, iar într-un caz lipsește perechea de referință. În 55 de măști există o trăsătură întreagă nefolosită de propunerile de steag, în 2 există una deja propusă, în 11 există doar suprapunere parțială și în 11 nu există suprapunere cu trăsăturile analizate. Măștile servesc exclusiv evaluării.

## Etapele 108 și 109 · Ramuri independente și cerneală disputată

În etapa 108, o punte ramificată care nu include toate vârfurile tijelor rămâne deschisă. La un vârf cu o singură ramură independentă urmărim drumul liber până la capăt și verificăm continuitatea pe raster. Pe W46, toate cele 38 de eșantioane ale ramurii sunt în masca steagului 693, legat de capul 217 și tija 450. Alternativa unei optimi apare alături de cele două lecturi precedente. Durata rămâne deschisă.

În etapa 109, 12 propuneri folosesc exclusiv primitive atribuite tijei, iar 5 au muchii comune cu o grindă deja legată de aceeași tijă. Modelul păstrează proveniența conflictelor în `flagOwnership`. Aceeași alegere ritmică nu poate însuma o grindă și un steag. În 16 cazuri cerneala rămâne disputată. Aceste propuneri sunt incluse în continuare în evaluarea brută.

Pe W21, traseul propus inițial continuă pe tijă până la o intersecție cu rândul alăturat. Pe același rând o masă susține o ramură care se întoarce în intervalul dintre cele două contacte. Am păstrat propunerea inițială și capetele golului în graf. Dintre cele 38 de eșantioane ale ramurii, 37 aparțin măștii steagului 358, iar ultimul aparține măștii tijei 236. Ambele sunt legate de capul 108. Această corecție a atribuirii cernelii păstrează toate opțiunile ritmice din etapa 108.

| Verificare V1 prin traseu | Etapa 107 | Etapa 108 | Etapa 109 |
|---|---:|---:|---:|
| Steaguri regăsite din 262 | 183 | 184 | 185 |
| Propuneri false | 77 | 77 | 76 |
| Citiri adnotate păstrate din 221 de tije cu steag | 154 | 155 | 155 |
| Observații de control fără steag excluse din 1922 | 0 | 0 | 0 |

În total sunt 261 de propuneri. Toate cele 185 de potriviri au nivelul și tija confirmate prin traseu. Rămân 77 de steaguri lipsă. La 26 dintre ele perechea cap–tijă este deja găsită, la 11 numai tija, la 4 numai capul, la 35 niciunul, iar la unul lipsește perechea de referință. Rămân 17 intervale verificate condiționat pe adnotările brute și 18 după reunirea măștilor identice.

Testele sintetice acoperă 48 de configurații pentru fiecare etapă, inclusiv rotații, deformări, inversări ale ordinii și eliminarea cernelii. Rularea se reproduce cu `sh integral/pen-flag-recovery.sh` pornind de la rezultatele etapei pen-flag-joint. Verificarea directă din PNG este descrisă în [rularea pe pagină](page-engine.md).

## Etapa 110 · Bare din trăsături incidente și intervale locale

[Analiza locală](score-local.js) pornește de la fiecare pereche de bare consecutive pe un portativ. Un interval deschis, un eveniment care intersectează limita, un acord suprapus altui eveniment sau o componentă de incidență care iese din interval împiedică această analiză monofonică. Fiecare lectură păstrează alegerile comune ale tijelor și grinzilor și însumează duratele ca numere întregi. Duratele locale rămân disponibile când se testează separat sincronizarea între portative și durata constantă între măsuri consecutive. Intervalele blocate întrerup legătura locală. Nu se deduce o semnătură de metru.

În prima rulare, 168 din 366 de intervale aveau o ordine completă. Auditul a identificat intervale care cuprindeau bare interioare adnotate. [Detectorul](pen-bar-components.js) reunește trăsături libere prin vârfuri comune, cere un drum continuu între rândurile exterioare și verifică traversarea în ordine a tuturor rândurilor. Ramurile laterale trebuie să se termine liber. Nu primește adnotările sau durata căutată.

Pe W48 se recuperează barele 67, 59, 51 și 45. Din eșantioanele drumurilor, 118/126, 131/133, 122/123 și 120/122 cad în măștile respective. Toate patru au separatorul și portativul confirmate. Pe V1, barele regăsite cresc de la 284 la 288 din 309, cu aceleași 5 detecții false. Auditul verifică prin segment și traseu că legăturile anterioare se păstrează. Dovezile ritmice ale tijelor rămân identice.

### Ce confirmă verificarea independentă

După adăugarea barelor, 170 dintre cele 370 de intervale pe portativ admit cel puțin o secvență monofonică completă în model. Acestea cuprind 898 de evenimente. Alte 200 au motive de blocare explicite. Cele 170 includ 93 de intervale pentru care niciun alt portativ nu are aceleași două bare. Un interval pe un portativ și o măsură analizată simultan pe mai multe portative sunt unități de evaluare diferite. Rezultatele se suprapun și nu se adună.

| Ipoteză | Cu o variantă conformă | Cu variantă unică | Unice și conforme |
|---|---:|---:|---:|
| Ordine locală | 79 | 45 | 27 |
| Durată comună între portative disponibile | 75 | 50 | 30 |
| Durată constantă și între vecini | 40 | 31 | 15 |

Auditul folosește adnotările brute. Cere identificarea portativului, intersecția ambelor bare cu măștile unor separatori consecutivi, inventarul complet în ordine, legăturile cap–tijă, tipul, grinzile, steagurile, punctele și durata. Nu verifică înălțimea muzicală și toate semnele de expresie. Unicitatea în acest tabel se referă la alegerile evenimentelor, sub ipotezele modelului. Cele 18 lecturi locale unice neconfirmate împiedică folosirea unicității ca dovadă de fidelitate.

În 20 din 50 de grupuri, ipoteza de durată constantă e incompatibilă cu inventarul. Cele 36 de cereri de reverificare indică intervalul, durata comună restului grupului și diferențele cu semn. În cinci încercări există și partiții în voci de durată egală, cu grinzile active păstrate în aceeași voce. Niciuna nu trece verificarea strictă a inventarului și duratelor. Fiecare partiție este un exemplu de posibilitate aritmetică, fără identitate de voce afirmată. Câmpul `score.local` rămâne condițional și nu schimbă evenimentele exportate.

Reproducere după generarea etapei pen-bar-components cu `sh integral/pen-flag-recovery.sh`

```sh
node integral/pen-bar-components-test.js
node integral/pen-bar-components-audit.js
node integral/score-local-test.js
node integral/score-local-stage.js --pen-bar-components
node integral/score-local-audit.js --pen-bar-components
```

### Contacte la capetele rândurilor și trasee fragmentate

Etapa `pen-bar-ports` urmărește o primitivă prin contacte succesive cu rândurile. Un rând interior neatribuit are nevoie de aceeași primitivă de trecere la alt traseu independent, între aceleași rânduri. Etapa `pen-bar-row-ends` reunește fragmentele când lipsește asocierea celor două ramuri la intersecție. Verifică apartenența la rând a brațelor exterioare drumului. Un capăt liber nu dovedește singur prezența rândului exterior. Ipoteza rămâne explicită în graf.

Pe V1 prima etapă adaugă 7 bare, a doua 4. Totalul trece de la 288 la 299 din 309, cu aceleași 5 detecții false. Auditul compară identitățile, portativele și suprapunerea cu cerneala. La una dintre bare, 106 din 110 puncte eșantionate sunt în mască. Potrivirea unui obiect nu dovedește o segmentare pixel cu pixel. Restul tipurilor verificate și relațiile cap–tijă și tijă–grindă păstrează rezultatele anterioare în ambele moduri de evaluare.

Din 381 de intervale între bare consecutive pe câte un portativ, 209 sunt blocate și 172 admit ordonare locală, cu 900 de evenimente. În 80 există o variantă conformă. Din 46 cu lectură locală unică, 28 trec verificarea ritmică strictă, cu 143 de evenimente. Celelalte 18 arată riscul de a confunda unicitatea în model cu fidelitatea. În 21 din 51 de grupuri apare un conflict de durată comună, cu 40 de cereri de reverificare. Nicio cerere nu justifică introducerea unei note fără cerneală.

```sh
node integral/pen-bar-components-test.js
node integral/pen-bar-components-audit.js pen-bar-ports
node integral/pen-bar-components-audit.js pen-bar-row-ends
node integral/score-local-audit.js --pen-bar-row-ends
```

### Ce schimbă sincronizarea între portative

În șase intervale cu 24 de evenimente, comparația cu portativele paralele reduce mai multe variante la una singură conformă. Pe W01, portativul cu indicele 2, între barele interne 7 și 10, nouă lecturi pentru nouă evenimente se reduc la una. În alte patru intervale dispare o variantă conformă, în trei dintre ele chiar unica variantă locală. De aici rezultă 28 + 6 − 3 = 31 lecturi unice conforme sub ipoteza comună. Alternativele locale rămân disponibile separat. Verificarea de mai jos folosește exclusiv rezultatele auditului.

```sh
node - <<'JS'
const {reports}=require('./data/int-results/score-pen-bar-row-ends/local-audit.json')
const resolved=reports.filter(t=>t.local.readings>1&&t.parallel.readings===1&&t.parallel.hit)
const lost=reports.filter(t=>t.local.hit&&!t.parallel.hit)
console.log(resolved.length,resolved.reduce((n,t)=>n+t.events,0),lost.length,lost.filter(t=>t.local.readings===1).length)
JS
```

### Tije separate de grindă prin hârtie albă

`pen-beam-fringe` urmărește două forme de traseu. Prima continuă de la o extremitate liberă prin intersecții cu portativul până la o tijă deja atribuită grinzii. A doua are două extremități libere, fără nicio tijă în contact. Unele tije se află între capetele traseului în ordinea scrisului, altele încadrează extremitățile. Traseul trebuie să se afle dincolo de capătul liber al fiecărei tije în sensul cap–tijă. Ordinea și rândul sugerează asocieri. Hârtia dintre ele împiedică stabilirea unei incidențe fizice.

Pe W04, grinda 294 se poate prelungi ca atribuire peste trei tije. Cele trei legături independente admit opt combinații. Pe W05, traseul desprins corespunde grinzii 469. Modelul testează împreună cele trei tije sau absența legăturii. Ultima alternativă păstrează inventarul inițial. Cele două variante de grup pe W05 nu epuizează toate interpretările posibile ale cernelii. Valorile vechi ale duratelor sunt salvate în istoric. Nicio durată nouă nu se afirmă în graf.

Auditul pe toate cele 15 pagini compară fiecare alegere anterioară, graful ritmic strict, proprietarii grinzilor și suprapunerea fiecărui fragment cu masca adnotată. Numărul observațiilor fără steag cu lectura corectă printre variante crește de la 1922 la 1928, cu zero excluderi. Din 172 de intervale ordonabile, 82 au o lectură locală conformă, față de 80 anterior. Din 44 cu lectură locală unică, 28 sunt conforme. Cele două recuperări includ alternative și nu schimbă scorul grinzilor în contact fizic. Cerința de durată comună cu portativele paralele păstrează 78 de intervale conforme, iar ipoteza mai puternică de durată constantă în vecinătate elimină ambele recuperări. Aceste rezultate rămân separate.

```sh
node integral/pen-beam-fringe-test.js
node integral/pen-beam-fringe-audit.js
node integral/score-local-audit.js --pen-beam-fringe
```

### Diagnostic după rezolvare

Câmpul `rejected` din `local-audit.json` descrie cele 16 intervale cu lectură locală unică respinsă. Zece au semne lipsă în inventarul comparat cu ordinea locală, patru au număr greșit de grinzi, unul are o atribuire fără corespondent și o revizuire de cap, iar unul sare peste un separator. Adăugarea diagnosticului păstrează rezultatele și criteriile de verificare anterioare.

Comanda `node integral/score-separator-audit.js --pen-beam-fringe` grupează în evaluare barele care ating un singur separator adnotat. Pe W47, două bare ating separatorul 654 și niciuna nu include portativul cu indicele 3. Cele 13 evenimente sunt astfel tratate drept un singur interval. Pe V1, dintre 451 de relații așteptate pentru 280 de separatori atinși univoc și portativele identificate strict, apar 433, lipsesc 18 și nu apar atribuiri în plus. Alte 15 segmente nu ating un separator și unul atinge mai mulți. Acestea și separatorii fără potrivire univocă sunt în afara raportului de 433/451. Gruparea după adnotare este exclusiv de control.

### Continuitatea barelor între portative

În `score.systemBars`, `links` propune o asociere numai pentru o bară deja observată. Verificarea urmărește drumuri de cerneală prin rândurile succesive ale portativelor, inclusiv toate cele intermediare. Două brațe care continuă același rând pot distinge o muchie comună cu bara. Contactele repetate consecutive cu un singur rând reprezintă o singură trecere. Un rând exterior fără contact sau un rând interior cu o ramură fără etichetă rămâne în `uncertain`. Fără cap de notă anterior pe portativ, o prelungire poate aparține unei grupări de sistem. Pe W27, această ambiguitate este reală. O primă încercare includea și o paranteză de grupare.

Pe V1 se propun 22 de asocieri traseu–portativ. Dintre ele, 16 includ contacte incerte pe drum. După reunirea exclusiv în audit a traseelor aceluiași separator adnotat, apar 18 relații noi și nicio atribuire suplimentară greșită în lotul verificabil. Asta înseamnă 451/451 pentru cei 280 de separatori atinși univoc, față de 433/451. Rămân în afara comparației 15 segmente fără potrivire și unul cu mai multe potriviri. Gruparea muzicală a barelor duble nu este demonstrată prin această verificare.

| Rezultat pe V1 | Delimitare inițială | Cu legăturile propuse |
|---|---:|---:|
| Intervale între bare pe portativ | 381 | 403 |
| Ordonabile local | 172 | 183 |
| Blocate | 209 | 220 |
| Lectura locală corectă între opțiuni | 82 | 87 |
| Lecturi unice locale conforme | 28 | 30 |
| Evenimente în lecturi unice conforme | 143 | 156 |
| Lecturi unice locale respinse | 16 | 15 |

Pe W47, portativul cu indicele 3, traseul intermediar între barele 3 și 1 separă 13 evenimente în grupuri de 5 și 8. Ambele trec auditul ritmic local cu lectură unică. Toate cele 82 de potriviri locale anterioare se păstrează. Cu sincronizare strictă între portative, apar cinci potriviri și se pierd patru pe W27. Rezultatul inițial rămâne disponibil separat. Între barele 9 și 6 pe W27, patru portative admit 12 unități în comun. Portativul 6 admite 16 sau 20, cu 4 unități pe pătrime.

În `conflicts`, pentru fiecare grup incompatibil, se retrage temporar câte un portativ din comparație și se păstrează fiecare total comun celorlalte, împreună cu indicii variantelor care îl susțin. Diferența semnată este totalul cerut minus durata locală. Cele 9 conflicte produc 28 de cereri condiționale de reverificare. Pot exista mai multe explicații pentru același conflict. Nicio cerere nu modifică evenimentele sau duratele originale.

După generarea rezultatelor pen-beam-fringe se pot reproduce comparațiile astfel.

```sh
node integral/pen-bar-link-test.js
node integral/score-system-bars-stage.js --pen-beam-fringe
for flag in '' '--system-bars'; do
	node integral/score-local-audit.js --pen-beam-fringe $flag
	node integral/score-separator-audit.js --pen-beam-fringe $flag
done
node integral/score-system-bars-audit.js --pen-beam-fringe
```

### Pauze la intersecțiile cu rândurile portativului

Etapa `pen-rest-junction` urmărește componente conexe ale trăsăturilor libere. Rândurile rămân în graf. La fiecare contact, cele două brațe exterioare componentei trebuie să continue același rând. Se păstrează trei ipoteze structurale.

- Un cârlig cu o ramură distinctă și un traseu care continuă prin bifurcație, în contact cu rândul central, propune o pauză de optime.
- O bifurcație pe un rând, cu două capete libere locale și o a treia ramură care trece de rândul următor, propune o pauză de pătrime.
- O revenire pe același rând între două traversări ale rândurilor vecine propune tot o pauză de pătrime.

Sunt propuneri condiționale. O pauză scrisă altfel poate să nu prezinte aceste contacte. Un semn de alt tip poate avea o ramificație asemănătoare. Două capete pline de pe V1 aveau câte trei capete de traseu libere, fără continuitatea internă verificată pentru cârlig. Modelul de incidență păstrează și alegerea de a lăsa cerneala neatribuită. Analiza locală completă este condiționată de prezența tuturor evenimentelor propuse.

Pe V1, 21 de pauze de optime și 2 de pătrime corespund unor adnotări distincte pe portativele corecte. Pe W27 și W48 apare câte o pauză de pătrime, pe W37 apar 17 de optime și pe W45 încă 4 de optime. Auditul verifică fiecare muchie în masca adnotată și repetă căutarea după întreruperea fiecăreia dintre cele 80 de muchii. Cele 72 de scene sintetice variază rotirea, înclinarea și ordinea extremităților. Ele verifică și ce se întâmplă cu un traseu revendicat, cu o bară intermediară sau cu cerneala întreruptă.

Cu legăturile extinse ale barelor se trece de la 87 la 90 de intervale cu o variantă conformă din 183 ordonabile. Dintre cele 45 de intervale cu o lectură locală unică, 32 trec auditul, cu 163 de evenimente. Pe W27 și W48 apar lecturi unice conforme. Pe W37 există încă 18 lecturi locale pentru intervalul recuperat. Nicio potrivire anterioară nu dispare în comparațiile locale, paralele sau de durată constantă, cu ambele delimitări. Ipoteza de durată constantă între vecini produce acum 21 de conflicte față de 20 anterior. Durata nu se afirmă automat.

```sh
node integral/pen-rest-junction-test.js
node integral/pen-rest-junction-audit.js
node integral/score-local-audit.js --pen-rest-junction --system-bars
```

### Semne exterioare confundate cu note

Un cap și o tijă pot fi propuse și pentru cerneala unui bemol sau a unei litere. În `pen-exterior-sign` se examinează componente întregi, inclusiv pixelii maselor, păstrând portativele și toate muchiile. O componentă izolată aflată în afara portativului poate fi o notă autentică. Ipoteza de text folosește un ciclu unic cu terminații libere la două noduri distincte, sub portativ. Dacă tija și capul au portative diferite, componenta trebuie să rămână între cele două portative vecine. Ipoteza de bemol folosește o masă cu două ramuri, înaintea următorului cap pe aceeași treaptă, fără bară intermediară.

În ambele cazuri, modelul ritmic curent este condiționat de lectura semnului ca eveniment nemuzical în sensul duratei. Ipoteza de notă rămâne în istoricul semnalului și în `score.retired`, cu opțiunile ritmice anterioare. Textul și natura indicației dinamice nu sunt transcrise. Legătura propusă pentru bemol păstrează alternativa neatribuită. Nu se modifică automat înălțimea.

Pe V1, un bemol de pe W05 și patru componente de text de pe W45 și W48 explică cinci perechi false. Evaluarea prin segment trece de la 206 la 201 capete false și de la 192 la 187 tije false. Evaluarea prin traseu trece de la 187 la 182 tije false. Identitățile tuturor capetelor și tijelor potrivite rămân aceleași în cele două comparații. Cele 48 de scene sintetice verifică și cazuri negative. 23 de întreruperi ale muchiilor blochează propunerile corespunzătoare.

În varianta cu bare extinse, 91 din 183 de intervale ordonabile au lectura adnotată printre opțiuni. Dintre cele 45 de intervale cu lectură locală unică, 33 sunt conforme, cu 172 de evenimente. Intervalul recuperat pe W45 cuprinde nouă evenimente. Nicio potrivire anterioară nu dispare sub cele trei ipoteze de durată, cu ambele delimitări. Pe W05 asocierea dintre bemolul 530 și capul 156 este corectă. Un alt cap, 171 în adnotare, apare gol în interpretarea vizuală și plin în propunerea ritmică. Auditul continuă să respingă intervalul.

```sh
node integral/pen-exterior-sign-test.js
node integral/pen-exterior-sign-audit.js
node integral/score-local-audit.js --pen-exterior-sign --system-bars
```

### Umplerea capului impusă de o altă tijă

Etapa `pen-beam-witness` urmărește câte un drum continuu prin tija disputată, grinda comună și o altă tijă cu capete pline. Fiecare segment are suport în imagine, iar muchiile celor trei porțiuni sunt distincte. Un capăt liber care depășește intersecția sau o legătură peste hârtie albă pot împiedica demonstrația.

În `score-beam-witness`, ecuația tijei vecine este rezolvată separat. Ecuația tijei disputate, umplerea ei și sincronizarea măsurilor nu participă la această demonstrație. Se verifică existența unei soluții și faptul că toate alegerile admise de ecuația vecină impun grinda și nu omit tija disputată. Condiția trebuie îndeplinită atât în modelul strict cât și în modelul cu legături deschise. Se verifică și existența unei soluții comune de incidență fără deficit de legături la tija analizată. Interpretarea rămâne condiționată de identitatea grupului și de convenția de notație pentru note cu grindă. Forma observată inițial se păstrează în istoric. Durata rămâne neatribuită în graf.

Dintre 31 de capete goale cu o singură tijă asociată cu grinzi și cu punctul de atașare disponibil, 12 au un drum candidat și 11 trec testul matematic. Pe W05 sunt 8 corecții, pe W40 sunt 2 și pe W45 una. Toate 11 corespund unor capete pline. Cele 16 drumuri folosite au fost verificate prin relațiile de referință cap–tijă și grindă comună și prin suprapunerea fiecărei muchii a punții cu masca grinzii. Cele 113 probe cu câte o muchie întreruptă invalidează fiecare dovada respectivă.

În inventarul mai larg al capetelor pline potrivite, numărul celor citite greșit ca goale scade de la 35 la 24. Alte 367 păstrează ambele interpretări. Pe W05, între barele 25 și 23 ale portativului 4, cele șase evenimente trec acum verificarea locală. Cu barele extinse, 92 din 183 de intervale ordonabile au lectura adnotată printre opțiuni. Dintre cele 45 de intervale cu lectură locală unică, 34 sunt conforme, cu 178 de evenimente. Nicio potrivire anterioară nu dispare sub cele trei ipoteze de durată și cele două delimitări. Evaluarea locală nu certifică înălțimea și toate semnele partiturii.

```sh
node integral/score-beam-witness-test.js
node integral/score-beam-witness-audit.js
node integral/score-local-audit.js --pen-beam-witness --system-bars
```

### Capete ambigue în același grup cu grindă

În `pen-group-fill`, ambele tije pot avea capete cu umplere ambiguă. Verificarea cere un drum continuu prin grindă și legături reciproce. Se rezolvă ecuațiile de incidență în variantele strictă și relaxată, apoi se repetă fără observațiile de umplere ale întregii pagini. În toate patru, tija vecină trebuie să impună grinda prin propria ecuație. Toate propunerile se calculează înainte de aplicare. Se păstrează starea anterioară și durata rămâne deschisă.

Pe V1, 52 de capete de pe 50 de tije trec condiționat la plin. Toate cele 52 au umplerea și legătura cu tija confirmate. Dintre capetele adnotate pline deja localizate, 315 rămân ambigue față de 367 anterior. Cele 24 citite ca goale constituie o problemă separată.

Dintre 77 de trasee, 72 au confirmarea tuturor legăturilor cu tijele și a unei grinzi comune a cărei mască intersectează fiecare muchie a punții. Aceste trasee acoperă 47 dintre cele 52 de capete. Pe W04 lipsește confirmarea unui proprietar, pe W43 două trasee nu au o grindă de referință comună tuturor capetelor, iar pe W47 două trasee nu trec verificarea printr-o singură mască. Adnotările sunt utilizate exclusiv în audit.

Nu se modifică localizările, cele 360 de grupuri complete structural din 471 sau cele 34 de intervale cu lectură locală unică verificată. Toate potrivirile anterioare se păstrează pentru ambele delimitări și cele trei modele de durată.

```sh
node integral/score-beam-witness-test.js
node integral/score-group-fill-audit.js
```

### Continuarea unei grinzi până la o tijă neatribuită

Etapa `pen-beam-splice` urmărește o muchie a grinzii de la tija ancoră până la o altă tijă. Acceptă și o continuare printr-o trăsătură comună cu grinda la un capăt și cu tija la celălalt. Verifică cerneala pe întregul traseu și respinge propunerile concurente. Contactul geometric poate aparține altei trăsături. Graful strict rămâne identic. În modelul deschis, o singură continuare propusă poate activa cel mult una dintre grinzile cu același ansamblu de tije. Ecuația tijei păstrează alternativa fără contact și marchează datoria de verificare prin `unlinked`.

Pe W45, continuarea trece prin patru muchii și duce la o lectură de 24 în loc de 28 de unități interne. Pe W47, traseul direct indică grinda 49, însă referința atribuie nota grinzii 48. Atribuirile alternative dau ambele durata totală 34. Rămâne posibil și totalul 38 fără contact. Atribuirea fizică și durata sunt probleme distincte.

Cu delimitarea extinsă, lectura de referință apare în 94 din 183 de intervale ordonabile, față de 92. Cele două intervale cu șase și respectiv douăsprezece evenimente ies din categoria lecturilor unice eronate, care scade de la 11 la 9. Dintre cele 43 de lecturi unice rămase, 34 sunt confirmate. Modelul paralel trece de la 84 la 86 de potriviri și cel uniform de la 45 la 46. Auditul compară individual potrivirile înainte și după etapă, pentru ambele delimitări. Inventarul fizic este neschimbat. Dintre cele 1930 de observații de control disponibile fără steag, zero sunt excluse.

Auditul delimitărilor a detectat o schimbare a identificatorului barei pe W47. Traseele 3 și 4 sunt cele două trăsături ale separatorului adnotat 653. Diferența brută rămâne în raport. O substituție cere o corespondență unică între intervale pe același portativ, același separator de referință pentru fiecare bară schimbată și egalitate exactă a evenimentelor, variabilelor, tuturor opțiunilor și lecturilor ordonate. Identitatea separatorului este verificată exclusiv în audit.

```sh
node integral/pen-beam-splice-test.js
node integral/pen-beam-splice-audit.js
node integral/score-system-bars-audit.js --pen-beam-splice
```

### Grindă suprapusă cu portativul și întreruptă la tijă

În `pen-beam-row-gap`, o trăsătură comună cu un rând al portativului leagă două capete de tijă și continuă prin aceeași joncțiune până la o schimbare de trăsătură pe rând. Tija următoare are un capăt liber sau ramuri terminale. Eșantioanele dintre capăt și schimbarea de trăsătură arată un singur gol. Se păstrează golul și varianta fără legătură. Eliminarea cernelii de pe oricare segment sau umplerea golului retrage propunerea.

Pe W47, portativul 2, intervalul 5–4 are cinci evenimente și primește alternativa de 32 de unități în plus față de 36. Ambele segmente ating masca grinzii 416. Alternativa de 32 este cea adnotată. Numărul lecturilor locale unice greșite scade de la 9 la 8. Pe același manuscris, cele două variante de 34 și 38 de pe portativul 3 din etapa anterioară rămân deschise.

### Componente exterioare cu cicluri independente

În `pen-exterior-cycles` se contractă conceptual porturile unei singure mase într-un nod. Componenta conexă din afara portativului trebuie să păstreze cel puțin două cicluri independente. Acestea sugerează un semn compus. Nu determină dacă este literă sau alterație. Se păstrează cerneala, graful și lectura inițială de notă, inclusiv alternativele de punct și umplere din `score.retired`. Excluderea semnului din suma duratelor este condiționată.

Auditul identifică patru fragmente de text, un becar și un diez. Cele șase perechi false cap–tijă nu mai intră în inventarul activ. Prin segment, capetele false scad de la 201 la 195 și tijele false de la 187 la 181. Prin traseu acestea din urmă scad de la 182 la 176. Două puncte false dispar, iar toate cele 167 de puncte găsite își păstrează identitatea. Nicio potrivire anterioară nu se pierde. Cele 45 de probe de întrerupere individuală retrag fiecare propunerea afectată.

Pe W45, durata de 24 a intervalului 5–8 de pe portativul 1 impune 24 în loc de 28 și în intervalul 8–10, sub ipoteza măsurilor complete cu durată constantă. Ambele lecturi corespund adnotărilor. Cu bare extinse, lectura de referință apare în 96 din 183 de intervale ordonabile. Dintre cele 44 cu lectură locală unică, 35 corespund referinței, cu 184 de evenimente. Modelul uniform are 20 de lecturi unice corecte din 33, față de 18 din 32 înaintea acestor două etape.

**Conflict nou de unicitate locală pe W37.** În intervalul 20–19 de pe portativul 2, retragerea textului lasă o singură lectură locală, greșită. Tija 22 este asociată unui cap gol fals, lipsesc capetele 312 și 362 și pauza 365. Totalul 28 este incompatibil cu ambele variante vecine 16 și 20. Modelul uniform semnalează conflictul. Rămân astfel nouă intervale locale unice greșite, la fel de multe ca înaintea ambelor etape. Unicitatea locală nu autorizează exportul.

```sh
node integral/pen-beam-row-gap-test.js
node integral/pen-beam-fringe-audit.js --row-gap
node integral/pen-exterior-sign-test.js
node integral/pen-exterior-sign-audit.js --cycles
```

### Capătul opus al tijei

`node integral/pen-unmatched-flags-audit.js --pen-exterior-cycles` inventariază tijele potrivite prin traseu ale căror capete propuse nu au nicio potrivire. Dintre proprietarii de referință ai acestor tije, 16 au grindă, 11 au steag, iar 8 nu au nici unul dintre aceste semne. Dintre cei 11 cu steag, unul are capul deja localizat în altă parte pe W07. În șapte cazuri, sensul tijei atribuit de motor este opus celui din clasa steagului adnotat. Patru dintre acestea au un cap propus gol. Pe W37, tijele 22 și 26 au ambele acest tip de contradicție. Proprietarii adnotați sunt capetele pline 362 și 337 cu steag de optime. În ambele cazuri există o întrerupere a traseului spre cap. Auditul folosește adnotările separat de motor și nu inversează automat tije.

### Capătul tijei care poartă steagul

`pen-flag-polarity` examinează o masă comună cu două ramuri distincte, tija și o trăsătură încă neatribuită. Ambele au un contact cu același rând al portativului. Traseele redundante până la același nod al masei sunt acceptate doar dacă o singură ramură continuă tija. La celălalt capăt se urmărește o continuare unică până la întâlnirea cu rândul, dacă există. Se resping ramurile concurente și trăsăturile deja atribuite. Ipoteza inițială, cu legătura și semnalele sale, rămâne în istoricul fiecărei inversări. Poziția muzicală și durata rămân deschise.

Pe 15 pagini V1, dintre cele șapte cazuri cu sens invers au rămas două pe W37. Cele cinci capete repoziționate sunt în măștile adnotate și au relația cu tija și toate nivelurile steagurilor confirmate prin traseul de cerneală. W07 are două corecții, dintre care una cu două steaguri. W40, W43 și W47 au câte una. Pe W07 evaluarea tijei doar prin segment nu confirmă proprietarul capului mic cu două steaguri. Ipotezele au trecut 96 de transformări sintetice. În 22 de probe de întrerupere individuală a cernelii, fiecare propunere afectată a dispărut.

| Element | Înainte | Acum |
|---|---:|---:|
| Capete principale | 2398 | 2400 |
| Capete mici | 12 | 15 |
| Capete false | 195 | 190 |
| Steaguri | 185 | 191 |
| Steaguri false | 76 | 75 |
| Legături cap–tijă principale prin traseu | 2387 | 2389 |
| Tije cu steag și lectură adnotată disponibilă | 155 | 160 |

Prin traseu, toate cele 191 de steaguri potrivite au proprietarul și nivelul corecte. Prin segment, 187 au proprietarul confirmat. Nicio opțiune ritmică anterioară verificată nu dispare. Dintre cele 183 de intervale ordonabile cu delimitări extinse, 96 păstrează o lectură corectă și 35 au o lectură locală unică verificată. Etapa nu rezolvă o măsură nouă.

```sh
node integral/pen-flag-polarity-test.js
node integral/pen-flag-polarity-audit.js
node integral/pen-unmatched-flags-audit.js --pen-flag-polarity
```

### Steaguri închise de portativ, cu un gol spre cap

În `pen-flag-row-return`, un traseu al tijei se întoarce la un rând al portativului și formează o buclă cu acesta. La celălalt capăt se păstrează o ipoteză de legătură peste hârtie între tijă și o componentă neatribuită. Se examinează legături între rânduri consecutive și ramificații izolate, între evenimentele vecine. La competiție se propune numai componenta a cărei proiecție precedă integral toate celelalte în sensul căutării. Ordinea este o condiție a propunerii și nu certifică identitatea muzicală. Punctele de hârtie, celelalte centre posibile, legătura anterioară și proprietățile capului inițial rămân în istoric. Nicio trăsătură nu este desenată în gol.

Pe W37 sunt confirmate în referință tripletele cap–tijă–steag 362–360–351 și 337–332–343. Pe V1, dintre cele șapte cazuri de sens inversat din inventarul inițial nu mai rămâne niciunul. Cele 96 de teste sintetice verifică deformări și rotații, căutări cu sau fără prelungire, contacte revendicate și închiderea golului. Cele 14 întreruperi separate ale traseelor de cerneală retrag propunerea corespunzătoare.

Acoperirea crește de la 2400 la 2402 capete principale și de la 191 la 193 steaguri. Capetele false scad de la 190 la 188. Rămân 75 de steaguri false. Dintre cele 221 de tije de referință cu steag, 162 au acum opțiunea ritmică corectă și toate o păstrează. Nicio potrivire anterioară nu dispare în cele două delimitări și trei modele locale.

Pe W37, portativul 2, intervalele 16–15 și 20–19 au acum mai multe lecturi, toate încă incomplete. Numărul de intervale cu o singură lectură locală greșită scade de la 9 la 7, fără creșterea numărului celor confirmate. Modelul uniform permite acum totaluri comune între 20–19 și 19–18, deși lipsesc evenimente. Egalitatea duratelor nu demonstrează completitudinea.

```sh
node integral/pen-flag-row-return-test.js
node integral/pen-flag-polarity-audit.js --row-return
node integral/pen-unmatched-flags-audit.js --pen-flag-row-return
```

### Pauză și notă cu cerneală comună pe rândurile portativului

Etapa `pen-row-voices` testează două situații. O pauză de optime poate avea trei ramuri libere și o continuare a rândului prin aceeași joncțiune. Prima încercare, bazată exclusiv pe ramificare și poziție, includea două capete pline. În varianta păstrată, trăsăturile interioare ale celor trei brațe trebuie să fie distincte. Identitatea de pauză rămâne ipotetică, cu o alternativă neatribuită. În a doua situație, o tijă candidată continuă dincolo de bifurcație și ramura laterală traversează rândul printr-un alt nod, chiar dacă poartă și eticheta rândului. O singură masă izolată se află între evenimentele vecine, de partea opusă steagului. Motorul păstrează golul fizic dintre masa propusă și tijă.

Pe W37 se confirmă pauza 365, capul 312, tija 358 și steagul 352. În intervalul 20–19 al portativului 2, una dintre cele nouă lecturi locale reproduce cele cinci evenimente adnotate, două pauze de optime, o optime, o pătrime și o optime. Totalul de 24 de unități interne nu coincide cu 16 sau 20 din intervalul următor, în care lipsesc încă o pauză și o notă. Egalizarea măsurilor nu oferă încă o soluție.

Pe V1, modelul local cu bare extinse trece de la 96 la 97 de intervale cu lectura de referință disponibilă din 183 ordonabile. Cele 35 de lecturi unice confirmate rămân neschimbate. Auditul individual păstrează toate potrivirile anterioare în cele șase comparații. Se adaugă un cap principal, o tijă și un steag fără creșterea numărului de detecții false. Cele 24 de scene sintetice verifică cele două structuri împreună. În nouă probe pe V1, întreruperea unei muchii retrage propunerea asociată.

```sh
node integral/pen-row-voices-test.js
node integral/pen-row-voices-audit.js
```

## Etapa 124 · Revenirea unei ramuri la rândul traversat

În `pen-row-echo`, o trăsătură continuă trece printr-o bifurcație înainte de capătul liber. Ramura laterală întâlnește rândul traversat înaintea bifurcației. În sensul opus, între reperele deja găsite pe portativ, motorul caută o singură ramificație liberă cu trei brațe pe același traseu și două contacte cu același rând. Păstrează explicit hârtia dintre cele două componente. Separat, o ramificație cu patru capete libere legată direct pe rând de o pauză de optime primește și ipoteza de pauză. Ordinea și incidența generează propuneri. Umplerea, prezența steagului și atribuirea pauzei rămân deschise.

Pe toate cele 15 pagini, doar W37 produce propuneri. Ambele note cu tije și steaguri și pauza corespund adnotărilor. Detecțiile false rămân la 188 pentru capete, 181 pentru tije prin segment și 75 pentru steaguri. Auditul verifică proprietarii, măștile, păstrarea opțiunilor anterioare și dispariția propunerii la 20 de întreruperi. Cele 24 de scene sintetice variază rotația, înclinarea și sensul de parcurgere.

Cu delimitările extinse, lectura de referință devine disponibilă în 99 din 183 de intervale ordonabile, față de 97. Câștigurile locale sunt 16–15 și 19–18 pe portativul 2 din W37. Cu durată uniformă câștigurile sunt 20–19 și 19–18. Toate cele șase comparații păstrează potrivirile anterioare. Rămân 42 de lecturi locale unice, dintre care 35 confirmate cu 184 de evenimente.

**Contraexemplu pentru durata uniformă.** Pe același portativ, 36–17 admite totalurile 20, 24 și 32, iar 17–16 admite 28, 32, 36 și 40. Intersecția impune 32 inclusiv în 16–15, unde lectura adnotată are 24. În 36–17 lipsesc două pauze și un steag. În 17–16, tija 23 și capul 11 se suprapun peste becarul 367, iar grupul 304–330–344 lipsește. Aceste identificatoare servesc exclusiv diagnosticului. O singură soluție sub ipoteza inventarului complet poate fi falsă. Rezultatul rămâne condițional.

```sh
node integral/pen-row-echo-test.js
node integral/pen-row-voices-audit.js --echo
```

## Etapa 125 · Bucle închise prin cerneală comună

În `pen-row-loop`, un traseu de pe rând se întoarce printr-o bifurcație la alt port al aceleiași mase. Două prelungiri libere ajung de părți opuse ale rândului. Dacă există un singur cap următor în aceeași măsură, motorul propune o legătură cu un becar. Păstrează în istoric întreaga alternativă de notă și opțiunile ritmice ale acesteia. Citirea becarului este o ipoteză explicită în modelul ritmic. Legătura nu stabilește automat înălțimea redată.

Separat, o tijă și ramura ei laterală formează o buclă printr-o porțiune de rând. La capătul opus există o singură ramificație liberă cu patru brațe pe același traseu și o masă incidentă între reperele de pe portativ. Motorul păstrează golul de hârtie, umplerea incertă și alternativele cu și fără steag. Aceste configurații sunt condiții de propunere, fără a exclude scriituri cu altă topologie.

Pe V1 se schimbă doar W37. Adnotările confirmă becarul 367 înaintea capului 294 și grupul 304–330–344. Dispar un cap fals și o tijă falsă. Auditul verifică separat legăturile anterioare prin segment și traseu, păstrarea alternativelor, 17 întreruperi ale suportului și 24 de scene sintetice cu rotații, înclinări și inversări de muchii.

Cu bare extinse, lectura de referință este disponibilă în 100 din 183 de intervale ordonabile. Se adaugă 17–16 pe portativul 2 din W37. Ipoteza duratei uniforme recuperează 17–16 și 16–15 fără pierderi în cele șase comparații. În grupul 36–17–16–15 rămân posibile 24 și 32, față de 32 înainte. În 36–17, 24 este încă o coincidență numerică obținută cu evenimente greșite. Cele 35 de lecturi locale unice confirmate din 42 rămân neschimbate.

```sh
node integral/pen-row-loop-test.js
node integral/pen-row-voices-audit.js --loop
```

## Etapa 126 · Pauze consecutive și revenirea unui steag desprins

În `pen-rest-twins`, două semne succesive au fiecare trei capete libere. Două continuă prin aceeași joncțiune, iar al treilea ajunge la o joncțiune adiacentă pe același rând. Muchia dintre joncțiuni poate aparține simultan portativului și semnului. Pentru ultima pauză din grup, următoarea traversare a rândului poate conduce la o tijă. Motorul caută o bifurcație liberă care continuă pe rândul vecin, în sensul capătului liber al tijei, înainte de următorul reper. Păstrează întreruperea de cerneală și opțiunile fără semn. Toate propunerile sunt condiționale.

Pe V1 se schimbă numai W37. Măștile confirmă pauzele 219, 220, 239, 240 și steagul 76 pentru capul 16 și tija 259. Ambele evaluări ale tijelor păstrează proprietarii anteriori. Steagurile recuperate cresc de la 197 la 198, cu 75 de detecții false. Cele 24 de scene sintetice verifică rotația, înclinarea, sensul de parcurgere, ruperea legăturii dintre pauze și o tijă deja legată de grindă. Pe V1, 20 de întreruperi retrag propunerea asociată.

Cu bare extinse, lectura de referință este disponibilă în 101 din 183 de intervale ordonabile. Se adaugă 36–17 pe portativul 2 din W37 în toate cele șase comparații. Nicio lectură verificată anterior nu se pierde. Cele 35 de lecturi locale unice confirmate din 42 rămân neschimbate. În 36–17, 24 este acum realizabil cu cele cinci evenimente corecte. În grupul 36–17–16–15 sunt compatibile și totalurile 28, 32, 36 și 40. Mai multe variante valide de inventar pot lărgi domeniul duratelor. Intervalul 15–20 rămâne blocat de alternativa dintre o notă și un steag.

La prima integrare am reutilizat accidental numele etapei `pen-row-pair`. Am restaurat codul din versiunea anterioară și am regenerat separat datele intermediare cu `sh integral/pen-row-pair.sh`. Verificarea numelor duplicate și a predecesorului rulează înaintea scrierii rezultatelor noii etape. Verificarea directă din PNG compară acum și cele două grafuri intermediare `pen-row-pair` și `pen-row-loop`.

```sh
node integral/pen-rest-twins-test.js
node integral/pen-row-voices-audit.js --twins
```

### Ipoteză respinsă în intervalul 15–20

Am examinat tijele fără grinzi cu exact două capete atribuite exclusiv aceleiași tije pe același portativ, ale căror centre coincid cu centrele a două mase distincte. Douăsprezece perechi de mase au un nod comun. În 11 cazuri pe W40 și W46, centrele corespund unor capete pline reale. Separarea unei alterații pe baza nodului comun ar produce regresii. Pe W37, ambele centre aparțin bemolului 328. Numai aici masele împart și o muchie între două alte noduri. Este o observație pe lotul de dezvoltare, insuficientă pentru a demonstra identitatea muzicală. Etapa 126 păstrează în acest caz atribuirea anterioară.

## Etapa 127 · Bemolul și o alternativă de steag

În `pen-flat-ports`, cele două mase împart o joncțiune cu tija și o muchie separată, cu ambele capete incidente ambelor mase. Cerneala precedă un singur cap următor din măsură. Motorul propune o legătură cu un bemol și păstrează întreaga alternativă de acord în istoric. Separat, o bifurcație cu trei capete libere are aceeași distribuție a ramurilor față de rând ca o pauză de optime adiacentă. Pauza propusă păstrează opțiunea neatribuită.

Pe W37, adnotările confirmă bemolul 328 asociat capului 339 și pauza 346. Pe cele 15 pagini, capetele false scad de la 187 la 185 și tijele false de la 180 la 179 prin segment, respectiv de la 175 la 174 prin traseu. Toate potrivirile anterioare se păstrează. Testul sintetic variază rotația, înclinarea și sensul de parcurgere în 24 de scene. Separat, șapte întreruperi ale suportului pe V1 retrag propunerea corespunzătoare.

### Verificare condițională

Modelul de bază păstrează 101 intervale cu lectura corectă disponibilă din 183 ordonabile cu bare extinse. În ramura separată `flagTrial`, o alternativă între notă și steag poate fi explorată dacă există o singură atribuire de steag, fără tije concurente, în interiorul acelorași bare. Tija trebuie să admită nivelul indicat. Alte conflicte rămân deschise. W38 are două propuneri de niveluri diferite pe aceeași tijă și a fost exclus din această ipoteză după ce auditul a găsit concurența. Nicio opțiune din modelul de bază nu este eliminată.

Pe V1, cele trei atribuiri explorate corespund proprietarilor și nivelurilor din adnotări. Ramura condițională permite ordonarea a 185 de intervale din 403. Dintre ele, 102 admit lectura adnotată. Rămân 42 de lecturi locale unice, dintre care 35 confirmate cu 184 de evenimente. Nu se pierde nicio potrivire anterioară în evaluarea locală, paralelă sau uniformă.

- Pe W37, portativul 2, intervalul 15–20 admite acum lectura adnotată cu cinci evenimente. Toate cele șase intervale consecutive admit secvența ritmică de referință. Durata uniformă lasă totalurile 24 și 28. În intervalul nou, acestea corespund secvențelor (4, 4, 4, 8, 4) și (4, 4, 8, 8, 4). Doar prima corespunde adnotărilor. Rezultatul nu certifică înălțimile și toate semnele.
- Pe W45, portativul 0, intervalul 3–4 are 12 lecturi locale, toate incompatibile cu referința. Cele opt capete și pauza finală 444 sunt prezente. Pauza inițială 443 lipsește.

```sh
node integral/pen-flat-ports-test.js
node integral/pen-row-voices-audit.js --ports
node integral/score-flag-trial-test.js
node integral/score-local-audit.js --pen-flat-ports --system-bars --flag-trial
node integral/score-flag-trial-audit.js --pen-flat-ports
```

## Etapa 128 · Pauză cu extremitate bifurcată și semn exterior pe W45

În `pen-rest-split-tip`, o trăsătură continuă traversează un rând între două bifurcații. La prima, brațul lateral aparține unui traseu diferit. La cealaltă, ambele extremități libere continuă pe același traseu. Propunerea de pauză păstrează alternativa neatribuită. Într-un alt grup, rândul exterior traversează o masă printr-o pereche de porturi distinctă de continuarea presupusei tije. Celelalte ramuri se termină liber în exteriorul portativului. Motorul păstrează aici ipotezele de dinamică, text, notă și urmă neatribuită. Nu atribuie o intensitate de redare.

Pe W45, adnotările confirmă pauza de optime 443 și indicația dinamică 870. Pe cele 15 pagini dispar un cap fals și o tijă falsă. Ambele evaluări ale tijelor păstrează toate potrivirile anterioare. Testul sintetic acoperă 24 de rotații, înclinări și inversări de muchii. Cele 13 probe de întrerupere a cernelii retrag propunerea corespunzătoare. Cele 1931 de observații de control fără steag și 167 de lecturi disponibile cu steag rămân accesibile.

- Cu bare extinse, intervalul 2–0 de pe portativul 0 intră între cele cu lectură locală corectă disponibilă. Totalul trece de la 101 la 102 din 183 ordonabile.
- În analiza condiționată de ipoteza de steag se adaugă și 3–4. Totalul crește de la 102 la 104 din 185. Față de etapa 127, toate potrivirile locale, paralele și uniforme se păstrează. Cele 35 de lecturi unice confirmate din 42 rămân neschimbate.
- Pe W45, 2–0 admite opt lecturi locale, iar 3–4 admite douăsprezece. Duratele de referință însumate în ordinea adnotată sunt 28 și 32 de unități. Condiția unei durate uniforme între toate intervalele exclude aceste lecturi. Datele nu demonstrează singure cauza diferenței sau metrul.

În 1–2 pe același portativ, două capete suplimentare se suprapun peste tije. O probă pe V1 a găsit șapte grupuri în care unul dintre capete folosește exclusiv trasee de tijă sau rând și celălalt conține o muchie internă independentă. Patru dintre grupuri au ambele capete confirmate. Această proprietate singură ar elimina acorduri reale și nu este folosită pentru retrageri.

```sh
node integral/pen-rest-split-tip-test.js
node integral/pen-row-voices-audit.js --split-tip
node integral/score-local-audit.js --pen-rest-split-tip --system-bars --flag-trial
node integral/score-flag-trial-audit.js --pen-rest-split-tip
```

## Etapa 129 · Intersecții care apar drept capete suplimentare

În `pen-row-incidence`, motorul urmărește o tijă continuă până la o masă cu cerneală internă independentă de tijă și de portativ. Sunt propuse două interpretări de intersecție. În prima, o buclă a rândului și tijei este incidentă în punctul prin care tija continuă spre masă. În a doua, un capăt întâlnește o masă cu o singură intrare de tijă și o pereche de porturi prin care continuă rândul. Capătul opus are propria masă independentă. Motorul păstrează în istoric acordul, legăturile și toate duratele alternative în `priorChord`. În modelul local, `shared-row-as-intersection` face explicită ipoteza aleasă.

Pe W45 dispar două capete false, iar pe W46 unul. La fiecare punct retras, masca de referință confirmă o tijă. Evaluările prin segment și traseu păstrează toate potrivirile de capete, tije, grinzi, steaguri, puncte, bare și linii suplimentare. Nu s-au modificat cele patru acorduri reale din grupul de control al etapei 128. Cele 48 de scene sintetice verifică ambele configurații cu rotații, înclinări și inversări de muchii. Cele 23 de întreruperi ale suportului pe V1 retrag propunerea asociată.

Pe W45, portativul 0, intervalul 1–2 are acum o singură lectură locală, cu toate cele cinci evenimente confirmate. Modelul cu bare extinse trece la 103 lecturi corecte disponibile din 183 de intervale ordonabile. În ramura de steag sunt 105 din 185. În ambele, 36 dintre cele 43 de lecturi locale unice sunt confirmate, cu 189 de evenimente. Nu se pierde nicio potrivire anterioară în cele nouă comparații. Aceste măsurători privesc ritmul și inventarul local. Nu certifică înălțimea notelor sau redarea completă.

### Diagnosticul intervalelor rămase

În ramura de steag, 80 de intervale ordonabile nu trec verificarea completă. În 44 dintre ele există cel puțin un eveniment pentru care niciuna dintre opțiunile din secvențele generate nu corespunde referinței. Sunt 67 de asemenea evenimente. Celelalte 36 pot avea evenimente lipsă, alegeri incompatibile între ele sau limite neverificate. Opt dintre cele 80 trec comparația inițială a secvențelor, dar eșuează la controlul suplimentar al limitelor și duratelor. Pe W21, pentru portativele 3 și 4, limita stângă din 4–3 se suprapune peste bara 554, legată în referință de grupările 599 și 601, fără un `measureSeparator` corespunzător. Cele două intervale rămân în afara totalului strict.

```sh
node integral/pen-row-incidence-test.js
node integral/pen-row-incidence-audit.js
node integral/score-flag-trial-audit.js --pen-row-incidence
node integral/score-event-gaps-audit.js --pen-row-incidence
```

### Punct după un cap pe linie suplimentară

Etapa 130 păstrează ambele durate când există o singură masă de cerneală liberă după cap și după extremitatea liberă a liniei suplimentare, înaintea următoarei note sau bare. Acoperirea comună în reperul portativului limitează căutarea. Poziția singură nu demonstrează identitatea punctului. Două semne concurente sau o bară interpusă opresc această propunere.

Pe cele 15 pagini apare o singură asociere nouă, verificată pe W47 între capul 37, tija 178 și punctul 487 din adnotare. Pentru cele nouă evenimente de pe primul portativ între barele interne 2 și 1, niciuna dintre cele 32 de lecturi locale anterioare nu corespundea. Acum una dintre cele 64 corespunde. După sincronizare rămân 12 alternative, inclusiv cea adnotată. Nu există o alegere unică demonstrată.

Totalul ajunge la 168/212 puncte cu 15 detecții false. Cu bare de sistem, 104/183 intervale ordonabile admit referința. Cu ipoteza suplimentară de steag sunt 106/185. În ambele cazuri 36 dintre cele 43 de lecturi locale unice trec verificarea strictă, însumând 189 de evenimente. Alte șapte lecturi unice arată riscul de a trata un set incomplet de alternative drept dovadă.

Controlul independent al adnotărilor găsește 209 măști distincte pentru 212 puncte. Pe W38 perechile 400/498 și 401/500 au aceiași pixeli și același proprietar în fiecare pereche. Pe W48 apare același fenomen la 524/557. Dublarea în fișier nu demonstrează existența a două puncte muzicale. Evaluarea păstrează toate cele 212 de adnotări.

```sh
node integral/pen-dot-exterior-test.js
node integral/pen-dot-exterior-audit.js
node integral/score-duplicate-marks-audit.js
node integral/score-flag-trial-audit.js --pen-dot-exterior
node integral/score-event-gaps-audit.js --pen-dot-exterior
```

### Două extensii ale acordurilor dincolo de portativ

Etapele 131 și 132 pleacă de la o tijă care are deja un cap. Prima urmărește două cicluri consecutive cu ramuri distincte și o bifurcație terminală. A doua pornește din masa capului, traversează două linii cu capete libere și urmărește ramurile de pe aceeași parte a traseului. Ambele păstrează imaginea, lectura anterioară și ipoteza concurentă de acord. Înălțimea, umplerea și durata noilor capete rămân nedeterminate.

Pe W43 prima variantă recuperează capetele 139 și 140 ale tijei 481, a doua capetele 81 și 82 ale tijei 384. Numerele provin exclusiv din verificarea ulterioară. În ambele evaluări ale tijelor, punctele propuse se află în măștile corecte, cu aceleași legături ca în adnotări. Celelalte 14 grafuri rămân identice la fiecare etapă. Întreruperea pe rând a celor 18 trasee testate retrage propunerile corespunzătoare. Cele 48 de scene sintetice verifică rotații, deformări și inversări ale ordinii punctelor.

Bilanțul strict pe V1 este 2410/2542 capete principale și 2396/2540 legături cap–tijă prin segment. Rămân 181 detecții false de cap. Cele nouă comparații ritmice pe fiecare etapă nu pierd și nu câștigă intervale cu lectura adnotată disponibilă. Rămân 36 de lecturi locale unice verificate în modelul cu bare de sistem.

### Cauzele celor 132 de omisiuni rămase

În evaluarea prin segment, 56 de capete au tija de referință fără corespondent, iar 11 nu au legătură cu o tijă în referință, inclusiv 10 note întregi. Alte 33 au o tijă cu cel puțin un alt cap potrivit corect. Dintre cele 32 rămase, opt au tije detectate fără cap atașat, iar 24 au numai capete fără corespondent. Două omisiuni pot avea aceeași tijă și același cap fals.

În cinci din ultimele 24 de cazuri, capătul numit liber de motor cade în masca notei lipsă. Toate cinci au o ipoteză de steag. În referință trei au grinzi, iar celelalte două prezintă linii suplimentare sau alte semne învecinate. Acest diagnostic nu permite inversarea automată a tijei. Trebuie verificate separat ambele extremități și relațiile cu grupul.

```sh
node integral/pen-chord-loops-test.js
node integral/pen-chord-arms-test.js
node integral/pen-chord-extension-audit.js pen-chord-loops
node integral/pen-chord-extension-audit.js pen-chord-arms
node integral/pen-chord-gaps-audit.js
```

### Sensul tijelor și apartenența la grup

Etapele 133–138 reexaminează cele două extremități ale tijei. Pe V1, cele cinci inversări identificate în diagnosticul anterior sunt confirmate separat prin segment și prin traseul de cerneală. Identificatorii de mai jos provin din evaluare. Detectorul citește doar graful și imaginea.

| Pagina | Cap | Tijă | Dovada folosită și controlul independent |
|---|---:|---:|---|
| W05 | 20 | 239 | Două trasee distincte prin aceleași intersecții aparțin portativului și grinzii 440. Toate cele trei capete ale grupului au aceeași grindă. |
| W43 | 129 | 474 | Grinda 501 ajunge în masa traversată de portativ. Ramura liberă spre grup corespunde grinzii secundare 502. |
| W43 | 152 | 517 | La capătul opus ramurilor care continuă tija, un rând și două brațe libere traversează același nod. Un capăt calculat cade în afara cernelii. Verificarea folosește unicul pixel al nodului terminal. |
| W07 | 78 | 291 | Liniile suplimentare 531 și 532 traversează o masă comună. Atribuirea la portativul 720 se verifică independent. Ambele portative rămân marcate drept ambigue în intervalul afectat. |
| W07 | 40 | 236 | Două fragmente ale aceleiași tije aveau drept cap o porțiune din grindă. Două trasee către o tijă vecină confirmă grinzile 411 și 412. O ramură liberă cu suport continuu în imagine corespunde grinzii parțiale 410. |

Pe W07 tija 236 are acum o singură reprezentare. Dispare o dublură, iar numărul tijelor de referință găsite rămâne egal. Evaluatorul consemnează o nepotrivire suplimentară cu inventarul istoric (348 față de 347), deoarece fragmentul intern 38 a fost reunit cu 40. Semnalele și lecturile de dinaintea reunirii rămân în istoric. Lecturile cu una, două sau trei grinzi sunt încă posibile în solver. Două grinzi comune sunt acum acoperite suficient pentru evaluarea obiectelor, inclusiv una care avea anterior doar un segment parțial.

Rezultatul pe 15 pagini este de 2415 capete principale găsite, 176 false, 657 grinzi găsite, 15 false, 383 linii suplimentare găsite, 201 false și 198 steaguri găsite, 70 false. Au rămas 127 de capete principale omise. Dintre ele, 56 nu au tija potrivită, 11 nu au o legătură cu o tijă în referință și 33 au o tijă cu un alt cap corect. Opt au o tijă fără cap și 19 au o tijă cu capete fără corespondent. În aceste 19 cazuri, capătul liber nu mai cade direct în masca adnotată.

Verificarea opțiunilor ritmice fără steag crește de la 1935 la 1941, fără excluderi în modelul care păstrează alternativele. Cele 27 de excluderi ale modelului închis sunt aceleași, iar modelul cu alternative le păstrează pe toate. Pentru steaguri rămân disponibile 167 din 221. În comparațiile individuale ale intervalelor, niciuna dintre cele șase etape nu pierde sau câștigă o lectură adnotată completă în cele nouă combinații de verificare. Numărul lecturilor locale unice verificate rămâne 36.

Testele acoperă 120 de scene sintetice cu rotație, deformare și schimbarea ordinii punctelor, plus 50 de întreruperi ale traseelor pe V1. Întreruperile sunt aplicate unor copii ale imaginii.

```sh
for k in beam-interior beam-return row-pivot ledger-pivot; do
	node integral/pen-$k-test.js
	node integral/pen-beam-orientation-audit.js pen-$k
done
node integral/pen-shared-axis-test.js
node integral/pen-shared-axis-audit.js pen-shared-axis
node integral/pen-shared-axis-audit.js pen-axis-hook
node integral/pen-chord-gaps-audit.js
```

### Contururi fără tijă și linii suplimentare

Etapa 139 examinează componente izolate din afara portativelor. Între două ramificații caută trasee independente care închid hârtie în imaginea originală. O trăsătură trebuie să continue prin contur și să explice extremitățile expuse. Acest control elimină un becar de pe W37 care trecea simpla verificare a ciclurilor. Când mai multe trasee pot reprezenta linia suplimentară, motorul nu alege unul dintre ele.

Pe W48 apar trei capete noi, 127, 135 și 136, și două linii suplimentare, 269 și 275. Numerele provin exclusiv din verificare. Celelalte 14 grafuri rămân identice. Testele acoperă 48 de scene sintetice și întreruperea individuală a 20 de muchii din copii ale imaginii. Pe toate cele 15 pagini, motorul găsește 2418/2542 capete principale cu 176 false și 385/717 linii suplimentare cu 201 false.

Fiecare contur nou are trei opțiuni exclusive. Poate rămâne neatribuit sau poate reprezenta o notă întreagă pe unul dintre cele două portative vecine. Câmpurile de portativ, poziție și durată rămân nule pe cap. Prima încercare bloca simultan cele două portative în toate lecturile și pierdea două intervale corecte de pe portativul superior. Verificarea de regresie a respins această variantă.

Modelul local păstrează analiza blocată în `contours.unresolved`. Analiza de bază este condiționată explicit de neatribuirea contururilor. Pentru fiecare atribuire posibilă, `contours.domains` descrie separat inserțiile unei note întregi fără punct, raportate la aceeași secvență inițială. Inserțiile nu se cumulează automat. Dacă singurul motiv al blocajului este inventarul gol, există o ipoteză de eveniment unic care începe la zero. Celelalte blocaje rămân active. Durata patru pătrimi nu stabilește metrul.

Pentru fiecare dintre cele trei capete, verificarea independentă găsește pe al doilea portativ două separatoare consecutive cu exact o notă întreagă între ele. Lectura corespunzătoare există în domeniu. Atribuirea nu este unică. Cele trei intervale nu sunt adăugate celor 36 de lecturi locale unice verificate. Toate lecturile corecte disponibile anterior se păstrează în cele nouă comparații.

În total V1 conține 22 de adnotări de note întregi. 13 sunt localizate fără tijă, două sunt localizate dar au o tijă atribuită de motor, iar șapte lipsesc. Pe W47, toți cei 14 pixeli ai capului 2 sunt incluși în masca legăturii 553 între capetele 0 și 60. Nu există un contur independent demonstrat acolo. Adnotarea rămâne în numitorul strict și între omisiuni.

```sh
node integral/pen-whole-contour-test.js
node integral/score-local-test.js
node integral/score-flag-trial-audit.js --pen-whole-contour
node integral/pen-whole-contour-audit.js
node integral/pen-chord-gaps-audit.js
```

### Contururi pe rândul portativului

Pe W46, portativul 5, pen-row-contour adaugă două capete fără tijă (208 și 237) fără detecții false noi. Dintre cele 22 de note întregi rămân cinci omise și două cu tijă atribuită. În intervalul 4–3 suprapunerea împiedică ordonarea monofonică. Ambele durate rămân deschise.

Pe W48, pentru fiecare dintre cele trei contururi între portative, comparația cu intervalele vecine admite o lectură pe portativul inferior, în acord cu adnotarea. Rezultatul depinde de ipoteza egalității duratelor. Motorul păstrează ambiguitatea. Cele nouă comparații ritmice rămân identice. Verificarea se reproduce cu `node integral/pen-whole-contour-audit.js pen-row-contour`.

### Contururi între două rânduri

Pe W48, pen-space-contour adaugă capetele 132 și 134. Ambele au câte o singură plasare condiționată între separatori consecutivi verificați, fără altă notă sau pauză adnotată în interval. În primul caz presupunem că tija 142 fără cap rămâne între barele 32 și 36. În al doilea presupunem că semnul 39 este bară. Păstrăm rezultatul blocat și consemnăm ipoteza în fiecare alternativă. Nicio durată nu este înscrisă în graf.

Dintre cele 22 de note întregi, 17 au acum localizare fără tijă, două au tijă atribuită și trei lipsesc. Cele 20 de întreruperi ale traseelor invalidează fiecare propunerea corespunzătoare. Cele nouă comparații ritmice nu înregistrează schimbări. Testele se rulează cu `node integral/pen-space-contour-test.js`, `node integral/score-local-test.js` și `node integral/pen-whole-contour-audit.js pen-space-contour`.

### Masă pe contur și căutare ghidată de măsură

Pen-mass-contour recuperează capul 122 pe W48. Cerneala rândului desparte două regiuni închise. Una se închide printr-o masă cu două contacte. Cele nouă întreruperi ale traseelor elimină propunerea. Capul precede prima bară detectată pe acest portativ, deci rămâne fără interval. Din 22 de note întregi rămân două absente și două cu tijă atribuită.

Câmpul `review` din rezultatul paginii înregistrează cererile emise înaintea căutării dintre două rânduri. Pentru o diferență între portative se păstrează exclusiv variantele cu deficit exact de patru pătrimi față de o durată acceptată pe toate celelalte portative. Nu se presupune metru. Căutarea locală trebuie să supraviețuiască și comparației globale cu contururile concurente. Fiecare răspuns se leagă de ipoteza de cap, de premise și de plasările disponibile după recalcul.

Pe V1 apar 41 de intervale fără evenimente listate, două răspunsuri cu plasări condiționate, zero cereri din diferențe exacte. Sunt aceleași două capete de pe W48 găsite prin pen-space-contour. Căutarea ghidată nu adaugă câștig față de căutarea globală în această etapă. Testul sintetic `node integral/score-contour-review-test.js` acoperă separat diferențele dintre portative.

### Recitire în exteriorul portativului

Pe W48, intervalul 43–11 al portativului 1 conține o buclă închisă printr-o masă de cerneală cu două brațe exterioare. Pen-exterior-contour localizează nota întreagă 137 și linia suplimentară 366. Ambele au suport în măștile adnotate. Cele 11 întreruperi separate ale traseelor anulează propunerea. Acum sunt trei răspunsuri din 41 de cereri. Pentru capul nou rămân două plasări pe portativul 0, una pe portativul 1 și opțiunea neatribuită. Numai auditul cunoaște portativul adnotat. Toate cele nouă comparații ritmice rămân neschimbate.

Dintre cele 22 de note întregi, 19 sunt localizate fără tijă. Una lipsește pe W47, iar două au tije atribuite pe W46. În `node integral/pen-rim-stem-audit.js` am infirmat eliminarea unei tije doar fiindcă extremitățile ei apar pe marginea aceleiași regiuni care conține centrul capului gol. Trei dintre cele cinci cazuri sunt tije reale. Condiția suplimentară ca un capăt să continue pe contur fără bifurcație iar celălalt să fie la trecerea rândului izolează doar tija 67 pe W46. Acesta este un diagnostic. Nu am retras tija din graf.

### Tija de pe marginea capului gol

Pe W46, pen-rim-stem retrage tija 67 din graful activ. Segmentul este adnotat drept parte din capul 53. Cele două capete ale traseului apar pe aceeași regiune închisă, unul continuă pe margine fără ieșire, iar prin celălalt trece rândul. Oricare dintre cele cinci întreruperi ale dovezii anulează corecția. Interpretarea anterioară se păstrează în semnal și în lista de evenimente retrase. Nu există două bare care să delimiteze aici un interval. Durata rămâne neatribuită.

Pe V1 dispar o tijă falsă și o legătură neverificabilă. Potrivirile individuale ale capetelor, tijelor și grinzilor se păstrează. Rezultatele celor nouă comparații ritmice coincid, inclusiv 104 lecturi locale compatibile cu bare extinse. Verificări prin `node integral/pen-rim-stem-test.js` și `node integral/pen-rim-change-audit.js`.

### Contur comun cu o masă între două rânduri

Pen-pocket-rim retrage tija 220 pe W46. Două trasee distincte se reunesc prin aceeași masă de cerneală. La extremități, ramurile exterioare continuă pe rânduri consecutive. Cele șase întreruperi separate anulează propunerea. Semnalul păstrează umplerea inițială și alternativa ei, iar evenimentul retras păstrează ambele durate posibile. Între barele 4 și 3 rămân alte probleme de apartenență. Nu se atribuie automat o durată.

Pe V1 sunt acum 21 din 22 de note întregi localizate fără tijă. Dintre ele, 20 sunt citite ca goale. Capul 244 de pe W46 păstrează o alternativă de umplere. Tija falsă retrasă coincide cu masca adnotării 209. Toate cele nouă comparații ritmice păstrează potrivirile anterioare. Verificări prin `node integral/pen-pocket-rim-test.js` și `node integral/pen-rim-change-audit.js pen-pocket-rim`.

Pe W40, adnotarea 308 nu are legătură cu tija 176 deși măștile lor au 141 de pixeli comuni. Capetele 309 și 310 sunt legate de aceeași tijă și au 13 și respectiv zero pixeli comuni cu ea. Toate cele trei capete trimit la grinda 249. Legătura prezisă 57–60 rămâne greșită în criteriul strict. Suprapunerea nu decide singură apartenența.

### Două evenimente la aceeași tijă aparentă

`review.crossing` păstrează o ipoteză separată pe W46. O buclă între două joncțiuni este traversată de rândul portativului. Tija care trece prin joncțiunea din dreapta se termină la un alt cap. Ramurile libere ale aceluiași traseu din dreapta pot susține un punct. Muchiile atribuite tijei sunt excluse din grupul acestor ramuri. Nu folosim lățimea sau lungimea lor.

Pentru capul 174 și capul terminal 183 există patru perechi de durate în unități de un sfert de pătrime. Bucla poate dura 16 sau 24 de unități, iar capul terminal 8 sau 12. Perechea 24 și 12 corespunde adnotărilor 244 și 245. Verificarea arată că toate eșantioanele celor patru ramuri aparțin măștii punctului 699. Punctul terminal are masă proprie în masca 700. Întreruperea oricăreia dintre cele opt muchii de suport elimină propunerea. Acest rezultat nu certifică ordinea, vocile, măsura sau alegerea unică a duratelor. Evaluatorul comun al punctelor folosește doar mase, deci rămâne la 168/212. Cazul 699 se raportează separat.

Pe V1, dintre 22 de note întregi, 20 sunt localizate ca goale fără tijă, una are o astfel de interpretare în ramura condiționată și una lipsește. Pentru reproducere se rulează `node integral/score-contour-review-audit.js`, `node integral/score-crossing-review-test.js` și `node integral/score-crossing-review-audit.js`. Ultima comandă verifică separat și legăturile cap–tijă în dezacord cu adnotările.

### Acorduri cu ramură care revine pe portativ

Pe W43, pen-return-chord adaugă două tije (437, 475), fiecare cu ambele capete și legăturile lor. Nu apar detecții false noi. Toate cele 32 de întreruperi separate ale traseelor invalidează propunerea corespunzătoare. Testul sintetic verifică 48 de transformări și inversări, inclusiv cazurile cu traseu deja atribuit unei bare sau unui simbol.

În intervalul 7–9 pe portativul 3 din W43, 32 de lecturi locale includ acum referința. Singura lectură sincronizată este greșită. Portativului 2 îi lipsește un acord. Modelul cu bare extinse ajunge la 105/183 potriviri locale, iar ramura de steag la 107/185. Numărul lecturilor locale unice confirmate rămâne 36 din 43. Verificări prin `node integral/pen-return-chord-test.js` și `node integral/pen-return-chord-audit.js`.

### Acordul de pe portativul pereche

Pe W43, între aceleași bare 7–9 pe portativul 2, pen-ledger-chord recuperează tija 434, capetele 111, 112 și 113, toate trei legăturile și linia suplimentară 445. Fiecare dintre cele 17 întreruperi separate invalidează propunerea. Numărul de variante de durată comună crește, dar totalurile posibile ale portativului 2 sunt încă 60, 76 și 92 de unități. Acordului vecin îi lipsesc punctele de prelungire. Niciuna dintre cele nouă comparații ritmice nu pierde o potrivire. Verificări prin `node integral/pen-ledger-chord-test.js` și `node integral/pen-return-chord-audit.js pen-ledger-chord`.

### Punctele distincte ale aceluiași acord

Pe W43 pen-row-chord-dots adaugă punctele 461 și 462, fiecare conectat de rândul său la o ramură a aceleiași tije. Sunt două marcaje fizice pentru o singură prelungire. Pentru tija 97, inventarul permite 8 sau 12 unități. Semnul 463 nu este localizat separat. Nu îl numărăm. Fiecare dintre cele șase întreruperi separate respinge marcajul afectat. Verificări prin `node integral/pen-row-chord-dots-test.js` și `node integral/pen-row-chord-dots-audit.js`.

Totalul 64 devine posibil pe portativul 2, însă capul 124 încă lipsește. În ipoteza de durată uniformă pe grup, lecturile unice cresc de la 30 la 34 fără nicio creștere a celor 20 corecte. Cele patru lecturi unice suplimentare sunt greșite. Alternativa uniformă rămâne condiționată. Nu emitem un verdict din unicitatea ei. Potrivirile individuale din cele nouă comparații se păstrează. Auditul separat al totalurilor adnotate verifică 11 din 26 de grupuri paralele cu lecturi de referință disponibile pe toate portativele.

### Profilul ramurilor aceluiași acord și conflictul de durată

Pen-branch-repeat folosește un cap deja legat de o tijă și o ramură cu aceeași structură pe rândul vecin. Pe W43 adaugă capul 124 la tija 443. Cele 11 întreruperi separate ale traseelor elimină propunerea. În ambele evaluări ale tijelor, prin segment și prin traseu, capul și legătura sunt confirmate. Numărul de lecturi locale compatibile cu bare extinse ajunge la 106 din 183. Dintre ele, 36 din cele 43 de lecturi locale unice sunt confirmate, însumând 189 de evenimente. Ramura de steag admite 108 din 185.

Între barele 7 și 9 de pe W43, ambele portative admit acum separat adnotările complete, inclusiv duratele. Pe portativul 2 suma este 64, din 16 + 12 + 4 + 16 + 16. Pe portativul 3 suma este 58, din 16 + 6 + 4 + 16 + 16. O pătrime are 16 unități. Aceste lecturi sunt incompatibile sub ipoteza egalității duratelor. Dintre 26 de grupuri paralele ordonabile, 12 au referința disponibilă local pe fiecare portativ. Acesta este singurul dintre cele 12 cu totaluri incompatibile.

Auditul găsește o singură modificare a numărului de grinzi la un singur eveniment care restabilește egalitatea. Pentru capul 158, referința indică grinzile 468 și 469. Pe tija de referință 438, motorul leagă direct doar 468. Interpretarea cu o grindă în loc de două duce durata punctată de la 6 la 12. Ambele variante se păstrează. Egalitatea nu demonstrează că adnotarea e greșită și nu schimbă scorul strict. În ipoteza uniformă, lectura unică de pe portativul 2 este greșită. Motorul nu o declară reconstruită.

```sh
node integral/pen-branch-repeat-test.js
node integral/pen-chord-extension-audit.js pen-branch-repeat
node integral/score-local-audit.js --pen-branch-repeat --system-bars
node integral/score-parallel-beam-audit.js --pen-branch-repeat
node integral/page-retention-audit.js pen-pocket-rim pen-branch-repeat
```

Cele patru intervale care trec de la zero la o singură lectură uniformă greșită sunt toate pe W43. Pe portativul 2 sunt 7–9, 9–25 și 25–26. Pe portativul 3 este 9–25. Numai pentru primul există acum o potrivire locală. Nu am exclus aceste intervale din evaluare. În modul cu bare extinse, potrivirile uniforme rămân 55/183 și cele paralele cresc de la 96 la 97. Pen Test C++ rulat separat cu `node test/pentest.js` raportează 86 din 86 la `m.onest`. Acest test nu acoperă alegerea dintre ipotezele JavaScript ale grafului Integral.

### Voci care se despart și se reunesc în interiorul măsurii

În modelul cu bare extinse, fiecare lectură locală păstrează ordinea atacurilor și toate evenimentele. Un eveniment comun avansează ambele ceasuri o singură dată când sunt sincronizate. La despărțire se avansează ceasul rămas în urmă sau oricare dintre cele două la egalitate. Evenimentele separate din aceeași componentă de grinzi active rămân pe aceeași voce. Aceste ipoteze exclud unele partituri reale, de exemplu cele cu mai mult de două voci sau cu grinzi între voci. Nu se introduc pauze pentru a egaliza ceasurile.

Cele 2 979 de lecturi seriale se păstrează printre 17 148 de distribuiri pe 183 de intervale ordonabile. În modelul cu durată uniformă pe grup, 34 de intervale aveau o singură interpretare, 20 conforme și 14 greșite. Distribuirile suplimentare arată alternative pentru 7 din cele 14 greșite și pentru 5 dintre cele 20 conforme. Rămân 7 interpretări greșite nesemnalate de acest control. Pe W43 sunt semnalate toate cele patru cazuri apărute la etapa precedentă. Grupul admite acum 64, 76, 80, 92 și 96 de unități. Acest rezultat indică ambiguitate, fără să confirme vreuna dintre durate. Evaluarea locală separată cu 43 de interpretări unice nu se schimbă.

Verificarea prin enumerare independentă acoperă 378 de configurații mici. Auditul V1 recalculează momentele atacurilor și propagă apartenența la voci prin incidențele active. Verifică fiecare avertizare prin comparația alegerilor și a timpilor de atac, indiferent de numele vocilor.

```sh
node integral/score-voice-forks-test.js
node integral/score-voice-forks-audit.js
```

### Profilul relațiilor din grupuri cu grindă

Pentru o tijă fără cap, prima trecere citește de pe celelalte tije ale grupului partea și ordinea capetelor față de extremități în cadrul portativului. Dacă martorii diferă, regula se abține. A doua trecere caută o singură trăsătură liberă în acea ordine, până la următorul eveniment sau următoarea bară. Poate traversa un rând la o joncțiune cu două brațe libere. Nu se desenează o legătură peste gol. Ipoteza păstrează starea tijei, martorii și muchiile. Umplerea și durata rămân deschise. Profilul aparține grupului, nu caracterizează încă toate formele de pe pagină.

Pe V1, trei martori de pe W33 susțin capul 380 al tijei 385. Ambele evaluări confirmă masca și relația. Totalul crește la 2433 capete principale cu 176 false. Întreruperea trăsăturii anulează ipoteza. Extinderea anterioară a regulii pentru ramuri repetate pe tije diferite ar fi propus o detecție falsă pe W21 și a fost respinsă.

Cu bare extinse, intervalele ordonabile cresc de la 183 la 190. Lectura de referință este prezentă local în 109 față de 106, iar după verificarea paralelă în 100 față de 97. Cele trei noi potriviri se află pe portativul 1 din W33, între barele 14–8, 9–6 și 6–10. Patru intervale ordonabile noi rămân fără potrivire. Cele 36 de lecturi locale unice corecte și cele șapte greșite rămân aceleași. Controlul vocilor examinează acum 2999 de lecturi seriale și 17177 de distribuiri.

```sh
node integral/pen-detached-profile-test.js
node integral/pen-chord-extension-audit.js pen-detached-profile
node integral/page-retention-audit.js pen-branch-repeat pen-detached-profile
```

### Când un cap separat fusese interpretat drept tijă

O trăsătură cu două extremități libere trece printr-un rând al portativului. Dacă ambele brațe sunt deja atribuite unei tije fără grindă, testez și graful fără acea pereche cap–tijă. Cer continuitatea celor două brațe prin joncțiune, o singură atribuire posibilă prin profilul grupului și martori pe ambele părți ale tijei fără cap. Alternativa inițială rămâne în semnal, iar evenimentul ei ritmic în `score.retired`. Această ipoteză poate confunda o voce independentă cu o trăsătură separată.

Pe W33 sunt recuperate capul 473 și relația cu tija 489. Adnotările confirmă că centrul vechiului cap era în cifra 3 a unui triolet. Motorul nu deduce trioletul din acest rezultat. Ambele moduri de evaluare pierd o detecție falsă de cap și una de tijă, fără pierderea vreunei potriviri anterioare. Întreruperea fiecăreia dintre cele patru muchii anulează propunerea. Numărul observațiilor ritmice de control disponibile crește la 1947, fără excluderi. Numărul de intervale cu potrivire locală rămâne 109 din 190.

`node integral/page-confusions-audit.js` verifică separat toate centrele capetelor false. Din 175, 146 au cel puțin o tijă falsă asociată. În 104 cazuri centrul și extremitățile unei astfel de tije aparțin unei măști comune din referință. Printre centre se găsesc 29 pe etichete de text, 22 pe alterații, 17 pe pauze, 14 pe cifre și 14 pe chei. Clasele se pot suprapune. 38 de centre nu apar în nicio mască după excluderea adnotărilor de portativ. Suprapunerea nu stabilește singură identitatea muzicală și nicio mască de referință nu este citită în analiza paginii.

```sh
node integral/pen-detached-profile-test.js
node integral/pen-detached-conflict-audit.js
node integral/page-retention-audit.js pen-detached-profile pen-detached-conflict
```

### Coloana comună a indicațiilor de măsură

O ipoteză de antet din prima trecere trebuie să se regăsească în graful curent. Cer contact cu câte un singur rând, o pereche pe părți opuse ale rândului central, repetiție pe alt portativ și aceeași poziție de rând față de centru, în oglindă pentru partea inferioară. Verific masa și ramura incidentă în imagine. Celelalte extensii ale presupusei tije nu se atribuie automat semnului. În `semn-antet` valoarea cifrei rămâne nedeterminată. Ipotezele concurente se păstrează în semnal și în `score.retired`.

Pe W27 toate cele patru centre și ambele extremități ale fiecărei tije sunt în măștile cifrelor și ale indicațiilor de măsură. Eliminarea celor patru perechi false păstrează potrivirile anterioare în ambele evaluări. Întreruperea fiecărei ramuri și introducerea fiecărei legături active cu o grindă opresc propunerea. Verificare prin `node integral/pen-header-column-audit.js` și `node integral/page-retention-audit.js pen-detached-conflict pen-header-column`.

Atenție la portativul 3 din W27 între barele 0 și 7. Două lecturi locale greșite devin una greșită când se retrag cele două cifre. Niciuna nu admite sincronizare paralelă sau uniformă. În modelul cu bare extinse, 109/190 au potrivire locală, 36 din 44 de lecturi unice sunt corecte. O lectură unică în acest model condiționat nu certifică reconstrucția.

### Profilul coloanei cheilor pe pagină

Etapa citește intersecția intervalelor ocupate de chei detectate pe portative diferite. Pe un portativ fără o astfel de cheie, verifică grupul inițial de capete și extremitățile asociate din acea coloană. Mai trebuie să existe capete după coloană, iar grupul trebuie să fie închis față de relațiile cu tije, grinzi, alterații și semnale active. Înregistrarea este un semn ipotetic de antet. Tipul cheii, schimbarea de cheie și înălțimile nu se deduc din această ordine. La o aliniere diferită a sistemelor regula poate să se abțină, iar o notă reală în poziția unei chei poate concura cu această lectură.

Pe W21, W27, W43, W45, W47 și W48, opt capete false și opt tije false formează șase grupuri. Ambele extremități ale fiecărei tije sunt în masca unei chei. Șapte dintre cele opt centre de cap sunt în măștile respective. Toate cele 13 întreruperi ale ramurilor anulează ipoteza asociată. Față de etapa cifrelor se păstrează toate potrivirile verificate anterior și se reduc și steagurile false de la 70 la 66. Evaluarea prin traseu are 158 de tije false, o legătură cap–tijă greșită și 180 neverificabile.

Compararea cu inventarul de dinaintea ambelor etape indică șase intervale afectate pe W27. Pe W21 schimbarea unității 16 în 8 nu produce diferențe după compararea fracțiilor exacte. Modelul uniform trece de la 55 la 58 de potriviri din 190. Dintre cele cinci lecturi devenite unice în modul uniform, trei sunt corecte și două greșite. Ambele erori sunt semnalate și de analiza vocilor. Per total, analiza vocilor arată alternative pentru 9 dintre cele 16 lecturi uniforme unice greșite și 8 dintre cele 23 corecte. Rămân șapte greșite fără avertisment din aceste două controale. Cele 36 de lecturi locale unice verificate nu cresc.

```sh
node integral/pen-clef-column-test.js
node integral/pen-clef-column-audit.js
node integral/score-header-review-audit.js
node integral/page-retention-audit.js pen-header-column pen-clef-column
```

### Alterații cu ramificații repetate

În masa de cerneală a unui presupus cap, contractez arborele joncțiunilor aceleiași trăsături. Caut patru brațe distincte și un singur cap următor pe aceeași treaptă, înainte de orice bară. Cer repetarea structurii pe o altă treaptă a aceluiași portativ. Un profil repetat poate aparține și unor note reale. Motorul păstrează starea anterioară și compară variantele în `review.prefix`, separat de antet, fără a modifica înălțimea.

Pe W27 legăturile noi sunt 351 spre 109 și 350 spre 106. Referința arată doi diezi. Motorul lasă tipul deschis. Întreruperea fiecăreia dintre cele nouă muchii anulează propunerea corespunzătoare. Pe portativul 4 între barele 2 și 4, cele șapte evenimente devin cinci. Din 16 lecturi locale fără potrivire rămân patru, inclusiv cea adnotată. Sincronizarea încă nu rezolvă intervalul. Potrivirile locale ajung la 110/190. Nicio lectură nouă nu devine unică.

Evaluarea separată a legăturilor folosește măștile semnelor înainte de verificarea relației cu nota. Există 319 relații adnotate între alterații și capete, dintre care 302 au capul regăsit. Se confirmă 53 de legături propuse, dintre care 44 cu tipul corect și nouă cu tipul deschis. Aceasta nu verifică propagarea alterației până la sfârșitul măsurii.

```sh
node integral/pen-prefix-profile-test.js
node integral/pen-prefix-profile-audit.js
node integral/score-header-review-audit.js --prefix
node integral/page-accidentals-audit.js
```

### Proprietarul unei celule închise de alterație

Între două evenimente consecutive, caut un singur semn fără legătură și fără apartenență la o armură detectată. După îndepărtarea virtuală a ramurilor terminale din graful semnului, trebuie să rămână un singur ciclu simplu susținut de imagine. Compar ordinea capului cu marginile ciclului în cadrul local al rândurilor portativului. Un singur membru al acordului trebuie să se afle între ele. Nu se modifică cerneala. La o deplasare a semnului, o interpretare reală poate rămâne nepropusă. Prezența unei note anterioare nu exclude orice schimbare de armură, deci păstrez caracterul ipotetic al relației.

Pe 12 pagini se adaugă 33 de relații confirmate, dintre care șapte în acorduri. Fiecare dintre cele 33 dispare la întreruperea conturului și la atribuirea explicită într-o armură. Testul sintetic include 24 de combinații de rotație, deformare și ordine a extremităților. Graful de context al notelor se recalculează pentru a include relațiile noi. Potrivirile ritmice rămân identice.

Rămân 233 de legături nepropuse. Pentru 17 lipsește potrivirea capului. Pentru 167 nu se găsește o ipoteză de alterație a cărei cerneală să intersecteze masca de referință. Alte 49 au o astfel de intersecție, insuficientă singură pentru a confirma semnul. Evaluatorul scrie identificatorii și motivul în `data/int-results/page-accidentals.json`.

```sh
node integral/pen-rim-owner-test.js
node integral/pen-rim-owner-audit.js
node integral/page-accidentals-audit.js
```

### Conturul închis prin cerneala unei mase

Pentru o joncțiune care aparține unei singure mase, verific mai întâi conexitatea porturilor prin cerneala masei și muchiile interne, în imaginea originală. Apoi verific semnul complet și contractez porturile aceleiași mase numai în graful auxiliar. Ciclul simplu trebuie să satisfacă aceeași verificare de ordine față de cap. Două mase concurente la un port opresc această cale. Celula este o ipoteză topologică, deoarece o pată poate uni trăsături muzical independente.

Verificarea pe W04, W05, W33, W38, W46 și W48 confirmă șase legături suplimentare, inclusiv două în acorduri. Patru diezi și un becar au tipul confirmat. Un al doilea becar rămâne ambiguu în motor. Pe V1 sunt astfel 92 de legături confirmate din 319, cu 75 de tipuri confirmate și 17 deschise. Din cele 227 de legături rămase, 17 nu au un cap potrivit de evaluator, 167 au capul dar nu au un semn candidat care intersectează masca, iar 43 au ambele indicii. Defalcarea pe clase apare în `missingByClass` din audit. Comparativ cu etapa anterioară antetelor, cele două evaluări ale tijelor păstrează toate potrivirile urmărite și elimină câte 14 detecții false de cap și de tijă.

```sh
node integral/pen-rim-patch-test.js
node integral/pen-rim-owner-audit.js --patch
node integral/page-retention-audit.js pen-detached-conflict pen-rim-patch
node integral/page-accidentals-audit.js
```

### Nivelurile grinzilor în grupul complet

Unele etape adăugau contacte fără să actualizeze componența grupului ori numărul de grinzi pe tijă. Motorul urmărește toate contactele din componentă și verifică reciprocitatea listelor de tije, de grinzi și de legături. Această etapă cere o grindă comună tuturor tijelor și cel puțin un cap pe fiecare tijă. Un alt grup care intersectează componenta oprește proiecția. Pe W38, o încercare fără condiția grinzii comune a atribuit două grinzi unei tije cu o singură grindă în referință. Grupurile în lanț rămân deschise.

În ipoteza că fiecare grindă contribuie o dată la fiecare contact declarat, solverul verifică simultan ecuațiile de incidență, fără steag substituit, contact omis sau revizuire a umplerii. Grupul inițial, valorile precedente și indicii alegerilor rămân în semnal. Opțiunile anterioare sunt păstrate. Auditul recalculează egalitățile cu întregi și compară modelele complete înainte și după în toate cele trei configurații.

Pe 15 pagini, cele 14 valori revizuite din 10 grupuri corespund adnotărilor în ambele evaluări. Opt grupuri cu 25 de capete în total devin complete structural pe W01, W05, W21 și W33. La W05 și W21 includerea tijelor din contactele existente explică două dintre aceste grupuri. Niciun grup anterior complet nu se pierde. Numărul de niveluri certe rămâne neschimbat. Nu s-au adăugat capete ori grinzi. Dintre cele 190 de intervale ordonabile cu bare extinse, 110 admit referința, iar 36 dintre cele 44 cu o singură lectură locală sunt confirmate, cu 189 de evenimente.

Auditul măștilor de referință păstrează toate cele 15 legături tijă–grindă greșite în bilanț. Zece au cerneală comună, două sunt vecine în opt direcții, două au măști separate, iar una implică două grinzi de referință. De exemplu, pe W33 tija 303 și grinda 306 au pixeli comuni fără o legătură prin capul adnotat. Pe W01 tija 155 și grinda 278 sunt vecine. Invers, prin trasee, 224 de legături corecte au măști separate. Simplul contact fizic nu decide apartenența. Adnotările sunt citite numai în audit.

```sh
node integral/score-level-projection-test.js
node integral/score-level-projection-audit.js
node integral/page-retention-audit.js pen-rim-patch pen-level-projection
node integral/page-group-coverage.js
node integral/page-contact-audit.js
sh integral/page-verify.sh
```

### Capete pe ramuri exterioare și conflicte între portative

Două lecturi locale unice aveau câte un cap plasat pe o porțiune greșită a traseului. Pe W04 o masă la capătul tijei este legată de o ramificație cu trei brațe. Două brațe continuă linia suplimentară, al treilea intră în masa capului. Pe W33 cele trei brațe formează o componentă detașată. Capătul liber al traseului de la grindă se află între capul propus anterior și joncțiune, în interiorul deschiderii brațelor. Nu se traversează alt rând de portativ. În ambele cazuri există o singură asociere candidată. Localizarea rămâne ipotetică, cu observația inițială păstrată. Nicio trăsătură nu se șterge și nu se trasează o conexiune prin hârtie.

Ambele puncte propuse sunt în măștile capetelor pline cu tija și linia suplimentară adnotate. Cele șase întreruperi individuale ale brațelor anulează propunerile respective. Prin segment și prin traseu se câștigă două capete principale și două relații cap–tijă, se retrag două localizări false și se păstrează toate potrivirile urmărite. Un grup cu grinzi devine complet structural. Cu bare extinse, 112 din 190 de intervale ordonabile includ lectura de referință. Sunt confirmate 38 din 44 de lecturi locale unice, cu 196 de evenimente față de 189. Ramura condiționată de steag ajunge la 114 din 192. Fiecare dintre cele nouă comparații ritmice câștigă două potriviri fără pierderi.

Pe V1 apar 56 de tije pentru care cel puțin un cap indică alt portativ. În nouă intervale ordonabile de pe portativul capetelor există evenimente concurente. Trei cazuri sunt blocate de acorduri împărțite sau legături externe. Celelalte șase permit verificarea unei voci separate prin ecuațiile de incidență comune. Se verifică ipoteza mutării evenimentelor, fără a le aduna de două ori. Nu se modifică modelul inițial. În niciunul dintre cele șase cazuri durata vocii nu coincide cu o durată locală disponibilă.

Pe W40, portativul 6 între barele 8 și 9, cele patru evenimente ale vocii propuse au capete, tije, portativ și durate confirmate individual. Ele însumează 16 unități față de 24 în lectura locală, cu 8 unități per pătrime. Diferența rămâne deschisă. Celelalte cinci variante nu au confirmare integrală. Auditul nu certifică ordinea vocilor, simultaneitatea sau întregul inventar al măsurii.

```sh
node integral/pen-ledger-branch-test.js
node integral/pen-ledger-branch-audit.js
node integral/page-retention-audit.js pen-level-projection pen-ledger-branch
node integral/score-staff-ownership-test.js
node integral/score-staff-ownership-audit.js
sh integral/page-verify.sh
```

### Pauze legate prin liniile portativului

Pe W48 o bifurcație cu două capete libere intră în prima dintre trei linii consecutive. Traseul comun cu linia centrală se desparte și ajunge la a treia linie. Pe aceeași linie centrală apare un braț terminal deasupra ei. Pe W43 o buclă închisă și ramuri terminale împart o joncțiune cu linia centrală. Traseul vecin trece la linia următoare și are un capăt într-o masă comună cu o ramură liberă. Prelungirea de după a doua trecere rămâne explicită în dovadă, cu apartenență deschisă.

Pentru nota de pe W43, două trăsături pornesc din aceeași bifurcație și întâlnesc aceeași linie de portativ în puncte distincte. Una se termină liber, cealaltă continuă până la o ramificație pe linia capului. În primul experiment, segmentul tijei includea cotul către cap. Traseul era confirmat, dar segmentul ieșea din cerneală. Acum segmentul și traseul tijei se încheie la capătul primitivei comune, iar contactul cu capul păstrează restul muchiilor. Nu s-au modificat evaluatorii.

Pe V1 sunt confirmate patru pauze, un cap, o tijă, legătura lor și un steag de optime în ambele evaluări. Nicio potrivire urmărită nu se pierde. Cele 33 de întreruperi individuale ale muchiilor retrag fiecare propunerea corespunzătoare. Sunt păstrate și citirile fără atribuire ale pauzelor, precum și varianta fără steag. În modelul cu toate evenimentele enumerate trebuie aleasă o durată activă pentru fiecare. Unicitatea în acest model rămâne condiționată.

Cu bare extinse, 114 din 190 de intervale ordonabile admit referința. Din 43 de lecturi locale unice sunt confirmate 39, cu 199 de evenimente. Alte 213 intervale sunt blocate. Pe W48, între barele 42 și 3, pauzele de doime și pătrime urmate de o pătrime dau 32 de unități din câte 8 per pătrime. Lectura este confirmată local. Pe W43, între barele 1 și 2, portativul 0 admite 72 sau 64 de unități din câte 16 per pătrime. Referința confirmă a doua variantă. Portativul 1 admite doar 24 sau 40. Adnotările includ acolo încă o notă cu steag și o pauză etichetată restWhole. Nu se impune o durată pentru închiderea ecuației. Niciuna dintre cele două lecturi locale recuperate nu trece modelul cu durată uniformă pe întregul lanț.

```sh
node integral/pen-rest-assembly-test.js
node integral/pen-rest-assembly-audit.js
node integral/page-retention-audit.js pen-ledger-branch pen-rest-assembly
node integral/score-flag-domain-audit.js --pen-rest-assembly
sh integral/page-verify.sh
```

### Steag de întoarcere și pauze cu durată disputată

Pe portativul 1 din W43, între barele 1 și 2, tija și ramura steagului se întâlnesc la o bifurcație. Cele două trasee ating aceeași linie de portativ în puncte distincte. La capătul opus, trăsătura se încheie între două contacte cu rânduri consecutive. Ambele moduri de evaluare confirmă capul, tija, legătura lor și steagul de optime. Traseele vizuale rămân în graf.

Masele străbătute de linia centrală au inclus inițial și două puncte și un cap mic. Am testat separat cazul cu o componentă de hârtie închisă, confirmată în imagine. Pe V1 rămân două ipoteze, cu măștile adnotate restWhole și restHalf pe portativele 1 și 5 din W43. În ambele cazuri motorul păstrează două sau patru pătrimi și alternativa neatribuită. Cele 14 întreruperi individuale ale muchiilor folosite retrag propunerile corespunzătoare. Localizarea unei pauze nu îi certifică durata.

În modelul cu bare extinse, între barele 1 și 2 pe W43, portativul 0 admite 64 și 72 de unități. Portativul 1 admite acum și el ambele valori. Dacă ambele steaguri sunt active, rămân 64 de unități în comun, cu 16 per pătrime. Pauza de pe portativul 1 ar trebui să primească două pătrimi. Varianta cu patru pătrimi are suport local și pierde orice suport comun. Referința o etichetează restWhole. Rămân de verificat sensul pauzei, inventarul, vocile și adnotarea. Auditul strict existent nu validează restWhole ca restHalf.

Prima încercare selecta lectura de 64 în lanțul paginii. Verificarea de coexistență a respins-o. Acum alternativele de pauză nejustificate independent păstrează intervalul deschis. În scenariul separat cu durată repetată, lectura condiționată a portativului 0 corespunde referinței, iar cea de pe portativul 1 rămâne neconfirmată. Toate cele 18 intervale acceptate anterior păstrează evenimentele, timpii de atac și duratele. Pe V1 sunt zece grupuri cu steaguri eligibile pentru comparație, șapte cu cel puțin o durată comună. Singura alternativă de pauză exclusă de comparație este cea de patru pătrimi descrisă mai sus.

Lecturile locale cu bare extinse rămân la 114 din 190, iar potrivirile după sincronizarea portativelor cresc de la 103 la 104. Cele patru lecturi locale unice neconfirmate rămân deschise.

```sh
node integral/pen-return-rail-test.js
node integral/pen-return-rail-audit.js
node integral/score-flag-sync-audit.js
node integral/score-coexist-audit.js --pen-return-rail --compare-ink
node integral/page-retention-audit.js pen-rest-assembly pen-return-rail
sh integral/page-verify.sh
```

### Două note cu steag și interpretarea ca ornamente

Pe W07, portativul 4 între barele 12 și 13, două tije continuă dincolo de contactul cu o linie de portativ. O schimbare de primitivă separă traseul tijei de brațul terminal. La celălalt capăt, prima tijă are două ramuri distincte, iar a doua intră într-o masă comună cu ramura steagului. Motorul păstrează dovezile fiecărei ramuri și valorile ritmice alternative. Nu folosește dimensiunea capului pentru a stabili dacă nota este ornament.

Prima versiune grupa ambele ramuri ale steagului dublu într-un singur semnal. Evaluatorul îl asocia cu prima ramură și respingea nivelul. În versiunea actuală, fiecare ramură are propriul semnal, în ordinea contactelor de la capătul liber spre cap. Evaluatorul original confirmă toate cele trei legături, proprietarii și nivelurile. Pe V1, prin segmente și trasee se câștigă două capete mici, două tije, două relații cap–tijă și trei steaguri. Totalul de 2415 relații cap–tijă prin segment privește numai capetele principale. Cele 16 întreruperi individuale ale muchiilor retrag fiecare propunerea corespunzătoare.

Modelul monofonic cu bare extinse are acum șase lecturi pe acest interval. Niciuna nu trece verificarea strictă. Scăderea de la patru la trei lecturi locale unice neconfirmate reflectă eliminarea unei false unicități. Rămân 39 de lecturi locale unice confirmate din 42 și 114 intervale cu o potrivire din 190 ordonabile.

În modelul separat cu două voci disjuncte complete, evenimentele temporizate trebuie să respecte ordinea atacurilor și să păstreze în aceeași voce componentele legate prin grinzi active. O notă izolată cu steag poate preceda următoarea notă a unei voci fără să avanseze timpul scris. Durata interpretată rămâne necunoscută. Pe W07 toate variantele fezabile au 24 de unități în fiecare voce, cu 8 unități per pătrime, iar ambele capete recuperate apar ca ornamente. Două distribuiri ale aceleiași opțiuni includ tipurile, valorile nominale și legăturile cu notele principale din adnotări. Aceasta nu demonstrează identitatea vocilor sau alegerea unică a ancorelor.

Pe W27, portativul 4 între barele 9 și 6, modelul ar cere ca o notă adnotată principală să fie ornament. Acest contraexemplu împiedică promovarea automată a rezultatelor. Pe toate cele 15 pagini, enumerarea independentă verifică 2374 de opțiuni din 59 de intervale și regăsește exact cele 3018 distribuiri ale solverului.

```sh
node integral/pen-shaft-turn-test.js
node integral/pen-shaft-turn-audit.js
node integral/score-ornament-voices-audit.js
node integral/page-retention-audit.js pen-return-rail pen-shaft-turn
sh integral/page-verify.sh
```

### Contactul unei grinzi cu rândul și limita duratelor nominale

Într-o pereche de tije, traseul grinzii pleacă direct de la capătul uneia, are o muchie comună cu rândul, apoi ajunge prin traseul celeilalte tije la o ramificație pe același rând. La această ramificație nu există o muchie atribuită direct grinzii. Urmărirea cere continuare unică și suport în cerneală. O deformare care păstrează incidența și ordinea nu schimbă argumentul. O altă segmentare poate pierde martorul. Lipsa lui nu dovedește o legătură. Modelul menține lectura inițială și verifică separat omiterea incidenței la ramificație.

Pe W33 între barele 3 și 2, tija 88 poate primi acum și valoarea de pătrime. Cele cinci evenimente dau 40 sau 48 de unități nominale, cu 16 per pătrime. A doua variantă corespunde adnotărilor de capete, tije și niveluri. La nivel vizual, relația falsă rămâne contabilizată. Eliminarea pe rând a fiecăreia dintre cele cinci muchii din traseu retrage alternativa.

Pentru cele 190 de intervale ordonabile, potrivirile nominale cresc de la 114 la 115 local și de la 104 la 105 după sincronizarea portativelor. Toate potrivirile anterioare se păstrează. Din 41 de lecturi locale unice, 39 corespund nominal. Cele două contradicții rămase privesc delimitarea pe W27 și evenimente absente pe W40.

Condiția de durată uniformă pe intervale vecine păstrează numai 40 pe W33. Referința adnotează însă un triolet în fiecare dintre intervalele 1–3 și 3–2. Cu raport ipotetic 3 la 2, primele trei optimi ar însuma 16 în loc de 24 în fiecare interval. Totalurile nominale 40 și 48 ar deveni 32 și 40. Raportul singur nu rezolvă contradicția. Nu se deduce metru și nu se exportă durată interpretată. Auditul separat a găsit patru intervale nominal corecte cu triolete, toate pe W33. Identificatorii și cifrele din adnotări rămân exclusiv în audit.

```sh
node integral/pen-row-contact-test.js
node integral/pen-row-contact-audit.js
node integral/score-local-audit.js --pen-row-contact --system-bars
node integral/page-retention-audit.js pen-shaft-turn pen-row-contact
sh integral/page-verify.sh
```

### Triolete cu trei tije și durate egale

Stratul de cerneală parcurge componentele conexe în opt direcții ale paginii originale. În ordinea proiecției pe direcția portativului se numără componentele de ambele părți ale fiecărei separări, fără a despărți proiecțiile egale. O trecere de la trei ramuri reunite la un corp cu două ramuri pe partea opusă poate apărea la cifra 3. Scrisul poate pierde ori adăuga ramuri și alte semne au aceeași structură. Este o sursă de ipoteze. Testele sintetice acoperă rotația de un sfert de tură, dispariția unei ramuri, hârtia închisă, concurența pentru același semn și durate peste precizia întregilor JavaScript de tip Number.

Stratul de relații caută un semn separat pe partea capetelor, între proiecțiile lor extreme și înainte de portativul vecin. Pentru interpretarea ritmică se cere o componentă fără hârtie închisă și fără alt semn candidat în aceeași bandă transversală. Solverul cere trei evenimente consecutive egale legate de aceeași grindă activă, fără alt membru al componentei. Se păstrează toate alegerile de bază. Un triolet înlocuiește trei durate nominale egale cu trei durate de câte două treimi. Nu se rotunjește și nu se introduce niciun eveniment.

Pe V1 sunt 30 de grupuri adnotate tuple, 27 legate de cifra 3 și 25 legate de cifra 3 cu trei capete. Cele 23 de propuneri vizuale includ 16 întâlniri cu o cifră 3 și 15 asocieri confirmate cu toate cele trei tije, acoperind 15 dintre cele 25 de grupuri. Din cele zece rămase, șapte cer reexaminarea semnului sau a poziției, două au probleme de componență și una nu are grinda comună regăsită. Nicio propunere nu este exportată ca fapt.

Șase asocieri intră în variante locale pe W33. Patru sunt confirmate, una confundă un cap cu un semn și una atribuie cifra portativului vecin. Enumerarea independentă verifică 20 de variante locale și 22 de combinații pe componente, eliminând patru combinații care ar folosi aceeași cifră de două ori. Aceste numere însumează componente separate.

Toate cele patru intervale din cele 115 potriviri nominale care conțin triolete au acum și o variantă cu cifra, membrii și valorile nominale confirmate, calculată în raportul ipotetic 3 la 2. Pe W33 la 48 de unități per pătrime, intervalele dintre barele 4–33, 33–5 și 1–3 însumează fiecare 96. Intervalul 3–2 însumează 120. Acesta rămâne incompatibil cu durata vecinului în modelul uniform. Adnotările confirmă cifra și asocierea, iar raportul și cronologia sunt deducții condiționate.

```sh
node integral/score-local-audit.js --pen-row-contact --system-bars
node integral/score-contour-review-audit.js
node integral/score-triplets-test.js
node integral/score-triplets-audit.js
sh integral/page-verify.sh
```

### Cifre cu cerneală comună pe portativ

În fereastra deschisă între tijele exterioare se urmăresc toate traseele de cerneală care trec prin ambele limite și nu ies prin celelalte laturi. Pagina rămâne intactă. La separarea în trei componente pe partea de început, una continuă până la limită, iar celelalte două formează ramuri. Dacă acestea se află de aceeași parte a rândului, se cere ca deschiderile spre început să preceadă toate deschiderile spre sfârșit. Regula identifică ipoteze. Un ornament cu ramuri în ambele sensuri pe W07 a invalidat versiunea care accepta orice alternanță. Două eșantioane ale aceluiași rând trebuie să aparțină traseului, înainte și după semn.

Pe W45, adnotările confirmă ambele ramuri ale fiecărei cifre și rândul aferent pentru grupurile 775, 776 și 777. Cele trei asocieri suplimentare duc acoperirea la 18 din 25. Dintre cele 26 de propuneri vizuale, 19 ating cifre 3 și 18 au și cele trei tije corecte. Cele opt propuneri neconfirmate rămân vizibile. Intervalele delimitate folosesc cinci asocieri posibile, dintre care patru confirmate. Verificarea vecinilor care trec de capetele grupului a eliminat lectura unui cap ca cifră pe W33. Cifra dintre două portative rămâne disputată.

Pentru nouă fragmente pe W33 și W45 se verifică separat cifra, cele trei capete în ordine, tijele, grinda comună și duratele sub ambele ipoteze. Toate nouă trec testul. Pe W45 la 24 de unități per pătrime, pentru 775 rezultă duratele relative 6, 6, 6 sau 4, 4, 4. Pentru fiecare dintre 776 și 777 rezultă 12, 12, 12 sau 8, 8, 8. Aceste calcule nu rezolvă apartenența la măsură. Numărul potrivirilor nominale locale rămâne 115 din 190.

Din cele șapte grupuri rămase, patru au probleme de localizare sau asociere a cifrei, iar două nu au exact cele trei tije pe o grindă detectată. În al șaptelea caz, W45 grupul 767, referința leagă capetele 53 și 54 de grinda 341 și nu leagă capul 52 de nicio grindă. Eticheta anterioară de grindă lipsă confunda această situație cu ratarea detectorului. Raportul o separă acum prin `noCommonReferenceBeam`.

```sh
node integral/ink-through-test.js
node integral/score-triplets-test.js
node integral/score-contour-review-audit.js
node integral/score-triplets-audit.js
sh integral/page-verify.sh
```

### Incertitudini separate prin bare

O tijă fără cap nu oferă abscisa unui eveniment. Anterior, o asemenea incertitudine bloca inclusiv măsurile îndepărtate de pe portativ. Ramura de revizuire adună proiecțiile capetelor cunoscute, extremităților, traseelor și liniilor din întreaga componentă a ecuațiilor de incidență. Include contactele opționale și pozițiile anterioare disponibile pentru ancorele inversate. Dacă o linie lipsește sau datele nu sunt finite, incertitudinea rămâne deschisă. O măsură care atinge intervalul de incertitudine rămâne blocată. Separarea este condiționată de ipoteza că atribuirea lipsă rămâne în limitele observate. Scrisul peste o bară și urmele lipsă pot invalida ipoteza.

| Evaluare pe 403 intervale | Inițial | Cu separare condiționată |
|---|---:|---:|
| Ordonabile | 190 | 237 |
| Blocate | 213 | 166 |
| Cu o potrivire nominală locală | 115 | 136 |
| Cu potrivire după sincronizarea portativelor | 105 | 124 |
| Lecturi nominale locale unice | 41 | 61 |
| Unice confirmate nominal | 39 | 49 |
| Unice neconfirmate | 2 | 12 |

Pe 15 pagini, 56 de incertitudini primesc limite în zece pagini. Cele 47 de intervale suplimentare se află pe opt pagini. Toate lecturile locale anterioare rămân identice. Din cele 20 de lecturi suplimentare unice, zece nu corespund adnotărilor. Condiția duratei uniforme semnalează patru dintre acestea, dar și 11 intervale care au o potrivire nominală. Nu este suficientă pentru certificare. Modelul de bază nu se modifică.

Dacă semnul unui posibil triolet are vecini, o lectură a măsurii adiacente pe același portativ poate furniza un martor independent. Sunt cerute aceeași succesiune de valori nominale, aceeași poziție a grupului activ de trei tije și o altă componentă de cerneală fără vecini concurenți. Pe W33 aceasta permite verificarea grupurilor 463 și 466. Pe W45 grupul 777 devine accesibil prin separarea incertitudinii. Șapte dintre cele opt intervale cu potrivire nominală și triolete au o variantă susținută în raportul ipotetic 3 la 2. Pe W45 între barele 19 și 18 rămâne problema grupului 771.

Controlul opțional `--reference-aliases` verifică separat duplicatele adnotărilor de bare. Pe W37 separatoarele 598 și 613 au aceeași reprezentare și trimit la același portativ 645. Barele 99 și 114 au măști identice cu 517 pixeli. Gruparea acestor referințe face ca intervalele 35–26 și 26–24 să treacă verificarea nominală, aducând totalul alternativ la 138. Tabelul păstrează adnotările originale și 136 de potriviri.

```sh
node integral/score-separated-test.js
node integral/score-contour-review-audit.js
node integral/score-local-audit.js --pen-row-contact --system-bars
node integral/score-local-audit.js --pen-row-contact --system-bars --separated
node integral/score-separated-audit.js
node integral/score-triplets-audit.js --separated
node integral/score-local-audit.js --pen-row-contact --system-bars --separated --reference-aliases
sh integral/page-verify.sh
```

### Atribuirea simultană a unui eveniment între portative

Pe V1, 61 de intervale blocate păstrează cel puțin o alegere de portativ. Se reunesc intervalele care își dispută aceeași tijă. Fiecărui eveniment îi corespunde un singur proprietar, inclusiv atunci când o grindă trece între portative. Toate ecuațiile de incidență sunt rezolvate pe reuniunea evenimentelor. O lectură ordonată cere ca evenimentele din fiecare portativ să nu se suprapună în ordinea scrierii. Ipoteza deplasării unui acord întreg nu epuizează notația între portative.

Pe 15 pagini au rezultat 19 grupuri cu 40 de intervale și 21 de intervale amânate. Enumerarea independentă a produs aceleași 1794 de combinații, dintre care 77 au durate nominale egale. Pe 22 de intervale există o potrivire locală de conținut. Aici intră 21 de lecturi cu durate nominale verificate și o pauză de măsură verificată fără durată. Numai 18 intervale, în nouă grupuri, au o potrivire comună pe toate portativele implicate. În șapte grupuri potrivirea respectă și egalitatea duratelor nominale. Niciuna dintre cele 40 de lecturi locale nu este unică. În acest lot, toate potrivirile locale au fost găsite cu atribuirea inițială bazată pe incidență. Mutarea evenimentelor pe alte portative nu a adăugat potriviri. Modelul deschide verificarea ipotezelor și expune alternativele fără a certifica proprietarul.

Cele 40 de intervale sunt disjuncte de cele 237 analizate anterior. Totalul cu cel puțin o lectură nominală potrivită devine 157 din 277 în analiza condiționată. Pauza fără durată este raportată suplimentar. Aceste totaluri nu certifică reconstrucția vocilor, a înălțimilor sau a paginilor.

Pe W27 între barele 7 și 1, două mase au un nod comun și două ieșiri pe același rând. Lobii sunt suspendați între porturi și rândul următor. Ambele mase se potrivesc pauzei 373. În ipoteza pauzei, nota disputată rămâne pe celălalt portativ. Cele trei pătrimi de acolo cer 12 unități la 4 unități pe pătrime. Timpul pauzei rămâne necunoscut. Înainte de includerea acestei ramuri, condiția ca fiecare portativ să conțină un eveniment forța o singură distribuire greșită.

Pe W07 între barele 14 și 12, lectura conformă adnotărilor însumează 50 de unități și 24 de unități, la 8 unități pe pătrime. Două brațe cu același nod se termină de o parte și de alta a proiecției capătului tijei 337. Masca tijei și cea a grinzii 448 au 100 de pixeli comuni. Capul 113 are legătură adnotată numai cu grinda 447. Luarea în calcul a ambelor grinzi reduce durata acelei note de la 4 la 2 unități. Pentru lectura nominală inițială potrivită există atunci două distribuiri ale celor 11 evenimente în voci de câte 24 de unități. Acestea sunt explicații posibile ale contradicției. Nici contactul, nici egalitatea duratelor nu demonstrează o eroare în adnotare. Graful inițial rămâne intact.

```sh
node integral/score-contour-review-audit.js
node integral/score-owner-join-test.js
node integral/score-owner-ink-test.js
node integral/score-owner-join-audit.js
sh integral/page-verify.sh
```

## 169–170 · Pauze, repetări și note întregi

Pe cele 15 pagini, din cele 126 de intervale rămase după analiza condiționată a 277 de intervale, 40 nu au evenimente. Le analizăm separat. Rezultatele de mai jos nu se adună la cele 157 de potriviri nominale.

| Ipoteză sau situație | Intervale | Verificare |
|---|---:|---|
| Pauză de măsură | 12 | Toate punctele inițiale ating măști restWhole pe portativul corect. 9 trec delimitarea și inventarul strict. |
| Notă întreagă fără punct | 12 | Toate cele 12 capete corespund pe W‑48, inclusiv portativul și inventarul între delimitatori. Două păstrează o obiecție privind bara. |
| Repetare | 1 | Pe W‑33, ambele puncte și nodurile traseului comun se află în masca repeat1Bar. |
| Același separator la ambele limite | 13 | Diagnostic prin adnotări, inclusiv două trasee peste aceeași bară în unul dintre intervale. |
| Delimitare neverificată | 1 | Pe W‑05 lipsește legătura necesară cu separatorul. |
| Evenimente ratate | 1 | Pe W‑27, portativul 2, barele 8 și 2, rămân capetele 53 și 54 și pauza de pătrime 371. |

Pe W‑27, două dintre pauze preced primul separator adnotat al portativului. Pe W‑38, 536 și 541 au aceeași mască, poziție și atribuire. Nu le-am comasat în evaluare. Din cele nouă pauze cu delimitări stricte, una păstrează alternativa bară sau notă. Pentru șase dintre celelalte opt, intersecția cere 12 unități de timp la patru unități pe pătrime. Durata reală rămâne deschisă.

Pe W‑48 conturul 156 poate aparține portativului 0 sau 1. Sub ipoteza de acoperire cu câte un eveniment, al doilea interval necesită conturul, iar primului îi rămâne pauza. Testul exhaustiv compară potrivirea cu enumerarea pe toate cele 4096 de triple de domenii construite din trei capete și opțiunea unei pauze locale. Sunt permise inclusiv domenii vide. Nu utilizăm distanța dintre bare pentru a declara un separator dublu. Intervalul ratat pe W‑27 arată de ce absența evenimentelor detectate nu demonstrează identitatea limitelor.

Verificarea prin rotații a traseului folosește cele patru orientări ale unei grile, cu întreruperi independente pe ambele părți. Pen Test al motorului original rămâne identic cu referința. Amprenta întregului rezultat experimental include noile câmpuri de revizuire și se schimbă la adăugarea lor. Testul pe imagine anonimă verifică repetabilitatea și păstrarea pixelilor.

```sh
node integral/score-contour-review-audit.js
node integral/ink-row-route-test.js
node integral/score-single-event-test.js
node integral/score-empty-rest-audit.js
node integral/score-empty-boundary-audit.js
node integral/page-ink-test.js
sh integral/page-verify.sh
```

## 171 · Două capete comune cu rândurile și o pauză ramificată

Pe W‑27, portativul 2, intervalul 8–2, o tijă ajunge la o ramură cu buclă pe rând. Cealaltă ajunge la o bifurcație între rânduri. Două rânduri unesc direct intersecțiile tijelor, în aceeași ordine. În imaginea originală se verifică împreună circuitul și traseele terminale. Înainte de pereche apare o structură ramificată între trei rânduri consecutive. În audit, toate cele șapte noduri ale sale ating masca pauzei de pătrime 371.

Căutarea vizuală aplicată la toate cele 403 intervale produce o singură propunere comună pe V1. În proiecția separată, capetele 53 și 54 sunt legate de tijele 207 și 208. Ambele puncte ale capetelor se află în măștile de referință. Verificarea strictă confirmă și delimitatorii, portativul, inventarul, ordinea și duratele lecturii compatibile. Toate cele 19 întreruperi individuale ale cernelii pe graful fixat retrag partea corespunzătoare a propunerii. Acest test nu reextrage scheletul după perturbare.

| Evaluare V1 prin segment | Graf inițial al etapei | Cu proiecția perechii |
|---|---:|---:|
| Capete principale localizate | 2438 | 2440 |
| Tije localizate | 2265 | 2267 |
| Relații cap–tijă recuperate | 2415 | 2417 |
| Localizări false de capete | 159 | 159 |
| Localizări false de tije | 161 | 161 |

Cu evaluarea alternativă care folosește traseele disponibile se obțin 2272 de tije și 2420 de relații cap–tijă. Tijele noi sunt evaluate prin segment în ambele moduri. Se păstrează fiecare asociere anterioară de cap, tijă și grindă. Lista de erori și numărul relațiilor neverificabile rămân neschimbate.

Sumele admise local în modelul restrâns sunt 12, 16, 16 și 20. Portativele vecine cer 12. La patru unități pe pătrime rămâne pauza de pătrime urmată de două pătrimi. Nu rezultă automat un metru sau înălțimi. Un test sintetic a invalidat ordonarea după întreaga proiecție a tijelor. După folosirea rădăcinilor, cele patru rotații și cele trei deformări pentru fiecare rotație trec verificarea, inclusiv retragerea buclei.

### Contraexemplu pentru separatoare

Am testat o ipoteză independentă pe toate cele 403 intervale. Patru au fiecare rând legat direct între bare și fiecare spațiu închis prin două muchii laterale, cu cerneală verificată pe tot circuitul. În trei cazuri cele două bare corespund unui singur separator de referință. În al patrulea caz, pe W‑48, portativul 1, intervalul 6–9, s-ar pierde nota întreagă 127. Păstrăm testul de infirmare. Nu comasăm automat barele.

```sh
node integral/score-contour-review-audit.js
node integral/pen-row-forks-test.js
node integral/score-row-forks-audit.js
node integral/score-bar-cells-audit.js
node integral/page-ink-test.js
sh integral/page-verify.sh
node test/pentest.js
```

## 172 · Poziții pe portativ și intervale diatonice

Pe W‑27, capul 53 se află pe rândul central, iar 54 în spațiul imediat deasupra. Prima joncțiune are bucla pe traseul comun cu rândul. Cealaltă are o ramificație între rânduri consecutive și atinge rândul vecin. Verificarea folosește din nou cerneala originală și legăturile cu tijele. Ambele poziții corespund relațiilor explicite din adnotări. Rezultă o urcare de o treaptă diatonică dacă se păstrează aceeași cheie. Pentru cheia Do, cele cinci ancore testate dau F3–G3, A3–B3, C4–D4, E4–F4 sau G4–A4. Referința identifică simbolul cheii fără să precizeze ancora. Nicio variantă nu este exportată automat.

Pe graful anterior proiecției, pentru un cap cu masă identificată univoc verificăm pixelii, rândurile portativului și existența unor probe de cerneală de ambele părți pe direcția rândului. Atingerea unei linii este compatibilă și cu un cap din spațiul vecin. Printre cazurile comparabile cu traversare, 428 au poziția pe acel rând și 251 au altă poziție. Alte două cazuri au linii suplimentare. Nici separarea lobilor prin rând nu este suficientă, cu 109 potriviri și 13 nepotriviri dintre traversările cu lobi de ambele părți. De aceea păstrăm și spațiile adiacente. O masă completă cuprinsă între două rânduri, fără contact cu traseele care o încadrează, propune spațiul. Pentru o masă divizată sau o ipoteză păstrăm și rândurile adiacente.

| Audit pe 15 pagini | Număr |
|---|---:|
| Capete cu propuneri de poziție | 985 |
| Fără corespondent, inclusiv șase cu propunere unică | 24 |
| Cu linii suplimentare, în afara comparației | 2 |
| Cu rând sau spațiu de referință în domeniu | 959 din 959 comparabile |
| Poziții unice confirmate | 207 din 207 comparabile |
| Diferențe între perechi de capete cu referința admisă | 200 din 200 comparabile |
| Diferențe unice confirmate | 14 din 14 comparabile |

Cele 207 poziții erau deja corecte în câmpul geometric anterior. Noua verificare nu se adună la numărul de note recuperate. Dintre cele 959 de capete comparabile, unul este mic. Două dintre cele 202 perechi propuse nu au putut fi verificate. Auditul diferențelor verifică pozițiile capetelor, fără a certifica ordinea completă în voce.

### Linii suplimentare

Din 487 de capete principale cu linii suplimentare, 29 lipsesc și 30 nu au portativul corect confirmat. Din restul de 428, 120 nu au poziție numerică. Pentru 217 sunt detectate global toate liniile lor de referință. Separat, examinarea relațiilor cap–linie găsește 142 fără legături, 51 cu cel puțin un fragment care nu atinge exact o mască de linie, 54 cu inventar incomplet și 181 cu inventar complet prin contact. În 65 din aceste 181 de cazuri mai multe fragmente ating aceeași mască. Contactul cu o mască este doar un diagnostic. Nu justifică singur identificarea unei linii sau atribuirea ei unui cap.

```sh
node integral/score-contour-review-audit.js
node integral/score-row-forks-audit.js
node integral/score-position-test.js
node integral/score-position-audit.js
node integral/score-ledger-position-audit.js
sh integral/page-verify.sh
```

## 173–174 · Linii suplimentare prin cap și peste tijă

Am urmărit două situații în graful complet. În prima, două brațe libere ies din masa unui cap în părți opuse pe direcția portativului. Fiecare are pixeli exteriori și un drum prin cerneala originală până la același lob. În a doua, o linie traversează o tijă între marginea portativului și un singur cap exterior. La acorduri, regula lasă proprietarul deschis dacă mai multe capete sunt dincolo de intersecție. Pentru o traversare recunoscută anterior se verifică din nou traseul către marginea portativului în contextul atribuirii actuale.

| Evaluare V1 | Înainte | Cu proiecția |
|---|---:|---:|
| Linii suplimentare găsite din 717 | 387 | 402 |
| Trăsături false | 201 | 201 |
| Capete fără legături din cele 428 cu portativ corect | 142 | 124 |
| Inventare complete prin contact cu măștile | 181 | 203 |
| Inventare complete cu fragmente duplicate | 65 | 55 |

Cele 53 de propuneri cuprind 27 de atribuiri pentru linii existente, 16 ipoteze noi și 10 reuniri de fragmente deja etichetate. Pentru fiecare propunere, mulțimea măștilor de linie atinse prin eșantioanele originale conține o singură linie legată de capul de referință. În două cazuri de pe W‑47 numai un braț atinge masca. Din cele 16 ipoteze noi, 15 adaugă linii la numărul găsit de evaluator. Pe W‑01, linia 385 este atinsă de ambele fragmente, dar nu aduce o localizare nouă. Nu completăm artificial eșantioanele dintre fragmente. Evaluatorul păstrează toate liniile detectate anterior și lista erorilor fizice rămâne identică.

Pe W‑40, pentru două legături cap–linie portativul inițial diferă de cel adnotat. În ambele cazuri, alternativa corectă apare în lista portativelor posibile. Legătura locală nu rezolvă proprietarul. Aceste propuneri nu atribuie înălțimi.

### Reuniri și contraexemple

Un traseu și o joncțiune comune au fost insuficiente pe W‑05. Pentru capul 118, trăsăturile 804 și 805 ating liniile diferite 543 și 544. Acum cerem capete libere pe părți opuse și verificăm fie tija care traversează nodul, fie drumurile prin masa aceluiași cap. Conflictele între portative și suprapunerile cu alte reuniri rămân deschise.

Etapa suplimentară reunește 70 de fragmente în 26 de grupuri și amână patru propuneri. Fiecare reunire acceptată are aceeași linie de referință pentru toate fragmentele sale. La cele 203 inventare complete, înainte de grupare există 73 de inventare cu duplicate. După grupare rămân 55. Dintre cele 65 inițiale sunt rezolvate 15. Celelalte cinci rămase până la 55 aparțin inventarelor devenite complete în această etapă.

Probele sintetice verifică patru orientări, întreruperi și apariția unui al doilea proprietar. Pe grafurile V1 fixate, eliminarea individuală a câte unui pixel din fiecare muchie testată retrage propunerea corespunzătoare în 40 de probe pe brațe, 151 pe traversări și 83 pe reuniri. Nu reextragem scheletul după fiecare perturbare.

```sh
node integral/score-contour-review-audit.js
node integral/score-ledger-ports-test.js
node integral/score-ledger-ports-audit.js
node integral/score-ledger-ink-test.js
node integral/page-ink-test.js
sh integral/page-verify.sh
node test/pentest.js
```

## 175 · Liniile ascunse în componentele capetelor

Dintre cele 124 de capete fără legături rămase la etapa 174 pe portativele corecte, 49 nu aveau nici măcar o muchie din lista trăsăturilor disponibile care să atingă măștile liniilor lor. Graful inițial păstra însă trasee deja asociate cu desenul capului. Verificarea acestora a recuperat câte o linie pentru 30 dintre cele 49 de capete.

Pentru capetele desprinse, componenta de cerneală trebuie să rămână în exteriorul portativului. Capătul opus al tijei trebuie să ajungă cel puțin la marginea acestuia. În arborele componentei, extremitățile de pe direcția rândurilor încadrează celelalte ramuri, iar traseul dintre ele este confirmat prin continuările din noduri sau printr-o primitivă comună. Pentru capetele lipite urmărim arborele de la joncțiunea cu tija. Cerem o ramură distinctă de drumul dintre extremități și un singur cap exterior extrem în acord. Orice competiție între propuneri pentru aceeași muchie sau același cap suspendă selecția.

### Ipoteze infirmate

Pe W‑21 o literă dintr-un tril producea aceeași bifurcație ca un cap desprins, însă ambele capete ale presupusei tije rămâneau în afara portativului. Cerința ca tija însăși să înceapă în exterior și să traverseze marginea excludea și note reale. Am păstrat testul asupra relației dintre cap și extremitatea opusă a tijei. Pentru capetele lipite, două brațe fără dovada unei ramuri separate au produs candidați falși pe W‑05 și W‑43. În plus, la acorduri era posibilă atribuirea aceleiași linii mai multor capete fără justificare.

| Evaluare V1 | Etapa 174 | Etapa 175 |
|---|---:|---:|
| Linii suplimentare detectate din 717 | 402 | 433 |
| Trăsături false | 201 | 201 |
| Capete fără legături dintre cele 428 cu portativ corect | 124 | 94 |
| Inventare complete prin contact cu măștile | 203 | 232 |

Pe opt pagini apar 22 de trasee prin capete desprinse și nouă prin capete lipite. Toate cele 31 de trasee au câte o singură mască de linie atinsă, legată în referință de capul asociat. Pentru două trasee, unele muchii individuale nu ating masca. Lista de linii noi confirmate de evaluator coincide cu cele 31 de măști. Atribuirile anterioare de capete, tije și grinzi și lista de erori la linii rămân identice în ambele moduri de evaluare.

Pe W‑07, capul 92 corespunde capului adnotat 65. Linia 540 este asociată corect. Portativul inițial 2 este greșit, iar 3 se află între alternativele păstrate. Cazul rămâne în afara indicatorilor condiționați de portativul corect. Rezultatele nu certifică înălțimea.

Pe V1, întreruperea individuală a cernelii pe 86 de muchii ale componentelor desprinse și 38 de muchii ale componentelor lipite retrage propunerile afectate. Testul lucrează cu graful fixat și izolează tija investigată. Cele 24 de configurații sintetice combină patru orientări, trei deformări și cele două tipuri de legătură. Se verifică traseele pixel cu pixel, întreruperile și refuzul atribuirii în cazurile ambigue.

```sh
node integral/score-contour-review-audit.js
node integral/score-ledger-ports-audit.js
node integral/score-ledger-core-test.js
node integral/score-ledger-core-audit.js
node integral/score-ledger-core-ink-test.js
node integral/page-ink-test.js
sh integral/page-verify.sh
node test/pentest.js
```

### 176. Linie suplimentară cu un singur braț vizibil

Pe V1, simpla apariție a unui braț liber pe partea opusă tijei a produs contraexemple inclusiv în primul spațiu exterior. Un cap scris rapid poate avea acolo un capăt de trăsătură liber. Am renunțat la criteriul părții tijei și am confruntat ordinea brațului față de portativ cu necesarul de linii pentru treapta citită. O treaptă greșită rămâne o sursă de eroare. Nu folosim această ipoteză ca să certificăm treapta din care a fost dedusă.

Pe cele 15 pagini, 8 fragmente noi au fiecare o singură mască de linie, atribuită aceluiași cap în adnotări. Cinci sunt pe W45 și trei pe W48. Patru ating criteriul de acoperire al evaluatorului, iar patru au numai acoperire parțială. Liniile găsite cresc de la 433 la 437 din 717, cu aceleași 201 detecții false. Din 428 de capete principale potrivite pe portativul corect cu linii în referință, 86 rămân fără legături față de 94 înainte. Inventarele exacte de identificatori cresc de la 232 la 240. Inventarul poate fi exact și când fragmentul acoperă doar o parte din linie.

Auditul compară identitățile anterioare în ambele moduri de evaluare a tijelor. Cu graful fixat, întreruperea fiecărui braț în copia imaginii retrage asocierea în 8/8 cazuri. Testul sintetic verifică patru orientări, o treaptă lipsă, primul spațiu exterior și o revendicare concurentă. Evaluarea folosește lotul de dezvoltare.

```sh
node integral/score-contour-review-audit.js
node integral/score-ledger-ports-test.js
node integral/score-ledger-ports-audit.js
node integral/score-ledger-core-audit.js
node integral/score-ledger-arm-audit.js
```

### 177. Traversări succesive ale aceleiași tije

Pe W43, graful păstra deja acordul candidat și traseele traversărilor, fără legături între traversări și notele exterioare. Prima linie deservește două note, a doua doar nota extremă. Pe cele 15 pagini, proiecția trece de la 437 la 439 de linii din 717, cu aceleași 201 detecții false. Din cele 428 de capete evaluate cu linii necesare, rămân 84 fără legături și 242 cu inventar exact. Există un singur lanț eligibil în V1. Întreruperile individuale pe cele 12 muchii retrag propunerea pe graful fixat. Testul sintetic acoperă 24 de combinații de orientare, deformare și sens de memorare a muchiilor.

Auditul separat al atribuirilor include toate capetele principale potrivite pe portativul corect, inclusiv cele fără linii necesare. O relație distinctă cere ca fragmentul să atingă masca unei singure linii și adnotarea capului să indice acea linie. Din 612 relații așteptate, numărul celor corecte crește de la 437 la 440. Rămân 172 lipsă și 4 atribuiri distincte greșite. Separat, 174 de fragmente repetă o pereche deja numărată, 83 nu ating o mască de linie și 3 ating mai multe. Alte 105 atribuiri nu au un cap principal potrivit și 17 au portativul greșit. Un fragment nu are proprietar. Indicatorii pe fragmente nu se adună cu cei pe linii fizice.

Cele patru conflicte apar pe W38, W40, W43 și W46. Pe W43, fragmentul 186 de pe continuarea tijei rămâne atribuit capului 4, chiar dacă atinge linia 398 a capetelor 223 și 224. Toate cele patru conflicte apar la poziții provizorii care nu cer linii. Retragerea după poziție ar pierde și 37 de perechi corecte, dintre care trei în acorduri. Păstrăm contradicția pentru verificarea proprietății și a poziției.

```sh
node integral/pen-chord-arms-test.js
node integral/score-contour-review-audit.js
node integral/score-ledger-chain-audit.js
node integral/score-ledger-links-audit.js
sh integral/page-verify.sh
node integral/page-ink-test.js
node test/pentest.js
```

### 178. Atribuiri concurente la marginea portativului

Pe cele 15 pagini V1, proiecția revizuiește opt fragmente. Din cele 612 perechi cap–linie așteptate pentru capete principale potrivite pe portativul corect, păstrează individual 440/440 perechi corecte anterioare. Atribuirile distincte greșite cu mască univocă scad de la 4 la 0, iar 172 de relații lipsesc în continuare. Acest zero exclude capetele nepotrivite, portativele greșite, fragmentele fără mască și cele cu măști multiple. Fragmentele fără proprietar cresc de la unu la șapte. Detectarea liniilor rămâne la 439/717 cu 201 false.

- W38. Ambele brațe ale liniei 690 indică acum capul exterior. Unul îl includea deja. Numărul de perechi corecte distincte rămâne același.
- W40. Fragmentul 203 corespunde liniei 114 a capului 132. Referința îl plasează pe portativul 1, iar motorul pe 0. Poziția lipsește, deci păstrăm numai alternativa cu portativele 0 și 1. Un audit inițial a depistat că atribuirea directă ar fi mutat eroarea în afara subsetului verificat.
- W43. Fragmentul 186 de pe continuarea tijei nu mai revendică nota interioară. Traversările deja găsite rămân disponibile separat.
- W46. Referința are două doimi cu punct pe aceeași tijă. Motorul păstrează încă un singur cap. Cele patru fragmente rămân suspendate. Nici separarea capetelor, nici atribuirea punctelor nu este rezolvată.

Cele 24 de configurații sintetice combină patru orientări, ambele margini și trei deformări. În 18 verificări asupra propunerilor V1, întreruperea cernelii pe fragment ori pe componentele izolate retrage modificarea afectată, cu graful fixat. Unele întreruperi ale aceleiași componente sunt verificate pentru mai multe fragmente.

```sh
node integral/score-contour-review-audit.js
node integral/score-ledger-order-test.js
node integral/score-ledger-order-audit.js
sh integral/page-verify.sh
node integral/page-ink-test.js
node test/pentest.js
```

### 179. Două capete goale unite și două puncte

Pe W46, fețele 287 și 299 sunt separate de o muchie a ultimului rând. Fețele 305 și 308 sunt separate de o muchie a fragmentului 357. Cele două capete proiectate corespund adnotărilor 56 și 57. Ambele au tija 316, cu punctele 625 și 626 în ordinea capetelor. Al doilea cap are linia 713. Primul centru este pe cerneala portativului în golul notei. Auditul verifică pentru fiecare regiune închisă contactul cu masca adnotată a conturului și verifică distinct proprietarii punctelor.

Durata de referință este 12 unități la 4 unități pe pătrime. Domeniul tijei permite încă 8 sau 12 unități. Citirea punctată corespunde referinței, dar nu este impusă de măsură. Numărul punctelor detectate rămâne 170 deoarece ambele componente erau deja în semnalul inițial.

În proiecția pornită de la etapa 178, capetele găsite cresc de la 2438 la 2439, cu aceleași 159 detecții false. Relațiile cap–tijă cresc de la 2415 la 2416, cu aceeași eroare verificabilă. Prin aplicarea cumulată și a ipotezelor W27 se obțin pe cele 15 pagini 2441/2542 capete, 2267/2337 tije prin segment, 2418/2540 legături cap–tijă și 439/717 linii suplimentare. Prin trasee se obțin 2272 tije și 2421 legături cap–tijă. Numărătorile sunt condiționate de proiecție.

Un singur caz V1 îndeplinește condițiile. În opt perturbări pe graful fixat, modificarea unui pixel din fiecare față, punct sau muchie comună retrage propunerea. Testul sintetic acoperă 24 de combinații de orientare, deformare și margine de portativ, inversarea ordinii componentelor, lipsa unei muchii comune și un domeniu ritmic restrâns.

```sh
node integral/score-contour-review-audit.js
node integral/score-divided-chord-test.js
node integral/score-divided-chord-audit.js
sh integral/page-verify.sh
node integral/page-ink-test.js
node test/pentest.js
```

### 180. Două contururi comune la extremitatea unei tije

Pe W40, fețele 83 și 63 închid golurile a două capete, iar fața 70 ocupă spațiul dintre contururi și tijă. Capetele corespund notelor 105 și 104 în spațiile cu indicii 3 și 2 de sus în jos. Împart tija 22 cu nota 106. Singura opțiune păstrată pentru această tijă are 16 unități la 8 unități pe pătrime și corespunde valorii scrise pentru fiecare dintre cele trei note simultane. Legăturile de prelungire nu au fost reconstruite în acest pas.

Proiecția cumulată pe 15 pagini trece de la 2441 la 2443 capete principale găsite din 2542, cu aceleași 159 de detecții false. Relațiile cap–tijă prin segment cresc de la 2418 la 2420 din 2540. Rămâne o atribuire falsă verificabilă. Potrivirile individuale vechi sunt păstrate în ambele moduri ale evaluatorului. Un singur acord din V1 îndeplinește condițiile. Întreruperile pe cele nouă muchii și alterarea celor trei regiuni de hârtie retrag fiecare propunerea pe graful fixat. Testul sintetic acoperă 24 de combinații de orientare, sens și deformare, inclusiv refuzul unei muchii revendicate de un simbol și al unei joncțiuni fără continuitate.

Inventarul complet al celor 99 de capete lipsă consideră toate tijele adnotate pentru fiecare cap. Două capete nu au tijă în referință, iar 45 nu au nicio tijă potrivită. Pentru celelalte 52, șase nu au capete asociate tijelor găsite, 17 au doar asocieri fără corespondent, două au asocieri mixte și 27 au doar asocieri cu capete potrivite. Un cap potrivit nu certifică relația cu tija. Inventarul este exclusiv pentru audit. Nu intră în detector.

```sh
node integral/score-contour-review-audit.js
node integral/score-divided-chord-audit.js
node integral/score-chord-rings-test.js
node integral/score-chord-rings-audit.js
node integral/score-missing-heads-audit.js
sh integral/page-verify.sh
node integral/page-ink-test.js
node test/pentest.js
```

### 181. Două capete atribuite unor semne desprinse

Pe W43, capul 83 ocupa componenta punctului 391. Ramura tijei trece prin rândul central al portativului. Poziția propusă atinge masca notei 98, iar tija și punctul sunt legate explicit de această notă în adnotare. Pentru 16 unități pe pătrime, modelul inițial admitea doar 8 unități. După mutare admite 8 și 12. Referința confirmă optimea cu punct, dar sistemul de ecuații nu elimină alternativa simplă.

Pe W01, capul 138 ocupa cifra 7 a unui grup. Cerneala componentei se întinde peste alte note ale grupului. Ea rămâne separată de extremitatea liberă a tijei care traversează linia suplimentară. Noua ancoră este în masca notei 60. Adnotările confirmă tija, linia suplimentară și o grindă comună. Motorul nu citește cifra și nu aplică un raport de septolet. Valorile nominale nu stabilesc durata de redare.

Proiecția cumulată pe V1 trece de la 2443 la 2445 capete din 2542, cu 157 false față de 159. Relațiile cap–tijă prin segment cresc de la 2420 la 2422, cu o eroare și 179 neverificabile. Prin trasee se regăsesc 2425 de relații, cu o eroare și 174 neverificabile. Punctele cresc de la 170 la 171 din 212 cu aceleași 15 false. Toate potrivirile anterioare ale capetelor sunt păstrate. Au rămas 97 de capete lipsă.

Pe graful fixat, 11 întreruperi ale cernelii retrag fiecare propunerea corespunzătoare. Cele 48 de verificări sintetice combină orientări și deformări, refuzul componentelor deja revendicate, al unei ramuri fără continuitate și al unui semn de grup care ajunge să atingă tija. Fiecare mecanism are un singur exemplu pozitiv în lotul de dezvoltare.

```sh
node integral/score-contour-review-audit.js
node integral/score-chord-rings-audit.js
node integral/score-dot-displacement-test.js
node integral/pen-group-displacement-test.js
node integral/score-dot-displacement-audit.js
node integral/score-missing-heads-audit.js --displaced
sh integral/page-verify.sh
node integral/page-ink-test.js
node test/pentest.js
```

### 182. Acord pe portativul vecin și discrepanță de adnotare

Pe W40, capetele 57, 58 și 59 corespund adnotărilor 308, 309 și 310. Toate indică portativul 601 și grinda 249. Numai 309 și 310 indică explicit tija 176. Capul 308 nu indică nicio tijă. Motorul păstrează legătura candidat 57–60 pe baza continuității cernelii. Evaluatorul o numără în continuare drept greșită. Această discrepanță nu dovedește o eroare a adnotatorului. Nici referința, nici evaluatorul nu au fost modificate.

În proiecția condiționată, acordul trece pe portativul 4, numerotat de la zero. Cele trei valori scrise coincid cu singura opțiune ritmică locală, 4 unități din 8 pe pătrime. Înălțimea capului 57 rămâne deschisă. Brațele liniilor 382 și 383 sunt atribuite lui 57, iar 383 rămâne și la 58. Adnotarea indică 383 inclusiv pentru 59. Această relație nu se deduce din traseul până la rândul exterior și nu a fost adăugată.

Pe cele 15 pagini, capetele principale potrivite și pe portativul corect cresc de la 2414 la 2415 din 2445 localizate. Din cele 30 rămase, 26 au alt portativ decât cel de referință, iar patru au portativ nedeterminat. Liniile recuperate cresc de la 439 la 440 cu brațele și la 441 din 717 cu traseele interioare, păstrând cele 201 detecții false. Toți cei 63 de pixeli ai celor două trasee interioare se află în cerneală și în măștile liniilor respective. Celelalte rezultate de detecție și relațiile cap–tijă și tijă–grindă rămân identice în ambele moduri ale evaluatorului.

Un singur acord din V1 îndeplinește condițiile. Întreruperea individuală pe nouă muchii retrage propunerea pe graful fixat. Testul sintetic verifică 24 de configurații rotite, deformate și cu direcții opuse, plus refuzul unei discontinuități și al lipsei legăturii prin masă.

```sh
node integral/score-contour-review-audit.js
node integral/score-dot-displacement-audit.js
node integral/pen-staff-chain-test.js
node integral/score-staff-chain-audit.js
sh integral/page-verify.sh
node integral/page-ink-test.js
node test/pentest.js
```

## 183. Note între portative

În proiecția de revizuire, o relație reciprocă unică între cap și tijă permite examinarea unei alternative deja prezente. Traseul confirmat de cerneală trebuie să rămână între rândurile exterioare. Se verifică ordinea capătului liber, a extremității spre cap și a capului în cadrul portativului. Un traseu care nu ajunge exact la extremitatea declarată cere și o a doua tijă cu traseu exact pe aceeași grindă. Ipoteza că nota aparține portativului spre care se îndreaptă capul are contraexemple pe W01 și W48 dacă este folosită singură. Nici condițiile cumulate nu dovedesc apartenența în scrierea pe două portative.

Pe 15 pagini V1 apar 10 mutări pe W07, toate confirmate de adnotări, fără pierderi. Dintre cele 2445 capete principale regăsite, 2425 au portativul corect față de 2415 anterior. Nouă dintre cele zece liste de durate includ valoarea de referință. Una o exclude. Poziția și durata rămân neafirmate pentru toate zece. Cele 11 întreruperi separate de cerneală retrag propunerea corespunzătoare pe graful fixat. Ambele moduri de potrivire păstrează detecțiile și relațiile auditate.

După etapa 182 se rulează succesiv `node integral/pen-gap-staff-test.js` și `node integral/score-gap-staff-audit.js`.

## 184. Cap separat de tija care intră pe portativ

Pentru o legătură reciprocă unică deja semnalată prin gol, capul trebuie să se afle între portative vecine. De la capătul tijei dinspre cap se urmăresc continuările din graf până la rândul exterior al portativului tijei. Se cer cele două brațe ale rândului și continuarea tijei în interior, cu cerneală neîntreruptă. O tijă care pleacă din masa capului nu este eligibilă. Fără separare, pe W40 s-ar muta greșit capul 87. Legătura peste gol rămâne o premisă a grafului de intrare și nu este demonstrată de traversarea rândului.

Pe W33 sunt cinci propuneri. Pe întregul V1 crește de la 2425 la 2430 numărul capetelor localizate și atribuite portativului de referință din 2445 localizate. Toate cele cinci legături cap–tijă sunt confirmate în ambele moduri ale evaluatorului. Toate cinci păstrează o durată compatibilă, trei au câte două opțiuni. Poziția și durata rămân deschise. Detecțiile și relațiile auditate rămân identice. Testul întrerupe separat 22 de trasee pe graful fixat și verifică 24 de configurații sintetice.

După etapa 183 se rulează `node integral/pen-row-entry-test.js` și `node integral/score-gap-staff-audit.js --row-entry`.

## 185–186. Atribuire comună a contururilor fără tijă

Pentru fiecare contur gol fără portativ se cer două bare consecutive care cuprind toate traseele conturului pe fiecare portativ candidat. O alternativă fără limite verificate păstrează problema deschisă. În ipoteza unei singure voci cu o notă întreagă ce umple măsura, evenimentele deja prezente exclud măsura. Se fixează pe rând fiecare alegere și se caută un cuplaj care atribuie contururile rămase unor măsuri distincte. Numai alegerea comună tuturor soluțiilor intră în proiecția condiționată. Polifonia, acordurile, măsurile mai lungi și erorile de delimitare pot invalida premisele. Nu se certifică metrul, durata sau înălțimea.

Pe W48 trei dintre patru atribuiri sunt unice folosind capetele și simbolurile detectate. Pentru a patra, ambele măsuri par libere. Analiza separată a pauzelor găsește însă o singură pauză de măsură candidată pe portativul superior între aceleași bare, fără indiciu de repetiție. Dintre cei 40 de pixeli ai traseului, 36 apar în masca pauzei întregi. Întreruperea separată a fiecăreia dintre cele trei muchii retrage dovada, iar fără ea ambele atribuiri redevin posibile.

Proiecția cumulată pe V1 crește de la 2430 la 2433 și apoi la 2434 de capete principale pe portativul de referință din 2445 localizate. Toate cele patru sunt note întregi în adnotări. Cele 11 diferențe rămase sunt atribuiri greșite. Ambele moduri de potrivire păstrează aceleași detecții și relații auditate. Cuplajul este verificat față de enumerare exhaustivă pentru toate cele 512 grafuri bipartite de dimensiune 3 pe 3.

După etapa 184 se rulează `node integral/score-whole-owner-test.js` și `node integral/score-whole-owner-audit.js`.

## 187. Brațele liniilor și grinda comună

Pe V1 simpla ordine a trăsăturilor marcate drept linii suplimentare ar produce 26 de propuneri. Cinci ar ajuta, 19 ar schimba o atribuire corectă și două nu au corespondent verificabil. Ipoteza restrânsă cere brațe pe părți opuse care intră prin puncte distincte în masa capului, o altă tijă cu capetele pe portativul vecin și traseu de cerneală între capetele libere pe grinda comună. Portativul tijei este păstrat. Conflictul de apartenență se caută atât la portativul capului cât și la cel al tijei.

Pe W40 toate cele patru portative propuse coincid cu referința. Numărul cumulat crește de la 2434 la 2438 din 2445. Toate cele patru au conflict de apartenență cu tija, iar pentru capetele 26 și 54 adnotarea nu susține legătura comună prin grindă cu vecinii folosiți. La grinda 241, vecinul adnotat este capul mic 497 în locul celui principal 276. La grinda 249, adnotarea nu include capul 314. Numai trei liste de durate din patru conțin durata de referință. Nicio durată nu este afirmată. Auditul întrerupe opt brațe și fiecare muchie din fiecare traseu prin grindă.

## 188. Contactul cu rândul exterior

Pentru o legătură de graf fără extremitate de cap declarată, se verifică dacă traseul tijei între portative are vreo continuare printr-o intersecție cu un rând al portativului de origine. În absența traversării se cere fie o întâlnire cu rândul exterior care continuă prin nod, fie o grindă incidentă comună cu o altă tijă aflată în aceeași situație. Ipoteza depinde de vizibilitatea traversărilor în graf. O întrerupere în scris le poate ascunde.

Pe W43 cele trei atribuiri, legăturile cu tijele și cele trei incidențe cu grinzile coincid cu adnotările. Toate trei includ durata de referință. Două au câte două opțiuni. Cele cinci întreruperi separate retrag ipotezele. Ambele verificări sintetice din etapele 187 și 188 includ câte 24 de configurații.

Pe 15 pagini, ambele moduri de potrivire păstrează detecțiile și relațiile auditate. În proiecția cumulată, 2441 dintre 2445 de capete principale localizate sunt pe portativul corect. Cele patru diferențe rămase sunt pe W40, capetele 27, 28, 132 și 134. Cele 97 de capete nelocalizate nu intră în acest numitor.

O explorare separată a traseelor cu două extremități libere care încadrează capul între portative găsește și legături de expresie, tenuto și paranteze de triolet. Chiar pe W40 liniile suplimentare 361 și 1103 din graf corespund unor capete deja pe portativul corect, 25 și 86. Simplul fapt că o asemenea linie este între cap și portativul vecin nu autorizează mutarea.

```sh
node integral/pen-beam-owner-test.js
node integral/score-gap-staff-audit.js --beam-owner
node integral/pen-gap-contact-test.js
node integral/score-gap-staff-audit.js --gap-contact
sh integral/page-verify.sh
node integral/page-ink-test.js
node test/pentest.js
```

## 189. Linii suplimentare libere între portative

Traseul trebuie să aibă două extremități libere, să încadreze capul în ordinea scrierii și să se afle între acesta și rândul exterior al portativului vecin. Se cer alte tije de pe portativul inițial cu capete pe cel vecin, prin aceeași grindă sau de ambele părți în ordinea scrierii. Un traseu revendicat de mai multe capete se păstrează deschis. Relația cu linia nu schimbă portativul notei.

Pe 15 pagini V1 apar șase trasee pe W40, toate confirmate de măștile liniilor și de legăturile cu capetele. Ambele moduri de potrivire păstrează toate liniile anterioare. Acoperirea crește de la 441 la 447 din 717, cu aceleași 201 detecții false. Întreruperea individuală a cernelii retrage toate cele șase propuneri. Testul sintetic include și trasee care trec de partea opusă a capului și refuzul unui contact suplimentar.

După etapa 188 se rulează `node integral/pen-gap-ledger-test.js` și `node integral/score-gap-ledger-audit.js`.

## 190. Acord cu două mase legate de un braț de linie

În interiorul regiunii delimitate de cap și de linia liberă din etapa 189, un braț al capului cunoscut ajunge într-o a doua masă fără gol. Două brațe cu același identificator de trăsătură ies din această masă în părți opuse. Se cer trasee de cerneală de la intrare la ambele brațe. Cele două capete pot forma un acord pe tija comună, cu linia liberă și linia prin masa interioară comune ambelor note. Atribuirea la portativul vecin și interpretarea de acord sunt condiționate. Umplerea capului nou, pozițiile și durata rămân neafirmate.

În proiecția V1, pe W40 cele două capete au corespondentele 278 și 530, tija 544, liniile 364 și 365 și portativul 599. Singura durată locală coincide cu valoarea adnotată pentru ambele note. Întreruperea individuală pe cele patru muchii retrage propunerea. Testul sintetic acoperă 24 de configurații rotite, inversate sau deformate și verifică și refuzul unor brațe fără trăsătură comună.

Pe 15 pagini, capetele cresc de la 2445 la 2446 din 2542 cu aceleași 157 false. Relațiile cap–tijă cresc de la 2422 la 2423 prin segment, păstrând conflictul anterior. Liniile suplimentare cresc de la 447 la 448 cu aceleași 201 false. Toate potrivirile anterioare se păstrează în ambele moduri. Din cele 2446 de capete principale regăsite, 2443 au portativul corect. Cele trei diferențe sunt 27, 132 și 134 pe W40.

După etapa 189 se rulează `node integral/pen-gap-chord-test.js` și `node integral/score-gap-chord-audit.js`.

## 191. Succesiuni de linii între cap și portativul vecin

Pentru o linie liberă confirmată de etapa 189, se cer tije vecine de ambele părți cu capete pe celălalt portativ. Se caută niveluri de cerneală distincte, ordonate fără suprapunere. O trăsătură atașată trebuie să continue prin nodul comun cu tija și să încadreze capul. În proiecția condiționată se mută evenimentul, iar poziția și durata rămân neafirmate.

Pe W40 se recuperează două atribuiri și o linie, cu cele patru relații cap–linie confirmate. Pentru una dintre note rămân două durate, pentru cealaltă una singură. În ambele cazuri există o variantă compatibilă. Pe cele 15 pagini rezultă 2445 de capete pe portativul corect din 2446 localizate și 449 de linii suplimentare din 717 cu aceleași 201 false. Auditul compară ambele moduri și întrerupe șase muchii. Testul sintetic verifică 24 de configurații.

După etapa 190 se rulează `node integral/pen-gap-stack-test.js` și `node integral/score-gap-stack-audit.js`.

## 192. Tijă între două mase de pe portative diferite

Într-o relație cu două capete, prima masă are o continuare a rândului exterior prin ea. De la capătul din această masă se urmăresc continuările tijei până în a doua masă. Identificatorii trăsăturilor sunt verificați pe eșantioanele interioare ale muchiilor. Un drum în cerneală prin a doua masă trebuie să ajungă la ieșirea aceleiași tije spre rândul exterior al portativului vecin. Acolo se cer continuări distincte pentru tijă și rând. Se păstrează portativul capului inițial. Două brațe libere în părți opuse la intersecția din a doua masă furnizează o ipoteză de linie suplimentară.

Pe W40 capul 132 este asociat portativului inferior. Cele două capete, 23 și 132, corespund adnotărilor 505 și 56 care indică tija 21, dar portativele 597 și 598. Linia suplimentară 116 este regăsită. Ipoteza anterioară de steag triplu folosește o parte din aceleași trăsături. Conflictul de apartenență al acordului și cele două durate, 8 și 1 unități din 8 pe pătrime, rămân explicite. Doar prima coincide cu referința. Nu se exportă un eveniment rezolvat.

În proiecția cumulată, pe fiecare dintre cele 15 pagini și în ambele moduri ale evaluatorului, fiecare cap principal potrivit are un identificator de referință distinct și portativul corect, 2446 din 2446 localizate. Acesta este un rezultat condiționat de ipotezele precedente. Din 2542 de capete principale lipsesc încă 96, iar evaluatorul numără separat 157 de capete false. Liniile suplimentare cresc de la 449 la 450 din 717, cu 201 false. Întreruperile individuale pe nouă muchii retrag propunerea pe graful fixat. Testul sintetic verifică 24 de configurații și întreruperea traseului interior.

### Inventarul cazurilor nerezolvate

În modul de evaluare prin segment, 129 dintre cele 157 de capete false au numai tije nepotrivite cu referința, 17 au cel puțin o tijă potrivită dar niciun alt cap potrivit pe ea, iar 11 împart tija cu un cap potrivit. Clasificarea evaluatorului indică 45 de caractere, 25 de alterații, 19 pauze și 12 cifre. Valorile descriu suprapunerea cu adnotările și nu stabilesc singure cauza.

Dintre cele 96 de capete lipsă, 45 nu au o tijă de referință regăsită și două nu au nicio tijă în referință. Pentru restul, șase au tija goală în graf, 15 au numai capete nepotrivite, iar 28 au cel puțin un cap potrivit pe tija comună. W43, W37, W46 și W07 însumează 69 de lipsuri. Pe W27 sunt localizate toate cele 154 de capete principale, cu trei detecții false pe un diez și o pauză de pătrime.

```sh
node integral/pen-staff-bridge-test.js
node integral/score-staff-bridge-audit.js
node integral/score-ownership-inventory.js
sh integral/page-verify.sh
node integral/page-ink-test.js
node test/pentest.js
```

## 193. Componente izolate între portative cu atribuire contradictorie

Într-o relație reciprocă unică, capul și tija indică portative vecine diferite. Componenta întreagă a tijei trebuie să rămână între rândurile exterioare, fără legături cu grinzi, steaguri, linii suplimentare sau alterații cunoscute. Cerneala se urmărește cu opt vecini. Centrul capului trebuie să aparțină aceleiași componente sau să fie închis de aceasta, verificat cu patru vecini pentru hârtie. Simplul dezacord dintre cap și tijă ar afecta inclusiv note reale de pe W40 și W46.

Ipoteza de semn neatribuit păstrează interpretarea inițială, inclusiv semnalele și contactele, și deschide un conflict în ambele portative pentru solver. O notă izolată reală cu atribuire greșită ar putea satisface condițiile. Nu se certifică identitatea semnului.

Pe toate cele 15 pagini V1, șase capete suprapuse literelor și unul peste un becar trec în alternative. Detecțiile false de cap scad de la 157 la 150, cele de tijă de la 161 la 154 și cele de punct de la 15 la 14. Se păstrează cele 2446 capete principale, 2267 tije prin segment, 2423 relații cap–tijă și 171 puncte. Ambele moduri de potrivire păstrează asocierile de referință. Auditul întrerupe 18 muchii, iar testul sintetic verifică 24 de configurații, inclusiv o deschidere a regiunii interioare și un drum de cerneală până la portativ.

După etapa 192 se rulează `node integral/pen-isolated-owner-test.js` și `node integral/score-isolated-owner-audit.js`.

## 194. Umpleri concurente în aceeași intersecție

Un cap aparent plin și unul gol împart o singură tijă. În masa primului cap, traseul direct dintre extremitățile tijei are continuare, iar cel puțin o altă trăsătură independentă trece prin aceeași masă. Sunt excluse perechile care aparțin portativelor. Simpla diferență între umpleri apare și la note reale. Interpretarea de semn încrucișat păstrează acordul și toate revendicările retrase, iar solverul lasă conflictul deschis.

Pe W27 și W47, două astfel de grupuri se suprapun unor diezi. Acesta este rezultatul comparației cu adnotările. Nu se certifică tipul semnului sau proprietarul alterației. Pe V1, capetele false scad de la 150 la 146, tijele false de la 154 la 152 și liniile suplimentare false de la 201 la 199. Nu se pierde nicio asociere de referință în ambele moduri de potrivire. Auditul întrerupe zece muchii, iar testul sintetic verifică 24 de configurații și excluderea rândurilor.

După etapa 193 se rulează `node integral/pen-crossed-fill-test.js` și `node integral/score-crossed-fill-audit.js`.

## 195. Traseu cu două traversări și ramură liberă

Traseul pornește dintr-un capăt liber, traversează un rând, trece prin extremitatea presupusei tije și continuă până la o nouă traversare pe rândul vecin. Se verifică ambele continuări ale rândurilor și ramura fără continuare de la nodul următor. Interpretarea de pauză de pătrime folosește porțiunea comună cu rândul. Solverul păstrează separat nota inițială și pauza chiar dacă au același număr de unități. Ecuația duratelor nu decide identitatea evenimentului.

Pe W27 toate eșantioanele celor șase muchii ale semnului apar în masca pauzei de pătrime 370. Pe V1 capetele false scad de la 146 la 145 și tijele false de la 152 la 151. Ambele moduri păstrează asocierile de referință. Nouă întreruperi separate retrag propunerea pe graful fixat, iar testul sintetic verifică 24 de configurații.

W27 este prima pagină cu toate cele 154 de capete principale regăsite și zero capete false în proiecția de revizuire. Sunt 153 legături cap–tijă prin segment, 154 prin traseu. Pentru tija 121, segmentul drept trece doar parțial prin masca tijei 273. Rămân 11 umpleri ambigue, o grindă și un punct lipsă. Grinda de referință 330 are o singură incidență adnotată, deși traseul comun cu rândul exterior ajunge la două tije. Aceste constatări nu certifică reconstrucția întregii pagini.

După etapa 194 se rulează `node integral/pen-folded-mark-test.js` și `node integral/score-folded-mark-audit.js`.

## 196. Punct în același spațiu dintre portative

În cazul unei note cu două portative candidate, traversările tijei susțin portativul selectat. Masa izolată trebuie să urmeze capului, în același spațiu dintre portative, fără alt cap sau bară între ele. Fără verificarea spațiului, alte două asocieri ar fi greșite. Ambele lecturi ritmice rămân prezente.

Pe W27 masa 33, toate cele 46 de eșantioane, se află în masca punctului de prelungire 334 al notei 36. Valorile sunt 4 și 6 unități din 4 pe pătrime, iar a doua corespunde referinței. Pe V1 numărul punctelor găsite crește de la 171 la 172 din 212 cu aceleași 14 false. Pe W27 sunt 4 din 4 cu zero false. Auditul retrage fiecare eșantion separat pe graful fixat. Testul sintetic verifică 24 de configurații și situațiile cu un alt portativ, o altă notă sau o bară interpusă.

Inventarul de durate folosește potrivirea tijelor prin traseu și valorile nominale scrise, înainte de efectul tupletelor. Se verifică existența duratei în domeniul independent al incidențelor. Un domeniu cu o singură valoare compatibilă nu certifică evenimentul, înălțimea, vocea sau ordinea în măsură.

După etapa 195 se rulează `node integral/pen-gap-dot-test.js`, `node integral/score-gap-dot-audit.js` și `node integral/score-duration-inventory.js`.

## 197. Numărul de grinzi în ipoteza fără grinzi

Proiecția perechii de tije avea o listă goală de grinzi și omitea numărul lor. Solverul nu putea genera nicio durată. Numărul explicit zero permite atât pătrimea cât și doimea în ipoteza fără steag și cu umplere necunoscută.

Testul sintetic și auditul perechilor verifică transferul. Compararea inventarului pe 15 pagini schimbă doar două înregistrări din 2446, referințele 53 și 54 de pe W27. Durata de referință lipsește din 106 domenii față de 108 anterior. Există 856 domenii ambigue care includ durata corectă și 1434 cu valoare unică corectă. Nicio decizie nouă de export.

## 198. Durata comună între portative și verificarea componentelor

În modul de revizuire, când mai multe capete au fiecare exact aceeași tijă reciprocă, iar umplerea lor se contrazice între portative cunoscute, motorul păstrează ipotezele de durată comună cu lista observațiilor care ar trebui revizuite. Portativul tijei trebuie să fie printre cele observate. Conflictul de apartenență rămâne deschis pe toate portativele implicate. Modul strict și cerneala sunt neschimbate.

Pe W40, capetele 99 și 100 ale tijei 99 au acum ca variante pătrimea și doimea. Ambele referințe cer pătrimea. Compararea cu b9c1a96 pe cele 15 pagini înainte și după proiecția de revizuire arată aceeași structură de intervale și aceeași unică variabilă modificată în fiecare dintre cele două grafuri W40. Inventarul celor 2446 de capete are 1434 valori unice compatibile, 858 ambigue compatibile și 104 absente. Alte 29 de legături rămân neclare și 21 de note întregi sunt în afara domeniilor tijelor.

Auditul separat duration-components.json compară pe aceeași ramură umplerea, numărul de grinzi, nivelul steagului și numărul punctelor. Când există o ramură cu durată egală, diferențele se raportează doar pentru ramurile cu acea durată. Altfel se păstrează diferențele minimale prin incluziune. Din 2396 de capete comparabile, 110 nu au o ramură compatibilă pe toate cele patru componente. Diferențele sunt 64 la grinzi, 10 la steaguri, 19 la puncte, 8 la umplere, 8 la grinzi și steaguri, una la grinzi și puncte. Șase dintre cele opt confuzii grindă–steag au durata nominală corectă. Acordul celor patru valori nu dovedește identitatea traseelor, apartenența la voce sau poziția în măsură.

Verificări după etapa 197 cu node integral/score-shared-duration-test.js, node integral/score-equations-test.js, node integral/score-contour-review-audit.js și node integral/score-duration-inventory.js.

## 199. O singură alegere pentru grinda în conflict cu bara

Pe W38 aceeași linie susține o bară de sistem și face parte dintr-o grindă compusă. Ipoteza separată cere revendicarea liniei în dovada barei, în semnalul de conflict și în grindă, cu incidențe reciproce între grindă și tije. Tijele care au doar această grindă pot rămâne fără ea. Ecuația folosește o singură variabilă pentru toți membrii. Măsurile afectate rămân deschise.

Primul experiment schimba domeniile în modul de revizuire a umplerii și a fost respins de score-fill-audit. Varianta separată păstrează modurile originale. În ambele evaluări V1, prin segmente și prin trasee, două numărători greșite de grinzi admit acum valoarea corectă, fără schimbări de localizare. Pe W38 capetele 20 și 21 recâștigă pătrimea, 24 și 25 trec de la o durată corectă unică la două variante inclusiv cea corectă, iar 14 și 15 încă necesită un steag dublu. Nu rezultă o decizie de export.

Inventarul V1 are 1432 valori unice compatibile, 862 ambigue compatibile și 102 absente. Pe cele patru componente simultan rămân 108 nepotriviri. După etapa 198 se rulează node integral/score-boundary-beam-test.js, node integral/score-boundary-beam-audit.js și node integral/score-duration-inventory.js.

## 200. Steag dublu în contact cu rândurile portativului

O ramură liberă pleacă din masa comună cu extremitatea tijei. Cealaltă pleacă din bifurcația de pe tijă, pe un traseu distinct care se termină liber. Ambele au dovezi de cerneală neatribuite. Ipoteza este disponibilă doar dacă tija poate rămâne fără grindă. Interpretările se exclud reciproc prin ecuația de incidență.

Pe cele 15 pagini apare o propunere, pe W38. Ambele brațe ating măștile corespunzătoare pentru ambele capete. Evaluatorul numără o singură ipoteză nouă pe tija și nivelul corecte, 204 steaguri găsite din 262 și 66 false, anterior 203 și 66. Testul sintetic acoperă 24 de deformări și controale negative. Retragerea individuală a fiecăruia dintre cei 149 de eșantioane pe graful fixat suprimă ipoteza.

Capetele 14 și 15 admit acum și șaisprezecimea. V1 are 1432 valori unice compatibile, 864 ambigue compatibile și 100 absente. Pe patru componente rămân 106 nepotriviri. Verificarea comună a celor patru tije din grup arată că nicio soluție nu explică încă toate cele opt capete simultan. Grinda secundară a tijei vecine este încă inclusă în traseul contestat.

După etapa 199 se rulează node integral/pen-tip-pair-test.js, node integral/score-tip-pair-audit.js și node integral/score-duration-inventory.js.

## 201. Grinda secundară păstrată la separarea barei

Ramura contestată conține un circuit între tija comună, grinda principală și o bifurcație cu ieșire liberă. Continuitatea prin bifurcație leagă acea ieșire de tijă pe o primitivă distinctă de bară. În proiecția condiționată se păstrează această primitivă drept grindă secundară pe tija comună. Grinda compusă anterioară și tijele desprinse rămân în istoric. Nicio decizie nu este exportată.

Pe W38 grinda 371 și legătura ei sunt recuperate. Pe 15 pagini sunt 658 grinzi găsite din 703, 14 false față de 15 anterior, 1734 legături tijă–grindă recuperate și aceleași 15 greșite. Auditul verifică păstrarea fiecărei localizări și legături corecte anterioare prin ambele metode. Nicio bară nu își schimbă localizarea. O bară încă nedetectată a pierdut atribuirea eronată a cernelii sale către grindă.

Enumerarea tuturor soluțiilor de incidență ale grupului cu patru tije și opt capete trece de la zero soluții compatibile din trei la una din patru. Compatibilitatea include umplerea, grinzile, nivelurile de steag și punctele tuturor capetelor simultan. Doar auditul cunoaște referința. Ambiguitatea muzicală persistă. Pe V1 sunt 1434 valori nominale unice compatibile și 862 ambigue compatibile. Lipsesc în continuare 100. Testul sintetic verifică 24 de configurații și controale negative. Pe graful fixat retragerea oricăruia dintre cele 117 puncte verificate suprimă ipoteza.

După etapa 200 se rulează node integral/pen-boundary-hook-test.js, node integral/score-boundary-hook-audit.js și node integral/score-duration-inventory.js.

## 202. Trasee de sistem cu incidențe incomplete

O primitivă nerevendicată traversează mai multe portative din același sistem. Pe fiecare trebuie să existe contacte distincte cu rânduri diferite. Lista ordonată obținută pe cerneală, prin vecinătatea rândurilor și nodurile cu apartenență univocă, trebuie să coincidă cu incidențele din graf. Traseul este verificat eșantion cu eșantion în original. Nu se prelungește nicio linie. Contactele lipsă rămân explicite și nu se atribuie coordonata U folosită de solver pentru delimitarea măsurilor.

Pe W07 sunt recuperate bara 561 și 7 contacte din 10. Toate cele 623 de eșantioane sunt în mască. Pe W38 bara 611 are 39 de contacte din 40 și 3073 din 3099 eșantioane în mască. Între extremitatea traseului și ultimul rând există hârtie albă. V1 trece de la 299 la 301 bare localizate din 309 cu aceleași 5 false. W07 are 17 din 17 cu zero false. Cele trei modele ale solverului rămân identice. Testul sintetic acoperă 24 de configurații și controale negative. Auditul pe graful fixat retrage individual 40 de pixeli din traseele analizate.

După etapa 201 se rulează node integral/pen-system-trace-test.js, node integral/score-system-trace-audit.js și node integral/score-duration-inventory.js.

## 203. Bară interioară pe un singur portativ

Prima explicație propusă pentru W45 a fost infirmată. Capul 84 și tija 88 din stânga barei provin din cheia Do 528. Această eroare rămâne deschisă. Condiția privind notele vecine a fost eliminată. Verificarea dă același rezultat chiar când se retrag toate capetele din graf.

Candidatul se află între două bare ale aceluiași portativ. Traseul susținut integral de cerneală trebuie să atingă rândurile exterioare și să aibă contact interior. Ordinea citită în imagine trebuie să coincidă cu cea din graf. Referințele celor două bare vecine sunt distincte de bara nouă. Pe W45 fiecare dintre cele 209 eșantioane se află în masca 543. Contactul cu al doilea rând nu este demonstrat.

Pe V1 rezultă 302 bare găsite din 309 cu aceleași 5 false. Testul sintetic adaugă 8 configurații pentru bara interioară. Auditul total include 47 de întreruperi separate ale traseelor pe graful fixat. Inventarul celor 2446 de capete și toate cele trei modele de rezolvare rămân identice cu cele de dinaintea recuperării celor trei bare. Se repetă verificările etapei 202.

## 204. Contur închis pe marginea portativului

Când un cap gol are poziție contradictorie, se verifică dacă primitiva tijei formează o cale unică pe marginea aceleiași fețe între rândurile exterioare. Capătul atribuit capului trebuie să fie la una dintre cele două incidențe. Celelalte capete se află de aceeași parte. Calea este susținută în întregime de cerneală. Lectura inițială trece în istoric, iar conflictul rămâne deschis în toate cele trei modele muzicale.

Pe W04, 138 dintre 139 de eșantioane se află în masca barei 369. Pagina are 26 din 26 de bare și zero false. V1 are 303 din 309 și 5 false. Proiecția retrage capul fals 26 și tija falsă 25, păstrând toate localizările corecte și inventarul duratelor. Rămân 144 capete false și 150 tije false prin segmente. Verificarea pe graful fixat retrage individual 123 de pixeli. Testul sintetic acoperă 24 de configurații și controale negative.

După etapa 203 se rulează node integral/pen-frame-face-test.js, node integral/score-frame-face-audit.js și node integral/score-duration-inventory.js.

## 205. Bucle repetate pe portative diferite

Pe W45, două perechi cap–tijă provin din două chei Do diferite. O buclă de pe rând este legată de o masă cu ramificații prin tija presupusă. Modelul se repetă pe alt portativ. Doar ipoteza concurentă suspendă cele două evenimente și păstrează observațiile inițiale în istoric. Repetarea formei este insuficientă pentru a atribui o cheie sau înălțimi.

Verificarea prin segment și traseu confirmă retragerea a două capete false și două tije false. Pe V1 rămân 142 capete false și 148 tije false prin segment. Din 61 și 74 de eșantioane, 53 și respectiv 68 ating măștile cheilor. Testul sintetic verifică 24 de configurații și controale negative. Pe graful fixat retragerea separată a 116 pixeli suprimă ipoteza.

Inventarul a detectat și o coliziune între identificatorii de cap și cei de tijă la raportarea conflictelor. Pentru etapele 204 și 205 se păstrează referința tijei retrase. Inventarul celor 2446 de capete corecte este din nou identic cu etapa 201.

După etapa 204 se rulează node integral/pen-repeated-loop-test.js, node integral/score-repeated-loop-audit.js, node integral/score-duration-inventory.js și node integral/page-group-coverage.js --review.

## 206. Numărul de incidențe după desprinderea grinzii secundare

La etapa 201 tija comună păstra vechiul număr de grinzi, deși în proiecția separată avea două legături reciproce distincte. Acum numărul este recalculat din legăturile grindă–tijă numai în lectura care separă grinda secundară de bara sistemului. Citirea inițială este arhivată, iar valoarea anterioară rămâne în domeniul duratelor. O legătură lipsă în sens invers invalidează proiecția. Testul sintetic verifică explicit și acest caz.

Grupul W38 cu grinzile 370 și 371 și capetele 40, 42, 54 și 55 trece controlul structural prin ambele metode. De la etapa 196, numărul grupurilor complete din 471 crește de la 372 la 373 prin segmente și de la 374 la 375 prin trasee. Cele două diezuri 435 și 436 rămân neatribuite. Doar 29 din cele 130 de grupuri cu alterații sunt complete structural, cu toate legăturile și tipurile corecte. Inventarul nominal al duratelor este identic cu etapa 201.

În etapele 204 și 205 verificarea unei alterații existente folosește acum câmpul head al legăturii accidentalHead. Cele trei capete retrase nu aveau asemenea legături. Testele sintetice includ acum explicit controale negative cu acest câmp.

Se repetă testele și auditurile etapelor 201–205, apoi node integral/score-duration-inventory.js și node integral/page-group-coverage.js --review. Comparația grupurilor verifică fiecare grup anterior complet, inclusiv nivelurile de legare și tipizare a alterațiilor.

## 207. Diezuri cu o celulă închisă și ramuri libere

Pe marginea unei fețe se caută un circuit cu patru joncțiuni. Fiecare are ramuri externe. Două joncțiuni adiacente au fiecare două capete libere. Muchiile sunt verificate prin conectivitatea pixelilor originali. Se pot include eșantioanele dintre vârfurile grafului doar dacă traseul rămâne integral pe cerneală. O interpolare impusă global respingea cele două semne de pe W38 chiar când eșantioanele inițiale erau deja conectate.

Celula precedă acordul și intersectează nivelul unui singur cap în cadrul local al portativului. O revendicare concurentă asupra capului ori a muchiilor blochează propunerea. Semnul și legătura sunt ipoteze explicite. Nu se actualizează tonalitatea sau redarea.

Pe W38, referințele 435 și 436 sunt legate de capetele 42 și 54. Pe W46, referința 542 este legată de capul 57. În măștile respective cad 162 din 162, 158 din 164 și 187 din 190 de eșantioane. Cele trei legături au proprietarul și tipul corecte. Grupul W38 cu grinzile 370 și 371 are acum și cele patru alterații verificate. Testele includ 24 de configurații sintetice și întreruperea individuală a 489 de pixeli pe graful fixat.

Auditul pe toate cele 15 pagini trece de la 92 la 95 de legături confirmate din 319 și de la 75 la 78 de tipuri confirmate. Celelalte 17 legături sunt netipizate. Zero atribuiri greșite, tipuri greșite, duplicate sau legături neverificabile în această proiecție. Rămân 224 de legături neacoperite. Dintre ele, 15 nu au cap localizat, 166 nu au semn detectat și 43 au un semn fără legătură demonstrată. Inventarul nominal al duratelor este identic cu etapa 201.

După etapa 206 se rulează node integral/pen-fork-sharp-test.js, node integral/score-fork-sharp-audit.js, node integral/page-accidentals-audit.js --review, node integral/page-group-coverage.js --review și node integral/score-duration-inventory.js.

## 208. Legarea alterațiilor după hârtia închisă de cerneală

Un rând de portativ poate participa la închiderea celulei semnului. Graful identifică fețele incidente la muchiile semnului. În imagine, fiecare regiune de hârtie trebuie să fie conexă prin laturi și să aibă cerneală pe fiecare latură exterioară. Se verifică includerea în proiecțiile semnului și existența tuturor eșantioanelor acestuia. În cadrul portativului, regiunea trebuie să traverseze nivelul unui singur cap din acordul care urmează. Legăturile existente se păstrează, iar concurența pe același cap blochează propunerea. Semnul își păstrează tipul anterior.

Prima încercare a legat corect 19 semne, dar a atribuit și un diez din armură primei note de pe un portativ W47. Ipoteza a fost respinsă. Noua regulă cere prezența unui cap anterior pe același portativ. Exclude și cazul corect de la începutul unui portativ W04. Reperul anterior poate fi o notă fără tijă. Prima poziție și schimbările de armură necesită în continuare o analiză separată.

Pe cele 15 pagini apar 18 legături noi pe 11 pagini. Dintre ele, 15 au tipul confirmat, iar 3 păstrează alternativa becar sau diez. Testul sintetic verifică 24 de configurații și controale negative, inclusiv două capete concurente, un semn din armură și deschiderea celulei. Pe graful fixat retragerea separată a 54 de eșantioane suprimă legăturile vizate. Cele trei modele ritmice și inventarul nominal al duratelor rămân identice.

Proiecția are 113 legături confirmate din 319, cu 93 de tipuri corecte și 20 nedecise. Zero proprietari greșiți, tipuri greșite, duplicate sau legături neverificabile în auditul V1. Rămân 206 legături neacoperite, dintre care 15 fără cap localizat, 166 fără semn detectat și 25 cu semn detectat dar neatribuit. Cinci grupuri cu grinzi au acum toate legăturile cu alterațiile, iar patru dintre ele au și toate tipurile corecte. Nicio legătură nu autorizează singură schimbarea înălțimii în redare.

După etapa 207 se rulează node integral/pen-paper-owner-test.js, node integral/score-paper-owner-audit.js, node integral/page-accidentals-audit.js --review, node integral/page-group-coverage.js --review și node integral/score-duration-inventory.js.

### Etapa 209 — Becari cu extremități ramificate

O buclă simplă are două rădăcini ordonate în cadrul portativului. Toate vârfurile libere ale primului arbore preced bucla pe normala portativului, iar cele ale celui de-al doilea o urmează. O ramificare terminală conservă separarea. Orice masă incidentă, contact extern în afara portativului sau vârf ocupat lasă cazul deschis. Verificarea se aplică numai semnelor ambigue deja legate de cap. Este o dovadă condiționată de graful extras, deoarece un diez fragmentat ar putea pierde ramuri.

Pe V1 două tipuri suplimentare sunt corecte. Rămân 18 tipuri deschise din 113 legături confirmate și 206 legături lipsă. Numărul de grupuri cu structură completă și cu toate alterațiile corecte trece de la 34 la 35 din 130. Cele 201 retrageri individuale de pixeli pe graf fix retrag fiecare concluzia vizată. Inventarul duratelor și rezultatele celor trei modele ritmice rămân identice.

Rulare după etapa 208 cu node integral/pen-opposed-tails-test.js, node integral/score-opposed-tails-audit.js, node integral/page-accidentals-audit.js --review, node integral/score-duration-inventory.js și node integral/page-group-coverage.js --review.

### Diagnostic separat al diezilor lipsă

Comanda node integral/page-sharp-cells-audit.js folosește măștile exclusiv pentru evaluare. Cele 98 de relații lipsă din categoria noMark pentru diez corespund la 97 de semne distincte. Pe W46 semnul 548 are două legături de referință, cu 97 și 98. O regulă care cere un singur cap per semn trebuie să lase această situație deschisă.

| Hârtie în interiorul dreptunghiului de referință | Fără ciclu local | Cu ciclu local |
|---|---:|---:|
| Cel puțin o celulă cu toată frontiera în mască | 40 | 41 |
| Celule cu frontieră parțial în afara măștii | 4 | 5 |
| Fără celulă închisă | 7 | 0 |

Ciclul local cere ca fiecare muchie a nucleului unei fețe să aibă cel puțin un capăt în mască. În 44 de cazuri există o celulă în raster fără un astfel de ciclu. Această diferență justifică verificarea contururilor originale. O celulă poate fi produsă inclusiv de o intersecție cu portativul și singură nu stabilește tipul semnului.

### Etapa 210 — Acoperirea căutării dinspre acord

Dintre cele 412 propuneri de perechi față–cap, 142 au întreaga frontieră exterioară în masca unei alterații legate reciproc de capul corespunzător în MuNG. Pot exista mai multe fețe pentru aceeași relație. Celelalte 270 nu îndeplinesc verificarea strictă. Nicio propunere nu este promovată automat.

| Relații fără semn detectat | Total | Cu frontieră în mască | Regăsite în propuneri | Dintre acestea fără ciclu local pe fețele respective |
|---|---:|---:|---:|---:|
| Diez | 98 | 82 | 40 | 15 |
| Becar | 36 | 26 | 15 | 3 |
| Bemol | 26 | 18 | 12 | 4 |
| Dublu diez | 6 | 0 | 0 | 0 |

Ultima coloană caută cicluri doar pe fețele cu frontieră exterioară integral susținută de mască. Etapa 209 verifica orice față vecină. Numărătoarea de aici folosește relații, inclusiv cele două ale aceluiași diez. Cele 67 de relații aflate în lista de căutare nu cresc bilanțul de 113 legături confirmate și 95 de tipuri corecte.

Aceeași analiză găsește frontiere integral în mască la 73/2365 capete pline, 93/155 capete de doime, 14/22 capete de notă întreagă și 34/703 grinzi. O celulă singură nu justifică deducerea duratei.

### Etapa 211 — Profilare și pauze de optime

Pe 15 pagini, 64 de pauze de optime existente și cinci propuneri noi se potrivesc cu 69 de referințe distincte din 101. Fiecare muchie trebuie să atingă masca aceleiași pauze și portativul trebuie să corespundă. Cele cinci apar pe trei portative din W37, unde acoperirea condiționată trece de la 24 la 29 din 35. Fiecare se bazează pe 23 de exemple distincte de pe acea pagină. Sunt 14 căutări în total, incluzând transferuri din exemple singulare care ar confunda inclusiv un steag cu o pauză. Doar cele cinci au trecut verificarea de repetare. Retragerea separată a câte unui pixel din fiecare dintre cele 24 de muchii invalidează propunerea corespunzătoare.

Prin ascunderea pe rând a fiecărei etichete existente, cu graful fixat, profilul regăsește 27/64 seturi exacte de muchii cu tipul corect, zero cu tip greșit și 37 fără potrivire exactă. Aceasta verifică repetabilitatea internă. Nu măsoară generalizarea pe autori noi. Dintre cele 32 de pauze rămase, opt au centrul unei mase în mască, 18 au un grup din index cu toate muchiile atingând masca, iar șase au extremități libere fără un astfel de grup. Categoriile sunt evaluate în această ordine.

Pe W37 barele nu sunt comune între portative. Nicio ecuație de sincronizare nu constrânge cele cinci evenimente. Pentru patru există intervale locale delimitate. Fiecare dintre acestea are cel puțin o sumă comună celor două alternative. Pentru al cincilea interval lipsește o limită. Toate trei modelele păstrează exact ecuațiile anterioare când se alege valoarea zero pentru noile variabile. Nu s-a atribuit definitiv nicio durată.

### Etapa 212 — Verificarea transferului de alterații

Pe cele 15 pagini, profilul celulelor produce 13 legături suplimentare, opt pe W38 și cinci pe W48. Toate sunt diezi. Cele 14 contururi exterioare sunt integral în măștile respective. Două celule cu aceleași extremități descriu un singur semn. Verificarea separată a muchiilor atinge o singură alterație per propunere și confirmă relația reciprocă cu nota. Muchiile pot conține și cerneală din alte trasee. Pe graful fix, 38 de retrageri individuale de pixeli elimină celula vizată din dovezi.

Bilanțul condiționat trece de la 113 la 126 de relații verificate din 319 și de la 95 la 108 cu tipul corect. Celelalte 18 tipuri rămân deschise. Zero tipuri sau atribuiri greșite, duplicate ori relații neverificabile în auditul acestor legături. Dintre cele 193 de relații rămase, 15 nu au cap localizat, 153 nu au semn detectat și 25 au semn fără atribuire. Căutarea dinspre acord încă acoperă în propunerile brute 54 dintre cele 153 fără semn detectat.

Pentru grupurile cu grinzi care conțin alterații, numărul celor complete structural cu toate legăturile trece de la 39 la 42 din 130. Cele cu toate tipurile corecte trec de la 35 la 38. Cele trei modele ritmice și inventarul nominal al duratelor rămân identice.

Ascunderea fiecăreia dintre cele 26 de surse, cu graful fixat, regăsește 24 cu tipul corect pentru capul inițial. Două rămân deschise. Testele sintetice acoperă rotații, reflexii, schimbarea tipului surselor, surse contradictorii și martori insuficienți. Pe W27 și W46 există o singură sursă eligibilă pe fiecare pagină. Repetarea unei erori inițiale sau a unui alt simbol cu aceeași dispunere poate induce o atribuire falsă în afara exemplelor măsurate. Nu s-a stabilit o regulă universală de identificare a diezului.

### Etapa 213 — Verificarea formei pe suport independent

Pe W27 apar patru diezi noi prin completarea exemplului contextual cu forme fără cap atribuit. Pe W46 apar doi prin folosirea semnelor deja legate, dar care nu treceau căutarea contextuală anterioară. Toate cele șase dispar dacă se retrag semnele suplimentare de formă din profil. Dintre cele 24 de exemple suplimentare folosite pe paginile cu transferuri, 15 aveau cap atribuit, două apăreau în fragmente de armură și șapte nu aveau niciuna dintre aceste atribuiri. Toate ating câte o mască distinctă de tipul așteptat. Cele două din fragmente nu sunt cauza celor șase recuperări.

Rezultatul cumulat al profilului celulelor este de 19 legături pe patru pagini. Cele 21 de contururi exterioare sunt incluse în măștile respective. Pe graful fix, 55 de retrageri individuale de pixeli elimină celulele afectate din dovezi. Totalul V1 trece de la 126 la 132 de relații din 319, cu 114 tipuri corecte și 18 deschise. Nu apar relații greșite, neverificabile sau duplicate în acest audit. Cele 187 de legături lipsă se împart în 15 fără cap, 147 fără semn și 25 fără atribuire. Grupurile cu grinzi, cele trei modele ritmice și inventarul nominal al duratelor rămân identice.

Diagnosticul page-cell-gaps-audit folosește referința exclusiv după inferență. Din 79 de legături fără diez detectat, 16 nu au contur exterior integral în mască, 21 sunt în propunerile brute, patru apar dacă se izolează proprietarul și se ignoră barele în evaluare, iar opt au celule separate de o parte și de alta a nivelului capului. Celelalte 30 nu se explică prin aceste teste. Reunirea celulelor din aceeași mască în diagnostic nu dovedește că motorul poate stabili independent apartenența lor.

### Etapa 214 — Perechi de celule și legături cu acordul

Pe V1, dintre zece perechi candidate, șase trec verificările de independență și de compatibilitate cu profilul paginii. Toate cele șase au tipul și legătura reciprocă cu nota corecte în referință, două pe W27 și patru pe W38. O pereche inițială de pe W40 indică un proprietar greșit și rămâne în lista de căutare fără a fi proiectată. Retragerea individuală a unui pixel martor din fiecare dintre cele 12 contururi invalidează celula respectivă pe graful fix.

Pentru trei legături ambele contururi sunt integral în masca diezului. La celelalte trei, fiecare contur atinge masca, dar unele porțiuni se află în afara ei. Auditul pe toate punctele muchiilor și maselor atinge o singură alterație în fiecare caz. Nu s-a demonstrat segmentarea exclusivă a traseelor. Dintre cele opt relații din categoria split a diagnosticului anterior, cinci rămân deschise.

În proiecția condiționată sunt 138/319 legături confirmate, 120 cu tipul corect și 18 cu tip deschis. Nu apar proprietari sau tipuri greșite, duplicate ori asocieri neverificabile. Din cele 181 lipsă, 15 nu au cap localizat, 141 nu au semn detectat și 25 au semn fără atribuire. Din 130 de grupuri cu grinzi și alterații, 44 au structura și toate legăturile cu alterațiile, iar 40 au și tipurile corecte, față de 42 și 38. Cele trei modele ritmice și inventarul duratelor rămân neschimbate.

### Etapa 215 — Ce poate detecta egalitatea sumelor

Din 340 de intervale între bare pe V1, 305 permit cel puțin o sumă pozitivă și 35 sunt blocate sau fără sumă pozitivă. Rezultă 76 de șiruri maximale compatibile cu o sumă comună și 83 de contradicții minimale. Șirurile se pot suprapune. Ipotezele de monofonie, inventar complet și egalitate a duratelor nu sunt demonstrate. Impunerea automată a acestor șiruri ar exclude durata de referință pentru 63 de capete distincte cu variante ambigue. Motorul nu elimină nicio variantă pe această bază.

Sunt 46 de măsuri semnalate de ambele flancuri. Dintre ele, 24 au deficit, 20 au exces și două admit ambele sensuri. Opt sunt goale în inventar. În 28 de cazuri există proprietari deschiși sau suprapuneri în context. Patru cereri provin din extinderea dincolo de cei doi vecini imediați. Sunt indexate 304 elemente de cerneală distincte pentru reverificare. Dintre cele 100 de capete unde durata așteptată lipsește din domeniu, nouă intră în verificările inverse cu rezultat nenegativ. Pentru șapte, durata de referință este printre alternativele cerute. Aceste cifre măsoară căutarea, fără recuperări declarate.

Controlul pe datele V1 pornește din 76 de triplete cu cel puțin o soluție comună. Se omite pe rând câte un termen obligatoriu din suma centrală, păstrând toate incidențele. Din 349 de omisiuni simulate, 183 produc o cerere cu vecinii direcți. Alte 18 sunt observate cu un context extins care era compatibil înainte de omisiune. În 98 din cele 201 semnalate diferența este unică. În 148 de cazuri lipsa rămâne nedetectată prin acest test. Nu se șterge cerneală. Testele sintetice compară 768 de sisteme cu enumerarea directă și 243 de configurații ale domeniilor pe cinci măsuri.

Pe W05 apar opt trasee către trei perechi tijă–grindă. Două perechi corespund referinței. Tija 50 ajunge la grinda 14 printr-un contact comun cu portativul, dar referința o leagă de altă grindă. Și cele două perechi corecte au trasee comune cu portativul. Nicio pereche nu este aplicată. Inventarul nominal al duratelor rămâne identic.

### Etapa 216 — Diezul și capul din acord

Pe toate cele 15 pagini V1, în stratul de revizie, 138 → 159 legături din 319 și 120 → 140 cu tip cunoscut. Șapte diezi noi cu proprietar, 14 semne existente asociate și patru semne deja legate clarificate ca diezi. Unul dintre cele 14 rămâne ambiguu. Toate cele 138 de legături anterioare se păstrează. Zero tipuri sau proprietari greșiți, duplicate ori asocieri neverificate în acest inventar. Dintre cele 160 de relații lipsă, în 15 lipsește capul, în 134 nu există un semn asociabil în inventar și în 11 apar ambele obiecte.

În varianta cu trasee de cerneală, dintre cele 130 de grupuri cu alterații, 44 → 49 au toate legăturile și 40 → 45 au și tipurile. Se păstrează cele 375 de grupuri complete structural din 471. Inventarul duratelor este identic octet cu octet. Cele 45 de comparații ale rezolvării muzicale sunt identice. Verificarea de la PNG trece pe 15 pagini. Pen Test, P9 și P10 sunt identice cu referința.

Limita dovezii este vizibilă în audit. Dintre cele 25 de schimbări confirmate prin semn și relație, la șapte toate eșantioanele intră în masca adnotată, iar la 18 numai o parte. Această împărțire măsoară acoperirea eșantioanelor și este independentă de numărul de simboluri noi. Pe V1, niciun simbol din graf nu păstrează patru trasee indexate care să se intersecteze două câte două conform modelului strict. Niciun contur fără mase nu are exact patru joncțiuni cu opt brațe terminale directe. Absența acestor certificate în graf nu demonstrează absența intersecțiilor în imagine. Proiecția rămâne condițională. Nu certifică nicio pagină.

### Etapa 217 — Profilul ramurilor pe pagină

Am încercat să urmăresc ramurile și peste o joncțiune intermediară. Dacă nivelul capului trebuie doar să cadă între joncțiuni, apar două erori în experiment, un becar și o zonă fără semn adnotat. În varianta păstrată, nivelul trebuie să traverseze interiorul celulei de hârtie. Se cer două exemple de diez legate de capete, cu celule independente pe aceeași pagină. Un exemplu tipizat de becar sau bemol cu aceeași structură blochează propunerea. Acest profil este o condiție pentru revizie, fără a stabili o identitate muzicală prin frecvență.

Pe cele 15 pagini V1 apar patru legături suplimentare, una pe W27 și trei pe W38. Trei folosesc joncțiuni intermediare. Toate patru corespund adnotărilor de tip și proprietar. În fiecare caz numai o parte din eșantioane se află în masca semnului. Sursele profilului sunt și ele confirmate independent în adnotări. Cele 159 de relații anterioare se păstrează. Totalul devine 163/319 legături și 144/319 cu tip confirmat, fără proprietari sau tipuri greșite, duplicate ori asocieri neverificate. Rămân 19 legături fără tip rezolvat și 156 de legături absente.

Cu trasee de cerneală, grupurile cu toate alterațiile asociate cresc de la 49 la 50 din 130, cele cu toate tipurile de la 45 la 46. Acoperirea structurală rămâne 375/471. Cele 45 de comparații ale solverului sunt identice. Inventarul duratelor rămâne identic octet cu octet. Pen Test, P9 și P10 păstrează referințele.

Controlul de omisiune elimină pe rând fiecare semn legat și legătura sa din proiecția precedentă. Imaginea și celelalte rezultate ale primei treceri sunt păstrate. Noua etapă regăsește 40 dintre 106 diezi, se abține pentru 66, pentru 49 de becari și patru bemoli. Zero propuneri greșite la capul ascuns sau pe semnul ascuns. Acesta este un control intern pe V1, fără extrapolare la pagini noi.

Dintre cei 62 de diezi încă fără semn și cu cap observat, 16 au o cerere de căutare corectă în inventarul de celule, 14 nu au un contur complet în mască, la patru intervin ordinea sau barele, la cinci nivelul este încadrat de mai multe celule împreună și 23 rămân neexplicați de aceste teste.

### Etapa 218 — Ramuri opuse și celule multiple la semnele deja legate

Dintre cele 19 semne legate fără tip, 18 sunt becari și unul este diez conform adnotărilor. Proiecția de revizie clarifică opt becari și diezul pe șapte pagini. Rămân zece semne legate fără tip și 156 de relații lipsă. Rezultatul este 163/319 legături și 153/319 cu tip confirmat. Nicio asociere, niciun tip stabilit anterior și niciun grup complet nu s-au pierdut. Zero tipuri sau proprietari greșiți, duplicate sau legături neverificate în acest inventar. Dintre cele nouă semne, trei au toate eșantioanele în masca adnotată și șase numai o parte.

Testul de control ascunde simultan tipurile celor 163 de semne legate, păstrând segmentarea și legăturile existente. Etapa regăsește 24 de becari și 12 diezi deja cunoscuți, plus cele nouă clarificări. Se abține pentru 118 semne. Rezultatul privește exclusiv tipizarea condiționată de graful de intrare. În experimente, ordinea a două puncte de prindere a admis cinci diezi ca becari. Restricția la două puncte pentru toate ramurile a lăsat două astfel de confuzii. Cerința unei singure ramuri independente care depășește corpul la fiecare capăt le-a eliminat pe V1. Testul distinge o bifurcație ulterioară de două plecări independente. Un corp redus la o singură masă fără ciclu a permis și confuzia cu un bemol și este insuficient.

În modul cu trasee de cerneală, 50 din 130 de grupuri cu alterații au toate legăturile, iar 47 au toate tipurile față de 46 anterior. Grupul suplimentar este pe W05. Acoperirea structurală rămâne 375/471. Cele 45 de comparații ale solverului, inventarul de durate, Pen Test, P9 și P10 sunt identice cu referințele. Tipurile propuse sunt condiționale și nu modifică exportul.

### Etapa 219 — Acorduri decalate și semne între portative

Din cele 11 relații deschise unde ambele obiecte erau deja în inventar am recuperat cinci. W27 are o măsură delimitată înainte de prima notă observată, W33 are două semne între portative, iar W40 are două asocieri unde intervin alte capete la niveluri diferite. Numai proiecția de revizie schimbă portativul celor două semne de pe W33. Din cele cinci relații, două au tip diez, una becar și două rămân ambigue. La două semne toate eșantioanele intră în mască, la trei numai o parte.

Cele 163 de legături anterioare se păstrează în aceeași ordine. Rezultatul este 168/319 legături, 156/319 cu tip confirmat, 12 legate cu tip deschis și 151 de relații lipsă. Zero tipuri sau proprietari greșiți, duplicate sau asocieri neverificate în acest inventar. În controlul cu o singură legătură ascunsă pe rând și simbolul păstrat, etapa regăsește 147 dintre 163 și se abține la 16. Acest control presupune că segmentarea și tipurile din amonte sunt disponibile.

Cu trasee de cerneală, grupurile cu toate alterațiile legate cresc de la 50 la 53 din 130, cele cu toate tipurile de la 47 la 48. Niciun grup anterior nu pierde legături sau tipuri. Acoperirea structurală rămâne 375/471. Cele 45 de comparații ale solverului, inventarul duratelor, Pen Test, P9 și P10 sunt identice cu referințele.

Cele șase relații încă deschise cu ambele obiecte prezente includ trei situații la început de portativ pe W04 și W48, un nivel care nu traversează corpul semnului pe W43 și două legături suplimentare pe W38. Auditul separat numără 316 semne distincte cu 319 relații. Pe W38, diezul 418 este legat în referință de capetele 26 și 20 aflate înaintea lui și de 22 aflat după el. Motorul îl asociază cu 22. Pe W46, diezul 548 are două capete după el, 97 și 98, ambele relații încă lipsesc. Ordinea a fost verificată pe măștile proiectate în cadrul portativului. Nu rezultă automat că referința este greșită. Toate relațiile rămân în numitor și niciuna nu a fost adăugată prin simpla propagare la alte capete.

### Etapa 220 — Ramurile buclelor căutate dinspre acord

Căutarea pornește de la celulele de hârtie care încadrează nivelul capului din acord. Consideră și perechile cu margine comună, păstrând toate traseele portativului. În prima probă, ramurile opuse au admis și doi bemoli ca becari. Cerința ca porturile să se afle de o parte și de alta a celulei a exclus aceste cazuri. În proba pentru bemol, trei interpretări ale unor celule de pe doi becari cunoscuți au omis continuarea inferioară. O ieșire inferioară indexată ca portativ are acum nevoie și de continuitatea aceluiași traseu prin contact.

În revizia celor 15 pagini V1 apar nouă semne noi cu proprietari și tipuri confirmate în adnotări, cinci bemoli și patru becari. Toate cele nouă propuneri reținute au o singură celulă. Niciun câștig suplimentar demonstrat din perechi. La șase semne toate eșantioanele intră în mască și la trei numai o parte. Toate cele 168 de relații anterioare se păstrează. Rezultatul este 177/319 legături, 165/319 cu tip confirmat, 12 legate fără tip și 142 de relații absente. Zero asocieri greșite, tipuri greșite, duplicate ori asocieri neverificate în acest inventar.

Din 130 de grupuri cu alterații, 53 → 57 au toate legăturile și 48 → 52 au toate tipurile. Câștigurile apar pe W01, W21 și W45. Acoperirea structurală cu trasee de cerneală rămâne 375/471. Cele 45 de comparații ale solverului, inventarul nominal al duratelor, Pen Test, P9 și P10 păstrează referințele.

Limita de acoperire este importantă. La ascunderea simultană a celor 168 de simboluri deja legate și a relațiilor lor, etapa regăsește un singur becar. La ascunderea pe rând, regăsește tot unul din 52 de becari, niciunul dintre cei patru bemoli și nu propune nimic pe cei 112 diezi. Aceste controale măsoară contribuția etapei singure pe segmentarea deja disponibilă. Cele nouă câștiguri sunt propuneri de revizie, fără certificare de pagină sau schimbări de export.

### Etapa 221 — Dublul diez și contactele brațelor

Pe toate cele 15 pagini V1 apar șase dubli diezi cu legătură reciprocă în adnotări, toți pe W38. Revizia recuperează 6/6 și proprietarul corect în fiecare caz. Nicio propunere suplimentară. Unul este izolat, trei au câte un contact și doi au câte două contacte. Cel cu patru capete libere nu este un șablon necesar pentru celelalte. Rezultatul este identic și când ascundem toate simbolurile din inventar și legăturile anterioare de alterație, păstrând graful de cerneală, portativele și structura notelor. Proba nu măsoară generalizarea între autori.

Verificarea prin simpla rotunjire a tuturor eșantioanelor nu confirmă continuitatea la cinci din șase. Interpolarea verificată pe imagine ajută la patru. În celălalt caz coordonata subpixel a capătului se rotunjește pe hârtie albă. Pixelul original al nodului aparține traseului de cerneală. Verificarea finală folosește pixelii nodurilor și eșantioanele interioare ale fiecărei muchii. La patru semne toate punctele verificate se află în mască și la două numai o parte. În 24 de teste, suprimarea cernelii interioare a câte unui braț, fără a atinge nodurile sau celelalte brațe, retrage propunerea. Aceste intervenții folosesc copii și păstrează segmentarea.

Cele 177 de legături anterioare se păstrează. Rezultatul ajunge la 183/319 legături și 171/319 cu tip confirmat, cu 12 tipuri deschise și 136 de relații lipsă. Auditul nu găsește proprietari sau tipuri greșite, duplicate ori legături neverificate. Cele șase capete nu intră în grupurile cu grinzi evaluate. Rezultatele pe grupuri sunt identice în ambele moduri, inclusiv 375/471 complete structural cu trasee de cerneală. Cele 45 de comparații ale solverului, inventarul duratelor, Pen Test, P9 și P10 păstrează referințele. Nu se deduce o înălțime sonoră și nu se schimbă exportul.

### Etapa 222 — Ce diferențiază semnele recuperate de cele omise

Comanda `node integral/score-sign-comparison-audit.js` compară pe V1 aceleași observații în cazurile cu tip cunoscut și în cele omise. Rulează după auditul de alterații cu `--review`. Regăsește identice în proiecția doubleSharp cele 177 de legături și toate simbolurile din loopArms. Diferența este de șase relații noi de dublu diez pe W38. Se numără relații, inclusiv cele multiple asociate aceluiași semn.

| Clasă | Referință | Tip corect | Legat fără tip | Cap absent | Semn absent cu cap prezent | Ambele prezente, fără legătură |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Diez | 185 | 112 | 0 | 6 | 62 | 5 |
| Becar | 96 | 44 | 12 | 7 | 32 | 1 |
| Bemol | 32 | 9 | 0 | 2 | 21 | 0 |
| Dublu diez | 6 | 6 | 0 | 0 | 0 | 0 |

În toate cele 62 de cazuri de diez fără semn, capul detectat are legătură reciprocă cu o tijă din graf. Această verificare nu validează identitatea tijei față de referință. În 41 există cel puțin patru capete libere în masca semnului. Comparația de mai jos urmărește accesibilitatea lor prin căutarea dinspre acord.

| Observație exclusivă pe diezi simpli | Cu tip corect | Cu cap prezent, fără semn |
| --- | ---: | ---: |
| Niciun contur complet în masca semnului | 11 | 14 |
| Există contur, căutarea dinspre acord nu îl asociază cu acest cap | 22 | 32 |
| Căutarea ajunge la contur, sub patru capete libere direct incidente în mască | 14 | 9 |
| Căutarea ajunge la contur și cel puțin patru capete libere direct incidente în mască | 65 | 7 |

Un capăt liber este numărat direct dacă este incident printr-o muchie la un nod sau o masă de pe frontiera celulei. Sunt comparate observații, fără a deduce cauzalitate sau o condiție obligatorie de identitate. Alte căi ale motorului pot recupera semne fără contur. La becari, căutarea atinge conturul pentru 15/44 cu tip cunoscut și 11/32 fără semn. Acest criteriu singur nu îi separă. La bemoli proporțiile sunt 6/9 și 7/21. Măștile sunt folosite exclusiv în audit. Rezultatele pe fiecare relație sunt în `data/int-results/sign-comparison.json`.

### Etapa 223 — Căutare comună dinspre cerneala acordului

Motorul păstrează căutarea după centrul capului și adaugă două căi. Poate urmări împreună celule cu margine comună sau poate verifica nivelurile ocupate de masa de cerneală ce conține un singur cap legat reciproc de tijă. Barele fără coordonată proiectată sunt verificate prin proiecția celor două capete. Dacă nici acestea nu permit stabilirea ordinii, cererea se oprește. Portativele și imaginea inițială se păstrează.

Pe cele 15 pagini, din cele 319 relații de referință, căutarea centrului atinge conturul complet în mască pentru 140. Perechile de celule adaugă șapte și suportul capului încă 36. Aceste 43 de relații suplimentare accesibile includ cazuri deja rezolvate prin alte căi. Există 824 de alternative suplimentare, dintre care 86 au toate contururile în masca unei alterații legate în referință de capul propus. Celelalte 738 nu trec acest control strict. Alternativele nu sunt declarații muzicale.

| Semne lipsă la intrare, cu cap prezent | Total | Accesibile prin centru | În plus prin perechi | În plus prin cerneala capului | Încă inaccesibile |
| --- | ---: | ---: | ---: | ---: | ---: |
| Diez | 62 | 16 | 3 | 11 | 32 |
| Becar | 32 | 11 | 0 | 5 | 16 |
| Bemol | 21 | 7 | 0 | 2 | 12 |

După controlul formei și eliminarea conflictelor apar șase asocieri noi cu tip confirmat, trei diezi, doi becari și un bemol. Toate folosesc cerneala capului. Pentru două semne toate eșantioanele intră în mască și pentru patru numai o parte. Acest control folosește identificarea univocă a semnului prin intersecția eșantioanelor cu masca și relația reciprocă. Este diferit de criteriul conturului integral folosit pentru căutare.

Cele 183 de relații anterioare se păstrează. Rezultatul este 189/319 legături și 177/319 cu tip confirmat, cu 12 tipuri deschise și 130 de relații absente. Zero proprietari sau tipuri greșite, duplicate ori asocieri neverificate în inventarul evaluat. Grupurile cu toate alterațiile asociate cresc de la 57 la 59 din 130 și cele cu toate tipurile de la 52 la 54. Câștigurile sunt pe W37 și W45. Acoperirea structurală cu trasee de cerneală rămâne 375/471. Cele 45 de comparații ale solverului, inventarul nominal al duratelor, Pen Test, P9 și P10 sunt identice cu referințele.

La omiterea individuală a celor 183 de semne și legături anterioare, etapa regăsește 14 dintre cei 112 diezi, fără confuzii observate. Nu regăsește celelalte tipuri ascunse. La omiterea simultană a tuturor celor 183 nu regăsește niciunul dintre ele. Pentru diezi sunt necesare exemple independente pe pagină. Rezultatele rămân condiționale și nu modifică exportul.

### Etapa 224 — Căutare, contact și interpretări concurente

Pe V1, `node integral/score-sign-comparison-audit.js` compară legăturile noi cu cele păstrate după etapa 223. Cele 183 de relații inițiale sunt identice. Din 185 de diezi simpli legați în referință, 112 erau identificați și trei au fost adăugați. La șase lipsește capul, la cinci lipsește legătura dintre componentele prezente și la 59 lipsește semnul deși capul există.

| Prima cale care atinge conturul integral în mască | 112 anteriori | 3 noi | 59 fără semn |
| --- | ---: | ---: | ---: |
| Centru | 79 | 0 | 16 |
| Celule cu margine comună | 3 | 0 | 3 |
| Cerneala capului | 13 | 2 | 9 |
| Există contur, dar căutarea nu atinge unul complet în mască | 6 | 1 | 17 |
| Niciun contur integral în mască | 11 | 0 | 14 |

Toți cei trei noi au fost propuși prin cerneala capului. Controlul strict al conturului complet diferă de identificarea semnului prin intersecție univocă. Pentru 28 dintre cei 59, căutarea extinsă atinge deja conturul. Rămân de separat conflictele de proprietar și de identificare a formei. Observațiile folosesc măștile exclusiv în audit.

La grinzi, `node integral/score-beam-interior-audit.js` găsește 28 de perechi suplimentare cu traseu de cerneală până la o tijă legată, dintre care patru coincid cu referința. Pentru patru, capătul cade în interiorul intervalului grinzii în cadrul portativului. Trei coincid cu referința. Un caz are deja o grindă și altul participă la alternativa de steag. Rămân două ipoteze suplimentare pe W05 și W21, ambele regăsite în referință. Pe W05 traseul împarte cerneală cu portativul. Toate cele trei modele de incidență acceptă și prezența și absența fiecărui contact. Nicio legătură impusă. Acoperirea rămâne 375/471, iar inventarul duratelor este identic.

Zece capete cu mai multe tije și mai multe grinzi generează 42 de perechi distincte prin produsul cartezian din evaluator. Dintre cele 28 regăsite, 26 au pixeli comuni în măști. Dintre cele 14 lipsă, una are pixeli comuni. Absența intersecției nu infirmă singură legătura. Scorul păstrează toate perechile.

### Etapa 225 — Brațe directe și concurență între semne vecine

Pentru cele 28 de relații lipsă de diez la care etapa 224 atingea un contur complet în mască, fiecare celulă atinsă avea un singur cap propus de căutare. Totuși, un capăt liber poate fi incident la două celule căutate pentru note diferite.

În `score-direct-ports.js`, o cale suplimentară de profilare caută pe aceeași pagină două exemple de diez cu cerneală independentă și același număr de brațe libere directe pe contur. Un exemplu concurent de becar sau bemol cu aceeași structură oprește propunerea. Numărul de brațe selectează ipoteze condiționale. Nu există obligația ca orice diez să aibă această formă. Motorul verifică cerneala continuă, hârtia din interior, ordinea față de cap și bare, legătura reciprocă la tijă și concurența pentru fiecare capăt. Portativele rămân intacte.

| Indicator V1 | Etapa 224 | Etapa 225 |
| --- | ---: | ---: |
| Diezi simpli identificați | 115/185 | 117/185 |
| Relații de alterație confirmate | 189/319 | 191/319 |
| Relații cu tip confirmat | 177/319 | 179/319 |
| Grupuri cu toate alterațiile legate | 59/130 | 60/130 |
| Grupuri cu toate tipurile | 54/130 | 55/130 |
| Grupuri structural complete cu trasee | 375/471 | 375/471 |

Am comparat individual înregistrările anterioare cu cele noi. Toate cele 189 sunt identice. Pe W27 apare un diez prin cerneala capului, pe W38 unul prin centru. Ambele au intersecție univocă, dar numai parțială, cu masca semnului. Rămân 57 de diezi fără semn cu cap prezent, cinci asocieri deschise și șase capete absente. Pe toate clasele sunt 12 legături fără tip, 128 lipsă și zero asocieri greșite, duplicate sau neverificate în proiecția evaluată. Cele 45 de comparații ale solverului și inventarul duratelor rămân identice. Propunerile nu certifică înălțimea finală sau exportul.

La ascunderea individuală din intrarea double-sharp, `node integral/score-grid-omission-audit.js --chord-ink` regăsește 41/112 diezi față de 14/112 anterior, zero confuzii și zero recuperări pentru celelalte clase. Fără niciun exemplu păstrat, etapa nu recuperează nicio legătură ascunsă din cele 183.

În primul experiment cu două exemple păstrate pe pagină, o propunere pe W38 intersecta doi diezi vecini. Un capăt era comun unor contururi căutate pentru note diferite. După excluderea revendicărilor concurente, `node integral/score-direct-ports-audit.js` verifică perechile folosite de propunerile noi și prima pereche independentă pentru fiecare număr de brațe eligibil pe fiecare pagină. În 12 experimente apar 398 de omisiuni cumulate, 74 de recuperări și 15 alte propuneri corecte, fără erori observate. Același simbol poate participa în mai multe experimente. Aceste rezultate nu se adună la scorul pe paginile intacte.

### Etapa 226 — Becari cu două capete libere și traseu între punctele de prindere

Dintre cele 12 relații cu tip nedecis între becar și diez, trei prezintă două capete libere opuse în cadrul portativului. Punctele lor de prindere sunt ordonate și conectate printr-un traseu al semnului. Cerneala rămâne continuă în imagine. O masă de cerneală comună nu înlocuiește traseul dintre punctele de prindere. Într-un caz de bemol din V1, ordinea capetelor singură ar fi admis o confuzie. Nu impunem existența unui ciclu închis pentru această cale. Celelalte căi de recunoaștere se păstrează.

Verificarea `node integral/score-sign-ports-audit.js --paired-tails` ascunde simultan tipurile celor 191 de semne legate, păstrând segmentarea și asocierile. Regula selectează 17 becari confirmați de referință, dintre care 14 deja cunoscuți și trei noi. Pentru celelalte 174 se abține. Pe W37, W40 și W46 se modifică numai tipul și dovada asociată. Dintre cele trei semne, două au toate eșantioanele în masca de referință și unul are intersecție parțială univocă. Cele 191 de legături rămân identice.

Prima variantă a regulii a confundat trei variante de diezi când am omis câte două muchii din descrierea semnului. Toate păstrau brațe libere în graful paginii. Acum orice muchie terminală omisă, incidentă la un nod al semnului sau al masei sale, oprește propunerea. `node integral/score-paired-tails-omission-audit.js` repetă testul pe toate cele 15 pagini cu imaginea și graful integral intacte. La o muchie omisă, nouă propuneri corecte din 1.716 variante, zero greșite. La două muchii omise, 17 corecte din 8.117 variante, zero greșite. Restul sunt abțineri. Acest experiment testează segmentarea incompletă, nu ștergerea fizică a cernelii.

| Indicator V1 | Etapa 225 | Etapa 226 |
| --- | ---: | ---: |
| Becari cu tip confirmat | 46/96 | 49/96 |
| Relații de alterație cu tip confirmat | 179/319 | 182/319 |
| Relații cu tip încă deschis | 12 | 9 |
| Grupuri cu toate tipurile de alterații identificate | 55/130 | 56/130 |
| Grupuri structural complete cu trasee | 375/471 | 375/471 |

Grupul suplimentar este pe W40. Nu s-au observat tipuri sau proprietari greșiți, duplicate sau identificări neverificate în inventarul evaluat. Cele 45 de comparații ale solverului și inventarul duratelor rămân identice. Rezultatele sunt condiționale, iar 128 de legături de alterație încă lipsesc. Testul nu verifică propagarea efectului muzical al becarului în măsură.

### Etapa 227 — Ramuri suplimentare pe același ciclu

Pentru semnele cu mai multe capete libere, motorul verifică dacă graful conex are un singur ciclu independent și urmărește fiecare capăt până la punctul lui de prindere pe ciclu. Compară ordinea grupurilor de capete și a punctelor de prindere în cadrul portativului. Două brațe care ajung la același nod nu au nevoie de o ordine internă. Ieșirile din graf trebuie explicate de liniile portativului respectiv. Nicio linie nu este ștearsă. Simplul criteriu al unui ciclu și al capetelor extreme ar fi selectat și trei diezi pe paginile intacte.

Pe W33 și W45 se identifică încă doi becari, ambii cu eșantioanele integral în masca de referință. Cele 191 de legături rămân identice. Din înregistrările anterioare, 189 sunt neschimbate și două trec de la tip deschis la becar. Numărul becarilor cu tip confirmat crește de la 49 la 51 din 96. Pe toate clasele sunt 184/319 cu tip confirmat, șapte legate fără tip și 128 de legături absente. Zero asocieri greșite, duplicate sau neverificate în proiecția evaluată. Pe W33 un grup suplimentar are toate tipurile de alterații identificate, ridicând totalul la 57/130. Structura rămâne 375/471. Cele 45 de comparații ale solverului și inventarul duratelor sunt identice.

Testul cu toate cele 191 de tipuri ascunse produce 20 de propuneri corecte și 171 de abțineri. Calea ciclului selectează șase becari, inclusiv cei doi noi. Controlul ieșirilor neexplicate este acum aplicat și semnelor cu două capete. Acesta pierde trei răspunsuri din testul cu tip ascuns al etapei 226, dar păstrează înregistrările respective pe paginile intacte. A fost necesar după observarea a trei confuzii cu diezi în simulările cu trei și patru muchii omise.

Când descrierea semnului este incompletă, motorul verifică și muchiile prezente în graful paginii între nodurile deja observate. Nu adaugă noduri și nu folosește continuările de portativ pentru a închide traseul. Înainte de această recuperare, controlul strict dădea doar un răspuns corect în întregul test extins. Auditul verifică separat că fiecare muchie recuperată fusese într-adevăr omisă.

| Muchii omise | Variante | Tip corect | Toate muchiile recuperate | Tip greșit |
| --- | ---: | ---: | ---: | ---: |
| 1 | 1.716 | 77 | 77 | 0 |
| 2 | 8.117 | 120 | 119 | 0 |
| 3 | 26.127 | 100 | 98 | 0 |
| 4 | 62.851 | 48 | 48 | 0 |

În total sunt 345 răspunsuri corecte și 98.466 de abțineri. Variantele refolosesc aceleași semne și păstrează imaginea și graful paginii. Acest test nu măsoară recuperarea cernelii fizic absente. Rezultatele rămân condiționale și nu schimbă exportul.

### Etapa 228 — Profilul scrisului pe pagină și transferul între portative

Întrebarea testată este dacă un exemplu de pe aceeași pagină poate susține un alt semn cu legături interne diferite. Numărul de capete singur confundă becari, bemoli și diezi. Profilul nou păstrează ordinea capetelor ramurilor în cadrul portativului și poziția lor de o parte sau alta a nivelului notei. Pentru domeniul becar sau diez se verifică și ordinea întoarsă cu o jumătate de tură. Egalitățile se păstrează. Sunt necesare ramificare, cerneală continuă și justificarea ieșirilor din graf prin portativ. Nu se impune o direcție a trăsăturilor. Aceasta este o ipoteză condițională despre scris, fără a declara că ordinea caracterizează universal tipul.

Comparația exclude aceeași notă, același simbol și eșantioanele comune de cerneală. Exemplele care își declară la rândul lor surse în dovada de profil nu votează ca martori independenți. Un conflict de tip oprește propunerea. Semnele nou propuse nu devin surse în această trecere. Grafurile de intrare și măștile de evaluare sunt separate.

Pe W45, doi becari cu câte trei capete de ramuri au aceeași ordine cu un singur exemplu cunoscut de pe pagină. Toate eșantioanele celor două propuneri sunt în măștile respective. La ascunderea exemplului ambele rămân deschise. O propunere inițială pe W46 a fost retrasă deoarece o ramură liberă rămânea în afara semnului. Prima verificare PNG pornită înaintea retragerii a semnalat diferența pe W46. După corecție, comparația cu proiecția regenerată a trecut pe toate cele 15 imagini PNG.

| Indicator V1 | Etapa 227 | Etapa 228 |
| --- | ---: | ---: |
| Becari cu tip confirmat | 51/96 | 53/96 |
| Alterații cu tip confirmat | 184/319 | 186/319 |
| Alterații legate fără tip confirmat | 7 | 5 |
| Grupuri cu toate tipurile identificate | 57/130 | 58/130 |
| Grupuri structural complete cu trasee | 375/471 | 375/471 |

Toate cele 191 de legături se păstrează, 189 de înregistrări sunt identice și două primesc tipul becar. Nu s-au observat tipuri sau proprietari greșiți, duplicate sau asocieri neverificate în proiecția evaluată. Cele 45 de comparații ale solverului și inventarul duratelor rămân identice. Lipsesc încă 128 de legături.

La ascunderea individuală a tipurilor, metoda regăsește 25 de becari și nouă diezi din cele 184 de semne cu tip cunoscut. La ascunderea simultană a tipurilor de pe fiecare portativ în parte, regăsește 23 de becari și nouă diezi, cu rezultate pe șapte pagini. Una dintre cele două propuneri noi rezistă și acestui test. Fără exemple pe pagină metoda se abține. Testele păstrează segmentarea și proprietarii observați. Nu demonstrează generalizarea la autori nevăzuți.

În experimentul separat cu tip ascuns și muchii scoase din descrierea fiecărui semn, varianta fără controlul ieșirilor confunda inclusiv bemoli cu becari. După control și verificarea ramificării, din 98.811 variante cu una până la patru muchii omise apar 30 de răspunsuri corecte și 98.781 de abțineri, fără confuzii observate. Aceste rezultate nu se adună la cele ale altor etape.

### Etapa 229 — Primul acord și fragmentele repetate de armură

Din 128 de legături absente la intrare, pentru șase existau atât o notă, cât și o alterație intersectând masca. Acceptarea directă a primului acord fără verificarea antetului ar fi adăugat patru asocieri. Două sunt confirmate, una intersectează două măști, iar alta are proprietarul greșit. Pe W38, două relații suplimentare de referință pentru același diez implică note dintr-un acord anterior semnului. Aceste relații rămân deschise.

Când nu există o notă anterioară sau două bare distincte, noua căutare verifică dacă primul acord urmează unui fragment de armură repetat. Două portative trebuie să se indice reciproc, să aibă fragmente de aceeași cardinalitate, cu cerneală verificată și intervale de proiecție suprapuse pentru membrii corespunzători. Căutarea include portativele dintre ele. Semnul candidat trebuie să urmeze fragmentelor din acel interval, iar nucleul lui trebuie să cuprindă nivelul unei singure note din primul acord legat reciproc de tijă. Nu se certifică armura și nu se exclude posibilitatea continuării ei.

Pe W04 apar două asocieri suplimentare confirmate, una cu eșantioane integral în mască și una cu intersecție parțială univocă. Una are tipul diez. Cealaltă rămâne între becar și diez. Toate cele 191 de înregistrări precedente se păstrează. Rezultatul este 193/319 asocieri, 187 tipuri confirmate și șase deschise. Zero tipuri sau proprietari greșiți, duplicate sau asocieri neverificate în proiecția evaluată. Acoperirea grupurilor cu toate alterațiile asociate crește de la 60 la 62 din 130 și a celor cu toate tipurile de la 58 la 59. Structura rămâne 375/471.

Etapa de asociere, luată separat, regăsește 147 dintre cele 163 de legături de intrare ascunse pe rând și se abține pentru 16. Cele două propuneri noi dispar fără fragmente și nu mai pot folosi o pereche dacă ștergem cerneala conturului unuia dintre martori. Cele 45 de comparații ale solverului sunt identice. Acesta este un test al ipotezelor condiționale, fără modificarea exportului.

#### Contactul fizic al semnelor

`node integral/score-sign-contact-audit.js` compară pixelii vecini în opt direcții cu măștile liniilor de portativ, exclusiv în evaluare. Numără relații de referință. O mască poate avea mai multe note. Coloana pentru alte contacte include și semne care ating simultan linii de portativ.

| Situație | Izolate | Contact exterior numai cu portativul | Alte contacte | Total |
| --- | ---: | ---: | ---: | ---: |
| Legătură confirmată | 15 | 154 | 24 | 193 |
| Cap prezent, semn absent | 15 | 70 | 22 | 107 |
| Cap absent | 2 | 11 | 2 | 15 |
| Componente prezente, legătură absentă | 0 | 3 | 1 | 4 |

Cele 15 semne izolate fără identificare sunt fiecare o singură componentă de cerneală. Toate au muchii în graf. Patru nu au nicio celulă de hârtie incidentă detectată, inclusiv un diez și trei bemoli. Această observație motivează căutarea pornind de la componente întregi, inclusiv cele fără ciclu. Nu implică lipsa fizică a contururilor și nu certifică tipul vreunui semn suplimentar.

### Etapa 230 — Desenul integral al alterațiilor izolate

Stratul de cerneală urmărește componentele de pixeli legate inclusiv pe diagonală și regiunile de hârtie conectate prin laturi. Verifică dacă o regiune albă ajunge la exterior, inclusiv printr-o porțiune de margine deja vizitată. Această verificare a eliminat bucle false observate în prototip. Păstrează portativele și nu consultă măștile MUSCIMA++.

Stratul de relații analizează componente întregi pe care graful le reprezintă fără zone compacte de cerneală. O ramură care se întoarce spre punctul de plecare poate susține un bemol și când bucla nu se închide. Patru trăsături cu opt capete grupate pe părți opuse pot susține un diez chiar dacă cerneala se întâlnește în interior. Pentru un ciclu cu două capete, poziția punctelor de prindere față de hârtia închisă diferențiază o întoarcere pe aceeași parte de două prelungiri opuse. Aceste dovezi sunt condiționale. Căutarea cere o singură asociere între componentă și un cap al acordului următor, cu tijă reciprocă, fără bară de măsură interpusă. Respinge componentele care ating marginea imaginii, portativele identificate sau semnele deja rezervate.

Pe W05 s-a recuperat un bemol cu bucla deschisă, pe W38 un diez fără celulă centrală, pe W45 un becar și pe W48 un bemol cu buclă închisă. În toate cele patru cazuri, parcurgerea independentă a cernelii de la pixelul inițial a regăsit exact masca de referință, iar tipul și legătura reciprocă la cap corespund. Înlăturarea cernelii componentei în copia de test retrage asocierea. Toate cele 193 de înregistrări anterioare rămân identice.

| Indicator V1 | Etapa 229 | Etapa 230 |
| --- | ---: | ---: |
| Alterații asociate | 193/319 | 197/319 |
| Alterații cu tip confirmat | 187/319 | 191/319 |
| Cap prezent fără semn recunoscut | 107 | 103 |
| Dintre acestea, izolate | 15 | 11 |
| Grupuri cu toate alterațiile legate | 62/130 | 63/130 |
| Grupuri cu toate tipurile | 59/130 | 60/130 |
| Grupuri structural complete cu trasee | 375/471 | 375/471 |

Rămân șase relații fără tip, 122 de relații absente și zero tipuri sau proprietari greșiți, duplicate sau asocieri neverificate în proiecția evaluată. Cele 45 de comparații ale solverului și inventarul duratelor sunt identice. Pe W05 se completează inventarul de alterații al unui grup. Exportul muzical rămâne neschimbat.

La ascunderea simultană a celor 193 de semne și legături de intrare, detectorul regăsește patru din cele 15 izolate cunoscute anterior. Varianta inițială regăsea unul. Nouă dintre cele 15 aveau graf fără zone compacte. Acest test păstrează graful de cerneală, notele și celelalte simboluri. Cele patru recuperări din test nu se adună la câștigul pe paginile intacte.

### Etapa 231 — Cerneală compactă și mai multe tije în dreptul unei alterații

Proiecția condițională păstrează portativul și toate traseele. Într-un desen izolat cu o singură zonă compactă urmărim capetele libere, punctele de intrare și hârtia închisă între ele. Refolosim un simbol neclasificat numai când coincid toate muchiile și toate zonele compacte. Pentru capul notei verificăm și cerneala proprie când centrul cade în afara nivelurilor semnului. La mai multe tije cerem o intersecție comună a proiecțiilor capetelor în direcția citirii, acorduri întregi și un singur cap compatibil. Acest test nu stabilește simultaneitatea muzicală.

| V1, 15 pagini | Etapa 230 | Etapa 231 |
|---|---:|---:|
| Legături confirmate | 197/319 | 200/319 |
| Tip și cap corecte | 191/319 | 194/319 |
| Semne izolate nelocalizate cu cap cunoscut | 11 | 8 |
| Grupuri cu toate alterațiile legate | 63/130 | 65/130 |
| Grupuri cu toate tipurile | 60/130 | 62/130 |
| Grupuri structural complete cu trasee | 375/471 | 375/471 |

Toate cele 197 de înregistrări vechi coincid individual. W05 #522 este un bemol al cărui nivel intersectează cerneala capului. W37 #548 este un becar reutilizat. W40 #468 este un diez în fața a trei capete pe două tije. Cele șapte semne ale etapei de componente izolate, inclusiv cele patru anterioare, coincid integral cu măștile și relațiile de referință. Zero tipuri sau proprietari greșiți, duplicate sau legături neverificate. Rămân 119 legături absente și șase tipuri nerezolvate. Cele 45 de comparații ale solverului și inventarul duratelor rămân identice. Exportul nu se schimbă.

Dintre 96 de relații de becar, 55 au tip și cap corecte, cinci au doar capul corect, 28 nu au semn localizat, șapte nu au cap și una este deschisă. La W40 #480 trăsăturile depășesc intersecțiile, producând patru capete libere. La W40 #501 capetele de note și tija reciprocă sunt atribuite unor portative diferite. Numărul de capete libere descrie o variantă de desen, nu definește identitatea unui becar. Nu deducem tipul sau vocea prin simpla asemănare.

### Etapa 232 — Portativul capetelor dintr-un grup cu grinzi

Pe cele 15 pagini, 48 dintre cele 2.405 tije cu capete au cel puțin un cap atribuit altui portativ decât tija. Parcurgerea reciprocă a tuturor legăturilor tijă–grindă și tijă–cap din graf găsește 22 de astfel de tije în 12 grupuri cu acord unanim al capetelor detectate. Portativul comun este folosit doar pentru căutarea proprietarului unei alterații izolate. Grafurile originale, pozițiile și ritmul se păstrează.

Pe W40 #501 becarul se leagă de capul #298. Masca coincide integral. Cele 200 de înregistrări anterioare rămân identice, inclusiv identificatorii. Proiecția ajunge la 201/319 relații și 195/319 cu tip corect. Rămân 118 relații absente, șase tipuri deschise, zero duplicate, zero proprietari sau tipuri greșite. Grupurile structural complete rămân 375/471. Cele 45 de comparații de rezolvare și inventarul duratelor coincid.

Patru schimbări de portativ și două întreruperi ale legăturilor cu grinda retrag fiecare asocierea și invalidează dovada anterioară. O primă versiune renumerota diezul #468. Rezultatele care depind de consens se adaugă acum la final.

Unanimitatea este relativă la graful detectat. Referința arată și un al treilea cap #471 pe tija #184 a becarului, absent din graf. Acesta nu intră în rezultatele etapei. Nici portativul unei voci, nici completitudinea unui acord nu se pot deduce doar din această verificare.

### Etapa 233 — Continuarea tijei prin intersecții cu portativul

Prima ipoteză, urmărirea identificatorului tijei dincolo de capul extrem, a dus și la o cheie, o pauză și un steag. În graful de relații cerem o succesiune de noduri cu patru ramuri. La fiecare nod, ramura opusă în ordinea circulară continuă traseul. Celelalte două ramuri aparțin aceleiași linii de portativ și o continuă în ambele sensuri. Toate ramurile, inclusiv cele ale portativului, au nevoie de cerneală continuă în imaginea originală. Unicitatea se verifică atât pentru tijă cât și pentru zona de cerneală. Această situație acoperă o familie de intersecții. Ramurile fuzionate sau lipsă pot împiedica demonstrația.

| V1, proiecție structurală | Etapa 232 | Etapa 233 |
|---|---:|---:|
| Capete principale localizate | 2446/2542 | 2448/2542 |
| Capete principale absente | 96 | 94 |
| Grupuri complete fără trasee suplimentare | 373/471 | 374/471 |
| Grupuri complete cu trasee | 375/471 | 376/471 |
| Grupuri cu toate alterațiile identificate | 62/130 | 62/130 |

W38 #51 se leagă de tija #313 după două intersecții, W40 #471 de tija #184 după una. Centrele sunt în măștile respective, capetele erau absente și fiecare relație este reciprocă în adnotări. Toate localizările vechi se păstrează, fără detecții false noi. La W40 grupul grinzii #246 este complet structural. Alterația #472 rămâne nelegată. Cele 13 întreruperi ale dovezilor retrag fiecare candidatul corespunzător.

În cele 45 de comparații ale solverului se extind inventarul de capete și intervalul ocupat pe direcția citirii pentru cele două tije, inclusiv intervalul contradicției de portativ pe W40. Opțiunile, duratele, contradicțiile și soluțiile se păstrează. Proiecția structurală lasă deschise umplerea, poziția muzicală și durata. Exportul nu se schimbă.

### Etapa 234 — Tija traversează interiorul capului

La intrare, 47 din 94 de capete absente au o tijă deja localizată. Pentru 15 există o zonă compactă cu centrul în mască. Simplul fapt că o tijă trece printr-o zonă compactă produce 19 posibilități, inclusiv întâlniri cu grinzi și steaguri. Căutăm o singură pereche de treceri prin acea zonă, pe tija comună, la noduri distincte, cu cerneală continuă și fără grinda grupului pe ramurile incidente.

Pe W38 capul #78 se asociază cu tija #339. Proiecția structurală ajunge la 2449/2542 capete principale, cu 93 absente. Localizările existente și numărul de grupuri complete se păstrează. Verificarea cumulată cu etapa 233 include 16 întreruperi ale dovezilor și 45 de comparații de rezolvare. Umplerea și durata rămân deschise.

### Etapa 235 — Capete desenate printr-o ramură și recontrolul alterațiilor

Pe W43 autorul folosește și o singură ramură de cerneală pentru un cap de notă. Un steag de pe W21 arată local la fel. Căutăm o ramură cu extremitate între liniile exterioare ale portativului, pe partea capetelor deja legate de aceeași tijă fără grinzi. Urmărim perechile de continuări până la extremitatea liberă a tijei. Dacă traseul intră într-o zonă compactă sau se termină într-o atașare, nu îl folosim pentru această ipoteză. Ramurile de portativ rămân în dovadă. Centrul propus este un punct din traseu, fără condiții de lungime sau grosime.

Cele trei ramuri W43 #206, #237 și #250 corespund unor capete absente pe tijele #633, #643 și #678. Un prim test permitea reaplicarea aceleiași ramuri. Identificatorul ramurii este acum rezervat de capul proiectat, iar o proiecție veche este respinsă la reaplicare. Un steag cu traseu liber și un cap pot rămâne ambigue în alte manuscrise. Aceste legături rămân ipoteze structurale.

Reaplicăm regula existentă de asociere a alterațiilor doar pentru capetele adăugate. Pe W38 diezii #469 și #486 se leagă de capetele #51 și #78. Cele 201 relații anterioare rămân identice individual. Proiecția ajunge la 203/319 relații și 197 tipuri confirmate, cu șase tipuri deschise, 116 relații absente, zero duplicate, zero proprietari sau tipuri greșite. Diezul #472 de pe W40 rămâne deschis.

Cu etapele 233–235, proiecția localizează 2452/2542 capete principale. Mai lipsesc 90. Cele șase centre noi sunt în măștile respective și au legături reciproce cu tijele de referință. Nu apar localizări false noi. Toate cele 32 de întreruperi ale dovezilor de cap retrag ipoteza afectată. Înlăturarea cernelii fiecărui diez retrage legătura. Cele 45 de comparații de rezolvare păstrează opțiunile și soluțiile ritmice. Umplerea, poziția muzicală și durata capetelor adăugate rămân deschise în proiecție.

### Etapa 236 — Diezul în contact cu cerneala capului

Din cele 116 relații absente, 38 au cel puțin o muchie care atinge zona capului și trece prin masca semnului. Acea muchie poate aparține portativului. O căutare doar prin conectivitate a inclus pe W33 o regiune întinsă peste alte două note și pe W45 două alterații diferite. Niciuna nu este acceptată.

Pentru familia cu șapte extremități libere, a opta intră în zona unui singur cap. Căutăm o atribuire injectivă a extremităților de jur împrejurul unui punct interior. Verificăm ordinea pe portativ, absența unei bare între ele, apartenența reciprocă la tijă și continuitatea cernelii de la contact până în zona capului. O cale ocolitoare prin portativ nu este suficientă. Spațiile închise care arată aceleași extremități și același contact produc o singură ipoteză. Ramurile exterioare care nu leagă extremitățile sau ciclurile se păstrează în dovadă. Două astfel de ramuri ale portativului sunt excluse din inventarul propriu al semnelor.

| V1, 15 pagini | Etapa 235 | Etapa 236 |
|---|---:|---:|
| Alterații asociate corect | 203/319 | 205/319 |
| Tip și cap corecte | 197/319 | 199/319 |
| Grupuri cu toate alterațiile legate | 65/130 | 66/130 |
| Grupuri cu toate tipurile | 62/130 | 63/130 |
| Grupuri structural complete cu trasee | 376/471 | 376/471 |

W27 #346 se leagă de #96 și W40 #472 de #471. Grupul grinzii #246 de pe W40 are acum toate cele cinci capete și ambele alterații legate și identificate. Toate cele 203 asocieri vechi coincid individual. Cele 18 întreruperi ale dovezilor retrag fiecare legătura vizată. Fiecare extremitate liberă se află în masca de referință, iar fiecare muchie a simbolului o intersectează. Aceste verificări nu demonstrează egalitatea pixel cu pixel a măștilor. După ascunderea semnelor asociate anterior se regăsește și un diez cunoscut de pe W38, fără a-l număra din nou. Cele 45 de comparații de rezolvare sunt identice.

Rămân 114 asocieri absente și șase tipuri deschise, fără proprietari sau tipuri greșite, duplicate ori asocieri neverificate în proiecție. Numărul extremităților descrie familia urmărită. Alte moduri de scriere a diezului și contactele multiple rămân de investigat. Proiecția este condițională și nu schimbă exportul.

### Etapa 237 — Pozițiile se recalculează după modificarea acordurilor

Pe W43, capul intern 83 a fost repoziționat și a păstrat identificatorul. În versiunea inițială poziția 3 aparținea altei localizări. În graful actual referința indică linia 4. Nu transferăm poziția anterioară între grafuri. Modulul recalculează suportul pe graful cu acordurile actualizate și lasă această poziție deschisă.

Pentru un spațiu cerem încadrarea întregii zone compacte sau a ramurii între liniile consecutive, cu mostre de cerneală de ambele părți și fără pereche de trecere care aparține liniei. Pe W46, capul intern 288 ar fi plasat greșit dacă am lua doar centrul zonei compacte. O trecere a liniei prin acea zonă împiedică restrângerea. În acorduri păstrăm toate diferențele de indice dintre pozițiile admise. Indicele zero corespunde primei linii. O unitate reprezintă o treaptă diatonică.

În V1 avem referință de poziție pe portativ pentru 1991 de capete principale și 11 mici. Dintre ele, 976 au un domeniu verificat, iar 239 au o singură poziție compatibilă, inclusiv patru dintre cele șase capete recuperate în etapele 233–235. Toate cele 207 poziții unice confirmate anterior pe aceleași capete se păstrează. Cele 32 de poziții unice suplimentare se retrag la întreruperea cernelii de sprijin. Trei dintre cele 22 de perechi de acord comparabile au interval unic. Nicio poziție de referință comparabilă nu este exclusă de domeniul ei.

Limite separate. 467 de capete localizate nu au o referință directă linie sau spațiu. 142 de localizări nu au corespondent, dintre care opt au o poziție unică în ipoteza că sunt capete, inclusiv trei noi. Aceste opt poziții nu intră în totalul confirmat. Un domeniu unic nu certifică existența notei, cheia, octava sau alterația. Exportul rămâne neschimbat.

### Etapa 238 — Domenii de poziție pe baza liniilor vecine

Când suportul complet lipsește, un punct aflat între două linii consecutive poate indica spațiul sau una dintre liniile vecine. Ipoteza este condiționată de localizarea și atribuirea corectă a capului și de absența unei deplasări dincolo de liniile adiacente. Cerem probe de cerneală ale ambelor linii de o parte și de alta a punctului în direcția citirii. Punctul însuși trebuie să fie pe cerneală sau într-o regiune de hârtie închisă, reverificată pixel cu pixel în imaginea originală. Nu extrapolăm această regulă în afara portativului.

Pe cele 15 pagini, apar 762 de domenii noi comparabile cu referința, inclusiv opt capete mici. Pentru 691 centrul cade pe cerneală, pentru 71 în interiorul hârtiei închise. Toate includ poziția de referință. Niciunul nu este redus la o singură opțiune. Acoperirea cu domenii crește de la 976 la 1738 din 2002. Dintre ele, 239 sunt unice. Dintre cele 264 rămase, 257 se află pe liniile exterioare sau în spațiile adiacente din exterior. La 76 de perechi de capete din acorduri ambele poziții au acum referință și domeniu, dintre care 40 au aceeași ordine în toate combinațiile și trei au o diferență unică.

Alte 46 de domenii noi apar pe localizări fără corespondent. Nu sunt incluse în cifrele confirmate. La toate cele 83 de regiuni de hârtie folosite, inclusiv cele fără corespondent, deschiderea conturului retrage dovada. Cele 467 de capete fără referință directă de poziție rămân separate.

### Etapa 239 — Ordinea tuturor capetelor din acord

Pentru capetele reciproce ale unei tije comparăm ordinea față de fiecare linie a portativului. Dacă ordinea diferă între linii, nu o folosim. Stratul muzical păstrează ipoteza explicită a unui acord cu trepte distincte. Calculează prin propagare în ambele sensuri valorile care apar în cel puțin o atribuire strict ordonată pentru întregul lanț. Diferențele dintre două trepte trebuie să admită și toate capetele intermediare. Dacă nu există soluții, rezultatul semnalează contradicția. Domeniile inițiale sunt păstrate.

În V1 se pot forma 81 de grupuri, dintre care zece au și capete fără domeniu. Niciunul dintre lanțurile observate nu este contradictoriu. Dintre 85 de perechi, 76 sunt comparabile cu referința. Toate 76 au ordinea corectă în ipoteza verificată, față de 40 determinate anterior fără constrângerea de ordine. Nouă perechi sunt neverificate. Domeniile se restrâng pentru 15 capete comparabile, fără alte poziții unice. Trei diferențe sunt unice. Testul sintetic compară solverul cu enumerarea completă pentru 4097 de domenii de acord, inclusiv incompatibilități.

Pozițiile rămân relative la portativ. Un interval diatonic nu stabilește singur sunetul MIDI. Cele 239 de poziții unice nu reprezintă 239 de note integral reconstruite. În special, ordinea nu stabilește poziția capetelor din afara portativului. Pe graful cu contacte, în afara liniilor și fără domeniu anterior, 97 de capete cu linii suplimentare adnotate nu au nicio legătură la fragmente de acest fel, iar cinci au fragmente asociate în lipsa unei legături în referință. Acest diagnostic include și capetele mici. Absența unei legături nu certifică absența liniei.

### Etapa 240 — Linia suplimentară comună mai multor capete

Un fragment legat de capul interior al acordului nu justifică automat o linie suplimentară pentru capul exterior. În prima căutare, din opt fragmente propuse, trei aparțin aceleiași linii adnotate, iar cinci nu intersectează o linie suplimentară de referință. Pentru o asociere condițională cerem o tijă reciprocă, ordinea capetelor față de toate liniile portativului, două capete libere ale aceluiași traseu care încadrează ambele note și conexiune prin zona compactă a capului interior. Traseele de la punctele de contact la zona compactă se verifică în imagine.

Pe W40, cele trei fragmente ale liniei #388 aparțin capului #304 și sunt acum asociate și capului #303. Aceasta adaugă o relație și completează inventarul pentru încă un cap. Din 487 de capete principale cu linii suplimentare, 461 sunt localizate și 253 au inventarul exact, față de 252 pe aceeași proiecție de intrare. Auditul folosește mulțimea liniilor distincte. Fiecare fragment asociat trebuie să intersecteze exact o linie suplimentară adnotată și toate liniile așteptate trebuie să apară. Nu se certifică întregul contur al liniei și nu se atribuie automat o înălțime.

Toate cele trei întreruperi ale dovezii retrag asocierea. La ascunderea succesivă a legăturilor comune ale unui cap se recuperează și o asociere existentă pentru linia #364. Aceasta nu se adună la câștigul pe intrările intacte. Cele 45 de rezultate ale solverului rămân identice. Legăturile absente și cele contradictorii raportate în etapa 239 rămân deschise.
