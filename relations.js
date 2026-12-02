/* ===========================================================================
   bete-search · relations.js — STRATUL 3 (relații muzicale)
   ---------------------------------------------------------------------------
   Primește, STRICT PENTRU CITIRE, rezultatul lui lines.js (liniile) și
   contextul pregătit de inspect.js (prepare: mase, inspectAlong, inspectEnd,
   inspectRegion) și construiește GRAFUL DE RELAȚII al unei partituri,
   ancorat pe tije:
     • portative: 5 linii lungi, subțiri, paralele și echidistante;
     • tije ↔ capete de notă (inspectAlong / inspectEnd), cu secunde lipite;
     • grinzi ↔ tije (grupuri, numărul de grinzi suprapuse la fiecare tijă);
     • alterații (diez, becar, bemol) → cap de notă → tijă; armura.
   lines.js și inspect.js rămân oarbe la muzică: tot ce știe despre muzică e aici.

   INVARIANȚĂ la rotație și la scară: întâi se deduce sistemul local al
   portativului din date — direcția thetaStaff și pasul S (distanța dintre două
   linii vecine) — apoi ORICE unghi se măsoară față de thetaStaff și ORICE
   distanță sau grosime în multipli de S. Nu există pixeli ficși și nici
   „orizontal / vertical”: sensul portativului (încotro e „dreapta”, adică
   timpul) se alege din conținut — alterațiile stau la STÂNGA capetelor de notă.
   =========================================================================== */
