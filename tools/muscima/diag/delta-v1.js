// node tools/muscima/diag/delta-v1.js HEAD candidat
// Ambele rulări trebuie evaluate cu evaluate.js care emite foundIds.
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '../../../data/muscima-pp');
const [before, after] = process.argv.slice(2);
if (!before || !after) throw Error('Sunt necesare cele două etichete de rulare');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const pages = read(path.join(root, 'splits.json')).waves.v1.pages;
const totals = {};
const count = (key, n) => { totals[key] = (totals[key] || 0) + n; };
for (const page of pages) {
	const [a, b] = [before, after].map(tag => read(path.join(root, 'eval', tag, 'v1', page + '.json')));
	const change = {};
	function compare(key, oldIds, newIds) {
		if (!oldIds || !newIds) throw Error('Reexecută evaluate.js v1 pentru ambele rulări');
		const left = new Set(oldIds), right = new Set(newIds);
		for (const [prefix, src, dst] of [['+', right, left], ['-', left, right]]) {
			const ids = [...src].filter(i => !dst.has(i));
			if (ids.length) change[prefix + key] = ids;
			count(prefix + key, ids.length);
		}
	}
	const missing = d => d.heads.fn.filter(f => !f.cls.endsWith('Small'));
	// Comparația mulțimilor lipsă se face invers. O lipsă dispărută e o recuperare.
	compare('heads', missing(b).map(f => f.id), missing(a).map(f => f.id));
	const remaining = new Set(missing(b).map(f => f.id));
	const unexplained = missing(a).filter(f => f.why === 'neexplicat');
	const recovered = unexplained.filter(f => !remaining.has(f.id)).map(f => f.id);
	if (recovered.length) change.fromUnexplained = recovered;
	count('unexplainedBefore', unexplained.length);
	count('fromUnexplained', recovered.length);
	for (const k of ['headStem', 'beams', 'stemBeam', 'dots', 'flags']) compare(k, a[k].foundIds, b[k].foundIds);
	for (const k of ['heads', 'beams']) count(k + 'FalseDelta', b[k].fp.length - a[k].fp.length);
	for (const k of ['dots', 'flags']) count(k + 'FalseDelta', b[k].fp - a[k].fp);
	const falseHeads = d => d.heads.fp.map(f => [f.x, f.y, f.src].join('/'));
	compare('falseHeadLocations', falseHeads(a), falseHeads(b));
	for (const k of ['headStem', 'stemBeam']) count(k + 'WrongDelta', b[k].wrong - a[k].wrong);
	if (Object.keys(change).length) console.log(page, JSON.stringify(change));
}
console.log(JSON.stringify(totals, null, '\t'));
