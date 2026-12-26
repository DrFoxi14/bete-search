/* IDSR · Profilul de Scrib: exemplarele se culeg doar din măsuri sigure ori hotărâte de om, profilul trece prin fișier (.scrib) și
   prin `.idsr` (chunk-ul opțional SCRB, citit la fel de C++ și JS, sărit de cititoarele vechi), iar recitirea cu el nu schimbă
   nimic din ce era sigur. Cu paginile V1 pe disc (data/muscima-pp): trei corecturi → recitire, pe pagina adevărată.
     node test/scrib.js   (după engine2/build.sh și port/cpp17/build.sh) */
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const { sheet, SOL, four } = require('./sheet.js');
const SCORE = require('../app/web/score.js'), SCRIBE = require('../app/web/scribe.js'), PROPOSE = require('../app/web/proposals.js'), DOC = require('../app/web/document.js'), IDSR = require('../app/web/idsr-decoder.js'), ENC = require('../app/web/idsr-encoder.js'), PROJECTS = require('../app/web/projects.js'), E2 = require('../app/server/engine2.js');
const BIN = path.join(__dirname, '..', 'port', 'cpp17', 'build', 'idsr'), D = SCORE.DIV;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  ✗ ' + m); } };
const throws = (f, re) => { try { f(); return false; } catch (e) { return re.test(e.message); } };
const same = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
const cpp = (mode, b) => spawnSync(BIN, [mode], { input: Buffer.from(b), maxBuffer: 1 << 28 });

