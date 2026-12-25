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

// scribe, rung: profilul scribului (app/web/scribe.js, SCRIBE.ask)
function run(width, height, pixels, format = 'rgba8', { timeoutMs = 60000, scribe, rung } = {}) {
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
		child.stdin.end(Buffer.concat([Buffer.from(JSON.stringify({ width, height, format, scribe, rung }) + '\n'), pixels]));
	});
}

// Stratul 4 (port/cpp17, `idsr-app --brain`) pe contractul G scris de engine2; ce întreabă și cum pune laolaltă: app/web/brain.js
const BRAIN_BIN = path.join(__dirname, '..', '..', 'port', 'cpp17', 'build', 'idsr-app');
function ask(request, timeoutMs = 60000) {
	return new Promise((resolve) => {
		const child = spawn(BRAIN_BIN, ['--brain'], { stdio: ['pipe', 'pipe', 'pipe'] });
		const out = [], err = [];
		const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
		child.stdout.on('data', (b) => out.push(b));
		child.stderr.on('data', (b) => err.push(b));
		child.on('error', (e) => { clearTimeout(timer); resolve({ ok: false, error: e.message }); });
		child.on('close', (code) => {
			clearTimeout(timer);
			try { resolve(JSON.parse(Buffer.concat(out).toString('utf8').split('\n').find(Boolean))); }
			catch (e) { resolve({ ok: false, error: Buffer.concat(err).toString('utf8').slice(0, 300) || `Stratul 4 a ieșit cu codul ${code}` }); }
		});
		child.stdin.on('error', () => {});
		child.stdin.end(JSON.stringify(request) + '\n');
	});
}
const { brain, fills, written } = require('../web/brain.js').make(ask);
async function withBrain(buf, meter, carry) {
	const R = JSON.parse(buf.toString('utf8'));
	if (!R.relations || !fs.existsSync(BRAIN_BIN)) return buf;
	R.brain = await brain(R.relations, meter, carry);
	return Buffer.from(JSON.stringify(R));
}

module.exports = { BIN, ensure, run, brain, withBrain, fills, written };
