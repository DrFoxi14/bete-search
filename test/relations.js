/* Test pentru STRATUL 3 (relations.js): lines.js → inspect.js → relations.js pe o partitură la 0° și rotită la 19°.
   - graful de relații (legături cap–tijă, grindă–tijă, alterație–cap) rămâne echivalent la rotație;
   - lines.js și inspect.js nu sunt mutate: rezultatul lui lines.js e înghețat adânc, iar după relations.js
     rezultatul, masele lui inspect.js și imaginea sunt identice.
   Partitura sintetică e desenată ANALITIC la fiecare unghi (fără reeșantionare): un portativ cu armură (2 diezi),
   pătrimi, o doime goală, optimi și șaisprezecimi cu grinzi, diez / bemol / becar înaintea notelor, un acord și o
   secundă lipită (capete de o parte și de alta a tijei), bare de măsură.
     node test/relations.js
     REAL_IMG=cale/imagine.json [REAL_CROP='[x,y,w,h]'] node test/relations.js   (și pe o imagine reală)
*/
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const LD = require('../lines.js')();
const INS = require('../inspect.js')(LD);
const REL = require('../relations.js')();
const { Canvas } = require('./synth.js');

let fails = 0;
const check = (ok, msg) => { console.log((ok ? '  ✓ ' : '  ✗ ') + msg); if (!ok) fails++; };
const now = () => Number(process.hrtime.bigint()) / 1e6;
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, '..', f))).digest('hex');
function deepFreeze(o) { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); } return o; }