(async () => {
	console.log('— culesul exemplarelor');
	const orange = { verdict: 'nedecis', events: ['notă', 'notă', 'notă'], options: [[['0', '1', 2], ['1', '3', 1]], [['0', '2', 2], ['2', '2', 1]]] };
	const R = sheet([SOL], [[four(), orange, four(1)]]);
	R.relations.heads.forEach((h) => { h.u = (h.x - 50) / 20; });
	const G = R.relations, mark = (k, i) => `${k}:12:10:${String.fromCharCode(65 + i % 26).repeat(20)}`;
	R.scribe = { marks: G.heads.map((h) => ({ m: mark('H', h.id), head: h.id })), pen: { w: 0.12, lean: 0.1, spread: 0.02, head: 0.6, shift: 0 }, rungs: [] };
	const doc = { title: 'ciornă', cur: 0, meter: null, per: 0, facts: { parts: [], staves: {}, rows: {} }, edits: {}, files: [], pages: [{ state: 'gata', turn: 0, no: null, f: null, carry: null, R, image: new Uint8Array([1, 2, 3]), imageType: 'image/jpeg' }] };
	let s = DOC.buildScore(doc);
	const green = s.measures.filter((m) => m.status === 'dovedit'), open = s.measures.find((m) => m.status === 'deschis');
	ok(green.length === 2 && !!open, 'pagina de probă: două măsuri sigure, una deschisă');
	const heads = new Set(green.flatMap((m) => m.final.flatMap((n) => n.heads.map((h) => h.id)))), l0 = SCRIBE.harvest(doc, s);
	ok(l0.length === heads.size && l0.every((a) => a.k === 'H' && a.by === 0), `doar capetele măsurilor sigure (${l0.length} din ${G.heads.length})`);
	ok(!SCRIBE.worth(doc, s, 0), 'o pagină singură, neatinsă de om, n-are ce învăța');
	doc.edits[open.id] = { notes: open.options[1].notes, short: false, by: { pick: 1 } };
	s = DOC.buildScore(doc);
	const l1 = SCRIBE.harvest(doc, s);
	ok(l1.length > l0.length && l1.filter((a) => a.by).every((a) => a.k === 'O'), 'măsura hotărâtă de om dă exemplare cu numele din notele ei (doimi)');
	ok(SCRIBE.worth(doc, s, 0), 'după o corectură, pagina are ce învăța');

	console.log('— profilul');
	const P = SCRIBE.gather(doc, s);
	ok(SCRIBE.header(P) === SCRIBE.header(SCRIBE.gather(doc, s)), 'determinist');
	ok(SCRIBE.gather({ ...doc, scribe: { name: 'Ană' } }, s).name === 'Ană', 'numele scribului rămâne când profilul crește');
	const flood = SCRIBE.profile(null, [...Array(300)].map((_, i) => ({ k: 'H', m: `12:10:${i}`, by: i === 299 ? 1 : 0 })), null, null);
	ok(flood.marks.length === 48 && flood.marks[0].by === 1, 'cel mult 48 de un fel, întâi cele hotărâte de om');
	ok(SCRIBE.profile({ marks: [{ k: 'b', m: '5:9:A', by: 0 }] }, [{ k: '#', m: '5:9:A', by: 1 }], null, null).marks.map((a) => a.k).join() === '#', 'același desen cu două nume: rămâne cel spus de om');
	const back = SCRIBE.parse(SCRIBE.text({ ...P, name: 'Ană' }));
	ok(back.name === 'Ană' && SCRIBE.header(back) === SCRIBE.header(P), 'fișierul .scrib: dus-întors');
	ok(throws(() => SCRIBE.parse('{}'), /profil de scrib/) && throws(() => SCRIBE.parse('x'), /profil de scrib/), 'alt fișier: refuzat');
	ok(SCRIBE.parse(JSON.stringify({ idsr: 'profil-scrib', v: 1, marks: [{ k: 'H', m: '1:1:"},{' }, { k: 'Z', m: '1:1:A' }, { k: 'H', m: '6:1:A' }] })).marks.length === 1, 'exemplarele cu altă formă nu ajung la motor');

	console.log('— recitirea');
	const better = structuredClone(R), T = better.brain.measures[1];
	Object.assign(T, { verdict: 'dovedit', options: [T.options[1]] }); better.brain.events.forEach((e) => { if (T.events.includes(e.id)) e.duration = e.duration || '2'; });
	doc.edits = {}; s = DOC.buildScore(doc);
	const got = SCRIBE.learn(doc, s, 0, better);
	ok(Object.keys(got).join() === open.id && got[open.id].notes, 'recitirea umple doar măsura deschisă');
	doc.scribe = { ...P, name: 'Ană' }; doc.learned = got;
	const s2 = DOC.buildScore(doc), m2 = s2.byId.get(open.id);
	ok(m2.status === 'dovedit' && m2.learned && green.every((m) => s2.byId.get(m.id).status === 'dovedit'), 'măsura deschisă devine sigură, celelalte rămân');
	doc.edits[open.id] = { notes: open.options[0].notes, short: false, by: { pick: 0 } };
	ok(DOC.buildScore(doc).byId.get(open.id).status === 'verificat', 'hotărârea omului trece înaintea a ce s-a învățat');
	ok(!Object.keys(SCRIBE.learn(doc, DOC.buildScore(doc), 0, better)).length, 'o măsură hotărâtă de om nu se mai schimbă');
	doc.edits = {};

	console.log('— în .idsr');
	const w = DOC.write(doc, s2), b = DOC.bytes(w), J = IDSR.decode(b), C = JSON.parse(cpp('--decode-idsr', b).stdout.toString());
	ok(C.ok && C.chunks.some((c) => c.tag === 'SCRB' && c.known) && JSON.stringify(C.scribe) === JSON.stringify(JSON.parse(JSON.stringify(J.scribe))), `SCRB citit la fel de C++ și JS (${C.error || ''})`);
	const re = cpp('--recode-idsr', b); ok(re.status === 0 && same(re.stdout, b) && same(ENC.encode(J), b), 'rescris octet cu octet de amândouă');
	const o = DOC.read(b);
	ok(o.changed === 0 && o.score.byId.get(open.id).learned && SCRIBE.header(o.doc.scribe) === SCRIBE.header(P) && same(DOC.bytes(DOC.write(o.doc, o.score)), b), 'redeschis: aceleași măsuri, același profil, aceiași octeți');
	const bare = DOC.bytes(DOC.write({ ...doc, scribe: null, learned: {} }, DOC.buildScore({ ...doc, scribe: null, learned: {} })));
	ok(!IDSR.decode(bare).chunks.some((c) => c.tag === 'SCRB'), 'fără profil, fișierul e cel dinainte (niciun chunk nou)');
	// (un cititor de dinainte: SCRB e un chunk necunoscut, sărit)
	const old = Buffer.from(b), at = J.chunks.find((c) => c.tag === 'SCRB').offset; old.write('XCRB', at); old.writeUInt32LE(0, 24); old.writeUInt32LE(IDSR.crc32(old), 24);
	const oj = IDSR.decode(old), oc = JSON.parse(cpp('--decode-idsr', old).stdout.toString()); ok(oc.ok && oj.scor.measures.length === 3 && oj.scribe === undefined, 'cine nu cunoaște chunk-ul îl sare și citește partitura');
	const twice = structuredClone(J); let bad = null; try { bad = IDSR.decode(ENC.assemble(w.file, [...w.core, ...w.pages, ...w.files, ...w.tail, ...w.tail])); } catch (e) { bad = e.code; } void twice; ok(bad === 'chunk', 'două profile în același fișier: refuzat');
	const store = PROJECTS.projects(PROJECTS.memoryStore());
	doc.id = undefined; await store.save(doc, w); ok(same(DOC.bytes(DOC.write((await store.load(doc.id)).doc, s2)), b), 'salvarea automată păstrează profilul');
	await store.keepScribe(back); await store.keepScribe({ ...back, name: 'Ion' }); await store.dropScribe('Ion');
	ok((await store.scribes()).map((x) => x.name).join() === 'Ană', 'profilurile ținute minte, după nume');

	console.log('— propunerile');
	ok(PROPOSE.spacing([[{ on: 0, u: 0 }, { on: D, u: 4 }, { on: 2 * D, u: 8 }, { on: 3 * D, u: 12 }]])[D] === 4, 'spațierea scribului: câți S după o pătrime');
	ok(DOC.buildScore({ ...doc, edits: {}, learned: {} }).byId.get(open.id).options.every((x) => SCORE.endOf(x.notes) === 4 * D || x.short), 'fiecare variantă umple măsura');

	const page = path.join(__dirname, '..', 'data', 'muscima-pp', 'images');
	const f = fs.existsSync(page) && fs.readdirSync(page).find((x) => /W-27_N-03/.test(x));
	if (f) {
		console.log('— trei corecturi pe o pagină scrisă de mână (V1, W-27)');
		const { decodeGray } = require('../tools/muscima/png.js'); E2.ensure();
		const im = decodeGray(path.join(page, f)), v = Buffer.from(im.v.map((x) => 255 - x)), read = async (P) => { const r = JSON.parse(await E2.run(im.width, im.height, v, 'gray8', P ? SCRIBE.ask(P) : {})); r.relations.staves[0].clef = null; r.relations.staves[0].fifths = null; r.brain = JSON.parse(JSON.stringify(await E2.brain(r.relations, null))); return r; };
		const d = { pages: [{ state: 'gata', R: await read() }], meter: null, per: 0, facts: { parts: [], staves: {}, rows: {} }, edits: {} }, one = DOC.buildScore(d);
		const n = (x) => x.measures.filter(SCRIBE.solved).length;
		// (cheia primului rând e ascunsă anume, ca necitită: omul o spune, și confirmă trei măsuri a căror primă variantă e cea bună)
		d.facts.staves['0:0'] = { clef: 'sol', fifths: 0 };
		const two = DOC.buildScore(d);
		for (const m of two.measures.filter((x) => !SCRIBE.solved(x) && x.options.length).slice(0, 3)) d.edits[m.id] = { notes: m.options[0].notes, short: !!m.options[0].short, by: { pick: 0 } };
		const three = DOC.buildScore(d), Q = SCRIBE.gather(d, three), l = SCRIBE.learn({ ...d, scribe: Q }, three, 0, await read(Q));
		const four4 = DOC.buildScore({ ...d, scribe: Q, learned: l });
		ok(n(two) > n(one), `cheia spusă o dată rezolvă rândul (${n(one)} → ${n(two)} măsuri sigure)`);
		ok(n(four4) >= n(three) && three.measures.every((m) => !SCRIBE.solved(m) || JSON.stringify(four4.byId.get(m.id).final) === JSON.stringify(m.final)), `recitirea nu schimbă nicio măsură sigură (${n(three)} → ${n(four4)})`);
	}
	console.log(`\nscrib: ${pass} verificări trecute, ${fail} eșuate`);
	process.exit(fail ? 1 : 0);
})();
