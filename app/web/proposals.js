/* IDSR · variantele unei măsuri portocalii, pornind de la ce s-a citit direct pe foaie: aceleași semne, așezate în coloane (ce
   stă unul sub altul începe deodată), cu cel mult câteva îndoieli rezolvate altfel — o notă dublată, o grindă ori un punct
   scăpat, durata unui semn necitit — astfel încât măsura să se umple exact. Costul unei variante spune câte dintre dovezile de
   pe foaie calcă: semnul citit, locul lui față de vecini (spațierea scribului, din măsurile lui sigure), grinzile.
   Sunt doar propuneri: omul alege, nimic de aici nu devine sigur singur.
   PROPOSE.spacing(pagini) → spațierea   PROPOSE.more(G, m, spațierea, reading) → [{ cost, notes }] */
'use strict';
(function (root) {
	const DIV = 960, Q = (x) => Math.round(x * DIV), PLAIN = [4, 2, 1, 0.5, 0.25, 0.125].map(Q), WIDE = 160, KEEP = 8;
	const median = (l) => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1]; };

	// câte S lasă scribul după o coloană care ține atât: { ticuri: S }, din coloanele măsurilor citite sigur
	function spacing(measures, was = null) {
		const by = new Map(was ? Object.entries(was).map(([d, g]) => [+d, [g, g, g]]) : []);
		for (const m of measures) {
			const c = new Map();
			for (const n of m) if (n.u != null) c.set(n.on, Math.min(n.u, c.has(n.on) ? c.get(n.on) : 1e9));
			const l = [...c].sort((a, b) => a[0] - b[0]);
			for (let i = 1; i < l.length; i++) if (l[i][1] > l[i - 1][1]) { const d = l[i][0] - l[i - 1][0]; if (!by.has(d)) by.set(d, []); by.get(d).push(l[i][1] - l[i - 1][1]); }
		}
		return Object.fromEntries([...by].filter(([, l]) => l.length >= 3).map(([d, l]) => [d, median(l)]));
	}
	// cât de nepotrivit e un gol de g S după o coloană de d tici (necunoscută: din cea mai apropiată durată știută, ca rădăcina ei)
	function odd(space, d, g) {
		const k = Object.keys(space).map(Number);
		if (!k.length || g <= 0) return 0;
		const near = k.reduce((a, b) => (Math.abs(Math.log(b / d)) < Math.abs(Math.log(a / d)) ? b : a));
		return Math.max(0, Math.abs(Math.log(g / (space[near] * Math.sqrt(d / near)))) - 0.3);
	}

	// o notă care începe pe o diviziune mai mică decât a ei calcă scrierea obișnuită a timpilor (cea cu punct: după partea ei scurtă)
	function beat(on, dur) {
		const dot = !PLAIN.includes(dur) && PLAIN.includes(Math.round(dur / 1.5)), d = dot ? Math.round(dur / 1.5) : dur;
		if (!PLAIN.includes(d) || on % (DIV / 32)) return 0; // (tuplete)
		return on % Math.min(d, DIV) === 0 || (dot && (on - d / 2) % (2 * d) === 0) ? 0 : on % Math.min(d / 2, DIV) === 0 && d >= DIV ? 0.2 : 0.4;
	}
	const beats = (notes) => { const v = new Map(); for (const n of notes) { const k = n.on + ':' + n.dur; v.set(k, beat(n.on, n.dur)); } return [...v.values()].reduce((a, b) => a + b, 0); };

	// întrebările locale puse cernelii (engine2, ask.cpp): cât costă încă o trăsătură la vârful tijei, una în minus, un punct, celălalt fel
	// de cap — ieftin când cerneala de acolo o arată, scump când nu
	function asked(st, hollow) {
		if (!st || !st.ask) return null;
		const [rightRuns, rightInk, leftRuns, leftInk, paper, , dot, wide, tall, dx, dy] = st.ask, k = st.beamCount || 0, tied = (st.beams || []).length > 0;
		const runs = tied ? Math.max(rightRuns, leftRuns) : rightRuns, thick = tied ? Math.max(rightInk, leftInk) : rightInk;
		return {
			more: runs > k || (k && thick >= 1.3 * (k + 1)) ? 0.4 : 1.5, less: runs < k && thick < 1.1 * k ? 0.6 : 1.3,
			dot: dot >= 0.02 && dot <= 0.13 && Math.max(wide, tall) <= 0.5 && dx >= 0 && dx <= 1 && Math.abs(dy) <= 0.65 ? 0.4 : 1.5,
			fill: hollow ? (paper < 0.6 ? 0.9 : 2) : paper >= 0.1 ? 0.4 : 2,
		};
	}

	// ce poate fi fiecare semn citit: { d: ticuri (0 = nu e un semn de ritm), c: cost }
	function readings(G, e, all) {
		if (e.ghost) return [{ d: 0, c: 0 }, ...[DIV, DIV / 2, DIV / 4].map((d) => ({ d, c: e.cost })), { d: 1.5 * DIV, c: e.cost + 0.8 }];
		const o = new Map(), put = (d, c) => { d = Math.round(d); if (d >= 0 && !(o.get(d) <= c)) o.set(d, c); };
		const val = (v) => { const [a, b] = String(v).split('/').map(Number); return Q(b ? a / b : a); }, known = e.duration != null ? val(e.duration) : null, says = e.value != null ? val(e.value) : null;
		if (e.kind === 'pauză') {
			const sg = e.symbol != null ? G.signals[e.symbol] : null, look = sg && sg.look ? val(sg.look) : null; // (desenul ei, după exemplare)
			for (const d of PLAIN.slice(0, 5)) put(d, known === d || look === d ? 0 : says === d ? (look ? 0.7 : 0.2) : known != null ? 1.2 : look ? 1.1 : 0.8);
			// (o pauză chiar în coloana unei note: mai degrabă o bucată din ea)
			put(0, all.some((x) => x.kind !== 'pauză' && !x.ghost && Math.abs(x.u - e.u) < 0.6) ? 0.4 : known != null ? 1.6 : 0.9);
			return [...o].map(([d, c]) => ({ d, c })).concat(e.also.flatMap((g) => [DIV, DIV / 2, DIV / 4].map((d) => ({ d, c: g.cost, as: g })))); // (aceeași cerneală, citită ca notă)
		}
		const st = e.stem != null ? G.stems[e.stem] : null, hollow = e.heads.some((h) => G.heads[h] && G.heads[h].hollow);
		const base = known != null && known > 0 ? known : says > 0 ? says : null, ink = asked(st, hollow);
		if (base) {
			put(base, known != null ? 0 : 0.3);
			const dotted = !PLAIN.includes(base), flat = dotted ? Math.round(base / 1.5) : base;
			if (dotted) put(flat, 0.8); else put(flat * 1.5, ink ? ink.dot : 1.2);
			if (!hollow) for (const [d, c] of [[flat / 2, ink ? ink.more : 1.2], [flat * 2, ink ? ink.less : 1]]) if (d <= DIV && d >= DIV / 8) { put(d, c); put(d * 1.5, c + 1); }
			put(hollow ? DIV : 2 * DIV, ink ? ink.fill : 1.8); if (!hollow && ink) put(3 * DIV, ink.fill + ink.dot);
		} else for (const d of hollow ? [2 * DIV, 3 * DIV, 4 * DIV] : [DIV, DIV / 2, DIV / 4, 1.5 * DIV, DIV / 8]) put(d, 0.5 + (d === 1.5 * DIV ? 0.6 : 0));
		// (aceeași notă citită de două ori: alt semn, la cel mult un cap de ea, cu un cap pe aceeași treaptă)
		const twin = all.some((x) => x !== e && x.heads.length && Math.abs(x.u - e.u) < 1.1 && x.heads.some((a) => e.heads.some((b) => G.heads[a] && G.heads[b] && Math.abs(G.heads[a].pos - G.heads[b].pos) <= 0.5)));
		// (o notă scurtă chiar dinaintea alteia, pe treapta ei: poate alterația acesteia)
		const mark = e.heads.length === 1 && G.heads[e.heads[0]] && all.some((x) => x.u > e.u + 0.8 && x.u - e.u < 3 && x.heads.some((b) => G.heads[b] && Math.abs(G.heads[b].pos - G.heads[e.heads[0]].pos) <= 0.5));
		put(0, twin ? 0.4 : (mark ? -0.5 : 0) + 1.5 - (e.heads.every((h) => G.heads[h] && (G.heads[h].near || G.heads[h].odd)) ? 0.3 : 0) - (known == null ? 0.4 : 0) + (st && st.beamCount ? 0.2 : 0));
		// (o notă plină singură, între liniile portativului: poate o pauză)
		const lone = e.heads.length === 1 && G.heads[e.heads[0]], maybe = lone && !hollow && !(st && st.beamCount) && lone.pos >= 0.5 && lone.pos <= 3.5 ? [DIV, DIV / 2, DIV / 4].map((d) => ({ d, c: 1.3, as: { kind: 'pauză', heads: [], stem: null, u: e.u } })) : [];
		return [...o].map(([d, c]) => ({ d, c })).concat(maybe);
	}

	// notele pe care motorul le-a cântărit și nu le-a citit (o tijă cu o pată la capăt): pot umple un gol al măsurii
	function ghosts(G, m) {
		const at = (b, def) => (b == null ? def : G.barlines[b].u[m.staff]), u0 = at(m.bars[0], -1e9), u1 = at(m.bars[1], 1e9);
		return G.heads.filter((h) => h.candidate && h.staff === m.staff && h.u > u0 && h.u < u1).map((h) => ({ kind: 'notă', heads: [], stem: null, u: h.u, cost: 0.9, dir: (G.stems.find((s) => s.id === h.stems[0]) || {}).dir,
			ghost: { id: null, pos: h.pos, sign: null, after: null, x: h.x, u: h.u, near: true } }));
	}
	function more(G, m, space) {
		const T = m.T;
		const uOf = (e) => (e.heads && e.heads.length && G.heads[e.heads[0]] ? Math.min(...e.heads.map((h) => (G.heads[h] ? G.heads[h].u : 1e9))) : e.symbol != null && G.signals[e.symbol] ? G.signals[e.symbol].u : null);
		const read = m.raw.map((e) => ({ ...e, u: uOf(e) })).filter((e) => e.u != null);
		const near = T && read.length ? ghosts(G, m) : [], taken = new Set();
		for (const e of read) if (e.kind === 'pauză') { e.also = near.filter((g) => Math.abs(g.u - e.u) < 1.2); for (const g of e.also) taken.add(g); }
		const ev = [...read, ...near.filter((g) => !taken.has(g))].sort((a, b) => a.u - b.u);
		if (!T || !ev.length || ev.length > 40) return [];
		const opt = ev.map((e) => readings(G, e, ev)), group = ev.map((e) => (e.stem == null ? -1 : (G.beamGroups || []).findIndex((g) => g.includes(e.stem))));
		// (o pauză nevăzută stă mai degrabă în locul cel mai gol al măsurii)
		const bar = (k, def) => (m.bars[k] == null ? def : G.barlines[m.bars[k]].u[m.staff]), us = [bar(0, ev[0].u), ...ev.map((e) => e.u), bar(1, ev[ev.length - 1].u)], wide = Math.max(...us.slice(1).map((u, i) => u - us[i]), 1);
		const empty = (g) => 0.7 + 0.6 * (1 - Math.min(1, Math.max(0, g) / wide));
		// drumul: coloana de acum (at, u), sfârșiturile vocilor care sună, notele alese
		let L = [{ c: 0, at: 0, u: null, first: 0, ends: [], took: 0, notes: [], g: -1, gs: 0 }];
		const shut = (s) => (s.g >= 0 && s.gs % (DIV / 2) ? 0.5 : 0); // (o grupă de grinzi umple jumătăți de timp întregi)
		for (let i = 0; i < ev.length; i++) {
			const N = [], e = ev[i];
			for (const s of L) for (const x of opt[i]) {
				if (s.c + x.c > 6) continue;
				if (!x.d) { N.push({ ...s, c: s.c + x.c }); continue; }
				const place = (at, c, fresh, hole = 0) => { // (hole: o pauză pe care n-am văzut-o, înaintea ei)
					const end = at + x.d;
					if (end > T + 1) return;
					const ng = group[i], same = ng >= 0 && ng === s.g, dur = e.kind === 'pauză' ? 0 : x.d, was = hole ? [[-1, at - hole, hole, null, s.u == null ? (m.bars[0] == null ? e.u - 2 : (G.barlines[m.bars[0]].u[m.staff] + e.u) / 2) : (s.u + e.u) / 2]] : [];
					N.push({ c: c + x.c + beat(at, x.d) + (same || s.g < 0 ? 0 : shut(s)), at, u: fresh ? e.u : s.u, first: i, ends: (fresh ? s.ends.filter((q) => q > at + 1) : s.ends).concat(end), took: fresh ? 1 : s.took + 1,
						free: fresh ? s.ends.filter((q) => Math.abs(q - at) <= 1).length : s.free, holes: (s.holes || 0) + (hole ? 1 : 0), notes: s.notes.concat(was, [[i, at, x.d, x.as || null]]), g: ng >= 0 ? ng : same ? s.g : -1, gs: same ? s.gs + (fresh ? dur : 0) : ng >= 0 ? dur : 0 });
				};
				const blank = (from, c) => { if (!s.holes) for (const d of PLAIN.slice(1, 5)) if (from + d < T) place(from + d, c + empty(e.u - (s.u == null ? us[0] : s.u)) + beat(from, d), true, d); };
				if (s.u == null) { place(0, s.c, true); blank(0, s.c); continue; }
				const gap = e.u - s.u;
				if (gap < 2 && !(group[i] >= 0 && group[i] === s.g && gap > 0.9)) place(s.at, s.c + Math.max(0, gap - 1) * 2, false); // (dedesubtul celei dinainte)
				const next = Math.min(...s.ends);
				if (gap > 0.3) place(next, s.c + Math.max(0, 1.2 - gap) * 2 + 0.6 * Math.min(1.5, odd(space, next - s.at, gap)) + 0.5 * Math.max(0, s.ends.filter((q) => Math.abs(q - next) <= 1).length - 1 - (s.took - 1)), true);
				if (gap > 2.5 && s.ends.length === 1) blank(next, s.c + 0.3 * Math.min(1.5, odd(space, next - s.at + DIV / 2, gap)));
			}
			// (începuturile cu aceeași coloană și aceleași sfârșituri: cele mai ieftine câteva)
			N.sort((a, b) => a.c - b.c);
			const seen = new Map(); L = [];
			for (const s of N) { const k = s.at + '|' + [...new Set(s.ends)].sort((a, b) => a - b).join() + '|' + (s.u == null ? '' : s.u.toFixed(1)); const n = seen.get(k) || 0; if (n >= 4) continue; seen.set(k, n + 1); L.push(s); if (L.length >= WIDE) break; }
		}
		const out = [], had = new Set(), late = [];
		for (const s of L) if (s.ends.length) s.c += shut(s);
		for (const s of L) {
			// (și golul de la sfârșit poate fi o pauză nevăzută)
			const end = Math.max(...s.ends, 0), tail = T - end;
			if (s.notes.length && s.ends.length === 1 && !s.holes && PLAIN.includes(tail)) { late.push({ ...s, c: s.c + empty(us[us.length - 1] - s.u) + beat(end, tail), ends: [T], notes: s.notes.concat([[-1, end, tail, null, m.raw.length ? ev[ev.length - 1].u + 2 : null]]) }); }
		}
		for (const s of L.concat(late).sort((a, b) => a.c - b.c)) {
			if (!s.notes.length || Math.abs(Math.max(...s.ends) - T) > 1 || s.ends.some((q) => q < T - 1)) continue; // (toate vocile de la sfârșit ajung la bară)
			const as = ([i, , , x, u]) => (i < 0 ? { kind: 'pauză', heads: [], stem: null, u } : x || ev[i]);
			if (!s.notes.some((n) => as(n).kind !== 'pauză') && s.notes.length > 1) continue;
			const k = JSON.stringify(s.notes);
			if (had.has(k)) continue;
			had.add(k);
			out.push({ cost: s.c, notes: s.notes.map((n) => ({ e: as(n), on: n[1], dur: n[2] })) });
			if (out.length >= KEEP) break;
		}
		return out;
	}
	// aceeași muzică: aceleași momente, durate și trepte
	const key = (notes) => notes.map((n) => `${n.on}:${n.dur}:${n.rest ? 'p' : n.heads.map((h) => h.pos).sort((a, b) => a - b).join('+')}`).sort().join('|');
	const api = { spacing, more, key, beats };
	if (typeof module !== 'undefined') module.exports = api; else root.PROPOSE = api;
})(typeof self !== 'undefined' ? self : this);
