/* IDSR · testul preambulului și al gărzii de înălțimi: cheia (Sol, Fa, Do), armura, cifrele metrului — desenate cu un singur
   pix și citite de motor —, votul pe partidă peste sisteme și pagini, metrul purtat de la o pagină la alta și garda: un
   acord cu un cap neclar, un semn necitit ori un „3” rătăcit nu lasă măsura verde.
   Rulare: node test/preambul.js */
'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..');
const engine2 = require(path.join(ROOT, 'app/server/engine2.js')), SCORE = require(path.join(ROOT, 'app/web/score.js'));
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('  EȘEC: ' + msg); } };

// --- pixul: linii frânte cu grosimea lui, în spații S de la colțul semnului ---
const S = 22, PEN = 0.13;
const GLYPH = {
	sol: { at: -1.5, l: [[[1.3, 4.9], [0.95, 4.4], [1.3, 3.95], [1.4, 3.8], [0.6, 4.05], [0.45, 4.7], [0.8, 5.4], [1.5, 5.5], [2.2, 5], [2.1, 4.2], [1.4, 3.75], [0.6, 3.9], [0.15, 4.5]], [[0.15, 4.6], [0.4, 3.6], [1.2, 2.5], [1.8, 1.6], [1.8, 0.5], [1.45, 0], [1.05, 0.7], [1.05, 1.8], [1.5, 6.2], [1.2, 6.9], [0.65, 6.7]]] },
	fa: { at: 0, l: [[[0.4, 1.1], [0.15, 0.7], [0.4, 0.2], [1, 0], [1.6, 0.35], [1.75, 1.1], [1.4, 2.1], [0.75, 2.8], [0.1, 3.2]]], dots: [[2.25, 0.5], [2.25, 1.5]] },
	do: { at: 0, l: [[[0, 0], [0, 4]], [[0.55, 0], [0.55, 4]], [[1, 0.75], [1.2, 0.1], [1.8, 0.1], [2.1, 0.85], [1.8, 1.6], [1.2, 1.6], [0.75, 2], [1.2, 2.4], [1.8, 2.4], [2.1, 3.15], [1.8, 3.9], [1.2, 3.9], [1, 3.25]]] },
	'#': { l: [[[0.32, 0.2], [0.32, 2.75]], [[0.78, 0], [0.78, 2.5]], [[0, 1.05], [1.1, 0.75]], [[0, 2], [1.1, 1.7]]], mid: 1.38, w: 1.25 },
	b: { l: [[[0, 0], [0, 2.4]], [[0, 1.45], [0.4, 1.15], [0.8, 1.3], [0.75, 1.7], [0.4, 2.1], [0, 2.4]]], mid: 1.75, w: 1.05 },
	2: { l: [[[0.05, 0.4], [0.3, 0.05], [0.75, 0], [1, 0.45], [0.7, 1.05], [0, 1.85], [1.1, 1.85]]] },
	3: { l: [[[0.05, 0.2], [0.45, 0], [0.9, 0.2], [0.85, 0.65], [0.4, 0.88], [0.95, 1.1], [0.95, 1.55], [0.5, 1.85], [0, 1.65]]] },
	4: { l: [[[0.8, 1.85], [0.8, 0], [0, 1.25], [1.15, 1.25]]] },
	6: { l: [[[0.85, 0], [0.35, 0.35], [0.03, 1], [0.1, 1.6], [0.5, 1.85], [0.95, 1.55], [0.85, 1.05], [0.45, 0.95], [0.05, 1.3]]] },
	8: { l: [[[0.5, 0.9], [0.1, 0.55], [0.2, 0.1], [0.7, 0], [0.92, 0.4], [0.5, 0.9], [0.02, 1.35], [0.2, 1.8], [0.75, 1.85], [1, 1.4], [0.5, 0.9]]] },
	C: { l: [[[1.1, 0.4], [0.75, 0], [0.25, 0.2], [0, 1], [0.25, 1.8], [0.75, 2], [1.1, 1.6]]] },
};
const SHARP = [0, 1.5, -0.5, 1, 2.5, 0.5, 2], FLAT = [2, 0.5, 2.5, 1, 3, 1.5, 3.5]; // treptele armurii în cheia sol
const DOWN = { sol: 0, fa: 1, do3: 0.5, do4: -0.5, do1: -1 }; // cu cât coboară în celelalte chei (la do4 diezii ar ieși prea sus: +3½ nu e nevoie)
// o foaie: rows = [{ clef, key, time, notes: [măsuri de [trepte…]] }], fiecare rând un portativ
function page(rows, o = {}) {
	const W = Math.round(S * 62), H = Math.round(S * (6 + 13 * rows.length)), g = Buffer.alloc(W * H, 255);
	const blot = (x, y, r) => { for (let v = Math.floor(y - r - 1); v <= y + r + 1; v++) for (let u = Math.floor(x - r - 1); u <= x + r + 1; u++) if (u >= 0 && v >= 0 && u < W && v < H) { const d = Math.max(0, Math.min(1, r + 0.5 - Math.hypot(u - x, v - y))); g[v * W + u] = Math.min(g[v * W + u], Math.round(255 * (1 - d))); } };
	const line = (a, b, r) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.5)); for (let i = 0; i <= n; i++) blot(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, r); };
	const pen = PEN * S / 2, thin = 0.05 * S;
	rows.forEach((r, k) => {
		const y0 = S * (6 + 13 * k), x0 = 2 * S, x1 = W - 2 * S, X = (u) => x0 + u * S, Y = (p) => y0 + p * S;
		for (let l = 0; l < 5; l++) line([x0, Y(l)], [x1, Y(l)], thin);
		const put = (z, u, p, k = 1) => { for (const l of z.l) for (let i = 1; i < l.length; i++) line([X(u + k * l[i - 1][0]), Y(p + k * l[i - 1][1])], [X(u + k * l[i][0]), Y(p + k * l[i][1])], pen); for (const d of z.dots || []) blot(X(u + d[0]), Y(p + d[1]), 0.16 * S); };
		let u = 0.8;
		if (r.clef) { const z = r.clef.startsWith('do') ? GLYPH.do : GLYPH[r.clef]; put(z, u, r.clef.startsWith('do') ? 3 - +r.clef[2] : z.at); u += 3.6; }
		for (let i = 0; i < Math.abs(r.key || 0); i++) { const z = GLYPH[r.key > 0 ? '#' : 'b']; put(z, u, (r.key > 0 ? SHARP : FLAT)[i] + DOWN[r.clef] - z.mid); u += z.w + 0.25; }
		if (r.time) { u += 0.6; if (r.time === 'C') put(GLYPH.C, u, 1); else r.time.split('/').forEach((d, i) => put(GLYPH[d], u, 0.08 + 2 * i)); }
		if (o.start) line([X(0), Y(0)], [X(0), Y(4)], thin * 1.5);
		const from = 18, width = (57 - from) / r.bars.length;
		if (o.row) o.row({ put, X, Y, k, from, width });
		r.bars.forEach((notes, m) => {
			notes.forEach((n, i) => {
				const at = from + width * m + width * (i + 0.6) / notes.length, l = [].concat(n), top = Math.min(...l), bot = Math.max(...l);
				const empty = o.hollow && o.hollow(k, m, i), whole = o.whole && o.whole(k, m, i);
				l.forEach((p, q) => { const second = q && Math.abs(l[q - 1] - p) === 0.5, cx = X(at + (second ? 1.12 : 0)), cy = Y(p); for (let v = Math.floor(cy - S); v <= cy + S; v++) for (let w = Math.floor(cx - S); w <= cx + S; w++) { const c = Math.cos(-0.35), z = Math.sin(-0.35), a = ((w - cx) * c + (v - cy) * z) / (0.62 * S), b = ((v - cy) * c - (w - cx) * z) / (0.44 * S); if (a * a + b * b <= 1 && !(empty && (a / 0.8) ** 2 + (b / 0.62) ** 2 <= 1)) g[v * W + w] = 0; } });
				if (!whole) line([X(at + 0.56), Y(bot)], [X(at + 0.56), Y(top - 3.3)], thin * 1.3);
				if (o.extra) o.extra({ put, X, Y, line, blot, k, m, i, at, top, bot, pen });
			});
			line([X(from + width * (m + 1)), Y(0)], [X(from + width * (m + 1)), Y(4)], thin * 1.5);
		});
	});
	return { W, H, g };
}
const read = async (rows, o) => { const p = page(rows, o); return JSON.parse(await engine2.run(p.W, p.H, p.g, 'gray8')); };
const BARS = { '2/4': [[2, 1], [1.5, 2.5], [3, 2]], '3/4': [[2, 1, 2.5], [1.5, 2.5, 3], [3, 2, 1]], '4/4': [[2, 1, 2.5, 3], [1.5, 2.5, 3, 2], [3, 2, 1, 1.5]] };

