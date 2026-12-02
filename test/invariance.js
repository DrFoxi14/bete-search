// Teste de invarianță pentru extractorul 1D (lines.js) și de ne-interferență pentru inspect.js.
//
//   node test/invariance.js                 → sintetic (mereu) + imagine reală dacă există REAL_IMG
//   REAL_IMG=cale/imagine.json node test/invariance.js
//     (imaginea reală: JSON {w, h, g: [0..255 tonuri de gri]}; nu e în depozit — partiturile au drepturi de autor)
//
// Criteriile de trecere sunt fixate AICI, înainte de rulare, și nu depind de rezultat:
//   1. ROTAȚIE (0°, 19°, 37°): liniile de la 0°, rotite, sunt regăsite la unghiul nou și invers.
//      sintetic: acoperire ≥ 95% în ambele sensuri, număr de linii ±max(1, 5%), grosime mediană ±5%
//      real:     acoperire ≥ 90% în ambele sensuri, număr de linii ±10%,        grosime mediană ±10%
//   2. SCARĂ (0.5×, 1×, 2×, același decupaj): liniile de la 1× regăsite la celelalte scări
//      2×:   acoperire ≥ 90% în ambele sensuri, grosime / (2·grosime la 1×) în [0.9, 1.1], număr ±15%
//      0.5×: acoperire ≥ 80% în ambele sensuri, grosime / (0.5·grosime la 1×) în [0.8, 1.25], număr ±20%
//   3. NE-INTERFERENȚĂ: rezultatul lines.js e înghețat adânc; după inspect.js e identic (JSON) și nicio
//      scriere nu a reușit. DENSITATE: zgomotul estimat pe o pagină cu linii dese (pas 4 px), pe o hașură
//      încrucișată (pas 3 px), pe hârtie cu fibră și pe linii dese pe hârtie cu fibră rămâne în ±25% din
//      zgomotul alb adevărat; liniile fine dese sunt găsite întregi (toate, cel mult una lipsă), și pe fibră.
//      (Pentru comparație se afișează și estimatorul vechi — Laplacian pe toată imaginea, mediană.)
//   4. BARE ALINIATE CU GRILA: bare verticale și orizontale de lățime 1, 2, 3, 4, 5, 6 px, centrate exact pe k.0 și pe
//      k.5 (acoperire exactă de arie, fără reeșantionare). Atât doar cu detecția pe creste (fără peel și schelet — acolo
//      stătea zona oarbă a pasului Taylor la jumătate de pixel), cât și cu tot lanțul: fiecare bară = o singură dreaptă,
//      lungime ≥ 95% din cea adevărată, centrul la ≤ 0.1 px, direcția la ≤ 0.5°, cerneala grosime × contrast la ±0.3 px
//      de lățimea adevărată.
'use strict';
const path = require('path');
const fs = require('fs');
const LD = require('../lines.js')();
let INS = null;
try { INS = require('../inspect.js')(LD); } catch (e) { INS = null; }
const { Canvas, toRGBA } = require('./synth.js');

let failures = 0;
const check = (cond, msg) => { if (cond) console.log('  ✓ ' + msg); else { failures++; console.log('  ✗ ' + msg); } };
const pct = (v) => (100 * v).toFixed(1) + '%';

