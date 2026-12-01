// Teste numerice: precizie sub-pixel, grosime, unghi, clasificare, goluri.
// Rulare: node test/run.js  [--png]  (cu --png scrie suprapuneri în test/out/)
'use strict';
const path = require('path');
const fs = require('fs');
const LD = require('../lines.js')();
const INS = require('../inspect.js')(LD); // inspecția 2D (mase, capete), separată de extractorul de linii
const { Canvas, toRGBA, overlayPNG, distSeg } = require('./synth.js');

const PNG = process.argv.includes('--png');
const OUT = path.join(__dirname, 'out');
if (PNG) fs.mkdirSync(OUT, { recursive: true });

let failures = 0;
function check(cond, msg) { if (!cond) { failures++; console.log('  ✗ ' + msg); } else console.log('  ✓ ' + msg); }

function run(name, cv, opts, renderOpts) {
  const gray = cv.render(renderOpts);
  const img = toRGBA(gray, cv.w, cv.h);
  const res = LD.detect(img, Object.assign({}, opts));
  if (PNG) overlayPNG(path.join(OUT, name + '.png'), gray, cv.w, cv.h, res.lines, 2);
  console.log(`\n[${name}] ${res.lines.length} linii · ${res.stats.points} puncte · detecție ${res.stats.msDetect} ms · grupare ${res.stats.msGroup} ms`);
  return res;
}

// potrivește linii detectate cu segmente adevărate
function matchSeg(res, s) {
  const tol = s.w / 2 + 2;
  return res.lines.filter((L) => {
    const inside = L.points.filter(([x, y]) => distSeg(x, y, s.x1, s.y1, s.x2, s.y2) <= tol).length;
    return inside >= 0.8 * L.points.length;
  });
}
function perpErr(L, s) { // eroare medie a centrului (fără capete)
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1, Ls = Math.hypot(dx, dy), ux = dx / Ls, uy = dy / Ls;
  const errs = [];
  for (const [x, y] of L.points) {
    const t = (x - s.x1) * ux + (y - s.y1) * uy;
    if (t < s.w + 3 || t > Ls - s.w - 3) continue;
    errs.push(Math.abs(-(x - s.x1) * uy + (y - s.y1) * ux));
  }
  return errs.length ? errs.reduce((a, b) => a + b, 0) / errs.length : NaN;
}
function trueAngle(s) { return ((Math.atan2(-(s.y2 - s.y1), s.x2 - s.x1) * 180 / Math.PI) % 180 + 180) % 180; }
function angDiff(a, b) { const d = Math.abs(a - b) % 180; return Math.min(d, 180 - d); }

// ---------------------------------------------------------------- 1. drepte
{
  const widths = [0.5, 1, 1.7, 3, 5, 8, 13];
  const angles = [0, 8, 30, 45, 61, 90, 117, 152];
  const cell = 110, cv = new Canvas(angles.length * cell, widths.length * cell);
  widths.forEach((wd, r) => angles.forEach((a, c) => {
    const cx = c * cell + cell / 2 + 0.37 * ((r * 7 + c * 3) % 5) / 5, cy = r * cell + cell / 2 + 0.29 * ((r * 3 + c * 5) % 7) / 7;
    const L = 80, ux = Math.cos(a * Math.PI / 180), uy = -Math.sin(a * Math.PI / 180);
    cv.bar(cx - ux * L / 2, cy - uy * L / 2, cx + ux * L / 2, cy + uy * L / 2, wd);
  }));
  const res = run('drepte', cv, { commonInk: true });
  let worstC = 0, worstW = 0, worstA = 0, missing = 0, split = 0, curved = 0;
  const rows = [];
  for (const s of cv.shapes) {
    const m = matchSeg(res, s);
    if (!m.length) { missing++; rows.push(`w=${s.w} ${trueAngle(s).toFixed(0)}°: LIPSĂ`); continue; }
    if (m.length > 1) split++;
    const L = m.sort((a, b) => b.length - a.length)[0];
    if (L.type !== 'straight') curved++;
    const ce = perpErr(L, s), we = Math.abs(L.thickness - s.w), ae = angDiff(L.angle, trueAngle(s));
    worstC = Math.max(worstC, ce); worstW = Math.max(worstW, we / Math.max(1, s.w)); worstA = Math.max(worstA, ae);
    rows.push(`w=${s.w.toString().padEnd(4)} ${trueAngle(s).toFixed(0).padStart(3)}°  centru ±${ce.toFixed(3)}px  grosime ${L.thickness.toFixed(2)} (adev. ${s.w})  unghi ${L.angle.toFixed(2)}°  bucăți ${m.length} ${L.type}`);
  }
  rows.forEach((r) => console.log('   ' + r));
  const extra = res.lines.filter((L) => !cv.shapes.some((s) => matchSeg({ lines: [L] }, s).length)).length;
  check(missing === 0, `toate cele ${cv.shapes.length} drepte găsite (lipsă: ${missing})`);
  check(split === 0, `fiecare dreaptă într-o singură bucată (fragmentate: ${split})`);
  check(curved === 0, `toate clasificate „dreaptă” (greșit: ${curved})`);
  check(extra === 0, `fără linii false (în plus: ${extra})`);
  check(worstC < 0.15, `eroare centru maximă < 0.15 px (obținut ${worstC.toFixed(3)})`);
  check(worstA < 0.5, `eroare unghi maximă < 0.5° (obținut ${worstA.toFixed(3)}°)`);
  check(worstW < 0.25, `eroare relativă grosime < 25% (obținut ${(worstW * 100).toFixed(1)}%)`);
}

