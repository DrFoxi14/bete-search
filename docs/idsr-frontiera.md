# IDSR de la urmă la afirmație verificabilă

15 decembrie 2026 · motor C++17 · ramura `codex/idsr-constraints`

## Ce aș construi astăzi

Unitatea de evaluare este măsura reconstruită. Pentru fiecare voce trebuie comparate limitele, ordinea, simultaneitatea, tipul fiecărui eveniment, mulțimea capetelor, înălțimile și duratele exacte. Măsor separat acoperirea și numărul afirmațiilor false. Un rezultat parțial poate informa corect utilizatorul fără să intre în numărătoarea măsurilor identice. Nu raportez procent de identitate când referința sau motorul nu conține toate aceste câmpuri.

Aș păstra imaginea originală și un graf cu dovezi care pot susține mai multe lecturi. Un simbol trebuie să poată indica fragmentele de cerneală folosite. La intersecții, două obiecte pot împărți cerneală. Două utilizări incompatibile ale aceluiași fragment cer o alegere explicită. Pentru bare, acorduri, grinzi și chei, păstrez separat ipoteza de existență, relațiile și consecințele muzicale. Un singur număr de încredere ar pierde distincția dintre un cap observat cu umplere incertă și un cap a cărui existență este incertă.

În stratul muzical aș construi câte o relație de compatibilitate pentru fiecare măsură și voce. O variabilă partajată trebuie să aibă aceeași valoare în toate relațiile incidente. Un fapt este forțat dacă are aceeași valoare în toate soluțiile și există cel puțin o soluție. Cu zero soluții, se expun relațiile în conflict. Dacă lipsește o observație, rămâne necunoscută. Unicitatea în modelul de durată nu dovedește că inventarul obiectelor este complet. De aceea certificarea ritmică și înălțimea de audiție au statut separat. Un control final ar reconstitui din document graful și ar verifica cerneala rămasă fără explicație, precum și identitatea muzicală pe referințe independente.

Această versiune implementează rezolvarea comună pe graf, o nouă relație vizuală pentru cheia Fa, transmiterea cheii către audiție și măsurarea lor. Generarea tuturor segmentărilor alternative, reconstrucția vocilor simultane, schimbările de cheie în interiorul portativului și certificarea integrală rămân deschise.

## Ce am preluat din experimente

Am inventariat 36 de depozite accesibile și am ales proiectele legate de citire, geometrie, constrângeri și redare. Am consultat selectiv istoricul și documentele. Identificatorii de mai jos sunt repere pentru reproducere. Nu am reantrenat modele și nu am rerulat experimentele istorice.

