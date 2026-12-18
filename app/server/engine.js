/* IDSR · serverul aplicației — motorul C++17 de producție (port/cpp17/build/idsr-app, construit cu INSPECT=0).
   Binarul e construit automat la pornire dacă lipsește sau e mai vechi decât sursele (aceeași amprentă ca build.sh:
   src/** + tools/** + build.sh). Fiecare reconstrucție = un proces `idsr-app --encode-idsr` (cerere pe stdin, octeții
   .idsr pe stdout); stratul brut de depanare = un proces `idsr-app --batch` (fără inspect). Nimic din motor nu e
   reimplementat aici. */
'use strict';
const { spawn, spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT_DIR = path.join(__dirname, '..', '..', 'port', 'cpp17');
const BIN_REL = 'build/idsr-app';
const BIN = path.join(PORT_DIR, BIN_REL);

// amprenta surselor, aceeași formă ca port/cpp17/build.sh: fișierele în ordinea octeților a căilor, „cale \0 conținut \0”
function srcFp() {
	const files = [];
	const walk = (rel) => {
		for (const d of fs.readdirSync(path.join(PORT_DIR, rel), { withFileTypes: true })) {
			const r = rel + '/' + d.name;
			if (d.isDirectory()) walk(r); else if (d.isFile()) files.push(r);
		}
	};
	walk('src'); walk('tools');
	files.sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
	files.push('build.sh');
	const h = crypto.createHash('sha256');
	for (const f of files) { h.update(f); h.update(Buffer.from([0])); h.update(fs.readFileSync(path.join(PORT_DIR, f))); h.update(Buffer.from([0])); }
	return h.digest('hex').slice(0, 16);
}

function version() {
	if (!fs.existsSync(BIN)) return null;
	const p = spawnSync(BIN, ['--version']);
	if (p.status !== 0) return null;
	try { return JSON.parse(p.stdout.toString('utf8')); } catch (e) { return null; }
}

// binarul de producție, la zi cu sursele; altfel îl construiește (INSPECT=0) — sau aruncă o eroare explicită
function ensure(log = console.log) {
	const fp = srcFp();
	let v = version();
	if (v && v.src === fp && v.inspect === false) return v;
	log(`IDSR: construiesc motorul de producție (${BIN_REL}, INSPECT=0, surse ${fp})…`);
	const p = spawnSync('./build.sh', [], { cwd: PORT_DIR, env: Object.assign({}, process.env, { OUT: BIN_REL, INSPECT: '0' }), stdio: ['ignore', 'pipe', 'pipe'] });
	if (p.status !== 0) throw new Error(`build.sh a eșuat (codul ${p.status}):\n${p.stdout}\n${p.stderr}`);
	v = version();
	if (!v || v.src !== fp || v.inspect !== false) throw new Error(`motorul construit nu corespunde surselor (${JSON.stringify(v)}, aștept src ${fp}, inspect false)`);
	return v;
}

// un proces al motorului: argumentele, intrarea pe stdin → Promise<Buffer stdout>; eroarea poartă .engine = true
function run(args, input, timeoutMs) {
	return new Promise((resolve, reject) => {
		const child = spawn(BIN, args, { stdio: ['pipe', 'pipe', 'pipe'] });
		const out = [], err = [];
		let done = false;
		const timer = setTimeout(() => { if (!done) { child.kill('SIGKILL'); finish(new Error(`motorul a depășit ${timeoutMs / 1000} s`)); } }, timeoutMs);
		const finish = (e, buf) => { if (done) return; done = true; clearTimeout(timer); if (e) reject(e); else resolve(buf); };
		child.stdout.on('data', (b) => out.push(b));
		child.stderr.on('data', (b) => err.push(b));
		child.on('error', (e) => finish(e));
		child.on('close', (code) => {
			if (code === 0) finish(null, Buffer.concat(out));
			else finish(Object.assign(new Error(Buffer.concat(err).toString('utf8').trim() || `motorul a ieșit cu codul ${code}`), { engine: true }));
		});
		child.stdin.on('error', () => {}); // (procesul poate refuza antetul înainte să citească imaginea: eroarea vine pe stderr)
		child.stdin.end(input);
	});
}

// o reconstrucție: antetul (deja validat de apelant) + octeții imaginii → Promise<Buffer .idsr>
function encode(header, pixels, { timeoutMs = 120000 } = {}) {
	return run(['--encode-idsr'], Buffer.concat([Buffer.from(JSON.stringify(header) + '\n'), pixels]), timeoutMs);
}

// Stratul 1 brut, pe calea existentă `--batch` (fără "want": inspect nu rulează; binarul e oricum INSPECT=0):
// aceeași imagine rgba8 → Promise<res> = { lines, chains, tokens, graph, stats }, exact cum îl scrie motorul
async function rawS1(width, height, pixels, { timeoutMs = 120000 } = {}) {
	const head = { id: 'debug-s1', width, height, format: 'rgba8' };
	const out = await run(['--batch'], Buffer.concat([Buffer.from(JSON.stringify(head) + '\n'), pixels]), timeoutMs);
	const nl = out.indexOf(0x0A);
	let o;
	try { o = JSON.parse(out.subarray(0, nl < 0 ? out.length : nl).toString('utf8')); }
	catch (e) { throw Object.assign(new Error('răspunsul --batch nu e JSON: ' + e.message), { engine: true }); }
	if (!o.ok) throw Object.assign(new Error(o.error || 'motorul a refuzat imaginea'), { engine: true });
	return o.res;
}

// ieșirea întreagă a lui `--batch` (res + relations): pentru cerneala elementelor neexplicate (app/server/ink.js)
async function rawBatch(width, height, pixels, { timeoutMs = 120000 } = {}) {
	const head = { id: 'ink', width, height, format: 'rgba8' };
	const out = await run(['--batch'], Buffer.concat([Buffer.from(JSON.stringify(head) + '\n'), pixels]), timeoutMs);
	const nl = out.indexOf(0x0A);
	let o;
	try { o = JSON.parse(out.subarray(0, nl < 0 ? out.length : nl).toString('utf8')); }
	catch (e) { throw Object.assign(new Error('răspunsul --batch nu e JSON: ' + e.message), { engine: true }); }
	if (!o.ok) throw Object.assign(new Error(o.error || 'motorul a refuzat imaginea'), { engine: true });
	return o;
}

module.exports = { BIN, PORT_DIR, srcFp, version, ensure, encode, rawS1, rawBatch };
