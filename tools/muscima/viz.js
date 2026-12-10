/* IDSR · MUSCIMA++ harness · decupaj vizual: cerneala originală (gri) + obiectele IDSR + cutiile MuNG.
   Uz: node tools/muscima/viz.js <pagina> <x0> <y0> <x1> <y1> <out.png> [--zoom=1] [--gt=clasă,clasă] [--out=dir]
   Culori: rânduri albastru · tije verde · capete roșu (gol = inel) · grinzi portocaliu · bare magenta ·
   linii suplimentare cyan · neexplicat galben · ipoteze steag/punct violet · cutii MuNG (--gt) gri închis. */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { decodeGray } = require('./png.js');
const M = require('./mung.js');

const ROOT = path.join(__dirname, '..', '..');
const DATA = path.join(ROOT, 'data', 'muscima-pp');

function crc32(buf) {
	let c, crc = 0xffffffff;
	for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; }
	return (crc ^ 0xffffffff) >>> 0;
}
function encodeRGB(w, h, rgb) {
	const raw = Buffer.alloc((w * 3 + 1) * h);
	for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
	const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t, 'latin1'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, c]); };
	const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
	return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function main() {
	const a = process.argv.slice(2);
	const page = a[0].startsWith('CVC') ? a[0] : `CVC-MUSCIMA_${a[0]}_D-ideal`;
	const cropsArg = a.find((s) => s.startsWith('--crops='));
	const crops = cropsArg ? cropsArg.slice(8).split(';').map((c) => c.split(',').map(Number)) : [a.slice(1, 5).map(Number)];
	const out = cropsArg ? a[1] : a[5];
	const zoom = +((a.find((s) => s.startsWith('--zoom=')) || '--zoom=1').slice(7));
	const gtCls = ((a.find((s) => s.startsWith('--gt=')) || '--gt=').slice(5)).split(',').filter(Boolean);
	const outDir = path.resolve((a.find((s) => s.startsWith('--out=')) || '--out=' + path.join(DATA, 'out', 'HEAD')).slice(6));
	const im = decodeGray(path.join(DATA, 'images', page + '.png'));
	const R = JSON.parse(fs.readFileSync(path.join(outDir, page + '.json'), 'utf8'));
	const G = R.relations, fr = G.frame, res = R.res;
	const tiles = [];
	for (const [x0, y0, x1, y1] of crops) {
	const w = Math.round((x1 - x0) * zoom), h = Math.round((y1 - y0) * zoom);
	const rgb = Buffer.alloc(w * h * 3, 255);
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		const sx = Math.floor(x0 + x / zoom), sy = Math.floor(y0 + y / zoom);
		if (sx >= 0 && sy >= 0 && sx < im.width && sy < im.height && im.v[sy * im.width + sx] > 127) { const i = (y * w + x) * 3; rgb[i] = rgb[i + 1] = rgb[i + 2] = 175; }
	}
	const put = (X, Y, c) => { const x = Math.round((X - x0) * zoom), y = Math.round((Y - y0) * zoom); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 3; rgb[i] = c[0]; rgb[i + 1] = c[1]; rgb[i + 2] = c[2]; };
	const line = (ax, ay, bx, by, c, thick = 0) => { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * zoom)); for (let i = 0; i <= n; i++) { const X = ax + (bx - ax) * i / n, Y = ay + (by - ay) * i / n; for (let d = -thick; d <= thick; d++) { put(X + d / zoom, Y, c); put(X, Y + d / zoom, c); } } };
	const circle = (cx, cy, r, c) => { const n = Math.max(16, Math.ceil(2 * Math.PI * r * zoom)); for (let i = 0; i < n; i++) put(cx + r * Math.cos(2 * Math.PI * i / n), cy + r * Math.sin(2 * Math.PI * i / n), c); };
	const rect = (l, t, ww, hh, c) => { line(l, t, l + ww, t, c); line(l + ww, t, l + ww, t + hh, c); line(l + ww, t + hh, l, t + hh, c); line(l, t + hh, l, t, c); };
	if (gtCls.length) {
		const gt = M.parse(path.join(DATA, 'mung', 'v2.0', 'data', 'annotations', page + '.xml'));
		for (const n of gt.nodes) if (gtCls.includes(n.cls) || gtCls.includes('*')) rect(n.left - 1, n.top - 1, n.w + 1, n.h + 1, [70, 70, 70]);
	}
	const edges = new Map(res.graph.edges.map((e) => [e.id, e]));
	for (const u of G.unexplained) if (u.kind === 'trăsătură') for (const e of u.edges || []) { const E = edges.get(e); if (!E) continue; const c = u.class === 'linie-suplimentară' ? [0, 190, 210] : [230, 200, 0]; for (let k = 1; k < E.points.length; k++) line(E.points[k - 1][0], E.points[k - 1][1], E.points[k][0], E.points[k][1], c); }
	for (const st of G.staves) for (const row of st.rows) for (let u = st.U0; u <= st.U1; u += 0.5) { const v = row.a + row.b * u; put(u * fr.d[0] + v * fr.n[0], u * fr.d[1] + v * fr.n[1], [40, 90, 255]); }
	for (const b of G.beams) line(b.x1, b.y1, b.x2, b.y2, [255, 140, 0], 1);
	for (const s of G.stems) line(s.x1, s.y1, s.x2, s.y2, [0, 170, 0], 1);
	for (const b of G.barlines) line(b.x1, b.y1, b.x2, b.y2, [220, 0, 220], 1);
	for (const hd of G.heads) { const r = 0.5 * Math.max(hd.size[0], hd.size[1]) * fr.S; circle(hd.x, hd.y, r, [230, 0, 0]); if (!hd.hollow) circle(hd.x, hd.y, r * 0.5, [230, 0, 0]); }
	for (const sg of G.signals) if (sg.kind === 'steag-ambiguu' || sg.kind === 'punct-ambiguu') for (const it of sg.items || []) {
		const u = G.unexplained.find((x) => x.kind === it.kind && x.id === it.id);
		if (u) rect(u.box[0] - 2, u.box[1] - 2, u.box[2] - u.box[0] + 4, u.box[3] - u.box[1] + 4, [140, 0, 200]);
	}
	if (a.includes('--staffsig')) {
		// candidații de portativ din staffSignals: rândurile (câte o culoare pe rang) și martorii (negru gros)
		const rankC = [[255, 0, 0], [0, 160, 0], [0, 0, 255], [200, 120, 0], [160, 0, 160]];
		const drawL = (id, c, t) => { const L = res.lines[id - 1]; if (!L) return; for (let k = 1; k < L.points.length; k++) line(L.points[k - 1][0], L.points[k - 1][1], L.points[k][0], L.points[k][1], c, t); };
		const want = (a.find((s) => s.startsWith('--sig=')) || '').slice(6);
		for (const sg of G.staffSignals) {
			if (want && sg.kind !== want) continue;
			const cands = sg.candidates || [sg];
			for (const c of cands) {
				(c.rowLineIds || []).forEach((ids, r) => ids.forEach((id) => drawL(id, rankC[r % 5], 0)));
				(c.witnessLineIds || []).forEach((id) => drawL(id, [0, 0, 0], 1));
			}
		}
	}
	tiles.push({ w, h, rgb });
	}
	const TW = tiles.reduce((a, t) => a + t.w + 6, 0), TH = Math.max(...tiles.map((t) => t.h));
	const all = Buffer.alloc(TW * TH * 3, 0);
	let ox = 0;
	for (const t of tiles) { for (let y = 0; y < t.h; y++) t.rgb.copy(all, (y * TW + ox) * 3, y * t.w * 3, (y + 1) * t.w * 3); ox += t.w + 6; }
	fs.writeFileSync(out, encodeRGB(TW, TH, all));
	console.log(out, TW + '×' + TH);
}
main();
