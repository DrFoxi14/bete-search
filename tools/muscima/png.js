/* IDSR · MUSCIMA++ harness · decodor PNG minimal (doar tonuri de gri, color type 0, adâncime 1/2/4/8, neîntrețesut).
   Orice altă formă e refuzată explicit: harness-ul nu ghicește. */
'use strict';
const zlib = require('zlib');
const fs = require('fs');

function decodeGray(file) {
	const b = fs.readFileSync(file);
	const sig = '89504e470d0a1a0a';
	if (b.slice(0, 8).toString('hex') !== sig) throw new Error(`${file}: nu e PNG`);
	let off = 8, w = 0, h = 0, bd = 0, ct = -1, il = 0;
	const idat = [];
	while (off < b.length) {
		const len = b.readUInt32BE(off), type = b.slice(off + 4, off + 8).toString('latin1');
		const data = b.slice(off + 8, off + 8 + len);
		if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bd = data[8]; ct = data[9]; il = data[12]; }
		else if (type === 'IDAT') idat.push(data);
		else if (type === 'IEND') break;
		off += 12 + len;
	}
	if (ct !== 0) throw new Error(`${file}: color type ${ct} nesuportat (doar gri)`);
	if (il !== 0) throw new Error(`${file}: PNG întrețesut nesuportat`);
	if (![1, 2, 4, 8].includes(bd)) throw new Error(`${file}: adâncime ${bd} nesuportată`);
	const raw = zlib.inflateSync(Buffer.concat(idat));
	const stride = Math.ceil(w * bd / 8), bpp = 1;
	if (raw.length !== h * (stride + 1)) throw new Error(`${file}: lungime IDAT ${raw.length} ≠ ${h * (stride + 1)}`);
	const cur = Buffer.alloc(stride), prev = Buffer.alloc(stride);
	const out = new Uint8Array(w * h); // 0..255
	const maxv = (1 << bd) - 1;
	for (let y = 0; y < h; y++) {
		const ft = raw[y * (stride + 1)];
		const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
		for (let i = 0; i < stride; i++) {
			const a = i >= bpp ? cur[i - bpp] : 0, up = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
			let v = row[i];
			if (ft === 1) v += a;
			else if (ft === 2) v += up;
			else if (ft === 3) v += (a + up) >> 1;
			else if (ft === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? up : c); }
			else if (ft !== 0) throw new Error(`${file}: filtru ${ft} necunoscut`);
			cur[i] = v & 255;
		}
		for (let x = 0; x < w; x++) {
			const bit = x * bd, byte = cur[bit >> 3], sh = 8 - bd - (bit & 7);
			out[y * w + x] = Math.round(((byte >> sh) & maxv) * 255 / maxv);
		}
		cur.copy(prev);
	}
	return { width: w, height: h, bitDepth: bd, v: out };
}

module.exports = { decodeGray };
