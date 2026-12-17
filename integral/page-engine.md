# Integral pe o pagină V1

Comparația pornește de la [măsurarea inițială a6213f3](../docs/lansare-25-decembrie.md). D5 este punctul intermediar din care s-a construit graful folosit aici. Toate valorile din tabel folosesc evaluarea tijelor prin segment. V1 a servit și la dezvoltare.

| Element | Original | D5 | Integral | False inițial → acum |
|---|---:|---:|---:|---:|
| Capete principale din 2542 | 2025 | 2056 | 2438 | 451 → 159 |
| Tije din 2337 | 2038 | 2048 | 2265 | 408 → 161 |
| Grinzi din 703 | 439 | 449 | 657 | 49 → 15 |
| Bare din 309 | 254 | 254 | 299 | 19 → 5 |
| Linii suplimentare din 717 | 309 | 311 | 387 | 243 → 201 |

Separat, motorul regăsește 17 din 28 de capete mici, 203 din 262 de steaguri și 170 din 212 puncte.

Legăturile recuperate cap–tijă cresc de la 1997 la 2415, iar tijă–grindă de la 1210 la 1733. Pentru cap–tijă rămân o atribuire greșită și 181 neverificabile. Pentru tijă–grindă rămân 15 greșite și 36 neverificabile. Potrivirea traseului în locul segmentului dă separat 2270 tije, 2418 relații cap–tijă și 1735 tijă–grindă.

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

Funcția `processPage` din [page-engine.js](page-engine.js) copiază graful, prelucrează încă 162 de etape și returnează graful, cererile de recitire și 14 rezultate de analiză. Rezultatul `score.systemBars` include legăturile propuse între bare și portative, intervalele recalculate și conflictele de durată. `score.local` păstrează delimitarea inițială. Câmpul priorBrain este istoric. Rezultatele ritmice sunt condiționate de interpretările admise. `conditional=true` și `reconstructed=false` semnalează că reconstrucția completă rămâne deschisă. Niciun eveniment nou nu este exportat în .idsr. Pentru reluarea de la un graf deja calculat rămâne disponibilă comanda `node integral/page-cli.js pagina.png ledger-fragments.json rezultat.json`.

## Reproducere pe cele 15 pagini

Testul `node integral/page-ink-test.js` repetă de două ori analiza unei imagini anonime, blochează citirile suplimentare prin fs.readFileSync din directorul de date și compară amprentele SHA-256. Verifică separat păstrarea fiecărui pixel. Pentru comparația cu rezultatele etapelor separate sunt necesare datele locale V1 și fișierele de referință generate până la pen-row-contact.

```sh
node integral/score-contour-review-audit.js
node integral/score-crossing-review-audit.js
sh integral/page-verify.sh
node integral/page-compare.js
node integral/score-evidence-audit.js --pen-row-contact
node integral/score-flag-domain-audit.js --pen-row-contact
```

Prima comandă verifică recitirile din grafurile intermediare. A doua verifică ipotezele de contur la intersecțiile cu tije, inclusiv măștile punctelor. A treia rulează `node integral/page-engine-audit.js --png` în patru loturi disjuncte. Compară grafurile D5, ledger-fragments, pen-row-pair, pen-row-loop și pen-row-contact și cele 14 rezultate per pagină cu fișierele produse anterior. Opțiunea `--trace` a auditorului verifică și fiecare graf intermediar. A patra comandă reevaluează D5, Integral prin segment și Integral prin traseu, în această ordine. Ultimele două verifică separat păstrarea opțiunilor ritmice pentru evenimente fără steag și cu steag. Egalitatea dintre implementări nu certifică fidelitatea muzicală. Vezi și [ambiguitățile ritmice](ritm-v1.md).

## Verificarea intrării directe

Pe cele 15 pagini V1, toate cele cinci grafuri de control și cele 210 rezultate de analiză coincid cu rularea pe fișiere după eliminarea timpilor de execuție. Pixelii de intrare sunt identici înainte și după analiză. Pe W40, prima încercare de unificare modifica retroactiv o listă de capete dintr-o observație anterioară. Separarea listelor la trecerea dintre etape a eliminat diferența. Verificarea compară și explicațiile și istoricul avertismentelor. Nu s-au modificat fișierele de referință.

În verificarea ritmică, 1949 de observații de control fără steag rămân disponibile. Dintre cele 221 de tije de referință cu steag, 171 au lectura adnotată printre opțiuni și toate cele 171 o păstrează după rezolvare. Prezența între opțiuni nu implică o soluție unică.

### Ramura de verificare a steagurilor

Când există o singură atribuire a unui steag în locul unei note concurente, `score.systemBars.flagTrial` poate conține o a doua analiză condițională. `score.systemBars.model` păstrează ambiguitatea inițială. Un rezultat nul în ramura secundară înseamnă că nu există o ipoteză eligibilă. [Raportul ritmic](ritm-v1.md) descrie separat măsurile recuperate și cazurile încă incomplete.

## Cât mai are de verificat un muzician

În comparație cu D5, fiecare dintre cele 15 pagini câștigă capete principale corecte și pierde detecții false de cap. Pe fiecare pagină rămâne cel puțin un cap principal omis. W43 însumează 29 dintre cele 104 omisiuni. W33 are cele mai multe detecții false de cap, 28. Valorile sunt diferențe de totaluri pe pagină. Ele nu exclud schimbări ale identității obiectelor găsite.

| Pagina | Capete găsite în plus față de D5 | False în minus față de D5 | Omise acum | False acum |
|---|---:|---:|---:|---:|
| W01 | 11 | 18 | 2 | 5 |
| W04 | 22 | 9 | 3 | 5 |
| W05 | 15 | 7 | 4 | 8 |
| W07 | 28 | 20 | 11 | 16 |
| W21 | 29 | 21 | 4 | 11 |
| W27 | 3 | 17 | 2 | 3 |
| W33 | 30 | 25 | 5 | 28 |
| W37 | 28 | 18 | 18 | 13 |
| W38 | 16 | 24 | 2 | 10 |
| W40 | 14 | 8 | 8 | 5 |
| W43 | 114 | 22 | 29 | 10 |
| W45 | 13 | 24 | 1 | 18 |
| W46 | 27 | 15 | 13 | 14 |
| W47 | 24 | 11 | 1 | 4 |
| W48 | 8 | 13 | 1 | 9 |
| Total | 382 | 252 | 104 | 159 |

## Verificarea polifoniei locale