// ------------------------------------------------------------------ partitura sintetică
// sistemul muzical: x spre dreapta (timpul), y în jos; S = 10 px; linia din mijloc la y = 130; poz. p → y = 130 + 10·p
// al doilea portativ al sistemului: linia din mijloc la y = 260 (Y2)
const SP = 10, MID = 130, Y = (p) => MID + SP * p, MID2 = 260, Y2 = (p) => MID2 + SP * p;
function score(deg) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), W0 = 720, H0 = 350;
  const W = Math.ceil(W0 * Math.abs(c) + H0 * Math.abs(s)) + 2, H = Math.ceil(W0 * Math.abs(s) + H0 * Math.abs(c)) + 2;
  const CX = (W - 1) / 2, CY = (H - 1) / 2, ox = (W0 - 1) / 2, oy = (H0 - 1) / 2;
  const T = (x, y) => [CX + c * (x - ox) - s * (y - oy), CY + s * (x - ox) + c * (y - oy)];
  const back = (X, Yy) => { const dx = X - CX, dy = Yy - CY; return [ox + c * dx + s * dy, oy - s * dx + c * dy]; };
  const cv = new Canvas(W, H);
  const seg = (x1, y1, x2, y2, wd) => { const [a1, b1] = T(x1, y1), [a2, b2] = T(x2, y2); cv.seg(a1, b1, a2, b2, wd); };
  const bar = (x1, y1, x2, y2, wd) => { const [a1, b1] = T(x1, y1), [a2, b2] = T(x2, y2); cv.bar(a1, b1, a2, b2, wd); };
  const poly = (pts, wd) => cv.poly(pts.map(([x, y]) => T(x, y)), wd);
  // elipsă plină sau inel (cap gol), în sistemul muzical
  const ell = (cx, cy, A, B, ang, inner) => {
    const ca = Math.cos(ang), sa = Math.sin(ang), [X, Yc] = T(cx, cy), R = A + 2;
    const inE = (x, y, a2, b2, an) => { const u = x * Math.cos(an) + y * Math.sin(an), v = -x * Math.sin(an) + y * Math.cos(an); return (u / a2) ** 2 + (v / b2) ** 2 <= 1; };
    cv._fill(X - R, Yc - R, X + R, Yc + R, (x, y) => {
      const [mx, my] = back(x, y), dx = mx - cx, dy = my - cy;
      if (!inE(dx, dy, A, B, ang)) return false;
      return !inner || !inE(dx, dy, inner[0], inner[1], inner[2]);
    });
    return [ca, sa];
  };
  const TILT = -20 * Math.PI / 180, HA = 6.2, HB = 4.4, STEM = 1.2, BEAM = 4.6;
  // două portative într-un sistem: linia sistemului la început și o bară care le traversează pe amândouă (x = 250);
  // sus: bară dublă (x = 505) și finală (subțire + groasă, x = 700); jos: bare simple
  for (let k = -2; k <= 2; k++) { seg(20, Y(k), 700, Y(k), 1.1); seg(20, Y2(k), 700, Y2(k), 1.1); }
  for (const x of [20, 250]) seg(x, Y(-2), x, Y2(2), 1.6);
  seg(502, Y(-2), 502, Y(2), 1.6); seg(508, Y(-2), 508, Y(2), 1.6);
  seg(692, Y(-2), 692, Y(2), 1.6); bar(698, Y(-2), 698, Y(2), 5);
  for (const x of [505, 700]) seg(x, Y2(-2), x, Y2(2), 1.6);
  const head = (x, p, hollow) => ell(x, Y(p), HA, HB, TILT, hollow ? [4.6, 2.3, -35 * Math.PI / 180] : null);
  const stemUp = (x, p, len = 3.5) => { const sx = x + 5.6; seg(sx, Y(p) - 0.5, sx, Y(p) - len * SP, STEM); return [sx, Y(p) - len * SP]; };
  const stemDown = (x, p, len = 3.5) => { const sx = x - 5.6; seg(sx, Y(p) + 0.5, sx, Y(p) + len * SP, STEM); return [sx, Y(p) + len * SP]; };
  const sharp = (x, p) => {
    const y = Y(p);
    seg(x - 2.4, y - 12, x - 2.4, y + 14, 1.1); seg(x + 2.4, y - 14, x + 2.4, y + 12, 1.1);
    for (const yb of [y - 4.5, y + 4.5]) bar(x - 5, yb + 1.8, x + 5, yb - 1.8, 3.4);
  };
  const natural = (x, p) => {
    const y = Y(p);
    seg(x - 2.6, y - 14, x - 2.6, y + 5.5, 1.1); seg(x + 2.6, y - 5.5, x + 2.6, y + 14, 1.1);
    for (const yb of [y - 4, y + 4]) bar(x - 2.6, yb + 1.2, x + 2.6, yb - 1.2, 3.2);
  };
  const flat = (x, p) => {
    const y = Y(p);
    seg(x - 2, y - 22, x - 2, y + 5, 1.2);
    poly([[x - 2, y - 1.5], [x + 1, y - 4], [x + 4.5, y - 4], [x + 5.5, y - 1.5], [x + 3.5, y + 2], [x - 2, y + 5]], 2.2);
  };
  // armura: Fa♯, Do♯
  sharp(55, -2); sharp(70, -0.5);
  // 1. pătrime cu tija în sus
  head(100, 1); stemUp(100, 1);
  // 2. diez + doime goală cu tija în jos
  sharp(122, -1.5); head(140, -1.5, true); stemDown(140, -1.5);
  // 3. două optimi cu grindă (tijele în sus)
  head(175, 0.5); const t1 = stemUp(175, 0.5); head(205, 1.5); const t2 = stemUp(205, 1.5, 3.2);
  bar(t1[0] - 0.6, t1[1] + BEAM / 2, t2[0] + 0.6, t2[1] + BEAM / 2, BEAM);
  // 4. patru șaisprezecimi cu două grinzi (tijele în jos)
  // (tijele din mijloc se opresc pe grinda din afară, ca în notație)
  const ps = [-1, -0.5, 0, -1.5], xs = [275, 300, 325, 350], e0 = [xs[0] - 5.6, Y(ps[0]) + 3.8 * SP], e3 = [xs[3] - 5.6, Y(ps[3]) + 3.5 * SP];
  const bot = xs.map((x, k) => { head(x, ps[k]); const sx = x - 5.6, ey = e0[1] + (e3[1] - e0[1]) * (sx - e0[0]) / (e3[0] - e0[0]); return stemDown(x, ps[k], (ey - Y(ps[k])) / SP); });
  for (const off of [-BEAM / 2, -BEAM / 2 - 7.5]) bar(bot[0][0] - 0.6, bot[0][1] + off, bot[3][0] + 0.6, bot[3][1] + off, BEAM);
  // 5. bemol + pătrime (tija în sus); 6. becar + pătrime (tija în jos)
  flat(377, 0); head(395, 0); stemUp(395, 0);
  natural(420, 0.5); head(438, 0.5); stemDown(438, 0.5);
  // 7. acord (terță: poz. 2 și 1) cu tija în sus
  head(475, 2); head(475, 1); seg(475 + 5.6, Y(2) - 0.5, 475 + 5.6, Y(1) - 3.5 * SP, STEM);
  // 8. secundă lipită: tija în sus, capul de jos la stânga, cel de sus la dreapta
  head(540, 1); head(540 + 11.2, 0.5); seg(540 + 5.6, Y(1) - 0.5, 540 + 5.6, Y(0.5) - 3.5 * SP, STEM);
  // 9. două optimi cu tija în jos și grindă
  head(590, -1); const d1 = stemDown(590, -1); head(625, -2); const d2 = stemDown(625, -2, 3.3);
  bar(d1[0] - 0.6, d1[1] - BEAM / 2, d2[0] + 0.6, d2[1] - BEAM / 2, BEAM);
  // 10. pătrime cu tija în jos, pe aceeași înălțime ca optimea dinainte: LEGĂTURĂ DE PRELUNGIRE (tie) între ele,
  // bombată în sus (opus tijelor)
  head(665, -2); stemDown(665, -2);
  const arc = (x1, y1, x2, y2, h, wd) => { const pts = []; for (let k = 0; k <= 16; k++) { const t = k / 16; pts.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - 4 * h * t * (1 - t)]); } poly(pts, wd); };
  arc(625 + 2, Y(-2) - HB - 4.5, 665 - 2, Y(-2) - HB - 4.5, 5, 1.5);

  // ---- portativul de jos ----
  const ell2 = (x, p, A, B, ang, inner) => ell(x, Y2(p), A, B, ang, inner);
  const head2 = (x, p, hollow) => ell2(x, p, HA, HB, TILT, hollow ? [4.6, 2.3, -35 * Math.PI / 180] : null);
  const up2 = (x, p, len = 3.5) => { const sx = x + 5.6; seg(sx, Y2(p) - 0.5, sx, Y2(p) - len * SP, STEM); return [sx, Y2(p) - len * SP]; };
  const down2 = (x, p, len = 3.5) => { const sx = x - 5.6; seg(sx, Y2(p) + 0.5, sx, Y2(p) + len * SP, STEM); return [sx, Y2(p) + len * SP]; };
  const dot2 = (x, p) => { const [X, Yc] = T(x, Y2(p)); cv.disk(X, Yc, 1.9); };
  // steag: pornește din capătul liber, spre dreapta, și se întoarce spre capete (sg = +1 tija în sus, -1 în jos)
  const flag = ([sx, ey], sg) => poly([[sx, ey], [sx + 2.5, ey + sg * 5], [sx + 6.5, ey + sg * 10], [sx + 8, ey + sg * 16], [sx + 6.5, ey + sg * 22]], 2.4);
  // măsura 1: notă întreagă (spațiu), pauză întreagă (atârnată de linia a 4-a), pauză de doime (pe linia din mijloc)
  ell2(90, 0.5, 8, 5.4, 0, [4.2, 3.6, 55 * Math.PI / 180]);
  bar(144, Y2(-1) + 2.5, 156, Y2(-1) + 2.5, 5); bar(194, Y2(0) - 2.5, 206, Y2(0) - 2.5, 5);
  // măsura 2: pătrime cu punct (spațiu), doime cu punct (pe linie: punctul în spațiul de deasupra), pătrime cu două
  // puncte, pătrime cu staccato (punctul deasupra capului: nu e de prelungire)
  head2(290, 0.5); up2(290, 0.5); dot2(290 + HA + 6, 0.5);
  head2(340, -1, true); down2(340, -1); dot2(340 + HA + 6, -1.5);
  head2(390, 1.5); up2(390, 1.5); dot2(390 + HA + 6, 1.5); dot2(390 + HA + 12, 1.5);
  head2(440, -0.5); down2(440, -0.5); dot2(440, -1.6);
  // LEGATO (slur) de la pătrimea cu punct la pătrimea cu două puncte (înălțimi diferite), pe sub capete (tijele în sus)
  arc(290 + 2, Y2(0.5) + HB + 3.5, 390 - 2, Y2(1.5) + HB + 3.5, -9, 1.5);
  // măsura 3: optime (un steag, tija în sus), șaisprezecime (două steaguri, tija în jos), optime (tija în sus)
  head2(540, 1); const f1 = up2(540, 1); flag(f1, 1);
  head2(590, -1); const f2 = down2(590, -1, 4.2); flag(f2, -1); flag([f2[0], f2[1] - 8], -1); // (tija mai lungă: două steaguri)
  head2(650, 2); const f3 = up2(650, 2); flag(f3, 1);
  return { g: cv.render({ bg: 0.95, ink: 0.06, noise: 0.01, seed: 3 }), w: W, h: H, back };
}
// ce e desenat: sus 17 capete pe 15 tije, jos 7 capete cu tijă + o notă întreagă; grinzi: 1 (2 tije) + 2 (4 tije) +
// 1 (2 tije) = 12 legături; alterații: 2 în armură + diez, bemol, becar, fiecare cu capul lui; un sistem de 2 portative,
// câte 3 măsuri; bare: sus linia sistemului, simplă, dublă, finală, jos linia sistemului și 3 simple; steaguri pe 3 tije
// (1 + 2 + 1); puncte: 1 + 1 + 2 (staccato-ul nu); o notă întreagă; pauze: una de 4 timpi, una de 2; o legătură de
// prelungire (sus, între ultimele două note, aceeași înălțime) și un legato (jos, între note diferite)
const TRUTH = {
  heads: 25, stems: 22, headStem: 24, beamStem: 12, accidentals: 5, accidentalHead: 3, keySignature: 2,
  systems: 1, measures: 6, bars: 'dublă:1,finală:1,simplă:6', flagged: 3, flags: 4, dots: 4, wholeNotes: 1, rests: '2,4',
  ties: 1, slurs: 1,
};

