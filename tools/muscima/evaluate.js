/* IDSR · MUSCIMA++ harness · evaluator strat-cu-strat MuNG ↔ IDSR (ieșirea `--batch`: res + relations + brain).
   Instrument de MĂSURĂ, nu motor: pragurile de mai jos sunt toleranțe de potrivire ale evaluatorului (declarate în
   raport), nu reguli de recunoaștere — Pen Test-ul (§2) se aplică motorului, nu riglei cu care îl măsurăm.

   Două vederi complementare:
   (A) obiect IDSR → nodul MuNG „primar” (eșantioane pe geometria obiectului, fiecare eșantion lovește nodurile a căror
       mască e la ≤ R_HIT px Chebyshev) → TP / FP, iar la FP clasa MuNG reală (ce a fost „mâncat”);
   (B) nod MuNG → proprietarul fiecărui pixel de cerneală al lui, dintr-o hartă rasterizată a obiectelor IDSR
       (cap / tijă / grindă / bară / rând / linie suplimentară / ipoteze / neexplicat / reziduu) → canibalizare vs. curat.
   Uz: node tools/muscima/evaluate.js <val> [--out=data/muscima-pp/out/HEAD] [--report=…/report.md] */
'use strict';
const fs = require('fs');
const path = require('path');
const M = require('./mung.js');
const { decodeGray } = require('./png.js');

const ROOT = path.join(__dirname, '..', '..');
const DATA = path.join(ROOT, 'data', 'muscima-pp');
const ANN = path.join(DATA, 'mung', 'v2.0', 'data', 'annotations');

// ── toleranțe ale evaluatorului (nu ale motorului) ──
const R_HIT = 2;          // px: un eșantion pe axa unui obiect IDSR „lovește” o mască MuNG aflată la ≤ 2 px (Chebyshev)
const HEAD_TOL_S = 0.1;   // centrul capului IDSR în cutia capului MuNG lărgită cu 0.1·S
const TP_FRAC = 0.5;      // un obiect IDSR e TP dacă ≥ 50% din eșantioane lovesc noduri din clasa așteptată
const GT_COVER = 0.3;     // un nod MuNG alungit e „găsit” dacă obiectele IDSR potrivite îi acoperă ≥ 30% din lungime
const S_TOL = 0.2;        // (rigla strictă) S IDSR / S MuNG în afara [0.8, 1.25] = portativ „S deviat” (toleranță a evaluatorului, nu a motorului)

const CONTAINERS = new Set(['staff', 'staffSpace', 'staffGrouping', 'measureSeparator', 'keySignature', 'timeSignature', 'dynamicsText', 'otherText', 'tempoText', 'tuple', 'repeat', 'ornamentTrill', 'volta', 'otherNumericSign', 'instrumentSpecific']);
const NH_MAIN = new Set(['noteheadFull', 'noteheadHalf', 'noteheadWhole']);
const NH_ALL = new Set([...NH_MAIN, 'noteheadFullSmall', 'noteheadHalfSmall']);
const BAR = new Set(['barline', 'barlineHeavy']);
const isFlag = (c) => /^flag\d+th(Up|Down)$/.test(c);
const flagLevels = (c) => ({ '8': 1, '16': 2, '32': 3, '64': 4 })[c.match(/^flag(\d+)th/)[1]];
// clase pe care motorul le „știe” (le are în nucleu sau ca ipoteză L3/L4)
const IMPLEMENTED = (c) => NH_ALL.has(c) || c === 'stem' || c === 'beam' || BAR.has(c) || c === 'staffLine' || c === 'legerLine' || isFlag(c) || c === 'augmentationDot';
function family(c) {
	if (/^rest/.test(c) || c === 'multiMeasureRest') return 'pauze';
	if (/Clef$/.test(c)) return 'chei';
	if (/^accidental/.test(c)) return 'alterații';
	if (/^numeral|^timeSig/.test(c)) return 'cifre (metru/tuplet)';
	if (c === 'slur' || c === 'tie') return 'legato/legătură';
	if (/^articulation|^fermata|breathMark/.test(c)) return 'articulații';
	if (/^dynamic/.test(c)) return 'dinamică';
	if (/^character/.test(c)) return 'text';
	if (/^ornament|wiggle/.test(c)) return 'ornamente';
	if (c === 'brace' || c === 'bracket') return 'acolade';
	if (/^repeat/.test(c)) return 'repetiție';
	if (/Tremolo/.test(c)) return 'tremolo';
	if (/grace/.test(c)) return 'grace';
	return 'altele';
}

// ── ownership bits ──
const OB = { head: 1, stem: 2, beam: 4, bar: 8, row: 16, ledger: 32, flagHyp: 64, dotHyp: 128, unexpl: 256, resid: 512 };
const CORE = OB.head | OB.stem | OB.beam | OB.bar;
const UNEX = OB.unexpl | OB.resid | OB.flagHyp | OB.dotHyp | OB.ledger;

function segSamples(x1, y1, x2, y2) {
	const L = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.ceil(L));
	const out = [];
	for (let i = 0; i <= n; i++) out.push([x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n]);
	return out;
}
function polySamples(pts) {
	const out = [];
	for (let k = 1; k < pts.length; k++) { const s = segSamples(pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1]); if (k > 1) s.shift(); out.push(...s); }
	if (pts.length === 1) out.push(pts[0]);
	return out;
}

