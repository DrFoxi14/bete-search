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
- **Setări**: profil Desen / Fotografie, linii închise / deschise / ambele, grosime min–max,
  contrast minim, gol maxim, toleranța pentru „dreaptă”, colțuri. Rezultatul se recalculează singur.
- **Export**: JSON (cu toate punctele fiecărei linii) sau CSV (rezumat).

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
7. **Dreaptă sau curbă.** Traseul se rupe la colțuri (cotitură bruscă *și* persistentă). Fiecare bucată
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
