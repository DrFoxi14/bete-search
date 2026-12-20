/* IDSR · vizualizarea engine2 peste pagina V1: obiectele reconstruite (portative, bare, tije, capete pline / goale,
   grinzi), cerneala reziduală reală (ce rămâne după Render-and-Subtract) în ROȘU și măsurile pe care Stratul 4 le
   afirmă pe contractul engine2 (VERDE; o atingere le redă). Datele: GET /v2/<pagină>.json. Ritmul redat e cel dovedit;
   înălțimea e provizorie (cheie sol, fără armură: engine2 nu citește încă cheile). */
'use strict';
(function () {
	const $ = (s) => document.querySelector(s);
	const q = new URLSearchParams(location.search);
	const st = { key: q.get('pagina') || 'W-27', img: null, R: null, zoom: 0, resid: null, claims: [], playing: null };
	const cv = $('#cv'), ctx = cv.getContext('2d'), wrap = $('#wrap');
	const layout = () => document.documentElement.style.setProperty('--top', $('#hdr').offsetHeight + 'px');

	function draw() {
		const R = st.R, img = st.img;
		if (!R || !img) return;
		cv.width = R.width; cv.height = R.height;
		ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
		if ($('#lOrig').checked) { ctx.globalAlpha = $('#lObj').checked || $('#lRes').checked ? 0.3 : 1; ctx.drawImage(img, 0, 0); ctx.globalAlpha = 1; }
		if ($('#lObj').checked) {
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
		if ($('#lMeas').checked) for (const m of st.claims) {
			const q = m.poly;
			ctx.beginPath(); q.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
			ctx.fillStyle = m === st.playing ? 'rgba(250,204,21,0.35)' : 'rgba(22,163,74,0.2)'; ctx.fill();
			ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 3; ctx.stroke();
		}
		applyZoom();
	}
	// măsurile afirmate de Stratul 4: poligonul dintre barele lor, pe banda portativului (± ½ S)
	const CLAIM = new Set(['dovedit', 'consistent', 'rezolvat-prin-ecuație', 'parțială', 'ambiguu']);
	const yAt = (pts, x) => { for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) { const a = pts[i - 1], b = pts[i]; return b[0] === a[0] ? a[1] : a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return pts[pts.length - 1][1]; };
	function claimsOf(R) {
		if (!R.brain || !R.brain.measures) return [];
		const G = R.relations, ev = new Map(R.brain.events.map((e) => [e.id, e]));
		return R.brain.measures.filter((m) => CLAIM.has(m.verdict)).map((m) => {
			const sf = R.staves[m.staff], L0 = sf.lines[0].pts, L4 = sf.lines[4].pts, S = sf.S;
			const xb = (id, def) => { if (id == null) return def; const b = G.barlines[id], ym = (yAt(L0, (b.x1 + b.x2) / 2) + yAt(L4, (b.x1 + b.x2) / 2)) / 2; return b.y2 === b.y1 ? b.x1 : b.x1 + (b.x2 - b.x1) * (ym - b.y1) / (b.y2 - b.y1); };
			const x0 = xb(m.bars[0], sf.x0), x1 = xb(m.bars[1], sf.x1);
			const poly = [[x0, yAt(L0, x0) - S / 2], [x1, yAt(L0, x1) - S / 2], [x1, yAt(L4, x1) + S / 2], [x0, yAt(L4, x0) + S / 2]];
			// notele: duratele evenimentelor în ordinea măsurii; înălțimea provizorie din poziția capului (linia de sus = F5)
			let t = 0;
			const notes = [];
			for (const id of m.events) {
				const e = ev.get(id), d = parseDur(e.value != null ? e.value : e.duration);
				if (!(d > 0)) continue;
				for (const h of e.heads) { const pos = G.heads[h].pos, k = 38 - Math.round(2 * pos), o = Math.floor(k / 7); notes.push({ on: t, dur: d, midi: 12 * (o + 1) + [0, 2, 4, 5, 7, 9, 11][((k % 7) + 7) % 7] }); }
				t += d;
			}
			return { m, poly, notes, len: t, box: [Math.min(x0, x1), poly[0][1], Math.max(x0, x1), poly[2][1]] };
		}).sort((a, b) => a.m.staff - b.m.staff || a.m.index - b.m.index);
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
		for (const c of list) {
			for (const n of c.notes) {
				const o = actx.createOscillator(), g = actx.createGain(), a = t0 + n.on * Q, d = Math.max(0.05, n.dur * Q * 0.92);
				o.type = 'triangle'; o.frequency.value = 440 * Math.pow(2, (n.midi - 69) / 12);
				g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.25, a + 0.01); g.gain.setTargetAtTime(0, a + d - 0.04, 0.02);
				o.connect(g).connect(actx.destination); o.start(a); o.stop(a + d + 0.1);
			}
			timers.push(setTimeout(() => { st.playing = c; draw(); }, (t0 - actx.currentTime) * 1000));
			t0 += c.len * Q;
		}
		timers.push(setTimeout(() => { st.playing = null; draw(); }, (t0 - actx.currentTime) * 1000));
	}
	function residualCanvas(R) {
		const c = document.createElement('canvas');
		c.width = R.width; c.height = R.height;
		const g = c.getContext('2d'), id = g.createImageData(R.width, R.height), d = id.data, r = R.residual.runs;
		for (let i = 0; i < r.length; i += 3) for (let x = r[i + 1]; x <= r[i + 2]; x++) { const o = 4 * (r[i] * R.width + x); d[o] = 224; d[o + 3] = 255; }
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
	async function load(key) {
		st.key = key; st.R = null; st.zoom = 0;
		history.replaceState(null, '', `?pagina=${encodeURIComponent(key)}&motor=v2`);
		$('#old').href = `/?pagina=${encodeURIComponent(key)}`;
		$('#stats').textContent = `rulez engine2 pe ${key}…`;
		try {
			const [img, R] = await Promise.all([
				new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('imaginea nu s-a încărcat')); i.src = `/api/muscima/${encodeURIComponent(key)}/image.png`; }),
				fetch(`/v2/${encodeURIComponent(key)}.json`).then(async (r) => { const j = await r.json(); if (!r.ok || !j.ok) throw new Error(j.error || r.statusText); return j; }),
			]);
			if (key !== st.key) return;
			st.img = img; st.R = R; st.resid = residualCanvas(R); st.claims = claimsOf(R);
			const c = R.calib, filled = R.heads.filter((h) => !h.hollow).length;
			$('#stats').textContent = `S ${c.S} px · pix w ${c.w} px · linie ${c.tl} px · tije la ${c.stemAngDeg}° ± ${c.stemTolDeg}° · cap r ${c.headR} px | ${R.staves.length} portative · ${R.bars.length} bare · ${R.stems.length} tije · ${filled} capete pline · ${R.heads.length - filled} goale · ${R.beams.length} grinzi | rezidual ${R.residual.px} px = ${(100 * R.residual.px / R.residual.inkPx).toFixed(1)}% din cerneală · ${Math.round(R.ms.total)} ms | Stratul 4: ${R.brain ? (R.brain.error ? 'eroare ' + R.brain.error : `metru ${R.brain.meter} · ${st.claims.length} măsuri dovedite din ${R.brain.measures.length}`) : 'pagină fără metru scris (fără verdicte)'}`;
			layout();
			draw();
		} catch (e) { $('#stats').innerHTML = `<span id="err">eroare: ${e.message}</span>`; }
	}
	for (const id of ['#lOrig', '#lObj', '#lRes', '#lMeas']) $(id).addEventListener('change', draw);
	$('#play').onclick = () => { if (st.claims.length) play(st.claims); };
	cv.addEventListener('click', (e) => {
		const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / st.zoom, y = (e.clientY - r.top) / st.zoom;
		const c = st.claims.find((k) => x >= k.box[0] && x <= k.box[2] && y >= k.box[1] && y <= k.box[3]);
		if (c && $('#lMeas').checked) play([c]);
	});
	$('#zi').onclick = () => zoomBy(1.5);
	$('#zo').onclick = () => zoomBy(1 / 1.5);
	$('#zf').onclick = () => { st.zoom = fitZoom(); applyZoom(); };
	$('#page').onchange = (e) => load(e.target.value);
	window.addEventListener('resize', layout);
	fetch('/api/muscima?toate=1').then((r) => r.json()).then((list) => {
		const sel = $('#page');
		for (const p of list) sel.add(new Option(`${p.key}`, p.key));
		if (!list.some((p) => p.key === st.key)) sel.add(new Option(st.key, st.key));
		sel.value = st.key;
	}).catch(() => {});
	layout();
	load(st.key);
	window.IDSRv2 = st;
})();