// ------------------------------------------------------------------ utilitare de imagine
function bilin(g, w, h, x, y, bg) {
  if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return bg;
  const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), fx = x - x0, fy = y - y0;
  return (g[y0 * w + x0] * (1 - fx) + g[y0 * w + x1] * fx) * (1 - fy) + (g[y1 * w + x0] * (1 - fx) + g[y1 * w + x1] * fx) * fy;
}
// rotește imaginea în jurul centrului (pânza crește ca să încapă tot); supra-eșantionare 3×3
function rotate(g, w, h, deg, bg) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const W = Math.ceil(Math.abs(w * c) + Math.abs(h * s)), H = Math.ceil(Math.abs(w * s) + Math.abs(h * c));
  const cx = (w - 1) / 2, cy = (h - 1) / 2, CX = (W - 1) / 2, CY = (H - 1) / 2, out = new Float32Array(W * H);
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    let v = 0;
    for (let b = 0; b < 3; b++) for (let q = 0; q < 3; q++) {
      const dx = X - CX + (q - 1) / 3, dy = Y - CY + (b - 1) / 3;
      v += bilin(g, w, h, cx + c * dx + s * dy, cy - s * dx + c * dy, bg);
    }
    out[Y * W + X] = v / 9;
  }
  // punct din imaginea rotită → imaginea originală
  const back = (X, Y) => { const dx = X - CX, dy = Y - CY; return [cx + c * dx + s * dy, cy - s * dx + c * dy]; };
  return { g: out, w: W, h: H, back };
}
// scalare: în jos prin medie pe arie, în sus prin bilinear supra-eșantionat 4×4
function scale(g, w, h, f) {
  const W = Math.round(w * f), H = Math.round(h * f);
  if (f < 1) return { g: LD.resampleArea(g, w, h, W, H), w: W, h: H, back: (X, Y) => [(X + 0.5) * w / W - 0.5, (Y + 0.5) * h / H - 0.5] };
  const out = new Float32Array(W * H);
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    let v = 0;
    for (let b = 0; b < 4; b++) for (let q = 0; q < 4; q++) v += bilin(g, w, h, (X - 0.5 + (q + 0.5) / 4 + 0.5) * w / W - 0.5, (Y - 0.5 + (b + 0.5) / 4 + 0.5) * h / H - 0.5, 1);
    out[Y * W + X] = v / 16;
  }
  return { g: out, w: W, h: H, back: (X, Y) => [(X + 0.5) * w / W - 0.5, (Y + 0.5) * h / H - 0.5] };
}
// cronometrare: fiecare detecție își notează timpul (ms), fiecare secțiune la fel
const now = () => Number(process.hrtime.bigint()) / 1e6;
let lastMs = 0;
const ms = (v) => v.toFixed(0) + ' ms';
const run = (g, w, h) => { const t = now(), R = LD.detect({ gray: g, width: w, height: h }, {}); lastMs = now() - t; return R; };
const T0 = now();

// ------------------------------------------------------------------ comparare a două rezultate
// B e adus în cadrul lui A (back: punct din B → A; kf: factorul de lungime B→A).
// acoperire(A de B) = partea din lungimea lui A pe lângă care trece o linie din B (la ≤ max(1, ½·grosime) px,
// cu direcția la ≤ 20°).
function compare(A, B, back, kf) {
  const segsB = [];
  for (const L of B.lines) {
    const p = L.points.map(([x, y]) => back(x, y));
    for (let k = 1; k < p.length; k++) if (!(L.gapFlags && L.gapFlags[k])) segsB.push([p[k - 1], p[k], L.thickness * kf]);
  }
  const segsA = [];
  for (const L of A.lines) { const p = L.points; for (let k = 1; k < p.length; k++) if (!(L.gapFlags && L.gapFlags[k])) segsA.push([p[k - 1], p[k], L.thickness]); }
  const cover = (segs, others) => {
    const G = 8, grid = new Map();
    others.forEach((s, i) => {
      const [a, b] = s, x0 = Math.floor((Math.min(a[0], b[0]) - 4) / G), x1 = Math.floor((Math.max(a[0], b[0]) + 4) / G);
      const y0 = Math.floor((Math.min(a[1], b[1]) - 4) / G), y1 = Math.floor((Math.max(a[1], b[1]) + 4) / G);
      for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) { const k = gx + ',' + gy; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
    });
    let tot = 0, got = 0; const ratios = [];
    for (const [a, b, wA] of segs) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1e-6) continue;
      const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, n = Math.max(1, Math.round(len / 0.5));
      for (let j = 0; j < n; j++) {
        const x = a[0] + (b[0] - a[0]) * (j + 0.5) / n, y = a[1] + (b[1] - a[1]) * (j + 0.5) / n, tol = Math.max(1, 0.5 * wA);
        tot += len / n;
        let best = null;
        for (const i of grid.get(Math.floor(x / G) + ',' + Math.floor(y / G)) || []) {
          const [c, d, wB] = others[i], l2 = Math.hypot(d[0] - c[0], d[1] - c[1]); if (l2 < 1e-6) continue;
          const vx = (d[0] - c[0]) / l2, vy = (d[1] - c[1]) / l2;
          if (Math.abs(ux * vx + uy * vy) < Math.cos(20 * Math.PI / 180)) continue;
          let t = ((x - c[0]) * vx + (y - c[1]) * vy); t = Math.max(0, Math.min(l2, t));
          const dd = Math.hypot(x - c[0] - t * vx, y - c[1] - t * vy);
          if (dd <= tol && (!best || dd < best[0])) best = [dd, wB];
        }
        if (best) { got += len / n; if (wA > 0 && best[1] > 0) ratios.push(best[1] / wA); }
      }
    }
    ratios.sort((p, q) => p - q);
    return { cov: tot ? got / tot : 1, ratio: ratios.length ? ratios[ratios.length >> 1] : NaN };
  };
  const ab = cover(segsA, segsB), ba = cover(segsB, segsA);
  return { covA: ab.cov, covB: ba.cov, wRatio: ab.ratio };
}
const inFrame = (R, back) => ({ lines: R.lines.map((L) => Object.assign({}, L, { points: L.points.map(([x, y]) => back(x, y)) })) });
const count = (R) => R.lines.filter((L) => L.length >= 3 * Math.max(1, L.thickness)).length;
const totalLen = (R) => R.lines.reduce((s, L) => s + L.length, 0);

