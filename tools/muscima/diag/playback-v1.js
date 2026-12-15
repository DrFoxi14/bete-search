// node tools/muscima/diag/playback-v1.js C5 D5 data/prev39 [pagină V1]
// Control strict pentru o schimbare grafică ce trebuie să lase redarea intactă.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const engine = require('../../../test/parity/engine-cpp');
const { decode } = require('../../../app/web/idsr-decoder');
const { decodeGray } = require('../png');
const [before, after, reference, page] = process.argv.slice(2);
assert(before && after && reference, 'Sunt necesare două rulări și binarul de referință');
const root = path.join(__dirname, '../../../data/muscima-pp');
const read = (...parts) => JSON.parse(fs.readFileSync(path.join(root, ...parts), 'utf8'));
const pages = read('splits.json').waves.v1.pages;
if (page) assert(pages.includes(page));
assert.equal(engine.version(reference).src, read('out', before, 'engine.json').src);
assert.equal(engine.checkFresh().src, read('out', after, 'engine.json').src);
for (const id of page ? [page] : pages) {
	const im = decodeGray(path.join(root, 'images', id + '.png'));
	const header = { id, width: im.width, height: im.height, format: 'gray-f32le' };
	const gray = Float32Array.from(im.v, v => 1 - v / 255);
	const input = Buffer.concat([Buffer.from(JSON.stringify(header) + '\n'), Buffer.from(gray.buffer)]);
	const render = (bin, tag) => {
		const buf = execFileSync(bin, ['--encode-idsr'], { input, maxBuffer: 1 << 28 });
		const doc = decode(new Uint8Array(buf));
		const heads = read('out', tag, id + '.json').relations.heads;
		assert.equal(doc.geom.heads.length, heads.length);
		// Capetele și evenimentele se pot renumerota după eliminarea
		// unei localizări false. Comparăm nota prin cerneala sursă.
		return doc.perf.notes.map(n => {
			const h = heads[n.head];
			return JSON.stringify([h.x, h.y, n.staff, n.midi, n.onset, n.duration, n.onsetSec, n.durationSec]);
		}).sort();
	};
	const a = render(reference, before), b = render(engine.BIN, after);
	assert.deepEqual(b, a, id + ' redare modificată');
	console.log(id, a.length, 'evenimente identice');
}
