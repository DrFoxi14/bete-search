'use strict';
// IDSR · MUSCIMA++ diag · umpleri greșite pe capetele potrivite (plin ↔ gol), cu semnalele Stratului 3 care le expun.
// Uz: node tools/muscima/diag/fill.js [val] [--out=etichetă]
const fs = require('fs');
const A = require('./common.js').args();
const M = require('../mung.js');
const out = [];
for (const p of A.pages) {
	const R = A.engine(p);
	const gt = M.parse(A.annotations(p));
	const S_ = R.relations.frame.S || 29;
	for (const h of R.relations.heads) {
		const g = gt.nodes.find((n) => /^notehead(Full|Half|Whole)$/.test(n.cls) && h.x >= n.left - 3 && h.x <= n.left + n.w + 3 && h.y >= n.top - 3 && h.y <= n.top + n.h + 3);
		if (!g) continue;
		const amb = (h.alternatives || []).some((a) => a.fill);
		const wrong = (g.cls === 'noteheadFull' && h.hollow) || (g.cls !== 'noteheadFull' && !h.hollow);
		if (wrong && !amb) out.push([A.short(p), g.cls, h.hollow ? 'gol' : 'plin', Math.round(h.x), Math.round(h.y), h.stems.length, (R.relations.signals.filter((s) => (s.heads || []).includes(h.id)).map((s) => s.kind)).join('+')]);
	}
}
console.log(out.length);
const c = {}; for (const o of out) { const k = o[1] + '→' + o[2] + (o[6] ? ' [' + o[6] + ']' : ''); c[k] = (c[k] || 0) + 1; }
console.log(c);
for (const o of out.slice(0, 40)) console.log(o.join('  '));