// ---------------------------------------------------------------- 2. curbe vs drepte
{
  const cv = new Canvas(520, 300);
  cv.circle(90, 90, 55, 2, 'cerc');
  const sine = []; for (let x = 180; x <= 500; x += 2) sine.push([x, 80 + 30 * Math.sin((x - 180) / 32)]);
  cv.poly(sine, 2.5, 'sinus');
  cv.seg(30, 220, 490, 250, 2, 'dreapta-lunga');
  const arc = []; for (let a = 200; a <= 340; a += 2) arc.push([260 + 120 * Math.cos(a * Math.PI / 180), 330 + 120 * Math.sin(a * Math.PI / 180)]);
  cv.poly(arc, 3, 'arc');
  const res = run('curbe', cv, {});
  res.lines.forEach((L) => console.log(`   #${L.id} ${L.type} L=${L.length.toFixed(1)} închisă=${L.closed} ${L.circle ? 'R=' + L.circle.r.toFixed(2) : ''}`));
  const curves = res.lines.filter((L) => L.type === 'curve'), straights = res.lines.filter((L) => L.type === 'straight');
  check(curves.length === 3, `3 curbe (cerc, sinus, arc) — obținut ${curves.length}`);
  check(straights.length === 1, `1 dreaptă — obținut ${straights.length}`);
  const circ = curves.find((L) => L.closed);
  check(!!circ && circ.circle && Math.abs(circ.circle.r - 55) < 0.2, `cercul e închis, R≈55 (obținut ${circ && circ.circle ? circ.circle.r.toFixed(3) : '-'})`);
}

// ---------------------------------------------------------------- 3. goluri: întreruptă, punctată
{
  const cv = new Canvas(520, 260);
  cv.dashed(20, 40, 500, 40, 2, 10, 6, 'intrerupta');
  cv.dashed(20, 80, 500, 120, 1.5, 6, 5, 'intrerupta-oblica');
  cv.dotted(20, 170, 500, 170, 1.8, 9, 'punctata');
  cv.dotted(30, 240, 480, 200, 1.4, 7, 'punctata-oblica');
  const res = run('goluri', cv, {});
  res.lines.forEach((L) => console.log(`   #${L.id} ${L.type} L=${L.length.toFixed(1)} goluri=${L.gaps} puncte-izolate=${L.tokens} unghi=${L.angle.toFixed(2)}`));
  for (const s of cv.shapes) {
    const m = matchSeg(res, s);
    const L = m[0];
    const cover = L ? L.length / Math.hypot(s.x2 - s.x1, s.y2 - s.y1) : 0;
    check(m.length === 1 && cover > 0.9 && L.type === 'straight', `${s.tag}: o singură dreaptă, acoperire ${(cover * 100).toFixed(0)}% (bucăți ${m.length})`);
  }
}