// ------------------------------------------------------------------ scene
// scena sintetică desenată ANALITIC la unghiul cerut (fără reeșantionare): drepte de grosimi diferite,
// un arc, o linie întreruptă, drepte care se încrucișează, linii paralele apropiate
function syntheticScene(deg) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), S = 260;
  const W = Math.ceil(S * (Math.abs(c) + Math.abs(s))) + 2, H = W, CX = (W - 1) / 2, CY = (H - 1) / 2, ox = (S - 1) / 2, oy = (S - 1) / 2;
  const T = (x, y) => [CX + c * (x - ox) - s * (y - oy), CY + s * (x - ox) + c * (y - oy)];
  const cv = new Canvas(W, H);
  const seg = (x1, y1, x2, y2, wd) => { const [a1, b1] = T(x1, y1), [a2, b2] = T(x2, y2); cv.seg(a1, b1, a2, b2, wd); };
  seg(30, 40, 230, 40, 1.2); seg(30, 52, 230, 52, 1.2); seg(30, 64, 230, 64, 1.2);   // trei linii subțiri apropiate
  seg(40, 90, 220, 120, 2.2); seg(60, 150, 200, 230, 3.5);                         // drepte mai groase, oblice
  seg(130, 80, 130, 240, 1.6); seg(40, 200, 220, 170, 1.6);                         // se încrucișează cu altele
  const arc = []; for (let t = 0; t <= Math.PI * 0.9; t += 0.02) arc.push(T(150 + 60 * Math.cos(t + 3.4), 200 + 45 * Math.sin(t + 3.4)));
  cv.poly(arc, 2.0);
  for (let t = 0; t < 120; t += 14) seg(70 + t, 250, 70 + t + 8, 250, 1.8);          // linie întreruptă
  const back = (X, Y) => { const dx = X - CX, dy = Y - CY; return [ox + c * dx + s * dy, oy - s * dx + c * dy]; };
  return { g: cv.render({ bg: 0.93, ink: 0.08, noise: 0.01, seed: 7 }), w: W, h: H, back };
}

function loadReal() {
  const p = process.env.REAL_IMG;
  if (!p || !fs.existsSync(p)) return null;
  const D = JSON.parse(fs.readFileSync(p));
  const [x0, y0, cw, ch] = JSON.parse(process.env.REAL_CROP || '[180,1640,320,300]');
  const g = new Float32Array(cw * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) g[y * cw + x] = D.g[(y0 + y) * D.w + x0 + x] / 255;
  return { g, w: cw, h: ch, name: path.basename(p) + ' [' + [x0, y0, cw, ch].join(',') + ']' };
}

