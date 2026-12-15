# MUSCIMA++ V1 · auditul celor 386 de capete

15 decembrie 2026 · `codex/idsr-lansare` · motor C++17 `8e9d14dfeab4f742` → `a2fc735e3a9c9be2`

**Șase capete recuperate din 386, trei din alte categorii.** Toate cele nouă apar pe W-43_N-10. Pe celelalte 14 pagini rezultatele stratului de relații au rămas identice în afara statisticilor de execuție. V1 a fost folosit în dezvoltare.

[Manuscris, înainte și după](../data/acorduri-v1.html) · [Inventar pe fiecare cap](../data/acorduri-v1.json) · [Diferențe după identificator](../data/O.delta) · [Evaluarea completă](../data/muscima-pp/eval/O/v1/report.md)

## Ce au în comun

Am înghețat lista de pornire K. Pentru fiecare cap am căutat pixeli comuni între masca adnotată și masele primului strat. Am verificat dacă o altă notă are aceeași tijă în adnotare. Niciuna dintre aceste informații din referință nu este disponibilă detectorului.

| Grup | Inițial | Recuperate | Rămase |
|---|---:|---:|---:|
| Fără masă, cu tijă comună | 85 | 6 | 79 |
| Fără masă, fără tijă comună | 160 | 0 | 160 |
| Cu masă, cu tijă comună | 49 | 0 | 49 |
| Cu masă, fără tijă comună | 92 | 0 | 92 |
| Total | 386 | 6 | 380 |

În total sunt 316 capete pline, 53 de doime și 17 de notă întreagă la pornire. Absența unei mase înseamnă că niciun pixel din masca adnotată nu aparține unei mase extrase. Cerneala poate exista sub formă de trăsătură. Pentru următoarea rundă, cele 160 fără masă și fără tijă comună merită separate după existența unui contur închis și a unei tije adnotate.

## Ce s-a schimbat

O ramură de pe o tijă deja atribuită unui cap poate reprezenta încă un cap. Motorul urmărește ordinea contactelor cu rândurile, capătul propriu al ramurii și revenirea pe aceeași parte cu capul cunoscut. Pentru o ramură care nu atinge un rând cere un exemplu cu contact direct pe o altă tijă din aceeași punte. Un cap în plus pe aceeași tijă nu schimbă suma ritmică. Semnalul `ramură-acord` împiedică o concluzie de măsură care ar certifica această ipoteză numai prin sumă.

| Variantă | Din 386 | Total capete noi | Capete false noi | Decizie |
|---|---:|---:|---:|---|
| L | 10 | 14 | 51 | Respinsă, pierdea și două grinzi |
| M | 7 | 10 | 4 | Respinsă, confunda steaguri și grinzi |
| N | 5 | 8 | 0 | Control cu contact direct |
| O | 6 | 9 | 0 | Păstrată, adaugă capul 66 prin puntea comună |

## Verificarea muzicală

Pe 15 pagini, capetele principale au crescut de la 2.029 la 2.038 din 2.542, legăturile cap–tijă de la 2.001 la 2.010 din 2.540. Rămân 504 capete principale lipsă în toate categoriile. Cele 446 de localizări false au rămas aceleași. Sunt în continuare 10 legături cap–tijă și 21 tijă–grindă greșite. Nicio grindă pierdută. Ipotezele false de steag au scăzut de la 132 la 130.

Toate cele nouă capete au portativul, treapta, umplerea și legătura cu tija corecte după MuNG. Niciun cap vechi nu și-a schimbat poziția, umplerea, tija, durata nominală sau alternativele de cap. Tabelul arată grinzile deja atribuite tijelor comparate cu cele din lista fiecărui cap adnotat.

| Cap | Din cele 386 | Tija MuNG | Grinzi motor | Grinzi adnotate |
|---|---|---:|---:|---:|
| 66 | Da | 353 | 1 | 1 |
| 125 | Da | 443 | 0 | 0 |
| 143 | Da | 510 | **0** | **1** |
| 173 | Nu | 516 | **1** | **0** |
| 204 | Nu | 632 | **1** | **2** |
| 219 | Nu | 645 | 1 | 1 |
| 227 | Da | 573 | **1** | **2** |
| 253 | Da | 681 | 0 | 0 |
| 375 | Da | 351 | 1 | 1 |

La patru dintre cele nouă, durata nominală moștenită de pe tijă trebuie verificată. Nici concordanța numărului de grinzi la celelalte cinci nu certifică acordul complet. Punctul de prelungire 533 al capului 143 are acum o ipoteză pe cerneala corectă. Totalul crește de la 112 la 113 din 212, cu 29 de ipoteze false. Fără metru extern, pe W-43 două măsuri au trecut din „nedeterminat” în „necitit”. Niciuna nu a primit un verdict pozitiv.

## Reproducere

Datele de lucru și imaginile rămân locale. Cu rularea inițială K păstrată și evaluată, din copia izolată se pot reproduce verificările astfel

```sh
port/cpp17/build.sh
node tools/muscima/run.js v1 --out=data/muscima-pp/out/O
node tools/muscima/evaluate.js v1 --out=data/muscima-pp/out/O
node tools/muscima/diag/delta-v1.js K O >data/O.delta
node tools/muscima/diag/chords-v1.js K O >data/acorduri-v1.json
node tools/muscima/diag/review-v1.js K O data/acorduri-v1.json >data/acorduri-v1.html
node tools/muscima/diag/verify-v1.js K O
```

## Teste

Cele 15 fișiere `.idsr` trec recodificarea identică octet cu octet și păstrează legăturile verificate. Cele 15 afirmații pe șapte pagini cu metru extern rămân identice. Testul nou din `brain-cpp` construiește un acord cu o ramură incertă și o sumă corectă în 2/4. Măsura rămâne incompletă, fără valori validate.

Au trecut 1.045 verificări în `brain-cpp`, 2.269 în `idsr-format` și 262 în `app-e2e`, inclusiv în browser. `pentest`, P9 și P10 și-au păstrat amprentele. Pe corpusul sintetic `corpus-l4 --mutate` păstrează 102 afirmații corecte după criteriul suitei și detectează toate cele 821 de mutații. Controlul nou `chords-v1.js` respinge și variantele experimentale L și M.

În `relations-cpp` rămân cele cinci eșecuri identice cu K. Patru privesc grinzile șaisprezecimilor la 0° și 19°, iar unul privește un cap fals în F2.mână-rapid.2.
