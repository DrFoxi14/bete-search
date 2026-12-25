/* IDSR · testul formatului binar nativ `.idsr` v1 (docs/idsr-format-v1.md).
     node test/idsr-format.js            → toate verificările (exit 1 la orice eșec)
     node test/idsr-format.js --sizes    → în plus, tabelul dimensiunilor pe scene și chunk-uri

   Pe TOATE cele 39 de scene Pen Test (test/pentest-scenes.js), cu metrul declarat al scenei și fără metru:
     1. codarea C++ (`idsr --encode-idsr`) e deterministă (de două ori → aceiași octeți);
     2. dus-întors C++: encode → decode → encode (`idsr --recode-idsr`) dă exact aceiași octeți;
     3. paritate: JSON-ul de diagnostic al decoderului C++ (`idsr --decode-idsr`) = documentul decoderului web
        (app/web/idsr-decoder.js), comparate canonic (chei ordonate);
     4. fidelitate: documentul decodat copiază exact ieșirea motorului pentru aceeași imagine (`idsr --batch`):
        capete, tije, grinzi, bare, semnalele Stratului 3, metrul, evenimentele, verdictele și detaliul lor;
     5. un chunk necunoscut injectat (la mijloc și la sfârșit, cu lungimea și CRC-ul refăcute, ca de un scriitor viitor)
        e sărit curat de ambele decodere: același conținut, iar re-codarea dă fișierul original;
   (M3) pe toate cele 13 scene P10 (multi-portativ): aceleași verificări 1–3, fidelitatea SYST (grupele, granițele compuse,
   coloanele cu proveniența alinierii și verificarea Stratului 4, apartenențele ambigue) bit cu bit la re-codare, cheile
   per portativ „provizorie” și sincronizarea PERF pe coloane;
   apoi teste negative (aceleași coduri și deplasamente de eroare în C++ și JS): fișier gol / trunchiat în antet / în
   chunk / fără ultimul octet, octeți în plus, magic greșit, versiune majoră necunoscută, CRC greșit, tag ne-ASCII, chunk
   dublu / lipsă / prea lung, enumerare necunoscută, fracție necanonică, listă imposibil de lungă, octeți în plus într-un
   chunk, antet invalid, flag-uri necunoscute sau nepotrivite, UTF-8 invalid; și compatibilitatea înainte (o versiune
   minoră mai nouă poate adăuga câmpuri la sfârșitul unui chunk cunoscut); SYST: enumerări necunoscute, proveniență
   re-etichetată, referințe inexistente, chunk lipsă / în afara ordinii; PERF: statutul cheii necunoscut.
   (2f′) regulile incomplet (a2 / a3 / b / b2 / b3) și motivul tupletului interzis, bit cu bit față de motor; (H5) un semnal
   citire-concurentă injectat de build/idsr_inject pe o scenă reală: MUSC.event.kind / symbol, variabila și alternativa
   AMBG, PERF (pauza = liniște, nimic = sărit, nedecis = neredat), plus negativele lor (felul, simbolul, flag-urile AMBG). */
'use strict';
const { spawnSync } = require('child_process');
const path = require('path');
const SCN = require('./pentest-scenes.js');
const EC = require('./parity/engine-cpp.js');
const IDSR = require('../app/web/idsr-decoder.js');
const ENC = require('../app/web/idsr-encoder.js');

const BIN = process.env.IDSR_BIN || path.join(__dirname, '..', 'port', 'cpp17', 'build', 'idsr');
const SIZES = process.argv.includes('--sizes');
let pass = 0, fail = 0;
const failures = [];
function check(cond, msg) { if (cond) pass++; else { fail++; failures.push(msg); console.log('  ✗ ' + msg); } }

// JSON canonic: cheile obiectelor ordonate (un obiect JS reordonează cheile întregi; -0 → 0, ne-finit → null)
function canon(v) {
	if (Array.isArray(v)) return v.map(canon);
	if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v).sort()) o[k] = canon(v[k]); return o; }
	return v;
}
const cj = (v) => (v === undefined ? "undefined" : JSON.stringify(canon(JSON.parse(JSON.stringify(v)))));

function encode(scene, meter, extra = {}) {
	const g = scene.gray;
	const hdr = Object.assign({ id: scene.id, width: scene.w, height: scene.h, format: 'gray-f32le' }, meter ? { meter } : {}, { source: { name: scene.id + '.png' } }, extra);
	const p = spawnSync(BIN, ['--encode-idsr'], { input: Buffer.concat([Buffer.from(JSON.stringify(hdr) + '\n'), Buffer.from(g.buffer, g.byteOffset, g.byteLength)]), maxBuffer: 1 << 28 });
	if (p.status !== 0) throw new Error(`--encode-idsr ${scene.id}: ${p.stderr.toString().trim()}`);
	return p.stdout;
}
function cppDecode(buf) {
	const p = spawnSync(BIN, ['--decode-idsr'], { input: buf, maxBuffer: 1 << 28 });
	const out = JSON.parse(p.stdout.toString('utf8'));
	if ((p.status === 0) !== (out.ok === true)) throw new Error('--decode-idsr: codul de ieșire nu corespunde câmpului ok');
	return out;
}
function cppRecode(buf) {
	const p = spawnSync(BIN, ['--recode-idsr'], { input: buf, maxBuffer: 1 << 28 });
	return p.status === 0 ? p.stdout : null;
}
function jsDecode(buf) {
	try { return IDSR.decode(new Uint8Array(buf)); }
	catch (e) { if (e instanceof IDSR.IdsrError) return { ok: false, code: e.code, error: e.message, offset: e.offset }; throw e; }
}
// refă lungimea totală și CRC-ul (ca un scriitor care a produs, intenționat, conținutul dat)
function refit(buf) {
	const b = Buffer.from(buf);
	b.writeBigUInt64LE(BigInt(b.length), 16);
	b.writeUInt32LE(0, 24);
	b.writeUInt32LE(IDSR.crc32(b), 24);
	return b;
}
function chunkTable(buf) {
	const out = [];
	let at = buf.readUInt32LE(8);
	while (at < buf.length) { const len = buf.readUInt32LE(at + 4); out.push({ tag: buf.toString('latin1', at, at + 4), at, len }); at += 8 + len; }
	return out;
}
const chunkBytes = (tag, payload) => { const h = Buffer.alloc(8); h.write(tag, 0, 'latin1'); h.writeUInt32LE(payload.length, 4); return Buffer.concat([h, payload]); };
const strip = (d) => { const o = Object.assign({}, d); delete o.chunks; delete o.file; return o; };

