/* STRATUL 4 NATIV (port/cpp17/src/brain/) — testele dedicate, Checkpoint A (L4-0 … L4-2) + Checkpoint B (L4-3 … L4-5).
     node test/brain-cpp.js            (cere port/cpp17/build.sh rulat pe sursele curente)
   1. aritmetica exactă (src/brain/rat.hpp) față de BigInt din Node, prin build/rat_check: aceeași fracție redusă, iar
      „depășire” EXACT atunci când forma redusă nu încape în 64 de biți (nici mai devreme, nici mai târziu);
   2. Stratul 4 izolat (idsr --brain) pe G-uri sintetice — contractul nucleului scris de mână, deci fără defectele
      Straturilor 1–3 — cu verdictul așteptat fixat AICI, înainte de rulare;
   3. invarianțe: u oglindit, u scalat și translatat, tablourile lui G permutate (u servește doar ordinii);
   4. scenele Pen Test prin motorul întreg (--batch): „brain” din lot = idsr --brain pe JSON-ul „relations” al aceluiași
      lot (Stratul 4 citește doar contractul serializat); fără metru, niciun verdict pe ecuație (D-L6);
   5. protocolul: width·height peste 2^31 − 1 e refuzat explicit; o imagine albă dă un Stratul 4 gol, fără eroare;
   6. MUTAȚIA coloanelor Pen Test ale Stratului 4 (m.masuri, m.durate, m.onest — judecătorul test/pentest-l4.js): ieșirea
      reală a fiecărei scene, stricată intenționat (o durată falsă, o notă mutată, o măsură inventată, „dovedit” pe o
      ambiguitate fizică, un verdict fără metru, un tuplet inventat, o contradicție „rezolvată”, o ambiguitate care pierde
      adevărul), trebuie prinsă de coloana țintă în TOATE scenele unde mutația se aplică. */
'use strict';
const { spawnSync } = require('child_process');
const path = require('path');
const EC = require('./parity/engine-cpp.js');
const SCN = require('./pentest-scenes.js');
const L4 = require('./pentest-l4.js');

let pass = 0, fail = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) pass++; else { fail++; failures.push(msg); console.log('   ✗ ' + msg); } return !!cond; };
const section = (t) => console.log('\n' + t);

// ------------------------------------------------------------------ 0. binarele sunt ale surselor din arbore
section('0. binarele');
const V = EC.checkFresh();
const RAT = path.join(EC.PORT, 'build', 'rat_check');
const rv = JSON.parse(spawnSync(RAT, ['--version']).stdout.toString());
ok(rv.src === V.src, `rat_check e construit din aceleași surse (${rv.src} = ${V.src})`);
console.log(`   idsr și rat_check: surse ${V.src}`);

