// Generator de imagini sintetice cu geometrie cunoscută (anti-aliasing exact prin supra-eșantionare).
// Convenție: centrul pixelului (i, j) are coordonatele (i, j); pixelul acoperă [i-0.5, i+0.5].
'use strict';
const zlib = require('zlib');
const fs = require('fs');

function distSeg(px, py, x1, y1, x2, y2) {
	const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
	let t = L2 > 0 ? ((px - x1) * dx + (py - y1) * dy) / L2 : 0;
	t = Math.max(0, Math.min(1, t));
	return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

class Canvas {
	constructor(w, h, ss = 8) { this.w = w; this.h = h; this.ss = ss; this.mask = new Uint8Array(w * ss * h * ss); this.shapes = []; }
	_fill(bx0, by0, bx1, by1, inside) {
		const { w, h, ss, mask } = this, W = w * ss;
		const i0 = Math.max(0, Math.floor(bx0 - 1)), i1 = Math.min(w - 1, Math.ceil(bx1 + 1));
		const j0 = Math.max(0, Math.floor(by0 - 1)), j1 = Math.min(h - 1, Math.ceil(by1 + 1));
		for (let j = j0; j <= j1; j++) for (let b = 0; b < ss; b++) {
			const y = j - 0.5 + (b + 0.5) / ss, row = (j * ss + b) * W;
			for (let i = i0; i <= i1; i++) for (let a = 0; a < ss; a++) {
				const x = i - 0.5 + (a + 0.5) / ss;
				if (inside(x, y)) mask[row + i * ss + a] = 1;
			}
		}
	}
	seg(x1, y1, x2, y2, wd, tag) {
		const r = wd / 2;
		this._fill(Math.min(x1, x2) - r, Math.min(y1, y2) - r, Math.max(x1, x2) + r, Math.max(y1, y2) + r,
			(x, y) => distSeg(x, y, x1, y1, x2, y2) <= r);
		this.shapes.push({ kind: 'seg', x1, y1, x2, y2, w: wd, tag });
	}
	// segment cu capete drepte (dreptunghi)
	bar(x1, y1, x2, y2, wd, tag) {
		const r = wd / 2, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
		this._fill(Math.min(x1, x2) - r, Math.min(y1, y2) - r, Math.max(x1, x2) + r, Math.max(y1, y2) + r, (x, y) => {
			const t = (x - x1) * ux + (y - y1) * uy, n = -(x - x1) * uy + (y - y1) * ux;
			return t >= 0 && t <= L && Math.abs(n) <= r;
		});
		this.shapes.push({ kind: 'seg', x1, y1, x2, y2, w: wd, tag });
	}
	poly(pts, wd, tag) {
		const r = wd / 2;
		for (let k = 1; k < pts.length; k++) {
			const [x1, y1] = pts[k - 1], [x2, y2] = pts[k];
			this._fill(Math.min(x1, x2) - r, Math.min(y1, y2) - r, Math.max(x1, x2) + r, Math.max(y1, y2) + r,
				(x, y) => distSeg(x, y, x1, y1, x2, y2) <= r);
		}
		this.shapes.push({ kind: 'poly', pts, w: wd, tag });
	}
	circle(cx, cy, R, wd, tag) {
		const r = wd / 2;
		this._fill(cx - R - r, cy - R - r, cx + R + r, cy + R + r, (x, y) => Math.abs(Math.hypot(x - cx, y - cy) - R) <= r);
		this.shapes.push({ kind: 'circle', cx, cy, R, w: wd, tag });
	}
	disk(cx, cy, R, tag) {
		this._fill(cx - R, cy - R, cx + R, cy + R, (x, y) => Math.hypot(x - cx, y - cy) <= R);
		this.shapes.push({ kind: 'disk', cx, cy, R, tag });
	}
	dashed(x1, y1, x2, y2, wd, dash, gap, tag) {
		const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
		for (let t = 0; t < L; t += dash + gap) {
			const t2 = Math.min(L, t + dash);
			const r = wd / 2, ax = x1 + ux * t, ay = y1 + uy * t, bx = x1 + ux * t2, by = y1 + uy * t2;
			this._fill(Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r, (x, y) => {
				const tt = (x - ax) * ux + (y - ay) * uy, n = -(x - ax) * uy + (y - ay) * ux;
				return tt >= 0 && tt <= t2 - t && Math.abs(n) <= r;
			});
		}
		this.shapes.push({ kind: 'seg', x1, y1, x2, y2, w: wd, tag, dashed: true });
	}
	dotted(x1, y1, x2, y2, R, spacing, tag) {
		const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
		for (let t = 0; t <= L + 1e-9; t += spacing) {
			const cx = x1 + ux * t, cy = y1 + uy * t;
			this._fill(cx - R, cy - R, cx + R, cy + R, (x, y) => Math.hypot(x - cx, y - cy) <= R);
		}
		this.shapes.push({ kind: 'seg', x1, y1, x2, y2, w: 2 * R, tag, dotted: true });
	}
	// imagine gri finală: fundal bg, cerneală ink, zgomot gaussian opțional
	render({ bg = 1, ink = 0, noise = 0, seed = 1 } = {}) {
		const { w, h, ss, mask } = this, W = w * ss, gray = new Float32Array(w * h);
		let s = seed >>> 0;
		const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
		const gauss = () => { const u = Math.max(1e-12, rnd()), v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
		for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
			let c = 0;
			for (let b = 0; b < ss; b++) { const row = (j * ss + b) * W + i * ss; for (let a = 0; a < ss; a++) c += mask[row + a]; }
			c /= ss * ss;
			let v = bg + (ink - bg) * c;
			if (noise) v += noise * gauss();
			gray[j * w + i] = Math.max(0, Math.min(1, v));
		}
		return gray;
	}
}

function toRGBA(gray, w, h) {
	const d = new Uint8ClampedArray(w * h * 4);
	for (let i = 0; i < w * h; i++) { const v = Math.round(gray[i] * 255); d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = v; d[4 * i + 3] = 255; }
	return { data: d, width: w, height: h };
}

// --- PNG minimal (pentru vizualizarea rezultatelor) ---
function crc32(buf) {
	let c, crc = 0xffffffff;
	for (let n = 0; n < buf.length; n++) {
		c = (crc ^ buf[n]) & 0xff;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		crc = (crc >>> 8) ^ c;
	}
	return (crc ^ 0xffffffff) >>> 0;
}
function writePNG(file, rgba, w, h) {
	const chunk = (type, data) => {
		const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
		const td = Buffer.concat([Buffer.from(type), data]);
		const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
		return Buffer.concat([len, td, crc]);
	};
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
	const raw = Buffer.alloc((w * 4 + 1) * h);
	for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
	fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

// suprapunere: imaginea (estompată) + liniile detectate, mărită de `z` ori
function overlayPNG(file, gray, w, h, lines, z = 2) {
	const W = w * z, H = h * z, out = new Uint8ClampedArray(W * H * 4);
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const v = Math.round((0.55 + 0.45 * gray[((y / z) | 0) * w + ((x / z) | 0)]) * 255), k = 4 * (y * W + x);
		out[k] = out[k + 1] = out[k + 2] = v; out[k + 3] = 255;
	}
	const palette = [[230, 40, 40], [20, 140, 255], [0, 170, 80], [200, 0, 200], [255, 140, 0], [0, 180, 180], [120, 60, 220]];
	const plot = (x, y, c) => {
		const X = Math.round((x + 0.5) * z - 0.5), Y = Math.round((y + 0.5) * z - 0.5);
		for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) {
			const xx = X + dx, yy = Y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
			const k = 4 * (yy * W + xx); out[k] = c[0]; out[k + 1] = c[1]; out[k + 2] = c[2];
		}
	};
	lines.forEach((L, i) => {
		const c = L.type === 'straight' ? palette[i % 3] : palette[3 + (i % 4)];
		const p = L.points;
		for (let k = 1; k < p.length; k++) {
			const n = Math.ceil(Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]) * z * 2) + 1;
			const isGap = L.gapFlags[k];
			for (let s = 0; s <= n; s++) {
				if (isGap && (s % 6) > 2) continue;
				plot(p[k - 1][0] + (p[k][0] - p[k - 1][0]) * s / n, p[k - 1][1] + (p[k][1] - p[k - 1][1]) * s / n, c);
			}
		}
	});
	writePNG(file, out, W, H);
}

