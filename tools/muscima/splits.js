/* IDSR · MUSCIMA++ harness · împărțirea deterministă pe scriitori → data/muscima-pp/splits.json.
   Reguli (în ordine):
   1. holdout-orb ⊇ setul oficial MUSCIMA++ „writer-independent” (specifications/testset-independent.txt): toți
      scriitorii lui, cu toate paginile — ca cifrele de holdout să fie comparabile cu literatura.
   2. v1 = 15 pagini, 15 scriitori diferiți, 15 partituri diferite (N); restul paginilor acestor scriitori NU pot intra
      în alt val (disjuncție strictă) → „rezerva-v1”: oarbă, neinspectată, nefolosită la reglaj (dependentă de scriitor).
      Ca rezerva să fie cât mai mică se iau întâi scriitorii cu 2 pagini (cât timp v2 = 35 rămâne realizabil exact).
   3. v2 = 35 de pagini = TOATE paginile unor scriitori disjuncți de v1 și de holdout (submulțimea lexicografic primă în
      ordinea hash).
   4. holdout-orb = tot restul.
   Ordinea de alegere: sha256("idsr-muscima-v1:" + cheie). Nicio alegere manuală. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA = path.join(__dirname, '..', '..', 'data', 'muscima-pp');
const ANN = path.join(DATA, 'mung', 'v2.0', 'data', 'annotations');
const SPEC = path.join(DATA, 'mung', 'v2.0', 'specifications');
const SEED = 'idsr-muscima-v1:';
const H = (s) => crypto.createHash('sha256').update(SEED + s).digest('hex');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

const pages = fs.readdirSync(ANN).filter((f) => /^CVC-MUSCIMA_W-\d+_N-\d+_D-ideal\.xml$/.test(f)).map((f) => f.slice(0, -4)).sort();
const W = (p) => +p.match(/_W-(\d+)_/)[1], N = (p) => +p.match(/_N-(\d+)_/)[1];
const byW = new Map();
for (const p of pages) { if (!byW.has(W(p))) byW.set(W(p), []); byW.get(W(p)).push(p); }
const readList = (f) => fs.readFileSync(path.join(SPEC, f), 'utf8').split(/\s+/).filter(Boolean);
const indepPages = readList('testset-independent.txt'), depPages = readList('testset-dependent.txt');
const indepW = new Set(indepPages.map(W));
for (const p of indepPages) if (!pages.includes(p)) throw new Error('pagina oficială lipsește: ' + p);
for (const w of indepW) for (const p of byW.get(w)) if (!indepPages.includes(p)) throw new Error(`scriitorul ${w} din setul independent are pagini în afara lui`);

const free = [...byW.keys()].filter((w) => !indepW.has(w)).sort((a, b) => H('W' + a) < H('W' + b) ? -1 : 1);
// v2: submulțimea lexicografic primă (în ordinea hash) de scriitori cu exact `target` pagini
function subsetSum(ws, target) {
	const memo = new Map();
	const go = (i, t) => {
		if (t === 0) return [];
		if (i >= ws.length || t < 0) return null;
		const k = i + ',' + t;
		if (memo.has(k)) return memo.get(k);
		const take = go(i + 1, t - byW.get(ws[i]).length);
		const r = take ? [ws[i], ...take] : go(i + 1, t);
		memo.set(k, r);
		return r;
	};
	return go(0, target);
}
// v1: 15 scriitori diferiți, câte o pagină, 15 partituri N diferite (potrivire bipartită în ordinea hash)
function pickPages(ws) {
	const used = new Set(), pick = new Map();
	const go = (i) => {
		if (i === ws.length) return true;
		const cands = byW.get(ws[i]).slice().sort((a, b) => H(a) < H(b) ? -1 : 1);
		for (const p of cands) if (!used.has(N(p))) { used.add(N(p)); pick.set(ws[i], p); if (go(i + 1)) return true; used.delete(N(p)); pick.delete(ws[i]); }
		return false;
	};
	return go(0) ? ws.map((w) => pick.get(w)) : null;
}
const two = free.filter((w) => byW.get(w).length === 2), more = free.filter((w) => byW.get(w).length > 2);
let plan = null;
for (let k = Math.min(15, two.length); k >= 0 && !plan; k--) {
	const v1W = [...two.slice(0, k), ...more.filter((w) => byW.get(w).length === 3).slice(0, 15 - k)];
	if (v1W.length !== 15) continue;
	const rest = free.filter((w) => !v1W.includes(w));
	const v2W = subsetSum(rest, 35);
	const v1P = pickPages(v1W);
	if (v2W && v1P) plan = { v1W, v1P, v2W, k };
}
if (!plan) throw new Error('nicio împărțire nu satisface constrângerile');
const v1P = plan.v1P.slice().sort();
const reserve = plan.v1W.flatMap((w) => byW.get(w)).filter((p) => !v1P.includes(p)).sort();
const v2P = plan.v2W.flatMap((w) => byW.get(w)).sort();
const holdW = [...byW.keys()].filter((w) => !plan.v1W.includes(w) && !plan.v2W.includes(w)).sort((a, b) => a - b);
const holdP = holdW.flatMap((w) => byW.get(w)).sort();

// verificări
const all = [...v1P, ...reserve, ...v2P, ...holdP];
if (all.length !== pages.length || new Set(all).size !== pages.length) throw new Error('împărțirea nu acoperă exact paginile');
const wset = (ps) => new Set(ps.map(W));
const inter = (a, b) => [...a].filter((x) => b.has(x));
const S1 = wset([...v1P, ...reserve]), S2 = wset(v2P), S3 = wset(holdP);
if (inter(S1, S2).length || inter(S1, S3).length || inter(S2, S3).length) throw new Error('scriitori comuni între valuri');
if (wset(v1P).size !== 15 || new Set(v1P.map(N)).size !== 15) throw new Error('v1 nu are 15 scriitori / 15 partituri');

const w2 = (w) => 'W-' + String(w).padStart(2, '0');
const desc = (ps) => ({ writers: [...wset(ps)].sort((a, b) => a - b).map(w2), scores: [...new Set(ps.map(N))].sort((a, b) => a - b).map((n) => 'N-' + String(n).padStart(2, '0')), count: ps.length, pages: ps });
const out = {
	version: 1,
	dataset: 'MUSCIMA++ v2.0 (MuNG) + CVC-MUSCIMA ideal (image/, cu liniile de portativ)',
	seed: SEED,
	procedure: 'tools/muscima/splits.js — holdout ⊇ testset-independent; v1 = 15 scriitori × 1 pagină, 15 partituri distincte; rezerva-v1 = celelalte pagini ale scriitorilor v1 (oarbă); v2 = toate paginile unor scriitori disjuncți, exact 35; holdout = restul. Ordine sha256(seed + cheie).',
	note: 'Fiecare scriitor are 2–4 pagini: „15 pagini de la 15 scriitori” + disjuncția strictă pe scriitori obligă paginile rămase ale scriitorilor v1 să stea în afara oricărui alt val → rezerva-v1 (oarbă, dependentă de scriitor, nefolosită la reglaj).',
	waves: { v1: desc(v1P), v2: desc(v2P), holdout: desc(holdP), 'rezerva-v1': desc(reserve) },
	official: {
		'testset-independent': { pages: indepPages.length, inHoldout: indepPages.filter((p) => holdP.includes(p)).length },
		'testset-dependent': { pages: depPages.length, inV1: depPages.filter((p) => v1P.includes(p)), inV2: depPages.filter((p) => v2P.includes(p)), inHoldout: depPages.filter((p) => holdP.includes(p)).length, inReserve: depPages.filter((p) => reserve.includes(p)).length },
	},
	checks: { pages: all.length, writers: byW.size, disjointWriters: true, v1DistinctWriters: 15, v1DistinctScores: 15 },
	files: {
		'MUSCIMA-pp_v2.0.zip': sha(path.join(DATA, 'raw', 'MUSCIMA-pp_v2.0.zip')),
		annotations: Object.fromEntries(pages.map((p) => [p, sha(path.join(ANN, p + '.xml')).slice(0, 16)])),
		images: Object.fromEntries(pages.map((p) => [p, sha(path.join(DATA, 'images', p + '.png')).slice(0, 16)])),
	},
	images: { source: 'https://github.com/apacha/OMR-Datasets/releases/download/datasets/CVCMUSCIMA_SR.zip → CvcMuscima-Distortions/ideal/w-XX/image/pNNN.png (citire parțială HTTP Range, tools/muscima/fetch_cvc.py)', polarity: 'cerneală ALBĂ (1) pe fond NEGRU (0), PNG 1 bit gri; harness-ul normalizează g = 1 − v/255 (tools/muscima/run.js), motorul nu e atins' },
};
fs.writeFileSync(path.join(DATA, 'splits.json'), JSON.stringify(out, null, '\t') + '\n');
for (const [k, v] of Object.entries(out.waves)) console.log(k.padEnd(11), String(v.count).padStart(3), 'pagini', String(v.writers.length).padStart(2), 'scriitori', String(v.scores.length).padStart(2), 'partituri');
console.log('v1:', v1P.join(' '));
console.log('k (scriitori cu 2 pagini în v1) =', plan.k, '| oficial dependent în v1/v2:', out.official['testset-dependent'].inV1.length, out.official['testset-dependent'].inV2.length);
