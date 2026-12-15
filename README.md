# IDSR · Reconstrucția partiturilor

Motorul activ este în [port/cpp17](port/cpp17/README.md). Pentru aplicația locală rulează `node app/server/server.js`.
[Arhitectura, experimentele pe manuscrise și limitele cunoscute](docs/idsr-frontiera.md) descriu versiunea cu rezolvare pe graf și chei provizorii.

## Detectorul JS de referință

Detector de linii **100% determinist**: fără AI, fără ML, fără învățare, fără date de antrenament.
Pui o imagine, primești toate liniile din ea, oricât de groase, lungi sau înclinate ar fi,
cu coordonate **sub-pixel** (zecimale), grosime, unghi, goluri și tipul fiecăreia: **dreaptă** sau **curbă**.

> Linie = o continuitate de **puncte**, nu de pixeli. Un punct e o poziție reală (`x = 312.47`).
> Un pixel de pe marginea unei linii, colorat doar pe jumătate, spune unde trece linia *în interiorul* lui.
> Algoritmul folosește exact informația asta.

## Pornire

Nu trebuie instalat nimic. Deschide `index.html` în browser (dublu-clic).

Dacă browserul blochează ceva la deschiderea directă a fișierului, pornește un server local:

```bash
python3 -m http.server 8000
# apoi deschide http://localhost:8000
```

În pagină:

- **Deschide imagine**, trage o imagine peste vizor, sau lipește cu `Ctrl+V`.
- **Desen demo** / **Foto demo**: imagini de test generate pe loc.
- Rotița mouse-ului (sau ciupit pe telefon) mărește; la mărire mare apare grila de pixeli și se vede
  cum punctele găsite cad *între* centrele pixelilor.
- Clic pe o linie (sau pe rândul ei din tabel) arată detaliile: capete cu 3 zecimale, lungime, unghi,
  grosime, abatere de la dreaptă, goluri.
- **Grosimea** (bifată implicit): fiecare linie e desenată și ca o bandă cât grosimea ei măsurată, deci
  grinzile se văd groase, iar portativul și tijele subțiri.
- **Setări**: profil Desen / Fotografie, linii închise / deschise / ambele, grosime min–max,
  contrast minim, gol maxim (× grosimea), toleranța pentru „dreaptă” (× grosimea), lungime minimă
  (× grosimea), colțuri, buget de pixeli. Rezultatul se recalculează singur.
- **Mase (inspect.js)**: cerneala pe care nicio linie n-o explică, desenată ca elipsă (centru sub-pixel,
  plină sau goală). La o linie selectată, detaliile arată ce e lipit de fiecare capăt al ei.
- **Relații (relations.js)**: stratul muzical, calculat la cerere când bifezi stratul. Desenează capetele de notă
  legate de tijele lor (verde; punctat = cap gol), grinzile și punctul unde se prinde fiecare tijă (portocaliu, cu
  numărul de grinzi suprapuse ×N), steagurile (⚑N), punctele de prelungire, alterațiile (♯ ♮ ♭) cu o săgeată spre capul
  lor (armura: cerc punctat), barele de măsură (turcoaz; cele groase mai groase), numărul fiecărei măsuri, acolada
  sistemelor cu mai multe portative, notele întregi și pauzele de măsură („4 timpi” / „2 timpi”). Apasă pe o tijă (sau
  pe un cap): se evidențiază tot ce e legat de ea, restul se estompează, iar fișa liniei arată capetele (poziția pe
  portativ, partea, capătul, plin / gol), grinzile, steagurile, durata (cu punctele), alterațiile și măsura ei.
- **Export**: JSON (toate punctele fiecărei linii, masele și capetele din inspect.js) sau CSV (rezumat).
- **De ce?** (lângă zoom): atingi cerneala unde lipsește o linie și pagina spune ce s-a întâmplat acolo:
  e hârtie, e o pată, e o bucată urmărită și aruncată (prea scurtă, prea groasă față de lungime, nevăzută
  ca linie, dublură), sau punctele de linie au fost aruncate (contrast prea mic, ceață între trăsături
  apropiate…) — cu sugestia de setare care ar putea ajuta.

## Cum funcționează (pe scurt)

Trei straturi, fiecare o singură funcție fără dependențe (merg identic în pagină, într-un Web Worker și în Node).
Fiecare strat doar CITEȘTE rezultatele celor de dinainte:

- **`lines.js` — extractorul 1D.** Găsește DOAR linii: drepte, curbe, închise, întrerupte, punctate. Nu caută
  pete sau cercuri și nu are reguli de domeniu (nimic despre note, portative, litere).
