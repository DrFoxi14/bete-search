/* IDSR · harness MUSCIMA++ · where an external meter (verify-v1, D-L6) applies on a page.
   The meter governs the music from its first written time signature onward, in reading order: on that signature's
   staff, the measures whose right bar lies after it; every later staff, whole. Before it the page declares no meter.
   W-37_N-13: the only signature (2/4) is written inside staff 3; staves 0–2 and the first two measures of staff 3 are
   written without a signature and hold 3 beats in MuNG, so 2/4 must not reach them.
   Only the harness reads the annotations; the engine receives the meter string alone. */
'use strict';
const path = require('path');
const M = require('../mung.js');
const ANN = path.join(__dirname, '../../../data/muscima-pp/mung/v2.0/data/annotations');

// staff and u (in S, IDSR frame θ, same convention as build.cpp project()) of a page point: the staff whose band of
// rows is nearest along the normal
function locate(relations, x, y) {
	const fr = relations.frame, U = x * fr.d0[0] + y * fr.d0[1], V = x * fr.n0[0] + y * fr.n0[1];
	let best = null, bd = Infinity;
	for (const st of relations.staves) {
		const r0 = st.rows[0], r4 = st.rows[st.rows.length - 1];
		const v0 = r0.a + r0.b * U, v4 = r4.a + r4.b * U, lo = Math.min(v0, v4), hi = Math.max(v0, v4);
		const d = V < lo ? lo - V : V > hi ? V - hi : 0;
		if (d < bd) { bd = d; best = st; }
	}
	return { staff: best.id, u: fr.sign > 0 ? (U - best.U0) / best.S : (best.U1 - U) / best.S };
}

// the first annotated time signature in reading order (staff order, then u)
function scopeOf(page, relations) {
	const gt = M.parse(path.join(ANN, page + '.xml'));
	let first = null;
	for (const n of gt.nodes) {
		if (n.cls !== 'timeSignature') continue;
		const w = locate(relations, n.left + n.w / 2, n.top + n.h / 2);
		if (!first || w.staff < first.staff || (w.staff === first.staff && w.u < first.u)) first = w;
	}
	if (!first) throw Error(page + ': no annotated time signature, the external meter has no anchor');
	return first;
}

function inScope(scope, relations, m) {
	if (m.staff !== scope.staff) return m.staff > scope.staff;
	if (m.bars[1] == null) return true;
	const bar = relations.barlines.find((b) => b.id === m.bars[1]);
	return bar.u[m.staff] > scope.u;
}

module.exports = { scopeOf, inScope };
