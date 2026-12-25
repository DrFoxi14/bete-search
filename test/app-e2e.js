/* IDSR · test end-to-end al aplicației (app/server + app/web), fără dependențe npm.
   1. pornește serverul pe un port liber (`--port=0`), citește „IDSR app: URL”;
   2. API: /api/health (motorul de producție INSPECT=0, sursele curente), /api/demos (scenele cerute), metadatele, PNG-ul
      și .idsr-ul fiecărui demo — decodat cu decodorul web (app/web/idsr-decoder.js) și comparat cu decodorul C++;
   3. POST /api/reconstruct: imagini rgba8 → C++ → .idsr; octeți identici cu apelul direct al motorului și cu demo-ul
      aceleiași imagini; cereri paralele (coada de execuție) identice; cereri greșite refuzate cu JSON (400/404/403/413);
   4. POST /api/debug-s1 (Stratul 1 brut pentru microscop): exact vederea compactă a ieșirii `idsr-app --batch` directe
      (fără inspect), valorile copiate neschimbate, gzip la cerere, chiar și pe o pagină fără portativ; .idsr-ul aceleiași
      imagini rămâne octet cu octet același (doar cele 6 chunk-uri cunoscute), înainte și după;
   5. fișierele statice (index.html, app.js, player.js, idsr-decoder.js, style.css) și protecția la traversare;
   6. opțional, dacă găsește un Chromium headless (env CHROME sau cache-ul Playwright; `--no-browser` îl sare): încarcă
      aplicația, deschide demo-uri, reconstruiește o imagine prin aceeași cale ca drag & drop, deschide un .idsr local și
      unul corupt, exportă SVG, pornește redarea; microscopul: zoom plafonat la 500×, pixelii originalului exacți pe
      canvas (fără interpolare), grila pe marginile pixelilor, valoarea pixelului de sub cursor, stratul S1 (linii + graf)
      randat element cu element, inclusiv pe o pagină „niciun-portativ”; (M3) paginile multi-portativ P10 (pian, paranteză,
      cap în golul dintre portative): sistemele, coloanele cu proveniența și verificarea lor, granița compusă,
      bară-sau-paranteză, portativ-ambiguu, cheile provizorii, chunk-ul SYST — fără nicio eroare în consolă;
   7. produsul (/partitura): PDF de trei pagini fără metru injectat, variantele unei măsuri portocalii, un click, înapoi,
      MusicXML și MIDI (modelul și exportul singure: test/produs.js);
   8. oprește serverul curat (SIGTERM → ieșire 0).
   Rulare: node test/app-e2e.js [--no-browser] */
'use strict';
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const IDSR = require(path.join(ROOT, 'app/web/idsr-decoder.js'));
const SCN = require('./pentest-scenes.js');
const engine = require(path.join(ROOT, 'app/server/engine.js'));
const debugS1 = require(path.join(ROOT, 'app/server/debug-s1.js'));

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('  EȘEC: ' + msg); } };
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
const cj = (v) => JSON.stringify(canon(v));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function rgbaOf(scene) {
	const rgba = Buffer.alloc(scene.w * scene.h * 4);
	for (let i = 0; i < scene.w * scene.h; i++) { const v = Math.round(scene.gray[i] * 255); rgba[4 * i] = rgba[4 * i + 1] = rgba[4 * i + 2] = v; rgba[4 * i + 3] = 255; }
	return rgba;
}
function cppDecode(bytes) {
	const r = spawnSync(engine.BIN, ['--decode-idsr'], { input: bytes, maxBuffer: 1 << 28 });
	return { status: r.status, json: JSON.parse(r.stdout.toString('utf8')) };
}
const post = (base, header, pixels) => fetch(base + 'api/reconstruct', { method: 'POST', body: Buffer.concat([Buffer.from(JSON.stringify(header) + '\n'), pixels || Buffer.alloc(0)]) });