// ---------------------------------------------------------------- 4. intersecții + dreptunghi
{
  const cv = new Canvas(420, 300);
  cv.seg(20, 30, 200, 270, 2, 'x1'); cv.seg(20, 270, 200, 30, 2, 'x2');
  cv.seg(10, 150, 210, 150, 1.5, 'x3');
  cv.poly([[250, 40], [400, 40], [400, 260], [250, 260], [250, 40]], 3, 'dreptunghi');
  const res = run('intersectii', cv, {});
  res.lines.forEach((L) => console.log(`   #${L.id} ${L.type} L=${L.length.toFixed(1)} goluri=${L.gaps} unghi=${L.angle.toFixed(2)}`));
  for (const s of cv.shapes.slice(0, 3)) {
    const m = matchSeg(res, s);
    const cover = m[0] ? m[0].length / Math.hypot(s.x2 - s.x1, s.y2 - s.y1) : 0;
    check(m.length === 1 && cover > 0.9, `${s.tag}: trece prin intersecție ca o singură linie (bucăți ${m.length}, acoperire ${(cover * 100).toFixed(0)}%)`);
  }
  const rect = res.lines.filter((L) => L.points.every(([x]) => x > 230));
  check(rect.length === 4 && rect.every((L) => L.type === 'straight'), `dreptunghiul → 4 drepte (obținut ${rect.length}: ${rect.map((L) => L.type).join(',')})`);
}

// ---------------------------------------------------------------- 5. zgomot + linii luminoase
{
  const cv = new Canvas(400, 300);
  cv.seg(20, 30, 380, 60, 1.2); cv.seg(30, 280, 370, 120, 4); cv.circle(200, 170, 60, 2);
  const res = run('zgomot', cv, { polarity: 'auto' }, { bg: 0.15, ink: 0.85, noise: 0.06, seed: 7 });
  res.lines.forEach((L) => console.log(`   #${L.id} ${L.type} ${L.polarity} L=${L.length.toFixed(1)} grosime=${L.thickness.toFixed(2)}`));
  check(res.stats.polarity === 'light', `polaritate auto = linii luminoase (obținut ${res.stats.polarity})`);
  check(res.lines.length === 3, `3 linii în zgomot puternic (obținut ${res.lines.length})`);
}

// ---------------------------------------------------------------- 6. margini
{
  const cv = new Canvas(300, 200);
  cv.disk(150, 100, 60);
  const res = run('margini', cv, { mode: 'edges' });
  res.lines.forEach((L) => console.log(`   #${L.id} ${L.type} L=${L.length.toFixed(1)} închisă=${L.closed} ${L.circle ? 'R=' + L.circle.r.toFixed(3) : ''}`));
  check(res.lines.length === 1 && res.lines[0].closed && res.lines[0].circle && Math.abs(res.lines[0].circle.r - 60) < 0.15,
    `conturul discului: o curbă închisă, R≈60 (obținut ${res.lines.length} linii, R=${res.lines[0] && res.lines[0].circle ? res.lines[0].circle.r.toFixed(3) : '-'})`);
}

// ---------------------------------------------------------------- 7. linie gri slabă care traversează linii negre
// (caz real: o linie gri subțire într-o grilă de linii negre se rupea lângă fiecare linie neagră)
{
  const W = 200, H = 170, ss = 8, img = new Float32Array(W * H).fill(1);
  const paint = (inside, ink) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let c = 0;
      for (let b = 0; b < ss; b++) for (let a = 0; a < ss; a++) if (inside(x - 0.5 + (a + 0.5) / ss, y - 0.5 + (b + 0.5) / ss)) c++;
      c /= ss * ss; if (c) img[y * W + x] = img[y * W + x] * (1 - c) + ink * c;
    }
  };
  for (const y0 of [20, 42, 86, 108, 130, 152]) paint((x, y) => Math.abs(y - y0) <= 1.6, 0.12);
  paint((x, y) => Math.abs(y - 64.3) <= 1.5, 0.8);
  paint((x, y) => Math.abs(x - 80.4) <= 1.5, 0.8);
  const res = LD.detect(toRGBA(img, W, H), {});
  if (PNG) overlayPNG(path.join(OUT, 'grila.png'), img, W, H, res.lines, 3);
  const vert = res.lines.filter((L) => L.points.every(([x]) => Math.abs(x - 80.4) < 3));
  const span = vert.length ? Math.max(...vert[0].points.map((p) => p[1])) - Math.min(...vert[0].points.map((p) => p[1])) : 0;
  console.log(`\n[grila] ${res.lines.length} linii`);
  check(vert.length === 1 && span > 160 && vert[0].gaps === 0, `linia gri verticală traversează toată grila, fără goluri (bucăți ${vert.length}, lungime ${span.toFixed(0)}, goluri ${vert[0] ? vert[0].gaps : '-'})`);
  const hor = res.lines.filter((L) => L.points.every(([, y]) => Math.abs(y - 64.3) < 3));
  check(hor.length === 1 && hor[0].type === 'straight' && hor[0].maxDev < 0.6, `linia gri orizontală: o singură dreaptă, fără cârlige (max 0.6 px, doar în intersecție) (abatere ${hor[0] ? hor[0].maxDev.toFixed(3) : '-'} px)`);
}