function RelationsFactory() {
  'use strict';
  const DEG = Math.PI / 180;

  const DEFAULTS = {
    rowAngle: 3,          // ° — bucățile unui rând de portativ sunt paralele cu direcția dominantă (± atât)
    staffEq: 0.2,         // cei 4 pași dintre cele 5 linii: fiecare în ± 20% din mediana lor
    staffCover: 0.6,      // fiecare linie acoperă cel puțin 60% din lungimea celei mai lungi din portativ
    staffMinLen: 8,       // un portativ e lung de cel puțin 8 S
    stemAngle: 10,        // ° — tija e perpendiculară pe portativ (± atât)
    stemLen: [1.8, 6],    // lungimea tijei, în S
    stemThick: 0.35,      // grosimea tijei ≤ atât × S
    headMinor: [0.45, 1.5], // capul de notă: axa mică (diametrul), în S
    headMajor: [0.7, 2.3],  // … axa mare, în S
    headArea: [0.2, 2.8],   // … aria, în S²
    headReach: 0.35,      // capul atinge tija: la ≤ atât × S de ea (inspectAlong dă distanța de contact)
    beamThick: 0.25,      // grinda: grosime ≥ atât × S …
    beamVsStem: 2,        // … și ≥ atât × grosimea tipică a tijelor
    beamAngle: 35,        // ° — grinda e cel mult atât de înclinată față de portativ
    beamReach: 0.6,       // capătul liber al tijei atinge grinda: la ≤ atât × S de banda ei (tija se poate rupe la joncțiune)
    barReach: 0.35,       // bara de măsură: capetele la ≤ atât × S de liniile de margine ale portativului
    accTol: 0.4,          // alterația și capul ei: aceeași înălțime v (± atât × S)
    accReach: 4,          // capul e la dreapta alterației, la cel mult atâția S
    keyZone: 12,          // armura: în primii atâția S ai portativului, înaintea primului cap de notă
    headZone: 6,          // un cap de notă stă la cel mult atâția S de linia din mijloc a portativului (linii suplimentare)
    clefZone: 3,          // primii atâția S ai portativului sunt ai cheii: acolo nu sunt note
  };

  // ------------------------------------------------------------------
  // geometrie mică
  // ------------------------------------------------------------------
  const median = (a) => { if (!a.length) return 0; const s = a.slice().sort((p, q) => p - q), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const endsOf = (L) => {
    if (L.type === 'straight' && L.seg) return [[L.seg.x1, L.seg.y1], [L.seg.x2, L.seg.y2]];
    const p = L.points || []; return p.length ? [p[0], p[p.length - 1]] : null;
  };
  // unghiul axial al unei linii (0…π), din capete
  const axial = (L) => { const e = endsOf(L); if (!e) return null; const a = Math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]); return ((a % Math.PI) + Math.PI) % Math.PI; };
  const angDiff = (a, b) => { let d = Math.abs(a - b) % Math.PI; return d > Math.PI / 2 ? Math.PI - d : d; }; // între două direcții axiale
  const distToSeg = (x, y, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
    return Math.hypot(x - ax - t * dx, y - ay - t * dy);
  };
  // reuniunea unor intervale [a, b]: lungimea acoperită
  const unionLen = (iv) => {
    const s = iv.slice().sort((p, q) => p[0] - q[0]); let tot = 0, a = -Infinity, b = -Infinity;
    for (const [p, q] of s) { if (p > b) { if (b > a) tot += b - a; a = p; b = q; } else if (q > b) b = q; }
    if (b > a) tot += b - a; return tot;
  };

  // ------------------------------------------------------------------
  // 1. SISTEMUL PORTATIVULUI
  // Direcția dominantă: histogramă axială a liniilor drepte, ponderată cu lungimea² (liniile de portativ, cele mai
  // lungi dintre toate, domină; tijele, multe dar scurte, nu). Apoi rânduri: bucățile paralele cu direcția, grupate
  // după distanța perpendiculară; apoi portative: câte 5 rânduri lungi, subțiri, echidistante (pasul S).
  // ------------------------------------------------------------------
  function dominantDirection(lines) {
    const B = 720, hist = new Float64Array(B);
    for (const L of lines) {
      if (L.type !== 'straight' || L.closed) continue;
      const a = axial(L); if (a === null) continue;
      hist[Math.floor(a / Math.PI * B) % B] += (L.length || 0) ** 2;
    }
    const sm = new Float64Array(B); // netezire circulară (± 1°)
    for (let i = 0; i < B; i++) for (let k = -4; k <= 4; k++) sm[i] += hist[(i + k + B) % B] * (5 - Math.abs(k));
    let bi = 0; for (let i = 1; i < B; i++) if (sm[i] > sm[bi]) bi = i;
    // rafinare: media (pe unghiul dublat) a liniilor din ± 1.5° de vârf
    const a0 = (bi + 0.5) / B * Math.PI; let sx = 0, sy = 0;
    for (const L of lines) {
      if (L.type !== 'straight' || L.closed) continue;
      const a = axial(L); if (a === null || angDiff(a, a0) > 1.5 * DEG) continue;
      const wgt = (L.length || 0) ** 2; sx += wgt * Math.cos(2 * a); sy += wgt * Math.sin(2 * a);
    }
    return sx || sy ? (((Math.atan2(sy, sx) / 2) % Math.PI) + Math.PI) % Math.PI : a0;
  }

  function findStaves(lines, th, o) {
    const d = [Math.cos(th), Math.sin(th)], n = [-d[1], d[0]];
    const U = (p) => p[0] * d[0] + p[1] * d[1], V = (p) => p[0] * n[0] + p[1] * n[1];
    // bucățile paralele cu direcția portativului
    const pieces = [];
    for (const L of lines) {
      if (L.type !== 'straight' || L.closed || !(L.thickness > 0)) continue;
      const a = axial(L); if (a === null || angDiff(a, th) > o.rowAngle * DEG) continue;
      const [p, q] = endsOf(L), u1 = U(p), u2 = U(q);
      pieces.push({ id: L.id, u0: Math.min(u1, u2), u1: Math.max(u1, u2), v: (V(p) + V(q)) / 2, vA: u1 < u2 ? V(p) : V(q), vB: u1 < u2 ? V(q) : V(p), t: L.thickness, len: Math.abs(u2 - u1) });
    }
    pieces.sort((a, b) => a.v - b.v);
    // rânduri: bucăți la aceeași distanță perpendiculară (cât grosimea celei mai subțiri, cel puțin un eșantion: o
    // bucată groasă de grindă de lângă o linie nu lărgește toleranța și nu leagă rândul de cel vecin)
    const rows = [];
    for (const P of pieces) {
      const R = rows.length ? rows[rows.length - 1] : null;
      if (R && P.v - R.vLast <= Math.max(1, 0.75 * Math.min(P.t, R.tMin))) { R.ps.push(P); R.vLast = P.v; R.tMin = Math.min(R.tMin, P.t); }
      else rows.push({ ps: [P], vLast: P.v, tMin: P.t });
    }
    // grosimea rândului: mediana ponderată cu lungimea; dreapta și acoperirea lui: doar din bucățile de grosimea lui
    // (cioturile groase de grindă care îl ating nu-l mută și nu-l lungesc)
    const wMedian = (ps) => { const s = ps.slice().sort((p, q) => p.t - q.t), tot = s.reduce((a, P) => a + P.len, 0); let acc = 0; for (const P of s) { acc += P.len; if (acc >= tot / 2) return P.t; } return s.length ? s[s.length - 1].t : 0; };
    const rowInfo = rows.map((R0) => {
      const tRow = wMedian(R0.ps), R = { ps: R0.ps.filter((P) => P.t <= 2 * tRow) };
      const wsum = R.ps.reduce((s, P) => s + P.len, 0) || 1;
      // dreapta rândului, v = a + b·u, prin capetele bucăților (ponderate cu lungimea)
      let su = 0, sv = 0, suu = 0, suv = 0, sw = 0;
      for (const P of R.ps) for (const [u, v] of [[P.u0, P.vA], [P.u1, P.vB]]) { const w = P.len + 1e-6; su += w * u; sv += w * v; suu += w * u * u; suv += w * u * v; sw += w; }
      const den = sw * suu - su * su, b = Math.abs(den) > 1e-9 ? (sw * suv - su * sv) / den : 0, a = (sv - b * su) / sw;
      return {
        ids: R.ps.map((P) => P.id), v: R.ps.reduce((s, P) => s + P.v * P.len, 0) / wsum, a, b,
        t: tRow, cover: unionLen(R.ps.map((P) => [P.u0, P.u1])),
        u0: Math.min(...R.ps.map((P) => P.u0)), u1: Math.max(...R.ps.map((P) => P.u1)),
      };
    }).sort((p, q) => p.v - q.v);
    const overlap = (A, B) => Math.max(0, Math.min(A.u1, B.u1) - Math.max(A.u0, B.u0)) / Math.max(1e-9, Math.min(A.u1 - A.u0, B.u1 - B.u0));
    const similar = (A, B) => overlap(A, B) >= 0.5 && Math.min(A.cover, B.cover) >= o.staffCover * Math.max(A.cover, B.cover) && Math.max(A.t, B.t) <= 2.5 * Math.min(A.t, B.t) + 1;
    const used = new Set(), staves = [];
    for (let i = 0; i < rowInfo.length; i++) {
      if (used.has(i)) continue;
      const A = rowInfo[i];
      // al doilea rând: primul rând de sub A, asemănător (lungime, grosime, aceeași porțiune de portativ)
      let j = -1;
      for (let k = i + 1; k < rowInfo.length; k++) { if (used.has(k)) continue; if (similar(A, rowInfo[k])) { j = k; break; } }
      if (j < 0) continue;
      const g = rowInfo[j].v - A.v, pick = [i, j];
      for (let m = 2; m < 5; m++) { // următoarele trei, la pasul g
        const want = A.v + m * g; let best = -1, bd = o.staffEq * g;
        for (let k = pick[pick.length - 1] + 1; k < rowInfo.length && rowInfo[k].v <= want + bd; k++) {
          if (used.has(k) || !similar(A, rowInfo[k])) continue;
          const dd = Math.abs(rowInfo[k].v - want); if (dd <= bd) { bd = dd; best = k; }
        }
        if (best < 0) break;
        pick.push(best);
      }
      if (pick.length < 5) continue;
      const R5 = pick.map((k) => rowInfo[k]), gaps = [1, 2, 3, 4].map((k) => R5[k].v - R5[k - 1].v), S = median(gaps);
      if (gaps.some((x) => Math.abs(x - S) > o.staffEq * S)) continue;
      const tMax = Math.max(...R5.map((R) => R.t)), cMax = Math.max(...R5.map((R) => R.cover));
      if (S < 3 * tMax || R5.some((R) => R.cover < o.staffCover * cMax) || cMax < o.staffMinLen * S) continue;
      pick.forEach((k) => used.add(k));
      staves.push({
        rows: R5.map((R) => ({ a: R.a, b: R.b, ids: R.ids, t: R.t })), S, thickness: median(R5.map((R) => R.t)),
        // (începutul și sfârșitul: mediana celor 5 linii — o bucată rătăcită pe un rând nu le mută)
        U0: median(R5.map((R) => R.u0)), U1: median(R5.map((R) => R.u1)),
        slope: median(R5.map((R) => R.b)),
      });
    }
    return staves;
  }

  // Coordonatele de portativ ale unui punct (în sistemul provizoriu: d, n). pos: 0 = linia din mijloc, ±2 = liniile
  // de margine, în S — interpolat între cele 5 linii la locul punctului (portativul poate fi ușor neuniform sau curbat).
  function staffPosProv(St, U, V) {
    const r = St.rows.map((R) => R.a + R.b * U);
    if (V <= r[0]) return -2 - (r[0] - V) / Math.max(1e-9, r[1] - r[0]);
    if (V >= r[4]) return 2 + (V - r[4]) / Math.max(1e-9, r[4] - r[3]);
    for (let k = 0; k < 4; k++) if (V <= r[k + 1]) return k - 2 + (V - r[k]) / Math.max(1e-9, r[k + 1] - r[k]);
    return 2;
  }
  // proiecția în coordonate de portativ: { staff, u, v } — u de-a lungul portativului (de la începutul lui, spre
  // „dreapta” = sensul timpului), v perpendicular („în jos” = spre notele mai joase), ambele în S
  function makeProjector(frame, staves) {
    const { d, n, sign } = frame;
    const local = (St, x, y) => {
      const U = x * d[0] + y * d[1], V = x * n[0] + y * n[1], pv = staffPosProv(St, U, V);
      return { u: sign > 0 ? (U - St.U0) / St.S : (St.U1 - U) / St.S, v: sign * pv, U, V };
    };
    const at = (x, y, staffId) => {
      if (staffId !== undefined && staffId !== null) { const St = staves[staffId]; if (!St) return null; const q = local(St, x, y); return { staff: staffId, u: q.u, v: q.v }; }
      let best = null;
      staves.forEach((St, k) => {
        const q = local(St, x, y), out = Math.max(0, St.U0 - 2 * St.S - q.U, q.U - St.U1 - 2 * St.S) / St.S;
        const score = Math.abs(q.v) + 4 * out;
        if (!best || score < best.score) best = { staff: k, u: q.u, v: q.v, score };
      });
      return best ? { staff: best.staff, u: best.u, v: best.v } : null;
    };
    return at;
  }

  // forma unei mase (din inspect.js): semiaxele (a ≥ b), direcția axei mari în imagine (axial, 0…π), centrul
  function shapeOf(M) {
    const E = M.ellipse || (M.moments ? { cx: M.x, cy: M.y, a: M.moments.a, b: M.moments.b, angle: M.moments.angle } : null);
    if (!E) return null;
    let a = E.a, b = E.b, ax = -E.angle * DEG; // inspect.js: grade cu y în sus
    if (b > a) { const t = a; a = b; b = t; ax += Math.PI / 2; }
    return { cx: E.cx, cy: E.cy, a, b, axis: ((ax % Math.PI) + Math.PI) % Math.PI };
  }

  // ------------------------------------------------------------------
  // GRAFUL
  // result: ieșirea lui lines.js; P: inspect.js prepare(image, result) — ambele doar citite.
  // ------------------------------------------------------------------
  function build(result, P, opts) {
    const t0 = Date.now(), o = Object.assign({}, DEFAULTS, opts || {});
    const lines = (result && result.lines) || [], byId = new Map(lines.map((L) => [L.id, L]));
    const th = dominantDirection(lines), staves = findStaves(lines, th, o);
    const empty = { frame: { theta: th / DEG, thetaStaff: null, S: null, sign: 1, orientation: 'nedeterminată' }, staves: [], stems: [], heads: [], beams: [], accidentals: [], barlines: [], beamGroups: [], links: { headStem: [], beamStem: [], accidentalHead: [] }, stats: { ms: Date.now() - t0 } };
    if (!staves.length) return empty;
    const d0 = [Math.cos(th), Math.sin(th)], n0 = [-d0[1], d0[0]];
    const Ucoord = (x, y) => x * d0[0] + y * d0[1], Vcoord = (x, y) => x * n0[0] + y * n0[1];
    const staffRow = new Set(); staves.forEach((St) => St.rows.forEach((R) => R.ids.forEach((id) => staffRow.add(id))));
    // portativul unui punct, în sistemul provizoriu (semn +1): cel mai apropiat (|pos| minim, în dreptul lui)
    const provAt = (x, y) => {
      const U = Ucoord(x, y), V = Vcoord(x, y); let best = null;
      staves.forEach((St, k) => {
        const pv = staffPosProv(St, U, V), out = Math.max(0, St.U0 - 2 * St.S - U, U - St.U1 - 2 * St.S) / St.S, score = Math.abs(pv) + 4 * out;
        if (!best || score < best.score) best = { k, St, U, V, pv, score };
      });
      return best;
    };
    const masses = P && P.masses ? P.masses() : [];
    const S0 = median(staves.map((St) => St.S));

    // --- liniile perpendiculare pe portativ, subțiri ---
    const perpLines = [], perpPieces = [];
    for (const L of lines) {
      if (L.closed || staffRow.has(L.id) || !(L.length > 0)) continue;
      const e = endsOf(L); if (!e) continue;
      // (o bucată scurtă are direcția măsurată cu zgomot: toleranță dublă; linia întreagă e verificată după lipire)
      const a = axial(L); if (angDiff(a, th + Math.PI / 2) > (L.length < 1.5 * S0 ? 2 : 1) * o.stemAngle * DEG) continue;
      if (L.type !== 'straight') { // o curbă aproape dreaptă (tijă ușor îndoită la scanare) trece; una curbată, nu
        const [p, q] = e; let dev = 0; for (const r of L.points) dev = Math.max(dev, distToSeg(r[0], r[1], p[0], p[1], q[0], q[1]));
        if (dev > 0.25 * S0) continue;
      }
      const mid = [(e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2], pa = provAt(mid[0], mid[1]), S = pa.St.S;
      if (L.thickness > o.stemThick * S || L.length < 0.5 * S) continue;
      const pe = e.map((p) => ({ x: p[0], y: p[1], U: Ucoord(p[0], p[1]), V: Vcoord(p[0], p[1]) })).sort((p, q) => p.V - q.V);
      perpPieces.push({ L, staff: pa.k, S, pe, U: (pe[0].U + pe[1].U) / 2, V0: pe[0].V, V1: pe[1].V });
    }
    // bucățile coliniare ale aceleiași linii, despărțite de un gol mic (o linie care o traversează — de portativ, de
    // grindă — o poate rupe la extracție): o singură linie, cu toate bucățile ei
    perpPieces.sort((p, q) => p.staff - q.staff || p.V0 - q.V0);
    const par = perpPieces.map((_, i) => i), root = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    for (let i = 0; i < perpPieces.length; i++) for (let j = i + 1; j < perpPieces.length; j++) {
      const A = perpPieces[i], B = perpPieces[j]; if (B.staff !== A.staff) break;
      const S = A.S, gap = B.V0 - A.V1;
      if (gap > 0.45 * S) continue;
      // (grosimea unei bucăți scurte e măsurată zgomotos: până la 2.5×)
      if (gap < -0.3 * S || Math.abs(B.U - A.U) > 0.25 * S || Math.max(A.L.thickness, B.L.thickness) > 2.5 * Math.min(A.L.thickness, B.L.thickness)) continue;
      par[root(j)] = root(i);
    }
    const chains = new Map(); perpPieces.forEach((P0, i) => { const r = root(i); if (!chains.has(r)) chains.set(r, []); chains.get(r).push(P0); });
    for (const ch of chains.values()) {
      const top = ch.reduce((a, b) => (b.V0 < a.V0 ? b : a)), bot = ch.reduce((a, b) => (b.V1 > a.V1 ? b : a)), main = ch.reduce((a, b) => (b.L.length > a.L.length ? b : a));
      const St = staves[main.staff], S = main.S, ends = [top.pe[0], bot.pe[1]].map((q) => Object.assign({}, q, { pv: staffPosProv(St, q.U, q.V) }));
      const length = Math.hypot(ends[1].x - ends[0].x, ends[1].y - ends[0].y);
      if (length < 1.2 * S) continue;
      const ca = ((Math.atan2(ends[1].y - ends[0].y, ends[1].x - ends[0].x) % Math.PI) + Math.PI) % Math.PI;
      if (angDiff(ca, th + Math.PI / 2) > o.stemAngle * DEG) continue;
      const L = ch.length === 1 ? main.L : { id: main.L.id, type: 'straight', thickness: median(ch.map((q) => q.L.thickness)), length };
      perpLines.push({ L, id: main.L.id, lineIds: ch.map((q) => q.L.id), staff: main.staff, S, ends, U: (ends[0].U + ends[1].U) / 2, V0: ends[0].V, V1: ends[1].V, len: length / S });
    }

    // --- elemente „bară” pentru alterații: linii scurte groase sau mase alungite, culcate față de portativ ---
    const barItems = [];
    for (const L of lines) {
      if (L.closed || staffRow.has(L.id) || !(L.length > 0)) continue;
      const a = axial(L); if (a === null || angDiff(a, th) > 50 * DEG) continue;
      const e = endsOf(L), mid = [(e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2], pa = provAt(mid[0], mid[1]);
      if (L.thickness < 0.15 * pa.St.S) continue;
      // (oricât de lungă: bara unui diez poate fi lipită de extractor de o altă bară groasă de alături)
      const pU = Ucoord(e[0][0], e[0][1]), pV = Vcoord(e[0][0], e[0][1]), qU = Ucoord(e[1][0], e[1][1]), qV = Vcoord(e[1][0], e[1][1]);
      barItems.push({ kind: 'linie', id: L.id, x: mid[0], y: mid[1], U: (pU + qU) / 2, V: (pV + qV) / 2, half: L.length / 2, axis: a, t: L.thickness, seg: [pU, pV, qU, qV] });
    }
    for (const M of masses) {
      // (barele becarului, scurte între cele două linii, sunt doar puțin alungite; dar sunt subțiri — un cap de notă nu e)
      const sh = shapeOf(M); if (!sh || angDiff(sh.axis, th) > 50 * DEG || sh.a < 1.2 * sh.b) continue;
      const pa = provAt(sh.cx, sh.cy); if (2 * sh.a > 2.2 * pa.St.S || 2 * sh.a < 0.5 * pa.St.S || 2 * sh.b > 0.6 * pa.St.S) continue;
      barItems.push({ kind: 'masă', id: M.id, x: sh.cx, y: sh.cy, U: Ucoord(sh.cx, sh.cy), V: Vcoord(sh.cx, sh.cy), half: sh.a, axis: sh.axis, t: 2 * sh.b });
    }

    // --- 4a. DIEZI și BECARI: două linii subțiri paralele, apropiate, + două bare care le leagă ---
    // Perechile se aleg GLOBAL, cele mai strânse întâi (o tijă de lângă un diez nu-i poate „fura” o linie).
    const accidentals = [], accLine = new Set();
    const byU = perpLines.filter((A) => A.len <= 4).sort((p, q) => p.U - q.U);
    const pairs = [];
    for (let i = 0; i < byU.length; i++) {
      const A = byU[i];
      for (let j = i + 1; j < byU.length && byU[j].U - A.U <= 0.9 * A.S; j++) {
        const B = byU[j]; if (B.staff !== A.staff) continue;
        const S = A.S, du = B.U - A.U; if (du < 0.25 * S) continue;
        // (la becar liniile sunt decalate: se suprapun doar pe înălțimea casetei, cam o treime din lungimea lor)
        const ov = Math.min(A.V1, B.V1) - Math.max(A.V0, B.V0), lmin = Math.min(A.V1 - A.V0, B.V1 - B.V0);
        if (ov < 0.3 * lmin) continue;
        // barele: trec peste amândouă liniile (o linie: își taie dreapta prin ambele, în înălțimea lor; o masă: centrul
        // între ele, întinderea până la ele) — fiecare cu înălțimea V la mijlocul diezului și întinderea pe U
        const v0 = Math.max(A.V0, B.V0) - 0.3 * S, v1 = Math.min(A.V1, B.V1) + 0.3 * S;
        const bars = [];
        for (const b of barItems) {
          if (b.seg) {
            const [pU, pV, qU, qV] = b.seg, dU = qU - pU; if (Math.abs(dU) < 1e-6) continue;
            const tol = 0.2 * S / Math.abs(dU), tA = (A.U - pU) / dU, tB = (B.U - pU) / dU;
            if (Math.min(tA, tB) < -tol || Math.max(tA, tB) > 1 + tol) continue;
            const VA = pV + tA * (qV - pV), VB = pV + tB * (qV - pV);
            if (VA < A.V0 - 0.3 * S || VA > A.V1 + 0.3 * S || VB < B.V0 - 0.3 * S || VB > B.V1 + 0.3 * S) continue;
            bars.push({ kind: b.kind, id: b.id, V: (VA + VB) / 2, lo: Math.min(pU, qU), hi: Math.max(pU, qU), half: b.half });
          } else {
            if (b.V < v0 || b.V > v1 || b.U <= A.U - 0.15 * S || b.U >= B.U + 0.15 * S) continue;
            const r = b.half * Math.abs(Math.cos(b.axis - th));
            bars.push({ kind: b.kind, id: b.id, V: b.V, lo: b.U - r, hi: b.U + r, half: b.half });
          }
        }
        // pe înălțimi distincte (o bară poate apărea și ca linie, și ca masă: se păstrează una)
        const lev = []; for (const b of bars.sort((p, q) => p.V - q.V)) { const last = lev[lev.length - 1]; if (last && b.V - last.V < 0.4 * S) { if (b.half > last.half) lev[lev.length - 1] = b; } else lev.push(b); }
        if (lev.length < 2) continue;
        // perechea de bare: la ~1 S una de alta (0.5–1.8 S), de preferat scurte (o linie lungă care trece peste ambele
        // linii — un legato, o grindă — nu e bara diezului)
        let pick = null;
        for (let i1 = 0; i1 < lev.length; i1++) for (let i2 = i1 + 1; i2 < lev.length; i2++) {
          const dv = (lev[i2].V - lev[i1].V) / S; if (dv < 0.5 || dv > 1.8) continue;
          const sc = Math.abs(dv - 1) + [lev[i1], lev[i2]].filter((b) => 2 * b.half > 2.2 * S).length * 0.5;
          if (!pick || sc < pick.sc) pick = { b1: lev[i1], b2: lev[i2], sc };
        }
        if (!pick) continue;
        const { b1, b2 } = pick;
        // fiecare bară ajunge la amândouă liniile
        const ext = [b1, b2].map((b) => [b.lo, b.hi]);
        if (!ext.every(([l, r]) => l <= A.U + 0.2 * S && r >= B.U - 0.2 * S)) continue;
        const cA = (A.V0 + A.V1) / 2, cB = (B.V0 + B.V1) / 2, off = Math.abs(cB - cA) / S;
        // diez: barele trec de linii de ambele părți; becar: barele se opresc la ele (o casetă închisă) și liniile sunt
        // decalate. (Barele decid: liniile pot ieși rupte în bucăți, cu capetele măsurate mai prost.)
        const over = ext.every(([l, r]) => l < A.U - 0.08 * S && r > B.U + 0.08 * S);
        const kind = over ? 'diez' : off >= 0.45 && off <= 1.6 ? 'becar' : off < 0.45 ? 'diez' : null;
        if (!kind) continue;
        pairs.push({ A, B, kind, b1, b2, du, score: pick.sc + du / S });
      }
    }
    pairs.sort((p, q) => p.score - q.score);
    for (const { A, B, kind, b1, b2 } of pairs) {
      if (accLine.has(A.id) || accLine.has(B.id)) continue;
      accLine.add(A.id); accLine.add(B.id); A.lineIds.concat(B.lineIds).forEach((id) => accLine.add(id));
      accidentals.push({ kind, lineIds: A.lineIds.concat(B.lineIds), bars: [b1, b2].map((b) => ({ kind: b.kind, id: b.id })), U: (A.U + B.U) / 2, V: (b1.V + b2.V) / 2, staff: A.staff, S: A.S });
    }

    // --- 2. CAPETE lipite de liniile perpendiculare (inspectAlong; la capetele fără nimic, sonde inspectRegion) ---
    const headShaped = (M, S) => {
      const sh = shapeOf(M); if (!sh) return null;
      const A = (M.area || 0) / (S * S), maj = 2 * sh.a / S, min = 2 * sh.b / S;
      if (A < o.headArea[0] || A > o.headArea[1] || maj < o.headMajor[0] || maj > o.headMajor[1] || min < o.headMinor[0] || min > o.headMinor[1] || maj > 2.2 * min) return null;
      return sh;
    };
    // burta unui bemol: mică, goală (sau cu centrul gol)
    const bulbShaped = (M, S) => {
      const sh = shapeOf(M); if (!sh || !(M.hollow || M.centerEmpty)) return null;
      const A = (M.area || 0) / (S * S); if (A < 0.12 || A > 0.9 || 2 * sh.a > 1.8 * S) return null;
      return sh;
    };
    // distanța de la conturul elipsei până la segmentul tijei
    const contactOf = (sh, A) => {
      const [p, q] = [A.ends[0], A.ends[1]], dx = q.x - p.x, dy = q.y - p.y, l2 = dx * dx + dy * dy;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((sh.cx - p.x) * dx + (sh.cy - p.y) * dy) / l2)) : 0;
      const fx = p.x + t * dx, fy = p.y + t * dy, dd = Math.hypot(sh.cx - fx, sh.cy - fy);
      if (dd < 1e-9) return -sh.b;
      const phi = Math.atan2(fy - sh.cy, fx - sh.cx) - sh.axis, r = sh.a * sh.b / Math.hypot(sh.b * Math.cos(phi), sh.a * Math.sin(phi));
      return dd - r;
    };
    // partea (în U provizoriu) pe care stă o masă față de tijă: din cât se întinde cerneala ei de fiecare parte
    const sideOf = (M, A) => {
      if (!M.bbox) return Math.sign(Ucoord(M.x, M.y) - A.U) || 1;
      const [x0, y0, x1, y1] = M.bbox, us = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => Ucoord(x, y) - A.U);
      return Math.max(...us) >= -Math.min(...us) ? 1 : -1;
    };
    const heads = [];
    const headAt = (x, y, S) => heads.find((Hh) => Math.hypot(Hh.x - x, Hh.y - y) <= 0.35 * S);
    const addHead = (M, sh, S, extra) => {
      let Hh = headAt(sh.cx, sh.cy, S);
      if (!Hh) {
        const g = masses.find((G) => Math.hypot(G.x - M.x, G.y - M.y) <= 0.4 * S && Math.abs((G.area || 0) - (M.area || 0)) <= 0.5 * (M.area || 1));
        Hh = { id: heads.length, x: sh.cx, y: sh.cy, a: sh.a, b: sh.b, axis: sh.axis, area: M.area, hollow: !!M.hollow, centerEmpty: !!M.centerEmpty, massId: g ? g.id : null, stems: [], split: false };
        Object.assign(Hh, extra || {});
        Hh.U = Ucoord(Hh.x, Hh.y);
        heads.push(Hh);
      }
      return Hh;
    };
    const cands = [], barlines = [];
    for (const A of perpLines) {
      if (accLine.has(A.id) || A.len < 1.5) continue;
      const S = A.S, Lz = A.L;
      if (A.len > o.stemLen[1]) { if (A.len > 6) barlines.push({ lineId: A.id, staff: A.staff, multi: true }); continue; }
      const pvs = A.ends.map((q) => q.pv).sort((x, y) => x - y);
      const spansStaff = Math.abs(pvs[0] + 2) <= o.barReach && Math.abs(pvs[1] - 2) <= o.barReach;
      const total = Math.hypot(A.ends[1].x - A.ends[0].x, A.ends[1].y - A.ends[0].y) || 1;
      const endOf = (sh) => { // capătul lângă care stă centrul (pe direcția tijei), cât de departe de el, și poziția s
        const ex = (A.ends[1].x - A.ends[0].x) / total, ey = (A.ends[1].y - A.ends[0].y) / total, s = (sh.cx - A.ends[0].x) * ex + (sh.cy - A.ends[0].y) * ey;
        return s <= total / 2 ? { e: 0, from: s, s } : { e: 1, from: total - s, s };
      };
      const found = [], bulbs = [];
      // (aceeași masă poate veni de două ori — din inspectAlong, tăiată de coridor, și întreagă din sondă: rămâne cea
      //  mai mare dintre cele acceptate)
      const put = (list, it) => {
        const k = list.findIndex((q) => Math.hypot(q.sh.cx - it.sh.cx, q.sh.cy - it.sh.cy) <= 0.45 * S);
        if (k < 0) list.push(it); else if ((it.M.area || 0) > (list[k].M.area || 0)) list[k] = it;
      };
      const consider = (M) => {
        const sh = shapeOf(M); if (!sh || contactOf(sh, A) > o.headReach * S) return;
        if (Math.abs(staffPosProv(staves[A.staff], Ucoord(sh.cx, sh.cy), Vcoord(sh.cx, sh.cy))) > o.headZone) return; // în dreptul portativului (titluri, versuri: nu)
        // un cap de notă stă la un capăt al tijei (near) — sau, într-un acord, de-a lungul ei (lângă celelalte capete)
        const at = endOf(sh), near = at.from <= 1.0 * S;
        const hs = headShaped(M, S); if (hs) { put(found, { M, sh: hs, e: at.e, s: at.s, near }); return; }
        const bs = bulbShaped(M, S); if (bs && near) put(bulbs, { M, sh: bs, e: at.e, side: sideOf(M, A) });
      };
      for (const id of A.lineIds) for (const m of P.inspectAlong(id) || []) consider(m.mass);
      for (const e of [0, 1]) {
        if (found.some((f) => f.e === e) || !P.inspectRegion) continue;
        // (capul poate începe chiar dincolo de capătul tijei: discul e centrat puțin în afară și destul de mare cât să
        //  cuprindă un cap întreg — un cap gol tăiat de marginea discului s-ar rupe în arce)
        const E = A.ends[e], F = A.ends[1 - e], eo = [(E.x - F.x) / total, (E.y - F.y) / total];
        for (const sg of [-1, 1]) for (const M of P.inspectRegion(E.x + 0.45 * S * eo[0] + sg * 0.5 * S * d0[0], E.y + 0.45 * S * eo[1] + sg * 0.5 * S * d0[1], 1.25 * S, A.id) || []) consider(M);
      }
      if (!found.length && !bulbs.length && spansStaff) { barlines.push({ lineId: A.id, staff: A.staff, multi: false }); continue; }
      cands.push({ A, S, found, bulbs, total });
    }

    // --- bemoli (fără sensul portativului): o linie cu o singură „burtă” goală, mică, la un capăt, pe partea opusă
    // chiralității unei note. O notă are capul jos-stânga (tija în sus) sau sus-dreapta (tija în jos); rotită cu 180°,
    // tot așa rămâne. Bemolul are burta jos-DREAPTA; rotit, sus-stânga — niciodată ca o notă.
    // (burta e goală — sau, la rezoluție mică, plină dar mult mai mică decât capetele tipice ale paginii)
    const medHead = median(cands.flatMap((c) => c.found.map((f) => (f.M.area || 0) / (c.S * c.S))));
    const flatCand = [];
    for (const c of cands) {
      const { A, bulbs } = c, found = c.found.filter((f) => f.near);
      if (A.len > 3.6) continue;
      let bulb = null;
      const f0 = found[0], small = f0 && (f0.M.area || 0) / (c.S * c.S) <= 0.6 * medHead;
      if (!found.length && bulbs.length === 1) bulb = bulbs[0];
      else if (found.length === 1 && !bulbs.length && ((f0.M.hollow || f0.M.centerEmpty) && (f0.M.area || 0) <= 1.1 * c.S * c.S || small)) bulb = Object.assign({ side: sideOf(f0.M, A) }, f0);
      if (!bulb) continue;
      const E = A.ends[bulb.e], F = A.ends[1 - bulb.e];
      if (Math.abs(staffPosProv(staves[A.staff], Ucoord(bulb.sh.cx, bulb.sh.cy), Vcoord(bulb.sh.cx, bulb.sh.cy))) > 5) continue; // în dreptul portativului, nu în versuri
      const low = E.V > F.V ? 1 : -1; // burta la capătul cu V mai mare (în sistemul provizoriu)
      if (low * bulb.side !== 1) continue; // jos-dreapta sau sus-stânga
      flatCand.push({ c, bulb, sign: low });
    }
    const flatSet = new Set(flatCand.map((f) => f.c.A.id));

    // --- 3. GRINZI (candidate): linii groase sau mase alungite, culcate față de portativ ---
    // (o tijă poate fi vizibilă mai scurt decât e: capul îi acoperă un capăt, grinda pe celălalt — vezi mai jos)
    const stemCands = cands.filter((c) => !flatSet.has(c.A.id));
    const stemT = median(stemCands.filter((c) => c.found.some((f) => f.near)).map((c) => c.A.L.thickness)) || median(stemCands.map((c) => c.A.L.thickness)) || 0;
    // (o linie scurtă și groasă care stă într-un cap de notă găsit e capul însuși, nu o grindă)
    const inHead = (x, y) => stemCands.some((c) => c.found.some((f) => { if (!f.near) return false; const dx = x - f.sh.cx, dy = y - f.sh.cy, ca = Math.cos(f.sh.axis), sa = Math.sin(f.sh.axis); return ((dx * ca + dy * sa) / f.sh.a) ** 2 + ((-dx * sa + dy * ca) / f.sh.b) ** 2 <= 1; }));
    const beamCand = [];
    for (const L of lines) {
      if (L.closed || staffRow.has(L.id) || L.type !== 'straight' || !(L.length > 0) || accLine.has(L.id)) continue;
      const a = axial(L); if (angDiff(a, th) > o.beamAngle * DEG) continue;
      const e = endsOf(L), mx = (e[0][0] + e[1][0]) / 2, my = (e[0][1] + e[1][1]) / 2, S = provAt(mx, my).St.S;
      if (L.thickness < Math.max(o.beamThick * S, o.beamVsStem * stemT) || L.length < 0.5 * S || inHead(mx, my)) continue;
      beamCand.push({ kind: 'linie', id: L.id, p: e[0], q: e[1], t: L.thickness, S });
    }
    for (const M of masses) {
      const sh = shapeOf(M); if (!sh || angDiff(sh.axis, th) > o.beamAngle * DEG) continue;
      const S = provAt(sh.cx, sh.cy).St.S;
      if (2 * sh.a < 0.8 * S || sh.a < 2.5 * sh.b || 2 * sh.b < Math.max(o.beamThick * S, o.beamVsStem * stemT)) continue;
      const cx = Math.cos(sh.axis) * sh.a, cy = Math.sin(sh.axis) * sh.a;
      beamCand.push({ kind: 'masă', id: 'M' + M.id, massId: M.id, p: [sh.cx - cx, sh.cy - cy], q: [sh.cx + cx, sh.cy + cy], t: 2 * sh.b, S });
    }
    // o grindă = toate bucățile ei coliniare (extractorul o poate rupe la tije sau la liniile pe care le traversează)
    const bpar = beamCand.map((_, i) => i), broot = (i) => { while (bpar[i] !== i) { bpar[i] = bpar[bpar[i]]; i = bpar[i]; } return i; };
    beamCand.forEach((c) => { c.dir = [c.q[0] - c.p[0], c.q[1] - c.p[1]]; c.len = Math.hypot(...c.dir) || 1; c.dir = [c.dir[0] / c.len, c.dir[1] / c.len]; });
    for (let i = 0; i < beamCand.length; i++) for (let j = i + 1; j < beamCand.length; j++) {
      const A = beamCand[i], B = beamCand[j], S = Math.min(A.S, B.S);
      // (axa unei mase e măsurată mai zgomotos decât a unei linii)
      if (Math.abs(A.dir[0] * B.dir[1] - A.dir[1] * B.dir[0]) > Math.sin((A.kind === 'masă' || B.kind === 'masă' ? 12 : 6) * DEG)) continue;
      const lat = (q) => Math.abs((q[0] - A.p[0]) * A.dir[1] - (q[1] - A.p[1]) * A.dir[0]), along = (q) => (q[0] - A.p[0]) * A.dir[0] + (q[1] - A.p[1]) * A.dir[1];
      if (Math.max(lat(B.p), lat(B.q)) > 0.5 * Math.max(A.t, B.t) + 0.15 * S) continue;
      const b0 = Math.min(along(B.p), along(B.q)), b1 = Math.max(along(B.p), along(B.q));
      if (b0 > A.len + 1.0 * S || b1 < -1.0 * S) continue;
      bpar[broot(j)] = broot(i);
    }
    beamCand.forEach((c, i) => { c.g = broot(i); });

    // grinzile care se prind de o linie perpendiculară, dacă `fe` e capătul ei liber. O tijă se termină la grinda cea
    // mai din afară: un capăt are grinzi doar dacă una îl atinge chiar acolo; celelalte se adaugă din aproape în aproape,
    // spre interior (până la ~3.6 S) și spre exterior (tija se poate opri la prima grindă: următoarea, paralelă, la cel
    // mult 1.2 S de ea, e tot a ei).
    const beamsAtFree = (A, fe) => {
      const Hd = A.ends[1 - fe], F = A.ends[fe], ls = Math.hypot(F.x - Hd.x, F.y - Hd.y) || 1, ex = (F.x - Hd.x) / ls, ey = (F.y - Hd.y) / ls, S = A.S;
      const all = [];
      for (const c of beamCand) {
        const bx = c.q[0] - c.p[0], by = c.q[1] - c.p[1], bl = Math.hypot(bx, by) || 1, den = ex * by - ey * bx;
        if (Math.abs(den) < 1e-6 * bl) continue;
        // intersecția axei tijei (Hd + s·e) cu axa grinzii (p + q·b), în întinderea grinzii
        const wx = c.p[0] - Hd.x, wy = c.p[1] - Hd.y, s = (wx * by - wy * bx) / den, qq = (wx * ey - wy * ex) / den;
        const tolQ = (Math.max(0.3 * S, A.L.thickness) + 0.5 * c.t) / bl;
        if (qq < -tolQ || qq > 1 + tolQ || s < Math.max(0.5 * S, ls - 3.6 * S) || s > ls + 4 * S) continue;
        all.push({ c, s, ang: Math.atan2(by, bx) });
      }
      all.sort((p, q) => p.s - q.s);
      const core = all.filter((g) => g.s <= ls + g.c.t / 2 + o.beamReach * S);
      const outer = core[core.length - 1];
      if (!outer || outer.s < ls - (0.6 * S + outer.c.t / 2)) return [];
      const out = core.slice(); let last = outer;
      for (const g of all) {
        if (g.s <= last.s) continue;
        if (g.s - last.s > 1.2 * S) break;
        if (angDiff(((g.ang % Math.PI) + Math.PI) % Math.PI, ((last.ang % Math.PI) + Math.PI) % Math.PI) > 8 * DEG) continue;
        out.push(g); last = g;
      }
      return out;
    };

    // --- tije: capătul cu capete de notă și capătul liber (cel cu grinzi). Când la ambele capete sunt mase cu formă
    // de cap (bucăți de grindă rămase între tije arată ca un cap), capătul la care se prinde o grindă e cel liber. ---
    const stems = [], attach = new Map();
    for (const c of stemCands) {
      const { A, S, found } = c;
      const fE = [0, 1].map((e) => found.filter((f) => f.near && f.e === e));
      const bF = [0, 1].map((e) => beamsAtFree(A, e)); // grinzile dacă e e capătul liber
      const lineB = (e) => bF[e].some((g) => g.c.kind === 'linie');
      let he = null;
      if (fE[0].length && !fE[1].length) he = 0;
      else if (fE[1].length && !fE[0].length) he = 1;
      else if (fE[0].length && fE[1].length) {
        if (lineB(1) && !lineB(0)) he = 0; else if (lineB(0) && !lineB(1)) he = 1;
        else if (bF[1].length && !bF[0].length) he = 0; else if (bF[0].length && !bF[1].length) he = 1;
        else he = fE[1].length > fE[0].length ? 1 : fE[0].length > fE[1].length ? 0 : (Math.max(...fE[1].map((f) => f.M.area || 0)) > Math.max(...fE[0].map((f) => f.M.area || 0)) ? 1 : 0);
      } else if (bF[0].length || bF[1].length) he = bF[1].length >= bF[0].length ? 0 : 1; // fără capete: opus grinzii
      if (he === null) continue;
      // sub lungimea obișnuită a unei tije: doar cu cap la un capăt ȘI grindă la celălalt (ascunsă parțial sub amândouă)
      if (A.len < o.stemLen[0] && !(fE[he].length && bF[1 - he].length)) continue;
      const stem = { id: A.id, lineId: A.id, lineIds: A.lineIds, staff: A.staff, S, x1: A.ends[0].x, y1: A.ends[0].y, x2: A.ends[1].x, y2: A.ends[1].y, U: A.U, len: A.len, thickness: A.L.thickness, heads: [], beams: [], beamCount: 0, headEnd: he, accidentals: [], ends: A.ends };
      // capetele: cele de la capătul cu capete și, de-a lungul tijei, cele la cel puțin 2 S de capătul liber (un acord
      // cu tija vizibilă pe lângă capete); lângă capătul liber stau grinzile și steagurile, nu capete
      const sFree = he === 1 ? 0 : c.total;
      const mine = found.filter((f) => (f.near && f.e === he) || Math.abs(f.s - sFree) >= 2.0 * S);
      for (const f of mine) {
        // secundă lipită: o masă centrată PE tijă și cât două capete în lățime → două capete, câte unul de o parte
        const lat = Math.abs(Ucoord(f.sh.cx, f.sh.cy) - A.U);
        if (lat < 0.3 * S && 2 * f.sh.a > 1.5 * S && P.inspectRegion) {
          let got = 0;
          for (const sg of [-1, 1]) {
            const loc = (P.inspectRegion(f.sh.cx + sg * 0.6 * S * d0[0], f.sh.cy + sg * 0.6 * S * d0[1], 0.7 * S, A.id) || [])[0];
            const ls = loc && shapeOf(loc);
            if (ls) { stem.heads.push(addHead(loc, ls, S, { split: true }).id); got++; }
          }
          if (got) continue;
        }
        stem.heads.push(addHead(f.M, f.sh, S).id);
      }
      // (două mase din aceeași pată, la mai puțin de 0.8 S una de alta, sunt același cap: rămâne cea mai mare)
      const hs = [...new Set(stem.heads)].map((k) => heads[k]).sort((p2, q2) => (q2.area || 0) - (p2.area || 0)), keepH = [];
      for (const Hh of hs) if (!keepH.some((q) => Math.hypot(q.x - Hh.x, q.y - Hh.y) < 0.8 * S)) keepH.push(Hh);
      stem.heads = keepH.map((Hh) => Hh.id);
      const E0 = A.ends[he]; stem.headDist = new Map(keepH.map((Hh) => [Hh.id, Math.hypot(Hh.x - E0.x, Hh.y - E0.y)]));
      stems.push(stem);
      if (bF[1 - he].length) attach.set(stem.id, bF[1 - he]);
    }
    // acord: capete lipite unul de altul, dincolo de capătul cu capete (tija trece prin ele, ascunsă în cerneala lor).
    // A doua trecere: un cap lipit DIRECT de altă tijă (cealaltă voce, pe aceeași coloană) rămâne al ei.
    // Un cap atins de mai multe tije e al celei al cărei capăt e cel mai aproape de el; la egalitate (± 0.25 S) al
    // tuturor — o notă comună a două voci (unison) are o tijă în sus și una în jos din același cap.
    const touch = new Map(); for (const st of stems) for (const k of st.heads) { if (!touch.has(k)) touch.set(k, []); touch.get(k).push(st); }
    for (const [k, sts] of touch) {
      if (sts.length < 2 || heads[k].split) continue;
      const dmin = Math.min(...sts.map((st) => st.headDist.get(k)));
      for (const st of sts) if (st.headDist.get(k) > dmin + 0.25 * st.S) st.heads = st.heads.filter((q) => q !== k);
    }
    const direct = new Map(); for (const st of stems) for (const k of st.heads) { if (!direct.has(k)) direct.set(k, new Set()); direct.get(k).add(st.id); }
    for (const stem of stems) {
      if (!stem.heads.length || !P.inspectRegion) continue;
      const A = stemCands.find((c) => c.A.id === stem.id).A, S = stem.S, he = stem.headEnd;
      const E = A.ends[he], F = A.ends[1 - he], el = Math.hypot(E.x - F.x, E.y - F.y) || 1, ex = (E.x - F.x) / el, ey = (E.y - F.y) / el;
      const sOf = (Hh) => (Hh.x - F.x) * ex + (Hh.y - F.y) * ey; // depărtarea de capătul liber, pe direcția tijei
      for (let guard = 0; guard < 6; guard++) {
        const far = stem.heads.map((k) => heads[k]).sort((p2, q2) => sOf(q2) - sOf(p2))[0], sf = sOf(far);
        const qx = F.x + ex * (sf + 0.9 * S), qy = F.y + ey * (sf + 0.9 * S);
        let added = false;
        for (const M of P.inspectRegion(qx, qy, 1.1 * S, A.id) || []) {
          const sh = headShaped(M, S); if (!sh) continue;
          const sm = (sh.cx - F.x) * ex + (sh.cy - F.y) * ey, lat = Math.abs((sh.cx - F.x) * ey - (sh.cy - F.y) * ex);
          if (sm < sf + 0.3 * S || sm > sf + 1.4 * S || lat > 1.6 * S || Math.hypot(sh.cx - far.x, sh.cy - far.y) > 1.5 * S) continue;
          if (Math.abs(staffPosProv(staves[A.staff], Ucoord(sh.cx, sh.cy), Vcoord(sh.cx, sh.cy))) > o.headZone) continue;
          const ex0 = headAt(sh.cx, sh.cy, S);
          if (ex0 && direct.has(ex0.id) && !direct.get(ex0.id).has(stem.id)) continue; // al altei tije
          if (stem.heads.some((k) => Math.hypot(heads[k].x - sh.cx, heads[k].y - sh.cy) < 0.8 * S)) continue; // același cap
          const Hh = addHead(M, sh, S); if (stem.heads.indexOf(Hh.id) < 0) { stem.heads.push(Hh.id); added = true; }
        }
        if (!added) break;
      }
    }
    const beams = [], beamIdx = new Map();
    const beamOf = (c) => {
      if (!beamIdx.has(c.g)) {
        const parts = beamCand.filter((q) => q.g === c.g), d = parts.reduce((a, b) => (b.len > a.len ? b : a)).dir;
        let lo = null, hi = null; for (const q of parts) for (const pt of [q.p, q.q]) { const s = pt[0] * d[0] + pt[1] * d[1]; if (!lo || s < lo.s) lo = { s, pt }; if (!hi || s > hi.s) hi = { s, pt }; }
        const lineIds = parts.filter((q) => q.kind === 'linie').map((q) => q.id), massIds = parts.filter((q) => q.kind === 'masă').map((q) => q.massId);
        beamIdx.set(c.g, beams.length);
        beams.push({ id: lineIds.length ? lineIds[0] : 'M' + massIds[0], kind: lineIds.length ? 'linie' : 'masă', lineId: lineIds.length ? lineIds[0] : null, lineIds, massIds, x1: lo.pt[0], y1: lo.pt[1], x2: hi.pt[0], y2: hi.pt[1], thickness: median(parts.map((q) => q.t)), stems: [] });
      }
      return beams[beamIdx.get(c.g)];
    };
    // o tijă fără capete rămâne tijă doar dacă grinda ei e și a unei tije cu capete (o grupare reală de note), și nu e
    // lipită de una cu capete: tijele unei grupări stau la cel puțin un cap distanță (o bucată de steag de lângă tija
    // ei nu e altă tijă). Altfel e o trăsătură oarecare (cheie, literă) lângă o bară groasă.
    const withHeads = new Set(); for (const st of stems) if (st.heads.length && attach.has(st.id)) for (const g of attach.get(st.id)) withHeads.add(g.c.id);
    const headed = stems.filter((s) => s.heads.length);
    for (const st of stems) {
      const got = attach.get(st.id); if (!got) continue;
      if (!st.heads.length && (!got.some((g) => withHeads.has(g.c.id)) || headed.some((s) => s.staff === st.staff && Math.abs(s.U - st.U) < 1.0 * st.S))) continue;
      got.sort((p, q) => q.s - p.s);
      let levels = 0, lastS = Infinity;
      for (const { c, s } of got) {
        const B = beamOf(c);
        if (st.beams.indexOf(B.id) < 0) { st.beams.push(B.id); B.stems.push(st.id); }
        // (grinzile suprapuse sunt la ~0.75 S una de alta; două bucăți mai apropiate de 0.5 S sunt aceeași grindă)
        if (lastS - s >= Math.max(0.5 * st.S, 0.6 * c.t)) { levels++; lastS = s; }
      }
      st.beamCount = levels;
    }
    const keep = stems.filter((st) => st.heads.length || st.beams.length);
    for (const st of keep) for (const k of st.heads) if (heads[k].stems.indexOf(st.id) < 0) heads[k].stems.push(st.id);

    // --- 5. SENSUL PORTATIVULUI (încotro e „dreapta” = timpul): din conținut, nu din imagine ---
    // (a) diezii și becarii stau la STÂNGA capului lor (la aceeași înălțime); (b) bemolii: partea burții (mai sus).
    const headsOfStaff = new Map(); heads.forEach((Hh) => { if (!Hh.stems.length) return; const pa = provAt(Hh.x, Hh.y); Hh.staff = pa.k; Hh.pv = pa.pv; if (!headsOfStaff.has(pa.k)) headsOfStaff.set(pa.k, []); headsOfStaff.get(pa.k).push(Hh); });
    let vote = 0;
    for (const A of accidentals) {
      A.pv = staffPosProv(staves[A.staff], A.U, A.V);
      let plus = Infinity, minus = Infinity;
      for (const Hh of headsOfStaff.get(A.staff) || []) {
        if (Math.abs(Hh.pv - A.pv) > o.accTol) continue;
        const du = (Hh.U - A.U) / A.S; if (du > 0 && du <= o.accReach) plus = Math.min(plus, du); else if (du < 0 && -du <= o.accReach) minus = Math.min(minus, -du);
      }
      if (plus < minus) vote++; else if (minus < plus) vote--;
    }
    for (const f of flatCand) vote += f.sign;
    const orientation = vote !== 0 ? 'din conținut' : 'implicită';
    const sign = vote > 0 ? 1 : vote < 0 ? -1 : (d0[0] > 1e-9 || (Math.abs(d0[0]) <= 1e-9 && d0[1] > 0) ? 1 : -1);
    for (const f of flatCand) {
      if (f.sign !== sign) continue;
      const sh = f.bulb.sh, pa = provAt(sh.cx, sh.cy);
      accidentals.push({ kind: 'bemol', lineIds: f.c.A.lineIds.slice(), bulb: { x: sh.cx, y: sh.cy }, U: Ucoord(sh.cx, sh.cy), V: Vcoord(sh.cx, sh.cy), staff: pa.k, S: f.c.S });
    }
    // cheia de la începutul portativului nu e notă (bila ei, cu bastonul, arată ca o notă cu tija în sus)
    const startU = (k) => (sign > 0 ? staves[k].U0 : staves[k].U1);
    const finalStems = keep.filter((st) => Math.abs(st.U - startU(st.staff)) >= o.clefZone * st.S);
    const beamStem = []; for (const st of finalStems) for (const b of st.beams) beamStem.push({ beamId: b, stemId: st.id });
    const finalId = new Set(finalStems.map((st) => st.id));
    for (const B of beams) B.stems = B.stems.filter((id) => finalId.has(id));
    // grupuri de grinzi: tijele legate prin aceeași grindă
    const parent = new Map(finalStems.map((st) => [st.id, st.id]));
    const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
    for (const B of beams) for (let k = 1; k < B.stems.length; k++) parent.set(find(B.stems[k]), find(B.stems[0]));
    const groups = new Map(); for (const st of finalStems) if (st.beams.length) { const r = find(st.id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(st.id); }
    const beamGroups = [...groups.values()];
    const usedHead = new Set(); finalStems.forEach((st) => st.heads.forEach((k) => usedHead.add(k)));

    // --- sistemul final și proiecția ---
    const frame = { theta: th / DEG, thetaStaff: ((((sign > 0 ? th : th + Math.PI) / DEG) % 360) + 360) % 360, d: [sign * d0[0], sign * d0[1]], n: [sign * n0[0], sign * n0[1]], d0, n0, sign, S: S0, orientation, votes: vote };
    const stOut = staves.map((St, k) => ({ id: k, S: St.S, thickness: St.thickness, U0: St.U0, U1: St.U1, rows: St.rows.map((R) => ({ a: R.a, b: R.b, lineIds: R.ids })), lineIds: St.rows.map((R) => R.ids) }));
    const project = makeProjector({ d: d0, n: n0, sign }, staves);

    // capete: numerotare finală (doar cele legate de tije păstrate)
    const headMap = new Map(); const headsOut = [];
    heads.forEach((Hh) => {
      if (!usedHead.has(Hh.id)) return;
      const q = project(Hh.x, Hh.y, Hh.staff);
      const nh = { id: headsOut.length, x: Hh.x, y: Hh.y, staff: Hh.staff, u: q.u, v: q.v, pos: Math.round(2 * q.v) / 2, hollow: Hh.hollow, centerEmpty: Hh.centerEmpty, massId: Hh.massId, area: (Hh.area || 0) / (staves[Hh.staff].S ** 2), size: [2 * Hh.a / staves[Hh.staff].S, 2 * Hh.b / staves[Hh.staff].S], axis: Hh.axis, split: Hh.split, stems: [] };
      headMap.set(Hh.id, nh.id); headsOut.push(nh);
    });
    const headStem = [];
    const stemsOut = finalStems.map((st) => {
      const pA = project(st.x1, st.y1, st.staff), pB = project(st.x2, st.y2, st.staff);
      const top = pA.v < pB.v ? 0 : 1; // capătul de sus (v mai mic)
      const he = st.headEnd;
      const dir = he === null ? null : he === top ? 'jos' : 'sus'; // capetele jos ⇒ tija urcă
      const uS = (pA.u + pB.u) / 2;
      const E = he === null ? null : st.ends[he], F = he === null ? null : st.ends[1 - he];
      const out = { id: st.id, lineId: st.lineId, lineIds: st.lineIds, staff: st.staff, x1: st.x1, y1: st.y1, x2: st.x2, y2: st.y2, headPoint: E ? [E.x, E.y] : null, freePoint: F ? [F.x, F.y] : null, u: uS, vTop: Math.min(pA.v, pB.v), vBottom: Math.max(pA.v, pB.v), length: st.len, dir, heads: [], beams: st.beams.slice(), beamCount: st.beamCount, accidentals: [] };
      for (const k of st.heads) {
        const h = headsOut[headMap.get(k)]; if (!h) continue;
        out.heads.push(h.id); if (h.stems.indexOf(st.id) < 0) h.stems.push(st.id);
        const side = h.u < uS ? 'stânga' : 'dreapta';
        const end = he === null ? null : he === top ? 'sus' : 'jos';
        headStem.push({ stemId: st.id, headId: h.id, massId: h.massId, side, end, hollow: h.hollow, centerEmpty: h.centerEmpty, v: h.v, pos: h.pos, split: h.split });
      }
      return out;
    });
    const beamsOut = beams.filter((B) => B.stems.some((id) => finalId.has(id))).map((B) => {
      B.stems = B.stems.filter((id) => finalId.has(id));
      const a = Math.atan2(B.y2 - B.y1, B.x2 - B.x1), rel = angDiff(((a % Math.PI) + Math.PI) % Math.PI, th) / DEG;
      return Object.assign({}, B, { angle: rel, thicknessS: B.thickness / staves[provAt((B.x1 + B.x2) / 2, (B.y1 + B.y2) / 2).k].S });
    });
    const beamStemOut = beamStem.filter((l) => finalId.has(l.stemId));
    const beamGroupsOut = beamGroups.map((g) => g.filter((id) => finalId.has(id))).filter((g) => g.length);

    // --- 4b. alterație → cap (→ tijă); armura ---
    const accidentalHead = [], accOut = [];
    const firstHeadU = new Map(); headsOut.forEach((h) => { if (!firstHeadU.has(h.staff) || h.u < firstHeadU.get(h.staff)) firstHeadU.set(h.staff, h.u); });
    accidentals.forEach((A) => {
      const x = A.U * d0[0] + A.V * n0[0], y = A.U * d0[1] + A.V * n0[1];
      const q = project(x, y, A.staff);
      const acc = { id: accOut.length, kind: A.kind, lineIds: A.lineIds, bars: A.bars || null, bulb: A.bulb || null, x, y, staff: A.staff, u: q.u, v: q.v, pos: Math.round(2 * q.v) / 2, head: null, stem: null, keySignature: false };
      let best = null;
      for (const h of headsOut) {
        if (h.staff !== A.staff || Math.abs(h.v - q.v) > o.accTol) continue;
        const du = h.u - q.u; if (du <= 0 || du > o.accReach) continue;
        if (!best || du < best.du) best = { h, du };
      }
      if (best) {
        acc.head = best.h.id; acc.stem = best.h.stems.length ? best.h.stems[0] : null;
        accidentalHead.push({ accidentalId: acc.id, headId: best.h.id, stemId: acc.stem, kind: A.kind });
        if (acc.stem !== null) { const so = stemsOut.find((s) => s.id === acc.stem); if (so) so.accidentals.push(acc.id); }
      } else {
        const fh = firstHeadU.has(A.staff) ? firstHeadU.get(A.staff) : Infinity;
        acc.keySignature = q.u <= o.keyZone && q.u < fh;
      }
      accOut.push(acc);
    });

    return {
      frame, staves: stOut, stems: stemsOut, heads: headsOut, beams: beamsOut, accidentals: accOut, barlines,
      beamGroups: beamGroupsOut,
      links: { headStem, beamStem: beamStemOut, accidentalHead },
      stats: { ms: Date.now() - t0, candidates: perpLines.length, inspected: stems.length },
    };
  }

  // proiecția unui punct în coordonatele de portativ, dintr-un graf deja construit (fără liniile originale)
  function project(graph, x, y, staffId) {
    if (!graph || !graph.staves || !graph.staves.length) return null;
    const St = graph.staves.map((s) => ({ S: s.S, U0: s.U0, U1: s.U1, rows: s.rows }));
    return makeProjector({ d: graph.frame.d0, n: graph.frame.n0, sign: graph.frame.sign }, St)(x, y, staffId);
  }

  return { DEFAULTS, build, project, dominantDirection, findStaves, shapeOf, axial, angDiff, endsOf, median };
}

if (typeof self !== 'undefined') self.RelationsFactory = RelationsFactory;
if (typeof module !== 'undefined' && module.exports) module.exports = RelationsFactory;