// ------------------------------------------------------------------ rularea celor trei straturi
function pipeline(img) {
  const t0 = now(), image = { gray: img.g, width: img.w, height: img.h };
  const res = deepFreeze(LD.detect(image, {}));
  const t1 = now(), P = INS.prepare(image, res), masses0 = JSON.stringify(P.masses());
  const resJSON = JSON.stringify(res), gray0 = Float32Array.from(img.g);
  const t2 = now(), G = REL.build(res, P, { image });
  const t3 = now();
  const intact = JSON.stringify(res) === resJSON && JSON.stringify(P.masses()) === masses0 && img.g.every((v, i) => v === gray0[i]);
  return { res, P, G, intact, ms: [t1 - t0, t2 - t1, t3 - t2] };
}
const tally = (arr, f) => Object.entries(arr.reduce((m, x) => (m[f(x)] = (m[f(x)] || 0) + 1, m), {})).sort().map(([k, v]) => `${k}:${v}`).join(',');
const cnt = (G) => ({
  staves: G.staves.length, heads: G.heads.length, stems: G.stems.length, headStem: G.links.headStem.length, beamStem: G.links.beamStem.length,
  accidentals: G.accidentals.length, accidentalHead: G.links.accidentalHead.length, keySignature: G.accidentals.filter((a) => a.keySignature).length,
  systems: G.systems.length, measures: G.measures.length, bars: tally(G.bars, (b) => b.kind), flagged: G.stems.filter((s) => s.flagCount).length,
  flags: G.stems.reduce((n, s) => n + (s.flagCount || 0), 0), dots: G.dots.length, wholeNotes: G.wholeNotes.length, rests: G.rests.map((r) => r.beats).sort().join(','),
  durations: G.heads.map((h) => h.duration).sort((p, q) => p - q).join(','),
  ties: (G.ties || []).length, slurs: (G.slurs || []).length,
});
const fmtC = (c) => `capete ${c.heads}, tije ${c.stems}, cap–tijă ${c.headStem}, grindă–tijă ${c.beamStem}, alterații ${c.accidentals} (armură ${c.keySignature}), alterație–cap ${c.accidentalHead}`;
const fmtR = (c) => `sisteme ${c.systems}, măsuri ${c.measures}, bare {${c.bars}}, steaguri ${c.flags} pe ${c.flagged} tije, puncte ${c.dots}, note întregi ${c.wholeNotes}, pauze [${c.rests}]`;
const near = (a, b, tol) => Math.abs(a - b) <= tol;
// potrivirea tijelor: capetele tijei de la unghiul dat, aduse în sistemul imaginii de la 0°
function matchStems(G0, G1, map0, map1, S) {
  let same = 0, n = 0;
  for (const s1 of G1.stems) {
    const a1 = map1(s1.x1, s1.y1), b1 = map1(s1.x2, s1.y2);
    let best = null, bd = 0.6 * S;
    for (const s0 of G0.stems) {
      const a0 = map0(s0.x1, s0.y1), b0 = map0(s0.x2, s0.y2);
      const d = Math.min(Math.hypot(a0[0] - a1[0], a0[1] - a1[1]) + Math.hypot(b0[0] - b1[0], b0[1] - b1[1]), Math.hypot(a0[0] - b1[0], a0[1] - b1[1]) + Math.hypot(b0[0] - a1[0], b0[1] - a1[1])) / 2;
      if (d < bd) { bd = d; best = s0; }
    }
    n++;
    if (best && best.heads.length === s1.heads.length && best.beamCount === s1.beamCount && (best.flagCount || 0) === (s1.flagCount || 0) && best.dir === s1.dir && best.accidentals.length === s1.accidentals.length) same++;
  }
  return { same, n };
}