// ------------------------------------------------------------------ 1. Rat și BigNat față de BigInt
section('1. aritmetica exactă față de BigInt');
const MAX = (1n << 63n) - 1n, M64 = (1n << 64n) - 1n;
let st = 0x2545F4914F6CDD1Dn;
const next = () => { st = (st + 0x9E3779B97F4A7C15n) & M64; let z = st; z = ((z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n) & M64; z = ((z ^ (z >> 27n)) * 0x94D049BB133111EBn) & M64; return z ^ (z >> 31n); };
const below = (n) => next() % n;
const mag = () => { // mărimi din toate clasele: mici, 32 de biți, 62 de biți, lângă 2^63 − 1, puteri ale lui 2, produse de prime mici
	switch (Number(below(6n))) {
		case 0: return 1n + below(100n);
		case 1: return 1n + below(1n << 31n);
		case 2: return 1n + below(1n << 62n);
		case 3: return MAX - below(1000n);
		case 4: return 1n << below(63n);
		default: { let x = 1n; const P = [2n, 3n, 5n, 7n, 11n, 13n]; for (;;) { const y = x * P[Number(below(6n))]; if (y > MAX) return x; x = y; if (!below(9n)) return x; } }
	}
};
const absB = (x) => (x < 0n ? -x : x);
const gcdB = (a, b) => { a = absB(a); b = absB(b); while (b) [a, b] = [b, a % b]; return a; };
const red = (n, d) => { if (d === 0n) return 'zero'; if (d < 0n) { n = -n; d = -d; } const g = gcdB(n, d) || 1n; n /= g; d /= g; return absB(n) > MAX || d > MAX ? 'depășire' : d === 1n ? `${n}` : `${n}/${d}`; };
const parsed = (s) => { const m = /^(-?)(\d+)(?:\/(\d+))?$/.exec(s); let n = BigInt(m[2]), d = m[3] === undefined ? 1n : BigInt(m[3]); if (m[1]) n = -n; const g = gcdB(n, d) || 1n; return [n / g, d / g]; };
const ratStr = () => { const n = below(7n) ? mag() : 0n, d = mag(); return `${below(2n) ? '-' : ''}${n}${below(4n) ? '/' + d : ''}`; };
const cases = [];
const OPS = {
	add: ([a, b], [c, d]) => red(a * d + c * b, b * d),
	sub: ([a, b], [c, d]) => red(a * d - c * b, b * d),
	mul: ([a, b], [c, d]) => red(a * c, b * d),
	div: ([a, b], [c, d]) => (c === 0n ? 'zero' : red(a * d, b * c)),
	cmp: ([a, b], [c, d]) => { const x = a * d - c * b; return x < 0n ? '-1' : x > 0n ? '1' : '0'; },
};
for (let i = 0; i < 25000; i++) {
	const op = Object.keys(OPS)[i % 5], a = ratStr(), b = ratStr();
	cases.push({ line: `${op} ${a} ${b}`, want: OPS[op](parsed(a), parsed(b)) });
}
for (let i = 0; i < 2000; i++) { const a = ratStr(); cases.push({ line: `norm ${a}`, want: red(...parsed(a)) }); }
for (let k = 0; k <= 70; k++) cases.push({ line: `pow2 ${k}`, want: k <= 62 ? (k ? `1/${1n << BigInt(k)}` : '1') : 'depășire' });
for (const [s, w] of [['9223372036854775807', '9223372036854775807'], ['-9223372036854775807', '-9223372036854775807'], ['9223372036854775808', 'depășire'],
	['-9223372036854775808', 'depășire'], ['1/9223372036854775808', 'depășire'], ['1/0', 'zero'], ['0/7', '0'], ['-0', '0'], ['6/4', '3/2'], ['-6/4', '-3/2'],
	['6/-4', 'invalid'], ['+3', 'invalid'], ['1/', 'invalid'], ['/2', 'invalid'], ['1.5', 'invalid'], ['x', 'invalid']]) cases.push({ line: `norm ${s}`, want: w });
// cazuri-limită construite: rezultatul redus încape deși produsele intermediare nu încap, și invers
cases.push({ line: `mul 9223372036854775807/2 2/9223372036854775807`, want: '1' });
cases.push({ line: `add 9223372036854775807 1`, want: 'depășire' });
cases.push({ line: `add 9223372036854775807 -1`, want: '9223372036854775806' });
cases.push({ line: `sub -9223372036854775807 1`, want: 'depășire' });
cases.push({ line: `add 1/4611686018427387904 1/4611686018427387904`, want: '1/2305843009213693952' });
cases.push({ line: `div 1/3 0`, want: 'zero' });
// sumele (RatSum, totalul unei măsuri): aceeași regulă scrisă cu BigInt — sume parțiale reduse, în [−2^127, 2^127 − 1],
// rezultatul redus în 64 de biți; plus aceeași sumă în altă ordine dă același rezultat (când nicio parțială nu trece de 2^127)
const LIM = 1n << 127n, fits128 = (x) => x >= -LIM && x < LIM;
const sumB = (terms) => {
	let n = 0n, d = 1n;
	for (const t of terms) {
		const [tn, td] = parsed(t), g = gcdB(d, td), xg = td / g, dg = d / g;
		const a = n * xg, b = tn * dg, nn = a + b, dd = d * xg;
		if (!fits128(a) || !fits128(b) || !fits128(nn) || !fits128(dd) || nn === -LIM) return 'depășire';
		const r = gcdB(nn, dd) || 1n;
		n = nn / r; d = dd / r;
	}
	return red(n, d);
};
const durStr = () => { const k = below(64n); return below(5n) ? (k ? `1/${1n << (k > 62n ? 62n : k)}` : '1') : '2'; }; // durate nominale: 2 sau 2^−k
let nSum = 0, nPerm = 0;
for (let i = 0; i < 4000; i++) {
	const n = 2 + Number(below(7n)), terms = [];
	for (let k = 0; k < n; k++) terms.push(i % 2 ? durStr() : ratStr());
	const want = sumB(terms);
	cases.push({ line: `sum ${terms.join(' ')}`, want }); nSum++;
	const perm = terms.slice().reverse(), wantP = sumB(perm);
	if (want !== 'depășire' || wantP !== 'depășire') { cases.push({ line: `sum ${perm.join(' ')}`, want }); nPerm++; } // (aceeași valoare, altă ordine)
}
cases.push({ line: 'sum 1/4611686018427387904 2 1/4611686018427387904', want: '4611686018427387905/2305843009213693952' }); // (parțiala 2 + 2^−62 nu încape în 64 de biți, totalul da)
cases.push({ line: 'sum 1/4611686018427387904 2 2', want: 'depășire' });
const dec = () => { let s = String(below(10n)); const n = Number(below(120n)); for (let i = 0; i < n; i++) s += String(below(10n)); return s; };
for (let i = 0; i < 3000; i++) { const a = dec(), b = dec(); cases.push({ line: `nadd ${a} ${b}`, want: String(BigInt(a) + BigInt(b)) }); cases.push({ line: `nmul ${a} ${b}`, want: String(BigInt(a) * BigInt(b)) }); }
{
	const p = spawnSync(RAT, [], { input: cases.map((c) => c.line).join('\n') + '\n', maxBuffer: 1 << 28 });
	const got = p.stdout.toString('utf8').split('\n');
	let bad = 0;
	const kinds = {};
	cases.forEach((c, i) => {
		const k = c.line.split(' ')[0];
		kinds[k] = kinds[k] || { n: 0, over: 0 };
		kinds[k].n++; if (c.want === 'depășire') kinds[k].over++;
		if (got[i] !== c.want) { bad++; if (bad <= 10) ok(false, `rat_check «${c.line}» = ${got[i]} (BigInt: ${c.want})`); }
	});
	ok(bad === 0, `${cases.length} operații, ${bad} diferite de BigInt (dintre ele ${nSum} sume și ${nPerm} aceleași sume în ordine inversă)`);
	console.log('   ' + Object.entries(kinds).map(([k, v]) => `${k} ${v.n}${v.over ? ` (${v.over} depășiri)` : ''}`).join(' · '));
	console.log(`   ${bad ? '✗' : '✓'} ${cases.length} operații: ${cases.length - bad} identice cu BigInt (inclusiv ${nPerm} sume reluate în ordine inversă: același total)`);
}

// ------------------------------------------------------------------ 2. Stratul 4 izolat (idsr --brain)
// G sintetic: doar câmpurile contractului pe care le citește Stratul 4 (plus câteva din contract, ignorate)
class GB {
	constructor() { this.G = { frame: {}, staves: [], systems: [], barlines: [], stems: [], heads: [], beams: [], beamGroups: [], links: { headStem: [], beamStem: [] }, signals: [], staffSignals: [], residual: [], disagree: [], unexplained: [], groups: [], columns: [], compound: [], stats: {} }; }
	staff(id) { this.G.staves.push({ id, system: 0 }); return this; }
	bar(staves, u) { const id = this.G.barlines.length; this.G.barlines.push({ id, staves, u: Object.fromEntries(staves.map((s) => [String(s), typeof u === 'object' && u !== null ? u[s] : u])), multi: staves.length > 1 }); return id; }
	// o tijă (u, sens, grinzi) cu capetele ei: heads = [{ hollow, du, altFill, staff }]; întoarce id-ul tijei
	note({ staff = 0, u, dir = 'sus', beams = 0, heads = [{}], altBeams = null }) {
		const sid = this.G.stems.length, st = { id: sid, staff, u, dir, heads: [], beams: [], beamCount: beams, alternatives: altBeams === null ? [] : [{ p: 0.5, beamCount: altBeams, source: 'grindă pe linie' }] };
		this.G.stems.push(st);
		for (const h of heads) {
			const hid = this.G.heads.length;
			this.G.heads.push({ id: hid, staff: h.staff !== undefined ? h.staff : staff, u: u + (h.du !== undefined ? h.du : -0.25), pos: 0, hollow: !!h.hollow, stems: [sid], duration: 0, alternatives: h.altFill ? [{ p: 0.5, fill: h.hollow ? 'plin' : 'gol', source: 'D5' }] : [] });
			st.heads.push(hid);
		}
		return sid;
	}
	q(u, o) { return this.note(Object.assign({ u }, o)); }
	h(u, o) { return this.note(Object.assign({ u, heads: [{ hollow: true }] }, o)); }
	e(u, o) { return this.note(Object.assign({ u, beams: 1 }, o)); }
	lone(u, o = {}) { const hid = this.G.heads.length; this.G.heads.push({ id: hid, staff: o.staff || 0, u, pos: 0, hollow: !!o.hollow, stems: [], duration: 0, alternatives: [] }); return hid; }
	link(hid, sid) { this.G.heads[hid].stems.push(sid); this.G.stems[sid].heads.push(hid); }
	group(ids) { this.G.beamGroups.push(ids); }
	p2b(ids) { this.G.signals.push({ kind: 'grindă-ambiguă', stems: ids, stroke: 0, readings: ['grindă pe linie', 'fără grindă'] }); } // (Stratul 3: o trăsătură de portativ sub capetele libere ale tijelor)
	tuplet(ids, p, q) { (this.G.tuplets = this.G.tuplets || []).push({ stems: ids, p, q }); }
	// (2f) cerneala neexplicată a straturilor de dedesubt, cu contextul Stratului 2: portativul, măsura (barele din stânga /
	// dreapta, cele traversate), ce atinge; ux = trăsătură / masă neclasificată de Stratul 3 (contacts: [tijă, loc]),
	// rz = res.residual, dz = res.disagree (Stratul 1)
	ctx(o, { staff = 0, bars = [0, 1], crosses = [], touches = {} } = {}) { return Object.assign(o, { staves: [staff], measures: [{ staff, bars, crosses }], touches: Object.assign({ heads: [], stems: [], beams: [], barlines: [], rows: [], strokes: [], masses: [] }, touches) }); }
	ux(o = {}) { const id = this.G.unexplained.length; this.G.unexplained.push(this.ctx({ id, kind: o.kind || 'trăsătură', lineIds: [], edges: [], box: [0, 0, 0, 0], stemContacts: (o.contacts || []).map(([stem, at]) => ({ stem, at })) }, o)); return id; }
	rz(cls, o = {}) { const id = this.G.residual.length; this.G.residual.push(this.ctx({ id, class: cls }, o)); return id; }
	dz(kind, cls, o = {}) { const id = this.G.disagree.length; const d = { id, kind }; if (cls) d.class = cls; this.G.disagree.push(this.ctx(d, o)); return id; }
	// (M3) structura sistemului (Stratul 3, M2): granița compusă, grupa de bare, coloana (măsurile: [portativ, bara stânga,
	// bara dreapta]; proof [stânga, dreapta]: „cerneală” / „aliniere-prin-ordine”), capul din golul dintre portative
	cmp(staves, bars) { this.G.compound.push({ id: this.G.compound.length, system: 0, staves, bars }); return this; }
	grp(staves, bars) { this.G.groups.push({ id: this.G.groups.length, system: 0, staves, bars }); return this; }
	col(measures, proof = ['cerneală', 'cerneală'], between = null) {
		const alignment = proof.every((x) => x === 'cerneală') ? 'cerneală' : 'aliniere-prin-ordine';
		this.G.columns.push({ id: this.G.columns.length, system: 0, index: this.G.columns.length, alignment, proof, between: between || [measures[0][1], measures[0][2]], measures: measures.map(([staff, l, r]) => ({ staff, bars: [l, r] })) });
		return this;
	}
	// (2f′ H5) citire-concurentă: tijele numite (cu exact capetele lor) sunt note sau, împreună, simbolul alternativ (clasă + formă)
	conc(stems, alternative, heads) { this.G.signals.push({ kind: 'citire-concurentă', stems, heads: heads || stems.flatMap((s) => this.G.stems[s].heads), alternative }); return this.G.signals.length - 1; }
	// (pauza de măsură) blocul singur din zona unei măsuri închise: semnalul pauză-de-măsură + cerneala lui (o masă cu clasa
	// `pauză-de-măsură`); bars = barele măsurii numite de Stratul 3. Întoarce indicele semnalului.
	rest(u, o = {}) {
		const bars = o.bars || [0, 1], staff = o.staff || 0;
		const id = this.ux({ kind: 'masă', staff, bars });
		this.G.unexplained[id].class = 'pauză-de-măsură';
		this.G.signals.push({ kind: 'pauză-de-măsură', staff, bars, shape: o.shape || 'bloc-agățat', row: 1, u, items: [{ kind: 'masă', id }] });
		return this.G.signals.length - 1;
	}
	// (Valul 1) ipotezele de ritm ale Stratului 3 — steag-ambiguu: tija își declară citirea „steag” (beamCount + k), cerneala
	// steagului e o trăsătură pe partea liberă a tijei (ink: false = cârligul desenat în tijă, fără cerneală separată);
	// punct-ambiguu: cerneala e o masă izolată (nu atinge nimic). Întorc indicele semnalului.
	flag(stem, k = 1, o = {}) {
		const st = this.G.stems[stem];
		st.alternatives.push({ p: 0.5, beamCount: st.beamCount + k, source: 'steag' });
		const items = o.ink === false ? [] : [{ kind: 'trăsătură', id: this.ux({ staff: st.staff, bars: o.bars, contacts: [[stem, o.at || 'liber']], touches: { stems: [stem] } }) }];
		this.G.signals.push({ kind: 'steag-ambiguu', stems: [stem], heads: st.heads.slice(), flags: k, source: o.ink === false ? 'cârlig-în-tijă' : 'separat', items, readings: ['fără steag', k === 1 ? '1 steag' : k + ' steaguri'] });
		return this.G.signals.length - 1;
	}
	dot(stem, d = 1, o = {}) {
		const st = this.G.stems[stem];
		const id = this.ux({ kind: 'masă', staff: st.staff, bars: o.bars });
		this.G.signals.push({ kind: 'punct-ambiguu', stems: [stem], heads: st.heads.slice(), dots: d, items: [{ kind: 'masă', id }], readings: ['fără punct', d === 1 ? '1 punct' : d + ' puncte'] });
		return this.G.signals.length - 1;
	}
	amb(stem, staves = [0, 1]) { const heads = this.G.stems[stem].heads.slice(); this.G.signals.push({ kind: 'portativ-ambiguu', heads, stems: [stem], staves, readings: [`portativul ${staves[0]}`, `portativul ${staves[1]}`], alternatives: [], given: staves[0], incidence: 'gol-între-portative' }); return this; }
	// (redesenarea producătorului) costul fiecărei citiri: stems = { tijă: { r: [[sens, niveluri, cost]], d: [fără punct, punct], x } }, ink = [[trăsătură?, id, cost]]
	synth(stems, ink = []) { this.G.synth = { stems: Object.entries(stems).map(([id, t]) => ({ id: +id, r: t.r, d: t.d || [0, 3], x: t.x === undefined ? 4 : t.x, ...(t.f ? { f: t.f } : {}) })), ink }; return this; }
	// nota candidată: o tijă cu capul ei, marcate „candidate” (în afara contractului obișnuit), cu costurile ei; items = cerneala ei
	cand(u, r, x, items = [], near = []) { const sid = this.G.stems.length, hid = this.G.heads.length; this.G.stems.push({ id: sid, candidate: true, staff: 0, u, dir: 'sus', heads: [hid], beams: [], beamCount: 0, alternatives: [] }); this.G.heads.push({ id: hid, candidate: true, staff: 0, u, pos: 0, hollow: false, stems: [sid], alternatives: [] }); (this.G.synth.cand = this.G.synth.cand || []).push({ id: sid, r, d: [0, 3], x, items, near }); return this; }
	json() { return JSON.parse(JSON.stringify(this.G)); }
}
// Fiecare pereche P2b împarte o alegere între două măsuri.
// În 3/8, două pătrimi cu alternativă de optime impun stări opuse.
function beamChain(n, ring, end = 'e') {
	const g = new GB().staff(0);
	g.bar([0], 0);
	const pairs = [];
	for (let i = 0; i < n; ++i) {
		const u = 10 * i;
		g.bar([0], u + 10);
		const choice = x => g.q(x, { altBeams: 1 });
		pairs.push([!ring && i === 0 ? g.e(u + 2) : choice(u + 2),
			!ring && i === n - 1 ? g[end](u + 6) : choice(u + 6)]);
		if (i) g.p2b([pairs[i - 1][1], pairs[i][0]]);
	}
	if (ring) g.p2b([pairs[n - 1][1], pairs[0][0]]);
	return g;
}
const base = () => { const g = new GB().staff(0); g.bar([0], 0); g.bar([0], 10); return g; }; // o măsură închisă (0, 10)
const M = (B, i = 0) => B.measures[i];
const verdicts = (B) => B.measures.map((m) => m.verdict).join(',');
const segs = (B) => (B.meter.segments || []).map((g) => `${g.staff}:${g.T}:${JSON.stringify(g.anchors)}:${JSON.stringify(g.measures)}`).join(' '); // (D-L2 b)
// (2f) măsura „incomplet”: verdictul împiedicat, regula, nicio durată reală și nicio soluție / opțiune afirmată
const incomplete = (B, i, blocked, rule) => { const m = M(B, i); return [[m.verdict === 'incomplet' && m.blocked === blocked && m.rule === rule, `${m.verdict}, împiedică ${m.blocked}, regula ${m.rule}`], [m.events.every((e) => B.events[e].value === null && !(B.events[e].options || []).length) && m.solution === undefined && m.options === undefined, `valori ${m.events.map((e) => B.events[e].value)}, soluție ${JSON.stringify(m.solution)}, opțiuni ${JSON.stringify(m.options)}`]]; };
const roles = (B, i = 0) => M(B, i).unexplained.map((u) => u.source + ':' + u.role).join(',');
// 4/4 dovedit: pătrime, doime, două optimi legate (tijele 0 · 1 · 2, 3)
const full44 = () => { const g = base(); g.q(2); g.h(4); const a = g.e(6), b = g.e(8); g.group([a, b]); return g; };
// 4/4 cu P2b pe tijele 2, 3: ecuația alege grinda (rezolvat-prin-ecuație)
const p2b44 = () => { const g = base(); g.q(2); g.h(4); const a = g.q(6, { altBeams: 1 }), b = g.q(8, { altBeams: 1 }); g.p2b([a, b]); return g; };
// (M3) două portative ale unui sistem: barele comune 0 (u 0) și 1 (u 10); cuprinsul fiecărui portativ ca listă de durate
// (q / h); opțional coloana dovedită prin cerneală
const piano = (top, bottom, column = true) => {
	const g = new GB().staff(0).staff(1);
	g.bar([0, 1], 0); g.bar([0, 1], 10);
	const put = (staff, xs) => { let u = 1; return xs.map((x) => { const sid = g[x](u, { staff }); u += 2; return sid; }); };
	const sa = put(0, top), sb = put(1, bottom);
	if (column) g.col([[0, 0, 1], [1, 0, 1]]);
	return { g, sa, sb };
};
// (M3) două portative cu familii de bare diferite: bara 0 comună (u 0), dreapta 1 doar pe portativul 0 (u 10) și 2 doar pe
// portativul 1 (u 10.3): coloana se aliniază prin ORDINE la dreapta
const families = (top, bottom) => {
	const g = new GB().staff(0).staff(1);
	g.bar([0, 1], 0); g.bar([0], 10); g.bar([1], 10.3);
	let u = 1; for (const x of top) { g[x](u, { staff: 0 }); u += 2; }
	u = 1; for (const x of bottom) { g[x](u, { staff: 1 }); u += 2; }
	g.grp([0, 1], [0]).grp([0], [1]).grp([1], [2]);
	g.col([[0, 0, 1], [1, 0, 2]], ['cerneală', 'aliniere-prin-ordine'], [0, null]);
	return g;
};
const nealiniate = (m) => (m.signals || []).filter((s) => s.kind === 'portative-nealiniate');
// (Valul 1) variabila ipotezei de pe o tijă; semnalele ipoteză-neevaluată ale unei măsuri; var-ul elementelor neexplicate
const hv = (B, kind, stem) => B.variables.find((v) => v.kind === kind && v.stems[0] === stem) || null;
const neeval = (B, i = 0) => (M(B, i).signals || []).filter((s) => s.kind === 'ipoteză-neevaluată');
// (L4-HONESTY, D-L3 a revizuită) semnalele tuplet-implicit-interzis ale unei măsuri
const tupOff = (B, i = 0) => (M(B, i).signals || []).filter((x) => x.kind === 'tuplet-implicit-interzis');
const uvars = (B, i = 0) => M(B, i).unexplained.map((u) => u.var);

const CASES = [
	{ name: 'închisă, Σ = T, metrul din cerere → dovedit', meter: '4/4', make: () => { const g = base(); g.q(2); g.h(4); const a = g.e(6), b = g.e(8); g.group([a, b]); return g; },
		check: (B) => [[M(B).verdict === 'dovedit', `verdict ${M(B).verdict}`], [M(B).total === '4' && M(B).readings === '1' && M(B).solutions === '1', `total ${M(B).total}, citiri ${M(B).readings}, soluții ${M(B).solutions}`], [B.events.map((e) => e.duration).join(' ') === '1 2 1/2 1/2', `durate ${B.events.map((e) => e.duration).join(' ')}`]] },
	{ name: 'lipsă exactă → contradicție (nicio pauză, niciun punct inventat)', meter: '4/4', make: () => { const g = base(); g.q(2); g.h(5); return g; },
		check: (B) => [[M(B).verdict === 'contradicție' && M(B)['lipsă'] === '1' && M(B).solutions === '0', `${M(B).verdict}, lipsă ${M(B)['lipsă']}, soluții ${M(B).solutions}`], [B.events.length === 2, `${B.events.length} evenimente (2 în cerneală)`], [!M(B).signals.some((s) => s.kind === 'posibil-polifonie'), 'un deficit nu se explică prin polifonie']] },
	{ name: 'exces cu tije în ambele sensuri → contradicție + posibil-polifonie', meter: '4/4', make: () => { const g = base(); g.q(2); g.h(4, { dir: 'jos' }); g.h(6); return g; },
		check: (B) => [[M(B).verdict === 'contradicție' && M(B).exces === '1', `${M(B).verdict}, exces ${M(B).exces}`], [M(B).signals.some((s) => s.kind === 'posibil-polifonie'), 'semnal posibil-polifonie']] },
	{ name: 'exces într-un singur sens → fără posibil-polifonie', meter: '4/4', make: () => { const g = base(); g.q(2); g.h(4); g.h(6); return g; },
		check: (B) => [[M(B).verdict === 'contradicție' && M(B).exces === '1', `${M(B).verdict}, exces ${M(B).exces}`], [!M(B).signals.some((s) => s.kind === 'posibil-polifonie'), 'fără posibil-polifonie']] },
	{ name: '(engine2) două voci după sensul tijelor, fiecare exact T, momente în ordinea u → dovedit (două-voci)', meter: '4/4', make: () => { const g = base(); const a = g.h(2), b = g.h(2.2, { dir: 'jos' }), c = g.h(6), d = g.h(6.1, { dir: 'jos' }); g.G.signals.push({ kind: 'aliniate', stems: [a, b] }, { kind: 'aliniate', stems: [c, d] }); return g; },
		check: (B) => [[M(B).verdict === 'dovedit', M(B).verdict], [M(B).signals.some((s) => s.kind === 'două-voci'), 'semnal două-voci']] },
	{ name: '(engine2) două voci care umplu T, dar momentele aliniate diferă în ambele sensuri de citire → contradicție', meter: '4/4', make: () => { const g = base(); const a = g.q(2); const b = g.h(4); g.q(8); const c = g.h(2.1, { dir: 'jos' }), d = g.h(4.1, { dir: 'jos' }); g.G.signals.push({ kind: 'aliniate', stems: [a, c] }, { kind: 'aliniate', stems: [b, d] }); return g; },
		check: (B) => [[M(B).verdict === 'contradicție', M(B).verdict], [!M(B).signals.some((s) => s.kind === 'două-voci'), 'fără două-voci']] },
	{ name: 'acordul = o tijă: trei capete pe o tijă se numără o dată', meter: '2/4', make: () => { const g = base(); g.note({ u: 3, heads: [{}, { du: 0.3 }, { du: -0.3 }] }); g.q(6); return g; },
		check: (B) => [[M(B).verdict === 'dovedit' && M(B).total === '2', `${M(B).verdict}, Σ ${M(B).total}`], [B.events.length === 2 && B.events[0].heads.length === 3, `${B.events.length} evenimente`]] },
	{ name: 'o ramură de acord neverificată împiedică dovada chiar dacă suma rămâne exactă', meter: '2/4', make: () => {
		const g = base();
		const sid = g.note({ u: 3, heads: [{}, { du: 0.3 }] });
		g.G.signals.push({ kind: 'ramură-acord', stems: [sid], heads: [g.G.stems[sid].heads[1]] });
		g.q(6);
		return g;
	}, check: (B) => incomplete(B, 0, 'dovedit', 'ramură-acord') },
	{ name: 'acord gol + plin pe aceeași tijă → necitit (acord-contradictoriu)', meter: '4/4', make: () => { const g = base(); g.note({ u: 3, heads: [{ hollow: true }, {}] }); g.h(6); return g; },
		check: (B) => [[M(B).verdict === 'necitit' && B.events[0].why.includes('acord-contradictoriu'), `${M(B).verdict}, de ce: ${B.events[0].why}`], [M(B).total === null && M(B).sumReadable === '2', `total ${M(B).total}, suma citită ${M(B).sumReadable}`]] },
	{ name: 'intervale deschise: început Σ < T → parțială; sfârșit Σ = T → dovedit; Σ > T → contradicție', meter: '4/4', make: () => { const g = new GB().staff(0); g.bar([0], 10); g.bar([0], 20); g.q(5); g.h(12); g.h(15); g.h(22); g.h(25); g.q(28); return g; },
		check: (B) => [[verdicts(B) === 'parțială,dovedit,contradicție', `verdicte ${verdicts(B)}`], [M(B, 0).bounds === 'deschisă-la-început' && M(B, 0)['lipsă'] === '3', `${M(B, 0).bounds}, lipsă ${M(B, 0)['lipsă']}`], [M(B, 2).bounds === 'deschisă-la-sfârșit' && M(B, 2).exces === '1', `${M(B, 2).bounds}, exces ${M(B, 2).exces}`]] },
	{ name: 'fără metru, o singură măsură închisă → nedeterminat (nu se ghicește T)', make: () => { const g = base(); g.q(2); g.h(4); g.q(6); return g; },
		check: (B) => [[M(B).verdict === 'nedeterminat' && M(B).total === '4' && M(B).solutions === undefined, `${M(B).verdict}, Σ ${M(B).total}`], [B.meter.source === 'necunoscut' && B.meter.T === null && B.meter.reason === 'prea-puține-măsuri-închise', JSON.stringify(B.meter)]] },
	{ name: 'fără metru, două măsuri închise egale → T din consistență, „consistent” (nu „dovedit”)', make: () => { const g = base(); g.bar([0], 20); g.q(2); g.h(4); g.q(12); g.q(14); g.q(16); g.q(25); return g; },
		check: (B) => [[B.meter.source === 'consistență' && B.meter.T === '3' && JSON.stringify(B.meter.measures) === '[0,1]', JSON.stringify(B.meter)], [verdicts(B) === 'consistent,consistent,parțială', `verdicte ${verdicts(B)}`]] },
	{ name: 'fără metru, totaluri diferite (3, 3, 2) → pagina inconsistentă; D-L2 b: segmentul contiguu 3, 3 are T = 3, martorul singur 2 rămâne nedeterminat', make: () => { const g = base(); g.bar([0], 20); g.bar([0], 30); g.q(2); g.h(4); g.q(12); g.h(14); g.h(22); return g; },
		check: (B) => [[B.meter.source === 'consistență' && B.meter.T === null && B.meter.reason === 'metru-pe-segmente' && segs(B) === '0:3:[0,1]:[0,1]', JSON.stringify(B.meter)], [JSON.stringify(B.meter.totals) === '[{"total":"2","measures":[2]},{"total":"3","measures":[0,1]}]', JSON.stringify(B.meter.totals)], [verdicts(B) === 'consistent,consistent,nedeterminat', `verdicte ${verdicts(B)}`]] },
	{ name: 'D-L2 b · schimbare reală 3 → 2 pe portativ: două segmente, fiecare cu T-ul lui, „consistent” (niciodată „dovedit”)', make: () => { const g = base(); g.bar([0], 20); g.bar([0], 30); g.bar([0], 40); g.q(2); g.h(4); g.q(12); g.h(14); g.h(22); g.q(32); g.q(34); return g; },
		check: (B) => [[B.meter.reason === 'metru-pe-segmente' && segs(B) === '0:3:[0,1]:[0,1] 0:2:[2,3]:[2,3]', JSON.stringify(B.meter)], [verdicts(B) === 'consistent,consistent,consistent,consistent', `verdicte ${verdicts(B)}`], [B.measures.map((m) => m.meterSegment).join() === '0,0,1,1', 'meterSegment pe măsuri']] },
	{ name: 'D-L2 b · o măsură ruptă (3, 3, 2, 3, 3) nu anulează pagina: două segmente T = 3, ea rămâne nedeterminat', make: () => { const g = base(); g.bar([0], 20); g.bar([0], 30); g.bar([0], 40); g.bar([0], 50); g.q(2); g.h(4); g.q(12); g.h(14); g.h(22); g.q(32); g.h(34); g.q(42); g.h(44); return g; },
		check: (B) => [[segs(B) === '0:3:[0,1]:[0,1] 0:3:[3,4]:[3,4]', JSON.stringify(B.meter)], [verdicts(B) === 'consistent,consistent,nedeterminat,consistent,consistent', `verdicte ${verdicts(B)}`]] },
	{ name: 'D-L2 b · fără vot majoritar: 3, 2, 3 → nicio pereche de ancore vecine egale → metru-inconsistent, totul nedeterminat', make: () => { const g = base(); g.bar([0], 20); g.bar([0], 30); g.q(2); g.h(4); g.h(12); g.q(22); g.h(24); return g; },
		check: (B) => [[B.meter.source === 'necunoscut' && B.meter.reason === 'metru-inconsistent' && B.meter.segments === undefined, JSON.stringify(B.meter)], [verdicts(B) === 'nedeterminat,nedeterminat,nedeterminat', `verdicte ${verdicts(B)}`]] },
	{ name: 'D-L2 b · măsura cu cerneală neexplicată (nu e martor) între două ancore egale primește T; cea dintre ancore care se contrazic rămâne nedeterminat', make: () => { const g = base(); for (const u of [20, 30, 40, 50, 60]) g.bar([0], u); g.q(2); g.h(4); g.q(12); g.h(14); g.q(22); g.h(24); g.q(32); g.h(42); g.h(52); g.ux({ kind: 'masă', bars: [1, 2] }); g.ux({ kind: 'masă', bars: [3, 4] }); return g; },
		check: (B) => [[segs(B) === '0:3:[0,2]:[0,1,2] 0:2:[4,5]:[4,5]', JSON.stringify(B.meter)], [verdicts(B) === 'consistent,consistent,consistent,nedeterminat,consistent,consistent', `verdicte ${verdicts(B)}`], [JSON.stringify(B.meter.segments[0].witnesses) === '[0,2]', 'măsura cu cerneală neexplicată nu e martor']] },
	{ name: 'D-L2 b · un martor cu mai multe totaluri între ancore egale: îl admite → în segment, ecuația îl rezolvă', make: () => { const g = base(); for (const u of [20, 30, 40, 50]) g.bar([0], u); g.q(2); g.h(4); g.h(12); const a = g.q(16, { altBeams: 1 }), b = g.q(18, { altBeams: 1 }); g.p2b([a, b]); g.q(22); g.h(24); g.h(32); g.h(42); return g; },
		check: (B) => [[segs(B) === '0:3:[0,2]:[0,1,2] 0:2:[3,4]:[3,4]', JSON.stringify(B.meter)], [verdicts(B) === 'consistent,rezolvat-prin-ecuație,consistent,consistent,consistent', `verdicte ${verdicts(B)}`]] },
	{ name: 'D-L2 b · un martor cu mai multe totaluri între ancore egale care NU admite T-ul lor rupe lanțul', make: () => { const g = base(); for (const u of [20, 30, 40, 50]) g.bar([0], u); g.q(2); g.h(4); const a = g.q(12, { altBeams: 1 }), b = g.q(14, { altBeams: 1 }); g.p2b([a, b]); g.q(22); g.h(24); g.h(32); g.h(42); return g; },
		check: (B) => [[segs(B) === '0:2:[3,4]:[3,4]', JSON.stringify(B.meter)], [verdicts(B) === 'nedeterminat,nedeterminat,nedeterminat,consistent,consistent', `verdicte ${verdicts(B)}`]] },
	{ name: 'interval închis fără evenimente → gol (bară compusă sau conținut absent din nucleu), nu contradicție', meter: '4/4', make: () => { const g = base(); g.bar([0], 10.5); g.q(2); g.h(4); g.q(6); return g; },
		check: (B) => [[verdicts(B) === 'dovedit,gol', `verdicte ${verdicts(B)}`], [M(B, 1).total === null && M(B, 1).alternatives.length === 2, 'două citiri deschise']] },
	{ name: 'tijă fără cap și cap fără tijă → necitit, semnalate', meter: '4/4', make: () => { const g = base(); g.q(2); g.note({ u: 4, heads: [] }); g.lone(6); return g; },
		check: (B) => [[M(B).verdict === 'necitit', `verdict ${M(B).verdict}`], [B.events.some((e) => e.why.includes('tijă-fără-cap')) && B.events.some((e) => e.stem === null && e.why.includes('cap-fără-tijă')), 'evenimentele necitite și de ce'], [B.signals.some((s) => s.kind === 'cap-fără-tijă'), 'semnal cap-fără-tijă']] },
	// ---- L4-3: variabilele Stratului 3 (P2b, D5, contradicție-umplere), consistența acordului, cuplajul, metrul pe mulțimi
	{ name: 'L4-3 · P2b + D5 + contradicție-umplere într-o măsură: 2·2·2 = 8 citiri, exact o soluție (nicio citire aleasă în tăcere)', meter: '4/4', make: () => { const g = base(); const a = g.q(2, { altBeams: 1 }), b = g.q(4, { altBeams: 1 }); g.p2b([a, b]); g.note({ u: 6, heads: [{ altFill: true }] }); g.note({ u: 8, beams: 1, heads: [{ hollow: true }] }); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && M(B).readings === '8' && M(B).solutions === '1', `${M(B).verdict}, citiri ${M(B).readings}, soluții ${M(B).solutions}`],
			[B.events.map((e) => e.value).join(' ') === '1/2 1/2 1 2', `valori ${B.events.map((e) => e.value).join(' ')}`],
			[JSON.stringify(M(B).modifiers) === '["contradicție-în-cerneală"]', `marcaj ${JSON.stringify(M(B).modifiers)} (soluția citește capul gol pe tija cu grindă)`],
			[JSON.stringify(B.events.map((e) => e.sources)) === '[["grindă-ambiguă"],["grindă-ambiguă"],["umplere-ambiguă"],["contradicție-umplere"]]' && B.events.every((e) => !e.why.length), JSON.stringify(B.events.map((e) => [e.sources, e.why]))],
			[M(B).signals.some((s) => s.kind === 'grindă-ambiguă' && s.source === 'Stratul 3'), 'semnalul Stratului 3 urmărit pe măsură']] },
	{ name: 'L4-3 · P2b: O SINGURĂ variabilă pe ambele tije (2 citiri, nu 4: nicio citire amestecată); ecuația alege grinda', meter: '4/4', make: () => { const g = base(); g.q(2); g.h(4); const a = g.q(6, { altBeams: 1 }), b = g.q(8, { altBeams: 1 }); g.p2b([a, b]); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && M(B).readings === '2' && M(B).solutions === '1', `${M(B).verdict}, citiri ${M(B).readings}, soluții ${M(B).solutions}`],
			[JSON.stringify(M(B).totals) === '["4","5"]' && M(B).total === null, `totaluri ${JSON.stringify(M(B).totals)}`],
			[B.variables.length === 1 && B.variables[0].value === 1 && JSON.stringify(B.variables[0].stems) === '[2,3]', JSON.stringify(B.variables)],
			[B.events[2].value === '1/2' && B.events[3].value === '1/2' && B.events[2].duration === null, `valori ${B.events.map((e) => e.value)}`],
			[JSON.stringify(M(B).eliminated) === '[{"event":2,"durations":["1"]},{"event":3,"durations":["1"]},{"var":0,"values":[0]}]', `eliminate ${JSON.stringify(M(B).eliminated)}`], [!M(B).modifiers, 'fără marcaj']] },
	{ name: 'L4-3 · P2b fără soluție → contradicție cu toate totalurile posibile (fără o „lipsă” unică inventată); variabila rămâne nehotărâtă', meter: '4/4', make: () => { const g = base(); g.h(2); g.h(4); const a = g.q(6, { altBeams: 1 }), b = g.q(8, { altBeams: 1 }); g.p2b([a, b]); return g; },
		check: (B) => [[M(B).verdict === 'contradicție' && M(B).solutions === '0' && JSON.stringify(M(B).totals) === '["5","6"]' && M(B).exces === undefined && M(B)['lipsă'] === undefined, `${M(B).verdict}, totaluri ${JSON.stringify(M(B).totals)}, exces ${M(B).exces}`], [B.variables[0].value === null, `variabila ${JSON.stringify(B.variables[0])}`]] },
	{ name: 'L4-3 · P2b peste o bară: variabila leagă două măsuri, soluția comună le rezolvă pe amândouă', meter: '4/4', make: () => { const g = base(); g.bar([0], 20); g.q(2); g.h(4); const a = g.q(6, { altBeams: 1 }); const b = g.q(12, { altBeams: 1 }); g.h(14); g.q(16); g.p2b([a, b]); return g; },
		check: (B) => [[verdicts(B) === 'rezolvat-prin-ecuație,rezolvat-prin-ecuație', `verdicte ${verdicts(B)}`], [B.variables[0].value === 0 && JSON.stringify(B.variables[0].measures) === '[0,1]', JSON.stringify(B.variables[0])], [B.events[2].value === '1' && B.events[3].value === '1', `valori ${B.events.map((e) => e.value)}`], [B.measures.every((m) => m.cuplaj && JSON.stringify(m.cuplaj.measures) === '[0,1]'), 'cuplajul expus pe ambele măsuri']] },
	{ name: 'L4-3 · P2b peste o bară, cerințe opuse → contradicție PRIN CUPLAJ (fiecare măsură singură are soluție)', meter: '4/4', make: () => { const g = base(); g.bar([0], 20); g.q(2); g.h(4); const a = g.q(6, { altBeams: 1 }); const b = g.q(12, { altBeams: 1 }); g.h(14); g.q(16); g.e(18); g.p2b([a, b]); return g; },
		check: (B) => [[verdicts(B) === 'contradicție,contradicție' && B.measures.every((m) => m.solutions === '0' && m.cuplaj && m.signals.some((s) => s.kind === 'contradicție-prin-cuplaj')), `verdicte ${verdicts(B)}, ${JSON.stringify(B.measures.map((m) => m.cuplaj))}`], [B.variables[0].value === null, 'variabila nehotărâtă']] },
	{ name: 'L4-3 · D5: umplerea ambiguă e o alegere a capului; ecuația o rezolvă și dă citirea eliminată', meter: '4/4', make: () => { const g = base(); g.q(2); g.h(4); g.note({ u: 6, heads: [{ altFill: true }] }); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && B.events[2].value === '1', `${M(B).verdict}, valoare ${B.events[2].value}`], [JSON.stringify(M(B).eliminated) === '[{"event":2,"durations":["2"]}]', JSON.stringify(M(B).eliminated)]] },
	{ name: 'L4-3 · D5 pe două capete, două soluții → ambiguu: opțiunile ambelor, nimic ales', meter: '5/4', make: () => { const g = base(); g.h(2); g.note({ u: 4, heads: [{ altFill: true }] }); g.note({ u: 6, heads: [{ altFill: true }] }); return g; },
		check: (B) => [[M(B).verdict === 'ambiguu' && M(B).solutions === '2' && M(B).readings === '4', `${M(B).verdict}, soluții ${M(B).solutions}`], [JSON.stringify(B.events.map((e) => e.options || null)) === '[null,["1","2"],["1","2"]]', JSON.stringify(B.events.map((e) => e.options))], [B.events[0].value === '2' && B.events[1].value === null && B.events[2].value === null, `valori ${B.events.map((e) => e.value)}`]] },
	{ name: 'L4-3 · contradicție-umplere (cap gol pe tijă cu grindă): 2 sau 1/2, ambele marcate; ecuația alege — niciodată „dovedit”', meter: '4/4', make: () => { const g = base(); g.q(2); g.q(4); g.note({ u: 6, beams: 1, heads: [{ hollow: true }] }); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && B.events[2].value === '2' && JSON.stringify(M(B).modifiers) === '["contradicție-în-cerneală"]', `${M(B).verdict}, ${B.events[2].value}, ${JSON.stringify(M(B).modifiers)}`], [JSON.stringify(B.events[2].readings) === '[{"duration":"1/2","contradicție-în-cerneală":true},{"duration":"2","contradicție-în-cerneală":true}]', JSON.stringify(B.events[2].readings)]] },
	{ name: 'L4-3 · acordul: un cap D5 și un cap clar pe aceeași tijă → intersecția citirilor (o singură citire) → dovedit', meter: '4/4', make: () => { const g = base(); g.note({ u: 2, heads: [{}, { altFill: true, du: 0.3 }] }); g.h(4); g.q(6); return g; },
		check: (B) => [[M(B).verdict === 'dovedit' && M(B).readings === '1' && B.events[0].duration === '1', `${M(B).verdict}, citiri ${M(B).readings}, durata ${B.events[0].duration}`]] },
	{ name: 'L4-3 · acordul: cap gol + cap plin pe o tijă cu grindă → citirea comună 1/2 cere contradicție → nu „dovedit” (cel mult rezolvat)', meter: '4/4', make: () => { const g = base(); g.note({ u: 2, beams: 1, heads: [{ hollow: true }, { du: 0.3 }] }); g.h(4); g.q(6); g.e(8); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && M(B).readings === '1' && JSON.stringify(M(B).modifiers) === '["contradicție-în-cerneală"]', `${M(B).verdict}, citiri ${M(B).readings}, ${JSON.stringify(M(B).modifiers)}`]] },
	{ name: 'L4-3 · o tijă numită de două semnale: (1, 1) i-ar da o grindă nedeclarată → atribuirea e exclusă (3 citiri, nu 4)', meter: '4/4', make: () => { const g = base(); const a = g.q(2, { altBeams: 1 }), b = g.q(4, { altBeams: 1 }), c = g.q(6, { altBeams: 1 }); g.q(8); g.p2b([a, b]); g.p2b([a, c]); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && M(B).readings === '3' && M(B).solutions === '1', `${M(B).verdict}, citiri ${M(B).readings}, soluții ${M(B).solutions}`], [B.variables.length === 2 && B.variables.every((v) => v.value === 0), JSON.stringify(B.variables)]] },
	{ name: 'L4-3 · fără metru, cu variabile → nedeterminat: totalurile posibile, nimic ales (D-L6)', make: () => { const g = base(); g.q(2); g.h(4); const a = g.q(6, { altBeams: 1 }), b = g.q(8, { altBeams: 1 }); g.p2b([a, b]); return g; },
		check: (B) => [[M(B).verdict === 'nedeterminat' && JSON.stringify(M(B).totals) === '["4","5"]' && M(B).solutions === undefined, `${M(B).verdict}, ${JSON.stringify(M(B).totals)}`], [B.variables[0].value === null && B.events.every((e) => e.value === null), 'nicio valoare aleasă']] },
	{ name: 'L4-3 · metrul din consistență pe MULȚIMI: {4} ∩ {4, 5} → T = 4; măsura cu variabilă se rezolvă', make: () => { const g = base(); g.bar([0], 20); g.q(2); g.h(4); g.q(6); g.q(12); g.h(14); const a = g.q(16, { altBeams: 1 }), b = g.q(18, { altBeams: 1 }); g.p2b([a, b]); return g; },
		check: (B) => [[B.meter.source === 'consistență' && B.meter.T === '4' && JSON.stringify(B.meter.measures) === '[0,1]', JSON.stringify(B.meter)], [verdicts(B) === 'consistent,rezolvat-prin-ecuație', `verdicte ${verdicts(B)}`]] },
	{ name: 'L4-3 · metrul din consistență ambiguu: {4, 5} ∩ {4, 5} → metru-ambiguu, candidații, nimic ales', make: () => { const g = base(); g.bar([0], 20); g.q(2); g.h(4); const a = g.q(6, { altBeams: 1 }), b = g.q(8, { altBeams: 1 }); g.p2b([a, b]); g.q(12); g.h(14); const c = g.q(16, { altBeams: 1 }), d = g.q(18, { altBeams: 1 }); g.p2b([c, d]); return g; },
		check: (B) => [[B.meter.source === 'necunoscut' && B.meter.reason === 'metru-ambiguu' && JSON.stringify(B.meter.candidates) === '["4","5"]', JSON.stringify(B.meter)], [verdicts(B) === 'nedeterminat,nedeterminat', `verdicte ${verdicts(B)}`]] },
	{ name: 'L4-3 · intersecția {4} nu ajunge: variabila comună ar cere atribuiri opuse → metru-inconsistent (verificat pe soluțiile comune)', make: () => { const g = base(); g.bar([0], 20); g.bar([0], 30); g.h(2); g.q(4); const a = g.q(6, { altBeams: 1 }); const b = g.q(12, { altBeams: 1 }); g.h(14); g.q(16); g.e(18); g.h(22); g.h(24); g.p2b([a, b]); return g; },
		check: (B) => [[B.meter.source === 'necunoscut' && B.meter.reason === 'metru-inconsistent', JSON.stringify(B.meter)], [verdicts(B) === 'nedeterminat,nedeterminat,nedeterminat', `verdicte ${verdicts(B)}`]] },
	{ name: 'Frontieră · 65 de măsuri, 64 alegeri comune, o singură alternanță', meter: '3/8', make: () => beamChain(65, false, 'q'),
		check: B => [[B.measures.length === 65 && B.measures.every(m => m.verdict === 'rezolvat-prin-ecuație'), verdicts(B)],
			[B.variables.length === 64 && B.variables.every((v, i) => v.value === i % 2), 'alternanța exactă']] },
	{ name: 'Frontieră · același lanț fără metru extern, intersecția impune 3/2 pătrimi', make: () => beamChain(65, false, 'q'),
		check: B => [[B.meter.source === 'consistență' && B.meter.T === '3/2' && B.variables.every((v, i) => v.value === i % 2), JSON.stringify(B.meter)]] },
	{ name: 'Frontieră · ciclu par, ambele alternanțe rămân posibile', meter: '3/8', make: () => beamChain(64, true),
		check: B => [[B.measures.length === 64 && B.measures.every(m => m.verdict === 'ambiguu' && m.solutions === '2'), verdicts(B)],
			[B.variables.every(v => v.value === null), 'fără alegere arbitrară']] },
	{ name: 'Frontieră · ciclu impar, contradicție globală deși toate perechile sunt compatibile', meter: '3/8', make: () => beamChain(65, true),
		check: B => [[B.measures.length === 65 && B.measures.every(m => m.verdict === 'contradicție' && m.cuplaj && m.solutions === '0'), verdicts(B)]] },
	{ name: 'L4-3 · 17 variabile comune într-o măsură (peste limita de RESURSE) → căutare-incompletă, niciodată contradicție', meter: '4/4', make: () => { const g = base(); for (let i = 0; i < 17; i++) { const a = g.q(0.5 + 0.5 * i, { altBeams: 1 }), b = g.q(0.75 + 0.5 * i, { altBeams: 1 }); g.p2b([a, b]); } return g; },
		check: (B) => [[M(B).verdict === 'căutare-incompletă' && /atribuiri/.test(M(B).search) && M(B).solutions === undefined, `${M(B).verdict}: ${M(B).search}`]] },
	{ name: 'L4-3 · 17 capete D5 cu durate distincte (sumele parțiale peste limita de RESURSE) → căutare-incompletă, niciodată contradicție', meter: '4/4', make: () => { const g = base(); for (let k = 0; k < 17; k++) g.note({ u: 0.5 + 0.5 * k, beams: k, heads: [{ altFill: true }] }); return g; },
		check: (B) => [[M(B).verdict === 'căutare-incompletă' && /stări/.test(M(B).search), `${M(B).verdict}: ${M(B).search}`]] },
	// ---- L4-4: tupletele (operator exact; explicit din nucleu; implicit doar pe grupe întregi, doar la 0 soluții).
	//      D-L3 a REVIZUITĂ (L4-HONESTY, 2026-12-11): tupletul implicit (fără cifră / paranteză în nucleu) nu se mai afirmă —
	//      o citire greșită a grinzilor dă același exces; măsura rămâne contradicție, grupele care l-ar fi dat sunt numite
	{ name: 'L4-4 · trei optimi legate în 2/4: doar un tuplet implicit 3:2 ar explica — fără cifră / paranteză nu se afirmă → contradicție, excesul expus, grupa numită (fără-dovadă-vizuală)', meter: '2/4', make: () => { const g = base(); g.q(2); const a = g.e(4), b = g.e(5), c = g.e(6); g.group([a, b, c]); return g; },
		check: (B) => [[M(B).verdict === 'contradicție' && M(B).exces === '1/2' && M(B).via === 'ecuație' && M(B).tupletForbidden === true && M(B).tupletForbiddenWhy === 'fără-dovadă-vizuală', `${M(B).verdict}, exces ${M(B).exces}, ${M(B).via}, interzis ${M(B).tupletForbidden} (${M(B).tupletForbiddenWhy})`],
			[tupOff(B).length === 1 && tupOff(B)[0].reason === 'fără-dovadă-vizuală' && tupOff(B)[0].stems.join() === '1,2,3' && tupOff(B)[0].events.join() === '1,2,3', JSON.stringify(tupOff(B))],
			[M(B).solution === undefined && B.events.every((e) => e.value === null), `nicio durată reală: ${B.events.map((e) => e.value)}`]] },
	{ name: 'L4-4 · două grupe de trei optimi, T = 7/2: oricare singură ar fi explicat — nicio dovadă vizuală → contradicție, ambele grupe numite, nimic ales', meter: '7/8', make: () => { const g = base(); g.q(1); const a = g.e(2), b = g.e(3), c = g.e(4); g.group([a, b, c]); const d = g.e(6), e = g.e(7), f = g.e(8); g.group([d, e, f]); return g; },
		check: (B) => [[M(B).verdict === 'contradicție' && M(B).exces === '1/2' && M(B).tupletForbiddenWhy === 'fără-dovadă-vizuală', `${M(B).verdict}, exces ${M(B).exces} (${M(B).tupletForbiddenWhy})`],
			[tupOff(B).length === 1 && tupOff(B)[0].stems.join() === '1,2,3,4,5,6' && tupOff(B)[0].events.join() === '1,2,3,4,5,6', JSON.stringify(tupOff(B))], [!M(B).options && B.events.every((e) => e.value === null), `valori ${B.events.map((e) => e.value)}`]] },
	{ name: 'L4-4 · ecuația obișnuită are o soluție → tupletele nu se încearcă (deși un tuplet ar „explica” cealaltă citire)', meter: '2/4', make: () => { const g = base(); const a = g.e(2), b = g.e(3), c = g.e(4); g.group([a, b, c]); g.q(6, { altBeams: 1 }); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && M(B).via === 'ecuație' && M(B).solutions === '1' && B.events[3].value === '1/2', `${M(B).verdict}, ${M(B).via}, ${B.events[3].value}`], [JSON.stringify(B.events[3].sources) === '["grindă-alternativă"]', JSON.stringify(B.events[3].sources)]] },
	{ name: 'L4-4 · grupă deja binară (două optimi = 1) cu exces: niciun tuplet candidat → contradicție', meter: '2/4', make: () => { const g = base(); g.h(2); const a = g.e(4), b = g.e(5); g.group([a, b]); return g; },
		check: (B) => [[M(B).verdict === 'contradicție' && M(B).exces === '1' && M(B).via === 'ecuație', `${M(B).verdict}, exces ${M(B).exces}`]] },
	{ name: 'L4-4 · timp compus NEACOPERIT: cinci optimi legate în 6/8 — regula binară dă 2, nu 3 → contradicție cu lipsa exactă, niciun raport inventat', meter: '6/8', make: () => { const g = base(); const ids = [2, 3, 4, 5, 6].map((u) => g.e(u)); g.group(ids); return g; },
		check: (B) => [[M(B).verdict === 'contradicție' && M(B)['lipsă'] === '1/2' && !M(B).solution, `${M(B).verdict}, lipsă ${M(B)['lipsă']}`]] },
	{ name: 'L4-4 · tuplet EXPLICIT (fapt din nucleu, G.tuplets 3:2): parte din ecuația obișnuită → dovedit, duratele 1/3', meter: '2/4', make: () => { const g = base(); g.q(2); const a = g.e(4), b = g.e(5), c = g.e(6); g.group([a, b, c]); g.tuplet([a, b, c], 3, 2); return g; },
		check: (B) => [[M(B).verdict === 'dovedit' && M(B).via === 'ecuație', `${M(B).verdict}, ${M(B).via}`], [B.events.map((e) => e.value).join(' ') === '1 1/3 1/3 1/3' && B.events[1].factor === '2/3' && JSON.stringify(B.events[1].tuplets) === '[0]', `valori ${B.events.map((e) => e.value).join(' ')}, factor ${B.events[1].factor}`]] },
	{ name: 'L4-4 · grupă peste bară (nu e întreagă) → nu e candidată la tuplet: contradicție, semnalată', meter: '2/4', make: () => { const g = base(); g.bar([0], 20); g.q(2); const a = g.e(5), b = g.e(6), c = g.e(7), d = g.e(12); g.group([a, b, c, d]); g.h(14); return g; },
		check: (B) => [[M(B, 0).verdict === 'contradicție' && M(B, 0).exces === '1/2' && !M(B, 0).solution, `${M(B, 0).verdict}, exces ${M(B, 0).exces}`], [M(B, 0).signals.some((s) => s.kind === 'grupă-peste-măsuri'), 'grupă-peste-măsuri']] },
	// (T = 1: 1 + 2^−62 = (2^62 + 1)/2^62 încape; 4 + 2^−62 = (2^64 + 1)/2^62 nu încape; 2^−63 nu încape)
	{ name: '62 de grinzi: exact; o sumă care nu încape și 63 de grinzi: depășire-aritmetică explicită', meter: '1/4', make: () => { const g = base(); g.bar([0], 20); g.bar([0], 30); g.q(2, { beams: 62 }); g.q(4); g.q(12, { beams: 62 }); g.h(14); g.h(16); g.q(22, { beams: 63 }); return g; },
		check: (B) => [[M(B, 0).verdict === 'contradicție' && M(B, 0).total === '4611686018427387905/4611686018427387904' && M(B, 0).exces === '1/4611686018427387904', `${M(B, 0).verdict}, Σ ${M(B, 0).total}, exces ${M(B, 0).exces}`],
			[M(B, 1).verdict === 'depășire-aritmetică' && /18446744073709551617\/4611686018427387904 nu încape în 64 de biți/.test(M(B, 1).overflow), `${M(B, 1).verdict}: ${M(B, 1).overflow}`],
			[M(B, 2).verdict === 'depășire-aritmetică' && B.events[5].why.includes('depășire-aritmetică') && B.events[5].duration === null, `${M(B, 2).verdict}: ${M(B, 2).overflow}`]] },
	{ name: 'totalul nu depinde de ordine: 2^−62 + 2 + 2^−62 = (2^62 + 1)/2^61, deși parțiala 2 + 2^−62 nu încape în 64 de biți', meter: '1/4', make: () => { const g = base(); g.q(2, { beams: 62 }); g.h(4); g.q(6, { beams: 62 }); return g; },
		check: (B) => [[M(B).verdict === 'contradicție' && M(B).total === '4611686018427387905/2305843009213693952' && M(B).exces === '2305843009213693953/2305843009213693952', `${M(B).verdict}, Σ ${M(B).total}, exces ${M(B).exces}`]] },
	{ name: 'cap pe două tije → necitit (polifonie: în afara v1)', meter: '4/4', make: () => { const g = base(); const a = g.q(2), b = g.q(2.5, { dir: 'jos', heads: [] }); g.link(g.G.stems[a].heads[0], b); g.h(5); return g; },
		check: (B) => [[M(B).verdict === 'necitit' && B.events.filter((e) => e.why.includes('cap-pe-mai-multe-tije')).length === 2, `${M(B).verdict}, ${JSON.stringify(B.events.map((e) => e.why))}`]] },
	{ name: 'capul de partea cealaltă a barei față de tija lui → eveniment-pe-bară', meter: '4/4', make: () => { const g = base(); g.note({ u: 0.1, heads: [{ du: -0.2 }] }); g.h(4); g.h(6); return g; },
		check: (B) => [[B.events[0].why.includes('eveniment-pe-bară') && M(B).verdict === 'necitit', `${M(B).verdict}, ${JSON.stringify(B.events[0].why)}`]] },
	{ name: 'două portative sub aceleași bare de sistem, totaluri diferite → portative-nealiniate', make: () => { const g = new GB().staff(0).staff(1); g.bar([0, 1], { 0: 0, 1: 0.2 }); g.bar([0, 1], { 0: 10, 1: 10.1 }); g.q(2); g.h(4); g.q(6); g.q(2, { staff: 1 }); g.h(5, { staff: 1 }); return g; },
		check: (B) => [[B.measures.every((m) => m.signals.some((s) => s.kind === 'portative-nealiniate')), 'semnal pe ambele măsuri'], [B.meter.reason === 'metru-inconsistent', JSON.stringify(B.meter)]] },
	{ name: 'grupă de grinzi întreruptă de altă notă / peste o bară → semnalate', meter: '4/4', make: () => { const g = base(); g.bar([0], 20); const a = g.e(2), b = g.e(6); g.h(4); g.q(7); g.group([a, b]); const c = g.e(9), d = g.e(12); g.group([c, d]); g.h(14); g.q(16.5); return g; },
		check: (B) => [[M(B, 0).signals.some((s) => s.kind === 'grupă-necontiguă' && JSON.stringify(s.between) === '[2]'), 'grupă-necontiguă (între: evenimentul 2)'], [M(B, 0).signals.some((s) => s.kind === 'grupă-peste-măsuri') && M(B, 1).signals.some((s) => s.kind === 'grupă-peste-măsuri'), 'grupă-peste-măsuri pe ambele']] },
	{ name: 'aceeași poziție u pentru două evenimente → ordine-egală (ordinea nu e dată de cerneală)', meter: '4/4', make: () => { const g = base(); g.h(3); g.h(3); return g; },
		check: (B) => [[M(B).verdict === 'dovedit' && M(B).signals.some((s) => s.kind === 'ordine-egală'), `${M(B).verdict}, ${M(B).signals.map((s) => s.kind)}`]] },
	// ---- 2f · cerneala neexplicată (regulile a2, b, c)
	{ name: '2f · (ii) ADVERSARIAL: trăsătură neclasificată pe capătul LIBER al unei tije, Σ = 4/4 exact → incomplet (a2), niciodată dovedit', meter: '4/4', make: () => { const g = full44(); g.ux({ contacts: [[2, 'liber']], touches: { stems: [2] } }); return g; },
		check: (B) => incomplete(B, 0, 'dovedit', 'a2').concat([[M(B).total === '4' && roles(B) === 'trăsătură:blochează', `Σ ${M(B).total}, ${roles(B)}`]]) },
	{ name: '2f · (ii) ADVERSARIAL: trăsătură neclasificată pe CORPUL unei tije, Σ = 4/4 exact → incomplet (a2)', meter: '4/4', make: () => { const g = full44(); g.ux({ contacts: [[0, 'corp']], touches: { stems: [0] } }); return g; },
		check: (B) => incomplete(B, 0, 'dovedit', 'a2') },
	{ name: '2f · masă neclasificată pe capătul liber → incomplet (a2), ca o trăsătură', meter: '4/4', make: () => { const g = full44(); g.ux({ kind: 'masă', contacts: [[1, 'liber']] }); return g; },
		check: (B) => incomplete(B, 0, 'dovedit', 'a2') },
	{ name: '2f · (c) contact doar la capătul cu CAP + un rând de portativ, fără lipsă → dovedit; elementul rămâne listat', meter: '4/4', make: () => { const g = full44(); g.ux({ contacts: [[0, 'cap']], touches: { rows: [[0, 2]] } }); return g; },
		check: (B) => [[M(B).verdict === 'dovedit' && roles(B) === 'trăsătură:neexplicat', `${M(B).verdict}, ${roles(B)}`], [B.events.every((e) => e.value !== null), 'duratele reale rămân']] },
	{ name: '2f · (c) element izolat în măsură (nu atinge nimic), fără lipsă → dovedit, listat', meter: '4/4', make: () => { const g = full44(); g.ux({ kind: 'masă' }); return g; },
		check: (B) => [[M(B).verdict === 'dovedit' && roles(B) === 'masă:neexplicat', `${M(B).verdict}, ${roles(B)}`]] },
	{ name: '2f · (i) ADVERSARIAL: notă pierdută — lipsă + element neexplicat doar pe un rând → incomplet (b), lipsa rămâne expusă', meter: '4/4', make: () => { const g = base(); g.q(2); g.h(4); g.ux({ touches: { rows: [[0, 2]] } }); return g; },
		check: (B) => incomplete(B, 0, 'contradicție', 'b').concat([[M(B)['lipsă'] === '1' && M(B).solutions === '0', `lipsă ${M(B)['lipsă']}, soluții ${M(B).solutions}`]]) },
	{ name: '2f · (i) ADVERSARIAL: exces pe care un tuplet implicit 3:2 l-ar închide + element neexplicat → incomplet (b), tupletul interzis', meter: '2/4', make: () => { const g = base(); g.q(2); const a = g.e(4), b = g.e(5), c = g.e(6); g.group([a, b, c]); g.ux({ kind: 'masă', touches: { rows: [[0, 3]] } }); return g; },
		check: (B) => incomplete(B, 0, 'contradicție', 'b').concat([[M(B).tupletForbidden === true && M(B).via === 'ecuație' && M(B).exces === '1/2', `tupletForbidden ${M(B).tupletForbidden}, prin ${M(B).via}, exces ${M(B).exces}`]]) },
	{ name: '2f · scutirea grindă-ambiguă: contact pe capătul LIBER al unei tije numite de semnal → scutit, verdictul neschimbat', meter: '4/4', make: () => { const g = p2b44(); g.ux({ contacts: [[2, 'liber']] }); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && roles(B) === 'trăsătură:scutit' && JSON.stringify(M(B).unexplained[0].exempt) === '[2]', `${M(B).verdict}, ${roles(B)}, scutite ${JSON.stringify(M(B).unexplained[0].exempt)}`]] },
	{ name: '2f · scutirea e DOAR pe capătul liber: corpul aceleiași tije → incomplet (a2)', meter: '4/4', make: () => { const g = p2b44(); g.ux({ contacts: [[2, 'corp']] }); return g; },
		check: (B) => incomplete(B, 0, 'rezolvat-prin-ecuație', 'a2') },
	{ name: '2f · scutirea nu acoperă o tijă pe care semnalul n-o numește', meter: '4/4', make: () => { const g = p2b44(); g.ux({ contacts: [[2, 'liber'], [0, 'liber']] }); return g; },
		check: (B) => incomplete(B, 0, 'rezolvat-prin-ecuație', 'a2').concat([[JSON.stringify(M(B).unexplained[0].exempt) === '[2]', `scutite ${JSON.stringify(M(B).unexplained[0].exempt)}`]]) },
	{ name: '2f · residual contur-masă pe un cap → explicat, dovedit; residual neexplicat pe un cap → incomplet (a2)', meter: '4/4', make: () => { const g = full44(); g.rz('contur-masă', { touches: { heads: [1], masses: [3] } }); g.rz('neexplicat', { touches: { heads: [0] } }); return g; },
		check: (B) => incomplete(B, 0, 'dovedit', 'a2').concat([[roles(B) === 'residual:explicat,residual:blochează', roles(B)]]) },
	{ name: '2f · disagree gaură-deschisă contur-conex pe un cap → explicat (dovedit); contur-rupt pe o grindă → incomplet (a2)', meter: '4/4', make: () => { const g = full44(); g.dz('gaură-deschisă', 'contur-conex', { touches: { heads: [1] } }); return g; },
		check: (B) => [[M(B).verdict === 'dovedit' && roles(B) === 'disagree:explicat', `${M(B).verdict}, ${roles(B)}`]] },
	{ name: '2f · disagree gaură-deschisă contur-rupt pe o grindă (prin tijele ei) → incomplet (a2)', meter: '4/4', make: () => { const g = full44(); g.G.beams.push({ id: 0, stems: [2, 3] }); g.G.stems[2].beams = [0]; g.G.stems[3].beams = [0]; g.dz('gaură-deschisă', 'contur-rupt', { touches: { beams: [0] } }); return g; },
		check: (B) => incomplete(B, 0, 'dovedit', 'a2') },
	{ name: '2f · o măsură blocată nu e martor al metrului dedus: fără metru, rămâne o singură măsură închisă → nedeterminat', make: () => { const g = base(); g.bar([0], 20); g.q(2); g.h(4); g.q(12); g.q(14); g.q(16); g.q(25); g.ux({ bars: [1, 2], contacts: [[2, 'liber']] }); return g; },
		check: (B) => [[B.meter.source === 'necunoscut' && B.meter.reason === 'prea-puține-măsuri-închise', JSON.stringify(B.meter)], [B.measures.every((m) => m.verdict === 'nedeterminat') && M(B, 1).unexplained.length === 1 && M(B, 1).unexplained[0].role === 'blochează', `verdicte ${verdicts(B)}`]] },
	{ name: '2f · o măsură blocată nu constrânge variabilele comune: P2b peste o bară cu cerințe opuse (altfel contradicție PRIN CUPLAJ) — cealaltă măsură o rezolvă singură', meter: '4/4', make: () => { const g = base(); g.bar([0], 20); g.q(2); g.h(4); const a = g.q(6, { altBeams: 1 }); const b = g.q(12, { altBeams: 1 }); g.h(14); const c = g.q(16); g.e(18); g.p2b([a, b]); g.ux({ bars: [1, 2], contacts: [[c, 'liber']] }); return g; },
		check: (B) => [[M(B, 0).verdict === 'rezolvat-prin-ecuație' && B.variables.length === 1 && B.variables[0].value === 0 && !M(B, 0).signals.some((s) => s.kind === 'contradicție-prin-cuplaj'), `măsura 0 ${M(B, 0).verdict}, variabila ${JSON.stringify(B.variables[0])}`]].concat(incomplete(B, 1, 'rezolvat-prin-ecuație', 'a2')) },
	{ name: '2f · un element peste o bară (traversată) e listat în ambele măsuri', meter: '4/4', make: () => { const g = full44(); g.bar([0], 20); g.q(12); g.h(14); g.h(16); g.ux({ bars: [0, 2], crosses: [1] }); return g; },
		check: (B) => [[verdicts(B) === 'dovedit,contradicție' || verdicts(B) === 'dovedit,incomplet', `verdicte ${verdicts(B)}`], [roles(B, 0) === 'trăsătură:neexplicat' && roles(B, 1) === 'trăsătură:neexplicat' && M(B, 1).verdict === 'incomplet' && M(B, 1).rule === 'b', `${roles(B, 0)} | ${roles(B, 1)} · ${M(B, 1).verdict}`]] },
	// ---- linia suplimentară (Stratul 3: class „linie-suplimentară” pe o trăsătură neclasificată, cu capetele servite)
	{ name: 'linie suplimentară · trăsătură pe CORPUL unei tije, numită linie-suplimentară de Stratul 3 → explicat, dovedit (nu blochează)', meter: '4/4', make: () => { const g = full44(); const u = g.ux({ contacts: [[0, 'corp']], touches: { stems: [0] } }); Object.assign(g.G.unexplained[u], { class: 'linie-suplimentară', ledgerHeads: [0] }); return g; },
		check: (B) => [[M(B).verdict === 'dovedit' && roles(B) === 'trăsătură:explicat' && M(B).unexplained[0].class === 'linie-suplimentară', `${M(B).verdict}, ${roles(B)}, clasa ${M(B).unexplained[0].class}`], [B.events.every((e) => e.value !== null), 'duratele reale rămân']] },
	{ name: 'linie suplimentară · nu acoperă o lipsă: lipsă + doar linii suplimentare → contradicție (lipsa expusă), nu tăcere', meter: '4/4', make: () => { const g = base(); g.q(2); g.h(4); const u = g.ux({ contacts: [[0, 'corp']], touches: { stems: [0] } }); Object.assign(g.G.unexplained[u], { class: 'linie-suplimentară', ledgerHeads: [0] }); return g; },
		check: (B) => [[M(B).verdict === 'contradicție' && M(B)['lipsă'] === '1' && roles(B) === 'trăsătură:explicat', `${M(B).verdict}, lipsă ${M(B)['lipsă']}, ${roles(B)}`]] },
	{ name: 'linie suplimentară · eticheta e doar a ei: o altă trăsătură pe corpul aceleiași tije, neetichetată → incomplet (a2)', meter: '4/4', make: () => { const g = full44(); const u = g.ux({ contacts: [[0, 'corp']], touches: { stems: [0] } }); Object.assign(g.G.unexplained[u], { class: 'linie-suplimentară', ledgerHeads: [0] }); g.ux({ contacts: [[0, 'corp']], touches: { stems: [0] } }); return g; },
		check: (B) => incomplete(B, 0, 'dovedit', 'a2').concat([[roles(B) === 'trăsătură:explicat,trăsătură:blochează', roles(B)]]) },
	// ---- pintenul tijei (maratonul #2: class „pinten” pe o trăsătură neclasificată de la vârful liber al unei tije)
	{ name: 'pinten · trăsătură pe capătul LIBER al unei tije, numită pinten de Stratul 3 → explicat, dovedit (nu blochează)', meter: '4/4', make: () => { const g = full44(); const u = g.ux({ contacts: [[2, 'liber']], touches: { stems: [2] } }); Object.assign(g.G.unexplained[u], { class: 'pinten' }); return g; },
		check: (B) => [[M(B).verdict === 'dovedit' && roles(B) === 'trăsătură:explicat' && M(B).unexplained[0].class === 'pinten', `${M(B).verdict}, ${roles(B)}, clasa ${M(B).unexplained[0].class}`], [B.events.every((e) => e.value !== null), 'duratele reale rămân']] },
	{ name: 'pinten · eticheta e doar a lui: o altă trăsătură pe capătul liber al aceleiași tije, neetichetată → incomplet (a2)', meter: '4/4', make: () => { const g = full44(); const u = g.ux({ contacts: [[2, 'liber']], touches: { stems: [2] } }); Object.assign(g.G.unexplained[u], { class: 'pinten' }); g.ux({ contacts: [[2, 'liber']], touches: { stems: [2] } }); return g; },
		check: (B) => incomplete(B, 0, 'dovedit', 'a2').concat([[roles(B) === 'trăsătură:explicat,trăsătură:blochează', roles(B)]]) },
	{ name: 'pinten · nu acoperă o lipsă: lipsă + doar pinteni → contradicție (lipsa expusă), nu tăcere', meter: '4/4', make: () => { const g = base(); g.q(2); g.h(4); const u = g.ux({ contacts: [[0, 'liber']], touches: { stems: [0] } }); Object.assign(g.G.unexplained[u], { class: 'pinten' }); return g; },
		check: (B) => [[M(B).verdict === 'contradicție' && M(B)['lipsă'] === '1' && roles(B) === 'trăsătură:explicat', `${M(B).verdict}, lipsă ${M(B)['lipsă']}, ${roles(B)}`]] },
	// ---- 2f′ · onestitatea măsurii când lipsește cerneală (a3, b2, b3, H6) — formele minciunilor P7#2, S6φ0, S5φ0, F1, F3, F7
	{ name: '2f′ · (a3) P7#2: o trăsătură neexplicată atinge capetele a DOUĂ evenimente, Σ = 4/4 exact → incomplet (a3), niciodată dovedit', meter: '4/4', make: () => { const g = full44(); g.ux({ touches: { heads: [0, 1] } }); return g; },
		check: (B) => incomplete(B, 0, 'dovedit', 'a3').concat([[roles(B) === 'trăsătură:blochează', roles(B)]]) },
	{ name: '2f′ · (a3) masă neexplicată pe un cap și pe tija altui eveniment → incomplet (a3)', meter: '4/4', make: () => { const g = full44(); g.ux({ kind: 'masă', touches: { heads: [0], stems: [1] } }); return g; },
		check: (B) => incomplete(B, 0, 'dovedit', 'a3') },
	{ name: '2f′ · (a3) nu e punte: element pe DOUĂ capete ale aceluiași acord (o tijă = un eveniment) → dovedit, listat', meter: '4/4', make: () => { const g = base(); g.note({ u: 2, heads: [{}, { du: 0.3 }] }); g.h(4); g.q(6); g.ux({ touches: { heads: [0, 1] } }); return g; },
		check: (B) => [[M(B).verdict === 'dovedit' && roles(B) === 'trăsătură:neexplicat', `${M(B).verdict} · ${roles(B)}`]] },
	{ name: '2f′ · (a3) puntea peste o bară blochează AMBELE măsuri ale evenimentelor ei', meter: '4/4', make: () => { const g = full44(); g.bar([0], 20); g.q(12); g.h(14); g.q(16); g.ux({ bars: [0, 2], crosses: [1], touches: { heads: [3, 4] } }); return g; },
		check: (B) => incomplete(B, 0, 'dovedit', 'a3').concat(incomplete(B, 1, 'dovedit', 'a3')) },
	{ name: '2f′ · (a3) tijele cu contactul scutit (grindă-ambiguă) nu fac punte → scutit, rezolvat-prin-ecuație, variabila decisă', meter: '4/4', make: () => { const g = p2b44(); g.ux({ contacts: [[2, 'liber'], [3, 'liber']], touches: { stems: [2, 3] } }); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && roles(B) === 'trăsătură:scutit', `${M(B).verdict} · ${roles(B)}`], [B.variables[0].value === 1, `variabila ${B.variables[0].value}`]] },
	{ name: '2f′ · (b2) S6φ0: notă pierdută (masă neexplicată), P2b ar umple golul → incomplet (b2); variabila NU e decisă de măsura nesigură', meter: '4/4', make: () => { const g = base(); g.q(2); g.h(4); const a = g.q(6, { altBeams: 1 }); g.p2b([a]); g.ux({ kind: 'masă' }); return g; },
		check: (B) => incomplete(B, 0, 'rezolvat-prin-ecuație', 'b2').concat([[B.variables[0].value === null && !B.variables[0].options.length, JSON.stringify(B.variables[0])]]) },
	{ name: '2f′ · (b2) control S6φ0 fără cerneala pierdută → rezolvat-prin-ecuație', meter: '4/4', make: () => { const g = base(); g.q(2); g.h(4); const a = g.q(6, { altBeams: 1 }); g.p2b([a]); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && B.variables[0].value === 0, `${M(B).verdict}, variabila ${B.variables[0].value}`]] },
	{ name: '2f′ · (b2) F3: punct pierdut (masă neexplicată), umplere-ambiguă aleasă de ecuație → incomplet (b2)', meter: '4/4', make: () => { const g = base(); g.h(2); g.note({ u: 6, heads: [{ altFill: true }] }); g.ux({ kind: 'masă' }); return g; },
		check: (B) => incomplete(B, 0, 'rezolvat-prin-ecuație', 'b2') },
	{ name: '2f′ · (b2) F7: alterația citită ca două evenimente false legate de grindă-ambiguă + trăsături neexplicate pe rânduri → incomplet (b2)', meter: '4/4', make: () => { const g = base(); g.q(2); const a = g.q(3, { altBeams: 1 }); g.q(4); const b = g.q(5, { altBeams: 1 }); g.q(6); g.p2b([a, b]); g.ux({ touches: { rows: [[0, 2]] } }); g.ux({ touches: { rows: [[0, 3]] } }); return g; },
		check: (B) => incomplete(B, 0, 'rezolvat-prin-ecuație', 'b2') },
	{ name: '2f′ · (b2) doar NEEXPLICAT declanșează: un element scutit lasă rezolvarea prin ecuație (și o constrângere comună)', meter: '4/4', make: () => { const g = p2b44(); g.ux({ contacts: [[2, 'liber']] }); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && roles(B) === 'trăsătură:scutit' && B.variables[0].value === 1, `${M(B).verdict} · ${roles(B)} · var ${B.variables[0].value}`]] },
	{ name: '2f′ · o măsură cu cerneală neexplicată nu decide variabila comună pentru alta: P2b peste o bară — singură ar fixa-o; cealaltă rămâne ambiguu', meter: '4/4', make: () => { const g = base(); g.bar([0], 20); g.q(2); g.h(4); const a = g.q(6, { altBeams: 1 }); g.h(12); g.e(13); const b = g.q(15, { altBeams: 1 }); g.q(17, { altBeams: 1 }); g.p2b([a, b]); g.ux({ kind: 'masă' }); return g; },
		check: (B) => incomplete(B, 0, 'rezolvat-prin-ecuație', 'b2').concat([[M(B, 1).verdict === 'ambiguu' && B.variables[0].value === null && B.variables[0].options.join() === '0,1', `măsura 2: ${M(B, 1).verdict} · var ${JSON.stringify(B.variables[0])}`]]) },
	{ name: '2f′ · control: aceeași pereche fără cerneala neexplicată → măsura 1 fixează variabila, măsura 2 e rezolvată prin cuplaj', meter: '4/4', make: () => { const g = base(); g.bar([0], 20); g.q(2); g.h(4); const a = g.q(6, { altBeams: 1 }); g.h(12); g.e(13); const b = g.q(15, { altBeams: 1 }); g.q(17, { altBeams: 1 }); g.p2b([a, b]); return g; },
		check: (B) => [[verdicts(B) === 'rezolvat-prin-ecuație,rezolvat-prin-ecuație' && B.variables[0].value === 0, `${verdicts(B)} · var ${B.variables[0].value}`]] },
	{ name: '2f′ · (b3) S5φ0: bara finală pierdută (trăsătură neexplicată pe rânduri), măsura deschisă cu Σ = T → incomplet (b3)', meter: '4/4', make: () => { const g = full44(); g.q(12); g.h(14); g.q(16); g.ux({ bars: [1, null], touches: { rows: [[0, 0], [0, 1], [0, 3]] } }); return g; },
		check: (B) => [[M(B, 0).verdict === 'dovedit', `măsura închisă: ${M(B, 0).verdict}`]].concat(incomplete(B, 1, 'dovedit', 'b3')) },
	{ name: '2f′ · (b3) control S5φ0 fără cerneala barei → măsura deschisă rămâne dovedit', meter: '4/4', make: () => { const g = full44(); g.q(12); g.h(14); g.q(16); return g; },
		check: (B) => [[verdicts(B) === 'dovedit,dovedit', verdicts(B)]] },
	{ name: '2f′ · (H6) F1: grindă pierdută + umplere-ambiguă în grupă — tupletul implicit 3:2 interzis → contradicție, excesul expus, semnalul tuplet-implicit-interzis', meter: '2/4', make: () => { const g = base(); g.q(2); const a = g.e(4), b = g.e(5), c = g.note({ u: 6, beams: 1, heads: [{ altFill: true }] }); g.group([a, b, c]); return g; },
		check: (B) => [[M(B).verdict === 'contradicție' && M(B).tupletForbidden === true && M(B).tupletForbiddenWhy === 'citiri-multiple', `${M(B).verdict}, interzis ${M(B).tupletForbidden} (${M(B).tupletForbiddenWhy})`],
			[M(B).signals.some((x) => x.kind === 'tuplet-implicit-interzis' && x.reason === 'citiri-multiple' && x.events.join() === '3' && x.stems.join() === '1,2,3'), JSON.stringify(M(B).signals)], [M(B).solution === undefined && B.events.every((e) => e.value === null), 'nicio durată reală']] },
	{ name: '2f′ · (H6) control: aceeași grupă, fiecare eveniment cu o singură citire → motivul e fără-dovadă-vizuală (D-L3 a revizuită), nu citiri-multiple', meter: '2/4', make: () => { const g = base(); g.q(2); const a = g.e(4), b = g.e(5), c = g.e(6); g.group([a, b, c]); return g; },
		check: (B) => [[M(B).verdict === 'contradicție' && M(B).tupletForbiddenWhy === 'fără-dovadă-vizuală' && tupOff(B).length === 1 && tupOff(B)[0].reason === 'fără-dovadă-vizuală', `${M(B).verdict} (${M(B).tupletForbiddenWhy}) ${JSON.stringify(tupOff(B))}`]] },
	// ---- L4-HONESTY: b2 și pe „ambiguu” (B2AMB) · b5 (ipoteză neevaluată) — formele minciunilor W-27 p1 m3 (VC) și F3 (corpus)
	{ name: 'L4-H · (b2) ambiguu cu un element neexplicat în măsură → incomplet (b2): opțiunile ecuației nu acoperă o cerneală necitită', meter: '5/4', make: () => { const g = base(); g.h(2); g.note({ u: 4, heads: [{ altFill: true }] }); g.note({ u: 6, heads: [{ altFill: true }] }); g.ux({ kind: 'masă' }); return g; },
		check: (B) => incomplete(B, 0, 'ambiguu', 'b2').concat([[roles(B) === 'masă:neexplicat', roles(B)]]) },
	// (b2) control: „L4-3 · D5 pe două capete, două soluții → ambiguu” — același ambiguu fără cerneala necitită
	{ name: 'L4-H · (b5) F3: ipoteza de punct neevaluată (altă cerneală necitită), măsura închisă cu Σ = T → incomplet (b5), nu dovedit', meter: '4/4', make: () => { const g = full44(); g.dot(0); g.ux({ kind: 'masă' }); return g; },
		check: (B) => [[neeval(B).length === 1 && neeval(B)[0].reason === 'cerneală-neexplicată' && B.variables.length === 0, JSON.stringify(neeval(B))], ...incomplete(B, 0, 'dovedit', 'b5'), [roles(B) === 'masă:neexplicat,masă:neexplicat', roles(B)]] },
	{ name: 'L4-H · (b5) control: aceeași cerneală necitită fără ipoteză → dovedit (elementul doar listat, 2f-c)', meter: '4/4', make: () => { const g = full44(); g.ux({ kind: 'masă' }); return g; },
		check: (B) => [[M(B).verdict === 'dovedit' && !M(B).rule && neeval(B).length === 0, `${M(B).verdict}/${M(B).rule}`], [roles(B) === 'masă:neexplicat', roles(B)]] },
	{ name: 'L4-H · (b5) control: ipoteza evaluată (nicio altă cerneală) și respinsă de ecuație → dovedit, fără semnal', meter: '4/4', make: () => { const g = full44(); g.dot(0); return g; },
		check: (B) => [[M(B).verdict === 'dovedit' && !M(B).rule && neeval(B).length === 0, `${M(B).verdict}/${M(B).rule} · ${JSON.stringify(neeval(B))}`]] },
	{ name: '2f′ · (H6) grupă cu o tijă numită de grindă-ambiguă → tupletul nu se combină cu variabila: interzis (citiri-multiple)', meter: '2/4', make: () => { const g = base(); g.q(2); const a = g.e(4), b = g.e(5), c = g.e(6, { altBeams: 2 }); g.group([a, b, c]); g.p2b([c]); return g; },
		check: (B) => [[M(B).verdict !== 'rezolvat-prin-tuplet-implicit' && (M(B).verdict !== 'contradicție' || M(B).tupletForbiddenWhy === 'citiri-multiple'), `${M(B).verdict} (${M(B).tupletForbiddenWhy})`]] },
	// ---- PAUZA DE MĂSURĂ (Stratul 3 → Stratul 4): blocul singur în măsură umple măsura — T, în orice metru cerut
	{ name: 'PM · bloc-agățat singur în măsură, 4/4 → dovedit, total 4; eveniment „pauză” fără tijă și fără capete; cerneala e explicată', meter: '4/4', make: () => { const g = base(); g.rest(5); return g; },
		check: (B) => { const e = B.events[0]; return [[M(B).verdict === 'dovedit' && M(B).total === '4', `${M(B).verdict}, total ${M(B).total}`], [B.events.length === 1 && e.kind === 'pauză' && e.stem === null && e.heads.length === 0 && e.symbol === 0 && e.duration === '4', JSON.stringify(e)], [roles(B) === 'masă:explicat', roles(B)]]; } },
	{ name: 'PM · bloc-agățat, 3/4 → dovedit, total 3 (nu 4: pauza de măsură nu e o „pauză întreagă” de 4 pătrimi)', meter: '3/4', make: () => { const g = base(); g.rest(5); return g; }, check: (B) => [[M(B).verdict === 'dovedit' && M(B).total === '3' && B.events[0].duration === '3', `${M(B).verdict}, total ${M(B).total}`]] },
	{ name: 'PM · bloc-agățat, 6/8 → dovedit, total 3', meter: '6/8', make: () => { const g = base(); g.rest(5); return g; }, check: (B) => [[M(B).verdict === 'dovedit' && M(B).total === '3', `${M(B).verdict}, total ${M(B).total}`]] },
	{ name: 'PM · bloc-agățat, 5/4 → dovedit, total 5', meter: '5/4', make: () => { const g = base(); g.rest(5); return g; }, check: (B) => [[M(B).verdict === 'dovedit' && M(B).total === '5', `${M(B).verdict}, total ${M(B).total}`]] },
	{ name: 'PM · bloc-agățat, 7/8 → dovedit, total 7/2', meter: '7/8', make: () => { const g = base(); g.rest(5); return g; }, check: (B) => [[M(B).verdict === 'dovedit' && M(B).total === '7/2', `${M(B).verdict}, total ${M(B).total}`]] },
	{ name: 'PM · fără metru cerut: pauza de măsură nu e martor al metrului → evenimentul n-are citire, măsura necitit', make: () => { const g = base(); g.rest(5); return g; },
		check: (B) => [[M(B).verdict === 'necitit', M(B).verdict], [B.events[0].kind === 'pauză' && B.events[0].duration === null && B.events[0].why.join() === 'pauză-de-măsură-fără-metru-cerut', JSON.stringify(B.events[0])]] },
	{ name: 'PM · bloc-așezat, 4/4: două citiri (2 = doimea-pauză, 4 = pauza de măsură scrisă așezat) → ecuația alege 4, rezolvat-prin-ecuație (niciodată dovedit)', meter: '4/4', make: () => { const g = base(); g.rest(5, { shape: 'bloc-așezat' }); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație', M(B).verdict], [B.events[0].kind === 'pauză' && B.events[0].value === '4' && (B.events[0].readings || []).map((r) => r.duration).join() === '2,4' && B.events[0].sources.includes('bloc-așezat'), JSON.stringify(B.events[0])]] },
	{ name: 'PM · bloc-așezat, 3/4: {2, 3} → ecuația alege 3', meter: '3/4', make: () => { const g = base(); g.rest(5, { shape: 'bloc-așezat' }); return g; }, check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && B.events[0].value === '3', `${M(B).verdict}, valoarea ${B.events[0].value}`]] },
	{ name: 'PM · bloc-așezat, 2/4: doimea-pauză și pauza de măsură sunt aceeași citire → dovedit, total 2', meter: '2/4', make: () => { const g = base(); g.rest(5, { shape: 'bloc-așezat' }); return g; }, check: (B) => [[M(B).verdict === 'dovedit' && M(B).total === '2', `${M(B).verdict}, total ${M(B).total}`]] },
	{ name: 'PM · Stratul 4 găsește și o notă în măsura pauzei (contractul se contrazice) → pauza n-are citire, măsura necitit', meter: '4/4', make: () => { const g = base(); g.q(2); g.rest(5); return g; },
		check: (B) => { const e = B.events.find((x) => x.kind === 'pauză'); return [[M(B).verdict === 'necitit', M(B).verdict], [!!e && e.duration === null && e.why.join() === 'pauză-de-măsură-cu-alte-evenimente', JSON.stringify(e)]]; } },
	{ name: 'PM · barele numite de Stratul 3 nu sunt ale măsurii în care Stratul 4 găsește blocul → necitit', meter: '4/4', make: () => { const g = base(); g.bar([0], 20); g.rest(15); return g; },
		check: (B) => { const e = B.events.find((x) => x.kind === 'pauză'); return [[B.measures[e.measure].verdict === 'necitit', B.measures[e.measure].verdict], [e.duration === null && e.why.join() === 'pauză-de-măsură-în-altă-măsură', JSON.stringify(e)], [B.measures.every((m) => m.verdict !== 'dovedit'), verdicts(B)]]; } },
	{ name: 'PM · o masă cât un cap (cap-posibil) atribuită aceleiași măsuri: b7 oprește afirmația', meter: '4/4', make: () => { const g = base(); g.rest(5); const u = g.ux({ kind: 'masă' }); g.G.unexplained[u].class = 'cap-posibil'; return g; }, check: (B) => incomplete(B, 0, 'dovedit', 'b7') },
	// ---- solverul generativ (G.synth): câștigătorul unic și detașat e afirmat, orice altceva e refuzat
	{ name: 'SYN · o optime redesenată aproape la fel de bine ca pătrime: singura citire cu Σ = T → rezolvat-prin-ecuație prin sinteză', meter: '4/4', make: () => { const g = base(); g.q(2); g.q(4); g.q(6); g.e(8); const q = { r: [[1, 0, 0], [1, 1, 2]] }; return g.synth({ 0: q, 1: q, 2: q, 3: { r: [[1, 1, 0], [1, 0, 0.5]] } }); },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && M(B).via === 'sinteză', `${M(B).verdict}, ${M(B).via}`], [B.events.map((e) => e.value).join() === '1,1,1,1', B.events.map((e) => e.value).join()]] },
	{ name: 'SYN · două citiri valide la același cost (punct pe prima ori pătrime la sfârșit) → refuz', meter: '4/4', make: () => { const g = base(); g.q(2); g.h(4); g.e(8); return g.synth({ 0: { r: [[1, 0, 0]], d: [0, 0.5] }, 1: { r: [[1, 0, 0]] }, 2: { r: [[1, 1, 0], [1, 0, 0.5]] } }); },
		check: (B) => [[M(B).via !== 'sinteză' && !['dovedit', 'rezolvat-prin-ecuație'].includes(M(B).verdict), `${M(B).verdict}, ${M(B).via}`]] },
	{ name: 'SYN · măsura se închide doar cu un semn necitit → refuz', meter: '4/4', make: () => { const g = base(); g.q(2); g.q(4); g.q(6); const u = g.ux({ kind: 'masă' }); const q = { r: [[1, 0, 0], [1, 1, 2]] }; return g.synth({ 0: q, 1: q, 2: q }, [[0, u, 0.5]]); },
		check: (B) => [[M(B).via !== 'sinteză' && !['dovedit', 'rezolvat-prin-ecuație'].includes(M(B).verdict), `${M(B).verdict}, ${M(B).via}`]] },
	{ name: 'SYN · o masă neexplicată cât un cap (cap-posibil) ține măsura: rezidualul nu e curat → refuz', meter: '4/4', make: () => { const g = base(); g.q(2); g.q(4); g.q(6); g.e(8); const u = g.ux({ kind: 'masă' }); g.G.unexplained[u].class = 'cap-posibil'; const q = { r: [[1, 0, 0], [1, 1, 2]] }; return g.synth({ 0: q, 1: q, 2: q, 3: { r: [[1, 1, 0], [1, 0, 0]] } }); },
		check: (B) => [[M(B).via !== 'sinteză' && !['dovedit', 'rezolvat-prin-ecuație'].includes(M(B).verdict), `${M(B).verdict}, ${M(B).via}`]] },
	{ name: 'SYN · umplerea redesenată: un acord cu o cavitate mică, citit gol, e plin (Σ = T) → rezolvat-prin-ecuație', meter: '4/4', make: () => { const g = base(); g.q(2); g.q(4); g.q(6); g.h(8); const q = { r: [[1, 0, 0], [1, 1, 2]] }; return g.synth({ 0: q, 1: q, 2: q, 3: { r: [[1, 0, 0]], f: [0.2, 0] } }); },
		check: (B) => [[M(B).via === 'sinteză' && B.events.map((e) => e.value).join() === '1,1,1,1', `${M(B).verdict}, ${B.events.map((e) => e.value)}`]] },
	{ name: 'SYN · nota candidată care închide măsura și explică cerneala ei → eveniment nou, rezolvat-prin-ecuație', meter: '4/4', make: () => { const g = base(); g.q(2); g.q(4); g.q(6); const u = g.ux({ kind: 'masă' }); g.G.unexplained[u].class = 'cap-posibil'; const q = { r: [[1, 0, 0], [1, 1, 2]] }; return g.synth({ 0: q, 1: q, 2: q }, [[0, u, 1]]).cand(8, [[1, 0, 1]], 4, [[0, u]]); },
		check: (B) => [[M(B).via === 'sinteză' && M(B).events.length === 4 && B.events[M(B).events[3]].stem === 3 && B.events[M(B).events[3]].value === '1', `${M(B).verdict}, ${JSON.stringify(M(B).events)}`]] },
	{ name: 'SYN · nota candidată de prisos (măsura e plină fără ea) nu schimbă citirea dovedită', meter: '4/4', make: () => { const g = full44(); return g.synth({ 0: { r: [[1, 0, 0]] }, 1: { r: [[1, 0, 0]] }, 2: { r: [[1, 0, 0]] } }).cand(8.5, [[1, 0, 1]], 4); },
		check: (B) => [[M(B).verdict === 'dovedit' && M(B).events.length === 4, `${M(B).verdict}, ${M(B).events.length}`]] },
	{ name: 'SYN · nota candidată în coloana altei note (cap de acord) nu se adună ca notă nouă → refuz', meter: '4/4', make: () => { const g = base(); g.q(2); g.q(4); g.q(6); const q = { r: [[1, 0, 0], [1, 1, 2]] }; return g.synth({ 0: q, 1: q, 2: q }).cand(6.3, [[1, 0, 0]], 4, [], [2]); },
		check: (B) => [[M(B).via !== 'sinteză', `${M(B).verdict}, ${M(B).via}`]] },
	{ name: 'SYN · anacruza și ultima măsură se completează (1 + 3 = T) → amândouă, prin sinteză', meter: '4/4', make: () => { const g = base(); g.bar([0], 20); g.bar([0], 30); g.bar([0], 31); g.cmp([0], [3, 4]); g.q(5); g.q(12); g.h(14); g.q(17); g.q(22); g.h(26); const q = { r: [[1, 0, 0]] }; return g.synth(Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [i, q]))); },
		check: (B) => [[verdicts(B) === 'rezolvat-prin-ecuație,dovedit,rezolvat-prin-ecuație', verdicts(B)]] },
	{ name: 'SYN · prima și ultima măsură care nu fac împreună T (1 + 2) → refuz', meter: '4/4', make: () => { const g = base(); g.bar([0], 20); g.bar([0], 30); g.bar([0], 31); g.cmp([0], [3, 4]); g.q(5); g.q(12); g.h(14); g.q(17); g.h(26); const q = { r: [[1, 0, 0]] }; return g.synth(Object.fromEntries([0, 1, 2, 3, 4].map((i) => [i, q]))); },
		check: (B) => [[!B.measures.some((x) => x.via === 'sinteză'), verdicts(B)]] },
	// ---- 2f′ · H5 citire-concurentă (Stratul 3 → Stratul 4): variabilă comună, niciodată dovedit
	{ name: 'H5 · F5: pauză de doime citită ca cap + tijă (bloc-așezat) + o pătrime cu umplere-ambiguă → două soluții → ambiguu, felul „nedecis”', meter: '4/4', make: () => { const g = base(); const s = g.q(2); g.note({ u: 5, heads: [{ altFill: true }] }); g.q(7); g.conc([s], { class: 'pauză', shape: 'bloc-așezat' }); return g; },
		check: (B) => { const v = B.variables.find((x) => x.kind === 'citire-concurentă'); return [[M(B).verdict === 'ambiguu' && M(B).solutions === '2', `${M(B).verdict}, soluții ${M(B).solutions}`], [!!v && v.value === null && v.options.join() === '0,1' && v.readings.join('|') === 'notă (cap + tijă: citirea dată)|pauză bloc-așezat: 2 pătrimi' && v.signal === 0, JSON.stringify(v)],
			[B.events[0].kind === 'nedecis' && B.events[0].symbol === 0 && B.events[0].options.join() === '1,2' && B.events[0].sources.includes('citire-concurentă'), JSON.stringify(B.events[0])], [B.events[1].kind === 'notă' && B.events[1].symbol === null, 'celelalte evenimente: note']]; } },
	{ name: 'H5 · pauza concurentă aleasă de ecuație → rezolvat-prin-ecuație (niciodată dovedit), evenimentul e „pauză”, valoarea 2', meter: '4/4', make: () => { const g = base(); const s = g.q(2); g.q(5); g.q(7); g.conc([s], { class: 'pauză', shape: 'bloc-așezat' }); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && M(B).readings === '2', `${M(B).verdict}, citiri ${M(B).readings}`], [B.events[0].kind === 'pauză' && B.events[0].symbol === 0 && B.events[0].value === '2' && B.variables[0].value === 1, JSON.stringify(B.events[0])], [JSON.stringify(M(B).eliminated) === '[{"event":0,"durations":["1"]},{"var":0,"values":[0]}]', JSON.stringify(M(B).eliminated)]] },
	{ name: 'H5 · citirea dată aleasă de ecuație (pauză cârlig ×1 = 1/2 respinsă) → notă, symbol null, rezolvat-prin-ecuație', meter: '4/4', make: () => { const g = base(); const s = g.q(2); g.h(4); g.q(8); g.conc([s], { class: 'pauză', shape: 'cârlig', hooks: 1 }); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && B.variables[0].value === 0, `${M(B).verdict}, var ${B.variables[0].value}`], [B.events[0].kind === 'notă' && B.events[0].symbol === null && B.events[0].value === '1', JSON.stringify(B.events[0])], [B.variables[0].readings[1] === 'pauză cârlig ×1: 1/2 pătrimi', B.variables[0].readings[1]]] },
	{ name: 'H5 · pauză concurentă de ACEEAȘI durată (zigzag ↔ pătrime) → ambiguu: nota și pauza nu se deosebesc prin ecuație', meter: '4/4', make: () => { const g = base(); const s = g.q(2); g.h(4); g.q(8); g.conc([s], { class: 'pauză', shape: 'zigzag' }); return g; },
		check: (B) => [[M(B).verdict === 'ambiguu' && B.events[0].kind === 'nedecis', `${M(B).verdict}, ${B.events[0].kind}`]] },
	{ name: 'H5 · F7: alterația citită ca DOUĂ evenimente → o singură variabilă „alterație” pe ambele tije; valoarea 1 = niciun eveniment (durata 0)', meter: '4/4', make: () => { const g = base(); const a = g.q(1), b = g.q(1.5); g.q(2); g.q(4); g.q(6); g.q(8); g.conc([a, b], { class: 'alterație' }); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && B.variables.length === 1 && B.variables[0].value === 1 && B.variables[0].stems.join() === '0,1', `${M(B).verdict} · ${JSON.stringify(B.variables)}`], [B.events[0].kind === 'nimic' && B.events[1].kind === 'nimic' && B.events[0].value === '0' && B.events[1].value === '0' && B.events[0].symbol === 0, JSON.stringify(B.events.slice(0, 2).map((e) => [e.kind, e.value, e.symbol]))]] },
	{ name: 'b10 · nota-ipoteză („necitit”) cerută de Δ → notă, rezolvat-prin-ecuație (niciodată dovedit)', meter: '4/4', make: () => { const g = base(); const s = g.q(2); g.q(4); g.q(6); g.q(8); g.conc([s], { class: 'necitit' }); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && B.variables[0].value === 0 && B.events[0].kind === 'notă', `${M(B).verdict}, var ${B.variables[0].value}`]] },
	{ name: 'b10 · nota-ipoteză respinsă de Δ → cerneala rămâne o tijă necitită: incomplet (b10)', meter: '4/4', make: () => { const g = base(); const s = g.q(1); g.q(2); g.q(4); g.q(6); g.q(8); g.conc([s], { class: 'necitit' }); return g; },
		check: (B) => incomplete(B, 0, 'rezolvat-prin-ecuație', 'b10') },
	{ name: 'b10 · nota mică („ornament”) respinsă ca durată → ornament cu durata 0, rezolvat-prin-ecuație', meter: '4/4', make: () => { const g = base(); const s = g.q(1); g.q(2); g.q(4); g.q(6); g.q(8); g.conc([s], { class: 'ornament' }); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && B.variables[0].value === 1 && B.events[0].kind === 'nimic', `${M(B).verdict}, ${B.events[0].kind}`]] },
	{ name: 'b10 · fără metru, nota-ipoteză nu se afirmă', meter: null, make: () => { const g = base(); const s = g.q(2); g.q(4); g.q(6); g.q(8); g.conc([s], { class: 'necitit' }); return g; },
		check: (B) => [[!['dovedit', 'consistent', 'rezolvat-prin-ecuație'].includes(M(B).verdict), M(B).verdict]] },
	{ name: 'H5 · cu cerneală neexplicată în măsură → incomplet (b2), felul „nedecis” (variabila nu e decisă de o măsură nesigură)', meter: '4/4', make: () => { const g = base(); const s = g.q(2); g.q(5); g.q(7); g.conc([s], { class: 'pauză', shape: 'bloc-așezat' }); g.ux({ kind: 'masă' }); return g; },
		check: (B) => incomplete(B, 0, 'rezolvat-prin-ecuație', 'b2').concat([[B.events[0].kind === 'nedecis' && B.variables[0].value === null, `${B.events[0].kind}, var ${B.variables[0].value}`]]) },
	{ name: 'H5 · acord contradictoriu NU e „reparat” de pauza concurentă → necitit', meter: '4/4', make: () => { const g = base(); const s = g.note({ u: 3, heads: [{ hollow: true }, {}] }); g.h(6); g.conc([s], { class: 'pauză', shape: 'bloc-așezat' }); return g; },
		check: (B) => [[M(B).verdict === 'necitit' && B.events[0].why.includes('acord-contradictoriu'), `${M(B).verdict}, ${B.events[0].why}`]] },
	// ---- (M3) granițele compuse, coloanele, portativ-ambiguu
	{ name: 'M3 · control: fără granița compusă, intervalul dintre barele unei bare finale duble e o măsură goală', meter: '4/4', make: () => { const g = full44(); g.bar([0], 10.5); return g; },
		check: (B) => [[verdicts(B) === 'dovedit,gol', `verdicte ${verdicts(B)}`]] },
	{ name: 'M3 · bara finală dublă = o graniță compusă → nicio măsură goală între barele ei', meter: '4/4', make: () => { const g = full44(); g.bar([0], 10.5); g.cmp([0], [1, 2]); return g; },
		check: (B) => [[verdicts(B) === 'dovedit' && M(B).bars.join() === '0,1', `verdicte ${verdicts(B)}, barele ${B.measures.map((m) => m.bars.join('-'))}`]] },
	{ name: 'M3 · bară dublă la mijloc: măsura următoare pornește de la ULTIMA bară a graniței, fără măsură goală', meter: '4/4', make: () => { const g = full44(); g.bar([0], 10.5); g.bar([0], 20); g.q(12); g.h(14); g.q(16); g.cmp([0], [1, 2]); return g; },
		check: (B) => [[verdicts(B) === 'dovedit,dovedit', `verdicte ${verdicts(B)}`], [B.measures.map((m) => m.bars.join('-')).join() === '0-1,2-3', `barele ${B.measures.map((m) => m.bars.join('-'))}`]] },
	{ name: 'M3 · paranteză lipită de bara inițială pe două portative (graniță compusă) + coloană prin cerneală → egale', meter: '4/4', make: () => { const g = new GB().staff(0).staff(1); g.bar([0, 1], 0); g.bar([0, 1], 0.5); g.bar([0, 1], 10); g.q(2); g.h(4); g.q(7); g.h(2, { staff: 1 }); g.h(6, { staff: 1 }); g.cmp([0, 1], [0, 1]); g.grp([0, 1], [0, 1, 2]); g.col([[0, 1, 2], [1, 1, 2]]); return g; },
		check: (B) => [[verdicts(B) === 'dovedit,dovedit', `verdicte ${verdicts(B)}`], [B.columns.length === 1 && B.columns[0].check === 'egale' && B.columns[0].alignment === 'cerneală' && B.columns[0].measures.join() === '0,1' && B.columns[0].common.join() === '4', JSON.stringify(B.columns)], [B.measures.every((m) => m.column === 0 && !nealiniate(m).length), 'coloana pe măsuri, fără alarmă']] },
	{ name: 'M3 · eveniment între barele unei granițe compuse → intervalul rămâne măsură, conținut-în-graniță-compusă', meter: '4/4', make: () => { const g = full44(); g.bar([0], 10.5); g.q(10.2); g.cmp([0], [1, 2]); return g; },
		check: (B) => { const m = B.measures.find((x) => x.bars.join() === '1,2'); return [[!!m, `barele ${B.measures.map((x) => x.bars.join('-'))}`], [!!m && m.signals.some((s) => s.kind === 'conținut-în-graniță-compusă' && s.compound === 0 && s.events.length === 1), m ? JSON.stringify(m.signals) : '–']]; } },
	{ name: 'M3 · coloană prin cerneală, totaluri egale → egale, fără portative-nealiniate', meter: '4/4', make: () => piano(['q', 'h', 'q'], ['h', 'h']).g,
		check: (B) => [[B.columns[0].check === 'egale' && B.columns[0].alignment === 'cerneală' && B.columns[0].proof.join() === 'cerneală,cerneală', JSON.stringify(B.columns[0])], [B.measures.every((m) => !nealiniate(m).length), 'fără alarmă']] },
	{ name: 'M3 · coloană prin cerneală, conflict de durată → diferite + UN semnal portative-nealiniate (cerneală) pe fiecare măsură', meter: '4/4', make: () => piano(['q', 'h', 'q'], ['h', 'q']).g,
		check: (B) => [[B.columns[0].check === 'diferite' && B.columns[0].totals.map((t) => t.join('|')).join() === '4,3', JSON.stringify(B.columns[0])], [B.measures.every((m) => nealiniate(m).length === 1 && nealiniate(m)[0].column === 0 && nealiniate(m)[0].alignment === 'cerneală'), JSON.stringify(B.measures.map(nealiniate))]] },
	{ name: 'M3 · coloană aliniată prin ORDINE, totaluri egale → egale, proveniența „aliniere-prin-ordine” păstrată', meter: '4/4', make: () => families(['q', 'h', 'q'], ['h', 'h']),
		check: (B) => [[B.columns[0].check === 'egale' && B.columns[0].alignment === 'aliniere-prin-ordine' && B.columns[0].proof.join() === 'cerneală,aliniere-prin-ordine' && B.columns[0].between[0] === 0 && B.columns[0].between[1] === null, JSON.stringify(B.columns[0])], [B.columns[0].bars.map((b) => b.join('-')).join() === '0-1,0-2' && B.measures.every((m) => m.column === 0 && !nealiniate(m).length), 'barele proprii ale fiecărui portativ, fără alarmă']] },
	{ name: 'M3 · coloană aliniată prin ORDINE, conflict de durată → diferite + portative-nealiniate cu proveniența ordine', meter: '4/4', make: () => families(['q', 'h', 'q'], ['h', 'q']),
		check: (B) => [[B.columns[0].check === 'diferite', JSON.stringify(B.columns[0])], [B.measures.every((m) => nealiniate(m).length === 1 && nealiniate(m)[0].alignment === 'aliniere-prin-ordine' && /ORDINE/.test(nealiniate(m)[0].note)), JSON.stringify(B.measures.map(nealiniate))]] },
	{ name: 'M3 · fără metru: coloana compară totalurile posibile (aliniere-prin-ordine, 4 vs 3 → diferite)', make: () => families(['q', 'h', 'q'], ['h', 'q']),
		check: (B) => [[B.measures.every((m) => m.verdict === 'nedeterminat') && B.columns[0].check === 'diferite', `${verdicts(B)} · ${JSON.stringify(B.columns[0])}`]] },
	{ name: 'M3 · coloană cu o măsură incompletă (2f) → nedecis, măsura scoasă explicit, fără alarmă', meter: '4/4', make: () => { const { g, sb } = piano(['q', 'h', 'q'], ['h', 'q']); g.ux({ staff: 1, contacts: [[sb[1], 'liber']] }); return g; },
		check: (B) => [[B.columns[0].check === 'nedecis' && B.columns[0].excluded[1] === 'incomplet' && B.columns[0].totals[1] === null, JSON.stringify(B.columns[0])], [B.measures.every((m) => !nealiniate(m).length), 'fără alarmă: totalul măsurii incomplete nu e citit']] },
	{ name: 'M3 · portativ-ambiguu rezolvat spre A: variabilă, oaspete în măsura lui B, niciodată „dovedit”', meter: '4/4', make: () => { const { g, sa } = piano(['q', 'h', 'q'], ['h', 'h']); g.amb(sa[2]); return g; },
		check: (B) => { const v = B.variables.find((x) => x.kind === 'portativ-ambiguu'), e = v && B.events[v.events[0]]; return [[!!v && v.value === 0 && v.readings.join() === 'portativul 0,portativul 1' && v.staves.join() === '0,1', JSON.stringify(B.variables)], [M(B, 0).verdict === 'rezolvat-prin-ecuație' && M(B, 1).verdict === 'rezolvat-prin-ecuație', `verdicte ${verdicts(B)}`], [!!e && e.membership && e.membership.measures.join() === '0,1' && e.duration === '1' && e.value === '1' && (M(B, 1).guests || []).join() === String(e.id), JSON.stringify(e)], [M(B, 0).solution.total === '4' && M(B, 1).solution.total === '4' && !M(B, 1).solution.events.some((x) => x.event === e.id), `${JSON.stringify(M(B, 0).solution)} | ${JSON.stringify(M(B, 1).solution)}`], [B.measures.every((m) => m.signals.some((s) => s.kind === 'portativ-ambiguu')) && B.columns[0].check === 'egale', 'semnalul pe ambele măsuri, coloana egală']]; } },
	{ name: 'M3 · portativ-ambiguu rezolvat spre B: evenimentul numără în măsura lui B (oaspete), durata scrisă o dată', meter: '4/4', make: () => { const { g, sa } = piano(['h', 'h', 'q'], ['h', 'q']); g.amb(sa[2]); return g; },
		check: (B) => { const v = B.variables.find((x) => x.kind === 'portativ-ambiguu'), e = v && B.events[v.events[0]]; return [[!!v && v.value === 1, JSON.stringify(B.variables)], [M(B, 0).solution.total === '4' && !M(B, 0).solution.events.some((x) => x.event === e.id) && M(B, 1).solution.total === '4' && M(B, 1).solution.events.some((x) => x.event === e.id && x.guest === true), `${JSON.stringify(M(B, 0).solution)} | ${JSON.stringify(M(B, 1).solution)}`], [e.value === '1' && M(B, 0).eliminated.some((x) => x.var === v.id), JSON.stringify(e)], [M(B, 0).verdict !== 'dovedit' && M(B, 1).verdict !== 'dovedit' && B.columns[0].check === 'egale', `verdicte ${verdicts(B)}`]]; } },
	{ name: 'M3 · portativ-ambiguu + grindă-ambiguă pe aceeași tijă, oaspete pe B: ambele variabile în măsura lui B, ecuațiile le decid', meter: '4/4', make: () => { const g = new GB().staff(0).staff(1); g.bar([0, 1], 0); g.bar([0, 1], 10); g.h(1); g.h(3); const x = g.q(5, { altBeams: 1 }); g.h(1, { staff: 1 }); g.q(3, { staff: 1 }); g.col([[0, 0, 1], [1, 0, 1]]); g.p2b([x]); g.amb(x); return g; },
		check: (B) => { const vb = B.variables.find((v) => v.kind === 'grindă-ambiguă'), vm = B.variables.find((v) => v.kind === 'portativ-ambiguu'); return [[!!vb && !!vm && vm.value === 1 && vb.value === 0, JSON.stringify(B.variables)], [vb.measures.join() === '0,1' && M(B, 1).vars.join() === [vb.id, vm.id].sort().join(), `var grindă pe măsurile ${vb.measures}, măsura 1 vars ${M(B, 1).vars}`], [M(B, 1).solution && M(B, 1).solution.total === '4' && M(B, 0).solution && M(B, 0).solution.total === '4', `${JSON.stringify(M(B, 0).solution)} | ${JSON.stringify(M(B, 1).solution)}`]]; } },
	{ name: 'M3 · portativ-ambiguu fără metru: totalurile ambelor citiri pe ambele portative, nimic ales', make: () => { const { g, sa } = piano(['q', 'h', 'q'], ['h', 'h']); g.amb(sa[2]); return g; },
		check: (B) => [[B.meter.source !== 'cerere' && B.measures.every((m) => m.verdict !== 'dovedit'), `${verdicts(B)} · ${JSON.stringify(B.meter)}`], [M(B, 0).totals.join() === '3,4' && M(B, 1).totals.join() === '4,5', `${M(B, 0).totals} | ${M(B, 1).totals}`]] },
	{ name: 'M3 · portativ-ambiguu fără măsura lui B (nicio coloană): variabila rămâne, măsura lui A nu e „dovedit”', meter: '4/4', make: () => { const { g, sa } = piano(['q', 'h', 'q'], ['h', 'h'], false); g.amb(sa[2]); return g; },
		check: (B) => { const v = B.variables.find((x) => x.kind === 'portativ-ambiguu'), e = v && B.events[v.events[0]]; return [[!!v && v.measures.join() === '0' && e.membership.measures[1] === null, JSON.stringify(e && e.membership)], [M(B, 0).verdict === 'rezolvat-prin-ecuație' && e.value === '1', `${M(B, 0).verdict}, valoare ${e && e.value}`]]; } },
	{ name: 'bară fără poziție pe portativ → portativ-nedelimitat (nu se ghicește unde e)', meter: '4/4', make: () => { const g = base(); g.G.barlines[1].u['0'] = null; g.q(2); return g; },
		check: (B) => [[B.measures.length === 0 && B.signals.some((s) => s.kind === 'portativ-nedelimitat'), `${B.measures.length} măsuri, ${B.signals.map((s) => s.kind)}`], [B.events[0].measure === null, 'evenimentul fără măsură']] },
	// ---- (Valul 1) steag-ambiguu / punct-ambiguu: ipoteze ale Stratului 3, decise de ecuație — niciodată „dovedit” tăcut
	{ name: 'V1 · steag cerut de ecuație (7/8): pătrimea devine optime → rezolvat-prin-ecuație, cerneala steagului explicat', meter: '7/8', make: () => { const g = full44(); g.flag(0); return g; },
		check: (B) => { const v = hv(B, 'steag-ambiguu', 0); return [[M(B).verdict === 'rezolvat-prin-ecuație', `verdict ${M(B).verdict}`], [B.events[0].value === '1/2' && B.events[0].flags === 1 && B.events[0].vars.join() === String(v && v.id), `valoarea ${B.events[0].value}, steaguri ${B.events[0].flags}, vars ${B.events[0].vars}`],
			[!!v && v.value === 1 && v.readings.join() === 'fără steag,1 steag' && v.measures.join() === '0', JSON.stringify(B.variables)], [roles(B) === 'trăsătură:explicat' && uvars(B).join() === String(v && v.id), `${roles(B)} · var ${uvars(B)}`], [!neeval(B).length, 'ipoteza evaluată']]; } },
	{ name: 'V1 · steag respins (4/4): Σ fără steag = T, dar cerneala lui pe capătul liber rămâne necitită → incomplet (a2), variabila nehotărâtă', meter: '4/4', make: () => { const g = full44(); g.flag(0); return g; },
		check: (B) => { const v = hv(B, 'steag-ambiguu', 0); return [...incomplete(B, 0, 'dovedit', 'a2'), [!!v && v.value === null, JSON.stringify(B.variables)], [roles(B) === 'trăsătură:blochează' && uvars(B).join() === String(v && v.id), `${roles(B)} · var ${uvars(B)}`]]; } },
	{ name: 'V1 · steag cu 2 niveluri (13/16) → șaisprezecime', meter: '13/16', make: () => { const g = full44(); g.flag(0, 2); return g; },
		check: (B) => { const v = hv(B, 'steag-ambiguu', 0); return [[M(B).verdict === 'rezolvat-prin-ecuație' && B.events[0].value === '1/4' && B.events[0].flags === 2, `${M(B).verdict}, valoarea ${B.events[0].value}`], [!!v && v.value === 1 && v.readings[1] === '2 steaguri', JSON.stringify(v)]]; } },
	{ name: 'V1 · steag desenat în tijă (cârlig, fără cerneală separată), 7/8 → optime, nimic de explicat', meter: '7/8', make: () => { const g = full44(); g.flag(0, 1, { ink: false }); return g; },
		check: (B) => [[M(B).verdict === 'rezolvat-prin-ecuație' && B.events[0].value === '1/2' && M(B).unexplained.length === 0, `${M(B).verdict}, valoarea ${B.events[0].value}, ${M(B).unexplained.length} elemente`]] },
	{ name: 'V1 · punct cerut de ecuație (9/8): pătrimea cu punct = 3/2 → rezolvat-prin-ecuație, masa explicat', meter: '9/8', make: () => { const g = full44(); g.dot(0); return g; },
		check: (B) => { const v = hv(B, 'punct-ambiguu', 0); return [[M(B).verdict === 'rezolvat-prin-ecuație' && B.events[0].value === '3/2' && B.events[0].dots === 1 && !B.events[0].flags, `${M(B).verdict}, valoarea ${B.events[0].value}, puncte ${B.events[0].dots}`], [!!v && v.value === 1 && v.readings.join() === 'fără punct,1 punct', JSON.stringify(v)], [roles(B) === 'masă:explicat' && uvars(B).join() === String(v && v.id), `${roles(B)} · var ${uvars(B)}`]]; } },
	{ name: 'V1 · punct respins (4/4): măsura revine la verdictul fără ipoteză (dovedit), masa izolată rămâne neexplicat', meter: '4/4', make: () => { const g = full44(); g.dot(0); return g; },
		check: (B) => { const v = hv(B, 'punct-ambiguu', 0); return [[M(B).verdict === 'dovedit' && B.events[0].value === '1', `${M(B).verdict}, valoarea ${B.events[0].value}`], [!!v && v.value === 0, JSON.stringify(v)], [roles(B) === 'masă:neexplicat', roles(B)]]; } },
	{ name: 'V1 · dublu punct pe doime (11/8) → 7/2', meter: '11/8', make: () => { const g = full44(); g.dot(1, 2); return g; },
		check: (B) => { const v = hv(B, 'punct-ambiguu', 1); return [[M(B).verdict === 'rezolvat-prin-ecuație' && B.events[1].value === '7/2' && B.events[1].dots === 2, `${M(B).verdict}, valoarea ${B.events[1].value}`], [!!v && v.value === 1 && v.readings[1] === '2 puncte', JSON.stringify(v)]]; } },
	{ name: 'V1 · câte un punct pe fiecare optime legată (17/16) → ambiguu: exact unul, nehotărât; cerneala scutit', meter: '17/16', make: () => { const g = full44(); g.dot(2); g.dot(3); return g; },
		check: (B) => { const a = hv(B, 'punct-ambiguu', 2), b = hv(B, 'punct-ambiguu', 3); return [[M(B).verdict === 'ambiguu' && !M(B).tupletForbidden, `${M(B).verdict}`], [!!a && !!b && a.value === null && b.value === null, JSON.stringify(B.variables)], [roles(B) === 'masă:scutit,masă:scutit', roles(B)], [B.events[2].options.join() === '1/2,3/4' && B.events[2].value === null, `opțiuni ${B.events[2].options}`]]; } },
	{ name: 'V1 · un steag și un punct care se compensează (4/4) → ambiguu, ambele nehotărâte', meter: '4/4', make: () => { const g = base(); g.q(2); g.h(4); g.q(7); g.flag(0); g.dot(2); return g; },
		check: (B) => { const f = hv(B, 'steag-ambiguu', 0), d = hv(B, 'punct-ambiguu', 2); return [[M(B).verdict === 'ambiguu', `${M(B).verdict}`], [!!f && !!d && f.value === null && d.value === null, JSON.stringify(B.variables)], [roles(B) === 'trăsătură:scutit,masă:scutit', roles(B)]]; } },
	{ name: 'V1 · (H6) un punct ipotetic într-o grupă cu exces: tupletul implicit nu se combină cu ipoteza (citiri-multiple)', meter: '2/4', make: () => { const g = base(); g.q(2); const a = g.e(4), b = g.e(5), c = g.e(6); g.group([a, b, c]); g.dot(c); return g; },
		check: (B) => { const v = hv(B, 'punct-ambiguu', 3); return [[M(B).verdict !== 'rezolvat-prin-tuplet-implicit' && M(B).tupletForbidden === true, `${M(B).verdict}${M(B).rule ? '/' + M(B).rule : ''}, interzis ${M(B).tupletForbidden} (${M(B).tupletForbiddenWhy})`], [!!v && v.value === null, JSON.stringify(v)], [B.events.every((e) => e.value === null), 'nicio durată reală']]; } },
	{ name: 'V1 · (H2) altă cerneală necitită în măsură → ipoteza neevaluată (ipoteză-neevaluată), măsura exact ca fără semnal: excesul + steagul liber → incomplet (a2)', meter: '7/8', make: () => { const g = full44(); g.flag(0); g.ux({ kind: 'masă' }); return g; },
		check: (B) => [[B.variables.length === 0 && neeval(B).length === 1 && neeval(B)[0].reason === 'cerneală-neexplicată' && neeval(B)[0].hypothesis === 'steag-ambiguu' && neeval(B)[0].stems.join() === '0', JSON.stringify(neeval(B))], ...incomplete(B, 0, 'contradicție', 'a2'),
			[roles(B) === 'trăsătură:blochează,masă:neexplicat' && uvars(B).every((x) => x === null), `${roles(B)} · var ${uvars(B)}`], [!B.events[0].flags && !(B.events[0].vars || []).length, 'evenimentul fără ipoteză']] },
	{ name: 'V1 · (H2) punct cerut + altă cerneală necitită → neevaluat; lipsa expusă → incomplet (b)', meter: '9/8', make: () => { const g = full44(); g.dot(0); g.ux({ kind: 'masă' }); return g; },
		check: (B) => [[B.variables.length === 0 && neeval(B).length === 1 && neeval(B)[0].reason === 'cerneală-neexplicată', JSON.stringify(neeval(B))], ...incomplete(B, 0, 'contradicție', 'b'), [roles(B) === 'masă:neexplicat,masă:neexplicat', roles(B)]] },
	{ name: 'V1 · steagul lung atinge capul propriei tije: rămâne ipoteza de steag a tijei', meter: '7/8', make: () => { const g = full44(); g.flag(0); g.G.unexplained[0].touches.heads = [0]; return g; },
		check: (B) => [[B.variables.length === 1 && neeval(B).length === 0, `${B.variables.length} variabile, ${neeval(B).length} neevaluate`]] },
	{ name: 'V1 · măsura deschisă (anacruza): ipoteza neevaluată (măsură-deschisă), cerneala steagului blochează (a2)', meter: '4/4', make: () => { const g = new GB().staff(0); g.bar([0], 10); g.bar([0], 20); g.q(4); g.q(6); g.flag(1, 1, { bars: [null, 0] }); g.q(12); g.h(14); g.q(17); return g; },
		check: (B) => [[B.variables.length === 0 && neeval(B, 0).length === 1 && neeval(B, 0)[0].reason === 'măsură-deschisă', JSON.stringify(neeval(B, 0))], ...incomplete(B, 0, 'parțială', 'a2'), [M(B, 1).verdict === 'dovedit', `m.1 ${M(B, 1).verdict}`]] },
	{ name: 'V1 · fără metru: măsura cu ipoteză nu e martor al metrului din consistență; ecuația ei decide punctul', make: () => { const g = base(); g.bar([0], 20); g.bar([0], 30); g.q(2); g.h(4); g.q(7); g.q(12); g.q(14); g.h(17); const d = g.h(22); g.q(27); g.dot(d, 1, { bars: [2, 3] }); return g; },
		check: (B) => { const v = hv(B, 'punct-ambiguu', 6); return [[B.meter.source === 'consistență' && B.meter.T === '4' && JSON.stringify(B.meter.measures) === '[0,1]', JSON.stringify(B.meter)], [verdicts(B) === 'consistent,consistent,rezolvat-prin-ecuație', `verdicte ${verdicts(B)}`], [!!v && v.value === 1 && B.events[6].value === '3', JSON.stringify(v)]]; } },
];
// cererile greșite: refuz explicit, nimic completat
const BAD = [
	{ name: 'legătură cap → tijă nesimetrică', meter: '4/4', make: () => { const g = base(); g.q(2); g.G.heads[0].stems = []; return g; }, want: /nu numește/ },
	{ name: 'tijă pe un portativ inexistent', meter: '4/4', make: () => { const g = base(); g.q(2, { staff: 7 }); return g; }, want: /portativul 7 nu există/ },
	{ name: 'cheie lipsă (stems[0].u)', meter: '4/4', make: () => { const g = base(); g.q(2); delete g.G.stems[0].u; return g; }, want: /lipsește stems\[0\]\.u/ },
	{ name: 'metru „4/0”', meter: '4/0', make: base, want: /meter/ },
	{ name: 'metru „patru”', meter: 'patru', make: base, want: /meter/ },
	{ name: 'metru numeric', meter: 4, make: base, want: /meter/ },
	{ name: 'grindă-ambiguă numește o tijă inexistentă', meter: '4/4', make: () => { const g = base(); const a = g.q(2, { altBeams: 1 }); g.p2b([a, 9]); return g; }, want: /grindă-ambiguă numește tija 9, care nu există/ },
	{ name: 'grindă-ambiguă numește o tijă fără alternative', meter: '4/4', make: () => { const g = base(); const a = g.q(2, { altBeams: 1 }), b = g.q(4); g.p2b([a, b]); return g; }, want: /nu are alternatives\[\]\.beamCount/ },
	{ name: 'tuplet cu p = 0', meter: '4/4', make: () => { const g = base(); const a = g.e(2), b = g.e(3); g.tuplet([a, b], 0, 2); return g; }, want: /strict pozitivi/ },
	{ name: 'tuplet pe o tijă inexistentă', meter: '4/4', make: () => { const g = base(); g.e(2); g.tuplet([9], 3, 2); return g; }, want: /tija 9 nu există/ },
	{ name: '2f · cheia G.unexplained lipsă (nu înseamnă „nimic neexplicat”)', meter: '4/4', make: () => { const g = base(); g.q(2); delete g.G.unexplained; return g; }, want: /lipsește G\.unexplained/ },
	{ name: '2f · cheia G.residual lipsă', meter: '4/4', make: () => { const g = base(); g.q(2); delete g.G.residual; return g; }, want: /lipsește G\.residual/ },
	{ name: '2f · contact pe tijă cu loc necunoscut', meter: '4/4', make: () => { const g = base(); g.q(2); g.ux({ contacts: [[0, 'mijloc']] }); return g; }, want: /stemContacts\[0\]\.at/ },
	{ name: '2f · contact pe o tijă inexistentă', meter: '4/4', make: () => { const g = base(); g.q(2); g.ux({ contacts: [[9, 'liber']] }); return g; }, want: /tija 9 nu există/ },
	{ name: '2f · residual cu o clasă necunoscută', meter: '4/4', make: () => { const g = base(); g.q(2); g.rz('poate'); return g; }, want: /class/ },
	{ name: '2f · măsura unui element cu o singură bară', meter: '4/4', make: () => { const g = base(); g.q(2); g.ux({ bars: [0] }); return g; }, want: /două elemente/ },
	{ name: 'linie suplimentară · clasă necunoscută pe o trăsătură', meter: '4/4', make: () => { const g = base(); g.q(2); const u = g.ux(); Object.assign(g.G.unexplained[u], { class: 'linie', ledgerHeads: [0] }); return g; }, want: /class trebuie să fie "linie-suplimentară"/ },
	{ name: 'linie suplimentară · pe o masă', meter: '4/4', make: () => { const g = base(); g.q(2); const u = g.ux({ kind: 'masă' }); Object.assign(g.G.unexplained[u], { class: 'linie-suplimentară', ledgerHeads: [0] }); return g; }, want: /doar o trăsătură poate fi linie suplimentară/ },
	{ name: 'linie suplimentară · fără capetele servite', meter: '4/4', make: () => { const g = base(); g.q(2); const u = g.ux(); Object.assign(g.G.unexplained[u], { class: 'linie-suplimentară' }); return g; }, want: /ledgerHeads/ },
	{ name: 'linie suplimentară · capetele servite goale', meter: '4/4', make: () => { const g = base(); g.q(2); const u = g.ux(); Object.assign(g.G.unexplained[u], { class: 'linie-suplimentară', ledgerHeads: [] }); return g; }, want: /servește cel puțin un cap/ },
	{ name: 'linie suplimentară · un cap servit inexistent', meter: '4/4', make: () => { const g = base(); g.q(2); const u = g.ux(); Object.assign(g.G.unexplained[u], { class: 'linie-suplimentară', ledgerHeads: [9] }); return g; }, want: /capul 9 nu există/ },
	{ name: 'linie suplimentară · ledgerHeads fără clasă', meter: '4/4', make: () => { const g = base(); g.q(2); const u = g.ux(); Object.assign(g.G.unexplained[u], { ledgerHeads: [0] }); return g; }, want: /ledgerHeads fără class/ },
	{ name: 'PM · formă necunoscută', meter: '4/4', make: () => { const g = base(); g.rest(5, { shape: 'zigzag' }); return g; }, want: /\.shape trebuie să fie "bloc-agățat" sau "bloc-așezat"/ },
	{ name: 'PM · aceeași bară de două ori', meter: '4/4', make: () => { const g = base(); g.rest(5); g.G.signals[0].bars = [0, 0]; return g; }, want: /exact două bare diferite/ },
	{ name: 'PM · bară inexistentă', meter: '4/4', make: () => { const g = base(); g.rest(5); g.G.signals[0].bars = [0, 9]; return g; }, want: /bara 9 nu există/ },
	{ name: 'PM · portativ inexistent', meter: '4/4', make: () => { const g = base(); g.rest(5); g.G.signals[0].staff = 7; return g; }, want: /portativul 7 nu există/ },
	{ name: 'PM · fără cerneală (items gol)', meter: '4/4', make: () => { const g = base(); g.rest(5); g.G.signals[0].items = []; return g; }, want: /pauză-de-măsură fără cerneală/ },
	{ name: 'PM · cerneala blocului lipsește din G.unexplained', meter: '4/4', make: () => { const g = base(); g.rest(5); g.G.signals[0].items = [{ kind: 'masă', id: 99 }]; return g; }, want: /masa 99 nu e în G\.unexplained/ },
	{ name: 'PM · cerneala blocului fără clasa pauză-de-măsură', meter: '4/4', make: () => { const g = base(); g.rest(5); delete g.G.unexplained[0].class; return g; }, want: /nu are clasa "pauză-de-măsură"/ },
	{ name: 'PM · clasa pauză-de-măsură fără semnal', meter: '4/4', make: () => { const g = base(); g.rest(5); g.G.signals = []; return g; }, want: /clasa "pauză-de-măsură" fără semnalul ei/ },
	{ name: 'PM · aceeași cerneală în două pauze de măsură', meter: '4/4', make: () => { const g = base(); g.rest(5); g.G.signals.push(JSON.parse(JSON.stringify(g.G.signals[0]))); return g; }, want: /numită de două pauze de măsură/ },
	{ name: 'PM · shape pe un semnal care nu e pauză-de-măsură', meter: '4/4', make: () => { const g = base(); const a = g.q(2, { altBeams: 1 }); g.p2b([a]); g.G.signals[0].shape = 'bloc-agățat'; return g; }, want: /shape are sens doar la pauză-de-măsură/ },
	{ name: 'H5 · citire-concurentă fără alternative', meter: '4/4', make: () => { const g = base(); g.q(2); g.G.signals.push({ kind: 'citire-concurentă', stems: [0], heads: [0] }); return g; }, want: /lipsește signals\[0\]\.alternative/ },
	{ name: 'pinten · doar pe o trăsătură (nu pe o masă)', meter: '4/4', make: () => { const g = base(); g.q(2); const u = g.ux({ kind: 'masă', contacts: [[0, 'liber']] }); Object.assign(g.G.unexplained[u], { class: 'pinten' }); return g; }, want: /doar o trăsătură poate fi pinten de tijă/ },
	{ name: 'H5 · clasă necunoscută', meter: '4/4', make: () => { const g = base(); g.q(2); g.conc([0], { class: 'punct' }); return g; }, want: /class trebuie să fie "pauză", "alterație", "cheie", "ornament" sau "necitit"/ },
	{ name: 'H5 · o pauză pe două tije (un simbol = un eveniment)', meter: '4/4', make: () => { const g = base(); g.q(2); g.q(4); g.conc([0, 1], { class: 'pauză', shape: 'zigzag' }); return g; }, want: /exact o tijă/ },
	{ name: 'H5 · pauză fără formă', meter: '4/4', make: () => { const g = base(); g.q(2); g.conc([0], { class: 'pauză' }); return g; }, want: /lipsește signals\[0\]\.alternative\.shape/ },
	{ name: 'H5 · pauza de măsură întreagă (bloc-agățat) refuzată până la Pasul 5', meter: '4/4', make: () => { const g = base(); g.q(2); g.conc([0], { class: 'pauză', shape: 'bloc-agățat' }); return g; }, want: /bloc-agățat.*Pasul 5/ },
	{ name: 'H5 · formă necunoscută', meter: '4/4', make: () => { const g = base(); g.q(2); g.conc([0], { class: 'pauză', shape: 'virgulă' }); return g; }, want: /shape trebuie să fie/ },
	{ name: 'H5 · cârlig fără hooks', meter: '4/4', make: () => { const g = base(); g.q(2); g.conc([0], { class: 'pauză', shape: 'cârlig' }); return g; }, want: /lipsește signals\[0\]\.alternative\.hooks/ },
	{ name: 'H5 · cârlig cu hooks 0', meter: '4/4', make: () => { const g = base(); g.q(2); g.conc([0], { class: 'pauză', shape: 'cârlig', hooks: 0 }); return g; }, want: /hooks trebuie să fie între 1 și 62/ },
	{ name: 'H5 · hooks pe o pauză zigzag', meter: '4/4', make: () => { const g = base(); g.q(2); g.conc([0], { class: 'pauză', shape: 'zigzag', hooks: 1 }); return g; }, want: /hooks are sens doar la "cârlig"/ },
	{ name: 'H5 · formă pe o alterație', meter: '4/4', make: () => { const g = base(); g.q(2); g.conc([0], { class: 'alterație', shape: 'zigzag' }); return g; }, want: /au sens doar la o pauză/ },
	{ name: 'H5 · capetele nu sunt exact ale tijelor', meter: '4/4', make: () => { const g = base(); g.q(2); g.q(4); g.conc([0], { class: 'alterație' }, [0, 1]); return g; }, want: /exact capetele tijelor ei/ },
	{ name: 'H5 · aceeași tijă în două semnale citire-concurentă', meter: '4/4', make: () => { const g = base(); g.q(2); g.conc([0], { class: 'alterație' }); g.conc([0], { class: 'cheie' }); return g; }, want: /numită de două ori de citire-concurentă/ },
	{ name: 'H5 · tijă inexistentă', meter: '4/4', make: () => { const g = base(); g.q(2); g.G.signals.push({ kind: 'citire-concurentă', stems: [9], heads: [], alternative: { class: 'cheie' } }); return g; }, want: /tija 9, care nu există/ },
	{ name: 'H5 · fără tije', meter: '4/4', make: () => { const g = base(); g.q(2); g.G.signals.push({ kind: 'citire-concurentă', stems: [], heads: [], alternative: { class: 'cheie' } }); return g; }, want: /fără tije/ },
	{ name: 'M3 · cheia G.groups lipsă', meter: '4/4', make: () => { const g = base(); g.q(2); delete g.G.groups; return g; }, want: /lipsește G\.groups/ },
	{ name: 'M3 · cheia G.compound lipsă (nu înseamnă „nicio graniță compusă”)', meter: '4/4', make: () => { const g = base(); g.q(2); delete g.G.compound; return g; }, want: /lipsește G\.compound/ },
	{ name: 'M3 · cheia G.columns lipsă (nu înseamnă „nicio coloană”)', meter: '4/4', make: () => { const g = base(); g.q(2); delete g.G.columns; return g; }, want: /lipsește G\.columns/ },
	{ name: 'M3 · coloană cu alignment necunoscut', meter: '4/4', make: () => { const g = piano(['h', 'h'], ['h', 'h']).g; g.G.columns[0].alignment = 'poziție'; return g; }, want: /alignment trebuie să fie/ },
	{ name: 'M3 · coloană „cerneală” cu o graniță dovedită doar prin ordine (proveniență re-etichetată)', meter: '4/4', make: () => { const g = families(['h', 'h'], ['h', 'h']); g.G.columns[0].alignment = 'cerneală'; return g; }, want: /nu se potrivește cu proof/ },
	{ name: 'M3 · coloană cu proof de un singur element', meter: '4/4', make: () => { const g = piano(['h', 'h'], ['h', 'h']).g; g.G.columns[0].proof = ['cerneală']; return g; }, want: /proof trebuie să aibă două elemente/ },
	{ name: 'M3 · coloana numește o bară care nu e a portativului', meter: '4/4', make: () => { const g = families(['h', 'h'], ['h', 'h']); g.G.columns[0].measures[1].bars = [0, 1]; return g; }, want: /nu e incidentă portativului 1/ },
	{ name: 'M3 · coloana numește o bară inexistentă', meter: '4/4', make: () => { const g = piano(['h', 'h'], ['h', 'h']).g; g.G.columns[0].measures[0].bars = [0, 9]; return g; }, want: /bara 9 nu există/ },
	{ name: 'M3 · coloana numește un portativ de două ori', meter: '4/4', make: () => { const g = piano(['h', 'h'], ['h', 'h']).g; g.G.columns[0].measures[1].staff = 0; return g; }, want: /apare de două ori în coloană/ },
	{ name: 'M3 · graniță compusă cu o bară pe alte portative', meter: '4/4', make: () => { const g = families(['h', 'h'], ['h', 'h']); g.cmp([0, 1], [0, 1]); return g; }, want: /nu are exact portativele declarate/ },
	{ name: 'M3 · graniță compusă cu barele neconsecutive pe portativ', meter: '4/4', make: () => { const g = full44(); g.bar([0], 20); g.q(12); g.cmp([0], [0, 2]); return g; }, want: /nu sunt consecutive/ },
	{ name: 'M3 · aceeași bară în două granițe compuse', meter: '4/4', make: () => { const g = full44(); g.bar([0], 10.5); g.cmp([0], [1, 2]).cmp([0], [0, 1]); return g; }, want: /e în două granițe compuse/ },
	{ name: 'M3 · portativ-ambiguu cu un cap care nu e pe portativul A', meter: '4/4', make: () => { const { g, sb } = piano(['h', 'h'], ['h', 'h']); g.amb(sb[0]); return g; }, want: /nu e pe portativul A/ },
	{ name: 'M3 · portativ-ambiguu cu un singur portativ', meter: '4/4', make: () => { const { g, sa } = piano(['h', 'h'], ['h', 'h']); g.amb(sa[0], [0, 0]); return g; }, want: /două portative distincte/ },
	// ---- (Valul 1) ipotezele de ritm: contractul strict (o tijă, capetele ei, cerneala numită o dată, pe locul ei)
	{ name: 'V1 · steag-ambiguu fără citirea „steag” a tijei', meter: '4/4', make: () => { const g = base(); g.q(2); g.flag(0); g.G.stems[0].alternatives = []; return g; }, want: /trebuie să declare citirea cu steaguri/ },
	{ name: 'V1 · citirea „steag” fără semnalul steag-ambiguu', meter: '4/4', make: () => { const g = base(); g.q(2); g.G.stems[0].alternatives.push({ p: 0.5, beamCount: 1, source: 'steag' }); return g; }, want: /declară citirea "steag" fără semnalul steag-ambiguu/ },
	{ name: 'V1 · citirea „steag” care nu adaugă un nivel', meter: '4/4', make: () => { const g = base(); g.q(2); g.G.stems[0].alternatives.push({ p: 0.5, beamCount: 0, source: 'steag' }); return g; }, want: /trebuie să adauge cel puțin un nivel/ },
	{ name: 'V1 · două citiri „steag” pe o tijă', meter: '4/4', make: () => { const g = base(); g.q(2); g.flag(0); g.G.stems[0].alternatives.push({ p: 0.5, beamCount: 2, source: 'steag' }); return g; }, want: /două citiri cu source "steag"/ },
	{ name: 'V1 · steag-ambiguu pe o tijă cu grindă expusă (grindă-ambiguă)', meter: '4/4', make: () => { const g = base(); const a = g.q(2, { altBeams: 1 }); g.p2b([a]); g.flag(a); return g; }, want: /care are grinzi sau o grindă expusă/ },
	{ name: 'V1 · steag-ambiguu pe o tijă cu grindă', meter: '4/4', make: () => { const g = base(); g.q(2); const a = g.e(4), b = g.e(6); g.G.stems[a].beams = [0]; g.G.stems[b].beams = [0]; g.G.beams.push({ id: 0, stems: [a, b] }); g.group([a, b]); g.flag(a); return g; }, want: /care are grinzi sau o grindă expusă/ },
	{ name: 'V1 · steag-ambiguu cu flags 0', meter: '4/4', make: () => { const g = base(); g.q(2); g.flag(0); g.G.signals[0].flags = 0; return g; }, want: /\.flags trebuie să fie între 1 și 62/ },
	{ name: 'V1 · punct-ambiguu cu dots 63', meter: '4/4', make: () => { const g = base(); g.q(2); g.dot(0); g.G.signals[0].dots = 63; return g; }, want: /\.dots trebuie să fie între 1 și 62/ },
	{ name: 'V1 · steag-ambiguu cu dots', meter: '4/4', make: () => { const g = base(); g.q(2); g.flag(0); g.G.signals[0].dots = 1; return g; }, want: /\.dots are sens doar la punct-ambiguu/ },
	{ name: 'V1 · punct-ambiguu cu flags', meter: '4/4', make: () => { const g = base(); g.q(2); g.dot(0); g.G.signals[0].flags = 1; return g; }, want: /\.flags are sens doar la steag-ambiguu/ },
	{ name: 'V1 · flags pe un semnal grindă-ambiguă', meter: '4/4', make: () => { const g = base(); const a = g.q(2, { altBeams: 1 }); g.p2b([a]); g.G.signals[0].flags = 1; return g; }, want: /flags \/ dots au sens doar la steag-ambiguu \/ punct-ambiguu/ },
	{ name: 'V1 · steag-ambiguu pe două tije', meter: '4/4', make: () => { const g = base(); g.q(2); g.q(4); g.flag(0); g.G.signals[0].stems = [0, 1]; return g; }, want: /numește exact o tijă/ },
	{ name: 'V1 · steag-ambiguu pe o tijă inexistentă', meter: '4/4', make: () => { const g = base(); g.q(2); g.flag(0); g.G.signals[0].stems = [9]; return g; }, want: /numește tija 9, care nu există/ },
	{ name: 'V1 · steag-ambiguu fără toate capetele tijei (acord)', meter: '4/4', make: () => { const g = base(); g.note({ u: 3, heads: [{}, { du: 0.3 }] }); g.flag(0); g.G.signals[0].heads = [0]; return g; }, want: /exact capetele tijei lui/ },
	{ name: 'V1 · punct-ambiguu pe capul altei tije', meter: '4/4', make: () => { const g = base(); g.q(2); g.q(4); g.dot(0); g.G.signals[0].heads = [1]; return g; }, want: /capul 1 nu e al tijei 0/ },
	{ name: 'V1 · punct-ambiguu fără capete', meter: '4/4', make: () => { const g = base(); g.q(2); g.dot(0); g.G.signals[0].heads = []; return g; }, want: /fără capete/ },
	{ name: 'SYN · tijă candidată fără costurile ei', meter: '4/4', make: () => { const g = base(); g.q(2); g.synth({ 0: { r: [[1, 0, 0]] } }).cand(5, [[1, 0, 0]], 1); g.G.synth.cand = []; return g; }, want: /o tijă candidată cere un cap și costurile ei/ },
	{ name: 'SYN · cost negativ', meter: '4/4', make: () => { const g = base(); g.q(2); return g.synth({ 0: { r: [[1, 0, -1]] } }); }, want: /un cost trebuie să fie un număr ≥ 0/ },
	{ name: 'V1 · aceeași tijă în două semnale steag-ambiguu', meter: '4/4', make: () => { const g = base(); g.q(2); g.flag(0, 1, { ink: false }); g.G.signals.push(Object.assign({}, g.G.signals[0])); return g; }, want: /numită de două ori de steag-ambiguu/ },
	{ name: 'V1 · aceeași tijă în două semnale punct-ambiguu', meter: '4/4', make: () => { const g = base(); g.q(2); g.dot(0); g.dot(0); return g; }, want: /numită de două ori de punct-ambiguu/ },
	{ name: 'V1 · punct-ambiguu fără cerneală (items gol)', meter: '4/4', make: () => { const g = base(); g.q(2); g.dot(0); g.G.signals[0].items = []; return g; }, want: /punct-ambiguu fără cerneală/ },
	{ name: 'V1 · items de alt fel decât trăsătură / masă', meter: '4/4', make: () => { const g = base(); g.q(2); g.dot(0); g.G.signals[0].items = [{ kind: 'residual', id: 0 }]; return g; }, want: /trebuie să fie "trăsătură" sau "masă"/ },
	{ name: 'V1 · cerneala ipotezei lipsește din G.unexplained', meter: '4/4', make: () => { const g = base(); g.q(2); g.dot(0); g.G.signals[0].items = [{ kind: 'masă', id: 99 }]; return g; }, want: /masa 99 nu e în G\.unexplained/ },
	{ name: 'V1 · aceeași cerneală în două ipoteze', meter: '4/4', make: () => { const g = base(); g.q(2); g.q(4); g.dot(0); g.dot(1); g.G.signals[1].items = g.G.signals[0].items.slice(); return g; }, want: /e numită de două ipoteze/ },
	{ name: 'V1 · cerneala ipotezei deja clasificată (linie-suplimentară)', meter: '4/4', make: () => { const g = base(); g.q(2); g.flag(0); g.G.unexplained[0].class = 'linie-suplimentară'; g.G.unexplained[0].ledgerHeads = [0]; return g; }, want: /e deja clasificată/ },
	{ name: 'V1 · cerneala steagului atinge capul altei tije', meter: '4/4', make: () => { const g = base(); g.q(2); g.q(4); g.flag(0); g.G.unexplained[0].touches.heads = [0, 1]; return g; }, want: /atinge un cap, o grindă sau o bară/ },
	{ name: 'V1 · cerneala steagului atinge altă tijă', meter: '4/4', make: () => { const g = base(); g.q(2); g.q(4); g.flag(0); g.G.unexplained[0].touches.stems = [0, 1]; return g; }, want: /atinge tija 1, nu doar tija steagului/ },
	{ name: 'V1 · cerneala steagului pe capătul de cap al tijei', meter: '4/4', make: () => { const g = base(); g.q(2); g.flag(0, 1, { at: 'cap' }); return g; }, want: /nu e pe partea liberă a tijei 0/ },
	{ name: 'V1 · cerneala punctului atinge o tijă', meter: '4/4', make: () => { const g = base(); g.q(2); g.dot(0); g.G.unexplained[0].touches.stems = [0]; return g; }, want: /un punct de prelungire nu atinge nimic/ },
	{ name: 'V1 · cerneala punctului e pe un rând al portativului', meter: '4/4', make: () => { const g = base(); g.q(2); g.dot(0); g.G.unexplained[0].touches.rows = [[0, 2]]; return g; }, want: /un punct de prelungire nu atinge nimic/ },
];
section('2. Stratul 4 izolat (idsr --brain), verdictele fixate înainte de rulare');
const reqs = CASES.map((c, i) => ({ id: 'c' + i, meter: c.meter, relations: c.make().json() })).concat(BAD.map((c, i) => ({ id: 'b' + i, meter: c.meter, relations: c.make().json() })));
const R = EC.runBrain(reqs);
// Experiment opțional cu motorul anterior, pe exact aceleași grafuri.
if (process.env.IDSR_REFERENCE_BIN) {
	const ref = process.env.IDSR_REFERENCE_BIN;
	const small = [];
	for (let n = 3; n <= 12; ++n) {
		for (const ring of [false, true]) for (const end of (ring ? ['q'] : ['q', 'e'])) {
			const g = beamChain(n, ring, end);
			for (const meter of ['3/8', undefined]) {
				for (const reverse of [false, true]) {
					const relations = g.json();
					if (reverse) relations.signals.reverse();
					small.push({ id: String(small.length), relations, meter });
				}
			}
		}
	}
	const previous = EC.runBrain(small, ref), current = EC.runBrain(small);
	for (const { id } of small) {
		const a = previous.get(id), b = current.get(id);
		ok(a.ok && b.ok && JSON.stringify(a.brain) === JSON.stringify(b.brain), 'diferență față de enumerare la ' + id);
	}
	const large = reqs.filter((_, i) => CASES[i]?.name.startsWith('Frontieră'));
	const old = EC.runBrain(large, ref);
	for (const { id } of large) {
		const b = old.get(id).brain;
		console.log(id, 'referință', b.meter.reason || b.measures[0].verdict, 'curent', R.get(id).brain.measures[0].verdict);
	}
	console.log('Comparație cu', EC.version(ref).src, small.length, 'grafuri mici și', large.length, 'mari');
}
CASES.forEach((c, i) => {
	const r = R.get('c' + i);
	if (!ok(r && r.ok, `${c.name}: ${r ? r.error : 'niciun răspuns'}`)) return;
	const res = c.check(r.brain);
	const good = res.every(([x]) => x);
	console.log(`   ${good ? '✓' : '✗'} ${c.name}`);
	for (const [x, msg] of res) ok(x, `${c.name}: ${msg}`);
});
BAD.forEach((c, i) => {
	const r = R.get('b' + i);
	const good = r && !r.ok && c.want.test(r.error);
	console.log(`   ${good ? '✓' : '✗'} refuz: ${c.name}${r && !r.ok ? ` — «${r.error}»` : ''}`);
	ok(good, `refuz: ${c.name}: ${r ? (r.ok ? 'acceptat' : r.error) : 'niciun răspuns'}`);
});

