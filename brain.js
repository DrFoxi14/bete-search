/* ===========================================================================
   bete-search · brain.js (Stratul 4 — Creierul Matematic Unic)
   ---------------------------------------------------------------------------
   Motor determinist de raționament muzical (ritm + înălțimi + active probing).
   Nu citește pixeli direct: lucrează exclusiv pe graful din relations.js
   (în coordonatele portativului (u, v), 100% invariant la rotație și scară)
   și poate interoga opțional inspect.js printr-un callback `probe(query)`.

   Arhitectură:
     1. Aritmetică rațională exactă pe BigInt (zero erori float, zero overflow).
     2. Solver ritmic DAG DP pe (index, ticks) cu:
        • deduplicare durate identice per eveniment (fără false ambiguități);
        • super-muchii de tuplet (3:2, 5:4, 6:4, 7:4, 2:3, 4:3 etc.);
        • escaladare pe 3 niveluri (Nivel 0 direct → Nivel 1 unclaimed/tuplete/
          puncte/fill/tremolo → Nivel 2 multi-voce, bară ratată, schimbare măsură).
     3. Planificator activ Minimax: alege întrebarea vizuală care taie cel mai
        mult spațiul de soluții în cazul cel mai defavorabil; nu minte niciodată
        (dacă probe-ul respinge toate reparațiile → contradiction_confirmed).
     4. Motor de înălțimi & stare: cheie (+8va/8vb), armură, registru local per
        literă+octavă, propagarea incertitudinii de glifă (♯/♮/♭), gruparea
        secundelor din acorduri și tie_carry peste bare (inclusiv măsuri goale).
   =========================================================================== */
