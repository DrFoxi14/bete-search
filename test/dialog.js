// Canalul OCHI ↔ MATE (dialog.js): discuția pe o măsură până la o singură soluție.
//
//   node test/dialog.js
//
// Criteriile (fixate înainte de rulare):
//   1. exemplul de bază: 3 bețe fără grinzi / steaguri / puncte, în 4/4 — mate spune cazurile 1+1+2, 1+2+1, 2+1+1;
//      ochiul e sigur că primele două capete sunt pline; mate deduce că ultimul e gol (doime) → soluție unică;
//   2. o întrebare: când ochiul nu e sigur de niciun cap, mate întreabă (cel mai informativ atribut) până la o soluție;
//   3. reverificare: ochiul spune „sigur gol” la o notă din 1+2+1+1 (5 pătrimi); mate cere să se uite mai atent exact
//      acolo; privirea a doua vede plin → 1+1+1+1; dacă privirea a doua confirmă golul → contradicție (nu inventează);
//   4. pe graful real (partitura sintetică din test/relations.js, ochiul din graf + imagine + inspect.js): primele două
//      măsuri de sus (4/4) ies „dovedit”, cu duratele desenate.
'use strict';
const D = require('../dialog.js')();
let fails = 0;
const check = (c, msg) => { if (c) console.log('  ✓ ' + msg); else { fails++; console.log('  ✗ ' + msg); } };
const show = (r) => r.transcript.forEach((m) => console.log(`      ${m.from === 'ochi' ? 'OCHI' : 'MATE'}: ${m.text}`));

// ochi de test: pentru fiecare notă, ce vede la prima privire și (opțional) la a doua — [valoare, încredere]
const mockEye = (spec) => ({
  events: spec.map((s, i) => ({ id: 'n' + (i + 1), kind: 'notă', u: 10 * (i + 1) })),
  label: (id) => 'nota ' + id.slice(1),
  look: (id, a, closer) => {
    const s = spec[+id.slice(1) - 1], v1 = s[a], v2 = s[a + '2'];
    if (!v1) return null;
    if (closer && v2) return { v: v2[0], conf: v2[1], how: 'a doua privire', second: true };
    return { v: v1[0], conf: v1[1], how: 'prima privire', second: closer ? false : undefined };
  },
});
const plain = (fill, extra = {}) => Object.assign({ fill, k: [0, 0.9], dots: [0, 0.9] }, extra);

console.log('\n[1] 3 bețe în 4/4: primele două pline → ultimul e doime');
{
  const r = D.run(mockEye([plain(['plin', 0.95]), plain(['plin', 0.92]), plain(['plin', 0.55], { fill2: ['gol', 0.95] })]), 1024);
  show(r);
  check(/1 \+ 1 \+ 2, 1 \+ 2 \+ 1, 2 \+ 1 \+ 1/.test(r.transcript[1].text), 'mate spune toate cele 3 cazuri: 1+1+2, 1+2+1, 2+1+1');
  check(r.transcript.some((m) => m.from === 'mate' && /Tu ce ai/.test(m.text)) && r.transcript.some((m) => m.from === 'ochi' && /1, 2 au capul plin/.test(m.text)), 'mate întreabă „tu ce ai?”, ochiul spune că primele două sunt pline');
  check(r.transcript.some((m) => m.from === 'mate' && /nota 3 e goală, deci doime/.test(m.text)), 'mate deduce: nota 3 e goală, deci doime');
  check(r.verdict === 'dovedit' && r.solution.map((s) => s.quarters).join('+') === '1+1+2', `soluție unică 1+1+2 (obținut: ${r.verdict}, ${r.solution && r.solution.map((s) => s.quarters).join('+')})`);
}

console.log('\n[2] niciun cap sigur: mate întreabă până rămâne o singură soluție');
{
  const r = D.run(mockEye([plain(['plin', 0.6], { fill2: ['plin', 0.95] }), plain(['plin', 0.6], { fill2: ['gol', 0.95] }), plain(['plin', 0.6], { fill2: ['plin', 0.95] })]), 1024);
  show(r);
  check(r.questions >= 1 && r.verdict === 'dovedit' && r.solution.map((s) => s.quarters).join('+') === '1+2+1', `după ${r.questions} întrebări: 1+2+1, dovedit`);
}

console.log('\n[3] reverificare: ochiul zice „gol” la nota 2 din 1+2+1+1 (5 pătrimi)');
{
  const four = (second) => [plain(['plin', 0.95]), plain(['gol', 0.9], { fill2: second }), plain(['plin', 0.95]), plain(['plin', 0.95])];
  const r = D.run(mockEye(four(['plin', 0.95])), 1024);
  show(r);
  check(r.transcript.some((m) => m.from === 'mate' && /nota 2 cu capul plin/.test(m.text)) && r.verdict === 'dovedit' && r.solution.map((s) => s.quarters).join('+') === '1+1+1+1', 'mate cere reverificarea notei 2; a doua privire vede plin → 1+1+1+1');
  const r2 = D.run(mockEye(four(['gol', 0.95])), 1024);
  show(r2);
  check(r2.verdict === 'contradicție', 'dacă a doua privire confirmă golul: contradicție confirmată (nu inventează)');
}

console.log('\n[4] pe graful real: partitura sintetică, ochiul din graf + imagine + inspect.js');
{
  const T = require('./relations.js'), A = T.score(0), R = T.pipeline(A), G = R.G;
  const all = D.runGraph(G, R.P, { gray: A.g, width: A.w, height: A.h }, { meterQuarters: 4 });
  const top = G.measures.map((m, i) => [m, all[i]]).filter(([m]) => m.staff === G.measures[0].staff).sort((a, b) => a[0].u0 - b[0].u0).slice(0, 2);
  for (const [m, r] of top) { console.log(`    măsura ${m.index}: ${r.verdict}`); show(r); }
  check(top.length === 2 && top.every(([, r]) => r.verdict === 'dovedit'), 'primele două măsuri de sus: dovedit');
  const durs = top.map(([, r]) => r.solution.map((s) => s.quarters).join('+'));
  check(durs[0] === '1+2+1/2+1/2' && durs[1] === '1/4+1/4+1/4+1/4+1+1+1', `duratele desenate (obținut: ${durs.join(' | ')})`);
}

console.log(fails ? `\n${fails} verificări au eșuat` : '\nToate verificările au trecut');
process.exitCode = fails ? 1 : 0;
