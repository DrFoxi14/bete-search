/* IDSR · o pagină de partitură scrisă de mână în contractul motorului, pentru testele produsului și ale documentului .idsr */
'use strict';
const SCORE = require('../app/web/score.js'), D = SCORE.DIV;
// o pagină scrisă de mână în contract: portative cu bare comune, măsuri cu verdictul și citirile date
function sheet(staves, measures, o = {}) {
	const S = 20, W = 100 + 300 * measures[0].length, G = { staves: [], barlines: [], heads: [], stems: [] }, R = { width: W + 100, height: 200 * staves.length + 100, calib: { S }, staves: [], heads: [], stems: [], beams: [], bars: [], relations: G, brain: { measures: [], events: [], rank: [] } };
	staves.forEach((f, k) => { const y = 100 + 200 * k; R.staves.push({ S, x0: 50, x1: W, lines: [0, 1, 2, 3, 4].map((l) => ({ th: 2, pts: [[50, y + l * S], [W, y + l * S]] })) }); G.staves.push({ rows: [], ...f }); });
	for (let i = 0; i < measures[0].length; i++) { const x = 100 + 300 * (i + 1); if (o.apart) staves.forEach((_, k) => G.barlines.push({ id: G.barlines.length, x1: x, x2: x, y1: 100 + 200 * k, y2: 180 + 200 * k, staves: [k] })); else G.barlines.push({ id: i, x1: x, x2: x, y1: 100, y2: 180 + 200 * (staves.length - 1), staves: staves.map((_, k) => k) }); }
	G.barlines.forEach((b) => { b.u = Object.fromEntries(b.staves.map((k) => [k, (b.x1 - 50) / S])); });
	measures.forEach((row, k) => row.forEach((m, i) => {
		const bar = (j) => (j < 0 ? null : o.apart ? j * staves.length + k : j);
		const note = (n) => { const [on, duration, pos, sign] = n, h = pos == null ? [] : [].concat(pos).map((p) => { G.heads.push({ id: G.heads.length, staff: k, y: 100 + 200 * k + p * S, stems: [], hollow: false, pos: p, x: 120 + 300 * i + 60 * SCORE.ticks(on) / D, u: 0, ...(sign ? { sign } : {}) }); return G.heads.length - 1; }); return { event: null, stem: null, heads: h, rest: pos == null, duration, on, dir: 'sus', u: 0 }; };
		const ev = (m.events || []).map((kind) => { R.brain.events.push({ id: R.brain.events.length, stem: null, heads: [], kind, duration: null }); return R.brain.events.length - 1; });
		R.brain.measures.push({ staff: k, index: i, bars: [bar(i - 1), bar(i)], verdict: m.verdict || 'dovedit', rule: m.rule, T: m.T === undefined ? '4' : m.T, assumed: !!m.assumed, events: ev, options: (m.options || [m.notes]).map((l, q) => ({ cost: q, dropped: [], notes: l.map(note) })) });
	}));
	return R;
}
const SOL = { clef: 'sol', fifths: 0 }, four = (p = 2) => ({ notes: [0, 1, 2, 3].map((i) => [String(i), '1', p]) });
module.exports = { sheet, SOL, four };