if (require.main !== module) { module.exports = { score, pipeline, TRUTH }; return; }
// ------------------------------------------------------------------ 1. partitura sintetică
console.log('\n[1] partitura sintetică: 0° și 19°');
const shaBefore = { lines: sha('lines.js'), inspect: sha('inspect.js') };
const A0 = score(0), R0 = pipeline(A0), c0 = cnt(R0.G);
console.log(`  0°: ${A0.w}×${A0.h} · lines.js ${R0.ms[0].toFixed(0)} ms, inspect.js ${R0.ms[1].toFixed(0)} ms, relations.js ${R0.ms[2].toFixed(0)} ms`);
console.log(`      ${c0.staves} portativ, S = ${R0.G.frame.S.toFixed(2)} px, θ = ${R0.G.frame.thetaStaff.toFixed(2)}° (sens ${R0.G.frame.orientation}) · ${fmtC(c0)}`);
console.log(`      ${fmtR(c0)}`);
check(c0.staves === 2 && near(R0.G.frame.S, SP, 0.05 * SP), '0°: două portative, pasul S = 10 px (± 5%)');
check(near(((R0.G.frame.thetaStaff % 360) + 360) % 360, 0, 1) || near(R0.G.frame.thetaStaff, 360, 1), '0°: θ portativ ≈ 0° (spre dreapta, ales din conținut)');
for (const k of ['headStem', 'beamStem', 'accidentalHead', 'keySignature']) check(near(c0[k], TRUTH[k], Math.max(1, 0.1 * TRUTH[k])), `0°: ${k} = ${c0[k]} (desenat: ${TRUTH[k]})`);
for (const k of ['systems', 'measures', 'bars', 'flagged', 'flags', 'dots', 'wholeNotes', 'rests', 'ties', 'slurs']) check(c0[k] === TRUTH[k], `0°: ${k} = ${c0[k]} (desenat: ${TRUTH[k]})`);
{ // legătura și legato-ul: între capetele potrivite
  const G = R0.G, H = (id) => G.heads[id], t = G.ties[0], s = G.slurs[0];
  check(t && t.fromHead !== null && t.toHead !== null && H(t.fromHead).pos === H(t.toHead).pos && H(t.toHead).u > H(t.fromHead).u && t.bulge === 'sus', '0°: legătura de prelungire leagă două capete consecutive de aceeași înălțime, bombată opus tijelor');
  check(s && s.fromHead !== null && s.toHead !== null && H(s.fromHead).pos !== H(s.toHead).pos, '0°: legato-ul leagă două capete de înălțimi diferite');
  // contractul pentru Stratul 4: încredere pe obiecte, cerneala neexplicată, suma duratelor, semnalele, pe măsură
  const objs = [...G.heads, ...G.stems, ...G.beams, ...G.accidentals, ...G.ties, ...G.slurs, ...G.dots, ...G.rests];
  check(objs.every((x) => typeof x.confidence === 'number' && x.confidence > 0 && x.confidence < 1), `0°: toate cele ${objs.length} obiecte au încredere în (0, 1)`);
  check(G.measures.every((m) => m.unclaimed && Array.isArray(m.unclaimed.lines) && Array.isArray(m.unclaimed.masses) && m.beatSum && typeof m.beatSum.total === 'number' && Array.isArray(m.signals)), '0°: fiecare măsură are cerneala neexplicată, suma duratelor și semnalele');
  const top = G.measures.filter((m) => m.staff === G.measures[0].staff).sort((a, b) => a.u0 - b.u0).slice(0, 2).map((m) => m.beatSum.total);
  check(top.length === 2 && top.every((v) => Math.abs(v - 4) < 1e-6), `0°: primele două măsuri de sus însumează câte 4 pătrimi (obținut ${top.join(', ')})`);
}
const kinds = (G) => G.accidentals.filter((a) => !a.keySignature).map((a) => a.kind).sort().join(',');
check(kinds(R0.G) === 'becar,bemol,diez', `0°: alterațiile din fața notelor: ${kinds(R0.G) || '–'} (desenat: becar, bemol, diez)`);
check(R0.intact, '0°: rezultatul lines.js, masele inspect.js și imaginea sunt identice după relations.js');