- **`inspect.js` — inspecția 2D, separată.** Primește imaginea și rezultatul lui `lines.js` STRICT pentru citire
  (un test îngheață obiectele și verifică că nu se schimbă nimic) și răspunde la întrebări locale: unde e cerneala
  neexplicată de linii (mase: centru sub-pixel, arie, elipsă potrivită cartezian Halír–Flusser / Fitzgibbon pe
  conturul exterior, plină sau goală, elipsa găurii), ce e lipit de capătul unei linii, ce mase sunt într-un disc.
- **`relations.js` — stratul 3, relațiile muzicale.** Singurul care știe ce e o partitură. Citește liniile și
  inspecția (`prepare(...)`: mase, `inspectAlong`, `inspectEnd`, `inspectRegion`) și construiește graful ancorat pe
  tije: portative, cap ↔ tijă, grindă ↔ tijă, alterație → cap (→ tijă), armura. Vezi mai jos.

**Reguli comune, fără excepții:** niciun prag nu presupune orientarea paginii (unghiurile sunt doar relative, între
două direcții) și niciun prag geometric nu e în pixeli ficși: lungimile, golurile, toleranțele și vecinătățile sunt
multipli ai grosimii măsurate a trăsăturii sau ai scării σ la care a fost văzută. Singurele constante în pixeli sunt
podele de eșantionare (`PX`, 1–3 eșantioane: sub atât o direcție sau un gol nu se poate măsura), scrise explicit în cod.

1. **Gri.** Imaginea devine luminozitate 0…1 (transparența = alb).
2. **Mai multe scări.** Derivate gaussiene de ordinul 1 și 2 la σ = 1, 1.4, 2, 2.8, 4, … (pași de √2).
   Scările mari se calculează pe imaginea mediată pe blocuri d×d, deci rapid. Așa nu contează grosimea.
3. **Centrul sub-pixel (Steger, 1998).** Matricea Hessiană dă direcția normalei; pe acea direcție,
   centrul liniei e unde derivata întâi trece prin zero: `t = −(∇I·n) / (nᵀHn)`. Dacă centrul cade în
   pixelul curent, punctul există, cu coordonate cu zecimale. Punctele rotunde ale unei linii punctate
   sunt găsite separat, ca extrem 2D, și folosite doar ca bucăți ale unei linii.
   **Zona oarbă la jumătate de pixel.** Pe o bară aliniată cu grila și centrată între doi pixeli (k + 0.5 — orice bară
   de lățime pară așezată pe grilă, ca tijele de 2 px ale unei scanări binare), profilul netezit nu e o parabolă:
   pasul Taylor `t = −f'/f'' ≈ x / (1 − x²/s²)` supraevaluează distanța și dă |t| > 0.5 pe AMBII pixeli vecini — centrul
   n-ar fi revendicat de niciunul. Atunci decide trecerea prin zero a derivatei de-a lungul normalei între cei doi
   pixeli (interpolare liniară), o singură dată (din pixelul cu indicele mai mic) și doar cu semnătura exactă a zonei
   oarbe: cei doi pixeli se arată unul pe altul, fiecare cu pasul dincolo de jumătatea lui, iar normala e la ≤ 3° de o
   axă (pe o trăsătură înclinată centrul cade la k + 0.5 doar în puncte izolate, pe care urmărirea le trece oricum).
   La fel pentru centrul unei pete de lățime pară. Testat în `test/invariance.js` [4]: bare de 1–6 px, verticale și
   orizontale, centrate pe k.0 și pe k.5.
4. **Verificare pe profilul brut.** De-a lungul normalei se citește imaginea nenetezită:
   aria „cernelii” / contrast = **grosimea** (merge și sub 1 px, datorită anti-aliasing-ului),
   centrul de masă = **poziția finală**. Unde nu e cerneală reală, punctul se aruncă
   (așa dispare „ceața” de la netezire dintre obiecte apropiate). La o linie mai îngustă decât netezirea
   imaginii (profil fără platou — se citește din forma lui, raportul dintre lățimea din momentul al doilea și
   aria / vârf, nu din pixeli), vârful e mai deschis decât cerneala, deci grosimea raportată folosește contrastul
   cernelii din jur (hârtia plăcii minus cel mai închis 1% din pixeli). Așa grosimea nu mai depinde de rotație.
5. **Urmărire cu histerezis.** Din cel mai puternic punct se merge pas cu pas pe tangentă la vecinul
   cel mai potrivit (distanță + abatere laterală + diferență de direcție). Prag înalt pentru pornire,
   prag mic pentru continuare. Pragurile cresc cu zgomotul ALB al imaginii, măsurat doar pe fundal: pe perechi
   de pixeli de hârtie la distanța 1, 2, 3, varianța diferențelor e 2σ² + textură·k + textură·k²; extrapolarea
   la k → 0 (2σ² = 3V₁ − 3V₂ + V₃) separă zgomotul de fibra hârtiei, iar gravura densă nu intră deloc în calcul.
