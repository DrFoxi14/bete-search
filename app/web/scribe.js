/* IDSR · profilul scribului: cum desenează mâna aceasta capetele, doimile, steagurile, punctele, pauzele, cheile și alterațiile,
   cum ține penița și cât loc lasă după fiecare durată. 100% exemplare și numărători, nimic antrenat. Exemplarele vin din cerneala
   măsurilor dovedite și a celor hotărâte de om (R.scribe.marks, culese de motor cu nota lor), cu numele pe care li-l dă partitura
   finală; motorul le primește înapoi la citire (antetul „scribe”) și le pune lângă desenele știute.
   O recitire cu profil nu schimbă nimic din ce e deja sigur ori hotărât de om: umple doar măsurile deschise.
     SCRIBE.harvest(doc, score, { only }) → [{ k, m, by }]   SCRIBE.profile(bază, exemplare, doc, score) → profilul
     SCRIBE.header(profil) → șirul pentru motor   SCRIBE.learn(doc, score, p, R2) → { măsură: { notes, … } | { options } } */
'use strict';
(function (root) {
	const node = typeof module !== 'undefined', SCORE = node ? require('./score.js') : root.SCORE, PROPOSE = node ? require('./proposals.js') : root.PROPOSE;
	const DIV = SCORE.DIV, CAP = 48, SIGNS = { diez: '#', bemol: 'b', becar: 'n' }, KINDS = { H: 'capete pline', O: 'doimi și note întregi', f: 'steaguri', g: 'steaguri duble', h: 'steaguri triple', p: 'puncte', q: 'pauze', e: 'pauze', s: 'pauze', t: 'pauze', w: 'pauze', '#': 'diezi', b: 'bemoli', n: 'becari', G: 'chei', F: 'chei', A: 'chei' };
	const solved = (m) => m.status === 'dovedit' || m.status === 'verificat';
	const plain = (dur) => { for (const b of [4, 2, 1, 0.5, 0.25, 0.125]) { if (dur === b * DIV) return { b, dot: false }; if (dur === b * 1.5 * DIV) return { b, dot: true }; } return null; };

	function harvest(doc, score, { only = () => true } = {}) {
		const out = [];
		doc.pages.forEach((page, p) => {
			const R = page && (page.R !== undefined ? page.R : page);
			if (!R || !R.scribe || !R.relations) return;
			const G = R.relations, ofHead = new Map(), ofStem = new Map(), ofStaff = new Map(), clef = new Map();
			for (const a of R.scribe.marks) for (const [k, map] of [['head', ofHead], ['stem', ofStem]]) if (a[k] != null) { if (!map.has(a[k])) map.set(a[k], []); map.get(a[k]).push(a); }
			for (const a of R.scribe.marks) if (a.staff != null) { if (/^[GFA?]/.test(a.m) && !a.u) clef.set(a.staff, a); else { if (!ofStaff.has(a.staff)) ofStaff.set(a.staff, []); ofStaff.get(a.staff).push(a); } }
			for (const m of score.measures) if (m.page === p && solved(m) && m.final && only(m)) {
				const by = m.by ? 1 : 0, put = (k, a) => out.push({ k, m: a.m.slice(2), by }), seen = new Set();
				for (const n of m.final) if (!n.rest) for (const h of n.heads) {
					const z = h.id == null ? null : G.heads[h.id], d = plain(n.tup ? SCORE.written(n.dur, n.tup) : n.dur);
					if (!z || h.near || seen.has(h.id)) continue;
					seen.add(h.id);
					for (const a of ofHead.get(h.id) || []) {
						if (/^[HO]/.test(a.m)) { if (d && z.pos === h.pos) put(d.b >= 2 ? 'O' : 'H', a); }
						else put(h.sign ? SIGNS[h.sign] || null : '-', a);
					}
					for (const s of z.stems || []) if (d && !seen.has('t' + s)) {
						seen.add('t' + s);
						for (const a of ofStem.get(s) || []) {
							if (a.m[0] === 'p') put(d.dot ? 'p' : '-', a);
							else if (!(G.stems[s].beams || []).length && d.b < 1) put({ 0.5: 'f', 0.25: 'g', 0.125: 'h' }[d.b], a);
							else if (d.b >= 1) put('-', a);
						}
					}
				}
				// (pauzele: cele de pe foaie, în ordine, cu cele din partitura finală)
				const u = (id, def) => (id == null ? def : G.barlines[id].u[m.staff]), l = (ofStaff.get(m.staff) || []).filter((a) => a.u > u(m.bars[0], -1e9) && a.u < u(m.bars[1], 1e9)).sort((a, b) => a.u - b.u), rest = m.final.filter((n) => n.rest).sort((a, b) => a.on - b.on);
				if (l.length === rest.length) l.forEach((a, i) => { const d = plain(rest[i].dur); if (d && !d.dot) put({ 1: 'q', 0.5: 'e', 0.25: 's', 0.125: 't' }[d.b] || 'w', a); });
				else if (!rest.length && by) l.forEach((a) => put('-', a));
				// (cheia rândului, sigură ori spusă de om)
				const c = clef.get(m.staff);
				if (c && m.ctx.clefSure && !m.ctx.turns) { clef.delete(m.staff); put(/^do/.test(m.ctx.clef) ? 'A' : m.ctx.clef === 'fa' ? 'F' : 'G', c); }
			}
		});
		return out.filter((a) => a.k);
	}
	// cât trece capul de ultima linie suplimentară: [pe ea], [dincolo de ea], din capetele cu treapta sigură
	function rungs(doc, score, only = () => true) {
		const on = [], off = [];
		doc.pages.forEach((q, p) => {
			const R = q && (q.R !== undefined ? q.R : q);
			if (!R || !R.scribe || !R.scribe.rungs) return;
			const t = new Map(R.scribe.rungs.map((x) => [x[0], x]));
			for (const m of score.measures) if (m.page === p && solved(m) && m.final && only(m)) for (const n of m.final) if (!n.rest) for (const h of n.heads) {
				const x = h.id == null || h.near ? null : t.get(h.id), v = h.pos < 0 ? -h.pos : h.pos - 4;
				if (x && v === x[2]) on.push(x[1]); else if (x && v === x[2] + 0.5) off.push(x[1]);
			}
		});
		return { on, off };
	}
	// profilul: baza (încărcată ori din paginile dinainte) și exemplarele noi; cel mult CAP de fiecare fel, întâi cele hotărâte de om
	function profile(base, marks, doc, score, only) {
		const by = new Map(), had = new Map();
		for (const a of [...marks, ...((base && base.marks) || [])]) {
			// (același desen cu două nume: rămâne cel spus de om, apoi cel mai nou)
			const was = had.get(a.m);
			if (was) { if (a.by > was.by) { was.k = a.k; was.by = a.by; } continue; }
			const x = { k: a.k, m: a.m, by: a.by }; had.set(a.m, x);
		}
		for (const a of had.values()) { if (!by.has(a.k)) by.set(a.k, []); by.get(a.k).push(a); }
		const out = [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1)).flatMap(([, l]) => l.map((a, i) => [a, i]).sort((x, y) => y[0].by - x[0].by || x[1] - y[1]).slice(0, CAP).map(([a]) => a));
		// (penița și spațierea: mijlocul paginilor cunoscute)
		const pens = doc ? doc.pages.map((q) => q && (q.R !== undefined ? q.R : q)).filter((R) => R && R.scribe && R.scribe.pen && R.scribe.pen.w).map((R) => R.scribe.pen) : [], pen = {};
		for (const k of ['w', 'lean', 'spread', 'head', 'shift']) { const l = pens.map((q) => q[k]).filter((x) => x != null).sort((a, b) => a - b); pen[k] = l.length ? l[l.length >> 1] : base && base.pen ? base.pen[k] : null; }
		const space = score ? PROPOSE.spacing(score.measures.filter((m) => solved(m) && m.final).map((m) => m.final.map((n) => ({ on: n.on, u: n.u != null ? n.u : (n.heads[0] || {}).u }))), base && base.space) : (base && base.space) || {};
		const r = doc && score ? rungs(doc, score, only) : { on: [], off: [] }, b = (base && base.rungs) || { on: [], off: [] }, last = (l) => l.slice(0, 200);
		return { v: 1, name: (base && base.name) || '', marks: out, pen, space, rungs: { on: last([...r.on, ...b.on]), off: last([...r.off, ...b.off]) } };
	}
	const header = (P) => (P && P.marks ? P.marks.map((a) => a.k + ':' + a.m).join(';') : '');
	// cele două locuri, dacă scribul le ține despărțite (cel puțin patru capete de fiecare fel, niciunul amestecat)
	const rung = (P) => { const { on, off } = (P && P.rungs) || { on: [], off: [] }; if (on.length < 4 || off.length < 4) return ''; const a = Math.max(...on), b = Math.min(...off); return a < b ? `${a},${b}` : ''; };
	const ask = (P) => ({ scribe: header(P), rung: rung(P) });
	// același profil pentru motor: nu merită recitit nimic
	const same = (a, b) => header(a) === header(b) && rung(a) === rung(b);
	// câte exemplare din fiecare fel, pentru om
	function sum(P) { const n = {}; for (const a of (P && P.marks) || []) if (KINDS[a.k]) n[KINDS[a.k]] = (n[KINDS[a.k]] || 0) + 1; return n; }

	// ce aduce recitirea paginii p: măsurile care încă nu erau sigure, ale aceleiași împărțiri în măsuri
	function learn(doc, score, p, R2) {
		const pages = doc.pages.map((q) => (q && q.R !== undefined ? q.R : q)), R = pages[p], out = {};
		if (!R || !R2 || !R2.staves || R2.staves.length !== R.staves.length || !R2.brain || R2.brain.error) return out;
		const S2 = SCORE.build({ ...doc, pages: pages.map((q, i) => (i === p ? R2 : q)), edits: Object.fromEntries(Object.entries(doc.edits || {}).filter(([k]) => !k.startsWith(p + ':'))), learned: {} });
		const G = R.relations, spot = (h) => { // capul din citirea paginii care e același cu cel recitit
			const z = h.id == null ? null : R2.relations.heads[h.id], S = z ? R.staves[z.staff].S : 1;
			const { id, ...rest } = h, was = z && G.heads.filter((q) => q.staff === z.staff && !q.skip).map((q) => [Math.hypot(q.x - z.x, q.y - z.y), q]).sort((a, b) => a[0] - b[0])[0];
			return was && was[0] < 0.5 * S ? { ...rest, id: was[1].id } : rest;
		};
		const move = (notes) => notes.map(({ u, ...n }) => ({ ...n, beam: -1, tup: n.tup ? { p: n.tup.p, q: n.tup.q } : undefined, heads: n.heads.map(spot) }));
		for (const m of score.measures) if (m.page === p && !solved(m) && !m.by) {
			const n = S2.byId.get(m.id);
			if (!n || n.T !== m.T || n.ctx.turns || [0, 2].some((i) => Math.abs(n.box[i] - m.box[i]) > m.S) || n.part !== m.part) continue;
			if (n.status === 'dovedit') out[m.id] = { notes: move(n.final), clef: n.ctx.clef, fifths: n.ctx.fifths };
			else if (m.status === 'deschis' && n.status === 'inaltime' && n.ctx.sure) out[m.id] = { notes: move(n.final), clef: n.ctx.clef, fifths: n.ctx.fifths, open: true };
			else if (n.status === m.status && n.options.length) out[m.id] = { options: n.options.map((o) => ({ cost: o.cost, short: !!o.short, at: o.at, notes: move(o.notes) })) };
		}
		return JSON.parse(JSON.stringify(out));
	}
	// un profil venit dintr-un fișier: doar ce are forma știută
	function parse(text) {
		let j = null;
		try { j = JSON.parse(text); } catch (e) { /* refuzat mai jos */ }
		if (!j || j.idsr !== 'profil-scrib' || j.v !== 1 || !Array.isArray(j.marks)) throw new Error('nu e un profil de scrib');
		const nums = (l) => (Array.isArray(l) ? l.filter(Number.isFinite).slice(0, 200) : []), obj = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, x]) => Number.isFinite(x)));
		const marks = j.marks.filter((a) => a && (a.k === '-' || KINDS[a.k]) && /^\d{1,2}:\d{1,3}:[A-Za-z0-9_-]+$/.test(a.m)).slice(0, 2000).map((a) => ({ k: a.k, m: a.m, by: a.by ? 1 : 0 }));
		return { v: 1, name: String(j.name || '').slice(0, 80), marks, pen: obj(j.pen), space: obj(j.space), rungs: { on: nums((j.rungs || {}).on), off: nums((j.rungs || {}).off) } };
	}
	const text = (P) => JSON.stringify({ idsr: 'profil-scrib', ...P });
	// profilul unui document: baza aleasă de om și tot ce e sigur pe paginile lui; worth(p): are pagina ce învăța din afara ei?
	const gather = (doc, score) => { const P = profile(doc.base, harvest(doc, score), doc, score); return { ...P, name: (doc.scribe && doc.scribe.name) || P.name }; };
	const worth = (doc, score, p) => !!((doc.base && doc.base.marks.length) || score.measures.some((m) => solved(m) && (m.by || m.page !== p)));
	const api = { parse, text, gather, worth,  harvest, profile, header, ask, same, sum, learn, solved, KINDS };
	if (node) module.exports = api; else root.SCRIBE = api;
})(typeof self !== 'undefined' ? self : this);