// ---------------------------------------------------------------- 8. portativ: linii prin obiecte lipite, tije de bemol
{
  const W = 260, H = 100, ss = 8, img = new Float32Array(W * H).fill(1);
  const paint = (inside, ink) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let c = 0;
      for (let b = 0; b < ss; b++) for (let a = 0; a < ss; a++) if (inside(x - 0.5 + (a + 0.5) / ss, y - 0.5 + (b + 0.5) / ss)) c++;
      c /= ss * ss; if (c) img[y * W + x] = Math.min(img[y * W + x], img[y * W + x] * (1 - c) + ink * c);
    }
  };
  const staffY = [30.3, 40.1, 49.9, 59.7, 69.5];
  staffY.forEach((y0) => paint((x, y) => x >= 10 && x <= 250 && Math.abs(y - y0) <= 0.7, 0.3));
  paint((x, y) => Math.abs(x - 180.3) <= 0.8 && y >= 30.3 && y <= 69.5, 0.1);
  for (const [fx, fy] of [[60.4, 22], [80.2, 31.5]]) { // bemoli
    paint((x, y) => Math.abs(x - fx) <= 0.8 && y >= fy && y <= fy + 24, 0.08);
    paint((x, y) => { const r = Math.hypot((x - fx - 3.2) / 3.6, (y - fy - 20) / 3.2); return x >= fx && r <= 1 && r >= 0.55; }, 0.08);
  }
  paint((x, y) => x >= 120 && x <= 128 && y >= 40.1 && y <= 44.5, 0.05); // pauză neagră lipită de linia 2
  const res = LD.detect(toRGBA(img, W, H), {});
  if (PNG) overlayPNG(path.join(OUT, 'portativ.png'), img, W, H, res.lines, 3);
  console.log(`\n[portativ] ${res.lines.length} linii`);
  const onY = (y0) => res.lines.filter((L) => L.points.every(([, y]) => Math.abs(y - y0) < 1.5));
  const l2 = onY(40.1);
  // (abaterea maximă permisă e unde burta bemolului atinge linia; pauza nu mai trage linia după ea)
  const atRest = l2[0] ? Math.max(0, ...l2[0].points.filter(([x]) => x > 116 && x < 132).map(([, y]) => Math.abs(y - 40.1))) : 9;
  check(l2.length === 1 && l2[0].type === 'straight' && atRest < 0.25 && l2[0].maxDev < 0.6, `linia 2 trece drept pe sub pauză (bucăți ${l2.length}, abatere la pauză ${atRest.toFixed(2)} px)`);
  check(staffY.every((y0) => onY(y0).length === 1), 'fiecare linie a portativului e o singură linie');
  for (const fx of [60.4, 80.2]) {
    const st = res.lines.filter((L) => L.type === 'straight' && L.points.every(([x]) => Math.abs(x - fx) < 1.5) && Math.abs(L.angle - 90) < 3);
    check(st.length === 1 && st[0].length > 14, `tija bemolului de la x=${fx} e o dreaptă verticală, cel puțin partea nelipită de burtă (L=${st[0] ? st[0].length.toFixed(1) : "-"})`);
  }
}

// ---------------------------------------------------------------- 9. lungimea exactă a trăsăturilor scurte și groase
{
  let worst = 0;
  for (const [wd, L] of [[1, 40], [3, 10], [4, 10], [3, 20], [8, 40], [13, 80]]) {
    const cv = new Canvas(140, 80); cv.bar(20.3, 40.2, 20.3 + L * Math.cos(0.3), 40.2 - L * Math.sin(0.3), wd);
    const r = LD.detect(toRGBA(cv.render(), 140, 80), {});
    const best = r.lines.sort((a, b) => b.length - a.length)[0];
    worst = Math.max(worst, best ? Math.abs(L - best.length) : 99);
  }
  console.log('\n[lungimi]');
  check(worst < 0.5, `lungimea barelor (grosimi 1–13 px, lungimi 10–80 px) e exactă la ±0.5 px (eroare maximă ${worst.toFixed(2)} px)`);
}