const A1 = score(19), R1 = pipeline(A1), c1 = cnt(R1.G);
console.log(`  19°: ${A1.w}×${A1.h} · lines.js ${R1.ms[0].toFixed(0)} ms, inspect.js ${R1.ms[1].toFixed(0)} ms, relations.js ${R1.ms[2].toFixed(0)} ms`);
console.log(`      ${c1.staves} portativ, S = ${R1.G.frame.S.toFixed(2)} px, θ = ${R1.G.frame.thetaStaff.toFixed(2)}° (sens ${R1.G.frame.orientation}) · ${fmtC(c1)}`);
const dTh = ((R1.G.frame.thetaStaff - R0.G.frame.thetaStaff) % 360 + 360) % 360;
check(near(dTh, 19, 1), `19°: θ portativ s-a rotit cu ${dTh.toFixed(2)}° (± 1° de 19°)`);
check(near(R1.G.frame.S / R0.G.frame.S, 1, 0.03), `19°: pasul S ×${(R1.G.frame.S / R0.G.frame.S).toFixed(3)} (± 3%)`);
for (const k of ['headStem', 'beamStem', 'accidentalHead']) check(near(c1[k], c0[k], Math.max(1, 0.1 * c0[k])), `19°: ${k} ${c0[k]} → ${c1[k]} (± max(1, 10%))`);
check(kinds(R1.G) === kinds(R0.G) && c1.keySignature === c0.keySignature, `19°: aceleași alterații (${kinds(R1.G) || '–'}; armură ${c1.keySignature})`);
console.log(`      ${fmtR(c1)}`);
for (const k of ['systems', 'measures', 'bars', 'flagged', 'flags', 'dots', 'wholeNotes', 'rests', 'ties', 'slurs']) check(c1[k] === c0[k], `19°: ${k} ${c0[k]} → ${c1[k]}`);
check(c1.durations === c0.durations, '19°: aceleași durate ale capetelor (cu puncte, steaguri, grinzi)');
const m = matchStems(R0.G, R1.G, (x, y) => A0.back(x, y), (x, y) => A1.back(x, y), SP);
check(m.n > 0 && m.same >= 0.9 * Math.max(m.n, R0.G.stems.length), `19°: ${m.same} din ${m.n} tije au aceleași capete, grinzi, sens și alterații ca la 0° (≥ 90%)`);
check(R1.intact, '19°: rezultatul lines.js, masele inspect.js și imaginea sunt identice după relations.js');
const shaAfter = { lines: sha('lines.js'), inspect: sha('inspect.js') };
check(shaAfter.lines === shaBefore.lines && shaAfter.inspect === shaBefore.inspect, 'lines.js și inspect.js (fișierele) neatinse');