6. **Goluri.** Două bucăți care se continuă una pe alta (paralele, pe prelungire, la cel mult „gol maxim” ×
   grosimea liniei) se leagă doar peste un gol ACOPERIT de cerneală — ocluzie: cerneală pe tot golul, linia trece pe
   sub altă trăsătură. Fragmentele scurte ale unei linii subțiri tăiate des de linii transversale se leagă așa ÎNAINTE
   de a fi luate drept puncte. Peste hârtie albă nu se leagă perechi (grinzi vecine, rânduri de text): doar șiruri de
   ≥ 3 liniuțe coliniare cu perioadă uniformă și capete libere (linii întrerupte) și puncte aliniate cu pasul de cel
   mult 4 diametre (linii punctate). Vechea regulă pentru alb rămâne opțională (`bridgeWhite: true`).
7. **Dreapta ca model.** O dreaptă găsită se prelungește exact pe direcția ei cât timp e cerneală sub ea,
   inclusiv pe sub alte obiecte (cap de notă, grindă, pauză), până reapare hârtia albă. Cârligele de la
   capete se taie, cocoașele scurte din interior se readuc pe dreaptă.
8. **A doua trecere („decojire”).** Dreptele se șterg acolo unde se văd singure, cu hârtie de ambele părți, și
   se caută din nou doar în zonele unde a rămas cerneală MAI GROASĂ decât linia ștearsă (1.6–8 × grosimea ei),
   lipită de ea. Se păstrează doar bare drepte, de lățime constantă și cu margini drepte (două mase lipite au
   margini bombate și o „talie”). Așa apar trăsăturile groase ascunse sub linii subțiri.
9. **Scheletul (litere, chei).** Unde trăsăturile se lipesc într-o pată (un „A” mic și gros, cheia sol),
   profilul transversal nu mai e bun. Cerneala se binarizează la jumătatea drumului hârtie → cerneală,
   se subțiază uniform din margini (Zhang–Suen) până la 1 px și se taie în ramuri la îmbinări. Mustățile
   scurte de la colțurile groase se taie (după cât ies din discul îmbinării), vârful unui „A”/„V” se
   păstrează, ramurile care trec drept printr-o îmbinare se unesc. Fiecare punct se mută sub-pixel în
   centrul cernelii de pe normală. Se adaugă doar ramurile (sau porțiunile) pe care prima trecere nu le
   găsise; o linie scurtă găsită pe jumătate e înlocuită de ramura întreagă. O dreaptă găsită de prima trecere se
   prelungește cu o ramură a scheletului doar dacă rămâne dreaptă: coada scheletului care intră într-un cap de notă
   nu mai transformă tija dreaptă de lângă el într-o curbă (iar un ciot de sub 3 grosimi, refuzat așa, se scoate).
10. **Raportul lungime / grosime.** Orice linie raportată, din orice trecere (inclusiv schelet și decojire), e de cel
   puțin `minAspect` ori mai lungă decât groasă (implicit 2) și cel puțin cât rezoluția detectorului (6·σ₀). La
   schelet, grosimea e cea mai mare dintre profil și distanța până la hârtie: o ramură trasă prin interiorul
   unei mase nu trece drept linie.
11. **Scara, explicit.** Implicit se lucrează la rezoluția originală. Peste bugetul de pixeli imaginea se micșorează
   doar cât trăsăturile cele mai subțiri (măsurate pe masca de cerneală) rămân de ≥ 2 px; altfel se lucrează peste
   buget. Rezoluția reală a imaginii (netezirea ei proprie, din profilurile celor mai subțiri linii) ridică podeaua
   de lungime pe imagini mărite. Totul apare în `stats` (`scale`, `scaleReason`, `psf`, `maxWidth`).
12. **Dreaptă sau curbă.** Traseul se rupe la colțuri (cotitură bruscă *și* persistentă) și acolo unde
   grosimea sare brusc între două porțiuni drepte aflate aproape în prelungire (o grindă care se suprapune
   la capăt cu linia portativului: grinda și portativul sunt linii diferite; un ciot scurt e tăiat doar dacă
   stă culcat de o singură parte a liniei). Un capăt lung care pleacă de pe o dreaptă se desprinde ca linie
   separată, iar două bucăți scurte care se ating cap la cap și împreună fac un arc de cerc devin o curbă
   — sau care s-au rupt chiar unde le traversează o dreaptă mai lungă decât amândouă (ocluzie). Un punct de scară
   mare al cărui profil brut are goluri albe pe dinăuntru (mai multe linii paralele lipite, despărțite de câte un
   pixel alb) nu e o linie groasă: sunt mai multe linii, iar cele fine din el rămân. Fiecare bucată
   primește o dreaptă prin cele mai mici pătrate (PCA): dacă niciun punct nu se abate peste toleranță,
   e **dreaptă**; altfel **curbă** (iar dacă seamănă cu un arc, primește și raza, prin potrivirea de cerc Taubin).

