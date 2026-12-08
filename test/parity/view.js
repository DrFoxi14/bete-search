/* IDSR · paritatea JS ↔ C++: compară după forma JSON (cea pe care o vede tot restul lanțului) ce dau cele două motoare
   și arată prima diferență, cu drumul ei (ex. lines[3].points[17][0]).
   Trei părți, numărate separat: res (lines, chains, tokens, stats fără timpi) · res.graph · inspect (răspunsurile la
   aceleași întrebări, puse lui inspect.js pe rezultatul JS și modulului C++ pe rezultatul C++).
   Toleranța (decizia D-C5, 2026-12-08): res și res.graph sunt EXACTE. În inspect, la fel tot ce e structură, întreg,
   boolean, șir sau null; DOAR câmpurile continue ale elipselor și momentelor (LIBM_FIELDS, calculate prin
   atan2 / acos / cos din <cmath>, care diferă de V8 cu ~1 ulp) și, în coridor (along), coordonatele luate direct din
   centrul elipsei acceptă |Δ| ≤ LIBM_EPS. Orice altă diferență cade (inclusiv side, ordinea maselor, used/total). */
'use strict';

const TIMING = new Set(['msDetect', 'msGroup']);

// forma JSON (aceeași pentru ambele: -0 → 0, undefined dispare, ordinea cheilor contează pentru amprentă)
const norm = (v) => JSON.parse(JSON.stringify(v));

// vederea comparată la CP1: res.lines, chains, tokens și stats fără timpi
function viewCP1(res) {
	const stats = {};
	for (const [k, v] of Object.entries(res.stats || {})) if (!TIMING.has(k)) stats[k] = v;
	return norm({ lines: res.lines, chains: res.chains, tokens: res.tokens, stats });
}

function firstDiff(a, b, at = '') {
	if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b) || (a === null) !== (b === null)) return { at, js: a, cpp: b };
	if (Array.isArray(a)) {
		for (let i = 0; i < Math.min(a.length, b.length); i++) { const d = firstDiff(a[i], b[i], `${at}[${i}]`); if (d) return d; }
		return a.length === b.length ? null : { at: `${at}.length`, js: a.length, cpp: b.length };
	}
	if (a && typeof a === 'object') {
		const ka = Object.keys(a), kb = Object.keys(b);
		if (ka.join(',') !== kb.join(',')) return { at: `${at}{chei}`, js: ka.join(','), cpp: kb.join(',') };
		for (const k of ka) { const d = firstDiff(a[k], b[k], at ? `${at}.${k}` : k); if (d) return d; }
		return null;
	}
	return a === b ? null : { at, js: a, cpp: b };
}

// câte valori numerice diferă și cât de mult (doar dacă structura e aceeași; altfel null)
function numericSpread(a, b) {
	let n = 0, max = 0;
	const walk = (x, y) => {
		if (typeof x === 'number' && typeof y === 'number') { if (x !== y) { n++; max = Math.max(max, Math.abs(x - y)); } return true; }
		if (Array.isArray(x) && Array.isArray(y)) { if (x.length !== y.length) return false; for (let i = 0; i < x.length; i++) if (!walk(x[i], y[i])) return false; return true; }
		if (x && y && typeof x === 'object' && typeof y === 'object') { const k = Object.keys(x); if (k.join(',') !== Object.keys(y).join(',')) return false; for (const q of k) if (!walk(x[q], y[q])) return false; return true; }
		return x === y;
	};
	return walk(a, b) ? { n, max } : null;
}

