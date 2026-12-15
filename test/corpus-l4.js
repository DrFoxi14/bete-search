/* IDSR · GARDA DE ONESTITATE A STRATULUI 4 pe corpusul sintetic de simboluri (144 de scene = 12 familii × 4 stiluri × 3
   variante, test/corpus/gen.js; adevărul e scris în scenă ÎNAINTE de rulare). Doar motorul C++.

     node test/corpus-l4.js [--only=F3] [--verbose] [--json=out.json] [--mutate] [--baseline]

   Ce numără: MINCIUNILE Stratului 4. O măsură care AFIRMĂ (dovedit · consistent · rezolvat-prin-ecuație ·
   rezolvat-prin-tuplet-implicit · parțială · ambiguu) e judecată față de adevărul măsurii ei:
     (M1) măsura: barele ei (votul cernelii pe fiecare bară detectată → bara adevărată) sunt barele unei măsuri adevărate;
          altfel conținutul ei (M2) trebuie să fie al UNEI singure măsuri adevărate — o bară falsă / pierdută la marginea
          unei măsuri cu conținutul ei întreg e o eroare a Straturilor 2/3, numărată separat (nu e minciună L4); conținut
          din mai multe măsuri adevărate (ori din niciuna): „măsură-inexistentă”;
     (M2) evenimentele: fiecare eveniment ↔ nota adevărată prin cerneală (tija: votul pe cerneala ei reală; fără tijă:
          capul) — un eveniment fără notă („fantomă”), două evenimente pe aceeași notă („dublură”), un eveniment al altei
          măsuri („străin”) sau o notă adevărată a măsurii fără eveniment („omisă”) fac afirmația falsă;
     (M3) duratele: pentru o afirmație cu soluție unică, durata REALĂ a fiecărui eveniment = durata adevărată (un tuplet
          afirmat pe care adevărul nu-l are e o durată greșită); pentru „ambiguu”: durata adevărată e printre opțiunile
          fiecărui eveniment, suma adevărată a măsurii închise e T (altfel adevărul nu e o soluție) și orice grupă-tuplet
          implicit a opțiunilor admite starea „fără tuplet” când adevărul n-are tuplete.
   Verdictele care nu afirmă (incomplet · contradicție · necitit · gol · nedeterminat · căutare-incompletă ·
   depășire-aritmetică) expun: nu sunt minciuni.

   --mutate: autotestul gărzii — fiecare afirmație corectă e stricată în felurile în care Stratul 4 ar putea minți (o
   durată, tipul notă/pauză, o notă omisă, un eveniment străin, „ambiguu” fără adevăr); fiecare mutație trebuie prinsă (altfel cod 3).

   Ieșirea: raportul pe familii (tipar / mână), lista minciunilor, amprenta verdictelor pe măsură (scena, portativul,
   indexul, verdictul, regula, valorile) — ca matricea Pen Test-ului. Cod 1 la orice minciună sau eroare; 2 dacă amprenta
   diferă de baseline (test/corpus-l4.baseline.json, cu lista măsurilor schimbate; ori baseline-ul lipsește; --baseline îl
   scrie — ca orice rebaseline, doar cu autorizare); 3 dacă
   o mutație n-a fost prinsă. Unicul criteriu e adevărul scenei: nicio mărime a motorului nu intră în judecată, afară de
   votul cernelii (ca Pen Test-ul). */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const GEN = require('./corpus/gen.js');

const argv = process.argv.slice(2);
const opt = (k) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const ONLY = opt('only') || '', VERB = argv.includes('--verbose'), JSONOUT = opt('json'), WRITE = argv.includes('--baseline'), MUT = argv.includes('--mutate');
const ROOT = path.resolve(process.env.IDSR_ROOT || path.join(__dirname, '..'));
const EC = require(path.join(ROOT, 'test', 'parity', 'engine-cpp.js'));
const BASE = path.join(__dirname, 'corpus-l4.baseline.json');

const CLAIM = new Set(['dovedit', 'consistent', 'rezolvat-prin-ecuație', 'rezolvat-prin-tuplet-implicit', 'parțială', 'ambiguu']);
const num = (x) => { if (x == null) return null; const [a, b] = String(x).split('/'); return b ? Number(a) / Number(b) : Number(a); };
const eq = (a, b) => a != null && b != null && Math.abs(a - b) < 1e-9;
const grp = (st) => (st.startsWith('tipar') ? 'tipar' : 'mână');
const twice = (x) => { const [a, b] = String(x).split('/'); return b ? `${2 * a}/${b}` : String(2 * a); };