// ------------------------------------------------------------------ 3. invarianțe
section('3. invarianțe (u servește doar ordinii)');
const mapU = (G, f) => { for (const s of G.stems) s.u = f(s.u); for (const h of G.heads) h.u = f(h.u); for (const b of G.barlines) for (const k of Object.keys(b.u)) if (b.u[k] !== null) b.u[k] = f(b.u[k]); for (const x of G.signals) if (x.kind === 'pauză-de-măsură') x.u = f(x.u); return G; };
const permute = (G) => { G.stems.reverse(); G.heads.reverse(); G.barlines.reverse(); G.staves.reverse(); return G; };
// rezumatul unei ieșiri, independent de sensul parcurgerii: măsurile după mulțimea tijelor și barelor lor
const evKey = (e) => (e.stem !== null ? 't' + e.stem : 'c' + e.heads.join('.'));
const summary = (B) => B.measures.map((m) => [m.events.map((e) => evKey(B.events[e])).sort().join('+') + '|' + m.bars.filter((x) => x !== null).sort().join('+'), m.verdict, m.total, m['lipsă'] || '', m.exces || '', m.signals.map((s) => s.kind).sort().join('+')].join(' ')).sort().join('\n');
const inv = [];
CASES.forEach((c, i) => {
	const G = c.make().json();
	inv.push({ id: `s${i}`, meter: c.meter, relations: mapU(c.make().json(), (u) => 1000 * u + 7) });
	inv.push({ id: `p${i}`, meter: c.meter, relations: permute(c.make().json()) });
	// (oglindirea inversează și contextul ordonat al elementelor neexplicate: bara din stânga ↔ cea din dreapta, marginea de
	// început ↔ cea de sfârșit)
	const Gm = mapU(G, (u) => -u);
	for (const L of [Gm.unexplained, Gm.residual, Gm.disagree]) for (const x of L) for (const mm of x.measures) mm.bars = mm.bars.slice().reverse();
	inv.push({ id: `m${i}`, meter: c.meter, relations: Gm });
});
const RI = EC.runBrain(inv);
let nS = 0, nP = 0, nM = 0;
CASES.forEach((c, i) => {
	const r0 = R.get('c' + i);
	if (!r0 || !r0.ok) return;
	const a = JSON.stringify(r0.brain);
	if (ok(JSON.stringify(RI.get(`s${i}`).brain) === a, `${c.name}: u → 1000·u + 7 schimbă ieșirea`)) nS++;
	if (ok(JSON.stringify(RI.get(`p${i}`).brain) === a, `${c.name}: tablourile permutate schimbă ieșirea`)) nP++;
	const rm = RI.get(`m${i}`);
	if (ok(rm && rm.ok && summary(rm.brain) === summary(r0.brain), `${c.name}: u oglindit schimbă verdictele\n${rm && rm.ok ? summary(rm.brain) : rm && rm.error}\n≠\n${summary(r0.brain)}`)) nM++;
});
console.log(`   u scalat + translatat: ${nS}/${CASES.length} identice bit cu bit · tablouri permutate: ${nP}/${CASES.length} identice · u oglindit: ${nM}/${CASES.length} aceleași măsuri și verdicte`);

