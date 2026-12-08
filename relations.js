/* ===========================================================================
   bete-search · relations.js — STRATUL 3 (relații muzicale)
   ---------------------------------------------------------------------------
   Primește, STRICT PENTRU CITIRE, rezultatul lui lines.js (liniile) și
   contextul pregătit de inspect.js (prepare: mase, inspectAlong, inspectEnd,
   inspectRegion) și construiește GRAFUL DE RELAȚII al unei partituri,
   ancorat pe tije:
     • portative: 5 trăsături ale grafului care nu se ating, atinse în aceeași
       ordine de cel puțin doi martori (staffCore, Pasul 2.4; D7, D12);
     • tije ↔ capete de notă (inspectAlong / inspectEnd), cu secunde lipite;
     • grinzi ↔ tije (grupuri, numărul de grinzi suprapuse la fiecare tijă);
     • alterații (diez, becar, bemol) → cap de notă → tijă; armura.
   lines.js și inspect.js rămân oarbe la muzică: tot ce știe despre muzică e aici.

   INVARIANȚĂ la rotație și la scară: portativul se găsește din incidențe;
   din el se deduce sistemul local de ieșire — direcția thetaStaff și pasul S
   (distanța dintre două linii vecine) — apoi ORICE unghi se măsoară față de thetaStaff și ORICE
   distanță sau grosime în multipli de S. Nu există pixeli ficși și nici
   „orizontal / vertical”: sensul portativului (încotro e „dreapta”, adică
   timpul) se alege din conținut — alterațiile stau la STÂNGA capetelor de notă.
   =========================================================================== */
