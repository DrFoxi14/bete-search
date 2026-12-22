/* IDSR · măsurile unei pagini citite de engine2 + Stratul 4, gata de arătat: poligonul, notele cu durata și înălțimea lor,
   verdictul. Folosit de pagină (v2.js), de recitirea de pe server (app/server/reread.js) și de teste. */
'use strict';
(function (root) {
	const PITCH = typeof module !== 'undefined' ? require('./pitch.js') : root.PITCH;
	// măsurile afirmate de Stratul 4: poligonul dintre barele lor, pe banda portativului (± ½ S)
	const CLAIM = new Set(['dovedit', 'consistent', 'rezolvat-prin-ecuație', 'parțială', 'ambiguu']);
	const yAt = (pts, x) => { for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) { const a = pts[i - 1], b = pts[i]; return b[0] === a[0] ? a[1] : a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return pts[pts.length - 1][1]; };
	const NAMES = { 4: 'notă întreagă', 2: 'doime', 1: 'pătrime', 0.5: 'optime', 0.25: 'șaisprezecime', 0.125: 'treizecișidoime' };
	const SHORT = { 4: '1', 2: '1/2', 1: '1/4', 0.5: '1/8', 0.25: '1/16', 0.125: '1/32' };
	// durata în pătrimi → numele valorii scrise, cu punct dacă are
	function nameOf(d, rest) {
		const dot = NAMES[d] ? '' : NAMES[d / 1.5] ? ' cu punct' : null, b = dot === '' ? d : d / 1.5;
		if (dot === null) return { long: `${rest ? 'pauză' : 'notă'} de ${d} pătrimi`, short: String(+d.toFixed(2)) };
		return { long: (rest ? 'pauză de ' : '') + NAMES[b] + dot, short: SHORT[b] + (dot ? '·' : '') };
	}
	function measuresOf(R) {
		if (!R.brain || !R.brain.measures) return [];
		const G = R.relations, ev = new Map(R.brain.events.map((e) => [e.id, e])), ctxs = PITCH.contexts(G);
		// măsura dinaintea primei bare, în care nu s-a citit niciun semn: Stratul 4 nu o numără, dar pe foaie există
		const all = R.staves.flatMap((sf, k) => {
			const mine = R.brain.measures.filter((m) => m.staff === k), S = sf.S;
			const bar = G.barlines.filter((b) => b.staves.includes(k)).sort((a, b) => a.x1 - b.x1)[0];
			if (!bar || bar.x1 - sf.x0 < 4 * S || mine.some((m) => m.bars[0] == null)) return mine;
			return [{ staff: k, index: 0, bars: [null, bar.id], verdict: 'gol', events: [] }, ...mine.map((m) => Object.assign({}, m, { index: m.index + 1 }))];
		});
		return all.map((m) => {
			const sf = R.staves[m.staff], L0 = sf.lines[0].pts, L4 = sf.lines[4].pts, S = sf.S;
			const xb = (id, def) => { if (id == null) return def; const b = G.barlines[id], ym = (yAt(L0, (b.x1 + b.x2) / 2) + yAt(L4, (b.x1 + b.x2) / 2)) / 2; return b.y2 === b.y1 ? b.x1 : b.x1 + (b.x2 - b.x1) * (ym - b.y1) / (b.y2 - b.y1); };
			const x0 = xb(m.bars[0], sf.x0), x1 = xb(m.bars[1], sf.x1);
			const poly = [[x0, yAt(L0, x0) - S / 2], [x1, yAt(L0, x1) - S / 2], [x1, yAt(L4, x1) + S / 2], [x0, yAt(L4, x0) + S / 2]];
			// notele: duratele evenimentelor în ordinea măsurii; înălțimea din cheie, armură și alterații
			let t = 0, after = null;
			const evs = m.events.map((id) => ev.get(id)), pit = new Map(), flatH = [];
			for (const e of evs) { if (e.kind === 'nimic') { const z = G.heads[e.heads[0]]; after = z ? z.pos : null; continue; } for (const h of e.heads) if (G.heads[h]) { flatH.push([h, Object.assign({ after }, G.heads[h])]); } if (e.heads.length) after = null; }
			PITCH.measure(ctxs[m.staff], flatH.map((h) => h[1])).forEach((p, i) => pit.set(flatH[i][0], p));
			const say = (p) => p.name + (p.sure ? '' : '?');
			const notes = [], list = [], ok = CLAIM.has(m.verdict);
			// (două voci: fiecare sens al tijelor își numără timpul lui; nota întreagă ține toată măsura)
			const T = R.brain.meter ? 4 * parseDur(R.brain.meter) : 0, dur = (e) => parseDur(e.value != null ? e.value : e.duration) || 0;
			const side = (e) => (e.stem >= 0 && G.stems[e.stem] ? G.stems[e.stem].dir : e.kind === 'pauză' ? 'pauză' : 'întreagă'), sum = {};
			for (const e of evs) sum[side(e)] = (sum[side(e)] || 0) + dur(e);
			const voices = ok && T && evs.reduce((a, e) => a + dur(e), 0) > T + 1e-6 && ['sus', 'jos'].every((k) => !sum[k] || Math.abs(sum[k] - T) < 1e-6) ? {} : null;
			for (const id of m.events) {
				const e = ev.get(id), d = parseDur(e.value != null ? e.value : e.duration), rest = e.kind === 'pauză';
				const h0 = e.heads.length ? G.heads[e.heads[0]] : null;
				const ps = e.heads.filter((h) => pit.has(h)).map((h) => pit.get(h)).sort((a, b) => a.midi - b.midi);
				if (d !== 0 && e.kind !== 'nimic') list.push(Object.assign({ x: h0 ? h0.x : null, tones: ps.map(say), low: Math.max(...e.heads.map((h) => G.heads[h] ? G.heads[h].y : 0), 0), rest, dur: d > 0 ? d : null }, d > 0 ? nameOf(d, rest) : { long: rest ? 'pauză nesigură' : 'notă nesigură', short: '?' }));
				if (!(d > 0)) continue;
				const k = side(e), on = !voices ? t : k === 'întreagă' ? 0 : voices[k] || 0;
				for (const p of ps) notes.push({ on, dur: d, midi: p.midi });
				t += d;
				if (voices) voices[k] = on + d;
			}
			const sys = Math.min(m.staff, ...m.bars.filter((b) => b != null).flatMap((b) => G.barlines[b].staves));
			return { m, sys, ok, poly, notes, list, sum: t, len: voices ? T : t, box: [Math.min(x0, x1), poly[0][1], Math.max(x0, x1), poly[2][1]] };
		}).sort((a, b) => a.sys - b.sys || a.m.index - b.m.index || a.m.staff - b.m.staff);
	}
	const parseDur = (s) => { if (s == null) return NaN; const [a, b] = String(s).split('/'); return b ? +a / +b : +a; };
	const api = { measuresOf, parseDur, nameOf, yAt, CLAIM };
	if (typeof module !== 'undefined') module.exports = api; else root.MEASURES = api;
})(this);
