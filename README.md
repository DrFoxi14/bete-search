# Căutare Bețe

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
- **Export**: JSON (toate punctele fiecărei linii, masele și capetele din inspect.js) sau CSV (rezumat).
- **De ce?** (lângă zoom): atingi cerneala unde lipsește o linie și pagina spune ce s-a întâmplat acolo:
  e hârtie, e o pată, e o bucată urmărită și aruncată (prea scurtă, prea groasă față de lungime, nevăzută
  ca linie, dublură), sau punctele de linie au fost aruncate (contrast prea mic, ceață între trăsături
  apropiate…) — cu sugestia de setare care ar putea ajuta.

## Cum funcționează (pe scurt)

Două module, fiecare o singură funcție fără dependențe (merg identic în pagină, într-un Web Worker și în Node):

- **`lines.js` — extractorul 1D.** Găsește DOAR linii: drepte, curbe, închise, întrerupte, punctate. Nu caută
  pete sau cercuri și nu are reguli de domeniu (nimic despre note, portative, litere).
- **`inspect.js` — inspecția 2D, separată.** Primește imaginea și rezultatul lui `lines.js` STRICT pentru citire
  (un test îngheață obiectele și verifică că nu se schimbă nimic) și răspunde la întrebări locale: unde e cerneala
  neexplicată de linii (mase: centru sub-pixel, arie, elipsă potrivită cartezian Halír–Flusser / Fitzgibbon pe
  conturul exterior, plină sau goală, elipsa găurii), ce e lipit de capătul unei linii, ce mase sunt într-un disc.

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
   găsise; o linie scurtă găsită pe jumătate e înlocuită de ramura întreagă.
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

`node test/run.js --png` scrie și imagini de control în `test/out/`.
`node test/photo.js` rulează o scenă de tip fotografie (bețe umbrite pe fundal texturat) și măsoară timpul.

## Fișiere

- `index.html`: interfața (un singur fișier, fără biblioteci externe; doar fonturi).
- `lines.js`: extractorul de linii (1D).
- `inspect.js`: inspecția 2D locală (mase, capete), doar citire.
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