// ------------------------------------------------------------------ 1. ROTAȚIE
console.log('\n[1] invarianță la rotație');
const T1 = now();
{
  // (și rezultatul de la 0° se aduce în coordonatele scenei: pânza lui are margine)
  const r0 = syntheticScene(0), R0 = inFrame(run(r0.g, r0.w, r0.h), r0.back), ms0 = lastMs;
  console.log(`  sintetic 0°: ${r0.w}×${r0.h}, detecție ${ms(ms0)}`);
  for (const deg of [19, 37]) {
    const r = syntheticScene(deg), R = run(r.g, r.w, r.h), m = compare(R0, R, r.back, 1);
    const n0 = count(R0), n = count(R), dn = Math.abs(n - n0);
    console.log(`  sintetic ${deg}°: ${r.w}×${r.h}, detecție ${ms(lastMs)} · linii ${n0} → ${n}, lungime totală ${totalLen(R0).toFixed(0)} → ${totalLen(R).toFixed(0)}, acoperire ${pct(m.covA)} / ${pct(m.covB)}, grosime ×${m.wRatio.toFixed(3)}`);
    check(m.covA >= 0.95 && m.covB >= 0.95, `sintetic ${deg}°: acoperire ≥ 95% în ambele sensuri`);
    check(dn <= Math.max(1, 0.05 * n0), `sintetic ${deg}°: număr de linii ±max(1, 5%)`);
    check(Math.abs(m.wRatio - 1) <= 0.05, `sintetic ${deg}°: grosime mediană ±5%`);
  }
  const real = loadReal();
  if (!real) console.log('  (imagine reală: lipsește REAL_IMG — sărit)');
  else {
    const bg = 1, R0r = run(real.g, real.w, real.h);
    console.log(`  real ${real.name} 0°: ${real.w}×${real.h}, detecție ${ms(lastMs)}`);
    for (const deg of [19, 37]) {
      const r = rotate(real.g, real.w, real.h, deg, bg), R = run(r.g, r.w, r.h), m = compare(R0r, R, r.back, 1);
      const n0 = count(R0r), n = count(R);
      console.log(`  real ${real.name} ${deg}°: ${r.w}×${r.h}, detecție ${ms(lastMs)} · linii ${n0} → ${n}, lungime totală ${totalLen(R0r).toFixed(0)} → ${totalLen(R).toFixed(0)}, acoperire ${pct(m.covA)} / ${pct(m.covB)}, grosime ×${m.wRatio.toFixed(3)}`);
      check(m.covA >= 0.90 && m.covB >= 0.90, `real ${deg}°: acoperire ≥ 90% în ambele sensuri`);
      check(Math.abs(n - n0) <= 0.10 * n0, `real ${deg}°: număr de linii ±10%`);
      check(Math.abs(m.wRatio - 1) <= 0.10, `real ${deg}°: grosime mediană ±10%`);
    }
  }
}

// ------------------------------------------------------------------ 2. SCARĂ
console.log(`  (secțiunea 1: ${ms(now() - T1)})`);
console.log('\n[2] invarianță la scară');
const T2 = now();
{
  const real = loadReal();
  const base = real || (() => { const s = syntheticScene(0); return { g: s.g, w: s.w, h: s.h, name: 'sintetic' }; })();
  const R1 = run(base.g, base.w, base.h), n1 = count(R1);
  console.log(`  ${base.name} 1×: ${base.w}×${base.h}, detecție ${ms(lastMs)}`);
  for (const f of [2, 0.5]) {
    const sc = scale(base.g, base.w, base.h, f), R = run(sc.g, sc.w, sc.h), m = compare(R1, R, sc.back, 1 / f), n = count(R);
    console.log(`  ${base.name} ${f}×: ${sc.w}×${sc.h}, detecție ${ms(lastMs)} · linii ${n1} → ${n}, acoperire ${pct(m.covA)} / ${pct(m.covB)}, grosime ×${m.wRatio.toFixed(3)} (după împărțirea la ${f})`);
    const [cmin, wlo, whi, nt] = f > 1 ? [0.90, 0.9, 1.1, 0.15] : [0.80, 0.8, 1.25, 0.20];
    check(m.covA >= cmin && m.covB >= cmin, `${f}×: acoperire ≥ ${cmin * 100}% în ambele sensuri`);
    check(m.wRatio >= wlo && m.wRatio <= whi, `${f}×: grosime proporțională cu scara, în [${wlo}, ${whi}]`);
    check(Math.abs(n - n1) <= nt * n1, `${f}×: număr de linii ±${nt * 100}%`);
  }
}