// ------------------------------------------------------------------ 2. imagine reală (opțional)
console.log('\n[2] imagine reală');
const p = process.env.REAL_IMG;
if (!p || !fs.existsSync(p)) console.log('  (lipsește REAL_IMG — sărit)');
else {
  const D = JSON.parse(fs.readFileSync(p)), [x0, y0, cw, ch] = JSON.parse(process.env.REAL_CROP || '[40,1490,1200,260]');
  const g = new Float32Array(cw * ch);
  for (let yy = 0; yy < ch; yy++) for (let xx = 0; xx < cw; xx++) g[yy * cw + xx] = D.g[(y0 + yy) * D.w + x0 + xx] / 255;
  const rot = (deg) => { // rotire cu supra-eșantionare 3×3, ca în test/invariance.js
    const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), W = Math.ceil(Math.abs(cw * c) + Math.abs(ch * s)), H = Math.ceil(Math.abs(cw * s) + Math.abs(ch * c));
    const cx = (cw - 1) / 2, cy = (ch - 1) / 2, CX = (W - 1) / 2, CY = (H - 1) / 2, out = new Float32Array(W * H);
    const bil = (x, y) => { if (x < 0 || y < 0 || x > cw - 1 || y > ch - 1) return 1; const xa = Math.floor(x), ya = Math.floor(y), xb = Math.min(cw - 1, xa + 1), yb = Math.min(ch - 1, ya + 1), fx = x - xa, fy = y - ya; return (g[ya * cw + xa] * (1 - fx) + g[ya * cw + xb] * fx) * (1 - fy) + (g[yb * cw + xa] * (1 - fx) + g[yb * cw + xb] * fx) * fy; };
    for (let Yy = 0; Yy < H; Yy++) for (let X = 0; X < W; X++) { let v = 0; for (let b = 0; b < 3; b++) for (let q = 0; q < 3; q++) { const dx = X - CX + (q - 1) / 3, dy = Yy - CY + (b - 1) / 3; v += bil(cx + c * dx + s * dy, cy - s * dx + c * dy); } out[Yy * W + X] = v / 9; }
    return { g: out, w: W, h: H, back: (X, Yy) => { const dx = X - CX, dy = Yy - CY; return [cx + c * dx + s * dy, cy - s * dx + c * dy]; } };
  };
  const B0 = { g, w: cw, h: ch, back: (x, y) => [x, y] }, Q0 = pipeline(B0), q0 = cnt(Q0.G);
  console.log(`  ${path.basename(p)} [${[x0, y0, cw, ch].join(',')}] 0°: relations.js ${Q0.ms[2].toFixed(0)} ms · ${q0.staves} portative, S = ${Q0.G.frame.S.toFixed(2)} px · ${fmtC(q0)}`);
  console.log(`      ${fmtR(q0)}`);
  const B1 = rot(19), Q1 = pipeline(B1), q1 = cnt(Q1.G);
  console.log(`  19°: relations.js ${Q1.ms[2].toFixed(0)} ms · ${q1.staves} portative, S = ${Q1.G.frame.S.toFixed(2)} px, Δθ = ${(((Q1.G.frame.thetaStaff - Q0.G.frame.thetaStaff) % 360 + 360) % 360).toFixed(2)}° · ${fmtC(q1)}`);
  console.log(`      ${fmtR(q1)}`);
  // (pe imaginea reeșantionată, lines.js poate pierde o bară deschisă la culoare: măsurile ± max(1, 10%))
  check(q1.systems === q0.systems && near(q1.measures, q0.measures, Math.max(1, 0.1 * q0.measures)), `real 19°: aceleași sisteme (${q0.systems} → ${q1.systems}), măsuri ${q0.measures} → ${q1.measures} (± max(1, 10%))`);
  for (const k of ['flags', 'dots']) check(near(q1[k], q0[k], Math.max(2, 0.15 * q0[k])), `real 19°: ${k} ${q0[k]} → ${q1[k]} (± max(2, 15%))`);
  check(q1.staves === q0.staves && near(Q1.G.frame.S / Q0.G.frame.S, 1, 0.03), 'real 19°: aceleași portative, S ± 3%');
  for (const k of ['headStem', 'beamStem', 'accidentalHead']) check(near(q1[k], q0[k], Math.max(2, 0.15 * q0[k])), `real 19°: ${k} ${q0[k]} → ${q1[k]} (± max(2, 15%))`);
  const mr = matchStems(Q0.G, Q1.G, (x, y) => [x, y], (x, y) => B1.back(x, y), Q0.G.frame.S);
  check(mr.same >= 0.8 * Math.max(mr.n, Q0.G.stems.length), `real 19°: ${mr.same} din ${mr.n} tije identice ca la 0° (≥ 80%)`);
  check(Q0.intact && Q1.intact, 'real: lines.js și inspect.js nemutate de relations.js');
}

console.log(fails ? `\n${fails} verificări au eșuat` : '\nToate verificările au trecut');
process.exitCode = fails ? 1 : 0;
