/* IDSR · paritatea JS ↔ C++: compară după forma JSON (cea pe care o vede tot restul lanțului) ce dau cele două motoare
   și arată prima diferență, cu drumul ei (ex. lines[3].points[17][0]).
   Trei părți, numărate separat: res (lines, chains, tokens, stats fără timpi) · res.graph · inspect (răspunsurile la
   aceleași întrebări, puse lui inspect.js pe rezultatul JS și modulului C++ pe rezultatul C++).
   Toleranța (decizia D-C5, 2026-12-08): res și res.graph sunt EXACTE. În inspect, la fel tot ce e structură, întreg,
   boolean, șir sau null; DOAR câmpurile continue ale elipselor și momentelor (LIBM_FIELDS, calculate prin
   atan2 / acos / cos din <cmath>, care diferă de V8 cu ~1 ulp) și, în coridor (along), coordonatele luate direct din
   centrul elipsei acceptă |Δ| ≤ LIBM_EPS. Orice altă diferență cade (inclusiv side, ordinea maselor, used/total).
   CP3 — a patra parte: G, graful de relații (nucleul lui relations.js, port/cpp17/src/relations/), vezi compareRelations. */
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
// (fields: cheia-părinte → cheile cu abatere libm admisă; implicit cele ale lui inspect)
function libmCompare(a, b, root = null, fields = LIBM_FIELDS) {
	const tol = { n: 0, max: 0, fields: new Set() };
	let bad = null;
	const walk = (x, y, at, parent, key) => {
		if (bad) return;
		if (typeof x === 'number' && typeof y === 'number') {
			if (x === y) return;
			const set = fields[parent], d = Math.abs(x - y);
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

// o scenă: res (CP1), res.graph, inspect (întrebările judecătorului, lotul 1) și G (nucleul relations.js, CP3; Gjs = null
// ⇒ partea G nu se compară)
function compare(id, jsRes, cppReply, inspectPairs, Gjs = null) {
	if (!cppReply) return { id, same: false, error: 'niciun răspuns de la motorul C++' };
	if (!cppReply.ok) return { id, same: false, error: cppReply.error };
	const res = part(viewCP1(jsRes), viewCP1(cppReply.res));
	if (!res.same) Object.assign(res, { linesJs: jsRes.lines.length, linesCpp: cppReply.res.lines.length });
	const graph = part(jsRes.graph, cppReply.res.graph);
	const inspect = compareInspect(inspectPairs || []);
	const relations = Gjs ? compareRelations(Gjs, cppReply.relations) : null;
	return { id, same: res.same && graph.same && inspect.same && (!relations || relations.same), res, graph, inspect, relations };
}

// ------------------------------------------------------------------ G: nucleul lui relations.js (CP3)
// Contractul nucleului: cheile pe care le dă motorul C++, în ordinea lor din JS. Tot restul lui G (măsuri, bare compuse,
// note întregi, pauze, puncte, alterații, steaguri, legato-uri, linii suplimentare, încredere) e al carantinei LEGACY și
// nu e portat (D6, D-C1); massId vine din inspect.js (masele lui), pe care nucleul nu-l citește.
const CORE = {
	top: ['frame', 'staves', 'systems', 'barlines', 'stems', 'heads', 'beams', 'beamGroups', 'links', 'staffSignals', 'stats'],
	frame: ['theta', 'thetaStaff', 'd', 'n', 'd0', 'n0', 'sign', 'S', 'orientation', 'votes'],
	staves: ['id', 'S', 'thickness', 'U0', 'U1', 'rows', 'lineIds', 'system'],
	systems: ['id', 'staves'],
	barlines: ['id', 'lineId', 'lineIds', 'staves', 'thickness', 'x1', 'y1', 'x2', 'y2', 'U', 'stroke', 'thicknessS', 'u', 'multi'],
	stems: ['id', 'lineId', 'lineIds', 'staff', 'x1', 'y1', 'x2', 'y2', 'headPoint', 'freePoint', 'u', 'vTop', 'vBottom', 'length', 'dir', 'heads', 'beams', 'beamCount', 'alternatives'],
	heads: ['id', 'x', 'y', 'staff', 'u', 'v', 'pos', 'hollow', 'area', 'size', 'axis', 'split', 'stems', 'duration', 'alternatives'],
	beams: ['id', 'kind', 'lineId', 'lineIds', 'massIds', 'x1', 'y1', 'x2', 'y2', 'thickness', 'stems', 'strokes', 'angle', 'thicknessS'],
	links: ['headStem', 'beamStem'],
	headStem: ['stemId', 'headId', 'side', 'end', 'hollow', 'v', 'pos', 'split'],
	stats: ['inspected', 'strokes'], // (ms = timp, nu se compară; candidates = liniile perpendiculare ale carantinei)
};
// semnalele nucleului (în JS stau pe măsura primei tije numite; în C++ într-o listă: măsurile sunt ale carantinei)
const CORE_SIGNALS = new Set(['sens-tijă-nedecis', 'umplere-ambiguă', 'grindă-ambiguă', 'contradicție-umplere', 'poziție-contradictorie']);
// câmpurile continue din G cu abatere libm admisă (D-C5, extinsă în CP3 DOAR la coordonate / unghiuri continue — nicio
// decizie topologică, niciun id, nicio poziție pe portativ, nicio durată): cheia-părinte → cheile
// (θ vine din atan2 / cos / sin ale libm-ului: d, n și tot ce e proiectat pe ele — u, v, U, a, b, S — moștenesc abaterea;
//  axa capului e un atan2 propriu. x, y, x1…y2 sunt noduri ale grafului: exacte. pos, durata, id-urile, listele, sensul
//  tijei, latura, umplerea și semnalele NU sunt aici: orice abatere a lor cade)
const G_LIBM_FIELDS = {
	frame: new Set(['theta', 'thetaStaff', 'd', 'n', 'd0', 'n0', 'S']),
	staves: new Set(['S', 'U0', 'U1']),
	rows: new Set(['a', 'b']),
	barlines: new Set(['U', 'thicknessS']),
	u: { has: (k) => /^\d+$/.test(k) }, // barlines[].u: { portativ → u }
	stems: new Set(['u', 'vTop', 'vBottom', 'length']),
	heads: new Set(['u', 'v', 'area', 'size', 'axis']),
	beams: new Set(['angle', 'thicknessS']),
	headStem: new Set(['v']),
};
const pick = (o, keys) => { const ks = new Set(keys), r = {}; for (const k of Object.keys(o || {})) if (ks.has(k)) r[k] = o[k]; return r; };
function coreView(G) {
	const out = pick(G, CORE.top);
	out.frame = pick(G.frame, CORE.frame);
	for (const k of ['staves', 'systems', 'barlines', 'stems', 'heads', 'beams']) out[k] = (G[k] || []).map((o) => pick(o, CORE[k]));
	out.links = pick(G.links, CORE.links);
	out.links.headStem = ((G.links && G.links.headStem) || []).map((o) => pick(o, CORE.headStem));
	out.stats = pick(G.stats, CORE.stats);
	return out;
}
// Gjs = REL.build(...) (JS), Gcpp = „relations” din motorul C++. → { same, exact, bad, tol, contract, signals, legacy }
function compareRelations(Gjs, Gcpp) {
	if (!Gcpp) return { same: false, error: 'motorul C++ nu dă „relations”' };
	const cpp = Object.assign({}, Gcpp);
	delete cpp.signals;
	cpp.stats = pick(Gcpp.stats, CORE.stats);
	// (contractul: motorul C++ nu dă nicio cheie în afara nucleului)
	const contract = JSON.stringify(norm(coreView(cpp))) === JSON.stringify(norm(cpp));
	const r = libmCompare(coreView(Gjs), cpp, null, G_LIBM_FIELDS);
	// semnalele, ca multimulțime: cele JS de pe măsuri, felurile nucleului; unul C++ fără pereche în JS e explicat DOAR dacă
	// JS n-a avut măsură sub prima lui tijă (măsurile sunt ale carantinei)
	const key = (sg) => JSON.stringify(norm(sg));
	const sigJ = (Gjs.measures || []).flatMap((m) => (m.signals || []).filter((sg) => CORE_SIGNALS.has(sg.kind)));
	const sigC = Gcpp.signals || [], pool = new Map();
	for (const sg of sigJ) pool.set(key(sg), (pool.get(key(sg)) || 0) + 1);
	const extraC = [];
	for (const sg of sigC) { const k = key(sg); if (pool.get(k)) pool.set(k, pool.get(k) - 1); else extraC.push(sg); }
	const missC = [...pool].filter(([, n]) => n > 0).map(([k]) => JSON.parse(k));
	const stemJ = new Map((Gjs.stems || []).map((st) => [st.id, st]));
	const dropped = extraC.filter((sg) => { const st = stemJ.get((sg.stems || [])[0]); return st && (st.measure === null || st.measure === undefined); });
	const sigBad = missC.concat(extraC.filter((sg) => dropped.indexOf(sg) < 0));
	const signals = { js: sigJ.length, cpp: sigC.length, dropped: dropped.length, bad: sigBad };
	// ce a produs carantina LEGACY în JS (neportată): orice obiect de aici ar putea schimba nucleul (semnul, tijele)
	const legacy = {};
	for (const k of ['accidentals', 'wholeNotes', 'rests', 'dots', 'ties', 'slurs', 'ledgerLines']) if ((Gjs[k] || []).length) legacy[k] = Gjs[k].length;
	const flags = ((Gjs.links && Gjs.links.stemFlag) || []).length;
	if (flags) legacy.stemFlag = flags;
	if (Gjs.frame && Gjs.frame.votes) legacy.votes = Gjs.frame.votes;
	return { same: contract && !r.bad && !sigBad.length, exact: contract && r.exact && !sigBad.length, bad: r.bad, tol: r.tol, contract, signals, legacy };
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
	const out = [`\nPARITATE JS ↔ C++ (CP3): res ${cnt((r) => r.res.same)}/${rows.length} exact · res.graph ${cnt((r) => r.graph.same)}/${rows.length} exact · inspect exact, cu |Δ| ≤ ${LIBM_EPS} admis doar pe câmpurile continue (D-C5)`];
	const rel = rows.filter((r) => !r.error && r.relations);
	if (rel.length) {
		const R = rel.map((r) => r.relations), tq = R.filter((x) => x.same && !x.exact).length, tn = R.reduce((a, x) => a + (x.tol ? x.tol.n : 0), 0), tm = R.reduce((a, x) => Math.max(a, x.tol ? x.tol.max : 0), 0);
		const fields = [...new Set(R.flatMap((x) => (x.tol ? [...x.tol.fields] : [])))].sort();
		const sj = R.reduce((a, x) => a + (x.signals ? x.signals.js : 0), 0), sc = R.reduce((a, x) => a + (x.signals ? x.signals.cpp : 0), 0), sd = R.reduce((a, x) => a + (x.signals ? x.signals.dropped : 0), 0);
		const leg = {}; for (const x of R) for (const [k, v] of Object.entries(x.legacy || {})) leg[k] = (leg[k] || 0) + v;
		out.push(`  G (nucleul relations.js): ${R.filter((x) => x.same).length}/${R.length} scene · ${R.filter((x) => x.exact).length} exacte` + (tq ? ` · ${tq} în toleranța libm (${tn} numere, max |Δ| = ${tm}; ${fields.join(', ')})` : '') +
			` · contract ${R.filter((x) => x.contract).length}/${R.length} · semnale JS ${sj} / C++ ${sc}` + (sd ? ` (${sd} C++ fără măsură în JS — măsurile sunt LEGACY)` : '') +
			` · carantina LEGACY în JS (neportată): ${Object.keys(leg).length ? Object.entries(leg).map(([k, v]) => `${k} ${v}`).join(', ') : 'nimic'}`);
	}
	out.push(`  inspect, întrebările judecătorului (lotul 1): ${sumInspect(rows.filter((r) => !r.error).map((r) => r.inspect))}`);
	if (extra) out.push(`  inspect, toate întrebările puse de judecător și de relations.js (înregistrate, lotul 2): ${sumInspect(Object.values(extra))}`);
	for (const r of rows) {
		if (r.error) { out.push(`  ${r.id}: EROARE ${r.error}`); continue; }
		if (!r.res.same) out.push(`  ${r.id} res: linii JS ${r.res.linesJs} / C++ ${r.res.linesCpp} · ${sp(r.res)} · prima diferență la ${r.res.diff.at}: JS ${short(r.res.diff.js)} ≠ C++ ${short(r.res.diff.cpp)}`);
		if (!r.graph.same) out.push(`  ${r.id} res.graph: ${sp(r.graph)} · prima diferență la ${r.graph.diff.at}: JS ${short(r.graph.diff.js)} ≠ C++ ${short(r.graph.diff.cpp)}`);
		const g = r.relations;
		if (g && !g.same) {
			if (g.error) out.push(`  ${r.id} G: ${g.error}`);
			else {
				if (!g.contract) out.push(`  ${r.id} G: motorul C++ dă chei în afara contractului nucleului`);
				if (g.bad) out.push(`  ${r.id} G: prima diferență la ${g.bad.at}: JS ${short(g.bad.js)} ≠ C++ ${short(g.bad.cpp)}`);
				for (const sg of g.signals.bad.slice(0, 3)) out.push(`  ${r.id} G: semnal fără pereche ${short(sg)}`);
			}
		}
		for (const [tag, insp] of [['lotul 1', r.inspect], ['lotul 2', extra && extra[r.id]]]) {
			if (!insp || insp.same) continue;
			const b = insp.bad[0];
			out.push(`  ${r.id} inspect (${tag}): ${insp.bad.length}/${insp.count} întrebări în afara toleranței · prima: ${JSON.stringify(b.q)} la ${b.diff.at}: JS ${short(b.diff.js)} ≠ C++ ${short(b.diff.cpp)}`);
		}
	}
	return out.join('\n');
}

module.exports = { viewCP1, firstDiff, numericSpread, part, LIBM_EPS, LIBM_FIELDS, libmCompare, compareInspect, CORE, CORE_SIGNALS, G_LIBM_FIELDS, coreView, compareRelations, compare, report };
