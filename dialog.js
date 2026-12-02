/* ===========================================================================
   bete-search · dialog.js — canalul OCHI ↔ MATE (Stratul 4, pe o măsură)
   ---------------------------------------------------------------------------
   Două părți care vorbesc până rămâne O SINGURĂ soluție:

     OCHIUL  — ce s-a văzut: graful din relations.js (metoda 1) și, la cerere, o privire mai atentă direct pe
               imagine și pe cerneala locală din inspect.js (metoda 2). Răspunde doar cu ce măsoară, cu încredere.
     MATE    — ce e posibil: știe cât trebuie să dureze măsura și cum se compune durata unei note (cap plin / gol,
               câte grinzi + steaguri, câte puncte). Numără EXACT toate combinațiile care închid măsura, spune
               cazurile, deduce ce e forțat și întreabă doar ce taie cel mai mult din cazurile rămase.

   Discuția (exemplul de bază, 3 bețe în 4/4):
     OCHI  „Am găsit 3 bețe, fără grinzi, fără steaguri, fără puncte. Care-s cazurile posibile?”
     MATE  „1+1+2, 1+2+1, 2+1+1. Tu ce ai?”
     OCHI  „Primele 2 sunt pline.”
     MATE  „Atunci ultimul e gol, deci doime: 1+1+2. Soluție unică.”

   Regula de onestitate: mate nu trece niciodată peste o observație sigură a ochiului. Când măsura nu se închide, cere
   reverificarea exact a faptelor care ar închide-o; dacă ochiul ține la ce a văzut (≥ 85%), faptul rămâne, iar dacă
   nu mai e nimic de reverificat, verdictul e „contradicție” — nu o soluție inventată.

   Fără tuplete (deocamdată) și cu o singură voce: evenimentele care sună în același timp (capetele pe același u,
   ≤ 0.4 S) sunt un acord — aceeași durată. Duratele sunt exacte, în „tick”-uri: 1024 pe notă întreagă (o pătrime = 256).
   =========================================================================== */
