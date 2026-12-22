#!/usr/bin/env node
/* IDSR · serverul local al aplicației (Node.js pur: zero dependențe, zero npm install).
     node app/server/server.js [--port=8765] [--host=127.0.0.1] [--open]
       --port=0 → un port liber ales de sistem; adresa reală se scrie pe prima linie de ieșire.

   Servește app/web/ și expune:
     POST /api/reconstruct        corpul = o linie JSON (antetul) + octeții imaginii rgba8 (W·H·4), exact protocolul
                                  `idsr --encode-idsr`: {"width":W,"height":H,"format":"rgba8","meter":"4/4"?,
                                  "source":{"name":"…"}?,"scale":{"precision":"calibrated_paper","mmPerUnit":x}?}
                                  → 200 application/octet-stream (octeții .idsr) · 4xx/5xx {"error":"…"}
     POST /api/debug-s1           același corp ca /api/reconstruct → JSON compact cu Stratul 1 brut (res.lines + res.graph:
                                  noduri, muchii, mase), din `idsr-app --batch` fără inspect; gzip dacă clientul acceptă.
                                  Nu atinge .idsr-ul: doar pentru microscopul aplicației (app/server/debug-s1.js)
     GET  /api/demos              lista scenelor demo
     GET  /api/demos/:slug        metadatele unui demo (cu adresele imaginii și ale reconstrucției)
     GET  /api/demos/:slug/image.png · /api/demos/:slug/scene.idsr
     POST /api/ink                același corp ca /api/reconstruct → JSON: pixelii fiecărui element neexplicat (sursa, id-ul,
                                  clasa — cheile `uelems` din AMBG), din `idsr-app --batch` (app/server/ink.js); nu intră în .idsr
     GET  /api/muscima            paginile V1 MUSCIMA++ cu metrul scris la început (verificarea vizuală)
     GET  /api/muscima/:cheie/image.png   pagina, cerneala neagră pe hârtie albă (app/server/muscima.js)
     GET  /api/muscima/:cheie/scene.idsr  aceeași pagină reconstruită pe server, cu metrul ei (aceiași octeți ca
                                  POST /api/reconstruct cu imaginea de mai sus); …/ink.json = POST /api/ink
     GET  /v2/:cheie.json         engine2 (motorul nou, engine2/) pe pagina V1: obiectele reconstruite + cerneala reziduală
                                  + contractul G și verdictele Stratului 4 (idsr-app --brain, cu metrul scris al paginii)
                                  (app/web/v2.html, deschisă și cu /?pagina=W-27&motor=v2)
     POST /v2/citire              partitura utilizatorului (/partitura): linia JSON {"width":W,"height":H} + W·H octeți gray8
                                  → JSON-ul engine2 (fără verdicte: metrul îl spune omul)
     POST /v2/metru               {"meter":"4/4","relations":G} → verdictele Stratului 4 cu metrul ales de om
     POST /v2/recitire            ca /v2/citire, cu "meter" în antet: se uită din nou, de mai multe ori, la măsurile nedovedite;
                                  răspuns pe linii: {"look":k,"of":n}…, apoi {"looks":n,"measures":[…]} (reread.js)
     POST /v2/pdf?pagina=k        corpul = un PDF → pagina k ca PNG gri (antetul X-Pagini = câte are); app/server/import.js
     POST /v2/imagine             corpul = o imagine pe care browserul nu o deschide (HEIC, TIFF…) → PNG
                                  (nimic din partitura utilizatorului nu se păstrează pe server)
     GET  /api/health             versiunea motorului
   Motorul: port/cpp17/build/idsr-app (INSPECT=0), construit automat la pornire dacă lipsește sau e învechit. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');
const engine = require('./engine.js');
const demos = require('./demos.js');
const debugS1 = require('./debug-s1.js');
const ink = require('./ink.js');
const muscima = require('./muscima.js');
const engine2 = require('./engine2.js');
const { reread } = require('./reread.js');
const imports = require('./import.js');

const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const PORT = Number(arg('port', process.env.PORT || 8765));
const HOST = arg('host', '127.0.0.1');
const OPEN = argv.includes('--open');
const WEB = path.join(__dirname, '..', 'web');
const MAX_PIXELS = 50e6;            // ~200 MB de rgba8; motorul acceptă până la 2^31 − 1, browserul rareori trece de atât
const MAX_HEADER = 64 * 1024;
const MAX_CONCURRENT = 2;           // reconstrucții simultane (fiecare e un proces)

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json; charset=utf-8', '.ico': 'image/x-icon', '.md': 'text/markdown; charset=utf-8' };

function sendJSON(res, code, obj) {
	const b = Buffer.from(JSON.stringify(obj));
	res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': b.length, 'Cache-Control': 'no-store' });
	res.end(b);
}
function sendBytes(res, type, buf, extra = {}) {
	res.writeHead(200, Object.assign({ 'Content-Type': type, 'Content-Length': buf.length, 'Cache-Control': 'no-store' }, extra));
	res.end(buf);
}

// --- coadă simplă: cel mult MAX_CONCURRENT procese ale motorului deodată ---
let running = 0;
const waiting = [];
function withSlot(fn) {
	return new Promise((resolve, reject) => {
		const go = () => { running++; Promise.resolve().then(fn).then(resolve, reject).finally(() => { running--; const n = waiting.shift(); if (n) n(); }); };
		if (running < MAX_CONCURRENT) go(); else waiting.push(go);
	});
}

// --- antetul cererii de reconstrucție: doar câmpurile cunoscute, validate; nimic nu trece mai departe nefiltrat ---
function sanitize(h) {
	if (!h || typeof h !== 'object' || Array.isArray(h)) throw new Error('antetul trebuie să fie un obiect JSON');
	const W = h.width, H = h.height;
	if (!Number.isInteger(W) || !Number.isInteger(H) || W < 1 || H < 1 || W > 1e5 || H > 1e5) throw new Error('width / height trebuie să fie întregi între 1 și 100000');
	if (W * H > MAX_PIXELS) throw new Error(`imaginea are ${W * H} pixeli, peste limita serverului (${MAX_PIXELS})`);
	if (h.format !== 'rgba8') throw new Error('format trebuie să fie "rgba8" (ImageData.data)');
	const out = { width: W, height: H, format: 'rgba8' };
	if (h.meter !== undefined && h.meter !== null && h.meter !== 'auto') {
		if (typeof h.meter !== 'string' || !/^[1-9][0-9]{0,3}\/[1-9][0-9]{0,3}$/.test(h.meter)) throw new Error('meter trebuie să fie "n/d" (ex. "4/4") sau absent');
		out.meter = h.meter;
	}
	if (h.source !== undefined) {
		if (!h.source || typeof h.source !== 'object' || (h.source.name !== undefined && typeof h.source.name !== 'string')) throw new Error('source trebuie să fie {"name":"…"}');
		if (typeof h.source.name === 'string') out.source = { name: h.source.name.slice(0, 256) };
	}
	if (h.scale !== undefined && h.scale !== null) {
		const s = h.scale;
		if (typeof s !== 'object' || !['relative_only', 'calibrated_paper', 'exact_pdf'].includes(s.precision)) throw new Error('scale.precision trebuie să fie relative_only / calibrated_paper / exact_pdf');
		if (s.precision === 'relative_only') out.scale = { precision: 'relative_only' };
		else {
			if (typeof s.mmPerUnit !== 'number' || !Number.isFinite(s.mmPerUnit) || s.mmPerUnit <= 0) throw new Error('scale.mmPerUnit trebuie să fie un număr finit > 0');
			out.scale = { precision: s.precision, mmPerUnit: s.mmPerUnit };
		}
	}
	return out;
}

// corpul unei cereri, cel mult `limit` octeți (altfel răspunde 413 și întoarce null)
async function readBody(req, res, limit) {
	const parts = [];
	let size = 0, tooBig = false;
	await new Promise((resolve, reject) => {
		req.on('data', (b) => { size += b.length; if (tooBig) return; if (size > limit) { tooBig = true; parts.length = 0; resolve(); return; } parts.push(b); });
		req.on('end', resolve);
		req.on('error', reject);
	});
	if (tooBig) { sendJSON(res, 413, { error: `fișierul depășește limita serverului (${Math.round(limit / 1e6)} MB)` }); return null; }
	return Buffer.concat(parts);
}
// corpul unei cereri cu imagine: linia JSON a antetului (validată) + exact width·height·4 octeți rgba8;
// răspunde singur cu eroarea și întoarce null dacă cererea nu e bună
async function readImageRequest(req, res) {
	const body = await readBody(req, res, MAX_HEADER + MAX_PIXELS * 4);
	if (!body) return null;
	const nl = body.indexOf(0x0A);
	if (nl < 0 || nl > MAX_HEADER) { sendJSON(res, 400, { error: 'corpul trebuie să înceapă cu o linie JSON (antetul), terminată cu \\n' }); return null; }
	let header;
	try { header = sanitize(JSON.parse(body.subarray(0, nl).toString('utf8'))); }
	catch (e) { sendJSON(res, 400, { error: 'antet: ' + e.message }); return null; }
	const pixels = body.subarray(nl + 1);
	if (pixels.length !== header.width * header.height * 4) { sendJSON(res, 400, { error: `imaginea are ${pixels.length} octeți, aștept width·height·4 = ${header.width * header.height * 4}` }); return null; }
	return { header, pixels };
}

async function reconstruct(req, res) {
	const r = await readImageRequest(req, res);
	if (!r) return;
	const { header, pixels } = r;
	const t0 = Date.now();
	try {
		const out = await withSlot(() => engine.encode(header, pixels));
		const name = (header.source && header.source.name ? header.source.name.replace(/\.[^.]*$/, '') : 'reconstructie').replace(/[^\w.-]+/g, '_') + '.idsr';
		sendBytes(res, 'application/octet-stream', out, { 'Content-Disposition': `attachment; filename="${name}"`, 'X-IDSR-Engine-Ms': String(Date.now() - t0) });
	} catch (e) {
		sendJSON(res, e.engine ? 422 : 500, { error: e.message });
	}
}

// Stratul 1 brut (microscopul): aceeași imagine, calea existentă --batch, JSON compact; metrul / scara / sursa nu contează
async function debugLayer1(req, res) {
	const r = await readImageRequest(req, res);
	if (!r) return;
	const { header, pixels } = r;
	const t0 = Date.now();
	let raw;
	try { raw = await withSlot(() => engine.rawS1(header.width, header.height, pixels)); }
	catch (e) { return sendJSON(res, e.engine ? 422 : 500, { error: e.message }); }
	const ms = Date.now() - t0;
	const out = debugS1.compact(raw, ENGINE_VERSION);
	out.width = header.width; out.height = header.height;
	let body = Buffer.from(JSON.stringify(out));
	const head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-IDSR-Engine-Ms': String(ms) };
	if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) { body = zlib.gzipSync(body, { level: 6 }); head['Content-Encoding'] = 'gzip'; head.Vary = 'Accept-Encoding'; }
	head['Content-Length'] = body.length;
	res.writeHead(200, head);
	res.end(body);
}

// cerneala elementelor neexplicate (verificarea vizuală): aceeași imagine, calea --batch; rolul vine din .idsr
async function inkLayer(req, res) {
	const r = await readImageRequest(req, res);
	if (!r) return;
	const { header, pixels } = r;
	const t0 = Date.now();
	let raw;
	try { raw = await withSlot(() => engine.rawBatch(header.width, header.height, pixels)); }
	catch (e) { return sendJSON(res, e.engine ? 422 : 500, { error: e.message }); }
	let body = Buffer.from(JSON.stringify(ink.compact(raw, ENGINE_VERSION)));
	const head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-IDSR-Engine-Ms': String(Date.now() - t0) };
	if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) { body = zlib.gzipSync(body, { level: 6 }); head['Content-Encoding'] = 'gzip'; head.Vary = 'Accept-Encoding'; }
	head['Content-Length'] = body.length;
	res.writeHead(200, head);
	res.end(body);
}

// paginile V1 reconstruite pe server (aceeași imagine, același motor, metrul scris pe pagină): telefonul descarcă
// .idsr-ul și cerneala, nu mai urcă pixelii; rezultatele se păstrează cât trăiește serverul (motorul nu se schimbă)
const muscCache = new Map();
async function muscimaPage(req, res, parts) {
	if (parts.length !== 2) return sendJSON(res, 404, { error: 'resursă necunoscută' });
	const [key, what] = parts;
	if (what === 'image.png') { const png = muscima.image(key); return png ? sendBytes(res, 'image/png', png) : sendJSON(res, 404, { error: 'pagină necunoscută' }); }
	if (what !== 'scene.idsr' && what !== 'ink.json') return sendJSON(res, 404, { error: 'resursă necunoscută' });
	if (!muscima.PAGES.some((x) => x.key === key)) return sendJSON(res, 404, { error: 'pagină fără metru scris la început (doar engine2: /v2.html)' });
	const pg = muscima.rgba(key);
	if (!pg) return sendJSON(res, 404, { error: 'pagină necunoscută' });
	const ck = key + '/' + what;
	try {
		if (!muscCache.has(ck)) {
			const job = what === 'scene.idsr'
				? withSlot(() => engine.encode({ width: pg.width, height: pg.height, format: 'rgba8', meter: pg.page.meter, source: { name: pg.page.page + '.png' } }, pg.rgba))
				: withSlot(() => engine.rawBatch(pg.width, pg.height, pg.rgba)).then((raw) => Buffer.from(JSON.stringify(ink.compact(raw, ENGINE_VERSION))));
			muscCache.set(ck, job);
			job.catch(() => muscCache.delete(ck));
		}
		const out = await muscCache.get(ck);
		if (what === 'scene.idsr') return sendBytes(res, 'application/octet-stream', out, { 'Content-Disposition': `attachment; filename="${pg.page.page}.idsr"` });
		let body = out;
		const head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
		if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) { body = zlib.gzipSync(body, { level: 6 }); head['Content-Encoding'] = 'gzip'; head.Vary = 'Accept-Encoding'; }
		head['Content-Length'] = body.length;
		res.writeHead(200, head);
		res.end(req.method === 'HEAD' ? undefined : body);
	} catch (e) { sendJSON(res, e.engine ? 422 : 500, { error: e.message }); }
}

// engine2 (motorul nou) pe o pagină V1: GET /v2/<cheie>.json → obiectele reconstruite + cerneala reziduală (app/web/v2.html)
const v2Cache = new Map();
async function engine2Page(req, res, key) {
	const pg = muscima.rgba(key);
	if (!pg) return sendJSON(res, 404, { error: 'pagină necunoscută' });
	try {
		const ver = engine2.ensure();
		const ck = key + '@' + ver;
		if (!v2Cache.has(ck)) {
			const job = withSlot(() => engine2.run(pg.width, pg.height, pg.rgba)).then((buf) => engine2.withBrain(buf, pg.page.meter));
			v2Cache.set(ck, job);
			job.catch(() => v2Cache.delete(ck));
		}
		let body = await v2Cache.get(ck);
		const head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
		if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) { body = zlib.gzipSync(body, { level: 6 }); head['Content-Encoding'] = 'gzip'; head.Vary = 'Accept-Encoding'; }
		head['Content-Length'] = body.length;
		res.writeHead(200, head);
		res.end(req.method === 'HEAD' ? undefined : body);
	} catch (e) { sendJSON(res, e.engine ? 422 : 500, { error: e.message }); }
}

function sendCompact(req, res, body) {
	const head = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
	if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) { body = zlib.gzipSync(body, { level: 4 }); head['Content-Encoding'] = 'gzip'; head.Vary = 'Accept-Encoding'; }
	head['Content-Length'] = body.length;
	res.writeHead(200, head);
	res.end(body);
}

// partitura utilizatorului prin engine2: citirea, verdictele cu metrul ales de om, conversia PDF / HEIC
const METER = /^[1-9][0-9]?\/(1|2|4|8|16)$/;
async function userScore(req, res, what, url) {
	if (req.method !== 'POST') return sendJSON(res, 405, { error: 'folosește POST' });
	const body = await readBody(req, res, 200e6);
	if (!body) return;
	try {
		if (what === 'citire' || what === 'recitire') {
			const nl = body.indexOf(0x0A);
			let h = null;
			try { h = JSON.parse(body.subarray(0, Math.max(0, Math.min(nl, MAX_HEADER))).toString('utf8')); } catch (e) { /* refuzat mai jos */ }
			const W = h && h.width, H = h && h.height;
			if (!Number.isInteger(W) || !Number.isInteger(H) || W < 8 || H < 8 || W * H > MAX_PIXELS || body.length - nl - 1 !== W * H) return sendJSON(res, 400, { error: 'aștept o linie JSON {"width","height"} urmată de width·height octeți gri' });
			engine2.ensure();
			const px = body.subarray(nl + 1);
			if (what === 'citire') return sendCompact(req, res, await withSlot(() => engine2.run(W, H, px, 'gray8')));
			if (!METER.test(h.meter)) return sendJSON(res, 400, { error: 'aștept "meter":"n/d" în antet' });
			await withSlot(async () => {
				const R = JSON.parse((await engine2.withBrain(await engine2.run(W, H, px, 'gray8'), h.meter)).toString('utf8'));
				if (!R.brain || R.brain.error) return sendJSON(res, 422, { error: (R.brain && R.brain.error) || 'Stratul 4 nu a răspuns' });
				res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' });
				const say = (o) => { if (!res.destroyed) res.write(JSON.stringify(o) + '\n'); };
				try { say(await reread(px, W, H, h.meter, R, (look, of) => say({ look, of }))); } catch (e) { say({ error: e.message }); }
				res.end();
			});
			return;
		}
		if (what === 'metru') {
			let q = null;
			try { q = JSON.parse(body.toString('utf8')); } catch (e) { /* refuzat mai jos */ }
			if (!q || !METER.test(q.meter) || !q.relations || typeof q.relations !== 'object') return sendJSON(res, 400, { error: 'aștept {"meter":"n/d","relations":{…}}' });
			return sendCompact(req, res, Buffer.from(JSON.stringify(await withSlot(() => engine2.brain(q.relations, q.meter)))));
		}
		if (what === 'pdf') {
			const r = await withSlot(() => imports.pdfPage(body, Number(url.searchParams.get('pagina') || 1)));
			return sendBytes(res, 'image/png', r.png, { 'X-Pagini': String(r.pages) });
		}
		return sendBytes(res, 'image/png', await withSlot(() => imports.toPng(body)));
	} catch (e) { sendJSON(res, e.engine || e.user ? 422 : 500, { error: e.message }); }
}