function evalPage(page, outDir, trace = null, { useInkPaths = false } = {}) {
	const gt = M.parse(path.join(ANN, page + '.xml'));
	const raw = fs.readFileSync(path.join(outDir, page + '.json'), 'utf8');
	const R = JSON.parse(raw);
	const meta = JSON.parse(fs.readFileSync(path.join(outDir, page + '.meta.json'), 'utf8'));
	if (!R.ok) return { page, error: R.error, meta };
	const im = decodeGray(path.join(DATA, 'images', page + '.png'));
	const W = im.width, H = im.height;
	const ink = (x, y) => x >= 0 && y >= 0 && x < W && y < H && im.v[y * W + x] > 127; // cerneala ALBĂ în original
	const G = R.relations, res = R.res, B = R.brain, fr = G.frame;
	// S: al motorului; dacă motorul n-a găsit niciun portativ (S null), S-ul MuNG (mediana distanței dintre liniile
	// consecutive ale aceluiași portativ) — numai pentru toleranțele evaluatorului
	const gtS = (() => {
		const d = [];
		for (const st of gt.nodes.filter((n) => n.cls === 'staff')) {
			const ys = st.out.map((o) => gt.byId.get(o)).filter((t) => t && t.cls === 'staffLine').map((t) => t.top + t.h / 2).sort((a, b) => a - b);
			for (let i = 1; i < ys.length; i++) d.push(ys[i] - ys[i - 1]);
		}
		d.sort((a, b) => a - b);
		return d.length ? d[d.length >> 1] : 20;
	})();
	const S = fr.S || gtS;
	const lineOf = (id) => res.lines[id - 1];
	const edgesById = new Map(res.graph.edges.map((e) => [e.id, e]));
	const massById = new Map(res.graph.masses.map((m) => [m.id, m]));
	const leaves = gt.nodes.filter((n) => !CONTAINERS.has(n.cls));
	const idx = M.index(leaves);
	const parentOf = new Map();
	for (const n of gt.nodes) if (CONTAINERS.has(n.cls) && !/^staff/.test(n.cls) && n.cls !== 'measureSeparator') for (const o of n.out) parentOf.set(o, n.cls);

	// nodurile ale căror măști sunt la ≤ r de (x, y)
	const hitsAt = (x, y, r = R_HIT) => idx.near(x, y, r).filter((n) => M.maskDist(n, x, y, r) <= r);
	// tally pe eșantioane: nod → nr. eșantioane; clasă → nr. eșantioane
	function tally(samples) {
		const byNode = new Map(), byCls = new Map();
		let any = 0;
		for (const [x, y] of samples) {
			const hs = hitsAt(x, y);
			if (hs.length) any++;
			const seenC = new Set();
			for (const n of hs) { byNode.set(n, (byNode.get(n) || 0) + 1); if (!seenC.has(n.cls)) { seenC.add(n.cls); byCls.set(n.cls, (byCls.get(n.cls) || 0) + 1); } }
		}
		let prim = null, pc = 0;
		for (const [n, c] of byNode) if (c > pc || (c === pc && prim && n.id < prim.id)) { prim = n; pc = c; }
		return { n: samples.length, any, byNode, byCls, prim, primFrac: samples.length ? pc / samples.length : 0 };
	}
	const clsFrac = (t, set) => { let best = 0; for (const [c, k] of t.byCls) if (set.has(c)) best = Math.max(best, k); /* clasa dominantă din set */ let sum = 0; const seen = new Set(); return t.n ? best / t.n : 0; };
	// fracția eșantioanelor care lovesc ORICE nod din set (un eșantion numărat o dată)
	function setFrac(samples, set) {
		let k = 0;
		for (const [x, y] of samples) if (hitsAt(x, y).some((n) => set.has(n.cls))) k++;
		return samples.length ? k / samples.length : 0;
	}
	// sursa unui FP: clasa nodului primar, sau „rând de portativ” / „neadnotat”
	const srcOf = (t) => t.prim ? t.prim.cls : (t.any ? '?' : 'fără-adnotare');

	// ── harta de proprietate (B) ──
	const own = new Uint16Array(W * H);
	function paintSeg(x1, y1, x2, y2, rad, bit) {
		const x0 = Math.max(0, Math.floor(Math.min(x1, x2) - rad)), xm = Math.min(W - 1, Math.ceil(Math.max(x1, x2) + rad));
		const y0 = Math.max(0, Math.floor(Math.min(y1, y2) - rad)), ym = Math.min(H - 1, Math.ceil(Math.max(y1, y2) + rad));
		const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
		for (let y = y0; y <= ym; y++) for (let x = x0; x <= xm; x++) {
			if (!ink(x, y)) continue;
			let t = L2 ? ((x - x1) * dx + (y - y1) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
			const ex = x1 + t * dx - x, ey = y1 + t * dy - y;
			if (ex * ex + ey * ey <= rad * rad) own[y * W + x] |= bit;
		}
	}
	const paintPoly = (pts, rad, bit) => { if (pts.length === 1) paintSeg(pts[0][0], pts[0][1], pts[0][0], pts[0][1], rad, bit); for (let k = 1; k < pts.length; k++) paintSeg(pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1], rad, bit); };
	const paintRuns = (runs, bit) => { for (const [y, a, b] of runs) for (let x = a; x <= b; x++) if (ink(x, y)) own[y * W + x] |= bit; };
	const paintDisc = (cx, cy, rad, bit) => paintSeg(cx, cy, cx, cy, rad, bit);
	const capRad = (t) => Math.max(1.5, Math.min((t || 2) / 2 + 1, 0.25 * S));

	const headRad = (h) => 0.5 * Math.max(h.size[0], h.size[1]) * S + 0.5;
	for (const h of G.heads) paintDisc(h.x, h.y, headRad(h), OB.head);
	for (const s of G.stems) { const L = lineOf(s.lineId); paintSeg(s.x1, s.y1, s.x2, s.y2, capRad(L && L.thickness), OB.stem); }
	for (const b of G.beams) { const pl = (b.lineIds || []).map(lineOf).filter(Boolean); if (pl.length) for (const L of pl) paintPoly(L.points, capRad(b.thickness), OB.beam); else paintSeg(b.x1, b.y1, b.x2, b.y2, capRad(b.thickness), OB.beam); }
	for (const b of G.barlines) paintSeg(b.x1, b.y1, b.x2, b.y2, capRad(b.thickness), OB.bar);
	const rowPts = (st, row) => { const out = []; for (let u = st.U0; u <= st.U1; u += 1) { const v = row.a + row.b * u; out.push([u * fr.d[0] + v * fr.n[0], u * fr.d[1] + v * fr.n[1]]); } return out; };
	for (const st of G.staves) for (const row of st.rows) paintPoly(rowPts(st, row), capRad(st.thickness), OB.row);
	const unexById = new Map();
	const strokeSamples = (u) => polySamples((u.edges || []).flatMap((e) => (edgesById.get(e) || { points: [] }).points));
	for (const u of G.unexplained) {
		unexById.set(u.kind + ':' + u.id, u);
		if (u.kind === 'trăsătură') {
			const bit = u.class === 'linie-suplimentară' ? OB.ledger : OB.unexpl;
			for (const e of u.edges || []) { const E = edgesById.get(e); if (E) paintPoly(E.points, 1.5, bit); }
		} else if (u.kind === 'masă') { const m = massById.get(u.id); if (m) paintRuns(m.runs, OB.unexpl); }
	}
	for (const r of res.residual || []) paintRuns(r.runs, OB.resid);
	const hypStrokes = [], hypMasses = [];
	for (const sg of G.signals) {
		if (sg.kind === 'steag-ambiguu' || sg.kind === 'punct-ambiguu') for (const it of sg.items || []) {
			const u = unexById.get(it.kind + ':' + it.id);
			if (!u) continue;
			const bit = sg.kind === 'steag-ambiguu' ? OB.flagHyp : OB.dotHyp;
			if (u.kind === 'trăsătură') for (const e of u.edges || []) { const E = edgesById.get(e); if (E) paintPoly(E.points, 1.5, bit); }
			else { const m = massById.get(u.id); if (m) paintRuns(m.runs, bit); }
		}
	}
	function ownership(n) {
		const f = {}; let area = 0;
		for (let y = 0; y < n.h; y++) for (let x = 0; x < n.w; x++) {
			if (!n.mask[y * n.w + x]) continue;
			area++;
			const o = own[(n.top + y) * W + n.left + x];
			for (const k in OB) if (o & OB[k]) f[k] = (f[k] || 0) + 1;
			if (!o) f.none = (f.none || 0) + 1;
			if (o & CORE) f.core = (f.core || 0) + 1;
			if (o & UNEX) f.unex = (f.unex || 0) + 1;
		}
		for (const k in f) f[k] /= area || 1;
		f.area = area;
		return f;
	}
	const nlen = (n) => Math.max(n.w, n.h);

	// ── portative ──
	const gtStaves = gt.nodes.filter((n) => n.cls === 'staff');
	const stEnds = (st) => { const mid = st.rows[2] || st.rows[Math.floor(st.rows.length / 2)]; const p = (u) => { const v = mid.a + mid.b * u; return [u * fr.d[0] + v * fr.n[0], u * fr.d[1] + v * fr.n[1]]; }; return { p, x0: Math.min(p(st.U0)[0], p(st.U1)[0]), x1: Math.max(p(st.U0)[0], p(st.U1)[0]) }; };
	const staffMatch = new Map(); // gt staff id → {idsr, cover}
	const idsrStaffToGt = new Map();
	for (const st of G.staves) {
		if (!st.rows || st.rows.length < 1) continue;
		const E = stEnds(st);
		for (const g of gtStaves) {
			const ov = Math.min(E.x1, g.left + g.w) - Math.max(E.x0, g.left);
			if (ov <= 0) continue;
			const um = (Math.max(E.x0, g.left) + Math.min(E.x1, g.left + g.w)) / 2;
			const y = E.p(um * fr.d[0])[1];
			if (y < g.top || y > g.top + g.h) continue;
			const cover = ov / g.w;
			const prev = staffMatch.get(g.id);
			if (!prev || cover > prev.cover) staffMatch.set(g.id, { idsr: st.id, cover, x0: E.x0, x1: E.x1 });
			idsrStaffToGt.set(st.id, g.id);
		}
	}
	// (rigla strictă) fiecare bucată a fiecărui rând → eticheta MuNG cu cele mai multe eșantioane (fără staffSpace): o linie a
	// portativului potrivit, linia ALTUI portativ sau alt simbol. Linia principală a rândului = linia portativului cu cele mai
	// multe eșantioane în rând. Verdict (majoritate, fără prag nou):
	//   amestecat  — liniile principale nu sunt 5 linii distincte în ordinea normalei (un rând cu bucăți dar fără nicio linie a
	//                portativului contează ca rând fals), sau un rând are mai multe eșantioane pe ALTE linii decât pe linia lui,
	//                sau S IDSR / S MuNG iese din toleranța S_TOL. Un portativ amestecat e FALS: nu se numără găsit sau parțial;
	//   contaminat — structura e corectă, dar un rând conține și bucăți de pe alte linii sau din alte simboluri;
	//   curat      — fiecare bucată stă pe linia rândului ei. (Un rând fără nicio primitivă e neverificabil, nu e o greșeală.)
	const purity = new Map(); // portativ IDSR → { verdict, why, rows, sRatio, gt }
	for (const st of G.staves) {
		const gid = idsrStaffToGt.get(st.id);
		if (gid === undefined) continue;
		const g = gt.byId.get(gid);
		const lines = g.out.map((o) => gt.byId.get(o)).filter((t) => t && t.cls === 'staffLine').sort((a, b) => (a.top + a.h / 2) - (b.top + b.h / 2));
		const why = [], rows = [];
		for (const row of st.rows) {
			const onLine = new Map(); // indexul liniei portativului → eșantioane
			let otherLine = 0, otherSym = 0, nPieces = 0;
			for (const id of row.lineIds || []) {
				const L = lineOf(id);
				if (!L) continue;
				nPieces++;
				const votes = new Map(), smp = polySamples(L.points);
				for (const [x, y] of smp) for (const n of hitsAt(x, y)) if (n.cls !== 'staffSpace') votes.set(n, (votes.get(n) || 0) + 1);
				let best = null, bk = 0;
				for (const [n, k] of votes) if (k > bk || (k === bk && best && n.id < best.id)) { best = n; bk = k; }
				const li = best ? lines.indexOf(best) : -1;
				if (li >= 0) onLine.set(li, (onLine.get(li) || 0) + smp.length);
				else if (best && best.cls === 'staffLine') otherLine += smp.length;
				else otherSym += smp.length;
			}
			let main = -1, mk = 0, rest = 0;
			for (const [li, k] of onLine) if (k > mk) { main = li; mk = k; }
			for (const [li, k] of onLine) if (li !== main) rest += k;
			rows.push({ main, mainLen: mk, otherLine: rest + otherLine, otherSym, pieces: nPieces });
			if (nPieces && main < 0) why.push('rând fără linia portativului');
			if (main >= 0 && rest + otherLine > mk) why.push('rând majoritar pe alte linii');
		}
		const known = rows.filter((r) => r.main >= 0).map((r) => r.main);
		if (new Set(known).size !== known.length) why.push('două rânduri pe aceeași linie');
		else {
			let up = true, down = true;
			for (let i = 1; i < known.length; i++) { if (known[i] < known[i - 1]) up = false; if (known[i] > known[i - 1]) down = false; }
			if (!up && !down) why.push('rânduri în altă ordine');
		}
		const gS = (() => { const ys = lines.map((t) => t.top + t.h / 2); const d = []; for (let i = 1; i < ys.length; i++) d.push(ys[i] - ys[i - 1]); d.sort((a, b) => a - b); return d.length ? d[d.length >> 1] : null; })();
		const sRatio = gS ? st.S / gS : null;
		if (sRatio !== null && (sRatio < 1 - S_TOL || sRatio > 1 / (1 - S_TOL))) why.push('S deviat');
		const dirty = rows.some((r) => r.otherLine > 0 || r.otherSym > 0);
		purity.set(st.id, { verdict: why.length ? 'amestecat' : dirty ? 'contaminat' : 'curat', why: [...new Set(why)], rows, sRatio: sRatio === null ? null : +sRatio.toFixed(3), gt: gid });
	}
	const verdictOf = (m) => (purity.get(m.idsr) || {}).verdict;
	const staffLines = gt.nodes.filter((n) => n.cls === 'staffLine');
	const slOwn = staffLines.map((n) => ownership(n).row || 0);
	const staves = {
		gt: gtStaves.length, idsr: G.staves.length,
		found: [...staffMatch.values()].filter((m) => m.cover >= 0.9).length,
		partial: [...staffMatch.values()].filter((m) => m.cover < 0.9).length,
		missed: gtStaves.filter((g) => !staffMatch.has(g.id)).map((g) => ({ id: g.id, box: [g.left, g.top, g.w, g.h] })),
		fp: G.staves.filter((s) => !idsrStaffToGt.has(s.id)).map((s) => s.id),
		staffLineInkCovered: slOwn.length ? slOwn.reduce((a, b) => a + b, 0) / slOwn.length : 0,
		signals: G.staffSignals.map((s) => s.kind),
		// (rigla strictă, pe portativele MuNG: potrivirea cea mai bună a fiecăruia) găsite / parțiale × curat / contaminat / amestecat
		strict: (() => { const o = {}; for (const m of staffMatch.values()) { const k = (m.cover >= 0.9 ? 'găsit-' : 'parțial-') + (verdictOf(m) || '?'); o[k] = (o[k] || 0) + 1; } return o; })(),
		// toate portativele IDSR suprapuse peste un portativ MuNG, dar amestecate (și cele care nu sunt potrivirea cea mai bună)
		mixed: [...purity.entries()].filter(([, p]) => p.verdict === 'amestecat').map(([id, p]) => ({ id, gt: p.gt, why: p.why, sRatio: p.sRatio, rows: p.rows })),
		purity: [...purity.entries()].map(([id, p]) => ({ id, gt: p.gt, verdict: p.verdict, sRatio: p.sRatio })),
	};
	const staffCovers = (gStaffId, x) => { const m = staffMatch.get(gStaffId); return m && x >= m.x0 - S && x <= m.x1 + S; };
	const gtStaffOf = (n) => n.out.map((o) => gt.byId.get(o)).find((t) => t && t.cls === 'staff');

	// ── capete ──
	const gtHeads = gt.nodes.filter((n) => NH_ALL.has(n.cls));
	const cand = [];
	for (const h of G.heads) {
		const tol = HEAD_TOL_S * S;
		for (const g of gtHeads) {
			if (h.x < g.left - tol || h.x > g.left + g.w + tol || h.y < g.top - tol || h.y > g.top + g.h + tol) continue;
			const cx = g.left + g.w / 2, cy = g.top + g.h / 2;
			cand.push({ h, g, d: Math.hypot((h.x - cx) / g.w, (h.y - cy) / g.h) });
		}
	}
	cand.sort((a, b) => a.d - b.d || a.h.id - b.h.id || a.g.id - b.g.id);
	const h2g = new Map(), g2h = new Map();
	for (const c of cand) if (!h2g.has(c.h.id) && !g2h.has(c.g.id)) { h2g.set(c.h.id, c.g); g2h.set(c.g.id, c.h); }
	const headAmb = (h) => (h.alternatives || []).some((a) => a.fill);
	const fillConf = {}; // gt cls → idsr fill → n
	const headFP = [], headFN = [];
	for (const h of G.heads) {
		const g = h2g.get(h.id);
		if (g) {
			const f = headAmb(h) ? 'plin|gol' : (h.hollow ? 'gol' : 'plin');
			fillConf[g.cls] = fillConf[g.cls] || {}; fillConf[g.cls][f] = (fillConf[g.cls][f] || 0) + 1;
			continue;
		}
		// FP: dublură (centrul într-un cap deja potrivit) sau sursa din disc
		const dup = gtHeads.find((g2) => g2h.has(g2.id) && h.x >= g2.left && h.x <= g2.left + g2.w && h.y >= g2.top && h.y <= g2.top + g2.h);
		const rad = headRad(h);
		const tl = new Map();
		for (const n of idx.near(h.x, h.y, rad)) {
			let k = 0;
			for (let y = Math.max(n.top, Math.floor(h.y - rad)); y <= Math.min(n.top + n.h - 1, Math.ceil(h.y + rad)); y++)
				for (let x = Math.max(n.left, Math.floor(h.x - rad)); x <= Math.min(n.left + n.w - 1, Math.ceil(h.x + rad)); x++)
					if ((x - h.x) ** 2 + (y - h.y) ** 2 <= rad * rad && n.mask[(y - n.top) * n.w + x - n.left]) k++;
			if (k) tl.set(n, k);
		}
		let prim = null, pk = 0;
		for (const [n, k] of tl) if (n.cls !== 'staffLine' && (k > pk || (k === pk && prim && n.id < prim.id))) { prim = n; pk = k; }
		if (!prim) for (const [n, k] of tl) if (k > pk) { prim = n; pk = k; }
		headFP.push({ id: h.id, x: +h.x.toFixed(1), y: +h.y.toFixed(1), hollow: h.hollow, src: dup ? 'dublură:' + dup.cls : (prim ? prim.cls : 'fără-adnotare'), gt: prim ? prim.id : null, parent: prim ? parentOf.get(prim.id) || null : null });
	}
	for (const g of gtHeads) {
		if (g2h.has(g.id)) continue;
		const gs = gtStaffOf(g);
		const cx = g.left + g.w / 2;
		const o = ownership(g);
		let why;
		if (!gs) why = 'fără-portativ-GT';
		else if (!staffCovers(gs.id, cx)) why = staffMatch.has(gs.id) ? 'portativ-parțial' : 'portativ-ratat';
		else if ((o.stem || 0) >= 0.3) why = 'înghițit-de-tijă';
		else if ((o.beam || 0) >= 0.3) why = 'înghițit-de-grindă';
		else if ((o.bar || 0) >= 0.3) why = 'înghițit-de-bară';
		else if ((o.unex || 0) >= 0.3) why = 'neexplicat';
		else if ((o.row || 0) >= 0.3) why = 'în-rând';
		else why = 'fără-proprietar';
		headFN.push({ id: g.id, cls: g.cls, box: [g.left, g.top, g.w, g.h], why, own: Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'area').map(([k, v]) => [k, +v.toFixed(2)])) });
	}
	const nGtMain = gtHeads.filter((g) => NH_MAIN.has(g.cls)).length;
	const tpMain = gtHeads.filter((g) => NH_MAIN.has(g.cls) && g2h.has(g.id)).length;
	const tpSmall = gtHeads.filter((g) => !NH_MAIN.has(g.cls) && g2h.has(g.id)).length;

	// ── obiecte segment: tije, grinzi, bare ──
	function judgeSegs(objs, sampler, okSet) {
		const outp = [];
		for (const o of objs) {
			const smp = sampler(o);
			const t = tally(smp);
			const frac = setFrac(smp, okSet);
			const nodes = [...t.byNode].filter(([n, k]) => okSet.has(n.cls)).sort((a, b) => b[1] - a[1] || a[0].id - b[0].id);
			const tp = frac >= TP_FRAC && nodes.length > 0;
			// sursa FP: clasa dominantă (fără rândurile de portativ, dacă mai e ceva)
			let src = 'fără-adnotare';
			if (!tp) {
				const cl = [...t.byCls].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
				const nonStaff = cl.filter(([c]) => c !== 'staffLine');
				if (nonStaff.length && nonStaff[0][1] >= 0.2 * t.n) src = nonStaff[0][0];
				else if (cl.length) src = cl[0][0];
			}
			const srcNode = !tp ? ([...t.byNode].filter(([n]) => n.cls === src).sort((a, b) => b[1] - a[1])[0] || [null])[0] : null;
			outp.push({ o, t, frac, tp, nodes: nodes.map(([n, k]) => ({ n, k })), src, srcNode, smp });
		}
		return outp;
	}
	// Separate diagnostic only. The official evaluation keeps the straight chord.
	const stemJ = judgeSegs(G.stems, (s) => useInkPaths && s.inkPath ? s.inkPath.pixels : segSamples(s.x1, s.y1, s.x2, s.y2), new Set(['stem']));
	// grinda: polilinile primitivelor ei (lineIds), nu segmentul x1..x2 dintre tijele de capăt (o grindă dublă topită are
	// două primitive, iar segmentul de capăt le traversează în diagonală)
	const beamSamples = (b) => { const pl = (b.lineIds || []).map(lineOf).filter(Boolean); return pl.length ? pl.flatMap((L) => polySamples(L.points)) : segSamples(b.x1, b.y1, b.x2, b.y2); };
	const beamJ = judgeSegs(G.beams, beamSamples, new Set(['beam']));
	const barJ = judgeSegs(G.barlines, (b) => segSamples(b.x1, b.y1, b.x2, b.y2), BAR);
	const s2g = new Map();
	for (const j of stemJ) if (j.tp) s2g.set(j.o.id, j.nodes[0].n);
	const b2g = new Map(); // beam → set of gt beams (≥ 25% of its samples)
	for (const j of beamJ) if (j.tp) b2g.set(j.o.id, j.nodes.filter((x) => x.k >= 0.25 * j.t.n).map((x) => x.n));
	// acoperirea GT: lungimea acoperită de eșantioanele obiectelor TP
	function gtFound(gtNodes, judged) {
		const cov = new Map();
		for (const j of judged) if (j.tp) for (const [x, y] of j.smp) for (const n of hitsAt(x, y)) if (gtNodes.has(n)) { if (!cov.has(n)) cov.set(n, new Set()); cov.get(n).add(Math.round(x) + ',' + Math.round(y)); }
		const found = new Set();
		for (const n of gtNodes) { const c = cov.get(n); if (c && c.size >= GT_COVER * nlen(n)) found.add(n); }
		return found;
	}
	const gtStems = new Set(gt.nodes.filter((n) => n.cls === 'stem'));
	const gtBeams = new Set(gt.nodes.filter((n) => n.cls === 'beam'));
	const gtBars = new Set(gt.nodes.filter((n) => BAR.has(n.cls)));
	const stemFound = gtFound(gtStems, stemJ), beamFound = gtFound(gtBeams, beamJ), barFound = gtFound(gtBars, barJ);
	const stemDup = (() => { const c = new Map(); for (const j of stemJ) if (j.tp) c.set(j.nodes[0].n, (c.get(j.nodes[0].n) || 0) + 1); return [...c.values()].filter((k) => k > 1).reduce((a, k) => a + k - 1, 0); })();

	// ── muchia cap ↔ tijă ──
	const gtHS = [];
	for (const n of gt.nodes) if (NH_MAIN.has(n.cls)) for (const o of n.out) { const t = gt.byId.get(o); if (t && t.cls === 'stem') gtHS.push([n, t]); }
	const idsrHS = new Set();
	let hsOk = 0, hsWrong = 0, hsUnver = 0;
	const hsWrongEx = [];
	for (const l of G.links.headStem) {
		const g = h2g.get(l.headId), s = s2g.get(l.stemId);
		if (!g || !s) { hsUnver++; continue; }
		if (g.out.includes(s.id)) { hsOk++; idsrHS.add(g.id + ':' + s.id); }
		else { hsWrong++; if (hsWrongEx.length < 30) { const h = G.heads.find((x) => x.id === l.headId); hsWrongEx.push({ head: l.headId, stem: l.stemId, x: h && +h.x.toFixed(0), y: h && +h.y.toFixed(0), gtHead: g.cls, gtStem: s.id }); } }
	}
	const hsRecalled = gtHS.filter(([n, s]) => idsrHS.has(n.id + ':' + s.id)).length;
	const hsBothFound = gtHS.filter(([n, s]) => g2h.has(n.id) && [...s2g.values()].includes(s)).length;

	// ── tijă ↔ grindă (GT: prin capul comun) + număr de grinzi ──
	const gtSB = new Set(), gtBeamCount = new Map(), gtFlagLv = new Map();
	for (const n of gt.nodes) if (NH_ALL.has(n.cls)) {
		const st = n.out.map((o) => gt.byId.get(o)).filter((t) => t && t.cls === 'stem');
		const bm = n.out.map((o) => gt.byId.get(o)).filter((t) => t && t.cls === 'beam');
		const fl = n.out.map((o) => gt.byId.get(o)).filter((t) => t && isFlag(t.cls));
		for (const s of st) {
			for (const b of bm) gtSB.add(s.id + ':' + b.id);
			if (!gtBeamCount.has(s.id)) gtBeamCount.set(s.id, new Set());
			for (const b of bm) gtBeamCount.get(s.id).add(b.id);
			gtFlagLv.set(s.id, Math.max(gtFlagLv.get(s.id) || 0, ...fl.map((f) => flagLevels(f.cls))));
		}
	}
	let sbOk = 0, sbWrong = 0, sbUnver = 0;
	const sbRec = new Set();
	for (const b of G.beams) for (const sid of b.stems) {
		const s = s2g.get(sid), gb = b2g.get(b.id);
		if (!s || !gb || !gb.length) { sbUnver++; continue; }
		const hit = gb.filter((x) => gtSB.has(s.id + ':' + x.id));
		if (hit.length) { sbOk++; for (const x of hit) sbRec.add(s.id + ':' + x.id); } else sbWrong++;
	}
	const beamCnt = { exact: 0, ambiguousWithTruth: 0, wrong: 0, n: 0, errs: {} };
	for (const j of stemJ) {
		if (!j.tp) continue;
		const s = j.nodes[0].n, truth = (gtBeamCount.get(s.id) || new Set()).size;
		const alts = new Set((j.o.alternatives || []).filter((a) => a.source !== 'steag' && a.beamCount !== undefined).map((a) => a.beamCount));
		beamCnt.n++;
		if (j.o.beamCount === truth && !alts.size) beamCnt.exact++;
		else if (j.o.beamCount === truth || alts.has(truth)) beamCnt.ambiguousWithTruth++;
		else { beamCnt.wrong++; const k = `${truth}→${j.o.beamCount}`; beamCnt.errs[k] = (beamCnt.errs[k] || 0) + 1; }
	}

	// ── linii suplimentare ──
	const ledgers = G.unexplained.filter((u) => u.class === 'linie-suplimentară');
	const ledJ = ledgers.map((u) => { const smp = strokeSamples(u); return { o: u, smp, t: tally(smp), frac: setFrac(smp, new Set(['legerLine'])) }; });
	for (const j of ledJ) j.tp = j.frac >= TP_FRAC;
	const gtLed = new Set(gt.nodes.filter((n) => n.cls === 'legerLine'));
	const ledFound = gtFound(gtLed, ledJ);
	const ledMissOwn = {};
	for (const n of gtLed) if (!ledFound.has(n)) {
		const o = ownership(n);
		const k = (o.stem || 0) >= 0.3 ? 'tijă' : (o.beam || 0) >= 0.3 ? 'grindă' : (o.head || 0) >= 0.5 ? 'cap' : (o.row || 0) >= 0.3 ? 'rând' : (o.unexpl || 0) + (o.resid || 0) >= 0.3 ? 'neexplicat-neetichetat' : (o.flagHyp || 0) >= 0.3 ? 'ipoteză-steag' : 'fără-proprietar';
		ledMissOwn[k] = (ledMissOwn[k] || 0) + 1;
	}

	// ── steaguri / puncte (ipoteze L3) ──
	const flagSig = G.signals.filter((s) => s.kind === 'steag-ambiguu');
	const dotSig = G.signals.filter((s) => s.kind === 'punct-ambiguu');
	const gtFlags = gt.nodes.filter((n) => isFlag(n.cls));
	const gtDots = gt.nodes.filter((n) => n.cls === 'augmentationDot');
	const flagHit = new Set(), dotHit = new Set();
	let flagTP = 0, flagFP = 0, flagStemOk = 0, flagLvOk = 0; const flagFPsrc = {};
	for (const sg of flagSig) {
		const smp = (sg.items || []).flatMap((it) => { const u = unexById.get(it.kind + ':' + it.id); return u && u.kind === 'trăsătură' ? strokeSamples(u) : []; });
		const t = tally(smp);
		const fn = [...t.byNode].filter(([n]) => isFlag(n.cls)).sort((a, b) => b[1] - a[1]);
		const frac = setFrac(smp, new Set(gtFlags.map((n) => n.cls)));
		if (fn.length && frac >= TP_FRAC) {
			flagTP++; flagHit.add(fn[0][0]);
			if (trace && trace.flagLinks) trace.flagLinks.push([sg.stems[0], fn[0][0].id, sg.flags]);
			const s = s2g.get(sg.stems[0]);
			const ownerHeads = gt.nodes.filter((n) => NH_ALL.has(n.cls) && n.out.includes(fn[0][0].id));
			if (s && ownerHeads.some((h) => h.out.includes(s.id))) flagStemOk++;
			if (flagLevels(fn[0][0].cls) === sg.flags) flagLvOk++;
		} else {
			flagFP++;
			const src = srcOf(t);
			flagFPsrc[src] = (flagFPsrc[src] || 0) + 1;
			if (trace && trace.flagMisses) trace.flagMisses.push({ index: flagSig.indexOf(sg), src, id: t.prim?.id });
		}
	}
	let dotTP = 0, dotFP = 0; const dotFPsrc = {};
	for (const sg of dotSig) {
		let ok = false, src = 'fără-adnotare';
		for (const it of sg.items || []) {
			const m = massById.get(it.id); if (!m) continue;
			const hs = hitsAt(m.x, m.y, R_HIT);
			const d = hs.find((n) => n.cls === 'augmentationDot');
			if (d) { ok = true; dotHit.add(d); } else if (hs.length) src = hs[0].cls;
		}
		if (ok) dotTP++; else { dotFP++; dotFPsrc[src] = (dotFPsrc[src] || 0) + 1; }
	}

	// ── canibalizare (B) + sursele FP ale nucleului (A) ──
	const eaten = new Map(); // gt node id → {head, stem, beam, bar}
	const mark = (n, kind) => { if (!n) return; const e = eaten.get(n.id) || {}; e[kind] = (e[kind] || 0) + 1; eaten.set(n.id, e); };
	for (const f of headFP) if (f.gt !== null && !f.src.startsWith('dublură')) mark(gt.byId.get(f.gt), 'head');
	for (const j of stemJ) if (!j.tp) mark(j.srcNode, 'stem');
	for (const j of beamJ) if (!j.tp) mark(j.srcNode, 'beam');
	for (const j of barJ) if (!j.tp) mark(j.srcNode, 'bar');
	const cannib = [];
	for (const n of leaves) {
		if (IMPLEMENTED(n.cls) || n.cls === 'staffLine') continue;
		const o = ownership(n);
		const e = eaten.get(n.id);
		let cat;
		if (e) cat = 'mâncat';
		else if ((o.unex || 0) >= 0.5) cat = 'curat-neexplicat';
		else if ((o.core || 0) >= 0.25) cat = 'absorbit-în-nucleu';
		else if ((o.row || 0) >= 0.25) cat = 'absorbit-în-rânduri';
		else if ((o.unex || 0) > 0) cat = 'parțial-neexplicat';
		else cat = 'pierdut';
		cannib.push({ id: n.id, cls: n.cls, parent: parentOf.get(n.id) || null, cat, eaten: e || null, box: [n.left, n.top, n.w, n.h] });
	}
	const fpList = (j, kind) => j.filter((x) => !x.tp).map((x) => ({ kind, id: x.o.id, src: x.src, gt: x.srcNode ? x.srcNode.id : null, parent: x.srcNode ? parentOf.get(x.srcNode.id) || null : null, seg: [x.o.x1, x.o.y1, x.o.x2, x.o.y2].map((v) => +(+v).toFixed(0)), frac: +x.frac.toFixed(2) }));

	// ── vederea condiționată: doar portativele găsite corect (MuNG acoperit ≥ 90% de un singur portativ IDSR, iar acel
	//    portativ nu e amestecat după rigla strictă: un portativ fals nu intră în vederea „corectă”) ──
	const okMatch = (m) => m.cover >= 0.9 && verdictOf(m) !== 'amestecat';
	const okGt = new Set([...staffMatch].filter(([g, m]) => okMatch(m)).map(([g]) => g));
	const okIdsr = new Set([...staffMatch].filter(([g, m]) => okMatch(m)).map(([g, m]) => m.idsr));
	const staffOfNode = (n) => { // portativul MuNG al unui nod: direct, prin capete (tijă/grindă/linie supl./steag) sau prin bara de măsură
		const d = gtStaffOf(n); if (d) return d.id;
		for (const h of gt.nodes) if (NH_ALL.has(h.cls) && h.out.includes(n.id)) { const s2 = gtStaffOf(h); if (s2) return s2.id; }
		for (const m of gt.nodes) if (m.cls === 'measureSeparator' && m.out.includes(n.id)) { const s2 = m.out.map((o) => gt.byId.get(o)).find((t) => t && t.cls === 'staff'); if (s2) return s2.id; }
		// altfel: portativul MuNG a cărui bandă verticală (±2 S) conține centrul
		const cy = n.top + n.h / 2;
		let best = null, bd = Infinity;
		for (const g of gtStaves) { const d2 = cy < g.top ? g.top - cy : cy > g.top + g.h ? cy - g.top - g.h : 0; if (d2 < bd) { bd = d2; best = g; } }
		return best && bd <= 2 * S ? best.id : null;
	};
	const onOk = (n) => okGt.has(staffOfNode(n));
	const sId = new Map(G.stems.map((x) => [x.id, x]));
	const cond = {
		gtStaves: okGt.size,
		heads: { gt: gtHeads.filter((g) => NH_MAIN.has(g.cls) && onOk(g)).length, tp: gtHeads.filter((g) => NH_MAIN.has(g.cls) && onOk(g) && g2h.has(g.id)).length, idsr: G.heads.filter((h) => okIdsr.has(h.staff)).length, fp: headFP.filter((f) => okIdsr.has((G.heads.find((h) => h.id === f.id) || {}).staff)) },
		stems: { gt: [...gtStems].filter(onOk).length, found: [...stemFound].filter(onOk).length, idsr: stemJ.filter((j) => okIdsr.has(j.o.staff)).length, tp: stemJ.filter((j) => j.tp && okIdsr.has(j.o.staff)).length, fp: stemJ.filter((j) => !j.tp && okIdsr.has(j.o.staff)).map((j) => j.src) },
		beams: { gt: [...gtBeams].filter(onOk).length, found: [...beamFound].filter(onOk).length, idsr: beamJ.filter((j) => j.o.stems.some((x) => okIdsr.has((sId.get(x) || {}).staff))).length, tp: beamJ.filter((j) => j.tp && j.o.stems.some((x) => okIdsr.has((sId.get(x) || {}).staff))).length, fp: beamJ.filter((j) => !j.tp && j.o.stems.some((x) => okIdsr.has((sId.get(x) || {}).staff))).map((j) => j.src) },
		bars: { gt: [...gtBars].filter(onOk).length, found: [...barFound].filter(onOk).length, idsr: barJ.filter((j) => j.o.staves.some((x) => okIdsr.has(x))).length, tp: barJ.filter((j) => j.tp && j.o.staves.some((x) => okIdsr.has(x))).length },
		ledgers: { gt: [...gtLed].filter(onOk).length, found: [...ledFound].filter(onOk).length, idsr: ledJ.filter((j) => (j.o.staves || []).some((x) => okIdsr.has(x))).length, tp: ledJ.filter((j) => j.tp && (j.o.staves || []).some((x) => okIdsr.has(x))).length, fp: ledJ.filter((j) => !j.tp && (j.o.staves || []).some((x) => okIdsr.has(x))).map((j) => srcOf(j.t)) },
		headStem: { gt: gtHS.filter(([n]) => onOk(n)).length, recalled: gtHS.filter(([n, st]) => onOk(n) && idsrHS.has(n.id + ':' + st.id)).length },
		stemBeam: { gt: [...gtSB].filter((k) => onOk(gt.byId.get(+k.split(':')[0]))).length, recalled: [...sbRec].filter((k) => onOk(gt.byId.get(+k.split(':')[0]))).length },
		fnWhy: headFN.filter((f) => NH_MAIN.has(f.cls) && onOk(gt.byId.get(f.id))).reduce((a, f) => (a[f.why] = (a[f.why] || 0) + 1, a), {}),
		cannib: cannib.filter((c) => onOk(gt.byId.get(c.id))).reduce((a, c) => { const f = family(c.cls); a[f] = a[f] || { N: 0, eaten: 0, clean: 0 }; a[f].N++; if (c.cat === 'mâncat') a[f].eaten++; if (c.cat === 'curat-neexplicat') a[f].clean++; return a; }, {}),
	};
	cond.flagsOnOk = flagSig.filter((sg) => okIdsr.has((sId.get(sg.stems[0]) || {}).staff)).length;

	// ── Stratul 4 (context) ──
	const verdicts = {};
	// o eroare de contract în Stratul 4 se numără explicit (EROARE-L4), nu oprește evaluarea L1–L3
	if (B && B.error) verdicts['EROARE-L4'] = 1;
	for (const m of (B && B.measures) || []) verdicts[m.verdict] = (verdicts[m.verdict] || 0) + 1;
	if (trace) {
		trace.heads = [...h2g].map(([id, n]) => [id, n.id]);
		trace.stems = [...s2g].map(([id, n]) => [id, n.id]);
		if (trace.ledgerIds) trace.ledgerIds.push(...[...ledFound].map(n => n.id));
		trace.stemIds = [...stemFound].map(n => n.id);
		trace.beams = [...b2g].map(([id, ns]) => [id, ns.map(n => n.id)]);
	}
	const gtMeasures = gt.nodes.filter((n) => n.cls === 'measureSeparator').length;

	return {
		page, meta: { ms: meta.ms, W, H, S: fr.S ? +fr.S.toFixed(2) : null, gtS: +gtS.toFixed(2), staffS: G.staves.map((s) => +s.S.toFixed(2)), scale: res.stats.scale, scaleReason: res.stats.scaleReason, msEngine: res.stats.msDetect + res.stats.msGroup + (G.stats.ms || 0) },
		staves,
		// Numai legături MuNG explicite. Păstrăm inclusiv portativele cu schimbări de cheie.
		clefTruth: G.staves.map(s => {
			const staff = idsrStaffToGt.get(s.id);
			const signs = gt.nodes.filter(n => /Clef$/.test(n.cls) && n.out.includes(staff));
			return { staff: s.id, gt: staff ?? null, strict: okIdsr.has(s.id), signs: signs.map(n => n.cls) };
		}),
		heads: { gtMain: nGtMain, gtSmall: gtHeads.length - nGtMain, idsr: G.heads.length, tpMain, tpSmall, fp: headFP, fn: headFN, fillConf },
		stems: { gt: gtStems.size, idsr: G.stems.length, tp: stemJ.filter((j) => j.tp).length, found: stemFound.size, dup: stemDup, fp: fpList(stemJ, 'stem') },
		beams: { foundIds: [...beamFound].map(n => n.id), gt: gtBeams.size, idsr: G.beams.length, tp: beamJ.filter((j) => j.tp).length, found: beamFound.size, fp: fpList(beamJ, 'beam') },
		bars: { gt: gtBars.size, idsr: G.barlines.length, tp: barJ.filter((j) => j.tp).length, found: barFound.size, fp: fpList(barJ, 'bar'), gtMissed: [...gtBars].filter((n) => !barFound.has(n)).map((n) => ({ id: n.id, cls: n.cls, box: [n.left, n.top, n.w, n.h], own: ownership(n) })) },
		headStem: { foundIds: [...idsrHS], gt: gtHS.length, bothFound: hsBothFound, recalled: hsRecalled, idsr: G.links.headStem.length, ok: hsOk, wrong: hsWrong, unverifiable: hsUnver, wrongEx: hsWrongEx },
		stemBeam: { foundIds: [...sbRec], gt: gtSB.size, recalled: sbRec.size, ok: sbOk, wrong: sbWrong, unverifiable: sbUnver, beamCount: beamCnt },
		ledgers: { gt: gtLed.size, idsr: ledgers.length, tp: ledJ.filter((j) => j.tp).length, found: ledFound.size, missOwner: ledMissOwn, fp: ledJ.filter((j) => !j.tp).map((j) => ({ id: j.o.id, src: srcOf(j.t), box: j.o.box })) },
		flags: { foundIds: [...flagHit].map(n => n.id), gt: gtFlags.length, hyp: flagSig.length, tp: flagTP, fp: flagFP, found: flagHit.size, stemOk: flagStemOk, levelOk: flagLvOk, fpSrc: flagFPsrc, gtStemsWithFlag: [...gtFlagLv.values()].filter((v) => v > 0).length },
		dots: { foundIds: [...dotHit].map(n => n.id), gt: gtDots.length, hyp: dotSig.length, tp: dotTP, fp: dotFP, found: dotHit.size, fpSrc: dotFPsrc },
		cannib,
		coreFP: [...fpList(stemJ, 'stem'), ...fpList(beamJ, 'beam'), ...fpList(barJ, 'bar')],
		L4: { measures: ((B && B.measures) || []).length, error: (B && B.error) || null, verdicts, gtMeasureSeparators: gtMeasures },
		cond,
	};
}