// (M3) SYST și PERF față de ieșirea motorului: contractul Stratului 3 copiat neschimbat (proveniența alinierii inclusă),
// verificarea coloanelor a Stratului 4, apartenențele ambigue, cheile provizorii, sincronizarea pe coloane
function systFidelity(tag, d, G, B) {
	const y = d.syst;
	check(cj(y.groups) === cj(G.groups) && cj(y.compound) === cj(G.compound), `${tag}: SYST.groups / compound = G.groups / G.compound`);
	check(y.columns.length === G.columns.length && y.columns.every((c, i) => { const g = G.columns[i]; return c.id === g.id && c.system === g.system && c.index === g.index && c.alignment === g.alignment && cj(c.proof) === cj(g.proof) && cj(c.between) === cj(g.between) && cj(c.measures.map((m) => [m.staff, m.bars])) === cj(g.measures.map((m) => [m.staff, m.bars])); }), `${tag}: SYST.columns = G.columns (proveniența alinierii neschimbată)`);
	check(B.columns.length === y.columns.length && y.columns.every((c, i) => { const b = B.columns[i]; return c.check === b.check && cj(c.common) === cj(b.common) && c.measures.every((m, k) => m.measure === b.measures[k] && cj(m.totals) === cj(b.totals[k] || []) && m.excluded === (b.excluded[k] || '')); }), `${tag}: SYST.columns = brain.columns (măsurile Stratului 4, verificarea totalurilor)`);
	const amb = G.signals.map((x, i) => [x, i]).filter(([x]) => x.kind === 'portativ-ambiguu');
	check(y.staffAmbiguous.length === amb.length && y.staffAmbiguous.every((a, k) => { const [x, i] = amb[k], v = B.variables.find((w) => w.kind === 'portativ-ambiguu' && w.signal === i); return a.signal === i && cj(a.staves) === cj(x.staves) && cj(a.heads) === cj(x.heads) && cj(a.stems) === cj(x.stems) && a.var === (v ? v.id : null) && cj(a.events.map((e) => [e.event, e.measures])) === cj(v ? v.events.map((e) => [e, B.events[e].membership.measures]) : []); }), `${tag}: SYST.staffAmbiguous = semnalele portativ-ambiguu + variabilele Stratului 4`);
	const bp = G.signals.map((x, i) => [x, i]).filter(([x]) => x.kind === 'bară-sau-paranteză');
	check(y.barOrBracket.length === bp.length && y.barOrBracket.every((b, k) => { const [x, i] = bp[k], c = G.compound.find((w) => cj(w.bars) === cj(x.compound)); return b.signal === i && b.system === x.system && b.bar === x.barlines[0] && !!c && b.compound === c.id && b.edge === x.edge && cj(b.staves) === cj(x.staves); }), `${tag}: SYST.barOrBracket = semnalele bară-sau-paranteză`);
	check(d.perf.clefs.length === d.head.staves.length && d.perf.clefs.every((c, k) => c.staff === d.head.staves[k].id && c.clef === 'sol-implicită' && c.status === 'provizorie'), `${tag}: PERF.clefs: o cheie pe portativ, „sol-implicită”, marcată „provizorie”`);
	const startOf = new Map(d.perf.spans.map((x) => [x.measure, x.start]));
	check(y.columns.every((c) => new Set(c.measures.filter((m) => m.measure !== null && startOf.has(m.measure)).map((m) => startOf.get(m.measure))).size <= 1), `${tag}: PERF sincronizat pe coloane: măsurile unei coloane pornesc la același moment`);
}
// (M3) deplasamentele câmpurilor din SYST (docs/idsr-format-v1.md §SYST), parcurse octet cu octet; `end` trebuie să fie
// exact sfârșitul chunk-ului
function systLayout(buf) {
	const t = Object.fromEntries(chunkTable(buf).map((c) => [c.tag, c]));
	let q = t.SYST.at + 8;
	const u32 = () => { const v = buf.readUInt32LE(q); q += 4; return v; };
	const skip = (size) => { const n = u32(); q += size * n; }; // (n citit înainte: u32 avansează q)
	const i32s = () => skip(4), rats = () => skip(16), str = () => skip(1);
	const groups = () => { for (let n = u32(); n--;) { q += 8; i32s(); i32s(); } };
	groups(); groups();
	const L = { columns: [], staffAmbiguous: [], barOrBracket: [] };
	for (let n = u32(); n--;) {
		const c = { alignment: q + 12, proofL: q + 13, proofR: q + 14, check: q + 23, measures: [] };
		q += 24; rats();
		for (let m = u32(); m--;) { c.measures.push({ staff: q, barL: q + 4, barR: q + 8, measure: q + 12 }); q += 16; rats(); str(); }
		L.columns.push(c);
	}
	for (let n = u32(); n--;) { L.staffAmbiguous.push({ signal: q, staffA: q + 8, staffB: q + 12, var: q + 16 }); q += 20; i32s(); i32s(); skip(12); }
	for (let n = u32(); n--;) { L.barOrBracket.push({ signal: q, bar: q + 8, compound: q + 12, edge: q + 16 }); q += 17; i32s(); }
	L.end = q; L.chunkEnd = t.SYST.at + 8 + t.SYST.len;
	return L;
}

// ------------------------------------------------------------------ 0. motorul e la zi
let version;
try { version = EC.checkFresh(BIN); } catch (e) { console.error(String(e.message)); process.exit(2); }
console.log(`IDSR · formatul .idsr v${IDSR.MAJOR}.${IDSR.MINOR} · motor ${version.engine} (surse ${version.src}, inspect ${version.inspect})`);

// ------------------------------------------------------------------ 1–5. pe toate scenele
const scenes = SCN.list().map((s) => s.make());
const t0 = Date.now();
const batch = EC.runBatch(scenes.map((s) => ({ id: s.id, image: { gray: s.gray, width: s.w, height: s.h }, meter: s.truth.meter })));
const sizes = [];
const ruleSeen = {};
let sample = null;
for (const s of scenes) {
	for (const meter of [s.truth.meter, null]) {
		const tag = `${s.id} (${meter ? 'metru ' + meter : 'fără metru'})`;
		const a = encode(s, meter), b = encode(s, meter);
		check(Buffer.compare(a, b) === 0, `${tag}: codarea e deterministă`);
		const re = cppRecode(a);
		check(re && Buffer.compare(re, a) === 0, `${tag}: dus-întors C++ encode → decode → encode identic octet cu octet`);
		const C = cppDecode(a), J = jsDecode(a);
		check(C.ok === true, `${tag}: decoderul C++ acceptă fișierul (${C.error || ''})`);
		check(J.ok === true, `${tag}: decoderul JS acceptă fișierul (${J.error || ''})`);
		check(cj(C) === cj(J), `${tag}: paritate decoder C++ ↔ decoder web (JSON canonic)`);
		check(J.ok === true && Buffer.compare(Buffer.from(ENC.encode(IDSR.diagnostic(J))), a) === 0, `${tag}: scriitorul web (idsr-encoder.js) dă exact aceiași octeți`);
		check(C.file && C.file.size === a.length, `${tag}: antetul declară lungimea fișierului`);
		if (meter) {
			sizes.push({ id: s.id, total: a.length, chunks: C.chunks.map((c) => [c.tag, c.length]) });
			// 4. fidelitate față de ieșirea motorului (--batch, același metru)
			const r = batch.get(s.id), G = r.relations, B = r.brain;
			const d = J;
			check(d.geom.heads.length === G.heads.length && d.geom.heads.every((h, i) => h.id === G.heads[i].id && h.x === G.heads[i].x && h.y === G.heads[i].y && h.staff === G.heads[i].staff && h.fill === (G.heads[i].hollow ? 'gol' : 'plin') && h.u === G.heads[i].u && h.v === G.heads[i].v), `${tag}: GEOM.heads = G.heads (centru, portativ, umplere, u, v)`);
			check(d.geom.heads.every((h, i) => Math.abs(2 * h.rx / G.staves[h.staff].S - G.heads[i].size[0]) < 1e-12 && Math.abs(2 * h.ry / G.staves[h.staff].S - G.heads[i].size[1]) < 1e-12 && h.angle === G.heads[i].axis), `${tag}: GEOM.heads semiaxe = size·S/2, axa = G.heads.axis`);
			check(d.geom.stems.length === G.stems.length && d.geom.stems.every((t, i) => t.id === G.stems[i].id && t.x1 === G.stems[i].x1 && t.y1 === G.stems[i].y1 && t.x2 === G.stems[i].x2 && t.y2 === G.stems[i].y2 && t.dir === G.stems[i].dir && (t.headEnd === null) === (G.stems[i].headPoint === null)), `${tag}: GEOM.stems = G.stems`);
			check(d.geom.beams.length === G.beams.length && d.geom.beams.every((t, i) => t.id === G.beams[i].id && t.x1 === G.beams[i].x1 && t.y2 === G.beams[i].y2 && t.thickness === G.beams[i].thickness && JSON.stringify(t.stems) === JSON.stringify(G.beams[i].stems)), `${tag}: GEOM.beams = G.beams`);
			check(d.geom.bars.length === G.barlines.length && d.geom.bars.every((t, i) => t.id === G.barlines[i].id && t.x1 === G.barlines[i].x1 && t.y2 === G.barlines[i].y2 && JSON.stringify(t.u) === JSON.stringify(Object.entries(G.barlines[i].u).map(([k, v]) => [Number(k), v]))), `${tag}: GEOM.bars = G.barlines`);
			check(d.head.staves.length === G.staves.length && d.geom.staffLines.every((sl, k) => sl.rows.length === G.staves[k].rows.length && sl.rows.every((row, j) => row.a === G.staves[k].rows[j].a && JSON.stringify(row.pieces.map((p) => p.lineId)) === JSON.stringify(G.staves[k].rows[j].lineIds))), `${tag}: GEOM.staffLines = rândurile G.staves (a, b, primitivele)`);
			check(cj(d.ambg.layer3Signals) === cj(G.signals) && cj(d.ambg.staffSignals) === cj(G.staffSignals), `${tag}: AMBG.layer3Signals / staffSignals = G.signals / G.staffSignals`);
			check(d.head.meter.known === (B.meter.T !== null) && d.head.meter.source === B.meter.source && d.head.meter.T === B.meter.T, `${tag}: HEAD.meter = brain.meter`);
			check(d.musc.events.length === B.events.length && d.musc.events.every((e, i) => e.id === B.events[i].id && e.duration === B.events[i].duration && e.value === B.events[i].value && e.measure === B.events[i].measure && JSON.stringify(e.heads) === JSON.stringify(B.events[i].heads) && JSON.stringify(e.readings.map((x) => x.duration)) === JSON.stringify((B.events[i].readings || []).map((x) => x.duration)) && e.kind === B.events[i].kind && e.symbol === B.events[i].symbol), `${tag}: MUSC.events = brain.events (durate Rat, valori, citiri, felul și simbolul)`);
			const KEYS = ['solution', 'eliminated', 'options', 'cuplaj'];
			check(d.ambg.measures.length === B.measures.length && d.ambg.measures.every((m, i) => m.verdict === B.measures[i].verdict && KEYS.every((k) => cj(m.detail[k]) === cj(B.measures[i][k])) && cj(m.signals) === cj(B.measures[i].signals)), `${tag}: AMBG.measures = brain.measures (verdict, detaliu, semnale)`);
			check(d.musc.measures.every((m, i) => JSON.stringify(m.bars) === JSON.stringify(B.measures[i].bars) && m.bounds === B.measures[i].bounds && JSON.stringify(m.events) === JSON.stringify(B.measures[i].events)), `${tag}: MUSC.measures = delimitările brain.measures`);
			check(cj(d.ambg.uncovered) === cj(B.uncovered), `${tag}: AMBG.uncovered = brain.uncovered`);
			check(d.ambg.measures.every((m, i) => m.blocked === (B.measures[i].blocked || '') && m.rule === (B.measures[i].rule || '') && m.tupletForbidden === !!B.measures[i].tupletForbidden && m.tupletForbiddenWhy === (B.measures[i].tupletForbiddenWhy || '') && cj(m.unexplained) === cj(B.measures[i].unexplained)) && cj(d.ambg.unexplained) === cj(B.unexplained), `${tag}: AMBG (2f, 2f′) = brain (incomplet: verdictul împiedicat, regula a2/a3/b/b2/b3, tupletul interzis și motivul; elementele neexplicate, cu rolul lor)`);
			for (const m of d.ambg.measures) if (m.rule) ruleSeen[m.rule] = (ruleSeen[m.rule] || 0) + 1;
			// PERF: notele doar din măsurile redate, în ordine cronologică, cu înălțimea din cheia Sol implicită
			const played = new Set(d.perf.spans.filter((x) => x.played).map((x) => x.measure));
			check(d.perf.notes.every((n) => played.has(n.measure)) && d.perf.notes.every((n, i) => i === 0 || IDSR.ratValue(d.perf.notes[i - 1].onset) <= IDSR.ratValue(n.onset)), `${tag}: PERF.notes doar din măsurile redate, cronologic`);
			check(d.perf.spans.filter((x) => !x.played).every((x) => x.reason !== ''), `${tag}: PERF: fiecare măsură neredată își spune motivul`);
			check(d.perf.notes.every((n) => { const nt = d.musc.notes.find((q) => q.head === n.head); const D = 34 + nt.step, o = Math.floor(D / 7); return n.midi === 12 * (o + 1) + [0, 2, 4, 5, 7, 9, 11][D - 7 * o]; }), `${tag}: PERF.midi = pasul diatonic în cheia Sol implicită`);
			systFidelity(tag, d, G, B);
			if (s.id === 'P1#1') sample = { a, d };
		}
		// 5. chunk necunoscut, injectat la mijloc (după GEOM) și la sfârșit
		const tab = chunkTable(a), geomEnd = tab[1].at + 8 + tab[1].len;
		const xtra = chunkBytes('XTRA', Buffer.from('date dintr-o versiune viitoare \u0001\u0002ÿ', 'latin1'));
		for (const [where, buf] of [['la mijloc', refit(Buffer.concat([a.subarray(0, geomEnd), xtra, a.subarray(geomEnd)]))], ['la sfârșit', refit(Buffer.concat([a, chunkBytes('zz9!', Buffer.alloc(3))]))]]) {
			const Cx = cppDecode(buf), Jx = jsDecode(buf);
			check(Cx.ok && Jx.ok && cj(strip(Cx)) === cj(strip(C)) && cj(Cx) === cj(Jx) && Cx.chunks.some((c) => !c.known), `${tag}: chunk necunoscut ${where}: sărit curat de ambele decodere, același conținut`);
			const rx = cppRecode(buf);
			check(rx && Buffer.compare(rx, a) === 0, `${tag}: chunk necunoscut ${where}: re-codarea dă fișierul original`);
		}
	}
}

