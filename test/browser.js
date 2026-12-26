/* IDSR · un browser adevărat pentru teste, fără nicio dependență: Chrome (headless) pornit cu un profil gol, condus prin protocolul
   lui de depanare. Tastele sunt apăsări trimise browserului (Input.dispatchKeyEvent), nu evenimente fabricate în pagină.
   open() → { eval, key, files, wait, close, base } ori null dacă pe calculator nu e niciun Chrome. */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');

function chrome() {
	if (process.env.CHROME) return process.env.CHROME;
	const dir = path.join(os.homedir(), 'Library/Caches/ms-playwright');
	const mine = fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse().flatMap((d) => fs.readdirSync(path.join(dir, d)).filter((x) => x.startsWith('chrome-headless-shell')).map((x) => path.join(dir, d, x, 'chrome-headless-shell'))) : [];
	return [...mine, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((f) => fs.existsSync(f)) || null;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CODE = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Enter: 13, Tab: 9, Escape: 27, Backspace: 8, Delete: 46, ' ': 32 };

async function open() {
	const bin = chrome();
	if (!bin) return null;
	const port = 20000 + (process.pid % 20000), base = `http://127.0.0.1:${port}`, prof = fs.mkdtempSync(path.join(os.tmpdir(), 'idsr-chrome-'));
	const srv = spawn(process.execPath, [path.join(ROOT, 'app/server/server.js'), `--port=${port}`], { stdio: 'ignore' });
	const br = spawn(bin, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--window-size=1400,900', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
	const close = async () => { const gone = new Promise((r) => br.on('exit', r)); srv.kill(); br.kill(); await Promise.race([gone, sleep(3000)]); fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); };
	try {
		const ws = await new Promise((res, rej) => { let t = ''; br.stderr.on('data', (b) => { t += b; const m = t.match(/ws:\/\/[^\s]+/); if (m) res(m[0]); }); br.on('exit', () => rej(new Error('Chrome nu a pornit: ' + t.slice(-300)))); setTimeout(() => rej(new Error('Chrome nu răspunde')), 20000).unref(); });
		for (let i = 0; ; i++) { try { if ((await fetch(base + '/partitura')).ok) break; } catch (e) { if (i > 100) throw new Error('serverul nu a pornit'); } await sleep(100); }
		const tab = await (await fetch(`http://${new URL(ws).host}/json/new?${encodeURIComponent(base + '/partitura')}`, { method: 'PUT' })).json();
		const s = new WebSocket(tab.webSocketDebuggerUrl), wait4 = new Map(); let id = 0; const errors = [];
		await new Promise((r, j) => { s.onopen = r; s.onerror = j; });
		s.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && wait4.has(m.id)) { const [res, rej] = wait4.get(m.id); wait4.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); };
		const cdp = (method, params = {}) => new Promise((res, rej) => { wait4.set(++id, [res, rej]); s.send(JSON.stringify({ id, method, params })); });
		await cdp('Runtime.enable'); await cdp('Page.enable'); await cdp('DOM.enable');
		const evaluate = async (js) => { const r = await cdp('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text); return r.result.value; };
		// key('ArrowUp', { shift, cmd }) — o tastă apăsată și ridicată
		const key = async (k, { shift = false, cmd = false } = {}) => {
			const vk = CODE[k] || k.toUpperCase().charCodeAt(0), modifiers = (shift ? 8 : 0) | (cmd ? 4 : 0), text = k === 'Enter' ? '\r' : k.length === 1 && !cmd ? k : undefined;
			await cdp('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: shift && k.length === 1 ? k.toUpperCase() : k, windowsVirtualKeyCode: vk, modifiers, text });
			await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: k, windowsVirtualKeyCode: vk, modifiers });
		};
		const files = async (sel, list) => { const { root } = await cdp('DOM.getDocument'), { nodeId } = await cdp('DOM.querySelector', { nodeId: root.nodeId, selector: sel }); await cdp('DOM.setFileInputFiles', { nodeId, files: list }); };
		const wait = async (js, ms = 60000) => { for (const t0 = Date.now(); Date.now() - t0 < ms;) { if (await evaluate(js)) return true; await sleep(60); } throw new Error('n-a mai venit: ' + js); };
		const shot = async (file) => fs.writeFileSync(file, Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
		await wait("typeof IDSRapp !== 'undefined'");
		return { eval: evaluate, key, files, wait, shot, close, base, errors, cdp };
	} catch (e) { await close(); throw e; }
}
module.exports = { open, chrome };
