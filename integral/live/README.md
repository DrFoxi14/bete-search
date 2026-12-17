# IDSR în browser

Pornește din rădăcina worktree-ului cu `node integral/live/server.js` și deschide
[atelierul local](http://127.0.0.1:4317/). Serverul folosește executabilele C++
ale motorului integral din acest worktree. Pentru PDF folosește
`/opt/homebrew/bin/pdftoppm`. Un argument ISO cu fus orar programează o
singură deschidere prin macOS, cât timp serverul rulează. Dacă Mac-ul doarme,
serverul încearcă la revenire timp de cel mult o oră după ora programată.
O deschidere reușită e consemnată în data/int-results, fără datele paginii.

## Ce arată

- Selectarea unui exemplu V1 pornește analiza. Deschiderea unui fișier propriu
  permite previzualizarea înainte de pornire. Pentru PDF alege pagina și apasă
  **Arată**. Serverul procesează câte o pagină. Oprește rularea curentă înainte
  de a porni alta într-o altă filă.
- Originalul rămâne intact. Pentru afișare și calcul, imaginile peste 16 MP sau
  16 000 px pe o latură sunt reduse proporțional. PDF-ul este rasterizat la
  3 400 px pe latura lungă. Limita fișierului este 32 MB. Verifică masca pentru
  umbre, cerneală palidă sau pagini cu fundal închis. Pragul Otsu și polaritatea
  inițială bazată pe majoritatea pixelilor se pot modifica. Masca poate pierde
  detalii. Nicio etapă de pregătire nu elimină portativele.
- Suprapunerea folosește copia pozitivă pentru mostrele V1 și imaginea sursă
  pentru fișiere încărcate. Marcajele sunt centre și segmente din graf. Simbolurile
  sunt desenate numai unde graful oferă trasee. Totalul include și simboluri
  fără trasee desenabile. Inspectorul arată legături condiționale, inclusiv
  alternative. Pozițiile se numără în pași de portativ, de sus în jos.
- Bara măsoară etapele raportate, nu timpul rămas. Istoricul reține primul și
  ultimul cadru, modificările totalurilor și eșantioane intermediare. O variație
  de total nu indică automat recuperări sau erori. Exportul JSON conține
  ultimul cadru al unei rulări încheiate, indiferent de cadrul vizualizat.
- Analiza primește numai dimensiunile și pixelii binari. Nu primește numele,
  adnotările sau un răspuns așteptat. Rezultatul este un graf parțial cu
  ipoteze. Acuratețea și reconstrucția muzicală identică rămân de verificat.
  Fișierele încărcate nu sunt salvate de server. Procesarea se oprește după
  cinci minute pentru o pagină.

## Verificare

- `node integral/live/test.js` rulează toate cele 15 pagini V1 din imagini și
  verifică ordinea etapelor, totalurile și coordonatele. Pentru rulare paralelă
  se pot da indexul partiției de la zero și numărul total de partiții.
- Cu serverul pornit, `node integral/live/browser-test.js` folosește
  playwright-core și un Chromium indicat prin CHROME_PATH. Verifică istoricul,
  inspectorul, exportul, un PNG sintetic cu trei perechi de note și o pagină
  albă. Testele interfeței nu măsoară acuratețea pe manuscrise.
- În același mediu, `node integral/live/pixels-test.js` interceptează local
  cererile de analiză și compară masca fiecărei mostre V1 octet cu octet cu
  PNG-ul decodat direct. Rezultatul depinde de browser. Dacă VideoFrame nu
  permite citirea RGBA, interfața folosește getImageData, care poate modifica
  valori în unele configurații de protecție a confidențialității.

## Hârtie

Selectează **Hârtie** pentru a calcula regiunile albe independent de citirea
muzicală. Click într-o regiune pentru a o vedea integral în verde. Inspectorul
arată aria în pixeli și dacă regiunea atinge marginea paginii. Culorile de
fundal se repetă. Două zone cu aceeași culoare nu sunt neapărat legate.
Schimbarea măștii invalidează harta.

Pe exemplul W‑01, după analiză, **Vezi dovada din hârtie** selectează
regiunea unei propuneri noi și marchează capul cu un cerc roz.
**Suprapunere** afișează legătura cu pata de cerneală sau cu altă notă.
Același calcul se aplică și paginilor încărcate de utilizator.

După analiză, în **Suprapunere**, selectează un cap pentru a vedea
diferențele de poziție disponibile față de evenimentele vecine. Un pas
înseamnă trecerea de la o linie la un spațiu alăturat sau invers.
Direcția se citește de la primul număr afișat la al doilea. Mai multe
valori indică alternative. Pozițiile sunt condiționate de identificarea
portativului și de legăturile dintre capete și tije.

Pe W43, **Compară capetele din acorduri** trece prin capetele cu relații
între evenimente adiacente. Cercurile mov marchează capetele comparate.
Săgeata indică ordinea comparației. Dacă toate diferențele au același
semn, inspectorul arată direcția lor comună. O direcție comună nu
stabilește o legătură de voce.
