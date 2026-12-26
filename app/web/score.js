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
	const PROPOSE = node ? require('./proposals.js') : root.PROPOSE;
	const PITCH = node ? require('./pitch.js') : root.PITCH, MEASURES = node ? require('./measures.js') : root.MEASURES;
	const DIV = 960, CLAIM = new Set(['dovedit', 'consistent', 'rezolvat-prin-ecuație']);
	const ticks = (s) => { const [a, b] = String(s).split('/').map(Number), t = DIV * (b ? a / b : a); return Math.round(t); };
	// (sfârșitul notei, rotunjit o singură dată: și notele unui septolet umplu exact timpul lor)
	const endTicks = (n) => { const v = (s) => { const [a, b] = String(s).split('/').map(Number); return b ? a / b : a; }; return Math.round(DIV * (v(n.on) + v(n.duration))); };
	const TEXT = { '3/2': '3/8', 2: '2/4', 3: '3/4', 4: '4/4', '9/2': '9/8', 5: '5/4', 6: '3/2' };
	const meterTicks = (m) => { const [n, d] = m.split('/').map(Number); return 4 * DIV * n / d; };
	const endOf = (notes) => notes.reduce((a, n) => Math.max(a, n.on + n.dur), 0);
	const WHY = { tuplet: 'notele de sub cifra tupletului nu dau împreună durata lui', suma: 'un semn dintre note nu s-a citit; durata lui iese doar din sumă', b7: 'o pată cât un cap de notă a rămas necitită', b6: 'o trăsătură care poate fi tija unei note a rămas necitită', b9: 'un semn mic, poate un punct sau un steag, a rămas necitit', b5: 'un semn, probabil o pauză, are mai multe citiri' };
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
		const mine = (stem) => (stem == null ? -1 : (G.tuplets || []).findIndex((t) => t.stems.includes(stem)));
		return o.notes.map((n) => ({
			on: ticks(n.on), dur: endTicks(n) - ticks(n.on), rest: n.rest, u: n.u, ...(mine(n.stem) >= 0 ? { tup: { p: G.tuplets[mine(n.stem)].p, q: G.tuplets[mine(n.stem)].q, g: mine(n.stem) } } : {}), unread: !!n.unread, dir: n.dir || null, beam: n.rest ? -1 : beamOf(G, n.stem),
			heads: n.ghost ? [{ ...n.ghost }] : n.heads.filter((h) => G.heads[h] && !G.heads[h].skip).flatMap((h) => { // (skip: aceeași pată citită de două ori, ori semnul din fața capului)
				// (o notă respinsă chiar dinaintea capului, pe treapta lui, putea fi alterația lui)
				const z = G.heads[h], near = gone.find((q) => q.u < z.u && z.u - q.u < 3 && Math.abs(q.pos - z.pos) <= 0.5);
				// (also: capetele lipite de el, găsite în aceeași pată; near, odd: treapta ori numărul lor nu e sigur; pe o tijă, capetele sunt toate pline ori toate goale)
				const me = { id: h, pos: z.pos, sign: z.sign || null, after: near ? near.pos : null, x: z.x, u: z.u, near: !!z.near || !!z.odd || n.heads.some((q) => G.heads[q] && !G.heads[q].skip && !!G.heads[q].hollow !== !!z.hollow) };
				return [me, ...(z.also || []).map((pos) => ({ ...me, pos, sign: null, after: null }))];
			}).sort((a, b) => b.pos - a.pos),
		}));
	}
	const headed = (o) => o.notes.every((n) => n.rest || n.heads.length); // (o notă rămasă fără niciun cap nu e o citire)
	// variantele pentru om: ale Stratului 4 și cele pornite de la citirea directă (proposals.js), cele mai ieftine întâi; aceeași
	// muzică o singură dată, cu costul ei cel mai mic
	function blend(G, m, space) {
		const stem = (e) => (e.stem != null && G.stems[e.stem] ? G.stems[e.stem].dir : '');
		const mine = PROPOSE.more(G, m, space).map((o) => ({ cost: o.cost, notes: reading(G, { dropped: [], notes: o.notes.map((n) => ({ on: `${n.on}/${DIV}`, duration: `${n.dur}/${DIV}`, rest: n.e.kind === 'pauză', heads: n.e.heads || [], ghost: n.e.ghost, stem: n.e.stem, dir: n.e.ghost ? n.e.dir : stem(n.e), u: n.e.u })) }, new Map()) })).filter(headed);
		const all = new Map(), low = Math.min(...m.options.filter((o) => o.cost != null).map((o) => o.cost));
		m.options.filter((o) => o.short || !m.T || Math.abs(endOf(o.notes) - m.T) <= 1).forEach((o, i) => { const k = PROPOSE.key(o.notes); if (!all.has(k)) all.set(k, { o, c: o.cost == null ? 0.9 : 0.5 + (o.cost - low) + 0.3 * i + PROPOSE.beats(o.notes) }); });
		for (const o of mine) { const k = PROPOSE.key(o.notes), z = all.get(k); if (z) z.c = Math.min(z.c, o.cost) - 0.5; else all.set(k, { o, c: o.cost }); } // (găsită și de Stratul 4, și de aici)
		return [...all.values()].sort((a, b) => a.c - b.c).slice(0, 8).map((x) => ({ ...x.o, cost: x.c }));
	}
	// o măsură fără ritm sigur, după ce restul partiturii e citit: citirea ei e mai credibilă când notele ei cad unde cad și cele ale
	// portativelor sigure din aceeași coloană (ce stă unul sub altul sună deodată) și când ritmul ei s-a mai scris pe pagină. Fiecare
	// ritm vine cu semnele lui îndoielnice hotărâte (tones): omul alege o măsură întreagă, nu una în care mai are de ales
	const HEAD = 1.6, SAME = 0.7; // (cât cântărește o îndoială de înălțime față de una de ritm)
	const beatOf = (notes) => [...new Set(notes.map((n) => `${n.on}:${n.dur}${n.rest ? 'p' : ''}`))].sort().join(' ');
	const spotOf = (G, m, n, i, at) => { const u = n.u != null ? n.u : at && at[i] != null ? at[i] : (n.heads[0] || {}).u; return u == null ? null : G.staves[m.staff].U0 + u * G.staves[m.staff].S; };
	function offers(G, m, column, wrote, off) {
		const S = m.S, marks = column.flatMap((q) => q.final.map((n, i) => ({ on: n.on, x: spotOf(G, q, n, i) }))).filter((a) => a.x != null);
		const across = (o) => {
			let bad = 0, n = 0;
			o.notes.forEach((q, i) => { const x = spotOf(G, m, q, i, o.at); if (x == null) return; n++; if (marks.some((a) => (a.on < q.on && a.x > x + S) || (a.on > q.on && a.x < x - S) || (a.on === q.on && Math.abs(a.x - x) > 3 * S))) bad++; });
			return n ? bad / n : 0;
		};
		// (două semne pe aceeași verticală nu pot suna unul după altul)
		const within = (o) => { const l = o.notes.map((q, i) => ({ on: q.on, x: spotOf(G, m, q, i, o.at) })).filter((a) => a.x != null); let bad = 0; for (const a of l) for (const b of l) if (a.on < b.on && b.x < a.x + 0.4 * S) bad++;
			// (nici o notă cu tija ei între două note legate de aceeași grindă, dacă nu sună odată cu una din ele)
			const by = new Map(); o.notes.forEach((q) => { if (q.beam >= 0) by.set(q.beam, (by.get(q.beam) || []).concat(q)); });
			for (const g of by.values()) { const on = Math.min(...g.map((q) => q.on)), end = Math.max(...g.map((q) => q.on)); if (o.notes.some((q) => !q.rest && q.beam < 0 && q.on > on && q.on < end && !g.some((z) => z.on < q.on + q.dur && q.on < z.on + z.dur))) bad++; }
			return Math.min(2, bad);
		};
		const l = m.options.map((o) => ({ o, c: (o.cost == null ? 0.9 : o.cost) + 1.5 * across(o) + within(o) - Math.min(0.6, 0.2 * (wrote.get(beatOf(o.notes)) || 0)) }));
		const all = new Map();
		for (const { o, c } of l) for (const t of tones(G, o.notes, pitches(o.notes, m.ctx), off)) {
			const k = PROPOSE.key(t.notes) + t.notes.map((n) => n.heads.map((h) => h.sign)), x = { ...o, notes: t.notes, cost: c + HEAD * t.cost };
			if (!all.has(k) || all.get(k).cost > x.cost) all.set(k, x);
		}
		// (patru variante care chiar se deosebesc: un ritm deja propus mai cere un pic ca să vină încă o dată, cu altă înălțime)
		const left = [...all.values()], out = [], had = new Map(), at = (x) => x.cost + SAME * (had.get(beatOf(x.notes)) || 0);
		while (left.length && out.length < 4) { const x = left.reduce((a, b) => (at(b) < at(a) ? b : a)); left.splice(left.indexOf(x), 1); had.set(beatOf(x.notes), (had.get(beatOf(x.notes)) || 0) + 1); out.push(x); }
		return out;
	}
	// ritmul e sigur, o înălțime nu: variantele semnelor îndoielnice — cealaltă treaptă a capului, semnul necitit, capul în plus al
	// acordului — cele mai ieftine întâi. Omul alege una cu un click, iar ce a ales nu mai e îndoielnic
	function tones(G, given, pitch, wide) {
		// (wide: treapta vecină, cu atât mai ieftină cu cât capul stă mai aproape de graniță; și un semn necitit chiar în fața capului)
		const ink = wide ? (G.unexplained || []).concat(G.residual || []).filter((q) => q.box) : [];
		const spots = [];
		given.forEach((n, i) => { if (!n.rest) n.heads.forEach((h, k) => {
			const z = h.id == null ? null : G.heads[h.id], p = pitch[i][k];
			if (wide && z && !(z.also || []).includes(h.pos)) {
				const f = wide(z, h.pos), S = G.staves[z.staff].S, x = z.x, y = z.y;
				if (!z.near && f) spots.push([{ c: 0 }, { c: 1.1 - 0.7 * Math.min(1, 4 * Math.abs(f)), pos: h.pos + Math.sign(f) * 0.5 }].map((v) => ({ ...v, i, k })));
				if (!h.sign && h.after == null && ink.some((q) => q.box[2] < x - 0.4 * S && q.box[2] > x - 2.2 * S && q.box[1] < y && q.box[3] > y && q.box[3] - q.box[1] > S)) spots.push([{ c: 0 }, ...['diez', 'bemol', 'becar'].map((s) => ({ c: 0.7, sign: s }))].map((v) => ({ ...v, i, k })));
			}
			if (p.sure || !z || (z.also || []).includes(h.pos)) return;
			// (un semn care nu schimbă nimic — becar pe o treaptă nealterată, diezul din armură — se scrie rar)
			const now = p.alter, idle = (s) => (PITCH.SIGN[s] === now ? 0.5 : 0), sign = h.sign === 'necitit', after = h.after != null && Math.abs(h.after - h.pos) <= 0.5;
			if (z.near) { const alt = z.alt != null && z.alt !== h.pos ? z.alt : h.pos - 0.5; spots.push([{ c: 0 }, { c: 0.4, pos: alt }, { c: 0.9, pos: 2 * h.pos - alt }].map((v) => ({ ...v, i, k }))); }
			if (sign || after) {
				const e = z.may || [0.4, 0.45, 0.45], low = Math.min(...e);
				spots.push([...['diez', 'bemol', 'becar'].map((s, q) => ({ c: 2 * (e[q] - low) + idle(s) + (sign ? 0 : 0.5), sign: s })), { c: sign ? 0.35 + 2 * Math.max(0, 0.36 - low) : 0, sign: null }].map((v) => ({ ...v, i, k })));
			}
			// (pata mai mare decât un cap poate ține și semnul lui, lipit)
			if (z.odd && !h.sign && !after) spots.push([{ c: 0 }, ...['becar', 'diez', 'bemol'].map((s) => ({ c: 0.45 + idle(s), sign: s }))].map((v) => ({ ...v, i, k })));
			if (z.odd) spots.push([{ c: 0 }, ...(z.more ? [{ c: 0.2, more: z.more }] : [])].map((v) => ({ ...v, i, k })));
		}); });
		let L = [{ c: 0, v: [] }];
		for (const s of spots) L = L.flatMap((x) => s.map((v) => ({ c: x.c + v.c, v: [...x.v, v] }))).sort((a, b) => a.c - b.c).slice(0, 24);
		const seen = new Set(), out = [];
		for (const x of L) {
			const notes = given.map((n) => ({ ...n, heads: n.heads.map((h) => ({ ...h, near: false, after: null, sign: h.sign === 'necitit' ? null : h.sign })) }));
			for (const v of x.v) {
				const h = notes[v.i].heads[v.k];
				if (v.pos != null) h.pos = v.pos;
				if (v.sign !== undefined) h.sign = v.sign;
				if (v.more) for (const pos of v.more) if (!notes[v.i].heads.some((q) => q.pos === pos)) notes[v.i].heads.push({ pos, sign: null, after: null, near: false });
			}
			for (const n of notes) n.heads.sort((a, b) => b.pos - a.pos);
			const k = JSON.stringify(notes.map((n) => n.heads.map((h) => [h.pos, h.sign])));
			if (seen.has(k)) continue;
			seen.add(k); out.push({ cost: x.c, notes });
			if (out.length === 4) break;
		}
		return out;
	}
	// barele unei granițe (bara dublă, de repetiție: două trăsături) și semnele lor
	const edgeBars = (G, id) => (id == null ? [] : ((G.compound || []).find((c) => c.bars.includes(id)) || { bars: [id] }).bars.map((b) => G.barlines[b]).filter(Boolean));
	// (repetiția care deschide rândul stă imediat după cheie, armură și metru: înaintea ei nu e o măsură)
	const opens = (G, bar, k) => edgeBars(G, bar.id).some((b) => b.dotsRight) && bar.u[k] <= 6.5 + 1.2 * Math.abs(G.staves[k].fifths == null ? 3 : G.staves[k].fifths) + ((G.staves[k].times || []).some((t) => t.u < bar.u[k]) ? 4 : 0);
	// (după ultima bară a rândului: doar armura și metrul rândului următor, scrise din timp)
	const courtesy = (G, m, k) => m.bars[1] == null && m.bars[0] != null && !m.raw.some((e) => e.heads && e.heads.length) && [...(G.staves[k].keys || []), ...(G.staves[k].times || [])].some((x) => x.u >= G.barlines[m.bars[0]].u[k] - 0.1);
	function pageMeasures(R, p) {
		if (!R.brain || !R.brain.measures) return [];
		const G = R.relations, ev = new Map(R.brain.events.map((e) => [e.id, e])), yAt = MEASURES.yAt;
		return R.staves.flatMap((sf, k) => {
			const S = sf.S, L0 = sf.lines[0].pts, L4 = sf.lines[4].pts;
			const xb = (id, def) => { if (id == null) return def; const b = G.barlines[id], c = (b.x1 + b.x2) / 2, ym = (yAt(L0, c) + yAt(L4, c)) / 2; return b.y2 === b.y1 ? b.x1 : b.x1 + (b.x2 - b.x1) * (ym - b.y1) / (b.y2 - b.y1); };
			let mine = R.brain.measures.filter((m) => m.staff === k && !(m.bars[1] != null && G.barlines[m.bars[1]].u && opens(G, G.barlines[m.bars[1]], k)));
			// (măsura dinaintea primei bare, în care nu s-a citit nimic: Stratul 4 nu o numără, dar pe foaie există)
			const bar = G.barlines.filter((b) => b.staves.includes(k)).sort((a, b) => a.x1 - b.x1)[0];
			if (bar && !opens(G, bar, k) && bar.x1 - sf.x0 >= 4 * S && !mine.some((m) => m.bars[0] == null)) mine = [{ staff: k, index: -1, bars: [null, bar.id], verdict: 'gol', events: [], options: [], T: null, assumed: true }, ...mine];
			return mine.map((m) => {
				const x0 = xb(m.bars[0], sf.x0), x1 = xb(m.bars[1], sf.x1);
				const poly = [[x0, yAt(L0, x0) - S / 2], [x1, yAt(L0, x1) - S / 2], [x1, yAt(L4, x1) + S / 2], [x0, yAt(L4, x0) + S / 2]];
				const raw = m.events.map((e) => ev.get(e)).filter((e) => e && e.kind !== 'nimic');
				// (un semn necitit printre note, căruia durata îi iese doar din sumă: poate fi și punct, și pauză — o confirmă omul)
				// (un „3” scris lângă notele măsurii, fără ca vreo durată citită să fie de triolet: ritmul nu e dovedit)
				const edge = (id, def) => (id == null ? def : G.barlines[id].u[k]), trios = G.staves[k].trios || [];
				const three = trios.some((u) => u > edge(m.bars[0], -1e9) && u < edge(m.bars[1], 1e9)) && !((m.options[0] || {}).notes || []).some((n) => /\/(3|6|12|24)$/.test(n.duration));
				// (al doilea martor, citit fără ecuație: desenul pauzei spune aceeași durată, steagul pleacă din vârful tijei)
				const flagged = new Set((G.signals || []).filter((s) => s.kind === 'steag-ambiguu' && s.look).flatMap((s) => s.stems.filter((t) => G.stems[t].beamCount === 0 && !(G.stems[t].dots > 0)).map((t) => t + ':' + 2 ** -s.flags)));
				const worth = (v) => { const [a, b] = String(v).split('/').map(Number); return a / (b || 1); };
				// (sub cifra unui tuplet, desenul spune durata scrisă: p note scrise țin cât q)
				const sign = (e) => (e.symbol == null ? {} : (G.signals || [])[e.symbol] || {}), under = (e) => (G.tuplets || []).find((t) => (e.stem != null ? t.stems.includes(e.stem) : t.staff === k && sign(e).u >= t.u0 && sign(e).u <= t.u1));
				const says = (e) => { const t = under(e); return t ? worth(e.value) * t.p / t.q : worth(e.value); };
				const seen = (e) => e.duration != null || (e.value != null && ((e.symbol != null && sign(e).look != null && Math.abs(worth(sign(e).look) - says(e)) < 1e-9) || (e.stem != null && [...flagged].some((f) => f.startsWith(e.stem + ':') && Math.abs(+f.slice(f.indexOf(':') + 1) - says(e)) < 1e-9))));
				const loose = CLAIM.has(m.verdict) && ((raw.length > 1 && !raw.every(seen)) || three);
				const opts = (m.options || []).map((o) => ({ cost: o.cost, notes: reading(G, o, ev) }));
				return { id: `${p}:${k}:${m.index}`, page: p, staff: k, index: m.index, bars: m.bars, verdict: m.verdict, rule: loose ? 'suma' : m.rule, claim: CLAIM.has(m.verdict) && !loose && (!opts.length || headed(opts[0])), T: m.T ? ticks(m.T) : null, text: m.meter || null, assumed: m.assumed !== false,
					options: opts.filter(headed), raw, poly, box: [Math.min(x0, x1), Math.min(poly[0][1], poly[1][1]), Math.max(x0, x1), Math.max(poly[2][1], poly[3][1])], S };
			}).filter((m) => !courtesy(G, m, k)).filter((m) => m.box[2] - m.box[0] >= S && (m.claim || m.box[2] - m.box[0] >= 3 * S || (m.raw.length && m.bars[1] != null))); // (spațiul dintre două bare alăturate, ori cel de după ultima bară, nu e o măsură)
		});
	}
	// coloanele unui sistem: aceeași măsură pe toate portativele — aceeași ordine, dacă numărul e același; altfel barele comune
	function columns(lists) {
		const n = Math.max(0, ...lists.map((l) => l.length));
		if (lists.every((l) => l.length === n)) return [...Array(n).keys()].map((i) => lists.map((l) => l[i]));
		const base = lists.reduce((a, l) => (l.length > a.length ? l : a), []);
		const cols = base.map(() => lists.map(() => null));
		lists.forEach((l, k) => l.forEach((m, i) => {
			// (altfel după locul barelor pe pagină: fiecare portativ poate avea barele lui, trase una sub alta)
			const near = (e) => { let z = -1, d = 2 * m.S; base.forEach((b, q) => { const g = Math.abs(b.box[e] - m.box[e]); if (g < d) { d = g; z = q; } }); return z; };
			let at = l === base ? i : near(2);
			if (at < 0) at = near(0);
			if (at >= 0 && !cols[at][k]) cols[at][k] = m;
		}));
		return cols;
	}
	// un portativ care tace poate lipsi de pe un rând: portativele rândului rămân în ordine, iar locul fiecăruia îl spun cheia
	// lui și legătura prin bare cu portativul de sub el (pianul, corul), ca pe rândurile întregi. `sure`: o singură așezare iese
	// cea mai bună; altfel o confirmă omul (said: partidele rândului)
	function seats(rows, width, said) { // rows: [[{ clef, tied }]]
		const full = rows.filter((r) => r.length === width), ref = [...Array(width).keys()].map((i) => ({ clefs: new Set(full.map((r) => r[i].clef).filter(Boolean)), tied: 2 * full.filter((r) => r[i].tied).length > full.length }));
		// (portativele unite prin bare fac un grup, și când unul din ele tace; grupul de două e un instrument — pianul — și nu se
		// scrie pe jumătate)
		const group = []; ref.forEach((_, i) => group.push(i && ref[i - 1].tied ? group[i - 1] : i));
		const pair = (i) => group.filter((g) => g === group[i]).length === 2;
		return rows.map((r, q) => {
			if (said && said[q] && said[q].length === r.length) return { parts: said[q], sure: true, options: [said[q]] };
			if (r.length === width) return { parts: ref.map((_, i) => i), sure: true, options: [] };
			const all = [];
			const go = (j, from, at, cost) => {
				if (j === r.length) { all.push({ at, cost }); return; }
				for (let i = from; i <= width - (r.length - j); i++) {
					let c = r[j].clef && ref[i].clefs.size && !ref[i].clefs.has(r[j].clef) ? 1 : 0;
					if (j) c += r[j - 1].tied !== (group[i] === group[at[j - 1]]) ? 1 : 0;
					if (j && pair(at[j - 1]) && group[at[j - 1]] === at[j - 1] && i !== at[j - 1] + 1) c += 1;
					if (pair(i) && group[i] !== i && !(j && at[j - 1] === i - 1)) c += 1;
					if (j === r.length - 1 && pair(i) && group[i] === i) c += 1;
					go(j + 1, i + 1, [...at, i], cost + c);
				}
			};
			go(0, 0, [], 0);
			all.sort((a, b) => a.cost - b.cost);
			return { parts: all[0].at, sure: all.length < 2 || all[1].cost > all[0].cost, options: all.filter((x) => x.cost === all[0].cost).map((x) => x.at) };
		});
	}
	// partida i e aceeași pe toate rândurile (read[rând][partidă], null unde lipsește): cheia și armura se votează de-a
	// lungul ei. Cheia citită rămâne a rândului ei (se scrie la fiecare rând; o cheie nouă e un semn explicit); cea necitită vine
	// de la vecini, sigură doar dacă toată partida are o singură cheie. Armura: cea citită pe cele mai multe rânduri; o altă
	// armură e o schimbare adevărată doar dacă o confirmă încă un portativ — rândul vecin ori restul sistemului
	function party(read) {
		const out = read.map((s) => s.map(() => ({ clef: null, fifths: null, clefSure: false, keySure: false }))), width = Math.max(0, ...read.map((s) => s.length));
		const most = (l) => { const n = new Map(); for (const v of l) n.set(v, (n.get(v) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1]); };
		for (let i = 0; i < width; i++) {
			const rows = read.map((_, q) => q).filter((q) => read[q][i]); // (rândurile pe care partida e scrisă)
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
				if (r > 0 && (read[rows[r - 1]][i].keys || []).some((x) => x.f === k || x.f == null)) return true; // (ori scrisă acolo cu semne necitite: o citește rândul acesta)
				return width > 1 && read[rows[r]].every((st, j) => { const l = !st ? [] : most(rows.map((q) => read[q][j] && read[q][j].fifths).filter((x) => x != null)); if (!st) return true; return st.fifths == null || !l.length || st.fifths !== l[0][0]; }) && read[rows[r]].filter((st) => st && st.fifths != null).length > 1;
			};
			let now = null;
			rows.forEach((q, r) => {
				const o = out[q][i], real = turn(r);
				if (real || keys[r] === main) now = keys[r];
				const changes = rows.some((_, z) => turn(z));
				o.fifths = keys[r] != null && (real || keys[r] === main) ? keys[r] : now != null ? now : main;
				if (main == null) { o.fifths = null; return; }
				// (confirmată de un rând vecin al partidei)
				const beside = keys[r] != null && (keys.slice(r + 1).find((x) => x != null) === keys[r] || keys.slice(0, r).reverse().find((x) => x != null) === keys[r]);
				if (known.length > 1) o.keySure = real || (o.fifths === main && beside) || (o.fifths === main && (keys[r] === main || !changes) && top[0][1] >= 2 && (top.length < 2 || top[0][1] > top[1][1]));
				// (un singur rând citit: armura lui, dacă nu o contrazice niciun alt portativ citit al sistemului ori măcar unul o are la fel)
				else o.keySure = keys[r] != null && (width === 1 || read[q].some((st, j) => st && j !== i && st.fifths === keys[r]) || read[q].every((st, j) => !st || j === i || st.fifths == null));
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
				// (legat de portativul de sub el: o bară din rând, nu linia de la începutul lui, trece peste amândouă)
				const tied = (a, b) => b != null && R.relations.barlines.filter((x) => x.staves.includes(a) && x.staves.includes(b) && x.x1 > R.staves[a].x0 + 3 * R.staves[a].S).length > 0;
				sys.push({ page: p, staves, tied: staves.map((k, i) => tied(k, staves[i + 1])), cols: columns(lists).map((cells) => ({ cells })) });
			}
		});
		const width = Math.max(0, ...sys.map((s) => s.staves.length));
		// cheia și armura fiecărui portativ: spuse de om (portativul, apoi partida), altfel votul partidei (party, mai jos)
		const facts = doc.facts || {}, parts = [...Array(width).keys()].map((k) => ({ clefs: [], keys: [], missing: { clef: 0, key: 0 }, rows: 0, said: (facts.parts || [])[k] || {} }));
		const seat = seats(sys.map((s) => s.staves.map((k, i) => ({ clef: doc.pages[s.page].relations.staves[k].clef || null, tied: s.tied[i] }))), width, sys.map((s) => ((facts.rows || {})[`${s.page}:${s.staves[0]}`])));
		const spread = (l, at) => { const o = Array(width).fill(null); at.forEach((i, j) => { o[i] = l[j]; }); return o; };
		sys.forEach((s, q) => { s.parts = seat[q].parts; s.seatSure = seat[q].sure; s.seats = seat[q].options; for (const c of s.cols) c.cells = spread(c.cells, s.parts); });
		const read = sys.map((s) => spread(s.staves.map((k) => doc.pages[s.page].relations.staves[k]), s.parts));
		const voted = party(read);
		sys.forEach((s, q) => { s.ctx = spread(s.staves, s.parts).map((k, i) => {
			if (k == null) return null;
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
		turns(doc, sys, voted);
		// (spațierea scribului: din măsurile cu ritm dovedit ale paginii)
		const space = doc.pages.map((_, p) => PROPOSE.spacing(sys.filter((s) => s.page === p).flatMap((s) => s.cols.flatMap((c) => c.cells.filter((m) => m && m.claim && m.options.length).map((m) => m.options[0].notes.map((n) => ({ on: n.on, u: n.u })))))), doc.scribe && doc.scribe.space);
		let lastT = null;
		sys.forEach((s, si) => s.cols.forEach((col, ci) => {
			const known = col.cells.filter((m) => m && m.T && !m.assumed), any = col.cells.find((m) => m && m.T);
			col.T = known.length ? known[0].T : any ? any.T : doc.meter ? meterTicks(doc.meter) : null;
			// (metrul scris abia mai încolo pe rând nu se întoarce înapoi: până la el ține metrul rândului dinainte)
			const turn = si && ci >= 0 && !col.cells.some((m) => m && m.text) ? s.cols.slice(ci + 1).findIndex((c) => c.cells.some((m) => m && m.text && meterTicks(m.text) === col.T)) : -1;
			if (turn >= 0 && lastT && !s.cols.slice(0, ci).some((c) => c.cells.some((m) => m && m.text))) col.T = lastT;
			const wrote = col.cells.find((m) => m && m.text && meterTicks(m.text) === col.T);
			col.text = wrote ? wrote.text : null;
			if (ci === s.cols.length - 1) lastT = col.T;
			col.cells.forEach((m, k) => {
				if (!m) return;
				Object.assign(m, { sys: si, col: ci, part: k, ctx: { ...turned(doc.pages[m.page].relations, m, s.ctx[k], s.keys[k], s.lost[k], parts[k].said), held: new Map() }, tieOut: new Set(), tieIn: new Set(), T: col.T || m.T });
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
					m.options = blend(doc.pages[m.page].relations, m, space[m.page]);
				}
				// (notele hotărâte de om care nu mai umplu măsura, pentru că metrul s-a schimbat după ele: rămân scrise, dar măsura redevine deschisă)
				const fits = e && (!m.T || (e.short ? endOf(e.notes) <= m.T + 1 : Math.abs(endOf(e.notes) - m.T) <= 1));
				m.stale = e && !fits ? e.notes : null;
				m.final = e ? (fits ? e.notes : null) : m.claim && m.read && (!m.T || Math.abs(endOf(m.read) - m.T) <= 1) ? m.read : null; // (o măsură sigură umple coloana ei, ca pe celelalte portative)
				// (recitită cu profilul scribului: scribe.js; o hotărâre a omului trece înaintea ei)
				const L = !e && (doc.learned || {})[m.id];
				if (L && L.notes && m.T && Math.abs(endOf(L.notes) - m.T) <= 1) { m.final = L.notes; m.learned = true; m.ctx = { ...m.ctx, clef: L.clef, fifths: L.fifths, clefSure: true, keySure: true, sure: true }; }
				else if (L && L.options) m.more = L.options;
				m.by = e ? e.by : null; m.short = !!(e && e.short);
				m.pitch = m.final ? pitches(m.final, m.ctx) : null;
				measures.push(m); byId.set(m.id, m);
			});
			signs(doc.pages[s.page].relations, s, col, ci);
		}));
		voltas(doc, sys);
		for (let i = 0; i < width; i++) ties(doc, sys, i);
		// (ritmurile sigure ale fiecărei pagini, și de câte ori s-au scris)
		const rhythms = doc.pages.map((_, p) => { const n = new Map(); for (const m of measures) if (m.page === p && m.final && m.final.length > 1) { const k = beatOf(m.final); n.set(k, (n.get(k) || 0) + 1); } return n; });
		for (const m of measures) {
			const lost = !sys[m.sys].seatSure; // (rândul pe care nu se știe care portativ lipsește)
			m.status = !m.final ? 'deschis' : lost || !m.ctx.sure || !m.pitch.every((n) => n.every((x) => x.sure)) ? 'inaltime' : m.by ? 'verificat' : 'dovedit';
			const G = doc.pages[m.page].relations, sf = doc.pages[m.page].staves[m.staff];
			const off = (z, pos) => { const a = MEASURES.yAt(sf.lines[0].pts, z.x), b = MEASURES.yAt(sf.lines[4].pts, z.x); return 4 * (z.y - a) / (b - a) - pos; };
			if (m.status === 'inaltime' && !m.by) m.options = tones(G, m.final, m.pitch, off);
			else if (m.status === 'deschis') m.options = offers(G, m, sys[m.sys].cols[m.col].cells.filter((q) => q && q !== m && q.final), rhythms[m.page], off);
			// (variantele recitirii, printre cele dintâi)
			if (m.more && !m.by && m.status !== 'dovedit') { const all = new Map(); for (let i = 0; i < 4; i++) for (const l of [m.more, m.options]) if (l[i] && !all.has(PROPOSE.key(l[i].notes) + l[i].notes.map((n) => n.heads.map((h) => h.sign)))) all.set(PROPOSE.key(l[i].notes) + l[i].notes.map((n) => n.heads.map((h) => h.sign)), l[i]); m.options = [...all.values()].slice(0, 4); }
			m.why = m.stale ? 'metrul s-a schimbat după corectura ta, iar notele ei nu mai umplu măsura' : m.status === 'deschis' ? WHY[m.rule] || VERDICT[m.verdict] || 'nu am destule dovezi' : lost ? 'pe rândul acesta lipsește un portativ și nu e sigur care' : '';
		}
		// (locul fiecărei note pe foaie stă lângă variantă, nu în notele ei: o variantă aleasă e muzică, scrisă la fel în fișier)
		for (const m of measures) for (const o of m.options) if (!o.at) { o.at = o.notes.map((n) => (n.u != null ? n.u : (n.heads[0] || {}).u)); for (const n of o.notes) delete n.u; }
		const full = sys.filter((s) => s.staves.length === width);
		return { systems: sys, parts, width, measures, byId, meter: doc.meter, tied: [...Array(width).keys()].map((i) => 2 * full.filter((s) => s.tied[i]).length > full.length) };
	}
	// semnele barelor unei coloane, hotărâte de cel puțin jumătate din portativele ei: repetiția de la stânga, cea de la dreapta, bara dublă ori finală
	function signs(G, s, col, ci) {
		const cells = col.cells.filter(Boolean), most = (f) => cells.length > 0 && 2 * cells.filter(f).length >= cells.length;
		const L = (m) => edgeBars(G, m.bars[0]), R = (m) => edgeBars(G, m.bars[1]);
		col.from = most((m) => L(m).some((b) => b.dotsRight)); // (începe o repetiție)
		// (repetiția care deschide rândul poate fi citită ca prima bară de după cheie)
		if (!ci && !col.from) col.from = most((m) => G.barlines.some((b) => b.staves.includes(m.staff) && b.dotsRight && b.x1 < m.box[2] - 2 * m.S && opens(G, b, m.staff)));
		col.to = most((m) => R(m).some((b) => b.dotsLeft));
		col.bar = col.to || most((m) => { const b = R(m); return b.some((x) => x.thick) && !b.some((x) => x.dotsRight); }) ? 'light-heavy' : most((m) => R(m).length === 2 && !R(m).some((x) => x.thick)) ? 'light-light' : null;
	}
	// voltele: paranteza acoperă coloanele de sub ea; cea deschisă la capătul rândului continuă pe rândul următor, unde n-are număr
	function voltas(doc, sys) {
		let open = null;
		sys.forEach((s) => {
			const R = doc.pages[s.page], l = (R.relations.voltas || []).filter((v) => s.staves.includes(v.staff)), last = s.cols[s.cols.length - 1];
			for (const v of l) {
				const st = R.staves[v.staff], x0 = st.x0 + v.u0 * st.S, x1 = st.x0 + v.u1 * st.S;
				const under = s.cols.filter((c) => { const m = c.cells.find(Boolean); if (!m) return false; const w = Math.min(m.box[2], x1) - Math.max(m.box[0], x0); return w > 0.5 * (m.box[2] - m.box[0]); });
				if (!under.length) continue;
				const n = v.n || (open && under[0] === s.cols[0] ? open : 0);
				if (!n) continue;
				under.forEach((c, i) => { if (!c.volta) c.volta = { n, start: !i && !!v.n, stop: i === under.length - 1 && (v.shut || c !== last), shut: v.shut }; });
			}
			open = last && last.volta && !last.volta.shut && !last.to ? last.volta.n : null;
			if (last && last.volta && last.to) last.volta.stop = last.volta.shut = true;
		});
		// (a doua voltă, lăsată deschisă, se termină cu ultima măsură acoperită)
		const all = sys.flatMap((s) => s.cols);
		all.forEach((c, i) => { if (c.volta && (!all[i + 1] || !all[i + 1].volta || all[i + 1].volta.n !== c.volta.n)) c.volta.stop = true; });
	}
	// ligaturile de prelungire ale unei partide: arcul unește două capete de pe aceeași treaptă, iar al doilea începe exact când se
	// termină primul (altfel e o legătură de frazare). Peste capătul rândului: arcul iese din rând ori intră în cel următor.
	// Omul poate spune el (head.tie: true / false). Nota ținută ia înălțimea celei dinainte
	function ties(doc, sys, part) {
		let prev = null; // sfârșitul rândului dinainte: { ends, n }
		const join = (A, B) => {
			const a = A.m.pitch[A.i][A.j], b = B.m.pitch[B.i][B.j];
			if (A.h.tie === false || B.taken || A.m.tieOut.has(A.h) || (B.h.sign && B.h.sign !== 'necitit' && PITCH.SIGN[B.h.sign] !== a.alter)) return false;
			B.taken = true; A.m.tieOut.add(A.h); B.m.tieIn.add(B.h);
			B.m.ctx.held.set(B.h, { alter: a.alter, sure: a.sure || b.sure && a.alter === b.alter });
			B.m.pitch = pitches(B.m.final, B.m.ctx);
			return true;
		};
		sys.forEach((s) => {
			const j = s.parts.indexOf(part);
			if (j < 0) { prev = null; return; }
			const k = s.staves[j], R = doc.pages[s.page], G = R.relations, sf = R.staves[k], seq = [], end = (sf.x1 - sf.x0) / sf.S;
			let t = 0;
			for (const c of s.cols) {
				const m = c.cells[part];
				if (m && m.final) m.final.forEach((n, i) => { if (!n.rest) n.heads.forEach((h, q) => seq.push({ m, i, j: q, h, on: t + n.on, off: t + n.on + n.dur, u: h.u })); });
				t += m && m.final && m.short ? endOf(m.final) : c.T || 1e9;
			}
			const arcs = (G.arcs || []).filter((a) => a.staff === k), used = new Set(), pairs = [];
			const left = (a, x) => x.u != null && x.u >= a.u0 - 1.7 && x.u <= a.u0 + 0.7, right = (a, x) => x.u != null && x.u >= a.u1 - 0.7 && x.u <= a.u1 + 1.7;
			const miss = (a, p, x) => Math.abs(p + (a.up ? 0.4 : -0.4) - x.h.pos);
			arcs.forEach((a, q) => { for (const A of seq) if (left(a, A)) for (const B of seq) if (B.on === A.off && B.h.pos === A.h.pos && right(a, B)) { const cost = miss(a, a.p0, A) + miss(a, a.p1, B); if (cost <= 2) pairs.push({ q, A, B, cost }); } });
			const links = [];
			for (const p of pairs.sort((a, b) => a.cost - b.cost)) if (!used.has(p.q) && !links.some((l) => l.A === p.A || l.B === p.B)) { used.add(p.q); links.push(p); }
			for (const A of seq) if (A.h.tie === true && !links.some((l) => l.A === A)) { const B = seq.find((x) => x.on === A.off && x.h.pos === A.h.pos); if (B) links.push({ A, B }); }
			// arcele care intră din rândul dinainte
			const into = arcs.filter((a, q) => !used.has(q) && seq.some((B) => B.on === 0 && right(a, B)) && !seq.some((A) => A.u != null && A.u < a.u0 + 0.7));
			if (prev) {
				const both = [], name = (x) => { const p = x.m.pitch[x.i][x.j]; return 7 * p.oct + p.step; };
				for (const A of prev.ends) for (const B of seq) if (B.on === 0 && name(A) === name(B)) both.push({ A, B, cost: Math.min(9, ...into.map((a) => miss(a, a.p1, B)), ...prev.arcs.map((a) => miss(a, a.p0, A))) });
				const n = Math.max(prev.arcs.length, into.length), said = both.filter((x) => x.A.h.tie === true);
				for (const x of both.sort((a, b) => a.cost - b.cost).slice(0, n).concat(said)) join(x.A, x.B);
			}
			for (const l of links.sort((a, b) => a.B.on - b.B.on)) join(l.A, l.B);
			// (după bară, aceeași treaptă fără semn, iar înaintea barei cu alterație: dacă între ele e cerneală necitită, poate fi un arc)
			for (const B of seq) if (!B.taken && !B.h.sign && B.h.x != null) for (const A of seq) if (A.off === B.on && A.m !== B.m && A.h.pos === B.h.pos && A.h.x != null && A.m.pitch[A.i][A.j].alter !== B.m.pitch[B.i][B.j].alter
				&& (G.unexplained || []).some((z) => z.box && (z.staves || []).includes(k) && !/linie|contur/.test(z.class) && z.box[0] >= A.h.x - sf.S / 2 && z.box[2] <= B.h.x + sf.S / 2)) { B.m.ctx.held.set(B.h, { alter: B.m.pitch[B.i][B.j].alter, sure: false }); B.m.pitch = pitches(B.m.final, B.m.ctx); }
			const ends = seq.filter((x) => x.off === t);
			prev = { ends, arcs: arcs.filter((a, q) => !used.has(q) && a.u1 >= end - 1.5 && ends.some((A) => left(a, A))) };
		});
	}
	// grupele de tuplet ale unei măsuri, pe voci: pentru fiecare notă { p, q, start, stop } ori null. Notele unei grupe se țin lanț până când umplu
	// un timp întreg; pauza dintre ele, ori de la marginea lor, e a grupei
	function groups(notes) {
		const out = notes.map(() => null), even = (d) => Math.abs(d / (DIV / 16) - Math.round(d / (DIV / 16))) < 0.02;
		for (const v of voices(notes)) for (let i = 0; i < v.length; i++) {
			const tup = (c) => (c ? c.notes.map((n) => notes[n].tup).find(Boolean) || null : null), odd = (c) => !even(c.dur);
			if (!tup(v[i]) && !odd(v[i])) continue;
			const z = tup(v[i]) || tup(v[i + 1]) || { p: 3, q: 2 }, run = [v[i]];
			const same = (c) => tup(c) && tup(c).g != null && tup(c).g === z.g;
			while (i + 1 < v.length && v[i + 1].on === run[run.length - 1].on + run[run.length - 1].dur) {
				const total = run.reduce((a, c) => a + c.dur, 0);
				if (!(run.length > 1 && even(total) && !same(v[i + 1]) && !run.every((c) => c.rest)) && (tup(v[i + 1]) || odd(v[i + 1]) || !even(total))) run.push(v[++i]); else break;
			}
			run.forEach((c, q) => c.notes.forEach((n) => { out[n] = { p: z.p, q: z.q, start: !q, stop: q === run.length - 1 }; }));
		}
		return out;
	}
	// durata scrisă a unei note: sub cifra unui tuplet, p note scrise țin cât q
	const written = (dur, g) => (g ? Math.round(dur * g.p / g.q) : dur);
	// ordinea în care se cântă coloanele: repetițiile de două ori, fiecare voltă la rândul ei
	function order(cols) {
		const out = []; let from = 0, pass = 1;
		for (let i = 0, guard = 0; i < cols.length && guard < 8 * cols.length; guard++) {
			const c = cols[i];
			if (c.from && i !== from) { from = i; pass = 1; }
			if (c.volta && c.volta.n !== pass) { i++; continue; }
			out.push(i);
			if (c.to && pass < 2 + (c.volta && c.volta.n > 1 ? c.volta.n - 1 : 0)) { pass++; i = from; continue; }
			i++;
			if (c.to || (c.volta && c.volta.stop && cols[i] && !cols[i].volta)) { from = i; pass = 1; }
		}
		return out;
	}
	// armura nouă din mijlocul rândului: se scrie pe toate portativele sistemului, la aceeași bară, cu aceeași deplasare de cvinte
	// (și la instrumentele transpozitorii), iar rândul următor începe cu ea. O hotărăște citirea celor mai multe portative, ori una
	// confirmată de rândul următor; altfel armura rămâne nesigură pe toate, de acolo încolo. s.keys[partidă] = [{ u, f | null }]
	function turns(doc, sys, voted) {
		sys.forEach((s, q) => {
			const R = doc.pages[s.page], G = R.relations, seen = [], now = s.parts.map((i) => (s.ctx[i].keySure ? s.ctx[i].fifths : null));
			s.keys = {}; s.lost = {}; s.parts.forEach((i) => { s.keys[i] = []; });
			s.staves.forEach((k, j) => (G.staves[k].keys || []).forEach((t) => seen.push({ j, f: t.f, x: R.staves[k].x0 + t.u * R.staves[k].S })));
			seen.sort((a, b) => a.x - b.x);
			const at = [];
			for (const t of seen) { const c = at[at.length - 1]; if (c && t.x - c[0].x < 2 * R.staves[s.staves[t.j]].S) c.push(t); else at.push([t]); }
			at.forEach((c, n) => {
				const votes = new Map();
				for (const t of c) if (t.f != null && now[t.j] != null && !c.some((o) => o !== t && o.j === t.j && o.x < t.x)) votes.set(t.f - now[t.j], (votes.get(t.f - now[t.j]) || 0) + 1);
				const after = n === at.length - 1 && sys[q + 1] ? [...new Set(s.parts.map((i, j) => (now[j] != null && sys[q + 1].parts.includes(i) && voted[q + 1][i].keySure ? voted[q + 1][i].fifths - now[j] : null)).filter((d) => d != null))] : [];
				const [d, v] = after.length === 1 && votes.has(after[0]) ? [after[0], 1] : [...votes].sort((a, b) => b[1] - a[1])[0] || [null, 0], ok = after.length ? after.length === 1 && after[0] === d : 2 * v > s.staves.length;
				// (rândul următor are armura dinainte: semnele citite pe un singur portativ sunt ale altcuiva)
				const alone = after.length === 1 && after[0] === 0 && 2 * new Set(c.map((t) => t.j)).size < s.staves.length;
				s.parts.forEach((i, j) => {
					if (alone && !c.some((t) => t.j === j)) return;
					now[j] = ok && now[j] != null ? now[j] + d : null;
					const st = R.staves[s.staves[j]];
					s.keys[i].push({ u: (c[0].x - st.x0) / st.S, f: now[j] });
				});
			});
			// (rândul următor începe cu altă cheie ori altă armură decât cea cu care se termină acesta: schimbarea, scrisă undeva pe
			// rând, nu s-a citit — de la ultima citită încolo nu se știe de unde ține)
			s.parts.forEach((i, j) => {
				const z = sys.slice(q + 1).find((x) => x.parts.includes(i)), k = s.staves[j];
				if (!z) return;
				const t = G.staves[k].turns || [], clef = t.length ? t[t.length - 1].clef : s.ctx[i].clefSure ? s.ctx[i].clef : null, next = doc.pages[z.page].relations.staves[z.staves[z.parts.indexOf(i)]].clef;
				const v = voted[sys.indexOf(z)][i], K = s.keys[i];
				s.lost[i] = { clef: clef && next && clef !== next ? (t.length ? t[t.length - 1].u : -1e9) : null, key: now[j] != null && v.keySure && v.fifths !== now[j] ? (K.length ? K[K.length - 1].u : -1e9) : null };
			});
		});
	}
	// cheia de la începutul măsurii, după cheile noi scrise pe rând (turns); cele din măsură vin odată cu capetele de după ele
	function turned(G, m, ctx, K, lost = {}, said = {}) {
		const l = G.staves[m.staff].turns || [];
		if (!l.length && !K.length && lost.clef == null && lost.key == null) return ctx;
		const u = (id, def) => { const b = id == null ? null : G.barlines.find((x) => x.id === id); return b ? b.u[m.staff] : def; }, u0 = u(m.bars[0], -1e9), u1 = u(m.bars[1], 1e9);
		const was = l.filter((t) => t.u <= u0).pop(), now = was ? { ...ctx, clef: was.clef || ctx.clef, clefSure: !!was.clef } : { ...ctx };
		const key = K.filter((t) => t.u < u1 - 1).sort((a, b) => a.u - b.u);
		if (key.length) { const f = key[key.length - 1].f; now.keySure = f != null; if (f != null) now.fifths = f; }
		if (lost.clef != null && u1 > lost.clef + 1) { now.clefSure = !!said.clef; now.clef = said.clef || now.clef; }
		if (lost.key != null && u1 > lost.key + 1) { now.keySure = said.fifths != null; if (now.keySure) now.fifths = said.fifths; }
		now.sure = now.clefSure && now.keySure;
		now.turns = l.filter((t) => t.u > u0 && t.u < u1);
		return now;
	}
	// înălțimile notelor unei măsuri, în ordinea timpului: [notă][cap] → { step, oct, alter, midi, name, sure }
	function pitches(notes, ctx) {
		const flat = [];
		notes.map((n, i) => [n, i]).sort((a, b) => a[0].on - b[0].on || a[1] - b[1]).forEach(([n, i]) => { if (!n.rest) n.heads.forEach((h, k) => flat.push({ i, k, h })); });
		const turn = (h) => (ctx.turns && h.u != null ? ctx.turns.filter((t) => t.u < h.u).pop() : null);
		const P = PITCH.measure({ clef: ctx.clef, fifths: ctx.fifths, sure: ctx.sure }, flat.map((f) => { const t = turn(f.h), held = ctx.held && ctx.held.get(f.h); return t || held ? { ...f.h, ...(held ? { held } : {}), ...(t ? { clef: t.clef, near: f.h.near || !t.clef } : {}) } : f.h; })), out = notes.map(() => []);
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
	const api = { build, systems, party, groups, written, order, pitches, voices, ticks, meterTicks, textOf, threeOrSix, endOf, DIV };
	if (node) module.exports = api; else root.SCORE = api;
})(this);
