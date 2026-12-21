/* IDSR · MUSCIMA++ harness · rulează engine2 (engine2/build/engine2) pe un val și îl măsoară față de MuNG cu ACELEAȘI
   toleranțe de potrivire ca tools/muscima/evaluate.js (vederea A): eșantion pe axa obiectului „lovește” o mască MuNG la
   ≤ 2 px Chebyshev; obiectul e TP dacă ≥ 50% din eșantioane lovesc clasa așteptată; un nod MuNG e găsit dacă e acoperit
   ≥ 30% din lungime; capul IDSR e TP dacă centrul cade în cutia capului MuNG lărgită cu 0.1·S (potrivire 1:1).
   Uz: node tools/muscima/evaluate-v2.js v1|v2 [--out=…] [--no-run]
   V2 = test de generalizare la cererea utilizatorului (2026-12-20): DOAR totaluri, fără rânduri pe pagină și fără surse de
   FP (nimic de reglat pe V2). Holdout nu se rulează niciodată. */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const M = require('./mung.js');
const { decodeGray } = require('./png.js');

const ROOT = path.join(__dirname, '..', '..');
const DATA = path.join(ROOT, 'data', 'muscima-pp');
const ANN = path.join(DATA, 'mung', 'v2.0', 'data', 'annotations');
const BIN = path.join(ROOT, 'engine2', 'build', 'engine2');
const R_HIT = 2, HEAD_TOL_S = 0.1, TP_FRAC = 0.5, GT_COVER = 0.3;
const CONTAINERS = new Set(['staff', 'staffSpace', 'staffGrouping', 'measureSeparator', 'keySignature', 'timeSignature', 'dynamicsText', 'otherText', 'tempoText', 'tuple', 'repeat', 'ornamentTrill', 'volta', 'otherNumericSign', 'instrumentSpecific']);
const NH_MAIN = new Set(['noteheadFull', 'noteheadHalf', 'noteheadWhole']);
const NH_ALL = new Set([...NH_MAIN, 'noteheadFullSmall', 'noteheadHalfSmall']);
const BAR = new Set(['barline', 'barlineHeavy']);
// D5 = motorul C++ vechi, același evaluator (măsurat 2026-12-18, rulările salvate D5 pe V1 și V2)
const D5 = {
	v1: { heads: [2056, 411], stems: [2048, 375], beams: [449, 49], bars: [254, 19], dots: [114, 27], flags: [90, 127] },
	v2: { heads: [4060, 1430], stems: [4263, 1235], beams: [863, 114], bars: [750, 79], dots: [225, 71], flags: [285, 399] },
};

function runPage(page, outDir) {
	const im = decodeGray(path.join(DATA, 'images', page + '.png'));
	const g = Buffer.alloc(im.width * im.height);
	for (let i = 0; i < g.length; i++) g[i] = 255 - im.v[i]; // CVC-MUSCIMA: cerneala albă pe negru → cerneala neagră
	const input = Buffer.concat([Buffer.from(JSON.stringify({ width: im.width, height: im.height, format: 'gray8' }) + '\n'), g]);
	const t0 = Date.now();
	const p = spawnSync(BIN, [], { input, maxBuffer: 1 << 30 });
	if (p.status !== 0) throw new Error(page + ': ' + p.stdout.toString().slice(0, 300) + p.stderr.toString().slice(0, 300));
	fs.writeFileSync(path.join(outDir, page + '.json'), p.stdout);
	return Object.assign(JSON.parse(p.stdout.toString('utf8')), { wallMs: Date.now() - t0 });
}

function segSamples(a, b) {
	const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L)), out = [];
	for (let i = 0; i <= n; i++) out.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
	return out;
}

