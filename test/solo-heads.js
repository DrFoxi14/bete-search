/* node test/solo-heads.js
   Pe corpus, verifică și capetele din măsurile pe care Stratul 4 nu le afirmă.
   Fiecare recuperare trebuie să aibă centrul în conturul adevărat și să
   păstreze treapta, umplerea și existența tijei. */
'use strict';
const assert = require('node:assert/strict');
const engine = require('./parity/engine-cpp');
const corpus = require('./corpus/gen');
engine.checkFresh();
const scenes = corpus.list().map(s => s.make());
const batch = engine.runBatch(scenes.map(s => ({
	id: s.id, image: { gray: s.gray, width: s.w, height: s.h }, meter: s.truth.meter || '4/4'
})));
const inside = (p, polygon) => {
	let odd = false;
	for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
		const [x, y] = polygon[i], [u, v] = polygon[j];
		if ((y > p.y) !== (v > p.y) && p.x < x + (p.y - y) * (u - x) / (v - y)) odd = !odd;
	}
	return odd;
};
let count = 0;
for (const scene of scenes) {
	const result = batch.get(scene.id);
	assert(result.ok, scene.id);
	const g = result.relations;
	const expected = scene.truth.symbols.filter(s => s.kind === 'întreagă' || s.kind === 'cap');
	// Bemolul din prima măsură genera un eveniment suplimentar.
	// Verificăm și conținutul măsurii incomplete, fără verdict ritmic.
	if (scene.id === 'F7.tipar-greu.2') {
		assert(g.signals.some(t => t.kind === 'buclă-de-alterație' && !t.heads.length));
		for (const target of expected) {
			const hits = g.heads.filter(h => inside(h, target.contour));
			assert.equal(hits.length, 1, target.tag);
			assert.equal(hits[0].pos, target.pos, target.tag);
		}
		const first = result.brain.measures.find(m => m.staff === 0 && m.index === 0);
		assert.equal(first.events.length, expected.filter(t => t.tag.startsWith('Cm0')).length);
	}
	for (const signal of g.signals) {
		if (!['inel-liber', 'inel-prin-gol', 'cap-pe-ramură'].includes(signal.kind)) continue;
		for (const id of signal.heads) {
			const h = g.heads.find(q => q.id === id);
			const key = scene.id + ' ' + signal.kind + ' #' + id;
			const matches = expected.filter(s => s.contour && inside(h, s.contour));
			assert.equal(matches.length, 1, key);
			const target = matches[0];
			assert.equal(g.heads.filter(q => inside(q, target.contour)).length, 1, key);
			assert.equal(h.pos, target.pos, key);
			assert.equal(h.hollow, target.kind === 'întreagă' || target.fill === 'gol', key);
			assert.equal(h.stems.length, target.kind === 'întreagă' ? 0 : 1, key);
			if (!h.stems.length) assert.equal(h.duration, null, key);
			console.log(key, target.tag, h.pos);
			count++;
		}
	}
}
assert(count > 0, 'Nicio recuperare verificată');
console.log(scenes.length, 'scene verificate,', count, 'recuperări conforme');