### inspect.js

1. **Masele reziduale.** Pixelii de cerneală neacoperiți de nicio linie formează componente conexe; o linie care
   traversează o masă nu o rupe (drumul poate trece peste o linie cât grosimea ei + 2 eșantioane, nu mai mult).
   Pixelii unei linii aflați în interiorul masei fac parte din ea.
2. **Talii și inele.** O componentă se desparte unde distanța până la hârtie face o gâtuire (șaua < 0.75 × vârful
   părții mai mici: două mase care se ating). Părțile care înconjoară împreună o gaură închisă rămân un inel.
3. **Descriere.** Arie ponderată cu cerneala, centru sub-pixel, momente; contur sub-pixel (trecerea prin 1/2 între
   cerneală și hârtie), separat exterior / interior; elipsă carteziană Halír–Flusser pe fiecare (robustă: punctele
   cu distanța Sampson peste 3·MAD se scot); găuri închise → „goală” dacă au ≥ 10% din aria cuprinsă.
4. **Capete.** `prepare(img, rezultat).inspectEnd(id, capăt)`: discul pornește de la 4 × grosimea liniei și se dublează
   cât masa lipită îi atinge marginea; liniile scurte care încep sau se termină în disc devin cerneală a masei
   (un inel găsit ca două arce), cele care doar trec prin disc rămân explicate.

### relations.js

`RelationsFactory().build(rezultatLines, prepareInspect, { image })` → graful (obiecte simple, transmisibile din
Worker). `image` (opțional: `{ data, width, height }` RGBA sau `{ gray, width, height }`) e citită doar pentru a doua
părere la alterații (profilul de cerneală al verticalelor); fără ea, totul vine din linii și mase.
Totul se măsoară în sistemul local al portativului: întâi direcția `thetaStaff` și pasul `S` (distanța dintre două
linii vecine), apoi orice unghi relativ la `thetaStaff` și orice lungime sau grosime în multipli de `S`. Nu există
pixeli ficși și nici „orizontal / vertical”.

1. **Portative.** Direcția dominantă: histogramă axială a dreptelor, ponderată cu lungimea² (liniile de portativ, cele
   mai lungi, domină). Bucățile paralele cu ea se grupează în rânduri după distanța perpendiculară (toleranța e cât
   grosimea celei mai subțiri, ca un ciot de grindă lipit de o linie să nu lărgească rândul). Un portativ = 5 rânduri
   asemănătoare (lungime, grosime, aceeași porțiune), echidistante (± 20%), cu pasul ≥ 3 × grosimea. Orice punct
   `(x, y)` → `(u, v)` cu `REL.project(graf, x, y)`: `u` de-a lungul portativului (de la începutul lui, în S), `v`
   perpendicular, în S, interpolat între cele 5 linii la locul punctului (0 = linia din mijloc, ±2 = marginile;
   `pos` = `v` rotunjit la jumătăți: linie sau spațiu).
2. **Sensul portativului** (încotro e „dreapta”, timpul) se alege din conținut: alterațiile stau la stânga capului lor,
   iar bemolul are burta jos-dreapta pe linia lui — chiralitatea opusă oricărei note (cap jos-stânga cu tija în sus,
   sus-dreapta cu tija în jos; rotită cu 180°, o notă rămâne tot așa). Abia la egalitate de voturi: sensul implicit.