function BrainFactory() {
  'use strict';

  // -------------------------------------------------------------------------
  // 1. Aritmetică rațională exactă (BigInt)
  // -------------------------------------------------------------------------
  function gcd(a, b) {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b !== 0n) { const t = a % b; a = b; b = t; }
    return a === 0n ? 1n : a;
  }
  function lcm(a, b) {
    if (a === 0n || b === 0n) return 0n;
    return (a / gcd(a, b)) * b;
  }

  class Rat {
    constructor(n, d = 1n) {
      n = BigInt(n); d = BigInt(d);
      if (d === 0n) throw new Error('Zero denominator');
      if (d < 0n) { n = -n; d = -d; }
      const g = gcd(n, d);
      this.n = n / g;
      this.d = d / g;
    }
    static parse(v) {
      if (v instanceof Rat) return v;
      if (typeof v === 'number') {
        // Ex. 1.5 -> 3/2, 0.25 -> 1/4 (în pătrimi sau fracție de notă întreagă)
        const s = String(v);
        if (!s.includes('.')) return new Rat(BigInt(s), 1n);
        const dec = s.split('.')[1].length;
        const den = 10n ** BigInt(dec);
        return new Rat(BigInt(Math.round(v * Number(den))), den);
      }
      if (typeof v === 'string') {
        if (v === 'none' || v === '0') return new Rat(0n, 1n);
        const p = v.split('/');
        if (p.length === 2) return new Rat(BigInt(p[0]), BigInt(p[1]));
        return Rat.parse(Number(v));
      }
      if (v && typeof v === 'object' && 'n' in v && 'd' in v) return new Rat(v.n, v.d);
      throw new Error('Invalid rational: ' + v);
    }
    add(o) { return new Rat(this.n * o.d + o.n * this.d, this.d * o.d); }
    sub(o) { return new Rat(this.n * o.d - o.n * this.d, this.d * o.d); }
    mul(o) { return new Rat(this.n * o.n, this.d * o.d); }
    div(o) { return new Rat(this.n * o.d, this.d * o.n); }
    eq(o) { return this.n === o.n && this.d === o.d; }
    lt(o) { return this.n * o.d < o.n * this.d; }
    lte(o) { return this.n * o.d <= o.n * this.d; }
    isZero() { return this.n === 0n; }
    toNumber() { return Number(this.n) / Number(this.d); }
    str() { return `${this.n}/${this.d}`; }
  }

  const ZERO = new Rat(0n, 1n);
  const DOT_FACTOR = (dots) => new Rat((2n << BigInt(dots)) - 1n, 1n << BigInt(dots));

  // Raporturi de tuplet standard: simple (3:2, 5:4, 6:4, 7:4) și compuse (2:3, 4:3)
  const STANDARD_TUPLETS_SIMPLE = [[3, 2], [5, 4], [6, 4], [7, 4]];
  const STANDARD_TUPLETS_COMPOUND = [[2, 3], [4, 3], [5, 6], [7, 6]];

  function isCompoundMeter(num, den) {
    return den === 8 && num >= 6 && num % 3 === 0;
  }

  function beatDurationOf(num, den) {
    return isCompoundMeter(num, den) ? new Rat(3n, 8n) : new Rat(1n, BigInt(den));
  }

  // -------------------------------------------------------------------------
  // 2. Deduplicare candidați + construcție super-muchii de tuplet
  // -------------------------------------------------------------------------
  function normalizeCandidates(rawCandidates) {
    const byKey = new Map();
    for (const c of rawCandidates) {
      const dur = Rat.parse(c.duration);
      const conf = Math.max(1e-6, Math.min(1, c.confidence ?? 1));
      const key = dur.str();
      const prev = byKey.get(key);
      if (!prev || conf > prev.confidence) {
        byKey.set(key, {
          duration: dur,
          confidence: conf,
          reading: c.reading || key,
          hypothesis: c.hypothesis || 'direct', // direct | alt | fill_flip | dot_pred | beam_fix | grace | unclaimed_rest | none | tremolo
          meta: c.meta || null,
        });
      }
    }
    return [...byKey.values()].sort((a, b) => b.confidence - a.confidence);
  }

  // Caută super-muchii de tuplet [i..j) pe evenimente consecutive (non-zero)
  // unde suma nominală = a * unit (unit = putere de 2) iar costul real = n * unit.
  function buildTupletEdges(events, gridPerWhole, meterNum, meterDen, allowImplicit) {
    const n = events.length;
    const edges = Array.from({ length: n }, () => []);
    const ratios = isCompoundMeter(meterNum, meterDen)
      ? STANDARD_TUPLETS_COMPOUND.concat([[3, 2]])
      : STANDARD_TUPLETS_SIMPLE;

    const maxSpan = 7;
    for (let i = 0; i < n; i++) {
      // Nu pornim un tuplet implicit dintr-un slot pur opțional fără cerneală
      if (events[i].kind === 'unclaimed' && !events[i].hasInk) continue;
      for (let j = i + 2; j <= Math.min(n, i + maxSpan); j++) {
        // Verificăm dacă grupul [i..j) are cifră de tuplet explicită sau poate fi implicit
        const explicitRatio = events[i].tuplet && events[i].tuplet.endIndex === j ? events[i].tuplet : null;
        if (!explicitRatio && !allowImplicit) continue;

        const spanLen = j - i;
        // Pentru tuplete implicite, cerem ca toate evenimentele din [i..j) să fie în aceeași bandă de timp
        // și să nu sară peste pauze mari goale; dacă sunt legate de aceeași grindă, priorul e mult mai mare.
        const sameBeam = events[i].beamGroup && events.slice(i, j).every((e) => e.beamGroup === events[i].beamGroup);

        // Construim combinațiile nominale de bază (doar candidații direcți, max 2 per eveniment, ca să rămână O(1))
        let partials = [{ nomTicks: 0n, logScore: 0, choices: [] }];
        for (let k = i; k < j; k++) {
          const baseCands = events[k].candidates
            .filter((c) => !c.duration.isZero() && (c.hypothesis === 'direct' || c.hypothesis === 'unclaimed_rest' || c.hypothesis === 'alt'))
            .slice(0, 2);
          if (!baseCands.length) { partials = []; break; }
          const next = [];
          for (const p of partials) {
            for (let ci = 0; ci < baseCands.length; ci++) {
              const c = baseCands[ci];
              next.push({
                nomTicks: p.nomTicks + c.ticks,
                logScore: p.logScore + Math.log(c.confidence),
                choices: p.choices.concat([{ eventIndex: k, cand: c }]),
              });
            }
          }
          if (next.length > 32) next.sort((a, b) => b.logScore - a.logScore).length = 32;
          partials = next;
        }

        const candRatios = explicitRatio ? [[explicitRatio.actual, explicitRatio.normal]] : ratios;
        for (const [a, norm] of candRatios) {
          if (!explicitRatio && spanLen > a) continue;
          if (!explicitRatio && spanLen < 2) continue;
          // Pentru 5:4 sau 7:4 implicit cerem fie beam comun, fie exact `a` evenimente
          if (!explicitRatio && a >= 5 && !sameBeam && spanLen !== a) continue;

          const bigA = BigInt(a), bigN = BigInt(norm);
          for (const p of partials) {
            if (p.nomTicks === 0n || p.nomTicks % bigA !== 0n) continue;
            const unitTicks = p.nomTicks / bigA;
            // Unitatea trebuie să fie o valoare muzicală validă (1/2^k din notă întreagă)
            if (gridPerWhole % unitTicks !== 0n) continue;
            const inv = gridPerWhole / unitTicks;
            if ((inv & (inv - 1n)) !== 0n) continue; // trebuie să fie putere a lui 2

            const soundTicks = unitTicks * bigN;
            // Prior: explicit = 0.95, implicit cu grindă comună (ex. 3 optimi legate) = 0.55, altfel 0.22
            const prior = explicitRatio ? 0.95 : (sameBeam && a === 3 ? 0.55 : 0.22);
            edges[i].push({
              to: j,
              actual: a,
              normal: norm,
              soundTicks,
              logScore: p.logScore + Math.log(prior),
              choices: p.choices,
              implicit: !explicitRatio,
            });
          }
        }
      }
    }
    return edges;
  }

  // -------------------------------------------------------------------------
  // 3. Solver ritmic DAG DP exact (Forward + Backward + k-best + solutionCounts)
  // -------------------------------------------------------------------------
  function runRhythmDP(events, targetRat, opts = {}) {
    const n = events.length;
    const limit = opts.limit || 12;
    const maxStates = opts.maxStates || 250000;
    const meterNum = opts.meterNum || 4;
    const meterDen = opts.meterDen || 4;
    const beatRat = opts.beatRat || beatDurationOf(meterNum, meterDen);
    const groupPenalty = opts.groupPenalty || 0.25;

    // 1. Grilă comună exactă (BigInt lcm peste toți numitorii + 27720 pentru tuplete)
    let grid = lcm(27720n * 64n, targetRat.d);
    grid = lcm(grid, beatRat.d);
    for (const ev of events) {
      for (const c of ev.candidates) grid = lcm(grid, c.duration.d);
    }

    const toTicks = (r) => (r.n * (grid / r.d));
    const targetTicks = toTicks(targetRat);
    const beatTicks = toTicks(beatRat);

    for (const ev of events) {
      for (const c of ev.candidates) c.ticks = toTicks(c.duration);
    }

    const tupletEdges = opts.allowTuplets
      ? buildTupletEdges(events, grid, meterNum, meterDen, !!opts.allowImplicitTuplets)
      : Array.from({ length: n }, () => []);

    // Limite min/max pe sufix (cu tuplete incluse, deci min = 0 când există tuplete)
    const suffixMin = new Array(n + 1).fill(0n);
    const suffixMax = new Array(n + 1).fill(0n);
    for (let i = n - 1; i >= 0; i--) {
      let mn = null, mx = 0n;
      for (const c of events[i].candidates) {
        if (mn === null || c.ticks < mn) mn = c.ticks;
        if (c.ticks > mx) mx = c.ticks;
      }
      if (mn === null) mn = 0n;
      suffixMin[i] = suffixMin[i + 1] + mn;
      suffixMax[i] = suffixMax[i + 1] + mx;
      for (const te of tupletEdges[i]) {
        const tMin = suffixMin[te.to] + te.soundTicks;
        const tMax = suffixMax[te.to] + te.soundTicks;
        if (tMin < suffixMin[i]) suffixMin[i] = tMin;
        if (tMax > suffixMax[i]) suffixMax[i] = tMax;
      }
    }

    // Forward DP: Map<ticks, BigInt count> per strat
    const forward = Array.from({ length: n + 1 }, () => new Map());
    forward[0].set(0n, 1n);
    let statesVisited = 1;
    let truncated = false;

    for (let i = 0; i < n; i++) {
      const layer = forward[i];
      if (!layer.size) continue;
      for (const [elapsed, cnt] of layer) {
        // Tranziții normale (1 eveniment)
        for (const c of events[i].candidates) {
          const next = elapsed + c.ticks;
          if (next > targetTicks) continue;
          const rem = targetTicks - next;
          if (rem < suffixMin[i + 1] || rem > suffixMax[i + 1]) continue;
          const prev = forward[i + 1].get(next);
          if (prev === undefined) {
            if (++statesVisited > maxStates) { truncated = true; break; }
            forward[i + 1].set(next, cnt);
          } else {
            forward[i + 1].set(next, prev + cnt);
          }
        }
        if (truncated) break;
        // Super-muchii de tuplet [i..to)
        for (const te of tupletEdges[i]) {
          const next = elapsed + te.soundTicks;
          if (next > targetTicks) continue;
          const rem = targetTicks - next;
          if (rem < suffixMin[te.to] || rem > suffixMax[te.to]) continue;
          const prev = forward[te.to].get(next);
          if (prev === undefined) {
            if (++statesVisited > maxStates) { truncated = true; break; }
            forward[te.to].set(next, cnt);
          } else {
            forward[te.to].set(next, prev + cnt);
          }
        }
        if (truncated) break;
      }
      if (truncated) break;
    }

    if (truncated) {
      return { status: 'incomplete', validCount: 0n, solutions: [], eventSupport: [], statesVisited, truncated: true };
    }

    // Backward DP: co-reachability + număr exact de completări + suport per candidat
    const backward = Array.from({ length: n + 1 }, () => new Map());
    if (forward[n].has(targetTicks)) backward[n].set(targetTicks, 1n);

    const candCounts = events.map((ev) => ev.candidates.map(() => 0n));
    const tupletUsedCount = tupletEdges.map((list) => list.map(() => 0n));

    for (let i = n - 1; i >= 0; i--) {
      for (const [elapsed, fwdCnt] of forward[i]) {
        let comp = 0n;
        for (let ci = 0; ci < events[i].candidates.length; ci++) {
          const c = events[i].candidates[ci];
          const bCnt = backward[i + 1].get(elapsed + c.ticks);
          if (bCnt !== undefined) {
            comp += bCnt;
            candCounts[i][ci] += fwdCnt * bCnt;
          }
        }
        for (let ti = 0; ti < tupletEdges[i].length; ti++) {
          const te = tupletEdges[i][ti];
          const bCnt = backward[te.to].get(elapsed + te.soundTicks);
          if (bCnt !== undefined) {
            comp += bCnt;
            tupletUsedCount[i][ti] += fwdCnt * bCnt;
          }
        }
        if (comp > 0n) backward[i].set(elapsed, comp);
      }
    }

    const validCount = backward[0].get(0n) || 0n;
    if (validCount === 0n) {
      let gap = 'no_exact_combination', gapRat = ZERO;
      if (suffixMax[0] < targetTicks) { gap = 'missing'; gapRat = new Rat(targetTicks - suffixMax[0], grid); }
      else if (suffixMin[0] > targetTicks) { gap = 'excess'; gapRat = new Rat(suffixMin[0] - targetTicks, grid); }
      return {
        status: 'inconsistent', validCount: 0n, gap, gapDuration: gapRat.str(),
        minTotal: new Rat(suffixMin[0], grid).str(), maxTotal: new Rat(suffixMax[0], grid).str(),
        solutions: [], eventSupport: [], statesVisited, truncated: false,
      };
    }

    // k-best pe stările co-reachable
    const best = Array.from({ length: n + 1 }, () => new Map());
    best[n].set(targetTicks, [{ logScore: 0, step: null }]);

    const qScore = (s) => Math.round(s * 1e9);
    const cmpEntry = (a, b) => {
      const qa = qScore(a.logScore), qb = qScore(b.logScore);
      if (qa !== qb) return qb - qa;
      return (a.orderKey || 0) - (b.orderKey || 0);
    };

    for (let i = n - 1; i >= 0; i--) {
      const isGroupStart = !!(events[i].beamGroup && (i === 0 || events[i - 1].beamGroup !== events[i].beamGroup));
      const isGroupEnd = !!(events[i].beamGroup && (i === n - 1 || events[i + 1].beamGroup !== events[i].beamGroup));

      for (const elapsed of backward[i].keys()) {
        const merged = [];
        for (let ci = 0; ci < events[i].candidates.length; ci++) {
          const c = events[i].candidates[ci];
          const nextList = best[i + 1].get(elapsed + c.ticks);
          if (!nextList) continue;
          let own = Math.log(c.confidence);
          // Penalizare moale pentru grinzi care nu încep/termină pe timp
          if (beatTicks > 0n && c.ticks > 0n) {
            if (isGroupStart && elapsed % beatTicks !== 0n) own += Math.log(groupPenalty);
            if (isGroupEnd && (elapsed + c.ticks) % beatTicks !== 0n) own += Math.log(groupPenalty);
          }
          // Aliniere verticală cu grila de timpi a sistemului (dacă există)
          if (opts.systemAnchors && events[i].u !== undefined) {
            const anchor = opts.systemAnchors.get(events[i].id);
            if (anchor !== undefined && elapsed !== anchor) own += Math.log(0.15);
          }
          for (let r = 0; r < nextList.length; r++) {
            merged.push({
              logScore: own + nextList[r].logScore,
              orderKey: ci * 1024 + r,
              step: { type: 'single', i, ci, nextTicks: elapsed + c.ticks, nextRank: r },
            });
          }
        }
        for (let ti = 0; ti < tupletEdges[i].length; ti++) {
          const te = tupletEdges[i][ti];
          const nextList = best[te.to].get(elapsed + te.soundTicks);
          if (!nextList) continue;
          let own = te.logScore;
          if (beatTicks > 0n && elapsed % beatTicks !== 0n) own += Math.log(groupPenalty);
          for (let r = 0; r < nextList.length; r++) {
            merged.push({
              logScore: own + nextList[r].logScore,
              orderKey: 50000 + ti * 1024 + r,
              step: { type: 'tuplet', i, ti, te, nextTicks: elapsed + te.soundTicks, nextRank: r },
            });
          }
        }
        merged.sort(cmpEntry);
        best[i].set(elapsed, merged.slice(0, limit));
      }
    }

    // Reconstrucție top-k soluții
    const rootList = best[0].get(0n) || [];
    const solutions = rootList.map((entry) => {
      const assignment = [];
      let curI = 0, curTicks = 0n, curRank = rootList.indexOf(entry);
      while (curI < n) {
        const step = best[curI].get(curTicks)[curRank].step;
        if (step.type === 'single') {
          const c = events[step.i].candidates[step.ci];
          assignment.push({
            eventId: events[step.i].id,
            onset: new Rat(curTicks, grid).str(),
            duration: c.duration.str(),
            present: !c.duration.isZero(),
            confidence: c.confidence,
            hypothesis: c.hypothesis,
            reading: c.reading,
            tuplet: null,
          });
          curI = step.i + 1;
          curTicks = step.nextTicks;
          curRank = step.nextRank;
        } else {
          const { te } = step;
          let localOnset = curTicks;
          for (const ch of te.choices) {
            const soundDur = ch.cand.duration.mul(new Rat(BigInt(te.normal), BigInt(te.actual)));
            assignment.push({
              eventId: events[ch.eventIndex].id,
              onset: new Rat(localOnset, grid).str(),
              duration: soundDur.str(),
              present: true,
              confidence: ch.cand.confidence,
              hypothesis: te.implicit ? 'implicit_tuplet' : 'tuplet',
              reading: `${ch.cand.reading} in ${te.actual}:${te.normal}`,
              tuplet: `${te.actual}:${te.normal}`,
            });
            localOnset += (ch.cand.ticks * BigInt(te.normal)) / BigInt(te.actual);
          }
          curI = te.to;
          curTicks = step.nextTicks;
          curRank = step.nextRank;
        }
      }
      return { logScore: entry.logScore, events: assignment };
    });

    // Suport per eveniment
    const eventSupport = events.map((ev, i) => {
      const supported = [];
      for (let ci = 0; ci < ev.candidates.length; ci++) {
        if (candCounts[i][ci] > 0n) {
          supported.push({
            duration: ev.candidates[ci].duration.str(),
            hypothesis: ev.candidates[ci].hypothesis,
            count: candCounts[i][ci].toString(),
          });
        }
      }
      return {
        eventId: ev.id,
        determined: supported.length === 1 && !tupletEdges[i].some((_, ti) => tupletUsedCount[i][ti] > 0n),
        supported,
      };
    });

    return {
      status: validCount === 1n ? 'resolved_unique' : 'ambiguous',
      validCount,
      solutions,
      eventSupport,
      statesVisited,
      truncated: false,
      grid,
      tupletUsedCount,
      tupletEdges,
    };
  }

  // -------------------------------------------------------------------------
  // 4. Planificator activ Minimax (alege cea mai informativă micro-interogare)
  // -------------------------------------------------------------------------
  function buildRepairHypotheses(rawEvents, unclaimed, meterNum, meterDen) {
    const out = [];
    for (const ev of rawEvents) {
      const cands = ev.candidates.slice();
      const primary = cands[0];
      const dur = Rat.parse(primary.duration);

      // H1: Fill flip (2 <-> 1, adică 1/2 <-> 1/4) când nu are grindă/steag
      if (ev.kind === 'note' || ev.kind === 'chord') {
        if (dur.eq(new Rat(1n, 2n)) && !ev.beamCount && !ev.flagCount) {
          cands.push({ duration: '1/4', confidence: 0.18, hypothesis: 'fill_flip', reading: 'filled_head_misread_hollow' });
        } else if (dur.eq(new Rat(1n, 4n)) && !ev.beamCount && !ev.flagCount) {
          cands.push({ duration: '1/2', confidence: 0.18, hypothesis: 'fill_flip', reading: 'hollow_head_misread_filled' });
        }
        // H2: Grindă / steag ratat sau fals în plus
        if (dur.eq(new Rat(1n, 4n))) {
          cands.push({ duration: '1/8', confidence: 0.16, hypothesis: 'beam_or_flag_missed', reading: 'missed_beam_or_flag' });
        } else if (dur.eq(new Rat(1n, 8n))) {
          cands.push({ duration: '1/16', confidence: 0.15, hypothesis: 'beam_or_flag_missed', reading: 'missed_second_beam_or_flag' });
          cands.push({ duration: '1/4', confidence: 0.15, hypothesis: 'beam_or_flag_extra', reading: 'spurious_beam_or_flag' });
        } else if (dur.eq(new Rat(1n, 16n))) {
          cands.push({ duration: '1/8', confidence: 0.16, hypothesis: 'beam_or_flag_extra', reading: 'spurious_second_beam_or_flag' });
          cands.push({ duration: '1/32', confidence: 0.12, hypothesis: 'beam_or_flag_missed', reading: 'missed_third_beam_or_flag' });
        }
        // H3: Punct de prelungire prezis (d * 3/2)
        if (!ev.dots && dur.lte(new Rat(1n, 2n))) {
          cands.push({ duration: dur.mul(DOT_FACTOR(1)).str(), confidence: 0.17, hypothesis: 'dot_pred', reading: 'predicted_augmentation_dot' });
        }
        // H4: Durată 0 (apogiatură / băț fals)
        cands.push({ duration: '0/1', confidence: 0.08, hypothesis: 'grace_or_spurious', reading: 'grace_note_or_false_stem' });
      }
      out.push(Object.assign({}, ev, { candidates: normalizeCandidates(cands) }));
    }

    // Adaugă elementele din unclaimed ca sloturi opționale ordonate pe u
    for (const uItem of unclaimed || []) {
      out.push({
        id: uItem.id || `unclaimed_${out.length}`,
        kind: 'unclaimed',
        u: uItem.u ?? 0,
        v: uItem.v ?? 0,
        hasInk: true,
        candidates: normalizeCandidates([
          { duration: '0/1', confidence: 0.65, hypothesis: 'none', reading: 'ignore_unclaimed_ink' },
          { duration: '1/4', confidence: 0.12, hypothesis: 'unclaimed_rest', reading: 'quarter_rest_or_missed_note' },
          { duration: '1/8', confidence: 0.12, hypothesis: 'unclaimed_rest', reading: 'eighth_rest_or_missed_note' },
          { duration: '1/16', confidence: 0.08, hypothesis: 'unclaimed_rest', reading: 'sixteenth_rest_or_missed_note' },
          { duration: '3/8', confidence: 0.05, hypothesis: 'unclaimed_rest', reading: 'dotted_quarter_rest' },
          { duration: '3/16', confidence: 0.05, hypothesis: 'unclaimed_rest', reading: 'dotted_eighth_rest' },
          { duration: '1/2', confidence: 0.06, hypothesis: 'unclaimed_rest', reading: 'half_rest' },
        ]),
      });
    }
    out.sort((a, b) => (a.u ?? 0) - (b.u ?? 0));
    return out;
  }

  function extractProbeQueries(dpResult, events) {
    // Colectează ipotezele de reparație care apar în top-k soluții
    const queries = new Map();
    const sols = dpResult.solutions || [];
    for (const sol of sols) {
      for (const step of sol.events) {
        if (step.hypothesis === 'direct' || step.hypothesis === 'none') continue;
        const key = `${step.eventId}:${step.hypothesis}`;
        if (!queries.has(key)) {
          const ev = events.find((e) => e.id === step.eventId);
          queries.set(key, {
            eventId: step.eventId,
            hypothesis: step.hypothesis,
            u: ev ? ev.u : null,
            v: ev ? ev.v : null,
            reading: step.reading,
            supportInTopK: 0,
          });
        }
        queries.get(key).supportInTopK++;
      }
    }
    // Sortare Minimax: preferă întrebarea care separă cel mai echilibrat soluțiile din top-k
    const half = sols.length / 2;
    return [...queries.values()].sort((a, b) => Math.abs(a.supportInTopK - half) - Math.abs(b.supportInTopK - half));
  }

  // -------------------------------------------------------------------------
  // 5. Separare multi-voce (Nivel 2) + detecție bară de măsură ratată
  // -------------------------------------------------------------------------
  function splitVoices(rawEvents) {
    const up = [], down = [], neutral = [];
    for (const ev of rawEvents) {
      if (ev.sharedUnison) { up.push(ev); down.push(ev); }
      else if (ev.direction === 'up') up.push(ev);
      else if (ev.direction === 'down') down.push(ev);
      else neutral.push(ev);
    }
    if (!up.length || !down.length) return null;
    // Evenimentele neutre (pauze / note întregi) merg la vocea care are mai puțin timp
    const sumOf = (arr) => arr.reduce((a, e) => a.add(Rat.parse(e.candidates[0].duration)), ZERO);
    for (const ev of neutral) {
      if (sumOf(up).lt(sumOf(down))) up.push(ev);
      else down.push(ev);
    }
    up.sort((a, b) => (a.u ?? 0) - (b.u ?? 0));
    down.sort((a, b) => (a.u ?? 0) - (b.u ?? 0));
    return [
      { voiceId: 'voice1_up', events: up },
      { voiceId: 'voice2_down', events: down },
    ];
  }

  function detectMissedBarline(rawEvents, targetRat) {
    let acc = ZERO;
    const cuts = [];
    for (let i = 0; i < rawEvents.length - 1; i++) {
      acc = acc.add(Rat.parse(rawEvents[i].candidates[0].duration));
      if (acc.eq(targetRat)) {
        const uMid = ((rawEvents[i].u ?? 0) + (rawEvents[i + 1].u ?? 0)) / 2;
        cuts.push({ afterIndex: i, u: uMid });
        acc = ZERO;
      }
    }
    return acc.eq(targetRat) && cuts.length > 0 ? cuts : null;
  }

  // -------------------------------------------------------------------------
  // 6. Rezolvare completă pe o măsură (cu escaladare Nivel 0 → 1 → 2 + probe)
  // -------------------------------------------------------------------------
  function solveMeasure(measure, opts = {}) {
    const meterNum = measure.meter ? measure.meter.num : (opts.meterNum || 4);
    const meterDen = measure.meter ? measure.meter.den : (opts.meterDen || 4);
    const targetRat = new Rat(BigInt(meterNum), BigInt(meterDen));
    const probe = opts.probe || null;

    // Caz special: măsură goală sau pauză de măsură întreagă (M / barRest singur)
    const raw = (measure.events || []).map((ev) => {
      if (ev.kind === 'measure_rest' || (ev.kind === 'bar_rest' && (measure.events || []).length === 1)) {
        return Object.assign({}, ev, {
          candidates: normalizeCandidates([{ duration: targetRat.str(), confidence: ev.confidence ?? 0.99, hypothesis: 'direct', reading: 'full_measure_rest' }]),
        });
      }
      // Tremolo pe doime (cap gol + grinzi) -> durata rămâne 1/2
      if (ev.hollow && (ev.beamCount || 0) >= 1) {
        return Object.assign({}, ev, {
          candidates: normalizeCandidates([
            { duration: '1/2', confidence: 0.85, hypothesis: 'tremolo', reading: 'half_tremolo' },
            ...(ev.candidates || []),
          ]),
        });
      }
      return Object.assign({}, ev, { candidates: normalizeCandidates(ev.candidates || []) });
    });

    const unclaimed = measure.unclaimed || [];
    if (!raw.length && !unclaimed.length) {
      return { measureId: measure.id, verdict: 'empty', meter: `${meterNum}/${meterDen}`, level: 0, solutions: [], probes: [] };
    }

    // --- NIVEL 0: doar ipoteze directe + alternatives locale ---
    const dp0 = runRhythmDP(raw, targetRat, { meterNum, meterDen, allowTuplets: true, allowImplicitTuplets: false, systemAnchors: opts.systemAnchors });
    if (dp0.status === 'resolved_unique' && !unclaimed.some((u) => u.strongRest)) {
      return {
        measureId: measure.id, verdict: 'proven', level: 0, meter: `${meterNum}/${meterDen}`,
        validCount: dp0.validCount.toString(), solutions: dp0.solutions, eventSupport: dp0.eventSupport, probes: [],
      };
    }
    if (dp0.status === 'ambiguous' && !probe) {
      return {
        measureId: measure.id, verdict: 'ambiguous', level: 0, meter: `${meterNum}/${meterDen}`,
        validCount: dp0.validCount.toString(), solutions: dp0.solutions, eventSupport: dp0.eventSupport,
        probes: extractProbeQueries(dp0, raw),
      };
    }

    // --- NIVEL 2 (verificare rapidă): bară de măsură ratată (sumă = k * M) ---
    const missedBars = detectMissedBarline(raw, targetRat);
    if (missedBars) {
      return {
        measureId: measure.id, verdict: 'missed_barline', level: 2, meter: `${meterNum}/${meterDen}`,
        suggestedCuts: missedBars, solutions: [], probes: missedBars.map((c) => ({ hypothesis: 'missed_barline', u: c.u })),
      };
    }

    // --- NIVEL 2 (verificare multi-voce): dacă există tije opuse care se închid independent ---
    const voices = splitVoices(raw);
    if (voices) {
      const vRes = voices.map((v) => ({
        voiceId: v.voiceId,
        result: runRhythmDP(v.events, targetRat, { meterNum, meterDen, allowTuplets: true, allowImplicitTuplets: true }),
      }));
      if (vRes.every((v) => v.result.validCount > 0n)) {
        return {
          measureId: measure.id, verdict: 'proven_polyphonic', level: 2, meter: `${meterNum}/${meterDen}`,
          voices: vRes.map((v) => ({
            voiceId: v.voiceId, status: v.result.status,
            validCount: v.result.validCount.toString(), solutions: v.result.solutions,
          })),
          probes: [],
        };
      }
    }

    // --- NIVEL 1: reparații matematice (unclaimed, tuplete implicite, puncte, fill, grinzi/steaguri, grace) ---
    let repairedEvents = buildRepairHypotheses(raw, unclaimed, meterNum, meterDen);
    let dp1 = runRhythmDP(repairedEvents, targetRat, { meterNum, meterDen, allowTuplets: true, allowImplicitTuplets: true });

    const executedProbes = [];
    if (probe && dp1.validCount > 0n) {
      // Buclă activă Minimax: verificăm ipotezele de reparație cu ochiul (`probe`)
      for (let step = 0; step < 6; step++) {
        const queries = extractProbeQueries(dp1, repairedEvents).filter(
          (q) => !executedProbes.some((p) => p.eventId === q.eventId && p.hypothesis === q.hypothesis)
        );
        if (!queries.length) break;
        const q = queries[0];
        const answer = probe(q); // { confirmed: true | false, confidence?: number }
        executedProbes.push(Object.assign({}, q, { answer }));

        if (answer && answer.confirmed === false) {
          // Respinge această ipoteză din candidat
          repairedEvents = repairedEvents.map((ev) => {
            if (ev.id !== q.eventId) return ev;
            return Object.assign({}, ev, {
              candidates: ev.candidates.filter((c) => c.hypothesis !== q.hypothesis),
            });
          });
          dp1 = runRhythmDP(repairedEvents, targetRat, {
            meterNum, meterDen, allowTuplets: true,
            allowImplicitTuplets: q.hypothesis !== 'implicit_tuplet',
          });
          if (dp1.validCount === 0n) break;
        } else if (answer && answer.confirmed === true) {
          // Confirmă ipoteza: urcă încrederea
          repairedEvents = repairedEvents.map((ev) => {
            if (ev.id !== q.eventId) return ev;
            return Object.assign({}, ev, {
              candidates: ev.candidates.map((c) =>
                c.hypothesis === q.hypothesis ? Object.assign({}, c, { confidence: answer.confidence ?? 0.95 }) : c
              ),
            });
          });
          dp1 = runRhythmDP(repairedEvents, targetRat, { meterNum, meterDen, allowTuplets: true, allowImplicitTuplets: true });
          break;
        }
      }
    }

    if (dp1.validCount === 0n) {
      // Nu mințim niciodată: toate reparațiile au fost respinse vizual sau imposibile
      return {
        measureId: measure.id, verdict: 'contradiction_confirmed', level: 1, meter: `${meterNum}/${meterDen}`,
        gap: dp0.gap, gapDuration: dp0.gapDuration,
        rawSum: raw.reduce((a, e) => a.add(Rat.parse(e.candidates[0].duration)), ZERO).str(),
        solutions: [], probes: executedProbes,
      };
    }

    const top = dp1.solutions[0];
    const second = dp1.solutions[1];
    const clearWinner = !second || (top.logScore - second.logScore > Math.log(3));
    return {
      measureId: measure.id,
      verdict: (dp1.validCount === 1n || (executedProbes.length > 0 && clearWinner)) ? 'resolved_by_constraint' : 'ambiguous',
      level: 1,
      meter: `${meterNum}/${meterDen}`,
      validCount: dp1.validCount.toString(),
      solutions: dp1.solutions,
      eventSupport: dp1.eventSupport,
      probes: executedProbes.length ? executedProbes : extractProbeQueries(dp1, repairedEvents),
    };
  }

  // -------------------------------------------------------------------------
  // 7. Motorul de înălțimi & stare (în coordonate relative (u, v) — zero slope)
  // -------------------------------------------------------------------------
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const NATURAL_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
  const FLAT_ORDER = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];
  const KEY_FIFTHS = {
    c: 0, am: 0, g: 1, em: 1, d: 2, bm: 2, a: 3, 'f#m': 3, e: 4, 'c#m': 4, b: 5, 'g#m': 5, 'f#': 6, 'd#m': 6, 'c#': 7, 'a#m': 7,
    f: -1, dm: -1, bb: -2, gm: -2, eb: -3, cm: -3, ab: -4, fm: -4, db: -5, bbm: -5, gb: -6, ebm: -6, cb: -7, abm: -7,
  };
  // v = 0 pe linia din mijloc (linia 3); v crește în jos (ca în relations.js), pas 0.5 = 1 treaptă diatonică
  const CLEF_MIDLINE = {
    treble: { letter: 'B', octave: 4 },
    bass: { letter: 'D', octave: 3 },
    alto: { letter: 'C', octave: 4 },
    tenor: { letter: 'A', octave: 3 },
  };
  const ACC_VAL = { sharp: 1, '#': 1, flat: -1, b: -1, natural: 0, nat: 0, double_sharp: 2, x: 2, double_flat: -2, bb: -2 };

  function keyAlterations(keyName) {
    const f = KEY_FIFTHS[(keyName || 'C').toLowerCase()];
    if (f === undefined) throw new Error('Unsupported key: ' + keyName);
    const map = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 };
    if (f > 0) for (let i = 0; i < f; i++) map[SHARP_ORDER[i]] = 1;
    else for (let i = 0; i < -f; i++) map[FLAT_ORDER[i]] = -1;
    return map;
  }

  function mapVToPitch(clef, v, octaveShift = 0) {
    const anchor = CLEF_MIDLINE[(clef || 'treble').toLowerCase()];
    if (!anchor) throw new Error('Unsupported clef: ' + clef);
    // v = 0 pe linia 3; v = -0.5 => o treaptă mai sus (+1 diatonic)
    const rawStep = -v * 2;
    const step = Math.round(rawStep);
    const residual = Math.abs(rawStep - step) * 0.5; // în unități de S
    let idx = LETTERS.indexOf(anchor.letter) + step;
    let octave = anchor.octave + octaveShift;
    while (idx < 0) { idx += 7; octave--; }
    while (idx >= 7) { idx -= 7; octave++; }
    return { letter: LETTERS[idx], octave, step, residual, onGrid: residual <= 0.28 };
  }

  function midiOf(letter, octave, alt) {
    return (octave + 1) * 12 + NATURAL_SEMITONES[letter] + alt;
  }

  class PitchTracker {
    constructor(clef = 'treble', key = 'C', octaveShift = 0) {
      this.clef = clef;
      this.key = key;
      this.octaveShift = octaveShift;
      this.pendingTies = new Map(); // tieId -> { sourceNoteId, letter, octave, alteration }
    }

    // Rezolvă o măsură în coordonate (u, v). Măsurile goale consumă/invalidează pendingTies corect.
    resolveMeasure(measure) {
      if (measure.clef) this.clef = measure.clef;
      if (measure.key) this.key = measure.key;
      if (measure.octaveShift !== undefined) this.octaveShift = measure.octaveShift;

      const keyAlt = keyAlterations(this.key);
      const notes = (measure.notes || []).slice();
      const incoming = new Map(this.pendingTies);
      this.pendingTies.clear();

      if (!notes.length) {
        const unmatched = [...incoming.entries()].map(([tieId, t]) => ({
          tieId, sourceNoteId: t.sourceNoteId, status: 'broken_by_empty_measure',
        }));
        return { measureId: measure.id, notes: [], tieEvents: unmatched, status: unmatched.length ? 'review_required' : 'resolved' };
      }

      // Grupăm pe onset: același chordId/stemId intră ÎNTOTDEAUNA în același onset (repară secundele!)
      notes.sort((a, b) => (a.u ?? 0) - (b.u ?? 0));
      const onsetGroups = [];
      const visited = new Set();
      for (let i = 0; i < notes.length; i++) {
        if (visited.has(i)) continue;
        const g = [i];
        visited.add(i);
        const base = notes[i];
        for (let j = i + 1; j < notes.length; j++) {
          if (visited.has(j)) continue;
          const o = notes[j];
          const sameChord = (base.chordId && base.chordId === o.chordId) || (base.stemId && base.stemId === o.stemId);
          if (sameChord || Math.abs((o.u ?? 0) - (base.u ?? 0)) <= 0.3) {
            g.push(j);
            visited.add(j);
          }
        }
        onsetGroups.push(g);
      }

      const localReg = new Map();     // "F4" -> int alteration
      const uncertainReg = new Map(); // "F4" -> Set<int> (propagă incertitudinea ♯ vs ♮)
      const results = new Array(notes.length);
      const tieEvents = [];
      const consumedTies = new Set();

      for (const group of onsetGroups) {
        // 1. Aplică alterațiile din acest onset
        for (const idx of group) {
          const n = notes[idx];
          const pos = mapVToPitch(this.clef, n.v, this.octaveShift);
          const pKey = `${pos.letter}${pos.octave}`;
          n._pos = pos;
          n._pKey = pKey;

          if (n.accidental && !n.tieFromPrevious) {
            const alts = (n.accidental.alternatives || [n.accidental.kind]).map((k) => ACC_VAL[k.toLowerCase()]);
            if (alts.length === 1) {
              localReg.set(pKey, alts[0]);
              uncertainReg.delete(pKey);
            } else {
              localReg.set(pKey, alts[0]);
              uncertainReg.set(pKey, new Set(alts));
            }
          }
        }

        // 2. Evaluează fiecare notă din onset
        for (const idx of group) {
          const n = notes[idx];
          const { _pos: pos, _pKey: pKey } = n;
          let alt = localReg.has(pKey) ? localReg.get(pKey) : keyAlt[pos.letter];
          let source = localReg.has(pKey) ? (n.accidental ? 'local_accidental' : 'measure_local_memory') : 'key_signature';
          let certain = pos.onGrid;
          const options = new Set([alt]);

          if (uncertainReg.has(pKey)) {
            certain = false;
            source = n.accidental ? 'ambiguous_accidental_glyph' : 'ambiguous_accidental_memory';
            for (const a of uncertainReg.get(pKey)) options.add(a);
          }

          let tieStatus = 'none';
          if (n.tieFromPrevious && n.tieId) {
            const src = incoming.get(n.tieId);
            if (!src) {
              tieStatus = 'missing_source';
              certain = false;
            } else if (src.letter !== pos.letter || src.octave !== pos.octave) {
              tieStatus = 'pitch_mismatch';
              certain = false;
            } else {
              consumedTies.add(n.tieId);
              alt = src.alteration;
              options.clear();
              options.add(alt);
              source = 'tie_carry';
              tieStatus = 'continued';
              if (n.accidental && ACC_VAL[n.accidental.kind.toLowerCase()] !== alt) {
                tieStatus = 'accidental_conflict';
                certain = false;
              }
            }
            tieEvents.push({ tieId: n.tieId, noteId: n.id, status: tieStatus, alteration: alt });
          }

          if (n.tieToNext && n.tieId && certain) {
            this.pendingTies.set(n.tieId, { sourceNoteId: n.id, letter: pos.letter, octave: pos.octave, alteration: alt });
          }

          results[idx] = {
            id: n.id,
            letter: pos.letter,
            octave: pos.octave,
            alteration: alt,
            midi: midiOf(pos.letter, pos.octave, alt),
            candidateMidis: [...options].map((a) => midiOf(pos.letter, pos.octave, a)),
            source,
            certain,
            tieStatus,
          };
        }
      }

      for (const [tieId, t] of incoming) {
        if (!consumedTies.has(tieId)) {
          tieEvents.push({ tieId, sourceNoteId: t.sourceNoteId, status: 'target_not_detected' });
        }
      }

      const reviewRequired = results.some((r) => !r.certain) || tieEvents.some((t) => t.status !== 'continued');
      return { measureId: measure.id, status: reviewRequired ? 'review_required' : 'resolved', notes: results, tieEvents };
    }
  }

  // -------------------------------------------------------------------------
  // 8. Nivel de partitură: anacruză, bară falsă (a + b = M), aliniere sistem
  // -------------------------------------------------------------------------
  function solveScore(measures, opts = {}) {
    const meterNum = opts.meterNum || 4;
    const meterDen = opts.meterDen || 4;
    const targetRat = new Rat(BigInt(meterNum), BigInt(meterDen));
    const tracker = new PitchTracker(opts.clef || 'treble', opts.key || 'C', opts.octaveShift || 0);

    const out = measures.map((m) => ({
      measureId: m.id,
      rhythm: solveMeasure(m, opts),
      pitch: tracker.resolveMeasure(m),
    }));

    // Verificare anacruză: prima măsură + ultima măsură = M
    if (out.length >= 2 && out[0].rhythm.verdict === 'contradiction_confirmed' && out[out.length - 1].rhythm.verdict === 'contradiction_confirmed') {
      const sFirst = Rat.parse(out[0].rhythm.rawSum || '0/1');
      const sLast = Rat.parse(out[out.length - 1].rhythm.rawSum || '0/1');
      if (sFirst.add(sLast).eq(targetRat)) {
        out[0].rhythm.verdict = 'proven_anacrusis';
        out[out.length - 1].rhythm.verdict = 'proven_closing_anacrusis';
      }
    }

    // Verificare bară de măsură falsă: două măsuri consecutive cu deficit care împreună dau exact M
    for (let i = 0; i + 1 < out.length; i++) {
      const a = out[i].rhythm, b = out[i + 1].rhythm;
      if (a.gap === 'missing' && b.gap === 'missing' && a.rawSum && b.rawSum) {
        if (Rat.parse(a.rawSum).add(Rat.parse(b.rawSum)).eq(targetRat)) {
          a.verdict = 'false_barline_merge_next';
          b.verdict = 'false_barline_merge_prev';
        }
      }
    }

    return out;
  }

  return { Rat, solveMeasure, solveScore, PitchTracker, runRhythmDP };
}

if (typeof self !== 'undefined') self.BrainFactory = BrainFactory;
if (typeof module !== 'undefined' && module.exports) module.exports = BrainFactory;