// =====================================================================================================================
// PEN TEST: aleator determinist, trăsături „de pix”, simboluri cu cerneală proprie, topologia exactă a cernelii.
// (Totul de aici în jos e doar pentru test/pentest.js; Canvas și exporturile de mai sus rămân neschimbate.)
// =====================================================================================================================

// seed din text (FNV-1a, 32 de biți): fiecare scenă își are fluxul ei, independent de celelalte
function hashSeed(str) {
	let h = 0x811c9dc5;
	for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
	return h >>> 0;
}
// PRNG determinist (mulberry32): r() ∈ [0, 1); r.range(a, b), r.sign(), r.pick(tablou)
function mulberry32(seed) {
	let a = seed >>> 0;
	const r = () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	r.range = (lo, hi) => lo + (hi - lo) * r();
	r.sign = () => (r() < 0.5 ? -1 : 1);
	r.pick = (arr) => arr[Math.floor(r() * arr.length)];
	return r;
}
const makeRng = (...parts) => mulberry32(hashSeed(parts.join('|')));

// axa unei trăsături de mână de la p0 la p1: arc (săgeata `bow`, cu semn, perpendicular pe coardă) + tremur (`wobble`,
// amplitudinea maximă). Tremurul se stinge la capete, deci capetele rămân exact în p0 și p1 (incidențele se controlează).
function handPath(rng, p0, p1, { bow = 0, wobble = 0, step = 0.5 } = {}) {
	const dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
	const n = Math.max(2, Math.ceil(L / step));
	const waves = [1, 2, 3].map((f) => ({ f: f + rng(), ph: 2 * Math.PI * rng(), a: 0.3 + rng() }));
	const norm = waves.reduce((s, q) => s + q.a, 0);
	const pts = [];
	for (let i = 0; i <= n; i++) {
		const t = i / n;
		let wv = 0;
		for (const q of waves) wv += q.a * Math.sin(2 * Math.PI * q.f * t + q.ph);
		const off = bow * 4 * t * (1 - t) + wobble * Math.sin(Math.PI * t) * wv / norm;
		pts.push([p0[0] + dx * t + nx * off, p0[1] + dy * t + ny * off]);
	}
	return pts;
}
// apăsarea pixului: lățimea în fiecare punct al axei, netedă, între w·lo și w·hi
function pressure(rng, n, w, lo = 1, hi = 1) {
	if (lo === 1 && hi === 1) return new Array(n).fill(w);
	const f1 = 0.5 + rng(), p1 = 2 * Math.PI * rng(), f2 = 1.5 + 2 * rng(), p2 = 2 * Math.PI * rng();
	const out = [];
	for (let i = 0; i < n; i++) {
		const t = i / Math.max(1, n - 1), s = 0.5 + 0.35 * Math.sin(2 * Math.PI * f1 * t + p1) + 0.15 * Math.sin(2 * Math.PI * f2 * t + p2);
		out.push(w * (lo + (hi - lo) * s));
	}
	return out;
}