// ---------------------------------------------------------------- 10. diez cu barele pe liniile portativului (a doua trecere)
{
  const W = 80, H = 70, ss = 8, img = new Float32Array(W * H).fill(1);
  const paint = (inside, ink) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let c = 0;
      for (let b = 0; b < ss; b++) for (let a = 0; a < ss; a++) if (inside(x - 0.5 + (a + 0.5) / ss, y - 0.5 + (b + 0.5) / ss)) c++;
      c /= ss * ss; if (c) img[y * W + x] = Math.min(img[y * W + x], img[y * W + x] * (1 - c) + ink * c);
    }
  };
  [15.3, 25.1, 34.9, 44.7, 54.5].forEach((y0) => paint((x, y) => Math.abs(y - y0) <= 0.85, 0.25));
  for (const sx of [33.4, 39.6]) paint((x, y) => Math.abs(x - sx) <= 0.8 && y >= 18 && y <= 47, 0.1); // tije
  const tg = Math.tan(16 * Math.PI / 180);
  for (const cy of [25.1, 34.9]) paint((x, y) => x >= 30 && x <= 43 && Math.abs((y - cy) + (x - 36.5) * tg) <= 2.1, 0.08); // bare pe linii
  const res = LD.detect(toRGBA(img, W, H), {});
  if (PNG) overlayPNG(path.join(OUT, 'diez.png'), img, W, H, res.lines, 6);
  const bars = res.lines.filter((L) => L.type === 'straight' && L.angle > 8 && L.angle < 26 && L.thickness > 2.8);
  const stems = res.lines.filter((L) => L.type === 'straight' && Math.abs(L.angle - 90) < 4 && L.length > 25);
  console.log(`\n[diez] ${res.lines.length} linii`);
  check(stems.length === 2, `ambele tije ale diezului, întregi (obținut ${stems.length})`);
  check(bars.length === 2, `ambele bare groase, deși stau chiar pe liniile portativului (obținut ${bars.length}: ${bars.map((L) => L.angle.toFixed(1) + '°').join(', ')})`);
}

// ---------------------------------------------------------------- 11. litere: „A” mic și gros (trăsături lipite) și „A” cu serife (schelet)
{
  const cv = new Canvas(60, 30);
  cv.poly([[3.0, 13.0], [7.0, 1.6], [11.0, 13.0]], 2.7); // picioarele unui „A” de ~9×12 px, groase de 2.7 px
  cv.seg(4.6, 9.3, 9.4, 9.3, 1.7);                     // bara, lipită de picioare
  cv.poly([[22, 26], [30, 3], [38, 26]], 1.8);         // „A” mai mare
  cv.seg(25, 18, 35, 18, 1.4);
  cv.seg(19.5, 26, 24.5, 26, 1.2); cv.seg(35.5, 26, 40.5, 26, 1.2); // serife
  const img = cv.render();
  const res = LD.detect(toRGBA(img, cv.w, cv.h), {});
  if (PNG) overlayPNG(path.join(OUT, 'litere.png'), img, cv.w, cv.h, res.lines, 10);
  const mid = (L) => { const p = L.points; let x = 0, y = 0; for (const q of p) { x += q[0]; y += q[1]; } return [x / p.length, y / p.length]; };
  const inBox = (L, x0, y0, x1, y1) => { const [x, y] = mid(L); return x >= x0 && x <= x1 && y >= y0 && y <= y1; };
  const horiz = (L) => L.angle < 15 || L.angle > 165;
  const smallL = res.lines.filter((L) => inBox(L, 0, 0, 14, 15) && L.angle > 55 && L.angle < 85 && L.length > 11);
  const smallR = res.lines.filter((L) => inBox(L, 0, 0, 14, 15) && L.angle > 95 && L.angle < 125 && L.length > 11);
  const smallBar = res.lines.filter((L) => inBox(L, 4, 7, 10, 11) && horiz(L) && L.length >= 3);
  const serifs = res.lines.filter((L) => horiz(L) && L.length >= 4 && inBox(L, 17, 24, 43, 28));
  console.log(`\n[litere] ${res.lines.length} linii (${res.lines.filter((L) => L.skeleton).length} din schelet)`);
  check(smallL.length === 1 && smallR.length === 1, `„A” mic și gros: ambele picioare întregi (obținut ${smallL.length} + ${smallR.length})`);
  check(smallBar.length === 1, `„A” mic și gros: bara din mijloc, deși e lipită de picioare (obținut ${smallBar.length})`);
  check(serifs.length === 2, `„A” cu serife: ambele serife (obținut ${serifs.length})`);
}