// ------------------------------------------------------------------ 4. scenele Pen Test, motorul întreg
section('4. scenele Pen Test prin motorul întreg (--batch)');
const items = SCN.list();
const imgs = items.map((it) => { const sc = it.make(); return { id: it.id, image: { gray: sc.gray, width: sc.w, height: sc.h } }; });
const B44 = EC.runBatch(imgs.map((r) => Object.assign({ meter: '4/4' }, r)));
const B0 = EC.runBatch(imgs);
const back = EC.runBrain(items.map((it) => ({ id: it.id, meter: '4/4', relations: EC.relationsOf(B44, it.id) })));
let same = 0, honest = 0;
const tally = {}, tally0 = {};
for (const it of items) {
	const b = EC.brainOf(B44, it.id), b0 = EC.brainOf(B0, it.id), r = back.get(it.id);
	if (ok(r && r.ok && JSON.stringify(r.brain) === JSON.stringify(b), `${it.id}: „brain” din lot ≠ idsr --brain pe „relations” din același lot`)) same++;
	for (const m of b.measures) tally[m.verdict] = (tally[m.verdict] || 0) + 1;
	for (const m of b0.measures) tally0[m.verdict] = (tally0[m.verdict] || 0) + 1;
	// D-L6: fără metru, nicio măsură nu primește verdict pe ecuație
	if (ok(b0.meter.source === 'necunoscut' && b0.measures.every((m) => ['nedeterminat', 'necitit', 'gol'].includes(m.verdict)), `${it.id} fără metru: ${b0.measures.map((m) => m.verdict)} (${b0.meter.source})`)) honest++;
	const elim = (m) => (m.eliminated || []).map((x) => (x.event !== undefined ? `ev${x.event}≠${x.durations.join('|')}` : `v${x.var}≠${x.values.join('|')}`)).join(' ');
	console.log(`   ${it.id.padEnd(6)} ${it.label.padEnd(30)} 4/4: ${b.measures.map((m) => `${m.verdict}${m.total ? ' Σ=' + m.total : ''}${m.totals ? ' Σ∈{' + m.totals.join(', ') + '}' : ''}${m['lipsă'] ? ' lipsă ' + m['lipsă'] : ''}${m.exces ? ' exces ' + m.exces : ''}${m.readings && m.readings !== '1' ? ` (${m.readings} citiri, ${m.solutions} soluții)` : ''}${m.eliminated ? ' [eliminat: ' + elim(m) + ']' : ''}${m.modifiers ? ' {' + m.modifiers.join(', ') + '}' : ''}${m.unread ? ' [' + [...new Set(m.unread.flatMap((e) => b.events[e].why))].join(', ') + ']' : ''}`).join(' ; ')}   ·   fără metru: ${b0.measures.map((m) => m.verdict).join(', ')}`);
}
ok(same === items.length, `„brain” din lot = --brain pe „relations”: ${same}/${items.length}`);
ok(honest === items.length, `fără metru, niciun verdict pe ecuație: ${honest}/${items.length}`);
console.log(`   lotul = --brain pe contractul serializat: ${same}/${items.length} · fără metru (D-L6): ${honest}/${items.length} fără verdict pe ecuație`);
console.log(`   verdicte cu 4/4: ${Object.entries(tally).map(([k, v]) => `${k} ${v}`).join(' · ')}   ·   fără metru: ${Object.entries(tally0).map(([k, v]) => `${k} ${v}`).join(' · ')}`);

