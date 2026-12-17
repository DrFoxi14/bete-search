/* node tools/muscima/diag/verify-v1.js HEAD K
   Compară afirmațiile cu metru extern și verifică fișierul .idsr pe fiecare pagină V1.
   Rularea din al doilea argument trebuie să provină de la motorul curent. */
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { execFileSync } = require('child_process');
const engine = require('../../../test/parity/engine-cpp.js');
const { decode } = require('../../../app/web/idsr-decoder.js');
const { decodeGray } = require('../png.js');
const MS = require('./meter-scope.js');
const root = path.join(__dirname, '../../../data/muscima-pp');
const [before, after] = process.argv.slice(2);
if (!before || !after) throw Error('Sunt necesare etichetele de referință și candidat');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const out = (tag, name) => read(path.join(root, 'out', tag, name + '.json'));
assert.equal(engine.checkFresh().src, out(after, 'engine').src);

// Metre externe din adnotările paginilor cu un singur metru declarat.
// Nici identificatorii și nici metrul de referință nu ajung în detector.
// Metrul se aplică de la primul semn de măsură scris încolo (meter-scope.js); înainte de el pagina nu are metru extern.
const meters = new Map([
	['W-04_N-09', '3/4'], ['W-05_N-11', '6/8'], ['W-07_N-08', '3/4'],
	['W-27_N-03', '3/4'], ['W-37_N-13', '2/4'], ['W-40_N-19', '4/4'], ['W-43_N-10', '4/4']
]);
const claim = new Set(['dovedit', 'consistent', 'rezolvat-prin-ecuație', 'rezolvat-prin-tuplet-implicit', 'parțială', 'ambiguu']);
function claims(page, relations, meter) {
	const run = (m) => {
		const result = engine.runBrain([{ id: 'check', meter: m, relations }]).get('check');
		assert(result.ok && !result.brain.error);
		return result.brain;
	};
	// o măsură din aria semnului scris primește metrul extern; celelalte, rularea fără metru
	const scope = MS.scopeOf(page, relations), withMeter = run(meter), without = run(null);
	const key = m => m.staff + ':' + m.index;
	const free = new Map(without.measures.map(m => [key(m), m]));
	assert.deepEqual([...free.keys()], withMeter.measures.map(key), page);
	const heads = new Map(relations.heads.map(h => [h.id, h]));
	return withMeter.measures.map(m => MS.inScope(scope, relations, m) ? [m, withMeter] : [free.get(key(m)), without])
		.filter(([m]) => claim.has(m.verdict)).map(([m, brain]) => {
			const events = new Map(brain.events.map(e => [e.id, e]));
			return [m.staff, m.index, m.verdict, m.total, m.events.map(id => {
				const e = events.get(id);
				return [e.kind, e.value, e.options, e.heads.map(i => {
					const h = heads.get(i);
					return [h.x, h.y, h.pos, h.hollow];
				})];
			})];
		});
}

// Comparăm familia cheii de pe portativ, nu certificăm înălțimea absolută.
const stats = { single: 0, implicitSolCorrect: 0, identified: 0, wrong: 0, missing: 0, multiple: 0, unknown: 0, faNotes: 0 };
function checkClefs(page, d) {
	const truth = read(path.join(root, 'eval', after, 'v1', page + '.json')).clefTruth;
	const family = { 'fa-4': 'fClef', 'sol-2': 'gClef', 'cheie-do-fără-linie': 'cClef' };
	for (const c of d.perf.clefs) {
		const t = truth.find(x => x.staff === c.staff);
		if (!t.strict || !t.signs.length) { stats.unknown++; continue; }
		if (t.signs.length > 1) { stats.multiple++; continue; }
		stats.single++;
		if (t.signs[0] === 'gClef') stats.implicitSolCorrect++;
		if (c.clef === 'sol-implicită') { stats.missing++; continue; }
		if (family[c.clef] !== t.signs[0]) { stats.wrong++; console.error(page, c, t); continue; }
		stats.identified++;
		if (c.clef !== 'fa-4') continue;
		for (const note of d.perf.notes.filter(n => n.staff === c.staff)) {
			const nt = d.musc.notes.find(n => n.head === note.head);
			if (nt.staff !== note.staff) continue;
			// Re3 = 50. Intervale naturale deasupra lui Re.
			const oct = Math.floor(nt.step / 7);
			assert.equal(note.midi, 50 + 12 * oct + [0, 2, 3, 5, 7, 9, 10][nt.step - 7 * oct]);
			stats.faNotes++;
		}
	}
}

function roundTrip(page, g) {
	const im = decodeGray(path.join(root, 'images', page + '.png'));
	const hdr = { id: page, width: im.width, height: im.height, format: 'gray-f32le' };
	const gray = Float32Array.from(im.v, v => 1 - v / 255);
	const run = (arg, input) => execFileSync(engine.BIN, [arg], { input, maxBuffer: 1 << 28 });
	const buf = run('--encode-idsr', Buffer.concat([Buffer.from(JSON.stringify(hdr) + '\n'), Buffer.from(gray.buffer)]));
	assert(buf.equals(run('--recode-idsr', buf)), page);
	const d = decode(new Uint8Array(buf));
	if (process.argv.includes('--clefs')) checkClefs(page, d);
	assert.equal(d.geom.heads.length, g.heads.length, page);
	for (const h of g.heads) {
		if (h.stems.length) continue;
		const events = d.musc.events.filter(e => e.heads.includes(h.id));
		assert.equal(events.length, 1, page + ' cap fără tijă ' + h.id);
		assert.equal(events[0].readable, false, page);
		assert.equal(events[0].duration, null, page);
		assert.equal(events[0].value, null, page);
	}
	assert.deepEqual(d.geom.beams.map(x => [x.id, x.stems]), g.beams.map(x => [x.id, x.stems]), page);
	assert.deepEqual(d.musc.beamStem.map(x => [x.stem, x.beam]), g.links.beamStem.map(x => [x.stemId, x.beamId]), page);
	assert.deepEqual(d.musc.headStem.map(x => [x.stem, x.head]), g.links.headStem.map(x => [x.stemId, x.headId]), page);
}

let checked = 0, unchanged = 0;
const pages = read(path.join(root, 'splits.json')).waves.v1.pages;
for (const page of pages) {
	const g = out(after, page).relations;
	const meter = meters.get(page.replace('CVC-MUSCIMA_', '').replace('_D-ideal', ''));
	if (meter) {
		const now = claims(page, g, meter);
		assert.deepEqual(now, claims(page, out(before, page).relations, meter), page);
		checked++;
		unchanged += now.length;
	}
	roundTrip(page, g);
	console.log(page, 'OK');
}
assert.equal(checked, meters.size);
console.log(pages.length, 'fișiere verificate,', checked, 'pagini cu metru extern,', unchanged, 'afirmații neschimbate');

if (process.argv.includes('--clefs')) {
	console.log(stats);
	assert.equal(stats.wrong, 0);
	assert(stats.faNotes > 0);
}
