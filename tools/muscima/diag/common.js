/* IDSR · MUSCIMA++ harness · diag: argumentele comune — <val> (implicit v1) și --out=<etichetă> (implicit HEAD) →
   paginile valului, ieșirea motorului (data/muscima-pp/out/<etichetă>) și evaluarea (data/muscima-pp/eval/<etichetă>/<val>). */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..', '..', 'data', 'muscima-pp');
function args() {
	const a = process.argv.slice(2);
	const wave = a.find((s) => !s.startsWith('--')) || 'v1';
	const tag = (a.find((s) => s.startsWith('--out=')) || '--out=HEAD').slice(6);
	const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'splits.json'), 'utf8'));
	if (!S.waves[wave]) throw new Error(`val necunoscut: ${wave}`);
	const out = path.join(ROOT, 'out', tag), ev = path.join(ROOT, 'eval', tag, wave);
	return {
		ROOT, wave, tag, pages: S.waves[wave].pages,
		engine: (p) => JSON.parse(fs.readFileSync(path.join(out, p + '.json'), 'utf8')),
		evaluation: (p) => JSON.parse(fs.readFileSync(path.join(ev, p + '.json'), 'utf8')),
		annotations: (p) => path.join(ROOT, 'mung', 'v2.0', 'data', 'annotations', p + '.xml'),
		short: (p) => p.replace('CVC-MUSCIMA_', '').replace('_D-ideal', ''),
	};
}
module.exports = { args };
