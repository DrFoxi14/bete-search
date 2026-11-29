// Scenă „tip fotografie”: fundal texturat + gradient de lumină + bețe cu umbrire cilindrică + zgomot.
'use strict';
const path = require('path'), fs = require('fs');
const LD = require('../lines.js')();
const { overlayPNG, writePNG } = require('./synth.js');

function makePhoto(W, H, seed = 3) {
  let s = seed >>> 0;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  // textură: zgomot de valoare pe mai multe octave
  const tex = new Float32Array(W * H);
  for (const [cell, amp] of [[64, 0.10], [24, 0.06], [8, 0.04], [3, 0.03]]) {
    const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2, g = new Float32Array(gw * gh).map(() => rnd() - 0.5);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const fx = x / cell, fy = y / cell, x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = g[y0 * gw + x0], b = g[y0 * gw + x0 + 1], c = g[(y0 + 1) * gw + x0], d = g[(y0 + 1) * gw + x0 + 1];
      tex[y * W + x] += amp * ((a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy);
    }
  }
  const img = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) img[y * W + x] = 0.55 + 0.15 * (x / W) - 0.1 * (y / H) + tex[y * W + x];
  // bețe: curbe ușoare, grosimi diferite, umbrire cilindrică, umbră laterală
  const sticks = [];
  for (let k = 0; k < 9; k++) {
    const len = W * (0.25 + 0.45 * rnd()), ang = rnd() * Math.PI, cx = W * (0.15 + 0.7 * rnd()), cy = H * (0.15 + 0.7 * rnd());
    const wd = 5 + 22 * rnd(), bend = (rnd() - 0.5) * 0.25 * len, tone = rnd() < 0.5 ? 0.25 + 0.1 * rnd() : 0.85 + 0.1 * rnd();
    sticks.push({ len, ang, cx, cy, wd, bend, tone });
  }
  for (const st of sticks) {
    const ux = Math.cos(st.ang), uy = Math.sin(st.ang), nx = -uy, ny = ux, N = Math.ceil(st.len);
    const pts = [];
    for (let i = 0; i <= N; i++) { const t = i / N - 0.5, b = st.bend * (1 - 4 * t * t); pts.push([st.cx + ux * t * st.len + nx * b, st.cy + uy * t * st.len + ny * b]); }
    const r = st.wd / 2, x0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[0])) - r - 8)), x1 = Math.min(W - 1, Math.ceil(Math.max(...pts.map((p) => p[0])) + r + 8));
    const y0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[1])) - r - 8)), y1 = Math.min(H - 1, Math.ceil(Math.max(...pts.map((p) => p[1])) + r + 8));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      let best = Infinity, sgn = 0;
      for (let i = 1; i < pts.length; i += 1) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
        let t = ((x - ax) * dx + (y - ay) * dy) / L2; if (t < 0 || t > 1) continue;
        const px = ax + t * dx - x, py = ay + t * dy - y, d = Math.hypot(px, py);
        if (d < best) { best = d; sgn = Math.sign(-dx * (y - ay) + dy * (x - ax)); }
      }
      const k = y * W + x;
      if (best < r) {
        const u = best / r, shade = Math.sqrt(1 - u * u);                   // cilindru
        const cov = Math.min(1, r - best + 0.5);                            // margine anti-aliasată
        const v = st.tone * (0.75 + 0.25 * shade) * (1 + 0.15 * sgn * u) + 0.05 * tex[k] * 3;
        img[k] = img[k] * (1 - cov) + v * cov;
      } else if (sgn > 0 && best < r + 6) img[k] *= 0.88 + 0.12 * (best - r) / 6;   // umbră pe o parte
    }
  }
  // blur ușor (cameră) + zgomot de senzor
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sum = 0, c = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = Math.min(W - 1, Math.max(0, x + dx)), yy = Math.min(H - 1, Math.max(0, y + dy)), wgt = (dx ? 1 : 2) * (dy ? 1 : 2);
      sum += img[yy * W + xx] * wgt; c += wgt;
    }
    const u1 = Math.max(1e-12, rnd()), u2 = rnd();
    out[y * W + x] = Math.min(1, Math.max(0, sum / c + 0.015 * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)));
  }
  return { gray: out, sticks };
}

if (require.main === module) {
  const W = +(process.argv[2] || 1600), H = +(process.argv[3] || 1200);
  const { gray, sticks } = makePhoto(W, H);
  const rgba = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { const v = Math.round(gray[i] * 255); rgba[4 * i] = v; rgba[4 * i + 1] = Math.round(v * 0.93); rgba[4 * i + 2] = Math.round(v * 0.8); rgba[4 * i + 3] = 255; }
  const t0 = Date.now();
  const res = LD.detect({ data: rgba, width: W, height: H }, { polarity: process.argv[4] || 'both' });
  console.log(`${W}x${H}: ${res.lines.length} linii în ${Date.now() - t0} ms`, JSON.stringify(res.stats));
  console.log('bețe:', sticks.map((s) => `w=${s.wd.toFixed(1)} ${s.tone < 0.5 ? 'întunecat' : 'luminos'}`).join(', '));
  res.lines.slice(0, 25).forEach((L) => console.log(`  #${L.id} ${L.type} ${L.polarity} L=${L.length.toFixed(0)} grosime=${L.thickness.toFixed(1)} goluri=${L.gaps}`));
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, { recursive: true });
  overlayPNG(path.join(out, 'photo.png'), gray, W, H, res.lines, 1);
  writePNG(path.join(out, 'photo-input.png'), rgba, W, H);
}
module.exports = { makePhoto };
