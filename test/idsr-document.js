/* IDSR · documentul aplicației = fișierul `.idsr` v1.1 (chunk-urile SCOR, PAGE, FILE; docs/idsr-format-v1.md §8b–8d): ce scrie
   aplicația se citește identic în C++ și în JS, se rescrie octet cu octet, iar partitura redeschisă e aceeași, cu triolete, ligaturi,
   repetiții, volte, sisteme cu portative ascunse, măsuri portocalii cu candidații lor și corecturile omului.
     node test/idsr-document.js   (după port/cpp17/build.sh) */
'use strict';
const { spawnSync } = require('child_process');
const path = require('path');
const EC = require('./parity/engine-cpp.js');
const { sheet, SOL, four } = require('./sheet.js');
const SCORE = require('../app/web/score.js'), DOC = require('../app/web/document.js'), IDSR = require('../app/web/idsr-decoder.js'), ENC = require('../app/web/idsr-encoder.js'), EXPORT = require('../app/web/export.js');
const BIN = process.env.IDSR_BIN || path.join(__dirname, '..', 'port', 'cpp17', 'build', 'idsr'), D = SCORE.DIV;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  ✗ ' + m); } };
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v), cj = (v) => JSON.stringify(canon(JSON.parse(JSON.stringify(v))));
const same = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
const cpp = (mode, b) => spawnSync(BIN, [mode], { input: Buffer.from(b), maxBuffer: 1 << 28 });
const js = (b) => { try { return IDSR.decode(new Uint8Array(b)); } catch (e) { if (e instanceof IDSR.IdsrError) return { ok: false, code: e.code, error: e.message, offset: e.offset }; throw e; } };
const refuses = (f, re) => { try { f(); return false; } catch (e) { return re.test(e.message); } };
try { EC.checkFresh(BIN); } catch (e) { console.error(e.message); process.exit(2); }

