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

   Timpul: figurile de pe aceeași coloană (capetele pe același u, ≤ 0.7 S, sau suprapuse pe orizontală) încep împreună și pot avea durate diferite
   (voci); momentul următor începe când se termină prima notă care încă sună. Fără tuplete (deocamdată). Duratele sunt exacte, în „tick”-uri: 1024 pe notă întreagă (o pătrime = 256).
   =========================================================================== */
function DialogFactory() {
  'use strict';
  const WHOLE = 1024, Q = 256;
  const SURE = 0.85; // de la ce încredere ochiul spune ceva ca fapt
  const STATE_CAP = 400000; // (plafonul de tranziții al numărătorii: peste el, numărătoarea nu e completă — nimic „dovedit”)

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
  const ATTR = { fill: 'capul', k: 'grinzi + steaguri', dots: 'punctele', rest: 'pauza', join: 'începutul' };
  const say = (attr, v) => (attr === 'fill' ? (v === 'plin' ? 'plin' : 'gol') : attr === 'k' ? (v ? `${v} ${v === 1 ? 'grindă/steag' : 'grinzi/steaguri'}` : 'fără grindă și steag')
    : attr === 'rest' ? (v ? `${qFrac(Math.round(v * Q))} ${v === 1 ? 'timp' : 'timpi'}` : 'nu e pauză')
    : attr === 'join' ? (v ? 'odată cu coloana următoare (mutată la stânga)' : 'la locul ei') : v ? `${v} ${v === 1 ? 'punct' : 'puncte'}` : 'fără punct');
  // ce atribute are o figură: nota (cap, grinzi + steaguri, puncte), pauza (câți timpi — sau că nu e pauză)
  // (o notă dintr-o voce, mutată la stânga pentru că locul ei din coloană e ocupat de altă voce: și când începe)
  const attrsOf = (e) => (e.kind === 'notă' ? (e.displaced ? ['fill', 'k', 'dots', 'join'] : ['fill', 'k', 'dots']) : e.kind === 'pauză' ? ['rest'] : []);

  // ---------------------------------------------------------------------------------------------------------
  // MATE: domeniile fiecărui atribut, numărarea exactă a soluțiilor (DP pe sloturi × timp scurs), marginalele,
  // deducțiile, întrebarea cea mai bună, lista cazurilor
  // ---------------------------------------------------------------------------------------------------------
  function Mate(events, target) {
    // fapte (valoare fixată) și observații nesigure (doar prior, cu alternativele văzute de cealaltă metodă) pentru
    // fiecare atribut al fiecărei note
    const st = new Map(events.map((e) => [e.id, { fact: {}, prior: {} }]));
    const MAXV = { k: 5, dots: 2 };
    const domain = (e, a) => {
      const s = st.get(e.id);
      if (e.kind === 'pauză' && a === 'rest') {
        if (s.fact.rest !== undefined) return [s.fact.rest];
        const o = s.prior.rest ? s.prior.rest.v : e.ticks / Q, alts = ((e.rest && e.rest.alternatives) || []).map((x) => x.beats);
        return [...new Set([o, ...alts, 0])];
      }
      if (e.kind !== 'notă') return [null];
      if (s.fact[a] !== undefined) return [s.fact[a]];
      if (a === 'join') return e.displaced ? [0, 1] : [0];
      if (a === 'fill') return ['plin', 'gol'];
      const p = s.prior[a], o = p ? p.v : 0, alts = (p && p.alts) || [];
      return [...new Set([o - 1, o, o + 1, ...alts])].filter((v) => v >= 0 && v <= MAXV[a]).sort((x, y) => x - y);
    };
    const priorP = (e, a, v) => {
      const s = st.get(e.id), p = s.prior[a];
      if (s.fact[a] !== undefined) return 1;
      if (!p) return a === 'fill' || a === 'join' ? 0.5 : v === 0 ? 0.8 : 0.1;
      if (v === p.v) return p.conf;
      const alts = (p.alts || []).filter((x) => x !== p.v), rest = 1 - p.conf, nOther = Math.max(1, domain(e, a).length - 1 - alts.length);
      if (alts.includes(v)) return rest * 0.8 / alts.length;
      return rest * (alts.length ? 0.2 : 1) / nOther;
    };
    // variantele unei note: (cap, k, puncte) → durată; capul gol nu are grinzi / steaguri. Variantele cu aceeași durată
    // formează un grup (pentru numărare sunt interschimbabile: câte sunt și ce greutate au împreună)
    const groupsOf = (e) => {
      if (e.kind === 'întreagă') return [{ t: WHOLE, w: 1, c: 1n, vars: [{ as: {}, w: 1 }] }];
      const by = new Map();
      const add = (t, w, as, j = 0) => { if (t > target || !(w > 0)) return; const key = t + '|' + j, g = by.get(key) || { t, join: j, w: 0, c: 0n, vars: [] }; g.w += w; g.c += 1n; g.vars.push({ as, w }); by.set(key, g); };
      if (e.kind === 'pauză') for (const r of domain(e, 'rest')) add(r * Q, priorP(e, 'rest', r), { rest: r });
      else for (const join of e.displaced ? domain(e, 'join') : [0]) for (const fill of domain(e, 'fill')) for (const k of domain(e, 'k')) for (const dots of domain(e, 'dots')) {
        if (fill === 'gol' && k > 0) continue;
        add(durTicks(fill, k, dots), priorP(e, 'fill', fill) * priorP(e, 'k', k) * priorP(e, 'dots', dots) * (e.displaced ? priorP(e, 'join', join) : 1), e.displaced ? { fill, k, dots, join } : { fill, k, dots }, join);
      }
      for (const g of by.values()) g.vars.sort((x, y) => y.w - x.w);
      return [...by.values()];
    };
    // COLOANE: figurile de pe același u (≤ 0.7 S — capetele aliniate pe verticală) încep în același moment; pot avea
    // durate diferite (voci: o pătrime sus, două optimi la mijloc, o pătrime jos). Momentul următor începe când se
    // termină PRIMA notă care încă sună (o voce care tace mai devreme — fără pauză scrisă — e voie, doar la sfârșit).
    // (și capetele care se suprapun pe orizontală — cu cel puțin 0.25 S — sună împreună: două note la rând nu-și
    //  suprapun capetele; o voce e doar împinsă puțin într-o parte, ca tijele să nu se lovească)
    const overlap = (a, b) => a.u0 !== undefined && b.u0 !== undefined && Math.min(a.u1, b.u1) - Math.max(a.u0, b.u0) >= 0.25;
    const slots = [];
    for (const e of events.slice().sort((a, b) => a.u - b.u)) {
      const last = slots[slots.length - 1];
      if (last && (e.u - last.u <= 0.7 || last.ev.some((q) => overlap(q, e)))) last.ev.push(e); else slots.push({ u: e.u, ev: [e] });
    }
    // opțiunile unei coloane: câte un grup de durată pentru fiecare figură (produsul cartezian al grupurilor)
    const slotOptions = (sl) => {
      let opts = [{ w: 1, c: 1n, items: [] }];
      for (const e of sl.ev) {
        const gs = groupsOf(e), nx = [];
        for (const o of opts) for (const g of gs) nx.push({ w: o.w * g.w, c: o.c * g.c, items: o.items.concat([{ id: e.id, t: g.t, g, as: g.vars[0].as, join: g.join || 0 }]) });
        opts = nx;
      }
      return opts;
    };
    // GRUPELE de note unite prin grinzi (regula de notație): o grupă ține o durată „rotundă” — 2^m sau 3·2^m
    // dintr-o pătrime — și începe (deci se și termină) pe un multiplu al părții ei comune cu pătrimea: 16 șaisprezecimi
    // nu încep pe a doua șaisprezecime a timpului, 3 șaisprezecimi după o pauză de șaisprezecime se termină pe timp.
    const groupInfo = new Map(); // grupă → { first: coloana primei note, last: coloana ultimei, ids din ultima coloană }
    slots.forEach((sl, i) => sl.ev.forEach((e) => {
      if (!e.group) return;
      const g = groupInfo.get(e.group) || { first: i, last: i, lastIds: [] };
      g.first = Math.min(g.first, i); if (i > g.last) { g.last = i; g.lastIds = []; } if (i === g.last) g.lastIds.push(e.id);
      groupInfo.set(e.group, g);
    }));
    for (const [gid, g] of groupInfo) if (g.first === g.last) groupInfo.delete(gid);
    const startsAt = slots.map((_, i) => [...groupInfo].filter(([, g]) => g.first === i).map(([gid]) => gid));
    const endsAt = slots.map((_, i) => [...groupInfo].filter(([, g]) => g.last === i).map(([gid, g]) => ({ gid, ids: g.lastIds })));
    const roundT = (T) => { if (!(T > 0)) return false; let x = T; if (x % 3 === 0) x /= 3; return Number.isInteger(x) && (x & (x - 1)) === 0; };
    const groupOK = (t0, T) => roundT(T) && t0 % gcd(T, Q) === 0;
    // tranziția: din momentul t (cu notele care încă sună, „act”; grupele începute, „open”), coloana aleasă (a i-a)
    // → momentul următor
    // (def: duratele figurilor „mutate la stânga” din coloana de dinainte — încep odată cu coloana asta)
    const keyOf = (t, act, open, def) => t + '|' + act.join(',') + (open && open.length ? '|' + open.map((x) => x.join(':')).join(',') : '') + (def && def.length ? '|d' + def.join(',') : '');
    const step = (s0, o, last, i) => {
      const t = s0.t, act = s0.act, open = s0.open, ends = act.slice(), nd = [];
      for (const dt of s0.def || []) ends.push(t + dt);
      for (const it of o.items) if (it.t > 0) { if (it.join) nd.push(it.t); else ends.push(t + it.t); }
      if (ends.some((e) => e > target) || (last && nd.length)) return null;
      nd.sort((a, b) => a - b);
      let op = open || [];
      if (i !== undefined && (startsAt[i].length || endsAt[i].length)) {
        op = op.concat(startsAt[i].map((gid) => [gid, t]));
        for (const { gid, ids } of endsAt[i]) {
          const g0 = op.find((x) => x[0] === gid); if (!g0) continue;
          const end = t + Math.max(...o.items.filter((it) => ids.includes(it.id)).map((it) => it.t));
          if (!groupOK(g0[1], end - g0[1])) return null;
          op = op.filter((x) => x !== g0);
        }
        op.sort((a, b) => (a[0] < b[0] ? -1 : 1));
      }
      if (last) return (ends.length ? Math.max(...ends) : t) === target ? 'END' : null;
      // (o coloană în care nu începe nimic — figura ei s-a dovedit „nu e pauză” — nu mută momentul: notele care sună
      //  sună mai departe, coloana următoare începe tot acum)
      if (!o.items.some((it) => it.t > 0) && !(s0.def || []).length) return { t, act: act.slice(), open: op, def: [] };
      if (!ends.length) return { t, act: [], open: op, def: nd };
      const tn = Math.min(...ends);
      return { t: tn, act: ends.filter((e) => e > tn).sort((a, b) => a - b), open: op, def: nd };
    };
    // numărare exactă (BigInt) + greutate (prior): DP pe coloane × (moment, note care încă sună)
    const solve = () => {
      const opts = slots.map(slotOptions), n = slots.length;
      // (fiecare coloană care are o notă trebuie să înceapă strict după cea dinainte: timpul minim rămas)
      const minT = opts.map((os) => Math.min(...os.map((o) => Math.min(Infinity, ...o.items.map((it) => it.t).filter((t) => t > 0)))));
      const need = new Array(n + 1).fill(0); for (let i = n - 2; i >= 0; i--) need[i] = need[i + 1] + (Number.isFinite(minT[i + 1]) && opts[i + 1].every((o) => o.items.some((it) => it.t > 0 && !it.join)) ? 1 : 0);
      const minStep = Math.min(...minT.filter(Number.isFinite), WHOLE);
      const F = Array.from({ length: n + 1 }, () => new Map()); F[0].set(keyOf(0, []), { c: 1n, w: 1, t: 0, act: [], open: [] });
      let states = 0, truncated = false;
      for (let i = 0; i < n && !truncated; i++) for (const [, s] of F[i]) {
        if (truncated) break;
        for (const o of opts[i]) {
          if (++states > STATE_CAP) { truncated = true; break; }
          const nx = step(s, o, i === n - 1, i); if (!nx) continue;
          if (nx !== 'END' && nx.t + need[i] * minStep > target) continue;
          const k2 = nx === 'END' ? 'END' : keyOf(nx.t, nx.act, nx.open, nx.def), r = F[i + 1].get(k2) || { c: 0n, w: 0, t: nx.t, act: nx.act, open: nx.open, def: nx.def };
          r.c += s.c * o.c; r.w += s.w * o.w; F[i + 1].set(k2, r);
        }
      }
      const Bk = Array.from({ length: n + 1 }, () => new Map()); Bk[n].set('END', { c: 1n, w: 1 });
      if (!truncated) for (let i = n - 1; i >= 0; i--) for (const [k, s] of F[i]) {
        let c = 0n, w = 0;
        for (const o of opts[i]) { const nx = step(s, o, i === n - 1, i); if (!nx) continue; const b = Bk[i + 1].get(nx === 'END' ? 'END' : keyOf(nx.t, nx.act, nx.open, nx.def)); if (b) { c += o.c * b.c; w += o.w * b.w; } }
        if (c > 0n) Bk[i].set(k, { c, w });
      }
      const total = n ? (Bk[0].get(keyOf(0, [])) || { c: 0n, w: 0 }) : { c: target === 0 ? 1n : 0n, w: 1 };
      // marginalele: întâi pe grupuri (figură, durată), apoi pe atribute — fiecare variantă a grupului ia partea ei
      const margG = new Map(), marg = new Map();
      if (!truncated) for (let i = 0; i < n; i++) for (const [, f] of F[i]) for (const o of opts[i]) {
        const nx = step(f, o, i === n - 1, i); if (!nx) continue;
        const b = Bk[i + 1].get(nx === 'END' ? 'END' : keyOf(nx.t, nx.act, nx.open, nx.def)); if (!b) continue;
        const c = f.c * o.c * b.c, w = f.w * o.w * b.w;
        for (const it of o.items) { const key = it.id + '|' + it.t + '|' + (it.join || 0), m = margG.get(key) || { c: 0n, w: 0, g: it.g, id: it.id }; m.c += c; m.w += w; margG.set(key, m); }
      }
      for (const m of margG.values()) for (const v of m.g.vars) for (const a of Object.keys(v.as)) {
        const key = `${m.id}|${a}|${v.as[a]}`, r = marg.get(key) || { c: 0n, w: 0 };
        r.c += m.c / m.g.c; r.w += m.g.w > 0 ? m.w * v.w / m.g.w : 0; marg.set(key, r);
      }
      return { count: truncated ? 0n : total.c, weight: total.w, marg, opts, F, Bk, truncated, states };
    };
    const nextKey = (R, i, s, o) => { const nx = step(s, o, i === slots.length - 1, i); return nx ? (nx === 'END' ? 'END' : keyOf(nx.t, nx.act, nx.open, nx.def)) : null; };
    // toate soluțiile (doar când sunt puține): drumuri prin DP, cea mai probabilă întâi
    const listAll = (R, max) => {
      const out = [];
      const rec = (i, key, path, w) => {
        if (out.length > max) return;
        if (i === slots.length) { if (key === 'END') out.push({ path: path.slice(), w }); return; }
        const s = R.F[i].get(key); if (!s) return;
        for (const o of R.opts[i]) { const k2 = nextKey(R, i, s, o); if (!k2 || !R.Bk[i + 1].get(k2)) continue; path.push(o); rec(i + 1, k2, path, w * o.w); path.pop(); }
      };
      if (slots.length) rec(0, keyOf(0, []), [], 1);
      return out.sort((a, b) => b.w - a.w);
    };
    const supported = (R, e, a) => domain(e, a).filter((v) => { const m = R.marg.get(`${e.id}|${a}|${v}`); return m && m.c > 0n; });
    // soluția cea mai probabilă (produsul greutăților maxim), pe stările care chiar închid măsura
    const bestPath = (R) => {
      const n = slots.length; if (!n) return { path: [], w: 1 };
      const V = Array.from({ length: n + 1 }, () => new Map()); V[0].set(keyOf(0, []), { w: 1 });
      for (let i = 0; i < n; i++) for (const [k] of V[i]) {
        const s = R.F[i].get(k); if (!s) continue;
        for (const o of R.opts[i]) {
          const k2 = nextKey(R, i, s, o); if (!k2 || !R.Bk[i + 1].get(k2)) continue;
          const w = V[i].get(k).w * o.w, cur = V[i + 1].get(k2); if (!cur || w > cur.w) V[i + 1].set(k2, { w, prev: k, o });
        }
      }
      const path = []; let k = 'END';
      for (let i = n; i > 0; i--) { const s = V[i].get(k); if (!s) return null; path.unshift(s.o); k = s.prev; }
      return { path, w: V[n].get('END').w };
    };
    // atribuirea unei figuri într-o soluție (în grupul ei de durată, varianta cea mai probabilă)
    const assignOf = (sol, id) => { for (const o of sol.path) for (const it of o.items) if (it.id === id) return it; return null; };
    return {
      slots, st, domain, solve, listAll, supported,
      setFact: (id, a, v) => { st.get(id).fact[a] = v; },
      unsetFact: (id, a) => { delete st.get(id).fact[a]; },
      setPrior: (id, a, v, conf, alts) => { st.get(id).prior[a] = { v, conf, alts: alts || [] }; },
      bestPath, assignOf,
      // o combinație: coloană cu coloană (voci simultane între paranteze: „(1 | 1/2)”); lungă → pe durate
      caseText: (sol) => {
        const cols = sol.path.map((o) => o.items.filter((it) => it.t > 0).map((it) => it.t)).filter((ts) => ts.length); // (ce „nu e pauză” nu durează)
        const flat = cols.flat();
        if (cols.length <= 10) return cols.map((ts) => (ts.length === 1 ? qFrac(ts[0]) : '(' + ts.map(qFrac).join(' | ') + ')')).join(' + ');
        const c = new Map(); for (const t of flat) c.set(t, (c.get(t) || 0) + 1);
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
      // (întinderea capetelor pe u, în S: jumătatea lățimii elipsei pe direcția portativului)
      const thd = Math.atan2(d[1], d[0]), hw = (q) => (q.size ? Math.hypot(q.size[0] / 2 * Math.cos(q.axis - thd), q.size[1] / 2 * Math.sin(q.axis - thd)) : 0.6);
      const u0 = Math.min(...s.heads.map((k) => G.heads[k].u - hw(G.heads[k]))), u1 = Math.max(...s.heads.map((k) => G.heads[k].u + hw(G.heads[k])));
      events.push({ id: 's' + id, kind: 'notă', u: hu, u0, u1, label: `nota de pe poz. ${h.pos > 0 ? '+' : ''}${h.pos}`, stem: s, head: h });
    }
    // grupele de grinzi întregi în măsura asta (o grupă care trece bara nu se verifică aici)
    const inM = new Set(m.stems);
    (G.beamGroups || []).forEach((g, gi) => {
      if (g.length < 2 || !g.every((id) => inM.has(id))) return;
      for (const e of events) if (g.includes(e.stem.id)) e.group = 'g' + gi;
    });
    for (const id of m.wholeNotes || []) events.push({ id: 'w' + id, kind: 'întreagă', u: G.wholeNotes[id].u, label: 'nota întreagă' });
    for (const id of m.rests || []) events.push({ id: 'r' + id, kind: 'pauză', u: G.rests[id].u, ticks: G.rests[id].beats * Q, label: `pauza de ${qFrac(Math.round(G.rests[id].beats * Q))} ${G.rests[id].beats === 1 ? 'timp' : 'timpi'}`, rest: G.rests[id] });
    events.sort((a, b) => a.u - b.u);
    // (o notă singură în coloana ei, fără grindă, la cel mult 2.5 S înaintea coloanei următoare: dacă locul capului ei
    //  în coloana aceea — aceeași înălțime — e acoperit de cerneală (tija, grinzile, capul altei voci), gravorul a mutat-o
    //  la stânga, ca să nu se lovească. Poate începe odată cu coloana aceea: întrebarea rămâne a lui mate.)
    if (gray) for (const e of events) {
      if (e.kind !== 'notă' || e.group || events.some((q) => q !== e && Math.abs(q.u - e.u) <= 0.7)) continue;
      const nxt = events.filter((q) => q.u > e.u + 0.7 && q.u <= e.u + 2.5); if (!nxt.length) continue;
      const u1 = Math.min(...nxt.map((q) => q.u)), h = e.head, A = h.size[0] * S / 2, B = h.size[1] * S / 2, c = Math.cos(h.axis), sn = Math.sin(h.axis), ox = d[0] * (u1 - e.u) * S, oy = d[1] * (u1 - e.u) * S;
      let ink = 0, tot = 0;
      for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
        const p2 = i / 5, q2 = j / 5; if (p2 * p2 + q2 * q2 > 1) continue;
        const x = h.x + ox + p2 * A * c - q2 * B * sn, y = h.y + oy + p2 * A * sn + q2 * B * c, v = h.v + ((x - h.x) * n[0] + (y - h.y) * n[1]) / S;
        if (Math.abs(Math.round(v)) <= 2 && Math.abs(v - Math.round(v)) < 0.15) continue; // (liniile portativului trec prin orice cap)
        tot++; if (gray(x, y) < 0.5) ink++;
      }
      if (tot && ink >= 0.4 * tot) { e.displaced = true; e.dispHow = `locul capului ei în coloana următoare (${(u1 - e.u).toFixed(1)} S mai la dreapta) e acoperit de cerneală: ${Math.round(100 * ink / tot)}%`; }
    }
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
        const v = (s.beamCount || 0) + (s.flagCount || 0), alts = (s.alternatives || []).filter((x) => x.beamCount !== undefined || x.flagCount !== undefined);
        const other = [...new Set(alts.map((x) => (x.beamCount !== undefined ? x.beamCount + (s.flagCount || 0) : (s.beamCount || 0) + x.flagCount)))].filter((x) => x !== v);
        const pAlt = alts.reduce((m, x) => Math.max(m, x.p), 0);
        return { v, conf: alts.length ? 1 - pAlt : v ? 0.88 : 0.9, alts: other, how: 'graful (grinzi și steaguri)' + (s.beamCountInk !== undefined && s.beamCountInk !== s.beamCount ? `; cerneala numără ${s.beamCountInk} grinzi` : '') };
      }
      if (a === 'join') return { v: e.displaced ? 1 : 0, conf: 0.7, how: e.dispHow || 'la locul ei' };
      // (încrederea punctelor din graf, când are: un punct nesigur nu e fapt)
      const dc = (G.dots || []).filter((q) => q.head === h.id).map((q) => q.confidence).filter((c) => c !== undefined);
      return { v: h.dots || 0, conf: h.dots && dc.length ? Math.min(0.88, ...dc) : 0.88, how: 'graful (puncte de prelungire)' };
    };
    // metoda 2: o privire mai atentă, direct pe imagine (cerneala din cap, trecerile grinzilor / steagurilor) și pe
    // cerneala locală din inspect.js (un punct mic, rotund, la dreapta capului)
    const look2 = (e, a) => {
      if (!gray || a === 'join') return null;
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
        // (numărătoarea grinzilor din cerneală, făcută deja de relations.js pe ambele părți ale tijei)
        if (s.beamCountInk !== undefined) return { v: s.beamCountInk + (s.flagCount || 0), conf: 0.8, how: `trecerile de cerneală ale grinzilor, de o parte și de alta a tijei: ${s.beamCountInk}` };
        // (citirea steagurilor din cerneală, făcută de relations.js pe dreapta tijei, cu liniile de portativ deosebite)
        if (s.flagCountInk !== undefined && !(s.beamCount > 0)) {
          const counted = s.flagInkHow === 'teanc' || s.flagInkHow === 'prinderi';
          return { v: s.flagCountInk, conf: counted || !s.flagCountInk ? 0.8 : 0.7, how: `cerneala steagurilor, pe dreapta tijei: ${s.flagCountInk ? (counted ? s.flagCountInk + ' prinderi distincte' : 'cel puțin unul') : 'nimic prins de tijă'}` };
        }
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
        if (e.kind === 'pauză') {
          if (a !== 'rest') return null;
          const r = e.rest, r1 = { v: r.beats, conf: r.confidence || 0.7, alts: (r.alternatives || []).map((x) => x.beats), how: r.type === 'flagRest' ? `graful (pauză cu ${r.hooks} ${r.hooks === 1 ? 'cârlig' : 'cârlige'})` : 'graful (dreptunghiul pauzei)' };
          if (r1.conf >= SURE && !closer) return r1;
          // a doua privire (pauza cu cârlige): fiecare cârlig e o pată plină, mică, rotunjită, chiar la locul lui — din
          // masele locale ale lui inspect.js (alt drum decât rândurile de cerneală din care a ieșit pauza)
          if (r.type === 'flagRest' && r.hookPoints && P && P.inspectRegion) {
            const ok = r.hookPoints.filter(([x, y]) => (P.inspectRegion(x, y, 0.6 * S) || []).some((M) => {
              const ar = (M.area || 0) / (S * S), E = M.ellipse || M.moments; if (!E || M.hollow || ar < 0.06 || ar > 0.7) return false;
              return Math.hypot(M.x - x, M.y - y) <= 0.6 * S && Math.max(E.a, E.b) <= 2.2 * Math.max(0.1, Math.min(E.a, E.b));
            })).length;
            if (ok === r.hookPoints.length) return Object.assign({}, r1, { conf: Math.min(0.99, 1 - (1 - r1.conf) * 0.15), how: r1.how + ` + ${ok === 1 ? 'cârligul e o pată plină, rotunjită' : 'fiecare cârlig e o pată plină, rotunjită'}, la locul lui`, second: true });
            return Object.assign({}, r1, { how: r1.how + `; la a doua privire, ${ok} din ${r.hookPoints.length} cârlige sunt pete pline`, second: false });
          }
          return Object.assign({}, r1, { second: closer ? false : undefined });
        }
        if (e.kind !== 'notă') return null;
        const r1 = look1(e, a); if (!closer && r1.conf >= SURE) return r1;
        const r2 = look2(e, a); if (!r2) return closer ? Object.assign({}, r1, { second: false }) : r1;
        if (r2.v === r1.v) return { v: r1.v, conf: Math.min(0.99, 1 - (1 - r1.conf) * (1 - r2.conf)), how: r1.how + ' + ' + r2.how, second: r2.conf >= 0.7 };
        // (cele două metode nu se înțeleg: câștigă cea mai sigură, dar cu încrederea scăzută)
        const w = r2.conf > r1.conf ? r2 : r1, o2 = w === r1 ? r2 : r1;
        return Object.assign({}, w, { conf: Math.max(0.5, w.conf - 0.25), alts: [...new Set([o2.v, ...(r1.alts || []), ...(r2.alts || [])])].filter((x) => x !== w.v), how: `${r1.how}: ${r1.v}; ${r2.how} (cele două priviri nu se potrivesc)`, second: false });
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
      M.setPrior(e.id, a, r.v, r.conf, r.alts); if (r.conf >= SURE) { M.setFact(e.id, a, r.v); structural.push([e.id, a, r.v]); }
    }
    const nk = notes.filter((e) => M.st.get(e.id).fact.k > 0).length, nd = notes.filter((e) => M.st.get(e.id).fact.dots > 0).length;
    const others = events.length - notes.length;
    ochi(`Am găsit ${notes.length} ${notes.length === 1 ? 'băț' : 'bețe'}` + (others ? ` și ${others} ${others === 1 ? 'altă figură' : 'alte figuri'} (${events.filter((e) => e.kind !== 'notă').map((e) => e.label).join(', ')})` : '') +
      `; ${nk ? nk + (nk === 1 ? ' are grinzi sau steaguri' : ' au grinzi sau steaguri') : 'fără grinzi și steaguri'}, ${nd ? nd + ' cu punct' : 'fără puncte'}. Care-s cazurile posibile?`, { events: events.map((e) => ({ id: e.id, kind: e.kind, u: e.u, u0: e.u0, u1: e.u1 })), facts: structural });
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
      M.setPrior(e.id, 'fill', r.v, r.conf, r.alts);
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
    // (ce ochiul a spus fără să fie sigur, la cererea lui mate, și ce a dedus mate din asta: o soluție e DOVEDITĂ doar dacă
    //  rămâne unică și fără ele)
    const weak = new Set(), deduced = new Set();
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
        const need = relaxed.map((f) => { const it = M.assignOf(bp, f.id); return Object.assign({}, f, { want: it ? it.as[f.a] : undefined }); }).filter((f) => f.want !== undefined && f.want !== f.v);
        mate(`Nu se închide. Ca să iasă ${qFrac(target)}, ar trebui ${need.map((f) => `${L(f.id)} ${f.a === 'fill' ? 'cu capul ' + say('fill', f.want) : f.a === 'rest' ? '— ' + say('rest', f.want) : 'cu ' + say(f.a, f.want)} (tu ai zis ${say(f.a, f.v)})`).join('; ')}. Uită-te mai atent.`, { recheck: need });
        const replies = [];
        for (const f of need) {
          const r = eye.look(f.id, f.a, true), key = f.id + '|' + f.a;
          if (r && r.v === f.want && r.conf >= 0.6) { M.setFact(f.id, f.a, f.want); conf.set(key, r.conf); verified.add(key); if (r.conf < SURE) weak.add(key); replies.push(`${L(f.id)}: da, ${say(f.a, f.want)} (${r.how})`); }
          else if (r && r.v === f.v && r.conf >= SURE) { M.setFact(f.id, f.a, f.v); verified.add(key); replies.push(`${L(f.id)}: nu, văd sigur ${say(f.a, f.v)} (${r.how})`); }
          else { conf.delete(key); M.setPrior(f.id, f.a, f.v, 0.5, [f.want, ...((r && r.alts) || [])]); replies.push(`${L(f.id)}: nu pot spune sigur (${r ? r.how : 'nu am a doua metodă'}) — rămâne deschis`); }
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
        announced.add(e.id + a); M.setFact(e.id, a, sup[0]); conf.set(e.id + '|' + a, 0.5); deduced.add(e.id + '|' + a); ded.push([e.id, a, sup[0]]);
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
      if (r && r.conf >= 0.6 && best.sup.includes(r.v)) { M.setFact(best.e.id, best.a, r.v); conf.set(key, r.conf); verified.add(key); if (r.conf < SURE) weak.add(key); ochi(`${say(best.a, r.v)[0].toUpperCase() + say(best.a, r.v).slice(1)} (${r.how}).`, { answer: r }); }
      else if (r && r.conf >= SURE) { M.setFact(best.e.id, best.a, r.v); conf.set(key, r.conf); verified.add(key); ochi(`Văd ${say(best.a, r.v)} (${r.how}) — nu se potrivește cu ce zici tu.`, { answer: r }); }
      else ochi(`Nu pot spune sigur (${r ? r.how : 'nu am cum să mă uit mai bine'}).`, { answer: r });
    }
    R = M.solve();
    if (R.count === 0n) { mate('Contradicție: nicio combinație nu închide măsura.'); return { verdict: 'contradicție', transcript: T, solution: null, questions: asked.size }; }
    const top = M.bestPath(R), alts = R.count > 1n && R.count <= 4n ? M.listAll(R, 4).filter((s) => M.caseText(s) !== M.caseText(top)).slice(0, 3) : [];
    const solution = top.path.flatMap((o) => o.items.map((it) => ({ eventId: it.id, ticks: it.t, quarters: qFrac(it.t), name: it.t ? durName(it.t) : 'nu durează (nu e pauză)', attrs: it.as })));
    if (R.count === 1n) {
      // proba: fără răspunsurile nesigure ale ochiului (și fără ce a dedus mate din ele), soluția rămâne unică?
      const loose = [...weak, ...deduced].map((k) => { const i = k.lastIndexOf('|'), id = k.slice(0, i), a = k.slice(i + 1); return [id, a, M.st.get(id).fact[a]]; }).filter((x) => x[2] !== undefined);
      loose.forEach(([id, a]) => M.unsetFact(id, a));
      const R2 = M.solve();
      loose.forEach(([id, a, v]) => M.setFact(id, a, v));
      const weakUsed = [...weak];
      if (R2.count === 1n || !weakUsed.length) {
        mate(`Soluție unică: ${M.caseText(top)} = ${qFrac(target)}.`, { solution });
        return { verdict: 'dovedit', transcript: T, solution, questions: asked.size };
      }
      mate(`Soluție unică doar cu ce ai spus fără să fii sigur (${weakUsed.slice(0, 4).map((k) => { const i = k.lastIndexOf('|'); return `${L(k.slice(0, i))}: ${ATTR[k.slice(i + 1)]}`; }).join('; ')}${weakUsed.length > 4 ? '…' : ''}); fără ele rămân ${R2.count} cazuri. Cel mai probabil: ${M.caseText(top)} (nedovedit).`, { solution, count: R2.count.toString() });
      return { verdict: 'cel mai probabil', transcript: T, solution, questions: asked.size, count: R2.count.toString() };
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
