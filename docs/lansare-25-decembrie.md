# IDSR · evaluare pentru 25 decembrie 2026

Măsurare din 15 decembrie pe motorul `a6213f3`, amprentă `0c201c94a2a6b9ba`. Am folosit exclusiv V1 MUSCIMA++, 15 pagini binare CVC-MUSCIMA ideal, cu portative, de la 15 scriitori. Acest lot de dezvoltare a fost folosit și pentru îmbunătățirea motorului. Nu măsoară generalizarea pe scriitori nevăzuți sau pe fotografii.

## Ce putem demonstra

| Obiect | Găsite din referință | Procent găsit | Precizie | Detecții false |
|---|---:|---:|---:|---:|
| Portative, criteriul strict al evaluatorului | 94/94 | 100% | 100% | 0 |
| Capete principale | 2025/2542 | 79,7% | 81,9% | 451 |
| Tije | 2038/2337 | 87,2% | 83,7% | 408 |
| Grinzi | 439/703 | 62,4% | 89,3% | 49 |
| Bare | 254/309 | 82,2% | 93,2% | 19 |
| Linii suplimentare | 309/717 | 43,1% | 67,1% | 243 |

Evaluatorul numără separat obiectele de referință găsite și detecțiile care corespund unei adnotări. Pot exista duplicate. Pentru portative, criteriul strict cere acoperire de cel puțin 90% din lățime și exclude amestecarea rândurilor. Dintre cele 94, evaluatorul clasifică 20 drept curate și 74 drept contaminate. Scorul 94/94 se referă exclusiv la detectarea portativelor.

Fără metru furnizat, motorul a delimitat 403 măsuri. A raportat 235 nedeterminate, 123 necitite, 26 goale, 17 incomplete, una rezolvată prin ecuație și una consistentă. Aceste verdicte interne nu certifică fidelitatea muzicală. Rularea este diferită de cea cu metru extern D-L6.

## Priorități de inginerie

1. **Incidența tijă–grindă.** Din 1.902 relații de referință derivate prin capul comun, 1.210 sunt recuperate. Dintre 2.097 tije potrivite, 380 au un număr greșit de grinzi. Separat, în rezultatul brut L3, 208 dintre 2.505 tije au `beamCount` diferit de lungimea listei `beams`. Cele două numere măsoară lucruri diferite. O ipoteză muzicală nu justifică desenarea unei grinzi fără geometrie.
2. **Capetele nerecuperate.** Din 517 capete lipsă, 388 cad în cerneala neexplicată. Păstrarea și examinarea acestor componente are prioritate. Pe relațiile unde ambele capete ale legăturii cap–tijă sunt deja găsite, se recuperează 1.997/2.012 legături.
3. **Proba publică.** Înainte de lansare, pe fiecare scenă se verifică tipul, poziția, relațiile, durata și delimitarea măsurilor, inclusiv după redeschiderea fișierului. Se raportează separat lipsurile, obiectele false și cazurile nerezolvate. Codarea deterministă a unui fișier poate păstra perfect și o interpretare greșită.

## Ce s-a schimbat pe ramura izolată

- Testul de corpus compară și tipul evenimentului. A prins 442 de schimbări în pauză și 2 în notă, pe lângă cele 377 mutații existente. Amprenta verdictelor a rămas identică.
- Inspectorul arată tijele pentru care MUSC și GEOM au numere diferite de grinzi. Exemplul din testul de relații la 0° are patru astfel de tije. La 19° cele două reprezentări coincid, dar lipsesc în continuare legături din referință. Verificarea internă este necesară și insuficientă singură.
- Selectorul de metru este blocat în timpul reconstrucției și preia fracția din documentul deschis. Numele cu două cratime sunt acceptate în exportul SVG. Testul în browser verifică XML-ul exportat.
- Motorul C++ și formatul binar au rămas neschimbate. Cele cinci eșecuri cunoscute din testul de relații rămân deschise.

## Reproducere în copia izolată, cu datele V1 pregătite local

```sh
port/cpp17/build.sh
node tools/muscima/run.js v1
node tools/muscima/evaluate.js v1
node test/corpus-l4.js --mutate
node test/app-e2e.js
```

[Raportul integral generat local](../data/muscima-pp/eval/HEAD/v1/report.md) este în directorul ignorat de Git. Imaginile, adnotările și fișierele rezultate rămân locale.