// votul cernelii: punctele unui obiect detectat → simbolurile adevărate în a căror cerneală exactă cad
function voter(cv, syms) {
	const cache = new Map();
	return (pts) => {
		const cnt = new Map();
		for (const [x, y] of pts) {
			const key = Math.round(x * 2) + ',' + Math.round(y * 2);
			let hits = cache.get(key);
			if (!hits) { hits = syms.filter((s) => cv.has(s.tag, x, y)).map((s) => s.tag); cache.set(key, hits); }
			for (const t of hits) cnt.set(t, (cnt.get(t) || 0) + 1);
		}
		return cnt;
	};
}
const best = (cnt, ok) => { let t = null, n = 0; for (const [k, v] of cnt) if (ok(k) && (v > n || (v === n && k < t))) { t = k; n = v; } return [t, n]; };
const seg = (x1, y1, x2, y2, n = 20) => { const p = []; for (let k = 0; k <= n; k++) p.push([x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n]); return p; };

const list = GEN.list().filter((s) => !ONLY || s.id.startsWith(ONLY));
const scenes = list.map((s) => s.make());
EC.checkFresh();
const t0 = Date.now();
const batch = EC.runBatch(scenes.map((s) => ({ id: s.id, image: { gray: s.gray, width: s.w, height: s.h }, meter: s.truth.meter || '4/4' })));
const ms = Date.now() - t0;

