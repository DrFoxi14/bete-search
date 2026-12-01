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
  contrast minim, gol maxim, toleranța pentru „dreaptă”, colțuri. Rezultatul se recalculează singur.
- **Export**: JSON (cu toate punctele fiecărei linii și cu petele) sau CSV (rezumat).
- **De ce?** (lângă zoom): atingi cerneala unde lipsește o linie și pagina spune ce s-a întâmplat acolo:
  e hârtie, e o pată, e o bucată urmărită și aruncată (prea scurtă, prea groasă față de lungime, nevăzută
  ca linie, dublură), sau punctele de linie au fost aruncate (contrast prea mic, ceață între trăsături
  apropiate…) — cu sugestia de setare care ar putea ajuta.

## Cum funcționează (pe scurt)

Totul e în `lines.js`, o singură funcție fără dependențe, care merge identic în pagină, într-un Web Worker și în Node.

1. **Gri.** Imaginea devine luminozitate 0…1 (transparența = alb).
2. **Mai multe scări.** Derivate gaussiene de ordinul 1 și 2 la σ = 1, 1.4, 2, 2.8, 4, … (pași de √2).
   Scările mari se calculează pe imaginea mediată pe blocuri d×d, deci rapid. Așa nu contează grosimea.
3. **Centrul sub-pixel (Steger, 1998).** Matricea Hessiană dă direcția normalei; pe acea direcție,
   centrul liniei e unde derivata întâi trece prin zero: `t = −(∇I·n) / (nᵀHn)`. Dacă centrul cade în
   pixelul curent, punctul există, cu coordonate cu zecimale. Petele rotunde (linii punctate) sunt
   găsite separat, ca extrem 2D.
4. **Verificare pe profilul brut.** De-a lungul normalei se citește imaginea nenetezită:
   aria „cernelii” / contrast = **grosimea** (merge și sub 1 px, datorită anti-aliasing-ului),
   centrul de masă = **poziția finală**. Unde nu e cerneală reală, punctul se aruncă
   (așa dispare „ceața” de la netezire dintre obiecte apropiate).
5. **Urmărire cu histerezis.** Din cel mai puternic punct se merge pas cu pas pe tangentă la vecinul
   cel mai potrivit (distanță + abatere laterală + diferență de direcție). Prag înalt pentru pornire,
   prag mic pentru continuare. Pragurile cresc automat cu zgomotul imaginii (estimat robust, Immerkær).
6. **Goluri.** Capetele care se continuă unul pe altul (paralele, pe prelungire, apropiate) se leagă.
   Petele aliniate la distanțe regulate formează linii punctate.
7. **Dreapta ca model.** O dreaptă găsită se prelungește exact pe direcția ei cât timp e cerneală sub ea,
   inclusiv pe sub alte obiecte (cap de notă, grindă, pauză), până reapare hârtia albă. Cârligele de la
   capete se taie, cocoașele scurte din interior se readuc pe dreaptă.
8. **A doua trecere („decojire”).** Liniile subțiri (portativ, tije, bare de măsură) se șterg acolo unde
   se văd singure, cu hârtie de ambele părți, și se caută din nou doar în zonele unde a rămas cerneală groasă
   lipită de ele. Așa apar trăsăturile groase ascunse sub linii subțiri: barele unui diez puse chiar pe o
   linie de portativ și tăiate de tije.
9. **Scheletul (litere, chei).** Unde trăsăturile se lipesc într-o pată (un „A” mic și gros, cheia sol),
   profilul transversal nu mai e bun. Cerneala se binarizează la jumătatea drumului hârtie → cerneală,
   se subțiază uniform din margini (Zhang–Suen) până la 1 px și se taie în ramuri la îmbinări. Mustățile
   scurte de la colțurile groase se taie (după cât ies din discul îmbinării), vârful unui „A”/„V” se
   păstrează, ramurile care trec drept printr-o îmbinare se unesc. Fiecare punct se mută sub-pixel în
   centrul cernelii de pe normală. Se adaugă doar ramurile (sau porțiunile) pe care prima trecere nu le
   găsise; o linie scurtă găsită pe jumătate e înlocuită de ramura întreagă.
