/* IDSR · testul produsului: contractul Stratului 4 cu cele mai bune trei citiri → partitura întreagă (app/web/score.js) →
   alegerea omului → MusicXML și MIDI (app/web/export.js). Fără browser și fără date din afara depozitului; clicurile,
   PDF-ul cu mai multe pagini și descărcarea le încearcă test/app-e2e.js.
   Rulare: node test/produs.js */
'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..');
const engine2 = require(path.join(ROOT, 'app/server/engine2.js'));
const SCORE = require(path.join(ROOT, 'app/web/score.js')), EXPORT = require(path.join(ROOT, 'app/web/export.js')), NOTATION = require(path.join(ROOT, 'app/web/notation.js'));
const { check, parse } = require('./musicxml-check.js');
const SCN = require('./pentest-scenes.js');
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('  EȘEC: ' + msg); } };
const D = SCORE.DIV;

// notele unui fișier MIDI (format 1), după timp: [{ on, dur, midi }] în tici
function readMidi(b) {
	const u32 = (o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0, tag = (o) => String.fromCharCode(...b.slice(o, o + 4));
	if (tag(0) !== 'MThd' || u32(4) !== 6) throw new Error('antet MIDI');
	const n = (b[10] << 8) | b[11], out = [];
	let o = 14;
	for (let t = 0; t < n; t++) {
		if (tag(o) !== 'MTrk') throw new Error('pista ' + t);
		const end = o + 8 + u32(o + 4); o += 8;
		let at = 0, last = false; const on = new Map();
		while (o < end) {
			let d = 0, c; do { c = b[o++]; d = (d << 7) | (c & 127); } while (c & 128);
			at += d;
			const s = b[o++];
			if (s === 255) { const ty = b[o++]; let l = 0; do { c = b[o++]; l = (l << 7) | (c & 127); } while (c & 128); o += l; last = ty === 47; continue; }
			if ((s & 240) === 192) { o++; continue; }
			const p = b[o]; o += 2;
			const k = (s & 15) + ':' + p;
			if ((s & 240) === 144) { if (!on.has(k)) on.set(k, []); on.get(k).push(at); }
			else { const l = on.get(k); if (!l || !l.length) throw new Error('sfârșit fără început'); const a = l.shift(); out.push({ on: a, dur: at - a, midi: p }); }
		}
		if (o !== end || !last || [...on.values()].some((l) => l.length)) throw new Error('pista ' + t + ' neîncheiată');
	}
	if (o !== b.length) throw new Error('octeți în plus');
	return out;
}
function valid(what, score, opts) {
	const x = EXPORT.musicxml(score, opts), c = check(x);
	ok(!c.errors.length, `${what}: MusicXML ${c.errors.slice(0, 4).join(' | ')}`);
	let m = [];
	try { m = readMidi(EXPORT.midi(score, opts)); ok(true); } catch (e) { ok(false, `${what}: MIDI ${e.message}`); }
	return { xml: x, c, midi: m };
}

// o pagină scrisă de mână în contract: portative cu bare comune, măsuri cu verdictul și citirile date
function sheet(staves, measures, o = {}) {
	const S = 20, W = 100 + 300 * measures[0].length, G = { staves: [], barlines: [], heads: [], stems: [] }, R = { width: W + 100, height: 200 * staves.length + 100, calib: { S }, staves: [], relations: G, brain: { measures: [], events: [], rank: [] } };
	staves.forEach((f, k) => { const y = 100 + 200 * k; R.staves.push({ S, x0: 50, x1: W, lines: [0, 1, 2, 3, 4].map((l) => ({ th: 2, pts: [[50, y + l * S], [W, y + l * S]] })) }); G.staves.push(f); });
	for (let i = 0; i < measures[0].length; i++) { const x = 100 + 300 * (i + 1); if (o.apart) staves.forEach((_, k) => G.barlines.push({ id: G.barlines.length, x1: x, x2: x, y1: 100 + 200 * k, y2: 180 + 200 * k, staves: [k] })); else G.barlines.push({ id: i, x1: x, x2: x, y1: 100, y2: 180 + 200 * (staves.length - 1), staves: staves.map((_, k) => k) }); }
	G.barlines.forEach((b) => { b.u = Object.fromEntries(b.staves.map((k) => [k, (b.x1 - 50) / S])); });
	measures.forEach((row, k) => row.forEach((m, i) => {
		const bar = (j) => (j < 0 ? null : o.apart ? j * staves.length + k : j);
		const note = (n) => { const [on, duration, pos, sign] = n, h = pos == null ? [] : [].concat(pos).map((p) => { G.heads.push({ pos: p, x: 120 + 300 * i + 60 * SCORE.ticks(on) / D, u: 0, ...(sign ? { sign } : {}) }); return G.heads.length - 1; }); return { event: null, stem: null, heads: h, rest: pos == null, duration, on, dir: 'sus', u: 0 }; };
		const ev = (m.events || []).map((kind) => { R.brain.events.push({ id: R.brain.events.length, stem: null, heads: [], kind, duration: null }); return R.brain.events.length - 1; });
		R.brain.measures.push({ staff: k, index: i, bars: [bar(i - 1), bar(i)], verdict: m.verdict || 'dovedit', rule: m.rule, T: m.T === undefined ? '4' : m.T, assumed: !!m.assumed, events: ev, options: (m.options || [m.notes]).map((l, q) => ({ cost: q, dropped: [], notes: l.map(note) })) });
	}));
	return R;
}
const SOL = { clef: 'sol', fifths: 0 }, four = (p = 2) => ({ notes: [0, 1, 2, 3].map((i) => [String(i), '1', p]) });

(async () => {
	console.log('— partitura din contract');
	{
		// pian: portativele legate = o partidă; armura cu doi diezi; alterația ține până la bară; două voci; acord
		const R = sheet([{ clef: 'sol', fifths: 2 }, { clef: 'fa', fifths: 2 }], [
			[{ notes: [['0', '1', 3.5], ['1', '1', 3.5, 'becar'], ['2', '1', 3.5], ['3', '1', [4, 3, 2]]] }, { notes: [['0', '1', 3.5], ['1', '3', 0]] }],
			[{ notes: [['0', '4', 2], ['0', '1', 0], ['1', '3', 0]] }, { notes: [['0', '3/2', 2], ['3/2', '1/2', null], ['2', '2', null]] }]]);
		const s = SCORE.build({ pages: [R], facts: {}, edits: {} });
		ok(s.width === 2 && s.systems.length === 1 && s.systems[0].cols.length === 2 && s.measures.every((m) => m.status === 'dovedit'), 'pian: un sistem, două măsuri dovedite');
		const p = s.byId.get('0:0:0').pitch.flat().map((x) => x.midi);
		ok(p.join() === '66,65,65,64,67,71', 'armura, becarul și persistența lui în măsură: ' + p);
		ok(s.byId.get('0:0:1').pitch[0][0].midi === 66, 'bara șterge alterația');
		const { c, midi } = valid('pian', s, {});
		ok(c.parts === 1 && c.measures === 2 && c.notes.length === 12, `pian: o partidă, ${c.notes.length} note`);
		ok(midi.length === 12 && midi.map((n) => n.midi).sort().join() === c.notes.map((n) => n.midi).sort().join(), 'MIDI = notele din MusicXML');
	}
	{
		// trei portative = trei partide; o măsură nerezolvată iese ca pauză cu text, nu ca propunere tăcută
		const open = { verdict: 'nedeterminat', events: ['notă'], options: [[['0', '4', 2]], [['0', '2', 2], ['2', '2', 1]]] };
		const doc = { pages: [sheet([SOL, SOL, { clef: 'fa', fifths: 0 }], [[four(), open], [four(), four()], [four(), four()]]), null], facts: {}, edits: {} };
		let s = SCORE.build(doc);
		const m = s.byId.get('0:0:1');
		ok(m.status === 'deschis' && m.options.length === 2, 'nedeterminat: portocalie, cu citirile ei');
		let v = valid('trei partide', s, {});
		ok(v.c.parts === 3 && v.c.notes.length === 20 && /măsura 2: necitită/.test(v.xml), 'nerezolvata: pauză cu text');
		v = valid('cu propuneri', s, { proposals: true });
		ok(v.c.notes.length === 21 && /neverificat/.test(v.xml) && /<note color=/.test(v.xml), 'propunerea: colorată și etichetată');
		doc.edits[m.id] = { notes: m.options[1].notes, short: false, by: { pick: 1 } };
		s = SCORE.build(doc); v = valid('după alegere', s, {});
		ok(s.byId.get(m.id).status === 'verificat' && v.c.notes.length === 22 && !/necitită|neverificat/.test(v.xml), 'un click: verificată, în export');
		ok(NOTATION.draw(m.options[1].notes, m.ctx, m.T, { time: '4/4' }).split('<ellipse').length === 3, 'desenul variantei: două capete');
		delete doc.edits[m.id];
		ok(SCORE.build(doc).byId.get(m.id).status === 'deschis', 'înapoi: iar portocalie');
	}
	{
		// ce nu s-a citit nu e completat în tăcere
		const doc = { pages: [sheet([{}], [[four()]])], facts: {}, edits: {} };
		let s = SCORE.build(doc);
		ok(s.measures[0].status === 'inaltime' && EXPORT.missing(s).join() === '0', 'fără cheie: înălțime nesigură, exportul cere cheia');
		doc.facts.parts = [{ clef: 'do3', fifths: 0 }]; s = SCORE.build(doc);
		ok(s.measures[0].status === 'dovedit' && s.measures[0].pitch[0][0].midi === 60 && !EXPORT.missing(s).length, 'cheia do spusă de om: linia 3 = do central');
		const loose = sheet([SOL], [[{ verdict: 'rezolvat-prin-ecuație', events: ['notă', 'pauză'], notes: [['0', '3', 2], ['3', '1', null]] }]]);
		ok(SCORE.build({ pages: [loose], facts: {}, edits: {} }).measures[0].status === 'deschis', 'semn necitit cu durata doar din sumă: o confirmă omul');
		const nec = sheet([SOL], [[{ notes: [['0', '4', 2, 'necitit']] }]]);
		ok(SCORE.build({ pages: [nec], facts: {}, edits: {} }).measures[0].status === 'inaltime', 'alterație necitită: înălțime nesigură');
	}
	{
		// metrul se schimbă între pagini; anacruza spusă de om; 6/8 din grupele de trei
		const three = { T: '3', notes: [0, 1, 2].map((i) => [String(i), '1', 2]) }, doc = { pages: [sheet([SOL], [[four(), four()]]), sheet([SOL], [[three, three]])], facts: {}, edits: {} };
		let s = SCORE.build(doc);
		let v = valid('metru schimbat', s, {});
		ok(v.xml.split('<time>').length === 3 && v.c.measures === 4 && /new-page/.test(v.xml), 'două pagini, două metre');
		doc.edits['0:0:0'] = { notes: [{ on: 0, dur: D, rest: false, dir: 'sus', heads: [{ pos: 2, sign: null }] }], short: true, by: { edit: true } };
		s = SCORE.build(doc); v = valid('anacruză', s, {});
		ok(/<measure number="0" implicit="yes">/.test(v.xml) && v.midi.some((n) => n.on === D), 'anacruza: măsura 0, următoarea începe după o pătrime');
		const d6 = { pages: [sheet([SOL], [[three, three]])], facts: {}, edits: {} };
		ok(SCORE.threeOrSix(d6, SCORE.build(d6)) === '3/4', 'trei pătrimi: 3/4');
		const beams = sheet([SOL], [[{ T: '3', notes: [0, 1, 2, 3, 4, 5].map((i) => [i + '/2', '1/2', 2]) }]]), G = beams.relations;
		G.beamGroups = [[0, 1, 2], [3, 4, 5]]; beams.brain.measures[0].options[0].notes.forEach((n, i) => { n.stem = i; });
		const e6 = { pages: [beams], facts: {}, edits: {} };
		ok(SCORE.threeOrSix(e6, SCORE.build(e6)) === '6/8', 'optimi legate trei câte trei: 6/8');
	}
	console.log('— triolete, ligaturi, repetiții, portative lipsă');
	const place = (R) => { R.relations.heads.forEach((h) => { h.u = (h.x - 50) / 20; }); return R; }, U = (i, q) => (120 + 300 * i + 60 * q - 50) / 20;
	{
		// un triolet de optimi, unul cu pătrime + optime: durate exacte, cifra o singură dată pe grupă
		const R = place(sheet([SOL], [[{ T: '3', notes: [['0', '1/3', 2], ['1/3', '1/3', 1.5], ['2/3', '1/3', 1], ['1', '2/3', 2], ['5/3', '1/3', 2], ['2', '1', 2]] }]]));
		R.brain.measures[0].options[0].notes.forEach((n, i) => { n.stem = i; });
		R.relations.tuplets = [{ stems: [0, 1, 2], p: 3, q: 2, staff: 0 }, { stems: [3, 4], p: 3, q: 2, staff: 0 }];
		const s = SCORE.build({ pages: [R], facts: {}, edits: {} }), m = s.measures[0], g = SCORE.groups(m.final), v = valid('triolete', s, {});
		ok(m.status === 'dovedit' && m.final.map((n) => n.dur).join() === '320,320,320,640,320,960', 'trioletul: durate exacte ' + m.final.map((n) => n.dur));
		ok(g.map((x) => (x ? (x.start ? '[' : '') + x.p + (x.stop ? ']' : '') : '-')).join(' ') === '[3 3 3] [3 3] -', 'grupele: ' + g.map((x) => (x ? x.p : '-')));
		ok(v.xml.split('<time-modification>').length === 6 && v.xml.split('<tuplet ').length === 5 && /<type>quarter<\/type><time-modification>/.test(v.xml.replace(/\s*\n\s*/g, '')), 'MusicXML: time-modification pe cinci note, două grupe');
		ok(v.midi.map((n) => n.dur).join() === '320,320,320,640,320,960', 'MIDI: duratele trioletului');
		const svg = NOTATION.draw(m.final, m.ctx, m.T, { time: '3/4', ties: m });
		ok(svg.split('>3</text>').length >= 3 && NOTATION.nameOf(m.final[3], m.T, g[3]) === 'pătrime de triolet', 'desenul: cifra 3 pe fiecare grupă; ' + NOTATION.nameOf(m.final[3], m.T, g[3]));
	}
	{
		// legată peste bară (nota ținută ia diezul celei dinainte), legată în măsură, și un arc de frazare care nu leagă nimic
		const make = () => { const R = place(sheet([SOL], [[{ notes: [['0', '2', 1], ['2', '1', 1], ['3', '1', 2, 'diez']] }, { notes: [['0', '1', 2], ['1', '1', 3], ['2', '2', 2]] }]])); R.relations.arcs = [{ staff: 0, u0: U(0, 3), u1: U(1, 0), p0: 2.6, p1: 2.6, up: false }, { staff: 0, u0: U(0, 0), u1: U(0, 2), p0: 1.6, p1: 1.6, up: false }, { staff: 0, u0: U(1, 1), u1: U(1, 2), p0: 3.6, p1: 2.6, up: false }]; return R; };
		const doc = { pages: [make()], facts: {}, edits: {} }, s = SCORE.build(doc), v = valid('ligaturi', s, {}), P = s.byId.get('0:0:1').pitch;
		ok(v.xml.split('<tie type="start"/>').length === 3 && v.xml.split('<tie type="stop"/>').length === 3, 'două ligaturi, arcul de frazare nu leagă');
		ok(P[0][0].midi === 72 && P[2][0].midi === 71, `nota ținută păstrează diezul, următoarea nu: ${P[0][0].midi}, ${P[2][0].midi}`);
		ok(v.midi.length === 4 && v.midi.map((n) => n.dur).sort((a, b) => a - b).join() === '960,1920,1920,2880', 'MIDI: notele legate sună o dată: ' + v.midi.map((n) => n.dur));
		const notes = JSON.parse(JSON.stringify(s.byId.get('0:0:0').final)); notes[2].heads[0].tie = false;
		doc.edits['0:0:0'] = { notes, short: false, by: { edit: true } };
		ok(valid('ligatură scoasă', SCORE.build(doc), {}).xml.split('<tie type="start"/>').length === 2, 'omul scoate ligatura');
	}
	{
		// |: 1 | volta 1 :| volta 2 |  → 1 2 1 3, iar MIDI o cântă desfășurat
		const R = place(sheet([SOL], [[four(1), four(2), four(3)]]));
		R.relations.barlines[1].dotsLeft = true; R.relations.barlines[1].thick = true;
		R.relations.voltas = [{ staff: 0, u0: 17.5, u1: 32.4, n: 1, shut: true }, { staff: 0, u0: 32.6, u1: 47.4, n: 2, shut: false }];
		const s = SCORE.build({ pages: [R], facts: {}, edits: {} }), v = valid('repetiție', s, {});
		ok(/<repeat direction="backward"\/>/.test(v.xml) && v.xml.split('<ending ').length === 5, 'repetiția și cele două volte');
		ok(v.midi.length === 16 && [0, 4, 8, 12].map((i) => v.midi[i].midi).join() === '74,71,74,67', 'MIDI: 1 2 1 3: ' + [0, 4, 8, 12].map((i) => v.midi[i] && v.midi[i].midi));
	}
	{
		// trei portative cu chei diferite, apoi un rând fără cel din mijloc: pauze pe el, notele rămân la partida lor
		const C = { clef: 'do3', fifths: 0 }, F = { clef: 'fa', fifths: 0 }, doc = { pages: [sheet([SOL, C, F], [[four()], [four()], [four()]]), sheet([SOL, F], [[four()], [four()]])], facts: {}, edits: {} };
		let s = SCORE.build(doc), v = valid('portativ ascuns', s, {});
		ok(s.width === 3 && s.systems[1].parts.join() === '0,2' && s.systems[1].seatSure && v.c.parts === 3 && v.c.notes.length === 20, 'rândul fără portativul din mijloc: ' + s.systems[1].parts);
		// toate cheile la fel: nu se știe care lipsește → albastru, până spune omul
		const same = { pages: [sheet([SOL, SOL, SOL], [[four()], [four()], [four()]]), sheet([SOL, SOL], [[four()], [four()]])], facts: {}, edits: {} };
		s = SCORE.build(same);
		ok(!s.systems[1].seatSure && s.systems[1].seats.length === 3 && s.byId.get('1:0:0').status === 'inaltime', 'portativul lipsă nesigur: întreabă, nu ghicește');
		same.facts.rows = { '1:0': [1, 2] }; s = SCORE.build(same);
		ok(s.systems[1].parts.join() === '1,2' && s.byId.get('1:0:0').status === 'dovedit', 'omul spune care sunt');
	}
	{
		// armura nouă după o bară: pe un portativ citită, pe altul scăpată, pe altul citită pe jumătate; rândul următor o confirmă
		const K = (f) => ({ clef: 'sol', fifths: f }), rows = (last) => { const a = sheet([K(-2), K(-2), K(-2)], [[four(), four(3.5)], [four(), four(3.5)], [four(), four(3.5)]]); a.relations.staves[0].keys = [{ u: 17.5, f: 3 }]; a.relations.staves[2].keys = [{ u: 17.5, f: 2 }]; a.relations.barlines.forEach((b) => { b.u = [0, 1, 2].map(() => (b.x1 - 50) / 20); }); return { pages: [a, ...(last ? [sheet([K(3), K(3), K(3)], [[four(), four()], [four(), four()], [four(), four()]]), sheet([K(3), K(3), K(3)], [[four()], [four()], [four()]])] : [])], facts: {}, edits: {} }; };
		let s = SCORE.build(rows(true));
		ok([0, 1, 2].every((k) => s.byId.get(`0:${k}:1`).pitch[0][0].midi === 66 && s.byId.get(`0:${k}:1`).status === 'dovedit' && s.byId.get(`0:${k}:0`).pitch[0][0].midi === 70), 'armura nouă, confirmată de rândul următor, pe toate portativele: ' + [0, 1, 2].map((k) => s.byId.get(`0:${k}:1`).pitch[0][0].midi));
		s = SCORE.build(rows(false));
		ok([0, 1, 2].every((k) => s.byId.get(`0:${k}:1`).status === 'inaltime'), 'armura nouă neconfirmată: înălțimi nesigure pe tot sistemul, nu verzi');
	}
	{
		// cheia ori armura schimbată undeva pe rând și scăpată: rândul următor începe cu alta → înălțimile rândului nu mai sunt sigure
		const row = (f) => sheet([f], [[four(), four()]]), F = { clef: 'fa', fifths: 0 }, st = (pages, facts = {}) => { const s = SCORE.build({ pages, facts, edits: {} }); return s.systems.map((y, q) => y.cols.map((c) => c.cells[0].status).join()).join(' | '); };
		ok(st([row(SOL), row(SOL)]) === 'dovedit,dovedit | dovedit,dovedit', 'aceeași cheie pe rândul următor: verde');
		ok(st([row(SOL), row(F)]).startsWith('inaltime,inaltime | dovedit'), 'altă cheie pe rândul următor, schimbarea necitită: albastru; ' + st([row(SOL), row(F)]));
		const read = row(SOL); read.relations.staves[0].turns = [{ u: 17.5, clef: 'fa' }];
		ok(st([read, row(F)]).startsWith('dovedit,dovedit'), 'schimbarea citită explică rândul următor: verde; ' + st([read, row(F)]));
	}
	console.log('— proiectele salvate');
	{
		const PROJECTS = require(path.join(ROOT, 'app/web/projects.js'));
		let t = 1000;
		const mem = PROJECTS.memoryStore(), S = PROJECTS.projects(mem, () => t++), R = sheet([SOL], [[four(), four()]]);
		const doc = { title: 'Sonată', cur: 1, meter: '4/4', per: 0, facts: { parts: [{ clef: 'sol' }], staves: {}, rows: {} }, edits: {}, files: 1, pages: [{ state: 'gata', turn: 0, no: 1, f: 0, R, image: new Blob(['x']) }, { state: 'citesc', turn: 1, no: 2, f: 0 }] };
		S.create(doc, [new Blob(['pdf'])]); doc.pages.forEach((_, k) => S.savePage(doc, k)); S.save(doc, { ok: 2, n: 2, read: 1 });
		doc.edits['0:0:1'] = { notes: [{ on: 0, dur: 4 * D, rest: true, dir: null, heads: [] }], short: false, by: { edit: true } };
		S.save(doc, { ok: 2, n: 2, read: 1 }); doc.edits = {}; // (ce se schimbă după salvare nu ajunge în ea)
		await S.idle();
		const d = await PROJECTS.projects(mem).load(doc.id);
		ok(d && d.title === 'Sonată' && d.cur === 1 && d.meter === '4/4' && d.facts.parts[0].clef === 'sol' && d.pages.length === 2, 'redeschis după închidere');
		ok(d.pages[1].state === 'asteapta' && d.pages[1].turn === 1 && await d.pages[1].file.text() === 'pdf', 'pagina pe jumătate citită se citește din fișierul păstrat');
		ok(SCORE.build({ ...d, pages: d.pages.map((p) => p.R) }).byId.get('0:0:1').status === 'verificat', 'corecția omului e la locul ei');
		const other = { ...doc, title: 'Alta', edits: {} }; S.create(other, [new Blob(['b'])]); S.save(other, {}); await S.idle();
		ok((await S.list()).map((p) => p.title).join() === 'Alta,Sonată', 'lista: cea mai nouă întâi');
		await S.remove(doc.id);
		ok((await S.list()).length === 1 && (await mem.all('pagini')).length === 0 && (await mem.all('fisiere')).length === 1, 'ștergerea ia și paginile, și fișierul, doar ale ei');
		const bad = PROJECTS.projects({ ...PROJECTS.memoryStore(), put: async () => { throw new Error('plin'); } });
		await bad.save(doc, {}).catch(() => {});
		ok(bad.error() && bad.error().message === 'plin', 'salvarea eșuată se vede');
	}
	console.log('— verificatorul prinde fișierele stricate');
	{
		const x = EXPORT.musicxml(SCORE.build({ pages: [sheet([SOL], [[four(), four()]])], facts: {}, edits: {} }), {});
		const broken = { 'durată': x.replace('<duration>960<', '<duration>900<'), 'etichetă': x.replace('</note>', ''), 'notă lipsă': x.replace(/<note>.*?<\/note>\n?/, ''), 'înălțime': x.replace('<step>B<', '<step>H<'), 'ordine': x.replace(/(<pitch>.*?<\/pitch>)(<duration>\d+<\/duration>)/, '$2$1'), 'tip': x.replace('<type>quarter<', '<type>half<') };
		for (const [k, b] of Object.entries(broken)) ok(b !== x && check(b).errors.length > 0, 'neprins: ' + k);
		ok(parse(EXPORT.musicxml(SCORE.build({ pages: [sheet([SOL], [[four()]])], facts: {}, edits: {} }), { title: 'A & <B> "C"' })).kids.length > 0, 'titlul cu semne speciale');
	}
	console.log('— motorul: cele mai bune trei citiri');
	for (const [name, sc] of Object.entries(SCN.SYNTH)) {
		const d = SCN.build('SINT-produs', name, sc.cfg), g = Buffer.from(Array.from(d.gray, (v) => Math.round(v * 255)));
		engine2.ensure();
		const raw = JSON.parse(await engine2.run(d.w, d.h, g, 'gray8'));
		// scena curată se citește într-un singur fel; cu o pată pe câte un cap, unele măsuri rămân cu mai multe citiri
		const pages = [raw, ...await Promise.all(raw.relations.heads.slice(0, 9).map((h) => {
			const q = Buffer.from(g), S = raw.staves[0].S;
			for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) if (g[y * d.w + x] < 200 && (x + y) % 2 && Math.hypot(x - h.x, y - h.y) < 0.25 * S) q[y * d.w + x] = 255;
			return engine2.run(d.w, d.h, q, 'gray8').then(JSON.parse);
		}))];
		let many = 0;
		for (const meter of [null, '4/4']) for (const [at, raw] of pages.entries()) {
			const b = await engine2.brain(raw.relations, meter), w = name + ' ' + (meter || 'fără metru') + (at ? ' pata ' + at : '');
			ok(!b.error && b.measures.length > 0, w + ': ' + b.error);
			ok(b.measures.every((m) => m.options.length <= 3 && m.options.every((o, i) => !i || o.cost >= m.options[i - 1].cost)), w + ': cel mult trei, în ordinea costului');
			many += b.measures.some((m) => m.options.length > 1);
			ok(b.measures.every((m) => new Set(m.options.map((o) => JSON.stringify(o.notes.map((n) => [n.on, n.duration, n.rest, n.heads])))).size === m.options.length), w + ': citirile sunt diferite');
			ok(b.measures.every((m) => m.T == null || m.options.every((o) => SCORE.endOf(o.notes.map((n) => ({ on: SCORE.ticks(n.on), dur: SCORE.ticks(n.duration) }))) === SCORE.ticks(m.T))), w + ': fiecare citire umple exact măsura');
			const s = SCORE.build({ pages: [{ ...raw, brain: b }], meter, facts: { parts: [{ clef: 'sol', fifths: 0 }] }, edits: {} });
			valid(w, s, { proposals: true }); valid(w, s, {});
		}
		ok(many > 0, name + ': există măsuri cu mai multe citiri');
	}
	{
		// o măsură dovedită trebuie să dea metrul și ca sumă proprie, nu doar în citirea propusă (triolet citit ca note obișnuite)
		const p = { T: '3', options: [{ notes: [{ on: '0', duration: '3' }] }] };
		ok(engine2.fills({ total: '3' }, p) && engine2.fills({ total: null }, p) && !engine2.fills({ total: '13/4' }, p), 'suma proprie diferită de metru: nu e verde');
		ok(!engine2.fills({ total: null }, { T: '3', options: [{ notes: [{ on: '0', duration: '5/2' }] }] }), 'citire mai scurtă decât metrul: nu e verde');
	}
	console.log(`\nprodus: ${pass} verificări trecute, ${fail} eșuate`);
	process.exit(fail ? 1 : 0);
})();
