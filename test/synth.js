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

module.exports = { Canvas, toRGBA, writePNG, overlayPNG, distSeg };
