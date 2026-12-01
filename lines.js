/* ===========================================================================
   bete-search · lines.js
   ---------------------------------------------------------------------------
   Detector de linii 100% DETERMINIST („prost”): fără AI, fără ML, fără
   învățare, fără date de antrenament. Doar matematică clasică:
     derivate gaussiene → test de centru sub-pixel → urmărire → punți peste
     goluri → clasificare dreaptă / curbă.

   Ideea de bază: o linie = o CONTINUITATE DE PUNCTE, nu de pixeli.
   Un „punct” aici e o poziție geometrică reală (x, y cu zecimale). Pixelii
   sunt doar mostre; o margine anti-aliasată (pixel gri pe jumătate) spune
   unde trece de fapt linia ÎNĂUNTRUL pixelului. Algoritmul folosește exact
   informația asta:
     1. Steger (1998): pe profilul transversal al liniei, derivata întâi
        trece prin zero → centrul liniei, calculat cu zecimale.
     2. Profilul brut de intensitate se integrează (aria = grosime × contrast)
        → grosimea în sub-pixeli, iar centrul de masă al profilului → poziția.

   Fișierul definește o singură funcție-fabrică (LineDetectorFactory), ca să
   poată fi folosită identic în pagină, într-un Web Worker și în Node.
   =========================================================================== */