const place = (R) => { R.relations.heads.forEach((h) => { h.u = (h.x - 50) / 20; }); return R; }, U = (i, q) => (120 + 300 * i + 60 * q - 50) / 20;
const enc = (t) => new TextEncoder().encode(t);
// două pagini: (0) trei portative, triolet, ligatură peste bară, repetiție cu volte, o măsură portocalie cu trei citiri și una fără
// nicio citire; (1) un rând fără portativul din mijloc; apoi o pagină încă necitită și una fără portative
function make() {
	const C = { clef: 'do3', fifths: 0 }, F = { clef: 'fa', fifths: 0 };
	const orange = { verdict: 'nedecis', events: ['notă', 'notă', 'notă'], options: [[['0', '1', 2], ['1', '3', 1]], [['0', '2', 2], ['2', '2', 1]], [['0', '1', null], ['1', '1', 2], ['2', '2', [1, 3]]]] };
	const trip = { notes: [['0', '1/3', 2], ['1/3', '1/3', 1.5], ['2/3', '1/3', 1], ['1', '1', 2], ['2', '2', 1]] };
	const a = place(sheet([SOL, C, F], [[trip, { notes: [['0', '2', 1], ['2', '2', 1, 'diez']] }, orange], [four(), four(1), four()], [four(3), { verdict: 'contradictie', events: ['notă'], options: [] }, four()]]));
	a.brain.measures[0].options[0].notes.forEach((n, i) => { n.stem = i; a.relations.stems.push({ id: i, staff: 0, heads: n.heads, x1: 130 + 20 * i, y1: 140, x2: 130 + 20 * i, y2: 70, dir: 'sus' }); a.relations.heads[n.heads[0]].stems = [i]; });
	a.relations.tuplets = [{ stems: [0, 1, 2], p: 3, q: 2, staff: 0 }];
	a.relations.arcs = [{ staff: 0, u0: U(0, 2), u1: U(1, 0), p0: 1.6, p1: 1.6, up: false }];
	a.relations.barlines[1].dotsLeft = true; a.relations.barlines[1].thick = true;
	a.relations.voltas = [{ staff: 0, u0: 17.5, u1: 32.4, n: 1, shut: true }, { staff: 0, u0: 32.6, u1: 47.4, n: 2, shut: false }];
	const blank = sheet([SOL], [[four()]]); blank.staves = []; blank.relations = { staves: [], barlines: [], heads: [], stems: [] }; blank.brain = null;
	const page = (R, no, x) => ({ state: 'gata', turn: 0, no, f: 0, carry: null, R, image: enc('poza ' + no), imageType: 'image/jpeg', ...x });
	return { title: 'Trio „ăâî” ♯', cur: 1, meter: null, per: 0, facts: { parts: [{ clef: 'sol' }], staves: {}, rows: {} }, edits: {},
		files: [{ name: 'trio.pdf', type: 'application/pdf', data: enc('%PDF ținut întreg') }],
		pages: [page(a, 1), page(sheet([SOL, F], [[four()], [four()]]), 2, { turn: 1 }), { state: 'asteapta', turn: 0, no: 3, f: 0 }, page(blank, 4, { state: 'gol' })] };
}
// (câmpurile unei note pe care nu le-a spus nimeni: absente sau scrise cu valoarea lor implicită, tot aia)
const plain = (l) => l && l.map((x) => ({ beam: -1, unread: false, ...x, heads: x.heads.map((h) => ({ sign: null, after: null, near: false, ...h })) }));
const view = (d, s) => cj({ title: d.title, cur: d.cur, meter: d.meter, per: d.per, facts: d.facts, edits: Object.entries(d.edits).map(([k, e]) => [k, { ...e, notes: plain(e.notes) }]), files: d.files.map((f) => [f.name, f.type, [...f.data]]), pages: d.pages.map((p) => [p.state, p.turn, p.no, p.f, p.image && [...p.image]]),
	systems: s.systems.map((y) => [y.staves, y.parts, y.seatSure, y.cols.map((c) => [c.T, c.left, c.right, c.cells.map((m) => m && m.id)])]), measures: s.measures.map((m) => [m.id, m.status, m.why, m.T, plain(m.final), m.pitch, m.options.map((o) => [o.cost, !!o.short, plain(o.notes)]), m.by, m.short, [...m.tieOut]]) });