3. **Tije.** Trăsături drepte și subțiri — cât tijele paginii (≤ 2 × grosimea lor tipică, ≤ 0.35 S) —, perpendiculare
   pe portativ (± 10°), de 1.8–6 S; bucățile coliniare rupte de o linie care le traversează se lipesc la loc; o curbă
   trece doar dacă miezul ei e drept (fără ~0.8 S la capete, unde se poate agăța de un cap), deci nu un arc (cifra „6”
   dintr-o măsură 6/8 nu mai e tijă). Întâi o filtrare rapidă (lungime, poziție față de portativ, nu bară de măsură),
   apoi capetele: sonde ieftine `inspectRegion` la fiecare capăt (o tijă se poate opri puțin înaintea capului; un cap
   gol desenat din arce devine întreg; arcele unui cap gol tăiat de o linie de portativ se adună la loc), încă o pereche
   de-a lungul tijelor lungi (acorduri), iar `inspectAlong` doar unde sondele nu răspund (o linie scurtă, cât un bemol,
   fără nimic găsit). O tijă se prinde de cap pe o parte a lui (centrul capului la ≥ 0.3 S lateral). Capătul cu capete e cel liber de grinzi; la un
   acord se adaugă capetele lipite de-a lungul tijei (la ≥ 2 S de capătul liber) sau unele de altele dincolo de capăt;
   un cap atins de două tije e al celei al cărei capăt e mai aproape (la egalitate, al amândurora: unison). Secunda
   lipită (o pată centrată pe tijă, cât două capete, chiar dacă extractorul a făcut din ea o bară scurtă și groasă) se
   desparte în două capete, câte unul de fiecare parte. Pentru fiecare legătură: tija, capul (și masa globală din
   inspect.js, dacă există), partea (stânga / dreapta în sensul timpului), capătul tijei (sus / jos), gol / plin, `v`.
   La capătul cu grinzi nu există capete: nicio masă la mai puțin de 1.2 S de grinda cea mai interioară a teancului
   de acolo (literele unui „tr” scris peste grindă) — o „grindă” care e chiar pata capului nu contează. La capătul
   cu capete trebuie să fie măcar un cap cu chiralitatea unei note (jos-stânga / sus-dreapta) sau centrat pe tijă:
   o trăsătură scurtă cu o masă doar pe partea „interzisă” (litera t lângă r) nu e tijă. Un cap gol nu are nicio
   linie perpendiculară care să-i treacă prin gaură (o tijă se prinde de marginea capului; o „gaură” străbătută e
   bucla dintre tijă și steag, burta unui bemol sau cutia unei alterații).
4. **Grinzi.** Linii groase (≥ 0.25 S și ≥ 2 × grosimea tipică a tijelor) sau mase alungite, cel mult 35° față de
   portativ; bucățile coliniare ale aceleiași grinzi se unesc. Nu sunt grinzi: bucățile coliniare cu o linie de
   portativ (≤ 3°, la ≤ 0.25 S de aceeași linie pe toată lungimea) care nu sunt clar mai groase decât ea
   (sub max(0.3 S, 2 × linia cea mai subțire) — o grindă adevărată care stă pe o linie are ~0.5 S și rămâne) și nici
   barele alterațiilor. O tijă se termină la grinda cea mai din afară: un
   capăt are grinzi doar dacă una îl atinge chiar acolo; celelalte se adaugă din aproape în aproape (paralele, la
   ≤ 1.2 S una de alta). `beamCount` = câte înălțimi distincte (≥ 0.5 S între ele), cu tot cu cârligele scurte.
   Grupuri de grinzi: tijele legate prin aceeași grindă.
5. **Steaguri** (pe tijele fără grindă, doar la capete pline): o „grindă” prinsă de o singură tijă e un steag; apoi
   liniile și masele lipite de tijă (≤ 0.3 S), întinse spre dreapta (sensul timpului), dar doar în lanțul care pleacă
   din capătul liber: prima la ≤ 1 S de el, fiecare următoare la ≤ 1 S de cea dinainte (o bară care taie tija mai
   departe — mijlocul unui diez, bara literei t — nu e steag). Fiecare steag
   traversează o singură dată dreapta paralelă cu tija aflată la 0.4 S spre dreapta; traversările la ≥ 0.45 S una de
   alta = `flagCount` (1 optime, 2 șaisprezecime…).
6. **Alterații.** Diez / becar: două linii subțiri paralele, la 0.25–0.9 S una de alta, și două bare (linii mai groase
   decât liniile portativului, sau mase alungite, culcate; o masă mică, sub 0.9 S, poate fi și rotundă — decide doar
   așezarea ei între cele două linii) care ajung la amândouă — barele care ies de ambele părți = diez, cele care închid
   o casetă, cu liniile decalate = becar. Se caută oriunde lângă portativ, și pe liniile suplimentare. Liniile de
   portativ nu sunt bare: pot doar completa un diez așezat într-un spațiu (acolo barele cad pe linii și, la rezoluție
   mică, extractorul le înghite în ele) — una, lângă o bară adevărată care trece de ambele linii și e paralelă cu
   portativul (≤ 40°), sau amândouă, dacă sunt două linii consecutive care taie ambele verticale, iar verticalele sunt
   aliniate; niciodată la becar. În zona cheii (primii 3.5 S) nu sunt alterații. Bemol: o linie cu o singură burtă mică, goală (sau mult mai mică decât capetele
   paginii), jos-dreapta. Fiecare se leagă de capul de la dreapta ei (≤ 4 S), la aceeași înălțime (± 0.4 S), și prin
   el de tijă; fără cap, la începutul portativului (≤ 12 S, înaintea primului cap) = armură.
7. **Note întregi:** mase goale, ovale (~1.25–2.2 × 0.75–1.6 S), cu o singură gaură centrată, libere (nicio tijă și
   nicio linie perpendiculară nu le atinge), în banda portativului — iar în afara lui (|v| ≥ 3) doar lângă o linie
   suplimentară. Și dintr-o sondă locală acolo unde un inel a fost rupt de extractor în bucăți scurte.
