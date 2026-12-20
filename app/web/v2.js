/* IDSR · vizualizarea engine2 peste pagina V1: obiectele reconstruite (portative, bare, tije, capete pline / goale,
   grinzi) și cerneala reziduală reală (ce rămâne după Render-and-Subtract) în ROȘU. Datele: GET /v2/<pagină>.json. */
'use strict';
(function () {
	const $ = (s) => document.querySelector(s);
	const q = new URLSearchParams(location.search);
	const st = { key: q.get('pagina') || 'W-27', img: null, R: null, zoom: 0, resid: null };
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
		applyZoom();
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
			st.img = img; st.R = R; st.resid = residualCanvas(R);
			const c = R.calib, filled = R.heads.filter((h) => !h.hollow).length;
			$('#stats').textContent = `S ${c.S} px · pix w ${c.w} px · linie ${c.tl} px · tije la ${c.stemAngDeg}° ± ${c.stemTolDeg}° · cap r ${c.headR} px | ${R.staves.length} portative · ${R.bars.length} bare · ${R.stems.length} tije · ${filled} capete pline · ${R.heads.length - filled} goale · ${R.beams.length} grinzi | rezidual ${R.residual.px} px = ${(100 * R.residual.px / R.residual.inkPx).toFixed(1)}% din cerneală · ${Math.round(R.ms.total)} ms`;
			layout();
			draw();
		} catch (e) { $('#stats').innerHTML = `<span id="err">eroare: ${e.message}</span>`; }
	}
	for (const id of ['#lOrig', '#lObj', '#lRes']) $(id).addEventListener('change', draw);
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
