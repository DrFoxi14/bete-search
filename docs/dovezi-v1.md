# IDSR · Capete și localizări false pe MUSCIMA++ V1

15 decembrie 2026 · `codex/idsr-v1-evidence` · motor C++17 `8bedc682431552e4`

[36 de decupaje înainte și după](../data/evidence-v1.html) · [Inventar față de solver](../data/evidence-C0.json) · [Inventar față de detector](../data/evidence-Y.json) · [Diferențe individuale](../data/C05.delta) · [Raportul evaluatorului](../data/muscima-pp/eval/C5/v1/report.md)

## Rezultatul

Am reprodus local versiunea cu solverul comun, C0 (`732399e`). Am integrat în copia izolată recuperările din Y (`2068a1d`), apoi am modificat relațiile din stratul 3. Cele două versiuni de pornire au același strămoș `9ea356e`. C5 este combinația finală. Numerele provin de pe aceleași 15 pagini V1 folosite și la dezvoltare. Nu măsoară generalizarea pe manuscrise noi.

| Indicator | C0 · solver | Y · detector anterior | C5 · împreună |
|---|---:|---:|---:|
| Capete principale găsite din 2.542 | 2.038 | 2.051 | 2.053 |
| Capete lipsă | 504 | 491 | 489 |
| Localizări false | 446 | 446 | 425 |
| Tije distincte găsite | 2.038 | 2.044 | 2.046 |
| Tije false | 408 | 408 | 387 |
| Legături cap–tijă regăsite | 2.010 | 2.016 | 2.018 |
| Legături cap–tijă greșite | 10 | 10 | 10 |
| Grinzi regăsite | 449 | 449 | 449 |
| Legături tijă–grindă greșite | 21 | 21 | 21 |
| Număr de grinzi greșit pe tije potrivite | 359 | 359 | 359 |
| Linii suplimentare regăsite | 310 | 310 | 311 |
| Puncte acoperite de ipoteze | 113 | 114 | 114 |
| Ipoteze false de punct | 29 | 29 | 27 |
| Ipoteze false de steag | 130 | 130 | 127 |

Față de C0 sunt 15 capete noi, dintre care 13 provin din [etapa anterioară](solo-v1.md). Cele șapte capete fără tijă au durata explicit necitită și W-07 nr. 21 păstrează o alternativă de grindă. Numărarea capetelor localizate nu certifică toate duratele.

## Cele 54 de capete pline

Am verificat identitatea celor 54 de perechi pagină–identificator din Y cu inventarul anterior. Niciunul dintre capete nu se suprapune cu o masă extrasă și niciunul nu împarte tija cu alt cap în adnotare. Toate se suprapun cu tija proprie. W-07 conține 20 și W-43 conține 26.

| Legătura din adnotare | Pe rând | În spațiu | Cu linie suplimentară | Total |
|---|---:|---:|---:|---:|
| Cu grindă | 11 | 11 | 5 | 27 |
| Cu steag | 6 | 4 | 2 | 12 |
| Fără grindă sau steag | 4 | 7 | 4 | 15 |
| Total | 21 | 22 | 11 | 54 |

Două recuperări verificate în grupul fără grindă sau steag, 52 rămase.

- **W-07_N-08 nr. 105**. Tija 327 ajunge într-o liniuță pe care un cot de grad doi a împărțit-o în două. Motorul urmărește continuarea unică. Numai vârful atinge rândul. Corpul rămâne în spațiul dintre rândurile incidente, la poziția −0,5. Folosirea benzii geometrice dădea eronat 0.
- **W-43_N-10 nr. 41**. Tija 320 ajunge la o ramură care intersectează în interior o trăsătură cu ambele capete libere. Intersecția de după ultimul rând fixează prima linie suplimentară, nr. 326, poziția +3.

În ambele cazuri au fost verificate portativul, treapta, umplerea, tija, absența steagurilor și numărul de grinzi. Detectorul nu primește adnotările sau identificatorii de pagină. Nu am schimbat solverul, formatul sau referințele testelor.

## Cauzele celor 504 omisiuni și 446 de localizări false

Evaluatorul atribuie inițial 380 de omisiuni cernelii neexplicate, 89 cernelii fără proprietar, 24 tijelor, 7 grinzilor, 2 rândurilor și 2 barelor. După modificări au rămas 366 neexplicate și 88 fără proprietar. Celelalte categorii au aceleași efective. Aceste categorii descriu unde a ajuns cerneala în graf. Nu identifică singure cauza fiecărei erori.

