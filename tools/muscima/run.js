/* IDSR · MUSCIMA++ harness · rulează motorul C++ (HEAD, binar proaspăt) pe pagini CVC-MUSCIMA „ideal”.
   Normalizare (numai în harness, motorul nu e atins): imaginile CVC-MUSCIMA sunt binare cu cerneala ALBĂ (1) pe fond
   NEGRU (0) → gri f32 cu cerneala 0 (negru) și hârtia 1 (alb): g = 1 − v/255. Nicio altă transformare (fără scalare,
   fără decupare, fără netezire). Un proces per pagină, ca să măsurăm timpul real per pagină.
   Uz: node tools/muscima/run.js <wave|all|pagina…> [--out=data/muscima-pp/out/HEAD] */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { decodeGray } = require('./png.js');
const E = require('../../test/parity/engine-cpp.js');

const ROOT = path.join(__dirname, '..', '..');
const DATA = path.join(ROOT, 'data', 'muscima-pp');
let BIN = process.env.IDSR_BIN || path.join(ROOT, 'port', 'cpp17', 'build', 'idsr');

function pagesOf(arg) {
	const sp = path.join(DATA, 'splits.json');
	if (fs.existsSync(sp)) {
		const S = JSON.parse(fs.readFileSync(sp, 'utf8'));
		if (arg in S.waves) return S.waves[arg].pages;
	}
	if (arg === 'all') return fs.readdirSync(path.join(DATA, 'images')).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)).sort();
	return [arg];
}

function normalize(im) {
	const g = new Float32Array(im.width * im.height);
	for (let i = 0; i < g.length; i++) g[i] = 1 - im.v[i] / 255;
	return g;
}

function runPage(page, outDir) {
	const im = decodeGray(path.join(DATA, 'images', page + '.png'));
	const gray = normalize(im);
	const hdr = { id: page, width: im.width, height: im.height, format: 'gray-f32le', opts: {} };
	const input = Buffer.concat([Buffer.from(JSON.stringify(hdr) + '\n'), Buffer.from(gray.buffer, gray.byteOffset, gray.byteLength)]);
	const t0 = process.hrtime.bigint();
	const p = spawnSync(BIN, ['--batch'], { input, maxBuffer: 1 << 30 });
	const ms = Number(process.hrtime.bigint() - t0) / 1e6;
	if (p.error) throw p.error;
	const txt = p.stdout.toString('utf8').trim();
	const meta = { page, width: im.width, height: im.height, ms: Math.round(ms), exit: p.status, stderr: p.stderr.toString('utf8').trim().slice(0, 2000) };
	fs.writeFileSync(path.join(outDir, page + '.json'), txt);
	fs.writeFileSync(path.join(outDir, page + '.meta.json'), JSON.stringify(meta));
	return meta;
}

function main() {
	const args = process.argv.slice(2);
	const outArg = args.find((a) => a.startsWith('--out='));
	const outDir = outArg ? path.resolve(outArg.slice(6)) : path.join(DATA, 'out', 'HEAD');
	fs.mkdirSync(outDir, { recursive: true });
	const binArg = args.find((a) => a.startsWith('--bin='));
	if (binArg) BIN = path.resolve(binArg.slice(6));
	// --bin=… --no-fresh: un binar de DIAGNOSTIC (copie din scratchpad), înregistrat explicit ca neverificat
	const v = args.includes('--no-fresh') ? Object.assign(E.version(BIN), { unchecked: BIN }) : E.checkFresh(BIN);
	fs.writeFileSync(path.join(outDir, 'engine.json'), JSON.stringify(v));
	const pages = [];
	for (const a of args.filter((a) => !a.startsWith('--'))) pages.push(...pagesOf(a));
	for (const pg of pages) {
		const m = runPage(pg, outDir);
		console.log(`${pg}\t${m.width}×${m.height}\t${m.ms} ms\texit ${m.exit}${m.stderr ? '\t' + m.stderr.split('\n')[0] : ''}`);
	}
}
main();