// ── agregare + raport ──
function pct(a, b) { return b ? (100 * a / b).toFixed(1) + '%' : '—'; }
function main() {
	const args = process.argv.slice(2);
	const wave = args.find((a) => !a.startsWith('--')) || 'v1';
	const outDir = path.resolve((args.find((a) => a.startsWith('--out=')) || '--out=' + path.join(DATA, 'out', 'HEAD')).slice(6));
	const S = JSON.parse(fs.readFileSync(path.join(DATA, 'splits.json'), 'utf8'));
	const pages = S.waves[wave] ? S.waves[wave].pages : [wave];
	const evDir = path.join(DATA, 'eval', path.basename(outDir), wave);
	fs.mkdirSync(evDir, { recursive: true });
	const all = [];
	for (const p of pages) {
		const r = evalPage(p, outDir);
		fs.writeFileSync(path.join(evDir, p + '.json'), JSON.stringify(r, (k, v) => (v instanceof Set ? [...v] : v)));
		all.push(r);
		process.stderr.write(`${p} ok\n`);
	}
	const sum = (f) => all.reduce((a, r) => a + (f(r) || 0), 0);
	const L = [];
	const engine = JSON.parse(fs.readFileSync(path.join(outDir, 'engine.json'), 'utf8'));
	L.push(`# MUSCIMA++ · ${wave} · ${pages.length} pagini · motor ${engine.engine} src ${engine.src}`);
	L.push('');
	L.push('## Pagini');
	L.push('| pagina | W×H | scală | S px | ms | portative GT/IDSR/găsite+parțiale (rigla strictă) | capete TP/GT | tije TP/GT | măsuri L4 (verdicte) |');
	L.push('|---|---|---|---|---|---|---|---|---|');
	for (const r of all) L.push(`| ${r.page.replace('CVC-MUSCIMA_', '').replace('_D-ideal', '')} | ${r.meta.W}×${r.meta.H} | ${r.meta.scale} | ${r.meta.S === null ? '— (' + r.meta.gtS + ')' : r.meta.S} | ${r.meta.ms} | ${r.staves.gt}/${r.staves.idsr}/${(r.staves.strict['găsit-curat'] || 0) + (r.staves.strict['găsit-contaminat'] || 0)}+${(r.staves.strict['parțial-curat'] || 0) + (r.staves.strict['parțial-contaminat'] || 0)}p${r.staves.mixed.length ? ' · AMESTECATE ' + r.staves.mixed.length : ''} | ${r.heads.tpMain}/${r.heads.gtMain} | ${r.stems.tp}/${r.stems.gt} | ${r.L4.measures} ${JSON.stringify(r.L4.verdicts)} |`);
	const ms = all.map((r) => r.meta.ms);
	L.push(`\ntimp/pagină: medie ${(ms.reduce((a, b) => a + b, 0) / ms.length / 1000).toFixed(1)} s (min ${(Math.min(...ms) / 1000).toFixed(1)}, max ${(Math.max(...ms) / 1000).toFixed(1)}); S mediu (motor) ${(sum((r) => r.meta.S) / all.filter((r) => r.meta.S).length).toFixed(1)} px (min ${Math.min(...all.filter((r) => r.meta.S).map((r) => r.meta.S)).toFixed(1)}, max ${Math.max(...all.filter((r) => r.meta.S).map((r) => r.meta.S)).toFixed(1)}; pagini fără S: ${all.filter((r) => !r.meta.S).length}); S MuNG mediu ${(sum((r) => r.meta.gtS) / all.length).toFixed(1)} px`);
	L.push('');
	L.push('## Tabel per strat / clasă');
	L.push('| strat | GT | IDSR | TP (IDSR) | Recall (GT găsite) | Precizie | FP |');
	L.push('|---|---|---|---|---|---|---|');
	const row = (name, gtN, idsrN, tp, found, fp) => L.push(`| ${name} | ${gtN} | ${idsrN} | ${tp} | ${found} (${pct(found, gtN)}) | ${pct(tp, idsrN)} | ${fp} |`);
	row('portative (≥90% lățime, fără puritate)', sum((r) => r.staves.gt), sum((r) => r.staves.idsr), sum((r) => r.staves.idsr - r.staves.fp.length), sum((r) => r.staves.found), sum((r) => r.staves.fp.length));
	const stK = (k) => sum((r) => r.staves.strict[k]);
	row('portative, rigla strictă (amestecat = fals)', sum((r) => r.staves.gt), sum((r) => r.staves.idsr), sum((r) => r.staves.idsr - r.staves.fp.length - r.staves.mixed.length), stK('găsit-curat') + stK('găsit-contaminat'), sum((r) => r.staves.fp.length + r.staves.mixed.length));
	row('capete (plin/doime/întreagă)', sum((r) => r.heads.gtMain), sum((r) => r.heads.idsr), sum((r) => r.heads.tpMain + r.heads.tpSmall), sum((r) => r.heads.tpMain), sum((r) => r.heads.fp.length));
	row('tije', sum((r) => r.stems.gt), sum((r) => r.stems.idsr), sum((r) => r.stems.tp), sum((r) => r.stems.found), sum((r) => r.stems.idsr - r.stems.tp));
	row('grinzi', sum((r) => r.beams.gt), sum((r) => r.beams.idsr), sum((r) => r.beams.tp), sum((r) => r.beams.found), sum((r) => r.beams.idsr - r.beams.tp));
	row('bare', sum((r) => r.bars.gt), sum((r) => r.bars.idsr), sum((r) => r.bars.tp), sum((r) => r.bars.found), sum((r) => r.bars.idsr - r.bars.tp));
	row('linii suplimentare', sum((r) => r.ledgers.gt), sum((r) => r.ledgers.idsr), sum((r) => r.ledgers.tp), sum((r) => r.ledgers.found), sum((r) => r.ledgers.idsr - r.ledgers.tp));
	row('steaguri (ipoteze)', sum((r) => r.flags.gt), sum((r) => r.flags.hyp), sum((r) => r.flags.tp), sum((r) => r.flags.found), sum((r) => r.flags.fp));
	row('puncte (ipoteze)', sum((r) => r.dots.gt), sum((r) => r.dots.hyp), sum((r) => r.dots.tp), sum((r) => r.dots.found), sum((r) => r.dots.fp));
	L.push(`\nacoperirea cernelii liniilor de portativ de rândurile IDSR: ${pct(sum((r) => r.staves.staffLineInkCovered), all.length)} (medie pe pagini); semnale de portativ: ${JSON.stringify(all.flatMap((r) => r.staves.signals).reduce((a, k) => (a[k] = (a[k] || 0) + 1, a), {}))}`);
	L.push(`tije duplicate (≥2 tije IDSR pe aceeași tijă MuNG): ${sum((r) => r.stems.dup)}; capete grace potrivite (noteheadFullSmall): ${sum((r) => r.heads.tpSmall)}/${sum((r) => r.heads.gtSmall)}`);
	L.push('');
	L.push('### Portative — rigla strictă (puritatea rândurilor)');
	L.push('Fiecare portativ MuNG după potrivirea lui cea mai bună. Un portativ AMESTECAT (rânduri pe alte linii, două rânduri pe aceeași linie, ordine greșită sau S deviat) e FALS: nu se numără găsit sau parțial.');
	L.push('| portative MuNG | curat | contaminat | AMESTECAT (fals) |');
	L.push('|---|---|---|---|');
	for (const k of ['găsit', 'parțial']) L.push(`| ${k === 'găsit' ? 'găsite (≥ 90% lățime)' : 'parțiale'} | ${stK(k + '-curat')} | ${stK(k + '-contaminat')} | ${stK(k + '-amestecat')} |`);
	L.push(`\nportative IDSR amestecate (toate, și cele care nu sunt potrivirea cea mai bună): ${sum((r) => r.staves.mixed.length)}; portative IDSR fără niciun portativ MuNG: ${sum((r) => r.staves.fp.length)}`);
	for (const r of all) for (const m of r.staves.mixed) L.push(`- ${r.page.replace('CVC-MUSCIMA_', '').replace('_D-ideal', '')} st${m.id} (MuNG ${m.gt}): ${m.why.join(' + ')} · S IDSR / S MuNG ${m.sRatio}`);
	const l4err = all.filter((r) => r.L4.error);
	L.push(`\nerori de contract în Stratul 4 (pagina fără L4, numărată EROARE-L4): ${l4err.length ? l4err.map((r) => `${r.page.replace('CVC-MUSCIMA_', '').replace('_D-ideal', '')}: ${r.L4.error}`).join(' · ') : 'niciuna'}`);
	L.push('');
	L.push('### Umplere: MuNG × IDSR (capete potrivite)');
	const fc = {};
	for (const r of all) for (const [g, m] of Object.entries(r.heads.fillConf)) for (const [f, k] of Object.entries(m)) { fc[g] = fc[g] || {}; fc[g][f] = (fc[g][f] || 0) + k; }
	L.push('| MuNG \\ IDSR | plin | gol | plin|gol (ambiguu) |');
	L.push('|---|---|---|---|');
	for (const g of ['noteheadFull', 'noteheadHalf', 'noteheadWhole', 'noteheadFullSmall']) if (fc[g]) L.push(`| ${g} | ${fc[g].plin || 0} | ${fc[g].gol || 0} | ${fc[g]['plin|gol'] || 0} |`);
	L.push('');
	L.push('### Muchii');
	L.push(`- cap↔tijă: GT ${sum((r) => r.headStem.gt)} · regăsite ${sum((r) => r.headStem.recalled)} (${pct(sum((r) => r.headStem.recalled), sum((r) => r.headStem.gt))}; din cele cu ambele capete găsite ${sum((r) => r.headStem.bothFound)}: ${pct(sum((r) => r.headStem.recalled), sum((r) => r.headStem.bothFound))}) · legături IDSR ${sum((r) => r.headStem.idsr)}: corecte ${sum((r) => r.headStem.ok)}, GREȘITE ${sum((r) => r.headStem.wrong)}, neverificabile (un capăt FP) ${sum((r) => r.headStem.unverifiable)}`);
	L.push(`- tijă↔grindă: GT ${sum((r) => r.stemBeam.gt)} (derivat prin capul comun) · regăsite ${sum((r) => r.stemBeam.recalled)} (${pct(sum((r) => r.stemBeam.recalled), sum((r) => r.stemBeam.gt))}) · legături IDSR corecte ${sum((r) => r.stemBeam.ok)}, GREȘITE ${sum((r) => r.stemBeam.wrong)}, neverificabile ${sum((r) => r.stemBeam.unverifiable)}`);
	const bc = { exact: 0, ambiguousWithTruth: 0, wrong: 0, n: 0, errs: {} };
	for (const r of all) { const x = r.stemBeam.beamCount; bc.exact += x.exact; bc.ambiguousWithTruth += x.ambiguousWithTruth; bc.wrong += x.wrong; bc.n += x.n; for (const [k, v] of Object.entries(x.errs)) bc.errs[k] = (bc.errs[k] || 0) + v; }
	L.push(`- număr de grinzi pe tijele TP: ${bc.n} · exact ${bc.exact} · ambiguu cu adevărul ${bc.ambiguousWithTruth} · GREȘIT ${bc.wrong} ${JSON.stringify(Object.fromEntries(Object.entries(bc.errs).sort((a, b) => b[1] - a[1])))}`);
	L.push(`- steaguri: ipoteze ${sum((r) => r.flags.hyp)}, pe un steag MuNG ${sum((r) => r.flags.tp)} (pe tija corectă ${sum((r) => r.flags.stemOk)}, nivel corect ${sum((r) => r.flags.levelOk)}), false ${sum((r) => r.flags.fp)} ${JSON.stringify(all.reduce((a, r) => { for (const [k, v] of Object.entries(r.flags.fpSrc)) a[k] = (a[k] || 0) + v; return a; }, {}))}`);
	L.push(`- puncte: ipoteze ${sum((r) => r.dots.hyp)}, pe un punct MuNG ${sum((r) => r.dots.tp)}, false ${sum((r) => r.dots.fp)} ${JSON.stringify(all.reduce((a, r) => { for (const [k, v] of Object.entries(r.dots.fpSrc)) a[k] = (a[k] || 0) + v; return a; }, {}))}`);
	L.push(`- linii suplimentare false — sursa: ${JSON.stringify(Object.fromEntries(Object.entries(all.reduce((a, r) => { for (const f of r.ledgers.fp) a[f.src] = (a[f.src] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 12)))}`);
	L.push(`- linii suplimentare ratate — cine le are: ${JSON.stringify(all.reduce((a, r) => { for (const [k, v] of Object.entries(r.ledgers.missOwner)) a[k] = (a[k] || 0) + v; return a; }, {}))}`);
	L.push('');
	L.push('### Capete ratate (FN) — de ce');
	const fnWhy = {};
	for (const r of all) for (const f of r.heads.fn) if (NH_MAIN.has(f.cls)) fnWhy[f.why] = (fnWhy[f.why] || 0) + 1;
	L.push(Object.entries(fnWhy).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · '));
	L.push('');
	L.push('### Capete false (FP) — sursa MuNG');
	const fpSrc = {};
	for (const r of all) for (const f of r.heads.fp) { const k = f.src + (f.parent ? ` (în ${f.parent})` : ''); fpSrc[k] = (fpSrc[k] || 0) + 1; }
	L.push(Object.entries(fpSrc).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · '));
	L.push('');
	L.push('### Tije / grinzi / bare false — sursa MuNG');
	for (const kind of ['stem', 'beam', 'bar']) {
		const m = {};
		for (const r of all) for (const f of r.coreFP) if (f.kind === kind) { const k = f.src + (f.parent ? ` (în ${f.parent})` : ''); m[k] = (m[k] || 0) + 1; }
		L.push(`- ${kind}: ` + Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · '));
	}
	L.push('');
	L.push('## Canibalizare (clase neimplementate)');
	L.push('| familie | clasă | N | mâncat (obiecte false: cap/tijă/grindă/bară) | curat în neexplicat | parțial neexplicat | absorbit în nucleu | absorbit în rânduri | pierdut |');
	L.push('|---|---|---|---|---|---|---|---|---|');
	const cb = new Map();
	for (const r of all) for (const c of r.cannib) {
		const k = c.cls;
		const e = cb.get(k) || { fam: family(k), N: 0, cat: {}, obj: { head: 0, stem: 0, beam: 0, bar: 0 } };
		e.N++; e.cat[c.cat] = (e.cat[c.cat] || 0) + 1;
		if (c.eaten) for (const [t, v] of Object.entries(c.eaten)) e.obj[t] += v;
		cb.set(k, e);
	}
	const cbRows = [...cb].sort((a, b) => (b[1].obj.head + b[1].obj.stem + b[1].obj.beam + b[1].obj.bar) - (a[1].obj.head + a[1].obj.stem + a[1].obj.beam + a[1].obj.bar) || b[1].N - a[1].N);
	for (const [k, e] of cbRows) L.push(`| ${e.fam} | ${k} | ${e.N} | ${e.cat['mâncat'] || 0} (${e.obj.head}/${e.obj.stem}/${e.obj.beam}/${e.obj.bar}) | ${e.cat['curat-neexplicat'] || 0} | ${e.cat['parțial-neexplicat'] || 0} | ${e.cat['absorbit-în-nucleu'] || 0} | ${e.cat['absorbit-în-rânduri'] || 0} | ${e.cat['pierdut'] || 0} |`);
	const famT = {};
	for (const [k, e] of cb) { const f = famT[e.fam] || { N: 0, eaten: 0, obj: 0, clean: 0 }; f.N += e.N; f.eaten += e.cat['mâncat'] || 0; f.obj += e.obj.head + e.obj.stem + e.obj.beam + e.obj.bar; f.clean += e.cat['curat-neexplicat'] || 0; famT[e.fam] = f; }
	L.push('\n| familie | N | mâncate | obiecte false produse | curat în neexplicat |');
	L.push('|---|---|---|---|---|');
	for (const [f, e] of Object.entries(famT).sort((a, b) => b[1].obj - a[1].obj)) L.push(`| ${f} | ${e.N} | ${e.eaten} (${pct(e.eaten, e.N)}) | ${e.obj} | ${e.clean} (${pct(e.clean, e.N)}) |`);
	L.push('');
	L.push('## Condiționat: doar pe portativele găsite corect (≥ 90% lățime, fără cele amestecate)');
	const C = (f) => sum((r) => f(r.cond));
	L.push(`portative MuNG găsite corect: ${C((c) => c.gtStaves)} din ${sum((r) => r.staves.gt)} (excluse ca amestecate: ${stK('găsit-amestecat')})`);
	L.push('| strat | GT pe portative OK | găsite (recall) | IDSR pe portative OK | TP | precizie |');
	L.push('|---|---|---|---|---|---|');
	L.push(`| capete | ${C((c) => c.heads.gt)} | ${C((c) => c.heads.tp)} (${pct(C((c) => c.heads.tp), C((c) => c.heads.gt))}) | ${C((c) => c.heads.idsr)} | ${C((c) => c.heads.idsr - c.heads.fp.length)} | ${pct(C((c) => c.heads.idsr - c.heads.fp.length), C((c) => c.heads.idsr))} |`);
	for (const k of ['stems', 'beams', 'bars', 'ledgers']) L.push(`| ${k} | ${C((c) => c[k].gt)} | ${C((c) => c[k].found)} (${pct(C((c) => c[k].found), C((c) => c[k].gt))}) | ${C((c) => c[k].idsr)} | ${C((c) => c[k].tp)} | ${pct(C((c) => c[k].tp), C((c) => c[k].idsr))} |`);
	L.push(`- cap↔tijă regăsite: ${C((c) => c.headStem.recalled)}/${C((c) => c.headStem.gt)} (${pct(C((c) => c.headStem.recalled), C((c) => c.headStem.gt))}); tijă↔grindă regăsite: ${C((c) => c.stemBeam.recalled)}/${C((c) => c.stemBeam.gt)} (${pct(C((c) => c.stemBeam.recalled), C((c) => c.stemBeam.gt))})`);
	const agg = (f) => all.reduce((a, r) => { for (const k of f(r.cond)) a[k] = (a[k] || 0) + 1; return a; }, {});
	const top = (m, n = 12) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v}`).join(' · ');
	L.push(`- capete ratate (de ce): ${top(all.reduce((a, r) => { for (const [k, v] of Object.entries(r.cond.fnWhy)) a[k] = (a[k] || 0) + v; return a; }, {}))}`);
	L.push(`- capete false (sursa): ${top(agg((c) => c.heads.fp.map((f) => f.src)))}`);
	L.push(`- tije false (sursa): ${top(agg((c) => c.stems.fp))}`);
	L.push(`- grinzi false (sursa): ${top(agg((c) => c.beams.fp))}`);
	L.push(`- linii suplimentare false (sursa): ${top(agg((c) => c.ledgers.fp))}`);
	const cf = {};
	for (const r of all) for (const [f, e] of Object.entries(r.cond.cannib)) { cf[f] = cf[f] || { N: 0, eaten: 0, clean: 0 }; cf[f].N += e.N; cf[f].eaten += e.eaten; cf[f].clean += e.clean; }
	L.push(`- canibalizare pe portative OK (mâncate/N, curate): ${Object.entries(cf).sort((a, b) => b[1].eaten - a[1].eaten).map(([f, e]) => `${f} ${e.eaten}/${e.N} (curat ${e.clean})`).join(' · ')}`);
	L.push('');
	L.push(`Toleranțe evaluator: R_HIT=${R_HIT}px, cap în cutie ±${HEAD_TOL_S}·S, TP ≥ ${TP_FRAC * 100}% eșantioane pe clasa așteptată, nod MuNG găsit dacă ≥ ${GT_COVER * 100}% din lungime e acoperit; rigla strictă: S IDSR / S MuNG în [${1 - S_TOL}, ${+(1 / (1 - S_TOL)).toFixed(2)}]; tijă↔grindă GT derivat (MuNG leagă grinda de cap, nu de tijă).`);
	const rep = (args.find((a) => a.startsWith('--report=')) || '').slice(9) || path.join(evDir, 'report.md');
	fs.writeFileSync(rep, L.join('\n') + '\n');
	console.log(L.join('\n'));
}
if (require.main === module) main();
module.exports = { evalPage };
