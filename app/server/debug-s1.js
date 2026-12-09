/* IDSR · stratul brut al Stratului 1 pentru microscopul aplicației (POST /api/debug-s1).
   Doar o vedere compactă a ieșirii EXISTENTE a motorului (`idsr-app --batch`, fără inspect: `res.lines` + `res.graph`),
   nimic recalculat, nimic interpretat: valorile sunt copiate exact. Ce se lasă deoparte: `points` ale liniilor drepte
   (primitiva e segmentul `seg`; rămâne numărul lor), fețele grafului, lista pixelilor fiecărui nod (rămâne numărul),
   lanțurile și jetoanele. Tablourile de perechi devin plate ([x, y, x, y, …]), runs-urile [y, x0, x1, …].
   Coordonatele sunt ale imaginii sursă (centrul pixelului i la i). Când motorul a lucrat pe o imagine micșorată
   (stats.scaleX / scaleY ≠ 1), un pixel procesat cu centrul (X, Y) acoperă [X ± scaleX/2] × [Y ± scaleY/2].
   Acest JSON NU intră în .idsr: fișierul rămâne exact cel din /api/reconstruct. */
'use strict';
const VERSION = 1;
const STATS = ['width', 'height', 'processedWidth', 'processedHeight', 'scale', 'scaleX', 'scaleY', 'scaleReason', 'thinnestStroke', 'budgetExceeded', 'maxWidth', 'polarity', 'noise', 'psf', 'chains', 'tokens', 'coveragePct', 'msDetect', 'msGroup'];
const flat = (pairs) => { const o = new Array(pairs.length * 2); for (let i = 0; i < pairs.length; i++) { o[2 * i] = pairs[i][0]; o[2 * i + 1] = pairs[i][1]; } return o; };
const flatRuns = (runs) => { const o = new Array(runs.length * 3); for (let i = 0; i < runs.length; i++) { o[3 * i] = runs[i][0]; o[3 * i + 1] = runs[i][1]; o[3 * i + 2] = runs[i][2]; } return o; };

function compact(res, engineVersion) {
	const stats = {};
	for (const k of STATS) if (res.stats && res.stats[k] !== undefined) stats[k] = res.stats[k];
	const lines = res.lines.map((L) => {
		const o = {
			id: L.id, type: L.type, closed: L.closed, polarity: L.polarity, length: L.length, angle: L.angle, thickness: L.thickness,
			contrast: L.contrast, maxDev: L.maxDev, rms: L.rms, gaps: L.gaps, gapLength: L.gapLength, tokens: L.tokens,
			seg: [L.seg.x1, L.seg.y1, L.seg.x2, L.seg.y2], nPoints: L.points.length,
		};
		if (L.type !== 'straight') o.points = flat(L.points);
		if (L.circle) o.circle = L.circle;
		if (L.skeleton) o.skeleton = true;
		if (L.hidden) o.hidden = true;
		return o;
	});
	const g = res.graph;
	const graph = g ? {
		nodes: g.nodes.map((v) => {
			const o = { id: v.id, kind: v.kind, x: v.x, y: v.y, degree: v.degree, width: v.width, nPixels: v.pixels.length, masses: v.masses, through: v.through };
			if (v.lineIds) o.lineIds = v.lineIds;
			return o;
		}),
		edges: g.edges.map((e) => ({ id: e.id, a: e.a, b: e.b, length: e.length, lineIds: e.lineIds, points: flat(e.points), widths: e.widths })),
		masses: g.masses.map((M) => ({ id: M.id, x: M.x, y: M.y, area: M.area, holes: M.holes, nodes: M.nodes, through: M.through, lobes: M.lobes, saddles: M.saddles, runs: flatRuns(M.runs) })),
		gaps: g.gaps.map((q) => ({ line: q.line, k: q.k, a: q.a, b: q.b, ink: q.ink })),
	} : null;
	return {
		kind: 'idsr-debug-s1', version: VERSION, engine: engineVersion || null, stats, lines, graph,
		counts: { lines: lines.length, nodes: graph ? graph.nodes.length : 0, edges: graph ? graph.edges.length : 0, masses: graph ? graph.masses.length : 0, gaps: graph ? graph.gaps.length : 0 },
	};
}

module.exports = { compact, VERSION };
