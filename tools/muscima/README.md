# IDSR · harness MUSCIMA++

Măsoară motorul C++ (`port/cpp17/build/idsr`) pe paginile reale scrise de mână MUSCIMA++ v2.0. Harness-ul NU face parte
din motor. Pragurile din evaluator sunt toleranțe de potrivire ale riglei, nu reguli de recunoaștere: Pen Test-ul se
aplică motorului.

## Datele (locale, în afara git: `data/` e în `.gitignore`)

    mkdir -p data/muscima-pp/raw data/muscima-pp/images
    curl -L -o data/muscima-pp/raw/MUSCIMA-pp_v2.0.zip \
      https://github.com/OMR-Research/muscima-pp/releases/download/v2.0/MUSCIMA-pp_v2.0.zip
    unzip -q data/muscima-pp/raw/MUSCIMA-pp_v2.0.zip -d data/muscima-pp/mung
    python3 -I tools/muscima/fetch_cvc.py --get data/muscima-pp/mung/v2.0/data/annotations data/muscima-pp/images
    node tools/muscima/splits.js

- `fetch_cvc.py` ia din CVCMUSCIMA_SR.zip (2 GB) doar cele 140 de imagini `ideal/w-XX/image/pNNN.png` (cu liniile de
  portativ), prin citiri HTTP Range.
- Polaritate: imaginile sunt PNG gri pe 1 bit, cu cerneala ALBĂ pe fond NEGRU. `run.js` normalizează g = 1 − v/255.
  Nicio altă transformare.
- `splits.js` scrie `data/muscima-pp/splits.json`. E determinist (sha256 cu sămânța `idsr-muscima-v1:`), iar
  scriitorii sunt disjuncți între seturi:
  - **v1** — 15 pagini, 15 scriitori, 15 partituri;
  - **v2** — 35 de pagini, adică toate paginile a 12 scriitori;
  - **holdout** — 69 de pagini; include setul oficial writer-independent;
  - **rezerva-v1** — 21 de pagini: celelalte pagini ale scriitorilor v1, oarbe.
- Holdout-ul și rezerva nu se inspectează și nu se folosesc la reglaj.

## Rularea

    port/cpp17/build.sh                                   # binar proaspăt (run.js refuză un binar învechit)
    node tools/muscima/run.js v1 [--out=data/muscima-pp/out/HEAD]
    node tools/muscima/evaluate.js v1 [--out=data/muscima-pp/out/HEAD]   # → data/muscima-pp/eval/HEAD/v1/report.md

- `run.js` pornește un proces pe pagină și măsoară timpul.
- `--bin=… --no-fresh` rulează un binar de DIAGNOSTIC (o copie din scratchpad), înregistrat ca neverificat în
  `engine.json`.

`evaluate.js` lucrează pe două vederi:
- **(A)** fiecare obiect IDSR este legat de nodul MuNG pe care cade. Astfel se obțin TP / FP și sursa reală a
  fiecărui FP.
- **(B)** o hartă de proprietate pe pixeli a obiectelor IDSR. Ea dă canibalizarea claselor neimplementate: mâncate
  ca cap / tijă / grindă / bară, lăsate curat în neexplicat, absorbite sau pierdute.

Ce raportează:
- portativele, cu rigla strictă: fiecare bucată de rând e votată pe eticheta MuNG pe care cade. Un portativ e:
  - **amestecat** (FALS: nu se numără găsit sau parțial) dacă rândurile lui nu cad pe 5 linii distincte ale
    portativului, în ordine, dacă un rând stă mai mult pe alte linii decât pe a lui, sau dacă S IDSR / S MuNG iese
    din [0.8, 1.25];
  - **contaminat** dacă structura e corectă, dar un rând are și bucăți străine;
  - **curat** altfel.
- o eroare de contract a Stratului 4 se numără `EROARE-L4` (pagina fără L4); evaluarea L1–L3 continuă;
- capetele, cu confuzia plin ↔ gol;
- tijele, grinzile, barele, liniile suplimentare;
- ipotezele de steag și de punct;
- muchiile cap ↔ tijă și tijă ↔ grindă (MuNG leagă grinda de cap, deci perechea tijă ↔ grindă se derivă prin capul
  comun);
- numărul de grinzi pe tijă;
- verdictele L4;
- un tabel condiționat, doar pe portativele găsite corect (≥ 90% lățime și neamestecate).

Unelte de diagnostic (`diag/`). Toate primesc `[val] [--out=etichetă]` și citesc evaluarea făcută de `evaluate.js`:

| unealtă | ce arată |
|---|---|
| `staffwhy.js` | de ce lipsește fiecare portativ: infirmat la conflict / un singur martor / niciun candidat |
| `staffrows.js` | portativele IDSR cu rânduri care nu cad pe liniile aceluiași portativ MuNG |
| `fnheads.js` | capetele ratate în afara cascadei de portativ, după dovada din Stratul 1 |
| `fill.js` | umplerile greșite și semnalele care le expun |
| `barpure.js` | doar pe adevărul MuNG: ating barele liniile de margine? ating altă cerneală? |

Decupaj vizual: `node tools/muscima/viz.js <W-xx_N-yy> <out.png> --crops="x0,y0,x1,y1;…" [--zoom=2] [--gt=clasă,…] [--staffsig]`.