// ---------------------------------------------------------------- 12. pete: capete de note și puncte, raportate separat
{
  const cv = new Canvas(120, 50);
  for (const y0 of [10, 20, 30, 40]) cv.seg(2, y0, 118, y0, 1.3);           // portativ
  const heads = [[30, 25.2], [60, 30], [90, 15]];
  for (const [x, y] of heads) {                                               // capete de note pline, înclinate, cu tijă
    cv._fill(x - 6, y - 6, x + 6, y + 6, (px, py) => { const c = Math.cos(0.6), s = Math.sin(0.6), u = (px - x) * c + (py - y) * s, v = -(px - x) * s + (py - y) * c; return (u / 5.2) ** 2 + (v / 3.6) ** 2 <= 1; });
    cv.seg(x + 4.4, y - 2, x + 4.4, y - 22, 1.3);
  }
  cv.disk(41, 25, 1.9);                                                       // punct de prelungire (în spațiu)
  const img = cv.render(), image = toRGBA(img, cv.w, cv.h);
  const res = LD.detect(image, {}), ins = INS.inspect(image, res);
  const ctr = (M) => (M.ellipse ? [M.ellipse.cx, M.ellipse.cy] : [M.x, M.y]);
  const near = (x, y, r) => ins.masses.filter((M) => Math.hypot(ctr(M)[0] - x, ctr(M)[1] - y) <= r);
  const okHeads = heads.filter(([x, y]) => { const b = near(x, y, 1); return b.length === 1 && b[0].ellipse && Math.abs(b[0].ellipse.a - 5.2) < 1 && Math.abs(b[0].ellipse.b - 3.6) < 0.8; }).length;
  console.log(`\n[mase] ${ins.masses.length} mase (inspect.js), ${res.lines.length} linii`);
  check(okHeads === 3, `capetele de note: 3 mase cu centrul elipsei la ±1 px și semiaxele ~5.2 × 3.6 px (obținut ${okHeads})`);
  check(near(41, 25, 1).length === 1, 'punctul de prelungire e o masă');
  check(ins.masses.length === 4, `nicio altă masă (portativul, tijele sunt linii) (obținut ${ins.masses.length})`);
  check(res.lines.filter((L) => L.type === 'straight' && L.length > 100).length === 4, 'liniile portativului rămân linii');
}

// ---------------------------------------------------------------- 13. „do”: linia suplimentară scurtă care trece prin capul notei
{
  const cv = new Canvas(70, 50);
  for (const y0 of [6, 16, 26, 36]) cv.seg(2, y0, 68, y0, 1.3);              // portativul (ultima linie la y = 36)
  const hx = 30, hy = 45.6;                                                   // capul „do”-ului, sub portativ
  cv.seg(hx - 9, 45.3, hx + 9.5, 45.3, 1.3);                                  // linia suplimentară: iese ~3 px de o parte și de alta
  cv._fill(hx - 7, hy - 6, hx + 7, hy + 6, (px, py) => { const c = Math.cos(0.5), s = Math.sin(0.5), u = (px - hx) * c + (py - hy) * s, v = -(px - hx) * s + (py - hy) * c; return (u / 6) ** 2 + (v / 4.2) ** 2 <= 1; });
  cv.seg(hx + 5.5, hy - 2.5, hx + 5.5, hy - 30, 1.3);                         // tija
  const img = cv.render(), image = toRGBA(img, cv.w, cv.h);
  const res = LD.detect(image, {}), ins = INS.inspect(image, res);
  if (PNG) overlayPNG(path.join(OUT, 'do.png'), img, cv.w, cv.h, res.lines, 8);
  const ledger = res.lines.filter((L) => L.type === 'straight' && (L.angle < 5 || L.angle > 175) && Math.abs(L.seg.y1 - 45.3) < 0.8 && L.length > 14 && L.length < 22);
  console.log(`\n[do] ${res.lines.length} linii, ${ins.masses.length} mase`);
  check(ins.masses.filter((M) => Math.hypot(M.x - hx, M.y - hy) < 1.2).length === 1, 'capul notei e o masă');
  check(ledger.length === 1, `linia suplimentară prin cap, întreagă (~18.5 px) (obținut ${ledger.map((L) => L.length.toFixed(1)).join(', ') || 'nimic'})`);
}