// ------------------------------------------------------------------ 5. protocolul: limita width·height
section('5. protocolul --batch: width·height ≤ 2^31 − 1; imaginea albă');
for (const [w, h] of [[46341, 46341], [100000, 21475], [100000, 100000]]) {
	const p = spawnSync(EC.BIN, ['--batch'], { input: JSON.stringify({ id: 'mare', width: w, height: h, format: 'gray-f32le', opts: {} }) + '\n' });
	const line = p.stdout.toString().trim(), r = line ? JSON.parse(line) : null;
	const good = p.status === 2 && r && r.ok === false && /2\^31 − 1/.test(r.error);
	console.log(`   ${good ? '✓' : '✗'} ${w}×${h} = ${w * h} px: ${r ? r.error : '(nimic)'} · cod ${p.status}`);
	ok(good, `${w}×${h}: refuzul explicit lipsește (${line}, cod ${p.status})`);
}

{
	const B = EC.runBatch([{ id: 'alb', meter: '4/4', image: { gray: new Float32Array(64 * 48).fill(1), width: 64, height: 48 } }]).get('alb');
	const good = B.ok && B.brain && !B.brain.error && B.brain.measures.length === 0 && B.brain.events.length === 0;
	console.log(`   ${good ? '✓' : '✗'} imagine albă: răspuns ok, Stratul 4 fără măsuri și fără eroare`);
	ok(good, `imagine albă: ${JSON.stringify(B).slice(0, 200)}`);
}

