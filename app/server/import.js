/* IDSR · aducerea partiturii utilizatorului la o imagine pe care browserul o poate deschide: PDF → pagina k (poppler,
   pdftoppm), HEIC / TIFF / altele → PNG (sips, macOS). Fișierul stă doar într-un director temporar, șters la sfârșit. */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const LONG_SIDE = 4000; // latura lungă a paginii randate (~340 dpi la A4)
const userError = (m) => Object.assign(new Error(m), { user: true });

function exec(cmd, args) {
	return new Promise((resolve, reject) => {
		const c = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
		const out = [], err = [];
		const timer = setTimeout(() => c.kill('SIGKILL'), 45000);
		c.stdout.on('data', (b) => out.push(b));
		c.stderr.on('data', (b) => err.push(b));
		c.on('error', (e) => { clearTimeout(timer); reject(e.code === 'ENOENT' ? userError(`programul ${cmd} nu e instalat pe acest calculator`) : e); });
		c.on('close', (code) => { clearTimeout(timer); resolve({ code, out: Buffer.concat(out).toString('utf8'), err: Buffer.concat(err).toString('utf8') }); });
	});
}
async function inTemp(fn) {
	const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'idsr-'));
	try { return await fn(dir); } finally { await fs.promises.rm(dir, { recursive: true, force: true }); }
}

function pdfPage(buf, page) {
	return inTemp(async (dir) => {
		const src = path.join(dir, 'in.pdf');
		await fs.promises.writeFile(src, buf);
		const info = await exec('pdfinfo', [src]);
		const pages = Number((info.out.match(/^Pages:\s+(\d+)/m) || [])[1] || 0);
		if (!pages) throw userError('PDF-ul nu poate fi citit' + (/password/i.test(info.err) ? ' (e protejat cu parolă)' : ''));
		if (!Number.isInteger(page) || page < 1 || page > pages) throw userError(`PDF-ul are ${pages} pagini`);
		const r = await exec('pdftoppm', ['-png', '-gray', '-singlefile', '-scale-to', String(LONG_SIDE), '-f', String(page), '-l', String(page), src, path.join(dir, 'out')]);
		if (r.code !== 0) throw userError('pagina PDF nu poate fi desenată');
		return { pages, png: await fs.promises.readFile(path.join(dir, 'out.png')) };
	});
}

function toPng(buf) {
	return inTemp(async (dir) => {
		const src = path.join(dir, 'in'), dst = path.join(dir, 'out.png');
		await fs.promises.writeFile(src, buf);
		const r = await exec('sips', ['-s', 'format', 'png', src, '--out', dst]);
		if (r.code !== 0 || !fs.existsSync(dst)) throw userError('fișierul nu e o imagine sau un PDF pe care să-l pot deschide');
		return fs.promises.readFile(dst);
	});
}

module.exports = { pdfPage, toPng };
