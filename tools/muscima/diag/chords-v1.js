// node tools/muscima/diag/chords-v1.js K O >data/acorduri-v1.json
// Audit strict al unei schimbări care adaugă numai capete pe tije existente.
// Cohorta este înghețată după rularea inițială. Nicio etichetă nu ajunge în motor.
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const M = require('../mung.js');
const root = path.join(__dirname, '../../../data/muscima-pp');
const [before, after] = process.argv.slice(2);
if (!before || !after) throw Error('Alege rularea inițială și candidatul');
const read = (...parts) => JSON.parse(fs.readFileSync(path.join(root, ...parts), 'utf8'));
const census = [], gained = [];
const location = h => [h.x, h.y, h.pos, h.staff, h.hollow, h.stems, h.duration, h.alternatives];
const overlaps = (m, n) => m.runs.some(([y, l, r]) => {
	if (y < n.top || y >= n.top + n.h) return false;
	for (let x = Math.max(l, n.left); x <= r && x < n.left + n.w; x++)
		if (n.mask[(y - n.top) * n.w + x - n.left]) return true;
	return false;
});
for (const page of read('splits.json').waves.v1.pages) {
	const file = page + '.json';
	const [a, b] = [before, after].map(tag => read('eval', tag, 'v1', file));
	const old = read('out', before, file), g = read('out', after, file).relations;
	const gt = M.parse(path.join(root, 'mung/v2.0/data/annotations', page + '.xml'));
	const missing = new Set(b.heads.fn.map(f => f.id));
	const recovered = a.heads.fn.filter(f => !missing.has(f.id));
	const links = n => n.out.map(id => gt.byId.get(id));
	for (const f of a.heads.fn.filter(f => f.why === 'neexplicat' && !f.cls.endsWith('Small'))) {
		const n = gt.byId.get(f.id);
		const stems = links(n).filter(t => t.cls === 'stem');
		const chord = stems.some(t => t.in.some(id => id !== f.id && gt.byId.get(id).cls.startsWith('notehead')));
		const mass = old.res.graph.masses.some(m => overlaps(m, n));
		census.push({ page, id: f.id, cls: f.cls, mass, chord, recovered: !missing.has(f.id) });
	}
	for (const key of ['beams', 'stemBeam', 'headStem', 'flags', 'dots']) {
		const ids = new Set(b[key].foundIds);
		for (const id of a[key].foundIds) assert(ids.has(id), page + ' ' + key + ' ' + id);
	}
	for (const key of ['headStem', 'stemBeam']) for (const field of ['wrong', 'unverifiable'])
		assert(b[key][field] <= a[key][field], page + ' ' + key + ' ' + field);
	for (const key of ['dots', 'flags']) assert(b[key].fp <= a[key].fp);
	for (const key of ['staves', 'stems', 'beams', 'bars', 'ledgers']) assert.deepEqual(b[key], a[key], page + ' ' + key);
	const falseHeads = d => d.heads.fp.map(({ id, ...f }) => f);
	assert.deepEqual(falseHeads(b), falseHeads(a), page + ' capete false');
	const extra = g.heads.slice();
	for (const h of old.relations.heads) {
		const i = extra.findIndex(q => JSON.stringify(location(q)) === JSON.stringify(location(h)));
		assert(i >= 0, page + ' cap modificat ' + h.id);
		extra.splice(i, 1);
	}
	assert.equal(extra.length, recovered.length, page);
	for (const f of recovered) {
		const n = gt.byId.get(f.id), out = links(n);
		const candidates = extra.filter(h => h.x >= n.left && h.x < n.left + n.w && h.y >= n.top && h.y < n.top + n.h);
		assert.equal(candidates.length, 1, page + ' ' + n.id);
		const h = candidates[0];
		extra.splice(extra.indexOf(h), 1);
		assert.equal(n.cls, 'noteheadFull');
		assert.equal(h.hollow, false);
		const staff = out.find(t => t.cls === 'staff');
		assert.equal(b.staves.purity.find(s => s.id === h.staff).gt, staff.id);
		const rows = links(staff).filter(t => t.cls === 'staffLine').sort((x, y) => x.top - y.top);
		const spaces = links(staff).filter(t => t.cls === 'staffSpace').sort((x, y) => x.top - y.top);
		assert.equal(rows.length, 5);
		assert.equal(spaces.length, 6);
		const positions = out.filter(t => rows.includes(t) || spaces.includes(t)).map(t =>
			rows.includes(t) ? rows.indexOf(t) - 2 : spaces.indexOf(t) - 2.5);
		assert.deepEqual(positions, [h.pos], page + ' poziție ' + n.id);
		const stem = out.find(t => t.cls === 'stem');
		assert(b.headStem.foundIds.includes(n.id + ':' + stem.id));
		assert.equal(h.stems.length, 1);
		const s = g.stems.find(s => s.id === h.stems[0]);
		assert(g.signals.some(x => x.kind === 'ramură-acord' && x.heads.includes(h.id) && x.stems.includes(s.id)));
		assert.equal(old.relations.stems.find(t => t.id === s.id).beamCount, s.beamCount);
		gained.push({ page, id: n.id, why: f.why, pos: h.pos, stem: stem.id, beamCount: s.beamCount,
			annotatedBeams: out.filter(t => t.cls === 'beam').length });
	}
}
console.log(JSON.stringify({ total: census.length, noMass: census.filter(c => !c.mass).length,
	chords: census.filter(c => c.chord).length, recovered: census.filter(c => c.recovered).length, gained, census }, null, '\t'));
