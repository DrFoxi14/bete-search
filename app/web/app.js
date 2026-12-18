/* IDSR · aplicația web: încărcare (imagine → server → .idsr, demo, .idsr local), randare SVG 1:1 din GEOM (fără nicio
   re-așezare: coordonatele paginii = pixelii sursei, centrul pixelului i la i), benzile măsurilor după verdictul AMBG,
   inspectorul de onestitate (MUSC + AMBG, alternativele Stratului 3 comutabile vizual; SYST: sistemele, grupele de bare,
   granițele compuse, coloanele cu proveniența alinierii, apartenențele ambigue), redarea din PERF (player.js),
   microscopul (zoom până la 50 000 %, pixelii originalului desenați fără netezire pe un canvas, grila pixelilor la
   marginile x ± 0.5 / y ± 0.5, valoarea pixelului de sub cursor) și stratul brut al Stratului 1 (POST /api/debug-s1:
   res.lines + res.graph, independent de GEOM și de .idsr). Nimic din reconstrucție nu se calculează aici: aplicația
   doar AFIȘEAZĂ ce e în fișier (sau ce a scris motorul). */
'use strict';
(function () {
	const SVGNS = 'http://www.w3.org/2000/svg';
	const $ = (s) => document.querySelector(s);
	const el = (tag, attrs, parent) => {
		const e = document.createElementNS(SVGNS, tag);
		for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
		if (parent) parent.appendChild(e);
		return e;
	};
	const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
	const fmt = (x, d = 3) => (x === null || x === undefined || !Number.isFinite(x) ? '–' : (Math.round(x * 10 ** d) / 10 ** d).toString());

	const S = {
		doc: null, bytes: null, name: '', image: null, demo: null,
		view: { x: 0, y: 0, s: 1 }, mode: 'over', sel: null, altSel: {}, idx: null, busy: false, s1: null,
		ink: null, inkFor: null, muscima: [], musc: null,
	};
	const stage = $('#stage'), svg = $('#score');
	const L = { bands: $('#layerBands'), digi: $('#layerDigital'), alt: $('#layerAlt'), ink: $('#layerInk'), labels: $('#layerLabels'), cursor: $('#layerCursor') };
	const L1 = { masses: $('#s1Masses'), lines: $('#s1Lines'), edges: $('#s1Edges'), nodes: $('#s1Nodes') };
	const base = $('#base'), bctx = base.getContext('2d');
	const ZOOM_MAX = 500, GRID_MIN = 8, PAPER = '#f2efe7', PAGE_DARK = '#1a1d24';
	const player = new window.IDSRPlayer();

	// ------------------------------------------------------------------ stare / mesaje
	function status(msg, err = false) { const s = $('#status'); s.textContent = msg; s.classList.toggle('err', !!err); s.title = msg; }
	function busy(on, text) { S.busy = on; $('#meterSel').disabled = on; $('#busy').hidden = !on; if (text) $('#busyText').textContent = text; }

	// ------------------------------------------------------------------ indexuri peste document
	function buildIndex(d) {
		const I = { staff: new Map(), rows: new Map(), head: new Map(), stem: new Map(), beam: new Map(), bar: new Map(), note: new Map(), event: new Map(), measure: new Map(), verdict: new Map(), span: new Map(), eventOfHead: new Map(), eventOfStem: new Map(), perfByHead: new Map(), beamsOfStem: new Map(), varOfStems: new Map(), colOfMeasure: new Map(), ambOfHead: new Map(), ambOfMeasure: new Map(), clef: new Map() };
		for (const s of d.head.staves) I.staff.set(s.id, s);
		for (const sl of d.geom.staffLines) I.rows.set(sl.staff, sl.rows);
		for (const h of d.geom.heads) I.head.set(h.id, h);
		for (const s of d.geom.stems) I.stem.set(s.id, s);
		for (const b of d.geom.beams) I.beam.set(b.id, b);
		for (const b of d.geom.bars) I.bar.set(b.id, b);
		for (const n of d.musc.notes) I.note.set(n.head, n);
		for (const e of d.musc.events) { I.event.set(e.id, e); if (e.stem !== null) I.eventOfStem.set(e.stem, e); for (const h of e.heads) if (!I.eventOfHead.has(h)) I.eventOfHead.set(h, e); }
		for (const m of d.musc.measures) I.measure.set(m.id, m);
		for (const v of d.ambg.measures) I.verdict.set(v.measure, v);
		for (const s of d.perf.spans) I.span.set(s.measure, s);
		for (const n of d.perf.notes) { if (!I.perfByHead.has(n.head)) I.perfByHead.set(n.head, []); I.perfByHead.get(n.head).push(n); }
		for (const l of d.musc.beamStem) { if (!I.beamsOfStem.has(l.stem)) I.beamsOfStem.set(l.stem, []); I.beamsOfStem.get(l.stem).push(l.beam); }
		for (const v of d.ambg.variables) I.varOfStems.set(v.kind + ':' + [...v.stems].sort((a, b) => a - b).join(','), v);
		// (SYST) coloana fiecărei măsuri; apartenențele ambigue, pe cap și pe măsurile lui A / B; cheia fiecărui portativ
		for (const c of d.syst.columns) for (const m of c.measures) if (m.measure !== null) I.colOfMeasure.set(m.measure, c);
		for (const a of d.syst.staffAmbiguous) {
			for (const h of a.heads) I.ambOfHead.set(h, a);
			for (const e of a.events) for (const mid of e.measures) if (mid !== null) { if (!I.ambOfMeasure.has(mid)) I.ambOfMeasure.set(mid, []); I.ambOfMeasure.get(mid).push(a); }
		}
		for (const c of d.perf.clefs) I.clef.set(c.staff, c);
		I.F = d.head.frame ? { d: d.head.frame.d0, n: d.head.frame.n0, sign: d.head.frame.sign } : null;
		const drawn = new Map();
		for (const b of I.beam.values()) for (const stem of new Set(b.stems)) drawn.set(stem, (drawn.get(stem) || 0) + 1);
		I.beamDifferences = new Map();
		for (const e of d.musc.events) {
			if (e.stem === null) continue;
			const count = drawn.get(e.stem) || 0;
			if (count !== e.beamCount) I.beamDifferences.set(e.id, `MUSC ${e.beamCount} · GEOM ${count}`);
		}
		return I;
	}
	const verdictOfEvent = (e) => { if (!e || e.measure === null) return null; const v = S.idx.verdict.get(e.measure); return v ? v.verdict : null; };
	const verdictOfHead = (hid) => verdictOfEvent(S.idx.eventOfHead.get(hid));
	const verdictOfStem = (sid) => verdictOfEvent(S.idx.eventOfStem.get(sid));

	// ------------------------------------------------------------------ geometria portativului (doar din HEAD + GEOM)
	const P = (U, V) => { const F = S.idx.F; return [U * F.d[0] + V * F.n[0], U * F.d[1] + V * F.n[1]]; };
	const Uof = (x, y) => { const F = S.idx.F; return x * F.d[0] + y * F.d[1]; };
	const Vof = (x, y) => { const F = S.idx.F; return x * F.n[0] + y * F.n[1]; };
	// U (absolut) al unei poziții u (în S, de la originea portativului, în sensul timpului)
	function Uabs(staffId, u) { const st = S.idx.staff.get(staffId); return S.idx.F.sign > 0 ? st.U0 + u * st.S : st.U1 - u * st.S; }
	function rowsV(staffId, U) { const rows = S.idx.rows.get(staffId) || []; return rows.map((r) => r.a + r.b * U); }
	function staffSpanV(staffId, U, margin) { const v = rowsV(staffId, U); return [Math.min(...v) - margin, Math.max(...v) + margin]; }
	function barU(barId) { const b = S.idx.bar.get(barId); return Uof((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2); }
	// marginile unei măsuri în U: bara sau marginea portativului (în sensul timpului)
	function measureU(m) {
		const st = S.idx.staff.get(m.staff), fwd = S.idx.F.sign > 0;
		const start = fwd ? st.U0 : st.U1, end = fwd ? st.U1 : st.U0;
		return [m.bars[0] === null ? start : barU(m.bars[0]), m.bars[1] === null ? end : barU(m.bars[1])];
	}
	// V al unei poziții pos pe portativ (0 = linia din mijloc, ±2 = margini; pozitiv în jos, cu semnul sistemului)
	function posV(staffId, U, pos) {
		const v = rowsV(staffId, U).slice().sort((a, b) => a - b);
		const r = S.idx.F.sign * pos + 2;
		const k = Math.floor(r), t = r - k, step = v.length > 1 ? (v[v.length - 1] - v[0]) / (v.length - 1) : S.idx.staff.get(staffId).S;
		const at = (i) => (i < 0 ? v[0] + i * step : i >= v.length ? v[v.length - 1] + (i - v.length + 1) * step : v[i]);
		return at(k) + t * (at(k + 1) - at(k));
	}
	const eventU = (e) => Uabs(e.staff, e.u);

	// ------------------------------------------------------------------ alternativele Stratului 3 (comutare vizuală)
	function defaultAlt(i) {
		const a = S.doc.ambg.alternatives[i];
		if (a.kind === 'grindă-ambiguă') {
			const v = varOfAlt(a);
			const want = v && v.value !== null ? v.readings[v.value] : 'fără grindă';
			const k = a.readings.indexOf(want);
			return k >= 0 ? k : 0;
		}
		if (a.kind === 'umplere-ambiguă') { const h = S.idx.head.get(a.heads[0]); const k = h ? a.readings.indexOf(h.fill) : -1; return k >= 0 ? k : 0; }
		if (a.kind === 'cap-sau-acord') { const k = a.readings.indexOf('acord'); return k >= 0 ? k : 0; }
		if (a.kind === 'citire-concurentă') { const v = varOfAlt(a); return v && v.value === 1 ? 1 : 0; }
		// (Valul 1) ipoteza de steag / punct: citirea aleasă de ecuație; nehotărâtă → fără steag / fără punct (citirea fără ipoteză)
		if (a.kind === 'steag-ambiguu' || a.kind === 'punct-ambiguu') { const v = varOfAlt(a); return v && v.value === 1 ? 1 : 0; }
		return 0;
	}
	// variabila Stratului 4 a unei alternative care definește una (grindă-ambiguă, citire-concurentă, steag-ambiguu,
	// punct-ambiguu): aceeași mulțime de tije
	const VAR_ALTS = new Set(['grindă-ambiguă', 'citire-concurentă', 'steag-ambiguu', 'punct-ambiguu']);
	const varOfAlt = (a) => (VAR_ALTS.has(a.kind) ? S.idx.varOfStems.get(a.kind + ':' + [...a.stems].sort((x, y) => x - y).join(',')) || null : null);
	// (2f′ H5) felul evenimentului: notă · pauză · nimic (simbolul alternativ nu e eveniment) · nedecis
	const EVENT_MARK = { 'notă': '', 'pauză': 'pauză ', 'nimic': '∅', 'nedecis': '? ' };
	const altReading = (i) => { const a = S.doc.ambg.alternatives[i]; const k = S.altSel[i] !== undefined ? S.altSel[i] : defaultAlt(i); return a.readings[k]; };
	function altsOf(kind, id) {
		const out = [];
		S.doc.ambg.alternatives.forEach((a, i) => { if ((kind === 'head' && a.heads.includes(id)) || (kind === 'stem' && a.stems.includes(id))) out.push(i); });
		return out;
	}
	// capetele randate cu altă umplere / ascunse de citirea aleasă
	function headOverrides() {
		const fill = new Map(), dim = new Set();
		S.doc.ambg.alternatives.forEach((a, i) => {
			const r = altReading(i);
			if (a.kind === 'umplere-ambiguă') for (const h of a.heads) { const g = S.idx.head.get(h); if (g && r && r !== g.fill) fill.set(h, r); }
			if (a.kind === 'cap-sau-acord' && r === 'un cap') for (const h of a.heads) dim.add(h);
		});
		return { fill, dim };
	}

	// ------------------------------------------------------------------ verificarea vizuală (verde / galben / roșu)
	// Verdictele și rolurile vin din .idsr (AMBG); pixelii elementelor neexplicate, din POST /api/ink (aceeași imagine,
	// `idsr-app --batch`). Verde = măsură afirmată (dovedit / consistent; verde deschis = prin ecuație), galben = blocată
	// (incomplet: cerneala care o oprește e desenată — roșu = blochează (a2/a3), portocaliu = neexplicată (b, b2, b3),
	// mov = simbol posibil (candidat de tijă, cap posibil)), roșu = contradicție, gri = necitită / goală / fără metru.
	const CLAIM = new Set(['dovedit', 'consistent', 'rezolvat-prin-ecuație', 'rezolvat-prin-tuplet-implicit']);
	const RULE = { a2: 'cerneală pe un obiect de ritm', a3: 'punte între două note', b: 'cerneală + lipsă/exces', b2: 'cerneală la o citire prin ecuație', b3: 'măsură deschisă cu cerneală', b5: 'ipoteză neevaluată', b6: 'candidat de tijă', b7: 'cap posibil', b8: 'tijă/grindă din punte' };
	const verifying = () => $('#chkVerify').checked;
	const SHORT = { 'rezolvat-prin-ecuație': 'ecuație', 'rezolvat-prin-tuplet-implicit': 'tuplet', 'contradicție': 'contradicție', 'dovedit': 'dovedit', 'ambiguu': 'ambiguu' };
	const verifyLabel = (v) => v.verdict === 'incomplet' ? `blocat ${v.rule}${v.blocked ? '→' + (SHORT[v.blocked] || v.blocked) : ''}` : v.verdict === 'rezolvat-prin-ecuație' ? 'ecuație' : v.verdict;
	const inkKey = (source, id) => source + ':' + id;
	function inkClass(u) {
		if (u.class === 'candidat-tijă' || u.class === 'cap-posibil') return 'k-simbol';
		if (u.role === 'blochează') return 'k-blocheaza';
		if (u.role === 'neexplicat') return 'k-neexplicat';
		return null;
	}
	function inkPath(it) {
		let d = '';
		if (it.runs) for (let i = 0; i < it.runs.length; i += 3) { const y = it.runs[i], a = it.runs[i + 1], b = it.runs[i + 2]; d += `M${a - 0.5} ${y - 0.5}h${b - a + 1}v1h${-(b - a + 1)}z`; }
		if (it.points) for (let i = 0; i < it.points.length; i += 2) d += `M${it.points[i] - 0.7} ${it.points[i + 1] - 0.7}h1.4v1.4h-1.4z`;
		return d;
	}
	function renderInk() {
		clear(L.ink);
		updateLegend();
		if (!verifying() || !S.doc || !S.ink) return;
		const drawn = new Set();
		for (const v of S.doc.ambg.measures) {
			if (CLAIM.has(v.verdict)) continue;
			for (const u of v.unexplained) {
				const k = inkClass(u);
				if (!k) continue;
				const key = inkKey(u.source, u.id) + '|' + v.measure;
				if (drawn.has(key)) continue;
				drawn.add(key);
				const it = S.ink.get(inkKey(u.source, u.id));
				if (!it) continue;
				const d = inkPath(it);
				if (d) el('path', { d, class: 'inkpx ' + k, 'data-kind': 'measure', 'data-id': v.measure }, L.ink);
				if (it.box) { const [x0, y0, x1, y1] = it.box, pad = 2; el('rect', { x: x0 - pad - 0.5, y: y0 - pad - 0.5, width: x1 - x0 + 2 * pad + 1, height: y1 - y0 + 2 * pad + 1, class: 'inkbox ' + k }, L.ink); }
			}
		}
	}
	function updateLegend() {
		const lg = $('#vlegend');
		if (!verifying() || !S.doc) { lg.hidden = true; return; }
		const c = { ok: 0, eq: 0, block: 0, contra: 0, rest: 0 }, rules = {};
		for (const v of S.doc.ambg.measures) {
			if (v.verdict === 'dovedit' || v.verdict === 'consistent') c.ok++;
			else if (CLAIM.has(v.verdict)) c.eq++;
			else if (v.verdict === 'incomplet') { c.block++; rules[v.rule] = (rules[v.rule] || 0) + 1; }
			else if (v.verdict === 'contradicție') c.contra++;
			else c.rest++;
		}
		const playable = S.doc.perf.notes.length;
		const rl = Object.entries(rules).sort((a, b) => b[1] - a[1]).map(([r, n]) => `${r} ×${n}`).join(', ');
		lg.innerHTML = `<div><span class="sw" style="background:#16a34a"></span>dovedite <b>${c.ok}</b><span class="sw" style="background:#65c466"></span>prin ecuație <b>${c.eq}</b><span class="sw" style="background:#f5c400"></span>blocate <b>${c.block}</b><span class="sw" style="background:#e11d48"></span>contradicții <b>${c.contra}</b><span class="sw" style="background:#9aa1ad"></span>altele <b>${c.rest}</b></div>`
			+ (rl ? `<div class="muted">blocate după regulă: ${esc(rl)}</div>` : '')
			+ `<div><span class="sw" style="background:#e00000"></span>cerneală care blochează<span class="sw" style="background:#ff8a00"></span>neexplicată<span class="sw" style="background:#c026d3"></span>simbol posibil</div>`
			+ `<div class="muted">${playable} note redabile (▶ / Space) · clic pe o măsură → detaliile ei${S.ink ? '' : ' · cerneala se încarcă…'}</div>`;
		lg.hidden = false;
	}
	async function loadInk() {
		const img = S.image;
		if (!img || !img.rgba || !verifying()) return;
		if (S.inkFor === img && S.ink) { renderInk(); return; }
		try {
			// pagina V1 de pe server: cerneala ei e deja calculată acolo (GET); altfel imaginea se trimite (POST)
			const musc = S.musc && S.musc.img === img ? S.musc.key : null;
			const body = musc ? null : new Blob([JSON.stringify({ width: img.width, height: img.height, format: 'rgba8' }) + '\n', img.rgba]);
			const r = musc ? await fetch(`/api/muscima/${encodeURIComponent(musc)}/ink.json`) : await fetch('/api/ink', { method: 'POST', body, headers: { 'Content-Type': 'application/octet-stream' } });
			if (!r.ok) { let m = r.statusText; try { m = (await r.json()).error; } catch (e) { /* corp ne-JSON */ } throw new Error(m); }
			const j = await r.json();
			if (S.image !== img) return;
			S.ink = new Map(j.items.map((it) => [inkKey(it.source, it.id), it])); S.inkFor = img;
			renderInk();
		} catch (e) { status('cerneala neexplicată nu s-a putut încărca: ' + e.message, true); }
	}
	function verifyChanged() {
		stage.classList.toggle('verify', verifying());
		if (S.doc) render();
		if (verifying()) loadInk(); else updateLegend();
	}
	async function loadMuscima(key) {
		if (!key || S.busy) return;
		const p = S.muscima.find((x) => x.key === key);
		if (!p) { status('pagina V1 necunoscută: ' + key, true); return; }
		busy(true, `încarc ${p.page}…`);
		try {
			const im = await decodeImage(await (await fetch(p.image)).blob());
			S.ink = null; S.inkFor = null;
			setImage({ name: p.page + '.png', ...im });
			S.musc = { key, img: S.image };
			S.demo = null; $('#demoSel').value = ''; $('#muscSel').value = key;
			const sel = $('#meterSel');
			if (![...sel.options].some((o) => o.value === p.meter)) sel.add(new Option(p.meter, p.meter));
			sel.value = p.meter;
			if (verifying()) loadInk();
			// reconstrucția de pe server: aceeași imagine, același metru, aceiași octeți .idsr ca POST /api/reconstruct
			busy(true, `reconstruiesc ${p.page} (pe server)…`);
			const t0 = performance.now(), img = S.image;
			const r = await fetch(`/api/muscima/${encodeURIComponent(key)}/scene.idsr`);
			if (!r.ok) { let m = r.statusText; try { m = (await r.json()).error; } catch (e) { /* corp ne-JSON */ } throw new Error(m); }
			const bytes = new Uint8Array(await r.arrayBuffer());
			busy(false);
			if (S.image !== img) return;
			if (setDoc(bytes, p.page + '.idsr', false)) status($('#status').textContent + ` · reconstruit pe server, ${Math.round(performance.now() - t0)} ms`);
			S.viewFor = img;
		} catch (e) { busy(false); status('pagina V1: ' + e.message, true); }
	}
	async function loadMuscimaList() {
		try {
			S.muscima = await (await fetch('/api/muscima')).json();
			const sel = $('#muscSel');
			for (const p of S.muscima) sel.add(new Option(`${p.key} · ${p.meter}`, p.key));
			const want = new URLSearchParams(location.search).get('pagina');
			if (want) { $('#chkVerify').checked = true; verifyChanged(); await loadMuscima(want); }
		} catch (e) { /* serverul nu răspunde: mesajul îl dă lista demo-urilor */ }
	}

	// ------------------------------------------------------------------ randarea 1:1
	function clear(g) { while (g.firstChild) g.removeChild(g.firstChild); }
	function symGroup(parent, kind, id, verdict, extraClass) {
		const g = el('g', { class: 'symg' + (verdict && verdict !== 'dovedit' && verdict !== 'consistent' ? ' v-' + verdict : '') + (extraClass ? ' ' + extraClass : ''), 'data-kind': kind, 'data-id': id }, parent);
		return g;
	}
	function line(g, x1, y1, x2, y2, w, cls = 'sym') { return el('line', { x1, y1, x2, y2, 'stroke-width': w, class: cls, stroke: 'currentColor', fill: 'none' }, g); }

	function render() {
		const d = S.doc;
		for (const k in L) clear(L[k]);
		if (!S.idx.F) { renderLabels(); return; }
		const thin = Math.max(0.6, ...d.head.staves.map((s) => s.thickness || 0));
		const ov = headOverrides();

		// benzile măsurilor
		for (const m of d.musc.measures) {
			const v = S.idx.verdict.get(m.id), verdict = v ? v.verdict : 'nedeterminat', st = S.idx.staff.get(m.staff);
			const [u1, u2] = measureU(m), mg = st.S * 1.1;
			const [a1, b1] = staffSpanV(m.staff, u1, mg), [a2, b2] = staffSpanV(m.staff, u2, mg);
			const pts = [P(u1, a1), P(u2, a2), P(u2, b2), P(u1, b1)];
			el('polygon', { points: pts.map((p) => p.join(',')).join(' '), class: 'band b-' + verdict + (S.sel && S.sel.kind === 'measure' && S.sel.id === m.id ? ' selected' : ''), 'data-kind': 'measure', 'data-id': m.id }, L.bands);
			const lp = P(u1 + (u2 - u1) * 0.02, a1 - st.S * 0.2);
			const t = el('text', { x: lp[0], y: lp[1], class: 'bandlabel', 'font-size': st.S * 0.6 }, L.bands);
			t.textContent = `${m.index + 1}${v ? ' · ' + (verifying() ? verifyLabel(v) : v.verdict) : ''}`;
		}
		renderInk();
		// liniile portativelor: primitivele fiecărui rând, cu grosimea lor
		for (const sl of d.geom.staffLines) for (const row of sl.rows) for (const p of row.pieces)
			el('polyline', { points: p.points.map((q) => q.join(',')).join(' '), 'stroke-width': p.thickness || thin, class: 'staffline', stroke: 'currentColor', fill: 'none' }, L.digi);
		// barele
		for (const b of d.geom.bars) {
			const g = symGroup(L.digi, 'bar', b.id, null);
			line(g, b.x1, b.y1, b.x2, b.y2, b.thickness || thin);
			line(g, b.x1, b.y1, b.x2, b.y2, 10, 'hit');
		}
		// grinzile: libere, de la un capăt la altul, cu grosimea lor
		for (const b of d.geom.beams) {
			const g = symGroup(L.digi, 'beam', b.id, b.stems.length ? verdictOfStem(b.stems[0]) : null);
			line(g, b.x1, b.y1, b.x2, b.y2, b.thickness || thin);
			line(g, b.x1, b.y1, b.x2, b.y2, 10, 'hit');
		}
		// tijele: ambele capete
		for (const s of d.geom.stems) {
			const g = symGroup(L.digi, 'stem', s.id, verdictOfStem(s.id), altsOf('stem', s.id).length ? 'hasalt' : '');
			line(g, s.x1, s.y1, s.x2, s.y2, s.thickness || thin);
			line(g, s.x1, s.y1, s.x2, s.y2, 10, 'hit');
		}
		// capetele: elipsa momentelor (rx, ry = 2√λ). Un cap plin = elipsa lui; un cap gol (inel) se desenează pe linia lui
		// mediană, la rx/√2, ry/√2 (pentru puncte pe un inel subțire, 2√λ = √2 × semiaxa), cu grosimea liniilor portativului
		for (const h of d.geom.heads) {
			const fill = ov.fill.get(h.id) || h.fill, alt = ov.fill.has(h.id);
			const g = symGroup(L.digi, 'head', h.id, verdictOfHead(h.id), (alt ? 'altmark' : '') + (ov.dim.has(h.id) ? ' dimmed' : ''));
			if (ov.dim.has(h.id)) g.setAttribute('opacity', '0.3');
			const deg = (h.angle * 180) / Math.PI, k = h.fill === 'gol' ? Math.SQRT1_2 : 1, rx = h.rx * k, ry = h.ry * k;
			const tr = `rotate(${deg} ${h.x} ${h.y})`;
			if (fill === 'plin') el('ellipse', { cx: h.x, cy: h.y, rx, ry, transform: tr, class: 'sym fill' + (alt ? ' altmark' : ''), fill: 'currentColor', stroke: alt ? 'currentColor' : 'none' }, g);
			else el('ellipse', { cx: h.x, cy: h.y, rx, ry, transform: tr, class: 'sym ring' + (alt ? ' altmark' : ''), fill: 'none', stroke: 'currentColor', 'stroke-width': thin }, g);
			el('ellipse', { cx: h.x, cy: h.y, rx: Math.max(rx, ry), ry: Math.max(rx, ry), class: 'hitfill' }, g);
		}
		renderAlts();
		renderLabels();
		applySelection();
	}

	// vizualul citirilor alternative alese
	function renderAlts() {
		clear(L.alt);
		const d = S.doc;
		d.ambg.alternatives.forEach((a, i) => {
			const r = altReading(i);
			if (a.kind === 'grindă-ambiguă' && r === 'grindă pe linie') {
				// grinda „pe linie”: aceeași cerneală a liniei de portativ, între capetele libere ale tijelor semnalului
				const ends = a.stems.map((sid) => S.idx.stem.get(sid)).filter(Boolean).map((s) => (s.headEnd === 0 ? [s.x2, s.y2] : [s.x1, s.y1])).sort((p, q) => Uof(p[0], p[1]) - Uof(q[0], q[1]));
				if (ends.length >= 2) {
					const st = S.idx.staff.get(S.idx.stem.get(a.stems[0]).staff);
					el('polyline', { points: ends.map((p) => p.join(',')).join(' '), class: 'altbeam', 'stroke-width': st.S * 0.35, 'data-kind': 'alt', 'data-id': i }, L.alt);
				}
			}
			if (a.kind === 'cap-sau-acord' && r === 'un cap' && a.heads.length >= 2) {
				const hs = a.heads.map((h) => S.idx.head.get(h)).filter(Boolean);
				const U = hs.reduce((s, h) => s + Uof(h.x, h.y), 0) / hs.length, staff = hs[0].staff;
				const V = a.altPos.length ? posV(staff, U, a.altPos[0]) : hs.reduce((s, h) => s + Vof(h.x, h.y), 0) / hs.length;
				const [x, y] = P(U, V), rx = Math.max(...hs.map((h) => h.rx)), ry = Math.max(...hs.map((h) => h.ry)), deg = (hs[0].angle * 180) / Math.PI;
				el('ellipse', { cx: x, cy: y, rx, ry, transform: `rotate(${deg} ${x} ${y})`, class: 'althead', 'stroke-width': S.idx.staff.get(staff).S * 0.12 }, L.alt);
			}
			if (a.kind === 'contradicție-umplere') {
				const h = S.idx.head.get(a.heads[0]);
				if (h) {
					const st = S.idx.staff.get(h.staff), t = el('text', { x: h.x + h.rx * 1.2, y: h.y - h.ry * 1.4, class: 'durlabel', 'font-size': st.S * 0.8 }, L.alt);
					t.textContent = r.split(' (')[0];
				}
			}
		});
	}

	// etichetele cu durata exactă a fiecărui eveniment (valoarea reală, altfel nominală, altfel opțiunile)
	function renderLabels() {
		clear(L.labels);
		if (!$('#chkLabels').checked || !S.idx.F) return;
		for (const e of S.doc.musc.events) {
			const st = S.idx.staff.get(e.staff);
			if (!st) continue;
			const U = eventU(e), [, vb] = staffSpanV(e.staff, U, st.S * 1.9), [x, y] = P(U, vb);
			const t = el('text', { x, y, class: 'durlabel', 'font-size': st.S * 0.75, 'text-anchor': 'middle' }, L.labels);
			t.textContent = e.kind === 'nimic' ? EVENT_MARK.nimic : EVENT_MARK[e.kind] + (e.value || e.duration || (e.options.length ? e.options.join('|') : '?'));
		}
	}

	function applySelection() {
		for (const n of svg.querySelectorAll('.selected')) n.classList.remove('selected');
		if (!S.sel) return;
		const mark = (kind, id) => { for (const n of svg.querySelectorAll(`[data-kind="${kind}"][data-id="${id}"]`)) n.classList.add('selected'); };
		mark(S.sel.kind, S.sel.id);
		if (!S.idx) return;
		if (S.sel.kind === 'head') { const e = S.idx.eventOfHead.get(S.sel.id); if (e && e.stem !== null) mark('stem', e.stem); }
		if (S.sel.kind === 'stem') { const e = S.idx.eventOfStem.get(S.sel.id); if (e) for (const h of e.heads) mark('head', h); }
		if (S.sel.kind === 'measure') { const m = S.idx.measure.get(S.sel.id); for (const eid of m.events) { const e = S.idx.event.get(eid); if (e.stem !== null) mark('stem', e.stem); for (const h of e.heads) mark('head', h); } }
	}

	// ------------------------------------------------------------------ vizorul: zoom / pan / microscop
	// pagina = documentul, altfel imaginea (ex. reconstrucția a eșuat, dar Stratul 1 brut se poate vedea)
	function pageSize() { if (S.doc) return [S.doc.file.width, S.doc.file.height]; if (S.image) return [S.image.width, S.image.height]; return null; }
	// fundalul: pagina, pixelii originalului (doar cei vizibili, fără netezire de la 100 % în sus) și grila pixelilor.
	// Convenția: centrul pixelului i e la i; pixelul acoperă [i − 0.5, i + 0.5]. Ecran (px CSS) = (lume − v) · s.
	function drawBase() {
		const r = stage.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
		const cw = Math.max(1, Math.round(r.width * dpr)), ch = Math.max(1, Math.round(r.height * dpr));
		if (base.width !== cw || base.height !== ch) { base.width = cw; base.height = ch; }
		bctx.setTransform(1, 0, 0, 1, 0, 0);
		bctx.clearRect(0, 0, cw, ch);
		const pg = pageSize();
		if (!pg) return;
		const [W, H] = pg, v = S.view, k = v.s * dpr;
		const X = (x) => (x - v.x) * k, Y = (y) => (y - v.y) * k;
		const x0 = Math.max(0, X(-0.5)), y0 = Math.max(0, Y(-0.5)), x1 = Math.min(cw, X(W - 0.5)), y1 = Math.min(ch, Y(H - 0.5));
		if (x1 <= x0 || y1 <= y0) return;
		bctx.fillStyle = S.mode === 'digi' ? PAPER : PAGE_DARK;
		bctx.fillRect(x0, y0, x1 - x0, y1 - y0);
		const img = S.mode !== 'digi' && S.image && S.image.canvas && S.image.width === W && S.image.height === H ? S.image.canvas : null;
		// pixelii vizibili [i0, i1) × [j0, j1)
		const i0 = Math.max(0, Math.floor(v.x + 0.5)), j0 = Math.max(0, Math.floor(v.y + 0.5));
		const i1 = Math.min(W, Math.ceil(v.x + r.width / v.s + 0.5)), j1 = Math.min(H, Math.ceil(v.y + r.height / v.s + 0.5));
		if (img && i1 > i0 && j1 > j0) {
			bctx.imageSmoothingEnabled = v.s < 1; // micșorare: medie; mărire: pătrățele exacte (cel mai apropiat pixel)
			bctx.imageSmoothingQuality = 'high';
			bctx.drawImage(img, i0, j0, i1 - i0, j1 - j0, X(i0 - 0.5), Y(j0 - 0.5), (i1 - i0) * k, (j1 - j0) * k);
		}
		// grila: câte o linie de 1 px de dispozitiv pe fiecare margine de pixel (i − 0.5), mai apăsată la fiecare 10 pixeli
		if ($('#chkGrid').checked && v.s >= GRID_MIN && i1 > i0 && j1 > j0) {
			const a = Math.min(0.55, 0.22 + (v.s - GRID_MIN) / 120);
			for (const strong of [false, true]) {
				bctx.beginPath();
				for (let i = i0; i <= i1; i++) if ((i % 10 === 0) === strong) { const x = Math.round(X(i - 0.5)) + 0.5; bctx.moveTo(x, y0); bctx.lineTo(x, y1); }
				for (let j = j0; j <= j1; j++) if ((j % 10 === 0) === strong) { const y = Math.round(Y(j - 0.5)) + 0.5; bctx.moveTo(x0, y); bctx.lineTo(x1, y); }
				bctx.lineWidth = 1;
				bctx.strokeStyle = strong ? `rgba(76,194,255,${Math.min(0.8, a * 1.5)})` : `rgba(128,128,128,${a})`;
				bctx.stroke();
			}
		}
	}
	const fmtZoom = (s) => { const p = s * 100; return (p >= 100 ? Math.round(p).toLocaleString('ro-RO') : p >= 10 ? p.toFixed(1) : p.toFixed(2)) + '%'; };
	function applyView() {
		const r = stage.getBoundingClientRect(), v = S.view;
		svg.setAttribute('viewBox', `${v.x} ${v.y} ${r.width / v.s} ${r.height / v.s}`);
		drawBase();
		$('#zoomVal').textContent = 'zoom ' + fmtZoom(v.s) + (v.s >= GRID_MIN ? ' · microscop' : '');
		stage.classList.toggle('micro', v.s >= GRID_MIN);
		if (lastPointer) showPixel(lastPointer.x, lastPointer.y);
	}
	function fitScale() {
		const pg = pageSize(), r = stage.getBoundingClientRect(), pad = 24;
		if (!pg) return 1;
		return Math.max(1e-4, Math.min((r.width - 2 * pad) / (pg[0] || 1), (r.height - 2 * pad) / (pg[1] || 1)));
	}
	const zoomMin = () => Math.min(0.02, fitScale() / 2);
	function fit() {
		const pg = pageSize();
		if (!pg) return;
		const r = stage.getBoundingClientRect(), [W, H] = pg, s = fitScale();
		S.view = { s, x: -0.5 + W / 2 - r.width / s / 2, y: -0.5 + H / 2 - r.height / s / 2 };
		applyView();
	}
	function centerOn(x, y) { const r = stage.getBoundingClientRect(); S.view.x = x - r.width / S.view.s / 2; S.view.y = y - r.height / S.view.s / 2; applyView(); }
	// zoom cu punctul (mx, my) al ecranului fix (sub cursor), limitat la [zoomMin, 500×]
	function zoomAt(mx, my, factor) {
		const px = S.view.x + mx / S.view.s, py = S.view.y + my / S.view.s;
		S.view.s = Math.min(ZOOM_MAX, Math.max(zoomMin(), S.view.s * factor));
		S.view.x = px - mx / S.view.s; S.view.y = py - my / S.view.s;
		applyView();
	}
	// (pentru teste și scurtături) zoom absolut s, centrat pe punctul (x, y) al paginii
	function zoomTo(x, y, s) { S.view.s = Math.min(ZOOM_MAX, Math.max(zoomMin(), s)); centerOn(x, y); }
	stage.addEventListener('wheel', (ev) => {
		if (!pageSize()) return;
		ev.preventDefault();
		const r = stage.getBoundingClientRect();
		zoomAt(ev.clientX - r.left, ev.clientY - r.top, Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.0015)));
	}, { passive: false });
	// pixelul de sub cursor: coordonata (x, y), RGBA exact din imaginea sursă și griul motorului
	// (lines::toGray: y = (0.299 R + 0.587 G + 0.114 B) / 255, compus pe alb cu alfa, păstrat ca float32)
	let lastPointer = null;
	function showPixel(mx, my) {
		const pg = pageSize(), out = $('#pixel');
		if (!pg) { out.textContent = '–'; return; }
		const x = S.view.x + mx / S.view.s, y = S.view.y + my / S.view.s, px = Math.floor(x + 0.5), py = Math.floor(y + 0.5);
		if (px < 0 || py < 0 || px >= pg[0] || py >= pg[1]) { out.textContent = `(${fmt(x, 2)}, ${fmt(y, 2)}) · în afara paginii`; return; }
		const img = S.image;
		if (!img || !img.rgba || img.width !== pg[0] || img.height !== pg[1]) { out.textContent = `pixel (${px}, ${py}) · fără imaginea sursă`; return; }
		const o = 4 * (py * img.width + px), R = img.rgba[o], G = img.rgba[o + 1], B = img.rgba[o + 2], A = img.rgba[o + 3];
		const a = A / 255, g = Math.fround(((0.299 * R + 0.587 * G + 0.114 * B) / 255) * a + (1 - a));
		out.textContent = `pixel (${px}, ${py}) · RGB ${R} ${G} ${B}${A !== 255 ? ' · A ' + A : ''} · gri ${(g * 255).toFixed(3)} (motor ${g.toPrecision(7)})`;
	}
	let drag = null;
	// (telefon) două degete = zoom în jurul mijlocului lor; un deget = pan, ca mouse-ul
	const fingers = new Map();
	let pinch = null;
	const pinchState = () => { const [a, b] = [...fingers.values()], r = stage.getBoundingClientRect(); return { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top }; };
	stage.addEventListener('pointerdown', (ev) => {
		if (ev.button !== 0) return;
		if (ev.pointerType === 'touch') {
			fingers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
			if (fingers.size === 2) { drag = null; stage.classList.remove('panning'); pinch = pinchState(); stage.setPointerCapture(ev.pointerId); return; }
			if (fingers.size > 2) return;
		}
		drag = { x: ev.clientX, y: ev.clientY, vx: S.view.x, vy: S.view.y, moved: false, target: ev.target };
		stage.setPointerCapture(ev.pointerId);
	});
	const liftFinger = (ev) => { fingers.delete(ev.pointerId); if (fingers.size < 2) pinch = null; };
	stage.addEventListener('pointercancel', (ev) => { liftFinger(ev); drag = null; stage.classList.remove('panning'); });
	stage.addEventListener('pointermove', (ev) => {
		if (fingers.has(ev.pointerId)) fingers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
		if (pinch && fingers.size === 2) {
			const q = pinchState();
			if (pinch.d > 0 && pageSize()) { S.view.x -= (q.mx - pinch.mx) / S.view.s; S.view.y -= (q.my - pinch.my) / S.view.s; zoomAt(q.mx, q.my, q.d / pinch.d); }
			pinch = q;
			return;
		}
		const r = stage.getBoundingClientRect();
		lastPointer = { x: ev.clientX - r.left, y: ev.clientY - r.top };
		if (!drag) { showPixel(lastPointer.x, lastPointer.y); return; }
		const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
		if (!drag.moved && Math.hypot(dx, dy) > 4) { drag.moved = true; stage.classList.add('panning'); }
		if (drag.moved) { S.view.x = drag.vx - dx / S.view.s; S.view.y = drag.vy - dy / S.view.s; applyView(); }
	});
	stage.addEventListener('pointerleave', () => { if (!drag) { lastPointer = null; $('#pixel').textContent = '–'; } });
	stage.addEventListener('pointerup', (ev) => {
		liftFinger(ev);
		if (!drag) return;
		const d = drag; drag = null;
		stage.classList.remove('panning');
		if (d.moved || !pageSize()) return;
		const t = d.target.closest && d.target.closest('[data-kind]');
		if (t && t.dataset.kind !== 'alt') select(t.dataset.kind, Number(t.dataset.id));
		else select(null);
	});
	// orice schimbare a dimensiunii scenei (fereastra, bara de jos ruptă pe două rânduri…): canvas-ul și viewBox-ul se
	// recalculează împreună, altfel canvas-ul ar fi întins de CSS și pixelii n-ar mai cădea sub geometrie
	new ResizeObserver(() => { if (pageSize()) applyView(); else drawBase(); }).observe(stage);

	// ------------------------------------------------------------------ Stratul 1 brut (POST /api/debug-s1)
	// doar desenat: axa fiecărei primitive (1.25 px pe ecran, oricât de mare e zoom-ul), capetele ei (puncte de 6 px),
	// banda grosimii motorului (translucidă, în unitățile pixelilor); graful: mase (exact pixelii lor procesați),
	// muchii, noduri colorate după tip. Nimic nu se deduce aici.
	const s1Wanted = () => $('#chkS1Lines').checked || $('#chkS1Graph').checked;
	function s1Index(D) {
		const I = { line: new Map(), node: new Map(), edge: new Map(), mass: new Map(), edgesOfLine: new Map() };
		for (const l of D.lines) I.line.set(l.id, l);
		if (D.graph) {
			for (const n of D.graph.nodes) I.node.set(n.id, n);
			for (const e of D.graph.edges) { I.edge.set(e.id, e); for (const id of e.lineIds) { if (!I.edgesOfLine.has(id)) I.edgesOfLine.set(id, []); I.edgesOfLine.get(id).push(e.id); } }
			for (const m of D.graph.masses) I.mass.set(m.id, m);
		}
		return I;
	}
	async function loadS1() {
		const img = S.image;
		if (!img || !img.rgba) { status('Stratul 1 brut cere imaginea sursă (încarcă o imagine, un demo, sau atașeaz-o cu „Imagine pentru suprapunere”)', true); return; }
		if (S.s1 && S.s1.img === img) { renderS1(); return; }
		S.s1 = { img, data: null, idx: null, loading: true };
		status('Stratul 1 brut: rulez motorul (--batch, fără inspect)…');
		const t0 = performance.now();
		try {
			const body = new Blob([JSON.stringify({ width: img.width, height: img.height, format: 'rgba8' }) + '\n', img.rgba]);
			const r = await fetch('/api/debug-s1', { method: 'POST', body, headers: { 'Content-Type': 'application/octet-stream' } });
			if (!r.ok) { let m = r.statusText; try { m = (await r.json()).error; } catch (e) { /* corp ne-JSON */ } throw new Error(m); }
			const data = await r.json();
			if (!S.s1 || S.s1.img !== img) return; // între timp s-a schimbat imaginea
			S.s1.data = data; S.s1.idx = s1Index(data); S.s1.loading = false;
			renderS1();
			const c = data.counts, st = data.stats;
			status(`Stratul 1 brut: ${c.lines} linii · ${c.nodes} noduri · ${c.edges} muchii · ${c.masses} mase${st.scale !== 1 ? ` · motorul a lucrat micșorat ${fmt(st.scale, 3)}× (${st.scaleReason})` : ''} · motor ${r.headers.get('X-IDSR-Engine-Ms') || '?'} ms, total ${Math.round(performance.now() - t0)} ms`);
			inspector();
		} catch (e) {
			if (S.s1 && S.s1.img === img) S.s1 = null;
			status('Stratul 1 brut: ' + e.message + (location.protocol === 'file:' ? ' (pornește serverul — node app/server/server.js)' : ''), true);
		}
	}
	const pts = (a) => { let o = ''; for (let i = 0; i + 1 < a.length; i += 2) o += (i ? ' ' : '') + a[i] + ',' + a[i + 1]; return o; };
	const dot = (g, x, y, cls) => el('path', { d: `M${x} ${y}h0`, class: cls }, g); // segment de lungime 0 cu capăt rotund = punct de mărime fixă
	const tip = (g, text) => { const t = el('title', {}, g); t.textContent = text; };
	function renderS1() {
		for (const k in L1) clear(L1[k]);
		const D = S.s1 && S.s1.data;
		if (!D) return;
		if ($('#chkS1Lines').checked) for (const l of D.lines) {
			const g = el('g', { class: 's1g' + (l.hidden ? ' s1hidden' : ''), 'data-kind': 's1line', 'data-id': l.id }, L1.lines);
			tip(g, `S1 linie ${l.id} · ${l.type}${l.closed ? ' închisă' : ''} · L ${fmt(l.length)} · grosime ${fmt(l.thickness)} · unghi ${fmt(l.angle, 3)}°`);
			const straight = l.type === 'straight', P2 = straight ? l.seg : l.points, tag = straight ? 'line' : (l.closed ? 'polygon' : 'polyline');
			const geo = straight ? { x1: l.seg[0], y1: l.seg[1], x2: l.seg[2], y2: l.seg[3] } : { points: pts(P2) };
			if (straight && l.length > 0) {
				// grosimea motorului: conturul benzii (marginile la ± grosime / 2 de axă), linie subțire — nu acoperă pixelii
				const ux = (l.seg[2] - l.seg[0]) / l.length, uy = (l.seg[3] - l.seg[1]) / l.length, h = l.thickness / 2, nx = -uy * h, ny = ux * h;
				el('polygon', { points: pts([l.seg[0] + nx, l.seg[1] + ny, l.seg[2] + nx, l.seg[3] + ny, l.seg[2] - nx, l.seg[3] - ny, l.seg[0] - nx, l.seg[1] - ny]), class: 's1outline' }, g);
			} else el(tag, Object.assign({ class: 's1band', 'stroke-width': l.thickness }, geo), g); // curbă: bandă translucidă, ascunsă în microscop
			el(tag, Object.assign({ class: 's1axis' }, geo), g);
			const n = P2.length;
			dot(g, P2[0], P2[1], 's1dot');
			if (!l.closed) dot(g, P2[n - 2], P2[n - 1], 's1dot');
			el(tag, Object.assign({ class: 's1hit' }, geo), g);
		}
		if ($('#chkS1Graph').checked && D.graph) {
			const hx = (D.stats.scaleX || 1) / 2, hy = (D.stats.scaleY || 1) / 2;
			for (const m of D.graph.masses) {
				let d = '';
				for (let i = 0; i + 2 < m.runs.length; i += 3) { const y = m.runs[i], a = m.runs[i + 1] - hx, b = m.runs[i + 2] + hx; d += `M${a} ${y - hy}H${b}V${y + hy}H${a}Z`; }
				const p = el('path', { d, class: 's1mass', 'data-kind': 's1mass', 'data-id': m.id }, L1.masses);
				tip(p, `S1 masă ${m.id} · arie ${fmt(m.area)} · găuri ${m.holes} · ${m.nodes.length} noduri · ${m.lobes.length} lobi`);
				for (const q of m.lobes) el('circle', { cx: q.x, cy: q.y, r: q.r, class: 's1lobe' }, L1.masses);
			}
			for (const e of D.graph.edges) {
				const g = el('g', { 'data-kind': 's1edge', 'data-id': e.id }, L1.edges);
				tip(g, `S1 muchie ${e.id} · noduri ${e.a} → ${e.b} · L ${fmt(e.length)} · linii ${e.lineIds.join(', ') || '–'}`);
				el('polyline', { points: pts(e.points), class: 's1axis' }, g);
				el('polyline', { points: pts(e.points), class: 's1hit' }, g);
			}
			for (const n of D.graph.nodes) {
				const g = el('g', { class: 'nk-' + n.kind, 'data-kind': 's1node', 'data-id': n.id }, L1.nodes);
				tip(g, `S1 nod ${n.id} · ${n.kind} · grad ${n.degree} · lățime ${fmt(n.width)} · (${fmt(n.x)}, ${fmt(n.y)})`);
				dot(g, n.x, n.y, 's1dot s1node');
			}
		}
		applySelection();
	}
	function s1Changed() {
		if (!s1Wanted()) { for (const k in L1) clear(L1[k]); return; }
		if (S.s1 && S.s1.img === S.image && S.s1.data) renderS1(); else loadS1();
	}

	// ------------------------------------------------------------------ inspectorul
	const NAMES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
	function pitchOf(n) {
		const cl = S.idx.clef.get(n.staff);
		if (!cl || !['fa-4', 'sol-2'].includes(cl.clef)) return null;
		const D = (cl.clef === 'fa-4' ? 22 : 34) + n.step, o = Math.floor(D / 7), l = D - 7 * o;
		return { name: NAMES[l] + o + ' (provizoriu)', midi: 12 * (o + 1) + [0, 2, 4, 5, 7, 9, 11][l] };
	}
	const DUR = { '4': 'notă întreagă', '3': 'doime cu punct', '2': 'doime', '3/2': 'pătrime cu punct', '1': 'pătrime', '3/4': 'optime cu punct', '1/2': 'optime', '1/4': 'șaisprezecime', '1/8': 'treizecidoime' };
	const durTxt = (r) => (r === null || r === undefined ? '–' : `${r}${DUR[r] ? ' <span class="muted">(' + DUR[r] + ')</span>' : ''}`);
	const pill = (v) => `<span class="pill v-${esc(v)}">${esc(v)}</span>`;
	const link = (kind, id, text) => `<a href="#" data-sel="${kind}:${id}">${esc(text !== undefined ? text : kind + ' ' + id)}</a>`;
	const kv = (rows) => `<div class="kv">${rows.filter(Boolean).map(([k, v]) => `<div>${esc(k)}</div><div>${v}</div>`).join('')}</div>`;
	const jsonBlock = (o) => `<pre class="json">${esc(JSON.stringify(o, null, 1))}</pre>`;
	// (2f) elementele neexplicate ale straturilor de dedesubt: sursa și id-ul, rolul în verdict, contactele cu tijele și
	// obiectele de ritm atinse (cu legături în inspector)
	const ROLE_NOTE = { 'blochează': 'atinge un obiect de ritm al măsurii (regula a2)', 'neexplicat': 'contează doar cu lipsă / exces (regula b)', 'scutit': 'pe capătul liber al unei tije cu grindă-ambiguă, sau cerneala unei ipoteze steag / punct încă nehotărâte', 'explicat': 'clasificat prin incidență, sau ipoteza lui steag / punct aleasă de ecuație' };
	const uTable = (L) => '<table class="t"><tr><th>element</th><th>rol</th><th>contacte pe tije</th><th>atinge</th></tr>' + L.map((u) => {
		const what = `${esc(u.source)} ${u.id}${u.kind ? ' · ' + esc(u.kind) : ''}${u.class ? ' · <span class="muted">' + esc(u.class) + '</span>' : ''}${u.var !== null && u.var !== undefined ? ' · <span class="muted">ipoteza var ' + u.var + '</span>' : ''}`;
		const cs = u.contacts.map((c) => `${link('stem', c.stem, 'tija ' + c.stem)} @${esc(c.at)}${u.exempt.includes(c.stem) && c.at === 'liber' ? ' <span class="muted">(scutit)</span>' : ''}`).join(', ');
		const tc = [].concat(u.heads.map((h) => link('head', h, 'cap ' + h)), u.stems.map((t) => link('stem', t, 'tija ' + t)), u.beams.map((b) => link('beam', b, 'grinda ' + b))).join(', ');
		return `<tr><td>${what}</td><td><span class="pill r-${esc(u.role)}" title="${esc(ROLE_NOTE[u.role] || '')}">${esc(u.role)}</span></td><td>${cs || '<span class="muted">–</span>'}</td><td>${tc || '<span class="muted">–</span>'}</td></tr>`;
	}).join('') + '</table>';
	const uCount = (L) => L.filter((u) => u.role === 'blochează' || u.role === 'neexplicat').length;

	function measureName(mid) { const m = S.idx.measure.get(mid); return m ? `măsura ${m.index + 1} (portativ ${m.staff})` : `măsura ${mid}`; }
	// (SYST) structura sistemelor, cum e în fișier: nimic recalculat
	const CHECK_PILL = { 'egale': 'dovedit', 'diferite': 'contradicție', 'nedecis': 'ambiguu', 'neverificat': 'necitit', 'fără-pereche': 'gol' };
	const provPill = (x) => `<span class="pill ${x === 'cerneală' ? 'v-dovedit' : 'v-ambiguu'}" title="${x === 'cerneală' ? 'bare comune tuturor portativelor' : 'a i-a bară proprie a fiecărui portativ: aliniere prin ORDINE, nu prin cerneală'}">${esc(x)}</span>`;
	function clefSummary(d) {
		const by = new Map();
		for (const c of d.perf.clefs) { const k = `${c.clef} — ${c.status}`; by.set(k, (by.get(k) || 0) + 1); }
		return [...by].map(([k, n]) => `${esc(k)} <span class="muted">(${n} portative)</span>`).join(' · ') + ' <span class="muted">· nicio cheie citită din cerneală, niciuna dedusă din poziție</span>';
	}
	function columnTxt(c, self) {
		const others = c.measures.map((m) => (m.measure === null ? `<span class="muted">portativ ${m.staff}: fără măsură</span>` : m.measure === self ? `<b>${esc(measureName(m.measure))}</b>` : link('measure', m.measure, measureName(m.measure)))
			+ (m.excluded ? ` <span class="muted">(scoasă: ${esc(m.excluded)})</span>` : m.totals.length ? ` <span class="muted">Σ ${esc(m.totals.join(' | '))}</span>` : ''));
		return `${c.index + 1} a sistemului ${c.system} · ${provPill(c.alignment)} <span class="muted">(stânga ${esc(c.proof[0])}, dreapta ${esc(c.proof[1])})</span> · <span class="pill v-${CHECK_PILL[c.check]}">${esc(c.check)}</span>${c.common.length ? ` <span class="muted">comun ${esc(c.common.join(' | '))}</span>` : ''}<br>${others.join('<br>')}`;
	}
	function ambTxt(a) {
		const v = a.var === null ? null : S.doc.ambg.variables.find((x) => x.id === a.var);
		const val = !v ? '<span class="muted">fără variabilă (evenimentul nu e citibil sau n-are măsură)</span>' : v.value === null ? `<span class="pill v-ambiguu">nehotărât</span> <span class="muted">(var ${v.id}: ${esc(v.readings.join(' / '))})</span>` : `var ${v.id} = ${v.value}: <b>${esc(v.readings[v.value])}</b>`;
		const ev = a.events.map((e) => `ev. ${e.event}: A ${e.measures[0] === null ? '–' : link('measure', e.measures[0], measureName(e.measures[0]))} · B ${e.measures[1] === null ? '<span class="muted">nicio măsură în aceeași coloană</span>' : link('measure', e.measures[1], measureName(e.measures[1]))}`);
		return `portativul ${a.staves[0]} (citirea dată) sau ${a.staves[1]} · ${val}${ev.length ? '<br>' + ev.join('<br>') : ''}`;
	}
	function systemsBlock(d) {
		const y = d.syst;
		if (!d.head.systems.length) return '';
		let html = '<h3>Sistemele (SYST)</h3>';
		for (const sys of d.head.systems) {
			const groups = y.groups.filter((g) => g.system === sys.id), comp = y.compound.filter((g) => g.system === sys.id), cols = y.columns.filter((c) => c.system === sys.id).sort((a, b) => a.index - b.index);
			const bp = y.barOrBracket.filter((b) => b.system === sys.id), amb = y.staffAmbiguous.filter((a) => a.system === sys.id);
			html += `<h4>Sistemul ${sys.id} <span class="muted">· portativele ${esc(sys.staves.join(', '))}</span></h4>` + kv([
				['grupe de bare', groups.map((g) => `portativele ${esc(g.staves.join(','))}: ${g.bars.map((b) => link('bar', b, 'bara ' + b)).join(' ')}`).join('<br>') || '–'],
				comp.length && ['granițe compuse', comp.map((g) => `${g.bars.map((b) => link('bar', b, 'bara ' + b)).join(' + ')} <span class="muted">(portativele ${esc(g.staves.join(','))}: între ele nicio măsură)</span>`).join('<br>')],
				bp.length && ['bară-sau-paranteză', bp.map((b) => `${link('bar', b.bar, 'bara ' + b.bar)} la ${esc(b.edge)} <span class="muted">(granița compusă ${b.compound}; cerneala nu decide)</span>`).join('<br>')],
				amb.length && ['portativ-ambiguu', amb.map((a) => a.heads.map((h) => link('head', h, 'cap ' + h)).join(', ') + ' · ' + ambTxt(a)).join('<br>')],
			]);
			if (cols.length) html += '<table class="t syst-cols"><tr><th>col.</th><th>aliniere</th><th>verificare</th><th>măsuri (portativ: Σ)</th></tr>' + cols.map((c) => `<tr><td class="num">${c.index + 1}</td><td>${provPill(c.alignment)}</td><td><span class="pill v-${CHECK_PILL[c.check]}">${esc(c.check)}</span>${c.common.length ? ` <span class="muted">${esc(c.common.join(' | '))}</span>` : ''}</td><td>${c.measures.map((m) => `${m.staff}: ${m.measure === null ? '<span class="muted">–</span>' : link('measure', m.measure, m.excluded ? 'scoasă (' + m.excluded + ')' : m.totals.join(' | ') || '?')}`).join(' · ')}</td></tr>`).join('') + '</table>';
		}
		return html;
	}
	function eventRows(e) {
		const pitches = e.heads.map((h) => { const n = S.idx.note.get(h); return n && n.step !== null ? (pitchOf(n)?.name || 'treapta ' + n.step) : '?'; }).join(' + ');
		return [
			['eveniment', `${e.id}${e.stem !== null ? ' · ' + link('stem', e.stem, 'tija ' + e.stem) : ' · fără tijă'}`],
			e.kind !== 'notă' && ['fel', `<span class="pill v-${e.kind === 'nedecis' ? 'ambiguu' : 'rezolvat-prin-ecuație'}">${esc(e.kind)}</span> <span class="muted">citire-concurentă · semnalul ${e.symbol}</span>`],
			['capete', e.heads.map((h) => link('head', h, 'cap ' + h)).join(', ') + ` <span class="muted">${esc(pitches)}</span>`],
			['durată nominală', durTxt(e.duration)],
			['valoare reală', durTxt(e.value)],
			e.factor !== '1' && ['factor tuplet', esc(e.factor)],
			e.options.length && ['opțiuni rămase', esc(e.options.join(' · '))],
			e.readings.length > 1 && ['citiri', e.readings.map((r) => `${esc(r.duration)}${r.when.length ? ' <span class="muted">dacă ' + r.when.map((w) => 'var ' + w[0] + '=' + w[1]).join(', ') + '</span>' : ''}${r.ink ? ' <span class="pill v-contradicție">cerneală</span>' : ''}`).join('<br>')],
			e.sources.length && ['surse', esc(e.sources.join(', '))],
			e.why.length && ['necitit pentru că', esc(e.why.join(', '))],
			['grinzi', String(e.beamCount)],
			S.idx.beamDifferences.has(e.id) && ['diferență de grinzi', `<span class="pill v-ambiguu">${S.idx.beamDifferences.get(e.id)}</span>`],
			e.flags > 0 && ['steaguri (ipoteză)', hypTxt(e, 'steag-ambiguu', e.flags === 1 ? '1 steag' : e.flags + ' steaguri')],
			e.dots > 0 && ['puncte (ipoteză)', hypTxt(e, 'punct-ambiguu', e.dots === 1 ? '1 punct' : e.dots + ' puncte')],
			['măsura', e.measure === null ? 'nedelimitat' : link('measure', e.measure, measureName(e.measure))],
		];
	}
	// (Valul 1) o ipoteză de ritm a evenimentului și decizia variabilei ei (Stratul 4)
	function hypTxt(e, kind, what) {
		const v = e.vars.map((id) => S.doc.ambg.variables.find((w) => w.id === id)).find((w) => w && w.kind === kind);
		const dec = !v ? '' : v.value !== null ? `ecuația alege „${esc(v.readings[v.value])}”` : `nehotărât (opțiuni ${esc(v.options.join(', '))})`;
		return `${esc(what)} <span class="muted">${esc(kind)}${v ? ' · var ' + v.id + ' · ' + dec : ''}</span>`;
	}
	function altBlock(i) {
		const a = S.doc.ambg.alternatives[i], cur = altReading(i);
		const v = varOfAlt(a);
		const l4 = v ? (v.value !== null ? `Stratul 4: ecuația alege „${esc(v.readings[v.value])}”` : `Stratul 4: nehotărât (opțiuni ${esc(v.options.join(', '))})`) : '';
		return `<div class="alt"><b>${esc(a.kind)}</b> <span class="muted">semnalul ${a.signal}${a.stems.length ? ' · tije ' + a.stems.join(', ') : ''}${a.heads.length ? ' · capete ' + a.heads.join(', ') : ''}</span>
			${l4 ? `<div class="note">${l4}</div>` : ''}
			<div class="opts">${a.readings.map((r, k) => `<button data-alt="${i}" data-k="${k}" class="${r === cur ? 'on' : ''}">${esc(r)}</button>`).join('')}</div></div>`;
	}

	function s1Summary() {
		const D = S.s1 && S.s1.data;
		if (!D) return S.s1 && S.s1.loading ? '<h3>Stratul 1 brut</h3><p class="note">se încarcă…</p>' : '';
		const st = D.stats, c = D.counts;
		return '<h3>Stratul 1 brut (res.lines + res.graph)</h3>' + kv([
			['primitive', `${c.lines} linii · ${D.lines.filter((l) => l.type !== 'straight').length} curbe`],
			['graf', `${c.nodes} noduri · ${c.edges} muchii · ${c.masses} mase · ${c.gaps} goluri`],
			['scară de lucru', st.scale === 1 ? 'rezoluția originală' : `${fmt(st.scaleX, 4)} × ${fmt(st.scaleY, 4)} (${esc(st.scaleReason)}) · ${st.processedWidth} × ${st.processedHeight}`],
			['polaritate', esc(st.polarity)], ['trăsătura cea mai subțire', st.thinnestStroke === null ? '–' : fmt(st.thinnestStroke)],
			['zgomot / psf', `${fmt(st.noise, 4)} / ${fmt(st.psf, 4)}`], ['timp motor', `${st.msDetect} + ${st.msGroup} ms`],
		]) + '<p class="note">Coordonate în pixelii sursei (centrul pixelului i la i). Nu intră în .idsr.</p>';
	}
	function s1Inspector(kind, id) {
		const D = S.s1 && S.s1.data, I = S.s1 && S.s1.idx;
		if (!D) return '<p class="muted">Stratul 1 brut nu e încărcat: bifează „S1 · Linii brute” sau „S1 · Graf”.</p>';
		const pair = (x, y) => `${fmt(x)}, ${fmt(y)}`;
		if (kind === 's1line') {
			const l = I.line.get(id);
			if (!l) return `<p class="muted">Linia ${id} nu există în res.lines.</p>`;
			const uses = [];
			if (S.doc) {
				for (const sl of S.doc.geom.staffLines) sl.rows.forEach((row, k) => { if (row.pieces.some((p) => p.lineId === id)) uses.push(`rândul ${k} al portativului ${sl.staff}`); });
				for (const b of S.doc.geom.bars) if (b.lineId === id) uses.push(link('bar', b.id, 'bara ' + b.id));
				for (const t of S.doc.geom.stems) if (t.lineId === id) uses.push(link('stem', t.id, 'tija ' + t.id));
				for (const b of S.doc.geom.beams) if (b.lineId === id) uses.push(link('beam', b.id, 'grinda ' + b.id));
			}
			const edges = I.edgesOfLine.get(id) || [];
			return `<h2>S1 · linia ${id} <span class="muted">· ${esc(l.type)}${l.closed ? ' închisă' : ''}${l.hidden ? ' · ascunsă' : ''}${l.skeleton ? ' · din schelet' : ''}</span></h2>` + kv([
				['capăt 1', pair(l.seg[0], l.seg[1])], ['capăt 2', pair(l.seg[2], l.seg[3])],
				['lungime', fmt(l.length)], ['grosime', fmt(l.thickness)], ['unghi', fmt(l.angle, 3) + '° <span class="muted">(0–180, y în sus)</span>'],
				['polaritate', esc(l.polarity)], ['contrast', fmt(l.contrast)], ['abatere max / rms', `${fmt(l.maxDev)} / ${fmt(l.rms)}`],
				['goluri', `${l.gaps} · lungime ${fmt(l.gapLength)}`], ['jetoane', String(l.tokens)], ['puncte', String(l.nPoints)],
				l.circle && ['cerc', `(${pair(l.circle.cx, l.circle.cy)}) r ${fmt(l.circle.r)} · rms ${fmt(l.circle.rms)}`],
				['muchii în graf', edges.length ? edges.map((e) => link('s1edge', e, 'muchia ' + e)).join(', ') : '–'],
				['folosită în GEOM', S.doc ? (uses.join(', ') || '<span class="muted">de niciun simbol</span>') : '<span class="muted">fără document</span>'],
			]);
		}
		if (kind === 's1node') {
			const n = I.node.get(id);
			if (!n) return `<p class="muted">Nodul ${id} nu există.</p>`;
			const edges = D.graph.edges.filter((e) => e.a === id || e.b === id);
			return `<h2>S1 · nodul ${id} <span class="muted">· ${esc(n.kind)}</span></h2>` + kv([
				['poziție', pair(n.x, n.y)], ['grad', String(n.degree)], ['lățime', fmt(n.width)], ['pixeli', String(n.nPixels)],
				['muchii', edges.map((e) => link('s1edge', e.id, 'muchia ' + e.id)).join(', ') || '–'],
				['mase', n.masses.map((m) => link('s1mass', m, 'masa ' + m)).join(', ') || '–'],
				n.through.length && ['treceri', esc(n.through.map((t) => t.join('↔')).join(', '))],
				n.lineIds && ['linii', n.lineIds.map((x) => link('s1line', x, 'linia ' + x)).join(', ')],
			]);
		}
		if (kind === 's1edge') {
			const e = I.edge.get(id);
			if (!e) return `<p class="muted">Muchia ${id} nu există.</p>`;
			const w = e.widths.slice().sort((a, b) => a - b);
			return `<h2>S1 · muchia ${id}</h2>` + kv([
				['noduri', `${link('s1node', e.a, 'nodul ' + e.a)} → ${link('s1node', e.b, 'nodul ' + e.b)}`], ['lungime', fmt(e.length)],
				['puncte', String(e.points.length / 2)], ['lățimi', w.length ? `min ${fmt(w[0])} · mediană ${fmt(w[w.length >> 1])} · max ${fmt(w[w.length - 1])}` : '–'],
				['linii', e.lineIds.map((x) => link('s1line', x, 'linia ' + x)).join(', ') || '–'],
			]);
		}
		if (kind === 's1mass') {
			const m = I.mass.get(id);
			if (!m) return `<p class="muted">Masa ${id} nu există.</p>`;
			return `<h2>S1 · masa ${id}</h2>` + kv([
				['centru', pair(m.x, m.y)], ['arie', fmt(m.area)], ['găuri', String(m.holes)], ['rânduri (runs)', String(m.runs.length / 3)],
				['noduri', m.nodes.map((n) => link('s1node', n, 'nodul ' + n)).join(', ') || '–'],
				['lobi', m.lobes.map((q) => `(${pair(q.x, q.y)}) r ${fmt(q.r)}`).join('<br>') || '–'],
				m.saddles.length && ['șei', m.saddles.map((q) => `${q.a}–${q.b} (${pair(q.x, q.y)}) r ${fmt(q.r)}`).join('<br>')],
				m.through.length && ['treceri', esc(m.through.map((t) => t.join('↔')).join(', '))],
			]);
		}
		return '';
	}
	function inspector() {
		const pane = $('#pane-insp');
		if (S.sel && S.sel.kind.startsWith('s1')) { pane.innerHTML = s1Inspector(S.sel.kind, S.sel.id); return; }
		if (!S.doc) { pane.innerHTML = '<p class="muted">Niciun document.</p>' + s1Summary(); return; }
		if (!S.sel) {
			const d = S.doc, m = d.head.meter;
			pane.innerHTML = `<h2>${esc(S.name || d.head.sourceName || 'document')}</h2>` + kv([
				['pagină', `${d.file.width} × ${d.file.height} ${d.file.precision === 'relative_only' ? 'px (scară relativă)' : 'px · ' + fmt(d.file.width * d.file.mmPerUnit, 1) + ' × ' + fmt(d.file.height * d.file.mmPerUnit, 1) + ' mm (' + esc(d.file.precision) + ')'}`],
				['portative', String(d.head.staves.length)], ['sisteme', String(d.head.systems.length)],
				['metru', m.known ? `${esc(m.T)} pătrimi · ${esc(m.source)}${m.num ? ' (' + m.num + '/' + m.den + ')' : ''}` : `necunoscut <span class="muted">(${esc(m.reason)})</span>`],
				['măsuri', String(d.musc.measures.length)], ['evenimente', String(d.musc.events.length)],
				['alternative S3', String(d.ambg.alternatives.length)], ['variabile S4', String(d.ambg.variables.length)],
				['redare', `${d.perf.notes.length} note · ${esc(d.perf.total)} pătrimi · ${fmt(d.perf.totalSec, 2)} s la 120 BPM · sincronizată pe coloane`],
				['chei', clefSummary(d)],
				!d.ambg.ok && ['Stratul 4', `<span class="pill v-contradicție">eroare</span> ${esc(d.ambg.error)}`],
			]) + (S.idx.beamDifferences.size ? '<h3>Grinzi cu număr diferit în desen și în eveniment</h3>' + [...S.idx.beamDifferences].map(([id, diff]) => {
				const stem = S.idx.event.get(id).stem;
				return link('stem', stem, 'Tija ' + stem) + ' · ' + diff;
			}).join('<br>') : '') + systemsBlock(d) + (d.ambg.alternatives.length ? '<h3>Alternativele Stratului 3</h3>' + d.ambg.alternatives.map((a, i) => altBlock(i)).join('') : '')
				+ (d.ambg.staffSignals.length || d.ambg.scoreSignals.length ? '<h3>Semnale</h3>' + jsonBlock(d.ambg.staffSignals.concat(d.ambg.scoreSignals)) : '')
				+ '<p class="note">Clic pe o măsură, o notă, o tijă, o grindă sau o bară pentru datele exacte.</p>' + s1Summary();
			return;
		}
		const { kind, id } = S.sel;
		let html = '';
		if (kind === 'measure') {
			const m = S.idx.measure.get(id), v = S.idx.verdict.get(id), sp = S.idx.span.get(id);
			html += `<h2>Măsura ${m.index + 1} <span class="muted">· portativ ${m.staff} · id ${m.id}</span></h2>`;
			if (v) html += `<p>${pill(v.verdict)}${v.inkContradiction ? ' <span class="pill v-contradicție">contradicție-în-cerneală</span>' : ''}${v.verdict === 'incomplet' ? ` <span class="muted">împiedică ${esc(v.blocked)} · regula ${esc(v.rule)}</span>` : ''}${v.tupletForbidden ? ` <span class="pill v-incomplet">tuplet-implicit-interzis</span> <span class="muted">${esc(v.tupletForbiddenWhy)}</span>` : ''}</p>`;
			html += kv([
				['bare', m.bars.map((b) => (b === null ? 'margine' : link('bar', b, 'bara ' + b))).join(' → ')],
				['delimitare', esc(m.bounds)],
				v && ['total', v.total ? durTxt(v.total) : v.totals.length ? 'posibile: ' + esc(v.totals.join(' · ')) : '–'],
				v && v.gapKind && [v.gapKind, `<b>${esc(v.gap)}</b> pătrimi`],
				v && v.readings && ['citiri', esc(v.readings)],
				v && v.solutions && ['soluții', esc(v.solutions)],
				v && v.via && ['prin', esc(v.via)],
				v && v.vars.length && ['variabile', esc(v.vars.join(', '))],
				v && v.unread.length && ['necitite', v.unread.map((e) => 'ev. ' + e).join(', ') + (v.sumReadable ? ` · Σ citibil ${esc(v.sumReadable)}` : '')],
				v && v.overflow && ['depășire', esc(v.overflow)],
				v && v.search && ['căutare', esc(v.search)],
				sp && ['redare', sp.played ? `de la ${esc(sp.start)} · ${esc(sp.length)} pătrimi` : `<span class="muted">nu se redă: ${esc(sp.reason)}</span> · durează ${esc(sp.length)}`],
				S.idx.colOfMeasure.has(id) && ['coloana', columnTxt(S.idx.colOfMeasure.get(id), id)],
				S.idx.ambOfMeasure.has(id) && ['apartenență ambiguă', S.idx.ambOfMeasure.get(id).map((a) => ambTxt(a)).join('<br>')],
			]);
			html += '<h3>Evenimente (MUSC)</h3><table class="t"><tr><th>ev.</th><th>note</th><th>nominal</th><th>real</th><th>opțiuni</th></tr>' + m.events.map((eid) => {
				const e = S.idx.event.get(eid);
				// (pauza de măsură) evenimentul fără tijă și fără capete: blocul singur al măsurii — rândul selectează măsura
				const notes = e.kind !== 'notă' ? (e.kind === 'pauză' && e.stem === null && !e.heads.length ? 'pauză de măsură' : e.kind) : e.heads.map((h) => { const n = S.idx.note.get(h); return n && n.step !== null ? (pitchOf(n)?.name || 'treapta ' + n.step) : '?'; }).join('+');
				return `<tr class="click" data-sel="${e.stem !== null ? 'stem:' + e.stem : e.heads.length ? 'head:' + e.heads[0] : 'measure:' + m.id}"><td class="num">${e.id}</td><td>${esc(notes)}</td><td class="mono">${esc(e.duration || '–')}</td><td class="mono">${esc(e.value || '–')}</td><td class="mono">${esc(e.options.join(' · ') || (e.why.length ? e.why.join(', ') : ''))}</td></tr>`;
			}).join('') + '</table>';
			if (v && v.detail && Object.keys(v.detail).length) html += '<h3>Detaliul Stratului 4</h3>' + jsonBlock(v.detail);
			if (v && v.signals.length) html += '<h3>Semnale</h3>' + jsonBlock(v.signals);
			if (v && v.unexplained.length) html += `<h3>Cerneală neexplicată (${uCount(v.unexplained)} din ${v.unexplained.length})</h3>` + uTable(v.unexplained);
			const alts = new Set();
			for (const eid of m.events) { const e = S.idx.event.get(eid); if (e.stem !== null) altsOf('stem', e.stem).forEach((i) => alts.add(i)); e.heads.forEach((h) => altsOf('head', h).forEach((i) => alts.add(i))); }
			if (alts.size) html += '<h3>Alternative (comută vizual)</h3>' + [...alts].map(altBlock).join('');
		} else if (kind === 'head') {
			const h = S.idx.head.get(id), n = S.idx.note.get(id), e = S.idx.eventOfHead.get(id);
			const p = n && n.step !== null ? pitchOf(n) : null;
			const cl = S.idx.clef.get(h.staff), amb = S.idx.ambOfHead.get(id);
			html += `<h2>Cap ${id}${p ? ` · ${p.name} <span class="muted">(MIDI ${p.midi})</span>` : ''}</h2>`;
			html += kv([
				['cheie pentru audiție', cl ? `${esc(cl.clef)} — ${esc(cl.status)}` : 'fără cheie'],
				amb && ['portativul', `<span class="pill v-ambiguu">portativ-ambiguu</span> ${ambTxt(amb)}`],
				['poziție (pos)', `${fmt(n ? n.pos : NaN)} <span class="muted">(0 = linia din mijloc, + în jos${amb ? '; față de portativul A, citirea dată' : ''})</span>`],
				n && ['pas diatonic', n.step === null ? '–' : String(n.step)],
				n && ['alterație', `${esc(n.alter)} <span class="muted">(${esc(n.alterSource)})</span>`],
				['umplere', esc(h.fill) + (h.fillAmbiguous ? ' <span class="pill v-ambiguu">ambiguă</span>' : '') + (h.split ? ' <span class="muted">· parte a unei mase despicate</span>' : '')],
				['centru', `${fmt(h.x)}, ${fmt(h.y)}`], ['semiaxe (momente)', `${fmt(h.rx)} × ${fmt(h.ry)} · axa ${fmt((h.angle * 180) / Math.PI, 1)}°`],
				['u, v (S)', `${fmt(h.u)}, ${fmt(h.v)}`], ['portativ', String(h.staff)],
			]);
			if (e) html += '<h3>Evenimentul</h3>' + kv(eventRows(e));
			const pn = S.idx.perfByHead.get(id) || [];
			if (pn.length) html += '<h3>Redare (PERF)</h3>' + kv(pn.map((q) => ['notă', `onset ${esc(q.onset)} · durată ${esc(q.duration)} · ${fmt(q.onsetSec, 3)} s · MIDI ${q.midi} · vel ${q.velocity}`]));
			const al = altsOf('head', id).concat(e && e.stem !== null ? altsOf('stem', e.stem) : []);
			if (al.length) html += '<h3>Alternative (comută vizual)</h3>' + [...new Set(al)].map(altBlock).join('');
		} else if (kind === 'stem') {
			const s = S.idx.stem.get(id), e = S.idx.eventOfStem.get(id), beams = S.idx.beamsOfStem.get(id) || [];
			html += `<h2>Tija ${id} <span class="muted">· ${esc(s.dir || 'sens nedecis')}</span></h2>`;
			html += kv([
				['capăt 1', `${fmt(s.x1)}, ${fmt(s.y1)}${s.headEnd === 0 ? ' <span class="muted">(capul)</span>' : ''}`],
				['capăt 2', `${fmt(s.x2)}, ${fmt(s.y2)}${s.headEnd === 1 ? ' <span class="muted">(capul)</span>' : ''}`],
				['grosime', fmt(s.thickness)], ['grinzi', beams.length ? beams.map((b) => link('beam', b, 'grinda ' + b)).join(', ') : '0'],
				['u (S)', fmt(s.u)], ['primitivă S1', s.lineId === null ? '–' : link('s1line', s.lineId, 'linia ' + s.lineId)],
			]);
			if (e) html += '<h3>Evenimentul</h3>' + kv(eventRows(e));
			const al = altsOf('stem', id);
			if (al.length) html += '<h3>Alternative (comută vizual)</h3>' + al.map(altBlock).join('');
		} else if (kind === 'beam') {
			const b = S.idx.beam.get(id);
			html += `<h2>Grinda ${id}</h2>` + kv([
				['capete', `${fmt(b.x1)}, ${fmt(b.y1)} → ${fmt(b.x2)}, ${fmt(b.y2)}`], ['grosime', fmt(b.thickness)], ['unghi față de portativ', fmt(b.angle, 2) + '°'],
				['tije (prin id)', b.stems.map((s) => link('stem', s, 'tija ' + s)).join(', ')],
				['primitivă S1', b.lineId === null ? '–' : link('s1line', b.lineId, 'linia ' + b.lineId)],
			]);
		} else if (kind === 'bar') {
			const b = S.idx.bar.get(id);
			const ms = S.doc.musc.measures.filter((m) => m.bars.includes(id));
			html += `<h2>Bara ${id}</h2>` + kv([
				['capete', `${fmt(b.x1)}, ${fmt(b.y1)} → ${fmt(b.x2)}, ${fmt(b.y2)}`], ['grosime', fmt(b.thickness)],
				['portative', b.staves.join(', ')], ['u (S)', b.u.map((q) => `portativ ${q[0]}: ${fmt(q[1])}`).join('<br>')],
				['măsuri', ms.map((m) => link('measure', m.id, measureName(m.id))).join(', ') || '–'],
				['primitivă S1', b.lineId === null ? '–' : link('s1line', b.lineId, 'linia ' + b.lineId)],
			]);
		}
		pane.innerHTML = html;
	}

	function select(kind, id) {
		S.sel = kind ? { kind, id } : null;
		for (const n of svg.querySelectorAll('.band.selected')) n.classList.remove('selected');
		applySelection();
		inspector();
		measuresTab();
		switchTab('insp');
	}
	// legături din panouri: data-sel="kind:id" · comutarea alternativelor: data-alt / data-k
	document.addEventListener('click', (ev) => {
		const a = ev.target.closest('[data-sel]');
		if (a && a.closest('#side')) {
			ev.preventDefault();
			const [kind, id] = a.dataset.sel.split(':'), fromTable = a.tagName === 'TR';
			select(kind, Number(id));
			const c = centerOf(kind, Number(id));
			if (c && (fromTable || kind.startsWith('s1'))) centerOn(c[0], c[1]);
			return;
		}
		const b = ev.target.closest('button[data-alt]');
		if (b) { S.altSel[Number(b.dataset.alt)] = Number(b.dataset.k); render(); inspector(); }
	});
	function centerOf(kind, id) {
		if (kind.startsWith('s1')) {
			const I = S.s1 && S.s1.idx;
			if (!I) return null;
			if (kind === 's1line') { const l = I.line.get(id); return l && [(l.seg[0] + l.seg[2]) / 2, (l.seg[1] + l.seg[3]) / 2]; }
			if (kind === 's1node') { const n = I.node.get(id); return n && [n.x, n.y]; }
			if (kind === 's1edge') { const e = I.edge.get(id); if (!e) return null; const k = 2 * Math.floor(e.points.length / 4); return [e.points[k], e.points[k + 1]]; }
			if (kind === 's1mass') { const m = I.mass.get(id); return m && [m.x, m.y]; }
		}
		if (kind === 'measure') { const m = S.idx.measure.get(id); if (!m || !S.idx.F) return null; const [u1, u2] = measureU(m), U = (u1 + u2) / 2, V = rowsV(m.staff, U).reduce((s, v) => s + v, 0) / 5; return P(U, V); }
		if (kind === 'head') { const h = S.idx.head.get(id); return h && [h.x, h.y]; }
		if (kind === 'stem') { const s = S.idx.stem.get(id); return s && [(s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2]; }
		return null;
	}

	// ------------------------------------------------------------------ fila Măsuri și fila Fișier .idsr
	const LEGEND = [['dovedit', '--v-dovedit'], ['consistent', '--v-consistent'], ['rezolvat-prin-ecuație', '--v-ecuatie'], ['rezolvat-prin-tuplet-implicit', '--v-tuplet'], ['ambiguu', '--v-ambiguu'], ['parțială', '--v-partiala'], ['contradicție', '--v-contradictie'], ['incomplet', '--v-incomplet'], ['necitit', '--v-necitit'], ['gol', '--v-gol'], ['nedeterminat', '--v-nedeterminat'], ['căutare-incompletă / depășire-aritmetică', '--v-depasire']];
	function measuresTab() {
		const pane = $('#pane-meas');
		if (!S.doc) { pane.innerHTML = ''; return; }
		const d = S.doc;
		const counts = {};
		for (const v of d.ambg.measures) counts[v.verdict] = (counts[v.verdict] || 0) + 1;
		pane.innerHTML = `<h2>Măsuri și verdicte</h2><p class="note">${Object.entries(counts).map(([k, n]) => `${pill(k)} ×${n}`).join(' ') || 'nicio măsură'}</p>`
			+ '<table class="t"><tr><th>port.</th><th>#</th><th>verdict</th><th>total</th><th>lipsă / exces</th><th>ev.</th><th title="elemente neexplicate care contează (blochează / neexplicat) · toate">neexpl.</th></tr>'
			+ d.musc.measures.map((m) => {
				const v = S.idx.verdict.get(m.id) || {};
				const on = S.sel && S.sel.kind === 'measure' && S.sel.id === m.id;
				return `<tr class="click${on ? ' on' : ''}" data-sel="measure:${m.id}"><td class="num">${m.staff}</td><td class="num">${m.index + 1}</td><td>${v.verdict ? pill(v.verdict) : '–'}</td><td class="mono">${esc(v.total || (v.totals && v.totals.length ? v.totals.join('|') : '–'))}</td><td class="mono">${v.gapKind ? esc(v.gapKind + ' ' + v.gap) : ''}</td><td class="num">${m.events.length}</td><td class="num">${v.unexplained && v.unexplained.length ? uCount(v.unexplained) + ' / ' + v.unexplained.length : ''}</td></tr>`;
			}).join('') + '</table>'
			+ (d.ambg.unexplained.length ? `<h3>Cerneală neexplicată în afara măsurilor (${d.ambg.unexplained.length})</h3>` + uTable(d.ambg.unexplained) : '')
			+ '<h3>Legendă</h3><div class="legend">' + LEGEND.map(([k, c]) => `<i style="background:var(${c})"></i><span>${esc(k)}</span>`).join('') + '</div>'
			+ `<h3>Neacoperit încă de nucleu</h3><p class="note">${esc(d.ambg.uncovered.join(' · '))}</p>`;
	}
	function countsOf(tag, d) {
		if (tag === 'HEAD') return `${d.head.staves.length} portative · ${d.head.systems.length} sisteme`;
		if (tag === 'GEOM') { const rows = d.geom.staffLines.reduce((s, x) => s + x.rows.length, 0), pcs = d.geom.staffLines.reduce((s, x) => s + x.rows.reduce((t, r) => t + r.pieces.length, 0), 0); return `${rows} rânduri (${pcs} primitive) · ${d.geom.bars.length} bare · ${d.geom.heads.length} capete · ${d.geom.stems.length} tije · ${d.geom.beams.length} grinzi`; }
		if (tag === 'MUSC') return `${d.musc.notes.length} note · ${d.musc.events.length} evenimente · ${d.musc.measures.length} măsuri · ${d.musc.headStem.length + d.musc.beamStem.length} legături · ${d.musc.tuplets.length} tuplete`;
		if (tag === 'SYST') return `${d.syst.groups.length} grupe · ${d.syst.compound.length} granițe compuse · ${d.syst.columns.length} coloane (${d.syst.columns.filter((c) => c.alignment === 'aliniere-prin-ordine').length} prin ordine) · ${d.syst.staffAmbiguous.length + d.syst.barOrBracket.length} apartenențe ambigue`;
		if (tag === 'PERF') return `${d.perf.clefs.length} chei provizorii · ${d.perf.notes.length} note · ${d.perf.spans.length} măsuri · ${d.perf.tempos.length} tempo`;
		if (tag === 'AMBG') { const L = d.ambg.measures.reduce((a, m) => a.concat(m.unexplained), d.ambg.unexplained.slice()); return `${d.ambg.measures.length} verdicte · ${d.ambg.variables.length} variabile · ${d.ambg.layer3Signals.length} semnale S3 · ${d.ambg.alternatives.length} alternative · ${uCount(L)} neexplicate (din ${L.length})`; }
		return 'necunoscut — sărit';
	}
	function chunksTab() {
		const pane = $('#pane-chunks');
		if (!S.doc) { pane.innerHTML = ''; return; }
		const d = S.doc, f = d.file;
		pane.innerHTML = '<h2>Fișierul .idsr</h2>' + kv([
			['mărime', `${f.size} octeți`], ['versiune', `${f.major}.${f.minor}`], ['antet', `${f.headerSize} octeți`],
			['flag-uri', `0x${f.flags.value.toString(16)} ${f.flags.hasStaves ? '· portative ' : ''}${f.flags.l4ok ? '· Stratul 4 ' : ''}${f.flags.meterKnown ? '· metru' : ''}`],
			['CRC-32', f.crc], ['pagină', `${f.width} × ${f.height} unități (pixel sursă)`],
			['scară', f.precision === 'relative_only' ? 'relative_only' : `${esc(f.precision)} · ${f.mmPerUnit} mm/unitate`],
			['sursă', esc(d.head.sourceName || '–')], ['motor', `${esc(d.head.engine)} · ${esc(d.head.src)}`],
			['metru cerut', esc(d.head.requestedMeter || 'Auto')],
		]) + '<h3>Chunk-uri</h3><table class="t"><tr><th>tag</th><th>offset</th><th>octeți</th><th>obiecte</th></tr>'
			+ d.chunks.map((c) => `<tr><td class="mono">${esc(c.tag)}</td><td class="num">${c.offset}</td><td class="num">${c.length}</td><td>${c.known ? esc(countsOf(c.tag, d)) : '<span class="muted">necunoscut — sărit</span>'}</td></tr>`).join('')
			+ '</table><p class="note">Specificația: docs/idsr-format-v1.md · antet fix 56 de octeți + chunk-uri TLV (tag, lungime uint32 LE, payload).</p>';
	}
	function switchTab(name) {
		for (const t of document.querySelectorAll('.tab')) t.classList.toggle('on', t.dataset.tab === name);
		for (const p of document.querySelectorAll('.pane')) p.classList.toggle('on', p.id === 'pane-' + name);
	}
	for (const t of document.querySelectorAll('.tab')) t.addEventListener('click', () => switchTab(t.dataset.tab));

	// ------------------------------------------------------------------ încărcare
	// keepView: aceeași imagine reconstruită din nou (ex. alt metru) — vizorul (zoom-ul microscopului) rămâne pe loc
	function setDoc(bytes, name, keepView = false) {
		let doc;
		try { doc = window.IDSR.decode(bytes); }
		catch (e) { status(`.idsr refuzat: [${e.code || 'eroare'}] ${e.message}${e.offset !== undefined ? ' (octetul ' + e.offset + ')' : ''}`, true); return false; }
		player.stop();
		const prev = pageSize();
		S.doc = doc; S.bytes = bytes; S.name = name; S.idx = buildIndex(doc); S.sel = null; S.altSel = {};
		$('#empty').hidden = true;
		for (const b of ['#btnDownload', '#btnSvg', '#btnOverlayImg']) $(b).disabled = false;
		$('#btnPlay').disabled = $('#btnStop').disabled = doc.perf.notes.length === 0;
		player.load(doc.perf);
		render();
		if (keepView && prev && prev[0] === doc.file.width && prev[1] === doc.file.height) applyView(); else fit();
		inspector(); measuresTab(); chunksTab(); buildCursor();
		const v = doc.ambg.measures.map((m) => m.verdict);
		status(`${name}: ${doc.file.size} octeți · ${doc.head.staves.length} portative · ${doc.musc.measures.length} măsuri${v.length ? ' (' + v.join(', ') + ')' : ''} · ${doc.perf.notes.length} note redabile`);
		return true;
	}
	// documentul scos (reconstrucția a eșuat): imaginea și Stratul 1 brut rămân vizibile
	function clearDoc() {
		player.stop();
		S.doc = null; S.bytes = null; S.idx = null; S.sel = null; S.altSel = {}; CUR = null;
		for (const k in L) clear(L[k]);
		for (const b of ['#btnDownload', '#btnSvg', '#btnOverlayImg', '#btnPlay', '#btnStop']) $(b).disabled = true;
		inspector(); measuresTab(); chunksTab();
	}
	// imaginea sursă: { name, width, height, rgba (exact octeții trimiși motorului), canvas (pentru desen) }
	function setImage(img) {
		S.image = img;
		$('#btnRerun').disabled = !(img && img.rgba);
		if (!S.s1 || S.s1.img !== img) { S.s1 = null; for (const k in L1) clear(L1[k]); }
		if (img) $('#empty').hidden = true;
		if (img && s1Wanted()) loadS1(); // în paralel cu reconstrucția
		drawBase();
	}
	async function decodeImage(blob) {
		const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
		const c = document.createElement('canvas');
		c.width = bmp.width; c.height = bmp.height;
		const g = c.getContext('2d', { willReadFrequently: true });
		g.drawImage(bmp, 0, 0);
		const data = g.getImageData(0, 0, bmp.width, bmp.height).data;
		bmp.close && bmp.close();
		return { width: c.width, height: c.height, rgba: data, canvas: c };
	}
	function headerFor(img) {
		const h = { width: img.width, height: img.height, format: 'rgba8', source: { name: img.name } };
		const m = $('#meterSel').value;
		if (m !== 'auto') h.meter = m;
		const dpi = Number($('#dpiIn').value);
		if (dpi > 0) h.scale = { precision: 'calibrated_paper', mmPerUnit: 25.4 / dpi };
		return h;
	}
	async function reconstruct() {
		const img = S.image;
		if (!img || !img.rgba || S.busy) return;
		busy(true, `reconstruiesc ${img.name} (${img.width}×${img.height})…`);
		const t0 = performance.now();
		try {
			const body = new Blob([JSON.stringify(headerFor(img)) + '\n', img.rgba]);
			const r = await fetch('/api/reconstruct', { method: 'POST', body, headers: { 'Content-Type': 'application/octet-stream' } });
			if (!r.ok) { let m = r.statusText; try { m = (await r.json()).error; } catch (e) { /* corp ne-JSON */ } throw new Error(m); }
			const bytes = new Uint8Array(await r.arrayBuffer());
			if (S.image !== img) return; // între timp s-a încărcat altă imagine
			if (setDoc(bytes, img.name.replace(/\.[^.]*$/, '') + '.idsr', S.viewFor === img)) status($('#status').textContent + ` · motor ${r.headers.get('X-IDSR-Engine-Ms') || '?'} ms, total ${Math.round(performance.now() - t0)} ms`);
			if (verifying()) loadInk();
			S.viewFor = img;
		} catch (e) {
			if (S.image === img) {
				clearDoc();
				if (S.viewFor !== img) { fit(); S.viewFor = img; } else applyView();
			}
			status('reconstrucția a eșuat: ' + e.message + (location.protocol === 'file:' ? ' (pagina e deschisă ca fișier: pornește serverul — node app/server/server.js)' : ''), true);
		} finally { busy(false); }
	}
	async function openImageFile(file) {
		try {
			busy(true, 'decodez imaginea…');
			const im = await decodeImage(file);
			busy(false);
			S.ink = null; S.inkFor = null; S.musc = null; $('#muscSel').value = '';
			setImage({ name: file.name, ...im });
			S.demo = null; $('#demoSel').value = '';
			await reconstruct();
		} catch (e) { busy(false); status('imaginea nu se poate decoda: ' + e.message, true); }
	}
	async function openIdsrFile(file) {
		const bytes = new Uint8Array(await file.arrayBuffer());
		// un fișier refuzat nu atinge nimic din ce e deschis
		try { window.IDSR.decode(bytes); } catch (e) { status(`.idsr refuzat: [${e.code || 'eroare'}] ${e.message}${e.offset !== undefined ? ' (octetul ' + e.offset + ')' : ''}`, true); return; }
		setImage(null); S.demo = null; $('#demoSel').value = ''; S.viewFor = null;
		if (!setDoc(bytes, file.name)) return;
		const meter = S.doc.head.meter, sel = $('#meterSel');
		const value = meter.num > 0 && meter.den > 0 ? meter.num + '/' + meter.den : 'auto';
		if (![...sel.options].some(o => o.value === value)) sel.add(new Option(value, value));
		sel.value = value;
		status($('#status').textContent + ' · fără imaginea originală (atașeaz-o cu „Imagine pentru suprapunere”)');
	}
	async function attachOverlay(file) {
		if (!S.doc) return;
		const im = await decodeImage(file);
		if (im.width !== S.doc.head.sourceWidth || im.height !== S.doc.head.sourceHeight) { status(`imaginea are ${im.width}×${im.height}, documentul cere ${S.doc.head.sourceWidth}×${S.doc.head.sourceHeight}: suprapunerea 1:1 e refuzată`, true); return; }
		setImage({ name: file.name, ...im });
		S.viewFor = S.image;
		status(`suprapunere: ${file.name} (${im.width}×${im.height})`);
	}
	async function loadDemo(slug) {
		if (!slug || S.busy) return;
		busy(true, 'încarc demo-ul…');
		try {
			const meta = await (await fetch('/api/demos/' + encodeURIComponent(slug))).json();
			if (meta.error) throw new Error(meta.error);
			const [ib, db] = await Promise.all([fetch(meta.image).then((r) => r.blob()), fetch(meta.idsr).then((r) => { if (!r.ok) throw new Error('reconstrucția demo-ului a eșuat'); return r.arrayBuffer(); })]);
			const im = await decodeImage(ib);
			S.ink = null; S.inkFor = null; S.musc = null; $('#muscSel').value = '';
			setImage({ name: meta.slug + '.png', ...im });
			S.demo = meta;
			$('#meterSel').value = meta.meter && [...$('#meterSel').options].some((o) => o.value === meta.meter) ? meta.meter : 'auto';
			busy(false);
			if (setDoc(new Uint8Array(db), meta.slug + '.idsr')) status($('#status').textContent + ` · ${meta.label} — ${meta.note}`);
			S.viewFor = S.image;
		} catch (e) { busy(false); status('demo: ' + e.message, true); }
	}
	async function loadDemoList() {
		try {
			const list = await (await fetch('/api/demos')).json();
			const sel = $('#demoSel');
			for (const d of list) { const o = document.createElement('option'); o.value = d.slug; o.textContent = `${d.id} · ${d.label}`; sel.appendChild(o); }
		} catch (e) { status('serverul nu răspunde (pornește: node app/server/server.js) — poți deschide totuși fișiere .idsr local', true); }
	}

	// ------------------------------------------------------------------ export
	function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
	function exportSvg() {
		const d = S.doc, W = d.file.width, H = d.file.height;
		const mm = d.file.precision !== 'relative_only' ? d.file.mmPerUnit : 0;
		const g = L.digi.cloneNode(true);
		for (const h of g.querySelectorAll('.hit, .hitfill')) h.remove();
		for (const n of g.querySelectorAll('[class]')) n.removeAttribute('class');
		for (const n of g.querySelectorAll('[data-kind]')) { n.removeAttribute('data-kind'); n.removeAttribute('data-id'); }
		const size = mm ? `width="${W * mm}mm" height="${H * mm}mm"` : `width="${W}" height="${H}"`;
		const note = `IDSR .idsr v1 · ${esc(S.name)} · 1:1 · ${mm ? mm + ' mm/unitate (' + d.file.precision + ')' : 'scară relativă: 1 unitate = 1 pixel sursă'}`;
		const s = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" ${size} viewBox="-0.5 -0.5 ${W} ${H}">\n<desc>${note}</desc>\n<rect x="-0.5" y="-0.5" width="${W}" height="${H}" fill="#ffffff"/>\n<g color="#000000">${g.innerHTML}</g>\n</svg>\n`;
		download(new Blob([s], { type: 'image/svg+xml' }), (S.name || 'idsr').replace(/\.idsr$/, '') + '-1la1.svg');
		status(`SVG 1:1 exportat: ${mm ? fmt(W * mm, 2) + ' × ' + fmt(H * mm, 2) + ' mm' : W + ' × ' + H + ' px (scară relativă — introdu dpi pentru mm)'}`);
	}

	// ------------------------------------------------------------------ redarea: cursorul sincronizat
	let CUR = null;
	function buildCursor() {
		CUR = null; clear(L.cursor);
		const d = S.doc;
		if (!S.idx.F || !d.perf.notes.length) return;
		// cadre cheie pe portativ: (pătrimea, U) la începutul fiecărui eveniment redat și la sfârșitul fiecărei măsuri
		const R = (s) => window.IDSR.ratValue(s);
		const byStaff = new Map();
		const onsetOfEvent = new Map();
		for (const n of d.perf.notes) if (!onsetOfEvent.has(n.event)) onsetOfEvent.set(n.event, R(n.onset));
		for (const sp of d.perf.spans.slice().sort((a, b) => R(a.start) - R(b.start))) {
			const m = S.idx.measure.get(sp.measure);
			if (!m) continue;
			const [u1, u2] = measureU(m), t0 = R(sp.start), t1 = t0 + R(sp.length);
			const keys = byStaff.get(sp.staff) || [];
			if (sp.played) {
				for (const eid of m.events) { const e = S.idx.event.get(eid); if (onsetOfEvent.has(eid)) keys.push([onsetOfEvent.get(eid), eventU(e)]); }
				keys.push([t1, u2]);
			} else if (t1 > t0) { keys.push([t0, u1]); keys.push([t1, u2]); }
			byStaff.set(sp.staff, keys);
		}
		const lines = new Map();
		for (const [k, keys] of byStaff) { keys.sort((a, b) => a[0] - b[0]); lines.set(k, el('line', { class: 'cursor', visibility: 'hidden' }, L.cursor)); }
		CUR = { byStaff, lines, notes: d.perf.notes.map((n) => ({ head: n.head, on: R(n.onset), off: R(n.onset) + R(n.duration) })), playing: new Set() };
	}
	function drawCursor(q) {
		if (!CUR) return;
		for (const [k, keys] of CUR.byStaff) {
			const ln = CUR.lines.get(k);
			let U = null;
			for (let i = 0; i + 1 < keys.length; i++) if (q >= keys[i][0] && q <= keys[i + 1][0]) { const [a, ua] = keys[i], [b, ub] = keys[i + 1]; U = b > a ? ua + ((q - a) / (b - a)) * (ub - ua) : ua; break; }
			if (U === null || q < 0) { ln.setAttribute('visibility', 'hidden'); continue; }
			const st = S.idx.staff.get(k), [va, vb] = staffSpanV(k, U, st.S * 1.4), p1 = P(U, va), p2 = P(U, vb);
			ln.setAttribute('x1', p1[0]); ln.setAttribute('y1', p1[1]); ln.setAttribute('x2', p2[0]); ln.setAttribute('y2', p2[1]); ln.setAttribute('visibility', 'visible');
		}
		const now = new Set(CUR.notes.filter((n) => q >= n.on && q < n.off).map((n) => n.head));
		for (const h of CUR.playing) if (!now.has(h)) for (const n of svg.querySelectorAll(`[data-kind="head"][data-id="${h}"]`)) n.classList.remove('playing');
		for (const h of now) if (!CUR.playing.has(h)) for (const n of svg.querySelectorAll(`[data-kind="head"][data-id="${h}"]`)) n.classList.add('playing');
		CUR.playing = now;
	}
	let rafOn = false;
	function kick() { if (!rafOn) { rafOn = true; requestAnimationFrame(tick); } }
	function tick() {
		rafOn = false;
		const q = player.position();
		drawCursor(player.state === 'stopped' ? -1 : q);
		const bpm = player.bpm;
		$('#clock').textContent = `${((Math.max(0, q) * 60) / bpm).toFixed(2)} s · pătrimea ${Math.max(0, q).toFixed(2)}`;
		$('#btnPlay').textContent = player.state === 'playing' ? '❚❚' : '▶';
		if (player.state === 'playing') kick();
	}
	player.onstate = kick;
	function togglePlay() {
		if (!S.doc || !S.doc.perf.notes.length) return;
		if (player.state === 'playing') player.pause(); else player.play();
		kick();
	}

	// ------------------------------------------------------------------ comenzi
	function setMode(m) {
		S.mode = m;
		stage.classList.toggle('view-orig', m === 'orig'); stage.classList.toggle('view-digi', m === 'digi');
		for (const b of document.querySelectorAll('#viewSeg button')) b.classList.toggle('on', b.dataset.view === m);
		applyOpacity();
		drawBase();
	}
	function applyOpacity() {
		const v = Number($('#opacity').value);
		$('#opacityVal').textContent = v + '%';
		const o = S.mode === 'over' ? v / 100 : 1;
		for (const id of ['#layerDigital', '#layerAlt', '#layerLabels']) $(id).setAttribute('opacity', o);
	}
	for (const b of document.querySelectorAll('#viewSeg button')) b.addEventListener('click', () => setMode(b.dataset.view));
	$('#opacity').addEventListener('input', () => { if (S.mode !== 'over') setMode('over'); applyOpacity(); });
	$('#btnReset').addEventListener('click', fit);
	const zoomCenter = (f) => { if (!pageSize()) return; const r = stage.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, f); };
	$('#btnZoomIn').addEventListener('click', () => zoomCenter(2));
	$('#btnZoomOut').addEventListener('click', () => zoomCenter(0.5));
	$('#chkBands').addEventListener('change', () => stage.classList.toggle('no-bands', !$('#chkBands').checked));
	$('#chkLabels').addEventListener('change', renderLabels);
	$('#chkS1Lines').addEventListener('change', s1Changed);
	$('#chkS1Graph').addEventListener('change', s1Changed);
	$('#chkGrid').addEventListener('change', drawBase);
	$('#btnImage').addEventListener('click', () => $('#fileImage').click());
	$('#btnOpen').addEventListener('click', () => $('#fileIdsr').click());
	$('#btnOverlayImg').addEventListener('click', () => $('#fileOverlay').click());
	$('#fileImage').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) openImageFile(f); });
	$('#fileIdsr').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) openIdsrFile(f); });
	$('#fileOverlay').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) attachOverlay(f).catch((x) => status(x.message, true)); });
	$('#btnDownload').addEventListener('click', () => { if (S.bytes) download(new Blob([S.bytes], { type: 'application/octet-stream' }), S.name.endsWith('.idsr') ? S.name : S.name + '.idsr'); });
	$('#btnSvg').addEventListener('click', () => { if (S.doc) exportSvg(); });
	$('#btnRerun').addEventListener('click', reconstruct);
	$('#meterSel').addEventListener('change', () => { if (S.image && S.image.rgba) reconstruct(); });
	$('#demoSel').addEventListener('change', (e) => loadDemo(e.target.value));
	$('#muscSel').addEventListener('change', (e) => loadMuscima(e.target.value));
	$('#chkVerify').addEventListener('change', verifyChanged);
	$('#btnPlay').addEventListener('click', togglePlay);
	$('#btnStop').addEventListener('click', () => { player.stop(); kick(); });
	$('#bpm').addEventListener('input', (e) => { $('#bpmVal').textContent = e.target.value; player.setBpm(Number(e.target.value)); kick(); });
	window.addEventListener('keydown', (e) => {
		if (e.target.closest && e.target.closest('input, select, textarea')) return;
		if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
		else if (e.key === '1') setMode('orig');
		else if (e.key === '2') setMode('over');
		else if (e.key === '3') setMode('digi');
		else if (e.key === '0') fit();
		else if (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '_') {
			if (!pageSize()) return;
			const r = stage.getBoundingClientRect(), p = lastPointer || { x: r.width / 2, y: r.height / 2 };
			zoomAt(p.x, p.y, e.key === '+' || e.key === '=' ? 2 : 0.5);
		}
		else if (e.key === 'Escape') select(null);
	});
	// tragere și plasare: imagine → reconstrucție; .idsr → deschidere
	let dragDepth = 0;
	window.addEventListener('dragenter', (e) => { e.preventDefault(); dragDepth++; $('#dropHint').hidden = false; });
	window.addEventListener('dragleave', (e) => { e.preventDefault(); if (--dragDepth <= 0) { dragDepth = 0; $('#dropHint').hidden = true; } });
	window.addEventListener('dragover', (e) => e.preventDefault());
	window.addEventListener('drop', (e) => {
		e.preventDefault(); dragDepth = 0; $('#dropHint').hidden = true;
		const f = e.dataTransfer.files[0];
		if (!f) return;
		if (/\.idsr$/i.test(f.name)) openIdsrFile(f);
		else if (/^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name)) openImageFile(f);
		else status('fișier necunoscut: ' + f.name, true);
	});

	setMode('over');
	applyOpacity();
	loadDemoList();
	loadMuscimaList();
	window.IDSRApp = { S, loadDemo, loadMuscima, loadInk, setDoc, render, fit, player, select, setMode, openImageFile, openIdsrFile, attachOverlay, exportSvg, zoomTo, zoomAt, loadS1, pageSize, ZOOM_MAX, GRID_MIN }; // (pentru depanare din consolă și teste)
})();