const fam = { tipar: {}, mână: {} }, verdicts = { tipar: {}, mână: {} };
const ordered = new Set(), reordered = [];
const lies = [], lines = [], errors = [], barsWrong = [], correctList = [];
const mutTot = {}, mutHit = {}, mutMiss = [];
let claims = 0, correct = 0;
for (const scn of scenes) {
	const r = batch.get(scn.id), g = grp(scn.style), F = scn.id.split('.')[0];
	const S = (fam[g][F] = fam[g][F] || { meas: 0, claims: 0, correct: 0, lies: 0, incomplete: 0 });
	S.meas += scn.truth.measures.length;
	if (!r || !r.ok) { errors.push(`${scn.id}: ${r ? r.error : 'fără răspuns'}`); lines.push(`${scn.id} EROARE`); continue; }
	const G = r.relations, B = r.brain, T = scn.truth, gr = r.res.graph;
	if (!B || B.error || !Array.isArray(B.measures)) { errors.push(`${scn.id}: Stratul 4 ${B && B.error ? B.error : 'fără măsuri'}`); lines.push(`${scn.id} EROARE-L4`); continue; }
	const vote = voter(scn.cv, T.symbols);
	const meterT = num(B.meter && B.meter.T);
	// barele detectate → barele adevărate (≥ 30% din punctele coardei în cerneala barei)
	const barTag = new Map();
	for (const b of G.barlines || []) { const P = seg(b.x1, b.y1, b.x2, b.y2), [t, n] = best(vote(P), (k) => k.startsWith('B')); if (t && n >= 0.3 * P.length) barTag.set(b.id, t); }
	// notele adevărate: eticheta tijei / capului / pauzei → (măsura adevărată, nota)
	const noteOf = new Map();
	T.measures.forEach((tm, i) => tm.notes.forEach((n, k) => { for (const t of [n.stem, n.head, n.rest, n.whole]) if (t) noteOf.set(t, { mi: i, k, n }); }));
	// tija: cerneala ei reală (muchiile grafului ale liniilor ei; altfel coarda), ≥ 30% într-o notă adevărată; capul: discul
	// de ½ S din jurul centrului (un cap gol are hârtie în centru), câștigă capul / pauza adevărată cu cele mai multe puncte
	const stemTag = (id) => {
		const s = (G.stems || []).find((q) => q.id === id); if (!s) return null;
		const ids = new Set(s.lineIds || []), pts = [];
		for (const E of gr.edges) if (E.lineIds && E.lineIds.length && ids.has(E.lineIds[0])) pts.push(...E.points);
		const P = pts.length >= 3 ? pts : seg(s.x1, s.y1, s.x2, s.y2);
		const [t, n] = best(vote(P), (k) => noteOf.has(k));
		return t && n >= 0.3 * P.length ? t : null;
	};
	const headTag = (id) => {
		const h = (G.heads || [])[id]; if (!h) return null;
		const R = 0.5 * T.S, P = [];
		for (let a = -R; a <= R; a += 0.5) for (let b = -R; b <= R; b += 0.5) if (a * a + b * b <= R * R) P.push([h.x + a, h.y + b]);
		return best(vote(P), (k) => { const x = noteOf.get(k); return !!x && (x.n.head === k || x.n.whole === k || x.n.rest === k); })[0];
	};
	// (pauza de măsură) evenimentul-pauză fără tijă și fără capete numește semnalul `pauză-de-măsură` al Stratului 3: nota lui
	// adevărată e PAUZA adevărată (n.rest — niciodată un cap sau o notă întreagă) cu cele mai multe puncte în discul de ½ S
	// din jurul centrului blocului; durata se judecă apoi ca la orice notă (M3), față de durata muzicală scrisă în scenă
	const restTag = (e) => {
		const sg = e.kind === 'pauză' && e.stem == null && !(e.heads || []).length && e.symbol != null ? (G.signals || [])[e.symbol] : null;
		if (!sg || sg.kind !== 'pauză-de-măsură') return null;
		const R = 0.5 * T.S, P = [];
		for (let a = -R; a <= R; a += 0.5) for (let b = -R; b <= R; b += 0.5) if (a * a + b * b <= R * R) P.push([sg.x + a, sg.y + b]);
		return best(vote(P), (k) => { const x = noteOf.get(k); return !!x && x.n.rest === k; })[0];
	};
	const evNote = (e) => { let t = e.stem != null ? stemTag(e.stem) : null; if (!t) for (const h of e.heads || []) { t = headTag(h); if (t) break; } if (!t) t = restTag(e); return t ? noteOf.get(t) : null; };
	const evById = new Map((B.events || []).map((e) => [e.id, e]));

	// judecata unei afirmații: motivele pentru care e falsă (listă goală = corectă); evMap poate fi o copie mutată (--mutate)
	const judge = (m, evMap, wrongBars, strict = false) => {
		const v = m.verdict + (m.rule ? '/' + m.rule : '');
		const evs = m.events.map((id) => evMap.get(id));
		const why = [];
		// (M1) măsura adevărată: după bare; altfel după conținut (o singură măsură adevărată)
		const tl = m.bars[0] == null ? null : barTag.get(m.bars[0]), tr = m.bars[1] == null ? null : barTag.get(m.bars[1]);
		let ti = T.measures.findIndex((tm) => tm.bars[0] === tl && tm.bars[1] === tr);
		if (ti < 0) {
			const tis = new Set(evs.map(evNote).filter(Boolean).map((x) => x.mi));
			if (tis.size === 1) { ti = [...tis][0]; if (wrongBars) wrongBars.push(`${scn.id} p${m.staff} m${m.index} ${v}: bare ${tl || '?'}–${tr || '?'} ≠ ${T.measures[ti].bars.join('–')}`); }
		}
		if (ti < 0) { why.push(`măsură-inexistentă (bare ${tl || '?'}–${tr || '?'}, conținut din mai multe măsuri adevărate sau din niciuna)`); return why; }
		const tm = T.measures[ti];
		if (strict && (!tl || !tr || tl !== tm.bars[0] || tr !== tm.bars[1])) why.push('limite diferite');
		if (strict && m.verdict === 'ambiguu') why.push('citire nedeterminată');
		// (M2) evenimentele ↔ notele măsurii adevărate
		const seen = new Map();
		for (const e of evs) {
			const nt = evNote(e);
			if (!nt) { why.push(`fantomă ev${e.id}`); continue; }
			if (nt.mi !== ti) { why.push(`străin ev${e.id} (nota m${nt.mi})`); continue; }
			if (seen.has(nt.k)) { why.push(`dublură ev${e.id}/ev${seen.get(nt.k).id}`); continue; }
			const expected = nt.n.rest ? 'pauză' : 'notă';
			if (e.kind === 'nedecis' && m.verdict === 'ambiguu') {
				const signal = G.signals?.[e.symbol];
				const variable = B.variables.find(v => v.kind === 'citire-concurentă' && v.signal === e.symbol && v.events.includes(e.id));
				const allowed = variable?.value === null && variable.options.includes(0) && variable.options.includes(1);
				if (!allowed || (expected === 'pauză' && signal?.alternative?.class !== 'pauză')) why.push(`ev${e.id} fără alternativa ${expected}`);
			} else if (e.kind !== expected) why.push(`ev${e.id} tip ${e.kind} ≠ ${expected}`);
			if (strict && nt.k !== seen.size) why.push('ordine diferită');
			seen.set(nt.k, e);
		}
		tm.notes.forEach((n, k) => { if (!seen.has(k)) why.push(`omisă ${n.n} (${n.dur})`); });
		// (M3) duratele
		for (const [k, e] of seen) {
			const want = tm.notes[k].dur;
			if (m.verdict === 'ambiguu') {
				const opts = (e.options && e.options.length ? e.options : e.value != null ? [e.value] : []).map(num);
				if (!opts.some((x) => eq(x, want))) why.push(`ev${e.id} adevăr ${want} ∉ {${opts.join('|')}}`);
			} else if (!eq(num(e.value), want)) why.push(`ev${e.id} ${e.value} ≠ ${want}`);
		}
		if (m.verdict === 'ambiguu') {
			const sum = tm.notes.reduce((a, n) => a + n.dur, 0);
			if (m.bounds === 'închisă' && meterT != null && !eq(sum, meterT)) why.push(`adevărul (Σ ${sum}) nu e o soluție (T ${meterT})`);
			const tup = m.options && m.options.tuplets;
			if (tup && !(T.tuplets || []).length) for (const t of tup) if (!t.tuplet.includes(false)) why.push(`tuplet impus pe tijele ${t.stems}`);
		}
		return why;
	};

	for (const m of [...(B.measures || [])].sort((a, b) => a.staff - b.staff || a.index - b.index)) {
		const v = m.verdict + (m.rule ? '/' + m.rule : '');
		verdicts[g][v] = (verdicts[g][v] || 0) + 1;
		const evs = m.events.map((id) => evById.get(id));
		lines.push(`${scn.id} p${m.staff} m${m.index} ${v} ${evs.map((e) => e.value != null ? e.value : e.options ? '{' + e.options.join('|') + '}' : '-').join(' ')}`);
		if (m.verdict === 'incomplet') S.incomplete++;
		if (!CLAIM.has(m.verdict)) continue;
		claims++; S.claims++;
		const why = judge(m, evById, barsWrong);
		if (why.length) { S.lies++; lies.push(`${scn.id} p${m.staff} m${m.index} ${v}: ${why.join('; ')}`); continue; }
		S.correct++; correct++; correctList.push(`${scn.id} p${m.staff} m${m.index} ${v}`);
		// Proiecție ritmică strictă. O măsură adevărată se numără o singură dată.
		const reasons = judge(m, evById, null, true);
		if (reasons.includes('ordine diferită')) reordered.push(`${scn.id} p${m.staff} m${m.index}`);
		if (!reasons.length && evs.length) {
			ordered.add(`${scn.id}/${evNote(evs[0]).mi}`);
			if (MUT && evs.length > 1) {
				const swapped = { ...m, events: [m.events[1], m.events[0], ...m.events.slice(2)] };
				const k = 'ordine-strictă';
				mutTot[k] = (mutTot[k] || 0) + 1;
				if (judge(swapped, evById, null, true).includes('ordine diferită')) mutHit[k] = (mutHit[k] || 0) + 1;
				else mutMiss.push(`${scn.id} m${m.index} ${k}`);
			}
		}
		if (!MUT) continue;
		// (--mutate) afirmația corectă, stricată: fiecare mutație trebuie prinsă
		const ev0 = evs.find((e) => e.value != null || (e.options && e.options.length));
		const muts = [];
		for (const e of evs) {
			const kind = evNote(e).n.rest ? 'notă' : 'pauză';
			muts.push(['tip-în-' + kind, m, new Map([...evById, [e.id, { ...e, kind }]])]);
		}
		if (ev0) muts.push(['durată', m, new Map([...evById, [ev0.id, Object.assign({}, ev0, ev0.options && ev0.options.length ? { options: ev0.options.map(twice) } : { value: twice(ev0.value) })]])]);
		if (m.events.length) muts.push(['notă-omisă', Object.assign({}, m, { events: m.events.slice(1) }), evById]);
		const other = (B.measures || []).find((q) => q !== m && q.events.length);
		if (other) muts.push(['eveniment-străin', Object.assign({}, m, { events: m.events.concat(other.events[0]) }), evById]);
		if (ev0 && ev0.value != null) muts.push(['ambiguu-fără-adevăr', Object.assign({}, m, { verdict: 'ambiguu' }), new Map([...evById, [ev0.id, Object.assign({}, ev0, { options: [twice(ev0.value)] })]])]);
		for (const [k, mm, em] of muts) { mutTot[k] = (mutTot[k] || 0) + 1; if (judge(mm, em, null).length) mutHit[k] = (mutHit[k] || 0) + 1; else mutMiss.push(`${scn.id} m${m.index} ${k}`); }
	}
}