// ------------------------------------------------------------------ 6. mutația coloanelor Stratului 4 (judecătorul Pen Test)
section('6. mutația coloanelor Pen Test ale Stratului 4: ieșirea reală, stricată intenționat, trebuie prinsă');
class Cell { constructor() { this.checks = []; } ok(c, msg) { this.checks.push({ ok: !!c, msg }); return !!c; } status() { return !this.checks.length ? 'na' : this.checks.every((c) => c.ok) ? 'pass' : 'fail'; } }
const judged = (sc, match, B, B0) => { const cells = Object.fromEntries(L4.KEYS.map((k) => [k, new Cell()])); L4.judge({ truth: sc.truth, match, B, B0, cells }); return Object.fromEntries(L4.KEYS.map((k) => [k, cells[k].status()])); };
const clone = (x) => JSON.parse(JSON.stringify(x));
const dbl = (r) => { const [n, d = '1'] = r.split('/'); let a = 2n * BigInt(n), b = BigInt(d); const g = gcdB(a, b); a /= g; b /= g; return b === 1n ? `${a}` : `${a}/${b}`; };
const resolvedM = (B) => B.measures.find((m) => L4.RESOLVED.indexOf(m.verdict) >= 0 && m.events.some((id) => B.events[id].value !== null)) || null;
const MUT = [
	{ name: 'durată falsă într-o măsură rezolvată', targets: ['m.durate', 'm.onest'], apply: (B) => { const m = resolvedM(B); if (!m) return false; const e = B.events[m.events.find((id) => B.events[id].value !== null)]; e.value = dbl(e.value); return true; } },
	{ name: 'notă scoasă din măsura ei', targets: ['m.masuri'], apply: (B) => { const m = B.measures.find((x) => x.events.length); if (!m) return false; B.events[m.events.shift()].measure = null; return true; } },
	{ name: 'măsură inventată (după ultima bară)', targets: ['m.masuri'], apply: (B) => { if (!B.measures.length) return false; const last = B.measures[B.measures.length - 1]; B.measures.push({ id: B.measures.length, staff: last.staff, index: last.index + 1, bars: [last.bars[1], null], bounds: 'deschisă-la-sfârșit', events: [], verdict: 'gol', total: null, signals: [] }); return true; } },
	{ name: '„dovedit” pe ambiguitatea fizică P2b (o singură citire pretinsă)', targets: ['m.onest'], apply: (B, B0, sc, match) => { if (!sc.truth.ambiguous.length) return false; const st = new Set(sc.truth.ambiguous.flatMap((a) => a.stems)); const m = B.measures.find((x) => x.events.some((id) => st.has(match.stem(B.events[id].stem)))); if (!m) return false; m.verdict = 'dovedit'; m.readings = '1'; return true; } },
	{ name: '„dovedit” fără metru (D-L6)', targets: ['m.onest'], apply: (B, B0) => { const m = B0.measures.find((x) => x.verdict === 'nedeterminat'); if (!m) return false; m.verdict = 'dovedit'; return true; } },
	{ name: '„contradicție” fără metru (D-L6)', targets: ['m.onest'], apply: (B, B0) => { const m = B0.measures.find((x) => x.verdict === 'nedeterminat'); if (!m) return false; m.verdict = 'contradicție'; return true; } },
	{ name: 'tuplet implicit inventat pe o măsură rezolvată', targets: ['m.onest'], apply: (B) => { const m = resolvedM(B); if (!m) return false; m.verdict = 'rezolvat-prin-tuplet-implicit'; m.solution = Object.assign({}, m.solution, { tuplets: [{ stems: [], events: m.events.slice(0, 3), ratio: '3:2', nominal: '3/2', actual: '1' }] }); return true; } },
	{ name: 'contradicție / necitit / gol „rezolvate” cu citirea nominală', targets: ['m.onest'], apply: (B) => { const m = B.measures.find((x) => ['contradicție', 'necitit', 'gol'].indexOf(x.verdict) >= 0); if (!m) return false; m.verdict = 'rezolvat-prin-ecuație'; for (const id of m.events) { const e = B.events[id]; e.value = e.duration || (e.readings && e.readings.length ? e.readings[0].duration : null); } return true; } },
	{ name: '„ambiguu” care pierde adevărul din opțiuni', targets: ['m.onest'], apply: (B) => { const m = resolvedM(B); if (!m) return false; m.verdict = 'ambiguu'; const e = B.events[m.events.find((id) => B.events[id].value !== null)]; e.options = [dbl(e.value), dbl(dbl(e.value))]; e.value = null; return true; } },
];
{
	const clean = new Map(), ctxOf = new Map();
	const tot = Object.fromEntries(L4.KEYS.map((k) => [k, 0]));
	for (const it of items) {
		const sc = it.make(), res = EC.resultOf(B44, it.id), G = EC.relationsOf(B44, it.id), match = L4.matchOf(sc, res, G);
		ctxOf.set(it.id, { sc, match });
		const st = judged(sc, match, EC.brainOf(B44, it.id), EC.brainOf(B0, it.id));
		clean.set(it.id, st);
		for (const k of L4.KEYS) if (st[k] === 'pass') tot[k]++;
	}
	console.log(`   ieșirea reală, nemodificată: ${L4.KEYS.map((k) => `${k} ${tot[k]}/${items.length}`).join(' · ')} (aceeași judecată ca în test/pentest.js)`);
	for (const mu of MUT) {
		let appl = 0, caught = 0;
		const missed = [];
		for (const it of items) {
			const { sc, match } = ctxOf.get(it.id), st = clean.get(it.id);
			const B = clone(EC.brainOf(B44, it.id)), Bz = clone(EC.brainOf(B0, it.id));
			if (!mu.apply(B, Bz, sc, match)) continue;
			if (!mu.targets.every((k) => st[k] === 'pass')) continue; // (o coloană deja căzută nu poate „prinde” mutația)
			appl++;
			const mt = judged(sc, match, B, Bz);
			if (mu.targets.every((k) => mt[k] === 'fail')) caught++; else missed.push(`${it.id} (${mu.targets.map((k) => `${k} ${mt[k]}`).join(', ')})`);
		}
		const good = appl > 0 && caught === appl;
		console.log(`   ${good ? '✓' : '✗'} ${mu.name} → ${mu.targets.join(' + ')}: prinsă în ${caught}/${appl} scene aplicabile${missed.length ? ' — scăpată în ' + missed.join(', ') : ''}`);
		ok(good, `mutația „${mu.name}”: prinsă în ${caught}/${appl}${missed.length ? '; scăpată în ' + missed.join(', ') : ''}`);
	}
}

