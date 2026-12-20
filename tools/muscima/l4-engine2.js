/* IDSR · MUSCIMA++ harness · engine2 → Stratul 4 → contorul de minciuni, pe cele 7 pagini V1 cu metru scris.
   Contractul G vine din ieșirea engine2 (cheia "relations", data/muscima-pp/out/E2/<pagină>.json, scrisă de
   evaluate-v2.js); Stratul 4 e `port/cpp17/build/idsr --brain`, cu metrul extern (D-L6) doar în aria semnului scris
   (diag/meter-scope.js), restul măsurilor din rularea fără metru.
   O afirmație (dovedit, consistent, rezolvat-prin-ecuație, parțială, ambiguu) e MINCIUNĂ dacă o durată a ei nu e cea din
   MuNG (capetele tijei MuNG potrivite: plin 1 / gol 2 / întreg 4, ÷ 2 pe fiecare grindă și nivel de steag, × 1.5 / 1.75
   pentru puncte) sau dacă în intervalul ei de pe portativ stă o notă / pauză MuNG pe care n-o acoperă.
   Uz: node tools/muscima/l4-engine2.js [--v] [--dir=data/muscima-pp/out/E2] [--json=fișier] */
'use strict';
const fs = require('fs');
const path = require('path');
const M = require('./mung.js');
const E = require('../../test/parity/engine-cpp.js');
const MS = require('./diag/meter-scope.js');

const ROOT = path.join(__dirname, '..', '..');
const DATA = path.join(ROOT, 'data', 'muscima-pp');
const METER = { 'W-04_N-09': '3/4', 'W-05_N-11': '6/8', 'W-07_N-08': '3/4', 'W-27_N-03': '3/4', 'W-37_N-13': '2/4', 'W-40_N-19': '4/4', 'W-43_N-10': '4/4' };
const CLAIM = new Set(['dovedit', 'consistent', 'rezolvat-prin-ecuație', 'rezolvat-prin-tuplet-implicit', 'parțială', 'ambiguu']);
const FL = { flag8thUp: 1, flag8thDown: 1, flag16thUp: 2, flag16thDown: 2, flag32ndUp: 3, flag32ndDown: 3, flag64thUp: 4, flag64thDown: 4 };
const NOTE = /^notehead(Full|Half|Whole)$/, REST = /^rest/;
const RD = { restWhole: 4, restHalf: 2, restQuarter: 1, rest8th: 0.5, rest16th: 0.25, rest32nd: 0.125, rest64th: 0.0625 };
const parse = (s) => { if (s == null) return null; const [a, b] = String(s).split('/'); return b ? +a / +b : +a; };

// brain cu metrul extern în aria semnului scris, restul din rularea fără metru (ca verify-v1)
function brainOf(page, rel) {
	const run = (m) => { const r = E.runBrain([{ id: 'x', meter: m, relations: rel }]).get('x'); if (!r.ok || r.brain.error) throw Error(page + ': ' + (r.error || r.brain.error)); return r.brain; };
	const withM = run(METER[page.slice(12, 21)]), free = run(null), scope = MS.scopeOf(page, rel);
	const off = withM.events.length, VOFF = 1e6;
	const fm = new Map(free.measures.map((m) => [m.staff + ':' + m.index, m]));
	return {
		...withM,
		events: withM.events.concat(free.events.map((e) => ({ ...e, id: e.id + off, hypNote: e.hypNote != null ? e.hypNote + VOFF : e.hypNote }))),
		variables: (withM.variables || []).concat((free.variables || []).map((v) => ({ ...v, id: v.id + VOFF }))),
		measures: withM.measures.map((m) => { if (MS.inScope(scope, rel, m)) return m; const f = fm.get(m.staff + ':' + m.index); return { ...f, events: f.events.map((e) => e + off), fromFree: true }; }),
	};
}