function DialogFactory() {
  'use strict';
  const WHOLE = 1024, Q = 256;
  const SURE = 0.85; // de la ce încredere ochiul spune ceva ca fapt

  // durata unei note cu tijă: cap plin = pătrime / 2^k (k = grinzi + steaguri), cap gol = doime (fără grinzi și
  // steaguri); punctele: ×3/2, ×7/4
  const durTicks = (fill, k, dots) => {
    const base = fill === 'gol' ? WHOLE / 2 : Q >> k;
    return dots === 0 ? base : dots === 1 ? base * 3 / 2 : base * 7 / 4;
  };
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const qFrac = (t) => { const g = gcd(t, Q); const n = t / g, d = Q / g; return d === 1 ? String(n) : `${n}/${d}`; }; // în pătrimi
  const NAME = { 1024: 'întreagă', 512: 'doime', 256: 'pătrime', 128: 'optime', 64: 'șaisprezecime', 32: 'treizecidoime', 16: 'șaizecipătrime' };
  const durName = (t) => NAME[t] || (NAME[t / 1.5] ? NAME[t / 1.5] + ' cu punct' : NAME[t / 1.75] ? NAME[t / 1.75] + ' cu două puncte' : qFrac(t) + ' pătrimi');
  const ATTR = { fill: 'capul', k: 'grinzi + steaguri', dots: 'punctele', rest: 'pauza' };
  const say = (attr, v) => (attr === 'fill' ? (v === 'plin' ? 'plin' : 'gol') : attr === 'k' ? (v ? `${v} ${v === 1 ? 'grindă/steag' : 'grinzi/steaguri'}` : 'fără grindă și steag')
    : attr === 'rest' ? (v ? `${v} ${v === 1 ? 'timp' : 'timpi'}` : 'nu e pauză') : v ? `${v} ${v === 1 ? 'punct' : 'puncte'}` : 'fără punct');
  // ce atribute are o figură: nota (cap, grinzi + steaguri, puncte), pauza (câți timpi — sau că nu e pauză)
  const attrsOf = (e) => (e.kind === 'notă' ? ['fill', 'k', 'dots'] : e.kind === 'pauză' ? ['rest'] : []);

  // ---------------------------------------------------------------------------------------------------------
  // MATE: domeniile fiecărui atribut, numărarea exactă a soluțiilor (DP pe sloturi × timp scurs), marginalele,
  // deducțiile, întrebarea cea mai bună, lista cazurilor
  // ---------------------------------------------------------------------------------------------------------
  function Mate(events, target) {
    // fapte (valoare fixată) și observații nesigure (doar prior) pentru fiecare atribut al fiecărei note
    const st = new Map(events.map((e) => [e.id, { fact: {}, prior: {} }]));
    const domain = (e, a) => {
      const s = st.get(e.id);
      if (e.kind === 'pauză' && a === 'rest') {
        if (s.fact.rest !== undefined) return [s.fact.rest];
        const o = s.prior.rest ? s.prior.rest.v : e.ticks / Q;
        return [...new Set([o, o === 4 ? 2 : o === 2 ? 4 : o, 0])];
      }
      if (e.kind !== 'notă') return [null];
      if (s.fact[a] !== undefined) return [s.fact[a]];
      if (a === 'fill') return ['plin', 'gol'];
      const o = s.prior[a] ? s.prior[a].v : 0;
      if (a === 'k') return [o - 1, o, o + 1].filter((v) => v >= 0 && v <= 5);
      return [o - 1, o, o + 1].filter((v) => v >= 0 && v <= 2);
    };
    const priorP = (e, a, v) => {
      const s = st.get(e.id), p = s.prior[a];
      if (s.fact[a] !== undefined) return 1;
      if (!p) return a === 'fill' ? 0.5 : v === 0 ? 0.8 : 0.1;
      return v === p.v ? p.conf : (1 - p.conf) / Math.max(1, domain(e, a).length - 1);
    };
    // variantele unei note: (cap, k, puncte) → durată; capul gol nu are grinzi / steaguri
    const variants = (e) => {
      if (e.kind === 'întreagă') return [{ t: WHOLE, w: 1, as: {} }];
      if (e.kind === 'pauză') return domain(e, 'rest').map((r) => ({ t: r * Q, w: priorP(e, 'rest', r), as: { rest: r } }));
      const out = [];
      for (const fill of domain(e, 'fill')) for (const k of domain(e, 'k')) for (const dots of domain(e, 'dots')) {
        if (fill === 'gol' && k > 0) continue;
        out.push({ t: durTicks(fill, k, dots), w: priorP(e, 'fill', fill) * priorP(e, 'k', k) * priorP(e, 'dots', dots), as: { fill, k, dots } });
      }
      return out;
    };
    // sloturi: evenimentele de pe același u (≤ 0.5 S) sună împreună — aceeași durată
    const slots = [];
    for (const e of events.slice().sort((a, b) => a.u - b.u)) {
      const last = slots[slots.length - 1];
      if (last && e.u - last.u <= 0.4) last.ev.push(e); else slots.push({ u: e.u, ev: [e] });
    }
    const slotOptions = (sl) => {
      let opts = [{ t: null, w: 1, as: [] }];
      for (const e of sl.ev) {
        const nx = [];
        for (const o of opts) for (const v of variants(e)) if (o.t === null || o.t === v.t) nx.push({ t: v.t, w: o.w * v.w, as: o.as.concat([[e.id, v.as]]) });
        opts = nx;
      }
      return opts;
    };
    // numărare exactă (BigInt) + greutate (prior) pe fiecare stare (slot, timp scurs)
    const solve = () => {
      const opts = slots.map(slotOptions), n = slots.length;
      const F = Array.from({ length: n + 1 }, () => new Map()); F[0].set(0, { c: 1n, w: 1 });
      for (let i = 0; i < n; i++) for (const [t, s] of F[i]) for (const o of opts[i]) {
        const t2 = t + o.t; if (t2 > target) continue;
        const r = F[i + 1].get(t2) || { c: 0n, w: 0 }; r.c += s.c; r.w += s.w * o.w; F[i + 1].set(t2, r);
      }
      const Bk = Array.from({ length: n + 1 }, () => new Map()); Bk[n].set(target, { c: 1n, w: 1 });
      for (let i = n - 1; i >= 0; i--) for (const [t] of F[i]) {
        let c = 0n, w = 0;
        for (const o of opts[i]) { const b = Bk[i + 1].get(t + o.t); if (b) { c += b.c; w += o.w * b.w; } }
        if (c > 0n) Bk[i].set(t, { c, w });
      }
      const total = Bk[0].get(0) || { c: 0n, w: 0 };
      // marginalele: pentru fiecare (notă, atribut, valoare) — câte soluții și ce greutate o folosesc
      const marg = new Map();
      for (let i = 0; i < n; i++) for (const [t, f] of F[i]) for (const o of opts[i]) {
        const b = Bk[i + 1].get(t + o.t); if (!b) continue;
        const c = f.c * b.c, w = f.w * o.w * b.w;
        for (const [id, as] of o.as) for (const a of Object.keys(as)) {
          const key = `${id}|${a}|${as[a]}`, m = marg.get(key) || { c: 0n, w: 0 }; m.c += c; m.w += w; marg.set(key, m);
        }
      }
      return { count: total.c, weight: total.w, marg, opts, F, Bk };
    };
    // toate soluțiile (doar când sunt puține): drumuri prin DP, cea mai probabilă întâi
    const listAll = (R, max) => {
      const out = [];
      const rec = (i, t, path, w) => {
        if (out.length > max) return;
        if (i === slots.length) { if (t === target) out.push({ path: path.slice(), w }); return; }
        for (const o of R.opts[i]) { if (!R.Bk[i + 1].get(t + o.t)) continue; path.push(o); rec(i + 1, t + o.t, path, w * o.w); path.pop(); }
      };
      rec(0, 0, [], 1);
      return out.sort((a, b) => b.w - a.w);
    };
    const supported = (R, e, a) => domain(e, a).filter((v) => { const m = R.marg.get(`${e.id}|${a}|${v}`); return m && m.c > 0n; });
    // soluția cea mai probabilă (produsul greutăților maxim), pe stările care chiar închid măsura
    const bestPath = (R) => {
      const n = slots.length, V = Array.from({ length: n + 1 }, () => new Map()); V[0].set(0, { w: 1 });
      for (let i = 0; i < n; i++) for (const [t, s] of V[i]) for (const o of R.opts[i]) {
        const t2 = t + o.t; if (!R.Bk[i + 1].get(t2)) continue;
        const w = s.w * o.w, cur = V[i + 1].get(t2); if (!cur || w > cur.w) V[i + 1].set(t2, { w, prev: t, o });
      }
      const path = []; let t = target;
      for (let i = n; i > 0; i--) { const s = V[i].get(t); if (!s) return null; path.unshift(s.o); t = s.prev; }
      return { path, w: V[n].get(target).w };
    };
    return {
      slots, st, domain, solve, listAll, supported,
      setFact: (id, a, v) => { st.get(id).fact[a] = v; },
      unsetFact: (id, a) => { delete st.get(id).fact[a]; },
      setPrior: (id, a, v, conf) => { st.get(id).prior[a] = { v, conf }; },
      bestPath,
      // o combinație: scrisă întreagă dacă e scurtă, altfel pe durate (3 × 1/2 + 6 × 1/4 …)
      caseText: (sol) => {
        const path = sol.path.filter((o) => o.t > 0); // (o figură care „nu e pauză” nu durează nimic)
        if (path.length <= 10) return path.map((o) => qFrac(o.t)).join(' + ');
        const c = new Map(); for (const o of path) c.set(o.t, (c.get(o.t) || 0) + 1);
        return [...c].sort((x, y) => y[0] - x[0]).map(([t, k]) => `${k} × ${qFrac(t)}`).join(' + ');
      },
    };
  }

  // ---------------------------------------------------------------------------------------------------------
  // OCHIUL din graf: evenimentele măsurii și răspunsurile (metoda 1 = graful, metoda 2 = imaginea / cerneala)
  // ---------------------------------------------------------------------------------------------------------
  function graphEye(G, m, P, image) {
    const S = G.staves[m.staff].S, d = G.frame.d || G.frame.d0, n = G.frame.n || G.frame.n0;
    const gray = !image ? null : image.gray
      ? (x, y) => { x = Math.round(x); y = Math.round(y); return x < 0 || y < 0 || x >= image.width || y >= image.height ? 1 : image.gray[y * image.width + x]; }
      : (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= image.width || y >= image.height) return 1; const i = 4 * (y * image.width + x), D = image.data; return (0.299 * D[i] + 0.587 * D[i + 1] + 0.114 * D[i + 2]) / 255; };
    const stemOf = new Map(G.stems.map((s) => [s.id, s]));
    const events = [];
    for (const id of m.stems) {
      const s = stemOf.get(id); if (!s || !s.heads.length) continue;
      // (momentul notei = locul capetelor, nu al tijei: un acord cu tije în sus și în jos are capetele pe același u)
      const h = G.heads[s.heads[0]], hu = s.heads.reduce((a2, k) => a2 + G.heads[k].u, 0) / s.heads.length;
      events.push({ id: 's' + id, kind: 'notă', u: hu, label: `nota de pe poz. ${h.pos > 0 ? '+' : ''}${h.pos}`, stem: s, head: h });
    }
    for (const id of m.wholeNotes || []) events.push({ id: 'w' + id, kind: 'întreagă', u: G.wholeNotes[id].u, label: 'nota întreagă' });
    for (const id of m.rests || []) events.push({ id: 'r' + id, kind: 'pauză', u: G.rests[id].u, ticks: G.rests[id].beats * Q, label: `pauza de ${G.rests[id].beats} timpi`, rest: G.rests[id] });
    events.sort((a, b) => a.u - b.u);
    events.forEach((e, k) => { e.no = k + 1; });
    const byId = new Map(events.map((e) => [e.id, e]));
    // metoda 1: ce a hotărât graful, cu încrederea lui
    const look1 = (e, a) => {
      const s = e.stem, h = e.head;
      if (a === 'fill') {
        const gol = !!(h.hollow || h.centerEmpty), alt = (h.alternatives || []).find((x) => x.fill);
        return { v: gol ? 'gol' : 'plin', conf: Math.max(0.5, Math.min(0.97, (1 - (alt ? alt.p : 0.05)) * (0.6 + 0.4 * (h.confidence || 0.5)))), how: 'graful (forma capului)' };
      }
      if (a === 'k') {
        const v = (s.beamCount || 0) + (s.flagCount || 0), alt = (s.alternatives || []).find((x) => x.beamCount !== undefined || x.flagCount !== undefined);
        return { v, conf: alt ? 1 - alt.p : v ? 0.88 : 0.9, how: 'graful (grinzi și steaguri)' };
      }
      return { v: h.dots || 0, conf: 0.88, how: 'graful (puncte de prelungire)' };
    };
    // metoda 2: o privire mai atentă, direct pe imagine (cerneala din cap, trecerile grinzilor / steagurilor) și pe
    // cerneala locală din inspect.js (un punct mic, rotund, la dreapta capului)
    const look2 = (e, a) => {
      if (!gray) return null;
      const s = e.stem, h = e.head;
      if (a === 'fill') {
        const A = h.size[0] * S / 2, B = h.size[1] * S / 2, c = Math.cos(h.axis), sn = Math.sin(h.axis);
        let ink = 0, tot = 0;
        for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
          const p = i / 4 * 0.45, q = j / 4 * 0.45; if (p * p + q * q > 0.45 * 0.45) continue;
          const x = h.x + p * A * c - q * B * sn, y = h.y + p * A * sn + q * B * c; tot++; if (gray(x, y) < 0.5) ink++;
        }
        const r = ink / Math.max(1, tot);
        if (r >= 0.75) return { v: 'plin', conf: 0.95, how: `cerneala din mijlocul capului: ${Math.round(100 * r)}%` };
        if (r <= 0.35) return { v: 'gol', conf: 0.95, how: `cerneala din mijlocul capului: ${Math.round(100 * r)}%` };
        return { v: r >= 0.55 ? 'plin' : 'gol', conf: 0.6, how: `cerneala din mijlocul capului: ${Math.round(100 * r)}% (neclar)` };
      }
      if (a === 'k') {
        if (!s.freePoint || !s.headPoint) return null;
        const [fx, fy] = s.freePoint, [hx, hy] = s.headPoint, L = Math.hypot(fx - hx, fy - hy) || 1, ux = (hx - fx) / L, uy = (hy - fy) / L;
        let best = 0;
        for (const side of [-1, 1]) for (const off of [0.45, 0.8]) {
          const ox = -uy * side * off * S, oy = ux * side * off * S;
          let runs = 0, inRun = false, len = 0;
          const span = Math.min(2.8 * S, L - 1.2 * S);
          for (let t = -0.3 * S; t <= span; t += 0.5) {
            const k = gray(fx + ux * t + ox, fy + uy * t + oy) < 0.5;
            if (k) { if (!inRun) { inRun = true; len = 0; } len += 0.5; }
            else if (inRun) { inRun = false; if (len >= 0.15 * S && len <= 0.95 * S) runs++; }
          }
          if (inRun && len >= 0.15 * S && len <= 0.95 * S) runs++;
          best = Math.max(best, runs);
        }
        // (un teanc de 3+ grinzi, la rezoluție mică, își lipește golurile: numărătoarea e mai puțin sigură)
        return { v: Math.min(5, best), conf: best >= 3 ? 0.6 : 0.8, how: `trecerile de cerneală de lângă capătul liber al tijei: ${best}` };
      }
      if (!P || !P.inspectRegion) return null;
      const tx = d[0], ty = d[1], found = (P.inspectRegion(h.x + tx * 1.05 * S, h.y + ty * 1.05 * S, 0.7 * S) || []).filter((M) => {
        const E = M.ellipse || M.moments; if (!E || !(M.area > 0)) return false;
        const ar = M.area / (S * S), el = Math.max(E.a, E.b) / Math.max(0.1, Math.min(E.a, E.b));
        const dv = Math.abs((M.x - h.x) * n[0] + (M.y - h.y) * n[1]) / S;
        return ar >= 0.06 && ar <= 0.4 && el <= 1.7 && dv <= 0.6;
      });
      return { v: Math.min(2, found.length), conf: 0.85, how: `pete mici, rotunde, la dreapta capului: ${found.length}` };
    };
    return {
      events,
      label: (id) => { const e = byId.get(id); return e.kind === 'pauză' ? `pauza (figura ${e.no})` : `nota ${e.no}`; },
      // ce spune ochiul despre un atribut: întâi graful; dacă nu e sigur sau i se cere, se uită mai atent
      look: (id, a, closer) => {
        const e = byId.get(id); if (!e) return null;
        if (e.kind === 'pauză') { const r = e.rest; return a === 'rest' ? { v: r.beats, conf: r.confidence || 0.7, how: 'graful (dreptunghiul pauzei)', second: closer ? false : undefined } : null; }
        if (e.kind !== 'notă') return null;
        const r1 = look1(e, a); if (!closer && r1.conf >= SURE) return r1;
        const r2 = look2(e, a); if (!r2) return closer ? Object.assign({}, r1, { second: false }) : r1;
        if (r2.v === r1.v) return { v: r1.v, conf: Math.min(0.99, 1 - (1 - r1.conf) * (1 - r2.conf)), how: r1.how + ' + ' + r2.how, second: r2.conf >= 0.7 };
        // (cele două metode nu se înțeleg: câștigă cea mai sigură, dar cu încrederea scăzută)
        const w = r2.conf > r1.conf ? r2 : r1;
        return Object.assign({}, w, { conf: Math.max(0.5, w.conf - 0.25), how: `${r1.how}: ${r1.v}; ${r2.how} (cele două priviri nu se potrivesc)`, second: false });
      },
    };
  }

  // ---------------------------------------------------------------------------------------------------------
  // DIALOGUL pe o măsură
  // ---------------------------------------------------------------------------------------------------------
  function run(eye, target, opts = {}) {
    const T = [], ochi = (text, data) => T.push({ from: 'ochi', text, data }), mate = (text, data) => T.push({ from: 'mate', text, data });
    const events = eye.events, notes = events.filter((e) => e.kind === 'notă'), L = (id) => eye.label(id);
    const figs = events.filter((e) => attrsOf(e).length);
    if (!events.length) { ochi('Nu am găsit nimic în măsura asta.'); mate('O măsură goală nu închide nimic — rămâne de verificat (o pauză ratată?).'); return { verdict: 'goală', transcript: T, solution: null }; }
    const M = Mate(events, target);
    // 1. OCHIUL: scheletul și faptele sigure despre grinzi / steaguri / puncte (capul îl spune după ce întreabă mate)
    const structural = [];
    for (const e of figs) for (const a of attrsOf(e).filter((x) => x !== 'fill')) {
      const r = eye.look(e.id, a, false); if (!r) continue;
      M.setPrior(e.id, a, r.v, r.conf); if (r.conf >= SURE) { M.setFact(e.id, a, r.v); structural.push([e.id, a, r.v]); }
    }
    const nk = notes.filter((e) => M.st.get(e.id).fact.k > 0).length, nd = notes.filter((e) => M.st.get(e.id).fact.dots > 0).length;
    const others = events.length - notes.length;
    ochi(`Am găsit ${notes.length} ${notes.length === 1 ? 'băț' : 'bețe'}` + (others ? ` și ${others} ${others === 1 ? 'altă figură' : 'alte figuri'} (${events.filter((e) => e.kind !== 'notă').map((e) => e.label).join(', ')})` : '') +
      `; ${nk ? nk + (nk === 1 ? ' are grinzi sau steaguri' : ' au grinzi sau steaguri') : 'fără grinzi și steaguri'}, ${nd ? nd + ' cu punct' : 'fără puncte'}. Care-s cazurile posibile?`, { events: events.map((e) => ({ id: e.id, kind: e.kind, u: e.u })), facts: structural });
    let R = M.solve();
    const listCases = (pre) => {
      if (R.count === 0n) return mate(`${pre}nicio combinație nu umple ${qFrac(target)} pătrimi.`);
      const all = R.count <= 8n ? M.listAll(R, 8) : null;
      mate(`${pre}${all ? all.map((s) => M.caseText(s)).join(', ') : R.count + ' combinații posibile'} (în pătrimi, măsura are ${qFrac(target)}).`, { count: R.count.toString() });
    };
    listCases('');
    // 2. „Tu ce ai?” — ochiul spune ce e sigur despre capete
    const known = [], unsure = [];
    for (const e of notes) {
      const r = eye.look(e.id, 'fill', false); if (!r) continue;
      M.setPrior(e.id, 'fill', r.v, r.conf);
      if (r.conf >= SURE) { M.setFact(e.id, 'fill', r.v); known.push([e.id, r.v]); } else unsure.push([e.id, r.v, r.conf]);
    }
    if (R.count !== 1n) {
      mate('Tu ce ai?');
      const grp = (v) => known.filter((x) => x[1] === v).map((x) => eye.label(x[0]).replace('nota ', ''));
      const pl = grp('plin'), gl = grp('gol');
      ochi((pl.length ? `${pl.length === notes.length ? 'Toate' : 'Notele ' + pl.join(', ')} ${pl.length === 1 ? 'are capul plin' : 'au capul plin'}` : '') + (pl.length && gl.length ? '; ' : '') +
        (gl.length ? `${gl.length === 1 ? 'nota ' + gl[0] + ' are' : 'notele ' + gl.join(', ') + ' au'} capul gol` : '') + (!pl.length && !gl.length ? 'Nu sunt sigur de niciun cap' : '') +
        (unsure.length ? `; de ${unsure.map((x) => eye.label(x[0])).join(', ')} nu sunt sigur` : '') + '. Tu ce zici?', { facts: known, unsure });
    }
    // 3. bucla: deducții, întrebări, verificări. Un fapt spus de ochi e tare până când măsura nu se mai închide; atunci
    // mate caută CEL MAI MIC set de fapte care, schimbate, o închid (întâi cele mai puțin sigure), și îi cere ochiului
    // să se uite mai atent exact acolo. Ce ochiul confirmă și a doua oară (altă metodă) e verificat și nu se mai atinge.
    const conf = new Map(); // încrederea fiecărui fapt („id|atribut”); deducțiile lui mate: 0.5
    for (const e of figs) for (const a of attrsOf(e)) { const p = M.st.get(e.id).prior[a]; if (p && M.st.get(e.id).fact[a] !== undefined) conf.set(e.id + '|' + a, p.conf); }
    const verified = new Set(), announced = new Set(), asked = new Set();
    const factList = () => { const out = []; for (const e of figs) for (const a of attrsOf(e)) { const v = M.st.get(e.id).fact[a]; if (v !== undefined) out.push({ id: e.id, a, v, c: conf.get(e.id + '|' + a) || 0.5 }); } return out; };
    const sayNote = (id, a, v) => `${L(id)}: ${ATTR[a]} ${say(a, v)}`;
    let guard = 0;
    for (; guard < 60; guard++) {
      R = M.solve();
      if (R.count === 0n) {
        const free = factList().filter((f) => !verified.has(f.id + '|' + f.a)).sort((p2, q2) => p2.c - q2.c);
        const relaxed = [];
        for (const f of free) { M.unsetFact(f.id, f.a); relaxed.push(f); if (M.solve().count > 0n) break; }
        if (M.solve().count === 0n) {
          relaxed.forEach((f) => M.setFact(f.id, f.a, f.v));
          mate(`Cu ce vezi tu, nicio combinație nu umple ${qFrac(target)} pătrimi, nici dacă schimb tot ce nu e verificat. Contradicție confirmată: lipsește ceva (o pauză sau o notă ratată), e în plus ceva, ori bara de măsură e greșită.`);
          return { verdict: 'contradicție', transcript: T, solution: null, questions: asked.size };
        }
        // (doar ce trebuie: faptele care se pot pune la loc fără să închidă iar drumul se pun la loc)
        for (const f of relaxed.slice().sort((p2, q2) => q2.c - p2.c)) { M.setFact(f.id, f.a, f.v); if (M.solve().count === 0n) M.unsetFact(f.id, f.a); else relaxed.splice(relaxed.indexOf(f), 1); }
        const bp = M.bestPath(M.solve());
        const need = relaxed.map((f) => { const i = M.slots.findIndex((s) => s.ev.some((e) => e.id === f.id)), as = (bp.path[i].as.find((x) => x[0] === f.id) || [null, {}])[1]; return Object.assign({}, f, { want: as[f.a] }); }).filter((f) => f.want !== undefined && f.want !== f.v);
        mate(`Nu se închide. Ca să iasă ${qFrac(target)}, ar trebui ${need.map((f) => `${L(f.id)} ${f.a === 'fill' ? 'cu capul ' + say('fill', f.want) : f.a === 'rest' ? '— ' + say('rest', f.want) : 'cu ' + say(f.a, f.want)} (tu ai zis ${say(f.a, f.v)})`).join('; ')}. Uită-te mai atent.`, { recheck: need });
        const replies = [];
        for (const f of need) {
          const r = eye.look(f.id, f.a, true), key = f.id + '|' + f.a;
          if (r && r.v === f.want && r.conf >= 0.6) { M.setFact(f.id, f.a, f.want); conf.set(key, r.conf); verified.add(key); replies.push(`${L(f.id)}: da, ${say(f.a, f.want)} (${r.how})`); }
          else if (r && r.v === f.v && r.conf >= SURE) { M.setFact(f.id, f.a, f.v); verified.add(key); replies.push(`${L(f.id)}: nu, văd sigur ${say(f.a, f.v)} (${r.how})`); }
          else { conf.delete(key); M.setPrior(f.id, f.a, f.v, 0.5); replies.push(`${L(f.id)}: nu pot spune sigur (${r ? r.how : 'nu am a doua metodă'}) — rămâne deschis`); }
        }
        // (ce n-a trebuit schimbat se pune la loc; ce ochiul n-a putut lămuri rămâne deschis — mate hotărăște acolo)
        const needKey = new Set(need.map((f) => f.id + '|' + f.a));
        for (const f of relaxed) if (!needKey.has(f.id + '|' + f.a) && M.st.get(f.id).fact[f.a] === undefined) M.setFact(f.id, f.a, f.v);
        ochi(replies.join('; ') + '.', { answers: replies });
        continue;
      }
      // deducții noi: atribute care au o singură valoare în TOATE soluțiile
      const ded = [];
      for (const e of figs) for (const a of attrsOf(e)) {
        if (M.st.get(e.id).fact[a] !== undefined) continue;
        const sup = M.supported(R, e, a); if (sup.length !== 1 || announced.has(e.id + a)) continue;
        announced.add(e.id + a); M.setFact(e.id, a, sup[0]); conf.set(e.id + '|' + a, 0.5); ded.push([e.id, a, sup[0]]);
      }
      if (ded.length) {
        R = M.solve();
        const shown = ded.filter(([id, a]) => a === 'fill' || (M.st.get(id).prior[a] && M.st.get(id).prior[a].v !== M.st.get(id).fact[a]));
        if (shown.length) {
          const parts = shown.slice(0, 6).map(([id, a, v]) => {
            const e = events.find((x) => x.id === id), V = M.st.get(id).fact, t = durTicks(V.fill !== undefined ? V.fill : 'plin', V.k || 0, V.dots || 0);
            if (a === 'rest') return `${L(id)}: ${v ? 'pauză de ' + say('rest', v) : 'nu e pauză'}`;
            return `${L(id)} ${a === 'fill' ? 'e ' + (v === 'plin' ? 'plină' : 'goală') : 'are ' + say(a, v)}` + (M.domain(e, 'fill').length === 1 && M.domain(e, 'k').length === 1 && M.domain(e, 'dots').length === 1 ? `, deci ${durName(t)}` : '');
          });
          mate(`Atunci ${parts.join('; ')}${shown.length > 6 ? ` (și încă ${shown.length - 6})` : ''}.`, { deduced: ded });
        }
        // ce a dedus mate contrazice o observație nesigură a ochiului? atunci ochiul se uită mai atent
        for (const [id, a, v] of ded) {
          const p = M.st.get(id).prior[a];
          if (!p || p.v === v || p.conf < 0.5 || verified.has(id + '|' + a)) continue;
          mate(`Tu credeai ${say(a, p.v)} la ${L(id)} (${Math.round(100 * p.conf)}%). Verifică, te rog.`);
          const r = eye.look(id, a, true);
          // (mate nu poate trece peste o observație sigură a ochiului: dacă ochiul ține la ce a văzut, faptul rămâne)
          if (r && r.v !== v && r.conf >= SURE) { ochi(`Tot ${say(a, r.v)} văd (${r.how}).`, { answer: r }); M.setFact(id, a, r.v); conf.set(id + '|' + a, r.conf); verified.add(id + '|' + a); }
          else if (r && r.v === v) { ochi(`Da: ${say(a, v)} (${r.how}).`, { answer: r }); verified.add(id + '|' + a); }
          else { ochi(r ? `Văd mai degrabă ${say(a, r.v)} (${r.how}), dar nu sunt sigur — se poate ${say(a, v)}.` : 'Nu am cum să verific mai bine.', { answer: r }); verified.add(id + '|' + a); }
        }
        continue;
      }
      if (R.count === 1n) break;
      // întrebarea cea mai bună: atributul nesigur cu cea mai mare entropie a greutăților peste soluții
      let best = null;
      for (const e of figs) for (const a of attrsOf(e)) {
        if (M.st.get(e.id).fact[a] !== undefined || asked.has(e.id + a)) continue;
        const sup = M.supported(R, e, a); if (sup.length < 2) continue;
        const ws = sup.map((v) => R.marg.get(`${e.id}|${a}|${v}`).w), W = ws.reduce((x, y) => x + y, 0) || 1;
        const H = -ws.reduce((h, w) => h + (w > 0 ? (w / W) * Math.log(w / W) : 0), 0);
        if (!best || H > best.H) best = { e, a, sup, H };
      }
      if (!best) break;
      asked.add(best.e.id + best.a);
      mate(`Rămân ${R.count} cazuri. ${L(best.e.id)}: ${best.a === 'fill' ? 'capul e plin sau gol' : best.a === 'k' ? 'câte grinzi și steaguri are' : best.a === 'rest' ? 'ce pauză e' : 'are punct'}? (după calcul poate fi ${best.sup.map((v) => say(best.a, v)).join(' sau ')})`, { ask: { id: best.e.id, attr: best.a, options: best.sup } });
      const r = eye.look(best.e.id, best.a, true), key = best.e.id + '|' + best.a;
      if (r && r.conf >= 0.6 && best.sup.includes(r.v)) { M.setFact(best.e.id, best.a, r.v); conf.set(key, r.conf); verified.add(key); ochi(`${say(best.a, r.v)[0].toUpperCase() + say(best.a, r.v).slice(1)} (${r.how}).`, { answer: r }); }
      else if (r && r.conf >= SURE) { M.setFact(best.e.id, best.a, r.v); conf.set(key, r.conf); verified.add(key); ochi(`Văd ${say(best.a, r.v)} (${r.how}) — nu se potrivește cu ce zici tu.`, { answer: r }); }
      else ochi(`Nu pot spune sigur (${r ? r.how : 'nu am cum să mă uit mai bine'}).`, { answer: r });
    }
    R = M.solve();
    if (R.count === 0n) { mate('Contradicție: nicio combinație nu închide măsura.'); return { verdict: 'contradicție', transcript: T, solution: null, questions: asked.size }; }
    const top = M.bestPath(R), alts = R.count > 1n && R.count <= 4n ? M.listAll(R, 4).filter((s) => M.caseText(s) !== M.caseText(top)).slice(0, 3) : [];
    const solution = top.path.flatMap((o, i) => M.slots[i].ev.map((e) => ({ eventId: e.id, ticks: o.t, quarters: qFrac(o.t), name: durName(o.t), attrs: (o.as.find((x) => x[0] === e.id) || [null, {}])[1] })));
    if (R.count === 1n) {
      mate(`Soluție unică: ${M.caseText(top)} = ${qFrac(target)}.`, { solution });
      return { verdict: 'dovedit', transcript: T, solution, questions: asked.size };
    }
    mate(`Mai rămân ${R.count} cazuri și nu mai am ce să te întreb. Cel mai probabil: ${M.caseText(top)} (nedovedit${alts.length ? '; alternativ: ' + alts.map((s) => M.caseText(s)).join(', ') : ''}).`, { solution, count: R.count.toString() });
    return { verdict: 'cel mai probabil', transcript: T, solution, questions: asked.size, count: R.count.toString() };
  }

  // toată pagina: câte un dialog pe măsură; durata măsurii = cea dată sau cea mai frecventă de pe pagină
  function runGraph(G, P, image, opts = {}) {
    if (!G || !G.measures) return [];
    const target = opts.measureTicks || Math.round((opts.meterQuarters || (G.measures[0] && G.measures[0].beatSum && G.measures[0].beatSum.expected) || 4) * Q);
    return G.measures.map((m) => {
      const eye = graphEye(G, m, P, image), r = run(eye, target);
      return Object.assign({ measureId: m.id, staff: m.staff, index: m.index, target: qFrac(target) }, r);
    });
  }

  return { run, runGraph, graphEye, Mate, durTicks, WHOLE, Q, SURE };
}

if (typeof self !== 'undefined') self.DialogFactory = DialogFactory;
if (typeof module !== 'undefined' && module.exports) module.exports = DialogFactory;
