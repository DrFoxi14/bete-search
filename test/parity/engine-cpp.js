/* IDSR · adaptorul motorului C++17 (port/cpp17/build/idsr --batch): UN singur proces pentru un lot.
   Cererea: antet JSON pe o linie + octeții imaginii (gray-f32le sau rgba8); răspunsul: o linie NDJSON pe cerere.
   Adaptorul NU completează nimic din ce motorul nu dă: ce lipsește se semnalează explicit (inclusiv o întrebare
   inspect care n-a fost pusă în „want”). */
'use strict';
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = path.join(__dirname, '..', '..', 'port', 'cpp17');
const BIN = process.env.IDSR_BIN || path.join(PORT, 'build', 'idsr');

// amprenta surselor motorului (src/** + tools/** + build.sh): aceeași formă ca în port/cpp17/build.sh — fișierele în
// ordinea octeților a căilor, fiecare ca „cale \0 conținut \0”; primele 16 cifre hex din sha256
function srcFp() {
	const files = [];
	const walk = (rel) => {
		for (const d of fs.readdirSync(path.join(PORT, rel), { withFileTypes: true })) {
			const r = rel + '/' + d.name;
			if (d.isDirectory()) walk(r); else if (d.isFile()) files.push(r);
		}
	};
	walk('src'); walk('tools');
	files.sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
	files.push('build.sh');
	const h = crypto.createHash('sha256');
	for (const f of files) { h.update(f); h.update(Buffer.from([0])); h.update(fs.readFileSync(path.join(PORT, f))); h.update(Buffer.from([0])); }
	return h.digest('hex').slice(0, 16);
}
// ce spune binarul despre el (idsr --version)
function version(bin = BIN) {
	if (!fs.existsSync(bin)) throw new Error(`motorul C++ lipsește: ${path.relative(process.cwd(), bin)} (rulează port/cpp17/build.sh)`);
	const p = spawnSync(bin, ['--version']);
	if (p.error) throw p.error;
	if (p.status !== 0) throw new Error(`${path.relative(process.cwd(), bin)} --version a ieșit cu codul ${p.status}`);
	return JSON.parse(p.stdout.toString('utf8'));
}
// un binar construit din alte surse decât cele din arbore dă rezultatele altui cod: refuz explicit
function checkFresh(bin = BIN) {
	const v = version(bin), fp = srcFp();
	if (v.src !== fp) throw new Error(`motorul C++ e construit din alte surse (binar ${v.src}, arbore ${fp}): rulează port/cpp17/build.sh`);
	return v;
}

// reqs: [{ id, image: { gray: Float32Array | data: Uint8ClampedArray, width, height }, opts?, want?, meter? }] → Map id → răspuns
// (meter = metrul dat ca fapt extern, "n/d", pentru Stratul 4; nu e o opțiune: D-C3 rămâne)
function runBatch(reqs) {
	if (!fs.existsSync(BIN)) throw new Error(`motorul C++ lipsește: ${path.relative(process.cwd(), BIN)} (rulează port/cpp17/build.sh)`);
	if (os.endianness() !== 'LE') throw new Error('protocolul gray-f32le cere o mașină little-endian');
	const parts = [];
	for (const r of reqs) {
		const im = r.image;
		let format, bytes;
		if (im.gray) {
			const g = im.gray instanceof Float32Array ? im.gray : Float32Array.from(im.gray);
			format = 'gray-f32le'; bytes = Buffer.from(g.buffer, g.byteOffset, g.byteLength);
		} else {
			format = 'rgba8'; bytes = Buffer.from(im.data.buffer, im.data.byteOffset, im.data.byteLength);
		}
		const hdr = { id: r.id, width: im.width, height: im.height, format, opts: r.opts || {} };
		if (r.want && r.want.length) hdr.want = r.want;
		if (r.meter !== undefined) hdr.meter = r.meter;
		parts.push(Buffer.from(JSON.stringify(hdr) + '\n'), bytes);
	}
	const p = spawnSync(BIN, ['--batch'], { input: Buffer.concat(parts), maxBuffer: 1 << 30 });
	if (p.error) throw p.error;
	if (p.status !== 0) throw new Error(`idsr --batch a ieșit cu codul ${p.status}: ${p.stderr.toString('utf8').trim()}`);
	const out = new Map();
	for (const ln of p.stdout.toString('utf8').split('\n')) if (ln) { const r = JSON.parse(ln); out.set(r.id, r); }
	for (const r of reqs) if (!out.has(r.id)) throw new Error(`idsr --batch: niciun răspuns pentru ${r.id}`);
	return out;
}

// rezultatul unei cereri, în forma lui LD.detect(); `need` = cheile cerute de consumator (ex. ['graph'])
function resultOf(batch, id, need = []) {
	const r = batch.get(id);
	if (!r.ok) throw new Error(`motorul C++: ${r.error}`);
	for (const k of need) if (!(k in r.res) || r.res[k] === null) throw new Error(`motorul C++ nu dă res.${k}`);
	return r.res;
}

// ieșirea Stratului 3 (nucleul relations.js, CP3): graful de relații dat de motorul C++ pentru cerere
function relationsOf(batch, id) {
	const r = batch.get(id);
	if (!r.ok) throw new Error(`motorul C++: ${r.error}`);
	if (!r.relations || typeof r.relations !== 'object') throw new Error('motorul C++ nu dă „relations” (nucleul relations.js)');
	return r.relations;
}

// ieșirea Stratului 4 nativ (src/brain/), calculată de motor doar din JSON-ul „relations”
function brainOf(batch, id) {
	const r = batch.get(id);
	if (!r.ok) throw new Error(`motorul C++: ${r.error}`);
	if (!r.brain || typeof r.brain !== 'object') throw new Error('motorul C++ nu dă „brain” (Stratul 4)');
	return r.brain;
}

