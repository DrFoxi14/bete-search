/* IDSR · serverul aplicației — scenele demo, generate determinist cu generatorul Pen Test (test/pentest-scenes.js).
   Fiecare demo = imaginea sursă (PNG pe 8 biți, gri) + reconstrucția ei .idsr, făcută de motor din EXACT octeții
   PNG-ului servit (rgba8), ca suprapunerea să fie a aceleiași imagini. (Pen Test rulează pe imaginea float a scenei;
   cuantizarea pe 8 biți schimbă rezultatul în 3 din 39 de scene — P2c#1, P3#2, P8#2 —, de aceea nota din metadate.)
   Partiturile „sintetice” de trei măsuri sunt construite cu aceeași funcție build(), dar NU sunt scene Pen Test: nu au
   adevăr verificat, sunt doar exemple mai lungi. */
'use strict';
const zlib = require('zlib');
const SCN = require('../../test/pentest-scenes.js');

const M = 15.5;
const q = (n, u, pos, dir, x) => Object.assign({ n, u, pos, fill: 'plin', dir, dur: 1 }, x || {});
const THREE = [
	q('a1', 4.5, 0.5, 'sus'), { n: 'a2', u: 7.5, pos: -1, fill: 'gol', dir: 'jos', dur: 2 }, q('a3', 10, 1, 'sus', { dur: 0.5, beam: 'a' }), q('a4', 12.5, 0.5, 'sus', { dur: 0.5, beam: 'a' }),
	q('b1', M + 3.5, 1.5, 'sus'), q('b2', M + 6.5, 1, 'sus'), q('b3', M + 9.5, 0.5, 'sus'), q('b4', M + 12.5, 0, 'jos'),
	q('c1', 2 * M + 3.5, -0.5, 'jos', { dur: 0.5, beam: 'c' }), q('c2', 2 * M + 6, 0, 'jos', { dur: 0.5, beam: 'c' }), q('c3', 2 * M + 9, -1, 'jos'), { n: 'c4', u: 2 * M + 12, pos: 0.5, fill: 'gol', dir: 'sus', dur: 2 },
];
const SYNTH = {
	'tipar-3m': { label: 'partitură tipografică sintetică, 3 măsuri', cfg: { style: 'tipar', notes: THREE, bars: [0, M, 2 * M, 3 * M], L: 3 * M, hollow: 'gravat' } },
	'pix-3m': { label: 'partitură cu pixul sintetică, 3 măsuri', cfg: { style: 'pix', notes: THREE, bars: [0, M, 2 * M, 3 * M], L: 3 * M, hollow: 'inel' } },
};
// scenele Pen Test expuse (reprezentative: martorul tipografic, pixul curat, grinda pe linie, portativul de mână,
// acordul, buclele deschise, combinatul) + cele sintetice
const PENTEST = ['C0#1', 'P1#1', 'P2b#1', 'P5#1', 'P8#4', 'C1#1', 'P8#2', 'P4c#2', 'P7#1'];

const slugOf = (id) => id.replace('#', '-');
let cache = null;

function list() {
	if (cache) return cache;
	const all = SCN.list();
	const out = [];
	for (const id of PENTEST) {
		const sc = all.find((s) => s.id === id);
		if (sc) out.push({ id, slug: slugOf(id), label: sc.label, kind: 'pentest', make: sc.make });
	}
	for (const [k, v] of Object.entries(SYNTH)) out.push({ id: 'SINT-' + k, slug: 'sint-' + k, label: v.label, kind: 'sintetic', make: () => SCN.build('SINT-' + k, v.label, v.cfg) });
	cache = out;
	return out;
}

// --- PNG minimal (gri → RGBA 8 biți, fără profil de culoare: browserul îl decodează exact) ---
const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function png(rgba, w, h) {
	const chunk = (type, data) => {
		const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
		const td = Buffer.concat([Buffer.from(type, 'latin1'), data]);
		const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
		return Buffer.concat([len, td, crc]);
	};
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
	const raw = Buffer.alloc((w * 4 + 1) * h);
	for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
	return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// un demo construit: { meta, rgba, png } (în memorie, o singură dată)
const built = new Map();
function get(slug) {
	if (built.has(slug)) return built.get(slug);
	const d = list().find((x) => x.slug === slug);
	if (!d) return null;
	const s = d.make();
	const rgba = Buffer.alloc(s.w * s.h * 4);
	for (let i = 0; i < s.w * s.h; i++) { const v = Math.round(s.gray[i] * 255); rgba[4 * i] = rgba[4 * i + 1] = rgba[4 * i + 2] = v; rgba[4 * i + 3] = 255; }
	const meter = s.truth.meter || null;
	const r = {
		meta: {
			id: d.id, slug, label: d.label, kind: d.kind, width: s.w, height: s.h, meter,
			image: `/api/demos/${slug}/image.png`, idsr: `/api/demos/${slug}/scene.idsr`,
			note: d.kind === 'pentest'
				? 'scenă Pen Test; reconstruită din exact octeții PNG-ului servit (rgba8); Pen Test judecă imaginea float a scenei'
				: 'partitură sintetică (generatorul Pen Test), NU e o scenă Pen Test: fără adevăr verificat',
		},
		rgba, png: png(rgba, s.w, s.h), idsr: null,
	};
	built.set(slug, r);
	return r;
}

module.exports = { list, get, slugOf };
