/* ===========================================================================
   bete-search · inspect.js
   ---------------------------------------------------------------------------
   Inspecție LOCALĂ 2D, SEPARATĂ de extractorul de linii (lines.js).

   lines.js găsește doar structuri 1D (linii drepte, curbe, închise, întrerupte).
   Modulul acesta primește imaginea și rezultatul lui lines.js STRICT PENTRU CITIRE
   (nu modifică, nu taie, nu șterge nicio linie — testul automat verifică asta pe
   obiecte înghețate) și răspunde la întrebări locale, pur geometrice:
     • cerneala REZIDUALĂ (neexplicată de nicio linie) formează MASE: unde sunt,
       centrul lor sub-pixel, aria, elipsa potrivită (ajustare carteziană
       Halir–Flusser / Fitzgibbon), dacă sunt pline sau goale (găuri închise);
     • la CAPETELE fiecărei linii deschise: e lipită o masă? o curbă închisă?
     • inspectRegion(x, y, r): aceeași analiză, doar într-un disc dat.

   Nu știe nimic despre domeniu (note, litere, piese): nu are șabloane, nu are
   dimensiuni „tipice”, nu presupune orientări. Toate pragurile sunt rapoarte
   (fracții de arie, raport talie / rază) sau podele de eșantionare (PX).
   =========================================================================== */