Dintre localizările false inițiale, 90 sunt pe litere, 90 pe alterații, 72 pe pauze, 41 pe tije, 30 pe grinzi și 26 pe steaguri. Celelalte 97 includ chei, cifre și dubluri. Regula nouă retrage 20 de litere și un bemol, fiecare împreună cu o tijă falsă.

Un semn exterior izolat, dincolo de primul spațiu exterior al tuturor portativelor, poate imita o notă. Verificarea păstrează acordurile, grinzile, contactele cu portativul și orice urmă care ar putea fi o linie suplimentară. În lipsa reperului, emite `fără-reper-exterior` și lasă cerneala neatribuită. Un manuscris nou cu linie suplimentară omisă sau ștearsă rămâne un caz de abstinență posibilă.

## Încercări respinse

- C2 permitea orice traversare a liniuței. A introdus cinci localizări false și o grindă falsă.
- C3 a recuperat W-07 nr. 105, dar a atribuit treapta greșită.
- C4 a recuperat și W-43 nr. 158. Verificarea individuală a respins rezultatul deoarece tija 438 avea zero grinzi detectate și două adnotate. C5 lasă cazul nerezolvat. În această situație, următorul pas util este să se urmărească împreună ramura capului, tija și grupul de grinzi, inclusiv discontinuitatea de la vârful tijei.

## Verificări

Auditul compară localizările, pozițiile, umplerea, alternativele, duratele și tijele existente. Pentru tije compară geometria și relațiile independent de renumerotare. Acceptă retragerea unui cap numai dacă acesta și tija sa sunt false în evaluarea inițială. Niciun cap corect pierdut, nicio localizare falsă nouă și nicio legătură corectă pierdută în categoriile comparate. Cele două rapoarte istorice K–O și O–Y se regenerează identic.

Toate cele 15 fișiere `.idsr` trec recodificarea identică și verificarea relațiilor. Toate cele 15 afirmații cu metru extern pe șapte pagini rămân identice. Din 85 de portative cu referință de cheie univocă, 61 au cheia identificată, 24 au rămas fără cheie explicită și zero au o cheie explicită greșită.

- `pentest` are 86/86 la `m.onest`. Amprentele principale, P9 și P10 sunt identice.
- `corpus-l4 --mutate` raportează 103 afirmații corecte din 103, toate cele 924 de mutații prinse și 95/300 măsuri după criteriul ritmic strict. Șapte afirmații au o limită de măsură greșită. Codul 2 marchează diferența față de referința originală. În F4 șase măsuri goale devin necitite, una dovedită își schimbă indicele. În F8f se păstrează cele două schimbări de la [solver și chei](idsr-frontiera.md).
- Au trecut 1.067 verificări în `brain-cpp`, 2.345 în `idsr-format`, 262 în `app-e2e`, 18 în `bass-clef` și controlul celor șase recuperări în 144 de scene în `solo-heads`.
- `relations-cpp` păstrează cinci eșecuri anterioare. Patru privesc grinzile duble și legăturile cu tijele la 0° și 19°. Unul privește capul fals din F2.mână-rapid.2.

## Reproducere

Datele și decupajele rămân locale. Rulările de referință C0 și Y trebuie să fie generate cu versiunile indicate mai sus în directoarele de ieșire corespunzătoare. Aceleași comenzi de rulare și evaluare se folosesc pentru fiecare versiune.

```sh
port/cpp17/build.sh
node tools/muscima/run.js v1 --out=data/muscima-pp/out/C5
node tools/muscima/evaluate.js v1 --out=data/muscima-pp/out/C5
node tools/muscima/diag/delta-v1.js C0 C5 >data/C05.delta
node tools/muscima/diag/chords-v1.js C0 C5 --prune >data/evidence-C0.json
node tools/muscima/diag/chords-v1.js Y C5 --prune >data/evidence-Y.json
node tools/muscima/diag/review-v1.js C0 C5 data/evidence-C0.json >data/evidence-v1.html
node tools/muscima/diag/verify-v1.js C0 C5 --clefs
node test/solo-heads.js
node test/brain-cpp.js
node test/idsr-format.js
node test/bass-clef.js
node test/pentest.js
node test/corpus-l4.js --mutate
node test/relations-cpp.js
node test/app-e2e.js
```
