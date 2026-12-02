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
    clefZone: 3.5,        // primii atâția S ai portativului sunt ai cheii: acolo nu sunt note
    chordLen: 4,          // o tijă de cel puțin atâția S, cu un cap găsit, poate avea capete și de-a lungul ei (acord)
    barThick: 0.3,        // bară de măsură groasă (finală): grosime ≥ atât × S
    barGroup: 0.9,        // barele la cel mult atâția S una de alta formează o singură bară (dublă, finală)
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
    const empty = { frame: { theta: th / DEG, thetaStaff: null, S: null, sign: 1, orientation: 'nedeterminată' }, staves: [], systems: [], measures: [], bars: [], barlines: [], stems: [], heads: [], wholeNotes: [], rests: [], dots: [], beams: [], accidentals: [], beamGroups: [], links: { headStem: [], beamStem: [], accidentalHead: [], headDot: [], stemFlag: [] }, stats: { ms: Date.now() - t0 } };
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
    // Un segment COLINIAR cu o linie de portativ (≤ 3° față de portativ, la ≤ 0.25 S de aceeași linie pe toată lungimea)
    // și nu clar mai gros decât ea (sub max(0.3 S, 2 × linia cea mai subțire a portativului)) e o bucată din linia de
    // portativ: nu e grindă, nici bara unei alterații. (O grindă care stă chiar pe o linie e mult mai groasă — ~0.5 S — și
    // rămâne grindă.)
    const lineT = (St) => Math.max(0.5, Math.min(...St.rows.map((R) => R.t)));
    // (segmentul p–q, de axă `axis` și grosime t: capetele și mijlocul la ≤ 0.25 S de aceeași linie, ≤ 3°, subțire)
    const onStaffLine = (p, q, axis, t) => {
      if (axis === null || angDiff(axis, th) > 3 * DEG) return false;
      const pts = [p, q, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]], pa = provAt(pts[2][0], pts[2][1]);
      const ps = pts.map((r) => staffPosProv(pa.St, Ucoord(r[0], r[1]), Vcoord(r[0], r[1]))), k = Math.round(ps[2]);
      if (Math.abs(k) > 2 || ps.some((v) => Math.abs(v - k) > 0.25)) return false;
      return t < Math.max(0.3 * pa.St.S, 2 * lineT(pa.St));
    };
    const staffLike = new Set(staffRow);
    for (const L of lines) {
      if (staffLike.has(L.id) || L.closed || !(L.length > 0)) continue;
      const e = endsOf(L); if (onStaffLine(e[0], e[1], axial(L), L.thickness)) staffLike.add(L.id);
    }
    const masses = P && P.masses ? P.masses() : [];
    // masele globale, indexate pe o grilă (căutare rapidă în jurul unui segment)
    const MG = 32, mgrid = new Map();
    masses.forEach((M) => { const k = Math.floor(M.x / MG) + ',' + Math.floor(M.y / MG); if (!mgrid.has(k)) mgrid.set(k, []); mgrid.get(k).push(M); });
    const massGrid = (x1, y1, x2, y2, r) => {
      const out = [];
      for (let gy = Math.floor((Math.min(y1, y2) - r) / MG); gy <= Math.floor((Math.max(y1, y2) + r) / MG); gy++)
        for (let gx = Math.floor((Math.min(x1, x2) - r) / MG); gx <= Math.floor((Math.max(x1, x2) + r) / MG); gx++)
          for (const M of mgrid.get(gx + ',' + gy) || []) if (distToSeg(M.x, M.y, x1, y1, x2, y2) <= r) out.push(M);
      return out;
    };
    const S0 = median(staves.map((St) => St.S));

    // --- liniile perpendiculare pe portativ: bucăți drepte (sau curbe aproape drepte), lipite în lanțuri coliniare ---
    // (cu tot cu cele groase: bara finală a unei piese e groasă; tijele și liniile alterațiilor sunt subțiri)
    const perpPieces = [];
    for (const L of lines) {
      if (L.closed || staffRow.has(L.id) || !(L.length > 0)) continue;
      let e = endsOf(L); if (!e) continue;
      if (L.type !== 'straight') {
        // o tijă e o trăsătură dreaptă, nu un arc: o curbă trece doar dacă MIEZUL ei (fără ~0.8 S la fiecare capăt, unde
        // se poate agăța de un cap sau de o grindă) e drept; tija se măsoară atunci pe dreapta miezului
        const pts = L.points, [p, q] = e, core = pts.filter((r) => Math.hypot(r[0] - p[0], r[1] - p[1]) > 0.8 * S0 && Math.hypot(r[0] - q[0], r[1] - q[1]) > 0.8 * S0);
        if (core.length < 3) { // (o bucată prea scurtă pentru un miez: dreaptă dacă abaterea de la coardă e mică)
          let dv = 0; for (const r of pts) dv = Math.max(dv, distToSeg(r[0], r[1], p[0], p[1], q[0], q[1]));
          if (dv > 0.12 * S0) continue;
        } else {
        const c0 = core[0], c1 = core[core.length - 1], cl = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]); if (!(cl > 0)) continue;
        let dev = 0; for (const r of core) dev = Math.max(dev, distToSeg(r[0], r[1], c0[0], c0[1], c1[0], c1[1]));
        if (dev > 0.12 * S0) continue;
        const ux = (c1[0] - c0[0]) / cl, uy = (c1[1] - c0[1]) / cl, pr = (r) => { const t = (r[0] - c0[0]) * ux + (r[1] - c0[1]) * uy; return [c0[0] + t * ux, c0[1] + t * uy]; };
        if (distToSeg(p[0], p[1], ...pr(p), ...pr(p)) > 0.5 * S0 || distToSeg(q[0], q[1], ...pr(q), ...pr(q)) > 0.5 * S0) continue;
        e = [pr(p), pr(q)];
        }
      }
      // (o bucată scurtă are direcția măsurată cu zgomot: toleranță dublă; linia întreagă e verificată după lipire)
      const a = ((Math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]) % Math.PI) + Math.PI) % Math.PI;
      if (angDiff(a, th + Math.PI / 2) > (L.length < 1.5 * S0 ? 2 : 1) * o.stemAngle * DEG) continue;
      const mid = [(e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2], pa = provAt(mid[0], mid[1]), S = pa.St.S;
      if (L.thickness > 0.8 * S || L.length < 0.5 * S) continue;
      const pe = e.map((p) => ({ x: p[0], y: p[1], U: Ucoord(p[0], p[1]), V: Vcoord(p[0], p[1]) })).sort((p, q) => p.V - q.V);
      perpPieces.push({ L, staff: pa.k, S, pe, U: (pe[0].U + pe[1].U) / 2, V0: pe[0].V, V1: pe[1].V });
    }
    // bucățile coliniare ale aceleiași linii, despărțite de un gol mic (o linie care o traversează — de portativ, de
    // grindă — o poate rupe la extracție): o singură linie, cu toate bucățile ei
    perpPieces.sort((p, q) => p.V0 - q.V0);
    const par = perpPieces.map((_, i) => i), root = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    for (let i = 0; i < perpPieces.length; i++) for (let j = i + 1; j < perpPieces.length; j++) {
      const A = perpPieces[i], B = perpPieces[j], S = Math.min(A.S, B.S), gap = B.V0 - A.V1;
      if (B.V0 - A.V1 > 0.45 * S && B.V0 > A.V1) { if (B.V0 - A.V1 > 2 * S0) break; continue; }
      // (grosimea unei bucăți scurte e măsurată zgomotos: până la 2.5×)
      if (gap < -0.3 * S || Math.abs(B.U - A.U) > 0.25 * S || Math.max(A.L.thickness, B.L.thickness) > 2.5 * Math.min(A.L.thickness, B.L.thickness)) continue;
      par[root(j)] = root(i);
    }
    const chains = new Map(); perpPieces.forEach((P0, i) => { const r = root(i); if (!chains.has(r)) chains.set(r, []); chains.get(r).push(P0); });
    const perpAll = [];
    for (const ch of chains.values()) {
      const top = ch.reduce((a, b) => (b.V0 < a.V0 ? b : a)), bot = ch.reduce((a, b) => (b.V1 > a.V1 ? b : a)), main = ch.reduce((a, b) => (b.L.length > a.L.length ? b : a));
      const length = Math.hypot(bot.pe[1].x - top.pe[0].x, bot.pe[1].y - top.pe[0].y);
      const mx = (top.pe[0].x + bot.pe[1].x) / 2, my = (top.pe[0].y + bot.pe[1].y) / 2, pa = provAt(mx, my), St = pa.St, S = St.S;
      const ends = [top.pe[0], bot.pe[1]].map((q) => Object.assign({}, q, { pv: staffPosProv(St, q.U, q.V) }));
      if (length < 1.2 * S) continue;
      const ca = ((Math.atan2(ends[1].y - ends[0].y, ends[1].x - ends[0].x) % Math.PI) + Math.PI) % Math.PI;
      if (angDiff(ca, th + Math.PI / 2) > o.stemAngle * DEG) continue;
      const thick = median(ch.map((q) => q.L.thickness));
      const L = ch.length === 1 ? main.L : { id: main.L.id, type: 'straight', thickness: thick, length };
      perpAll.push({ L, id: main.L.id, lineIds: ch.map((q) => q.L.id), staff: pa.k, S, ends, U: (ends[0].U + ends[1].U) / 2, V0: ends[0].V, V1: ends[1].V, len: length / S });
    }
    const perpLines = perpAll.filter((A) => A.L.thickness <= o.stemThick * A.S); // subțiri: tije, alterații, bare simple

    // --- BARELE DE MĂSURĂ: linii perpendiculare care leagă liniile de margine ale unuia sau mai multor portative
    // consecutive (fără să iasă din ele); una peste un singur portativ e bară doar dacă nu are niciun cap de notă lipit ---
    const stOrder = staves.map((St, k) => k).sort((a, b) => staves[a].rows[2].a - staves[b].rows[2].a);
    const barCand = [];
    for (const A of perpAll) {
      const spanned = [];
      for (const k of stOrder) {
        const St = staves[k]; if (A.U < St.U0 - St.S || A.U > St.U1 + St.S) continue;
        const p0 = staffPosProv(St, A.ends[0].U, A.ends[0].V), p1 = staffPosProv(St, A.ends[1].U, A.ends[1].V);
        if (Math.min(p0, p1) <= -2 + o.barReach && Math.max(p0, p1) >= 2 - o.barReach) spanned.push({ k, p0: Math.min(p0, p1), p1: Math.max(p0, p1) });
      }
      if (!spanned.length) continue;
      const f = spanned[0], l = spanned[spanned.length - 1];
      if (Math.abs(f.p0 + 2) > o.barReach || Math.abs(l.p1 - 2) > o.barReach) continue; // nu iese din portative
      barCand.push({ A, staves: spanned.map((q) => q.k) });
    }
    // --- 2. CAPETE lipite de liniile perpendiculare: întâi sonde ieftine (inspectRegion) la capete; inspectAlong doar
    // unde poate fi un acord cu tija vizibilă pe lângă capete (o linie destul de lungă, cu un cap deja găsit) ---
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
    // masele de cap (și burțile de bemol) lipite de o linie perpendiculară A
    const inspectCand = (A) => {
      const S = A.S, total = Math.hypot(A.ends[1].x - A.ends[0].x, A.ends[1].y - A.ends[0].y) || 1;
      const endOf = (sh) => { // capătul lângă care stă centrul (pe direcția tijei), cât de departe de el, și poziția s
        const ex = (A.ends[1].x - A.ends[0].x) / total, ey = (A.ends[1].y - A.ends[0].y) / total, s = (sh.cx - A.ends[0].x) * ex + (sh.cy - A.ends[0].y) * ey;
        return s <= total / 2 ? { e: 0, from: s, s } : { e: 1, from: total - s, s };
      };
      const found = [], bulbs = [];
      // (aceeași masă poate veni de două ori — tăiată, din inspectAlong, și întreagă, din sondă: rămâne cea mai mare)
      const put = (list, it) => {
        const k = list.findIndex((q) => Math.hypot(q.sh.cx - it.sh.cx, q.sh.cy - it.sh.cy) <= 0.45 * S);
        if (k < 0) list.push(it); else if ((it.M.area || 0) > (list[k].M.area || 0)) list[k] = it;
      };
      const pieces = []; // toate masele văzute (pentru inelele rupte în arce)
      const consider = (M) => {
        if (M.bbox && !M.ring) pieces.push(M);
        const sh = shapeOf(M); if (!sh || contactOf(sh, A) > o.headReach * S) return;
        if (Math.abs(staffPosProv(staves[A.staff], Ucoord(sh.cx, sh.cy), Vcoord(sh.cx, sh.cy))) > o.headZone) return; // în dreptul portativului (titluri, versuri: nu)
        // un cap de notă stă la un capăt al tijei (near) — sau, într-un acord, de-a lungul ei (lângă celelalte capete)
        const at = endOf(sh), near = at.from <= 1.0 * S;
        // (o tijă se prinde de cap pe o parte a lui: centrul capului e la cel puțin ~0.3 S lateral de ea — o linie care trece
        //  prin mijlocul capului nu e tija lui; excepție: pata lată, centrată pe tijă, a unei secunde lipite)
        const lat = Math.abs(Ucoord(sh.cx, sh.cy) - A.U), hs = headShaped(M, S);
        if (hs && lat < 0.3 * S && 2 * hs.a <= 1.5 * S) return;
        if (hs) { put(found, { M, sh: hs, e: at.e, s: at.s, near }); return; }
        const bs = bulbShaped(M, S); if (bs && near) put(bulbs, { M, sh: bs, e: at.e, side: sideOf(M, A) });
      };
      // sondele: la fiecare capăt, de o parte și de alta (capul poate începe chiar dincolo de capătul tijei: discul e
      // centrat puțin în afară și destul de mare cât să cuprindă un cap întreg — unul gol, tăiat, s-ar rupe în arce)
      // (un cap găsit deja întreg printre masele reziduale globale, lipit de capăt, scutește sondele acelui capăt)
      for (const M of massGrid(A.ends[0].x, A.ends[0].y, A.ends[1].x, A.ends[1].y, 1.5 * S)) if (headShaped(M, S)) consider(M);
      if (P.inspectRegion) for (const e of [0, 1]) {
        if (found.some((f) => f.near && f.e === e)) continue;
        const E = A.ends[e], F = A.ends[1 - e], eo = [(E.x - F.x) / total, (E.y - F.y) / total];
        for (const sg of [-1, 1]) for (const M of P.inspectRegion(E.x + 0.45 * S * eo[0] + sg * 0.5 * S * d0[0], E.y + 0.45 * S * eo[1] + sg * 0.5 * S * d0[1], 1.25 * S, A.id) || []) consider(M);
      }
      // burțile de bemol: și din masele reziduale globale de lângă capete (o sondă locală poate lipi burta de linia
      // unui bemol vecin, din armură)
      for (const M of massGrid(A.ends[0].x, A.ends[0].y, A.ends[1].x, A.ends[1].y, 1.5 * S)) if (bulbShaped(M, S)) {
        const sh = shapeOf(M); if (contactOf(sh, A) > o.headReach * S) continue;
        const at = endOf(sh); if (at.from <= 1.0 * S) put(bulbs, { M, sh, e: at.e, side: sideOf(M, A) });
      }
      // inspectAlong (coridorul liniei): dacă sondele n-au putut răspunde (nu există), sau pentru o linie scurtă, cât un
      // bemol, fără nimic găsit (burta desenată din arce de linie)
      // (capetele unui acord de-a lungul tijei: încă o pereche de sonde la 1 S și la 2 S de capătul cu capete)
      if (P.inspectRegion && A.len >= o.chordLen) for (const e of [...new Set(found.filter((f) => f.near).map((f) => f.e))]) {
        const E = A.ends[e], F = A.ends[1 - e], ei = [(F.x - E.x) / total, (F.y - E.y) / total];
        for (const k of [1, 2]) for (const sg of [-1, 1]) for (const M of P.inspectRegion(E.x + k * S * ei[0] + sg * 0.5 * S * d0[0], E.y + k * S * ei[1] + sg * 0.5 * S * d0[1], 0.9 * S, A.id) || []) consider(M);
      }
      const needAlong = !P.inspectRegion || (!found.length && !bulbs.length && A.len <= 3.6);
      if (P.inspectAlong && needAlong) for (const id of A.lineIds) for (const m of P.inspectAlong(id) || []) consider(m.mass);
      // un cap gol tăiat în arce de o linie care trece prin el (o doime pe o linie a portativului): arcele mici de lângă
      // capăt care înconjoară împreună un loc gol cât un cap (în sistemul portativului: ~0.9–1.8 × 0.6–1.3 S) = un cap gol
      for (const e of [0, 1]) {
        if (found.some((f) => f.near && f.e === e)) continue;
        const E = A.ends[e], arcs = pieces.filter((M) => (M.area || 0) >= 0.02 * S * S && !headShaped(M, S) && Math.hypot(M.x - E.x, M.y - E.y) <= 1.4 * S);
        const uniq = []; for (const M of arcs) if (!uniq.some((q) => Math.hypot(q.x - M.x, q.y - M.y) < 0.15 * S && Math.abs((q.area || 0) - (M.area || 0)) < 0.02 * S * S)) uniq.push(M);
        if (uniq.length < 2) continue;
        // (grupul crește din arcul cel mai apropiat de capăt, cât timp rămâne cât un cap: arcele a două capete vecine nu
        //  se adună într-unul)
        const ext = (list) => { let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity; for (const M of list) { const [x0, y0, x1, y1] = M.bbox; for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) { const U = Ucoord(x, y), V = Vcoord(x, y); u0 = Math.min(u0, U); u1 = Math.max(u1, U); v0 = Math.min(v0, V); v1 = Math.max(v1, V); } } return { u0, u1, v0, v1 }; };
        uniq.sort((p2, q2) => Math.hypot(p2.x - E.x, p2.y - E.y) - Math.hypot(q2.x - E.x, q2.y - E.y));
        const grp = [uniq[0]], rest = uniq.slice(1);
        for (;;) {
          const g = ext(grp), gc = [(g.u0 + g.u1) / 2, (g.v0 + g.v1) / 2];
          rest.sort((p2, q2) => Math.hypot(Ucoord(p2.x, p2.y) - gc[0], Vcoord(p2.x, p2.y) - gc[1]) - Math.hypot(Ucoord(q2.x, q2.y) - gc[0], Vcoord(q2.x, q2.y) - gc[1]));
          const nx = rest.find((M) => { const t = ext(grp.concat([M])); return (t.u1 - t.u0) <= 1.8 * S && (t.v1 - t.v0) <= 1.3 * S; });
          if (!nx) break; grp.push(nx); rest.splice(rest.indexOf(nx), 1);
        }
        if (grp.length < 2) continue;
        const { u0, u1, v0, v1 } = ext(grp), ar = grp.reduce((s2, M) => s2 + (M.area || 0), 0), wU = (u1 - u0) / S, hV = (v1 - v0) / S;
        if (wU < 0.7 || wU > 1.8 || hV < 0.6 || hV > 1.3 || ar > 0.9 * S * S || ar < 0.12 * S * S) continue;
        // (de o parte și de alta a centrului: arcele înconjoară locul gol)
        const cU = (u0 + u1) / 2, cV = (v0 + v1) / 2;
        if (!grp.some((M) => Vcoord(M.x, M.y) < cV - 0.1 * S) || !grp.some((M) => Vcoord(M.x, M.y) > cV + 0.1 * S)) continue;
        const cx = cU * d0[0] + cV * n0[0], cy = cU * d0[1] + cV * n0[1];
        consider({ ring: true, x: cx, y: cy, area: ar, hollow: true, centerEmpty: true, bbox: [cx - (u1 - u0) / 2, cy - (v1 - v0) / 2, cx + (u1 - u0) / 2, cy + (v1 - v0) / 2], ellipse: { cx, cy, a: (u1 - u0) / 2, b: (v1 - v0) / 2, angle: -th / DEG }, moments: { a: (u1 - u0) / 2, b: (v1 - v0) / 2, angle: -th / DEG } });
      }
      return { found, bulbs, total };
    };

    // barele de măsură: subțiri sau groase; una subțire, peste un singur portativ, doar fără cap de notă lipit
    const barlines = [], barIds = new Set();
    // O linie care acoperă exact portativul NU e bară de măsură doar dacă e tija unei note: are o grindă lipită la un capăt
    // (o linie groasă, culcată, care nu e linie de portativ) sau un cap de notă valid — lipit pe o parte a ei, cu
    // chiralitatea unei note (jos-stânga sau sus-dreapta). Masele unei alterații sau ale unui steag din apropiere nu contează.
    // (lipită = axa liniei o traversează în întinderea ei, chiar la capăt — nu una care doar se termină lângă, a altui grup;
    //  și pleacă de acolo spre o altă tijă: cel puțin 1 S de o parte — un ciot gros de 1 S nu e grindă)
    const beamAtEnd = (A) => lines.some((L) => {
      if (L.closed || L.type !== 'straight' || staffLike.has(L.id) || !(L.length > 0) || L.thickness < Math.max(o.beamThick, 0.25) * A.S) return false;
      const a = axial(L); if (a === null || angDiff(a, th) > o.beamAngle * DEG) return false;
      const e = endsOf(L), bx = e[1][0] - e[0][0], by = e[1][1] - e[0][1], bl = Math.hypot(bx, by) || 1;
      const [P0, P1] = A.ends, ls = Math.hypot(P1.x - P0.x, P1.y - P0.y) || 1, ex = (P1.x - P0.x) / ls, ey = (P1.y - P0.y) / ls, den = ex * by - ey * bx;
      if (Math.abs(den) < 1e-6 * bl) return false;
      const wx = e[0][0] - P0.x, wy = e[0][1] - P0.y, s = (wx * by - wy * bx) / den, q = (wx * ey - wy * ex) / den, tol = 0.15 * A.S / bl;
      if (q < -tol || q > 1 + tol || Math.max(q, 1 - q) * bl < A.S) return false;
      return Math.min(Math.abs(s), Math.abs(s - ls)) <= L.thickness / 2 + 0.35 * A.S;
    });
    const chiralOK = (A, f) => { // capul la capătul f.e, pe partea lui: o notă are produsul (jos? +1 : -1)·(dreapta? +1 : -1) = -1
      const E = A.ends[f.e], F = A.ends[1 - f.e], low = E.V > F.V ? 1 : -1, side = Ucoord(f.sh.cx, f.sh.cy) > A.U ? 1 : -1;
      return low * side === -1;
    };
    const noteHeadAt = (A) => inspectCand(A).found.some((f) => f.near && chiralOK(A, f));
    // (una lângă altă bară — ≤ barGroup S, același portativ — face parte dintr-o bară compusă: dublă, finală)
    const nextToBar = (b) => barCand.some((c) => c !== b && c.staves.some((k) => b.staves.indexOf(k) >= 0) && Math.abs(c.A.U - b.A.U) <= o.barGroup * b.A.S && (c.A.L.thickness > o.stemThick * c.A.S || c.staves.length > 1 || Math.abs(c.A.U - b.A.U) >= 0.3 * b.A.S));
    for (const b of barCand) {
      const A = b.A;
      if (b.staves.length === 1 && A.L.thickness <= o.stemThick * A.S && !nextToBar(b) && (beamAtEnd(A) || noteHeadAt(A))) continue;
      A.lineIds.forEach((id) => barIds.add(id));
      barlines.push({ id: barlines.length, lineId: A.id, lineIds: A.lineIds, staves: b.staves, thick: A.L.thickness >= o.barThick * A.S, thickness: A.L.thickness, x1: A.ends[0].x, y1: A.ends[0].y, x2: A.ends[1].x, y2: A.ends[1].y, U: A.U });
    }

    // --- elemente „bară” pentru alterații: linii scurte groase sau mase alungite, culcate față de portativ ---
    // Liniile de portativ (și bucățile coliniare cu ele) NU sunt bare: stau separat (staffBars) și pot doar COMPLETA un
    // diez așezat într-un spațiu — acolo ambele bare cad pe linii și, la rezoluție mică, extractorul o înghite pe una
    // în linia portativului (vezi mai jos: niciodată singure, niciodată la becar).
    const barItems = [], staffBars = [];
    for (const L of lines) {
      if (L.closed || !(L.length > 0)) continue;
      const a = axial(L); if (a === null || angDiff(a, th) > 50 * DEG) continue;
      const e = endsOf(L), mid = [(e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2], pa = provAt(mid[0], mid[1]);
      const pU = Ucoord(e[0][0], e[0][1]), pV = Vcoord(e[0][0], e[0][1]), qU = Ucoord(e[1][0], e[1][1]), qV = Vcoord(e[1][0], e[1][1]);
      const item = { kind: 'linie', id: L.id, x: mid[0], y: mid[1], U: (pU + qU) / 2, V: (pV + qV) / 2, half: L.length / 2, axis: a, t: L.thickness, seg: [pU, pV, qU, qV] };
      if (staffLike.has(L.id)) { staffBars.push(item); continue; }
      // (barele unui diez / becar sunt mai groase decât liniile portativului)
      if (L.thickness < Math.max(0.15 * pa.St.S, 1.3 * lineT(pa.St))) continue;
      // (oricât de lungă: bara unui diez poate fi lipită de extractor de o altă bară groasă de alături)
      barItems.push(item);
    }
    for (const M of masses) {
      // (barele becarului, scurte între cele două linii, sunt doar puțin alungite; dar sunt subțiri — un cap de notă nu e.
      //  Una mică — sub ~0.9 S, cât spațiul dintre liniile becarului la rezoluție mică — iese aproape rotundă: axa ei
      //  nu spune nimic, decide doar așezarea între cele două linii, mai jos)
      const sh = shapeOf(M); if (!sh) continue;
      const pa = provAt(sh.cx, sh.cy); if (2 * sh.a > 2.2 * pa.St.S || 2 * sh.a < 0.5 * pa.St.S || 2 * sh.b > 0.6 * pa.St.S) continue;
      if (2 * sh.a >= 0.9 * pa.St.S && (angDiff(sh.axis, th) > 50 * DEG || sh.a < 1.2 * sh.b)) continue;
      barItems.push({ kind: 'masă', id: M.id, x: sh.cx, y: sh.cy, U: Ucoord(sh.cx, sh.cy), V: Vcoord(sh.cx, sh.cy), half: sh.a, axis: sh.axis, t: 2 * sh.b });
    }

    // --- 4a. DIEZI și BECARI: două linii subțiri paralele, apropiate, + două bare care le leagă ---
    // Perechile se aleg GLOBAL, cele mai strânse întâi (o tijă de lângă un diez nu-i poate „fura” o linie).
    const accidentals = [], accLine = new Set(), accBarLine = new Set(), accBarMass = new Set();
    const byU = perpLines.filter((A) => A.len <= 4 && !barIds.has(A.id)).sort((p, q) => p.U - q.U);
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
        // (pe toată înălțimea celor două linii, nu doar unde se suprapun: liniile pot ieși rupte, decalate — un diez pe
        //  linii suplimentare, la rezoluție mică)
        const v0 = Math.min(A.V0, B.V0) - 0.3 * S, v1 = Math.max(A.V1, B.V1) + 0.3 * S;
        const bars = [];
        for (const b of barItems) {
          if (b.seg) {
            const [pU, pV, qU, qV] = b.seg, dU = qU - pU; if (Math.abs(dU) < 1e-6) continue;
            const tol = 0.2 * S / Math.abs(dU), tA = (A.U - pU) / dU, tB = (B.U - pU) / dU;
            if (Math.min(tA, tB) < -tol || Math.max(tA, tB) > 1 + tol) continue;
            const VA = pV + tA * (qV - pV), VB = pV + tB * (qV - pV);
            if (VA < A.V0 - 0.3 * S || VA > A.V1 + 0.3 * S || VB < B.V0 - 0.3 * S || VB > B.V1 + 0.3 * S) continue;
            bars.push({ kind: b.kind, id: b.id, V: (VA + VB) / 2, lo: Math.min(pU, qU), hi: Math.max(pU, qU), half: b.half, axis: b.axis });
          } else {
            if (b.V < v0 || b.V > v1 || b.U <= A.U - 0.15 * S || b.U >= B.U + 0.15 * S) continue;
            // (întinderea pe U a elipsei masei: funcția ei suport, cu tot cu lățime — nu doar proiecția axei mari)
            const r = Math.hypot(b.half * Math.cos(b.axis - th), (b.t / 2) * Math.sin(b.axis - th));
            bars.push({ kind: b.kind, id: b.id, V: b.V, lo: b.U - r, hi: b.U + r, half: b.half, axis: b.axis });
          }
        }
        // o linie de portativ care taie amândouă liniile, în înălțimea lor — doar candidat de completare (liniile unui
        // diez dintr-un spațiu ies adesea rupte chiar la liniile portativului: aceeași toleranță ca la barele adevărate)
        for (const b of staffBars) {
          const [pU, pV, qU, qV] = b.seg, dU = qU - pU; if (Math.abs(dU) < 1e-6) continue;
          const tol = 0.2 * S / Math.abs(dU), tA = (A.U - pU) / dU, tB = (B.U - pU) / dU;
          if (Math.min(tA, tB) < -tol || Math.max(tA, tB) > 1 + tol) continue;
          const VA = pV + tA * (qV - pV), VB = pV + tB * (qV - pV);
          if (VA < A.V0 - 0.3 * S || VA > A.V1 + 0.3 * S || VB < B.V0 - 0.3 * S || VB > B.V1 + 0.3 * S) continue;
          bars.push({ kind: 'linie', id: b.id, V: (VA + VB) / 2, lo: Math.min(pU, qU), hi: Math.max(pU, qU), half: b.half, staff: true, inside: Math.min(VA - A.V0, A.V1 - VA, VB - B.V0, B.V1 - VB) });
        }
        // pe înălțimi distincte (o bară poate apărea și ca linie, și ca masă: se păstrează una; o bară adevărată are
        // întâietate față de linia de portativ de pe aceeași înălțime)
        const better = (b, c) => (!!b.staff !== !!c.staff ? !b.staff : b.half > c.half);
        const lev = []; for (const b of bars.sort((p, q) => p.V - q.V)) { const last = lev[lev.length - 1]; if (last && b.V - last.V < 0.4 * S) { if (better(b, last)) lev[lev.length - 1] = b; } else lev.push(b); }
        if (lev.length < 2) continue;
        // perechea de bare: la ~1 S una de alta (0.5–1.8 S), de preferat scurte (o linie lungă care trece peste ambele
        // linii — un legato, o grindă — nu e bara diezului)
        let pick = null;
        for (let i1 = 0; i1 < lev.length; i1++) for (let i2 = i1 + 1; i2 < lev.length; i2++) {
          const dv = (lev[i2].V - lev[i1].V) / S; if (dv < 0.5 || dv > 1.8) continue;
          // amândouă linii de portativ (diez într-un spațiu, cu AMBELE bare înghițite): doar două linii consecutive, una bine
          // în interiorul ambelor linii verticale, cealaltă cel puțin atingându-le (o verticală iese adesea ruptă chiar la
          // linia portativului), iar verticalele aliniate (fără decalajul becarului)
          if (lev[i1].staff && lev[i2].staff && (dv < 0.8 || dv > 1.2 || Math.max(lev[i1].inside, lev[i2].inside) < 0.3 * S || Math.min(lev[i1].inside, lev[i2].inside) < -0.15 * S || Math.abs((B.V0 + B.V1) - (A.V0 + A.V1)) / 2 > 0.45 * S)) continue;
          const sc = Math.abs(dv - 1) + [lev[i1], lev[i2]].filter((b) => 2 * b.half > 2.2 * S).length * 0.5;
          if (!pick || sc < pick.sc) pick = { b1: lev[i1], b2: lev[i2], sc };
        }
        if (!pick) continue;
        const { b1, b2 } = pick;
        // fiecare bară ajunge la amândouă liniile
        // (o masă se oprește la marginea liniei: cerneala de sub linie e a liniei — de aici și jumătatea grosimii ei)
        const ext = [b1, b2].map((b) => [b.lo, b.hi]), hA = A.L.thickness / 2, hB = B.L.thickness / 2;
        if (!ext.every(([l, r]) => l <= A.U + 0.2 * S + hA && r >= B.U - 0.2 * S - hB)) continue;
        const cA = (A.V0 + A.V1) / 2, cB = (B.V0 + B.V1) / 2, off = Math.abs(cB - cA) / S;
        // diez: barele trec de linii de ambele părți; becar: barele se opresc la ele (o casetă închisă) și liniile sunt
        // decalate. (Barele decid: liniile pot ieși rupte în bucăți, cu capetele măsurate mai prost.)
        const over = ext.every(([l, r]) => l < A.U - 0.08 * S && r > B.U + 0.08 * S);
        const kind = over ? 'diez' : off >= 0.45 && off <= 1.6 ? 'becar' : off < 0.45 ? 'diez' : null;
        if (!kind) continue;
        // completat de o linie de portativ: doar un diez a cărui bară ADEVĂRATĂ trece de ambele linii și e paralelă cu
        // linia (barele unui diez sunt paralele; înclinarea lor, plus zgomotul unei mase mici, rămâne sub 40°)
        if ((b1.staff || b2.staff) && !(b1.staff && b2.staff)) { const real = b1.staff ? b2 : b1; if (!over || angDiff(real.axis, th) > 40 * DEG) continue; }
        pairs.push({ A, B, kind, b1, b2, du, score: pick.sc + du / S });
      }
    }
    pairs.sort((p, q) => p.score - q.score);
    for (const { A, B, kind, b1, b2 } of pairs) {
      if (accLine.has(A.id) || accLine.has(B.id)) continue;
      accLine.add(A.id); accLine.add(B.id); A.lineIds.concat(B.lineIds).forEach((id) => accLine.add(id));
      for (const b of [b1, b2]) if (!b.staff) (b.kind === 'masă' ? accBarMass : accBarLine).add(b.id); // (barele lui nu sunt grinzi)
      accidentals.push({ kind, lineIds: A.lineIds.concat(B.lineIds), bars: [b1, b2].map((b) => ({ kind: b.kind, id: b.id })), U: (A.U + B.U) / 2, V: (b1.V + b2.V) / 2, staff: A.staff, S: A.S });
    }

    // --- candidații de tijă: filtrare rapidă (lungime, poziție față de portativ, nu bară de măsură, subțire cât
    // tijele paginii — o tijă e o trăsătură dreaptă și subțire, nu bucăți dintr-un arc gros), apoi capetele ---
    const tStem = median(perpLines.filter((A) => A.len >= o.stemLen[0] && !barIds.has(A.id) && !accLine.has(A.id)).map((A) => A.L.thickness));
    const cands = [];
    for (const A of perpLines) {
      if (accLine.has(A.id) || barIds.has(A.id) || A.len < 1.5 || A.len > o.stemLen[1]) continue;
      if (Math.min(A.ends[0].pv, A.ends[1].pv) > o.headZone + 1 || Math.max(A.ends[0].pv, A.ends[1].pv) < -o.headZone - 1) continue;
      if (A.L.thickness > Math.max(2 * tStem, tStem + 0.08 * A.S)) continue;
      const r = inspectCand(A);
      cands.push({ A, S: A.S, found: r.found, bulbs: r.bulbs, total: r.total });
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
      if (L.closed || staffLike.has(L.id) || L.type !== 'straight' || !(L.length > 0) || accLine.has(L.id) || accBarLine.has(L.id)) continue;
      const a = axial(L); if (angDiff(a, th) > o.beamAngle * DEG) continue;
      const e = endsOf(L), mx = (e[0][0] + e[1][0]) / 2, my = (e[0][1] + e[1][1]) / 2, S = provAt(mx, my).St.S;
      if (L.thickness < Math.max(o.beamThick * S, o.beamVsStem * stemT) || L.length < 0.5 * S || inHead(mx, my)) continue;
      beamCand.push({ kind: 'linie', id: L.id, p: e[0], q: e[1], t: L.thickness, S });
    }
    for (const M of masses) {
      if (accBarMass.has(M.id)) continue;
      const sh = shapeOf(M); if (!sh || angDiff(sh.axis, th) > o.beamAngle * DEG) continue;
      const S = provAt(sh.cx, sh.cy).St.S;
      if (2 * sh.a < 0.8 * S || sh.a < 2.5 * sh.b || 2 * sh.b < Math.max(o.beamThick * S, o.beamVsStem * stemT)) continue;
      const cx = Math.cos(sh.axis) * sh.a, cy = Math.sin(sh.axis) * sh.a;
      if (onStaffLine([sh.cx - cx, sh.cy - cy], [sh.cx + cx, sh.cy + cy], sh.axis, 2 * sh.b)) continue; // (tot linia portativului)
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
      const bF = [0, 1].map((e) => beamsAtFree(A, e)); // grinzile dacă e e capătul liber
      // pe capătul cu grindă, nicio masă nu e cap de notă în zona grinzilor (la mai puțin de 1.2 S de grinda cea mai
      // interioară): acolo stau literele / ornamentele scrise peste grindă (un „tr”), nu capete
      const fromHead = (f, e) => (e === 1 ? f.s : c.total - f.s); // poziția pe tijă, de la capătul opus lui e
      // (grinda cea mai interioară a teancului de la capătul e: de la cea exterioară spre interior, cât timp sunt la
      //  ≤ 1.2 S una de alta — nu o grindă de la celălalt capăt al tijei)
      const stackOf = (gs) => { const st = gs.slice().sort((p2, q2) => q2.s - p2.s); let k = 0; while (k + 1 < st.length && st[k].s - st[k + 1].s <= 1.2 * S) k++; return st.slice(0, st.length ? k + 1 : 0); };
      const stack = bF.map(stackOf);
      // (o „grindă” care e chiar pata capului — o masă cu centrul în elipsa lui — nu-l poate scoate din joc; la capătul
      //  lui, nici o linie care îi trece prin centru: acolo nu e un teanc de grinzi, ci capete lipite topite de extractor
      //  într-o bară. Spre capătul cu grinzi, o bară care trece printr-o masă — bara literei t peste r — rămâne grindă.)
      const sameBlob = (g, f, atEnd) => {
        if (g.c.kind !== 'masă') return atEnd && distToSeg(f.sh.cx, f.sh.cy, g.c.p[0], g.c.p[1], g.c.q[0], g.c.q[1]) <= Math.max(g.c.t / 2, 0.25 * S);
        const dx = (g.c.p[0] + g.c.q[0]) / 2 - f.sh.cx, dy = (g.c.p[1] + g.c.q[1]) / 2 - f.sh.cy, ca = Math.cos(f.sh.axis), sa = Math.sin(f.sh.axis);
        return ((dx * ca + dy * sa) / f.sh.a) ** 2 + ((-dx * sa + dy * ca) / f.sh.b) ** 2 <= 1;
      };
      const inBeamZone = (f, e, atEnd) => { const st = stackOf(bF[e].filter((g) => !sameBlob(g, f, atEnd))); return st.length > 0 && fromHead(f, e) >= st[st.length - 1].s - 1.2 * S; };
      const fE = [0, 1].map((e) => found.filter((f) => f.near && f.e === e && !inBeamZone(f, e, true)));
      const lineB = (e) => bF[e].some((g) => g.c.kind === 'linie');
      let he = null;
      if (fE[0].length && !fE[1].length) he = 0;
      else if (fE[1].length && !fE[0].length) he = 1;
      else if (fE[0].length && fE[1].length) {
        if (lineB(1) && !lineB(0)) he = 0; else if (lineB(0) && !lineB(1)) he = 1;
        else if (bF[1].length && !bF[0].length) he = 0; else if (bF[0].length && !bF[1].length) he = 1;
        else he = fE[1].length > fE[0].length ? 1 : fE[0].length > fE[1].length ? 0 : (Math.max(...fE[1].map((f) => f.M.area || 0)) > Math.max(...fE[0].map((f) => f.M.area || 0)) ? 1 : 0);
      } else if (bF[0].length || bF[1].length) he = stack[1].length >= stack[0].length ? 0 : 1; // fără capete: opus teancului mai mare de grinzi
      if (he === null) continue;
      // o tijă de notă are la capătul cu capete cel puțin un cap cu chiralitatea unei note (jos-stânga / sus-dreapta);
      // o trăsătură cu o masă doar pe partea „interzisă” (litera t lângă r, un bemol) nu e tijă (secunda lipită, cu pata
      // centrată pe tijă, trece)
      if (fE[he].length && !fE[he].some((f) => chiralOK(A, f) || Math.abs(Ucoord(f.sh.cx, f.sh.cy) - A.U) < 0.3 * S)) continue;
      // sub lungimea obișnuită a unei tije: doar cu cap la un capăt ȘI grindă la celălalt (ascunsă parțial sub amândouă)
      if (A.len < o.stemLen[0] && !(fE[he].length && bF[1 - he].length)) continue;
      const stem = { id: A.id, lineId: A.id, lineIds: A.lineIds, staff: A.staff, S, x1: A.ends[0].x, y1: A.ends[0].y, x2: A.ends[1].x, y2: A.ends[1].y, U: A.U, len: A.len, thickness: A.L.thickness, heads: [], beams: [], beamCount: 0, headEnd: he, accidentals: [], ends: A.ends };
      // capetele: cele de la capătul cu capete și, de-a lungul tijei, cele la cel puțin 2 S de capătul liber (un acord
      // cu tija vizibilă pe lângă capete); lângă capătul liber stau grinzile și steagurile, nu capete
      const sFree = he === 1 ? 0 : c.total;
      // (de-a lungul tijei, niciuna din zona teancului de grinzi de la capătul liber)
      const mine = found.filter((f) => (f.near && f.e === he) || (Math.abs(f.s - sFree) >= 2.0 * S && !inBeamZone(f, 1 - he)));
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
    // un cap gol nu are o linie perpendiculară care să-i treacă prin gaură (tija unei note goale se prinde de marginea
    // capului): o „gaură” străbătută de o tijă e bucla dintre tijă și steagul ei, ori cutia unei alterații
    const pierced = (cx, cy, S) => perpLines.some((A2) => {
      const [P0, P1] = A2.ends, l = Math.hypot(P1.x - P0.x, P1.y - P0.y) || 1, ux = (P1.x - P0.x) / l, uy = (P1.y - P0.y) / l;
      const t = (cx - P0.x) * ux + (cy - P0.y) * uy, lat = Math.abs((cx - P0.x) * uy - (cy - P0.y) * ux);
      return lat < 0.35 * S && t > 0.3 * S && t < l - 0.3 * S;
    });
    const hollowPierced = (M, sh, S) => (M.hollow || M.centerEmpty) && pierced(sh.cx, sh.cy, S);
    for (const st of stems) st.heads = st.heads.filter((k) => !((heads[k].hollow || heads[k].centerEmpty) && pierced(heads[k].x, heads[k].y, st.S)));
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
          const sh = headShaped(M, S); if (!sh || hollowPierced(M, sh, S)) continue;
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

    const staffS = (k) => staves[k].S;
    const stemById = new Map(stemsOut.map((s) => [s.id, s]));
    const usedLine = new Set([...staffRow, ...barIds, ...accLine]);
    stemsOut.forEach((s) => (s.lineIds || [s.lineId]).forEach((id) => usedLine.add(id)));
    const usedMass = new Set(headsOut.filter((h) => h.massId !== null).map((h) => h.massId));
    // distanța de la un punct la cea mai apropiată tijă (segmentul ei)
    const nearStem = (x, y) => { let d = Infinity; for (const s of stemsOut) d = Math.min(d, distToSeg(x, y, s.x1, s.y1, s.x2, s.y2)); return d; };

    // --- 6. STEAGURI pe tijele fără grindă: ce se prinde de capătul liber, spre dreapta (sensul timpului) ---
    // (a) o „grindă” prinsă de o singură tijă, fără nicio grindă comună cu alte tije, e de fapt un steag;
    // (b) liniile (curbe sau drepte) și masele lipite de porțiunea liberă a tijei (ultimii ~2.5 S), întinse spre dreapta;
    // steagurile se numără după locul unde se prind de tijă (la ≥ 0.5 S unul de altul), ca grinzile suprapuse.
    const flagBeam = new Set();
    for (const s of stemsOut) {
      // (doar notele cu cap plin au steaguri: o doime nu are niciodată)
      if (!s.heads.length || !s.freePoint || s.heads.every((k) => headsOut[k].hollow || headsOut[k].centerEmpty)) { s.flagCount = 0; continue; }
      const own = s.beams.map((b) => beamsOut.find((B) => B.id === b)).filter(Boolean);
      const solo = own.length && own.every((B) => B.stems.length === 1);
      if (own.length && !solo) { s.flagCount = 0; continue; }
      const S = staffS(s.staff), [fx, fy] = s.freePoint, [hx, hy] = s.headPoint, ls = Math.hypot(fx - hx, fy - hy) || 1, ex = (fx - hx) / ls, ey = (fy - hy) / ls;
      const back = (x, y) => (fx - x) * ex + (fy - y) * ey; // depărtarea de capătul liber, spre capete
      // fiecare steag traversează O DATĂ dreapta paralelă cu tija, la ~0.4 S spre dreapta (coada lui nu se mai întoarce
      // până acolo): locurile de traversare, în S de la capătul liber, despărțite de ≥ 0.45 S = steaguri distincte
      const att = [], probeU = s.u + 0.4;
      const crossings = (pts) => { // traversările dreptei u = probeU de o polilinie (în S de la capătul liber)
        const out = [];
        for (let k = 1; k < pts.length; k++) {
          const ua = project(pts[k - 1][0], pts[k - 1][1], s.staff).u, ub = project(pts[k][0], pts[k][1], s.staff).u;
          if ((ua - probeU) * (ub - probeU) > 0 || ua === ub) continue;
          const t = (probeU - ua) / (ub - ua), x = pts[k - 1][0] + t * (pts[k][0] - pts[k - 1][0]), y = pts[k - 1][1] + t * (pts[k][1] - pts[k - 1][1]);
          out.push(back(x, y) / S);
        }
        return out;
      };
      const addCross = (pts, src) => { for (const c of crossings(pts)) if (c >= -0.4 && c <= 2.6) att.push({ s: c, src }); };
      if (solo) own.forEach((B) => { flagBeam.add(B.id); addCross([[B.x1, B.y1], [B.x2, B.y2]], { kind: 'grindă', id: B.id }); if (!att.some((q) => q.src.id === B.id)) att.push({ s: Math.min(2.5, Math.max(0, back((B.x1 + B.x2) / 2, (B.y1 + B.y2) / 2) / S)), src: { kind: 'grindă', id: B.id } }); });
      // un steag pornește din capătul liber al tijei: se iau doar traseele prinse de tijă (la ≤ 0.3 S) în lanțul care
      // pleacă de acolo — primul la ≤ 1 S de capăt, fiecare următor la ≤ 1 S de cel dinainte (steagurile suprapuse);
      // o bară care taie tija mai departe (mijlocul unui diez, bara literei t) nu e steag
      const a0 = [fx - 2.5 * S * ex, fy - 2.5 * S * ey], a1 = [fx + 0.3 * S * ex, fy + 0.3 * S * ey];
      const items = [];
      for (const L of lines) {
        if (usedLine.has(L.id) || L.closed || !(L.length >= 0.3 * S) || L.length > 4 * S) continue;
        const p = L.points || []; if (!p.length) continue;
        let dmin = Infinity, sAt = 0, umin = Infinity, umax = -Infinity;
        for (const q of p) {
          const d = distToSeg(q[0], q[1], hx, hy, a1[0], a1[1]); if (d < dmin) { dmin = d; sAt = back(q[0], q[1]) / S; }
          const uq = project(q[0], q[1], s.staff).u - s.u; umin = Math.min(umin, uq); umax = Math.max(umax, uq);
        }
        if (dmin > 0.3 * S + (L.thickness || 0) / 2 || umin < -0.3 || umax > 2) continue; // lipit de tijă, spre dreapta, nu departe
        items.push({ at: sAt, pts: p, src: { kind: 'linie', id: L.id } });
      }
      for (const M of massGrid(a0[0], a0[1], a1[0], a1[1], 1.2 * S)) {
        if (usedMass.has(M.id) || (M.area || 0) < 0.05 * S * S || !M.bbox) continue;
        const sh = shapeOf(M); if (!sh || distToSeg(sh.cx, sh.cy, hx, hy, a1[0], a1[1]) > sh.a + 0.2 * S) continue;
        const [x0, y0, x1, y1] = M.bbox, us = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => project(x, y, s.staff).u);
        if (Math.min(...us) > probeU || Math.max(...us) < probeU || Math.min(...us) < s.u - 0.3) continue;
        items.push({ at: back(sh.cx, sh.cy) / S, mass: back(sh.cx, sh.cy) / S, src: { kind: 'masă', id: M.id } });
      }
      items.sort((p2, q2) => p2.at - q2.at);
      let reach = att.length ? Math.max(...att.map((q) => q.s)) : 0; // (steagurile venite din „grinzi” ale unei singure tije)
      for (const it of items) {
        if (it.at > reach + 1.0) break;
        reach = Math.max(reach, it.at);
        if (it.pts) addCross(it.pts, it.src); else if (it.mass >= -0.4 && it.mass <= 2.6) att.push({ s: it.mass, src: it.src });
      }
      att.sort((p2, q2) => p2.s - q2.s);
      let n = 0, last = -Infinity; for (const a of att) { if (a.s - last >= 0.45) { n++; last = a.s; } }
      s.flagCount = Math.min(n, 5); s.flags = att.map((a) => a.src);
      if (solo) { s.beams = []; s.beamCount = 0; }
    }
    const beamsFinal = beamsOut.filter((B) => !flagBeam.has(B.id));
    const beamStemFinal = beamStemOut.filter((l) => !flagBeam.has(l.beamId));
    const beamGroupsFinal = beamGroupsOut.map((g) => g.filter((id) => (stemById.get(id) || {}).beams && stemById.get(id).beams.length)).filter((g) => g.length);
    beamsFinal.forEach((B) => (B.lineIds || []).forEach((id) => usedLine.add(id)));
    stemsOut.forEach((s) => (s.flags || []).forEach((f) => { if (f.kind === 'linie') usedLine.add(f.id); if (f.kind === 'masă') usedMass.add(f.id); }));
    beamsFinal.forEach((B) => (B.massIds || []).forEach((id) => usedMass.add(id)));

    // --- 7. NOTE ÎNTREGI: mase goale, ovale, cât un cap de notă, libere (fără tijă), în banda portativului; în afara
    // portativului (|v| ≥ 3) o notă stă pe / lângă linii suplimentare: cel puțin cea mai apropiată de portativ există ---
    const wholeNotes = [];
    const ledgerAt = (k, u, kk) => lines.some((L) => {
      if (L.type !== 'straight' || L.closed || staffRow.has(L.id)) return false;
      const S = staffS(k); if (L.length < 1.0 * S || L.length > 4 * S || L.thickness > o.stemThick * S || angDiff(axial(L), th) > 5 * DEG) return false;
      const e = endsOf(L), q = project((e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2, k);
      return Math.abs(q.u - u) <= 1.2 && Math.abs(q.v - kk) <= 0.25;
    });
    const ledgersOK = (k, u, v) => Math.abs(v) < 2.75 || ledgerAt(k, u, 3 * Math.sign(v));
    const freeOf = (x, y, r) => nearStem(x, y) > r && !headsOut.some((h) => Math.hypot(h.x - x, h.y - y) < 0.8 * staffS(h.staff));
    const wholeCand = masses.filter((M) => !usedMass.has(M.id) && (M.hollow || M.centerEmpty));
    for (const L of lines) { // un inel găsit de extractor ca o curbă închisă: masa lui, din inspecția locală
      if (!L.closed || !P.inspectRegion || usedLine.has(L.id)) continue;
      const p = L.points; let cx = 0, cy = 0; for (const q of p) { cx += q[0]; cy += q[1]; } cx /= p.length; cy /= p.length;
      const S = provAt(cx, cy).St.S; if (!(L.length > 2 * S && L.length < 7 * S)) continue;
      const M = (P.inspectRegion(cx, cy, 1.4 * S) || [])[0]; if (M && (M.hollow || M.centerEmpty)) wholeCand.push(Object.assign({}, M, { lineId: L.id }));
    }
    // (un inel rupt de extractor în bucăți scurte, groase: sonda locală la grupurile de bucăți libere, cât un cap)
    if (P.inspectRegion) {
      const pts = [];
      for (const L of lines) {
        if (usedLine.has(L.id) || L.closed || !(L.length > 0)) continue;
        const e = endsOf(L), mx = (e[0][0] + e[1][0]) / 2, my = (e[0][1] + e[1][1]) / 2, S = provAt(mx, my).St.S;
        if (L.length <= 2.5 * S && L.thickness >= 0.12 * S) pts.push([mx, my, S]);
      }
      for (const M of masses) if (!usedMass.has(M.id)) pts.push([M.x, M.y, provAt(M.x, M.y).St.S]);
      const seen = [];
      for (const [x, y, S] of pts) {
        if (seen.some(([a2, b2]) => Math.hypot(a2 - x, b2 - y) < 0.9 * S)) continue;
        const near2 = pts.filter(([a2, b2]) => Math.hypot(a2 - x, b2 - y) <= 1.2 * S);
        if (near2.length < 2) continue;
        const cx = near2.reduce((s2, q) => s2 + q[0], 0) / near2.length, cy = near2.reduce((s2, q) => s2 + q[1], 0) / near2.length;
        const q = project(cx, cy, provAt(cx, cy).k); if (Math.abs(q.v) > o.headZone || q.u < o.clefZone || nearStem(cx, cy) < 0.9 * S) continue;
        seen.push([cx, cy]);
        const M = (P.inspectRegion(cx, cy, 1.3 * S) || [])[0];
        // (liberă: nu atinge marginea sondei — nu se continuă cu altă trăsătură)
        if (M && (M.hollow || M.centerEmpty) && M.bbox && Math.max(Math.abs(M.bbox[0] - cx), Math.abs(M.bbox[2] - cx), Math.abs(M.bbox[1] - cy), Math.abs(M.bbox[3] - cy)) < 1.3 * S - 1) wholeCand.push(Object.assign({}, M, { probe: true }));
      }
    }
    for (const M of wholeCand) {
      const sh = shapeOf(M); if (!sh) continue;
      const pa = provAt(sh.cx, sh.cy), S = pa.St.S, maj = 2 * sh.a / S, min = 2 * sh.b / S;
      // (cât un cap de notă, ceva mai lat: ~1.6 × 1.1 S, cu inelul gros — nu cârligul mic al unei pauze)
      if (maj < 1.25 || maj > 2.2 || min < 0.75 || min > 1.6 || maj > 2.2 * min || (M.area || 0) < 0.3 * S * S) continue;
      // (un inel cu o singură gaură, CENTRATĂ — nu bucla unei cifre sau a unei chei, cu gaura într-o parte)
      const hE = M.holeEllipse; if (!hE || Math.hypot(hE.cx - sh.cx, hE.cy - sh.cy) > 0.15 * S || Math.max(hE.a, hE.b) < 0.25 * sh.a) continue;
      const q = project(sh.cx, sh.cy, pa.k); if (Math.abs(q.v) > o.headZone || q.u < o.clefZone || !ledgersOK(pa.k, q.u, q.v)) continue;
      if (!freeOf(sh.cx, sh.cy, sh.a + 0.3 * S) || accidentals.some((A) => A.bulb && Math.hypot(A.bulb.x - sh.cx, A.bulb.y - sh.cy) < S)) continue;
      // (liberă: nicio linie perpendiculară pe portativ — tijă negăsită, trăsătura unei chei sau a unei cifre — n-o atinge)
      if (perpAll.some((A) => A.len >= 1.5 && distToSeg(sh.cx, sh.cy, A.ends[0].x, A.ends[0].y, A.ends[1].x, A.ends[1].y) < sh.a + 0.2 * S)) continue;
      if (wholeNotes.some((w) => Math.hypot(w.x - sh.cx, w.y - sh.cy) < 0.8 * S)) continue;
      const h = { id: headsOut.length, x: sh.cx, y: sh.cy, staff: pa.k, u: q.u, v: q.v, pos: Math.round(2 * q.v) / 2, hollow: true, centerEmpty: !!M.centerEmpty, massId: M.lineId === undefined && !M.probe ? M.id : null, lineId: M.lineId === undefined ? null : M.lineId, area: (M.area || 0) / (S * S), size: [maj, min], axis: sh.axis, split: false, stems: [], whole: true };
      headsOut.push(h); if (h.massId !== null) usedMass.add(h.massId); if (h.lineId !== null) usedLine.add(h.lineId);
      wholeNotes.push({ id: wholeNotes.length, headId: h.id, x: h.x, y: h.y, staff: h.staff, u: h.u, v: h.v, pos: h.pos, massId: h.massId, lineId: h.lineId });
      // (bucățile ei nu mai sunt libere: nici punct, nici pauză)
      for (const L of lines) if (!usedLine.has(L.id) && !L.closed && L.points && L.points.every((pt) => Math.hypot(pt[0] - h.x, pt[1] - h.y) <= sh.a + 0.2 * S)) usedLine.add(L.id);
      for (const M2 of masses) if (Math.hypot(M2.x - h.x, M2.y - h.y) <= sh.a) usedMass.add(M2.id);
    }

    // --- 8. PUNCTE DE PRELUNGIRE: mase mici, pline, rotunde, libere, imediat la DREAPTA capului (0.15–1.8 S de marginea
    // lui), la aceeași înălțime — sau, pentru un cap pe linie, în spațiul vecin (± 0.5 S). Un punct deasupra / dedesubtul
    // unui cap (staccato) nu e de prelungire. Al doilea punct (dublu) e la dreapta primului, la aceeași înălțime. ---
    const dotCand = [];
    for (const M of masses) {
      if (usedMass.has(M.id) || M.hollow) continue;
      const sh = shapeOf(M); if (!sh) continue;
      const pa = provAt(sh.cx, sh.cy), S = pa.St.S, A = (M.area || 0) / (S * S);
      if (A < 0.03 || A > 0.3 || 2 * sh.a > 0.7 * S || sh.a > 1.8 * sh.b) continue;
      if (nearStem(sh.cx, sh.cy) < 0.35 * S) continue;
      const q = project(sh.cx, sh.cy, pa.k); if (Math.abs(q.v) > o.headZone) continue;
      dotCand.push({ M, x: sh.cx, y: sh.cy, staff: pa.k, u: q.u, v: q.v, used: false });
    }
    const halfW = (h) => { const S = staffS(h.staff), a = h.size[0] * S / 2, b = h.size[1] * S / 2, ph = h.axis - th; return Math.hypot(a * Math.cos(ph), b * Math.sin(ph)) / S; };
    const staccato = (d) => headsOut.some((h) => h.staff === d.staff && Math.abs(h.u - d.u) <= 0.6 && Math.abs(h.v - d.v) >= 0.6 && Math.abs(h.v - d.v) <= 2.2);
    const dvOK = (h, dv) => { const onLine = Math.abs(h.pos - Math.round(h.pos)) < 0.25; return Math.abs(dv) <= 0.3 || (onLine && Math.abs(Math.abs(dv) - 0.5) <= 0.25); };
    const pairs2 = [];
    for (const h of headsOut) for (const d of dotCand) {
      if (d.staff !== h.staff) continue;
      const du = d.u - h.u - halfW(h), dv = d.v - h.v;
      if (du < 0.15 || du > 1.8 || !dvOK(h, dv) || staccato(d)) continue;
      pairs2.push({ h, d, score: Math.abs(dv) + 0.2 * du });
    }
    pairs2.sort((p2, q2) => p2.score - q2.score);
    const dots = [], headDots = new Map();
    for (const { h, d } of pairs2) {
      if (d.used || headDots.has(h.id)) continue;
      d.used = true; const dd = { id: dots.length, x: d.x, y: d.y, staff: d.staff, u: d.u, v: d.v, head: h.id, order: 1, massId: d.M.id };
      dots.push(dd); headDots.set(h.id, [dd]);
    }
    for (const [hid, list] of headDots) { // al doilea punct
      const f = list[0]; let best = null;
      for (const d of dotCand) { if (d.used || d.staff !== f.staff) continue; const du = d.u - f.u; if (du < 0.3 || du > 1.2 || Math.abs(d.v - f.v) > 0.3) continue; if (!best || du < best.du) best = { d, du }; }
      if (best) { best.d.used = true; const dd = { id: dots.length, x: best.d.x, y: best.d.y, staff: best.d.staff, u: best.d.u, v: best.d.v, head: hid, order: 2, massId: best.d.M.id }; dots.push(dd); list.push(dd); }
    }
    dots.forEach((d) => usedMass.add(d.massId));
    headsOut.forEach((h) => { h.dots = (headDots.get(h.id) || []).length; });

    // --- 9. PAUZE DE MĂSURĂ: un dreptunghi plin, culcat pe portativ, lipit pe O SINGURĂ parte a unei linii de portativ
    // (fără s-o traverseze simetric): atârnat sub linie = pauza întreagă (4 timpi), așezat pe linie = doimea (2 timpi) ---
    const rests = [];
    const restAt = (src, cx, cy, len, thick, axis) => {
      const pa = provAt(cx, cy), S = pa.St.S;
      if (len < 0.7 * S || len > 1.9 * S || thick < 0.2 * S || thick > 0.8 * S || angDiff(axis, th) > 15 * DEG) return;
      const q = project(cx, cy, pa.k); if (Math.abs(q.v) >= 2 || q.u < o.clefZone) return; // în interiorul portativului
      const k = Math.max(-2, Math.min(2, Math.round(q.v))), off = q.v - k, hh = thick / 2 / S;
      if (Math.abs(off) < 0.1 || Math.abs(off) > 0.5 || Math.abs(Math.abs(off) - hh) > 0.2) return; // lipit pe o parte
      if (!freeOf(cx, cy, 0.4 * S) || rests.some((r) => Math.hypot(r.x - cx, r.y - cy) < 0.8 * S)) return;
      if (accidentals.some((A) => Math.hypot(A.U * d0[0] + A.V * n0[0] - cx, A.U * d0[1] + A.V * n0[1] - cy) < 1.2 * S)) return; // nu o bucată de alterație
      rests.push({ id: rests.length, type: 'barRest', beats: off > 0 ? 4 : 2, side: off > 0 ? 'sub linie' : 'peste linie', line: k, x: cx, y: cy, staff: pa.k, u: q.u, v: q.v, source: src });
    };
    for (const M of masses) {
      if (usedMass.has(M.id) || M.hollow || M.centerEmpty) continue;
      const sh = shapeOf(M); if (!sh || sh.a < 1.5 * sh.b) continue;
      restAt({ kind: 'masă', id: M.id }, sh.cx, sh.cy, 2 * sh.a, 2 * sh.b, sh.axis);
    }
    for (const L of lines) {
      if (usedLine.has(L.id) || L.closed || L.type !== 'straight') continue;
      const e = endsOf(L); restAt({ kind: 'linie', id: L.id }, (e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2, L.length + L.thickness, L.thickness, axial(L));
    }

    // --- 10. DURATE (în pătrimi): cap gol cu tijă = 2, întreagă = 4, cap plin = 1 / 2^(grinzi + steaguri); puncte ×1.5, ×1.75
    for (const h of headsOut) {
      const s = h.stems.length ? stemById.get(h.stems[0]) : null;
      let d = h.whole ? 4 : (h.hollow || h.centerEmpty) ? 2 : 1 / 2 ** ((s ? s.beamCount + (s.flagCount || 0) : 0));
      if (!h.whole && !(h.hollow || h.centerEmpty) && s) d = 1 / 2 ** (s.beamCount + (s.flagCount || 0));
      h.duration = d * (h.dots === 1 ? 1.5 : h.dots === 2 ? 1.75 : 1);
    }

    // --- 4b. alterație → cap (→ tijă); armura ---
    const accidentalHead = [], accOut = [];
    const firstHeadU = new Map(); headsOut.forEach((h) => { if (!firstHeadU.has(h.staff) || h.u < firstHeadU.get(h.staff)) firstHeadU.set(h.staff, h.u); });
    accidentals.forEach((A) => {
      const x = A.U * d0[0] + A.V * n0[0], y = A.U * d0[1] + A.V * n0[1];
      const q = project(x, y, A.staff);
      if (q.u < o.clefZone) return; // (în zona cheii nu sunt alterații: bucle și arce ale cheii)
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

    // --- 11. BARE DE MĂSURĂ, MĂSURI, SISTEME ---
    // Barele de lângă una alta (≤ barGroup S) pe același portativ formează o singură bară: simplă, dublă (două subțiri),
    // finală (subțire, apoi groasă, în sensul timpului), de început (groasă, apoi subțire) sau groasă. O bară care trece
    // prin mai multe portative consecutive le pune în același sistem (pian, cor). Fiecare portativ se împarte în măsuri,
    // în ordinea timpului (u).
    const barOut = barlines.map((b) => {
      const S = staffS(b.staves[0]), u = {};
      b.staves.forEach((k) => { u[k] = project((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, k).u; });
      return Object.assign({}, b, { thicknessS: b.thickness / S, u, multi: b.staves.length > 1 });
    });
    const spar = staves.map((_, k) => k), sroot = (k) => { while (spar[k] !== k) { spar[k] = spar[spar[k]]; k = spar[k]; } return k; };
    barOut.forEach((b) => { for (let i = 1; i < b.staves.length; i++) spar[sroot(b.staves[i])] = sroot(b.staves[0]); });
    const vOrder = staves.map((_, k) => k).sort((a2, b2) => sign * (staves[a2].rows[2].a - staves[b2].rows[2].a)); // de sus în jos
    const sysMap = new Map(), systems = [];
    for (const k of vOrder) { const r = sroot(k); if (!sysMap.has(r)) { sysMap.set(r, systems.length); systems.push({ id: systems.length, staves: [] }); } systems[sysMap.get(r)].staves.push(k); }
    const systemOf = (k) => sysMap.get(sroot(k));
    const bars = [], measures = [];
    staves.forEach((St, k) => {
      const here = barOut.filter((b) => b.staves.indexOf(k) >= 0).sort((p2, q2) => p2.u[k] - q2.u[k]);
      const groups = [];
      for (const b of here) { const g = groups[groups.length - 1]; if (g && b.u[k] - g[g.length - 1].u[k] <= o.barGroup) g.push(b); else groups.push([b]); }
      const myBars = groups.map((g) => {
        const kinds = g.map((b) => (b.thick ? 'G' : 's')).join('');
        const kind = kinds === 's' ? 'simplă' : kinds === 'G' ? 'groasă' : kinds === 'ss' ? 'dublă' : kinds === 'sG' ? 'finală' : kinds === 'Gs' ? 'început' : 'compusă';
        const B = { id: bars.length, staff: k, system: systemOf(k), kind, barlines: g.map((b) => b.id), u: g.reduce((s2, b) => s2 + b.u[k], 0) / g.length, multi: g.some((b) => b.multi) };
        bars.push(B); return B;
      });
      // măsurile: între bare consecutive (o bară chiar la începutul portativului — linia sistemului — e începutul)
      const uEnd = (St.U1 - St.U0) / St.S, cuts = myBars.filter((B) => B.u > 1.5);
      let prev = { u: 0, id: null }, idx = 0;
      const push = (u0, u1, b0, b1) => { if (u1 - u0 < 1) return; measures.push({ id: measures.length, staff: k, system: systemOf(k), index: ++idx, u0, u1, startBar: b0, endBar: b1, stems: [], heads: [], wholeNotes: [], rests: [], accidentals: [] }); };
      for (const B of cuts) { push(prev.u, B.u, prev.id, B.id); prev = { u: B.u, id: B.id }; }
      if (uEnd - prev.u > 2) push(prev.u, uEnd, prev.id, null);
    });
    const measureAt = (k, u) => measures.find((m) => m.staff === k && u >= m.u0 && u < m.u1) || null;
    stemsOut.forEach((s) => { const m = measureAt(s.staff, s.u); s.measure = m ? m.id : null; if (m) m.stems.push(s.id); });
    headsOut.forEach((h) => { const m = measureAt(h.staff, h.u); h.measure = m ? m.id : null; if (m) m.heads.push(h.id); });
    wholeNotes.forEach((w) => { const m = measureAt(w.staff, w.u); w.measure = m ? m.id : null; if (m) m.wholeNotes.push(w.id); });
    rests.forEach((r) => { const m = measureAt(r.staff, r.u); r.measure = m ? m.id : null; if (m) m.rests.push(r.id); });
    accOut.forEach((a2) => { if (a2.keySignature) return; const m = measureAt(a2.staff, a2.u); a2.measure = m ? m.id : null; if (m) m.accidentals.push(a2.id); });

    return {
      frame, staves: stOut.map((s) => Object.assign(s, { system: systemOf(s.id) })), systems, measures, bars, barlines: barOut,
      stems: stemsOut, heads: headsOut, wholeNotes, rests, dots, beams: beamsFinal, accidentals: accOut,
      beamGroups: beamGroupsFinal,
      links: {
        headStem, beamStem: beamStemFinal, accidentalHead,
        headDot: dots.map((d) => ({ headId: d.head, dotId: d.id, order: d.order })),
        stemFlag: stemsOut.filter((s) => s.flagCount).map((s) => ({ stemId: s.id, flagCount: s.flagCount })),
      },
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
