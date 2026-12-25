/* IDSR · partitura întreagă din paginile citite: sistemele, partidele, măsurile cu starea și citirile lor, corecțiile omului.
   Fără DOM (și în teste). Nimic necitit nu e completat în tăcere: o măsură e „dovedită” (ritmul dovedit de Stratul 4,
   cheia, armura și alterațiile citite sau spuse de om), „înălțime” (ritmul dovedit, o înălțime nesigură), „deschisă”
   (portocalie: doar propuneri) ori „verificată” (aleasă sau corectată de om).
   doc = { pages: [R | null], meter: "n/d" | null, per: 0 | portative pe sistem, facts: { parts: [{clef, fifths}], staves: {"p:s": …} },
           edits: { "pagină:portativ:măsură": { notes, short, by } } }
   notele: { on, dur (în 1/960 de pătrime), rest, unread, dir, heads: [{ pos, sign, after }] } */
'use strict';
(function (root) {
	const node = typeof module !== 'undefined';
	const PITCH = node ? require('./pitch.js') : root.PITCH, MEASURES = node ? require('./measures.js') : root.MEASURES;
	const DIV = 960, CLAIM = new Set(['dovedit', 'consistent', 'rezolvat-prin-ecuație']);
	const ticks = (s) => { const [a, b] = String(s).split('/').map(Number), t = DIV * (b ? a / b : a); return Math.round(t); };
	const TEXT = { '3/2': '3/8', 2: '2/4', 3: '3/4', 4: '4/4', '9/2': '9/8', 5: '5/4', 6: '3/2' };
	const meterTicks = (m) => { const [n, d] = m.split('/').map(Number); return 4 * DIV * n / d; };
	const endOf = (notes) => notes.reduce((a, n) => Math.max(a, n.on + n.dur), 0);
	const WHY = { suma: 'un semn dintre note nu s-a citit; durata lui iese doar din sumă', b7: 'o pată cât un cap de notă a rămas necitită', b6: 'o trăsătură care poate fi tija unei note a rămas necitită', b9: 'un semn mic, poate un punct sau un steag, a rămas necitit', b5: 'un semn, probabil o pauză, are mai multe citiri' };
	const VERDICT = { gol: 'nu am citit nicio notă în ea', necitit: 'are un semn pe care nu l-am putut citi', incomplet: 'a rămas cerneală neexplicată care ar putea schimba ritmul', 'contradicție': 'ce am citit nu dă suma metrului', nedeterminat: 'nicio citire nu e detașată de celelalte' };

	// sistemele unei pagini: portativele legate prin bare comune (sau câte `per`, dacă spune omul), de sus în jos
	function systems(R, per) {
		const n = R.staves.length, up = [...Array(n).keys()], find = (x) => (up[x] === x ? x : (up[x] = find(up[x])));
		if (per) for (let i = 0; i < n; i++) up[i] = i - i % per;
		else for (const b of R.relations.barlines) for (const s of b.staves) { const a = find(b.staves[0]), c = find(s); if (a !== c) up[Math.max(a, c)] = Math.min(a, c); }
		const g = new Map();
		for (let i = 0; i < n; i++) { const r = find(i); if (!g.has(r)) g.set(r, []); g.get(r).push(i); }
		return [...g.values()];
	}
	// citirile unei măsuri în forma partiturii
	const beamOf = (G, stem) => (stem == null ? -1 : (G.beamGroups || []).findIndex((g) => g.includes(stem)));
	function reading(G, o, events) {
		const gone = o.dropped.map((e) => events.get(e)).filter((e) => e && e.heads.length && G.heads[e.heads[0]]).map((e) => G.heads[e.heads[0]]);
		return o.notes.map((n) => ({
			on: ticks(n.on), dur: ticks(n.duration), rest: n.rest, unread: !!n.unread, dir: n.dir || null, beam: n.rest ? -1 : beamOf(G, n.stem),
			heads: n.heads.filter((h) => G.heads[h] && !G.heads[h].skip).flatMap((h) => { // (skip: aceeași pată citită de două ori, ori semnul din fața capului)
				// (o notă respinsă chiar dinaintea capului, pe treapta lui, putea fi alterația lui)
				const z = G.heads[h], near = gone.find((q) => q.u < z.u && z.u - q.u < 3 && Math.abs(q.pos - z.pos) <= 0.5);
				// (also: capetele lipite de el, găsite în aceeași pată; near, odd: treapta ori numărul lor nu e sigur)
				const me = { id: h, pos: z.pos, sign: z.sign || null, after: near ? near.pos : null, x: z.x, u: z.u, near: !!z.near || !!z.odd };
				return [me, ...(z.also || []).map((pos) => ({ ...me, pos, sign: null, after: null }))];
			}).sort((a, b) => b.pos - a.pos),
		}));
	}
	function pageMeasures(R, p) {
		if (!R.brain || !R.brain.measures) return [];
		const G = R.relations, ev = new Map(R.brain.events.map((e) => [e.id, e])), yAt = MEASURES.yAt;
		return R.staves.flatMap((sf, k) => {
			const S = sf.S, L0 = sf.lines[0].pts, L4 = sf.lines[4].pts;
			const xb = (id, def) => { if (id == null) return def; const b = G.barlines[id], c = (b.x1 + b.x2) / 2, ym = (yAt(L0, c) + yAt(L4, c)) / 2; return b.y2 === b.y1 ? b.x1 : b.x1 + (b.x2 - b.x1) * (ym - b.y1) / (b.y2 - b.y1); };
			let mine = R.brain.measures.filter((m) => m.staff === k);
			// (măsura dinaintea primei bare, în care nu s-a citit nimic: Stratul 4 nu o numără, dar pe foaie există)
			const bar = G.barlines.filter((b) => b.staves.includes(k)).sort((a, b) => a.x1 - b.x1)[0];
			if (bar && bar.x1 - sf.x0 >= 4 * S && !mine.some((m) => m.bars[0] == null)) mine = [{ staff: k, index: -1, bars: [null, bar.id], verdict: 'gol', events: [], options: [], T: null, assumed: true }, ...mine];
			return mine.map((m) => {
				const x0 = xb(m.bars[0], sf.x0), x1 = xb(m.bars[1], sf.x1);
				const poly = [[x0, yAt(L0, x0) - S / 2], [x1, yAt(L0, x1) - S / 2], [x1, yAt(L4, x1) + S / 2], [x0, yAt(L4, x0) + S / 2]];
				const raw = m.events.map((e) => ev.get(e)).filter((e) => e && e.kind !== 'nimic');
				// (un semn necitit printre note, căruia durata îi iese doar din sumă: poate fi și punct, și pauză — o confirmă omul)
				// (un „3” scris lângă notele măsurii, fără ca vreo durată citită să fie de triolet: ritmul nu e dovedit)
				const edge = (id, def) => (id == null ? def : G.barlines[id].u[k]), trios = G.staves[k].trios || [];
				const three = trios.some((u) => u > edge(m.bars[0], -1e9) && u < edge(m.bars[1], 1e9)) && !((m.options[0] || {}).notes || []).some((n) => /\/(3|6|12|24)$/.test(n.duration));
				const loose = CLAIM.has(m.verdict) && ((raw.length > 1 && raw.some((e) => e.duration == null)) || three);
				return { id: `${p}:${k}:${m.index}`, page: p, staff: k, index: m.index, bars: m.bars, verdict: m.verdict, rule: loose ? 'suma' : m.rule, claim: CLAIM.has(m.verdict) && !loose, T: m.T ? ticks(m.T) : null, text: m.meter || null, assumed: m.assumed !== false,
					options: (m.options || []).map((o) => ({ cost: o.cost, notes: reading(G, o, ev) })), raw, poly, box: [Math.min(x0, x1), Math.min(poly[0][1], poly[1][1]), Math.max(x0, x1), Math.max(poly[2][1], poly[3][1])], S };
			}).filter((m) => m.box[2] - m.box[0] >= S && (m.claim || m.box[2] - m.box[0] >= 3 * S || (m.raw.length && m.bars[1] != null))); // (spațiul dintre două bare alăturate, ori cel de după ultima bară, nu e o măsură)
		});
	}
	// coloanele unui sistem: aceeași măsură pe toate portativele — aceeași ordine, dacă numărul e același; altfel barele comune
	function columns(lists) {
		const n = Math.max(0, ...lists.map((l) => l.length));
		if (lists.every((l) => l.length === n)) return [...Array(n).keys()].map((i) => lists.map((l) => l[i]));
		const base = lists.reduce((a, l) => (l.length > a.length ? l : a), []);
		const cols = base.map(() => lists.map(() => null));
		lists.forEach((l, k) => l.forEach((m, i) => {
			let at = l === base ? i : base.findIndex((b) => m.bars[1] != null && b.bars[1] === m.bars[1]);
			if (at < 0) at = base.findIndex((b) => m.bars[0] != null && b.bars[0] === m.bars[0]);
			if (at >= 0 && !cols[at][k]) cols[at][k] = m;
		}));
		return cols;
	}
	// portativul i din fiecare sistem e aceeași partidă (dacă sistemele au tot atâtea portative): cheia și armura se votează de-a
	// lungul ei. Cheia citită rămâne a rândului ei (se scrie la fiecare rând; o cheie nouă e un semn explicit); cea necitită vine
	// de la vecini, sigură doar dacă toată partida are o singură cheie. Armura: cea citită pe cele mai multe rânduri; o altă
	// armură e o schimbare adevărată doar dacă o confirmă încă un portativ — rândul vecin ori restul sistemului
	function party(read) {
		const out = read.map((s) => s.map(() => ({ clef: null, fifths: null, clefSure: false, keySure: false }))), group = new Map();
		read.forEach((s, q) => { if (!group.has(s.length)) group.set(s.length, []); group.get(s.length).push(q); });
		const most = (l) => { const n = new Map(); for (const v of l) n.set(v, (n.get(v) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1]); };
		for (const [width, rows] of group) for (let i = 0; i < width; i++) {
			const clefs = rows.map((q) => read[q][i].clef || null), kinds = [...new Set(clefs.filter(Boolean))];
			rows.forEach((q, r) => {
				const back = clefs.slice(0, r).reverse().find(Boolean) || clefs.slice(r).find(Boolean) || null;
				out[q][i].clef = clefs[r] || back; out[q][i].clefSure = !!clefs[r] || (kinds.length === 1 && clefs.filter(Boolean).length >= 2);
			});
			const keys = rows.map((q) => (read[q][i].fifths == null ? null : read[q][i].fifths)), known = keys.filter((k) => k != null);
			// (schimbarea confirmată: pe rândul vecin al partidei, ori pe toate celelalte portative ale rândului care și-au schimbat armura)
			const top = most(known), main = top.length ? top[0][0] : null;
			const turn = (r) => {
				const k = keys[r];
				if (k == null || k === main) return false;
				const next = keys.slice(r + 1).find((x) => x != null), prev = keys.slice(0, r).reverse().find((x) => x != null);
				if (next === k || prev === k) return true;
				// (armura nouă scrisă chiar pe rândul dinainte)
				if (r > 0 && (read[rows[r - 1]][i].keys || []).some((x) => x.f === k)) return true;
				return width > 1 && read[rows[r]].every((st, j) => { const l = most(rows.map((q) => read[q][j].fifths).filter((x) => x != null)); return st.fifths == null || !l.length || st.fifths !== l[0][0]; }) && read[rows[r]].filter((st) => st.fifths != null).length > 1;
			};
			let now = null;
			rows.forEach((q, r) => {
				const o = out[q][i], real = turn(r);
				if (real || keys[r] === main) now = keys[r];
				const changes = rows.some((_, z) => turn(z));
				o.fifths = keys[r] != null && (real || keys[r] === main) ? keys[r] : now != null ? now : main;
				if (main == null) { o.fifths = null; return; }
				if (known.length > 1) o.keySure = real || (o.fifths === main && (keys[r] === main || !changes) && top[0][1] >= 2 && (top.length < 2 || top[0][1] > top[1][1]));
				// (un singur rând citit: armura lui, dacă nu o contrazice niciun alt portativ citit al sistemului ori măcar unul o are la fel)
				else o.keySure = keys[r] != null && (width === 1 || read[q].some((st, j) => j !== i && st.fifths === keys[r]) || read[q].every((st, j) => j === i || st.fifths == null));
			});
		}
		return out;
	}
	function build(doc) {
		const sys = [], measures = [], byId = new Map();
		doc.pages.forEach((R, p) => {
			if (!R || !R.staves || !R.staves.length) return;
			const ms = pageMeasures(R, p);
			for (const staves of systems(R, doc.per)) {
				const lists = staves.map((k) => ms.filter((m) => m.staff === k).sort((a, b) => a.box[0] - b.box[0]));
				sys.push({ page: p, staves, cols: columns(lists).map((cells) => ({ cells })) });
			}
		});
		const width = Math.max(0, ...sys.map((s) => s.staves.length));
		// cheia și armura fiecărui portativ: spuse de om (portativul, apoi partida), altfel votul partidei (party, mai jos)
		const facts = doc.facts || {}, parts = [...Array(width).keys()].map((k) => ({ clefs: [], keys: [], missing: { clef: 0, key: 0 }, rows: 0, said: (facts.parts || [])[k] || {} }));
		const read = sys.map((s) => s.staves.map((k) => doc.pages[s.page].relations.staves[k]));
		const voted = party(read);
		sys.forEach((s, q) => { s.ctx = s.staves.map((k, i) => {
			const own = (facts.staves || {})[`${s.page}:${k}`] || {}, P = parts[i], V = voted[q][i];
			P.rows++;
			if (V.clefSure) { if (!P.clefs.includes(V.clef)) P.clefs.push(V.clef); } else P.missing.clef++;
			if (V.keySure) { if (!P.keys.includes(V.fifths)) P.keys.push(V.fifths); } else P.missing.key++;
			// (cheia spusă de om pentru partidă umple golurile; pentru portativul ei, trece peste citire)
			const clef = own.clef || (V.clefSure ? V.clef : P.said.clef) || null, fifths = own.fifths != null ? own.fifths : V.keySure ? V.fifths : P.said.fifths != null ? P.said.fifths : null;
			const c = { clef: clef || V.clef, fifths: fifths != null ? fifths : V.fifths, clefSure: !!clef, keySure: fifths != null };
			c.sure = c.clefSure && c.keySure;
			return c;
		}); });
		sys.forEach((s, si) => s.cols.forEach((col, ci) => {
			const known = col.cells.filter((m) => m && m.T && !m.assumed), any = col.cells.find((m) => m && m.T);
			col.T = known.length ? known[0].T : any ? any.T : doc.meter ? meterTicks(doc.meter) : null;
			const wrote = col.cells.find((m) => m && m.text && meterTicks(m.text) === col.T);
			col.text = wrote ? wrote.text : null;
			col.cells.forEach((m, k) => {
				if (!m) return;
				Object.assign(m, { sys: si, col: ci, part: k, ctx: turned(doc.pages[m.page].relations, m, s.ctx[k]), T: col.T || m.T });
				const e = (doc.edits || {})[m.id];
				const read = m.raw.every((x) => x.duration != null) ? m.raw : null;
				if (m.claim && m.options.length) m.read = m.options[0].notes;
				else {
					if (!m.raw.length && m.T) m.options = [{ cost: 0, notes: [{ on: 0, dur: m.T, rest: true, unread: false, dir: null, heads: [] }] }];
					// (ce s-a citit direct, dacă nu umple măsura: o anacruză, ori o măsură scurtă)
					if (read && read.length && !(m.options.length && endOf(m.options[0].notes) !== m.T)) {
						const G = doc.pages[m.page].relations; let on = 0;
						const notes = reading(G, { dropped: [], notes: read.map((x) => { const n = { on: 0, duration: x.duration, rest: x.kind === 'pauză', heads: x.heads, stem: x.stem, dir: x.stem != null && G.stems[x.stem] ? G.stems[x.stem].dir : '' }; return n; }) }, new Map());
						for (const n of notes) { n.on = on; on += n.dur; }
						if (m.T && on < m.T) m.options = [...m.options.slice(0, 3), { cost: null, short: true, notes }];
					}
				}
				m.final = e ? e.notes : m.claim && m.read ? m.read : null;
				m.by = e ? e.by : null; m.short = !!(e && e.short);
				m.pitch = m.final ? pitches(m.final, m.ctx) : null;
				m.status = !m.final ? 'deschis' : !m.ctx.sure || !m.pitch.every((n) => n.every((x) => x.sure)) ? 'inaltime' : e ? 'verificat' : 'dovedit';
				m.why = m.status !== 'deschis' ? '' : WHY[m.rule] || VERDICT[m.verdict] || 'nu am destule dovezi';
				measures.push(m); byId.set(m.id, m);
			});
		}));
		return { systems: sys, parts, width, measures, byId, meter: doc.meter };
	}
	// cheia de la începutul măsurii, după cheile noi scrise pe rând (turns); cele din măsură vin odată cu capetele de după ele
	function turned(G, m, ctx) {
		const l = G.staves[m.staff].turns || [], K = G.staves[m.staff].keys || [];
		if (!l.length && !K.length) return ctx;
		const u = (id, def) => { const b = id == null ? null : G.barlines.find((x) => x.id === id); return b ? b.u[m.staff] : def; }, u0 = u(m.bars[0], -1e9), u1 = u(m.bars[1], 1e9);
		const was = l.filter((t) => t.u <= u0).pop(), now = was ? { ...ctx, clef: was.clef || ctx.clef, clefSure: !!was.clef } : { ...ctx };
		const key = K.filter((t) => t.u < u1 - 1).sort((a, b) => a.u - b.u);
		if (key.length) { const f = key[key.length - 1].f; now.keySure = f != null; if (f != null) now.fifths = f; }
		now.sure = now.clefSure && now.keySure;
		now.turns = l.filter((t) => t.u > u0 && t.u < u1);
		return now;
	}
	// înălțimile notelor unei măsuri, în ordinea timpului: [notă][cap] → { step, oct, alter, midi, name, sure }
	function pitches(notes, ctx) {
		const flat = [];
		notes.map((n, i) => [n, i]).sort((a, b) => a[0].on - b[0].on || a[1] - b[1]).forEach(([n, i]) => { if (!n.rest) n.heads.forEach((h, k) => flat.push({ i, k, h })); });
		const turn = (h) => (ctx.turns && h.u != null ? ctx.turns.filter((t) => t.u < h.u).pop() : null);
		const P = PITCH.measure({ clef: ctx.clef, fifths: ctx.fifths, sure: ctx.sure }, flat.map((f) => { const t = turn(f.h); return t ? { ...f.h, clef: t.clef, near: f.h.near || !t.clef } : f.h; })), out = notes.map(() => []);
		flat.forEach((f, q) => { out[f.i][f.k] = P[q]; });
		return out;
	}
	// vocile: notele cu același moment și aceeași durată sunt un acord (pe același sens, dacă sunt mai multe voci); fiecare voce
	// ia următorul acord care începe după ea, întâi pe sensul ei. Întoarce [[{ on, dur, rest, notes: [indici] }]]
	function voices(notes) {
		const chord = (split) => {
			const g = new Map();
			notes.forEach((n, i) => { const k = n.rest ? `r${n.on}:${n.dur}` : `${n.on}:${n.dur}:${split ? n.dir : ''}`; if (!g.has(k)) g.set(k, { on: n.on, dur: n.dur, rest: n.rest, dir: n.dir, notes: [] }); g.get(k).notes.push(i); });
			return [...g.values()].sort((a, b) => a.on - b.on || (a.dir === 'jos') - (b.dir === 'jos') || b.dur - a.dur);
		};
		let c = chord(false);
		if (c.some((x, i) => i && c[i - 1].on + c[i - 1].dur > x.on)) c = chord(true);
		const V = [];
		for (const x of c) {
			const free = V.filter((v) => v[v.length - 1].on + v[v.length - 1].dur <= x.on);
			const v = free.find((q) => x.rest || q.some((y) => y.dir === x.dir)) || free[0];
			if (v) v.push(x); else V.push([x]);
		}
		return V;
	}
	// 3/4 sau 6/8: aceeași durată; o spun grinzile (grupa de 1½ pătrime pe jumătatea măsurii, ori grupa cât un timp întreg)
	// și notele lungi (cea care trece peste jumătatea măsurii cere 3/4, cea care pornește pe contratimp și trece peste timp, 6/8)
	function threeOrSix(doc, score) {
		let six = 0, three = 0;
		const H = 1.5 * DIV;
		for (const m of score.measures) {
			if (!m.claim || !m.final || m.T !== 3 * DIV) continue;
			const N = m.final.filter((n) => !n.rest), g = new Map();
			for (const n of N) if (n.beam >= 0) g.set(n.beam, (g.get(n.beam) || []).concat(n));
			for (const l of g.values()) { const a = Math.min(...l.map((n) => n.on)), z = endOf(l); if (a % H === 0 && z - a === H) six++; else if (a % DIV === 0 && (z - a) % DIV === 0) three++; }
			for (const n of N) if (n.dur < 3 * DIV) { if (n.on < H && n.on + n.dur > H) three++; if (n.on % DIV && n.dur >= DIV) six++; }
		}
		return six > three ? '6/8' : '3/4';
	}
	// metrul scris al unei durate de măsură: cel spus de om, altfel scrierea obișnuită
	const textOf = (score, T, triple = '3/4', wrote = null) => { if (score.meter && meterTicks(score.meter) === T) return score.meter; if (wrote && meterTicks(wrote) === T) return wrote; const k = Object.keys(TEXT).find((x) => ticks(x) === T), t = TEXT[k]; return t === '3/4' ? triple : t || `${T / (DIV / 4)}/16`; };
	const api = { build, systems, party, pitches, voices, ticks, meterTicks, textOf, threeOrSix, endOf, DIV };
	if (node) module.exports = api; else root.SCORE = api;
})(this);