function trip(what, doc) {
	const s = DOC.buildScore(doc), w = DOC.write(doc, s), b = DOC.bytes(w);
	DOC.check(w); ok(true);
	ok(same(b, DOC.bytes(DOC.write(doc, s))), what + ': scrierea e deterministă');
	const C = cpp('--decode-idsr', b), J = js(b), c = JSON.parse(C.stdout.toString());
	ok(c.ok === true && J.ok === true, `${what}: acceptat de C++ și JS (${c.error || ''}${J.error || ''})`);
	if (!c.ok || !J.ok) return null;
	ok(cj(c) === cj(IDSR.diagnostic(J)), what + ': C++ și JS citesc același document');
	const re = cpp('--recode-idsr', b);
	ok(re.status === 0 && same(re.stdout, b), what + ': rescris de C++ octet cu octet');
	const o = DOC.read(b);
	ok(o.changed === 0 && view(o.doc, o.score) === view(doc, s), `${what}: redeschis identic (${o.changed} măsuri schimbate)`);
	ok(same(DOC.bytes(DOC.write(o.doc, o.score)), b), what + ': redeschis și salvat din nou, aceiași octeți');
	const opt = { title: doc.title, proposals: true, triple: '3/4' };
	ok(EXPORT.musicxml(o.score, opt) === EXPORT.musicxml(s, opt) && same(EXPORT.midi(o.score, opt), EXPORT.midi(s, opt)), what + ': MusicXML și MIDI ies la fel din fișier');
	return { b, J, s };
}
console.log('— dus-întors');
const doc = make(), first = trip('partitura citită', doc);
{
	const m = first.J.scor.measures, col = first.J.scor.systems.flatMap((y) => y.columns);
	ok(first.J.file.minor === 1 && first.J.pages.length === 4 && first.J.files.length === 1, 'v1.1: patru pagini, un fișier de pornire');
	ok(m.some((x) => x.status === 'deschisă' && x.options.length === 3 && !x.resolved) && m.some((x) => x.status === 'dovedită'), 'măsurile dovedite și cele portocalii cu candidații lor sunt în fișier');
	ok(m.some((x) => x.notes.some((n) => n.tuplet && n.tuplet.p === 3 && n.duration === '1/3')), 'trioletul: 1/3 exact');
	ok(m.some((x) => x.notes.some((n) => n.heads.some((h) => h.pitch && h.pitch.tieOut))) && m.some((x) => x.notes.some((n) => n.heads.some((h) => h.pitch && h.pitch.tieIn))), 'ligatura, la ambele capete');
	ok(col.some((c) => c.repeatEnd) && col.filter((c) => c.volta).length === 2, 'repetiția și cele două volte');
	ok(first.J.scor.systems.some((y) => y.parts.join() === '0,2'), 'sistemul cu portativul din mijloc ascuns');
}
console.log('— corecturile omului');
let n = 0;
for (const m of first.s.measures.filter((x) => x.status === 'deschis')) m.options.forEach((o, i) => { n++; trip(`${m.id}, citirea ${i + 1}`, { ...doc, edits: { [m.id]: { notes: o.notes, short: !!o.short, by: { pick: i } } } }); });
ok(n >= 3, 'toate citirile propuse, alese pe rând');
const edit = { notes: [{ on: 0, dur: 2 * D, rest: false, dir: 'sus', heads: [{ pos: 2.5, sign: 'bemol' }] }, { on: 2 * D, dur: 2 * D, rest: true, dir: null, heads: [] }], short: false, by: { edit: true } };
const fixed = trip('o măsură scrisă de mână', { ...doc, edits: { '0:2:1': edit }, facts: { ...doc.facts, staves: { '0:2': { clef: 'fa', fifths: -1 } }, rows: { '1:0': [0, 2] } } });
ok(fixed && fixed.J.scor.measures.some((m) => m.by !== null) && fixed.J.scor.decisions.length === 1, 'decizia omului stă lângă citirea motorului');
trip('o anacruză', { ...doc, edits: { '0:0:0': { notes: edit.notes.slice(0, 1), short: true, by: { edit: true } } } });
{
	// metrul ales după corectură: ea nu mai umple măsura → rămâne scrisă, măsura e deschisă
	const late = { ...doc, meter: '3/4', cur: 0, edits: { '0:2:1': edit }, pages: doc.pages.map((p) => (p.R && p.R.brain ? { ...p, R: { ...p.R, brain: { ...p.R.brain, measures: p.R.brain.measures.map((m) => ({ ...m, T: '3', verdict: 'nedecis', options: [] })) } } } : p)) };
	const r = trip('corectura rămasă în urmă', late);
	ok(r && r.J.scor.decisions.length === 1 && r.s.byId.get('0:2:1').status === 'deschis', 'corectura care nu mai umple măsura nu rămâne verde și nu se pierde');
}
// (paginile de manuscris V1, dacă sunt pe disc: orice hotărâre a Stratului 4 — cap care nu e notă, cerneală care nu e pauză — se salvează)
{
	const dir = require('path').join(__dirname, '..', 'data', 'muscima-pp'), fs = require('fs');
	if (fs.existsSync(dir)) {
		const { decodeGray } = require('../tools/muscima/png.js'), E2 = require('../app/server/engine2.js'), cp = require('child_process');
		for (const f of ['W-01_N-14', 'W-05_N-11', 'W-37_N-13', 'W-38_N-18', 'W-48_N-02'].map((w) => `CVC-MUSCIMA_${w}_D-ideal.png`).filter((f) => fs.existsSync(`${dir}/images/${f}`))) {
			const im = decodeGray(`${dir}/images/${f}`), run = (bin, args, input) => JSON.parse(cp.spawnSync(bin, args, { input, maxBuffer: 1 << 29 }).stdout.toString());
			const R = run(E2.BIN, [], Buffer.concat([Buffer.from(JSON.stringify({ width: im.width, height: im.height, format: 'gray8' }) + '\n'), Buffer.from(im.v.map((x) => 255 - x))]));
			R.brain = run(BIN, ['--brain'], JSON.stringify(R.relations));
			trip(`manuscris ${f.slice(12, 16)}`, { ...doc, title: f, cur: 0, meter: null, edits: {}, facts: { parts: [], staves: {}, rows: {} }, files: [], pages: [{ state: 'gata', turn: 0, no: null, f: null, carry: null, R, image: new Uint8Array([1]), imageType: 'image/png' }] });
		}
	}
}
trip('o partitură încă necitită', { ...doc, cur: 0, facts: { parts: [], staves: {}, rows: {} }, pages: [{ state: 'asteapta', turn: 0, no: 1, f: 0 }] });