(async () => {
	engine2.ensure();
	console.log('— cheia, armura și metrul din cerneală');
	const cases = [];
	for (const clef of ['sol', 'fa', 'do3', 'do4']) for (const [key, time] of [[0, '4/4'], [2, '3/4'], [-3, '2/4'], [1, 'C'], [-1, '3/4']]) cases.push({ clef, key, time });
	for (const time of ['6/8', '3/8']) cases.push({ clef: 'sol', key: 0, time });
	const got = await Promise.all([0, 1, 2, 3].map(async (t) => { const l = []; for (let i = t; i < cases.length; i += 4) { const c = cases[i], bars = BARS[c.time === 'C' ? '4/4' : c.time] || BARS['3/4']; l.push([c, (await read([{ ...c, bars }, { ...c, time: null, bars }])).relations]); } return l; }));
	for (const [c, G] of got.flat()) {
		const w = `${c.clef} ${c.key} ${c.time}`, s = G.staves;
		ok(s.length === 2 && s.every((x) => x.clef === c.clef), `${w}: cheia citită ${s.map((x) => x.clef)}`);
		ok(s.every((x) => x.fifths === c.key), `${w}: armura citită ${s.map((x) => x.fifths)}`);
		ok((s[0].times || []).length === 1 && s[0].times[0].t.split(' ').includes(c.time) && !(s[1].times || []).length, `${w}: metrul citit ${JSON.stringify(s.map((x) => x.times))}`);
	}

	console.log('— votul partidei');
	{
		const st = (clef, fifths, more) => ({ clef, fifths, ...more }), one = (l) => SCORE.party(l.map((x) => [x])).map((x) => x[0]);
		let v = one([st('sol', 2), st(null, null), st('sol', 2), st('sol', 2)]);
		ok(v.every((x) => x.clef === 'sol' && x.clefSure && x.fifths === 2 && x.keySure), 'rândul necitit ia cheia și armura partidei: ' + JSON.stringify(v));
		v = one([st('sol', 2), st('sol', -4), st('sol', 2), st('sol', 2)]);
		ok(v[1].fifths === 2, 'o armură stingheră, neconfirmată, nu e o schimbare');
		v = one([st('sol', 2), st('sol', 2), st('sol', 2), st('sol', -1), st('sol', -1)]);
		ok(v[3].fifths === -1 && v[4].fifths === -1 && v[4].keySure && v[0].fifths === 2, 'schimbarea de armură confirmată de rândul vecin');
		v = one([st('sol', 2), st('sol', 2, { keys: [{ u: 50, f: -1 }] }), st('sol', -1)]);
		ok(v[2].fifths === -1 && v[2].keySure, 'schimbarea scrisă la sfârșitul rândului dinainte');
		v = one([st('fa', 0), st('do4', 0), st(null, 0)]);
		ok(v[0].clef === 'fa' && v[1].clef === 'do4' && v[2].clef === 'do4' && !v[2].clefSure, 'cheia necitită într-o partidă cu două chei nu e sigură');
		const two = SCORE.party([[st('sol', 1), st('fa', 1)], [st(null, 1), st('fa', null)], [st('sol', 1), st('fa', 1)]]);
		ok(two[1][0].clef === 'sol' && two[1][1].clef === 'fa' && two[1][1].fifths === 1 && two[1].every((x) => x.clefSure && x.keySure), 'pian: fiecare portativ votează cu partida lui');
	}

	console.log('— metrul scris, purtat peste sisteme și pagini');
	{
		const bars = BARS['3/4'], a = (await read([{ clef: 'sol', key: 0, time: '3/4', bars }, { clef: 'sol', key: 0, bars }])).relations, b = (await read([{ clef: 'sol', key: 0, bars }])).relations;
		const A = await engine2.brain(a, null), B = await engine2.brain(b, null, A.end), C = await engine2.brain(b, '4/4', A.end);
		ok(A.end === '3/4' && A.written && A.measures.every((m) => m.meter === '3/4'), 'al doilea sistem păstrează metrul: ' + A.measures.map((m) => m.meter));
		ok(B.end === '3/4' && B.measures.every((m) => m.meter === '3/4'), 'pagina următoare păstrează metrul: ' + B.measures.map((m) => m.meter));
		ok(C.measures.every((m) => m.meter === '4/4' || m.meter == null), 'metrul spus de om trece peste cel purtat');
		// foaia scrie 4/4, dar fiecare măsură are trei pătrimi: contradicția se arată, nu se ascunde
		const x = (await read([{ clef: 'sol', key: 0, time: '4/4', bars }, { clef: 'sol', key: 0, bars }])).relations, X = await engine2.brain(x, null);
		ok(X.measures.every((m) => !['dovedit', 'consistent', 'rezolvat-prin-ecuație'].includes(m.verdict)), 'metrul scris contrazis de sume: nicio măsură verde (' + [...new Set(X.measures.map((m) => m.verdict))] + ')');
	}

	console.log('— garda de înălțimi');
	{
		const status = async (rows, o) => { const R = await read(rows, o); R.brain = await engine2.brain(R.relations, null); return SCORE.build({ pages: [R], meter: null, facts: {}, edits: {} }); };
		const row = (bars) => [{ clef: 'sol', key: 0, time: '3/4', bars }, { clef: 'sol', key: 0, bars: BARS['3/4'] }];
		const pos = (m) => (m.final || []).filter((n) => !n.rest).map((n) => n.heads.map((h) => h.pos).sort((a, b) => a - b).join('+')).join(' ');
		let s = await status(row([[[1, 2, 3], 2, 2.5], [1.5, 2.5, 3], [3, 2, 1]]));
		ok(s.measures[0].status === 'dovedit' && pos(s.measures[0]) === '1+2+3 2 2.5', `acordul întreg: verde, cu toate capetele (${s.measures[0].status} ${pos(s.measures[0])})`);
		s = await status(row([[[2.5, 2], 2, 2.5], [1.5, 2.5, 3], [3, 2, 1]]));
		ok(s.measures[0].status !== 'dovedit' || pos(s.measures[0]) === '2+2.5 2 2.5', `secunda lipită: citită ca două capete ori nesigură (${s.measures[0].status} ${pos(s.measures[0])})`);
		// o pată neclară pe tija acordului, și un semn mâzgălit în fața unui cap
		s = await status(row(BARS['3/4']), { extra: (q) => { if (q.k === 0 && q.m === 0 && q.i === 0) q.line([q.X(q.at + 0.55), q.Y(q.top - 1.5)], [q.X(q.at + 1.45), q.Y(q.top - 1.5)], 0.45 * S); } });
		ok(s.measures[0].status !== 'dovedit', `o pată lipită de tijă, prea turtită ca să fie sigur un cap: nu e verde (${s.measures[0].status})`);
		s = await status(row(BARS['3/4']), { extra: (q) => { if (q.k === 0 && q.m === 0 && q.i === 1) for (const [x0, y0, x1, y1] of [[-1.9, -1, -1.1, 0.9], [-1.1, -0.9, -1.9, 0.2], [-1.9, 0.2, -1.2, 1]]) q.line([q.X(q.at + x0), q.Y(q.top + y0)], [q.X(q.at + x1), q.Y(q.top + y1)], q.pen); } });
		ok(s.measures[0].status !== 'dovedit', `semn necitit în fața capului: nu e verde (${s.measures[0].status})`);
		ok(s.measures[2].status === 'dovedit', 'celelalte măsuri rămân verzi');
		s = await status(row(BARS['3/4']), { extra: (q) => { if (q.k === 0 && q.m === 0 && q.i === 1) q.put({ l: GLYPH['#'].l }, q.at - 2.1, q.top - GLYPH['#'].mid); } });
		ok(s.measures[0].final && s.measures[0].final[1].heads[0].sign === 'diez', 'diezul din fața capului: citit');
	}
	{
		// acorduri de doimi și de note întregi, metru nou după o armură nouă, linia groasă a cheii do
		const status = async (rows, o) => { const R = await read(rows, o); R.brain = await engine2.brain(R.relations, null); return [SCORE.build({ pages: [R], meter: null, facts: {}, edits: {} }), R]; };
		const pos = (m) => (m.final || []).filter((n) => !n.rest).map((n) => n.heads.map((h) => h.pos).sort((a, b) => a - b).join('+')).join(' ');
		for (const l of [[1, 2], [1.5, 2.5, 3.5], [0, 1, 2], [2, 3, 4], [4, 5]]) {
			const [s] = await status([{ clef: 'sol', key: 0, time: '3/4', bars: [[l, 2.5], [1.5, 2.5, 3], [3, 2, 1]] }, { clef: 'sol', key: 0, bars: BARS['3/4'] }], { hollow: (k, m, i) => !k && !m && !i });
			const m = s.measures[0];
			ok(m.status !== 'dovedit' || pos(m) === l.join('+') + ' 2.5', `doimi în acord ${l}: verde numai cu toate capetele (${m.status} ${pos(m)})`);
		}
		for (const l of [[1, 2, 3], [0.5, 1.5, 2.5], [2, 3, 4]]) {
			const [s, R] = await status([{ clef: 'sol', key: 0, time: '4/4', bars: [BARS['4/4'][0], [l], BARS['4/4'][1]] }, { clef: 'sol', key: 0, bars: BARS['4/4'] }], { hollow: (k, m) => !k && m === 1, whole: (k, m) => !k && m === 1 });
			ok(!(R.relations.staves[0].turns || []).length, `coloana de note întregi ${l} nu e o cheie: ${JSON.stringify(R.relations.staves[0].turns)}`);
			ok(s.measures[1].status !== 'dovedit' || pos(s.measures[1]) === l.join('+'), `note întregi în acord ${l}: verde numai cu toate capetele (${s.measures[1].status} ${pos(s.measures[1])})`);
		}
		for (const clef of ['do3', 'do4']) {
			const G = (await read([{ clef, key: 2, time: '3/4', bars: BARS['3/4'] }, { clef, key: 2, bars: BARS['3/4'] }], { start: true })).relations;
			for (const k of [0, 1]) { const u = G.barlines.filter((b) => b.staves.includes(k)).map((b) => b.u[k]).filter((x) => x > 0.4 && x < 15); ok(!u.length, `linia cheii ${clef} nu e o bară: ${u}`); }
		}
		const bars = [[2, 1, 2.5], [1.5, 2.5, 3], [3, 2]];
		const row = { hollow: (k, m) => m === 2, row: (q) => { q.put(GLYPH.b, q.from + 2 * q.width + 0.4, 2 - GLYPH.b.mid); ['4', '4'].forEach((d, i) => q.put(GLYPH[d], q.from + 2 * q.width + 1.8, 0.08 + 2 * i)); } };
		const G = (await read([{ clef: 'sol', key: 2, time: '3/4', bars }, { clef: 'sol', key: 2, time: '3/4', bars }], row)).relations;
		for (const x of G.staves) ok(x.times.length === 2 && x.times[1].t.split(' ').includes('4/4') && (x.keys || []).some((q) => q.f === -1) && !(x.turns || []).length, 'metru nou după armură nouă: ' + JSON.stringify([x.times, x.keys, x.turns]));
	}
	{
		// contractul: treapta între două locuri, capete nesigure, capul dublat, „3” fără triolet
		const base = await read([{ clef: 'sol', key: 0, time: '3/4', bars: BARS['3/4'] }, { clef: 'sol', key: 0, bars: BARS['3/4'] }]);
		base.brain = await engine2.brain(base.relations, null);
		const make = (f) => { const R = JSON.parse(JSON.stringify(base)); f(R.relations); return SCORE.build({ pages: [R], meter: null, facts: {}, edits: {} }).measures[0]; };
		const first = SCORE.build({ pages: [base], meter: null, facts: {}, edits: {} }).measures[0], h = first.final[0].heads[0].id;
		ok(first.status === 'dovedit', 'fără îndoieli: verde');
		for (const k of ['near', 'odd']) ok(make((G) => { G.heads[h][k] = true; }).status === 'inaltime', k + ': înălțime nesigură');
		ok(make((G) => { G.heads[h].sign = 'necitit'; }).status === 'inaltime', 'alterație necitită: înălțime nesigură');
		ok(make((G) => { G.heads[h].also = [G.heads[h].pos - 1]; }).final[0].heads.length === 2, 'capul lipit intră în acord');
		ok(make((G) => { G.staves[0].trios = [G.heads[h].u]; }).status === 'deschis', 'un „3” fără triolet citit: portocalie');
		ok(make((G) => { G.staves[0].keys = [{ u: G.heads[h].u - 1, f: null }]; }).status === 'inaltime', 'armură nouă necitită: înălțime nesigură');
		{ const q = make((G) => { G.heads[h].pos = 1; G.heads[h].sign = null; G.staves[0].turns = [{ u: G.heads[h].u - 1, clef: 'fa' }]; }); ok(q.pitch[0][0].midi === 53, 'cheia nouă din mijlocul rândului: fa pe linia ei (' + q.pitch[0][0].midi + ')'); }
	}
	console.log(`\npreambul: ${pass} verificări trecute, ${fail} eșuate`);
	process.exit(fail ? 1 : 0);
})();
