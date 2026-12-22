/* IDSR · recitirea (app/server/reread.js) pe partituri tipărite cu multe acorduri în doimi și note întregi (test/tipar-acorduri:
   MusicXML inventat, gravat cu MuseScore 4 la 300 dpi): duratele fiecărei măsuri, la prima citire și după recitire.
     node test/recitire.js [-v]
   Cade la orice măsură afirmată greșit și dacă citirea scade sub pragul atins.
   (engine2/build/engine2 și port/cpp17/build/idsr-app trebuie construite; pagina se deschide cu sips, deci macOS) */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const engine2 = require('../app/server/engine2.js'), { reread, decide } = require('../app/server/reread.js'), { measuresOf } = require('../app/web/measures.js');
const DIR = path.join(__dirname, 'tipar-acorduri'), V = process.argv.includes('-v'), FLOOR = { first: 86, again: 108 };
const NAMES = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];
const say = (l) => l.map((n) => (n.rest ? 'r' : '') + (n.dur || '?')).join(' ');
function gray(bmp) {
	const off = bmp.readUInt32LE(10), W = bmp.readInt32LE(18), h = bmp.readInt32LE(22), H = Math.abs(h), n = bmp.readUInt16LE(28) / 8, row = (W * n + 3) & ~3, px = Buffer.alloc(W * H, 255);
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const o = off + (h > 0 ? H - 1 - y : y) * row + x * n, a = n === 4 ? bmp[o + 3] / 255 : 1;
		px[y * W + x] = Math.round(255 * (1 - a) + a * (0.114 * bmp[o] + 0.587 * bmp[o + 1] + 0.299 * bmp[o + 2]));
	}
	return { W, H, px };
}
function truth(xml) {
	const div = +xml.match(/<divisions>(\d+)/)[1];
	return [...xml.matchAll(/<measure[^>]*>(.*?)<\/measure>/gs)].map((m) => [...m[1].matchAll(/<note>(.*?)<\/note>/gs)].filter(([, n]) => !/<chord\/>/.test(n))
		.map(([, n]) => (/<rest/.test(n) ? 'r' : '') + n.match(/<duration>(\d+)/)[1] / div).join(' '));
}
// numele notelor fiecărei măsuri, de jos în sus: [eveniment] → [„la♭”, …]
function pitches(xml) {
	return [...xml.matchAll(/<measure[^>]*>(.*?)<\/measure>/gs)].map((m) => {
		const o = [];
		for (const [, n] of m[1].matchAll(/<note>(.*?)<\/note>/gs)) {
			if (!/<chord\/>/.test(n)) o.push([]);
			const p = n.match(/<step>(.)<\/step>(?:<alter>(-?\d)<\/alter>)?<octave>(\d)/);
			if (p) { const s = 'CDEFGAB'.indexOf(p[1]), a = +(p[2] || 0); o[o.length - 1].push([7 * p[3] + s, NAMES[s] + (a > 0 ? '♯' : a < 0 ? '♭' : '')]); }
		}
		return o.map((e) => e.sort((a, b) => a[0] - b[0]).map((t) => t[1]));
	});
}
(async () => {
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'idsr-recitire-')), wrong = [];
	let first = 0, again = 0, total = 0, notes = 0, unsure = 0, short = 0;
	const vote = (reading, n) => Array.from({ length: n }, () => ({ reading, list: [], ok: true }));
	const rule = (ok, reading, votes, want) => { const d = decide({ ok, reading }, votes); if ((d && d.kind) != want) wrong.push(`regula votului: ${d && d.kind}, așteptat ${want}`); };
	rule(false, '', vote('4', 1), null); // o singură privire nu corectează nimic
	rule(false, '', vote('4', 2), 'corectată');
	rule(false, '', [...vote('4', 2), ...vote('2 2', 1)], null); // două citiri care se contrazic
	rule(true, '4', [...vote('4', 1), ...vote('2 2', 2)], 'contrazisă');
	rule(true, '4', [...vote('4', 2), ...vote('2 2', 2)], null);
	try {
		for (const name of fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))) {
			const meta = JSON.parse(fs.readFileSync(path.join(DIR, name + '.json'))), xml = fs.readFileSync(path.join(DIR, name + '.musicxml'), 'utf8'), T = truth(xml), N = pitches(xml), bmp = path.join(tmp, name + '.bmp');
			execFileSync('sips', ['-s', 'format', 'bmp', path.join(DIR, name + '.png'), '--out', bmp], { stdio: 'ignore' });
			const { W, H, px } = gray(fs.readFileSync(bmp)), R = JSON.parse(await engine2.run(W, H, px, 'gray8'));
			R.brain = await engine2.brain(R.relations, meta.meter);
			const A = await reread(px, W, H, meta.meter, R);
			total += T.length;
			for (const m of measuresOf(R)) {
				const k = m.m.staff, i = m.m.index, at = meta.systems.slice(0, k).reduce((a, b) => a + b, 0) + i, want = i < meta.systems[k] ? T[at] : null;
				const z = A.measures.find((q) => q.staff === k && q.index === i), fixed = z && z.kind === 'corectată', ok = fixed || (m.ok && !(z && z.kind === 'contrazisă')), got = say(fixed ? z.list : m.list);
				if (m.ok && say(m.list) === want) first++;
				if (ok && got === want) again++;
				if (ok && got !== want) wrong.push(`${name} portativul ${k} măsura ${i}: citit ${got}, adevăr ${want}`);
				// (notele date drept sigure în măsurile corectate; un acord cu un cap pierdut se numără, nu e o notă greșită)
				if (fixed && got === want) z.list.forEach((e, q) => {
					const w = N[at][q];
					if (e.tones.some((t) => t.endsWith('?'))) unsure += e.tones.length;
					else if (e.tones.length < w.length) short++;
					else if (e.tones.join() === w.join()) notes += w.length;
					else wrong.push(`${name} portativul ${k} măsura ${i}: ${e.tones} date drept sigure, adevăr ${w}`);
				});
				if (V && (!ok || fixed)) console.log(`  ${name} portativul ${k} măsura ${i}: ${say(m.list) || '–'} → ${ok ? got : 'nedovedită'} (adevăr ${want})`);
			}
		}
	} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
	for (const w of wrong) console.log('  ✗ ' + w);
	const bad = wrong.length || first < FLOOR.first || again < FLOOR.again;
	console.log(`${bad ? '✗' : '✓'} test/recitire.js: ${first}/${total} măsuri dovedite la prima citire, ${again}/${total} după recitire, în cele corectate ${notes} note cu înălțimea corectă, ${unsure} nesigure, ${short} acorduri cu un cap lipsă; ${wrong.length} greșite (praguri ${FLOOR.first} / ${FLOOR.again})`);
	process.exitCode = bad ? 1 : 0;
})();