async function demo(res, parts) {
	if (parts.length === 0) return sendJSON(res, 200, demos.list().map((d) => ({ id: d.id, slug: d.slug, label: d.label, kind: d.kind, url: `/api/demos/${d.slug}` })));
	const d = demos.get(parts[0]);
	if (!d) return sendJSON(res, 404, { error: 'demo necunoscut: ' + parts[0] });
	if (parts.length === 1) return sendJSON(res, 200, d.meta);
	if (parts[1] === 'image.png' && parts.length === 2) return sendBytes(res, 'image/png', d.png);
	if (parts[1] === 'scene.idsr' && parts.length === 2) {
		if (!d.idsr) {
			const header = { width: d.meta.width, height: d.meta.height, format: 'rgba8', source: { name: d.meta.slug + '.png' } };
			if (d.meta.meter) header.meter = d.meta.meter;
			d.idsr = await withSlot(() => engine.encode(header, d.rgba));
		}
		return sendBytes(res, 'application/octet-stream', d.idsr, { 'Content-Disposition': `attachment; filename="${d.meta.slug}.idsr"` });
	}
	return sendJSON(res, 404, { error: 'resursă necunoscută' });
}

function staticFile(req, res, pathname) {
	let rel;
	try { rel = decodeURIComponent(pathname); } catch (e) { return sendJSON(res, 400, { error: 'cale invalidă' }); }
	if (rel.endsWith('/')) rel += 'index.html';
	const file = path.normalize(path.join(WEB, rel));
	if (!file.startsWith(WEB + path.sep)) return sendJSON(res, 403, { error: 'interzis' });
	const type = MIME[path.extname(file).toLowerCase()];
	if (!type) return sendJSON(res, 404, { error: 'negăsit' });
	fs.readFile(file, (err, buf) => {
		if (err) return sendJSON(res, 404, { error: 'negăsit' });
		res.writeHead(200, { 'Content-Type': type, 'Content-Length': buf.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
		res.end(req.method === 'HEAD' ? undefined : buf);
	});
}

let ENGINE_VERSION = null;
const server = http.createServer(async (req, res) => {
	try {
		const url = new URL(req.url, 'http://x');
		const p = url.pathname;
		if (p === '/api/reconstruct') {
			if (req.method !== 'POST') return sendJSON(res, 405, { error: 'folosește POST' });
			return await reconstruct(req, res);
		}
		if (p === '/api/debug-s1') {
			if (req.method !== 'POST') return sendJSON(res, 405, { error: 'folosește POST' });
			return await debugLayer1(req, res);
		}
		if (p === '/api/ink') {
			if (req.method !== 'POST') return sendJSON(res, 405, { error: 'folosește POST' });
			return await inkLayer(req, res);
		}
		if (p === '/api/muscima') return sendJSON(res, 200, url.searchParams.get('toate') ? muscima.listAll() : muscima.list());
		if (p.startsWith('/api/muscima/')) {
			if (req.method !== 'GET' && req.method !== 'HEAD') return sendJSON(res, 405, { error: 'folosește GET' });
			return await muscimaPage(req, res, p.split('/').slice(3).filter(Boolean).map(decodeURIComponent));
		}
		if (p === '/api/health') return sendJSON(res, 200, { ok: true, engine: ENGINE_VERSION, format: 'idsr v1.0' });
		if (p === '/api/demos' || p.startsWith('/api/demos/')) {
			if (req.method !== 'GET') return sendJSON(res, 405, { error: 'folosește GET' });
			return await demo(res, p.split('/').slice(3).filter(Boolean).map(decodeURIComponent));
		}
		if (p.startsWith('/api/')) return sendJSON(res, 404, { error: 'rută necunoscută' });
		const us = p.match(/^\/v2\/(citire|metru|recitire|pdf|imagine)$/);
		if (us) return await userScore(req, res, us[1], url);
		if (req.method !== 'GET' && req.method !== 'HEAD') return sendJSON(res, 405, { error: 'metodă nepermisă' });
		const v2 = p.match(/^\/v2\/([A-Za-z0-9-]+)\.json$/);
		if (v2) return await engine2Page(req, res, v2[1]);
		return staticFile(req, res, p === '/partitura' ? '/v2.html' : p);
	} catch (e) {
		if (!res.headersSent) sendJSON(res, 500, { error: String(e && e.message || e) });
		else res.destroy();
	}
});

try { ENGINE_VERSION = engine.ensure(); }
catch (e) { console.error('IDSR: motorul C++ nu poate fi pregătit: ' + e.message); process.exit(1); }

server.listen(PORT, HOST, () => {
	const a = server.address();
	const url = `http://${a.address}:${a.port}/`;
	console.log(`IDSR app: ${url}`);
	console.log(`  motor ${ENGINE_VERSION.engine} (surse ${ENGINE_VERSION.src}, INSPECT=0) · ${engine.BIN}`);
	console.log('  Ctrl+C pentru oprire');
	if (OPEN) spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore', detached: true }).unref();
});
server.on('error', (e) => { console.error('IDSR: serverul nu poate porni: ' + e.message); process.exit(1); });
const stop = () => { server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 1000).unref(); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
