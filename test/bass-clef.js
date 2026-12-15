/* Control pe cerneala generatorului. Ultimele două trăsături ale cheii Fa
   de mână sunt punctele. Le separăm după discontinuitatea desenului. */
'use strict';
const assert = require('node:assert/strict');
const engine = require('./parity/engine-cpp');
const gen = require('./corpus/gen');
engine.checkFresh();
const cases = [];
for (const item of gen.list().filter(x => x.id.startsWith('F8f.mână-'))) {
	const scene = item.make();
	const key = scene.truth.syms.find(s => s.kind === 'cheie-fa');
	const ops = scene.cv.ops.get(key.tag);
	const groups = [];
	for (const op of ops) {
		const last = groups.at(-1)?.at(-1);
		if (!last || op.bx0 > last.bx1 || op.bx1 < last.bx0 || op.by0 > last.by1 || op.by1 < last.by0) groups.push([]);
		groups.at(-1).push(op);
	}
	assert(groups.length >= 3);
	const [upper, lower] = groups.slice(-2);
	assert(upper.every(a => lower.every(b => a.by1 < b.by0)));
	const add = (name, gray, expected) => cases.push({ id: item.id + '/' + name, image: { gray, width: scene.w, height: scene.h }, expected });
	add('original', scene.gray, true);
	for (const [name, group] of [['sus', upper], ['jos', lower]]) {
		const gray = scene.gray.slice();
		for (const op of group) {
			for (let y = Math.floor(op.by0); y <= Math.ceil(op.by1); ++y)
				for (let x = Math.floor(op.bx0); x <= Math.ceil(op.bx1); ++x) gray[y * scene.w + x] = 0.95;
		}
		add('fără-' + name, gray, false);
	}
}
assert(cases.length);
const result = engine.runBatch(cases);
for (const c of cases) {
	const r = result.get(c.id);
	assert(r.ok, c.id);
	assert.equal(r.relations.symbols.some(s => s.kind === 'cheie-fa'), c.expected, c.id);
}
console.log(cases.length, 'controale Fa trecute');
