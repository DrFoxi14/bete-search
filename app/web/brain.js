/* IDSR · judecata ritmului unei pagini citite de engine2: Stratul 4 (C++, `idsr-app --brain`) întrebat o dată pentru fiecare
   metru care apare pe foaie, apoi verdictele puse laolaltă. Același cod în serverul Node (app/server/engine2.js) și în
   IDSR.app (backend.js); diferă doar cine pornește binarul: ask(cerere) → Promise(răspunsul lui, JSON).
   BRAIN.make(ask) → { brain(relations, meter, carry), fills, written } */
'use strict';
(function (root) {
const { systems } = typeof module !== 'undefined' ? require('./score.js') : root.SCORE;
function make(ask) {
// verdictele măsurilor, duratele, propunerile pentru om. meter = "n/d" (scris pe foaie, spus de om) sau null (dedus din măsuri)
async function solve(relations, meter, scope = null) {
	let r;
	try { r = await ask({ id: 'p', meter, relations, propose: true, ...(scope ? { scope } : {}) }); } catch (e) { return { error: e.message }; }
	const b = r.brain;
	if (!r.ok || b.error) return { error: r.error || (b && b.error) };
	const T = new Map((b.proposals || []).map((p) => [p.measure, p]));
	return {
		T: b.meter.T, segments: (b.meter.segments || []).map((s) => ({ staff: s.staff, T: s.T, n: s.measures.length })), rank: b.meterRank || [],
		measures: b.measures.map((m) => { const p = T.get(m.id); if (p && CLAIM.has(m.verdict) && ((!meter && !TEXT[p.T]) || !fills(m, p))) return open(m, p, !!TEXT[p.T]); return { staff: m.staff, index: m.index, bars: m.bars, verdict: m.verdict, total: m.total, events: m.events, rule: m.rule, T: p ? p.T : null, assumed: p ? p.assumed : true, options: p ? p.options : [] }; }).map((m, i) => ({ id: b.measures[i].id, ...m })),
		events: b.events.map((e) => ({ id: e.id, stem: e.stem, heads: e.heads, kind: e.kind, symbol: e.symbol, duration: e.duration, value: e.value })),
	};
}
// o măsură rămâne deschisă, când metrul ei nu ține: dedus din câteva măsuri, dar unul care
// nu se scrie (13/4, 5/2: note citite greșit la fel de multe ori), ori când notele ei nu dau durata pe care o are
// măsura pe celelalte portative. Citirea directă rămâne la îndemâna omului (events)
const open = (m, p, keep) => ({ staff: m.staff, index: m.index, bars: m.bars, verdict: 'contradicție', total: m.total, events: m.events, T: keep ? p.T : null, assumed: true, options: [] });
const same = (a, b) => Math.abs(value(a) - value(b)) < 1e-9, endOf = (o) => Math.max(0, ...o.notes.map((n) => value(n.on) + value(n.duration)));
// (și suma proprie a măsurii: un triolet citit ca note obișnuite dă 13/4, iar pe două voci ar părea că umple 3)
// (două voci: tijele în sus și tijele în jos umplu fiecare, singure și fără goluri, toată măsura — suma lor e atunci mai mare ca metrul)
const voiced = (p) => {
	const o = p.options[0]; if (!o || (o.dropped && o.dropped.length)) return false;
	return ['sus', 'jos'].every((d) => {
		const l = o.notes.filter((n) => n.dir === d || n.rest).sort((a, b) => value(a.on) - value(b.on)); let end = 0;
		if (!l.some((n) => n.dir === d)) return false;
		for (const n of l) { if (value(n.on) > end + 1e-9) return false; end = Math.max(end, value(n.on) + value(n.duration)); }
		return same(end, p.T);
	});
};
const fills = (m, p) => (m.total == null || same(m.total, p.T) || voiced(p)) && (!p.options.length || same(endOf(p.options[0]), p.T));
const CLAIM = new Set(['dovedit', 'consistent', 'rezolvat-prin-ecuație']);
const TEXT = { '3/2': '3/8', 2: '2/4', 3: '3/4', 4: '4/4', '9/2': '9/8', 5: '5/4', 6: '3/2' }; // T în pătrimi → scrierea obișnuită
const quarters = (t) => { const [n, d] = t.split('/').map(Number); return 4 * n / d; };
const value = (s) => { const [a, b] = String(s).split('/').map(Number); return b ? a / b : a; };
// metrul scris pe foaie: cifrele citite la începutul rândului sau după o bară guvernează măsurile până la următorul semn, peste
// rânduri și pagini (carry = metrul cu care s-a încheiat pagina dinainte). Două scrieri la fel de apropiate („3/4 5/4”): o
// alege metrul dedus din măsuri; dacă nu e niciunul, semnul rămâne necitit
const READ = { C: '4/4', 'C|': '2/2' };
function written(relations, T, carry) {
	const G = relations, bars = new Map(G.barlines.map((b) => [b.id, b])), of = new Map();
	const pick = (t) => { const l = t.split(' ').map((x) => READ[x] || x); return l.length === 1 ? l[0] : l.find((x) => T != null && Math.abs(value(T) - quarters(x)) < 1e-9) || null; };
	const sys = systems({ staves: G.staves, relations: G }).map((staves) => {
		const list = (k) => (k == null ? [] : (G.staves[k].times || []).map((x) => ({ u: x.u, t: pick(x.t) })).filter((x) => x.t).sort((x, y) => x.u - y.u));
		const l = staves.map(list).reduce((a, b) => (b.length > a.length ? b : a), []);
		// (locul semnului, pe portativul lui: capetele portativelor nu cad toate în același punct)
		const s = { times: l, own: new Map(staves.map((k) => [k, list(k)])), before: carry };
		if (l.length) carry = l[l.length - 1].t;
		for (const k of staves) of.set(k, s);
		return s;
	});
	return { end: carry || null, any: sys.some((s) => s.times.length), at: (m) => { const s = of.get(m.staff), b = m.bars[1] == null ? null : bars.get(m.bars[1]), z = b ? b.u[m.staff] : 1e9; const own = s.own.get(m.staff), l = s.times.map((x, i) => (own.length === s.times.length ? { u: own[i].u, t: x.t } : x)).filter((x) => x.u < z); return l.length ? l[l.length - 1].t : s.before || null; } };
}
// metrul spus de om e valabil peste tot, afară de rândurile pe care măsurile însele dovedesc alt metru (segmentele deduse).
// Fără metru spus: cel scris pe foaie; unde nu s-a citit niciunul, singurul T dedus al paginii
async function brain(relations, meter, carry = null) {
	const free = await solve(relations, null);
	if (free.error) return { meter: meter || null, error: free.error };
	const W = written(relations, free.T, carry), only = free.T != null && TEXT[free.T] ? TEXT[free.T] : null;
	const want = (m) => meter || W.at(m) || only;
	const texts = [...new Set(free.measures.map(want).filter(Boolean))], list = await Promise.all(texts.map((t) => solve(relations, t, texts.length > 1 ? free.measures.filter((m) => want(m) === t).map((m) => m.id) : null)));
	const bad = list.find((r) => r.error);
	if (bad) return { meter: meter || null, error: bad.error };
	// (fiecare rezolvare își are evenimentele ei, puse una după alta)
	const events = free.events.slice(), by = new Map([[null, { r: free, off: 0 }]]);
	texts.forEach((t, i) => { by.set(t, { r: list[i], off: events.length }); for (const e of list[i].events) events.push({ ...e, id: e.id + by.get(t).off }); });
	const key = (m) => m.staff + ':' + m.index, find = new Map([...by].map(([t, x]) => [t, new Map(x.r.measures.map((m) => [key(m), m]))]));
	const shift = (m, off) => ({ ...m, events: m.events.map((e) => e + off), options: m.options.map((o) => ({ ...o, dropped: o.dropped.map((e) => e + off), notes: o.notes.map((n) => ({ ...n, event: n.event == null ? null : n.event + off })) })) });
	const measures = free.measures.map((f) => {
		let t = want(f), m = t && find.get(t).get(key(f));
		// (doar suma proprie contrazice semnul scris; metrul dedus din alte măsuri nu)
		const own = !f.assumed && f.T != null && Math.abs(value(f.T) - quarters(t || '4/4')) > 1e-9 && (meter || !W.at(f) || (CLAIM.has(f.verdict) && f.total != null && same(f.total, f.T)));
		if (!m || own) {
			// (sumele dau altă măsură decât metrul scris pe foaie: una din ele e citită greșit, deci nimic nu e dovedit)
			const against = m && !meter && W.at(f) && f.T != null;
			t = null; m = against ? { ...f, verdict: 'contradicție', rule: 'metru-scris' } : f;
		}
		return { ...shift(m, by.get(t).off), meter: t };
	});
	return { meter: meter || null, deduced: meter ? null : W.any || carry ? null : only, written: W.any || carry ? texts : null, end: meter || W.end || null, segments: free.segments, rank: free.rank, measures, events };
}
return { brain, fills, written };
}
if (typeof module !== 'undefined') module.exports = { make }; else root.BRAIN = { make };
})(typeof self !== 'undefined' ? self : this);