// ------------------------------------------------------------------ 5b. (M3) scenele P10 multi-portativ
const p10 = SCN.p10().map((it) => it.make());
const batch10 = EC.runBatch(p10.map((s) => ({ id: s.id, image: { gray: s.gray, width: s.w, height: s.h }, meter: s.truth.meter })));
const p10bufs = {};
let nSyst = { columns: 0, ordered: 0, staffAmbiguous: 0, barOrBracket: 0, compound: 0 };
for (const s of p10) {
	const tag = `${s.id} (P10, metru ${s.truth.meter})`;
	const a = encode(s, s.truth.meter), b = encode(s, s.truth.meter);
	check(Buffer.compare(a, b) === 0, `${tag}: codarea e deterministă`);
	const re = cppRecode(a);
	check(re && Buffer.compare(re, a) === 0, `${tag}: dus-întors C++ encode → decode → encode identic octet cu octet`);
	const sa = chunkTable(a).find((c) => c.tag === 'SYST'), sr = re && chunkTable(re).find((c) => c.tag === 'SYST');
	check(sa && sr && Buffer.compare(a.subarray(sa.at, sa.at + 8 + sa.len), re.subarray(sr.at, sr.at + 8 + sr.len)) === 0, `${tag}: SYST re-codat bit cu bit`);
	const C = cppDecode(a), J = jsDecode(a);
	check(C.ok === true && J.ok === true, `${tag}: ambele decodere acceptă fișierul (${C.error || ''}${J.error || ''})`);
	check(cj(C) === cj(J), `${tag}: paritate decoder C++ ↔ decoder web (JSON canonic)`);
	const L = systLayout(a);
	check(L.end === L.chunkEnd, `${tag}: SYST parcurs după specificație până la sfârșitul exact al chunk-ului (${L.end} / ${L.chunkEnd})`);
	const r = batch10.get(s.id);
	check(cj(J.ambg.layer3Signals) === cj(r.relations.signals) && J.musc.measures.length === r.brain.measures.length, `${tag}: AMBG / MUSC = ieșirea motorului`);
	systFidelity(tag, J, r.relations, r.brain);
	check(J.perf.notes.every((n) => { const nt = J.musc.notes.find((q) => q.head === n.head); if (nt.staff !== n.staff) return true; const D = 34 + nt.step, o = Math.floor(D / 7); return n.midi === 12 * (o + 1) + [0, 2, 4, 5, 7, 9, 11][D - 7 * o]; }), `${tag}: PERF.midi = pasul diatonic în cheia Sol implicită (portativul capului)`);
	nSyst.columns += J.syst.columns.length; nSyst.ordered += J.syst.columns.filter((c) => c.alignment === 'aliniere-prin-ordine').length;
	nSyst.staffAmbiguous += J.syst.staffAmbiguous.length; nSyst.barOrBracket += J.syst.barOrBracket.length; nSyst.compound += J.syst.compound.length;
	p10bufs[s.id] = a;
}
check(nSyst.ordered > 0 && nSyst.staffAmbiguous > 0 && nSyst.barOrBracket > 0 && nSyst.compound > 0, `P10 acoperă toate structurile SYST: ${JSON.stringify(nSyst)}`);
check(ruleSeen.a2 > 0 && ruleSeen.b2 > 0, `(2f′) regulile incomplet scrise în AMBG pe scenele Pen Test: ${JSON.stringify(ruleSeen)} (a2 și b2 trebuie să apară)`);
console.log(`(2f′) regulile incomplet pe cele 39 de scene (metrul declarat): ${Object.entries(ruleSeen).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
console.log(`P10: ${p10.length} scene multi-portativ · SYST: ${nSyst.columns} coloane (${nSyst.ordered} prin ordine), ${nSyst.compound} granițe compuse, ${nSyst.staffAmbiguous} portativ-ambiguu, ${nSyst.barOrBracket} bară-sau-paranteză`);

// ------------------------------------------------------------------ 6. scara fizică (calibrated_paper)
{
	const s = scenes[0];
	const a = encode(s, s.truth.meter, { scale: { precision: 'calibrated_paper', mmPerUnit: 25.4 / 300 } });
	const C = cppDecode(a), J = jsDecode(a);
	check(C.ok && J.ok && cj(C) === cj(J) && C.file.precision === 'calibrated_paper' && C.file.mmPerUnit === 25.4 / 300, `scara fizică calibrated_paper (300 dpi) scrisă și citită exact`);
	const bad = spawnSync(BIN, ['--encode-idsr'], { input: Buffer.concat([Buffer.from(JSON.stringify({ width: s.w, height: s.h, format: 'gray-f32le', scale: { precision: 'calibrated_paper', mmPerUnit: -1 } }) + '\n'), Buffer.from(s.gray.buffer)]) });
	check(bad.status === 1 && /mmPerUnit/.test(bad.stderr.toString()), 'codarea refuză explicit o scară fizică invalidă');
}

// ------------------------------------------------------------------ 7. teste negative (C++ și JS: același cod, același deplasament)
const base = sample.a;
const tab = chunkTable(base);
const T = Object.fromEntries(tab.map((c) => [c.tag, c]));
function negative(name, buf, code) {
	const C = cppDecode(buf), J = jsDecode(buf);
	check(C.ok === false && C.code === code, `${name}: decoderul C++ refuză cu „${code}” (are ${C.ok ? 'ok' : C.code + ': ' + C.error})`);
	check(J.ok === false && J.code === code, `${name}: decoderul JS refuză cu „${code}” (are ${J.ok ? 'ok' : J.code + ': ' + J.error})`);
	check(C.offset === J.offset, `${name}: același deplasament de eroare în C++ și JS (${C.offset} / ${J.offset})`);
	check(cppRecode(buf) === null, `${name}: --recode-idsr refuză și el`);
}
const set = (buf, f) => { const b = Buffer.from(buf); f(b); return b; };
const headPayload = T.HEAD.at + 8;
// (deplasamentele câmpurilor de la începutul lui HEAD: 4 șiruri, apoi sourceWidth, sourceHeight, hasFrame, 7 f64, sign, staves)
const strEnd = (b, at) => at + 4 + b.readUInt32LE(at);
let q = headPayload; for (let k = 0; k < 4; k++) q = strEnd(base, q);
const hasFrameAt = q + 8, stavesCountAt = hasFrameAt + 1 + 56 + 1;
const sourceNameAt = strEnd(base, strEnd(base, headPayload)); // al treilea șir
// PERF: cheile (număr, apoi staff i32 + clef șir + status u8 fiecare), basis, numărul de tempo-uri, tempo-urile
let perfQ = T.PERF.at + 8 + 4;
const clefStatusAt = strEnd(base, perfQ + 4); // statutul primei chei
for (let k = base.readUInt32LE(T.PERF.at + 8); k--;) perfQ = strEnd(base, perfQ + 4) + 1;
const tempoAt = strEnd(base, perfQ) + 4; // după chei, basis și numărul de tempo-uri

negative('fișier gol', Buffer.alloc(0), 'trunchiat');
negative('3 octeți', base.subarray(0, 3), 'trunchiat');
negative('trunchiat în antetul fix (40 de octeți)', base.subarray(0, 40), 'trunchiat');
negative('trunchiat la jumătate', base.subarray(0, base.length >> 1), 'trunchiat');
negative('fără ultimul octet', base.subarray(0, base.length - 1), 'trunchiat');
negative('un octet în plus la sfârșit', Buffer.concat([base, Buffer.from([0])]), 'lungime');
negative('magic greșit', set(base, (b) => b.write('IDSX', 0, 'latin1')), 'magic');
negative('versiune majoră 2', set(base, (b) => b.writeUInt16LE(2, 4)), 'versiune');
negative('un octet schimbat în GEOM (CRC)', set(base, (b) => { b[T.GEOM.at + 8 + 5] ^= 0x10; }), 'crc');
negative('un octet schimbat în antet (CRC)', set(base, (b) => { b[33] ^= 0x01; }), 'crc');
negative('tag de chunk ne-ASCII', refit(Buffer.concat([base, chunkBytes('\u0001abc', Buffer.alloc(0))])), 'chunk');
negative('HEAD dublu', refit(Buffer.concat([base.subarray(0, T.GEOM.at), base.subarray(T.HEAD.at, T.GEOM.at), base.subarray(T.GEOM.at)])), 'chunk');
negative('lipsește AMBG', refit(base.subarray(0, T.AMBG.at)), 'chunk');
negative('lipsește MUSC', refit(Buffer.concat([base.subarray(0, T.MUSC.at), base.subarray(T.PERF.at)])), 'chunk');
negative('lipsește SYST', refit(Buffer.concat([base.subarray(0, T.SYST.at), base.subarray(T.PERF.at)])), 'chunk');
negative('SYST după PERF', refit(Buffer.concat([base.subarray(0, T.SYST.at), base.subarray(T.PERF.at, T.AMBG.at), base.subarray(T.SYST.at, T.PERF.at), base.subarray(T.AMBG.at)])), 'chunk');
negative('PERF.clef.status = 1 (o cheie „citită”, inexistentă în v1.0)', refit(set(base, (b) => { b[clefStatusAt] = 1; })), 'enum');
negative('chunk mai lung decât fișierul', refit(set(base, (b) => b.writeUInt32LE(0x7FFFFFFF, T.GEOM.at + 4))), 'chunk');
negative('HEAD.hasFrame = 2', refit(set(base, (b) => { b[hasFrameAt] = 2; })), 'enum');
negative('PERF.tempo cu numitorul 0', refit(set(base, (b) => b.writeBigInt64LE(0n, tempoAt + 8))), 'rat');
negative('PERF.tempo 0/2 (necanonic)', refit(set(base, (b) => b.writeBigInt64LE(2n, tempoAt + 8))), 'rat');
negative('HEAD: listă de portative imposibil de lungă', refit(set(base, (b) => b.writeUInt32LE(0xFFFFFFFF, stavesCountAt))), 'structură');
negative('octet în plus la sfârșitul lui HEAD', refit(Buffer.concat([set(base.subarray(0, T.GEOM.at), (b) => b.writeUInt32LE(T.HEAD.len + 1, T.HEAD.at + 4)), Buffer.from([0]), base.subarray(T.GEOM.at)])), 'structură');
negative('dimensiunea antetului 40', refit(set(base, (b) => b.writeUInt32LE(40, 8))), 'antet');
negative('precizia scării 7', refit(set(base, (b) => { b[28] = 7; })), 'antet');
negative('relative_only cu mm_per_unit ≠ 0', refit(set(base, (b) => b.writeDoubleLE(0.1, 48))), 'antet');
negative('flag necunoscut (bitul 3)', refit(set(base, (b) => b.writeUInt32LE(b.readUInt32LE(12) | 8, 12))), 'antet');
negative('flag HAS_STAVES nepotrivit', refit(set(base, (b) => b.writeUInt32LE(b.readUInt32LE(12) & ~1, 12))), 'antet');
negative('UTF-8 invalid în numele sursei', refit(set(base, (b) => { b[sourceNameAt + 4] = 0xFF; })), 'utf8');
negative('surogat UTF-8 (ED A0 80) în numele sursei', refit(set(base, (b) => { b[sourceNameAt + 4] = 0xED; b[sourceNameAt + 5] = 0xA0; b[sourceNameAt + 6] = 0x80; })), 'utf8');

// compatibilitatea înainte: o versiune minoră mai nouă poate adăuga câmpuri la sfârșitul unui chunk cunoscut
{
	const fut = refit(Buffer.concat([set(base.subarray(0, T.GEOM.at), (b) => { b.writeUInt16LE(2, 6); b.writeUInt32LE(T.HEAD.len + 5, T.HEAD.at + 4); }), Buffer.from([1, 2, 3, 4, 5]), base.subarray(T.GEOM.at)]));
	const C = cppDecode(fut), J = jsDecode(fut);
	check(C.ok && J.ok && cj(C) === cj(J) && C.file.minor === 2 && cj(strip(C)) === cj(strip(cppDecode(base))), 'v1.2 (viitoare): câmpurile noi de la sfârșitul lui HEAD sunt ignorate, conținutul v1.0 rămâne');
	negative('aceiași octeți în plus într-un fișier v1.0', refit(Buffer.concat([set(base.subarray(0, T.GEOM.at), (b) => b.writeUInt32LE(T.HEAD.len + 5, T.HEAD.at + 4)), Buffer.from([1, 2, 3, 4, 5]), base.subarray(T.GEOM.at)])), 'structură');
}

// (2f) elementele neexplicate din AMBG (C1#1: măsura incomplet, a2): rolul și locul unui contact în afara enumerării, o
// tijă inexistentă. Elementul se găsește după octeții lui (sursa, id, kind, class, rol, contactele), unic în AMBG.
{
	const sc = scenes.find((x) => x.id === 'C1#1'), cb = encode(sc, sc.truth.meter), CD = jsDecode(cb), ct = Object.fromEntries(chunkTable(cb).map((c) => [c.tag, c]));
	const m0 = CD.ambg.measures.find((m) => m.verdict === 'incomplet'), u = m0 && m0.unexplained.find((x) => x.contacts.length > 0);
	check(m0 && m0.rule === 'a2' && u, `C1#1: o măsură incomplet (a2) cu un element care are contacte pe tije — ${m0 ? m0.verdict + ' ' + m0.rule : 'niciuna'}`);
	if (u) {
		const sb = (x) => { const t = Buffer.from(x, 'utf8'), n = Buffer.alloc(4); n.writeUInt32LE(t.length); return Buffer.concat([n, t]); };
		const i32 = (v) => { const n = Buffer.alloc(4); n.writeInt32LE(v); return n; };
		const SRC = ['trăsătură', 'masă', 'residual', 'disagree'], ROLE = ['explicat', 'neexplicat', 'blochează', 'scutit'], AT = ['liber', 'corp', 'cap', 'nedecis'];
		const pat = Buffer.concat([Buffer.from([SRC.indexOf(u.source)]), i32(u.id), sb(u.kind), sb(u.class), Buffer.from([ROLE.indexOf(u.role)]), i32(u.contacts.length), i32(u.contacts[0].stem), Buffer.from([AT.indexOf(u.contacts[0].at)])]);
		const amb = cb.subarray(ct.AMBG.at, ct.AMBG.at + 8 + ct.AMBG.len), k = amb.indexOf(pat);
		check(k >= 0 && amb.indexOf(pat, k + 1) < 0, `C1#1: elementul găsit o singură dată în AMBG (${k})`);
		if (k >= 0 && amb.indexOf(pat, k + 1) < 0) {
			const at = ct.AMBG.at + k, roleAt = at + 1 + 4 + sb(u.kind).length + sb(u.class).length, stemAt = roleAt + 1 + 4;
			negative('element neexplicat cu rolul 9', refit(set(cb, (b) => { b[roleAt] = 9; })), 'enum');
			negative('contact pe tijă cu locul 7', refit(set(cb, (b) => { b[stemAt + 4] = 7; })), 'enum');
			negative('contact pe o tijă inexistentă', refit(set(cb, (b) => b.writeInt32LE(9999, stemAt))), 'referință');
		}
	}
}