// Pânză care ține minte, pe lângă cerneala comună, cerneala FIECĂRUI simbol (operațiile lui de umplere): adevărul de
// teren se citește pe cerneala exactă (supra-eșantionată), nu pe pixeli. as(tag) = următoarele desene sunt ale lui tag;
// as(tag, true) = simbol „virtual”: cerneala lui se înregistrează, dar nu se mai adaugă (ex. o grindă care coincide
// exact cu o linie de portativ deja desenată).
class PenCanvas extends Canvas {
	constructor(w, h, ss = 8) { super(w, h, ss); this.ops = new Map(); this.cur = null; this.virtual = false; this.masks = new Map(); }
	as(tag, virtual = false) { this.cur = tag; this.virtual = virtual; if (!this.ops.has(tag)) this.ops.set(tag, []); this.masks.delete(tag); return this; }
	_fill(bx0, by0, bx1, by1, inside) {
		if (this.cur !== null) this.ops.get(this.cur).push({ bx0, by0, bx1, by1, inside });
		if (!this.virtual) super._fill(bx0, by0, bx1, by1, inside);
	}
	// trăsătură de pix pe axa pts, lățimea ws (număr sau tablou, câte una pe punct), capete și îmbinări rotunde
	pen(pts, ws) {
		const W = typeof ws === 'number' ? pts.map(() => ws) : ws;
		for (let k = 1; k < pts.length; k++) {
			const [x1, y1] = pts[k - 1], [x2, y2] = pts[k], r1 = W[k - 1] / 2, r2 = W[k] / 2, R = Math.max(r1, r2);
			const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
			this._fill(Math.min(x1, x2) - R, Math.min(y1, y2) - R, Math.max(x1, x2) + R, Math.max(y1, y2) + R, (x, y) => {
				let t = L2 > 0 ? ((x - x1) * dx + (y - y1) * dy) / L2 : 0;
				t = t < 0 ? 0 : t > 1 ? 1 : t;
				const px = x1 + t * dx - x, py = y1 + t * dy - y, r = r1 + (r2 - r1) * t;
				return px * px + py * py <= r * r;
			});
		}
		this.shapes.push({ kind: 'pen', pts, w: W, tag: this.cur });
	}
	// elipsă plină (centru, semiaxe, unghi în radiani), opțional fără o elipsă interioară (gaura unui cap gol gravat)
	ellipse(cx, cy, a, b, ang, hole) {
		const inE = (x, y, E) => {
			const c = Math.cos(E.ang), s = Math.sin(E.ang), u = (x - E.cx) * c + (y - E.cy) * s, v = -(x - E.cx) * s + (y - E.cy) * c;
			return (u / E.a) ** 2 + (v / E.b) ** 2 <= 1;
		};
		const O = { cx, cy, a, b, ang }, R = Math.max(a, b);
		this._fill(cx - R, cy - R, cx + R, cy + R, (x, y) => inE(x, y, O) && !(hole && inE(x, y, hole)));
		this.shapes.push({ kind: 'ellipse', cx, cy, a, b, ang, hole, tag: this.cur });
	}
	// regiune plină oarecare: cutia [bx0, bx1] × [by0, by1] și predicatul inside(x, y) (ex. reuniunea a două elipse — capul
	// „ciupit” din martorii P8); adăugată pentru acordurile P8 / C1, nu schimbă nimic din desenele de mai sus
	region(bx0, by0, bx1, by1, inside) {
		this._fill(bx0, by0, bx1, by1, inside);
		this.shapes.push({ kind: 'region', bx0, by0, bx1, by1, tag: this.cur });
	}
	// masca exactă (supra-eșantionată) a unui simbol, în fereastra lui: { X0, Y0, W, H, bits }
	symbolMask(tag) {
		if (this.masks.has(tag)) return this.masks.get(tag);
		const { w, h, ss } = this, ops = this.ops.get(tag) || [];
		const clip = (op) => [Math.max(0, Math.floor(op.bx0 - 1)), Math.min(w - 1, Math.ceil(op.bx1 + 1)), Math.max(0, Math.floor(op.by0 - 1)), Math.min(h - 1, Math.ceil(op.by1 + 1))];
		let i0 = w, i1 = -1, j0 = h, j1 = -1;
		for (const op of ops) { const [a0, a1, b0, b1] = clip(op); i0 = Math.min(i0, a0); i1 = Math.max(i1, a1); j0 = Math.min(j0, b0); j1 = Math.max(j1, b1); }
		if (i1 < i0) { const m = { X0: 0, Y0: 0, W: 0, H: 0, bits: new Uint8Array(0) }; this.masks.set(tag, m); return m; }
		const X0 = i0 * ss, Y0 = j0 * ss, W = (i1 - i0 + 1) * ss, H = (j1 - j0 + 1) * ss, bits = new Uint8Array(W * H);
		for (const op of ops) {
			const [a0, a1, b0, b1] = clip(op);
			for (let j = b0; j <= b1; j++) for (let b = 0; b < ss; b++) {
				const y = j - 0.5 + (b + 0.5) / ss, row = (j * ss + b - Y0) * W;
				for (let i = a0; i <= a1; i++) for (let a = 0; a < ss; a++) {
					const k = row + i * ss + a - X0;
					if (!bits[k] && op.inside(i - 0.5 + (a + 0.5) / ss, y)) bits[k] = 1;
				}
			}
		}
		const m = { X0, Y0, W, H, bits };
		this.masks.set(tag, m);
		return m;
	}
	// punctul (x, y) cade în cerneala exactă a simbolului tag?
	has(tag, x, y) {
		const m = this.symbolMask(tag), X = Math.floor((x + 0.5) * this.ss) - m.X0, Y = Math.floor((y + 0.5) * this.ss) - m.Y0;
		return X >= 0 && Y >= 0 && X < m.W && Y < m.H && m.bits[Y * m.W + X] === 1;
	}
}