console.log('— fișiere stricate');
{
	const base = IDSR.diagnostic(js(fixed.b)), blobs = js(fixed.b);
	// (se strică un câmp al documentului decodat, se scrie la loc cu CRC bun; ambele cititoare refuză la fel)
	const broken = (what, code, f) => {
		const d = structuredClone(blobs); f(d);
		let b; try { b = ENC.encode(d); } catch (e) { return ok(false, `${what}: nu s-a scris: ${e.message}`); }
		const C = JSON.parse(cpp('--decode-idsr', b).stdout.toString()), J = js(b);
		ok(C.ok === false && J.ok === false && C.code === code && J.code === code && C.offset === J.offset && C.error === J.error, `${what}: refuzat la fel (${C.code}: ${C.error} / ${J.code}: ${J.error})`);
	};
	ok(base.pages[0].image.size === 6, 'JSON-ul de diagnostic spune mărimea imaginii, nu octeții');
	const M = (d, st) => d.scor.measures.find((m) => m.status === st);
	broken('o măsură portocalie declarată dovedită', 'valoare', (d) => { M(d, 'deschisă').status = 'dovedită'; });
	broken('o măsură dovedită cu o notă lipsă', 'valoare', (d) => { M(d, 'dovedită').notes.pop(); });
	broken('dovedită fără cheie sigură', 'valoare', (d) => { M(d, 'dovedită').clefSure = false; });
	broken('verificată fără decizie', 'valoare', (d) => { d.scor.decisions = []; });
	broken('două decizii pe aceeași măsură', 'referință', (d) => { d.scor.decisions.push(d.scor.decisions[0]); });
	broken('un cap de notă inexistent', 'referință', (d) => { M(d, 'dovedită').notes[0].heads[0].head = 99999; });
	broken('un fișier de pornire inexistent', 'referință', (d) => { d.pages[0].file = 7; });
	broken('o pagină lipsă', 'referință', (d) => { d.pages.pop(); });
	broken('un portativ fără pagină', 'referință', (d) => { d.scor.pages[1].staves.pop(); });
	// SCOR într-un fișier 1.0; fișier tăiat; un octet schimbat
	const old = Buffer.from(fixed.b); old.writeUInt16LE(0, 6); old.writeUInt32LE(0, 24); old.writeUInt32LE(IDSR.crc32(old), 24);
	const c0 = JSON.parse(cpp('--decode-idsr', old).stdout.toString()), j0 = js(old);
	ok(c0.ok === j0.ok && (c0.ok ? !c0.scor && !j0.scor : c0.code === j0.code), 'v1.0 cu chunk-uri v1.1: tratat la fel de ambele');
	for (const cut of [100, fixed.b.length >> 1, fixed.b.length - 1]) ok(js(fixed.b.subarray(0, cut)).code === 'trunchiat', `tăiat la ${cut}: refuzat`);
	const bit = Buffer.from(fixed.b); bit[bit.length - 9] ^= 1; ok(js(bit).code === 'crc' && refuses(() => DOC.read(bit), /./), 'un octet schimbat: refuzat');
}
console.log(`\nidsr-document: ${pass} verificări trecute, ${fail} eșuate`);
process.exit(fail ? 1 : 0);
