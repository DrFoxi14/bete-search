'use strict';
// IDSR · MUSCIMA++ diag · fals-pozitive de geometrie pe portative: rândurile fiecărui portativ IDSR cad, în ordine, pe cele
// 5 linii ale ACELUIAȘI portativ MuNG (măsurat în mijlocul intervalului U al portativului)? Altfel: portativ cu rânduri
// amestecate (între portative) sau inventat. Toleranța evaluatorului: 0,3·S (S MuNG al portativului).
// Uz: node tools/muscima/diag/staffrows.js [val] [--out=etichetă]
const A = require('./common.js').args();
const M = require('../mung.js');
let tot = 0, good = 0;
const bad = [], sig = {};
for (const p of A.pages) {
	const R = A.engine(p);
	const gt = M.parse(A.annotations(p));
	const G = R.relations, fr = G.frame;
	for (const s of G.staffSignals) sig[s.kind] = (sig[s.kind] || 0) + (s.count || 1);
	const gStaves = gt.nodes.filter((n) => n.cls === 'staff').map((g) => ({ g, ys: g.out.map((o) => gt.byId.get(o)).filter((t) => t && t.cls === 'staffLine').sort((a, b) => a.top - b.top) }));
	for (const st of G.staves) {
		tot++;
		const um = (st.U0 + st.U1) / 2;
		const pts = st.rows.map((r) => { const v = r.a + r.b * um; return [um * fr.d[0] + v * fr.n[0], um * fr.d[1] + v * fr.n[1]]; });
		const lineY = (l, x) => l.top + l.h / 2; // liniile MuNG sunt tipărite: centrul cutiei
		let best = null;
		for (const { g, ys } of gStaves) {
			if (ys.length !== 5) continue;
			if (pts[2][0] < g.left || pts[2][0] > g.left + g.w) continue;
			const S = (lineY(ys[4]) - lineY(ys[0])) / 4;
			const err = pts.map(([x, y], k) => Math.abs(lineY(ys[k], x) - y) / S);
			const m = Math.max(...err);
			if (!best || m < best.m) best = { g, m, err };
		}
		if (best && best.m < 0.3) good++;
		else bad.push(`${A.short(p)} portativ ${st.id} S=${st.S.toFixed(1)} ` + (best ? `abatere/rând (în S MuNG) ${best.err.map((e) => e.toFixed(2)).join(',')}` : 'niciun portativ MuNG în dreptul lui'));
	}
}
console.log(`portative IDSR ${tot} · cu rândurile pe liniile aceluiași portativ MuNG ${good} · greșite ${tot - good}`);
for (const b of bad) console.log('  ' + b);
console.log('semnale de portativ:', sig);
