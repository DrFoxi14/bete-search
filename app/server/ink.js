/* IDSR · cerneala elementelor neexplicate, pentru verificarea vizuală (POST /api/ink).
   Doar o vedere a ieșirii EXISTENTE a motorului (`idsr-app --batch`): pentru fiecare element din G.unexplained /
   G.residual / G.disagree — sursa și id-ul (aceleași chei ca `uelems` din AMBG-ul .idsr), clasa Stratului 3 și pixelii
   lui: trăsătura = punctele scheletului muchiilor ei (res.graph.edges), masa = rândurile ei (res.graph.masses), restul =
   rândurile (res.residual) ori cutia (res.disagree). Nimic recalculat, nimic interpretat; rolul (blochează / neexplicat)
   și măsura vin din .idsr (AMBG), nu de aici. Acest JSON NU intră în .idsr. */
'use strict';
const VERSION = 1;
const flat = (pairs) => { const o = new Array(pairs.length * 2); for (let i = 0; i < pairs.length; i++) { o[2 * i] = pairs[i][0]; o[2 * i + 1] = pairs[i][1]; } return o; };
const flatRuns = (runs) => { const o = new Array(runs.length * 3); for (let i = 0; i < runs.length; i++) { o[3 * i] = runs[i][0]; o[3 * i + 1] = runs[i][1]; o[3 * i + 2] = runs[i][2]; } return o; };

function compact(o, engineVersion) {
	const res = o.res, G = o.relations || {}, g = res.graph || { edges: [], masses: [] };
	const edges = new Map(g.edges.map((e) => [e.id, e])), masses = new Map(g.masses.map((m) => [m.id, m]));
	const items = [];
	for (const u of G.unexplained || []) {
		const it = { source: u.kind, id: u.id, cls: u.class || null, box: u.box || null };
		if (u.kind === 'trăsătură') { const pts = []; for (const ei of u.edges || []) { const e = edges.get(ei); if (e) for (const q of e.points) pts.push(q); } it.points = flat(pts); }
		else if (u.kind === 'masă') { const m = masses.get(u.id); it.runs = m ? flatRuns(m.runs) : []; }
		items.push(it);
	}
	const rz = new Map((res.residual || []).map((r) => [r.id, r])), dg = new Map((res.disagree || []).map((r) => [r.id, r]));
	for (const u of G.residual || []) { const r = rz.get(u.id); items.push({ source: 'residual', id: u.id, cls: u.class || null, box: r ? r.box : null, runs: r && r.runs ? flatRuns(r.runs) : [] }); }
	for (const u of G.disagree || []) { const r = dg.get(u.id); items.push({ source: 'disagree', id: u.id, cls: u.class || null, box: r ? r.box : null }); }
	return { kind: 'idsr-ink', version: VERSION, engine: engineVersion || null, items };
}

module.exports = { compact, VERSION };