8. **Puncte de prelungire:** mase mici, pline, rotunde, libere, la 0.15–1.8 S de marginea dreaptă a capului, la aceeași
   înălțime (± 0.3 S) — sau, pentru un cap pe linie, în spațiul vecin (± 0.5 S); al doilea punct la dreapta primului.
   Un punct deasupra / dedesubtul unui cap (staccato) nu e de prelungire.
9. **Pauze de măsură** (`barRest`): un dreptunghi plin, culcat pe portativ, în interiorul lui, lipit pe o singură parte
   a unei linii: atârnat sub linie = 4 timpi, așezat pe linie = 2 timpi.
10. **Durate** (în pătrimi, pe fiecare cap): întreagă 4, cap gol cu tijă 2, cap plin 1 / 2^(grinzi + steaguri); un punct
    ×1.5, două ×1.75.
11. **Bare de măsură, măsuri, sisteme.** Barele (subțiri sau groase) leagă liniile de margine ale unuia sau mai multor
    portative consecutive (bucățile tăiate de liniile portativului se lipesc întâi la loc); una subțire peste un singur
    portativ, fără altă bară lângă ea, nu e bară doar dacă e tija unei note: are o grindă lipită la un capăt (o linie
    dreaptă, groasă, culcată, care o traversează chiar acolo și pleacă ≥ 1 S spre o altă tijă) sau un cap de notă cu
    chiralitatea unei note. O alterație sau un steag din apropiere nu contează. Barele de lângă una alta (≤ 0.9 S) formează o bară: simplă, dublă, finală (subțire + groasă), de început
    (groasă + subțire) sau groasă. O bară peste mai multe portative le pune în același sistem. Fiecare portativ se
    împarte în măsuri, în ordinea timpului; tijele, capetele, pauzele și alterațiile primesc măsura lor.
12. **Alterațiile din cerneala locală (a doua părere).** Glifa = masa de cerneală locală (`inspectRegion`) din jurul
    alterației (sau din fața unui cap fără alterație); verticalele ei se măsoară pe imagine, ca treceri verticale de
    cerneală, oricât de rupte le-ar fi dat extractorul: două verticale de lungimi asemănătoare, la 0.3–1.0 S, aliniate
    = diez, decalate amândouă în același sens (≥ 0.4 S în medie) = becar; una singură cu o gaură = bemol (părere
    slabă). O verticală care iese din fereastra de ± 2.2 S e o tijă sau o bară, nu a alterației. Cele două păreri se
    combină: de acord → încredere mai mare; în dezacord, cerneala cu două verticale clare câștigă și liniile rămân
    alternativa. Un cap fără alterație, cu o glifă clară (două verticale + gaura casetei) în fața lui, primește
    alterația din cerneală (`source: 'cerneală'`).
13. **Legato-uri (`slurs`) și legături de prelungire (`ties`).** Un arc = curbe și drepte subțiri înlănțuite capăt la
    capăt (extractorul rupe un arc la tijele pe care le traversează), cu toate punctele de aceeași parte a coardei
    (săgeata 0.08–0.6 din coardă), coarda culcată (≤ 45°), în banda portativului, nu prin mijlocul unui cap. Capetele
    lui se leagă de capetele de notă de lângă ele (≤ 1 S de marginea capului). **Tie**: două capete diferite,
    consecutive pe aceeași poziție, coarda aproape paralelă cu portativul (încrederea crește dacă e bombat opus
    tijelor); **slur**: celelalte arce prinse de măcar un cap, sau lungi (≥ 3 S); `continues` = arcul trece pe rândul
    următor. Fiecare cu `fromHead`, `toHead`, `confidence` și alternativa (tie ↔ slur).
14. **Contractul pentru Stratul 4 („creierul matematic”).** Nicio decizie nu aruncă informația:
    - `confidence` (0..1) pe capete, tije, grinzi, alterații, puncte, pauze, note întregi, ties, slurs — din calitatea
      potrivirii geometrice (aria și alungirea capului față de cel tipic al paginii, lungimea și grinzile tijei,
      grosimea / lungimea / tijele grinzii, cele două păreri la alterații, cât de aproape sunt capetele de arc…);
    - `alternatives` acolo unde ambiguitatea e reală: ♯ / ♮ / ♭ (cu probabilitate), `beamCount − 1` când o grindă a
      tijei e o masă sau o bucată scurtă, `flagCount ± 1` când o traversare stă la pragul de 0.45 S, cap plin / gol,
      pauză de 4 / 2 timpi, tie / slur;
    - pe măsură, `unclaimed.lines` și `unclaimed.masses`: tot ce e în cutia măsurii (± 5 S) și n-a fost explicat de
      niciun simbol (cu poziția `u, v`, lungimea / grosimea / unghiul în S, aria și mărimea masei); liniile
      suplimentare sunt recunoscute și nu apar acolo (`ledgerLines`);
    - `measure.beatSum`: suma preliminară a duratelor, în pătrimi, pe axa timpului (evenimentele simultane — un acord,
      două voci aliniate — contează o dată), cu defalcarea pe tije în sus / în jos, note, pauze și `expected` = durata
      cea mai frecventă a unei măsuri pe pagină;
    - `measure.signals`: semnalele de imposibilitate locală — `tijă-fără-cap`, `masă-liberă` (cât un cap, fără tijă și
      fără forma unei note întregi), `suprapunere` (două capete în același loc), `alterație-fără-cap`, `voci-inegale`,
      `durată-neobișnuită` (suma nu se închide cu durata obișnuită).

