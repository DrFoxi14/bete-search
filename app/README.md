# IDSR · aplicația locală

Reconstrucție 1:1 a unei imagini de partitură cu motorul C++17 (`port/cpp17`, `INSPECT=0`), salvată în formatul
nativ `.idsr` v1 (`docs/idsr-format-v1.md`) și afișată în browser exact la coordonatele din fișier — fără re-paginare.
Zero dependențe npm, zero build pentru interfață (HTML + CSS + JS simplu).

## Pornire

Din rădăcina depozitului:

    node app/server/server.js            # http://127.0.0.1:8765/
    node app/server/server.js --open     # la fel, și deschide browserul
    node app/server/server.js --port=0   # un port liber (afișat pe prima linie: „IDSR app: http://…/”)

La pornire, serverul verifică binarul `port/cpp17/build/idsr-app` (amprenta surselor + `INSPECT=0`) și, dacă lipsește
sau e vechi, îl construiește singur cu `OUT=build/idsr-app INSPECT=0 ./build.sh` (~1 minut prima dată). Binarul
`build/idsr` al testelor (cu inspect) rămâne neatins. Serverul ascultă doar pe 127.0.0.1.

## Ce face

- **Imagine…** / tragere și plasare a unui PNG / JPG / WebP: browserul o decodează pe un `<canvas>` în `rgba8`,
  `POST /api/reconstruct` → motorul C++ → octeții `.idsr`, decodați în browser (`idsr-decoder.js`).
- **Metru** (Auto / 4/4 / 3/4 / 2/4 / 6/8) și **Scară** (dpi, opțional → `calibrated_paper`) înainte de reconstrucție;
  schimbarea metrului reconstruiește imaginea curentă.
