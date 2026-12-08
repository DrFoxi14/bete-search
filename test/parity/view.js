/* IDSR · paritatea JS ↔ C++: compară EXACT (după forma JSON, cea pe care o vede tot restul lanțului) ce dau cele două
   motoare și arată prima diferență, cu drumul ei (ex. lines[3].points[17][0]). Nicio toleranță numerică. */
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

function compare(id, jsRes, cppReply) {
	if (!cppReply) return { id, same: false, error: 'niciun răspuns de la motorul C++' };
	if (!cppReply.ok) return { id, same: false, error: cppReply.error };
	const A = viewCP1(jsRes), B = viewCP1(cppReply.res);
	const same = JSON.stringify(A) === JSON.stringify(B);
	if (same) return { id, same, lines: A.lines.length };
	return { id, same, linesJs: A.lines.length, linesCpp: B.lines.length, diff: firstDiff(A, B), spread: numericSpread(A, B) };
}

const short = (v) => { const s = JSON.stringify(v); return s && s.length > 90 ? s.slice(0, 87) + '…' : s; };
function report(rows) {
	const ok = rows.filter((r) => r.same).length;
	const out = [`\nPARITATE JS ↔ C++ (CP1: res.lines + chains + tokens + stats fără timpi): ${ok}/${rows.length} identice`];
	for (const r of rows) {
		if (r.same) continue;
		if (r.error) { out.push(`  ${r.id}: EROARE ${r.error}`); continue; }
		const sp = r.spread ? ` · ${r.spread.n} numere diferite, max |Δ| = ${r.spread.max}` : ' · structură diferită';
		out.push(`  ${r.id}: linii JS ${r.linesJs} / C++ ${r.linesCpp}${sp} · prima diferență la ${r.diff.at}: JS ${short(r.diff.js)} ≠ C++ ${short(r.diff.cpp)}`);
	}
	return out.join('\n');
}

module.exports = { viewCP1, firstDiff, numericSpread, compare, report };
