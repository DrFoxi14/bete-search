'use strict';
// IDSR · MUSCIMA++ diag · fiecare portativ MuNG negăsit (≥ 90%): ce candidat IDSR (din staffSignals, „lat”) îl acoperă →
// infirmat la conflict (M5′) / un singur martor (D7/D12 ii) / conflict neinfirmat / niciun candidat; + capetele MuNG pierdute.
// Uz: node tools/muscima/diag/staffwhy.js [val] [--out=etichetă]  (cere evaluate.js rulat înainte)
const fs = require('fs');
const A = require('./common.js').args();
const M = require('../mung.js');
const t = {}, per = [], H = {};
for (const p of A.pages) {
	const R = A.engine(p);
	const ev = A.evaluation(p);
	const gt = M.parse(A.annotations(p));
	const G = R.relations;
	const missed = new Set(ev.staves.missed.map((m) => m.id));
	const gStaves = gt.nodes.filter((n) => n.cls === 'staff');
	const lineBox = (ids) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const id of ids) { const L = R.res.lines[id - 1]; if (!L) continue; for (const q of L.points) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } } return [a, b, c, d]; };
	const cands = [];
	for (const s of G.staffSignals) for (const c of (s.candidates || (s.rowLineIds ? [s] : []))) {
		const bx = lineBox(c.rowLineIds.flat());
		const wide = bx[2] - bx[0] > bx[3] - bx[1];
		if (wide) cands.push({ kind: s.kind, bx, nw: (c.witnesses || []).length });
	}
	const row = { page: A.short(p), gt: gStaves.length, found: ev.staves.found, partial: ev.staves.partial, why: {} };
	for (const g of gStaves) {
		if (!missed.has(g.id)) continue;
		const cy = g.top + g.h / 2;
		const hit = cands.filter((c) => c.bx[1] <= g.top + g.h && c.bx[3] >= g.top && (c.bx[1] + c.bx[3]) / 2 > g.top - g.h && (c.bx[1] + c.bx[3]) / 2 < g.top + 2 * g.h);
		const k = hit.some((c) => c.kind === 'portative-infirmate') ? 'infirmat la conflict (M5′)' : hit.some((c) => c.kind === 'portativ-nedetectabil') ? 'un singur martor (D7/D12 ii)' : hit.some((c) => c.kind === 'portative-în-conflict') ? 'conflict neinfirmat' : 'niciun candidat';
		t[k] = (t[k] || 0) + 1; row.why[k] = (row.why[k] || 0) + 1;
		const nh = gt.nodes.filter((h) => /^notehead(Full|Half|Whole)$/.test(h.cls) && h.out.includes(g.id)).length; H[k] = (H[k] || 0) + nh;
	}
	per.push(row);
}
console.log(t); console.log('capete MuNG pe aceste portative:', H);
for (const r of per) console.log(r.page, `GT ${r.gt} găsite ${r.found} parțiale ${r.partial}`, JSON.stringify(r.why));
