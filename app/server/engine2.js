/* IDSR · engine2 (motorul nou, engine2/build/engine2): construit la nevoie din engine2/src, rulat ca proces separat
   (antetul JSON + pixelii rgba8 / gray8 pe stdin → JSON pe stdout). Nimic din motor nu e reimplementat aici. */
'use strict';
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', '..', 'engine2');
const BIN = path.join(DIR, 'build', 'engine2');

function newestSource() {
	let t = fs.statSync(path.join(DIR, 'build.sh')).mtimeMs;
	for (const f of fs.readdirSync(path.join(DIR, 'src'))) t = Math.max(t, fs.statSync(path.join(DIR, 'src', f)).mtimeMs);
	return t;
}

// binarul la zi cu sursele (altfel îl construiește); întoarce data surselor, folosită ca cheie de cache
function ensure(log = console.log) {
	const src = newestSource();
	if (!fs.existsSync(BIN) || fs.statSync(BIN).mtimeMs < src) {
		log('IDSR: construiesc engine2 (engine2/build.sh)…');
		const p = spawnSync('./build.sh', [], { cwd: DIR, stdio: ['ignore', 'pipe', 'pipe'] });
		if (p.status !== 0) throw new Error(`engine2/build.sh a eșuat:\n${p.stdout}\n${p.stderr}`);
	}
	return src;
}

function run(width, height, pixels, format = 'rgba8', { timeoutMs = 60000 } = {}) {
	return new Promise((resolve, reject) => {
		const child = spawn(BIN, [], { stdio: ['pipe', 'pipe', 'pipe'] });
		const out = [], err = [];
		const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
		child.stdout.on('data', (b) => out.push(b));
		child.stderr.on('data', (b) => err.push(b));
		child.on('error', (e) => { clearTimeout(timer); reject(e); });
		child.on('close', (code) => {
			clearTimeout(timer);
			if (code === 0) resolve(Buffer.concat(out));
			else reject(Object.assign(new Error(Buffer.concat(out).toString('utf8').slice(0, 300) + Buffer.concat(err).toString('utf8').slice(0, 300) || `engine2 a ieșit cu codul ${code}`), { engine: true }));
		});
		child.stdin.on('error', () => {});
		child.stdin.end(Buffer.concat([Buffer.from(JSON.stringify({ width, height, format }) + '\n'), pixels]));
	});
}