| Proiect și reper | Rezultat care influențează proiectarea |
|---|---|
| [omr-satb](https://github.com/DrFoxi14/omr-satb/blob/7a8cbfd0/CITESTE_INTAI.md) | Istoricul corecțiilor de portative în referințele vectoriale arată că și referința trebuie auditată. |
| [omr-satb-openai](https://github.com/DrFoxi14/omr-satb-openai/blob/6b344b85/docs/STATUS.md) | Ontologie comună și comparație semantică a exportului. Validarea unei sume nu acoperă toate câmpurile unei note. |
| [scoretwin](https://github.com/DrFoxi14/scoretwin/blob/77cabc5c/proposal-diagnosis.md) | Diagnosticul propunerilor raporta F1 mediu 0,0299 pe lotul său de 20 de pagini. O etapă care elimină devreme candidații limitează tot ce urmează. |
| [IDSR](https://github.com/DrFoxi14/IDSR) · local `68be168`, `docs/CE_LIPSESTE_100.md`, `5e06809` | 235 note greșite din 6.776 în experimentul istoric pe train. Dintre cele 288 linii de eroare, 130 țineau de existența notei. Certificatele de durată nu rezolvau această problemă. |
| [stem](https://github.com/DrFoxi14/stem/blob/718f052a/STEM_CENTRIC_OMR.md), [bete](https://github.com/DrFoxi14/bete/tree/fd0c5bd4) | Capetele tijei și componentele geometrice sunt surse de relații. Pauzele și notele fără tijă cer trasee proprii. |
| [music_engine](https://github.com/DrFoxi14/music_engine) · local `fb68d07`–`e74152d` | Constrângeri simultane și alegeri exclusive. Am preluat ideea de a partaja o decizie, păstrând fracțiile și contractul C++ curent. |
| [prediction](https://github.com/DrFoxi14/prediction/tree/5a948b70), [midi-mp4](https://github.com/DrFoxi14/midi-mp4/tree/5f7ec788) | Continuitatea melodică și audiția au valoare pentru verificare. Nu pot dovedi o notă lipsă. |
| `bete-search` · `a6213f3` → `9ea356e` | Am integrat ramura locală de lansare cu verificarea tipurilor, reparațiile aplicației și recuperarea de capete și grinzi. Comparația pentru lucrările noi începe la `9ea356e`. |

## Algoritmul de cuplaj

În [solve.cpp](../port/cpp17/src/brain/solve.cpp), tabelele locale conțin măștile binare care satisfac ecuația măsurii. După măsura i, păstrăm numai valorile variabilelor care au apărut până la i și mai apar după i. Două prefixe cu aceeași stare admit exact aceleași continuări, deoarece variabilele uitate nu mai participă la nicio constrângere viitoare. Pentru fiecare stare, folosim un index pe intersecția cu variabilele măsurii următoare. Înregistrăm tranzițiile cu masca locală. Parcurgerea inversă de la starea finală vidă păstrează doar tranziții care apar pe cel puțin un drum complet. Aceasta conservă toate opțiunile, inclusiv pe grafuri ciclice. Numărătorile raportate rămân locale măsurii.

Costul depinde de numărul stărilor de frontieră și al tranzițiilor, exponențial în lățime în cel mai rău caz. Limita locală rămâne 16 variabile pe măsură și 65.536 de tranziții pe pas. Depășirea produce căutare incompletă. Un lanț de 65 de măsuri cu 64 de alegeri comune se rezolvă acum cu și fără metru extern. În 3/8 două pătrimi cu alternativă de optime cer stări opuse. Ciclul par de 64 de măsuri admite două alternanțe. Ciclul impar de 65 nu admite niciuna. Motorul precedent oprea toate aceste componente înaintea enumerării.

## Cheile și limitele audiției

În [symbols.cpp](../port/cpp17/src/relations/symbols.cpp) arcul poate fi separat de coadă sau fragmentat la scoaterea liniilor. Folosim ordinea și ocuparea spațiilor adiacente liniei Fa. Detectorul vechi rămâne activ și are încă filtre metrice istorice. Detectorul nou pornește din componentele deja extrase. Nu poate recupera puncte eliminate complet din ele.

[PERF](idsr-format-v1.md) citește semnalele AMBG și folosește portativul pe care se redă evenimentul. Sol pe linia a doua rămâne o convenție pentru familia Sol, iar Fa pe a patra folosește linia dintre puncte. Do fără reper oprește redarea notelor. În lipsa unei chei, audiția păstrează convenția provizorie Sol, iar inspectorul arată treapta. O armură, o alterație sau o schimbare de cheie poate face audiția incorectă. Fișierele vechi păstrează stratul PERF deja calculat.

## Experimente și rezultate

Am comparat cuplajul cu binarul recompilat `a2fc735e3a9c9be2` din `9ea356e`. În timpul lucrului ramura de lansare a mai primit `2068a1d`. Am păstrat baza fixă pentru măsurători. Am verificat separat și solverul din acea versiune, identic în `src/brain`. Cele 120 de grafuri mici au între 3 și 12 măsuri, cu și fără metru, în ambele ordini ale semnalelor. Ieșirile JSON ale stratului 4 au fost identice. Pentru fiecare dintre cele patru grafuri mari, enumerarea anterioară a raportat căutare incompletă. Testele noi verifică și răspunsul matematic, independent de versiunea anterioară.

În experimentul vizual, prima variantă căuta perechea după prima componentă. A ratat toate cele cinci exemple Fa noi deoarece coada separată preceda arcul. Gruparea lor a recuperat cele cinci, dar a produs o cheie falsă în F9.tipar-greu.2. Punctele aparente erau fragmente de rând. Versiunea finală cere ca ambele componente să fie independente și înainte de separarea portativului. Un punct care atinge linia rămâne astfel insuficient pentru această regulă. Niciun prag de mărime nu decide această verificare.

| Măsură sintetică | Înainte | Acum |
|---|---:|---:|
| Chei Fa identificate | 7/12 | 12/12 |
| Scene Fa cu cele patru valori MIDI naturale corecte | 0/12 | 11/12 |
| Afirmații ritmice corecte după corpus-l4 | 102 | 103 |
| Afirmații cu o limită de măsură greșită | 8 | 7 |
| Afirmații false după criteriul ritmic | 0 | 0 |
| Măsuri cu limite, ordine, tipuri și durate corecte, fără ambiguitate | 93/300 | 95/300 |

Ultimul rând aplică același evaluator ambelor binare și numără fiecare măsură de referință o singură dată. Din 103 afirmații acceptate, șapte au limite greșite și una este ambiguă. Cele 95 rămase trec verificarea ritmică strictă. Aceasta nu testează înălțimea și toate capetele acordurilor.

În F8f.mână-îngrijit.2, măsura blocată anterior de cerneală neexplicată devine o măsură cu patru pătrimi corecte. În F8f.mână-rapid.1 dispare bara falsă și măsura reală trece de la indexul 1 la 0. Acestea sunt toate diferențele față de referința corpusului. F8f.mână-îngrijit.1 rămâne incompletă. Fiecare dintre cele șase exemple de mână a fost verificat și după suprimarea punctului superior, apoi a celui inferior. Nicio variantă cu un singur punct nu a produs o cheie Fa.

## Manuscrise MUSCIMA++ V1

Motorul `d16be70909b40503` a procesat 15 pagini folosite în dezvoltare. Pe 85 de portative potrivite strict și legate direct de o singură cheie MuNG, comparația privește familia cheii. Am exclus patru portative cu mai multe chei și cinci fără o cheie de referință utilizabilă. Nu am folosit V2 sau Holdout.

| Familia MuNG | Portative | Identificate în 9ea356e | Identificate acum | Fără semnal acum |
|---|---:|---:|---:|---:|
| Sol | 44 | 32 | 32 | 12 |
| Fa | 27 | 21 | 23 | 4 |
| Do | 14 | 6 | 6 | 8 |
| Total | 85 | 59 | 61 | 24 |

Ambele câștiguri sunt pe W-05_N-11, portativele IDSR 1 și 2, MuNG 766 și 767. Restul de 14 pagini au același graf de relații în afara statisticilor. Pe cele 85 de portative, nicio identificare explicită nu a schimbat familia față de MuNG. Cele 24 de omisiuni rămân importante. În 12 dintre acestea, convenția de audiție Sol nu corespunde familiei adnotate. Cele șase chei Do identificate nu dau singure linia de referință.

Nu există un câștig nou la capete sau grinzi față de `9ea356e`. Rămân 2.038 din 2.542 de capete principale găsite și 446 de localizări false. Sunt 10 legături cap–tijă greșite și 21 legături tijă–grindă greșite după evaluator. Ultimele se măsoară indirect prin capetele comune. V1 nu este o estimare independentă a performanței pe scriitori noi.

Cele 15 fișiere au fost recodificate identic octet cu octet. Cele 15 afirmații ritmice de pe cele șapte pagini cu metru extern au rămas identice față de referință. Aceasta verifică stabilitatea. Nu există aici o comparație independentă a măsurilor complete cu partitura. Pentru 170 de note exportate pe portative Fa, verificarea a recalculat MIDI din treapta raportată și intervalele naturale față de Re3. Ea nu verifică treapta observată, armura sau alterațiile față de manuscris.

## Starea testelor

- `brain-cpp` trece 1.067 de verificări, respectiv 1.187 cu comparația opțională. `bass-clef` trece 18 controale, `idsr-format` 2.345, iar `app-e2e` 262, inclusiv în browser.
- Pen Test păstrează cele trei amprente și 86/86 la `m.onest`.
- `corpus-l4 --mutate` prinde 921/921 mutații, inclusiv 93 inversări ale primelor două evenimente. Codul 2 marchează diferența documentată față de referința păstrată, de la `56e35321b202abe2` la `b1f5800a9779d52a`. Nu am rescris fișierul de referință.
- `relations-cpp` iese cu 1. Persistă cinci eșecuri deja observate în versiunea inițială. La 0° apar 9 legături grindă–tijă din 12, la 19° apar 7 din 12. În ambele cazuri lipsește o parte din grupul de șaisprezecimi. În F2.mână-rapid.2 apare un cap fals pe pata Tm0n19. Cele 108 scene fără chei din corpus nu produc nicio cheie.

## Reproducere

Rulează în rădăcina proiectului cu Node și clang++ C++17. Testul comparativ opțional cere calea către executabilul compilat separat din `9ea356e` sau `2068a1d`.

```sh
port/cpp17/build.sh
node test/brain-cpp.js
IDSR_REFERENCE_BIN=/cale/spre/binarul/anterior node test/brain-cpp.js
node test/bass-clef.js
node test/idsr-format.js
node test/app-e2e.js
node test/pentest.js
node test/corpus-l4.js --mutate
node test/relations-cpp.js
```

Datele V1 și rularea din `9ea356e` rămân locale. Pentru a crea referința, rulează `node tools/muscima/run.js v1 --out=data/muscima-pp/out/ref9ea356e --bin=/cale/spre/idsr-din-9ea356e --no-fresh` cu un binar a cărui amprentă `--version` este `a2fc735e3a9c9be2`. Opțiunea de diagnostic permite compararea cu un arbore diferit. Apoi folosește evaluatorul curent pe ambele ieșiri.

```sh
node tools/muscima/run.js v1 --out=data/muscima-pp/out/Frontier
node tools/muscima/evaluate.js v1 --out=data/muscima-pp/out/ref9ea356e
node tools/muscima/evaluate.js v1 --out=data/muscima-pp/out/Frontier
node tools/muscima/diag/delta-v1.js ref9ea356e Frontier
node tools/muscima/diag/verify-v1.js ref9ea356e Frontier --clefs
```

Pentru comparația pe aceleași teste cu versiunea anterioară se poate folosi un director temporar separat. `IDSR_ROOT` schimbă motorul încărcat de evaluator și păstrează testele curente.

```sh
ref=$(mktemp -d)
git archive 9ea356e port/cpp17 test | tar -xf - -C "$ref"
"$ref/port/cpp17/build.sh"
IDSR_ROOT="$ref" node test/corpus-l4.js --mutate
IDSR_REFERENCE_BIN="$ref/port/cpp17/build/idsr" node test/brain-cpp.js
```