// (2f′ H5) citire-concurentă: Stratul 3 nu o emite încă — build/idsr_inject (unealtă de test) o adaugă în contractul
// Stratului 3 al unei scene reale, pe tija unei pătrimi, înainte de Stratul 4. Drumul verificat: MUSC.event.kind / symbol,
// variabila AMBG, alternativa, PERF (pauza = liniște, nimic = sărit, nedecis = măsura neredată); paritatea C++ ↔ JS și
// re-codarea bit cu bit; apoi negativele: felul 4, notă cu simbol, simbol inexistent / al unui semnal de alt fel, AMBG
// cu ambii biți ai tupletului interzis.
const INJ = path.join(path.dirname(BIN), 'idsr_inject');
function injectEncode(scene, meter, inject) {
	const g = scene.gray;
	const hdr = Object.assign({ width: scene.w, height: scene.h, format: 'gray-f32le' }, meter ? { meter } : {}, { inject });
	const p = spawnSync(INJ, [], { input: Buffer.concat([Buffer.from(JSON.stringify(hdr) + '\n'), Buffer.from(g.buffer, g.byteOffset, g.byteLength)]), maxBuffer: 1 << 28 });
	if (p.status !== 0) throw new Error(`idsr_inject ${scene.id}: ${p.stderr.toString().trim()}`);
	return p.stdout;
}
// evenimentul în MUSC, după octeții lui (id, stem, staff, measure, u): kind la +27, symbol la +28, (Valul 1) hypFlags la
// +36, hypDots la +37
function eventAt(buf, e) {
	const mt = chunkTable(buf).find((c) => c.tag === 'MUSC'), pat = Buffer.alloc(24);
	pat.writeInt32LE(e.id, 0); pat.writeInt32LE(e.stem === null ? -1 : e.stem, 4); pat.writeInt32LE(e.staff, 8); pat.writeInt32LE(e.measure === null ? -1 : e.measure, 12); pat.writeDoubleLE(e.u, 16);
	const mu = buf.subarray(mt.at + 8, mt.at + 8 + mt.len), k = mu.indexOf(pat);
	if (k < 0 || mu.indexOf(pat, k + 1) >= 0) throw new Error(`evenimentul ${e.id}: nu e găsit o singură dată în MUSC`);
	return { kind: mt.at + 8 + k + 27, symbol: mt.at + 8 + k + 28, hypFlags: mt.at + 8 + k + 36, hypDots: mt.at + 8 + k + 37 };
}
{
	const v0 = spawnSync(INJ, ['--version']);
	const iv = v0.status === 0 ? JSON.parse(v0.stdout.toString()) : null;
	check(iv && iv.src === version.src && iv.engine === 'idsr-inject (test)', `idsr_inject e la zi cu sursele (${iv ? iv.src : 'lipsă'} / ${version.src})`);
	const sc = scenes.find((x) => x.id === 'P1#1'), r = batch.get(sc.id), B = r.brain, G = r.relations;
	const m = B.measures.find((x) => x.verdict === 'dovedit'), q = B.events[m.events.find((id) => B.events[id].duration === '1' && B.events[id].stem !== null)];
	const sig = G.signals.length; // indicele semnalului injectat
	const conc = (alternative) => ({ signals: [{ kind: 'citire-concurentă', stems: [q.stem], heads: q.heads.slice(), alternative }] });
	// 0. fără nimic injectat: același document ca --encode-idsr (în afară de motorul din HEAD)
	{
		const a = injectEncode(sc, sc.truth.meter, {}), J = jsDecode(a), E = jsDecode(encode(sc, sc.truth.meter));
		const noEng = (d) => { const o = strip(d); o.head = Object.assign({}, o.head, { engine: '', sourceName: '' }); return o; };
		check(J.ok && J.head.engine === 'idsr-inject (test)' && cj(noEng(J)) === cj(noEng(E)), `idsr_inject fără injecție = --encode-idsr (motorul din HEAD marcat „idsr-inject (test)”)`);
	}
	const CASES = [
		{ name: 'pauză bloc-așezat, 4/4 → nota rămâne', meter: '4/4', alt: { class: 'pauză', shape: 'bloc-așezat' }, verdict: 'rezolvat-prin-ecuație', kind: 'notă', value: '1', varValue: 0, played: true },
		{ name: 'pauză zigzag (aceeași durată), 4/4 → nehotărât (durata 1 e aceeași în ambele citiri)', meter: '4/4', alt: { class: 'pauză', shape: 'zigzag' }, verdict: 'ambiguu', kind: 'nedecis', value: '1', varValue: null, played: false },
		{ name: 'pauză bloc-așezat, 5/4 → pauza (ecuația o cere)', meter: '5/4', alt: { class: 'pauză', shape: 'bloc-așezat' }, verdict: 'rezolvat-prin-ecuație', kind: 'pauză', value: '2', varValue: 1, played: true },
		{ name: 'alterație, 3/4 → nimic (ecuația o cere)', meter: '3/4', alt: { class: 'alterație' }, verdict: 'rezolvat-prin-ecuație', kind: 'nimic', value: '0', varValue: 1, played: true },
	];
	const bufs = {};
	for (const c of CASES) {
		const tag = `H5 · ${sc.id} ${c.name}`;
		const a = injectEncode(sc, c.meter, conc(c.alt)), b = injectEncode(sc, c.meter, conc(c.alt));
		bufs[c.name] = a;
		check(Buffer.compare(a, b) === 0, `${tag}: codarea e deterministă`);
		const re = cppRecode(a);
		check(re && Buffer.compare(re, a) === 0, `${tag}: dus-întors C++ identic octet cu octet`);
		const C = cppDecode(a), J = jsDecode(a);
		check(C.ok && J.ok && cj(C) === cj(J), `${tag}: ambele decodere acceptă, paritate C++ ↔ JS (${C.error || ''}${J.error || ''})`);
		if (!J.ok) continue;
		const M = J.ambg.measures.find((x) => x.measure === m.id), e = J.musc.events[q.id];
		check(M.verdict === c.verdict, `${tag}: verdictul ${M.verdict} (aștept ${c.verdict})`);
		check(e.kind === c.kind && e.symbol === (c.kind === 'notă' ? null : sig) && e.value === c.value, `${tag}: MUSC.event ${q.id}: felul ${e.kind}, simbolul ${e.symbol}, valoarea ${e.value}`);
		check(J.musc.events.every((x) => x.id === q.id || (x.kind === 'notă' && x.symbol === null)), `${tag}: celelalte evenimente rămân note fără simbol`);
		const v = J.ambg.variables.find((x) => x.kind === 'citire-concurentă');
		check(v && JSON.stringify(v.stems) === JSON.stringify([q.stem]) && JSON.stringify(v.events) === JSON.stringify([q.id]) && v.value === c.varValue && v.readings.length === 2, `${tag}: AMBG.vars: citire-concurentă pe tija ${q.stem}, valoarea ${v && v.value} (${v && v.readings.join(' | ')})`);
		const al = J.ambg.alternatives.find((x) => x.kind === 'citire-concurentă');
		check(al && al.signal === sig && al.readings[0] === 'notă (cap + tijă)' && al.readings[1] === [c.alt.class, c.alt.shape].filter(Boolean).join(' '), `${tag}: AMBG.alternatives: ${al && al.readings.join(' | ')}`);
		check(cj(J.ambg.layer3Signals[sig]) === cj(conc(c.alt).signals[0]), `${tag}: semnalul injectat copiat întocmai în AMBG.layer3Signals[${sig}]`);
		const sp = J.perf.spans.find((x) => x.measure === m.id), mine = J.perf.notes.filter((n) => n.event === q.id);
		check(sp && sp.played === c.played && (c.played || sp.reason === `citirea evenimentului ${q.id} e nehotărâtă (citire-concurentă)`), `${tag}: PERF: măsura ${sp && sp.played ? 'redată' : 'neredată — ' + (sp && sp.reason)}`);
		if (c.played) {
			const others = J.perf.notes.filter((n) => n.measure === m.id && n.event !== q.id), t0 = IDSR.ratValue(sp.start);
			const qOn = (c.kind === 'notă' ? mine.length > 0 : mine.length === 0);
			// evenimentele după pătrime încep după durata ei citită (1 notă · 2 pauză · 0 nimic); pătrimea e primul eveniment
			const after = others.filter((n) => J.musc.events[n.event].u > e.u), shift = { notă: 1, pauză: 2, nimic: 0 }[c.kind];
			check(qOn && after.length > 0 && Math.min(...after.map((n) => IDSR.ratValue(n.onset))) - t0 === shift && IDSR.ratValue(sp.length) === { '4/4': 4, '5/4': 5, '3/4': 3 }[c.meter], `${tag}: PERF: ${c.kind === 'notă' ? 'nota sună' : c.kind === 'pauză' ? 'pauza e liniște (2 pătrimi)' : 'evenimentul e sărit (0)'}; următorul eveniment la +${shift}`);
		}
	}
	// negativele, pe fișierul cu pauza hotărâtă (5/4) și pe P8#7 (un semnal cap-sau-acord la indicele 0)
	const pz = bufs['pauză bloc-așezat, 5/4 → pauza (ecuația o cere)'], PJ = jsDecode(pz);
	const qA = eventAt(pz, PJ.musc.events[q.id]), other = PJ.musc.events.find((x) => x.id !== q.id), oA = eventAt(pz, other);
	negative('H5 · MUSC.event.kind = 4', refit(set(pz, (b) => { b[qA.kind] = 4; })), 'enum');
	negative('H5 · pauză cu simbolul 9999 (inexistent)', refit(set(pz, (b) => b.writeInt32LE(9999, qA.symbol))), 'referință');
	negative('H5 · pauză fără simbol (−1)', refit(set(pz, (b) => b.writeInt32LE(-1, qA.symbol))), 'referință');
	negative('H5 · o notă care numește un simbol', refit(set(pz, (b) => b.writeInt32LE(sig, oA.symbol))), 'valoare');
	negative('H5 · o notă re-etichetată „pauză” fără simbol', refit(set(pz, (b) => { b[oA.kind] = 1; })), 'referință');
	{
		const s7 = scenes.find((x) => x.id === 'P8#7'), r7 = batch.get(s7.id), B7 = r7.brain;
		const m7 = B7.measures.find((x) => x.events.some((id) => B7.events[id].duration === '1' && B7.events[id].stem !== null)), q7 = B7.events[m7.events.find((id) => B7.events[id].duration === '1' && B7.events[id].stem !== null)];
		const a7 = injectEncode(s7, s7.truth.meter, { signals: [{ kind: 'citire-concurentă', stems: [q7.stem], heads: q7.heads.slice(), alternative: { class: 'cheie' } }] }), J7 = jsDecode(a7);
		check(J7.ok && J7.ambg.layer3Signals[0].kind !== 'citire-concurentă' && J7.musc.events[q7.id].kind !== 'notă', `H5 · P8#7: semnalul 0 e ${J7.ok && J7.ambg.layer3Signals[0].kind}, evenimentul ${q7.id} e ${J7.ok && J7.musc.events[q7.id].kind} (măsura ${J7.ok && J7.ambg.measures[m7.id].verdict} ${J7.ok && J7.ambg.measures[m7.id].rule})`);
		negative('H5 · simbolul numește un semnal care nu e citire-concurentă', refit(set(a7, (b) => b.writeInt32LE(0, eventAt(a7, J7.musc.events[q7.id]).symbol))), 'valoare');
	}
	// AMBG: biții tupletului interzis (3 = cerneală-neexplicată, 4 = citiri-multiple, 5 = fără-dovadă-vizuală — D-L3 a
	// revizuită) pe prima măsură: cel mult unul; bitul 6 e necunoscut
	{
		const at = chunkTable(pz).find((c) => c.tag === 'AMBG').at + 8, errLen = pz.readUInt32LE(at + 1), m0 = at + 1 + 4 + errLen + 4, vLen = pz.readUInt32LE(m0 + 4), fAt = m0 + 8 + vLen;
		check(pz.toString('utf8', m0 + 8, m0 + 8 + vLen) === PJ.ambg.measures[0].verdict, `AMBG: prima măsură găsită la ${m0} (${PJ.ambg.measures[0].verdict})`);
		negative('AMBG: tupletul interzis cu ambele motive (biții 3 și 4)', refit(set(pz, (b) => { b[fAt] |= 24; })), 'valoare');
		negative('AMBG: tupletul interzis din două motive (biții 4 și 5)', refit(set(pz, (b) => { b[fAt] |= 48; })), 'valoare');
		negative('AMBG: tupletul interzis din două motive (biții 3 și 5)', refit(set(pz, (b) => { b[fAt] |= 40; })), 'valoare');
		negative('AMBG: flag de măsură necunoscut (bitul 6)', refit(set(pz, (b) => { b[fAt] |= 64; })), 'enum');
		const z5 = refit(set(pz, (b) => { b[fAt] = (b[fAt] & ~24) | 32; })), C5 = cppDecode(z5), J5 = jsDecode(z5);
		check(C5.ok && J5.ok && C5.ambg.measures[0].tupletForbidden === true && C5.ambg.measures[0].tupletForbiddenWhy === 'fără-dovadă-vizuală' && cj(C5) === cj(J5),
			`AMBG bitul 5: C++ ${C5.ok && C5.ambg.measures[0].tupletForbiddenWhy} / JS ${J5.ok && J5.ambg.measures[0].tupletForbiddenWhy}, paritate ${cj(C5) === cj(J5)}`);
		const r5 = cppRecode(z5);
		check(r5 !== null && Buffer.compare(r5, z5) === 0, 'AMBG bitul 5: --recode-idsr identic octet cu octet');
	}
}

