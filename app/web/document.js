/* IDSR · documentul aplicației e fișierul `.idsr` (docs/idsr-format-v1.md §8b): partitura din memorie ↔ octeți. Fără DOM.
   PAGE ține dovada (imaginea și citirea motorului), SCOR deciziile omului și partitura care iese din ele; restul chunk-urilor
   sunt aceeași citire, tipizată. Partitura se clădește mereu la fel (score.js) din dovadă și decizii: la deschidere se
   clădește din nou și se compară cu ce scrie în fișier.
     DOC.write(doc, score) → { file, chunks: [{ key, bytes }] }   DOC.bytes(scris) → fișierul   DOC.read(octeți) → { doc, changed }
   Paginile stau una sub alta în GEOM (originY), iar id-urile lor merg mai departe de la o pagină la alta. */
'use strict';
(function (root) {
	const node = typeof module !== 'undefined', get = (f, n) => (node ? require(f) : root[n]);
	const IDSR = get('./idsr-decoder.js', 'IDSR'), ENC = get('./idsr-encoder.js', 'IDSR_ENCODER'), SCORE = get('./score.js', 'SCORE'), { yAt } = get('./measures.js', 'MEASURES'), PITCH = get('./pitch.js', 'PITCH');
	const DIV = SCORE.DIV, BPM = 120;

	// --- fracții exacte ---
	const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a < 0n ? -a : a; };
	const frac = (n, d) => { const g = gcd(n, d) || 1n; return d / g === 1n ? String(n / g) : `${n / g}/${d / g}`; };
	const sum = (a, b, k = 1n) => { const [p, q] = IDSR.ratParts(a), [r, s] = IDSR.ratParts(b); return frac(p * s + k * r * q, q * s); };
	const times = (a, p, q) => { const [n, d] = IDSR.ratParts(a); return frac(n * BigInt(p), d * BigInt(q)); };
	const canon = (v) => (v == null ? null : times(String(v), 1, 1));
	// timpul în tici → fracția scrisă: sub un tuplet de p, ultima diviziune e 1/(64·p) din pătrime; dacă rotunjirea ei nu dă exact
	// același tic, rămâne ticul (nimic nu se pierde)
	const rat = (t, p) => { if (p) { const n = Math.round(t * 64 * p / DIV); if (Math.round(DIV * n / (64 * p)) === t) return frac(BigInt(n), BigInt(64 * p)); } return frac(BigInt(t), BigInt(DIV)); };
	const tick = (r) => Math.round(DIV * IDSR.ratValue(r));

	// --- unde încep id-urile fiecărei pagini ---
	const has = (p) => !!(p.R && p.R.staves && p.R.staves.length && p.R.relations);
	function bases(pages) {
		const at = { staff: 0, head: 0, stem: 0, beam: 0, bar: 0, group: 0, tuplet: 0, compound: 0, signal: 0, y: 0 };
		return pages.map((p) => {
			const b = { ...at }, G = has(p) ? p.R.relations : null;
			if (G) { at.staff += G.staves.length; at.head += G.heads.length; at.stem += G.stems.length; at.beam += p.R.beams.length; at.bar += G.barlines.length; at.group += (G.beamGroups || []).length; at.tuplet += (G.tuplets || []).length; at.compound += (G.compound || []).length; at.signal += (G.signals || []).length; }
			if (p.R) at.y += p.R.height;
			return b;
		});
	}

	// --- geometria, muzica citită și verdictele: doar din citirea paginilor ---
	const EXPLAINED = (c) => !!c && !['candidat-tijă', 'cap-posibil', 'alterație'].includes(c);
	const ALTER = PITCH.SIGN;
	function reading(pages, B) {
		const geom = { staffLines: [], bars: [], heads: [], stems: [], beams: [] }, musc = { notes: [], events: [], measures: [], headStem: [], beamStem: [], beamGroups: [], tuplets: [] };
		const ambg = { ok: pages.some((p) => has(p) && p.R.brain && !p.R.brain.error), error: '', measures: [], variables: [], layer3Signals: [], alternatives: [], staffSignals: [], scoreSignals: [], uncovered: [], unexplained: [] };
		const ids = pages.map(() => new Map()), event = pages.map(() => new Map()); // (măsura "k:index" → id-ul ei; "măsura:cap" → evenimentul)
		pages.forEach((p, q) => {
			if (!has(p)) return;
			const R = p.R, G = R.relations, b = B[q], y = b.y, plus = (n) => (i) => i + n, brain = R.brain || {};
			const vOf = (k, x, yy) => (yy - yAt(R.staves[k].lines[0].pts, x)) / R.staves[k].S;
			R.staves.forEach((s, k) => geom.staffLines.push({ staff: b.staff + k, rows: s.lines.map((l, i) => ({ a: (G.staves[k].rows[i] || {}).a + y || 0, b: (G.staves[k].rows[i] || {}).b || 0, pieces: [{ lineId: null, kind: 'curve', thickness: l.th, points: l.pts.map((z) => [z[0], z[1] + y]) }] })) }));
			G.barlines.forEach((x, i) => geom.bars.push({ id: b.bar + x.id, lineId: null, x1: x.x1, y1: x.y1 + y, x2: x.x2, y2: x.y2 + y, thickness: (R.bars[i] || {}).w || 0, staves: x.staves.map(plus(b.staff)), u: Object.entries(x.u).map(([k, u]) => [+k + b.staff, u]) }));
			G.heads.forEach((h, i) => { const z = R.heads[i] || {}; geom.heads.push({ id: b.head + h.id, staff: b.staff + h.staff, x: h.x, y: h.y + y, rx: z.a || 0, ry: z.b || 0, angle: z.ang || 0, u: h.u, v: h.pos, fill: h.hollow ? 'gol' : 'plin', split: false, fillAmbiguous: false }); });
			G.stems.forEach((s, i) => geom.stems.push({ id: b.stem + s.id, staff: b.staff + s.staff, lineId: null, x1: s.x1, y1: s.y1 + y, x2: s.x2, y2: s.y2 + y, thickness: (R.stems[i] || {}).w || 0, u: s.u, vTop: vOf(s.staff, s.x1, Math.min(s.y1, s.y2)), vBottom: vOf(s.staff, s.x1, Math.max(s.y1, s.y2)), headEnd: null, dir: s.dir || null }));
			R.beams.forEach((e, i) => { const st = [...new Set((e.stems || []).filter((s) => G.stems[s]))]; geom.beams.push({ id: b.beam + i, lineId: null, x1: e.a[0], y1: e.a[1] + y, x2: e.b[0], y2: e.b[1] + y, thickness: e.t || 0, angle: Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]), stems: st.map(plus(b.stem)) }); for (const s of st) musc.beamStem.push({ beam: b.beam + i, stem: b.stem + s }); });
			for (const s of G.stems) for (const h of s.heads) if (G.heads[h]) { const z = G.heads[h]; musc.headStem.push({ stem: b.stem + s.id, head: b.head + h, side: s.x1 >= z.x ? 'dreapta' : 'stânga', end: Math.abs(z.y - Math.min(s.y1, s.y2)) < Math.abs(z.y - Math.max(s.y1, s.y2)) ? 'sus' : 'jos' }); }
			for (const g of G.beamGroups || []) musc.beamGroups.push(g.map(plus(b.stem)));
			// (semnalele rămân cum le-a scris motorul, cu pagina lor: id-urile din ele sunt ale citirii paginii; pauza propusă de Stratul 3 e o pauză)
			(G.signals || []).forEach((s) => ambg.layer3Signals.push({ ...s, ...(s.kind === 'pauză-ipoteză' ? { kind: 'pauză', source: s.kind } : {}), page: q }));
			const notes = G.heads.map((h) => ({ head: b.head + h.id, staff: b.staff + h.staff, events: [], stems: h.stems.map(plus(b.stem)), pos: h.pos, step: 4 - Math.round(2 * h.pos), alter: String(ALTER[h.sign] || 0), alterSource: h.sign in ALTER ? 'observată' : 'neobservată', fill: h.hollow ? 'gol' : 'plin', split: false, fillAmbiguous: false }));
			const ev = new Map((brain.events || []).map((e) => [e.id, e])), ofStem = new Map();
			for (const m of brain.measures || []) {
				const id = musc.measures.length, mine = [];
				ids[q].set(m.staff + ':' + m.index, id);
				for (const i of m.events) {
					const e = ev.get(i), st = e && e.stem != null ? G.stems[e.stem] : null;
					if (!e) continue;
					const n = musc.events.length, hs = e.heads.filter((h) => G.heads[h]), fill = [...new Set(hs.map((h) => (G.heads[h].hollow ? 'gol' : 'plin')))], sg = e.symbol != null ? (G.signals || [])[e.symbol] || {} : {};
					const readable = e.duration != null;
					mine.push(n);
					for (const h of hs) { notes[h].events.push(n); event[q].set(id + ':' + h, n); }
					if (st) ofStem.set(st.id, n);
					musc.events.push({ id: n, stem: st ? b.stem + st.id : null, staff: b.staff + m.staff, measure: id, u: st ? st.u : hs.length ? G.heads[hs[0]].u : sg.u || 0, dir: st && st.dir ? st.dir : null, fill: fill.length > 1 ? 'mixt' : fill[0] || '', readable, kind: e.kind, symbol: e.symbol != null ? b.signal + e.symbol : null, beamCount: st ? st.beamCount || 0 : 0, flags: 0, dots: 0, duration: canon(e.duration), value: canon(e.value), factor: '1', heads: hs.map(plus(b.head)), tuplets: [], vars: [], options: [], readings: [], sources: [], why: [] });
				}
				musc.measures.push({ id, staff: b.staff + m.staff, index: m.index, bars: m.bars.map((x) => (x == null ? null : b.bar + x)), bounds: m.bars[0] == null ? (m.bars[1] == null ? 'deschisă' : 'deschisă-la-început') : m.bars[1] == null ? 'deschisă-la-sfârșit' : 'închisă', events: mine });
				ambg.measures.push({ measure: id, verdict: m.verdict, total: canon(m.total), totals: [], gapKind: '', gap: null, inkContradiction: false, readings: '', solutions: '', via: '', vars: [], unread: mine.filter((i) => musc.events[i].duration == null), sumReadable: null, overflow: '', search: '', detail: { metru: m.meter || null, T: m.T == null ? null : String(m.T), presupus: m.assumed !== false }, signals: [], blocked: '', rule: m.rule || '', tupletForbidden: false, tupletForbiddenWhy: '', unexplained: [] });
			}
			musc.notes.push(...notes);
			(G.tuplets || []).forEach((t, i) => {
				const e = t.stems.map((s) => ofStem.get(s)).filter((x) => x != null), actual = e.reduce((a, n) => sum(a, musc.events[n].value || musc.events[n].duration || '0'), '0');
				for (const n of e) musc.events[n].tuplets.push(b.tuplet + i);
				musc.tuplets.push({ id: b.tuplet + i, measure: e.length ? musc.events[e[0]].measure : null, kind: 'explicit', p: String(t.p), q: String(t.q), nominal: times(actual, t.p, t.q), actual, stems: t.stems.map(plus(b.stem)), events: e });
			});
			const el = (src) => (u) => { const T = u.touches || {}, l = (k, n) => (T[k] || []).filter((i) => G[k === 'beams' ? 'stems' : k] && (k === 'beams' ? R.beams[i] : G[k][i])).map(plus(n)); ambg.unexplained.push({ source: src || (u.kind === 'masă' ? 'masă' : 'trăsătură'), id: u.id || 0, kind: src === 'disagree' ? u.kind || '' : '', class: u.class || '', role: EXPLAINED(u.class) ? 'explicat' : 'neexplicat', contacts: (u.stemContacts || []).filter((c) => G.stems[c.stem]).map((c) => ({ stem: b.stem + c.stem, at: IDSR.WORDS.U_PLACES.includes(c.at) ? c.at : 'nedecis' })), exempt: [], heads: l('heads', b.head), stems: l('stems', b.stem), beams: l('beams', b.beam), var: null }); };
			(G.unexplained || []).forEach(el(null)); (G.residual || []).forEach(el('residual')); (G.disagree || []).forEach(el('disagree'));
		});
		return { geom, musc, ambg, ids, event };
	}

	// --- partitura (score.js) în SCOR, SYST, PERF, HEAD ---
	const STATUS = { dovedit: 'dovedită', inaltime: 'înălțime-nesigură', deschis: 'deschisă', verificat: 'verificată' };
	const BAR = { 'light-light': 'dublă', 'light-heavy': 'finală' };
	const byName = (by) => (!by ? null : by.pick != null ? 'aleasă' : by.edit ? 'corectată' : 'semn-spus');
	const notesOut = (notes, b, m) => notes.map((n, i) => {
		const p = n.tup ? n.tup.p : 0, on = rat(n.on, p), end = rat(n.on + n.dur, p);
		return { on, duration: sum(end, on, -1n), rest: !!n.rest, unread: !!n.unread, dir: n.dir || null, beam: n.beam >= 0 ? b.group + n.beam : null, tuplet: n.tup ? { p: n.tup.p, q: n.tup.q, group: n.tup.g == null ? null : b.tuplet + n.tup.g } : null,
			heads: (n.rest ? [] : n.heads).map((h, k) => {
				const z = m && m.pitch && m.pitch[i] && m.ctx.clef ? m.pitch[i][k] : null;
				return { head: h.id == null ? null : b.head + h.id, pos: h.pos, sign: h.sign || null, after: h.after == null ? null : h.after, near: !!h.near, place: h.x != null && h.u != null ? [h.x, h.u] : null, tie: h.tie == null ? null : !!h.tie, pitch: z ? { step: z.step, oct: z.oct, alter: z.alter, midi: z.midi, sure: !!z.sure, tieIn: m.tieIn.has(h), tieOut: m.tieOut.has(h) } : null };
			}) };
	});
	const notesIn = (notes, b) => notes.map((n) => {
		const on = tick(n.on);
		return { on, dur: tick(sum(n.on, n.duration)) - on, rest: n.rest, ...(n.tuplet ? { tup: { p: n.tuplet.p, q: n.tuplet.q, ...(n.tuplet.group == null ? {} : { g: n.tuplet.group - b.tuplet }) } } : {}), unread: n.unread, dir: n.dir, beam: n.beam == null ? -1 : n.beam - b.group,
			heads: n.heads.map((h) => ({ ...(h.head == null ? {} : { id: h.head - b.head }), pos: h.pos, sign: h.sign, after: h.after, ...(h.place ? { x: h.place[0], u: h.place[1] } : {}), near: h.near, ...(h.tie == null ? {} : { tie: h.tie }) })) };
	});
	const spot = (id) => { const [page, staff, index] = id.split(':').map(Number); return { page, staff, index }; };
	const fact = (f) => ({ clef: (f && f.clef) || null, fifths: f && f.fifths != null ? f.fifths : null });
	function scor(doc, score, B, ids) {
		const F = doc.facts || {}, at = new Map(score.measures.map((m, i) => [m.id, i]));
		return { title: doc.title || '', cur: doc.cur || 0, meter: doc.meter || null, per: doc.per || 0, parts: [...(F.parts || [])].map(fact),
			staffFacts: Object.entries(F.staves || {}).map(([k, f]) => { const s = spot(k); return { page: s.page, staff: s.staff, ...fact(f) }; }),
			rowFacts: Object.entries(F.rows || {}).map(([k, l]) => { const s = spot(k); return { page: s.page, staff: s.staff, parts: [...l] }; }),
			pages: doc.pages.map((p, q) => ({ originY: B[q].y, staves: has(p) ? p.R.staves.map((_, k) => B[q].staff + k) : [] })),
			systems: score.systems.map((s) => ({ page: s.page, staves: s.staves.map((k) => B[s.page].staff + k), parts: [...s.parts], seatSure: !!s.seatSure,
				columns: s.cols.map((c) => ({ T: c.T ? rat(c.T) : null, meter: c.text || null, repeatStart: !!c.from, repeatEnd: !!c.to, bar: BAR[c.bar] || 'simplă', volta: c.volta ? { number: c.volta.n, start: !!c.volta.start, stop: !!c.volta.stop, closed: !!c.volta.shut } : null, cells: c.cells.map((m) => (m ? at.get(m.id) : null)) })) })),
			measures: score.measures.map((m) => {
				const id = ids[m.page].get(m.staff + ':' + m.index), b = B[m.page];
				return { page: m.page, staff: m.staff, index: m.index, measure: id == null ? null : id, system: m.sys, column: m.col, part: m.part, status: STATUS[m.status], by: byName(m.by), resolved: !!m.final, short: !!m.short, verdict: m.verdict || '', why: m.why || '', clef: m.ctx.clef || null, clefSure: !!m.ctx.clefSure, fifths: m.ctx.fifths == null ? null : m.ctx.fifths, keySure: !!m.ctx.keySure, T: m.T ? rat(m.T) : null,
					notes: m.final ? notesOut(m.final, b, m) : [], options: m.options.map((o) => ({ cost: o.cost == null ? null : o.cost, short: !!o.short, notes: notesOut(o.notes, b) })) };
			}),
			// (doar deciziile unei măsuri care există: o pagină încă necitită n-are nicio măsură)
			decisions: Object.entries(doc.edits || {}).filter(([k]) => at.has(k)).map(([k, e]) => ({ ...spot(k), by: byName(e.by) || 'corectată', pick: e.by && e.by.pick != null ? e.by.pick : null, short: !!e.short, notes: notesOut(e.notes, B[spot(k).page]) })) };
	}
	function syst(doc, score, B, ids) {
		const of = new Map(); score.systems.forEach((s, i) => s.staves.forEach((k) => of.set(s.page + ':' + k, i)));
		const compound = [];
		doc.pages.forEach((p, q) => { if (has(p)) (p.R.relations.compound || []).forEach((c) => { const y = of.get(q + ':' + c.staves[0]); if (y != null && c.staves.every((k) => of.get(q + ':' + k) === y)) compound.push({ id: B[q].compound + c.id, system: y, staves: c.staves.map((k) => k + B[q].staff), bars: c.bars.map((x) => x + B[q].bar) }); }); });
		let id = 0;
		return { groups: [], compound, staffAmbiguous: [], barOrBracket: [],
			columns: score.systems.flatMap((s, i) => s.cols.map((c, k) => ({ id: id++, system: i, index: k, alignment: 'cerneală', proof: ['cerneală', 'cerneală'], between: [null, null], check: 'neverificat', common: [],
				measures: c.cells.filter((m) => m && m.bars[0] != null && m.bars[1] != null).map((m) => { const z = ids[m.page].get(m.staff + ':' + m.index); return { staff: B[m.page].staff + m.staff, bars: m.bars.map((x) => x + B[m.page].bar), measure: z == null ? null : z, totals: [], excluded: 'neverificat' }; }) }))) };
	}
	const CLEF = { sol: 'sol-2', sol8: 'sol-2-octava-jos', fa: 'fa-4', do1: 'do-1', do2: 'do-2', do3: 'do-3', do4: 'do-4' };
	const BASIS = 'partitura din SCOR, în ordinea scrisă (repetițiile și voltele se desfac la exportul MIDI): fiecare coloană pornește împreună pe toate portativele; se redau măsurile dovedite, cele cu înălțime nesigură și cele verificate de om, iar cele deschise sunt liniște; notele legate sună o singură dată; notele scrise de om fără un cap pe foaie sunt doar în SCOR; velocity 80, canal = partida mod 16, 120 de pătrimi pe minut';
	function perf(doc, score, B, ids, event) {
		const p = { clefs: [], basis: BASIS, tempos: [{ at: '0', bpm: BPM }], spans: [], notes: [], total: '0', totalSec: 0 }, sec = (t) => t / DIV * 60 / BPM, held = new Map(), L = [];
		doc.pages.forEach((q, i) => { if (has(q)) q.R.staves.forEach((_, k) => { const s = score.systems.find((y) => y.page === i && y.staves.includes(k)), c = s && s.ctx[s.parts[s.staves.indexOf(k)]]; p.clefs.push({ staff: B[i].staff + k, clef: c && c.clef ? CLEF[c.clef] || c.clef : 'necitită', status: 'provizorie' }); }); });
		let t = 0;
		for (const s of score.systems) for (const c of s.cols) {
			const cells = c.cells.filter(Boolean), ends = cells.filter((m) => m.final).map((m) => SCORE.endOf(m.final)), full = c.T || 4 * DIV, len = ends.length && cells.some((m) => m.short) ? Math.min(full, Math.max(...ends)) : full;
			for (const m of cells) {
				const id = ids[m.page].get(m.staff + ':' + m.index), b = B[m.page], staff = b.staff + m.staff;
				if (id == null) continue;
				p.spans.push({ measure: id, staff, start: rat(t), length: rat(len), played: !!m.final, reason: m.final ? '' : m.why || 'deschisă' });
				if (m.final && m.ctx.clef) m.final.forEach((n, i) => { if (!n.rest) n.heads.forEach((h, k) => {
					const midi = m.pitch[i][k].midi, key = m.part + ':' + midi + ':', e = h.id == null ? null : event[m.page].get(id + ':' + h.id), was = held.get(key + (t + n.on)), end = t + n.on + n.dur;
					let x = m.tieIn.has(h) && was;
					if (x) x.end = end; else if (e != null && midi >= 0 && midi <= 127) L.push(x = { on: t + n.on, end, tup: n.tup ? n.tup.p : 0, midi, channel: m.part % 16, staff, event: e, head: b.head + h.id, measure: id });
					if (x && m.tieOut.has(h)) held.set(key + end, x);
				}); });
			}
			t += len;
		}
		L.sort((a, b) => a.on - b.on || a.staff - b.staff || a.midi - b.midi || a.head - b.head || a.event - b.event);
		p.notes = L.map((x) => { const on = rat(x.on, x.tup); return { onset: on, duration: sum(rat(x.end, x.tup), on, -1n), onsetSec: sec(x.on), durationSec: sec(x.end - x.on), midi: x.midi, cents: 0, velocity: 80, channel: x.channel, staff: x.staff, event: x.event, head: x.head, measure: x.measure }; });
		p.total = rat(t); p.totalSec = sec(t);
		return p;
	}
	function head(doc, score, B) {
		const h = { engine: 'idsr-engine2', src: 'idsr v' + IDSR.MAJOR + '.' + IDSR.MINOR, sourceName: (doc.files && doc.files[0] && doc.files[0].name) || doc.title || '', requestedMeter: doc.meter || '', sourceWidth: 0, sourceHeight: 0, frame: null, staves: [], systems: score.systems.map((s, i) => ({ id: i, staves: s.staves.map((k) => B[s.page].staff + k) })) };
		doc.pages.forEach((p, q) => {
			if (p.R) { h.sourceWidth = Math.max(h.sourceWidth, p.R.width); h.sourceHeight += p.R.height; }
			if (has(p)) p.R.staves.forEach((s, k) => h.staves.push({ id: B[q].staff + k, system: score.systems.findIndex((y) => y.page === q && y.staves.includes(k)), S: s.S, thickness: s.lines[2].th, U0: s.x0, U1: s.x1, origin: [s.x0, yAt(s.lines[0].pts, s.x0) + B[q].y] }));
		});
		const [n, d] = doc.meter ? doc.meter.split('/').map(Number) : [0, 0];
		h.meter = { known: !!doc.meter, source: doc.meter ? 'spus-de-om' : 'pe-măsuri', num: n, den: d, T: doc.meter ? frac(BigInt(4 * n), BigInt(d)) : null, reason: doc.meter ? '' : 'metrul fiecărei măsuri e în SCOR (coloanele)', witnesses: [], totals: [], candidates: [] };
		return h;
	}

	// --- scrierea ---
	const cache = new WeakMap(); // (o pagină citită nu se schimbă la fiecare corectură: chunk-urile ei se scriu o dată)
	const pageOut = (p) => ({ state: { gata: 'citită', gol: 'fără-portative' }[p.state] || 'necitită', turn: p.turn || 0, no: p.no || null, file: p.f == null ? null : p.f, carry: p.carry || null, width: p.R ? p.R.width : 0, height: p.R ? p.R.height : 0, imageType: p.image ? p.imageType || 'image/jpeg' : '', image: p.image || null, reading: p.R || null });
	function pageChunk(p) {
		const v = pageOut(p), was = cache.get(p), key = [v.state, v.turn, v.file, v.carry, p.R, p.R && p.R.brain, p.image];
		if (was && was.key.every((x, i) => x === key[i])) return was.bytes;
		const bytes = ENC.chunk('PAGE', v);
		cache.set(p, { key, bytes });
		return bytes;
	}
	const fileChunk = (f) => { if (!cache.has(f)) cache.set(f, ENC.chunk('FILE', f)); return cache.get(f); };
	let last = { key: [], v: null };
	function readingChunks(pages, B) {
		const key = pages.flatMap((p) => [p.R, p.R && p.R.brain]);
		if (!last.v || key.length !== last.key.length || !key.every((x, i) => x === last.key[i])) { const v = reading(pages, B); last = { key, v: { ids: v.ids, event: v.event, ok: v.ambg.ok, geom: ENC.chunk('GEOM', v.geom), musc: ENC.chunk('MUSC', v.musc), ambg: ENC.chunk('AMBG', v.ambg) } }; }
		return last.v;
	}
	function write(doc, score) {
		const B = bases(doc.pages), V = readingChunks(doc.pages, B), h = head(doc, score, B);
		const F = { minor: 1, flags: { hasStaves: h.staves.length > 0, l4ok: V.ok, meterKnown: h.meter.known }, precision: 'relative_only', width: h.sourceWidth, height: h.sourceHeight, mmPerUnit: 0 };
		const core = [ENC.chunk('HEAD', h), V.geom, V.musc, ENC.chunk('SYST', syst(doc, score, B, V.ids)), ENC.chunk('PERF', perf(doc, score, B, V.ids, V.event)), V.ambg, ENC.chunk('SCOR', scor(doc, score, B, V.ids))];
		return { file: F, core, pages: doc.pages.map(pageChunk), files: (doc.files || []).map(fileChunk), tail: doc.scribe || doc.base ? [ENC.chunk('SCRB', { v: 1, base: doc.base || null, profile: doc.scribe || null, learned: doc.learned || {} })] : [] };
	}
	// verificarea strictă a ce se schimbă la o corectură (chunk-urile de bază + SCOR), cu paginile și fișierele goale: ele nu s-au schimbat
	const STUB = { PAGE: ENC.chunk('PAGE', { state: 'necitită', turn: 0, no: null, file: null, carry: null, width: 0, height: 0, imageType: '', image: null, reading: null }) };
	const check = (w) => { IDSR.decode(ENC.assemble(w.file, [...w.core, ...w.pages.map(() => STUB.PAGE), ...w.tail])); };
	const bytes = (w) => ENC.assemble(w.file, [...w.core, ...w.pages, ...w.files, ...w.tail]);

	// --- citirea ---
	const buildScore = (doc) => SCORE.build({ pages: doc.pages.map((p) => p.R), meter: doc.meter, per: doc.per, facts: doc.facts, edits: doc.edits, scribe: doc.scribe, learned: doc.learned });
	function open(s, pages, files, scribe) {
		const out = pages.map((p) => ({ state: { 'citită': 'gata', 'fără-portative': 'gol' }[p.state] || 'asteapta', turn: p.turn, no: p.no, f: p.file, carry: p.carry, R: p.reading, image: p.image && p.image.length ? p.image : null, imageType: p.imageType }));
		const B = bases(out), said = (f) => ({ ...(f.clef ? { clef: f.clef } : {}), ...(f.fifths == null ? {} : { fifths: f.fifths }) }), at = (x) => x.page + ':' + x.staff;
		return { title: s.title, cur: s.cur, meter: s.meter, per: s.per, facts: { parts: s.parts.map(said), staves: Object.fromEntries(s.staffFacts.map((f) => [at(f), said(f)])), rows: Object.fromEntries(s.rowFacts.map((f) => [at(f), f.parts])) },
			edits: Object.fromEntries(s.decisions.map((d) => [at(d) + ':' + d.index, { notes: notesIn(d.notes, B[d.page]), short: d.short, by: d.by === 'aleasă' ? { pick: d.pick } : d.by === 'corectată' ? { edit: true } : { sign: true } }])), pages: out, files, ...(scribe ? { base: scribe.base || null, scribe: scribe.profile || null, learned: scribe.learned || {} } : {}) };
	}
	// changed: câte măsuri ies altfel acum decât când s-a scris fișierul (o versiune mai nouă a programului)
	function read(b) {
		const d = IDSR.decode(b);
		if (!d.scor) throw new IDSR.IdsrError('conținut', 'fișierul .idsr nu conține o partitură a aplicației (doar citirea unei imagini)', 0);
		const doc = open(d.scor, d.pages, d.files, d.scribe), score = buildScore(doc), B = bases(doc.pages), ids = reading(doc.pages, B).ids;
		const now = new Map(scor(doc, score, B, ids).measures.map((m) => [`${m.page}:${m.staff}:${m.index}`, JSON.stringify(m)]));
		const changed = d.scor.measures.filter((m) => now.get(`${m.page}:${m.staff}:${m.index}`) !== JSON.stringify(m)).length + Math.max(0, now.size - d.scor.measures.length);
		return { doc, score, changed };
	}
	const api = { write, check, bytes, read, open, buildScore, rat, tick };
	if (node) module.exports = api; else root.DOC = api;
})(typeof self !== 'undefined' ? self : this);