10. **Pete.** Cerneala groasă în toate direcțiile (capete de note, puncte de prelungire, bila cheii sol)
   nu e linie, dar se raportează separat: centrul sub-pixel, elipsa echivalentă (din momentele cernelii),
   înclinarea și aria. Nucleul unei pete e cerneala aflată la ≥ 2 px de hârtie, groasă undeva de ~5 px,
   care nu stă pe corpul unei linii la fel de groase (grinzi, barele diezilor) și umple aproape toată
   elipsa ei (o buclă groasă de cifră, nu). Punctele mici și izolate, rotunde, sunt și ele pete.
   Dacă din pată ies două cioturi subțiri, pe direcții opuse și pe aceeași dreaptă (linia suplimentară a
   unui „do” care taie capul notei), ele devin o singură linie care trece pe sub pată. Două capete lipite
   (acord de terță) se despart după vârfurile distanței până la hârtie (cumpăna apelor); liniile care se
   termină într-o pată se taie la marginea ei. Petele mici și rotunde sunt „puncte”. O bilă de pauză sau un cap
   pus pe portativ se măsoară și fără linia portativului; o bilă cu un cârlig gros lipit, după „deschidere”
   (fără bucățile de ≤ 2 px). Un cap contopit cu vecinul (imagini alb-negru mici, fără talie între ele) primește o
   a doua șansă: fără pixelii petelor vecine, o fereastră cât un cap tipic de pe pagină. La sfârșit, din cerneala
   rămasă neexplicată se iau bucățile mici, rotunde și pline, mărginite mai ales de hârtie: punctul de
   prelungire lipit de capul notei și de tijă.
11. **Inele.** O gaură albă mică (căutată și pe imaginea decojită, unde portativul din gaură e șters),
   înconjurată de cerneală ovală, fără latură dreaptă lungă și nemărginită de trăsături groase deja găsite
   (capul gol al unei doimi, litera „o”), devine o singură curbă închisă pe mijlocul cernelii: o elipsă
   potrivită robust, ca tija sau portativul lipite de cap să n-o strâmbe. Într-un acord de doimi, capul pus
   chiar pe o linie a portativului are gaura tăiată în două de linie; cele două jumătăți se lipesc la loc
   (linia se șterge doar între ele) — dar numai dacă gaura lipită nu atinge și o altă linie a portativului
   (atunci ar fi spațiul dintre două tije, nu un cap).
12. **Dreaptă sau curbă.** Traseul se rupe la colțuri (cotitură bruscă *și* persistentă) și acolo unde
   grosimea sare brusc între două porțiuni drepte aflate aproape în prelungire (o grindă care se suprapune
   la capăt cu linia portativului: grinda și portativul sunt linii diferite; un ciot scurt e tăiat doar dacă
   stă culcat de o singură parte a liniei). Un capăt lung care pleacă de pe o dreaptă se desprinde ca linie
   separată, iar două bucăți scurte care se ating cap la cap și împreună fac un arc de cerc devin o curbă
   (o legătură mică dintre două note, care pornește chiar din linia portativului) — sau care s-au rupt chiar unde
   le traversează o linie lungă (un legato peste portativ). Un punct de scară mare al cărui profil brut are goluri
   albe pe dinăuntru (grinzile unui grup de note de 1/32, despărțite de câte un pixel alb) nu e o linie groasă:
   sunt mai multe linii, iar cele fine din el rămân. Fiecare bucată
   primește o dreaptă prin cele mai mici pătrate (PCA): dacă niciun punct nu se abate peste toleranță,
   e **dreaptă**; altfel **curbă** (iar dacă seamănă cu un arc, primește și raza, prin potrivire de cerc).

Aceeași imagine + aceleași setări = exact același rezultat, de fiecare dată.

## Precizie măsurată

`node test/run.js` generează imagini cu geometrie cunoscută exact (anti-aliasing prin supra-eșantionare 8×8)
și verifică rezultatul. Pe 56 de drepte (grosimi 0.5–13 px, 8 unghiuri):

| ce | eroare maximă |
|---|---|
| poziția centrului | < 0.15 px |
| unghiul | < 0.1° |
| grosimea (cu „aceeași cerneală”) | < 10 % |

Teste construite după cazuri reale din partituri: linie gri subțire printr-o grilă de linii negre,
portativ cu bemoli și pauză lipită de linie, diez cu barele pe liniile portativului.

Plus: cerc închis cu raza găsită la ±0.01 px, linii întrerupte și punctate legate într-o singură linie,
intersecții în X traversate corect, dreptunghi → 4 drepte, linii în zgomot puternic, contur de disc (mod Margini).

`node test/run.js --png` scrie și imagini de control în `test/out/`.
`node test/photo.js` rulează o scenă de tip fotografie (bețe umbrite pe fundal texturat) și măsoară timpul.

## Fișiere

- `index.html`: interfața (un singur fișier, fără biblioteci externe; doar fonturi).
- `lines.js`: algoritmul.
- `test/`: generatorul de imagini sintetice și testele.

## Limite cunoscute

- La fotografii, umbrele și marginile puternice sunt și ele linii (corect, dar uneori nedorit):
  alege polaritatea potrivită (doar închise / doar deschise) și crește „Lungime minimă”.
- Linii foarte apropiate și paralele (sub ~2 px între ele) pot fi văzute ca una singură, mai groasă.
- Imaginile mari se procesează implicit la 1600 px pe latura lungă (setabil); coordonatele raportate
  sunt mereu în pixelii imaginii originale.
