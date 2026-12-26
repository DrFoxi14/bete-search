/* IDSR · partitura utilizatorului, cap-coadă: PDF cu oricâte pagini / scanuri / poze → fiecare pagină citită de motor, fără
   nimic spus dinainte → măsurile sigure (VERDE), cele cu ritmul dovedit și o înălțime nesigură (ALBASTRU) și cele de
   rezolvat (PORTOCALIU) → un click pe o variantă (sau corectarea notelor) → MusicXML / MIDI.
   Documentul e fișierul `.idsr` (document.js): citirea îl face, fiecare corectură îl schimbă, el se salvează și se deschide de pe
   disc (backend.js), iar MusicXML și MIDI se scriu din el. Modelul e în score.js, desenul variantelor în notation.js, exportul în
   export.js, salvarea automată în projects.js; aici e doar pagina.
   Paginile de test MUSCIMA: ?pagina=W-27. */
'use strict';
(function () {
	const $ = (s) => document.querySelector(s), { yAt } = MEASURES, DIV = SCORE.DIV;
	const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
	const fresh = () => ({ title: '', pages: [], cur: 0, meter: null, per: 0, facts: { parts: [], staves: {}, rows: {} }, edits: {}, files: [], base: null, scribe: null, learned: {} });
	const store = PROJECTS.projects(PROJECTS.browserStore()), st = { doc: fresh(), score: null, sel: null, draft: null, zoom: 0, img: null, resid: null, undo: [], redo: [], job: 0, disk: null, playing: null };
	const cv = $('#cv'), ctx = cv.getContext('2d'), wrap = $('#wrap');
	const COLOR = { dovedit: '#16a34a', verificat: '#16a34a', inaltime: '#0891b2', deschis: '#f59e0b' };
	const CLEFS = { sol: 'Sol 𝄞', fa: 'Fa 𝄢', do3: 'Do pe linia 3 (alto)', do4: 'Do pe linia 4 (tenor)', do2: 'Do pe linia 2 (mezzosopran)', do1: 'Do pe linia 1 (sopran)', sol8: 'Sol cu 8 jos (tenor)' };
	const keyName = (k) => (k === 0 ? 'fără semne' : k > 0 ? `${k} ♯` : `${-k} ♭`);
	const page = () => st.doc.pages[st.doc.cur];

	// --- starea partiturii ---
	const solved = (m) => m.status === 'dovedit' || m.status === 'verificat';
	function rebuild() {
		const d = st.doc;
		st.score = DOC.buildScore(d);
		st.triple = SCORE.threeOrSix(d, st.score);
		paint();
	}
	// documentul scris: `.idsr`, din ce e pe ecran. Se verifică întâi cu cititorul strict al formatului (idsr-decoder.js); un document
	// care n-ar trece nu ajunge nicăieri
	const written = () => { const w = DOC.write(st.doc, st.score); DOC.check(w); return w; };
	// salvarea automată, după fiecare schimbare; fișierul de pe disc îl scrie omul (⌘S)
	const stats = () => { const c = count(st.score.measures); return { ok: c.ok, n: c.n, read: st.doc.pages.filter((p) => p.state === 'gata' || p.state === 'gol').length }; };
	let warned = false;
	const trouble = (e) => { if (!warned) toast('Salvarea automată nu merge (' + ((e && e.message) || e) + '). Salvează partitura într-un fișier.'); warned = true; paintSaved(); };
	function save(changed = true) {
		if (!st.doc.pages.length || st.doc.pages[0].test) return;
		if (changed) { st.disk = { ...(st.disk || {}), dirty: true }; }
		let w;
		try { w = written(); } catch (e) { return trouble(e); }
		store.save(st.doc, w, { stats: stats(), disk: st.disk }).then(() => { warned = false; paintSaved(); }, trouble); paintSaved();
	}
	const onDisk = () => !!(st.disk && st.disk.name), fileName = (ext) => (st.doc.title.replace(/[^\p{L}\p{N} ._-]+/gu, '_') || 'partitura') + ext;
	function paintSaved() {
		const open = st.doc.pages.length > 0 && !st.doc.pages[0].test;
		$('#saved').textContent = !open ? '' : store.error() ? 'salvarea automată nu merge' : !onDisk() ? 'nesalvată într-un fișier' : st.disk.dirty ? st.disk.name + ' · modificată' : st.disk.name + ' · salvată';
		$('#save').disabled = !open || (onDisk() && !st.disk.dirty);
		BACKEND.tell({ title: open ? st.doc.title : '', path: (st.disk && st.disk.path) || null, dirty: open && !(onDisk() && !st.disk.dirty), open });
	}
	// salvarea în fișierul .idsr: în cel deschis, ori într-unul nou (as). Întoarce true dacă s-a scris
	async function saveFile(as = false) {
		if (!st.doc.pages.length || st.doc.pages[0].test) return false;
		const job = st.job;
		try {
			const w = written(), b = DOC.bytes(w), text = snap();
			DOC.read(b); // (fișierul întreg, așa cum îl va citi la deschidere)
			const at = await BACKEND.save(as || !onDisk() ? fileName('.idsr') : st.disk.name, b, as || !onDisk() ? null : st.disk);
			if (!at || job !== st.job) return !!at;
			st.disk = { ...at, dirty: snap() !== text };
			save(false);
			return true;
		} catch (e) { toast('Nu am putut salva fișierul: ' + e.message); return false; }
	}
	const snap = () => JSON.stringify({ meter: st.doc.meter, per: st.doc.per, facts: st.doc.facts, edits: st.doc.edits, learned: st.doc.learned || {}, scribe: st.doc.scribe || null });
	function change(fn) {
		const d = st.doc, said = () => JSON.stringify([d.facts, d.per, d.meter]), was = said(), had = Object.keys(d.edits);
		st.undo.push({ s: snap(), sel: st.sel }); st.redo = []; fn(d);
		// (altă cheie ori o hotărâre retrasă: ce s-a învățat pe baza lor se învață din nou)
		if (said() !== was || had.some((k) => !d.edits[k])) d.learned = {};
		rebuild(); save(); adapt();
	}
	// --- scrisul: ce e sigur ori hotărât de om învață profilul scribului; paginile se recitesc cu el, iar măsurile încă nerezolvate
	// primesc ce iese acum sigur sau variante mai bune (scribe.js). Nimic din ce e deja sigur ori hotărât nu se schimbă
	let teaching = null, again = false;
	const used = new WeakMap(); // (pagina → profilul și partitura cu care a fost recitită)
	async function pixels(p) {
		const blob = new Blob([p.image], { type: p.imageType }), g = pose(flatten(await decode(blob)), 0, 0);
		return g.W === p.R.width && g.H === p.R.height ? g : null;
	}
	function adapt() {
		again = true;
		if (!teaching) teaching = (async () => { try { while (again) { again = false; await teach(); } } catch (e) { toast('Învățarea scrisului a eșuat: ' + e.message); } finally { teaching = null; paintHand(); } })();
		return teaching;
	}
	async function teach() {
		const job = st.job, d = st.doc, live = () => job === st.job && !again;
		if (!d.pages.length || d.pages[0].test || d.pages.some((p) => p.state === 'asteapta' || p.state === 'citesc')) return;
		const P = SCRIBE.gather(d, st.score), ask = SCRIBE.ask(P), key = JSON.stringify([ask, d.meter]);
		let green = 0, better = 0;
		for (const [k, p] of d.pages.entries()) {
			if (p.state !== 'gata' || !p.image || !SCRIBE.worth(d, st.score, k) || !st.score.measures.some((m) => m.page === k && !solved(m)) || used.get(p) === key) continue;
			paintHand(true);
			const g = await pixels(p);
			if (!live()) return;
			if (!g) continue;
			const R = await BACKEND.read(g.W, g.H, g.v, d.meter, ask);
			if (R.brain && p.carry && !d.meter) R.brain = await BACKEND.judge(R.relations, null, p.carry);
			if (!live()) return;
			used.set(p, key);
			const was = st.score, got = SCRIBE.learn({ ...d, scribe: P }, was, k, R);
			if (!Object.keys(got).length) continue;
			d.scribe = P; d.learned = { ...(d.learned || {}), ...got };
			const draft = st.draft; rebuild(); st.draft = draft; save();
			for (const m of st.score.measures) if (m.page === k) { const o = was.byId.get(m.id); if (o && solved(m) && !solved(o)) green++; else if (o && !solved(m) && got[m.id]) better++; }
		}
		if (!d.scribe || !SCRIBE.same(d.scribe, P)) { d.scribe = P; rebuild(); save(); }
		if (green) toast(`Am învățat din scrisul tău: ${green === 1 ? 'încă o măsură e sigură' : 'încă ' + green + ' măsuri sunt sigure'}.`);
		else if (better && st.score.measures.some((m) => m.by)) toast('Am recitit măsurile rămase cu scrisul tău. Variantele lor sunt la zi.');
	}
	async function paintHand(busy) {
		const d = st.doc, P = d.scribe || d.base, n = P ? SCRIBE.sum(P) : {}, l = Object.entries(n).sort((a, b) => b[1] - a[1]);
		$('#hand summary').textContent = busy ? 'Învăț scrisul…' : 'Scrisul';
		$('#handT').textContent = l.length ? 'Știu cum scrie mâna aceasta: ' + l.map(([k, c]) => `${c} ${k}`).join(', ') + '.' + (d.base ? ` Pornit de la profilul „${d.base.name || 'fără nume'}”.` : '') : 'Scrisul se învață din măsurile sigure și din corecturile tale.';
		if (document.activeElement !== $('#handN')) $('#handN').value = (P && P.name) || (d.base && d.base.name) || '';
		$('#handKeep').disabled = $('#handOut').disabled = !l.length; $('#handOff').hidden = !d.base;
		let all = [];
		try { all = await store.scribes(); } catch (e) { /* salvarea automată nu merge: rămân fișierele */ }
		$('#handL').hidden = !all.length;
		$('#handS').innerHTML = '<option value="">alege…</option>' + all.map((x) => `<option${d.base && d.base.name === x.name ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
	}
	function useHand(P) { st.doc.base = P; st.doc.learned = {}; st.doc.scribe = null; rebuild(); save(); paintHand(); return adapt(); }
	const named = () => { const P = st.doc.scribe || st.doc.base, name = $('#handN').value.trim(); if (!P) return null; if (!name) { toast('Scrie întâi al cui e scrisul.'); $('#handN').focus(); return null; } if (st.doc.scribe && st.doc.scribe.name !== name) { st.doc.scribe = { ...st.doc.scribe, name }; save(); } return { ...P, name }; };
	function travel(from, to) {
		if (!from.length) return;
		const meter = st.doc.meter, { s, sel } = from.pop();
		to.push({ s: snap(), sel });
		Object.assign(st.doc, JSON.parse(s));
		st.draft = null;
		rebuild(); save();
		if (sel && st.score.byId.get(sel)) select(sel); // (înapoi la măsura la care s-a făcut schimbarea)
		if (st.doc.meter !== meter) reread(); else adapt();
	}
	// (în editor, Înapoi și Înainte merg pas cu pas prin corectura începută; dincolo de primul pas, editorul se închide)
	const draftOf = (D) => JSON.stringify({ V: D.V, v: D.v, i: D.i, h: D.h || 0, short: D.short });
	function wander(back) {
		const D = st.draft;
		if (!D) return back ? travel(st.undo, st.redo) : travel(st.redo, st.undo);
		const [from, to] = back ? [D.log, D.ahead] : [D.ahead, D.log];
		if (from.length) { to.push(draftOf(D)); Object.assign(D, JSON.parse(from.pop())); } else if (back) st.draft = null;
		paintSide();
	}
	const count = (l) => { const c = { ok: 0, half: 0, open: 0, n: l.length }; for (const m of l) c[solved(m) ? 'ok' : m.status === 'inaltime' ? 'half' : 'open']++; return c; };

	// --- desenul paginii ---
	function drawSigns(o) {
		for (const b of o.beams) { ctx.strokeStyle = '#ea580c'; ctx.lineWidth = Math.max(2, b.t); ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(b.a[0], b.a[1]); ctx.lineTo(b.b[0], b.b[1]); ctx.stroke(); ctx.lineCap = 'round'; }
		for (const s of o.stems) { ctx.strokeStyle = '#059669'; ctx.lineWidth = Math.max(2, s.w); ctx.beginPath(); ctx.moveTo(s.a[0], s.a[1]); ctx.lineTo(s.b[0], s.b[1]); ctx.stroke(); }
		for (const h of o.heads) {
			ctx.beginPath(); ctx.ellipse(h.x, h.y, Math.max(1, h.a + (h.hollow ? h.ring / 2 : 0)), Math.max(1, h.b + (h.hollow ? h.ring / 2 : 0)), h.ang, 0, 2 * Math.PI);
			if (h.hollow) { ctx.strokeStyle = '#0891b2'; ctx.lineWidth = Math.max(2, h.ring); ctx.stroke(); }
			else { ctx.fillStyle = h.stem >= 0 ? '#059669' : '#0d9488'; ctx.fill(); }
		}
	}
	function draw() {
		const p = page(), R = p && p.R, view = document.querySelector('[name=view]:checked').value;
		if (!st.img) { cv.width = cv.height = 1; return; }
		cv.width = R ? R.width : st.img.width; cv.height = R ? R.height : st.img.height;
		ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
		if (view !== 'read') { ctx.globalAlpha = view === 'both' ? 0.55 : 1; ctx.drawImage(st.img, 0, 0); ctx.globalAlpha = 1; }
		if (!R || view === 'orig') return applyZoom();
		ctx.lineCap = 'round'; ctx.globalAlpha = 0.6;
		if (view === 'read') for (const s of R.staves) for (const L of s.lines) { ctx.strokeStyle = '#64748b'; ctx.lineWidth = Math.max(1, L.th); ctx.beginPath(); L.pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke(); }
		for (const b of R.bars) { ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = Math.max(2, b.w); ctx.beginPath(); ctx.moveTo(b.a[0], b.a[1]); ctx.lineTo(b.b[0], b.b[1]); ctx.stroke(); }
		drawSigns(R);
		ctx.globalAlpha = 1;
		if ($('#lRes').checked) { st.resid = st.resid || residualCanvas(R); ctx.drawImage(st.resid, 0, 0); }
		const mine = st.score.measures.filter((m) => m.page === st.doc.cur), S = R.calib.S;
		if ($('#lMeas').checked) for (const m of mine) {
			const on = m.id === st.sel, plays = st.playing && st.playing.includes(m.id);
			ctx.beginPath(); m.poly.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath();
			ctx.fillStyle = plays ? 'rgba(250,204,21,0.4)' : COLOR[m.status] + (m.status === 'deschis' ? '38' : '22'); ctx.fill();
			ctx.strokeStyle = COLOR[m.status]; ctx.lineWidth = Math.max(1, S / (on ? 3.5 : 12)); ctx.stroke();
			if (m.status === 'verificat') { ctx.fillStyle = COLOR.verificat; ctx.font = `700 ${1.3 * S}px sans-serif`; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText('✓', m.poly[1][0] - 0.2 * S, m.poly[1][1]); }
		}
		for (const m of mine) {
			const notes = m.final || (m.options[0] && m.options[0].notes);
			if (!notes || !($('#lDur').checked || $('#lName').checked)) continue;
			const P = m.pitch || SCORE.pitches(notes, m.ctx), Q = SCORE.groups(notes), sf = R.staves[m.staff];
			ctx.fillStyle = m.final ? '#14532d' : '#b45309'; ctx.font = `600 ${Math.max(9, 0.95 * S)}px -apple-system, sans-serif`; ctx.textAlign = 'center';
			notes.forEach((n, i) => {
				if (n.rest || !n.heads.length || n.heads[0].x == null) return;
				const x = n.heads[0].x;
				if ($('#lDur').checked) { ctx.textBaseline = 'bottom'; const { b, dots } = NOTATION.base(n.dur, Q[i]); ctx.fillText((b === 4 ? '1' : '1/' + 4 / b) + '·'.repeat(dots) + (Q[i] ? ` (${Q[i].p})` : ''), x, yAt(sf.lines[0].pts, x) - 0.6 * S); }
				if ($('#lName').checked && m.ctx.clef) { ctx.textBaseline = 'top'; P[i].forEach((q, k) => ctx.fillText(q.name + (q.sure ? '' : '?'), x, yAt(sf.lines[4].pts, x) + (1 + 1.1 * k) * S)); }
			});
		}
		applyZoom();
	}
	function residualCanvas(R) {
		const c = document.createElement('canvas');
		c.width = R.width; c.height = R.height;
		const g = c.getContext('2d'), id = g.createImageData(R.width, R.height), d = id.data, r = R.residual.runs;
		// semnele citite; cheia și armura doar dacă portativul le are pe amândouă citite, alterația doar dacă i s-a recunoscut forma
		const G = R.relations || {}, doubt = (R.heads || []).filter((h, i) => ((G.heads || [])[i] || {}).sign === 'necitit');
		const known = (u) => /^(punct|steag|pauză)/.test(u.class || '')
			|| (u.class === 'preambul' && (u.staves || []).some((k) => G.staves[k].clef && G.staves[k].fifths != null) && u.box[0] >= R.staves[u.staves[0]].x0)
			|| (u.class === 'alterație' && !doubt.some((h) => h.x > u.box[0] && h.x - u.box[2] < 2 * R.calib.S && h.y > u.box[1] && h.y < u.box[3]));
		// (pauzele, punctele și steagurile sunt cerneală nedesenată de motor, dar citită ca ritm: altă culoare decât necititul)
		const rhythm = ((R.relations && R.relations.unexplained) || []).filter((u) => u.box && known(u)).map((u) => u.box);
		for (let i = 0; i < r.length; i += 3) for (let x = r[i + 1]; x <= r[i + 2]; x++) { const o = 4 * (r[i] * R.width + x); d[o] = 224; d[o + 3] = 255; }
		for (const [x0, y0, x1, y1] of rhythm) for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(R.height - 1, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(R.width - 1, x1); x++) { const o = 4 * (y * R.width + x); if (d[o + 3]) { d[o] = 192; d[o + 1] = 38; d[o + 2] = 211; } }
		g.putImageData(id, 0, 0);
		return c;
	}
	const fitZoom = () => Math.min((wrap.clientWidth - 2) / cv.width, 4);
	function applyZoom() { if (!st.zoom) st.zoom = fitZoom(); cv.style.width = Math.round(cv.width * st.zoom) + 'px'; cv.style.height = Math.round(cv.height * st.zoom) + 'px'; }
	function zoomBy(k) {
		const cx = (wrap.scrollLeft + wrap.clientWidth / 2) / st.zoom, cy = (wrap.scrollTop + wrap.clientHeight / 2) / st.zoom;
		st.zoom = Math.max(0.05, Math.min(16, st.zoom * k)); applyZoom();
		wrap.scrollLeft = cx * st.zoom - wrap.clientWidth / 2; wrap.scrollTop = cy * st.zoom - wrap.clientHeight / 2;
	}
	const busy = (t) => { $('#busy').hidden = !t; $('#busy').textContent = t || ''; };
	let toastT = 0;
	const toast = (t) => { $('#toast').textContent = t; $('#toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('#toast').hidden = true; }, 6000); };

	// --- bara de sus: progresul, paginile, ce scrie la începutul rândurilor ---
	const STATE = { asteapta: 'așteaptă', citesc: 'se citește…', gol: 'fără note', eroare: 'eroare' };
	function paint() {
		const d = st.doc, s = st.score, c = count(s.measures), read = d.pages.filter((p) => !['asteapta', 'citesc'].includes(p.state)).length, all = d.pages.length;
		$('#drop').hidden = all > 0 && !st.home; $('#acts').hidden = !all || !!st.home; $('#home').hidden = !all; $('#home').textContent = st.home ? 'Înapoi la partitură' : 'Partiturile mele'; paintSaved();
		$('#title').textContent = d.title; $('#title').title = d.title;
		const p = page();
		$('#stats').innerHTML = !all ? '' : (read < all ? `citite ${read} din ${all} pagini · ` : '') + (c.n ? `<i class="c-ok">${c.ok}</i> din ${c.n} măsuri sigure` + (c.half ? ` · <i class="c-half">${c.half}</i> cu înălțimea nesigură` : '') + (c.open ? ` · <i class="c-open">${c.open}</i> de rezolvat` : '') : p && p.state === 'gol' ? 'N-am găsit niciun portativ pe pagină. Dacă e culcată: Vedere → rotește.' : p && p.state === 'eroare' ? esc(p.error) : '');
		$('#bar').hidden = read === all; $('#bar i').style.width = 100 * read / Math.max(1, all) + '%';
		$('#pages').hidden = all < 2 || !!st.home;
		$('#pages').innerHTML = d.pages.map((q, i) => { const k = count(s.measures.filter((m) => m.page === i)); return `<button data-p="${i}" aria-current="${i === d.cur}">${i + 1}<small>${q.state === 'gata' ? (k.open + k.half ? `${k.ok}/${k.n} sigure` : `<span class="c-ok">${k.n} ✓</span>`) : STATE[q.state]}</small></button>`; }).join('');
		$('#undo').disabled = !st.undo.length; $('#redo').disabled = !st.redo.length;
		$('#next').disabled = !(c.open + c.half);
		paintFacts(); paintSide(); draw();
	}
	const wroteOf = (m) => { const s = st.score.systems[m.sys]; return (s && s.cols[m.col] && s.cols[m.col].text) || null; };
	function paintFacts() {
		const d = st.doc, s = st.score, el = $('#facts');
		el.hidden = !s.parts.length || !!st.home;
		if (el.hidden) return;
		const T = new Map();
		// (metrul scris pe foaie, unde s-a citit; altfel cel dedus din sume)
		const timeOf = (m) => SCORE.textOf({ meter: null }, m.T, st.triple, wroteOf(m)), wrote = d.pages.some((q) => q.R && q.R.brain && q.R.brain.written);
		for (const m of s.measures) if (m.T && (m.claim || wroteOf(m))) T.set(timeOf(m), (T.get(timeOf(m)) || 0) + 1);
		const ded = [...T].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
		// (niciun metru dedus: clasamentul paginilor, adunat)
		const sum = {}; for (const q of d.pages) for (const r of (q.R && q.R.brain && q.R.brain.rank) || []) sum[r.text] = (sum[r.text] || 0) + r.cost;
		const guess = Object.keys(sum).sort((a, b) => sum[a] - sum[b])[0];
		const need = s.parts.some((p) => (p.missing.clef && !p.said.clef) || (p.missing.key && p.said.fifths == null)) || (!d.meter && !ded.length);
		el.classList.toggle('calm', !need);
		const METERS = ['4/4', '3/4', '2/4', '2/2', '6/8', '3/8', '9/8', '12/8', '5/4', '6/4', '3/2'];
		const sel = (id, cls, l) => `<select data-f="${id}" class="${cls}">${l.map(([v, t, on]) => `<option value="${v}"${on ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
		let h = `<strong>${need ? 'Spune-mi ce scrie la începutul rândurilor:' : 'La începutul rândurilor:'}</strong>`;
		h += `<label>metrul ${sel('meter', !d.meter && !ded.length ? 'need' : '', [['', ded.length ? (wrote ? 'citit: ' : 'dedus: ') + ded.slice(0, 3).join(', ') : 'nededus', !d.meter], ...METERS.map((m) => [m, m, d.meter === m])])}</label>`;
		if (!d.meter && !ded.length && guess) h += `<button data-m="${guess === '3/4' ? st.triple : guess}">cel mai probabil ${guess}: confirmă</button>`;
		// cheile: câte o alegere pe portativ; armura: una pentru toate, sau câte una (instrumente transpozitorii)
		const some = (q, p) => (q === p.rows ? 'necitită' : `necitită pe ${q} din ${p.rows}`), noC = (p) => p.missing.clef && !p.said.clef, noK = (p) => p.missing.key && p.said.fifths == null;
		const KEYS = [0, 1, 2, 3, 4, 5, 6, 7, -1, -2, -3, -4, -5, -6, -7], keyOf = (id, p, on) => sel(id, on ? 'need' : '', [['', on ? some(p.missing.key, p) : p.keys.length ? 'citită: ' + p.keys.map(keyName).join(', ') : 'aleasă', p.said.fifths == null], ...KEYS.map((v) => [v, keyName(v), p.said.fifths === v])]);
		h += `<span class="row">${s.width > 1 ? 'cheile' : 'cheia'} ${s.parts.map((p, k) => `<label title="portativul ${k + 1}">${s.width > 1 ? k + 1 : ''}${sel('clef:' + k, noC(p) ? 'need' : '', [['', noC(p) ? some(p.missing.clef, p) : p.clefs.map((c) => CLEFS[c].split(' ')[0]).join(', '), !p.said.clef], ...Object.entries(CLEFS).map(([v, t]) => [v, t, p.said.clef === v])])}</label>`).join('')}</span>`;
		const split = st.split || new Set(s.parts.map((p) => p.said.fifths)).size > 1;
		if (split) h += `<span class="row">armurile ${s.parts.map((p, k) => `<label title="portativul ${k + 1}">${k + 1}${keyOf('key:' + k, p, noK(p))}</label>`).join('')}</span>`;
		else { const w = s.parts.reduce((a, p) => (p.missing.key / p.rows > a.missing.key / a.rows ? p : a)); h += `<label>armura ${keyOf('key:*', { ...w, keys: [...new Set(s.parts.flatMap((p) => p.keys))] }, s.parts.some(noK))}</label>${s.width > 1 ? '<button data-split="1">diferă între portative</button>' : ''}`; }
		h += `<label>portative legate ${sel('per', '', [[0, `citite: ${s.width}`, !d.per], ...[1, 2, 3, 4, 5, 6, 7, 8].map((v) => [v, v === 2 ? '2 (pian)' : v, d.per === v])])}</label>`;
		if (!need && !st.openFacts) h = `<span>${esc([(d.meter || ded.slice(0, 3).join(', ')), s.parts.map((p) => (p.said.clef ? CLEFS[p.said.clef] : p.clefs.map((c) => CLEFS[c].split(' ')[0]).join('/')).replace(/ [𝄞𝄢].*| \(.*/u, '')).join(' · '), [...new Set(s.parts.flatMap((p) => (p.said.fifths != null ? [p.said.fifths] : p.keys)))].map(keyName).join(', ')].join('  |  '))}</span><button data-open="1">schimbă cheile, armura, metrul</button>`;
		else if (!need) h += '<button data-open="">gata</button>';
		el.innerHTML = h;
	}
	$('#facts').addEventListener('change', (e) => {
		const [f, k] = (e.target.dataset.f || '').split(':'), v = e.target.value;
		if (f === 'meter') return setMeter(v || null);
		change((d) => {
			if (f === 'per') { d.per = +v; return; }
			const parts = d.facts.parts, set = (i, o) => { while (parts.length <= i) parts.push({}); Object.assign(parts[i], o); };
			if (f === 'clef') set(+k, { clef: v || undefined });
			if (f === 'key') for (let i = 0; i < st.score.width; i++) if (k === '*' || i === +k) set(i, { fifths: v === '' ? undefined : +v });
		});
	});
	$('#facts').addEventListener('click', (e) => { if (e.target.dataset.m) setMeter(e.target.dataset.m); if (e.target.dataset.open != null) { st.openFacts = !!e.target.dataset.open; paintFacts(); } if (e.target.dataset.split) { st.split = true; paintFacts(); } });
	function setMeter(m) { st.undo.push({ s: snap(), sel: st.sel }); st.redo = []; st.doc.meter = m; st.doc.learned = {}; rebuild(); save(); reread(); }
	// metrul de la sfârșitul unei pagini e în vigoare și pe următoarea, până la alt metru scris: paginile citite în paralel se
	// judecă din nou, în ordine, doar dacă metrul cu care intră în pagină e altul decât cel cu care au fost judecate
	let chain = Promise.resolve();
	const settle = (live) => (chain = chain.catch(() => {}).then(async () => {
		let carry = null;
		for (const p of st.doc.pages) {
			if (!live() || st.doc.meter) return;
			if (p.state === 'gol') continue;
			if (p.state !== 'gata' || !p.R.brain) { carry = null; continue; }
			if ((p.carry || null) !== carry) {
				const b = await BACKEND.judge(p.R.relations, null, carry);
				if (!live() || st.doc.meter) return;
				p.carry = carry; p.R.brain = b;
			}
			carry = p.R.brain.written ? p.R.brain.end || null : null;
		}
	}));
	// metrul spus de om: Stratul 4 judecă din nou paginile citite (cerneala nu se recitește)
	async function reread() {
		const job = ++st.rejob || (st.rejob = 1), meter = st.doc.meter;
		busy('Verific ritmul…');
		try {
			await Promise.all(st.doc.pages.map(async (p) => {
				if (p.state !== 'gata') return;
				const b = await BACKEND.judge(p.R.relations, meter, p.carry || null);
				if (st.rejob === job) p.R.brain = b;
			}));
			await settle(() => st.rejob === job);
		} catch (e) { toast('Verificarea ritmului a eșuat: ' + e.message); }
		if (st.rejob !== job) return;
		busy(''); rebuild(); save(); adapt();
	}

	// --- măsura aleasă: originalul, variantele, corectarea ---
	const where = (m) => `${st.doc.pages.length > 1 ? `pagina ${m.page + 1}, ` : ''}rândul ${m.sys + 1 - st.score.systems.findIndex((s) => s.page === m.page)}${st.score.width > 1 ? `, portativul ${m.part + 1}` : ''}, măsura ${m.col + 1}`;
	const todo = () => st.score.measures.filter((m) => !solved(m));
	const same = (a, b) => a.on === b.on && a.dur === b.dur && a.rest === b.rest && a.heads.map((h) => h.pos).join() === b.heads.map((h) => h.pos).join();
	const doubts = (m) => (m.final && m.ctx.clef ? m.final.flatMap((n, i) => n.heads.map((h, k) => ({ i, k, h, p: m.pitch[i][k] })).filter((x) => !n.rest && (x.h.sign === 'necitit' || (x.h.after != null && Math.abs(x.h.after - x.h.pos) <= 0.5)))) : []);
	async function select(id, scroll) {
		st.sel = id; st.draft = null;
		const m = id && st.score.byId.get(id);
		if (m && m.page !== st.doc.cur) await go(m.page);
		if (m && document.activeElement && document.activeElement.closest('header')) document.activeElement.blur(); // (tastele sunt ale măsurii)
		$('#side').hidden = !m;
		paintSide(); draw();
		if (m && scroll !== false) { wrap.scrollTo({ left: (m.box[0] + m.box[2]) / 2 * st.zoom - wrap.clientWidth / 2, top: (m.box[1] + m.box[3]) / 2 * st.zoom - wrap.clientHeight / 2, behavior: 'smooth' }); }
	}
	function step(dir) {
		const l = todo();
		if (!l.length) { toast('Toate măsurile citite sunt rezolvate. Poți exporta.'); return select(null); }
		const order = st.score.measures, at = st.sel ? order.findIndex((m) => m.id === st.sel) : dir > 0 ? -1 : order.length;
		const next = dir > 0 ? l.find((m) => order.indexOf(m) > at) || l[0] : [...l].reverse().find((m) => order.indexOf(m) < at) || l[l.length - 1];
		select(next.id);
	}
	function crop(m) {
		const S = m.S, x0 = Math.max(0, m.box[0] - 1.5 * S), y0 = Math.max(0, m.box[1] - 3 * S), w = m.box[2] - m.box[0] + 3 * S, h = m.box[3] - m.box[1] + 6 * S, k = Math.min(3, 800 / w);
		const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; c.className = 'orig';
		const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
		if (st.img) g.drawImage(st.img, x0, y0, w, h, 0, 0, c.width, c.height);
		return c;
	}
	const tell = (o, m) => { const P = SCORE.pitches(o.notes, m.ctx), Q = SCORE.groups(o.notes); return o.notes.map((n, i) => `${m.ctx.clef && !n.rest ? P[i].map((q) => q.name).join('+') + ' ' : ''}${NOTATION.nameOf(n, m.T, Q[i])}${m.final === o.notes && n.heads.some((x) => m.tieOut.has(x)) ? ', legată de următoarea' : ''}`).join(' · '); };
	function paintSide() {
		const el = $('#side'), m = st.sel && st.score.byId.get(st.sel);
		if (!m) { el.hidden = true; st.sel = null; return; }
		if (st.draft) return paintEdit(m);
		const time = m.T ? SCORE.textOf(st.score, m.T, st.triple, wroteOf(m)) : null, dl = doubts(m), pick = m.by && m.by.pick;
		const T = { dovedit: 'dovedită', verificat: m.by && m.by.edit ? 'corectată de tine' : 'verificată de tine', inaltime: 'ritm sigur, înălțime nesigură', deschis: 'de rezolvat' };
		let h = `<div class="row"><h2>${where(m).replace(/^./, (c) => c.toUpperCase())}</h2><span class="gap"></span><button data-a="prev" aria-label="Măsura nerezolvată dinainte">‹</button><button data-a="next" aria-label="Următoarea măsură nerezolvată">›</button><button data-a="close" aria-label="Închide">×</button></div>`;
		h += `<p><strong style="color:${COLOR[m.status] === '#f59e0b' ? '#b45309' : COLOR[m.status]}">${m.learned && m.status === 'dovedit' ? 'dovedită, cu scrisul învățat' : T[m.status]}</strong>${m.status === 'deschis' ? `: ${esc(m.why)}.` : ''}</p><div id="origBox"></div>`;
		const sys = st.score.systems[m.sys];
		if (!sys.seatSure) h += `<p>Pe rândul acesta sunt doar ${sys.staves.length} din cele ${st.score.width} portative. Care sunt?</p><div class="tools">${sys.seats.map((x, i) => `<button data-row="${i}">${x.map((k) => k + 1).join(', ')}</button>`).join('')}</div>`;
		if (!m.ctx.clefSure) h += `<p>Cheia acestui rând nu s-a citit${m.ctx.clef ? `; presupun ${CLEFS[m.ctx.clef]}, ca pe rândul dinainte` : ''}. Care e?</p><div class="tools">${Object.entries(ASKED).map(([k, c]) => `<button data-clef="${c}"><span class="key">${k.toUpperCase()}</span>${CLEFS[c].replace(/ \(.*/, '')}</button>`).join('')}</div>`;
		if (!m.ctx.keySure) { const f = m.ctx.fifths || 0, l = [f, ...[f - 1, f + 1, 0].filter((x) => x !== f && Math.abs(x) <= 7)]; h += `<p>Armura acestui rând nu s-a citit sigur. Care e?</p><div class="tools">${[...new Set(l)].map((x, i) => `<button data-fifths="${x}">${i ? '' : '<span class="key">K</span>'}${keyName(x)}</button>`).join('')}</div>`; }
		for (const x of dl) h += `<div><p>Semnul din fața notei ${x.i + 1} (${esc(x.p.name)}) nu s-a citit. Ce scrie?</p><div class="tools">${[['diez', '♯'], ['bemol', '♭'], ['becar', '♮'], ['', 'niciun semn']].map(([v, t]) => `<button data-sign="${x.i}:${x.k}:${v}">${t}</button>`).join('')}</div></div>`;
		const o = m.options, open = m.status === 'deschis' || (m.status === 'inaltime' && o.length > 1) || pick != null;
		if (open && o.length) {
			const d = o.length > 1 && o[1].cost != null ? o[1].cost - o[0].cost : null, first = o[0].notes;
			h += `<p>${o.length > 1 ? `Alege citirea care e pe foaie${d != null ? (d < 0.5 ? '. Primele două sunt aproape la fel de probabile' : '') : ''}. Cu roșu: ce diferă de prima.` : !m.raw.length ? 'E goală sau are doar o pauză? Atunci:' : 'Singura citire găsită:'}</p>`;
			o.forEach((x, i) => { h += `<div class="card${pick === i ? ' on' : ''}"><button class="pick" data-pick="${i}">${NOTATION.draw(x.notes, m.ctx, m.T, { time, was: i ? (n) => !first.some((y) => same(n, y)) : null })}<span class="key">${i + 1}</span><small>${esc(tell(x, m))}${x.short ? ` — măsură incompletă (${+(SCORE.endOf(x.notes) / DIV).toFixed(2)} pătrimi)` : ''}${x.notes.some((n) => n.unread) ? ' — un semn necitit luat drept pauză' : ''}</small></button><button class="play" data-play="${i}" aria-label="Ascultă varianta ${i + 1}">▶</button></div>`; });
		} else if (m.final) h += `<div class="card on">${NOTATION.draw(m.final, m.ctx, m.T, { time, ties: m })}<button class="play" data-play="f" aria-label="Ascultă măsura">▶</button></div><small>${esc(tell({ notes: m.final }, m))}</small>`;
		else h += '<p>N-am nicio citire care să umple măsura. Scrie-o tu mai jos.</p>';
		h += `<div class="tools"><button data-a="edit">${open ? 'Niciuna nu e bună: corectez notele' : 'Corectez notele'}</button>${m.by ? '<button data-a="reset">Renunț la alegerea mea</button>' : ''}</div>`;
		h += `<p class="hint">${open && o.length ? `<span class="key">1</span>${o.length > 1 ? `–<span class="key">${o.length}</span>` : ''} alege și trece mai departe · ` : ''}<span class="key">Tab</span> următoarea · <span class="key">spațiu</span> ascultă · <span class="key">Enter</span> corectez</p>`;
		el.innerHTML = h;
		$('#origBox').replaceWith(crop(m));
	}
	// (cheia ori armura spusă din panou ține pentru partida măsurii)
	const ASKED = { g: 'sol', f: 'fa', c: 'do3', d: 'do4' };
	const told = (m, o) => { change((q) => { for (let i = 0; i <= m.part; i++) q.facts.parts[i] = q.facts.parts[i] || {}; Object.assign(q.facts.parts[m.part], o); }); const n = st.score.byId.get(m.id); if (!n || solved(n)) step(1); };
	function choose(m, i) {
		const o = m.options[i];
		if (!o) return;
		change((d) => { d.edits[m.id] = { notes: o.notes, short: !!o.short, by: { pick: i } }; });
		const n = st.score.byId.get(m.id);
		if (solved(n)) step(1); else paintSide();
	}

	// corectarea: notele fiecărei voci stau una după alta; golurile vocii sunt pauze scrise
	function startEdit(m) {
		const src = m.final || m.stale || (m.options[0] && m.options[0].notes) || [{ on: 0, dur: m.T || 4 * DIV, rest: true, dir: null, heads: [] }];
		const V = [], Q = SCORE.groups(src);
		SCORE.voices(src).forEach((v, vi) => {
			let t = 0; const l = [];
			for (const c of v) {
				if (c.on > t) l.push(...restsFor(c.on - t));
				// (locul capului pe foaie rămâne: de el se leagă arcele citite)
				const heads = c.notes.flatMap((i) => src[i].heads.map((h) => ({ id: h.id, x: h.x, u: h.u, pos: h.pos, sign: h.sign || null, tie: h.tie != null ? h.tie : m.tieOut.has(h) ? true : undefined }))), g = Q[c.notes[0]];
				l.push({ dur: c.dur, rest: c.rest, dir: c.dir, heads, ...(g ? { tup: { p: g.p, q: g.q } } : {}) }); t = c.on + c.dur;
			}
			V.push(l);
			void vi;
		});
		st.draft = { V, v: 0, i: 0, h: 0, short: m.short, log: [], ahead: [] };
		paintSide();
	}
	const restsFor = (d) => { const out = []; if (d % (DIV / 16)) return [{ dur: d, rest: true, dir: null, heads: [] }]; for (const q of [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25, 0.125, 0.0625]) while (d >= q * DIV) { out.push({ dur: q * DIV, rest: true, dir: null, heads: [] }); d -= q * DIV; } return out; };
	const flat = (D) => D.V.flatMap((l, v) => { let t = 0; return l.map((n, i) => { const o = { on: t, dur: n.dur, rest: n.rest, unread: false, dir: n.dir || (D.V.length > 1 ? (v ? 'jos' : 'sus') : null), beam: -1, ...(n.tup ? { tup: n.tup } : {}), heads: n.rest ? [] : [...n.heads].sort((a, b) => b.pos - a.pos), v, i }; t += n.dur; return o; }); });
	// suma fiecărei voci față de metru: câte un dreptunghi pe notă, cât ține ea; golul rămas e hașurat, ce trece de bară e roșu
	const beatsOf = (x) => String(+(x / DIV).toFixed(3)).replace('.', ',');
	function sumOf(D, T, tot) {
		if (!T) return `<p>${tot.map(beatsOf).join(', ')} pătrimi (metrul nu e știut)</p>`;
		const full = Math.max(T, ...tot), pc = (x) => (100 * x / full).toFixed(3) + '%';
		return `<div class="sum" role="status">${D.V.map((l, v) => {
			let t = 0; const left = T - tot[v];
			const cells = l.map((n, i) => { const at = t; t += n.dur; return `<i class="${n.rest ? 'r' : ''}${t > T + 1 ? ' x' : ''}${v === D.v && i === D.i ? ' c' : ''}" style="left:${pc(at)};width:${pc(n.dur)}"></i>`; }).join('');
			return `<div class="${left ? (left < 0 ? 'over' : 'less') : 'full'}"><span class="track">${cells}${left > 0 ? `<i class="gap" style="left:${pc(tot[v])};width:${pc(left)}"></i>` : ''}<b style="left:${pc(T)}"></b></span><span>${D.V.length > 1 ? `vocea ${v + 1}: ` : ''}<strong>${beatsOf(tot[v])}</strong> din ${beatsOf(T)}${left > 0 ? `, mai lipsesc <strong>${beatsOf(left)}</strong>` : left < 0 ? `, prea mult cu <strong>${beatsOf(-left)}</strong>` : ' ✓ se închide'}</span></div>`;
		}).join('')}</div>`;
	}
	const closes = (D, T) => { const tot = D.V.map((l) => l.reduce((a, n) => a + n.dur, 0)), max = Math.max(...tot); return !!(T && tot.every((x) => x <= T) && (max === T || (D.short && max > 0))); };
	const KEYS = [['←→', 'nota'], ['↑↓', 'treapta'], ['⇧↑↓', 'octava'], ['W H Q E S', 'întreagă, doime, pătrime, optime, șaisprezecime'], ['.', 'punct'], ['# B N', 'diez, bemol, becar'], ['+ −', 'cap în acord'], ['[ ]', 'alt cap din acord'], ['R', 'pauză'], ['A', 'notă după'], ['⌫', 'șterge'], ['F', 'umple cu pauze'], ['T', 'triolet'], ['L', 'legată'], ['V', 'voce nouă'], ['spațiu', 'ascultă'], ['⌘Z', 'un pas înapoi'], ['Enter', 'gata, următoarea'], ['Esc', 'renunț']];
	function paintEdit(m) {
		const D = st.draft, el = $('#side'), notes = flat(D), cur = D.V[D.v][D.i], T = m.T, tot = D.V.map((l) => l.reduce((a, n) => a + n.dur, 0)), good = closes(D, T);
		const at = notes.findIndex((n) => n.v === D.v && n.i === D.i), b = cur ? NOTATION.base(cur.dur, cur.tup) : { b: 1, dots: 0 }, on = (x) => ` aria-pressed="${!!x}"`, h0 = cur && !cur.rest && cur.heads[D.h || 0];
		let h = `<div class="row"><h2>Corectez ${where(m)}</h2></div><div id="origBox"></div><div class="card edit">${NOTATION.draw(notes, m.ctx, T, { time: T ? SCORE.textOf(st.score, T, st.triple, wroteOf(m)) : null, pick: at, ties: { tieIn: new Set(), tieOut: new Set(notes.flatMap((n) => n.heads.filter((x) => x.tie))) } })}</div>`;
		h += sumOf(D, T, tot);
		h += `<div class="tools" aria-label="Durata">${[[4, '1'], [2, '1/2'], [1, '1/4'], [0.5, '1/8'], [0.25, '1/16'], [0.125, '1/32']].map(([q, t]) => `<button data-d="${q}"${on(cur && b.b === q)}>${t}</button>`).join('')}<button data-e="dot"${on(b.dots)}>punct</button><button data-e="tup"${on(cur && cur.tup)} title="trei note în timpul a două">triolet</button><button data-e="rest"${on(cur && cur.rest)}>pauză</button></div>`;
		if (cur && !cur.rest) h += `<div class="tools" aria-label="Înălțimea">${cur.heads.length > 1 ? cur.heads.map((q, i) => `<button data-h="${i}"${on((D.h || 0) === i)}>nota ${i + 1}</button>`).join('') : ''}<button data-e="up" aria-label="o treaptă mai sus">↑</button><button data-e="down" aria-label="o treaptă mai jos">↓</button>${[['diez', '♯'], ['bemol', '♭'], ['becar', '♮'], ['', 'fără']].map(([v, t]) => `<button data-s="${v}"${on((h0.sign || '') === v)}>${t}</button>`).join('')}<button data-e="chord">+ în acord</button>${cur.heads.length > 1 ? '<button data-e="unchord">− din acord</button>' : ''}</div>`;
		if (cur && !cur.rest) h += `<div class="tools"><button data-e="tie"${on(cur.heads.some((x) => x.tie))}>legată de nota următoare</button></div>`;
		h += `<div class="tools"><button data-e="left" aria-label="nota dinainte">◀</button><button data-e="right" aria-label="nota următoare">▶</button><button data-e="add">+ notă după</button><button data-e="del">șterge</button><button data-e="voice">+ voce</button><button data-e="listen">ascultă</button></div>`;
		h += `<label><input type="checkbox" data-e="short"${D.short ? ' checked' : ''}> măsura e scrisă incompletă (anacruză)</label>`;
		h += `<div class="tools"><button class="good" data-e="save"${good ? '' : ' disabled'}>Gata, așa e pe foaie</button><button data-e="cancel">Renunț</button></div>`;
		h += `<details class="keys"${st.keys === false ? '' : ' open'}><summary>Din tastatură</summary><p>${KEYS.map(([k, t]) => `<span><span class="key">${k}</span>${t}</span>`).join(' ')}</p></details>`;
		el.innerHTML = h;
		el.querySelector('.keys').addEventListener('toggle', (e) => { st.keys = e.target.open; });
		$('#origBox').replaceWith(crop(m));
	}
	const MOVES = new Set(['left', 'right', 'listen', 'cancel', 'save', 'high', 'low']);
	function edit(a, t, m) {
		const D = st.draft, l = D.V[D.v], cur = l[D.i], d = t.dataset || {}, before = MOVES.has(a) || d.h ? null : draftOf(D);
		const seth = (f) => { if (cur && !cur.rest) f(cur.heads[Math.min(D.h || 0, cur.heads.length - 1)]); };
		// (durata scrisă w a notei; sub un triolet ține w · q / p)
		const lasts = (n, w) => { n.dur = Math.round(n.tup ? w * n.tup.q / n.tup.p : w); }, whole = (x) => Math.abs(x / (DIV / 2) - Math.round(x / (DIV / 2))) < 1e-6;
		if (d.d) { if (cur) lasts(cur, +d.d * DIV * (NOTATION.base(cur.dur, cur.tup).dots ? 1.5 : 1)); }
		else if (d.h) D.h = +d.h;
		else if (d.s != null) seth((h) => { h.sign = d.s || null; });
		else if (a === 'dot') { if (cur) { const b = NOTATION.base(cur.dur, cur.tup); lasts(cur, b.b * DIV * (b.dots ? 1 : 1.5)); } }
		else if (a === 'tup') {
			if (cur && cur.tup) { // (toată grupa redevine de note obișnuite)
				let i = D.i, z = D.i; while (l[i - 1] && l[i - 1].tup) i--; while (l[z + 1] && l[z + 1].tup) z++;
				for (const n of l.slice(i, z + 1)) { const w = SCORE.written(n.dur, n.tup); delete n.tup; n.dur = w; }
			} else if (cur) { // (nota și cele de după ea, până când grupa umple un timp)
				let sum = 0;
				for (let i = D.i; l[i] && !l[i].tup && (i === D.i || !whole(sum)); i++) { const w = l[i].dur; l[i].tup = { p: 3, q: 2 }; lasts(l[i], w); sum += w * 2 / 3; }
			}
		}
		else if (a === 'tie') { if (cur && !cur.rest) { const to = !cur.heads.some((x) => x.tie); for (const x of cur.heads) x.tie = to; } }
		else if (a === 'rest') { if (cur) { cur.rest = !cur.rest; if (!cur.rest && !cur.heads.length) cur.heads = [{ pos: 2, sign: null }]; } }
		else if (a === 'up' || a === 'down' || a === 'oct+' || a === 'oct-') seth((h) => { h.pos += { up: -0.5, down: 0.5, 'oct+': -3.5, 'oct-': 3.5 }[a]; });
		else if (a === 'high' || a === 'low') { if (cur && !cur.rest) { const by = cur.heads.map((h, i) => [h.pos, i]).sort((x, y) => x[0] - y[0]).map((x) => x[1]), k = by.indexOf(D.h || 0) + (a === 'high' ? -1 : 1); if (by[k] != null) D.h = by[k]; } }
		else if (a === 'fill') { const left = m.T ? m.T - l.reduce((x, n) => x + n.dur, 0) : 0; if (left > 0) l.push(...restsFor(left)); }
		else if (a === 'chord') { if (cur && !cur.rest) { cur.heads.push({ pos: Math.min(...cur.heads.map((h) => h.pos)) - 1, sign: null }); D.h = cur.heads.length - 1; } }
		else if (a === 'unchord') { if (cur && !cur.rest && cur.heads.length > 1) { cur.heads.splice(D.h || 0, 1); D.h = 0; } }
		else if (a === 'add') { l.splice(l.length ? D.i + 1 : 0, 0, { dur: cur ? cur.dur : DIV, ...(cur && cur.tup ? { tup: cur.tup } : {}), rest: false, dir: cur ? cur.dir : null, heads: [{ pos: cur && cur.heads[0] ? cur.heads[0].pos : 2, sign: null }] }); D.i = l.length > 1 ? D.i + 1 : 0; D.h = 0; }
		else if (a === 'del') { l.splice(D.i, 1); if (!l.length && D.V.length > 1) { D.V.splice(D.v, 1); D.v = 0; } D.i = Math.max(0, Math.min(D.i, D.V[D.v].length - 1)); D.h = 0; }
		else if (a === 'voice') { D.V.push([{ dur: DIV, rest: false, dir: 'jos', heads: [{ pos: 3, sign: null }] }]); D.v = D.V.length - 1; D.i = D.h = 0; }
		else if (a === 'left' || a === 'right') { const f = flat(D), k = f.findIndex((n) => n.v === D.v && n.i === D.i) + (a === 'left' ? -1 : 1); if (f[k]) { D.v = f[k].v; D.i = f[k].i; D.h = 0; } }
		else if (a === 'short') D.short = t.checked;
		else if (a === 'listen') return play(single({ notes: flat(D), ctx: m.ctx, len: m.T, id: m.id }));
		else if (a === 'cancel') st.draft = null;
		else if (a === 'save') {
			if (!closes(D, m.T)) { const left = m.T ? m.T - Math.max(...D.V.map((q) => q.reduce((x, n) => x + n.dur, 0))) : 0; return toast(!m.T ? 'Spune-mi întâi metrul, sus.' : left > 0 ? `Mai lipsesc ${beatsOf(left)} pătrimi. F le umple cu pauze.` : 'O voce trece de bară. Scurtează o notă.'); }
			const notes = flat(D).map(({ v, i, ...n }) => n), short = D.short && SCORE.endOf(notes) < m.T;
			st.draft = null;
			change((q) => { q.edits[m.id] = { notes, short, by: { edit: true } }; });
			if (solved(st.score.byId.get(m.id))) step(1);
			return;
		}
		if (before != null && st.draft === D && before !== draftOf(D)) { D.log.push(before); D.ahead = []; }
		paintSide();
	}
	// tastele editorului → butonul lui ({ e } o acțiune, { d } o durată, { s } un semn)
	const TASTE = { ArrowLeft: { e: 'left' }, ArrowRight: { e: 'right' }, ArrowUp: { e: 'up' }, ArrowDown: { e: 'down' }, w: { d: 4 }, h: { d: 2 }, q: { d: 1 }, e: { d: 0.5 }, s: { d: 0.25 }, 1: { d: 4 }, 2: { d: 2 }, 4: { d: 1 }, 8: { d: 0.5 }, 6: { d: 0.25 }, 3: { d: 0.125 },
		'.': { e: 'dot' }, ',': { e: 'dot' }, '#': { s: 'diez' }, b: { s: 'bemol' }, n: { s: 'becar' }, '+': { e: 'chord' }, '=': { e: 'chord' }, '-': { e: 'unchord' }, '−': { e: 'unchord' }, '[': { e: 'low' }, ']': { e: 'high' }, r: { e: 'rest' }, a: { e: 'add' }, Backspace: { e: 'del' }, Delete: { e: 'del' }, f: { e: 'fill' }, t: { e: 'tup' }, l: { e: 'tie' }, v: { e: 'voice' }, ' ': { e: 'listen' }, Enter: { e: 'save' }, Escape: { e: 'cancel' } };
	const OPENS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'h', 'q', 'e', 's', '.', ',', '#', 'b', '+', '-', 'r', 'a', 'Enter']); // (cele care deschid editorul)
	function type(k, shift, m) {
		const x = TASTE[k];
		if (!x) return false;
		if (x.s) { const c = st.draft.V[st.draft.v][st.draft.i], z = c && !c.rest && c.heads[Math.min(st.draft.h || 0, c.heads.length - 1)]; edit(null, { dataset: { s: z && z.sign === x.s ? '' : x.s } }, m); } // (încă o dată: fără semn)
		else edit(shift && x.e === 'up' ? 'oct+' : shift && x.e === 'down' ? 'oct-' : x.e, { dataset: x.d ? { d: x.d } : {} }, m);
		return true;
	}
	$('#side').addEventListener('click', (e) => {
		const m = st.score.byId.get(st.sel), t = e.target.closest('button, input, g[data-n]');
		if (!t || !m) return;
		const d = t.dataset;
		if (st.draft) { if (t.tagName === 'g') { const n = flat(st.draft)[+d.n]; Object.assign(st.draft, { v: n.v, i: n.i, h: 0 }); return paintSide(); } return edit(d.e, t, m); }
		if (d.pick) return choose(m, +d.pick);
		if (d.play) return play(single({ notes: d.play === 'f' ? m.final : m.options[+d.play].notes, ctx: m.ctx, len: m.T, id: m.id }));
		if (d.row) { const y = st.score.systems[m.sys]; return change((q) => { q.facts.rows = { ...q.facts.rows, [`${y.page}:${y.staves[0]}`]: y.seats[+d.row] }; }); }
		if (d.clef) return told(m, { clef: d.clef });
		if (d.fifths != null) return told(m, { fifths: +d.fifths });
		if (d.sign != null) {
			const [i, k, v] = d.sign.split(':'), notes = JSON.parse(JSON.stringify(m.final));
			Object.assign(notes[+i].heads[+k], { sign: v || null, after: null });
			change((q) => { q.edits[m.id] = { notes, short: m.short, by: m.by || { sign: true } }; });
			if (solved(st.score.byId.get(m.id))) step(1);
			return;
		}
		if (d.a === 'prev') step(-1); else if (d.a === 'next') step(1); else if (d.a === 'close') select(null); else if (d.a === 'edit') startEdit(m); else if (d.a === 'reset') change((q) => { delete q.edits[m.id]; });
	});

	// --- redarea: o pătrime = 0,6 s. song = { notes: [{ on, dur, midi }], marks: [{ at, ids }], end }, în tici ---
	let actx = null, timers = [], voices = [];
	const single = ({ notes, ctx, len, id }) => { const P = SCORE.pitches(notes, ctx); return { notes: notes.flatMap((n, i) => P[i].map((p) => ({ on: n.on, dur: n.dur, midi: p.midi }))), marks: [{ at: 0, ids: [id] }], end: len || SCORE.endOf(notes) }; };
	async function play(song) {
		actx = actx || new (window.AudioContext || window.webkitAudioContext)();
		if (actx.state === 'suspended') await actx.resume();
		timers.forEach(clearTimeout); timers = []; voices.forEach((o) => { try { o.stop(); } catch (e) { /* s-a oprit deja */ } }); voices = [];
		const Q = 0.6 / DIV, t0 = actx.currentTime + 0.08, later = (at, f) => timers.push(setTimeout(f, (t0 + at * Q - actx.currentTime) * 1000));
		for (const n of song.notes) {
			const o = actx.createOscillator(), a = actx.createGain(), at = t0 + n.on * Q, d = Math.max(0.05, n.dur * Q * 0.92);
			o.type = 'triangle'; o.frequency.value = 440 * Math.pow(2, (n.midi - 69) / 12);
			a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(0.2, at + 0.01); a.gain.setTargetAtTime(0, at + d - 0.04, 0.02);
			o.connect(a).connect(actx.destination); o.start(at); o.stop(at + d + 0.1); voices.push(o);
		}
		for (const k of song.marks) later(k.at, () => { st.playing = k.ids; draw(); });
		later(song.end, () => { st.playing = null; draw(); });
	}
	// pagina, cu notele legate sunând o singură dată; repetițiile se cântă doar în MIDI
	function playPage() {
		const s = st.score, cols = s.systems.flatMap((y) => y.cols.map((c) => ({ page: y.page, c }))), on = cols.map((x, i) => (x.page === st.doc.cur ? i : -1)).filter((i) => i >= 0);
		if (!on.some((i) => cols[i].c.cells.some((m) => m && m.final))) return toast('Nicio măsură rezolvată pe pagină.');
		const o = EXPORT.play(s, {}, [on[0], on[on.length - 1]]);
		play({ notes: o.notes, marks: o.list.map((i, k) => ({ at: o.at[k], ids: cols[i].c.cells.filter((m) => m && m.final).map((m) => m.id) })), end: o.end });
	}

	// --- exportul ---
	// (din fișierul .idsr: ce iese în MusicXML ori MIDI e exact ce scrie în el)
	async function exportAs(kind) {
		$('#exp').open = false;
		if (st.doc.pages.some((p) => ['asteapta', 'citesc'].includes(p.state))) return toast('Mai sunt pagini de citit. Așteaptă să se termine.');
		try {
			const { doc, score: s } = DOC.read(DOC.bytes(written())), no = EXPORT.missing(s);
			if (no.length) return toast(`Fără cheie nu știu înălțimile. Spune-mi cheia ${s.width > 1 ? `pentru portativul ${no.map((k) => k + 1).join(', ')}` : ''} în bara de sus.`);
			const opts = { title: doc.title, proposals: $('#expP').checked, triple: SCORE.threeOrSix(doc, s) };
			const at = await (kind === 'xml' ? BACKEND.exportFile(fileName('.musicxml'), EXPORT.musicxml(s, opts), 'application/vnd.recordare.musicxml+xml', 'musicxml') : BACKEND.exportFile(fileName('.mid'), EXPORT.midi(s, opts), 'audio/midi', 'mid'));
			if (at && BACKEND.NATIVE) toast('Am exportat „' + at.name + '”.');
		} catch (e) { toast('Exportul nu a mers: ' + e.message); }
	}
	$('#exp').addEventListener('toggle', () => { const c = count(st.score.measures); $('#expT').textContent = c.open ? `${c.open} măsuri nerezolvate ies ca pauze, cu textul „necitită” deasupra.` : 'Toate măsurile au o citire.'; if (c.half) $('#expT').textContent += ` La ${c.half}, o înălțime e nesigură.`; });

	// --- deschiderea: fișierele → pagini, citite pe rând (întâi cea la care te uiți) ---
	async function getJSON(url, opt) { const r = await fetch(url, opt), j = await r.json(); if (!r.ok || j.ok === false) throw new Error(j.error || r.statusText); return j; }
	const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('imaginea nu s-a încărcat')); i.src = src; });
	// imaginea → gri, cu hârtia adusă la alb: luminozitatea hârtiei (percentila 90 pe dale) variază lin peste poză, deci
	// împărțirea la ea scoate umbra; o pagină scanată curat rămâne neschimbată. Cerneală deschisă pe fond închis (în cele
	// mai multe dale mediana e mai aproape de negru decât de alb) → întoarsă
	const MAX_PX = 16e6;
	const canvas = (W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d', { willReadFrequently: true })]; };
	function flatten(bmp) {
		const k = Math.min(1, Math.sqrt(MAX_PX / (bmp.width * bmp.height))), W = Math.round(bmp.width * k), H = Math.round(bmp.height * k);
		const [c, g] = canvas(W, H);
		g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, W, H);
		const id = g.getImageData(0, 0, W, H), d = id.data, v = new Uint8Array(W * H);
		for (let i = 0; i < v.length; i++) v[i] = Math.round(0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2]);
		const T = Math.max(8, Math.round(Math.max(W, H) / 50)), nx = Math.ceil(W / T), ny = Math.ceil(H / T);
		const pct = (h, n, q) => { let t = 0; for (let i = 0; i < 256; i++) { t += h[i]; if (t >= q * n) return i; } return 255; };
		const tiles = [];
		let dark = 0, contrast = 0;
		for (let ty = 0; ty < ny; ty++) for (let tx = 0; tx < nx; tx++) {
			const h = new Uint32Array(256); let n = 0;
			for (let y = ty * T; y < Math.min(H, (ty + 1) * T); y++) for (let x = tx * T; x < Math.min(W, (tx + 1) * T); x++) { h[v[y * W + x]]++; n++; }
			const lo = pct(h, n, 0.02), hi = pct(h, n, 0.98);
			if (hi - lo > 64) { contrast++; if (2 * pct(h, n, 0.5) < lo + hi) dark++; }
			tiles.push([h, n]);
		}
		const inv = 2 * dark > contrast;
		if (inv) for (let i = 0; i < v.length; i++) v[i] = 255 - v[i];
		const P = tiles.map(([h, n]) => Math.max(1, inv ? 255 - pct(h, n, 0.1) : pct(h, n, 0.9)));
		const at = (x, y) => P[Math.max(0, Math.min(ny - 1, y)) * nx + Math.max(0, Math.min(nx - 1, x))];
		for (let y = 0; y < H; y++) {
			const fy = (y + 0.5) / T - 0.5, y0 = Math.floor(fy), b = fy - y0;
			for (let x = 0; x < W; x++) {
				const fx = (x + 0.5) / T - 0.5, x0 = Math.floor(fx), a = fx - x0, o = 4 * (y * W + x);
				const p = (1 - b) * ((1 - a) * at(x0, y0) + a * at(x0 + 1, y0)) + b * ((1 - a) * at(x0, y0 + 1) + a * at(x0 + 1, y0 + 1));
				d[o] = d[o + 1] = d[o + 2] = Math.min(255, Math.round(v[y * W + x] * 255 / p));
			}
		}
		const [f, fg] = canvas(W, H);
		fg.putImageData(id, 0, 0);
		return { photo: c, flat: f };
	}
	// turn: sferturi de cerc cerute de om; tilt: unghiul portativelor măsurat de motor, în grade — pagina se îndreaptă după ele
	function pose(base, turn, tilt) {
		const a = turn * Math.PI / 2 - tilt * Math.PI / 180, ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a)), w = base.flat.width, h = base.flat.height;
		const W = Math.round(w * ca + h * sa), H = Math.round(w * sa + h * ca);
		const put = (src) => {
			const [c, g] = canvas(W, H);
			g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
			g.translate(W / 2, H / 2); g.rotate(a); g.drawImage(src, -w / 2, -h / 2);
			return [c, g];
		};
		const d = put(base.flat)[1].getImageData(0, 0, W, H).data, v = new Uint8Array(W * H);
		for (let i = 0; i < v.length; i++) v[i] = d[4 * i];
		return { canvas: put(base.photo)[0], W, H, v };
	}
	async function decode(blob) {
		// (în IDSR.app, orice poză trece prin sistem: orientarea aparatului foto și micșorarea sunt ale lui, la fel pe orice macOS)
		if (BACKEND.NATIVE && blob.type !== 'image/png') return createImageBitmap(await BACKEND.image(await blob.arrayBuffer()));
		try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
		catch (e) { return createImageBitmap(await BACKEND.image(await blob.arrayBuffer())); }
	}
	const isPdf = (f) => /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name || '');
	const isIdsr = (f) => /\.idsr$/i.test(f.name || '') || (f.data.length > 4 && String.fromCharCode(...f.data.subarray(0, 4)) === 'IDSR');
	// partitura de pe ecran se închide (salvată deja); întoarce numărul lucrării noi
	function leave() {
		for (const p of st.doc.pages) if (p.url && !p.test) URL.revokeObjectURL(p.url);
		Object.assign(st, { doc: fresh(), sel: null, draft: null, undo: [], redo: [], img: null, resid: null, zoom: 0, split: false, home: false, disk: null });
		history.replaceState(null, '', '/partitura');
		return ++st.job;
	}
	const readAll = async (job) => {
		const told = st.doc.scribe && !st.doc.pages.some((q) => q.state === 'asteapta'); // (salvată cu tot ce s-a învățat: se deschide exact așa)
		// (două pagini deodată: cât motorul citește una, următoarea se desenează)
		const work = async () => { for (;;) { if (job !== st.job) return; const c = page(), p = c && c.state === 'asteapta' ? c : st.doc.pages.find((q) => q.state === 'asteapta'); if (!p) return; await readPage(p, job); } };
		await Promise.all([work(), work()]);
		if (job === st.job && !told) await adapt();
	};
	// o partitură gata scrisă (din fișier ori din salvarea automată) ajunge pe ecran; paginile încă necitite se citesc acum
	async function show(o) {
		const job = leave();
		for (const p of o.doc.pages) if (p.image) p.url = URL.createObjectURL(new Blob([p.image], { type: p.imageType }));
		st.doc = o.doc; st.disk = o.disk;
		if (o.changed) toast(`Fișierul a fost scris de altă versiune: ${o.changed === 1 ? 'o măsură iese' : o.changed + ' măsuri ies'} acum altfel. Uită-te la ele înainte să salvezi peste el.`);
		await go(o.doc.cur);
		save(!!o.changed);
		history.replaceState(null, '', '/partitura?proiect=' + st.doc.id);
		await readAll(job);
	}
	async function openProject(id) {
		busy('Deschid partitura…');
		let o = null;
		try { o = await store.load(id); } catch (e) { toast('Nu am putut deschide partitura: ' + e.message); }
		busy('');
		if (!o || !o.doc.pages.length) { history.replaceState(null, '', '/partitura'); if (o) toast('Partitura salvată nu are nicio pagină.'); return recents(); }
		await show(o);
		await store.idle();
		if (o.old && !store.error()) store.remove(o.old).catch(trouble); // (proiectul vechi a fost scris din nou, ca .idsr)
	}
	// fișierul .idsr de pe disc. Dacă aici au rămas corecturi nesalvate în el, omul alege
	async function openIdsr(f) {
		busy('Deschid partitura…');
		try {
			const o = DOC.read(f.data), mine = f.path ? (await store.list()).filter((p) => p.disk && p.disk.path === f.path) : [];
			const kept = mine.find((p) => p.disk.dirty);
			busy('');
			if (kept && confirm(`„${f.name}” are corecturi pe care nu le-ai salvat în fișier. Le deschid pe acelea? (Altfel deschid fișierul așa cum e pe disc.)`)) return await openProject(kept.id);
			for (const p of mine) if (!p.disk.dirty) await store.remove(p.id);
			o.disk = { path: f.path || null, handle: f.handle || null, name: f.name, crc: new DataView(f.data.buffer, f.data.byteOffset).getUint32(24, true), dirty: false };
			await show(o);
		} catch (e) { busy(''); toast(`Nu am putut deschide „${f.name}”: ${e.message}`); }
	}
	// partiturile salvate, cu cea mai nouă întâi
	async function recents() {
		let l = [];
		try { l = await store.list(); } catch (e) { trouble(e); }
		const when = (t) => new Date(t).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
		$('#recent').hidden = !l.length;
		$('#recentList').innerHTML = l.map((p) => `<li><button data-open="${esc(p.id)}"><b>${esc(p.title)}</b><small>${p.n === 1 ? 'o pagină' : p.n + ' pagini'}${p.stats && p.stats.n ? ` · ${p.stats.ok} din ${p.stats.n} măsuri sigure` : ''}${p.stats && p.stats.read < p.n ? ` · ${p.n - p.stats.read} de citit` : ''}${p.disk && p.disk.name ? ` · ${esc(p.disk.name)}${p.disk.dirty ? ', cu modificări nesalvate în fișier' : ''}` : ' · nesalvată într-un fișier'} · ${when(p.saved)}</small></button><button data-del="${esc(p.id)}" aria-label="Șterge ${esc(p.title)}">×</button></li>`).join('');
	}
	async function openFiles(list) {
		if (!list.length) return;
		const files = list[0].data ? list : await BACKEND.fromBrowser(list), ready = files.find(isIdsr);
		if (ready) return openIdsr(ready);
		const job = leave();
		st.doc.title = (files[0].name || 'Partitură').replace(/\.[^.]+$/, '');
		busy('Deschid fișierul…');
		try {
			for (const [i, f] of files.entries()) {
				st.doc.files.push({ name: f.name || '', type: f.type || (isPdf(f) ? 'application/pdf' : ''), data: f.data });
				if (!isPdf(f)) { st.doc.pages.push({ state: 'asteapta', f: i, turn: 0 }); continue; }
				const first = await BACKEND.pdf(f.data, 1);
				if (job !== st.job) return;
				for (let k = 1; k <= first.n; k++) st.doc.pages.push({ state: 'asteapta', f: i, no: k, blob: k === 1 ? first.blob : null, turn: 0 });
			}
		} catch (e) { busy(''); leave(); rebuild(); return toast('Nu am putut deschide fișierul: ' + e.message); }
		busy('');
		if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
		rebuild(); save();
		history.replaceState(null, '', '/partitura?proiect=' + st.doc.id);
		await readAll(job);
	}
	async function readPage(p, job) {
		p.state = 'citesc'; paint();
		const live = () => job === st.job;
		try {
			const src = st.doc.files[p.f];
			if (!src) throw new Error('fișierul de pornire lipsește');
			const blob = p.blob || (p.no ? (await BACKEND.pdf(src.data, p.no)).blob : new Blob([src.data], { type: src.type }));
			p.blob = null;
			const base = flatten(await decode(blob));
			const read = (g) => BACKEND.read(g.W, g.H, g.v, st.doc.meter);
			let g = pose(base, p.turn, 0), R = await read(g);
			if (R.staves.length && Math.abs(R.calib.staffAngDeg) > 0.2) { g = pose(base, p.turn, R.calib.staffAngDeg); R = await read(g); }
			if (!live()) return;
			if (R.brain && R.brain.error) throw new Error('verificarea ritmului: ' + R.brain.error);
			if (p.url) URL.revokeObjectURL(p.url);
			const image = await new Promise((ok) => g.canvas.toBlob(ok, 'image/jpeg', 0.9)); p.url = URL.createObjectURL(image);
			p.image = new Uint8Array(await image.arrayBuffer()); p.imageType = image.type;
			p.R = R; p.state = R.staves.length ? 'gata' : 'gol'; p.carry = null;
			await settle(live);
			if (!live()) return;
		} catch (e) { if (!live()) return; p.state = 'eroare'; p.error = 'Nu am putut citi pagina: ' + e.message; }
		if (p === page()) await go(st.doc.cur); else rebuild();
		save();
	}
	async function go(k) {
		st.doc.cur = k;
		const p = page();
		st.img = null; st.resid = null; st.zoom = 0;
		if (p && p.url) { const img = await loadImg(p.url); if (p !== page()) return; st.img = img; }
		rebuild();
	}
	async function load(key) {
		const job = leave();
		history.replaceState(null, '', `/v2.html?pagina=${encodeURIComponent(key)}&motor=v2`);
		st.doc.title = key; const p = { state: 'citesc', test: true, url: `/api/muscima/${encodeURIComponent(key)}/image.png` }; st.doc.pages = [p];
		rebuild();
		try { const R = await getJSON(`/v2/${encodeURIComponent(key)}.json`); if (job !== st.job) return; p.R = R; p.state = 'gata'; if (R.brain && R.brain.meter) st.doc.meter = R.brain.meter; await go(0); }
		catch (e) { if (job === st.job) { p.state = 'eroare'; p.error = e.message; rebuild(); } }
	}

	for (const id of ['#lRes', '#lMeas', '#lDur', '#lName']) $(id).addEventListener('change', draw);
	for (const r of document.querySelectorAll('[name=view]')) r.addEventListener('change', draw);
	const pickFiles = async () => { if (!BACKEND.pick) return $('#file').click(); try { const f = await BACKEND.pick(); if (f.length) await openFiles(f); } catch (e) { toast(e.message); } };
	$('#pick').onclick = $('#pick2').onclick = pickFiles;
	$('#save').onclick = () => saveFile(false);
	$('#saveAs').onclick = () => { $('#exp').open = false; saveFile(true); };
	$('#file').onchange = (e) => { const f = [...e.target.files]; e.target.value = ''; openFiles(f); };
	$('#pages').onclick = (e) => { const b = e.target.closest('button'); if (b) { st.sel = null; go(+b.dataset.p); } };
	$('#home').onclick = async () => { st.home = !st.home; if (st.home) { select(null); await recents(); } paint(); };
	$('#recentList').onclick = async (e) => {
		const b = e.target.closest('button');
		if (!b) return;
		if (b.dataset.open) { if (b.dataset.open === st.doc.id) { st.home = false; return paint(); } return openProject(b.dataset.open); }
		const name = b.closest('li').querySelector('b').textContent;
		if (!confirm(`Ștergi „${name}” din salvarea automată, cu toate corecțiile ei? Fișierele .idsr de pe disc rămân.`)) return;
		if (b.dataset.del === st.doc.id) { leave(); rebuild(); }
		await store.remove(b.dataset.del).catch(trouble);
		recents();
	};
	$('#handN').onchange = () => { if ($('#handN').value.trim()) named(); };
	$('#hand').addEventListener('toggle', () => paintHand(!!teaching));
	$('#handKeep').onclick = async () => { const P = named(); if (!P) return; try { await store.keepScribe(P); toast(`Am ținut minte scrisul „${P.name}”. Îl poți alege la orice partitură a lui.`); paintHand(); } catch (e) { trouble(e); } };
	$('#handS').onchange = async (e) => { const P = (await store.scribes()).find((x) => x.name === e.target.value); if (P) useHand(P); };
	$('#handOut').onclick = async () => { const P = named(); if (!P) return; try { const at = await BACKEND.exportFile(P.name.replace(/[^\p{L}\p{N} ._-]+/gu, '_') + '.scrib', SCRIBE.text(P), 'application/json', 'scrib'); if (at && BACKEND.NATIVE) toast('Am salvat „' + at.name + '”.'); } catch (e) { toast('Nu am putut salva profilul: ' + e.message); } };
	const takeHand = (f) => { if (f) try { useHand(SCRIBE.parse(new TextDecoder().decode(f.data))); } catch (e) { toast(`„${f.name}”: ${e.message}`); } };
	$('#handIn').onclick = async () => { if (!BACKEND.pick) return $('#handF').click(); try { takeHand((await BACKEND.pick('scrib'))[0]); } catch (e) { toast(e.message); } };
	$('#handF').onchange = async (e) => { const f = await BACKEND.fromBrowser(e.target.files); e.target.value = ''; takeHand(f[0]); };
	$('#handOff').onclick = () => useHand(null);
	$('#undo').onclick = () => wander(true);
	$('#redo').onclick = () => wander(false);
	$('#next').onclick = () => step(1);
	$('#xXml').onclick = () => exportAs('xml');
	$('#xMid').onclick = () => exportAs('mid');
	$('#play').onclick = playPage;
	$('#turn').onclick = async () => { const p = page(); if (!p || p.f == null || p.state === 'citesc') return; p.turn = (p.turn + 1) % 4; p.R = null; p.state = 'asteapta'; st.sel = null; for (const k of Object.keys(st.doc.edits)) if (k.startsWith(st.doc.cur + ':')) delete st.doc.edits[k]; for (const k of Object.keys(st.doc.learned || {})) if (k.startsWith(st.doc.cur + ':')) delete st.doc.learned[k]; await readPage(p, st.job); };
	$('#zi').onclick = () => zoomBy(1.5);
	$('#zo').onclick = () => zoomBy(1 / 1.5);
	$('#zf').onclick = () => { st.zoom = fitZoom(); applyZoom(); };
	$('#page').onchange = (e) => { if (e.target.value) load(e.target.value); };
	cv.addEventListener('click', (e) => {
		const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / st.zoom, y = (e.clientY - r.top) / st.zoom;
		const m = st.score.measures.find((k) => k.page === st.doc.cur && x >= k.box[0] && x <= k.box[2] && y >= k.box[1] && y <= k.box[3]);
		if (m) select(m.id, false);
	});
	window.addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('over'); });
	window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('over'); });
	window.addEventListener('drop', (e) => { e.preventDefault(); document.body.classList.remove('over'); openFiles(e.dataTransfer.files); });
	window.addEventListener('paste', (e) => openFiles(e.clipboardData.files));
	window.addEventListener('beforeunload', (e) => { if (!BACKEND.NATIVE && st.doc.id && (store.busy() || store.error())) e.preventDefault(); });
	window.addEventListener('keydown', (e) => {
		const box = e.target.tagName, k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
		if (/INPUT|SELECT|TEXTAREA/.test(box) && e.target.type !== 'checkbox') return;
		const m = st.sel && st.score.byId.get(st.sel), chrome = !!(e.target.closest && e.target.closest('header, #drop')); // (în bara de sus, tastele sunt ale ei)
		if (e.metaKey || e.ctrlKey) {
			if (k === 'z') { e.preventDefault(); wander(!e.shiftKey); } else if (k === 's') { e.preventDefault(); saveFile(e.shiftKey); } else if (k === 'o') { e.preventDefault(); pickFiles(); }
			return;
		}
		if (e.altKey && !/^[#[\]+−-]$/.test(k)) return; // (pe unele tastaturi, semnele acestea se scriu cu ⌥)
		if (chrome || !st.score.measures.length || st.home) return;
		if (k === 'Tab') { e.preventDefault(); if (st.draft && st.draft.log.length) return toast('Ai o corectură începută: Enter o păstrează, Esc renunță la ea.'); return step(e.shiftKey ? -1 : 1); }
		if ((k === 'Enter' || k === ' ') && (box === 'BUTTON' || box === 'SUMMARY')) return; // (butonul ales cu mouse-ul ori cu cititorul de ecran)
		if (st.draft && m) { if (type(k, e.shiftKey, m)) e.preventDefault(); return; }
		if (k === 'n') return step(1);
		if (!m) return;
		if (k === 'Escape') return select(null);
		if (k === ' ') { e.preventDefault(); const o = m.final || (m.options[0] && m.options[0].notes); return o ? play(single({ notes: o, ctx: m.ctx, len: m.T, id: m.id })) : toast('Măsura nu are nicio citire de ascultat.'); }
		if (!solved(m) && /^[1-4]$/.test(k)) return choose(m, +k - 1);
		if (!m.ctx.clefSure && ASKED[k]) return told(m, { clef: ASKED[k] });
		if (!m.ctx.keySure && k === 'k') return told(m, { fifths: m.ctx.fifths || 0 });
		if (OPENS.has(k)) { e.preventDefault(); startEdit(m); if (k !== 'Enter' && k !== 'ArrowLeft' && k !== 'ArrowRight') type(k, e.shiftKey, m); }
	});
	if (!BACKEND.NATIVE) fetch('/api/muscima?toate=1').then((r) => r.json()).then((list) => { const sel = $('#page'); sel.add(new Option('pagini de test', '')); for (const p of list) sel.add(new Option(p.key, p.key)); sel.hidden = !list.length; }).catch(() => {});
	window.IDSRv2 = st;
	// ce cere aplicația nativă: meniurile, fișierele deschise din Finder, închiderea ferestrei
	window.IDSRapp = { open: async (l) => openFiles(await BACKEND.fromNative(l)), pick: pickFiles, save: () => saveFile(false), saveAs: () => saveFile(true), xml: () => exportAs('xml'), midi: () => exportAs('mid'), undo: () => wander(true), redo: () => wander(false), idle: () => store.idle(), settled: async () => { while (teaching) await teaching; } };
	const ask = new URLSearchParams(location.search), key = ask.get('pagina'), project = ask.get('proiect');
	rebuild();
	BACKEND.ready().then((l) => { if (l.length) openFiles(l); else if (key) load(key); else if (project) openProject(project); else recents(); }, (e) => { toast(e.message); recents(); });
})();
