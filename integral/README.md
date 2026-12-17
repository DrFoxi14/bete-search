# IDSR integral · experiment V1

[Comparație cu originalul și rulare unificată pe o pagină](page-engine.md)

Motor C++17 separat de aplicație și de motorul din `5bf36cb`. Intrarea este imaginea binară integrală. Fiecare ieșire descrie **ipoteze**, inclusiv atunci când o asociere cu referința este unică. Nucleul nu scrie evenimente muzicale în .idsr.

## Reproducere

Din rădăcina copiei de lucru cu datele V1 instalate, rulează `sh integral/run.sh`. Rezultatele locale sunt în `data/int-results/`. Deschide `review.html` și selectează pagina și stratul. Datele manuscriselor nu sunt incluse în Git.

1. `unit.cpp` verifică toate cele 512 imagini 3×3 în ambele sensuri de eșantionare. Compară numărul de goluri cu o umplere independentă a hârtiei și acoperirea prin cel mult două drumuri cu enumerarea exhaustivă. Pentru fiecare interval compară și verdictul de necesitate cu intersecția tuturor acoperirilor optime enumerate.
2. `check.js` citește exclusiv lista V1 și decodifică PNG. Programul primește dimensiunile și octeții 0 sau 255 pe stdin. Nu primește numele paginii sau adnotările.
3. `rotate.js` repetă inferența la 90°, 180° și 270°. Reasociază drumurile după ordine, inversează transformarea și compară intervalele complete.
4. Numai `test.js` citește XML-urile de referință. Verifică fiecare interval pe imagine, adiacența consecutivă și unicitatea potrivirilor, apoi generează raportul. V1 a fost folosit și pentru dezvoltare.

## Ce este demonstrat

Graful reține fiecare interval maximal de cerneală. Două intervale din secțiuni consecutive sunt incidente dacă există contact între pixeli, inclusiv diagonal. Hârtia folosește vecinătatea cu patru direcții. Pentru ambele axe, motorul reconstruiește imaginea din intervale și verifică egalitatea fiecărui octet. Compară numărul componentelor și rangul ciclurilor E − V + C. Pe V1 sunt 1.382 de componente și 10.679 de goluri.

Lanțurile bijective se comprimă reversibil. Pentru un număr fix de drumuri, fluxul de cost minim maximizează numărul de intervale distincte vizitate. Prima vizită valorifică fiecare interval o dată. Următoarele vizite sunt gratuite. Muchiile reziduale inverse permit refacerea alegerilor anterioare. Astfel, o intersecție poate aparține mai multor trasee. Reordonarea ieșirilor la o intersecție păstrează ordinea intrărilor și muchiile folosite.

## Ce rămâne ipoteză

Căutarea folosește două descompuneri raster. Selectarea axei prin acoperire și alegerea numărului de trasee prin cea mai mare scădere a câștigului marginal după un multiplu de cinci sunt criterii de explorare. Ele nu demonstrează existența unui portativ. Egalitatea între axe lasă orientarea nerezolvată. Gruparea cere o ordine unică a traseelor simultane. Modelul curent vizează portative cu cinci linii și nu acoperă încă pagini cu orientări mixte sau portative cu alt număr de linii.

Pe W‑21 alegerea succesivă, fără reatribuire, a lăsat 30 de trasee în loc de 35. Fluxul global a recuperat grupul. Modul de departajare a soluțiilor egale poate varia cu rotația. Cele patru citiri au aceeași cardinalitate pe toate paginile, dar 21.229 de intervale ale citirii inițiale variază. Acordul celor patru citiri nu echivalează cu acordul tuturor soluțiilor admisibile.

## Măsurători V1

Fiecărui traseu îi corespunde linia cu cele mai multe coloane în care intervalul atinge masca. Cele 470 de maxime sunt unice și distincte. Toate cele 94 de grupuri corespund celor cinci linii consecutive ale unui portativ adnotat. Contactul nu cere egalitatea pixelilor. Un interval poate conține și o tijă, un cap sau alt simbol.

Din 1.468.180 de coloane ale dreptunghiurilor, 1.387.667 au cerneală de referință. Traseele ating 1.310.702 dintre ele (94,45%). Rezultă 76.965 de coloane cu cerneală ratate. Numai 80 de linii au toate coloanele vizibile atinse. W‑38 are cea mai mică acoperire (79,14%).

Un contact simultan al celor cinci trasee atinge 136 din 305 bare. Extinderea la secvențe consecutive de contacte care reunesc cele patru perechi vecine atinge 182. Dacă aceeași mască de bară trebuie să atingă fiecare dintre cele patru perechi la contact, rămân 180 de bare. Dintre cele 490 de zone, 348 îndeplinesc verificarea strictă, una are contact parțial și 141 nu ating nicio bară. O bară poate genera mai multe zone. Aceste rezultate nu măsoară segmentarea corectă în măsuri.

## Necesitatea unui interval

Pentru o axă și un număr de drumuri fixate, diferența a două fluxuri optime este o circulație de cost zero în rețeaua reziduală. După calculul potențialelor, toate costurile reduse reziduale sunt nenegative. Un arc de primă vizită folosit este înlocuibil exact când inversul său este disponibil, cu cost redus zero și capetele aparțin aceleiași componente tare conexe a subgrafului de cost redus zero. Astfel se poate testa necesitatea fără enumerarea soluțiilor pe pagini mari.

Pe V1, 1.405.039 din 1.439.895 de intervale distincte selectate sunt obligatorii în acest sens. Celelalte 34.856 pot fi înlocuite individual. Există 14.782 de apariții stabile la toate cele patru rotații, dar înlocuibile matematic. O apariție se numără pe traseu, deci intervalele comune pot apărea de mai multe ori. Necesitatea vizitării unui interval nu stabilește care traseu îl vizitează sau dacă acel traseu este o linie muzicală.

## Limite

Următoarea problemă este atribuirea intersecțiilor comune, în special pe W‑38. Rămân de construit identificarea notelor, grinzilor, alterațiilor și pauzelor, rezolvarea muzicală și exportul. Pen Test al aplicației originale a rămas identic cu referința, inclusiv P9 și P10. Acesta nu validează motorul experimental.

## Cerneala comună · comparație cu D5

Experimentul este un strat opțional de analiză vizuală. Folosește traseele Integral și predicțiile D5 înghețate pentru aceleași 15 pagini. D5 furnizează ipotezele de tije, grupuri de grinzi și trăsături brute. Nu este o măsurare a unui detector autonom pornit exclusiv din pixeli.

După `sh integral/run.sh`, rulează `sh integral/shared.sh` cu ieșirile D5 disponibile în `data/muscima-pp/out/D5` și evaluările în `data/muscima-pp/eval/D5/v1`. Fișierele produse sunt locale. Deschide `data/int-results/shared.html` pentru exemplele recuperate, `shared.json` pentru identificatori și `shared-eval.log` pentru rezultatul evaluatorului proiectului.

### Ipoteze și limite

- Pentru o tijă fără cap, caut o singură trăsătură secundară pe care n-o revendică altă tijă, grinda, bara sau portativul D5. Verific legătura pe graful cernelii între punctul din mijlocul listei de eșantioane și extremitatea propusă, apoi între cele două extremități ale tijei. Punctul reprezintă localizarea de evaluat. Ipoteza poate lipsi dacă eșantionul cade pe hârtie sau dacă traseul nu este monoton în baleierea testată. Pe W-04, o zonă albă întrerupe legătura la tija 113. Cazul a rămas deschis.
- O trăsătură neatribuită poate completa un grup de grinzi dacă atinge două tije cu capete, toate tijele incidente observate aparțin grupului, iar între contacte există un drum printr-un interval distinct de portativul Integral și de trăsăturile cunoscute ale grinzii. Nu se șterg intersecțiile, chiar dacă intervalul este comun. Se verifică un drum de cerneală. Identitatea tuturor pixelilor de pe drum și existența unei grinzi ritmice suplimentare rămân nedemonstrate.
- `project.js` construiește o copie pentru evaluator. Localizările au dimensiune declarată zero și umplere nerezolvată. Tija este evaluată pe segmentul primitivei principale. Grupul primește o trăsătură de sprijin, fără a incrementa numărul de grinzi. Două măști noi de grinzi sunt acoperite, deși numărul obiectelor de tip grindă emise rămâne 470. Copia este destinată exclusiv evaluării vizuale. Concluziile muzicale sunt înghețate, deci această rulare nu testează reconstrucția muzicală după reintegrare.
- `score-shared.js` verifică apartenența punctelor la măștile exacte ale capetelor omise, vechile și noile erori pe pagină, păstrarea identificatorilor pentru grinzi și relații, precum și egalitatea stratului muzical. Referințele sunt citite numai în etapa de evaluare și vizualizare. Testul C++ acoperă drumurile alternative, un drum unic și întreruperea prin hârtie în ambele baleieri.

| Indicator V1 | D5 | D5 + Integral |
|---|---:|---:|
| Capete principale localizate din 2.542 | 2.056 | 2.066 |
| Tije găsite din 2.337 | 2.048 | 2.054 |
| Grinzi acoperite din 703 | 449 | 451 |
| Relații cap–tijă recuperate | 2.021 | 2.031 |
| Relații tijă–grindă recuperate | 1.234 | 1.244 |
| Localizări false de capete / tije / grinzi | 411 / 375 / 49 | 411 / 369 / 49 |
| Relații greșite cap–tijă / tijă–grindă | 10 / 21 | 10 / 21 |
| Număr greșit de grinzi pe tijele potrivite | 359 | 359 |

## Continuitate și acorduri · față de a38b1b4

În copia cu datele V1 și ieșirile D5 instalate, rulează în ordine `sh integral/run.sh`, `sh integral/shared.sh`, apoi `sh integral/continuity.sh`. Dacă primele două etape sunt deja disponibile în `data/int-results`, este suficientă ultima comandă. Raportul vizual local este `data/int-results/continuity.html`, iar comparația detaliată este `data/int-results/continuity.json`. Prelucrarea scrie într-un director separat, `integral-continuity`. Predicțiile originale și imaginile sunt păstrate.

### Ce au în comun omisiunile inițiale

- Dintre cele 476 de capete principale lipsă, 404 sunt pline, 62 aparțin doimilor și 10 notelor întregi. 106 împart tija cu cel puțin un cap localizat.
- Din 283 de tije lipsă, 230 nu au niciun cap asociat localizat. Alte 53 au cel puțin unul.
- Din 252 de grinzi lipsă, 103 au cel puțin două capete localizate fiecare cu tijă găsită. Alte 85 au o singură legătură cu un cap în referință. O căutare limitată la perechi de tije nu le poate acoperi pe toate.

### Ce s-a testat

1. Un cap suplimentar poate apărea într-o regiune neatribuită legată de o singură tijă. Prima familie caută o regiune incidentă la două linii consecutive și examinează și celelalte regiuni ale aceleiași tije. A doua cere ca patru ramuri să se poată repartiza în mod unic între tijă și linia de portativ. A treia verifică separat contactul cu o trăsătură liberă în cele două descompuneri raster. Au rezultat 13, 8 și respectiv 1 localizări noi. Toate sunt ipoteze vizuale cu umplerea nesoluționată.
2. O tijă se poate opri prematur la o intersecție. Pentru o prelungire cer drum continuu de cerneală, o altă linie întâlnită în același grup și fie o linie nouă față de porțiunea anterioară, fie dovezi de acord. Un cap cu mai multe tije exclude prelungirea. Prima încercare afecta o astfel de tijă pe W-46 și a fost respinsă.
3. Pentru grinzi verific contactele cu extremități distincte sau intersecțiile poliliniilor cu tijele, confirmate și prin cealaltă baleiere. Două identificatoare pe aceeași extremitate nu sunt două contacte. Este necesară cerneală în afara traseului atribuit portativului. Pe W-07 au fost adăugate două primitive vizuale aceluiași grup existent. Cele două măști de grinzi conțin 171/171 și 155/155 eșantioane ale primitivelor. Nu se emite o nouă valoare ritmică.

| Indicator V1 | a38b1b4 | Continuitate |
|---|---:|---:|
| Capete principale localizate | 2.066 | 2.088 |
| Tije găsite | 2.054 | 2.062 |
| Grinzi acoperite | 451 | 453 |
| Legături cap–tijă / tijă–grindă recuperate | 2.031 / 1.244 | 2.053 / 1.252 |
| Localizări false de capete / tije / grinzi | 411 / 369 / 49 | 411 / 369 / 48 |
| Relații greșite cap–tijă / tijă–grindă | 10 / 21 | 10 / 21 |
| Număr de grinzi greșit pe tijele potrivite | 359 | 359 |

### Verificare și limite

Evaluatorul exportă opțional corespondențele deja calculate. Formula de evaluare și toleranțele au rămas aceleași. Pe fiecare pagină se verifică păstrarea potrivirilor, a identificatorilor deja recuperați și absența unor noi obiecte false. Toate cele 22 de centre noi cad direct în măștile adnotate și au legătura corectă cu tija.

Din 20 de prelungiri, 8 trec pragul de acoperire al evaluatorului pentru tije anterior omise, iar 12 privesc tije deja găsite. Ca verificare separată, 1.167 din 1.221 de eșantioane ale prelungirilor cad exact în măști. Pe W-43, tija MuNG 338 are numai 50/94. O tijă găsită nu implică un contur perfect.

Experimentul folosește ipotezele vizuale D5, inclusiv primitivele și incidențele lor. V1 a servit și la dezvoltare. Stratul muzical a fost copiat și verificat pentru egalitate. Integrarea în aplicație, reconstruirea duratelor și validarea pe scris nou rămân deschise.

## Perechi și trasee de cerneală pe V1

Cu proiecția D5 și imaginile V1 disponibile local, succesiunea este `sh integral/run.sh`, `sh integral/shared.sh`, `sh integral/continuity.sh`, apoi `sh integral/pairs.sh`. Ultimul pas pornește din ieșirile de continuitate și scrie `data/int-results/pairs.json` și `data/int-results/pairs.html`. În raport se pot comuta separat propunerea și masca MuNG.

La referința `c83fdc2`, 228 dintre cele 275 de tije lipsă nu aveau niciun cap asociat găsit. Pentru celelalte 47 exista deja cel puțin un cap. Dintre capetele principale lipsă, 91 împărțeau tija cu un cap găsit. Dintre grinzile lipsă, 103 aveau deja cel puțin două capete găsite cu tije găsite, iar 85 aveau un singur cap adnotat. Aceste măsurători provin exclusiv din evaluare.

| Indicator | c83fdc2 | Perechi |
|---|---:|---:|
| Capete principale din 2.542 | 2.088 | 2.103 |
| Tije din 2.337 | 2.062 | 2.074 |
| Grinzi din 703 | 453 | 455 |
| Relații cap–tijă / tijă–grindă recuperate | 2.053 / 1.252 | 2.068 / 1.256 |
| Localizări false capete / tije / grinzi | 411 / 369 / 48 | 411 / 369 / 48 |
| Relații greșite cap–tijă / tijă–grindă | 10 / 21 | 10 / 21 |
| Număr greșit de grinzi pe tijă | 359 | 358 |

### Dovezi și limite

- Trei capete au o trăsătură comună cu tija, opt au un drum indirect, iar două au contact direct și indirect cu aceeași tijă fără cap. Alte două au fost recuperate împreună cu tija lor. Pe W-47, primitiva 312 are un contact concurent cu 207 la extremitatea liberă. Perechea rămâne în lista de cazuri deschise.
- Lungimea vizibilă a unei tije poate fi subestimată la intersecții. Proiecția verifică traseul integral al primitivei la trecerea prin spații consecutive ale portativului sau până la contactul cu grinda. Din 19 trasee evaluate, 12 aduc tije noi și 7 privesc tije deja găsite. Pe segmentele complete, 2.065 din 2.151 de eșantioane cad în măștile tijelor. Pe W-38, tija 316 are numai 50/80. Capetele geometrice ale segmentelor pot diferi de ancorele grafului D5.
- Pentru grinzi se verifică incidența prin intervale de cerneală cu două tije distincte. Un grup existent poate primi o primitivă suplimentară. Pentru un grup nou se cer două extremități. Pe W-38 și W-45, măștile noi conțin 165/171 și 53/53 puncte. Primitiva 112 de pe W-45 acoperă o grindă deja găsită și nu contribuie la câștig.
- Testele compară potrivirile vechi individual, inclusiv numărul de grinzi pe tijă. Toate cele 15 centre noi sunt în măștile capetelor și legăturile cu tijele sunt confirmate. Evaluarea anterioară și formula de potrivire sunt păstrate.
- Aceste propuneri vizuale depind de primitivele și etichetele de candidați D5. Portativele rămân în imagine. V1 a fost folosit și la dezvoltare. Câmpul `brain` a fost verificat pentru egalitate. Nu s-au recalculat durate, înălțimi sau evenimente pentru aplicație.

## Bucle și tije lipsă împreună

După etapa de perechi, rulează `sh integral/loops.sh`. Rezultatele locale sunt `data/int-results/loops.json` și `data/int-results/loops.html`. Raportul permite suprapunerea separată a traseelor și a măștilor MuNG pe imaginea originală.

| Indicator V1 | 83cbcb2 | Bucle |
|---|---:|---:|
| Capete principale localizate din 2.542 | 2.103 | 2.116 |
| Tije găsite din 2.337 | 2.074 | 2.086 |
| Grinzi acoperite din 703 | 455 | 456 |
| Tije omise fără niciun cap asociat găsit | 226 | 214 |
| Tije omise cu cel puțin un cap găsit | 37 | 37 |
| Legături cap–tijă / tijă–grindă recuperate | 2.068 / 1.256 | 2.081 / 1.258 |
| Localizări false de capete / tije / grinzi | 411 / 369 / 48 | 411 / 369 / 48 |
| Relații greșite cap–tijă / tijă–grindă | 10 / 21 | 10 / 21 |
| Număr greșit de grinzi pe tijă | 358 | 358 |

### Observații

Dintre cele 226 de tije fără cap găsit, 150 aveau câte un singur cap plin principal, 35 câte un cap gol de tip `noteheadHalf`, 14 câte un cap mic și 27 mai multe capete. În 176 de cazuri niciun centru al regiunilor D5 nu cădea în masca vreunui cap asociat. Am căutat direct cicluri în graful trăsăturilor rămase. Portativele rămân intacte și participă la verificarea incidențelor.

- O buclă cu o ramură care trece peste un spațiu complet poate apărea și pe bare sau pauze. Prima încercare includea trei bare și o pauză de optime. Verificarea suplimentară reține doar o singură ramură atribuită primitivei care iese din ciclu. Traversarea ambelor margini ale portativului rămâne ambiguă. Pentru un ciclu fără contact cu liniile se cere o traversare confirmată la marginea portativului.
- Separarea în blocuri biconexe a produs și propuneri pe două chei Sol. Pentru un acord cer ca toate ciclurile să fie simple, disjuncte și legate de aceeași primitivă, cu un singur capăt liber. Pe W-46 s-au recuperat capetele MuNG 97 și 98 și tija 351.
- Pentru grinda suplimentară, grupul trebuie să existe deja, tijele să indice același număr de grinzi peste numărul primitivelor atribuite, iar trăsătura liberă să aibă o muchie comună cu toate tijele participante, fără alt proprietar. Pe W-45, 124/124 de eșantioane cad în masca grinzii 325. Grinda 324 și legăturile existente se păstrează.

### Audit

Toate cele 12 tije noi erau omise împreună cu toate capetele asociate. Fiecare dintre cele 13 puncte reprezentative este în masca exactă a unui cap de tip `noteheadHalf`. Au fost confirmate toate cele 13 legături cap–tijă și două legături tijă–grindă. Pe segmentele tijelor, 920 din 1.105 eșantioane cad în măștile exacte. Geometria rămâne aproximativă.

Rezultatele sunt ipoteze vizuale pe V1, folosit și la dezvoltare. Etapa folosește primitivele D5 și păstrează `brain` identic. Clasificarea umplerii, înălțimea și durata nu se deduc din corespondența cu adnotările. Testele acoperă cicluri, muchii multiple, acorduri, ambiguități, păstrarea potrivirilor și absența unor noi erori de numărare pe tijele potrivite.

## Capete pline și tije separate

După `sh integral/loops.sh`, rulează `sh integral/detached.sh`. Rezultatele sunt în `data/int-results/detached.json` și `data/int-results/detached.html`. Galeria arată toate cele 150 de cazuri de pe cele 15 pagini V1, cu filtre pentru contactul măștilor, grindă și starea recuperării.

### Grupul inițial

La `3dc8109`, dintre cele 214 tije omise fără vreun cap asociat găsit, 150 au exact un cap adnotat de tip `noteheadFull`. În 107 cazuri niciun centru al regiunilor D5 nu cade în masca respectivă. Din 73 de perechi cu grinzi, numai 13 au cel puțin o grindă deja găsită.

În adnotări, 63 de perechi au pixeli comuni, 6 se ating doar în vecinătatea cu opt direcții și 81 au măști separate. Măștile descriu atribuirea pixelilor. O linie de portativ poate conecta regiunile în imagine chiar când măștile sunt separate.

### Rezultate

| Indicator | 3dc8109 | După asociere |
|---|---:|---:|
| Perechi lipsă din grupul de 150 | 150 | 144 |
| Capete principale localizate din 2.542 | 2.116 | 2.122 |
| Tije găsite din 2.337 | 2.086 | 2.092 |
| Grinzi acoperite din 703 | 456 | 456 |
| Relații cap–tijă / tijă–grindă recuperate | 2.081 / 1.258 | 2.087 / 1.259 |
| Localizări false capete / tije / grinzi | 411 / 369 / 48 | 411 / 369 / 48 |
| Relații greșite cap–tijă / tijă–grindă | 10 / 21 | 10 / 21 |
| Număr greșit de grinzi pe tijă | 358 | 358 |

Cele șase recuperări au măști separate. Pe W-04 sunt două regiuni cu câte două brațe, dintre care una asociată unei tije ce ajunge la grinda MuNG 285. Pe W-21 sunt două ramuri la portativ și o structură cu patru extremități. Pe W-37 este o ramură la portativ. Toate punctele reprezentative ale capetelor cad în măștile exacte. Pentru tije sunt 365 din 369 de eșantioane în mască.

### Ce afirmă motorul

Detectorul primește proiecția vizuală anterioară și graful D5. Caută drumuri fără ramificații între intersecții consecutive cu portativul. Verifică separat o prelungire la margine sau incidența la o grindă. Compară ordinea candidaților în reperul portativului și blochează asocierile peste capete, tije sau bare deja identificate. Verifică unicitatea pentru ambele elemente din lista de candidați. Cele 17 alternative concurente apar în câmpul `pending` al raportului. Numărul reprezintă alternative, nu perechi distincte din referință.

Unicitatea este condiționată de candidații generați. Legătura vizuală poartă `contact: 'unproven'`. Nu se adaugă pixeli în goluri, portativele se păstrează și umplerea rămâne nerezolvată. Numai evaluatorul și galeria citesc adnotările. Evaluatorul verifică individual corespondențele vechi, tipul fiecărui cap recuperat și toate grinzile asociate tijelor noi. V1 a fost folosit și pentru dezvoltare. Câmpul `brain` a fost verificat pentru egalitate, fără recalcularea interpretării muzicale.

## Joncțiuni în cerneala comună

După etapa `detached`, rulează `sh integral/junctions.sh`. Rezultatele sunt în `data/int-results/junctions.json` și `data/int-results/junctions.html`. Galeria pornește cu cele 63 de perechi cu pixeli comuni. Selectează „Orice contact” pentru toate cele 144 de perechi omise la `b2b71ce`. Verdele arată localizarea propusă, movul arată muchiile folosite de detector și portocaliul arată măștile MuNG.

| Grup cu pixeli comuni | Inițial | Recuperate | Rămase |
|---|---:|---:|---:|
| Fără grindă adnotată | 29 | 10 | 19 |
| Cu cel puțin o grindă adnotată | 34 | 0 | 34 |
| Total | 63 | 10 | 53 |

În 56 dintre cele 63 de cazuri niciun centru de regiune D5 nu cade în masca adnotată a capului. Nouă dintre cele zece recuperări fac parte din acest subgrup. În plus, pe W-05 s-a recuperat perechea cap 122 și tijă 333 cu măști vecine.

### Dovezi structurale

Pe cele 63 de cazuri, trei recuperări au o bifurcație terminală, două au o revenire pe linia portativului, două au o primitivă care continuă prin toate brațele joncțiunii și două au trasee vecine cu aceeași succesiune de traversări și o muchie comună. Ultima, pe W-43, are cinci brațe și două continuări disjuncte. Legăturile noi păstrează `contact: 'graph'`. Adnotările sunt citite numai în evaluare și în galerie.

O bifurcație singură poate aparține unei alterații sau unei chei. Motorul verifică și celelalte ramuri, continuitatea primitivelor și ordinea traversărilor. Pentru căutarea în graf folosește drumurile minime în număr de muchii și respinge egalitățile concurente. Această căutare nu epuizează toate interpretările muzicale. Pe W-47, două trasee concurente pe primitiva 312 rămân în `pending`. Portativele se păstrează.

### Audit pe cele 15 pagini V1

| Indicator | b2b71ce | Joncțiuni |
|---|---:|---:|
| Capete principale localizate din 2.542 | 2.122 | 2.133 |
| Tije găsite din 2.337 | 2.092 | 2.103 |
| Grinzi acoperite din 703 | 456 | 456 |
| Relații cap–tijă / tijă–grindă recuperate | 2.087 / 1.259 | 2.098 / 1.259 |
| Localizări false capete / tije / grinzi | 411 / 369 / 48 | 411 / 369 / 48 |
| Relații greșite cap–tijă / tijă–grindă | 10 / 21 | 10 / 21 |
| Număr greșit de grinzi pe tijă | 358 | 358 |

Toate cele 11 puncte propuse sunt în măștile capetelor și legăturile cu tijele sunt confirmate. Pentru cele zece tije din grupul cu pixeli comuni, 791 din 859 de eșantioane ale segmentelor sunt în măștile exacte. Pentru tija suplimentară sunt 73 din 80. Geometria rămâne aproximativă. Sunt ipoteze vizuale pe V1, folosit și la dezvoltare. Câmpul `brain` a rămas identic, umplerea rămâne nerezolvată în motor și interpretarea muzicală nu a fost recalculată.

## Grupuri cu grinzi și cerneală comună

După `sh integral/junctions.sh`, rulează `sh integral/groups.sh`. Rezultatele sunt în `data/int-results/groups.json` și `data/int-results/groups.html`. Galeria permite ascunderea separată a ipotezelor noi și a măștilor MuNG. Dezactivează ambele straturi pentru a vedea manuscrisul original.

Pe cele 15 pagini V1, cele 34 de perechi lipsă cu un singur cap plin, mască suprapusă cu tija și cel puțin o grindă aparțin la 25 de componente. Detectorul citește imaginea integrală și graful anterior. Caută grinzi cu mulțimi de tije incluse una în alta sau disjuncte, ramuri libere la joncțiune sau pe drumul comun până la traversările portativului și continuări ale unei grinzi deja legate de tije. Verifică cerneala pe traseele propuse. Respinge propunerile care își dispută aceleași primitive. Aceste configurații sunt ipoteze vizuale și nu definesc toate modurile de scriere.

Evaluatorul folosește adnotările separat. Pornește de la fiecare pereche și urmărește toate legăturile dintre capete, tije și grinzi. Cere corespondența întregului grup, inclusiv numărul de grinzi pe fiecare tijă și legăturile în ambele sensuri. O pereche nouă într-un grup incomplet oprește verificarea. Testele includ ramuri incompatibile, întreruperi, legături suplimentare și număr eronat de grinzi.

| Manuscris | Perechi adăugate | Tije în grup | Grinzi în grup | Legături tijă–grindă în grup |
|---|---:|---:|---:|---:|
| W-05 N-11 | 1 | 3 | 1 | 3 |
| W-07 N-08 | 5 | 5 | 3 | 13 |
| W-43 N-10, tije 279 și 280 | 2 | 2 | 2 | 3 |
| W-43 N-10, tije 283 și 284 | 2 | 2 | 2 | 3 |

Pe W-05 două tije și grinda existau deja. Pe W-07 grinda principală leagă toate cele cinci tije, iar celelalte două leagă câte patru. Pe W-43 ramura liberă apare în aceeași joncțiune cu grinda principală într-un grup și într-o joncțiune separată în celălalt.

| Indicator pe V1 | Joncțiuni | Grupuri |
|---|---:|---:|
| Capete principale localizate din 2.542 | 2.133 | 2.143 |
| Tije găsite din 2.337 | 2.103 | 2.113 |
| Grinzi acoperite din 703 | 456 | 463 |
| Relații cap–tijă / tijă–grindă recuperate | 2.098 / 1.259 | 2.108 / 1.279 |
| Localizări false capete / tije / grinzi | 411 / 369 / 48 | 411 / 369 / 48 |
| Relații greșite cap–tijă / tijă–grindă | 10 / 21 | 10 / 21 |
| Număr greșit de grinzi pe tijă | 358 | 358 |

Toate cele 10 puncte de localizare sunt în măștile exacte. Pentru segmentele tijelor, 862 din 913 eșantioane sunt în măștile respective. Pentru grinzi sunt 1.170 din 1.190. Geometria rămâne aproximativă. Portativele și câmpul `brain` sunt păstrate. Umplerea rămâne nerezolvată în motor. Nu s-au recalculat înălțimile și duratele. V1 a fost folosit și la dezvoltare.

Rămân 24 de perechi în 21 de grupuri. În 18 grupuri cu 20 de perechi lipsă există deja cel puțin o tijă identificată. În 16 grupuri cu 19 perechi lipsă nu este identificată încă nicio grindă. Aceste categorii se suprapun. Următoarea ipoteză de verificat este urmărirea traseelor de la tijele deja recunoscute spre o grindă încă neidentificată.

## Completarea grupurilor pornind de la tije recunoscute

După etapa de joncțiuni, `sh integral/anchors.sh` reproduce etapa de grupuri, rulează testele și scrie `data/int-results/anchors.json` și `data/int-results/anchors.html`. Referința este rezultatul din `14e8e33`. Adnotările sunt folosite la evaluare și în galerie. Propunerile folosesc imaginea originală și graful anterior.

Cele 24 de perechi aparțin la 21 de grupuri. Din cele 20 de perechi cu o tijă deja identificată în grup au fost recuperate două. Din cele patru fără o asemenea tijă a fost recuperată una. Fiecare grup modificat a trecut verificarea tuturor capetelor, tijelor, grinzilor și relațiilor.

- W-05 N-11, tija 413. O primitivă de portativ leagă o masă cu o singură joncțiune de două grinzi distincte. Primitiva rămâne și în portativ. Recalcularea numărului de grinzi din incidențele grupului a corectat contorul tijei 412 de la două la una. Valoarea anterioară se păstrează în fișierul de modificări.
- W-47 N-12, tija 199. O grindă nouă leagă tija 198 de traseul care ajunge la o masă liberă. Pe graful traseului, toate drumurile de la grindă la extremitate trec printr-un contact cu linia de portativ comună.
- W-43 N-10, tija 355. Două muchii formează un ciclu cu o ramură liberă la un capăt. Ambele tije trec prin aceeași joncțiune extinsă pe portativ. Eșantioanele intermediare dintre vârfurile subpixel sunt acceptate numai pe cerneală. Grupul include și tija 356 cu capul 92, ale căror măști sunt separate. Această pereche suplimentară este raportată distinct. Auditul acceptă o asemenea pereche doar în aceeași componentă completă, cu toate țintele recuperate.

| Indicator V1 | Grupuri | Etapa nouă |
|---|---:|---:|
| Capete principale localizate din 2.542 | 2.143 | 2.147 |
| Tije găsite din 2.337 | 2.113 | 2.117 |
| Grinzi acoperite din 703 | 463 | 466 |
| Relații cap–tijă / tijă–grindă recuperate | 2.108 / 1.279 | 2.112 / 1.286 |
| Localizări false capete / tije / grinzi | 411 / 369 / 48 | 411 / 369 / 48 |
| Relații greșite cap–tijă / tijă–grindă | 10 / 21 | 10 / 21 |
| Număr greșit de grinzi pe tijă | 358 | 356 |

Cele patru puncte ale capetelor sunt în măștile exacte. Pentru tije sunt în măști 248 din 290 de eșantioane, iar pentru grinzi 299 din 300. Rezultatele sunt ipoteze vizuale pe V1, folosit și la dezvoltare. Câmpul `brain` și evaluarea L4 au rămas identice. Umplerea, duratele și înălțimile nu au fost deduse din noile legături.

Rămân 21 de perechi în 18 grupuri. Pentru 18 dintre aceste perechi niciun centru al maselor deja extrase nu se află în masca de referință a capului. În grupurile cu o tijă recunoscută, situația apare la 16 dintre cele 18 perechi rămase. Detectarea bazată doar pe asemenea centre nu le poate recupera fără o nouă descompunere a cernelii sau o localizare directă pe traseu.

## Localizarea pe trasee terminale

După etapa de joncțiuni, `sh integral/term.sh` reproduce grupurile, completările și localizarea pe trasee. Referința este `b655846`. Raportul `data/int-results/term.json` și galeria `data/int-results/term.html` acoperă cele 21 de perechi rămase în 18 grupuri. Stratul roz arată pozițiile anterioare, cel verde arată corecțiile, iar cel portocaliu măștile MuNG.

În trei cazuri detectorul anterior avea deja un obiect de tip tijă, dar segmentul atribuit nu corespundea adnotării. Toate trei au un cap fără centru de masă detectat în masca de referință. Motorul folosește incidențele din graf și imaginea cu portative. Adnotările intră doar în evaluare și în galerie.

- W-01 N-14, tija 256. Două primitive de grindă întâlnesc tija la o joncțiune comună prin muchii diferite. Segmentul până la ramificația următoare și ramura terminală furnizează separat tija și localizarea capului. Grupul are șase tije.
- W-07 N-08, tija 248. O ramură împărțită de tije pe o linie de portativ duce la cap. Poziția veche cădea pe un punct de prelungire. Cealaltă tijă are o ramură liberă de grindă. Evaluarea punctelor de prelungire a rămas identică.
- W-45 N-01, tija 182. O singură grindă din pereche se extinde la a treia tijă printr-o regiune comună de cerneală. Două localizări false, una pe o buclă și alta la contactul cu grinda, sunt înlocuite prin localizarea capului la extremitatea opusă. Jurnalul păstrează obiectele anterioare. Identificatorii capetelor rămân stabili pentru elementele neatinse și pot avea discontinuități. Cititorii trebuie să caute după câmpul `id`.

La separarea unui obiect de grindă compus, auditul cere exact aceleași primitive, aceleași identități MuNG reunite și aceleași tije pe ambele componente, cu singura adăugare declarată explicit pentru extindere. Fiecare grup trebuie să coincidă integral cu referința. Testele elimină contacte și pixeli din copii în memorie și verifică respingerea propunerilor. Testul sintetic verifică și inversarea traseului și ambiguitatea drumului.

| Indicator V1 | Înainte | Acum |
|---|---:|---:|
| Capete principale localizate din 2.542 | 2.147 | 2.150 |
| Tije găsite din 2.337 | 2.117 | 2.120 |
| Grinzi acoperite din 703 | 466 | 467 |
| Relații cap–tijă / tijă–grindă recuperate | 2.112 / 1.286 | 2.115 / 1.291 |
| Localizări false capete / tije / grinzi | 411 / 369 / 48 | 408 / 366 / 48 |
| Relații greșite cap–tijă / tijă–grindă | 10 / 21 | 10 / 21 |
| Număr greșit de grinzi pe tijă | 356 | 355 |

Cele trei localizări de cap cad în măștile exacte. Pentru tije sunt în măști 205 din 229 de eșantioane, iar pentru grinda suplimentară 24 din 24. Geometria tijelor rămâne aproximativă. Sunt ipoteze vizuale evaluate pe același V1 folosit pentru dezvoltare. Câmpul `brain` și rezultatul L4 au rămas identice. Etapa nu recalculează durate sau înălțimi.

Rămân 18 perechi în 15 grupuri, dintre care 15 perechi fără centru de masă în masca de referință. Din lotul inițial de 34 de perechi cu grinzi au fost recuperate cumulativ 16.

## Reconstrucția grupurilor prin traversări și contacte comune

Referința este `bb34215`. După etapa de joncțiuni, `sh integral/cross.sh` reproduce întregul lanț de la grupuri până la această etapă. Rezultatele se află în `data/int-results/cross.json` și `data/int-results/cross.html`. Filtrul galeriei separă cele opt grupuri complete de cele șapte rămase. Straturile arată pozițiile anterioare, corecțiile și măștile de referință.

Din 18 perechi lipsă au fost recuperate 10. Opt provin din cele 15 cazuri cu o tijă deja identificată în grup și două din cele trei cazuri fără nicio tijă recunoscută. Raportul numără separat reparațiile în care un singur element sau doar legătura lipsea.

| Manuscris | Tije țintă recuperate în MuNG | Mecanism verificat |
|---|---|---|
| W-01 N-14 | 261 | Contacte la ambele extremități ale grinzii și o ramură de întoarcere prin portativ |
| W-05 N-11 | 272 | Două primitive de portativ folosite și ca tije. Capul 60 păstrat a fost legat de tija 271 |
| W-07 N-08 | 233 | Două obiecte cu aceeași primitivă de grindă reunite. Trei grinzi suplimentare, inclusiv două ramuri libere |
| W-27 N-03 | 166 | Continuarea unui fragment până la bifurcație și corectarea capului de pe tija 168 |
| W-43 N-10 | 410, 411 | Lanț de patru tije, trei grinzi și corectarea legăturii dintre capul 110 și tija 413 |
| W-43 N-10 | 478, 479 | Două fragmente ale aceleiași grinzi și un capăt liber de grindă la o joncțiune comună |
| W-45 N-01 | 190 | Ciclu cu două grinzi, inclusiv relocarea capului de pe tija 191 |
| W-45 N-01 | 231 | Regiune de cerneală comună la extremitatea unei grinzi care leagă trei tije |

| Indicator V1 | Înainte | Acum |
|---|---:|---:|
| Capete principale localizate din 2.542 | 2.150 | 2.163 |
| Tije găsite din 2.337 | 2.120 | 2.131 |
| Grinzi acoperite din 703 | 467 | 482 |
| Relații cap–tijă / tijă–grindă recuperate | 2.115 / 1.291 | 2.130 / 1.324 |
| Localizări false capete / tije / grinzi | 408 / 366 / 48 | 401 / 361 / 48 |
| Relații greșite cap–tijă / tijă–grindă | 10 / 21 | 10 / 21 |
| Număr greșit de grinzi pe tijă | 355 | 342 |

Toate cele 13 puncte noi de cap sunt în măștile exacte. Pentru tijele recuperate, 683 din 776 de eșantioane sunt în măștile exacte. Pentru grinzi sunt 1.587 din 1.591. Geometria segmentelor rămâne aproximativă. Sunt ipoteze vizuale evaluate pe același V1 folosit pentru dezvoltare. Interpretarea ritmică și înălțimile nu au fost recalculate. Evaluatorul verifică păstrarea câmpului `brain` și a rezultatului L4. Etapa produce fișiere experimentale separate, fără integrare în fluxul de producție.

### Verificări și limite

Detectorul primește imaginea integrală și graful anterior. Nu citește adnotările. Auditul folosește măștile după inferență. Cere păstrarea asocierilor anterioare și potrivirea completă a grupului, inclusiv legăturile în ambele sensuri. Pentru o reunire de grinzi verifică identitatea primitivei, identitatea adnotării și reuniunea exactă a tijelor. Graful și toate primitivele originale sunt comparate cu intrarea. Pe W-07 o ramură scurtă a fost reprezentată suplimentar prin eșantioanele integrale ale muchiei originale, verificate pixel cu pixel.

Testele inversează ordinea și sensul muchiilor. Elimină pe rând suportul unei grinzi și pixelul propus pentru cap, pe copii în memorie. Prima variantă pentru W-07 a eșuat la eliminarea unei ramuri. Verificarea gradului joncțiunilor respinge acum graful inconsistent. Această probă nu simulează reextragerea întregului graf după modificarea manuscrisului.

Au rămas opt perechi în șapte grupuri. În șase grupuri există cel puțin o relație pentru care măștile adnotate nu au pixeli comuni. Lista exactă apare în `disjoint` și în galerie. Măștile pot fi vecine sau separate chiar când există o relație muzicală. Pe W-07, la tija 337, ambele grinzi candidate ating aceeași regiune de cerneală la capătul tijei. Contactul singur nu distinge incidențele. Nu a fost emisă o asociere nouă pentru acel grup.

## Cicluri prin portativ și grinzi între tije deja recunoscute

Referința este `48726b6`. După etapa de joncțiuni, `sh integral/incidence.sh` reproduce ambele etape și auditul anterior. Fișierele `data/int-results/staff-cycle.{json,html}` urmăresc cele opt perechi inițiale. Fișierele `data/int-results/incidence.{json,html}` prezintă separat grupurile completate pornind de la tije și capete deja recunoscute.

Pe W-43 N-10, o tijă și o grindă ajung în aceeași regiune de cerneală. Detectorul verifică legătura prin pixelii originali ai regiunii, continuarea spre cealaltă tijă, legătura prin aceeași linie de portativ și două ramuri distincte spre capete. A recuperat perechea cu tija 518 și capul 155 de pe tija 519. Grinda secundară are o singură incidență. Sunt în măștile exacte ambele localizări de cap, 67 din 69 de eșantioane de tijă și 152 din 152 de eșantioane de grindă.

Etapa următoare verifică dacă o primitivă comună atinge capetele libere ale unor tije distincte, cu o traversare comună a portativului separată de grindă. Pentru acorduri urmărește contactele cu toate tijele și ramurile terminale. Prima regulă bazată exclusiv pe întâlnirea la extremități a confundat un steag de pe W-21 cu o grindă, deoarece legătura trecea prin portativ. Varianta reținută cere contact independent de portativ pentru fiecare tijă în această configurație. Auditul folosește adnotările separat și cere coincidența întregii componente, păstrarea capetelor și identitatea tuturor relațiilor.

| Manuscris | Grupuri completate | Grinzi noi | Relații tijă–grindă noi |
|---|---:|---:|---:|
| W-38 N-18 | 2 | 3 | 5 |
| W-45 N-01 | 1 | 1 | 3 |
| W-46 N-20 | 1 | 1 | 4 |

Cele 629 de eșantioane ale acestor cinci grinzi se află în măștile de referință. Testele inversează muchiile, elimină contacte și pixeli din copii în memorie și introduc atribuiri concurente. La eliminarea unei muchii, o versiune inițială nu verifica dacă nodul terminal avea o muchie disponibilă. Testul acoperă acum și acest caz.

| Indicator V1 | Referință | După cicluri | După verificarea grinzilor |
|---|---:|---:|---:|
| Capete principale localizate din 2.542 | 2.163 | 2.165 | 2.165 |
| Tije găsite din 2.337 | 2.131 | 2.132 | 2.132 |
| Grinzi acoperite din 703 | 482 | 484 | 489 |
| Relații cap–tijă | 2.130 | 2.132 | 2.132 |
| Relații tijă–grindă | 1.324 | 1.327 | 1.339 |
| Localizări false capete / tije / grinzi | 401 / 361 / 48 | 400 / 361 / 48 | 400 / 361 / 48 |
| Relații greșite cap–tijă / tijă–grindă | 10 / 21 | 10 / 21 | 10 / 21 |
| Număr greșit de grinzi pe tijă | 342 | 341 | 331 |

Din cele 34 de perechi cu grinzi, 27 au fost recuperate. Cele șapte rămase se află în șase grupuri. Cazul 337 de pe W-07 rămâne ambiguu la contactul celor două grinzi. Pe celelalte cinci grupuri există cel puțin o legătură cu măști disjuncte. Acest diagnostic nu dovedește absența cernelii. Rezultatele sunt vizuale pe V1, folosit și pentru dezvoltare. Graful inițial, primitivele, portativele, câmpul `brain` și evaluarea L4 sunt verificate pentru fiecare etapă. Integrarea în reconstrucția ritmică și înălțimile muzicale rămâne deschisă.

### Proiecția ritmică condiționată pe grupurile modificate

După `sh integral/incidence.sh`, se rulează `sh integral/rhythm.sh`. Prima etapă citește grafurile D5 și integral-incidence ale celor 15 pagini V1. Selectează grupurile actuale în care s-a schimbat cel puțin o înregistrare de tijă sau grindă. Numai auditul citește adnotările. Rezultatele pe grup sunt în `data/int-results/integral-rhythm/`, comparația în `data/int-results/rhythm.json`.

Din 45 de grupuri modificate, 27 rămân blocate. Cauzele se suprapun. Zece grupuri au numere concurente de grinzi, opt au punți deschise și șapte au grinzi ambigue. Verificarea cere conexitate, muchii reciproce, apartenență unică a capetelor și acord între numărul grinzilor și incidențele distincte. Un cap partajat de două voci rămâne în afara acestei proiecții. Semnalele moștenite pot bloca și grupuri reparate.

În cele 18 grupuri admise, 0 erau complete în D5 și 18 sunt complete după etapele vizuale anterioare. Auditul verifică întreaga componentă MuNG de capete, tije și grinzi, inclusiv granița. Pe 49 de tije cu 57 de capete s-au găsit zero diferențe la legături, tipul așteptat de cap plin și valorile de bază deduse din grinzile adnotate. Acesta este un rezultat pe subsetul admis din V1, folosit și la dezvoltare. Etapa curentă nu adaugă localizări.

În unități de pătrime rezultă condiționat 29 de valori de 1/2, 14 de 1/4 și 6 de 1/8. Acordul contează o dată pe tijă. Calculul presupune un graf complet și capete pline. Pentru 34 de capete, câmpul `requiresFull` expune umplerea lipsă sau concurentă. Se păstrează avertismentele despre puncte, umplere, poziție și portativ. Durata finală rămâne `null` peste tot. Nu se rezolvă aici punctele, diviziunile excepționale, vocile, înălțimea ori măsura. Rezultatul este separat de `brain` și de aplicație.

Testele sintetice acoperă acordul cu grindă secundară, ordinea membrilor, contradicții și muchii rupte. Două rulări au produs fișiere identice octet cu octet pe toate cele 15 pagini și în audit.

### Separarea grinzilor și verificarea cavităților

După `sh integral/incidence.sh`, se rulează `sh integral/partition.sh`. Rezultatele se păstrează în `data/int-results/partition.json` și `data/int-results/rhythm-partition.json`. Adnotările sunt citite numai în audit.

Am parcurs toate componentele MuNG care pornesc de la un cap legat de o grindă. O componentă completă cere corespondențe individuale pentru toate capetele, tijele, grinzile, relațiile în ambele sensuri și numărătorile principale pe tije. Acest criteriu structural permite încă alternative ritmice, de aceea se raportează separat de proiecția muzicală.

| Indicator pe cele 15 pagini V1 | După incidență | După separare |
|---|---:|---:|
| Componente complete din 471 | 192 | 196 |
| Capete principale localizate | 2.165 | 2.165 |
| Capete false | 400 | 399 |
| Grinzi acoperite | 489 | 489 |
| Număr de grinzi greșit fără alternativă corectă | 331 | 330 |
| Număr ambiguu cu răspunsul corect printre opțiuni | 253 | 254 |
| Relații greșite cap–tijă / tijă–grindă | 10 / 21 | 10 / 21 |

Pe W-01 și W-45, trei obiecte compuse au devenit șase grinzi individuale. Fiecare dintre cele 14 legături cu tije a fost verificată. Evaluatorul de acoperire accepta anterior două identități pentru același obiect. Pe W-48 două numărători principale au devenit corecte, păstrând citirea concurentă. Una avea deja valoarea corectă printre alternative.

Pe W-45, două muchii distincte între aceleași joncțiuni închid între ele o cavitate albă. Niciuna nu o închide singură. Tija are un cap plin separat. Ipoteza suplimentară de cap gol a fost retrasă și păstrată cu legătura și contradicția în fișierul de modificări. Auditul confirmă că aceasta era o localizare falsă pe o grindă. Testele sintetice verifică inversarea muchiilor, deteriorarea cernelii, portativele și legăturile lipsă.

Nu s-a pierdut nicio componentă completă. Datele primitive, portativele, câmpul brain și rezultatele L4 evaluate sunt neschimbate. Proiecția ritmică admite 19 dintre 47 de grupuri modificate față de D5, cu 51 de tije, 59 de capete și zero diferențe în verificările condiționate. Cele 18 grupuri admise anterior sunt păstrate. Noul grup provine din cele două grupuri suplimentare examinate. Cele 27 de grupuri blocate anterior rămân blocate, chiar dacă pentru două dintre ele s-a corectat structura. În total sunt acum 28 blocate. Duratele finale rămân nerezolvate.

### Închiderea punților și sincronizarea grupurilor

Din rezultatele etapei loops, `sh integral/bridge.sh` reconstruiește etapele dependente începând cu detached. Compararea cu versiunea `52eeb8e` folosește grafurile finale după separarea grinzilor. Indicatorii istorici de mai sus descriu starea de la fiecare commit. Reconstruirea de la detached include acum corecția și în etapele intermediare.

Pe W-04, o tijă nouă fusese înregistrată în grindă și în tabelul de legături, dar lipsea din grup. Actualizarea se face acum în același pas. O a patra tijă, detectată anterior, are capătul liber exact în nodul terminal al unei singure grinzi. Muchia de contact nu aparține unui portativ și nici altei tije. Verificarea urmărește conectivitatea cernelii pe traseul grinzii. Auditul confirmă legătura nouă și toate cele patru note ale grupului.

Pe W-27, toate tijele din avertismentul inițial și vecina lui apar acum în același grup. Fiecare împarte cu grinda muchii distincte, fără o tijă exterioară în joncțiunile grinzii. Proiecția păstrează semnalul inițial și lista de muchii în `bridges`. Am respins ipoteza că o tijă vecină poate fi exclusă doar fiindcă apare în alt grup. Pe W-45, două segmente ale aceleiași urme formează un grup fictiv. Pe W-46, două voci împart capete de note. Aceste cazuri nu au fost deblocate.

| Indicator V1 | Anterior | Acum |
|---|---:|---:|
| Componente vizuale complete din 471 | 196 | 197 |
| Relații tijă–grindă corecte | 1.339 | 1.340 |
| Număr greșit de grinzi fără alternativă corectă | 330 | 329 |
| Grupuri admise la proiecția condiționată din 47 | 19 | 21 |
| Grupuri blocate | 28 | 26 |
| Tije / capete în proiecție | 51 / 59 | 59 / 67 |

Toate cele 21 de componente admise sunt complete în auditul MuNG. Cele 37 de capete cu umplere nedeterminată sau concurentă rămân condiții explicite. Nicio durată finală nu este afirmată. Nu s-au pierdut componente complete ori relații corecte. Localizările false rămân 399 / 361 / 48, iar relațiile greșite 10 / 21. Primitivele, portativele și rezultatele L4 evaluate sunt neschimbate.

Diagnosticul suplimentar a găsit trei grinzi false pe W-38 și W-45. În fiecare caz cele două tije declarate au aceeași linie suport și același punct liber. Pe W-38 există două capete reale de acord. În cele două cazuri W-45 există câte un cap fals și o grindă reală distinctă de asociat. Simpla ștergere a legăturilor ar lăsa aceste relații nerezolvate.

### Reunirea segmentelor care împart același capăt liber

După etapa de separare a grinzilor, `sh integral/carrier.sh` folosește grafurile din `integral-partition`. Rapoartele sunt `data/int-results/carrier.json` și `data/int-results/rhythm-carrier.json`. Fișierele `integral-carrier/*.changes.json` păstrează segmentele, capetele, legăturile cap–tijă, semnalele și grupurile inițiale implicate. Etapa de recunoaștere citește graful și imaginea V1. Adnotările intră doar în verificare.

O ramură terminală a aceleiași urme fusese interpretată ca grindă între două tije cu capătul liber în același nod. Reunirea cere drumuri până la două regiuni de cerneală, lipsa unui alt proprietar al urmei și confirmarea în imagine a eșantioanelor. Pe W-38 ambele capete rămân pe o singură tijă, care continuă prin regiunea interioară până la o extremitate liberă. Pe W-45, două regiuni considerate capete sunt contacte ale grinzilor cu tijele. O grindă existentă se extinde la trei tije. O altă grindă unește cinci tije, dintre care trei au în comun o grindă secundară. La capătul opus al acestui grup, un cap gol provenea chiar din bucla tijei unui cap plin. Auditul confirmă separat fiecare retragere.

| Indicator pe cele 15 pagini | Înainte | Acum |
|---|---:|---:|
| Componente complete cu grinzi din 471 | 197 | 199 |
| Grinzi acoperite din 703 | 489 | 490 |
| Relații tijă–grindă corecte | 1.340 | 1.346 |
| Capete false / grinzi false | 399 / 48 | 396 / 45 |
| Tije duplicate | 30 | 27 |
| Numărători exacte / ambigue / greșite | 1.589 / 254 / 329 | 1.594 / 252 / 323 |
| Grupuri admise pentru calcul ritmic condiționat | 21 / 47 | 23 / 48 |

Numărătorile se raportează pe detecții, deci eliminarea duplicatelor modifică numitorul. Cele 2.165 de capete principale și 2.132 de tije localizate rămân acoperite. Nu s-au pierdut componente complete ori legături corecte. Rămân 361 de tije false și 10 / 21 de relații greșite cap–tijă / tijă–grindă. Cele 23 de grupuri admise cuprind 67 de tije și 75 de capete, dintre care 38 au umplerea încă incertă. Cele două grupuri suplimentare de pe W-45 trec integral auditul. Acordul de pe W-38 nu intră în numărătoarea grupurilor cu grinzi.

Testele inversează muchiile și simulează în memorie trasee întrerupte, lipsa cernelii, contacte concurente și proprietari multipli. Proiecția rămâne condiționată. Câmpul brain și rezultatele L4 vechi sunt verificate pentru egalitate. Acest experiment nu rulează o reconstrucție muzicală finală în aplicație. V1 este și corpusul de dezvoltare.

### Traseul comun al capetelor unui acord

După `sh integral/carrier.sh`, se rulează `sh integral/chord-path.sh`. Rezultatele se află în `data/int-results/chord-path.json` și `data/int-results/rhythm-chord-path.json`. În `data/int-results/integral-chord-path/` fiecare pagină păstrează un fișier de modificări cu muchiile folosite, regiunile, capetele și înregistrările anterioare.

Două segmente de pe aceeași urmă pot aparține unui acord când succesiunea contactelor prin regiunile capetelor până la capătul liber este unică. Se păstrează toate muchiile care leagă aceleași regiuni și coordonatele segmentului original. Prima variantă a ales o singură ramură pe W-40 și a pierdut o tijă la evaluare. Varianta curentă păstrează ambele contacte și lasă punctul unic nedeterminat. Un caz pe W-07 rămâne blocat de o grindă concurentă. Acolo unul dintre capetele propuse corespunde unui steag în referință.

Pe W-40, în două acorduri, câte o regiune interpretată ca un singur cap are două cavități cu contururi conexe și independente. Fiecare contur formează un ciclu după contracția regiunii comune. Auditul confirmă că fiecare pereche se află în două capete goale distincte. Localizările și legăturile noi sunt verificate. Motorul păstrează umplerea ambiguă și nu deduce duratele. Pentru un acord care implică două portative, apartenența capetelor se păstrează și ambiguitatea tijei rămâne explicită.

| Indicator pe V1 | După reunirea segmentelor | După verificarea traseelor |
|---|---:|---:|
| Capete principale localizate din 2.542 | 2.165 | 2.167 |
| Tije distincte localizate | 2.132 | 2.132 |
| Tije duplicate | 27 | 20 |
| Relații cap–tijă corecte | 2.132 | 2.135 |
| Capete / tije / grinzi false | 396 / 361 / 45 | 396 / 360 / 43 |
| Detecții cu număr exact / ambiguu / greșit de grinzi | 1.594 / 252 / 323 | 1.591 / 252 / 319 |
| Tije MuNG distincte cu cel puțin o numărătoare exactă | 1.584 | 1.585 |
| Tije MuNG distincte cu răspunsul corect printre opțiuni | 1.835 | 1.836 |

Opt reuniri au eliminat șapte duplicate și o localizare falsă de tijă. Contorul brut de detecții include duplicatele. Auditul compară și mulțimile de identificatori MuNG pentru a detecta pierderea unei soluții corecte chiar dacă alta se îmbunătățește. Nu s-au pierdut identificatori corecți sau componente complete. Relațiile greșite cap–tijă / tijă–grindă rămân 10 / 21. Pe W-40, două linii suplimentare deja ratate au trecut de la cerneală atribuită greșit grinzilor la cerneală fără proprietar. Numărul și localizarea liniilor suplimentare detectate nu s-au modificat.

Cele 199 de componente complete din 471 rămân complete. Cele 23 de grupuri admise la proiecția ritmică sunt identice. Din 49 de grupuri modificate față de D5, 26 rămân blocate, inclusiv grupul cu patru tije de pe W-43 unde lipsesc alte capete. Testele simulează lipsa cernelii, contururi rupte, muchii inversate și atribuiri concurente. Primitivele, portativele și rezultatele L4 anterioare sunt păstrate. Evaluarea nu demonstrează reconstrucția muzicală finală.

## Ramuri de acord cu cerneală comună

După `sh integral/chord-path.sh`, rulează `sh integral/branches.sh`. Rezultatele se află în `data/int-results/{branches,shaft,rhythm-branches,rhythm-shaft}.json`. Primele două etape citesc numai imaginea inițială și graful anterior. Evaluatorul consultă separat adnotările celor 15 pagini V1.

| Indicator | chord-path | branches | shaft |
|---|---:|---:|---:|
| Capete principale localizate din 2.542 | 2.167 | 2.171 | 2.176 |
| Tije distincte localizate din 2.337 | 2.132 | 2.133 | 2.133 |
| Grinzi acoperite din 703 | 490 | 490 | 490 |
| Legături cap–tijă corecte | 2.135 | 2.139 | 2.144 |
| Legături tijă–grindă corecte | 1.346 | 1.346 | 1.346 |
| Componente complete din 471 | 199 | 200 | 201 |
| Localizări false de capete / tije / grinzi | 396 / 360 / 43 | 396 / 360 / 43 | 396 / 360 / 43 |
| Legături greșite cap–tijă / tijă–grindă | 10 / 21 | 10 / 21 | 10 / 21 |
| Grupuri admise condiționat / modificate față de D5 | 23 / 49 | 24 / 49 | 24 / 50 |

Ambele câștiguri sunt pe W-43. În primul grup, o tijă se oprea la o bifurcație. Continuarea unică trece printr-o altă linie de portativ. Un acord cu două capete deja observate confirmă linia comună de contact. Cele patru ramuri noi au 115 din 115 eșantioane în măștile capetelor.

În al doilea grup, tija fragmentară avea deja un traseu până la al doilea contact. Cele două ramuri apar în ordine pe același drum unic de la grindă. Fiecare dintre celelalte tije are câte o ramură disponibilă. O ramură împărțită cu portativul are două căi distincte între aceleași noduri și o ieșire proprie. Cele cinci puncte de localizare sunt în măștile corecte. Doar 146 din 157 de eșantioane ale traseelor sunt în aceste măști. Trei trasee ies parțial din contur. Rezultatul validează localizarea și legătura, fără a revendica segmentarea exactă.

Testele inversează muchiile, elimină pe rând muchii din drumurile verificate, întrerup cerneala și simulează atribuirea unei ramuri altui simbol. Auditul verifică păstrarea corespondențelor anterioare, a componentelor complete, a proiecțiilor admise, a primitivelor, a portativelor și a rezultatului L4 anterior. Numărul de detecții cu număr greșit de grinzi rămâne 319.

Cele nouă capete au umplerea nedecisă. Retrag cinci durate provizorii din cele două grupuri și le păstrez în `previous.durations` în fișierele de schimbări. Al doilea grup rămâne blocat ritmic din cauza unei punți deschise și a unui cap citit anterior ca gol pe o tijă cu grindă. Există și o ambiguitate între două portative. În total, cele 24 de grupuri admise condiționat conțin 71 de evenimente și 83 de capete, dintre care 42 necesită confirmarea umplerii. Auditul găsește zero erori în proiecțiile admise. Duratele finale rămân neafirmate. Etapele sunt experimentale și nu modifică aplicația.

### Ce lipsește din cele 270 de componente incomplete

În `shaft.json`, câmpul `remaining` separă întâi obiectele lipsă. Din 197 de grupuri cu localizări lipsă, în 84 lipsesc doar grinzi, în 28 doar capete, în 4 doar tije, în 41 capete și grinzi, în 8 capete și tije, în 5 tije și grinzi, iar în 27 lipsesc toate trei tipurile. Aceste grupuri pot avea și relații greșite.

În celelalte 73 de grupuri, toate obiectele sunt localizate. În 30 lipsesc legături tijă–grindă, într-unul lipsesc legături cap–tijă și într-unul lipsesc ambele tipuri. În 41 există toate legăturile așteptate, dar verificarea întregii structuri eșuează. Aici trebuie examinate duplicatele, gruparea, legăturile suplimentare și numărul de grinzi.

Controale independente pe motorul C++ existent, fără modificarea referințelor. `node test/pentest.js` păstrează matricea și 86/86 la `m.onest`. `node test/corpus-l4.js --mutate` raportează 103 afirmații corecte din 103, toate mutațiile detectate și șapte cazuri cu bară greșită. Iese cu codul 2 pentru diferența de amprentă față de referință, de la `56e35321b202abe2` la `ac578c58d15e6016`. Aceste teste nu execută etapele JS experimentale.

## Grinzi distincte și tije izolate

După `sh integral/branches.sh`, rulează `sh integral/circuit.sh`. Rezultatele pe toate cele 15 pagini sunt în `data/int-results/{circuit,rejoin,rhythm-circuit,rhythm-rejoin}.json`. Adnotările sunt citite numai în audit.

| Indicator | shaft | circuit | rejoin |
|---|---:|---:|---:|
| Componente complete din 471 | 201 | 204 | 206 |
| Legături tijă–grindă recuperate în total | 1.346 | 1.346 | 1.350 |
| Legături greșite cap–tijă / tijă–grindă | 10 / 21 | 10 / 21 | 10 / 21 |
| Număr de grinzi greșit / ambiguu cu răspunsul corect disponibil | 319 / 252 | 319 / 252 | 317 / 254 |
| Grupuri admise condiționat / modificate față de D5 | 24 / 50 | 25 / 53 | 25 / 55 |

În trei grupuri de pe W-01, W-37 și W-47, fiecare tijă avea o grindă în plus în numărătoare față de lista obiectelor. Două primitive ating toate tijele și au drumuri proprii între noduri comune după excluderea muchiilor împărțite. Separarea celor trei perechi validează individual 24 de legături deja acoperite colectiv. Evaluatorul le număra și anterior. Din 1.185 de eșantioane brute ale celor șase primitive, 1.126 sunt în măștile corespunzătoare. Pe W-37 și W-47 rămân 46 și respectiv 13 eșantioane în afara măștilor.

Pe W-01 și W-04, câte o tijă izolată închide o buclă cu grinda printr-o cale proprie. Când tot contactul este și pe portativ, eliminarea nodului de contact trebuie să lase două ramuri independente ale grinzii care ajung la tije distincte. Fără acest control și fără filtrul anterior de numărătoare, au apărut patru propuneri suplimentare, toate greșite. Controlul structural le respinge pe toate patru fără să consulte numărătoarea alternativă. Pe W-01, a doua grindă avea ambele capete pe o singură primitivă de portativ cu muchii comune tuturor celor patru tije. Toate cele 215 eșantioane ale acestei primitive se află în masca grinzii. Linia rămâne în portativ.

Rămân 265 de grupuri incomplete, dintre care 68 au toate obiectele localizate. Localizările corecte de capete / tije / grinzi rămân 2.176 / 2.133 / 490, iar cele false 396 / 360 / 43. Auditul verifică toate grupurile complete anterior, păstrarea proiecțiilor admise și egalitatea rezultatului L4 anterior. Testele inversează muchiile, întrerup cerneala, elimină contacte și simulează atribuiri concurente. Cele 25 de proiecții admise condiționat au 75 de evenimente și 87 de capete, fără erori măsurate. Pentru 42 de capete rămâne de confirmat umplerea. Cele două grupuri reunite rămân blocate ritmic. Trei durate provizorii retrase sunt păstrate în `previous.heads`. Legăturile recuperate sunt ipoteze în stratul relațiilor. Nu s-au dedus ordinea vocilor ori duratele finale și nu s-a modificat aplicația.

## Bucle comune cu portativul și pete despărțite în două capete

După `sh integral/circuit.sh`, rulează `sh integral/mass.sh`. Rezultatele pe V1 se găsesc în `data/int-results/{staff-loop,mass,rhythm-staff-loop,rhythm-mass}.json`. Ambele etape sunt experimentale. Folosesc graful existent și imaginea integrală. Auditul citește separat adnotările.

| Indicator V1 | rejoin | staff-loop | mass |
|---|---:|---:|---:|
| Componente complete din 471 | 206 | 208 | 213 |
| Capete principale localizate din 2.542 | 2.176 | 2.176 | 2.176 |
| Localizări false de capete | 396 | 394 | 387 |
| Legături cap–tijă corecte / greșite | 2.144 / 10 | 2.144 / 10 | 2.144 / 10 |
| Legături tijă–grindă corecte / greșite | 1.350 / 21 | 1.350 / 21 | 1.350 / 21 |
| Grupuri admise condiționat / modificate față de D5 | 25 / 55 | 27 / 57 | 27 / 61 |

Pe W-27 și W-45, câte o buclă de la intersecția cu portativul genera un cap gol suplimentar. Am identificat muchia sursă refăcând calculul centrului din detectorul anterior. Această coordonată servește doar la refacerea corespondenței. Muchia revine în același nod, aparține tijei și liniei de portativ, iar nodul ei este interior drumului unic dintre capul plin și capătul liber. Am păstrat buclele în graful cernelii și vechile citiri în jurnal.

În alte șapte cazuri, cele două propuneri de cap plin provin din aceeași pată. Toate ieșirile în afara tijei ating o singură linie a portativului. Folosim centrul petei ca observație comună numai dacă acesta se află pe cerneală. Toate cele șapte centre sunt în măștile capetelor adnotate anterior. Cinci dintre observații completează grupuri cu grinzi. Ipoteza de acord rămâne disponibilă în `cap-sau-acord.chord`. Ambele interpretări au durata neprecizată. Grupurile respective rămân blocate ritmic.

Pe W-21, o a opta propunere localiza corect capul, însă primitiva atribuită tijei atingea o altă pată, adnotată ca punct de prelungire. Tija nu corespundea adnotării. Etapa lasă neschimbate cazurile cu o astfel de incidență concurentă. Acest exemplu arată de ce corespondența centrului cu o mască este insuficientă.

Auditul verifică păstrarea identităților MuNG, inclusiv după înlocuirea a două propuneri printr-o observație, a grupurilor deja complete, a portativelor, a primitivelor și a ieșirii L4 anterioare. Testele inversează muchiile și simulează lipsa cernelii, drumuri întrerupte, ramuri independente și contacte cu o altă pată. Cele 27 de proiecții admise condiționat conțin 79 de evenimente și 91 de capete, dintre care 42 încă necesită confirmarea umplerii. Auditul proiecțiilor nu găsește erori. Rămân 258 de grupuri incomplete, dintre care 61 au toate obiectele localizate. Aplicația și exportul muzical nu au fost modificate.

## Grinzi secundare cu un capăt liber sau cu două tije

După `sh integral/mass.sh`, rulează `sh integral/hook.sh`. Rapoartele sunt în `data/int-results/{hook,pair,rhythm-hook,rhythm-pair}.json`. Detectorul citește imaginea integrală și graful anterior. Numai auditul citește adnotările celor 15 pagini V1.

| Indicator | mass | hook | pair |
|---|---:|---:|---:|
| Grinzi acoperite din 703 | 490 | 504 | 510 |
| Legături tijă–grindă recuperate în total | 1.350 | 1.364 | 1.376 |
| Componente complete din 471 | 213 | 224 | 230 |
| Detecții cu număr exact / ambiguu / greșit de grinzi | 1.591 / 254 / 317 | 1.605 / 254 / 303 | 1.605 / 254 / 303 |
| Grinzi false / legături tijă–grindă greșite / neverificabile | 43 / 21 / 115 | 43 / 21 / 115 | 43 / 21 / 115 |
| Grupuri admise condiționat / modificate față de D5 | 27 / 61 | 37 / 75 | 37 / 80 |

În cele 84 de componente unde lipseau doar grinzi, auditul inițial a enumerat 95 de grinzi neacoperite. Dintre cele 20 de grinzi recuperate, 19 provin din aceste componente. Pe W-43, o altă componentă a recuperat grinda, dar încă îi lipsesc capete. Acum 65 de componente au doar grinzi nelocalizate. Din cele 241 de componente incomplete, 63 au toate obiectele localizate.

Pentru fragmentele cu vârf liber, urmărim drumul unic de la cap către extremitatea tijei. Contactul cu portativul precedă bifurcația. Aceasta precedă sau coincide cu primul contact cu grinda principală. Unsprezece fragmente au o ramură pe tija ancorată într-o masă de cerneală. Două au o continuare comună cu portativul la nodul grinzii. Într-un caz, două primitive urmăresc același fragment, iar una continuă pe grinda principală. Porțiunea comună este reprezentată o singură dată. Auditul găsește 481 din 488 de eșantioane brute în măștile fragmentelor.

Trei dintre aceste grupuri rămân incomplete. Pe W-01 apare o tijă suplimentară cu un cap fals. Pe W-43 lipsesc două capete de acord. Pe W-48 un fragment este asociat atât măștii lui, cât și măștii grinzii principale. Auditul numără doar legătura nouă distinctă și respinge proiecția ritmică a grupului. O altă componentă completă structural păstrează o ambiguitate de numărătoare.

Pentru perechi, două tije dintr-un grup mai mare indică fiecare o grindă în plus față de lista obiectelor. Cerem un traseu unic, independent de grinda principală, cu muchii comune exact celor două tije. Cinci dintre cele șase trasee sunt atribuite și portativului. Toate cele șase grupuri devin complete structural. Variantele concurente de numărătoare rămân disponibile. Toate șase rămân blocate ritmic. Din 307 eșantioane, 274 sunt în măștile noilor grinzi. Pe W-47 doar 32 din 65 de eșantioane ale unei primitive se află în masca grinzii 407. Acoperirea validată de evaluator nu dovedește o segmentare exactă.

Testele inversează muchiile, întrerup drumurile și cerneala, elimină contacte și introduc trasee sau proprietari concurenți. Auditul păstrează corespondențele anterioare, toate componentele complete și proiecțiile admise, portativele, graful primitiv și ieșirea L4 anterioară. Capetele și tijele localizate rămân 2.176 și 2.133, cu 387 și respectiv 360 de localizări false. Cele 37 de proiecții admise condiționat au 100 de evenimente și 112 capete, dintre care 43 necesită confirmarea umplerii. Auditul lor raportează zero erori. Duratele anterioare ale capetelor afectate sunt păstrate în jurnal și nu sunt afirmate ca rezultat final. Aplicația nu a fost modificată.

## Separarea traseelor comune grinzilor și tijelor

După `sh integral/hook.sh`, rulează `sh integral/span.sh`. Rezultatele pe V1 sunt în `data/int-results/span.json` și `data/int-results/rhythm-span.json`. Adnotările sunt citite numai în audit.

| Indicator | pair | span |
|---|---:|---:|
| Grinzi acoperite din 703 | 510 | 517 |
| Grinzi false | 43 | 37 |
| Legături tijă–grindă recuperate în total | 1.376 | 1.392 |
| Legături tijă–grindă greșite / neverificabile | 21 / 115 | 21 / 100 |
| Componente complete din 471 | 230 | 234 |
| Detecții cu număr exact / ambiguu / greșit de grinzi | 1.605 / 254 / 303 | 1.605 / 255 / 302 |
| Grupuri admise condiționat / modificate față de D5 | 37 / 80 | 43 / 94 |

În 31 de grinzi cu mai multe primitive era inclusă cel puțin o primitivă de tijă. Prima încercare de a păstra un singur traseu între tije a recuperat două grinzi, dar a pierdut acoperirea altor patru. Am respins-o. Pe W-05, una dintre primitivele suplimentare avea contact cu o tijă exterioară grupului. Noua verificare protejează astfel de contacte și cere ca primitiva comună să includă ambele extremități ale tijei. Un cuplaj în graful bipartit al tijelor și nodurilor cere contacte distincte. Dacă traseul candidat trece și prin capul unei note, verificăm separat drumul dintre extremitățile libere fără muchiile tijelor.

Treisprezece grinzi au un singur traseu eligibil. Pe W-47, altă grindă include două drumuri independente pe aceeași pereche de tije și o extensie discontinuă care atinge și tije din afara grupului. Separarea celor două grinzi lasă a treia tijă cu două interpretări. Vechea legătură este documentată în jurnal și durata rămâne nedecisă. Pe W-46, cerneala unei legături de expresie atribuită anterior grinzii se regăsește parțial între traseele neexplicate. Motorul nu a identificat încă acel simbol.

Șase dintre grinzile nou acoperite au toate eșantioanele în măștile corespunzătoare. Pe W-47, grinda 410 are doar 207 din 513 eșantioane în mască. Grupul trece verificarea relațiilor, însă segmentarea nu este demonstrată. Pe W-46 rămâne o numărătoare concurentă, iar pe W-48 un cap citit ca gol este legat de o grindă. Rămân 237 de grupuri incomplete, dintre care 60 au doar grinzi nelocalizate și 64 au toate obiectele localizate.

Testele verifică inversarea muchiilor, eliminarea cernelii, contactele concurente și reconectarea extensiei. Auditul compară acoperirea tuturor grinzilor și legăturilor anterioare, componentele complete, capetele, tijele, portativele, graful primitiv și ieșirea L4 anterioară. Cele 43 de proiecții admise condiționat au 114 evenimente și 126 de capete, dintre care 44 necesită confirmarea umplerii. Trei grupuri admise erau deja complete structural în D5. Nu au apărut erori în proiecțiile admise. Etapa este experimentală și nu schimbă aplicația.

### Ramuri terminale pe tije fără cap

După `sh integral/span.sh`, rulează `sh integral/terminal.sh`. Rezultatele pe cele 15 pagini V1 sunt în `data/int-results/terminal.json` și `data/int-results/rhythm-terminal.json`.

O singură tijă din grup nu are cap. Căutăm o ramură cu o cale unică prin tijă între noduri distincte, cu cerneală verificată pe raster. Ramura poate aparține unui evantai de terminații, poate continua dincolo de nodul estimat sau poate reveni printr-o linie de portativ. În cazul extensiei, o tijă vecină cu cap poate avea în comun o porțiune de portativ numai dacă traseul de la joncțiune la terminația liberă a ramurii îi aparține exclusiv ramurii. Geometria originală a tijei rămâne disponibilă. Nodul de contact propus este în jurnal. Eșantionul central al primitivei reprezintă localizarea, fără a decide umplerea, înălțimea muzicală sau durata.

| Indicator V1 | span | terminal |
|---|---:|---:|
| Capete principale din 2.542 | 2.176 | 2.179 |
| Legături cap–tijă corecte | 2.144 | 2.147 |
| Localizări false cap / tijă / grindă | 387 / 360 / 37 | 387 / 360 / 37 |
| Legături greșite cap–tijă / tijă–grindă | 10 / 21 | 10 / 21 |
| Grupuri complete structural din 471 | 234 | 235 |
| Proiecții condiționate admise / grupuri modificate față de D5 | 43 / 94 | 44 / 96 |

Pe W-05, toate cele 18 eșantioane sunt în mască și grupul este complet structural. Pe W-45, capul 39 are 26/31 eșantioane în mască, iar capul 118 are 23/23. Ambele puncte reprezentative sunt în măști. Lipsesc relațiile cu grinzile 335 și 364. Grinda propusă pentru al doilea grup include zece tije, deși componenta adnotată are cinci. Ambele grupuri rămân incomplete.

Testul cu extremități suprapuse a descoperit o extensie acceptată eronat. După corecție, testele resping extremitățile coincidente, pierderea cernelii și o primitivă deja atribuită unui cap. Inversarea muchiilor păstrează rezultatul. Auditul verifică toate corespondențele anterioare, setul exact al legăturilor cap–tijă, portativele, graful primitiv și ieșirea L4. Cele 44 de proiecții admise condiționat au 117 evenimente și 129 de capete, dintre care 45 depind de confirmarea umplerii. Auditul lor are zero erori. Rezultatele măsoară etapa experimentală pe V1, fără integrare în aplicație.

### Separarea grinzilor suprapuse în graful de incidență

După `sh integral/terminal.sh`, rulează `sh integral/levels.sh`. Rapoartele sunt `data/int-results/levels.json` și `data/int-results/rhythm-levels.json`.

În 37 de obiecte cu mai multe primitive, cel puțin o tijă avea un număr de grinzi mai mare decât numărul de legături. Pentru fiecare obiect eligibil căutăm două mulțimi minimale de primitive conectate, cu suport continuu în imagine. Prima trebuie să atingă toate tijele, a doua exact tijele cu o legătură lipsă în ipoteza curentă. Contactele fiecărui traseu trebuie să poată fi atribuite unor noduri distincte. Traseele pot împărți muchii ale tijelor comune. Păstrăm doar împărțirile unice, fără numărători concurente. Enumerarea submulțimilor are cost exponențial în numărul de primitive ale unui obiect. Numărătoarea de intrare și grupul inițial rămân ipoteze.

Am respins o variantă care introducea o legătură falsă pe W-01, unde exista o interpretare cu o singură grindă. Pe W-07, o primitivă conținea un traseu întreg și o porțiune din celălalt. Am exclus astfel de propuneri cu suprapunere. Testele inversează ordinea primitivelor și orientarea muchiilor, apoi introduc o numărătoare concurentă, întrerup rasterul în memorie și atribuie fiecare primitivă unei alte grinzi.

| Indicator pe 15 pagini | terminal | levels |
|---|---:|---:|
| Grupuri complete structural din 471 | 235 | 237 |
| Legături tijă–grindă recuperate | 1.392 | 1.394 |
| Legături tijă–grindă greșite / neverificabile | 21 / 100 | 21 / 100 |
| Grinzi acoperite / localizări false | 517 / 37 | 517 / 37 |
| Proiecții condiționate admise / grupuri modificate față de D5 | 44 / 96 | 46 / 98 |

Auditul verifică pentru fiecare dintre cele șase grinzi rezultate identitatea unică și lista completă a tijelor. Pe W-45, ambele legături recuperate aparțin grinzii 335. Pe W-47, evaluatorul creditase deja conexiunile obiectului comun la ambele măști. Separarea închide grupul structural. Pe W-33, o grindă folosește două primitive, cu 141 din 142 de eșantioane în mască. Tija 173 rămâne fără cap. Pe W-45, un alt grup de zece tije rămâne unit printr-o primitivă comună cu portativul. Separarea sa necesită refacerea componenței grupului.

Nu s-au schimbat localizările capetelor și tijelor, graful primitiv, portativele sau rezultatul L4. Cele 46 de grupuri admise condiționat au 123 de evenimente și 135 de capete, dintre care 46 necesită confirmarea umplerii. Auditul proiecțiilor admise are zero erori. Duratele rămân nedecise în motorul experimental.

### Separarea grupurilor la contacte prin mase de cerneală

După `sh integral/levels.sh`, rulează `sh integral/mass-cut.sh`. Rezultatele sunt în `data/int-results/mass-cut.json` și `data/int-results/rhythm-mass-cut.json`. Detectorul citește graful și imaginea V1. Doar auditul consultă adnotările.

Într-un grup cu o grindă comună tuturor tijelor și discrepanțe între legături și numărători, căutăm o acoperire exactă unică a tijelor prin trasee principale independente. Fiecare traseu trebuie să atingă capetele libere ale tijelor, inclusiv printr-o masă de cerneală sau printr-o muchie comună cu tija la nodul vecin. Traseele principale trebuie să aibă mase de contact disjuncte. Verificarea conexiunii în raster include numai pixelii muchiilor, ai nodurilor și ai maselor incidente. Portativul rămâne în graf. O primitivă comună cu un rând al său poate susține o grindă secundară dacă are exact contactele cerute. Etapa tratează grupuri cu una sau două grinzi pe tijă și păstrează alternativele inițiale.

| Indicator V1 | levels | mass-cut |
|---|---:|---:|
| Componente complete structural din 471 | 237 | 239 |
| Grinzi acoperite din 703 | 517 | 518 |
| Localizări false de grinzi | 37 | 36 |
| Legături tijă–grindă recuperate | 1.394 | 1.405 |
| Legături greșite / neverificabile | 21 / 100 | 16 / 97 |
| Proiecții condiționate admise / grupuri modificate față de D5 | 46 / 98 | 47 / 99 |

Pe cele 15 pagini a fost eligibil un singur grup, pe W-45. Scheletul traseului 81 este întrerupt la masa 240, iar rasterul confirmă legătura. Traseul 49 include un segment de portativ între grupuri și rămâne discontinuu chiar incluzând masele de contact. Cele două grupuri rezultate au câte cinci tije și câte trei legături cu grinda secundară. Auditul confirmă toate cele 16 legături și toate cele 597 de eșantioane din primitivele grinzilor 363–366. Această verificare nu măsoară completitudinea contururilor. Interpretarea anterioară este arhivată, iar contactele maselor sunt actualizate. Numărătorile concurente ale tijelor 142 și 146 mențin unul dintre grupuri în afara proiecției ritmice.

Testele acoperă partiții concurente, inversarea muchiilor, pierderea de cerneală în mase și trasee, proprietari concurenți și capete de tijă indisponibile. După extragerea funcțiilor comune, cele 90 de fișiere ale etapelor span și levels au fost reproduse identic. Auditul păstrează localizările capetelor și tijelor, toate legăturile recuperate anterior, graful primitiv, portativele și ieșirea L4. Cele 47 de proiecții admise condiționat au 128 de evenimente și 140 de capete, dintre care 48 necesită confirmarea umplerii. Auditul lor are zero erori. Dintre cele 232 de grupuri incomplete, 63 au toate obiectele localizate și trebuie verificate la nivelul relațiilor. Etapa rămâne experimentală.

### Tije izolate care împart cerneală cu o grindă

După `sh integral/mass-cut.sh`, rulează `sh integral/attachment.sh`. Rezultatele pe V1 sunt în `data/int-results/attachment.json` și `data/int-results/rhythm-attachment.json`.

O coincidență de identificatori poate ascunde fragmente deconectate. Pentru o tijă izolată cu cap, etapa caută un drum unic de la nodul capului la primul contact cu traseul grinzii. Muchiile comune trebuie să fie conexe și cel puțin una să fie independentă de liniile portativului. Verificăm suportul raster al drumului și al grinzii. Respingem grinzile care includ primitive întregi ale tijelor, drumurile concurente și candidații cu mai multe grinzi eligibile. Testele inversează muchiile, întrerup cerneala, dublează traseul sau grinda și suprapun nodul capului cu joncțiunea.

| Indicator V1 | mass-cut | attachment |
|---|---:|---:|
| Componente complete structural din 471 | 239 | 241 |
| Legături tijă–grindă recuperate | 1.405 | 1.407 |
| Legături greșite / neverificabile | 16 / 97 | 16 / 97 |
| Număr de grinzi exact / ambiguu / greșit | 1.605 / 255 / 302 | 1.606 / 255 / 301 |
| Proiecții condiționate admise / grupuri modificate față de D5 | 47 / 99 | 48 / 101 |

Pe W-04, legătura 240–295 completează grupul de șase tije. Alternativa fără grindă rămâne explicită și blochează proiecția ritmică. Pe W-27, legătura 259–324 completează grupul de patru tije. Două tije au în continuare o atribuire ambiguă la portativ. Cele 48 de proiecții admise condiționat au 132 de evenimente și 144 de capete, dintre care 48 necesită confirmarea umplerii. Auditul lor are zero erori. Duratele grupurilor modificate rămân nedecise. Localizările, graful primitiv, portativele și ieșirea L4 sunt neschimbate.

Dintre cele 61 de grupuri incomplete cu toate obiectele localizate, 54 au liste de legături tijă–grindă diferite de referință, 30 au numărători greșite, 28 au limite de grup diferite și 27 au legături tijă–grindă lipsă. În 21, grinzile detectate și adnotate nu corespund unu la unu. Categoriile se suprapun. Auditul verifică separat relația cap–tijă în ambele sensuri. Pe W-45 și W-46, un cap din grup este atribuit și unei tije exterioare. Trebuie verificată cerneala ambelor tije înainte de a schimba interpretarea.

### Atribuirea aceleiași cerneli mai multor tije

După `sh integral/attachment.sh`, rulează `sh integral/ownership.sh`. Rezultatele pe V1 sunt în `data/int-results/ownership.json` și `data/int-results/rhythm-ownership.json`.

O notă poate avea două tije valide. Etapa verifică două conflicte locale de atribuire pentru candidații cu umplere nedecisă. În primul, două primitive distincte atribuite unor tije izolate au în comun o muchie a conturului închis al presupusului cap. O a treia primitivă liberă acoperă exact muchia comună. În al doilea, traseul unic dintre extremitățile presupusei tije este deja acoperit de o primitivă ce unește masa de contact a unei tije cu grindă și masa de pe conturul celeilalte ipoteze de cap. Când rămâne un cap exterior, cerem ca acesta să fie legat și de o tijă cu grindă. Interpretările concurente sunt păstrate în `ownershipConflicts`. Contactele active, legăturile și semnalele sunt actualizate. Cerneala eliberată rămâne în graful original și în inventarul de trasee neexplicate.

| Indicator V1 | attachment | ownership |
|---|---:|---:|
| Capete principale localizate / false | 2.179 / 387 | 2.179 / 384 |
| Tije localizate / false | 2.133 / 360 | 2.133 / 355 |
| Legături cap–tijă corecte / greșite / neverificabile | 2.147 / 10 / 456 | 2.147 / 10 / 449 |
| Grupuri complete structural din 471 | 241 | 243 |
| Proiecții condiționate admise / grupuri modificate față de D5 | 48 / 101 | 49 / 102 |

Adnotările asociază obiectele false retrase cu doi becari pe W-37 și W-45, un diez și o porțiune din capul gol 88 pe W-46. Cele trei alterații sunt acum parțial neexplicate. Motorul nu le-a identificat muzical. Capul 88 și tija sa 342 lipsesc în continuare. Pe W-45, grupul de trei capete intră în proiecția condiționată cu avertisment de atribuire. Pe W-46, grupul de două capete este complet structural, dar rămâne exclus din proiecție.

Testele inversează muchiile și verifică respingerea după pierderea suportului raster, a ipotezei de contur sau a disponibilității primitivei comune și după introducerea unei grinzi. Auditul verifică exact identificatorii retrași, toate corespondențele anterioare, legăturile rămase, portativele, graful primitiv și ieșirea L4. Cele 49 de proiecții admise condiționat au 135 de evenimente și 147 de capete, dintre care 48 necesită confirmarea umplerii. Auditul lor are zero erori. Rezultatele se referă la motorul experimental.

### Fragmente de diezi și recuperarea unui contur de notă

După `sh integral/ownership.sh`, rulează `sh integral/fork.sh` și `sh integral/return.sh`. Rapoartele sunt `data/int-results/fork.json`, `return.json`, `rhythm-fork.json` și `rhythm-return.json` în același director. Ambele etape sunt experimentale.

**Primitivă întreruptă.** Două tije izolate au același cap și aceeași primitivă, dar aparțin unor componente distincte ale primitivei. Una se ramifică la contactul cu masa de cerneală și are o terminație liberă în aceeași masă. Cerem ca și cealaltă componentă să atingă masa și verificăm conectivitatea în raster folosind doar traseele și pixelii masei. Dacă una dintre tije are alt cap sau o grindă, regula se abține. Interpretarea retrasă se păstrează în `ownershipConflicts`. O a patra propunere pe W-33 a eșuat la verificarea continuității. Cele trei acceptate corespund unor diezi pe W-07, W-33 și W-38. Identitatea vine din audit. Motorul încă raportează cerneala ca parțial neexplicată.

**Contur cu ramură liberă.** Prima ipoteză a produs patru candidați. Doi erau becari, unul era un diez și unul era o notă. Am respins identificarea pe baza conturului singur. Etapa acceptată redeschide numai un traseu contestat anterior între mase. Acesta trebuie să închidă o cale unică pe conturul aceleiași regiuni, iar din circuit trebuie să plece un drum unic spre o terminație liberă, cu un contact de portativ distinct de contur. Verificarea raster folosește cerneala originală. Unicul rezultat pe W-46 este capul 88, legat de tija 342. Toate cele 20 de eșantioane ale primitivei folosite pentru localizarea capului sunt în mască. Dintre cele 105 eșantioane ale primitivei tijei, 95 sunt în masca ei. Segmentarea completă nu este demonstrată. Referința indică un cap gol. Umplerea și durata în motor rămân nedecise.

| Indicator pe 15 pagini | ownership | fork | return |
|---|---:|---:|---:|
| Capete principale localizate / false | 2.179 / 384 | 2.179 / 381 | 2.180 / 381 |
| Tije localizate / false | 2.133 / 355 | 2.133 / 349 | 2.134 / 349 |
| Legături cap–tijă corecte / greșite / neverificabile | 2.147 / 10 / 449 | 2.147 / 10 / 443 | 2.148 / 10 / 443 |
| Grupuri cu grinzi complete structural | 243 | 243 | 243 |

Testele inversează ordinea și orientarea muchiilor, introduc o legătură între componente, schimbă gradul terminației, adaugă proprietari concurenți și întrerup cerneala în copii de test. Auditul verifică toate corespondențele anterioare, inclusiv capetele cu mai multe tije valide, semnalele arhivate, portativele, graful primitiv și ieșirea L4. Rapoartele ritmice ale ambelor etape sunt identice cu cel din ownership. Cele 49 de grupuri admise condiționat au zero erori observate. Nota recuperată nu face parte dintr-un grup cu grinzi.

### Alterații și asocierea cu notele

După `sh integral/return.sh`, rulează `sh integral/accidental.sh`. Rezultatele sunt în `data/int-results/accidental.json` și `data/int-results/rhythm-accidental.json`. Etapa folosește propunerile vizuale D5 păstrate în graf. Dintre cele 142 de propuneri relevante, 84 aveau deja eticheta diez și 58 erau ambigue între becar și diez.

În graful fiecărui simbol, urmărim ramurile terminale pentru a izola porțiunea cu circuite. Refuzăm componentele deconectate și circuitele unite printr-o punte. Verificăm suportul raster, excludem contactele nerezolvate cu mase și cerem ca muchiile exterioare incidente să fie explicate de portativ. Două ramuri cu origini distincte și două terminații susțin o ipoteză de becar. Pentru un diez deja propus cerem patru origini distincte. Graful inițial și liniile portativului rămân intacte. Etichetele originale sunt în `relations.accidentalEvidence`.

| Rezultat pe V1 | Număr |
|---|---:|
| Becari rezolvați din propunerile ambigue | 16 / 58 |
| Diezi D5 verificați suplimentar | 29 / 84 |
| Semne acceptate cu toate eșantioanele în mască | 22 / 45 |
| Semne acceptate provenite din armuri conform adnotărilor | 9 |
| Semne locale cu un cap localizat / nelocalizat | 32 / 4 |
| Legături corecte propuse / propuneri | 11 / 11 |

Referința conține 98 de becari, 242 de diezi, 100 de bemoli și 6 dubli diezi. Auditul cere ca fiecare simbol acceptat să atingă o singură mască de alterație, toate originile ramurilor să fie în acea mască, clasa să coincidă și corespondențele să fie distincte. Acoperirea segmentării rămâne parțială. Nu am reclasificat celelalte propuneri și nu am rezolvat armurile.

Pentru asociere urmărim ordinea notelor și a simbolurilor pe portativ. Prima încercare a legat greșit un diez din armură pe W-47, deși existau două capete detectate înaintea lui. Cerem acum un context anterior în măsură susținut de o bară sau de o grupare cu grinzi. Dacă circuitul depășește portativul, cerem și contactul prin rândul exterior cu masa de la capătul tijei notei. Trei astfel de legături au trecut testul. Dintre cele trei contururi respinse anterior ca note, becarul 515 de pe W-21 și diezul 456 de pe W-38 au primit legăturile corecte. Becarul 368 de pe W-37 a rămas fără legătură deoarece capul 362 lipsește.

Toate cele 11 propuneri din `relations.links.accidentalHead` sunt prezente în ambele sensuri în adnotări, trei pentru becari și opt pentru diezi. Niciuna nu leagă o armură de o notă. Asocierile sunt ipoteze locale. Nu determină încă efectul în restul măsurii, înălțimile MIDI sau exportul. Testele acoperă inversarea muchiilor, rotația cadrului și a coordonatelor cu 90° în stratul de relații, pierderea cernelii, capete concurente, o bară interpusă și pierderea dovezilor anterioare. Auditul compară integral ieșirile evaluatorului și verifică reversibilitatea schimbărilor. Proiecțiile ritmice au rămas identice pe toate cele 15 pagini.

### Apartenența diezilor la armură

După `sh integral/accidental.sh`, rulează `sh integral/key.sh`. Rezultatele se află în `data/int-results/key-report.json` și `data/int-results/rhythm-key.json`.

Pe V1 sunt 67 de armuri cu 130 de semne, dintre care 60 de diezi. Din cele 12 contururi candidate la început de portativ, 10 au primit o asociere. Toate 10 aparțin armurii indicate pe portativul corect, în ordinea adnotată. În șapte armuri lista coincide cu întreaga adnotare, în alte două am recuperat doar primul semn. Aceste rezultate măsoară asocieri ale unor semne deja etichetate de D5.

În stratul de relații căutăm un circuit susținut de cerneală înainte de prima notă detectată și de prima bară interioară, fără proprietar local. Reținem contactele cu rândurile și ordinea contururilor. În stratul muzical testăm ipoteza unui prefix convențional Fa diez, eventual urmat de Do diez. Cerem compatibilitate cu cheia când este recunoscută. Un semn izolat cere și confirmare pe alt portativ al paginii. Dacă lipsește o cheie, comparăm doar rândurile. Un diez local de pe W-04 trece filtrul de ordine, dar nu are confirmare. Pe W-47 apare numai al doilea semn din armură, incompatibil cu primul în cheia Sol. Ambele rămân neatribuite.

Auditul cere portativ cu identificare strictă, o singură mască de alterație atinsă de fiecare simbol, contact cu masca pe fiecare muchie a circuitului și legături reciproce cu armura. Numai două din zece simboluri au toate eșantioanele în mască. Testele inversează traseele și introduc separat o întrerupere, o notă, o bară și un proprietar local. Toate proiecțiile ritmice și corespondențele evaluatorului sunt identice cu etapa anterioară pe cele 15 pagini. Cele 49 de grupuri admise condiționat au zero erori observate.

Repetarea unui desen nu exclude coincidența a două alterații locale. Câmpul `relations.keyFragments` păstrează ipoteze cu `complete` și `key` necunoscute. Nicio ipoteză nu modifică înălțimi, MIDI sau exportul. Lipsesc încă bemolii, schimbările interioare și verificarea completitudinii independent de adnotări.

### Capăt inversat într-un grup cu două grinzi

După `sh integral/key.sh`, rulează `sh integral/pocket.sh`. Verificările produc `pocket.json`, `pair-ledger-key.json`, `pair-ledger-pocket.json` și `rhythm-pocket.json` în `data/int-results/`.

În W-07, capul detectat era o masă comună la capătul grinzilor. O parte din capul real intrase în traseul tijei. În prima încercare am inversat tija fără să reconstruiesc grinzile. A apărut o eroare nouă de numărare, așa că am respins schimbarea izolată.

Etapa cere două trasee de pe conturul aceleiași cavități între un capăt liber și masa comună. Verifică traseul unic al tijei până la o ramură terminală distinctă și cere ca ambele trasee să întâlnească întregul grup deschis prin contacte directe sau prin muchii împărțite cu tijele. Verificarea raster include pixelii masei originale. Numai unul dintre trasee are și o muchie în interiorul masei, așa că propunem legătura cu ultima tijă doar pentru acesta. Celălalt contact rămâne ambiguu. Interpretarea anterioară se păstrează în semnal, iar înregistrările originale ale cernelii neexplicate rămân disponibile. Nicio durată a grupului nu este afirmată.

| Indicator V1 | Înainte | După |
| --- | ---: | ---: |
| Capete principale localizate din 2 542 | 2 180 | 2 181 |
| Localizări false de capete | 381 | 380 |
| Tije distincte regăsite din 2 337 | 2 134 | 2 135 |
| Tije false | 349 | 348 |
| Grinzi regăsite din 703 | 518 | 520 |
| Grinzi false | 36 | 36 |
| Relații cap–tijă regăsite din 2 540 | 2 148 | 2 149 |
| Relații tijă–grindă regăsite din 1 902 | 1 407 | 1 414 |
| Grupuri complete din 471 | 243 | 244 |

Pe W-07, capul 113 și tija 337 completează grupul cu patru note. Toate cele 232 și 235 de eșantioane ale celor două primitive sunt în măștile grinzilor 447 și 448. Toate corespondențele vechi și grupurile complete au fost păstrate. Au rămas 10 relații cap–tijă greșite și 442 neverificabile, respectiv 16 relații tijă–grindă greșite și 97 neverificabile. Grupul nou rămâne exclus din proiecția ritmică. Cele 49 de grupuri admise condiționat au zero erori observate. Regula are un singur exemplu pozitiv în V1. Testele inversează traseele și contestă separat continuitatea, capătul liber și proprietatea cernelii.

Inventarul folosește atribuirea tijei din auditul relațiilor. În șase perechi lipsă, aceasta diferă de acoperirea independentă a măștii tijei. Dintre cele 391 de relații lipsă, în 188 lipsesc ambele localizări, în 163 lipsește doar capul, în 27 doar tija, iar în 13 lipsește doar legătura. În grupurile cu grinzi mai sunt 11 perechi cu ambele localizări lipsă, cap plin și măști suprapuse, dintre care șapte au o altă tijă atribuită în grup. Aceste numere se referă la perechi, iar mai multe capete pot împărți o singură tijă.

### Întoarcerea prin portativ și capul detașat

După `sh integral/pocket.sh` rulează `sh integral/row-return.sh`. Rezultatele se află în `data/int-results/row-return.json`, `pair-ledger-row-return.json` și `rhythm-row-return.json` în același director.

O primitivă de la capătul liber al unei tije continuă pe un traseu comun cu o a doua tijă. Circuitul se închide printr-un rând de portativ. Pe drumul de întoarcere o ramură independentă se termină înainte de prima tijă. Păstrăm această ramură ca ipoteză de grindă parțială. O ipoteză de steag se retrage doar dacă toată cerneala invocată de ea se regăsește pe traseele revendicate. Semnalele și pozițiile anterioare sunt arhivate.

Prima verificare a recuperat capul 425, tija 423 și grinzile 429 și 430 pe W-33. Auditul grupului a eșuat deoarece capul vecin fusese localizat pe tija 422. La acea masă de cerneală se întâlnesc doar tija și un rând al portativului. Ultima traversare a tijei noi conduce pe alt rând la o singură ramură cu două terminații libere. Am păstrat centrul acestei ramificații drept candidat pentru capul 424. Toate cele 31 de eșantioane ale primitivei se află în mască. Între acest cap și tija sa lipsește contactul direct. Semnalul `cap-detașat` expune problema, iar poziția veche rămâne în istoricul semnalului de grindă. Nu am completat golul din imagine.

| Indicator V1 | Înainte | După |
| --- | ---: | ---: |
| Capete principale localizate din 2 542 | 2 181 | 2 183 |
| Localizări false de capete | 380 | 379 |
| Tije distincte regăsite din 2 337 | 2 135 | 2 136 |
| Grinzi regăsite din 703 | 520 | 522 |
| Relații cap–tijă regăsite din 2 540 | 2 149 | 2 151 |
| Relații tijă–grindă regăsite din 1 902 | 1 414 | 1 417 |
| Grupuri complete din 471 | 244 | 245 |

Rămân 348 de tije false și 36 de grinzi false. Pe W-33, ipotezele false de steag au scăzut de la 10 la 9. Toate cele 76 și 17 eșantioane ale primitivelor de grindă se află în măștile corespunzătoare. Nicio asociere corectă anterioară nu s-a pierdut. Cele 49 de grupuri admise condiționat au zero erori observate. Noul grup rămâne exclus din proiecția ritmică, iar punctul de prelungire rămâne ambiguu. În grupurile cu grinzi mai sunt zece perechi cu cap plin și cerneală suprapusă în care lipsesc ambele localizări.

Pe V1 există un singur exemplu pozitiv pentru această configurație. Testele inversează traseele, întrerup fiecare segment al circuitului, retrag rândul de portativ și introduc proprietari concurenți. O corespondență completă cu adnotarea nu dovedește că interpretarea e unică.

### Grindă suprapusă peste un rând exterior

După `sh integral/row-return.sh`, rulează `sh integral/row-bridge.sh`. Rezultatele se află în `data/int-results/row-bridge.json`, `pair-ledger-row-bridge.json` și `rhythm-row-bridge.json` în același director.

Pe W-47, o primitivă de portativ unește capetele libere a două tije. O altă primitivă împarte un arc cu ea și apoi se desprinde. Drumul ei întâlnește din nou rândul, formând o buclă. Urmărim ramurile care ies din buclă și intersecțiile lor cu un alt rând. Una ajunge la două terminații libere. Cealaltă conduce spre un spațiu delimitat de două rânduri și de intersecțiile vecine. Propunem o asociere numai pentru o singură masă izolată în acest spațiu și păstrăm semnalul `cap-detașat`. Conectivitatea masei este verificată pe imaginea originală.

Prima implementare a preluat împreună cu capul toată ramificația și a lăsat o linie suplimentară fără proprietar. Verificăm acum ordinea rândurilor traversate după muchiile laterale. O muchie comună tijei și portativului poate purta identitatea altui rând. Dacă ordinea este completă și ambele brațe libere sunt în exterior, păstrăm separat o ipoteză de linie suplimentară. Nu deducem numărul ei sau înălțimea notei.

| Indicator V1 | Înainte | După |
| --- | ---: | ---: |
| Capete principale localizate din 2 542 | 2 183 | 2 185 |
| Tije distincte regăsite din 2 337 | 2 136 | 2 138 |
| Grinzi regăsite din 703 | 522 | 523 |
| Linii suplimentare regăsite din 717 | 311 | 312 |
| Relații cap–tijă regăsite din 2 540 | 2 151 | 2 153 |
| Relații tijă–grindă regăsite din 1 902 | 1 417 | 1 421 |
| Grupuri complete din 471 | 245 | 246 |

Capetele 86 și 87, tijele 256 și 257 și grinda 420 completează grupul de patru note. Cele 362 de eșantioane ale grinzii se află în masca ei. Rămân 379 de localizări false de capete, 348 de tije false, 36 de grinzi false și 243 de linii suplimentare false. Toate corespondențele vechi și grupurile complete au fost păstrate. Au rămas nouă perechi cu cap plin și cerneală suprapusă în grupuri cu grinzi unde lipsesc ambele localizări. Cinci dintre ele au o tijă deja atribuită în grup, trei pe W-43 și două pe W-47.

Auditul structural verifică localizările, incidența și limitele grupului. Nu verifică implicit portativul tuturor notelor. Cele două capete noi au portativul corect, însă capul 85 avea deja o atribuire principală la portativul vecin, cu o alternativă explicită. Am păstrat această ambiguitate. Nu am proiectat durate pentru noul grup. Cele 49 de grupuri admise condiționat au zero erori observate. Există un singur exemplu pozitiv pentru regula nouă pe V1. Testele inversează traseele, contestă proprietatea primitivelor, introduc o masă concurentă și întrerup individual traseele și cerneala masei.

### Rând de portativ atribuit unei grinzi și două acorduri inversate

După `sh integral/row-bridge.sh`, rulează `sh integral/through-row.sh`. Rezultatele se află în `data/int-results/through-row.json`, `pair-ledger-through-row.json` și `rhythm-through-row.json` în același director.

Pe W-43, patru tije erau legate printr-o presupusă grindă. Toate traversau acea primitivă între aceleași rânduri și niciuna nu se termina pe ea. Rândului interior corespunzător îi lipsea traseul. Am verificat ordinea contactelor laterale pe fiecare tijă și existența unei alte legături între capetele tijelor de acord înainte să retrag ipoteza veche. Am completat lista primitivelor rândului fără să modific imaginea, graful de cerneală sau pozițiile portativelor. Din 4 113 eșantioane, 4 104 sunt în masca rândului 752.

Masa considerată anterior cap de notă aparține grinzii 523. A doua grindă are o ramură liberă și cerneală proprie pe drumul spre o singură tijă. Am verificat continuitatea prin masa comună, traseul fiecărei tije și ramurile terminale și laterale ale acordurilor. Capetele 169–172 și tijele 514–515 formează acum un grup complet cu grinzile 523 și 526. O altă ramură din grinda retrasă a recuperat capul 164 pe tija 480. Centrele tuturor celor cinci capete sunt în măștile lor. Trei primitive au toate eșantioanele în mască, celelalte au 32 din 35 și 26 din 27.

Prima separare a lăsat fără proprietar cerneală a barei 508 și a liniei suplimentare 492. Două brațe cu suport independent la aceeași ramificație dincolo de portativ furnizează ipoteza de linie suplimentară. O altă primitivă traversează succesiv toate rândurile a două portative vecine. Toate cele 526 de eșantioane ale sale se află în masca barei. Motorul păstrează gruparea veche în sisteme și semnalează contradicția prin `sisteme-ambigue`. Nu am recalculat măsurile pornind de la această ipoteză.

| Indicator V1 | Înainte | După |
| --- | ---: | ---: |
| Capete principale localizate din 2 542 | 2 185 | 2 190 |
| Localizări false de capete | 379 | 378 |
| Tije distincte regăsite din 2 337 | 2 138 | 2 139 |
| Grinzi regăsite din 703 | 523 | 525 |
| Grinzi false | 36 | 35 |
| Bare de măsură regăsite | 254 | 255 |
| Linii suplimentare regăsite din 717 | 312 | 313 |
| Relații cap–tijă regăsite din 2 540 | 2 153 | 2 158 |
| Relații tijă–grindă regăsite din 1 902 | 1 421 | 1 424 |
| Număr greșit de grinzi pe tijă | 295 | 292 |
| Grupuri complete din 471 | 246 | 247 |

Auditul verifică păstrarea tuturor corespondențelor anterioare, a grupurilor complete și a ieșirii L4. Cele 49 de grupuri admise condiționat au zero erori observate. Noul grup rămâne exclus din proiecția ritmică. Testele inversează traseele, întrerup separat cerneala rândului, grinzilor, tijelor, masei și barei și introduc contact concurent pentru grinda scurtă. Pe V1 avem un singur exemplu pozitiv pentru această configurație. Numărul de perechi cu cap plin și cerneală comună din grupuri cu grinzi unde lipsesc ambele localizări a scăzut de la nouă la șapte.

### Bară confundată cu tija unui acord și puncte de prelungire

După `sh integral/through-row.sh` rulează `sh integral/bar-chords.sh`. Rezultatele se află în `data/int-results/bar-chords.json`, `pair-ledger-bar-chords.json` și `rhythm-bar-chords.json` în același director.

Pe W-43, o bară atribuită unui singur portativ continuă printr-o primitivă comună până la o altă tijă. Ambele traversează aceleași rânduri în ordine. Fiecare are o ramură laterală și o ramificație dincolo de ultimul rând. Cerem un traseu continuu și o singură ramură liberă de grindă pe una dintre tije. Retragem bara numai în absența unei coloane care o folosește ca limită. Păstrăm în semnal bara și înregistrările anterioare, actualizăm intervalele locale și menținem avertismentul de nealiniere. Nu stabilim duratele.

Toate eșantioanele celor patru primitive de cap se află în măștile 189–192. Tijele 566 și 567 și grinzile 575 și 576 completează grupul. La grinda principală 106 din 120 de eșantioane se află în mască, la cea parțială toate cele 14. Auditul folosește incidența tijă–grindă. Adnotările nu leagă direct capul 190 de grinda 575, deși capul 189 de pe aceeași tijă are această legătură.

Pentru un acord urmat de altă tijă pe aceeași grindă, verificăm ordinea capetelor și a maselor izolate. Cerem pentru fiecare cap câte o singură masă în același spațiu, fără o bară sau un alt cap între acorduri. Folosim toate rândurile paginii pentru a separa spațiile exterioare. Prima variantă lua în calcul și o pată de sub portativul următor. Testele întrerup traseele și cerneala maselor, introduc o bară, o coloană, o pată concurentă sau un alt proprietar și inversează muchiile. Auditul confirmă legăturile în ambele sensuri și toți pixelii punctelor 605 și 606, respectiv 28 și 29. Cele două puncte formează o singură ipoteză de acord punctat. Rămâne deschisă alternativa fără punct.

| Indicator V1 | Înainte | După |
| --- | ---: | ---: |
| Capete principale localizate din 2 542 | 2 190 | 2 194 |
| Tije distincte regăsite din 2 337 | 2 139 | 2 141 |
| Grinzi regăsite din 703 | 525 | 527 |
| Bare false | 19 | 18 |
| Puncte de prelungire regăsite | 114 | 116 |
| Ipoteze false de punct | 27 | 27 |
| Relații cap–tijă regăsite din 2 540 | 2 158 | 2 162 |
| Relații tijă–grindă regăsite din 1 902 | 1 424 | 1 427 |
| Grupuri complete din 471 | 247 | 248 |

Nicio asociere corectă anterioară nu s-a pierdut. Cele 49 de grupuri admise condiționat au zero erori observate. Noul grup rămâne exclus din proiecția ritmică. Pe V1 ambele reguli au un singur grup pozitiv. Rămân patru perechi cu cap plin și cerneală suprapusă în grupuri cu grinzi unde lipsesc ambele localizări. Al patrulea cap recuperat pe W-43 nu avea suprapunere cu tija în măștile adnotate.

### Două contacte lipsă în același grup

După `sh integral/bar-chords.sh` rulează `sh integral/open-pair.sh`. Rezultatele se află în `data/int-results/open-pair.json`, `pair-ledger-open-pair.json` și `rhythm-open-pair.json` în același director.

Pe W-04, o tijă are ambele capete libere. Am urmărit primele intersecții de pe fiecare rând, pornind de la bara vecină. În ordine, ele aparțin aceleiași tije, apoi unei singure mase. În continuarea primelor două rânduri am găsit o a doua tijă și masa la care ajunge aceasta. Scheletul se întrerupe la intrarea în masă. Verificarea de conectivitate folosește și traseul primitivei originale, cu fiecare pas confirmat în raster. Grinda întoarsă spre prima tijă se termină fără să o atingă.

Rezultatul păstrează coordonatele traseelor originale. Atât legătura primei tije cu grinda, cât și legătura ei cu masa sunt marcate `detached`. Nu am adăugat cerneală. Pozițiile anterioare, regiunile neexplicate și portativele se păstrează. Testele inversează traseele și ordinea nodurilor din mase, întrerup cerneala, retrag primitiva și introduc mase ori proprietari concurenți. O singură configurație a trecut pe V1.

| Indicator V1 | Înainte | După |
| --- | ---: | ---: |
| Capete principale localizate din 2 542 | 2 194 | 2 196 |
| Tije distincte regăsite din 2 337 | 2 141 | 2 143 |
| Grinzi regăsite din 703 | 527 | 528 |
| Relații cap–tijă regăsite din 2 540 | 2 162 | 2 164 |
| Relații tijă–grindă regăsite din 1 902 | 1 427 | 1 429 |
| Grupuri complete din 471 | 248 | 249 |

Toate cele 110 eșantioane ale grinzii 279 sunt în masca ei. Centrele corespund capetelor 45 și 46, cu 452 din 486 și respectiv 244 din 249 de pixeli ai maselor în măști. Grupul este complet în auditul structural și rămâne exclus din proiecția ritmică. Cele 49 de grupuri admise condiționat au zero erori observate. Nu s-au pierdut corespondențe anterioare. Rămân trei perechi cu cap plin și cerneală comună în grupuri cu grinzi unde lipsesc ambele localizări, una pe W-43 și două pe W-47. În toate grupurile cu grinzi, incluzând măștile disjuncte și celelalte tipuri de cap, sunt 37 de perechi cu ambele localizări lipsă.

### Două trasee independente între trei tije

După etapa open-pair, rulează `sh integral/beam-interior.sh`. Rezultatele sunt în `data/int-results/beam-interior.json`, `pair-ledger-beam-interior.json` și `rhythm-beam-interior.json` în același director.

Două mase ajung prin câte o intersecție a aceluiași rând la două noduri unite prin două căi fără muchii sau noduri interioare comune. Fiecare cale se prelungește separat până la o a treia tijă. Exclud traseul tijei când urmăresc cele două ramuri ale rândului prin intersecție. În spațiul vecin delimitat de intersecțiile rândului există o singură componentă izolată candidată. Ipoteza precedentă de punct este salvată în semnalul de cap detașat. Fragmentul comun celor două prelungiri rămâne neatribuit. Nicio linie de portativ nu este eliminată.

Pe cele 15 pagini a trecut un singur grup, pe W-47. Capetele 121–123 au 175/183, 222/241 și 169/181 pixeli ai maselor în măști. Grinzile 426 și 425 au 112/112 și 80/80 eșantioane în măști. Capetele principale cresc de la 2 196 la 2 199, tijele de la 2 143 la 2 146, grinzile de la 528 la 530. Legăturile cap–tijă cresc de la 2 164 la 2 167, cele tijă–grindă de la 1 429 la 1 435. Nicio localizare falsă nouă în aceste clase și nicio relație greșită nouă în cele două categorii. Punctele false scad de la 27 la 26 cu 116 puncte regăsite. Testele inversează traseele, întrerup fiecare segment necesar și introduc revendicări sau mase concurente.

La a patra tijă, 237, ambele măști de grindă se suprapun cu masca tijei, dar există relație adnotată numai cu 426. Grupul rămâne deschis. Sunt tot 249/471 grupuri complete și 49 admise condiționat ritmic cu zero erori observate. Rămân 34 perechi cu ambele localizări absente în grupuri cu grinzi, dintre care una cu cap plin și cerneală comună.

### Capătul tijei ocupat de grindă

După beam-interior rulează `sh integral/beam-turn.sh`. Rezultatele se află în `data/int-results/beam-turn.json`, `pair-ledger-beam-turn.json` și `rhythm-beam-turn.json` în același director. Etapele JavaScript lucrează pe graful existent și pe rasterul original. Nu modifică aplicația.

Pe W-43, tija recunoscută avea o masă la fiecare extremitate. Din cea interpretată inițial drept cap pornește o ramură liberă. A doua ramură pornește din tijă înaintea intersecțiilor de portativ. Ambele se întorc spre o tijă vecină. Aceleași rânduri leagă tijele în aceeași ordine. La celălalt capăt al tijei vecine, o trăsătură continuă până la un alt rând. Testele cer conectivitatea segmentelor în imagine, resping proprietarii concurenți și verifică inversarea traseelor. Poziția veche a capului și înregistrările modificate rămân în istoric.

În măștile capului 158, tijei 438 și grinzilor 468 și 469 intră toate eșantioanele celor patru primitive, respectiv 48, 111, 111 și 25. Centrul masei de la celălalt capăt al tijei 439 cade în capul 470. Grinda principală se întrerupe înaintea tijei 438. Asocierea este o ipoteză detașată. Ramura scurtă are contact observat numai cu 439. Referința o atribuie ambelor tije. Păstrez alternativa ritmică deschisă și raportez doar trei din cele patru relații tijă–grindă.

| Indicator V1 | După beam-interior | După beam-turn |
| --- | ---: | ---: |
| Capete principale localizate | 2 199 | 2 201 |
| Tije distincte regăsite | 2 146 | 2 147 |
| Grinzi regăsite | 530 | 532 |
| Relații cap–tijă regăsite | 2 167 | 2 169 |
| Relații tijă–grindă regăsite | 1 435 | 1 438 |
| Localizări false cap / tijă / grindă | 378 / 348 / 35 | 377 / 348 / 35 |
| Linii suplimentare false | 243 | 242 |
| Număr de grinzi greșit | 292 | 291 |

Toate corespondențele vechi s-au păstrat. Rămân 249/471 grupuri complete și 49 admise condiționat cu zero erori ritmice observate. Există încă 10 legături cap–tijă greșite și 439 neverificabile în evaluare. Toate cele 33 perechi cu ambele localizări absente din grupurile cu grinzi au cap plin și măști disjuncte. În 22 de cazuri există altă tijă identificată în grup. Pentru perechile cu cerneală comună din aceeași categorie lipsesc doar capul în 37 de cazuri, doar tija în 4 și numai legătura într-un caz. Aceste măsurători provin din același set V1 folosit pentru analiză.

### Două grinzi reunite într-un singur obiect

După beam-turn rulează `sh integral/beam-lanes.sh`. Rezultatele se află în `data/int-results/beam-lanes.json`, `pair-ledger-beam-lanes.json` și `rhythm-beam-lanes.json` în același director.

Pe W-05, cele două trasee între tijele 317 și 318 aveau etichete comune pe graf. Eșantioanele proprii ale primitivelor arată că unul trece direct între extremități, celălalt ajunge prin alt nod la aceleași tije. Acesta explică și diferența dintre numărul de grinzi propus pe fiecare tijă și numărul de legături efective. Traseul principal continuă până la o tijă omisă. Rânduri consecutive o leagă de tija vecină. La capătul opus grinzii, traseul capului se întâlnește cu cel al tijei în graf deși măștile adnotate sunt disjuncte. Nicio cerneală adăugată sau eliminată.

Cele 22 de eșantioane ale capului 103 și 59 ale tijei 315 sunt în măștile respective. Pentru grinzile 466 și 698 sunt 282/282 și 69/70. Numărul de grinzi acoperite rămâne 532, deoarece ambele măști aveau deja eșantioane în obiectul combinat. Acum fiecare grindă are o corespondență distinctă. Auditul integral câștigă trei relații tijă–grindă (1 441), un cap (2 202), o tijă (2 148), o relație cap–tijă (2 170) și un grup complet (250/471). Nu pierde nicio asociere verificată și nu introduce localizări false în cele trei clase. Rămân 32 de perechi cu ambele localizări absente în grupurile cu grinzi.

Testele inversează traseele, subdivid o ramură fără a schimba rasterul, întrerup cerneala și introduc revendicări concurente. Semnalele de ambiguitate se păstrează. Proiecția ritmică admite tot 49 de grupuri condiționate cu zero erori observate.

### Atribuire comună la granița dintre portative

După beam-lanes rulează `sh integral/beam-border.sh`. Rezultatele se află în `data/int-results/beam-border.json`, `pair-ledger-beam-border.json` și `rhythm-beam-border.json` în același director.

Pe W-33 am respins prima variantă. Mutarea ambelor capete de pe traseul grinzii la extremitățile opuse ar fi pierdut capul 756. Deși el aparține portativului vecin, motorul îl legase de tija 557. Cealaltă masă, folosită tot ca ipoteză de cap, aparține grinzii 559.

Trei ramuri distincte intersectează același rând. Între intersecțiile vecine ale rândului de margine, o tijă admite două candidate. Enumerarea asocierilor injective în ordinea portativului lasă o singură atribuire pentru cele trei tije. Cele 24, 30 și 29 de eșantioane ale ramurilor se află integral în măștile capetelor 543, 544 și 548. Două trasee distincte leagă tija din interior de grup. Una dintre grinzi intră în masa de la extremitatea tijei 551. Toate cele șase note și toate cele unsprezece incidențe tijă–grindă din grup corespund adnotării.

Capul 756 își păstrează coordonatele. O linie separată cu ambele capete libere cuprinde în proiecția pe portativ atât masa cât și extremitatea unei tije. Urmează două ramuri care traversează tija înainte de intersecțiile cu rândurile portativului vecin. Traseul de întoarcere al tijei trece prin aceleași rânduri în ordine inversă și se termină liber. Auditul confirmă tija 752 cu 161/161 eșantioane, liniile suplimentare 758–760 și steagul 761, inclusiv apartenența lui la tijă și nivelul. Un fragment de grindă clasificat anterior drept linie suplimentară este retras. Atribuirea liniilor către măsuri rămâne deschisă când vechile limite aparțineau altui portativ.

| Indicator V1 | După beam-lanes | După beam-border |
| --- | ---: | ---: |
| Capete principale localizate | 2 202 | 2 205 |
| Tije distincte regăsite | 2 148 | 2 150 |
| Relații cap–tijă regăsite | 2 170 | 2 174 |
| Relații tijă–grindă regăsite | 1 441 | 1 444 |
| Grupuri complete structural | 250 | 251 |
| Linii suplimentare regăsite / false | 313 / 242 | 316 / 241 |
| Steaguri regăsite / ipoteze false | 90 / 126 | 91 / 126 |
| Capete false | 377 | 376 |
| Relații cap–tijă greșite / neverificabile | 10 / 439 | 9 / 438 |
| Număr de grinzi greșit | 291 | 290 |

Auditul păstrează fiecare corespondență veche și verifică individual noile legături. Testele inversează traseele și ordinea listei de contacte cu rândurile, blochează primitive, întrerup cerneala și introduc o legătură concurentă. Întreruperea traseului de întoarcere retrage ipoteza de steag. Reexecutarea finală a produs fișiere identice pe toate cele 15 pagini. Niciuna dintre noile ipoteze nu primește durată. Rămân 49 de grupuri admise condiționat cu zero erori ritmice observate și 31 de perechi cu ambele localizări absente în grupuri cu grinzi.

### Două grupuri fără nicio tijă recunoscută inițial

După beam-border rulează `sh integral/beam-strip.sh`. Rezultatele se află în `data/int-results/beam-strip.json`, `pair-ledger-beam-strip.json` și `rhythm-beam-strip.json` în același director.

Pe W-33 am urmărit două rânduri între aceleași primitive de delimitare. Pe rândul exterior apar ramuri libere consecutive. Pe cel interior, fiecare intersecție are o trăsătură cu cerneală proprie pe ambele părți. Corespondența în ordine este unică. Grinzile împart seria în trei și două note. Prima grindă se termină înaintea ultimei tije din grupul ei. Această incidență și legăturile dintre capete și tije sunt marcate explicit ca detașate. Un segment al scheletului aflat dincolo de intersecția folosită la tija 457 nu are suport integral în raster. Motorul se limitează la traseul confirmat între noduri.

Toate eșantioanele celor cinci primitive de cap se află în măștile 450–454. Pentru grinzile 460 și 461 au fost confirmate 102/102 și 80/80 eșantioane. Testele inversează traseele, transpun împreună rasterul, graful și axele portativului, întrerup segmentele necesare și introduc revendicări concurente. Aceeași configurație a fost găsită o singură dată pe V1. Testul transpunerii verifică relațiile pe graful transpus, fără a reextrage primitivele.

| Indicator V1 | După beam-border | După beam-strip |
| --- | ---: | ---: |
| Capete principale localizate | 2 205 | 2 210 |
| Tije distincte regăsite | 2 150 | 2 155 |
| Grinzi regăsite | 532 | 534 |
| Relații cap–tijă regăsite | 2 174 | 2 179 |
| Relații tijă–grindă regăsite | 1 444 | 1 449 |
| Grupuri complete structural | 251 | 253 |

Fiecare corespondență anterioară este păstrată. Localizările false rămân 376, 348 și 35 pentru capete, tije și grinzi. Dintre perechile din grupuri cu grinzi mai lipsesc ambele localizări în 26 de cazuri. Cele două grupuri noi sunt excluse din proiecția ritmică. Rămân 49 de grupuri admise condiționat cu zero erori observate.

### Perechi cu punct și grindă parțială

După beam-strip rulează `sh integral/beam-bay.sh`. Rezultatele se află în `data/int-results/beam-bay.json`, `pair-ledger-beam-bay.json` și `rhythm-beam-bay.json` în același director.

Pe W-21, două perechi au aceeași structură. Tijele traversează rânduri consecutive. Din tija a doua pornește o ramură de grindă spre prima, terminată liber în interiorul intervalului. În primul caz grinda principală leagă tijele. În celălalt caz se întrerupe înaintea primei tije și fusese inventariată ca posibil steag. Păstrăm vechiul semnal în istoric și marcăm legătura întreruptă drept ipoteză detașată. Un segment al grinzii parțiale este comun cu traseul rândului. Toate eșantioanele celor patru primitive principale de grindă sunt în măștile adnotate (61, 21, 94 și 29).

Prima masă din fiecare pereche are de ambele părți contact cu același rând. După ea apare o componentă izolată în același spațiu. Verificarea urmărește componenta completă în raster, inclusiv pixelii de dincolo de masca primitivă. În ambele cazuri punctele sunt ipoteze deschise. Auditul confirmă separat corespondențele 10–450 și 42–458 dintre cap și punct. Duplicarea masei, revendicarea ei de către alt semnal, întreruperea cernelii sau retragerea unei primitive necesare blochează propunerea.

| Indicator V1 | După beam-strip | După beam-bay |
| --- | ---: | ---: |
| Capete principale localizate | 2 210 | 2 213 |
| Tije distincte regăsite | 2 155 | 2 158 |
| Grinzi regăsite | 534 | 538 |
| Relații cap–tijă regăsite | 2 179 | 2 182 |
| Relații tijă–grindă regăsite | 1 449 | 1 455 |
| Grupuri complete structural | 253 | 255 |
| Puncte regăsite / false | 116 / 26 | 118 / 26 |
| Steaguri regăsite / false | 91 / 126 | 91 / 125 |
| Număr de grinzi greșit | 290 | 289 |

Rămân 23 de perechi cu ambele localizări absente în grupurile cu grinzi. Pentru 19 există altă tijă recunoscută în același grup. În toate clasele de localizări și relații urmărite s-au păstrat corespondențele anterioare. Proiecția ritmică rămâne la 49 de grupuri admise condiționat cu zero erori observate. Nu se atribuie durate noi. Aceste rezultate descriu V1 folosit pentru dezvoltare.

### Grindă parțială suprapusă cu un rând și becar lipit de cap

După beam-bay rulează `sh integral/beam-return.sh`. Rezultatele se află în `data/int-results/beam-return.json`, `pair-ledger-beam-return.json` și `rhythm-beam-return.json` în același director.

Pe W-21, două muchii au aceleași extremități. Eșantioanele rândului se regăsesc pe una, ale unei primitive libere pe cealaltă. Circuitul se închide prin ambele tije și grinda principală. Capul 103 și punctul 481 au în comun un fragment al ultimului rând. Verificarea urmărește conectivitatea maselor inclusiv în raster. Ramura capului 102 ajunge direct la un contur închis cu două prelungiri opuse. Becarul rămâne ipoteză asociată acestui cap. Nu se modifică înălțimea sau durata.

Referința confirmă cele două legături cap–tijă, cele trei legături tijă–grindă, punctul și asocierea becarului 518. Dintre eșantioanele conturului cu prelungiri, 79/80 sunt în masca becarului. Pentru grinda principală 445, 52/64 eșantioane ale primitivei și 39/39 ale muchiei dintre contacte sunt în mască. Pentru grinda parțială 446, 17/17 eșantioane ale primitivei sunt în mască. Acoperirea parțială a primei primitive rămâne vizibilă în audit.

Pe cele 15 pagini, capetele cresc de la 2 213 la 2 215, tijele de la 2 158 la 2 160, grinzile de la 538 la 540, punctele de la 118 la 119. Relațiile cap–tijă cresc de la 2 182 la 2 184 și cele tijă–grindă de la 1 455 la 1 458. Grupurile complete structural cresc de la 255 la 256. Toate corespondențele vechi s-au păstrat. Nu au apărut localizări false noi în clasele urmărite. Rămân 21 de perechi cu ambele localizări lipsă în grupurile cu grinzi. Proiecția ritmică admite tot 49 de grupuri condiționate cu zero erori observate.

### Pereche cu linii suplimentare deasupra portativului

După beam-return rulează `sh integral/ledger-pair.sh`. Rezultatele se află în `data/int-results/ledger-pair.json`, `pair-ledger-ledger-pair.json` și `rhythm-ledger-pair.json` în același director.

Pe W-33, două trasee de tijă au aceeași succesiune de rânduri și o singură punte la capete. Al doilea traseu schimbă primitiva pe o muchie cu eșantioane din ambele primitive. De partea cealaltă a portativului, două linii suplimentare izolate se află între primul cap și tijă. Alte trei corespund celui de-al doilea cap. Una dintre acestea este împărțită în două fragmente cu extremități în aceeași masă. Verificarea urmărește conectivitatea în raster prin masă. Păstrăm fragmentele originale și adăugăm ipoteza comună, fără a desena porțiunea lipsă sau a atribui o măsură.

Toate eșantioanele ramurii 621, ale primitivelor principale de tijă 633 și 634 și ale grinzii 638 sunt în măști. Pentru masa capului 622 sunt 159/205 pixeli în masca acestuia. Fiecare dintre cele cinci ipoteze de linie suplimentară are toate punctele de graf în masca proprie și proprietarul corect în adnotări. Testele inversează traseele, întrerup cerneala, blochează primitivele și introduc o masă concurentă. Am verificat prin SHA-256 că modificările etapelor comune păstrează ieșirile anterioare beam-strip și beam-bay pe toate paginile.

| Indicator V1 | După beam-return | După ledger-pair |
| --- | ---: | ---: |
| Capete principale localizate | 2 215 | 2 217 |
| Tije distincte regăsite | 2 160 | 2 162 |
| Grinzi regăsite | 540 | 541 |
| Linii suplimentare regăsite | 316 | 321 |
| Relații cap–tijă regăsite | 2 184 | 2 186 |
| Relații tijă–grindă regăsite | 1 458 | 1 460 |
| Grupuri complete structural | 256 | 257 |

Nu au apărut localizări false noi în clasele urmărite. Proiecția ritmică admite 49 de grupuri condiționate cu zero erori observate. Rămân 19 perechi în grupuri cu grinzi unde lipsesc atât capul cât și tija, toate în grupuri având cel puțin o altă tijă identificată. Aceste rezultate sunt pentru V1 și nu echivalează cu reconstrucția muzicală integrală.

### Trasee de grindă în cerneala atribuită unui steag

După ledger-pair rulează `sh integral/flag-bundle.sh`. Rezultatele se află în `data/int-results/flag-bundle.json`, `pair-ledger-flag-bundle.json` și `rhythm-flag-bundle.json` în același director. Detectorul citește imaginea cu portative și graful anterior. Doar evaluarea folosește adnotările.

Pe W-33 o singură ipoteză de steag acoperea două trasee cu aceleași tije în aceeași ordine. O masă de cerneală leagă unul dintre trasee de tija cunoscută. Ramurile libere care întâlnesc portativul au o asociere ordonată cu tijele. Păstrăm semnalul inițial în istoric. La tija 536 contactul terminal cu 533 admite și o simplă atingere. Rămân variantele una și două grinzi, fără durată. Adnotarea indică una. Grupul nu intră în totalul strict.

Toate cele trei centre noi sunt în măști. Eșantioanele brute din măști sunt 43/43, 33/33 și 32/33 pentru capete, 101/101, 125/125 și 64/69 pentru tije. Pentru 532 și 533, primitivele au 185/185 și 189/198 eșantioane în mască, iar traseele de graf au 142/146 și 155/155. Fiecare nod de pe ambele trasee este în masca proprie. Nu rezultă o segmentare perfectă pixel cu pixel.

În cele 15 pagini, capetele cresc de la 2 217 la 2 220, tijele de la 2 162 la 2 165 și grinzile de la 541 la 543. Relațiile cap–tijă cresc de la 2 186 la 2 189, cele tijă–grindă de la 1 460 la 1 467. Localizările false rămân 376, 348 și 35. Steagurile false scad de la 125 la 124 și numărătorile greșite de grinzi de la 289 la 288. Perechile complet absente în grupuri cu grinzi scad de la 19 la 16. Rămân 257/471 grupuri complete structural și 49 grupuri admise condiționat în proiecția ritmică, fără erori observate. Testele inversează traseele și ordinea intrărilor, întrerup cerneala și introduc revendicări concurente.

#### Joncțiune comună la extremitatea grupului

Aceeași comandă include și cazul în care două trasee independente pleacă de la contactele unei tije cunoscute și se reunesc. Între ele, fiecare tijă interioară trebuie să aibă propriul drum de cerneală. O muchie cu etichete multiple poate avea eșantioane proprii doar pe unul dintre trasee. Ordinea legăturilor trebuie să coincidă pe ambele trasee și pe portativ. La joncțiunea finală rămân brațe distincte. Toate ramurile atribuite vechiului steag trebuie explicate. Eliminarea pe rând a fiecărei trăsături din semnalul inițial invalidează ipoteza pe W-37.

Pe W-37, cele 19 și 26 de eșantioane ale capetelor, câte 8 ale fiecărei primitive de tijă și cele 112 și 113 ale grinzilor sunt în măștile proprii. Traseele de graf ale grinzilor au 92/92 și 96/96 eșantioane în măști. Grupul are toate cele trei legături cap–tijă și toate cele șase legături tijă–grindă. Atribuirea capetelor separate de tije rămâne o ipoteză. Completitudinea structurală măsoară acordul cu adnotările și nu autorizează o durată.

| V1, 15 pagini | Înainte de flag-bundle | După ambele variante |
| --- | ---: | ---: |
| Capete principale localizate | 2 217 | 2 222 |
| Tije distincte regăsite | 2 162 | 2 167 |
| Grinzi regăsite | 541 | 545 |
| Relații cap–tijă regăsite | 2 186 | 2 191 |
| Relații tijă–grindă regăsite | 1 460 | 1 473 |
| Steaguri false | 125 | 123 |
| Număr greșit de grinzi | 289 | 287 |
| Grupuri complete structural | 257 | 258 |
| Perechi cap–tijă complet absente în grupuri cu grinzi | 19 | 14 |

Localizările false pentru capete, tije și grinzi rămân 376, 348 și 35. Auditul verifică păstrarea asocierilor anterioare pe fiecare pagină. Cele 9 legături cap–tijă greșite și 438 neverificabile rămân în raport. Proiecția ritmică admite aceleași 49 de grupuri condiționate cu zero erori observate. Niciunul dintre cele două grupuri noi nu este folosit pentru a declara o durată. Cele 14 perechi rămase se distribuie pe W-04 (5), W-05 (1), W-33 (2), W-37 (3) și W-47 (3).

### Tijă interioară cu linie suplimentară și grindă deschisă

După flag-bundle rulează `sh integral/flag-cross.sh`. Rapoartele sunt `data/int-results/flag-cross.json`, `pair-ledger-flag-cross.json` și `rhythm-flag-cross.json` în același director.

Pe W-05, un steag candidat includea tija interioară a unui grup. De la rândul exterior al portativului, o ramură duce la o intersecție cu patru brațe. Cele două trasee au eșantioane proprii și numai unul revine la portativ. Atribuim celuilalt rolul posibil de linie suplimentară. La celălalt capăt al tijei, traseul grinzii ajunge prin masa de cerneală la o tijă deja identificată. Verificarea urmărește inclusiv muchia dintre masă și tijă în imaginea cu portative.

Auditul confirmă în măștile corespunzătoare 17/17 eșantioane ale capului 174, 91/91 ale tijei 387, 49/49 ale liniei suplimentare 553 și relația acesteia cu capul. Cele două primitive ale grinzii 490 au 81/81 și 127/137 eșantioane în mască. Traseul efectiv din graf are 151/151. Capul separat de tijă rămâne ipoteză. La extremitatea opusă există două rânduri locale fără cerneală între terminația tijei și grindă, iar tija are deja două capete candidate la extremități opuse. Distanța observată nu este un prag în detector. Adnotările leagă tija 386 de grindă. Motorul lasă această relație deschisă și nu deduce durata.

| V1, 15 pagini | flag-bundle | flag-cross |
| --- | ---: | ---: |
| Capete principale localizate | 2 222 | 2 223 |
| Tije distincte regăsite | 2 167 | 2 168 |
| Grinzi regăsite | 545 | 546 |
| Linii suplimentare regăsite | 321 | 322 |
| Relații cap–tijă regăsite | 2 191 | 2 192 |
| Relații tijă–grindă regăsite | 1 473 | 1 475 |
| Steaguri false | 123 | 122 |
| Număr greșit de grinzi | 287 | 286 |
| Perechi complet absente în grupuri cu grinzi | 14 | 13 |

Localizările false rămân 376 pentru capete, 348 pentru tije, 35 pentru grinzi și 241 pentru linii suplimentare. Rămân 258/471 grupuri complete structural. Aceleași 49 de grupuri condiționate trec auditul ritmic fără erori. Testele inversează traseele, întrerup cerneala și revendică muchiile prin identificatori concurenți. Am verificat prin SHA-256 că toate cele 15 fișiere ale etapei flag-bundle au rămas identice după modificarea codului comun.

### Cap candidat pe o joncțiune între tijă și grindă

După flag-cross rulează `sh integral/beam-junction.sh`. Rapoartele sunt `data/int-results/beam-junction.json`, `pair-ledger-beam-junction.json`, `rhythm-beam-junction.json` și `head-confusions-beam-junction.json` în același director.

Pe W-04, o tijă avea două capete candidate la extremități opuse. Una dintre mase permite continuarea tijei și întâlnește o ramură care revine la tija interioară. Un al doilea traseu independent revine la aceeași tijă și continuă dincolo de ea. Ordinea celor trei tije se verifică pe două rânduri ale portativului. Ramura dintre capetele exterioare are cerneală proprie. Detectorul păstrează în istoric citirea veche, inclusiv capul retras, și marchează grupul drept ipoteză. Contactul grinzii cu a treia tijă și legătura cap–tijă din mijloc sunt separate în imagine. Nu deducem durata.

Evaluarea identifică vechiul cap fals pe grinda 287. Grupul are capetele 74, 75 și 76, cele trei relații cap–tijă și toate cele cinci relații tijă–grindă adnotate. Pentru capul 75 sunt 26/29 eșantioane brute în mască și pentru tija 209 sunt 85/86. Pentru grinzile 288 și 287 sunt 184/190 și 129/129 pe primitive, respectiv 152/152 și 89/91 pe muchiile grafului. Testele inversează traseele și sensul de parcurgere a portativului, mută punctele capetelor în interiorul și în afara maselor, introduc revendicări concurente și întrerup individual cele 26 de muchii ale dovezii.

| V1, 15 pagini | flag-cross | beam-junction |
| --- | ---: | ---: |
| Capete principale localizate | 2 223 | 2 224 |
| Capete false | 376 | 375 |
| Tije distincte regăsite | 2 168 | 2 169 |
| Grinzi regăsite | 546 | 548 |
| Relații cap–tijă regăsite | 2 192 | 2 193 |
| Relații tijă–grindă regăsite | 1 475 | 1 480 |
| Steaguri false | 122 | 121 |
| Număr greșit de grinzi | 286 | 284 |
| Grupuri complete structural | 258 | 259 |
| Perechi complet absente în grupuri cu grinzi | 13 | 12 |

Auditul păstrează toate asocierile corecte anterioare. Rămân 348 de tije false, 35 de grinzi false, 9 relații cap–tijă greșite și 437 neverificabile. Raportul celor 49 de grupuri admise condiționat în auditul ritmic este identic cu etapa anterioară, cu zero erori observate.

Inventarul de evaluare atribuie fiecărui cap fals sursa indicată de evaluator. Din 375 de localizări, 72 cad pe alterații, 69 pe pauze și 22 pe grinzi. Dintre cele de pe grinzi, numai 4 împart o tijă cu un cap corect localizat. Suprapunerea cu o adnotare este un diagnostic și nu determină interpretarea cernelii în motor.

### Diezi interpretați anterior drept capete și tije

După beam-junction rulează `sh integral/grid-cycle.sh`. Rezultatele se află în `data/int-results/grid-cycle.json`, `head-confusions-grid-cycle.json`, `pair-ledger-grid-cycle.json` și `rhythm-grid-cycle.json`. Detectorul primește graful și imaginea cu portative. Adnotările sunt citite numai în evaluare.

Numărarea ramurilor unei componente a fost insuficientă. Pe W-40 aceeași componentă conține un diez și o notă reală. Verificăm dacă tija propusă ocupă o latură a unui circuit cu patru colțuri, cu ramuri exterioare și o atribuire injectivă a laturilor către primitive. Dacă două tije candidate ocupă laturi opuse, verificăm și închiderea printr-o masă de cerneală, inclusiv traseul distinct de revenire la contactul cu portativul. Păstrăm variantele de atribuire și ipotezele anterioare în istoricul conflictelor. O trăsătură de pe margine poate fi comună cu simbolul vecin.

Cele trei ipoteze noi de diez au circuitele complet în măștile de referință, cu 52/52, 81/81 și 65/65 eșantioane. Aceste măsurători privesc cele patru laturi, nu toate ramurile sau întreaga suprafață a simbolurilor. Niciun simbol anterior nu avea eșantioane de muchie în aceleași măști. Adnotările confirmă ordinea 461, 462 din armura 476 și legătura dintre diezul 473 și capul 280 dintr-un acord. Motorul păstrează armura ca fragment cu `complete:null` și `key:null`. Asocierea locală rămâne ipoteză și nu modifică înălțimea ori durata unei note.

| V1, 15 pagini | beam-junction | grid-cycle |
| --- | ---: | ---: |
| Capete false | 375 | 371 |
| Tije false | 348 | 344 |
| Legături cap–tijă neverificabile | 437 | 433 |
| Capete false pe alterații | 72 | 68 |
| Capete false pe pauze | 69 | 69 |
| Fragmente de armură | 9 | 10 |
| Semne în fragmente | 10 | 12 |
| Asocieri locale alterație–cap | 12 | 13 |

Auditul compară asocierile înainte și după pe fiecare pagină. Rămân 2 224 de capete principale, 2 169 de tije, 548 de grinzi, 259/471 grupuri complete structural și 12 perechi complet absente în grupurile cu grinzi. Proiecția ritmică are același raport pentru toate cele 49 de grupuri condiționate, cu zero erori observate. Numărul de relații cap–tijă greșite rămâne 9. Pentru fiecare dintre cele 32 de muchii testate, întreruperea cernelii sau revendicarea de către un simbol concurent retrage ipoteza. Am testat și inversarea traseelor, o masă întreruptă, o bară interpusă, dublarea capului țintă și existența unei alte alterații pe același cap.

### Pauze de optime cu ramură de întoarcere

După grid-cycle rulează `sh integral/rest-hook.sh`. Rezultatele se află în `data/int-results/rest-hook.json`, `head-confusions-rest-hook.json`, `pair-ledger-rest-hook.json` și `rhythm-rest-hook.json`.

Prima ipoteză, bazată pe prezența unei ramuri laterale, includea și note reale. Pe W-21, capul candidat 13 cade pe tija adnotată 195 a notei 47. Retragerea întregii perechi ar fi pierdut o tijă corectă. Detectorul păstrează această pereche nerezolvată.

În stratul de relații căutăm două trasee cu origine în aceeași masă de cerneală. O ramură revine spre începutul portativului și spre rândul anterior. Celălalt traseu ajunge fără bifurcație proprie la terminația opusă. Portativul continuă în ambele sensuri la o intersecție interioară sau la două contacte terminale pe rânduri distincte. Ordinea este definită în cadrul portativului. Nu impunem nicio înclinare a tijei. Pe W-33 o muchie are și eticheta rândului dar numai ramura are eșantioane proprii pe ea. Verificarea urmărește și legătura interioară a ramurii cu masa. Graful și imaginea inițială rămân intacte.

| V1, 15 pagini | grid-cycle | rest-hook |
| --- | ---: | ---: |
| Capete false | 371 | 362 |
| Tije false | 344 | 335 |
| Relații cap–tijă neverificabile | 433 | 424 |
| Capete false pe pauze | 69 | 60 |
| Dintre acestea, pe pauze de optime | 32 | 23 |

Auditul confirmă nouă pauze de optime distincte pe portativele corecte, șase pe W-21, două pe W-33 și una pe W-43. Din eșantioanele traseelor, 565/567 sunt în măști. Din pixelii maselor, 1 033/1 088 sunt în măști. Aceste proporții măsoară suprapunerea dovezilor selectate cu adnotările. Ele nu măsoară acoperirea întregii măști. Cele nouă identificări sunt ipoteze cu durată neatribuită. Păstrăm interpretarea anterioară în istoricul conflictelor.

Testele inversează traseele, introduc revendicări concurente și elimină incidențele portativului din copia de test. Fiecare dintre cele 39 de întreruperi ale cernelii retrage ipoteza asociată. Auditul pe pagini păstrează asocierile corecte existente, inclusiv 2 224 de capete, 2 169 de tije, 548 de grinzi și 259/471 grupuri complete structural. Rămân 9 legături cap–tijă greșite și 16 legături tijă–grindă greșite. Raportul ritmic al celor 49 de grupuri admise condiționat este identic cu cel al etapei grid-cycle, cu zero erori observate. Verificarea este inclusă în script.

### Pauze de pătrime interpretate ca note

După rest-hook rulează `sh integral/rest-turn.sh`. Rezultatele se află în `data/int-results/rest-turn.json`, `head-confusions-rest-turn.json`, `pair-ledger-rest-turn.json` și `rhythm-rest-turn.json`.

În cinci cazuri motorul atribuia două tije unui singur cap. Cele două trasee pleacă din aceeași masă și ating portativul. Ordinea contactelor de-a lungul portativului se inversează la extremități. Folosită singură, această inversare ar elimina și o notă reală pe W-47. Acolo o altă ramură pleacă din terminația superioară. Păstrăm interpretarea inițială când există această ramură concurentă. Ordinea selectează candidați pentru verificare și nu demonstrează singură identitatea muzicală.

În al șaselea caz, pe W-27, motorul citise două note independente. Urmărind traseele din masa comună, întâlnim după al doilea cap presupus o continuare distinctă printr-un rând până la o terminație liberă. Graful trebuie să indice separat continuitatea rândului și a ramurii. Ambele interpretări anterioare se păstrează în istoricul aceleiași ipoteze. O revendicare concurentă asupra oricărei note blochează întreaga schimbare.

| Indicator pe 15 pagini V1 | rest-hook | rest-turn |
|---|---:|---:|
| Capete false | 362 | 355 |
| Tije false | 335 | 323 |
| Relații cap–tijă neverificabile | 424 | 412 |
| Capete false pe pauze | 60 | 53 |
| Dintre acestea, pe pauze de pătrime | 30 | 23 |

Auditul confirmă șase semne distincte pe portativele corecte, două pe W-27 și câte unul pe W-37, W-38, W-40 și W-48. Măștile acoperă 428/428 eșantioane ale traseelor și 722/730 pixeli ai maselor selectate. Nu am măsurat acoperirea întregului semn. Cele șase ipoteze rămân fără durată atribuită. Testele verifică inversarea grafului, 43 de întreruperi ale cernelii pe cele șapte retrageri de capete, ramuri concurente și pierderea continuității la traversare.

Se păstrează 2 224 de capete, 2 169 de tije, 548 de grinzi și 259/471 grupuri complete structural. Rămân 9 legături cap–tijă greșite, 16 legături tijă–grindă greșite și 12 perechi cu ambele componente lipsă în grupurile cu grinzi. Raportul ritmic este identic cu cel din rest-hook, cu zero erori observate în 49 de grupuri admise condiționat. Această verificare nu acoperă întreaga partitură.

### Tijă interioară cu bifurcație la cap

După rest-turn rulează `sh integral/beam-fork.sh`. Rezultatele se află în `data/int-results/beam-fork.json`, `pair-ledger-beam-fork.json` și `rhythm-beam-fork.json`.

În cele 12 perechi absente din grupurile cu grinzi din etapa rest-turn, nicio mască de cap nu are pixeli comuni cu masca tijei. Fiecare grup conține însă cel puțin o altă tijă atribuită. Două perechi de pe W-47 au măști vecine inclusiv pe diagonală. Această observație din adnotări a orientat investigația. Detectorul citește exclusiv graful, relațiile existente și imaginea.

Stratul de relații urmărește o trăsătură liberă care întâlnește grinda între tijele grupului. La fiecare intersecție interioară, graful trebuie să indice separat continuarea rândului și a traseului candidat. La capătul opus grinzii două brațe se termină liber, iar un al treilea ajunge la o bifurcație. Toate trei au un suport comun distinct de traseul tijei. Capul rămâne ipotetic, cu umplere și durată nedeterminate. Această configurație oferă o cale de recuperare și nu este obligatorie pentru alte note.

Prima reprezentare a tijei prin coarda dintre nodurile de joncțiune a eșuat. Nodurile se află în interiorul semnelor la care ajunge tija, iar coarda a trecut pe lângă traseu. Păstrăm ambele noduri în dovada de incidență. Pentru segment folosim extremitățile primitivei originale, orientate după ordinea în care eșantioanele vizitează muchiile terminale.

| Indicator pe 15 pagini V1 | rest-turn | beam-fork |
|---|---:|---:|
| Capete principale găsite | 2 224 | 2 225 |
| Tije găsite | 2 169 | 2 170 |
| Legături cap–tijă corecte | 2 193 | 2 194 |
| Legături tijă–grindă corecte | 1 480 | 1 481 |
| Grupuri complete structural din 471 | 259 | 260 |
| Perechi cu ambele componente absente în grupuri cu grinzi | 12 | 11 |

Pe W-47, centrul capului se află în masca 91 și toate cele 82 de eșantioane ale primitivei sunt în masca tijei 263. Ambele legături sunt confirmate, inclusiv cea cu grinda 431. Unicul caz recuperat nu stabilește generalizarea la alte manuscrise. Rămân 355 de capete false, 323 de tije false, 35 de grinzi false, 9 relații cap–tijă greșite și 16 relații tijă–grindă greșite.

Testele inversează ordinea muchiilor și a eșantioanelor, întrerup cerneala în zece locuri, retrag continuitatea la traversări, introduc revendicări concurente și retrag suportul grinzii. Raportul ritmic al celor 49 de grupuri admise condiționat este identic cu cel din rest-turn, cu zero erori observate. Grupul recuperat nu primește automat o interpretare ritmică.

### Două grinzi cu joncțiuni interioare comune

După beam-fork rulează `sh integral/beam-lens.sh`. Rezultatele se află în `data/int-results/beam-lens.json`, `pair-ledger-beam-lens.json` și `rhythm-beam-lens.json`.

Pe W-47, trei tije erau deja recunoscute. Două nu aveau cap atribuit, iar cea de-a patra tijă și capul ei apăreau ca o singură trăsătură liberă. Două trasee distincte între aceleași joncțiuni interioare continuă separat în ambele direcții. La o extremitate, cele două trasee sunt legate printr-o ramură de la capătul unei tije. La cealaltă, o legătură comună ajunge la tija exterioară. Rețeaua celor patru tije și a celor două grinzi trebuie să fie conexă în cerneală fără a folosi rândul portativului. Separat, un rând continuu trebuie să întâlnească cele patru tije în aceeași ordine. Niciun pixel al portativului nu se elimină.

În stratul de relații atribuim maselor terminale cele două capete exterioare. Pentru noua pereche interioară urmărim capătul liber și ordinea eșantioanelor pe trăsătura comună. Păstrăm interpretarea anterioară în istoricul ipotezei. Durata inițială a notei deja prezente devine nedeterminată odată cu schimbarea numărului de grinzi. Ipoteza nu produce evenimente ritmice.

| Indicator pe 15 pagini V1 | beam-fork | beam-lens |
|---|---:|---:|
| Capete principale găsite | 2 225 | 2 228 |
| Tije găsite | 2 170 | 2 171 |
| Grinzi găsite | 548 | 550 |
| Relații cap–tijă corecte | 2 194 | 2 197 |
| Relații tijă–grindă corecte | 1 481 | 1 489 |
| Număr de grinzi greșit | 284 | 281 |
| Grupuri complete structural din 471 | 260 | 261 |
| Perechi cu ambele componente absente în grupuri cu grinzi | 11 | 10 |

Referința confirmă cele patru capete 10–13, tijele 148–151, grinzile 390 și 391, cele patru relații cap–tijă și toate cele opt relații tijă–grindă. Se păstrează 355 de capete false, 323 de tije false, 35 de grinzi false, 9 relații cap–tijă greșite și 16 relații tijă–grindă greșite. Raportul ritmic al celor 49 de grupuri admise condiționat rămâne identic, cu zero erori observate.

**Limita dovezii.** Structura grupului este confirmată, dar delimitarea pixelilor este parțială. Măștile acoperă 59/59 de eșantioane ale primitivei tijei noi, 25/35 ale primitivei capului și 50/124 respectiv 84/135 ale primitivelor grinzilor. În auditul separat al grafului, muchia 241 este conectată în imagine, dar niciunul dintre cele 59 de eșantioane nu cade în masca grinzii 390. Raportul listează muchiile fără suport în masca proprie sau cu suprapunere în masca celeilalte grinzi în câmpul `unresolved`. Nu putem deduce din această diferență dacă limita provine din adnotare sau din reprezentarea traseului.

Testele inversează traseele și ordinea obiectelor, întrerup cerneala în 26 de locuri, retrag continuitatea la ambele joncțiuni interioare și simulează revendicări concurente asupra maselor, muchiilor și tijelor. Regula a avut o singură potrivire pe V1.

### Cap detașat dincolo de linii suplimentare

După beam-lens rulează `sh integral/ledger-stack.sh`. Rezultatele se află în `data/int-results/ledger-stack.json`, `pair-ledger-ledger-stack.json` și `rhythm-ledger-stack.json`.

O tijă liberă traversează cel puțin un rând cu continuități distincte și ajunge la extremitatea unui grup de grinzi. Dincolo de terminația opusă, cel puțin două trăsături libere ordonate cuprind fiecare atât terminația cât și centrul aceleiași mase în ordinea portativului. O masă concurentă sau o trăsătură deja revendicată blochează atribuirea. Spațiul alb rămâne deschis. În cazul unei singure grinzi compuse cerem două căi fără muchii comune către același capăt de tijă vecină, cu numărul de grinzi susținut și de acea tijă. Nu separăm artificial grinda pe toată lungimea.

| Indicator pe 15 pagini V1 | beam-lens | ledger-stack |
|---|---:|---:|
| Capete principale găsite | 2 228 | 2 230 |
| Tije găsite | 2 171 | 2 173 |
| Linii suplimentare găsite | 322 | 326 |
| Relații cap–tijă corecte | 2 197 | 2 199 |
| Relații tijă–grindă corecte | 1 489 | 1 493 |
| Perechi cu ambele componente absente în grupuri cu grinzi | 10 | 8 |

Pe W-33 se confirmă capul 578, tija 595 (110/116 eșantioane), grinzile 598 și 599 și liniile suplimentare 587 și 589. Din muchia comună cu portativul doar 2/93 eșantioane cad în masca 599. Capul 575 lipsește încă, iar predicția asociată tijei 593 cade pe linia suplimentară 584. Pe W-37 se confirmă capul 459, tija 439 (82/82 eșantioane), grinzile 569 și 570 și liniile 474 și 475. Pentru cele două căi măștile grinzilor acoperă 39/42 respectiv 46/59 eșantioane. Mai lipsește relația 500–442, iar cele două grinzi rămân reprezentate împreună.

Niciun grup nou complet structural. Rămân 261/471. Ipotezele păstrează umplerea și durata deschise. Raportul ritmic al celor 49 de grupuri admise condiționat este identic, cu zero erori observate. Numerele de detecții false pentru capete, tije, grinzi și linii suplimentare rămân 355, 323, 35 și 241. Cele 21 de întreruperi ale cernelii retrag ipotezele aferente. Testele simulează și dublarea masei, pierderea continuității la traversare, revendicări concurente și inversarea traseelor.

### Cap atribuit unei linii suplimentare

După ledger-stack rulează `sh integral/ledger-shift.sh`. Rezultatele se află în `data/int-results/ledger-shift.json`, `pair-ledger-ledger-shift.json` și `rhythm-ledger-shift.json`.

Pe W-33, coordonatele capului candidat 159 provin exact din media punctelor trăsăturii izolate 1727. Egalitatea identifică sursa predicției anterioare. Nu clasificăm simbolul după această medie. În stratul de relații verificăm calea unică dintre extremitățile tijei, poziția ei între alte două tije legate de aceleași grinzi și ordinea capătului liber al notei, a trăsăturii izolate și a unei singure mase candidate. Trăsătura cuprinde atât terminația tijei cât și centrul masei în ordinea portativului. Două brațe opuse ale masei susțin o a doua linie suplimentară, cu două ramuri independente de o parte și de alta. Configurația propune o interpretare alternativă. Absența ei nu exclude alte forme de scriere.

Auditul pe 15 pagini confirmă capul 575 pe tija 593. Cele 26 de eșantioane ale liniei 584 și cele 10 eșantioane ale brațelor liniei 583 sunt în măștile respective. Pentru linia 583 raportăm brațele observate, fără să umplem artificial intervalul comun cu masa. Grupul devine complet structural. Masca grinzii 599 rămâne parțială la contactul descris în etapa anterioară.

| Indicator V1 | ledger-stack | ledger-shift |
|---|---:|---:|
| Capete principale găsite | 2 230 | 2 231 |
| Capete false | 355 | 354 |
| Relații cap–tijă corecte | 2 199 | 2 200 |
| Relații cap–tijă neverificabile | 412 | 411 |
| Linii suplimentare găsite | 326 | 328 |
| Grupuri complete structural din 471 | 261 | 262 |

Păstrăm în istoricul ipotezei obiectul și relația inițială, inclusiv poziția și durata vechiului cap. Noua interpretare lasă deschise poziția muzicală, umplerea și durata. Auditul verifică restaurarea exactă a intrării, păstrarea asocierilor anterioare corecte și raportul identic al celor 49 de grupuri ritmice admise condiționat, cu zero erori observate. Se păstrează cele 9 legături cap–tijă greșite și 241 de linii suplimentare false. Testele acoperă 11 întreruperi ale cernelii, pierderea sursei predicției, un traseu suplimentar al tijei, dublarea masei și o alterație concurentă. Pe V1 regula are o singură potrivire.

### Circuite succesive în grinda compusă

După ledger-shift rulează `sh integral/beam-cycles.sh`. Rezultatele se află în `data/int-results/beam-cycles.json`, `pair-ledger-beam-cycles.json` și `rhythm-beam-cycles.json`.

Pe W-37 am pornit de la perechea de căi a etapei ledger-stack. Între terminațiile exterioare identificăm nodurile obligatorii, comune tuturor căilor simple. Între fiecare două noduri obligatorii consecutive cerem o singură pereche de căi fără muchii sau noduri interioare comune. Sensul circuitului ordonează cele două căi. Nu folosim mărimea ariei. Fiecare tijă trebuie să atingă ambele trasee în aceeași ordine, direct sau printr-o unică muchie de legătură. O tijă atinge un traseu prin muchia 1801. Ipoteza inițială că ambele contacte ar trebui să fie chiar același nod respingea grupul.

La extremitatea opusă, tija aparentă 53 aparține unei componente separate formate dintr-o buclă și două ramuri libere. Coordonatele vechiului cap identifică bucla. Traseul real al tijei 131 traversează un rând comun cu tija vecină. Reatribuim capul numai dacă ordinea față de această pereche de tije admite un singur candidat. Păstrăm explicit spațiul alb și istoricul conflictului. Toate cele 22 de eșantioane ale componentei retrase sunt în masca 500. Legătura nouă este 500–442.

| Indicator pe 15 pagini V1 | ledger-shift | beam-cycles |
|---|---:|---:|
| Tije false | 323 | 322 |
| Legături cap–tijă corecte | 2 200 | 2 201 |
| Legături cap–tijă neverificabile | 411 | 410 |
| Număr de grinzi greșit | 281 | 280 |
| Grupuri complete structural din 471 | 262 | 263 |

Cele două grinzi 569 și 570 figurau deja în acoperirea celor 550 de grinzi, printr-o singură predicție. Acum fiecare are propria predicție și propriul traseu. Suprapunerea muchiilor cu măștile corespunzătoare este de 115/128 și 131/140 eșantioane. Patru eșantioane ale primului traseu ating și referința celeilalte grinzi. Primitivele 104, 876, 882 și 889 rămân rezervate în dovada comună. Nu am demonstrat o separare pixel cu pixel. Poziția muzicală, umplerea și durata capului reatribuit rămân deschise.

Auditul păstrează cele 1 493 de relații tijă–grindă corecte, 16 greșite și 9 legături cap–tijă greșite. Raportul ritmic al celor 49 de grupuri admise condiționat este identic, cu zero erori observate. Testele acoperă 19 întreruperi ale cernelii, revendicări concurente, inversarea traseelor și circuite sintetice rotite sau deformate. O a treia cale independentă blochează separarea. Regula completă a avut o singură potrivire pe V1.

### Separarea grinzilor cu trasee proprii între tije

După beam-cycles rulează `sh integral/beam-carriers.sh`. Rezultatele se află în `data/int-results/beam-carriers.json`, `pair-ledger-beam-carriers.json` și `rhythm-beam-carriers.json`.

După etapa precedentă, pe V1 existau 19 predicții de grindă asociate fiecare la două grinzi de referință. Am extins verificarea circuitelor la grupurile cu capete deja asociate. Fiecare pereche de tije consecutive trebuie să aibă eșantioane proprii din aceeași primitivă pe traseul respectiv. Dacă o muchie aparține și portativului, ea trebuie să aibă eșantioane ale primitivei grinzii. Nu eliminăm portativul. Prelungirile libere și legăturile dintre tije și grinzi rămân separate în dovadă.

Prima verificare a respins muchia 2015 pe W-48. Aceasta duce până la grinda 297, dar niciunul dintre cele 14 eșantioane ale ei nu cade în masca grinzii. Delimităm acum traseul între prima și ultima muchie cu eșantioane ale primitivei proprii. O porțiune terminală fără astfel de eșantioane trebuie să atingă direct o terminație de tijă. Auditul include aceste porțiuni în câmpul `connectors`, separat de muchiile atribuite grinzii. Fiecare muchie atribuită a fost verificată în masca proprie.

| Pagină | Grindă | Eșantioane ale traseului în mască | Eșantioane ale primitivei în mască |
|---|---:|---:|---:|
| W-07 | 420 | 186/186 | 253/253 |
| W-07 | 421 | 180/180 | 231/231 |
| W-48 | 296 | 31/31 | 50/50 |
| W-48 | 297 | 26/29 | 29/30 |

Niciunul dintre cele 426 de eșantioane ale traseelor delimitate nu cade în masca celeilalte grinzi. Proporția măsoară localizarea eșantioanelor selectate, nu acoperirea întregii măști. Pe W-48, tija internă 151 este atribuită portativului 4, iar capul său portativului 5. Referința confirmă portativul 5 pentru ambele capete din grup. Păstrăm semnalul de contradicție. Testul structural verifică nodurile și relațiile dintre capete, tije și grinzi. El nu validează înălțimea sau ritmul.

Auditul pe toate cele 15 pagini trece de la 263 la 265 de grupuri complete structural din 471. Acoperirea rămâne la 550 de grinzi și 1 493 de legături tijă–grindă. Cele patru grinzi erau deja incluse în aceste numere. Numărul de predicții asociate fiecare la două referințe scade de la 19 la 17. Nu apar detecții false noi. Raportul ritmic al celor 49 de grupuri admise condiționat rămâne identic, cu zero erori observate. Testele acoperă 16 întreruperi ale cernelii, revendicări concurente, pierderea eșantioanelor proprii, o terminație absentă, o cale suplimentară și inversarea traseelor.

### Grindă parțială și prelungiri ale tijelor

După beam-carriers rulează `sh integral/beam-continuation.sh`. Rezultatele se află în `data/int-results/beam-continuation.json`, `pair-ledger-beam-continuation.json` și `rhythm-beam-continuation.json`.

O primitivă principală formează un lanț continuu prin terminațiile tijelor, în ordinea portativului. Urmărim separat traseul rămas, fără să îi atribuim muchiile susținute deja de tije. La contactele indirecte cerem o cale unică pe muchiile tijei respective, cu cerneală proprie la nodul de contact. O muchie comună cu portativul nu poate servi singură drept prelungire. Pentru o ramură parțială verificăm capătul liber între cele două tije și continuitatea rândului prin ambele noduri ale ocolului aparent.

Pe W-01, muchia 288 părea să lege a doua grindă de ambele tije. Perechile de ramuri o continuă pe rândul portativului în ambele sensuri, fără eșantioane proprii ale tijei pe această muchie. Ramura liberă ajunge la o singură tijă. Grinda 289 leagă tijele 180 și 181, iar 290 este atașată doar tijei 181. Durata anterioară a capului 46 rămâne în istoric. Interpretarea curentă o lasă deschisă.

Pe W-47, ambele grinzi se leagă de toate cele patru tije. Un test negativ a arătat că dispariția primitivei 490 permitea reclasificarea muchiei 1049 ca prelungire a tijei. Cerința de eșantioane proprii ale tijei la nodul de contact indirect elimină această interpretare. Primitivele 838 și 887 rămân rezervate în dovada comună.

| Pagină | Grindă | Eșantioane ale grafului în mască | Eșantioane ale primitivelor în mască |
|---|---:|---:|---:|
| W-01 | 289 | 61/64 | 80/80 |
| W-01 | 290 | 35/38 | 44/44 |
| W-47 | 423 | 120/121 | 159/159 |
| W-47 | 424 | 128/128 | 113/119 |

Niciun eșantion dintre cele raportate pentru o grindă nu cade în masca celeilalte. Aceasta nu demonstrează acoperirea întregii măști. Pe toate cele 15 pagini V1 avem 267/471 grupuri complete structural față de 265/471 anterior. Predicțiile care reunesc câte două grinzi scad de la 17 la 15. Referințele erau deja incluse în cele 550 de grinzi găsite și în cele 1 493 de relații tijă–grindă recuperate. Numerele de detecții false și relații greșite rămân neschimbate. Auditul ritmic păstrează raportul celor 49 de grupuri admise condiționat, cu zero erori observate. Testele acoperă 20 de întreruperi ale cernelii, pierderea primitivelor, revendicări concurente, dispariția etichetelor de portativ, pierderea capătului liber și inversarea traseelor.

### Două grinzi și o tijă în aceeași masă terminală

După beam-continuation rulează `sh integral/beam-terminal-mass.sh`. Rezultatele se află în `data/int-results/beam-terminal-mass.json`, `pair-ledger-beam-terminal-mass.json` și `rhythm-beam-terminal-mass.json`.

Prima lectură a grafului pe W-07 sugera două capete de grindă detașate de ultima tijă. În ambele grupuri cele trei terminații sunt noduri distincte ale aceleiași mase. Verificarea urmărește conectivitatea în raster folosind intervalele de pixeli ale masei, muchiile interne și capetele traseelor. Pe masa 104, omiterea muchiilor interne pierdea conexiunea. Dovada locală se verifică separat de rândul de portativ care leagă tijele vecine.

Fiecare grindă are propriul traseu între tije. La contactele comune cu un rând, perechile de ramuri din graf pot demonstra traversarea. Muchia 2140 rămâne un caz distinct. Este etichetată cu ambele primitive de grindă, dar eșantioanele proprii sunt ale rândului. Atribuirea către tija internă 157 este stocată ca ipoteză `shared-row`. Nicio durată nouă nu rezultă din acest contact.

| Grup W-07 | Eșantioane ale grafului în măștile grinzilor | Eșantioane ale primitivelor în măști |
|---|---:|---:|
| 438 și 437 | 160/160 și 157/157 | 145/145 și 138/138 |
| 428 și 429 | 145/145 și 146/146 | 155/155 și 171/171 |

Toate cele 608 eșantioane ale traseelor delimitate se află în propria mască. Această verificare nu include prelungirile tijelor sau întreaga masă terminală.

| Apartenența pixelilor din masele terminale | Tija 315 | Tija 281 |
|---|---:|---:|
| Numai tijă | 16 | 17 |
| Numai o grindă | 107 | 0 |
| Tijă și exact o grindă | 129 | 136 |
| Tijă și ambele grinzi | 0 | 7 |
| Niciuna dintre cele trei măști | 9 | 0 |
| Total fără dublare | 261 | 160 |

Din 421 de pixeli, 272 aparțin simultan tijei și cel puțin unei grinzi. Pe al doilea grup, șapte aparțin tuturor celor trei semne. Măștile de referință sunt citite exclusiv în audit. Detectorul păstrează masa comună fără să împartă pixelii între proprietari exclusivi.

Rezultatul pe 15 pagini V1 crește de la 267 la 269 de grupuri complete structural din 471. Rămân 13 predicții care reunesc câte două grinzi. Nu se modifică acoperirea celor 550 de grinzi, cele 1 493 de relații tijă–grindă, erorile de numărare sau detecțiile false. Raportul celor 49 de grupuri ritmice admise condiționat rămâne identic, cu zero erori observate. Testele inversează traseele, întrerup cerneala în 43 de locuri și retrag separat apartenența la masă, etichetele rândului comun și eșantioanele primitivei.

### Ce s-ar întâmpla dacă am copia legăturile pe ambele grinzi?

După etapa terminală, `node integral/beam-membership-audit.js` compară pe V1 legăturile fiecărei predicții multiple cu cele deduse separat din fiecare grindă de referință. Compară cu multiplicitate atât tijele, cât și perechile cap–tijă. O tijă fără corespondent este marcată cu `null`.

* La 6 din 13, legăturile locale ar corespunde ambelor grinzi (W‑07 grupurile 16 și 17, W‑47 grupurile 2, 7, 18 și 26). Existența traseelor distincte rămâne de demonstrat din cerneală.
* La W‑07 grupul 0, tijele corespund, dar lipsește o legătură cu un cap.
* La celelalte 6, chiar mulțimile de tije diferă față de cel puțin o referință. La W‑47 grupul 24, tija 344 apare în plus pe ambele grinzi, deși eșantioanele celor două primitive cad integral în măștile respective.

Acest diagnostic local nu validează întreaga componentă și nu furnizează date detectorului.

### Două trasee complete și o grindă suplimentară pe o parte din grup

Rulare după etapa terminală cu `sh integral/beam-rungs.sh`, apoi `node integral/beam-membership-audit.js --beam-rungs`.

În două grupuri W‑07, tija centrală se termină la prima grindă și o muchie continuă până la a doua. Cele două trasee disjuncte vizitează aceleași tije în aceeași ordine. La o extremitate, cele două capete libere ale tijei și grinzii se întâlnesc într-o masă cu exact acele două noduri. Verificarea parcurge pixelii masei și nodurilor în imaginea originală. Unicitatea legăturilor este o condiție pentru acceptarea acestei dovezi locale. Un nod suplimentar lasă cazul nerezolvat. Grinda suplimentară deja prezentă rămâne legată doar de cele două tije inițiale.

Pe cele 15 pagini, 269 → 271 grupuri complete structural din 471. Cele patru trasee au 502/502 eșantioane în măștile corespondente și zero în masca pereche. Primitivele brute au 636/637, cu o excepție la grinda 441. Cele 17 întreruperi ale cernelii resping propunerea corespunzătoare. Rămân 11 predicții multiple, dintre care patru au legăturile locale exacte. Acoperirea grinzilor și a relațiilor, precum și erorile existente sunt neschimbate. Duratele rămân ipoteze. Raportul ritmic al celor 49 de grupuri condiționale este identic, cu zero erori observate.

### Două grinzi cu noduri comune și o ramură pe rândul portativului

După etapa precedentă se rulează `sh integral/beam-shared-span.sh` și `node integral/beam-membership-audit.js --beam-shared-span`.

În grupul W‑47, două grinzi trec prin aceleași două noduri. La fiecare trecere, graful păstrează individual perechile de muchii ale celor două trasee. Fragmentele unei grinzi se reunesc pe muchia eșantionată în comun. La extremitate, cele două trasee și tija ajung în aceeași masă conectată. Din 188 de pixeli ai masei, 37 sunt comuni tijei și uneia dintre grinzi, iar 37 sunt în afara celor trei măști. Niciun pixel al masei nu aparține ramurii scurte.

Cele două tije vecine cu un conflict între numărătoarea din cerneală și schelet sunt legate printr-o primitivă de portativ cu două căi care închid o față. O etichetă de tijă pe o muchie a rândului nu dovedește incidența. Motorul cere eșantioane ale tijei la capătul corespunzător. Rândul este păstrat. Coexistența grinzii cu rândul rămâne ipotetică, la fel și durata.

Pe V1, grupurile complete structural cresc de la 271 la 272 din 471, grinzile acoperite de la 550 la 551 din 703, iar relațiile tijă–grindă de la 1 493 la 1 495 din 1 902. Cele 35 de grinzi false, 16 relații greșite, 93 neverificabile și 280 de numărători greșite rămân neschimbate. Rămân 10 predicții multiple. Raportul ritmic condiționat rămâne identic, cu zero erori observate.

Toate cele 550 de eșantioane brute ale primitivelor sunt în măștile corespunzătoare. Pe muchiile grafului acoperirea este 233/235, 233/234 și 50/69. Cele 22 de eșantioane din afara măștilor rămân delimitate ca diferență între traseu și adnotare. Nu s-a demonstrat o segmentare identică pixel cu pixel. Testul retrage pe rând cerneala în 19 locuri, continuitatea nodurilor comune, apartenența la masă și numărătorile suplimentare. Propunerea trebuie să dispară în fiecare caz.

### Revenire pe portativ la ultima tijă

După etapa precedentă se rulează `sh integral/beam-row-end.sh` și `node integral/beam-membership-audit.js --beam-row-end`. Lista din `beam-stages.js` stabilește aceeași succesiune de directoare pentru detector, teste și audit.

Pe W‑47, o primitivă ajunge la toate terminațiile în ordine. A doua se continuă pe un rând al portativului și se întoarce la tija extremă. Două perechi de muchii au aceleași extremități. Dovada păstrează alternativele, fără a revendica exclusiv cerneala rândului. Atribuirea tijei 96 la portativul 5 sau 6 rămâne deschisă. Auditul verifică păstrarea stării inițiale, inclusiv alternativa de portativ. O subdivizare a muchiei de pe rând nu schimbă contactele. Cele 15 întreruperi, eliminarea continuității, a etichetei de rând sau a alternativei de portativ retrag propunerea.

Pe 15 pagini V1, grupurile complete structural cresc de la 272 la 273 din 471. Rămân nouă predicții multiple. Acoperirea grinzilor și relațiilor, detecțiile false și raportul ritmic sunt neschimbate. Eșantioanele din măștile corespunzătoare sunt 157/157 și 166/180 pe graf, respectiv 164/174 și 189/189 pe primitive. Zece eșantioane ale celui de-al doilea traseu ating și masca primei grinzi.

Auditul de apartenență inventariază acum toate grinzile din componenta de referință. În grupurile 7 și 18 pe W‑47, cele două referințe principale au contacte corecte, dar fiecare grup conține și o grindă acoperită vizual fără niciuna dintre cele patru relații așteptate. Primitivele 215 și 157 au 117/117 și 187/187 eșantioane în acele măști. În grupul 18 sunt greșite și patru numărători. Acoperirea măștii nu demonstrează apartenența la tije.

### Trei trasee cu o ramură pe tije consecutive

După etapa de revenire pe portativ se rulează `sh integral/beam-nested.sh`. În grupul 18 de pe W‑47, două trasee leagă toate cele șase tije. Două primitive ale celui de-al doilea traseu au muchii comune. Al treilea traseu atinge patru tije consecutive. Motorul verifică ordinea, legăturile unice pe tijă și continuitatea în cerneală. La bifurcație, ramura lăsată în afara traseului trebuie explicată printr-o legătură cu tija.

Grupuri complete structural 273 → 274 din 471. Relații tijă–grindă 1 495 → 1 499 din 1 902. Acoperirea celor 551 de grinzi rămâne identică. Cele patru numărători principale trec de la două la trei. Evaluatorul le considera deja ambigue cu răspunsul corect printre alternative. Cele 280 de numărători greșite din clasificarea evaluatorului rămân neschimbate. Duratele afectate sunt retrase explicit, iar raportul ritmic condiționat rămâne identic. Pe graf, 762/769 eșantioane cad în măștile respective. Toate cele 31 de întreruperi testate retrag propunerea.

### Ramura interioară și contactele în imaginea originală

Rulare după etapa precedentă cu `sh integral/beam-inner.sh`, apoi `node integral/beam-contact-audit.js --beam-inner`.

În grupul 7, ramura are contacte în ordine cu trei tije și intră într-o masă cu o singură terminație liberă de tijă. Motorul extrage ramura separat, păstrează predicția comună a celor două grinzi exterioare și nu schimbă numărătorile. Sunt recuperate toate cele patru relații ale grinzii 403. Toate cele 117 eșantioane ale primitivei apar în masca ei. Cele zece întreruperi retrag propunerea. Grupul rămâne incomplet. Verificarea ritmică semnalează acum explicit diferența dintre numărul de obiecte și numărul grinzilor din grup. Niciun eveniment ritmic nou nu este afirmat, iar raportul celor 49 de grupuri admise condiționat este identic.

După ambele etape, relațiile tijă–grindă cresc de la 1 495 la 1 503 din 1 902. Rămân 16 relații greșite și 93 neverificabile. Acoperirea este 551/703 grinzi cu 35 de detecții false și 274/471 grupuri complete structural. Opt predicții reunesc încă mai multe grinzi.

Auditul exclusiv de referință intersectează măștile adnotate cu imaginea originală și compară perechile derivate din capetele comune, o singură dată pe pereche.

| Contact în măștile perechii | Recuperate | Lipsă |
|---|---:|---:|
| Cel puțin un pixel comun | 1 229 | 250 |
| Vecinătate inclusiv diagonală, fără suprapunere | 98 | 21 |
| Fără contact direct | 176 | 128 |

La grinda 405 există un pixel comun cu tija 171, în ciuda întreruperii din schelet la prima tijă. În schimb, cu tijele 175 și 177 nu există nici contact direct în măști. Această constatare nu exclude o conexiune prin cerneală atribuită unui alt semn. Detectorul nu citește măștile.

### Contacte suplimentare pe o grindă deja atribuită

După ramura interioară, `sh integral/beam-extra-contacts.sh` rulează detectorul, testele și auditul pe V1. În grupuri cu două grinzi, una deja legată de toate tijele, motorul caută pe a doua un drum unic prin terminațiile tijelor, în ordinea lor. Muchiile cu aceleași extremități se verifică împreună. Fiecare interval trebuie să păstreze eșantioane ale primitivei, iar nodurile interioare trebuie să confirme continuarea. La o terminație liberă, o masă comună celor două grinzi și tijei poate demonstra incidența. Lipsa unui contact la extremitate rămâne explicită.

Pe W‑01, grinda 300 recuperează tijele 199 și 198, inclusiv contactul prin masă. Pe W‑33, grinda 390 recuperează tija 385, fără a adăuga vreun cap. Tija 388 rămâne nerezolvată pentru această grindă. Scorul structural trece de la 274 la 275/471, iar relațiile tijă–grindă de la 1 503 la 1 506/1 902. Se păstrează cele 16 relații greșite, 93 neverificabile, 551 de grinzi acoperite și 35 false. Cele 22 de întreruperi retrag propunerile corespunzătoare. Raportul ritmic al celor 49 de grupuri condiționale rămâne identic, cu zero erori observate.

Dintre cele 128 de perechi lipsă fără contact direct, una este recuperată prin masa comună. Din 127 rămase, în 73 lipsește atribuirea grinzii, în 2 cea a tijei, în 6 ambele. În 10 cazuri cele două obiecte sunt în același grup, iar în 36 nu apar împreună într-un grup. Atribuirile folosesc corespondențele evaluatorului, distincte de acoperirea unei măști.

### Limita adnotărilor cu mai multe tije

Auditul compară și conexiunea dintre pixelii exclusivi ai celor două semne, în reuniunea măștilor intersectate cu imaginea originală. În 17 dintre cele 1 479 de perechi cu pixeli comuni nu există un asemenea drum. Dintre cele 17, motorul are 12 relații și îi lipsesc 5. Rezultatul local nu exclude conectarea printr-un al treilea semn.

Pe W‑46, șase capete au fiecare câte două tije și două grinzi. Evaluatorul derivă toate cele 24 de combinații prin capul comun. Cele 11 cu drum fizic în măști sunt deja recuperate. Douăsprezece nu au nici contact direct. La perechea 433–526, șapte pixeli sunt comuni, dar izolați de partea exclusivă a grinzii. Nu există dovadă că toate combinațiile sunt intenționate muzical. Scorul oficial păstrează toate cele 24 de perechi. Nicio legătură nu este impusă din această analiză.

### Trasee deschise cu o tijă disputată

`sh integral/beam-open-chain.sh` pornește de la etapa contactelor suplimentare. Motorul verifică un lanț continuu de cerneală cu terminații în ordine și treceri confirmate la nodurile interioare. O singură tijă disputată poate explica nodul rămas, fie prin capătul atribuit anterior unui cap, fie printr-o masă comună la extremitate. Nu se inventează o direcție sau o durată. Numărătoarea anterioară rămâne alternativă.

Pe W‑05 și W‑46 se recuperează două grinzi cu toate cele 397 de eșantioane brute în măștile corespunzătoare. Pe V1, acoperirea crește de la 551 la 553 din 703 și relațiile tijă–grindă de la 1 506 la 1 513 din 1 902. Cele șapte numărători trec din categoria greșită în categoria ambiguă cu adevărul printre opțiuni. Rămân 273 numărători greșite, 35 de grinzi false, 16 relații greșite și 93 neverificabile. Grupurile rămân la 275/471 deoarece lipsesc două capete. Cele 15 întreruperi retrag propunerile. Raportul ritmic condiționat rămâne identic.

### Capătul opus grinzii

`sh integral/beam-opposite.sh` pornește după etapa traseelor deschise. Detectorul citește imaginea integrală și graful. Nu folosește adnotările sau identificatorii de pagină. Proba de asociere rămâne în semnal, împreună cu starea anterioară.

* Pe W‑46, tija nedecisă are două mase terminale. Prima se leagă de grindă. Cealaltă are o singură ramură în afara trecerii confirmate a rândului de portativ. Centrul acestei mase localizează capul 174 pe tija 404.
* Pe W‑05, grinda și portativul delimitează un contur comun la un cap propus ca gol. La capătul opus, o ramură de la intersecția tijei cu portativul are aceeași primitivă ca o trăsătură izolată. Graful marchează o întrerupere. Motorul păstrează golul, localizează ipotetic capul 11 pe tija 221 și păstrează interpretarea inițială în istoric. Atribuirea nu dovedește o continuitate fizică prin hârtia albă.

În ambele cazuri, auditul confirmă că centrul este în masca de referință, că tija corespunde și că întreaga componentă este completă structural. Umplerea, sensul și durata rămân neafirmate. Numărul de grupuri complete trece de la 275 la 277/471. Cele 14 întreruperi de cerneală retrag propunerile. Testele verifică inversarea traseelor, revendicarea muchiilor de un alt simbol, retragerea continuității prin masă și eliminarea dovezilor despre gol sau contur.

Față de etapa contactelor suplimentare, pe cele 15 pagini V1, capetele principale localizate cresc de la 2 231 la 2 233/2 542, localizările false scad de la 354 la 353, iar legăturile cap–tijă cresc de la 2 201 la 2 203/2 540. Rămân nouă legături cap–tijă greșite. Ambele etape păstrează raportul ritmic al celor 49 de grupuri condiționale, cu zero erori observate. Numărul de grupuri complete structural nu măsoară identitatea partiturii digitale.

### Traseu comun cu portativul și ramuri libere

După etapa `beam-opposite`, se rulează în ordine `sh integral/beam-through-head.sh` și `sh integral/beam-dot-hooks.sh`. Verificarea folosește exclusiv cele 15 pagini V1. Adnotările sunt citite la evaluare, separat de detectoare.

Pe W‑43 ambele extremități ale grupului au o ramură care împarte un traseu cu același rând de portativ între două joncțiuni. La o extremitate, masa interpretată anterior drept cap se află la grinda comună. La cealaltă, capătul tijei este separat de grindă. Păstrăm ambele extremități fizice și marcăm legătura ca ipoteză. Cele două asocieri vechi de linii suplimentare rămân doar în istoricul reversibil. Auditul confirmă că amândouă erau false. Din grinda comună, 386/400 eșantioane sunt în mască.

Două ramuri libere se termină în intervalul dintre tije, una la o joncțiune și una printr-o masă comună. Toate cele 20 și 23 de eșantioane intră în măștile respective. Punctele candidate au 35 și 40 de pixeli în măștile legate de capetele precedente. Al doilea era deja recunoscut. Auditul reface starea anterioară din istoric și verifică asocierile precedente pe fiecare pagină. Testele inversează traseele și verifică retragerea propunerilor la 24 de întreruperi ale dovezilor.

| V1 | Înainte | După |
|---|---:|---:|
| Grupuri complete structural din 471 | 277 | 278 |
| Capete principale din 2 542 | 2 233 | 2 235 |
| Localizări false ale capetelor | 353 | 352 |
| Relații cap–tijă din 2 540 | 2 203 | 2 205 |
| Grinzi din 703 | 553 | 556 |
| Relații tijă–grindă din 1 902 | 1 513 | 1 519 |
| Puncte din 212 | 119 | 120 |
| Număr de grinzi incompatibil cu referința | 273 | 269 |

Au rămas 9 relații cap–tijă greșite, 16 relații tijă–grindă greșite, 35 de grinzi false și 26 de puncte false. Cele patru corecții ale numărului de grinzi sunt alternative compatibile cu referința. Raportul ritmic anterior rămâne identic pentru cele 49 de grupuri condiționale, cu zero erori observate.

La acceptarea grinzii primare, presupunând capete pline, o singură voce și subdiviziuni obișnuite fără alți modificatori, fiecare pereche admite sumele 3, 4, 4 și 5 în șaisprezecimi. Chiar și o sumă impusă de patru ar permite două lecturi. Fișierul generat `data/int-results/readings-beam-dot-hooks.json` păstrează variantele separat. Grupul nu emite evenimente ritmice.

### Contact într-un nod și traversare

`node integral/ink-route-audit.js` verifică un index experimental al cernelii după etapa de mai sus. Când ramurile asociate unei primitive nu formează un drum simplu, indexul păstrează separat contactele susținute exclusiv de eșantioane dintr-un singur nod. Acceptă un traseu candidat numai dacă ramurile rămase formează un drum continuu pe imagine, care include fiecare nod de contact. Graful inițial rămâne intact.

Pe V1 rezultă 1 068 de trasee de cerneală identice la inversarea reprezentării. Dintre cele opt perechi lipsă în grupuri cu grinzi, trei au trasee care se suprapun măștilor de tijă cu 82/82, 95/95 și 115/116 eșantioane. Două trasee se suprapun grinzilor cu 167/168 și 191/191. Există și contacte de numai 1/95 la două alte grinzi. De aceea `touchingMasks` numără numai intersecții brute. Niciunul dintre aceste trasee nu adaugă automat simboluri sau relații la scor.

### Circuit între două grinzi și o tijă recuperată

`sh integral/beam-route-cycle.sh` pornește după `beam-dot-hooks`. Indexul de cerneală separă două situații la o intersecție cu portativul. O ramură atinge nodul, iar traseul tijei continuă prin el. Două trasee distincte închid un circuit cu extremitatea unei tije cunoscute. Un segment al circuitului aparține și portativului. Toate ramurile rămân în graf.

În proba inițială, ascunderea extremității unei tije permitea selectarea unei alte tije peste o notă intermediară. Detectorul verifică acum separat ordinea capetelor și a tijelor. Proba retrage propunerea, la fel ca întreruperea fiecăreia dintre cele zece urme testate. Inversarea traseelor păstrează rezultatul.

Pe W‑04, centrul capului nou intră în masca 128, iar tija corespunde referinței 262. Grinzile 299 și 300 au 173/173 și 73/73 de eșantioane în măștile lor. Capul este separat de tijă, iar grinda principală se termină înainte de tija exterioară. Ambele contacte sunt ipoteze explicite. Varianta de steag se păstrează. Grupul nu emite durate.

| V1 | Înainte | După |
|---|---:|---:|
| Grupuri complete structural din 471 | 278 | 279 |
| Perechi lipsă integral în grupuri cu grinzi | 8 | 7 |
| Capete principale din 2 542 | 2 235 | 2 236 |
| Tije din 2 337 | 2 173 | 2 174 |
| Grinzi din 703 | 556 | 558 |
| Relații cap–tijă din 2 540 | 2 205 | 2 206 |
| Relații tijă–grindă din 1 902 | 1 519 | 1 524 |
| Număr de grinzi incompatibil cu referința | 269 | 267 |

Rămân 352 de capete, 322 de tije și 35 de grinzi localizate fals. Relațiile greșite rămân 9 cap–tijă și 16 tijă–grindă. Cele două numărători recuperate sunt ambigue. Auditul compară asocierile precedente pe fiecare pagină și reface graful anterior din istoricul modificărilor. Rezultatele ritmice condiționale rămân identice pentru 49 de grupuri, fără erori observate. Etapa este implementată în fluxul experimental `integral`.

### Două grinzi cu aceeași ordine a tijelor

După etapa `beam-route-cycle` se rulează `sh integral/beam-ladder.sh`. Detectorul pornește de la o tijă a cărei masă terminală a fost interpretată drept cap. Verifică dacă masa unește două trasee de grindă și dacă legăturile dintre trasee au aceeași ordine pe ambele. Urmărește separat ieșirile prin portativ. Un cap în formă de ramură a fost interpretat inițial drept tijă. Eliberarea acestei ramuri și reatribuirea tijei se fac împreună pentru întregul grup. O a doua atribuire posibilă a maselor retrage propunerea.

Pe W‑37, cele patru centre cad în măștile 395, 394, 393 și 524. Fiecare are tija corespunzătoare și legăturile cu ambele grinzi. Tija 518 și capul 393 erau deja localizate separat. La capul 393, centrul anterior se afla în afara măștii, deși evaluatorul îl acceptase. Centrul ramurii este în mască. Grinda 551 are 208 din 244 de eșantioane în mască, iar grinda 552 are 191 din 191. Grupul este complet în sensul relațiilor adnotate. Cele patru contacte cap–tijă sunt fizic separate. Nu se adaugă pixeli. Raportul ritmic al grupului are lista de evenimente goală.

Tija preexistentă are o coordonată terminală subpixel care se rotunjește pe fundal. Nodul conține un pixel de cerneală conectat la restul traseului. `proof.support.gaps` păstrează coordonata fără suport. Verificarea cere continuitate până la pixelii reali ai nodului. Eliminarea pixelului invalidează propunerea. Testele acoperă 30 de întreruperi, inversarea traseelor, conflictele de proprietate, pierderea continuărilor și o masă concurentă. Auditul verifică toate asocierile precedente pe fiecare pagină și reconstruiește starea inițială din istoricul modificărilor.

| V1 | Înainte | După |
|---|---:|---:|
| Grupuri complete structural din 471 | 279 | 280 |
| Perechi cap–tijă lipsă integral în grupuri cu grinzi | 7 | 5 |
| Capete principale din 2 542 | 2 236 | 2 239 |
| Localizări false ale capetelor | 352 | 351 |
| Tije din 2 337 | 2 174 | 2 177 |
| Tije false | 322 | 321 |
| Grinzi din 703 | 558 | 560 |
| Relații cap–tijă din 2 540 | 2 206 | 2 210 |
| Relații tijă–grindă din 1 902 | 1 524 | 1 532 |
| Număr de grinzi incompatibil cu referința | 267 | 266 |

Rămân 35 de grinzi false, 9 relații cap–tijă greșite și 16 relații tijă–grindă greșite. Numărul de grinzi este încă ambiguu pentru cele patru tije. Aceste rezultate măsoară fluxul experimental `integral` pe V1.

### Două contacte de grindă interpretate ca acord

După etapa `beam-ladder` se rulează `sh integral/beam-chord-release.sh`. În graful inițial o tijă avea două capete care împărțeau un nod și un candidat de steag la extremitatea opusă. În noua ipoteză, cele două mase inițiale sunt contacte ale grinzilor. Două trasee distincte se întâlnesc din nou pe o altă tijă. Unul continuă spre tija următoare. Două linii suplimentare delimitează independent capetele și confirmă ordinea notelor. Detectorul păstrează coordonatele tijei originale și separă contactul prin masă de extremitatea ei. Istoricul păstrează acordul, varianta de steag și toate relațiile înlocuite.

Pe W‑04, capetele 50 și 49 corespund tijelor 182 și 183. Grinda 282 are 110/110 eșantioane în mască, iar grinda 283 are 167/168. Liniile suplimentare 323 și 322 au 58/58 și 25/25 de eșantioane în măștile legate de capetele respective. La prima, contactul cu masa capului nu este continuu. Cele două legături cap–tijă și contactul grinzii cu tija 184 sunt ipoteze peste goluri, fără adăugare de pixeli. Auditul verifică reversibilitatea, identitatea asocierilor anterioare și absența evenimentelor ritmice noi. Testele includ inversarea traseelor, 21 de întreruperi ale cernelii, revendicări concurente și pierderea tijei vecine.

| V1 | Înainte | După |
|---|---:|---:|
| Grupuri complete structural din 471 | 280 | 281 |
| Perechi lipsă integral în grupuri cu grinzi | 5 | 4 |
| Capete principale din 2 542 | 2 239 | 2 241 |
| Localizări false ale capetelor | 351 | 349 |
| Tije din 2 337 | 2 177 | 2 178 |
| Grinzi din 703 | 560 | 562 |
| Linii suplimentare din 717 | 328 | 330 |
| Steaguri false | 121 | 120 |
| Relații cap–tijă din 2 540 | 2 210 | 2 212 |
| Relații tijă–grindă din 1 902 | 1 532 | 1 537 |
| Număr de grinzi incompatibil cu referința | 266 | 264 |

Rămân 321 de tije, 35 de grinzi și 239 de linii suplimentare false. Sunt încă greșite 9 relații cap–tijă și 16 relații tijă–grindă. Numărătorile recuperate sunt ambigue.

### Traseu atribuit unui steag într-un grup deschis

Se rulează `sh integral/beam-flag-span.sh` după `beam-chord-release`. Detectorul verifică dacă toate fragmentele atribuite steagului formează un singur drum cu extremități libere, dacă acesta continuă de ambele părți ale unei tije și dacă ordinea celorlalte tije coincide cu cea a capetelor. În interiorul grupului caută un drum cu două capete libere. La fiecare traversare, ambele ieșiri ale portativului și ambele ieșiri ale tijei trebuie să continue independent. O masă de cerneală unește brațele unei linii suplimentare în intervalul aceleiași perechi de note vecine.

Pe W‑04, traseul corespunde grinzii 275 cu 342/345 eșantioane în mască. Toate cele șase incidențe sunt prezente în adnotări. Numai una este directă pe traseul extras. Celelalte cinci rămân ipoteze de ordine. Capul 23, separat de tija 158, are linia suplimentară 319 cu 29/29 de eșantioane în mască. Testele verifică inversarea grafului, 22 de întreruperi, conflictele de proprietate, pierderea continuărilor și eliminarea individuală a fiecărei extremități de tijă cunoscute.

| V1 | Înainte | După |
|---|---:|---:|
| Grupuri complete structural din 471 | 281 | 282 |
| Perechi lipsă integral în grupuri cu grinzi | 4 | 3 |
| Capete principale din 2 542 | 2 241 | 2 242 |
| Tije din 2 337 | 2 178 | 2 179 |
| Grinzi din 703 | 562 | 563 |
| Linii suplimentare din 717 | 330 | 331 |
| Steaguri false | 120 | 119 |
| Relații cap–tijă din 2 540 | 2 212 | 2 213 |
| Relații tijă–grindă din 1 902 | 1 537 | 1 543 |
| Număr de grinzi incompatibil cu referința | 264 | 259 |

Cele două etape de pe W‑04 păstrează raportul ritmic anterior pentru toate cele 49 de grupuri condiționale, fără erori observate. Nu produc evenimente ritmice pentru cele două grupuri nou acoperite. Rămân trei perechi lipsă integral în grupurile cu grinzi, pe W‑04, W‑33 și W‑47. Rezultatele se referă la fluxul experimental `integral` pe V1.

### Tija de după capătul liber al unei grinzi

Se rulează `sh integral/beam-flag-end.sh` după `beam-flag-span`. Un traseu anterior propus ca steag pornește dintr-o tijă și se termină liber. O a doua tijă candidată se află între capătul liber și următoarea notă. La fiecare intersecție cu portativul verificăm continuările independente. Dacă între extremități există și alte tije, urmărim fiecare traseu prin noduri până la extremitatea înregistrată. Etichetele comune cu portativul rămân intacte.

* Pe W‑04, traseul grinzii 268 are 75/75 de eșantioane în mască. Cele două ramuri interne ale capului 0 au 21/21 de eșantioane în mască. Masa capului este continuă. Contactul cu rândul portativului rămâne separat în indexul de cerneală, consemnat prin `rowConnected: false`.
* Pe W‑33, grinda 262 are 130/138 de eșantioane în mască. Capul 246 și linia suplimentară 251 au 33/33 și 28/28 de eșantioane în măștile respective. Capul și linia împart o joncțiune. Tija intermediară 258 traversează două noduri până la extremitatea ei. Contactul cu grinda rămâne ipotetic.

Cele două capete noi sunt separate de tije. Nicio legătură peste un gol nu adaugă pixeli. Auditul reface starea anterioară și compară toate asocierile precedente pe fiecare pagină. Testele acoperă 40 de întreruperi ale cernelii, inversarea traseelor, conflictele de proprietate și pierderea continuărilor. Cele 30 de fișiere ale etapei precedente, inclusiv metadatele, au rămas identice la regenerare.

| V1 | Înainte | După |
|---|---:|---:|
| Grupuri complete structural din 471 | 282 | 284 |
| Perechi lipsă integral în grupuri cu grinzi | 3 | 1 |
| Capete principale din 2 542 | 2 242 | 2 244 |
| Tije din 2 337 | 2 179 | 2 181 |
| Grinzi din 703 | 563 | 565 |
| Linii suplimentare din 717 | 331 | 332 |
| Steaguri false | 119 | 117 |
| Relații cap–tijă din 2 540 | 2 213 | 2 215 |
| Relații tijă–grindă din 1 902 | 1 543 | 1 548 |
| Număr de grinzi incompatibil cu referința | 259 | 256 |

Localizările false rămân 349 la capete, 321 la tije și 35 la grinzi. Relațiile greșite rămân 9 cap–tijă și 16 tijă–grindă. Cele trei numărători recuperate sunt alternative compatibile. Ambele grupuri noi au lista de evenimente ritmice goală. Raportul celor 49 de grupuri condiționale rămâne identic, fără erori observate.

### Tija interpretată ca bară de măsură

Se rulează `sh integral/beam-bar-crossing.sh` după `beam-flag-end`. La o extremitate a presupusei bare, trei ramuri au capetele libere. Cele exterioare încadrează ramura capului. La cealaltă extremitate, un traseu continuă pe ambele părți prin aceeași joncțiune. Detectorul urmărește fiecare ieșire până la o tijă și cere o singură rută admisibilă pe fiecare parte. Bucle locale se păstrează în graf. Eliminarea lor doar în test lasă rezultatul neschimbat. Introducerea unei a doua rute echivalente retrage grupul.

Pe W‑47, bara falsă se suprapunea tijei 324, iar un cap fals cădea pe grinda 458. Cele patru tije 322, 323, 324 și 325 corespund capetelor 379, 382, 381 și 619. Grinda are 518/521 de eșantioane în mască. Linia suplimentară 483 are 23/23, iar centrul capului nou intră în masca 381. Interpretarea anterioară și referințele la limita de măsură sunt recuperabile din istoric. Auditul reface exact starea precedentă pe fiecare pagină. Cele 28 de întreruperi ale dovezilor retrag ipoteza. Funcția comună de retragere a unei bare păstrează identice cele 30 de fișiere ale etapei `bar-chords`.

| V1 | Înainte | După |
|---|---:|---:|
| Grupuri complete structural din 471 | 284 | 285 |
| Perechi lipsă integral în grupuri cu grinzi | 1 | 0 |
| Capete principale din 2 542 | 2 244 | 2 245 |
| Localizări false ale capetelor | 349 | 348 |
| Tije din 2 337 | 2 181 | 2 182 |
| Grinzi din 703 | 565 | 566 |
| Linii suplimentare din 717 | 332 | 333 |
| Bare false | 18 | 17 |
| Steaguri false | 117 | 116 |
| Relații cap–tijă din 2 540 | 2 215 | 2 216 |
| Relații tijă–grindă din 1 902 | 1 548 | 1 552 |
| Număr de grinzi incompatibil cu referința | 256 | 253 |

Zero perechi lipsă integral înseamnă că pentru fiecare relație cap–tijă adnotată într-un grup cu grinzi este localizat cel puțin unul dintre cele două simboluri. Rămân 85 de capete lipsă, 9 tije lipsă și 9 legături lipsă între simboluri deja localizate în aceste grupuri. Toate cele 85 de capete sunt pline. La 33 măștile capului și tijei se suprapun, iar la 52 nu au pixeli comuni. În afara grupurilor cu grinzi lipsesc încă integral 140 de perechi.

Raportul ritmic al celor 49 de grupuri condiționale rămâne identic, fără erori observate. Pentru grupul nou nu se emit durate. Auditul structural nu certifică metrul, alterările sau reconstituirea completă a paginii.

### Capete separate de tijă pe un rând al portativului

Se rulează `sh integral/beam-row-gap.sh` după `beam-bar-crossing`. Detectorul citește graful și imaginea originală. O tijă cu grindă, fără cap, se termină într-un capăt liber. În intervalul deschis dintre capetele vecine de pe portativ căutăm o masă nerevendicată dincolo de acest capăt. Două ramuri incidente trebuie să aparțină aceluiași rând al portativului. Dacă ambele muchii ale trecerii sunt interne masei, verificăm separat cele două ieșiri exterioare. O a doua atribuire posibilă pentru masă sau tijă retrage propunerea.

Masa și ramurile sunt verificate pe imagine. La două dintre cele șase propuneri reuniunea masei cu pixelii celor două noduri de contact nu este conexă. Câmpul `joined` păstrează această diferență. Niciuna dintre propuneri nu dovedește contactul cu tija, umplerea sau durata. Inversarea muchiilor și a ordinii tijelor păstrează rezultatul. Cele 26 de întreruperi simulate ale cernelii retrag propunerea afectată.

Pe cele 15 pagini V1, trei centre noi sunt în măștile adnotate pe W-04, două pe W-21 și unul pe W-33. Toate șase corespund tijelor adnotate. Auditul păstrează toate corespondențele anterioare și verifică reversibilitatea modificărilor.

| Indicator | Înainte | După |
|---|---:|---:|
| Capete principale din 2 542 | 2 245 | 2 251 |
| Localizări false de capete | 348 | 348 |
| Legături cap–tijă din 2 540 | 2 216 | 2 222 |
| Legături cap–tijă greșite | 9 | 9 |
| Grupuri complete structural din 471 | 285 | 287 |
| Capete lipsă în grupuri cu grinzi | 85 | 79 |

Din cele 79 rămase, 33 împart pixeli cu tija și 46 au măști separate. În aceleași grupuri lipsesc încă 9 tije și 9 legături între simboluri localizate. Trăsăturile izolate cu extremități libere pot aparține și textului sau liniilor suplimentare. Nu am folosit această proprietate singură pentru a introduce capete.

În prima probă, proiecția ritmică a admis și un grup incomplet pe W-04. Stratul muzical blochează acum întregul grup dacă o legătură cap–tijă are contactul `detached`. Raportul celor 49 de grupuri condiționale rămâne identic cu etapa precedentă, fără erori observate. Numerele de mai sus măsoară localizarea și structura, nu identitatea muzicală a paginilor.

Inventarul `node integral/pair-ledger.js --beam-row-gap` separă cele nouă relații lipsă între simboluri deja localizate în grupuri cu grinzi. Pe W-01 și W-33, patru capete au deja o legătură corectă și adnotarea cere încă una. Pe W-05, W-21 și W-43, patru au o tijă atribuită fără corespondent în evaluare. Pe W-37, capul 458 este legat de tija 443 în loc de 444. Câmpul `owners` este exclusiv pentru audit. Absența unui corespondent nu dovedește că tija trebuie eliminată.

### Reatribuirea unei perechi de capete dintre portative

Se rulează `sh integral/beam-ledger-pair.sh` după `beam-row-gap`. O atribuire peste un gol este reconsiderată dacă linia suplimentară asociată capului încadrează vârful unei alte tije fără cap. Vârfurile trebuie să aibă ramuri libere incidente aceluiași rând, fără alt vârf intermediar pe rând. La primul vârf căutăm trăsături izolate care îl încadrează, până la următorul portativ sau la o linie suplimentară deja atribuită. Un singur candidat trebuie să continue dincolo de trăsăturile intermediare, în intervalul comun al acestora. Ordinea în cadrul portativului propune o interpretare. Ea nu demonstrează contactul fizic, durata ori umplerea noului cap.

Pe W-37, capul 458 trece de la tija 443 la 444. Capul recuperat 457 revine tijei 443. Trăsăturile 472 și 473 din referință corespund unor linii suplimentare ale capului 457. Una fusese propusă drept punct de prelungire. Istoricul păstrează alternativa veche. Auditul reconstituie exact intrarea și verifică toate corespondențele anterioare corecte. Inversarea sensului muchiilor și a ordinii tijelor păstrează perechea. Fiecare dintre șase întreruperi ale cernelii o retrage, la fel și duplicarea candidatului sau a tijei concurente.

| V1, 15 pagini | Înainte | După |
|---|---:|---:|
| Capete principale din 2 542 | 2 251 | 2 252 |
| Localizări false de capete | 348 | 348 |
| Legături cap–tijă din 2 540 | 2 222 | 2 224 |
| Legături cap–tijă greșite | 9 | 8 |
| Linii suplimentare din 717 | 333 | 335 |
| Linii suplimentare false | 239 | 239 |
| Puncte de prelungire din 212 | 120 | 120 |
| Ipoteze false de punct | 26 | 25 |

Rămân 287 de grupuri complete structural din 471. Pe W-37, două fragmente distincte corespund tijei 443. Legătura cu a doua grindă în zona comună cu portativul rămâne nerezolvată. În grupurile cu grinzi mai lipsesc 78 de capete, 9 tije și 8 legături dintre simboluri localizate. Raportul ritmic este identic pentru cele 49 de grupuri condiționale, cu zero erori observate. Nu s-au verificat pagini din afara V1.

### Îmbinarea fragmentelor unei tije

Se rulează `sh integral/beam-splice.sh` după `beam-ledger-pair`. O tijă cu capete atribuite univoc și fără grindă poate continua printr-un fragment cu grindă și fără cap. Îmbinarea cere un drum unic de muchii comune ambelor primitive, numai noduri de grad doi fără mase și continuitate pe imagine inclusiv pe ramurile de intrare și ieșire. Un pinten etichetat anterior este revizuit numai dacă face parte integral din acel drum. Auditul inversează toate actualizările, inclusiv referințele grupurilor, semnalele și contactele din cerneala reziduală.

Pe W-05 și W-37, cele două fragmente din fiecare pereche corespund aceleiași tije de referință. Pe W-37, altă pereche împarte o muchie de portativ, dar are o bifurcație și este respinsă. Pe W-46, atribuirea multiplă a capetelor împiedică preluarea unei grinzi neverificate. Inversarea muchiilor păstrează soluțiile. Șapte tăieturi simulate, ramurile concurente și atribuirea multiplă introdusă în test retrag îmbinările.

Pe cele 15 pagini, duplicatele de tijă scad de la 20 la 18. Rămân localizate aceleași 2 182 tije distincte din 2 337. Două înregistrări cu număr greșit de grinzi dispar prin îmbinare. Grupurile complete structural cresc de la 287 la 288 din 471. Pe W-05, semnalul anterior specifică un gol între cap și tijă. Propagarea explicită a acestui gol în legătură împiedică admiterea grupului în proiecția ritmică. Cele 49 de grupuri condiționale rămân identice.

### A doua grindă pe traseul unui rând de portativ

Se rulează `sh integral/beam-row-fork.sh` după `beam-splice`. Tijele interioare ale unei grinzi au indicii de nivel suplimentar. Un traseu independent le intersectează în ordinea grupului. La un capăt, o primitivă comună continuă până la o tijă exterioară prin rândul portativului. La celălalt, o extremitate liberă se află între ultima tijă interioară și tija exterioară. Rândul portativului trebuie să ofere un drum unic între aceste două tije fără folosirea muchiilor candidate ale grinzii. Niciun pixel al portativului nu este eliminat.

Pe W-37, referința 568 este asociată celor patru tije ale grupului. Din 155 de eșantioane ale traseului, 145 sunt în masca grinzii. Măștile tijelor 445 și 444 au pixeli comuni cu grinda. La tija 446 rămâne un gol (`detached`). La 443, legătura observată în graf trece prin rândul portativului (`via-staff`). În ambele cazuri măștile separate sunt disconexe. Auditul verifică această diferență separat de corectitudinea celor patru asocieri muzicale. Cele 15 tăieturi simulate ale traseului, ramurilor și căii de portativ retrag propunerea. Un al doilea drum la extremitatea liberă sau pierderea rândului o retrag de asemenea.

| Rezultat pe V1 | Înaintea îmbinărilor | După ambele etape |
|---|---:|---:|
| Duplicate de tijă | 20 | 18 |
| Grinzi din 703 | 566 | 567 |
| Grinzi false | 35 | 35 |
| Legături tijă–grindă din 1 902 | 1 552 | 1 556 |
| Legături tijă–grindă greșite | 16 | 16 |
| Număr de grinzi incompatibil cu referința | 253 | 249 |
| Grupuri complete structural din 471 | 287 | 289 |

Două din cele patru diferențe de număr provin din eliminarea duplicatelor, celelalte două din recuperarea nivelului suplimentar. Grupul W-37 este complet prin criteriul structural al evaluatorului. Semnalul de grindă ambiguă și golurile dintre capete și tije împiedică emiterea duratelor. Raportul ritmic al celor 49 de grupuri condiționale rămâne identic, cu zero erori observate.

### Fragmente ale aceleiași tije în același grup

Se rulează `sh integral/beam-bridge-splice.sh` după `beam-row-fork`. Îmbinarea fără bifurcații se aplică și când fragmentele au deja o grindă în comun în același grup sau sunt menționate împreună într-o punte deschisă, fără grinzi atribuite. Se păstrează o singură incidență pentru fiecare pereche tijă–grindă. Istoricul păstrează inclusiv pozițiile înregistrărilor duplicate.

Pe W-05 și W-37 duplicatele scad cu câte unul, la 16 în total pe V1. Sunt acoperite aceleași 2 182 tije. Pe W-05 se elimină o înregistrare repetată a aceleiași legături corecte. Rămân 1 556 relații tijă–grindă distincte, iar înregistrările cu număr incompatibil scad de la 249 la 247 prin eliminarea duplicatelor. Pe W-37, capul 381 rămâne separat de tija 527 printr-un gol. Grupul are nevoie de o analiză comună a celor două grinzi. Sunt complete structural 289 de grupuri. Raportul ritmic al celor 49 de grupuri condiționale rămâne identic. Cele șase tăieturi simulate și introducerea unei ramuri concurente resping îmbinarea.

### Contur închis de două grinzi și cap atribuit extremității opuse

Se rulează `sh integral/beam-closed-end.sh` după `beam-bridge-splice`. Două trasee distincte ajung la aceeași masă de cerneală. O față delimitată de ambele trasee explică de ce interpretarea anterioară admitea un cap gol. Continuitatea prin masă trebuie să fie verificabilă pe imagine, inclusiv prin muchiile interne ale conturului. La fiecare joncțiune interioară, o singură ramură trebuie să ajungă la traseul pereche în aceeași ordine. La marginea opusă, o tijă continuă până la unul dintre trasee. Celălalt se termină liber.

Pentru a reatribui capul de la extremitatea comună, detectorul cere o singură bifurcație izolată dincolo de capătul opus al tijei. Două brațe continuă unul prin celălalt și încadrează acel capăt în ordinea portativului. Ramura rămasă furnizează localizarea propusă. Interpretarea veche este păstrată. Nicio durată nouă nu se emite.

Pe W-37, capul 392 și linia suplimentară 538 înlocuiesc interpretarea masei ca un cap de notă. Grinzile 530 și 531 aparțin aceluiași grup de patru tije. Din opt perechi tijă–grindă adnotate, șase au pixeli comuni, una are pixeli adiacenți și una are măști disconexe. Ultima relație, între tija 374 și grinda 531, rămâne ipotetică peste un gol. Auditul verifică toate cele opt perechi și reconstituie starea anterioară.

| V1, 15 pagini | După îmbinări | După analiza conturului |
|---|---:|---:|
| Capete principale din 2 542 | 2 252 | 2 253 |
| Localizări false de capete | 348 | 347 |
| Linii suplimentare din 717 | 335 | 336 |
| Legături cap–tijă din 2 540 | 2 224 | 2 225 |
| Grinzi din 703 | 567 | 569 |
| Legături tijă–grindă din 1 902 | 1 556 | 1 564 |
| Număr de grinzi incompatibil cu referința | 247 | 243 |
| Grupuri complete structural din 471 | 289 | 290 |

Rămân 8 legături cap–tijă greșite și 16 legături tijă–grindă greșite. În grupurile cu grinzi mai lipsesc 77 de capete, 9 tije și 8 legături între simboluri deja localizate. Raportul ritmic al celor 49 de grupuri condiționale rămâne identic, fără erori observate.

Cele 19 întreruperi simulate ale cernelii retrag propunerea. Același lucru se întâmplă la pierderea conturului, introducerea unei a doua conexiuni între trasee sau revendicarea masei de către alt simbol. Testul de transpunere a axelor aplică aceeași transformare bitmapului, cadrului portativului și coordonatelor citite din graf. Pe toate cele 15 pagini cele două etape produc aceleași propuneri după transformarea inversă. Testul acoperă stratul relațiilor. Nu reexecută extracția primitivelor dintr-o imagine rotită.

### Grupuri ale căror tije folosesc aceeași primitivă

Se rulează `sh integral/beam-shaft-pair.sh` după `beam-closed-end`. O pereche de fragmente pe aceeași primitivă poate fi interpretată drept o tijă când masa terminală continuă printr-o trăsătură independentă până la capătul liber al altei tije. Se cere o singură cale pe primitiva inițială până la îmbinare. Pixelii masei terminale trebuie să lege cele două noduri ale contactului. O atribuire concurentă retrage propunerea. Semnalele și înregistrările anterioare sunt păstrate pentru restaurarea exactă a intrării.

Pe W-01, masa dintre fragmente este distinctă de masa terminală. Are cerneală continuă până la ambele porțiuni ale tijei. Rezultă un acord cu capetele 0 și 130, tija 131 și grinda 263 comună cu tija 132. O ramură liberă la trecerea tijei recuperează linia suplimentară 367. Citirea celeilalte linii suplimentare rămâne deschisă. Fragmentele neatribuite păstrează proveniența și contactele prin noduri comune.

Pe W-38, fragmentele au deja un nod comun. O ramură cu extremitate liberă pornește din acel nod. Grinda parțială 373 aparține tijei 281. Grinda 374 leagă tijele 281 și 282. Pe ambele pagini toate cele cinci asocieri noi au măști de referință conectate.

| V1, 15 pagini | Înainte | După |
|---|---:|---:|
| Grupuri complete structural din 471 | 290 | 292 |
| Capete principale din 2 542 | 2 253 | 2 254 |
| Localizări false de capete | 347 | 345 |
| Duplicate de tijă | 16 | 14 |
| Grinzi din 703 | 569 | 572 |
| Grinzi false | 35 | 31 |
| Linii suplimentare din 717 | 336 | 337 |
| Legături cap–tijă din 2 540 | 2 225 | 2 226 |
| Legături tijă–grindă din 1 902 | 1 564 | 1 569 |
| Număr de grinzi incompatibil cu referința | 243 | 237 |

Sunt păstrate cele 2 182 tije distincte, cu 321 de localizări false. Rămân 8 legături cap–tijă greșite și 16 legături tijă–grindă greșite. În grupurile cu grinzi mai lipsesc 76 de capete, 9 tije și 8 legături între simboluri localizate. Auditul verifică toate grupurile anterior complete, toate asocierile recuperate anterior și restaurarea intrării. Cele 24 de întreruperi simulate retrag propunerea afectată. Inversarea ordinii muchiilor și transpunerea axelor în stratul relațiilor păstrează rezultatul. Raportul ritmic al celor 49 de grupuri condiționale rămâne identic, fără erori observate. Nu s-au emis durate pentru cele două grupuri noi.

### Diezi cu intersecții acoperite de o masă de cerneală

Se rulează `sh integral/grid-mass.sh` după `beam-shaft-pair`. Raportul `node integral/head-confusions.js --beam-shaft-pair` distinge localizările false de semnele distincte aflate sub ele. Identitatea unei referințe este perechea pagină și identificator local. Etichetele provin din evaluator, exclusiv după detecție.

| Clasă sub un cap fals | Localizări înainte | Semne distincte înainte | Localizări după |
|---|---:|---:|---:|
| Diez | 32 | 25 | 30 |
| Bemol | 25 | 22 | 25 |
| Becar | 10 | 10 | 10 |
| Dublu diez | 1 | 1 | 1 |
| Pauză de pătrime | 23 | 21 | 23 |
| Pauză de optime | 23 | 23 | 23 |
| Pauză de șaisprezecime | 6 | 3 | 6 |
| Pauză întreagă | 1 | 1 | 1 |

Detectorul verifică un circuit între două intrări distincte în masa atribuită unui cap. Când masa închide singură circuitul, cele patru laturi trebuie să aibă primitive independente și fiecare dintre cele trei intersecții exterioare trebuie să aibă două continuări. Când un rând al portativului închide circuitul, cerem trei laturi independente și continuarea aceluiași rând prin ambele colțuri de contact. Pixelii masei și traseele trebuie să fie conexe. Nicio ramură revendicată de alt simbol nu se omite pentru a simplifica circuitul. Un contur similar dintr-o notă reală de pe W-48 a invalidat criteriul de închidere singur.

Pe W-27, 38 dintre cele 46 de eșantioane de pe contur sunt în masca diezului 342. O bară între nota precedentă și semn împiedică asocierea automată. Pe W-38, toate cele 48 de eșantioane de pe contur sunt în masca diezului 466. Ipoteza de asociere cu nota 754 este confirmată de referință. Eliminarea tijei false dintr-un grup anterior păstrează o avertizare de grindă ambiguă pentru tijele rămase. Motorul nu deduce înălțimea sonoră din aceste propuneri.

Pe cele 15 pagini, capetele false scad de la 345 la 343 și tijele false de la 321 la 319. Auditul compară toate corespondențele vechi, verifică cele două măști de diez, reface intrările originale și controlează grupurile întregi. Cele 21 de întreruperi simulate retrag propunerea afectată. Dublarea notei candidate, introducerea unei bare și o revendicare concurentă retrag asocierea. Transpunerea axelor păstrează detecțiile. Rămân 292 de grupuri complete structural din 471.

Raportul ritmic al celor 49 de grupuri condiționale este identic cu etapa anterioară, cu zero erori observate.

### Două atașări pe o coadă comună

După etapa grid-mass se rulează `sh integral/rest-double-hook.sh`. Verificarea urmărește două mase unite printr-un traseu cu întoarcere sau două contacte pe aceeași masă cu o buclă. Coada continuă dincolo de ambele contacte și traversează o linie de portativ înaintea capătului liber. Ambele brațe ale liniilor se verifică împreună cu cerneala dintre ele. Niciun pixel al portativului nu se șterge.

Pe V1, două ipoteze de pauză de șaisprezecime înlocuiesc cinci capete false (343 → 338) și două tije false (319 → 317). În măștile de referință se găsesc 46/46 eșantioane pe W-33 și 75/78 pe W-38. Auditul reface intrările integral, păstrează corespondențele vechi și cele 292/471 grupuri complete. Cele 23 de întreruperi simulate resping ipotezele. Transpunerea axelor și inversarea ordinii arcelor păstrează rezultatul.

Ipotezele sunt reversibile și nu emit durate. Raportul celor 49 de grupuri ritmice condiționale rămâne identic, cu zero erori observate. Pe W-38, pauza 528 are o buclă și o singură atașare identificabilă pe traseu. Rămâne un cap gol fals. Rezultatele pe V1 sunt măsurători de dezvoltare.

### Bifurcații deschise pe portativ

După etapa precedentă se rulează `sh integral/rest-fork-open.sh`. Două ramuri terminale care preced o coadă comună pot fi confundate cu un cap lipit de tijă. Se verifică traseul fără mase, ordinea ramurilor în cadrul portativului și ambele continuări ale fiecărei linii întâlnite. Brațele aceluiași rând se pot desprinde în noduri diferite. O altă interpretare rămâne posibilă, deci semnul este o ipoteză fără durată.

Pe W-01, W-07 și W-21, cele 191/191 eșantioane ale traseelor sunt în măștile a trei pauze de optime. Auditul include 19 întreruperi simulate, inversarea traseelor și transpunerea axelor la nivelul relațiilor. Pe V1 rămân 335 de capete false, dintre care 45 pe pauze și 66 pe alterații, și 314 tije false. Corespondențele corecte rămân la 2254/2542 capete principale, 2182/2337 tije și 572/703 grinzi. Niciun grup nou nu este declarat complet. Raportul ritmic al celor 49 de grupuri condiționale rămâne identic.

### Becari confundați cu note pe două voci

După rest-fork-open se rulează `sh integral/natural-arms.sh`. Ordinea brațelor a selectat inițial opt cazuri, inclusiv trei note reale și un diez. Regula finală cere ca ambele contacte să încadreze centrul în cadrul portativului și să fie unite prin cerneala originală din intervalul comun. Cele două trasee trebuie să fie independente. Lectura pe două voci rămâne în istoricul reversibil. Asocierea caută un singur cap între nivelurile contactelor în acordul următor și refuză legătura la conflicte sau bare intermediare.

În V1 cele patru ipoteze corespund unor becari, cu 216/217 eșantioane ale brațelor în măști. Trei legături propuse se confirmă, inclusiv cea cu al doilea cap al unui acord. Pentru becarul 552 de pe W-46, nota 143 nu are corespondent. Capul 127 al motorului, atribuit notei 142, reunește două buzunare de cerneală. Rămâne de separat perechea înainte de asociere.

Capetele false scad de la 335 la 331 și tijele false de la 314 la 306. Corespondențele vechi și raportul celor 49 de grupuri ritmice condiționale sunt identice. Testele acoperă 13 întreruperi de cerneală, conflicte de atribuire, dublarea țintei, bare intermediare și transpunerea axelor. Nicio ipoteză de becar nu modifică sunetul emis.

### Două contururi și o tijă independentă

După natural-arms se rulează `sh integral/paired-faces.sh`. Detectorul verifică două spații închise în jurul unei mase comune, cele două brațe ale liniei dintre ele și continuitatea traseelor. Fiecare dintre presupusele tije vechi urmează câte un contur. Un singur traseu independent continuă dintr-un contur, iar contactele becarului încadrează numai acel gol. Duratele și vocile rămân neatribuite.

Pe W-46, poziția capului deja potrivit cu nota 142 este corectată în golul de sus. Golul inferior recuperează nota 143, tija 375 și legătura cu becarul 552. Pe V1 rezultă 2255/2542 capete principale, 2183/2337 tije și 2227/2540 legături cap–tijă. Numărul capetelor false rămâne 331, iar tijele false scad de la 306 la 304. Cele 292/471 grupuri complete și raportul ritmic al celor 49 de grupuri condiționale rămân neschimbate.

Auditul verifică potrivirile vechi, legăturile noi și restaurarea integrală. Testele includ 16 modificări simulate ale cernelii, o trăsătură concurentă, o bară intermediară și transpunerea axelor. Regula a selectat un singur caz pe V1. Relaxarea condiției de becar nu a adăugat alte cazuri.

### Contururi cu tijă comună

După paired-faces se rulează `sh integral/shared-faces.sh`. Două goluri cu muchii distincte se închid printr-o masă comună, iar aceeași trăsătură ajunge la ambele contacte prin cerneală verificată pe imagine. Se păstrează ordinea capului existent, a tijei și a relației originale.

Pe W-40 se păstrează nota 109 și se recuperează nota 110, ambele cu tija 35. Auditul pe 15 pagini confirmă 2256/2542 capete principale și 2228/2540 legături cap–tijă. Numărul localizărilor false nu crește. Verificarea include opt modificări ale cernelii, un contur comun fals, întreruperea primitivei și schimbarea axelor. Raportul ritmic rămâne identic. Nota 111 de pe aceeași tijă lipsește încă după această etapă.

### Al treilea contur pe aceeași tijă

După shared-faces se rulează `sh integral/shaft-ring.sh`. Se urmărește drumul unic dintre contactul cu capul și capătul liber. Un segment al drumului trebuie să închidă un circuit cu un traseu independent. Se cer două continuări ale aceluiași rând, incidente pe căi diferite, și cerneală verificată pe ambele. O revendicare concurentă a unei continuări blochează ipoteza.

Pe W-40 se adaugă nota 111 la 109 și 110. Toate sunt capete goale legate de tija 35. Pe cele 15 pagini V1, față de natural-arms, s-au recuperat trei capete principale (2254 → 2257 din 2542), o tijă (2182 → 2183 din 2337) și trei relații cap–tijă (2226 → 2229 din 2540). Capetele false rămân 331, tijele false scad de la 306 la 304. Rămân opt relații cap–tijă greșite și 16 relații tijă–grindă greșite. Aceste etape se aplică în lanțul experimental integral și păstrează duratele neatribuite. Fiecare a selectat un singur exemplu V1, deci generalizarea rămâne de verificat.

Verificarea finală a celor trei etape păstrează raportul ritmic identic cu natural-arms, cu zero erori observate în 49 de grupuri condiționale. Separat, `node test/pentest.js` pentru nucleul C++ a reprodus referințele originale, inclusiv 39 + 34 + 13 verificări m.onest reușite. Acest test nu execută etapele experimentale JavaScript.

Din cele 285 de capete principale lipsă, 234 sunt pline, 41 sunt de doime și 10 sunt de notă întreagă. În dreptunghiurile de referință ale tuturor celor 41 de doimi se află cel puțin un centru de gol din graf. La 13 dintre ele tija este deja potrivită. Suprapunerea cu dreptunghiul servește doar diagnosticului și nu demonstrează apartenența golului.

### Două goluri în același cap traversat de portativ

După shaft-ring se rulează `sh integral/row-theta.sh`. Trei trasee între aceleași două noduri delimitează două goluri. Se verifică ambele continuări ale rândului și singura ramură rămasă, cu cerneală continuă până la o tijă existentă sau până la capătul liber al unei trăsături neatribuite. O a doua ramură concurentă, cerneala întreruptă sau un cap deja prezent blochează adăugarea.

Pe W-46, nota 240 se leagă de tija 473 și se păstrează și nota 239 pe aceeași tijă. Nota 144 recuperează și tija 376. În total pe V1 se obțin 2259/2542 capete principale, 2184/2337 tije și 2231/2540 legături cap–tijă. Numărul localizărilor false rămâne 331 pentru capete și 304 pentru tije. Cele 16 modificări simulate ale cernelii resping ipotezele. Raportul ritmic al celor 49 de grupuri condiționale rămâne identic. Ambele exemple provin de la același autor, iar duratele sunt deschise.

### Două capete unite printr-o masă de cerneală

După row-theta se rulează `sh integral/row-mass-pair.sh`. Prima pereche de goluri este separată de un rând cu ambele continuări prezente. Traseele de întoarcere intră în masa comună. O a doua pereche are o muchie comună pe rândul vecin. Tija întâlnește masa, iar semnalul păstrează explicit contactul prin masă. Nu se prelungește artificial segmentul tijei.

Pe W-46 se adaugă nota 28 pe tija 294, păstrând nota 29. Cele 13 modificări simulate ale cernelii blochează propunerea. Auditul comun verifică numai semnalele adăugate în etapa curentă și reface integral rezultatul anterior. Cele două etape cumulate aduc trei capete de doime, trei relații cap–tijă și o tijă pe V1. Localizările false rămân 331 de capete și 304 tije. Din 38 de doimi încă lipsă, 11 au o tijă deja localizată și 27 nu au o astfel de potrivire. Toate cele trei recuperări provin din W-46 și rămân ipoteze fără durată emisă.

### Contur și tijă fără contact direct

După row-mass-pair se rulează `sh integral/detached-ring.sh`. Pentru o trăsătură izolată se caută un singur contur închis în intervalul dintre aceleași evenimente vecine, fără bară sau cap intermediar. Asocierea trebuie să fie unică în ambele sensuri. Traseul tijei are continuări de portativ verificate la cel puțin două rânduri distincte. Relaxarea la un singur rând a confundat o pauză de optime cu un cap pe W-37 și a fost respinsă. Nicio linie nu se completează între componente. Câmpul headPoint rămâne null, iar detachedEnd înregistrează capătul observat. Durata rămâne deschisă.

Pe W-37 și W-47 sunt confirmate patru capete de doime, patru tije și patru relații. Pe V1 rezultă 2264/2542 capete principale, 2188/2337 tije și 2236/2540 legături cap–tijă. Numărul localizărilor false nu crește. Verificarea include 51 de perturbări ale cernelii, bare și capete interpuse, dublarea candidatului și transpunerea axelor. Raportul ritmic al celor 49 de grupuri condiționale rămâne identic. Unicitatea în graful extras nu exclude o interpretare absentă din acel graf.

### Două puncte de prelungire și un cap detașat

După detached-ring se rulează `sh integral/paired-dots.sh`. În prezența unui al doilea cap gol, ordinea celor două tije și a celor două mase oferă verificări suplimentare. Pentru această ipoteză este suficient un rând traversat de tija detașată. Prima masă este izolată în spațiul capului nou. A doua are două continuări ale aceleiași linii, iar una atinge conturul celuilalt cap. O bară ulterioară delimitează intervalul. Absența contactului direct cu tija și alternativele cu sau fără punct rămân explicite.

Pe W-04 se recuperează nota 84 cu tija 213. Auditul verifică atât centrul fiecărei mase în masca de referință, cât și relațiile notă–punct 84–301 și 85–302. Cele 14 perturbări de cerneală resping propunerea. Acesta este un singur exemplu de dezvoltare pe V1.

Împreună cu detached-ring se recuperează cinci capete de doime, cinci tije, cinci relații și două puncte, pe trei pagini. Pe V1 rezultă 2265/2542 capete principale, 2189/2337 tije, 2237/2540 legături cap–tijă și 122/212 puncte. Localizările false rămân 331 de capete, 304 tije și 25 de puncte. Cele 49 de grupuri ritmice condiționale rămân identice, cu zero erori observate. Rămân 33 de doimi lipsă, dintre care 22 fără tijă potrivită.

### Traseu comun între tijă și conturul gol

După paired-dots se rulează `sh integral/rim-carrier.sh`. Se separă porțiunea de pe circuit de segmentul exterior prin nodul lor unic de contact. Când graful le-a despărțit deja, aceeași primitivă trebuie să aibă eșantioane pe ambele porțiuni. Se verifică traseele pe imagine, continuările rândurilor și ordinea ieșirii în cadrul portativului. O terminație ramificată cere o traversare independentă. Circuitul singur a confundat inclusiv bemoli și chei. Ordinea ieșirii este folosită pentru această ipoteză locală, iar alte scrieri rămân nerezolvate.

Varianta cu o singură trăsătură a recuperat șase perechi. Extinderea la fragmente cu primitivă comună a recuperat încă două. Pe W-01, W-07 și W-48 se adaugă opt capete goale, opt tije și opt legături cap–tijă. Pe V1 rezultă 2273/2542 capete principale, 2197/2337 tije și 2245/2540 legături. Localizările false rămân 331 și 304. Cele 121 de perturbări simulate ale cernelii au respins ipotezele afectate. Nicio durată nouă nu se emite.

### Contur confundat cu o tijă și punct izolat

După rim-carrier se rulează `sh integral/rim-dot.sh`. Pe W-46, întregul traseu al presupusei tije se află pe circuit. La contact există o ieșire distinctă, iar în același spațiu urmează o singură componentă izolată înainte de următorul reper. Se arhivează interpretarea anterioară și se păstrează ambiguitatea ritmică. Auditul confirmă capul 193, tija 425 și punctul 686 asociat notei. Cele 17 întreruperi simulate resping ipoteza. Există un singur exemplu pozitiv pentru această etapă pe V1.

Pe cele 15 pagini se ajunge la 2274/2542 capete principale, 2198/2337 tije, 2246/2540 legături cap–tijă și 123/212 puncte. Dispar un cap fals și o tijă falsă. Rămân 330 de capete false, 303 tije false, 25 de puncte false și opt relații cap–tijă greșite. Raportul ritmic este identic cu paired-dots, cu 49 de grupuri condiționale și zero erori observate. 292/471 grupuri sunt complete structural. Dintre cele 24 de doimi încă lipsă, 13 nu au nici tija localizată.

### Contur în exteriorul portativelor

După rim-dot se rulează `sh integral/rim-outside.sh`. Pentru o trăsătură fără portativ atribuit, două brațe terminale ale aceleiași primitive continuă circuitul de ambele părți ale golului. Un rând exterior unic separă circuitul de celelalte rânduri. Între circuit și acel rând trebuie să existe cel puțin o linie izolată care se întinde de ambele părți ale golului. Continuitatea se verifică separat pentru fiecare componentă. Aceste linii rămân dovezi pentru o ipoteză. Nu se emite o înălțime sau o durată.

Pe W-40 se recuperează capul 108 și tija 31. Este singurul caz pozitiv pe V1. Cele nouă perturbări de cerneală resping propunerea, iar transpunerea păstrează rezultatul pe toate cele 15 pagini. Totalul devine 2275/2542 capete principale, 2199/2337 tije și 2247/2540 legături cap–tijă. Numărul localizărilor false și raportul ritmic sunt neschimbate față de rim-dot. Rămân 23 de doimi lipsă, dintre care 12 fără tijă localizată. Pe W-46, la nota 207, o ramură iese din circuit și o traversare a tijei nu are rând atribuit. Interpretarea rămâne deschisă.

### Traversare cu rând fragmentat

După rim-outside se rulează `sh integral/rim-relay.sh`. Ramura de pe circuit este acceptată ca posibilă continuare a trăsăturii numai dacă toate ramificațiile sunt terminale, fără mase și fără revenire în circuit, cu eșantioane ale aceleiași primitive. Rândurile traversate de tijă trebuie să se succeadă în ordine. Dacă lipsește eticheta unei traversări, se urmăresc continuările în ordinea portativului. Schimbarea primitivei cere o muchie cu eșantioane din ambele primitive. Se resping un rând incompatibil sau două trasee către rânduri, inclusiv către același rând.

Pe W-46, una dintre ramurile traseului se oprește fără să ajungă la un rând etichetat. Cealaltă ajunge la rândul așteptat. Se recuperează capul 207, tija 448 și legătura lor, fără atribuire de durată. Este singurul exemplu pozitiv pentru această etapă pe V1. Se verifică respingerea după 20 de perturbări de cerneală, duplicarea traseului final, eliminarea etichetei și schimbarea rândului. Transpunerea cadrului grafului și a imaginii păstrează rezultatul pe cele 15 pagini.

Totalul ajunge la 2276/2542 capete principale, 2200/2337 tije și 2248/2540 legături cap–tijă. Rămân 330 de capete false, 303 tije false, opt relații cap–tijă greșite și 379 neverificabile. Raportul ritmic este identic cu rim-outside, cu zero erori observate în 49 de grupuri condiționale. Din 471 de grupuri, 292 sunt complete structural.

Auditul suprapunerilor cu adnotările atribuie 62 de localizări false de capete zonei alterațiilor și 45 zonei pauzelor. Dintre ele, 30 se suprapun cu diezi, 25 cu bemoli, 23 cu pauze de pătrime și 20 cu pauze de optime. Suprapunerea este un indiciu pentru investigație. Aceste etichete nu intră în detector.

### Pauze de optime cu bifurcație în masa de cerneală

După rim-relay se rulează `sh integral/rest-mass-fork.sh`. Cele 20 de localizări false suprapuse cu pauze de optime aveau fiecare câte o tijă izolată. Acest fapt singur nu exclude o notă. Etapa caută două brațe terminale care ies din aceeași masă de o parte și de alta a ei, cu o coadă care întâlnește rânduri verificabile prin continuările lor. Se verifică legătura brațelor cu coada folosind pixelii masei și eventualele segmente de rând dintre nodurile ei. Rândurile rămân intacte și nu sunt atribuite pauzei. Lectura de notă poate fi restaurată. Durata rămâne nulă.

Pe W-07, ipoteza întâlnește rândul exterior al unuia dintre cele două portative posibile. Pe W-48, verificarea fără segmentul de rând din interiorul masei ar respinge cazul. Avertismentul de grindă ambiguă pentru tija vecină se păstrează. Auditul confirmă pauzele 518 și 166 cu portativele lor, 47/47 și respectiv 57/57 eșantioane de muchie în măștile adnotate și centrele ambelor mase. Acestea sunt două exemple de dezvoltare. Cele 15 perturbări de cerneală resping propunerile afectate. Transpunerea cadrului grafului și imaginii păstrează rezultatele pe toate cele 15 pagini.

Scad localizările false de la 330 la 328 pentru capete și de la 303 la 301 pentru tije. Legăturile cap–tijă neverificabile scad de la 379 la 377. Corespondențele existente se păstrează, inclusiv 2276/2542 capete principale, 2200/2337 tije și 2248/2540 legături cap–tijă. Raportul ritmic este identic cu rim-relay, cu zero erori observate în 49 de grupuri condiționale.

Mai sunt 43 de capete false suprapuse cu pauze și 62 cu alterații. Pentru investigație, cele 18 referințe de pauză de optime încă afectate sunt W-21 (533, 535), W-33 (124, 130, 131, 133, 134, 376), W-38 (509, 510, 512, 513, 516, 517, 518), W-40 (446), W-43 (416) și W-48 (168). La W-40 apare un singur braț exterior, fără traversare confirmată. Aceste identificatoare provin exclusiv din audit.

### Brațul pauzei revine pe rândul portativului

După rest-mass-fork se rulează `sh integral/rest-row-hook.sh`. În explorarea V1 am găsit 83 de note distincte potrivite cu referința care au și ele o masă pe un rând și contacte succesive cu alte două rânduri. Toate cele 83 își păstrează corespondența. Pentru ipoteza de pauză se caută și un braț separat care pleacă din aceeași masă, anterior ieșirii cozii. Brațul se termină liber sau revine pe primul rând. Se urmăresc continuările rândurilor pe ambele părți ale contactelor și se verifică cerneala originală.

Pe W-33, la pauza 134, toate cele 74 de eșantioane de muchie sunt în masca pauzei. La pauza 131, prima încercare de atribuire integrală a brațului a eșuat. Din 20 de eșantioane ale brațului, 18 sunt în masca pauzei și ultimele două numai pe linia portativului. Motorul păstrează întregul braț de revenire ca dovadă comună, fără atribuire exclusivă. Auditul cere ca orice eșantion exterior măștii să fie la capătul de contact și pe rândul adnotat corespunzător. Cele 61 de eșantioane atribuite exclusiv pauzei sunt în mască. Ambele portative sunt confirmate. Duratele rămân deschise.

Cele 23 de perturbări de cerneală resping propunerile afectate. Se resping și inversarea rândurilor succesive, duplicarea brațului de revenire și atribuirea lui altui simbol. Transpunerea cadrului și a imaginii păstrează rezultatele pe toate cele 15 pagini. Sunt numai două exemple pozitive din același manuscris.

Capetele false scad de la 328 la 326, tijele false de la 301 la 299 și relațiile cap–tijă neverificabile de la 377 la 375. Corespondențele anterioare se păstrează. Raportul ritmic este identic cu rest-mass-fork, cu zero erori observate în 49 de grupuri condiționale. Mai sunt 16 localizări false de capete în zona pauzelor de optime, inclusiv șapte pe W-38. Unele nu au un braț separat în graful extras.

### Brațul pauzei în interiorul masei

După rest-row-hook se rulează `sh integral/rest-inner-hook.sh`. În interiorul aceleiași mase, graful poate separa un braț cu două capete libere de un nod izolat aflat de cealaltă parte a ieșirii cozii. Etapa verifică legătura lor prin pixelii originali și urmărește coada între capetele detectate. Un segment etichetat fără eșantioane proprii poate participa numai la o extremitate, cu traseu unic, continuitate pe imagine și eșantioane independente pe restul cozii. La traversări se verifică fiecare pereche de continuări și ordinea rândurilor. Nu se elimină liniile portativului.

Pe W-38 se recuperează trei pauze de optime. Auditul confirmă portativele și toate eșantioanele muchiilor atribuite pauzelor 509 (48/48), 510 (54/54) și 512 (47/47). Prima traversare a cozii pauzei 509 duce direct la o masă prin care același rând continuă fără ramificare. Se adaugă ipoteza punctului 398. Punctul 497 era deja localizat și este acum asociat pauzei 510. Auditul confirmă ambele relații și centrele maselor în măștile punctelor. Ordinea semnalelor existente se păstrează. Lecturile cu și fără punct rămân explicite, fără durate deduse.

Cele 27 de întreruperi simulate resping ipotezele afectate. Se verifică și eliminarea nodului izolat, schimbarea ordinii rândurilor și transpunerea cadrului grafului și imaginii. Dacă masa punctului este revendicată de alt simbol, se întrerupe cerneala ei sau se pierde continuarea rândului, se retrage doar ipoteza punctului nou. Sunt trei exemple de dezvoltare de pe o singură pagină.

Pe V1 capetele false scad de la 326 la 323, tijele false de la 299 la 296 și legăturile cap–tijă neverificabile de la 375 la 372. Punctele localizate cresc de la 123 la 124 din 212, cu 25 false. Se păstrează corespondențele anterioare și raportul ritmic, cu zero erori observate în 49 de grupuri condiționale. Din 471 de grupuri, 292 sunt complete structural.

Rămân 13 localizări false de capete în zona pauzelor de optime. Pe W-38, la 518 nu s-a confirmat continuitatea ansamblului propus, la 516 există semnale concurente de umplere și punte deschisă, iar la 513 și 517 începutul tijei presupuse nu are masă incidentă. Aceste patru cazuri rămân deschise.

### Coada întâlnește brațul pe portativ

După rest-inner-hook se rulează `sh integral/rest-branch.sh`. Etapa verifică o coadă cu capăt liber și rânduri succesive care continuă pe ambele părți. La W-38, pauza 517 are un arbore terminal cu două bifurcații și o primitivă comună. La 513, o masă și coada sunt legate printr-un segment de portativ. Se verifică trăsătura comună prin joncțiune și continuitatea prin masă pe imagine. Segmentul rămâne în portativ și asocierea este păstrată ca ipoteză.

Adnotările confirmă ambele portative, toate cele 96 și 49 de eșantioane ale muchiilor atribuite și cele 12 eșantioane ale contactului comun. Cele 19 perturbări simulate ale cernelii resping propunerile afectate. Transpunerea cadrului și a imaginii păstrează rezultatele pe V1. Rămân 321 de capete false, 294 de tije false și 370 de relații cap–tijă neverificabile. Nu se pierde nicio potrivire anterioară. Raportul ritmic este identic cu rest-inner-hook. Cele două cazuri provin din același manuscris și nu stabilesc generalizarea la alte scrieri.

### Capătul real al traseului și rotunjirea pe alb

După rest-branch se rulează `sh integral/rest-terminal.sh`, apoi `node integral/terminal-sample-audit.js`. Dacă un nod terminal are un singur pixel original și ultimul punct al muchiei este exact poziția calculată a nodului, verificarea folosește pixelul nodului pe o copie a traseului. Nu se caută cerneală în vecinătate. Graful și imaginea rămân intacte. Etapa verifică o bifurcație la ieșirea din masă, cu o singură primitivă pe ambele brațe și pe coadă, plus traversări succesive ale portativului.

La W-38, pauza 518, coordonata calculată a capătului ajungea prin rotunjire pe alb. Pixelul original aparține măștii, iar toate cele 67 de eșantioane verificate pe traseul cu capătul real sunt în mască. Auditul confirmă și portativul. Cele 11 perturbări resping propunerea, inclusiv când se șterge pixelul terminal. Transpunerea cadrului și a imaginii păstrează rezultatul pe cele 15 pagini. Acesta este un singur caz pozitiv de dezvoltare. Dintre cele șapte cazuri inițiale pe W-38 rămâne pauza 516 cu interpretări concurente.

Pe V1 rămân 320 de capete false, 293 de tije false, 369 de legături cap–tijă neverificabile și 10 confuzii ale capetelor cu pauze de optime. Se păstrează toate potrivirile anterioare și raportul ritmic, cu 49 de grupuri condiționale și zero erori observate. Nu se atribuie durate noi.

Auditul separat al primitivelor găsește 75 din 17958 de capete eligibile rotunjite pe alb, repartizate pe toate cele 15 pagini. Folosirea pixelului unic restabilește continuitatea fiecărei muchii afectate, fără pierderea vreunei muchii anterior valide în această probă. Doar etapa rest-terminal folosește această schimbare în detector. Pixelii respectivi ating 31 de referințe distincte de cap, tijă sau grindă. Cinci nu au o potrivire în rezultatele curente, grinda 272 pe W-04, capul 1 pe W-37, capetele 47 și 119 pe W-43 și tija 141 pe W-47. Suprapunerea nu demonstrează că rotunjirea a cauzat aceste omisiuni. Ele nu sunt incluse în recuperări.

### Contur separat și tijă cu două ramuri terminale

După rest-terminal se rulează `sh integral/detached-fork.sh`. Rezultatul anterior identificase cinci referințe neacoperite care ating capete rotunjite pe alb. Pe W-47, tija 141 are o bifurcație la capătul dinspre contur. Detectorul anterior cerea o terminație liberă și o clasificare prealabilă drept candidat de tijă. Etapa nouă acceptă două ramuri terminale independente etichetate prin aceeași primitivă ca traseul tijei. Se verifică pixelul unic al fiecărui capăt, continuitatea ansamblului, traversările de rând, ordinea pe portativ și unicitatea conturului închis compatibil. Absența contactului fizic rămâne explicită. Filtrul ritmic verifică și câmpul detachedEnd indiferent de eticheta etapei.

V1 confirmă capul gol 0, tija 141 și legătura lor pe W-47. Cu punctele calculate originale, verificarea continuității celor două ramuri eșuează. Pixelii reali o restabilesc. Această corecție singură nu rezolva bifurcația. Cele 13 perturbări de cerneală, pierderea etichetei uneia dintre ramuri și introducerea unui al doilea contur compatibil resping ipoteza. Transpunerea cadrului și a imaginii păstrează rezultatul pe cele 15 pagini. Este un singur exemplu pozitiv de dezvoltare.

Se ajunge la 2277/2542 capete principale, 2201/2337 tije și 2249/2540 legături cap–tijă. Localizările false rămân 320 de capete și 293 de tije, cu opt legături greșite și 369 neverificabile. Se păstrează toate potrivirile anterioare, 292/471 grupuri complete structural și raportul ritmic, cu 49 de grupuri condiționale și zero erori observate.

Celelalte patru cazuri rămân deschise. Pe W-43, capetele 47 și 119 aparțin fiecare unui acord de trei note cu o tijă deja localizată. Pe W-37, capul 1 și tija 54 sunt separate. La grinda 272 pe W-04, rotunjirea afectează o ramură terminală, iar două dintre cele trei note legate de grindă încă lipsesc. Niciuna dintre aceste patru referințe nu este contabilizată ca recuperată.

### Două ramuri de acord pe rânduri consecutive

După detached-fork se rulează `sh integral/chord-row-forks.sh`. Pe același traseu de tijă, două ramuri distincte leagă continuările rândurilor consecutive ale portativului. Fiecare are o bifurcație terminală cu cerneală verificată pe imagine. Etapa cere legătura ambelor joncțiuni cu capul deja localizat și respinge perechea dacă o altă tijă revendică aceleași muchii. Dimensiunile raportate provin din punctele ramurilor după detecție.

Pe W-43, adnotările confirmă capetele pline 47 și 48 pe tija 337, alături de capul 49 deja localizat. Centrele și cele 33, respectiv 35 de eșantioane ale ramurilor cu pixeli terminali reali sunt în măștile corespunzătoare. Sunt două capete dintr-un singur acord. Cele 19 întreruperi simulate ale cernelii și introducerea unei tije concurente resping perechea. Transpunerea cadrului și a imaginii păstrează rezultatul pe cele 15 pagini.

Acordul nu este rezolvat muzical. Capul 49 este încă interpretat drept gol, deși referința îl marchează plin. Primitiva 540 a ramurii capului 48 este revendicată și de ipoteza de grindă 0. Motorul păstrează această contradicție ca head-beam-conflict și nu emite evenimente ritmice pentru grup. Testele acoperă atât tija, cât și grinda concurentă. Avertismentul privind portativul se păstrează.

Pe V1 se ajunge la 2279/2542 capete principale și 2251/2540 legături cap–tijă. Rămân 320 de capete false, 293 de tije false, opt relații cap–tijă greșite și 369 neverificabile. Nicio potrivire anterioară nu se pierde. Cele 49 de grupuri ritmice condiționale rămân identice, cu zero erori observate. Se păstrează 292/471 grupuri complete structural.

În al doilea acord de pe W-43, motorul asociază două fragmente distincte aceleiași tije de referință 436. O ipoteză de steag revendică inclusiv traseul capului 119 și porțiuni din linia suplimentară. Capul 119 rămâne nerezolvat.

### Cap de acord și linie suplimentară în interiorul unui presupus steag

După chord-row-forks se rulează `sh integral/chord-flag-ledger.sh`. Etapa caută două fragmente ale aceleiași primitive care ajung în masa unui cap existent. La extremitatea exterioară portativului urmărește toate ramurile ipotezei de steag. Două brațe terminale încadrează traversarea, iar trăsătura dinspre exterior se bifurcă. Se verifică pe imagine continuitatea ansamblului prin masa de cerneală. Muchia de traversare aparține ambelor ipoteze de simbol. Semnalul cap-sau-steag păstrează lectura anterioară și blochează deducerea duratei din grupul afectat.

Pe W-43, adnotările confirmă capul plin 119, legătura cu tija 436 și linia suplimentară 447. Din 69 de eșantioane de muchie verificate, 16 apar numai în masca notei, 28 numai în masca liniei și 25 în ambele. Cele 15 întreruperi simulate ale cernelii retrag propunerea. Se resping și o ipoteză concurentă asupra aceleiași cerneli, pierderea unei componente și schimbarea primitivei comune. Transpunerea cadrului grafului și imaginii păstrează rezultatul pe cele 15 pagini. Există un singur exemplu pozitiv pentru această etapă.

Pe V1 se ajunge la 2280/2542 capete principale, 2252/2540 legături cap–tijă și 338/717 linii suplimentare. Ipotezele false de steag scad de la 116 la 115, cu aceleași 91/262 steaguri localizate. Se păstrează toate potrivirile anterioare, 320 de capete false, 293 de tije false, 239 de linii suplimentare false și opt relații cap–tijă greșite. Raportul ritmic rămâne identic, cu 49 de grupuri condiționale și zero erori observate. 292/471 grupuri sunt complete structural.

În acordul de pe W-43 sunt acum localizate toate cele trei capete 117, 118 și 119. Fragmentele 116, 29 și 32 corespund aceleiași tije de referință 436, dar sunt încă separate în motor. O verificare pe imagine a găsit un traseu continuu prin cele trei fragmente și masa capului 118. Dintre grinzile de referință 464 și 465, numai 464 are potrivire. Acordul nu este încă reconstruit integral.

### Traseu compus printr-un acord și două contacte cu grinzi

După chord-flag-ledger se rulează `sh integral/chord-splice.sh`. Etapa îmbină trei fragmente de pe aceeași primitivă printr-o joncțiune și prin masa comună a unui cap. Cere un traseu unic între contacte, cu cerneală continuă pe imagine. Separă cele două brațe libere ale unei ipoteze de grindă secundară de drumul către tija vecină. Păstrează fragmentele originale în semnalul de îmbinare. Auditul inversează operația și verifică egalitatea cu datele inițiale.

Singurul caz pozitiv este pe W-43. Capetele 117, 118 și 119 au în referință tija 436 și grinzile 464 și 465. Acoperirea fizică a eșantioanelor muchiilor în măștile respective este 124/126, 97/97 și 26/26. Verificarea tijei exclude interiorul masei comune, unde se verifică doar continuitatea cernelii. Transpunerea grafului și imaginii păstrează rezultatul pe toate cele 15 pagini. Fiecare dintre cele 13 întreruperi simulate retrage propunerea.

Limita reprezentării contează aici. Dreapta între extremitățile ansamblului a produs o tijă falsă și trei legături cap–tijă pierdute în evaluarea experimentală. Câmpurile x1…y2 păstrează segmentul inițial al tijei ancorate. Pentru traseul complet se folosesc edges în ordine și composite, cu traversarea masei înaintea ultimei muchii. Evaluatorul standard verifică numai segmentul inițial. Auditul separat verifică muchiile. Primitiva grinzii scurte se suprapune și peste grinda principală în evaluare. Grinda 465 era deja numărată la acoperire, însă lipsea legătura. Avertismentul cap-sau-steag rămâne activ și durata nu este dedusă.

Pe V1 se trece de la 1569 la 1570/1902 legături tijă–grindă, de la 14 la 12 duplicate de tijă și de la 237 la 234 numărători greșite ale grinzilor. Două dintre cele trei numărători eliminate provin din duplicate. Rămân 2280/2542 capete principale, 2201/2337 tije și 572/703 grinzi, cu 320, 293 și 31 localizări false. Se păstrează 2252/2540 legături cap–tijă, opt legături cap–tijă și 16 legături tijă–grindă greșite. Nicio potrivire anterioară pierdută. Rămân 292/471 grupuri complete structural. Raportul ritmic este identic, cu 49 de grupuri condiționale și zero erori observate.

### Contact direct și atribuire indirectă prin portativ

După chord-splice se rulează `sh integral/chord-incidence.sh`. Pentru o atribuire peste un gol, etapa urmărește linia de portativ până la o altă tijă care traversează joncțiunea. De acolo o ramură trece printr-o bifurcație cu aceeași linie de portativ și ajunge la cap. Verificarea folosește continuitatea pe imagine și incidența celulei centrului cu ramura terminală. Semnalul cap-sau-acord păstrează atribuirea anterioară și blochează deducerea duratei. Tija eliberată rămâne fără cap.

Pe W-43, adnotările confirmă legătura 177–521. Acesta este singurul caz pozitiv. Toate cele șase întreruperi simulate, o tijă concurentă și revendicarea ramurii de un alt simbol retrag propunerea. Transpunerea cadrului, grafului și imaginii păstrează rezultatul pe cele 15 pagini. Auditul inversează modificările și verifică toate potrivirile anterioare.

Legăturile cap–tijă recuperate cresc de la 2252 la 2253/2540. Rămân opt greșite și 368 neverificabile, față de 369. Nu se modifică localizările, cele 292/471 grupuri complete structural sau raportul ritmic cu 49 de grupuri condiționale și zero erori observate. Numărul de grupuri complete nu certifică reconstrucția întregii partituri.

### Două mase de cap pe aceeași primitivă de tijă

După chord-incidence se rulează `sh integral/chord-mass-chain.sh`. Etapa urmărește o tijă fără sens decis care leagă două mase distincte, fiecare cu un singur cap localizat. Un fragment deja atașat primului cap trebuie să aparțină aceleiași primitive. Traseul până la prima masă trebuie să fie unic. Continuitatea până la a doua se verifică pe imagine folosind prima masă și muchiile interne ale acesteia. Se păstrează segmentul inițial, traseul compus, ipotezele concurente despre tije și avertismentele privind umplerea. Ambele durate rămân deschise.

Pe W-46, capetele 273 și 274 au tija comună 503. Toate cele 105 eșantioane ale muchiilor tijei se află în masca de referință. Interiorul masei este verificat pentru continuitate, fără a-l atribui integral tijei. Este un singur caz pozitiv. Cele șase întreruperi simulate, adăugarea unei tije sau a unui cap concurent, pierderea contactului la ieșirea din masă și revendicarea unei muchii de către alt simbol retrag propunerea. Testul de transpunere omitea coordonatele segmentelor x1,y1 și x2,y2. După corectarea transformării intrării, cele trei etape chord-splice, chord-incidence și chord-mass-chain păstrează rezultatele pe toate cele 15 pagini.

Pe V1 se trece de la 2253 la 2254/2540 legături cap–tijă și de la 12 la 11 duplicate de tijă. Dispare o numărătoare corectă de grinzi aferentă duplicatului. Rămân opt legături cap–tijă greșite și 368 neverificabile. Se păstrează cele 292/471 grupuri complete structural și raportul ritmic cu 49 de grupuri condiționale și zero erori observate. Separat, motorul C++ a reprodus referința Pen Test, cu 86/86 la m.onest. Acest test C++ nu execută etapele experimentale JavaScript.

Dintre cele nouă legături lipsă cu ambele obiecte localizate, șapte țin de grupuri cu grinzi și două au cerneală comună fără grinzi. Pe W-46, tija 337 întâlnește candidați la ambele capete. Simpla incidență nu decide care cap îi aparține. Pe W-37, capul 1 și tija 54 sunt separate în imagine. Atribuirea lor rămâne deschisă.

### Tije care urmăresc marginea unui cap

După chord-mass-chain se rulează `sh integral/chord-rim.sh`. Verificarea inițială a găsit zece candidați de tijă izolată cu ambele extremități pe un inel. Doi corespund unor tije reale. Această proprietate singură nu justifică retragerea tijei.

Etapa cere o muchie a conturului între extremitățile fragmentului, o singură masă și un singur cap în ea, o față închisă fără linie de portativ pe contur și o tijă exterioară distinctă incidentă în masă. Verifică cerneala conturului, masa și intrarea tijei pe imagine. Tija exterioară fie are deja același cap, fie îi fusese atribuit un cap separat printr-un gol la extremitatea opusă. În al doilea caz păstrează în arhivă și atribuirea peste gol și liniile suplimentare rămase fără cap. Toate modificările se inversează în audit. Umplerea și durata rămân deschise.

Pe W-43, tija 281 primește capul 272. Ipoteza concurentă folosea litera s și o porțiune dintr-un legato. Pe W-46 se păstrează legăturile capetelor 61 și 274 cu tijele 320 și 503. Se retrag cele trei tije de pe contururi. Eșantioanele muchiilor sunt în măștile capetelor în 58/58, 54/54 și 55/55 de cazuri. Toate cele 11 întreruperi simulate retrag propunerea, la fel și umplerea feței, o altă tijă incidentă, un cap concurent sau o revendicare a muchiilor. Inversarea muchiilor a expus folosirea poziției în listă în locul ID-ului în chord-rings. După corectare trec chord-path-test și verificările de inversare și transpunere pe V1.

Pe cele 15 pagini se păstrează 2280/2542 capete principale, 2201/2337 tije, 572/703 grinzi și 338/717 linii suplimentare. Localizările false scad de la 320 la 319 pentru capete, de la 293 la 290 pentru tije și de la 239 la 238 pentru linii suplimentare. Rămân 31 de grinzi false. Legăturile cap–tijă cresc de la 2254 la 2255/2540, cu opt greșite și 364 neverificabile față de 368. Nicio potrivire anterioară pierdută. Rămân 292/471 grupuri complete structural. Raportul ritmic este identic, cu 49 de grupuri condiționale și zero erori observate.

### Contur și tijă separate printr-o regiune albă

După chord-rim se rulează `sh integral/chord-rim-gap.sh`. Se verifică dacă fragmentul atribuit unei tije este pe conturul închis al unui cap și dacă o ramură liberă a conturului mărginește aceeași față cu extremitatea unei trăsături care întâlnește în ordine linii consecutive ale portativului. Se cere unicitatea perechii dintre candidații compatibili. Semnalul contur-prin-gol arhivează trăsăturile anterioare. Contactul este marcat detached. Regiunea albă rămâne necompletată. Unicitatea în acest set de ipoteze nu dovedește intenția autorului.

Pe W-21, adnotările confirmă tija 313 și legătura cu capul 153. Sunt în mască 60/61 eșantioane de tijă și 26/26 eșantioane de contur și ramură terminală. Este un singur exemplu pozitiv. Cele șase întreruperi simulate, revendicarea cernelii de un simbol, umplerea feței interioare, pierderea unei incidențe cu regiunea albă și o a doua atribuire a trăsăturii retrag propunerea. Inversarea ordinii și a sensului muchiilor și transpunerea cadrului, grafului și imaginii păstrează rezultatul.

Pe V1 se trece de la 2201 la 2202/2337 tije și de la 290 la 289 de tije false. Legăturile cap–tijă cresc de la 2255 la 2256/2540, cu opt greșite și 363 neverificabile față de 364. Nicio potrivire anterioară pierdută. Raportul ritmic este identic, cu 49 de grupuri condiționale și zero erori observate. Se păstrează 292/471 grupuri complete structural.

### Contururi cu ramuri care continuă pe portativ

După chord-rim-gap se rulează `sh integral/chord-rim-return.sh`. Pentru o față cu o singură masă se verifică drumul de întoarcere de la extremitatea fragmentului la masă, fără a folosi din nou fragmentul. Se cere ca drumul să fie unic și să închidă un ciclu pe cerneală. Ramurile incidente rămân în graf, inclusiv continuările portativului. Se acceptă și o tijă exterioară care traversează masa printr-un contact documentat de etapa chord-mass-chain. La o grindă ambiguă pe portativ, avertismentul păstrează joncțiunea și fragmentul concurent prin rimAlternative, fără a atribui contactul tijei de la celălalt capăt al masei.

Pe W-46 se păstrează perechile 273–503, 145–379, 95–352 și 5–280. Pe W-47 se păstrează 383–287. Cele cinci tije eliminate corespundeau unor porțiuni din contururile capetelor. Referințele confirmă 240/240 eșantioane de contur. Testele resping fiecare dintre cele 17 întreruperi simulate, muchii concurente pe oricare parte a ciclului și un conflict suplimentar nerezolvat. Se verifică și transpunerea, inversarea ordinii și a sensului și restaurarea exactă a intrării. Sunt doar două pagini cu rezultate pozitive.

Pe V1, tijele false scad de la 289 la 284 și legăturile cap–tijă neverificabile de la 363 la 358. Rămân 2202/2337 tije, 2256/2540 legături cap–tijă, opt legături cap–tijă greșite și 292/471 grupuri complete structural. Față de etapa chord-mass-chain, toate cele trei etape ale contururilor păstrează raportul ritmic identic, cu 135 de evenimente în 49 de grupuri condiționale și zero erori observate. Nu se deduce durata din forma conturului.

### Două mase și două trasee comune unui presupus grup cu grindă

După chord-rim-return se rulează `sh integral/grid-pair.sh`. Etapa verifică un grup cu o grindă deja contestată. Contractă masele la nivelul ipotezei de circuit, păstrând toate ramurile în graful inițial. Două trasee distincte trebuie să participe la circuit și fiecare trebuie să continue în afara lui la ambele capete. Se cere ca cele două mase de pe circuit să corespundă celor două capete propuse și ca grupul să fie închis față de celelalte note. Conexitatea se verifică pe pixelii muchiilor și ai maselor, fără desenarea unor segmente între ele. Trăsăturile, asocierile și semnalele anterioare sunt arhivate. Auditul reface exact intrarea.

Pentru asocierea provizorie a semnului se cere ca o muchie de portativ să lege direct semnul de contactul tijei din masa capului următor. Se verifică ordinea, prezența notei anterioare, absența unei bare intermediare și unicitatea destinației. Pentru o asociere anterioară care folosea tijele retrase ca repere se recalculează dovezile. Dacă nu se păstrează asocierea, modificările paginii se abandonează. Nu se deduce înălțimea sonoră.

Pe W-38 sunt confirmate semnele 434 și 444 și legăturile cu capetele 159 și 151. În măștile diezilor se află 105/105 și 87/89 dintre eșantioanele muchiilor propuse. Cele două puncte rămase de pe muchia 2663 sunt în masca liniei 797 de portativ. Măsurarea nu certifică segmentarea integrală a celor două simboluri. Ambele exemple pozitive provin de pe aceeași pagină.

Cele 19 întreruperi separate ale cernelii retrag propunerea corespunzătoare. Testele acoperă și revendicarea cernelii, o tijă externă în grup, o asociere concurentă, pierderea unui reper necesar, dublarea notei candidate, introducerea unei bare și întreruperea contactului prin portativ. Transpunerea cadrului, imaginii și grafului și inversarea muchiilor păstrează rezultatele.

Pe V1 se retrag patru capete false (319 → 315), cinci tije false (284 → 279) și două grinzi false (31 → 29). Se păstrează 2280/2542 capete principale, 2202/2337 tije și 572/703 grinzi. Legăturile cap–tijă neverificabile scad de la 358 la 353. Se păstrează 2256/2540 legături cap–tijă și 1570/1902 legături tijă–grindă, cu opt și respectiv 16 greșite. Cele 292/471 grupuri complete structural și raportul celor 49 de grupuri ritmice condiționale rămân identice, cu zero erori ritmice observate.

### Două trasee printr-o singură masă

După grid-pair se rulează `sh integral/grid-crossing.sh`. Pentru o presupusă notă izolată se verifică dacă prin masa ei trec două primitive distincte, fiecare cu intrare proprie în ciclu și cu ramuri în afara ciclului la ambele capete. Se păstrează portativul, inclusiv unde o muchie aparține simultan unui rând și unei primitive. Traseele și interiorul masei trebuie să fie conexe pe imaginea originală. O avertizare care menționa tija doar ca vecină rămâne activă pentru celelalte tije. Asocierile anterioare dependente de acea tijă se recalculează.

Pe W-38 apar diezii 417 și 424. Măștile de referință includ 107/109 și 109/112 eșantioane ale muchiilor. Se confirmă asocierea 424–31. Semnul 417 precedă un acord cu două capete, iar atribuirea lui rămâne deschisă în această etapă. Toate cele 22 de întreruperi separate retrag propunerea corespunzătoare. Sunt verificate inversarea muchiilor, transpunerea, apariția unei revendicări concurente și restaurarea intrării.

Pe V1 capetele false scad de la 315 la 313, tijele false de la 279 la 277 și legăturile cap–tijă neverificabile de la 353 la 351. Se păstrează toate potrivirile anterioare și cele 292/471 grupuri complete structural. Raportul ritmic al celor 49 de grupuri condiționale rămâne identic, cu zero erori observate. Există o singură pagină cu rezultate pozitive.

### Asocierea simultană a alterațiilor cu capetele unui acord

După grid-crossing se rulează `sh integral/chord-signs.sh`. Rezultatele sunt în `data/int-results/chord-signs.json` și `data/int-results/chord-signs-totals.json`. Pentru o tijă și toate capetele ei, etapa caută o asociere completă între semnele precedente și masele capetelor. Fiecare pereche trebuie să aibă contact printr-o muchie de portativ verificată pe imagine. Se impun ordinea contactelor, unicitatea asocierii, lipsa unei bare intermediare și absența unui conflict cu armura. Contactele multiple între aceleași obiecte rămân dovezi pentru o singură pereche. Sunt acceptate și note cu un singur cap. Fiecare rezultat este o ipoteză. Câmpul readings păstrează lecturile admisibile. Efectul asupra înălțimii sonore rămâne deschis.

Pe W-38, tija 196 are capetele 25 și 22. Primul are două contacte cu semnul 417, al doilea unul cu semnul 418. Pierderea unui contact redundant păstrează perechea, pierderea tuturor contactelor unui semn retrage propunerea întregului acord. Pe W-47, prima variantă a legat semnul 538 din armură de capul 88. Presupusa notă precedentă avea tija pe alt portativ și o avertizare de apartenență ambiguă. Etapa cere acum un reper anterior cu apartenență coerentă la portativ. Această cerință lasă deschisă și o asociere corectă de pe W-40, unde tija precedentă este atribuită altui portativ.

Pe V1 se trece de la 21 la 46 de perechi distincte din 317 între alterații și capete principale. Auditul verifică toate cele 46 prin suprapunerea cu o singură mască de alterație, relația din ambele sensuri și excluderea armurilor. Cele 25 noi provin din 24 de grupuri pe opt pagini. Dintre ele, 13 au o singură lectură de diez. Pentru alte 12 rămân deschise ambele lecturi becar și diez, deși adnotările disting nouă becari și trei diezi. Cele 2800/2874 de eșantioane în măștile corespunzătoare descriu muchiile propuse, fără a evalua exhaustiv segmentarea.

Verificările includ întreruperea celor 29 de contacte, dublarea unui semn, o asociere concurentă, introducerea unei bare, un conflict de portativ sau armură, inversarea muchiilor și transpunerea pe toate paginile. După eliminarea legăturilor noi, datele sunt identice cu intrarea. Raportul ritmic este neschimbat, cu 135 de evenimente în 49 de grupuri condiționale și zero erori observate.

### Ramurile alterațiilor după reunirea cernelii comune

După etapa `chord-signs`, rulează `sh integral/sign-branches.sh`. Rezultatele pe simbol se găsesc în `data/int-results/sign-branches.json`. Detectorul primește graful și imaginea. Numai auditul citește adnotările.

În stratul relațiilor, reunim local nodurile unei mase numai când pixelii porturilor, ai masei și ai muchiilor interne sunt conexi pe imagine. Păstrăm graful, portativele și toate ramurile. Pe un singur circuit căutăm două ramuri simple din puncte distincte, cu extremități de o parte și de alta în ordinea portativului. Dacă există ramuri suplimentare în intervalul circuitului, cerem și continuitatea celor două trăsături pe contur prin puncte distincte. Acestea susțin ipoteza de becar. Două trăsături diferite care apar fiecare la două extremități opuse, cu patru capete distincte, susțin ipoteza de diez. Numărul punctelor de ramificare singur ar confunda inclusiv un diez de pe W-38 cu un becar. Ordinea se măsoară în cadrul portativului. O trăsătură fragmentată poate lăsa semnul nedecis.

Pe 15 pagini V1, dintre 42 de semne ambigue, 9 primesc ipoteza de becar și 3 de diez. Cele 12 corespund fiecare unei singure măști de alterație, distincte pe pagină, cu clasa corectă. Suprapunerea verifică identificarea, fără a garanta conturul complet. Cinci aveau deja o legătură cu un cap, patru becari și un diez. Rămân 30 de semne ambigue, dintre care 7 legate de capete. Acoperirea legăturilor rămâne 46/317. Etapa păstrează citirile anterioare în `branchProof.before` și nu decide înălțimea muzicală.

Verificări pe V1 cu inversarea ordinii și a sensului muchiilor, transpunere, 38 de întreruperi individuale ale contururilor și 5 retrageri ale dovezilor de trăsătură. Restaurarea reproduce integral intrarea. Raportul ritmic rămâne identic, cu 135 de evenimente în 49 de grupuri condiționale și zero erori observate. Se păstrează inclusiv cele 8 asocieri cap–tijă greșite și 351 neverificabile.

### Contactele directe dintr-o masă cu doi lobi

După `sign-branches`, rulează `sh integral/lobe-ports.sh`. Rezultatul se află în `data/int-results/lobe-ports.json`.

O masă comună a produs toate cele patru legături între două capete și două tije. Pentru a separa contactele, etapa caută câte un cap, un lob, un punct de intrare al tijei și o traversare a portativului de fiecare parte a șeii, în ordinea dată de cadrul portativului. Cele două traversări trebuie să aparțină unor linii distincte. Fiecare traseu local trebuie să fie conex pe imagine folosind numai partea sa din masă și muchiile aferente. Portativul și imaginea rămân intacte. Etapa folosește lobii deja extrași fără comparații de raze sau lungimi.

Pe W-46 rămân contactele directe 49–307 și 50–312 în numerotarea adnotărilor. Contactele încrucișate rămân ipoteze explicite în semnalul `contact-prin-alt-lob`. Acesta blochează emiterea de evenimente ritmice într-un eventual grup cu grinzi afectat. Atribuirea vocilor rămâne deschisă. Pe cele 15 pagini V1 se păstrează exact aceleași 2256/2540 de legături corecte și 351 neverificabile. Legăturile greșite scad de la 8 la 6. Raportul ritmic este identic, cu 135 de evenimente condiționale în 49 de grupuri și zero erori observate.

Un singur grup V1 satisface condițiile. Generalizarea la alte manuscrise rămâne de verificat. Testele acoperă inversarea muchiilor, transpunerea inclusiv a lobilor și șeii, întreruperea fiecăreia dintre cele șase muchii martor, schimbarea fiecărui capăt de tijă, retragerea șeii, restaurarea integrală a intrării și blocarea ritmului într-un grup sintetic cu atribuiri concurente. Pe W-05, cele două capete asociate aceleiași tije sunt în mase separate, deci această explicație nu se aplică.

### Capătul tijei și o legătură peste un gol de hârtie

După `lobe-ports`, rulează `sh integral/gap-owner.sh`. Rezultatele pe simbol se află în `data/int-results/gap-owner.json`.

O tijă fără grinzi are două capete de notă candidate în mase diferite. Etapa verifică traseul tijei între extremități și cere la capătul considerat anterior liber o singură traversare locală către masa unui cap. O trăsătură distinctă de liniile portativului trebuie să fie eșantionată pe toate muchiile traversării. Aceste muchii pot aparține și portativului. Traseul și masa trebuie să fie conexe pe imagine. Pentru celălalt cap, explorarea tuturor pixelilor vecini inclusiv pe diagonală confirmă că masa aparține unei componente separate chiar și cu portativul prezent.

Pe W-05, tija 250 păstrează legătura cu capul 38. Capul 37 rămâne vizibil, iar legătura peste gol cu 250 trece în semnalul reversibil `contact-prin-gol`. Durata lui 37 rămâne nedecisă. Semnalul de punct posibil păstrează obiectul de cerneală și referința la cap fără asocierea cu tija 250. Referința adnotată pentru 37 este tija 261, aflată ea însăși într-o componentă separată. Acea legătură lipsește în continuare. Un gol singur nu exclude o legătură muzicală.

Pe V1 se păstrează exact cele 2256/2540 de perechi corecte și 351 neverificabile. Perechile greșite scad de la 6 la 5. Un singur grup a îndeplinit condițiile. Testele retrag soluția la întreruperea fiecăreia dintre cele patru muchii, retragerea traversării sau a trăsăturii independente și conectarea artificială a componentei separate. Sunt verificate și transpunerea, inversarea muchiilor, restaurarea intrării și blocarea ritmului într-un grup sintetic cu semnal nerezolvat. Raportul ritmic pe 15 pagini rămâne identic, cu 135 de evenimente condiționale în 49 de grupuri și zero erori observate.

Două dintre cele cinci erori rămase corespund pe W-46 aceleiași tije de referință 475. Trei segmente din graful curent se succed pe aceeași trăsătură, iar două revendică același cap intermediar. Această situație cere verificarea continuității prin joncțiuni și a apartenenței la capul terminal.

### O tijă continuă prin joncțiuni intermediare

După `gap-owner`, rulează `sh integral/terminal-shaft.sh`. Rezultatele pe simbol se află în `data/int-results/terminal-shaft.json`.

Etapa cere un lanț unic de fragmente pe aceeași trăsătură, de la un capăt liber până la un cap gol terminal. Traseul independent din graful cernelii trebuie să treacă prin aceleași joncțiuni în aceeași ordine. La fiecare cap intermediar, două fragmente revendică același punct de contact. Circuitul simplu al capului terminal întâlnește traseul numai la capăt. Verificarea pe imagine cere cerneală conexă pe traseu și contur și hârtie în interior. Apartenența muzicală a capetelor intermediare rămâne deschisă. Semnalul reversibil `tijă-prin-joncțiuni` păstrează vechile atribuiri și blochează emiterea de evenimente ritmice dintr-un eventual grup afectat.

Pe W-46, segmentele 179, 190 și 195 se reunesc într-o tijă. Adnotările confirmă tija 475 și legătura cu capul 245. Capul 244 rămâne prezent fără durată afirmată. Incertitudinile de umplere și portativ persistă. Pe cele 15 pagini V1, legăturile cap–tijă greșite scad de la 5 la 3, dublurile de tijă de la 11 la 9. Toate cele 2256/2540 de perechi corecte și 351 neverificabile se păstrează. Pe W-46 evaluările exacte ale numărului de grinzi pe segmente scad de la 182 la 180 prin eliminarea celor două copii fără grinzi. Numărul de tije de referință regăsite rămâne 222 pe acea pagină. Raportul ritmic pe V1 rămâne identic, cu 135 de evenimente condiționale în 49 de grupuri și zero erori observate.

Un singur grup V1 a îndeplinit condițiile. Testele acoperă nouă întreruperi separate de muchie, o rută concurentă, revendicări de grindă, schimbarea punctelor de contact, lipsa sau contaminarea interiorului de hârtie, inversarea muchiilor, transpunerea și restaurarea integrală a intrării. Modulul anterior `shaft-chain.js` este neschimbat și verificat cu `node integral/cross-test.js`.

La cealaltă eroare de pe W-46, regiunea de hârtie 915 nu are un ciclu complet în lista proprie de muchii. Graful include o muchie suplimentară care închide traseul în imagine. Separarea celor două capete rămâne de verificat.

### Două contururi tangente în spații vecine

După `terminal-shaft`, rulează `sh integral/twin-rim.sh`. Rezultatele se află în `data/int-results/twin-rim.json` și `data/int-results/head-stem-disagreements-twin-rim.json`.

O listă incompletă de muchii ale unei regiuni de hârtie poate ascunde un circuit. Etapa examinează toate muchiile existente între nodurile frontierei. După îndepărtarea ramurilor terminale din graful local, fiecare contur trebuie să fie un circuit simplu, cu cerneală conexă pe imagine. O explorare pe patru vecini verifică dacă doar pixelii conturului și ai joncțiunilor sale închid zona de hârtie. Se cer două asemenea circuite cu o singură joncțiune comună, în spații vecine, cu o incidență la linia dintre ele. Un contur care folosește o muchie confirmată de portativ rămâne ambiguu. Tija trebuie să atingă direct un singur circuit. Graful sursă și portativele se păstrează integral.

Pe W-46, muchia 3208 există în graf, deși lipsește din frontiera regiunii 915. Verificarea confirmă contururile regiunilor 895 și 915. Adnotările confirmă capul 270 separat și legătura 271–501. Motorul păstrează duratele nedecise. Este singurul caz V1 acceptat în această etapă. Capetele principale regăsite cresc de la 2280 la 2281 din 2542, cu aceleași 313 localizări false. Legăturile cap–tijă corecte cresc de la 2256 la 2257 din 2540. Cele greșite scad de la 3 la 2, iar 351 rămân neverificabile.

Testele acoperă 11 întreruperi separate de muchie, contaminarea fiecărui interior, retragerea frontierelor, o revendicare de alterație, schimbarea contactului tijei, inversarea muchiilor, transpunerea și restaurarea intrării. Raportul ritmic rămâne identic, cu 135 de evenimente condiționale în 49 de grupuri și zero erori observate.

Cele două dezacorduri rămase sunt măsurate separat în audit, fără a modifica referințele sau scorul.

- W-33. Capul 643 de pe portativul 834 este legat de tija 504. Adnotarea indică în schimb tija 666 și grinda 669. Tija 504 aparține capului 498 de pe portativul 833. Nici perechile de referință nu prezintă contact între măști, inclusiv pe diagonală.
- W-40. Perechea 308–176 lipsește în ambele sensuri din adnotare, deși măștile împart 141 de pixeli confirmați pe imagine. Capul 308 are aceeași grindă 249 și același portativ 601 ca proprietarii adnotați 309 și 310. Aceasta este o discrepanță de verificat. Suprapunerea singură nu dovedește apartenența muzicală.

### Cap detașat la extremitatea opusă a tijei

După `twin-rim`, rulează `sh integral/opposed-ledger.sh`. Rezultatele pe simbol se află în `data/int-results/opposed-ledger.json`. Scriptul execută și auditul dezacordurilor rămase.

Pentru o legătură propusă anterior peste un gol de hârtie, verificăm dacă o linie exterioară a portativului se interpune între tijă și cap. Traseul unic al tijei trebuie să ajungă în cealaltă linie exterioară, cu cerneală de ambele părți ale joncțiunii. Dincolo de acest capăt cerem o singură masă disponibilă, traversată de brațele opuse ale aceleiași trăsături. Aceasta trebuie să cuprindă în ordinea portativului atât centrul masei, cât și extremitatea tijei. Un alt portativ interpus sau o revendicare concurentă invalidează propunerea. Semnalul reversibil păstrează atribuirea veche, iar legătura nouă rămâne explicit detașată. Duratele și umplerea capului nou rămân deschise.

Pe W-33, singurul caz V1 acceptat, auditul confirmă capul 498, legătura cu tija 504 și linia suplimentară 500. Capul 643 rămâne vizibil cu portativul marcat ambiguu și fără legătură afirmată. Referința îl leagă de tija 666 și grinda 669. Traseul din graful cernelii între două extremități prin grinda respectivă este conex, dar nu stabilește singur care capete le aparțin.

Pe 15 pagini, capetele principale recuperate cresc de la 2281 la 2282 din 2542, cu aceleași 313 localizări false. Liniile suplimentare de referință regăsite cresc de la 338 la 339, cu 238 de propuneri false. Legăturile cap–tijă corecte cresc de la 2257 la 2258 din 2540. Rămân o legătură greșită conform adnotării pe W-40, 351 neverificabile și 282 perechi de referință lipsă. Auditul verifică toate potrivirile vechi și restaurarea integrală a intrării.

Testele includ nouă întreruperi separate de muchie, retragerea traversării masei, lipsa unui pixel din masă, o revendicare concurentă, mutarea extremității, inversarea muchiilor și transpunerea. Raportul ritmic pe V1 rămâne identic, cu 135 de evenimente în 49 de grupuri condiționale și zero erori observate.

### Două tije cu linii suplimentare și o punte comună

După `opposed-ledger`, rulează `sh integral/ledger-bridge.sh`. Rezultatele se află în `data/int-results/ledger-bridge.json`. Auditul independent al contactelor folosește `node integral/beam-reference-contacts.js` și scrie `data/int-results/beam-reference-contacts.json`.

Etapa pornește de la un cap fără tijă, cu trăsătura inițială identificabilă. De la capetele unei punți de cerneală urmărește două trasee disjuncte. O trecere între fragmente cere eșantioane ale aceleiași trăsături pe ambele. Traseele trebuie să întâlnească aceeași succesiune de rânduri și să fie vecine pe linia exterioară. Între extremități și capete se caută două serii ordonate de trăsături separate, fiecare cuprinzând în ordinea portativului capul și extremitatea corespunzătoare. Seriile au același număr de trepte intermediare. Capul nou este o ramură care întâlnește încă o linie suplimentară la o joncțiune cu două brațe opuse. Atribuirile concurente blochează propunerea. Vechea ipoteză de punct se păstrează în istoric.

Pe W-33, singurul caz V1 acceptat, sunt confirmate perechile 643–666 și 646–667, inclusiv capul nou 646. Auditul verifică individual liniile suplimentare 656, 657, 658 pentru prima notă și 645, 659, 660, 661 pentru a doua. Ambele legături cap–tijă traversează goluri de hârtie. Duratele și umplerea capului nou rămân deschise.

Pe toate cele 15 pagini, capetele principale regăsite cresc de la 2282 la 2283, tijele de la 2202 la 2204, liniile suplimentare de la 339 la 346 și perechile cap–tijă de la 2258 la 2260 din 2540. Localizările false rămân 313 capete, 277 tije și 238 de linii suplimentare. Propunerile false de punct scad de la 25 la 24. Rămân o pereche cap–tijă greșită conform referinței și 351 neverificabile. Raportul ritmic este identic, cu 135 evenimente în 49 de grupuri condiționale și zero erori observate. Verificările includ 21 de întreruperi separate de muchie, 12 revendicări concurente, eliminarea traversării la joncțiune, inversarea muchiilor, transpunerea și restaurarea integrală a intrării.

La ambele contacte există cerneală care trece dincolo de punte. Etapa păstrează explicit o grindă posibilă și ambele opțiuni pentru fiecare tijă. Nu a adăugat o grindă confirmată în scor. În V1 masca grinzii 669 împarte 33 de pixeli cu tija 666 și 38 cu 667. Doar capul 643 indică grinda în adnotare. Pentru 110 din 703 grinzi evaluatorul deduce o singură tijă prin capetele asociate. Șapte dintre aceste 110 măști se suprapun pe imagine cu tija indicată și cu încă una. Contactul fizic singur nu demonstrează o omisiune în adnotare. Scorul și fișierele de referință rămân nemodificate de acest diagnostic.

### Fragmente de armură cu bemoli după chei diferite

După `ledger-bridge`, rulează `sh integral/flat-prefix.sh`. Rezultatele pe semn se află în `data/int-results/flat-prefix.json`.

Stratul relațiilor urmărește ramurile de cerneală dintre contactele cu portativul. Rândurile rămân în graf și servesc ca repere de incidență. O ramură liberă și o bifurcație sunt necesare pentru fiecare propunere. La reunirea nodurilor unei mase, o muchie care revine în aceeași masă contribuie cu două incidențe. Verificarea pe imagine cere cerneală conexă pentru componente și suport pentru muchiile rândurilor. O legătură cu o grindă, o revendicare de simbol sau o dependență externă blochează reclasificarea.

Stratul muzical compară primele trei componente de după cheie cu pozițiile Si♭, Mi♭, La♭. Ipoteza cere aceeași succesiune pe alt portativ al paginii sub altă cheie, Sol sau Fa. Incidențele pot fi incomplete în scris. O componentă care nu trece verificarea rămâne în interpretarea inițială. Nici tonalitatea, nici completitudinea armurii nu sunt afirmate. Semnalul păstrează elementele anterioare pentru restaurare.

Auditul pe 15 pagini V1 confirmă 15 bemoli distincți în cinci armuri de pe W-01 și W-43. Fiecare semn se suprapune unei singure măști de alterație, iar cele trei referințe ale unui fragment aparțin aceleiași armuri în ambele sensuri. Din 984 de eșantioane de muchie, 962 se află în măștile respective. Această verificare nu măsoară segmentarea completă.

Capetele false scad de la 313 la 303, tijele false de la 277 la 267 și legăturile cap–tijă neverificabile de la 351 la 340. Se retrage și un steag fals. Rămân intacte potrivirile pentru 2283 de capete principale, 2204 tije și 2260 de perechi cap–tijă. Dezacordul de pe W-40 rămâne în scor. Raportul ritmic este identic, cu 135 de evenimente în 49 de grupuri condiționale și zero erori observate.

Testele acoperă câte o întrerupere și o revendicare concurentă la fiecare dintre cele 15 semne, lipsa unei chei diferite, o relație externă, o ramificare în masa comună, inversarea ordinii și sensului muchiilor, transpunerea și restaurarea integrală a intrării. Din cele 46 de capete false rămase peste alterații, 19 apar în armuri și 27 lângă capete principale pline, conform adnotărilor.

### Perechi de bemoli după chei diferite

Rulare după etapa precedentă cu `sh integral/flat-pair.sh`. Pentru o pereche Si♭–Mi♭ se cer două portative cu chei diferite, fiecare cu ambele componente libere de interpretări ca note și fără un fragment deja înregistrat. Se verifică doar începutul succesiunii. Restul armurii și tonalitatea rămân deschise.

Pe toate cele 15 pagini V1 apar două fragmente suplimentare, ambele pe W-21. Cele patru semne corespund unor bemoli distincți din armurile 577 și 585. Din 325 de eșantioane, 318 sunt în măștile de referință. Evaluarea anterioară a simbolurilor și relațiilor este identică pe fiecare pagină. Auditul separat al fragmentelor măsoară corespondența ipotezelor și nu acordă puncte pentru note. Împreună cu etapa precedentă sunt 19 bemoli în șapte fragmente.

### Fa♯ și Do♯ repetate după cheia Sol

Rulare după perechile de bemoli cu `sh integral/sharp-pair.sh`. Pentru un capăt liber cu un singur pixel sursă, verificarea folosește acel pixel în locul coordonatei subpixel rotunjite. Grafurile și imaginile originale rămân intacte. Verificarea cere o cale continuă în imagine, inclusiv în interiorul trăsăturii. Un nod cu mai mulți pixeli ori o intersecție își păstrează coordonatele.

Fiecare componentă are o ramificație și o incintă delimitată de propriile muchii, mase și contacte cu portativul. Stratul muzical caută după cheia Sol un prim semn pe rândul de sus, urmat de un al doilea între următoarele două rânduri. Cere repetarea pe un alt portativ. Sunt ipoteze de armură, fără concluzie despre tonalitate sau lungimea secvenței.

Pe 15 pagini V1, cele două fragmente de pe W-40 corespund armurilor 474 și 475. Patru diezi distincți, 502 din 511 eșantioane de muchie în măști. Un cap fals și o tijă falsă retrase, totaluri 302 și 266. Legăturile neverificabile scad la 339. Potrivirile anterioare și raportul ritmic sunt identice. Rămâne dezacordul cap 308 – tijă 176 pe W-40. Testele includ transpunerea, inversarea traseelor, eliminarea incintelor, 26 de întreruperi la capete, patru revendicări concurente și restaurarea integrală.

Pe W-33, la portativele 1 și 4, traseele individuale trec verificarea după folosirea capetelor originale. Reunirea lor cu masele încă nu dă un suport conex. Aceste cazuri rămân deschise.

### Contactele maselor în deschiderea după cheia Sol

Rulare cu `sh integral/sharp-ports.sh` după `sharp-pair`. Masca unei mase poate exclude chiar nodurile ei de contact. Verificarea cere un nucleu conex și acces la toți pixelii nodurilor declarate prin cerneală originală. Sunt excluse celelalte mase, nodurile străine și eșantioanele celorlalte trasee, inclusiv interpolarea între puncte. Procedura verifică existența conexiunii, fără a revendica pixelii intermediari sau a completa porțiuni lipsă. Probele sintetice includ o barieră între două eșantioane, o altă masă, un gol real și un nucleu deconectat.

Pe W-33, la portativele 1 și 4, două tije estimate aparțin unei singure trăsături în semnul de după cheie. Există ramificare la masa de pe primul rând și capete libere de ambele părți. Repetarea susține o ipoteză Fa♯. Pe V1 cele două semne corespund unor armuri distincte, cu 290/291 de eșantioane de muchie și 948/961 de pixeli ai maselor în măști. Capetele false scad de la 302 la 299, tijele false de la 266 la 262 și legăturile neverificabile de la 339 la 335. Sunt retrase două steaguri false. Potrivirile anterioare și raportul ritmic sunt identice.

Extinderea pe rânduri din aceeași etapă permite suprapunerea proiecțiilor cheii și semnului atunci când există o muchie directă de la cheie la semn pe fiecare rând atins, în ordinea citirii. Dacă trăsătura a produs o tijă cu mai multe capete, este obligatorie și confirmarea pe un portativ diferit prin cazul cu două tije estimate pe aceeași trăsătură. Muchiile portativului rămân contacte. Pe portativul 3 din W-33, eliminarea oricăreia dintre cele trei legături directe din dovada cheii invalidează ipoteza.

Rezultatul cumulat al etapei față de `sharp-pair` pe toate cele 15 pagini este de trei diezi confirmați în trei armuri, cu 400/402 eșantioane de muchie și 1455/1486 pixeli ai maselor în măști. Sunt retrase cinci capete false, cinci tije false, două steaguri false și șase legături neverificabile. Rămân 297 de capete false, 261 de tije false și 333 de legături neverificabile. Testele acoperă 19 întreruperi la capete, trei revendicări concurente și întreruperi în toate cele patru mase.

### Audit independent al punctelor de prelungire

`node integral/dot-ownership.js --sharp-ports` scrie detaliile pe obiect în `data/int-results/dot-ownership-sharp-ports.json`. Referințele sunt citite numai în audit. Scorul de localizare indică 124/212 adnotări și 24 de ipoteze false. Auditul relației cere suprapunerea măștii, un singur cap corespunzător în ambele sensuri și corespondență unu la unu între masele semnalului și punctele adnotate. Trec 109/212. Acestea sunt ipoteze cu suport, iar confirmarea duratei rămâne separată. Un semnal colectiv pe acord poate rămâne în afara acestui număr chiar dacă o parte a interpretării este corectă.

Pe W-45, punctul 486 este localizat, însă ipoteza indică alt cap decât cel adnotat. Pe W-46, masele 89 și 95 ale aceleiași ipoteze corespund unor puncte cu proprietari diferiți. Pe W-38 apar două perechi de referințe cu poziție, mască și proprietar identice (400/498 și 401/500), iar pe W-48 încă una (524/557). O singură masă 194 intersectează ambele măști de pe W-48. Nu se deduce un punct dublu din duplicarea referinței. Numitorul original rămâne 212.

Din cele 88 de localizări omise, 32 au un cap corespunzător și o masă izolată fără ipoteză suprapusă, 20 au o masă conectată fără ipoteză și 13 nu au masă suprapusă deși capul este disponibil. Pentru 20 lipsește potrivirea capului, două nu au legătură reciprocă cu un cap și una este suprapunerea duplicată de pe W-48. Evaluatorul atribuie cele 24 de ipoteze false la 13 zone fără adnotare, cinci capete pline, trei puncte de text, un staccato, o literă și un punct de repetiție.

### Puncte la capete recuperate

`sh integral/recovered-dots.sh` pornește de la `sharp-ports`. La intrarea unui cap nou în graf, se reanalizează intervalul până la următorul cap sau bara de măsură. Pentru nota individuală se cere o singură masă izolată în interiorul portativului în acest interval, în același spațiu cu capul. În cazul unui acord cu două capete și o lectură cu puncte multiple pe un cap, toate coloanele trebuie să păstreze ordinea celor două capete, fără suprapunerea coloanelor în ordinea citirii. O altă revendicare pe oricare dintre mase blochează propunerea. Aceste lecturi sunt condiționale.

Zece puncte simple și două pe al doilea cap al acordului de pe W-38 ridică localizările de la 124 la 136 și corespondențele stricte de la 109 la 121 din 212. Rămân 24 de ipoteze false. Testul cere restaurarea integrală prin eliminarea semnalelor adăugate, păstrează rezultatele pe obiect și verifică fiecare masă nouă cu capul corespunzător. Pentru toate grupurile ritmice se cere lista anterioară de avertismente plus exact avertismentul de punct ambiguu în grupurile atinse. Avertismentele de punct în grupurile condiționale cresc de la 9 la 12. Cele 135 de evenimente sunt identice, fără durate finale deduse.

### Puncte după linii suplimentare

`sh integral/ledger-dots.sh` continuă după `recovered-dots`. Pentru capul din afara portativului se verifică liniile suplimentare cu proprietar unic și masa izolată din aceeași regiune delimitată de rândurile paginii. Toți pixelii masei trebuie să urmeze traseele liniilor suplimentare și să preceadă următorul eveniment sau bara de măsură. Folosirea numai a centrului admitea și o articulație staccato. Testele mută o extremitate a liniei până la primul pixel al masei și introduc un proprietar concurent. Ambele modificări trebuie să retragă ipoteza.

Patru puncte suplimentare pe W-04, W-21, W-27 și W-48 au același proprietar în referință ca liniile suplimentare intersectate. Toți cei 170 de pixeli ai acestor mase sunt în măștile punctelor. Cumulat cu etapa anterioară, 620 din 621 de pixeli propuși se află în măștile de referință. Aceasta măsoară doar suportul pixelilor propuși, fără a evalua exhaustivitatea segmentării.

Din cele 32 de puncte inițial omise cu masă izolată și cap disponibil, 16 au acum o propunere verificată univoc. Localizările cresc la 140/212, iar verificările stricte de proprietate la 125/212. Rămân 24 de ipoteze false și 72 de adnotări nelocalizate. Grupurile ritmice, inclusiv avertismentele lor, sunt identice cu cele de după `recovered-dots`. Duratele finale rămân deschise.

### Puncte legate direct printr-un rând

`sh integral/row-dots.sh` continuă după `ledger-dots`. O masă fără incintă are două muchii pe același rând. Se cere ca muchia de intrare să plece din masa capului, din conturul unei incinte care conține capul gol sau din contactul cu tija într-o masă. Ordinea este cap, contact, masă, continuarea rândului. O revendicare concurentă sau o bară interpusă invalidează lectura. Nicio muchie de portativ nu este eliminată sau atribuită exclusiv punctului.

Pe V1 apar nouă localizări noi, dintre care opt cu proprietate strictă. Scorurile ajung la 149/212 și 133/212, cu 24 de ipoteze false. Pe W-38 masa 227 aparține ambelor măști identice 400 și 498 cu același proprietar. Se păstrează o singură ipoteză și niciuna dintre aceste două referințe nu primește credit strict. Din 393 de pixeli ai maselor, 328 sunt în măștile punctelor. Toți ceilalți 65 sunt în măști de linii ale portativului. Nu se pretinde o segmentare exclusivă.

Auditul cere aceleași potriviri anterioare, aceeași evaluare în afara punctelor, restaurarea integrală, 135 de evenimente ritmice identice și zero erori observate. Numărul grupurilor condiționale cu avertisment de punct crește de la 12 la 13. Testele acoperă pierderea etichetei de rând pe oricare muchie, masa duplicată, revendicarea concurentă, întreruperea cernelii, bara interpusă și transpunerea.

### Puncte izolate lângă un rând

`sh integral/adjacent-dots.sh` pornește din `row-dots`. Pe W-07 și W-43, pixelul sursă al capului aparține unui nod de pe rândul care separă cele două spații. Testele retrag ipoteza dacă se pierde această apartenență sau contactul verificat cu rândul. Pe W-46 două tije ating noduri distincte ale aceleiași mase. Auditul verifică ambele tije în referință. Punctul este legat de cap o singură dată. Cele două tije sunt context și atribuirea pe voci rămâne deschisă.

Cele trei ipoteze adaugă trei localizări și trei legături stricte, cu 151/151 pixeli în măști. Totalul pe V1 ajunge la 152/212 localizări și 136/212 corespondențe stricte, cu 24 de ipoteze false. Cele 135 de evenimente condiționale și avertismentele lor rămân identice.

Extinderea aceleiași etape la două spații distincte cere ca masa din dreptul fiecărui cap să fie în spațiul său, iar ordinea și intervalul până la evenimentul următor să fie comune. Pe W-46 se adaugă punctul 707 lângă capul 273. Punctul 708 rămâne la capul 274. Auditul verifică ambii proprietari și tija comună. Totalul etapei este de patru puncte cu 246/246 de pixeli în măști, 153/212 localizări, 137/212 legături stricte și 24 de ipoteze false.

### Proprietarii individuali din coloanele de acord

`sh integral/dot-owners.sh` adaugă câmpul `assignments` în ipotezele colective, păstrând semnalul inițial. Ordonarea capetelor și a maselor în cadrul portativului determină o singură bijecție dacă se păstrează ordinea. Între perechile consecutive trebuie să existe cel puțin un rând care le separă. Auditul cere ca fiecare masă să atingă o singură referință, cu același cap și aceeași tijă, apoi verifică restaurarea intrării și egalitatea evaluărilor.

Scorul individual anterior rămâne 137/212. În trei acorduri sunt șase legături individuale verificate separat. Două existau deja în dovada acordului de pe W-43, tija 148. Cele patru legături noi sunt pe W-38 și W-43, tijele 64 și 18. Numărul total verificat prin ambele căi este de 143/212, din 153 de localizări. Nicio localizare nouă nu se atribuie acestei etape. Rămân 24 de ipoteze false și 135 de evenimente ritmice condiționale fără erori observate.

### Măști recuperate din noduri fără muchii

`sh integral/node-dots.sh` continuă după `dot-owners`. Stratul de cerneală recuperează componenta conexă completă a unui nod fără muchii. Cere suport pe imagine, absența altor primitive în componentă și absența găurilor. Păstrează nodul inițial și adaugă masca derivată cu identificatorul sursei. Nicio limită de arie sau grosime nu intervine. Stratul relațiilor cere spații distincte pentru capetele de pe tijă și exact o componentă izolată în fiecare dintre ele până la evenimentul următor. Dacă un candidat e revendicat de tije diferite, întregul grup este respins.

Pe W-46 se recuperează două măști din nodurile 3294 și 3303. Prima completează un acord și permite asocierea masei existente 192. Toți cei 233 de pixeli ai celor trei propuneri aparțin măștilor de referință. Testele includ o componentă cu gaură, o incintă deschisă, concurența dintre noduri, pierderea pixelului sursă, introducerea unei muchii, bara interpusă, transpunerea și restaurarea integrală a grafului.

Față de `ledger-dots`, pe 15 pagini V1 sunt 16 localizări noi. Nouă provin din punctele atașate, cinci din cele izolate și două din cazurile fără mască de masă. Din 212 de adnotări, 156 sunt localizate și 140 au asociere strictă individuală. Separat, cele șase asocieri din semnale colective rămân verificate, total 146. Două dintre aceste șase erau deja în dovezile anterioare. Rămân 24 de ipoteze false și 56 de adnotări nelocalizate. O localizare nu stabilește automat durata.

### Trăsături confundate cu puncte la capete de linii suplimentare

Rulare cu `sh integral/ledger-tips.sh` după `node-dots`. Evaluatorul de localizare caută orice identificator din ipotezele de punct în lista maselor, inclusiv pentru obiecte de tip trăsătură. Identificatorii sunt locali tipului. În `node-dots` există 20 de ipoteze cu trăsături, dintre care cinci au cel puțin un identificator coincident cu cel al unei mase. Am păstrat evaluatorul inițial. `node integral/dot-ink-audit.js --ledger-tips` verifică separat măștile pentru mase și eșantioanele reale ale muchiilor pentru trăsături. Suprapunerea parțială nu certifică o durată sau un proprietar.

În cinci cazuri de pe W-33, W-38 și W-40, două ramuri libere și muchia liniei suplimentare se întâlnesc într-un singur nod cu trei incidențe. Ramurile au aceeași etichetă unică de traseu ca linia, sunt conexe pe imagine și nu au o revendicare concurentă. Linia are ca unic proprietar capul căruia i se propusese punctul. Fiecare ramură atinge masca liniei suplimentare corespunzătoare. În total 33/37 de eșantioane sunt în măști și niciunul în măști de punct. Se păstrează interpretarea inițială în `before` și avertismentul de ambiguitate la capătul liniei. Pe W-33 se schimbă tipul avertismentului într-un grup deja blocat de proprietatea capului. Evenimentele și grupurile condiționale rămân identice.

Pe 15 pagini, ipotezele false în evaluatorul inițial scad de la 24 la 19. Ipotezele fără nicio suprapunere cu un punct în auditul după tip scad de la 23 la 18. Cazul mixt de pe W-43, capul 39, atinge și punctul 602 și linia suplimentară 597. Rămâne în scorul inițial ca eroare. Se păstrează 156/212 localizări, 140 de asocieri stricte individuale și șase în acorduri.

Pe W-43, la nodul cu patru ramuri terminale, `inkPartition` separă muchiile 1559 și 1560 care continuă linia suplimentară de muchiile 1550 și 1551. Acestea din urmă se întâlnesc dincolo de traseul liniei, pe cerneală proprie în afara pixelilor nodului contractat. Verificarea fiecărei muchii confirmă 13/13 eșantioane pe linia 597 și 10/11 pe punctul 602. Ambele referințe aparțin capului 183. Aceasta este o ipoteză pe ramuri, fără mască de masă nouă. Scorurile de localizare și proprietate rămân neschimbate. Contradicția privind umplerea capului rămâne deschisă.

### Perechi de puncte la bare duble

Rulare cu `sh integral/repeat-pairs.sh` după `ledger-tips`. Două bare succesive fără cap între ele delimitează o pereche de spații centrale pe fiecare portativ comun. Pe aceeași parte trebuie să existe câte o componentă izolată în fiecare dintre aceste spații, fără revendicări concurente. Se verifică inclusiv cerneala muchiei izolate între două noduri terminale. Semnul rămâne ipoteză și nu stabilește traseul de redare.

Prima variantă, cu minimum două portative comune, găsește pe W-47 două semne cu 12/31 puncte din V1. Toți cei 318 pixeli aparțin măștilor de referință. Cele patru bare și punctele corespunzătoare au legături reciproce cu semnele lor. Se retrage o ipoteză falsă de prelungire. Rămân 18 erori în evaluatorul inițial și 17 ipoteze fără suport în măștile de prelungire. Se păstrează cele 156 de localizări, 146 de asocieri și 135 de evenimente ritmice condiționale. Testele verifică transpunerea imaginii, inversarea traseelor, lipsa unei bare, pierderea de cerneală și revendicarea concurentă a fiecărui punct.

Extinderea pe un singur portativ verifică separat partea dinspre fiecare bară. La W-05, cele două semne opuse 602 și 603 au în referință câte o bară distinctă. Auditul cere legături reciproce cu bara dinspre puncte pentru fiecare semn și verifică toate barele distincte. La W-04, o ipoteză independentă din alt spațiu, dincolo de ambele puncte în ordinea față de bară, rămâne intactă. Retragerea acelei asocieri în test blochează perechea. Sunt confirmate 20/31 puncte, 600/600 pixeli, șase semne și zece bare, cu aceleași rezultate la prelungiri și ritm.

Pe W-07, două segmente terminale de pe portative diferite împart o singură primitivă de bară. Traseul complet este verificat pe imagine, inclusiv între eșantioane. Fiecare portativ trebuie să prezinte o pereche pe aceeași parte fără revendicare concurentă. Prima încercare substituia un punct de prelungire după întreruperea cernelii unui punct de repetiție. Regula de exclusivitate blochează acum substituția. O asociere independentă poate rămâne în același spațiu doar dacă întreaga ei cerneală precedă ambele componente în ordinea către bară. Rezultatul este 24/31 puncte, 765/765 pixeli, 11 bare distincte și șapte grupuri identificate parțial sau integral. Pe W-07 a doua bară a semnului rămâne neverificată.

Pe W-47, ambele trasee continue traversează spațiile centrale ale unui portativ omis din listele de bare ale aceluiași sistem. `extended` păstrează proveniența celor două puncte suplimentare. Întreruperea oricăruia dintre trasee retrage doar extinderea. Rezultatul este 26/31 puncte, cu 816/816 pixeli în măști.

Pe W-04, o masă atinge linia mediană într-un singur nod cu două incidențe care continuă aceeași linie de portativ. Se cer un punct izolat în spațiul opus și absența altor revendicări. Eliminarea identității de linie a oricărei ramuri retrage propunerea. Rezultatul este 28/31 puncte localizate individual.

### Acoperirea semnelor de repetiție înainte de verificarea barelor exterioare

Pe W-04, în semnul 346, două ramuri terminale ale aceleiași trăsături se întâlnesc la nodul cu patru incidențe al liniei mediane. Ramurile libere se termină în spații opuse. Perechea deja observată de cealaltă parte a barelor susține ipoteza. Întreruperea oricărei ramuri retrage perechea unită. Vârfurile aparțin unor măști distincte. Toate cele 18 eșantioane se află în reuniunea măștilor 344 și 345. Prima ramură traversează ambele măști. Separarea individuală rămâne deschisă.

`node integral/repeat-coverage.js` citește auditul produs de `sh integral/repeat-pairs.sh`. În cele nouă semne de referință, șase au toate punctele localizate individual și toate barele prezente. Inventarul distinge barele fizice ale delimitării de bara asociată explicit fiecărei părți. Pe W-05, barele 566 și 567 apar în contextul ambelor semne, fiecare cu propria asociere. Auditul folosește adnotările numai după detecție.

* 28/31 puncte au suport individual, cu 889/889 pixeli în măștile lor. Încă două sunt susținute împreună.
* Pe W-47, punctul 597 din semnul 613 rămâne fără pereche. În imagine, în dreptul masei sale, dreptunghiul x=2076…2082, y=320…346 nu conține cerneală. Observația locală nu exclude un punct deplasat. Nu se completează prin simetrie.
* Pe W-07, bara 561 din semnul 566 rămâne în afara dovezii. Există un traseu brut candidat. Asocierea lui nu este demonstrată.
* Față de etapa anterioară `ledger-tips`, o ipoteză falsă de prelungire a fost retrasă. Au rămas intacte localizările corecte și asocierile de prelungire, cele 135 de evenimente condiționale și toate rezultatele de evaluare pentru capete, tije și grinzi. Persistă dezacordul cap–tijă de pe W-40. Semnele de repetiție nu sunt încă instrucțiuni de redare.

### Verificarea limitelor semnelor de repetiție pe V1

`sh integral/repeat-pairs.sh` include verificarea traseelor din `repeat-boundary.js`. Detectorul citește imaginea integrală și graful. Referințele intră numai în audit.

Pe W-07, traseul 77 este unicul candidat exterior rămas liber. Atât acesta cât și traseul 74 au cerneală continuă, parcurg toate spațiile portativelor care poartă perechile și au incidență în graf cu liniile mediane. Traseul exterior nu schimbă ordinea față de traseul interior. Auditul confirmă 470/470 eșantioane în masca barei 561 și apartenența la semnul 566. Detectorul nu atribuie grosime sau categorie tipografică barei.

Pe W-47, traseele 67 și 68 au discontinuități de eșantionare în afara zonei examinate. Ambele traversează portativul omis și portativul vecin care poartă perechea. Cerneala este continuă între spațiile centrale ale celor două portative. Singura masă izolată din spațiile centrale în intervalul dintre capul precedent și bare este marcată `unpaired`. Auditul confirmă 28/28 pixeli în masca punctului 597 și asocierea cu semnul 613. Lipsește o dovadă pentru un al doilea punct, iar motorul nu îl adaugă.

Testele întrerup traseele în imaginea de lucru, introduc o revendicare concurentă și dublează candidatul exterior. Rezultatul disputat trebuie retras. Numărarea revendicărilor precedă eliminarea lor pentru ca ordinea să nu poată favoriza un proprietar. Testul artificial cu două revendicări ale aceleiași mase și ale aceluiași traseu se execută în ambele ordini.

| Acoperire verificată | Înainte | Acum |
|---|---:|---:|
| Puncte individuale | 28/31 | 29/31 |
| Pixeli ai punctelor individuale în măștile corespunzătoare | 889/889 | 917/917 |
| Puncte cu suport comun, fără separare | 2 | 2 |
| Bare distincte în semnele de repetiție | 13 | 14 |
| Semne cu toate barele prezente și punctele localizate individual | 6/9 | 8/9 |

Inventarul `data/int-results/repeat-coverage.json` nu mai are obiecte de referință fără suport. Această verificare acceptă și suportul colectiv de pe W-04. Segmentarea celor două puncte unite, apartenența tuturor barelor din context și traseul de redare rămân probleme separate.

### Diagnostic al capetelor pline și goale pe aceeași tijă

`node integral/mixed-fill-audit.js --repeat-pairs` compară lista capetelor fiecărei tije cu perechile de referință de pe toate cele 15 pagini. În sens invers, verifică și toate tijele de referință cu capete principale. Această analiză nu modifică detectorul și nu furnizează adnotări motorului.

Din 19 tije cu valori principale diferite pentru umplere, cinci nu au tijă asociată în evaluare, șase au cel puțin un cap neasociat și opt au proprietarii corecți cu cel puțin o umplere greșită. La aceste opt tije apar zece diferențe de umplere. Pentru șase dintre ele există deja alternativa corectă de cap gol. Patru capete etichetate drept goale au în referință cap plin și nicio alternativă explicită în lista capului. În referința V1 nu apare nicio tijă cu umpleri mixte între capetele principale. Acest rezultat pe corpus nu justifică o regulă de uniformizare și nu rezolvă apartenența vocilor.

Verificările independente ale motorului C++ existent au păstrat 86/86 la `m.onest` în `node test/pentest.js`. Pe cele 144 de scene din `node test/corpus-l4.js --mutate` sunt 103/103 afirmații corecte, zero afirmații false, toate mutațiile prinse și 95/300 măsuri corecte după criteriul strict. Șapte afirmații au limite de măsură greșite. Comanda se termină cu codul 2 din cauza diferențelor față de referința salvată. Referințele au rămas intacte. Aceste comenzi nu rulează extensia experimentală de repetiții. Pentru aceasta, `sh integral/repeat-pairs.sh` trece pe toate cele 15 pagini cu raportul ritmic identic etapei anterioare, 135 de evenimente condiționale și zero erori în audit.

### Contururi distincte în acord și verificarea joncțiunilor grinzilor

Rulare cu `sh integral/fill-chords.sh` după `sh integral/repeat-pairs.sh`. Rezultatele pe pagini se găsesc în `data/int-results/integral-rhythm-fill-chords/`. Sursa vizuală rămâne `integral-repeat-pairs`. `fill-audit.json` și `rhythm-fill-chords.json` conțin auditul separat. Motorul nu citește adnotările.

**Umplere.** Propagarea automată a umplerii de la un cap la toate celelalte de pe o tijă ar fi greșit ambele lecturi ale capetelor 197 și 198 de pe W-46. Ipoteza a fost respinsă. Unitatea muzicală a acordului și existența contururilor goale sunt condiții explicite ale noii lecturi. Durata rămâne nulă. Observațiile și alternativele vizuale rămân intacte.

1. `fill-ink.js` verifică pe imagine că fiecare interior propus constituie exact o componentă de hârtie în conexitate 4, fără deschidere spre marginea paginii.
2. `fill-contours.js` cere legături reciproce cu tija, un contur traversat sau două inele cu muchii distincte la aceeași masă și regiuni de hârtie distincte pentru toate capetele. În cazul unei margini care atinge o altă masă, candidatul vizual are nevoie de un drum propriu de întoarcere între două noduri distincte ale masei sale. Pe W-46 regiunea 25 rămâne la capul 284, iar capul 9 are suport separat în regiunile 32 și 58. La capul 202, regiunea 808 a fost respinsă. Rămâne regiunea 812.
3. `fill-chords.js` păstrează ipoteza ca lectură condiționată. Exclude revendicări de grinzi, steaguri și conflicte între interpretarea de cap și cea de acord. Semnalele existente sunt păstrate, inclusiv diferența de portativ pentru tija 53 pe W-40.

Pe W-40 și W-46, patru acorduri au zece capete. Toate cele zece sunt adnotate ca goale, cu toți proprietarii corespunzători și fără legături de grindă sau steag. În șase cazuri această lectură diferă de valoarea vizuală principală. Centrele celor 16 regiuni de hârtie cad în dreptunghiurile capetelor de referință. Verificarea dreptunghiului nu certifică separarea exactă a măștilor. Celelalte patru diferențe de umplere din inventarul de zece rămân deschise.

**Grinzi.** Proiecția tuturor grupurilor neschimbate față de D5 ar fi introdus 178 de grupuri suplimentare, dintre care 53 nu trec verificarea întregii componente. `beam-junctions.js` cere o singură grindă cu un drum unic între joncțiunile exterioare, toate capetele libere ale tijelor pe acest drum, câte o singură ramură de tijă la fiecare joncțiune și continuitate pe cerneală. O muchie poate avea ambele etichete. Drumul determină ce rol îndeplinește în această ipoteză.

| Proiecție condiționată pe cele 15 pagini | Înainte | Acum |
|---|---:|---:|
| Grupuri complete în audit | 49 | 56 |
| Evenimente cu valoare de bază condiționată | 135 | 149 |
| Capete asociate evenimentelor | 147 | 161 |
| Erori în grupurile acceptate | 0 | 0 |

Cele șapte grupuri nou verificate erau deja în graful D5. Câștigul privește acoperirea proiecției ritmice. Nu s-au adăugat localizări. Auditul compară toate componentele cu referința, inclusiv proprietarii externi, și păstrează grupurile anterioare identic. Testele modifică pe rând 16 regiuni de hârtie, 10 legături și 24 de elemente de cerneală. Verifică și introducerea unei ramuri concurente, inversarea traseelor și transpunerea simultană a grafului și imaginii pe 15 pagini. Niciunul dintre aceste rezultate nu reprezintă încă o măsură completă sau o instrucțiune de redare.

### Grinzi exterioare și ramuri secundare

Rulare cu `sh integral/exterior-beams.sh` după `fill-chords.sh`. Pornind de la graful vizual `repeat-pairs`, verificăm două tije care traversează în aceeași ordine rândul exterior și rândul următor al aceluiași portativ. Ramurile laterale identifică rândurile. Muchia care intră în tijă trebuie susținută de eșantioane proprii, pentru a elimina etichetele de linie împrumutate de la intersecții. Traseul comun dintre joncțiuni este continuu și fără ramificații interioare. O ramură separată din aceeași joncțiune se poate termina într-o bifurcație liberă sau poate forma un ciclu cu rândul exterior.

Pe W-43, grinda propusă anterior între tijele 11 și 12 nu unea joncțiunile. Asocierea anterioară rămâne în `before`. Sunt localizate grinzile 346, 347, 527 și 528 cu 300/308 eșantioane de traseu în măștile corespunzătoare. Cele șase legături capăt de tijă–grindă sunt confirmate. Auditul pe 15 pagini verifică păstrarea potrivirilor anterioare. Testele modifică 16 muchii ale traseelor și tijelor și șase muchii implicate în ramurile secundare. Se verifică și revendicările concurente, inversarea traseelor și transpunerea grafului cu imaginea.

| V1 | Înainte | Acum |
|---|---:|---:|
| Grinzi localizate din 703 | 572 | 576 |
| Localizări false de grindă | 29 | 28 |
| Legături tijă–grindă corecte | 1570 | 1576 |
| Legături greșite | 16 | 16 |
| Legături neverificabile | 81 | 79 |
| Tije cu numărul corect de grinzi | 1692 | 1695 |

În lectura cu grinzi, capetele 8 și 15 sunt pline, în acord cu adnotările 49 și 145. Observația vizuală de cap gol rămâne în graf. În grupuri lipsesc capetele 50, 51, 144, 146 și 148. Persistă conflictul de portativ, ipoteza concurentă de steag și dezacordul de umplere. Nu se atribuie durată. Cele 56 de grupuri cu 149 de evenimente condiționale și cele patru lecturi de acord anterioare sunt păstrate identic.

### Ramuri de acord în grupurile cu grinzi exterioare

Rulare cu `sh integral/exterior-arms.sh` după `sh integral/exterior-beams.sh`. Verificarea grinzilor elimină o revendicare rămasă pe ramura 540 a capului 167 atunci când traseul grinzii 0 se schimbă. Semnalul anterior rămâne în `before.branchConflicts`. Se verifică absența muchiilor comune între ramură și noul traseu.

Prima probă pe toate tijele cu grinzi a propus și trei fragmente de grindă drept capete. Etapa păstrată cere dovada grinzii exterioare și verifică din nou cerneala acesteia, traversările ambelor tije și drumul unic dintre capetele tijei analizate. O masă poate lega segmentele tijei numai prin două noduri de contact, pe cerneală continuă, cu un cap existent pe acea masă.

Pe W-43, la rândul exterior opus grinzii, continuarea unei ramuri între două porțiuni ale aceluiași rând susține capetele 51 și 144. O bifurcație distinctă la traversarea unui rând susține capul 50. Pe tija 511 se identifică o ramură care închide un ciclu cu portativul pentru capul 146 și o bifurcație terminală distinctă de traseul tijei pentru capul 148. Toate centrele sunt în dreptunghiurile de referință, cu 128/137 eșantioane în măștile individuale. Sunt numai două grupuri pe o pagină. Generalizarea la alte manuscrise rămâne de verificat.

| V1 | Înainte | Acum |
|---|---:|---:|
| Capete principale localizate din 2542 | 2283 | 2288 |
| Localizări false de capete | 297 | 297 |
| Legături cap–tijă corecte din 2540 | 2260 | 2265 |
| Legături greșite conform referinței | 1 | 1 |
| Legături neverificabile | 333 | 333 |

Auditul `data/int-results/exterior-arms.json` verifică exact ambele componente de referință, cu 12 capete, patru tije și patru grinzi. Include toate legăturile cap–tijă și tijă–grindă în ambele sensuri și verificarea că eliminarea propunerilor reface intrarea originală. Testele au întrerupt 89 de elemente de suport, au introdus revendicări concurente și au inversat traseele. Transpunerea simultană a grafului și imaginii păstrează cele cinci propuneri.

Cele două grupuri sunt complete structural. Lectura condiționată cere capete pline, dar avertismentele de umplere, steag și portativ rămân. Nu au fost adăugate evenimente la cele 149 verificate anterior. Nu se atribuie automat durate, înălțimi sau voci.

### Grinzi secundare cu ramură pe portativ

Rulare cu `sh integral/row-beam-hooks.sh` după `sh integral/exterior-arms.sh`. Prima bifurcație a tijei dinspre grinda comună traversează un rând care continuă pe ambele părți. O ramură din traseul comun se termină liber spre interiorul grupului. O revendicare concurentă sau o discontinuitate retrage propunerea. Semnalul păstrează starea anterioară și blochează durata.

Pe cele 15 pagini, grinzile localizate trec de la 576 la 578 din 703, cu 28 false. Legăturile corecte tijă–grindă cresc de la 1576 la 1578, cu 16 greșite și 79 neverificabile. Numărătorile exacte cresc de la 1695 la 1697, cele greșite scad de la 231 la 229. Cele 56 de grupuri cu 149 de evenimente condiționale, acordurile și lecturile exterioare rămân identice.

Auditul din `data/int-results/row-beam-hooks.json` confirmă proprietarii unici și ambele grinzi ale fiecărei tije. W-07 are 38/38 eșantioane în masca 391, W-21 are 31/31 în masca 440. Pe W-07 capul 62 asociat anterior printr-un gol rămâne fals. Nu rezultă o notă completă. Testele acoperă 14 întreruperi, proprietari concurenți, inversarea traseelor, transpunerea celor 15 imagini și refacerea exactă a intrării.

### Capăt bifurcat pe linie suplimentară

Rulare cu `sh integral/gap-fork.sh` după `sh integral/row-beam-hooks.sh`. Verificăm ipotezele de cap separat de tijă printr-un gol. La capătul opus grinzilor, o linie suplimentară atribuită aceluiași cap traversează două bifurcații și se termină liber de ambele părți. De la a doua bifurcație pornește o singură ramură independentă. Centrul propus provine din eșantioanele ramurii. Identitatea liniei suplimentare se păstrează, iar ipoteza veche rămâne în istoricul semnalului.

Pe W-07 capul 62 era proiectat pe ornamentul 616. Ramura are 26/26 eșantioane în masca adnotării 3, aferentă tijei 181. Ornamentului îi lipsește încă o interpretare. Umplerea, poziția muzicală și durata capului rămân deschise.

| V1 | Înainte | Acum |
|---|---:|---:|
| Capete principale localizate din 2542 | 2288 | 2289 |
| Localizări false | 297 | 296 |
| Legături cap–tijă corecte din 2540 | 2265 | 2266 |
| Legături greșite | 1 | 1 |
| Legături neverificabile | 333 | 332 |

Auditul `data/int-results/gap-fork.json` verifică păstrarea potrivirilor și restaurarea exactă a intrării. Un singur caz pe V1. Testele acoperă 11 întreruperi, atribuiri concurente, pierderea legăturii cu linia suplimentară, inversarea traseelor și transpunerea tuturor paginilor. Aceleași 149 de evenimente condiționale în 56 de grupuri, fără erori în auditul ritmic.

### Masă comună între fragmentele unei tije

Rulare cu `sh integral/gap-mass.sh` după `sh integral/gap-fork.sh`. Două fragmente pe aceeași linie sursă ating prin noduri distincte o masă nerevendicată. Unul ajunge cu extremitatea de cap, celălalt cu cea liberă. Scheletul este discontinuu. Verificarea conexiunii include pixelii originali ai masei și traseele celor două fragmente.

Pe W-38 ambele fragmente corespund tijei 291. Capul 201 trece de pe dublul diez 506 pe capul 33. Masca adnotată acoperă 380/454 pixeli ai masei. Localizarea este corectă, segmentarea parțială. Dublul diez nu este aici identificat, fragmentele rămân separate și semnalul de steag ambiguu se păstrează. Umplerea și durata rămân deschise.

Pe toate cele 15 pagini, capetele principale localizate cresc de la 2289 la 2290 din 2542, localizările false scad de la 296 la 295. Legăturile cap–tijă corecte cresc de la 2266 la 2267, cele neverificabile scad de la 332 la 331. Rămâne o legătură greșită conform evaluatorului. Auditul `data/int-results/gap-mass.json` verifică păstrarea potrivirilor și reversibilitatea. Un caz pe V1, 14 întreruperi testate, 15 transpuneri, aceleași 149 de evenimente condiționale, fără erori ritmice în acest subset.

### Capăt bifurcat pe rândul portativului

Rulare cu `sh integral/gap-row.sh` după `sh integral/gap-mass.sh`. La capătul opus grinzii două bifurcații consecutive sunt încadrate de continuările aceluiași rând. O trăsătură distinctă de portativ leagă bifurcațiile și ajunge la un capăt liber. Semnalul păstrează coordonatele vechi și suspendă umplerea, poziția muzicală și durata.

Pe W-07 capul 63 trece de pe arcul de frazare 586 pe capul mic 172, cu 20/20 eșantioane în mască. Pe W-47 capul 164 trece de pe legătura 555 pe capul 18, cu 19/19 eșantioane în mască. Arcele rămân neidentificate. Pe W-04 lipsește dovada unei trăsături distincte, iar pe W-27 există un conflict de portativ. Ambele rămân deschise.

| V1 | Înainte | Acum |
|---|---:|---:|
| Capete principale din 2542 | 2290 | 2291 |
| Capete mici din 28 | 9 | 10 |
| Localizări false | 295 | 293 |
| Legături cap–tijă principale din 2540 | 2267 | 2268 |
| Legături greșite | 1 | 1 |
| Legături neverificabile | 331 | 329 |

Auditul `data/int-results/gap-row.json` separă acum principalele de capetele mici după clasa adnotată. Ambele legături sunt verificate. Testele acoperă 15 întreruperi, rezervarea concurentă a trăsăturii, inversări, transpuneri și restaurarea intrării. Aceleași 56 de grupuri cu 149 de evenimente condiționale și zero erori în acest subset. Cele trei etape de corectare a capetelor au fost evaluate pe aceleași 15 pagini folosite la analiză. Rezultatele nu măsoară generalizarea la alți autori.

#### Contact cu un portativ alternativ

Actualizare a etapei `gap-row`. Un rând al altui portativ este admis numai dacă semnalul unic de portativ ambiguu enumeră ambele portative pentru aceeași pereche cap–tijă și include chiar rândul de contact în incidențele tijei. Pozițiile anterioare, calculate din centrul de pe arc, trec în istoric. Noul cap are `staff: null`, cu cele două opțiuni păstrate. Contactul geometric singur nu atribuie portativul muzical.

Pe W-27, 28/28 eșantioane sunt în masca 32. Arcul 404 rămâne neidentificat. Față de versiunea anterioară a acestei etape, totalul V1 crește de la 2291 la 2292 capete principale și de la 2268 la 2269 legături principale cap–tijă. Localizările false scad de la 293 la 292, legăturile neverificabile de la 329 la 328. Rămâne o legătură greșită. Cele trei recuperări ale etapei trec 25 de întreruperi și 15 transpuneri. Testele retrag propunerea la eliminarea portativului alternativ, eliminarea incidenței sau duplicarea semnalului. Aceleași 149 de evenimente condiționale cu zero erori.

### Masă separată între două tije vecine

Rulare cu `sh integral/gap-interval.sh` după `sh integral/gap-row.sh`. Pentru o tijă interioară unui grup cu grindă, ordinea vecinilor trebuie să se păstreze la ambele extremități. Între vecini, pe următorul rând dinspre tijă către candidatul separat, căutăm o singură masă fără proprietar, cu două continuări opuse ale rândului. Verificarea de conexitate se face separat pentru tijă și pentru masă cu rândul ei. Golul fizic rămâne în imagine. Atribuirea este condiționată, fără durată sau umplere afirmată.

Pe W-04 capul 89 trece de pe arcul 379 la capul 7, cu 359/365 pixeli în masca adnotată. Referința confirmă tija și grinda inclusiv pentru ambii vecini. Arcul rămâne neidentificat. Pe V1, 2293/2542 capete principale față de 2292, 291 localizări false față de 292. Legăturile principale cap–tijă cresc de la 2269 la 2270, cele neverificabile scad de la 328 la 327, iar una rămâne greșită. Auditul `data/int-results/gap-interval.json` acoperă o singură recuperare. Șase întreruperi, eliminarea fiecărei legături vecine, o masă concurentă și 15 transpuneri sunt verificate. Cele 149 de evenimente condiționale rămân identice și fără erori observate.

### Reunirea tijei prin masele unui acord

Rulare cu `sh integral/gap-chord.sh` după `sh integral/gap-interval.sh`. Relocalizarea unui cap poate face posibil un drum unic anterior absent. Se reia verificarea `chord-path` și se controlează conexitatea pe original, inclusiv pixelii maselor și muchiile interne contractate. Se resping revendicările incompatibile. Istoricul păstrează fragmentele și contactele modificate.

Pe W-38 fragmentele 12 și 204 se reunesc pe tija adnotată 291 care poartă exact capetele 34 și 33. Se suspendă durata ambelor capete. Referința arată două steaguri, iar semnalul anterior cu un singur steag rămâne o ipoteză insuficientă la această etapă.

V1 are 8 tije de referință cu potriviri duplicate față de 9, cu 2204 tije distincte și 261 false, neschimbate. Numărătorile exacte ale grinzilor scad de la 1697 la 1696 deoarece evaluatorul număra de două ori aceeași tijă fără grinzi. Cele 229 greșite rămân identice. Auditul `data/int-results/gap-chord.json` verifică păstrarea tuturor celorlalte potriviri, identitatea proiecției ritmice și restaurarea intrării. Sunt verificate 14 întreruperi, atribuiri contradictorii, inversări și 15 transpuneri.

### Două brațe de steag legate printr-un rând

Rulare cu `sh integral/flag-row-cycle.sh` după `sh integral/gap-chord.sh`. Prima ipoteză, două drumuri între vârful tijei și două extremități libere, a dat 23 de candidați cu doar trei perechi de steaguri în referință. Regula păstrată cere o legătură între interioarele celor două brațe, cu continuare verificată pe același rând. Un singur braț continuă traseul tijei. Fiecare trăsătură sursă trebuie să aparțină integral unui singur braț. Cele două niveluri sunt ipoteze dependente, cu al doilea condiționat de primul. Citirile fără steag și cu un singur steag rămân posibile.

Pe W-38 ambele steaguri sunt legate în referință de capetele 34 și 33 ale tijei 291. Suprapunerea cu masca 348 este 55/78 eșantioane, iar cu 346 este 47/47. Traseul exterior include cerneală comună cu tija, segmentarea rămâne parțială. Nicio durată nouă. Un singur caz admis pe V1.

| V1 | Înainte | Acum |
|---|---:|---:|
| Steaguri localizate din 262 | 91 | 92 |
| Ipoteze false de steag | 112 | 112 |
| Atribuiri corecte de tijă | 90 | 91 |
| Niveluri corecte | 80 | 81 |

Auditul `data/int-results/flag-row-cycle.json` verifică păstrarea tuturor potrivirilor, identitatea proiecției ritmice și restaurarea intrării. Sunt verificate nouă întreruperi, revendicări concurente, pierderea rândului și a bifurcației, inversări și 15 transpuneri. Cele 149 de evenimente condiționale rămân fără erori observate. Evaluarea acestor ipoteze pe V1 nu demonstrează generalizarea.

### Reverificarea steagurilor după reconstrucția grupurilor

Rulare cu `sh integral/flag-conflicts.sh` după `sh integral/flag-row-cycle.sh`. Verificăm din nou concordanța dintre tije, capete și legăturile grupului. În lectura cu grinzi, o atribuire veche de steag se retrage când include întreaga cerneală a unei grinzi, coincide cu o ramură de acord deja explicată, este desprinsă de traseul reconstruit ori pornește de la extremitatea opusă contactului cu grinda. Originalul, alternativa de steag și atributele anterioare rămân în istoric. Se suspendă durata capetelor afectate.

Pe W-04 și W-43 două ipoteze acopereau grinzi. Pe W-04 o muchie reziduală nu are suport continuu, numai intersecția verificată cu grinzile intră în dovadă. Pe W-43 o a treia ipoteză coincidea cu o ramură de acord. Pe W-05 atribuirea veche nu mai atingea tija reconstruită. Pe W-45 se afla la capătul opus contactului prin masă. În referință, niciunul dintre capetele celor cinci grupuri nu poartă steag.

| V1 | Înainte | Acum |
|---|---:|---:|
| Steaguri localizate din 262 | 92 | 92 |
| Ipoteze false de steag | 112 | 107 |
| Grupuri complete cu lectură condiționată | 56 | 59 |
| Evenimente condiționale | 149 | 157 |
| Erori observate în aceste evenimente | 0 | 0 |

Auditul `data/int-results/flag-conflicts.json` controlează identitatea tuturor potrivirilor anterioare, proprietarii fiecărui cap, grinzile și reversibilitatea. Cele opt evenimente noi provin din trei grupuri pe W-05, W-43 și W-45. Celelalte două grupuri păstrează contradicții. Testele acoperă 61 de întreruperi, eliminarea legăturilor pentru fiecare membru, inversări și 15 transpuneri. Aceste lecturi presupun completitudinea grupurilor. Nu demonstrează durata finală în măsură.

### Numărători compatibile în întregul grup

Etapa `sh integral/flag-conflicts.sh` include acum `beam-domains-test.js` și `beam-domains-audit.js`. Rezultatele se află în câmpul `beamDomains` al proiecției ritmice și în `data/int-results/beam-domains.json`. Sunt analizate separat grupurile pentru care singurul blocaj este `competing-count`.

Fiecare grindă este o variabilă binară comună tuturor tijelor sale. Pentru o soluție admisibilă, fiecare tijă trebuie să aibă o numărătoare din domeniul ei, iar grupul trebuie să rămână conex. Programarea dinamică reține numărătorile și partiția componentelor conexe. Stările echivalente se reunesc păstrând multiplicitatea exactă cu BigInt și mulțimile grinzilor obligatorii sau posibile. Un singur vector de numărători poate reprezenta mai multe grafuri. Valoarea de bază se emite condiționat numai la consens.

Pe cele 15 pagini V1 sunt 11 grupuri eligibile, cu 37 de tije. Trei grupuri admit un singur vector de numărători. Pentru 20 de tije există consens, dintre care cinci aveau alternative locale incompatibile cu grupul. Celelalte 17 nu primesc valoare. Toate cele 11 componente complete au vectorul de referință între soluții, toate cele 20 de valori comune coincid cu referința. Aceste rezultate sunt separate de cele 157 de evenimente anterioare.

Concluziile depind de proprietarii capetelor, de păstrarea contactelor fiecărei grinzi ca întreg, de conexitatea grupului și de citirea capetelor ca pline. Câmpul `unsupported` păstrează numărătorile care ar cere alt graf sau alte domenii. Nicio poziție, voce, durată finală sau măsură nu se completează prin presupunere.

Enumerarea independentă verifică fiecare grup V1 și 500 de sisteme sintetice, inclusiv cazuri fără soluție. Un sistem sintetic cu 70 de grinzi verifică multiplicitatea exactă dincolo de precizia Number. Numărul de stări poate crește exponențial pentru incidențe distincte.

### Drumuri proprii între tijele unui grup

În `sh integral/flag-conflicts.sh`, `beamDomains` păstrează rezultatul pentru graful inițial. `inkDomains` aplică separat ipoteza că o porțiune exclusivă dintr-un drum între tije trebuie explicată de grinda care o revendică. La nivelul relațiilor se verifică drumul unic de la capătul fiecărei tije la primul contact, fără folosirea muchiilor grinzilor ca tijă. Un singur traseu de grindă trebuie să treacă prin toate contactele distincte. Se cere cel puțin o muchie fără etichetă de rând sau alt proprietar cunoscut și cerneală continuă pe original. Solverul impune aceste grinzi numai în a doua lectură. O interpretare neinventariată a cernelii poate schimba această concluzie.

Pe 15 pagini V1, patru trasee au trecut verificarea. Eșantioanele proprii în măștile adnotate sunt 21/21 pe W-45, 66/74 și 65/65 pe W-47, 17/18 pe W-48. Toți proprietarii sunt confirmați. Dintre cele 11 grupuri cu 37 de tije, șase au acum vector unic în loc de trei. Valorile de bază unanime cresc de la 20 la 27, toate corecte față de referință. Zece rămân ambigue. Rezultatele rămân separate de cele 157 de evenimente și nu impun durate finale.

`data/int-results/beam-port-audit.json` conține comparația. Enumerarea independentă verifică ambele modele pe cele 11 grupuri și 500 de sisteme sintetice cu și fără grinzi obligatorii. Testele acoperă 33 de întreruperi, atribuiri concurente, eliminarea fiecărei incidențe, inversări și transpunerea celor 15 pagini.

### Două acorduri pe același circuit exterior

Rulare cu `sh integral/paired-chord-arms.sh` după `sh integral/flag-conflicts.sh`. Într-un circuit prin grindă, două tije și rândul exterior, o tijă întâlnește o masă cu un cap existent, iar cealaltă o bifurcație la traversarea rândului. Ramurile terminale de pe cele două tije au cerneală proprie. Linia suplimentară de pe masă are continuări distincte la două contacte. Conexitatea se reverifică pe original cu muchiile interne ale masei. Se păstrează alternativele de portativ, iar ambele acorduri rămân fără durată.

Pe W-43, perechea completează componenta cu capetele 73–76, tijele 378 și 379, grinzile 387 și 388. Capetele 74 și 75 au 23/23 și 32/32 eșantioane în măști. O trăsătură clasificată anterior drept linie suplimentară aparține capului 75. Cele două continuări independente ale liniei 395 au 43/43 eșantioane în mască. Cele trei fragmente ale liniei sunt reatribuite condiționat capului 75.

Pe toate cele 15 pagini, capetele principale cresc de la 2293 la 2295 din 2542, cu 291 localizări false. Legăturile cap–tijă cresc de la 2270 la 2272 din 2540, cu una greșită și 327 neverificabile. Ipotezele false de linie suplimentară scad de la 238 la 237. Auditul `data/int-results/paired-chord-arms.json` verifică păstrarea potrivirilor, identitatea proiecției ritmice, întreaga componentă și restaurarea intrării. Sunt verificate 22 de întreruperi, atribuiri concurente, eliminări de contacte și 15 transpuneri. Un singur circuit recuperat pe V1.

### Puncte de prelungire de o parte și de alta a liniei suplimentare

Rulare cu `sh integral/outer-chord-dots.sh` după `sh integral/paired-chord-arms.sh`. În intervalul deschis dintre două acorduri unite prin grindă, două capete din același spațiu exterior sunt separate printr-o trăsătură cu două extremități libere la capătul tijei. Fiecare componentă izolată trebuie să se afle integral pe partea corespunzătoare a trăsăturii. Cele două ipoteze păstrează posibilitatea absenței punctului. Durata rămâne deschisă.

Pe W-43 punctele 389 și 390 sunt atribuite capetelor 74 și 73. Auditul verifică 68/68 pixeli în măști și ambele legături univoce. Pe V1, localizările cresc de la 156 la 158 din 212, potrivirile stricte de la 140 la 142, cu 18 ipoteze false neschimbate. Testele acoperă 12 întreruperi, revendicări concurente, pierderea legăturii cu grinda, inversări și 15 transpuneri. Se păstrează cele 157 de evenimente condiționale cu zero erori observate. Raportul detaliat este `data/int-results/dot-ownership-outer-chord-dots.json`.

### Puncte la note cu aceleași grinzi

Rulare cu `sh integral/peer-dots.sh` după `sh integral/outer-chord-dots.sh`. Două tije cu aceleași grinzi au câte un cap și câte o componentă izolată în același spațiu exterior, între fiecare cap și următorul cap sau bara de măsură. Una dintre componente are deja un singur proprietar propus. O revendicare concurentă sau pierderea unei incidențe blochează transferul ipotezei. Ambele lecturi ritmice rămân deschise.

Pe W-07 punctul 465 corespunde capului 36, iar punctul de sprijin 464 capului 37. Auditul verifică ambele tije și 47/47 pixeli ai componentei noi. Pe cele 15 pagini localizările cresc de la 158 la 159 din 212, potrivirile stricte de la 142 la 143, cu 18 ipoteze false după evaluatorul existent. Cele două întreruperi și cele 15 transpuneri trec. Cele 157 de evenimente condiționale rămân fără erori observate. Raportul este `data/int-results/dot-ownership-peer-dots.json`.

### Contact între un semn ramificat și o linie suplimentară

Rulare cu `sh integral/ledger-cross.sh` după `sh integral/peer-dots.sh`. Un arbore cu patru extremități și o singură ramificație de contact atinge linia suplimentară a altui cap. Se verifică traseul în imagine, proprietarul liniei și legătura cap–tijă. Ipoteza de punct izolat este suspendată. Semnalul `contact-ambiguu` păstrează originalul, ambii proprietari candidați și alternativele de interpretare. Nu se aplică alterația și nu se schimbă durata.

Pe W-38 toate cele 78 de eșantioane ale semnului sunt în masca dublului diez 503. Cele 22 de eșantioane de contact aparțin reuniunii măștilor semnului și liniei 592, cele 8 de pe celălalt braț aparțin liniei. Ambele obiecte au legături reciproce cu capul 65. Pe V1 rămân 159/212 puncte localizate și 143 potriviri stricte. Ipotezele false active scad de la 18 la 17 prin suspendarea unei interpretări. Cele 157 de evenimente condiționale rămân fără erori observate. Testele includ șapte întreruperi, inversări, revendicări concurente și 15 transpuneri.

Auditul `data/int-results/ledger-cross.json` verifică separat cele 28 de trăsături din semnalele anterioare de punct. Evaluatorul caută o masă după identificator inclusiv pentru trăsături. Trei identificatori coincid cu mase distincte pe W-38 și W-40. Niciunul nu produce o localizare pozitivă de punct. Sursa falsului pozitiv de pe W-38 apare drept cap plin în evaluator, deși trăsăturile acoperă un dublu diez. Pe W-43 două trăsături acoperă punctul 602 deja analizat în `ledger-tips`. Evaluatorul de referință rămâne neschimbat.

### Durate condiționale și cerneală între două tije

Rulare cu `sh integral/span-dots.sh` după `sh integral/ledger-cross.sh`. În stratul muzical, `augmentation.js` reprezintă un eveniment cu b grinzi și d puncte prin (2^(d+1) − 1) / 2^(b+d) pătrimi. Calculele folosesc întregi BigInt și sume parțiale din ambele direcții. Un acord consumă o singură durată. Sub ipotezele unei singure voci, fără diviziuni excepționale și cu toate propunerile de punct disponibile, o sumă externă exactă permite excluderea variantelor incompatibile. O sumă imposibilă produce un conflict. Rezultatul păstrează `duration: null`. Absența unei propuneri nu dovedește absența punctului.

Auditul pornește de la cele 59 de grupuri cu 157 de evenimente condiționale. Din 17 evenimente cu puncte adnotate, patru nu aveau lectura corectă în domeniu. Două dintre ele au cerneală proprie între două note unite prin grindă, cu o grindă parțială la a doua tijă. Într-un caz componenta este izolată în spațiul exterior comun. În celălalt caz, același rând intră și iese din masă și ajunge prin două trasee distincte la cerneala tijelor. Nu se presupune că grupul trebuie să însumeze o pătrime.

Pe W-43, punctele 291 și 507 corespund capetelor 65 și 132. Auditul verifică 78/83 pixeli în măștile punctelor și 5/83 numai pe rând. Pe V1, localizările cresc de la 159 la 161 din 212, potrivirile stricte de la 143 la 145 și ipotezele false active rămân 17. Testele acoperă șapte întreruperi, proprietari concurenți, inversări, pierderea legăturilor, 15 transpuneri și 119 comparații cu enumerarea exhaustivă.

Domeniile includ acum lectura de referință pentru 155/157 evenimente, față de 153/157. Toate variantele anterioare se păstrează. 16 evenimente au mai multe variante, în 15 grupuri. Furnizarea sumei calculate din adnotări ar selecta varianta corectă în toate cele 16 cazuri. Acest experiment măsoară utilitatea unei constrângeri externe. Motorul nu deține încă această sumă. Cele două omisiuni sunt punctul 337 de pe W-01, în interiorul unei muchii de portativ, și 556 de pe W-43, pe o ramură terminală a rândului. Detalii în `data/int-results/augmentation-span-dots.json` și `data/int-results/dot-ownership-span-dots.json`.

### Punct pe o ramură a portativului

Rulare cu `sh integral/row-tip.sh` după `sh integral/span-dots.sh`. Rândul continuă de ambele părți ale unei joncțiuni cu un capăt liber. El întâlnește ramura capului între două puncte care încadrează capul în ordinea scrierii. Un traseu independent ajunge pe cerneala tijei. Următoarea notă din același grup delimitează intervalul. Semnalul `punct-pe-ramură-ambiguu` păstrează trăsătura originală și ambele lecturi. Proiecția ritmică exportă și domeniile condiționale în `augmentation`.

Pe W-43, 13/14 eșantioane ale ramurii sunt în masca punctului 556, iar ultimul aparține rândului 746. Sunt verificate capul 154, tija 518 și legăturile reciproce. Auditul pe 15 pagini confirmă că întregul rezultat anterior se recuperează eliminând semnalul nou. Evaluatorul maselor rămâne la 161/212, cu 145 asocieri stricte și 17 ipoteze false active. Punctul pe ramură este verificat separat în `data/int-results/row-tip.json`.

În 59 de grupuri, 156/157 evenimente includ varianta adnotată, față de 155/157. 17 au variante multiple în 16 grupuri. Duratele rămân deschise. Sunt testate șase întreruperi, atribuiri concurente, eliminări de legături, inversări, 15 transpuneri și 119 comparații exhaustive. Rămâne omis punctul 337 de pe W-01.

### Contact bilateral în interiorul unei muchii de portativ

Rulare cu `sh integral/flank-dots.sh` după `sh integral/row-tip.sh`. În `ink-flanks.js` fiecare eșantion al traseului etichetează pixelii de cerneală ai celulei de interpolare. Parcurgerea păstrează imaginea și înregistrează componentele cu contact interior pe traseu. În `flank-dots.js` o muchie a rândului pornește din masa primului cap și trece de poziția următorului cap din grup. Două componente din părți opuse ating o porțiune comună între capete, fără alt cap concurent în spațiile adiacente. Ele susțin împreună o singură ipoteză de punct. Deformările care nu păstrează acest contact pot lăsa cazul fără dovadă. Îngroșarea accidentală a unui rând rămâne o interpretare posibilă.

Pe W-01, toate cele 16 puncte raster de pe cele două componente aparțin măștii punctului 337, asociat capului 7 de pe tija 139. Cele 8 eșantioane de pe traseu prin semn sunt adnotate exclusiv ca punct față de rândul 553. Masca aceluiași rând reapare imediat înainte și după. Testele includ eliminarea fiecărei componente, întreruperea rândului, inversarea traseului, revendicări concurente și 15 transpuneri. Auditul `data/int-results/flank-dots.json` verifică păstrarea intrărilor și a întregului rezultat de referință.

În `data/int-results/augmentation-flank-dots.json`, lectura de referință se găsește între variante pentru 157/157 evenimente condiționale din 59 de grupuri. 18 evenimente din 17 grupuri au variante multiple, inclusiv o ipoteză de punct pe W-04 care corespunde unui arc. 52 de capete necesită încă ipoteza de umplere. Furnizarea sumei adnotate rezolvă cele 18 ambiguități doar în experimentul cu informație externă. Nicio durată finală nu este emisă. Evaluatorul maselor rămâne la 161/212 puncte, iar cele două recuperări prin ramură și contur sunt verificate separat. Acoperirea variantelor din aceste grupuri nu măsoară reconstrucția întregii partituri.

### Auditul tuturor grupurilor cu grinzi pe V1

Rulare cu `node integral/rhythm-census.js --flank-dots`. Raportul `data/int-results/rhythm-census-flank-dots.json` reia proiecția pe toate grupurile, inclusiv cele rămase identice cu baza. Auditul verifică echivalența proiecțiilor anterioare, apoi compară componentele conexe de referință cu ambele sensuri ale relațiilor. Numai auditul are acces la adnotări. Rezultatele acestei extinderi nu selectează automat grupuri pentru export.

- 471 de componente de referință conțin cel puțin un cap legat de o grindă. 297 satisfac verificarea structurală completă, iar 174 rămân incomplete.
- Din 456 grupuri propuse, 227 au conflicte explicite. Din cele 229 care admit calcul condițional local, 49 nu trec verificarea întregii componente. Acesta este un risc de omisiune la generalizarea calculului. Referința nu poate funcționa ca filtru la inferență.
- În cele 180 de grupuri rămase există 484 evenimente. Pentru 480 sunt acoperite capetele pline obișnuite și valorile scrise. Patru evenimente din două grupuri pe W-48 au clasa `noteheadFullSmall`. Numărul de grinzi și puncte este compatibil, dar rolul temporal al acestor note nu este stabilit. În total 22 de evenimente au variante multiple, 18 au punct adnotat. Nicio sumă de măsură nu este dedusă din aceste cifre.
- Din cele 174 componente incomplete, 56 au numai omisiuni de grinzi și de incidențe tijă–grindă. În 17 există un grup corespondent și lipsesc exclusiv grinzi parțiale pe câte o tijă. Alte 28 componente pierd doar incidențe tijă–grindă, iar 23 păstrează toate potrivirile individuale dar eșuează la controlul global. Categoriile detaliate se găsesc în `losses` și `beamLosses`.

### Grinzi parțiale la cinci contacte de cerneală

Rulare cu `sh integral/port-hooks.sh` după `sh integral/flank-dots.sh` și auditul global. O masă este traversată de același rând prin două contacte. Celelalte trei duc la tijă, la grinda comună și la un capăt liber în intervalul dintre note. Ieșirea către grindă poate trece printr-un nod de grad doi comun cu tija. Fiecare traseu se reverifică pe imagine. Alegerea între una și două grinzi rămâne explicită în ambele variante ale solverului.

Pe W-07 grinda 400 are 35/35 eșantioane în mască și se leagă de tija 215. Pe W-48 grinda 300 are 19/19 și se leagă de tija 443. Localizările cresc de la 578 la 580 din 703, cu 28 false. Incidențele tijă–grindă cresc de la 1578 la 1580 cu 16 greșite și 79 neverificabile. Numărătorile greșite scad de la 229 la 227, cele ambigue cu adevărul prezent cresc de la 296 la 298, iar cele exacte rămân 1696. Nu se emite o durată. Sunt verificate 11 întreruperi, 15 transpuneri, inversări, revendicări concurente și restaurarea integrală a intrării.

Pe V1, componentele complete cresc de la 297 la 298 din 471. Pe W-48 rămâne capul suplimentar 106 pe masa care susține ramura. Categoria cu grup existent și exclusiv grinzi parțiale lipsă scade de la 17 la 15. Toate variantele ritmice calculate anterior se păstrează. Rezultatele sunt în `data/int-results/port-hooks.json` și `data/int-results/rhythm-census-port-hooks.json`.

### Cap concurent la traversarea masei de către tijă

Rulare cu `sh integral/port-ownership.sh` după `sh integral/port-hooks.sh`. Capul păstrat are masă proprie la un capăt al tijei. Un traseu unic al tijei intră în masa concurentă. Celălalt contact al tijei duce la capătul comun cu grinda, celelalte trei la rând și la ramura terminală. Fără contact independent pentru capul concurent, ipoteza este suspendată reversibil. Avertismentul de atribuire și ambele numărători rămân explicite.

Pe W-48 cei 167 de pixeli ai masei sunt acoperiți de tija 443, grinda 300 și rândul 712. Niciun pixel nu aparține unui cap adnotat. Rămâne capul 434. Pe V1 numărul capetelor principale găsite se menține la 2295, localizările false scad de la 291 la 290 și legăturile cap–tijă neverificabile de la 327 la 326. Componentele complete cresc de la 298 la 299 din 471. Auditul verifică toate potrivirile, restaurarea intrării, opt întreruperi, eliminări de legături și 15 transpuneri. Raportul este `data/int-results/port-ownership.json`.

### Circuit între rândul comun și grinda principală

Rulare cu `sh integral/circuit-hooks.sh` după `sh integral/port-ownership.sh`. Într-un circuit prin două tije, rând și grindă, rândul se desparte de ramura terminală și continuă până la cealaltă tijă. Ramura poate păstra eticheta rândului. Se verifică traseul separat al rândului, ambele traversări, contactele cu grinda principală și cerneala proprie a ramurii. Alternativele cu una și două grinzi rămân deschise.

Pe W-38 grinda 365 are 40/40 eșantioane în mască. Sunt verificate 11 întreruperi, inversări, 15 transpuneri și recuperarea intrării. Pe V1 sunt acum 581/703 grinzi cu 28 localizări false, 1581 legături tijă–grindă cu 16 greșite și 79 neverificabile. Numărătorile exacte rămân 1696, cele ambigue care includ adevărul ajung la 299 și cele greșite scad la 226. Pe 14 grupuri cu numărători concurente și 43 de evenimente, solverul cu dovezi de cerneală găsește 30 de valori de bază unanime condiționale și păstrează 13 ambiguități. Verificarea include 1000 de comparații exhaustive.

Auditul `node integral/hook-census-audit.js` compară individual cele 471 de componente cu etapa `flank-dots`. Toate cele 297 complete se păstrează. Devin complete grupurile cu grinzile 400–401 pe W-07, 364–365 pe W-38 și 300–301 pe W-48. Rămân 14 dintre cele 17 cazuri cu grup existent și numai grinzi parțiale lipsă. Rezultatul de 300/471 descrie structura cap–tijă–grindă. În cele trei grupuri recuperate, numărul de grinzi este încă ambiguu pe câte o tijă și durata rămâne deschisă. Rapoarte în `data/int-results/circuit-hooks.json` și `data/int-results/rhythm-census-circuit-hooks.json`.

### Ramuri între masa de la capătul tijei și rândul comun

Rulare cu `sh integral/return-hooks.sh` după `sh integral/circuit-hooks.sh`. Ramura din masa de la capătul tijei întâlnește un rând care ajunge la cealaltă tijă. Rândul poate traversa ramura sau poate continua pe un segment comun. Ambele lecturi privind existența grinzii parțiale sunt păstrate.

Pe W-38 grinda 383 are 22/22 eșantioane în mască și completează grupul 382–383. Pe W-45 grinda 336 are 24/24 și aparține tijei 202. Grinda principală 337 și rândul ajung la aceeași joncțiune pe tija 201. Măștile grinzii 337 și tijei 201 au 43 de pixeli comuni, dar capul 43 nu are legătură adnotată cu grinda 337. Auditul semnalează lipsa corespondenței structurale și verifică blocarea calculului ritmic. Nu se modifică referința. Doar primul grup devine complet.

Pe cele 15 pagini sunt 301/471 componente complete și 583/703 grinzi cu 28 false. Legăturile tijă–grindă ajung la 1583 cu 16 greșite și 79 neverificabile. Numărătorile exacte rămân 1696, cele ambigue cu adevărul prezent ajung la 301, iar cele greșite scad la 224. Testele acoperă 17 întreruperi, 15 transpuneri, inversări, pierderea sau dublarea incidențelor și restaurarea intrărilor. Detalii în `data/int-results/return-hooks.json` și `data/int-results/rhythm-census-return-hooks.json`.

### Două circuite cu o ramură comună

Rulare cu `sh integral/paired-cycle-hooks.sh` după `sh integral/return-hooks.sh`. Un circuit leagă ramura de tijă prin rând. Al doilea ajunge la grinda principală printr-un cot sau prin cealaltă tijă. Auditul cere trasee continue și o contribuție proprie pentru fiecare muchie în afara joncțiunilor. Numai trăsătura neatribuită susține noua ipoteză.

Pe W-07 grinda 413 are 25/25 eșantioane în mască, iar pe W-21 grinda 441 are 20/21. Ambele grupuri devin complete. Auditul global verifică 303/471 componente complete, 585/703 grinzi cu 28 false și 1585 legături tijă–grindă cu 16 greșite și 79 neverificabile. Numărătorile exacte rămân 1696, cele ambigue cu adevărul prezent cresc la 303 și cele greșite scad la 222. În 17 grupuri cu numărători concurente există 33 de valori de bază unanime condiționale și 16 ambigue. S-au verificat 16 întreruperi, 15 transpuneri, reversibilitatea, conservarea grupurilor anterioare și comparațiile exhaustive. Detalii în `data/int-results/paired-cycle-hooks.json` și `data/int-results/rhythm-census-paired-cycle-hooks.json`.

### Trăsătură interioară pe rândul dintre două tije

Rulare cu `sh integral/rim-hooks.sh` după `sh integral/paired-cycle-hooks.sh`. În `ink-rim-paths.js` fiecare traseu este reprezentat prin celulele de interpolare care conțin cerneală. Se urmăresc componentele adiacente amprentei rândului, fără modificarea imaginii. În `rim-hooks.js` trăsătura interioară trebuie să aibă două contacte separate, câte unul cu fiecare braț al aceleiași tije, și niciunul cu cealaltă tijă. Nu este revendicată muchia întreagă a rândului. Rămâne posibilă și lectura fără grindă parțială.

Pe W-48 grinda 294 are 30/31 eșantioane în mască, cu un eșantion pe rândul 700. Capul 317 o leagă de tija 384. Sunt acum 304/471 componente complete și 586/703 grinzi cu 28 false. Sunt 1586 incidențe tijă–grindă cu 16 greșite și 79 neverificabile. Numărătorile exacte rămân 1696, cele ambigue cu adevărul prezent ajung la 304 și cele greșite scad la 221. Testele includ 48 de verificări sintetice pe cele opt simetrii ale grilei, șapte întreruperi, 15 transpuneri și controlul conservării grupurilor. Detalii în `data/int-results/rim-hooks.json`.

### Ramură terminală înainte de contactul tijei cu grinda principală

Rulare cu `sh integral/shaft-end-hooks.sh` după `sh integral/rim-hooks.sh`. Ramura liberă pleacă de la ultima joncțiune a tijei înaintea grinzii comune. Fiecare capăt de tijă are un traseu propriu de la cap și un traseu comun prin grindă. Muchiile sunt verificate pe imagine, independent de clasificarea umplerii capului. Pe W-48 grinda 310 are 35/35 eșantioane în mască. Capul 482 este adnotat plin și apare gol în lectura vizuală. Se păstrează contradicția și blocarea calculului ritmic. Recuperarea structurală nu rezolvă umplerea.

Față de etapa `circuit-hooks`, cele patru etape au adăugat șase grinzi cu 156/158 eșantioane în măști. Pe V1 rezultatul este 587/703 cu 28 false, 1587 incidențe tijă–grindă cu 16 greșite și 79 neverificabile. Numărătorile exacte rămân 1696, cele ambigue care includ varianta corectă ajung la 305 și cele greșite scad la 220. Componentele complete cresc de la 300 la 305 din 471 fără pierderi. Cazul W-45 cu proprietate contradictorie rămâne incomplet. Mai sunt opt grupuri existente în care lipsesc numai grinzi parțiale și incidențele aferente.

Testele etapei includ 11 întreruperi, 15 transpuneri, 1000 de comparații exhaustive ale solverului, controlul celor 157 de evenimente condiționale și auditul pe toate cele 471 de componente. Detalii în `data/int-results/shaft-end-hooks.json` și `data/int-results/rhythm-census-shaft-end-hooks.json`.

### Bifurcație pe rând între tije

Rulare cu `sh integral/row-fork-hooks.sh` după `shaft-end-hooks`. Ramura întâlnește rândul care continuă la tija vecină. La bifurcație, traseul fie revine la masa grinzii comune, fie se termină liber. Am păstrat ambele citiri ritmice și semnalul de ambiguitate. Pe W-38 grinda 362 are 33/34 eșantioane în mască, pe W-48 grinda 289 are 35/35.

Pe 15 pagini sunt 307/471 componente complete structural, 589/703 grinzi cu 28 false și 1589 incidențe cu 16 greșite și 79 neverificabile. Numărătorile rămân 1696 exacte, 305 ambigue cu adevărul prezent și 220 greșite. Am verificat 14 întreruperi, 15 transpuneri, reversibilitatea și conservarea componentelor. Cele 180 de grupuri verificate ritmic rămân aceleași. Rapoartele sunt în `data/int-results/row-fork-hooks.json` și `data/int-results/rhythm-census-row-fork-hooks.json`.

### Vârf despicat la ieșirea din rând

Rulare cu `sh integral/split-tip-hooks.sh` după `row-fork-hooks`. Ramura independentă pleacă din masa tijei, întâlnește un rând și se termină în două vârfuri libere. Rândul închide circuitul prin tija vecină și grinda principală. Pe ambele tije existau deja citirile 1 și 2. Câmpul de numărare urmează acum incidențele explicite. Am păstrat citirile alternative și starea anterioară. Pe tija vecină, varianta 2 nu are suport în acest graf. Ambele durate rămân deschise.

Pe W-01, grinda 511 are 56/56 eșantioane în mască. Pe V1 sunt 308/471 componente complete structural, 590/703 grinzi cu 28 false, 1590 legături cu 16 greșite și 79 neverificabile. Numărătorile și cele 180 de grupuri verificate ritmic nu se schimbă. Cele opt întreruperi și 15 transpuneri au trecut. Rapoarte în `data/int-results/split-tip-hooks.json` și `data/int-results/rhythm-census-split-tip-hooks.json`.

### Ramură bifurcată pe o tijă cu punte deschisă

Rulare cu `sh integral/open-fork-hooks.sh` după `split-tip-hooks`. La ultima joncțiune înaintea capătului liber al tijei, o ramură se desparte în două vârfuri libere. Recunoașterea precedentă raportează grinda comună pe imagine, fără drum prin schelet. Semnalul de ambiguitate blochează proiecția ritmică a întregului grup. Numărul grupurilor proiectate fără verificare scade de la 41 la 40. Cele 180 de grupuri verificate și cele 484 de evenimente rămân neschimbate.

Pe W-21, grinda 412 are 23/27 eșantioane în mască și asocierea cu tija 247 corespunde adnotării. Măștile acestor două simboluri nu se ating. Există un traseu în imaginea completă, care poate folosi și altă cerneală. Grinda 413 din același grup lipsește încă. La fel, rămân nerezolvate 415 și 444 pe W-21, 371 pe W-38 și 332 pe W-45 în categoria grupurilor deja detectate cu lipsuri exclusiv de grinzi parțiale și legături.

Pe V1 sunt 591/703 grinzi cu 28 false, 1591/1902 legături cu 16 greșite și 79 neverificabile. Numărătorile sunt 1696 exacte, 306 ambigue care includ adevărul și 219 greșite. Rămân 308/471 componente complete structural. Testele au inclus cinci întreruperi, transpunerile tuturor paginilor, revenirea exactă la graful anterior și verificarea solverului. Rezultatele sunt în `data/int-results/open-fork-hooks.json` și `data/int-results/rhythm-census-open-fork-hooks.json`.

### Contact între măști și conectivitate pe pagină

Auditul `beam-mask-connectivity.js` compară cele 1902 de legături cu `beam-contact-audit.js` și verifică fiecare pereche exact o dată. În raportul `data/int-results/beam-mask-connectivity-open-fork-hooks.json`, câmpul `missing` privește grinda, iar `linkFound` privește incidența. Folosim vecinătatea de opt pixeli pe imaginea originală. Un portativ poate uni simboluri distincte.

| Relația între măști | Legături recuperate | Legături lipsă |
| --- | ---: | ---: |
| Suprapunere | 1289 | 190 |
| Adiacență fără suprapunere | 105 | 14 |
| Conectate numai prin altă cerneală | 190 | 96 |
| Componente separate pe pagină | 7 | 11 |

Dintre cele 45 de grinzi lipsă cu un singur proprietar adnotat, 34 se suprapun cu tija, două sunt adiacente, patru sunt conectate prin altă cerneală și cinci sunt complet separate. Toate cele cinci separate sunt pe W-21, inclusiv 415 și 444. Cele trei recuperări precedente, 362 pe W-38, 289 pe W-48 și 511 pe W-01, au drum local între pixelii exclusivi ai celor două măști. Aceste măsurători folosesc adnotările exclusiv în audit.

### Ramuri terminale în grupuri încă incomplete

Rulare cu `sh integral/terminal-arm-hooks.sh` după `open-fork-hooks`. Ultima joncțiune înaintea capătului liber al tijei are o ramură cu vârf liber și două muchii ale tijei. În lipsa unei demonstrații pentru grupul întreg, noile legături rămân ipoteze și proiecția ritmică se blochează. Cele șase ramuri au 135/137 eșantioane în măști. Grinda 385 de pe W-43 avea deja acoperire în imagine, fără o atribuire explicită. Pentru 424 pe aceeași pagină se păstrează alternativa de linie suplimentară. La 415 pe W-07 încă lipsește o a treia grindă. La 427 pe W-21 grinda principală existentă nu are corespondent confirmat.

Pe 15 pagini, 596/703 grinzi cu 28 false, 1597/1902 incidențe cu 16 greșite și 79 neverificabile. Numărătorile sunt 1696 exacte, 311 ambigue cu adevărul prezent și 214 greșite. Toate cele 308 componente complete și cele 180 de grupuri verificate ritmic s-au păstrat. Proiecțiile neverificate scad de la 40 la 37. Verificarea include 18 întreruperi, 15 transpuneri, reversibilitate și auditul celor 471 de componente. Detalii în `data/int-results/terminal-arm-hooks.json`.

### Două circuite pe același rând

Rulare cu `sh integral/row-loop-hooks.sh` după `terminal-arm-hooks`. Fiecare dintre două tije din grup întâlnește un circuit. Două trasee leagă aceleași joncțiuni, iar unul aparține rândului care continuă între tije. Cele două propuneri depind de aceeași dovadă. La întreruperea oricăreia dintre cele zece muchii ambele dispar. Transpunerea a fost verificată pe toate cele 15 pagini.

Pe W-21 grinzile 435 și 436 au împreună 47/47 eșantioane în măști. Lipsește încă nota 65 pe tija 207. Pe V1 sunt 598/703 grinzi cu 28 false și 1599/1902 incidențe cu 16 greșite și 79 neverificabile. Numărătorile sunt 1696 exacte, 312 ambigue cu adevărul prezent și 213 greșite. Rămân 308 componente complete și 180 de grupuri verificate ritmic. Detalii în `data/int-results/row-loop-hooks.json`.

### Cap de acord la intersecția unei tije cu o buclă de portativ

Rulare cu `sh integral/loop-chord-arm.sh` după `row-loop-hooks`. La joncțiune se disting continuările tijei, continuările rândului, o buclă și o ramură cu capăt liber. Grinda comună are și o tijă care poartă deja un acord. Condițiile propun o posibilă notă pe prima tijă. Umplerea, poziția muzicală și durata rămân nededuse. Centrul raportat este media pixelilor ramurii și servește localizării. Testele au întrerupt fiecare dintre cele șase muchii, au eliminat apartenența buclei la rând și au verificat transpunerea pe toate paginile.

Pe W-43, cele 25 de eșantioane ale ramurii sunt în masca notei 202, cu tija 631. Componenta cu notele 201–204, tijele 631–632 și grinzile 628–629 devine completă structural. Ambiguitatea numărului de grinzi rămâne. Auditul individual al celor 471 de componente păstrează cele 308 deja complete. Pe V1 sunt acum 2296/2542 capete principale cu 290 localizări false, 2273 legături cap–tijă cu una greșită și 326 neverificabile. Dintre cele 34 de grinzi parțiale lipsă cu suprapunere la începutul celor trei etape, 28 rămân nelocalizate. Numărul grupurilor verificate ritmic rămâne 180. Rapoartele sunt în `data/int-results/loop-chord-arm.json` și `data/int-results/rhythm-census-loop-chord-arm.json`.

### Două tije independente legate printr-un circuit pe rând

Rulare cu `sh integral/flag-loop-pair.sh` după `loop-chord-arm`. Un traseu al portativului continuă dincolo de ambele tije. Un alt traseu închide circuitul la capetele lor. La una dintre intersecții există o ramură cu capăt liber. Traseul de închidere rămâne și în rândul original. Interpretarea cu steag și interpretarea cu două grinzi rămân alternative incompatibile. Ambele durate sunt deschise.

Pe W-48 grinzile 115 și 114 au 78/78 și 26/26 eșantioane în măști. Grupul cu tijele 99 și 102 explică toate cele trei legături din referință. Sunt 310/471 componente complete structural, 600/703 grinzi cu 28 false și 1602/1902 incidențe cu 16 greșite și 79 neverificabile. Numărătorile sunt 1696 exacte, 314 ambigue cu adevărul prezent și 211 greșite. Am verificat cele zece întreruperi, 15 transpuneri, reversibilitatea, toate componentele anterioare și păstrarea celor 180 de grupuri verificate ritmic. Raport în `data/int-results/flag-loop-pair.json`.

### Perechi cu ramură și contacte întrerupte

Rulare cu `sh integral/flag-open-pair.sh` după `flag-loop-pair`. O ramură propusă inițial ca steag intră în intervalul dintre două tije consecutive în ordinea portativului. Trăsătura candidată pentru grinda comună fie ajunge la capătul celeilalte tije pe rând, fie întâlnește o masă pe rândul vecin. Fiecare întrerupere este păstrată în `detached`. Nu se adaugă pixeli. Alternativa cu steag rămâne în graf. Grupurile sunt blocate ritmic.

Pe W-48, grinda 92 are 83/86 eșantioane în mască și grinda 93 are 28/28. Legătura dintre 92 și tija 84 este întreruptă. Grupul devine complet structural față de adnotări. La 303 ambele contacte cu tijele sunt întrerupte, cu 51/57 eșantioane în mască. Ramura 304 are 19 eșantioane exclusiv în propria mască, 16 comune cu 303 și 4 în exterior. Evaluatorul o atribuie ambelor grinzi. Grupul rămâne incomplet la verificarea strictă chiar dacă toate incidențele adnotate sunt recuperate. Auditul verifică separat suprapunerea și proprietarii, fără modificarea evaluatorului.

Pe cele 15 pagini sunt 311/471 componente complete structural, 604/703 grinzi cu 28 false și 1608/1902 incidențe cu 16 greșite și 79 neverificabile. Numărătorile sunt 1696 exacte, 318 ambigue cu adevărul prezent și 207 greșite. Cele 180 de grupuri verificate ritmic rămân identice. Din cele 28 de grinzi parțiale lipsă cu suprapunere la începutul celor două etape, rămân 25.

Testele includ 17 întreruperi, inversarea muchiilor, transpunerea tuturor paginilor, introducerea unei tije intermediare și dublarea poziției vecine. `flag-pair-contact-audit.js` compară marcajele de întrerupere cu drumurile limitate la cele două măști de referință. Pentru cele două etape împreună confirmă șase contacte locale și trei întreruperi. Detalii în `data/int-results/flag-open-pair.json` și `data/int-results/rhythm-census-flag-open-pair.json`.

### Contact între grindă și un cap de acord contestat

Rulare cu `sh integral/beam-end-conflict.sh` după `flag-open-pair`. Grinda comună are la un capăt o masă cu un singur contact terminal al unei tije de acord. Ramura parțială pleacă din aceeași masă sau din ultima joncțiune a celeilalte tije. Verificarea pe imagine confirmă continuitatea masei și traseele către porturi. Pozițiile anterioare ale capetelor rămân contestate. Semnalul explicit `head-beam-conflict` blochează ritmul.

Pe W-43, grinzile 577, 582, 682 și 683 au 279/290 eșantioane în măști. Toate cele șase contacte adnotate au drum local între măști. Fiecare grup rămâne incomplet cu două capete lipsă și o poziție falsă. Pe cele 15 pagini sunt 608/703 grinzi cu 28 false și 1614/1902 incidențe cu 16 greșite și 79 neverificabile. Numărătorile sunt 1696 exacte, 322 ambigue cu adevărul prezent și 203 greșite. Am păstrat cele 311 componente complete și cele 180 de grupuri verificate ritmic. Testele includ 12 întreruperi inclusiv în mase, 15 transpuneri și verificarea inversării muchiilor. Detalii în `data/int-results/beam-end-conflict.json`.

### Reconstrucția simultană a acordurilor la capetele contestate

Rulare cu `sh integral/beam-end-chords.sh` după `beam-end-conflict`. Pentru cele două tije legate prin grinda comună se caută simultan ramuri distincte. O ramură terminală întâlnește rândul și se încheie liber. O ramură interioară închide un circuit prin tijă și rând. Se cere câte o singură propunere pe fiecare tijă și se verifică din nou contactele prin masa de cerneală. Poziția unei ipoteze este media pixelilor distincți ai ramurii. Interpretarea anterioară se poate reface exact. Avertismentele vechii lecturi sunt păstrate, iar capetele noi nu primesc înălțime, umplere sau durată definitivă.

Pe W-43 capetele 195, 198, 243 și 245 au împreună 84/89 eșantioane în măști. Două localizări false la grinzi și două legături cap–tijă neverificabile dispar. Sunt acum 2300/2542 capete principale cu 288 false și 2277 legături cap–tijă cu una greșită și 324 neverificabile. Grupurile 577–582 și 682–683 sunt complete structural. Ambele rămân blocate ritmic. Pe 15 pagini sunt 313/471 componente complete și aceleași 180 de grupuri verificate ritmic.

Cele 33 de întreruperi, inversarea muchiilor și cele 15 transpuneri verifică dependența de traseele declarate. Auditul compară toate componentele, verifică restaurarea grafului, conservarea tuturor capetelor deja localizate și absența referințelor active către capetele retrase. Rapoarte în `data/int-results/beam-end-chords.json` și `data/int-results/rhythm-census-beam-end-chords.json`.

### Circuit la grindă și înlocuirea capului de la joncțiune

Rulare cu `sh integral/bridge-head-cycle.sh` după `beam-end-chords`. Grinda comună are la un capăt o masă cu contact verificat și la celălalt un circuit printr-o ramură. O trăsătură distinctă întâlnește rândul la capătul opus celui marcat inițial drept cap. Ipoteza grupează cele două tije, mută localizarea contestată pe acea trăsătură și păstrează lectura anterioară în arhivă. Liniile suplimentare se retrag numai dacă au drept unic proprietar capul retras și sunt fragmente incidente ale aceleiași tije. Traseele originale rămân intacte.

Pe W-01, capul 49 are 25/26 eșantioane în mască, iar pe W-07 capul 117 are 32/32. Grinzile 293, 294, 449 și 450 au împreună 325/325. Toate cele șase contacte tijă–grindă au drum local între măști. Cele două ipoteze cu steag rămân disponibile, iar pe W-01 există și o punte deschisă. Grupurile sunt complete structural, cu durata blocată. A fost verificată revenirea exactă la graful anterior.

Pe 15 pagini sunt 2302/2542 capete principale cu 286 false, 2279 legături cap–tijă cu una greșită și 322 neverificabile. Liniile suplimentare false scad de la 237 la 235. Sunt 612/703 grinzi cu 28 false și 1620/1902 incidențe cu 16 greșite și 79 neverificabile. Numărătorile sunt 1696 exacte, 326 ambigue cu adevărul prezent și 199 greșite. Am păstrat toate cele 313 componente complete anterior și am ajuns la 315/471. Cele 180 de grupuri verificate ritmic sunt neschimbate. Testele includ 29 de întreruperi, 15 transpuneri, inversarea muchiilor și revendicarea trăsăturilor de către alți proprietari. Detalii în `data/int-results/bridge-head-cycle.json`.

### Contact fizic și apartenență muzicală

Rulare cu `node integral/beam-contact-audit.js --bridge-head-cycle`. Auditul compară cele 112760 perechi de tije și grinzi de pe aceeași pagină, exclusiv pe V1. Dintre cele 1499 de perechi cu cerneală comună, 1479 au o legătură printr-un cap adnotat. Celelalte 20 au fiecare drum local între regiuni exclusive ale celor două măști. În 9 cazuri grinda are o singură tijă adnotată și atinge încă o tijă ale cărei capete nu au grinzi adnotate.

Auditul reproduce separat pe fiecare pagină numărul legăturilor punctate greșit. Din cele 16, 11 au suprapunere, alte două au drum local fără suprapunere și trei nu au drum local între măști. Toate trei sunt pe W-45, la grinzile 339 și 368. Prezența unui drum poate indica inclusiv o intersecție incidentală. Păstrăm toate cele 16 erori în scor. Raportul `data/int-results/bridge-head-cycle-unlinked.json` păstrează împreună măștile alternative pentru aceeași predicție.

### Ramură pe rând înainte de tija vecină

Rulare cu `sh integral/row-spur-hooks.sh` după `bridge-head-cycle`. O trăsătură cu traseu propriu pleacă dintr-o joncțiune a tijei și se termină pe un rând care continuă către cealaltă tijă a aceleiași grinzi. Păstrăm lectura de portativ singur. Lipsa unui traseu separat lasă cazul nedecis. Rândul este intact în ambele lecturi.

Pe W-21 grinzile 421 și 430 au 43/43 și 28/28 eșantioane în mască. Pe W-38 grinda 377 are 38/39. Toate trei au exact proprietarii adnotați. Capul 28 de pe W-21 rămâne nelocalizat. Pe W-38 grinda principală 378 rămâne fără corespondent. Auditul pe 15 pagini confirmă 615/703 grinzi cu 28 false, 1623/1902 incidențe cu 16 greșite și 79 neverificabile. Numărătorile sunt 1696 exacte, 327 ambigue cu adevărul prezent și 198 greșite. Cele 315 componente complete și cele 180 de grupuri verificate ritmic se păstrează. Verificări cu 16 întreruperi, 15 transpuneri, inversarea muchiilor și restaurarea datelor. Detalii în `data/int-results/row-spur-hooks.json`.

### Localizarea grinzii între o masă și o ramură de tijă

Rulare cu `sh integral/mass-shaft-path.sh` după `row-spur-hooks`. Pentru o grindă deja atribuită la două tije, căutăm printre traseele ei unicele contacte cu ambele capete libere. Un capăt ajunge printr-o masă cu toate porturile conectate în imaginea originală, celălalt printr-o muchie a celeilalte tije. Dacă două trasee satisfac aceeași relație păstrăm gruparea veche. Nu folosim distanțe, orientări sau grosimi. Arhivăm gruparea și contactele retrase, iar cerneala rămasă fără proprietar revine la fragmentele neexplicate.

Pe W-38 grinda 378 are 108/108 eșantioane în mască. Vechea localizare folosea șase trasee, inclusiv o parte din bara 600, încă nerecunoscută. Ambele incidențe cu tijele 224 și 225 devin verificabile. Împreună cu grinda parțială 377 rezultă o componentă completă structural. Numărul de grinzi rămâne ambiguu și există un posibil punct de prelungire. Nu se emite o durată.

Pe V1 sunt 616/703 grinzi cu 27 false, 1625/1902 incidențe cu 16 greșite și 77 neverificabile. Sunt 316/471 componente complete și 180 de grupuri verificate ritmic. Testele verifică patru întreruperi inclusiv în masa comună, inversarea muchiilor, 15 transpuneri și restaurarea exactă. Rapoarte în `data/int-results/mass-shaft-path.json` și `data/int-results/rhythm-census-mass-shaft-path.json`.

### Bare comune mai multor portative

Rulare cu `sh integral/system-boundaries.sh` după `mass-shaft-path`. Etapa propune limite prin trei probe de incidență. O trăsătură liberă poate întâlni în ordine rândurile exterioare ale unor portative consecutive. O tijă contestată poate avea un drum unic prin joncțiuni distincte pentru toate rândurile sistemului. În imagine, o urmă continuă poate atinge în ordine portativele de la primul la ultimul rând exterior, inclusiv printr-o muchie verificată la capăt. Portativele rămân intacte. Fiecare propunere este marcată ca ipoteză. Delimitarea măsurilor rămâne deschisă.

| Pagina | Bara V1 | Eșantioane ale primitivei în mască | Conflict păstrat |
|---|---|---|---|
| W-07 | 553 | 513/513 | Tijă 78 |
| W-07 | 557 | 528/528 | Tijă 51 |
| W-21 | 554 | 893/893 | Întinderea completă a barei rămâne nedovedită |
| W-38 | 600 | 2668/2671 | Funcția limitei rămâne deschisă |
| W-38 | 762 | 2631/2637 | Grindă 1 |

Pe V1 localizările cresc de la 255 la 260 din 309, cu aceleași 17 false. Suprapunerea eșantioanelor nu măsoară acoperirea întregii măști. Pe W-07 arhivăm duratele a două capete, iar pe W-38 pe cele ale altor șase. Aceste valori devin nule în graful curent. Auditul compară integral ieșirile ritmice pe fiecare pagină și verifică absența evenimentelor pentru proprietarii contestați. Rămân 316/471 componente complete structural și 180 grupuri verificate ritmic. Testele includ 23 de întreruperi de cerneală, inversarea muchiilor, 15 transpuneri, revendicarea trăsăturii de către un simbol și restaurarea exactă.

Raportul `data/int-results/system-boundaries.json` descrie propunerile. Inventarul separat `data/int-results/system-boundaries-misses.json` reține primitivele cu cele mai multe eșantioane în masca fiecărei bare lipsă. Sunt 34 libere, 14 folosite la tije și una la o grindă, fără egalități. Aceste numărători nu decid identitatea muzicală. Pentru bara 611 de pe W-38 o întrerupere separă traseul de ultimul rând.

### Bare cu martori laterali pe fiecare rând

Rulare cu `sh integral/row-boundaries.sh` după `system-boundaries`. Identificăm un drum unic între joncțiunile exterioare. Fiecare rând trebuie să aibă o ramură proprie în afara drumului, cu cerneală verificată. O joncțiune revendicată de două rânduri nu dovedește ordinea lor. Păstrăm pintenii liberi de pe aceeași trăsătură. Respingem revendicările de simboluri și protejăm tijele cu legături la grinzi.

Testarea fără protecția tijelor a expus trei tije reale pe W-04 și W-47 cu aceeași structură. O tijă izolată rămâne interpretare concurentă pentru bara 142 de pe W-33. Am suspendat durata capului 36 și am păstrat semnalul de punte deschisă.

Pe V1 barele cresc de la 260 la 266/309 cu aceleași 17 false. Localizările noi sunt 142, 168 și 174 pe W-33, 453 pe W-40 și 44 și 48 pe W-48. Verificări cu 26 de întreruperi, 30 de retrageri individuale ale martorilor, 15 transpuneri, inversarea muchiilor și restaurare exactă. Ieșirile ritmice sunt identice. Raport în `data/int-results/row-boundaries.json`.

### Bare cu contacte exterioare incomplete

Rulare cu `sh integral/inner-boundaries.sh` după `row-boundaries`. O primă ipoteză bazată doar pe ordinea intersecțiilor interioare a inclus o cheie Fa, un arpegiu și două tije. Verificăm proprietatea muchiilor, respingem bifurcațiile laterale și cerem ca traseul să continue dincolo de ambele intersecții interioare extreme. Contactele exterioare absente sunt consemnate în dovadă. Nu completăm traseul până la rând.

Cele patru ipoteze localizează bara 150 pe W-33, 86 și 98 pe W-37 și 55 pe W-48. Pentru ultimele trei există și o ipoteză de tijă. Localizarea unei bare nu autorizează împărțirea măsurilor. Rămân 17 bare false. Pe 15 pagini sunt 270/309 bare localizate și 39 lipsă, dintre care 25 au cea mai mare suprapunere cu o trăsătură liberă, 13 cu tije și una cu o grindă.

Auditul verifică 17 întreruperi, 15 retrageri individuale ale contactelor, bifurcații și revendicări concurente. Cele 64 de verificări sintetice din `node integral/row-boundaries-test.js` folosesc trasee frânte în patru transformări, lipsa unuia sau ambelor contacte exterioare, permutarea rândurilor și proprietari concurenți. Sunt teste ale stratului de relații pe primitive date. Cele 15 ieșiri ritmice coincid integral cu cele din `system-boundaries`. Detalii în `data/int-results/inner-boundaries.json` și `data/int-results/inner-boundaries-misses.json`.

### Acorduri pe trasee atribuite unor bare

Rulare cu `sh integral/shaft-chord-branches.sh` după `inner-boundaries`. Pe V1, 10 dintre cele 17 bare false sunt localizate pe tije. Cele nouă de pe W-43 corespund unor acorduri. Căutăm pe un drum unic ramuri cu rădăcini distincte și vârfuri libere. Cerem cerneală proprie în afara rândurilor și o ramură care se desprinde independent sau continuă prin capătul tijei. Un contact comun cu o altă tijă pe rând este permis numai la rădăcină. O bară reală de pe W-37 avea și ea două ramuri, ambele pornind pe rând, fără continuare prin capăt.

Pe W-43 sunt recuperate tijele 442, 482, 644, 677 și 630 cu 1018/1020 eșantioane în măști. Cele 12 capete au 334/367. Fiecare acord are exact mulțimea de capete adnotată pentru tija sa. Retragem patru coloane care foloseau limite contestate. Arhivăm valorile anterioare și lăsăm deschise umplerea, poziția muzicală și durata. Nu deducem alte limite de măsură.

Pe 15 pagini sunt 2314/2542 capete principale cu 286 false, 2209/2337 tije cu 261 false și 2291 legături cap–tijă cu una greșită și 322 neverificabile. Barele rămân 270/309 cu 12 false în loc de 17. Toate ieșirile ritmice coincid cu etapa anterioară. Verificări cu 49 de întreruperi, 49 de revendicări de către simboluri, 15 transpuneri, inversarea muchiilor și restaurare exactă. Raport în `data/int-results/shaft-chord-branches.json`.

### Acorduri cu bifurcație și contact pe rând

Rulare cu `sh integral/shaft-fork-return.sh` după `shaft-chord-branches`. O ramură ajunge la două vârfuri libere printr-o bifurcație independentă de rânduri. Cealaltă are o rădăcină distinctă și fie se termină pe rând, fie revine la următoarea joncțiune a tijei prin rând. Funcția muzicală a fiecărei trăsături rămâne ipotetică.

Pe W-43, tija 363 primește capetele 68 și 69, iar tija 574 primește 229 și 230. Pe V1 sunt 2318/2542 capete principale cu 286 false, 2211/2337 tije cu 261 false, 2295 legături cap–tijă cu una greșită și 322 neverificabile. Rămân 270/309 bare cu 10 false. Verificarea a inclus 25 de întreruperi, 25 de revendicări concurente, 15 transpuneri și restaurarea tuturor referințelor. Raport în `data/int-results/shaft-fork-return.json`.

### Circuit pe o ramură de acord

Rulare cu `sh integral/shaft-cycle-chords.sh` după `shaft-fork-return`. O ramură descrie un circuit pe o joncțiune sau prin două căi care au fiecare cerneală proprie între aceleași joncțiuni. O altă ramură se termină liber, de la altă rădăcină. O continuare unică de la capătul tijei către o bifurcație cu vârfuri libere poate furniza încă un cap. Prezența unei bucle nu decide umplerea.

Pe W-43, o interpolare între pixeli deja vecini atingea fundalul în interiorul curbei. Verificarea pentru circuit cere continuitatea fiecărui pas original, ordinea eșantioanelor și conectivitatea separată a fiecărei joncțiuni. Nu modificăm imaginea. Cele 12 teste sintetice din `node integral/shaft-cycle-walk-test.js` includ ordine incorectă, joncțiune ruptă, transpunere și parcurgere inversă.

Tija 512 primește capetele 149, 150 și 151, iar tija 697 primește 263 și 264. Am suspendat vechea contradicție de număr între barele 15 și 21. Ambele portative au acum zero limite intermediare în lectura activă. Alinierea rămâne deschisă. Celelalte trei contradicții de număr se păstrează. Testele au inclus 23 de întreruperi, 23 de revendicări concurente și 15 transpuneri.

În cele trei etape de după `inner-boundaries`, W-43 trece de la nouă la zero bare false și păstrează toate cele 15 bare localizate anterior. Cele nouă tije au 1779/1783 eșantioane în măști și cele 21 de capete au 605/655. Aceste fracții descriu eșantioanele primitivelor. Nu dovedesc segmentarea integrală sau identitatea muzicală. Pe V1 sunt 2323/2542 capete principale cu 286 false, 2213/2337 tije cu 261 false și 2300 legături cap–tijă cu una greșită și 322 neverificabile. Barele rămân 270/309 cu opt false. Raport în `data/int-results/shaft-cycle-chords.json`.

### A doua trăsătură a cheii Do

Rulare cu `sh integral/clef-spines.sh` după `shaft-cycle-chords`. Pe o cheie Do deja propusă, verificăm două drumuri disjuncte și contacte directe între ele prin fiecare rând interior, în ordine. Dacă primul traseu a fost interpretat ca bară individuală, păstrăm lectura inițială în arhivă și propunem completarea cheii. Retragem coloana care folosea limita contestată. Rândurile rămân martori ai legăturii și nu sunt atribuite cheii.

Pe W-37, trăsăturile recuperate au 157/157 și 159/159 eșantioane în măștile cheilor 44 și 45. Clasa celor două chei era deja recunoscută. A treia posibilă trăsătură, din masca 46, nu are legăturile necesare. Pe V1 rămân 270/309 bare localizate și scădem de la opt la șase bare false. Evaluatorul de bază nu contabilizează atribuirea către simboluri în diagnosticul de cerneală neexplicată. Verificarea separată confruntă atât trăsătura, cât și corpul cheii cu aceeași mască și cu portativul adnotat. Testele includ 19 întreruperi, 15 transpuneri, inversarea muchiilor, schimbarea tipului cheii, revendicarea de către o tijă și restaurarea exactă. Ieșirile ritmice sunt identice. Raport în `data/int-results/clef-spines.json`.

### Continuarea unei tije prin rândurile portativului

Rulare cu `sh integral/shaft-continuation.sh` după `clef-spines`. O tijă fără cap, implicată într-o punte deschisă, întâlnește o presupusă bară la o joncțiune cu o singură continuare. Drumul către vârful liber opus întâlnește rândurile în ordine, cu ramuri distincte de traseul principal. Arhivăm bara și cele două coloane condiționate de interpretarea ei.

Pe W-04, înlocuirea întregului drum curbat cu segmentul dintre capetele sale ar introduce o tijă falsă, cu fracția 0,41 în evaluator. Păstrăm geometria segmentului original și înregistrăm continuarea în `stem.continuation`. Auditul separat parcurge cele șapte muchii în ordine și confirmă 161/161 eșantioane în masca tijei 221. Evaluatorul original păstrează asocierea cu aceeași tijă. Nu revendicăm o tijă nouă. Capul și grinda rămân deschise.

Pe 15 pagini scădem de la șase la cinci bare false cu 270/309 localizate. Auditul comun `boundary-owner-audit.js` verifică restaurarea, păstrarea legăturilor anterioare, șapte întreruperi, bifurcația concurentă și istoricul ambelor etape. Rapoarte în `data/int-results/shaft-continuation.json` și `data/int-results/clef-spines.json`.

### Cap detașat și linie suplimentară

Rulare cu `sh integral/detached-ledger.sh` după `shaft-continuation`. Căutăm o joncțiune izolată cu patru brațe terminale, două trasee disjuncte în muchii și o singură continuare de tijă încadrată în ordinea portativului. Verificăm că niciun alt cap sau proprietar de pe acel portativ nu concurează și că nu intervine alt portativ. Parcurgerea pixelilor cu opt vecini confirmă separarea fizică. Această configurație permite o ipoteză. Forma de cruce singură nu stabilește identitatea. Nicio lectură muzicală nu depinde de absența acestei configurații.

Pe W-04, masca de referință pentru capul 86 include 31/31 eșantioane, iar linia 331 include 85/85. Referința confirmă relația cu tija 221. Păstrăm ambele segmente ale tijei în ordine dinspre cap, cu joncțiunea originală. Evaluatorul citește primul segment. Tija deja localizată trece astfel și criteriul de acoperire. Cele 2230 de localizări corecte de tije includ duplicate și rămân neschimbate.

Pe V1 trecem de la 2323 la 2324/2542 capete principale, de la 2213 la 2214/2337 tije acoperite, de la 346 la 347/717 linii suplimentare și de la 2300 la 2301 legături cap–tijă confirmate. Rămân respectiv 286, 261 și 235 localizări false, o legătură greșită și 322 neverificabile. Auditul verifică restaurarea, inversarea traseelor, 15 transpuneri, 11 întreruperi, proprietari concurenți și identitatea rezultatelor ritmice pe fiecare pagină. Raport în `data/int-results/detached-ledger.json`.

În grupul grinzii 289 lipsesc relațiile cu tijele 218 și 221. Ambele au capete separate local de grindă, chiar dacă există drumuri prin alte zone de cerneală. Asocierea capului detașat rămâne ipotetică în motor. Umplerea, înălțimea și durata nu sunt deduse din această asociere.

### Bucle comune barei și rândului

Rulare cu `sh integral/boundary-loops.sh` după `detached-ledger`. Pe V1, 18 dintre cele 261 de tije false aveau drept sursă o bară în evaluator. Unele trasee aveau deja două interpretări în motor. Pentru o limită ipotetică ce revendică aceeași primitivă ca o tijă, refacem drumul prin rândurile portativelor în ordine. Căutăm o singură buclă simplă cu o singură joncțiune pe acel drum. La joncțiune, fiecare braț al buclei aparține atât rândului cât și primitivei barei. Reproducerea centrului din eșantioanele originale verifică proveniența capului gol. Nu selectăm bucle după mărime sau proporții.

Când lectura concurentă are un singur cap ipotetic fără durată și nicio grindă, mutăm perechea cap–tijă în arhiva reversibilă din `staffSignals`. Limita rămâne ipotetică. Cerneala originală, graful primitiv și portativele se păstrează. Pe W-07 două regiuni au același circuit, provenit din bara 557. Pe W-33 capul fals se suprapunea legăturii de prelungire 549. Retragerea capului nu reconstruiește acea legătură.

Capetele false scad de la 286 la 284 și tijele false de la 261 la 259. Legăturile cap–tijă neverificabile scad de la 322 la 320. Rămân 2324/2542 capete, 2214/2337 tije acoperite, 2301 legături confirmate și dezacordul 308–176 de pe W-40. Acesta rămâne punctat greșit. Auditul compară asocierile de referință, rezultatele ritmice pe fiecare pagină și întregul recensământ ritmic. Testele acoperă nouă grafuri sintetice, 15 transpuneri, inversarea muchiilor, 18 întreruperi, proprietari concurenți și restaurarea exactă. Raport în `data/int-results/boundary-loops.json`.

### Traversări de portativ revendicate de tije

Cu `sh integral/shaft-boundaries.sh` după `boundary-loops`, fiecare rând interior are două ramuri distincte, exterioare drumului tijei. Un rând lipsă la extremitate impune două vârfuri libere și capetele propuse între ele în ordinea portativului. Prima variantă admitea și o tijă de pe W-21 care se oprește pe rând, cu capul situat dincolo de extremitate. Am respins-o. Păstrăm nota ca interpretare concurentă și suspendăm durata numerică în patru cazuri. Limita nu închide automat măsura.

Pe 15 pagini recuperăm barele 161 pe W-33, 89 pe W-37, 538 pe W-45 și 52 pe W-48. Din 675 de eșantioane, 674 se află în măștile corespunzătoare. Acoperirea crește de la 270 la 274/309, cu cinci false în ambele variante. Celelalte localizări, legăturile și proiecțiile ritmice se păstrează. Verificări cu 19 întreruperi, 17 retrageri de martori, transpunere pe fiecare pagină și restaurare exactă. Raport în `data/int-results/shaft-boundaries.json`.

### Trasee cu bifurcație terminală, buclă sau contact la extremitate

Rulare cu `sh integral/fork-boundaries.sh` după `shaft-boundaries`. Pentru o primitivă liberă, separăm în memorie frunzele unei bifurcații terminale și buclele locale de drumul prin rândurile interioare. Păstrăm muchiile în dovadă, inclusiv ambele frunze. Nu alegem o continuare. Un contact cu o altă trăsătură este permis numai la o extremitate fără ramuri de rând. Trei continuări neterminale la aceeași joncțiune lasă rândul ambiguu, cum s-a întâmplat pe W-07. Ipotezele păstrează lista contactelor exterioare absente.

Pe W-37 recuperăm bara 113, pe W-40 bara 490, iar pe W-48 barele 49 și 58. Toate cele 587 de eșantioane se află în măștile corespunzătoare. V1 trece de la 274 la 278/309 bare, cu aceleași cinci false. Testele acoperă 16 variante de graf, 15 transpuneri, 22 de întreruperi, 14 retrageri de martori și restaurarea. Raport în `data/int-results/fork-boundaries.json`.

Față de `boundary-loops`, cele două etape au recuperat opt localizări de bare. Recensământul ritmic este identic pe V1. Rămân 316/471 grupuri complete structural, 180 verificate ritmic și zero valori greșite în audit. Localizarea barelor nu stabilește automat limitele muzicale ale măsurilor.

### Tijă izolată încadrată de două contacte ale grinzii

Rulare cu `sh integral/beam-window.sh` după `fork-boundaries`. Pentru o grupă cu o singură grindă, verificăm ordinea capetelor libere în reperul portativului. Între două contacte succesive, grinda trebuie să fie continuă pe imagine. Pentru tija izolată, traseul spre grindă întâlnește un singur rând, fie în gol, fie la joncțiunea terminală. Rândul trebuie să continue prin cerneală de ambele părți. Două candidaturi în același interval sau două grinzi concurente blochează asocierea. Niciun pixel de portativ nu este șters.

Relația rămâne ipotetică. Citirea fără grindă se păstrează în alternative, iar graful anterior se poate restaura. Nu deducem o durată prin gol. Pe W-04, referința confirmă cele trei relații 143–274, 180–281 și 258–297. Măștile de referință nu se ating în aceste perechi. Fiecare dintre cele trei componente are șase capete, șase tije și o grindă. Evaluarea verifică toate relațiile din componentă și absența unor proprietari suplimentari.

Pe cele 15 pagini trecem de la 1625 la 1628/1902 relații confirmate, cu aceleași 16 greșite și 77 neverificabile. Grupurile complete structural cresc de la 316 la 319/471. Numărul proiecțiilor neverificate scade de la 37 la 35 prin suspendarea a două citiri. A treia era deja suspendată. Rămân 180 de grupuri verificate ritmic, 484 de evenimente și zero valori greșite în acest audit. Localizările sunt identice. Raport în `data/int-results/beam-window.json`.

### Grindă cu joncțiune pe rândul comun

Rulare cu `sh integral/beam-corner.sh` după `beam-window`. O trăsătură continuă nerevendicată ca grindă pornește dintr-o joncțiune terminală a unei tije. În prima configurație, extremitatea opusă închide un circuit cu a doua tijă pe rândul portativului. În a doua configurație, o lectură de steag concurează cu o punte deschisă. Tija interioară are o ramură comună cu puntea și rândul, iar în intervalul terminal există o singură tijă izolată. Un gol de hârtie între extremități rămâne consemnat. Păstrăm interpretarea fără grindă, semnalul de steag și citirile anterioare. Nu acordăm durate.

Pe W-05, grinda 453 are 160/170 eșantioane în mască și trei legături confirmate. Pe W-40, grinda 238 are 106/109 și două legături confirmate. Pe cele 15 pagini trecem de la 616 la 618/703 grinzi cu 27 false și de la 1628 la 1633/1902 legături cu 16 greșite și 77 neverificabile. Numărul de grinzi pe tijă rămâne exact în 1705 cazuri. Cinci citiri greșite trec în categoria ambiguă cu valoarea corectă între alternative, reducând numărul greșit de la 198 la 193.

Componentele complete structural cresc de la 319 la 321/471. Cele două grupuri noi sunt blocate ritmic. Se mențin 215 grupuri proiectate, dintre care 180 verificate, 484 de evenimente și zero valori greșite în audit. Verificarea include toate relațiile componentelor, 15 transpuneri, 12 întreruperi, inversarea muchiilor, retragerea rândului, proprietari concurenți și restaurarea stării inițiale. Raport în `data/int-results/beam-corner.json`.

### Ramuri de acord pe rânduri distincte

Rulare cu `sh integral/row-chord-leaves.sh` după `beam-corner`. Un contact de cap poate fi un nod sau un pixel al unei singure muchii. Verificăm drumul până la capătul liber al tijei și ramurile prin care un rând continuă de ambele părți ale unei frunze. O buclă locală este admisă dacă drumurile se reunesc la aceeași joncțiune. O frunză izolată se poate confunda cu o grindă. Cerem ramuri independente pe rânduri distincte în același grup, cu proprietar unic. Umplerea și durata rămân condiționate.

Pe W-43, măștile capetelor 59, 63, 457 și 458 confirmă respectiv 24/25, 33/37, 22/23 și 32/42 eșantioane. Grinda 365 are acum grup complet și o proiecție verificată. Grinzile 464 și 465 rămân într-un grup incomplet. Toate relațiile de referință sunt acoperite, dar grinda scurtă a motorului are eșantioane în ambele măști. Aceeași suprapunere exista anterior.

Pe V1 trecem de la 2324 la 2328/2542 capete cu 284 false, de la 2301 la 2305 relații cap–tijă cu una greșită și 320 neverificabile. Grupurile structurale complete cresc de la 321 la 322/471, cele verificate ritmic de la 180 la 181 și evenimentele de la 484 la 488. Zero valori greșite în audit. Verificări cu 32 de întreruperi, proprietari concurenți, retragerea legăturilor, 15 transpuneri, inversarea grafului și restaurare exactă. Raport în `data/int-results/row-chord-leaves.json`.

### Capete separate de tijă, înaintea arcurilor de legato

Rulare cu `sh integral/beam-head-forks.sh` după `row-chord-leaves`. Pe același rând, două ramuri cu bifurcație terminală păstrează ordinea tijelor unei grinzi. Fiecare se află între extremitatea tijei și vechea ipoteză de cap în ordinea portativului. Nu admitem alt proprietar sau altă tijă interpusă. Verificăm intervalul de hârtie între extremitate și bifurcație. Extremitatea separată este explicită în tijă și în legătura cu noua ipoteză. Astfel, raportul incremental include grupa chiar dacă identificatorii capetelor și tijelor s-au păstrat.

Pe W-04, referința plasează vechile localizări pe arcurile de legato 387 și 388. Capul 127 are 44/45 eșantioane în mască și se leagă de tija 245. Capul 113 are 38/38 și se leagă de tija 247. Arcurile rămân de reconstruit. Grupul grinzii 296 devine complet structural. Proiecția ritmică neverificată este suspendată. Auditul include 13 întreruperi, umplerea artificială a fiecărui gol, retragerea legăturilor, concurența unui simbol, inversarea grafului, transpunere pe 15 pagini și restaurare exactă. Raport în `data/int-results/beam-head-forks.json`.

Pe V1 trecem de la 2328 la 2330/2542 capete și de la 284 la 282 localizări false. Legăturile cap–tijă cresc de la 2305 la 2307, cu una greșită și 318 neverificabile. Grupurile complete structural cresc de la 322 la 323/471. Dintre cele 214 grupuri proiectate, 181 sunt verificate ritmic. Rămân 488 de evenimente și zero valori greșite în audit.

### Tijă liberă între un cap separat și o masă cu ramură de steag

Rulare cu `sh integral/flag-shaft-gap.sh` după `beam-head-forks`. Înaintea etapei, dintre cele 123 de tije lipsă, 32 aveau cel puțin un cap localizat. Alte 89 aveau un traseu liber și niciun cap localizat. Două aveau traseul revendicat de altă tijă și niciun cap localizat.

O extremitate a unui drum unic trece într-o masă de cerneală cu o a doua trăsătură independentă. La extremitatea opusă, masa candidată a capului încadrează vârful în ordinea portativului. Se acceptă un gol de hârtie sau un gol traversat de un rând continuu. O a doua componentă interpusă invalidează lectura. Verificăm suportul ambelor mase și al trăsăturii steagului. Prima încercare folosea doar masa pentru steag și producea două localizări false. Evaluatorul original cere eșantioane ale trăsăturii. Durata, umplerea și interpretarea fără steag rămân deschise.

Pe W-21 recuperăm capul 34, tija 226 și steagul 322. Pe W-37 recuperăm capul 301, tija 150 și steagul 73. Măștile acoperă 96/96 eșantioane de tijă și 41/41 de steag. Pe cele 15 pagini trecem la 2332/2542 capete, 2216/2337 tije, 94 steaguri și 2309 legături cap–tijă. Numerele de localizări false rămân 282, 259 și 107. Recensământul grupurilor cu grinzi este identic. Auditul include proprietarul și nivelul ambelor steaguri, 18 întreruperi, revendicări concurente, retragerea rândului interpus, inversarea grafului, 15 transpuneri și restaurare exactă. Raport în `data/int-results/flag-shaft-gap.json`.

### Circuit între tijă, steag și portativ

Rulare cu `sh integral/flag-shaft-circuit.sh` după `flag-shaft-gap`. Două trasee intră prin contacte diferite în aceeași masă și se reunesc pe un rând al portativului. La extremitatea opusă a tijei, un alt rând traversează golul până la o bifurcație. Ramura terminală a bifurcației furnizează cerneala capului. Ordinea contactelor restrânge propunerile. Refuzăm concurența pentru aceeași tijă, masă sau muchie de cap. Un scris deformat poate schimba această ordine și poate pierde propunerea. Circuitul singur nu demonstrează identitatea simbolului. Capul, tija și steagul rămân ipoteze reversibile, cu alternativa fără steag, umplerea și durata deschise.

Pe W-37 referința confirmă tripletele cap–tijă–steag 170–196–202 și 176–186–199. Măștile acoperă 43/44 eșantioane de cap, 82/82 de tijă și 53/54 de steag. Verificarea include 20 de întreruperi, proprietari concurenți, inversarea traseelor, 15 transpuneri și restaurarea exactă. Raport în `data/int-results/flag-shaft-circuit.json`.

| V1 | detached-ledger | flag-shaft-circuit | False înainte → după |
| --- | ---: | ---: | ---: |
| Capete principale | 2324 | 2334 | 286 → 282 |
| Tije acoperite | 2214 | 2218 | 261 → 259 |
| Grinzi | 616 | 618 | 27 → 27 |
| Bare | 270 | 278 | 5 → 5 |
| Steaguri | 92 | 96 | 107 → 107 |
| Relații cap–tijă | 2301 | 2311 | 1 → 1 |
| Relații tijă–grindă | 1625 | 1633 | 16 → 16 |

Din 471 de grupuri cu grinzi, 323 sunt complete structural, față de 316 inițial. Din 214 proiectate ritmic, 181 sunt verificate și 33 rămân neverificate. Auditul înregistrează 488 de evenimente și zero valori greșite. Ultimele două etape cu steaguri păstrează rezultatul ritmic identic pe fiecare pagină.

### Fragmente de grindă cu suport comun

Rulare cu `sh integral/beam-union.sh` după `flag-shaft-circuit`. Evaluatorul proiectează toate fragmentele cu aceeași linie pe aceleași eșantioane. Astfel poate raporta toate relațiile cerute chiar dacă grupul este rupt în două sau conține copii ale unei incidențe. Dintre cele 148 de componente incomplete, 26 aveau deja toate simbolurile și relațiile cerute.

În stratul relațiilor, identificatorul comun al liniei deschide verificarea. Cerem un singur martor comun la capetele libere, contact cu fiecare tijă și conexitate prin muchiile liniei sau prin porturile unei mase verificate în raster. Un drum care ocolește prin alte regiuni ale paginii nu ajunge. Comprimăm reprezentarea într-o ipoteză comună și păstrăm fragmentele, proprietarul și legăturile anterioare în semnal. Deformarea, rotirea și schimbarea grosimii nu schimbă criteriul de incidență. Segmentarea inițială poate rata contacte, iar cerneala comună nu demonstrează singură câte grinzi muzicale există. Semnalul de ambiguitate blochează proiecția ritmică în ambele cazuri.

Pe W-27 două perechi de tije sunt legate prin aceeași trăsătură. Grupul de patru corespunde grinzii 325. Două numărători greșite devin ambigue cu valoarea corectă între opțiuni. Pe W-40 trei înregistrări ale aceleiași linii au aceleași două tije și aceeași masă. Pentru grinda 242 dispar patru incidențe duplicate. Numărul relațiilor distincte recuperate rămâne 1633/1902.

Pe 15 pagini trecem de la 323 la 325/471 grupuri complete structural. Dintre cele 214 proiectate rămân 181 verificate, 33 neverificate, 488 evenimente și zero valori greșite în audit. Testele acoperă 20 de întreruperi, concurență, contacte lipsă, legături duplicate, inversare, 15 transpuneri și restaurare exactă. Raport în `data/int-results/beam-union.json`.

Diagnosticul separat `data/int-results/surplus-beam-union.json` descrie cele 24 de grupuri rămase cu acoperire integrală și structură divergentă. În 12 există tije în afara componentei de referință, în 11 numărul declarat lipsește sau diferă de numărul legăturilor, în opt o singură înregistrare se proiectează pe mai multe grinzi și în două apare o grindă fără corespondent în componentă. Categoriile se suprapun. Cinci grupuri prezintă doar dezacordul de număr în acest diagnostic. O asociere în afara referinței cere verificare în cerneală înainte de orice modificare.

### Contacte terminale comune și număr de incidențe

Rulare cu `sh integral/beam-endpoints.sh` după `beam-union`. Dintre cele cinci grupuri cu dezacord izolat de număr, trei au un singur drum de grindă cu cerneală proprie între nodurile terminale ale tuturor tijelor. Pe fiecare tijă verificăm drumul unic dinspre cap până la primul contact. Nodul trebuie să coincidă cu extremitatea liberă deja înregistrată. Egalitatea identifică același nod în reprezentarea curentă și nu impune o lungime sau un unghi. Un traseu confirmat între tije, luat singur, ar accepta și grupuri cu alte grinzi lipsă unde tija continuă dincolo de contact.

Stratul relațiilor consemnează numărul legăturilor grafului curent numai dacă această citire exista deja între opțiuni. Păstrăm întreaga mulțime a numărătorilor și înregistrările anterioare. Solverul găsește o singură configurație cu grup conex pentru fiecare dintre cele trei segmentări. O grindă neextrasă ar putea modifica soluția. Durata rămâne deschisă.

Pe W-01 componenta grinzii 307 și pe W-46 componentele 528 și 533 devin complete structural. Pe toate cele 15 pagini trecem la 328/471, cu 143 incomplete, dintre care 21 au toate localizările și legăturile cerute. Rezultatele evaluatorului de localizări și asocieri sunt identice pagină cu pagină. Auditul domeniilor condiționale trece de la 19 la 22 grupuri și de la 28 la 34 evenimente cu număr unanim. Aceste șase evenimente nu sunt adăugate la proiecția ritmică. Rămân 181 grupuri verificate, 33 proiectate fără verificare, 488 evenimente și zero valori greșite în audit.

Pe W-05 grinda comună are un traseu discontinu în graful extras, iar pe W-33 persistă un cap detașat și două lecturi de contact. Aceste cazuri rămân deschise. Verificarea include 14 întreruperi, mutarea a șase contacte, legături duplicate, revendicări concurente, inversare, 15 transpuneri, restaurare exactă și comparația solverului cu enumerarea exhaustivă. Raport în `data/int-results/beam-endpoints.json`.

### Două grinzi cu un singur contact întrerupt

Rulare cu `sh integral/beam-open-cell.sh` după `beam-endpoints`. Verificăm împreună o grindă scurtă între două tije și o grindă comună care continuă la alte tije ale grupului. Prima cere drum unic cu cerneală proprie între cele două contacte. De la acestea urmărim ambele tije până la extremități. Una atinge traseul comun, cealaltă se termină liber. De la vârful liber al grinzii comune, primul contact este cel al celeilalte tije, apoi urmează toate tijele rămase. Cerem un singur interval de hârtie între extremitățile separate și păstrăm întreruperea. Contactul prin gol rămâne ipotetic. O altă segmentare poate modifica numărul de grinzi.

Pe W-05, muchia 1577 reunește porțiuni ale traseului comun pe un rând al portativului. Între nodurile 1304 și 1301 există într-adevăr hârtie. Măștile acoperă 161/170 eșantioane ale grinzii 456 și 48/51 ale grinzii 696. Pe toate cele 15 pagini, o numărătoare greșită devine ambiguă cu valoarea corectă între opțiuni. Localizările și legăturile recuperate rămân identice. Avem 329/471 grupuri complete structural și 142 incomplete. Cele 181 grupuri verificate ritmic, 33 proiectate fără verificare, 488 evenimente și zero valori greșite din audit se păstrează. Verificarea include 21 de întreruperi, patru contacte, umplerea artificială a golului în copia de test, atribuiri concurente, inversare, 15 transpuneri și restaurare exactă. Raport în `data/int-results/beam-open-cell.json`.

### Când suprapunerea nu decide incidența

Auditul separat `beam-overlap-audit.js` intersectează măștile tijelor și grinzilor cu cerneala originală și confruntă fiecare pereche cu relațiile prin capetele de note. Verifică și egalitatea mulțimii perechilor atribuite cu rezultatul auditului de conectivitate. Pe V1, 1479 perechi cu pixeli comuni sunt legate în referință. Alte 20 de perechi de pe nouă pagini au pixeli comuni fără această legătură. În șase dintre ele există o altă grindă atribuită notei.

Pe W-33, tija 536 și grinda 533 au zece pixeli comuni în măști, dintre care două eșantioane pe muchia 2228. Capul 540 trimite numai la grinda 532. Conectivitatea singură nu justifică alegerea între cele două citiri și nici declararea unei erori a referinței. Cazul rămâne deschis. Raport în `data/int-results/beam-overlap-beam-open-cell.json`.

### Calcul comun al grinzilor și punctelor de prelungire

Rulare cu `sh integral/joint-rhythm.sh` după `beam-open-cell`. Din 329 de grupuri complete structural, 148 nu au proiecție ritmică verificată. În 68 dintre acestea apar numai blocaje de grindă sau de număr. Noul calcul din stratul matematic păstrează împreună numerele de grinzi ale tuturor tijelor dintr-o componentă conexă. Pentru fiecare configurație compară valorile exacte cu puncte de prelungire, în fracții de pătrime. O durată totală dată independent poate elimina variante. Pe V1 nu furnizăm o durată țintă.

Condițiile includ proprietarii capetelor și legăturile complete ale fiecărei grinzi selectate, capete pline, o singură voce, lipsa diviziunilor excepționale și inventarul complet al punctelor candidate. Rezultatele păstrează motivele blocajului, posibilitatea unor puncte nevăzute și a altei segmentări, cu `duration: null`. Testele compară 300 de sisteme cu enumerarea tuturor submulțimilor de grinzi și a combinațiilor de puncte, inclusiv durate totale imposibile, permutări și reutilizarea cernelii. Recensământul strict anterior rămâne identic octet cu octet.

Calculul suplimentar analizează 110 grupuri blocate, inclusiv cele cu contacte detașate. Dintre ele, 19 sunt incomplete structural și unul conține capete mici pe W-48. Din cele 90 rămase, 86 admit configurația ritmică a întregului grup din referința brută. Acestea conțin 272 de evenimente, dintre care 212 au o singură opțiune condițională. În 54 de grupuri acoperite, fiecare eveniment are o singură opțiune. Selecția celor 86 este făcută de audit. Acest rezultat nu se adună la cele 181 grupuri verificate în proiecția strictă.

Patru grupuri exclud lectura brută. Pe W-38 apar două perechi de adnotări de punct cu aceeași mască, poziție și proprietar, 400/498 și 401/500. Pe W-43, capetele 189 și 190 împart o tijă, dar au numere diferite de grinzi în adnotări. Modelul unei durate comune pentru întregul acord nu acoperă această configurație. Auditul păstrează rezultatul brut și separat compară numărul de măști distincte. Raport în `data/int-results/joint-audit-beam-open-cell.json`.

### Punct candidat într-o ramură a portativului

Rulare cu `sh integral/row-sprout.sh` după `beam-open-cell`. O trăsătură cu proprietar unic ajunge de la masa capului la o bifurcație. Același rând continuă dincolo de bifurcație, iar o trăsătură liberă se termină acolo într-o ramură fără alt proprietar. Verificăm ordinea contactelor, continuitatea rândului și suportul masei, fără îndepărtarea portativului. O terminație accidentală ar putea avea aceeași topologie. Ambele lecturi rămân deschise.

Pe toate cele 15 pagini apare o singură propunere, pe W-38 la capul 174. Cele patru eșantioane ale ramurii 3594 apar în ambele măști identice 401 și 500. Evaluatorul de puncte bazat pe mase rămâne identic. Auditul separat al măștilor distincte trece de la 87 la 88 grupuri acoperite din cele 90 eligibile. Scorul brut rămâne 86. Se schimbă numai acoperirea grupului cu tijele 182 și 187 în diagnosticul cu măști distincte. Pe W-38 punctul 760 de la capul 761 se află în masa comună cu capul și rămâne nedetectat.

Verificări cu trei întreruperi, retragerea rândului, revendicări concurente, inversare, 15 transpuneri, restaurare exactă și recapitularea structurală și ritmică pe toate paginile. Rapoarte în `data/int-results/row-sprout.json` și `data/int-results/joint-audit-row-sprout.json`.

### Punct de prelungire în masa capului

Rulare cu `sh integral/row-lobe.sh` după `row-sprout`. În stratul relațiilor, centrul capului trebuie să aparțină măștii masei. Egalitatea exactă a două centroide eșua la rotunjire. Masa trebuie să aibă două contacte cu același rând și o ramură de tijă cu proprietar unic. Dincolo de ieșirea rândului căutăm un lob terminal legat printr-o singură șa. Se păstrează portativul. Nu comparăm razele lobilor.

În prima încercare, hârtia dintre lob și rând permitea și două capete obișnuite pe W-01 și W-45. Acum explorăm secțiunile conturului în reperul portativului. Cerem două componente cu proiecții separate, una peste cap și una peste lob, cu hârtie între ele în raster. O prelungire a scrisului poate produce același contur. Un punct lipit poate să nu producă separarea. Ambele lecturi rămân deschise, iar absența candidatului nu demonstrează absența punctului.

Pe V1 apare o singură propunere. Pe W-38 centrul lobului este în masca punctului 760 atașat capului 761. Această verificare localizează centrul, fără a revendica o segmentare pixel cu pixel. Evaluatorul de mase rămâne identic, iar verificarea separată păstrează legătura cu proprietarul. Testele acoperă patru întreruperi, umplerea golurilor din contur și de lângă rând, eliminarea șeii, atribuiri concurente, inversare, 15 transpuneri și restaurare exactă.

În calculul condițional creștem de la 86 la 87/90 grupuri eligibile cu referința brută și de la 88 la 89/90 dacă numărăm separat doar măștile distincte. Grupul nou adaugă două evenimente la cele acoperite, în total 274. Verificăm că opțiunile fără punct rămân disponibile. Nicio durată nouă nu devine certă. Rămân 329/471 grupuri complete structural, 181 verificate ritmic strict, 488 evenimente și zero valori greșite în auditul strict. Rapoarte în `data/int-results/row-lobe.json` și `data/int-results/joint-audit-row-lobe.json`.

### Acorduri cu legături divergente în referință

Auditul `node integral/chord-reference-audit.js` compară adnotările capetelor de pe aceeași tijă, independent de predicții. Din 199 de tije comune, 76 au măcar un cap cu grindă. Numărul grinzilor diferă între capete la trei tije, 339 pe W-38, 184 pe W-40 și 566 pe W-43. Numărul punctelor este constant în fiecare acord. Trei alte tije comune au un cap asociat mai multor tije. Aceste observații nu justifică modificarea adnotărilor. Pentru tija 566, modelul unei singure valori pe tijă nu poate satisface simultan cele două numărători. Raport în `data/int-results/chord-reference-v1.json`.

### Grindă comună cu un contact printr-o masă de cerneală

Rulare cu `sh integral/beam-mass-span.sh` după `row-lobe`. O pereche de tije are deja un drum de grindă cu suport propriu. Verificăm un al doilea traseu liber cu două contacte directe la capetele tijelor și un al treilea prin porturile aceleiași mase. A treia tijă a grupului trebuie să fie izolată înaintea etapei și să ocupe un capăt al grupului. Urmărim legăturile dintre niveluri și respingem interpretările concurente care folosesc aceeași masă sau tijă. Ordinea contactelor și incidența sunt independente de grosimea și înclinarea scrisului. Un port comun poate ascunde un capăt de grindă. Interpretările rămân ipotetice, fără durată afirmată.

Pe W-04 recuperăm grinda 269 și trei legături. Masca include 117/123 eșantioane. Pe W-01 recuperăm grinda 277 și trei legături, cu 94/94 eșantioane. Primul audit complet a respins componenta de pe W-01 din cauza unei legături preexistente între grinda 278 și tija 155. Cerneala grinzilor intră în aceeași masă la această tijă. Păstrăm lectura principală și evaluăm separat alternativa în care grinda scurtă se termină fără a se lega de a doua tijă. Numai alternativa reproduce legăturile și admite valorile ritmice din referință. Omiterea întregii grinzi scurte ar altera și cealaltă tijă.

Pe V1 trecem de la 618 la 620/703 grinzi cu 27 false și de la 1633 la 1639/1902 incidențe cu 16 greșite și 77 neverificabile. Două numărători greșite devin ambigue cu valoarea corectă între opțiuni. Numai W-04 ridică bilanțul principal la 330/471 grupuri complete structural. Din 214 grupuri proiectate, 181 sunt verificate ritmic, cu 488 evenimente și zero valori greșite în audit. Calculul suplimentar acoperă 88/91 grupuri eligibile după adnotările brute, față de 87/90. W-01 rămâne separat.

Testele includ 25 de întreruperi, eliminarea portului comun, mutarea contactelor, revendicări concurente, inversare, 15 transpuneri, restaurare exactă și enumerarea independentă a variantelor de grinzi. Rapoarte în `data/int-results/beam-mass-span.json`, `data/int-results/joint-audit-beam-mass-span.json` și `data/int-results/contact-readings-beam-mass-span.json`.

### Contact interior cu tijă prelungită și două trasee printr-o masă

Rulare cu `sh integral/beam-through-tip.sh` după `beam-mass-span`. Pornim de la tije consecutive pentru care numărul propus de grinzi depășește cu una numărul de legături. Diferența deschide căutarea. Pentru a adăuga o ipoteză, cerem un drum de cerneală verificat în imagine între extremități, cu contactele în ordinea capetelor. O tijă interioară poate trece de joncțiune dacă extremitatea și drumul sunt unite printr-o muchie terminală a acelei tije. Lungimea prelungirii nu intervine în decizie.

Pe W-07 două trasee fără muchii comune pleacă din aceeași joncțiune și intră în porturi diferite ale aceleiași mase. Segmentul anterior fără traseu propriu este înlocuit, cu păstrarea înregistrării inițiale. Grinda 423 are 50/51 eșantioane în mască și grinda nou localizată 422 are 60/66. Pe W-47 contactul interior permite localizarea grinzii 388 cu 101/109 eșantioane. În prima variantă lipseau două legături cu grinda 389. Traseul ei era grupat cu grinda 387. Acesta închide un circuit separat prin joncțiunea interioară și tija vecină. După separare are 71/71 eșantioane în mască. Păstrăm interpretarea anterioară și nu atribuim o durată certă.

Pe 15 pagini trecem de la 620 la 622/703 grinzi localizate și de la 1639 la 1646/1902 incidențe confirmate. Rămân 27 de grinzi false, 16 incidențe greșite și 77 neverificabile. Două numărători greșite includ acum valoarea corectă între opțiuni. Ambele componente trec verificarea structurală completă, pentru un total de 332/471. Proiecția strictă rămâne la 181 de grupuri verificate, 33 neverificate, 488 evenimente și zero valori greșite în audit. Verificarea include 17 întreruperi, mutarea contactelor, revendicări concurente, inversare, 15 transpuneri și restaurare exactă. Raport în `data/int-results/beam-through-tip.json`.

În calculul condițional separat, 90/93 grupuri eligibile admit lectura brută, față de 88/91. Sunt 283 de evenimente în grupurile acoperite, dintre care 217 au o singură opțiune sub ipotezele solverului. Raport în `data/int-results/joint-audit-beam-through-tip.json`.

### Grindă între două acorduri cu tije întrerupte în graf

Rulare cu `sh integral/beam-chord-ports.sh` după `beam-through-tip`. Pentru două tije cu mai multe capete cerem un traseu liber și o singură asociere între capetele traseului și acorduri. Pe W-38 verificăm intrarea și ieșirea fiecărei tije din masa unui cap. Pentru masa 136, portul 1735 nu are suport complet. Nu îl folosim în dovadă. Verificarea locală cere conectivitatea întregului nucleu și a celor două porturi folosite, fără a traversa alte trăsături. Pe W-46 rândul comun și ramurile ambelor tije închid circuitul cu grinda, printr-o masă terminală. Aceste relații de incidență nu cer un unghi sau o grosime anume.

Toate cele 87 de eșantioane ale grinzii 369 și cele 61 ale grinzii 512 sunt în măștile corespunzătoare. Pe V1 trecem la 624/703 grinzi cu 27 false, 1650/1902 incidențe cu 16 greșite și 77 neverificabile și 334/471 grupuri complete structural. Patru numărători greșite devin ambigue cu valoarea corectă între opțiuni. Calculul condițional acoperă 91/94 grupuri eligibile. Ambiguitatea cap sau acord rămâne pe W-46. Verificarea strictă rămâne la 181 grupuri verificate, 488 evenimente și zero valori greșite în audit. Testele includ 13 întreruperi, eliminarea porturilor, revendicări concurente, inversare, 15 transpuneri și restaurare exactă. Raport în `data/int-results/beam-chord-ports.json`.

### Contur închis prin portativ și două tije

Se rulează `sh integral/beam-face-owner.sh` după `beam-chord-ports`. Un contur comun poate sugera un cap în plus. În stratul relațiilor căutăm un circuit închis prin două tije, o muchie a portativului, un traseu liber și o masă comună fără gol. Cerem un drum unic de la portativ la un cap plin independent pe aceeași tijă. Ordinea contactelor și incidențele rezistă la deformare. Lipsa unui martor sau o revendicare concurentă blochează propunerea. Arhivăm interpretarea anterioară cu legăturile și avertismentul ei. Păstrăm cerneala și portativul. Circuitul admite o ipoteză de grindă, fără să demonstreze durata.

Pe W-38 grinda 380 unește tijele 235 și 236, cu 79/80 eșantioane în mască. Centrul capului retras era în cerneala tijei 236. Pe cele 15 pagini V1 rămân 2334/2542 capete corecte, iar localizările false scad de la 282 la 281. Dispare o legătură cap–tijă neverificabilă. Grinzile cresc de la 624 la 625/703, cu 27 false. Incidențele tijă–grindă cresc de la 1650 la 1652/1902, cu 16 greșite și 77 neverificabile. Grupurile complete structural cresc de la 334 la 335/471. Din 214 grupuri cu proiecție ritmică, 181 sunt verificate și 33 rămân neverificabile. Auditul raportează 488 de evenimente și zero valori greșite pe partea verificată.

Testele includ opt întreruperi ale circuitului, 15 transpuneri și restaurarea exactă. Auditul identifică propunerile după sursă deoarece înlocuirea unui avertisment păstrează numărul total de semnale. Raport în `data/int-results/beam-face-owner.json`.

### Tijă segmentată de capetele unui acord

Se rulează `sh integral/beam-chord-axis.sh` după `beam-face-owner`. Căutăm punți deschise în care un cap apare în două segmente ale aceleiași primitive. În graful relațiilor contractăm temporar masele capetelor, după verificarea conexiunilor în imagine. Cerem un drum unic prin toate masele până la extremitatea liberă, apoi un traseu de cerneală univoc până la tija vecină. Incidențele, ordinea și unicitatea drumului nu depind de forma sau grosimea trăsăturii. Un cap comun poate aparține și unor voci distincte. Arhivăm ambele segmente, avertismentul și relațiile originale, iar durata rămâne neafirmată.

Pe cele 15 pagini, trei perechi împart o primitivă și un cap. Numai una satisface condițiile. Pe W-38 ambele segmente corespund tijei 322. Grinda 390 unește tijele 322 și 323 la patru capete. Din 97 de eșantioane ale traseului, 70 sunt în masca grinzii. Localizarea este confirmată, delimitarea exactă a cernelii rămâne deschisă.

Grinzile trec de la 625 la 626/703, cu 27 false. Incidențele tijă–grindă cresc de la 1652 la 1654/1902, cu 16 greșite și 77 neverificabile. Se elimină o tijă duplicată și o legătură duplicată cap–tijă fără pierdere de acoperire. Grupurile complete structural cresc de la 335 la 336/471. Calculul condițional acoperă 93/96 grupuri eligibile. Verificarea strictă rămâne la 181 grupuri, 488 evenimente și zero valori greșite în partea verificată.

Testele includ zece întreruperi ale cernelii, port schimbat, revendicări concurente, inversarea muchiilor, 15 transpuneri și restaurarea exactă. Auditul compară și toate identificările și legăturile recuperate înainte și după unire. Rapoarte în `data/int-results/beam-chord-axis.json` și `data/int-results/joint-audit-beam-chord-axis.json`.

### Contradicții între capete goale și grinzi ritmice

Rulare cu `sh integral/beam-fill.sh` după `beam-chord-axis`. Pentru o voce obișnuită și legături cap–tijă fixe, un cap gol și o grindă ritmică incidentă aceleiași tije sunt incompatibile. Construim un graf bipartit cap–grindă cu tija ca martor al fiecărei muchii. Enumerăm toate acoperirile minimale prin incluziune. Fiecare soluție indică separat ce observații de umplere ar trebui reinterpretate și ce grinzi și legături s-ar pierde. O explicație cu mai puține modificări nu primește prioritate. Lecturile cu mai multe voci, altă segmentare sau contacte parțiale rămân deschise.

Numai varianta care păstrează grinzile permite calculul pe componenta întreagă. Cerem toate capetele contradictorii ca ipoteze explicite, păstrăm semnalele inițiale și lăsăm durata nulă. Nu modificăm proiecția strictă. Testarea exhaustivă compară 511 grafuri bipartite nevide cu câte trei vârfuri pe parte, în ambele ordini, cu enumerarea submulțimilor. Verificăm și duratele țintă incompatibile, legăturile absente și blocarea la o punte deschisă.

Pe V1 sunt 33 de componente detectate cu această contradicție. Pentru 23 se pot calcula lecturi condiționate. Șapte au structură incompletă în referință. Celelalte 16 acoperă 43 de evenimente, dintre care două cu punct. În toate cele 16, aceeași variantă de grup reproduce contactele exacte ale grinzilor și admite simultan valorile ritmice adnotate. Sub ipotezele declarate, 38 de evenimente și 13 grupuri întregi au o singură valoare sau un singur vector de valori. Două grupuri complete cu contradicție rămân blocate de punți deschise.

Aceste 16 grupuri sunt disjuncte de cele 93 acoperite de calculul condiționat anterior. Auditul strict rămâne la 181 de grupuri cu 488 de evenimente, 22 ambigue, patru cu simboluri nestandard și zero valori de referință excluse. Acoperirea opțiunilor nu dovedește o reconstrucție unică. Rapoarte în `data/int-results/beam-fill-beam-chord-axis/` și `data/int-results/beam-fill-audit-beam-chord-axis.json`.

### Punte deschisă cu traseu exclusiv între extremități

Rulare cu `sh integral/bridge-path.sh` după `sh integral/beam-fill.sh`. Etapa folosește graful vizual `beam-chord-axis` fără a-l modifica. În stratul relațiilor căutăm un drum unic prin vârfurile tijelor aceleiași grinzi. Muchiile paralele între aceleași noduri au aceeași ordine a contactelor și trebuie susținute toate de imagine. La fiecare vârf cerem o ramură de tijă distinctă de traseu. Fiecare muchie trebuie să conțină cerneală proprie în afara eșantioanelor portativului. Păstrăm portativul. Verificăm și contactele exterioare pe ramuri și pe întreaga primitivă reprezentată în dovadă. O tijă apropiată, fără contact, rămâne în lista `outside`. Dovada privește graful curent. O tijă încă nedetectată poate schimba concluzia.

Pe W-05 verificarea numai între vârfuri ar fi ignorat două contacte externe pe ramuri. Acea punte rămâne deschisă. Pe W-07 tija 74 nu atinge traseul sau ramurile tijelor 86 și 158. Grinda 393 are 82/82 eșantioane în mască pe traseul dintre vârfuri. Ambele evenimente au o singură valoare în proiecție, câte o optime fără punct. Durata finală rămâne nulă în lipsa interpretării complete a măsurii. Exportul include dovada chiar dacă primitivele vizuale sunt identice cu cele inițiale.

Pe cele 15 pagini V1, grupurile verificate în auditul strict trec de la 181 la 182, cu 490 de evenimente în loc de 488. Rămân 22 de evenimente ambigue, patru nestandard și zero valori de referință excluse. Structura rămâne la 336/471. Auditul compară integral celelalte grupuri și rapoartele condiționate. Testele acoperă trei întreruperi ale cernelii, contacte concurente, ramură atribuită portativului, inversare, transpunere pe toate paginile, circuite și ramificații. Raport în `data/int-results/bridge-path-audit.json`.

### Contacte între vârfurile tijelor și grinzi deja localizate

Rulare cu `sh integral/beam-tip-links.sh` după `sh integral/bridge-path.sh`. În grupurile cu numărători contradictorii căutăm un drum de cerneală între vârful unei tije și vârful unei tije care are deja contact cu grinda. Cerem o legătură comună anterioară și ramuri de tijă distincte de traseul nou. Dacă prima porțiune este comună, cerem și o numărătoare suplimentară din observațiile anterioare. Traseul trebuie să aibă cerneală proprie. La extremitatea opusă acceptăm o continuare a tijei dacă aceasta ajunge univoc în capătul grinzii și drumul dintre extremități trece prin toate celelalte contacte. Ipotezele păstrează traseele și porturile folosite. Nu atribuim durate.

În prima probă, recalcularea tuturor numărătorilor după adăugarea legăturilor a degradat o numărătoare exactă. Pe W-45, tija 207 atingea grinda 339 numai prin ultima muchie comună cu grinda 340. După separare, toate celelalte contacte ale grinzii 339 se păstrează, iar tija 207 rămâne conectată la 340. Arhivăm interpretarea inițială. Pe o tijă fără legătură nouă cerem o numărătoare alternativă deja înregistrată pentru a o schimba. Prezența unei grinzi fără traseu explicit împiedică recalcularea numărului pe tijele ei.

Pe 15 pagini trecem de la 1654 la 1660/1902 incidențe tijă–grindă, de la 16 la 15 greșite și rămân 77 neverificabile. Grupurile complete structural cresc de la 336 la 340/471. Numărătorile exacte rămân la 1709. Trei numărători greșite includ acum valoarea corectă între opțiuni. Auditul strict rămâne la 182 grupuri, 490 evenimente și zero valori excluse. Calculul condiționat acoperă încă un grup, ajungând la 94 plus 16 grupuri distincte cu reinterpretarea umplerii. Pe W-45, legătura 266–360 este recuperată, dar grupul are în continuare o grindă fără traseu explicit.

Testele includ 51 de întreruperi, eliminarea capătului liber, legături contradictorii, inversare, 15 transpuneri și restaurarea exactă. Auditul verifică individual legăturile noi și eliminate, numărătorile și păstrarea grupurilor complete anterioare. Raport în `data/int-results/beam-tip-links.json`.

### Punți fără traseu propriu care coincid cu portativul

Rulare cu `sh integral/beam-row-trace.sh` după `sh integral/beam-tip-links.sh`. Verificăm punțile fără primitivă de grindă pentru care există deja o lectură concurentă fără grindă. Cerem un drum unic între ambele capete pe o singură linie de portativ. Fiecare tijă trebuie să aibă propriul contact distinct cu acel drum și o continuare verificată în imagine până la vârful ei liber din afara drumului. Citirea care atribuie o grindă portativului se păstrează în arhivă. O grindă suprapusă perfect rămâne posibilă. Nu ștergem cerneală, iar duratele finale rămân nule.

Pe W-37 această separare lasă două tije fără grindă. Una corespunde în adnotare unei bare de măsură, iar capul asociat ei este real, cu o altă tijă încă nedetectată. Pe W-45 apar două grupuri separate. O buclă terminală prinsă în interiorul uneia dintre grinzi avea un cap gol contradictoriu și toate muchiile presupusei tije revendicate și de portativ. Pentru a o arhiva cerem un contur închis fără altă ramificație la cap, calea prin joncțiune între alte două tije și absența altor revendicări de simbol. În audit, capul și tija retrase aparțin aceleiași litere. Semnul rămâne neclasificat. Nicio literă nu este dedusă din această regulă.

Pe V1 localizările false scad de la 281 la 280 de capete, de la 259 la 258 de tije și de la 27 la 25 de grinzi. Legăturile neverificabile scad de la 317 la 316 cap–tijă și de la 77 la 68 tijă–grindă. Acoperirea simbolurilor și a legăturilor corecte rămâne identică. Grupurile complete structural cresc de la 340 la 342/471. Auditul strict rămâne la 182 grupuri, 490 de evenimente și zero valori excluse. Calculul condiționat acoperă 96 de grupuri plus 16 grupuri distincte sub ipoteza reinterpretării umplerii.

Testele includ 26 de întreruperi, mutarea vârfurilor, eliminarea atribuirii la portativ, revendicări concurente, inversare, transpunere pe toate paginile și restaurare exactă inclusiv a referințelor din lista de contradicții. Raport în `data/int-results/beam-row-trace.json`.

### Bară confundată cu tija unui cap separat și steag între două rânduri

Se rulează `sh integral/ledger-flag-boundary.sh` după `sh integral/beam-row-trace.sh`. Verificăm împreună două ipoteze din stratul relațiilor. Traseul atribuit inițial tijei are ramuri de portativ distincte pe toate rândurile interioare și pe cel puțin un rând exterior, în ordinea lor. Capul separat are propria linie suplimentară. În ordinea de pe portativ această linie cuprinde capul și ramura unei alte tije, iar între ele rămâne un gol. Două trasee nerevendicate formează un circuit prin rânduri consecutive și au capete libere pe continuarea tijei. Cerem un singur ansamblu compatibil, fără revendicări concurente. Nu folosim un prag pentru întinderea golului sau grosimea traseelor.

Pe W-37 capul 286 recuperează tija 258 și steagul 75, iar traseul vechi corespunde barei 84. În măștile de referință se găsesc 43/43 eșantioane ale ramurii de tijă, 63/63 ale traseului steagului și 117/117 ale barei. Aceste fracții descriu eșantioanele din traseele verificate, nu acoperirea întregii măști. Golul rămâne explicit, steagul are și lectura absentă, iar durata rămâne nulă. Bara are contact exterior incomplet și nu este folosită pentru a impune măsura.

Pe 15 pagini V1 trecem de la 2218 la 2219/2337 tije și de la 258 la 257 localizări false. Barele cresc de la 278 la 279/309 cu cinci false, steagurile de la 96 la 97/262 cu 107 false, iar legăturile cap–tijă de la 2311 la 2312/2540. Rapoartele de ritm strict și condiționat ale grupurilor cu grinzi rămân identice. Testele includ 20 de întreruperi ale cernelii, ruperea circuitului, revendicări concurente, inversare, transpunere pe toate paginile și restaurare exactă. Raport în `data/int-results/ledger-flag-boundary.json`.

### Bare confundate cu tije la traversarea portativului

Se rulează `sh integral/row-crossing-bars.sh` după `sh integral/ledger-flag-boundary.sh`. În stratul relațiilor urmărim ordinea contactelor distincte cu rândurile interioare și continuitatea traseului prin joncțiunile exterioare. Păstrăm explicit lipsurile de contact la margini. Traversarea unui portativ într-un sistem multiplu poate aparține unei tije reale, cum se vede pe W-07. Traversarea mai multor portative nu stabilește singură apartenența la același sistem. Ipotezele retrase și legăturile lor se pot restaura exact. Nu impunem durate din aceste limite candidate.

Pe V1 recuperăm barele 582 și 590 pe W-05, 364 și 522 pe W-43 și 76 pe W-48. Acoperirea crește de la 279 la 284/309 cu aceleași cinci localizări false. Scad localizările false pentru capete de la 280 la 277, pentru tije de la 257 la 252 și pentru grinzi de la 25 la 24. Acoperirea rămâne 2334/2542 capete principale, 2219/2337 tije și 626/703 grinzi. Dintre cele 28 de capete mici sunt localizate 10.

Rămân 342/471 grupuri complete structural și 182 verificate ritmic strict, cu 490 de evenimente și zero valori greșite în comparația strictă. O proiecție neverificabilă dispare, rămân 32. Prima versiune a filtrului elimina și un punct fără tijă pe W-05. Filtrul corectat modifică doar semnalele care referă o tijă retrasă. Auditul compară toate punctele, grupurile complete, rapoartele condiționate și restaurarea obiectelor originale. Testele includ 89 de întreruperi și transpunerea celor 15 pagini. Raport în `data/int-results/row-crossing-bars.json`.

### Tije opuse cu o joncțiune comună între portative

Se rulează `sh integral/opposed-rows.sh` după `sh integral/row-crossing-bars.sh`. În stratul relațiilor căutăm o buclă la joncțiunea unui traseu cu rândul exterior al altui portativ. Un al doilea traseu liber traversează aceleași rânduri în ordine. Pe fiecare rând cerem o cale de cerneală între contactele corespondente, distinctă de traseele comparate. Ultimele două ramuri ajung în același spațiu. Aceste incidențe permit descompunerea în tije opuse, dar nu decid singure identitatea muzicală. Păstrăm lectura continuă, umplerea deschisă și duratele nule. Centrul fiecărui candidat este estimat din eșantioanele centrale ale ramurii.

Pe W-43, evaluatorul acoperea deja tijele 359 și 360 printr-un singur segment. Acum avem trasee separate, legătura 95–359 rămâne, iar 93–360 și 94–361 sunt confirmate. Centrele noi sunt în măștile de referință. Pe V1 trecem la 2336/2542 capete principale, 2220/2337 tije acoperite și 2314/2540 legături confirmate. Rămân 277 localizări false de capete, 252 de tije și dezacordul 308–176 de pe W-40. Rapoartele de ritm, inclusiv cele condiționate, sunt identice. O singură configurație îndeplinește condițiile pe cele 15 pagini. Generalizarea la alte exemple nu este demonstrată.

Testele acoperă 15 întreruperi, revendicări concurente, inversarea muchiilor, transpunerea celor 15 pagini, păstrarea asocierilor anterioare și restaurarea integrală. Raport în `data/int-results/opposed-rows.json`.

### Poziție exterioară fără linie suplimentară intermediară

Se rulează `sh integral/ledger-obligation.sh` după `sh integral/opposed-rows.sh`. Verificăm în stratul relațiilor poziția muzicală deja propusă pentru o pereche cap–tijă izolată. Primul spațiu exterior nu cere o linie suplimentară, iar pe prima linie cerneala poate fi comună cu capul. Dincolo de ea există cel puțin o poziție de linie intermediară. Căutăm legăturile cu liniile suplimentare și muchiile exterioare componentei care trec prin dreptul capului între el și portativ. Un suport posibil, o atribuire concurentă la portativ, o grindă sau un punct păstrează perechea activă.

Absența unei asemenea muchii nu dovedește că simbolul este text sau pauză. O linie poate fi omisă de autor, lipită de componentă ori fragmentată. Păstrăm nota ca alternativă în `staffSignals`, împreună cu poziția, obligația de sprijin și graful anterior. Muchiile și masele eliberate reapar în inventarul de cerneală neexplicată. Verificarea restaurează exact structura inițială.

Pe V1 se retrag cinci perechi false. Adnotările sunt literele 463 și 466 pe W-01, pauza de optime 446 pe W-40, litera 301 pe W-43 și litera 619 pe W-46. Trei rămân complet neexplicate și două parțial neexplicate. Motorul nu le atribuie aceste clase. Localizările false scad de la 277 la 272 pentru capete și de la 252 la 247 pentru tije. Rămân 2336/2542 capete principale, 2220/2337 tije și 2314/2540 legături confirmate. Auditul compară potrivirile individuale, punctele, grinzile, barele și rapoartele ritmice. Testele includ 27 de întreruperi, sprijin introdus în graf, punct concurent, schimbare de treaptă și transpunerea celor 15 pagini. Raport în `data/int-results/ledger-obligation.json`.

### Fragmente de linii suplimentare și capete retrase

Se rulează `sh integral/ledger-fragments.sh` după `sh integral/ledger-obligation.sh`. Verificăm exclusiv atribuiri la o singură pereche izolată, dincolo de prima linie suplimentară. Reunim fragmentele prin vârfuri comune și verificăm continuitatea fiecărei componente în imagine. Dacă o componentă traversează poziția capului între el și rândul exterior, păstrăm lectura. Două componente separate aflate de o parte și de alta nu dovedesc singure continuitatea unei linii. Golurile sau o linie parțial ascunsă de altă trăsătură pot lăsa nota nedecisă. Arhivăm citirea completă și păstrăm muchiile ca cerneală neexplicată.

Pe W-33, W-37, W-45 și W-46 se retrag patru perechi și opt fragmente false asociate. Referința identifică litere, iar motorul nu le atribuie o clasă. Separat, 11 liste de proprietari conțineau câte un cap inexistent. Opt fragmente fără proprietar activ redevin neexplicate, iar trei păstrează proprietarul rămas. O linie fără listă explicită de proprietari nu este retrasă din acest motiv. Vechea atribuire este disponibilă în `previousLedger`.

Pe V1 localizările false scad de la 272 la 268 pentru capete, de la 247 la 243 pentru tije și de la 235 la 219 pentru fragmente de linii suplimentare. Acoperirea rămâne 2336/2542 capete principale, 2220/2337 tije și 347/717 linii suplimentare. Cele 2314 legături cap–tijă confirmate și rapoartele ritmice se păstrează. Testele acoperă 26 de întreruperi, proprietari concurenți, transpunere pe 15 pagini, restaurare exactă și idempotența reconcilierii. Raport în `data/int-results/ledger-fragments.json`.

### Sistem de ecuații pe pagina curentă

Rulare cu `sh integral/score-system.sh` după `sh integral/ledger-fragments.sh`. Rezultatele se află în `data/int-results/score-system/`. Calculul folosește doar graful vizual curent. Vechiul `brain` se citește exclusiv în audit. Pe V1, 261 de evenimente vechi cu tijă nu mai au aceeași pereche de identificator și listă ordonată de capete, iar 135 de tije curente nu au eveniment vechi cu acel identificator. Aceste diferențe de inventar nu sunt o numărătoare de note greșite.

Fiecare grindă are o singură variabilă de prezență comună tuturor contactelor ei. O alegere la o tijă conține numărul grinzilor, steagurile, umplerea și punctele. O incidență leagă numărul grinzilor de suma variabilelor comune. Duratele candidate se exprimă în unități întregi pe o scară binară comună paginii. Două portative legate de aceleași bare trebuie să acopere același timp între ele, inclusiv atunci când subdiviziunile interioare diferă. Nu se presupune o semnătură de măsură. Intervalele cu proprietari deschiși, evenimente pe limită sau laturi goale sunt raportate separat.

Solverul calculează sumele realizabile din ambele direcții pentru fiecare ecuație. După propagare, testează prin căutare exactă fiecare alegere încă fără martor. O alegere acceptată are o atribuire completă a componentei. Dacă nu există soluții, se raportează domeniile vide sau un subset incompatibil minimal prin incluziune. Auditul verifică toate atribuirile și solvabilitatea după retragerea pe rând a fiecărei ecuații din subset. Testele compară suportul cu enumerarea exhaustivă pe 1000 de sisteme mici, inclusiv un test separat pentru un ciclu impar unde propagarea locală nu este suficientă.

Două modele diagnostice se rulează separat. Modelul strict consideră lista contactelor completă. Varianta `.open.json` admite numărători deja propuse care depășesc numărul grinzilor reprezentate și marchează diferența în `unlinked`. Nicio grindă lipsă nu este creată. Rămân ipoteze despre inventarul simbolurilor, acorduri, completitudinea propunerilor de puncte și steaguri, lipsa tupleților, sincronizarea barelor și o singură voce pe portativ. Apartenența alternativă a cernelii și polifonia nu sunt încă rezolvate. Valorile sunt condiționale, `duration` rămâne nulă, iar `reconstructed` este fals.

Pe 15 pagini, 2479 de tije, 644 de grinzi și 30 de pauze candidate intră în sistem. Dintre 284 de intervale între perechi de portative, 169 au ecuații active. În izolare, cu incidențele conexe păstrate, 58 sunt compatibile în modelul strict și 67 în varianta deschisă. Împreună, niciuna dintre cele 18 componente sincronizate nu are o soluție completă. În varianta deschisă, dintre toate componentele, 40 au domenii vide și 14 au conflicte de ecuații fără domenii inițial vide.

Modelul strict este infirmat ca regulă de decizie. Din 166 de restrângeri de domeniu la tije, 129 aveau o lectură de referință comparabilă reprezentată inițial, iar 22 au eliminat-o. Varianta deschisă restrânge 28, păstrează lectura în toate cele 26 de cazuri comparabile cu lectura prezentă inițial, are o excludere anterioară verificării și un caz necomparabil. Comparația privește umplerea, grinzile și punctele pentru capete principale cu asociere cunoscută, fără steaguri. Aceste rezultate nu validează durate finale. Niciuna dintre variante nu scrie în partitură.

### Umplerea în acord și verificarea ipotezei de voce unică

Aceeași comandă `sh integral/score-system.sh` produce și modelul `.fill.json`. Pentru o tijă cu domeniu vid se verifică dacă toate capetele au aceeași atribuire exclusivă și același portativ cu tija. În acest caz se enumeră umplerile compatibile cu durata comună și numărătorile deja propuse. Fiecare ramură indică în `revise` observațiile care ar trebui revizuite. Graful sursă rămâne intact. Atribuirea greșită și segmentarea alternativă rămân posibile.

Pe V1, dintre cele 40 de domenii vide, două rămân blocate de atribuiri la portative diferite pe W-38 și W-40. Trei au alternative locale incompatibile cu restul componentei, cinci admit ambele umpleri, iar 30 au o singură umplere în soluțiile condiționate. Dintre acestea, 23 au potrivire verificabilă pentru toate capetele și legătura lor cu tija. Toate 23 corespund referinței pentru umplere, șapte rămân neverificabile. Nu rezultă automat durata sau apartenența la o voce.

Intervalele compatibile separat cresc de la 67 la 73 din 169. O singură componentă sincronizată din 18 are soluții, pe W-43 între barele 2 și 27. Testul comun al celor 19 citiri de referință arată că egalarea sumelor pe portative exclude patru citiri corecte, la tijele 91, 130, 159 și 160. Toate 19 pot coexista când eliminăm ipoteza egalității acestor sume. Cauza exactă poate implica polifonie, segmentare, atribuire sau inventar incomplet. Egalitatea timpului scurs nu implică egalitatea sumelor brute în prezența vocilor suprapuse.

În modelul de diagnostic, `components` păstrează rezultatul condiționat de voce unică. `independent` conține martorii fără această premisă, iar `retained` păstrează opțiunile susținute independent. `excludedOnlyBySynchrony` identifică opțiunile pierdute numai la sincronizare. Niciuna dintre cele patru citiri corecte nu mai este exclusă din `retained`. Duratele rămân nule. Verificarea separată se află în `data/int-results/score-system/fill-audit.json`.

### Partiții în voci și timp comun între bare

După `sh integral/score-system.sh`, se rulează `sh integral/score-voices.sh`. Rezultatele pe pagini și `voices-audit.json` sunt în `data/int-results/score-system/`. Modelele nu scriu evenimente în partitură.

Pentru fiecare interval activ se enumeră alegerile păstrate independent de vocea unică. Se reverifică ecuațiile de incidență în întreaga componentă a fiecărei tije. O grindă activă leagă evenimentele într-un bloc presupus a aparține aceleiași voci. Fiecare bloc intră o singură dată într-o partiție. Pentru fiecare număr posibil de voci complete, suma trebuie să fie divizibilă exact, iar blocurile trebuie să poată fi distribuite fără rest la timpul comun. Nu se introduc pauze. Căutarea elimină permutările vocilor cu aceeași încărcare și păstrează un martor per alegere și durată. Nu stabilește ordinea atacurilor, continuitatea vocilor între măsuri sau vocile incomplete.

Pentru aceleași bare, portativele trebuie să accepte un timp comun și alegeri compatibile pentru toate variabilele partajate. În etapa temporală, momentele barelor respectă ordinea strictă pe fiecare portativ și diferențele de timp ale intervalelor. Se verifică existența unei atribuiri comune pe lanțuri, numai pentru intervalele admise local. Nu se tratează soluțiile raportate ca enumerare a tuturor atribuirilor. Pe W-21, timpul de la bara 0 la bara 1 ar trebui să fie mai mare decât cel de la 2 la 1. Domeniile locale nu permit această ordine. Lanțul este incompatibil.

Pe cele 15 pagini V1, 135/169 perechi de portative permit timp comun, față de 73 în modelul cu o voce. La reunirea portativelor eligibile pe aceleași limite rezultă 16/30 intervale compatibile, față de 5. Cinci din șase lanțuri formate doar din cele 16 intervale au un martor temporal. Aceasta măsoară fezabilitatea condiționată. Testele acoperă 1092 de comparații cu enumerarea partițiilor, contacte comune, cicluri de timp, intervale incluse și alegeri incompatibile. Auditul reverifică cele 3565 de opțiuni locale și martorii de sincronizare.

În 78 de perechi toate evenimentele propuse sunt note cu legături verificabile. Valorile de referință pot coexista în 28 de perechi, față de 12 anterior. Auditul invers folosește corespondența univocă prin pluralitatea legăturilor de capete, centrul dreptunghiului adnotat și barele propuse. Doar opt perechi trec și inventarul invers pentru capete și pauze, șapte permit valorile de referință în ambele modele. Nu există încă un câștig demonstrat pe inventare complete.

Pe W-43 între barele 2 și 27 lipsesc capetele 44–46 și 53–57 și pauza de doime 333. Capul 96 este atribuit celuilalt portativ. Cele 19 citiri de referință pentru evenimentele prezente nu se sincronizează nici prin partiționare. Datele de referință se folosesc numai în audit.

### De la cerc și linie la două optimi și steag

Rulare cu `sh integral/pen-motifs.sh` după construirea `port/cpp17/build/idsr` și etapa `ledger-fragments`. Desenele de control intră ca imagini raster în extractorul C++17. Noul detector folosește exclusiv primitivele, portativele și imaginea intactă. Nu citește notele ori grinzile din soluția anterioară. Se poate inspecta fiecare desen cu și fără trasee în `data/int-results/pen-review.html`.

O masă de cerneală sau un circuit din jurul unei componente închise de hârtie poate ancora o tijă. Urmărim continuitatea traseului prin joncțiuni și păstrăm despărțirile concurente. O legătură între capetele libere a două tije cu mase distincte propune o grindă. Continuarea într-o ramură liberă propune un steag. Valoarea de bază pentru o singură grindă sau un steag este condiționată de capete pline și de segmentarea completă. Durata finală rămâne nulă. Propunerile care împart muchii sunt raportate împreună.

Trei grosimi de pix, patru rotații, șapte desene. Cele 84 de teste regăsesc propunerea așteptată, inclusiv grinda în ambele sensuri de înclinare și controlul fără grindă. În zece scene apar și candidați de tijă fără potrivire după criteriul testului. Acesta verifică poziția centrului în discul de control și cel puțin jumătate dintre eșantioanele fiecărui traseu în stratul desenat corespunzător. Nu certifică unicitatea segmentării.

Pe cele 15 pagini V1, auditul separat verifică centrul capului în mască și cel puțin jumătate din eșantioanele traseului în masca obiectului legat de acel cap. Dintre 6095 propuneri cap–tijă, 1389 se potrivesc, acoperind 1154 legături distincte. Din 43 de propuneri de grindă, 18 sunt confirmate, inclusiv 16 cu o singură grindă pe ambele note. Din 421 de propuneri de steag, opt se potrivesc cu șapte steaguri distincte de optime. Față de lista de acoperire anterioară apar 15 legături, o grindă și trei steaguri suplimentare. Nu sunt promovate în graful activ. Raport în `data/int-results/pen-motifs/audit.json`.

### Separarea contactelor terminale de traseele proprii

Rulare cu `sh integral/pen-ownership.sh`. În `data/int-results/pen-review.html` se pot compara ipotezele inițiale, selecția și cerneala originală. Ipotezele retrase rămân accesibile prin indicii din `alternate` în rezultatul brut al aceleiași pagini.

Când două segmentări leagă aceleași capete, un contact numai la extremitatea unei muchii nu dovedește continuarea tijei dacă o altă primitivă are traseu interior separat. Pentru o buclă cu mai multe tije candidate, o continuare pe un rând al portativului rămâne secundară dacă există o terminație independentă. Steagul și tija trebuie să aibă fiecare o muchie proprie. O buclă pe portativ care revendică doar o parte a steagului rămâne alternativă. Aceste reguli selectează ipoteze condiționale. Nu stabilesc durata finală.

Controlul strict verifică centrele și traseele pe straturile desenului, plus numărul exact de propuneri cap–tijă, grindă și steag. Pe cele 84 de scene inițiale se obțin 84/84. Testul separat de stres mută capetele pe rânduri sau între rânduri și înclină tijele în ambele sensuri. Din 168 de scene, 145 sunt exacte, șapte au și alte propuneri, iar 16 nu conțin configurația cerută. Pe un exemplu de cap plin pe rând cu tijă înclinată, după rotație, primitiva ajunge în masa capului, dar muchia grafului se oprește înaintea acesteia.

Pe cele 15 pagini V1, propunerile cap–tijă scad de la 6095 la 6027 și cele de steag de la 421 la 267. Se păstrează exact aceleași identități confirmate pe fiecare pagină, inclusiv 1154 legături cap–tijă, 18 grinzi și șapte steaguri distincte. Din 6027, doar 1378 de propuneri cap–tijă au potrivire unică în audit. Din 267, doar opt propuneri de steag au potrivire. Nu se modifică rezultatul muzical activ. Auditul verifică și inversarea sensului muchiilor și al primitivelor la selecția din aceleași propuneri brute.

### Continuitatea dintre cap, tijă și grindă

Rulare cu `sh integral/pen-continuity.sh` după `ledger-fragments`. Graful inițial și imaginea rămân intacte. La un capăt liber, urmăresc primitiva până la masa de cerneală. Verific ordinea contactelor, continuitatea pe raster și unicitatea masei. Când extremitatea doar atinge masa în vecinătatea de opt pixeli, cer un al doilea fragment al aceleiași primitive ancorat în masă și participarea la o pereche. Contactele indirecte izolate apar în `unresolved`. Fără ultima condiție, auditul V1 a găsit o propunere cap–tijă nouă neconfirmată.

O ramură de grindă poate continua până la a doua tijă pe o muchie atribuită portativului. La intersecție cer ca ambele ramuri rămase să aparțină aceleiași linii de portativ. Păstrez eticheta `sharedRow` pe propunerea condiționată. Incidența susține această lectură, dar nu stabilește singură durata.

Pe cele 15 pagini V1, auditul compară traseele fiecărei propuneri și identitățile acoperite pe pagină. O singură propunere cap–tijă fără potrivire unică dispare, de la 6027 la 6026. Nicio propunere nouă. Acoperirea detectorului experimental rămâne la 1154 legături cap–tijă, 18 grinzi și 7 steaguri distincte. Nicio modificare în reconstrucția muzicală activă.

Toate cele 84 de scene de bază trec exact. În stres, 156/168 sunt exacte față de 145/168 anterior. Alte nouă conțin configurația cerută împreună cu propuneri suplimentare. Trei o ratează, un cap gol cu tijă și două perechi cu grindă înclinată. Comparația verifică separat fiecare scenă pentru pierderea unei configurații sau a unei potriviri exacte.

### Transferul traseelor de pix în graful V1

Rulare cu `sh integral/pen-transfer.sh` după `ledger-fragments`. Etapa citește imaginea și grafurile, iar evaluatorul citește adnotările separat. Fișierele noi sunt în `data/int-results/integral-pen-transfer` și `data/int-results/integral-rhythm-pen-transfer`. Intrările anterioare rămân intacte.

La o punte deschisă cer două ancore pline deja legate de tije distincte, o primitivă comună pe traseul grinzii și incidență la capetele libere. Când un cap gol concurent se află în interiorul unui circuit format de grindă și portativ, arhivez interpretarea veche împreună cu legăturile ei. Contactul unei tije interioare cere un traseu continuu pe imagine. Absența unui asemenea martor lasă contactul deschis. În grupul modificat, tija 48 de pe pagina W-47 are o întrerupere vizibilă. Cele trei contacte susținute sunt confirmate în V1. Grupul nu produce evenimente ritmice.

Pentru steaguri cer acordul celor două grafuri asupra capului plin și capătului liber al tijei, o traversare a portativului, o ramură cu cerneală proprie și trăsături neexplicate compatibile. Pe W-21 și W-27 apar câte o ipoteză nouă cu tija și nivelul confirmate de adnotări. Lectura fără steag rămâne posibilă.

| Indicator V1 | ledger-fragments | pen-transfer |
|---|---:|---:|
| Capete principale găsite | 2336 | 2336 |
| Capete false | 268 | 267 |
| Tije găsite | 2220 | 2220 |
| Tije false | 243 | 243 |
| Grinzi găsite | 626 | 627 |
| Grinzi false | 24 | 24 |
| Legături tijă–grindă regăsite | 1660 | 1663 |
| Legături tijă–grindă greșite | 15 | 15 |
| Steaguri regăsite | 97 | 99 |
| Ipoteze false de steag | 107 | 107 |

Pe paginile schimbate, rezultatul muzical vechi este păstrat în `priorBrain`. Duratele afectate rămân nule. Etapa produce o proiecție ritmică separată, fără regenerarea întregii partituri sau modificarea executabilului C++. Auditul verifică păstrarea identităților găsite, rezultatele pe fiecare pagină, absența evenimentelor pentru grupul deschis și retragerea propunerilor dacă se întrerupe cerneala ori se dublează traseele concurente.

### Linii suplimentare confundate cu steaguri

Rulare cu `sh integral/pen-ledgers.sh` după `pen-transfer`. La o intersecție urmăresc două trasee independente. Primul leagă două capete libere. Pe al doilea, tija, o direcție ajunge la capul notei, iar cealaltă la marginea portativului. Ambele traversează joncțiunea și au suport continuu în imagine. Păstrez martorii în `ledgerCrossing`. O ramură separată la extremitatea liberă poate susține un steag dacă detectorul de trasee confirmă independent aceleași muchii.

Pe cele 15 pagini V1, acoperirea liniilor suplimentare crește de la 347 la 374 din 717. Cele 27 de trasee noi provin din W-01, W-05, W-33 și W-38. Rămân 219 propuneri false de linie suplimentară. Steagurile distincte cresc de la 99 la 100, cele false scad de la 107 la 99. Verificarea păstrează identitățile steagurilor găsite anterior și toate rezultatele de capete, tije, grinzi, legături și bare. Auditul inversează sensul primitivelor și al muchiilor. În două probe separate retrage cerneala și continuitatea la joncțiune. Ambele invalidează propunerile.

La șapte tije portativul întâlnit, cel al tijei și cel al capului nu coincid toate. Păstrez conflictul în semnal, fără să schimb înălțimea. La revizuirea unui steag sau când există conflict între portative, durata rămâne nulă și compilatorul exclude sincronizarea măsurilor afectate. Semnalul arhivează ipotezele și duratele anterioare. Proiecția ritmică are în continuare 61 de grupuri complete și zero erori în evenimentele evaluate. Acest control acoperă proiecția condiționată. Reconstrucția muzicală integrală rămâne deschisă.

### Fragmente incluse în capete

A doua parte a etapei `pen-ledgers` retrage ipoteza de linie suplimentară când un fragment izolat fără primitivă sursă are toate punctele axei în aceeași masă de cap plin, iar cele două extremități ating exclusiv acea masă. Ipoteza veche rămâne în `enclosedLedger`. Simpla includere în cap ar retrage și patru propuneri cu potrivire reală. Testul verifică separat că o referință la o primitivă împiedică retragerea.

Pe W-27, W-38, W-40, W-43 și W-48 au fost retrase în total 12 ipoteze false de linie suplimentară. Rămân 207. Pe W-43, la un cap ratat anterior, proporția pixelilor atribuiți liniilor suplimentare a scăzut de la 0,24 la 0,21 și cea a pixelilor neexplicați a crescut de la 0 la 0,03. Auditul verifică sensul acestei schimbări și păstrează identitatea, cauza ratării și celelalte atribuiri.

### Dupla incidență la marginea portativului

Rulare cu `sh integral/pen-staff.sh` după `pen-ledgers`. În cazurile cu portative concurente, toate traseele de la cap prin liniile suplimentare trebuie să indice aceeași intrare într-un portativ. Urmăresc apoi tija până la următorul rând consecutiv. Un contact terminal la rândul al doilea are nevoie de două ramuri distincte ale acelui rând. Pentru o buclă sprijinită de masa de la capătul tijei verific separat închiderea hârtiei și continuitatea conturului fără folosirea unui rând al portativului.

Pe W-01 și W-33 am obținut șase corecții ale portativului și o localizare nouă cu portativul corect. În V1, dintre capetele potrivite cu o adnotare cu un singur portativ explicit și corespondență strictă a portativului, atribuirea corectă crește de la 2266 la 2273. Atribuirile greșite scad de la 80 la 74. Acest indicator include și capetele mici. Separat, capetele principale localizate cresc de la 2336 la 2337, localizările false scad de la 267 la 266 și legăturile cap–tijă cresc de la 2314 la 2315.

Rezultatul este o lectură condiționată. Tija poate traversa un portativ diferit de cel al notei. Păstrez interpretarea veche și conflictul activ în solver, fără poziție muzicală și durată afirmate. Auditul verifică adnotările independente, sensul invers al muchiilor, întreruperea tijei și umplerea artificială a buclei. Proiecția ritmică are 61 de grupuri complete și zero erori în evenimentele evaluate.

### Apartenență condiționată la portativ și verificarea variantelor ritmice

Rulare cu `sh integral/pen-incidence.sh` după `pen-staff`. Proiecția nouă pornește de la semnalele de ambiguitate între portative. Când toate contactele unei tije cu rândurile indică un singur portativ dintre cele propuse, materializez lectura condiționată în care tija și capetele aparțin aceluiași portativ. Păstrez alternativa inițială și blochez deducțiile de sincronizare pe intervalele afectate. În notația pe două portative, incidența singură nu stabilește apartenența. Adăugarea unui contact pe celălalt portativ în test anulează propunerea.

Dintre cele 51 de capete mutate condiționat, 47 au corespondență directă cu adnotările și se potrivesc după schimbare. Celelalte patru nu au cap corespondent în audit și nu se contabilizează drept recuperări. În cele 15 pagini, pe referințele de portativ univoce cu potrivire strictă, se trece de la 2273 la 2320 atribuiri corecte și de la 74 la 27 greșite. Aceste rezultate măsoară o ipoteză verificată pe V1, fără a rezolva notația pe două portative în general. Localizările și legăturile cap–tijă nu se schimbă în această etapă.

`score-incidence.sh` rulează separat sistemele de ecuații și partițiile vocilor, în `data/int-results/score-pen-incidence`. Lectura cu graf complet exclude greșit 23 de variante corecte. Lectura care admite revizuirea umplerii, dar impune și sincronizarea, exclude patru. În fișierele `.evidence.json` păstrez variantele susținute independent de sincronizare și semnalez numărul de legături încă nedovedite. Nicio opțiune nu primește durată finală. În acest model, 243 de tije au cel puțin o opțiune care ar necesita o legătură de grindă încă absentă.

Auditul compară umplerea, numărul grinzilor și punctele pentru capete principale potrivite, legate de aceeași tijă în referință, fără steag. În 1815 cazuri varianta corectă există în lista inițială și este păstrată în toate cele 1815, inclusiv cele 27 de excluderi ale modelelor restrictive. În alte 180 de cazuri lipsește din lista inițială. Două tije din inventarul total nu au opțiuni păstrate. Păstrarea unei opțiuni corecte nu înseamnă selectarea ei univocă. Rezultatele se află în `evidence-audit.json`.

În inventarul celor 180 de cazuri absente, 138 au doar numărul de grinzi incompatibil cu referința, 21 doar numărul de puncte, 17 doar umplerea, iar patru au mai multe incompatibilități. Aceste etichete descriu diferențele la evaluare și nu sunt folosite la construirea opțiunilor.

### Punte cu o singură întrerupere

Rulare cu `sh integral/pen-bridge.sh` după `pen-incidence`. Sunt două experimente distincte.

1. `score-bridges` verifică o alegere comună pe grup, cu cel mult o grindă. Interpretările sunt lipsa grinzii, incidența deja listată dacă există și incidența pe toate tijele punții. Din 23 de grupuri cu 63 de tije, 21 au toate capetele și legăturile cap–tijă verificabile. Pentru 15 există o lectură compatibilă a întregului grup. Sunt incluse 22 de variante locale corecte anterior absente, 16 în grupuri integral compatibile. Apar și 38 de alternative locale incompatibile cu adnotările. Raportul `score-pen-incidence/bridge-audit.json` este un diagnostic separat. Niciuna dintre aceste alternative nu este introdusă automat în reconstrucție.
2. `pen-bridge` caută între două tije cu capete pline, menționate în aceeași punte deschisă, o singură primitivă neatribuită cu traseu propriu continuu. Cele două extremități ale primitivei trebuie să fie între capetele libere în ordinea portativului. Un contact continuu trebuie să existe și în graf. Este admisă cel mult o întrerupere pe traseul eșantionat dintre o extremitate și tijă, numai la o tijă care se termină liber. O întrerupere pe acest traseu nu exclude alte drumuri ale cernelii. Păstrez coordonatele golului, ambele variante de numărare și durata nulă. Nu completez imaginea.

Pe W-05, cele două legături propuse sunt confirmate în referință, deși unul dintre contactele fizice lipsește pe traseul testat. În V1 acoperirea grinzilor crește de la 627 la 628, legăturile tijă–grindă de la 1663 la 1665. Rămân 24 de grinzi false, 15 legături greșite și 66 neverificabile. Din cele 138 de cazuri cu număr de grinzi incompatibil ca unică diferență, rămân 136. Auditul variantelor păstrează 1817 din 1817 opțiuni corecte disponibile în subsetul verificat, iar în 178 de cazuri varianta corectă lipsește din lista inițială. Testele includ 24 de configurații sintetice, ramificarea tijei, inversarea traseelor, două întreruperi și retragerea cernelii primitivei.

### Punte cu interpretare deschisă

După etapa pen-bridge, rulează `sh integral/pen-open.sh`. Pentru o grupă izolată cu o singură grindă și o punte deschisă cu exact aceleași tije, verificăm terminalul comun, traseul ramificat incomplet și confirmarea circulară a tijelor pe o ramificație. Păstrăm graful anterior al contactelor în semnal, numărul anterior de grinzi ca alternativă și durata necunoscută. Zero legături active nu dovedește o notă fără grindă.

Pe 15 pagini V1 rămân 628 grinzi corecte și 1665 incidențe corecte. Grinzile false scad de la 24 la 20, incidențele greșite rămân 15, iar cele neverificabile scad de la 66 la 50. În 1824 din 1995 cazuri evaluabile există opțiunea ritmică de referință, față de 1817 anterior. Nicio opțiune anterioară pierdută, nicio excludere în rezultatul conservator. Numărul tijelor cu opțiuni fără contact fizic demonstrat crește de la 243 la 256. Opțiunile nu certifică durate.

Am respins retragerea pe baza incluziunii stricte a contactelor. Ar fi eliminat încă două grinzi false, dar modelul strict ar fi exclus soluția corectă la șase tije suplimentare. Am respins și regula bazată doar pe lipsa unei ancore, care afecta o grindă corectă.

### Traseul de la un cap la celălalt

După pen-continuity, `sh integral/pen-route.sh` testează separat detectorul de motive. Un presupus steag poate continua, prin fragmente cu cerneală verificată, până la un al doilea cap. Segmentările aceleiași plimbări prin graf sunt păstrate ca alternative. La capete goale verificăm dacă o față este închisă de traversarea tijei prin portativ și are o buclă vecină independentă.

Pe scenele sintetice de bază rezultatul rămâne 84/84. Cu tije înclinate și capete deplasate, rezultatul exact crește de la 156/168 la 168/168. În 12 controale, eliminarea exclusivă a cernelii grinzii pe o copie invalidează perechea chiar cu graful inițial păstrat. Criteriul de test verifică ancorarea și apartenența traseelor la măștile desenate, fără a certifica durata sau înălțimea muzicală.

Pe V1 propunerile cap–tijă scad de la 6026 la 5936, cu aceleași 1154 legături distincte corecte. Propunerile de grindă scad de la 43 la 42 cu aceleași 18 grinzi distincte corecte. Rămân 7 steaguri distincte corecte din 267 propuneri, inclusiv duplicate și propuneri neverificate. Acest detector experimental are acoperire parțială și nu alimentează direct graful principal. Auditul cere păstrarea fiecărei identificări anterioare și respinge propunerile noi până la verificare.

Am respins comasarea tuturor traseelor cu aceeași ancoră și primitivă, care pierdea două legături pe W-38. Am respins și mutarea unei ancore pe un contur care conținea chiar tija pe W-33.

### Ancoră pe o tijă cu sens nedecis

După pen-route și pen-open, rulează `sh integral/pen-anchor.sh`. Dintre traseele care pornesc la o singură masă neatribuită și urmăresc o tijă deja identificată fără cap, cerem un singur drum complet, cu cerneală verificată între extremitățile ei. Traseele parțiale trebuie să fie prefixe ale aceluiași drum. Semnalul de sens nedecis rămâne deschis, inclusiv în ecuațiile de sincronizare.

Într-o punte deschisă verificăm drumul până la tija exterioară prin primitive comune muchiilor succesive. O ramură independentă din nodul precedent se poate termina între prima tijă și următoarea. Pentru întreruperi păstrăm coordonatele golului de pe secțiunea testată în cadrul portativului. Ele nu dovedesc absența altui drum prin cerneală. Pe W-05 se verifică trei contacte directe și trei ipoteze de contact întrerupt. Adnotările confirmă toate cele șase incidențe muzicale. Păstrăm variantele anterioare și durata nulă. Prima încercare bloca trei lecturi corecte fiindcă o tijă avea un cap citit drept gol. În cazul acestei contradicții păstrăm ambele umpleri.

Pe 15 pagini V1, capetele principale potrivite cresc de la 2337 la 2338, legăturile cap–tijă de la 2315 la 2316, grinzile de la 628 la 630 și legăturile tijă–grindă de la 1665 la 1671. Rămân 266 localizări false de capete, 20 grinzi false, 15 legături tijă–grindă greșite și 50 neverificabile. Acoperirea opțiunilor ritmice trece de la 1824/1995 la 1828/1996, fără excluderi în rezultatul conservator. Auditul verifică separat fiecare identificare anterioară, inversarea traseelor și retragerea dovezilor pe copii ale imaginii.

### Reexaminarea sensului la două portative

După pen-anchor, rulează `sh integral/pen-reversal.sh`. Când o inversare anterioară a lăsat un conflict între portative, căutăm la capătul opus o masă neatribuită în contact cu un rând, un traseu complet al tijei și două arce distincte care închid hârtie independent de tijă. Contactul singur este insuficient. Pe W-21 corespunde unui steag, iar pe W-48 unei pauze. Păstrăm semnele dependente de vechea ancoră separat în prior și opțiunile ritmice vechi în priorAnchor. Umplerea și durata rămân deschise.

Pe 15 pagini V1, două localizări false devin capete corecte pe W-45 și W-46. Capetele principale cresc de la 2338 la 2340, falsele scad de la 266 la 264, iar legăturile cap–tijă de la 2316 la 2318. Steagurile false scad de la 99 la 98. Opțiunile ritmice corecte disponibile cresc de la 1828/1996 la 1830/1998 cu zero excluderi în rezultatul conservator. Verificările includ inversarea muchiilor, retragerea cernelii pe copii și închiderea artificială a golului într-o scenă sintetică.

### Acord cu tijă întreruptă în graf la un cap

După pen-reversal, rulează `sh integral/pen-chord.sh`. Verificăm dacă o tijă care pleacă de la un cap gol se oprește la o masă pe rând și continuă printr-o trăsătură liberă care traversează în ordine rânduri consecutive. Cerem cerneală continuă pe întreaga rută. Pe normala portativului căutăm prima hârtie de pe ambele părți ale aceluiași rând. Dacă există mai multe perechi, păstrăm toate opțiunile și cerem o pereche unică ale cărei contururi sunt incluse în celelalte. Semnalul păstrează traseul inițial și blochează sincronizarea bazată pe acordul incert.

Pe W-46 al doilea cap confirmat este 114, lângă 113 pe tija 360. Pe 15 pagini V1 numărul de capete principale potrivite crește de la 2340 la 2341, tijele acoperite de la 2220 la 2221, iar legăturile cap–tijă de la 2318 la 2319. Rămân 264 localizări false de capete și 243 de tije false. Nicio opțiune ritmică corectă disponibilă nu a fost exclusă din rezultatul conservator. Capetele aceluiași acord contribuie la un singur eveniment.

#### Discrepanță de referință pe W-40

Auditul separat `pen-chord-reference.js` compară măștile, cerneala originală și relațiile adnotate. Dintre capetele principale cu grindă din V1, numai capul 308 de pe W-40 are grindă fără tijă adnotată. Masca lui și cea a tijei 176 au 141 de pixeli comuni, toți cu cerneală. Numai această tijă îi intersectează masca. Celelalte două capete de pe tijă, 309 și 310, au aceeași grindă 249. Este o posibilă omisiune de adnotare. Suprapunerea nu demonstrează singură identitatea muzicală. Păstrăm rezultatul oficial de o legătură cap–tijă greșită și 299 neverificabile. Niciun rezultat al acestui audit nu intră în detector.

### Pauze de pătrime confundate cu note

După pen-chord, rulează `sh integral/pen-turn.sh`. Verificăm brațele opuse atașate aceleiași mase, contactele cu rânduri distincte, întoarcerea brațului inferior și continuitatea pe cerneala originală. Un segment inițial poate urma un rând până la prima ramură independentă. Fără o propunere anterioară de steag, cerem un drum separat între aceleași noduri ca rândul, în continuarea tijei aparente. Nu eliminăm portativele. Înregistrăm simbolul ca ipoteză, cu durata nulă. Modelul de mai jos păstrează explicit alternativele de sincronizare. Lectura veche se păstrează în semnal, iar opțiunile notei în fișierul de pagină `.retired.json`.

Pe V1 apar cinci pauze de pătrime suplimentare, una pe W-01 și patru pe W-48. Toate cinci au clasa și portativul confirmate de adnotări. Din 576 de eșantioane de traseu, 563 cad pe măștile pauzelor, iar celelalte 13 pe linii de portativ. Fiecare muchie conține cerneală adnotată ca pauză. Auditul include inversarea muchiilor și întreruperea fiecăreia pe copii. Testele sintetice acoperă patru rotații, inclusiv cerneală întreruptă și lipsa întoarcerii.

Localizările false de capete scad de la 264 la 259, tijele false de la 243 la 238 și steagurile false de la 98 la 94. Legăturile cap–tijă neverificabile scad de la 299 la 294. Se păstrează toate identificările corecte și cele 1830 de variante ritmice corecte disponibile din 1998 de evenimente evaluabile. Cele cinci note retrase sunt contabilizate ca diferențe față de inventarul vechi al motorului, de la 264 la 269. Niciuna nu era o notă confirmată.

### Pauze de optime și interpretări exclusive

Aceeași rulare `sh integral/pen-turn.sh` include acum și pauzele de optime. Verificăm ordinea contactelor cu rânduri consecutive și continuitatea cozii. În partea superioară distingem o masă traversată de un rând, o buclă închisă de rând cu prelungire liberă sau două ramuri de cerneală unite înainte de continuarea cozii. Un capăt înclinat singur ar fi afectat șapte note corecte în experimentul V1. O notă grăbită poate rămâne compatibilă cu aceeași configurație. Păstrăm interpretarea de notă, fără a declara forma sau durata demonstrate.

Pe V1 se adaugă patru pauze de optime confirmate ca simbol și portativ, două pe W-21, una pe W-33 și una pe W-43. Din 214 eșantioane de traseu, 211 sunt în măștile pauzelor, trei pe linia portativului. Față de etapa celor cinci pauze de pătrime, capetele false scad de la 259 la 255 și tijele false de la 238 la 234. Legăturile cap–tijă neverificabile scad de la 294 la 290. Comparația automată cu pen-chord include toate cele nouă pauze.

Pentru fiecare dintre cele nouă simboluri, solverul recompilează și nota izolată din istoricul local. Un singur eveniment conține toate alternativele etichetate, chiar când au durate egale. Rezultatul conservator păstrează fiecare alegere, iar modelul de sincronizare folosește din nou aceleași 78 de intervale active ca pen-chord. Blocarea integrală a celor patru pauze de optime ar fi lăsat doar 69. Pe W-21 cele două pauze intră într-o componentă fără soluție comună. Celelalte șapte nu intră în intervale active. Niciuna nu are o durată demonstrată prin sincronizare.

În căutarea unei soluții pentru un lanț de intervale păstrăm la fiecare durată prima alegere pentru fiecare combinație de variabile comune. Variabilele strict locale rămân în opțiunile originale. Pe toate cele 15 pagini s-au obținut rezultate identice cu enumerarea precedentă, inclusiv martorii. Testele compară 225 de perechi de relații binare cu enumerarea directă și verifică distinct opțiunile de notă și pauză cu durată egală.

### De la cap și tijă la grindă · pen-junction și pen-span

După etapa pen-turn și cu integral-ledger-fragments disponibil, rulează `sh integral/pen-span.sh`. Pentru comparația cu detectorul anterior rulează `node integral/pen-scenes-test.js --route --wide`. Testele desenează portativul întreg, cu aceeași peniță pentru rânduri, tije, grinzi și steaguri. Parametrii de desen și toleranțele de evaluare aparțin exclusiv probelor.

Pe setul extins, fiecare rând are 16 scene cu patru rotații, două deplasări și două înclinări ale tijelor. Se verifică ancorarea fiecărui cap, traseul fiecărei tije, rolul conectorului și absența propunerilor suplimentare. Nu se evaluează înălțimea muzicală și durata finală.

| Desen | pen-route | pen-junction |
|---|---:|---:|
| Cerc gol și tijă | 14 | 16 |
| Cap plin și tijă | 11 | 16 |
| Pereche cu grindă dreaptă | 13 | 16 |
| Pereche cu grindă înclinată într-un sens | 11 | 16 |
| Pereche cu grindă înclinată în celălalt sens | 7 | 16 |
| Steag | 11 | 16 |
| Două note separate | 10 | 16 |
| Total | 77 | 112 |

La o intersecție cu patru brațe, continuarea rândului lasă o pereche de brațe pentru traseul care îl traversează. Un cerc gol cere hârtie închisă. Un segment interpretat anterior drept steag poate continua tija până la o grindă. Aceste lecturi sunt ipoteze. Extinderea căutării a folosit conectori direcți și conectori printr-un nod intermediar, fără să epuizeze traseele posibile.

**Experiment respins pe V1.** Înlocuirea directă a detectorului pen-route ar pierde 9 potriviri cap–tijă și două grinzi distincte, chiar dacă ar adăuga alte 3 potriviri și 127 de grinzi. Din 382 de propuneri de perechi, 210 au trecut testul de suprapunere cu grinda comună, pentru 143 de grinzi distincte. Există și alternative multiple pentru aceeași cerneală. Aceste cifre măsoară propunerile interne. Prima încercare de a restrânge orice grindă compusă pe baza unei perechi a pierdut două grinzi pe V1.

**Integrare în pen-span.** Inventarul de plecare rămâne pen-turn. Pe o grindă compusă cerem trei tije distincte, cu câte un cap, și drumurile AB, BC și AC pe aceleași ancore. AC trebuie să fie concatenarea exactă AB urmat de BC, simplă și susținută de pixeli. Cerem un singur martor, fără alte drumuri admise care ies din AC. Cele trei trasee reutilizează aceleași muchii. Ele probează compatibilitatea descompunerii și nu constituie măsurători independente. Se păstrează obiectul inițial în semnal, inclusiv lista traseelor alternative. Lista tijelor rămâne cea anterioară. Evaluatorul măsoară purtătorii de cerneală ai grinzii, iar schimbarea nu creează tije sau legături suplimentare.

Pe V1 se schimbă o ipoteză pe W-46. Grinzile regăsite trec de la 630 la 631 din 703, falsele de la 20 la 19. Legăturile tijă–grindă regăsite cresc de la 1.671 la 1.675. Cele neverificabile scad de la 50 la 46. Cele 15 greșite rămân. Capetele și tijele rămân la 2.341/2.542 și 2.221/2.337, cu 255 și 234 de localizări false. Rezultatele sunt de dezvoltare pe V1. Nicio durată nouă nu se exportă.

### Trasee suprapuse și traversare · pen-crossing

După pen-span, rulează `sh integral/pen-crossing.sh`. Pentru o grupă izolată cu trei tije și o singură grindă compusă verificăm două lecturi ale aceleiași muchii dintre două extremități. Una continuă până la o frunză. Cealaltă ajunge la o intersecție unde există simultan o continuare a ei și o continuare independentă a celei de-a treia tije. Verificăm suportul pe imagine pentru ambele trasee și tije. Nu putem deduce din această intersecție că a treia tijă se termină pe grindă. Păstrăm grupa inițială și lectura cu o grindă în alternativa tijei, cu durata finală nulă. Desenul ipotezelor pen-span și pen-crossing folosește acum extremitățile drumului recompus, fără segmentele vechii grupe.

Pe 15 pagini V1 se schimbă o ipoteză pe W-46. Grinzile regăsite trec de la 631 la 632/703 și cele false de la 19 la 18. Legăturile tijă–grindă regăsite cresc de la 1.675 la 1.677. Rămân 15 greșite și 43 neverificabile. Modelul deschis păstrează lectura de referință pentru 1.831 din 1.998 evenimente evaluabile față de 1.830, cu zero excluderi dintre cele disponibile. Este o opțiune suplimentară, nu o durată demonstrată. Inventarul de capete, tije, steaguri, bare, puncte și linii suplimentare, precum și rezultatele solverului de voci rămân identice.

Auditul inversează parcurgerea perechilor, verifică extremitățile prin paritatea incidențelor, întrerupe pe copii ramurile martorului și retrage separat fiecare continuare din intersecție. Cere păstrarea tuturor identificatorilor corecți și a opțiunilor anterioare.

### Ramuri libere și contacte peste hârtie · pen-overhang

După pen-crossing rulează `sh integral/pen-overhang.sh`. Pe ramura unei grinzi care continuă de la tija exterioară până la o frunză se poate întâlni, în ordinea portativului, o altă tijă liberă. Cerem cerneală continuă pe ramură și verificăm întreg intervalul până la frunză, fără bară de măsură intermediară. Pentru fiecare astfel de tijă, în reperul portativului, căutăm o singură intersecție a secțiunii prin extremitate cu traseul ramurii. Memorăm eșantioanele de hârtie întâlnite între ele. Secțiunea oferă un martor de separare pe acel traseu, fără a demonstra deconectarea globală. Ordinea în proiecție se poate schimba la deformări. Din acest motiv rezultatul deschide exclusiv ipoteze, fără a certifica identitatea.

În modelul deschis fiecare grindă activă poate alege o submulțime de contacte peste hârtie. Ecuația tijei folosește incidența aleasă, iar legătura condițională păstrează `unlinked: 1` și identificatorul grinzii în `acrossPaper`. Numai contactele selectate obligă două evenimente să aparțină aceleiași voci. Modelul închis rămâne identic. Enumerarea are cost exponențial în numărul de contacte opționale de pe aceeași grindă. Pe V1 maximul observat este trei.

Patru opțiuni pentru două grinzi de pe W-04 devin disponibile. Toate patru coincid cu referința. Din 1.998 evenimente evaluabile, 1.835 au acum o opțiune corectă de umplere, puncte și număr de grinzi. Cele 163 de cazuri rămase includ 122 unde diferă doar numărul de grinzi. Nicio opțiune veche nu se pierde. Zero excluderi dintre cele disponibile. Scorurile fizice și rezultatele solverului de voci rămân identice. Aceste patru cazuri nu au o durată unică demonstrată și nu se adaugă la legăturile fizice recuperate.

Testul sintetic verifică exhaustiv submulțimile pentru una până la cinci tije opționale, inclusiv grinda cu identificator zero. Două optimi legate pot fi simultane cu o pătrime dintr-o voce independentă. Dacă a treia tijă intră în grupă, toate trei trebuie să aparțină aceleiași voci. Auditul pe manuscrise verifică fiecare eșantion de hârtie, retragerea ipotezelor după întreruperea ramurii pe copie și identitatea inventarului fizic.

### Rând și grindă pe aceeași cerneală · pen-shared-tip

După pen-overhang rulează `sh integral/pen-shared-tip.sh`. Verificăm un traseu deja atribuit portativului. O extremitate coincide cu capătul unei tije, cealaltă intră într-o masă de cerneală împreună cu extremitatea celei de-a doua tije. În masă trebuie să existe două continuări independente. Ramura comună se încheie într-o frunză. Cealaltă continuă rândul, care se regăsește și la prima tijă. Verificarea de conectivitate include pixelii interiori ai masei contractate în graf. Fiecare pixel folosit trebuie să existe în imaginea originală. Portativul păstrează ambele trasee.

O singură pereche trece verificarea pe V1, pe W-01. Grinzile regăsite trec de la 632 la 633 din 703, legăturile tijă–grindă de la 1.677 la 1.679. Rămân 18 localizări false, 15 legături greșite și 43 neverificabile. Nu se modifică rezultatele pentru capete, tije, relații cap–tijă, bare, steaguri, puncte sau linii suplimentare. Din 1.998 evenimente evaluabile, 1.837 au o opțiune corectă în modelul deschis. Niciuna dintre opțiunile corecte disponibile nu se pierde. Cele două tije păstrează și lectura fără grindă, iar apartenența la portativ este încă ambiguă. Nu se exportă durate.

Auditul verifică retragerea propunerii după întreruperea fiecărei muchii pe copie, eliminarea interiorului masei sau retragerea fiecărei continuări. Verifică și inversarea ordinii eșantioanelor. Compararea vocilor pe toate paginile folosește tipul și identificatorul evenimentului, fiindcă introducerea unei grinzi schimbă numerotarea internă a variabilelor. Toate partițiile și soluțiile temporale anterioare rămân identice.

### Steag sau grindă cu un singur contact fizic · pen-flag-run

După pen-shared-tip rulează `sh integral/pen-flag-run.sh`. Pornim de la traseele unui posibil steag, la capătul unei tije cu cap recunoscut. Urmărim aceeași ramură până la un capăt liber prin continuările din graf. Fiecare muchie trebuie să aibă suport pe imagine, fără reutilizarea unei linii revendicate deja de un rând, o tijă sau o grindă. În ordinea portativului verificăm toate tijele din interval, fără bară intermediară. Pentru fiecare cerem o singură intersecție a secțiunii prin extremitate cu ramura și păstrăm eșantioanele albe până la ea. Aceste secțiuni sunt martori condiționali, sensibili la deformare. Nu certifică absența tuturor drumurilor posibile între două puncte.

Graful fizic păstrează o ipoteză de grindă cu o singură incidență observată. Celelalte tije rămân detașate. În modelul deschis, o singură variabilă controlează lectura comună a întregului grup. O activare leagă toate evenimentele în aceeași voce și exclude folosirea simultană a aceluiași traseu drept steag. Dezactivarea păstrează opțiunile inițiale. Nu enumerăm aici subgrupuri intermediare. Duratele capetelor rămân nule în ambele situații până la o demonstrație muzicală independentă. Valorile anterioare se păstrează în istoricul semnalului.

Pe V1 se schimbă o grupă pe W-04. Cele 395 de eșantioane ale traseului se află în masca aceleiași grinzi adnotate. Cele șase capete sunt asociate acelei grinzi în referință. Grinzile regăsite trec de la 633 la 634 din 703, cu 18 localizări false. Recunoaștem o singură legătură fizică suplimentară, de la 1.679 la 1.680. Rămân 15 legături greșite și 43 neverificabile. Steagul concurent rămâne vizibil în evaluare. Modelul deschis are acum o opțiune corectă pentru 1.843 din 1.998 evenimente evaluabile și nu exclude nicio opțiune corectă disponibilă. Cele șase opțiuni suplimentare nu demonstrează șase durate finale.

Testul sintetic verifică grupuri de două până la șapte tije. Auditul pe cele 15 pagini verifică păstrarea identificatorilor, a opțiunilor anterioare și a soluțiilor de voci. Pe copii verifică retragerea ipotezei la întreruperea fiecărei muchii sau tije și la introducerea unei bare în interval. Inversarea parcurgerii muchiilor și a ordinii tijelor păstrează dovada.

### Traseu complet detașat · pen-island

După pen-flag-run rulează `sh integral/pen-island.sh`, apoi `node integral/pen-missing-audit.js` pentru inventarul grinzilor lipsă. Nucleul urmărește o componentă de cerneală separată cu un drum simplu după contragerea ramurilor terminale. Păstrăm toate muchiile în dovadă. La un rând comun al portativului căutăm o succesiune de tije care se opresc pe rând sau îl traversează. Cerem ambele tipuri de incidență și continuitatea rândului între contacte. Tija din exteriorul intervalului poate intra în lectură dacă extremitatea ei și cea vecină delimitează capătul traseului și sunt unite prin rând. Proiecția ordonează ipotezele. Nu demonstrează o legătură peste hârtie.

Pe W-04, cele 238 de eșantioane ale componentei sunt în masca unei grinzi de referință. Modelul deschis admite împreună toate cele patru note în aceeași soluție. Păstrează și soluția cu trei note, și pe cea fără grindă. Numărul evenimentelor evaluabile cu opțiunea corectă disponibilă crește de la 1.843 la 1.847 din 1.998. Rămân 151 fără opțiunea corectă, inclusiv 110 unde diferă doar numărul grinzilor. Zero excluderi dintre opțiunile corecte disponibile. Modelul închis, rezultatele de voci și scorurile fizice rămân identice. Componenta fără contact nu se adaugă la cele 634 de grinzi găsite fizic.

Testele sintetice compară componența grupurilor cu enumerarea tuturor submulțimilor pentru două până la șapte tije. Auditul pe 15 pagini verifică soluția comună, păstrarea lecturilor vechi, inversarea parcurgerii, întreruperi pe copii ale fiecărui traseu și introducerea unei bare intermediare.

Dintre cele 69 de grinzi neacoperite fizic, 3 au o tijă fără potrivire, 23 au tijele localizate dar lipsește cel puțin o asociere cu un cap din grup, 20 au o singură tijă cu asociere, 11 au mai multe tije deja legate de alte grinzi, 6 au tije parțial legate și 6 au numai tije libere. O potrivire de tijă aici este asocierea din evaluator. Nu implică acoperirea întregii lungimi. Pentru fiecare dintre cele 69 există cel puțin o muchie cu jumătate sau mai mult dintre eșantioane pe mască, fără a rezulta de aici că acea muchie explică întreaga grindă.

### Tija fragmentată de un acord · pen-chord-corner

După pen-island rulează `sh integral/pen-chord-corner.sh`. Prima porțiune de traseu pleacă din extremitatea liberă a unei tije, iar a doua porțiune întâlnește unul dintre capetele unui acord. Cele două trasee se întâlnesc într-un nod de grad doi fără masă asociată. Cerem un drum simplu și un purtător distinct pentru fiecare porțiune. Verificăm împreună cerneala traseelor, joncțiunea din acord și pixelii ambelor mase de cerneală. Rândurile portativului rămân intacte.

Pe W-46, o tijă deja localizată, dar prea puțin acoperită, se prelungește până la contactul cu grinda. Pe cele 15 pagini trecem de la 2.221 la 2.222 din 2.337 tije acoperite, de la 634 la 635 din 703 grinzi și de la 1.680 la 1.682 legături tijă–grindă. Rămân 234 localizări false de tije, 18 de grinzi, 15 legături greșite și 43 neverificabile. Inventarul capetelor rămâne identic. După recuperare, 5 dintre cele 68 de grinzi lipsă mai au mai multe tije libere, fiecare cu cel puțin un cap asociat corect.

Lectura cu grindă adaugă două opțiuni corecte, până la 1.849 din 1.998 evenimente evaluabile. Persistă lectura cu steag și ambiguitatea acordului. Nu se exportă durate. Auditul verifică păstrarea potrivirilor, soluțiilor de voci și opțiunilor anterioare. Retrage separat fiecare muchie, fiecare masă și continuarea din nodul comun pe copii. Testul geometriei verifică extremitățile pentru 1.020 de reprezentări ale drumului și respinge drumurile vide, întrerupte sau cu noduri repetate.

### Cap detașat și grindă suprapusă portativului

După pen-chord-corner, rulați `sh integral/pen-fragment.sh`. Etapa folosește
atribuirea fragmentelor la primitive ca ipoteză. Pe W-04, traseul propus
între masă și tijă trece prin alb. Păstrăm coordonatele golului și starea
anterioară fără cap. Grinda condițională urmează o muchie a portativului,
o muchie cu atribuire comună și o continuare distinctă între capetele
libere. Toate trei au suport continuu în imagine. Atribuirea anterioară
de steag rămâne posibilă. Duratele celor două capete sunt deschise.

Pe 15 pagini V1, capete principale 2341 → 2342, grinzi 635 → 636,
legături cap–tijă 2319 → 2320, tijă–grindă 1682 → 1684. Localizările
false rămân 255 la capete și 18 la grinzi. Varianta ritmică de referință
e disponibilă pentru 1850 din 1999 de tije evaluabile și nu e exclusă
în niciunul dintre aceste 1850 de cazuri în modelul de dovezi.
Acoperirea alternativelor nu demonstrează unicitatea reconstrucției.

### Două bucle pe traseul comun al unui grup

După pen-fragment, rulați `sh integral/pen-lenses.sh`. În stratul de
relații, patru tije consecutive au două bucle interioare unite prin
cerneală. Două trasee distincte ajung la extremitatea grupului. Masele
libere se intercalează cu tijele interioare în ordinea portativului.
Ordinea propune asocierea peste alb, fără a proba contactul. Ipoteza
păstrează lectura anterioară și graful original. Testul verifică
independența de semnalul anterior de punte și de sensul de parcurgere,
apoi retrage separat o masă, suportul tijei și cerneala punții.

Pe W-47, cele două capete atribuite inițial buclelor au fost mutate.
Pe V1, capetele corecte cresc de la 2342 la 2344, iar localizările false
scad de la 255 la 253. Legăturile cap–tijă cresc de la 2320 la 2322.
Evaluatorul acordă unui singur traseu comun ambele grinzi de referință
(636 → 638) și cele opt incidențe (1684 → 1692). Cele 18 grinzi false
și cele 15 legături tijă–grindă greșite rămân. Această potrivire nu
demonstrează separarea fizică a grinzilor.

În stratul muzical, o singură variabilă impune aceeași multiplicitate
pe întregul grup. Toate cele trei variante 0, 1, 2 rămân admisibile.
Pe intervalul afectat, opțiunile de voci cresc de la 4 la 34, inclusiv
toate cele anterioare. În modelul de dovezi, 1854 din 2001 de tije
evaluabile admit lectura de referință, față de 1850 din 1999. Cele
147 de lecturi absente și ambiguitățile rămân deschise.

### Cap comun și semn concurent

După pen-lenses, rulați `sh integral/pen-common.sh`. Două trasee
disjuncte ajung la noduri diferite ale aceleiași mase. La capătul
opus al unuia dintre ele, o ramură se întoarce în a doua masă.
Primitiva declarată tijă pentru aceasta nu unește singură capetele
declarate. Cerneala rămâne integrală. Interpretarea de semn nedecis
blochează închiderea ritmică locală pe portativele candidate. În
semnal se păstrează inventarul înlocuit, iar în rezultatele muzicale
se păstrează evenimentul concurent și alternativa fără cap atribuit.

Pe W-46, referința identifică semnul drept p dintr-o indicație dinamică.
Motorul nu pretinde identificarea literei. Pe V1, legăturile cap–tijă
corecte cresc de la 2322 la 2323, capetele false scad de la 253 la 252,
iar tijele false de la 234 la 233. Rămân 2344 capete și 2222 tije
localizate corect. Lectura de referință este disponibilă pentru 1855
din 2002 tije evaluabile, fără excluderi în modelul de dovezi.

### Două trasee care închid hârtia între mase

După pen-common, rulați `sh integral/pen-return-cell.sh`. Verificarea
cere două perechi de ramuri prin aceeași joncțiune, două căi distincte
spre cealaltă masă și o regiune albă închisă în imagine. O a doua
verificare caută o ieșire din regiune folosind ca frontieră numai
pixelii confirmați ai căilor și maselor. Portativele rămân intacte.

Pe W-46, referința identifică un diez. Motorul păstrează semnul
nedecis și cele două evenimente concurente. Nu aplică o alterație.
Pe V1, capetele false scad de la 252 la 250 și tijele false de la
233 la 231. Se păstrează toate localizările corecte și opțiunile
de voci anterioare. Auditul inversează muchiile și testează separat
întreruperea unei căi și modificarea regiunii albe în memorie.
Cele două etape lasă intacte cele 84 de scene din pen-scenes-test.

### Repetarea contactelor unei armuri după aceeași cheie

După pen-return-cell, rulați în ordine `sh integral/pen-prefix.sh`
și `sh integral/pen-prefix-chain.sh`. Prima etapă urmărește contactele
directe cu cheia și cu semnul următor. Dacă acel semn este compus,
păstrează numai ipoteza primului bemol. A doua etapă folosește
atribuirea muchiilor din mostrele primitivelor. Un nod poate aparține
mai multor mase. Contactele cu portativul sunt păstrate, iar semnul
care concurează cu o notă trebuie să închidă hârtia prin cerneală proprie.
În ambele cazuri există un fragment anterior pe alt portativ cu aceeași
cheie, iar ordinea contactelor susține ipoteza muzicală. Repetarea nu
dovedește identitatea armurilor. Nicio tonalitate sau durată nu e fixată.

În auditul V1, semnul de pe W-43 și cele trei semne de pe W-01
corespund unor bemoli distincți din armurile de referință. Pe W-01,
vechiul cap și vechea tijă aparțineau unor bemoli diferiți. Se retrage
și o ipoteză falsă de steag. În total, capetele false scad de la 250
la 248 și tijele false de la 231 la 228. Rămân 2344 capete, 2222 tije,
638 grinzi creditate și 2323 legături cap–tijă corecte. Rămân disponibile
1855 din 2002 lecturi ritmice evaluabile în modelul de dovezi.

Auditul cere ca fiecare semn să aibă majoritatea mostrelor într-o
singură mască de bemol, ca măștile să fie distincte și să aparțină
aceleiași armuri. Acest criteriu folosește adnotările exclusiv în audit.
Verificările retrag separat contactul cu cheia și dovada de pe celălalt
portativ. Alternativele de note sunt arhivate împreună cu semnalele
și evenimentele lor ritmice.

### Pauze de pătrime cu două ramuri pe aceeași masă

După pen-prefix-chain, rulați `sh integral/pen-rest-ports.sh`.
Masa trebuie să aibă două contacte cu același rând și două ramuri
distincte către extremități. Traseele nu se reunesc și întâlnesc
rânduri succesive ale aceluiași portativ. Se verifică suportul în
imagine, inclusiv porțiunea comună cu rândul. Aceasta este o ipoteză
de pauză. Solverul păstrează separat nota și pauza de durată egală.

Pe W-27 și W-48 toate cele trei propuneri noi corespund unor pauze de
pătrime distincte din referință. Pe 15 pagini V1, inventarul de pauze
de pătrime candidate crește de la 11 la 14. Capetele false scad de la
248 la 245, iar tijele false de la 228 la 225. Rămân 2344 capete, 2222
tije și 2323 legături cap–tijă corecte. Auditul compară partițiile
vocilor după identitatea evenimentelor și verifică fiecare ramură
prin întreruperea cernelii în memorie. Cele 84 de scene simple rămân
intacte. Într-un interval W-27 sincronizarea strictă nu admite niciuna
dintre cele două lecturi. Modelul de dovezi conservă ambele alternative.

### Trasee libere, antet și sincronizarea pauzelor

După pen-rest-ports, rulați `sh integral/pen-rest-walk.sh`. Ramurile
neatribuite sunt urmărite prin joncțiunile portativului. Două întoarceri
în ordinea de citire și contacte succesive propun o pauză de pătrime.
Un capăt masiv cere și contact direct pe un rând comun cu o altă
propunere. O cheie Fa și o tijă au invalidat prima versiune bazată
numai pe întoarceri. Cele trei porțiuni trebuie să poată fi atribuite
unor primitive distincte, iar prima întoarcere urmează contactului
cu rândul. Sunt condiții pentru o ipoteză, fără clasificare definitivă.

Pe W-27, cele cinci propuneri suplimentare se află în cinci măști
distincte de pauză. Patru sunt în primul interval analizat și una în
următorul. Numai adăugarea pauzelor a introdus o excludere greșită
în modelul sincronizat. Antetul era citit parțial drept note. Motorul
păstrează acum și posibilitatea de a lăsa neatribuite semnele de început
din coloana comună a cheilor și din grupul suprapus de după ea.
Referința identifică o cheie Do și patru cifre. Motorul nu deduce
valorile cifrelor. Toate cele cinci localizări rămân în inventarul
vizual inițial și sunt încă penalizate acolo. Opțiunile neatribuite
nu intră în voci și nu consumă timp.

Pe toate cele 15 pagini, perechile active cu soluție monofonică cresc
de la 50 la 54 din 78. Excluderile de referință din cele trei modele
rămân 23, 0 și 4. Modelul de dovezi păstrează cele 1855 de lecturi
disponibile. Auditul istoric limitat la intervale cu tije comparabile
trece de la 18 la 17 cazuri deoarece o pauză nouă scoate o pereche
din domeniul său. Rezultatele respective nu sunt direct comparabile.

Auditul separat `score-quarter-audit.js` compară inventarul în ambele
sensuri, pe aceleași intervale de pătrimi cu portative identificabile.
Soluțiile compatibile cresc de la 4 la 9 din 14 perechi și de la 0 la
2 din 4 grupuri. Grupurile includ numai portativele cu intervale active.
Pe W-27, câte trei portative între barele 0–7 și 7–1 admit împreună
cele 18 evenimente de referință, în două intervale de câte trei pătrimi.
Martorii și ceasul comun sunt salvați în
`data/int-results/integral-pen-rest-walk/audit.json`. Referința filtrează
soluțiile numai în audit. Nu sunt demonstrate unicitatea, înălțimile,
ordinea atacurilor sau reconstrucția întregului sistem.

### De la cap și tijă la grindă și steag

După etapa `pen-rest-walk`, rulează `sh integral/pen-flag-return.sh`. Cele 364 de scene sintetice verifică detectorul `pen-junction` pe cap gol, cap plin, perechi cu trei înclinări ale grinzii, steag și două note separate. Toate trec verificarea de inventar și conectivitate a scenelor. Testele folosesc patru rotații, variații de grosime, poziție și înclinare a tijelor.

Pe cele 15 pagini V1, `pen-ladder-audit.js` măsoară prezența legăturilor în ipotezele vizuale. Selectează în referință capetele principale cu o singură tijă proprie. Pentru perechi cere o singură grindă comună celor două capete pline și absența steagurilor. Pentru steag cere un singur steag de optime fără grindă, asociat tijei exacte. Inventarul suplimentar, punctele, înălțimea și durata finală nu sunt evaluate de această măsură. Detaliile pe obiect sunt în `data/int-results/integral-pen-flag-return/ladder.json`.

| Structură | Înainte | Acum |
|---|---:|---:|
| Cap gol cu tijă fără grindă sau steag | 108/114 | 108/114 |
| Cap plin cu tijă fără grindă sau steag | 446/469 | 446/469 |
| Pereche cu grindă | 101/106 | 101/106 |
| Cap plin cu tijă și steag de optime | 75/159 | 79/159 |

Ramura de la capătul tijei are un traseu propriu care ajunge la o altă linie din același portativ. La origine, linia portativului continuă separat prin joncțiune. Ramura rămâne opțională. Întreruperea fiecărei muchii în copia imaginii invalidează ipoteza. Pe W-21, W-33, W-46 și W-48 apare câte o asociere corectă suplimentară. Toate steagurile localizate cresc de la 100 la 104, cu 93 de ipoteze false în ambele variante. Dintre cele 80 de structuri cu steag de optime încă incomplete, 43 au deja cap și tijă legate, 30 nu au niciunul, 5 nu au cap, 2 nu au tijă.

Solverul temporal contabilizează toate combinațiile de opțiuni locale compatibile cu fiecare vector de durate și păstrează indicii opțiunilor admise. `score-time-audit.js` verifică prin enumerare independentă a atribuirilor 70 de vectori și 14.518 combinații în cinci lanțuri. Pentru W-21, intervalele 2 și 3 formează împreună o contradicție minimală la ordinea fixată a barelor. Aceste rezultate depind de inventarul și ipotezele modelului. Partițiile vocilor păstrează câte un reprezentant, iar intervalele fără soluție locală rămân deschise.

### Bifurcația de dinaintea vârfului

După etapa precedentă, `sh integral/pen-flag-fork.sh` caută un ciclu format de tijă, ramură și un segment al portativului. Numai cerneala ciclului trebuie să separe cel puțin o celulă de hârtie de exterior. Verificarea folosește vecinătatea de patru direcții pentru hârtie. La bifurcație există și un capăt liber. Candidatul adaugă o alegere cu steag, păstrând și lectura fără el. Auditul întrerupe pe rând fiecare muchie a dovezii într-o copie și verifică dispariția candidatului.

Pe W-05, W-07, W-37 și W-38 apar patru asocieri suplimentare, 83/159 în categoria simplă. Pe toate cele 15 pagini sunt 108 steaguri localizate și 93 ipoteze false. Cele 39 de cazuri rămase cu cap și tijă legate includ și fragmente separate fizic. Enumerarea temporală dă 71 de vectori și 14.519 combinații, cu aceeași contradicție pe W-21. Numărul mai mare de variante măsoară ambiguitatea modelului.

### Traseul comun dintre două vârfuri

După etapa precedentă, `sh integral/pen-tip-carrier.sh` verifică grinzile care reutilizează o primitivă de tijă fără a atinge ambele vârfuri. Dacă o singură muchie distinctă le unește direct, păstrăm traseul ei și arhivăm citirea anterioară. Pe W-33 acest traseu aparține și portativului. Ambele lecturi ale grinzii rămân posibile, iar ecuațiile impun aceeași alegere la ambele tije.

Perechi simple 101 → 102 din 106. Grinzi regăsite 638 → 639 din 703, ipoteze false 18 → 17, asocieri tijă–grindă regăsite 1.692 → 1.694. Cele 15 asocieri greșite persistă, iar cele neverificabile scad de la 43 la 41. Auditul verifică toate alegerile locale anterioare și toate combinațiile de număr de grinzi pentru perechea schimbată.

### Traseele reale ale tijelor

După etapa precedentă, `sh integral/pen-shaft-path.sh` adaugă un martor de cerneală la tijele al căror segment drept traversează hârtie. Se folosesc extremitățile întregului obiect. Traseul urmează primitivele existente prin continuări univoce. În interiorul fiecărei joncțiuni, parcurgerea în lățime conectează mostrele incidente exclusiv în pata ei de cerneală. Alegerea unui drum în pată dovedește conectivitatea. Nu determină ordinea mișcărilor stiloului.

Prima încercare, care pornea de la contactul cu capul, a câștigat patru localizări și a pierdut șase. Contactul poate fi interior. Varianta păstrată verifică pe toate cele 15 pagini că fiecare traseu se termină la extremitățile obiectului, că fiecare pixel aparține cernelii și că restul rezultatului rămâne identic. Sunt 541 de trasee suplimentare, fiecare între pixeli vecini în opt direcții, fără repetiții. Testele acoperă patru rotații, ambele sensuri, întreruperile și bifurcațiile ambigue.

Evaluatorul implicit folosește în continuare segmentul drept. Opțiunea explicită `useInkPaths` evaluează separat pixelii traseului când acesta există, cu aceleași măști și aceleași criterii de acoperire. Pentru celelalte obiecte folosește segmentul inițial. Cele două coloane compară reprezentări ale acelorași tije.

| Indicator V1 | Segment drept | Cu traseele de cerneală |
|---|---:|---:|
| Tije localizate din 2.337 | 2.222 | 2.226 |
| Tije false | 225 | 221 |
| Legături cap–tijă regăsite | 2.323 | 2.325 |
| Legături tijă–grindă regăsite | 1.694 | 1.696 |
| Perechi simple din 106 | 102 | 103 |

Nicio asociere de tijă verificată anterior nu își schimbă referința. Câștigurile de localizare apar pe W-05, W-07 și W-40. Pe W-40, tija care lipsea în evaluarea perechii are deja ambele legături în graf. Nicio decizie ritmică nu rezultă din schimbarea reprezentării.

### Pereche cu o întrerupere în cerneală

După etapa precedentă, `sh integral/pen-open-cell.sh` caută două tije care traversează aceeași linie de portativ la intersecții consecutive. O ramură pornește de la una dintre tije, iar celălalt vârf se află între extremitățile ramurii în ordinea portativului. Între capetele separate trebuie să existe o singură întrerupere pe segmentul de probă. Fără condiția de ordine au apărut și două asocieri false. Nicio cerneală nu se adaugă în gol. Ambele durate rămân deschise, iar contactul este marcat explicit ca detașat.

Pe W-04 se recuperează o grindă și două legături. Pe V1 rezultă 640/703 grinzi cu 17 false și 104/106 perechi în evaluarea pe trasee, 103/106 pe segmente drepte. În cele 2.002 evenimente evaluabile fără steag, variantele disponibile includ acum 1.857 citiri de referință, fără excluderi suplimentare în modelul de dovezi.

### Sensul tijelor la o îmbinare cu grinda

După etapa precedentă, `sh integral/pen-mass-pivot.sh` caută un drum de la pata considerată cap până la vârful unei alte tije. La capătul opus al primei tije caută fie o bifurcație terminală, fie o pată separată pe următoarea linie în ordinea portativului. Se păstrează orientarea anterioară și semnele dependente într-o lectură alternativă. Pe W-01 apare prima structură, pe W-04 a doua. Ambele puncte noi sunt în măștile adnotate. Auditul verifică separat întreruperea fiecărei muchii a ramurii și eliminarea petei comune dintr-o copie.

Pe V1, capete principale 2.344 → 2.346, localizări false 245 → 243. Grinzi 640 → 642, cu 17 false. Steaguri 108 cu 92 de ipoteze false, una mai puțin. Auditul ritmic pe segment drept găsește 1.861 de variante corecte disponibile, zero pierdute prin filtrarea din modelul de dovezi.

Toate cele 106 perechi simple de referință au ambele lanțuri cap–tijă–grindă în ipotezele vizuale pe trasee, 105 pe segmente drepte. Acoperirea permite muchii suplimentare. La verificarea inversă, exact două tije cu un singur cap fiecare și o singură grindă apar în 144 de grupuri propuse. Dintre ele, 127 au legăturile cu grinda confirmate și 104 corespund exact inventarului simplu de referință. Celelalte pot include grupuri mai mari fragmentate. Vezi `data/int-results/integral-pen-mass-pivot/inverse.json`.

Pe W-45, grinda 341 atinge fizic și tija 210, iar adnotarea o leagă numai de tijele 211 și 212. Toate cele trei capete trimit la aceeași grupare tupletă. Păstrăm diferența în audit. Pe W-46, un arc adnotat ca legato este numărat ca a doua grindă. Identitatea ritmică a perechilor nu rezultă din acoperirea vizuală.

### Două trasee între aceleași îmbinări

După etapa precedentă, `sh integral/pen-beam-ring.sh` verifică un gol de hârtie delimitat de două trasee legate de aceleași două pete terminale. Fiecare pată conține un vârf de tijă. Întreaga structură trebuie să aibă cerneală continuă. Testele sintetice acoperă 12 poziții și înclinări, întreruperi pe fiecare latură, modificarea hârtiei și folosirea aceleiași pete la ambele capete.

Pe W-46, toate cele 42 de mostre de pe primul traseu aparțin arcului și toate cele 28 de pe al doilea aparțin grinzii în referință. Motorul nu vede aceste etichete. Înainte lua ambele trasee drept grinzi și atribuia ambelor note valoarea de șaisprezecime. Acum lasă durata deschisă. Enumerarea independentă pe ecuațiile de incidență găsește trei soluții locale pentru pereche, inclusiv cea de referință. Un traseu poate rămâne neatribuit. Rolul de arc este o posibilitate, fără confirmare muzicală.

Inventarul vizual brut este identic. Pe cele 15 pagini, citirile corecte disponibile în modelul de dovezi cresc de la 1.861 la 1.863 din 2.002 evenimente evaluabile fără steag. Cele 141 de omisiuni rămase includ 100 unde diferă numai numărul de grinzi. Zero excluderi suplimentare în modelul de dovezi. Diagnosticul cu sincronizare strictă rămâne separat și poate exclude citiri corecte.

### Două voci pe aceleași capete de notă

După etapa precedentă, `sh integral/pen-shared-voices.sh` caută două grupuri de tije care au aceleași capete în aceeași ordine. Dacă un contact terminal lipsește, modelul deschis cere un grup candidat preexistent, o singură tijă liberă la extremitate și două capete de traseu verificate în imagine, separate de o întrerupere. Legătura peste hârtie rămâne opțională. Nu apare în lista contactelor fizice.

În `*.shared.json`, solverul enumeră alegerile de incidență admisibile pentru două voci consecutive, sub ipoteza că nu intervin alte evenimente și nu sunt tuplete. Lucrează în timp local, de la primul atac comun. Impune aceeași poziție temporală pentru fiecare atac comun și lasă libere cele două momente de încheiere. Verificarea independentă compară 336 de atribuiri sintetice. Modelele de măsuri și alegerile anterioare rămân intacte.

Pe W-46, șase capete au fiecare câte două tije. Rezultă două grupuri de câte două, respectiv patru capete comune. Ambele au două soluții locale. Fiecare dintre cele 12 măști de tijă intersectează o singură mască de grindă din pereche. Un contact între tija 433 și grinda 526 rămâne separat prin hârtie în imagine, deși măștile adnotate se suprapun. Nu se impune o soluție pe baza adnotărilor.

Auditul istoric numără toate grinzile atașate unui cap pentru fiecare dintre tijele sale. Astfel, 9 din 32 de divergențe de tipul o grindă în model și două în referință apar la aceste capete comune. Scorul rămâne 1.863/2.002 în modelul de dovezi. Diagnosticul separat din `data/int-results/score-pen-shared-voices/voice-contacts.json` arată că dintre celelalte 23 de tije, 12 intersectează ambele măști de grindă, 5 doar una și 6 niciuna. Absența suprapunerii măștilor nu exclude o relație muzicală.

### Două trasee care se despart și se reunesc

După etapa precedentă, `sh integral/pen-double-track.sh` urmărește două ramuri distincte care separă o regiune de hârtie și se întâlnesc la o tijă. Într-un sens ajung împreună la vârful vecin. În celălalt trec printr-o pată comună, la care este incidentă încă o tijă, și ajung la două puncte ale aceleiași tije exterioare. Auditul întrerupe fiecare muchie a dovezii pe o copie. Interpretarea anterioară cu acord rămâne arhivată ca grup separat. Lectura nouă admite două soluții cu o singură grindă și una cu două, sincronizate la toate cele patru tije.

Pe W-47, referința confirmă cele opt legături ale grupului. Două existau deja. Grinda 451 era parțial localizată, iar 452 lipsea. Ambele trec acum criteriul de acoperire. Pe V1, 642 → 644 grinzi localizate, 17 ipoteze false, 1.702 → 1.708 legături pe trasee, 15 greșite și 39 neverificabile. O îmbinare tratată anterior ca un cap suplimentar coboară localizările false de la 243 la 242. Citirile disponibile cresc de la 1.863 la 1.867. Cele patru evenimente au acum în domeniu și numărul corect de grinzi. Ipotezele de durată rămân deschise.

### Ramuri secundare în interiorul grupului

După etapa precedentă, `sh integral/pen-inner-arm.sh` caută o ramură care se desprinde din tijă înaintea grinzii principale. O ramură liberă trebuie să rămână între brațele grinzii în ordinea portativului. O ramură care revine trebuie să se reunească cu grinda principală în jurul unei regiuni de hârtie. A doua ecuație de incidență leagă prezența ramurii de numărul de grinzi de pe tijă. Testele verifică toate combinațiile locale, inclusiv grinda secundară fără cea principală, care este respinsă.

Pe W-43, grinda 584 devine vizibilă în audit. Grinda 581 era deja acoperită de mostrele primarei, iar acum are propria legătură cu tija. Pe V1 rezultă 645/703 grinzi cu 17 false, 1.710 legături pe trasee, 15 greșite și 39 neverificabile. Modelul de dovezi păstrează 1.869 de citiri corecte disponibile. Cele 24 de scene sintetice specifice verifică și întreruperea cernelii, rotațiile, înclinările și absența continuării tijei. Cele 364 de scene de bază trec și cu cele două etape noi.

### Contact intermediar între două grinzi

După etapa precedentă, `sh integral/pen-beam-rungs.sh` verifică un segment care unește două grinzi între aceleași tije vecine. Fiecare vecină trebuie să închidă cu segmentul un ciclu distinct în jurul unei regiuni de hârtie. Traseele celor două cicluri au în comun doar segmentul. Dacă lipsește o muchie sau continuarea printr-o joncțiune, regula se abține. Cele 12 variante sintetice includ rotații și înclinări. Separat, cele 364 de scene de bază trec cu etapa activată.

Pe W-01, a doua grindă poate atinge și tija intermediară. Solverul păstrează posibilitatea ca aceeași grindă să lege numai vecinele. Pe 15 pagini sunt 1.711 legături confirmate după traseu (+1), 15 greșite și 39 neverificabile. Rămân 645/703 grinzi cu 17 false. Citirea de referință se găsește între opțiuni pentru 1.870/2.005 evenimente evaluabile. Din 12 tije la care ambele grinzi ating masca de referință și lipsea o a doua grindă în opțiuni, ultimele trei etape recuperează această opțiune pentru cinci. Duratele nu sunt încă demonstrate. Auditul temporal păstrează un conflict la 14.519 combinații.

### Steag cu traseu de la un capăt deschis la celălalt

După etapa precedentă, `sh integral/pen-flag-tail.sh` urmărește tija de la capătul dinspre capul de notă până la o ramură cu capăt liber. La intersecții cere o continuare unică și păstrează portativul. Un fragment care atinge o punte spre altă tijă rămâne neatribuit. Verificarea locală a ramurii singure propunea inclusiv o parte dintr-o grindă pe W-01. Cele 12 desene sintetice verifică și întreruperea continuării prin portativ și contactul cu o punte. Cele 364 de scene de bază trec.

Pe W-33, W-37 și W-48 se adaugă câte o asociere corectă. Pe cele 15 pagini rezultă 86/159 steaguri simple legate și 111 steaguri localizate în total, cu 92 de ipoteze false. Auditul întrerupe fiecare muchie a dovezii pe o copie și verifică păstrarea opțiunilor anterioare. Rămân 36 de steaguri simple fără legătura corectă deși capul și tija sunt legate. Variantele cu și fără steag rămân deschise.

### Steag care închide o regiune pe linia portativului

După etapa precedentă, `sh integral/pen-flag-eye.sh` urmărește două arce incidente la aceleași joncțiuni, cu hârtie între ele și continuări ale aceleiași linii de portativ la exterior. Traseul propus pornește dintr-un capăt liber, trece prin ambele joncțiuni și ajunge la o altă linie a portativului. Douăsprezece variante sintetice verifică rotații, înclinări, dispariția regiunii de hârtie, pierderea continuărilor și confuzia celor două linii. Cele 364 de scene de bază trec.

Pe W-48 apare încă o legătură corectă cu un steag simplu. Pe V1 sunt 87/159 asocieri simple și 112 steaguri localizate în total, cu 92 de ipoteze false. Auditul pe cele 15 pagini păstrează celelalte localizări, opțiunile anterioare și durata deschisă. Rămân 35 de cazuri cu cap și tijă legate și steag simplu nerezolvat. Persistă conflictul temporal pe W-21.

### Revalidarea steagurilor după schimbarea relațiilor

După etapa precedentă, `sh integral/pen-flag-incidence.sh` verifică din nou capătul de atașare și traseul prin grup. O ramură incidentă exclusiv la capătul dinspre capul notei contrazice orientarea curentă a tijei. Un traseu acoperit de grinda secundară se verifică împreună cu grinda comună și cu tija dintre cele două contacte. O pată comună trebuie să aibă cerneală conexă. Identificatorul comun al unei linii s-a dovedit insuficient, inclusiv la steaguri reale. Interpretarea anterioară se arhivează în semnal, iar durata rămâne deschisă.

Pe V1, ipotezele false de steag scad de la 92 la 87. Referința confirmă trei capete de note pe W-07 și W-43 și două grinzi pe W-01 și W-48. Rămân 112 steaguri localizate și 87/159 asocieri simple. Auditul verifică toate cele 15 pagini, păstrarea legăturilor anterioare corecte, opțiunile ritmice, vocile și întreruperea fiecărei muchii pe o copie. Cele 36 de variante locale și 364 de scene de bază trec. Modelul temporal păstrează un conflict. Rezultatul privește graful curent și depinde de orientarea și gruparea alese.

### Bară și notă concurente pe aceeași cerneală

După etapa precedentă, `sh integral/pen-bar-choice.sh` separă nota ipotetică de interpretarea în care bara deja propusă ocupă același drum. Verifică traseul simplu prin ambele capete ale tijei, ordinea intersecțiilor interioare și ramurile portativului. Evenimentul concurent se păstrează în fișierul de evenimente retrase și în semnal. Solverul semnalează intervalul deschis prin `bar-or-note`. Nu deduce o durată sau o limită de măsură sigură din această alegere.

Pe W-33, W-37, W-45 și W-48, patru bare recunoscute erau numărate și ca note. În lectura cu bare, pe V1 rămân 2.346 capete principale și 2.226 tije localizate după traseu. Localizările false scad de la 242 la 238 pentru capete și de la 221 la 217 pentru tije. Cele 112 steaguri regăsite se păstrează, cu 86 ipoteze false în loc de 87. Asocierile cap–tijă neverificabile scad de la 273 la 269.

Prima versiune pierdea un punct real pe W-37 odată cu nota falsă. Acum ambele pete afectate pe W-37 și W-48 rămân fără ancoră. Se păstrează toate cele 161 de puncte localizate și cele 17 ipoteze false. Referința atribuie punctul 152 pe W-37 capului 144, încă absent. Auditul verifică identitatea obiectelor, arhivarea evenimentelor, păstrarea vocilor și întreruperea fiecărei muchii a dovezii. Cele 12 variante sintetice și cele 364 de scene de bază trec.

### Contur gol între două linii și tijă separată

După etapa precedentă, `sh integral/pen-space-ring.sh` caută un ciclu care închide hârtie între două linii consecutive. Tija separată are o bifurcație terminală și traversează în ordine liniile precedente. Unicitatea asocierii se verifică în ambele sensuri. Un cap sau o bară între componente blochează asocierea. Un punct fără ancoră în același spațiu poate însoți nota până la următorul cap sau următoarea bară. Graful păstrează separarea fizică și ambele opțiuni pentru punct. Solverul lasă intervalul deschis.

Pe W-37 referința confirmă capul 144, tija 148 și punctul 152. Pe V1, 2.347/2.542 capete principale și 2.227/2.337 tije după traseu, cu 238 și respectiv 217 localizări false. Sunt 109/114 asocieri simple pentru capete goale și 1.871 de citiri disponibile în auditul de dovezi, cu zero excluderi ale opțiunilor corecte disponibile. Cele 161 de puncte localizate rămân aceleași. Auditul verifică păstrarea evenimentelor anterioare, proprietarul punctului în referință și întreruperea fiecărei muchii. Cele 12 variante sintetice și cele 364 de scene de bază trec.

### Două regiuni de hârtie despărțite de o linie suplimentară

După etapa precedentă, `sh integral/pen-ledger-ring.sh` urmărește trei drumuri între două joncțiuni. Două înconjoară hârtie, iar drumul comun continuă la exterior în ambele sensuri. La o pată comună verificarea folosește cerneala din pată. Tija traversează în ordine liniile de la marginea portativului, trece printr-o a doua linie suplimentară și ajunge la contur. Măsurarea liniilor folosește acum și lista identificatorilor regăsiți, cu criteriul de potrivire neschimbat.

Pe W-38 apar capetele 184 și 185, tijele 228 și 229 și cele patru linii suplimentare 573–576. Pe V1 rezultă 2.349 capete principale, 2.229 tije după traseu, 378 linii suplimentare și 111/114 asocieri simple pentru capete goale. Ipotezele false rămân la 238, 217 și respectiv 207. Pe cele 15 pagini sunt 1.873 de citiri corecte disponibile și zero excluderi ale acestora în modelul de dovezi.

Blocarea întregului interval în prima variantă elimina opt opțiuni pentru vocile existente. În versiunea păstrată, fiecare notă candidată poate fi lăsată neatribuită. Proiecția fără noile note reproduce toate opțiunile anterioare. Cu ambele note disponibile, o pereche suplimentară de portative admite o durată comună, 73/78 în modelul polifonic. Aceasta este compatibilitate condiționată. Sistemul complet de portative din acel interval încă nu are soluție comună. Auditul temporal păstrează un conflict pe W-21. Cele 12 variante sintetice și cele 364 de scene de bază trec.

### Contur închis printr-o pată comună

După etapa precedentă, `sh integral/pen-mass-ring.sh` urmărește două capete ale conturului în aceeași pată și verifică închiderea hârtiei cu cerneala petei. Pe W-46, două tije includeau porțiuni din contur. Reatribuirea păstrează relația inițială în istoric. Pe W-47 o ramură de la vârful tijei intră în contur. Pe V1 rezultă 2.350 capete principale cu 238 localizări false și 2.232 tije urmărite pe traseu cu 215 false. Se adaugă trei relații corecte. Auditul verifică întreruperea fiecărei muchii, conservarea opțiunilor anterioare, a vocilor și a celorlalte categorii. Cele 364 de scene și 12 variante sintetice trec.

`node integral/pen-single-audit.js --pen-mass-ring` separă localizarea de lectura ritmică. La cele 114 note simple cu cap gol există 114 legături cap–tijă, 109 fără capete, tije sau grinzi suplimentare, 73 cu umplere corectă fără alternativă, 104 cu opțiunea ritmică corectă și 51 cu varianta corectă unică în domeniul curent și structură simplă. La cele 469 de note simple cu cap plin sunt 446 legături, 430 structuri simple, 403 umpleri corecte fără alternativă, 418 cu opțiunea corectă și 318 cu varianta corectă unică și structură simplă. Unicitatea în domeniu depinde de inventarul curent. Durata rămâne neconfirmată.

### Contur exterior în jurul unei pete de cerneală

După etapa precedentă, `sh integral/pen-mass-fill.sh` caută un drum cu ambele capete pe pata de la baza tijei. Un drum care închide hârtie poate susține un cap gol. Când două regiuni au o porțiune comună de portativ, verificarea reunește descrierile echivalente ale conturului exterior. O linie de portativ singură nu justifică un cap gol. Varianta inițială cu cap plin rămâne disponibilă.

Pe W-07 și W-48 apar trei citiri corecte suplimentare, inclusiv una cu punct. Din 114 capete goale simple, 107 au acum citirea corectă între opțiuni. Numărul celor cu o singură lectură corectă în domeniu și structură simplă rămâne 51. Localizările și legăturile nu se modifică. Pe cele 15 pagini rezultă 1.879 de citiri disponibile în auditul de dovezi, 132 absente și zero excluderi ale celor disponibile. Auditul temporal enumeră 73 de vectori și 14.521 de combinații, cu un conflict rămas. Toate variantele de voci anterioare se păstrează. Cele 364 de scene și 12 variante sintetice trec.

### A doua tijă urmează conturul capului

După etapa precedentă, `sh integral/pen-rim-shaft.sh` verifică un cap cu două tije propuse. O tijă este cuprinsă complet în marginea unui contur împărțit de portativ în două regiuni de hârtie. A doua iese din pata comună. Prima interpretare rămâne arhivată, inclusiv evenimentul ei ritmic. Umplerea admite ambele variante.

Pe W-46 și W-48 dispar două tije false, de la 215 la 213 pe V1. Cele 2.232 tije localizate rămân, la fel și toate relațiile corecte. La capetele goale simple, 111/114 structuri sunt simple și 109/114 au lectura ritmică corectă în domeniu. Sunt 1.881 de citiri disponibile în auditul general de dovezi cu zero excluderi dintre cele disponibile. Identitatea vocilor se verifică prin referințele și alegerile variabilelor după renumerotare. Cele 364 de scene și cele 12 variante sintetice trec.

### Două regiuni de hârtie și o tijă exterioară

După etapa precedentă, `sh integral/pen-twin-face.sh` urmărește trei căi între două joncțiuni. Două regiuni adiacente susțin împreună lectura de cap gol. Se verifică separat capătul tijei și traseul care continuă în afara conturului. Interpretările de umplere rămân condiționale.

Pe W-40 și W-46 apar trei lecturi suplimentare. Pe V1, 2.233 de tije sunt localizate, cu 212 false. Se păstrează relațiile corecte precedente. Din 114 capete goale simple, 111 au lectura ritmică corectă între opțiuni. Auditul general găsește 1.884 de citiri disponibile, 128 absente și zero excluderi dintre cele disponibile. Rămâne un conflict temporal. Trec 364 de scene și 12 variante sintetice.

### Punct separat sau prins în contur

După etapa precedentă, `sh integral/pen-ring-dot.sh` verifică trei suporturi posibile pentru un punct de prelungire. O ramură bifurcată continuă marginea capului, o pată comună are un lob exterior sau o pată izolată urmează conturul împărțit de o linie suplimentară. Ordinea se verifică în raport cu portativul. Fiecare suport admite și citirea fără punct.

Pe cele 15 pagini apar trei propuneri pe W-46. Fiecare punct cade în masca exactă a punctului adnotat la capul corespunzător. Eliminarea martorilor din copia imaginii anulează propunerea. Evaluatorul standard numără doar pete separate și crește de la 161 la 162, cu aceleași 17 false. Auditul general de dovezi trece de la 1.884 la 1.886 citiri disponibile, 126 absente și zero excluderi dintre cele disponibile. Rămâne un conflict temporal. Trec 364 de scene și 12 variante sintetice.

Citirea corectă apare pentru toate cele 114 note simple cu cap gol. Doar 51 au o singură lectură și structură simplă. Dintre cele 63 cu alternative, 34 diferă numai prin umplere, 20 numai prin punct, 6 prin ambele, una implică și o grindă iar două permit neatribuirea. Trei structuri au încă legături suplimentare. Acoperirea domeniilor locale nu demonstrează o soluție globală.

### Audit pentru două optimi și pentru steaguri

`node integral/pen-eighth-audit.js --pen-ring-dot` compară separat relațiile prezente, structura fără legături suplimentare, disponibilitatea lecturii fiecărei note și unicitatea ei locală. Nu verifică simultaneitatea opțiunilor în soluția unei pagini. În V1 sunt incluse perechile cu o singură grindă comună și câte un cap plin pe fiecare tijă. Nu se impune o direcție a grinzii.

| Grup | Relații prezente | Structură exactă | Lecturi disponibile cu relații prezente | Structură exactă și lecturi unice |
|---|---:|---:|---:|---:|
| Două optimi | 106/106 | 104/106 | 106/106 | 86/106 |
| Optime cu steag | 87/159 | 87/159 | 82/159 | 0/159 |

Dintre cele cinci steaguri legate fără lectura corectă, două nu au opțiunea punctului. În celelalte trei, o citire de cap gol exclude steagul din domeniul ritmic. Un steag ambiguu nu justifică singur schimbarea umplerii capului.

### Steag și gol interior în aceeași ipoteză ritmică

După etapa precedentă, `sh integral/pen-flag-pocket.sh` verifică dacă fiecare regiune albă din pata capului este conexă prin laturi și înconjurată de aceeași cerneală. Dacă există și o ipoteză de steag pe aceeași tijă, solverul poate revizui umplerea doar pe ramura în care acceptă steagul. Opțiunea revizuită indică explicit capul în câmpul `revise`. Lectura veche se păstrează, iar durata rămâne neafirmată.

Pe toate cele 15 pagini, trei cazuri (W-21 și W-48) au acum lectura de optime corectă între opțiuni. Din 159 de optimi cu steag, 87 au structura legată și 85 au lectura corectă disponibilă, față de 82. Niciuna nu este încă unică. Auditul general de 1.886 citiri disponibile exclude prin definiție notele cu steag. Auditul separat verifică identitatea steagului, a capului și a tijei, numărul punctelor și dispariția ipotezei la umplerea unui pixel al golului. Se păstrează toate opțiunile anterioare, rezultatele de localizare și conflictul temporal preexistent. Trec 18 teste de buzunare de hârtie și 364 de scene.

### Punct traversat de portativ

După etapa precedentă, `sh integral/pen-row-dot.sh` urmărește linia care separă un cap de capătul desprins al tijei unei note cu steag propus. Linia intră și iese din pata următoare, iar muchia de intrare acoperă în ordinea portativului poziția capătului tijei. În lipsa acestei ultime verificări, pe W-21 motorul atribuia greșit capul unei note ulterioare drept punct. Varianta a fost respinsă.

Rezultatul pe V1 este un punct suplimentar verificat în masca adnotată și la proprietarul corect, 163 în loc de 162, cu aceleași 17 false. Dintre cele 87 optimi cu steag legate corect, 86 au lectura corectă disponibilă. Niciuna nu are o lectură unică. Testele acoperă 12 transformări cu martori negativi și 364 de scene. Opțiunile anterioare se păstrează. Rezultatul temporal rămâne la 73 de vectori, 14.521 de combinații și un conflict.

În ultimul caz legat fără lectura corectă pe W-21, punctul adnotat traversează linia portativului, dar graful oferă doar o muchie continuă între două contacte. Nu există nod de punct sau pată distinctă acolo. Geometria originală este încă disponibilă. Adnotarea nu intră în detector.

### O singură ramură prin portativ

După etapa precedentă, `sh integral/pen-flag-chain.sh` urmărește toate muchiile atribuite steagului din pata de la extremitatea tijei până la un capăt liber. La intersecție, celelalte două muchii trebuie să continue aceeași linie de portativ. Se verifică traseul în imaginea originală. Un singur traseu susține o citire cu un steag. Nivelul precedent rămâne în domeniul solverului.

Pe W-21 și W-38 apar două corecții de nivel. Pe V1 cresc de la 101 la 103 steagurile cu nivel corect, cu 112 localizări și 86 false ca înainte. Dintre 159 de optimi cu steag, 89 au structura corectă și 88 au citirea corectă disponibilă. Niciuna nu este încă unică. Se păstrează opțiunile ritmice și de voci anterioare, cu același conflict temporal. Trec 364 de scene și 12 transformări cu martori negativi.

### Ciclu între tijă, ramură și linia de portativ

După etapa precedentă, `sh integral/pen-flag-cell.sh` caută o tijă și o ramură care intră în aceeași pată și se întâlnesc cu aceeași linie de portativ. Linia continuă prin ambele intersecții. O altă intrare în pată fără o ieșire corespunzătoare pe portativ invalidează propunerea. Acest control a respins o șaisprezecime pe care prima variantă o interpreta drept optime. Durata rămâne deschisă.

Pe W-37 și W-45 apar două steaguri suplimentare, verificate inclusiv prin legăturile cu tija și capul. În total pe V1 sunt 114 steaguri localizate și 86 false. 105 au nivelul corect. Din 159 de optimi cu steag, 91 au structura corectă, 90 au citirea corectă disponibilă, zero au lectura unică. Dintre cele 68 incomplete, la 31 lipsește legătura corectă cu steagul, la 30 lipsesc capul și tija, la 5 capul și la 2 tija. Se păstrează opțiunile anterioare și un conflict temporal. Trec 364 de scene și 12 transformări cu martori negativi.

### Steag cu traseu comun pe portativ

După etapa precedentă, `sh integral/pen-flag-shared-row.sh` urmărește o bifurcație de pe aceeași linie cu extremitatea tijei. Ramura trebuie să se termine liber și să fie susținută de trasee de cerneală neatribuite. O altă tijă interpusă în ordinea scrisului exclude legătura. Prima variantă localiza două steaguri pe tije greșite. Am respins-o și am verificat explicit proprietarii.

Pe W-21 și W-48 sunt două legături noi. Pe toate cele 15 pagini se localizează 116 steaguri cu aceleași 86 false. 107 au nivelul corect. Din 159 de optimi cu steag, 93 au structura corectă și 92 au citirea corectă disponibilă. Niciuna nu are o lectură unică. Se păstrează domeniile anterioare și conflictul temporal. Trec 364 de scene și 24 de transformări cu martori negativi.

### Două traversări ale aceluiași rând

După etapa precedentă, `sh integral/pen-flag-row-loop.sh` urmărește două trăsături neatribuite de la capătul tijei până la o extremitate liberă. Ele trebuie să formeze o cale simplă care traversează aceeași linie de portativ de două ori. Arcul dintre traversări și linia de portativ trebuie să delimiteze hârtie. Ștergerea fiecărui segment pe rând într-o copie a imaginii invalidează propunerea.

Pe W-48 apare încă o legătură verificată. Pe V1 sunt 117 steaguri localizate și 86 false. 108 au nivelul corect. Din 159 de optimi cu steag, 94 au structura corectă, 93 au citirea corectă disponibilă și zero au citirea unică. Auditul `onlyFlagChoice` identifică 59 de note la care singura diferență muzicală locală este acceptarea steagului. Acest număr descrie opțiunile din model, fără a impune o lectură. Trec 364 de scene și 12 transformări cu martori negativi. Se păstrează opțiunile ritmice și de voci și un conflict temporal.

### Continuitatea barelor între portative și efectul asupra timpului

După etapa precedentă, `sh integral/pen-bar-reach.sh` urmărește o bară comună din rândul exterior al unui portativ până la rândurile interioare ale vecinului. Verifică ordinea, continuarea traseului la joncțiuni și cerneala originală pe întregul drum. Pe V1, patru incidențe noi apar pe W-21, W-27 și W-46. În audit, toate segmentele fiecărui drum se suprapun cu aceeași mască de bară adnotată și contactele ajung în portativul corespunzător. Sunt bare deja detectate. Trec 364 de scene și 12 transformări, inclusiv încercări cu rânduri inversate sau cerneală întreruptă.

Pe W-21 lipsea o legătură cu ultimul portativ. Intervalul lung suprapus peste două măsuri este acum împărțit la aceeași bară, cu ultimul portativ inclus în ambele măsuri. Toate cele șapte lanțuri de intervale compatibile local au soluții, față de șase anterior. Pe W-27 rămân două sisteme incompatibile local în afara acestor lanțuri. Auditul independent enumeră opțiunile fiecărei componente legate prin variabile comune după fixarea timpilor și înmulțește exact numerele de soluții independente. Rezultă 81 de vectori și 69.558.457 de combinații de opțiuni pentru toate lanțurile, însumate. Fiecare opțiune păstrează o partiție martor. Nu sunt 69 de milioane de partituri reconstruite.

Fișierele `.time-support.json` păstrează referințe la soluții pentru fiecare alegere admisă de lanț. Dintre 2.506 evenimente, 2.207 sunt în afara lanțurilor, 91 au durate diferite și 208 au durată fixă sub ipotezele modelului. Cele 59 de note cu ambiguitate doar de steag se împart în 50 în afară și 9 cu ambele variante admise. Toate domeniile independente de sincronizare se păstrează. Nicio durată nouă nu se afirmă.

`time-support-audit.json` verifică separat notele simple cu o singură tijă, inițial ambigue, care aveau deja lectura corectă și primesc o durată fixă în acest model. Din șapte, cinci sunt compatibile cu adnotările. La W-21 lipsesc două capete pline și apar două localizări fără corespondent. La W-38 lipsesc două pauze, una de pătrime și una de doime. Ambele erori ar transforma o pătrime în doime. O durată fixă sub ipoteza inventarului complet nu demonstrează că inventarul este complet.

### Pauze sprijinite pe rând și pauze cu ramificație

După etapa precedentă, `sh integral/pen-rest-row.sh` caută o pată de cerneală cu trasee interne sau lobi separați, deasupra celor două contacte ale rândului central. O ipoteză distinctă urmărește o ramură care împarte o porțiune de portativ, are un capăt liber între rânduri și traversează rândul central. Am respins varianta care accepta orice pată deasupra rândului central. Confunda trei puncte și trei capete cu pauze.

Pe cele 15 pagini apar zece pauze de doime și una de pătrime pe W-38 și W-48. Toate cele 11 propuneri se suprapun majoritar cu masca clasei corecte pe portativul corect și au referințe distincte. Fiecare are și opțiunea de neatribuire. Solverul reprezintă două unități de pătrime pentru o pauză de doime, inclusiv când nu există segmente interne. Domeniile anterioare de incidență și duratele temporale posibile se păstrează. Rezultatele pentru notele simple, optimi și perechi sunt identice. Trec 364 de scene și 12 transformări cu martori negativi.

Pe W-38, între barele 2 și 5, există acum o soluție comună de patru unități de pătrime pe cinci portative, cu o voce pe fiecare. Pe portativul cu indicele 6 apar împreună pauza de doime, pauza de pătrime și nota de pătrime. Pe portativul cu indicele 2 s-a adăugat și pauza de doime lipsă. Varianta de două unități este încă posibilă. Durata notei nu mai este restrânsă eronat la doime. Ambiguitatea rămâne explicită. La nivelul V1 sunt 93 de vectori temporali și 69.559.081 de combinații, fără conflicte între intervalele compatibile local. Pe W-21 rămâne o restrângere condițională eronată, neafirmată.

### Profilul paginii și cereri ritmice de reverificare

După etapa precedentă, `sh integral/pen-page-profile.sh` folosește profilul extras pe aceeași pagină și modelul de incidență al primei treceri. Exemplele nu se transferă între pagini. Profilul înregistrează cerneala sprijinită pe rândul central, cu contacte de ambele părți în ordinea scrisului și corpul în spațiul de deasupra. A doua trecere cere un exemplu de pauză de doime pe alt portativ între aceleași bare, o interpretare compatibilă a exemplului și un deficit de două unități de pătrime. Păstrează și ipoteza de cerneală neatribuită.

`score-feedback.js` însumează durate întregi pe componente de incidență și păstrează o atribuire martor pentru fiecare total. Acceptă un metru explicit sau o voce de referință independentă. Intervalele cu variabile comune necesită rezolvare comună. Cererile rezultate sunt condiționale pe o voce completă și pe inventarul propus. O sumă deja realizabilă nu declanșează o cerere pentru același total. În V1 nu se presupune metru.

`pen-meter-review.js` expune separat `review(input, image, model, {meter,staff,lo,hi})` pentru un interval cu metru cunoscut. Pentru un deficit de o pătrime, caută din nou în graf un cap plin legat de o tijă liberă, după exemplele de pe portativ. Returnează candidați fără să atribuie automat durate. În patru rotații, testul cu 4/4 regăsește a patra notă când lipsește doar atribuirea inițială și nu adaugă nimic când lipsește și cerneala. Cu două pătrimi și o posibilă doime, nu solicită o notă suplimentară. Acest test sintetic nu reprezintă o recuperare de note măsurată pe manuscrise.

În cele 15 pagini V1 apar trei pauze de doime suplimentare, toate pe W-38. Fiecare corespunde unei măști distincte pe portativul corect. Cele trei intervale au încă probleme de atribuire, înregistrate în câmpul `open`. Opțiunile temporale anterioare se păstrează, cu 93 de vectori și 69.559.081 de combinații. Auditul verifică ecuațiile din fiecare martor și retrage pe rând exemplele de pe pagină, opțiunile ritmice de referință și cerneala candidatului. Trec 364 de scene și cele opt probe de reverificare a măsurii.

### Profilul local al grupului și controlul pe portative

După etapa de profilare a paginii, rulează `sh integral/pen-beam-profile.sh`. Prima trecere oferă exemple din grupul cu grindă comună. A doua reexaminează un semn traversat de rând și o oprire la liniile suplimentare. Poziția relativă și ordinea restrâng căutarea. Pot varia în scrisul aceluiași autor, deci nu dovedesc identitatea. Varianta anterioară rămâne în istoricul semnalului. Poziția muzicală și durata rămân deschise.

Pe 15 pagini V1, verificarea pe măști și trasee trece de la 2350 la 2352 de capete principale din 2542, de la 238 la 236 localizări false, de la 2334 la 2336 de legături cap–tijă corecte și de la 163 la 164 de puncte găsite. Rămân o legătură eronată și 17 puncte false. Auditul verifică toate potrivirile vechi și retrage pe rând grinda comună ori cerneala propusă.

Pe W-21, tija internă 128 continuă până la o grindă. Un al doilea traseu formează un ciclu cu rândul. Ambele ramuri intersectează măști de grinzi distincte în audit. Numărul doi intră în alternative. Ambele contacte rămân neatribuite în graful strict. Pentru prima dată în această comparație, toate cele șase evenimente de pe portativul cu indicele 1 au simultan opțiunile de umplere, puncte și grinzi din referință într-o singură voce de 64 de unități (16 pentru o pătrime). Indicele 4 din același sistem nu admite 64. De verificat steagurile tijelor interne 41, 150, 156 și 158, precum și inventarul complet al vocii.

Sincronizarea condiționată favorizează încă o doime greșită la tija 179. Cele două variante de calcul condiționat care pot examina noua lectură a tijei 128 o exclud amândouă. Numărul de excluderi condiționate însumate crește de la 35 la 37. Stratul de dovezi conservă toate cele 1889 de lecturi de referință disponibile în domeniul verificat de `score-evidence-audit.js`, cu zero excluderi finale. Auditul nu acoperă orice semn, în special steagurile. Nicio sumă condiționată nu autorizează emiterea unei durate certe.

### De la sistem la tijă, cap și semne

Ultimele trei comenzi din `sh integral/pen-beam-profile.sh` construiesc și verifică fișierul `*.note-context.json` pentru fiecare pagină. `intervals` listează sumele admise de toate portativele unui interval cu excepția unuia. Sunt solicitări condiționate de inventarul curent. Mai multe sume pot declanșa cereri incompatibile. `events` indică tijele și ce trebuie reexaminat. `graph` oferă legăturile în ambele sensuri, inclusiv acordurile, capetele fără tijă și conflictele. Relația reciprocă înseamnă acord între trei reprezentări interne ale aceleiași observații. Nu validează singură observația.

Pe V1 apar 124 de cereri. Pentru W-21 între barele interne 3 și 0, suma de 64 trimite motorul la portativul cu indicele 4 și tijele 41, 150, 155, 156, 158. Totalul nu demonstrează metrul și nici prezența unei note suplimentare. Dintre cele 2459 de tije candidate, 34 cer un cap și 169 au mai multe capete. La nivel de perechi interne se verifică 2348 de legături, una este greșită și 262 nu au ambele extremități verificabile. Mai multe perechi interne pot reprezenta aceeași legătură adnotată. Evaluatorul standard numără 2336 de relații distincte recuperate.

Un semn anterior poate aparține armurii. Prima căutare după ordine găsește 72 de asocieri noi compatibile, 75 incompatibile și 13 neconcludente. Prioritatea folosește un eveniment anterior în măsură, o bară precedentă sau un grup anterior cu grindă, plus un singur cap compatibil cu spațiile ocupate de semn. În acest subset, 41 de perechi corespund, una rămâne neverificabilă. Pentru traseele izolate aflate în afara portativului, cu un singur cap candidat în deschiderea traseului, 28 corespund și 20 rămân neverificabile. Pentru punctele existente ordonate după cap, 144 corespund și 19 sunt neverificabile. Verificarea cere suprapunere cu o singură mască din familia relevantă și relația de referință cu acel cap. Nu verifică forma exactă a alterației. O asociere neverificabilă poate fi o eroare. Toate propunerile rămân neatribuite. Nicio durată, înălțime sau muchie din intrare nu se schimbă.

Testele sintetice acoperă patru orientări, o linie separată, doi proprietari posibili, o bară interpusă, un punct înaintea capului, o legătură inconsistentă și retragerea cererii când portativele vecine nu mai susțin aceeași sumă.

### Steaguri pe rând și de o parte și de alta a unei rupturi

După etapa precedentă, `sh integral/pen-flag-review.sh` caută pe toate paginile bucle cu ieșire liberă, întoarceri prin rând și ramuri imbricate. Păstrează lectura fără steag și distinge contactul printr-o regiune de cerneală de asocierea peste un gol. În V1 apar patru steaguri suplimentare, toate pe W-21. Numărul regăsit trece de la 117 la 121, cu 86 de localizări false neschimbate. Nivelurile corecte trec de la 108 la 113 prin corectarea suplimentară a unei ramuri interioare. Auditul verifică mască, cap, tijă, nivel, eliminarea cernelii de sprijin și păstrarea domeniilor anterioare.

Sincronizarea permite acum și pătrimea corectă la tija 179. Pe portativul cu indicele 4 între barele 3 și 0 există 14 variante locale de 64 de unități. Inventarul celor cinci evenimente este însă incomplet. Referința arată și o șaisprezecime și o pauză de optime lipsă. Egalitatea singură nu validează nicio variantă.

### Evenimente lipsă și întrebări care disting lecturile

După etapa steagurilor, `sh integral/pen-row-events.sh` adaugă ipoteze pentru o tijă care traversează un rând cu două ramuri succesive și pentru o pauză cu bifurcație și traseu comun cu portativul. Păstrează opțiunea de zero unități pentru cerneala neatribuită. Legătura cap–tijă peste gol rămâne ipotetică. Referința intră numai în audit.

Pe cele 15 pagini, capetele principale trec de la 2352 la 2353, tijele de la 2233 la 2234, legăturile recuperate de la 2336 la 2337 și steagurile de la 121 la 123. Sunt neschimbate cele 236 de localizări false de capete, 212 de tije, 86 de steaguri și o legătură greșită. Toate segmentele pauzei intersectează aceeași mască de pauză de optime. Auditul verifică retragerea propunerilor dacă se șterge sprijinul într-o copie și păstrarea domeniilor anterioare.

În `*.ordered.json`, ordinea unei singure voci este calculată pe intervale disjuncte în cadrul portativului. O suprapunere lasă ordinea deschisă. Pentru același inventar și aceeași sumă, `questions` enumeră seturile minime de proprietăți care separă toate opțiunile. `witnesses` dă, în ordinea opțiunilor, seturile minime de răspunsuri suficiente pentru a distinge fiecare lectură în acel grup. O listă goală de martori înseamnă că proprietățile nu separă lectura. Un martor vid este suficient pentru o singură opțiune. Verificarea exhaustivă compară ambele funcții cu enumerarea directă pe toate cele 255 de submulțimi nevide ale cubului binar cu trei proprietăți.

Pe W-21 între barele 3 și 0, portativul cu indicele 4 are 123 de variante monofonice susținute de sincronizare. Dintre ele, 56 însumează 64 de unități, iar nouă includ toate cele șapte evenimente. Numai una corespunde tuturor semnelor ritmice din referință. Este susținută în opt variante de sincronizare. Ordinea verificată este optime cu punct, șaisprezecime, optime cu punct, șaisprezecime, pătrime, pauză de optime, optime. Momentele de intrare sunt 0, 12, 16, 28, 32, 48, 56 la 16 unități pe pătrime. În grupul de nouă, perechea de puncte la tijele 158 și 41 este martorul minim unic al lecturii corecte. Auditul confirmă separat fiecare punct în masca legată de capul respectiv. Motorul nu presupune că suma, inventarul, vocea sau interpretarea punctelor sunt demonstrate. Înălțimile și partitura completă rămân de rezolvat.

### Reatribuire la capătul unei grinzi și verificarea simultană a vocilor

După etapa precedentă, `sh integral/pen-beam-end.sh` produce o interpretare alternativă și păstrează rezultatele etapei `pen-row-events`. Pe W-21, o buclă de la capătul grinzii fusese citită drept cap gol. O parte din semnul aflat înaintea capului real fusese citită drept tijă. Noua interpretare leagă capul real de tija care ajunge la grindă. Arhivează în semnale observațiile concurente și în `*.retired.json` opțiunile ritmice anterioare. Asocierea peste gol rămâne ipotetică. Referința confirmă că traseele semnului aparțin unei alterații legate de cap. Motorul nu emite o modificare de înălțime.

Grinda secundară este permisă numai împreună cu principala. Tija intermediară admite și omiterea contactului peste gol. Alte două citiri pe portativul cu indicele 3 sunt pauza de optime cu trei contacte succesive și cerneala neatribuită. În audit, toate cele patru segmente ale pauzei intersectează masca aceleiași pauze. Testele sintetice acoperă patru orientări cu trei deformări, retragerea buclelor, inversarea rândurilor și alternativele de incidență.

Pe cele 15 pagini V1 apar două grinzi suplimentare, de la 645 la 647, și patru relații tijă–grindă în plus, de la 1711 la 1715. Rămân 17 grinzi false și 15 relații tijă–grindă greșite. Legăturile cap–tijă recuperate cresc de la 2337 la 2338, cu o eroare existentă. Localizările false scad de la 236 la 235 pentru capete, de la 212 la 211 pentru tije și de la 86 la 84 pentru steaguri. Potrivirile anterioare cu referința se păstrează. Totalul excluderilor condiționate din cele trei modele scade de la 37 la 33. Modelul strict izolat crește de la 23 la 25, inclusiv tijele 128 și 179 din W-21. Auditul stratului de dovezi conservă toate cele 1891 de lecturi disponibile în domeniul său. Testul nu acoperă orice semn sau inventar.

Verificarea `*.sequence-check.json` compară inventarul adnotat al unui interval, ordinea, legăturile cap–tijă, umplerea, punctele, numerele de grinzi și nivelurile steagurilor. Acoperă variante monofonice cu câte un cap pe eveniment și pauze identificabile prin măști. O potrivire indică existența unei variante compatibile, fără a stabili unicitatea, metrul, tonalitatea sau înălțimea. Pe V1 numărul de intervale de portativ cu cel puțin o astfel de lectură crește de la 23 la 24. Pe W-21 între barele 3 și 0, portativele cu indicii 1, 2 și 4 au simultan lecturile corecte în opt soluții temporale ale lanțului. Portativele 3 și 5 nu au încă o lectură completă. Portativele cu proprietari nerezolvați pot lipsi din sistemul condiționat. Referința intervine exclusiv în audit.

### Perechi de steaguri și acordul ritmic pe cinci portative

După etapa precedentă, `sh integral/pen-flag-pair.sh` urmărește ramuri consecutive pe rând, bucle care revin la tijă și ramuri de pe rânduri vecine. Istoricul păstrează atribuirea anterioară atunci când o porțiune dintr-un bemol sau un steag a fost citită drept tijă. Nota cu cap separat poate rămâne neatribuită. Pentru proba de pe W-21 se păstrează și alternativele ritmice ale tijelor reexaminate.

Pe V1 se recuperează două capete, trei tije, trei legături cap–tijă și nouă steaguri, toate verificate individual. Dispar o localizare falsă de cap și două de tijă. Numărul de intervale de portativ cu cel puțin o secvență monofonică ritmică potrivită crește de la 24 la 26. Între barele 3 și 0 de pe W-21, portativele cu indicii 1–5 admit concomitent lecturile de referință în opt soluții temporale. Portativul cu indicele 0 rămâne în afara sincronizării în această etapă din cauza unei tije fără cap. Cele 28 de excluderi condiționate însumate pe modele sunt protejate de stratul de dovezi, cu zero excluderi din cele 1891 de lecturi disponibile în domeniul respectiv.

### Grupuri cu cap lipsă și citire ritmică simultană

După etapa perechilor de steaguri, `sh integral/pen-group-review.sh` caută un cap în intervalul dintre două tije ancorate într-un grup, o ramură izolată între tijele unei perechi și o pauză bifurcată cu două traversări. Pe V1, față de etapa precedentă, se recuperează un cap, o legătură cap–tijă, un punct, două pauze de optime și o grindă secundară cu legătura ei. Numărul de intervale de portativ cu cel puțin o secvență monofonică ritmică potrivită crește de la 26 la 27. Varianta cu cap și ramura peste gol sunt ipoteze explicite. Rezultatul anterior rămâne separat.

[Raportul ritmic V1](ritm-v1.md) include ordinea celor 40 de evenimente de pe W‑21 și ambele contraexemple din auditul tuturor lecturilor unice. Ipoteza că toate nivelurile propuse sunt reale este o încercare de verificare. Rezultatul este condiționat și nu înlocuiește domeniile de soluții ale grafului.

### Pauze de pătrime și ramuri peste bară

[Revizuirea celor două contraexemple](ritm-v1.md#revizuirea-celor-două-contraexemple) descrie cele două scenarii de sincronizare și auditul pe V1. Comanda `sh integral/pen-quarter-fork.sh` folosește rezultatele etapei `pen-group-review`.

### Traseul tijei și acorduri

[Auditul traseelor și al celor două reverificări](ritm-v1.md#traseul-până-la-cap-și-verificarea-acordurilor) folosește `sh integral/pen-port-path.sh` după `pen-quarter-fork`.

### Compatibilitate temporală și steaguri

[Verificarea simultană pe V1](ritm-v1.md#compatibilitatea-temporală-a-lecturilor) include ipoteza de antet, acordurile, ecuațiile de intrare și contradicțiile celor opt intervale rămase. Rulează `sh integral/pen-flag-triangle.sh` după `pen-port-path`.

### Steaguri și acorduri concurente

[Raportul traseelor comune și al verificării parțiale](ritm-v1.md#revizuirea-steagurilor-care-se-întorc-prin-portativ) descrie cele două grafuri concurente și controlul pe toate cele 15 pagini V1. După `pen-flag-triangle`, rulează `sh integral/pen-flag-return-row.sh` și `sh integral/pen-row-arc.sh`.

### Șapte portative sincronizate pe W‑21

[Trasee, variante concurente și auditul celor 43 de evenimente](ritm-v1.md#w21-intervalul-2--1-pe-toate-cele-șapte-portative). După `pen-row-arc`, rulează în ordine `sh integral/pen-gap-return.sh`, `sh integral/pen-group-arm.sh` și `sh integral/pen-beam-seat.sh`.

### Tije, steaguri și pauze cu cerneală comună

[Rezultate pe V1 și verificarea diferențelor ritmice](ritm-v1.md#de-la-interval-la-tijă-și-la-cerneala-comună)

### Capete goale traversate de o linie de portativ

În `processPage(...).paperRow`, fiecare propunere păstrează capul, linia,
regiunile de hârtie și muchiile comune. Poziția zero este prima linie,
iar unitatea este un pas de portativ în jos. În [atelier](live/README.md),
butonul **Vezi capetele traversate de linii** apare când există propuneri.
Porțiunea de cerneală folosită e marcată cu galben.

Două regiuni închise pot avea o margine comună chiar dacă una este spațiul
dintre portative. În prima probă, alegerea primei perechi a dat 35 de
poziții corecte, 22 greșite și 7 fără referință directă. Am respins regula.
Acum ambele regiuni trebuie să fie incidente exclusiv aceleiași linii
din întreaga pagină și să se afle de părți opuse. Recontrolăm închiderea
în imaginea originală și cerneala muchiei comune. Dacă punctul capului
cade pe muchie, cerem o singură muchie comună la acel punct și exact
două regiuni candidate incidente. Nu folosim distanțe, orientări sau grosimi.

Pe cele 15 pagini V1, dintre 2.002 capete cu referință directă de poziție
și portativ asociat strict, pozițiile unice verificate cresc de la 239 la
277. Din 38 de propuneri noi, 34 restrâng variante existente și 4 adaugă
o poziție anterior absentă. Șase au punctul pe muchie. Nicio propunere
nouă fără referință sau incompatibilă cu poziția adnotată. Deschiderea
conturului retrage toate cele 38 de propuneri. Din 85 de perechi de capete
din acorduri, 76 au două referințe directe. Patru intervale se restrâng,
iar numărul intervalelor unice verificate crește de la 3 la 4.

**Limite.** Presupunem că regiunile aparțin aceluiași cap gol, deja
localizat. Într-un caz mai multe regiuni partenere indică aceeași linie.
Apartenența exactă rămâne ambiguă. O incidență lipsă în graf sau un semn
vecin poate invalida ipoteza pe alt manuscris. Păstrăm propunerile separat
de observațiile inițiale și de partitura reconstruită. Poziția nu stabilește
singură înălțimea sonoră, alterația sau durata. V1 a fost folosit și pentru
explorarea regulii. Cifrele nu reprezintă o validare pe autori noi.

Verificări reproductibile din rădăcina proiectului, cu rezultatele V1 locale
pentru `integral-chord-contacts` și `score-pen-row-contact` deja generate

- `node integral/paper-row-test.js` verifică rotații, reflexii, contradicții și deschideri de contur.
- `node integral/paper-row-audit.js` verifică pozițiile și intervalele față de adnotări.
- `node integral/page-engine-audit.js` reia etapele de la `ledger-fragments` și compară graful, partitura, propunerile și imaginea.

### Capete pline și incidența cu traseul liniei

`processPage(...).coreRow` păstrează o ipoteză separată de poziție pentru
capetele pline. Observația de intrare leagă un singur rând al portativului
de o masă de cerneală. Verificăm dacă masa are lobi de o parte și de alta
a rândului și dacă o componentă conexă din eșantioanele aceleiași linii
conține punctul atribuit capului și continuă de ambele părți ale acestuia
în ordinea de citire. Verificăm apartenența la masa originală și cerneala
pixelilor. Coordonatele se referă la rasterul primit. Nu ajustăm imaginea.

Pe cele 15 pagini V1, în rândul capetelor pline cu alternative și o singură
observație de contact, am testat următoarele ipoteze cumulative.

| Observație | Poziție corectă | Poziție greșită | Fără referință directă |
| --- | ---: | ---: | ---: |
| Contact cu linia | 462 | 237 | 19 |
| Și lobi pe ambele părți | 114 | 10 | 0 |
| Și traseu conex prin punctul atribuit capului | 19 | 0 | 0 |

Primele două nu autorizează singure restrângerea variantelor. Cele 19
poziții adăugate au referință directă, iar întreruperea cernelei la punctul
comun retrage toate cele 19 propuneri. Împreună cu rezultatele anterioare
se obțin 296 de poziții unice verificate dintre 2.002 comparabile. Cele
85 de perechi de acord își păstrează intervalele anterioare.

**Limite.** Un cap deformat poate avea punctul reprezentativ deplasat.
Absența incidenței nu respinge poziția pe linie. Incidența este condiționată
de identificarea capului și a traseului corect. Un contact cu o tijă sau
un alt semn poate deplasa centrul masei. Nicio poziție nu se transferă
automat în partitura finală. Aceleași pagini V1 au servit pentru explorare
și verificare.

- `node integral/core-row-test.js` verifică rotațiile, reflexiile, întreruperile
  de traseu, lobii pe aceeași parte și contradicțiile de poziție.
- `node integral/paper-row-audit.js --core` reproduce tabelul și verifică
  pozițiile și intervalele față de referință.

### Ordinea celor două contacte ale liniei cu un cap plin

Dintre cele 105 capete cu lobi de ambele părți pentru care punctul
reprezentativ nu a furnizat un traseu conex prin linie, `row-ports.js`
adaugă 36 de poziții condiționate pe 11 dintre cele 15 pagini V1.
Toate 36 coincid cu referința. Rămân 69 de cazuri în această categorie.
În 59 dintre ele adnotarea indică linia și în 10 indică un spațiu.
Atribuirea automată pe baza simplului contact ar greși în toate cele 10.

Se verifică o singură pereche de intrare și ieșire din aceeași masă.
Doi lobi legați printr-un punct de șa trebuie să încadreze punctul
capului în ambele coordonate ale portativului. În ordinea de citire,
contactele liniei încadrează cei doi lobi. În ordinea pașilor de portativ,
lobii încadrează ambele contacte. Verificarea include pixelii joncțiunilor.
O comparație folosind doar centrele joncțiunilor accepta și o poziție
greșită. Verificăm conexitatea cernelii în reuniunea masei și a contactelor
fără trasee ocolitoare prin alte obiecte. Marcajele galbene din inspector
indică intrarea și ieșirea liniei. Cele roz indică lobii implicați.

Ipoteza presupune că masa aparține capului și că ambele contacte aparțin
aceleiași linii. Deformarea poate schimba ordinea sau poate uni mai multe
semne. Dacă martorul lipsește, variantele inițiale rămân disponibile.
Regula a fost explorată și verificată pe V1. Nu avem aici o confirmare
independentă pe alte manuscrise.

- `node integral/row-ports-test.js` verifică rotații, reflexii, egalități,
  contacte deplasate, întreruperi și componente separate.
- `node integral/paper-row-audit.js --core` verifică 19 poziții prin punctul
  capului și 36 prin ordinea contactelor. Toate cele 72 de întreruperi
  individuale ale contactelor retrag propunerea asociată. Totalul pozițiilor
  unice verificate devine 332 din 2.002. Dintre cele 76 de intervale cu
  referință directă, patru au mai puține variante și cinci sunt unice.
- `node integral/page-engine-audit.js --png` verifică toate cele 15 pagini
  din imaginile originale, inclusiv graful, integritatea cernelii și
  comparația celor 14 rezultate muzicale cu versiunile salvate.

### Hârtia dintre cap și liniile vecine

`processPage(...).spaceCut` verifică un cap deja identificat drept plin.
Punctul trebuie să aparțină unei singure mase, iar masa să aibă un singur
cap. Graful trebuie să lege două contacte distincte ale masei de aceeași
linie vecină. În cadrul portativului, urmărim celulele rasterului de la
punctul capului în ambele sensuri ale normalei până la eșantioanele reale
ale celor două linii consecutive. În fiecare sens cerem în ordine cerneală,
hârtie și din nou cerneală. Orice întrerupere suplimentară respinge martorul.
Nu înlăturăm liniile de portativ. Traversarea rasterului nu presupune o
lățime a golului sau o grosime a trăsăturii.

O primă probă cu punctele estimate ale liniilor a inclus patru poziții
greșite și două fără referință directă. Chiar și verificând traseele reale,
acceptarea unei singure joncțiuni pentru ambele contacte și a unui cap cu
umplere nerezolvată permitea o poziție greșită. Aceste ipoteze au fost
respinse. Eșantioanele provin din portativul detectat, iar apartenența
masei și identificarea rândurilor rămân condiții explicite. O întrerupere
a cernelii în interiorul unui cap poate imita hârtia dintre cap și linie.
Variantele inițiale sunt păstrate separat.

Pe V1, 102 poziții dintre liniile portativului coincid cu referința directă
pe 11 pagini. Una aparține celor 69 de cazuri cu lobi de ambele părți
rămase după verificarea contactelor. Celelalte 101 aparțin altor cazuri.
Totalul pozițiilor unice verificate crește de la 332 la 434 dintre cele
2.002 comparabile. În acorduri, trei intervale au mai puține variante.
Șapte dintre cele 76 de intervale comparabile sunt acum unice, față de
cinci înainte. Datele de explorare și verificare sunt aceleași.

- `node integral/space-cut-test.js` verifică orientări și reflexii, trecerea
  prin colțul pixelilor, ocluzii, conflicte și mase comune.
- `node integral/paper-row-audit.js --space` verifică propunerile pe V1.
  Toate cele 204 umpleri separate ale golurilor și toate cele 102 eliminări
  ale punctului capului retrag propunerea asociată pe copii ale imaginii.
- În inspectorul local, **Vezi capetele între linii** parcurge propunerile.
  Galben marchează segmentele liniilor, turcoaz marchează hârtia observată.

### Contactele cu tija și cu două linii consecutive

`row-terminal.js` verifică un cap plin prin care trece un traseu conex al
liniei, inclusiv prin punctul atribuit capului. În lipsa lobilor separați
de linie, masa trebuie să aibă exact trei ramuri exterioare prin trei noduri
distincte. Două continuă portativul. A treia aparține tijei asociate în
ambele sensuri cu acest cap. Toate punctele de contact trebuie să fie legate
prin cerneala masei. Modelul adaugă 15 poziții pe șase pagini V1. În
inspector, contactul cu tija este roz, cele ale liniei sunt galbene.

`space-ports.js` verifică separat o masă cu patru contacte distincte,
câte două pe fiecare dintre liniile consecutive care încadrează punctul
capului. Verificarea de conexitate folosește exclusiv masa și punctele
de contact. Dintre cele 15 cazuri inițiale, 12 au această dovadă pe
cinci pagini. Cele 12 poziții sunt între linii. Inspectorul marchează
toate cele patru contacte cu galben.

Totalul condiționat verificat pe V1 crește de la 434 la 461 dintre cele
2.002 poziții comparabile. În intervalele din acorduri, 8 din 76 sunt
unice. Verificarea pe aceleași manuscrise folosite în explorare nu
stabilește corectitudinea pe manuscrise noi.

**Ambiguități și verificări negative**

- Un singur gol între cap și linia atinsă a produs două propuneri suplimentare,
  însă nu dovedește ce se întâmplă de partea cealaltă. Cele două observații
  rămân separat în `spaceCut.unresolved`. Nu restrâng pozițiile.
- În 28 din 204 umpleri ale unui gol, poziția rămâne susținută prin cele
  patru contacte. Auditul recalculează această dovadă pe original și cere
  identitate cu cea din copia modificată. În celelalte 176 poziția este
  retrasă. Eliminarea contactelor ambelor linii retrage propunerea.
- Întreruperea individuală a fiecărei ramuri retrage propunerea în cele
  45 de probe pentru tije și 48 de probe pentru spațiile noi. O pată
  formată din mai multe semne poate simula aceste relații. Apartenența
  la un singur cap rămâne o ipoteză.
- Teste locale prin `node integral/contact-ownership-test.js`,
  `node integral/paper-row-audit.js --core`,
  `node integral/paper-row-audit.js --space` și
  `node integral/page-engine-audit.js --png`.

### Harta hârtiei pe întreaga pagină

`white-map.js` etichetează direct fiecare pixel de hârtie din masca intactă.
Hârtia comunică prin laturi, cerneala prin laturi sau colțuri. O regiune
care atinge marginea paginii este deschisă. Analiza nu cere informații
muzicale și se poate inspecta separat în [atelier](live/README.md).

Pe cele 15 pagini V1, harta cuprinde 87.571.951 de pixeli de hârtie,
10.679 de regiuni închise și 15 regiuni la margine. Fiecare regiune
închisă coincide pixel cu pixel cu o față a grafului existent. Câștigul
vine din verificarea legăturii dintre porțiunile de hârtie observate
separat lângă un cap.

În `white-band.js`, ambele separări de liniile consecutive trebuie să
aparțină aceleiași regiuni închise. Verificăm că întreaga regiune rămâne
între aceleași două linii în cadrul portativului. Pentru fiecare segment
de pixeli al regiunii ajunge verificarea extremităților, deoarece ecuațiile
rândurilor sunt afine. Capul plin trebuie sprijinit fie de o masă proprie
de cerneală, fie de relații reciproce printr-o grindă către un alt cap
de pe același portativ cu poziție deja unică înaintea acestei treceri.
Două ipoteze noi nu se pot valida reciproc.

**Ce a infirmat experimentul**

Prima variantă, bazată pe comunicarea zonelor albe, a dat trei poziții
greșite. După verificarea întregii regiuni și a tipului de cap, 88 de
poziții coincideau cu referința, dar patru puncte erau pe alte simboluri.
Unul era pe un steag de optime, unul pe o pauză de optime și două pe pauze
de pătrime. O regiune albă poate localiza semnul fără să-i stabilească
identitatea. Cele patru ipoteze inițiale de cap rămân de corectat în
detectorul de cerneală.

**Rezultate pe V1**

- 18 poziții noi verificate pe opt pagini, dintre care șase cu masă proprie
  și 12 susținute prin grindă. Se ajunge de la 461 la 479 de poziții unice
  verificate dintre 2.002 comparabile. Nicio propunere nouă fără referință.
- 74 de cazuri rămân în `whiteBand.unresolved`. Sunt cele patru confuzii și
  70 de poziții care coincid cu referința fără confirmarea independentă cerută.
- Pe copii ale celor 18 cazuri, deschiderea către marginea paginii cu ambele
  secțiuni locale păstrate identic retrage toate cele 18 propuneri. Umplerea
  separată a fiecărei zone albe retrage propunerile în toate cele 36 de probe.
- Verificăm pe datele de explorare V1. Nu deducem o rată de reușită pentru
  manuscrise noi. O ruptură în cerneală poate schimba conectivitatea globală.

Testele sunt `node integral/white-map-test.js`, `node integral/white-map-audit.js`,
`node integral/white-band-test.js`, `node integral/white-band-audit.js` și
`node integral/page-engine-audit.js --png`.

### Confirmarea unei poziții prin capătul tijei sau altă pată din grup

În grupul celor 74 de semne încă neconfirmate de prima trecere prin
regiunile albe, fiecare dintre cele patru confuzii avea un contact cu
portativul. Acest contact singur nu justifică interpretarea de notă.

În `white-terminal.js` verificăm dacă un capăt liber al traseului asociat
tijei e legat prin cerneală de punctul capului în interiorul aceluiași
spațiu. Căutarea nu poate vizita punctele altor capete. Urmărim apoi
muchiile tijei până la o joncțiune cu una dintre cele două linii observate.
Verificăm conexitatea tuturor eșantioanelor pe imaginea originală.
Inspectorul desenează cu roz drumul dintre punctul capului și capătul liber.
O altă confirmare posibilă folosește un cap legat reciproc prin grindă
care are o masă exclusivă de cerneală. Poziția acestuia poate fi încă
ambiguă. Dovada folosește apartenența la masă înainte de trecerea prin
regiunile albe. Două deducții noi nu se pot susține reciproc.

Pe V1 s-au adăugat 29 de poziții, 14 printr-o altă masă și 15 prin
capătul liber. Trei cazuri cu ambele dovezi sunt numărate o singură dată,
la masă. Totalul devine 508 poziții unice verificate dintre 2.002
comparabile. Toate cele 47 de poziții din etapa hârtiei au referință
directă și coincid cu aceasta. În 47 de deschideri spre margine cu
secțiunile locale păstrate și 94 de umpleri separate ale golurilor,
propunerea corespunzătoare dispare. În 15 întreruperi ale capătului liber
și 42 de întreruperi ale legăturilor cu o masă, dovada vizată dispare.
Pot rămâne alte dovezi pentru același cap.

**Limite.** O linie identificată greșit, o pată atribuită altui semn sau
o unire accidentală de cerneală în același spațiu poate produce o
interpretare greșită. Cele 45 de cazuri rămase includ 41 de poziții care
coincid cu referința, un steag și trei pauze. Cele patru localizări false
inițiale sunt încă prezente în graful de cerneală. Rezultatele pe V1 nu
măsoară reușita pe autori noi.

Verificări prin `node integral/white-terminal-test.js`,
`node integral/white-band-test.js`, `node integral/white-band-audit.js`
și `node integral/page-engine-audit.js --png`.

### Insule de cerneală și tije care traversează linia

Din cele 45 de cazuri rămase, 12 puncte aparțin unor componente de
cerneală înconjurate complet de hârtia aceluiași spațiu. În
`white-island.js` urmărim cerneala în opt direcții și hârtia în patru.
O insulă trebuie să conțină un singur candidat, asociat reciproc și unic
cu o tijă în graful anterior. Verificăm separat că o ramură a tijei
întâlnește una dintre cele două linii în cerneala originală. Patru cazuri
îndeplinesc condițiile. În celelalte opt graful arată contacte cu alte
linii. Chiar și în cele patru cazuri acceptate, asocierea insulei cu
tija rămâne o ipoteză. Inspectorul marchează conturul fără a uni punctele.

În `white-crossing.js` urmărim un capăt liber exterior spațiului, prin
joncțiunea cu linia, pe o altă muchie a aceleiași tije. De acolo trebuie
să ajungem prin cerneală la punctul capului în interiorul spațiului,
fără a trece prin punctul altui cap. Trei cazuri suplimentare trec acest
test. O intersecție accidentală poate totuși produce aceeași topologie.

V1 ajunge la 515 din 2.002 poziții comparabile, condiționate de
identificările anterioare. Cele 54 de propuneri din hârtie coincid cu
referința. Rămân 38 de cazuri în această analiză, dintre care 34 coincid
cu pozițiile de referință, iar patru sunt localizări false preexistente.
Numărul de note detectate și conținutul muzical exportat rămân neschimbate.

`node integral/white-boundary-test.js` verifică rotații, reflexii,
întreruperi și schimbarea identității ramurii. Pe V1,
`node integral/white-band-audit.js` verifică 54 de deschideri spre
exterior, 108 umpleri de goluri și pierderea dovezilor dacă se elimină
joncțiunea sau se introduce un al doilea candidat pe insulă.

### Două regiuni cu o muchie comună

În `white-neighbor.js` testăm separat cele opt insule fără o joncțiune
directă observată pe liniile spațiului. Căutăm o singură regiune albă
închisă cu o muchie de portativ comună și o ramură a tijei pe contur.
Ambele regiuni trebuie să coincidă pixel cu pixel cu harta hârtiei.
Pe ramurile comune tijei și conturului cerem un singur capăt liber
susținut de cerneală. Cinci poziții suplimentare trec această verificare.
Regiunea portocalie din inspector arată vecinătatea. Dacă mai mulți
candidați au aceeași vecinătate, aceasta nu stabilește cui îi aparține
tija. Legătura rămâne neverificată și nu se adaugă nicio notă.

Pe cele 15 pagini V1, 520 din 2.002 poziții au acum o singură variantă
în analiza condiționată. Cele 59 de propuneri din hârtie coincid cu
referința și dispar în cele 59 de deschideri și 118 umpleri ale golurilor.
Rămân 33 de cazuri în această analiză, dintre care 29 coincid cu
referința și patru sunt localizări false. `node integral/white-neighbor-test.js`
verifică și pierderea muchiei comune, o regiune incompletă și ambiguitatea
produsă de două capete libere.

### Diferențe de poziție între evenimente

`score-staff-steps.js` reunește domeniile de poziții după analiza hârtiei.
Fiecare cap are o singură variabilă, inclusiv când apare pe mai multe tije.
Fiecare ordine strictă a unui acord dă inegalități între variabile.
În fiecare componentă eliminăm valorile fără suport până la stabilizare.
Dacă domeniile rămân nevide, minimele simultane satisfac fiecare inegalitate.
Pentru a verifica diferențele dintre două variabile din aceeași componentă
fixăm pe rând fiecare valoare a primei și propagăm din nou. O contradicție
blochează numai componenta respectivă.

Într-o parte de măsură analizăm evenimente vecine în ordinea scrisă,
cu proiecții disjuncte și câte un cap asociat reciproc cu tija.
Deplasarea este poziția a doua minus prima, pozitivă în jos, cu semn
invers față de convenția veche din `score-position.js`. Această observație
nu stabilește o voce comună, semitonurile, cheia sau absența altor note.

Pe 15 pagini V1 sunt 529 de perechi. Pentru cele 508 comparabile,
diferența adnotată rămâne admisibilă în fiecare caz. 68 au rezultat unic,
inclusiv toate cele 14 perechi comparabile anterior univoce. Cele 21
fără referință suficientă au fiecare mai multe variante. Cele 81 de
componente de acorduri nu împart capete între grupuri pe V1. Ordinea
restrânge domeniile a 12 capete comparabile fără a fixa poziții noi.

`node integral/score-staff-steps-test.js` compară rezultatele cu enumerarea
exhaustivă pentru 2.048 de grafuri cu domenii finite, inclusiv cicluri.
`node integral/score-staff-steps-audit.js` verifică V1 din rezultatele
intermediare. `node integral/page-engine-audit.js --png` verifică
integrarea pornind de la imagini.

### Marginea portativului și comparații cu acorduri

`outer-row.js` verifică un punct de cap plin încă nelocalizat. Caută
eșantionul chiar pe prima sau ultima linie, cu o continuare conexă în
ambele sensuri, o tijă reciprocă și fără linie suplimentară atribuită.
Cele cinci poziții suplimentare de pe V1 coincid cu referința. Ștergerea
pixelului de contact din copia imaginii invalidează fiecare dovadă.
Acoperirea condiționată ajunge la 525 din 2.002 poziții comparabile.

`chord-displacement.js` compară ranguri pentru două acorduri complete
cu același număr de capete, în componente independente. Pentru fiecare
pereche de poziții de la un rang reține dacă există o atribuire cu
deplasare comună sau cu deplasări diferite până la acel rang. Ambele
pot fi posibile. Comparația nu atribuie voci. Dacă lipsesc poziții,
se afișează numai comparațiile disponibile între capete.

Pe V1 există 28 de perechi de evenimente cu acorduri analizabile,
24 parțiale. În 56 de comparații între capete se verifică atât pozițiile
cât și legăturile cu tijele. Una are diferență unică, iar în 19 semnul
diferenței este fix. La cele două perechi de acorduri pentru care se
poate testa deplasarea comună rămân posibile și alte deplasări.

Pentru evenimentele cu un cap, 510 din 531 de perechi au ambele poziții
comparabile. Toate admit diferența corectă, 69 au o singură diferență
și 189 au semn fix, inclusiv egalitatea. Verificarea suplimentară a
ambelor legături cap–tijă confirmă 503 perechi, dintre care 68 cu
diferență unică și 186 cu semn fix. Cele 21 de perechi fără ambele
poziții comparabile nu au nicio diferență unică.

**Limită observată.** Cele șapte perechi cu poziții comparabile și
legături neconfirmate implică cinci tije fără corespondent în evaluator.
Pe W05 tija 115 și pe W40 tija 93 nu au niciun eșantion de linie în
masca tijei de referință. Pentru celelalte trei există suprapunere,
insuficientă pentru a certifica întregul traseu. O diferență corectă
între poziții poate coexista cu o tijă greșită.

Verificări prin `node integral/outer-row-test.js`,
`node integral/chord-displacement-test.js` (4.099 de cazuri),
`node integral/score-staff-steps-test.js` și
`node integral/score-staff-steps-audit.js`.
