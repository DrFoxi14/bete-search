/* IDSR · adaptorul motorului C++17 (port/cpp17/build/idsr --batch): UN singur proces pentru tot lotul.
   Cererea: antet JSON pe o linie + octeții imaginii (gray-f32le sau rgba8); răspunsul: o linie NDJSON pe cerere.
   Adaptorul NU completează nimic din ce motorul nu dă: ce lipsește (CP1: res.graph) se semnalează explicit. */
'use strict';
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const BIN = process.env.IDSR_BIN || path.join(__dirname, '..', '..', 'port', 'cpp17', 'build', 'idsr');

// reqs: [{ id, image: { gray: Float32Array | data: Uint8ClampedArray, width, height }, opts? }] → Map id → răspuns
function runBatch(reqs) {
	if (!fs.existsSync(BIN)) throw new Error(`motorul C++ lipsește: ${path.relative(process.cwd(), BIN)} (rulează port/cpp17/build.sh)`);
	if (os.endianness() !== 'LE') throw new Error('protocolul gray-f32le cere o mașină little-endian');
	const parts = [];
	for (const r of reqs) {
		const im = r.image;
		let format, bytes;
		if (im.gray) {
			const g = im.gray instanceof Float32Array ? im.gray : Float32Array.from(im.gray);
			format = 'gray-f32le'; bytes = Buffer.from(g.buffer, g.byteOffset, g.byteLength);
		} else {
			format = 'rgba8'; bytes = Buffer.from(im.data.buffer, im.data.byteOffset, im.data.byteLength);
		}
		parts.push(Buffer.from(JSON.stringify({ id: r.id, width: im.width, height: im.height, format, opts: r.opts || {} }) + '\n'), bytes);
	}
	const p = spawnSync(BIN, ['--batch'], { input: Buffer.concat(parts), maxBuffer: 1 << 30 });
	if (p.error) throw p.error;
	if (p.status !== 0) throw new Error(`idsr --batch a ieșit cu codul ${p.status}: ${p.stderr.toString('utf8').trim()}`);
	const out = new Map();
	for (const ln of p.stdout.toString('utf8').split('\n')) if (ln) { const r = JSON.parse(ln); out.set(r.id, r); }
	for (const r of reqs) if (!out.has(r.id)) throw new Error(`idsr --batch: niciun răspuns pentru ${r.id}`);
	return out;
}

// rezultatul unei cereri, în forma lui LD.detect(); `need` = cheile cerute de consumator (ex. ['graph'])
function resultOf(batch, id, need = []) {
	const r = batch.get(id);
	if (!r.ok) throw new Error(`motorul C++: ${r.error}`);
	for (const k of need) if (!(k in r.res)) throw new Error(`motorul C++ nu dă încă res.${k} (neportat în acest punct de control)`);
	return r.res;
}

module.exports = { BIN, runBatch, resultOf };
