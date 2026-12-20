/* IDSR · paginile MUSCIMA++ V1 pentru verificarea vizuală în aplicație (GET /api/muscima, /api/muscima/:cheie/image.png).
   Doar paginile V1 al căror semn de măsură scris stă la începutul primului portativ (metrul extern D-L6 acoperă atunci
   toată pagina; W-37 îl schimbă la mijloc și nu e oferită aici). V2 și Holdout nu se servesc niciodată.
   Imaginea: CVC-MUSCIMA e binară, cu cerneala ALBĂ pe fond NEGRU; aici e întoarsă (cerneala neagră pe hârtie albă) —
   aceeași normalizare ca harness-ul (g = 1 − v/255): motorul primește exact aceleași valori de gri ca tools/muscima/run.js. */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { decodeGray } = require('../../tools/muscima/png.js');

const DATA = path.join(__dirname, '..', '..', 'data', 'muscima-pp');
// metrul scris pe pagină (semnul de măsură de la începutul primului portativ, MuNG timeSignature)
const PAGES = [
	{ key: 'W-27', page: 'CVC-MUSCIMA_W-27_N-03_D-ideal', meter: '3/4' },
	{ key: 'W-04', page: 'CVC-MUSCIMA_W-04_N-09_D-ideal', meter: '3/4' },
	{ key: 'W-05', page: 'CVC-MUSCIMA_W-05_N-11_D-ideal', meter: '6/8' },
	{ key: 'W-07', page: 'CVC-MUSCIMA_W-07_N-08_D-ideal', meter: '3/4' },
	{ key: 'W-40', page: 'CVC-MUSCIMA_W-40_N-19_D-ideal', meter: '4/4' },
	{ key: 'W-43', page: 'CVC-MUSCIMA_W-43_N-10_D-ideal', meter: '4/4' },
];

// toate paginile V1 (pentru engine2, /v2.html): cheia = scriitorul; cele de mai sus păstrează metrul lor
const V1 = (() => {
	try {
		const sp = JSON.parse(fs.readFileSync(path.join(DATA, 'splits.json'), 'utf8')).waves.v1.pages;
		return sp.map((page) => PAGES.find((p) => p.page === page) || { key: page.match(/W-\d+/)[0], page, meter: null });
	} catch (e) { return PAGES; }
})();
const pageOf = (key) => V1.find((x) => x.key === key) || PAGES.find((x) => x.key === key);

function chunk(type, data) {
	const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
	const td = Buffer.concat([Buffer.from(type, 'latin1'), data]);
	const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0);
	return Buffer.concat([len, td, crc]);
}
// PNG gri pe 8 biți, cerneala neagră (0) pe hârtie albă (255)
function encodeInverted(im) {
	const W = im.width, H = im.height, raw = Buffer.alloc((W + 1) * H);
	for (let y = 0; y < H; y++) { raw[y * (W + 1)] = 0; for (let x = 0; x < W; x++) raw[y * (W + 1) + 1 + x] = 255 - im.v[y * W + x]; }
	const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 0;
	return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

// RGBA-ul paginii, exact octeții pe care navigatorul îi scoate din PNG-ul de mai sus (gri → R = G = B, A = 255):
// reconstrucția de pe server (GET …/scene.idsr, …/ink.json) primește aceleași valori ca POST /api/reconstruct
const rgbaCache = new Map();
function rgba(key) {
	const p = pageOf(key);
	if (!p) return null;
	if (!rgbaCache.has(key)) {
		const im = decodeGray(path.join(DATA, 'images', p.page + '.png')), n = im.width * im.height, out = Buffer.alloc(n * 4);
		for (let i = 0; i < n; i++) { const g = 255 - im.v[i]; out[4 * i] = g; out[4 * i + 1] = g; out[4 * i + 2] = g; out[4 * i + 3] = 255; }
		rgbaCache.set(key, { page: p, width: im.width, height: im.height, rgba: out });
	}
	return rgbaCache.get(key);
}

const cache = new Map();
function list() { return PAGES.filter((p) => fs.existsSync(path.join(DATA, 'images', p.page + '.png'))).map((p) => ({ key: p.key, page: p.page, meter: p.meter, image: `/api/muscima/${p.key}/image.png` })); }
function image(key) {
	const p = pageOf(key);
	if (!p) return null;
	if (!cache.has(key)) cache.set(key, encodeInverted(decodeGray(path.join(DATA, 'images', p.page + '.png'))));
	return cache.get(key);
}

function listAll() { return V1.filter((p) => fs.existsSync(path.join(DATA, 'images', p.page + '.png'))).map((p) => ({ key: p.key, page: p.page, meter: p.meter, image: `/api/muscima/${p.key}/image.png` })); }

module.exports = { list, listAll, image, rgba, PAGES };