function InspectFactory(LD) {
  'use strict';
  if (!LD && typeof LineDetectorFactory !== 'undefined') LD = LineDetectorFactory(); // eslint-disable-line no-undef
  const { PX, percentile, inkModel, estimateNoise } = LD.helpers;
  const U = (t) => (t > PX ? t : PX);
  const DEG = Math.PI / 180;

  const DEFAULTS = {
    contrast: 0.08,   // contrastul minim al cernelii (ca în lines.js)
    waist: 0.75,      // o masă se desparte unde „talia” (distanța până la hârtie) scade sub waist × vârful părții mai mici
    hollowFrac: 0.1,  // „goală”: găurile închise de masă au cel puțin această fracție din aria cuprinsă de contur
    minMinor: 2,      // axa mică (din momente) ≥ atâtea eșantioane: sub ea e o așchie de margine, nu o masă 2D
    attach: 1.5,      // un capăt atinge o masă dacă distanța ≤ grosimea liniei / 2 + attach eșantioane
    endRadius: 4,     // discul inspectat la capătul unei linii pornește de la endRadius × grosimea ei (și crește cât trebuie)
    coreFrac: 0.45,   // „centru gol”: miezul = până la coreFrac din semiaxe …
    rimFrac: 0.7,     // … coroana = de la rimFrac din semiaxe până la contur
    centerEmpty: 0.5, // centerEmpty = densitatea cernelii în miez ≤ atât × densitatea din coroană
  };

  // ------------------------------------------------------------------
  // Algebră mică
  // ------------------------------------------------------------------
  function inv3(M) {
    const [a, b, c] = M[0], [d, e, f] = M[1], [g, h, i] = M[2];
    const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
    const det = a * A + b * B + c * C;
    if (!(Math.abs(det) > 1e-300)) return null;
    return [
      [A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
      [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
      [C / det, -(a * h - b * g) / det, (a * e - b * d) / det],
    ];
  }
  const mul3 = (X, Y) => X.map((r) => [0, 1, 2].map((j) => r[0] * Y[0][j] + r[1] * Y[1][j] + r[2] * Y[2][j]));
  const tr3 = (X) => [0, 1, 2].map((j) => [X[0][j], X[1][j], X[2][j]]);
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  // rădăcinile reale ale lui λ³ + p2·λ² + p1·λ + p0
  function cubicRoots(p2, p1, p0) {
    const q = (3 * p1 - p2 * p2) / 9, r = (9 * p2 * p1 - 27 * p0 - 2 * p2 * p2 * p2) / 54, D = q * q * q + r * r, sh = -p2 / 3;
    if (D > 0) { const s = Math.cbrt(r + Math.sqrt(D)), t = Math.cbrt(r - Math.sqrt(D)); return [sh + s + t]; }
    if (q === 0) return [sh];
    const th = Math.acos(Math.max(-1, Math.min(1, r / Math.sqrt(-q * q * q)))), m = 2 * Math.sqrt(-q);
    return [sh + m * Math.cos(th / 3), sh + m * Math.cos((th + 2 * Math.PI) / 3), sh + m * Math.cos((th + 4 * Math.PI) / 3)];
  }
  function nullVec(M) { // vectorul nul al unei matrice 3×3 singulare (cel mai bine condiționat produs vectorial)
    const c = [cross(M[0], M[1]), cross(M[0], M[2]), cross(M[1], M[2])];
    let best = c[0], bn = 0;
    for (const v of c) { const n = Math.hypot(v[0], v[1], v[2]); if (n > bn) { bn = n; best = v; } }
    return bn > 0 ? best.map((x) => x / bn) : null;
  }

  // ------------------------------------------------------------------
  // ELIPSĂ: ajustare directă, CARTEZIANĂ, prin cele mai mici pătrate cu constrângerea 4AC − B² = 1
  // (Fitzgibbon, Pilu, Fisher 1999), în forma stabilă numeric a lui Halír & Flusser (1998):
  //   A·x² + B·xy + C·y² + D·x + E·y + F = 0, pe coordonate centrate și normalizate.
  // Robust: se reface de două ori fără punctele cu distanța Sampson peste 3·MAD.
  // ------------------------------------------------------------------
  function conicToEllipse(A, B, C, D, E, F) {
    const den = B * B - 4 * A * C;
    if (!(den < 0)) return null;
    const xc = (2 * C * D - B * E) / den, yc = (2 * A * E - B * D) / den;
    const F0 = A * xc * xc + B * xc * yc + C * yc * yc + D * xc + E * yc + F;
    const tr = A + C, rt = Math.hypot(A - C, B), l1 = (tr + rt) / 2, l2 = (tr - rt) / 2;
    const q1 = -F0 / l1, q2 = -F0 / l2;
    if (!(q1 > 0 && q2 > 0)) return null;
    const r1 = Math.sqrt(q1), r2 = Math.sqrt(q2);
    // axa mare: valoarea proprie mai mică în modul
    const lm = Math.abs(l1) < Math.abs(l2) ? l1 : l2, a = Math.max(r1, r2), b = Math.min(r1, r2);
    let vx = B / 2, vy = lm - A;
    if (Math.abs(vx) + Math.abs(vy) < 1e-12) { vx = lm - C; vy = B / 2; }
    if (Math.abs(vx) + Math.abs(vy) < 1e-12) { vx = 1; vy = 0; }
    return { cx: xc, cy: yc, a, b, theta: Math.atan2(vy, vx) };
  }
  function fitEllipseOnce(pts) {
    const n = pts.length; if (n < 6) return null;
    let mx = 0, my = 0; for (const [x, y] of pts) { mx += x; my += y; } mx /= n; my /= n;
    let s = 0; for (const [x, y] of pts) s += (x - mx) ** 2 + (y - my) ** 2;
    s = Math.sqrt(s / n); if (!(s > 0)) return null;
    const S1 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], S2 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], S3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (const [X, Y] of pts) {
      const x = (X - mx) / s, y = (Y - my) / s, d1 = [x * x, x * y, y * y], d2 = [x, y, 1];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { S1[i][j] += d1[i] * d1[j]; S2[i][j] += d1[i] * d2[j]; S3[i][j] += d2[i] * d2[j]; }
    }
    const S3i = inv3(S3); if (!S3i) return null;
    const T = mul3(S3i, tr3(S2)).map((r) => r.map((v) => -v));
    const S2T = mul3(S2, T);
    const M = S1.map((r, i) => r.map((v, j) => v + S2T[i][j]));
    const Mp = [M[2].map((v) => v / 2), M[1].map((v) => -v), M[0].map((v) => v / 2)]; // C1⁻¹·M
    const tr = Mp[0][0] + Mp[1][1] + Mp[2][2];
    const m2 = Mp[0][0] * Mp[1][1] - Mp[0][1] * Mp[1][0] + Mp[0][0] * Mp[2][2] - Mp[0][2] * Mp[2][0] + Mp[1][1] * Mp[2][2] - Mp[1][2] * Mp[2][1];
    const det = Mp[0][0] * (Mp[1][1] * Mp[2][2] - Mp[1][2] * Mp[2][1]) - Mp[0][1] * (Mp[1][0] * Mp[2][2] - Mp[1][2] * Mp[2][0]) + Mp[0][2] * (Mp[1][0] * Mp[2][1] - Mp[1][1] * Mp[2][0]);
    let a1 = null, bestCond = 0;
    for (const lam of cubicRoots(-tr, m2, -det)) {
      const v = nullVec(Mp.map((r, i) => r.map((x, j) => x - (i === j ? lam : 0))));
      if (!v) continue;
      const cond = 4 * v[0] * v[2] - v[1] * v[1];
      if (cond > bestCond) { bestCond = cond; a1 = v; }
    }
    if (!a1) return null;
    const a2 = T.map((r) => r[0] * a1[0] + r[1] * a1[1] + r[2] * a1[2]);
    const e = conicToEllipse(a1[0], a1[1], a1[2], a2[0], a2[1], a2[2]);
    if (!e) return null;
    const conic = [a1[0], a1[1], a1[2], a2[0], a2[1], a2[2]];
    // distanța Sampson (în coordonatele imaginii)
    const dist = ([X, Y]) => {
      const x = (X - mx) / s, y = (Y - my) / s, [A, B, C, D, E] = conic;
      const q = A * x * x + B * x * y + C * y * y + D * x + E * y + conic[5];
      const gx = 2 * A * x + B * y + D, gy = B * x + 2 * C * y + E, g = Math.hypot(gx, gy);
      return g > 0 ? Math.abs(q) / g * s : Infinity;
    };
    return { cx: mx + s * e.cx, cy: my + s * e.cy, a: s * e.a, b: s * e.b, theta: e.theta, dist };
  }
  function fitEllipse(points) {
    let pts = points.slice(), f = fitEllipseOnce(pts);
    for (let it = 0; it < 2 && f; it++) {
      const d = pts.map(f.dist), mad = 1.4826 * percentile(d, 0.5), lim = Math.max(3 * mad, 0.5 * PX);
      const keep = pts.filter((_, k) => d[k] <= lim);
      if (keep.length === pts.length || keep.length < 6) break;
      const g = fitEllipseOnce(keep); if (!g) break;
      pts = keep; f = g;
    }
    if (!f) return null;
    const d = pts.map(f.dist);
    const ang = ((-f.theta / DEG) % 180 + 180) % 180; // grade, cu y în sus (ca la liniile din lines.js)
    return { cx: f.cx, cy: f.cy, a: f.a, b: f.b, angle: ang, rms: Math.sqrt(d.reduce((u, v) => u + v * v, 0) / d.length), used: pts.length, total: points.length };
  }

  // ------------------------------------------------------------------
  // Contextul: modelul cernelii (hârtie locală, cerneală, mască, distanța până la hârtie) și un index spațial al
  // segmentelor liniilor (pentru hărțile locale „explicat de o linie”). Imaginea și liniile doar se citesc.
  // ------------------------------------------------------------------
  function grayOf(image) { return image.gray ? image.gray : LD.toGray(image.data, image.width, image.height); }
  function makeContext(image, result, opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    const w = image.width, h = image.height, gray = grayOf(image), lines = (result && result.lines) || [];
    const pol = result && result.stats && result.stats.polarity === 'light' ? -1 : 1;
    const noise = estimateNoise(gray, w, h, { pol, contrast: o.contrast });
    const ths = lines.map((L) => L.thickness || 0).filter((t) => t > 0);
    // plăcile pentru nivelul local al hârtiei: 4% din latura mică, dar mai mari decât trăsăturile cele mai groase
    const tile = Math.max(8 * PX, Math.round(0.04 * Math.min(w, h)), Math.round(2.5 * (ths.length ? percentile(ths, 0.95) : 0)));
    const model = inkModel(gray, w, h, noise, pol, { tile });
    // segmentele fiecărei linii (fără golurile albe), cu raza benzii pe care o explică
    const segs = [], GC = 32, grid = new Map();
    lines.forEach((L, li) => {
      const p = L.points || [], r = (L.thickness || 0) / 2 + 0.5 * PX, t = U(L.thickness || 0);
      const add = (a, b) => {
        const k = segs.length; segs.push([li, a[0], a[1], b[0], b[1], r, t]);
        for (let cy = Math.floor((Math.min(a[1], b[1]) - r) / GC); cy <= Math.floor((Math.max(a[1], b[1]) + r) / GC); cy++)
          for (let cx = Math.floor((Math.min(a[0], b[0]) - r) / GC); cx <= Math.floor((Math.max(a[0], b[0]) + r) / GC); cx++) {
            const key = cx + ',' + cy; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(k);
          }
      };
      for (let k = 1; k < p.length; k++) if (!(L.gapFlags && L.gapFlags[k])) add(p[k - 1], p[k]);
      if (L.closed && p.length > 2) add(p[p.length - 1], p[0]);
    });
    return { o, w, h, gray, model, lines, segs, grid, GC };
  }
  // harta „explicat” într-o fereastră: grosimea liniei (dintre cele acceptate de `use`) care acoperă fiecare pixel
  function covIn(ctx, box, use) {
    const { segs, grid, GC } = ctx, { x0, y0, x1, y1 } = box, bw = x1 - x0 + 1, bh = y1 - y0 + 1, cov = new Float32Array(bw * bh);
    const seen = new Set();
    for (let cy = Math.floor(y0 / GC); cy <= Math.floor(y1 / GC); cy++) for (let cx = Math.floor(x0 / GC); cx <= Math.floor(x1 / GC); cx++) {
      for (const k of ctx.grid.get(cx + ',' + cy) || []) {
        if (seen.has(k)) continue; seen.add(k);
        const [li, ax, ay, bx, by, r, t] = segs[k];
        if (!use(li)) continue;
        const sx0 = Math.max(x0, Math.floor(Math.min(ax, bx) - r)), sx1 = Math.min(x1, Math.ceil(Math.max(ax, bx) + r));
        const sy0 = Math.max(y0, Math.floor(Math.min(ay, by) - r)), sy1 = Math.min(y1, Math.ceil(Math.max(ay, by) + r));
        for (let y = sy0; y <= sy1; y++) for (let x = sx0; x <= sx1; x++) {
          const j = (y - y0) * bw + x - x0;
          if (cov[j] < t && LD.helpers.distToSeg(x, y, ax, ay, bx, by) <= r) cov[j] = t;
        }
      }
    }
    return cov;
  }

  // ------------------------------------------------------------------
  // MASE într-o fereastră: componente conexe ale cernelii NEEXPLICATE (de liniile din `cov`). O linie care
  // traversează o masă nu o rupe: drumul poate trece peste pixelii unei linii cât grosimea ei (+ 2 eșantioane),
  // nu mai mult — două mase de pe aceeași linie, mai departe una de alta, rămân separate. Apoi fiecare componentă
  // se desparte la „talii” (vezi splitAtWaists).
  // ------------------------------------------------------------------
  function massesIn(ctx, box, cov, disc) {
    const { w, model } = ctx;
    if (!model) return [];
    const { W, m, dt, inkAt } = model, { x0, y0, x1, y1 } = box, bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const inB = (x, y) => x >= x0 && y >= y0 && x <= x1 && y <= y1 && (!disc || (disc.inside ? disc.inside(x, y) : (x - disc.x) ** 2 + (y - disc.y) ** 2 <= disc.r * disc.r));
    const inkXY = (x, y) => m[(y + 1) * W + x + 1] === 1;
    const ink = (i) => inkXY(i % w, (i / w) | 0);
    const dtOf = (i) => dt[(((i / w) | 0) + 1) * W + (i % w) + 1];
    const covAt = (x, y) => cov[(y - y0) * bw + x - x0];
    const comp = new Int32Array(bw * bh).fill(-1), budget = new Float32Array(bw * bh).fill(-1);
    const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
    const comps = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const j0 = (y - y0) * bw + x - x0;
      if (comp[j0] >= 0 || !inB(x, y) || !inkXY(x, y) || covAt(x, y) > 0) continue;
      const id = comps.length, pix = [], touched = [];
      const qx = [x], qy = [y], qb = [Infinity]; comp[j0] = id;
      while (qx.length) {
        const ax = qx.pop(), ay = qy.pop(), ba = qb.pop();
        if (ba === Infinity) pix.push(ay * w + ax);
        for (const [dx, dy, st] of NB) {
          const bx = ax + dx, by = ay + dy;
          if (!inB(bx, by) || !inkXY(bx, by)) continue;
          const j = (by - y0) * bw + bx - x0, c = cov[j];
          if (!(c > 0)) { if (comp[j] < 0) { comp[j] = id; qx.push(bx); qy.push(by); qb.push(Infinity); } continue; }
          // pixel explicat de o linie: se poate traversa cât grosimea ei + 2 eșantioane
          const nb = (ba === Infinity ? c + 2 * PX : ba) - st;
          if (nb < 0 || nb <= budget[j]) continue;
          if (budget[j] < 0) touched.push(j);
          budget[j] = nb; qx.push(bx); qy.push(by); qb.push(nb);
        }
      }
      for (const j of touched) budget[j] = -1;
      comps.push(pix);
    }
    // grosimea celei mai groase linii explicate din fereastră: cât de departe de masă pot fi zidurile ei
    let cMax = 0; for (let j = 0; j < cov.length; j++) if (cov[j] > cMax) cMax = cov[j];
    const explained = (i) => { const x = i % w, y = (i / w) | 0; return x >= x0 && y >= y0 && x <= x1 && y <= y1 && covAt(x, y) > 0; };
    const masses = [];
    for (const pix of comps) {
      for (const part of splitAtWaists(ctx, withEnclosed(ctx, pix, ink, covAt, box, cMax), dtOf)) {
        const d = describe(ctx, part, ink, dtOf, inkAt, explained);
        if (d) masses.push(d);
      }
    }
    return masses;
  }

  // Pixelii explicați de linii aflați ÎN INTERIORUL masei (în înfășurătoarea convexă a pixelilor ei neexplicați)
  // fac parte din masă: o masă tăiată de o linie își păstrează aria întreagă.
  function withEnclosed(ctx, pix, ink, covAt, box, cMax) {
    const { w } = ctx;
    if (pix.length < 3) { const r = pix.slice(); r.wall = []; return r; }
    const P = pix.map((i) => [i % w, (i / w) | 0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], hi = [];
    for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let k = P.length - 1; k >= 0; k--) { const p = P[k]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    const hull = lo.slice(0, -1).concat(hi.slice(0, -1));
    if (hull.length < 3) { const r = pix.slice(); r.wall = []; return r; }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of hull) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    x0 = Math.max(x0, box.x0); y0 = Math.max(y0, box.y0); x1 = Math.min(x1, box.x1); y1 = Math.min(y1, box.y1);
    const inside = (x, y) => { for (let k = 0; k < hull.length; k++) if (cr(hull[k], hull[(k + 1) % hull.length], [x, y]) < -1e-9) return false; return true; };
    const out = pix.slice(), wall = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * w + x; if (covAt(x, y) > 0 && ink(i) && inside(x, y)) out.push(i); }
    // ZIDURI: cerneala unei linii care trece lipită de masă (toată banda ei: la ≤ grosimea ei + 1 eșantion de
    // înfășurătoare) închide găurile masei, chiar dacă nu face parte din ea (un inel așezat între două linii)
    const dHull = (x, y) => {
      if (inside(x, y)) return 0;
      let d = Infinity;
      for (let k = 0; k < hull.length; k++) { const a = hull[k], b = hull[(k + 1) % hull.length]; d = Math.min(d, LD.helpers.distToSeg(x, y, a[0], a[1], b[0], b[1])); }
      return d;
    };
    // (cutia de căutare: cât banda celei mai groase linii explicate din fereastră + 1 eșantion, ca la condiția de mai jos)
    const mg = Math.ceil((cMax || 0) + PX);
    const ex0 = Math.max(box.x0, x0 - mg), ey0 = Math.max(box.y0, y0 - mg), ex1 = Math.min(box.x1, x1 + mg), ey1 = Math.min(box.y1, y1 + mg);
    for (let y = ey0; y <= ey1; y++) for (let x = ex0; x <= ex1; x++) {
      const i = y * w + x, c = covAt(x, y);
      if (c > 0 && ink(i) && !inside(x, y) && dHull(x, y) <= c + PX) wall.push(i);
    }
    out.wall = wall;
    return out;
  }

  // Un zid mai subțire de un eșantion apare ca pixel acoperit PARȚIAL (sub pragul măștii, 1/2): pentru găuri, un pixel
  // acoperit măcar un sfert, lipit de masă, tot închide gaura.
  function faintWall(x, y, isOwn, inkAt) {
    if (inkAt(x, y) < 0.25) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && isOwn(x + dx, y + dy)) return true;
    return false;
  }

  // Despărțirea la TALII: inundare de la vârfurile transformatei distanței în jos; două bazine care se întâlnesc la
  // nivelul d se unesc doar dacă d ≥ waist × vârful mai mic (altfel între ele e o gâtuire: două mase care se ating).
  // Apoi: două părți care se ating în DOUĂ locuri separate închid o gaură între ele — sunt un inel, nu două mase.
  function splitAtWaists(ctx, pix, dtOf) {
    const { o, w } = ctx;
    const idx = new Map(); pix.forEach((i, k) => idx.set(i, k));
    const wallSet = new Set(pix.wall || []);
    const order = pix.map((_, k) => k).sort((a, b) => dtOf(pix[b]) - dtOf(pix[a]));
    const lab = new Int32Array(pix.length).fill(-1), parent = [], peak = [];
    const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
    const nbs = (i) => { const x = i % w, y = (i / w) | 0, out = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const kk = idx.get((y + dy) * w + x + dx); if (kk !== undefined) out.push(kk); } return out; };
    for (const k of order) {
      const i = pix[k], d = dtOf(i), roots = new Set();
      let up = -1, upD = -Infinity; // vecinul cel mai „sus” (cea mai mare distanță până la hârtie): urcarea cea mai abruptă
      for (const kk of nbs(i)) if (lab[kk] >= 0) { roots.add(find(lab[kk])); const dd = dtOf(pix[kk]); if (dd > upD) { upD = dd; up = kk; } }
      if (!roots.size) { const r = parent.length; parent.push(r); peak.push(d); lab[k] = r; continue; }
      const r0 = find(lab[up]);
      for (const r of roots) if (r !== r0 && d >= o.waist * Math.min(peak[r0], peak[r])) { parent[r] = r0; peak[r0] = Math.max(peak[r0], peak[r]); }
      lab[k] = find(r0);
    }
    // INELELE: părțile care înconjoară împreună o gaură închisă se reunesc (altfel talia ar rupe un inel în arce
    // la porțiunile lui subțiri). Contează doar o gaură care ar face inelul „gol” după aceeași regulă ca la
    // descriere (hollowFrac): un buzunar de un pixel între două mase lipite nu le transformă într-un inel.
    {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const i of pix) { const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      x0--; y0--; x1++; y1++;
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1, st = new Int32Array(bw * bh).fill(0); // 0 necunoscut, 1 afară, 2.. găuri
      const own = (x, y) => idx.has(y * w + x) || wallSet.has(y * w + x) || faintWall(x, y, (xx, yy) => idx.has(yy * w + xx), ctx.model.inkAt);
      const q = [];
      for (let x = x0; x <= x1; x++) for (const y of [y0, y1]) { const j = (y - y0) * bw + x - x0; if (!st[j] && !own(x, y)) { st[j] = 1; q.push(j); } }
      for (let y = y0; y <= y1; y++) for (const x of [x0, x1]) { const j = (y - y0) * bw + x - x0; if (!st[j] && !own(x, y)) { st[j] = 1; q.push(j); } }
      const flood = (mark) => {
        while (q.length) {
          const j = q.pop(), x = (j % bw) + x0, y = ((j / bw) | 0) + y0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy;
            if (nx < x0 || ny < y0 || nx > x1 || ny > y1 || own(nx, ny)) continue;
            const jj = (ny - y0) * bw + nx - x0; if (!st[jj]) { st[jj] = mark; q.push(jj); }
          }
        }
      };
      flood(1);
      let next = 2;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const j = (y - y0) * bw + x - x0;
        if (st[j] || own(x, y)) continue;
        const mark = next++; st[j] = mark; q.push(j); flood(mark);
        // părțile care mărginesc gaura și aria lor
        const parts = new Set(); let hole = 0;
        for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
          if (st[(yy - y0) * bw + xx - x0] !== mark) continue;
          hole++;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const kk = idx.get((yy + dy) * w + xx + dx); if (kk !== undefined) parts.add(find(lab[kk])); }
        }
        if (parts.size < 2) continue;
        let area = 0; pix.forEach((_, k) => { if (parts.has(find(lab[k]))) area++; });
        if (hole < o.hollowFrac * (area + hole)) continue;
        const rs = [...parts], r0 = find(rs[0]);
        for (const r of rs.slice(1)) { const rr = find(r); if (rr !== r0) { parent[rr] = r0; peak[r0] = Math.max(peak[r0], peak[rr]); } }
      }
    }
    const groups = new Map();
    pix.forEach((i, k) => { const r = find(lab[k]); if (!groups.has(r)) { const g = []; g.wall = pix.wall || []; groups.set(r, g); } groups.get(r).push(i); });
    return [...groups.values()];
  }

  // Descrierea unei mase: arie (ponderată cu cerneala, sub-pixel), centru, momente, contur sub-pixel → elipsă,
  // găuri închise (plină / goală), grosimea înscrisă.
  function describe(ctx, pix, ink, dtOf, inkAt, explained) {
    const { o, w, h } = ctx;
    let A = 0, sx = 0, sy = 0, peak = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const i of pix) {
      const x = i % w, y = (i / w) | 0, f = Math.max(0, Math.min(1, inkAt(x, y)));
      A += f; sx += f * x; sy += f * y; peak = Math.max(peak, dtOf(i));
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    if (!(A > 0)) return null;
    const cx = sx / A, cy = sy / A;
    let cxx = 0, cyy = 0, cxy = 0;
    for (const i of pix) {
      const x = i % w, y = (i / w) | 0, f = Math.max(0, Math.min(1, inkAt(x, y)));
      cxx += f * (x - cx) ** 2; cyy += f * (y - cy) ** 2; cxy += f * (x - cx) * (y - cy);
    }
    // (+1/12: fiecare pixel e un pătrat de latură 1, nu un punct)
    cxx = cxx / A + 1 / 12; cyy = cyy / A + 1 / 12; cxy /= A;
    const tr = cxx + cyy, rt = Math.hypot(cxx - cyy, 2 * cxy), l1 = (tr + rt) / 2, l2 = Math.max(0, (tr - rt) / 2);
    const moments = { a: 2 * Math.sqrt(l1), b: 2 * Math.sqrt(l2), angle: ((-0.5 * Math.atan2(2 * cxy, cxx - cyy) / DEG) % 180 + 180) % 180 };
    if (2 * moments.b < o.minMinor * PX) return null; // o așchie de margine (1 eșantion lățime), nu o masă 2D
    // găurile: pixelii din cutie (cu margine 1) la care hârtia nu ajunge de pe margine fără să treacă prin masă
    const own = new Set(pix);
    const bx0 = Math.max(0, x0 - 1), by0 = Math.max(0, y0 - 1), bx1 = Math.min(w - 1, x1 + 1), by1 = Math.min(h - 1, y1 + 1);
    const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1, seen = new Uint8Array(bw * bh), st = [];
    const wallSet = new Set(pix.wall || []);
    const wall = (x, y) => own.has(y * w + x) || wallSet.has(y * w + x) || faintWall(x, y, (xx, yy) => own.has(yy * w + xx), inkAt);
    for (let x = bx0; x <= bx1; x++) for (const y of [by0, by1]) if (!wall(x, y)) { const k = (y - by0) * bw + x - bx0; if (!seen[k]) { seen[k] = 1; st.push(k); } }
    for (let y = by0; y <= by1; y++) for (const x of [bx0, bx1]) if (!wall(x, y)) { const k = (y - by0) * bw + x - bx0; if (!seen[k]) { seen[k] = 1; st.push(k); } }
    while (st.length) {
      const k = st.pop(), x = (k % bw) + bx0, y = ((k / bw) | 0) + by0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < bx0 || ny < by0 || nx > bx1 || ny > by1 || wall(nx, ny)) continue;
        const kk = (ny - by0) * bw + nx - bx0; if (!seen[kk]) { seen[kk] = 1; st.push(kk); }
      }
    }
    const outside = (x, y) => x < bx0 || y < by0 || x > bx1 || y > by1 || seen[(y - by0) * bw + x - bx0] === 1;
    let holeArea = 0;
    for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
      if (seen[(y - by0) * bw + x - bx0] || wall(x, y)) continue;
      holeArea += 1 - Math.max(0, Math.min(1, inkAt(x, y)));
    }
    // conturul sub-pixel: între fiecare pixel al masei și vecinul lui de HÂRTIE, punctul unde cerneala trece prin 1/2.
    // Conturul EXTERIOR (spre hârtia de afară) dă elipsa masei; cel INTERIOR (spre o gaură), elipsa găurii.
    const outer = [], inner = [];
    for (const i of pix) {
      const x = i % w, y = (i / w) | 0, fi = inkAt(x, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const bx = x + dx, by = y + dy;
        if (bx < 0 || by < 0 || bx >= w || by >= h) continue;
        const b = by * w + bx;
        if (own.has(b) || ink(b) || wallSet.has(b)) continue;
        const fb = inkAt(bx, by), t = fi > fb ? Math.max(0, Math.min(1, (fi - 0.5) / (fi - fb))) : 0.5;
        (outside(bx, by) || outside(bx + dx, by + dy) ? outer : inner).push([x + dx * t, y + dy * t]);
      }
    }
    // o elipsă potrivită pe un contur parțial (doar o latură dreaptă, de exemplu) poate degenera: se păstrează doar dacă
    // stă în întinderea masei (centrul în cutie, semiaxa mare ≤ jumătatea diagonalei cutiei + 1 eșantion)
    const half = 0.5 * Math.hypot(x1 - x0 + 1, y1 - y0 + 1) + PX;
    const sane = (E, a0, b0, a1, b1) => E && E.cx >= a0 - PX && E.cx <= a1 + PX && E.cy >= b0 - PX && E.cy <= b1 + PX && E.a <= half && E.b > 0;
    let ellipse = outer.length >= 6 ? fitEllipse(outer) : null;
    if (!sane(ellipse, x0, y0, x1, y1)) ellipse = null;
    let holeEllipse = inner.length >= 6 && holeArea > 0 ? fitEllipse(inner) : null;
    if (!sane(holeEllipse, x0, y0, x1, y1)) holeEllipse = null;
    const fill = A / (A + holeArea);
    // CENTRU GOL, fără gaură etanșă: densitatea medie a cernelii în miezul masei (≤ coreFrac din semiaxe) raportată la
    // cea din coroana ei (rimFrac … 1 din semiaxe), pe elipsa exterioară (sau pe cea a momentelor). Un inel scris de
    // mână cu o ruptură de 1–2 px pe margine are gaura „deschisă” (holeArea = 0), dar miezul tot gol: raport mic.
    // Pixelii altor linii care traversează masa nu se socotesc nici cerneală, nici hârtie. Plus soliditatea: aria
    // cernelii / aria înfășurătoarei convexe a masei.
    const E = ellipse || { cx, cy, a: moments.a, b: moments.b, angle: moments.angle };
    const th = -E.angle * DEG, ct = Math.cos(th), sn = Math.sin(th), step = 0.5 * PX;
    let coreS = 0, coreN = 0, rimS = 0, rimN = 0;
    for (let y = y0 - 1; y <= y1 + 1 + 1e-9; y += step) for (let x = x0 - 1; x <= x1 + 1 + 1e-9; x += step) {
      const u = ((x - E.cx) * ct + (y - E.cy) * sn) / E.a, v = (-(x - E.cx) * sn + (y - E.cy) * ct) / E.b, rr = Math.hypot(u, v);
      if (rr > 1) continue;
      const px = Math.round(x), py = Math.round(y);
      if (px < 0 || py < 0 || px >= w || py >= h) continue;
      const i = py * w + px;
      if (explained && explained(i)) continue; // (și cei înglobați în masă de withEnclosed: sunt ai liniei, nu ai masei)
      const f = own.has(i) || wallSet.has(i) ? Math.max(0, Math.min(1, inkAt(x, y))) : 0;
      if (rr <= o.coreFrac) { coreS += f; coreN++; } else if (rr >= o.rimFrac) { rimS += f; rimN++; }
    }
    const centerRatio = coreN && rimN && rimS > 0 ? (coreS / coreN) / (rimS / rimN) : null;
    const hullA = hullArea(pix.map((i) => [i % w, (i / w) | 0]));
    const solidity = hullA > 0 ? Math.min(1, pix.length / hullA) : null;
    return {
      x: cx, y: cy, area: A, inscribed: Math.max(0, 2 * peak - PX), moments, ellipse, holeEllipse,
      holeArea, fill, hollow: holeArea >= o.hollowFrac * (A + holeArea),
      centerRatio, solidity, centerEmpty: centerRatio !== null && centerRatio <= o.centerEmpty,
      bbox: [x0, y0, x1, y1], pix,
    };
  }

  // aria înfășurătoarei convexe a unui set de pixeli (pătrate de latură 1): înfășurătoarea centrelor + jumătate din
  // perimetru + 1 (aria acoperită de pătratele de pe contur, ca la Pick)
  function hullArea(P) {
    if (P.length < 3) return P.length;
    P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], hi = [];
    for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let k = P.length - 1; k >= 0; k--) { const p = P[k]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    const H = lo.slice(0, -1).concat(hi.slice(0, -1));
    let a2 = 0, per = 0;
    for (let k = 0; k < H.length; k++) { const p = H[k], q = H[(k + 1) % H.length]; a2 += p[0] * q[1] - q[0] * p[1]; per += Math.hypot(q[0] - p[0], q[1] - p[1]); }
    return Math.abs(a2) / 2 + per / 2 + 1;
  }

  // ------------------------------------------------------------------
  // INSPECȚIE LOCALĂ într-un disc. Cerneala liniilor scurte (≤ 2 diametre ale discului) care ÎNCEP sau SE TERMINĂ în disc face parte din mase (o masă
  // desenată de bucăți de linii: un inel găsit ca două arce, o pată pe care extractorul a văzut-o ca bară scurtă și
  // groasă); liniile care doar TREC prin disc (și linia `exclude`) rămân „explicate” și se pot doar traversa.
  // Răspunde: ce mase sunt aici, cu centru, elipsă, plin / gol.
  // ------------------------------------------------------------------
  // (keep: liniile păstrate ca cerneală a maselor chiar dacă trec prin disc fără să se termine în el — un șir de pete
  //  urmărit de extractor ca o linie groasă nu trebuie să le șteargă)
  function localMasses(ctx, x, y, r, exclude, keep) {
    const { w, h, lines } = ctx;
    const box = { x0: Math.max(0, Math.floor(x - r)), y0: Math.max(0, Math.floor(y - r)), x1: Math.min(w - 1, Math.ceil(x + r)), y1: Math.min(h - 1, Math.ceil(y + r)) };
    const local = new Set();
    const cand = new Set();
    for (let cy = Math.floor(box.y0 / ctx.GC); cy <= Math.floor(box.y1 / ctx.GC); cy++) for (let cx = Math.floor(box.x0 / ctx.GC); cx <= Math.floor(box.x1 / ctx.GC); cx++)
      for (const k of ctx.grid.get(cx + ',' + cy) || []) cand.add(ctx.segs[k][0]);
    for (const li of cand) {
      const L = lines[li];
      if (L.id === exclude) continue;
      if (keep && keep.indexOf(L.id) >= 0) { local.add(li); continue; }
      const p = L.points || [], inD = (q) => q && (q[0] - x) ** 2 + (q[1] - y) ** 2 <= r * r;
      if (!p.length) continue;
      if (L.closed) { let cx = 0, cy = 0; for (const q of p) { cx += q[0]; cy += q[1]; } if (inD([cx / p.length, cy / p.length])) local.add(li); }
      else if ((inD(p[0]) || inD(p[p.length - 1])) && (L.length || 0) <= 4 * r) local.add(li); // (nu una care doar pleacă de aici departe)
    }
    const cov = covIn(ctx, box, (li) => !local.has(li));
    return massesIn(ctx, box, cov, { x, y, r }).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  }

  // Capetele unei linii deschise: punctul și direcția spre exterior
  function endPoints(L) {
    const p = L.points, n = p.length, st = L.type === 'straight' && L.seg;
    const E = [st ? [L.seg.x1, L.seg.y1] : p[0], st ? [L.seg.x2, L.seg.y2] : p[n - 1]];
    const F = [st ? [L.seg.x2, L.seg.y2] : p[Math.min(n - 1, 3)], st ? [L.seg.x1, L.seg.y1] : p[Math.max(0, n - 4)]];
    return [0, 1].map((e) => { const [x, y] = E[e], dl = Math.hypot(x - F[e][0], y - F[e][1]) || 1; return { x, y, dx: (x - F[e][0]) / dl, dy: (y - F[e][1]) / dl }; });
  }
  // CAPĂT — inspecția locală completă: e lipită o masă (plină sau goală, cu centrul și elipsa ei)? Discul pornește de
  // la endRadius × grosimea liniei; dacă masa lipită atinge marginea lui (e mai mare), se dublează — de cel mult 3 ori
  // și până la cel mult 2 × lungimea liniei. „Lipită” = la cel mult grosime/2 + attach eșantioane de capăt.
  function inspectEndCtx(ctx, L, e) {
    const { o, w } = ctx, t = L.thickness || 0, { x, y, dx, dy } = endPoints(L)[e];
    const R = t / 2 + o.attach * PX;
    let mass = null, md = Infinity, rad = o.endRadius * U(t);
    const rMax = Math.max(rad, Math.min(2 * (L.length || 0), 8 * rad)); // cel mult 3 dublări, cel mult 2 × lungimea liniei
    for (let guard = 0; guard < 4; guard++) {
      mass = null; md = Infinity;
      for (const M of localMasses(ctx, x, y, rad, L.id)) {
        let d = Infinity;
        for (const i of M.pix) { const dd = Math.hypot((i % w) - x, ((i / w) | 0) - y); if (dd < d) d = dd; }
        if (d <= R && d < md) { md = d; mass = M; }
      }
      if (!mass || rad >= rMax) break;
      let far = 0; for (const i of mass.pix) far = Math.max(far, Math.hypot((i % w) - x, ((i / w) | 0) - y));
      if (far < rad - 1.5 * PX) break;
      rad = Math.min(rMax, 2 * rad);
    }
    return { line: L.id, end: e, x, y, dx, dy, mass: mass ? publicMass(mass) : null, massDist: mass ? md : null, radius: rad };
  }
  // DE-A LUNGUL corpului unei linii deschise: masele lipite de ea oriunde (nu doar la capete), cu aceeași analiză LOCALĂ
  // ca la capete — într-un coridor în jurul liniei (endRadius × grosimea de fiecare parte, dublat de cel mult 2 ori cât o
  // masă lipită îi atinge marginea), unde contururile închise și liniile scurte care încep sau se termină în coridor
  // sunt cerneala maselor (un cap gol găsit de lines.js ca buclă închisă), iar linia însăși și liniile care doar trec
  // rămân explicate. Pentru fiecare masă: poziția pe linie (lungimea de arc până la piciorul perpendicularei din centrul
  // ei, și ca fracție 0…1), partea (stânga / dreapta față de direcția liniei, de la primul la ultimul punct; „pe linie”
  // dacă centrul e chiar pe ea), distanța de contact și intervalul de arc atins. Ordonate după poziție. Doar citire.
  function alongCtx(ctx, L) {
    const { o, w, h, lines } = ctx, p = L.points || [], n = p.length;
    if (L.closed || n < 2) return [];
    const t = L.thickness || 0, R = t / 2 + o.attach * PX, sArc = [0];
    for (let k = 1; k < n; k++) sArc.push(sArc[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
    const total = sArc[n - 1] || 1;
    const foot = (x, y) => { // piciorul perpendicularei pe polilinie: lungimea de arc, distanța, direcția segmentului
      let best = null;
      for (let k = 1; k < n; k++) {
        const [ax, ay] = p[k - 1], [bx, by] = p[k], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
        const u = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
        const fx = ax + u * dx, fy = ay + u * dy, d = Math.hypot(x - fx, y - fy);
        if (!best || d < best.d) { const l = Math.sqrt(l2) || 1; best = { d, s: sArc[k - 1] + u * l, fx, fy, ux: dx / l, uy: dy / l }; }
      }
      return best;
    };
    let r = 2 * o.endRadius * U(t), found = [];
    for (let guard = 0; guard < 3; guard++) {
      let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
      for (const [x, y] of p) { bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y); }
      const box = { x0: Math.max(0, Math.floor(bx0 - r)), y0: Math.max(0, Math.floor(by0 - r)), x1: Math.min(w - 1, Math.ceil(bx1 + r)), y1: Math.min(h - 1, Math.ceil(by1 + r)) };
      const bw = box.x1 - box.x0 + 1, bh = box.y1 - box.y0 + 1, dl = new Float32Array(bw * bh).fill(Infinity);
      for (let k = 1; k < n; k++) { // distanța fiecărui pixel din coridor până la linie
        const [ax, ay] = p[k - 1], [cx, cy] = p[k];
        for (let y = Math.max(box.y0, Math.floor(Math.min(ay, cy) - r)); y <= Math.min(box.y1, Math.ceil(Math.max(ay, cy) + r)); y++)
          for (let x = Math.max(box.x0, Math.floor(Math.min(ax, cx) - r)); x <= Math.min(box.x1, Math.ceil(Math.max(ax, cx) + r)); x++) {
            const j = (y - box.y0) * bw + x - box.x0, d = LD.helpers.distToSeg(x, y, ax, ay, cx, cy);
            if (d < dl[j]) dl[j] = d;
          }
      }
      const inside = (x, y) => dl[(y - box.y0) * bw + x - box.x0] <= r;
      const near = (q) => q && q[0] >= box.x0 && q[1] >= box.y0 && q[0] <= box.x1 && q[1] <= box.y1 && inside(Math.round(q[0]), Math.round(q[1]));
      const local = new Set();
      lines.forEach((M, li) => {
        if (M === L || M.id === L.id) return;
        const q = M.points || []; if (!q.length) return;
        if (M.closed) { let cx = 0, cy = 0; for (const v of q) { cx += v[0]; cy += v[1]; } if (near([cx / q.length, cy / q.length])) local.add(li); }
        else if ((near(q[0]) || near(q[q.length - 1])) && (M.length || 0) <= 4 * r) local.add(li);
      });
      const cov = covIn(ctx, box, (li) => !local.has(li));
      const ms = massesIn(ctx, box, cov, { inside });
      found = []; let touchesEdge = false;
      for (const M of ms) {
        let d = Infinity, far = 0;
        for (const i of M.pix) { const v = dl[(((i / w) | 0) - box.y0) * bw + (i % w) - box.x0]; if (v < d) d = v; if (v > far) far = v; }
        if (d > R) continue;
        found.push({ M, d });
        if (far >= r - 1.5 * PX) touchesEdge = true;
      }
      if (!touchesEdge) break;
      r *= 2;
    }
    const out = [];
    for (const { M, d } of found) {
      const c = M.ellipse ? [M.ellipse.cx, M.ellipse.cy] : [M.x, M.y], f = foot(c[0], c[1]);
      let s0 = Infinity, s1 = -Infinity;
      for (const i of M.pix) { const x = i % w, y = (i / w) | 0, g = foot(x, y); if (g.d <= R) { s0 = Math.min(s0, g.s); s1 = Math.max(s1, g.s); } }
      const cross = (c[0] - f.fx) * f.uy - (c[1] - f.fy) * f.ux; // > 0: stânga (pe ecran, y în jos), < 0: dreapta
      const side = f.d <= t / 2 ? 'pe linie' : cross > 0 ? 'stânga' : 'dreapta';
      out.push({ mass: publicMass(M), s: f.s, t: f.s / total, side, offset: (cross >= 0 ? 1 : -1) * f.d, contact: d, span: [s0, s1], center: c, hollow: M.hollow, centerEmpty: M.centerEmpty, area: M.area });
    }
    return out.sort((a, b) => a.s - b.s);
  }

  // Capetele tuturor liniilor, RAPID: masa reziduală (din analiza globală) atinsă de fiecare capăt, dacă există.
  function endsFast(ctx, label) {
    const { o, w, h, lines } = ctx, out = [];
    for (const L of lines) {
      if (L.closed || !L.points || L.points.length < 2) continue;
      const R = (L.thickness || 0) / 2 + o.attach * PX;
      endPoints(L).forEach(({ x, y, dx, dy }, e) => {
        let mass = null, md = Infinity;
        for (let yy = Math.max(0, Math.floor(y - R)); yy <= Math.min(h - 1, Math.ceil(y + R)); yy++)
          for (let xx = Math.max(0, Math.floor(x - R)); xx <= Math.min(w - 1, Math.ceil(x + R)); xx++) {
            const id = label[yy * w + xx], d = Math.hypot(xx - x, yy - y);
            if (id > 0 && d <= R && d < md) { md = d; mass = id; }
          }
        out.push({ line: L.id, end: e, x, y, dx, dy, mass, massDist: mass ? md : null });
      });
    }
    return out;
  }

  // ------------------------------------------------------------------
  // API
  // ------------------------------------------------------------------
  const publicMass = (M) => { const { pix, ...rest } = M; return rest; }; // (pixelii rămân interni)
  // Contextul se pregătește o dată (modelul cernelii, indexul liniilor) și răspunde apoi la întrebări locale.
  function prepare(image, result, opts) {
    const ctx = makeContext(image, result, opts);
    const byId = new Map(ctx.lines.map((L) => [L.id, L]));
    let global = null;
    const residual = () => {
      if (global) return global;
      const { w, h } = ctx, box = { x0: 0, y0: 0, x1: w - 1, y1: h - 1 };
      const ms = massesIn(ctx, box, covIn(ctx, box, () => true), null), label = new Int32Array(w * h).fill(0);
      ms.forEach((M, k) => { for (const i of M.pix) label[i] = k + 1; });
      global = { masses: ms.map((M, k) => Object.assign(publicMass(M), { id: k + 1 })), label };
      return global;
    };
    return {
      masses: () => residual().masses,
      ends: () => endsFast(ctx, residual().label),
      inspectEnd: (lineId, end) => { const L = byId.get(lineId); return L && !L.closed && L.points && L.points.length >= 2 ? inspectEndCtx(ctx, L, end ? 1 : 0) : null; },
      inspectRegion: (x, y, r, exclude, keep) => localMasses(ctx, x, y, r, exclude || null, keep || null).map(publicMass),
      inspectAlong: (lineId) => { const L = byId.get(lineId); return L ? alongCtx(ctx, L) : null; },
    };
  }
  // Analiza completă, într-un singur apel: masele de cerneală REZIDUALĂ (neexplicată de nicio linie) și, pentru
  // fiecare capăt de linie, masa reziduală atinsă (inspecția locală completă a unui capăt: prepare(…).inspectEnd).
  function inspect(image, result, opts) {
    const P = prepare(image, result, opts);
    return { masses: P.masses(), ends: P.ends() };
  }
  // Inspecția unui disc oarecare (x, y, r): masele locale, cea mai apropiată de centru prima.
  function inspectRegion(image, result, x, y, r, opts) {
    return prepare(image, result, opts).inspectRegion(x, y, r, (opts && opts.exclude) || null);
  }
  // Inspecția locală completă a unui capăt de linie (lineId, end = 0 | 1).
  function inspectEnd(image, result, lineId, end, opts) {
    return prepare(image, result, opts).inspectEnd(lineId, end);
  }

  return { DEFAULTS, prepare, inspect, inspectRegion, inspectEnd, fitEllipse };
}

if (typeof self !== 'undefined') self.InspectFactory = InspectFactory;
if (typeof module !== 'undefined' && module.exports) module.exports = InspectFactory;