function RelationsFactory() {
	'use strict';
	const DEG = Math.PI / 180;

	// CARANTINA LEGACY (decizia D6): pragurile simbolurilor încă fără scene în Pen Test — alterații, armură, bemoli,
	// steaguri, note întregi, puncte, pauze, legato-uri, felul barelor compuse. Le citește DOAR codul din carantină, hrănit
	// cu datele nucleului; nucleul notelor (noteCore: capete, tije, bare, grinzi) nu le vede. Se mută în Pasul 2b.
	const LEGACY = {
		stemAngle: 10,        // ° — o linie perpendiculară pe portativ (± atât): bastonul unei alterații
		stemLen: [1.8, 11],   // lungimea unei linii perpendiculare, în S
		stemThick: 0.35,      // linie subțire ≤ atât × S
		headMinor: [0.45, 1.5], // masa unei burți / a unui cap găsit de sonde: axa mică, în S
		headMajor: [0.7, 2.3],  // … axa mare, în S
		headArea: [0.2, 2.8],   // … aria, în S²
		headReach: 0.35,      // o masă atinge o linie: la ≤ atât × S de ea
		accTol: 0.4,          // alterația și capul ei: aceeași înălțime v (± atât × S)
		accReach: 4,          // capul e la dreapta alterației, la cel mult atâția S
		keyZone: 12,          // armura: în primii atâția S ai portativului, înaintea primului cap de notă
		clefZone: 3.5,        // primii atâția S ai portativului sunt ai cheii: acolo nu sunt note întregi / pauze
		chordLen: 4,          // sondele de-a lungul unei linii lungi (acord) — doar pentru bemoli
		barThick: 0.3,        // bară groasă (finală) ≥ atât × S — doar pentru FELUL barei compuse, nu pentru existența ei
		barGroup: 0.9,        // barele la cel mult atâția S una de alta formează o bară compusă (dublă, finală)
		headZone: 6,          // notele întregi, pauzele, bemolii: la cel mult atâția S de linia din mijloc (linii suplimentare)
	};

	// ------------------------------------------------------------------
	// geometrie mică
	// ------------------------------------------------------------------
	const median = (a) => { if (!a.length) return 0; const s = a.slice().sort((p, q) => p - q), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
	const endsOf = (L) => {
		if (L.type === 'straight' && L.seg) return [[L.seg.x1, L.seg.y1], [L.seg.x2, L.seg.y2]];
		const p = L.points || []; return p.length ? [p[0], p[p.length - 1]] : null;
	};
	// unghiul axial al unei linii (0…π), din capete
	const axial = (L) => { const e = endsOf(L); if (!e) return null; const a = Math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]); return ((a % Math.PI) + Math.PI) % Math.PI; };
	const angDiff = (a, b) => { let d = Math.abs(a - b) % Math.PI; return d > Math.PI / 2 ? Math.PI - d : d; }; // între două direcții axiale
	const distToSeg = (x, y, ax, ay, bx, by) => {
		const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
		const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
		return Math.hypot(x - ax - t * dx, y - ay - t * dy);
	};
	// banda unei primitive: aceeași cu care Stratul 1 revendică pixelii (jumătate din grosime + un eșantion), fără golurile ei
	const lineBand = (L, x, y) => {
		const p = L.points || [], r = Math.max(L.thickness || 0, 1) / 2 + 1;
		for (let k = 1; k < p.length; k++) if (!(L.gapFlags && L.gapFlags[k]) && distToSeg(x, y, p[k - 1][0], p[k - 1][1], p[k][0], p[k][1]) <= r) return true;
		return p.length === 1 && Math.hypot(x - p[0][0], y - p[0][1]) <= r;
	};

	// ------------------------------------------------------------------
	// 1. SISTEMUL PORTATIVULUI: portativele vin din graf (staffCore, Pasul 2.4); aici doar coordonatele lor de ieșire.
	// ------------------------------------------------------------------
	// Coordonatele de portativ ale unui punct (în sistemul provizoriu: d, n). pos: 0 = linia din mijloc, ±2 = liniile
	// de margine, în S — interpolat între cele 5 linii la locul punctului (portativul poate fi ușor neuniform sau curbat).
	function staffPosProv(St, U, V) {
		const r = St.rows.map((R) => R.a + R.b * U);
		if (V <= r[0]) return -2 - (r[0] - V) / Math.max(1e-9, r[1] - r[0]);
		if (V >= r[4]) return 2 + (V - r[4]) / Math.max(1e-9, r[4] - r[3]);
		for (let k = 0; k < 4; k++) if (V <= r[k + 1]) return k - 2 + (V - r[k]) / Math.max(1e-9, r[k + 1] - r[k]);
		return 2;
	}
	// proiecția în coordonate de portativ: { staff, u, v } — u de-a lungul portativului (de la începutul lui, spre
	// „dreapta” = sensul timpului), v perpendicular („în jos” = spre notele mai joase), ambele în S
	function makeProjector(frame, staves) {
		const { d, n, sign } = frame;
		const local = (St, x, y) => {
			const U = x * d[0] + y * d[1], V = x * n[0] + y * n[1], pv = staffPosProv(St, U, V);
			return { u: sign > 0 ? (U - St.U0) / St.S : (St.U1 - U) / St.S, v: sign * pv, U, V };
		};
		const at = (x, y, staffId) => {
			if (staffId !== undefined && staffId !== null) { const St = staves[staffId]; if (!St) return null; const q = local(St, x, y); return { staff: staffId, u: q.u, v: q.v }; }
			let best = null;
			staves.forEach((St, k) => {
				const q = local(St, x, y), out = Math.max(0, St.U0 - 2 * St.S - q.U, q.U - St.U1 - 2 * St.S) / St.S;
				const score = Math.abs(q.v) + 4 * out;
				if (!best || score < best.score) best = { staff: k, u: q.u, v: q.v, score };
			});
			return best ? { staff: best.staff, u: best.u, v: best.v } : null;
		};
		return at;
	}

	// forma unei mase (din inspect.js): semiaxele (a ≥ b), direcția axei mari în imagine (axial, 0…π), centrul
	function shapeOf(M) {
		const E = M.ellipse || (M.moments ? { cx: M.x, cy: M.y, a: M.moments.a, b: M.moments.b, angle: M.moments.angle } : null);
		if (!E) return null;
		let a = E.a, b = E.b, ax = -E.angle * DEG; // inspect.js: grade cu y în sus
		if (b > a) { const t = a; a = b; b = t; ax += Math.PI / 2; }
		return { cx: E.cx, cy: E.cy, a, b, axis: ((ax % Math.PI) + Math.PI) % Math.PI };
	}

	// ------------------------------------------------------------------
	// GRAFUL
	// result: ieșirea lui lines.js; P: inspect.js prepare(image, result) — ambele doar citite.
	// ------------------------------------------------------------------
	function build(result, P, opts) {
		const t0 = Date.now(), o = Object.assign({}, LEGACY, opts || {});
		const lines = (result && result.lines) || [], byId = new Map(lines.map((L) => [L.id, L]));
		// indexul topologic al grafului trăsăturilor (Stratul 1): trăsături și atingeri, doar citit
		const topo = strokeIndex(result && result.graph);
		// portativul din graf (Pasul 2.4): rândurile, martorii, semnalele (D7, D12); geometria doar pentru ieșire
		const SC = topo ? staffCore(topo) : { staves: [], signals: [] };
		const SG = SC.staves.length ? staffGeometry(topo, SC, lines) : null, staves = SG ? SG.staves : [], th = SG ? SG.th : null;
		// (semnalele portativului: trăsăturile numite și prin primitivele lor, pentru desen)
		const linesOfStrokes = (zs) => [...new Set(zs.flatMap((z) => topo.strokes[z].edges.map((e) => (topo.edges[e].lineIds || [])[0]).filter((id) => id !== undefined)))].sort((a, b) => a - b);
		const staffSignals = SC.signals.map((sg) => {
			const out = Object.assign({}, sg);
			if (sg.rows) out.rowLineIds = sg.rows.map(linesOfStrokes);
			if (sg.witnesses) out.witnessLineIds = linesOfStrokes(sg.witnesses);
			if (sg.candidates) out.candidates = sg.candidates.map((c) => Object.assign({}, c, { rowLineIds: c.rows.map(linesOfStrokes), witnessLineIds: linesOfStrokes(c.witnesses) }));
			if (sg.kind === 'rânduri-atinse') { const R = sg.strokes.map((z) => SG.rowOfStroke[z]); out.staff = R[0].staff; out.rows = R.map((r) => r.row); out.lineIds = sg.strokes.map((z) => linesOfStrokes([z])); }
			return out;
		});
		// (D7: niciun portativ validat — nu se ghicește; un mare portativ ale cărui transversale trec toate prin 10 linii nu
		//  are propunător de exact 5 și se raportează aici, fără să fie împărțit în 5 + 5)
		if (!staves.length) staffSignals.push({ kind: 'niciun-portativ', note: 'nicio trăsătură nu atinge exact 5 rânduri confirmate de al doilea martor (D7, D12)' });
		const empty = { frame: { theta: null, thetaStaff: null, S: null, sign: 1, orientation: 'nedeterminată' }, staves: [], systems: [], measures: [], bars: [], barlines: [], stems: [], heads: [], wholeNotes: [], rests: [], dots: [], beams: [], accidentals: [], ties: [], slurs: [], ledgerLines: [], beamGroups: [], links: { headStem: [], beamStem: [], accidentalHead: [], headDot: [], stemFlag: [], tie: [], slur: [] }, staffSignals, stats: { ms: Date.now() - t0 } };
		if (!staves.length) return empty;
		const d0 = SG.d0, n0 = SG.n0;
		// imaginea (opțională, doar citită): nivelul de gri într-un punct (0 = negru, 1 = alb)
		const img = o.image || null;
		const grayAt = !img ? null : img.gray
			? (x, y) => { x = Math.round(x); y = Math.round(y); return x < 0 || y < 0 || x >= img.width || y >= img.height ? 1 : img.gray[y * img.width + x]; }
			: (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= img.width || y >= img.height) return 1; const i = 4 * (y * img.width + x), D = img.data; return (0.299 * D[i] + 0.587 * D[i + 1] + 0.114 * D[i + 2]) / 255; };
		// lățimea cernelii în (x, y), măsurată pe direcția (nx, ny): cât de departe merge negrul de o parte și de alta
		// (centrul poate fi la o fracțiune de pixel lângă trăsătură: se caută cel mai apropiat negru, ± 1 px)
		const inkWidth = (x, y, nx, ny, maxW) => {
			let c = null; for (const t of [0, 0.5, -0.5, 1, -1]) if (grayAt(x + t * nx, y + t * ny) < 0.5) { c = t; break; }
			if (c === null) return 0;
			let a = c, b = c; while (b - c < maxW && grayAt(x + (b + 0.25) * nx, y + (b + 0.25) * ny) < 0.5) b += 0.25;
			while (c - a < maxW && grayAt(x + (a - 0.25) * nx, y + (a - 0.25) * ny) < 0.5) a -= 0.25;
			return b - a + 0.25;
		};
		const Ucoord = (x, y) => x * d0[0] + y * d0[1], Vcoord = (x, y) => x * n0[0] + y * n0[1];
		const staffRow = new Set(); staves.forEach((St) => St.rows.forEach((R) => R.ids.forEach((id) => staffRow.add(id))));
		// portativul unui punct, în sistemul provizoriu (semn +1): cel mai apropiat (|pos| minim, în dreptul lui)
		const provAt = (x, y) => {
			const U = Ucoord(x, y), V = Vcoord(x, y); let best = null;
			staves.forEach((St, k) => {
				const pv = staffPosProv(St, U, V), out = Math.max(0, St.U0 - 2 * St.S - U, U - St.U1 - 2 * St.S) / St.S, score = Math.abs(pv) + 4 * out;
				if (!best || score < best.score) best = { k, St, U, V, pv, score };
			});
			return best;
		};
		// Un segment COLINIAR cu o linie de portativ (≤ 3° față de portativ, la ≤ 0.25 S de aceeași linie pe toată lungimea)
		// și nu clar mai gros decât ea (sub max(0.3 S, 2 × linia cea mai subțire a portativului)) e o bucată din linia de
		// portativ: nu e grindă, nici bara unei alterații. (O grindă care stă chiar pe o linie e mult mai groasă — ~0.5 S — și
		// rămâne grindă.)
		const lineT = (St) => Math.max(0.5, Math.min(...St.rows.map((R) => R.t)));
		// (segmentul p–q, de axă `axis` și grosime t: capetele și mijlocul la ≤ 0.25 S de aceeași linie, ≤ 3°, subțire)
		const onStaffLine = (p, q, axis, t) => {
			if (axis === null || angDiff(axis, th) > 3 * DEG) return false;
			const pts = [p, q, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]], pa = provAt(pts[2][0], pts[2][1]);
			const ps = pts.map((r) => staffPosProv(pa.St, Ucoord(r[0], r[1]), Vcoord(r[0], r[1]))), k = Math.round(ps[2]);
			if (Math.abs(k) > 2 || ps.some((v) => Math.abs(v - k) > 0.25)) return false;
			return t < Math.max(0.3 * pa.St.S, 2 * lineT(pa.St));
		};
		const staffLike = new Set(staffRow);
		for (const L of lines) {
			if (staffLike.has(L.id) || L.closed || !(L.length > 0)) continue;
			const e = endsOf(L); if (onStaffLine(e[0], e[1], axial(L), L.thickness)) staffLike.add(L.id);
		}
		const masses = P && P.masses ? P.masses() : [];
		// masele globale, indexate pe o grilă (căutare rapidă în jurul unui segment)
		const MG = 32, mgrid = new Map();
		masses.forEach((M) => { const k = Math.floor(M.x / MG) + ',' + Math.floor(M.y / MG); if (!mgrid.has(k)) mgrid.set(k, []); mgrid.get(k).push(M); });
		const massGrid = (x1, y1, x2, y2, r) => {
			const out = [];
			for (let gy = Math.floor((Math.min(y1, y2) - r) / MG); gy <= Math.floor((Math.max(y1, y2) + r) / MG); gy++)
				for (let gx = Math.floor((Math.min(x1, x2) - r) / MG); gx <= Math.floor((Math.max(x1, x2) + r) / MG); gx++)
					for (const M of mgrid.get(gx + ',' + gy) || []) if (distToSeg(M.x, M.y, x1, y1, x2, y2) <= r) out.push(M);
			return out;
		};
		const S0 = median(staves.map((St) => St.S));

		// --- NUCLEUL (Pașii 2.1–2.2): capete, tije, bare de măsură, grinzi — numai din graful trăsăturilor (noteCore) ---
		// Aici doar se traduc obiectele nucleului în înregistrările de ieșire: coordonate, portativul (pentru u/v), forma
		// capului. Nicio decizie de identitate nu se ia în acest bloc.
		const core = noteCore(topo, SG.rowOf, lines, SG.rowOfStroke);
		const rowOf = core.rowOf;
		const gN = topo ? topo.nodes : [], gE = topo ? topo.edges : [];
		// (primitivele care dețin muchiile unor trăsături — fără rândurile de portativ —, cea mai lungă întâi)
		const primOf = (sids) => {
			const w = new Map();
			for (const z of sids) for (const e of topo.strokes[z].edges) { const id = (gE[e].lineIds || [])[0]; if (id !== undefined && !rowOf.has(id)) w.set(id, (w.get(id) || 0) + (gE[e].length || 0)); }
			return [...w.entries()].sort((p, q) => q[1] - p[1] || p[0] - q[0]).map(([id]) => id);
		};
		const widthOf = (sids) => median(sids.flatMap((z) => topo.strokes[z].edges.flatMap((e) => gE[e].widths || [])));
		// (forma unei mulțimi de puncte, din momente — doar pentru ieșire: mărimea și axa capului)
		const shapeOfPts = (pts) => {
			if (!pts.length) return null;
			let sx = 0, sy = 0; for (const [x, y] of pts) { sx += x; sy += y; }
			const cx = sx / pts.length, cy = sy / pts.length; let xx = 0, yy = 0, xy = 0;
			for (const [x, y] of pts) { xx += (x - cx) ** 2; yy += (y - cy) ** 2; xy += (x - cx) * (y - cy); }
			xx /= pts.length; yy /= pts.length; xy /= pts.length;
			const tr = xx + yy, det = xx * yy - xy * xy, l1 = tr / 2 + Math.sqrt(Math.max(0, tr * tr / 4 - det)), l2 = Math.max(0, tr - l1);
			const ang = 0.5 * Math.atan2(2 * xy, xx - yy);
			return { cx, cy, a: 2 * Math.sqrt(l1), b: 2 * Math.sqrt(l2), axis: ((ang % Math.PI) + Math.PI) % Math.PI };
		};
		const runPts = (runs) => { const out = []; for (const [y, x0, x1] of runs || []) for (let x = Math.round(x0); x <= Math.round(x1); x++) out.push([x, y]); return out; };
		const heads = [], headOfRegion = new Map();
		const headFor = (rid) => {
			if (headOfRegion.has(rid)) return heads[headOfRegion.get(rid)];
			const g = core.regions[rid], pts = g.kind === 'masă' ? runPts(g.runs) : g.points || [];
			const sh = shapeOfPts(pts) || { cx: g.x, cy: g.y, a: 0, b: 0, axis: 0 };
			// (LEGACY: masa din inspect.js în care cade capul — punctele, pauzele și steagurile din carantină nu o mai iau)
			const pm = masses.filter((M) => M.bbox && g.x >= M.bbox[0] && g.x <= M.bbox[2] && g.y >= M.bbox[1] && g.y <= M.bbox[3]).sort((p, q) => Math.hypot(p.x - g.x, p.y - g.y) - Math.hypot(q.x - g.x, q.y - g.y))[0];
			const Hh = { id: heads.length, x: g.x, y: g.y, a: sh.a, b: sh.b, axis: sh.axis, area: g.kind === 'masă' ? g.area : Math.PI * sh.a * sh.b, hollow: g.fill === 'gol', fillAlternatives: g.fillAlternatives, massId: pm ? pm.id : null, stems: [], split: false, region: rid, regionKind: g.kind, graphMass: g.kind === 'masă' ? g.mass : null };
			Hh.U = Ucoord(Hh.x, Hh.y); heads.push(Hh); headOfRegion.set(rid, Hh.id);
			return Hh;
		};
		const keep = core.stems.map((cs) => {
			const s = topo.strokes[cs.stroke], n0 = gN[s.ends[0]], n1 = gN[s.ends[1]], mx = (n0.x + n1.x) / 2, my = (n0.y + n1.y) / 2, pa = provAt(mx, my), ids = primOf([cs.stroke]);
			const st = { id: cs.id, lineId: ids.length ? ids[0] : null, lineIds: ids, staff: pa.k, x1: n0.x, y1: n0.y, x2: n1.x, y2: n1.y, ends: [{ x: n0.x, y: n0.y }, { x: n1.x, y: n1.y }], headEnd: cs.free === null ? null : 1 - cs.free, heads: [], beams: cs.beams.slice(), beamCount: cs.beamCount, U: Ucoord(mx, my), S: pa.St.S, len: cs.pos[cs.pos.length - 1] / pa.St.S, stroke: cs.stroke, coreAlternatives: cs.alternatives.slice() };
			for (const rid of cs.regions) { const Hh = headFor(rid); st.heads.push(Hh.id); if (Hh.stems.indexOf(st.id) < 0) Hh.stems.push(st.id); }
			return st;
		});
		const beams = core.beams.map((B) => {
			const ends = [...new Set(B.strokes.flatMap((z) => topo.strokes[z].closed ? [] : topo.strokes[z].ends))].map((n) => gN[n]);
			let p = ends[0], q = ends[ends.length - 1], dm = -1;
			for (const a of ends) for (const b of ends) { const d = Math.hypot(a.x - b.x, a.y - b.y); if (d > dm) { dm = d; p = a; q = b; } }
			const ids = primOf(B.strokes);
			return { id: B.id, kind: 'linie', lineId: ids.length ? ids[0] : null, lineIds: ids, massIds: [], x1: p ? p.x : 0, y1: p ? p.y : 0, x2: q ? q.x : 0, y2: q ? q.y : 0, thickness: widthOf(B.strokes), stems: B.stems.slice(), strokes: B.strokes.slice() };
		});
		// (LEGACY: grosimea barei — doar pentru felul barei compuse în carantina măsurilor; nucleul n-o citește)
		const barlines = core.bars.map((b, i) => {
			const s = topo.strokes[b.stroke], n0 = gN[s.ends[0]], n1 = gN[s.ends[1]], ids = primOf([b.stroke]), t = widthOf([b.stroke]), S = staves[b.staves[0]].S;
			return { id: i, lineId: ids.length ? ids[0] : null, lineIds: ids, staves: b.staves.slice(), thick: t >= LEGACY.barThick * S, thickness: t, x1: n0.x, y1: n0.y, x2: n1.x, y2: n1.y, U: Ucoord((n0.x + n1.x) / 2, (n0.y + n1.y) / 2), stroke: b.stroke };
		});
		const barIds = new Set(barlines.flatMap((b) => b.lineIds));

		// --- liniile perpendiculare pe portativ: bucăți drepte (sau curbe aproape drepte), lipite în lanțuri coliniare ---
		// (cu tot cu cele groase: bara finală a unei piese e groasă; tijele și liniile alterațiilor sunt subțiri)
		const perpPieces = [];
		for (const L of lines) {
			if (L.closed || staffRow.has(L.id) || !(L.length > 0)) continue;
			let e = endsOf(L); if (!e) continue;
			if (L.type !== 'straight') {
				// o tijă e o trăsătură dreaptă, nu un arc: o curbă trece doar dacă MIEZUL ei (fără ~0.8 S la fiecare capăt, unde
				// se poate agăța de un cap sau de o grindă) e drept; tija se măsoară atunci pe dreapta miezului
				const pts = L.points, [p, q] = e, core = pts.filter((r) => Math.hypot(r[0] - p[0], r[1] - p[1]) > 0.8 * S0 && Math.hypot(r[0] - q[0], r[1] - q[1]) > 0.8 * S0);
				if (core.length < 3) { // (o bucată prea scurtă pentru un miez: dreaptă dacă abaterea de la coardă e mică)
					let dv = 0; for (const r of pts) dv = Math.max(dv, distToSeg(r[0], r[1], p[0], p[1], q[0], q[1]));
					if (dv > 0.12 * S0) continue;
				} else {
				const c0 = core[0], c1 = core[core.length - 1], cl = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]); if (!(cl > 0)) continue;
				let dev = 0; for (const r of core) dev = Math.max(dev, distToSeg(r[0], r[1], c0[0], c0[1], c1[0], c1[1]));
				if (dev > 0.12 * S0) continue;
				const ux = (c1[0] - c0[0]) / cl, uy = (c1[1] - c0[1]) / cl, pr = (r) => { const t = (r[0] - c0[0]) * ux + (r[1] - c0[1]) * uy; return [c0[0] + t * ux, c0[1] + t * uy]; };
				if (distToSeg(p[0], p[1], ...pr(p), ...pr(p)) > 0.5 * S0 || distToSeg(q[0], q[1], ...pr(q), ...pr(q)) > 0.5 * S0) continue;
				e = [pr(p), pr(q)];
				}
			}
			// (o bucată scurtă are direcția măsurată cu zgomot: toleranță dublă; linia întreagă e verificată după lipire)
			const a = ((Math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]) % Math.PI) + Math.PI) % Math.PI;
			if (angDiff(a, th + Math.PI / 2) > (L.length < 1.5 * S0 ? 2 : 1) * o.stemAngle * DEG) continue;
			const mid = [(e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2], pa = provAt(mid[0], mid[1]), S = pa.St.S;
			if (L.thickness > 0.8 * S || L.length < 0.5 * S) continue;
			const pe = e.map((p) => ({ x: p[0], y: p[1], U: Ucoord(p[0], p[1]), V: Vcoord(p[0], p[1]) })).sort((p, q) => p.V - q.V);
			perpPieces.push({ L, staff: pa.k, S, pe, U: (pe[0].U + pe[1].U) / 2, V0: pe[0].V, V1: pe[1].V });
		}
		// bucățile coliniare ale aceleiași linii, despărțite de un gol mic (o linie care o traversează — de portativ, de
		// grindă — o poate rupe la extracție): o singură linie, cu toate bucățile ei
		perpPieces.sort((p, q) => p.V0 - q.V0);
		const par = perpPieces.map((_, i) => i), root = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
		for (let i = 0; i < perpPieces.length; i++) for (let j = i + 1; j < perpPieces.length; j++) {
			const A = perpPieces[i], B = perpPieces[j], S = Math.min(A.S, B.S), gap = B.V0 - A.V1;
			if (B.V0 - A.V1 > 0.45 * S && B.V0 > A.V1) { if (B.V0 - A.V1 > 2 * S0) break; continue; }
			// (grosimea unei bucăți scurte e măsurată zgomotos: până la 2.5×)
			if (gap < -0.3 * S || Math.abs(B.U - A.U) > 0.25 * S || Math.max(A.L.thickness, B.L.thickness) > 2.5 * Math.min(A.L.thickness, B.L.thickness)) continue;
			par[root(j)] = root(i);
		}
		const chains = new Map(); perpPieces.forEach((P0, i) => { const r = root(i); if (!chains.has(r)) chains.set(r, []); chains.get(r).push(P0); });
		const mkChain = (ch) => {
			const top = ch.reduce((a, b) => (b.V0 < a.V0 ? b : a)), bot = ch.reduce((a, b) => (b.V1 > a.V1 ? b : a)), main = ch.reduce((a, b) => (b.L.length > a.L.length ? b : a));
			const length = Math.hypot(bot.pe[1].x - top.pe[0].x, bot.pe[1].y - top.pe[0].y);
			const mx = (top.pe[0].x + bot.pe[1].x) / 2, my = (top.pe[0].y + bot.pe[1].y) / 2, pa = provAt(mx, my), St = pa.St, S = St.S;
			const ends = [top.pe[0], bot.pe[1]].map((q) => Object.assign({}, q, { pv: staffPosProv(St, q.U, q.V) }));
			if (length < 1.2 * S) return null;
			const ca = ((Math.atan2(ends[1].y - ends[0].y, ends[1].x - ends[0].x) % Math.PI) + Math.PI) % Math.PI;
			if (angDiff(ca, th + Math.PI / 2) > o.stemAngle * DEG) return null;
			const thick = median(ch.map((q) => q.L.thickness));
			const L = ch.length === 1 ? main.L : { id: main.L.id, type: 'straight', thickness: thick, length };
			return { L, id: main.L.id, lineIds: ch.map((q) => q.L.id), pieces: ch.slice().sort((a, b) => a.V0 - b.V0), staff: pa.k, S, ends, U: (ends[0].U + ends[1].U) / 2, V0: ends[0].V, V1: ends[1].V, len: length / S };
		};
		const perpAll = [];
		for (const ch of chains.values()) { const A = mkChain(ch); if (A) perpAll.push(A); }
		// (o tijă la capătul unui grup se topește cu capetele grinzilor care se opresc în ea: extractorul îi măsoară
		//  grosimea împreună cu ele. Grosimea adevărată a trăsăturii e cea din porțiunile ei libere: cvartila de jos a
		//  lățimilor de cerneală de-a lungul ei, din imagine)
		const inkThick = (A) => {
			if (A.tInk !== undefined) return A.tInk;
			const [p, q] = A.ends, l = Math.hypot(q.x - p.x, q.y - p.y) || 1, nx = -(q.y - p.y) / l, ny = (q.x - p.x) / l, ws = [];
			for (let t = 0.1; t <= 0.9001; t += 0.8 / Math.max(4, Math.round(l / 2))) { const w = inkWidth(p.x + t * (q.x - p.x), p.y + t * (q.y - p.y), nx, ny, A.S); if (w > 0) ws.push(w); }
			ws.sort((x, y) => x - y);
			return (A.tInk = ws.length >= 4 ? ws[Math.floor(ws.length / 4)] : null);
		};
		const thinByInk = (A, lim) => { if (!grayAt || A.L.thickness <= lim) return false; const t = inkThick(A); if (t === null || t > lim) return false; A.L = Object.assign({}, A.L, { thickness: t, inkThickness: true }); return true; };
		// (capătul vizibil al unei tije nu e mereu capătul ei: extractorul o poate opri la o linie de portativ pe care o
		//  traversează chiar lângă cap, ori în mijlocul teancului de grinzi. Cerneala continuă pe axa ei: capătul se mută
		//  până unde se termină cerneala, cel mult 3 S — prin cap, prin tot teancul de grinzi de la capătul liber)
		// (capătul unei bucăți văzute într-o grindă e tras lateral de cerneala grinzii: axa ei e puțin strâmbă. Când pe
		//  axă nu mai e cerneală, firul se caută alături — la cel mult 2 px de unde a fost și 0.3 S de axă, o dungă
		//  îngustă cât o tijă, nu marginea unei grinzi — și se urmează de acolo)
		const extendInk = (A) => {
			if (!grayAt) return A;
			const lim = Math.max(1.5, 0.3 * A.S), narrow = Math.max(0.35 * A.S, 2.5);
			const ends = A.ends.map((E, e) => {
				const F = A.ends[1 - e], l = Math.hypot(E.x - F.x, E.y - F.y) || 1, ux = (E.x - F.x) / l, uy = (E.y - F.y) / l;
				const at = (t, w) => [E.x + (t + 0.5) * ux - w * uy, E.y + (t + 0.5) * uy + w * ux];
				const ink = (t, w) => grayAt(...at(t, w)) < 0.5;
				// (recentrarea urmărește deriva propriei trăsături: cerneala de la noul centru trebuie să fie, cu un pas
				//  înapoi, legată pe lățime de cea de la vechiul centru; o trăsătură separată de un gol alb — verticala unei
				//  alterații lipite de capul de la capătul tijei — e alt semn, iar tija se termină acolo)
				const joined = (t, a, b) => { for (let w = Math.min(a, b); w <= Math.max(a, b) + 1e-9; w += 0.5) if (!ink(t, w)) return false; return true; };
				// (o tijă subțire poate avea o ruptură albă de tipar: golul scurt — ≤ 0.6 S, pe aceeași axă — se trece doar
				//  dacă dincolo de el cerneala continuă pe axă și ajunge, fără altă întrerupere, la o masă de mărimea unui
				//  cap (≥ 0.7 S de-a lungul tijei); o singură ruptură pe capăt)
				const onAxis = (t, w0) => [0, 0.6, -0.6].map((w) => w0 + w).find((w) => ink(t, w));
				const reachesHead = (t0, w0) => {
					let run = 0;
					for (let t = t0; t < t0 + 2.5 * A.S; t += 0.5) {
						const wc = onAxis(t, w0); if (wc === undefined) return false;
						run = inkWidth(...at(t, wc), -uy, ux, 2 * narrow) > narrow ? run + 0.5 : 0;
						if (run >= 0.7 * A.S) return true;
					}
					return false;
				};
				// (o tijă care se oprește într-o masă — capul ei, o grindă — s-a terminat acolo; dincolo de gol e alt semn,
				//  de pildă tija altei voci pe aceeași axă. Ruptura de tipar e într-o trăsătură subțire.)
				const endsOnMass = (t1, w0) => {
					let run = 0;
					for (let t = t1 - 0.5; t >= Math.max(-0.5, t1 - 0.8 * A.S); t -= 0.5) {
						const wc = onAxis(t, w0); if (wc === undefined) break;
						run = inkWidth(...at(t, wc), -uy, ux, 2 * narrow) > narrow ? run + 0.5 : 0;
						if (run > 0.3 * A.S) return true;
					}
					return false;
				};
				// (pe partea capetelor, tija se termină în ultimul cap traversat: dincolo de el, fără alt cap — al acordului —,
				//  cerneala de pe axă e a altui semn sau o linie de portativ; capătul rămâne la ieșirea din cap)
				let t = 0, w0 = 0, bridged = false, run = 0, headExit = null, headExitW = 0;
				//  (un rând de cap e lat de 0.35–2 S peste axă; o grindă sau o linie de portativ e mai lată — rând neutru, nici nu
				//  adaugă, nici nu rupe; capul ține ≥ 0.65 S de-a lungul tijei)
				const track = (t) => {
					const wc = onAxis(t, w0), wd = wc === undefined ? 0 : inkWidth(...at(t, wc), -uy, ux, 3 * A.S);
					if (wd > 2 * A.S) return;
					if (wd > narrow) run += 0.5; else { if (run >= 0.65 * A.S) { headExit = t; headExitW = w0; } run = 0; }
				};
				while (t < 3 * A.S) {
					track(t);
					if (onAxis(t, w0) === undefined) {
						const w1 = [1, -1, 1.5, -1.5, 2, -2].map((d) => w0 + d).find((w) => Math.abs(w) <= lim && ink(t, w) && inkWidth(...at(t, w), -uy, ux, 2 * narrow) <= narrow && joined(t - 0.5, w0, w));
						if (w1 !== undefined) w0 = w1;
						else {
							let g = 0.5; while (g <= 0.6 * A.S && onAxis(t + g, w0) === undefined) g += 0.5;
							if (bridged || t < 0.5 || g > 0.6 * A.S || endsOnMass(t, w0) || !reachesHead(t + g, w0)) break;
							bridged = true; t += g;
						}
					}
					t += 0.5;
				}
				if (run >= 0.65 * A.S) headExit = null; // (drumul s-a oprit chiar într-un cap)
				if (headExit !== null && headExit < t) { t = headExit; w0 = headExitW; }
				if (t < 0.5) return E;
				// (capătul se abate de la axa măsurată cel mult cât deriva unei tije drepte — ~3° —: recentrarea făcută prin
				//  cerneala lată a unui cap ține drumul pe cerneală, dar nu înclină tija)
				const wE = Math.max(-Math.max(0.5, 0.05 * t), Math.min(Math.max(0.5, 0.05 * t), w0));
				const x = E.x + t * ux - wE * uy, y = E.y + t * uy + wE * ux, U = Ucoord(x, y), V = Vcoord(x, y);
				return Object.assign({}, E, { x, y, U, V, pv: staffPosProv(staves[A.staff], U, V), ink: t });
			});
			if (ends[0] === A.ends[0] && ends[1] === A.ends[1]) return A;
			const len = Math.hypot(ends[1].x - ends[0].x, ends[1].y - ends[0].y) / A.S;
			return Object.assign({}, A, { ends, len, V0: ends[0].V, V1: ends[1].V });
		};
		for (const A of perpAll) {
			if (thinByInk(A, o.stemThick * A.S) || A.L.thickness <= o.stemThick * A.S || !grayAt) continue;
			// (o bucată văzută doar în teancul de grinzi — unde capetele grinzilor o îngroașă — are porțiunea liberă pe
			//  cerneala care continuă pe axa ei: grosimea trăsăturii se măsoară și acolo)
			const E = extendInk(A), t = E !== A ? inkThick(E) : null;
			if (t !== null && t <= o.stemThick * A.S) A.L = Object.assign({}, A.L, { thickness: t, inkThickness: true });
		}
		const perpLines = perpAll.filter((A) => A.L.thickness <= o.stemThick * A.S); // subțiri: tije, alterații, bare simple

		// --- 2. CAPETE lipite de liniile perpendiculare: întâi sonde ieftine (inspectRegion) la capete; inspectAlong doar
		// unde poate fi un acord cu tija vizibilă pe lângă capete (o linie destul de lungă, cu un cap deja găsit) ---
		const headShaped = (M, S) => {
			const sh = shapeOf(M); if (!sh) return null;
			const A = (M.area || 0) / (S * S), maj = 2 * sh.a / S, min = 2 * sh.b / S;
			if (A < o.headArea[0] || A > o.headArea[1] || maj < o.headMajor[0] || maj > o.headMajor[1] || min < o.headMinor[0] || min > o.headMinor[1] || maj > 2.2 * min) return null;
			return sh;
		};
		// burta unui bemol: mică, goală (sau cu centrul gol)
		const bulbShaped = (M, S) => {
			const sh = shapeOf(M); if (!sh || !(M.hollow || M.centerEmpty)) return null;
			const A = (M.area || 0) / (S * S); if (A < 0.12 || A > 0.9 || 2 * sh.a > 1.8 * S) return null;
			return sh;
		};
		// distanța de la conturul elipsei până la segmentul tijei
		const contactOf = (sh, A) => {
			const [p, q] = [A.ends[0], A.ends[1]], dx = q.x - p.x, dy = q.y - p.y, l2 = dx * dx + dy * dy;
			const t = l2 > 0 ? Math.max(0, Math.min(1, ((sh.cx - p.x) * dx + (sh.cy - p.y) * dy) / l2)) : 0;
			const fx = p.x + t * dx, fy = p.y + t * dy, dd = Math.hypot(sh.cx - fx, sh.cy - fy);
			if (dd < 1e-9) return -sh.b;
			const phi = Math.atan2(fy - sh.cy, fx - sh.cx) - sh.axis, r = sh.a * sh.b / Math.hypot(sh.b * Math.cos(phi), sh.a * Math.sin(phi));
			return dd - r;
		};
		// partea (în U provizoriu) pe care stă o masă față de tijă: din cât se întinde cerneala ei de fiecare parte
		const sideOf = (M, A) => {
			if (!M.bbox) return Math.sign(Ucoord(M.x, M.y) - A.U) || 1;
			const [x0, y0, x1, y1] = M.bbox, us = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => Ucoord(x, y) - A.U);
			return Math.max(...us) >= -Math.min(...us) ? 1 : -1;
		};
		// masele de cap (și burțile de bemol) lipite de o linie perpendiculară A
		// (liniile groase cât un cap, cu cutia lor — pentru sondele capetelor)
		const thickLines = lines.filter((L) => !L.closed && (L.thickness || 0) >= 0.8 * Math.min(...staves.map((St) => St.S)) && (L.points || []).length).map((L) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of L.points) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); } return { id: L.id, thickness: L.thickness, bb: [x0, y0, x1, y1] }; });
		// (LEGACY: chiralitatea unei note — folosită doar de sondele carantinei, pentru alterații și bemoli)
		const chiralOK = (A, f) => { // capul la capătul f.e, pe partea lui: o notă are produsul (jos? +1 : -1)·(dreapta? +1 : -1) = -1
			const E = A.ends[f.e], F = A.ends[1 - f.e], low = E.V > F.V ? 1 : -1, side = Ucoord(f.sh.cx, f.sh.cy) > A.U ? 1 : -1;
			return low * side === -1;
		};
		const inspectCand = (A) => {
			const S = A.S, total = Math.hypot(A.ends[1].x - A.ends[0].x, A.ends[1].y - A.ends[0].y) || 1;
			const endOf = (sh) => { // capătul lângă care stă centrul (pe direcția tijei), cât de departe de el, și poziția s
				const ex = (A.ends[1].x - A.ends[0].x) / total, ey = (A.ends[1].y - A.ends[0].y) / total, s = (sh.cx - A.ends[0].x) * ex + (sh.cy - A.ends[0].y) * ey;
				return s <= total / 2 ? { e: 0, from: s, s } : { e: 1, from: total - s, s };
			};
			const found = [], bulbs = [];
			// (aceeași masă poate veni de două ori — tăiată, din inspectAlong, și întreagă, din sondă: rămâne cea mai mare)
			const put = (list, it) => {
				const k = list.findIndex((q) => Math.hypot(q.sh.cx - it.sh.cx, q.sh.cy - it.sh.cy) <= 0.45 * S);
				if (k < 0) list.push(it); else if ((it.M.area || 0) > (list[k].M.area || 0)) list[k] = it;
			};
			const pieces = []; // toate masele văzute (pentru inelele rupte în arce)
			const consider = (M) => {
				if (M.bbox && !M.ring) pieces.push(M);
				const sh = shapeOf(M); if (!sh || contactOf(sh, A) > o.headReach * S) return;
				if (Math.abs(staffPosProv(staves[A.staff], Ucoord(sh.cx, sh.cy), Vcoord(sh.cx, sh.cy))) > o.headZone) return; // în dreptul portativului (titluri, versuri: nu)
				// un cap de notă stă la un capăt al tijei (near) — sau, într-un acord, de-a lungul ei (lângă celelalte capete)
				const at = endOf(sh), near = at.from <= 1.0 * S;
				// (o tijă se prinde de cap pe o parte a lui: centrul capului e la cel puțin ~0.3 S lateral de ea — o linie care trece
				//  prin mijlocul capului nu e tija lui; excepție: pata lată, centrată pe tijă, a unei secunde lipite)
				const lat = Math.abs(Ucoord(sh.cx, sh.cy) - A.U), hs = headShaped(M, S);
				if (hs && lat < 0.3 * S && 2 * hs.a <= 1.5 * S) return;
				if (hs) { put(found, { M, sh: hs, e: at.e, s: at.s, near }); return; }
				const bs = bulbShaped(M, S); if (bs && near) put(bulbs, { M, sh: bs, e: at.e, side: sideOf(M, A) });
			};
			// sondele: la fiecare capăt, de o parte și de alta (capul poate începe chiar dincolo de capătul tijei: discul e
			// centrat puțin în afară și destul de mare cât să cuprindă un cap întreg — unul gol, tăiat, s-ar rupe în arce)
			// (un cap găsit deja întreg printre masele reziduale globale, lipit de capăt, scutește sondele acelui capăt — dacă
			//  stă pe partea unei note; o masă pe partea cealaltă, o bucată de grindă dintre tije, nu ascunde capul adevărat)
			for (const M of massGrid(A.ends[0].x, A.ends[0].y, A.ends[1].x, A.ends[1].y, 1.5 * S)) if (headShaped(M, S)) consider(M);
			if (P.inspectRegion) for (const e of [0, 1]) {
				if (found.some((f) => f.near && f.e === e && chiralOK(A, f))) continue;
				const E = A.ends[e], F = A.ends[1 - e], eo = [(E.x - F.x) / total, (E.y - F.y) / total];
				for (const sg of [-1, 1]) for (const M of P.inspectRegion(E.x + 0.45 * S * eo[0] + sg * 0.5 * S * d0[0], E.y + 0.45 * S * eo[1] + sg * 0.5 * S * d0[1], 1.25 * S, A.id) || []) consider(M);
				// (o „linie” groasă cât un cap — un șir de capete vecine urmărit de extractor ca o trăsătură — care trece prin
				//  sondă și nu se termină în ea e scoasă din cerneala sondei, cu tot cu capete; fără niciun cap de notă găsit
				//  — cu chiralitatea unei note —, sonda se repetă cu ea păstrată ca cerneală)
				if (!found.some((f) => f.near && f.e === e && chiralOK(A, f))) {
					const cx = E.x + 0.45 * S * eo[0], cy = E.y + 0.45 * S * eo[1];
					const keep = thickLines.filter((L) => L.id !== A.id && A.lineIds.indexOf(L.id) < 0 && L.bb[0] <= cx + 2 * S && L.bb[2] >= cx - 2 * S && L.bb[1] <= cy + 2 * S && L.bb[3] >= cy - 2 * S && L.thickness >= 0.8 * S).map((L) => L.id);
					if (keep.length) for (const sg of [-1, 1]) for (const M of P.inspectRegion(cx + sg * 0.5 * S * d0[0], cy + sg * 0.5 * S * d0[1], 1.25 * S, A.id, keep) || []) consider(M);
				}
			}
			// burțile de bemol: și din masele reziduale globale de lângă capete (o sondă locală poate lipi burta de linia
			// unui bemol vecin, din armură)
			for (const M of massGrid(A.ends[0].x, A.ends[0].y, A.ends[1].x, A.ends[1].y, 1.5 * S)) if (bulbShaped(M, S)) {
				const sh = shapeOf(M); if (contactOf(sh, A) > o.headReach * S) continue;
				const at = endOf(sh); if (at.from <= 1.0 * S) put(bulbs, { M, sh, e: at.e, side: sideOf(M, A) });
			}
			// inspectAlong (coridorul liniei): dacă sondele n-au putut răspunde (nu există), sau pentru o linie scurtă, cât un
			// bemol, fără nimic găsit (burta desenată din arce de linie)
			// (capetele unui acord de-a lungul tijei: încă o pereche de sonde la 1 S și la 2 S de capătul cu capete)
			if (P.inspectRegion && A.len >= o.chordLen) for (const e of [...new Set(found.filter((f) => f.near).map((f) => f.e))]) {
				const E = A.ends[e], F = A.ends[1 - e], ei = [(F.x - E.x) / total, (F.y - E.y) / total];
				for (const k of [1, 2]) for (const sg of [-1, 1]) for (const M of P.inspectRegion(E.x + k * S * ei[0] + sg * 0.5 * S * d0[0], E.y + k * S * ei[1] + sg * 0.5 * S * d0[1], 0.9 * S, A.id) || []) consider(M);
			}
			const needAlong = !P.inspectRegion || (!found.length && !bulbs.length && A.len <= 3.6);
			if (P.inspectAlong && needAlong) for (const id of A.lineIds) for (const m of P.inspectAlong(id) || []) consider(m.mass);
			// un cap gol tăiat în arce de o linie care trece prin el (o doime pe o linie a portativului): arcele mici de lângă
			// capăt care înconjoară împreună un loc gol cât un cap (în sistemul portativului: ~0.9–1.8 × 0.6–1.3 S) = un cap gol
			for (const e of [0, 1]) {
				if (found.some((f) => f.near && f.e === e)) continue;
				const E = A.ends[e], arcs = pieces.filter((M) => (M.area || 0) >= 0.02 * S * S && !headShaped(M, S) && Math.hypot(M.x - E.x, M.y - E.y) <= 1.4 * S);
				const uniq = []; for (const M of arcs) if (!uniq.some((q) => Math.hypot(q.x - M.x, q.y - M.y) < 0.15 * S && Math.abs((q.area || 0) - (M.area || 0)) < 0.02 * S * S)) uniq.push(M);
				if (uniq.length < 2) continue;
				// (grupul crește din arcul cel mai apropiat de capăt, cât timp rămâne cât un cap: arcele a două capete vecine nu
				//  se adună într-unul)
				const ext = (list) => { let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity; for (const M of list) { const [x0, y0, x1, y1] = M.bbox; for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) { const U = Ucoord(x, y), V = Vcoord(x, y); u0 = Math.min(u0, U); u1 = Math.max(u1, U); v0 = Math.min(v0, V); v1 = Math.max(v1, V); } } return { u0, u1, v0, v1 }; };
				uniq.sort((p2, q2) => Math.hypot(p2.x - E.x, p2.y - E.y) - Math.hypot(q2.x - E.x, q2.y - E.y));
				const grp = [uniq[0]], rest = uniq.slice(1);
				for (;;) {
					const g = ext(grp), gc = [(g.u0 + g.u1) / 2, (g.v0 + g.v1) / 2];
					rest.sort((p2, q2) => Math.hypot(Ucoord(p2.x, p2.y) - gc[0], Vcoord(p2.x, p2.y) - gc[1]) - Math.hypot(Ucoord(q2.x, q2.y) - gc[0], Vcoord(q2.x, q2.y) - gc[1]));
					const nx = rest.find((M) => { const t = ext(grp.concat([M])); return (t.u1 - t.u0) <= 1.8 * S && (t.v1 - t.v0) <= 1.3 * S; });
					if (!nx) break; grp.push(nx); rest.splice(rest.indexOf(nx), 1);
				}
				if (grp.length < 2) continue;
				const { u0, u1, v0, v1 } = ext(grp), ar = grp.reduce((s2, M) => s2 + (M.area || 0), 0), wU = (u1 - u0) / S, hV = (v1 - v0) / S;
				if (wU < 0.7 || wU > 1.8 || hV < 0.6 || hV > 1.3 || ar > 0.9 * S * S || ar < 0.12 * S * S) continue;
				// (de o parte și de alta a centrului: arcele înconjoară locul gol)
				const cU = (u0 + u1) / 2, cV = (v0 + v1) / 2;
				if (!grp.some((M) => Vcoord(M.x, M.y) < cV - 0.1 * S) || !grp.some((M) => Vcoord(M.x, M.y) > cV + 0.1 * S)) continue;
				const cx = cU * d0[0] + cV * n0[0], cy = cU * d0[1] + cV * n0[1];
				consider({ ring: true, x: cx, y: cy, area: ar, hollow: true, centerEmpty: true, bbox: [cx - (u1 - u0) / 2, cy - (v1 - v0) / 2, cx + (u1 - u0) / 2, cy + (v1 - v0) / 2], ellipse: { cx, cy, a: (u1 - u0) / 2, b: (v1 - v0) / 2, angle: -th / DEG }, moments: { a: (u1 - u0) / 2, b: (v1 - v0) / 2, angle: -th / DEG } });
			}
			return { found, bulbs, total };
		};

		// --- elemente „bară” pentru alterații: linii scurte groase sau mase alungite, culcate față de portativ ---
		// Liniile de portativ (și bucățile coliniare cu ele) NU sunt bare: stau separat (staffBars) și pot doar COMPLETA un
		// diez așezat într-un spațiu — acolo ambele bare cad pe linii și, la rezoluție mică, extractorul o înghite pe una
		// în linia portativului (vezi mai jos: niciodată singure, niciodată la becar).
		const barItems = [], staffBars = [];
		for (const L of lines) {
			if (L.closed || !(L.length > 0)) continue;
			const a = axial(L); if (a === null || angDiff(a, th) > 50 * DEG) continue;
			const e = endsOf(L), mid = [(e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2], pa = provAt(mid[0], mid[1]);
			const pU = Ucoord(e[0][0], e[0][1]), pV = Vcoord(e[0][0], e[0][1]), qU = Ucoord(e[1][0], e[1][1]), qV = Vcoord(e[1][0], e[1][1]);
			const item = { kind: 'linie', id: L.id, x: mid[0], y: mid[1], U: (pU + qU) / 2, V: (pV + qV) / 2, half: L.length / 2, axis: a, t: L.thickness, seg: [pU, pV, qU, qV] };
			if (staffLike.has(L.id)) { staffBars.push(item); continue; }
			// (barele unui diez / becar sunt mai groase decât liniile portativului)
			if (L.thickness < Math.max(0.15 * pa.St.S, 1.3 * lineT(pa.St))) continue;
			// (oricât de lungă: bara unui diez poate fi lipită de extractor de o altă bară groasă de alături)
			barItems.push(item);
		}
		for (const M of masses) {
			// (barele becarului, scurte între cele două linii, sunt doar puțin alungite; dar sunt subțiri — un cap de notă nu e.
			//  Una mică — sub ~0.9 S, cât spațiul dintre liniile becarului la rezoluție mică — iese aproape rotundă: axa ei
			//  nu spune nimic, decide doar așezarea între cele două linii, mai jos)
			const sh = shapeOf(M); if (!sh) continue;
			const pa = provAt(sh.cx, sh.cy); if (2 * sh.a > 2.2 * pa.St.S || 2 * sh.a < 0.5 * pa.St.S || 2 * sh.b > 0.6 * pa.St.S) continue;
			if (2 * sh.a >= 0.9 * pa.St.S && (angDiff(sh.axis, th) > 50 * DEG || sh.a < 1.2 * sh.b)) continue;
			barItems.push({ kind: 'masă', id: M.id, x: sh.cx, y: sh.cy, U: Ucoord(sh.cx, sh.cy), V: Vcoord(sh.cx, sh.cy), half: sh.a, axis: sh.axis, t: 2 * sh.b });
		}

		// --- 4b'. ALTERAȚIA DIN CERNEALA LOCALĂ (a doua părere, nefragilă la liniile rupte) ---
		// Glifa = masa de cerneală locală (inspectRegion) din jurul locului; liniile ei verticale se măsoară pe imagine,
		// ca treceri verticale de cerneală (cât de lungi și unde încep / se termină), nu din bucățile extrase de lines.js.
		// Două verticale de lungimi asemănătoare, la 0.3–1.0 S una de alta: aliniate = diez, decalate amândouă în același
		// sens (stânga sus, dreapta jos — becarul e simetric față de centru) = becar. O singură verticală cu o gaură lângă ea
		// = bemol (părere slabă). O verticală care iese din fereastră (± 2.2 S) e o tijă sau o bară, nu a alterației.
		const inkAcc = (pu, pv, S, wU) => {
			if (!grayAt || !P || !P.inspectRegion) return null;
			const XY = (u, v) => [u * d0[0] + v * n0[0], u * d0[1] + v * n0[1]], [cx, cy] = XY(pu, pv);
			const ms = (P.inspectRegion(cx, cy, 1.9 * S) || []).filter((m) => m.area > 0.25 * S * S && m.bbox);
			let g = null, gd = Infinity;
			for (const m of ms) {
				const [a, b, c, d] = m.bbox, P4 = [[a, b], [c, b], [a, d], [c, d]], us = P4.map(([x, y]) => Ucoord(x, y)), vs = P4.map(([x, y]) => Vcoord(x, y));
				const bx = { m, u0: Math.min(...us) - 0.5, u1: Math.max(...us) + 0.5, v0: Math.min(...vs) - 0.5, v1: Math.max(...vs) + 0.5 };
				if (bx.v1 - bx.v0 < 1.2 * S || bx.v1 - bx.v0 > 4.2 * S || bx.u1 - bx.u0 > 2.4 * S) continue;
				const dd = Math.hypot(Math.max(0, bx.u0 - pu, pu - bx.u1), Math.max(0, bx.v0 - pv, pv - bx.v1));
				if (dd < gd) { gd = dd; g = bx; }
			}
			if (gd > 0.8 * S) g = null;
			// (fereastra se centrează pe glifă: locul dat poate fi burta unui bemol sau o bucată a alterației)
			if (g && g.v1 - g.v0 >= 1.5 * S) pv = (g.v0 + g.v1) / 2;
			const u0 = g ? Math.min(g.u0 - 0.4 * S, pu - 0.6 * S) : pu - wU * S, u1 = g ? Math.max(g.u1 + 0.4 * S, pu + 0.6 * S) : pu + wU * S;
			const v0 = pv - 2.2 * S, v1 = pv + 2.2 * S, edge = (r) => r.a <= v0 + 0.6 || r.b >= v1 - 0.6, runs = [];
			for (let u = u0; u <= u1; u += 0.5) {
				let best = null, a = null, gap = 0, last = null;
				for (let v = v0; v <= v1 + 1e-9; v += 0.5) {
					const [X, Y] = XY(u, v);
					if (grayAt(X, Y) < 0.5) { if (a === null) a = v; last = v; gap = 0; }
					else if (a !== null) { gap += 0.5; if (gap > 1) { if (!best || last - a > best.l) best = { a, b: last, l: last - a }; a = null; gap = 0; } }
				}
				if (a !== null && (!best || last - a > best.l)) best = { a, b: last, l: last - a };
				runs.push({ u, r: best || { a: 0, b: 0, l: 0 } });
			}
			const cols = [];
			for (let k = 0; k < runs.length; k++) {
				const r = runs[k].r, L = r.l; if (L < 1.2 * S || L > 3.6 * S || edge(r)) continue;
				if ((k > 0 && runs[k - 1].r.l > L && !edge(runs[k - 1].r)) || (k + 1 < runs.length && runs[k + 1].r.l > L && !edge(runs[k + 1].r))) continue;
				const c = cols[cols.length - 1];
				if (c && runs[k].u - c.u < 0.3 * S) { if (L > c.l) cols[cols.length - 1] = { u: runs[k].u, a: r.a, b: r.b, l: L }; continue; }
				cols.push({ u: runs[k].u, a: r.a, b: r.b, l: L });
			}
			const hole = g && g.m.holeEllipse && g.m.holeArea > 0.03 * S * S;
			let pair = null;
			for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) {
				const du = cols[j].u - cols[i].u; if (du < 0.3 * S || du > 1.0 * S) continue;
				const sc = Math.min(cols[i].l, cols[j].l) - 0.5 * Math.abs(cols[i].l - cols[j].l) - Math.abs(du - 0.6 * S);
				if (!pair || sc > pair.sc) pair = { L: cols[i], R: cols[j], sc };
			}
			if (pair) {
				const offT = (pair.R.a - pair.L.a) / S, offB = (pair.R.b - pair.L.b) / S, m = Math.sign(offT) === Math.sign(offB) ? (Math.abs(offT) + Math.abs(offB)) / 2 : 0;
				// (becarul are verticala stângă urcată și pe cea dreaptă coborâtă — în cadrul portativului, oricum ar fi
				//  rotit; imaginea lui în oglindă nu e o alterație, ci de pildă o tijă cu steagurile lipite de ea)
				if (m >= 0.4 && offT < 0) return null;
				const kind = m >= 0.4 ? 'becar' : 'diez', margin = Math.min(1, Math.abs(m - 0.4) / 0.35);
				return { kind, conf: 0.55 + 0.35 * margin + (hole ? 0.05 : 0), cols: 2, glyph: !!g, hole: !!hole, U: (pair.L.u + pair.R.u) / 2, V: (Math.min(pair.L.a, pair.R.a) + Math.max(pair.L.b, pair.R.b)) / 2, off: [offT, offB], cols2: [pair.L, pair.R], box: g ? { u0: g.u0, u1: g.u1, v0: g.v0, v1: g.v1, holeArea: g.m.holeArea || 0, area: g.m.area } : null };
			}
			if (cols.length && hole) return { kind: 'bemol', conf: 0.45, cols: 1, glyph: true, hole: true, U: cols[0].u, V: pv, off: null };
			return null;
		};

		// --- 4a. DIEZI și BECARI: două linii subțiri paralele, apropiate, + două bare care le leagă ---
		// Perechile se aleg GLOBAL, cele mai strânse întâi (o tijă de lângă un diez nu-i poate „fura” o linie).
		const accidentals = [], accLine = new Set(), accBarLine = new Set(), accBarMass = new Set();
		const byU = perpLines.filter((A) => A.len <= 4 && !barIds.has(A.id)).sort((p, q) => p.U - q.U);
		// (barele, măsurate direct în cerneală, ÎNTRE cele două linii: la rezoluție mică, barele scurte ale unui diez sunt
		//  înghițite de extractor în liniile verticale — nu rămân nici linii, nici mase. Pe fiecare coloană dintre ele,
		//  trecerile de cerneală mai groase decât o linie de portativ (dar sub 0.8 S); o bară = o trecere la aceeași
		//  înălțime (± 0.3 S) pe cel puțin 60% din coloane)
		const inkBarsBetween = (A, B) => {
			if (!grayAt) return [];
			const S = A.S, St = staves[A.staff], XY = (u, v) => [u * d0[0] + v * n0[0], u * d0[1] + v * n0[1]];
			const u0 = A.U + A.L.thickness / 2 + 0.5, u1 = B.U - B.L.thickness / 2 - 0.5;
			const v0 = Math.min(A.V0, B.V0) - 0.3 * S, v1 = Math.max(A.V1, B.V1) + 0.3 * S, tMin = Math.max(0.22 * S, 1.5 * lineT(St));
			const cols = [];
			for (let u = u0; u <= u1 + 1e-9; u += 0.5) {
				const rs = []; let a = null, last = null;
				for (let v = v0; v <= v1 + 1e-9; v += 0.5) {
					if (grayAt(...XY(u, v)) < 0.5) { if (a === null) a = v; last = v; }
					else if (a !== null) { const l = last - a + 0.5; if (l >= tMin && l <= 0.8 * S) rs.push((a + last) / 2); a = null; }
				}
				if (a !== null) { const l = last - a + 0.5; if (l >= tMin && l <= 0.8 * S) rs.push((a + last) / 2); }
				cols.push(rs);
			}
			if (!cols.length) return [];
			const cl = [];
			for (const v of cols.flat().sort((p, q) => p - q)) { const c = cl[cl.length - 1]; if (c && v - c.vs[c.vs.length - 1] <= 0.3 * S) c.vs.push(v); else cl.push({ vs: [v] }); }
			return cl.filter((c) => c.vs.length >= 0.6 * cols.length).map((c) => ({ kind: 'cerneală', id: null, V: median(c.vs), lo: A.U - A.L.thickness / 2, hi: B.U + B.L.thickness / 2, half: (B.U - A.U) / 2, axis: th }));
		};
		const pairs = [];
		for (let i = 0; i < byU.length; i++) {
			const A = byU[i];
			for (let j = i + 1; j < byU.length && byU[j].U - A.U <= 0.9 * A.S; j++) {
				const B = byU[j]; if (B.staff !== A.staff) continue;
				const S = A.S, du = B.U - A.U; if (du < 0.25 * S) continue;
				// (la becar liniile sunt decalate: se suprapun doar pe înălțimea casetei, cam o treime din lungimea lor)
				const ov = Math.min(A.V1, B.V1) - Math.max(A.V0, B.V0), lmin = Math.min(A.V1 - A.V0, B.V1 - B.V0);
				if (ov < 0.3 * lmin) continue;
				// barele: trec peste amândouă liniile (o linie: își taie dreapta prin ambele, în înălțimea lor; o masă: centrul
				// între ele, întinderea până la ele) — fiecare cu înălțimea V la mijlocul diezului și întinderea pe U
				// (pe toată înălțimea celor două linii, nu doar unde se suprapun: liniile pot ieși rupte, decalate — un diez pe
				//  linii suplimentare, la rezoluție mică)
				const v0 = Math.min(A.V0, B.V0) - 0.3 * S, v1 = Math.max(A.V1, B.V1) + 0.3 * S;
				const bars = [];
				for (const b of barItems) {
					if (b.seg) {
						const [pU, pV, qU, qV] = b.seg, dU = qU - pU; if (Math.abs(dU) < 1e-6) continue;
						const tol = 0.2 * S / Math.abs(dU), tA = (A.U - pU) / dU, tB = (B.U - pU) / dU;
						if (Math.min(tA, tB) < -tol || Math.max(tA, tB) > 1 + tol) continue;
						const VA = pV + tA * (qV - pV), VB = pV + tB * (qV - pV);
						if (VA < A.V0 - 0.3 * S || VA > A.V1 + 0.3 * S || VB < B.V0 - 0.3 * S || VB > B.V1 + 0.3 * S) continue;
						bars.push({ kind: b.kind, id: b.id, V: (VA + VB) / 2, lo: Math.min(pU, qU), hi: Math.max(pU, qU), half: b.half, axis: b.axis });
					} else {
						if (b.V < v0 || b.V > v1 || b.U <= A.U - 0.15 * S || b.U >= B.U + 0.15 * S) continue;
						// (întinderea pe U a elipsei masei: funcția ei suport, cu tot cu lățime — nu doar proiecția axei mari)
						const r = Math.hypot(b.half * Math.cos(b.axis - th), (b.t / 2) * Math.sin(b.axis - th));
						bars.push({ kind: b.kind, id: b.id, V: b.V, lo: b.U - r, hi: b.U + r, half: b.half, axis: b.axis });
					}
				}
				// o linie de portativ care taie amândouă liniile, în înălțimea lor — doar candidat de completare (liniile unui
				// diez dintr-un spațiu ies adesea rupte chiar la liniile portativului: aceeași toleranță ca la barele adevărate)
				for (const b of staffBars) {
					const [pU, pV, qU, qV] = b.seg, dU = qU - pU; if (Math.abs(dU) < 1e-6) continue;
					const tol = 0.2 * S / Math.abs(dU), tA = (A.U - pU) / dU, tB = (B.U - pU) / dU;
					if (Math.min(tA, tB) < -tol || Math.max(tA, tB) > 1 + tol) continue;
					const VA = pV + tA * (qV - pV), VB = pV + tB * (qV - pV);
					if (VA < A.V0 - 0.3 * S || VA > A.V1 + 0.3 * S || VB < B.V0 - 0.3 * S || VB > B.V1 + 0.3 * S) continue;
					bars.push({ kind: 'linie', id: b.id, V: (VA + VB) / 2, lo: Math.min(pU, qU), hi: Math.max(pU, qU), half: b.half, staff: true, inside: Math.min(VA - A.V0, A.V1 - VA, VB - B.V0, B.V1 - VB) });
				}
				// pe înălțimi distincte (o bară poate apărea și ca linie, și ca masă: se păstrează una; o bară adevărată are
				// întâietate față de linia de portativ de pe aceeași înălțime)
				const better = (b, c) => (!!b.staff !== !!c.staff ? !b.staff : b.half > c.half);
				let lev = []; for (const b of bars.sort((p, q) => p.V - q.V)) { const last = lev[lev.length - 1]; if (last && b.V - last.V < 0.4 * S) { if (better(b, last)) lev[lev.length - 1] = b; } else lev.push(b); }
				// (fără două bare adevărate: barele din cerneală, dintre linii — fără să treacă de ele, diez sau becar decide
				//  decalajul liniilor)
				// (cu barele din cerneală, glifa trebuie să fie întreagă și curată: două verticale de lungimi apropiate — o tijă
				//  lângă linia unui bemol sau a unui steag nu e —, exact două bare, la 0.6–1.5 S una de alta, fiecare în
				//  întinderea ambelor verticale)
				let inkB = false;
				if (lev.filter((b) => !b.staff).length < 2 && Math.abs(A.len - B.len) <= 0.6) {
					const ib = inkBarsBetween(A, B), dv = ib.length === 2 ? (ib[1].V - ib[0].V) / S : 0;
					if (dv >= 0.6 && dv <= 1.5 && ib.every((b) => [A, B].every((X) => b.V >= X.V0 - 0.2 * S && b.V <= X.V1 + 0.2 * S))) { lev = ib; inkB = true; }
				}
				if (lev.length < 2) continue;
				// perechea de bare: la ~1 S una de alta (0.5–1.8 S), de preferat scurte (o linie lungă care trece peste ambele
				// linii — un legato, o grindă — nu e bara diezului)
				let pick = null;
				for (let i1 = 0; i1 < lev.length; i1++) for (let i2 = i1 + 1; i2 < lev.length; i2++) {
					const dv = (lev[i2].V - lev[i1].V) / S; if (dv < 0.5 || dv > 1.8) continue;
					// amândouă linii de portativ (diez într-un spațiu, cu AMBELE bare înghițite): doar două linii consecutive, una bine
					// în interiorul ambelor linii verticale, cealaltă cel puțin atingându-le (o verticală iese adesea ruptă chiar la
					// linia portativului), iar verticalele aliniate (fără decalajul becarului)
					if (lev[i1].staff && lev[i2].staff && (dv < 0.8 || dv > 1.2 || Math.max(lev[i1].inside, lev[i2].inside) < 0.3 * S || Math.min(lev[i1].inside, lev[i2].inside) < -0.15 * S || Math.abs((B.V0 + B.V1) - (A.V0 + A.V1)) / 2 > 0.45 * S)) continue;
					const sc = Math.abs(dv - 1) + [lev[i1], lev[i2]].filter((b) => 2 * b.half > 2.2 * S).length * 0.5;
					if (!pick || sc < pick.sc) pick = { b1: lev[i1], b2: lev[i2], sc };
				}
				if (!pick) continue;
				const { b1, b2 } = pick;
				// fiecare bară ajunge la amândouă liniile
				// (o masă se oprește la marginea liniei: cerneala de sub linie e a liniei — de aici și jumătatea grosimii ei)
				const ext = [b1, b2].map((b) => [b.lo, b.hi]), hA = A.L.thickness / 2, hB = B.L.thickness / 2;
				if (!ext.every(([l, r]) => l <= A.U + 0.2 * S + hA && r >= B.U - 0.2 * S - hB)) continue;
				const cA = (A.V0 + A.V1) / 2, cB = (B.V0 + B.V1) / 2, off = Math.abs(cB - cA) / S;
				// diez: barele trec de linii de ambele părți; becar: barele se opresc la ele (o casetă închisă) și liniile sunt
				// decalate. (Barele decid: liniile pot ieși rupte în bucăți, cu capetele măsurate mai prost.)
				const over = !inkB && ext.every(([l, r]) => l < A.U - 0.08 * S && r > B.U + 0.08 * S);
				const kind = over ? 'diez' : off >= 0.45 && off <= 1.6 ? 'becar' : off < 0.45 ? 'diez' : null;
				if (!kind) continue;
				// completat de o linie de portativ: doar un diez a cărui bară ADEVĂRATĂ trece de ambele linii și e paralelă cu
				// linia (barele unui diez sunt paralele; înclinarea lor, plus zgomotul unei mase mici, rămâne sub 40°)
				if ((b1.staff || b2.staff) && !(b1.staff && b2.staff)) { const real = b1.staff ? b2 : b1; if (!over || angDiff(real.axis, th) > 40 * DEG) continue; }
				pairs.push({ A, B, kind, b1, b2, du, score: pick.sc + du / S });
			}
		}
		pairs.sort((p, q) => p.score - q.score);
		for (const { A, B, kind, b1, b2 } of pairs) {
			if (accLine.has(A.id) || accLine.has(B.id)) continue;
			accLine.add(A.id); accLine.add(B.id); A.lineIds.concat(B.lineIds).forEach((id) => accLine.add(id));
			for (const b of [b1, b2]) if (!b.staff && b.kind !== 'cerneală') (b.kind === 'masă' ? accBarMass : accBarLine).add(b.id); // (barele lui nu sunt grinzi)
			accidentals.push({ kind, lineIds: A.lineIds.concat(B.lineIds), bars: [b1, b2].map((b) => ({ kind: b.kind, id: b.id })), U: (A.U + B.U) / 2, V: (b1.V + b2.V) / 2, staff: A.staff, S: A.S });
		}
		// (o verticală scurtă a cărei pereche s-a rupt în bucăți strâmbe — peste ea trece un legato, o linie de portativ —
		//  e totuși a unei alterații dacă cerneala locală arată glifa întreagă: două verticale măsurate pe imagine, la
		//  0.3–1.0 S, cu caseta închisă între ele, iar una din ele e chiar linia aceasta pe aceeași întindere. Nu e tijă;
		//  alterația însăși o dă pasul 4b' lângă capul ei.)
		if (grayAt) for (const A of perpLines) {
			const S = A.S; if (accLine.has(A.id) || barIds.has(A.id) || A.len < 1.2 || A.len > 3.6) continue;
			const v0 = Math.min(A.V0, A.V1), v1 = Math.max(A.V0, A.V1);
			let mine = null;
			[-0.3, 0.3].some((d) => {
				const r = inkAcc(A.U + d * S, (v0 + v1) / 2, S, 1.0);
				if (!r || r.cols !== 2 || !r.glyph || !r.hole || r.conf < 0.6 || r.kind === 'bemol' || !r.box) return false;
				// (glifa e îngustă — cât o alterație, ≤ 1.6 S; un cap cu tija și steagul lui e mai lat — iar verticalele ei au
				//  lungimi asemănătoare; tija lângă steagul sau capul ei dă o „pereche” cu o latură mult mai scurtă)
				const [c1, c2] = r.cols2;
				if (r.box.u1 - r.box.u0 > 1.6 * S || Math.min(c1.l, c2.l) < 0.6 * Math.max(c1.l, c2.l) || A.U < r.box.u0 || A.U > r.box.u1) return false;
				// (caseta unei alterații e mică, ≤ 0.45 S²; un „0”, un „O”, o formă goală au o gaură mare)
				if (r.box.holeArea > 0.45 * S * S) return false;
				if (!r.cols2.some((c) => Math.abs(c.u - A.U) <= 0.25 * S && Math.min(c.b, v1) - Math.max(c.a, v0) >= 0.7 * (v1 - v0))) return false;
				mine = r; return true;
			});
			if (!mine) continue;
			accLine.add(A.id); A.lineIds.forEach((id) => accLine.add(id));
			const r = mine, prev = accidentals.find((a) => a.staff === A.staff && Math.abs(a.U - r.U) <= 0.6 * S && Math.abs(a.V - r.V) <= S);
			if (prev) prev.lineIds = [...new Set([...prev.lineIds, ...A.lineIds])];
			else accidentals.push({ kind: r.kind, lineIds: A.lineIds.slice(), bars: null, U: r.U, V: r.V, staff: A.staff, S, ink: r, source: 'cerneală' });
		}

		// --- candidații de tijă: filtrare rapidă (lungime, poziție față de portativ, nu bară de măsură, subțire cât
		// tijele paginii — o tijă e o trăsătură dreaptă și subțire, nu bucăți dintr-un arc gros), apoi capetele ---
		const tStem = median(perpLines.filter((A) => A.len >= o.stemLen[0] && !barIds.has(A.id) && !accLine.has(A.id)).map((A) => A.L.thickness));
		const cands = [];
		const candOf = (A0) => {
			if (accLine.has(A0.id) || barIds.has(A0.id) || A0.len < 1.0 || A0.len > o.stemLen[1]) return null;
			// (o tijă scurtă între un teanc de grinzi și capul ei se vede liberă doar pe ~1 S: se judecă după lungimea ei în
			//  cerneală, cu porțiunile din grinzi și din cap)
			if (A0.len < 1.5 && (!grayAt || extendInk(A0).len < 2.5)) return null;
			if (Math.min(A0.ends[0].pv, A0.ends[1].pv) > o.headZone + 1 || Math.max(A0.ends[0].pv, A0.ends[1].pv) < -o.headZone - 1) return null;
			if (A0.L.thickness > Math.max(2 * tStem, tStem + 0.08 * A0.S) && !thinByInk(A0, Math.max(2 * tStem, tStem + 0.08 * A0.S))) return null;
			const A = extendInk(A0), r = inspectCand(A);
			return { A, A0, S: A.S, found: r.found, bulbs: r.bulbs, total: r.total };
		};
		for (const A0 of perpLines) {
			const c = candOf(A0);
			// un lanț coliniar care nu merge ca o singură tijă (fără niciun cap lângă vreun capăt) poate fi două lucruri puse
			// cap la cap — o tijă și bara verticală a unei alterații de sub capul ei: se încearcă și bucățile lui, despărțite
			// la fiecare gol dintre bucăți (fiecare parte, ca o linie a ei)
			if (A0.pieces && A0.pieces.length > 1 && (!c || !c.found.some((f) => f.near)) && !accLine.has(A0.id) && !barIds.has(A0.id)) {
				const subs = [];
				for (let i = 1; i < A0.pieces.length; i++) for (const part of [A0.pieces.slice(0, i), A0.pieces.slice(i)]) {
					const B = mkChain(part); if (!B || B.lineIds.some((id) => accLine.has(id))) continue;
					if (B.L.thickness > o.stemThick * B.S && !thinByInk(B, o.stemThick * B.S)) continue;
					const cb = candOf(B); if (cb && cb.found.some((f) => f.near)) subs.push(Object.assign(cb, { part: true }));
				}
				// (părțile care se suprapun: rămâne cea mai lungă dintre cele cu cap)
				subs.sort((a, b) => b.A0.len - a.A0.len);
				const got = []; for (const cb of subs) if (!got.some((g) => cb.A0.lineIds.some((id) => g.A0.lineIds.includes(id)))) got.push(cb);
				if (got.length) { cands.push(...got); continue; }
			}
			if (c) cands.push(c);
		}
		// (aceeași trăsătură văzută de două ori: extractorul poate rupe o tijă în bucăți care nu se leagă în lanț — una în
		//  teancul de grinzi, alta sub el; prelungite pe cerneală, ajung la același segment. Rămâne una — cea văzută mai
		//  lungă —, cu bucățile amândurora.)
		const vSpan = (A) => [Math.min(A.ends[0].V, A.ends[1].V), Math.max(A.ends[0].V, A.ends[1].V)];
		for (let i = 0; i < cands.length; i++) for (let j = cands.length - 1; j > i; j--) {
			const a = cands[i], b = cands[j];
			if (a.A.staff !== b.A.staff || Math.abs(a.A.U - b.A.U) > 0.35 * a.S) continue;
			const [a0, a1] = vSpan(a.A), [b0, b1] = vSpan(b.A);
			if (Math.min(a1, b1) - Math.max(a0, b0) < 0.8 * Math.min(a1 - a0, b1 - b0)) continue;
			// (aceeași trăsătură: între cele două axe, la mijlocul porțiunii comune, cerneală fără alb; două tije lipite —
			//  voci vecine — au un fir alb între ele)
			if (grayAt) {
				// (pe o dreaptă culcată la mijlocul porțiunii comune, de la o axă la cealaltă, cu 1 px în plus de fiecare parte:
				//  cerneală – alb – cerneală înseamnă două trăsături; o axă estimată pe marginea aceleiași trăsături nu)
				const vm = (Math.max(a0, b0) + Math.min(a1, b1)) / 2, lo = Math.min(a.A.U, b.A.U) - 1, hi = Math.max(a.A.U, b.A.U) + 1;
				const seq = []; for (let u = lo; u <= hi + 1e-9; u += 0.5) seq.push(grayAt(u * d0[0] + vm * n0[0], u * d0[1] + vm * n0[1]) < 0.5);
				const i0 = seq.indexOf(true), i1 = seq.lastIndexOf(true);
				if (i0 >= 0 && seq.slice(i0, i1 + 1).some((k) => !k)) continue;
			}
			// (rămâne axa care stă pe cerneală pe toată întinderea comună — tija însăși —, nu a unei bucăți strâmbe din
			//  marginea capului; la egalitate, cea mai lungă bucată măsurată)
			const vLo = Math.min(a0, b0), vHi = Math.max(a1, b1);
			const inkFrac = (c) => {
				if (!grayAt) return 1;
				const P0 = c.A.ends[0], P1 = c.A.ends[1], dV = P1.V - P0.V; if (Math.abs(dV) < 1e-6) return 0;
				let n = 0, k = 0;
				for (let v = vLo; v <= vHi + 1e-9; v += 0.5, n++) { const f = (v - P0.V) / dV; if ([0, 0.5, -0.5].some((w) => grayAt(P0.x + f * (P1.x - P0.x) + w * d0[0], P0.y + f * (P1.y - P0.y) + w * d0[1]) < 0.5)) k++; }
				return n ? k / n : 0;
			};
			const fa = inkFrac(a), fb = inkFrac(b);
			const [keep, drop] = fb > fa + 0.05 || (Math.abs(fb - fa) <= 0.05 && b.A0.len > a.A0.len) ? [b, a] : [a, b];
			// (segmentul comun: de la capătul cel mai de sus la cel mai de jos al celor două; capetele se caută din nou pe el)
			//  (pe axa celui păstrat: capetele celuilalt se proiectează pe ea, altfel tija s-ar înclina între două axe)
			const K0 = keep.A.ends[0], K1 = keep.A.ends[1], kl = Math.hypot(K1.x - K0.x, K1.y - K0.y) || 1, kx = (K1.x - K0.x) / kl, ky = (K1.y - K0.y) / kl;
			const onK = (P) => { const t = (P.x - K0.x) * kx + (P.y - K0.y) * ky, x = K0.x + t * kx, y = K0.y + t * ky, U = Ucoord(x, y), V = Vcoord(x, y); return Object.assign({}, P, { x, y, U, V, pv: staffPosProv(staves[keep.A.staff], U, V) }); };
			const all4 = [...keep.A.ends, ...drop.A.ends.map(onK)].sort((p2, q2) => p2.V - q2.V), E0 = all4[0], E1 = all4[3];
			const A = Object.assign({}, keep.A, { lineIds: [...new Set([...keep.A.lineIds, ...drop.A.lineIds])], ends: [E0, E1], V0: E0.V, V1: E1.V, len: Math.hypot(E1.x - E0.x, E1.y - E0.y) / keep.S });
			const r = inspectCand(A);
			cands[i] = Object.assign({}, keep, { A, found: r.found, bulbs: r.bulbs, total: r.total }); cands.splice(j, 1);
		}

		// --- bemoli (fără sensul portativului): o linie cu o singură „burtă” goală, mică, la un capăt, pe partea opusă
		// chiralității unei note. O notă are capul jos-stânga (tija în sus) sau sus-dreapta (tija în jos); rotită cu 180°,
		// tot așa rămâne. Bemolul are burta jos-DREAPTA; rotit, sus-stânga — niciodată ca o notă.
		// (burta e goală — sau, la rezoluție mică, plină dar mult mai mică decât capetele tipice ale paginii)
		const medHead = median(cands.flatMap((c) => c.found.map((f) => (f.M.area || 0) / (c.S * c.S))));
		const flatCand = [];
		for (const c of cands) {
			const { A, bulbs } = c, found = c.found.filter((f) => f.near);
			if (A.len > 3.6) continue;
			let bulb = null;
			const f0 = found[0], small = f0 && (f0.M.area || 0) / (c.S * c.S) <= 0.6 * medHead;
			if (!found.length && bulbs.length === 1) bulb = bulbs[0];
			else if (found.length === 1 && !bulbs.length && ((f0.M.hollow || f0.M.centerEmpty) && (f0.M.area || 0) <= 1.1 * c.S * c.S || small)) bulb = Object.assign({ side: sideOf(f0.M, A) }, f0);
			if (!bulb) continue;
			const E = A.ends[bulb.e], F = A.ends[1 - bulb.e];
			if (Math.abs(staffPosProv(staves[A.staff], Ucoord(bulb.sh.cx, bulb.sh.cy), Vcoord(bulb.sh.cx, bulb.sh.cy))) > 5) continue; // în dreptul portativului, nu în versuri
			const low = E.V > F.V ? 1 : -1; // burta la capătul cu V mai mare (în sistemul provizoriu)
			if (low * bulb.side !== 1) continue; // jos-dreapta sau sus-stânga
			flatCand.push({ c, bulb, sign: low });
		}
		const flatSet = new Set(flatCand.map((f) => f.c.A.id));

		// (granița carantinei D6: cerneala revendicată de o alterație din carantină nu e tija unei note — ordinea veche,
		//  alterațiile întâi; nucleul nu mai citește nimic de aici. Dispare când alterațiile trec pe graf, în Pasul 2b.)
		const dropAccidentalStems = () => {
			const ids = new Set(); for (const A of accidentals) for (const id of A.lineIds || []) ids.add(id);
			for (let i = keep.length - 1; i >= 0; i--) {
				const st = keep[i]; if (st.lineId === null || !ids.has(st.lineId)) continue;
				keep.splice(i, 1); for (const h of st.heads) heads[h].stems = heads[h].stems.filter((id) => id !== st.id);
			}
		};
		dropAccidentalStems();
		// --- 5. SENSUL PORTATIVULUI (încotro e „dreapta” = timpul): din conținut, nu din imagine ---
		// (a) diezii și becarii stau la STÂNGA capului lor (la aceeași înălțime); (b) bemolii: partea burții (mai sus).
		const headsOfStaff = new Map(); heads.forEach((Hh) => { if (!Hh.stems.length) return; const pa = provAt(Hh.x, Hh.y); Hh.staff = pa.k; Hh.pv = pa.pv; if (!headsOfStaff.has(pa.k)) headsOfStaff.set(pa.k, []); headsOfStaff.get(pa.k).push(Hh); });
		let vote = 0;
		for (const A of accidentals) {
			A.pv = staffPosProv(staves[A.staff], A.U, A.V);
			let plus = Infinity, minus = Infinity;
			for (const Hh of headsOfStaff.get(A.staff) || []) {
				if (Math.abs(Hh.pv - A.pv) > o.accTol) continue;
				const du = (Hh.U - A.U) / A.S; if (du > 0 && du <= o.accReach) plus = Math.min(plus, du); else if (du < 0 && -du <= o.accReach) minus = Math.min(minus, -du);
			}
			if (plus < minus) vote++; else if (minus < plus) vote--;
		}
		for (const f of flatCand) vote += f.sign;
		const orientation = vote !== 0 ? 'din conținut' : 'implicită';
		const sign = vote > 0 ? 1 : vote < 0 ? -1 : (d0[0] > 1e-9 || (Math.abs(d0[0]) <= 1e-9 && d0[1] > 0) ? 1 : -1);
		for (const f of flatCand) {
			if (f.sign !== sign) continue;
			const sh = f.bulb.sh, pa = provAt(sh.cx, sh.cy);
			accidentals.push({ kind: 'bemol', lineIds: f.c.A.lineIds.slice(), bulb: { x: sh.cx, y: sh.cy }, U: Ucoord(sh.cx, sh.cy), V: Vcoord(sh.cx, sh.cy), staff: pa.k, S: f.c.S });
		}
		dropAccidentalStems();
		// cheia de la începutul portativului nu e notă (bila ei, cu bastonul, arată ca o notă cu tija în sus)
		const startU = (k) => (sign > 0 ? staves[k].U0 : staves[k].U1);
		const finalStems = keep;
		const beamStem = []; for (const st of finalStems) for (const b of st.beams) beamStem.push({ beamId: b, stemId: st.id });
		const finalId = new Set(finalStems.map((st) => st.id));
		for (const B of beams) B.stems = B.stems.filter((id) => finalId.has(id));
		// grupuri de grinzi: tijele legate prin aceeași grindă
		const parent = new Map(finalStems.map((st) => [st.id, st.id]));
		const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
		for (const B of beams) for (let k = 1; k < B.stems.length; k++) parent.set(find(B.stems[k]), find(B.stems[0]));
		const groups = new Map(); for (const st of finalStems) if (st.beams.length) { const r = find(st.id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(st.id); }
		const beamGroups = [...groups.values()];
		const usedHead = new Set(); finalStems.forEach((st) => st.heads.forEach((k) => usedHead.add(k)));

		// --- sistemul final și proiecția ---
		const frame = { theta: th / DEG, thetaStaff: ((((sign > 0 ? th : th + Math.PI) / DEG) % 360) + 360) % 360, d: [sign * d0[0], sign * d0[1]], n: [sign * n0[0], sign * n0[1]], d0, n0, sign, S: S0, orientation, votes: vote };
		const stOut = staves.map((St, k) => ({ id: k, S: St.S, thickness: St.thickness, U0: St.U0, U1: St.U1, rows: St.rows.map((R) => ({ a: R.a, b: R.b, lineIds: R.ids })), lineIds: St.rows.map((R) => R.ids) }));
		const project = makeProjector({ d: d0, n: n0, sign }, staves);

		// poziția unui cap din nucleu (Pasul 2.4): incidență și ordine față de rânduri, nu rotunjirea unei distanțe. Cerneala
		// capului (pixelii masei în afara benzilor primitivelor care o ating, punctele inelului) din afara benzilor rândurilor
		// se așază, fiecare punct, în „spațiul” dat de
		// ordinea lui față de cele 5 rânduri (0 = deasupra primului … 5 = sub ultimul). Un singur spațiu între rânduri: capul
		// stă între ele (k + ½); două spații vecine: rândul dintre ele trece PRIN cap (k). În afara portativului (liniile
		// suplimentare, LEGACY) rămâne proiecția; cerneala de ambele părți a două rânduri e o contradicție — se expune.
		const rowBandLines = new Map(); for (const [id, R] of SG.rowOf) { const L = byId.get(id); if (!L) continue; const key = R.staff + ':' + R.row; if (!rowBandLines.has(key)) rowBandLines.set(key, []); rowBandLines.get(key).push(L); }
		const posSignals = [];
		const posOf = (Hh, q) => {
			const proj = Math.round(2 * q.v) / 2, g = Hh.region !== undefined ? core.regions[Hh.region] : null; if (!g) return proj;
			const St = staves[Hh.staff], pts = g.kind === 'masă' ? runPts(g.runs) : g.points || [], slots = new Set();
			// (cerneala proprie a masei: fără benzile primitivelor care o ating — rădăcina tijei e a tijei, nu a capului)
			const touching = [];
			if (g.kind === 'masă') { const ids = new Set(); for (const n of topo.masses[g.mass].nodes || []) for (const z of topo.strokesAt[n] || []) for (const e of topo.strokes[z].edges) for (const id of gE[e].lineIds || []) ids.add(id); for (const id of ids) if (byId.has(id)) touching.push(byId.get(id)); }
			for (const [x, y] of pts) {
				if (St.rows.some((R, j) => (rowBandLines.get(Hh.staff + ':' + j) || []).some((L) => lineBand(L, x, y))) || touching.some((L) => lineBand(L, x, y))) continue;
				const U = x * d0[0] + y * d0[1], V = x * n0[0] + y * n0[1];
				slots.add(St.rows.filter((R) => V > R.a + R.b * U).length);
			}
			const sl = [...slots].sort((a, b) => a - b);
			if (!sl.length) return proj;
			let pv = null;
			if (sl.length === 1 && sl[0] >= 1 && sl[0] <= 4) pv = sl[0] - 2.5; // între rândurile sl−1 și sl
			else if (sl.length === 2 && sl[1] === sl[0] + 1) pv = sl[0] - 2; // rândul sl[0] trece prin cap
			else if (sl.length > 2 || (sl.length === 2 && sl[1] !== sl[0] + 1)) {
				posSignals.push({ kind: 'poziție-contradictorie', regions: [Hh.region], spaces: sl, note: 'cerneala capului e de ambele părți a mai multor rânduri' });
				return proj;
			}
			return pv === null ? proj : sign * pv;
		};

		// capete: numerotare finală (doar cele legate de tije păstrate)
		const headMap = new Map(); const headsOut = [];
		heads.forEach((Hh) => {
			if (!usedHead.has(Hh.id)) return;
			const q = project(Hh.x, Hh.y, Hh.staff);
			const nh = { id: headsOut.length, x: Hh.x, y: Hh.y, staff: Hh.staff, u: q.u, v: q.v, pos: posOf(Hh, q), hollow: Hh.hollow, fillAlternatives: Hh.fillAlternatives, massId: Hh.massId, area: (Hh.area || 0) / (staves[Hh.staff].S ** 2), size: [2 * Hh.a / staves[Hh.staff].S, 2 * Hh.b / staves[Hh.staff].S], axis: Hh.axis, split: Hh.split, stems: [] };
			headMap.set(Hh.id, nh.id); headsOut.push(nh);
		});
		const headStem = [];
		const stemsOut = finalStems.map((st) => {
			const pA = project(st.x1, st.y1, st.staff), pB = project(st.x2, st.y2, st.staff);
			const top = pA.v < pB.v ? 0 : 1; // capătul de sus (v mai mic)
			const he = st.headEnd;
			const dir = he === null ? null : he === top ? 'jos' : 'sus'; // capetele jos ⇒ tija urcă
			const uS = (pA.u + pB.u) / 2;
			const E = he === null ? null : st.ends[he], F = he === null ? null : st.ends[1 - he];
			const out = { id: st.id, lineId: st.lineId, lineIds: st.lineIds, staff: st.staff, x1: st.x1, y1: st.y1, x2: st.x2, y2: st.y2, headPoint: E ? [E.x, E.y] : null, freePoint: F ? [F.x, F.y] : null, u: uS, vTop: Math.min(pA.v, pB.v), vBottom: Math.max(pA.v, pB.v), length: st.len, dir, heads: [], beams: st.beams.slice(), beamCount: st.beamCount, accidentals: [] };
			for (const k of st.heads) {
				const h = headsOut[headMap.get(k)]; if (!h) continue;
				out.heads.push(h.id); if (h.stems.indexOf(st.id) < 0) h.stems.push(st.id);
				const side = h.u < uS ? 'stânga' : 'dreapta';
				const end = he === null ? null : he === top ? 'sus' : 'jos';
				headStem.push({ stemId: st.id, headId: h.id, massId: h.massId, side, end, hollow: h.hollow, v: h.v, pos: h.pos, split: h.split });
			}
			return out;
		});
		const beamsOut = beams.filter((B) => B.stems.some((id) => finalId.has(id))).map((B) => {
			B.stems = B.stems.filter((id) => finalId.has(id));
			const a = Math.atan2(B.y2 - B.y1, B.x2 - B.x1), rel = angDiff(((a % Math.PI) + Math.PI) % Math.PI, th) / DEG;
			return Object.assign({}, B, { angle: rel, thicknessS: B.thickness / staves[provAt((B.x1 + B.x2) / 2, (B.y1 + B.y2) / 2).k].S });
		});
		const beamStemOut = beamStem.filter((l) => finalId.has(l.stemId));
		const beamGroupsOut = beamGroups.map((g) => g.filter((id) => finalId.has(id))).filter((g) => g.length);

		const staffS = (k) => staves[k].S;
		const stemById = new Map(stemsOut.map((s) => [s.id, s]));
		const usedLine = new Set([...staffRow, ...barIds, ...accLine]);
		stemsOut.forEach((s) => (s.lineIds || [s.lineId]).forEach((id) => usedLine.add(id)));
		const usedMass = new Set(headsOut.filter((h) => h.massId !== null).map((h) => h.massId));
		// distanța de la un punct la cea mai apropiată tijă (segmentul ei)
		const nearStem = (x, y) => { let d = Infinity; for (const s of stemsOut) d = Math.min(d, distToSeg(x, y, s.x1, s.y1, s.x2, s.y2)); return d; };

		// --- 6. STEAGURI pe tijele fără grindă: ce se prinde de capătul liber, spre dreapta (sensul timpului) ---
		// (a) o „grindă” prinsă de o singură tijă, fără nicio grindă comună cu alte tije, e de fapt un steag;
		// (b) liniile (curbe sau drepte) și masele lipite de porțiunea liberă a tijei (ultimii ~2.5 S), întinse spre dreapta;
		// steagurile se numără după locul unde se prind de tijă (la ≥ 0.5 S unul de altul), ca grinzile suprapuse.
		const flagBeam = new Set();
		for (const s of stemsOut) {
			// (doar notele cu cap plin au steaguri: o doime nu are niciodată)
			if (!s.heads.length || !s.freePoint || s.heads.every((k) => headsOut[k].hollow)) { s.flagCount = 0; continue; }
			const own = s.beams.map((b) => beamsOut.find((B) => B.id === b)).filter(Boolean);
			const solo = own.length && own.every((B) => B.stems.length === 1);
			if (own.length && !solo) { s.flagCount = 0; continue; }
			const S = staffS(s.staff), [fx, fy] = s.freePoint, [hx, hy] = s.headPoint, ls = Math.hypot(fx - hx, fy - hy) || 1, ex = (fx - hx) / ls, ey = (fy - hy) / ls;
			const back = (x, y) => (fx - x) * ex + (fy - y) * ey; // depărtarea de capătul liber, spre capete
			// fiecare steag traversează O DATĂ dreapta paralelă cu tija, la ~0.4 S spre dreapta (coada lui nu se mai întoarce
			// până acolo): locurile de traversare, în S de la capătul liber, despărțite de ≥ 0.45 S = steaguri distincte
			const att = [], probeU = s.u + 0.4;
			const crossings = (pts) => { // traversările dreptei u = probeU de o polilinie (în S de la capătul liber)
				const out = [];
				for (let k = 1; k < pts.length; k++) {
					const ua = project(pts[k - 1][0], pts[k - 1][1], s.staff).u, ub = project(pts[k][0], pts[k][1], s.staff).u;
					if ((ua - probeU) * (ub - probeU) > 0 || ua === ub) continue;
					const t = (probeU - ua) / (ub - ua), x = pts[k - 1][0] + t * (pts[k][0] - pts[k - 1][0]), y = pts[k - 1][1] + t * (pts[k][1] - pts[k - 1][1]);
					out.push(back(x, y) / S);
				}
				return out;
			};
			const addCross = (pts, src) => { for (const c of crossings(pts)) if (c >= -0.4 && c <= 2.6) att.push({ s: c, src }); };
			if (solo) own.forEach((B) => { flagBeam.add(B.id); addCross([[B.x1, B.y1], [B.x2, B.y2]], { kind: 'grindă', id: B.id }); if (!att.some((q) => q.src.id === B.id)) att.push({ s: Math.min(2.5, Math.max(0, back((B.x1 + B.x2) / 2, (B.y1 + B.y2) / 2) / S)), src: { kind: 'grindă', id: B.id } }); });
			// un steag pornește din capătul liber al tijei: se iau doar traseele prinse de tijă (la ≤ 0.3 S) în lanțul care
			// pleacă de acolo — primul la ≤ 1 S de capăt, fiecare următor la ≤ 1 S de cel dinainte (steagurile suprapuse);
			// o bară care taie tija mai departe (mijlocul unui diez, bara literei t) nu e steag
			const a0 = [fx - 2.5 * S * ex, fy - 2.5 * S * ey], a1 = [fx + 0.3 * S * ex, fy + 0.3 * S * ey];
			const items = [];
			for (const L of lines) {
				if (usedLine.has(L.id) || L.closed || !(L.length >= 0.3 * S) || L.length > 4 * S) continue;
				const p = L.points || []; if (!p.length) continue;
				let dmin = Infinity, sAt = 0, umin = Infinity, umax = -Infinity;
				for (const q of p) {
					const d = distToSeg(q[0], q[1], hx, hy, a1[0], a1[1]); if (d < dmin) { dmin = d; sAt = back(q[0], q[1]) / S; }
					const uq = project(q[0], q[1], s.staff).u - s.u; umin = Math.min(umin, uq); umax = Math.max(umax, uq);
				}
				if (dmin > 0.3 * S + (L.thickness || 0) / 2 || umin < -0.3 || umax > 2) continue; // lipit de tijă, spre dreapta, nu departe
				// (un steag e al tijei de care se prinde: dacă locul lui cel mai apropiat de tija aceasta e și mai aproape de
				//  altă tijă — vocea vecină, cu tija lipită alături — e steagul aceleia)
				let qa = p[0]; for (const q of p) if (distToSeg(q[0], q[1], hx, hy, a1[0], a1[1]) < distToSeg(qa[0], qa[1], hx, hy, a1[0], a1[1])) qa = q;
				if (stemsOut.some((s2) => s2 !== s && s2.staff === s.staff && s2.headPoint && s2.freePoint && Math.abs(s2.u - s.u) < 3 && distToSeg(qa[0], qa[1], ...s2.headPoint, ...s2.freePoint) < dmin - 0.5)) continue;
				items.push({ at: sAt, pts: p, src: { kind: 'linie', id: L.id } });
			}
			for (const M of massGrid(a0[0], a0[1], a1[0], a1[1], 1.2 * S)) {
				if (usedMass.has(M.id) || (M.area || 0) < 0.05 * S * S || !M.bbox) continue;
				const sh = shapeOf(M); if (!sh || distToSeg(sh.cx, sh.cy, hx, hy, a1[0], a1[1]) > sh.a + 0.2 * S) continue;
				const [x0, y0, x1, y1] = M.bbox, us = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => project(x, y, s.staff).u);
				if (Math.min(...us) > probeU || Math.max(...us) < probeU || Math.min(...us) < s.u - 0.3) continue;
				items.push({ at: back(sh.cx, sh.cy) / S, mass: back(sh.cx, sh.cy) / S, src: { kind: 'masă', id: M.id } });
			}
			items.sort((p2, q2) => p2.at - q2.at);
			let reach = att.length ? Math.max(...att.map((q) => q.s)) : 0; // (steagurile venite din „grinzi” ale unei singure tije)
			for (const it of items) {
				if (it.at > reach + 1.0) break;
				reach = Math.max(reach, it.at);
				if (it.pts) addCross(it.pts, it.src); else if (it.mass >= -0.4 && it.mass <= 2.6) att.push({ s: it.mass, src: it.src });
			}
			att.sort((p2, q2) => p2.s - q2.s);
			let n = 0, last = -Infinity, near = 0; for (const a of att) { const gp = a.s - last; if (gp >= 0.45) { n++; last = a.s; if (gp < 0.6) near = -1; } else if (gp >= 0.3) near = 1; }
			// (rezerva din cerneală, când liniile nu dau niciun steag: extractorul poate rupe steagul chiar pe dreapta sondei.
			//  Pe două drepte paralele cu tija, la 0.4 S și la 0.7 S spre dreapta, de la capătul liber spre cap (nu în cap):
			//  trecerile de cerneală, fiecare lipită de tijă printr-o punte de cerneală; câte una pe ambele drepte = un steag)
			let inkFlags = 0;
			// (din cerneală când liniile n-au dat niciun steag, sau când pe cerneală se văd mai multe prinderi distincte de tijă
			//  decât au dat liniile — extractorul poate topi două steaguri strânse într-o singură trăsătură)
			if (!solo && grayAt) {
				const rg = [sign * d0[0], sign * d0[1]], span = Math.min(2.5 * S, ls - 1.0 * S);
				const runsAt = (off) => {
					const out = []; let r0 = null;
					for (let t = -0.2 * S; t <= span + 1e-9; t += 0.5) {
						const k = grayAt(fx - ex * t + rg[0] * off * S, fy - ey * t + rg[1] * off * S) < 0.5;
						if (k && r0 === null) r0 = t; if (!k && r0 !== null) { out.push([r0, t - 0.5]); r0 = null; }
					}
					if (r0 !== null) out.push([r0, span]);
					// (pe o linie de portativ, doar o trecere mai groasă decât linia: linia trece pe lângă orice tijă și e lipită de ea)
					const onLine = ([a, b]) => { const t = (a + b) / 2, v = project(fx - ex * t + rg[0] * off * S, fy - ey * t + rg[1] * off * S, s.staff).v, k = Math.round(v), lt = lineT(staves[s.staff]); return Math.abs(k) <= 2 && Math.abs(v - k) * S <= lt / 2 + 0.2 * S && b - a + 0.5 < lt + 0.25 * S; };
					return out.filter(([a, b]) => b - a + 0.5 >= 0.15 * S && b - a + 0.5 <= 0.95 * S && !onLine([a, b]));
				};
				const bridged = (t, off) => [-1, -0.5, 0, 0.5, 1].some((dt) => { for (let w = 0.5; w <= off * S; w += 0.5) if (grayAt(fx - ex * (t + dt) + rg[0] * w, fy - ey * (t + dt) + rg[1] * w) >= 0.5) return false; return true; });
				// (dreapta apropiată poate cădea chiar pe locul unde steagul taie o linie de portativ — trecerea se pierde în
				//  linie: atunci se mai privește la 0.3 S și la 0.5 S)
				let r4 = []; for (const off of [0.4, 0.3, 0.5]) { r4 = runsAt(off).filter(([a, b]) => bridged((a + b) / 2, off)); if (r4.length) break; }
				const r7 = runsAt(0.7);
				// (un teanc de trăsături culcate — grinzi — taie ambele drepte în aceleași locuri, la 0.5–1 S una de alta: se
				//  numără; un steag curbat, aproape paralel cu tija, le taie oricum: se știe doar că e cel puțin unul)
				const mid = (r) => (r[0] + r[1]) / 2, c4 = r4.map(mid), c7 = r7.map(mid);
				// (și grinzile continuă departe — la 1.3 S de tijă, de o parte sau de alta, la aceleași înălțimi —, un steag nu)
				const far = (c) => [1, -1].some((sd) => [-1, -0.5, 0, 0.5, 1].some((dt) => grayAt(fx - ex * (c + dt) + sd * rg[0] * 1.3 * S, fy - ey * (c + dt) + sd * rg[1] * 1.3 * S) < 0.5));
				const stack = c4.length >= 2 && c4.length === c7.length && c4.every((c, i) => Math.abs(c - c7[i]) <= 0.25 * S && far(c) && (i === 0 || (c - c4[i - 1] >= 0.5 * S && c - c4[i - 1] <= 1.0 * S)));
				// (fiecare steag se prinde de tijă separat: trecerile de pe dreapta apropiată, legate de tijă prin cerneală și
				//  la ≥ 0.5 S una de alta, sunt steaguri distincte — și steagurile strânse lângă tijă, care o însoțesc aproape
				//  paralel; coada unui singur steag care se întoarce spre tijă nu mai e legată de ea)
				const att4 = []; for (const c of c4) if (!att4.length || c - att4[att4.length - 1] >= 0.5 * S) att4.push(c);
				const sep = !stack && att4.length >= 2 && r7.length >= att4.length;
				if (r4.length && r7.length) inkFlags = stack ? c4.length : sep ? att4.length : 1;
				// (citirea din cerneală, păstrată ca a doua privire: numărată — teanc sau prinderi distincte — sau „cel puțin unul”)
				s.flagCountInk = inkFlags; s.flagInkHow = stack ? 'teanc' : sep ? 'prinderi' : inkFlags ? 'cel puțin unul' : 'nimic';
				// (prinderile distincte din cerneală sunt observația directă; liniile pot rupe un steag gros în două creste —
				//  marginile lui — sau topi două steaguri într-una: când cerneala vede clar alt număr, numărul liniilor rămâne
				//  doar o alternativă)
				if (n && !(sep && inkFlags !== n)) inkFlags = 0;
				if (inkFlags) s.flagAlternatives = n ? [{ flagCount: Math.min(n, 5), p: 0.3 }] : stack || sep ? [{ flagCount: inkFlags - 1, p: 0.3 }].concat(inkFlags < 5 ? [{ flagCount: inkFlags + 1, p: 0.15 }] : []) : [{ flagCount: 2, p: 0.3 }, { flagCount: 0, p: 0.15 }];
			}
			if (inkFlags) { n = inkFlags; s.flagFromInk = true; }
			s.flagCount = Math.min(n, 5); s.flags = att.map((a) => a.src);
			// (o traversare la limita pragului de 0.45 S: numărul de steaguri e incert cu ±1 — pentru Stratul 4)
			if (n && near && !inkFlags) s.flagAlternatives = [{ flagCount: Math.max(0, Math.min(5, n + near)), p: 0.3 }];
			if (solo) { s.beams = []; s.beamCount = 0; }
		}
		const beamsFinal = beamsOut.filter((B) => !flagBeam.has(B.id));
		const beamStemFinal = beamStemOut.filter((l) => !flagBeam.has(l.beamId));
		const beamGroupsFinal = beamGroupsOut.map((g) => g.filter((id) => (stemById.get(id) || {}).beams && stemById.get(id).beams.length)).filter((g) => g.length);
		beamsFinal.forEach((B) => (B.lineIds || []).forEach((id) => usedLine.add(id)));
		stemsOut.forEach((s) => (s.flags || []).forEach((f) => { if (f.kind === 'linie') usedLine.add(f.id); if (f.kind === 'masă') usedMass.add(f.id); }));
		beamsFinal.forEach((B) => (B.massIds || []).forEach((id) => usedMass.add(id)));

		// --- 7. NOTE ÎNTREGI: mase goale, ovale, cât un cap de notă, libere (fără tijă), în banda portativului; în afara
		// portativului (|v| ≥ 3) o notă stă pe / lângă linii suplimentare: cel puțin cea mai apropiată de portativ există ---
		const wholeNotes = [];
		const ledgerAt = (k, u, kk) => lines.some((L) => {
			if (L.type !== 'straight' || L.closed || staffRow.has(L.id)) return false;
			const S = staffS(k); if (L.length < 1.0 * S || L.length > 4 * S || L.thickness > o.stemThick * S || angDiff(axial(L), th) > 5 * DEG) return false;
			const e = endsOf(L), q = project((e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2, k);
			return Math.abs(q.u - u) <= 1.2 && Math.abs(q.v - kk) <= 0.25;
		});
		const ledgersOK = (k, u, v) => Math.abs(v) < 2.75 || ledgerAt(k, u, 3 * Math.sign(v));
		const freeOf = (x, y, r) => nearStem(x, y) > r && !headsOut.some((h) => Math.hypot(h.x - x, h.y - y) < 0.8 * staffS(h.staff));
		const wholeCand = masses.filter((M) => !usedMass.has(M.id) && (M.hollow || M.centerEmpty));
		for (const L of lines) { // un inel găsit de extractor ca o curbă închisă: masa lui, din inspecția locală
			if (!L.closed || !P.inspectRegion || usedLine.has(L.id)) continue;
			const p = L.points; let cx = 0, cy = 0; for (const q of p) { cx += q[0]; cy += q[1]; } cx /= p.length; cy /= p.length;
			const S = provAt(cx, cy).St.S; if (!(L.length > 2 * S && L.length < 7 * S)) continue;
			const M = (P.inspectRegion(cx, cy, 1.4 * S) || [])[0]; if (M && (M.hollow || M.centerEmpty)) wholeCand.push(Object.assign({}, M, { lineId: L.id }));
		}
		// (un inel rupt de extractor în bucăți scurte, groase: sonda locală la grupurile de bucăți libere, cât un cap)
		if (P.inspectRegion) {
			const pts = [];
			for (const L of lines) {
				if (usedLine.has(L.id) || L.closed || !(L.length > 0)) continue;
				const e = endsOf(L), mx = (e[0][0] + e[1][0]) / 2, my = (e[0][1] + e[1][1]) / 2, S = provAt(mx, my).St.S;
				if (L.length <= 2.5 * S && L.thickness >= 0.12 * S) pts.push([mx, my, S]);
			}
			for (const M of masses) if (!usedMass.has(M.id)) pts.push([M.x, M.y, provAt(M.x, M.y).St.S]);
			const seen = [];
			for (const [x, y, S] of pts) {
				if (seen.some(([a2, b2]) => Math.hypot(a2 - x, b2 - y) < 0.9 * S)) continue;
				const near2 = pts.filter(([a2, b2]) => Math.hypot(a2 - x, b2 - y) <= 1.2 * S);
				if (near2.length < 2) continue;
				const cx = near2.reduce((s2, q) => s2 + q[0], 0) / near2.length, cy = near2.reduce((s2, q) => s2 + q[1], 0) / near2.length;
				const q = project(cx, cy, provAt(cx, cy).k); if (Math.abs(q.v) > o.headZone || q.u < o.clefZone || nearStem(cx, cy) < 0.9 * S) continue;
				seen.push([cx, cy]);
				const M = (P.inspectRegion(cx, cy, 1.3 * S) || [])[0];
				// (liberă: nu atinge marginea sondei — nu se continuă cu altă trăsătură)
				if (M && (M.hollow || M.centerEmpty) && M.bbox && Math.max(Math.abs(M.bbox[0] - cx), Math.abs(M.bbox[2] - cx), Math.abs(M.bbox[1] - cy), Math.abs(M.bbox[3] - cy)) < 1.3 * S - 1) wholeCand.push(Object.assign({}, M, { probe: true }));
			}
		}
		for (const M of wholeCand) {
			const sh = shapeOf(M); if (!sh) continue;
			const pa = provAt(sh.cx, sh.cy), S = pa.St.S, maj = 2 * sh.a / S, min = 2 * sh.b / S;
			// (cât un cap de notă, ceva mai lat: ~1.6 × 1.1 S, cu inelul gros — nu cârligul mic al unei pauze)
			if (maj < 1.25 || maj > 2.2 || min < 0.75 || min > 1.6 || maj > 2.2 * min || (M.area || 0) < 0.3 * S * S) continue;
			// (un inel cu o singură gaură, CENTRATĂ — nu bucla unei cifre sau a unei chei, cu gaura într-o parte)
			const hE = M.holeEllipse; if (!hE || Math.hypot(hE.cx - sh.cx, hE.cy - sh.cy) > 0.15 * S || Math.max(hE.a, hE.b) < 0.25 * sh.a) continue;
			const q = project(sh.cx, sh.cy, pa.k); if (Math.abs(q.v) > o.headZone || q.u < o.clefZone || !ledgersOK(pa.k, q.u, q.v)) continue;
			if (!freeOf(sh.cx, sh.cy, sh.a + 0.3 * S) || accidentals.some((A) => A.bulb && Math.hypot(A.bulb.x - sh.cx, A.bulb.y - sh.cy) < S)) continue;
			// (liberă: nicio linie perpendiculară pe portativ — tijă negăsită, trăsătura unei chei sau a unei cifre — n-o atinge)
			if (perpAll.some((A) => A.len >= 1.5 && distToSeg(sh.cx, sh.cy, A.ends[0].x, A.ends[0].y, A.ends[1].x, A.ends[1].y) < sh.a + 0.2 * S)) continue;
			if (wholeNotes.some((w) => Math.hypot(w.x - sh.cx, w.y - sh.cy) < 0.8 * S)) continue;
			const h = { id: headsOut.length, x: sh.cx, y: sh.cy, staff: pa.k, u: q.u, v: q.v, pos: Math.round(2 * q.v) / 2, hollow: true, centerEmpty: !!M.centerEmpty, massId: M.lineId === undefined && !M.probe ? M.id : null, lineId: M.lineId === undefined ? null : M.lineId, area: (M.area || 0) / (S * S), size: [maj, min], axis: sh.axis, split: false, stems: [], whole: true };
			headsOut.push(h); if (h.massId !== null) usedMass.add(h.massId); if (h.lineId !== null) usedLine.add(h.lineId);
			wholeNotes.push({ id: wholeNotes.length, headId: h.id, x: h.x, y: h.y, staff: h.staff, u: h.u, v: h.v, pos: h.pos, massId: h.massId, lineId: h.lineId });
			// (bucățile ei nu mai sunt libere: nici punct, nici pauză)
			for (const L of lines) if (!usedLine.has(L.id) && !L.closed && L.points && L.points.every((pt) => Math.hypot(pt[0] - h.x, pt[1] - h.y) <= sh.a + 0.2 * S)) usedLine.add(L.id);
			for (const M2 of masses) if (Math.hypot(M2.x - h.x, M2.y - h.y) <= sh.a) usedMass.add(M2.id);
		}

		// --- 8. PUNCTE DE PRELUNGIRE: mase mici, pline, rotunde, libere, imediat la DREAPTA capului (0.15–1.8 S de marginea
		// lui), la aceeași înălțime — sau, pentru un cap pe linie, în spațiul vecin (± 0.5 S). Un punct deasupra / dedesubtul
		// unui cap (staccato) nu e de prelungire. Al doilea punct (dublu) e la dreapta primului, la aceeași înălțime. ---
		const dotCand = [];
		for (const M of masses) {
			if (usedMass.has(M.id) || M.hollow) continue;
			const sh = shapeOf(M); if (!sh) continue;
			const pa = provAt(sh.cx, sh.cy), S = pa.St.S, A = (M.area || 0) / (S * S);
			if (A < 0.03 || A > 0.3 || 2 * sh.a > 0.7 * S || sh.a > 1.8 * sh.b) continue;
			if (nearStem(sh.cx, sh.cy) < 0.35 * S) continue;
			// (liber: nicio linie perpendiculară pe portativ nu pleacă din el — burta unui bemol stă lipită de bastonul lui)
			if (perpAll.some((A2) => distToSeg(sh.cx, sh.cy, A2.ends[0].x, A2.ends[0].y, A2.ends[1].x, A2.ends[1].y) <= sh.a + 0.2 * S)) continue;
			// (izolat pe verticala portativului: cerneala prin pată, perpendicular pe portativ, nu e mai lungă decât pata plus o
			//  linie de portativ pe care stă — capătul unui steag, rămas după ce extractorul i-a luat linia și tăiat de o linie
			//  de portativ, continuă dincolo de ea)
			// (și pe direcția portativului, când nu stă pe o linie a lui: o bucată din caseta unui becar sau de lângă burta
			//  unui bemol e lipită de restul glifei)
			if (grayAt) {
				const lim = 2 * sh.a + lineT(pa.St) + 1;
				if ([-1, -0.5, 0, 0.5, 1].some((f) => inkWidth(sh.cx + f * sh.a * d0[0], sh.cy + f * sh.a * d0[1], n0[0], n0[1], 2 * S) > lim)) continue;
				const U = Ucoord(sh.cx, sh.cy), V = Vcoord(sh.cx, sh.cy);
				if (!pa.St.rows.some((R) => Math.abs(V - (R.a + R.b * U)) <= R.t / 2 + sh.b) && inkWidth(sh.cx, sh.cy, d0[0], d0[1], 2 * S) > 2 * sh.a + 1) continue;
			}
			const q = project(sh.cx, sh.cy, pa.k); if (Math.abs(q.v) > o.headZone) continue;
			dotCand.push({ M, x: sh.cx, y: sh.cy, staff: pa.k, u: q.u, v: q.v, used: false });
		}
		const halfW = (h) => { const S = staffS(h.staff), a = h.size[0] * S / 2, b = h.size[1] * S / 2, ph = h.axis - th; return Math.hypot(a * Math.cos(ph), b * Math.sin(ph)) / S; };
		const staccato = (d) => headsOut.some((h) => h.staff === d.staff && Math.abs(h.u - d.u) <= 0.6 && Math.abs(h.v - d.v) >= 0.6 && Math.abs(h.v - d.v) <= 2.2);
		const dvOK = (h, dv) => { const onLine = Math.abs(h.pos - Math.round(h.pos)) < 0.25; return Math.abs(dv) <= 0.3 || (onLine && Math.abs(Math.abs(dv) - 0.5) <= 0.25); };
		const pairs2 = [];
		for (const h of headsOut) for (const d of dotCand) {
			if (d.staff !== h.staff) continue;
			const du = d.u - h.u - halfW(h), dv = d.v - h.v;
			if (du < 0.15 || du > 1.8 || !dvOK(h, dv) || staccato(d)) continue;
			pairs2.push({ h, d, score: Math.abs(dv) + 0.2 * du });
		}
		pairs2.sort((p2, q2) => p2.score - q2.score);
		const dots = [], headDots = new Map();
		for (const { h, d } of pairs2) {
			if (d.used || headDots.has(h.id)) continue;
			d.used = true; const dd = { id: dots.length, x: d.x, y: d.y, staff: d.staff, u: d.u, v: d.v, head: h.id, order: 1, massId: d.M.id };
			dots.push(dd); headDots.set(h.id, [dd]);
		}
		for (const [hid, list] of headDots) { // al doilea punct
			const f = list[0]; let best = null;
			for (const d of dotCand) { if (d.used || d.staff !== f.staff) continue; const du = d.u - f.u; if (du < 0.3 || du > 1.2 || Math.abs(d.v - f.v) > 0.3) continue; if (!best || du < best.du) best = { d, du }; }
			if (best) { best.d.used = true; const dd = { id: dots.length, x: best.d.x, y: best.d.y, staff: best.d.staff, u: best.d.u, v: best.d.v, head: hid, order: 2, massId: best.d.M.id }; dots.push(dd); list.push(dd); }
		}
		dots.forEach((d) => usedMass.add(d.massId));
		headsOut.forEach((h) => { h.dots = (headDots.get(h.id) || []).length; });

		// --- 9. PAUZE DE MĂSURĂ: un dreptunghi plin, culcat pe portativ, lipit pe O SINGURĂ parte a unei linii de portativ
		// (fără s-o traverseze simetric): atârnat sub linie = pauza întreagă (4 timpi), așezat pe linie = doimea (2 timpi) ---
		const rests = [];
		const restAt = (src, cx, cy, len, thick, axis) => {
			const pa = provAt(cx, cy), S = pa.St.S;
			if (len < 0.7 * S || len > 1.9 * S || thick < 0.2 * S || thick > 0.8 * S || angDiff(axis, th) > 15 * DEG) return;
			const q = project(cx, cy, pa.k); if (Math.abs(q.v) >= 2 || q.u < o.clefZone) return; // în interiorul portativului
			const k = Math.max(-2, Math.min(2, Math.round(q.v))), off = q.v - k, hh = thick / 2 / S;
			if (Math.abs(off) < 0.1 || Math.abs(off) > 0.5 || Math.abs(Math.abs(off) - hh) > 0.2) return; // lipit pe o parte
			// (pauza stă liberă: niciun capăt al dreptunghiului nu atinge o tijă — un ciot lipit de tijă e o grindă scurtă)
			if (!freeOf(cx, cy, Math.max(0.4 * S, len / 2 + 0.15 * S)) || rests.some((r) => Math.hypot(r.x - cx, r.y - cy) < 0.8 * S)) return;
			if (accidentals.some((A) => Math.hypot(A.U * d0[0] + A.V * n0[0] - cx, A.U * d0[1] + A.V * n0[1] - cy) < 1.2 * S)) return; // nu o bucată de alterație
			rests.push({ id: rests.length, type: 'barRest', beats: off > 0 ? 4 : 2, side: off > 0 ? 'sub linie' : 'peste linie', line: k, x: cx, y: cy, staff: pa.k, u: q.u, v: q.v, source: src });
		};
		for (const M of masses) {
			if (usedMass.has(M.id) || M.hollow || M.centerEmpty) continue;
			const sh = shapeOf(M); if (!sh || sh.a < 1.5 * sh.b) continue;
			restAt({ kind: 'masă', id: M.id }, sh.cx, sh.cy, 2 * sh.a, 2 * sh.b, sh.axis);
		}
		for (const L of lines) {
			if (usedLine.has(L.id) || L.closed || L.type !== 'straight') continue;
			const e = endsOf(L); restAt({ kind: 'linie', id: L.id }, (e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2, L.length + L.thickness, L.thickness, axial(L));
		}

		// --- 10. DURATE (în pătrimi): cap gol cu tijă = 2, întreagă = 4, cap plin = 1 / 2^(grinzi + steaguri); puncte ×1.5, ×1.75
		// (un cap gol pe o tijă cu grinzi sau steaguri contrazice regula notației — în afară de tremolo. Umplerea vine din
		//  topologie și nu se rescrie aici: contradicția se semnalează pe măsură, cu ambele fapte, iar Stratul 4 decide)
		const fillSignals = [];
		for (const h of headsOut) {
			const s = h.stems.length ? stemById.get(h.stems[0]) : null, k = s ? s.beamCount + (s.flagCount || 0) : 0;
			if (k > 0 && !h.whole && h.hollow) fillSignals.push({ kind: 'contradicție-umplere', heads: [h.id], stems: [s.id], fill: 'gol', beamCount: s.beamCount, flagCount: s.flagCount || 0, note: 'cap gol pe o tijă cu grinzi sau steaguri' });
			let d = h.whole ? 4 : h.hollow ? 2 : 1 / 2 ** k;
			h.duration = d * (h.dots === 1 ? 1.5 : h.dots === 2 ? 1.75 : 1);
		}


		// --- 4b. alterație → cap (→ tijă); armura ---
		const accidentalHead = [], accOut = [];
		const firstHeadU = new Map(); headsOut.forEach((h) => { if (!firstHeadU.has(h.staff) || h.u < firstHeadU.get(h.staff)) firstHeadU.set(h.staff, h.u); });
		accidentals.forEach((A) => {
			const x = A.U * d0[0] + A.V * n0[0], y = A.U * d0[1] + A.V * n0[1];
			const q = project(x, y, A.staff);
			if (q.u < o.clefZone) return; // (în zona cheii nu sunt alterații: bucle și arce ale cheii)
			// părerea liniilor (cât de sigură: bare adevărate > completată de o linie de portativ > bemol) și a cernelii
			const lineConf = A.kind === 'bemol' ? 0.55 : A.bars && A.bars.some((b) => b.staff) ? 0.5 : 0.65;
			const ink = A.ink !== undefined ? A.ink : inkAcc(A.U, A.V, staffS(A.staff), 0.9);
			let kind = A.kind, conf = lineConf, source = A.source || 'linii';
			const alt = new Map([[A.kind, lineConf]]);
			if (ink) {
				alt.set(ink.kind, Math.max(alt.get(ink.kind) || 0, ink.conf));
				if (ink.kind === A.kind) conf = Math.min(0.98, 1 - (1 - lineConf) * (1 - ink.conf)); // două păreri independente
				else if (ink.cols === 2 && ink.conf > lineConf) { kind = ink.kind; conf = ink.conf * (1 - 0.5 * lineConf); source = 'cerneală'; }
				else conf = lineConf * (1 - 0.5 * ink.conf);
			}
			const alternatives = [...alt].filter(([k]) => k !== kind).map(([k, p]) => ({ kind: k, p: +p.toFixed(2) }));
			const acc = { id: accOut.length, kind, lineIds: A.lineIds, bars: A.bars || null, bulb: A.bulb || null, x, y, staff: A.staff, u: q.u, v: q.v, pos: Math.round(2 * q.v) / 2, head: null, stem: null, keySignature: false, confidence: +conf.toFixed(2), alternatives, source };
			let best = null;
			for (const h of headsOut) {
				if (h.staff !== A.staff || Math.abs(h.v - q.v) > o.accTol) continue;
				const du = h.u - q.u; if (du <= 0 || du > o.accReach) continue;
				if (!best || du < best.du) best = { h, du };
			}
			if (best) {
				acc.head = best.h.id; acc.stem = best.h.stems.length ? best.h.stems[0] : null;
				accidentalHead.push({ accidentalId: acc.id, headId: best.h.id, stemId: acc.stem, kind: acc.kind });
				if (acc.stem !== null) { const so = stemsOut.find((s) => s.id === acc.stem); if (so) so.accidentals.push(acc.id); }
			} else {
				const fh = firstHeadU.has(A.staff) ? firstHeadU.get(A.staff) : Infinity;
				acc.keySignature = q.u <= o.keyZone && q.u < fh;
			}
			accOut.push(acc);
		});
		// capete fără alterație, dar cu o glifă clară în fața lor (două verticale măsurate în cerneală + gaura casetei):
		// alterația pe care liniile rupte n-au dat-o (sursa „cerneală”)
		if (grayAt) for (const h of headsOut) {
			if (h.whole || accOut.some((a) => a.head === h.id) || h.u < o.clefZone + 2) continue;
			const S = staffS(h.staff), hu = Ucoord(h.x, h.y), hv = Vcoord(h.x, h.y);
			const ink = inkAcc(hu - sign * 1.5 * S, hv, S, 1.0);
			if (!ink || ink.cols !== 2 || !ink.glyph || !ink.hole || ink.conf < 0.6) continue;
			const du = sign * (hu - ink.U) / S; if (du < 0.5 || du > o.accReach) continue;
			const x = ink.U * d0[0] + ink.V * n0[0], y = ink.U * d0[1] + ink.V * n0[1], q = project(x, y, h.staff);
			if (Math.abs(q.v - h.v) > o.accTol + 0.3 || accOut.some((a) => a.staff === h.staff && Math.hypot(a.u - q.u, a.v - q.v) < 1)) continue;
			const acc = { id: accOut.length, kind: ink.kind, lineIds: [], bars: null, bulb: null, x, y, staff: h.staff, u: q.u, v: q.v, pos: Math.round(2 * q.v) / 2, head: h.id, stem: h.stems.length ? h.stems[0] : null, keySignature: false, confidence: +(0.85 * ink.conf).toFixed(2), alternatives: [{ kind: ink.kind === 'diez' ? 'becar' : 'diez', p: +(1 - ink.conf).toFixed(2) }], source: 'cerneală' };
			accidentalHead.push({ accidentalId: acc.id, headId: h.id, stemId: acc.stem, kind: acc.kind });
			if (acc.stem !== null) { const so = stemsOut.find((s) => s.id === acc.stem); if (so) so.accidentals.push(acc.id); }
			accOut.push(acc);
		}

		// --- 9b. PAUZE CU CÂRLIGE (optime, șaisprezecime, treizecidoime …): o trăsătură dreaptă, oblică (50–82° față de
		// portativ), care urcă spre DREAPTA (în sensul timpului), de 1–4.2 S, liberă (nu lângă o tijă sau un cap), în banda
		// portativului; la stânga ei, lipite de ea, unul sub altul, „cârligele” — pete de cerneală cât jumătate de spațiu —,
		// primul chiar la capătul de sus. Câte cârlige, atâtea „grinzi”: 1 = optime, 2 = șaisprezecime, 3 = treizecidoime.
		// (Totul în sistemul portativului: sensul timpului și „în jos” vin din cadru, nu din axele imaginii.)
		if (grayAt) {
			const tdir = [sign * d0[0], sign * d0[1]], ddir = [sign * n0[0], sign * n0[1]];
			for (const L of lines) {
				if (usedLine.has(L.id) || staffLike.has(L.id) || L.closed || L.type !== 'straight') continue;
				const e = endsOf(L), mx = (e[0][0] + e[1][0]) / 2, my = (e[0][1] + e[1][1]) / 2, pa = provAt(mx, my), S = pa.St.S;
				if (L.length < 1.0 * S || L.length > 4.2 * S || L.thickness > 0.35 * S) continue;
				// (trăsătura e ruptă de liniile portativului pe care le traversează: capetele se prelungesc pe direcția ei, cât
				//  ține cerneala, cel mult 1.5 S)
				const el = Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]) || 1, ew = [0, 1].map((i) => {
					const ux = (e[i][0] - e[1 - i][0]) / el, uy = (e[i][1] - e[1 - i][1]) / el;
					let t = 0; while (t < 1.5 * S && [0, 0.6, -0.6].some((w) => grayAt(e[i][0] + (t + 0.5) * ux - w * uy, e[i][1] + (t + 0.5) * uy + w * ux) < 0.5)) t += 0.5;
					return [e[i][0] + t * ux, e[i][1] + t * uy];
				});
				const q0 = project(ew[0][0], ew[0][1], pa.k), q1 = project(ew[1][0], ew[1][1], pa.k);
				const [T, B] = q0.v <= q1.v ? [{ p: ew[0], q: q0 }, { p: ew[1], q: q1 }] : [{ p: ew[1], q: q1 }, { p: ew[0], q: q0 }];
				const dv = B.q.v - T.q.v, du = T.q.u - B.q.u; if (!(du > 0)) continue;
				const ang = Math.atan2(dv, du) / DEG; if (ang < 50 || ang > 82) continue;
				const qm = project(mx, my, pa.k); if (Math.abs(qm.v) > o.headZone - 0.5 || qm.u < o.clefZone) continue; // (în banda notelor: pauzele vocilor de sus / de jos stau în afara portativului)
				if (!freeOf(mx, my, 0.6 * S) || rests.some((r) => Math.hypot(r.x - mx, r.y - my) < 1.0 * S)) continue;
				// cârligele: rând cu rând (pe v), cerneala de la 0.2 la 0.85 S la stânga trăsăturii; rândurile de pe o linie de
				// portativ nu spun nimic (nici nu încep, nici nu rup un cârlig)
				const rows = [], step = 0.5 / S;
				for (let v = T.q.v - 0.25; v <= B.q.v + 1e-9; v += step) {
					const f = (v - T.q.v) / (dv || 1), px = T.p[0] + f * (B.p[0] - T.p[0]), py = T.p[1] + f * (B.p[1] - T.p[1]);
					const k = Math.round(v); if (Math.abs(k) <= 2 && Math.abs(v - k) < (lineT(pa.St) / 2 + 0.25) / S) { rows.push({ v, s: null }); continue; }
					let c = 0, n = 0; for (let d = 0.2 * S; d <= 0.85 * S; d += 0.5) { n++; if (grayAt(px - d * tdir[0], py - d * tdir[1]) < 0.5) c++; }
					rows.push({ v, s: c >= Math.max(2, 0.25 * n) });
				}
				const hooks = []; let cur = null, gap = 0;
				for (const r of rows) {
					if (r.s === null) continue;
					if (r.s) { if (!cur) cur = { v0: r.v, v1: r.v }; cur.v1 = r.v; gap = 0; }
					else if (cur) { gap += step; if (gap >= 0.15) { hooks.push(cur); cur = null; gap = 0; } }
				}
				if (cur) hooks.push(cur);
				const hk = hooks.filter((h) => h.v1 - h.v0 >= 0.2 && h.v1 - h.v0 <= 1.0);
				// (un rând izolat de cerneală — marginea unei linii de portativ — nu e cârlig; o pată mai înaltă de 1 S nu e cârlig)
				if (!hk.length || hk.length > 4 || hk[0].v0 > T.q.v + 0.6 || hooks.some((h) => h.v1 - h.v0 > 1.0)) continue;
				// forma lui „7”: deasupra capătului de sus nu e cerneală (o tijă, un bemol continuă în sus); coada coboară sub
				// ultimul cârlig; nu e lângă o alterație (bara oblică a unui bemol, a unui diez)
				// (deasupra capătului de sus și deasupra primului cârlig — acolo urcă tija unui bemol a cărui burtă ar semăna cu
				//  un cârlig)
				const offStaffRow = (vv) => { const kk = Math.round(vv); return !(Math.abs(kk) <= 2 && Math.abs(vv - kk) < (lineT(pa.St) / 2 + 0.25) / S); };
				const above = [0.35, 0.6, 0.85].some((t) => offStaffRow(T.q.v - t) && grayAt(T.p[0] - t * S * ddir[0], T.p[1] - t * S * ddir[1]) < 0.5) ||
					[0.3, 0.55, 0.8, 1.05].some((l) => [0.6, 0.85, 1.1, 1.35].filter((t) => offStaffRow(hk[0].v0 - t + 0.25)).filter((t) => grayAt(T.p[0] - l * S * tdir[0] - (t - 0.25) * S * ddir[0], T.p[1] - l * S * tdir[1] - (t - 0.25) * S * ddir[1]) < 0.5).length >= 3);
				if (above || B.q.v - hk[hk.length - 1].v1 < 0.4) continue;
				if (accOut.some((A) => A.staff === pa.k && Math.abs(A.u - qm.u) < 1.2 && Math.abs(A.v - qm.v) < 2)) continue;
				// (cârligele sunt ale pauzei: niciunul nu e un cap de notă)
				const hx = (h) => { const v = (h.v0 + h.v1) / 2, f = (v - T.q.v) / (dv || 1); return [T.p[0] + f * (B.p[0] - T.p[0]) - 0.5 * S * tdir[0], T.p[1] + f * (B.p[1] - T.p[1]) - 0.5 * S * tdir[1]]; };
				if (!hk.every((h) => freeOf(...hx(h), 0.4 * S))) continue;
				const n = hk.length, cx = (T.p[0] + B.p[0]) / 2 - 0.3 * S * tdir[0], cy = (T.p[1] + B.p[1]) / 2 - 0.3 * S * tdir[1], q = project(cx, cy, pa.k);
				rests.push({ id: rests.length, type: 'flagRest', beats: 1 / 2 ** n, hooks: n, x: cx, y: cy, staff: pa.k, u: q.u, v: q.v, source: { kind: 'linie', id: L.id }, stroke: [T.p, B.p], hookPoints: hk.map(hx) });
			}
		}

		// --- 11. BARE DE MĂSURĂ, MĂSURI, SISTEME ---
		// Barele de lângă una alta (≤ barGroup S) pe același portativ formează o singură bară: simplă, dublă (două subțiri),
		// finală (subțire, apoi groasă, în sensul timpului), de început (groasă, apoi subțire) sau groasă. O bară care trece
		// prin mai multe portative consecutive le pune în același sistem (pian, cor). Fiecare portativ se împarte în măsuri,
		// în ordinea timpului (u).
		const barOut = barlines.map((b) => {
			const S = staffS(b.staves[0]), u = {};
			b.staves.forEach((k) => { u[k] = project((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, k).u; });
			return Object.assign({}, b, { thicknessS: b.thickness / S, u, multi: b.staves.length > 1 });
		});
		const spar = staves.map((_, k) => k), sroot = (k) => { while (spar[k] !== k) { spar[k] = spar[spar[k]]; k = spar[k]; } return k; };
		barOut.forEach((b) => { for (let i = 1; i < b.staves.length; i++) spar[sroot(b.staves[i])] = sroot(b.staves[0]); });
		const vOrder = staves.map((_, k) => k).sort((a2, b2) => sign * (staves[a2].rows[2].a - staves[b2].rows[2].a)); // de sus în jos
		const sysMap = new Map(), systems = [];
		for (const k of vOrder) { const r = sroot(k); if (!sysMap.has(r)) { sysMap.set(r, systems.length); systems.push({ id: systems.length, staves: [] }); } systems[sysMap.get(r)].staves.push(k); }
		const systemOf = (k) => sysMap.get(sroot(k));
		const bars = [], measures = [];
		staves.forEach((St, k) => {
			const here = barOut.filter((b) => b.staves.indexOf(k) >= 0).sort((p2, q2) => p2.u[k] - q2.u[k]);
			const groups = [];
			for (const b of here) { const g = groups[groups.length - 1]; if (g && b.u[k] - g[g.length - 1].u[k] <= o.barGroup) g.push(b); else groups.push([b]); }
			const myBars = groups.map((g) => {
				const kinds = g.map((b) => (b.thick ? 'G' : 's')).join('');
				const kind = kinds === 's' ? 'simplă' : kinds === 'G' ? 'groasă' : kinds === 'ss' ? 'dublă' : kinds === 'sG' ? 'finală' : kinds === 'Gs' ? 'început' : 'compusă';
				const B = { id: bars.length, staff: k, system: systemOf(k), kind, barlines: g.map((b) => b.id), u: g.reduce((s2, b) => s2 + b.u[k], 0) / g.length, multi: g.some((b) => b.multi) };
				bars.push(B); return B;
			});
			// măsurile: între bare consecutive (o bară chiar la începutul portativului — linia sistemului — e începutul)
			const uEnd = (St.U1 - St.U0) / St.S, cuts = myBars.filter((B) => B.u > 1.5);
			let prev = { u: 0, id: null }, idx = 0;
			const push = (u0, u1, b0, b1) => { if (u1 - u0 < 1) return; measures.push({ id: measures.length, staff: k, system: systemOf(k), index: ++idx, u0, u1, startBar: b0, endBar: b1, stems: [], heads: [], wholeNotes: [], rests: [], accidentals: [] }); };
			for (const B of cuts) { push(prev.u, B.u, prev.id, B.id); prev = { u: B.u, id: B.id }; }
			if (uEnd - prev.u > 2) push(prev.u, uEnd, prev.id, null);
		});
		const measureAt = (k, u) => measures.find((m) => m.staff === k && u >= m.u0 && u < m.u1) || null;
		stemsOut.forEach((s) => { const m = measureAt(s.staff, s.u); s.measure = m ? m.id : null; if (m) m.stems.push(s.id); });
		headsOut.forEach((h) => { const m = measureAt(h.staff, h.u); h.measure = m ? m.id : null; if (m) m.heads.push(h.id); });
		wholeNotes.forEach((w) => { const m = measureAt(w.staff, w.u); w.measure = m ? m.id : null; if (m) m.wholeNotes.push(w.id); });
		rests.forEach((r) => { const m = measureAt(r.staff, r.u); r.measure = m ? m.id : null; if (m) m.rests.push(r.id); });
		accOut.forEach((a2) => { if (a2.keySignature) return; const m = measureAt(a2.staff, a2.u); a2.measure = m ? m.id : null; if (m) m.accidentals.push(a2.id); });

		// ------------------------------------------------------------------------------------------------------------
		// CE E REVENDICAT: liniile și masele explicate de un simbol (restul rămân „neexplicate”, pe măsură, pentru Stratul 4)
		const claimedLine = new Set([...staffLike, ...barIds, ...accLine, ...accBarLine]);
		stemsOut.forEach((s) => { (s.lineIds || [s.lineId]).forEach((id) => claimedLine.add(id)); (s.flags || []).forEach((f) => { if (f.kind === 'linie') claimedLine.add(f.id); }); });
		beamsOut.forEach((B) => (B.lineIds || []).forEach((id) => claimedLine.add(id)));
		accOut.forEach((a) => { (a.lineIds || []).forEach((id) => claimedLine.add(id)); (a.bars || []).forEach((b) => { if (b.kind === 'linie') claimedLine.add(b.id); }); });
		rests.forEach((r) => { if (r.source && r.source.kind === 'linie') claimedLine.add(r.source.id); });
		wholeNotes.forEach((w) => { if (w.lineId !== null && w.lineId !== undefined) claimedLine.add(w.lineId); });
		headsOut.forEach((h) => { if (h.lineId !== null && h.lineId !== undefined) claimedLine.add(h.lineId); });
		// liniile suplimentare: scurte (0.9–3.5 S), culcate, subțiri, pe o poziție de linie în afara portativului, lângă un cap
		const ledger = new Set();
		for (const L of lines) {
			if (claimedLine.has(L.id) || L.closed || L.type !== 'straight' || !(L.length > 0)) continue;
			const a = axial(L); if (a === null || angDiff(a, th) > 5 * DEG) continue;
			const e = endsOf(L), mx = (e[0][0] + e[1][0]) / 2, my = (e[0][1] + e[1][1]) / 2, pa = provAt(mx, my), S = pa.St.S;
			if (L.length < 0.9 * S || L.length > 3.5 * S || L.thickness > 0.35 * S) continue;
			const pv = staffPosProv(pa.St, Ucoord(mx, my), Vcoord(mx, my)), kk = Math.round(pv);
			if (Math.abs(kk) < 3 || Math.abs(pv - kk) > 0.3) continue;
			if (headsOut.some((h) => h.staff === pa.k && Math.hypot(h.x - mx, h.y - my) <= 1.8 * S)) { ledger.add(L.id); claimedLine.add(L.id); }
		}

		// --- 12. LEGATO-URI (slurs) ȘI LEGĂTURI DE PRELUNGIRE (ties) ---
		// Un arc: o curbă subțire, deschisă, cu toate punctele de aceeași parte a coardei (săgeata 0.08–0.6 din coardă), cu
		// coarda culcată (≤ 45° față de portativ), în banda portativului. Capetele lui se leagă de capetele de notă de lângă
		// ele (≤ 1 S de marginea capului). TIE: două capete DIFERITE, consecutive pe aceeași înălțime (aceeași poziție), coarda
		// aproape paralelă cu portativul — de obicei bombat în partea opusă tijelor. SLUR: celelalte arce prinse de măcar un
		// cap, sau lungi (≥ 3 S) — frazare peste note diferite. Fiecare cu încredere și alternativa (tie ↔ slur).
		const ties = [], slurs = [];
		const headR = (h) => 0.5 * (h.size ? h.size[0] : 1.2) * staffS(h.staff);
		const endHead = (E, k, other) => {
			let best = null;
			for (const h of headsOut) {
				if (h.staff !== k || h === other) continue;
				const d = Math.hypot(h.x - E[0], h.y - E[1]) - headR(h);
				if (d <= staffS(k) && (!best || d < best.d)) best = { h, d };
			}
			return best;
		};
		// bucățile: un arc subțire iese adesea rupt de extractor (la tijele pe care le traversează, la cotituri) în curbe și
		// drepte scurte — se înlănțuie capăt la capăt (gol ≤ 0.8 S, direcția continuată la ≤ 55°), apoi lanțul e judecat ca arc
		const arcPieces = [];
		for (const L of lines) {
			if (L.closed || claimedLine.has(L.id) || !L.points || L.points.length < 2 || !(L.length > 0)) continue;
			const pm = L.points[L.points.length >> 1], pa = provAt(pm[0], pm[1]), S = pa.St.S;
			if (L.thickness > 0.45 * S || L.length < 0.6 * S) continue;
			const q = project(pm[0], pm[1], pa.k); if (Math.abs(q.v) > 8) continue;
			const P0 = L.points, n = P0.length, dirAt = (e) => { const a2 = e ? P0[n - 1] : P0[0]; let b2 = a2; for (let i = 1; i < n; i++) { b2 = e ? P0[n - 1 - i] : P0[i]; if (Math.hypot(b2[0] - a2[0], b2[1] - a2[1]) >= Math.min(0.8 * S, 0.5 * L.length)) break; } const l = Math.hypot(a2[0] - b2[0], a2[1] - b2[1]) || 1; return [(a2[0] - b2[0]) / l, (a2[1] - b2[1]) / l]; };
			arcPieces.push({ L, k: pa.k, S, pts: P0, out: [dirAt(0), dirAt(1)], link: [null, null] });
		}
		const AG = new Map(), agKey = (x, y) => Math.floor(x / 24) + ',' + Math.floor(y / 24);
		arcPieces.forEach((A, i) => [0, 1].forEach((e) => { const q = e ? A.pts[A.pts.length - 1] : A.pts[0], kk = agKey(q[0], q[1]); if (!AG.has(kk)) AG.set(kk, []); AG.get(kk).push([i, e]); }));
		const cand = [];
		arcPieces.forEach((A, i) => [0, 1].forEach((e) => {
			const q = e ? A.pts[A.pts.length - 1] : A.pts[0], gx = Math.floor(q[0] / 24), gy = Math.floor(q[1] / 24);
			for (let yy = gy - 1; yy <= gy + 1; yy++) for (let xx = gx - 1; xx <= gx + 1; xx++) for (const [j, f] of AG.get(xx + ',' + yy) || []) {
				if (j <= i || arcPieces[j].k !== A.k) continue;
				const B = arcPieces[j], r = f ? B.pts[B.pts.length - 1] : B.pts[0], gap = Math.hypot(r[0] - q[0], r[1] - q[1]); if (gap > 0.8 * A.S) continue;
				const dA = A.out[e], dB = B.out[f], cont = -(dA[0] * dB[0] + dA[1] * dB[1]); // capetele se privesc: direcțiile spre exterior opuse
				if (cont < Math.cos(55 * DEG)) continue;
				cand.push({ i, e, j, f, cost: gap / A.S + (1 - cont) * 4 });
			}
		}));
		cand.sort((p2, q2) => p2.cost - q2.cost);
		for (const c of cand) { const A = arcPieces[c.i], B = arcPieces[c.j]; if (A.link[c.e] || B.link[c.f]) continue; A.link[c.e] = [c.j, c.f]; B.link[c.f] = [c.i, c.e]; }
		const seenP = new Set(), chainsA = [];
		arcPieces.forEach((A, i) => {
			if (seenP.has(i)) return;
			// capătul lanțului: mergi spre capătul 0 cât timp e legat
			let cur = i, ent = 1, guard = 0;
			while (arcPieces[cur].link[1 - ent] && guard++ < 200) { const [j, f] = arcPieces[cur].link[1 - ent]; if (j === i) break; cur = j; ent = f; } // (intrat prin f, ieșim prin 1 − f)
			// acum cur e un capăt; parcurge înainte, intrând prin capătul (1 − ent)
			const pts = [], ids = []; let at = cur, inEnd = 1 - ent; guard = 0;
			while (at !== null && !seenP.has(at) && guard++ < 200) {
				seenP.add(at); const P2 = arcPieces[at]; ids.push(P2.L.id);
				const seq = inEnd === 0 ? P2.pts : P2.pts.slice().reverse(); pts.push(...seq);
				const nx2 = P2.link[1 - inEnd]; if (!nx2) break; at = nx2[0]; inEnd = nx2[1];
			}
			chainsA.push({ pts, ids, k: A.k, S: A.S, anyCurve: ids.some((id) => byId.get(id).type === 'curve'), thick: Math.max(...ids.map((id) => byId.get(id).thickness)) });
		});
		for (const C of chainsA) {
			const pts = C.pts, k = C.k, S = staffS(k), mid = pts[pts.length >> 1];
			const len = pts.reduce((s2, q, i2) => s2 + (i2 ? Math.hypot(q[0] - pts[i2 - 1][0], q[1] - pts[i2 - 1][1]) : 0), 0);
			if (len < 1.2 * S || pts.length < 4 || (!C.anyCurve && C.ids.length < 2)) continue;
			let E0 = pts[0], E1 = pts[pts.length - 1];
			const cxv = E1[0] - E0[0], cyv = E1[1] - E0[1], cl = Math.hypot(cxv, cyv); if (cl < S) continue;
			let pos = 0, neg = 0, sg = 0;
			for (const q of pts) { const dd = ((q[0] - E0[0]) * cyv - (q[1] - E0[1]) * cxv) / cl; if (dd > 0.15) pos++; else if (dd < -0.15) neg++; if (Math.abs(dd) > Math.abs(sg)) sg = dd; }
			const sag = Math.abs(sg);
			if (Math.min(pos, neg) > 0.1 * pts.length || sag < 0.08 * cl || sag > 0.6 * cl) continue;
			const ca = ((Math.atan2(cyv, cxv) % Math.PI) + Math.PI) % Math.PI; if (angDiff(ca, th) > 45 * DEG) continue;
			const qm = project(mid[0], mid[1], k); if (Math.abs(qm.v) > 8) continue;
			// (un arc care trece prin mijlocul unui cap e conturul capului / al unei alte figuri, nu legato)
			if (headsOut.some((h) => h.staff === k && Math.hypot(h.x - mid[0], h.y - mid[1]) < headR(h))) continue;
			const L = { id: C.ids[0] };
			let q0 = project(E0[0], E0[1], k), q1 = project(E1[0], E1[1], k);
			if (q1.u < q0.u) { [E0, E1] = [E1, E0]; [q0, q1] = [q1, q0]; }
			const b0 = endHead(E0, k, null), b1 = endHead(E1, k, b0 ? b0.h : null);
			const h0 = b0 ? b0.h : null, h1 = b1 ? b1.h : null;
			// bombat spre: semnul săgeții față de normala portativului (v crește în jos, în sensul timpului)
			const bulge = Math.sign(qm.v - (q0.v + q1.v) / 2); // +1 = în jos, −1 = în sus
			const stemDir = (h) => { const st = h && h.stems.length ? stemById.get(h.stems[0]) : null; return st ? (st.dir === 'sus' ? -1 : st.dir === 'jos' ? 1 : 0) : 0; };
			const away = h0 && stemDir(h0) ? bulge === -stemDir(h0) : null; // bombat opus tijei
			const samePitch = h0 && h1 && Math.abs(h0.v - h1.v) <= 0.3;
			const between = samePitch && headsOut.some((h) => h.staff === k && h !== h0 && h !== h1 && Math.abs(h.v - h0.v) <= 0.3 && h.u > Math.min(h0.u, h1.u) + 0.3 && h.u < Math.max(h0.u, h1.u) - 0.3);
			const flat = Math.abs(q1.v - q0.v) <= 0.6;
			const closeEnds = (b0 ? b0.d <= 0.5 * S : 0) + (b1 ? b1.d <= 0.5 * S : 0);
			const lineIds = C.ids.slice();
			if (h0 && h1 && samePitch && !between && flat && h1.u > h0.u) {
				const conf = Math.min(0.95, 0.5 + 0.1 * closeEnds + (away === true ? 0.15 : away === false ? -0.1 : 0) + (sag / cl >= 0.1 && sag / cl <= 0.35 ? 0.1 : 0));
				ties.push({ id: ties.length, lineId: L.id, lineIds, staff: k, fromHead: h0.id, toHead: h1.id, x1: E0[0], y1: E0[1], x2: E1[0], y2: E1[1], bulge: bulge > 0 ? 'jos' : 'sus', confidence: +conf.toFixed(2), alternatives: [{ kind: 'slur', p: +(1 - conf).toFixed(2) }] });
				lineIds.forEach((id) => claimedLine.add(id));
			} else if (h0 || h1 || cl >= 3 * S) {
				const atEnd = !h1 && q1.u >= (staves[k].U1 - staves[k].U0) / S - 2.5; // continuă pe rândul următor
				const conf = Math.min(0.9, 0.35 + 0.2 * ((h0 ? 1 : 0) + (h1 ? 1 : 0)) + (cl >= 3 * S ? 0.1 : 0) + 0.05 * closeEnds);
				const alternatives = [];
				if (samePitch || (h0 && atEnd)) alternatives.push({ kind: 'tie', p: +(samePitch ? 0.35 : 0.25).toFixed(2) });
				slurs.push({ id: slurs.length, lineId: L.id, lineIds, staff: k, fromHead: h0 ? h0.id : null, toHead: h1 ? h1.id : null, x1: E0[0], y1: E0[1], x2: E1[0], y2: E1[1], chordS: +(cl / S).toFixed(2), bulge: bulge > 0 ? 'jos' : 'sus', continues: atEnd, confidence: +conf.toFixed(2), alternatives });
				lineIds.forEach((id) => claimedLine.add(id));
			}
		}

		// --- 13. CONTRACTUL PENTRU STRATUL 4: încredere + alternative pe obiecte; pe măsură: cerneala neexplicată, suma
		// preliminară a duratelor și semnalele de imposibilitate locală. Nicio decizie de aici nu aruncă informația: ce e
		// incert are alternativele lângă el, ce n-a fost explicat rămâne listat. ---
		const clamp01 = (x) => +Math.max(0.02, Math.min(0.98, x)).toFixed(2);
		const medArea = median(headsOut.filter((h) => !h.hollow && h.area > 0).map((h) => h.area)) || 1;
		headsOut.forEach((h) => {
			// forma: aria față de capul tipic al paginii și alungirea elipsei (un cap: ~1.2–1.8 : 1)
			const ar = h.area > 0 ? Math.abs(Math.log(h.area / medArea)) : 1, el = h.size && h.size[1] > 0 ? h.size[0] / h.size[1] : 1.5;
			let c = 0.85 - 0.5 * Math.min(1, ar) - (el < 1.05 || el > 2.4 ? 0.15 : 0) + (h.stems.length || h.whole ? 0.05 : -0.2);
			h.confidence = clamp01(c);
			// (umplerea: doar citirile expuse de nucleu — cazul D5; un cap cu o singură citire topologică n-are alternativă)
			h.alternatives = (h.fillAlternatives || []).map((a) => Object.assign({ p: 0.5 }, a));
			delete h.fillAlternatives;
		});
		const beamById = new Map(beamsFinal.map((B) => [B.id, B]));
		beamsFinal.forEach((B) => {
			const S = staffS(provAt((B.x1 + B.x2) / 2, (B.y1 + B.y2) / 2).k), len = Math.hypot(B.x2 - B.x1, B.y2 - B.y1) / S, tS = B.thickness / S;
			B.confidence = clamp01(0.55 + (tS >= 0.3 && tS <= 0.8 ? 0.15 : -0.1) + (B.stems.length >= 2 ? 0.15 : -0.1) + (len >= 1.2 ? 0.05 : -0.15) + (B.kind === 'masă' ? -0.1 : 0));
		});
		stemsOut.forEach((s) => {
			const S = staffS(s.staff), myB = s.beams.map((id) => beamById.get(id)).filter(Boolean);
			s.confidence = clamp01((s.heads.length ? 0.7 : 0.3) + (s.length >= 2.5 && s.length <= 5 ? 0.1 : -0.05) + (myB.length ? 0.1 * Math.min(1, ...myB.map((B) => B.confidence)) : 0));
			// (citirile expuse de nucleu — P2b: aceeași cerneală e „grindă pe linie” sau nu —, apoi cele din carantină)
			s.alternatives = ((keep.find((st) => st.id === s.id) || {}).coreAlternatives || []).map((a) => Object.assign({ p: 0.5 }, a));
			if (s.flagAlternatives) s.alternatives.push(...s.flagAlternatives);
			if (s.flagCount) s.flagConfidence = s.flagAlternatives ? 0.6 : 0.8;
		});
		dots.forEach((d) => { d.confidence = d.order === 1 ? 0.75 : 0.6; });
		rests.forEach((r) => {
			if (r.type === 'flagRest') { r.confidence = 0.75; r.alternatives = [r.hooks > 1 ? { beats: r.beats * 2, p: 0.15 } : null, r.hooks < 4 ? { beats: r.beats / 2, p: 0.15 } : null].filter(Boolean); return; }
			r.confidence = 0.7; r.alternatives = [{ beats: r.beats === 4 ? 2 : 4, p: 0.2 }];
		});
		wholeNotes.forEach((w) => { w.confidence = 0.75; });
		ties.forEach((t) => { const m = measureAt(t.staff, headsOut[t.fromHead].u); t.measure = m ? m.id : null; });
		slurs.forEach((sl) => { const h = sl.fromHead !== null ? headsOut[sl.fromHead] : sl.toHead !== null ? headsOut[sl.toHead] : null; const m = h ? measureAt(sl.staff, h.u) : null; sl.measure = m ? m.id : null; });

		// masele revendicate: capete, puncte, pauze, grinzi, steaguri, barele alterațiilor; și cele din cutia unei alterații
		const claimedMass = new Set([...accBarMass]);
		headsOut.forEach((h) => { if (h.massId !== null && h.massId !== undefined) claimedMass.add(h.massId); });
		dots.forEach((d) => claimedMass.add(d.massId));
		rests.forEach((r) => { if (r.source && r.source.kind === 'masă') claimedMass.add(r.source.id); });
		beamsOut.forEach((B) => (B.massIds || []).forEach((id) => claimedMass.add(id)));
		stemsOut.forEach((s) => (s.flags || []).forEach((f) => { if (f.kind === 'masă') claimedMass.add(f.id); }));
		wholeNotes.forEach((w) => { if (w.massId !== null && w.massId !== undefined) claimedMass.add(w.massId); });
		const inAccBox = (k, q) => accOut.some((a) => a.staff === k && Math.abs(a.u - q.u) <= 0.8 && Math.abs(a.v - q.v) <= 1.8);
		const inHeadOut = (k, x, y) => headsOut.some((h) => h.staff === k && Math.hypot(h.x - x, h.y - y) <= headR(h));
		measures.forEach((m) => { m.unclaimed = { lines: [], masses: [] }; m.signals = []; });
		// (semnalele nucleului — ambiguitățile expuse — și contradicțiile de umplere, pe măsura primei tije numite; regiunile
		//  nucleului se numesc prin capetele de ieșire)
		const headOfRegionOut = new Map(); heads.forEach((Hh) => { if (headMap.has(Hh.id)) headOfRegionOut.set(Hh.region, headMap.get(Hh.id)); });
		posSignals.forEach((sg) => { sg.stems = sg.regions.filter((r) => headOfRegionOut.has(r)).flatMap((r) => headsOut[headOfRegionOut.get(r)].stems); });
		for (const sg of core.signals.concat(fillSignals, posSignals)) {
			const ids = (sg.stems || []).filter((id) => stemById.has(id)), s0 = ids.length ? stemById.get(ids[0]) : null, m = s0 && s0.measure !== null && s0.measure !== undefined ? measures[s0.measure] : null;
			if (!m) continue;
			const out = Object.assign({}, sg, { stems: ids });
			if (sg.regions) { out.heads = sg.regions.filter((r) => headOfRegionOut.has(r)).map((r) => headOfRegionOut.get(r)); delete out.regions; }
			m.signals.push(out);
		}
		for (const L of lines) {
			if (claimedLine.has(L.id) || !(L.length > 0) || !L.points || !L.points.length) continue;
			const pm = L.points[L.points.length >> 1], pa = provAt(pm[0], pm[1]), q = project(pm[0], pm[1], pa.k);
			if (Math.abs(q.v) > 5) continue;
			const m = measureAt(pa.k, q.u); if (!m || inAccBox(pa.k, q)) continue;
			const S = staffS(pa.k), a = axial(L);
			m.unclaimed.lines.push({ id: L.id, type: L.type, x: pm[0], y: pm[1], u: +q.u.toFixed(2), v: +q.v.toFixed(2), length: +(L.length / S).toFixed(2), thickness: +(L.thickness / S).toFixed(2), angle: a === null ? null : +(angDiff(a, th) / DEG).toFixed(1) });
		}
		for (const M of masses) {
			if (claimedMass.has(M.id)) continue;
			const sh = shapeOf(M); if (!sh) continue;
			const pa = provAt(sh.cx, sh.cy), q = project(sh.cx, sh.cy, pa.k), S = staffS(pa.k);
			if (Math.abs(q.v) > 5 || (M.area || 0) < 0.05 * S * S || inHeadOut(pa.k, sh.cx, sh.cy)) continue;
			const m = measureAt(pa.k, q.u); if (!m || inAccBox(pa.k, q)) continue;
			m.unclaimed.masses.push({ id: M.id, x: sh.cx, y: sh.cy, u: +q.u.toFixed(2), v: +q.v.toFixed(2), area: +((M.area || 0) / (S * S)).toFixed(2), size: [+(2 * sh.a / S).toFixed(2), +(2 * sh.b / S).toFixed(2)], hollow: !!(M.hollow || M.centerEmpty) });
		}
		// suma preliminară a duratelor (în pătrimi): o tijă contează o dată (acordul e o singură durată), pe voci după
		// sensul tijei; plus notele întregi și pauzele. Legăturile de prelungire nu adaugă timp.
		const durStem = (s) => Math.max(0, ...s.heads.map((id) => headsOut[id].duration || 0));
		const totals = [];
		measures.forEach((m) => {
			const bs = { total: 0, sus: 0, jos: 0, fărăSens: 0, note: 0, pauze: 0 };
			for (const id of m.stems) { const s = stemById.get(id); if (!s || !s.heads.length) continue; const d = durStem(s); bs.note += d; bs[s.dir === 'sus' ? 'sus' : s.dir === 'jos' ? 'jos' : 'fărăSens'] += d; }
			for (const id of m.wholeNotes) { const w = wholeNotes[id]; bs.note += 4; bs.fărăSens += 4; }
			for (const id of m.rests) bs.pauze += rests[id].beats;
			// totalul: pe axa timpului — evenimentele simultane (la ≤ 0.5 S pe u: un acord pe două tije, două voci aliniate)
			// contează o dată, cu durata cea mai scurtă (următorul eveniment începe după ea); tijele în sus și în jos ale
			// unei singure voci (sensul urmează înălțimea) se adună în ordine. Două voci cu ritmuri diferite: semnal.
			const ev = [];
			for (const id of m.stems) { const s = stemById.get(id); if (s && s.heads.length) ev.push({ u: s.u, d: durStem(s), dir: s.dir }); }
			for (const id of m.wholeNotes) ev.push({ u: wholeNotes[id].u, d: 4, dir: null });
			for (const id of m.rests) ev.push({ u: rests[id].u, d: rests[id].beats, dir: null });
			ev.sort((p2, q2) => p2.u - q2.u);
			let tot = 0, groups = 0, both = 0;
			for (let i = 0; i < ev.length;) { let j = i + 1; while (j < ev.length && ev[j].u - ev[j - 1].u <= 0.5) j++; const g = ev.slice(i, j); tot += Math.min(...g.map((e) => e.d)); groups++; if (g.some((e) => e.dir === 'sus') && g.some((e) => e.dir === 'jos')) both++; i = j; }
			bs.total = +tot.toFixed(3);
			for (const k2 of ['sus', 'jos', 'fărăSens', 'note', 'pauze']) bs[k2] = +bs[k2].toFixed(3);
			bs.events = ev.length; bs.simultaneous = both; m.beatSum = bs; totals.push(bs.total);
			const voices = both >= Math.max(2, 0.3 * groups) ? [bs.sus, bs.jos] : []; // două voci doar dacă tije sus/jos sună des împreună
			// semnale de imposibilitate locală
			for (const id of m.stems) { const s = stemById.get(id); if (s && !s.heads.length) m.signals.push({ kind: 'tijă-fără-cap', stem: id, x: (s.x1 + s.x2) / 2, y: (s.y1 + s.y2) / 2 }); }
			for (const M of m.unclaimed.masses) if (Math.abs(M.v) <= 2.6 && M.area >= 0.4 && M.area <= 1.8 && M.size[0] <= 2.5 * Math.max(0.1, M.size[1])) m.signals.push({ kind: 'masă-liberă', mass: M.id, x: M.x, y: M.y, note: 'cât un cap, fără tijă și fără forma unei note întregi' });
			for (let i = 0; i < m.heads.length; i++) for (let j = i + 1; j < m.heads.length; j++) { const a = headsOut[m.heads[i]], b = headsOut[m.heads[j]]; if (Math.hypot(a.x - b.x, a.y - b.y) < 0.45 * staffS(m.staff)) m.signals.push({ kind: 'suprapunere', heads: [a.id, b.id], x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); }
			for (const id of m.accidentals) { const a = accOut[id]; if (a.head === null) m.signals.push({ kind: 'alterație-fără-cap', accidental: id, x: a.x, y: a.y }); }
			if (voices.length === 2 && Math.abs(bs.sus - bs.jos) > 1e-6) m.signals.push({ kind: 'voci-inegale', sus: bs.sus, jos: bs.jos });
		});
		// durata obișnuită a unei măsuri pe pagină (moda, din măsurile cu note): o măsură care nu se închide e semnalată
		const mode = (() => { const c = new Map(); for (const t of totals) if (t > 0) c.set(t, (c.get(t) || 0) + 1); let best = null; for (const [t, n] of c) if (!best || n > best[1]) best = [t, n]; return best ? best[0] : null; })();
		measures.forEach((m) => { m.beatSum.expected = mode; if (mode !== null && m.beatSum.total > 0 && Math.abs(m.beatSum.total - mode) > 1e-6) m.signals.push({ kind: 'durată-neobișnuită', total: m.beatSum.total, expected: mode }); });
		ties.forEach((t) => { if (t.measure !== null) (measures[t.measure].ties = measures[t.measure].ties || []).push(t.id); });
		slurs.forEach((sl) => { if (sl.measure !== null) (measures[sl.measure].slurs = measures[sl.measure].slurs || []).push(sl.id); });

		return {
			frame, staves: stOut.map((s) => Object.assign(s, { system: systemOf(s.id) })), systems, measures, bars, barlines: barOut,
			stems: stemsOut, heads: headsOut, wholeNotes, rests, dots, beams: beamsFinal, accidentals: accOut, ties, slurs, ledgerLines: [...ledger],
			beamGroups: beamGroupsFinal,
			links: {
				headStem, beamStem: beamStemFinal, accidentalHead,
				headDot: dots.map((d) => ({ headId: d.head, dotId: d.id, order: d.order })),
				stemFlag: stemsOut.filter((s) => s.flagCount).map((s) => ({ stemId: s.id, flagCount: s.flagCount })),
				tie: ties.map((t) => ({ tieId: t.id, fromHead: t.fromHead, toHead: t.toHead })),
				slur: slurs.map((sl) => ({ slurId: sl.id, fromHead: sl.fromHead, toHead: sl.toHead })),
			},
			staffSignals,
			stats: { ms: Date.now() - t0, candidates: perpLines.length, inspected: keep.length, strokes: topo ? topo.strokes.length : null },
		};
	}

	// ------------------------------------------------------------------
	// PORTATIVUL DIN GRAF (Pasul 2.4; D7, D12) — DOAR din incidențele trăsăturilor (strokeIndex), fără unghiuri, lungimi,
	// grosimi sau distanțe. „Atingere” = un nod comun al celor două trăsături (o masă între ele e un al treilea obiect).
	//   • martorul care PROPUNE: o trăsătură deschisă a cărei secvență ÎNTREAGĂ de atingeri (în ordinea de pe ea) are exact
	//     5 trăsături deschise, distincte, care nu se ating între ele — rândurile, în ordine. Nu se iau ferestre de 5 dintr-o
	//     secvență mai lungă: o linie care trece prin 15–20 de verticale nu propune nimic;
	//   • același portativ: două propuneri au o trăsătură-rând comună pe același rang (o linie nu e în două portative), sau
	//     toate rangurile lor se leagă prin continuări (trăsături care se termină una în alta, fără să atingă alt rang).
	//     Celelalte ranguri sunt forțate de planaritate (două rânduri nu se pot încrucișa fără să se atingă); verificare:
	//     rândurile unite nu se ating între ele;
	//   • martorii portativului: propunătorii și transversalele PURE (ating numai rânduri de candidați — bara de sistem
	//     care trece prin 10 linii — și toate cele 5 rânduri ale acestuia, într-un singur sens). D12 (ii): portativul e
	//     valid cu cel puțin doi martori; cu unul singur e raportat nedetectabil (D7), nu ghicit;
	//   • extinderea unui portativ valid: fereastra de 5 a altei trăsături care are deja cel puțin două rânduri cunoscute pe
	//     rangurile lor dă rangul celorlalte (planaritatea), dacă rangurile de-a lungul ei merg într-un singur sens; nu se
	//     ia o trăsătură atinsă doar la capătul ei, unde se termină și ea (capul de la capătul tijei, colțul L). Linia
	//     întreruptă de o trăsătură Z care trece prin ea își continuă rândul: bucata care se termină pe Z în același nod
	//     cu o bucată a rândului (Z martor) sau în nodul vecin pe Z (Z a înghițit o muchie a liniei), singura acolo, fără
	//     să atingă alt rang; Z trebuie să treacă prin ambele noduri (capătul lui Z, colțul L, nu taie nimic). Apoi
	//     bucățile dintre două bucăți ale aceluiași rând, legate capăt–capăt (nod sau masă comună);
	//   • D12 (iii): două portative valide care își împart o trăsătură (rând într-unul, rând sau martor în celălalt) nu se
	//     aleg: se expun amândouă, ca semnal, și nu intră în graf.
	// ------------------------------------------------------------------
	function staffCore(T) {
		const { nodes, strokes, strokesAt } = T, N = strokes.length;
		const touchSet = strokes.map((s) => { const z = new Set(); for (const n of s.nodes) for (const t of strokesAt[n]) if (t !== s.id) z.add(t); return z; });
		const touch = (a, b) => touchSet[a].has(b);
		// secvența atingerilor de-a lungul unei trăsături (fiecare atingere o dată pe loc)
		const seqs = strokes.map((s) => { const q = []; for (const n of s.nodes) for (const z of strokesAt[n]) if (z !== s.id && q[q.length - 1] !== z) q.push(z); return q; });
		const apart = (w) => {
			if (new Set(w).size !== w.length || w.some((z) => strokes[z].closed)) return false;
			for (let i = 0; i < w.length; i++) for (let j = i + 1; j < w.length; j++) if (touch(w[i], w[j])) return false;
			return true;
		};
		// 1. propunerile
		const props = [];
		for (const s of strokes) if (!s.closed && seqs[s.id].length === 5 && apart(seqs[s.id])) props.push({ w: s.id, m: seqs[s.id] });
		// 2. continuările: stricte = două trăsături se termină în același nod sau pe aceeași masă; largi = și una se
		//    termină pe un nod al celeilalte (doar pentru a lega două propuneri, nu pentru a adăuga bucăți)
		const ending = new Map();
		for (const s of strokes) if (!s.closed) for (const n of s.ends) {
			for (const key of ['n' + n, ...(nodes[n].masses || []).map((m) => 'm' + m)]) { if (!ending.has(key)) ending.set(key, []); ending.get(key).push(s.id); }
		}
		const strict = strokes.map(() => new Set()), loose = strokes.map(() => new Set());
		for (const list of ending.values()) for (const a of list) for (const b of list) if (a !== b) { strict[a].add(b); loose[a].add(b); }
		for (const s of strokes) if (!s.closed) for (const n of s.ends) for (const z of strokesAt[n]) if (z !== s.id && !strokes[z].closed) { loose[s.id].add(z); loose[z].add(s.id); }
		// drumul de continuări de la o trăsătură a mulțimii `from` la una din `to`, fără cele interzise: interiorul sau null
		const path = (from, to, forbid, C) => {
			const prev = new Map(), q = []; for (const a of from) { prev.set(a, -1); q.push(a); }
			for (let h = 0; h < q.length; h++) for (const y of [...C[q[h]]].sort((p, r) => p - r)) {
				if (prev.has(y) || forbid.has(y)) continue;
				prev.set(y, q[h]);
				if (to.has(y)) { const out = []; for (let z = prev.get(y); z !== -1 && !from.has(z); z = prev.get(z)) out.push(z); return out; }
				q.push(y);
			}
			return null;
		};
		// (interzise pentru rangul k: celelalte ranguri, martorii și orice trăsătură care atinge alt rang — o transversală)
		const forbidFor = (rows, k, wit) => {
			const f = new Set(wit);
			rows.forEach((r, j) => { if (j === k) return; for (const y of r) { f.add(y); for (const z of touchSet[y]) if (!rows[k].has(z)) f.add(z); } });
			return f;
		};
		// 3. propunerile care sunt același portativ
		const groups = [];
		const joined = (G, P) => {
			for (const m of [P.m, P.m.slice().reverse()]) {
				if (G.rows.some((r) => r.has(P.w)) || m.some((z) => G.wit.has(z))) continue;
				if (m.some((z, k) => G.rows.some((r, j) => j !== k && r.has(z)))) continue; // aceeași trăsătură pe alt rang
				if (!m.some((z, k) => G.rows[k].has(z))) {
					const wit = new Set([...G.wit, P.w]); let all = true;
					for (let k = 0; k < 5 && all; k++) {
						const rows = G.rows.map((r, j) => (j === k ? r : new Set([...r, m[j]])));
						if (path(new Set([m[k]]), G.rows[k], forbidFor(rows, k, wit), loose) === null) all = false;
					}
					if (!all) continue;
				}
				const rows = G.rows.map((r, k) => new Set([...r, m[k]]));
				let bad = false;
				for (let i = 0; i < 5 && !bad; i++) for (let j = i + 1; j < 5 && !bad; j++) for (const a of rows[i]) if ([...rows[j]].some((b) => touch(a, b))) { bad = true; break; }
				if (!bad) return rows;
			}
			return null;
		};
		for (const P of props) {
			let G = null, rows = null;
			for (const H of groups) { rows = joined(H, P); if (rows) { G = H; break; } }
			if (G) { G.rows = rows; G.wit.add(P.w); G.props.push(P.w); } else groups.push({ rows: P.m.map((z) => new Set([z])), wit: new Set([P.w]), props: [P.w] });
		}
		// 4. martorii (propunătorii + transversalele pure)
		const witnessesOf = () => {
			const anyRow = new Set(); for (const G of groups) for (const r of G.rows) for (const z of r) anyRow.add(z);
			for (const G of groups) {
				G.witnesses = new Set(G.wit);
				const rankOf = new Map(); G.rows.forEach((r, k) => r.forEach((z) => rankOf.set(z, k)));
				for (const s of strokes) {
					if (s.closed || rankOf.has(s.id) || G.witnesses.has(s.id) || !seqs[s.id].length || !seqs[s.id].every((z) => anyRow.has(z))) continue;
					const q = []; for (const z of seqs[s.id]) if (rankOf.has(z) && q[q.length - 1] !== rankOf.get(z)) q.push(rankOf.get(z));
					if (new Set(q).size === 5 && (q.every((r, i) => i === 0 || r > q[i - 1]) || q.every((r, i) => i === 0 || r < q[i - 1]))) G.witnesses.add(s.id);
				}
			}
		};
		witnessesOf();
		const valid = (G) => G.witnesses.size >= 2;
		// 5. extinderea portativelor valide prin ferestrele altor trăsături
		for (let changed = true; changed;) {
			changed = false;
			const role = new Set(); for (const G of groups) if (valid(G)) { G.rows.forEach((r) => r.forEach((z) => role.add(z))); G.witnesses.forEach((z) => role.add(z)); }
			for (const W of strokes) {
				const q = seqs[W.id]; if (W.closed || q.length < 5) continue;
				// (atinse doar într-un capăt al lui W în care se termină și ele: nu sunt traversate de W — capul de la capătul tijei,
				//  continuarea tijei printr-un colț; nici colțul L al barei cu linia nu se deosebește topologic de ele, deci nici el)
				const at = new Map(); for (const n of W.nodes) for (const z of strokesAt[n]) if (z !== W.id) { if (!at.has(z)) at.set(z, []); at.get(z).push(n); }
				const endOnly = (z) => at.get(z).every((n) => W.ends.indexOf(n) >= 0 && strokes[z].ends.indexOf(n) >= 0);
				for (const G of groups) {
					if (!valid(G) || G.rows.some((r) => r.has(W.id))) continue;
					for (let i = 0; i + 5 <= q.length; i++) {
						if (!apart(q.slice(i, i + 5))) continue;
						for (const m of [q.slice(i, i + 5), q.slice(i, i + 5).reverse()]) {
							if (m.filter((z, k) => G.rows[k].has(z)).length < 2) continue;
							if (m.some((z, k) => !G.rows[k].has(z) && role.has(z))) continue;
							const rk = (z) => { const j = m.indexOf(z); if (j >= 0) return j; for (let k = 0; k < 5; k++) if (G.rows[k].has(z)) return k; return -1; };
							const rr = []; for (const z of q) { const r = rk(z); if (r >= 0 && rr[rr.length - 1] !== r) rr.push(r); }
							if (!rr.every((r, i2) => i2 === 0 || r > rr[i2 - 1]) && !rr.every((r, i2) => i2 === 0 || r < rr[i2 - 1])) continue;
							m.forEach((z, k) => { if (!G.rows[k].has(z) && !endOnly(z)) { G.rows[k].add(z); role.add(z); changed = true; } });
						}
					}
				}
			}
			// (linia întreruptă de o trăsătură Z: o bucată a rândului k se termină pe Z în nodul a, iar Y se termină pe Z în
			//  același nod — dacă Z e martor — sau în nodul vecin al lui a pe Z — Z a înghițit o muchie a liniei, ca grinda
			//  care o taie sub unghi mic. Y continuă rândul dacă e singura care se termină acolo și nu atinge alt rang)
			for (const G of groups) {
				if (!valid(G)) continue;
				for (const Z of strokes) {
					if (G.rows.some((r) => r.has(Z.id))) continue;
					const endsAt = (n) => strokesAt[n].filter((y) => y !== Z.id && !strokes[y].closed && strokes[y].ends.indexOf(n) >= 0);
					const through = (n) => n !== undefined && Z.ends.indexOf(n) < 0; // (Z trece prin nod; în capătul ei nu taie nimic)
					for (let i = 0; i < Z.nodes.length; i++) {
						const a = Z.nodes[i]; if (!through(a)) continue;
						const k = G.rows.findIndex((r) => endsAt(a).some((x) => r.has(x))); if (k < 0) continue;
						const f = forbidFor(G.rows, k, G.witnesses);
						const bs = (G.witnesses.has(Z.id) ? [a] : []).concat([Z.nodes[i - 1], Z.nodes[i + 1]].filter((b) => through(b) && b !== a));
						for (const b of bs) {
							const ys = endsAt(b).filter((y) => !G.rows[k].has(y));
							if (ys.length === 1 && !role.has(ys[0]) && !f.has(ys[0])) { G.rows[k].add(ys[0]); role.add(ys[0]); changed = true; }
						}
					}
				}
			}
			if (changed) witnessesOf();
		}
		// 6. bucățile dintre două bucăți ale aceluiași rând, legate capăt–capăt
		for (const G of groups) {
			if (!valid(G)) continue;
			for (let k = 0; k < 5; k++) for (let again = true; again;) {
				again = false;
				const r = [...G.rows[k]], f = forbidFor(G.rows, k, G.witnesses);
				for (let i = 1; i < r.length; i++) {
					const p = path(new Set([r[0]]), new Set([r[i]]), f, strict);
					if (p) for (const z of p) if (!G.rows[k].has(z)) { G.rows[k].add(z); again = true; }
				}
			}
		}
		witnessesOf();
		// 7. validarea și conflictele
		const ok = groups.filter(valid), signals = [];
		const bad = new Set();
		for (let i = 0; i < ok.length; i++) for (let j = i + 1; j < ok.length; j++) {
			const A = ok[i], B = ok[j], rowsA = new Set(A.rows.flatMap((r) => [...r])), rowsB = new Set(B.rows.flatMap((r) => [...r]));
			const shared = [...rowsA].filter((z) => rowsB.has(z) || B.witnesses.has(z)).concat([...rowsB].filter((z) => A.witnesses.has(z)));
			if (shared.length) { bad.add(A); bad.add(B); signals.push({ kind: 'portative-în-conflict', candidates: [A, B].map((G) => ({ rows: G.rows.map((r) => [...r].sort((p, q2) => p - q2)), witnesses: [...G.witnesses].sort((p, q2) => p - q2) })), strokes: [...new Set(shared)].sort((p, q2) => p - q2) }); }
		}
		const roleOk = new Set(); for (const G of ok) { G.rows.forEach((r) => r.forEach((z) => roleOk.add(z))); G.witnesses.forEach((z) => roleOk.add(z)); }
		for (const G of groups) if (!valid(G) && !G.rows.some((r) => [...r].some((z) => roleOk.has(z))) && ![...G.witnesses].some((z) => roleOk.has(z)))
			signals.push({ kind: 'portativ-nedetectabil', rows: G.rows.map((r) => [...r].sort((p, q2) => p - q2)), witnesses: [...G.witnesses].sort((p, q2) => p - q2), note: 'un singur martor (D7, D12 ii)' });
		const staves = ok.filter((G) => !bad.has(G)).map((G) => ({ rows: G.rows.map((r) => [...r].sort((p, q2) => p - q2)), witnesses: [...G.witnesses].sort((p, q2) => p - q2), proposers: G.props.slice() }));
		// (contradicție expusă, nu rezolvată: o bucată de rând care atinge o bucată a altui rang — două linii nu se ating;
		//  de regulă o primitivă din Stratul 1 care unește linia cu alt simbol, „himera”)
		for (const St of staves) for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) for (const a of St.rows[i]) for (const b of St.rows[j]) if (touch(a, b))
			signals.push({ kind: 'rânduri-atinse', strokes: [a, b], note: 'două rânduri ale aceluiași portativ se ating' });
		return { staves, signals };
	}

	// Geometria portativelor găsite în graf — DOAR pentru ieșire (u, v, S) și ORDINE; nicio decizie de identitate.
	//   θ: direcția medie a rândurilor (axa principală a punctelor fiecărui rând); fiecare rând: dreapta v = a + b·u prin
	//   punctele lui; S: mediana celor 4 pași dintre rânduri la mijlocul portativului; primitivele rândului (lineIds): cele
	//   care dețin mai mult din trăsăturile rândului decât din restul grafului.
	function staffGeometry(T, SC, lines) {
		const { strokes, edges } = T, byId = new Map((lines || []).map((L) => [L.id, L]));
		const ptsOf = (zs) => zs.flatMap((z) => strokes[z].edges.flatMap((e) => edges[e].points || []));
		let sx = 0, sy = 0;
		for (const St of SC.staves) for (const r of St.rows) {
			const p = ptsOf(r); if (p.length < 2) continue;
			let mx = 0, my = 0; for (const [x, y] of p) { mx += x; my += y; } mx /= p.length; my /= p.length;
			let xx = 0, yy = 0, xy = 0; for (const [x, y] of p) { xx += (x - mx) ** 2; yy += (y - my) ** 2; xy += (x - mx) * (y - my); }
			const a2 = Math.atan2(2 * xy, xx - yy); sx += p.length * Math.cos(a2); sy += p.length * Math.sin(a2);
		}
		// (convenția axei: d0 spre dreapta imaginii, θ în (−90°, 90°] — doar alegerea sensului de coordonate; sensul muzical
		//  îl votează conținutul mai jos. Fără ea, un portativ drept ar sări între 0° și 180° după zgomot)
		let th = Math.atan2(sy, sx) / 2; if (th <= -Math.PI / 2) th += Math.PI;
		const d0 = [Math.cos(th), Math.sin(th)], n0 = [-d0[1], d0[0]];
		// primitivele rândurilor (doar atribuire, pentru ieșire și banda Stratului 1): o primitivă e a rândului pe care stă cea
		// mai mare parte din muchiile pe care e prima (stăpâna lor), dacă stă acolo mai mult decât în rest, și dacă nu e
		// cuprinsă cu totul în altă primitivă a rândului (toate muchiile pe care apare, pe orice loc, sunt și ale aceleia, iar
		// aceea are mai multe): pauza lipită de linie, a cărei cerneală e deja a liniei, e a altui simbol
		const rankOf = new Map(); SC.staves.forEach((St, k) => St.rows.forEach((r, j) => r.forEach((z) => rankOf.set(z, { staff: k, row: j }))));
		const onRow = new Map(), offRow = new Map(), edgesOfPrim = new Map();
		for (const s of strokes) for (const e of s.edges) {
			const L = edges[e].length || 0, R = rankOf.get(s.id), ids = edges[e].lineIds || [];
			if (!ids.length) continue;
			for (const id of ids) { if (!edgesOfPrim.has(id)) edgesOfPrim.set(id, new Set()); edgesOfPrim.get(id).add(e); }
			if (!R) { offRow.set(ids[0], (offRow.get(ids[0]) || 0) + L); continue; }
			const key0 = ids[0] + ':' + R.staff + ':' + R.row; onRow.set(key0, (onRow.get(key0) || 0) + L);
		}
		const best = new Map();
		for (const [key, w] of onRow) { const [id, k, j] = key.split(':').map(Number); const b = best.get(id); if (!b || w > b.w) best.set(id, { w, staff: k, row: j }); }
		const cand = [...best].filter(([id, b]) => b.w > (offRow.get(id) || 0));
		const rowOf = new Map();
		for (const [id, b] of cand) {
			const E = edgesOfPrim.get(id);
			const inside = cand.some(([id2, b2]) => { const E2 = edgesOfPrim.get(id2); return id2 !== id && b2.staff === b.staff && b2.row === b.row && E2.size > E.size && [...E].every((e) => E2.has(e)); });
			if (!inside) rowOf.set(id, { staff: b.staff, row: b.row });
		}
		const staves = SC.staves.map((St, k) => {
			const rows = St.rows.map((r, j) => {
				const p = ptsOf(r).map(([x, y]) => [x * d0[0] + y * d0[1], x * n0[0] + y * n0[1]]);
				let su = 0, sv = 0, suu = 0, suv = 0; for (const [u, v] of p) { su += u; sv += v; suu += u * u; suv += u * v; }
				const n = p.length || 1, den = n * suu - su * su, b = Math.abs(den) > 1e-9 ? (n * suv - su * sv) / den : 0, a = (sv - b * su) / n;
				const ids = [...rowOf.entries()].filter(([, R]) => R.staff === k && R.row === j).map(([id]) => id).sort((x, y) => x - y);
				// (grosimea rândului: mediana grosimilor primitivelor lui, ponderată cu lungimea — doar pentru ieșire și carantina LEGACY)
				const ps = ids.map((id) => byId.get(id)).filter((L) => L && L.thickness > 0).sort((P, Q) => P.thickness - Q.thickness), tot = ps.reduce((acc, L) => acc + (L.length || 0), 0);
				let acc = 0, t = ps.length ? ps[ps.length - 1].thickness : 0; for (const L of ps) { acc += L.length || 0; if (acc >= tot / 2) { t = L.thickness; break; } }
				// (întinderea rândului: capetele măsurate ale primitivelor lui (Stratul 1) — scheletul e mai scurt la capete —,
				//  altfel din trăsături)
				const us = ps.length ? ps.flatMap((L) => (endsOf(L) || []).map(([x, y]) => x * d0[0] + y * d0[1])) : p.map((q) => q[0]);
				return { a, b, u0: Math.min(...us), u1: Math.max(...us), t, ids, strokes: r.slice() };
			});
			const U0 = median(rows.map((R) => R.u0)), U1 = median(rows.map((R) => R.u1)), um = (U0 + U1) / 2;
			if (rows[0].a + rows[0].b * um > rows[4].a + rows[4].b * um) rows.reverse(); // (rangurile merg în ordinea normalei)
			const gaps = [1, 2, 3, 4].map((j) => (rows[j].a + rows[j].b * um) - (rows[j - 1].a + rows[j - 1].b * um));
			return { rows, S: median(gaps), thickness: median(rows.map((R) => R.t)), U0, U1, slope: median(rows.map((R) => R.b)), witnesses: St.witnesses.slice(), mid: rows[2].a + rows[2].b * um };
		});
		staves.sort((A, B) => A.mid - B.mid);
		const rowOfStroke = strokes.map(() => null);
		staves.forEach((St, k) => St.rows.forEach((R, j) => R.strokes.forEach((z) => { rowOfStroke[z] = { staff: k, row: j }; })));
		const rowOfOut = new Map(); staves.forEach((St, k) => St.rows.forEach((R, j) => R.ids.forEach((id) => rowOfOut.set(id, { staff: k, row: j }))));
		return { th, d0, n0, staves, rowOf: rowOfOut, rowOfStroke };
	}

	// ------------------------------------------------------------------
	// NUCLEUL NOTELOR (Pașii 2.1–2.2): capete, tije, bare, grinzi — DOAR din incidențele grafului de trăsături
	// (strokeIndex peste res.graph). Coordonatele servesc ieșirii și ORDINII de-a lungul unei trăsături; nicio
	// lungime, grosime, unghi, raport sau prag nu decide identitatea unui obiect.
	//   • trăsătura de portativ: un rând găsit în graf de staffCore (rowOfStroke: trăsătură → { staff, row }); rowOf (id de
	//     primitivă → rând) dă doar banda cu care Stratul 1 revendică pixelii liniei;
	//   • regiunea: o masă (plină; goală când are găuri) sau un INEL — fețele lipite între ele peste muchii de portativ
	//     (linia care taie inelul nu-l deschide), închise numai de muchii care nu sunt de portativ. Un inel atins de o
	//     masă rămâne pe seama masei (gaura închisă cu ajutorul altui simbol e cazul D5, Pasul 2.3);
	//   • tija: o trăsătură deschisă, nu de portativ, care atinge o regiune — trece prin masă, se prinde de ea sau atinge
	//     inelul (și când merge tangent pe latura lui) — și are o parte liberă. Regiunile atinse sunt capetele ei. Un
	//     ciclu făcut din bucăți ale mai multor trăsături exterioare (tije între grinzi) e un cadru, nu un inel;
	//   • umplerea (Pasul 2.3): inelul și masa cu gaură proprie sunt goale, masa fără față închisă e plină; masa al cărei
	//     singur gol e un buzunar închis cu ajutorul altui simbol (D5) primește ambele citiri, expuse (semnal + alternativă);
	//   • partea liberă: cea al cărei capăt poartă o altă trăsătură (grindă, steag); altfel cea care merge mai departe
	//     de capete pe trăsătură (P6b: tija trece prin cap și iese de cealaltă parte — doar ordinea pe trăsătură). Când
	//     nici una nu se deosebește, sensul rămâne nedecis și se semnalează;
	//   • grinda: o trăsătură (nu de portativ, nu tijă, fără regiuni) care atinge părțile libere a cel puțin două tije;
	//     bucățile care se întâlnesc într-un nod de pe partea liberă a unei tije sunt aceeași grindă. Numărul de grinzi
	//     al unei tije = grinzile distincte de pe partea ei liberă;
	//   • P2b: capetele libere a două tije stau pe aceeași trăsătură de portativ, care trece de amândouă: aceeași
	//     cerneală e „grindă pe linie” sau „pătrimi” — se expun ambele citiri, nu se alege;
	//   • bara de măsură: o trăsătură fără regiuni, care nu e tijă sau grindă și atinge, în ordine, toate cele 5 rânduri
	//     ale unui portativ (poate trece dincolo de ele).
	// ------------------------------------------------------------------
	function noteCore(T, rowOf, lines, rowOfStroke) {
		const { nodes, edges, masses, faces, strokes, strokeOf, strokesAt } = T;
		const lineById = new Map((lines || []).map((L) => [L.id, L])), inBand = lineBand;
		// 1. trăsăturile de portativ: rândurile găsite în graf (staffCore, Pasul 2.4) — aici doar citite
		const isStaff = (sid) => rowOfStroke[sid] !== null;
		// muchia de portativ (pentru inele): CONȚINUTĂ în banda unei primitive de rând — aceeași bandă cu care Stratul 1
		// revendică pixelii (jumătate din grosime + un eșantion), fără golurile ei. Arcul unui cap lipit de linie iese din
		// bandă (capul e 2D, de o parte și de alta a liniei); coarda liniei care taie inelul rămâne în ea.
		// (banda rândului = reuniunea benzilor primitivelor lui: o linie de portativ ruptă în bucăți rămâne un rând)
		const rowLines = new Map();
		for (const [id, R] of rowOf) { const k = R.staff + ':' + R.row, L = lineById.get(id); if (!L) continue; if (!rowLines.has(k)) rowLines.set(k, []); rowLines.get(k).push(L); }
		const staffEdgeSet = new Set();
		for (const E of edges) {
			const rows = new Set(); for (const id of E.lineIds || []) { const R = rowOf.get(id); if (R) rows.add(R.staff + ':' + R.row); }
			// (în afara benzii au voie doar punctele din cerneala nodurilor de capăt: discul unui nod de pe rând sau, la un colț al
			//  rândului cu altă primitivă, banda acesteia — colțul e cerneala amândurora)
			const ends = [nodes[E.a], nodes[E.b]];
			for (const k of rows) {
				const inRow = (id) => { const R = rowOf.get(id); return R && R.staff + ':' + R.row === k; };
				const onRow = (v) => rowLines.get(k).some((L) => inBand(L, v.x, v.y));
				const inEnd = (x, y) => ends.some((v) => (onRow(v) && Math.hypot(x - v.x, y - v.y) <= (v.width || 1) / 2 + 1) ||
					(v.kind === 'corner' && (v.lineIds || []).some(inRow) && (v.lineIds || []).some((id) => !inRow(id) && lineById.has(id) && inBand(lineById.get(id), x, y))));
				if (E.points.every(([x, y]) => rowLines.get(k).some((L) => inBand(L, x, y)) || inEnd(x, y))) { staffEdgeSet.add(E.id); break; }
			}
		}
		const staffEdge = (e) => staffEdgeSet.has(e);

		// 2. regiunile: masele și inelele
		const regions = [], regOfMass = new Map(), ringAt = new Map();
		for (const M of masses) {
			regOfMass.set(M.id, regions.length);
			// (gaura proprie a masei: o față mărginită numai de ea — sau și de linia de portativ care TRAVERSEAZĂ gaura: aceeași
			//  muchie mărginește două fețe-gaură ale masei; una mărginită și de muchia altui simbol, sau de o linie doar pe o
			//  parte, e un buzunar închis cu ajutorul lui — cazul D5, decis în Pasul 2.3)
			const own = [], pockets = [], fs = (M.faces || []).map((f) => faces[f]).filter(Boolean);
			const crossing = (e, F) => staffEdge(e) && fs.some((G) => G !== F && G.boundary.edges.indexOf(e) >= 0); // linia trece prin gaură
			for (const F of fs) (F.boundary.edges.every((e) => crossing(e, F)) ? own : pockets).push(F.id);
			regions.push({ id: regions.length, kind: 'masă', mass: M.id, holes: own.length, pockets, x: M.x, y: M.y, area: M.area, runs: M.runs || [], edges: new Set() });
		}
		// (inelele: componentele 2-muchie-conexe ale grafului fără muchiile de portativ — un ciclu de trăsături; linia de
		//  portativ care taie inelul nu face parte din el, deci nu-l deschide)
		// (excepție — cerneala comună: o muchie de portativ CONȚINUTĂ și în banda unei primitive proprii care nu e a niciunui
		//  rând e cerneala ambelor — peretele capului care merge pe linie; regula simetrică celei de mai sus)
		const sharedWall = (E) => (E.lineIds || []).some((id) => !rowOf.has(id) && lineById.has(id) && E.points.every(([x, y]) => inBand(lineById.get(id), x, y)));
		const H = edges.filter((E) => !staffEdge(E.id) || sharedWall(E)), adj = new Map();
		for (const E of H) for (const [u, v] of [[E.a, E.b], [E.b, E.a]]) { if (!adj.has(u)) adj.set(u, []); adj.get(u).push([v, E.id]); }
		const tin = new Map(), low = new Map(), bridge = new Set(); let timer = 0;
		for (const r0 of adj.keys()) {
			if (tin.has(r0)) continue;
			tin.set(r0, timer); low.set(r0, timer); timer++;
			const stack = [[r0, -1, 0]];
			while (stack.length) {
				const top = stack[stack.length - 1], [u, pe] = top, list = adj.get(u);
				if (top[2] < list.length) {
					const [v, e] = list[top[2]++];
					if (e === pe) continue;
					if (tin.has(v)) { low.set(u, Math.min(low.get(u), tin.get(v))); continue; }
					tin.set(v, timer); low.set(v, timer); timer++; stack.push([v, e, 0]);
				} else {
					stack.pop();
					if (stack.length) { const p = stack[stack.length - 1][0]; low.set(p, Math.min(low.get(p), low.get(u))); if (low.get(u) > tin.get(p)) bridge.add(pe); }
				}
			}
		}
		const ringOfNode = new Map();
		for (const r0 of adj.keys()) {
			if (ringOfNode.has(r0) || !adj.get(r0).some(([, e]) => !bridge.has(e))) continue;
			const id = regions.length, rim = new Set(), ns = [r0]; ringOfNode.set(r0, id);
			for (let h = 0; h < ns.length; h++) for (const [v, e] of adj.get(ns[h])) {
				if (bridge.has(e)) continue; rim.add(e);
				if (!ringOfNode.has(v)) { ringOfNode.set(v, id); ns.push(v); }
			}
			// (centrul și forma doar pentru ieșire: punctele laturilor)
			const pts = []; for (const e of rim) pts.push(...edges[e].points);
			let sx = 0, sy = 0; for (const [x, y] of pts) { sx += x; sy += y; }
			// (un ciclu făcut din bucăți ale cel puțin două trăsături care continuă în afara lui — tije între două grinzi —
			//  e un cadru, nu un cap; arcele proprii ale inelului stau în întregime pe el, tija lipită tangent de el e una)
			const sharers = new Set();
			for (const e of rim) { const z = strokeOf[e]; if (!isStaff(z) && strokes[z].edges.some((f) => !rim.has(f))) sharers.add(z); }
			regions.push({ id, kind: 'inel', holes: 1, x: sx / pts.length, y: sy / pts.length, area: 0, runs: [], points: pts, edges: rim, nodes: ns, frame: sharers.size >= 2 });
			for (const n of ns) ringAt.set(n, [id]);
		}

		// 3. ordinea pe trăsătură: drumul parcurs până la fiecare nod (doar pentru a compara, pe aceeași trăsătură)
		const posOf = (s) => {
			const pos = [0]; let k = 0, t = 0;
			for (const e of s.edges) {
				const E = edges[e], cur = s.nodes[k];
				if (E.a !== cur && E.b !== cur) { const nx = s.nodes[k + 1]; t += Math.hypot(nodes[nx].x - nodes[cur].x, nodes[nx].y - nodes[cur].y); k++; pos.push(t); }
				t += E.length || 0; k++; pos.push(t);
			}
			return pos;
		};
		// atingerile unei trăsături cu regiunile: { region, i } (i = indicele nodului în s.nodes)
		const contactsOf = (s) => {
			const out = [];
			s.nodes.forEach((n, i) => {
				for (const m of nodes[n].masses || []) out.push({ region: regOfMass.get(m), i });
				for (const r of ringAt.get(n) || []) if (!regions[r].frame && s.edges.some((e) => !regions[r].edges.has(e))) out.push({ region: r, i });
			});
			return out;
		};

		// 4. tijele
		const stems = [], stemOf = new Map(), signals = [];
		for (const s of strokes) {
			if (isStaff(s.id) || s.closed) continue;
			const cs = contactsOf(s); if (!cs.length) continue;
			const pos = posOf(s), L = pos[pos.length - 1], iLo = Math.min(...cs.map((c) => c.i)), iHi = Math.max(...cs.map((c) => c.i));
			const arm = [pos[iLo], L - pos[iHi]];
			if (!(arm[0] > 0) && !(arm[1] > 0)) continue; // regiuni la ambele capete: o legătură între capete, nu o tijă
			// (capătul care poartă o altă trăsătură — nu de portativ și fără regiuni: o grindă, un steag)
			const carries = s.ends.map((n) => strokesAt[n].some((z) => z !== s.id && !isStaff(z) && !contactsOf(strokes[z]).length));
			let free;
			if (!(arm[0] > 0)) free = 1; else if (!(arm[1] > 0)) free = 0;
			else if (carries[0] !== carries[1]) free = carries[0] ? 0 : 1;
			else free = arm[0] > arm[1] ? 0 : arm[1] > arm[0] ? 1 : null;
			const st = { id: stems.length, stroke: s.id, s, pos, contacts: cs, arm, free, regions: [...new Set(cs.map((c) => c.region))], iLo, iHi, beams: [], beamCount: 0, alternatives: [] };
			if (free === null) signals.push({ kind: 'sens-tijă-nedecis', stems: [st.id] });
			stems.push(st); stemOf.set(s.id, st.id);
		}

		// 4b. umplerea capetelor — doar din ce MĂRGINEȘTE hârtia închisă (Pasul 2.3), fără mărimi:
		//   • inelul (ciclu de trăsături) e gol; masa cu o gaură proprie (fața mărginită numai de ea, sau și de linia care
		//     trece prin gaură) e goală; masa fără nicio față închisă e plină — o singură citire, fermă;
		//   • masa fără gaură proprie, dar cu un buzunar (fața închisă de masă ÎMPREUNĂ cu muchia altui simbol) e cazul D5:
		//     aceeași incidență o are un cap gol mic a cărui gaură e acoperită de o linie și un cap plin cu o crestătură
		//     sub linie. Se expun ambele citiri (semnal + alternativă), nu se alege în tăcere.
		for (const g of regions) {
			if (g.kind === 'inel' || g.holes > 0) { g.fill = 'gol'; g.fillAlternatives = []; continue; }
			g.fill = 'plin';
			g.fillAlternatives = g.pockets.length ? [{ fill: 'gol', source: 'buzunar închis cu ajutorul altui simbol (D5)', faces: g.pockets.slice() }] : [];
		}
		for (const g of regions) {
			if (!g.fillAlternatives.length) continue;
			const ids = stems.filter((st) => st.regions.indexOf(g.id) >= 0).map((st) => st.id);
			if (ids.length) signals.push({ kind: 'umplere-ambiguă', regions: [g.id], stems: ids, faces: g.pockets.slice(), readings: ['plin', 'gol'] });
		}

		// 5. grinzile: pe partea liberă a tijelor (nodurile de după ultimul cap, spre capătul liber)
		const freeAt = new Map(); // nod → tijele care îl au pe partea liberă
		for (const st of stems) {
			if (st.free === null) continue;
			const n = st.s.nodes;
			for (let i = 0; i < n.length; i++) if (st.free === 1 ? i > st.iHi : i < st.iLo) { if (!freeAt.has(n[i])) freeAt.set(n[i], []); if (freeAt.get(n[i]).indexOf(st.id) < 0) freeAt.get(n[i]).push(st.id); }
		}
		// (bucățile: trăsături fără regiuni, nu de portativ, nu tije; nodurile lor de pe partea liberă a tijelor și toate
		//  nodurile lor — o muchie de portativ CONȚINUTĂ și în banda primitivei care deține bucata e cerneala comună a grinzii cu
		//  linia: grinda care taie linia sub un unghi mic trece pe ea, iar capetele muchiei sunt ale grinzii)
		const pieces = [], allPieces = [];
		for (const b of strokes) {
			if (isStaff(b.id) || stemOf.has(b.id) || contactsOf(b).length) continue;
			const ids = new Set(); for (const e of b.edges) { const id = (edges[e].lineIds || [])[0]; if (id !== undefined && !rowOf.has(id)) ids.add(id); }
			const ns = new Set(b.nodes);
			for (const n of b.nodes) for (const z of strokesAt[n]) if (isStaff(z)) for (const e of strokes[z].edges) {
				const E = edges[e]; if (E.a !== n && E.b !== n) continue;
				if ([...ids].some((id) => lineById.has(id) && E.points.every(([x, y]) => inBand(lineById.get(id), x, y)))) { ns.add(E.a); ns.add(E.b); }
			}
			allPieces.push({ stroke: b.id, nodes: ns });
		}
		// (bucăți legate prin noduri comune — cu muchiile comune cu linia — formează o grindă; contează cele care ating
		//  partea liberă a unei tije)
		const ppar = allPieces.map((p, i) => i), pr = (i) => { while (ppar[i] !== i) { ppar[i] = ppar[ppar[i]]; i = ppar[i]; } return i; };
		const firstAt = new Map();
		allPieces.forEach((p, i) => p.nodes.forEach((n) => { if (firstAt.has(n)) ppar[pr(i)] = pr(firstAt.get(n)); else firstAt.set(n, i); }));
		const chains = new Map(); allPieces.forEach((p, i) => { const r = pr(i); if (!chains.has(r)) chains.set(r, []); chains.get(r).push(p); });
		for (const ps of chains.values()) {
			const at = []; for (const p of ps) for (const n of p.nodes) if (freeAt.has(n) && at.indexOf(n) < 0) at.push(n);
			if (at.length) pieces.push({ stroke: ps[0].stroke, strokes: ps.map((p) => p.stroke), at });
		}
		// (bucățile care se întâlnesc într-un nod de pe partea liberă a unei tije sunt aceeași grindă)
		const bpar = pieces.map((p, i) => i), br = (i) => { while (bpar[i] !== i) { bpar[i] = bpar[bpar[i]]; i = bpar[i]; } return i; };
		const byNode = new Map();
		pieces.forEach((p, i) => p.at.forEach((n) => { if (byNode.has(n)) bpar[br(i)] = br(byNode.get(n)); else byNode.set(n, i); }));
		const bgroups = new Map(); pieces.forEach((p, i) => { const r = br(i); if (!bgroups.has(r)) bgroups.set(r, []); bgroups.get(r).push(p); });
		const beams = [];
		for (const ps of bgroups.values()) {
			const sts = new Set(), nodesAt = new Map(); // tija → nodurile ei atinse de grindă
			for (const p of ps) for (const n of p.at) for (const k of freeAt.get(n)) { sts.add(k); if (!nodesAt.has(k)) nodesAt.set(k, new Set()); nodesAt.get(k).add(n); }
			if (sts.size < 2) continue; // o bucată prinsă de o singură tijă: steag sau grindă fracționară (LEGACY)
			const B = { id: beams.length, strokes: [...new Set(ps.flatMap((p) => p.strokes))], stems: [...sts].sort((a, b) => a - b), at: nodesAt };
			beams.push(B);
			for (const k of B.stems) stems[k].beams.push(B.id);
		}
		for (const st of stems) st.beamCount = st.beams.length;

		// 6. P2b: capetele libere a două tije pe aceeași trăsătură de portativ, care trece de amândouă
		const onRow = new Map(); // trăsătura de portativ → tijele cu capătul liber pe ea
		for (const st of stems) {
			if (st.free === null) continue;
			const F = st.s.ends[st.free];
			for (const z of strokesAt[F]) {
				if (!isStaff(z) || strokes[z].closed || strokes[z].ends.indexOf(F) >= 0) continue;
				if (!onRow.has(z)) onRow.set(z, []); onRow.get(z).push(st.id);
			}
		}
		for (const [z, ids] of onRow) {
			if (ids.length < 2) continue;
			signals.push({ kind: 'grindă-ambiguă', stems: ids.slice(), stroke: z, readings: ['grindă pe linie', 'fără grindă'] });
			for (const k of ids) { const st = stems[k]; if (!st.alternatives.some((a) => a.beamCount === st.beamCount + 1)) st.alternatives.push({ beamCount: st.beamCount + 1, source: 'grindă pe linie' }); }
		}

		// 7. barele de măsură
		const beamStroke = new Set(); beams.forEach((B) => B.strokes.forEach((z) => beamStroke.add(z)));
		const bars = [];
		for (const s of strokes) {
			if (isStaff(s.id) || stemOf.has(s.id) || beamStroke.has(s.id) || s.closed || contactsOf(s).length) continue;
			const seq = new Map(); // portativ → rândurile atinse, în ordinea de pe trăsătură
			for (const n of s.nodes) for (const z of strokesAt[n]) {
				const R = rowOfStroke[z]; if (!R) continue;
				if (!seq.has(R.staff)) seq.set(R.staff, []);
				const q = seq.get(R.staff); if (q[q.length - 1] !== R.row) q.push(R.row);
			}
			const staves = [];
			for (const [k, q] of seq) {
				if (new Set(q).size < 5) continue;
				let up = true, down = true; for (let i = 1; i < q.length; i++) { if (q[i] < q[i - 1]) up = false; if (q[i] > q[i - 1]) down = false; }
				if (up || down) staves.push(k);
			}
			if (staves.length) bars.push({ id: bars.length, stroke: s.id, staves });
		}
		return { rowOf, rowOfStroke, regions, stems, beams, bars, signals };
	}

	// ------------------------------------------------------------------
	// INDEXUL TOPOLOGIC (Pasul 2.0): res.graph (Stratul 1) citit ca trăsături și atingeri — nicio măsură, nicio muzică.
	//   • trăsătura = drumul maxim de muchii care trece printr-un nod doar pe o pereche `through` (aceeași primitivă de
	//     ambele părți) sau printr-un nod de grad 2 care nu e colț; peste o masă, pe o pereche `through` a masei. Se
	//     oprește la un capăt liber, la un colț (două primitive diferite se întâlnesc: L) și la orice nod fără pereche;
	//   • pasul trăsăturii: șirul nod – muchie – nod …, cu masa traversată între nodul de intrare și cel de ieșire;
	//   • atingerea: la fiecare nod al trăsăturii, muchiile celorlalte trăsături care pleacă din el și masele lui.
	// Nimic nu depinde de coordonate, unghiuri, lungimi sau grosimi: doar de incidențele declarate de Stratul 1.
	// ------------------------------------------------------------------
	function strokeIndex(g) {
		if (!g || !Array.isArray(g.nodes) || !Array.isArray(g.edges)) return null;
		const nodes = g.nodes, edges = g.edges, masses = g.masses || [];
		const inc = nodes.map(() => []); // capetele de muchii din fiecare nod (o buclă contează de două ori)
		edges.forEach((e) => { inc[e.a].push(e.id); inc[e.b].push(e.id); });
		const partnerAt = (pairs, k) => { for (const [a, b] of pairs) { if (a === k) return b; if (b === k) return a; } return null; };
		const other = (e, n) => (edges[e].a === n ? edges[e].b : edges[e].a);
		// a doua trecere a unei încrucișări X: într-un nod cu 4 muchii, cu o singură pereche declarată, celelalte două
		// muchii alternează cu ea în ordinea ciclică din jurul nodului și sunt revendicate amândouă de aceeași primitivă
		// (alta decât primitiva perechii) ⇒ sunt cealaltă trăsătură care trece — Stratul 1 nu le-a împerecheat doar pentru că
		// primitiva s-a rupt chiar acolo. Unghiurile dau doar ORDINEA ciclică.
		const cross = nodes.map((v) => {
			const es = inc[v.id];
			if (es.length !== 4 || (v.through || []).length !== 1 || new Set(es).size !== 4) return [];
			const [p, q] = v.through[0], rest = es.filter((e) => e !== p && e !== q);
			if (rest.length !== 2) return [];
			// (și aceeași primitivă revendică ambele muchii — urma trăsăturii rupte; perechea declarată e cealaltă trecere)
			const own = new Set([(edges[p].lineIds || [])[0], (edges[q].lineIds || [])[0]]);
			if (!(edges[rest[0]].lineIds || []).some((id) => !own.has(id) && (edges[rest[1]].lineIds || []).indexOf(id) >= 0)) return [];
			const ang = (e) => { const E = edges[e], pts = E.a === v.id ? E.points : E.points.slice().reverse(), t = pts[Math.min(pts.length - 1, 2)] || [v.x, v.y]; return Math.atan2(t[1] - v.y, t[0] - v.x); };
			const ord = es.slice().sort((a, b) => ang(a) - ang(b)), ip = ord.indexOf(p), iq = ord.indexOf(q);
			return (ip - iq + 4) % 4 === 2 ? [rest] : [];
		});
		// pasul următor din nodul n, venind pe muchia k: { e, from } (muchia și nodul din care pleacă) sau null
		const next = (k, n) => {
			const v = nodes[n];
			if (edges[k].a === edges[k].b) return null;
			const p = partnerAt(v.through, k); if (p !== null) return { e: p, from: n };
			const c = partnerAt(cross[n], k); if (c !== null) return { e: c, from: n };
			// (peste o masă: perechea ei spune că aceeași primitivă intră și iese — și când intrarea e un colț)
			for (const mi of v.masses) {
				const f = partnerAt((masses[mi] || { through: [] }).through, k); if (f === null) continue;
				const fe = edges[f], from = nodes[fe.a].masses.indexOf(mi) >= 0 ? fe.a : fe.b;
				return { e: f, from, mass: mi };
			}
			if (v.kind === 'corner') return null;
			if (v.degree === 2) { const q = inc[n].find((e) => e !== k); if (q !== undefined) return { e: q, from: n }; }
			return null;
		};
		const strokeOf = new Int32Array(edges.length).fill(-1), strokes = [];
		for (const e0 of edges) {
			if (strokeOf[e0.id] >= 0) continue;
			// pașii în ordine: { edge, a, b } = muchia parcursă de la nodul a la nodul b; `massBefore` = masa traversată
			// între pasul precedent și acesta (intrare în nodul b al pasului precedent, ieșire din nodul a al acestuia)
			const id = strokes.length, seq = [{ edge: e0.id, a: e0.a, b: e0.b, massBefore: null }];
			strokeOf[e0.id] = id;
			let closed = false;
			// spre capătul b (pașii se pun la sfârșit), apoi spre capătul a (pașii se pun în față, întorși)
			for (const dir of [1, -1]) {
				let k = e0.id, n = dir > 0 ? e0.b : e0.a;
				for (;;) {
					const s = next(k, n); if (!s) break;
					// (închisă doar când drumul revine pe muchia de pornire; o pereche a unei mase care întoarce drumul pe o
					//  muchie deja parcursă — ambele muchii ale perechii stau pe aceeași masă — e doar capătul trăsăturii)
					if (strokeOf[s.e] === id) { if (s.e === e0.id && dir > 0) closed = true; break; }
					if (strokeOf[s.e] >= 0) break; // (perechile sunt simetrice: nu se întâmplă)
					strokeOf[s.e] = id;
					const to = other(s.e, s.from), m = s.mass === undefined ? null : s.mass;
					if (dir > 0) seq.push({ edge: s.e, a: s.from, b: to, massBefore: m });
					else { seq[0].massBefore = m; seq.unshift({ edge: s.e, a: to, b: s.from, massBefore: null }); }
					k = s.e; n = to;
				}
				if (closed) break;
			}
			// nodurile în ordine și masele traversate (între două muchii consecutive)
			const nodeSeq = [seq[0].a], via = [];
			seq.forEach((st, i) => {
				if (i > 0) {
					const prev = seq[i - 1];
					if (st.massBefore !== null) via.push({ at: i, mass: st.massBefore, enter: prev.b, exit: st.a });
					if (prev.b !== st.a) nodeSeq.push(st.a);
				}
				nodeSeq.push(st.b);
			});
			strokes.push({ id, edges: seq.map((st) => st.edge), nodes: nodeSeq, via, closed, ends: closed ? [] : [nodeSeq[0], nodeSeq[nodeSeq.length - 1]] });
		}
		// atingerile: în fiecare nod, trăsăturile care se întâlnesc acolo (fiecare o dată) și masele
		const strokesAt = nodes.map((v) => [...new Set(inc[v.id].map((e) => strokeOf[e]))]);
		return { nodes, edges, masses, faces: g.faces || [], inc, strokes, strokeOf, strokesAt };
	}

	// proiecția unui punct în coordonatele de portativ, dintr-un graf deja construit (fără liniile originale)
	function project(graph, x, y, staffId) {
		if (!graph || !graph.staves || !graph.staves.length) return null;
		const St = graph.staves.map((s) => ({ S: s.S, U0: s.U0, U1: s.U1, rows: s.rows }));
		return makeProjector({ d: graph.frame.d0, n: graph.frame.n0, sign: graph.frame.sign }, St)(x, y, staffId);
	}

	return { LEGACY, build, project, strokeIndex, staffCore, noteCore, shapeOf, axial, angDiff, endsOf, median };
}

if (typeof self !== 'undefined') self.RelationsFactory = RelationsFactory;
if (typeof module !== 'undefined' && module.exports) module.exports = RelationsFactory;