function LineDetectorFactory() {
  'use strict';

  const DEG = Math.PI / 180;

  // ------------------------------------------------------------------
  // 0. Matematică mică
  // ------------------------------------------------------------------
  function erf(x) { // Abramowitz-Stegun 7.1.26 (eroare < 1.5e-7)
    const s = x < 0 ? -1 : 1; x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return s * y;
  }
  const Phi = (x) => 0.5 * (1 + erf(x / Math.SQRT2));
  const pdf = (u) => Math.exp(-0.5 * u * u) / Math.sqrt(2 * Math.PI);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const _pbuf = new Float64Array(400);
  function percentileN(buf, n, p) { // percentila primelor n valori din buf (inserție, fără alocări)
    if (!n) return 0;
    for (let i = 0; i < n; i++) {
      const v = buf[i]; let j = i - 1;
      while (j >= 0 && _pbuf[j] > v) { _pbuf[j + 1] = _pbuf[j]; j--; }
      _pbuf[j + 1] = v;
    }
    return _pbuf[clamp(Math.round(p * (n - 1)), 0, n - 1)];
  }
  function median(arr) {
    const n = arr.length;
    if (!n) return 0;
    const m = n >> 1;
    if (n > 64) {
      const a = Float64Array.from(arr).sort();
      return n % 2 ? a[m] : 0.5 * (a[m - 1] + a[m]);
    }
    for (let i = 0; i < n; i++) { // tablouri mici: inserție într-un tampon refolosit, fără alocări
      const v = arr[i]; let j = i - 1;
      while (j >= 0 && _pbuf[j] > v) { _pbuf[j + 1] = _pbuf[j]; j--; }
      _pbuf[j + 1] = v;
    }
    return n % 2 ? _pbuf[m] : 0.5 * (_pbuf[m - 1] + _pbuf[m]);
  }
  function percentile(arr, p) {
    const n = arr.length;
    if (!n) return 0;
    if (n > 256) {
      const a = Float64Array.from(arr).sort();
      return a[clamp(Math.round(p * (n - 1)), 0, n - 1)];
    }
    // tablouri mici (profile): sortare prin inserție într-un tampon refolosit, fără alocări
    for (let i = 0; i < n; i++) {
      const v = arr[i]; let j = i - 1;
      while (j >= 0 && _pbuf[j] > v) { _pbuf[j + 1] = _pbuf[j]; j--; }
      _pbuf[j + 1] = v;
    }
    return _pbuf[clamp(Math.round(p * (n - 1)), 0, n - 1)];
  }
  function distToSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
    const t = L2 > 0 ? clamp(((px - x1) * dx + (py - y1) * dy) / L2, 0, 1) : 0;
    return Math.hypot(px - x1 - t * dx, py - y1 - t * dy);
  }
  function solveN(A, b) { // sistem n×n (eliminare Gauss cu pivot); null dacă e singular
    const n = b.length, M = A.map((row, i) => row.concat([b[i]]));
    for (let c = 0; c < n; c++) {
      let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
      if (Math.abs(M[piv][c]) < 1e-12) return null;
      [M[c], M[piv]] = [M[piv], M[c]];
      for (let r = 0; r < n; r++) { if (r === c) continue; const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map((row, i) => row[n] / row[i]);
  }
  function solve3(A, b) { // sistem 3×3 (Cramer); null dacă e singular
    const d = (M) => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
    const D = d(A); if (Math.abs(D) < 1e-12) return null;
    return [0, 1, 2].map((c) => d(A.map((row, i) => row.map((v, j) => (j === c ? b[i] : v)))) / D);
  }
  function angBetween(ax, ay, bx, by) { // unghi între 2 vectori unitari, [0, π]
    return Math.acos(clamp(ax * bx + ay * by, -1, 1));
  }

  // ------------------------------------------------------------------
  // 1. Imagine → tonuri de gri (0 = negru … 1 = alb)
  // ------------------------------------------------------------------
  function toGray(rgba, w, h) {
    const g = new Float32Array(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) {
      const a = rgba[j + 3] / 255;
      const y = (0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2]) / 255;
      g[i] = y * a + (1 - a); // transparent = alb
    }
    return g;
  }

  // Micșorare prin MEDIE PE ARIE (păstrează informația de acoperire parțială).
  function resampleArea(src, w, h, W, H) {
    function weights(n, N) {
      const f = n / N, list = [];
      for (let X = 0; X < N; X++) {
        const a = X * f, b = Math.min(n, (X + 1) * f), js = [], ws = [];
        for (let j = Math.floor(a); j < Math.ceil(b) && j < n; j++) {
          const ov = Math.min(b, j + 1) - Math.max(a, j);
          if (ov > 1e-9) { js.push(j); ws.push(ov / (b - a)); }
        }
        list.push({ js, ws });
      }
      return list;
    }
    const wx = weights(w, W), wy = weights(h, H);
    const tmp = new Float32Array(W * h);
    for (let y = 0; y < h; y++) {
      const o = y * w, oo = y * W;
      for (let X = 0; X < W; X++) {
        const { js, ws } = wx[X]; let s = 0;
        for (let k = 0; k < js.length; k++) s += src[o + js[k]] * ws[k];
        tmp[oo + X] = s;
      }
    }
    const out = new Float32Array(W * H);
    for (let Y = 0; Y < H; Y++) {
      const { js, ws } = wy[Y], oo = Y * W;
      for (let k = 0; k < js.length; k++) {
        const o = js[k] * W, wk = ws[k];
        for (let X = 0; X < W; X++) out[oo + X] += tmp[o + X] * wk;
      }
    }
    return out;
  }

  function boxDown(src, w, h, d) {
    const W = Math.ceil(w / d), H = Math.ceil(h / d), out = new Float32Array(W * H);
    for (let V = 0; V < H; V++) {
      const y0 = V * d, y1 = Math.min(h, y0 + d);
      for (let U = 0; U < W; U++) {
        const x0 = U * d, x1 = Math.min(w, x0 + d);
        let s = 0;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) s += src[y * w + x];
        out[V * W + U] = s / ((y1 - y0) * (x1 - x0));
      }
    }
    return { img: out, W, H };
  }

  function bilinear(g, w, h, x, y) {
    x = clamp(x, 0, w - 1.0001); y = clamp(y, 0, h - 1.0001);
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * w + x0;
    return (g[i] * (1 - fx) + g[i + 1] * fx) * (1 - fy) + (g[i + w] * (1 - fx) + g[i + w + 1] * fx) * fy;
  }

  // ------------------------------------------------------------------
  // 2. Nuclee gaussiene INTEGRATE pe pixel (corecte și la σ mic)
  //    g  = netezire, k1 = derivata 1, k2 = derivata 2 (formă de corelație)
  // ------------------------------------------------------------------
  function makeKernels(sigma) {
    const r = Math.max(2, Math.ceil(3.5 * sigma + 0.5)), n = 2 * r + 1;
    const g = new Float32Array(n), k1 = new Float32Array(n), k2 = new Float32Array(n);
    const ps = (u) => pdf(u / sigma) / sigma;            // densitate
    const dps = (u) => (-u / (sigma * sigma)) * ps(u);  // derivata densității
    for (let i = 0; i < n; i++) {
      const x = i - r;
      g[i] = Phi((x + 0.5) / sigma) - Phi((x - 0.5) / sigma);
      k1[i] = ps(x - 0.5) - ps(x + 0.5);
      k2[i] = dps(x + 0.5) - dps(x - 0.5);
    }
    let sg = 0; for (let i = 0; i < n; i++) sg += g[i];
    for (let i = 0; i < n; i++) g[i] /= sg;
    // normalizări: rampa x → derivata 1 = 1 ; parabola x²/2 → derivata 2 = 1
    let m1 = 0; for (let i = 0; i < n; i++) m1 += (i - r) * k1[i];
    for (let i = 0; i < n; i++) k1[i] /= m1;
    let s2 = 0; for (let i = 0; i < n; i++) s2 += k2[i];
    let m2 = 0;
    for (let i = 0; i < n; i++) { k2[i] -= s2 * g[i]; m2 += (i - r) * (i - r) * k2[i]; }
    for (let i = 0; i < n; i++) k2[i] *= 2 / m2;
    return { r, g, k1, k2 };
  }

  // Nucleele g și k2 sunt simetrice, k1 antisimetric: toate trei se calculează într-o singură trecere,
  // cu perechi (stânga + dreapta) și (dreapta − stânga) — jumătate din înmulțiri, o singură citire.
  function convX3(src, w, h, K, dG, d1, d2) {
    const { r, g, k1, k2 } = K;
    for (let y = 0; y < h; y++) {
      const o = y * w;
      for (let x = 0; x < w; x++) {
        const j = o + x, c = src[j];
        let sg = g[r] * c, s1 = 0, s2 = k2[r] * c;
        if (x >= r && x < w - r) {
          for (let i = 1; i <= r; i++) { const A = src[j + i], B = src[j - i]; sg += g[r + i] * (A + B); s1 += k1[r + i] * (A - B); s2 += k2[r + i] * (A + B); }
        } else {
          for (let i = 1; i <= r; i++) {
            const xa = x + i >= w ? w - 1 : x + i, xb = x - i < 0 ? 0 : x - i, A = src[o + xa], B = src[o + xb];
            sg += g[r + i] * (A + B); s1 += k1[r + i] * (A - B); s2 += k2[r + i] * (A + B);
          }
        }
        if (dG) dG[j] = sg;
        d1[j] = s1;
        if (d2) d2[j] = s2;
      }
    }
  }
  // pe verticală: rx = g*t1, rxy = k1*t1, ry = k1*tG, ryy = k2*tG, rxx = g*t2 (rânduri y+i și y−i odată)
  function convY5(tG, t1, t2, w, h, K, rx, ry, rxx, rxy, ryy) {
    const { r, g, k1, k2 } = K;
    for (let y = 0; y < h; y++) {
      const o = y * w, g0 = g[r], q0 = k2[r];
      for (let x = 0; x < w; x++) {
        rx[o + x] = g0 * t1[o + x]; rxy[o + x] = 0; ry[o + x] = 0; ryy[o + x] = q0 * tG[o + x];
        if (rxx) rxx[o + x] = g0 * t2[o + x];
      }
      for (let i = 1; i <= r; i++) {
        const a = (y + i >= h ? h - 1 : y + i) * w, b = (y - i < 0 ? 0 : y - i) * w, gi = g[r + i], ki = k1[r + i], qi = k2[r + i];
        for (let x = 0; x < w; x++) {
          const A1 = t1[a + x], B1 = t1[b + x], AG = tG[a + x], BG = tG[b + x];
          rx[o + x] += gi * (A1 + B1); rxy[o + x] += ki * (A1 - B1);
          ry[o + x] += ki * (AG - BG); ryy[o + x] += qi * (AG + BG);
          if (rxx) rxx[o + x] += gi * (t2[a + x] + t2[b + x]);
        }
      }
    }
  }

  function convX(src, w, h, k, r, dst) {
    const n = k.length;
    for (let y = 0; y < h; y++) {
      const o = y * w;
      for (let x = 0; x < w; x++) {
        let s = 0;
        if (x >= r && x < w - r) {
          for (let i = 0, j = o + x - r; i < n; i++, j++) s += src[j] * k[i];
        } else {
          for (let i = 0; i < n; i++) {
            let xx = x + i - r; xx = xx < 0 ? 0 : xx >= w ? w - 1 : xx;
            s += src[o + xx] * k[i];
          }
        }
        dst[o + x] = s;
      }
    }
  }
  function convY(src, w, h, k, r, dst) {
    const n = k.length;
    for (let y = 0; y < h; y++) {
      const o = y * w;
      for (let x = 0; x < w; x++) dst[o + x] = 0;
      for (let i = 0; i < n; i++) {
        const kv = k[i]; if (kv === 0) continue;
        let yy = y + i - r; yy = yy < 0 ? 0 : yy >= h ? h - 1 : yy;
        const oo = yy * w;
        for (let x = 0; x < w; x++) dst[o + x] += src[oo + x] * kv;
      }
    }
  }

  // ------------------------------------------------------------------
  // 3a. Puncte de LINIE (creste / văi) — metoda Steger, pe mai multe scări
  // ------------------------------------------------------------------
  function scaleList(minW, maxW) {
    // scara cea mai fină 0.75: separă linii subțiri aflate la 3-4 px de altceva mai închis
    const s0 = Math.max(0.75, minW / 2), s1 = Math.max(s0, maxW / 2) * 1.15, out = [];
    for (let s = s0; s <= s1 + 1e-9; s *= Math.SQRT2) out.push(+s.toFixed(3));
    return out;
  }

  // Două straturi: scările FINE (calculate pe imaginea întreagă) și cele GROSIERE (pe imaginea
  // mediată pe blocuri). Fiecare strat ține, pe pixel, cel mai puternic răspuns al lui. Așa un detaliu
  // mic și puternic (luciu, textură) nu mai „fură” locul unui băț gros care trece prin același pixel.
  function newAcc(N) {
    return {
      S: new Float32Array(N), x: new Float32Array(N), y: new Float32Array(N),
      nx: new Float32Array(N), ny: new Float32Array(N), sig: new Float32Array(N),
      d: new Uint8Array(N), pol: new Int8Array(N), kind: new Uint8Array(N), nz: new Float32Array(N),
      coarse: new Map(),
    };
  }
  function accPut(acc, w, h, X, Y, nx, ny, S, sig, d, pol, kind, nz) {
    const px = Math.round(X), py = Math.round(Y);
    if (px < 0 || py < 0 || px >= w || py >= h) return;
    const k = py * w + px;
    if (d > 1) {
      const c = acc.coarse.get(k);
      if (c && S <= c.S) return;
      acc.coarse.set(k, { S, x: X, y: Y, nx, ny, sig, d, pol, kind, nz });
      return;
    }
    if (S <= acc.S[k]) return;
    acc.S[k] = S; acc.x[k] = X; acc.y[k] = Y; acc.nx[k] = nx; acc.ny[k] = ny;
    acc.sig[k] = sig; acc.d[k] = d; acc.pol[k] = pol; acc.kind[k] = kind; acc.nz[k] = nz;
  }

  // Nivelul de zgomot al imaginii (Immerkær, robust prin mediană): σ al zgomotului alb echivalent.
  function estimateNoise(g, w, h) {
    const vals = [], step = Math.max(1, Math.floor((w * h) / 250000));
    for (let k = 0; k < w * h; k += step) {
      const x = k % w, y = (k / w) | 0;
      if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
      const i = y * w + x;
      const L = g[i - w - 1] - 2 * g[i - w] + g[i - w + 1] - 2 * g[i - 1] + 4 * g[i] - 2 * g[i + 1] + g[i + w - 1] - 2 * g[i + w] + g[i + w + 1];
      vals.push(Math.abs(L));
    }
    return median(vals) / 0.6745 / 6;
  }
  function kernelNoiseGain(a, b) { // ||a ⊗ b||₂ pentru zgomot alb
    let sa = 0, sb = 0; for (const v of a) sa += v * v; for (const v of b) sb += v * v;
    return Math.sqrt(sa * sb);
  }

  function scanRidgeScale(gray, w, h, sigma, polMode, thrLow, acc, buf, noiseSigma, noiseLow) {
    // Scările mari se calculează pe imaginea micșorată (medie pe bloc d×d).
    const d = sigma >= 3.5 ? Math.max(1, Math.floor(sigma / 1.75)) : 1;
    let img = gray, W = w, H = h;
    if (d > 1) { const b = boxDown(gray, w, h, d); img = b.img; W = b.W; H = b.H; }
    const se = Math.sqrt(Math.max(0.36, (sigma / d) ** 2 - (d > 1 ? 1 / 12 : 0)));
    const K = makeKernels(se), N = W * H;
    const tG = buf[0].subarray(0, N), t1 = buf[1].subarray(0, N), t2 = buf[2].subarray(0, N);
    const rx = buf[3].subarray(0, N), ry = buf[4].subarray(0, N);
    const rxx = buf[5].subarray(0, N), rxy = buf[6].subarray(0, N), ryy = buf[7].subarray(0, N);
    convX3(img, W, H, K, tG, t1, t2);
    convY5(tG, t1, t2, W, H, K, rx, ry, rxx, rxy, ryy);
    const s2 = se * se, half = (d - 1) * 0.5;
    // zgomotul așteptat în răspunsul S la această scară (după mediere pe blocuri d×d)
    const nz = (s2 * kernelNoiseGain(K.k2, K.g) / d) * noiseSigma;
    thrLow = Math.max(thrLow, noiseLow * nz);
    for (let v = 1; v < H - 1; v++) {
      for (let u = 1; u < W - 1; u++) {
        const i = v * W + u;
        const a = rxx[i], b = rxy[i], c = ryy[i];
        const m = (a + c) * 0.5, q = Math.sqrt((a - c) * (a - c) * 0.25 + b * b);
        const l1 = m + q, l2 = m - q; // l1 ≥ l2
        // linie ÎNTUNECATĂ = vale în intensitate (curbură +); LUMINOASĂ = creastă (curbură −)
        let p;
        if (polMode === 1) p = 1; else if (polMode === -1) p = -1; else p = l1 >= -l2 ? 1 : -1;
        const lam = p === 1 ? l1 : -l2, lamT = p === 1 ? l2 : -l1, ev = p === 1 ? l1 : l2;
        const S = s2 * lam; // răspuns normalizat la scară (≈ 0.48 × contrast la scara potrivită)
        if (S < thrLow) continue;
        // direcția normalei = vectorul propriu al curburii maxime
        let nx, ny;
        const ax = b, ay = ev - a, bx = ev - c, by = b;
        if (ax * ax + ay * ay >= bx * bx + by * by) { nx = ax; ny = ay; } else { nx = bx; ny = by; }
        let nn = Math.hypot(nx, ny);
        if (nn < 1e-12) { if (Math.abs(a - ev) <= Math.abs(c - ev)) { nx = 1; ny = 0; } else { nx = 0; ny = 1; } nn = 1; }
        nx /= nn; ny /= nn;
        const iso = lamT / lam; // ~0 pe o linie, ~1 pe un punct rotund
        if (iso <= 0.55) {
          // TESTUL STEGER: unde se anulează derivata 1 de-a lungul normalei?
          const t = -(rx[i] * nx + ry[i] * ny) / ev;
          const ox = t * nx, oy = t * ny;
          if (ox > 0.5 || ox < -0.5 || oy > 0.5 || oy < -0.5) continue; // centrul nu e în acest pixel
          accPut(acc, w, h, (u + ox) * d + half, (v + oy) * d + half, nx, ny, S, sigma, d, p, 0, nz);
        } else {
          // PUNCT izolat (pată rotundă): extremul 2D al suprafeței, sub-pixel (Newton)
          const det = a * c - b * b;
          if (Math.abs(det) < 1e-12) continue;
          const dx = -(c * rx[i] - b * ry[i]) / det, dy = -(a * ry[i] - b * rx[i]) / det;
          if (dx > 0.5 || dx < -0.5 || dy > 0.5 || dy < -0.5) continue;
          accPut(acc, w, h, (u + dx) * d + half, (v + dy) * d + half, nx, ny, S, sigma, d, p, 1, nz);
        }
      }
    }
  }

  // ------------------------------------------------------------------
  // 3b. Puncte de MARGINE (contur) — Canny + corecția sub-pixel Devernay
  // ------------------------------------------------------------------
  function scanEdges(gray, w, h, sigma, thrLow, acc, buf, noiseSigma, noiseLow) {
    const K = makeKernels(sigma), N = w * h;
    const nz = sigma * kernelNoiseGain(K.k1, K.g) * noiseSigma;
    thrLow = Math.max(thrLow, noiseLow * nz);
    const tG = buf[0].subarray(0, N), t1 = buf[1].subarray(0, N);
    const gx = buf[2].subarray(0, N), gy = buf[3].subarray(0, N), M = buf[4].subarray(0, N);
    convX(gray, w, h, K.g, K.r, tG); convX(gray, w, h, K.k1, K.r, t1);
    convY(t1, w, h, K.g, K.r, gx); convY(tG, w, h, K.k1, K.r, gy);
    for (let i = 0; i < N; i++) M[i] = Math.hypot(gx[i], gy[i]);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x, m = M[i];
        if (sigma * m < thrLow) continue;
        let X = x, Y = y;
        if (Math.abs(gx[i]) >= Math.abs(gy[i])) {
          const ml = M[i - 1], mr = M[i + 1];
          if (!(m > ml && m >= mr)) continue;
          const den = ml - 2 * m + mr; X += den < 0 ? 0.5 * (ml - mr) / den : 0;
        } else {
          const mu = M[i - w], md = M[i + w];
          if (!(m > mu && m >= md)) continue;
          const den = mu - 2 * m + md; Y += den < 0 ? 0.5 * (mu - md) / den : 0;
        }
        accPut(acc, w, h, X, Y, gx[i] / m, gy[i] / m, sigma * m, sigma, 1, 0, 0, nz);
      }
    }
  }

  // ------------------------------------------------------------------
  // 4. Strângerea punctelor + eliminarea dublurilor din „corpul” liniilor groase
  // ------------------------------------------------------------------
  function collect(acc, w, h, thrLow) {
    const pix = [];
    for (let k = 0; k < w * h; k++) if (acc.S[k] >= thrLow) pix.push(k);
    const coarse = [];
    for (const [k, c] of acc.coarse) if (c.S >= thrLow) coarse.push([k, c]);
    const nF = pix.length, n = nF + coarse.length;
    const P = {
      n, pix: new Int32Array(n), layer: new Uint8Array(n),
      x: new Float32Array(n), y: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n),
      S: new Float32Array(n), sig: new Float32Array(n), d: new Uint8Array(n), pol: new Int8Array(n), kind: new Uint8Array(n),
      nz: new Float32Array(n), why: new Uint8Array(n), // why = de ce a fost aruncat punctul (pentru „de ce?”)
    };
    const G = { w, h, maps: [new Int32Array(w * h).fill(-1), new Int32Array(w * h).fill(-1)] };
    for (let i = 0; i < nF; i++) {
      const k = pix[i];
      P.pix[i] = k;
      P.x[i] = acc.x[k]; P.y[i] = acc.y[k]; P.nx[i] = acc.nx[k]; P.ny[i] = acc.ny[k];
      P.S[i] = acc.S[k]; P.sig[i] = acc.sig[k]; P.d[i] = acc.d[k]; P.pol[i] = acc.pol[k]; P.kind[i] = acc.kind[k];
      P.nz[i] = acc.nz[k]; G.maps[0][k] = i;
    }
    coarse.forEach(([k, c], j) => {
      const i = nF + j;
      P.pix[i] = k; P.layer[i] = 1;
      P.x[i] = c.x; P.y[i] = c.y; P.nx[i] = c.nx; P.ny[i] = c.ny; P.S[i] = c.S; P.sig[i] = c.sig;
      P.d[i] = c.d; P.pol[i] = c.pol; P.kind[i] = c.kind; P.nz[i] = c.nz; G.maps[1][k] = i;
    });
    return { P, G };
  }
  const isAlive = (P, G, i) => G.maps[P.layer[i]][P.pix[i]] === i;
  const kill = (P, G, i, why) => { G.maps[P.layer[i]][P.pix[i]] = -1; if (P.why && why && !P.why[i]) P.why[i] = why; };

  function suppress(P, G, w, h, o) {
    const maps = G.maps, inner = o.innerDetail ? 2.5 : 1, cos30 = Math.cos(30 * DEG), cos20 = Math.cos(20 * DEG);
    // grosime ROBUSTĂ: cea mai mică dintre grosimile punctelor vecine de pe aceeași linie (±3 px).
    // La o îmbinare (bara unui „A” lipită de diagonală) grosimea locală e umflată de linia alăturată.
    const Wrob = new Float32Array(P.n);
    for (let i = 0; i < P.n; i++) {
      if (!isAlive(P, G, i) || !(P.c && P.c[i] > 0)) continue;
      let m = P.A[i] / P.c[i];
      const cx = Math.round(P.x[i]), cy = Math.round(P.y[i]);
      for (let yy = Math.max(0, cy - 3); yy <= Math.min(h - 1, cy + 3); yy++)
        for (let xx = Math.max(0, cx - 3); xx <= Math.min(w - 1, cx + 3); xx++) {
          const j = maps[P.layer[i]][yy * w + xx];
          if (j < 0 || j === i || !(P.c[j] > 0) || Math.abs(P.nx[j] * P.nx[i] + P.ny[j] * P.ny[i]) < cos20) continue;
          const dx = P.x[j] - P.x[i], dy = P.y[j] - P.y[i];
          if (Math.abs(dx * P.nx[i] + dy * P.ny[i]) > 0.75) continue; // pe aceeași linie, nu alături
          m = Math.min(m, P.A[j] / P.c[j]);
        }
      Wrob[i] = m;
    }
    const order = Array.from({ length: P.n }, (_, i) => i).sort((a, b) => P.S[b] - P.S[a]);
    const dead = new Uint8Array(P.n);
    const cos25 = Math.cos(25 * DEG);
    for (let i = 0; i < P.n; i++) if (!isAlive(P, G, i)) dead[i] = 1;
    for (const i of order) {
      if (dead[i]) continue;
      const sx = P.x[i], sy = P.y[i], s = P.sig[i], Si = P.S[i];
      const cx = Math.round(sx), cy = Math.round(sy);
      if (P.kind[i] === 1) {
        // un punct rotund: șterge „spițele” radiale false și dublurile din jur
        const Rcore = 1.2 * s + 1, Rrad = 6 * s + 4, R = Math.ceil(Rrad);
        for (let yy = Math.max(0, cy - R); yy <= Math.min(h - 1, cy + R); yy++) {
          for (let xx = Math.max(0, cx - R); xx <= Math.min(w - 1, cx + R); xx++) for (const map of maps) {
            const j = map[yy * w + xx];
            if (j < 0 || j === i || dead[j] || P.S[j] >= Si || P.pol[j] !== P.pol[i]) continue;
            const dx = P.x[j] - sx, dy = P.y[j] - sy, dist = Math.hypot(dx, dy);
            if (dist <= Rcore) { dead[j] = 1; continue; }
            // spițele false ale unei pete ajung până la ~1.5·√(σ_spiță² + σ_pată²)
            const reach = 1.5 * Math.hypot(P.sig[j], s) + 1;
            if (dist <= Math.min(Rrad, reach) && P.kind[j] === 0) {
              const c = Math.abs(-P.ny[j] * dx + P.nx[j] * dy) / dist;
              if (c > cos25) dead[j] = 1;
            }
          }
        }
      } else {
        // linie: șterge punctele mai slabe, la scări mai mici, din interiorul grosimii ei.
        // Grosimea e cea MĂSURATĂ pe profil (nu cea presupusă din scară): o linie subțire găsită și
        // la scară mare nu are voie să șteargă alte linii din jurul ei (de ex. una care o traversează).
        // (La fotografii, cu „ignoră detaliile”, zona largă dată de scară rămâne pentru detaliile PARALELE:
        //  luciu, umbră, margini ale aceluiași băț.)
        const Wm = Wrob[i];
        const hwScale = 1.2 * s + 0.5, hwReal = Wm > 0 ? Math.min(hwScale, 0.5 * Wm + 0.25) : hwScale;
        const hw = inner > 1 ? hwScale : hwReal, along = Math.max(1, 0.75 * P.d[i]);
        const R = Math.ceil(Math.max(hw, along) + 0.5), nx = P.nx[i], ny = P.ny[i];
        for (let yy = Math.max(0, cy - R); yy <= Math.min(h - 1, cy + R); yy++) {
          for (let xx = Math.max(0, cx - R); xx <= Math.min(w - 1, cx + R); xx++) for (const map of maps) {
            const j = map[yy * w + xx];
            if (j < 0 || j === i || dead[j] || P.sig[j] > s) continue;
            if (P.striped && P.striped[i] && P.d[j] === 1) continue; // o „linie” cu goluri albe nu șterge liniile fine din ea
            // un detaliu mai puternic din interior (luciu, textură) contează doar dacă nu e paralel
            if (P.S[j] >= Si && (inner === 1 || P.S[j] >= inner * Si || P.sig[j] > 0.5 * s ||
              Math.abs(P.nx[j] * nx + P.ny[j] * ny) < cos30)) continue;
            const dx = P.x[j] - sx, dy = P.y[j] - sy;
            const dn = Math.abs(dx * nx + dy * ny), dt = Math.abs(-dx * ny + dy * nx);
            const lim = Math.abs(P.nx[j] * nx + P.ny[j] * ny) >= cos30 ? hw : hwReal;
            if (dn >= (P.S[j] >= Si ? 0 : 0.75) && dn <= lim && dt <= along) dead[j] = 1;
          }
        }
      }
    }
    let alive = 0;
    for (let i = 0; i < P.n; i++) { if (dead[i]) kill(P, G, i, 7); else if (P.striped && P.striped[i] && isAlive(P, G, i)) kill(P, G, i, 8); else if (isAlive(P, G, i)) alive++; }
    return alive;
  }

  // ------------------------------------------------------------------
  // 5. URMĂRIREA: din punct în punct, de-a lungul tangentei (cu histerezis)
  // ------------------------------------------------------------------
  function link(P, G, w, h, o) {
    const maps = G.maps;
    const used = new Uint8Array(P.n); // 1 = în lanț, 2 = dublură absorbită
    const cosTurn = Math.cos(o.maxTurn * DEG), cos15 = Math.cos(15 * DEG);
    const lowOf = (i) => Math.max(o.thrLow, o.noiseLow * P.nz[i]);
    const highOf = (i) => Math.max(o.thrHigh, o.noiseHigh * P.nz[i]);
    const seeds = [];
    for (let i = 0; i < P.n; i++) if (isAlive(P, G, i) && P.kind[i] === 0 && P.S[i] >= highOf(i)) seeds.push(i);
    seeds.sort((a, b) => P.S[b] - P.S[a]);
    const widOf = (i) => (P.c[i] > 0 ? P.A[i] / P.c[i] : 1);
    let maxD = 1; for (let i = 0; i < P.n; i++) if (P.d[i] > maxD) maxD = P.d[i];

    function follow(seed, sgn) {
      const out = [];
      let cur = seed, dx = -P.ny[seed] * sgn, dy = P.nx[seed] * sgn;
      let widen = 1;
      // grosimea curentă a liniei (medie glisantă): o linie nu se îngroașă brusc de câteva ori.
      // Unde grosimea sare (pată, notă, altă linie lipită de ea), profilul măsoară obiectul alăturat,
      // nu linia: urmărirea se oprește, iar puntea peste gol reface linia dreaptă.
      // referința = mediana ultimelor ~15 grosimi (inerție mare: o rampă de 3-4 pași nu o mută)
      const wHist = [widOf(seed)], cHist = [P.c[seed]];
      let wRun = wHist[0], cRun = cHist[0];
      // memoria de traseu: dacă ultimii ~12 px au fost PERFECT drepți, linia nu se abate brusc lateral
      // (o bară de diez lipită de o linie de portativ o trăgea într-o „cocoașă”)
      const hx = [P.x[seed]], hy = [P.y[seed]];
      let lineFit = null;
      const refit = () => {
        lineFit = null;
        const n = hx.length; if (n < 8) return;
        let mx = 0, my = 0; for (let k = 0; k < n; k++) { mx += hx[k]; my += hy[k]; } mx /= n; my /= n;
        let sxx = 0, syy = 0, sxy = 0;
        for (let k = 0; k < n; k++) { const a = hx[k] - mx, b = hy[k] - my; sxx += a * a; syy += b * b; sxy += a * b; }
        const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th);
        let ss = 0; for (let k = 0; k < n; k++) { const dv = -(hx[k] - mx) * uy + (hy[k] - my) * ux; ss += dv * dv; }
        const span = Math.hypot(hx[n - 1] - hx[0], hy[n - 1] - hy[0]);
        if (span >= 6 && Math.sqrt(ss / n) < 0.08 + 0.03 * wRun) lineFit = { mx, my, ux, uy };
      };
      for (let guard = 0; guard < 1e6; guard++) {
        // raza de căutare ~ distanța dintre eșantioane la scara punctului; dacă nu se găsește nimic,
        // se mai încearcă o dată cu raza dublă (linia poate continua la o scară mai grosieră)
        const r = (1.2 * P.d[cur] + 1.5) * widen, R = Math.ceil(r);
        const cx = Math.round(P.x[cur]), cy = Math.round(P.y[cur]);
        const latTol = Math.max(0.8, 0.5 * widOf(cur));
        let best = -1, bestCost = Infinity;
        const seen = [];
        for (let yy = Math.max(0, cy - R); yy <= Math.min(h - 1, cy + R); yy++) {
          for (let xx = Math.max(0, cx - R); xx <= Math.min(w - 1, cx + R); xx++) for (const map of maps) {
            const q = map[yy * w + xx];
            if (q < 0 || q === cur || P.kind[q] !== 0 || used[q] === 2) continue;
            if (P.pol[q] !== P.pol[cur] || P.S[q] < lowOf(q)) continue;
            const vx = P.x[q] - P.x[cur], vy = P.y[q] - P.y[cur], dist = Math.hypot(vx, vy);
            if (dist > r) continue;
            let c = -P.ny[q] * dx + P.nx[q] * dy;
            if (o.edge) { if (c <= 0) continue; } else c = Math.abs(c);
            const proj = vx * dx + vy * dy, lat = Math.abs(-vx * dy + vy * dx);
            if (!used[q] && c > cos15 && lat < latTol) seen.push(q, proj); // posibilă dublură
            if (c < cosTurn || dist < 1e-3 || proj / dist < 0.5) continue;
            // raza mărită e doar pentru a continua la o scară MAI GROSIERĂ (băț gros), nu pentru a sări
            // peste spațiu gol la aceeași scară
            if (widen > 1 && (P.d[q] <= P.d[cur] || dist > 1.2 * P.d[q] + 1.5)) continue;
            if (!o.edge && (widOf(q) > 1.8 * wRun + 0.6 || widOf(q) < 0.55 * wRun - 0.3)) continue;
            // nici contrastul nu sare brusc la jumătate (ar fi o altă linie, mai slabă, care trece pe acolo)
            if (!o.edge && cRun > 0 && P.c[q] > 0 && (P.c[q] < 0.5 * cRun || P.c[q] > 2 * cRun + 0.05)) continue;
            if (lineFit && Math.abs(-(P.x[q] - lineFit.mx) * lineFit.uy + (P.y[q] - lineFit.my) * lineFit.ux) > Math.max(0.6, 0.3 * wRun)) continue;
            const cost = dist + 2.5 * lat + 6 * (1 - c);
            if (cost < bestCost) { bestCost = cost; best = q; }
          }
        }
        // același traseu eșantionat de 2 ori (scări / pixeli vecini): absoarbe dublurile
        const pb = best >= 0 ? (P.x[best] - P.x[cur]) * dx + (P.y[best] - P.y[cur]) * dy : 0.6;
        for (let k = 0; k < seen.length; k += 2) if (seen[k] !== best && seen[k + 1] > -0.6 && seen[k + 1] < pb + 0.4) used[seen[k]] = 2;
        if (best < 0 && widen === 1 && maxD > 1) { widen = Math.min(2.5, (1.2 * maxD + 1.5) / (1.2 * P.d[cur] + 1.5)); if (widen > 1.05) continue; }
        widen = 1;
        if (best < 0 || used[best] === 1) break; // capăt, sau joncțiune cu o altă linie
        used[best] = 1; out.push(best);
        wHist.push(widOf(best)); if (wHist.length > 15) wHist.shift();
        wRun = median(wHist);
        if (P.c[best] > 0) { cHist.push(P.c[best]); if (cHist.length > 15) cHist.shift(); cRun = median(cHist); }
        hx.push(P.x[best]); hy.push(P.y[best]);
        while (hx.length > 3 && Math.hypot(hx[hx.length - 1] - hx[0], hy[hy.length - 1] - hy[0]) > 12) { hx.shift(); hy.shift(); }
        refit();
        let tx = -P.ny[best], ty = P.nx[best];
        if (tx * dx + ty * dy < 0) { tx = -tx; ty = -ty; }
        // direcție NETEZITĂ (memorie de ~2 pași): un cârlig brusc nu mai poate fi urmat
        let sx = 0.55 * dx + 0.45 * tx, sy = 0.55 * dy + 0.45 * ty;
        const sl = Math.hypot(sx, sy) || 1;
        dx = sx / sl; dy = sy / sl; cur = best;
      }
      return out;
    }

    const chains = [];
    for (const s of seeds) {
      if (used[s]) continue;
      used[s] = 1;
      const fw = follow(s, 1), bw = follow(s, -1);
      chains.push(bw.reverse().concat([s], fw));
    }
    return { chains, used };
  }

  // ------------------------------------------------------------------
  // 6. Măsurarea profilului transversal: centru + grosime SUB-PIXEL
  //    aria cernelii pe profil = grosime × contrast (merge și la anti-aliasing)
  // ------------------------------------------------------------------
  const _mpV = new Float64Array(2 * 321), _mpL = new Float64Array(321), _mpR = new Float64Array(321);
  function measureProfile(gray, w, h, x, y, nx, ny, sig, pol, searchR = 0.75) {
    const step = 0.25, so = Math.max(1.3 * sig + 1.5, searchR + 2), R = Math.min(80, so + sig + 2);
    const nS = Math.ceil(R / step), v = _mpV; // tampoane refolosite: funcția se cheamă de sute de mii de ori
    for (let k = -nS; k <= nS; k++) {
      const I = bilinear(gray, w, h, x + k * step * nx, y + k * step * ny);
      v[k + nS] = pol >= 0 ? 1 - I : I; // „cerneală”: valoare mare pe linie
    }
    const kO = Math.ceil(so / step);
    let nL = 0;
    for (let k = kO; k <= nS; k++) { _mpL[nL] = v[nS - k]; _mpR[nL] = v[nS + k]; nL++; }
    // fundalul fiecărei părți: nivelul „hârtiei” (percentila 25), nu media — o linie vecină care intră
    // în fereastră nu trebuie luată drept fundal
    const bgL = percentileN(_mpL, nL, 0.25), bgR = percentileN(_mpR, nL, 0.25);
    const base = (k) => bgL + (bgR - bgL) * (k + nS) / (2 * nS);
    let kc = 0, vc = -Infinity;
    const kS = Math.round(searchR / step);
    for (let k = -kS; k <= kS; k++) { const e = v[k + nS] - base(k); if (e > vc) { vc = e; kc = k; } }
    if (vc <= 0.01) return null;
    function walk(dir) {
      let mn = Infinity, last = kc;
      for (let k = kc; Math.abs(k) <= Math.min(nS, kO + 4); k += dir) {
        const e = v[k + nS] - base(k);
        if (e <= 0.04 * vc) return k;
        if (e > mn + 0.12 * vc + 0.01 && Math.abs(k - kc) * step > 0.5) return last; // urcă iar → altă linie
        if (e < mn) { mn = e; last = k; }
      }
      return last;
    }
    const kL = walk(-1), kR = walk(1);
    let A = 0, M1 = 0;
    for (let k = kL; k <= kR; k++) {
      const e = v[k + nS] - base(k);
      if (e > 0) { A += e * step; M1 += e * step * k * step; }
    }
    if (A <= 0) return null;
    return { off: M1 / A, A, c: vc };
  }

  // Contrastul MEDIU al corpului unei linii late W pe imaginea brută: media pe |s| ≤ W/2
  // minus media pe cele două margini exterioare. Nu cere cerneală fix în centru (un băț
  // fotografiat are luciu la mijloc), dar un gol dintre două liniuțe dă ~0.
  function bodyContrast(gray, w, h, x, y, nx, ny, W, pol, frac = 0.4) {
    const hw = Math.max(0.75, frac * W), o1 = 0.5 * W + 1, o2 = o1 + Math.max(2, 0.25 * W), st = Math.max(0.25, hw / 12);
    let b = 0, nb = 0, f = 0, nf = 0;
    for (let s = -o2; s <= o2 + 1e-9; s += st) {
      const a = Math.abs(s);
      if (a > hw && a < o1) continue;
      const I = bilinear(gray, w, h, x + s * nx, y + s * ny), v = pol >= 0 ? 1 - I : I;
      if (a <= hw) { b += v; nb++; } else { f += v; nf++; }
    }
    return nb && nf ? b / nb - f / nf : 0;
  }

  function measureBlob(gray, w, h, x, y, sig, pol) {
    const r = 1.3 * sig + 1.5, r2 = r + 2, ring = [];
    const x0 = Math.max(0, Math.floor(x - r2)), x1 = Math.min(w - 1, Math.ceil(x + r2));
    const y0 = Math.max(0, Math.floor(y - r2)), y1 = Math.min(h - 1, Math.ceil(y + r2));
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      const dd = Math.hypot(xx - x, yy - y);
      if (dd >= r && dd <= r2) ring.push(pol >= 0 ? 1 - gray[yy * w + xx] : gray[yy * w + xx]);
    }
    const bg = median(ring);
    let A = 0, mx = 0, my = 0, top = 0;
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      if (Math.hypot(xx - x, yy - y) >= r) continue;
      const e = (pol >= 0 ? 1 - gray[yy * w + xx] : gray[yy * w + xx]) - bg;
      if (e > 0) { A += e; mx += e * xx; my += e * yy; if (e > top) top = e; }
    }
    if (A <= 0 || top < 0.02) return null;
    return { x: mx / A, y: my / A, A, c: top };
  }

  // ------------------------------------------------------------------
  // 7. Lanțuri → obiecte cu puncte geometrice
  // ------------------------------------------------------------------
  function chainLen(pts) {
    let L = 0;
    for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    return L;
  }
  // aceeași lungime, ținută minte pentru un tablou care nu se mai schimbă (lanțurile din legarea golurilor)
  const _lenCache = new WeakMap();
  function chainLenC(pts) {
    const c = _lenCache.get(pts);
    if (c && c.n === pts.length && c.a === pts[0] && c.z === pts[pts.length - 1]) return c.L;
    const L = chainLen(pts);
    _lenCache.set(pts, { n: pts.length, a: pts[0], z: pts[pts.length - 1], L });
    return L;
  }

  // Capătul unui lanț: direcția spre exterior = dreapta potrivită (PCA) pe ultimii câțiva px,
  // iar poziția = proiecția capătului pe acea dreaptă (ignoră „cârligele” de la capete).
  function endInfo(ch, end) {
    const pts = ch.pts, n = pts.length;
    const E = end === 1 ? pts[n - 1] : pts[0];
    if (n < 2) return { x: E.x, y: E.y, dx: 0, dy: 0, len: 0, p: E };
    const Ltot = chainLen(pts);
    const Lw = Math.min(Math.max(6, 8 * (E.sig || 1)), 40, Math.max(2, 0.7 * Ltot));
    const win = [E];
    let acc = 0, i = end === 1 ? n - 1 : 0, prev = E;
    const stepI = end === 1 ? -1 : 1;
    while (true) {
      const ni = i + stepI;
      if (ni < 0 || ni >= n) break;
      acc += Math.hypot(pts[ni].x - prev.x, pts[ni].y - prev.y);
      prev = pts[ni]; i = ni; win.push(prev);
      if (acc >= Lw) break;
    }
    let mx = 0, my = 0;
    for (const p of win) { mx += p.x; my += p.y; }
    mx /= win.length; my /= win.length;
    let sxx = 0, syy = 0, sxy = 0;
    for (const p of win) { const a = p.x - mx, b = p.y - my; sxx += a * a; syy += b * b; sxy += a * b; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    let ux = Math.cos(th), uy = Math.sin(th);
    const far = win[win.length - 1];
    if ((E.x - far.x) * ux + (E.y - far.y) * uy < 0) { ux = -ux; uy = -uy; }
    const span = Math.hypot(E.x - far.x, E.y - far.y);
    if (span < 1e-6) return { x: E.x, y: E.y, dx: 0, dy: 0, len: 0, p: E };
    const t = (E.x - mx) * ux + (E.y - my) * uy;
    return { x: mx + t * ux, y: my + t * uy, dx: ux, dy: uy, len: span, p: E };
  }

  // Punctele găsite la scări GROSIERE (bețe groase, fotografii) au poziția mai nesigură: luciul și
  // textura mută centrul de masă cu 1-3 px. Se mediază de-a lungul lanțului, pe o fereastră cât
  // jumătate din grosime. Punctele fine (d = 1) rămân neatinse, cu precizia lor sub-pixel.
  function smoothCoarse(ch) {
    const pts = ch.pts, n = pts.length;
    if (n < 3 || !pts.some((p) => p.d > 1)) return;
    const s = arcLengths(pts), X = pts.map((p) => p.x), Y = pts.map((p) => p.y);
    let lo = 0, hi = 0, sx = 0, sy = 0;
    // fereastră glisantă cu jumătate de lățime variabilă: se recalculează simplu (n mic)
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      if (p.d <= 1) continue;
      const half = Math.max(1.5 * p.d, 0.5 * (p.c > 0 ? p.A / p.c : 0));
      sx = 0; sy = 0; let c = 0;
      for (lo = i; lo > 0 && s[i] - s[lo - 1] <= half; lo--);
      for (hi = i; hi < n - 1 && s[hi + 1] - s[i] <= half; hi++);
      for (let j = lo; j <= hi; j++) { sx += X[j]; sy += Y[j]; c++; }
      p.x = sx / c; p.y = sy / c;
    }
  }

  // Taie „cârligele” de la capete: ultimele puncte care ies lateral din direcția lanțului
  // (apar la capetele drepte/colțurile unei linii groase). Se taie cel mult ~3 px.
  function trimHooks(ch) {
    // 1) punctele de pe „capacul” liniei: profil transversal mult mai subțire decât linia
    const mw = median(ch.pts.filter((p) => p.wid > 0).map((p) => p.wid));
    if (mw > 0) {
      for (let g = 0; g < 4 && ch.pts.length > 3 && ch.pts[ch.pts.length - 1].wid < 0.55 * mw; g++) ch.pts.pop();
      for (let g = 0; g < 4 && ch.pts.length > 3 && ch.pts[0].wid < 0.55 * mw; g++) ch.pts.shift();
      ch.pts[0] = Object.assign({}, ch.pts[0], { gap: false });
    }
    // 2) cârlige geometrice
    for (let end = 0; end <= 1; end++) {
      for (let guard = 0; guard < 12; guard++) {
        const pts = ch.pts, n = pts.length;
        if (n < 6) break;
        const E = end === 1 ? pts[n - 1] : pts[0];
        const idx = (k) => (end === 1 ? n - 1 - k : k);
        // dreapta de referință: punctele de la 2 px până la ~10 px de capăt
        let acc = 0, k = 1; const ref = [];
        for (; k < n; k++) {
          acc += Math.hypot(pts[idx(k)].x - pts[idx(k - 1)].x, pts[idx(k)].y - pts[idx(k - 1)].y);
          if (acc >= 2) ref.push(pts[idx(k)]);
          if (acc >= 10 || k >= n / 2) break;
        }
        if (ref.length < 3) break;
        let mx = 0, my = 0; for (const p of ref) { mx += p.x; my += p.y; } mx /= ref.length; my /= ref.length;
        let sxx = 0, syy = 0, sxy = 0;
        for (const p of ref) { const a = p.x - mx, b = p.y - my; sxx += a * a; syy += b * b; sxy += a * b; }
        const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th);
        const off = Math.abs(-(E.x - mx) * uy + (E.y - my) * ux);
        const lim = 0.3 + 0.25 * Math.max(1, E.wid || 1);
        if (off <= lim) break;
        if (end === 1) pts.pop(); else { pts.shift(); pts[0] = Object.assign({}, pts[0], { gap: false }); }
      }
    }
  }

  // Elimină trasee duplicate (aceeași linie urmărită de două ori, paralel, la <1 px).
  // Cel mai lung lanț „revendică” pixelii; restul își pierd porțiunile deja revendicate
  // cu aceeași direcție. O linie care doar TRAVERSEAZĂ (altă direcție) nu e afectată.
  function dedupe(objs, w, h) {
    objs.sort((a, b) => chainLen(b.pts) - chainLen(a.pts));
    const claim = new Uint8Array(w * h), cAng = new Float32Array(w * h);
    const out = [];
    const tang = (pts, i) => {
      const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)];
      return Math.atan2(b.y - a.y, b.x - a.x);
    };
    for (const ch of objs) {
      const pts = ch.pts, n = pts.length, dup = new Uint8Array(n);
      let nd = 0;
      for (let i = 0; i < n; i++) {
        const p = pts[i], r = Math.max(1.5, 0.5 * (p.wid || 0)), R = Math.ceil(r);
        const ta = tang(pts, i), cx = Math.round(p.x), cy = Math.round(p.y);
        search: for (let yy = Math.max(0, cy - R); yy <= Math.min(h - 1, cy + R); yy++) {
          for (let xx = Math.max(0, cx - R); xx <= Math.min(w - 1, cx + R); xx++) {
            const k = yy * w + xx;
            if (!claim[k] || Math.hypot(xx - p.x, yy - p.y) > r) continue;
            let da = Math.abs(ta - cAng[k]) % Math.PI; da = Math.min(da, Math.PI - da);
            if (da < 15 * DEG) { dup[i] = 1; nd++; break search; }
          }
        }
      }
      if (nd > 0.7 * n) continue;
      // păstrează porțiunile nerevendicate
      let run = [];
      const flush = () => { if (run.length >= 2) out.push({ pts: run, closed: false }); run = []; };
      for (let i = 0; i < n; i++) {
        if (dup[i]) { flush(); continue; }
        run.push(run.length === 0 ? Object.assign({}, pts[i], { gap: false }) : pts[i]);
      }
      if (nd === 0 && ch.closed) { out.push(ch); run = []; } else flush();
      for (let i = 0; i < n; i++) {
        if (dup[i]) continue;
        const k = Math.round(pts[i].y) * w + Math.round(pts[i].x);
        if (k >= 0 && k < w * h) { claim[k] = 1; cAng[k] = tang(pts, i); }
      }
    }
    out.claim = claim;
    return out;
  }
  function nearClaim(claim, w, h, x, y, r) {
    const R = Math.ceil(r), cx = Math.round(x), cy = Math.round(y);
    for (let yy = Math.max(0, cy - R); yy <= Math.min(h - 1, cy + R); yy++)
      for (let xx = Math.max(0, cx - R); xx <= Math.min(w - 1, cx + R); xx++)
        if (claim[yy * w + xx] && Math.hypot(xx - x, yy - y) <= r) return true;
    return false;
  }

  // ------------------------------------------------------------------
  // 8. PUNȚI PESTE GOLURI: capete care se continuă unul pe altul
  //    + linii punctate făcute din puncte separate
  // ------------------------------------------------------------------
  function bridge(chains, tokens, o) {
    const maxGap = o.maxGap, baseTol = o.gapAngle * DEG;
    if (maxGap <= 0) return chains;
    let live = chains.slice();

    const compatible = (a, b) => {
      if (o.edge) return a.p.nx * b.p.nx + a.p.ny * b.p.ny > Math.cos(45 * DEG);
      if (a.p.pol !== b.p.pol) return false;
      const wa = a.mw, wb = b.mw;
      if (wa > 0 && wb > 0 && Math.max(wa, wb) / Math.min(wa, wb) > 2.2) return false;
      return true;
    };

    // 8a. capăt-cu-capăt, cel mai bun scor primul, repetat până nu mai schimbă nimic
    function joinEnds() {
    let total = 0;
    // după prima tură se verifică doar perechile în care intră un lanț NOU (născut din legarea de la tura
    // trecută): două lanțuri neschimbate au fost deja comparate, iar rezultatul nu se schimbă
    let fresh = null;
    for (let pass = 0; pass < 40; pass++) {
      const ends = [];
      live.forEach((ch, ci) => {
        if (ch.closed || ch.pts.length < 2) return;
        const mw = median(ch.pts.filter((p) => p.wid > 0).map((p) => p.wid)), tl = !!ch.tokenLine;
        ends.push({ ci, end: 0, mw, tokenLine: tl, ...endInfo(ch, 0) });
        ends.push({ ci, end: 1, mw, tokenLine: tl, ...endInfo(ch, 1) });
      });
      // o linie lungă, cu direcție sigură, poate sări un gol mai mare (o porțiune acoperită de
      // altceva) decât o liniuță scurtă: până la 1/4 din lungimea ei, cel mult 3 × golul maxim
      const lens = live.map((ch) => chainLenC(ch.pts));
      const gapLim = (a, b) => Math.max(maxGap, Math.min(3 * maxGap, 0.25 * Math.min(lens[a.ci], lens[b.ci])));
      // Un gol ALB (hârtie) se sare doar dacă nu e mai lung decât bucățile pe care le leagă (liniuțele unei
      // linii întrerupte da; două bare de la diezi vecini nu). Un gol ACOPERIT de cerneală (o tijă care
      // taie bara, o linie care trece peste) se sare ca înainte.
      const whiteOK = (a, b, dist) => {
        const mn = Math.min(lens[a.ci], lens[b.ci]), mw = Math.max(1, a.mw || 0, b.mw || 0);
        if (mn >= 4 * maxGap) return true;                       // linii lungi: regula de mai sus
        // o bucată abia mai lungă decât lată e o pată (cap de notă), nu o bucată de linie: nu se leagă
        const blob = (e) => !e.tokenLine && (e.mw || 0) > 2 && lens[e.ci] + e.mw < 2.5 * e.mw;
        if (blob(a) || blob(b)) return false;
        if (!o.covered) return true;
        // acoperit: doar cât o tijă care taie bara (nu peste o altă bucată a aceleiași linii)
        // (lățimea relevantă e a bucății mai subțiri: o tijă care taie o bară e îngustă)
        if (o.covered(a, b)) { const mt = Math.max(1, Math.min(a.mw || 1, b.mw || 1)); return dist <= Math.max(3 * mt + 4, 0.8 * mn + mt + 3); }
        // peste alb se sare doar între capete CURATE: dacă cerneala continuă dincolo de capăt (vârful subțire
        // al unui legato pe care urmărirea nu l-a prins), golul nu e între două liniuțe ale aceleiași linii
        if (o.turnsAway && !(a.tokenLine || b.tokenLine) && dist > 2 &&
            (o.turnsAway(a, (b.x - a.x) / dist, (b.y - a.y) / dist) || o.turnsAway(b, (a.x - b.x) / dist, (a.y - b.y) / dist))) return false;
        // peste hârtie albă se leagă doar LINIUȚE (bucăți alungite, de ~4× mai lungi decât late), cu goluri
        // cel mult cât liniuța; barele scurte și groase (diezi) nu se leagă între ele peste alb
        if (mn + mw < 3 * mw && !(a.tokenLine || b.tokenLine)) return false;
        return Math.max(0, dist - mw - 1) <= Math.max(mw + 1, 0.9 * mn);
      };
      const cell = Math.max(4, 3 * maxGap), grid = new Map();
      ends.forEach((e, k) => {
        const key = Math.floor(e.x / cell) + ',' + Math.floor(e.y / cell);
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(k);
      });
      const cands = [];
      const isFresh = (e) => !fresh || fresh.has(live[e.ci]);
      ends.forEach((e0, k0) => {
        if (!isFresh(e0)) return;
        const gx = Math.floor(e0.x / cell), gy = Math.floor(e0.y / cell);
        for (let yy = gy - 1; yy <= gy + 1; yy++) for (let xx = gx - 1; xx <= gx + 1; xx++) {
          const lst = grid.get(xx + ',' + yy); if (!lst) continue;
          for (const k1 of lst) {
            if (k1 === k0 || (k1 < k0 && isFresh(ends[k1]))) continue; // perechea se vede o singură dată
            const ka = Math.min(k0, k1), kb = Math.max(k0, k1), a = ends[ka], b = ends[kb];
            if (a.ci === b.ci) {
              // închiderea unei bucle (cerc cu gol)
              if (chainLen(live[a.ci].pts) < 3 * maxGap) continue;
            }
            if (a.len === 0 || b.len === 0) continue;
            const vx = b.x - a.x, vy = b.y - a.y, dist = Math.hypot(vx, vy);
            if (dist > gapLim(a, b)) continue;
            if (!compatible(a, b)) continue;
            const tolA = baseTol + Math.atan2(1, a.len), tolB = baseTol + Math.atan2(1, b.len);
            // cele două capete trebuie să fie paralele (în limita celui mai „nesigur” dintre ele)
            const par = angBetween(a.dx, a.dy, -b.dx, -b.dy);
            if (par > Math.max(tolA, tolB)) continue;
            let score;
            if (dist < 1.0) score = dist + par;
            else {
              // celălalt capăt trebuie să fie pe prelungire: abatere laterală mică
              // (la goluri scurte contează abaterea în px, la goluri lungi unghiul)
              const latAbs = 0.5 * Math.max(1, a.mw || 0, b.mw || 0) + 0.5;
              const latA = Math.abs(-vx * a.dy + vy * a.dx), latB = Math.abs(-vx * b.dy + vy * b.dx);
              const fwdA = vx * a.dx + vy * a.dy, fwdB = -(vx * b.dx + vy * b.dy);
              if (fwdA < -latAbs || fwdB < -latAbs) continue;
              // bucățile scurte au direcție nesigură: atunci celălalt capăt trebuie să fie chiar pe prelungire
              const angA = a.len < 6 ? 0 : dist * Math.tan(tolA), angB = b.len < 6 ? 0 : dist * Math.tan(tolB);
              // ... dar niciodată mai mult de ~3 grosimi lateral: o linie acoperită (de o notă, de un acord) continuă pe
              // aceeași dreaptă; un salt de 10 px peste un acord e trecerea pe linia de portativ VECINĂ
              const capLat = 3 * Math.max(1, a.mw || 0, b.mw || 0) + 1;
              if (latA > Math.max(latAbs, Math.min(angA, capLat)) || latB > Math.max(latAbs, Math.min(angB, capLat))) continue;
              score = dist + 2 * (latA + latB) + par * dist;
            }
            // verificarea pe imagine (golul alb sau acoperit) e cea scumpă: la urmă, doar pentru perechile aliniate
            if (!whiteOK(a, b, dist)) continue;
            cands.push({ ka, kb, score });
          }
        }
      });
      cands.sort((p, q) => p.score - q.score);
      const endUsed = new Set(), chainTouched = new Set();
      let merged = 0;
      const next = [];
      const consumed = new Set();
      for (const c of cands) {
        const a = ends[c.ka], b = ends[c.kb];
        if (endUsed.has(c.ka) || endUsed.has(c.kb)) continue;
        if (chainTouched.has(a.ci) || chainTouched.has(b.ci)) continue; // o fuziune pe lanț pe tură
        endUsed.add(c.ka); endUsed.add(c.kb);
        chainTouched.add(a.ci); chainTouched.add(b.ci);
        if (a.ci === b.ci) { live[a.ci].closed = true; live[a.ci].gapClose = true; merged++; continue; }
        const A = live[a.ci], B = live[b.ci];
        const pa = a.end === 1 ? A.pts : A.pts.slice().reverse();
        const pb = b.end === 0 ? B.pts : B.pts.slice().reverse();
        const first = Object.assign({}, pb[0], { gap: true });
        next.push({ pts: pa.concat([first], pb.slice(1)), closed: false, tokenLine: !!(A.tokenLine && B.tokenLine) });
        consumed.add(a.ci); consumed.add(b.ci);
        merged++;
      }
      live = live.filter((_, i) => !consumed.has(i)).concat(next);
      fresh = new Set(next);
      total += merged;
      if (!merged) break;
    }
    return total;
    }

    const useTok = o.dotted && tokens.length > 0;

    // 8b. puncte izolate absorbite la capetele liniilor (continuă direcția)
    const free = tokens.map(() => true);
    const tcell = Math.max(4, maxGap), tgrid = new Map();
    tokens.forEach((t, k) => {
      const key = Math.floor(t.x / tcell) + ',' + Math.floor(t.y / tcell);
      if (!tgrid.has(key)) tgrid.set(key, []);
      tgrid.get(key).push(k);
    });
    const nearTokens = (x, y) => {
      const gx = Math.floor(x / tcell), gy = Math.floor(y / tcell), out = [];
      for (let yy = gy - 1; yy <= gy + 1; yy++) for (let xx = gx - 1; xx <= gx + 1; xx++) {
        const l = tgrid.get(xx + ',' + yy); if (l) for (const k of l) if (free[k]) out.push(k);
      }
      return out;
    };
    function spacingOf(ch) { // distanța medie între puncte-token consecutive
      const t = ch.pts.filter((p) => p.tok);
      if (t.length < 2) return 0;
      let s = 0; for (let i = 1; i < t.length; i++) s += Math.hypot(t[i].x - t[i - 1].x, t[i].y - t[i - 1].y);
      return s / (t.length - 1);
    }
    function grow(ch) {
      let grew = false;
      for (let end = 0; end <= 1; end++) {
        for (let it = 0; it < 10000; it++) {
          if (ch.closed) break;
          const e = endInfo(ch, end);
          if (e.len === 0) break;
          // la o linie plină, direcția și linia de referință vin DOAR din partea plină (punctele absorbite
          // nu au voie să-i schimbe direcția, altfel linia „cotește” din punct în punct)
          if (!ch.tokenLine) {
            const solid = ch.pts.filter((p) => !p.tok);
            if (solid.length >= 2) {
              const es = endInfo({ pts: solid }, end);
              if (es.len > 0) { e.dx = es.dx; e.dy = es.dy; e.refX = es.x; e.refY = es.y; e.len = es.len; }
            }
          }
          const sp = ch.tokenLine ? spacingOf(ch) : 0;
          // o linie plină care e de fapt o pată (abia mai lungă decât lată, ex. un cap de notă) nu „crește”
          let solidLen = 0;
          if (!ch.tokenLine) {
            const solid = ch.pts.filter((p) => !p.tok), mwS = median(solid.filter((p) => p.wid > 0).map((p) => p.wid));
            solidLen = chainLen(solid);
            if (mwS > 2 && solidLen + mwS < 2.5 * mwS) break;
          }
          const tol = baseTol + Math.atan2(1, e.len);
          let best = -1, bd = Infinity;
          for (const k of nearTokens(e.x, e.y)) {
            const t = tokens[k];
            if (!o.edge && t.pol !== e.p.pol) continue;
            const vx = t.x - e.x, vy = t.y - e.y, dist = Math.hypot(vx, vy);
            if (dist > maxGap || dist < 0.5) continue;
            if (!ch.tokenLine && dist > Math.max(6, 0.6 * solidLen)) continue; // un punct nu e mai departe decât linia e de lungă
            if (sp > 0 && (dist > 1.6 * sp || dist < 0.55 * sp)) continue;
            if (ch.tokenLine && Math.max(t.sig, e.p.sig) / Math.min(t.sig, e.p.sig) > 2.01) continue;
            if (angBetween(e.dx, e.dy, vx / dist, vy / dist) > tol) continue;
            // la o linie din puncte se tolerează mai mult; la o linie plină, pata trebuie să fie
            // exact pe prelungire și de aceeași mărime (altfel e o pată de la o intersecție → „cârlig”)
            const mw = Math.max(1, e.p.wid || 1);
            const latMax = ch.tokenLine ? Math.max(1.5, 0.2 * dist) : Math.max(0.75, 0.35 * mw + 0.5);
            if (Math.abs(-vx * e.dy + vy * e.dx) > latMax) continue;
            if (e.refX !== undefined && Math.abs(-(t.x - e.refX) * e.dy + (t.y - e.refY) * e.dx) > latMax) continue;
            if (!ch.tokenLine && (t.wid > 2.2 * mw + 1 || t.wid < 0.4 * mw)) continue;
            // o linie PLINĂ nu „sare” la un punct peste hârtie albă: doar dacă e lipit de capăt sau golul e cerneală
            if (!ch.tokenLine && dist > mw + 3 && !(o.covered && o.covered(e, { x: t.x, y: t.y }))) continue;
            if (dist < bd) { bd = dist; best = k; }
          }
          if (best < 0) break;
          free[best] = false; grew = true;
          const t = tokens[best];
          const np = { x: t.x, y: t.y, nx: -e.dy, ny: e.dx, S: t.S, sig: t.sig, pol: t.pol, wid: t.wid, A: 0, c: t.c, tok: true, gap: true };
          if (end === 1) ch.pts.push(np);
          else { ch.pts[0].gap = true; np.gap = false; ch.pts.unshift(np); }
        }
      }
      return grew;
    }
    // 8c. linii formate DOAR din puncte: ≥3 puncte coliniare, spațiere regulată
    const order = tokens.map((_, k) => k).sort((a, b) => tokens[b].S - tokens[a].S);
    function seedTokenLines() {
    let made0 = 0;
    for (const ka of order) {
      if (!free[ka]) continue;
      const a = tokens[ka];
      const nb = nearTokens(a.x, a.y).filter((k) => k !== ka)
        .map((k) => ({ k, d: Math.hypot(tokens[k].x - a.x, tokens[k].y - a.y) }))
        .filter((z) => z.d <= maxGap && z.d >= 1).sort((p, q) => p.d - q.d);
      let made = null;
      for (const { k: kb, d: dab } of nb) {
        const b = tokens[kb];
        if (b.pol !== a.pol || Math.max(a.sig, b.sig) / Math.min(a.sig, b.sig) > 2.01) continue;
        if (Math.max(a.wid, b.wid) / Math.max(0.5, Math.min(a.wid, b.wid)) > 1.7) continue;
        const ux = (b.x - a.x) / dab, uy = (b.y - a.y) / dab;
        let bestC = -1, bestA = Infinity;
        for (const kc of nearTokens(b.x, b.y)) {
          if (kc === ka || kc === kb) continue;
          const c = tokens[kc];
          if (c.pol !== a.pol || Math.max(c.sig, b.sig) / Math.min(c.sig, b.sig) > 2.01) continue;
          if (Math.max(c.wid, b.wid) / Math.max(0.5, Math.min(c.wid, b.wid)) > 1.7) continue;
          const vx = c.x - b.x, vy = c.y - b.y, dbc = Math.hypot(vx, vy);
          if (dbc > maxGap || dbc < 0.6 * dab || dbc > 1.6 * dab) continue;
          const an = angBetween(ux, uy, vx / dbc, vy / dbc);
          if (an > baseTol * 0.7 || Math.abs(-vx * uy + vy * ux) > Math.max(1, 0.15 * dbc)) continue;
          if (an < bestA) { bestA = an; bestC = kc; }
        }
        if (bestC >= 0) { made = [ka, kb, bestC]; break; }
      }
      if (!made) continue;
      made.forEach((k) => { free[k] = false; });
      const pts = made.map((k, i) => {
        const t = tokens[k];
        return { x: t.x, y: t.y, nx: 0, ny: 0, S: t.S, sig: t.sig, pol: t.pol, wid: t.wid, A: 0, c: t.c, tok: true, gap: i > 0 };
      });
      const ch = { pts, closed: false, tokenLine: true };
      grow(ch);
      live.push(ch);
      made0++;
    }
    return made0;
    }

    // bucla principală: punți → puncte la capete → linii din puncte, până nu se mai schimbă nimic
    for (let round = 0; round < 8; round++) {
      let changed = joinEnds();
      if (useTok) {
        for (const ch of live) if (grow(ch)) changed++;
        changed += seedTokenLines();
      }
      if (!changed) break;
    }
    return live;
  }

  // ------------------------------------------------------------------
  // 9. Despicare la COLȚURI + clasificare DREAPTĂ / CURBĂ
  // ------------------------------------------------------------------
  function arcLengths(pts) {
    const s = new Float64Array(pts.length);
    for (let i = 1; i < pts.length; i++) s[i] = s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    return s;
  }
  function pointAt(pts, s, t) {
    if (t <= 0) return pts[0];
    if (t >= s[s.length - 1]) return pts[pts.length - 1];
    let lo = 0, hi = s.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m] <= t) lo = m; else hi = m; }
    const f = (t - s[lo]) / Math.max(1e-9, s[hi] - s[lo]);
    return { x: pts[lo].x + f * (pts[hi].x - pts[lo].x), y: pts[lo].y + f * (pts[hi].y - pts[lo].y) };
  }
  function turnAt(pts, s, i, W) {
    const P = pts[i], A = pointAt(pts, s, s[i] - W), B = pointAt(pts, s, s[i] + W);
    const ax = P.x - A.x, ay = P.y - A.y, bx = B.x - P.x, by = B.y - P.y;
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    if (la < 1e-6 || lb < 1e-6) return 0;
    return angBetween(ax / la, ay / la, bx / lb, by / lb);
  }

  function splitCorners(pts, W, thetaC) {
    const n = pts.length, s = arcLengths(pts), L = s[n - 1];
    if (n < 5 || L < 4 * W) return [pts];
    const t1 = new Float64Array(n), cand = [];
    for (let i = 0; i < n; i++) {
      if (s[i] < W || s[i] > L - W) continue;
      t1[i] = turnAt(pts, s, i, W);
      if (t1[i] < thetaC) continue;
      if (s[i] >= 2 * W && s[i] <= L - 2 * W) {
        const t2 = turnAt(pts, s, i, 2 * W);
        if (t2 > 1.6 * t1[i]) continue; // cotitura crește cu fereastra → curbă lină, nu colț
      }
      // un colț adevărat schimbă direcția și pe termen lung (un zig-zag local, de ex. la o
      // intersecție, revine la direcția inițială)
      const Wb = Math.min(4 * W, s[i], L - s[i]);
      if (Wb > W && turnAt(pts, s, i, Wb) < 0.7 * thetaC) continue;
      cand.push(i);
    }
    // păstrează doar maximul local (în ±W)
    const cuts = [];
    for (const i of cand) {
      let isMax = true;
      for (const j of cand) if (j !== i && Math.abs(s[j] - s[i]) <= W && (t1[j] > t1[i] || (t1[j] === t1[i] && j < i))) { isMax = false; break; }
      if (isMax) cuts.push(i);
    }
    if (!cuts.length) return [pts];
    const out = []; let start = 0;
    for (const c of cuts) { out.push(pts.slice(start, c + 1)); start = c; }
    out.push(pts.slice(start));
    return out.map((p, k) => (k > 0 ? [Object.assign({}, p[0], { gap: false })].concat(p.slice(1)) : p));
  }

  function fitLine(pts) {
    const n = pts.length;
    let mx = 0, my = 0;
    for (const p of pts) { mx += p.x; my += p.y; }
    mx /= n; my /= n;
    let sxx = 0, syy = 0, sxy = 0;
    for (const p of pts) { const dx = p.x - mx, dy = p.y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th);
    let maxDev = 0, ss = 0, tmin = Infinity, tmax = -Infinity;
    for (const p of pts) {
      const dx = p.x - mx, dy = p.y - my, dv = -dx * uy + dy * ux, t = dx * ux + dy * uy;
      ss += dv * dv; if (Math.abs(dv) > maxDev) maxDev = Math.abs(dv);
      if (t < tmin) tmin = t; if (t > tmax) tmax = t;
    }
    // orientează segmentul în sensul lanțului (de la primul la ultimul punct)
    const tf = (pts[0].x - mx) * ux + (pts[0].y - my) * uy, tl = (pts[n - 1].x - mx) * ux + (pts[n - 1].y - my) * uy;
    const t0 = tf <= tl ? tmin : tmax, t1 = tf <= tl ? tmax : tmin;
    return {
      x1: mx + t0 * ux, y1: my + t0 * uy, x2: mx + t1 * ux, y2: my + t1 * uy,
      maxDev, rms: Math.sqrt(ss / n), ux, uy,
    };
  }

  function fitCircle(pts) { // Kåsa: x²+y² + Dx + Ey + F = 0, prin cele mai mici pătrate
    const n = pts.length; if (n < 5) return null;
    let mx = 0, my = 0; for (const p of pts) { mx += p.x; my += p.y; } mx /= n; my /= n;
    let suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
    for (const p of pts) {
      const u = p.x - mx, v = p.y - my;
      suu += u * u; svv += v * v; suv += u * v;
      suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u;
    }
    const det = suu * svv - suv * suv; if (Math.abs(det) < 1e-9) return null;
    const bu = 0.5 * (suuu + suvv), bv = 0.5 * (svvv + svuu);
    const uc = (bu * svv - bv * suv) / det, vc = (svv * 0 + suu * bv - suv * bu) / det;
    const R = Math.sqrt(uc * uc + vc * vc + (suu + svv) / n);
    const cx = uc + mx, cy = vc + my;
    let ss = 0; for (const p of pts) { const e = Math.hypot(p.x - cx, p.y - cy) - R; ss += e * e; }
    return { cx, cy, r: R, rms: Math.sqrt(ss / n) };
  }

  // ------------------------------------------------------------------
  // 10. Conducta completă
  // ------------------------------------------------------------------
  const DEFAULTS = {
    mode: 'lines',        // 'lines' (trasee) | 'edges' (margini / contururi)
    polarity: 'auto',     // 'auto' | 'dark' | 'light' | 'both'
    minWidth: 1,          // grosime minimă căutată (px)
    maxWidth: 24,         // grosime maximă căutată (px)
    contrast: 0.08,       // contrast minim (0..1)
    edgeSigma: 1.2,       // netezire pentru margini
    maxGap: 20,           // gol maxim peste care se face punte (px), 0 = fără
    gapAngle: 12,         // toleranță de unghi la punți (grade)
    dotted: true,         // linii din puncte separate
    minLength: 5,         // lungime minimă raportată (px)
    straightTol: 1.5,     // abatere max. de la dreaptă (px) pentru „dreaptă”
    cornerAngle: 35,      // cotitură bruscă ≥ atât → colț → se despică (grade), 0 = nu
    maxTurn: 30,          // cotitura maximă între 2 puncte vecine la urmărire (grade)
    commonInk: false,     // grosime sub-pixel: presupune aceeași cerneală pentru toate liniile
    maxSize: 1600,        // latura maximă procesată (px); 0 = originală
    autoNoise: true,      // ridică pragurile automat pe imagini cu zgomot / textură
    innerDetail: false,   // ignoră detaliile (luciu, textură) din interiorul liniilor groase
    peel: true,           // a doua trecere: linii ascunse sub alte linii (desene, partituri)
    skeleton: true,       // scheletul formelor rămase neexplicate (litere, chei)
    blobs: true,          // petele (capete de note, puncte): raportate separat, nu ca linii
    rings: true,          // inelele (cerneală ovală în jurul unei găuri albe): o singură curbă închisă
  };

  function detectStage(gray, w, h, o, progress) {
    const N = w * h, acc = newAcc(N), buf = [];
    const noise = o.fixedNoise !== undefined ? o.fixedNoise : o.autoNoise ? estimateNoise(gray, w, h) : 0;
    o.noiseSigma = noise;
    for (let i = 0; i < 8; i++) buf.push(new Float32Array(N));
    let pol = 0, scales = [];
    if (o.mode === 'edges') {
      progress && progress('margini', 0.2);
      scanEdges(gray, w, h, o.edgeSigma, o.thrLow, acc, buf, noise, o.noiseLow);
      scales = [o.edgeSigma];
    } else {
      if (o.polarity === 'dark') pol = 1;
      else if (o.polarity === 'light') pol = -1;
      else if (o.polarity === 'both') pol = 0;
      else { // auto: fundalul e culoarea majoritară
        const sample = []; for (let i = 0; i < N; i += Math.max(1, (N / 20000) | 0)) sample.push(gray[i]);
        pol = median(sample) >= 0.5 ? 1 : -1;
      }
      scales = scaleList(o.minWidth, o.maxWidth);
      scales.forEach((s, k) => {
        progress && progress('scara σ=' + s.toFixed(2), 0.05 + 0.7 * k / scales.length);
        scanRidgeScale(gray, w, h, s, pol, o.thrLow, acc, buf, noise, o.noiseLow);
      });
    }
    progress && progress('curățare', 0.78);
    const { P, G } = collect(acc, w, h, o.thrLow);
    let alive = P.n;
    P.A = new Float32Array(P.n); P.c = new Float32Array(P.n);
    if (o.mode !== 'edges') {
      progress && progress('verificare pe profil brut', 0.8);
      validate(gray, w, h, P, G, o);
      alive = suppress(P, G, w, h, o);
    }
    return { P, G, pol, scales, rawPoints: P.n, alivePoints: alive, noise };
  }

  // Fiecare punct candidat e verificat pe imaginea BRUTĂ (nenetezită): de-a lungul normalei
  // trebuie să existe cerneală cu contrast suficient. Altfel e doar „ceață” de la netezire
  // (prelungiri dincolo de capete, punți false între obiecte apropiate) și dispare.
  // Tot aici se rafinează poziția (centrul de masă al profilului) și se măsoară aria.
  function validate(gray, w, h, P, G, o) {
    const cMin = Math.max(0.6 * o.contrast, 2.5 * (o.noiseSigma || 0));
    const ds = new Map(); // imaginea mediată pe blocuri d×d (textura mai mică de d px dispare)
    const level = (d) => { if (!ds.has(d)) ds.set(d, boxDown(gray, w, h, d)); return ds.get(d); };
    let alive = 0;
    for (let i = 0; i < P.n; i++) {
      if (!isAlive(P, G, i)) continue;
      let ok = false;
      if (P.kind[i] === 0) {
        const d = P.d[i];
        // la scările grosiere poziția inițială poate fi în eroare cu până la d/2 px → caută mai larg
        let m = measureProfile(gray, w, h, P.x[i], P.y[i], P.nx[i], P.ny[i], P.sig[i], P.pol[i], d > 1 ? 0.5 * d + 0.75 : 0.75);
        let fog = false;
        if (d > 1) {
          // la scară mare: măsoară pe imaginea mediată (robust la luciu / textură din interiorul liniei)
          const L = level(d), h2 = (d - 1) / 2;
          const md = measureProfile(L.img, L.W, L.H, (P.x[i] - h2) / d, (P.y[i] - h2) / d, P.nx[i], P.ny[i], P.sig[i] / d, P.pol[i]);
          const mm = md && { off: md.off * d, A: md.A * d, c: md.c };
          // trebuie să existe cerneală reală și în imaginea brută, pe corpul liniei
          // (altfel e „ceață” de la netezire, de exemplu golul dintre două liniuțe)
          const Wd = mm ? mm.A / mm.c : 0;
          const bc = mm ? bodyContrast(gray, w, h, P.x[i] + mm.off * P.nx[i], P.y[i] + mm.off * P.ny[i], P.nx[i], P.ny[i], Wd, P.pol[i]) : 0;
          // ... și în CENTRUL ei: două linii subțiri paralele, apropiate (ex. liniile unui portativ),
          // la scară mare par o singură linie groasă cu centrul ALB între ele → „fantomă”, se aruncă
          const cc = mm ? bodyContrast(gray, w, h, P.x[i] + mm.off * P.nx[i], P.y[i] + mm.off * P.ny[i], P.nx[i], P.ny[i], Wd, P.pol[i], 0.15) : 0;
          if (!mm || bc < Math.max(0.5 * cMin, 0.4 * mm.c) || cc < 0.15 * mm.c) { m = null; fog = !!mm; }
          // Dacă profilul brut a „văzut” toată cerneala (aceeași arie ca pe imaginea mediată) se crede
          // măsurătoarea brută, inclusiv grosimea: o linie subțire nu trece drept linie groasă.
          // Dacă a văzut doar o parte (luciu, textură care rupe profilul), se folosește cea mediată.
          else if (!(m && m.A >= 0.7 * mm.A)) m = mm;
        }
        // ... și PLINĂ: dacă pe dinăuntru are goluri albe (cerneală, hârtie, cerneală), sunt mai multe linii
        // lipite (grinzile unui grup de note de 1/32, despărțite de câte un pixel alb), nu una groasă
        if (m && m.c > 0 && m.A / m.c >= 5) {
          const Wm = m.A / m.c, cx0 = P.x[i] + m.off * P.nx[i], cy0 = P.y[i] + m.off * P.ny[i];
          const pa = bilinear(gray, w, h, cx0 + P.nx[i] * (Wm / 2 + 1.5), cy0 + P.ny[i] * (Wm / 2 + 1.5));
          const pb = bilinear(gray, w, h, cx0 - P.nx[i] * (Wm / 2 + 1.5), cy0 - P.ny[i] * (Wm / 2 + 1.5));
          const paper = P.pol[i] >= 0 ? Math.max(pa, pb) : Math.min(pa, pb);
          const inkF = (t) => { const I = bilinear(gray, w, h, cx0 + P.nx[i] * t, cy0 + P.ny[i] * t); return (P.pol[i] >= 0 ? paper - I : I - paper) / m.c; };
          const prof = []; for (let t = -Wm / 2 + 0.5; t <= Wm / 2 - 0.5 + 1e-9; t += 0.5) prof.push(inkF(t));
          let gaps = 0, seenInk = false, inGap = false;
          for (let k = 0; k < prof.length; k++) {
            if (prof[k] >= 0.6) { if (inGap) gaps++; seenInk = true; inGap = false; }
            else if (prof[k] < 0.3 && seenInk) inGap = true;
          }
          // (rămâne până după suprimare: mai șterge ceața de scară mare din jur, dar nu și liniile fine din el)
          if (gaps >= 1) { P.striped = P.striped || new Uint8Array(P.n); P.striped[i] = 1; }
        }
        // + grosimea reală trebuie să fie pe măsura scării la care a fost găsit punctul
        //   (o linie subțire „găsită” la scară mare = ceață între obiecte apropiate)
        // (centrul de masă se poate muta față de centrul Steger: mult la linii late cu profil asimetric
        //  — umbră pe o parte, luciu — dar puțin la linii subțiri)
        // la scara fină, o linie apropiată de altceva mai închis împinge centrul Steger cu ~1 px: se mai
        // măsoară o dată în centrul de masă găsit; dacă profilul „converge” acolo, punctul e bun
        if (m && d === 1 && Math.abs(m.off) > 0.75 && Math.abs(m.off) <= 1.6 && m.c >= cMin) {
          const x2 = P.x[i] + m.off * P.nx[i], y2 = P.y[i] + m.off * P.ny[i];
          const m2 = measureProfile(gray, w, h, x2, y2, P.nx[i], P.ny[i], P.sig[i], P.pol[i]);
          if (m2 && Math.abs(m2.off) <= 0.3) m = { off: m.off + m2.off, A: m2.A, c: m2.c, conv: true };
        }
        const centered = m && (m.conv || Math.abs(m.off) <= Math.max(0.75, 0.6 * P.d[i], d > 1 ? 0.3 * m.A / m.c : 0));
        if (m && m.c >= cMin && centered && m.A / m.c >= 0.3 * P.sig[i] - 0.3) {
          P.x[i] += m.off * P.nx[i]; P.y[i] += m.off * P.ny[i]; P.A[i] = m.A; P.c[i] = m.c; ok = true;
        } else {
          // 1 fără profil de cerneală · 2 ceață la scară mare · 3 contrast mic · 4 centrul cernelii e în altă parte
          // 5 cerneala e mult mai subțire decât scara la care a fost văzută
          P.why[i] = !m ? (fog ? 2 : 1) : m.c < cMin ? 3 : !centered ? 4 : 5;
          if (m) P.c[i] = m.c;
        }
      } else {
        const m = measureBlob(gray, w, h, P.x[i], P.y[i], P.sig[i], P.pol[i]);
        if (m && m.c >= cMin && Math.hypot(m.x - P.x[i], m.y - P.y[i]) <= 1.5) {
          P.x[i] = m.x; P.y[i] = m.y; P.A[i] = m.A; P.c[i] = m.c; ok = true;
        } else P.why[i] = m && m.c < cMin ? 3 : 6;
      }
      if (ok) alive++; else kill(P, G, i);
    }
    // centrul măsurat poate fi în alt pixel decât cel în care a fost găsit punctul: indexul se mută acolo
    // (doar dacă pixelul nou e liber — niciun punct bun nu se pierde la o coliziune)
    for (let i = 0; i < P.n; i++) {
      if (!isAlive(P, G, i)) continue;
      const px = Math.round(P.x[i]), py = Math.round(P.y[i]);
      if (px < 0 || py < 0 || px >= w || py >= h) continue;
      const k = py * w + px, M = G.maps[P.layer[i]];
      if (k === P.pix[i] || M[k] >= 0) continue;
      M[P.pix[i]] = -1; M[k] = i; P.pix[i] = k;
    }
    return alive;
  }

  function thresholds(o) {
    const c = Math.max(0.005, o.contrast);
    const thrHigh = o.mode === 'edges' ? 0.35 * c : 0.30 * c;
    // pragurile relative la zgomot: un punct trebuie să iasă de ~5σ (sămânță) / ~3σ (continuare)
    return { thrHigh, thrLow: 0.5 * thrHigh, noiseHigh: 5, noiseLow: 3 };
  }

  // Etapele 5-9 (rapide): pot fi re-rulate când se schimbă doar setările de grupare.
  function groupStage(gray, w, h, det, o) {
    const { P, G } = det;
    if (o.debugHook) o.debugHook('puncte', det);
    // nivelul hârtiei pentru o linie întreagă: din 7 puncte de-a lungul ei (un singur punct poate cădea
    // exact pe o încrucișare cu altă linie)
    const bgLine = (pts) => {
      const n = pts.length, vals = [];
      for (let k = 0; k < 7; k++) vals.push(bgAt(pts[Math.min(n - 1, Math.round((k + 0.5) * n / 7))]));
      return pts[0].pol >= 0 ? Math.max(...vals) : Math.min(...vals);
    };
    // nivelul hârtiei lângă un punct: partea MAI ALBĂ (pentru linii închise) dintre cele două părți, la două
    // distanțe — dacă pe o parte e lipită o pată, cealaltă parte tot arată hârtia
    const bgAt = (p) => {
      if (edge) return 1;
      const nx = p.nx || 0, ny = p.ny || 1, vals = [];
      for (const d of [0.5 * (p.wid || 1) + 2, 0.5 * (p.wid || 1) + 4]) {
        vals.push(bilinear(gray, w, h, p.x + d * nx, p.y + d * ny), bilinear(gray, w, h, p.x - d * nx, p.y - d * ny));
      }
      return p.pol >= 0 ? Math.max(...vals) : Math.min(...vals);
    };
    const edge = o.mode === 'edges';
    const { chains, used: usedPts } = link(P, G, w, h, Object.assign({}, o, { edge }));
    // jurnalul bucăților aruncate (doar pentru „de ce nu e linie aici?”)
    const rejected = [];
    const rej = (piece, code, info) => {
      if (!o.logRejects || rejected.length >= 60000) return;
      const st = Math.max(1, Math.ceil(piece.length / 40)), pts = [];
      for (let k = 0; k < piece.length; k += st) pts.push([piece[k].x, piece[k].y]);
      const z = piece[piece.length - 1]; pts.push([z.x, z.y]);
      rejected.push(Object.assign({ code, pts }, info));
    };

    // puncte geometrice + măsurare profil
    const mk = (i) => ({
      x: P.x[i], y: P.y[i], nx: P.nx[i], ny: P.ny[i], S: P.S[i], sig: P.sig[i],
      pol: P.pol[i], d: P.d[i], A: P.A[i], c: P.c[i], wid: 0, tok: false, gap: false,
    });
    let objs = [];
    for (const ids of chains) objs.push({ pts: ids.map(mk), closed: false });
    objs.forEach(smoothCoarse);
    // închidere naturală: capătul ajunge înapoi lângă început
    for (const ch of objs) {
      const n = ch.pts.length;
      if (n > 8) {
        const a = ch.pts[0], b = ch.pts[n - 1], sp = 2.5 * Math.max(1, a.d, b.d);
        if (Math.hypot(a.x - b.x, a.y - b.y) <= sp && chainLen(ch.pts) > 6 * sp) ch.closed = true;
      }
    }

    // grosime: aria / contrastul de referință al liniei
    let globalInk = 0;
    if (!edge && o.commonInk) {
      const cs = []; objs.forEach((ch) => ch.pts.forEach((p) => { if (p.c > 0) cs.push(p.c); }));
      globalInk = percentile(cs, 0.95);
    }
    const setWidths = (ch) => {
      if (edge) return;
      const cs = ch.pts.filter((p) => p.c > 0).map((p) => p.c);
      const href = Math.max(percentile(cs, 0.6), globalInk); // robust la punctele din intersecții
      ch.pts.forEach((p) => { if (!p.tok) p.wid = p.c > 0 && href > 0 ? p.A / href : 0; });
    };
    objs.forEach(setWidths);

    // lanțuri minuscule (cam cât sunt de late) → „puncte” (tokeni) pentru linii punctate
    const tokens = [];
    {
      const keep = [];
      for (const ch of objs) {
        const L = chainLen(ch.pts);
        const tw = median(ch.pts.filter((p) => p.wid > 0).map((p) => p.wid));
        // un lanț scurt e „punct” doar dacă nu are o direcție clară (tangentele punctelor nu sunt de
        // acord cu direcția lanțului). O bucată scurtă dar orientată (bara unui diez tăiată de tije)
        // rămâne linie și se poate lega peste tije.
        let directional = false;
        if (ch.pts.length >= 3 && L >= Math.max(1.8, 0.7 * tw)) { // și măcar cam cât e de lată (nu un cap de notă)
          const a = ch.pts[0], b = ch.pts[ch.pts.length - 1], dl = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const ux = (b.x - a.x) / dl, uy = (b.y - a.y) / dl;
          const agree = ch.pts.reduce((acc, p) => acc + Math.abs(-p.ny * ux + p.nx * uy), 0) / ch.pts.length;
          directional = agree >= Math.cos(25 * DEG);
        }
        if (!edge && L < Math.max(2, tw + 1) && ch.pts.length <= 8 && !directional) {
          if (o.dotted) {
            let x = 0, y = 0; ch.pts.forEach((p) => { x += p.x; y += p.y; });
            x /= ch.pts.length; y /= ch.pts.length;
            const p0 = ch.pts.reduce((a, b) => (b.S > a.S ? b : a));
            const m = measureBlob(gray, w, h, x, y, Math.max(1, 0.5 * Math.max(tw, L)), p0.pol);
            if (m && Math.hypot(m.x - x, m.y - y) <= 1.5) { x = m.x; y = m.y; }
            tokens.push({ x, y, S: p0.S, sig: p0.sig, pol: p0.pol, c: p0.c, wid: Math.max(tw, L) });
          }
        } else keep.push(ch);
      }
      objs = keep;
    }

    if (!edge) objs.forEach((ch) => { if (!ch.closed) trimHooks(ch); });
    objs = dedupe(objs, w, h);
    const claim = objs.claim;

    // puncte izolate (pete rotunde) → „tokeni”
    if (!edge && o.dotted) {
      for (let i = 0; i < P.n; i++) {
        if (P.kind[i] !== 1 || !isAlive(P, G, i) || P.S[i] < Math.max(o.thrHigh, o.noiseHigh * P.nz[i])) continue;
        tokens.push({ x: P.x[i], y: P.y[i], S: P.S[i], sig: P.sig[i], pol: P.pol[i], c: P.c[i], wid: 2 * Math.sqrt(P.A[i] / Math.PI / Math.max(0.05, P.c[i])) });
      }
    }
    // Un punct dintr-o linie punctată e IZOLAT: de jur împrejur e hârtie. O pată lipită de altă cerneală
    // (cap de notă lipit de o linie, nodul unei intersecții) nu e „punct”.
    {
      const isolated = (t) => {
        const R = 0.5 * Math.max(1, t.wid || 1) + 1.5, n = 24, vals = [];
        for (let rr = R; rr <= R + 1.01; rr += 1) for (let k = 0; k < n; k++) {
          const a = 2 * Math.PI * k / n;
          vals.push(bilinear(gray, w, h, t.x + rr * Math.cos(a), t.y + rr * Math.sin(a)));
        }
        const paper = t.pol >= 0 ? Math.max(...vals) : Math.min(...vals), c = Math.max(0.05, t.c || 0.2);
        const inked = vals.filter((I) => (t.pol >= 0 ? paper - I : I - paper) > 0.4 * c).length;
        return inked <= 0.12 * vals.length;
      };
      for (let k = tokens.length - 1; k >= 0; k--) if (!isolated(tokens[k])) tokens.splice(k, 1);
    }
    // un „punct” lipit de o linie deja găsită e doar o bucată din ea (capăt, colț) → nu contează
    for (let k = tokens.length - 1; k >= 0; k--) {
      const t = tokens[k];
      if (nearClaim(claim, w, h, t.x, t.y, Math.max(2, 0.75 * (t.wid || 1) + 1))) tokens.splice(k, 1);
    }
    // mai multe detecții pe aceeași pată → una singură (cea mai puternică)
    if (tokens.length > 1) {
      tokens.sort((a, b) => b.S - a.S);
      const kept = [], cell = 8, grid = new Map();
      for (const t of tokens) {
        const gx = Math.floor(t.x / cell), gy = Math.floor(t.y / cell);
        let clash = false;
        for (let yy = gy - 1; yy <= gy + 1 && !clash; yy++) for (let xx = gx - 1; xx <= gx + 1 && !clash; xx++) {
          for (const u of grid.get(xx + ',' + yy) || []) {
            if (Math.hypot(u.x - t.x, u.y - t.y) < Math.max(2.5, 1.0 * Math.max(u.wid || 1, t.wid || 1))) { clash = true; break; }
          }
        }
        if (clash) continue;
        kept.push(t);
        const key = gx + ',' + gy; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(t);
      }
      tokens.length = 0; tokens.push(...kept);
    }

    if (o.debugHook) o.debugHook('inainte-de-punti', objs, tokens);
    // punți peste goluri
    const coveredGap = (a, b) => { // e cerneală de-a lungul golului dintre două capete?
      if (edge) return false;
      const pa = a.p, L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.ceil(L * 2));
      const cRef = pa.c > 0 ? pa.c : 0.3, bg = bgAt(pa);
      let ink = 0;
      for (let j = 1; j < n; j++) {
        const I = bilinear(gray, w, h, a.x + (b.x - a.x) * j / n, a.y + (b.y - a.y) * j / n);
        ink += pa.pol >= 0 ? Math.max(0, bg - I) : Math.max(0, I - bg);
      }
      return ink / (n - 1) >= 0.5 * cRef;
    };
    // dincolo de capăt, spre celălalt capăt: o liniuță se termină drept (hârtie pe direcție și lateral);
    // vârful subțire al unui legato, nepreluat de urmărire, o ia în lateral (cerneală alături, hârtie pe direcție)
    const turnsAway = (e, ux, uy) => {
      if (edge) return false;
      const pa = e.p, cRef = pa.c > 0 ? pa.c : 0.3, bg = bgAt(pa), mw = Math.max(1, e.mw || 1);
      const inkAt = (x, y) => { const I = bilinear(gray, w, h, x, y); return pa.pol >= 0 ? bg - I : I - bg; };
      let paper = 0;
      for (let r = 1; r <= 5 + 1e-9; r += 0.5) {
        const x = e.x + ux * r, y = e.y + uy * r, on = inkAt(x, y);
        let off = 0;
        for (const q of [0.5 * mw + 1, 0.5 * mw + 1.5]) off = Math.max(off, inkAt(x - uy * q, y + ux * q), inkAt(x + uy * q, y - ux * q));
        if (on < 0.5 * cRef && off >= 0.5 * cRef) return true;
        if (on < 0.5 * cRef && off < 0.35 * cRef) { if (++paper >= 2) return false; } else paper = 0;
      }
      return false;
    };
    const tolGapOpts = Object.assign({}, o, { edge, covered: coveredGap, turnsAway });
    objs = bridge(objs, tokens, tolGapOpts);

    // Un „gol” peste care trece cerneală (altă linie, o notă, o pată) nu e gol: linia e doar acoperită
    // acolo și se vede continuă. Rămân goluri doar porțiunile peste fundal (hârtie albă).
    for (const ch of objs) {
      const pts = ch.pts, cs = pts.filter((p) => p.c > 0).map((p) => p.c);
      const cRef = cs.length ? median(cs) : 0.3;
      for (let i = 1; i < pts.length; i++) {
        if (!pts[i].gap) continue;
        const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.ceil(L * 2));
        let ink = 0, k = 0;
        for (let j = 1; j < n; j++) {
          const t = j / n, I = bilinear(gray, w, h, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
          const pol = a.pol >= 0 ? 1 : -1;
          ink += pol > 0 ? Math.max(0, bgAt(a) - I) : Math.max(0, I - bgAt(a)); k++;
        }
        if (k && ink / k >= 0.6 * cRef) pts[i] = Object.assign({}, b, { gap: false, covered: true });
      }
    }

    // despicare la colțuri
    function splitChain(ch) {
      let pts = ch.pts;
      const wids = pts.filter((p) => p.wid > 0).map((p) => p.wid);
      const thick = wids.length ? median(wids) : 0;
      const spacing = chainLen(pts) / Math.max(1, pts.length - 1);
      const W = Math.max(4, 2 * thick, 3 * spacing);
      let pieces = [pts];
      if (o.cornerAngle > 0 && !ch.closed) pieces = splitCorners(pts, W, o.cornerAngle * DEG);
      else if (o.cornerAngle > 0 && ch.closed) {
        // pentru o buclă: despică doar dacă are colțuri reale (poligon)
        const loop = pts.concat([Object.assign({}, pts[0], { gap: !!ch.gapClose })]);
        const parts = splitCorners(loop, W, o.cornerAngle * DEG);
        if (parts.length > 1) {
          // reunește prima și ultima bucată (bucla începe oriunde)
          const firstP = parts.shift(), lastP = parts.pop();
          parts.push(lastP.concat(firstP.slice(1)));
          pieces = parts;
        }
      }
      // a doua șansă pentru colțuri „rotunjite” (de ex. două bețe care se întâlnesc la o încrucișare):
      // o bucată care nu e dreaptă, dar se rupe în DOUĂ drepte care fac între ele un unghi de colț
      if (o.cornerAngle > 0 && !ch.closed) {
        const tolOf = (p) => o.straightTol + 0.005 * chainLen(p);
        const out = [];
        for (const piece of pieces) {
          const n = piece.length, f = fitLine(piece);
          if (n < 10 || f.maxDev <= tolOf(piece)) { out.push(piece); continue; }
          const a = piece[0], b = piece[n - 1], cl = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          let k = -1, md = 0;
          for (let i = 1; i < n - 1; i++) {
            const dv = Math.abs(-(piece[i].x - a.x) * (b.y - a.y) + (piece[i].y - a.y) * (b.x - a.x)) / cl;
            if (dv > md) { md = dv; k = i; }
          }
          const A = piece.slice(0, k + 1), B = [Object.assign({}, piece[k], { gap: false })].concat(piece.slice(k + 1));
          const fa = fitLine(A), fb = fitLine(B);
          let ang = Math.acos(Math.min(1, Math.abs(fa.ux * fb.ux + fa.uy * fb.uy))) / DEG;
          if (k > 0 && chainLen(A) >= 4 * W && chainLen(B) >= 4 * W && fa.maxDev <= tolOf(A) && fb.maxDev <= tolOf(B) && ang >= 0.8 * o.cornerAngle) out.push(A, B);
          else out.push(piece);
        }
        pieces = out;
      }
      // a treia șansă: un traseu care nu e drept, dar ÎNCEPE sau SE TERMINĂ cu o porțiune dreaptă lungă
      // (tija unui bemol lipită de burta lui, un băț drept cu capătul îndoit): porțiunea dreaptă se
      // desprinde. Un arc sau o sinusoidă nu au porțiuni drepte atât de lungi, deci rămân întregi.
      if (o.cornerAngle > 0 && !ch.closed) {
        const tolOf = (p) => o.straightTol + 0.005 * chainLen(p);
        const isStraight = (p) => p.length >= 3 && fitLine(p).maxDev <= tolOf(p);
        // porțiunea care se desprinde trebuie să fie CURAT dreaptă (jumătate din toleranță),
        // ca să nu ia cu ea și începutul curbei
        const isClean = (p) => p.length >= 3 && fitLine(p).maxDev <= Math.max(0.5, 0.5 * tolOf(p));
        const longestRun = (piece) => { // cel mai lung prefix drept (căutare binară)
          let lo = 2, hi = piece.length; // prefixul de lungime lo e drept
          if (!isClean(piece.slice(0, 3))) return 0;
          while (hi - lo > 1) { const m = (lo + hi) >> 1; if (isClean(piece.slice(0, m))) lo = m; else hi = m; }
          return lo;
        };
        let out = pieces;
        for (let round = 0; round < 2; round++) {
          const next = [];
          for (const piece of out) {
            const n = piece.length, L = chainLen(piece);
            if (n < 8 || isStraight(piece)) { next.push(piece); continue; }
            const kp = longestRun(piece), ks = longestRun(piece.slice().reverse());
            const lp = kp ? chainLen(piece.slice(0, kp)) : 0, ls = ks ? chainLen(piece.slice(n - ks)) : 0;
            const need = Math.max(o.minLength, 0.4 * L);
            if (Math.max(lp, ls) < need) { next.push(piece); continue; }
            if (lp >= ls) next.push(piece.slice(0, kp), [Object.assign({}, piece[kp - 1], { gap: false })].concat(piece.slice(kp)));
            else next.push(piece.slice(0, n - ks + 1), [Object.assign({}, piece[n - ks], { gap: false })].concat(piece.slice(n - ks + 1)));
          }
          out = next;
        }
        pieces = out.filter((p) => p.length >= 2);
      }
      return pieces;
    }
    const splitAll = (list) => {
      const out = [];
      for (const ch of list) {
        if (ch.pts.length < 2) continue;
        const pieces = splitChain(ch);
        if (pieces.length === 1) out.push({ pts: pieces[0], closed: ch.closed, gapClose: ch.gapClose });
        else for (const q of pieces) out.push({ pts: q, closed: false });
      }
      return out;
    };
    let items = splitAll(objs);
    // După despicare, bucățile se mai leagă o dată între ele: la o intersecție în unghi mic, urmărirea
    // poate trece de pe o linie pe cealaltă; despicarea taie traseul, iar puntea leagă acum arcul de arc
    // și dreapta de dreaptă. (La un colț adevărat, capetele nu sunt paralele, deci nu se reunesc.)
    if (o.cornerAngle > 0 && o.maxGap > 0 && items.length > objs.length) {
      items = splitAll(bridge(items.map((it) => ({ pts: it.pts, closed: it.closed, gapClose: it.gapClose })), [], Object.assign({}, tolGapOpts, { dotted: false })));
    }

    // Capătul real al unei drepte: de la ultimul punct se merge mai departe pe direcția ei, pe imaginea
    // brută, până unde cerneala scade sub jumătate din contrastul liniei (capetele trăsăturilor groase
    // rămân altfel „scurtate” cu ~o jumătate de grosime). Cel mult jumătate de grosime + 1.5 px.
    function extendEnd(x, y, ux, uy, wid, cRef, pol, bgRef) {
      if (edge || !(cRef > 0)) return 0;
      const maxE = 0.5 * Math.max(1, wid) + 1.5, half = Math.max(0.25, 0.25 * wid);
      const inkAt = (t) => {
        let v = 0, n = 0;
        for (let q = -half; q <= half + 1e-9; q += Math.max(0.25, half)) {
          const I = bilinear(gray, w, h, x + ux * t - uy * q, y + uy * t + ux * q);
          v += pol >= 0 ? bgRef - I : I - bgRef; n++;
        }
        return v / n;
      };
      let prev = inkAt(0);
      for (let t = 0.25; t <= maxE + 1e-9; t += 0.25) {
        const v = inkAt(t);
        if (v < 0.5 * cRef) { // interpolare liniară a punctului de semi-înălțime
          const f = prev > v ? (prev - 0.5 * cRef) / (prev - v) : 1;
          return Math.max(0, t - 0.25 + 0.25 * f);
        }
        prev = v;
      }
      return maxE; // cerneala continuă: capătul e lipit de altă trăsătură, linia vizibilă ajunge până la ea
    }

    // ---- DREAPTA CA MODEL ----
    // (1) Cârligele de la capete (puncte care deviază brusc de la dreapta formată de mijlocul traseului,
    //     de obicei unde linia atinge o pată) se taie.
    // (1') Cocoașele scurte din INTERIOR (unde o notă, o bară sau o tijă e lipită de linie și trage punctele
    //      lateral) se readuc pe dreaptă, dacă restul liniei e perfect drept.
    function robustStraight(piece, thick) {
      const n = piece.length; if (n < 6) return null;
      const sArc = arcLengths(piece), L = sArc[n - 1];
      if (L < 6) return null;
      const tol = o.straightTol + 0.005 * L;
      // (o bară oblică ce taie linia sub ~20° o acoperă pe ~3× grosimea barei → rulări de până la ~15 px)
      // (cocoașele mai lungi de atât nu sunt „ceva lipit de linie”, ci altă linie care pleacă de pe ea și
      //  revine, ex. un legato care atârnă sub linia portativului: se desprind ca linie separată)
      const snapTol = Math.max(0.6, 0.3 * thick), maxTrim = Math.max(3, 1.5 * thick + 2), maxRun = Math.max(8, 4 * thick + 6);
      let inl = piece.filter((p, k) => sArc[k] >= 0.2 * L && sArc[k] <= 0.8 * L);
      if (inl.length < 3) return null;
      let mx = 0, my = 0, f = null;
      for (let it = 0; it < 3; it++) {
        f = fitLine(inl);
        mx = inl.reduce((a, p) => a + p.x, 0) / inl.length; my = inl.reduce((a, p) => a + p.y, 0) / inl.length;
        const nxt = piece.filter((p) => Math.abs(-(p.x - mx) * f.uy + (p.y - my) * f.ux) <= snapTol);
        if (nxt.length < 3) return null;
        inl = nxt;
      }
      if (fitLine(inl).maxDev > tol) return null;
      const res = piece.map((p) => Math.abs(-(p.x - mx) * f.uy + (p.y - my) * f.ux));
      // capete: tăiate (cârlige scurte); un capăt care pleacă lung și clar de pe dreaptă (o legătură care
      // pornește chiar din linia portativului) se desprinde ca linie separată
      let a = 0, b = n - 1;
      while (a < b && res[a] > snapTol) a++;
      while (b > a && res[b] > snapTol) b--;
      const endHooks = [], bigDev = Math.max(1.5, 0.75 * thick);
      if (a > 0 && sArc[a] > maxTrim) {
        if (!(res[0] > bigDev && sArc[a] >= 6 && sArc[b] - sArc[a] >= 0.6 * L)) return null;
        endHooks.push(piece.slice(0, a + 1).map((p, i) => Object.assign({}, p, { gap: i === 0 ? false : p.gap })));
      }
      if (b < n - 1 && L - sArc[b] > maxTrim) {
        if (!(res[n - 1] > bigDev && L - sArc[b] >= 6 && sArc[b] - sArc[a] >= 0.6 * L)) return null;
        endHooks.push(piece.slice(b).map((p, i) => Object.assign({}, p, { gap: i === 0 ? false : p.gap })));
      }
      if (b - a < 2) return null;
      // sub o cocoașă proiectată pe dreaptă trebuie să fie cerneală (ceva lipit de linie sau trecut peste ea);
      // dacă dedesubt e hârtie albă, linia nu continuă acolo: sunt două lucruri (două legato-uri vecine)
      const cs0 = piece.filter((p) => p.c > 0).map((p) => p.c), cR0 = cs0.length ? median(cs0) : 0;
      const bg0 = cR0 > 0 ? bgLine(piece) : 0, pol0 = piece[0].pol;
      const paperUnder = (pa, pb) => {
        if (edge || !(cR0 > 0)) return false;
        const ta = (pa.x - mx) * f.ux + (pa.y - my) * f.uy, tb = (pb.x - mx) * f.ux + (pb.y - my) * f.uy;
        let run = 0;
        for (let t = Math.min(ta, tb); t <= Math.max(ta, tb) + 1e-9; t += 0.5) {
          const I = bilinear(gray, w, h, mx + t * f.ux, my + t * f.uy), v = pol0 >= 0 ? bg0 - I : I - bg0;
          if (v < 0.35 * cR0) { run += 0.5; if (run >= Math.max(1.5, 0.5 * thick)) return true; } else run = 0;
        }
        return false;
      };
      // interior: rulări scurte de puncte deviate → proiectate pe dreaptă
      const out = [], detached = [];
      let outLen = 0, detLen = 0;
      for (let k = a; k <= b; k++) {
        if (res[k] <= snapTol) { out.push(k === a ? Object.assign({}, piece[k], { gap: false }) : piece[k]); continue; }
        let r = k; while (r < b && res[r + 1] > snapTol) r++;
        const runLen = sArc[Math.min(b, r + 1)] - sArc[Math.max(a, k - 1)];
        if (paperUnder(piece[Math.max(a, k - 1)], piece[Math.min(b, r + 1)])) return null;
        if (runLen > maxRun) {
          // ocolul lung se desprinde (cu punctele de plecare/sosire de pe linie); dreapta continuă pe model
          const run = piece.slice(Math.max(a, k - 1), Math.min(b, r + 1) + 1).map((p, i) => Object.assign({}, p, { gap: i === 0 ? false : p.gap }));
          if (run.length >= 3) detached.push(run);
          detLen += runLen;
          const pa = piece[Math.max(a, k - 1)], pb = piece[Math.min(b, r + 1)];
          const ta = (pa.x - mx) * f.ux + (pa.y - my) * f.uy, tb = (pb.x - mx) * f.ux + (pb.y - my) * f.uy;
          const nn = Math.max(1, Math.round(Math.abs(tb - ta)));
          for (let j = 1; j < nn; j++) {
            const t = ta + (tb - ta) * j / nn;
            out.push(Object.assign({}, pa, { x: mx + t * f.ux, y: my + t * f.uy, snapped: true, gap: false, c: 0, A: 0 }));
          }
          k = r;
          continue;
        }
        outLen += runLen;
        for (let j = k; j <= r; j++) {
          const p = piece[j], t = (p.x - mx) * f.ux + (p.y - my) * f.uy;
          out.push(Object.assign({}, p, { x: mx + t * f.ux, y: my + t * f.uy, snapped: true }));
        }
        k = r;
      }
      if (outLen > 0.25 * L || detLen > 0.5 * L || out.length < 3) return null;
      if (fitLine(out).maxDev > tol) return null;
      out.detached = detached.concat(endHooks);
      return out;
    }
    const isClosedPiece = (piece) => false;
    // (2) Prelungire pe model: de la capăt se merge EXACT pe direcția dreptei, cât timp sub ea e cerneală.
    //     „Vizibil” = cerneală pe linie și hârtie albă măcar pe o parte; „acoperit” = cerneală și de o parte
    //     și de alta (trece pe sub un cap de notă, o grindă, o pauză). Se oprește la hârtie albă; dacă
    //     ultima porțiune era doar acoperită și linia nu mai reapare, capătul rămâne la marginea obiectului.
    // (3) Vârfuri care se estompează: capetele unui legato se subțiază și se deschid la culoare, iar urmărirea
    //     (care cere grosime și contrast continue) se oprește înaintea lor. De la capăt se merge pe imagine,
    //     pas cu pas, pe centrul cernelii (cotituri ≤ 10° pe pas, ≤ 45° în total), cât timp linia se vede (hârtie de ambele
    //     părți) și nu se lățește. Se păstrează doar dacă e într-adevăr un vârf care se stinge (cerneală mai
    //     slabă decât linia pe cel puțin jumătate din drum), nu o altă trăsătură plină lipită de capăt.
    function fadeTip(piece, end, thick, cRef, pol, bgRef) {
      if (edge || !(cRef > 0) || piece.length < 3) return [];
      const n = piece.length, E = end ? piece[n - 1] : piece[0];
      let r = E, acc = 0;
      for (let k = 1; k < n && acc < 4; k++) { const q = end ? piece[n - 1 - k] : piece[k]; acc += Math.hypot(q.x - r.x, q.y - r.y); r = q; }
      let dx = E.x - r.x, dy = E.y - r.y; const dl = Math.hypot(dx, dy); if (dl < 1e-6) return [];
      dx /= dl; dy /= dl;
      const ink = (x, y) => { const I = bilinear(gray, w, h, x, y); return pol >= 0 ? bgRef - I : I - bgRef; };
      const hw = 0.5 * thick + 0.75, so = 0.5 * thick + 1.5, maxL = 3 * thick + 6;
      let x = E.x, y = E.y, faint = 0, faded = false;
      const d0x = dx, d0y = dy;
      const out = [];
      for (let s = 0; s < maxL; s++) {
        let best = null;
        for (let a = -10; a <= 10; a += 2.5) { // cotitură lină (un vârf continuă curbura), nu un colț
          const ca = Math.cos(a * DEG), sa = Math.sin(a * DEG), ux = dx * ca - dy * sa, uy = dx * sa + dy * ca;
          let px = x + ux, py = y + uy;
          // centrul cernelii pe normală
          let sw = 0, sq = 0;
          for (let q = -hw; q <= hw + 1e-9; q += 0.25) { const v = Math.max(0, ink(px - uy * q, py + ux * q)); sw += v; sq += v * q; }
          if (sw > 0) { const off = clamp(sq / sw, -0.5, 0.5); px -= uy * off; py += ux * off; }
          const v = ink(px, py);
          if (!best || v > best.v + 1e-6 || (Math.abs(v - best.v) <= 1e-6 && Math.abs(a) < Math.abs(best.a))) best = { v, x: px, y: py, a, sw };
        }
        if (!best || best.v < 0.3 * cRef) { faded = true; break; }
        const ux = best.x - x, uy = best.y - y, ul = Math.hypot(ux, uy) || 1, nx = -uy / ul, ny = ux / ul;
        if (Math.max(ink(best.x + nx * so, best.y + ny * so), ink(best.x - nx * so, best.y - ny * so)) >= 0.35 * cRef) break; // nu se mai vede ca linie
        if (best.sw * 0.25 > 1.3 * thick * cRef) break; // se lățește: altă trăsătură
        // cotitura reală (cu tot cu corecția laterală): pe pas și față de direcția de la capăt
        const ndx = ux / ul, ndy = uy / ul;
        if (angBetween(dx, dy, ndx, ndy) > 15 * DEG || angBetween(d0x, d0y, ndx, ndy) > 45 * DEG) break;
        if (best.v < 0.85 * cRef) faint++;
        dx = ndx; dy = ndy; x = best.x; y = best.y;
        out.push(Object.assign({}, E, { x, y, gap: false, ext: true, A: 0, c: best.v }));
      }
      // un vârf adevărat se STINGE (cerneala se termină); dacă drumul s-a oprit în altceva (o tijă, o pată,
      // o cotitură mare) sau a mers prea departe, nu era vârful liniei
      if (!faded || out.length < 2 || faint < 0.5 * out.length) return [];
      return out;
    }

    function modelExtend(end, u, thick, cRef, pol, bgRef, base) {
      if (edge || !(cRef > 0)) return [];
      const nx = -u.y, ny = u.x, step = 0.5;
      const ink = (x, y) => { const I = bilinear(gray, w, h, x, y); return pol >= 0 ? bgRef - I : I - bgRef; };
      const hc = Math.max(0.35, 0.3 * thick), so = 0.5 * thick + 1.5, hw = 0.5 * thick + 0.75;
      const maxCover = Math.max(3 * o.maxGap, 25, 6 * thick), maxLat = Math.max(0.75, 0.4 * thick);
      let x = end.x, y = end.y, lat = 0, white = 0, cover = 0, lastVis = 0, visRun = 0, wasCovered = false;
      const trail = [];
      for (let t = step; t < 4000; t += step) {
        x += u.x * step; y += u.y * step;
        if (x < 0 || y < 0 || x > w - 1 || y > h - 1) break;
        let c = 0, k = 0;
        for (let q = -hc; q <= hc + 1e-9; q += 0.25) { c += ink(x + nx * q, y + ny * q); k++; }
        c /= k;
        if (c < 0.5 * cRef) { if (++white >= 2) break; continue; }
        white = 0;
        const sL = 0.5 * (ink(x - nx * so, y - ny * so) + ink(x - nx * (so + 0.5), y - ny * (so + 0.5)));
        const sR = 0.5 * (ink(x + nx * so, y + ny * so) + ink(x + nx * (so + 0.5), y + ny * (so + 0.5)));
        // vizibil = cerneală pe linie și hârtie albă de AMBELE părți (marginea unei pete negre nu e o linie)
        const visible = Math.max(sL, sR) < 0.35 * cRef;
        // ... iar o linie groasă nu continuă pe o linie mult mai subțire (o grindă pusă pe portativ nu se
        // prelungește pe tot portativul): marginile ei dinăuntru trebuie să fie tot cerneală
        if (visible && thick >= 3) {
          const e = 0.5 * thick - 0.5;
          if (Math.max(ink(x + nx * e, y + ny * e), ink(x - nx * e, y - ny * e)) < 0.35 * cRef) break;
        }
        if (visible) {
          // urmărește linia lateral (scanări ușor înclinate), dar fără să plece de pe model
          let sw = 0, sq = 0;
          for (let q = -hw; q <= hw + 1e-9; q += 0.25) { const v = Math.max(0, ink(x + nx * q, y + ny * q)); sw += v; sq += v * q; }
          if (sw > 0) {
            let d = clamp(sq / sw, -0.25, 0.25);
            d = clamp(lat + d, -maxLat, maxLat) - lat;
            x += nx * d; y += ny * d; lat += d;
          }
          cover = 0; visRun++;
          // după o porțiune acoperită, linia trebuie să reapară clar (≥ 2 px) ca să conteze
          if (!wasCovered || visRun >= 4) { lastVis = t; wasCovered = false; }
        } else { visRun = 0; wasCovered = true; if ((cover += step) > maxCover) break; }
        trail.push({ t, x, y, vis: visible });
      }
      const pts = [];
      let nextT = 1;
      for (const q of trail) {
        if (q.t > lastVis + 1e-9) break;
        if (q.t + 1e-9 < nextT && q.t !== lastVis) continue;
        nextT = q.t + 1;
        pts.push(Object.assign({}, base, { x: q.x, y: q.y, gap: false, ext: true, A: 0, c: q.vis ? cRef : 0 }));
      }
      return pts;
    }

    // un lanț care trece dintr-o trăsătură groasă într-una subțire (o grindă care se suprapune la capăt cu linia
    // portativului și continuă pe ea) se taie unde grosimea sare brusc; doar între porțiuni drepte (o legătură
    // de expresie se îngroașă treptat spre mijloc și e curbă, deci rămâne întreagă)
    const oneSided = (pts, a, b, f, wThin) => {
      const cs = pts.filter((p) => p.c > 0).map((p) => p.c), cRef = cs.length ? median(cs) : 0;
      if (!(cRef > 0)) return false;
      const pol = pts[0].pol, bg = bgLine(pts), nx = -f.uy, ny = f.ux;
      const ink = (x, y) => { const I = bilinear(gray, w, h, x, y); return (pol >= 0 ? bg - I : I - bg) >= 0.5 * cRef; };
      let A = 0, B = 0, n = 0;
      for (let k = Math.min(a, b); k <= Math.max(a, b); k++) {
        // (de o parte și de alta a liniei SUBȚIRI, nu a punctului: acesta stă în mijlocul ciotului)
        const t = (pts[k].x - f.x1) * f.ux + (pts[k].y - f.y1) * f.uy, p = { x: f.x1 + t * f.ux, y: f.y1 + t * f.uy }; n++;
        let sa = false, sb = false;
        for (const d of [wThin / 2 + 1.2, wThin / 2 + 2.2]) { if (ink(p.x + nx * d, p.y + ny * d)) sa = true; if (ink(p.x - nx * d, p.y - ny * d)) sb = true; }
        if (sa) A++; if (sb) B++;
      }
      return n >= 3 && Math.max(A, B) >= 0.7 * n && Math.min(A, B) <= 0.25 * n;
    };
    const splitByWidth = (pts) => {
      const n = pts.length;
      if (n < 8) return [pts];
      const s = arcLengths(pts.map((p) => ({ x: p.x, y: p.y })));
      const wd = pts.map((p) => p.wid || 0);
      for (let i = 0; i < n; i++) if (!(wd[i] > 0)) { let j = 1; while (j < n && !(wd[i - j] > 0) && !(wd[i + j] > 0)) j++; wd[i] = wd[i - j] > 0 ? wd[i - j] : wd[i + j] || 0; }
      const win = (i, a, b) => { const v = []; for (let j = 0; j < n; j++) if (s[j] - s[i] >= a && s[j] - s[i] <= b) v.push(wd[j]); return v.length ? median(v) : 0; };
      const ws = wd.map((v, i) => win(i, -2.5, 2.5));
      // (porțiunea groasă poate fi o mică parte din lanț: ciotul de 8 px al unei grinzi pe o linie lungă de portativ)
      const wLo = percentile(ws, 0.15), wHi = Math.max(...ws);
      if (!(wLo > 0) || wHi < 1.6 * wLo) return [pts];
      const T = Math.sqrt(wLo * wHi), minRun = Math.max(5, 1.2 * T);
      let lab = ws.map((v) => (v >= T ? 1 : 0));
      // porțiunile prea scurte se lipesc de vecine
      for (let pass = 0; pass < 3; pass++) {
        let i = 0;
        while (i < n) {
          let j = i; while (j + 1 < n && lab[j + 1] === lab[i]) j++;
          if (s[j] - s[i] < minRun && (i > 0 || j < n - 1)) for (let k = i; k <= j; k++) lab[k] = 1 - lab[k];
          i = j + 1;
        }
      }
      const runs = [];
      for (let i = 0; i < n;) { let j = i; while (j + 1 < n && lab[j + 1] === lab[i]) j++; runs.push([i, j]); i = j + 1; }
      if (runs.length < 2) return [pts];
      const fitOf = (a, b) => { const f = fitLine(pts.slice(a, b + 1)); return f.maxDev <= o.straightTol + 0.005 * (s[b] - s[a]) + 0.1 * wHi ? f : null; };
      const out = [];
      let start = runs[0][0];
      for (let r = 1; r < runs.length; r++) {
        const cut = runs[r][0], before = win(cut, -6, -1), after = win(cut, 1, 6);
        const sharp = Math.max(before, after) >= 1.45 * Math.min(before, after);
        // ... și aproape în prelungire (≤ 20°): grinda pe portativ; nu spatele gros al unui „S” care trece în arcul subțire
        // (fiecare bucată rămâne o linie în toată regula: destul de lungă față de grosimea ei)
        //  bucata groasă poate fi scurtă (ciotul unei grinzi de șaisprezecime pus pe portativ), cea subțire nu)
        const longEnough = (a, b, thick) => s[b] - s[a] >= (thick ? Math.max(6, o.minLength) : Math.max(10, o.minLength, 2.5 * win(Math.round((a + b) / 2), -3, 3)));
        let fa = sharp && longEnough(start, cut - 1, lab[cut - 1] === 1) && longEnough(cut, runs[r][1], lab[cut] === 1) && fitOf(start, cut - 1);
        const fb = fa && fitOf(cut, runs[r][1]);
        // o porțiune groasă SCURTĂ trebuie să fie un ciot culcat pe linie, de o singură parte a ei (grinda scurtă);
        // o trăsătură care doar traversează linia (conturul unei doimi, burta unui bemol) are cerneală de ambele părți
        if (fa && fb) {
          const [ta, tb] = lab[cut] === 1 ? [cut, runs[r][1]] : [start, cut - 1];
          if (Math.abs(s[tb] - s[ta]) < 15 && !oneSided(pts, ta, tb, lab[cut] === 1 ? fa : fb, wLo)) fa = null;
        }
        if (fa && fb && Math.abs(fa.ux * fb.uy - fa.uy * fb.ux) <= Math.sin(20 * DEG)) { out.push(pts.slice(start, cut)); start = cut; }
      }
      out.push(pts.slice(start));
      return out.filter((q) => q.length >= 2).map((q) => (q[0].gap ? [Object.assign({}, q[0], { gap: false })].concat(q.slice(1)) : q));
    };
    // clasificare
    const lines = [];
    for (const it of items) {
      const pieces = edge || it.closed ? [it.pts] : splitByWidth(it.pts), ch = it;
      for (let piece of pieces) {
        let raw0 = piece;
        let L = chainLen(piece);
        let pw = piece.filter((p) => p.wid > 0).map((p) => p.wid);
        let thick = pw.length ? median(pw) : 0;
        let fit = fitLine(piece);
        const isClosed = pieces.length === 1 && ch.closed;
        let straight = !isClosed && fit.maxDev <= o.straightTol + 0.005 * L;
        if (!isClosed && !edge) {
          const rs = robustStraight(piece, thick);
          if (rs) {
            // ocolurile desprinse se clasifică separat (după bucla curentă)
            for (const d of rs.detached || []) items.push({ pts: d, closed: false });
            piece = rs; straight = true; fit = fitLine(piece); L = chainLen(piece); raw0 = rs;
            // (grosimea, din ce a rămas: un capăt desprins — un bloc de grinzi — nu o mai umflă)
            if (rs.detached && rs.detached.length) { pw = piece.filter((p) => p.wid > 0 && !p.snapped).map((p) => p.wid); if (!pw.length) pw = piece.filter((p) => p.wid > 0).map((p) => p.wid); thick = pw.length ? median(pw) : 0; }
          }
          // direcție sigură: destul de lungă, SAU scurtă dar cu toate punctele orientate la fel (tija unui diez
          // tăiată de bare, bara tăiată de tije)
          // (un singur punct zgomotos — pe o tijă foarte palidă — nu strică direcția)
          const agreeDir = piece.length >= 4 && piece.filter((p) => Math.abs(-p.ny * fit.ux + p.nx * fit.uy) >= Math.cos(12 * DEG)).length >= Math.max(piece.length - 1, Math.ceil(0.85 * piece.length));
          const longEnough = L >= Math.max(8, 3 * thick) || (agreeDir && L >= Math.max(3, 1.2 * thick));
          if (straight && longEnough && fit.rms <= Math.max(0.35, 0.15 * thick)) {
            const cs = piece.filter((p) => p.c > 0).map((p) => p.c), cRef = cs.length ? median(cs) : 0;
            const bgRef = bgLine(piece), pol = piece[0].pol;
            const ul = Math.hypot(fit.x2 - fit.x1, fit.y2 - fit.y1) || 1;
            const u = { x: (fit.x2 - fit.x1) / ul, y: (fit.y2 - fit.y1) / ul };
            const pe = piece[piece.length - 1], ps = piece[0];
            // pornește din capătul proiectat pe model (nu din ultimul punct, care poate fi ușor lateral)
            const proj = (p) => ({ x: fit.x1 + u.x * ((p.x - fit.x1) * u.x + (p.y - fit.y1) * u.y), y: fit.y1 + u.y * ((p.x - fit.x1) * u.x + (p.y - fit.y1) * u.y) });
            const extE = modelExtend(proj(pe), u, thick, cRef, pol, bgRef, pe);
            const extS = modelExtend(proj(ps), { x: -u.x, y: -u.y }, thick, cRef, pol, bgRef, ps);
            if (extE.length || extS.length) {
              piece = extS.reverse().concat(piece, extE);
              fit = fitLine(piece); L = chainLen(piece);
              straight = fit.maxDev <= o.straightTol + 0.005 * L;
            }
          }
        }
        if (!edge && !isClosed && thick > 0 && !o.innerDetail) {
          const cs = piece.filter((p) => p.c > 0).map((p) => p.c), cRef = cs.length ? median(cs) : 0;
          if (cRef > 0) {
            const pol = piece[0].pol, bgRef = bgLine(piece);
            const t1 = fadeTip(piece, 1, thick, cRef, pol, bgRef), t0 = fadeTip(piece, 0, thick, cRef, pol, bgRef);
            if (t1.length || t0.length) {
              piece = t0.reverse().concat(piece, t1);
              fit = fitLine(piece); L = chainLen(piece);
              straight = fit.maxDev <= o.straightTol + 0.005 * L && fit.rms <= Math.max(0.35, 0.15 * thick);
            }
          }
        }
        if (!straight && L + thick < o.minLength) { rej(piece, 'scurta', { len: L + thick, thick }); continue; } // dreptele: filtrul e după prelungirea capetelor
        if (straight && !edge) {
          const cs = piece.filter((p) => p.c > 0).map((p) => p.c), cRef = cs.length ? median(cs) : 0;
          const pol = piece[0].pol, bgRef = bgLine(piece);
          const ux = (fit.x2 - fit.x1) / (Math.hypot(fit.x2 - fit.x1, fit.y2 - fit.y1) || 1), uy = (fit.y2 - fit.y1) / (Math.hypot(fit.x2 - fit.x1, fit.y2 - fit.y1) || 1);
          const e2 = extendEnd(fit.x2, fit.y2, ux, uy, thick, cRef, pol, bgRef), e1 = extendEnd(fit.x1, fit.y1, -ux, -uy, thick, cRef, pol, bgRef);
          fit.x1 -= ux * e1; fit.y1 -= uy * e1; fit.x2 += ux * e2; fit.y2 += uy * e2;
        }
        const segLen = Math.hypot(fit.x2 - fit.x1, fit.y2 - fit.y1);
        if (straight && segLen < o.minLength) { rej(piece, 'scurta', { len: segLen, thick }); continue; }
        // un traseu făcut în mare parte din puncte de scară MARE trebuie să fie și gros pe măsură; unul subțire
        // e o „punte” de ceață între două pete apropiate (grindă + bară), nu o linie
        if (!edge && !o.innerDetail) {
          const coarse = piece.filter((p) => p.d > 1);
          if (coarse.length > 0.6 * piece.length) {
            const sg = median(coarse.map((p) => p.sig));
            if (thick > 0 && thick < 0.55 * 2 * sg) { rej(piece, 'ceata', { len: L, thick, scale: 2 * sg }); continue; }
          }
        }
        // o linie adevărată se VEDE ca linie pe o bună parte din lungime: cerneală pe ea și hârtie albă de
        // ambele părți. Un traseu tras prin interiorul unor pete (între o grindă și o bară) nu se vede așa.
        if (!edge && !o.innerDetail && thick > 0) {
          const cs = piece.filter((p) => p.c > 0).map((p) => p.c), cRef = cs.length ? median(cs) : 0;
          if (cRef > 0) {
            const pol = piece[0].pol, bgRef = bgLine(piece);
            const ink = (x, y) => { const I = bilinear(gray, w, h, x, y); return pol >= 0 ? bgRef - I : I - bgRef; };
            const so = 0.5 * thick + 1.5;
            let vis = 0, tot = 0, onInk = 0;
            for (let k = 1; k < piece.length; k++) {
              const a = piece[k - 1], b = piece[k], dl = Math.hypot(b.x - a.x, b.y - a.y);
              if (dl < 1e-6 || b.gap) continue; // golurile (linii întrerupte / punctate) nu se socotesc
              const nx = -(b.y - a.y) / dl, ny = (b.x - a.x) / dl, n = Math.max(1, Math.round(dl));
              for (let j = 0; j < n; j++) {
                const x = a.x + (b.x - a.x) * (j + 0.5) / n, y = a.y + (b.y - a.y) * (j + 0.5) / n;
                tot++;
                if (ink(x, y) < 0.5 * cRef) continue;
                onInk++;
                const sA = ink(x + nx * so, y + ny * so), sB = ink(x - nx * so, y - ny * so);
                // hârtie de ambele părți = 1; doar de o parte (linie care merge pe lângă o pată) = 1/2
                vis += Math.max(sA, sB) < 0.35 * cRef ? 1 : Math.min(sA, sB) < 0.35 * cRef ? 0.5 : 0;
              }
            }
            if (tot > 0 && vis < 0.3 * tot) { rej(piece, 'nevazuta', { len: L, thick, vis: vis / tot }); continue; }
            // un traseu făcut mai ales din puncte de scară mare, care pe lungimea lui trece cerneală–hârtie–cerneală
            // (de-a curmezișul literelor unui cuvânt), e ceață, nu o linie groasă
            if (tot > 0 && onInk < 0.7 * tot && piece.filter((p) => p.d > 1).length > 0.6 * piece.length) { rej(piece, 'ceata', { len: L, thick, scale: 0 }); continue; }
          }
        }
        // o linie e mai lungă decât lată: o pată alungită (două capete de notă lipite) nu e linie
        // (cu cât e mai groasă, cu atât trebuie să fie mai alungită: 1.5× la 3 px … 2.2× la 6 px și peste)
        const needAsp = o.aspectMin || 1.5 + 0.7 * clamp((thick - 3) / 3, 0, 1);
        if (!edge && thick > 0 && (straight ? segLen : L + thick) < needAsp * thick) { rej(piece, 'pata', { len: straight ? segLen : L + thick, thick, need: needAsp }); continue; }
        // ... iar la o trăsătură scurtă și groasă, direcția locală a punctelor trebuie să fie chiar
        // direcția ei (o bară reală); într-o pată, direcțiile locale sar în toate părțile (zigzag)
        if (!edge && thick > 2 && (straight ? segLen : L + thick) < 3.5 * thick) {
          const agree = piece.reduce((acc, p) => acc + Math.abs(-p.ny * fit.ux + p.nx * fit.uy), 0) / piece.length;
          if (agree < Math.cos(25 * DEG)) { rej(piece, 'zigzag', { len: straight ? segLen : L + thick, thick }); continue; }
        }
        let gaps = 0, gapLen = 0;
        for (let i = 1; i < piece.length; i++) if (piece[i].gap) { gaps++; gapLen += Math.hypot(piece[i].x - piece[i - 1].x, piece[i].y - piece[i - 1].y); }
        if (isClosed && ch.gapClose) gaps++;
        const ang = ((Math.atan2(-(fit.y2 - fit.y1), fit.x2 - fit.x1) / DEG) % 180 + 180) % 180;
        const line = {
          type: straight ? 'straight' : 'curve',
          closed: isClosed,
          polarity: edge ? 'edge' : piece[0].pol > 0 ? 'dark' : 'light',
          length: straight ? segLen : L + (isClosed ? Math.hypot(piece[0].x - piece[piece.length - 1].x, piece[0].y - piece[piece.length - 1].y) : 0),
          angle: ang,
          thickness: pw.length ? median(pw) : 0,
          contrast: median(piece.filter((p) => p.c > 0).map((p) => p.c)),
          maxDev: fit.maxDev, rms: fit.rms,
          gaps, gapLength: gapLen,
          tokens: piece.filter((p) => p.tok).length,
          seg: { x1: fit.x1, y1: fit.y1, x2: fit.x2, y2: fit.y2 },
          points: piece.map((p) => [p.x, p.y]),
          gapFlags: piece.map((p) => (p.gap ? 1 : 0)),
        };
        if (!straight) {
          const c = fitCircle(piece);
          if (c && c.r < 1e4 && c.rms <= Math.max(0.75, 0.03 * c.r)) line.circle = c;
        }
        if (!edge && !isClosed) line._raw = raw0;
        lines.push(line);
      }
    }
    // două bucăți scurte care se ating cap la cap și împreună fac un arc de cerc (o legătură mică dintre două
    // note, ruptă la fund: o jumătate a plecat cu linia portativului din care pornește) se unesc într-o curbă
    {
      const EG = 8, endGrid = new Map();
      const endsOf = (Ln) => [Ln._raw[0], Ln._raw[Ln._raw.length - 1]];
      for (const Ln of lines) if (Ln._raw) for (const e of endsOf(Ln)) { const k = Math.floor(e.x / EG) + ',' + Math.floor(e.y / EG); if (!endGrid.has(k)) endGrid.set(k, []); endGrid.get(k).push([Ln, e]); }
      const endsNear = (e, r) => { const out = []; for (let gy = Math.floor((e.y - r) / EG); gy <= Math.floor((e.y + r) / EG); gy++) for (let gx = Math.floor((e.x - r) / EG); gx <= Math.floor((e.x + r) / EG); gx++) for (const it of endGrid.get(gx + ',' + gy) || []) if (Math.hypot(it[1].x - e.x, it[1].y - e.y) <= r) out.push(it); return out; };
      const dirAt = (pts, fromEnd) => { const n = pts.length, a = fromEnd ? pts[n - 1] : pts[0]; let b = a; for (let i = 1; i < n; i++) { const q = fromEnd ? pts[n - 1 - i] : pts[i]; b = q; if (Math.hypot(q.x - a.x, q.y - a.y) >= 4) break; } const l = Math.hypot(a.x - b.x, a.y - b.y) || 1; return [(a.x - b.x) / l, (a.y - b.y) / l]; };
      const gone = new Set(), merged = [];
      for (const A of lines) {
        if (!A._raw || gone.has(A)) continue;
        const la = chainLen(A._raw); if (la < 5 || la > 50) continue;
        for (const ea of endsOf(A)) {
          const near = endsNear(ea, 2).filter(([M]) => M !== A && !gone.has(M));
          if (near.length !== 1) continue; // o singură altă bucată se termină aici (nu o îmbinare de trei)
          const [B, eb] = near[0];
          if (B.polarity !== A.polarity) continue;
          const lb = chainLen(B._raw); if (lb < 5 || lb > 50) continue;
          if (Math.max(A.thickness, B.thickness) > 1.6 * Math.min(A.thickness, B.thickness)) continue;
          const pa = ea === A._raw[A._raw.length - 1] ? A._raw : A._raw.slice().reverse();
          const pb = eb === B._raw[0] ? B._raw : B._raw.slice().reverse();
          const da = dirAt(pa, true), db = dirAt(pb, false);
          const turn = Math.acos(clamp(da[0] * -db[0] + da[1] * -db[1], -1, 1)); // 0 = continuă drept înainte
          if (turn < 8 * DEG || turn > 70 * DEG) continue;
          const pts = pa.concat(pb.slice(1)), th = median([A.thickness, B.thickness]);
          const c = fitCircle(pts), chord = Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);
          // (… sau s-a rupt chiar unde o traversează o linie lungă și subțire — un legato care trece peste linia
          //  portativului — și se îndoaie doar puțin acolo: nu e un arc perfect, dar e aceeași trăsătură)
          // (linia lungă chiar le TRAVERSEAZĂ: niciuna dintre bucăți nu merge de-a lungul ei)
          const angTo = (M, d) => { const ml = Math.hypot(M.seg.x2 - M.seg.x1, M.seg.y2 - M.seg.y1) || 1; return Math.abs((M.seg.x2 - M.seg.x1) / ml * d[1] - (M.seg.y2 - M.seg.y1) / ml * d[0]); };
          const crossed = turn <= 45 * DEG && la >= 8 && lb >= 8 && lines.some((M) => M !== A && M !== B && M.type === 'straight' && M.length >= 60 && M.thickness <= 3 &&
            distToSeg(ea.x, ea.y, M.seg.x1, M.seg.y1, M.seg.x2, M.seg.y2) <= M.thickness / 2 + 1.5 && angTo(M, da) >= Math.sin(15 * DEG) && angTo(M, db) >= Math.sin(15 * DEG));
          if (!c || c.r < 0.4 * chord || c.rms > (crossed ? Math.max(1, 0.03 * chord) : Math.max(0.3, 0.1 * th))) continue;
          const f = fitLine(pts), Lc = chainLen(pts);
          merged.push({
            type: 'curve', closed: false, polarity: A.polarity, length: Lc,
            angle: ((Math.atan2(-(f.y2 - f.y1), f.x2 - f.x1) / DEG) % 180 + 180) % 180,
            thickness: th, contrast: median([A.contrast, B.contrast]), maxDev: f.maxDev, rms: f.rms, gaps: 0, gapLength: 0, tokens: 0,
            seg: { x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2 }, points: pts.map((p) => [p.x, p.y]), gapFlags: pts.map(() => 0), circle: c,
          });
          gone.add(A); gone.add(B);
          break;
        }
      }
      if (gone.size) { for (let i = lines.length - 1; i >= 0; i--) if (gone.has(lines[i])) lines.splice(i, 1); lines.push(...merged); }
      for (const Ln of lines) delete Ln._raw;
    }
    lines.sort((a, b) => b.length - a.length);
    // dubluri finale: (1) o dreaptă scurtă aflată în întregime pe o dreaptă mai lungă, cu aceeași direcție;
    // (2) o linie scurtă ale cărei puncte stau TOATE pe alte linii, mai lungi (rest dintr-o intersecție)
    const keepL = [];
    const distToLine = (M, x, y) => {
      if (M.type === 'straight') return distToSeg(x, y, M.seg.x1, M.seg.y1, M.seg.x2, M.seg.y2);
      let b = Infinity; const q = M.points;
      for (let k = 1; k < q.length; k++) b = Math.min(b, distToSeg(x, y, q[k - 1][0], q[k - 1][1], q[k][0], q[k][1]));
      return b;
    };
    const bbOf = (L) => L.points.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
    for (const L of lines) L._bb = bbOf(L);
    // grilă grosieră de cutii, ca să nu se compare fiecare linie cu toate celelalte
    const GC = 64, bgrid = new Map();
    const cellsOf = (b, pad) => {
      const out = [];
      for (let gy = Math.floor((b[1] - pad) / GC); gy <= Math.floor((b[3] + pad) / GC); gy++)
        for (let gx = Math.floor((b[0] - pad) / GC); gx <= Math.floor((b[2] + pad) / GC); gx++) out.push(gx + ',' + gy);
      return out;
    };
    const nearKept = (b, pad) => {
      const seen = new Set(), out = [];
      for (const k of cellsOf(b, pad)) for (const M of bgrid.get(k) || []) if (!seen.has(M)) { seen.add(M); out.push(M); }
      return out.filter((M) => M._bb[0] <= b[2] + pad && M._bb[2] >= b[0] - pad && M._bb[1] <= b[3] + pad && M._bb[3] >= b[1] - pad);
    };
    for (const L of lines) {
      let dup = false;
      const cand = nearKept(L._bb, 15);
      if (L.type === 'straight') {
        for (const M of cand) {
          if (M.type !== 'straight' || M.length < L.length) continue;
          if (L.thickness > 1.5 * M.thickness + 0.5 && L.length < 0.5 * M.length) continue; // o grindă groasă pusă pe portativ nu e dublura lui
          let da = Math.abs(M.angle - L.angle) % 180; da = Math.min(da, 180 - da);
          if (da > 15) continue;
          const tol = Math.max(1, 0.5 * Math.max(M.thickness, L.thickness)) + 0.5;
          const s = M.seg;
          if (L.points.every(([x, y]) => distToSeg(x, y, s.x1, s.y1, s.x2, s.y2) <= tol)) { dup = true; break; }
        }
      }
      if (!dup && L.length < 3 * Math.max(o.minLength, 5) && cand.length) {
        const [x0, y0, x1, y1] = L._bb;
        // doar linii cu aceeași direcție (±25°): restul unei intersecții e o bucată din una dintre ele; o bară
        // perpendiculară pe două tije (becar, diez) nu e rest
        const near = cand.filter((M) => {
          if (!M.points.some(([x, y]) => x > x0 - 15 && x < x1 + 15 && y > y0 - 15 && y < y1 + 15)) return false;
          if (L.thickness > 1.5 * M.thickness + 0.5) return false;
          if (M.type !== 'straight' || L.type !== 'straight') return true;
          let da = Math.abs(M.angle - L.angle) % 180; da = Math.min(da, 180 - da);
          return da <= 25;
        });
        if (near.length) dup = L.points.every(([x, y]) => near.some((M) => distToLine(M, x, y) <= Math.max(1, 0.5 * Math.max(M.thickness, L.thickness)) + 0.5));
      }
      if (dup && o.logRejects) rej(L.points.map(([x, y]) => ({ x, y })), 'dublura', { len: L.length, thick: L.thickness });
      if (!dup) {
        keepL.push(L);
        for (const k of cellsOf(L._bb, 0)) { if (!bgrid.has(k)) bgrid.set(k, []); bgrid.get(k).push(L); }
      }
    }
    for (const L of keepL) delete L._bb;
    return { lines: keepL, chains: chains.length, tokens: tokens.length, rejected, usedPts };
  }

  // ------------------------------------------------------------------
  // 11. A DOUA TRECERE („decojire”): linii ascunse sub alte linii
  //     Unde trei linii se suprapun în aceeași pată de cerneală (bara unui diez pusă peste o linie de
  //     portativ și tăiată de două tije), prima trecere vede doar o pată. Se șterg părțile VIZIBILE ale
  //     dreptelor găsite (unde au hârtie de ambele părți) și se caută din nou, doar în zonele mici unde a
  //     rămas cerneală lipită de ce s-a șters.
  // ------------------------------------------------------------------
  function peelPass(gray, w, h, lines, o, noise, model) {
    const res = Float32Array.from(gray), peeled = new Uint8Array(w * h);
    const out = { extra: [], res, any: false };
    // „cât de închis față de hârtia DIN JUR” (hârtia poate fi crem, gri sau umbrită): cu modelul cernelii,
    // nivelul local al hârtiei; fără el, albul pur
    const paperAt = (x, y) => (model ? model.Pat(x, y) : 1);
    const darkness = (I, x, y, dk) => { const P = paperAt(x, y); return dk ? P - I : I - (1 - P); };
    if (o.mode === 'edges' || !o.peel || o.innerDetail) return out;
    const bil = (x, y) => bilinear(gray, w, h, x, y);
    let any = false;
    for (const L of lines) {
      // se șterg doar liniile SUBȚIRI (portativ, tije, bare de măsură): ele pot ascunde trăsături groase
      if (L.type !== 'straight' || L.polarity === 'edge' || L.thickness > 3 || L.length < Math.max(8, 4 * L.thickness)) continue;
      const dark = L.polarity !== 'light', c = Math.max(0.05, L.contrast || 0.3), th = Math.max(1, L.thickness);
      const { x1, y1, x2, y2 } = L.seg, len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 1) continue;
      const ux = (x2 - x1) / len, uy = (y2 - y1) / len, nx = -uy, ny = ux, hw = th / 2 + 0.9, so = th / 2 + 1;
      // unde e linia vizibilă singură (hârtie de ambele părți)? se șterge doar pe porțiuni vizibile de ≥ 3 px
      // la rând (o singură probă „vizibilă” în mijlocul unei bare oblice nu înseamnă că linia e liberă acolo)
      const nT = Math.floor(len / 0.5) + 1, vis = new Uint8Array(nT), papers = new Float32Array(nT);
      const sAs = new Float32Array(nT), sBs = new Float32Array(nT);
      for (let k = 0; k < nT; k++) {
        const cx = x1 + ux * k * 0.5, cy = y1 + uy * k * 0.5;
        sAs[k] = bil(cx + nx * so, cy + ny * so); sBs[k] = bil(cx - nx * so, cy - ny * so);
      }
      // nivelul hârtiei pentru TOATĂ linia (nu punct cu punct: pe o pată neagră ambele părți sunt la fel de
      // negre, iar o comparație locală ar spune „vizibilă”)
      const sideBest = Array.from(sAs, (a, k) => (dark ? Math.max(a, sBs[k]) : Math.min(a, sBs[k])));
      const paperRef = percentile(sideBest, dark ? 0.9 : 0.1);
      for (let k = 0; k < nT; k++) {
        papers[k] = paperRef;
        vis[k] = dark ? (Math.min(sAs[k], sBs[k]) >= paperRef - 0.35 * c ? 1 : 0) : (Math.max(sAs[k], sBs[k]) <= paperRef + 0.35 * c ? 1 : 0);
      }
      for (let k = 0; k < nT; k++) {
        if (!vis[k]) continue;
        let a = k, b = k;
        while (a > 0 && vis[a - 1]) a--;
        while (b < nT - 1 && vis[b + 1]) b++;
        if (b - a + 1 < 6) { k = b; continue; }
        for (let j = a; j <= b; j++) vis[j] = 2;
        k = b;
      }
      for (let k = 0; k < nT; k++) {
        if (vis[k] !== 2) continue;
        const t = k * 0.5, cx = x1 + ux * t, cy = y1 + uy * t, paper = papers[k];
        for (let q = -hw; q <= hw + 1e-9; q += 0.5) {
          const px = Math.round(cx + nx * q), py = Math.round(cy + ny * q);
          if (px < 0 || py < 0 || px >= w || py >= h) continue;
          const k = py * w + px;
          res[k] = paper; peeled[k] = 1; any = true;
        }
      }
    }
    if (!any) return out;
    out.any = true;
    // zone de lucru: celule 16×16 cu cerneală rămasă la ≤ 3 px de ceva șters
    const C = 16, gw = Math.ceil(w / C), gh = Math.ceil(h / C), cell = new Uint8Array(gw * gh);
    const near = new Uint8Array(w * h); // dilatarea lui „peeled” cu 3 px (pătrat), separabil
    const tmp = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let m = 0; for (let d = -3; d <= 3 && !m; d++) { const xx = x + d; if (xx >= 0 && xx < w && peeled[y * w + xx]) m = 1; }
      tmp[y * w + x] = m;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let m = 0; for (let d = -3; d <= 3 && !m; d++) { const yy = y + d; if (yy >= 0 && yy < h && tmp[yy * w + x]) m = 1; }
      near[y * w + x] = m;
    }
    const inkThr = 0.6; // cerneală clară (pentru linii închise); pentru linii deschise invers
    const lightMode = lines.length && lines.filter((L) => L.polarity === 'light').length > lines.length / 2;
    // doar unde a rămas cerneală GROASĂ (pixel cu tot vecinătatea 3×3 cerneală) lângă ceva șters
    // (cell = 2: cerneală groasă lângă ceva șters → punct de pornire; cell = 1: doar cerneală groasă, prin
    //  care zona se extinde, ca o grindă lungă să nu fie tăiată în două de granița dintre celule)
    // cerneală = mai închisă decât jumătatea drumului dintre hârtia locală și cerneală (aceeași regulă ca masca
    // modelului); fără model, pragul fix
    const isInk = model
      ? (k) => { const x = k % w, y = (k / w) | 0, P = model.Pat(x, y); if (P - model.Q < model.minC) return false; return (model.dark ? res[k] : 1 - res[k]) < 0.5 * (P + model.Q); }
      : (k) => (lightMode ? res[k] > 1 - inkThr : res[k] < inkThr);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const k = y * w + x;
      if (peeled[k] || !isInk(k)) continue;
      let solid = true;
      for (let dy = -1; dy <= 1 && solid; dy++) for (let dx = -1; dx <= 1; dx++) if (!isInk(k + dy * w + dx)) { solid = false; break; }
      if (!solid) continue;
      const ci = Math.floor(y / C) * gw + Math.floor(x / C);
      cell[ci] = Math.max(cell[ci], near[k] ? 2 : 1);
    }
    // componente conexe de celule → cutii
    const seen = new Uint8Array(gw * gh), boxes = [];
    for (let i = 0; i < gw * gh; i++) {
      if (cell[i] !== 2 || seen[i]) continue;
      let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
      const st = [i]; seen[i] = 1;
      while (st.length) {
        const j = st.pop(), cx = j % gw, cy = (j / gw) | 0;
        x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const ax = cx + dx, ay = cy + dy, a = ay * gw + ax;
          if (ax >= 0 && ay >= 0 && ax < gw && ay < gh && cell[a] && !seen[a]) { seen[a] = 1; st.push(a); }
        }
      }
      const M = 8;
      boxes.push([Math.max(0, x0 * C - M), Math.max(0, y0 * C - M), Math.min(w, (x1 + 1) * C + M), Math.min(h, (y1 + 1) * C + M)]);
    }
    const extra = [];
    // a doua trecere caută doar trăsături groase: scările fine (cele mai scumpe) nu mai sunt necesare
    const o2 = Object.assign({}, o, { peel: false, logRejects: false, fixedNoise: noise || 0, maxGap: 0, aspectMin: 1.8, minWidth: Math.max(o.minWidth, 2.5), maxWidth: Math.max(Math.max(o.minWidth, 2.5), Math.min(o.maxWidth, 12)) });
    for (const [bx0, by0, bx1, by1] of boxes) {
      const cw = bx1 - bx0, ch = by1 - by0;
      if (cw < 8 || ch < 8) continue;
      const sub = new Float32Array(cw * ch);
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) sub[y * cw + x] = res[(by0 + y) * w + bx0 + x];
      const det = detectStage(sub, cw, ch, o2, null);
      const r = groupStage(sub, cw, ch, det, o2);
      for (const L of r.lines) {
        // se caută doar trăsături groase, drepte, întregi (barele ascunse); restul e deja găsit sau e zgomot
        if (L.type !== 'straight' || L.thickness < 2.5 || L.gaps > 0 || L.length < 1.75 * L.thickness) continue;
        // ... care se văd ca bară în imaginea ORIGINALĂ: hârtie deasupra și dedesubt pe cel puțin jumătate din
        // lungime (un nod unde se întâlnesc mai multe linii are linii care pleacă din el în toate părțile)
        {
          const sg = L.seg, ll = Math.hypot(sg.x2 - sg.x1, sg.y2 - sg.y1) || 1, ux = (sg.x2 - sg.x1) / ll, uy = (sg.y2 - sg.y1) / ll;
          const so2 = L.thickness / 2 + 1.2, dk = L.polarity !== 'light', cc = Math.max(0.05, L.contrast || 0.3);
          let vs = 0, nt = 0;
          for (let t = 0.5; t < ll; t += 1) {
            const px = sg.x1 + bx0 + ux * t, py = sg.y1 + by0 + uy * t;
            const a = bil(px - uy * so2, py + ux * so2), b = bil(px + uy * so2, py - ux * so2);
            const paperA = darkness(a, px, py, dk), paperB = darkness(b, px, py, dk); // „cerneală” față de hârtia locală
            const wa = paperA < 0.35 * cc, wb = paperB < 0.35 * cc;
            vs += wa && wb ? 1 : wa || wb ? 0.5 : 0; nt++;
          }
          if (nt && vs < 0.5 * nt) continue;
          // ... și e GROASĂ și în original, pe lungimea ei (mediana grosimii transversale), nu doar în imaginea decojită
          const wsamp = [], R = L.thickness / 2 + 1.5, cent = [];
          for (let t = 0.5; t < ll; t += 1) {
            const px = sg.x1 + bx0 + ux * t, py = sg.y1 + by0 + uy * t, I0 = bil(px, py);
            cent.push(darkness(I0, px, py, dk));
            let a = 0;
            for (let q = -R; q <= R + 1e-9; q += 0.5) { const I = bil(px - uy * q, py + ux * q); a += Math.max(0, darkness(I, px, py, dk)) * 0.5; }
            wsamp.push(a);
          }
          const c0 = Math.max(0.05, percentile(cent, 0.9)); // contrastul cernelii în ORIGINAL
          for (let k = 0; k < wsamp.length; k++) wsamp[k] /= c0;
          if (wsamp.length && median(wsamp) < 0.7 * L.thickness) continue;
        }
        // o bucată tăiată de marginea cutiei e un fragment al unui obiect mai mare: nu se ia
        const touches = L.points.some(([x, y]) => (x < 1.5 && bx0 > 0) || (y < 1.5 && by0 > 0) || (x > cw - 2.5 && bx1 < w) || (y > ch - 2.5 && by1 < h));
        if (touches) continue;
        L.points = L.points.map(([x, y]) => [x + bx0, y + by0]);
        L.seg = { x1: L.seg.x1 + bx0, y1: L.seg.y1 + by0, x2: L.seg.x2 + bx0, y2: L.seg.y2 + by0 };
        if (L.circle) L.circle = Object.assign({}, L.circle, { cx: L.circle.cx + bx0, cy: L.circle.cy + by0 });
        L.hidden = true;
        extra.push(L);
      }
    }
    // dubluri față de prima trecere: o linie nouă care stă (aproape) toată pe una veche, cu aceeași direcție
    const GC = 32, grid = new Map();
    lines.forEach((L, li) => {
      const seen2 = new Set();
      for (const [x, y] of L.points) {
        const key = Math.floor(x / GC) + ',' + Math.floor(y / GC);
        if (seen2.has(key)) continue; seen2.add(key);
        if (!grid.has(key)) grid.set(key, []); grid.get(key).push(li);
      }
    });
    const dSeg = (L, x, y) => {
      if (L.type === 'straight') return distToSeg(x, y, L.seg.x1, L.seg.y1, L.seg.x2, L.seg.y2);
      let b = Infinity; const q = L.points;
      for (let k = 1; k < q.length; k++) b = Math.min(b, distToSeg(x, y, q[k - 1][0], q[k - 1][1], q[k][0], q[k][1]));
      return b;
    };
    out.extra = extra.filter((N) => {
      const cand = new Set();
      for (const [x, y] of N.points) for (const li of grid.get(Math.floor(x / GC) + ',' + Math.floor(y / GC)) || []) cand.add(li);
      for (const li of cand) {
        const M = lines[li];
        // dublură = aceeași direcție (±8°) ȘI grosime asemănătoare; o bară groasă pusă peste o linie subțire nu e dublură
        if (Math.max(M.thickness, N.thickness) > 1.6 * Math.max(0.5, Math.min(M.thickness, N.thickness))) continue;
        if (M.type === 'straight' && N.type === 'straight') {
          let da = Math.abs(M.angle - N.angle) % 180; da = Math.min(da, 180 - da);
          if (da > 8) continue;
        }
        const tol = Math.max(1, 0.5 * Math.max(M.thickness, N.thickness)) + 0.75;
        const onIt = N.points.filter(([x, y]) => dSeg(M, x, y) <= tol).length;
        if (onIt >= 0.6 * N.points.length) return false;
      }
      return true;
    });
    return out;
  }

  // ------------------------------------------------------------------
  // 12. SCHELET: literele, cheile și orice trăsătură rămasă neexplicată
  //     Unde trăsăturile se unesc într-o pată (un „A” mic și gros), profilul transversal nu mai e bun.
  //     Cerneala se „subțiază” uniform din margini (Zhang–Suen) până rămâne scheletul de 1 px; scheletul se
  //     taie în ramuri la îmbinări, mustățile scurte se taie, ramurile care se continuă drept prin îmbinare
  //     se unesc, colțurile se despart, iar fiecare punct se rafinează sub-pixel pe imaginea reală.
  //     Se păstrează doar ramurile pe care nu le-a găsit deja prima trecere.
  // ------------------------------------------------------------------
  // distanța până la hârtie (chamfer 1 / √2) pe o mască cu chenar de 1 px
  function chamferDT(W, H, src, dst) {
    for (let i = 0; i < W * H; i++) dst[i] = src(i) ? 1e6 : 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (dst[i]) dst[i] = Math.min(dst[i], dst[i - 1] + 1, dst[i - W] + 1, dst[i - W - 1] + 1.414, dst[i - W + 1] + 1.414); }
    for (let y = H - 2; y >= 1; y--) for (let x = W - 2; x >= 1; x--) { const i = y * W + x; if (dst[i]) dst[i] = Math.min(dst[i], dst[i + 1] + 1, dst[i + W] + 1, dst[i + W + 1] + 1.414, dst[i + W - 1] + 1.414); }
  }

  // Modelul cernelii: nivelul hârtiei pe plăci (local), nivelul cernelii (global), masca binară la jumătatea
  // drumului hârtie → cerneală (păstrează aria) și distanța fiecărui pixel de cerneală până la hârtie.
  // Îl folosesc scheletul, petele și explicația „de ce nu e linie aici?”.
  function inkModel(gray, w, h, noise, pol) {
    const dark = pol !== -1;
    const sv = (x, y) => { const v = bilinear(gray, w, h, x, y); return dark ? v : 1 - v; }; // 1 hârtie … 0 cerneală
    const svi = (i) => (dark ? gray[i] : 1 - gray[i]);

    // 1. hârtia (locală, pe plăci) și cerneala (globală)
    const T = 48, tx = Math.ceil(w / T), ty = Math.ceil(h / T), tp = new Float32Array(tx * ty), tmin = new Float32Array(tx * ty);
    const buf = [];
    for (let j = 0; j < ty; j++) for (let i = 0; i < tx; i++) {
      buf.length = 0;
      for (let y = j * T; y < Math.min(h, (j + 1) * T); y += 2) for (let x = i * T; x < Math.min(w, (i + 1) * T); x += 2) buf.push(svi(y * w + x));
      buf.sort((a, b) => a - b);
      tp[j * tx + i] = buf[Math.floor(0.9 * (buf.length - 1))];
      tmin[j * tx + i] = buf[Math.min(buf.length - 1, 2)];
    }
    const Pm = new Float32Array(tx * ty), inkT = [];
    for (let j = 0; j < ty; j++) for (let i = 0; i < tx; i++) {
      buf.length = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const jj = j + dj, ii = i + di; if (jj >= 0 && ii >= 0 && jj < ty && ii < tx) buf.push(tp[jj * tx + ii]);
      }
      Pm[j * tx + i] = Math.max(tp[j * tx + i], median(buf));
      if (tmin[j * tx + i] < Pm[j * tx + i] - 0.2) inkT.push(tmin[j * tx + i]);
    }
    if (!inkT.length) return null;
    const Q = median(inkT), minC = Math.max(0.15, 6 * (noise || 0));
    const Pat = (x, y) => {
      const fx = clamp((x + 0.5) / T - 0.5, 0, tx - 1), fy = clamp((y + 0.5) / T - 0.5, 0, ty - 1);
      const i0 = Math.floor(fx), j0 = Math.floor(fy), i1 = Math.min(tx - 1, i0 + 1), j1 = Math.min(ty - 1, j0 + 1), ax = fx - i0, ay = fy - j0;
      return (Pm[j0 * tx + i0] * (1 - ax) + Pm[j0 * tx + i1] * ax) * (1 - ay) + (Pm[j1 * tx + i0] * (1 - ax) + Pm[j1 * tx + i1] * ax) * ay;
    };
    // cât de „cerneală” e un punct: 0 hârtie … 1 cerneală plină
    const inkAt = (x, y) => { const P = Pat(x, y); return P - Q < minC ? 0 : clamp((P - sv(x, y)) / (P - Q), 0, 1); };

    // 2. masca binară (prag la jumătatea drumului hârtie → cerneală: păstrează aria), cu chenar de 1 px
    const W = w + 2, H = h + 2, m = new Uint8Array(W * H);
    let nInk = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const P = Pat(x, y); if (P - Q < minC) continue;
      if (svi(y * w + x) < 0.5 * (P + Q)) { m[(y + 1) * W + x + 1] = 1; nInk++; }
    }
    if (!nInk) return null;
    // distanța până la hârtie (chamfer 1 / √2): jumătate din grosimea locală
    const dt = new Float32Array(W * H);
    chamferDT(W, H, (i) => m[i], dt);
    return { dark, sv, svi, Pat, Q, minC, inkAt, W, H, m, dt };
  }

  function skeletonPass(gray, w, h, lines, o, noise, pol, model, store) {
    const none = { add: [], drop: new Set() };
    if (o.mode === 'edges' || o.innerDetail || o.skeleton === false) return none;
    if (!model) model = inkModel(gray, w, h, noise, pol);
    if (!model) return none;
    const { dark, Pat, Q, inkAt, W, H, dt } = model;
    const chamfer = (src, dst) => chamferDT(W, H, src, dst);
    // subțierea depinde doar de imagine și de grosimea maximă (amândouă în cheia sesiunii): se ține minte
    const thinKey = o.maxWidth;
    let m, cand;
    if (store && store.thin && store.thin.key === thinKey) { m = store.thin.m.slice(); cand = store.thin.cand.slice(); }
    else {
    m = model.m.slice();
    // pete mai groase decât grosimea maximă nu sunt linii: se scot (și grăbesc subțierea)
    const R0 = o.maxWidth / 2 + 1;
    let anyCore = false;
    for (let i = 0; i < W * H; i++) if (dt[i] > R0) { anyCore = true; break; }
    if (anyCore) {
      const d2 = new Float32Array(W * H);
      chamfer((i) => !(dt[i] > R0), d2);
      for (let i = 0; i < W * H; i++) if (m[i] && d2[i] <= R0 + 1) m[i] = 0;
    }

    // 3. subțiere Zhang–Suen
    cand = [];
    for (let i = 0; i < W * H; i++) if (m[i]) cand.push(i);
    const del = [];
    for (let it = 0; it < 80; it++) {
      let changed = 0;
      for (let step = 0; step < 2; step++) {
        del.length = 0;
        for (let k = 0; k < cand.length; k++) {
          const i = cand[k]; if (!m[i]) continue;
          const p0 = m[i - W], p1 = m[i - W + 1], p2 = m[i + 1], p3 = m[i + W + 1], p4 = m[i + W], p5 = m[i + W - 1], p6 = m[i - 1], p7 = m[i - W - 1];
          const B = p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7;
          if (B < 2 || B > 6) continue;
          const A = (1 - p0) * p1 + (1 - p1) * p2 + (1 - p2) * p3 + (1 - p3) * p4 + (1 - p4) * p5 + (1 - p5) * p6 + (1 - p6) * p7 + (1 - p7) * p0;
          if (A !== 1) continue;
          if (step === 0 ? p0 * p2 * p4 || p2 * p4 * p6 : p0 * p2 * p6 || p0 * p4 * p6) continue;
          del.push(i);
        }
        for (const i of del) m[i] = 0;
        changed += del.length;
      }
      cand = cand.filter((i) => m[i]);
      if (!changed) break;
    }
    if (store) store.thin = { key: thinKey, m: m.slice(), cand: cand.slice() };
    }
    const sk = cand;
    if (!sk.length) return none;

    // 4. noduri: capete (o singură trecere) și îmbinări (≥ 3 treceri), grupate pe insule
    const NB = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1];
    const node = new Uint8Array(W * H), jid = new Int32Array(W * H).fill(-1);
    const crossN = (i) => { let A = 0; for (let j = 0; j < 8; j++) A += (1 - m[i + NB[j]]) * m[i + NB[(j + 1) & 7]]; return A; };
    for (const i of sk) {
      let B = 0; for (let j = 0; j < 8; j++) B += m[i + NB[j]];
      if (!B) { m[i] = 0; continue; }
      const c = crossN(i);
      if (c <= 1) node[i] = 1; else if (c >= 3) node[i] = 2;
    }
    let nJ = 0;
    for (const i of sk) {
      if (node[i] !== 2 || jid[i] >= 0) continue;
      const st = [i]; jid[i] = nJ;
      while (st.length) { const a = st.pop(); for (const d of NB) { const b = a + d; if (node[b] === 2 && jid[b] < 0) { jid[b] = nJ; st.push(b); } } }
      nJ++;
    }
    const adj = (a, b) => Math.abs((a % W) - (b % W)) <= 1 && Math.abs(((a / W) | 0) - ((b / W) | 0)) <= 1;

    // 5. ramuri: drumuri de la nod la nod
    const vis = new Uint8Array(W * H), branches = [];
    const trace = (a, b) => {
      const p = [a, b]; let prev = a, cur = b;
      if (!node[b]) vis[b] = 1;
      for (let guard = 0; guard < W * H && !node[cur]; guard++) {
        const cs = [];
        for (const d of NB) {
          const q = cur + d;
          if (!m[q] || q === prev) continue;
          if (node[q]) { if (p.length < 4 && (q === a || (node[q] === 2 && jid[q] === jid[a]))) continue; cs.push(q); }
          else if (!vis[q]) cs.push(q);
        }
        if (!cs.length) break;
        let nx = cs.find((q) => node[q]);
        if (nx === undefined) {
          const far = cs.filter((q) => !adj(q, prev));
          nx = far.length ? far[0] : cs[0];
          // colțul unei trepte (vecin doar cu cur și nx) nu mai pornește o ramură separată
          for (const q of cs) {
            if (q === nx || node[q]) continue;
            let only = true;
            for (const d of NB) { const r = q + d; if (m[r] && r !== cur && r !== nx && r !== prev) { only = false; break; } }
            if (only) vis[q] = 1;
          }
        }
        p.push(nx); if (!node[nx]) vis[nx] = 1; prev = cur; cur = nx;
      }
      return p;
    };
    const seen = new Set();
    for (const i of sk) {
      if (!node[i] || !m[i]) continue;
      for (const d of NB) {
        const q = i + d; if (!m[q]) continue;
        if (node[q]) {
          if (node[i] === 2 && node[q] === 2 && jid[i] === jid[q]) continue;
          const key = Math.min(i, q) * (W * H) + Math.max(i, q);
          if (!seen.has(key)) { seen.add(key); branches.push([i, q]); }
          continue;
        }
        if (vis[q]) continue;
        branches.push(trace(i, q));
      }
    }
    for (const i of sk) { // bucle fără niciun nod („o”, „0”)
      if (node[i] || vis[i] || !m[i]) continue;
      const q = NB.map((d) => i + d).find((r) => m[r] && !vis[r] && !node[r]);
      if (q === undefined) continue;
      node[i] = 3; vis[i] = 1;
      branches.push(trace(i, q));
    }

    // 6. curățare: mustățile (ramuri scurte cu un capăt liber, născute din colțurile unei trăsături groase)
    const BR = branches.filter((p) => p.length >= 2).map((p) => ({ p, alive: true }));
    const endJ = (i) => (node[i] === 2 ? jid[i] : node[i] === 3 ? -2 - i : -1);
    const tipAt = new Map(), tipDir = new Map();
    const dirFrom = (b, e, J) => { // direcția ramurii plecând din îmbinare, pe primii ~2 grosimi (un vârf oprește)
      const p = b.p, n = p.length, at = (k) => (e ? p[n - 1 - k] : p[k]);
      const Lmax = Math.max(5, 4 * dt[J]);
      let k = 1, acc = 0;
      for (; k < n; k++) {
        const a = at(k - 1), c = at(k);
        acc += Math.hypot((c % W) - (a % W), ((c / W) | 0) - ((a / W) | 0));
        if (acc > Lmax && k > 1) { k--; break; }
        if (tipDir.has(c)) break;
      }
      k = Math.min(k, n - 1);
      const a = at(0), c = at(k), dx = (c % W) - (a % W), dy = ((c / W) | 0) - ((a / W) | 0), l = Math.hypot(dx, dy) || 1;
      return [dx / l, dy / l];
    };
    const endsMap = () => {
      const M = new Map();
      for (const b of BR) if (b.alive) for (const e of [0, 1]) {
        const j = endJ(e ? b.p[b.p.length - 1] : b.p[0]); if (j < 0) continue;
        if (!M.has(j)) M.set(j, []); M.get(j).push({ b, e });
      }
      return M;
    };
    // vârful unui colț gros (vârful lui „A”, „V”): scheletul face un „Y” — două brațe și o mustață spre vârf.
    // Mustața se scoate, iar brațele se vor uni prin vârf (colțul se desparte apoi în două linii).
    for (let pass = 0; pass < 2; pass++) {
      const M = endsMap();
      for (const b of BR) {
        if (!b.alive) continue;
        const a = b.p[0], z = b.p[b.p.length - 1], fa = node[a] === 1, fz = node[z] === 1;
        if (fa === fz) continue;
        const J = fa ? z : a, j = endJ(J);
        const refs = j >= 0 ? (M.get(j) || []).filter((r) => r.b.alive && r.b !== b) : [];
        if (refs.length < 2) continue; // nu se taie ramura care ține îmbinarea în viață
        const E = fa ? a : z;
        if (refs.length === 2 && b.p.length <= 1.2 * dt[J] + 2 && !tipAt.has(j)) {
          const JA = refs[0].e ? refs[0].b.p[refs[0].b.p.length - 1] : refs[0].b.p[0], JB = refs[1].e ? refs[1].b.p[refs[1].b.p.length - 1] : refs[1].b.p[0];
          const d1 = dirFrom(refs[0].b, refs[0].e, JA), d2 = dirFrom(refs[1].b, refs[1].e, JB), ds = dirFrom(b, fa ? 1 : 0, J);
          const sx = d1[0] + d2[0], sy = d1[1] + d2[1], sl = Math.hypot(sx, sy);
          // mustața stă pe bisectoarea brațelor (nu e continuarea unuia dintre ele, ca piciorul unui „A” sub bară)
          const a1 = Math.acos(clamp(-(ds[0] * d1[0] + ds[1] * d1[1]), -1, 1)), a2 = Math.acos(clamp(-(ds[0] * d2[0] + ds[1] * d2[1]), -1, 1));
          if (refs[0].b !== refs[1].b && d1[0] * d2[0] + d1[1] * d2[1] > Math.cos(80 * DEG) && sl > 1e-6 &&
              -(ds[0] * sx + ds[1] * sy) / sl >= Math.cos(40 * DEG) && Math.abs(a1 - a2) < 35 * DEG) {
            b.alive = false; tipAt.set(j, E); tipDir.set(E, [-sx / sl, -sy / sl]); continue;
          }
        }
        // cât iese mustața din discul îmbinării: un colț de trăsătură groasă iese puțin, o trăsătură adevărată mult
        const prot = Math.hypot((E % W) - (J % W), ((E / W) | 0) - ((J / W) | 0)) + dt[E] - dt[J];
        if (prot < Math.max(1.2, 0.6 * dt[J])) b.alive = false;
      }
    }

    // 7. unire prin îmbinări: două ramuri care se continuă (singurele rămase, sau cele mai drepte)
    const endsAt = endsMap();
    for (const [j, refs] of endsAt) {
      for (let guard = 0; guard < 20; guard++) {
        const list = refs.filter((r) => r.b.alive);
        if (list.length < 2) break;
        let best = null;
        for (let a = 0; a < list.length; a++) for (let c = a + 1; c < list.length; c++) {
          const A = list[a], C = list[c]; if (A.b === C.b) continue;
          const JA = A.e ? A.b.p[A.b.p.length - 1] : A.b.p[0], JC = C.e ? C.b.p[C.b.p.length - 1] : C.b.p[0];
          const da = dirFrom(A.b, A.e, JA), dc = dirFrom(C.b, C.e, JC);
          const ang = Math.acos(clamp(-(da[0] * dc[0] + da[1] * dc[1]), -1, 1));
          if (!best || ang < best.ang) best = { A, C, ang };
        }
        if (!best || best.ang > (list.length > 2 ? 45 : tipAt.has(j) ? 180 : 150) * DEG) break;
        const { A, C } = best;
        let pa = A.e ? A.b.p : A.b.p.slice().reverse(), pc = C.e ? C.b.p.slice().reverse() : C.b.p;
        let joined;
        if (list.length === 2 && tipAt.has(j)) { // colț cu vârf: brațele merg până în vârf, nu doar până la îmbinare
          const J = pa[pa.length - 1], k = Math.max(1, Math.round(dt[J]));
          pa = pa.slice(0, Math.max(2, pa.length - k)); pc = pc.slice(Math.min(pc.length - 2, k));
          joined = pa.concat([tipAt.get(j)], pc);
        } else joined = pa.concat(pc.slice(adj(pa[pa.length - 1], pc[0]) && pa[pa.length - 1] !== pc[0] ? 0 : 1));
        const nb = { p: joined, alive: true };
        A.b.alive = false; C.b.alive = false; BR.push(nb);
        // celelalte capete ale ramurilor unite arată acum spre ramura nouă
        for (const [old, oe, ne] of [[A.b, 1 - A.e, 0], [C.b, 1 - C.e, 1]]) {
          const jj = endJ(oe ? old.p[old.p.length - 1] : old.p[0]);
          if (jj >= 0 && endsAt.has(jj)) endsAt.get(jj).push({ b: nb, e: ne });
        }
      }
    }

    // 8. ramuri → puncte sub-pixel (centrul cernelii pe normală) și grosime (aria cernelii / contrast)
    const toX = (i) => (i % W) - 1, toY = (i) => ((i / W) | 0) - 1;
    const pieces = [];
    for (const b of BR) {
      if (!b.alive) continue;
      const p = b.p, n = p.length;
      if (n < 3) continue;
      const free0 = node[p[0]] === 1, free1 = node[p[n - 1]] === 1;
      const closed = p[0] === p[n - 1];
      const nrm = [], offs = [], wids = [];
      for (let k = 0; k < n; k++) {
        const a = p[Math.max(0, k - 3)], c = p[Math.min(n - 1, k + 3)];
        let dx = toX(c) - toX(a), dy = toY(c) - toY(a); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        const x = toX(p[k]), y = toY(p[k]), nx = -dy, ny = dx, R = dt[p[k]] + 1.5;
        // doar cerneala legată de centru (fără o trăsătură vecină, despărțită de hârtie)
        let sw = inkAt(x, y), sq = 0;
        for (const sg of [1, -1]) for (let t = 0.25; t <= R + 1e-9; t += 0.25) {
          const v = inkAt(x + sg * nx * t, y + sg * ny * t); if (v < 0.25) break;
          sw += v; sq += sg * v * t;
        }
        const lim = Math.max(1.2, 0.75 * dt[p[k]]);
        nrm.push([nx, ny]); offs.push(sw > 0 ? clamp(sq / sw, -lim, lim) : 0); wids.push(sw * 0.25);
      }
      // lângă o îmbinare profilul e stricat de cealaltă trăsătură: se păstrează abaterea primului punct curat
      const z0 = free0 || closed ? 0 : Math.min(Math.round(dt[p[0]]), Math.floor((n - 1) / 3));
      const z1 = free1 || closed ? 0 : Math.min(Math.round(dt[p[n - 1]]), Math.floor((n - 1) / 3));
      for (let k = 0; k < z0; k++) offs[k] = offs[z0];
      for (let k = n - z1; k < n; k++) offs[k] = offs[n - 1 - z1];
      let pts = p.map((i, k) => ({ x: toX(i) + nrm[k][0] * offs[k], y: toY(i) + nrm[k][1] * offs[k], w: k < z0 || k >= n - z1 ? undefined : wids[k] }));
      // vârfurile colțurilor groase: punctul merge până unde se termină cerneala, în direcția vârfului
      p.forEach((i, k) => {
        const d = tipDir.get(i); if (!d || k === 0 || k === n - 1) return;
        let t = 0;
        for (let s2 = 0.25; s2 <= dt[i] + 2.5; s2 += 0.25) { if (inkAt(toX(i) + d[0] * s2, toY(i) + d[1] * s2) < 0.5) break; t = s2; }
        pts[k] = { x: toX(i) + d[0] * t, y: toY(i) + d[1] * t, tip: true, w: undefined };
      });
      // netezire ușoară a treptelor de pixel
      if (n >= 5) pts = pts.map((q, k) => (k === 0 || k === n - 1 || q.tip ? q : { x: 0.25 * pts[k - 1].x + 0.5 * q.x + 0.25 * pts[k + 1].x, y: 0.25 * pts[k - 1].y + 0.5 * q.y + 0.25 * pts[k + 1].y, w: q.w }));
      const inner = wids.filter((_, k) => k >= Math.min(n / 3, dt[p[0]]) && k <= n - 1 - Math.min(n / 3, dt[p[n - 1]]));
      const wd = Math.max(0.5, median(inner.length ? inner : wids));
      // capetele libere: scheletul se oprește cu ~o jumătate de grosime înaintea capătului real
      const extend = (atEnd) => {
        const q = atEnd ? pts[pts.length - 1] : pts[0], r = atEnd ? pts[Math.max(0, pts.length - 5)] : pts[Math.min(pts.length - 1, 4)];
        let ux = q.x - r.x, uy = q.y - r.y; const l = Math.hypot(ux, uy); if (l < 1e-6) return;
        ux /= l; uy /= l;
        let t = 0;
        for (let s = 0.25; s <= wd / 2 + 2; s += 0.25) { if (inkAt(q.x + ux * s, q.y + uy * s) < 0.5) break; t = s; }
        if (t >= 0.25) { const e = { x: q.x + ux * t, y: q.y + uy * t }; if (atEnd) pts.push(e); else pts.unshift(e); }
      };
      if (!closed) { if (free1) extend(true); if (free0) extend(false); }
      const dense = [pts[0]];
      for (const q of pts.slice(1)) {
        if (Math.hypot(q.x - dense[dense.length - 1].x, q.y - dense[dense.length - 1].y) >= 0.5) dense.push(q);
        else if (q.tip) dense[dense.length - 1] = q;
      }
      if (dense.length < 2) continue;
      // o buclă cu colțuri (un dreptunghi) se deschide în colțul cel mai ascuțit și se tratează ca un drum
      let closedLoop = closed;
      if (closed && o.cornerAngle > 0 && dense.length >= 8) {
        const N = dense.length - 1, m = Math.max(2, Math.round(wd + 1));
        let bk = -1, bt = 0;
        for (let k = 0; k < N; k++) {
          const a = dense[(k - m + N) % N], q = dense[k], c = dense[(k + m) % N];
          const l1 = Math.hypot(q.x - a.x, q.y - a.y) || 1, l2 = Math.hypot(c.x - q.x, c.y - q.y) || 1;
          const t = angBetween((q.x - a.x) / l1, (q.y - a.y) / l1, (c.x - q.x) / l2, (c.y - q.y) / l2);
          if (t > bt) { bt = t; bk = k; }
        }
        if (bt >= o.cornerAngle * DEG) {
          const rot = dense.slice(bk, N).concat(dense.slice(0, bk + 1));
          dense.length = 0; dense.push(...rot); closedLoop = false;
        }
      }
      // întâi la vârfurile știute, apoi la colțurile găsite pe formă
      const byTip = [];
      let st = 0;
      dense.forEach((q, k) => { if (q.tip && k > st && k < dense.length - 1) { byTip.push(dense.slice(st, k + 1)); st = k; } });
      byTip.push(dense.slice(st));
      const parts = [];
      for (const bt of byTip) for (const pc of (o.cornerAngle > 0 && !closedLoop ? splitCorners(bt, Math.max(2.5, 0.8 * wd + 1), o.cornerAngle * DEG) : [bt])) parts.push(pc);
      parts.forEach((pc, k) => {
        if (pc.length < 2) return;
        // grosimea bucății, din punctele ei (lângă vârful unui „A” picioarele se lipesc: acolo nu se măsoară)
        // grosimea = aria cernelii / contrastul trăsăturii (o linie gri nu e mai subțire decât una neagră)
        const cpk = Math.max(0.3, percentile(pc.map((q) => inkAt(q.x, q.y)), 0.9));
        const ws = pc.filter((q) => q.w !== undefined).map((q) => q.w / cpk);
        const tipEnd = (q) => !!q.tip;
        const free = [(k === 0 && free0 && !closed) || tipEnd(pc[0]), (k === parts.length - 1 && free1 && !closed) || tipEnd(pc[pc.length - 1])];
        // între două îmbinări profilul e ușor „umflat” de trăsăturile vecine: se ia secțiunea mai îngustă
        const wq = ws.length >= 2 ? (free[0] || free[1] || closed ? median(ws) : percentile(ws, ws.length <= 5 ? 0 : 0.3)) : wd;
        pieces.push({ pts: pc, wd: Math.max(0.5, wq), closed: closedLoop && parts.length === 1, free });
      });
    }

    // 9. ce a găsit deja prima trecere: un punct e „acoperit” dacă o linie veche trece prin el ÎN ACEEAȘI direcție
    //    (o bară care doar atinge un picior nu e acoperită de picior)
    const GC = 8, grid = new Map();
    const addSeg = (L, ax, ay, bx, by, dx, dy) => {
      const r = Math.max(1, L.thickness || 1) / 2 + 1, l = Math.hypot(bx - ax, by - ay), dl = Math.hypot(dx, dy); if (l < 1e-6 || dl < 1e-6) return;
      const e = [L, ax, ay, bx, by, r, dx / dl, dy / dl];
      for (let cy = Math.floor((Math.min(ay, by) - r) / GC); cy <= Math.floor((Math.max(ay, by) + r) / GC); cy++)
        for (let cx = Math.floor((Math.min(ax, bx) - r) / GC); cx <= Math.floor((Math.max(ax, bx) + r) / GC); cx++) {
          const key = cx + ',' + cy; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(e);
        }
    };
    for (const L of lines) {
      const p = L.points, n = p.length, st = L.type === 'straight' && L.seg;
      for (let k = 1; k < n; k++) {
        const a = p[Math.max(0, k - 3)], c = p[Math.min(n - 1, k + 2)];
        if (L.gapFlags && L.gapFlags[k]) continue; // golurile albe nu „acoperă” nimic
        addSeg(L, p[k - 1][0], p[k - 1][1], p[k][0], p[k][1], st ? L.seg.x2 - L.seg.x1 : c[0] - a[0], st ? L.seg.y2 - L.seg.y1 : c[1] - a[1]);
      }
    }
    const COS = Math.cos(30 * DEG);
    const dirAtPt = (pc, k) => {
      const a = pc[Math.max(0, k - 2)], c = pc[Math.min(pc.length - 1, k + 2)], l = Math.hypot(c.x - a.x, c.y - a.y) || 1;
      return [(c.x - a.x) / l, (c.y - a.y) / l];
    };
    // o bucată se VEDE ca trăsătură unde are hârtie măcar de o parte (în interiorul unei pete, nu)
    const sideOf = (pc, k, wd, extra = 1.2) => {
      const [ux, uy] = dirAtPt(pc, k), q = pc[k], so = wd / 2 + extra;
      return [inkAt(q.x - uy * so, q.y + ux * so), inkAt(q.x + uy * so, q.y - ux * so)];
    };
    // lungime minimă: o trăsătură cu capăt liber, ca orice linie; una prinsă între două trăsături (bara unui
    // „A”) poate fi oricât de scurtă, dacă nu e pată și se vede cu hârtie de ambele părți
    const longEnough = (pc, wd, free) => {
      const L = chainLen(pc);
      if (P_isFree(free)) return L + 0.5 * wd >= Math.max(o.minLength, 1.6 * wd);
      if (L < Math.max(2, 1.2 * wd)) return false;
      for (let k = 1; k < pc.length - 1; k++) { const [a, b] = sideOf(pc, k, wd, 0.7); if (Math.max(a, b) < 0.5) return true; }
      return false;
    };
    const P_isFree = (free) => free[0] || free[1];
    // toate liniile vechi care acoperă un punct (în aceeași direcție)
    const coverersAt = (x, y, ux, uy) => {
      const out = [];
      for (const e of grid.get(Math.floor(x / GC) + ',' + Math.floor(y / GC)) || []) {
        if (out.includes(e[0])) continue;
        if (Math.abs(ux * e[6] + uy * e[7]) >= COS && distToSeg(x, y, e[1], e[2], e[3], e[4]) <= e[5]) out.push(e[0]);
      }
      return out;
    };
    // o linie veche e doar o bucată din trăsătura nouă: (aproape) toată stă pe ea, în aceeași direcție
    const containedIn = (M, q, wd) => {
      // liniile lungi (portative, legato-uri) ale primei treceri rămân; o grindă așezată pe portativ nu e portativul
      if ((M.length || 0) > Math.max(60, 12 * wd) || chainLen(q) + 2 < (M.length || 0)) return false;
      const tr = Math.max(M.thickness || 1, wd) / Math.max(0.5, Math.min(M.thickness || 1, wd));
      if (tr > 1.6) return false;
      const tol = Math.max(1, wd) / 2 + 1;
      let inside = 0;
      for (let k = 0; k < M.points.length; k++) {
        const [x, y] = M.points[k];
        let best = Infinity, bk = 0;
        for (let j = 1; j < q.length; j++) { const d = distToSeg(x, y, q[j - 1].x, q[j - 1].y, q[j].x, q[j].y); if (d < best) { best = d; bk = j; } }
        if (best > tol) continue;
        const a = M.points[Math.max(0, k - 1)], c = M.points[Math.min(M.points.length - 1, k + 1)];
        const l = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = l ? (c[0] - a[0]) / l : 0, uy = l ? (c[1] - a[1]) / l : 0;
        const [vx, vy] = dirAtPt(q, bk);
        if (!l || Math.abs(ux * vx + uy * vy) >= COS) inside++;
      }
      return inside >= 0.8 * M.points.length;
    };
    const add = [], drop = new Set();
    // scheletul unei trăsături groase se clatină cu până la ~jumătate de grosime (ocolește găurile mici)
    // sau: aproape toate punctele pe o dreaptă, iar abaterile sunt cocoașe scurte și mici (unde o bară groasă
    // taie trăsătura, scheletul e tras lateral), ca la „dreapta ca model” din prima trecere
    const robustLine = (pc, wd, L) => {
      const n = pc.length; if (n < 6 || L < Math.max(8, 4 * wd)) return false;
      const snap = Math.max(0.6, 0.3 * wd), maxRun = Math.max(8, 4 * wd + 6);
      let inl = pc, f = null, mx = 0, my = 0;
      for (let it = 0; it < 3; it++) {
        f = fitLine(inl); mx = inl.reduce((a, q) => a + q.x, 0) / inl.length; my = inl.reduce((a, q) => a + q.y, 0) / inl.length;
        const nx = pc.filter((q) => Math.abs(-(q.x - mx) * f.uy + (q.y - my) * f.ux) <= snap);
        if (nx.length < 3) return false;
        inl = nx;
      }
      if (inl.length < 0.7 * n) return false;
      const dev = pc.map((q) => Math.abs(-(q.x - mx) * f.uy + (q.y - my) * f.ux));
      if (Math.max(...dev) > Math.max(1.5, wd)) return false;
      const sa = arcLengths(pc);
      for (let k = 0; k < n;) {
        if (dev[k] <= snap) { k++; continue; }
        let e = k; while (e + 1 < n && dev[e + 1] > snap) e++;
        if (k === 0 || e === n - 1 || sa[Math.min(n - 1, e + 1)] - sa[Math.max(0, k - 1)] > maxRun) return false;
        k = e + 1;
      }
      return true;
    };
    const isStraight = (pc, wd, f = fitLine(pc), L = chainLen(pc)) =>
      (f.maxDev <= Math.min(o.straightTol + 0.005 * L, 0.3 + 0.12 * L) && f.rms <= Math.max(0.35, 0.15 * wd)) ||
      (wd >= 2 && L >= 3 * wd && f.maxDev <= 0.5 * wd && f.rms <= 0.25 * wd) || robustLine(pc, wd, L);
    const emit = (pc, wd, closedP) => {
      const L = chainLen(pc), f = fitLine(pc);
      const straight = !closedP && isStraight(pc, wd, f, L);
      const ang = ((Math.atan2(-(f.y2 - f.y1), f.x2 - f.x1) / DEG) % 180 + 180) % 180;
      const cs = pc.map((q) => inkAt(q.x, q.y) * (Pat(q.x, q.y) - Q));
      add.push({
        type: straight ? 'straight' : 'curve', closed: !!closedP, polarity: dark ? 'dark' : 'light',
        length: straight ? Math.hypot(f.x2 - f.x1, f.y2 - f.y1) : L, angle: ang, thickness: wd, contrast: median(cs), maxDev: f.maxDev, rms: f.rms,
        gaps: 0, gapLength: 0, tokens: 0, seg: { x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2 },
        points: pc.map((q) => [q.x, q.y]), gapFlags: pc.map(() => 0), skeleton: true,
      });
    };
    const skRej = [];
    const skLog = (pc, code, info) => {
      if (!o.logRejects || skRej.length >= 20000) return;
      const st2 = Math.max(1, Math.ceil(pc.length / 30)), pts = [];
      for (let k = 0; k < pc.length; k += st2) pts.push([pc[k].x, pc[k].y]);
      pts.push([pc[pc.length - 1].x, pc[pc.length - 1].y]);
      skRej.push(Object.assign({ code, pts }, info));
    };
    for (const P of pieces) {
      if (P.wd > o.maxWidth || !longEnough(P.pts, P.wd, P.free)) { skLog(P.pts, 'sk_scurta', { len: chainLen(P.pts), thick: P.wd }); continue; }
      const pc = P.pts, n = pc.length;
      const cov = pc.map((q, k) => { const [ux, uy] = dirAtPt(pc, k); return coverersAt(q.x, q.y, ux, uy); });
      // ce aduce nou: puncte neacoperite de nicio linie veche și vizibile ca trăsătură (hârtie măcar de o parte)
      const freshK = pc.map((q, k) => {
        if (cov[k].length) return 0;
        const [a, b] = sideOf(pc, k, P.wd);
        return Math.min(a, b) < 0.3 ? (k ? Math.hypot(q.x - pc[k - 1].x, q.y - pc[k - 1].y) : 0.5) : 0;
      });
      const fresh = freshK.reduce((a, b) => a + b, 0);
      // o bucată pe care n-o atinge nicio linie veche e nouă cu totul: ajunge să se vadă undeva
      if (fresh < (cov.some((c) => c.length) ? Math.max(2, 0.6 * P.wd) : 0.5)) continue; // deja găsită
      // liniile vechi care sunt doar bucăți din ea se înlocuiesc; cele care o depășesc (un portativ care
      // trece prin literă) rămân, iar din ramura nouă se păstrează doar porțiunile pe care nu le acoperă
      const coverers = new Set(); cov.forEach((c) => c.forEach((M) => coverers.add(M)));
      // o dreaptă veche se înlocuiește doar cu o dreaptă (nu cu o grindă care face cârlig în tijă)
      const pStraight = !P.closed && isStraight(pc, P.wd);
      const contained = new Set([...coverers].filter((M) => (pStraight || M.type !== 'straight') && containedIn(M, pc, P.wd)));
      const pers = cov.map((c) => c.some((M) => !contained.has(M)));
      for (let k = 0; k < n;) {
        if (pers[k]) { k++; continue; }
        let e = k; while (e + 1 < n && !pers[e + 1]) e++;
        const a = Math.max(0, k - 1), z = Math.min(n - 1, e + 1), run = pc.slice(a, z + 1);
        const whole = a === 0 && z === n - 1, free = [P.free[0] && a === 0, P.free[1] && z === n - 1];
        let rf = 0; for (let j = a; j <= z; j++) rf += freshK[j];
        if (run.length >= 2 && longEnough(run, P.wd, free) && (whole || (chainLen(run) >= Math.max(3, 1.5 * P.wd) && rf >= Math.max(2, 0.6 * P.wd)))) {
          emit(run, P.wd, whole && P.closed);
          for (const M of contained) if (!drop.has(M) && containedIn(M, run, P.wd)) drop.add(M);
        }
        k = e + 1;
      }
    }
    if (!add.length) return Object.assign({}, none, { rejected: skRej });

    // 10. capăt la capăt: o bucată nouă care continuă o linie veche scurtă (cotitură mai mică decât un colț,
    //     aceeași grosime) devine o singură linie cu ea — piciorul unui „A” prins pe jumătate de prima trecere
    const endDir = (pts, atEnd) => { // direcția spre exterior la un capăt
      const n = pts.length, q = atEnd ? pts[n - 1] : pts[0];
      let r = q, acc = 0;
      for (let k = 1; k < n; k++) {
        const c = atEnd ? pts[n - 1 - k] : pts[k], pr = atEnd ? pts[n - k] : pts[k - 1];
        acc += Math.hypot(c[0] - pr[0], c[1] - pr[1]); r = c;
        if (acc >= 4) break;
      }
      const l = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1;
      return [(q[0] - r[0]) / l, (q[1] - r[1]) / l];
    };
    const EG = 16, ends = new Map();
    for (const M of lines) {
      if (drop.has(M) || M.closed || (M.length || 0) > 60) continue;
      for (const e of [0, 1]) {
        const q = e ? M.points[M.points.length - 1] : M.points[0], key = Math.floor(q[0] / EG) + ',' + Math.floor(q[1] / EG);
        if (!ends.has(key)) ends.set(key, []); ends.get(key).push({ M, e });
      }
    }
    for (const N of add) {
      if (N.closed) continue; // o buclă nu se lipește de nimic la o „cusătură” oarecare
      for (const atEnd of [1, 0]) {
        const q = atEnd ? N.points[N.points.length - 1] : N.points[0], dN = endDir(N.points, atEnd);
        const tol = Math.max(1.5, N.thickness / 2 + 1);
        let best = null;
        for (let gy = Math.floor((q[1] - tol) / EG); gy <= Math.floor((q[1] + tol) / EG); gy++)
          for (let gx = Math.floor((q[0] - tol) / EG); gx <= Math.floor((q[0] + tol) / EG); gx++)
            for (const r of ends.get(gx + ',' + gy) || []) {
              if (drop.has(r.M)) continue;
              const m = r.e ? r.M.points[r.M.points.length - 1] : r.M.points[0], d = Math.hypot(m[0] - q[0], m[1] - q[1]);
              if (d > tol) continue;
              const tr = Math.max(r.M.thickness || 1, N.thickness) / Math.max(0.5, Math.min(r.M.thickness || 1, N.thickness));
              if (tr > 1.6) continue;
              const dM = endDir(r.M.points, r.e); // spre exterior, la capătul liniei vechi
              const turn = Math.acos(clamp(-(dN[0] * dM[0] + dN[1] * dM[1]), -1, 1));
              if (turn > o.cornerAngle * DEG) continue;
              if (!best || turn < best.turn) best = { ...r, turn };
            }
        if (!best) continue;
        const mp = best.e ? best.M.points.slice().reverse() : best.M.points.slice(); // pleacă din capătul lipit
        const pts = atEnd ? N.points.concat(mp) : mp.reverse().concat(N.points);
        drop.add(best.M);
        const pc = pts.map(([x, y]) => ({ x, y })), L = chainLen(pc), f = fitLine(pc);
        const straight = isStraight(pc, N.thickness, f, L);
        Object.assign(N, {
          type: straight ? 'straight' : 'curve', length: straight ? Math.hypot(f.x2 - f.x1, f.y2 - f.y1) : L,
          angle: ((Math.atan2(-(f.y2 - f.y1), f.x2 - f.x1) / DEG) % 180 + 180) % 180, maxDev: f.maxDev, rms: f.rms,
          seg: { x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2 }, points: pts, gapFlags: pts.map(() => 0),
        });
      }
    }
    return { add, drop, rejected: skRej };
  }

  // ------------------------------------------------------------------
  // 13. PETE: cerneală groasă în toate direcțiile (capete de note, puncte, bila de la cheia sol). Nu sunt
  //     linii (nu au o direcție), dar se raportează separat: centru sub-pixel, arie, elipsa echivalentă.
  //     Nucleu = cerneală la ≥ 2 px de hârtie în orice direcție (adică groasă de cel puțin ~3–4 px);
  //     nucleele care stau pe corpul unei linii la fel de groase (grinzi, barele diezilor) sunt ale liniei.
  // ------------------------------------------------------------------
  function blobPass(gray, w, h, lines, o, model) {
    const none = { blobs: [], drop: new Set(), add: [] };
    if (!model || o.mode === 'edges' || o.innerDetail || o.blobs === false) return none;
    const { W, H, m, dt, inkAt } = model, tau = 2;
    // pe fiecare pixel: grosimea celei mai groase linii găsite care trece prin el (fără liniile scheletului,
    // care sunt doar axe trase și prin pete), și dacă trece vreo linie
    const cov = new Float32Array(W * H), any = new Uint8Array(W * H), covLong = new Uint8Array(W * H), covStub = new Float32Array(W * H);
    for (const L of lines) {
      if (!(L.thickness > 0)) continue;
      // (o „linie” abia de ~2× cât e de groasă — creasta trasă prin capul unei note — nu explică pata)
      const stubby = !L.closed && L.thickness >= 4 && L.length < 2.5 * L.thickness;
      const r = L.thickness / 2 + 0.5, p = L.points, sk = !!L.skeleton || stubby;
      for (let k = 1 - (L.gaps ? 1 : 0); k < p.length; k++) {
        // golul alb al unei linii întrerupte nu acoperă nimic; punctele ei (liniuțele, petele unei linii
        // punctate) da
        const gap = k > 0 && L.gapFlags && L.gapFlags[k];
        if (gap && !L.gaps) continue;
        const [ax, ay] = gap || k === 0 ? p[k] : p[k - 1], [bx, by] = p[k];
        const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + r));
        const y0 = Math.max(0, Math.floor(Math.min(ay, by) - r)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + r));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const i = (y + 1) * W + x + 1;
          if (!sk && L.length >= 3 * L.thickness && L.thickness >= 2.5 && distToSeg(x, y, ax, ay, bx, by) <= r) covLong[i] = 1; // corpul unei linii lungi și groase (grindă)
          if (stubby && covStub[i] < L.thickness && distToSeg(x, y, ax, ay, bx, by) <= r) covStub[i] = L.thickness;
          if ((sk ? any[i] : cov[i] >= L.thickness) || distToSeg(x, y, ax, ay, bx, by) > r) continue;
          any[i] = 1; if (!sk) cov[i] = L.thickness;
        }
      }
    }
    const NB = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1], seen = new Uint8Array(W * H), out = [], inBlob = new Uint8Array(W * H);
    // pixelii liniilor subțiri, lungi și orizontale (portativ, linii suplimentare): o bilă de pauză sau un cap de notă
    // pus pe portativ nu e „lipit de ceva gros” din cauza lor, iar forma lui se măsoară fără ele
    const thinMask = new Uint8Array(W * H);
    for (const L of lines) {
      // (doar linii de portativ / suplimentare: orizontale; o tijă lipită de ceva gros e o rădăcină de steag, nu bilă)
      if (L.skeleton || L.type !== 'straight' || !(L.thickness > 0) || L.thickness > 2.2 || L.length < 25 || Math.min(L.angle, 180 - L.angle) > 10) continue;
      const r = L.thickness / 2 + 0.6, { x1, y1, x2, y2 } = L.seg;
      for (let y = Math.max(0, Math.floor(Math.min(y1, y2) - r)); y <= Math.min(h - 1, Math.ceil(Math.max(y1, y2) + r)); y++)
        for (let x = Math.max(0, Math.floor(Math.min(x1, x2) - r)); x <= Math.min(w - 1, Math.ceil(Math.max(x1, x2) + r)); x++)
          if (distToSeg(x, y, x1, y1, x2, y2) <= r) thinMask[(y + 1) * W + x + 1] = 1;
    }
    const failed = [], knobs = [];
    // grilă de segmente: întrebările „ce linie trece pe aici?” se uită doar la liniile din apropiere
    const SG = 12, segGrid = new Map();
    for (const L of lines) {
      if (L.skeleton || !(L.thickness > 0)) continue;
      const p = L.points, r = L.thickness / 2 + 1;
      for (let j = 1; j < p.length; j++) {
        // (aici golurile rămân: întrebarea e „trece o linie pe aici?”, iar o linie punctată trece prin bulinele ei)
        for (let gy = Math.floor((Math.min(p[j - 1][1], p[j][1]) - r) / SG); gy <= Math.floor((Math.max(p[j - 1][1], p[j][1]) + r) / SG); gy++)
          for (let gx = Math.floor((Math.min(p[j - 1][0], p[j][0]) - r) / SG); gx <= Math.floor((Math.max(p[j - 1][0], p[j][0]) + r) / SG); gx++) {
            const k = gx + ',' + gy; if (!segGrid.has(k)) segGrid.set(k, []); segGrid.get(k).push([L, j]);
          }
      }
    }
    // liniile (nu-schelet) care trec la cel mult r + grosime/2 de punct: [linie, distanță]
    const linesNear = (x, y, extra) => {
      const best = new Map();
      for (const [L, j] of segGrid.get(Math.floor(x / SG) + ',' + Math.floor(y / SG)) || []) {
        const p = L.points, d = distToSeg(x, y, p[j - 1][0], p[j - 1][1], p[j][0], p[j][1]);
        if (d <= L.thickness / 2 + extra && !(best.get(L) <= d)) best.set(L, d);
      }
      return best;
    };
    const regLab = new Int32Array(W * H).fill(-1);
    let gid = 0; // etichete unice pe toată imaginea (nu doar în nucleul curent)
    // întâi se etichetează TOATE nucleele, apoi se judecă fiecare: altfel capul de sus al unui acord, judecat
    // înaintea celui de jos (încă neetichetat), l-ar vedea pe acesta ca pe o trăsătură groasă lipită de el
    const allRegs = [];
    for (let i0 = 0; i0 < W * H; i0++) {
      if (seen[i0] || !(dt[i0] >= tau)) continue;
      const core = [i0], st = [i0]; seen[i0] = 1;
      while (st.length) {
        const a = st.pop();
        for (const d of NB) { const b = a + d; if (!seen[b] && dt[b] >= tau) { seen[b] = 1; core.push(b); st.push(b); } }
      }
      // două capete de notă lipite (acord de terță) dau un singur nucleu cu „talie”: se despart după vârfurile
      // distanței până la hârtie (cumpăna apelor: o talie mult mai subțire decât ambele vârfuri desparte petele)
      core.sort((p1, p2) => dt[p2] - dt[p1]);
      const regs = [], base = gid;
      for (const p of core) {
        let best = -1;
        const nbr = [];
        for (const d of NB) { const r = regLab[p + d] - base; if (r >= 0 && !nbr.includes(r)) nbr.push(r); }
        for (let k = 0; k < nbr.length; k++) { let r = nbr[k]; while (regs[r].to >= 0) r = regs[r].to; nbr[k] = r; }
        const uniq = [...new Set(nbr)].sort((r1, r2) => regs[r2].peak - regs[r1].peak);
        if (!uniq.length) { regs.push({ peak: dt[p], px: [p], to: -1 }); regLab[p] = base + regs.length - 1; continue; }
        best = uniq[0];
        for (const r of uniq.slice(1)) {
          if (regs[r].peak - dt[p] < 1.0) { regs[best].px.push(...regs[r].px); regs[r].px = []; regs[r].to = best; } // talie mică: aceeași pată
        }
        regs[best].px.push(p); regLab[p] = base + best;
      }
      // fiecare regiune finală primește o etichetă unică (cele unite primesc eticheta regiunii în care au intrat)
      regs.forEach((rg) => { if (!rg.px.length) return; rg.id = gid++; for (const q of rg.px) regLab[q] = rg.id; });
      for (const rg of regs) if (rg.px.length) allRegs.push(rg);
    }
    for (const rg of allRegs) {
      {
        let bx0 = W, by0 = H, bx1 = 0, by1 = 0, dmax = 0, nc = 0, ncStub = 0;
        for (const a of rg.px) {
          const ax = a % W, ay = (a / W) | 0;
          if (ax < bx0) bx0 = ax; if (ax > bx1) bx1 = ax; if (ay < by0) by0 = ay; if (ay > by1) by1 = ay;
          if (dt[a] > dmax) dmax = dt[a]; if (cov[a] >= 0.7 * (2 * dt[a] - 1)) nc++; // o linie la fel de groasă trece pe aici
          else if (covStub[a] >= 0.7 * (2 * dt[a] - 1)) ncStub++;
        }
        if (dmax < 2.4) continue;
        // amprenta: cerneala la care ajunge discul unui pixel din nucleu (rază = distanța lui până la hârtie)
        const R = Math.ceil(dmax) + 1, X0 = Math.max(1, bx0 - R), Y0 = Math.max(1, by0 - R), X1 = Math.min(W - 2, bx1 + R), Y1 = Math.min(H - 2, by1 + R);
        const bw = X1 - X0 + 1, bh = Y1 - Y0 + 1, B = new Float32Array(bw * bh);
        for (const c of rg.px) B[((c / W | 0) - Y0) * bw + (c % W) - X0] = dt[c];
        for (let pass = 0; pass < 2; pass++) {
          const fwd = pass === 0;
          for (let yy = fwd ? 0 : bh - 1; fwd ? yy < bh : yy >= 0; yy += fwd ? 1 : -1)
            for (let xx = fwd ? 0 : bw - 1; fwd ? xx < bw : xx >= 0; xx += fwd ? 1 : -1) {
              const gi = (yy + Y0) * W + xx + X0; if (!m[gi]) continue;
              // nu trece în nucleul altei pete (talia dintre două capete lipite)
              if (regLab[gi] >= 0 && regLab[gi] !== rg.id) continue;
              let v = B[yy * bw + xx];
              for (const [dx, dy, st2] of fwd ? [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.414], [1, -1, 1.414]] : [[1, 0, 1], [0, 1, 1], [1, 1, 1.414], [-1, 1, 1.414]]) {
                const x2 = xx + dx, y2 = yy + dy; if (x2 < 0 || y2 < 0 || x2 >= bw || y2 >= bh) continue;
                v = Math.max(v, B[y2 * bw + x2] - st2);
              }
              B[yy * bw + xx] = v;
            }
        }
        const px = [];
        for (let yy = 0; yy < bh; yy++) for (let xx = 0; xx < bw; xx++) {
          if (!(B[yy * bw + xx] > 0)) continue;
          const x = xx + X0 - 1, y = yy + Y0 - 1, v = inkAt(x, y);
          if (v > 0) px.push(x, y, v);
        }
        // o pată ROTUNDĂ și plină (cap de notă, bila unei pauze) e pată chiar dacă a fost găsită și o linie prin
        // ea; una alungită e pată doar dacă nu e corpul unei linii la fel de groase (grindă, bara unui diez) și
        // e groasă de cel puțin ~5 px undeva (nucleele mici sunt îmbinări de litere)
        // ce e lipit de ea: o pată adevărată are doar trăsături subțiri lipite (tija, cârligul unei pauze);
        // vârful gros al unei litere continuă cu trăsături aproape la fel de groase
        let att = 0;
        const attPx = new Set();
        for (let yy = 1; yy < bh - 1; yy++) for (let xx = 1; xx < bw - 1; xx++) {
          const gi = (yy + Y0) * W + xx + X0;
          if (!m[gi] || B[yy * bw + xx] > 0 || (regLab[gi] >= 0 && regLab[gi] !== rg.id)) continue;
          if (B[yy * bw + xx - 1] > 0 || B[yy * bw + xx + 1] > 0 || B[(yy - 1) * bw + xx] > 0 || B[(yy + 1) * bw + xx] > 0) { att = Math.max(att, dt[gi]); attPx.add(gi); }
        }
        // câte lucruri separate sunt lipite de ea (grupuri de pixeli de cerneală vecini cu amprenta)
        const groupsOf = (set) => { let g = 0; const left = new Set(set); while (left.size) { g++; const st2 = [left.values().next().value]; left.delete(st2[0]); while (st2.length) { const a = st2.pop(); for (const d of NB) if (left.has(a + d)) { left.delete(a + d); st2.push(a + d); } } } return g; };
        const attGroups = groupsOf(attPx);
        // (fără portativ: câte lucruri sunt lipite de ea în afară de linia pe care stă)
        const attGroupsNS = groupsOf([...attPx].filter((a) => !thinMask[a]));
        // (o pată mică — bila unei pauze — trebuie să fie aproape rotundă: rădăcina groasă a unui steag e alungită)
        // (… dar o bilă mică de care se prinde UN singur lucru subțire — bila de jos a pauzei de șaisprezecime, cu
        //  cârligul ei — poate fi puțin ovală; rădăcina unui steag are lipite și tija, și coada steagului)
        const asp = dmax >= 2.9 ? 1.65 : att <= 0.45 * dmax && attGroups <= 1 ? 1.55 : 1.33;
        // (întâi cu toți pixelii; dacă nu iese, fără cei ai liniei de portativ pe care stă — doar dacă în afară de
        //  ea are lipit cel mult un lucru: o bilă, nu o trăsătură care traversează portativul)
        // (… iar la urmă fără bucățile subțiri lipite de ea: cârligul gros de 2 px al bilei de jos a unei pauze)
        let round = att <= 0.55 * dmax ? measure(px, asp, 0.85) || (attGroupsNS <= 1 ? measure(noThin(px), asp, 0.85) : null) : null;
        // (o bilă mică de pauză cu un cârlig gros lipit: forma deschisă, judecată la urmă, când se știe mărimea
        //  unui cap; nu o cruce de linii, nici o bucată de grinzi între două tije, unde trec linii lungi și groase)
        if (!round && att <= 0.55 * dmax && attGroupsNS <= 1 && rg.px.filter((a) => covLong[a]).length < 0.3 * rg.px.length) { const bo = measure(opened(px), asp, 0.85); if (bo && bo.area >= 15) knobs.push([bo, px]); }
        // ... și nu e îmbinarea a două trăsături: o linie aproape la fel de groasă care trece DE TOT prin ea
        // (bucla unei litere îngroșate) o face parte din literă; portativul sau o linie suplimentară, subțiri, nu
        if (round) {
          for (const [L] of linesNear(round.x, round.y, round.ry + 1)) {
            if (!(L.thickness >= 0.3 * 2 * round.ry) || L.points.length < 2) continue;
            const ins = (q) => { const c = Math.cos(-round.angle * DEG), s2 = Math.sin(-round.angle * DEG), dx = q[0] - round.x, dy = q[1] - round.y, u = dx * c + dy * s2, v = -dx * s2 + dy * c; return (u / (round.rx + 1.5)) ** 2 + (v / (round.ry + 1.5)) ** 2 <= 1; };
            const p0 = L.points[0], p1 = L.points[L.points.length - 1];
            if (ins(p0) || ins(p1)) continue;
            // trece DE TOT: iese mult de ambele părți (o trăsătură de literă care continuă); un băț scurt care doar
            // atinge pata (din bila unei pauze spre cârligul ei) nu o face parte din altceva
            const far = 2.5 * Math.max(round.rx, round.ry);
            if (!L.gaps && (Math.hypot(p0[0] - round.x, p0[1] - round.y) < far || Math.hypot(p1[0] - round.x, p1[1] - round.y) < far)) continue;
            if (dPolyL(L, round.x, round.y) <= round.ry) { round = null; break; }
          }
        }
        // (dacă doar o „linie” scurtă și grasă o acoperea, e pată numai cu cel mult un lucru lipit în afară de
        //  portativ — tija capului; bara unui diez are tije de ambele părți, mijlocul unei pauze continuă în sus și în jos)
        const stubOK = nc + ncStub < 0.6 * rg.px.length || attGroupsNS <= 1;
        const bl = round || (nc < 0.6 * rg.px.length && stubOK && dmax >= 2.9 ? measure(px, 3, 0.8) : null);
        if (bl) { out.push(bl); for (let k = 0; k < px.length; k += 3) inBlob[(px[k + 1] + 1) * W + px[k] + 1] = 1; }
        else if (nc < 0.6 * rg.px.length && dmax >= 2.9) failed.push(px);
      }
    }
    // a doua șansă: o regiune care n-a ieșit pată pentru că a prins și o bucată din capul vecin (două capete
    // lipite larg, fără talie, într-o imagine alb-negru mică): fără pixelii petelor găsite deja și fără liniile
    // subțiri, ce rămâne e un cap întreg, cât celelalte?
    {
      const bigB = out.filter((b) => b.area > 40), big = bigB.map((b) => b.area), medA = big.length >= 3 ? median(big) : 0;
      const headT = medA ? { rx: median(bigB.map((b) => b.rx)), ry: median(bigB.map((b) => b.ry)), angle: median(bigB.map((b) => b.angle)) } : null;
      const inEll = (b, x, y, pad) => { const c = Math.cos(-b.angle * DEG), s2 = Math.sin(-b.angle * DEG), dx = x - b.x, dy = y - b.y, u = dx * c + dy * s2, v = -dx * s2 + dy * c; return (u / (b.rx + pad)) ** 2 + (v / (b.ry + pad)) ** 2 <= 1; };
      // bilele mici (forma deschisă): doar cât o treime dintr-un cap obișnuit (mijlocul gros al unei pauze de
      // pătrime, o bucată de diez, sunt mai mari)
      for (const [bo, px] of medA ? knobs : []) {
        if (bo.area > 0.35 * medA || out.some((b) => Math.hypot(b.x - bo.x, b.y - bo.y) < Math.max(b.rx, b.ry))) continue;
        out.push(bo); for (let k = 0; k < px.length; k += 3) inBlob[(px[k + 1] + 1) * W + px[k] + 1] = 1;
      }
      for (const px of medA ? failed : []) {
        let mx = 0, my = 0; for (let k = 0; k < px.length; k += 3) { mx += px[k]; my += px[k + 1]; } mx /= px.length / 3; my /= px.length / 3;
        const near = out.filter((b) => Math.hypot(b.x - mx, b.y - my) < 3 * Math.max(b.rx, b.ry) + 6);
        const rest = [];
        for (let k = 0; k < px.length; k += 3) if (!near.some((b) => inEll(b, px[k], px[k + 1], 0.75))) rest.push(px[k], px[k + 1], px[k + 2]);
        let b2 = measure(noThin(rest), 1.65, 0.8);
        if (!b2) {
          // ... sau, dacă tot a rămas ceva lipit (o bucată din vecin, ce stă deasupra), un cap cât capetele obișnuite
          // de aici, așezat pe cerneala rămasă: fereastra eliptică a unui cap tipic, plină de cerneală
          const R0 = noThin(rest); let qx = 0, qy = 0, qa = 0;
          for (let k = 0; k < R0.length; k += 3) { qx += R0[k] * R0[k + 2]; qy += R0[k + 1] * R0[k + 2]; qa += R0[k + 2]; }
          if (qa > 0) {
            qx /= qa; qy /= qa;
            let win = [];
            for (let it = 0; it < 3; it++) {
              win = []; let sx = 0, sy = 0, sa = 0;
              for (let k = 0; k < R0.length; k += 3) if (inEll({ x: qx, y: qy, rx: headT.rx, ry: headT.ry, angle: headT.angle }, R0[k], R0[k + 1], 0.5)) { win.push(R0[k], R0[k + 1], R0[k + 2]); sx += R0[k] * R0[k + 2]; sy += R0[k + 1] * R0[k + 2]; sa += R0[k + 2]; }
              if (!sa) break; qx = sx / sa; qy = sy / sa;
            }
            const bw2 = measure(win, 1.8, 0.85);
            if (bw2 && bw2.area >= 0.75 * medA) b2 = bw2;
          }
        }
        if (!b2 || b2.area < 0.6 * medA || b2.area > 1.5 * medA) continue;
        out.push(b2); for (let k = 0; k < rest.length; k += 3) inBlob[(rest[k + 1] + 1) * W + rest[k] + 1] = 1;
      }
    }
    // pete mici și izolate (punctul de prelungire al unei note, punctul lui „i”): bucăți de cerneală pe care
    // nu le atinge nicio linie, rotunde
    const lab = new Uint8Array(W * H);
    for (let i0 = 0; i0 < W * H; i0++) {
      if (!m[i0] || lab[i0]) continue;
      const comp = [i0], st = [i0]; lab[i0] = 1;
      let touched = 0, blobbed = false;
      while (st.length) {
        const a = st.pop(); if (any[a]) touched++; if (inBlob[a]) blobbed = true;
        for (const d of NB) { const b = a + d; if (m[b] && !lab[b]) { lab[b] = 1; comp.push(b); st.push(b); } }
      }
      if (blobbed || comp.length < 3 || comp.length > 400 || touched > 0.3 * comp.length) continue;
      // aria reală include marginea gri (anti-aliasing) din jur
      const ring = new Set(comp);
      for (const a of comp) for (const d of NB) ring.add(a + d);
      const px = [];
      for (const a of ring) { const x = (a % W) - 1, y = ((a / W) | 0) - 1, v = inkAt(x, y); if (v > 0) px.push(x, y, v); }
      const bl = measure(px, 2, 0.6);
      // o bulină pe care o linie punctată o traversează e a liniei (chiar dacă linia a sărit-o ca punct)
      if (bl && [...linesNear(bl.x, bl.y, Math.max(bl.rx, bl.ry))].some(([L]) => L.gaps > 0 && L.thickness >= 0.5 * 2 * bl.ry)) continue;
      if (bl && bl.area >= 5) out.push(bl); // (firimiturile de 2–3 px², de la capătul unei liniuțe, nu sunt puncte)
    }
    // liniile care TREC printr-o pată: din pată ies două cioturi subțiri, pe direcții opuse și pe aceeași
    // dreaptă (linia suplimentară a unui „do” care taie capul notei). Separat, fiecare ciot e prea scurt;
    // împreună sunt o linie care trece pe sub cap.
    const add = [];
    for (const bl of out) add.push(...throughBlob(bl));
    // liniile scheletului trase prin interiorul unei pete (de la centrul unui cap de notă la tijă) nu sunt linii
    const drop = new Set();
    for (const L of lines) {
      if (!L.skeleton) continue;
      const inside = L.points.filter(([x, y]) => out.some((bl) => {
        const c = Math.cos(-bl.angle * DEG), s2 = Math.sin(-bl.angle * DEG), dx = x - bl.x, dy = y - bl.y;
        const u = dx * c + dy * s2, v = -dx * s2 + dy * c;
        return (u / (bl.rx + 0.75)) ** 2 + (v / (bl.ry + 0.75)) ** 2 <= 1;
      })).length;
      if (inside >= 0.6 * L.points.length) drop.add(L);
    }
    // liniile care se termină ÎN pată (dreapta trasă din centrul bilei unei pauze, capătul unei tije) se taie la
    // marginea ei; una care stă toată în pete (între două capete de note lipite) dispare
    const BG = 16, blobGrid = new Map();
    out.forEach((bl) => {
      const r = Math.max(bl.rx, bl.ry) + 1;
      for (let gy = Math.floor((bl.y - r) / BG); gy <= Math.floor((bl.y + r) / BG); gy++)
        for (let gx = Math.floor((bl.x - r) / BG); gx <= Math.floor((bl.x + r) / BG); gx++) { const k = gx + ',' + gy; if (!blobGrid.has(k)) blobGrid.set(k, []); blobGrid.get(k).push(bl); }
    });
    const blobsAt = (q) => blobGrid.get(Math.floor(q[0] / BG) + ',' + Math.floor(q[1] / BG)) || [];
    const insideAny = (q, L) => blobsAt(q).some((bl) => {
      // (axa scheletului trasă din centrul bilei unei pauze spre cârlig se taie oricât de groasă e)
      if (!L.skeleton && !(L.thickness < 0.7 * 2 * bl.ry)) return false;
      const c = Math.cos(-bl.angle * DEG), s2 = Math.sin(-bl.angle * DEG), dx = q[0] - bl.x, dy = q[1] - bl.y;
      const u = dx * c + dy * s2, v = -dx * s2 + dy * c;
      return (u / bl.rx) ** 2 + (v / bl.ry) ** 2 < 1;
    });
    const insideAnyT = (q) => blobsAt(q).some((bl) => {
      const c = Math.cos(-bl.angle * DEG), s2 = Math.sin(-bl.angle * DEG), dx = q[0] - bl.x, dy = q[1] - bl.y;
      const u = dx * c + dy * s2, v = -dx * s2 + dy * c;
      return (u / (bl.rx + 0.5)) ** 2 + (v / (bl.ry + 0.5)) ** 2 < 1;
    });
    for (const L of lines) {
      if (L.closed || L.points.length < 2 || drop.has(L)) continue;
      const p = L.points;
      // o linie (oricât de groasă) care stă aproape toată în pete e creasta lor, nu o linie (dar o linie
      // punctată sau întreruptă trece prin petele ei intenționat)
      if (!L.throughBlob && !L.gaps && p.filter(insideAnyT).length >= 0.8 * p.length) { drop.add(L); continue; }
      let a = 0, z = p.length - 1;
      while (a <= z && insideAny(p[a], L)) a++;
      while (z >= a && insideAny(p[z], L)) z--;
      if (a === 0 && z === p.length - 1) continue;
      const keep = p.slice(a, z + 1);
      if (keep.length < 2 || chainLen(keep.map(([x, y]) => ({ x, y }))) < 1.5) { drop.add(L); continue; }
      const pc = keep.map(([x, y]) => ({ x, y })), f = fitLine(pc);
      L.points = keep; L.gapFlags = (L.gapFlags || []).slice(a, z + 1); if (L.gapFlags.length) L.gapFlags[0] = 0;
      L.gaps = 0; L.gapLength = 0;
      for (let k = 1; k < keep.length; k++) if (L.gapFlags[k]) { L.gaps++; L.gapLength += Math.hypot(keep[k][0] - keep[k - 1][0], keep[k][1] - keep[k - 1][1]); }
      L.seg = { x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2 }; L.maxDev = f.maxDev; L.rms = f.rms;
      L.length = L.type === 'straight' ? Math.hypot(f.x2 - f.x1, f.y2 - f.y1) : chainLen(pc);
      if (L.type === 'straight') L.angle = ((Math.atan2(-(f.y2 - f.y1), f.x2 - f.x1) / DEG) % 180 + 180) % 180;
    }
    // un băț scurt care trece printr-o pată (din bila unei pauze spre cârligul ei): partea din pată se taie;
    // dacă afară rămâne prea puțin, bățul dispare
    for (const L of lines) {
      if (drop.has(L) || L.closed || L.gaps || L.throughBlob || L.points.length < 2) continue;
      const p = L.points, inside = p.map((q) => insideAny(q, L));
      if (!inside.some(Boolean)) continue;
      const host = blobsAt(p[inside.indexOf(true)])[0];
      if (!host || L.length > 3 * 2 * Math.max(host.rx, host.ry)) continue;
      let best = null;
      for (let k = 0; k < p.length;) {
        if (inside[k]) { k++; continue; }
        let e = k; while (e + 1 < p.length && !inside[e + 1]) e++;
        const run = p.slice(k, e + 1), len = chainLen(run.map(([x, y]) => ({ x, y })));
        if (!best || len > best.len) best = { a: k, z: e, len };
        k = e + 1;
      }
      if (!best || best.len < o.minLength || best.z - best.a < 1) { drop.add(L); continue; }
      if (best.a === 0 && best.z === p.length - 1) continue;
      const keep = p.slice(best.a, best.z + 1), pc = keep.map(([x, y]) => ({ x, y })), f = fitLine(pc);
      L.points = keep; L.gapFlags = keep.map(() => 0); L.gaps = 0; L.gapLength = 0;
      L.seg = { x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2 }; L.maxDev = f.maxDev; L.rms = f.rms;
      L.length = L.type === 'straight' ? Math.hypot(f.x2 - f.x1, f.y2 - f.y1) : chainLen(pc);
      if (L.type === 'straight') L.angle = ((Math.atan2(-(f.y2 - f.y1), f.x2 - f.x1) / DEG) % 180 + 180) % 180;
    }
    // liniile vechi care erau doar unul dintre cioturi se înlocuiesc
    for (const N of add) for (const L of lines) {
      if (L.length >= N.length || drop.has(L)) continue;
      let da = Math.abs(L.angle - N.angle) % 180; da = Math.min(da, 180 - da);
      if (L.type === 'straight' && da > 15) continue;
      const sg = N.seg, tol = Math.max(1, N.thickness) / 2 + 1;
      if (L.points.every(([x, y]) => distToSeg(x, y, sg.x1, sg.y1, sg.x2, sg.y2) <= tol)) drop.add(L);
    }
    return { blobs: out.sort((a, b) => b.area - a.area), drop, add };

    function dPolyL(L, x, y) { let b = Infinity; const p = L.points; for (let k = 1; k < p.length; k++) b = Math.min(b, distToSeg(x, y, p[k - 1][0], p[k - 1][1], p[k][0], p[k][1])); return b; }
    function throughBlob(bl) {
      if (bl.rx < 2.5) return []; // un punct mic nu ascunde o linie
      const th = -bl.angle * DEG;
      const edge = (a) => { // raza elipsei pe direcția a
        const c = Math.cos(a - th), s2 = Math.sin(a - th);
        return 1 / Math.sqrt((c / bl.rx) ** 2 + (s2 / bl.ry) ** 2);
      };
      // cât de multă cerneală iese din pată pe fiecare direcție (la 1–3 px de margine, ±1.5 px lateral)
      const N = 120, prof = new Float32Array(N);
      for (let k = 0; k < N; k++) {
        const a = (k / N) * 2 * Math.PI, ux = Math.cos(a), uy = Math.sin(a), r0 = edge(a);
        let sum = 0, cnt = 0;
        for (let t = 0.5; t <= 2.5 + 1e-9; t += 0.5) {
          let mx = 0;
          for (let q = -1.5; q <= 1.5 + 1e-9; q += 0.5) mx = Math.max(mx, inkAt(bl.x + ux * (r0 + t) - uy * q, bl.y + uy * (r0 + t) + ux * q));
          sum += mx; cnt++;
        }
        prof[k] = sum / cnt;
      }
      const peaks = [];
      for (let k = 0; k < N; k++) {
        const v = prof[k]; if (v < 0.4) continue;
        if (v >= prof[(k + N - 1) % N] && v > prof[(k + 1) % N]) peaks.push(k);
      }
      const res2 = [];
      for (let i = 0; i < peaks.length; i++) for (let j = i + 1; j < peaks.length; j++) {
        const dk = Math.abs(peaks[i] - peaks[j]), opp = Math.abs(Math.min(dk, N - dk) - N / 2);
        if (opp > 4) continue; // ±12° de direcția opusă
        const a = (peaks[i] / N) * 2 * Math.PI;
        const angD = ((Math.atan2(-Math.sin(a), Math.cos(a)) / DEG) % 180 + 180) % 180;
        // o linie deja găsită care trece prin pată pe direcția asta (un portativ) o explică
        let known = false;
        for (const [L] of linesNear(bl.x, bl.y, bl.ry + 1)) {
          if (L.type !== 'straight') continue;
          let da = Math.abs(L.angle - angD) % 180; da = Math.min(da, 180 - da);
          if (da > 12) continue;
          // (trebuie să treacă de tot prin pată, nu doar să intre în ea, ca un ciot prelungit sub cap)
          const g = L.seg, R = Math.max(bl.rx, bl.ry);
          if (distToSeg(bl.x, bl.y, g.x1, g.y1, g.x2, g.y2) <= bl.ry && Math.hypot(g.x1 - bl.x, g.y1 - bl.y) >= R && Math.hypot(g.x2 - bl.x, g.y2 - bl.y) >= R) { known = true; break; }
        }
        if (known || res2.some((N) => { let da = Math.abs(N.angle - angD) % 180; da = Math.min(da, 180 - da); return da <= 15; })) continue;
        const A = stub(a), B = stub(a + Math.PI);
        // un ciot clar (≥ 2 px) de o parte; de cealaltă poate fi doar un vârf mic, dacă e exact pe prelungire
        if (!A || !B || Math.max(A.pts.length, B.pts.length) < 5) continue;
        const [Lg, Sh] = A.pts.length >= B.pts.length ? [A, B] : [B, A];
        if (!fresh(Lg)) continue;
        if (Sh.pts.length >= 3) { if (!fresh(Sh)) continue; }
        else { // vârful mic, lipit de pată: trebuie să fie chiar pe prelungirea ciotului clar
          // (direcția ciotului scurt de 2–3 px e nesigură: toleranța crește cu distanța până la vârf)
          const fl = fitLine(Lg.pts.map(([px, py]) => ({ x: px, y: py }))), [qx, qy] = Lg.pts[0];
          if (Sh.pts.some(([px, py]) => Math.abs(-(px - fl.x1) * fl.uy + (py - fl.y1) * fl.ux) > 0.6 + 0.06 * Math.hypot(px - qx, py - qy))) continue;
          if (Sh.pts.some(([px, py]) => [...linesNear(px, py, 0.8).keys()].some((L) => {
            let da = Math.abs(L.angle - Sh.ang) % 180; da = Math.min(da, 180 - da);
            return !(L.type === 'straight' && L.length <= 2 * bl.rx + 12 && da <= 15);
          }))) continue;
        }
        const ptsAll = A.pts.slice().reverse().concat(B.pts).map(([x, y]) => ({ x, y }));
        // grosimea: aria cernelii pe normală / contrastul liniei (o linie gri subțire nu pare mai subțire)
        const f = fitLine(ptsAll), wd = median(A.w.concat(B.w)) / Math.max(0.3, percentile(A.c.concat(B.c), 0.9));
        if (f.maxDev > Math.max(0.7, 0.4 * wd) || wd > 0.6 * 2 * bl.ry) continue; // nu e o linie dreaptă și subțire
        const len = Math.hypot(f.x2 - f.x1, f.y2 - f.y1);
        if (len < o.minLength) continue;
        // punctele: ciotul A, apoi pe sub pată pe dreapta potrivită, apoi ciotul B
        const proj = (q) => { const t = (q[0] - f.x1) * f.ux + (q[1] - f.y1) * f.uy; return [f.x1 + t * f.ux, f.y1 + t * f.uy]; };
        const pa = A.pts.slice().reverse(), pb = B.pts;
        const ea = proj(pa[pa.length - 1]), eb = proj(pb[0]);
        const mid = [], dd = Math.hypot(eb[0] - ea[0], eb[1] - ea[1]), nn = Math.max(1, Math.round(dd));
        for (let k = 1; k < nn; k++) mid.push([ea[0] + (eb[0] - ea[0]) * k / nn, ea[1] + (eb[1] - ea[1]) * k / nn]);
        const pts = pa.concat(mid, pb);
        const ang = ((Math.atan2(-(f.y2 - f.y1), f.x2 - f.x1) / DEG) % 180 + 180) % 180;
        res2.push({
          type: 'straight', closed: false, polarity: model.dark ? 'dark' : 'light', length: len, angle: ang, thickness: wd,
          contrast: median(A.c.concat(B.c)) * (model.Pat(bl.x, bl.y) - model.Q), maxDev: f.maxDev, rms: f.rms,
          gaps: 0, gapLength: 0, tokens: 0, seg: { x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2 },
          points: pts, gapFlags: pts.map(() => 0), throughBlob: true,
        });
      }
      return res2;

      // un ciot e cerneală NOUĂ: nu e o bucată dintr-o linie deja găsită (portativul pe care stă capul, tija),
      // și se vede ca linie subțire (hârtie de ambele părți) pe cea mai mare parte
      function fresh(S) {
        let cov = 0, vis = 0;
        S.pts.forEach(([px, py], k) => {
          const q = S.pts[Math.min(S.pts.length - 1, k + 1)], r = S.pts[Math.max(0, k - 1)], l = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1;
          const nx = -(q[1] - r[1]) / l, ny = (q[0] - r[0]) / l, so = (S.w[Math.min(k, S.w.length - 1)] || 1) / 2 + 1.2;
          if (Math.max(inkAt(px + nx * so, py + ny * so), inkAt(px - nx * so, py - ny * so)) < 0.3) vis++;
          for (const [L] of linesNear(px, py, 0.8)) {
            // ciotul însuși, găsit deja ca linie scurtă (va fi înlocuit), nu contează
            if (L.type === 'straight' && L.length <= 2 * bl.rx + 12) {
              let da = Math.abs(L.angle - S.ang) % 180; da = Math.min(da, 180 - da);
              if (da <= 15) continue;
            }
            cov++; break;
          }
        });
        return cov <= 0.3 * S.pts.length && vis >= 0.5 * S.pts.length;
      }
      // un ciot care iese din pată pe direcția a: urmărit pe centrul cernelii, cât timp se vede ca linie subțire
      function stub(a) {
        const ux = Math.cos(a), uy = Math.sin(a), r0 = edge(a);
        // începutul: centrul cernelii lângă marginea petei, căutat lateral (linia nu trece neapărat prin centrul petei)
        let x = bl.x + ux * (r0 + 0.75), y = bl.y + uy * (r0 + 0.75);
        {
          let sw = 0, sq = 0;
          for (let q = -2; q <= 2 + 1e-9; q += 0.25) { const v = inkAt(x - uy * q, y + ux * q); if (v > 0.3) { sw += v; sq += v * q; } }
          if (!(sw > 0)) return null;
          const off = sq / sw; x -= uy * off; y += ux * off;
        }
        const pts = [], wds = [], cs = [];
        for (let s3 = 0; s3 < 4 * bl.rx + 6; s3 += 0.5) {
          let sw = 0, sq = 0;
          for (let q = -1.5; q <= 1.5 + 1e-9; q += 0.25) { const v = inkAt(x - uy * q, y + ux * q); if (v > 0.15) { sw += v; sq += v * q; } }
          if (sw > 0) { const off = clamp(sq / sw, -0.3, 0.3); x -= uy * off; y += ux * off; }
          const c = inkAt(x, y);
          if (c < 0.5) break;
          let wv = c * 0.25; // grosimea: cerneala legată de centru, pe normală
          for (const sg of [1, -1]) for (let t = 0.25; t <= 4; t += 0.25) { const v = inkAt(x - sg * uy * t, y + sg * ux * t); if (v < 0.2) break; wv += v * 0.25; }
          pts.push([x, y]); wds.push(wv); cs.push(c);
          x += ux * 0.5; y += uy * 0.5;
        }
        if (!pts.length) return null;
        const [lx, ly] = pts[pts.length - 1]; // capătul exact: unde cerneala scade la jumătate
        let t = 0;
        for (let s4 = 0.1; s4 <= 1; s4 += 0.1) { if (inkAt(lx + ux * s4, ly + uy * s4) < 0.5) break; t = s4; }
        if (t > 0) pts.push([lx + ux * t, ly + uy * t]);
        return { pts, w: wds, c: cs, ang: ((Math.atan2(-uy, ux) / DEG) % 180 + 180) % 180 };
      }
    }

    // plinătate = aria cernelii / aria elipsei echivalente: ~1 la un cap de notă sau un punct, mult mai puțin
    // la o bandă curbă groasă (bucla unei cifre), care nu e pată
    // deschidere (3×3) a cernelii fără liniile subțiri: dispar bucățile de ≤ 2 px grosime lipite de bilă
    function opened(px) {
      const S = new Set();
      for (let k = 0; k < px.length; k += 3) { const gi = (px[k + 1] + 1) * W + px[k] + 1; if (m[gi] && !thinMask[gi]) S.add(gi); }
      const inner = new Set([...S].filter((gi) => NB.every((d) => S.has(gi + d))));
      const out2 = [];
      for (let k = 0; k < px.length; k += 3) { const gi = (px[k + 1] + 1) * W + px[k] + 1; if (S.has(gi) && (inner.has(gi) || NB.some((d) => inner.has(gi + d)))) out2.push(px[k], px[k + 1], px[k + 2]); }
      return out2;
    }
    function noThin(px) {
      const out2 = [];
      for (let k = 0; k < px.length; k += 3) { const gi = (px[k + 1] + 1) * W + px[k] + 1; if (thinMask[gi] && dt[gi] < 2) continue; out2.push(px[k], px[k + 1], px[k + 2]); }
      return out2;
    }
    function measure(px, maxAsp, minFill) {
      let A = 0, mx = 0, my = 0, top = 0;
      for (let k = 0; k < px.length; k += 3) { const v = px[k + 2]; A += v; mx += v * px[k]; my += v * px[k + 1]; if (v > top) top = v; }
      if (A < 2.5) return null;
      mx /= A; my /= A;
      let sxx = 0, syy = 0, sxy = 0;
      for (let k = 0; k < px.length; k += 3) { const dx = px[k] - mx, dy = px[k + 1] - my, v = px[k + 2]; sxx += v * dx * dx; syy += v * dy * dy; sxy += v * dx * dy; }
      sxx /= A; syy /= A; sxy /= A;
      // elipsa plină echivalentă: varianța pe o axă = semiaxa² / 4 (+1/12 pentru mărimea pixelului)
      const tr = sxx + syy, q = Math.sqrt(Math.max(0, (sxx - syy) * (sxx - syy) / 4 + sxy * sxy));
      const l1 = tr / 2 + q, l2 = Math.max(0, tr / 2 - q), th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
      if (l1 > maxAsp * maxAsp * Math.max(l2, 0.25)) return null; // mult mai lungă decât lată: o trăsătură, nu o pată
      const rx = 2 * Math.sqrt(Math.max(0, l1 - 1 / 12)), ry = 2 * Math.sqrt(Math.max(0, l2 - 1 / 12));
      if (A < minFill * Math.PI * Math.max(0.5, rx) * Math.max(0.5, ry)) return null;
      return {
        x: mx, y: my, area: A, rx, ry,
        angle: ((Math.atan2(-Math.sin(th), Math.cos(th)) / DEG) % 180 + 180) % 180, contrast: top,
        polarity: model.dark ? 'dark' : 'light',
      };
    }
  }

  // ------------------------------------------------------------------
  // 13b. INELE: capul unei doimi (sau al unei note întregi), litera „o”, buclele cheii: cerneală în jurul unei
  //      găuri albe mici. Portativul care trece prin cap îl rupe în bucăți drepte; inelul întreg e o singură
  //      curbă închisă, pe mijlocul cernelii dintre gaură și marginea de afară.
  // ------------------------------------------------------------------
  function ringPass(gray, w, h, lines, blobs, o, model, resGray) {
    const none = { add: [], drop: new Set() };
    if (!model || o.mode === 'edges' || o.innerDetail || o.rings === false) return none;
    const { W, H } = model;
    // pe imaginea „decojită” (a doua trecere): liniile subțiri vizibile (portativul care trece prin gaura unui
    // cap de doime) sunt șterse, deci gaura e întreagă; unde trec pe sub cerneala inelului, au rămas
    // ... dar unde capul atinge doar portativul (stă între linii), marginea lui e chiar linia ștearsă: acolo
    // gaura e întreagă pe imaginea originală. Se caută pe amândouă.
    const dark = model.dark;
    const inkOf = (rg) => (x, y) => {
      const P = model.Pat(x, y); if (P - model.Q < model.minC) return 0;
      const v = bilinear(rg, w, h, x, y);
      return clamp((P - (dark ? v : 1 - v)) / (P - model.Q), 0, 1);
    };
    let inkAt = inkOf(gray);
    // grilă de segmente pentru verificarea „deja găsit”
    const SG = 16, sgrid = new Map();
    for (const L of lines) {
      const r = Math.max(1, L.thickness || 1) / 2 + 1, p = L.points;
      for (let j = 1; j < p.length; j++) {
        if (L.gapFlags && L.gapFlags[j]) continue;
        const x0 = Math.floor((Math.min(p[j - 1][0], p[j][0]) - r) / SG), x1 = Math.floor((Math.max(p[j - 1][0], p[j][0]) + r) / SG);
        const y0 = Math.floor((Math.min(p[j - 1][1], p[j][1]) - r) / SG), y1 = Math.floor((Math.max(p[j - 1][1], p[j][1]) + r) / SG);
        for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) { const k = gx + ',' + gy; if (!sgrid.has(k)) sgrid.set(k, []); sgrid.get(k).push([L, j]); }
      }
    }
    const NB4 = [-W, 1, W, -1];
    // pragul cernelii pentru inele e mai jos decât pentru mască: partea subțire a capului unei doimi e gri
    // (anti-aliasing) și la 50% gaura ar „curge” afară
    const TH = 0.3;
    const centers = [], add = [], drop = new Set(), stack = new Int32Array(W * H);
    const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
    // a treia variantă: o gaură tăiată în două de o linie subțire (capul unei doimi PE linia portativului, într-un
    // acord, unde porțiunea vizibilă a liniei e prea scurtă ca s-o fi șters decojirea) se lipește la loc. Două găuri
    // mici, de o parte și de alta a liniei, se unesc: se șterge linia doar în înfășurătoarea convexă a celor două
    // (altfel s-ar tăia și conturul capului sau tija care trec prin linie lângă gaură, iar gaura ar „curge” afară).
    const holeId = new Int32Array(W * H), holeComps = [null];
    const hull = (P) => {
      P.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const lo = [], up = [];
      for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
      for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
      return lo.slice(0, -1).concat(up.slice(0, -1));
    };
    const erased = new Uint8Array(w * h), erasedL = new Set();
    const cutThin = (src) => {
      const out = Float32Array.from(src);
      const idAt = (x, y) => { const X = Math.round(x) + 1, Y = Math.round(y) + 1; return X > 0 && Y > 0 && X < W && Y < H ? holeId[Y * W + X] : 0; };
      const pairs = new Map();
      for (const L of lines) {
        if (L.type !== 'straight' || L.polarity === 'edge' || L.thickness > 3 || L.length < 20) continue;
        const { x1, y1, x2, y2 } = L.seg, len = Math.hypot(x2 - x1, y2 - y1); if (len < 1) continue;
        const th = Math.max(1, L.thickness), ux = (x2 - x1) / len, uy = (y2 - y1) / len, nx = -uy, ny = ux, so = th / 2 + 1;
        const lim = (4 * th + 3) ** 2; // jumătăți de gaură de cap, nu spațiile dintre liniile portativului
        for (let t = 0; t <= len; t += 0.5) {
          const qx = x1 + ux * t, qy = y1 + uy * t;
          // (gaura unei doimi e oblică: de o parte și de alta se caută și pe direcții înclinate până la 45°)
          for (const tk of [0, 0.58, -0.58, 1, -1]) {
            const dx = (nx + ux * tk) * so, dy = (ny + uy * tk) * so, a = idAt(qx + dx, qy + dy), b = idAt(qx - dx, qy - dy);
            if (!a || !b || a === b || holeComps[a].length > lim || holeComps[b].length > lim) continue;
            const key = Math.min(a, b) + ',' + Math.max(a, b);
            if (!pairs.has(key)) pairs.set(key, [a, b, new Set()]);
            pairs.get(key)[2].add(L);
          }
        }
      }
      for (const [a, b, Ls] of pairs.values()) {
        const P = holeComps[a].concat(holeComps[b]).map((i) => [(i % W) - 1, ((i / W) | 0) - 1]), hp = hull(P);
        if (hp.length < 3) continue;
        let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
        for (const [x, y] of hp) { bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y); }
        const hc = hp.concat([hp[0]]), cut = [];
        for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
          if (!inPoly(hp, x, y)) { let dmin = Infinity; for (let k = 1; k < hc.length; k++) dmin = Math.min(dmin, distToSeg(x, y, hc[k - 1][0], hc[k - 1][1], hc[k][0], hc[k][1])); if (dmin > 0.3) continue; }
          let onL = false;
          for (const L of Ls) if (distToSeg(x, y, L.seg.x1, L.seg.y1, L.seg.x2, L.seg.y2) <= Math.max(1, L.thickness) / 2 + 0.6) { onL = true; break; }
          if (onL) cut.push(y * w + x);
        }
        // ce se șterge trebuie să atingă doar hârtia celor două jumătăți: altfel (o tijă ștearsă între două
        // spații, lipită de gaura unui cap) s-ar deschide altă gaură
        const cutSet = new Set(cut);
        let ok = cut.length > 0;
        for (const k of cut) {
          if (!ok) break;
          const x = k % w, y = (k / w) | 0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= w || yy >= h || cutSet.has(yy * w + xx)) continue;
            const q = (yy + 1) * W + xx + 1;
            if (mOrig[q]) continue;
            if (holeId[q] !== a && holeId[q] !== b) { ok = false; break; }
          }
        }
        if (!ok) continue;
        for (const k of cut) { const P0 = model.Pat(k % w, (k / w) | 0); out[k] = dark ? P0 : 1 - P0; erased[k] = 1; }
        for (const L of Ls) erasedL.add(L);
      }
      return erasedL.size ? out : null; // nimic de lipit: a treia trecere nu mai e nevoie
    };
    const variants = resGray ? [resGray, gray] : [gray];
    variants.push(() => cutThin(gray));
    // jumătate de gaură: mărginită de o linie subțire și lungă, iar dincolo de linie e tot hârtie închisă, cam
    // cât ea (cealaltă jumătate). Un cap care doar atinge linia are dincolo hârtia deschisă a portativului.
    // (dincolo de linie se judecă pe imaginea originală: pe cea decojită, linia ștearsă lângă conturul subțire
    //  al capului poate deschide cealaltă jumătate)
    const mOrig = new Uint8Array(W * H);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const P = model.Pat(x, y); if (P - model.Q < model.minC) continue;
      const v = gray[y * w + x];
      if ((P - (dark ? v : 1 - v)) / (P - model.Q) >= TH) mOrig[(y + 1) * W + x + 1] = 1;
    }
    const halfHole = (comp, mk) => {
      const inC = new Set(comp), tried = new Set();
      for (const a of comp) for (let q = 0; q < 4; q++) {
        const b = a + NB4[q]; if (!mk[b]) continue;
        const bx = (b % W) - 1, by = ((b / W) | 0) - 1, ax = (a % W) - 1, ay = ((a / W) | 0) - 1;
        for (const [L] of sgrid.get(Math.floor(bx / SG) + ',' + Math.floor(by / SG)) || []) {
          if (L.type !== 'straight' || L.thickness > 3 || L.length < 20) continue;
          const { x1, y1, x2, y2 } = L.seg, ll = Math.hypot(x2 - x1, y2 - y1) || 1, th = Math.max(1, L.thickness);
          if (distToSeg(bx, by, x1, y1, x2, y2) > th / 2 + 0.8) continue;
          // de partea cealaltă a liniei față de gaură (și oblic: gaura unei doimi e o fantă înclinată)
          const ux = (x2 - x1) / ll, uy = (y2 - y1) / ll, nx = -uy, ny = ux;
          const sd = Math.sign((ax - x1) * nx + (ay - y1) * ny) || 1;
          for (const tk of [0, 0.58, -0.58, 1, -1]) {
            const cxp = Math.round(ax - sd * (nx + ux * tk) * (th + 1.5)), cyp = Math.round(ay - sd * (ny + uy * tk) * (th + 1.5));
            const c0 = (cyp + 1) * W + cxp + 1;
            if (cxp < 1 || cyp < 1 || cxp >= w - 1 || cyp >= h - 1 || mOrig[c0] || inC.has(c0) || tried.has(c0)) continue;
            // umplere mărginită: e închisă și mică?
            const seenF = new Set([c0]), st = [c0]; let open2 = false;
            while (st.length && !open2) {
              const u = st.pop(), ux2 = u % W, uy2 = (u / W) | 0;
              if (ux2 <= 1 || uy2 <= 1 || ux2 >= W - 2 || uy2 >= H - 2 || seenF.size > 600) { open2 = true; break; }
              for (let r = 0; r < 4; r++) { const v = u + NB4[r]; if (!mOrig[v] && !seenF.has(v)) { if (inC.has(v)) { open2 = true; break; } seenF.add(v); st.push(v); } }
            }
            for (const v of seenF) tried.add(v);
            // (o fâșie de câțiva pixeli dincolo de linie nu e o jumătate, nici spațiul mare dintre liniile portativului)
            if (!open2 && seenF.size >= Math.max(5, 0.35 * comp.length) && seenF.size <= 2.5 * comp.length) return true;
          }
        }
      }
      return false;
    };
    for (let img of variants) {
    const isCut = typeof img === 'function';
    if (isCut) img = img();
    if (!img) continue;
    inkAt = inkOf(img);
    const m = new Uint8Array(W * H);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // pe pixeli întregi: valoarea direct, fără interpolare
      const P = model.Pat(x, y); if (P - model.Q < model.minC) continue;
      const v = img[y * w + x];
      if ((P - (dark ? v : 1 - v)) / (P - model.Q) >= TH) m[(y + 1) * W + x + 1] = 1;
    }
    const dPoly = (pts, x, y) => { let b = Infinity; for (let k = 1; k < pts.length; k++) b = Math.min(b, distToSeg(x, y, pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1])); return b; };
    const seen = new Uint8Array(W * H);
    for (let i0 = W + 1; i0 < W * (H - 1); i0++) {
      if (m[i0] || seen[i0] || i0 % W === 0 || i0 % W === W - 1) continue;
      // o componentă de hârtie; gaură = nu atinge marginea imaginii și e mică
      const comp = [i0]; let sp = 0; stack[sp++] = i0; seen[i0] = 1;
      let open = false;
      while (sp) {
        const a = stack[--sp], ax = a % W, ay = (a / W) | 0;
        if (ax <= 1 || ay <= 1 || ax >= W - 2 || ay >= H - 2) { open = true; continue; } // atinge marginea: nu e gaură
        for (let q = 0; q < 4; q++) { const b = a + NB4[q]; if (!m[b] && !seen[b]) { seen[b] = 1; if (comp.length <= 600) comp.push(b); stack[sp++] = b; } }
      }
      if (open || comp.length < 3 || comp.length > 600) continue;
      holeComps.push(comp.slice()); for (const a of comp) holeId[a] = holeComps.length - 1;
      if (!isCut && halfHole(comp, m)) continue; // jumătate de gaură: o ia varianta care le lipește
      // pe imaginea decojită (sau lipită la loc), „gaura” poate cuprinde doar linii subțiri șterse (portativul din capul unei doimi);
      // dacă în original e acolo cerneală groasă (o grindă între două fante albe), nu e o gaură
      if ((isCut || img === resGray) && comp.some((a) => model.dt[a] >= 2)) continue;
      if (isCut && !comp.some((a) => erased[(((a / W) | 0) - 1) * w + (a % W) - 1])) continue; // neschimbată: s-a judecat deja
      if (isCut) {
        // gaura unui cap stă pe O linie a portativului: dacă gaura lipită atinge încă o linie paralelă cu cea
        // ștearsă, e spațiul dintre două semne (două tije, un becar și o paranteză), nu un cap
        let qx = 0, qy = 0; for (const a of comp) { qx += (a % W) - 1; qy += ((a / W) | 0) - 1; } qx /= comp.length; qy /= comp.length;
        const Lc = [...erasedL].filter((L) => distToSeg(qx, qy, L.seg.x1, L.seg.y1, L.seg.x2, L.seg.y2) <= 4);
        const dirOf = (L) => { const l = Math.hypot(L.seg.x2 - L.seg.x1, L.seg.y2 - L.seg.y1) || 1; return [(L.seg.x2 - L.seg.x1) / l, (L.seg.y2 - L.seg.y1) / l]; };
        const dc = Lc.map(dirOf);
        let hits = 0; const bseen = new Set();
        for (const a of comp) for (let q = 0; q < 4 && hits < 2; q++) {
          const b = a + NB4[q]; if (!m[b] || bseen.has(b)) continue; bseen.add(b);
          const bx = (b % W) - 1, by = ((b / W) | 0) - 1;
          let nearE = false;
          for (let dy = -1; dy <= 1 && !nearE; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = bx + dx, yy = by + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && erased[yy * w + xx]) { nearE = true; break; } }
          if (nearE) continue;
          for (const [L] of sgrid.get(Math.floor(bx / SG) + ',' + Math.floor(by / SG)) || []) {
            if (Lc.includes(L) || L.type !== 'straight' || L.thickness > 3 || L.length < 20) continue;
            if (distToSeg(bx, by, L.seg.x1, L.seg.y1, L.seg.x2, L.seg.y2) > Math.max(1, L.thickness) / 2 + 0.8) continue;
            const u = dirOf(L);
            if (dc.some((v) => Math.abs(u[0] * v[1] - u[1] * v[0]) < Math.sin(10 * DEG))) { hits++; break; }
          }
        }
        if (hits >= 2) continue;
        // ... și nu e mărginită mai ales de linii subțiri și lungi (tije, portativ): conturul unui cap e al lui
        let nB = 0, nL = 0;
        for (const b of bseen) {
          const bx = (b % W) - 1, by = ((b / W) | 0) - 1;
          let nearE = false;
          for (let dy = -1; dy <= 1 && !nearE; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = bx + dx, yy = by + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && erased[yy * w + xx]) { nearE = true; break; } }
          if (nearE) continue;
          nB++;
          for (const [L] of sgrid.get(Math.floor(bx / SG) + ',' + Math.floor(by / SG)) || []) {
            if (L.type === 'straight' && L.thickness <= 3 && L.length >= 20 && distToSeg(bx, by, L.seg.x1, L.seg.y1, L.seg.x2, L.seg.y2) <= Math.max(1, L.thickness) / 2 + 0.8) { nL++; break; }
          }
        }
        if (nL >= 5 && nL > 0.3 * nB) continue; // (un cap atinge o tijă sau portativul în cel mult câțiva pixeli)
      }
      let cx = 0, cy = 0;
      for (const a of comp) { cx += (a % W) - 1; cy += ((a / W) | 0) - 1; }
      cx /= comp.length; cy /= comp.length;
      // găsit deja pe cealaltă imagine (sau e o jumătate de gaură în interiorul unui inel găsit)
      if (centers.some(([qx, qy]) => Math.hypot(qx - cx, qy - cy) < 2.5) || add.some((R) => inPoly(R.points, cx, cy))) continue;
      { // gaura nu e o fantă lungă (golul dintre două grinzi): raportul axelor ei ≤ 3.5
        let sxx = 0, syy = 0, sxy = 0;
        for (const a of comp) { const dx = (a % W) - 1 - cx, dy = ((a / W) | 0) - 1 - cy; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
        const tr = sxx + syy, q = Math.sqrt(Math.max(0, (sxx - syy) ** 2 / 4 + sxy * sxy)), l1 = tr / 2 + q, l2 = tr / 2 - q;
        if (l1 > 12.25 * Math.max(l2, comp.length / 12)) continue;
      }
      // raze din centrul găurii: prima cerneală (marginea dinăuntru) și unde se termină (marginea de afară)
      const NR = 60, rin = new Float32Array(NR), rout = new Float32Array(NR);
      let ok = true;
      for (let k = 0; k < NR && ok; k++) {
        const a = (k / NR) * 2 * Math.PI, ux = Math.cos(a), uy = Math.sin(a);
        let t = 0;
        while (t < 30 && inkAt(cx + ux * t, cy + uy * t) < TH) t += 0.25;
        if (t >= 30) { ok = false; break; }
        rin[k] = t;
        while (t < rin[k] + 15 && inkAt(cx + ux * t, cy + uy * t) >= TH) t += 0.25;
        rout[k] = t;
      }
      if (!ok) continue;
      // grosimea inelului: mediana; unde raza iese mult mai lung (o linie care trece, o tijă), se taie
      const wds = Array.from(rout, (v, k) => v - rin[k]), wm = median(wds);
      if (wm > o.maxWidth || wm < 0.5) continue;
      // forma: un inel e (aproape) o elipsă. Pe raze din centru, 1/r² al unei elipse e exact 1 + cos 2a + sin 2a
      // (o armonică); triunghiul lui „A”, pătratul dintr-un diez sau „D” au și alte armonici și nu se potrivesc
      const rm = Array.from(rin, (v, k) => v + Math.min(wds[k], 1.6 * wm) / 2);
      let S00 = 0, S01 = 0, S02 = 0, S11 = 0, S12 = 0, S22 = 0, T0 = 0, T1 = 0, T2 = 0;
      for (let k = 0; k < NR; k++) {
        const a2 = (k / NR) * 4 * Math.PI, c = Math.cos(a2), sn = Math.sin(a2), yv = 1 / (rm[k] * rm[k]);
        S00 += 1; S01 += c; S02 += sn; S11 += c * c; S12 += c * sn; S22 += sn * sn; T0 += yv; T1 += c * yv; T2 += sn * yv;
      }
      const sol = solve3([[S00, S01, S02], [S01, S11, S12], [S02, S12, S22]], [T0, T1, T2]);
      if (!sol) continue;
      const devs = rm.map((r, k) => { const a2 = (k / NR) * 4 * Math.PI, yf = sol[0] + sol[1] * Math.cos(a2) + sol[2] * Math.sin(a2); return yf > 0 ? Math.abs(r - 1 / Math.sqrt(yf)) : 99; });
      const rMean = rm.reduce((u, v) => u + v, 0) / NR;
      if (rMean < 2.2 || comp.length < 5) continue; // prea mică pentru un inel
      // conturul de AFARĂ trebuie să fie un oval: fără colțuri și fără laturi drepte lungi („D”, golul dintre două
      // grinzi, triunghiul lui „A”). Ce e lipit de cap (tija, portativul) face cocoașe: o elipsă potrivită robust
      // (fără ele) le înlocuiește.
      const fitR = (rs, use) => {
        let A00 = 0, A01 = 0, A02 = 0, A11 = 0, A12 = 0, A22 = 0, B0 = 0, B1 = 0, B2 = 0;
        for (let k = 0; k < NR; k++) {
          if (!use[k]) continue;
          const a2 = (k / NR) * 4 * Math.PI, c = Math.cos(a2), sn = Math.sin(a2), yv = 1 / (rs[k] * rs[k]);
          A00 += 1; A01 += c; A02 += sn; A11 += c * c; A12 += c * sn; A22 += sn * sn; B0 += yv; B1 += c * yv; B2 += sn * yv;
        }
        const so = solve3([[A00, A01, A02], [A01, A11, A12], [A02, A12, A22]], [B0, B1, B2]);
        return so && ((k) => { const a2 = (k / NR) * 4 * Math.PI, yf = so[0] + so[1] * Math.cos(a2) + so[2] * Math.sin(a2); return yf > 0 ? 1 / Math.sqrt(yf) : NaN; });
      };
      const ro = Array.from(rout);
      let use = ro.map(() => true), fo = null;
      for (let it = 0; it < 3; it++) {
        fo = fitR(ro, use); if (!fo) break;
        const rM = ro.reduce((u, v) => u + v, 0) / NR;
        use = ro.map((r, k) => Math.abs(r - fo(k)) <= Math.max(0.8, 0.15 * rM));
      }
      // (pe gaura lipită la loc a unui cap dintr-un acord: ce iese mult mai LUNG decât elipsa e ceva lipit de cap,
      //  tija, portativul, capul vecin; ce iese mai SCURT e chiar forma)
      if (!fo) continue;
      { const nIn = use.filter(Boolean).length;
        const nLong = ro.filter((r, k) => !use[k] && r > fo(k)).length;
        if (nIn < 0.6 * NR && !(isCut && nIn >= 0.5 * NR && nIn + nLong >= 0.9 * NR)) continue; }
      const roF = ro.map((r, k) => (use[k] ? r : fo(k)));
      const op = roF.map((r, k) => { const a = (k / NR) * 2 * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r]; });
      // latură dreaptă: cel mai lung șir de puncte ale conturului aflate pe coarda dintre capetele lui
      const oD = 2 * roF.reduce((u, v) => u + v, 0) / NR;
      let flat = false;
      for (let k = 0; k < NR && !flat; k++) for (let len = 4; len < NR / 2; len++) {
        const a = op[k], b = op[(k + len) % NR], ch = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (ch < 0.75 * oD) continue; // (latura lungă a unui oval alungit e doar puțin curbată pe ~0.6 din diametru)
        let dev = 0;
        for (let j = 1; j < len; j++) { const q = op[(k + j) % NR]; dev = Math.max(dev, distToSeg(q[0], q[1], a[0], a[1], b[0], b[1])); }
        if (dev <= 0.3) {
          // o latură dreaptă care stă pe o linie lungă și subțire (portativul atins de cap) nu e a formei
          const ax = cx + a[0], ay = cy + a[1], bx2 = cx + b[0], by2 = cy + b[1];
          const onStaff = lines.some((L) => L.type === 'straight' && L.length > 3 * oD && L.thickness <= 0.8 * wm && Math.min(L.angle, 180 - L.angle) <= 8 &&
            distToSeg(ax, ay, L.seg.x1, L.seg.y1, L.seg.x2, L.seg.y2) <= L.thickness / 2 + 1.5 &&
            distToSeg(bx2, by2, L.seg.x1, L.seg.y1, L.seg.x2, L.seg.y2) <= L.thickness / 2 + 1.5);
          if (!onStaff) { flat = true; break; }
        }
        if (dev > 1.5) break;
      }
      if (flat) continue;
      // (gaura unei doimi e o fantă oblică într-un oval: mijlocul inelului e doar aproximativ o elipsă)
      if (percentile(devs, 0.85) > Math.max(0.7, 0.26 * rMean) || Math.max(...devs) > Math.max(1.6, 0.65 * rMean)) continue;
      // inelul desenat = o elipsă cu centrul liber (1/r² cu armonicile 0, 1 și 2), potrivită robust pe mijlocul
      // cernelii: locurile deformate de ce e lipit de cap (portativul, tija) nu o strâmbă
      const basis = (k) => { const a = (k / NR) * 2 * Math.PI; return [1, Math.cos(2 * a), Math.sin(2 * a), Math.cos(a), Math.sin(a)]; };
      // (grosimea luată cel mult cât mediana: unde raza intră în tijă sau în capul vecin, mijlocul ar ieși prea departe)
      const rmD = Array.from(rin, (v, k) => v + Math.min(wds[k], wm) / 2);
      let use5 = rmD.map(() => true), rf = null;
      for (let it = 0; it < 4; it++) {
        const A = [0, 1, 2, 3, 4].map(() => [0, 0, 0, 0, 0]), bv = [0, 0, 0, 0, 0];
        for (let k = 0; k < NR; k++) {
          if (!use5[k]) continue;
          const f5 = basis(k), yv = 1 / (rmD[k] * rmD[k]);
          for (let i = 0; i < 5; i++) { bv[i] += f5[i] * yv; for (let j = 0; j < 5; j++) A[i][j] += f5[i] * f5[j]; }
        }
        const c5 = solveN(A, bv); if (!c5) break;
        rf = (k) => { const f5 = basis(k); let yv = 0; for (let i = 0; i < 5; i++) yv += c5[i] * f5[i]; return yv > 0 ? 1 / Math.sqrt(yv) : NaN; };
        use5 = rmD.map((r, k) => Math.abs(r - rf(k)) <= Math.max(0.5, 0.12 * rMean));
      }
      if (!rf || use5.filter(Boolean).length < 0.6 * NR || rmD.some((r, k) => !(rf(k) > 0))) continue;
      const pts = rmD.map((r, k) => { const a = (k / NR) * 2 * Math.PI, rr = rf(k); return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; });
      // elipsa potrivită trebuie să stea pe cerneală aproape peste tot (nu să taie prin hârtie); „cerneală” față de
      // cât de închis e inelul însuși (literele mici și subțiri sunt gri), cu o jumătate de pixel toleranță pe rază
      const inkR = pts.map(([x, y], k) => { const a = (k / NR) * 2 * Math.PI, c = Math.cos(a), sn = Math.sin(a); return Math.max(inkAt(x - c * 0.5, y - sn * 0.5), inkAt(x, y), inkAt(x + c * 0.5, y + sn * 0.5)); });
      const inkRef = Math.max(0.15, 0.45 * median(inkR));
      if (inkR.filter((v) => v >= inkRef).length < 0.85 * NR) continue;
      const sm = pts.map((q, k) => { const a = pts[(k + NR - 1) % NR], b = pts[(k + 1) % NR]; return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4]; });
      // pentru verificările de mai jos, conturul măsurat (ca înainte): elipsa desenată poate sta puțin alături de
      // trăsăturile găsite deja ale unei litere care nu e chiar ovală, și atunci nu le-ar mai recunoaște ca bucăți
      const ptsT = rm.map((r, k) => {
        const a = (k / NR) * 2 * Math.PI, a2 = 2 * a, yf = sol[0] + sol[1] * Math.cos(a2) + sol[2] * Math.sin(a2);
        const rr = devs[k] > 0.6 && yf > 0 ? 1 / Math.sqrt(yf) : r;
        return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
      });
      const st = ptsT.map((q, k) => { const a = ptsT[(k + NR - 1) % NR], b = ptsT[(k + 1) % NR]; return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4]; });
      const ringR = median(Array.from(rin, (v, k) => v + wds[k] / 2));
      if (wm > 1.5 * ringR) continue; // cerneală groasă cu o găurică (o pată cu un punct alb), nu un inel
      // deja găsit? (un punct e „găsit” dacă o linie veche trece prin el în aceeași direcție)
      let cov = 0;
      const per = st.map((q, k) => { const a = st[(k + NR - 1) % NR], b = st[(k + 1) % NR], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
      const owners = new Set();
      st.forEach((q, k) => {
        for (const [L, j] of sgrid.get(Math.floor(q[0] / SG) + ',' + Math.floor(q[1] / SG)) || []) {
          const r = Math.max(1, L.thickness || 1) / 2 + 1, p = L.points;
          if (distToSeg(q[0], q[1], p[j - 1][0], p[j - 1][1], p[j][0], p[j][1]) > r) continue;
          const dx = p[j][0] - p[j - 1][0], dy = p[j][1] - p[j - 1][1], dl = Math.hypot(dx, dy) || 1;
          if (Math.abs(per[k][0] * dx / dl + per[k][1] * dy / dl) >= Math.cos(30 * DEG)) { cov++; owners.add(L); return; }
        }
      });
      // găsit aproape tot de o curbă închisă deja (bucla scheletului) sau de linii care nu sunt bucăți din el
      const perim = chainLen(st.concat([st[0]]).map(([x, y]) => ({ x, y })));
      const pieces = [...owners].filter((L) => (L.length || 0) <= perim + 2 && L.points.filter(([x, y]) => dPoly(st.concat([st[0]]), x, y) <= wm / 2 + 1.2).length >= 0.8 * L.points.length);
      // într-un acord capetele se ating: partea groasă a conturului lor e o singură linie oblică prin două capete;
      // e tot „bucată de inel” dacă stă pe inelul ăsta împreună cu unul găsit deja
      const ringsNear = add.filter((R) => Math.hypot(R.points[0][0] - cx, R.points[0][1] - cy) < 4 * perim / (2 * Math.PI) + 4);
      for (const L of owners) {
        if (pieces.includes(L) || (L.length || 0) > 2.5 * perim || !ringsNear.length) continue;
        const near = L.points.filter(([x, y]) => dPoly(st.concat([st[0]]), x, y) <= wm / 2 + 1.2 ||
          ringsNear.some((R) => dPoly(R.points.concat([R.points[0]]), x, y) <= R.thickness / 2 + 1.2)).length;
        if (near >= 0.8 * L.points.length) pieces.push(L);
      }
      if (cov >= 0.9 * NR && pieces.length <= 1) continue;
      // explicat de linii mai lungi și groase (barele unui diez); portativul subțire și tijele nu contează aici
      if (cov >= 0.6 * NR && (!pieces.length || pieces.length < [...owners].filter((L) => pieces.includes(L) || L.thickness >= 0.8 * wm).length / 2)) continue;
      // o gaură mărginită de trăsături groase găsite deja, care nu sunt bucăți din inel (grinzile din jurul unui
      // gol, barele unui diez, picioarele lui „A”, tija lui „D”), nu e un inel; portativul subțire nu contează
      let persist = 0;
      st.forEach((q, k) => {
        for (const [L, j] of sgrid.get(Math.floor(q[0] / SG) + ',' + Math.floor(q[1] / SG)) || []) {
          if (pieces.includes(L) || !(L.thickness >= 0.8 * wm)) continue;
          const p = L.points, r = Math.max(1, L.thickness) / 2 + 1;
          if (distToSeg(q[0], q[1], p[j - 1][0], p[j - 1][1], p[j][0], p[j][1]) > r) continue;
          const dx = p[j][0] - p[j - 1][0], dy = p[j][1] - p[j - 1][1], dl = Math.hypot(dx, dy) || 1;
          if (Math.abs(per[k][0] * dx / dl + per[k][1] * dy / dl) >= Math.cos(30 * DEG)) { persist++; return; }
        }
      });
      if (persist >= 0.3 * NR) continue;
      for (const L of pieces) drop.add(L);
      const ptsC = sm.concat([sm[0]]);
      const pc = ptsC.map(([x, y]) => ({ x, y })), f = fitLine(pc), perimD = chainLen(pc);
      add.push({
        type: 'curve', closed: true, polarity: model.dark ? 'dark' : 'light', length: perimD, angle: 0, thickness: wm,
        contrast: model.Pat(cx, cy) - model.Q, maxDev: f.maxDev, rms: f.rms, gaps: 0, gapLength: 0, tokens: 0,
        seg: { x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2 }, points: sm, gapFlags: sm.map(() => 0), ring: true,
      });
      centers.push([cx, cy]);
    }
    }
    // o pată pusă pe conturul unui inel găsit (partea groasă a unei note întregi goale) e a inelului
    const dropBlobs = new Set();
    for (const R of add) {
      let cx = 0, cy = 0; for (const [x, y] of R.points) { cx += x; cy += y; } cx /= R.points.length; cy /= R.points.length;
      const rM = R.points.reduce((u, [x, y]) => u + Math.hypot(x - cx, y - cy), 0) / R.points.length, rOut = rM + R.thickness / 2;
      for (const B of blobs || []) if (Math.hypot(B.x - cx, B.y - cy) <= rOut && B.area <= 0.8 * Math.PI * rOut * rOut) dropBlobs.add(B);
    }
    return { add, drop, dropBlobs };
  }

  // ------------------------------------------------------------------
  // 14. „DE CE NU E LINIE AICI?” — explicația pentru un punct ales de utilizator
  //     Se folosește ce s-a ținut minte la ultima rulare: punctele de creastă (și de ce au fost aruncate),
  //     bucățile urmărite și aruncate (cu motivul), ramurile scheletului, petele și liniile găsite.
  // ------------------------------------------------------------------
  const KILL_TXT = {
    1: ['Pe imaginea brută nu e profil de cerneală', 'Punctele de linie găsite aici (pe imaginea netezită) nu au, pe imaginea brută, o „vale” de cerneală pe normală.'],
    2: ['Ceață la scară mare', 'La scară mare cerneala de aici pare o linie, dar pe imaginea brută nu e cerneală în centrul ei: e spațiul dintre două trăsături apropiate.'],
    3: ['Contrast prea mic', ''],
    4: ['Centrul cernelii e în altă parte', 'Centrul cernelii măsurat pe imaginea brută e prea departe de locul unde părea linia (o trăsătură vecină mai închisă trage punctul).'],
    5: ['Prea subțire pentru scara la care a fost văzută', 'Cerneala e mult mai subțire decât scara la care a apărut punctul: e o urmă a unei trăsături vecine, nu o linie.'],
    6: ['Punct izolat slab', 'Aici e doar o pată mică și slabă, nu un punct de linie.'],
    7: ['Dublura unei linii mai groase', 'Punctele de aici stau în corpul unei linii mai groase care trece pe aici și au fost scoase ca dubluri.'],
    8: ['Mai multe linii lipite, nu una groasă', 'La scară mare, aici pare o singură linie groasă, dar pe imaginea brută are goluri albe pe dinăuntru: sunt mai multe linii paralele apropiate (de exemplu grinzile unui grup de note).'],
  };
  function explainAt(ctx, X, Y) {
    const { gray, w, h, f, o, det, res, model } = ctx;
    const fx = ctx.fx || f, fy = ctx.fy || f;
    const toWx = (v) => (v + 0.5) / fx - 0.5, toWy = (v) => (v + 0.5) / fy - 0.5;
    const r1 = (v) => (Math.round(v * 10) / 10).toString(), pc = (v) => Math.round(v * 100) + '%';
    const out = { x: X, y: Y, kind: '', title: '', facts: [], hint: '', mark: null };
    const dPoly = (pts, x, y) => { let b = Infinity; for (let k = 1; k < pts.length; k++) b = Math.min(b, distToSeg(x, y, pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1])); return pts.length === 1 ? Math.hypot(x - pts[0][0], y - pts[0][1]) : b; };
    // 1. o linie găsită trece chiar pe aici
    let bestL = null, bd = Infinity;
    for (const L of res.lines) { const d = dPoly(L.points, X, Y); if (d < bd) { bd = d; bestL = L; } }
    if (bestL && bd <= Math.max(1.2, bestL.thickness / 2 + 0.8)) {
      const L = bestL;
      out.kind = 'linie'; out.lineId = L.id;
      out.title = `Aici e linia #${L.id}`;
      out.facts.push(`${L.type === 'straight' ? 'Dreaptă' : 'Curbă'} de ${r1(L.length)} px, groasă de ${r1(L.thickness)} px${L.type === 'straight' ? `, la ${r1(L.angle)}°` : ''}.`);
      if (L.skeleton) out.facts.push('A găsit-o scheletul (trăsătură lipită de altele: literă, cheie).');
      else if (L.hidden) out.facts.push('A găsit-o a doua trecere (era ascunsă sub linii subțiri).');
      else if (L.throughBlob) out.facts.push('Trece pe sub o pată (capul unei note): de o parte și de alta se vede doar câte un ciot scurt.');
      else if (L.ring) out.facts.push('Inel: cerneală în jurul unei găuri albe (capul gol al unei doimi, litera „o”), luată ca o singură curbă închisă.');
      return out;
    }
    // 2. o pată
    for (const B of res.blobs || []) {
      const c = Math.cos(-B.angle * DEG), s2 = Math.sin(-B.angle * DEG), dx = X - B.x, dy = Y - B.y;
      const u = dx * c + dy * s2, v = -dx * s2 + dy * c;
      if ((u / (B.rx + 0.6)) ** 2 + (v / (B.ry + 0.6)) ** 2 <= 1) {
        out.kind = 'pata'; out.blobId = B.id;
        out.title = B.kind === 'punct' ? `Aici e un punct (#P${B.id}), nu o linie` : `Aici e o pată (#P${B.id}), nu o linie`;
        out.facts.push(`Elipsă de ${r1(2 * B.rx)} × ${r1(2 * B.ry)} px, aria cernelii ${r1(B.area)} px².`);
        out.facts.push('O linie are o direcție: e mult mai lungă decât lată. O pată (cap de notă, punct) e cam la fel de lată în toate direcțiile.');
        return out;
      }
    }
    // 3. e cerneală aici? (se ia cel mai închis punct din jur: degetul nu nimerește exact)
    const svAt = (x, y) => { const v = bilinear(gray, w, h, x, y); return model && !model.dark ? 1 - v : v; };
    let paper = null, inkAt = model && model.inkAt;
    if (!inkAt) { // fără model (fotografie): hârtia = percentila 90 în jur
      const xs = [];
      for (let yy = -10; yy <= 10; yy += 2) for (let xx = -10; xx <= 10; xx += 2) xs.push(svAt(toWx(X) + xx, toWy(Y) + yy));
      paper = percentile(xs, 0.9); const lo = percentile(xs, 0.02);
      inkAt = (x, y) => (paper - lo < 0.05 ? 0 : clamp((paper - svAt(x, y)) / (paper - lo), 0, 1));
    }
    let x = toWx(X), y = toWy(Y), best = inkAt(x, y);
    for (let dy = -1.5; dy <= 1.5; dy += 0.5) for (let dx = -1.5; dx <= 1.5; dx += 0.5) { const v = inkAt(toWx(X) + dx, toWy(Y) + dy); if (v > best + 1e-6) { best = v; x = toWx(X) + dx; y = toWy(Y) + dy; } }
    const P0 = model ? model.Pat(x, y) : paper, Q0 = model ? model.Q : null;
    const nearEnd = () => { // cel mai apropiat capăt de linie (o linie care „nu continuă”)
      let bl = null, be = Infinity;
      for (const L of res.lines) for (const q of [L.points[0], L.points[L.points.length - 1]]) { const d = Math.hypot(q[0] - X, q[1] - Y); if (d < be) { be = d; bl = L; } }
      if (bl && be <= 8) out.facts.push(`Cea mai apropiată linie, #${bl.id}, se termină la ${r1(be)} px de aici.`);
    };
    if (best < 0.25) {
      out.kind = 'hartie'; out.title = 'Aici e hârtie, nu cerneală';
      out.facts.push(`Cel mai închis punct din jur are doar ${pc(best)} din contrastul cernelii de pe pagină.`);
      if (P0 !== null && Q0 !== null) out.facts.push(`Hârtia aici: ${r1(P0 * 255)}/255 · cerneala tipică: ${r1(Q0 * 255)}/255.`);
      nearEnd();
      return out;
    }
    // 4. forma cernelii din jur: direcție, alungire, grosime
    const R = 4;
    let A = 0, mx = 0, my = 0;
    const smp = [];
    for (let dy = -R; dy <= R; dy += 0.5) for (let dx = -R; dx <= R; dx += 0.5) {
      if (dx * dx + dy * dy > R * R) continue;
      const v = inkAt(x + dx, y + dy); if (v <= 0.1) continue;
      smp.push(dx, dy, v); A += v; mx += v * dx; my += v * dy;
    }
    mx /= A; my /= A;
    let sxx = 0, syy = 0, sxy = 0;
    for (let k = 0; k < smp.length; k += 3) { const a = smp[k] - mx, b = smp[k + 1] - my, v = smp[k + 2]; sxx += v * a * a; syy += v * b * b; sxy += v * a * b; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), qq = Math.sqrt(Math.max(0, (sxx - syy) ** 2 / 4 + sxy * sxy));
    const l1 = (sxx + syy) / 2 + qq, l2 = Math.max(1e-6, (sxx + syy) / 2 - qq), elong = Math.sqrt(l1 / l2);
    const ux = Math.cos(th), uy = Math.sin(th);
    let wid = inkAt(x, y) * 0.25;
    for (const sg of [1, -1]) for (let t = 0.25; t <= 12; t += 0.25) { const v = inkAt(x - sg * uy * t, y + sg * ux * t); if (v < 0.2) break; wid += v * 0.25; }
    const ang = ((Math.atan2(-uy, ux) / DEG) % 180 + 180) % 180;
    const geo = `Cerneală: ${pc(best)} din contrastul paginii · groasă de ~${r1(wid * f)} px${elong >= 1.6 ? ` · direcție ~${Math.round(ang)}°` : ' · fără o direcție clară (la fel de lată în toate părțile)'}.`;
    // 5. bucăți urmărite și aruncate, aproape
    const near = (list) => {
      let bb = null, dd = Infinity;
      for (const r of list || []) { const d = dPoly(r.pts, x, y); if (d < dd) { dd = d; bb = r; } }
      return bb && dd <= Math.max(2, (bb.thick || 1) / 2 + 1.5) ? bb : null;
    };
    const rj = near(ctx.rejected), sk = near(ctx.skRejected);
    const markOf = (r) => r.pts.map(([px, py]) => [(px + 0.5) * fx - 0.5, (py + 0.5) * fy - 0.5]);
    const minL = o.minLength * f;
    if (rj || sk) {
      const r = rj || sk, L = r1((r.len || 0) * f), T = r1((r.thick || 0) * f);
      out.kind = 'aruncata'; out.mark = markOf(r);
      const txt = {
        scurta: ['Bucată prea scurtă', `Am urmărit aici o bucată de ${L} px, dar lungimea minimă e ${r1(minL)} px.`, `Scade „Lungime minimă” în Setări (acum ${r1(minL)} px).`],
        ceata: ['Punte de ceață, nu linie', `Bucata e făcută din puncte văzute la scară mare (~${r1((r.scale || 0) * f)} px), dar cerneala de sub ea e subțire (${T} px): seamănă cu o punte între două pete apropiate.`, ''],
        nevazuta: ['Nu se vede ca linie', `Doar ${pc(r.vis || 0)} din lungimea ei are hârtie albă de ambele părți (trebuie cel puțin 30%): trece prin interiorul unei pete sau printre alte trăsături.`, ''],
        pata: ['Prea groasă față de cât e de lungă', `${L} px lungime la ${T} px grosime. O linie trebuie să fie de cel puțin ${r1(r.need || 1.5)}× mai lungă decât groasă; altfel e o pată.`, ''],
        zigzag: ['Pată, nu bară', 'Bucată scurtă și groasă în care direcțiile locale sar în toate părțile: e o pată, nu o bară.', ''],
        dublura: ['Dublură', `Bucata (${L} px) stă în întregime pe o linie mai lungă găsită deja.`, ''],
        sk_scurta: ['Scheletul: ramură prea scurtă', `Ramura scheletului de aici are ${L} px la ${T} px grosime: prea scurtă sau prea groasă ca să fie linie.`, `Scade „Lungime minimă” în Setări (acum ${r1(minL)} px).`],
      }[r.code] || ['Bucată aruncată', '', ''];
      out.title = txt[0]; if (txt[1]) out.facts.push(txt[1]); out.hint = txt[2];
      out.facts.push(geo);
      return out;
    }
    // 6. punctele de creastă de aici
    const P = det && det.P, used = ctx.usedPts;
    const rr = Math.max(1.5, wid / 2 + 1);
    let nAll = 0, nAlive = 0, nUsed = 0, bestS = 0, bestSeed = 0, cMax = 0;
    const why = {};
    if (P) for (let i = 0; i < P.n; i++) {
      const dx = P.x[i] - x, dy = P.y[i] - y; if (dx > rr || dx < -rr || dy > rr || dy < -rr || dx * dx + dy * dy > rr * rr) continue;
      nAll++;
      if (isAlive(P, det.G, i)) {
        nAlive++; if (used && used[i]) nUsed++;
        // pragul de pornire al FIECĂRUI punct crește cu zgomotul de la scara lui
        const seedI = Math.max(o.thrHigh, o.noiseHigh * P.nz[i]);
        if (!bestSeed || P.S[i] / seedI > bestS / bestSeed) { bestS = P.S[i]; bestSeed = seedI; }
      }
      else if (P.why[i]) { why[P.why[i]] = (why[P.why[i]] || 0) + 1; if (P.why[i] === 3 && P.c[i] > cMax) cMax = P.c[i]; }
    }
    out.facts.push(geo);
    if (!nAll) {
      out.kind = 'nimic';
      out.title = elong < 1.6 ? 'Cerneală fără direcție: o pată, nu o linie' : 'Nicio linie nu a fost văzută aici';
      out.facts.push(elong < 1.6
        ? 'Detectorul caută „văi” de cerneală alungite (Hessiana, mai multe scări); aici cerneala e rotundă, deci nu dă puncte de linie.'
        : `Nu a apărut niciun punct de linie: trăsătura e fie prea groasă (peste grosimea maximă de ${r1(o.maxWidth * f)} px), fie prea scurtă ca să dea un răspuns de linie.`);
      if (elong >= 1.6 && wid * f > o.maxWidth * f * 0.8) out.hint = 'Mărește „Grosime maximă” în Setări.';
      nearEnd();
      return out;
    }
    if (nAlive) {
      out.kind = 'puncte';
      if (nUsed) {
        out.title = 'Punctele de aici au fost legate de o linie vecină';
        out.facts.push(`${nAlive} puncte de linie bune aici, ${nUsed} folosite într-un traseu. Traseul a devenit o linie care trece pe lângă punctul ăsta (de exemplu se oprește înaintea unui vârf gros sau e tăiată la un colț), iar bucata de aici n-a mai ieșit separat.`);
      } else {
        out.title = 'Puncte bune, dar nicio linie nu a pornit de aici';
        out.facts.push(`${nAlive} puncte de linie, dar niciunul destul de puternic ca să pornească o linie: cel mai apropiat de prag are ~${pc(bestS / 0.48)} contrast, pragul lui de pornire (cu zgomotul imaginii) e ~${pc(bestSeed / 0.48)}.`);
        out.hint = 'Scade „Contrast minim” în Setări.';
      }
      nearEnd();
      return out;
    }
    const top = Object.keys(why).sort((a, b) => why[b] - why[a])[0];
    out.kind = 'puncte';
    const kt = KILL_TXT[top] || ['Punctele de aici au fost aruncate', ''];
    out.title = kt[0];
    if (+top === 3) {
      const cMin = Math.max(0.6 * o.contrast, 2.5 * ((det && det.noise) || 0));
      out.facts.push(`Contrastul cernelii măsurat pe imaginea brută e ~${pc(cMax)}, sub minimul de ${pc(cMin)}.`);
      out.hint = 'Scade „Contrast minim” în Setări.';
    } else if (kt[1]) out.facts.push(kt[1]);
    out.facts.push(`${nAll} puncte de linie au apărut aici și toate au fost aruncate (${Object.entries(why).map(([k, v]) => `${v} × ${(KILL_TXT[k] || ['?'])[0].toLowerCase()}`).join(', ')}).`);
    nearEnd();
    return out;
  }

  // Intrare: { data: RGBA, width, height } (ImageData sau echivalent)
  function prepare(image, opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    let w = image.width, h = image.height;
    let gray = image.gray ? Float32Array.from(image.gray) : toGray(image.data, w, h);
    let f = 1, fx = 1, fy = 1;
    if (o.maxSize > 0 && Math.max(w, h) > o.maxSize) {
      f = Math.max(w, h) / o.maxSize;
      const W = Math.max(8, Math.round(w / f)), H = Math.max(8, Math.round(h / f));
      gray = resampleArea(gray, w, h, W, H);
      // factori separați pe orizontală și verticală (rotunjirea lui W și H îi face ușor diferiți)
      fx = w / W; fy = h / H; f = Math.sqrt(fx * fy); w = W; h = H;
    }
    return { gray, w, h, f, fx, fy, o };
  }

  // Setările în pixeli sunt în pixelii imaginii ORIGINALE (cei pe care îi vede utilizatorul).
  // Dacă imaginea e micșorată de f ori pentru lucru, se convertesc în pixeli de lucru.
  function toWorking(o, f) {
    if (f === 1) return o;
    const r = Object.assign({}, o);
    r.minWidth = Math.max(0.5, o.minWidth / f); r.maxWidth = Math.max(r.minWidth, o.maxWidth / f);
    r.maxGap = o.maxGap / f; r.minLength = o.minLength / f; r.straightTol = Math.max(0.2, o.straightTol / f);
    r.edgeSigma = Math.max(0.6, o.edgeSigma / f);
    return r;
  }

  const needModel = (o) => o.mode !== 'edges' && !o.innerDetail && (o.skeleton !== false || o.blobs !== false || o.rings !== false || !!o.peel);
  function mapBack(res, fx, fy) {
    if (fx === 1 && fy === 1) return res;
    const f = Math.sqrt(fx * fy); // mărimile fără direcție (grosime, abatere, rază)
    for (const B of res.blobs || []) {
      B.x = (B.x + 0.5) * fx - 0.5; B.y = (B.y + 0.5) * fy - 0.5; B.rx *= f; B.ry *= f; B.area *= fx * fy;
    }
    const X = (v) => (v + 0.5) * fx - 0.5, Y = (v) => (v + 0.5) * fy - 0.5;
    for (const L of res.lines) {
      L.points = L.points.map(([x, y]) => [X(x), Y(y)]);
      L.seg = { x1: X(L.seg.x1), y1: Y(L.seg.y1), x2: X(L.seg.x2), y2: Y(L.seg.y2) };
      L.thickness *= f; L.maxDev *= f; L.rms *= f; L.gapLength *= f;
      if (L.type === 'straight') {
        const g = L.seg;
        L.length = Math.hypot(g.x2 - g.x1, g.y2 - g.y1);
        L.angle = ((Math.atan2(-(g.y2 - g.y1), g.x2 - g.x1) / DEG) % 180 + 180) % 180;
      } else L.length = chainLen(L.points.map(([x, y]) => ({ x, y }))) + (L.closed ? Math.hypot(L.points[0][0] - L.points[L.points.length - 1][0], L.points[0][1] - L.points[L.points.length - 1][1]) : 0);
      if (L.circle) L.circle = { cx: X(L.circle.cx), cy: Y(L.circle.cy), r: L.circle.r * f, rms: L.circle.rms * f };
    }
    return res;
  }

  // Punctele unei drepte: abaterea față de dreaptă se netezește cu mediana pe o fereastră scurtă (câțiva
  // pixeli). O cocoașă locală (unde o bară sau o tijă taie linia și trage centrul lateral) dispare, iar o
  // curbură lentă și reală pe sute de pixeli (o pagină fotografiată ușor curbată) rămâne.
  function smoothStraight(L) {
    const p = L.points, n = p.length;
    if (n < 3 || !L.seg) return;
    const ox = L.seg.x1, oy = L.seg.y1, ll = Math.hypot(L.seg.x2 - ox, L.seg.y2 - oy);
    if (ll < 1e-6) return;
    const ux = (L.seg.x2 - ox) / ll, uy = (L.seg.y2 - oy) / ll;
    const t = p.map(([x, y]) => (x - ox) * ux + (y - oy) * uy), d = p.map(([x, y]) => -(x - ox) * uy + (y - oy) * ux);
    // fereastra: câțiva pixeli, dar cel puțin jumătate din linie (o dreaptă scurtă devine dreaptă de tot)
    const Wt = Math.min(30, Math.max(5, 2.5 * (L.thickness || 1), 0.5 * (L.length || 0))), win = [];
    L.points = p.map((_, k) => {
      win.length = 0;
      for (let j = k; j >= 0 && Math.abs(t[j] - t[k]) <= Wt; j--) win.push(d[j]);
      for (let j = k + 1; j < n && Math.abs(t[j] - t[k]) <= Wt; j++) win.push(d[j]);
      const dm = median(win);
      return [ox + t[k] * ux - dm * uy, oy + t[k] * uy + dm * ux];
    });
  }

  function finalize(res, f) {
    res.blobs = res.blobs || [];
    // punct (de prelungire, de repetiție, bila unei pauze) sau pată (cap de notă): după mărime, față de capetele
    // de notă din aceeași imagine (dacă sunt), altfel absolut
    const big = res.blobs.filter((B) => B.area > 40).map((B) => B.area), ref = big.length >= 3 ? 0.45 * median(big) : 30;
    res.blobs.forEach((B, i) => {
      B.id = i + 1;
      B.kind = B.area < ref && B.rx <= 1.6 * B.ry ? 'punct' : 'pata'; // (punctele mici pot fi puțin ovale: bilele unei pauze)
      for (const k of ['x', 'y', 'area', 'rx', 'ry', 'angle', 'contrast']) B[k] = Math.round(B[k] * 1000) / 1000;
    });
    res.lines.forEach((L, i) => {
      L.id = i + 1;
      if (L.type === 'straight') smoothStraight(L);
      const r3 = (v) => Math.round(v * 1000) / 1000;
      L.points = L.points.map(([x, y]) => [r3(x), r3(y)]);
      L.seg = { x1: r3(L.seg.x1), y1: r3(L.seg.y1), x2: r3(L.seg.x2), y2: r3(L.seg.y2) };
      ['length', 'angle', 'thickness', 'contrast', 'maxDev', 'rms', 'gapLength'].forEach((k) => { L[k] = r3(L[k]); });
    });
    return res;
  }

  // Etapele de după găsirea punctelor (aceleași pentru detect() și pentru sesiune). `store` ține minte între
  // rulări ce depinde doar de imagine (modelul cernelii, scheletul subțiat), ca sliderele de grupare să fie rapide.
  function laterStages(gray, w, h, det, o, store, progress) {
    progress && progress('urmărire și grupare', 0.85);
    const res = groupStage(gray, w, h, det, o);
    let model = null;
    if (needModel(o)) {
      if (store && store.model !== undefined) model = store.model;
      else { model = inkModel(gray, w, h, det.noise, det.pol); if (store) store.model = model; }
    }
    progress && progress('a doua trecere', 0.93);
    const pp = peelPass(gray, w, h, res.lines, o, det.noise, model);
    res.lines = res.lines.concat(pp.extra);
    progress && progress('schelet', 0.96);
    const sk = skeletonPass(gray, w, h, res.lines, o, det.noise, det.pol, model, store);
    res.lines = res.lines.filter((L) => !sk.drop.has(L)).concat(sk.add).sort((a, b) => b.length - a.length);
    const bp = blobPass(gray, w, h, res.lines, o, model);
    res.blobs = bp.blobs; res.lines = res.lines.filter((L) => !bp.drop.has(L)).concat(bp.add || []).sort((a, b) => b.length - a.length);
    // pe imaginea decojită doar dacă a doua trecere chiar a șters ceva (altfel e aceeași imagine)
    const rp = ringPass(gray, w, h, res.lines, res.blobs, o, model, pp.any ? pp.res : null);
    res.lines = res.lines.filter((L) => !rp.drop.has(L)).concat(rp.add).sort((a, b) => b.length - a.length);
    if (rp.dropBlobs && rp.dropBlobs.size) res.blobs = res.blobs.filter((B) => !rp.dropBlobs.has(B));
    if (model && o.blobs !== false) res.blobs = (res.blobs || []).concat(dotPass(res, model));
    res.coveragePct = coverageOf(res, model);
    return { res, model, sk };
  }

  // Cât din cerneală explicăm: procentul pixelilor de cerneală ai modelului aflați pe corpul unei linii
  // (fără goluri) sau într-o pată
  function coverageOf(res, model) {
    if (!model) return null;
    const { W, H, m } = model, cov = coverMask(res, model);
    let ink = 0, got = 0;
    for (let i = 0; i < W * H; i++) if (m[i]) { ink++; if (cov[i]) got++; }
    return ink ? Math.round(1000 * got / ink) / 10 : null;
  }
  // pixelii (în grila modelului, cu margine de 1) acoperiți de corpul unei linii sau de o pată
  function coverMask(res, model) {
    const { W, H } = model, cov = new Uint8Array(W * H);
    for (const L of res.lines) {
      const p = L.points, r = Math.max(1, L.thickness || 1) / 2 + 0.75;
      for (let k = 1; k < p.length; k++) {
        if (L.gapFlags && L.gapFlags[k]) continue;
        const [ax, ay] = p[k - 1], [bx, by] = p[k];
        const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r)), x1 = Math.min(W - 3, Math.ceil(Math.max(ax, bx) + r));
        const y0 = Math.max(0, Math.floor(Math.min(ay, by) - r)), y1 = Math.min(H - 3, Math.ceil(Math.max(ay, by) + r));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (distToSeg(x, y, ax, ay, bx, by) <= r) cov[(y + 1) * W + x + 1] = 1;
      }
      if (L.closed && p.length > 2) { // segmentul care închide bucla
        const [ax, ay] = p[p.length - 1], [bx, by] = p[0];
        for (let y = Math.max(0, Math.floor(Math.min(ay, by) - r)); y <= Math.min(H - 3, Math.ceil(Math.max(ay, by) + r)); y++)
          for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - r)); x <= Math.min(W - 3, Math.ceil(Math.max(ax, bx) + r)); x++) if (distToSeg(x, y, ax, ay, bx, by) <= r) cov[(y + 1) * W + x + 1] = 1;
      }
    }
    for (const B of res.blobs || []) {
      const th = -B.angle * DEG, c = Math.cos(th), s2 = Math.sin(th), R = Math.max(B.rx, B.ry) + 1;
      for (let y = Math.max(0, Math.floor(B.y - R)); y <= Math.min(H - 3, Math.ceil(B.y + R)); y++)
        for (let x = Math.max(0, Math.floor(B.x - R)); x <= Math.min(W - 3, Math.ceil(B.x + R)); x++) {
          const dx = x - B.x, dy = y - B.y, u = dx * c + dy * s2, v = -dx * s2 + dy * c;
          if ((u / (B.rx + 0.75)) ** 2 + (v / (B.ry + 0.75)) ** 2 <= 1) cov[(y + 1) * W + x + 1] = 1;
        }
    }
    return cov;
  }

  // ------------------------------------------------------------------
  // 13c. PUNCTE LIPITE: un punct mic și rotund care atinge altceva (punctul de prelungire lipit de capul
  //      notei și de tijă) nu e nici pată izolată, nici destul de gros ca să aibă nucleul lui. După ce s-au găsit
  //      toate liniile, petele și inelele, din cerneala rămasă neexplicată se iau bucățile mici, rotunde și pline,
  //      mărginite mai ales de hârtie (nu o fâșie rămasă pe marginea unui cap).
  // ------------------------------------------------------------------
  function dotPass(res, model) {
    if (!model) return [];
    const { W, H, m, inkAt } = model, out = [];
    const NB8 = [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1];
    const cov = coverMask(res, model), seen = new Uint8Array(W * H), dashed = res.lines.filter((L) => L.gaps > 0);
    for (let i0 = W + 1; i0 < W * (H - 1); i0++) {
      if (!m[i0] || cov[i0] || seen[i0]) continue;
      const comp = [i0], st = [i0]; seen[i0] = 1;
      while (st.length) { const a = st.pop(); for (const d of NB8) { const b = a + d; if (m[b] && !cov[b] && !seen[b]) { seen[b] = 1; comp.push(b); st.push(b); } } }
      if (comp.length < 5 || comp.length > 40) continue;
      // marginea: cât din ea e hârtie (un punct lipit atinge altceva doar pe o mică parte)
      const inC = new Set(comp); let paper = 0, edge = 0;
      for (const a of comp) for (const d of [-W, 1, W, -1]) { const b = a + d; if (inC.has(b)) continue; edge++; if (!m[b]) paper++; }
      if (paper < 0.6 * edge) continue;
      // fără bucățile subțiri prinse de el (capătul tijei de care e lipit): miezul gros cu marginea lui
      const core = comp.filter((a) => model.dt[a] >= 1.4);
      if (core.length < 2) continue;
      const body = new Set(core);
      for (const a of core) for (const d of NB8) if (inC.has(a + d)) body.add(a + d);
      const px = [];
      for (const a of body) { const x = (a % W) - 1, y = ((a / W) | 0) - 1, v = inkAt(x, y); if (v > 0) px.push(x, y, v); }
      const bl = ellipseOf(px, 1.5, 0.6, model.dark);
      if (!bl || bl.area < 5 || Math.max(bl.rx, bl.ry) > 3.5 || bl.contrast < 0.8) continue;
      if ((res.blobs || []).some((B) => Math.hypot(B.x - bl.x, B.y - bl.y) < Math.max(B.rx, B.ry))) continue;
      // o bulină pe care o linie punctată sau întreruptă o traversează (prin golurile ei) e a liniei
      if (dashed.some((L) => { const p = L.points; for (let k = 1; k < p.length; k++) if (distToSeg(bl.x, bl.y, p[k - 1][0], p[k - 1][1], p[k][0], p[k][1]) <= Math.max(bl.rx, bl.ry) + 0.5) return true; return false; })) continue;
      out.push(bl);
    }
    return out;
  }
  // elipsa echivalentă a unei bucăți de cerneală (x, y, v)… ; null dacă e alungită sau goală pe dinăuntru
  function ellipseOf(px, maxAsp, minFill, dark) {
    let A = 0, mx = 0, my = 0, top = 0;
    for (let k = 0; k < px.length; k += 3) { const v = px[k + 2]; A += v; mx += v * px[k]; my += v * px[k + 1]; if (v > top) top = v; }
    if (A < 2.5) return null;
    mx /= A; my /= A;
    let sxx = 0, syy = 0, sxy = 0;
    for (let k = 0; k < px.length; k += 3) { const dx = px[k] - mx, dy = px[k + 1] - my, v = px[k + 2]; sxx += v * dx * dx; syy += v * dy * dy; sxy += v * dx * dy; }
    sxx /= A; syy /= A; sxy /= A;
    const tr = sxx + syy, q = Math.sqrt(Math.max(0, (sxx - syy) * (sxx - syy) / 4 + sxy * sxy));
    const l1 = tr / 2 + q, l2 = Math.max(0, tr / 2 - q), th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    if (l1 > maxAsp * maxAsp * Math.max(l2, 0.25)) return null;
    const rx = 2 * Math.sqrt(Math.max(0, l1 - 1 / 12)), ry = 2 * Math.sqrt(Math.max(0, l2 - 1 / 12));
    if (A < minFill * Math.PI * Math.max(0.5, rx) * Math.max(0.5, ry)) return null;
    return { x: mx, y: my, area: A, rx, ry, angle: ((Math.atan2(-Math.sin(th), Math.cos(th)) / DEG) % 180 + 180) % 180, contrast: top, polarity: dark ? 'dark' : 'light' };
  }

  function statsOf(image, w, h, prep, o, det, res, t0, t1, t2) {
    return {
      width: image.width, height: image.height, processedWidth: w, processedHeight: h, scale: prep.f, scaleX: prep.fx, scaleY: prep.fy,
      polarity: o.mode === 'edges' ? 'edge' : det.pol === 1 ? 'dark' : det.pol === -1 ? 'light' : 'both',
      scales: det.scales, rawPoints: det.rawPoints, points: det.alivePoints, noise: det.noise,
      chains: res.chains, tokens: res.tokens, blobs: res.blobs.length, coveragePct: res.coveragePct,
      msDetect: t1 - t0, msGroup: t2 - t1,
    };
  }

  // API simplu, totul într-un singur apel
  function detect(image, opts, progress) {
    const t0 = Date.now();
    const prep = prepare(image, opts), { gray, w, h, f, o: o0 } = prep;
    Object.assign(o0, thresholds(o0));
    const o = toWorking(o0, f);
    const det = detectStage(gray, w, h, o, progress);
    const t1 = Date.now();
    const { res } = laterStages(gray, w, h, det, o, null, progress);
    const cov = res.coveragePct;
    delete res.rejected; delete res.usedPts; delete res.coveragePct;
    const t2 = Date.now();
    mapBack(res, prep.fx, prep.fy);
    finalize(res, f);
    res.stats = statsOf(image, w, h, prep, o, det, Object.assign({}, res, { coveragePct: cov }), t0, t1, t2);
    return res;
  }

  // Varianta cu memorie: re-folosește punctele (și modelul cernelii, scheletul) dacă s-au schimbat doar setări
  // de grupare.
  function makeSession() {
    let cache = null, last = null;
    run.explain = (x, y) => (last ? explainAt(last, x, y) : null);
    return run;
    function run(image, imageKey, opts, progress) {
      const t0 = Date.now();
      const o = Object.assign({}, DEFAULTS, opts || {});
      Object.assign(o, thresholds(o));
      const dkey = JSON.stringify([imageKey, o.mode, o.polarity, o.minWidth, o.maxWidth, o.contrast, o.edgeSigma, o.maxSize, o.autoNoise, o.innerDetail]);
      if (!cache || cache.key !== dkey) {
        const prep = prepare(image, o);
        const det = detectStage(prep.gray, prep.w, prep.h, toWorking(o, prep.f), progress);
        cache = { key: dkey, prep, det };
      }
      const t1 = Date.now();
      const prep = cache.prep, { gray, w, h, f } = prep;
      const ow = toWorking(o, f);
      ow.logRejects = true;
      const { res, model, sk } = laterStages(gray, w, h, cache.det, ow, cache, progress);
      const t2 = Date.now();
      const cov = res.coveragePct;
      mapBack(res, prep.fx, prep.fy);
      finalize(res, f);
      // ce trebuie pentru „de ce nu e linie aici?” rămâne aici (nu pleacă spre pagină)
      last = { gray, w, h, f, fx: prep.fx, fy: prep.fy, o: ow, det: cache.det, res, model, rejected: res.rejected, usedPts: res.usedPts, skRejected: sk.rejected };
      delete res.rejected; delete res.usedPts; delete res.coveragePct;
      res.stats = statsOf(image, w, h, prep, o, cache.det, Object.assign({}, res, { coveragePct: cov }), t0, t1, t2);
      return res;
    }
  }

  return { DEFAULTS, detect, makeSession, toGray, resampleArea, makeKernels, scaleList };
}

if (typeof self !== 'undefined') self.LineDetectorFactory = LineDetectorFactory;
if (typeof module !== 'undefined' && module.exports) module.exports = LineDetectorFactory;