### dialog.js — canalul ochi ↔ mate (Stratul 4, pe măsură)

`DialogFactory().runGraph(graf, prepareInspect, image, { meterQuarters })` → pentru fiecare măsură: `verdict`
(`dovedit` / `cel mai probabil` / `contradicție`), `transcript` (replicile, în ordine) și `solution` (durata fiecărei
figuri). Două părți vorbesc până rămâne o singură soluție:

- **Ochiul** spune doar ce măsoară: întâi graful din relations.js (metoda 1), iar la cerere se uită mai atent, direct
  pe imagine și pe cerneala locală (metoda 2: cerneala din mijlocul capului, trecerile grinzilor / steagurilor lângă
  capătul liber al tijei, petele mici și rotunde de la dreapta capului). Fiecare răspuns are o încredere; ce trece de
  85% e spus ca fapt.
- **Mate** știe cât durează măsura (cea dată sau cea mai frecventă pe pagină) și cum se compune o durată: cap plin =
  pătrime / 2^(grinzi + steaguri), cap gol = doime, punctele ×3/2 și ×7/4; o pauză poate fi și „nu e pauză”.
  Numără EXACT toate combinațiile care închid măsura (DP pe figuri × timp scurs, în tick-uri întregi — 1024 pe notă
  întreagă), spune cazurile, deduce ce e forțat în toate și, unde mai rămân variante, întreabă atributul care
  desparte cel mai bine cazurile (entropia greutăților). Figurile cu capetele pe același u sunt un acord: aceeași durată.

Discuția de bază: ochiul — „am găsit 3 bețe, fără grinzi; care-s cazurile?”; mate — „1+1+2, 1+2+1, 2+1+1. Tu ce
ai?”; ochiul — „primele 2 sunt pline”; mate — „atunci ultimul e gol, deci doime: 1+1+2, soluție unică”. Când măsura
nu se închide, mate caută cel mai mic set de fapte care, schimbate, o închid (întâi cele mai puțin sigure) și cere
reverificarea exact acolo. **Regula de onestitate**: mate nu trece niciodată peste o observație sigură a ochiului —
dacă ochiul ține la ce a văzut, faptul rămâne, iar dacă nu mai e nimic de reverificat, verdictul e „contradicție”
(lipsește ceva, e ceva în plus sau bara e greșită), nu o soluție inventată. În pagină, numărul fiecărei măsuri arată
verdictul (✓ / ? / ✗), iar fișa unei tije arată dialogul măsurii ei și durata hotărâtă. Limite: fără tuplete și fără
voci separate deocamdată; cerneala neexplicată (o pauză ratată) nu intră încă în discuție.

`brain.js` (primit separat) e un solver mai general (tuplete, voci, înălțimi, legături peste bare), încă neintegrat;
`node test/brain.js` — testul lui 4 („nu minte”) pică așa cum a fost primit.

Aceeași imagine + aceleași setări = exact același rezultat, de fiecare dată.

## Precizie măsurată

`node test/run.js` generează imagini cu geometrie cunoscută exact (anti-aliasing prin supra-eșantionare 8×8)
și verifică rezultatul. Pe 56 de drepte (grosimi 0.5–13 px, 8 unghiuri):

| ce | eroare maximă |
|---|---|
| poziția centrului | < 0.15 px |
| unghiul | < 0.1° |
| grosimea (cu „aceeași cerneală”) | < 10 % |

Plus: cerc închis cu raza găsită la ±0.01 px, linii întrerupte și punctate legate într-o singură linie,
intersecții în X traversate corect, dreptunghi → 4 drepte, linii în zgomot puternic, contur de disc (mod Margini),
și scene 2D verificate prin `inspect.js` (mase cu elipsa la ±1 px, punct lipit despărțit la talie, cap gol).

