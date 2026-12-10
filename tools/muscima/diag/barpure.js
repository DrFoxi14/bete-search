'use strict';
// IDSR · MUSCIMA++ diag · barele MuNG (doar adevărul, fără motor): ating altă cerneală? ating liniile de sus / jos ale
// fiecărui portativ pe care îl traversează? (martorii D12 ii cer toate cele 5 rânduri)
// Uz: node tools/muscima/diag/barpure.js [val]
const fs = require('fs');
const A = require('./common.js').args();
const M = require('../mung.js');
const CONT = new Set(['staff', 'staffSpace', 'staffGrouping', 'measureSeparator', 'keySignature', 'timeSignature', 'dynamicsText', 'otherText', 'tempoText', 'tuple', 'repeat', 'ornamentTrill', 'volta', 'otherNumericSign']);
let n = 0, pure = 0, span = 0, both = 0; const touchCls = {};
for (const p of A.pages) {
	const gt = M.parse(A.annotations(p));
	const leaves = gt.nodes.filter((x) => !CONT.has(x.cls));
	const idx = M.index(leaves);
	const staves = gt.nodes.filter((x) => x.cls === 'staff');
	for (const b of gt.nodes.filter((x) => x.cls === 'barline')) {
		n++;
		const touched = new Set();
		for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
			if (!b.mask[y * b.w + x]) continue;
			const X = b.left + x, Y = b.top + y;
			for (const o of idx.near(X, Y, 1)) { if (o === b || o.cls === 'staffLine' || o.cls === 'barline' || o.cls === 'barlineHeavy') continue; if (M.maskDist(o, X, Y, 1) <= 1) touched.add(o.cls); }
		}
		const isPure = touched.size === 0;
		if (isPure) pure++;
		for (const c of touched) touchCls[c] = (touchCls[c] || 0) + 1;
		// staves overlapped vertically: does bar reach top and bottom line of each?
		const ov = staves.filter((s) => b.left + b.w >= s.left && b.left <= s.left + s.w && b.top <= s.top + s.h && b.top + b.h >= s.top);
		const sp = ov.length && ov.every((s) => b.top <= s.top + 2 && b.top + b.h >= s.top + s.h - 2);
		if (sp) span++;
		if (sp && isPure) both++;
	}
}
console.log({ barlines: n, touchesNoOtherInk: pure, spansAllLines: span, pureAndSpanning: both });
console.log(Object.entries(touchCls).sort((a, b) => b[1] - a[1]).slice(0, 15));
// per (bar, staff) pair: does the bar touch the staff's top/bottom line masks?
{
	let pairs = 0, topOk = 0, botOk = 0, bothOk = 0;
	for (const p of A.pages) {
		const gt = M.parse(A.annotations(p));
		for (const b of gt.nodes.filter((x) => x.cls === 'barline')) {
			for (const s of gt.nodes.filter((x) => x.cls === 'staff')) {
				if (!(b.left + b.w >= s.left && b.left <= s.left + s.w && b.top <= s.top + s.h && b.top + b.h >= s.top)) continue;
				const ls = s.out.map((o) => gt.byId.get(o)).filter((t) => t && t.cls === 'staffLine').sort((a, c) => a.top - c.top);
				if (ls.length !== 5) continue;
				pairs++;
				const touches = (L) => { for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.mask[y * b.w + x] && M.maskDist(L, b.left + x, b.top + y, 1) <= 1) return true; return false; };
				const t = touches(ls[0]), bo = touches(ls[4]);
				if (t) topOk++; if (bo) botOk++; if (t && bo) bothOk++;
			}
		}
	}
	console.log({ barStaffPairs: pairs, touchesTopLine: topOk, touchesBottomLine: botOk, touchesBoth: bothOk });
}