function evalPage(page, R) {
	const gt = M.parse(path.join(ANN, page + '.xml'));
	const leaves = gt.nodes.filter((n) => !CONTAINERS.has(n.cls));
	const idx = M.index(leaves);
	const hitsAt = (x, y) => idx.near(x, y, R_HIT).filter((n) => M.maskDist(n, x, y, R_HIT) <= R_HIT);
	const S = R.calib.S || 29;
	// capete: potrivire 1:1 după distanța normalizată la cutia MuNG
	const gtHeads = gt.nodes.filter((n) => NH_ALL.has(n.cls));
	const cand = [];
	R.heads.forEach((h, hi) => {
		const tol = HEAD_TOL_S * S;
		for (const g of gtHeads) {
			if (h.x < g.left - tol || h.x > g.left + g.w + tol || h.y < g.top - tol || h.y > g.top + g.h + tol) continue;
			cand.push({ hi, g, d: Math.hypot((h.x - g.left - g.w / 2) / g.w, (h.y - g.top - g.h / 2) / g.h) });
		}
	});
	cand.sort((a, b) => a.d - b.d || a.hi - b.hi || a.g.id - b.g.id);
	const h2g = new Map(), g2h = new Map();
	for (const c of cand) if (!h2g.has(c.hi) && !g2h.has(c.g.id)) { h2g.set(c.hi, c.g); g2h.set(c.g.id, c.hi); }
	const fpSrc = {};
	R.heads.forEach((h, hi) => {
		if (h2g.has(hi)) return;
		const hs = hitsAt(h.x, h.y).filter((n) => n.cls !== 'staffLine');
		const k = hs.length ? hs[0].cls : 'fără-adnotare';
		fpSrc[k] = (fpSrc[k] || 0) + 1;
	});
	const heads = { gt: gtHeads.filter((g) => NH_MAIN.has(g.cls)).length, idsr: R.heads.length, found: gtHeads.filter((g) => NH_MAIN.has(g.cls) && g2h.has(g.id)).length, fp: R.heads.length - h2g.size, fpSrc };
	// tije / grinzi / bare: eșantioane pe axă, TP la ≥ 50% în clasa așteptată, nodul găsit la ≥ 30% acoperire
	function judge(objs, okSet, gtNodes) {
		const cov = new Map();
		let tp = 0;
		const fpSrc = {};
		for (const o of objs) {
			const smp = o.pts ? o.pts.slice(1).flatMap((q, k) => segSamples(o.pts[k], q).slice(k ? 1 : 0)) : segSamples(o.a, o.b);
			let k = 0;
			const byCls = {};
			for (const [x, y] of smp) {
				const hs = hitsAt(x, y);
				if (hs.some((n) => okSet.has(n.cls))) k++;
				for (const n of new Set(hs.map((n) => n.cls))) byCls[n] = (byCls[n] || 0) + 1;
			}
			if (k / smp.length >= TP_FRAC) {
				tp++;
				for (const [x, y] of smp) for (const n of hitsAt(x, y)) if (gtNodes.has(n)) { if (!cov.has(n)) cov.set(n, new Set()); cov.get(n).add(Math.round(x) + ',' + Math.round(y)); }
			} else {
				const top = Object.entries(byCls).filter(([c]) => c !== 'staffLine').sort((a, b) => b[1] - a[1])[0];
				const src = top && top[1] >= 0.2 * smp.length ? top[0] : 'fără-adnotare';
				fpSrc[src] = (fpSrc[src] || 0) + 1;
			}
		}
		let found = 0;
		for (const n of gtNodes) { const c = cov.get(n); if (c && c.size >= GT_COVER * Math.max(n.w, n.h)) found++; }
		return { gt: gtNodes.size, idsr: objs.length, tp, found, fp: objs.length - tp, fpSrc };
	}
	const stems = judge(R.stems, new Set(['stem']), new Set(gt.nodes.filter((n) => n.cls === 'stem')));
	const beams = judge(R.beams.map((b) => ({ a: b.a, b: b.b, pts: b.pts })), new Set(['beam']), new Set(gt.nodes.filter((n) => n.cls === 'beam')));
	const bars = judge(R.bars, BAR, new Set(gt.nodes.filter((n) => BAR.has(n.cls))));
	const staves = { gt: gt.nodes.filter((n) => n.cls === 'staff').length, idsr: R.staves.length };
	// punctele și steagurile: ipotezele contractului (punct-ambiguu / steag-ambiguu), cerneala lor = cutiile elementelor;
	// punctul e TP dacă centrul cutiei cade într-un augmentationDot MuNG (lărgit cu 0.1·S, 1:1); steagul, dacă cutia lui
	// atinge un nod steag MuNG
	const G = R.relations || { signals: [], unexplained: [] };
	const boxOf = new Map(G.unexplained.map((u) => [u.kind + ':' + u.id, u.box]));
	// (faptele: elementele cu clasa „punct” / „steag” — punctul / steagul citit în durata tijei — se numără la fel)
	const sym = (kind, okCls, center, fact) => {
		const gtN = gt.nodes.filter((n) => okCls(n.cls)), used = new Set();
		let n = 0, tp = 0;
		const items = G.signals.filter((x) => x.kind === kind).flatMap((s) => s.items).concat(G.unexplained.filter((u) => u.class === fact));
		for (const it of items) {
			const b = boxOf.get(it.kind + ':' + it.id);
			if (!b) continue;
			n++;
			const tol = HEAD_TOL_S * S, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
			const g = gtN.find((q) => !used.has(q.id) && (center ? cx >= q.left - tol && cx <= q.left + q.w + tol && cy >= q.top - tol && cy <= q.top + q.h + tol
				: b[0] <= q.left + q.w && b[2] >= q.left && b[1] <= q.top + q.h && b[3] >= q.top));
			if (g) { used.add(g.id); tp++; }
		}
		return { gt: gtN.length, idsr: n, found: tp, fp: n - tp, fpSrc: {} };
	};
	const dots = sym('punct-ambiguu', (c) => c === 'augmentationDot', true, 'punct');
	const flags = sym('steag-ambiguu', (c) => /^flag/.test(c), false, 'steag');
	return { page, S: R.calib.S, w: R.calib.w, ms: R.ms.total, staves, heads, stems, beams, bars, dots, flags, resid: R.residual.px, ink: R.residual.inkPx };
}