// ------------------------------------------------------------------ 3. NE-INTERFERENȚĂ + DENSITATE
console.log(`  (secțiunea 2: ${ms(now() - T2)})`);
console.log('\n[3] ne-interferență inspect.js și densitate');
const T3 = now();
{
  const freeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) freeze(o[k]); } return o; };
  const s = syntheticScene(0), R = run(s.g, s.w, s.h), snap = JSON.stringify(R);
  const img = { gray: s.g, width: s.w, height: s.h }, gsnap = Float32Array.from(s.g);
  freeze(R); Object.freeze(img);
  if (!INS) check(false, 'inspect.js se poate încărca');
  else {
    let err = null, out = null, extra = null;
    const t = now();
    try {
      out = INS.inspect(img, R);
      // și interogările locale, pe același rezultat înghețat: fiecare capăt, de-a lungul fiecărei linii, un disc
      const P = INS.prepare(img, R);
      let nEnd = 0, nAlong = 0;
      for (const L of R.lines) { if (!L.closed) { P.inspectEnd(L.id, 0); P.inspectEnd(L.id, 1); nEnd += 2; } nAlong += P.inspectAlong(L.id).length; }
      P.inspectRegion(s.w / 2, s.h / 2, 20);
      extra = { nEnd, nAlong };
    } catch (e) { err = e; }
    console.log(`  inspect.js: ${out ? out.masses.length : '–'} mase, ${out ? out.ends.length : '–'} capete; + ${extra ? extra.nEnd : '–'} inspecții de capăt, ${extra ? extra.nAlong : '–'} mase de-a lungul liniilor · ${ms(now() - t)}`);
    check(!err, 'inspect.js (inspect, prepare, inspectEnd, inspectAlong, inspectRegion) rulează pe un rezultat înghețat adânc' + (err ? ': ' + err.message : ''));
    check(JSON.stringify(R) === snap, 'rezultatul lines.js e identic (JSON) după inspect.js');
    check(s.g.every((v, i) => v === gsnap[i]), 'imaginea (tonurile de gri) e identică după inspect.js');
    check(out && Array.isArray(out.masses) && Array.isArray(out.ends), 'inspect.js întoarce obiecte proprii (mase reziduale, capete)');
  }
  // zgomot: aceeași σ albă pe hârtie goală, pe o pagină cu linii dese și pe hârtie cu fibră
  const sigma = 0.03, N = 300;
  const page = (draw, fiber) => {
    const cv = new Canvas(N, N); draw(cv);
    const g = cv.render({ bg: 0.9, ink: 0.1, noise: sigma, seed: 11 }); // (hârtia sub 1: zgomotul nu e tăiat la alb)
    if (fiber) { // fibra hârtiei: câmp aleator netezit (corelat pe ~3–4 px), cu deviația standard 0.04
      let sd = 5; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296 - 0.5; };
      let f = new Float32Array(N * N).map(() => rnd());
      for (let pass = 0; pass < 2; pass++) {
        const t = new Float32Array(N * N), r = 3;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 0, n = 0; for (let d = -r; d <= r; d++) { const xx = x + d; if (xx >= 0 && xx < N) { a += f[y * N + xx]; n++; } } t[y * N + x] = a / n; }
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 0, n = 0; for (let d = -r; d <= r; d++) { const yy = y + d; if (yy >= 0 && yy < N) { a += t[yy * N + x]; n++; } } f[y * N + x] = a / n; }
      }
      let m = 0, v = 0; for (const q of f) m += q; m /= f.length; for (const q of f) v += (q - m) ** 2; const sdv = Math.sqrt(v / f.length);
      for (let i = 0; i < N * N; i++) g[i] += 0.04 * (f[i] - m) / sdv;
    }
    return g;
  };
  // estimatorul VECHI (Immerkær pe toată imaginea, mediană), doar pentru comparație
  const oldNoise = (g, w, h) => { const v = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; v.push(Math.abs(g[i - w - 1] - 2 * g[i - w] + g[i - w + 1] - 2 * g[i - 1] + 4 * g[i] - 2 * g[i + 1] + g[i + w - 1] - 2 * g[i + w] + g[i + w + 1])); } v.sort((a, b) => a - b); return v[v.length >> 1] / 0.6745 / 6; };
  const empty = page(() => {}, false);
  const dense = page((cv) => { for (let y = 10; y < N - 10; y += 4) cv.seg(10, y, N - 10, y, 1.2); }, false);
  const hatch = page((cv) => { for (let t = 10; t < N - 10; t += 3) { cv.seg(10, t, N - 10, t, 1.0); cv.seg(t, 10, t, N - 10, 1.0); } }, false);
  const fiber = page((cv) => { cv.seg(20, 150, 280, 150, 1.2); }, true);
  const denseFiber = page((cv) => { for (let y = 10; y < N - 10; y += 4) cv.seg(10, y, N - 10, y, 1.2); }, true);
  const cases = [['hârtie goală', empty], ['linii dese (pas 4 px)', dense], ['hașură încrucișată (pas 3 px)', hatch], ['hârtie cu fibră', fiber], ['linii dese pe fibră', denseFiber]];
  for (const [name, g] of cases) {
    const t = now(), nNew = LD.estimateNoise(g, N, N), tN = now() - t, nOld = oldNoise(g, N, N);
    console.log(`  zgomot adevărat ${sigma} · ${name}: estimat ${nNew.toFixed(4)} (estimatorul vechi: ${nOld.toFixed(4)}) · ${tN.toFixed(1)} ms`);
    check(Math.abs(nNew / sigma - 1) <= 0.25, `${name}: zgomotul estimat NU sare (în ±25% din cel adevărat)`);
  }
  const nLines = Math.ceil((N - 20) / 4);
  const whole = (R) => R.lines.filter((L) => L.type === 'straight' && L.length >= 0.9 * (N - 20) && Math.min(L.angle, 180 - L.angle) < 2).length;
  const fD = whole(run(dense, N, N)), msD = lastMs, fDF = whole(run(denseFiber, N, N)), msDF = lastMs;
  console.log(`  linii dese: ${fD} din ${nLines} găsite întregi (detecție ${ms(msD)}) · pe hârtie cu fibră: ${fDF} din ${nLines} (detecție ${ms(msDF)})`);
  check(fD >= nLines - 1, 'linii dese: liniile fine (1.2 px, la 4 px una de alta) sunt găsite întregi');
  check(fDF >= nLines - 1, 'linii dese pe hârtie cu fibră: liniile fine nu sunt „omorâte” de textură');
}