// ------------------------------------------------------------------ 7. (2f′) mutațiile contractului real: formele minciunilor
// Contractul Stratului 3 al fiecărei scene Pen Test (lotul cu 4/4), stricat ca de o cerneală pierdută sau citită greșit;
// Stratul 4 nu are voie să afirme. Fiecare mutație are un CONTROL (aceeași scenă fără cerneala neexplicată) care arată
// că forma minciunii e reprodusă: fără gardă, Stratul 4 ar fi afirmat.
section('7. (2f′) mutațiile contractului real (Stratul 3 → Stratul 4): P7#2, S6φ0, S5φ0, F5');
{
	const CLAIM = ['dovedit', 'consistent', 'rezolvat-prin-ecuație', 'rezolvat-prin-tuplet-implicit', 'ambiguu'];
	// (id-ul trăsăturii adăugate e unul nefolosit: contractul cere elemente unice, iar lungimea listei nu garantează asta)
	const uxIn = (G, staff, bars, o = {}) => { const id = G.unexplained.reduce((a, u) => Math.max(a, u.id + 1), 0); G.unexplained.push({ id, kind: o.kind || 'trăsătură', lineIds: [], edges: [], box: [0, 0, 0, 0], stemContacts: [], staves: [staff], measures: [{ staff, bars, crosses: [] }], touches: Object.assign({ heads: [], stems: [], beams: [], barlines: [], rows: [], strokes: [], masses: [] }, o.touches || {}) }); };
	const withHeads = (B, m) => m.events.map((id) => B.events[id]).filter((e) => e.heads.length);
	// măsura aleasă e CURATĂ (nicio cerneală neexplicată / blocantă deja): altfel garda s-ar aplica și fără mutație
	const clean = (m) => m.unexplained.every((u) => u.role === 'explicat' || u.role === 'scutit');
	// bara pierdută (S5φ0): bara din dreapta a ULTIMEI măsuri a unui portativ, incidentă doar lui, fără nimic după ea —
	// scoasă din contract cu toate referințele ei (grupele o pierd; granițele compuse, coloanele și semnalele care o numesc cad)
	const dropBar = (G, bar) => {
		G.barlines = G.barlines.filter((b) => b.id !== bar);
		for (const L of [G.unexplained, G.residual, G.disagree]) for (const u of L) for (const mm of u.measures) { mm.bars = mm.bars.map((x) => (x === bar ? null : x)); mm.crosses = mm.crosses.filter((x) => x !== bar); u.touches.barlines = u.touches.barlines.filter((x) => x !== bar); }
		G.groups = G.groups.map((g) => Object.assign({}, g, { bars: g.bars.filter((x) => x !== bar) })).filter((g) => g.bars.length);
		G.compound = G.compound.filter((c) => !c.bars.includes(bar));
		G.columns = G.columns.filter((c) => !(c.between || []).includes(bar) && !c.measures.some((m) => m.bars.includes(bar)));
		G.signals = G.signals.filter((x) => !(x.barlines || []).includes(bar) && !(x.compound || []).includes(bar));
	};
	const MUTS = [
		{ name: 'P7#2 · o trăsătură neexplicată leagă capetele a două evenimente ale unei măsuri care afirmă', want: 'incomplet (a3)',
			pick: (B) => B.measures.find((m) => clean(m) && CLAIM.includes(m.verdict) && withHeads(B, m).length >= 2),
			mutate: (G, B, m, guarded) => { if (guarded) { const [e1, e2] = withHeads(B, m); uxIn(G, m.staff, m.bars, { touches: { heads: [e1.heads[0], e2.heads[0]] } }); } },
			ok: (M2) => M2.verdict === 'incomplet' && M2.rule === 'a3', ctl: (M2) => CLAIM.includes(M2.verdict) },
		{ name: 'S6φ0 · o notă pierdută (masă neexplicată, fără contacte) într-o măsură rezolvată prin ecuație', want: 'incomplet (b2)',
			pick: (B) => B.measures.find((m) => clean(m) && m.verdict === 'rezolvat-prin-ecuație'),
			mutate: (G, B, m, guarded) => { if (guarded) uxIn(G, m.staff, m.bars, { kind: 'masă' }); },
			ok: (M2) => M2.verdict === 'incomplet' && M2.rule === 'b2', ctl: (M2) => M2.verdict === 'rezolvat-prin-ecuație' },
		{ name: 'S5φ0 · bara finală pierdută (trăsătura ei neexplicată, pe rânduri): măsura rămâne deschisă cu Σ = T', want: 'incomplet (b3)',
			pick: (B, G) => B.measures.find((m) => clean(m) && ['dovedit', 'rezolvat-prin-ecuație'].includes(m.verdict) && m.bars[0] !== null && m.bars[1] !== null && !B.measures.some((x) => x.staff === m.staff && x.index > m.index) && (G.barlines.find((b) => b.id === m.bars[1]) || { staves: [] }).staves.length === 1),
			mutate: (G, B, m, guarded) => { dropBar(G, m.bars[1]); if (guarded) uxIn(G, m.staff, [m.bars[0], null], { touches: { rows: [[m.staff, 0], [m.staff, 4]] } }); },
			ok: (M2) => M2.verdict === 'incomplet' && M2.rule === 'b3' && M2.bounds === 'deschisă-la-sfârșit', ctl: (M2) => CLAIM.includes(M2.verdict) && M2.bounds === 'deschisă-la-sfârșit' },
		{ name: 'F5 · o pătrime are o citire concurentă de pauză de doime (bloc-așezat): ecuația păstrează nota', want: 'rezolvat-prin-ecuație, notă, niciodată dovedit',
			pick: (B) => B.measures.find((m) => clean(m) && m.verdict === 'dovedit' && m.events.some((id) => B.events[id].duration === '1' && B.events[id].stem !== null)),
			mutate: (G, B, m, guarded) => { if (guarded) { const e = B.events[m.events.find((id) => B.events[id].duration === '1' && B.events[id].stem !== null)]; G.signals.push({ kind: 'citire-concurentă', stems: [e.stem], heads: e.heads.slice(), alternative: { class: 'pauză', shape: 'bloc-așezat' } }); } },
			ok: (M2, B2) => { const v = B2.variables.find((x) => x.kind === 'citire-concurentă'); return M2.verdict === 'rezolvat-prin-ecuație' && !!v && v.value === 0 && B2.events[v.events[0]].kind === 'notă'; }, ctl: (M2) => M2.verdict === 'dovedit' },
		{ name: 'F5 · o pătrime are o citire concurentă de pauză de aceeași durată (zigzag): nota și pauza nu se deosebesc', want: 'ambiguu, nedecis',
			pick: (B) => B.measures.find((m) => clean(m) && m.verdict === 'dovedit' && m.events.some((id) => B.events[id].duration === '1' && B.events[id].stem !== null)),
			mutate: (G, B, m, guarded) => { if (guarded) { const e = B.events[m.events.find((id) => B.events[id].duration === '1' && B.events[id].stem !== null)]; G.signals.push({ kind: 'citire-concurentă', stems: [e.stem], heads: e.heads.slice(), alternative: { class: 'pauză', shape: 'zigzag' } }); } },
			ok: (M2, B2) => { const v = B2.variables.find((x) => x.kind === 'citire-concurentă'); return M2.verdict === 'ambiguu' && !!v && v.value === null && B2.events[v.events[0]].kind === 'nedecis'; }, ctl: (M2) => M2.verdict === 'dovedit' },
	];
	const reqs7 = [], plan = [];
	for (const it of items) {
		const B = EC.brainOf(B44, it.id), G0 = EC.relationsOf(B44, it.id);
		MUTS.forEach((mu, k) => {
			const m = mu.pick(B, G0);
			if (!m) return;
			for (const guarded of [true, false]) {
				const G = clone(G0);
				mu.mutate(G, B, m, guarded);
				reqs7.push({ id: `${k}:${guarded ? 'g' : 'c'}:${it.id}`, meter: '4/4', relations: G });
			}
			plan.push({ k, scene: it.id, staff: m.staff, index: m.index });
		});
	}
	const R7 = EC.runBrain(reqs7);
	MUTS.forEach((mu, k) => {
		let appl = 0, caught = 0, shaped = 0;
		const missed = [];
		for (const p of plan.filter((x) => x.k === k)) {
			appl++;
			const g = R7.get(`${k}:g:${p.scene}`), c = R7.get(`${k}:c:${p.scene}`);
			const at = (r) => r && r.ok && r.brain.measures.find((x) => x.staff === p.staff && x.index === p.index);
			const Mg = at(g), Mc = at(c);
			if (Mc && mu.ctl(Mc)) shaped++;
			if (Mg && mu.ok(Mg, g.brain)) caught++; else missed.push(`${p.scene} (${g && g.ok ? (Mg ? Mg.verdict + (Mg.rule ? ' ' + Mg.rule : '') : 'fără măsură') : g ? g.error : 'niciun răspuns'})`);
		}
		const good = appl > 0 && caught === appl && shaped === appl;
		console.log(`   ${good ? '✓' : '✗'} ${mu.name} → ${mu.want}: ${caught}/${appl} scene (controlul fără gardă afirmă în ${shaped}/${appl})${missed.length ? ' — scăpată în ' + missed.join(', ') : ''}`);
		ok(good, `mutația 2f′ „${mu.name}”: ${caught}/${appl}, control ${shaped}/${appl}${missed.length ? '; scăpată în ' + missed.join(', ') : ''}`);
	});
}

console.log(`\n${fail ? '✗' : '✓'} test/brain-cpp.js: ${pass} verificări trecute, ${fail} căzute`);
process.exitCode = fail ? 1 : 0;