// câmpurile continue cu abatere libm admisă: cheia-părinte → cheile numerice (întregii used/total rămân exacți).
// „along” = o masă din inspectAlong: center = [ellipse.cx, ellipse.cy] și s / t / offset = piciorul lui pe linie
// (inspect.js: c = M.ellipse ? [cx, cy] : [x, y], f = foot(c)); side, contact, span rămân exacte
const LIBM_EPS = 1e-11;
const LIBM_FIELDS = {
	ellipse: new Set(['cx', 'cy', 'a', 'b', 'angle', 'rms']),
	holeEllipse: new Set(['cx', 'cy', 'a', 'b', 'angle', 'rms']),
	moments: new Set(['a', 'b', 'angle']),
	along: new Set(['center', 's', 't', 'offset']),
};
// comparația unui răspuns inspect: exactă, cu singura excepție de mai sus; → { exact, bad, tol: { n, max, fields } }
function libmCompare(a, b, root = null) {
	const tol = { n: 0, max: 0, fields: new Set() };
	let bad = null;
	const walk = (x, y, at, parent, key) => {
		if (bad) return;
		if (typeof x === 'number' && typeof y === 'number') {
			if (x === y) return;
			const set = LIBM_FIELDS[parent], d = Math.abs(x - y);
			if (set && set.has(key) && Number.isFinite(x) && Number.isFinite(y) && d <= LIBM_EPS) { tol.n++; tol.max = Math.max(tol.max, d); tol.fields.add(`${parent}.${key}`); return; }
			bad = { at, js: x, cpp: y };
			return;
		}
		if (Array.isArray(x) && Array.isArray(y)) {
			if (x.length !== y.length) { bad = { at: `${at}.length`, js: x.length, cpp: y.length }; return; }
			for (let i = 0; i < x.length; i++) walk(x[i], y[i], `${at}[${i}]`, parent, key);
			return;
		}
		if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) && !Array.isArray(y)) {
			const kx = Object.keys(x), ky = Object.keys(y);
			if (kx.join(',') !== ky.join(',')) { bad = { at: `${at}{chei}`, js: kx.join(','), cpp: ky.join(',') }; return; }
			for (const k of kx) walk(x[k], y[k], at ? `${at}.${k}` : k, key, k);
			return;
		}
		if (x !== y) bad = { at, js: x, cpp: y };
	};
	walk(norm(a === undefined ? null : a), norm(b === undefined ? null : b), '', null, root); // (tablourile trec cheia mai departe)
	return { exact: !bad && !tol.n, bad, tol };
}

function part(A, B) {
	A = norm(A === undefined ? null : A); B = norm(B === undefined ? null : B);
	if (JSON.stringify(A) === JSON.stringify(B)) return { same: true };
	return { same: false, diff: firstDiff(A, B), spread: numericSpread(A, B) };
}

// pairs: [{ q, js, cpp }] — răspunsurile la aceleași întrebări inspect (un răspuns { error } se compară doar ca prezență).
// same = nicio diferență în afara toleranței libm; exact = întrebările identice bit cu bit; tol = abaterea libm admisă
function compareInspect(pairs) {
	const isErr = (v) => v && !Array.isArray(v) && typeof v === 'object' && typeof v.error === 'string' && Object.keys(v).length === 1;
	const bad = [], tol = { questions: 0, n: 0, max: 0, fields: [] }, fields = new Set();
	let exact = 0;
	for (const p of pairs) {
		if (isErr(p.js) || isErr(p.cpp)) { if (isErr(p.js) && isErr(p.cpp)) exact++; else bad.push({ q: p.q, diff: { at: '', js: p.js, cpp: p.cpp } }); continue; }
		const r = libmCompare(p.js, p.cpp, p.q && p.q.q === 'along' ? 'along' : null);
		if (r.bad) { bad.push({ q: p.q, diff: r.bad }); continue; }
		if (r.exact) { exact++; continue; }
		tol.questions++; tol.n += r.tol.n; tol.max = Math.max(tol.max, r.tol.max); r.tol.fields.forEach((f) => fields.add(f));
	}
	tol.fields = [...fields].sort();
	return { same: !bad.length, count: pairs.length, exact, bad, tol };
}

