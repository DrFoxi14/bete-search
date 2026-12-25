/* IDSR · exportul partiturii: MusicXML 4.0 (score-partwise) și MIDI (format 1), din modelul lui score.js. Fără DOM.
   O măsură nerezolvată nu e completată în tăcere: iese ca pauză de măsură, cu textul „măsura N: necitită”; la cerere
   (proposals), prima propunere iese colorată portocaliu, cu textul „neverificat”. Tupletele, ligaturile de prelungire,
   repetițiile și voltele ies ca semne în MusicXML și ca timp cântat în MIDI (play). */
'use strict';
(function (root) {
	const node = typeof module !== 'undefined';
	const SCORE = node ? require('./score.js') : root.SCORE, DIV = SCORE.DIV;
	const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
	const TYPES = [['whole', 4], ['half', 2], ['quarter', 1], ['eighth', 0.5], ['16th', 0.25], ['32nd', 0.125], ['64th', 0.0625]];
	// (sub un tuplet, durata scrisă iese rotunjită: p note scrise țin cât q)
	const typeOf = (d, g) => { const w = g ? d * g.p / g.q : d; for (const [name, q] of TYPES) for (const [dots, f] of [[0, 1], [1, 1.5], [2, 1.75]]) if (Math.abs(q * f * DIV - w) < (g ? 0.02 * w : 1e-6)) return { name, dots }; return null; };
	const CLEF = { sol: ['G', 2], sol8: ['G', 2, -1], fa: ['F', 4], do1: ['C', 1], do2: ['C', 2], do3: ['C', 3], do4: ['C', 4] };
	const STEP = ['C', 'D', 'E', 'F', 'G', 'A', 'B'], ACC = { diez: 'sharp', bemol: 'flat', becar: 'natural', 'dublu-diez': 'double-sharp', 'dublu-bemol': 'flat-flat' };
	const ORANGE = '#E07000';

	// partidele: două portative legate prin bare doar între ele sunt un singur instrument (pianul), la fel un sistem de două
	// portative; altfel fiecare portativ e o partidă
	function partsOf(score) {
		const W = score.width, tied = score.tied || [], out = [];
		for (let k = 0, z; k < W; k = z + 1) {
			for (z = k; z < W - 1 && tied[z]; z++) {}
			if (W === 2) z = 1;
			if (z === k + 1) out.push({ staves: [k, z], name: 'Pian' }); else for (let q = k; q <= z; q++) out.push({ staves: [q], name: W === 1 ? 'Voce' : 'Partida ' + (q + 1) });
		}
		return out.map((p, i) => ({ id: 'P' + (i + 1), ...p }));
	}
	// ce lipsește ca înălțimile să fie ale foii: portativele fără cheie
	const missing = (score) => score.parts.map((p, k) => (score.systems.some((s) => s.ctx[k] && !s.ctx[k].clef) ? k : -1)).filter((k) => k >= 0);

	// măsurile în ordine, cu lungimea lor: T, ori mai puțin când toate portativele rezolvate sunt mai scurte (anacruza)
	function timeline(score, opts) {
		const out = [];
		score.systems.forEach((s, si) => s.cols.forEach((c, ci) => {
			const cells = [...Array(score.width).keys()].map((k) => {
				const m = c.cells[k];
				if (!m) return { m: null, notes: null, ctx: s.ctx[k] || null, hidden: !!s.parts && !s.parts.includes(k) }; // (portativul care tace lipsește de pe rând)
				const guess = !m.final && opts.proposals && m.options.length ? m.options[0].notes : null;
				return { m, notes: m.final || guess, guess: !!guess, ctx: m.ctx };
			});
			const full = c.T || 4 * DIV, text = c.text, ends = cells.filter((x) => x.notes).map((x) => SCORE.endOf(x.notes));
			const length = ends.length && cells.some((x) => x.m && x.m.short) ? Math.min(full, Math.max(...ends)) : full;
			out.push({ cells, text, full, length, first: ci === 0, page: s.page, sys: si, from: c.from, to: c.to, bar: c.bar, volta: c.volta });
		}));
		return out;
	}

	function musicxml(score, opts = {}) {
		const parts = partsOf(score), T = timeline(score, opts), x = [];
		x.push('<?xml version="1.0" encoding="UTF-8" standalone="no"?>', '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">', '<score-partwise version="4.0">');
		x.push(`<work><work-title>${esc(opts.title || 'Partitură')}</work-title></work>`, '<identification><encoding><software>IDSR</software></encoding></identification>', '<part-list>');
		parts.forEach((p, i) => x.push(`<score-part id="${p.id}"><part-name>${esc(p.name)}</part-name><score-instrument id="${p.id}-I1"><instrument-name>${esc(p.name)}</instrument-name></score-instrument><midi-instrument id="${p.id}-I1"><midi-channel>${i % 15 + 1 + (i % 15 >= 9)}</midi-channel><midi-program>1</midi-program></midi-instrument></score-part>`));
		x.push('</part-list>');
		for (const p of parts) {
			x.push(`<part id="${p.id}">`);
			let was = {}, number = 0;
			T.forEach((c, i) => {
				const short = c.length < c.full;
				x.push(`<measure number="${i === 0 && short ? (number = 0) : ++number}"${short ? ' implicit="yes"' : ''}>`);
				if (i && c.first) x.push(`<print ${c.page !== T[i - 1].page ? 'new-page' : 'new-system'}="yes"/>`);
				const v = c.volta, bar = (where, style, l) => x.push(`<barline location="${where}">${style ? `<bar-style>${style}</bar-style>` : ''}${l.join('')}</barline>`);
				if (c.from || (v && v.start)) bar('left', c.from ? 'heavy-light' : '', [v && v.start ? `<ending number="${v.n}" type="start"/>` : '', c.from ? '<repeat direction="forward"/>' : '']);
				const at = [], key = (c.cells[p.staves[0]].ctx || {}).fifths, time = SCORE.textOf(score, c.full, opts.triple, c.text);
				if (!i) at.push(`<divisions>${DIV}</divisions>`);
				const k = key == null ? was.key || 0 : key;
				if (k !== was.key) at.push(`<key><fifths>${k}</fifths></key>`);
				if (time !== was.time) { const [n, d] = time.split('/'); at.push(`<time><beats>${n}</beats><beat-type>${d}</beat-type></time>`); }
				if (!i && p.staves.length > 1) at.push(`<staves>${p.staves.length}</staves>`);
				const clefs = p.staves.map((s) => (c.cells[s].ctx && c.cells[s].ctx.clef) || (was.clefs || [])[p.staves.indexOf(s)] || 'sol');
				clefs.forEach((q, j) => { if (was.clefs && was.clefs[j] === q) return; const [sign, line, oct] = CLEF[q]; at.push(`<clef${p.staves.length > 1 ? ` number="${j + 1}"` : ''}><sign>${sign}</sign><line>${line}</line>${oct ? `<clef-octave-change>${oct}</clef-octave-change>` : ''}</clef>`); });
				if (at.length) x.push('<attributes>', ...at, '</attributes>');
				was = { key: k, time, clefs };
				let cursor = 0;
				const go = (t) => { if (t < cursor) x.push(`<backup><duration>${cursor - t}</duration></backup>`); else if (t > cursor) x.push(`<forward><duration>${t - cursor}</duration></forward>`); cursor = t; };
				p.staves.forEach((s, j) => {
					const { m, notes, guess, ctx } = c.cells[s], staff = p.staves.length > 1 ? `<staff>${j + 1}</staff>` : '', color = guess ? ` color="${ORANGE}"` : '';
					go(0);
					const say = c.cells[s].hidden || (!notes && !m && i && !c.first) ? '' : !notes ? `măsura ${number}: ${m ? 'necitită' : 'lipsește pe acest portativ'}` : guess ? 'neverificat' : '';
					if (say) x.push(`<direction placement="above"><direction-type><words color="${ORANGE}" font-size="8">${esc(say)}</words></direction-type>${staff}</direction>`);
					const tm = (g) => (g ? `<time-modification><actual-notes>${g.p}</actual-notes><normal-notes>${g.q}</normal-notes></time-modification>` : '');
					const tuplet = (g) => (g ? (g.start ? '<tuplet type="start" bracket="yes"/>' : '') + (g.stop ? '<tuplet type="stop"/>' : '') : ''), marks = (l) => (l ? `<notations>${l}</notations>` : '');
					const rest = (d, v, whole, g) => { const t = whole ? null : typeOf(d, g); x.push(`<note${color}><rest${whole ? ' measure="yes"' : ''}/><duration>${d}</duration><voice>${v}</voice>${t ? `<type>${t.name}</type>${'<dot/>'.repeat(t.dots)}` : ''}${tm(g)}${staff}${marks(tuplet(g))}</note>`); cursor += d; };
					if (!notes || !notes.length) { rest(c.length, 4 * j + 1, true); return; }
					const P = guess ? SCORE.pitches(notes, ctx) : m.pitch, Q = SCORE.groups(notes);
					SCORE.voices(notes).slice(0, 4).forEach((v, q) => {
						const voice = 4 * j + q + 1;
						for (const ch of v) {
							go(ch.on);
							const g = Q[ch.notes[0]];
							if (ch.rest) { rest(ch.dur, voice, ch.on === 0 && ch.dur === c.length, g); continue; }
							const t = typeOf(ch.dur, g);
							let first = true;
							for (const n of ch.notes) notes[n].heads.forEach((h, hi) => {
								const o = P[n][hi], sgn = ACC[h.sign], stop = !guess && m.tieIn.has(h), start = !guess && m.tieOut.has(h);
								x.push(`<note${color}>${first ? '' : '<chord/>'}<pitch><step>${STEP[o.step]}</step>${o.alter ? `<alter>${o.alter}</alter>` : ''}<octave>${o.oct}</octave></pitch><duration>${ch.dur}</duration>${stop ? '<tie type="stop"/>' : ''}${start ? '<tie type="start"/>' : ''}<voice>${voice}</voice>${t ? `<type>${t.name}</type>${'<dot/>'.repeat(t.dots)}` : ''}${sgn ? `<accidental>${sgn}</accidental>` : ''}${tm(g)}${ch.dur < 4 * DIV && ch.dir ? `<stem>${ch.dir === 'sus' ? 'up' : 'down'}</stem>` : ''}${staff}${marks((stop ? '<tied type="stop"/>' : '') + (start ? '<tied type="start"/>' : '') + (first ? tuplet(g) : ''))}</note>`);
								first = false;
							});
							cursor += ch.dur;
						}
					});
				});
				go(c.length);
				const style = c.bar || (i === T.length - 1 ? 'light-heavy' : '');
				if (style || c.to || (v && v.stop)) bar('right', style, [v && v.stop ? `<ending number="${v.n}" type="${v.shut ? 'stop' : 'discontinue'}"/>` : '', c.to ? '<repeat direction="backward"/>' : '']);
				x.push('</measure>');
			});
			x.push('</part>');
		}
		x.push('</score-partwise>');
		return x.join('\n') + '\n';
	}

	// partitura cântată: repetițiile și voltele desfășurate, nota ținută de o ligatură sună o singură dată. `only`: de la ce coloană
	// până la ce coloană (fără repetiții). → { list: [coloana], at: [începutul ei, în tici], notes: [{ part, on, dur, midi }], end }
	function play(score, opts = {}, only = null) {
		const T = timeline(score, opts), list = only ? T.map((_, i) => i).slice(only[0], only[1] + 1) : SCORE.order(T), at = [], notes = [], held = new Map(); // (held: partida și înălțimea → nota care se termină acum)
		let t0 = 0;
		for (const i of list) {
			const c = T[i];
			at.push(t0);
			c.cells.forEach(({ m, notes: N, guess, ctx }, part) => {
				if (!N) return;
				const P = guess ? SCORE.pitches(N, ctx) : m.pitch;
				N.map((n, j) => [n, j]).sort((a, b) => a[0].on - b[0].on).forEach(([n, j]) => {
					const seen = new Set();
					P[j].forEach((q, hi) => {
						if (seen.has(q.midi) || q.midi < 0 || q.midi > 127) return;
						seen.add(q.midi);
						const key = part + ':' + q.midi, was = held.get(key), on = t0 + n.on;
						if (!guess && m.tieIn.has(n.heads[hi]) && was && was.on + was.dur === on) { was.dur += n.dur; return; }
						const e = { part, on, dur: n.dur, midi: q.midi };
						notes.push(e); held.set(key, e);
					});
				});
			});
			t0 += c.length;
		}
		return { T, list, at, notes, end: t0 };
	}

	function midi(score, opts = {}) {
		const parts = partsOf(score), sung = play(score, opts);
		const vlq = (n) => { const b = [n & 127]; while ((n >>= 7)) b.unshift((n & 127) | 128); return b; };
		const text = (type, s) => { const b = [...new TextEncoder().encode(s)]; return [255, type, ...vlq(b.length), ...b]; };
		const track = (ev) => { // ev: [tic, ordine, octeți]
			ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
			const b = []; let t = 0;
			for (const [at, , data] of ev) { b.push(...vlq(at - t)); for (const y of data) b.push(y); t = at; }
			b.push(0, 255, 47, 0);
			const n = b.length;
			return [77, 84, 114, 107, n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255].concat(b);
		};
		const us = Math.round(6e7 / (opts.bpm || 100)), head = [[0, 0, text(3, opts.title || 'Partitură')], [0, 1, [255, 81, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255]]];
		let at = 0, time = null, key = null;
		for (const c of sung.list.map((i) => sung.T[i])) {
			const t = SCORE.textOf(score, c.full, opts.triple, c.text), k = c.cells[0].ctx ? c.cells[0].ctx.fifths : null;
			if (t !== time) { const [n, d] = t.split('/').map(Number); head.push([at, 2, [255, 88, 4, n, Math.log2(d), 24, 8]]); time = t; }
			if (k != null && k !== key) { head.push([at, 3, [255, 89, 2, k & 255, 0]]); key = k; }
			at += c.length;
		}
		const tracks = [track(head)];
		parts.forEach((p, i) => {
			const ch = i % 15 + (i % 15 >= 9), ev = [[0, 0, text(3, p.name)], [0, 1, [192 | ch, 0]]];
			for (const n of sung.notes) if (p.staves.includes(n.part)) ev.push([n.on, 3, [144 | ch, n.midi, 80]], [n.on + n.dur, 2, [128 | ch, n.midi, 0]]);
			tracks.push(track(ev));
		});
		return Uint8Array.from([77, 84, 104, 100, 0, 0, 0, 6, 0, 1, tracks.length >> 8, tracks.length & 255, DIV >> 8, DIV & 255].concat(...tracks));
	}
	const api = { musicxml, midi, play, missing, partsOf, timeline, typeOf };
	if (node) module.exports = api; else root.EXPORT = api;
})(this);