`node test/invariance.js` (cu `REAL_IMG=imagine.json` pentru un decupaj dintr-o pagină reală): invarianța la
rotație (0°, 19°, 37°), la scară (0.5×, 1×, 2×), ne-interferența lui `inspect.js` și estimarea zgomotului pe
pagini dense (linii la 4 px, hașură încrucișată la 3 px, hârtie cu fibră). Criteriile sunt scrise în capul fișierului.

`node test/dialog.js`: canalul ochi ↔ mate — exemplul cu 3 bețe (1+1+2 dedus), întrebările până la o soluție,
reverificarea (și contradicția când ochiul își confirmă observația), plus ochiul real pe partitura sintetică (primele
două măsuri: dovedit, cu duratele desenate).

`node test/relations.js` (cu `REAL_IMG=imagine.json [REAL_CROP='[x,y,w,h]']` și pe un decupaj real): rulează
lines.js → inspect.js → relations.js pe o partitură desenată analitic la 0° și la 19° — un sistem de două portative
(armură, pătrimi, doime goală, optimi și șaisprezecimi cu grinzi, cu steaguri, note cu un punct și cu două, un staccato,
o notă întreagă, pauzele de 4 și de 2 timpi, diez / bemol / becar, acord, secundă lipită, bare simple, dublă și finală,
una peste ambele portative) — și verifică: graful la 0° e cel desenat; la 19° `thetaStaff` s-a rotit cu 19°, `S` e
același, legăturile, sistemele, măsurile, tipurile de bare, steagurile, punctele, notele întregi, pauzele și duratele
sunt aceleași, tijele potrivite una câte una au aceleași capete, grinzi, steaguri, sens și alterații; iar rezultatul
lui lines.js (înghețat), masele lui inspect.js și imaginea rămân identice după relations.js.

`node test/run.js --png` scrie și imagini de control în `test/out/`.
`node test/photo.js` rulează o scenă de tip fotografie (bețe umbrite pe fundal texturat) și măsoară timpul.

## Fișiere

- `index.html`: interfața (un singur fișier, fără biblioteci externe; doar fonturi).
- `lines.js`: extractorul de linii (1D).
- `inspect.js`: inspecția 2D locală (mase, capete), doar citire.
- `relations.js`: stratul 3, relațiile muzicale (portative, tije, capete, grinzi, alterații), doar citire.
- `test/`: generatorul de imagini sintetice și testele.

## Limite cunoscute

- La fotografii, umbrele și marginile puternice sunt și ele linii (corect, dar uneori nedorit):
  alege polaritatea potrivită (doar închise / doar deschise) și crește „Lungime minimă”.
- Linii foarte apropiate și paralele (sub ~2 px între ele) pot fi văzute ca una singură, mai groasă.
- Sub limita de eșantionare (linii mai scurte decât ~6σ₀, sub 1 px grosime) rezultatul nu poate fi invariant la
  scară: pe o imagine mărită artificial apar bucăți scurte care la rezoluția originală nu se pot măsura.
- O linie subțire gri lângă cerneală neagră primește grosimea raportată după cerneala neagră din jur (A = grosime ×
  contrast nu se poate despărți altfel sub limita de eșantionare).
- `inspect.js`: trei inele lipite unul de altul, fiecare tăiat de câte o linie, nu sunt încă despărțite corect.
- `relations.js` depinde de ce găsesc straturile de dedesubt: un diez rupt în bucăți scurte și groase (fără cele două
  linii subțiri) nu e recunoscut; la rezoluție mică (≈ 8 px între liniile portativului) un becar cu liniile rupte
  poate apărea ca bemol, o bucată scurtă de grindă poate fi citită drept steag, iar bara literei t lipită de o tijă
  drept încă o grindă; un steag care pornește din mijlocul unei tije comune (două voci pe aceeași linie) nu se
  numără; o cifră de măsură (ex. „6”) poate apărea ca notă; în coloane cu două voci,
  capetele din mijloc se pot împărți altfel între tije după o rotație; o bară de măsură deschisă la culoare se poate
  pierde (în lines.js) pe o imagine reeșantionată. Legato-uri: un arc lung, la rezoluție mică, iese uneori din
  lines.js ca mai multe coarde drepte care se suprapun (nu capăt la capăt) — acela nu e încă înlănțuit, iar arcele
  mici lipite de grinzi se pierd. Cerneala alterațiilor: o verticală lipită de o tijă sau de o grindă (care trece
  mai departe) nu e măsurată; atunci decide doar părerea liniilor. `beatSum` e preliminar: nu știe măsura (4/4, 3/8…)
  și presupune că evenimentele simultane sunt aliniate pe `u`. Timpul relations.js: ~1.5–2.5 s pe o pagină de cor,
  ~3–4.5 s pe una densă (din care ~0.8 s masele globale ale lui inspect.js); stratul se calculează doar la cerere.