În `review.voiceForks`, fiecare element din `sides` corespunde unui interval din modelul cu bare extinse. Pentru fiecare durată totală, `choices` conține perechi formate din indicele opțiunii și distribuirea evenimentelor în ordine. Litera `s` marchează un eveniment comun, iar cifrele `0` și `1` desemnează vocile separate. În `groups`, lista `common` indică duratele compatibile cu toate intervalele grupului. Lista `reviews` semnalează interpretările uniforme anterior unice care au alternative. Numărul de alternative include distribuiri diferite care pot produce aceiași timpi de atac. Absența unui avertisment nu certifică lectura. [Rezultate și limite](ritm-v1.md#voci-care-se-despart-și-se-reunesc-în-interiorul-măsurii).

## Comparația lecturilor de antet

Dacă motorul a propus retragerea unor note din antet, `review.header` compară inventarul anterior celor două etape cu cel final pentru modelul cu bare extinse. `units` dă unitățile de timp în ordinea celor două analize. În `intervals`, `before` și `after` păstrează lecturile locale și indicii lor admiși în `support.parallel` și `support.uniform`. Valorile nule indică lipsa unui interval ordonabil. `changed` indică modelele afectate și `uniqueAfterOnly` arată unde unicitatea apare abia după alegerea ipotezei de antet. Un avertisment se poate propaga între portative, inclusiv acolo unde `removed` este gol. Verificarea nu certifică nicio lectură muzicală și nu deduce cheia sau metrul.

## Alterații și proprietari

În graful final, `relations.links.accidentalHead` păstrează legăturile ipotetice dintre simbol și cap. Verificarea cu `node integral/page-accidentals-audit.js` identifică semnul din cerneală independent de nota propusă și cere legătura în ambele sensuri în adnotări. Cele 92 de legături propuse sunt confirmate din 319 de referință. Dintre ele, 75 au și tipul corect, iar 17 păstrează tipul deschis. Evaluarea nu măsoară propagarea alterațiilor în măsură.

## Grupuri cu grinzi pe V1

`node integral/page-group-coverage.js` compară pen-shaft-turn cu pen-row-contact. Din 471 de componente cu grinzi, numărul celor complete structural rămâne la 371 prin segmente și la 373 prin trasee. Testul cere corespondența exactă a membrilor, a legăturilor și a nivelurilor propuse, inclusiv lipsa legăturilor care ies din grup. Dintre cele 130 de componente cu alterații, 33 au și toate atribuirile alterațiilor corecte. Dacă se cere și tipul corect al fiecărei alterații, rămân 29.

Prin trasee, 98 de componente sunt incomplete. În 19 apar conflicte deși toate obiectele și legăturile cerute au fost găsite. O componentă are o discrepanță de atribuire, opt au tije suplimentare, șapte au corespondențe nebijective ale grinzilor, două au simultan tije suplimentare și corespondențe nebijective, iar una are o grindă în afara grupului. Detaliile sunt în `data/int-results/page-group-coverage.json`.

O potrivire structurală poate avea interpretări concurente. Semnalele `score-level-projection` păstrează grupul inițial, valorile anterioare și o soluție condiționată a ecuațiilor de incidență. Testul nu certifică înălțimea finală, durata, vocile sau măsura. [Verificarea legăturilor și limitele cernelei comune](ritm-v1.md#nivelurile-grinzilor-în-grupul-complet).

## Poziții și atribuiri concurente

Pentru o ramificație din afara portativului, semnalul `pen-ledger-branch` conține poziția inițială a capului în `prior.heads` și dovada pentru noua ipoteză în `proof`. Coordonatele propuse nu certifică înălțimea muzicală.

În `review.staffOwnership`, `conflicts` enumeră tijele și capetele cu portative diferite. Pentru intervalele ordonabile ale portativului capetelor, `intervals` indică evenimentele afectate și eventualele impedimente. Indicii `index` și `ids` trimit la `score.systemBars.model.sides` și respectiv `score.fill.vars`. Pentru fiecare lectură a vocii separate, `differences` dă durata fiecărei opțiuni inițiale minus durata vocii, în unitățile întregi ale modelului. O diferență pozitivă nu identifică o notă lipsă. [Rezultate pe manuscrise](ritm-v1.md#capete-pe-ramuri-exterioare-și-conflicte-între-portative).

## Steaguri și pauze între bare comune

`review.flagSync` compară lecturile complete între aceleași bare, presupunând că steagurile cu proprietar unic și cerneală necontestată între steaguri sunt active. Pentru fiecare grup, `support` păstrează duratele comune și indicii tuturor opțiunilor compatibile din `score.systemBars.model.sides`. Pentru pauzele cu valori concurente, `rests` separă opțiunile locale de cele compatibile cu celelalte portative. Valorile sunt condiționate de inventarul de evenimente și de monofonia locală.

Dacă o pauză are durate concurente fără o cerere anterioară univocă de recitire susținută de portativele vecine, `score.coexist.chains` păstrează intervalul în `pending`. În `diagnostics`, `trial` păstrează propunerea sincronizată și `rests` indică alternativele. [Conflictul de pe W43](ritm-v1.md#steag-de-întoarcere-și-pauze-cu-durată-disputată).

## Ornamente în două voci

`review.ornamentVoices.sides` conține intervalele cu cel puțin o opțiune de steag. Indicele `index` trimite la `score.systemBars.model.sides`. Fiecare `option` păstrează o lectură a întregului interval, inclusiv variantele fără steaguri active. În `variants`, fiecare caracter din `lanes` corespunde unui eveniment, în ordinea locală. Cifrele 0 și 1 desemnează voci distincte, iar litera o desemnează un ornament posibil. În `anchors` se păstrează toate notele principale eligibile, durata nominală și o valoare nulă pentru durata interpretată.

Câmpul `required` indică evenimentele care sunt ornamente în toate soluțiile modelului condiționat. La nivelul intervalului se face intersecția peste toate opțiunile fezabile. Două voci complete, disjuncte și fără evenimente lipsă sunt ipoteze de verificat. Pe W27, modelul ar transforma o notă principală în ornament. Rezultatele rămân separate de partitura reconstruită. [Verificarea prin enumerare independentă](ritm-v1.md#două-note-cu-steag-și-interpretarea-ca-ornamente).

## Contactul comun cu un rând

`pen-row-contact` păstrează traseul și ambele legături observate. Câmpul `optionalContact` al grinzii permite solverului să verifice și varianta în care numai tija opusă îi aparține. Alegerea se propagă prin ecuația de incidență. Graful vizual și scorurile de detecție rămân neschimbate în privința membrilor grupului.

`node integral/score-local-audit.js --pen-row-contact --system-bars` scrie separat `system-bars-tuple-reference.json`. Din 115 intervale cu potrivire nominală, patru conțin triolete adnotate. Trei dintre acestea apar în cele 39 de potriviri nominale unice. Nici absența unui triolet adnotat, nici unicitatea în modelul local nu certifică reconstrucția.

## Triolete în lectura locală

`review.triplets` păstrează candidații în `marks`. Câmpul `pixel` este indicele unui pixel original al componentei conexe. `first` și `last` identifică două separări ale acesteia după ordinea pe portativ. `holes` și `neighbors` păstrează observațiile care pot bloca interpretarea ritmică. Un candidat nu certifică o cifră.

În `sides`, indicele `index` desemnează intervalul din `score.systemBars.model.sides`. Fiecare `option` păstrează varianta nominală la indicele zero. Celelalte variante aplică ipotetic raportul 3 la 2 unor grupuri disjuncte. `unit` indică numărul de unități pentru o pătrime, de trei ori cel din modelul de bază. Atacurile și duratele sunt întregi exacte în această unitate. `components` reunește intervalele care își dispută aceeași cerneală. Fiecare intrare din `choices` dă o pereche [opțiune, variantă] pentru fiecare interval din `indices`, în aceeași ordine. Nu se poate consuma de două ori același semn. Aceste combinații verifică proprietatea semnelor. Metrul, vocile și egalitatea duratelor între intervale rămân deschise.

## Durate relative în grupuri de trei

`review.triplets.marks` poate include și semne care ating portativul. Câmpul `arms` conține indicii celor două ramuri, iar `ports` conține două puncte observate ale rândului pe aceeași componentă, înainte și după ramificație. Lista `neighbors` include și vecinii care depășesc intervalul tijelor.

`review.triplets.fragments` operează fără o origine de măsură. Indicele `mark` desemnează o propunere vizuală. Se cer trei evenimente cu câte un cap, ordonate fără suprapunere, cu aceeași valoare nominală în toate soluțiile de incidență admise, fără punct sau steag. Grinda comună trebuie să rămână activă pentru toate trei. Un semn disputat între grupuri și două semne concurente pe o grindă exclud fragmentul. Valorile `ordinary` și `triplet` sunt două variante condiționate, raportate la prima notă. `origin=null` evită inventarea unui atac în măsură. Lista de fragmente și lista de intervale pot conține același grup.

## Revizuirea măsurilor separate de o atribuire incertă

`review.separated` este nul dacă nu există limite calculabile pentru incertitudinile nepoziționate. Altfel, `bounds` păstrează pentru fiecare incertitudine indicele din `score.fill.open`, variabila tijei, componenta de incidență și intervalul observat în ordinea portativului. `model` reface analiza locală sub ipoteza că atribuirea rămâne în acel interval. `audit` trimite prin `index` la măsurile suplimentare din `model.sides`. Păstrează blocajele inițiale, eventualele conflicte de durată și `certified=false`. Indexarea este proprie modelului. `score.systemBars` rămâne referința inițială.

`review.separated.triplets` păstrează timpii relativi în aceeași convenție ca `review.triplets`. Când un semn are vecini, `witnesses` poate indica grupul independent dintr-o măsură adiacentă care justifică testarea suplimentară. Lista nu impune alegerea acelei variante. Acest model de revizuire nu produce evenimente în .idsr.

## Atribuirea comună între portative

`review.ownerJoin` examinează intervalele cu alegere deschisă de portativ din `review.separated.model` sau, în absența acestuia, din `score.systemBars.model`. Câmpul `deferred` păstrează intervalele fără o problemă închisă de atribuire și cauzele lor. Rezultatele sunt condiționate.

Fiecare grup din `groups` păstrează intervalele în `lines`, evenimentele disputate în `domains` și alegerile comune ale tijelor și grinzilor în `incidence`. Fiecare soluție conține câte un indice de portativ local în `owners` pentru fiecare domeniu, o alegere de incidență în `choice` și câte un indice de lectură în `picks` pentru fiecare interval. Combinarea arbitrară a lecturilor individuale poate repeta sau elimina note. Folosiți numai combinațiile enumerate în `solutions`. Un acord se deplasează integral în acest model. Acordurile împărțite între portative rămân o limită.

`compatible` indică egalitatea duratelor nominale între intervale cu aceleași bare. Când apare o pauză de măsură fără durată stabilită, timpul ei este nul și `requests` păstrează eventualul timp cerut de portativul vecin. Câmpul `clocks.groups` folosește aceeași indexare ca `groups` și cuprinde distribuiri în două voci. Fiecare `index` trimite la o soluție comună. În șirurile din `options`, 0 și 1 aleg o voce, iar s indică avansul ambelor voci la un atac comun. `revisions` păstrează separat ipotezele de legătură suplimentară la capătul unei grinzi. Acestea nu modifică graful de cerneală sau adnotările de referință.

## Intervalele fără evenimente

`review.emptyRest.intervals` păstrează intervalele fără evenimente rămase în afara grupurilor din `ownerJoin`. Pentru fiecare se păstrează barele, portativul și obiecțiile inițiale din `open`. Când există un traseu între două puncte ale aceluiași rând prin cerneala propusă, `evidence.claims` păstrează indicii pixelilor din imaginea originală. Un motiv de repetare concurent în `evidence.repeats` suspendă interpretarea de pauză. Nu copiem evenimente.

Pentru o singură propunere de pauză, `request.targets` este intersecția sumelor nominale ale portativelor cu aceleași bare, presupunând voci complete și sincronizate. Atribuirile dintr-un grup comun se testează simultan. O listă goală indică o contradicție în acest model. Valoarea null indică lipsa unei constrângeri. Chiar și pentru o singură valoare rămân `ticks:null` și opțiunea de neatribuire.

`review.singleEvent.groups` testează separat ipoteza unui eveniment pe fiecare interval cu dovezi eligibile. Fiecare `index` trimite la `emptyRest.intervals`. Valorile din `resources` sunt identificatori de capete, iar null reprezintă pauza proprie intervalului. Un cap individual se folosește o singură dată. Pentru fiecare opțiune se fixează atribuirea și se caută o potrivire completă a celorlalte intervale prin drumuri de augmentare. `allowed` păstrează opțiunile care apar în cel puțin o soluție. Alegerile marginale pot fi incompatibile între ele. Rezultatul este local acestor intervale, fără a rezolva eventualele utilizări ale aceluiași contur în măsurile cu alte evenimente. Nu stabilește înălțimi, voci sau metru.

## Perechi de tije între rânduri

`review.rowForks.proposals` păstrează o lectură suplimentară pentru intervalele fără evenimente. Fiecare `index` indică intervalul din `review.emptyRest.intervals`. Câmpurile `shaft`, `rim`, `rows` și `rests[].edges` trimit la muchii din graful cernelii. `contacts` descrie rândurile traversate, iar `root` este joncțiunea dintre cap și tijă. Ordinea atacurilor folosește poziția acestor joncțiuni pe portativ. Un cap este localizat pe o probă din traseul său. Cavitatea și înălțimea muzicală rămân neatribuite.

`options` enumeră duratele în ipoteza unei singure voci complete, cu note fără puncte, steaguri sau grinzi și cu motivul ramificat interpretat ca pauză de pătrime. `compatible` compară suma cu cererea celorlalte portative. Valoarea null arată că lipsesc constrângerile. Orice citire rămâne condiționată. `score-row-forks.project(input,q)` construiește separat graful cu perechea selectată pentru evaluarea localizărilor și relațiilor. Proiecția păstrează graful de bază, fără a reinterpreta automat restul partiturii sau a publica evenimente în .idsr.

## Poziții și intervale diatonice

`review.position` descrie ipoteze condiționate de apartenența capului la portativ. În `heads`, câmpul `indices` pornește de la zero pe primul rând și crește în jos cu o unitate pe fiecare spațiu sau rând următor. `support` păstrează masa de cerneală, rândurile și traseele pe care se bazează fiecare propunere. Un cap poate lipsi din acest tabel. Chiar și o singură poziție rămâne condiționată de existența capului, indicată prin alternativa `unassigned`.

`steps` leagă evenimentele vecine cu un singur cap din intervalele ordonate. O valoare pozitivă în `deltas` înseamnă o urcare în trepte diatonice. Aceste diferențe presupun continuitatea cheii și nu stabilesc vocea. La compunerea diferențelor trebuie păstrată aceeași alegere pentru fiecare cap comun.

`anchors` enumeră rândurile de referință posibile pentru simbolurile de cheie disponibile. Pentru o ancoră comună, indicele diatonic al fiecărui cap este `origin - index`, cu C4 la 28. În `forks`, câmpul `proposal` indică perechea din `review.rowForks.proposals`, iar `spellings` enumeră numele posibile în aceeași cheie. Lipsa unui simbol lasă lista goală. Cheia activă, schimbările de cheie, transpoziția, armura și alterațiile trebuie rezolvate separat. Rezultatul nu emite înălțimi MIDI.

## Legături cu liniile suplimentare

`review.ledgerPorts` păstrează o proiecție condiționată. Fiecare element din `claims` leagă un cap și o tijă de identificatorii trăsăturilor din `ids`. Câmpul `prior` arată care aveau deja rol de linie suplimentară. La traversările prin masa capului, `routes` conține două trasee de pixeli până la același lob. La intersecțiile cu tija, `joint` și `chain` indică nodul și muchiile folosite. Funcția `score-ledger-ports.project(input,trial)` permite evaluarea separată a atribuirilor fără să modifice intrarea.

`merged` descrie reuniri suplimentare pe un traseu comun, iar `deferred` păstrează conflictele de proprietar sau de reunire. Pentru fiecare cap din `groups`, `units` este o partiție a fragmentelor fizice în ipoteza analizată. Trăsăturile individuale rămân disponibile. O unitate cu mai multe fragmente se numără o singură dată. Lista de unități poate fi incompletă ori poate conține alte erori ale grafului de bază. Nu se transformă automat în distanță muzicală.

`staffChoices` include portativul inițial și portativele care încadrează capul. În cazul unei atribuiri între portative, `side` se referă numai la portativul inițial. La schimbarea portativului trebuie recalculat sensul. `unassigned` rămâne posibil și `position` rămâne null.

## Linii suplimentare incluse în cerneala capului

`review.ledgerCore.claims` conține trasee suplimentare pentru capete care nu au primit o linie în `review.ledgerPorts`. Fiecare propunere păstrează `component` cu muchiile examinate, `edges` cu drumul prin graf, `tips` cu extremitățile și `pixels` cu drumul în imagine. Câmpul `root` indică joncțiunea cu tija pentru capetele lipite. În absența acestuia, capul a fost examinat într-o componentă separată de capătul tijei. Câmpurile `through` și `common` raportează continuitatea prin noduri și traseele primitive comune.

Pentru evaluare se aplică întâi `score-ledger-ports.project(input, review.ledgerPorts)`, apoi `score-ledger-core.project(base, review.ledgerCore)`. A doua proiecție adaugă o muchie derivată pentru fiecare drum ordonat. Aceasta împiedică evaluatorul de polilinii să unească direct capetele îndepărtate ale unor muchii memorate în sensuri diferite. Toate punctele drumului sunt pixeli de cerneală. Muchiile inițiale, ordinea lor, portativele și imaginea se păstrează. Proiecția este destinată evaluatorului și nu recalculează incidența nodurilor din graful inițial.

`staffChoices` păstrează alternativele de portativ. Poziția muzicală rămâne deschisă chiar când legătura cu linia este corectă. Un cap poate avea nevoie și de alte linii, iar intersectarea măștii lui nu stabilește singură dacă nota este pe linie sau în spațiul alăturat.

## Braț unic al unei linii suplimentare

`review.ledgerArm` corelează fragmentele rămase cu poziția provizorie a capului. În stratul de relații, un singur braț exterior portativului intră în masa capului și are un traseu de cerneală până la lob. În cadrul portativului, brațul se află la nivelul centrului sau spre portativ. În stratul muzical, prima linie suplimentară devine necesară după primul spațiu exterior. Fără o treaptă disponibilă sau cu altă linie deja propusă pentru cap, această etapă se abține.

`level` exprimă poziția presupusă în spații de la rândul exterior. Unitatea se referă la portativul inițial. Ipoteza nu poate confirma independent acea poziție. Pentru evaluare, după cele două proiecții precedente se aplică `require('./score-ledger-arm').project(base, review.ledgerArm)`. Se etichetează numai fragmentul existent. Drumul către lob rămâne dovadă de contact, fără a extinde artificial lungimea liniei.

## Linii comune în acorduri

`review.ledgerChain` reia dovada unei continuări a tijei din `acord-ambiguu`. Verifică traseul în imagine, legătura dintre joncțiuni și ordinea alternantă a traversărilor și a capetelor în exteriorul portativului. Cele două capete libere ale fiecărei traversări încadrează în ordinea de citire toate capetele de notă deservite. Dacă se întrerupe traseul sau o altă interpretare ocupă traversarea, întreaga propunere se retrage.

`lines[].heads` și `notes[].lines` dau cele două sensuri ale relației. `evidence` păstrează muchiile folosite. Aplicați `require('./score-ledger-chain').project(base, review.ledgerChain)` după proiecția brațelor unice. Acordul inițial rămâne ipotetic. O atribuire anterioară concurentă pe o altă muchie poate supraviețui în graf. Proiecția nu certifică înălțimea și nu schimbă durata.

## Revizuirea proprietarului unei linii

`review.ledgerOrder` păstrează în `prior` proprietarii inițiali și în `owners` candidații fizici. Se examinează conflicte în care poziția provizorie a capului interior nu cere o linie. Condiția singură nu justifică retragerea unei atribuiri.

- `outer-crossing` cere un singur cap dincolo de fragment pe aceeași tijă și încă o traversare exterioară asociată acelui cap.
- `shaft-overlap` marchează suprapunerea cu dovada lanțului din acord în afara brațelor traversărilor.
- `divided-dots` semnalează componente izolate concurente de o parte și de alta a ultimului rând. Capătul tijei este în interior, centrul capului în exterior și toate fragmentele atribuite sunt dincolo de centru. Nu se presupune că ambele componente sunt puncte de prelungire.

Aplicați `require('./score-ledger-order').project(base, review.ledgerOrder)` după proiecția lanțurilor. Când poziția capului candidat lipsește, acesta rămâne doar în `ledgerAlternatives`, cu portativele posibile. Un fragment suspendat păstrează clasa fizică și cerneala. Pozițiile, duratele, graful de bază și fișierul muzical rămân neschimbate.

## Acorduri cu două capete goale și puncte distincte

`review.dividedChord` reia conflictele `divided-dots` și caută în aceeași masă două perechi de regiuni închise de hârtie. Prima pereche are o muchie comună pe rândul exterior al portativului, a doua pe un fragment al liniei suplimentare. Perechile sunt ordonate, disjuncte și au o porțiune comună în proiecția pe direcția de citire. O asociere concurentă suspendă propunerea. În fiecare pereche, `point` este un eșantion de cerneală de pe muchia comună. La un cap gol, punctul poate aparține portativului în interiorul conturului.

`parts` leagă fiecare cap de fețe, muchie și componenta izolată din dreapta. `readings` păstrează variantele compatibile cu domeniul ritmic al tijei. Punctele aparțin unor note simultane, astfel încât durata se numără o singură dată. Înălțimea și durata rămân deschise.

Pentru evaluarea cumulată, pe rezultatul funcției `processPage` se poate apela:

```js
const projected = require('./integral/score-review-graph').project(result.graph, result.review, im)
```

Această vedere combină etapele de linii suplimentare, separarea acordului și propunerile din `rowForks`. Se folosește doar la evaluarea ipotezelor. Nu recalculează măsurile ori exportul și păstrează graful de bază.

## Contururi închise la capătul opus al tijei

`review.chordRings` caută continuarea unui acord care are deja un cap gol. Două circuite împart o singură joncțiune. Între ele și continuarea tijei se închide o regiune de hârtie. Eliminarea ramurilor terminale se face local pe copia mulțimii de muchii a unei regiuni, fără modificarea grafului sau a imaginii. Verificarea urmărește conectivitatea cernelii pe toate muchiile folosite.

`parts[].space` este indicele spațiului dintre rânduri, începând de la zero, dacă întreaga regiune este cuprinsă între aceleași două rânduri. În caz contrar rămâne null. `readings` păstrează opțiunile ritmice ale unei singure tije pentru întregul acord. Proiecția cumulată din `score-review-graph.project` include și aceste ipoteze. Pentru reproducerea etapei anterioare se folosește `beforeRings`. Niciuna nu stabilește automat înălțimea absolută sau durata de redare peste legături.

## Revizuirea capetelor atribuite unor componente desprinse

`review.dotDisplacement` examinează două ipoteze pe tije cu grinzi. În prima, o ramură continuă pleacă de lângă capătul tijei, traversează un rând și se termină liber. Componenta fără noduri din dreapta rămâne candidat pentru punct. În a doua, capătul tijei trece dincolo de o linie suplimentară. Masa aleasă anterior drept cap aparține unei componente exterioare separate care se întinde peste note din ambele părți ale aceluiași grup. Etapa păstrează semnul de grup ca ambiguu.

`score-review-graph.project` include ambele propuneri. `withRings` reproduce proiecția anterioară. În vederea nouă identificatorul capului se păstrează, iar semnalul salvează capul și legătura anterioare în `prior`. Graful inițial rămâne disponibil separat. Solverul este rulat pe o copie a grafului de bază cu mutările propuse. `readings` conține valorile nominale permise în acea copie. `synchronized` indică supraviețuirea opțiunii la verificarea de sincronizare a modelului. Niciuna nu certifică durata reală. Dacă `groupUnresolved` este adevărat, raportul ritmic al grupului rămâne necunoscut.

## Acorduri între două portative

`review.staffChain` păstrează traseul tijei prin masele capetelor, până la două brațe ale aceluiași rând exterior. `routes` conține drumuri de pixeli prin fiecare masă. Brațele liniilor suplimentare încadrează masele exterioare în ordinea citirii. Fiecare pereche se asociază capului pe care îl traversează și celor aflate mai departe de portativ, sub ipoteza acordului comun. Poziția anterioară a capului mutat și coordonatele relative la vechiul portativ sunt invalidate în proiecție.

`score-review-graph.withDisplacements(input, review)` reproduce etapa 181. `project(input, review)` adaugă noua atribuire și brațele observate. Pentru a evalua și traseele dintre brațe folosiți `project(input, review, im)` cu imaginea originală. Aceste muchii derivate păstrează indicii brațelor în `between`. Traseul este un reprezentant dintre drumurile cu număr minim de pași prin cerneală, preferând contactul prin latura pixelului la egalitate. Alegerea traseului nu decide identitatea simbolului. Nu se modifică imaginea, portativele sau graful inițial.

## Bilanț cumulat cu revizuirile condiționate până la etapa 183

Tabelul de la început descrie motorul înainte de aplicarea revizuirilor. Pe aceleași 15 pagini, proiecția cumulată cu imaginea originală și evaluarea tijelor prin segment găsește 2445 capete principale (157 false), 2267 tije (161 false), 657 grinzi (15 false), 299 bare (5 false) și 441 linii suplimentare (201 false). Recuperează 2422 relații cap–tijă și 1733 relații tijă–grindă. Sunt complete structural 372 din 471 de grupuri cu grinzi. Din 130 de grupuri cu alterații, 29 îndeplinesc simultan criteriile de structură completă, legare și tip al tuturor alterațiilor.

`review.gapStaff` păstrează cele două atribuiri și rezultatul recalculării ritmice. Aceste propuneri nu autorizează exportul. Detalii în [auditul ritmic](ritm-v1.md).

## Actualizare după etapa 192

În proiecția condiționată cu imaginea originală, evaluarea prin segment găsește 2446 din 2542 de capete principale, 2423 de legături cap–tijă și 450 din 717 linii suplimentare. Cele 2446 de capete corespund unor adnotări distincte pe portativele corecte. Rămân 96 de capete lipsă, 157 de detecții false de cap și 201 de detecții false de linie suplimentară. Nu se certifică pozițiile pe portativ, duratele sau paginile întregi. [Detaliile verificărilor și conflictele rămase](ritm-v1.md) sunt separate de rezultatele brute ale motorului.

## Revizuirea cumulată după etapa 206

Pentru a reproduce rezultatele din tabel, transmite proiecției imaginea originală decodată în `im`, aceeași folosită de `processPage`. Graful de bază rămâne disponibil separat. Valorile descriu ipotezele din proiecția de revizuire, înainte de certificarea muzicală.

| Element | Recuperat | Referință V1 | Localizări false |
|---|---:|---:|---:|
| Capete principale | 2446 | 2542 | 142 |
| Tije prin segment | 2267 | 2337 | 148 |
| Grinzi | 658 | 703 | 14 |
| Bare de măsură | 303 | 309 | 5 |
| Steaguri | 204 | 262 | 66 |

Verificarea `node integral/page-group-coverage.js --review` compară proiecția de la etapa 196 cu cea actuală. Pe fiecare dintre cele 471 de grupuri se controlează păstrarea structurii complete și a legăturilor cu alterațiile deja corecte. Prin segment sunt 373 grupuri complete structural. Prin traseu sunt 375. În ambele evaluări, 29 din cele 130 de grupuri care au alterații păstrează simultan structura completă, atribuirea și tipul corect al tuturor alterațiilor.

Barele suplimentare se află în proiecția de verificare. Nu primesc o coordonată U care să închidă o măsură. Pentru interpretările retrase din proiecție, semnalele păstrează dovezile anterioare. Inventarul celor 2446 de capete corecte are 1434 valori nominale unice compatibile, 862 ambigue compatibile și 100 absente. Alte 29 de legături rămân neclare, iar cele 21 de note întregi sunt în afara domeniilor tijelor. Nicio pagină nu este certificată integral.

## Alterațiile după etapa 207

În proiecția cumulată, `review.forkSharp` adaugă trei ipoteze de diez, cu dovezile de cerneală și referințele interne către cap și tijă. Auditul `node integral/page-accidentals-audit.js --review` confirmă 95 de legături din 319. Dintre acestea, 78 au tipul corect și 17 au tipul deschis. Toate cele 95 au capul corect. Din 130 de grupuri cu alterații, 34 au structura și toate legăturile complete, iar 30 au și toate tipurile corecte. Nicio pagină nu este certificată integral.

## Legături prin celule de hârtie după etapa 208

În proiecția cumulată, `review.paperOwner` adaugă 18 legături fără să schimbe tipul semnelor existente. Dintre cele 319 legături de referință, 113 sunt confirmate. Pentru 93 tipul semnului este corect, iar pentru 20 rămâne deschis. Din 130 de grupuri cu alterații, 39 au structura și toate legăturile complete, iar 34 au și toate tipurile corecte. Aceste rezultate măsoară asocieri vizuale condiționate. Nicio pagină nu este certificată integral.

Etapa 209 adaugă review.opposedTails după review.paperOwner. Proiecția păstrează legăturile existente și adaugă tipul condiționat de becar cu rădăcinile, bucla și vârfurile martor. Nu modifică imaginea, portativele, redarea sau exportul.

### Etapa 210 — Frontiere ordonate pe rasterul intact

Câmpul review.paperCircuits păstrează pentru fiecare față conturul exterior și toate insulele. O latură este specificată de pixelul de hârtie și direcția către cerneală. La un contact diagonal, traseul urmărește același cadran de hârtie, respectând convenția hârtie 4-conexă și cerneală 8-conexă. Codarea păstrează pixelul inițial și șirul direcțiilor exterioare. Decodarea folosește lățimea originală a imaginii. Axele rasterului descriu adrese de pixeli exclusiv.

Pentru căutarea în a doua trecere, se apelează `require('./paper-chord-search').fromPage(output,im)` cu rezultatul processPage și imaginea sa originală. Modulul caută în proiecția condiționată. Fiecare interogare conține portativul, fața, primul cap întâlnit după frontieră și membrul acordului al cărui nivel traversează conturul exterior. Sunt păstrate alternativele. Căutarea nu modifică relațiile, durata, redarea sau exportul. Intersecția nivelului cu intervalul exterior poate cădea pe o insulă sau în afara unei forme concave. Un cap de notă poate avea și el un contur închis.

Verificarea independentă reconstruiește exteriorul din toate marginile imaginii și compară laturile decodate cu fiecare vecinătate din raster. Pe V1 sunt 35.588.123 pixeli interiori de hârtie în 10.679 de fețe, 446 de circuite de insule și 3.188.600 de laturi. Verificarea exhaustivă a celor 218 măști de hârtie 4-conexe din grila 3×3 include contactele diagonale. Testul relațiilor rotește împreună acordul, portativul și bara.

După etapa 209 și regenerarea prin node integral/score-contour-review-audit.js se rulează node integral/ink-paper-circuits-test.js, node integral/ink-paper-circuits-audit.js și node integral/paper-chord-search-audit.js.

### Etapa 211 — Profilul scrisului pe pagină

În prima trecere, page-writing-profile.js indexează grupuri conexe de noduri care poartă extremități libere. Contactele externe trebuie să fie explicate de liniile portativului. Cheia păstrează liniile de contact, numărul de cicluri independente și ordinea spațiilor ocupate de extremități în cadrul portativului. Repetițiile consecutive în același spațiu se comprimă doar în cheie. Toate ramurile și toate punctele de cerneală rămân disponibile. O bifurcație terminală care nu schimbă spațiul și nu închide o buclă poate astfel corespunde unui exemplar fără bifurcație.

Un simbol existent contribuie la dicționar doar prin potrivirea completă a muchiilor. A doua trecere caută cheile în aceeași pagină, excluzând muchiile deja atribuite unui simbol. Dicționarul nu primește propriile propuneri. Tipurile în dezacord blochează transferul. O propunere necesită repetarea pe două suporturi distincte, fără muchii comune, iar concurența pe aceeași cerneală rămâne deschisă. Codul pentru profil nu conține nume de simboluri, tipare de pauze, coordonate de pagină sau etichete MuNG. Profilul se recalculează pentru fiecare pagină.

Câmpul review.writingProfile separă dicționarul, căutările și propunerile condiționate. Apelul `require('./score-writing-profile').fromPage(output,im)` compilează separat pauzele propuse în modelul cu alternative. Ramurile sunt pauză sau cerneală neatribuită. Sumele pentru intervalele locale se exprimă în unități exacte, unde model.unit reprezintă o pătrime. Modelul păstrează premisele de voce unică și inventar complet, indică situațiile deschise și nu schimbă exportul.

Limitări. Căutarea curentă urmărește grupuri consecutive în ordinea punctelor de ramificare, legate succesiv. Nu acoperă toate subgrafurile conexe. Contactele cu masele și exemplele unice nu produc transferuri. Erorile repetate din prima trecere pot da un profil greșit. Potrivirea rămâne o ipoteză.

După regenerarea review se rulează node integral/page-writing-profile-test.js, node integral/page-writing-profile-audit.js și node integral/score-writing-profile-audit.js.

### Etapa 212 — Profilul celulelor din fața acordurilor

Câmpul review.cellProfile compară pe aceeași pagină interogările din paper-chord-search cu semnele deja legate de capete. Profilul testează o familie de forme cu extremități libere pe ambele părți ale celulei în fiecare dintre cele două ordini ale cadrului portativului. O potrivire bipartită cere patru martori distincți. Un vârf oblic nu poate ține locul a doi martori. Se păstrează numai celule fără masă incidentă cu trasee susținute de raster, situate înainte de capul căutat. Tipul provine din exemplele locale. Datele de referință nu participă la construcție.

Transferul cere două semne sursă cu mulțimi disjuncte de muchii și acordul tuturor surselor eligibile. Celulele care împart ramuri sunt reunite doar pentru aceeași notă și aceeași mulțime de extremități. Alte conflicte rămân deschise. Câmpul sharedInk indică faptul că muchiile documentează contactele, inclusiv segmente comune cu portativul. Nu sunt măști de segmentare exclusivă.

Proiecția prin score-review-graph.project adaugă numai simboluri și relații condiționate. Profilul pauzelor și cel al alterațiilor se construiesc independent pe starea de după opposedTails, fără alimentare circulară. Solverul opțional al pauzelor poate fi rulat pe proiecția cumulată. Nicio ipoteză de alterație nu modifică direct o înălțime la redare.

După regenerarea review se rulează node integral/page-cell-profile-test.js, node integral/score-cell-profile-audit.js, node integral/page-accidentals-audit.js --review, node integral/page-group-coverage.js --review și node integral/score-duration-inventory.js.

### Etapa 213 — Exemple de formă fără transferul funcției muzicale

Profilul celulelor păstrează în refs semnele care au deja o legătură cu un cap și trec verificarea conturului în contextul acordului. Câmpul shapes conține alte exemple de formă de pe aceeași pagină. Cele patru poziții din jurul unei celule trebuie susținute de extremități distincte ale semnului. Verificarea de conectivitate folosește punctele muchiilor, nodurile lor și masele de cerneală ale semnului pe rasterul original.

O propunere are nevoie de un exemplu din refs și de o a doua observație cu muchii independente, din refs sau shapes. Toate tipurile eligibile trebuie să concorde. Un semn dintr-un fragment de armură poate susține forma fără să transfere tonalitatea sau o atribuire la un cap. Când lipsesc exemplele din refs nu se emite nimic. Profilul exclusiv vizual ar confunda inclusiv un becar pe W40 cu un diez.

Testul sintetic verifică o formă fără legătură, inclusiv cazul când extremitățile sunt conectate printr-o masă de cerneală. Se verifică absența alternativei când dispare exemplul contextual, când se întrerupe conexiunea sau când tipurile sunt în conflict. Procedura de verificare continuă cu comenzile etapei 212 și cu node integral/page-cell-gaps-audit.js după auditul alterațiilor.

### Etapa 214 — Celule separate de cerneală comună

Câmpul review.splitCells păstrează perechi de celule care au în comun o muchie sau o masă și se suprapun în ordinea de citire. Modulul paper-chord-search aplică aceeași căutare de acorduri pentru o celulă și pentru pereche. Se păstrează doar perechile care, împreună, încadrează nivelul unui cap inaccesibil celulelor individuale pentru acea relație. Cele două contururi rămân separate în raster. Motorul verifică suportul 8-conex pe muchiile, nodurile și masele incidente și caută patru extremități distincte care înconjoară ansamblul.

O pereche în conflict cu o altă propunere pe cap, muchie sau masă rămâne deschisă. Tipul provine exclusiv din profilul paginii construit anterior, cu un exemplu contextual și o confirmare independentă. Relațiile nou propuse nu devin propriile surse. Proiecția marchează cerneala ca partajată, păstrează simbolurile și asocierile precedente și nu schimbă redarea.

După etapa 213 și regenerarea review se rulează node integral/page-split-cells-test.js, node integral/score-split-cells-audit.js, node integral/page-accidentals-audit.js --review, node integral/page-group-coverage.js --review, node integral/score-duration-inventory.js și node integral/page-cell-gaps-audit.js. Testul sintetic verifică rotații și reflexii, pierderea suportului comun, un proprietar deja atribuit, absența unui exemplu și dezacordul surselor.

### Etapa 215 — Verificarea duratelor în șiruri de măsuri

review.barWindows folosește aceeași proiecție a grafului pentru bare, evenimente și pauzele opționale. Pentru fiecare portativ calculează sumele exacte dintre bare consecutive. Apoi rezolvă ecuațiile de incidență împreună cu sumele în intervalele de măsuri vecine. O grindă care traversează o bară primește o singură alegere în întregul interval. Barele fără ordine demonstrată sau evenimentele la limită blochează încercarea. Intervalele cu proprietari deschiși sau suprapuneri rămân marcate.

Câmpul windows păstrează intervalele maximale compatibile cu o durată comună pozitivă. Câmpul conflicts păstrează intervalele minime incompatibile prin incluziune între intervale consecutive. Pentru fiecare măsură interioară, requests caută contexte minime pe ambele părți în care vecinii pot avea aceeași sumă, dar măsura centrală nu o poate avea. Se verifică împreună toate variabilele comune. Fiecare alternativă include durata vecinilor, durata observată, diferența și o soluție martor. O măsură fără evenimente poate fi verificată pentru deficit cu sumă zero. Nu se deduce metrul.

inspect identifică traseele deja indexate între bare și calculează durata necesară dacă diferența ar proveni dintr-un singur eveniment. Aceasta este o întrebare pentru analiza vizuală. Nicio valoare nu este introdusă în domeniul unei note. Apelul `require('./page-bar-feedback').fromPage(output,im)` urmărește pe grinzile existente conexiunile către capetele tijelor când una dintre ipoteze cere înjumătățirea duratei. Raportează explicit contactele comune cu portativul. Toate observațiile rămân neatribuite.

După regenerarea review și a inventarului de durate se rulează node integral/score-bar-windows-test.js, node integral/score-bar-windows-audit.js, node integral/score-bar-omission-audit.js și node integral/page-bar-feedback-audit.js.

### Revizia diezilor

După splitCells, sharpGrid caută celule cu ramuri distincte în cerneala originală. Folosește ordinea pe portativ și apartenența la tijă pentru a cere un singur cap compatibil în acord. O bară intervenită, un acord ambiguu sau un conflict de proprietate blochează asocierea. Pozițiile ramurilor și ordinea furnizează ipoteze de revizie. Portativul este păstrat. Identificatorii traseelor și ciclurile cu patru joncțiuni sunt auditate separat prin sharp-incidence.js.

Se rulează `node integral/score-sharp-grid-test.js` și, după regenerarea proiecției splitCells, `node integral/score-sharp-grid-audit.js`. Al doilea script compară proprietarul cu adnotarea după identificarea semnului, verifică păstrarea grafului de intrare și compară toate cele trei rezolvări pe pagină.

### Profilul celulelor cu ramuri

După sharpGrid, gridProfile verifică existența a patru capete libere distincte în jurul unei celule, direct sau printr-o joncțiune intermediară. Extinderea nu urmează traseele indexate ca portativ. Se păstrează conturul, capetele, joncțiunile, cele două exemple și identitatea tijei. Numai propunerile fără conflicte de cerneală sau de proprietar ajung în revizia condițională.

Se rulează `node integral/score-grid-profile-test.js`, `node integral/score-sharp-grid-audit.js --profile`, `node integral/page-accidentals-audit.js --review` și `node integral/score-grid-omission-audit.js` după auditul sharpGrid. Ultimul test folosește adnotările exclusiv pentru verificare.

### Tipizarea semnelor deja legate

După gridProfile, signPorts construiește o hartă locală a incidențelor pentru fiecare semn legat. Porturile originale se păstrează la contractarea maselor în această hartă. Ramurile terminale se urmăresc până la corpul ciclic. Pentru ipoteza de becar, două porturi în ordine opusă susțin câte o singură ramură care trece dincolo de corp. Pentru ipoteza de diez, cel puțin două celule au fiecare capete directe distincte în jurul lor, aparținând aceluiași semn. În caz de conflict se păstrează ambiguitatea. Proiecția păstrează legăturile, graful și imaginea originale.

Testul `node integral/score-sign-ports-test.js` verifică rotații, reflexii, ramificarea înainte și după ieșirea din corp, mase comune și întreruperea cernelii. După auditul gridProfile se rulează `node integral/score-sign-ports-audit.js` pentru controlul cu tip ascuns și comparația celor trei modele pe fiecare pagină.

### Proprietarul semnului în acord și între portative

După signPorts, signLanes verifică primul acord de după semn, inclusiv capetele altor voci care se suprapun în ordinea scrierii. Un singur cap din interval trebuie să traverseze nivelul corpului semnului și să aparțină acordului printr-o legătură reciprocă cu tija. Se cere o notă precedentă sau două bare distincte în amonte și nicio bară intervenită. Pentru un semn exterior se verifică și portativul vecin, fără a sări peste alt portativ. Conflictele rămân neatribuite. Proiecția păstrează portativul inițial în dovadă.

Se rulează `node integral/score-sign-lanes-test.js` și `node integral/score-sign-lanes-audit.js` după auditul signPorts. După `node integral/page-accidentals-audit.js --review`, comanda `node integral/score-sign-cardinality-audit.js` separă semnele distincte de relațiile cu capetele și scrie situațiile multiple în `data/int-results/sign-cardinality.json`.

### Ramuri pe contururile din fața acordului

Etapa loopArms urmează după signLanes. Graful inițial și circuitele de hârtie sunt citite fără modificare. Se verifică prezența cernelii la marginea fiecărei celule, conectivitatea ramurilor și proprietatea reciprocă a capului și tijei. Pentru alternative care folosesc același cap se cere un tip comun și o propunere al cărei suport este inclus în toate celelalte. Conflictele de cerneală între capete blochează asocierea.

După auditul signLanes se rulează `node integral/score-loop-arms-test.js` și `node integral/score-loop-arms-audit.js`. Acesta din urmă verifică și ascunderea simultană. După `node integral/page-accidentals-audit.js --review`, comanda `node integral/score-grid-omission-audit.js --loop-arms` verifică omisiunile individuale.

### Dublu diez

Etapa doubleSharp urmează după loopArms. În stratul de cerneală, ink-node-path verifică separat continuitatea fiecărui braț între pixelii originali ai nodurilor. În stratul de relații, patru muchii incidente în aceeași joncțiune trebuie să ajungă în patru regiuni distincte în cadrul portativului. Cu două capete libere se cere continuitatea portativului la celelalte două. Cu trei capete libere se admite o joncțiune suplimentară cu două ieșiri, păstrată ca posibil contact comun. În toate cazurile este necesar un singur proprietar compatibil în acord. Proiecția păstrează traseele de cerneală în dovadă, fără a modifica semnalele anterioare sau imaginea.

După auditul loopArms se rulează `node integral/score-double-sharp-test.js` și `node integral/score-double-sharp-audit.js`. Verificările acoperă cadre rotite și reflectate, cruci deformate, portativ comun, acord ambiguu și întreruperea independentă a brațelor. Auditul semnelor și cel al grupurilor folosesc în continuare muchiile originale pentru identificarea măștii.

### Căutarea pe suportul capului

După doubleSharp, chordInk folosește `chord-ink-search.js` pentru a extinde căutarea dinspre acord fără a altera rezultatele anterioare. Se păstrează proveniența prin celule comune sau prin masa capului. Ramurile opuse ori ieșirea unică sunt verificate prin loopArms. Pentru diezi se cer ramuri directe și două exemple independente din profilul paginii. Conflictele de proprietate, cerneală sau tip împiedică proiecția.

După auditul doubleSharp se rulează `node integral/score-chord-ink-test.js` și `node integral/score-chord-ink-audit.js`. După evaluarea alterațiilor în revizie, `node integral/score-grid-omission-audit.js --chord-ink` verifică omisiunile individuale.

`review.beamInterior` expune trasee verificate pe imagine între capătul liber și o tijă legată reciproc de grindă. Intervalul proiectat pe portativ limitează căutarea și nu certifică apartenența. Traseele comune cu portativul rămân marcate. Ramura separată verifică numai ecuațiile de incidență în cele trei modele. Nu modifică graful de export, grupurile sau duratele. Testele sunt `node integral/score-beam-interior-test.js` și `node integral/score-beam-interior-audit.js` după auditul chord-ink.

În `review.chordInk.claims`, câmpul `directPorts` identifică ipotezele adăugate prin brațe libere verificate pe contur. Cele două exemple din `sources` aparțin paginii curente. Un capăt revendicat de căutări pentru note diferite oprește ipoteza. Verificarea sintetică este `node integral/score-direct-ports-test.js`, iar cea cu exemple ascunse este `node integral/score-direct-ports-audit.js` după auditul alterațiilor cu `--review`.

`review.pairedTails` urmează după `review.chordInk`. Fiecare ipoteză păstrează identificatorii capetelor libere, punctelor de prindere și muchiilor traseului din graf. Proiecția schimbă numai tipul condițional al semnelor deja asociate care aveau domeniul becar sau diez. Testul sintetic este `node integral/score-paired-tails-test.js`. După auditul chord-ink, `node integral/score-sign-ports-audit.js --paired-tails` scrie proiecția integral-paired-tails pentru auditurile următoare. Testul omisiunilor folosește inventarul de alterații cu `--review`.

Pentru semnele cu ramuri suplimentare, dovezile din `review.pairedTails` pot include ciclul, punctele de prindere și muchiile comune cu portativul. Câmpul opțional `restored` indică muchiile din graful paginii reintroduse doar în verificarea locală. Rulați `node integral/score-tail-cycle-test.js` pentru rotații, reflexii, concurența cu portativul și recuperarea muchiilor interne. Auditul omisiunilor verifică toate combinațiile de una până la patru muchii pentru fiecare semn legat.

`review.signOrder` compară ordinea capetelor de ramuri pe aceeași pagină după `review.pairedTails`. Profilul se construiește o singură dată din intrarea etapei. Nicio propunere nouă nu devine exemplu în aceeași trecere. `sources` enumeră exemplele folosite. Rulați `node integral/score-sign-order-test.js` și `node integral/score-sign-order-audit.js` după auditul paired-tails pentru a genera proiecția integral-sign-order. Auditul omisiunilor `node integral/score-sign-order-omission-audit.js` folosește inventarul de alterații cu `--review`.

În `review.signLanes.claims`, câmpul opțional `header` păstrează portativele și simbolurile care susțin căutarea înaintea primului acord. Fragmentele de armură și proprietățile lor deschise rămân neschimbate. Verificarea contactelor cu portativul din `score-sign-contact-audit.js` folosește măști de referință numai după proiecția pe V1.

`review.islandSigns` urmează după `review.signOrder`. Pentru fiecare componentă izolată propusă, `seed` indică pixelul de pornire în imaginea originală, `size` numără pixelii conectați, iar `via` identifică forma observată. `node integral/score-island-signs-test.js` verifică rotații, reflexii, contururi deschise și închise, cerneală străină și discontinuități. După auditul sign-order, `node integral/score-island-signs-audit.js` scrie proiecția integral-island-signs pentru evaluările următoare.

În `review.islandSigns.claims`, `reuse` identifică semnul neclasificat cu același inventar de cerneală, `headInk` identifică zona capului care intersectează nivelul semnului și `column` enumeră capetele de pe tije distincte care ocupă o poziție comună pe direcția citirii. Câmpurile sunt opționale. Pentru `compact` și `compact-crossings`, perechile `tips` și `roots` descriu capetele libere și nodurile prin care se întorc spre interior. Proiecția rămâne condițională și nu impune durate.

Câmpul opțional `groups` din `review.islandSigns.claims` păstrează componentele reciproce care justifică portativul ales pentru căutare. `node integral/beam-head-staff-test.js` verifică un grup cu grinzi succesive și contradicții. `node integral/beam-head-staff-audit.js` verifică retragerea rezultatului pe V1 când se schimbă portativul unui cap sau dispare o incidență cu grinda.

`review.chordContinuations` păstrează ipoteze condiționale despre capete suplimentare ale acordurilor. Pentru fiecare traversare, `crossings` reține nodul, linia portativului și ambele ramuri ale acesteia. Proiecția structurală se verifică separat prin `node integral/chord-row-continuation-test.js`, `node integral/chord-row-continuation-audit.js` și `node integral/page-group-coverage.js --continuations`, după auditul componentelor izolate. Rezultatele se scriu în `integral-chord-continuations` și `page-group-coverage-continuations.json` sub `data/int-results`. Proiecția reverifică imaginea la aplicare și nu intervine în export.

În `review.chordContinuations`, `via: through` marchează zona compactă traversată de tijă și `via: leaf` o ramură liberă cu dovada traseului spre extremitatea tijei. Pentru ramuri, `branch` înlocuiește identificatorul de zonă compactă. După proiecția capetelor, `chord-row-continuation.project` reia asocierea alterațiilor pentru membrii noi. Pentru verificare se folosesc `node integral/chord-through-test.js`, `node integral/chord-leaf-test.js`, `node integral/chord-row-continuation-audit.js`, `node integral/page-accidentals-audit.js --continuations` și `node integral/page-group-coverage.js --continuations`.

`review.contactSharps` se calculează după proiecția capetelor de acord. `tips` reține extremitățile libere, `port` și `path` păstrează contactul fizic cu capul, iar `faces` enumeră spațiile închise care susțin același semn. Lista `edges` din dovadă include și contextul. Simbolul proiectat are un inventar separat de muchii. După auditul continuărilor se rulează `node integral/chord-contact-sharp-test.js`, `node integral/chord-contact-sharp-audit.js`, `node integral/page-accidentals-audit.js --contacts` și `node integral/page-group-coverage.js --contacts`. Rezultatele rămân separate în `integral-chord-contacts`, `page-accidentals-contacts.json` și `page-group-coverage-contacts.json` sub `data/int-results`.

`review.contactPosition` recalculează pozițiile după `chordContinuations`. Se verifică prin `node integral/contact-position-test.js` și `node integral/contact-position-audit.js` pe graful evaluat cu `chord-contact-sharp-audit.js`. Alterațiile adăugate ulterior nu modifică pozițiile pe portativ. Domeniile `indices` și diferențele `chords[].deltas` sunt condiționale. Câmpul `review.position` descrie graful anterior completării acordurilor.

Un cap din `review.contactPosition.heads` cu `band` are trei poziții posibile, susținute de un punct pe cerneală sau într-o regiune de hârtie închisă. `review.chordOrder` adaugă soluțiile condiționale strict ordonate pentru acorduri. `partial` semnalează un acord cu capete neincluse în calcul. Câmpurile `i` și `j` ale diferențelor indică pozițiile în lista `heads` a grupului. Valorile sunt diferențe de indici între capul ulterior și cel anterior în ordinea de sus în jos. Se verifică prin `node integral/score-chord-order-test.js` și `node integral/score-chord-order-audit.js`.

`review.ledgerSpans` păstrează pentru fiecare ipoteză tija comună, capetele interior și exterior, identificatorii fragmentelor, punctele terminale și traseele prin cerneala capului interior. `chord-ledger-span.project` verifică din nou dovada înainte să extindă lista de capete pe o copie a grafului. `node integral/chord-ledger-span-test.js` verifică rotații, reflexii, schimbarea ordinii și întreruperea cernelii. `node integral/chord-ledger-span-audit.js` compară inventarul liniilor pe cele 15 pagini după auditul contactelor.
