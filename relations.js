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
    stemLen: [1.8, 11],    // lungimea tijei, în S (cu 4–5 grinzi, de la o notă joasă până la teancul de grinzi, trece de 8 S)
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
      // (o linie de portativ scanată „sare” între 1 și 2 eșantioane: bucățile ei rămân până la 2.5 × grosimea rândului;
      //  cioturile de grindă, de ~4 ori mai groase, nu)
      const tRow = wMedian(R0.ps), R = { ps: R0.ps.filter((P) => P.t <= 2.5 * tRow) };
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
    // (grosimile: la fel de subțiri față de pasul dintre rânduri — o linie de 1 px și una de 2 px, pe o scanare care
    //  „sare” o jumătate de pixel, sunt aceeași linie de portativ; toleranța e relativă la pas, nu în pixeli)
    const similar = (A, B, gap) => overlap(A, B) >= 0.5 && Math.min(A.cover, B.cover) >= o.staffCover * Math.max(A.cover, B.cover) && Math.max(A.t, B.t) <= 2.5 * Math.min(A.t, B.t) + 0.25 * gap;
    const used = new Set(), staves = [];
    for (let i = 0; i < rowInfo.length; i++) {
      if (used.has(i)) continue;
      const A = rowInfo[i];
      // al doilea rând: primul rând de sub A, asemănător (lungime, grosime, aceeași porțiune de portativ)
      let j = -1;
      for (let k = i + 1; k < rowInfo.length; k++) { if (used.has(k)) continue; if (similar(A, rowInfo[k], rowInfo[k].v - A.v)) { j = k; break; } }
      if (j < 0) continue;
      const g = rowInfo[j].v - A.v, pick = [i, j];
      for (let m = 2; m < 5; m++) { // următoarele trei, la pasul g
        const want = A.v + m * g; let best = -1, bd = o.staffEq * g;
        for (let k = pick[pick.length - 1] + 1; k < rowInfo.length && rowInfo[k].v <= want + bd; k++) {
          if (used.has(k) || !similar(A, rowInfo[k], g)) continue;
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
    const empty = { frame: { theta: th / DEG, thetaStaff: null, S: null, sign: 1, orientation: 'nedeterminată' }, staves: [], systems: [], measures: [], bars: [], barlines: [], stems: [], heads: [], wholeNotes: [], rests: [], dots: [], beams: [], accidentals: [], ties: [], slurs: [], ledgerLines: [], beamGroups: [], links: { headStem: [], beamStem: [], accidentalHead: [], headDot: [], stemFlag: [], tie: [], slur: [] }, stats: { ms: Date.now() - t0 } };
    if (!staves.length) return empty;
    const d0 = [Math.cos(th), Math.sin(th)], n0 = [-d0[1], d0[0]];
    // imaginea (opțională, doar citită): nivelul de gri într-un punct (0 = negru, 1 = alb)
    const img = o.image || null;
    const grayAt = !img ? null : img.gray
      ? (x, y) => { x = Math.round(x); y = Math.round(y); return x < 0 || y < 0 || x >= img.width || y >= img.height ? 1 : img.gray[y * img.width + x]; }
      : (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= img.width || y >= img.height) return 1; const i = 4 * (y * img.width + x), D = img.data; return (0.299 * D[i] + 0.587 * D[i + 1] + 0.114 * D[i + 2]) / 255; };
    // lățimea cernelii în (x, y), măsurată pe direcția (nx, ny): cât de departe merge negrul de o parte și de alta
    // (centrul poate fi la o fracțiune de pixel lângă trăsătură: se caută cel mai apropiat negru, ± 1 px)
    const inkWidth = (x, y, nx, ny, maxW) => {
      let c = null; for (const t of [0, 0.5, -0.5, 1, -1]) if (grayAt(x + t * nx, y + t * ny) < 0.5) { c = t; break; }
      if (c === null) return 0;
      let a = c, b = c; while (b - c < maxW && grayAt(x + (b + 0.25) * nx, y + (b + 0.25) * ny) < 0.5) b += 0.25;
      while (c - a < maxW && grayAt(x + (a - 0.25) * nx, y + (a - 0.25) * ny) < 0.5) a -= 0.25;
      return b - a + 0.25;
    };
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
    const mkChain = (ch) => {
      const top = ch.reduce((a, b) => (b.V0 < a.V0 ? b : a)), bot = ch.reduce((a, b) => (b.V1 > a.V1 ? b : a)), main = ch.reduce((a, b) => (b.L.length > a.L.length ? b : a));
      const length = Math.hypot(bot.pe[1].x - top.pe[0].x, bot.pe[1].y - top.pe[0].y);
      const mx = (top.pe[0].x + bot.pe[1].x) / 2, my = (top.pe[0].y + bot.pe[1].y) / 2, pa = provAt(mx, my), St = pa.St, S = St.S;
      const ends = [top.pe[0], bot.pe[1]].map((q) => Object.assign({}, q, { pv: staffPosProv(St, q.U, q.V) }));
      if (length < 1.2 * S) return null;
      const ca = ((Math.atan2(ends[1].y - ends[0].y, ends[1].x - ends[0].x) % Math.PI) + Math.PI) % Math.PI;
      if (angDiff(ca, th + Math.PI / 2) > o.stemAngle * DEG) return null;
      const thick = median(ch.map((q) => q.L.thickness));
      const L = ch.length === 1 ? main.L : { id: main.L.id, type: 'straight', thickness: thick, length };
      return { L, id: main.L.id, lineIds: ch.map((q) => q.L.id), pieces: ch.slice().sort((a, b) => a.V0 - b.V0), staff: pa.k, S, ends, U: (ends[0].U + ends[1].U) / 2, V0: ends[0].V, V1: ends[1].V, len: length / S };
    };
    const perpAll = [];
    for (const ch of chains.values()) { const A = mkChain(ch); if (A) perpAll.push(A); }
    // (o tijă la capătul unui grup se topește cu capetele grinzilor care se opresc în ea: extractorul îi măsoară
    //  grosimea împreună cu ele. Grosimea adevărată a trăsăturii e cea din porțiunile ei libere: cvartila de jos a
    //  lățimilor de cerneală de-a lungul ei, din imagine)
    const inkThick = (A) => {
      if (A.tInk !== undefined) return A.tInk;
      const [p, q] = A.ends, l = Math.hypot(q.x - p.x, q.y - p.y) || 1, nx = -(q.y - p.y) / l, ny = (q.x - p.x) / l, ws = [];
      for (let t = 0.1; t <= 0.9001; t += 0.8 / Math.max(4, Math.round(l / 2))) { const w = inkWidth(p.x + t * (q.x - p.x), p.y + t * (q.y - p.y), nx, ny, A.S); if (w > 0) ws.push(w); }
      ws.sort((x, y) => x - y);
      return (A.tInk = ws.length >= 4 ? ws[Math.floor(ws.length / 4)] : null);
    };
    const thinByInk = (A, lim) => { if (!grayAt || A.L.thickness <= lim) return false; const t = inkThick(A); if (t === null || t > lim) return false; A.L = Object.assign({}, A.L, { thickness: t, inkThickness: true }); return true; };
    // (capătul vizibil al unei tije nu e mereu capătul ei: extractorul o poate opri la o linie de portativ pe care o
    //  traversează chiar lângă cap, ori în mijlocul teancului de grinzi. Cerneala continuă pe axa ei: capătul se mută
    //  până unde se termină cerneala, cel mult 3 S — prin cap, prin tot teancul de grinzi de la capătul liber)
    // (capătul unei bucăți văzute într-o grindă e tras lateral de cerneala grinzii: axa ei e puțin strâmbă. Când pe
    //  axă nu mai e cerneală, firul se caută alături — la cel mult 2 px de unde a fost și 0.3 S de axă, o dungă
    //  îngustă cât o tijă, nu marginea unei grinzi — și se urmează de acolo)
    const extendInk = (A) => {
      if (!grayAt) return A;
      const lim = Math.max(1.5, 0.3 * A.S), narrow = Math.max(0.35 * A.S, 2.5);
      const ends = A.ends.map((E, e) => {
        const F = A.ends[1 - e], l = Math.hypot(E.x - F.x, E.y - F.y) || 1, ux = (E.x - F.x) / l, uy = (E.y - F.y) / l;
        const at = (t, w) => [E.x + (t + 0.5) * ux - w * uy, E.y + (t + 0.5) * uy + w * ux];
        const ink = (t, w) => grayAt(...at(t, w)) < 0.5;
        // (recentrarea urmărește deriva propriei trăsături: cerneala de la noul centru trebuie să fie, cu un pas
        //  înapoi, legată pe lățime de cea de la vechiul centru; o trăsătură separată de un gol alb — verticala unei
        //  alterații lipite de capul de la capătul tijei — e alt semn, iar tija se termină acolo)
        const joined = (t, a, b) => { for (let w = Math.min(a, b); w <= Math.max(a, b) + 1e-9; w += 0.5) if (!ink(t, w)) return false; return true; };
        // (o tijă subțire poate avea o ruptură albă de tipar: golul scurt — ≤ 0.6 S, pe aceeași axă — se trece doar
        //  dacă dincolo de el cerneala continuă pe axă și ajunge, fără altă întrerupere, la o masă de mărimea unui
        //  cap (≥ 0.7 S de-a lungul tijei); o singură ruptură pe capăt)
        const onAxis = (t, w0) => [0, 0.6, -0.6].map((w) => w0 + w).find((w) => ink(t, w));
        const reachesHead = (t0, w0) => {
          let run = 0;
          for (let t = t0; t < t0 + 2.5 * A.S; t += 0.5) {
            const wc = onAxis(t, w0); if (wc === undefined) return false;
            run = inkWidth(...at(t, wc), -uy, ux, 2 * narrow) > narrow ? run + 0.5 : 0;
            if (run >= 0.7 * A.S) return true;
          }
          return false;
        };
        // (o tijă care se oprește într-o masă — capul ei, o grindă — s-a terminat acolo; dincolo de gol e alt semn,
        //  de pildă tija altei voci pe aceeași axă. Ruptura de tipar e într-o trăsătură subțire.)
        const endsOnMass = (t1, w0) => {
          let run = 0;
          for (let t = t1 - 0.5; t >= Math.max(-0.5, t1 - 0.8 * A.S); t -= 0.5) {
            const wc = onAxis(t, w0); if (wc === undefined) break;
            run = inkWidth(...at(t, wc), -uy, ux, 2 * narrow) > narrow ? run + 0.5 : 0;
            if (run > 0.3 * A.S) return true;
          }
          return false;
        };
        // (pe partea capetelor, tija se termină în ultimul cap traversat: dincolo de el, fără alt cap — al acordului —,
        //  cerneala de pe axă e a altui semn sau o linie de portativ; capătul rămâne la ieșirea din cap)
        let t = 0, w0 = 0, bridged = false, run = 0, headExit = null, headExitW = 0;
        //  (un rând de cap e lat de 0.35–2 S peste axă; o grindă sau o linie de portativ e mai lată — rând neutru, nici nu
        //  adaugă, nici nu rupe; capul ține ≥ 0.65 S de-a lungul tijei)
        const track = (t) => {
          const wc = onAxis(t, w0), wd = wc === undefined ? 0 : inkWidth(...at(t, wc), -uy, ux, 3 * A.S);
          if (wd > 2 * A.S) return;
          if (wd > narrow) run += 0.5; else { if (run >= 0.65 * A.S) { headExit = t; headExitW = w0; } run = 0; }
        };
        while (t < 3 * A.S) {
          track(t);
          if (onAxis(t, w0) === undefined) {
            const w1 = [1, -1, 1.5, -1.5, 2, -2].map((d) => w0 + d).find((w) => Math.abs(w) <= lim && ink(t, w) && inkWidth(...at(t, w), -uy, ux, 2 * narrow) <= narrow && joined(t - 0.5, w0, w));
            if (w1 !== undefined) w0 = w1;
            else {
              let g = 0.5; while (g <= 0.6 * A.S && onAxis(t + g, w0) === undefined) g += 0.5;
              if (bridged || t < 0.5 || g > 0.6 * A.S || endsOnMass(t, w0) || !reachesHead(t + g, w0)) break;
              bridged = true; t += g;
            }
          }
          t += 0.5;
        }
        if (run >= 0.65 * A.S) headExit = null; // (drumul s-a oprit chiar într-un cap)
        if (headExit !== null && headExit < t) { t = headExit; w0 = headExitW; }
        if (t < 0.5) return E;
        // (capătul se abate de la axa măsurată cel mult cât deriva unei tije drepte — ~3° —: recentrarea făcută prin
        //  cerneala lată a unui cap ține drumul pe cerneală, dar nu înclină tija)
        const wE = Math.max(-Math.max(0.5, 0.05 * t), Math.min(Math.max(0.5, 0.05 * t), w0));
        const x = E.x + t * ux - wE * uy, y = E.y + t * uy + wE * ux, U = Ucoord(x, y), V = Vcoord(x, y);
        return Object.assign({}, E, { x, y, U, V, pv: staffPosProv(staves[A.staff], U, V), ink: t });
      });
      if (ends[0] === A.ends[0] && ends[1] === A.ends[1]) return A;
      const len = Math.hypot(ends[1].x - ends[0].x, ends[1].y - ends[0].y) / A.S;
      return Object.assign({}, A, { ends, len, V0: ends[0].V, V1: ends[1].V });
    };
    for (const A of perpAll) {
      if (thinByInk(A, o.stemThick * A.S) || A.L.thickness <= o.stemThick * A.S || !grayAt) continue;
      // (o bucată văzută doar în teancul de grinzi — unde capetele grinzilor o îngroașă — are porțiunea liberă pe
      //  cerneala care continuă pe axa ei: grosimea trăsăturii se măsoară și acolo)
      const E = extendInk(A), t = E !== A ? inkThick(E) : null;
      if (t !== null && t <= o.stemThick * A.S) A.L = Object.assign({}, A.L, { thickness: t, inkThickness: true });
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
    // (liniile groase cât un cap, cu cutia lor — pentru sondele capetelor)
    const thickLines = lines.filter((L) => !L.closed && (L.thickness || 0) >= 0.8 * Math.min(...staves.map((St) => St.S)) && (L.points || []).length).map((L) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of L.points) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); } return { id: L.id, thickness: L.thickness, bb: [x0, y0, x1, y1] }; });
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
      // (un cap găsit deja întreg printre masele reziduale globale, lipit de capăt, scutește sondele acelui capăt — dacă
      //  stă pe partea unei note; o masă pe partea cealaltă, o bucată de grindă dintre tije, nu ascunde capul adevărat)
      for (const M of massGrid(A.ends[0].x, A.ends[0].y, A.ends[1].x, A.ends[1].y, 1.5 * S)) if (headShaped(M, S)) consider(M);
      if (P.inspectRegion) for (const e of [0, 1]) {
        if (found.some((f) => f.near && f.e === e && chiralOK(A, f))) continue;
        const E = A.ends[e], F = A.ends[1 - e], eo = [(E.x - F.x) / total, (E.y - F.y) / total];
        for (const sg of [-1, 1]) for (const M of P.inspectRegion(E.x + 0.45 * S * eo[0] + sg * 0.5 * S * d0[0], E.y + 0.45 * S * eo[1] + sg * 0.5 * S * d0[1], 1.25 * S, A.id) || []) consider(M);
        // (o „linie” groasă cât un cap — un șir de capete vecine urmărit de extractor ca o trăsătură — care trece prin
        //  sondă și nu se termină în ea e scoasă din cerneala sondei, cu tot cu capete; fără niciun cap de notă găsit
        //  — cu chiralitatea unei note —, sonda se repetă cu ea păstrată ca cerneală)
        if (!found.some((f) => f.near && f.e === e && chiralOK(A, f))) {
          const cx = E.x + 0.45 * S * eo[0], cy = E.y + 0.45 * S * eo[1];
          const keep = thickLines.filter((L) => L.id !== A.id && A.lineIds.indexOf(L.id) < 0 && L.bb[0] <= cx + 2 * S && L.bb[2] >= cx - 2 * S && L.bb[1] <= cy + 2 * S && L.bb[3] >= cy - 2 * S && L.thickness >= 0.8 * S).map((L) => L.id);
          if (keep.length) for (const sg of [-1, 1]) for (const M of P.inspectRegion(cx + sg * 0.5 * S * d0[0], cy + sg * 0.5 * S * d0[1], 1.25 * S, A.id, keep) || []) consider(M);
        }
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

    // --- 4b'. ALTERAȚIA DIN CERNEALA LOCALĂ (a doua părere, nefragilă la liniile rupte) ---
    // Glifa = masa de cerneală locală (inspectRegion) din jurul locului; liniile ei verticale se măsoară pe imagine,
    // ca treceri verticale de cerneală (cât de lungi și unde încep / se termină), nu din bucățile extrase de lines.js.
    // Două verticale de lungimi asemănătoare, la 0.3–1.0 S una de alta: aliniate = diez, decalate amândouă în același
    // sens (stânga sus, dreapta jos — becarul e simetric față de centru) = becar. O singură verticală cu o gaură lângă ea
    // = bemol (părere slabă). O verticală care iese din fereastră (± 2.2 S) e o tijă sau o bară, nu a alterației.
    const inkAcc = (pu, pv, S, wU) => {
      if (!grayAt || !P || !P.inspectRegion) return null;
      const XY = (u, v) => [u * d0[0] + v * n0[0], u * d0[1] + v * n0[1]], [cx, cy] = XY(pu, pv);
      const ms = (P.inspectRegion(cx, cy, 1.9 * S) || []).filter((m) => m.area > 0.25 * S * S && m.bbox);
      let g = null, gd = Infinity;
      for (const m of ms) {
        const [a, b, c, d] = m.bbox, P4 = [[a, b], [c, b], [a, d], [c, d]], us = P4.map(([x, y]) => Ucoord(x, y)), vs = P4.map(([x, y]) => Vcoord(x, y));
        const bx = { m, u0: Math.min(...us) - 0.5, u1: Math.max(...us) + 0.5, v0: Math.min(...vs) - 0.5, v1: Math.max(...vs) + 0.5 };
        if (bx.v1 - bx.v0 < 1.2 * S || bx.v1 - bx.v0 > 4.2 * S || bx.u1 - bx.u0 > 2.4 * S) continue;
        const dd = Math.hypot(Math.max(0, bx.u0 - pu, pu - bx.u1), Math.max(0, bx.v0 - pv, pv - bx.v1));
        if (dd < gd) { gd = dd; g = bx; }
      }
      if (gd > 0.8 * S) g = null;
      // (fereastra se centrează pe glifă: locul dat poate fi burta unui bemol sau o bucată a alterației)
      if (g && g.v1 - g.v0 >= 1.5 * S) pv = (g.v0 + g.v1) / 2;
      const u0 = g ? Math.min(g.u0 - 0.4 * S, pu - 0.6 * S) : pu - wU * S, u1 = g ? Math.max(g.u1 + 0.4 * S, pu + 0.6 * S) : pu + wU * S;
      const v0 = pv - 2.2 * S, v1 = pv + 2.2 * S, edge = (r) => r.a <= v0 + 0.6 || r.b >= v1 - 0.6, runs = [];
      for (let u = u0; u <= u1; u += 0.5) {
        let best = null, a = null, gap = 0, last = null;
        for (let v = v0; v <= v1 + 1e-9; v += 0.5) {
          const [X, Y] = XY(u, v);
          if (grayAt(X, Y) < 0.5) { if (a === null) a = v; last = v; gap = 0; }
          else if (a !== null) { gap += 0.5; if (gap > 1) { if (!best || last - a > best.l) best = { a, b: last, l: last - a }; a = null; gap = 0; } }
        }
        if (a !== null && (!best || last - a > best.l)) best = { a, b: last, l: last - a };
        runs.push({ u, r: best || { a: 0, b: 0, l: 0 } });
      }
      const cols = [];
      for (let k = 0; k < runs.length; k++) {
        const r = runs[k].r, L = r.l; if (L < 1.2 * S || L > 3.6 * S || edge(r)) continue;
        if ((k > 0 && runs[k - 1].r.l > L && !edge(runs[k - 1].r)) || (k + 1 < runs.length && runs[k + 1].r.l > L && !edge(runs[k + 1].r))) continue;
        const c = cols[cols.length - 1];
        if (c && runs[k].u - c.u < 0.3 * S) { if (L > c.l) cols[cols.length - 1] = { u: runs[k].u, a: r.a, b: r.b, l: L }; continue; }
        cols.push({ u: runs[k].u, a: r.a, b: r.b, l: L });
      }
      const hole = g && g.m.holeEllipse && g.m.holeArea > 0.03 * S * S;
      let pair = null;
      for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) {
        const du = cols[j].u - cols[i].u; if (du < 0.3 * S || du > 1.0 * S) continue;
        const sc = Math.min(cols[i].l, cols[j].l) - 0.5 * Math.abs(cols[i].l - cols[j].l) - Math.abs(du - 0.6 * S);
        if (!pair || sc > pair.sc) pair = { L: cols[i], R: cols[j], sc };
      }
      if (pair) {
        const offT = (pair.R.a - pair.L.a) / S, offB = (pair.R.b - pair.L.b) / S, m = Math.sign(offT) === Math.sign(offB) ? (Math.abs(offT) + Math.abs(offB)) / 2 : 0;
        // (becarul are verticala stângă urcată și pe cea dreaptă coborâtă — în cadrul portativului, oricum ar fi
        //  rotit; imaginea lui în oglindă nu e o alterație, ci de pildă o tijă cu steagurile lipite de ea)
        if (m >= 0.4 && offT < 0) return null;
        const kind = m >= 0.4 ? 'becar' : 'diez', margin = Math.min(1, Math.abs(m - 0.4) / 0.35);
        return { kind, conf: 0.55 + 0.35 * margin + (hole ? 0.05 : 0), cols: 2, glyph: !!g, hole: !!hole, U: (pair.L.u + pair.R.u) / 2, V: (Math.min(pair.L.a, pair.R.a) + Math.max(pair.L.b, pair.R.b)) / 2, off: [offT, offB], cols2: [pair.L, pair.R], box: g ? { u0: g.u0, u1: g.u1, v0: g.v0, v1: g.v1, holeArea: g.m.holeArea || 0, area: g.m.area } : null };
      }
      if (cols.length && hole) return { kind: 'bemol', conf: 0.45, cols: 1, glyph: true, hole: true, U: cols[0].u, V: pv, off: null };
      return null;
    };

    // --- 4a. DIEZI și BECARI: două linii subțiri paralele, apropiate, + două bare care le leagă ---
    // Perechile se aleg GLOBAL, cele mai strânse întâi (o tijă de lângă un diez nu-i poate „fura” o linie).
    const accidentals = [], accLine = new Set(), accBarLine = new Set(), accBarMass = new Set();
    const byU = perpLines.filter((A) => A.len <= 4 && !barIds.has(A.id)).sort((p, q) => p.U - q.U);
    // (barele, măsurate direct în cerneală, ÎNTRE cele două linii: la rezoluție mică, barele scurte ale unui diez sunt
    //  înghițite de extractor în liniile verticale — nu rămân nici linii, nici mase. Pe fiecare coloană dintre ele,
    //  trecerile de cerneală mai groase decât o linie de portativ (dar sub 0.8 S); o bară = o trecere la aceeași
    //  înălțime (± 0.3 S) pe cel puțin 60% din coloane)
    const inkBarsBetween = (A, B) => {
      if (!grayAt) return [];
      const S = A.S, St = staves[A.staff], XY = (u, v) => [u * d0[0] + v * n0[0], u * d0[1] + v * n0[1]];
      const u0 = A.U + A.L.thickness / 2 + 0.5, u1 = B.U - B.L.thickness / 2 - 0.5;
      const v0 = Math.min(A.V0, B.V0) - 0.3 * S, v1 = Math.max(A.V1, B.V1) + 0.3 * S, tMin = Math.max(0.22 * S, 1.5 * lineT(St));
      const cols = [];
      for (let u = u0; u <= u1 + 1e-9; u += 0.5) {
        const rs = []; let a = null, last = null;
        for (let v = v0; v <= v1 + 1e-9; v += 0.5) {
          if (grayAt(...XY(u, v)) < 0.5) { if (a === null) a = v; last = v; }
          else if (a !== null) { const l = last - a + 0.5; if (l >= tMin && l <= 0.8 * S) rs.push((a + last) / 2); a = null; }
        }
        if (a !== null) { const l = last - a + 0.5; if (l >= tMin && l <= 0.8 * S) rs.push((a + last) / 2); }
        cols.push(rs);
      }
      if (!cols.length) return [];
      const cl = [];
      for (const v of cols.flat().sort((p, q) => p - q)) { const c = cl[cl.length - 1]; if (c && v - c.vs[c.vs.length - 1] <= 0.3 * S) c.vs.push(v); else cl.push({ vs: [v] }); }
      return cl.filter((c) => c.vs.length >= 0.6 * cols.length).map((c) => ({ kind: 'cerneală', id: null, V: median(c.vs), lo: A.U - A.L.thickness / 2, hi: B.U + B.L.thickness / 2, half: (B.U - A.U) / 2, axis: th }));
    };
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
        let lev = []; for (const b of bars.sort((p, q) => p.V - q.V)) { const last = lev[lev.length - 1]; if (last && b.V - last.V < 0.4 * S) { if (better(b, last)) lev[lev.length - 1] = b; } else lev.push(b); }
        // (fără două bare adevărate: barele din cerneală, dintre linii — fără să treacă de ele, diez sau becar decide
        //  decalajul liniilor)
        // (cu barele din cerneală, glifa trebuie să fie întreagă și curată: două verticale de lungimi apropiate — o tijă
        //  lângă linia unui bemol sau a unui steag nu e —, exact două bare, la 0.6–1.5 S una de alta, fiecare în
        //  întinderea ambelor verticale)
        let inkB = false;
        if (lev.filter((b) => !b.staff).length < 2 && Math.abs(A.len - B.len) <= 0.6) {
          const ib = inkBarsBetween(A, B), dv = ib.length === 2 ? (ib[1].V - ib[0].V) / S : 0;
          if (dv >= 0.6 && dv <= 1.5 && ib.every((b) => [A, B].every((X) => b.V >= X.V0 - 0.2 * S && b.V <= X.V1 + 0.2 * S))) { lev = ib; inkB = true; }
        }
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
        const over = !inkB && ext.every(([l, r]) => l < A.U - 0.08 * S && r > B.U + 0.08 * S);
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
      for (const b of [b1, b2]) if (!b.staff && b.kind !== 'cerneală') (b.kind === 'masă' ? accBarMass : accBarLine).add(b.id); // (barele lui nu sunt grinzi)
      accidentals.push({ kind, lineIds: A.lineIds.concat(B.lineIds), bars: [b1, b2].map((b) => ({ kind: b.kind, id: b.id })), U: (A.U + B.U) / 2, V: (b1.V + b2.V) / 2, staff: A.staff, S: A.S });
    }
    // (o verticală scurtă a cărei pereche s-a rupt în bucăți strâmbe — peste ea trece un legato, o linie de portativ —
    //  e totuși a unei alterații dacă cerneala locală arată glifa întreagă: două verticale măsurate pe imagine, la
    //  0.3–1.0 S, cu caseta închisă între ele, iar una din ele e chiar linia aceasta pe aceeași întindere. Nu e tijă;
    //  alterația însăși o dă pasul 4b' lângă capul ei.)
    if (grayAt) for (const A of perpLines) {
      const S = A.S; if (accLine.has(A.id) || barIds.has(A.id) || A.len < 1.2 || A.len > 3.6) continue;
      const v0 = Math.min(A.V0, A.V1), v1 = Math.max(A.V0, A.V1);
      let mine = null;
      [-0.3, 0.3].some((d) => {
        const r = inkAcc(A.U + d * S, (v0 + v1) / 2, S, 1.0);
        if (!r || r.cols !== 2 || !r.glyph || !r.hole || r.conf < 0.6 || r.kind === 'bemol' || !r.box) return false;
        // (glifa e îngustă — cât o alterație, ≤ 1.6 S; un cap cu tija și steagul lui e mai lat — iar verticalele ei au
        //  lungimi asemănătoare; tija lângă steagul sau capul ei dă o „pereche” cu o latură mult mai scurtă)
        const [c1, c2] = r.cols2;
        if (r.box.u1 - r.box.u0 > 1.6 * S || Math.min(c1.l, c2.l) < 0.6 * Math.max(c1.l, c2.l) || A.U < r.box.u0 || A.U > r.box.u1) return false;
        // (caseta unei alterații e mică, ≤ 0.45 S²; un „0”, un „O”, o formă goală au o gaură mare)
        if (r.box.holeArea > 0.45 * S * S) return false;
        if (!r.cols2.some((c) => Math.abs(c.u - A.U) <= 0.25 * S && Math.min(c.b, v1) - Math.max(c.a, v0) >= 0.7 * (v1 - v0))) return false;
        mine = r; return true;
      });
      if (!mine) continue;
      accLine.add(A.id); A.lineIds.forEach((id) => accLine.add(id));
      const r = mine, prev = accidentals.find((a) => a.staff === A.staff && Math.abs(a.U - r.U) <= 0.6 * S && Math.abs(a.V - r.V) <= S);
      if (prev) prev.lineIds = [...new Set([...prev.lineIds, ...A.lineIds])];
      else accidentals.push({ kind: r.kind, lineIds: A.lineIds.slice(), bars: null, U: r.U, V: r.V, staff: A.staff, S, ink: r, source: 'cerneală' });
    }

    // --- candidații de tijă: filtrare rapidă (lungime, poziție față de portativ, nu bară de măsură, subțire cât
    // tijele paginii — o tijă e o trăsătură dreaptă și subțire, nu bucăți dintr-un arc gros), apoi capetele ---
    const tStem = median(perpLines.filter((A) => A.len >= o.stemLen[0] && !barIds.has(A.id) && !accLine.has(A.id)).map((A) => A.L.thickness));
    const cands = [];
    const candOf = (A0) => {
      if (accLine.has(A0.id) || barIds.has(A0.id) || A0.len < 1.0 || A0.len > o.stemLen[1]) return null;
      // (o tijă scurtă între un teanc de grinzi și capul ei se vede liberă doar pe ~1 S: se judecă după lungimea ei în
      //  cerneală, cu porțiunile din grinzi și din cap)
      if (A0.len < 1.5 && (!grayAt || extendInk(A0).len < 2.5)) return null;
      if (Math.min(A0.ends[0].pv, A0.ends[1].pv) > o.headZone + 1 || Math.max(A0.ends[0].pv, A0.ends[1].pv) < -o.headZone - 1) return null;
      if (A0.L.thickness > Math.max(2 * tStem, tStem + 0.08 * A0.S) && !thinByInk(A0, Math.max(2 * tStem, tStem + 0.08 * A0.S))) return null;
      const A = extendInk(A0), r = inspectCand(A);
      return { A, A0, S: A.S, found: r.found, bulbs: r.bulbs, total: r.total };
    };
    for (const A0 of perpLines) {
      const c = candOf(A0);
      // un lanț coliniar care nu merge ca o singură tijă (fără niciun cap lângă vreun capăt) poate fi două lucruri puse
      // cap la cap — o tijă și bara verticală a unei alterații de sub capul ei: se încearcă și bucățile lui, despărțite
      // la fiecare gol dintre bucăți (fiecare parte, ca o linie a ei)
      if (A0.pieces && A0.pieces.length > 1 && (!c || !c.found.some((f) => f.near)) && !accLine.has(A0.id) && !barIds.has(A0.id)) {
        const subs = [];
        for (let i = 1; i < A0.pieces.length; i++) for (const part of [A0.pieces.slice(0, i), A0.pieces.slice(i)]) {
          const B = mkChain(part); if (!B || B.lineIds.some((id) => accLine.has(id))) continue;
          if (B.L.thickness > o.stemThick * B.S && !thinByInk(B, o.stemThick * B.S)) continue;
          const cb = candOf(B); if (cb && cb.found.some((f) => f.near)) subs.push(Object.assign(cb, { part: true }));
        }
        // (părțile care se suprapun: rămâne cea mai lungă dintre cele cu cap)
        subs.sort((a, b) => b.A0.len - a.A0.len);
        const got = []; for (const cb of subs) if (!got.some((g) => cb.A0.lineIds.some((id) => g.A0.lineIds.includes(id)))) got.push(cb);
        if (got.length) { cands.push(...got); continue; }
      }
      if (c) cands.push(c);
    }
    // (aceeași trăsătură văzută de două ori: extractorul poate rupe o tijă în bucăți care nu se leagă în lanț — una în
    //  teancul de grinzi, alta sub el; prelungite pe cerneală, ajung la același segment. Rămâne una — cea văzută mai
    //  lungă —, cu bucățile amândurora.)
    const vSpan = (A) => [Math.min(A.ends[0].V, A.ends[1].V), Math.max(A.ends[0].V, A.ends[1].V)];
    for (let i = 0; i < cands.length; i++) for (let j = cands.length - 1; j > i; j--) {
      const a = cands[i], b = cands[j];
      if (a.A.staff !== b.A.staff || Math.abs(a.A.U - b.A.U) > 0.35 * a.S) continue;
      const [a0, a1] = vSpan(a.A), [b0, b1] = vSpan(b.A);
      if (Math.min(a1, b1) - Math.max(a0, b0) < 0.8 * Math.min(a1 - a0, b1 - b0)) continue;
      // (aceeași trăsătură: între cele două axe, la mijlocul porțiunii comune, cerneală fără alb; două tije lipite —
      //  voci vecine — au un fir alb între ele)
      if (grayAt) {
        // (pe o dreaptă culcată la mijlocul porțiunii comune, de la o axă la cealaltă, cu 1 px în plus de fiecare parte:
        //  cerneală – alb – cerneală înseamnă două trăsături; o axă estimată pe marginea aceleiași trăsături nu)
        const vm = (Math.max(a0, b0) + Math.min(a1, b1)) / 2, lo = Math.min(a.A.U, b.A.U) - 1, hi = Math.max(a.A.U, b.A.U) + 1;
        const seq = []; for (let u = lo; u <= hi + 1e-9; u += 0.5) seq.push(grayAt(u * d0[0] + vm * n0[0], u * d0[1] + vm * n0[1]) < 0.5);
        const i0 = seq.indexOf(true), i1 = seq.lastIndexOf(true);
        if (i0 >= 0 && seq.slice(i0, i1 + 1).some((k) => !k)) continue;
      }
      // (rămâne axa care stă pe cerneală pe toată întinderea comună — tija însăși —, nu a unei bucăți strâmbe din
      //  marginea capului; la egalitate, cea mai lungă bucată măsurată)
      const vLo = Math.min(a0, b0), vHi = Math.max(a1, b1);
      const inkFrac = (c) => {
        if (!grayAt) return 1;
        const P0 = c.A.ends[0], P1 = c.A.ends[1], dV = P1.V - P0.V; if (Math.abs(dV) < 1e-6) return 0;
        let n = 0, k = 0;
        for (let v = vLo; v <= vHi + 1e-9; v += 0.5, n++) { const f = (v - P0.V) / dV; if ([0, 0.5, -0.5].some((w) => grayAt(P0.x + f * (P1.x - P0.x) + w * d0[0], P0.y + f * (P1.y - P0.y) + w * d0[1]) < 0.5)) k++; }
        return n ? k / n : 0;
      };
      const fa = inkFrac(a), fb = inkFrac(b);
      const [keep, drop] = fb > fa + 0.05 || (Math.abs(fb - fa) <= 0.05 && b.A0.len > a.A0.len) ? [b, a] : [a, b];
      // (segmentul comun: de la capătul cel mai de sus la cel mai de jos al celor două; capetele se caută din nou pe el)
      //  (pe axa celui păstrat: capetele celuilalt se proiectează pe ea, altfel tija s-ar înclina între două axe)
      const K0 = keep.A.ends[0], K1 = keep.A.ends[1], kl = Math.hypot(K1.x - K0.x, K1.y - K0.y) || 1, kx = (K1.x - K0.x) / kl, ky = (K1.y - K0.y) / kl;
      const onK = (P) => { const t = (P.x - K0.x) * kx + (P.y - K0.y) * ky, x = K0.x + t * kx, y = K0.y + t * ky, U = Ucoord(x, y), V = Vcoord(x, y); return Object.assign({}, P, { x, y, U, V, pv: staffPosProv(staves[keep.A.staff], U, V) }); };
      const all4 = [...keep.A.ends, ...drop.A.ends.map(onK)].sort((p2, q2) => p2.V - q2.V), E0 = all4[0], E1 = all4[3];
      const A = Object.assign({}, keep.A, { lineIds: [...new Set([...keep.A.lineIds, ...drop.A.lineIds])], ends: [E0, E1], V0: E0.V, V1: E1.V, len: Math.hypot(E1.x - E0.x, E1.y - E0.y) / keep.S });
      const r = inspectCand(A);
      cands[i] = Object.assign({}, keep, { A, found: r.found, bulbs: r.bulbs, total: r.total }); cands.splice(j, 1);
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
    // (o grindă poate ieși „curbă” doar pentru că urmărirea ei coteşte la capăt pe tija în care intră; miezul ei drept —
    //  cel puțin 85% din puncte, abătute ≤ max(1 px, 0.15 S) de la coardă — e grinda)
    const straightCore = (L, S) => {
      const p = L.points || [], n = p.length; if (n < 4) return null;
      const tol = Math.max(1, 0.15 * S), cutMax = Math.floor(0.15 * n);
      let best = null;
      for (let c0 = 0; c0 <= cutMax; c0++) for (let c1 = 0; c0 + c1 <= cutMax; c1++) {
        const a = p[c0], b = p[n - 1 - c1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 0.5 * S) continue;
        let ok = true; for (let k = c0; k <= n - 1 - c1 && ok; k++) if (Math.abs((p[k][0] - a[0]) * dy - (p[k][1] - a[1]) * dx) / l > tol) ok = false;
        if (ok && (!best || l > best.l)) best = { a, b, l };
      }
      return best;
    };
    for (const L of lines) {
      if (L.closed || staffLike.has(L.id) || !(L.length > 0) || accLine.has(L.id) || accBarLine.has(L.id)) continue;
      let e = null;
      if (L.type === 'straight') { if (angDiff(axial(L), th) > o.beamAngle * DEG) continue; e = endsOf(L); }
      else {
        const e0 = endsOf(L), S0 = provAt((e0[0][0] + e0[1][0]) / 2, (e0[0][1] + e0[1][1]) / 2).St.S;
        if (L.thickness < Math.max(o.beamThick * S0, o.beamVsStem * stemT)) continue;
        const c = straightCore(L, S0); if (!c || angDiff(Math.atan2(c.b[1] - c.a[1], c.b[0] - c.a[0]), th) > o.beamAngle * DEG) continue;
        e = [c.a, c.b];
      }
      const mx = (e[0][0] + e[1][0]) / 2, my = (e[0][1] + e[1][1]) / 2, S = provAt(mx, my).St.S, len = Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]);
      const thr = Math.max(o.beamThick * S, o.beamVsStem * stemT);
      let t = L.thickness;
      // (grosimea dată de extractor e un rezumat al urmăririi; aproape de prag, cerneala decide: lățimea ei perpendicular
      //  pe axă, de-a lungul liniei — cuartila de jos, ca traversările (tije, capete) să n-o umfle)
      if (t < thr && t >= 0.7 * thr && grayAt && len >= S) {
        const ux = (e[1][0] - e[0][0]) / len, uy = (e[1][1] - e[0][1]) / len, w = [];
        for (let d = 0.1 * len; d <= 0.9 * len; d += 1) w.push(inkWidth(e[0][0] + ux * d, e[0][1] + uy * d, -uy, ux, S));
        w.sort((a, b) => a - b); const q = w[Math.floor(w.length / 4)];
        if (q >= Math.max(thr, 0.3 * S, 2 * lineT(provAt(mx, my).St))) t = q; // (și peste grosimea liniilor de portativ)
      }
      // (doar o bucată de mărimea unui cap poate fi capul însuși; o linie lungă trece prin el)
      if (t < thr || len < 0.5 * S || (len < 2 * S && inHead(mx, my))) continue;
      beamCand.push({ kind: 'linie', id: L.id, p: e[0], q: e[1], t, S });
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
    // (o bucată culcată exact pe o linie de portativ și mai subțire decât grinzile lungi ale paginii, e linia de
    //  portativ îngroșată de cerneala lipită de ea — marginea unui cap, un steag —, nu o grindă: o grindă adevărată care
    //  stă pe o linie are grosimea grinzilor)
    {
      const tLong = median(beamCand.filter((c) => c.kind === 'linie' && c.len === undefined && Math.hypot(c.q[0] - c.p[0], c.q[1] - c.p[1]) >= 2 * c.S).map((c) => c.t));
      if (tLong > 0) for (let i = beamCand.length - 1; i >= 0; i--) {
        const c = beamCand[i], l = Math.hypot(c.q[0] - c.p[0], c.q[1] - c.p[1]);
        if (c.kind !== 'linie' || c.t >= 0.8 * tLong) continue;
        // (mijlocul și cel puțin un capăt pe aceeași linie de portativ, ± 0.3 S; o bucată lungă — amândouă capetele)
        const mid = [(c.p[0] + c.q[0]) / 2, (c.p[1] + c.q[1]) / 2], pa = provAt(mid[0], mid[1]);
        const pv = (r) => staffPosProv(pa.St, Ucoord(r[0], r[1]), Vcoord(r[0], r[1])), km = Math.round(pv(mid));
        const dE = [Math.abs(pv(c.p) - km), Math.abs(pv(c.q) - km)];
        if (Math.abs(km) <= 2 && Math.abs(pv(mid) - km) <= 0.3 && (l < 2.5 * c.S ? Math.min(...dE) : Math.max(...dE)) <= 0.3) beamCand.splice(i, 1);
      }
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
    // grinzi ascunse într-o linie de portativ: o grindă culcată exact pe o linie se topește cu ea (extractorul vede doar
    // linia). Acolo linia e mai groasă: între tijele grupului, banda de cerneală de pe linie are grosimea unei grinzi —
    // mai groasă decât linia, mai subțire decât un cap —, iar tijele, cu capul (chiralitatea unei note) la celălalt
    // capăt, se opresc chiar pe linie. Două sau mai multe tije vecine pe aceeași linie, legate de bandă = o grindă.
    if (grayAt) {
      const tB = median(beamCand.filter((c) => c.kind === 'linie' && c.len >= 2 * c.S).map((c) => c.t)) || 0;
      const onLine = new Map();
      for (const c of stemCands) {
        const { A, S } = c, St = staves[A.staff];
        for (const e of [0, 1]) {
          if (!c.found.some((f) => f.near && f.e === e && chiralOK(A, f))) continue;
          const F = A.ends[1 - e], pv = staffPosProv(St, F.U, F.V), k = Math.round(pv);
          if (Math.abs(k) > 2 || Math.abs(pv - k) > 0.4) continue;
          const key = A.staff + '|' + k; if (!onLine.has(key)) onLine.set(key, []);
          onLine.get(key).push({ c, U: A.U, St, S, R: St.rows[k + 2] });
        }
      }
      const at = (R, U) => { const V = R.a + R.b * U; return [U * d0[0] + V * n0[0], U * d0[1] + V * n0[1]]; };
      let nh = 0;
      for (const list of onLine.values()) {
        list.sort((a, b) => a.U - b.U);
        let chain = [list[0]], ws = [];
        const flush = () => {
          if (chain.length >= 2) {
            const R = chain[0].R, p = at(R, chain[0].U), q = at(R, chain[chain.length - 1].U), S = chain[0].S;
            beamCand.push({ kind: 'linie', hidden: true, id: 'H' + nh, g: 'H' + nh++, p, q, t: median(ws), S, dir: [(q[0] - p[0]) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1), (q[1] - p[1]) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1)], len: Math.hypot(q[0] - p[0], q[1] - p[1]) });
          }
          ws = [];
        };
        for (let i = 1; i < list.length; i++) {
          const a = list[i - 1], b = list[i], S = a.S, dU = b.U - a.U;
          let good = 0, n = 0; const w0 = [];
          if (dU >= 0.8 * S && dU <= 6 * S) {
            const thr = Math.max(lineT(a.St) + 0.15 * S, 0.3 * S, 0.6 * tB);
            for (let U = a.U + 0.3 * S; U <= b.U - 0.3 * S + 1e-9; U += 0.25 * S) {
              const [x, y] = at(a.R, U), w = inkWidth(x, y, n0[0], n0[1], 1.2 * S); n++; w0.push(w);
              // (banda îngroșată de o grindă văzută, care doar traversează linia acolo, nu e o grindă ascunsă)
              const seen = beamCand.some((c2) => !c2.hidden && distToSeg(x, y, c2.p[0], c2.p[1], c2.q[0], c2.q[1]) <= c2.t / 2 + 0.25 * S);
              if (w >= thr && w <= 0.85 * S && !seen) good++;
            }
          }
          if (n >= 2 && good >= 0.85 * n) { chain.push(b); ws.push(...w0); } else { flush(); chain = [b]; }
        }
        flush();
      }
    }

    // tije ascunse în teancul de grinzi: la notele foarte scurte (treizecidoimi, șaizecipătrimi) cu capul lipit de grinzi,
    // aproape toată tija e acoperită de grinzi și de cap — extractorul nu o vede ca linie. Dar tija TRAVERSEAZĂ golurile
    // albe dintre grinzile suprapuse: o dungă îngustă de cerneală, în golul dintre două grinzi paralele. Din fiecare
    // astfel de loc (unde nu e deja o linie perpendiculară), cerneala se urmărește pe axa perpendiculară pe portativ, în
    // ambele sensuri, cât ține; linia obținută trece prin aceleași verificări ca oricare alta, plus: cap (cu
    // chiralitatea unei note) la un capăt ȘI grindă la celălalt.
    if (grayAt) {
      const BL = beamCand.filter((c) => c.kind === 'linie' && !c.hidden && c.len >= 1.0 * c.S), hits = [];
      for (const A of BL) for (const B of BL) {
        if (A === B || Math.abs(A.dir[0] * B.dir[1] - A.dir[1] * B.dir[0]) > Math.sin(6 * DEG)) continue;
        const S = Math.min(A.S, B.S), nrm = [-A.dir[1], A.dir[0]];
        const off = (q) => (q[0] - A.p[0]) * nrm[0] + (q[1] - A.p[1]) * nrm[1], along = (q) => (q[0] - A.p[0]) * A.dir[0] + (q[1] - A.p[1]) * A.dir[1];
        const sb0 = along(B.p), sb1 = along(B.q), ob0 = off(B.p), ob1 = off(B.q);
        if (Math.min(ob0, ob1) <= 0 || Math.abs(sb1 - sb0) < 1e-6) continue; // (fiecare pereche o dată: B de partea normalei)
        const oAt = (sv) => ob0 + (ob1 - ob0) * (sv - sb0) / (sb1 - sb0);
        // (cu 0.5 S dincolo de capetele grinzilor: tija de la capătul unui grup e chiar acolo unde se termină grinzile)
        const s0 = Math.max(0, Math.min(sb0, sb1)) - 0.5 * S, s1 = Math.min(A.len, Math.max(sb0, sb1)) + 0.5 * S;
        if (s1 - s0 < 1.5 * S) continue;
        const om = oAt((s0 + s1) / 2); if (om < 0.45 * S || om > 1.15 * S || om - (A.t + B.t) / 2 < 1) continue; // grinzi vecine, cu un gol alb între ele
        const smp = [];
        for (let sv = s0; sv <= s1; sv += 0.5) { const m = (A.t / 2 + oAt(sv) - B.t / 2) / 2, x = A.p[0] + sv * A.dir[0] + m * nrm[0], y = A.p[1] + sv * A.dir[1] + m * nrm[1]; smp.push({ x, y, ink: grayAt(x, y) < 0.5 }); }
        if (smp.filter((q) => !q.ink).length < 0.6 * smp.length) continue; // (golul e în cea mai mare parte alb)
        for (let i = 1; i < smp.length - 1; i++) {
          if (!smp[i].ink || smp[i - 1].ink) continue;
          let j = i; while (j + 1 < smp.length && smp[j + 1].ink) j++;
          if (j + 1 < smp.length && (j - i + 1) * 0.5 <= Math.max(0.35 * S, 2.5)) { const q = smp[(i + j) >> 1]; hits.push({ x: q.x, y: q.y, U: Ucoord(q.x, q.y), V: Vcoord(q.x, q.y), S, w: (j - i + 1) * 0.5 }); }
          i = j;
        }
      }
      // (o traversare pe axa unei tije-candidat deja văzute e a ei: tija continuă în teancul de grinzi dincolo de capătul
      //  văzut — două tije nu stau la mai puțin de 0.4 S una de alta)
      const known = (h) => cands.some(({ A }) => Math.abs(A.U - h.U) <= 0.4 * h.S && h.V >= A.V0 - 4 * h.S && h.V <= A.V1 + 4 * h.S);
      const seen = [];
      let nT = 0;
      for (const h of hits) {
        if (known(h) || seen.some((q) => Math.abs(q.U - h.U) <= 0.3 * h.S && Math.abs(q.V - h.V) <= 3 * h.S)) continue;
        seen.push(h);
        const S = h.S, walk = (sg) => {
          let x = h.x, y = h.y;
          for (let t = 0; t < 10 * S; t += 0.5) {
            const nx = x + sg * 0.5 * n0[0], ny = y + sg * 0.5 * n0[1];
            const ws = [0, 0.6, -0.6].filter((w) => grayAt(nx + w * d0[0], ny + w * d0[1]) < 0.5); if (!ws.length) break;
            // (pe porțiunea liberă — o dungă îngustă — axa se recentrează pe ea; prin grinzi, cap, linii de portativ: drept)
            let a = 0, b = 0; const c0 = ws.includes(0) ? 0 : ws[0];
            while (c0 + a > -0.4 * S && grayAt(nx + (c0 + a - 0.5) * d0[0], ny + (c0 + a - 0.5) * d0[1]) < 0.5) a -= 0.5;
            while (c0 + b < 0.4 * S && grayAt(nx + (c0 + b + 0.5) * d0[0], ny + (c0 + b + 0.5) * d0[1]) < 0.5) b += 0.5;
            const sh = b - a <= Math.max(0.35 * S, 2.5) ? c0 + (a + b) / 2 : 0;
            x = nx + sh * d0[0]; y = ny + sh * d0[1];
          }
          return { x, y };
        };
        const e1 = walk(1), e2 = walk(-1), pa = provAt(h.x, h.y), St = staves[pa.k];
        const ends = [e1, e2].map((q) => { const U = Ucoord(q.x, q.y), V = Vcoord(q.x, q.y); return { x: q.x, y: q.y, U, V, pv: staffPosProv(St, U, V) }; }).sort((p2, q2) => p2.V - q2.V);
        const length = Math.hypot(ends[1].x - ends[0].x, ends[1].y - ends[0].y), id = 'T' + nT++;
        const A0 = { L: { id, type: 'straight', thickness: h.w, length }, id, lineIds: [], staff: pa.k, S: St.S, ends, U: (ends[0].U + ends[1].U) / 2, V0: ends[0].V, V1: ends[1].V, len: length / St.S, gapStem: true };
        const c = candOf(A0); if (c && c.found.some((f) => f.near)) { c.part = true; cands.push(c); stemCands.push(c); }
      }
    }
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
        if (s < Math.max(0.5 * S, ls - 3.6 * S) || s > ls + 4 * S) continue;
        // (capătul trasat al grinzii se poate opri înainte de tijă — colțul gros unde grinda se lipește de tijă rupe
        //  urmărirea liniei; grinda ajunge totuși la tijă dacă cerneala continuă neîntrerupt pe axa ei până la tijă)
        if (qq < -tolQ || qq > 1 + tolQ) {
          const gap = (qq < 0 ? -qq : qq - 1) * bl, O = qq < 0 ? c.p : c.q, X = [Hd.x + s * ex, Hd.y + s * ey];
          if (!grayAt || c.kind !== 'linie' || gap > 1.5 * S) continue;
          let solid = true;
          for (let d = 0; d <= gap; d += 0.5) { const f = d / gap; if (grayAt(O[0] + f * (X[0] - O[0]), O[1] + f * (X[1] - O[1])) >= 0.5) { solid = false; break; } }
          if (!solid) continue;
          all.push({ c, s, ang: Math.atan2(by, bx), via: [O, X] }); continue;
        }
        // (în toleranța capătului, grinda trebuie totuși să-și aibă cerneala pe axa tijei: o grindă care începe lângă
        //  tijă, fără s-o atingă — tija scurtă a altei voci, oprită sub ea — nu e grinda ei)
        if (grayAt && (qq < 0 || qq > 1)) {
          const X = [Hd.x + s * ex, Hd.y + s * ey], ux = bx / bl, uy = by / bl, lat = A.L.thickness / 2 + 1;
          let hit = false;
          for (const dl of [0, -lat, lat]) for (const ds of [0, -c.t / 2, c.t / 2]) if (!hit && grayAt(X[0] + dl * ux + ds * ex, X[1] + dl * uy + ds * ey) < 0.5) hit = true;
          if (!hit) continue;
        }
        all.push({ c, s, ang: Math.atan2(by, bx) });
      }
      all.sort((p, q) => p.s - q.s);
      const core = all.filter((g) => g.s <= ls + g.c.t / 2 + o.beamReach * S);
      const outer = core[core.length - 1];
      if (!outer || outer.s < ls - (0.6 * S + outer.c.t / 2)) return [];
      // (nivelurile unei grinzi formează o stivă continuă de la capătul liber: ~0.75 S între ele; o bucată culcată mai
      //  jos pe tijă, despărțită de stivă de un gol mai mare decât două niveluri, nu e o grindă a ei — o trăsătură a unui
      //  diez, a unui cap vecin)
      const out = [outer]; let last = outer;
      // (un gol de până la două niveluri e acceptat doar dacă nivelul lipsă se vede în cerneală: o bandă culcată pe
      //  direcția grinzii, de o parte a tijei, la mijlocul golului)
      const missingLevel = (a, b) => {
        if (!grayAt) return false;
        const sm = (a.s + b.s) / 2, bx = a.c.q[0] - a.c.p[0], by = a.c.q[1] - a.c.p[1], bl = Math.hypot(bx, by) || 1;
        return [1, -1].some((sg) => [0.6, 1.0].every((k) => grayAt(Hd.x + sm * ex + sg * k * S * bx / bl, Hd.y + sm * ey + sg * k * S * by / bl) < 0.5));
      };
      for (let i = core.length - 2; i >= 0; i--) {
        const gap = last.s - core[i].s;
        if (gap > 1.6 * S || (gap > 1.2 * S && !missingLevel(last, core[i]))) break;
        out.unshift(core[i]); last = core[i];
      }
      last = outer;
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
      // (o bucată culcată scurtă care stă toată pe un cap găsit la același capăt — marginea lui, o linie suplimentară prin
      //  el — e a capului, nu o grindă)
      const onHead = (g, e) => Math.hypot(g.c.q[0] - g.c.p[0], g.c.q[1] - g.c.p[1]) < 1.5 * S && found.some((f) => f.e === e && f.near && [g.c.p, g.c.q].every((pt) => Math.hypot(pt[0] - f.sh.cx, pt[1] - f.sh.cy) <= f.sh.a + 0.5 * S));
      // (o grindă care ajunge la tijă doar prin cerneala unui cap găsit la capătul acela nu e grinda ei: grinzile nu se
      //  prind de tijă printr-un cap)
      const viaHead = (g, e) => g.via && found.some((f) => f.e === e && f.near && distToSeg(f.sh.cx, f.sh.cy, g.via[0][0], g.via[0][1], g.via[1][0], g.via[1][1]) <= Math.max(f.sh.b, 0.3 * S));
      const bF = [0, 1].map((e) => beamsAtFree(A, e).filter((g) => !onHead(g, e) && !viaHead(g, e))); // grinzile dacă e e capătul liber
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
      // (zona se oprește la grinda cea mai din afară: tija se termină acolo, iar o masă cu centrul mult dincolo de ea —
      //  capul lipit sub capătul scurt al unei tije care trece prin teancul de grinzi — nu e în zona grinzilor)
      const inBeamZone = (f, e, atEnd) => {
        const st = stackOf(bF[e].filter((g) => !sameBlob(g, f, atEnd))); if (!st.length) return false;
        const at = fromHead(f, e); return at >= st[st.length - 1].s - 1.2 * S && at <= st[0].s + st[0].c.t / 2 + 0.5 * S;
      };
      const fE = [0, 1].map((e) => found.filter((f) => f.near && f.e === e && !inBeamZone(f, e, true)));
      // (fără niciun cap în afara zonelor de grinzi: la un capăt e stă un cap cu chiralitatea unei note, iar liniile de
      //  grindă de acolo ajung la tijă TRECÂND PRIN el — banda grinzii îl atinge, iar grinda pleacă de la tijă spre partea
      //  capului și continuă dincolo de el. Extractorul a dus creasta grinzii unei tije vecine prin capul lipit de ea,
      //  până la tija aceasta. O grindă nu se prinde de tijă la capătul cu capul: capul rămâne, linia nu e grinda ei.)
      if (!fE[0].length && !fE[1].length) for (const e of [0, 1]) {
        if (!bF[e].length || !bF[e].every((g) => g.c.kind === 'linie')) continue;
        const hs = found.filter((f) => f.near && f.e === e && chiralOK(A, f));
        const via = (g, f) => {
          const [p, q] = [g.c.p, g.c.q], fp = Math.abs(Ucoord(p[0], p[1]) - A.U) >= Math.abs(Ucoord(q[0], q[1]) - A.U) ? p : q, fu = Ucoord(fp[0], fp[1]) - A.U, hu = Ucoord(f.sh.cx, f.sh.cy) - A.U;
          return distToSeg(f.sh.cx, f.sh.cy, p[0], p[1], q[0], q[1]) <= g.c.t / 2 + f.sh.b && Math.sign(fu) === Math.sign(hu) && Math.abs(fu) >= Math.abs(hu) + f.sh.a + 0.5 * S;
        };
        const f = hs.find((f) => bF[e].every((g) => via(g, f)));
        if (f) { bF[e] = []; stack[e] = []; fE[e] = [f]; break; }
      }
      const lineB = (e) => bF[e].some((g) => g.c.kind === 'linie');
      // (la capătul liber al unei tije stă o grindă SAU un steag: o trăsătură prinsă de tijă în ultimul S, care pleacă
      //  într-o singură parte cel puțin 0.6 S și se întoarce spre capete — barele unui becar pleacă spre capătul liber)
      const flagAt = (e) => {
        const F = A.ends[e], Hd = A.ends[1 - e], l = Math.hypot(F.x - Hd.x, F.y - Hd.y) || 1, ex = (F.x - Hd.x) / l, ey = (F.y - Hd.y) / l;
        const a0 = [F.x - S * ex, F.y - S * ey], a1 = [F.x + 0.3 * S * ex, F.y + 0.3 * S * ey];
        const back = (q) => (F.x - q[0]) * ex + (F.y - q[1]) * ey, lat = (q) => (q[0] - F.x) * ey - (q[1] - F.y) * ex;
        return lines.some((L) => {
          if (L.closed || accLine.has(L.id) || staffLike.has(L.id) || A.lineIds.indexOf(L.id) >= 0 || !(L.length >= 0.5 * S) || L.length > 4 * S) return false;
          const p = L.points || []; if (!p.length || Math.hypot(p[0][0] - F.x, p[0][1] - F.y) > L.length + 2 * S) return false;
          let qa = null, dmin = Infinity; for (const q of p) { const d = distToSeg(q[0], q[1], a0[0], a0[1], a1[0], a1[1]); if (d < dmin) { dmin = d; qa = q; } }
          if (dmin > 0.3 * S + (L.thickness || 0) / 2) return false;
          const far = p.reduce((b, q) => (Math.abs(lat(q)) > Math.abs(lat(b)) ? q : b), p[0]), sg = Math.sign(lat(far));
          return Math.abs(lat(far)) >= 0.6 * S && back(far) >= back(qa) + 0.3 * S && p.every((q) => sg * lat(q) >= -0.5 * S);
        });
      };
      let he = null;
      if (fE[0].length && !fE[1].length) he = 0;
      else if (fE[1].length && !fE[0].length) he = 1;
      else if (fE[0].length && fE[1].length) {
        if (lineB(1) && !lineB(0)) he = 0; else if (lineB(0) && !lineB(1)) he = 1;
        else if (bF[1].length && !bF[0].length) he = 0; else if (bF[0].length && !bF[1].length) he = 1;
        else if (!bF[0].length && !bF[1].length && flagAt(0) !== flagAt(1)) he = flagAt(0) ? 1 : 0; // steagul e la capătul liber
        else he = fE[1].length > fE[0].length ? 1 : fE[0].length > fE[1].length ? 0 : (Math.max(...fE[1].map((f) => f.M.area || 0)) > Math.max(...fE[0].map((f) => f.M.area || 0)) ? 1 : 0);
      } else if (bF[0].length || bF[1].length) he = stack[1].length >= stack[0].length ? 0 : 1; // fără capete: opus teancului mai mare de grinzi
      if (he === null) continue;
      // o tijă de notă are la capătul cu capete cel puțin un cap cu chiralitatea unei note (jos-stânga / sus-dreapta);
      // o trăsătură cu o masă doar pe partea „interzisă” (litera t lângă r, un bemol) nu e tijă (secunda lipită, cu pata
      // centrată pe tijă, trece)
      // (excepția: secunda — capul de pe partea „interzisă” are lipit de el, puțin mai departe pe tijă, un al doilea cap pe
      //  partea permisă; tija se oprește la primul, în cerneala lui)
      const secondOK = (f) => {
        if (!P.inspectRegion) return false;
        const E = A.ends[he], F = A.ends[1 - he], l = Math.hypot(E.x - F.x, E.y - F.y) || 1, ox = (E.x - F.x) / l, oy = (E.y - F.y) / l;
        const side = -Math.sign(Ucoord(f.sh.cx, f.sh.cy) - A.U), cx = E.x + 0.9 * S * ox + side * 0.6 * S * d0[0], cy = E.y + 0.9 * S * oy + side * 0.6 * S * d0[1];
        return (P.inspectRegion(cx, cy, 0.9 * S, A.id) || []).some((M) => { const sh = headShaped(M, S); return sh && Math.hypot(sh.cx - f.sh.cx, sh.cy - f.sh.cy) <= 1.4 * S && Math.sign(Ucoord(sh.cx, sh.cy) - A.U) === side; });
      };
      const legit = fE[he].filter((f) => chiralOK(A, f) || Math.abs(Ucoord(f.sh.cx, f.sh.cy) - A.U) < 0.3 * S);
      if (fE[he].length && !legit.length && !fE[he].some(secondOK)) continue;
      // (o doime are tija întreagă — doar grinzile scurtează o tijă: o trăsătură scurtă, fără grinzi, ale cărei capete
      //  „de notă” sunt toate goale e bara unei alterații cu caseta ei, nu o notă)
      if (legit.length && !bF[1 - he].length && legit.every((f) => f.M.hollow || f.M.centerEmpty) && A.len < 2.75) continue;
      // sub lungimea obișnuită a unei tije: doar cu cap la un capăt ȘI grindă la celălalt (ascunsă parțial sub amândouă)
      // (lungimea VĂZUTĂ, nu cea prelungită pe cerneală: bara unui becar lipit de un cap nu devine tijă prin prelungire)
      if (c.A0.len < o.stemLen[0] && !(fE[he].length && (bF[1 - he].length || flagAt(1 - he)))) continue;
      // (o parte dintr-un lanț rupt: doar cu cap la un capăt ȘI grindă la celălalt — restul lanțului e alt obiect, iar o
      //  trăsătură oarecare, ruptă, cu o masă la capăt, nu devine tijă)
      if (c.part && !(fE[he].length && bF[1 - he].length)) continue;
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
      // (la egalitate, capul e al tijelor pe partea cărora stă ca o notă — jos-stânga / sus-dreapta; unisonul are capul
      //  pe partea bună a amândurora, iar capul vecin, lipit pe partea greșită a unei tije, e al tijei lui)
      const tied = sts.filter((st) => st.headDist.get(k) <= dmin + 0.25 * st.S);
      const chir = tied.filter((st) => { const E = st.ends[st.headEnd], F = st.ends[1 - st.headEnd]; return (E.V > F.V ? 1 : -1) * (Ucoord(heads[k].x, heads[k].y) > st.U ? 1 : -1) === -1; });
      const own = chir.length && chir.length < tied.length ? chir : tied;
      for (const st of sts) if (own.indexOf(st) < 0) st.heads = st.heads.filter((q) => q !== k);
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
          // (capetele unui acord sunt aceeași glifă: o pată mult mai mică decât capul de lângă — colțul unui steag
          //  îngroșat de o linie de portativ — nu e un cap al acordului)
          if (far.area && (M.area || 0) < 0.4 * far.area) continue;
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
        const lineIds = parts.filter((q) => q.kind === 'linie' && !q.hidden).map((q) => q.id), massIds = parts.filter((q) => q.kind === 'masă').map((q) => q.massId), hid = parts.find((q) => q.hidden);
        beamIdx.set(c.g, beams.length);
        beams.push({ id: lineIds.length ? lineIds[0] : massIds.length ? 'M' + massIds[0] : hid.id, kind: lineIds.length ? 'linie' : massIds.length ? 'masă' : 'în linia portativului', lineId: lineIds.length ? lineIds[0] : null, lineIds, massIds, x1: lo.pt[0], y1: lo.pt[1], x2: hi.pt[0], y2: hi.pt[1], thickness: median(parts.map((q) => q.t)), stems: [] });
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
        // (un steag e al tijei de care se prinde: dacă locul lui cel mai apropiat de tija aceasta e și mai aproape de
        //  altă tijă — vocea vecină, cu tija lipită alături — e steagul aceleia)
        let qa = p[0]; for (const q of p) if (distToSeg(q[0], q[1], hx, hy, a1[0], a1[1]) < distToSeg(qa[0], qa[1], hx, hy, a1[0], a1[1])) qa = q;
        if (stemsOut.some((s2) => s2 !== s && s2.staff === s.staff && s2.headPoint && s2.freePoint && Math.abs(s2.u - s.u) < 3 && distToSeg(qa[0], qa[1], ...s2.headPoint, ...s2.freePoint) < dmin - 0.5)) continue;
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
      let n = 0, last = -Infinity, near = 0; for (const a of att) { const gp = a.s - last; if (gp >= 0.45) { n++; last = a.s; if (gp < 0.6) near = -1; } else if (gp >= 0.3) near = 1; }
      // (rezerva din cerneală, când liniile nu dau niciun steag: extractorul poate rupe steagul chiar pe dreapta sondei.
      //  Pe două drepte paralele cu tija, la 0.4 S și la 0.7 S spre dreapta, de la capătul liber spre cap (nu în cap):
      //  trecerile de cerneală, fiecare lipită de tijă printr-o punte de cerneală; câte una pe ambele drepte = un steag)
      let inkFlags = 0;
      // (din cerneală când liniile n-au dat niciun steag, sau când pe cerneală se văd mai multe prinderi distincte de tijă
      //  decât au dat liniile — extractorul poate topi două steaguri strânse într-o singură trăsătură)
      if (!solo && grayAt) {
        const rg = [sign * d0[0], sign * d0[1]], span = Math.min(2.5 * S, ls - 1.0 * S);
        const runsAt = (off) => {
          const out = []; let r0 = null;
          for (let t = -0.2 * S; t <= span + 1e-9; t += 0.5) {
            const k = grayAt(fx - ex * t + rg[0] * off * S, fy - ey * t + rg[1] * off * S) < 0.5;
            if (k && r0 === null) r0 = t; if (!k && r0 !== null) { out.push([r0, t - 0.5]); r0 = null; }
          }
          if (r0 !== null) out.push([r0, span]);
          // (pe o linie de portativ, doar o trecere mai groasă decât linia: linia trece pe lângă orice tijă și e lipită de ea)
          const onLine = ([a, b]) => { const t = (a + b) / 2, v = project(fx - ex * t + rg[0] * off * S, fy - ey * t + rg[1] * off * S, s.staff).v, k = Math.round(v), lt = lineT(staves[s.staff]); return Math.abs(k) <= 2 && Math.abs(v - k) * S <= lt / 2 + 0.2 * S && b - a + 0.5 < lt + 0.25 * S; };
          return out.filter(([a, b]) => b - a + 0.5 >= 0.15 * S && b - a + 0.5 <= 0.95 * S && !onLine([a, b]));
        };
        const bridged = (t, off) => [-1, -0.5, 0, 0.5, 1].some((dt) => { for (let w = 0.5; w <= off * S; w += 0.5) if (grayAt(fx - ex * (t + dt) + rg[0] * w, fy - ey * (t + dt) + rg[1] * w) >= 0.5) return false; return true; });
        // (dreapta apropiată poate cădea chiar pe locul unde steagul taie o linie de portativ — trecerea se pierde în
        //  linie: atunci se mai privește la 0.3 S și la 0.5 S)
        let r4 = []; for (const off of [0.4, 0.3, 0.5]) { r4 = runsAt(off).filter(([a, b]) => bridged((a + b) / 2, off)); if (r4.length) break; }
        const r7 = runsAt(0.7);
        // (un teanc de trăsături culcate — grinzi — taie ambele drepte în aceleași locuri, la 0.5–1 S una de alta: se
        //  numără; un steag curbat, aproape paralel cu tija, le taie oricum: se știe doar că e cel puțin unul)
        const mid = (r) => (r[0] + r[1]) / 2, c4 = r4.map(mid), c7 = r7.map(mid);
        // (și grinzile continuă departe — la 1.3 S de tijă, de o parte sau de alta, la aceleași înălțimi —, un steag nu)
        const far = (c) => [1, -1].some((sd) => [-1, -0.5, 0, 0.5, 1].some((dt) => grayAt(fx - ex * (c + dt) + sd * rg[0] * 1.3 * S, fy - ey * (c + dt) + sd * rg[1] * 1.3 * S) < 0.5));
        const stack = c4.length >= 2 && c4.length === c7.length && c4.every((c, i) => Math.abs(c - c7[i]) <= 0.25 * S && far(c) && (i === 0 || (c - c4[i - 1] >= 0.5 * S && c - c4[i - 1] <= 1.0 * S)));
        // (fiecare steag se prinde de tijă separat: trecerile de pe dreapta apropiată, legate de tijă prin cerneală și
        //  la ≥ 0.5 S una de alta, sunt steaguri distincte — și steagurile strânse lângă tijă, care o însoțesc aproape
        //  paralel; coada unui singur steag care se întoarce spre tijă nu mai e legată de ea)
        const att4 = []; for (const c of c4) if (!att4.length || c - att4[att4.length - 1] >= 0.5 * S) att4.push(c);
        const sep = !stack && att4.length >= 2 && r7.length >= att4.length;
        if (r4.length && r7.length) inkFlags = stack ? c4.length : sep ? att4.length : 1;
        // (citirea din cerneală, păstrată ca a doua privire: numărată — teanc sau prinderi distincte — sau „cel puțin unul”)
        s.flagCountInk = inkFlags; s.flagInkHow = stack ? 'teanc' : sep ? 'prinderi' : inkFlags ? 'cel puțin unul' : 'nimic';
        // (prinderile distincte din cerneală sunt observația directă; liniile pot rupe un steag gros în două creste —
        //  marginile lui — sau topi două steaguri într-una: când cerneala vede clar alt număr, numărul liniilor rămâne
        //  doar o alternativă)
        if (n && !(sep && inkFlags !== n)) inkFlags = 0;
        if (inkFlags) s.flagAlternatives = n ? [{ flagCount: Math.min(n, 5), p: 0.3 }] : stack || sep ? [{ flagCount: inkFlags - 1, p: 0.3 }].concat(inkFlags < 5 ? [{ flagCount: inkFlags + 1, p: 0.15 }] : []) : [{ flagCount: 2, p: 0.3 }, { flagCount: 0, p: 0.15 }];
      }
      if (inkFlags) { n = inkFlags; s.flagFromInk = true; }
      s.flagCount = Math.min(n, 5); s.flags = att.map((a) => a.src);
      // (o traversare la limita pragului de 0.45 S: numărul de steaguri e incert cu ±1 — pentru Stratul 4)
      if (n && near && !inkFlags) s.flagAlternatives = [{ flagCount: Math.max(0, Math.min(5, n + near)), p: 0.3 }];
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
      // (liber: nicio linie perpendiculară pe portativ nu pleacă din el — burta unui bemol stă lipită de bastonul lui)
      if (perpAll.some((A2) => distToSeg(sh.cx, sh.cy, A2.ends[0].x, A2.ends[0].y, A2.ends[1].x, A2.ends[1].y) <= sh.a + 0.2 * S)) continue;
      // (izolat pe verticala portativului: cerneala prin pată, perpendicular pe portativ, nu e mai lungă decât pata plus o
      //  linie de portativ pe care stă — capătul unui steag, rămas după ce extractorul i-a luat linia și tăiat de o linie
      //  de portativ, continuă dincolo de ea)
      // (și pe direcția portativului, când nu stă pe o linie a lui: o bucată din caseta unui becar sau de lângă burta
      //  unui bemol e lipită de restul glifei)
      if (grayAt) {
        const lim = 2 * sh.a + lineT(pa.St) + 1;
        if ([-1, -0.5, 0, 0.5, 1].some((f) => inkWidth(sh.cx + f * sh.a * d0[0], sh.cy + f * sh.a * d0[1], n0[0], n0[1], 2 * S) > lim)) continue;
        const U = Ucoord(sh.cx, sh.cy), V = Vcoord(sh.cx, sh.cy);
        if (!pa.St.rows.some((R) => Math.abs(V - (R.a + R.b * U)) <= R.t / 2 + sh.b) && inkWidth(sh.cx, sh.cy, d0[0], d0[1], 2 * S) > 2 * sh.a + 1) continue;
      }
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
      // (pauza stă liberă: niciun capăt al dreptunghiului nu atinge o tijă — un ciot lipit de tijă e o grindă scurtă)
      if (!freeOf(cx, cy, Math.max(0.4 * S, len / 2 + 0.15 * S)) || rests.some((r) => Math.hypot(r.x - cx, r.y - cy) < 0.8 * S)) return;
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
    // (o notă cu grinzi sau steaguri are capul PLIN — în afară de tremolo: un cap „gol” pe o tijă cu grinzi e o gaură
    //  măsurată greșit la rezoluție mică, nu o doime; capul se marchează plin, cu alternativa „gol” în contract)
    for (const h of headsOut) {
      const s = h.stems.length ? stemById.get(h.stems[0]) : null, k = s ? s.beamCount + (s.flagCount || 0) : 0;
      if (k > 0 && !h.whole && (h.hollow || h.centerEmpty)) { h.hollow = false; h.centerEmpty = false; h.fillOverride = 'grinzi/steaguri ⇒ plin'; }
      let d = h.whole ? 4 : (h.hollow || h.centerEmpty) ? 2 : 1 / 2 ** k;
      h.duration = d * (h.dots === 1 ? 1.5 : h.dots === 2 ? 1.75 : 1);
    }


    // --- 4b. alterație → cap (→ tijă); armura ---
    const accidentalHead = [], accOut = [];
    const firstHeadU = new Map(); headsOut.forEach((h) => { if (!firstHeadU.has(h.staff) || h.u < firstHeadU.get(h.staff)) firstHeadU.set(h.staff, h.u); });
    accidentals.forEach((A) => {
      const x = A.U * d0[0] + A.V * n0[0], y = A.U * d0[1] + A.V * n0[1];
      const q = project(x, y, A.staff);
      if (q.u < o.clefZone) return; // (în zona cheii nu sunt alterații: bucle și arce ale cheii)
      // părerea liniilor (cât de sigură: bare adevărate > completată de o linie de portativ > bemol) și a cernelii
      const lineConf = A.kind === 'bemol' ? 0.55 : A.bars && A.bars.some((b) => b.staff) ? 0.5 : 0.65;
      const ink = A.ink !== undefined ? A.ink : inkAcc(A.U, A.V, staffS(A.staff), 0.9);
      let kind = A.kind, conf = lineConf, source = A.source || 'linii';
      const alt = new Map([[A.kind, lineConf]]);
      if (ink) {
        alt.set(ink.kind, Math.max(alt.get(ink.kind) || 0, ink.conf));
        if (ink.kind === A.kind) conf = Math.min(0.98, 1 - (1 - lineConf) * (1 - ink.conf)); // două păreri independente
        else if (ink.cols === 2 && ink.conf > lineConf) { kind = ink.kind; conf = ink.conf * (1 - 0.5 * lineConf); source = 'cerneală'; }
        else conf = lineConf * (1 - 0.5 * ink.conf);
      }
      const alternatives = [...alt].filter(([k]) => k !== kind).map(([k, p]) => ({ kind: k, p: +p.toFixed(2) }));
      const acc = { id: accOut.length, kind, lineIds: A.lineIds, bars: A.bars || null, bulb: A.bulb || null, x, y, staff: A.staff, u: q.u, v: q.v, pos: Math.round(2 * q.v) / 2, head: null, stem: null, keySignature: false, confidence: +conf.toFixed(2), alternatives, source };
      let best = null;
      for (const h of headsOut) {
        if (h.staff !== A.staff || Math.abs(h.v - q.v) > o.accTol) continue;
        const du = h.u - q.u; if (du <= 0 || du > o.accReach) continue;
        if (!best || du < best.du) best = { h, du };
      }
      if (best) {
        acc.head = best.h.id; acc.stem = best.h.stems.length ? best.h.stems[0] : null;
        accidentalHead.push({ accidentalId: acc.id, headId: best.h.id, stemId: acc.stem, kind: acc.kind });
        if (acc.stem !== null) { const so = stemsOut.find((s) => s.id === acc.stem); if (so) so.accidentals.push(acc.id); }
      } else {
        const fh = firstHeadU.has(A.staff) ? firstHeadU.get(A.staff) : Infinity;
        acc.keySignature = q.u <= o.keyZone && q.u < fh;
      }
      accOut.push(acc);
    });
    // capete fără alterație, dar cu o glifă clară în fața lor (două verticale măsurate în cerneală + gaura casetei):
    // alterația pe care liniile rupte n-au dat-o (sursa „cerneală”)
    if (grayAt) for (const h of headsOut) {
      if (h.whole || accOut.some((a) => a.head === h.id) || h.u < o.clefZone + 2) continue;
      const S = staffS(h.staff), hu = Ucoord(h.x, h.y), hv = Vcoord(h.x, h.y);
      const ink = inkAcc(hu - sign * 1.5 * S, hv, S, 1.0);
      if (!ink || ink.cols !== 2 || !ink.glyph || !ink.hole || ink.conf < 0.6) continue;
      const du = sign * (hu - ink.U) / S; if (du < 0.5 || du > o.accReach) continue;
      const x = ink.U * d0[0] + ink.V * n0[0], y = ink.U * d0[1] + ink.V * n0[1], q = project(x, y, h.staff);
      if (Math.abs(q.v - h.v) > o.accTol + 0.3 || accOut.some((a) => a.staff === h.staff && Math.hypot(a.u - q.u, a.v - q.v) < 1)) continue;
      const acc = { id: accOut.length, kind: ink.kind, lineIds: [], bars: null, bulb: null, x, y, staff: h.staff, u: q.u, v: q.v, pos: Math.round(2 * q.v) / 2, head: h.id, stem: h.stems.length ? h.stems[0] : null, keySignature: false, confidence: +(0.85 * ink.conf).toFixed(2), alternatives: [{ kind: ink.kind === 'diez' ? 'becar' : 'diez', p: +(1 - ink.conf).toFixed(2) }], source: 'cerneală' };
      accidentalHead.push({ accidentalId: acc.id, headId: h.id, stemId: acc.stem, kind: acc.kind });
      if (acc.stem !== null) { const so = stemsOut.find((s) => s.id === acc.stem); if (so) so.accidentals.push(acc.id); }
      accOut.push(acc);
    }

    // --- 9b. PAUZE CU CÂRLIGE (optime, șaisprezecime, treizecidoime …): o trăsătură dreaptă, oblică (50–82° față de
    // portativ), care urcă spre DREAPTA (în sensul timpului), de 1–4.2 S, liberă (nu lângă o tijă sau un cap), în banda
    // portativului; la stânga ei, lipite de ea, unul sub altul, „cârligele” — pete de cerneală cât jumătate de spațiu —,
    // primul chiar la capătul de sus. Câte cârlige, atâtea „grinzi”: 1 = optime, 2 = șaisprezecime, 3 = treizecidoime.
    // (Totul în sistemul portativului: sensul timpului și „în jos” vin din cadru, nu din axele imaginii.)
    if (grayAt) {
      const tdir = [sign * d0[0], sign * d0[1]], ddir = [sign * n0[0], sign * n0[1]];
      for (const L of lines) {
        if (usedLine.has(L.id) || staffLike.has(L.id) || L.closed || L.type !== 'straight') continue;
        const e = endsOf(L), mx = (e[0][0] + e[1][0]) / 2, my = (e[0][1] + e[1][1]) / 2, pa = provAt(mx, my), S = pa.St.S;
        if (L.length < 1.0 * S || L.length > 4.2 * S || L.thickness > 0.35 * S) continue;
        // (trăsătura e ruptă de liniile portativului pe care le traversează: capetele se prelungesc pe direcția ei, cât
        //  ține cerneala, cel mult 1.5 S)
        const el = Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]) || 1, ew = [0, 1].map((i) => {
          const ux = (e[i][0] - e[1 - i][0]) / el, uy = (e[i][1] - e[1 - i][1]) / el;
          let t = 0; while (t < 1.5 * S && [0, 0.6, -0.6].some((w) => grayAt(e[i][0] + (t + 0.5) * ux - w * uy, e[i][1] + (t + 0.5) * uy + w * ux) < 0.5)) t += 0.5;
          return [e[i][0] + t * ux, e[i][1] + t * uy];
        });
        const q0 = project(ew[0][0], ew[0][1], pa.k), q1 = project(ew[1][0], ew[1][1], pa.k);
        const [T, B] = q0.v <= q1.v ? [{ p: ew[0], q: q0 }, { p: ew[1], q: q1 }] : [{ p: ew[1], q: q1 }, { p: ew[0], q: q0 }];
        const dv = B.q.v - T.q.v, du = T.q.u - B.q.u; if (!(du > 0)) continue;
        const ang = Math.atan2(dv, du) / DEG; if (ang < 50 || ang > 82) continue;
        const qm = project(mx, my, pa.k); if (Math.abs(qm.v) > o.headZone - 0.5 || qm.u < o.clefZone) continue; // (în banda notelor: pauzele vocilor de sus / de jos stau în afara portativului)
        if (!freeOf(mx, my, 0.6 * S) || rests.some((r) => Math.hypot(r.x - mx, r.y - my) < 1.0 * S)) continue;
        // cârligele: rând cu rând (pe v), cerneala de la 0.2 la 0.85 S la stânga trăsăturii; rândurile de pe o linie de
        // portativ nu spun nimic (nici nu încep, nici nu rup un cârlig)
        const rows = [], step = 0.5 / S;
        for (let v = T.q.v - 0.25; v <= B.q.v + 1e-9; v += step) {
          const f = (v - T.q.v) / (dv || 1), px = T.p[0] + f * (B.p[0] - T.p[0]), py = T.p[1] + f * (B.p[1] - T.p[1]);
          const k = Math.round(v); if (Math.abs(k) <= 2 && Math.abs(v - k) < (lineT(pa.St) / 2 + 0.25) / S) { rows.push({ v, s: null }); continue; }
          let c = 0, n = 0; for (let d = 0.2 * S; d <= 0.85 * S; d += 0.5) { n++; if (grayAt(px - d * tdir[0], py - d * tdir[1]) < 0.5) c++; }
          rows.push({ v, s: c >= Math.max(2, 0.25 * n) });
        }
        const hooks = []; let cur = null, gap = 0;
        for (const r of rows) {
          if (r.s === null) continue;
          if (r.s) { if (!cur) cur = { v0: r.v, v1: r.v }; cur.v1 = r.v; gap = 0; }
          else if (cur) { gap += step; if (gap >= 0.15) { hooks.push(cur); cur = null; gap = 0; } }
        }
        if (cur) hooks.push(cur);
        const hk = hooks.filter((h) => h.v1 - h.v0 >= 0.2 && h.v1 - h.v0 <= 1.0);
        // (un rând izolat de cerneală — marginea unei linii de portativ — nu e cârlig; o pată mai înaltă de 1 S nu e cârlig)
        if (!hk.length || hk.length > 4 || hk[0].v0 > T.q.v + 0.6 || hooks.some((h) => h.v1 - h.v0 > 1.0)) continue;
        // forma lui „7”: deasupra capătului de sus nu e cerneală (o tijă, un bemol continuă în sus); coada coboară sub
        // ultimul cârlig; nu e lângă o alterație (bara oblică a unui bemol, a unui diez)
        // (deasupra capătului de sus și deasupra primului cârlig — acolo urcă tija unui bemol a cărui burtă ar semăna cu
        //  un cârlig)
        const offStaffRow = (vv) => { const kk = Math.round(vv); return !(Math.abs(kk) <= 2 && Math.abs(vv - kk) < (lineT(pa.St) / 2 + 0.25) / S); };
        const above = [0.35, 0.6, 0.85].some((t) => offStaffRow(T.q.v - t) && grayAt(T.p[0] - t * S * ddir[0], T.p[1] - t * S * ddir[1]) < 0.5) ||
          [0.3, 0.55, 0.8, 1.05].some((l) => [0.6, 0.85, 1.1, 1.35].filter((t) => offStaffRow(hk[0].v0 - t + 0.25)).filter((t) => grayAt(T.p[0] - l * S * tdir[0] - (t - 0.25) * S * ddir[0], T.p[1] - l * S * tdir[1] - (t - 0.25) * S * ddir[1]) < 0.5).length >= 3);
        if (above || B.q.v - hk[hk.length - 1].v1 < 0.4) continue;
        if (accOut.some((A) => A.staff === pa.k && Math.abs(A.u - qm.u) < 1.2 && Math.abs(A.v - qm.v) < 2)) continue;
        // (cârligele sunt ale pauzei: niciunul nu e un cap de notă)
        const hx = (h) => { const v = (h.v0 + h.v1) / 2, f = (v - T.q.v) / (dv || 1); return [T.p[0] + f * (B.p[0] - T.p[0]) - 0.5 * S * tdir[0], T.p[1] + f * (B.p[1] - T.p[1]) - 0.5 * S * tdir[1]]; };
        if (!hk.every((h) => freeOf(...hx(h), 0.4 * S))) continue;
        const n = hk.length, cx = (T.p[0] + B.p[0]) / 2 - 0.3 * S * tdir[0], cy = (T.p[1] + B.p[1]) / 2 - 0.3 * S * tdir[1], q = project(cx, cy, pa.k);
        rests.push({ id: rests.length, type: 'flagRest', beats: 1 / 2 ** n, hooks: n, x: cx, y: cy, staff: pa.k, u: q.u, v: q.v, source: { kind: 'linie', id: L.id }, stroke: [T.p, B.p], hookPoints: hk.map(hx) });
      }
    }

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

    // ------------------------------------------------------------------------------------------------------------
    // CE E REVENDICAT: liniile și masele explicate de un simbol (restul rămân „neexplicate”, pe măsură, pentru Stratul 4)
    const claimedLine = new Set([...staffLike, ...barIds, ...accLine, ...accBarLine]);
    stemsOut.forEach((s) => { (s.lineIds || [s.lineId]).forEach((id) => claimedLine.add(id)); (s.flags || []).forEach((f) => { if (f.kind === 'linie') claimedLine.add(f.id); }); });
    beamsOut.forEach((B) => (B.lineIds || []).forEach((id) => claimedLine.add(id)));
    accOut.forEach((a) => { (a.lineIds || []).forEach((id) => claimedLine.add(id)); (a.bars || []).forEach((b) => { if (b.kind === 'linie') claimedLine.add(b.id); }); });
    rests.forEach((r) => { if (r.source && r.source.kind === 'linie') claimedLine.add(r.source.id); });
    wholeNotes.forEach((w) => { if (w.lineId !== null && w.lineId !== undefined) claimedLine.add(w.lineId); });
    headsOut.forEach((h) => { if (h.lineId !== null && h.lineId !== undefined) claimedLine.add(h.lineId); });
    // liniile suplimentare: scurte (0.9–3.5 S), culcate, subțiri, pe o poziție de linie în afara portativului, lângă un cap
    const ledger = new Set();
    for (const L of lines) {
      if (claimedLine.has(L.id) || L.closed || L.type !== 'straight' || !(L.length > 0)) continue;
      const a = axial(L); if (a === null || angDiff(a, th) > 5 * DEG) continue;
      const e = endsOf(L), mx = (e[0][0] + e[1][0]) / 2, my = (e[0][1] + e[1][1]) / 2, pa = provAt(mx, my), S = pa.St.S;
      if (L.length < 0.9 * S || L.length > 3.5 * S || L.thickness > 0.35 * S) continue;
      const pv = staffPosProv(pa.St, Ucoord(mx, my), Vcoord(mx, my)), kk = Math.round(pv);
      if (Math.abs(kk) < 3 || Math.abs(pv - kk) > 0.3) continue;
      if (headsOut.some((h) => h.staff === pa.k && Math.hypot(h.x - mx, h.y - my) <= 1.8 * S)) { ledger.add(L.id); claimedLine.add(L.id); }
    }

    // --- 12. LEGATO-URI (slurs) ȘI LEGĂTURI DE PRELUNGIRE (ties) ---
    // Un arc: o curbă subțire, deschisă, cu toate punctele de aceeași parte a coardei (săgeata 0.08–0.6 din coardă), cu
    // coarda culcată (≤ 45° față de portativ), în banda portativului. Capetele lui se leagă de capetele de notă de lângă
    // ele (≤ 1 S de marginea capului). TIE: două capete DIFERITE, consecutive pe aceeași înălțime (aceeași poziție), coarda
    // aproape paralelă cu portativul — de obicei bombat în partea opusă tijelor. SLUR: celelalte arce prinse de măcar un
    // cap, sau lungi (≥ 3 S) — frazare peste note diferite. Fiecare cu încredere și alternativa (tie ↔ slur).
    const ties = [], slurs = [];
    const headR = (h) => 0.5 * (h.size ? h.size[0] : 1.2) * staffS(h.staff);
    const endHead = (E, k, other) => {
      let best = null;
      for (const h of headsOut) {
        if (h.staff !== k || h === other) continue;
        const d = Math.hypot(h.x - E[0], h.y - E[1]) - headR(h);
        if (d <= staffS(k) && (!best || d < best.d)) best = { h, d };
      }
      return best;
    };
    // bucățile: un arc subțire iese adesea rupt de extractor (la tijele pe care le traversează, la cotituri) în curbe și
    // drepte scurte — se înlănțuie capăt la capăt (gol ≤ 0.8 S, direcția continuată la ≤ 55°), apoi lanțul e judecat ca arc
    const arcPieces = [];
    for (const L of lines) {
      if (L.closed || claimedLine.has(L.id) || !L.points || L.points.length < 2 || !(L.length > 0)) continue;
      const pm = L.points[L.points.length >> 1], pa = provAt(pm[0], pm[1]), S = pa.St.S;
      if (L.thickness > 0.45 * S || L.length < 0.6 * S) continue;
      const q = project(pm[0], pm[1], pa.k); if (Math.abs(q.v) > 8) continue;
      const P0 = L.points, n = P0.length, dirAt = (e) => { const a2 = e ? P0[n - 1] : P0[0]; let b2 = a2; for (let i = 1; i < n; i++) { b2 = e ? P0[n - 1 - i] : P0[i]; if (Math.hypot(b2[0] - a2[0], b2[1] - a2[1]) >= Math.min(0.8 * S, 0.5 * L.length)) break; } const l = Math.hypot(a2[0] - b2[0], a2[1] - b2[1]) || 1; return [(a2[0] - b2[0]) / l, (a2[1] - b2[1]) / l]; };
      arcPieces.push({ L, k: pa.k, S, pts: P0, out: [dirAt(0), dirAt(1)], link: [null, null] });
    }
    const AG = new Map(), agKey = (x, y) => Math.floor(x / 24) + ',' + Math.floor(y / 24);
    arcPieces.forEach((A, i) => [0, 1].forEach((e) => { const q = e ? A.pts[A.pts.length - 1] : A.pts[0], kk = agKey(q[0], q[1]); if (!AG.has(kk)) AG.set(kk, []); AG.get(kk).push([i, e]); }));
    const cand = [];
    arcPieces.forEach((A, i) => [0, 1].forEach((e) => {
      const q = e ? A.pts[A.pts.length - 1] : A.pts[0], gx = Math.floor(q[0] / 24), gy = Math.floor(q[1] / 24);
      for (let yy = gy - 1; yy <= gy + 1; yy++) for (let xx = gx - 1; xx <= gx + 1; xx++) for (const [j, f] of AG.get(xx + ',' + yy) || []) {
        if (j <= i || arcPieces[j].k !== A.k) continue;
        const B = arcPieces[j], r = f ? B.pts[B.pts.length - 1] : B.pts[0], gap = Math.hypot(r[0] - q[0], r[1] - q[1]); if (gap > 0.8 * A.S) continue;
        const dA = A.out[e], dB = B.out[f], cont = -(dA[0] * dB[0] + dA[1] * dB[1]); // capetele se privesc: direcțiile spre exterior opuse
        if (cont < Math.cos(55 * DEG)) continue;
        cand.push({ i, e, j, f, cost: gap / A.S + (1 - cont) * 4 });
      }
    }));
    cand.sort((p2, q2) => p2.cost - q2.cost);
    for (const c of cand) { const A = arcPieces[c.i], B = arcPieces[c.j]; if (A.link[c.e] || B.link[c.f]) continue; A.link[c.e] = [c.j, c.f]; B.link[c.f] = [c.i, c.e]; }
    const seenP = new Set(), chainsA = [];
    arcPieces.forEach((A, i) => {
      if (seenP.has(i)) return;
      // capătul lanțului: mergi spre capătul 0 cât timp e legat
      let cur = i, ent = 1, guard = 0;
      while (arcPieces[cur].link[1 - ent] && guard++ < 200) { const [j, f] = arcPieces[cur].link[1 - ent]; if (j === i) break; cur = j; ent = f; } // (intrat prin f, ieșim prin 1 − f)
      // acum cur e un capăt; parcurge înainte, intrând prin capătul (1 − ent)
      const pts = [], ids = []; let at = cur, inEnd = 1 - ent; guard = 0;
      while (at !== null && !seenP.has(at) && guard++ < 200) {
        seenP.add(at); const P2 = arcPieces[at]; ids.push(P2.L.id);
        const seq = inEnd === 0 ? P2.pts : P2.pts.slice().reverse(); pts.push(...seq);
        const nx2 = P2.link[1 - inEnd]; if (!nx2) break; at = nx2[0]; inEnd = nx2[1];
      }
      chainsA.push({ pts, ids, k: A.k, S: A.S, anyCurve: ids.some((id) => byId.get(id).type === 'curve'), thick: Math.max(...ids.map((id) => byId.get(id).thickness)) });
    });
    for (const C of chainsA) {
      const pts = C.pts, k = C.k, S = staffS(k), mid = pts[pts.length >> 1];
      const len = pts.reduce((s2, q, i2) => s2 + (i2 ? Math.hypot(q[0] - pts[i2 - 1][0], q[1] - pts[i2 - 1][1]) : 0), 0);
      if (len < 1.2 * S || pts.length < 4 || (!C.anyCurve && C.ids.length < 2)) continue;
      let E0 = pts[0], E1 = pts[pts.length - 1];
      const cxv = E1[0] - E0[0], cyv = E1[1] - E0[1], cl = Math.hypot(cxv, cyv); if (cl < S) continue;
      let pos = 0, neg = 0, sg = 0;
      for (const q of pts) { const dd = ((q[0] - E0[0]) * cyv - (q[1] - E0[1]) * cxv) / cl; if (dd > 0.15) pos++; else if (dd < -0.15) neg++; if (Math.abs(dd) > Math.abs(sg)) sg = dd; }
      const sag = Math.abs(sg);
      if (Math.min(pos, neg) > 0.1 * pts.length || sag < 0.08 * cl || sag > 0.6 * cl) continue;
      const ca = ((Math.atan2(cyv, cxv) % Math.PI) + Math.PI) % Math.PI; if (angDiff(ca, th) > 45 * DEG) continue;
      const qm = project(mid[0], mid[1], k); if (Math.abs(qm.v) > 8) continue;
      // (un arc care trece prin mijlocul unui cap e conturul capului / al unei alte figuri, nu legato)
      if (headsOut.some((h) => h.staff === k && Math.hypot(h.x - mid[0], h.y - mid[1]) < headR(h))) continue;
      const L = { id: C.ids[0] };
      let q0 = project(E0[0], E0[1], k), q1 = project(E1[0], E1[1], k);
      if (q1.u < q0.u) { [E0, E1] = [E1, E0]; [q0, q1] = [q1, q0]; }
      const b0 = endHead(E0, k, null), b1 = endHead(E1, k, b0 ? b0.h : null);
      const h0 = b0 ? b0.h : null, h1 = b1 ? b1.h : null;
      // bombat spre: semnul săgeții față de normala portativului (v crește în jos, în sensul timpului)
      const bulge = Math.sign(qm.v - (q0.v + q1.v) / 2); // +1 = în jos, −1 = în sus
      const stemDir = (h) => { const st = h && h.stems.length ? stemById.get(h.stems[0]) : null; return st ? (st.dir === 'sus' ? -1 : st.dir === 'jos' ? 1 : 0) : 0; };
      const away = h0 && stemDir(h0) ? bulge === -stemDir(h0) : null; // bombat opus tijei
      const samePitch = h0 && h1 && Math.abs(h0.v - h1.v) <= 0.3;
      const between = samePitch && headsOut.some((h) => h.staff === k && h !== h0 && h !== h1 && Math.abs(h.v - h0.v) <= 0.3 && h.u > Math.min(h0.u, h1.u) + 0.3 && h.u < Math.max(h0.u, h1.u) - 0.3);
      const flat = Math.abs(q1.v - q0.v) <= 0.6;
      const closeEnds = (b0 ? b0.d <= 0.5 * S : 0) + (b1 ? b1.d <= 0.5 * S : 0);
      const lineIds = C.ids.slice();
      if (h0 && h1 && samePitch && !between && flat && h1.u > h0.u) {
        const conf = Math.min(0.95, 0.5 + 0.1 * closeEnds + (away === true ? 0.15 : away === false ? -0.1 : 0) + (sag / cl >= 0.1 && sag / cl <= 0.35 ? 0.1 : 0));
        ties.push({ id: ties.length, lineId: L.id, lineIds, staff: k, fromHead: h0.id, toHead: h1.id, x1: E0[0], y1: E0[1], x2: E1[0], y2: E1[1], bulge: bulge > 0 ? 'jos' : 'sus', confidence: +conf.toFixed(2), alternatives: [{ kind: 'slur', p: +(1 - conf).toFixed(2) }] });
        lineIds.forEach((id) => claimedLine.add(id));
      } else if (h0 || h1 || cl >= 3 * S) {
        const atEnd = !h1 && q1.u >= (staves[k].U1 - staves[k].U0) / S - 2.5; // continuă pe rândul următor
        const conf = Math.min(0.9, 0.35 + 0.2 * ((h0 ? 1 : 0) + (h1 ? 1 : 0)) + (cl >= 3 * S ? 0.1 : 0) + 0.05 * closeEnds);
        const alternatives = [];
        if (samePitch || (h0 && atEnd)) alternatives.push({ kind: 'tie', p: +(samePitch ? 0.35 : 0.25).toFixed(2) });
        slurs.push({ id: slurs.length, lineId: L.id, lineIds, staff: k, fromHead: h0 ? h0.id : null, toHead: h1 ? h1.id : null, x1: E0[0], y1: E0[1], x2: E1[0], y2: E1[1], chordS: +(cl / S).toFixed(2), bulge: bulge > 0 ? 'jos' : 'sus', continues: atEnd, confidence: +conf.toFixed(2), alternatives });
        lineIds.forEach((id) => claimedLine.add(id));
      }
    }

    // --- 13. CONTRACTUL PENTRU STRATUL 4: încredere + alternative pe obiecte; pe măsură: cerneala neexplicată, suma
    // preliminară a duratelor și semnalele de imposibilitate locală. Nicio decizie de aici nu aruncă informația: ce e
    // incert are alternativele lângă el, ce n-a fost explicat rămâne listat. ---
    const clamp01 = (x) => +Math.max(0.02, Math.min(0.98, x)).toFixed(2);
    const medArea = median(headsOut.filter((h) => !(h.hollow || h.centerEmpty) && h.area > 0).map((h) => h.area)) || 1;
    headsOut.forEach((h) => {
      // forma: aria față de capul tipic al paginii și alungirea elipsei (un cap: ~1.2–1.8 : 1)
      const ar = h.area > 0 ? Math.abs(Math.log(h.area / medArea)) : 1, el = h.size && h.size[1] > 0 ? h.size[0] / h.size[1] : 1.5;
      let c = 0.85 - 0.5 * Math.min(1, ar) - (el < 1.05 || el > 2.4 ? 0.15 : 0) + (h.stems.length || h.whole ? 0.05 : -0.2);
      h.confidence = clamp01(c);
      h.alternatives = [];
      if (h.centerEmpty && !h.hollow) h.alternatives.push({ fill: 'plin', p: 0.3 }); // gaură doar în centru: poate fi un cap plin cu luciu
      else if (h.hollow && !h.whole) h.alternatives.push({ fill: 'plin', p: 0.1 });
    });
    // --- a doua metodă pentru grinzi: direct din cerneală. De fiecare parte a tijei (la 0.45 S și la 0.7 S de ea, pe
    // direcția portativului), de la capătul liber spre cap: câte treceri de cerneală cât o grindă (mai groase decât o
    // linie de portativ, mai subțiri de 1 S). Pe o parte, numărul e cel văzut la AMBELE distanțe (o pată vecină apare
    // doar la una); tija are atâtea grinzi cât partea cu mai multe (o grindă fracționară stă doar pe o parte). O trecere
    // mai lungă de 1 S nu e o grindă (un cap, un arc) — partea aceea nu se poate număra.
    const tBeamPage = median(beamsFinal.map((B) => B.thickness));
    // (la o tijă scurtă, teancul de grinzi coboară până aproape de cap: dincolo de 1 S de cap se mai numără doar
    //  trecerile lipite de teanc — la cel mult 0.6 S după precedenta —, iar cerneala capetelor tijei nu se numără)
    const inkBeams = (s) => {
      if (!grayAt || !s.freePoint || !s.headPoint) return null;
      const S = staffS(s.staff), St = staves[s.staff], [fx, fy] = s.freePoint, [hx, hy] = s.headPoint;
      const L = Math.hypot(fx - hx, fy - hy) || 1, ux = (hx - fx) / L, uy = (hy - fy) / L, span = Math.min(3.6 * S, L - 0.3 * S), near = L - 1.0 * S;
      const minRun = Math.max(0.28 * S, 2.2 * lineT(St), 0.55 * tBeamPage);
      const hs = (s.heads || []).map((k) => headsOut[k]).filter(Boolean);
      const inHead = (x, y) => hs.some((h) => {
        const dx = x - h.x, dy = y - h.y, ca = Math.cos(h.axis || 0), sa = Math.sin(h.axis || 0), a = h.size[0] * S / 2 + 0.2 * S, b = h.size[1] * S / 2 + 0.2 * S;
        return ((dx * ca + dy * sa) / a) ** 2 + ((-dx * sa + dy * ca) / b) ** 2 <= 1;
      });
      const sides = [];
      for (const side of [-1, 1]) {
        let n = Infinity, bad = false, stack = true;
        for (const off of [0.45, 0.7]) {
          const ox = d0[0] * side * off * S, oy = d0[1] * side * off * S;
          let a = null, last = null, c = 0, prevEnd = null;
          const close = () => {
            const l = last - a + 0.25;
            if (l >= minRun && (a <= near || (prevEnd !== null && a - prevEnd <= 0.6 * S))) {
              if (l > 1.0 * S) bad = true;
              if (prevEnd === null ? a > 0.6 * S : a - prevEnd > 0.6 * S) stack = false;
              c++; prevEnd = last;
            }
            a = null;
          };
          for (let t = -0.4 * S; t <= span; t += 0.25) {
            const x = fx + ux * t + ox, y = fy + uy * t + oy;
            if (grayAt(x, y) < 0.5 && !inHead(x, y)) { if (a === null) a = t; last = t; } else if (a !== null) close();
          }
          if (a !== null) close();
          n = Math.min(n, c);
        }
        sides.push(bad ? null : { n, stack });
      }
      if (sides[0] === null && sides[1] === null) return null;
      const best = [sides[0], sides[1]].filter(Boolean).sort((p2, q2) => q2.n - p2.n)[0];
      return best;
    };
    // (cerneala vede mai multe grinzi decât bucățile de grindă, toate într-un singur teanc pornit de la capătul liber —
    //  trecerile la cel mult 0.6 S una de alta: o grindă scurtă, fracționară, sau o bucată de grindă topită de
    //  extractor într-o masă. Numărul din cerneală devine citirea, cel din bucăți rămâne alternativa.)
    stemsOut.forEach((s) => {
      if (!s.beams.length) return;
      const k = inkBeams(s); if (k === null) return;
      s.beamCountInk = k.n;
      if (k.n > s.beamCount && k.stack) {
        s.beamCountGraph = s.beamCount; s.beamCount = k.n; s.beamSource = 'cerneală';
        for (const id of s.heads) { const h = headsOut[id]; if (!h || h.whole || h.hollow || h.centerEmpty || stemById.get(h.stems[0]) !== s) continue; h.duration = (1 / 2 ** (s.beamCount + (s.flagCount || 0))) * (h.dots === 1 ? 1.5 : h.dots === 2 ? 1.75 : 1); }
      }
    });
    const beamById = new Map(beamsFinal.map((B) => [B.id, B]));
    beamsFinal.forEach((B) => {
      const S = staffS(provAt((B.x1 + B.x2) / 2, (B.y1 + B.y2) / 2).k), len = Math.hypot(B.x2 - B.x1, B.y2 - B.y1) / S, tS = B.thickness / S;
      B.confidence = clamp01(0.55 + (tS >= 0.3 && tS <= 0.8 ? 0.15 : -0.1) + (B.stems.length >= 2 ? 0.15 : -0.1) + (len >= 1.2 ? 0.05 : -0.15) + (B.kind === 'masă' ? -0.1 : 0));
    });
    stemsOut.forEach((s) => {
      const S = staffS(s.staff), myB = s.beams.map((id) => beamById.get(id)).filter(Boolean);
      s.confidence = clamp01((s.heads.length ? 0.7 : 0.3) + (s.length >= 2.5 && s.length <= 5 ? 0.1 : -0.05) + (myB.length ? 0.1 * Math.min(1, ...myB.map((B) => B.confidence)) : 0));
      s.alternatives = [];
      // numărul de grinzi e incert dacă una din ele e o masă sau o bucată scurtă (< 1.2 S): ±1
      const weak = myB.filter((B) => B.kind === 'masă' || Math.hypot(B.x2 - B.x1, B.y2 - B.y1) / S < 1.2).length;
      if (s.beamCount && weak) s.alternatives.push({ beamCount: s.beamCount - 1, p: +(0.2 + 0.1 * Math.min(2, weak)).toFixed(2) });
      // (cerneala numără altfel decât bucățile de grindă: ambele citiri rămân, cu aceeași greutate — decide măsura)
      if (s.beamCountGraph !== undefined) s.alternatives.push({ beamCount: s.beamCountGraph, p: 0.3, source: 'grinzi' });
      else if (s.beamCountInk !== undefined && s.beamCountInk !== s.beamCount && s.beamCountInk > 0) s.alternatives.push({ beamCount: s.beamCountInk, p: 0.5, source: 'cerneală' });
      if (s.flagAlternatives) s.alternatives.push(...s.flagAlternatives);
      if (s.flagCount) s.flagConfidence = s.flagAlternatives ? 0.6 : 0.8;
    });
    dots.forEach((d) => { d.confidence = d.order === 1 ? 0.75 : 0.6; });
    rests.forEach((r) => {
      if (r.type === 'flagRest') { r.confidence = 0.75; r.alternatives = [r.hooks > 1 ? { beats: r.beats * 2, p: 0.15 } : null, r.hooks < 4 ? { beats: r.beats / 2, p: 0.15 } : null].filter(Boolean); return; }
      r.confidence = 0.7; r.alternatives = [{ beats: r.beats === 4 ? 2 : 4, p: 0.2 }];
    });
    wholeNotes.forEach((w) => { w.confidence = 0.75; });
    ties.forEach((t) => { const m = measureAt(t.staff, headsOut[t.fromHead].u); t.measure = m ? m.id : null; });
    slurs.forEach((sl) => { const h = sl.fromHead !== null ? headsOut[sl.fromHead] : sl.toHead !== null ? headsOut[sl.toHead] : null; const m = h ? measureAt(sl.staff, h.u) : null; sl.measure = m ? m.id : null; });

    // masele revendicate: capete, puncte, pauze, grinzi, steaguri, barele alterațiilor; și cele din cutia unei alterații
    const claimedMass = new Set([...accBarMass]);
    headsOut.forEach((h) => { if (h.massId !== null && h.massId !== undefined) claimedMass.add(h.massId); });
    dots.forEach((d) => claimedMass.add(d.massId));
    rests.forEach((r) => { if (r.source && r.source.kind === 'masă') claimedMass.add(r.source.id); });
    beamsOut.forEach((B) => (B.massIds || []).forEach((id) => claimedMass.add(id)));
    stemsOut.forEach((s) => (s.flags || []).forEach((f) => { if (f.kind === 'masă') claimedMass.add(f.id); }));
    wholeNotes.forEach((w) => { if (w.massId !== null && w.massId !== undefined) claimedMass.add(w.massId); });
    const inAccBox = (k, q) => accOut.some((a) => a.staff === k && Math.abs(a.u - q.u) <= 0.8 && Math.abs(a.v - q.v) <= 1.8);
    const inHeadOut = (k, x, y) => headsOut.some((h) => h.staff === k && Math.hypot(h.x - x, h.y - y) <= headR(h));
    measures.forEach((m) => { m.unclaimed = { lines: [], masses: [] }; m.signals = []; });
    for (const L of lines) {
      if (claimedLine.has(L.id) || !(L.length > 0) || !L.points || !L.points.length) continue;
      const pm = L.points[L.points.length >> 1], pa = provAt(pm[0], pm[1]), q = project(pm[0], pm[1], pa.k);
      if (Math.abs(q.v) > 5) continue;
      const m = measureAt(pa.k, q.u); if (!m || inAccBox(pa.k, q)) continue;
      const S = staffS(pa.k), a = axial(L);
      m.unclaimed.lines.push({ id: L.id, type: L.type, x: pm[0], y: pm[1], u: +q.u.toFixed(2), v: +q.v.toFixed(2), length: +(L.length / S).toFixed(2), thickness: +(L.thickness / S).toFixed(2), angle: a === null ? null : +(angDiff(a, th) / DEG).toFixed(1) });
    }
    for (const M of masses) {
      if (claimedMass.has(M.id)) continue;
      const sh = shapeOf(M); if (!sh) continue;
      const pa = provAt(sh.cx, sh.cy), q = project(sh.cx, sh.cy, pa.k), S = staffS(pa.k);
      if (Math.abs(q.v) > 5 || (M.area || 0) < 0.05 * S * S || inHeadOut(pa.k, sh.cx, sh.cy)) continue;
      const m = measureAt(pa.k, q.u); if (!m || inAccBox(pa.k, q)) continue;
      m.unclaimed.masses.push({ id: M.id, x: sh.cx, y: sh.cy, u: +q.u.toFixed(2), v: +q.v.toFixed(2), area: +((M.area || 0) / (S * S)).toFixed(2), size: [+(2 * sh.a / S).toFixed(2), +(2 * sh.b / S).toFixed(2)], hollow: !!(M.hollow || M.centerEmpty) });
    }
    // suma preliminară a duratelor (în pătrimi): o tijă contează o dată (acordul e o singură durată), pe voci după
    // sensul tijei; plus notele întregi și pauzele. Legăturile de prelungire nu adaugă timp.
    const durStem = (s) => Math.max(0, ...s.heads.map((id) => headsOut[id].duration || 0));
    const totals = [];
    measures.forEach((m) => {
      const bs = { total: 0, sus: 0, jos: 0, fărăSens: 0, note: 0, pauze: 0 };
      for (const id of m.stems) { const s = stemById.get(id); if (!s || !s.heads.length) continue; const d = durStem(s); bs.note += d; bs[s.dir === 'sus' ? 'sus' : s.dir === 'jos' ? 'jos' : 'fărăSens'] += d; }
      for (const id of m.wholeNotes) { const w = wholeNotes[id]; bs.note += 4; bs.fărăSens += 4; }
      for (const id of m.rests) bs.pauze += rests[id].beats;
      // totalul: pe axa timpului — evenimentele simultane (la ≤ 0.5 S pe u: un acord pe două tije, două voci aliniate)
      // contează o dată, cu durata cea mai scurtă (următorul eveniment începe după ea); tijele în sus și în jos ale
      // unei singure voci (sensul urmează înălțimea) se adună în ordine. Două voci cu ritmuri diferite: semnal.
      const ev = [];
      for (const id of m.stems) { const s = stemById.get(id); if (s && s.heads.length) ev.push({ u: s.u, d: durStem(s), dir: s.dir }); }
      for (const id of m.wholeNotes) ev.push({ u: wholeNotes[id].u, d: 4, dir: null });
      for (const id of m.rests) ev.push({ u: rests[id].u, d: rests[id].beats, dir: null });
      ev.sort((p2, q2) => p2.u - q2.u);
      let tot = 0, groups = 0, both = 0;
      for (let i = 0; i < ev.length;) { let j = i + 1; while (j < ev.length && ev[j].u - ev[j - 1].u <= 0.5) j++; const g = ev.slice(i, j); tot += Math.min(...g.map((e) => e.d)); groups++; if (g.some((e) => e.dir === 'sus') && g.some((e) => e.dir === 'jos')) both++; i = j; }
      bs.total = +tot.toFixed(3);
      for (const k2 of ['sus', 'jos', 'fărăSens', 'note', 'pauze']) bs[k2] = +bs[k2].toFixed(3);
      bs.events = ev.length; bs.simultaneous = both; m.beatSum = bs; totals.push(bs.total);
      const voices = both >= Math.max(2, 0.3 * groups) ? [bs.sus, bs.jos] : []; // două voci doar dacă tije sus/jos sună des împreună
      // semnale de imposibilitate locală
      for (const id of m.stems) { const s = stemById.get(id); if (s && !s.heads.length) m.signals.push({ kind: 'tijă-fără-cap', stem: id, x: (s.x1 + s.x2) / 2, y: (s.y1 + s.y2) / 2 }); }
      for (const M of m.unclaimed.masses) if (Math.abs(M.v) <= 2.6 && M.area >= 0.4 && M.area <= 1.8 && M.size[0] <= 2.5 * Math.max(0.1, M.size[1])) m.signals.push({ kind: 'masă-liberă', mass: M.id, x: M.x, y: M.y, note: 'cât un cap, fără tijă și fără forma unei note întregi' });
      for (let i = 0; i < m.heads.length; i++) for (let j = i + 1; j < m.heads.length; j++) { const a = headsOut[m.heads[i]], b = headsOut[m.heads[j]]; if (Math.hypot(a.x - b.x, a.y - b.y) < 0.45 * staffS(m.staff)) m.signals.push({ kind: 'suprapunere', heads: [a.id, b.id], x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); }
      for (const id of m.accidentals) { const a = accOut[id]; if (a.head === null) m.signals.push({ kind: 'alterație-fără-cap', accidental: id, x: a.x, y: a.y }); }
      if (voices.length === 2 && Math.abs(bs.sus - bs.jos) > 1e-6) m.signals.push({ kind: 'voci-inegale', sus: bs.sus, jos: bs.jos });
    });
    // durata obișnuită a unei măsuri pe pagină (moda, din măsurile cu note): o măsură care nu se închide e semnalată
    const mode = (() => { const c = new Map(); for (const t of totals) if (t > 0) c.set(t, (c.get(t) || 0) + 1); let best = null; for (const [t, n] of c) if (!best || n > best[1]) best = [t, n]; return best ? best[0] : null; })();
    measures.forEach((m) => { m.beatSum.expected = mode; if (mode !== null && m.beatSum.total > 0 && Math.abs(m.beatSum.total - mode) > 1e-6) m.signals.push({ kind: 'durată-neobișnuită', total: m.beatSum.total, expected: mode }); });
    ties.forEach((t) => { if (t.measure !== null) (measures[t.measure].ties = measures[t.measure].ties || []).push(t.id); });
    slurs.forEach((sl) => { if (sl.measure !== null) (measures[sl.measure].slurs = measures[sl.measure].slurs || []).push(sl.id); });

    return {
      frame, staves: stOut.map((s) => Object.assign(s, { system: systemOf(s.id) })), systems, measures, bars, barlines: barOut,
      stems: stemsOut, heads: headsOut, wholeNotes, rests, dots, beams: beamsFinal, accidentals: accOut, ties, slurs, ledgerLines: [...ledger],
      beamGroups: beamGroupsFinal,
      links: {
        headStem, beamStem: beamStemFinal, accidentalHead,
        headDot: dots.map((d) => ({ headId: d.head, dotId: d.id, order: d.order })),
        stemFlag: stemsOut.filter((s) => s.flagCount).map((s) => ({ stemId: s.id, flagCount: s.flagCount })),
        tie: ties.map((t) => ({ tieId: t.id, fromHead: t.fromHead, toHead: t.toHead })),
        slur: slurs.map((sl) => ({ slurId: sl.id, fromHead: sl.fromHead, toHead: sl.toHead })),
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