// Stratul 4 (port/cpp17, `idsr-app --brain`) pe contractul G scris de engine2: verdictele măsurilor, duratele, propunerile
// pentru om. meter = "n/d" (scris pe foaie, spus de om) sau null (dedus din măsuri)
const BRAIN_BIN = path.join(__dirname, '..', '..', 'port', 'cpp17', 'build', 'idsr-app');
function solve(relations, meter, timeoutMs = 60000) {
	return new Promise((resolve) => {
		const child = spawn(BRAIN_BIN, ['--brain'], { stdio: ['pipe', 'pipe', 'pipe'] });
		const out = [], err = [];
		const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
		child.stdout.on('data', (b) => out.push(b));
		child.stderr.on('data', (b) => err.push(b));
		child.on('error', (e) => { clearTimeout(timer); resolve({ error: e.message }); });
		child.on('close', (code) => {
			clearTimeout(timer);
			let r;
			try { r = JSON.parse(Buffer.concat(out).toString('utf8').split('\n').find(Boolean)); }
			catch (e) { r = { ok: false, error: Buffer.concat(err).toString('utf8').slice(0, 300) || `Stratul 4 a ieșit cu codul ${code}` }; }
			const b = r.brain;
			if (!r.ok || b.error) return resolve({ error: r.error || (b && b.error) });
			const T = new Map((b.proposals || []).map((p) => [p.measure, p]));
			resolve({
				T: b.meter.T, segments: (b.meter.segments || []).map((s) => ({ staff: s.staff, T: s.T, n: s.measures.length })), rank: b.meterRank || [],
				measures: b.measures.map((m) => { const p = T.get(m.id); if (p && CLAIM.has(m.verdict) && ((!meter && !TEXT[p.T]) || !fills(m, p))) return open(m, p, !!TEXT[p.T]); return { staff: m.staff, index: m.index, bars: m.bars, verdict: m.verdict, total: m.total, events: m.events, rule: m.rule, T: p ? p.T : null, assumed: p ? p.assumed : true, options: p ? p.options : [] }; }),
				events: b.events.map((e) => ({ id: e.id, stem: e.stem, heads: e.heads, kind: e.kind, symbol: e.symbol, duration: e.duration, value: e.value })),
			});
		});
		child.stdin.on('error', () => {});
		child.stdin.end(JSON.stringify({ id: 'p', meter, relations, propose: true }) + '\n');
	});
}
// o măsură rămâne deschisă, când metrul ei nu ține: dedus din câteva măsuri, dar unul care
// nu se scrie (13/4, 5/2: note citite greșit la fel de multe ori), ori când notele ei nu dau durata pe care o are
// măsura pe celelalte portative. Citirea directă rămâne la îndemâna omului (events)
const open = (m, p, keep) => ({ staff: m.staff, index: m.index, bars: m.bars, verdict: 'contradicție', total: m.total, events: m.events, T: keep ? p.T : null, assumed: true, options: [] });
const same = (a, b) => Math.abs(value(a) - value(b)) < 1e-9, endOf = (o) => Math.max(0, ...o.notes.map((n) => value(n.on) + value(n.duration)));
// (și suma proprie a măsurii: un triolet citit ca note obișnuite dă 13/4, iar pe două voci ar părea că umple 3)
const fills = (m, p) => (m.total == null || same(m.total, p.T)) && (!p.options.length || same(endOf(p.options[0]), p.T));
const CLAIM = new Set(['dovedit', 'consistent', 'rezolvat-prin-ecuație']);
const TEXT = { '3/2': '3/8', 2: '2/4', 3: '3/4', 4: '4/4', '9/2': '9/8', 5: '5/4', 6: '3/2' }; // T în pătrimi → scrierea obișnuită
const quarters = (t) => { const [n, d] = t.split('/').map(Number); return 4 * n / d; };
const value = (s) => { const [a, b] = String(s).split('/').map(Number); return b ? a / b : a; };
// metrul spus de om e valabil peste tot, afară de rândurile pe care măsurile însele dovedesc alt metru (segmentele deduse).
// Fără metru spus: dacă toată pagina are un singur T dedus, măsurile rămase se rezolvă cu el
async function brain(relations, meter) {
	const free = solve(relations, null);
	let text = meter, F = null;
	if (!text) { F = await free; if (F.error) return { meter: null, error: F.error }; if (F.T == null || !TEXT[F.T]) return { meter: null, deduced: null, ...F }; text = TEXT[F.T]; }
	const [A, f] = await Promise.all([solve(relations, text), F || free]);
	if (A.error) return { meter, error: A.error };
	if (f.error) return { meter, deduced: null, ...A };
	const other = new Map(f.measures.filter((m) => !m.assumed && Math.abs(value(m.T) - quarters(text)) > 1e-9).map((m) => [m.staff + ':' + m.index, m]));
	const off = A.events.length, shift = (m) => ({ ...m, events: m.events.map((e) => e + off), options: m.options.map((o) => ({ ...o, dropped: o.dropped.map((e) => e + off), notes: o.notes.map((n) => ({ ...n, event: n.event == null ? null : n.event + off })) })) });
	return { meter, deduced: meter ? null : text, segments: f.segments, rank: f.rank, measures: A.measures.map((m) => { const o = other.get(m.staff + ':' + m.index); return o ? shift(o) : m; }), events: A.events.concat(f.events.map((e) => ({ ...e, id: e.id + off }))) };
}
async function withBrain(buf, meter) {
	const R = JSON.parse(buf.toString('utf8'));
	if (!R.relations || !fs.existsSync(BRAIN_BIN)) return buf;
	R.brain = await brain(R.relations, meter);
	return Buffer.from(JSON.stringify(R));
}

module.exports = { BIN, ensure, run, brain, withBrain, fills };
