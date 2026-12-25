/* IDSR · desenul unei măsuri pe portativ (SVG), pentru variantele propuse și pentru corectare. Doar formă: notele, pauzele
   și alterațiile vin gata hotărâte. draw(notes, ctx, T, { pick, was, time, ties }) → șirul SVG; fiecare notă are data-n = indicele ei;
   ties = { tieIn, tieOut }, capetele legate prin ligaturi de prelungire. */
'use strict';
(function (root) {
	const node = typeof module !== 'undefined', SCORE = node ? require('./score.js') : root.SCORE, DIV = SCORE.DIV, S = 10;
	const GLYPH = { sol: ['𝄞', 30, 3.2 * S], sol8: ['𝄞', 30, 3.2 * S], fa: ['𝄢', 30, 2.6 * S], do1: ['𝄡', 30, 5.4 * S], do2: ['𝄡', 30, 4.4 * S], do3: ['𝄡', 30, 3.4 * S], do4: ['𝄡', 30, 2.4 * S] };
	const SIGN = { diez: '♯', bemol: '♭', becar: '♮', 'dublu-diez': '𝄪', 'dublu-bemol': '𝄫', necitit: '?' };
	// (durata scrisă: sub un tuplet g, p note scrise țin cât q)
	const base = (dur, g) => { const d = SCORE.written(dur, g); for (const b of [4, 2, 1, 0.5, 0.25, 0.125, 0.0625]) for (const [n, f] of [[0, 1], [1, 1.5], [2, 1.75]]) if (Math.abs(b * f * DIV - d) < (g ? 0.02 * d : 1e-6)) return { b, dots: n }; return { b: d >= 4 * DIV ? 4 : d >= 2 * DIV ? 2 : d >= DIV ? 1 : 0.5, dots: 0 }; };
	const flags = (b) => (b < 1 ? Math.round(-Math.log2(b)) : 0);

	function draw(notes, ctx, T, opts = {}) {
		// locul fiecărui moment: cu atât mai lat cu cât nota e mai lungă, dar nu proporțional
		const at = [...new Set(notes.map((n) => n.on))].sort((a, b) => a - b), X = new Map();
		let x = ctx && ctx.clef ? 40 : 14;
		if (opts.time) x += 26;
		for (let i = 0; i < at.length; i++) {
			const signed = notes.some((n) => n.on === at[i] && n.heads.some((h) => h.sign));
			x += signed ? 12 : 0; X.set(at[i], x);
			x += 22 + 12 * Math.log2(1 + 2 * ((at[i + 1] || Math.max(T || 0, SCORE.endOf(notes))) - at[i]) / DIV);
		}
		const Q = SCORE.groups(notes), of = (c) => base(c.dur, Q[c.notes[0]]);
		const W = Math.max(120, x + 6),
			// (loc pentru tije doar în partea în care pot merge)
			reach = (up) => notes.flatMap((n, i) => n.heads.map((h) => (up ? -1 : 1) * (n.dir !== (up ? 'jos' : 'sus') ? (Q[i] ? 5.4 : 4.2) : 1.3) + h.pos)).concat(Q.some(Boolean) ? [up ? -2.2 : 6.2] : []), top = Math.min(-1.6, ...reach(true)) * S, bot = Math.max(5.6, ...reach(false)) * S;
		const o = [];
		for (let l = 0; l < 5; l++) o.push(`<path d="M0 ${l * S}H${W}" class="l"/>`);
		o.push(`<path d="M0 0V${4 * S}M${W} 0V${4 * S}" class="b"/>`);
		if (ctx && ctx.clef) { const [g, fs, y] = GLYPH[ctx.clef]; o.push(`<text x="6" y="${y}" font-size="${fs}" class="m">${g}</text>`); if (ctx.clef === 'sol8') o.push(`<text x="14" y="${6.4 * S}" font-size="9">8</text>`); }
		if (opts.time) opts.time.split('/').forEach((t, i) => o.push(`<text x="${ctx && ctx.clef ? 40 : 10}" y="${(2 * i + 1.85) * S}" font-size="21" font-weight="700" text-anchor="middle">${t}</text>`));
		// grinzile: notele scurte vecine ale aceleiași voci, în același timp al măsurii
		const V = SCORE.voices(notes), beat = T && T % DIV ? 1.5 * DIV : DIV, stems = new Map(), poly = V.length > 1;
		V.forEach((v, vi) => {
			let run = [];
			const flush = () => {
				if (!run.length) return;
				const hs = run.flatMap((c) => c.notes.flatMap((i) => notes[i].heads.map((h) => h.pos))), dirs = run.map((c) => c.dir).filter(Boolean);
				const up = poly ? (dirs[0] ? dirs[0] === 'sus' : vi === 0) : dirs.length ? dirs[0] === 'sus' : hs.reduce((a, b) => a + b, 0) / hs.length > 2;
				const end = up ? Math.min(...hs) - 3.4 : Math.max(...hs) + 3.4;
				for (const c of run) stems.set(c, { up, end, beamed: run.length > 1 });
				if (run.length > 1) for (let k = 1; k <= 4; k++) {
					const y = (end + (up ? 1 : -1) * 0.75 * (k - 1)) * S, dx = up ? 0.6 * S : -0.6 * S;
					for (let i = 0; i < run.length; i++) {
						if (flags(of(run[i]).b) < k) continue;
						const nx = i + 1 < run.length && flags(of(run[i + 1]).b) >= k, pv = i > 0 && flags(of(run[i - 1]).b) >= k, a = X.get(run[i].on) + dx;
						if (nx) o.push(`<path d="M${a} ${y}H${X.get(run[i + 1].on) + dx}" class="g"/>`); else if (!pv) o.push(`<path d="M${a} ${y}h${i ? -8 : 8}" class="g"/>`);
					}
				}
				run = [];
			};
			for (const c of v) {
				if (c.rest || of(c).b >= 1) { flush(); if (!c.rest) { run = [c]; flush(); } continue; }
				const q = run[run.length - 1];
				if (q && (q.on + q.dur !== c.on || Math.floor(q.on / beat) !== Math.floor(c.on / beat))) flush();
				run.push(c);
			}
			flush();
		});
		V.forEach((v, vi) => v.forEach((c) => {
			const { b, dots } = of(c), cx = X.get(c.on), wide = notes.length === 1 && c.rest ? W / 2 : cx;
			const cls = `n${c.notes.some((i) => opts.pick === i) ? ' p' : ''}${c.notes.some((i) => opts.was && opts.was(notes[i])) ? ' d' : ''}${c.notes.some((i) => notes[i].unread) ? ' u' : ''}`;
			o.push(`<g class="${cls}" data-n="${c.notes[0]}"><rect x="${wide - 11}" y="${top}" width="22" height="${bot - top}" class="hit"/>`);
			const dot = (dx, y) => { for (let k = 0; k < dots; k++) o.push(`<circle cx="${wide + dx + 5 * k}" cy="${y}" r="1.7"/>`); };
			if (c.rest) {
				const y = poly ? (vi % 2 ? 3 : -1) * S : 0;
				if (c.dur === T || b === 4) o.push(`<rect x="${wide - 6}" y="${y + S}" width="12" height="5"/>`);
				else if (b === 2) o.push(`<rect x="${wide - 6}" y="${y + 2 * S - 5}" width="12" height="5"/>`);
				else if (b === 1) o.push(`<path d="M${wide - 3} ${y + 6}l6 8q-6 4 1 11q-7 -3 -5 6" class="q"/>`);
				else for (let k = 0; k < flags(b); k++) { const yy = y + 14 + 8 * k; o.push(`<circle cx="${wide - 4 - 2 * k}" cy="${yy}" r="2.6"/><path d="M${wide - 4 - 2 * k} ${yy + 2}q5 1 8 -3${k ? '' : `l-6 ${16 + 8 * (flags(b) - 1)}`}" class="q"/>`); }
				if (c.dur !== T) dot(9, y + 15);
			} else {
				const hs = c.notes.flatMap((i) => notes[i].heads).slice().sort((p, q) => q.pos - p.pos), st = stems.get(c);
				hs.forEach((h, i) => {
					const y = h.pos * S, near = i && hs[i - 1].pos - h.pos <= 0.5 && !(i > 1 && hs[i - 2].pos - hs[i - 1].pos <= 0.5), hx = cx + (near ? 1.15 * S : 0);
					for (let l = -1; l >= h.pos; l--) o.push(`<path d="M${cx - 9} ${l * S}h18" class="l"/>`);
					for (let l = 5; l <= h.pos; l++) o.push(`<path d="M${cx - 9} ${l * S}h18" class="l"/>`);
					o.push(`<ellipse cx="${hx}" cy="${y}" rx="${b === 4 ? 7 : 6}" ry="4.3" transform="rotate(${b === 4 ? 0 : -20} ${hx} ${y})" class="${b >= 2 ? 'o' : 'f'}"/>`);
					if (h.sign) o.push(`<text x="${cx - 10}" y="${y + 5}" font-size="16" text-anchor="end" class="m">${SIGN[h.sign] || ''}</text>`);
					dot(near ? 21 : 10, h.pos % 1 ? y : y - 4);
				});
				if (b < 4 && st && hs.length) {
					const sx = cx + (st.up ? 0.57 : -0.57) * S, from = (st.up ? hs[0].pos : hs[hs.length - 1].pos) * S, y = st.end * S;
					o.push(`<path d="M${sx} ${from}V${y}" class="s"/>`);
					if (!st.beamed) for (let k = 0; k < flags(b); k++) { const yy = y + (st.up ? 7 : -7) * k, d = st.up ? 1 : -1; o.push(`<path d="M${sx} ${yy}q1 ${6 * d} 6 ${9 * d}q3 ${4 * d} 0 ${10 * d}" class="q"/>`); }
				}
			}
			o.push('</g>');
		}));
		// cifra tupletului, deasupra ori dedesubtul grupei, de partea tijelor
		V.forEach((v) => { let from = null; v.forEach((c) => {
			const g = Q[c.notes[0]];
			if (!g) return;
			if (g.start) from = c;
			if (!g.stop || !from) return;
			const l = v.slice(v.indexOf(from), v.indexOf(c) + 1), a = X.get(from.on) - 5, z = X.get(c.on) + 5, st = l.map((q) => stems.get(q)).find(Boolean), up = st ? st.up : true, hs = l.flatMap((q) => q.notes.flatMap((i) => notes[i].heads.map((h) => h.pos)));
			const y = (up ? Math.min(0, ...hs.map((p) => p - 3.4)) - 0.7 : Math.max(4, ...hs.map((p) => p + 3.4)) + 0.7) * S, m = (a + z) / 2, k = up ? 5 : -5;
			o.push(`<path d="M${a} ${y + k}V${y}H${m - 7}M${m + 7} ${y}H${z}V${y + k}" class="l"/><text x="${m}" y="${y + 4.5}" font-size="13" font-style="italic" font-weight="700" text-anchor="middle">${g.p}</text>`);
		}); });
		// ligaturile de prelungire: între capetele legate din măsură, ori până la marginea ei
		if (opts.ties) notes.forEach((n) => n.heads.forEach((h) => {
			const y = h.pos * S + 6, arc = (a, z) => o.push(`<path d="M${a} ${y}Q${(a + z) / 2} ${y + 7} ${z} ${y}" class="q" style="stroke-width:1.4"/>`), x0 = X.get(n.on);
			if (opts.ties.tieOut.has(h)) arc(x0 + 5, X.has(n.on + n.dur) ? X.get(n.on + n.dur) - 5 : W - 1);
			if (opts.ties.tieIn.has(h) && !notes.some((q) => q.on + q.dur === n.on && q.heads.some((z) => z.pos === h.pos && opts.ties.tieOut.has(z)))) arc(Math.max(1, x0 - 24), x0 - 5);
		}));
		return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 ${top} ${W + 4} ${bot - top}" class="nt" style="max-width:${1.6 * W}px" role="img">${o.join('')}</svg>`;
	}
	const NAME = { 4: 'întreagă', 2: 'doime', 1: 'pătrime', 0.5: 'optime', 0.25: 'șaisprezecime', 0.125: 'treizecișidoime', 0.0625: 'șaizecișipătrime' };
	const nameOf = (n, T, g) => { if (n.rest && n.dur === T) return 'pauză toată măsura'; const { b, dots } = base(n.dur, g); return (n.rest ? 'pauză de ' : '') + NAME[b] + (dots ? ' cu punct' : '') + (!g ? '' : g.p === 3 ? ' de triolet' : ` (${g.p} în loc de ${g.q})`); };
	const api = { draw, nameOf, base };
	if (node) module.exports = api; else root.NOTATION = api;
})(this);