function main() {
	const args = process.argv.slice(2);
	const wave = args.find((a) => !a.startsWith('--')) || 'v1';
	if (wave !== 'v1' && wave !== 'v2') throw new Error('engine2 se măsoară doar pe V1 (și V2 doar ca totaluri); Holdout nu se atinge');
	const blind = wave === 'v2';
	const outDir = path.resolve((args.find((a) => a.startsWith('--out=')) || '').slice(6) || path.join(DATA, 'out', blind ? 'E2-v2' : 'E2'));
	fs.mkdirSync(outDir, { recursive: true });
	const pages = JSON.parse(fs.readFileSync(path.join(DATA, 'splits.json'), 'utf8')).waves[wave].pages;
	const rows = [];
	for (const pg of pages) {
		const R = args.includes('--no-run') ? JSON.parse(fs.readFileSync(path.join(outDir, pg + '.json'), 'utf8')) : runPage(pg, outDir);
		const r = evalPage(pg, R);
		rows.push(r);
		if (!blind) console.log(`${pg.replace('CVC-MUSCIMA_', '').replace('_D-ideal', '')}\tS ${r.S.toFixed(1)} w ${r.w.toFixed(1)}\tportative ${r.staves.idsr}/${r.staves.gt}\tcapete ${r.heads.found}/${r.heads.gt} FP ${r.heads.fp}\ttije ${r.stems.found}/${r.stems.gt} FP ${r.stems.fp}\tgrinzi ${r.beams.found}/${r.beams.gt} FP ${r.beams.fp}\tbare ${r.bars.found}/${r.bars.gt} FP ${r.bars.fp}\trezid ${(100 * r.resid / r.ink).toFixed(1)}%\t${r.ms.toFixed(0)} ms`);
	}
	const sum = (f) => rows.reduce((a, r) => a + f(r), 0);
	const L = ['| clasă | GT | engine2 găsite | engine2 FP | engine2 precizie | D5 găsite | D5 FP |', '|---|---|---|---|---|---|---|'];
	const fpAll = {};
	for (const k of ['heads', 'stems', 'beams', 'bars', 'dots', 'flags']) {
		const gtN = sum((r) => r[k].gt), f = sum((r) => r[k].found), fp = sum((r) => r[k].fp), n = sum((r) => r[k].idsr);
		const d = D5[wave][k];
		L.push(`| ${k} | ${gtN} | ${f} (${(100 * f / gtN).toFixed(1)}%) | ${fp} | ${n ? (100 * (n - fp) / n).toFixed(1) : '–'}% | ${d[0]} (${(100 * d[0] / gtN).toFixed(1)}%) | ${d[1]} |`);
		fpAll[k] = {};
		for (const r of rows) for (const [c, v] of Object.entries(r[k].fpSrc)) fpAll[k][c] = (fpAll[k][c] || 0) + v;
	}
	L.push('', `portative: ${sum((r) => r.staves.idsr)}/${sum((r) => r.staves.gt)} · cerneală reziduală ${(100 * sum((r) => r.resid) / sum((r) => r.ink)).toFixed(1)}% din cerneală · timp mediu ${(sum((r) => r.ms) / rows.length / 1000).toFixed(2)} s/pagină`);
	if (!blind) {
		L.push('', 'FP după clasa MuNG lovită:');
		for (const [k, m] of Object.entries(fpAll)) L.push(`- ${k}: ` + Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([c, v]) => `${c} ${v}`).join(', '));
	}
	const evDir = path.join(DATA, 'eval', 'E2', wave);
	fs.mkdirSync(evDir, { recursive: true });
	fs.writeFileSync(path.join(evDir, 'report.md'), L.join('\n') + '\n');
	if (!blind) fs.writeFileSync(path.join(evDir, 'summary.json'), JSON.stringify(rows, null, 1));
	console.log('\n' + L.join('\n'));
}
if (require.main === module) main();
else module.exports = { evalPage };