// un PDF cu câte o imagine gri pe pagină
function pdfOf(pages) {
	const obj = [null, '<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')}] >>`];
	for (const { w, h, gray } of pages) {
		const n = obj.length, paint = `q ${w} 0 0 ${h} 0 0 cm /I Do Q`;
		obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Contents ${n + 1} 0 R /Resources << /XObject << /I ${n + 2} 0 R >> >> >>`, `<< /Length ${paint.length} >>\nstream\n${paint}\nendstream`,
			Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceGray /BitsPerComponent 8 /Length ${w * h} >>\nstream\n`), gray, Buffer.from('\nendstream')]));
	}
	const out = [Buffer.from('%PDF-1.4\n')], at = [0];
	let len = out[0].length;
	for (let i = 1; i < obj.length; i++) { const b = Buffer.concat([Buffer.from(`${i} 0 obj\n`), Buffer.from(obj[i]), Buffer.from('\nendobj\n')]); at.push(len); out.push(b); len += b.length; }
	out.push(Buffer.from(`xref\n0 ${obj.length}\n0000000000 65535 f \n${at.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${obj.length} /Root 1 0 R >>\nstartxref\n${len}\n%%EOF\n`));
	return Buffer.concat(out);
}
const grayOf = (cfg) => { const d = SCN.build('SINT-e2e', 'e2e', cfg); return { w: d.w, h: d.h, gray: Buffer.from(Array.from(d.gray, (v) => Math.round(v * 255))) }; };
const threePages = () => { const l = Object.values(SCN.SYNTH).map((x) => grayOf(x.cfg)); return pdfOf([l[0], l[1], l[0]]); };

async function startServer() {
	const child = spawn(process.execPath, [path.join(ROOT, 'app/server/server.js'), '--port=0'], { stdio: ['ignore', 'pipe', 'pipe'] });
	let out = '';
	child.stdout.on('data', (d) => { out += d; });
	child.stderr.on('data', (d) => { out += d; });
	for (let i = 0; i < 6000; i++) {
		const m = out.match(/IDSR app: (http:\/\/[^\s]+)/);
		if (m) return { child, base: m[1], log: () => out };
		if (child.exitCode !== null) throw new Error('serverul s-a oprit: ' + out);
		await sleep(50);
	}
	child.kill();
	throw new Error('serverul nu a pornit în 5 minute: ' + out);
}

async function api(base) {
	console.log('— API');
	// partitura utilizatorului (/partitura): citirea engine2 fără metru, verdictele cu metrul ales, refuzurile
	{
		const d = SCN.build('SINT-e2e', 'e2e', Object.values(SCN.SYNTH)[0].cfg), g = Buffer.from(Array.from(d.gray, (v) => Math.round(v * 255)));
		const up = (what, body) => fetch(base + 'v2/' + what, { method: 'POST', body });
		const r = await up('citire', Buffer.concat([Buffer.from(JSON.stringify({ width: d.w, height: d.h }) + '\n'), g])), R = await r.json();
		ok(r.status === 200 && R.engine === 'engine2' && R.staves.length >= 1 && R.relations && !R.brain, 'v2/citire: portative și contract, fără verdicte');
		const b = await (await up('metru', JSON.stringify({ meter: '4/4', relations: R.relations }))).json();
		ok(b.meter === '4/4' && Array.isArray(b.measures) && Array.isArray(b.events), 'v2/metru: verdictele măsurilor');
		ok((await up('citire', 'x')).status === 400 && (await up('metru', '{"meter":"4","relations":{}}')).status === 400, 'v2: cereri greșite → 400');
		ok((await (await up('citire', Buffer.concat([Buffer.from(JSON.stringify({ width: d.w, height: d.h, meter: 'auto' }) + '\n'), g]))).json()).brain.measures.every((m) => Array.isArray(m.options)), 'v2/citire cu "auto": verdictele și propunerile, fără metru injectat');
		ok((await up('metru', JSON.stringify({ meter: null, relations: R.relations }))).status === 200, 'v2/metru: null = metrul dedus');
		const pdf = threePages();
		for (const k of [1, 3]) { const q = await up('pdf?pagina=' + k, pdf); ok(q.status === 200 && q.headers.get('x-pagini') === '3' && Buffer.from(await q.arrayBuffer()).readUInt32BE(0) === 0x89504e47, 'v2/pdf: pagina ' + k + ' din 3'); }
		ok((await up('pdf?pagina=4', pdf)).status === 422, 'v2/pdf: pagina 4 din 3 → 422');
		ok((await up('pdf', 'nu e pdf')).status === 422 && (await up('imagine', 'nu e imagine')).status === 422, 'v2: fișiere necunoscute → 422');
		ok((await fetch(base + 'v2/citire')).status === 405 && (await fetch(base + 'partitura')).status === 200, 'v2: GET refuzat; pagina /partitura există');
	}
	const h = await (await fetch(base + 'api/health')).json();
	ok(h.ok === true && h.engine.engine === 'idsr-cpp17' && h.engine.inspect === false && h.engine.src === engine.srcFp(), 'health: ' + JSON.stringify(h));
	ok(h.format === `idsr v${IDSR.MAJOR}.${IDSR.MINOR}`, 'health: formatul ' + h.format);
	const list = await (await fetch(base + 'api/demos')).json();
	for (const id of ['C0#1', 'P1#1', 'P2b#1', 'P5#1', 'P8#4', 'C1#1', 'P10a#1', 'P10d#4', 'P10e#1']) ok(list.some((d) => d.id === id), 'lipsește demo-ul ' + id);
	ok(list.some((d) => d.kind === 'sintetic'), 'lipsește un demo sintetic');
	const sizes = [];
	for (const d of list) {
		const meta = await (await fetch(base + 'api/demos/' + d.slug)).json();
		ok(meta.slug === d.slug && meta.width > 0 && meta.height > 0, 'meta ' + d.slug);
		const png = Buffer.from(await (await fetch(base + meta.image.slice(1))).arrayBuffer());
		ok(png.slice(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && png.readUInt32BE(16) === meta.width && png.readUInt32BE(20) === meta.height, 'PNG ' + d.slug);
		const r = await fetch(base + meta.idsr.slice(1));
		ok(r.status === 200 && r.headers.get('content-type') === 'application/octet-stream', 'idsr ' + d.slug + ' ' + r.status);
		const bytes = Buffer.from(await r.arrayBuffer());
		let js = null;
		try { js = IDSR.decode(new Uint8Array(bytes)); } catch (e) { ok(false, `decodorul web refuză ${d.slug}: ${e.code} ${e.message}`); continue; }
		const c = cppDecode(bytes);
		ok(c.status === 0 && cj({ ok: true, ...js }) === cj(c.json), 'paritate decodor web / C++ ' + d.slug);
		ok(js.file.width === meta.width && js.file.height === meta.height && js.head.sourceName === d.slug + '.png' && js.head.requestedMeter === (meta.meter || ''), 'antet ' + d.slug);
		ok(js.head.engine === 'idsr-cpp17' && js.head.src === engine.srcFp(), 'motor ' + d.slug);
		sizes.push(`${d.slug} ${bytes.length} B`);
		// același demo, cerut din nou: aceiași octeți (cache) — și aceeași imagine trimisă prin POST: aceiași octeți
		const again = Buffer.from(await (await fetch(base + meta.idsr.slice(1))).arrayBuffer());
		ok(again.equals(bytes), 'demo stabil ' + d.slug);
	}
	console.log('  demo-uri: ' + sizes.join(' · '));
	ok((await fetch(base + 'api/demos/nu-exista')).status === 404, 'demo necunoscut → 404');
	ok((await fetch(base + 'api/demos/C0-1/altceva')).status === 404, 'resursă necunoscută → 404');
	return list;
}

async function reconstruct(base) {
	console.log('— POST /api/reconstruct');
	const all = SCN.list();
	const ids = ['C0#1', 'P1#1', 'P2b#1', 'P5#1', 'P8#4', 'C1#1', 'P4c#1', 'P7#2'];
	for (const id of ids) {
		const sc = all.find((s) => s.id === id).make();
		const rgba = rgbaOf(sc);
		for (const meter of ['4/4', null]) {
			const header = { width: sc.w, height: sc.h, format: 'rgba8', source: { name: id.replace('#', '-') + '.png' } };
			if (meter) header.meter = meter;
			const r = await post(base, header, rgba);
			ok(r.status === 200 && r.headers.get('content-type') === 'application/octet-stream' && /\.idsr"$/.test(r.headers.get('content-disposition') || ''), `${id} ${meter}: HTTP ${r.status}`);
			const bytes = Buffer.from(await r.arrayBuffer());
			const direct = await engine.encode(header, rgba);
			ok(bytes.equals(direct), `${id} ${meter}: octeții HTTP = apelul direct al motorului`);
			let js = null;
			try { js = IDSR.decode(new Uint8Array(bytes)); } catch (e) { ok(false, `${id}: decodorul web refuză: ${e.message}`); continue; }
			ok(js.head.requestedMeter === (meter || '') && js.file.width === sc.w && js.file.height === sc.h, `${id} ${meter}: antet`);
			if (meter) {
				const demo = Buffer.from(await (await fetch(base + `api/demos/${id.replace('#', '-')}/scene.idsr`)).arrayBuffer());
				if (demo.length > 4 && (await fetch(base + 'api/demos/' + id.replace('#', '-'))).status === 200) ok(demo.equals(bytes), `${id}: POST = demo-ul aceleiași imagini`);
			}
		}
	}
	// scară fizică calibrată
	const sc = all.find((s) => s.id === 'P1#1').make(), rgba = rgbaOf(sc);
	const cal = await post(base, { width: sc.w, height: sc.h, format: 'rgba8', meter: '3/4', scale: { precision: 'calibrated_paper', mmPerUnit: 25.4 / 300 } }, rgba);
	const cd = IDSR.decode(new Uint8Array(await cal.arrayBuffer()));
	ok(cal.status === 200 && cd.file.precision === 'calibrated_paper' && cd.file.mmPerUnit === 25.4 / 300 && cd.head.requestedMeter === '3/4', 'scară calibrată + metru 3/4');
	// cereri paralele: coada de execuție nu amestecă rezultatele
	const hdr = { width: sc.w, height: sc.h, format: 'rgba8', meter: '4/4' };
	const many = await Promise.all([0, 1, 2, 3, 4].map(() => post(base, hdr, rgba).then((r) => r.arrayBuffer()).then((b) => Buffer.from(b))));
	ok(many.every((b) => b.equals(many[0])), '5 cereri paralele → aceiași octeți');
	// cereri greșite: JSON cu „error”, coduri potrivite
	const bad = [
		['fără linie de antet', () => fetch(base + 'api/reconstruct', { method: 'POST', body: 'xyz' }), 400],
		['antet JSON invalid', () => fetch(base + 'api/reconstruct', { method: 'POST', body: '{nu\n' }), 400],
		['pixeli lipsă', () => post(base, { width: 10, height: 10, format: 'rgba8' }, Buffer.alloc(100)), 400],
		['pixeli în plus', () => post(base, { width: 2, height: 2, format: 'rgba8' }, Buffer.alloc(17)), 400],
		['format greșit', () => post(base, { width: 2, height: 2, format: 'gray8' }, Buffer.alloc(4)), 400],
		['metru invalid', () => post(base, { width: 2, height: 2, format: 'rgba8', meter: 'patru' }, Buffer.alloc(16)), 400],
		['scară invalidă', () => post(base, { width: 2, height: 2, format: 'rgba8', scale: { precision: 'calibrated_paper', mmPerUnit: -1 } }, Buffer.alloc(16)), 400],
		['dimensiuni uriașe', () => post(base, { width: 100000, height: 100000, format: 'rgba8' }, Buffer.alloc(16)), 400],
		['metodă greșită', () => fetch(base + 'api/reconstruct'), 405],
	];
	for (const [name, f, want] of bad) {
		const r = await f();
		let body = null;
		try { body = await r.json(); } catch (e) { /* nu e JSON */ }
		ok(r.status === want && body && typeof body.error === 'string' && body.error.length > 0, `${name}: HTTP ${r.status} (așteptat ${want}) ${body ? body.error : ''}`);
	}
	// o imagine fără portativ: tot un .idsr valid (onest: niciun portativ)
	const blank = Buffer.alloc(64 * 48 * 4, 255);
	const rb = await post(base, { width: 64, height: 48, format: 'rgba8' }, blank);
	const db = IDSR.decode(new Uint8Array(await rb.arrayBuffer()));
	ok(rb.status === 200 && db.head.staves.length === 0 && db.file.flags.hasStaves === false && db.musc.measures.length === 0, 'pagină goală → .idsr valid, fără portative');
}

// o pagină fără portativ: câteva trăsături (o bară lungă, o tijă oblică, o pată) pe hârtie albă
function noStaffPage() {
	const W = 160, H = 120, px = Buffer.alloc(W * H * 4, 255);
	const ink = (x, y) => { if (x >= 0 && y >= 0 && x < W && y < H) { const o = 4 * (y * W + x); px[o] = px[o + 1] = px[o + 2] = 20; } };
	for (let y = 10; y < 110; y++) for (let x = 30; x < 33; x++) ink(x, y);
	for (let t = 0; t < 70; t++) for (let k = 0; k < 2; k++) ink(70 + Math.round(t * 0.4) + k, 20 + t);
	for (let y = 80; y < 92; y++) for (let x = 110; x < 126; x++) if ((x - 118) ** 2 / 64 + (y - 86) ** 2 / 36 <= 1) ink(x, y);
	return { w: W, h: H, px };
}
async function debugLayer(base) {
	console.log('— POST /api/debug-s1');
	const all = SCN.list();
	const ns = noStaffPage();
	const cases = ['C0#1', 'P2b#1', 'P5#1', 'P8#4', 'C1#1'].map((id) => { const sc = all.find((s) => s.id === id).make(); return { id, w: sc.w, h: sc.h, px: rgbaOf(sc) }; });
	cases.push({ id: 'fără-portativ', w: ns.w, h: ns.h, px: ns.px });
	const health = await (await fetch(base + 'api/health')).json();
	for (const c of cases) {
		const header = { width: c.w, height: c.h, format: 'rgba8', meter: '4/4', source: { name: 'x.png' } };
		const before = Buffer.from(await (await post(base, header, c.px)).arrayBuffer());
		const r = await fetch(base + 'api/debug-s1', { method: 'POST', body: Buffer.concat([Buffer.from(JSON.stringify(header) + '\n'), c.px]), headers: { 'accept-encoding': 'gzip' } });
		ok(r.status === 200 && r.headers.get('content-encoding') === 'gzip' && /application\/json/.test(r.headers.get('content-type')), `${c.id}: debug-s1 HTTP ${r.status} ${r.headers.get('content-encoding')}`);
		const got = await r.json();
		// referința: --batch direct, aceeași imagine, fără inspect
		const raw = spawnSync(engine.BIN, ['--batch'], { input: Buffer.concat([Buffer.from(JSON.stringify({ id: 'x', width: c.w, height: c.h, format: 'rgba8' }) + '\n'), c.px]), maxBuffer: 1 << 30 });
		const res = JSON.parse(raw.stdout.toString('utf8').split('\n')[0]).res;
		const want = Object.assign(debugS1.compact(res, health.engine), { width: c.w, height: c.h });
		const noMs = (o) => Object.assign({}, o, { stats: Object.assign({}, o.stats, { msDetect: 0, msGroup: 0 }) }); // timpii de execuție diferă de la o rulare la alta
		ok(cj(noMs(got)) === cj(noMs(want)), `${c.id}: debug-s1 = vederea compactă a lui --batch`);
		// valorile copiate neschimbate din res (nu doar aceeași funcție de ambele părți)
		const sameLines = got.lines.length === res.lines.length && got.lines.every((l, i) => { const L = res.lines[i]; return l.id === L.id && l.type === L.type && l.thickness === L.thickness && l.angle === L.angle && l.length === L.length && l.seg[0] === L.seg.x1 && l.seg[1] === L.seg.y1 && l.seg[2] === L.seg.x2 && l.seg[3] === L.seg.y2 && l.nPoints === L.points.length && (L.type === 'straight' || l.points.length === 2 * L.points.length); });
		ok(sameLines, `${c.id}: liniile (capete, grosime, unghi, tip) = res.lines`);
		const g = res.graph, G = got.graph;
		ok(G.nodes.length === g.nodes.length && G.edges.length === g.edges.length && G.masses.length === g.masses.length && G.nodes.every((n, i) => n.x === g.nodes[i].x && n.y === g.nodes[i].y && n.kind === g.nodes[i].kind && n.degree === g.nodes[i].degree)
			&& G.edges.every((e, i) => e.a === g.edges[i].a && e.b === g.edges[i].b && e.points.length === 2 * g.edges[i].points.length && e.points[0] === g.edges[i].points[0][0])
			&& G.masses.every((m, i) => m.area === g.masses[i].area && m.runs.length === 3 * g.masses[i].runs.length), `${c.id}: graful (noduri, muchii, mase) = res.graph`);
		ok(got.stats.scale === res.stats.scale && got.stats.scaleX === res.stats.scaleX && got.counts.lines === res.lines.length, `${c.id}: stats / counts`);
		if (c.id === 'fără-portativ') ok(got.lines.length > 0, 'fără portativ: Stratul 1 are totuși primitive (' + got.lines.length + ')');
		// .idsr-ul rămâne curat și identic
		const after = Buffer.from(await (await post(base, header, c.px)).arrayBuffer());
		const doc = IDSR.decode(new Uint8Array(after));
		ok(after.equals(before) && doc.chunks.map((k) => k.tag).join(',') === IDSR.TAGS.join(','), `${c.id}: .idsr neatins de debug-s1 (${doc.chunks.map((k) => k.tag).join(',')})`);
		if (c.id === 'fără-portativ') ok(doc.head.staves.length === 0 && doc.ambg.staffSignals.some((q) => q.kind === 'niciun-portativ'), 'fără portativ: .idsr spune „niciun-portativ”');
	}
	const plain = await fetch(base + 'api/debug-s1', { method: 'POST', body: Buffer.concat([Buffer.from(JSON.stringify({ width: ns.w, height: ns.h, format: 'rgba8' }) + '\n'), ns.px]), headers: { 'accept-encoding': 'identity' } });
	ok(plain.status === 200 && !plain.headers.get('content-encoding') && (await plain.json()).kind === 'idsr-debug-s1', 'debug-s1 fără gzip când clientul nu-l cere');
	for (const [name, f, want] of [
		['GET', () => fetch(base + 'api/debug-s1'), 405],
		['fără antet', () => fetch(base + 'api/debug-s1', { method: 'POST', body: 'xyz' }), 400],
		['pixeli lipsă', () => fetch(base + 'api/debug-s1', { method: 'POST', body: Buffer.concat([Buffer.from('{"width":4,"height":4,"format":"rgba8"}\n'), Buffer.alloc(10)]) }), 400],
		['format greșit', () => fetch(base + 'api/debug-s1', { method: 'POST', body: Buffer.concat([Buffer.from('{"width":1,"height":1,"format":"gray-f32le"}\n'), Buffer.alloc(4)]) }), 400],
	]) {
		const r = await f();
		let body = null;
		try { body = await r.json(); } catch (e) { /* nu e JSON */ }
		ok(r.status === want && body && typeof body.error === 'string', `debug-s1 ${name}: HTTP ${r.status} (așteptat ${want})`);
	}
}

async function statics(base) {
	console.log('— fișiere statice');
	for (const [f, type, needle] of [['', 'text/html', 'idsr-decoder.js'], ['index.html', 'text/html', 'chkS1Lines'], ['app.js', 'javascript', 'IDSRApp'], ['player.js', 'javascript', 'IDSRPlayer'], ['idsr-decoder.js', 'javascript', 'IdsrError'], ['style.css', 'text/css', '--bg']]) {
		const r = await fetch(base + f);
		const t = await r.text();
		ok(r.status === 200 && (r.headers.get('content-type') || '').includes(type) && t.includes(needle), `static /${f}: ${r.status} ${r.headers.get('content-type')}`);
	}
	ok((await fetch(base + 'nu-exista.html')).status === 404, 'static inexistent → 404');
	const trav = await fetch(base + '%2e%2e%2f%2e%2e%2fpackage.json');
	ok(trav.status === 403 || trav.status === 404, 'traversare refuzată: ' + trav.status);
	const trav2 = await fetch(base + '..%2fserver%2fserver.js');
	ok(trav2.status === 403 || trav2.status === 404, 'traversare refuzată (2): ' + trav2.status);
}

// --- browser headless prin Chrome DevTools Protocol (WebSocket nativ din Node ≥ 22) ---
function findChrome() {
	if (process.env.CHROME) return fs.existsSync(process.env.CHROME) ? process.env.CHROME : null;
	const roots = [path.join(os.homedir(), 'Library/Caches/ms-playwright'), path.join(os.homedir(), '.cache/ms-playwright')];
	for (const r of roots) {
		if (!fs.existsSync(r)) continue;
		for (const d of fs.readdirSync(r).filter((x) => /^chromium/.test(x)).sort().reverse()) {
			for (const sub of fs.readdirSync(path.join(r, d))) {
				for (const exe of ['chrome-headless-shell', 'chrome', 'Chromium.app/Contents/MacOS/Chromium', 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing']) {
					const p = path.join(r, d, sub, exe);
					if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
				}
			}
		}
	}
	for (const p of ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/chromium', '/usr/bin/google-chrome']) if (fs.existsSync(p)) return p;
	return null;
}
async function browser(base) {
	const chrome = findChrome();
	if (!chrome || typeof WebSocket !== 'function') { console.log('— browser: SĂRIT (niciun Chromium headless găsit; setează CHROME=…)'); return; }
	console.log('— browser headless: ' + path.basename(chrome));
	const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'idsr-e2e-'));
	const ch = spawn(chrome, ['--headless', '--remote-debugging-port=0', '--user-data-dir=' + ud, '--no-first-run', '--window-size=1400,900', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
	const logs = [];
	let ws = null;
	try {
		let port = null;
		for (let i = 0; i < 200 && !port; i++) { await sleep(50); try { port = fs.readFileSync(path.join(ud, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* încă nu */ } }
		if (!port) throw new Error('Chromium nu a deschis portul de depanare');
		const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
		ws = new WebSocket(page.webSocketDebuggerUrl);
		await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
		let id = 0;
		const pend = new Map();
		ws.onmessage = (m) => {
			const d = JSON.parse(m.data);
			if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); return; }
			if (d.method === 'Runtime.exceptionThrown') logs.push('excepție: ' + (d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text));
			if (d.method === 'Runtime.consoleAPICalled' && (d.params.type === 'error' || d.params.type === 'warning')) logs.push('consolă: ' + d.params.args.map((a) => a.value || a.description).join(' '));
			if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') logs.push('log: ' + d.params.entry.text + ' ' + (d.params.entry.url || ''));
		};
		const send = (method, params = {}) => new Promise((r) => { const k = ++id; pend.set(k, r); ws.send(JSON.stringify({ id: k, method, params })); });
		const ev = async (expr) => {
			const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
			if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception ? r.result.exceptionDetails.exception.description : r.result.exceptionDetails.text);
			return r.result.result.value;
		};
		await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
		await send('Page.navigate', { url: base });
		for (let i = 0; i < 100; i++) { await sleep(50); if (await ev(`document.readyState === 'complete' && document.querySelectorAll('#demoSel option').length > 1`)) break; }
		ok(await ev(`!!(window.IDSR && window.IDSRPlayer && window.IDSRApp)`), 'browser: scripturile s-au încărcat');
		ok(await ev(`document.querySelectorAll('#demoSel option').length - 1`) >= 8, 'browser: lista de demo-uri');
		// demo-urile: fiecare simbol din GEOM are elementul lui în SVG, la coordonatele lui (1:1)
		for (const slug of ['C0-1', 'P2b-1', 'P5-1', 'P8-4', 'C1-1', 'sint-tipar-3m', 'P10a-1', 'P10d-4', 'P10e-1']) {
			const r = await ev(`(async () => { await IDSRApp.loadDemo('${slug}'); const d = IDSRApp.S.doc, q = (k) => document.querySelectorAll('#layerDigital [data-kind=' + k + ']').length;
				const h = d.geom.heads[0], e = h && document.querySelector('#layerDigital [data-kind=head][data-id="' + h.id + '"] .sym');
				const s = d.geom.stems[0], l = s && document.querySelector('#layerDigital [data-kind=stem][data-id="' + s.id + '"] .sym');
				return { heads: [q('head'), d.geom.heads.length], stems: [q('stem'), d.geom.stems.length], beams: [q('beam'), d.geom.beams.length], bars: [q('bar'), d.geom.bars.length], bands: [document.querySelectorAll('#layerBands .band').length, d.musc.measures.length],
					headAt: !h || (+e.getAttribute('cx') === h.x && +e.getAttribute('cy') === h.y), stemAt: !s || (+l.getAttribute('x1') === s.x1 && +l.getAttribute('y2') === s.y2),
					page: [...IDSRApp.pageSize(), d.file.width, d.file.height, IDSRApp.S.image.width, IDSRApp.S.image.height], err: document.querySelector('#status').classList.contains('err') }; })()`);
			ok(!r.err && ['heads', 'stems', 'beams', 'bars', 'bands'].every((k) => r[k][0] === r[k][1]) && r.headAt && r.stemAt && r.page[0] === r.page[2] && r.page[1] === r.page[3] && r.page[0] === r.page[4] && r.page[1] === r.page[5], `browser: demo ${slug} randat 1:1 ${JSON.stringify(r)}`);
		}
		// (2f) verdictul „incomplet” și cerneala neexplicată: banda, inspectorul măsurii și fila Măsuri (C1-1: m. 1 incomplet, a2)
		const inc = await ev(`(async () => { await IDSRApp.loadDemo('C1-1'); const d = IDSRApp.S.doc, v = d.ambg.measures.find((x) => x.verdict === 'incomplet'); if (!v) return { none: true };
			IDSRApp.select('measure', v.measure); const insp = document.querySelector('#pane-insp').innerHTML, meas = document.querySelector('#pane-meas').innerHTML;
			const band = document.querySelector('#layerBands .band[data-id="' + v.measure + '"]');
			return { rule: v.rule, blocked: v.blocked, n: v.unexplained.length, band: band && band.classList.contains('b-incomplet'), pill: insp.includes('pill v-incomplet'), why: insp.includes('regula ' + v.rule) && insp.includes('împiedică ' + v.blocked), table: (insp.match(/class="pill r-/g) || []).length, col: meas.includes('neexpl.'), legend: meas.includes('--v-incomplet') }; })()`);
		ok(!inc.none && inc.rule === 'a2' && inc.n > 0 && inc.band && inc.pill && inc.why && inc.table === inc.n && inc.col && inc.legend, 'browser: incomplet + cerneala neexplicată afișate (bandă, inspector, fila Măsuri) ' + JSON.stringify(inc));
		// (M3) pagini multi-portativ: inspectorul arată sistemele (SYST) — grupele, coloanele cu proveniența alinierii și
		// verificarea lor, granița compusă, bară-sau-paranteză, portativ-ambiguu —, cheile provizorii și coloana fiecărei
		// măsuri; fila Fișier listează chunk-ul SYST; PERF e sincronizat pe coloane
		const sys = await ev(`(async () => {
			const out = {};
			for (const slug of ['P10a-1', 'P10d-4', 'P10e-1']) {
				await IDSRApp.loadDemo(slug); IDSRApp.select(null);
				const d = IDSRApp.S.doc, insp = document.querySelector('#pane-insp').innerHTML, chunks = document.querySelector('#pane-chunks').innerHTML;
				const start = new Map(d.perf.spans.map((x) => [x.measure, x.start]));
				const r = { staves: d.head.staves.length, systems: d.head.systems.length, cols: d.syst.columns.length, rows: document.querySelectorAll('#pane-insp table.syst-cols tr').length - document.querySelectorAll('#pane-insp table.syst-cols').length,
					systH: insp.includes('Sistemele (SYST)'), prov: d.syst.columns.every((c) => insp.includes('pill ' + (c.alignment === 'cerneală' ? 'v-dovedit' : 'v-ambiguu') + '" title=')) && insp.includes(d.syst.columns[0].alignment),
					check: d.syst.columns.every((c) => insp.includes(c.check)), clefs: d.perf.clefs.length === d.head.staves.length && d.perf.clefs.every((c) => c.status === 'provizorie') && insp.includes('sol-implicită — provizorie'),
					compound: d.syst.compound.length, compoundShown: !d.syst.compound.length || insp.includes('granițe compuse'), bp: d.syst.barOrBracket.length, bpShown: !d.syst.barOrBracket.length || insp.includes('bară-sau-paranteză'),
					amb: d.syst.staffAmbiguous.length, ambShown: !d.syst.staffAmbiguous.length || insp.includes('portativ-ambiguu'),
					chunk: chunks.includes('>SYST<') && chunks.includes('coloane'), sync: d.syst.columns.every((c) => new Set(c.measures.filter((m) => m.measure !== null).map((m) => start.get(m.measure))).size <= 1),
					gol: d.ambg.measures.filter((m) => m.verdict === 'gol').length };
				const m0 = d.syst.columns[0].measures.find((m) => m.measure !== null);
				IDSRApp.select('measure', m0.measure); const mi = document.querySelector('#pane-insp').innerHTML;
				r.measureCol = mi.includes('coloana') && mi.includes(d.syst.columns[0].alignment) && d.syst.columns[0].measures.every((m) => m.measure === null || m.measure === m0.measure || mi.includes('data-sel="measure:' + m.measure + '"'));
				if (d.syst.staffAmbiguous.length) {
					const a = d.syst.staffAmbiguous[0]; IDSRApp.select('head', a.heads[0]); const hi = document.querySelector('#pane-insp').innerHTML;
					r.headAmb = hi.includes('portativ-ambiguu') && hi.includes('portativul ' + a.staves[0] + ' (citirea dată)') && hi.includes('provizorie');
				}
				out[slug] = r;
			}
			return out; })()`);
		ok(Object.values(sys).every((r) => r.staves >= 2 && r.systH && r.cols >= 1 && r.rows === r.cols && r.prov && r.check && r.clefs && r.compoundShown && r.bpShown && r.ambShown && r.chunk && r.sync && r.measureCol)
			&& sys['P10d-4'].compound >= 1 && sys['P10d-4'].bp === 1 && sys['P10d-4'].gol === 0 && sys['P10e-1'].amb === 1 && sys['P10e-1'].headAmb === true,
			'browser: pagini multi-portativ — sistemele, coloanele (proveniență + verificare), granița compusă, bară-sau-paranteză, portativ-ambiguu, chei provizorii, SYST, PERF pe coloane ' + JSON.stringify(sys));
		console.log('  multi-portativ: ' + Object.entries(sys).map(([k, r]) => `${k} ${r.staves} portative · ${r.cols} coloane · ${r.compound} granițe compuse · ${r.bp} bară-sau-paranteză · ${r.amb} portativ-ambiguu · ${r.gol} gol`).join(' | '));
		// imagine → reconstrucție (aceeași cale ca drag & drop): conținut identic cu demo-ul aceleiași imagini
		const up = await ev(`(async () => { const b = await (await fetch('/api/demos/P5-1/image.png')).blob(); document.querySelector('#meterSel').value = '4/4'; await IDSRApp.openImageFile(new File([b], 'P5-1.png', { type: 'image/png' }));
			const a = IDSRApp.S.bytes, c = new Uint8Array(await (await fetch('/api/demos/P5-1/scene.idsr')).arrayBuffer()); return { same: a.length === c.length && a.every((x, i) => x === c[i]), err: document.querySelector('#status').classList.contains('err') }; })()`);
		ok(up.same && !up.err, 'browser: imagine încărcată → .idsr identic cu demo-ul ' + JSON.stringify(up));
		const locked = await ev(`(async () => {
			const sel = document.querySelector('#meterSel');
			const pending = IDSRApp.loadDemo('P5-1');
			const during = sel.disabled;
			await pending;
			return during && !sel.disabled;
		})()`);
		ok(locked, 'browser: metrul este blocat numai cât timp se încarcă documentul');
		// Aceeași partitură ca în relations-cpp. Comparația rămâne valabilă când motorul recuperează grinzile.
		const beamScene = require('./relations.js').score(0);
		const hdr = { width: beamScene.w, height: beamScene.h, format: 'gray-f32le', meter: '5/4' };
		const encoded = spawnSync(engine.BIN, ['--encode-idsr'], { input: Buffer.concat([Buffer.from(JSON.stringify(hdr) + '\n'), Buffer.from(beamScene.g.buffer, beamScene.g.byteOffset, beamScene.g.byteLength)]) });
		if (encoded.status !== 0) throw new Error(encoded.stderr.toString());
		const diff = await ev(`(async () => {
			const bytes = Uint8Array.from(atob('${encoded.stdout.toString('base64')}'), x => x.charCodeAt(0));
			await IDSRApp.openIdsrFile(new File([bytes], 'grinzi.idsr'));
			const d = IDSRApp.S.doc, pane = document.querySelector('#pane-insp');
			const summary = pane.textContent;
			const rows = d.musc.events.filter(e => e.stem !== null).map(e => {
				const n = d.geom.beams.filter(b => b.stems.includes(e.stem)).length;
				IDSRApp.select('stem', e.stem);
				const text = 'MUSC ' + e.beamCount + ' · GEOM ' + n;
				return n === e.beamCount ? !pane.textContent.includes('diferență de grinzi') : summary.includes('Tija ' + e.stem + ' · ' + text) && pane.textContent.includes(text);
			});
			return { meter: document.querySelector('#meterSel').value, rows };
		})()`);
		ok(diff.meter === '5/4' && diff.rows.length && diff.rows.every(Boolean), 'browser: metru din fișier și diferențe MUSC/GEOM ' + JSON.stringify(diff));
		// .idsr local, apoi unul corupt (refuzat, documentul rămâne)
		const loc = await ev(`(async () => { const b = await (await fetch('/api/demos/P8-4/scene.idsr')).arrayBuffer(); const u = new Uint8Array(b); await IDSRApp.openIdsrFile(new File([u], 'x--2.idsr')); const n1 = IDSRApp.S.name; const v = u.slice(); v[200] ^= 1; await IDSRApp.openIdsrFile(new File([v], 'corupt.idsr'));
			return { n1, n2: IDSRApp.S.name, status: document.querySelector('#status').textContent, err: document.querySelector('#status').classList.contains('err'), noImage: !IDSRApp.S.image }; })()`);
		ok(loc.n1 === 'x--2.idsr' && loc.n2 === 'x--2.idsr' && loc.err && /\[crc\]/.test(loc.status) && loc.noImage, 'browser: .idsr local + corupt refuzat ' + JSON.stringify(loc));
		// export SVG 1:1
		const svg = await ev(`(async () => { let got = null; const o = URL.createObjectURL; URL.createObjectURL = (b) => { got = b; return o(b); }; const c = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {}; IDSRApp.exportSvg(); URL.createObjectURL = o; HTMLAnchorElement.prototype.click = c; const t = await got.text(); return { valid: !new DOMParser().parseFromString(t, "image/svg+xml").querySelector("parsererror"), ok: /^<\\?xml/.test(t) && t.includes('viewBox="-0.5 -0.5 ' + IDSRApp.S.doc.file.width + ' ' + IDSRApp.S.doc.file.height + '"'), hits: /hit|data-kind/.test(t), heads: (t.match(/<ellipse/g) || []).length, want: IDSRApp.S.doc.geom.heads.length }; })()`);
		ok(svg.valid && svg.ok && !svg.hits && svg.heads === svg.want, 'browser: export SVG 1:1 ' + JSON.stringify(svg));
		// redarea: poziția avansează, cursorul e vizibil, Stop revine la 0
		const pl = await ev(`(async () => { await IDSRApp.loadDemo('sint-tipar-3m'); const p = IDSRApp.player; document.querySelector('#btnPlay').click(); await new Promise((r) => setTimeout(r, 700)); const q = p.position(), st = p.state, cur = [...document.querySelectorAll('#layerCursor line')].some((l) => l.getAttribute('visibility') === 'visible'); document.querySelector('#btnStop').click(); return { q, st, cur, after: [p.state, p.position()] }; })()`);
		ok(pl.st === 'playing' && pl.q > 0.5 && pl.cur && pl.after[0] === 'stopped' && pl.after[1] === 0, 'browser: redare ' + JSON.stringify(pl));
		// microscopul: plafonul de 500×, pixelii exacți (fără interpolare), grila pe marginile pixelilor, citirea pixelului
		const mic = await ev(`(async () => {
			await IDSRApp.loadDemo('P2b-1'); IDSRApp.setMode('orig');
			const S = IDSRApp.S, img = S.image, st = document.querySelector('#stage'), b = st.getBoundingClientRect();
			for (let i = 0; i < 40; i++) st.dispatchEvent(new WheelEvent('wheel', { deltaY: -800, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2, bubbles: true, cancelable: true }));
			const capped = S.view.s;
			let px = -1, py = -1;
			for (let y = 3; y < img.height - 3 && px < 0; y++) for (let x = 3; x < img.width - 3; x++) { const o = 4 * (y * img.width + x); if (Math.abs(img.rgba[o] - 128) > 60) { px = x; py = y; break; } }
			const cv = document.querySelector('#base'), g = cv.getContext('2d'), dpr = cv.width / b.width, cx = b.width / 2, cy = b.height / 2;
			const atD = (X, Y) => Array.from(g.getImageData(X, Y, 1, 1).data), at = (x, y) => atD(Math.floor(x * dpr), Math.floor(y * dpr));
			const o = 4 * (py * img.width + px), want = [img.rgba[o], img.rgba[o + 1], img.rgba[o + 2], 255];
			IDSRApp.zoomTo(px, py, 500);
			const vb = document.querySelector('#score').getAttribute('viewBox').split(' ').map(Number);
			const inside = [at(cx, cy), at(cx - 200, cy - 200), at(cx + 200, cy + 200), at(cx - 200, cy + 200), at(cx + 200, cy - 200)];
			const edgeX = Math.round((cx + 0.5 * S.view.s) * dpr), grid500 = atD(edgeX, Math.floor(cy * dpr));
			st.dispatchEvent(new PointerEvent('pointermove', { clientX: b.left + cx, clientY: b.top + cy, bubbles: true }));
			const pixel = document.querySelector('#pixel').textContent, zoomText = document.querySelector('#zoomVal').textContent;
			const a = img.rgba[o + 3] / 255, gr = Math.fround(((0.299 * img.rgba[o] + 0.587 * img.rgba[o + 1] + 0.114 * img.rgba[o + 2]) / 255) * a + (1 - a));
			const stable = JSON.stringify(st.getBoundingClientRect()) === JSON.stringify(b); // citirea pixelului nu mută scena
			IDSRApp.zoomTo(px, py, 4);
			const e4 = atD(Math.round((cx + 0.5 * S.view.s) * dpr), Math.floor(cy * dpr)), o2 = o + 4, right = [img.rgba[o2], img.rgba[o2 + 1], img.rgba[o2 + 2], 255];
			return { capped, px, py, want, inside, grid500, vbw: vb[2], vbwWant: b.width / 500, pixel, zoomText, grayText: (gr * 255).toFixed(3), e4, right, stable };
		})()`);
		const same = (p, q) => p.length === q.length && p.every((v, i) => v === q[i]);
		ok(mic.capped === 500, 'microscop: rotița se oprește la 500× (s = ' + mic.capped + ')');
		ok(Math.abs(mic.vbw - mic.vbwWant) < 1e-9 && /50\.000%/.test(mic.zoomText), `microscop: viewBox la 500× (${mic.vbw} ≈ ${mic.vbwWant}) · ${mic.zoomText}`);
		ok(mic.px >= 0 && mic.inside.every((c) => same(c, mic.want)), `microscop: pătrățelul pixelului (${mic.px}, ${mic.py}) are peste tot exact culoarea sursei ${JSON.stringify(mic.want)}: ${JSON.stringify(mic.inside)}`);
		ok(!same(mic.grid500, mic.want), 'microscop: grila trasă pe marginea x + 0.5 a pixelului ' + JSON.stringify(mic.grid500));
		ok(same(mic.e4, mic.want) || same(mic.e4, mic.right), 'la 4× fără grilă: marginea e a unuia dintre cei doi pixeli ' + JSON.stringify([mic.e4, mic.want, mic.right]));
		ok(mic.stable, 'citirea pixelului nu schimbă dimensiunea scenei');
		ok(mic.pixel.includes(`pixel (${mic.px}, ${mic.py})`) && mic.pixel.includes(`RGB ${mic.want[0]} ${mic.want[1]} ${mic.want[2]}`) && mic.pixel.includes('gri ' + mic.grayText), 'citirea pixelului: ' + mic.pixel);
		// Stratul 1 brut: liniile și graful, element cu element, axe de grosime constantă pe ecran
		const s1 = await ev(`(async () => {
			for (const id of ['#chkS1Lines', '#chkS1Graph']) if (!document.querySelector(id).checked) document.querySelector(id).click();
			for (let i = 0; i < 400 && !(IDSRApp.S.s1 && IDSRApp.S.s1.data); i++) await new Promise((r) => setTimeout(r, 25));
			const D = IDSRApp.S.s1.data, q = (x) => document.querySelectorAll(x).length;
			const cs0 = getComputedStyle(document.querySelector('.s1axis')), cs = { vectorEffect: cs0.vectorEffect, strokeWidth: cs0.strokeWidth }; // (obiectul e viu: citit acum)
			const l = D.lines.find((x) => x.type === 'straight' && x.length > 20), mx = (l.seg[0] + l.seg[2]) / 2, my = (l.seg[1] + l.seg[3]) / 2;
			document.querySelector('#chkS1Graph').click();
			IDSRApp.zoomTo(mx, my, 40);
			const b = document.querySelector('#stage').getBoundingClientRect(), hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2), t = hit && hit.closest('[data-kind]');
			IDSRApp.select('s1line', l.id);
			const insp = document.querySelector('#pane-insp').innerText;
			document.querySelector('#chkS1Graph').click();
			const visible = getComputedStyle(document.querySelector('#layerS1')).display !== 'none' && getComputedStyle(document.querySelector('#layerDigital')).display === 'none';
			return { counts: D.counts, lines: q('#s1Lines [data-kind=s1line]'), nodes: q('#s1Nodes [data-kind=s1node]'), edges: q('#s1Edges [data-kind=s1edge]'), masses: q('#s1Masses [data-kind=s1mass]'),
				ve: cs.vectorEffect, sw: cs.strokeWidth, hit: t ? t.dataset.kind + ':' + t.dataset.id : null, want: 's1line:' + l.id, insp: insp.slice(0, 80), visible };
		})()`);
		ok(s1.lines === s1.counts.lines && s1.nodes === s1.counts.nodes && s1.edges === s1.counts.edges && s1.masses === s1.counts.masses && s1.lines > 0, 'S1: fiecare primitivă / nod / muchie / masă are elementul ei ' + JSON.stringify(s1));
		ok(s1.ve === 'non-scaling-stroke' && s1.sw === '1.25px', `S1: axe de grosime constantă pe ecran (${s1.ve}, ${s1.sw})`);
		ok(s1.hit === s1.want && /S1 · linia/.test(s1.insp) && s1.visible, `S1: clic pe primitivă → inspector (${s1.hit} / ${s1.want}) · vizibil și în modul Original`);
		// o pagină fără portativ: .idsr „niciun-portativ”, dar Stratul 1 brut se vede
		const nst = await ev(`(async () => {
			const c = document.createElement('canvas'); c.width = 160; c.height = 120; const g = c.getContext('2d');
			g.fillStyle = '#fff'; g.fillRect(0, 0, 160, 120); g.fillStyle = '#141414'; g.fillRect(30, 10, 3, 100); g.fillRect(50, 60, 90, 3);
			const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
			await IDSRApp.openImageFile(new File([blob], 'fara-portativ.png', { type: 'image/png' }));
			for (let i = 0; i < 400 && !(IDSRApp.S.s1 && IDSRApp.S.s1.data && IDSRApp.S.s1.img === IDSRApp.S.image); i++) await new Promise((r) => setTimeout(r, 25));
			const d = IDSRApp.S.doc;
			return { staves: d.head.staves.length, signal: d.ambg.staffSignals.map((x) => x.kind).join(','), data: IDSRApp.S.s1.data.counts.lines, drawn: document.querySelectorAll('#s1Lines [data-kind=s1line]').length };
		})()`);
		ok(nst.staves === 0 && /niciun-portativ/.test(nst.signal) && nst.data > 0 && nst.drawn === nst.data, 'S1 pe o pagină „niciun-portativ” ' + JSON.stringify(nst));
		await ev(`(() => { for (const id of ['#chkS1Lines', '#chkS1Graph']) if (document.querySelector(id).checked) document.querySelector(id).click(); IDSRApp.setMode('over'); })()`);
		// produsul (/partitura): un PDF de trei pagini, fără niciun metru spus → citire pe rând, un click, înapoi, export
		await send('Page.navigate', { url: base + 'partitura' });
		for (let i = 0; i < 100; i++) { await sleep(50); if (await ev(`document.readyState === 'complete' && !!window.IDSRv2`)) break; }
		const pr = await ev(`(async () => {
			const $ = (q) => document.querySelector(q), wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = {};
			const t = new DataTransfer(); t.items.add(new File([Uint8Array.from(atob('${threePages().toString('base64')}'), (c) => c.charCodeAt(0))], 'trei pagini.pdf', { type: 'application/pdf' }));
			$('#file').files = t.files; $('#file').dispatchEvent(new Event('change'));
			for (let i = 0; i < 600 && !(IDSRv2.doc.pages.length === 3 && IDSRv2.doc.pages.every((p) => !['asteapta', 'citesc'].includes(p.state))); i++) await wait(50);
			await wait(300);
			out.states = IDSRv2.doc.pages.map((p) => p.state + (p.error || '')).join(); out.tabs = document.querySelectorAll('#pages button').length; out.bar = $('#bar').hidden;
			$('#xXml').click(); out.refused = /cheie/i.test($('#toast').textContent);
			const set = (f, v) => { const s = $('[data-f="' + f + '"]'); if (!s) { $('[data-open]').click(); return set(f, v); } s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); };
			set('clef:0', 'sol'); set('key:*', '0');
			const open = IDSRv2.score.measures.find((m) => m.status === 'deschis' && m.options.length > 1), state = () => IDSRv2.score.byId.get(open.id).status;
			out.open = !!open;
			window.dispatchEvent(new KeyboardEvent('keydown', { key: 'n' })); await wait(300);
			for (let i = 0; i < 20 && IDSRv2.sel !== open.id; i++) { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'n' })); await wait(300); }
			out.cards = document.querySelectorAll('#side .card svg').length; out.play = document.querySelectorAll('#side [data-play]').length;
			$('#side [data-pick="1"]').click(); out.picked = state();
			$('#undo').click(); out.undone = state(); $('#redo').click(); out.redone = state();
			const got = [], ob = URL.createObjectURL; let last; URL.createObjectURL = (b) => { last = b; return ob.call(URL, b); };
			const oc = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { got.push([this.download, last]); };
			$('#expP').checked = true; $('#xXml').click(); $('#xMid').click();
			HTMLAnchorElement.prototype.click = oc; URL.createObjectURL = ob;
			out.names = got.map((g) => g[0]).join(); out.xml = got[0] ? await got[0][1].text() : ''; out.mid = got[1] ? [...new Uint8Array(await got[1][1].arrayBuffer())].slice(0, 4).join() : '';
			document.querySelectorAll('#pages button')[2].click(); await wait(400); out.cur = IDSRv2.doc.cur; out.drawn = $('#cv').width > 100;
			IDSRv2.doc.edits = {};
			return out;
		})()`);
		const xc = require('./musicxml-check.js').check(pr.xml);
		ok(pr.states === 'gata,gata,gata' && pr.tabs === 3 && pr.bar, 'produs: trei pagini citite ' + pr.states);
		ok(pr.refused, 'produs: fără cheie, exportul cere cheia');
		ok(pr.open && pr.cards >= 2 && pr.play >= 2, `produs: portocalia arată variantele (${pr.cards}) cu redare`);
		ok(pr.picked === 'verificat' && pr.undone === 'deschis' && pr.redone === 'verificat', `produs: un click, înapoi, înainte (${pr.picked}, ${pr.undone}, ${pr.redone})`);
		ok(pr.names === 'trei pagini.musicxml,trei pagini.mid' && !xc.errors.length && xc.notes.length > 0 && pr.mid === '77,84,104,100', `produs: MusicXML și MIDI descărcate (${pr.names}; ${xc.errors.slice(0, 2).join(' | ')}; ${xc.notes.length} note)`);
		ok(pr.cur === 2 && pr.drawn, 'produs: navigarea la pagina 3');
		ok(logs.length === 0, 'browser: erori în consolă: ' + logs.join(' | '));
	} catch (e) {
		ok(false, 'browser: ' + e.message);
	} finally {
		if (ws) ws.close();
		ch.kill();
		await sleep(300);
		try { fs.rmSync(ud, { recursive: true, force: true }); } catch (e) { /* Chromium încă scrie în profil */ }
	}
}

async function main() {
	const t0 = Date.now();
	const srv = await startServer();
	console.log('server: ' + srv.base);
	try {
		await api(srv.base);
		await reconstruct(srv.base);
		await debugLayer(srv.base);
		await statics(srv.base);
		if (!process.argv.includes('--no-browser')) await browser(srv.base);
	} catch (e) {
		ok(false, 'excepție: ' + (e.stack || e.message));
	}
	// oprire curată
	const exited = new Promise((r) => srv.child.on('exit', (code, sig) => r({ code, sig })));
	srv.child.kill('SIGTERM');
	const ex = await Promise.race([exited, sleep(5000).then(() => null)]);
	ok(ex && ex.code === 0, 'serverul se oprește curat la SIGTERM: ' + JSON.stringify(ex));
	if (!ex) srv.child.kill('SIGKILL');
	console.log(`\napp-e2e: ${pass} verificări trecute, ${fail} eșuate (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
	process.exit(fail ? 1 : 0);
}
main();
