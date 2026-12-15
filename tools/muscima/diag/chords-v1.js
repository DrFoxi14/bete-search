// node tools/muscima/diag/chords-v1.js K O >data/acorduri-v1.json
// node tools/muscima/diag/chords-v1.js O Y --solo >data/solo-v1.json
// Implicit verifică adăugarea de capete pe tije existente.
// --solo verifică grupul fără masă și fără tijă comună, inclusiv tijele noi.
// Cohorta este înghețată după rularea inițială. Nicio etichetă nu ajunge în motor.
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const M = require('../mung.js');
const root = path.join(__dirname, '../../../data/muscima-pp');
const [before, after] = process.argv.slice(2);
const solo = process.argv.includes('--solo');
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
// Măștile pot fi disjuncte chiar dacă desenul are continuitate.
// Numărăm separat suprapunerea și adiacența prin latură sau colț.
function incidence(n, stems) {
	if (!stems.length) return 'fără tijă';
	let adjacent = false;
	for (const t of stems) {
		const ink = (x, y) => x >= 0 && y >= 0 && x < t.w && y < t.h && t.mask[y * t.w + x];
		for (let i = 0; i < n.mask.length; i++) {
			if (!n.mask[i]) continue;
			const x = n.left + i % n.w - t.left, y = n.top + Math.floor(i / n.w) - t.top;
			if (ink(x, y)) return 'suprapunere';
			for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++)
				if (ink(x + dx, y + dy)) adjacent = true;
		}
	}
	return adjacent ? 'adiacente' : 'separate';
}
for (const page of read('splits.json').waves.v1.pages) {
	const file = page + '.json';
	const [a, b] = [before, after].map(tag => read('eval', tag, 'v1', file));
	const old = read('out', before, file), current = read('out', after, file), g = current.relations;
	const gt = M.parse(path.join(root, 'mung/v2.0/data/annotations', page + '.xml'));
	const missing = new Set(b.heads.fn.map(f => f.id));
	const recovered = a.heads.fn.filter(f => !missing.has(f.id));
	const links = n => n.out.map(id => gt.byId.get(id));
	for (const f of a.heads.fn.filter(f => f.why === 'neexplicat' && !f.cls.endsWith('Small'))) {
		const n = gt.byId.get(f.id);
		const stems = links(n).filter(t => t.cls === 'stem');
		const chord = stems.some(t => t.in.some(id => id !== f.id && gt.byId.get(id).cls.startsWith('notehead')));
		const mass = old.res.graph.masses.some(m => overlaps(m, n));
		if (solo && (mass || chord)) continue;
		census.push({ page, id: f.id, cls: f.cls, mass, chord, contact: solo ? incidence(n, stems) : undefined, recovered: !missing.has(f.id) });
	}
	for (const key of ['beams', 'stemBeam', 'headStem', 'flags', 'dots']) {
		const ids = new Set(b[key].foundIds);
		for (const id of a[key].foundIds) assert(ids.has(id), page + ' ' + key + ' ' + id);
	}
	for (const key of ['headStem', 'stemBeam']) for (const field of ['wrong', 'unverifiable'])
		assert(b[key][field] <= a[key][field], page + ' ' + key + ' ' + field);
	for (const key of ['dots', 'flags']) assert(b[key].fp <= a[key].fp);
	if (solo) {
		assert.deepEqual(b.stems.fp, a.stems.fp, page + ' tije false');
		assert.equal(b.stems.dup, a.stems.dup);
		assert.equal(b.stems.idsr - a.stems.idsr, b.stems.found - a.stems.found);
		const signature = st => [st.staff, st.x1, st.y1, st.x2, st.y2, st.dir, st.beams, st.beamCount, st.alternatives];
		for (const st of old.relations.stems) {
			const current = g.stems.find(s => s.id === st.id);
			assert(current, page + ' tijă lipsă ' + st.id);
			assert.deepEqual(signature(current), signature(st), page + ' tijă modificată ' + st.id);
		}
	} else assert.deepEqual(b.stems, a.stems);
	for (const key of ['staves', 'beams', 'bars', 'ledgers']) assert.deepEqual(b[key], a[key], page + ' ' + key);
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
		if (!solo) assert.equal(n.cls, 'noteheadFull');
		assert.equal(h.hollow, n.cls !== 'noteheadFull');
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
		if (solo && n.cls === 'noteheadWhole') {
			assert(!stem && !h.stems.length);
			assert.equal(h.duration, null);
			const event = current.brain.events.find(e => e.heads.includes(h.id));
			assert(event && event.why.includes('cap-fără-tijă'));
			assert.equal(event.duration, null);
			assert.equal(event.value, null);
			assert(g.signals.some(x => x.kind === 'inel-liber' && x.heads.includes(h.id)));
			gained.push({ page, id: n.id, why: f.why, pos: h.pos, stem: null, cls: n.cls });
			continue;
		}
		assert(b.headStem.foundIds.includes(n.id + ':' + stem.id));
		assert.equal(h.stems.length, 1);
		const s = g.stems.find(s => s.id === h.stems[0]);
		const kind = solo ? (h.hollow ? 'inel-prin-gol' : 'cap-pe-ramură') : 'ramură-acord';
		assert(g.signals.some(x => x.kind === kind && x.heads.includes(h.id) && x.stems.includes(s.id)));
		if (solo) {
			assert.equal(s.beamCount, out.filter(t => t.cls === 'beam').length);
			assert(!out.some(t => t.cls.startsWith('flag')));
		} else assert.equal(old.relations.stems.find(t => t.id === s.id).beamCount, s.beamCount);
		gained.push({ page, id: n.id, why: f.why, pos: h.pos, cls: solo ? n.cls : undefined, stem: stem.id, beamCount: s.beamCount,
			beamOptions: solo ? s.alternatives.map(t => t.beamCount) : undefined, annotatedBeams: out.filter(t => t.cls === 'beam').length });
	}
}
console.log(JSON.stringify({ total: census.length, noMass: census.filter(c => !c.mass).length,
	chords: census.filter(c => c.chord).length, recovered: census.filter(c => c.recovered).length, gained, census }, null, '\t'));