// Stratul 4 singur (idsr --brain): reqs [{ id, meter?, relations: G }] → Map id → răspuns
function runBrain(reqs, bin = BIN) {
	if (!fs.existsSync(bin)) throw new Error(`motorul C++ lipsește: ${path.relative(process.cwd(), bin)} (rulează port/cpp17/build.sh)`);
	const input = reqs.map((r) => JSON.stringify(Object.assign({ id: r.id }, r.meter !== undefined ? { meter: r.meter } : {}, { relations: r.relations })) + '\n').join('');
	const p = spawnSync(bin, ['--brain'], { input, maxBuffer: 1 << 30 });
	if (p.error) throw p.error;
	if (p.status !== 0) throw new Error(`idsr --brain a ieșit cu codul ${p.status}: ${p.stderr.toString('utf8').trim()}`);
	const out = new Map();
	for (const ln of p.stdout.toString('utf8').split('\n')) if (ln) { const r = JSON.parse(ln); out.set(r.id, r); }
	return out;
}

// ------------------------------------------------------------------ întrebările inspect (protocolul „want”)
// forma canonică a unei întrebări (aceeași cheie pentru JS și C++: exclude/keep absente = null, ca în inspect.js)
const Q = {
	masses: () => ({ q: 'masses' }),
	ends: () => ({ q: 'ends' }),
	region: (x, y, r, exclude, keep) => ({ q: 'region', x, y, r, exclude: exclude || null, keep: keep || null }),
	end: (line, end) => ({ q: 'end', line, end: end ? 1 : 0 }),
	along: (line) => ({ q: 'along', line }),
	allEnds: () => ({ q: 'end', line: '*' }),
	allAlong: () => ({ q: 'along', line: '*' }),
};
const qkey = (q) => JSON.stringify(q);

// răspunsul JS la aceeași întrebare (P = inspect.js prepare(image, res)); o excepție devine { error } ca în C++
function answerJS(P, res, q) {
	try {
		switch (q.q) {
			case 'masses': return P.masses();
			case 'ends': return P.ends();
			case 'region': return P.inspectRegion(q.x, q.y, q.r, q.exclude, q.keep);
			case 'end': return q.line === '*' ? res.lines.map((L) => [P.inspectEnd(L.id, 0), P.inspectEnd(L.id, 1)]) : P.inspectEnd(q.line, q.end);
			case 'along': return q.line === '*' ? res.lines.map((L) => P.inspectAlong(L.id)) : P.inspectAlong(q.line);
		}
	} catch (e) { return { error: String(e && e.message) }; }
	throw new Error(`întrebare inspect necunoscută: ${q.q}`);
}

// P (forma inspect.js prepare) din răspunsurile C++ la `want`: doar întrebările puse; altele → eroare explicită
function inspectOf(batch, id, res, want) {
	const r = batch.get(id);
	if (!r.ok) throw new Error(`motorul C++: ${r.error}`);
	if (!Array.isArray(r.inspect) || r.inspect.length !== want.length) throw new Error('motorul C++ nu a răspuns la toate întrebările inspect');
	const map = new Map(want.map((q, k) => [qkey(q), r.inspect[k]]));
	const get = (q) => {
		const k = qkey(q);
		if (!map.has(k)) throw new Error(`motorul C++: întrebarea inspect ${k} nu a fost pusă în „want”`);
		const a = map.get(k);
		if (a && !Array.isArray(a) && typeof a.error === 'string') throw new Error(`motorul C++ (inspect): ${a.error}`);
		return JSON.parse(JSON.stringify(a)); // (o copie: consumatorul n-are cum să schimbe răspunsul păstrat)
	};
	const idx = (lineId) => res.lines.findIndex((L) => L.id === lineId);
	return {
		masses: () => get(Q.masses()),
		ends: () => get(Q.ends()),
		inspectRegion: (x, y, rr, exclude, keep) => get(Q.region(x, y, rr, exclude, keep)),
		inspectEnd: (lineId, end) => { const k = idx(lineId); return k < 0 ? null : get(Q.allEnds())[k][end ? 1 : 0]; },
		inspectAlong: (lineId) => { const k = idx(lineId); return k < 0 ? null : get(Q.allAlong())[k]; },
	};
}

// P înfășurat: aceleași răspunsuri, plus jurnalul întrebărilor puse (pentru paritate: răspunsul JS, în forma JSON)
function recording(P, res) {
	const log = new Map();
	const rec = (q, f) => {
		let v, err = null;
		try { v = f(); } catch (e) { err = e; }
		const k = qkey(q);
		if (!log.has(k)) log.set(k, { q, js: err ? { error: String(err && err.message) } : JSON.parse(JSON.stringify(v === undefined ? null : v)) });
		if (err) throw err;
		return v;
	};
	const W = {
		masses: () => rec(Q.masses(), () => P.masses()),
		ends: () => rec(Q.ends(), () => P.ends()),
		inspectRegion: (x, y, r, exclude, keep) => rec(Q.region(x, y, r, exclude, keep), () => P.inspectRegion(x, y, r, exclude, keep)),
		inspectEnd: (lineId, end) => rec(Q.end(lineId, end), () => P.inspectEnd(lineId, end)),
		inspectAlong: (lineId) => rec(Q.along(lineId), () => P.inspectAlong(lineId)),
	};
	return { P: W, log, res };
}

module.exports = { BIN, PORT, srcFp, version, checkFresh, runBatch, resultOf, relationsOf, brainOf, runBrain, Q, qkey, answerJS, inspectOf, recording };
