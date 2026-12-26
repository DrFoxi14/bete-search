/* IDSR · partiturile tipărite cu adevăr cunoscut (test/tipar și test/tipar-acorduri, cu multe acorduri în doimi și note întregi:
   MusicXML inventat, gravat cu MuseScore 4 la 300 dpi, trei fonturi), fiecare pagină citită o singură dată:
   engine2 + Stratul 4 față de MusicXML — măsurile afirmate, cheia, armura și înălțimile.
     node test/tipar.js [-v] [dosar cu alte partituri…]
   Cade la orice afirmație greșită (ritm, cheie, armură, înălțime dată drept sigură) și dacă citirea scade sub pragul atins.
   (engine2/build/engine2 și port/cpp17/build/idsr trebuie construite; pagina se deschide cu sips, deci macOS) */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { spawn, execFile } = require('child_process');
const ROOT = path.join(__dirname, '..'), MORE = process.argv.slice(2).filter((a) => a[0] !== '-'), DIRS = MORE.length ? MORE.map((d) => path.resolve(d)) : ['tipar', 'tipar-acorduri'].map((d) => path.join(__dirname, d)), PITCH = require('../app/web/pitch.js');
const V = process.argv.includes('-v'), FLOOR = { bars: 347, notes: 1622 };
const CLAIM = new Set(['dovedit', 'consistent', 'rezolvat-prin-ecuație', 'ambiguu', 'parțială']);
const run = (bin, input) => new Promise((ok, no) => { const p = spawn(bin.cmd, bin.args), out = []; p.stdout.on('data', (d) => out.push(d)); p.on('error', no); p.on('close', (c) => c ? no(new Error(bin.cmd + ' → ' + c)) : ok(Buffer.concat(out))); p.stdin.end(input); });
function gray(bmp) {
	const off = bmp.readUInt32LE(10), W = bmp.readInt32LE(18), h = bmp.readInt32LE(22), H = Math.abs(h), n = bmp.readUInt16LE(28) / 8, row = (W * n + 3) & ~3, g = Buffer.alloc(W * H, 255);
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const o = off + (h > 0 ? H - 1 - y : y) * row + x * n, a = n === 4 ? bmp[o + 3] / 255 : 1;
		g[y * W + x] = Math.round(255 * (1 - a) + a * (0.114 * bmp[o] + 0.587 * bmp[o + 1] + 0.299 * bmp[o + 2]));
	}
	return Buffer.concat([Buffer.from(JSON.stringify({ width: W, height: H, format: 'gray8' }) + '\n'), g]);
}
const frac = (s) => { const [a, b] = String(s).split('/'); return b ? a / b : +a; };
// adevărul: pe măsură și portativ, evenimentele (pauză / durată în pătrimi / notele acordului, de jos în sus)
function truth(xml) {
	const div = +xml.match(/<divisions>(\d+)/)[1];
	return [...xml.matchAll(/<measure[^>]*>(.*?)<\/measure>/gs)].map((m) => {
		const st = [[], []];
		for (const [, n] of m[1].matchAll(/<note>(.*?)<\/note>/gs)) {
			const a = st[/<staff>2/.test(n) ? 1 : 0], p = n.match(/<step>(.)<\/step>(?:<alter>(-?\d)<\/alter>)?<octave>(\d)/);
			const t = p && { step: 'CDEFGAB'.indexOf(p[1]), alter: +(p[2] || 0), oct: +p[3] };
			if (/<chord\/>/.test(n)) a[a.length - 1].tones.push(t);
			else a.push({ rest: !p, d: +n.match(/<duration>(\d+)/)[1] / div, tones: t ? [t] : [] });
		}
		for (const e of st.flat()) e.tones.sort((a, b) => 7 * a.oct + a.step - 7 * b.oct - b.step);
		return st;
	});
}
async function page([DIR, name], tmp) {
	const meta = JSON.parse(fs.readFileSync(path.join(DIR, name + '.json'))), T = truth(fs.readFileSync(path.join(DIR, name + '.musicxml'), 'utf8')), np = meta.piano ? 2 : 1;
	const bmp = path.join(tmp, name + '.bmp');
	await new Promise((ok, no) => execFile('sips', ['-s', 'format', 'bmp', path.join(DIR, name + '.png'), '--out', bmp], (e) => (e ? no(e) : ok())));
	const R = JSON.parse(await run({ cmd: path.join(ROOT, 'engine2/build/engine2'), args: [] }, gray(fs.readFileSync(bmp)))), G = R.relations;
	const B = JSON.parse(await run({ cmd: path.join(ROOT, 'port/cpp17/build/idsr'), args: ['--brain'] }, JSON.stringify({ id: name, meter: meta.meter, relations: G }) + '\n')).brain;
	if (!B) return { name, bars: 0, notes: 0, unsure: 0, total: T.length * np, wrong: ['Stratul 4 a refuzat contractul paginii'] };
	const ev = new Map(B.events.map((e) => [e.id, e])), ctx = PITCH.contexts(G), r = { name, bars: 0, notes: 0, unsure: 0, total: 0, wrong: [] };
	r.total = T.length * np;
	G.staves.forEach((s, k) => {
		const clef = meta.piano ? (k % 2 ? 'fa' : 'sol') : meta.clef === 'F' ? 'fa' : 'sol';
		if ((s.clef && s.clef !== clef) || (s.fifths != null && s.fifths !== meta.key)) r.wrong.push(`portativul ${k}: cheia ${s.clef}, armura ${s.fifths}; adevăr ${clef}, ${meta.key}`);
	});
	if (G.staves.length !== meta.systems.length * np) r.wrong.push(`${G.staves.length} portative, adevăr ${meta.systems.length * np}`);
	for (const m of B.measures) {
		if (!CLAIM.has(m.verdict)) { if (V) console.log(`    ${name} portativul ${m.staff} măsura ${m.index}: ${m.verdict}, ${m.events.map((i) => ev.get(i)).map((e) => (e.kind === 'pauză' ? 'r' : '') + (e.value != null ? e.value : e.duration != null ? e.duration : '?')).join(' ')}`); continue; }
		const y = Math.floor(m.staff / np), at = `portativul ${m.staff} măsura ${m.index}`, row = T[meta.systems.slice(0, y).reduce((a, b) => a + b, 0) + m.index];
		if (!row || m.index >= meta.systems[y]) { r.wrong.push(at + ': măsură inexistentă afirmată'); continue; }
		const want = row[m.staff % np], all = m.events.map((i) => ev.get(i)), got = all.filter((e) => e.kind !== 'nimic');
		const say = (l) => l.map((e) => (e.rest ? 'r' : '') + e.d).join(' ');
		const g = say(got.map((e) => ({ rest: e.kind === 'pauză', d: frac(e.value != null ? e.value : e.duration) })));
		if (g !== say(want)) { r.wrong.push(`${at}: citit ${g}, adevăr ${say(want)}`); continue; }
		r.bars++;
		let after = null;
		const cols = [];
		for (const e of all) { if (e.kind === 'nimic') { const z = G.heads[e.heads[0]]; after = z ? z.pos : null; continue; } if (e.kind === 'pauză') continue; cols.push(e.heads.filter((h) => G.heads[h]).map((h) => Object.assign({ after }, G.heads[h])).sort((a, b) => b.pos - a.pos)); after = null; }
		const notes = want.filter((e) => !e.rest);
		if (cols.some((c, i) => c.length !== notes[i].tones.length)) continue; // (acord cu capete lipsă: durata e dovedită, notele nu se compară)
		const w = notes.flatMap((e) => e.tones);
		PITCH.measure(ctx[m.staff], cols.flat()).forEach((n, i) => {
			const ok = n.step === w[i].step && n.oct === w[i].oct && n.alter === w[i].alter;
			if (!n.sure) r.unsure++; else if (ok) r.notes++; else r.wrong.push(`${at}: ${n.name}${n.oct} dat drept sigur, adevăr ${'CDEFGAB'[w[i].step]}${w[i].alter}${w[i].oct}`);
		});
	}
	return r;
}
(async () => {
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'idsr-tipar-'));
	try {
		const names = DIRS.flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => [d, f.slice(0, -5)])), res = [];
		const q = names.slice();
		await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) res.push(await page(q.shift(), tmp)); }));
		res.sort((a, b) => a.name.localeCompare(b.name));
		const sum = (k) => res.reduce((a, r) => a + r[k], 0), wrong = res.flatMap((r) => r.wrong.map((w) => r.name + ' ' + w));
		if (V) for (const r of res) console.log(`  ${r.name.padEnd(12)} măsuri dovedite ${r.bars}/${r.total} · note ${r.notes} · nesigure ${r.unsure}`);
		for (const w of wrong) console.log('  ✗ ' + w);
		const low = !MORE.length && (sum('bars') < FLOOR.bars || sum('notes') < FLOOR.notes);
		console.log(`${wrong.length || low ? '✗' : '✓'} test/tipar.js: ${sum('bars')}/${sum('total')} măsuri dovedite, ${sum('notes')} note cu înălțimea corectă, ${sum('unsure')} nesigure, ${wrong.length} greșite${low ? ` (sub pragul ${FLOOR.bars} / ${FLOOR.notes})` : ''}`);
		process.exitCode = wrong.length || low ? 1 : 0;
	} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
})();
