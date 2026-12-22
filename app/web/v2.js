/* IDSR · citirea engine2 peste pagină: fie partitura utilizatorului (/partitura: poză, scan, PDF), fie o pagină de test
   (?pagina=W-27). Straturile: obiectele citite (portative, bare, tije, capete pline / goale, grinzi), cerneala pe care
   motorul n-a citit-o (ROȘU; pauzele, punctele și steagurile citite: MOV), măsurile afirmate de Stratul 4 (VERDE) și cele neafirmate (PORTOCALIU), cu durata citită
   deasupra fiecărui eveniment. O atingere pe o măsură îi arată conținutul și o redă.
   Metrul partiturii îl spune omul, nu e ghicit: cu alt metru, Stratul 4 poate afirma alte măsuri.
   Ritmul și înălțimile redate sunt cele citite (cheia, armura, alterațiile: pitch.js); ce nu s-a citit sigur poartă „?”. */
'use strict';
(function () {
	const $ = (s) => document.querySelector(s);
	const q = new URLSearchParams(location.search);
	const st = { key: q.get('pagina'), img: null, R: null, zoom: 0, resid: null, claims: [], open: [], playing: null, view: 'both', file: null, pdf: null, job: 0 };
	const cv = $('#cv'), ctx = cv.getContext('2d'), wrap = $('#wrap');
	const layout = () => document.documentElement.style.setProperty('--top', $('#hdr').offsetHeight + 'px');

	function draw() {
		const R = st.R, img = st.img;
		if (!R || !img) return;
		cv.width = R.width; cv.height = R.height;
		ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
		if (st.view === 'orig') { ctx.drawImage(img, 0, 0); return applyZoom(); }
		if (st.view === 'both') { ctx.globalAlpha = 0.3; ctx.drawImage(img, 0, 0); ctx.globalAlpha = 1; }
		{
			ctx.lineCap = 'round';
			ctx.globalAlpha = 0.75;
			for (const s of R.staves) for (const L of s.lines) {
				ctx.strokeStyle = '#2563eb'; ctx.lineWidth = Math.max(1, L.th);
				ctx.beginPath(); L.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
			}
			for (const b of R.bars) { ctx.strokeStyle = '#7c3aed'; ctx.lineWidth = Math.max(2, b.w); ctx.beginPath(); ctx.moveTo(b.a[0], b.a[1]); ctx.lineTo(b.b[0], b.b[1]); ctx.stroke(); }
			for (const b of R.beams) { ctx.strokeStyle = '#ea580c'; ctx.lineWidth = Math.max(2, b.t); ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(b.a[0], b.a[1]); ctx.lineTo(b.b[0], b.b[1]); ctx.stroke(); ctx.lineCap = 'round'; }
			for (const s of R.stems) { ctx.strokeStyle = '#059669'; ctx.lineWidth = Math.max(2, s.w); ctx.beginPath(); ctx.moveTo(s.a[0], s.a[1]); ctx.lineTo(s.b[0], s.b[1]); ctx.stroke(); }
			for (const h of R.heads) {
				ctx.beginPath(); ctx.ellipse(h.x, h.y, Math.max(1, h.a + (h.hollow ? h.ring / 2 : 0)), Math.max(1, h.b + (h.hollow ? h.ring / 2 : 0)), h.ang, 0, 2 * Math.PI);
				if (h.hollow) { ctx.strokeStyle = '#0891b2'; ctx.lineWidth = Math.max(2, h.ring); ctx.stroke(); }
				else { ctx.fillStyle = h.stem >= 0 ? '#059669' : '#0d9488'; ctx.fill(); }
			}
			ctx.globalAlpha = 1;
		}
		if ($('#lRes').checked && st.resid) ctx.drawImage(st.resid, 0, 0);
		if ($('#lMeas').checked) for (const m of [...st.open, ...st.claims]) {
			ctx.beginPath(); m.poly.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
			ctx.fillStyle = st.playing && st.playing.includes(m) ? 'rgba(250,204,21,0.35)' : m.ok ? 'rgba(22,163,74,0.18)' : 'rgba(245,158,11,0.10)'; ctx.fill();
			ctx.strokeStyle = m.ok ? '#16a34a' : '#f59e0b'; ctx.lineWidth = Math.max(1, R.calib.S / 10); ctx.stroke();
		}
		if ($('#lDur').checked) {
			ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.font = `600 ${Math.max(9, 0.95 * R.calib.S)}px -apple-system, sans-serif`;
			for (const m of [...st.open, ...st.claims]) for (const n of m.list) if (n.x != null) { ctx.fillStyle = m.ok ? '#0f7a37' : '#b45309'; ctx.fillText(n.short, n.x, yAt(R.staves[m.m.staff].lines[0].pts, n.x) - 0.6 * R.calib.S); }
		}
		if ($('#lName').checked) {
			const S = R.calib.S, fs = Math.max(8, 0.85 * S);
			ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.font = `600 ${fs}px -apple-system, sans-serif`;
			for (const m of [...st.open, ...st.claims]) for (const n of m.list) if (n.x != null && n.tones.length) {
				ctx.fillStyle = m.ok ? '#1d4ed8' : '#b45309';
				const y = Math.max(yAt(R.staves[m.m.staff].lines[4].pts, n.x), n.low) + 0.9 * S;
				n.tones.slice().reverse().forEach((t, i) => ctx.fillText(t, n.x, y + i * fs));
			}
		}
		applyZoom();
	}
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
		return R.brain.measures.map((m) => {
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
			for (const id of m.events) {
				const e = ev.get(id), d = parseDur(e.value != null ? e.value : e.duration), rest = e.kind === 'pauză';
				const h0 = e.heads.length ? G.heads[e.heads[0]] : null;
				const ps = e.heads.filter((h) => pit.has(h)).map((h) => pit.get(h)).sort((a, b) => a.midi - b.midi);
				if (d !== 0 && e.kind !== 'nimic') list.push(Object.assign({ x: h0 ? h0.x : null, tones: ps.map(say), low: Math.max(...e.heads.map((h) => G.heads[h] ? G.heads[h].y : 0), 0) }, d > 0 ? nameOf(d, rest) : { long: rest ? 'pauză nesigură' : 'notă nesigură', short: '?' }));
				if (!(d > 0)) continue;
				for (const p of ps) notes.push({ on: t, dur: d, midi: p.midi });
				t += d;
			}
			const sys = Math.min(m.staff, ...m.bars.filter((b) => b != null).flatMap((b) => G.barlines[b].staves));
			return { m, sys, ok, poly, notes, list, len: t, box: [Math.min(x0, x1), poly[0][1], Math.max(x0, x1), poly[2][1]] };
		}).sort((a, b) => a.sys - b.sys || a.m.index - b.m.index || a.m.staff - b.m.staff);
	}
	const parseDur = (s) => { if (s == null) return NaN; const [a, b] = String(s).split('/'); return b ? +a / +b : +a; };
	// redarea: o pătrime = 0,6 s; fiecare măsură o dată, în ordinea citirii
	let actx = null;
	async function play(list) {
		actx = actx || new (window.AudioContext || window.webkitAudioContext)();
		if (actx.state === 'suspended') await actx.resume();
		const Q = 0.6;
		let t0 = actx.currentTime + 0.1;
		const timers = [];
		// (portativele legate prin aceleași bare — pianul — sună împreună)
		const groups = [], byBars = new Map();
		for (const c of list) { const k = c.m.bars.some((b) => b != null) ? c.sys + ':' + c.m.index : c.m.staff + '/' + c.m.index; if (!byBars.has(k)) { byBars.set(k, []); groups.push(byBars.get(k)); } byBars.get(k).push(c); }
		for (const c of groups) {
			for (const n of c.flatMap((k) => k.notes)) {
				const o = actx.createOscillator(), g = actx.createGain(), a = t0 + n.on * Q, d = Math.max(0.05, n.dur * Q * 0.92);
				o.type = 'triangle'; o.frequency.value = 440 * Math.pow(2, (n.midi - 69) / 12);
				g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.25, a + 0.01); g.gain.setTargetAtTime(0, a + d - 0.04, 0.02);
				o.connect(g).connect(actx.destination); o.start(a); o.stop(a + d + 0.1);
			}
			timers.push(setTimeout(() => { st.playing = c; draw(); }, (t0 - actx.currentTime) * 1000));
			t0 += Math.max(...c.map((k) => k.len)) * Q;
		}
		timers.push(setTimeout(() => { st.playing = null; draw(); }, (t0 - actx.currentTime) * 1000));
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
	function fitZoom() { return st.R ? Math.min(wrap.clientWidth / st.R.width, 4) : 1; }
	function applyZoom() { if (!st.R) return; if (!st.zoom) st.zoom = fitZoom(); cv.style.width = Math.round(st.R.width * st.zoom) + 'px'; cv.style.height = Math.round(st.R.height * st.zoom) + 'px'; }
	function zoomBy(k) {
		const cx = (wrap.scrollLeft + wrap.clientWidth / 2) / st.zoom, cy = (wrap.scrollTop + wrap.clientHeight / 2) / st.zoom;
		st.zoom = Math.max(0.05, Math.min(16, st.zoom * k));
		applyZoom();
		wrap.scrollLeft = cx * st.zoom - wrap.clientWidth / 2; wrap.scrollTop = cy * st.zoom - wrap.clientHeight / 2;
	}
	const WHY = { 'gol': 'n-a găsit nimic în ea', 'necitit': 'are un semn pe care nu l-a putut citi', 'incomplet': 'a rămas cerneală neexplicată care ar putea schimba ritmul', 'contradicție': 'ce a citit nu dă suma metrului', 'nedeterminat': 'sunt mai multe citiri posibile' };
	const busy = (t) => { $('#busy').hidden = !t; $('#busy').textContent = t || ''; };
	const fail = (m) => { busy(''); $('#stats').innerHTML = '<span id="err"></span>'; $('#err').textContent = m; layout(); };
	function show(img, R) {
		st.img = img; st.R = R; st.resid = residualCanvas(R); st.zoom = 0;
		$('#info').hidden = true;
		judge();
	}
	function judge() {
		const R = st.R, all = measuresOf(R), c = R.calib;
		st.claims = all.filter((m) => m.ok); st.open = all.filter((m) => !m.ok);
		const read = 100 - 100 * R.residual.px / Math.max(1, R.residual.inkPx), n = R.staves.length;
		$('#stats').textContent = !n ? 'N-am găsit niciun portativ pe pagină. Dacă poza e culcată, apasă „rotește”; altfel încearcă una mai clară sau tăiată doar pe partitură.'
			: `${n} portative · ${R.bars.length} bare · ${R.heads.length} capete de notă · ${R.beams.length} grinzi · ${read.toFixed(0)}% din cerneală recunoscută · ` + (R.brain ? (R.brain.error ? 'verificarea ritmului a dat eroare: ' + R.brain.error : `${st.claims.length} din ${all.length} măsuri dovedite în ${R.brain.meter}`) : 'alege metrul ca să verific ritmul');
		$('#stats').title = `S ${c.S} px · peniță ${c.w} px · linie ${c.tl} px · tije la ${c.stemAngDeg}° ± ${c.stemTolDeg}° · ${Math.round(R.ms.total)} ms`;
		$('#ask').classList.toggle('set', !!$('#meter').value);
		layout();
		draw();
	}
	async function getJSON(url, opt) { const r = await fetch(url, opt), j = await r.json(); if (!r.ok || j.ok === false) throw new Error(j.error || r.statusText); return j; }
	const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('imaginea nu s-a încărcat')); i.src = src; });

	// --- paginile de test ---
	async function load(key) {
		const job = ++st.job;
		st.key = key; st.R = null; st.file = null;
		history.replaceState(null, '', `/v2.html?pagina=${encodeURIComponent(key)}&motor=v2`);
		$('#old').href = `/?pagina=${encodeURIComponent(key)}`; $('#old').hidden = false;
		$('#drop').hidden = $('#ask').hidden = $('#pdfNav').hidden = $('#turn').hidden = true;
		busy(`Citesc ${key}…`);
		try {
			const [img, R] = await Promise.all([loadImg(`/api/muscima/${encodeURIComponent(key)}/image.png`), getJSON(`/v2/${encodeURIComponent(key)}.json`)]);
			if (job !== st.job) return;
			busy(''); show(img, R);
		} catch (e) { if (job === st.job) fail('Eroare: ' + e.message); }
	}

	// --- partitura utilizatorului ---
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
		try { return await createImageBitmap(blob); }
		catch (e) {
			const r = await fetch('/v2/imagine', { method: 'POST', body: blob });
			if (!r.ok) throw new Error((await r.json()).error);
			return createImageBitmap(await r.blob());
		}
	}
	async function openFile(file, page = 1, turn = 0) {
		const job = ++st.job, isPdf = /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name || '');
		if (file !== st.file) $('#meter').value = '';
		st.file = file; st.turn = turn; st.key = null; st.R = null; st.claims = st.open = [];
		history.replaceState(null, '', '/partitura');
		$('#drop').hidden = true; $('#old').hidden = true; $('#page').value = ''; $('#info').hidden = true;
		busy('Deschid fișierul…');
		try {
			let blob = file;
			if (isPdf) {
				const r = await fetch('/v2/pdf?pagina=' + page, { method: 'POST', body: file });
				if (!r.ok) throw new Error((await r.json()).error);
				st.pdf = { page, pages: +r.headers.get('X-Pagini') };
				blob = await r.blob();
			} else st.pdf = null;
			const bmp = await decode(blob);
			if (job !== st.job) return;
			busy('Citesc partitura…');
			await new Promise((r) => setTimeout(r, 30));
			const read = (g) => getJSON('/v2/citire', { method: 'POST', body: new Blob([JSON.stringify({ width: g.W, height: g.H }) + '\n', g.v]) });
			const base = flatten(bmp);
			let g = pose(base, turn, 0), R = await read(g);
			if (R.staves.length && Math.abs(R.calib.staffAngDeg) > 0.2) { busy('Îndrept pagina și o recitesc…'); g = pose(base, turn, R.calib.staffAngDeg); R = await read(g); }
			if (job !== st.job) return;
			$('#turn').hidden = false;
			$('#pdfNav').hidden = !(st.pdf && st.pdf.pages > 1);
			if (st.pdf) { $('#pNo').textContent = `pagina ${page} din ${st.pdf.pages}`; $('#pPrev').disabled = page <= 1; $('#pNext').disabled = page >= st.pdf.pages; }
			$('#ask').hidden = !R.staves.length;
			busy(''); show(g.canvas, R);
			if ($('#meter').value) await askMeter();
		} catch (e) { if (job === st.job) { fail('Nu am putut citi fișierul: ' + e.message); if (!st.R) $('#drop').hidden = false; } }
	}
	async function askMeter() {
		const R = st.R, meter = $('#meter').value, job = st.job;
		if (!R || !R.relations) return;
		R.brain = null;
		if (meter) {
			busy('Verific ritmul…');
			try { const b = await getJSON('/v2/metru', { method: 'POST', body: JSON.stringify({ meter, relations: R.relations }) }); if (job !== st.job || meter !== $('#meter').value) return; R.brain = b; }
			catch (e) { return fail('Verificarea ritmului a eșuat: ' + e.message); }
			busy('');
		}
		$('#info').hidden = true;
		judge();
	}

	for (const id of ['#lRes', '#lMeas', '#lDur', '#lName']) $(id).addEventListener('change', draw);
	for (const b of document.querySelectorAll('#view button')) b.onclick = () => { st.view = b.dataset.v; for (const o of document.querySelectorAll('#view button')) o.setAttribute('aria-pressed', o === b); draw(); };
	$('#pick').onclick = $('#pick2').onclick = () => $('#file').click();
	$('#file').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) openFile(f); };
	$('#meter').onchange = askMeter;
	$('#turn').onclick = () => openFile(st.file, st.pdf ? st.pdf.page : 1, (st.turn + 1) % 4);
	$('#pPrev').onclick = () => openFile(st.file, st.pdf.page - 1);
	$('#pNext').onclick = () => openFile(st.file, st.pdf.page + 1);
	window.addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('over'); });
	window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('over'); });
	window.addEventListener('drop', (e) => { e.preventDefault(); document.body.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) openFile(f); });
	window.addEventListener('paste', (e) => { const f = [...e.clipboardData.files][0]; if (f) openFile(f); });
	$('#play').onclick = () => { if (st.claims.length) play(st.claims); };
	$('#infoX').onclick = () => { $('#info').hidden = true; };
	cv.addEventListener('click', (e) => {
		const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / st.zoom, y = (e.clientY - r.top) / st.zoom;
		const c = [...st.claims, ...st.open].find((k) => x >= k.box[0] && x <= k.box[2] && y >= k.box[1] && y <= k.box[3]);
		if (!c || st.view === 'orig') return;
		const what = c.list.map((n) => n.long + (n.tones.length ? ' ' + n.tones.join('+') : '')).join(', ') || 'nimic';
		$('#infoT').textContent = `Portativul ${c.m.staff + 1}, măsura ${c.m.index + 1}: ${c.ok ? 'dovedită' : 'nedovedită, ' + (WHY[c.m.verdict] || c.m.verdict)}. A citit: ${what}.`;
		$('#info').hidden = false;
		if (c.ok) play(st.claims.filter((k) => k.sys === c.sys && k.m.index === c.m.index));
	});
	$('#zi').onclick = () => zoomBy(1.5);
	$('#zo').onclick = () => zoomBy(1 / 1.5);
	$('#zf').onclick = () => { st.zoom = fitZoom(); applyZoom(); };
	$('#page').onchange = (e) => { if (e.target.value) load(e.target.value); };
	window.addEventListener('resize', layout);
	fetch('/api/muscima?toate=1').then((r) => r.json()).then((list) => {
		const sel = $('#page');
		sel.add(new Option('pagini de test', ''));
		for (const p of list) sel.add(new Option(p.key, p.key));
		sel.value = st.key || '';
	}).catch(() => {});
	layout();
	if (st.key) load(st.key);
	else $('#drop').hidden = false;
	window.IDSRv2 = st;
})();