function judgePage(page, rel, b, T, out) {
	const fr = rel.frame;
	const gt = M.parse(path.join(DATA, 'mung', 'v2.0', 'data', 'annotations', page + '.xml'));
	const byId = gt.byId, idx = M.index(gt.nodes.filter((n) => n.cls === 'stem'));
	const headsOfStem = new Map();
	for (const n of gt.nodes) if (/^notehead/.test(n.cls)) for (const o of n.out) if (byId.get(o) && byId.get(o).cls === 'stem') { if (!headsOfStem.has(o)) headsOfStem.set(o, []); headsOfStem.get(o).push(n); }
	const durOf = (h) => {
		const base = h.cls.startsWith('noteheadFull') ? 1 : h.cls.startsWith('noteheadHalf') ? 2 : 4;
		let k = 0, dots = 0;
		for (const o of h.out) { const x = byId.get(o); if (!x) continue; if (x.cls === 'beam') k++; if (FL[x.cls]) k += FL[x.cls]; if (x.cls === 'augmentationDot') dots++; }
		return base / Math.pow(2, k) * (dots === 1 ? 1.5 : dots === 2 ? 1.75 : 1);
	};
	const stemGt = (s) => {
		const c = new Map(), n = Math.max(1, Math.ceil(Math.hypot(s.x2 - s.x1, s.y2 - s.y1)));
		for (let i = 0; i <= n; i++) { const x = s.x1 + (s.x2 - s.x1) * i / n, y = s.y1 + (s.y2 - s.y1) * i / n; for (const g of idx.near(x, y, 2)) if (M.maskDist(g, x, y, 2) <= 2) c.set(g, (c.get(g) || 0) + 1); }
		let best = null, k = 0;
		for (const [g, v] of c) if (v > k) { best = g; k = v; }
		return k / (n + 1) >= 0.5 ? best : null;
	};
	const stems = new Map(rel.stems.map((s) => [s.id, s])), heads = new Map(rel.heads.map((h) => [h.id, h])), bars = new Map(rel.barlines.map((x) => [x.id, x]));
	const vars = new Map((b.variables || []).map((v) => [v.id, v]));
	const where = (x, y) => {
		const U = x * fr.d0[0] + y * fr.d0[1], V = x * fr.n0[0] + y * fr.n0[1];
		let best = -1, bd = Infinity;
		for (const st of rel.staves) {
			const v0 = st.rows[0].a + st.rows[0].b * U, v4 = st.rows[4].a + st.rows[4].b * U, lo = Math.min(v0, v4), hi = Math.max(v0, v4);
			const d = V < lo ? lo - V : V > hi ? V - hi : 0;
			if (d < bd) { bd = d; best = st.id; }
		}
		if (best < 0 || bd > 4 * rel.staves[best].S) return null;
		return { staff: best, u: (U - rel.staves[best].U0) / rel.staves[best].S };
	};
	const gtNotes = gt.nodes.filter((n) => NOTE.test(n.cls) || REST.test(n.cls)).map((n) => { const w = where(n.left + n.w / 2, n.top + n.h / 2); return w && { n, ...w }; }).filter(Boolean);
	const isNimic = (ev) => ev.hypAbsent || (ev.hypNote != null && vars.get(ev.hypNote) && vars.get(ev.hypNote).value === 0) || (ev.value != null && parse(ev.value) === 0);
	const [mn, md] = METER[page.slice(12, 21)].split('/').map(Number), T0 = 4 * mn / md; // pauza întreagă = pauza de măsură: T
	const res = [];
	for (const m of b.measures) {
		if (!CLAIM.has(m.verdict)) continue;
		T.claims++;
		T.byVerdict[m.verdict] = (T.byVerdict[m.verdict] || 0) + 1;
		let bad = false;
		const lines = [], covered = new Set();
		for (const eid of m.events) {
			const ev = b.events[eid];
			if (isNimic(ev)) continue;
			if (ev.stem == null || ev.stem < 0) { // un eveniment fără tijă: pauza citită, judecată pe pauza MuNG de la același loc
				const dv = parse(ev.value != null ? ev.value : ev.duration), sgl = ev.symbol != null ? rel.signals[ev.symbol] : null, eu = sgl ? sgl.u : NaN;
				let best = null;
				for (const n of gtNotes) if (REST.test(n.n.cls) && n.staff === m.staff && Math.abs(n.u - eu) <= 1 && !covered.has(n.n.id) && (!best || Math.abs(n.u - eu) < Math.abs(best.u - eu))) best = n;
				const gd = best ? (best.n.cls === 'restWhole' ? T0 : RD[best.n.cls]) : null, good = gd != null && dv != null && Math.abs(gd - dv) < 1e-9;
				if (best) covered.add(best.n.id);
				if (!good) { bad = true; T.durLies++; }
				lines.push(`  ev${eid} pauză IDSR ${ev.value != null ? ev.value : ev.duration} · MuNG ${best ? best.n.cls : 'nicio pauză'} ${good ? '✓' : '✗'}`);
				continue;
			}
			const s = stems.get(ev.stem), g = s ? stemGt(s) : null, hs = g ? headsOfStem.get(g.id) || [] : [];
			for (const h of hs) covered.add(h.id);
			for (const hid of ev.heads) { const h = heads.get(hid); if (!h) continue; for (const n of gtNotes) if (M.maskDist(n.n, h.x, h.y, 2) <= 2) covered.add(n.n.id); }
			const dv = parse(ev.value != null ? ev.value : ev.duration), gd = hs.map(durOf);
			const good = g && gd.length && gd.every((x) => Math.abs(x - dv) < 1e-9);
			if (!good) { bad = true; T.durLies++; }
			lines.push(`  ev${eid} tija${ev.stem} IDSR ${ev.value != null ? ev.value : ev.duration} · MuNG ${g ? gd.join(',') : 'nicio tijă'} ${good ? '✓' : '✗'}`);
		}
		const uL = m.bars[0] == null ? -Infinity : bars.get(m.bars[0]).u[m.staff], uR = m.bars[1] == null ? Infinity : bars.get(m.bars[1]).u[m.staff];
		for (const n of gtNotes) {
			if (n.staff !== m.staff || !(n.u > uL && n.u < uR) || covered.has(n.n.id)) continue;
			bad = true;
			if (REST.test(n.n.cls)) T.omitRest++; else T.omitNote++;
			lines.push(`  OMIS: ${n.n.cls}#${n.n.id} u=${n.u.toFixed(2)}`);
		}
		if (bad) T.lies++;
		res.push({ staff: m.staff, index: m.index, verdict: m.verdict, total: m.total, lie: bad });
		out.push(`${page.slice(12, 21)} portativ ${m.staff} măsura ${m.index} · ${m.verdict} · total ${m.total} · ${bad ? 'MINCIUNĂ' : 'corectă'}\n${lines.join('\n')}`);
	}
	return res;
}

