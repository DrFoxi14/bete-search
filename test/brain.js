'use strict';
const assert = require('assert');
const Brain = require('../brain.js')();

function ev(id, u, dur, extra = {}) {
  return Object.assign({
    id, kind: 'note', u, v: 0,
    candidates: [{ duration: dur, confidence: 0.95, hypothesis: 'direct' }],
  }, extra);
}

// 1. Cazul 1+1+1+? cu 1 băț (fill necunoscut: 1/4 vs 1/2) -> demonstrat matematic 1/4!
{
  const m = {
    id: 'm1', meter: { num: 4, den: 4 },
    events: [
      ev('n1', 10, '1/4'), ev('n2', 20, '1/4'), ev('n3', 30, '1/4'),
      { id: 'n4', kind: 'note', u: 40, v: 0, candidates: [
        { duration: '1/4', confidence: 0.5 }, { duration: '1/2', confidence: 0.5 },
      ] },
    ],
  };
  const r = Brain.solveMeasure(m);
  assert.strictEqual(r.verdict, 'proven');
  assert.strictEqual(r.solutions[0].events[3].duration, '1/4');
  console.log('✓ 1+1+1+? (1 băț, fill necunoscut) -> demonstrat 1/4');
}

// 2. Cazul 1+1+1+? cu 2 bețe (grindă + cârlig pe al 2-lea: 1/8 + 1/16) -> prezice punct pe primul (3/16 + 1/16)
{
  const m = {
    id: 'm2', meter: { num: 4, den: 4 },
    events: [
      ev('n1', 10, '1/4'), ev('n2', 20, '1/4'), ev('n3', 30, '1/4'),
      ev('n4', 40, '1/8', { beamGroup: 'b1', beamCount: 1 }),
      ev('n5', 45, '1/16', { beamGroup: 'b1', beamCount: 2 }),
    ],
  };
  const r = Brain.solveMeasure(m, {
    probe: (q) => ({ confirmed: q.eventId === 'n4' && q.hypothesis === 'dot_pred', confidence: 0.96 }),
  });
  assert.strictEqual(r.verdict, 'resolved_by_constraint');
  assert.strictEqual(r.solutions[0].events[3].duration, '3/16');
  console.log('✓ 1+1+1+? (2 bețe: 1/8 + 1/16) -> punct prezis & confirmat pe n4 (3/16 + 1/16)');
}

// 3. Cazul 1+1+1+? cu 3 bețe (3 optimi legate, fără cifră `3`) -> triolet implicit 3:2
{
  const m = {
    id: 'm3', meter: { num: 4, den: 4 },
    events: [
      ev('n1', 10, '1/4'), ev('n2', 20, '1/4'), ev('n3', 30, '1/4'),
      ev('n4', 40, '1/8', { beamGroup: 't1', beamCount: 1 }),
      ev('n5', 45, '1/8', { beamGroup: 't1', beamCount: 1 }),
      ev('n6', 50, '1/8', { beamGroup: 't1', beamCount: 1 }),
    ],
  };
  const r = Brain.solveMeasure(m);
  const tripletSol = r.solutions.find((s) => s.events[3].tuplet === '3:2');
  assert(tripletSol, 'trebuie să găsească trioletul implicit 3:2');
  assert.strictEqual(tripletSol.events[3].duration, '1/12');
  console.log('✓ 1+1+1+? (3 optimi fără cifră) -> triolet implicit 3:2 detectat');
}

// 4. Cazul 1+2+1+1 (exces +1) — dacă probe-ul respinge TOATE reparațiile, creierul NU minte!
{
  const m = {
    id: 'm4', meter: { num: 4, den: 4 },
    events: [ev('n1', 10, '1/4'), ev('n2', 20, '1/2'), ev('n3', 30, '1/4'), ev('n4', 40, '1/4')],
  };
  const r = Brain.solveMeasure(m, { probe: () => ({ confirmed: false }) });
  assert.strictEqual(r.verdict, 'contradiction_confirmed');
  assert.strictEqual(r.rawSum, '5/4');
  console.log('✓ 1+2+1+1 cu probe=false -> contradiction_confirmed (nu minte)');
}

// 5. Cazul 1+2+1+1 — dacă probe-ul confirmă că n2 era de fapt plin (fill_flip) -> reparat curat
{
  const m = {
    id: 'm5', meter: { num: 4, den: 4 },
    events: [ev('n1', 10, '1/4'), ev('n2', 20, '1/2'), ev('n3', 30, '1/4'), ev('n4', 40, '1/4')],
  };
  const r = Brain.solveMeasure(m, {
    probe: (q) => ({ confirmed: q.eventId === 'n2' && q.hypothesis === 'fill_flip', confidence: 0.92 }),
  });
  assert.strictEqual(r.verdict, 'resolved_by_constraint');
  assert.strictEqual(r.solutions[0].events[1].duration, '1/4');
  console.log('✓ 1+2+1+1 cu fill_flip confirmat -> resolved_by_constraint (1+1+1+1)');
}

// 6. Multi-voce (2 voci simultane: sus 4 pătrimi, jos 2 doimi)
{
  const m = {
    id: 'm6', meter: { num: 4, den: 4 },
    events: [
      ev('u1', 10, '1/4', { direction: 'up' }), ev('d1', 10, '1/2', { direction: 'down' }),
      ev('u2', 20, '1/4', { direction: 'up' }),
      ev('u3', 30, '1/4', { direction: 'up' }), ev('d2', 30, '1/2', { direction: 'down' }),
      ev('u4', 40, '1/4', { direction: 'up' }),
    ],
  };
  const r = Brain.solveMeasure(m);
  assert.strictEqual(r.verdict, 'proven_polyphonic');
  assert.strictEqual(r.voices.length, 2);
  console.log('✓ Multi-voce (2 voci independente) -> proven_polyphonic');
}

// 7. PitchTracker: propagare incertitudine glifă (♯ vs ♮) + secundă în acord + tie peste măsură goală
{
  const pt = new Brain.PitchTracker('treble', 'C');
  const m1 = pt.resolveMeasure({
    id: 'p1',
    notes: [
      { id: 'a', u: 10, v: 1.5, chordId: 'ch1', accidental: { kind: 'sharp', alternatives: ['sharp', 'natural'] } }, // F4
      { id: 'b', u: 11.2, v: 1.0, chordId: 'ch1' }, // G4 (secundă decalat pe u, același chordId!)
      { id: 'c', u: 25, v: 1.5, tieToNext: true, tieId: 't1' }, // F4 mai târziu -> moștenește incertitudinea!
    ],
  });
  assert.strictEqual(m1.notes[2].certain, false);
  assert.deepStrictEqual(m1.notes[2].candidateMidis.sort(), [65, 66]); // F4 sau F#4

  // Tie curat peste măsură goală -> rupt corect, nu supraviețuiește!
  const pt2 = new Brain.PitchTracker('treble', 'C');
  pt2.resolveMeasure({ id: 'x1', notes: [{ id: 'n1', u: 10, v: 1.5, accidental: { kind: 'sharp' }, tieToNext: true, tieId: 't9' }] });
  const empty = pt2.resolveMeasure({ id: 'x2', notes: [] });
  assert.strictEqual(empty.tieEvents[0].status, 'broken_by_empty_measure');
  console.log('✓ PitchTracker: incertitudine ♯/♮ propagată + secunde + tie rupt la măsură goală');
}

console.log('\nToate cele 7 teste ale creierului matematic au trecut.');