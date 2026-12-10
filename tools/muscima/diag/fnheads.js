'use strict';
// IDSR · MUSCIMA++ diag · capetele ratate în afara cascadei de portativ: există masă în Stratul 1? e neexplicată? în portativ?
// Uz: node tools/muscima/diag/fnheads.js [val] [--out=etichetă]  (cere evaluate.js rulat înainte)
const fs = require('fs');
const A = require('./common.js').args();
const M = require('../mung.js');
const tally = {}; const ex = {};
for (const p of A.pages) {
	const ev = A.evaluation(p);
	const R = A.engine(p);
	const gt = M.parse(A.annotations(p));
	const G = R.relations, g = R.res.graph;
	const unexM = new Map(G.unexplained.filter((u) => u.kind === 'masă').map((u) => [u.id, u]));
	const okSt = new Set();
	// recompute: GT staves found ≥ .9 → from ev.cond? use heads.fn 'why' + staff: we only keep FN whose why not portativ-*
	for (const f of ev.heads.fn) {
		if (!['noteheadFull', 'noteheadHalf', 'noteheadWhole'].includes(f.cls)) continue;
		if (/portativ|fără-portativ/.test(f.why)) continue;
		const [l, t, w, h] = f.box;
		const ms = g.masses.filter((m) => m.x >= l - 2 && m.x <= l + w + 2 && m.y >= t - 2 && m.y <= t + h + 2);
		let k;
		if (!ms.length) {
			const faces = g.faces.filter((fc) => fc.x >= l && fc.x <= l + w && fc.y >= t && fc.y <= t + h);
			k = f.cls === 'noteheadFull' ? 'plin: fără masă L1' + (faces.length ? ' (are față/gaură)' : '') : f.cls + ': ' + (faces.length ? 'are față (inel)' : 'fără față');
		} else {
			const m = ms.sort((a, b) => b.area - a.area)[0];
			const u = unexM.get(m.id);
			if (!u) k = f.cls + ': masă clasificată altfel (nu e neexplicată)';
			else {
				const st = u.touches.strokes.length;
				const nst = u.staves.length ? 'în portativ' : 'FĂRĂ portativ';
				const rows = u.touches.rows.length ? 'atinge rânduri' : 'nu atinge rânduri';
				k = `${f.cls}: masă neexplicată, ${nst}, ${rows}, ${st} trăsături`;
			}
		}
		tally[k] = (tally[k] || 0) + 1;
		(ex[k] = ex[k] || []).length < 6 && ex[k].push(A.short(p) + '@' + Math.round(l + w / 2) + ',' + Math.round(t + h / 2));
	}
}
for (const [k, v] of Object.entries(tally).sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(4), k, ' e.g.', ex[k].join(' '));
