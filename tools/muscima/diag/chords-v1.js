// node tools/muscima/diag/chords-v1.js K O >data/acorduri-v1.json
// node tools/muscima/diag/chords-v1.js O Y --solo >data/solo-v1.json
// --linked verifică și incidența grinzilor și ipotezele de steag din grupul cu suprapunere.
// --prune permite doar eliminarea localizărilor și tijelor false verificate.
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
const linked = process.argv.includes('--linked');
const prune = linked || process.argv.includes('--prune');
const solo = prune || process.argv.includes('--solo');
if (!before || !after) throw Error('Alege rularea inițială și candidatul');
const read = (...parts) => JSON.parse(fs.readFileSync(path.join(root, ...parts), 'utf8'));
const census = [], gained = [], removed = [];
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
	const missed = new Set(a.heads.fn.map(f => f.id));
	for (const f of b.heads.fn) assert(missed.has(f.id), page + ' pierdere ' + f.id);
	for (const f of a.heads.fn.filter(f => f.why === 'neexplicat' && !f.cls.endsWith('Small'))) {
		const n = gt.byId.get(f.id);
		const stems = links(n).filter(t => t.cls === 'stem');
		const chord = stems.some(t => t.in.some(id => id !== f.id && gt.byId.get(id).cls.startsWith('notehead')));
		const mass = old.res.graph.masses.some(m => overlaps(m, n));
		if (solo && (mass || chord)) continue;
		if (linked && (f.cls !== 'noteheadFull' || incidence(n, stems) !== 'suprapunere' ||
			!links(n).some(t => t.cls === 'beam' || t.cls.startsWith('flag')))) continue;
		census.push({ page, id: f.id, cls: f.cls, mass, chord, context: prune ? links(n).map(t => t.cls) : undefined, contact: solo ? incidence(n, stems) : undefined, recovered: !missing.has(f.id) });
	}
	for (const key of ['beams', 'stemBeam', 'headStem', 'flags', 'dots']) {
		const ids = new Set(b[key].foundIds);
		for (const id of a[key].foundIds) assert(ids.has(id), page + ' ' + key + ' ' + id);
	}
	for (const key of ['headStem', 'stemBeam']) for (const field of ['wrong', 'unverifiable'])
		assert(b[key][field] <= a[key][field], page + ' ' + key + ' ' + field);
	for (const key of ['dots', 'flags']) assert(b[key].fp <= a[key].fp);
	if (linked) {
		// Un punct regăsit pe aceeași pată, dar transferat la alt cap,
		// ar trece verificarea mulțimii de identificatori MuNG.
		const evidence = graph => graph.signals
			.filter(t => t.kind === 'punct-ambiguu' || t.kind === 'steag-ambiguu')
			.map(t => JSON.stringify([t.kind, t.items, t.flags, t.readings,
				t.heads.map(id => [graph.heads[id].x, graph.heads[id].y])]));
		const pending = evidence(g);
		for (const item of evidence(old.relations)) {
			const i = pending.indexOf(item);
			assert(i >= 0, page + ' punct sau steag pierdut ori reatribuit');
			pending.splice(i, 1);
		}
		assert.equal(pending.length, b.flags.found - a.flags.found, page + ' ipoteză suplimentară');
	}
	const removedStems = new Set(), newId = new Map();
	if (solo) {
		if (prune) {
			const unmatched = a.stems.fp.slice();
			for (const item of b.stems.fp) {
				const i = unmatched.findIndex(x => x.src === item.src && JSON.stringify(x.seg) === JSON.stringify(item.seg));
				assert(i >= 0, page + ' tijă falsă nouă');
				unmatched.splice(i, 1);
			}
			for (const item of unmatched) removedStems.add(item.id);
		} else assert.deepEqual(b.stems.fp, a.stems.fp, page + ' tije false');
		assert.equal(b.stems.dup, a.stems.dup);
		assert.equal(b.stems.idsr - a.stems.idsr + removedStems.size, b.stems.found - a.stems.found);
		const signature = st => [st.staff, st.x1, st.y1, st.x2, st.y2, st.dir, st.beams, st.beamCount, st.alternatives];
		// Inserarea într-o etapă anterioară poate renumerota tijele.
		const free = new Set(g.stems);
		for (const st of old.relations.stems) {
			if (removedStems.has(st.id)) continue;
			const current = g.stems.find(s => free.has(s) && (prune
				? s.x1 === st.x1 && s.y1 === st.y1 && s.x2 === st.x2 && s.y2 === st.y2
				: s.id === st.id));
			assert(current, page + ' tijă lipsă ' + st.id);
			free.delete(current);
			newId.set(st.id, current.id);
			assert.deepEqual(signature(current), signature(st), page + ' tijă modificată ' + st.id);
		}
	} else assert.deepEqual(b.stems, a.stems);
	if (prune) {
		const ledgers = graph => graph.unexplained.filter(u => u.class === 'linie-suplimentară');
		const kept = ledgers(g);
		for (const line of ledgers(old.relations))
			assert(kept.some(t => t.id === line.id && t.kind === line.kind && JSON.stringify(t.box) === JSON.stringify(line.box)));
		assert.deepEqual(b.ledgers.fp, a.ledgers.fp);
		assert.equal(b.ledgers.found - a.ledgers.found, kept.length - ledgers(old.relations).length);
	} else assert.deepEqual(b.ledgers, a.ledgers);
	for (const key of ['staves', 'beams', 'bars']) assert.deepEqual(b[key], a[key], page + ' ' + key);
	const falseHeads = d => d.heads.fp.map(({ id, ...f }) => f);
	if (!prune) assert.deepEqual(falseHeads(b), falseHeads(a), page + ' capete false');
	const pending = a.heads.fp.slice();
	for (const f of b.heads.fp) {
		const i = pending.findIndex(t => t.x === f.x && t.y === f.y && t.src === f.src);
		assert(i >= 0, page + ' localizare falsă nouă ' + f.id);
		pending.splice(i, 1);
	}
	const withdrawn = new Set(removedStems);
	for (const f of pending) {
		const h = old.relations.heads.find(t => t.id === f.id);
		assert(prune && h.stems.length === 1 && withdrawn.has(h.stems[0]), page + ' cap retras fără tijă falsă');
		removedStems.delete(h.stems[0]);
		removed.push({page, ...f});
	}
	assert.equal(removedStems.size, 0);
	const extra = g.heads.slice();
	for (const h of old.relations.heads) {
		if (pending.some(f => f.id === h.id)) continue;
		const target = prune ? { ...h, stems: h.stems.map(id => newId.get(id)) } : h;
		const i = extra.findIndex(q => JSON.stringify(location(q)) === JSON.stringify(location(target)));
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
		const ledger = out.filter(t => t.cls === 'legerLine');
		if (prune && !positions.length && ledger.length === 1) {
			const line = ledger[0];
			assert(line.left < h.x && h.x < line.left + line.w);
			assert(g.unexplained.some(u => u.class === 'linie-suplimentară' &&
				u.box[0] <= h.x && h.x <= u.box[2] && u.box[1] < line.top + line.h && u.box[3] >= line.top));
			if (line.top > rows[4].top) positions.push(3);
			else if (line.top < rows[0].top) positions.push(-3);
		}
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
		const flags = out.filter(t => t.cls.startsWith('flag'));
		if (linked) {
			for (const beam of out.filter(t => t.cls === 'beam'))
				assert(b.stemBeam.foundIds.includes(stem.id + ':' + beam.id), page + ' grindă ' + beam.id);
			const signals = g.signals.filter(x => x.kind === 'steag-ambiguu' && x.stems.includes(s.id) && x.heads.includes(h.id));
			assert.equal(signals.length, flags.length);
			for (const flag of flags) {
				assert(b.flags.foundIds.includes(flag.id));
				assert.equal(flag.cls, 'flag8th' + (s.dir === 'sus' ? 'Up' : 'Down'));
				const sig = signals[0];
				assert.equal(sig.flags, 1);
				const ink = sig.items.filter(t => t.kind === 'trăsătură').flatMap(t =>
					g.unexplained.find(u => u.id === t.id && u.kind === t.kind).edges);
				assert(ink.some(i => current.res.graph.edges[i].points.some(([x, y]) =>
					x >= flag.left && x < flag.left + flag.w && y >= flag.top && y < flag.top + flag.h &&
					flag.mask[(y - flag.top) * flag.w + x - flag.left])));
				const event = current.brain.events.find(e => e.heads.includes(h.id));
				assert.equal(event.value, null, page + ' steag certificat');
			}
		}
		if (solo) {
			assert.equal(s.beamCount, out.filter(t => t.cls === 'beam').length);
			if (!linked) assert(!flags.length);
		} else assert.equal(old.relations.stems.find(t => t.id === s.id).beamCount, s.beamCount);
		gained.push({ page, id: n.id, why: f.why, pos: h.pos, cls: solo ? n.cls : undefined, stem: stem.id, beamCount: s.beamCount,
			flags: linked ? flags.map(t => t.id) : undefined, beamOptions: solo ? s.alternatives.map(t => t.beamCount) : undefined, annotatedBeams: out.filter(t => t.cls === 'beam').length });
	}
}
// Le separăm după relațiile din referință, fără a da detectorului
// acces la obiectele MuNG. Păstrăm și lista individuală în census.
const overlapFull = census.filter(c => c.contact === 'suprapunere' && c.cls === 'noteheadFull');
const groups = {};
if (prune) for (const c of overlapFull) {
	const marks = c.context;
	const duration = marks.includes('beam') ? 'grindă' : marks.some(x => x.startsWith('flag')) ? 'steag' : 'fără grindă sau steag';
	const pitch = marks.includes('legerLine') ? 'linie suplimentară' : marks.includes('staffLine') ? 'rând' : marks.includes('staffSpace') ? 'spațiu' : 'fără reper';
	const key = duration + ' / ' + pitch;
	const group = groups[key] ||= { total: 0, recovered: 0 };
	group.total++;
	if (c.recovered) group.recovered++;
}
const overlap = prune ? { total: overlapFull.length, recovered: overlapFull.filter(c => c.recovered).length, groups } : undefined;
console.log(JSON.stringify({ overlap, total: census.length, noMass: census.filter(c => !c.mass).length,
	chords: census.filter(c => c.chord).length, recovered: census.filter(c => c.recovered).length, gained, removed: prune ? removed : undefined, census }, null, '\t'));