// (Valul 1) steag-ambiguu / punct-ambiguu: Stratul 3 le emite pe cerneala reală (F2 / F3 din corpus), dar scenele Pen
// Test-ului n-au steaguri și puncte — build/idsr_inject adaugă ipoteza (semnalul, alternativa „steag” a tijei, cerneala ei
// în G.unexplained) pe P1#1 (m.0 = pătrime · doime · 2 optimi legate, 4/4). Drumul verificat: MUSC.event flags / dots și
// valoarea, variabila AMBG, alternativa, elementul neexplicat cu var și rolul lui, PERF; paritatea C++ ↔ JS și re-codarea
// bit cu bit; apoi negativele: hypFlags în afara domeniului, nepereche cu variabila, var al unui element necunoscut.
{
	const sc = scenes.find((x) => x.id === 'P1#1'), r = batch.get(sc.id), B = r.brain, G = r.relations;
	const m = B.measures[0], ev = m.events.map((id) => B.events[id]);
	const q = ev.find((e) => e.duration === '1'), h = ev.find((e) => e.duration === '2'), e8 = ev.filter((e) => e.duration === '1/2');
	const ok0 = m.verdict === 'dovedit' && q && h && e8.length === 2 && G.unexplained.length === 0 && G.signals.length === 0 && G.stems[q.stem].beams.length === 0;
	check(ok0, `Valul 1 · ${sc.id}: m.0 dovedit cu o pătrime fără grindă, o doime și două optimi; fără cerneală neexplicată / semnale (${m.verdict})`);
	const sig = G.signals.length, staff = q.staff, bars = m.bars.slice();
	const item = (id, kind, contacts, stems) => ({ id, kind, lineIds: [], edges: [], box: [0, 0, 0, 0], stemContacts: contacts.map((s) => ({ stem: s, at: 'liber' })), staves: [staff], measures: [{ staff, bars, crosses: [] }], touches: { heads: [], stems, beams: [], barlines: [], rows: [], strokes: [], masses: [] } });
	const flag = (e, id) => ({ signal: { kind: 'steag-ambiguu', stems: [e.stem], heads: e.heads.slice(), flags: 1, source: 'separat', items: [{ kind: 'trăsătură', id }], readings: ['fără steag', '1 steag'] }, item: item(id, 'trăsătură', [e.stem], [e.stem]), flagAlt: [e.stem, 1] });
	const dot = (e, id) => ({ signal: { kind: 'punct-ambiguu', stems: [e.stem], heads: e.heads.slice(), dots: 1, items: [{ kind: 'masă', id }], readings: ['fără punct', '1 punct'] }, item: item(id, 'masă', [], []) });
	const inject = (hs) => ({ signals: hs.map((x) => x.signal), unexplained: hs.map((x) => x.item), flagAlt: hs.filter((x) => x.flagAlt).map((x) => x.flagAlt) });
	// value: valoarea reală a evenimentului ipotezei (null = niciuna); role: rolul cerneala ipotezei în m.0; shift: unde începe
	// evenimentul următor față de cel al ipotezei, în pătrimi (PERF)
	const CASES = [
		{ name: 'steag pe pătrime, 7/8 → steagul (ecuația îl cere)', meter: '7/8', hs: [flag(q, 4242)], verdict: 'rezolvat-prin-ecuație', rule: '', ev: q, flags: 1, dots: 0, value: '1/2', varValue: 1, role: 'explicat', played: true, shift: 0.5 },
		{ name: 'steag pe pătrime, 4/4 → fără steag Σ = 4, dar cerneala lui pe capătul liber blochează (a2): măsura incomplet nu hotărăște variabila', meter: '4/4', hs: [flag(q, 4242)], verdict: 'incomplet', rule: 'a2', ev: q, flags: 1, dots: 0, value: null, varValue: null, role: 'blochează', played: false },
		{ name: 'punct pe pătrime, 9/8 → punctul (ecuația îl cere)', meter: '9/8', hs: [dot(q, 0)], verdict: 'rezolvat-prin-ecuație', rule: '', ev: q, flags: 0, dots: 1, value: '3/2', varValue: 1, role: 'explicat', played: true, shift: 1.5 },
		{ name: 'punct pe pătrime, 4/4 → respins: măsura revine la dovedit, cerneala izolată rămâne neexplicată', meter: '4/4', hs: [dot(q, 0)], verdict: 'dovedit', rule: '', ev: q, flags: 0, dots: 1, value: '1', varValue: 0, role: 'neexplicat', played: true, shift: 1 },
		{ name: 'câte un punct pe fiecare optime, 17/16 → ambiguu (exact unul din ele)', meter: '17/16', hs: [dot(e8[0], 0), dot(e8[1], 1)], verdict: 'ambiguu', rule: '', ev: e8[0], flags: 0, dots: 1, value: null, varValue: null, role: 'scutit', played: false },
	];
	const bufs = {};
	for (const c of (ok0 ? CASES : [])) {
		const tag = `Valul 1 · ${sc.id} ${c.name}`;
		const a = injectEncode(sc, c.meter, inject(c.hs)), b = injectEncode(sc, c.meter, inject(c.hs));
		bufs[c.name] = a;
		check(Buffer.compare(a, b) === 0, `${tag}: codarea e deterministă`);
		const re = cppRecode(a);
		check(re && Buffer.compare(re, a) === 0, `${tag}: dus-întors C++ identic octet cu octet`);
		const C = cppDecode(a), J = jsDecode(a);
		check(C.ok && J.ok && cj(C) === cj(J), `${tag}: ambele decodere acceptă, paritate C++ ↔ JS (${C.error || ''}${J.error || ''})`);
		if (!J.ok) continue;
		const M = J.ambg.measures.find((x) => x.measure === m.id), e = J.musc.events[c.ev.id];
		check(M.verdict === c.verdict && M.rule === c.rule, `${tag}: verdictul ${M.verdict}${M.rule ? '/' + M.rule : ''} (aștept ${c.verdict}${c.rule ? '/' + c.rule : ''})`);
		check(e.flags === c.flags && e.dots === c.dots && e.value === c.value && e.kind === 'notă', `${tag}: MUSC.event ${e.id}: steaguri ${e.flags}, puncte ${e.dots}, valoarea ${e.value}`);
		const hypEv = new Set(c.hs.map((x) => x.signal.stems[0]));
		check(J.musc.events.every((x) => hypEv.has(x.stem) || (x.flags === 0 && x.dots === 0)), `${tag}: celelalte evenimente n-au ipoteze`);
		const kind = c.flags ? 'steag-ambiguu' : 'punct-ambiguu', vs = J.ambg.variables.filter((x) => x.kind === kind);
		const v = vs.find((x) => x.stems[0] === c.ev.stem);
		check(vs.length === c.hs.length && v && cj(v.events) === cj([c.ev.id]) && v.value === c.varValue && cj(v.readings) === cj(c.hs[0].signal.readings) && e.vars.includes(v.id), `${tag}: AMBG.vars: ${kind} pe tija ${c.ev.stem}, valoarea ${v && v.value} (${v && v.readings.join(' | ')})`);
		const al = J.ambg.alternatives.filter((x) => x.kind === kind);
		check(al.length === c.hs.length && al.every((x, i) => x.signal === sig + i && cj(x.readings) === cj(c.hs[i].signal.readings) && cj(x.stems) === cj(c.hs[i].signal.stems)), `${tag}: AMBG.alternatives: ${al.map((x) => x.kind + ' ' + x.readings.join(' | ')).join(' · ')}`);
		const us = M.unexplained;
		check(us.length === c.hs.length && us.every((u) => u.role === c.role && J.ambg.variables.some((x) => x.id === u.var && x.kind === kind)), `${tag}: AMBG.unexplained: ${us.map((u) => u.source + ' ' + u.id + ' ' + u.role + ' var ' + u.var).join(' · ')}`);
		const sp = J.perf.spans.find((x) => x.measure === m.id);
		check(sp && sp.played === c.played, `${tag}: PERF: măsura ${sp && sp.played ? 'redată' : 'neredată — ' + (sp && sp.reason)}`);
		if (c.played) {
			const t0 = IDSR.ratValue(sp.start), on = (id) => J.perf.notes.filter((n) => n.event === id).map((n) => IDSR.ratValue(n.onset));
			const next = J.musc.events.filter((x) => x.measure === m.id && x.u > e.u).sort((x, y) => x.u - y.u)[0];
			check(next && on(next.id).length && on(e.id).length && Math.min(...on(next.id)) - Math.min(...on(e.id)) === c.shift && IDSR.ratValue(sp.length) === { '4/4': 4, '7/8': 3.5, '9/8': 4.5 }[c.meter] && t0 === Math.min(...on(J.musc.events.filter((x) => x.measure === m.id).sort((x, y) => x.u - y.u)[0].id)), `${tag}: PERF: evenimentul următor la +${c.shift} pătrimi, măsura de ${sp && sp.length}`);
		}
	}
	// negativele, pe fișierul cu steagul hotărât (7/8)
	const fz = bufs[CASES[0].name];
	if (fz) {
		const FJ = jsDecode(fz), qA = eventAt(fz, FJ.musc.events[q.id]), hA = eventAt(fz, FJ.musc.events[h.id]);
		negative('Valul 1 · MUSC.event.hypFlags = 63', refit(set(fz, (b) => { b[qA.hypFlags] = 63; })), 'enum');
		negative('Valul 1 · MUSC.event.hypDots = 200', refit(set(fz, (b) => { b[qA.hypDots] = 200; })), 'enum');
		negative('Valul 1 · evenimentul cu variabila steag-ambiguu fără steaguri (hypFlags = 0)', refit(set(fz, (b) => { b[qA.hypFlags] = 0; })), 'referință');
		negative('Valul 1 · steaguri pe un eveniment fără variabila steag-ambiguu', refit(set(fz, (b) => { b[hA.hypFlags] = 1; })), 'referință');
		negative('Valul 1 · puncte pe un eveniment fără variabila punct-ambiguu', refit(set(fz, (b) => { b[qA.hypDots] = 1; })), 'referință');
		// elementul (trăsătura 4242, rol explicat, un contact liber pe tija pătrimii) → var după listele exempt / heads / stems / beams
		const sb = (x) => { const t = Buffer.from(x, 'utf8'), n = Buffer.alloc(4); n.writeUInt32LE(t.length); return Buffer.concat([n, t]); };
		const i32 = (v) => { const n = Buffer.alloc(4); n.writeInt32LE(v); return n; };
		const pat = Buffer.concat([Buffer.from([0]), i32(4242), sb(''), sb(''), Buffer.from([0]), i32(1), i32(q.stem), Buffer.from([0])]);
		const at0 = chunkTable(fz).find((c) => c.tag === 'AMBG').at, amb = fz.subarray(at0, at0 + 8 + chunkTable(fz).find((c) => c.tag === 'AMBG').len), k = amb.indexOf(pat);
		check(k >= 0 && amb.indexOf(pat, k + 1) < 0, `Valul 1 · elementul steagului găsit o singură dată în AMBG (${k})`);
		if (k >= 0 && amb.indexOf(pat, k + 1) < 0) {
			let p = at0 + k + pat.length;
			for (let L = 0; L < 4; L++) p += 4 + 4 * fz.readUInt32LE(p);
			check(fz.readInt32LE(p) === FJ.ambg.variables.find((x) => x.kind === 'steag-ambiguu').id, `Valul 1 · AMBG.unexplained.var la ${p} = variabila steag-ambiguu`);
			negative('Valul 1 · AMBG.unexplained.var inexistentă', refit(set(fz, (b) => b.writeInt32LE(9999, p))), 'referință');
			negative('Valul 1 · AMBG.unexplained.var = −2', refit(set(fz, (b) => b.writeInt32LE(-2, p))), 'referință');
		}
	}
}