// Topologia exactă a unei măști binare: componente de cerneală (8-vecini) și găuri = componente de hârtie (4-vecini,
// dualitatea obișnuită) care nu ating marginea ferestrei. Nicio distanță, niciun prag: doar conectivitate.
function inkTopology(bits, W, H) {
	const seen = new Uint8Array(W * H), stack = new Int32Array(W * H);
	let components = 0, holes = 0;
	for (let s = 0; s < W * H; s++) {
		if (seen[s]) continue;
		const ink = bits[s] === 1;
		let top = 0, border = false;
		stack[top++] = s; seen[s] = 1;
		while (top) {
			const p = stack[--top], x = p % W, y = (p - x) / W;
			if (x === 0 || y === 0 || x === W - 1 || y === H - 1) border = true;
			for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
				if (!dx && !dy) continue;
				if (!ink && dx && dy) continue; // hârtia: doar 4-vecini
				const xx = x + dx, yy = y + dy;
				if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
				const q = yy * W + xx;
				if (seen[q] || (bits[q] === 1) !== ink) continue;
				seen[q] = 1; stack[top++] = q;
			}
		}
		if (ink) components++; else if (!border) holes++;
	}
	return { components, holes };
}

module.exports = { Canvas, toRGBA, writePNG, overlayPNG, distSeg, hashSeed, mulberry32, makeRng, handPath, pressure, PenCanvas, inkTopology };