- **Demo**: scenele Pen Test reprezentative (C0#1, P1#1, P2b#1, P5#1, P8#4, C1#1, P8#2, P4c#2, P7#1) și două partituri
  sintetice de trei măsuri — imaginea sursă și `.idsr`-ul ei.
- **Open .idsr** / **Download .idsr**: local, fără server. Un `.idsr` nu conține imaginea; **Imagine pentru
  suprapunere…** o atașează (refuzată dacă dimensiunile nu sunt exact cele ale sursei).
- Randare SVG 1:1 din GEOM: liniile portativelor (primitivele fiecărui rând, cu grosimea lor), barele, tijele, grinzile
  libere (capetele lor, nu ale tijelor), capetele (elipsa momentelor; pline / goale). Zoom cu rotița, pan prin
  tragere, **Reset View**; **Overlay** 0–100 % și comutatorul **Original / Suprapus / Digital**.
- Inspectorul de onestitate (AMBG): benzile măsurilor colorate după verdict (`dovedit` discret; `rezolvat-prin-ecuație`,
  `ambiguu`, `contradicție`, `necitit`, `gol` evidențiate), simbolurile colorate după verdictul măsurii lor; clic pe o
  măsură / notă / tijă / grindă / bară → datele exacte din MUSC + AMBG (Rat-uri exacte, lipsă / exces, citiri,
  variabile, detaliul Stratului 4, semnale); alternativele Stratului 3 (`grindă-ambiguă`, `umplere-ambiguă`,
  `cap-sau-acord`, `contradicție-umplere`) se comută vizual. Fila **Măsuri**: toate verdictele; fila **Fișier .idsr**:
  antetul și tabelul chunk-urilor (tag, offset, octeți, obiecte).
- Redare din PERF (`player.js`, Web Audio): sintetizator aditiv (pian electric curat, ADSR), Play / Pause / Stop,
  BPM, cursor sincronizat peste randarea 1:1 și notele care sună evidențiate. Măsurile nerezolvate nu se redau
  (tăcere de lungimea lor, dacă metrul e cunoscut).
- **Export SVG 1:1** (în mm când scara e calibrată).
- **Microscop** (până la 50 000 %, adică 500×): zoom cu rotița centrat pe cursor (sau `+` / `−`). Pixelii originalului se
  desenează pe un canvas fără netezire de la 100 % în sus (pătrățele exacte). De la 800 % apare grila pixelilor, pe
  marginile lor (`x ± 0.5`, `y ± 0.5`, cu centrul pixelului `i` la `i`; fiecare a zecea linie mai apăsată). În bara de
  jos: pixelul de sub cursor `(x, y)`, `RGB` (și `A` dacă nu e opac) exact din imaginea sursă, plus griul motorului
  (`0.299·R + 0.587·G + 0.114·B`, compus pe alb, float32), în 0–255 și ca valoare a motorului. Modul **Original**
  (tasta `1`) ascunde GEOM și benzile: rămân doar pixelii și, dacă e bifat, stratul S1.
- **S1 · Linii brute** / **S1 · Graf**: Stratul 1 brut, direct din motor (`POST /api/debug-s1`), independent de GEOM și
  de `.idsr`. Se încarcă la cerere (sau în paralel cu reconstrucția, dacă bifa e deja pusă) și se vede și când pagina e
  `niciun-portativ`. Fiecare primitivă are axa (1,25 px pe ecran la orice zoom), capetele marcate (puncte de 6 px) și
  conturul benzii de grosime a motorului (± grosime/2). Graful are muchiile, nodurile colorate după tip (end, junction,
  attach, corner, dot) și masele: în microscop doar conturul pixelilor lor, ca să nu le schimbe culoarea. Clic pe o
  primitivă / nod / muchie / masă → inspectorul (id, capete, lungime, grosime, unghi, contrast, goluri, unde e folosită
  în GEOM; legături nod ↔ muchie ↔ linie ↔ masă). Masele imaginilor pe care motorul le-a micșorat intern se desenează
  cu pixelii procesați (`stats.scaleX × scaleY`), deci tot exact.
- Scurtături: `Space` play / pauză, `1` / `2` / `3` Original / Suprapus / Digital, `0` Reset View, `+` / `−` zoom ×2,
  `Esc` deselectare.

## API

| Cerere | Răspuns |
|---|---|
| `POST /api/reconstruct` — corp: o linie JSON `{"width","height","format":"rgba8","meter"?,"source":{"name"}?,"scale":{"precision","mmPerUnit"}?}` + `\n` + `width·height·4` octeți | `200` `application/octet-stream` (octeții `.idsr`); `400` cerere greșită, `413` prea mare, `422` motorul a refuzat imaginea — mereu `{"error":"…"}` |
| `POST /api/debug-s1` — același corp ca `/api/reconstruct` | `200` JSON compact (`app/server/debug-s1.js`): `stats`, `lines` (`id`, `type`, `seg` = capetele, `thickness`, `angle`, `length`, `contrast`, goluri…; `points` doar la curbe), `graph` (`nodes`, `edges` cu punctele lor, `masses` cu `runs` plate, `gaps`), `counts`. Copiat neschimbat din `idsr-app --batch` (fără inspect); gzip dacă clientul îl acceptă. Nu atinge `.idsr`-ul |
| `GET /api/health` | motorul (`src`, `inspect:false`) și versiunea formatului |
| `GET /api/demos`, `GET /api/demos/:id` | lista / metadatele unui demo |
| `GET /api/demos/:id/image.png`, `GET /api/demos/:id/scene.idsr` | imaginea sursă / reconstrucția ei |

## Limite cunoscute (v1)

- Pagini mari (testate cu benzi sintetice de 3 măsuri, 2026-12-09): **26 de sisteme cu câte un portativ** (666 × 3718)
  → 26 / 26 portative, 78 de măsuri, 312 / 312 capete, ~2,2 s, `.idsr` de 269 KB. **13 sisteme de pian cu barele peste
  2 portative** → `niciun-portativ` (0 portative; limita sistemelor cu mai multe portative a motorului). Aceeași pagină
  mărită ×2 / ×3 (cel mai apropiat pixel, 10–22 Mpx, motorul micșorează intern peste 6 MP) → contradicții și note
  pierdute (×2: 26 de contradicții, 286 / 312 capete; ×3: 14 contradicții, 4 necitite). Stratul S1 brut al unei astfel de
  pagini are ~2,4 MB de JSON (~0,5 MB gzip) și ~30 000 de elemente SVG cu tot cu graful.
- PERF folosește provizoriu Fa pe linia 4 sau Sol pe linia 2. Pentru Do fără reper oprește notele.
  Dacă lipsește cheia, inspectorul arată treptele, iar audiția presupune Sol. Nu aplică schimbări de cheie, armură sau alterații. Tempo 120 BPM,
  velocity 80; vocile sunt monofonice pe portativ (acordul = capetele aceluiași eveniment).
- Demo-urile sunt reconstruite din PNG-ul pe 8 biți servit (exact ce vede browserul); Pen Test judecă imaginea float a
  scenei, iar cuantizarea schimbă rezultatul în 3 din 39 de scene (P2c#1, P3#2, P8#2).
- Ce nu vede motorul nu apare: sistemele cu mai multe portative legate doar de bare lungi, armurile și unele pauze
  încă nu sunt citite (`ambg.uncovered` le enumeră). Geometria afișată e exact cea din fișier, inclusiv defectele
  Straturilor 1–2 (de ex. un cap gol tăiat de o linie de portativ poate avea semiaxele degenerate).

## Teste

    node test/idsr-format.js   # formatul: C++ ↔ decodorul web pe toate scenele Pen Test, fișiere corupte, compatibilitate
    node test/app-e2e.js       # serverul pe un port liber, API, reconstrucție HTTP, statice, browser headless (dacă există), oprire