// (M3) SYST: enumerări, proveniență, referințe — pe P10e#1 (coloane prin cerneală, portativ-ambiguu), P10b#2 (coloane prin
// ordine) și P10d#4 (bară-sau-paranteză)
{
	const e1 = p10bufs['P10e#1'], b2 = p10bufs['P10b#2'], d4 = p10bufs['P10d#4'];
	const Le = systLayout(e1), Lb = systLayout(b2), Ld = systLayout(d4);
	check(Le.columns.length >= 2 && Le.staffAmbiguous.length === 1 && Lb.columns.length >= 1 && Ld.barOrBracket.length === 1, `scenele negativelor SYST au structurile cerute (P10e#1 ${Le.columns.length} coloane, ${Le.staffAmbiguous.length} portativ-ambiguu; P10d#4 ${Ld.barOrBracket.length} bară-sau-paranteză)`);
	const c0 = Le.columns[0], a0 = Le.staffAmbiguous[0], o0 = Lb.columns[0], p0 = Ld.barOrBracket[0];
	negative('SYST.column.alignment = 2', refit(set(e1, (b) => { b[c0.alignment] = 2; })), 'enum');
	negative('SYST.column.check = 5', refit(set(e1, (b) => { b[c0.check] = 5; })), 'enum');
	negative('SYST.column.proof = 3', refit(set(e1, (b) => { b[c0.proofR] = 3; })), 'enum');
	negative('SYST: coloană prin cerneală re-etichetată „aliniere-prin-ordine”', refit(set(e1, (b) => { b[c0.alignment] = 1; })), 'valoare');
	negative('SYST: coloană prin ORDINE re-etichetată „cerneală” (proveniența ascunsă)', refit(set(b2, (b) => { b[o0.alignment] = 0; })), 'valoare');
	negative('SYST: măsură de coloană inexistentă', refit(set(e1, (b) => b.writeInt32LE(9999, c0.measures[0].measure))), 'referință');
	negative('SYST: măsura de coloană a altui portativ', refit(set(e1, (b) => b.writeInt32LE(b.readInt32LE(c0.measures[1].measure), c0.measures[0].measure))), 'referință');
	negative('SYST: bară de coloană inexistentă', refit(set(e1, (b) => b.writeInt32LE(9999, c0.measures[0].barR))), 'referință');
	negative('SYST: portativ de coloană inexistent', refit(set(e1, (b) => b.writeInt32LE(9999, c0.measures[0].staff))), 'referință');
	negative('SYST.staffAmbiguous: variabilă inexistentă', refit(set(e1, (b) => b.writeInt32LE(9999, a0.var))), 'referință');
	negative('SYST.staffAmbiguous: semnal în afara semnalelor Stratului 3', refit(set(e1, (b) => b.writeInt32LE(9999, a0.signal))), 'referință');
	negative('SYST.staffAmbiguous: B = A', refit(set(e1, (b) => b.writeInt32LE(b.readInt32LE(a0.staffA), a0.staffB))), 'valoare');
	negative('SYST.barOrBracket.edge = 2', refit(set(d4, (b) => { b[p0.edge] = 2; })), 'enum');
	negative('SYST.barOrBracket: graniță compusă inexistentă', refit(set(d4, (b) => b.writeInt32LE(9999, p0.compound))), 'referință');
	negative('SYST.barOrBracket: bară inexistentă', refit(set(d4, (b) => b.writeInt32LE(9999, p0.bar))), 'referință');
}