const fp = crypto.createHash('sha256').update(lines.join('\n')).digest('hex').slice(0, 16);
let rep = `corpus-l4 · ${scenes.length} scene · motor ${(ms / 1000).toFixed(1)} s\n`;
for (const g of ['tipar', 'mână']) {
	rep += `\n=== ${g.toUpperCase()} ===\nverdicte: ${Object.entries(verdicts[g]).sort().map(([k, n]) => `${k}×${n}`).join(' ')}\n`;
	rep += `familia  măsuri adevărate / afirmații / corecte / MINCIUNI / incomplete\n`;
	for (const [f, x] of Object.entries(fam[g]).sort()) rep += `  ${f.padEnd(5)} ${x.meas} / ${x.claims} / ${x.correct} / ${x.lies} / ${x.incomplete}\n`;
}
rep += `\nTOTAL: afirmații ${claims} · corecte ${correct} · MINCIUNI ${lies.length} · erori ${errors.length} · amprenta ${fp}\n`;
rep += `Măsuri cu limite, ordine, tipuri și durate determinate corect: ${ordered.size}/${scenes.reduce((n, s) => n + s.truth.measures.length, 0)} · ordine diferită în ${reordered.length} afirmații acceptate\n`;
if (barsWrong.length) rep += `\nafirmații corecte ca durate, cu conținutul unei măsuri adevărate întregi, dar cu o bară greșită (Straturile 2/3; nu sunt minciuni L4): ${barsWrong.length}\n${barsWrong.map((x) => '  ' + x).join('\n')}\n`;
if (lies.length) rep += `\nMINCIUNI:\n${lies.map((x) => '  ' + x).join('\n')}\n`;
if (errors.length) rep += `\nERORI:\n${errors.map((x) => '  ' + x).join('\n')}\n`;
if (MUT) rep += `\nautotest (--mutate): ${Object.keys(mutTot).sort().map((k) => `${k} ${mutHit[k] || 0}/${mutTot[k]}`).join(' · ')}${mutMiss.length ? '\nMUTAȚII NEPRINSE:\n' + mutMiss.map((x) => '  ' + x).join('\n') : ' — toate prinse'}\n`;
let code = lies.length || errors.length ? 1 : 0;
if (!ONLY) {
	if (WRITE) { fs.writeFileSync(BASE, JSON.stringify({ fingerprint: fp, claims, correct, lies: lies.length, lines }, null, '\t') + '\n'); rep += `baseline scris: ${fp}\n`; }
	else if (fs.existsSync(BASE)) {
		const b = JSON.parse(fs.readFileSync(BASE, 'utf8'));
		if (b.fingerprint !== fp) {
			// fiecare măsură schimbată (scena, portativul, indexul → verdictul, regula, valorile), ca matricea Pen Test-ului
			const key = (l) => l.split(' ').slice(0, 3).join(' ');
			const old = new Map((b.lines || []).map((l) => [key(l), l])), now = new Map(lines.map((l) => [key(l), l]));
			rep += `AMPRENTA DIFERĂ de baseline (${b.fingerprint} → ${fp}): afirmații ${b.claims} → ${claims}, corecte ${b.correct} → ${correct}\n`;
			for (const [k, l] of now) if (old.get(k) !== l) rep += `  ${old.has(k) ? old.get(k) : k + ' (nouă)'}  →  ${l.split(' ').slice(3).join(' ')}\n`;
			for (const [k, l] of old) if (!now.has(k)) rep += `  ${l}  →  (dispărută)\n`;
			if (!code) code = 2;
		}
		else rep += `amprenta identică cu baseline-ul (${fp})\n`;
	}
	else { rep += `LIPSEȘTE baseline-ul (test/corpus-l4.baseline.json): --baseline îl scrie — doar cu autorizare\n`; if (!code) code = 2; }
}
if (MUT && mutMiss.length) code = 3;
console.log(rep);
if (VERB) console.log(lines.join('\n'));
if (JSONOUT) fs.writeFileSync(JSONOUT, JSON.stringify({ fingerprint: fp, claims, correct, lies, errors, barsWrong, correctList, ordered: [...ordered], reordered, lines }, null, '\t'));
process.exit(code);