console.log(`  (secțiunea 3: ${ms(now() - T3)})`);

// ------------------------------------------------------------------ 4. BARE ALINIATE CU GRILA
console.log('\n[4] bare verticale și orizontale aliniate cu grila (lățime 1–6 px, centru pe k.0 și pe k.5)');
const T4 = now();
{
  const N = 64, LEN = 40;
  const bar = (wd, off, vert) => { // acoperirea exactă a fiecărui pixel (pixelul k acoperă [k − ½, k + ½])
    const g = new Float32Array(N * N).fill(1), c = 32 + off, a = c - wd / 2, b = c + wd / 2, y0 = 11.5, y1 = y0 + LEN;
    const cov = (k, lo, hi) => Math.max(0, Math.min(k + 0.5, hi) - Math.max(k - 0.5, lo));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) g[y * N + x] = 1 - cov(vert ? x : y, a, b) * cov(vert ? y : x, y0, y1);
    return { g, c };
  };
  for (const [name, opt] of [['doar creste (fără peel / schelet)', { peel: false, skeleton: false }], ['tot lanțul', {}]]) {
    const bad = [];
    let n = 0;
    for (const vert of [true, false]) for (const off of [0, 0.5]) for (let wd = 1; wd <= 6; wd++) {
      const { g, c } = bar(wd, off, vert), R = LD.detect({ gray: g, width: N, height: N }, opt); n++;
      const tag = `${vert ? 'V' : 'O'}${wd}@k${off ? '.5' : '.0'}`, st = R.lines.filter((L) => L.type === 'straight');
      if (st.length !== 1 || R.lines.length !== 1) { bad.push(`${tag}: ${R.lines.length} linii`); continue; }
      const L = st[0], mid = vert ? (L.seg.x1 + L.seg.x2) / 2 : (L.seg.y1 + L.seg.y2) / 2;
      const dAng = Math.min(Math.abs(L.angle - (vert ? 90 : 0)), Math.abs(L.angle - (vert ? 90 : 180)));
      const ink = L.thickness * (L.contrast || 1);
      if (L.length < 0.95 * LEN || Math.abs(mid - c) > 0.1 || dAng > 0.5 || Math.abs(ink - wd) > 0.3) bad.push(`${tag}: L=${L.length.toFixed(1)} Δ=${(mid - c).toFixed(2)} ∠${dAng.toFixed(2)}° cerneală ${ink.toFixed(2)}`);
    }
    check(!bad.length, `${name}: ${n - bad.length} din ${n} bare găsite întregi, centrate, drepte, cu cerneala corectă` + (bad.length ? ` — ratate: ${bad.join('; ')}` : ''));
  }
}
console.log(`  (secțiunea 4: ${ms(now() - T4)})`);
console.log(`\nTimp total: ${ms(now() - T0)}`);
console.log(failures ? `${failures} verificări au eșuat` : 'Toate verificările au trecut');
process.exitCode = failures ? 1 : 0;