// ---------------------------------------------------------------- 14. acord de terță, doime, pauză de optime
{
  const cv = new Canvas(110, 56);
  for (const y0 of [8, 18, 28, 38, 48]) cv.seg(2, y0, 108, y0, 1.3);
  const ell = (x0, y0, a, b, th, hole) => cv._fill(x0 - a - 1, y0 - a - 1, x0 + a + 1, y0 + a + 1, (px, py) => {
    const c = Math.cos(th), s = Math.sin(th), u = (px - x0) * c + (py - y0) * s, v = -(px - x0) * s + (py - y0) * c;
    if ((u / a) ** 2 + (v / b) ** 2 > 1) return false;
    if (!hole) return true;
    const c2 = Math.cos(hole[2]), s2 = Math.sin(hole[2]), u2 = (px - x0) * c2 + (py - y0) * s2, v2 = -(px - x0) * s2 + (py - y0) * c2;
    return (u2 / hole[0]) ** 2 + (v2 / hole[1]) ** 2 > 1;
  });
  ell(20, 23, 6, 4.2, -0.45); ell(20, 33, 6, 4.2, -0.45);                  // acord de terță: capete lipite
  cv.seg(25.5, 21, 25.5, 2, 1.3);
  ell(55, 23, 6.2, 4.3, -0.4, [4.6, 1.6, -0.75]);                          // doime: cap gol, între două linii
  cv.seg(60.6, 21, 60.6, 2, 1.3);
  cv.disk(86, 20.5, 2.4); cv.poly([[88, 22.3], [90.5, 22.6], [93, 20.5]], 1.0); cv.seg(93, 20.5, 88.5, 40, 1.4); // pauză de optime
  const img = cv.render(), image = toRGBA(img, cv.w, cv.h);
  const res = LD.detect(image, {}), ins = INS.inspect(image, res);
  if (PNG) overlayPNG(path.join(OUT, 'acord-doime-pauza.png'), img, cv.w, cv.h, res.lines, 8);
  const near = (x, y, r) => ins.masses.filter((M) => Math.hypot(M.x - x, M.y - y) <= r);
  console.log(`\n[acord, doime, pauză] ${res.lines.length} linii, ${ins.masses.length} mase`);
  check(near(20, 23, 1.5).length === 1 && near(20, 33, 1.5).length === 1, 'acordul de terță: două mase, nu una (capetele lipite se despart la talie)');
  check(!res.lines.some((L) => L.points.filter(([x, y]) => Math.hypot(x - 20, y - 28) < 9).length > 0.8 * L.points.length && L.length > 4), 'nicio linie trasă prin interiorul celor două capete');
  // (forma 2D a capului e treaba inspecției locale: o masă GOALĂ, cu elipsa exterioară potrivită cartezian)
  const hollowAt = (x, y) => INS.inspectRegion(image, res, x, y, 9).filter((M) => M.hollow && M.ellipse && Math.hypot(M.ellipse.cx - x, M.ellipse.cy - y) < 1.5);
  const hn = hollowAt(55, 23);
  check(hn.length === 1 && Math.abs(hn[0].ellipse.a - 6.2) < 0.8 && Math.abs(hn[0].ellipse.b - 4.3) < 0.8,
    `doimea: capul gol e o singură masă goală, elipsa ~6.2 × 4.3 (obținut ${hn.map((M) => M.ellipse.a.toFixed(2) + ' × ' + M.ellipse.b.toFixed(2)).join(', ') || 'nimic'})`);
  check(near(86, 20.5, 1).length === 1, 'pauza de optime: bila ei e o masă');
}

// ---------------------------------------------------------------- 15. acord de doimi pe linie, grindă pe portativ
{
  const cv = new Canvas(120, 60);
  for (const y0 of [8, 18, 28, 38, 48]) cv.seg(2, y0, 118, y0, 1.3);
  const ell = (x0, y0, a, b, th, hole) => cv._fill(x0 - a - 1, y0 - a - 1, x0 + a + 1, y0 + a + 1, (px, py) => {
    const c = Math.cos(th), s = Math.sin(th), u = (px - x0) * c + (py - y0) * s, v = -(px - x0) * s + (py - y0) * c;
    if ((u / a) ** 2 + (v / b) ** 2 > 1) return false;
    const c2 = Math.cos(hole[2]), s2 = Math.sin(hole[2]), u2 = (px - x0) * c2 + (py - y0) * s2, v2 = -(px - x0) * s2 + (py - y0) * c2;
    return (u2 / hole[0]) ** 2 + (v2 / hole[1]) ** 2 > 1;
  });
  for (const y0 of [18, 28, 38]) ell(25, y0, 6.2, 4.7, -0.4, [4.5, 1.9, -0.7]); // acord: trei doimi lipite, fiecare PE o linie
  ell(55, 28, 6.2, 4.7, -0.4, [4.5, 1.9, -0.7]);                           // doime singură, pe linia y = 28
  cv.seg(30.6, 16, 30.6, 0, 1.3); cv.seg(60.6, 26, 60.6, 2, 1.3);
  cv.seg(80, 38.3, 106, 34.6, 4);                                           // grindă care stă la stânga pe linia y = 38
  cv.seg(80, 38, 80, 56, 1.3); cv.seg(106, 35, 106, 56, 1.3);
  const img = cv.render(), image = toRGBA(img, cv.w, cv.h);
  const res = LD.detect(image, {});
  if (PNG) overlayPNG(path.join(OUT, 'acord-doimi-grinda.png'), img, cv.w, cv.h, res.lines, 8);
  console.log(`\n[acord de doimi, grindă pe portativ] ${res.lines.length} linii`);
  const ringAt = (x, y) => INS.inspectRegion(image, res, x, y, 9).filter((M) => M.hollow && M.ellipse && Math.hypot(M.ellipse.cx - x, M.ellipse.cy - y) < 1.5).length;
  check(ringAt(55, 28) === 1, `doimea tăiată de linia portativului e o masă goală (obținut ${ringAt(55, 28)})`);
  const rings = [[25, 18], [25, 28], [25, 38]].map(([x, y]) => ringAt(x, y));
  check(rings.every((n) => n === 1), `acordul de trei doimi lipite: trei mase goale, despărțite (obținut ${rings.join(', ')})`);
  const beam = res.lines.filter((L) => L.type === 'straight' && L.thickness > 3 && Math.abs(L.angle - 8.1) < 3 && L.length > 22);
  check(beam.length === 1, `grinda e o linie groasă separată, nu topită în portativ (obținut ${beam.map((L) => L.length.toFixed(1) + '/' + L.thickness.toFixed(1)).join(', ') || 'nimic'})`);
  check(res.lines.filter((L) => L.type === 'straight' && L.length > 100).length === 5, 'liniile portativului rămân 5 linii întregi');
}