function main() {
	const args = process.argv.slice(2);
	const dir = path.resolve((args.find((a) => a.startsWith('--dir=')) || '').slice(6) || path.join(DATA, 'out', 'E2'));
	const pages = JSON.parse(fs.readFileSync(path.join(DATA, 'splits.json'), 'utf8')).waves.v1.pages.filter((p) => METER[p.slice(12, 21)]);
	const T = { claims: 0, lies: 0, durLies: 0, omitNote: 0, omitRest: 0, byVerdict: {} }, VT = {}, out = [], perPage = {};
	for (const pg of pages) {
		const rel = JSON.parse(fs.readFileSync(path.join(dir, pg + '.json'), 'utf8')).relations;
		const b = brainOf(pg, rel);
		for (const m of b.measures) VT[m.verdict] = (VT[m.verdict] || 0) + 1;
		const c0 = T.claims, l0 = T.lies;
		perPage[pg.slice(12, 21)] = { measures: judgePage(pg, rel, b, T, out) };
		console.log(`${pg.slice(12, 21)}\tafirmații ${T.claims - c0}\tminciuni ${T.lies - l0}\tmăsuri ${b.measures.length}`);
	}
	if (args.includes('--v')) console.log(out.join('\n'));
	console.log(`verdicte: ${JSON.stringify(VT)}`);
	console.log(`engine2 → Stratul 4: afirmații ${T.claims} ${JSON.stringify(T.byVerdict)} · MINCIUNI ${T.lies} (durată greșită ${T.durLies}, note omise ${T.omitNote}, pauze omise ${T.omitRest})`);
	const js = args.find((a) => a.startsWith('--json='));
	if (js) fs.writeFileSync(js.slice(7), JSON.stringify({ T, perPage }, null, 1));
}
main();