// o scenă: res (CP1), res.graph și inspect (întrebările judecătorului, lotul 1)
function compare(id, jsRes, cppReply, inspectPairs) {
	if (!cppReply) return { id, same: false, error: 'niciun răspuns de la motorul C++' };
	if (!cppReply.ok) return { id, same: false, error: cppReply.error };
	const res = part(viewCP1(jsRes), viewCP1(cppReply.res));
	if (!res.same) Object.assign(res, { linesJs: jsRes.lines.length, linesCpp: cppReply.res.lines.length });
	const graph = part(jsRes.graph, cppReply.res.graph);
	const inspect = compareInspect(inspectPairs || []);
	return { id, same: res.same && graph.same && inspect.same, res, graph, inspect };
}

const short = (v) => { const s = JSON.stringify(v); return s && s.length > 90 ? s.slice(0, 87) + '…' : s; };
const sp = (r) => (r.spread ? `${r.spread.n} numere diferite, max |Δ| = ${r.spread.max}` : 'structură diferită');
// însumarea mai multor compareInspect() (scene) într-o linie
function sumInspect(list) {
	const q = list.reduce((a, e) => a + e.count, 0), ex = list.reduce((a, e) => a + e.exact, 0), bad = list.reduce((a, e) => a + e.bad.length, 0);
	const tq = list.reduce((a, e) => a + e.tol.questions, 0), tn = list.reduce((a, e) => a + e.tol.n, 0), tm = list.reduce((a, e) => Math.max(a, e.tol.max), 0);
	const fields = [...new Set(list.flatMap((e) => e.tol.fields))].sort();
	return `${list.filter((e) => e.same).length}/${list.length} scene · ${ex}/${q} întrebări exacte` + (tq ? ` · ${tq} în toleranța libm (${tn} numere, max |Δ| = ${tm}; ${fields.join(', ')})` : '') + ` · ${bad} în afara ei`;
}
// rows: compare(); extra: { id → compareInspect() } pentru întrebările înregistrate (judecător + relations.js, lotul 2)
function report(rows, extra) {
	const cnt = (f) => rows.filter((r) => !r.error && f(r)).length;
	const out = [`\nPARITATE JS ↔ C++ (CP2): res ${cnt((r) => r.res.same)}/${rows.length} exact · res.graph ${cnt((r) => r.graph.same)}/${rows.length} exact · inspect exact, cu |Δ| ≤ ${LIBM_EPS} admis doar pe câmpurile continue (D-C5)`];
	out.push(`  inspect, întrebările judecătorului (lotul 1): ${sumInspect(rows.filter((r) => !r.error).map((r) => r.inspect))}`);
	if (extra) out.push(`  inspect, toate întrebările puse de judecător și de relations.js (înregistrate, lotul 2): ${sumInspect(Object.values(extra))}`);
	for (const r of rows) {
		if (r.error) { out.push(`  ${r.id}: EROARE ${r.error}`); continue; }
		if (!r.res.same) out.push(`  ${r.id} res: linii JS ${r.res.linesJs} / C++ ${r.res.linesCpp} · ${sp(r.res)} · prima diferență la ${r.res.diff.at}: JS ${short(r.res.diff.js)} ≠ C++ ${short(r.res.diff.cpp)}`);
		if (!r.graph.same) out.push(`  ${r.id} res.graph: ${sp(r.graph)} · prima diferență la ${r.graph.diff.at}: JS ${short(r.graph.diff.js)} ≠ C++ ${short(r.graph.diff.cpp)}`);
		for (const [tag, insp] of [['lotul 1', r.inspect], ['lotul 2', extra && extra[r.id]]]) {
			if (!insp || insp.same) continue;
			const b = insp.bad[0];
			out.push(`  ${r.id} inspect (${tag}): ${insp.bad.length}/${insp.count} întrebări în afara toleranței · prima: ${JSON.stringify(b.q)} la ${b.diff.at}: JS ${short(b.diff.js)} ≠ C++ ${short(b.diff.cpp)}`);
		}
	}
	return out.join('\n');
}

module.exports = { viewCP1, firstDiff, numericSpread, part, LIBM_EPS, LIBM_FIELDS, libmCompare, compareInspect, compare, report };