// Cele patru poziții din F8 sunt +½, −1, +1, −½ în spații față de mijloc.
{
	const counts = {};
	let faPlayed = 0;
	for (const item of require('./corpus/gen.js').list().filter(x => /^F8[fsd]\./.test(x.id))) {
		const sc = item.make(), a = encode(sc, '4/4'), d = jsDecode(a);
		const key = d.perf.clefs[0].clef;
		counts[key] = (counts[key] || 0) + 1;
		const actual = d.perf.notes.map(n => n.midi);
		if (key === 'fa-4' && actual.length) faPlayed++;
		if (item.id.startsWith('F8f.')) check(key === 'fa-4', item.id + ' Fa pe linia 4');
		if (key === 'sol-implicită') continue;
		check(cj(cppDecode(a)) === cj(d) && cppRecode(a).equals(a), item.id + ' paritate și recodificare');
		const want = { F8f: 'fa-4', F8s: 'sol-2', F8d: 'cheie-do-fără-linie' }[item.id.split('.')[0]];
		check(key === want, item.id + ' ' + key);
		if (key === 'cheie-do-fără-linie') check(!actual.length, item.id + ' fără reper, fără MIDI');
		else if (actual.length) check(actual.join() === (key === 'fa-4' ? '48,53,47,52' : '69,74,67,72'), item.id + ' MIDI ' + actual);
	}
	check(faPlayed >= 11, 'redare Fa pe cel puțin 11 scene, găsite ' + faPlayed);
	for (const key of ['fa-4', 'sol-2', 'cheie-do-fără-linie']) check(counts[key] > 0, 'cheie exportată ' + key);
}

