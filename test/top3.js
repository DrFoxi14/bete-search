/* IDSR · variantele 1 / 2 / 3 ale unei măsuri portocalii: fiecare diferență obișnuită (o pauză nevăzută, o notă luată drept pauză,
   treapta vecină, un semn necitit, metrul scris mai încolo) are varianta ei, în ordinea costului; iar pe manuscrisele V1, dacă sunt pe
   calculator, adevărul nu coboară din primele trei sub cât s-a măsurat. */
'use strict';
const fs = require('fs'), path = require('path');
const PROPOSE = require('../app/web/proposals.js'), DIV = 960;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  ✗ ' + m); } };
// un portativ de probă: G cu capetele și pauzele date, măsura de la u = 0 la u = 30
function scene(T, items, extra = {}) {
	const G = { staves: [{ id: 0, S: 20, U0: 0 }], barlines: [{ id: 0, u: [0] }, { id: 1, u: [30] }], heads: [], stems: [], signals: [], beamGroups: [], ...extra };
	const raw = items.map((x, i) => {
		if (x.p) { G.signals.push({ kind: 'pauză', staff: 0, u: x.u }); return { id: i, kind: 'pauză', symbol: G.signals.length - 1, heads: [], stem: null, duration: x.d || null, value: x.v || null }; }
		G.heads.push({ id: G.heads.length, staff: 0, u: x.u, x: x.u * 20, pos: x.pos, hollow: !!x.o, stems: [G.stems.length] }); G.stems.push({ id: G.stems.length, dir: 'sus', heads: [G.heads.length - 1], beamCount: x.b || 0 });
		return { id: i, kind: 'notă', heads: [G.heads.length - 1], stem: G.stems.length - 1, duration: x.d };
	});
	for (const c of extra.cand || []) { G.heads.push({ id: G.heads.length, candidate: true, staff: 0, u: c.u, x: c.u * 20, pos: c.pos, hollow: false, stems: [G.stems.length] }); G.stems.push({ id: G.stems.length, candidate: true, dir: 'jos', heads: [G.heads.length - 1] }); }
	return [G, { T: T * DIV, staff: 0, bars: [0, 1], raw }];
}
const text = (o) => o.notes.map((n) => `${n.e.kind === 'pauză' ? 'p' : n.e.ghost ? 'c' : 'n'}${n.dur / DIV}@${n.on / DIV}`).join(' ');
const top = (T, items, extra) => { const [G, m] = scene(T, items, extra); return PROPOSE.more(G, m, {}); };
(async () => {
	console.log('— o singură eroare distanță');
	let l = top(4, [{ u: 9, pos: 2, d: '1' }, { u: 16, pos: 2, d: '1' }, { u: 23, pos: 2, d: '1' }]);
	ok(l.slice(0, 3).some((o) => text(o) === 'p1@0 n1@1 n1@2 n1@3'), 'pauza nevăzută de la început: ' + l.slice(0, 3).map(text).join(' | '));
	l = top(4, [{ u: 3, pos: 2, d: '1' }, { u: 10, pos: 2, d: '1' }, { u: 17, pos: 2, d: '1' }]);
	ok(l.slice(0, 3).some((o) => text(o) === 'n1@0 n1@1 n1@2 p1@3'), 'cea de la sfârșit: ' + l.slice(0, 3).map(text).join(' | '));
	l = top(3, [{ u: 3, pos: 2, d: '1' }, { u: 20, pos: 2, d: '1' }]);
	ok(l.slice(0, 3).some((o) => text(o) === 'n1@0 p1@1 n1@2'), 'golul din mijloc: ' + l.slice(0, 3).map(text).join(' | '));
	l = top(3, [{ u: 3, pos: 2, d: '1' }, { u: 12, p: true }, { u: 21, pos: 2, d: '1' }], { cand: [{ u: 11.8, pos: 5 }] });
	ok(l.slice(0, 3).some((o) => text(o) === 'n1@0 c1@1 n1@2') && l.slice(0, 3).some((o) => text(o) === 'n1@0 p1@1 n1@2'), 'aceeași cerneală, ca notă ori ca pauză: ' + l.slice(0, 3).map(text).join(' | '));
	ok(l.every((o) => !(o.notes.some((n) => n.e.ghost) && o.notes.some((n) => n.e.symbol != null && !n.e.ghost))), 'dar niciodată amândouă deodată');
	ok(l.every((o, i) => !i || l[i - 1].cost <= o.cost), 'în ordinea costului');
	ok(l.every((o) => Math.max(...o.notes.map((n) => n.on + n.dur)) === 3 * DIV), 'fiecare variantă umple măsura');
	ok(l[0].notes.length && !top(0, [{ u: 3, pos: 2, d: '1' }]).length, 'fără metru, nicio variantă inventată');

	const tool = path.join(__dirname, '../data/e2-unelte/sp/app3.js');
	if (!fs.existsSync(tool)) console.log('— manuscrisele V1: sărit (lipsesc de pe calculator)');
	else {
		console.log('— manuscrisele V1');
		const out = require('child_process').execFileSync(process.execPath, [tool], { encoding: 'utf8' }), got = [...out.matchAll(/'([^']+)': '(\d+): .*?= (\d+) top3 .*?= (\d+) top3'/g)].map((m) => m.slice(1));
		for (const [i, [name, rhythm, all]] of [['cu metru', 53, 41], ['toate', 108, 77], ['înălțime', 62, 44]].entries()) {
			ok(got[i] && +got[i][2] >= rhythm && +got[i][3] >= all, `${name}: ${got[i]}`);
			if (got[i]) console.log(`  ${got[i][0]}: adevărul complet în primele trei la ${got[i][3]} din ${got[i][1]}, ritmul la ${got[i][2]}`);
		}
	}
	console.log(`\ntop3: ${pass} verificări trecute, ${fail} eșuate`);
	process.exit(fail ? 1 : 0);
})();