// ---------------------------------------------------------------- 16. punct lipit de cap, ciot de grindă pe portativ
{
  const cv = new Canvas(90, 56);
  for (const y0 of [8, 18, 28, 38, 48]) cv.seg(2, y0, 88, y0, 1.3);
  const head = (x0, y0) => cv._fill(x0 - 7, y0 - 7, x0 + 7, y0 + 7, (px, py) => { const c = Math.cos(0.5), s = Math.sin(0.5), u = (px - x0) * c + (py - y0) * s, v = -(px - x0) * s + (py - y0) * c; return (u / 6) ** 2 + (v / 4.2) ** 2 <= 1; });
  head(20, 33); cv.seg(25.5, 31, 25.5, 4, 1.3);                              // notă cu tija în sus
  cv.disk(28.2, 30.6, 1.9);                                                   // punctul, lipit de cap și de tijă
  head(60, 43); cv.seg(65.5, 41, 65.5, 6, 1.3); cv.seg(65.5, 6.6, 85, 6.6, 3.6); // notă cu grindă sus
  cv.seg(57, 17.4, 65.5, 17.4, 3.4);                                         // ciot de șaisprezecime pus pe linia y = 18
  const img = cv.render(), image = toRGBA(img, cv.w, cv.h);
  const res = LD.detect(image, {}), ins = INS.inspect(image, res);
  if (PNG) overlayPNG(path.join(OUT, 'punct-ciot.png'), img, cv.w, cv.h, res.lines, 8);
  console.log(`\n[punct lipit, ciot pe portativ] ${res.lines.length} linii, ${ins.masses.length} mase`);
  const ctr = (M) => (M.ellipse ? [M.ellipse.cx, M.ellipse.cy] : [M.x, M.y]);
  check(ins.masses.some((M) => Math.hypot(ctr(M)[0] - 28.2, ctr(M)[1] - 30.6) < 1 && M.area < 20), `punctul lipit de cap și de tijă e o masă mică, despărțită la talie (obținut ${ins.masses.map((M) => ctr(M).map((v) => v.toFixed(1)).join(',')).join(' ')})`);
  // (ciotul desenat are capete rotunde de 1.7 px: cu ele se întinde pe ~14 px)
  const stub = res.lines.filter((L) => L.type === 'straight' && L.thickness > 2.5 && Math.abs(L.seg.y1 - 17.4) < 1.2 && L.length > 5 && L.length < 14);
  check(stub.length === 1, `ciotul de grindă de pe portativ e o linie groasă separată (obținut ${stub.map((L) => L.length.toFixed(1) + '/' + L.thickness.toFixed(1)).join(', ') || 'nimic'})`);
  check(res.lines.filter((L) => L.type === 'straight' && L.length > 70).length === 5, 'liniile portativului rămân 5 linii întregi');
}

console.log(failures ? `\n${failures} verificări au eșuat` : '\nToate verificările au trecut');
process.exitCode = failures ? 1 : 0;