// ------------------------------------------------------------------ 7c. pauza de măsură (Stratul 3 → 4 → .idsr)
// O scenă a corpusului sintetic (test/corpus/gen.js) cu o pauză-bloc singură în măsură: Stratul 3 emite semnalul
// `pauză-de-măsură`, Stratul 4 un eveniment `pauză` fără tijă și fără capete (durata T), iar formatul îl poartă fără
// niciun octet nou: MUSC.event (kind 1, stem −1, symbol → semnalul din AMBG.layer3Signals), PERF îl redă ca liniște.
{
	const GEN = require('./corpus/gen.js');
	const item = GEN.list().find((x) => x.id === 'F5.tipar-curat.1'), sc = item && item.make();
	check(!!sc, 'pauza de măsură: scena F5.tipar-curat.1 există în corpus');
	if (sc) {
		const a = encode(sc, sc.truth.meter || '4/4'), C = cppDecode(a), J = jsDecode(a), re = cppRecode(a);
		check(C.ok && J.ok && cj(C) === cj(J), `pauza de măsură: ambele decodere acceptă, paritate C++ ↔ JS (${C.error || ''}${J.error || ''})`);
		check(re && Buffer.compare(re, a) === 0, 'pauza de măsură: dus-întors C++ identic octet cu octet');
		if (J.ok) {
			const e = J.musc.events.find((x) => x.kind === 'pauză' && x.stem === null), sg = e && J.ambg.layer3Signals[e.symbol];
			check(!!e && e.heads.length === 0 && !!sg && sg.kind === 'pauză-de-măsură' && e.value === '4', `pauza de măsură: MUSC.event fără tijă și fără capete, simbolul → ${sg && sg.kind}, valoarea ${e && e.value}`);
			if (e && sg) {
				const M = J.ambg.measures.find((x) => x.measure === e.measure), sp = J.perf.spans.find((x) => x.measure === e.measure);
				check(M && M.verdict === 'dovedit', `pauza de măsură: verdictul ${M && M.verdict}`);
				check(sp && sp.played === true, `pauza de măsură: PERF redă măsura (${sp ? sp.reason || 'redată' : 'lipsă'})`);
				const at = eventAt(a, e), other = J.ambg.layer3Signals.findIndex((x) => x.kind !== 'pauză-de-măsură' && x.kind !== 'pauză' && x.kind !== 'citire-concurentă');
				negative('pauza de măsură · eveniment „notă” care numește semnalul', refit(set(a, (b) => b.writeUInt8(0, at.kind))), 'valoare');
				negative('pauza de măsură · simbol în afara semnalelor', refit(set(a, (b) => b.writeInt32LE(J.ambg.layer3Signals.length, at.symbol))), 'referință');
				if (other >= 0) negative('pauza de măsură · simbolul numește un semnal de alt fel', refit(set(a, (b) => b.writeInt32LE(other, at.symbol))), 'valoare');
			}
		}
	}
}

// ------------------------------------------------------------------ 8. dimensiuni
sizes.sort((x, y) => x.total - y.total);
const tot = sizes.map((x) => x.total), sum = tot.reduce((x, y) => x + y, 0);
check(sizes.every((x) => x.total === 56 + x.chunks.reduce((s, c) => s + 8 + c[1], 0)), 'dimensiuni: lungimea = antetul fix (56) + Σ (8 + payload) pe chunk-uri');
check(sizes.every((x) => x.total < 64 * 1024), 'dimensiuni: fiecare scenă sub 64 KiB');
console.log(`Dimensiuni .idsr (39 de scene, cu metru): min ${tot[0]} B (${sizes[0].id}), median ${tot[tot.length >> 1]} B, max ${tot[tot.length - 1]} B (${sizes[sizes.length - 1].id}), total ${sum} B`);
const avg = (tag) => Math.round(sizes.reduce((s, x) => s + x.chunks.find((c) => c[0] === tag)[1], 0) / sizes.length);
console.log(`  media pe chunk: HEAD ${avg('HEAD')} B · GEOM ${avg('GEOM')} B · MUSC ${avg('MUSC')} B · SYST ${avg('SYST')} B · PERF ${avg('PERF')} B · AMBG ${avg('AMBG')} B`);
if (SIZES) for (const x of sizes) console.log(`  ${x.id.padEnd(6)} ${String(x.total).padStart(6)} B  ${x.chunks.map((c) => c[0] + ' ' + c[1]).join(' · ')}`);

console.log(`\n${fail ? '✗' : '✓'} test/idsr-format.js: ${pass} verificări trecute, ${fail} căzute · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exitCode = fail ? 1 : 0;
