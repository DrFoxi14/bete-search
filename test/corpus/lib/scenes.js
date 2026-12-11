/* Scenele suitei PEN TEST (test/pentest.js): măsuri mici de 4/4 „desenate în grabă cu pixul”, fiecare cu ADEVĂRUL ei
   topologic, declarat la construcție (nu dedus din imagine):
     • simboluri cu cerneală proprie (PenCanvas): linii de portativ L0…L4 (de sus în jos), bare B0, B1, capete C<n>,
       tije T<n>, grinzi G<n>; fiecare simbol are masca lui exactă (supra-eșantionată);
     • capete: plin / gol, închis / deschis, numărul de găuri al cernelii proprii, poziția față de liniile REALE
       (pos în pași de S de la linia din mijloc, în jos: întreg = pe linie, jumătate = în spațiu), durata în pătrimi;
     • tije: capul, sensul (sus / jos), grinzile; grinzi: tijele pe care le leagă;
     • atingerile declarate între simbolurile care nu sunt linii de portativ (tijă–cap, tijă–grindă) — Stratul 0 verifică
       pe cerneala exactă că sunt exact acestea.
   Toate mărimile sunt în S (pasul portativului, ales din seed în [9, 13] px) și w (mina pixului, 0.10–0.14 S).
   Parametrii de deformare sunt fixați aici, înainte de rulare, și nu se ajustează după rezultat.
   Determinism: fiecare scenă are PRNG-ul ei, seed = hash(VERSION | id) — o scenă nouă nu le schimbă pe celelalte. */
'use strict';
const { PenCanvas, makeRng, hashSeed, handPath, pressure } = require('./synth.js');

const VERSION = 'pentest-v1';
const DEG = Math.PI / 180;

// puncte pe o elipsă (centru, semiaxe, unghi), între parametrii f0 și f1, cu pasul ~0.4 px
function ellPts(cx, cy, a, b, ang, f0 = 0, f1 = 2 * Math.PI) {
	const n = Math.max(16, Math.ceil(Math.abs(f1 - f0) * Math.max(a, b) / 0.4)), out = [], c = Math.cos(ang), s = Math.sin(ang);
	for (let i = 0; i <= n; i++) {
		const f = f0 + (f1 - f0) * i / n, u = a * Math.cos(f), v = b * Math.sin(f);
		out.push([cx + u * c - v * s, cy + u * s + v * c]);
	}
	return out;
}
const inEll = (cx, cy, a, b, ang) => (x, y) => {
	const c = Math.cos(ang), s = Math.sin(ang), u = (x - cx) * c + (y - cy) * s, v = -(x - cx) * s + (y - cy) * c;
	return (u / a) ** 2 + (v / b) ** 2 <= 1;
};

class Score {
	constructor(id, cfg) {
		const r = makeRng(VERSION, id), S = r.range(9, 13);
		this.id = id; this.r = r; this.S = S; this.style = cfg.style;
		this.w = cfg.style === 'tipar' ? null : S * r.range(0.10, 0.14);
		this.X0 = 2.5 * S + r(); this.X1 = this.X0 + cfg.L * S;
		this.ymid = 5.5 * S + r();
		this.cv = new PenCanvas(Math.ceil(this.X1 + 2.5 * S), Math.ceil(11 * S));
		this.paths = [];
		this.handStrokes = cfg.staff === 'mână';
		this.truth = { id, S, w: this.w, style: cfg.style, symbols: [], staff: [], bars: [], heads: [], stems: [], beams: [], touches: [], ambiguous: [], ambiguousHeads: [] };
	}
	// grosimile: tipografice (martorul) sau o singură mină pentru tot (Single-Pen)
	widths() {
		const S = this.S;
		return this.style === 'tipar' ? { staff: 0.11 * S, stem: 0.12 * S, beam: 0.46 * S, bar: 0.16 * S } : { staff: this.w, stem: this.w, beam: this.w, bar: this.w };
	}
	add(sym, list) { this.truth.symbols.push(sym); if (list) list.push(sym); return sym; }
	ux(u) { return this.X0 + u * this.S; }
	// y-ul liniei k (0 = sus) la abscisa x, pe axa ei reală (interpolare pe axa desenată)
	lineY(k, x) {
		const p = this.paths[k];
		let lo = 0, hi = p.length - 1;
		if (x <= p[0][0]) return p[0][1];
		if (x >= p[hi][0]) return p[hi][1];
		while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p[m][0] <= x) lo = m; else hi = m; }
		const t = (x - p[lo][0]) / (p[hi][0] - p[lo][0]);
		return p[lo][1] + t * (p[hi][1] - p[lo][1]);
	}
	// poziția pos (pe linie / în spațiu) față de liniile REALE, la abscisa x; în afara portativului, din linia de margine
	posY(pos, x) {
		if (pos < -2) return this.lineY(0, x) - (-2 - pos) * this.S;
		if (pos > 2) return this.lineY(4, x) + (pos - 2) * this.S;
		if (Number.isInteger(pos)) return this.lineY(pos + 2, x);
		return (this.lineY(pos + 1.5, x) + this.lineY(pos + 2.5, x)) / 2;
	}

	// portativ drept, cinci linii paralele și echidistante
	staffStraight() {
		const S = this.S, wd = this.widths().staff;
		for (let k = 0; k < 5; k++) {
			const y = this.ymid + (k - 2) * S, path = handPath(this.r, [this.X0, y], [this.X1, y]);
			this.cv.as('L' + k).pen(path, wd);
			this.paths.push(path);
			this.add({ tag: 'L' + k, kind: 'linie', k, path }, this.truth.staff);
		}
	}
	// portativ tras de mână: o linie „scăpată” la 4.3–6° față de celelalte (exterioară sau interioară), pași inegali
	// (cei doi de lângă linia scăpată +30–35%, unul −30–35%, restul ±15% din S), arc comun 0.15–0.3 S (±30% de la o linie
	// la alta), tremur 0.04 S, apăsare 0.7–1.3 w
	staffHand(rogue) {
		const S = this.S, r = this.r, w = this.w;
		const kr = rogue === 'exterior' ? r.pick([0, 4]) : r.pick([1, 2, 3]);
		const g = [0, 0, 0, 0], adj = [kr - 1, kr].filter((i) => i >= 0 && i <= 3);
		for (const i of adj) g[i] = r.range(0.30, 0.35);
		const rest = [0, 1, 2, 3].filter((i) => adj.indexOf(i) < 0), narrow = r.pick(rest);
		g[narrow] = -r.range(0.30, 0.35);
		for (const i of rest) if (i !== narrow) g[i] = r.range(-0.15, 0.15);
		const yc = [];
		yc[2] = this.ymid; yc[1] = yc[2] - (1 + g[1]) * S; yc[0] = yc[1] - (1 + g[0]) * S; yc[3] = yc[2] + (1 + g[2]) * S; yc[4] = yc[3] + (1 + g[3]) * S;
		const th0 = r.range(-1, 1) * DEG, B = r.sign() * r.range(0.15, 0.3) * S, xc = (this.X0 + this.X1) / 2, dev = r.sign() * r.range(4.3, 6) * DEG;
		this.truth.staffHand = { rogue: kr, gaps: g.map((v) => +(1 + v).toFixed(3)), rogueDeg: +(dev / DEG).toFixed(2) };
		for (let k = 0; k < 5; k++) {
			const t = Math.tan(th0 + (k === kr ? dev : r.range(-0.3, 0.3) * DEG));
			const path = handPath(r, [this.X0, yc[k] - (xc - this.X0) * t], [this.X1, yc[k] + (this.X1 - xc) * t], { bow: B * (1 + r.range(-0.3, 0.3)), wobble: 0.04 * S });
			this.cv.as('L' + k).pen(path, pressure(r, path.length, w, 0.7, 1.3));
			this.paths.push(path);
			this.add({ tag: 'L' + k, kind: 'linie', k, path }, this.truth.staff);
		}
	}
	// bară de măsură: de la linia de sus la linia de jos, la abscisa u (în S de la începutul portativului)
	bar(tag, u) {
		const x = this.ux(u), r = this.r, S = this.S;
		const path = handPath(r, [x, this.lineY(0, x)], [x, this.lineY(4, x)], this.handStrokes ? { wobble: 0.04 * S } : {});
		this.cv.as(tag).pen(path, this.handStrokes ? pressure(r, path.length, this.w, 0.7, 1.3) : this.widths().bar);
		this.add({ tag, kind: 'bară', path }, this.truth.bars);
	}
	// cap de notă. kind: 'plin' | 'gravat' (gol, gaura obișnuită) | 'mică' | 'descentrată' (găuri de 15–25% / 25–35% din
	// aria capului, a doua deplasată spre perete: rămâne 30–45% din el) | 'inel' (gol, tras cu pixul, închis) |
	// 'deschis' (inel lăsat deschis nt.gap px, pe partea opusă tijei ± 25°)
	head(nt, kind, side) {
		const S = this.S, r = this.r, x = this.ux(nt.u), y = this.posY(nt.pos, x), tag = 'C' + nt.n, hand = this.style !== 'tipar';
		const th = (-20 + (hand ? r.range(-5, 5) : 0)) * DEG, sc = hand ? r.range(0.95, 1.05) : 1;
		let H;
		this.cv.as(tag);
		if (kind === 'plin' || kind === 'gravat' || kind === 'mică' || kind === 'descentrată') {
			const a = (hand ? 0.6 : 0.62) * S * sc, b = (hand ? 0.42 : 0.44) * S * sc;
			let hole = null;
			if (kind === 'gravat') hole = { cx: x, cy: y, a: 0.46 * S * sc, b: 0.23 * S * sc, ang: -35 * DEG };
			else if (kind !== 'plin') {
				const f = kind === 'mică' ? r.range(0.15, 0.25) : r.range(0.25, 0.35), k = 1.3;
				hole = { cx: x, cy: y, a: a * Math.sqrt(f) * k, b: b * Math.sqrt(f) / k, ang: th + r.range(-15, 15) * DEG };
				if (kind === 'descentrată') {
					// deplasarea maximă spre ψ la care gaura rămâne în întregime în cap (bisecție pe tot conturul ei), apoi
					// 55–70% din ea: peretele dinspre ψ se subțiază, gaura rămâne închisă
					const psi = 2 * Math.PI * r(), outer = inEll(x, y, a, b, th);
					const fits = (d) => ellPts(x + d * Math.cos(psi), y + d * Math.sin(psi), hole.a, hole.b, hole.ang).every(([px, py]) => outer(px, py));
					let lo = 0, hi = a;
					for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (fits(m)) lo = m; else hi = m; }
					const d = r.range(0.55, 0.7) * lo;
					hole.cx += d * Math.cos(psi); hole.cy += d * Math.sin(psi);
				}
			}
			this.cv.ellipse(x, y, a, b, th, hole);
			H = { contour: ellPts(x, y, a, b, th), region: inEll(x, y, a, b, th), solid: true, height: 2 * b, R: Math.max(a, b), fill: kind === 'plin' ? 'plin' : 'gol', closed: true, holes: kind === 'plin' ? 0 : 1, gap: null };
		} else {
			const w = this.w, a = 0.55 * S * sc, b = 0.36 * S * sc, open = kind === 'deschis';
			let f0 = 0, f1 = 2 * Math.PI;
			if (open) {
				const P = (f) => [a * Math.cos(f) * Math.cos(th) - b * Math.sin(f) * Math.sin(th), a * Math.cos(f) * Math.sin(th) + b * Math.sin(f) * Math.cos(th)];
				const fr = Math.atan2(-b * Math.sin(th), a * Math.cos(th)); // parametrul punctului cel mai din dreapta
				const fg = (side === 'dreapta' ? fr + Math.PI : fr) + r.range(-25, 25) * DEG;
				const chord = (D) => { const p = P(fg - D / 2), q = P(fg + D / 2); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
				let lo = 0, hi = Math.PI; // golul alb dintre capetele rotunde = nt.gap ⇒ distanța dintre axe = nt.gap + w
				for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (chord(m) < nt.gap + w) lo = m; else hi = m; }
				f0 = fg + hi / 2; f1 = fg + 2 * Math.PI - hi / 2;
			}
			const path = ellPts(x, y, a, b, th, f0, f1);
			this.cv.pen(path, w);
			H = { contour: path, region: inEll(x, y, a + w / 2, b + w / 2, th), solid: false, height: 2 * b, R: Math.max(a, b) + w / 2, fill: 'gol', closed: !open, holes: open ? 0 : 1, gap: open ? nt.gap : null };
		}
		Object.assign(H, { tag, kind: 'cap', n: nt.n, style: kind, cx: x, cy: y, pos: nt.pos, stem: null });
		return this.add(H, this.truth.heads);
	}
	// tijă: pornește din partea `side` a capului (punctul extrem; în capul plin, cu w/2 înăuntru) în sensul dir.
	// Capătul liber se fixează ca POZIȚIE față de liniile reale (niciodată la întâmplare pe marginea unei linii):
	// tija normală: pos ∓ 3.5 (dincolo de linia de margine cu ≥ 0.5 S); scurtă (o.short): mijlocul spațiului cel mai
	// apropiat de pos ∓ 1.75 (1.5–2 S de cap); o.endAt(x) → y impune capătul (P2).
	// o: tilt [lo, hi]° (semn aleator) față de normala portativului, bow (S), wobble (S), press [lo, hi],
	// overshoot [lo, hi] (× înălțimea capului: tija iese pe partea cealaltă a capului)
	stem(n, H, dir, side, o = {}) {
		const S = this.S, r = this.r, wd = this.widths().stem, tag = 'T' + n, up = dir === 'sus';
		let ext = H.contour[0];
		for (const p of H.contour) if (side === 'dreapta' ? p[0] > ext[0] : p[0] < ext[0]) ext = p;
		let a = ext;
		if (H.solid) { const dx = H.cx - ext[0], dy = H.cy - ext[1], L = Math.hypot(dx, dy) || 1; a = [ext[0] + dx / L * wd / 2, ext[1] + dy / L * wd / 2]; }
		const tau = (o.tilt ? r.sign() * r.range(o.tilt[0], o.tilt[1]) : 0) * DEG;
		const d = up ? [Math.sin(tau), -Math.cos(tau)] : [Math.sin(tau), Math.cos(tau)];
		let endPos = H.pos + (up ? -3.5 : 3.5);
		if (o.short) { const t = H.pos + (up ? -1.75 : 1.75); endPos = Math.floor(t) + 0.5; if (Math.abs(endPos - H.pos) < 1.5) endPos += up ? -1 : 1; }
		const endY = o.endAt ? o.endAt(a[0]) : this.posY(endPos, a[0]), len = (endY - a[1]) / d[1];
		const end = [a[0] + d[0] * len, a[1] + d[1] * len];
		let start = a;
		if (o.overshoot) {
			let behind = 0;
			for (const p of H.contour) behind = Math.max(behind, -((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]));
			const k = behind + r.range(o.overshoot[0], o.overshoot[1]) * H.height;
			start = [a[0] - d[0] * k, a[1] - d[1] * k];
		}
		const path = handPath(r, start, end, { bow: o.bow ? r.sign() * r.range(0, o.bow) * S : 0, wobble: (o.wobble || 0) * S });
		this.cv.as(tag).pen(path, o.press ? pressure(r, path.length, wd, o.press[0], o.press[1]) : wd);
		const st = this.add({ tag, kind: 'tijă', n, path, head: H.tag, dir, side, end, tiltDeg: +(tau / DEG).toFixed(1), beams: [], beamCount: 0 }, this.truth.stems);
		H.stem = tag;
		this.truth.touches.push([tag, H.tag]);
		return st;
	}
	// grindă între capetele libere ale tijelor. Tipar: bară groasă lipită de capetele tijelor, spre capete. Pix: o trăsătură
	// de mină w de la capăt la capăt (o: bow, wobble, press). onLine: k ⇒ grinda ESTE porțiunea liniei k dintre tije
	// (simbol virtual: nicio cerneală nouă — ambiguitatea fizică a Single-Pen)
	beam(tag, stems, o = {}) {
		const S = this.S, r = this.r, wd = this.widths().beam, e1 = stems[0].end, e2 = stems[stems.length - 1].end;
		let path, ws, virtual = false;
		if (this.style === 'tipar') {
			// (axa grinzii la 0.4 din grosime spre capete: capetele tijelor intră în grindă, nu stau pe marginea ei)
			const sg = stems[0].dir === 'sus' ? 1 : -1, ext = 0.05 * S, off = 0.4 * wd, L = Math.hypot(e2[0] - e1[0], e2[1] - e1[1]), ux = (e2[0] - e1[0]) / L, uy = (e2[1] - e1[1]) / L;
			path = handPath(r, [e1[0] - ux * ext, e1[1] + sg * off - uy * ext], [e2[0] + ux * ext, e2[1] + sg * off + uy * ext]);
			ws = wd;
		} else if (o.onLine !== undefined) {
			const xa = Math.min(e1[0], e2[0]), xb = Math.max(e1[0], e2[0]);
			path = [[xa, this.lineY(o.onLine, xa)], ...this.paths[o.onLine].filter((p) => p[0] > xa && p[0] < xb), [xb, this.lineY(o.onLine, xb)]];
			ws = this.widths().staff; virtual = true;
		} else {
			path = handPath(r, e1, e2, { bow: o.bow ? r.sign() * r.range(0, o.bow) * S : 0, wobble: (o.wobble || 0) * S });
			ws = o.press ? pressure(r, path.length, wd, o.press[0], o.press[1]) : wd;
		}
		this.cv.as(tag, virtual).pen(path, ws);
		const B = this.add({ tag, kind: 'grindă', path, virtual, stems: stems.map((s) => s.tag) }, this.truth.beams);
		for (const s of stems) { s.beams.push(tag); s.beamCount++; this.truth.touches.push([tag, s.tag]); }
		return B;
	}
	// ACORD (P8, C1 — etapa S1-B, D11): capetele unei note pe o singură tijă dreaptă, desenate dintr-o singură mișcare (același
	// unghi și aceeași scară). nt.chord = pozițiile capetelor; nt.shape === 'ciupit' = martorul: UN cap (nt.pos) cu talie,
	// doi lobi (două elipse) lipiți de-a lungul portativului. kind: 'plin' | 'gravat' (tipar, gol) | 'inel' (pix, gol).
	//   • terța (aceeași parte a tijei, la 1 S): capetele se măresc (k) până se ating — norma Minkowski a decalajului dintre
	//     două elipse la fel = TOUCH (< 2: suprapuse; 2 = tangente); inelele: axele lor la 0.4 w (cerneala lipită, fără
	//     hârtie închisă între ele);
	//   • secunda (½ S): capul de sus (tija în sus) / de jos (tija în jos) trece pe partea cealaltă a tijei, cu punctul de
	//     atașare pe axa ei; dacă nu atinge celălalt cap, se apropie de el până la norma TOUCH;
	//   • martorul ciupit: lobii la norma 1.95 unul de altul (o crestătură de-a lungul portativului), centrul pe pos.
	// Atingerile cap–cap se declară din geometria exactă (elipse identice: norma decalajului < 2), cu o margine față de
	// tangență (altfel scena e respinsă: o atingere la limită nu e o topologie declarată); S0 le verifică pe cerneală.
	// nt.amb = ambiguitatea fizică declarată (Single-Pen): doi lobi pe părțile opuse ale unui rând — acord în spații sau un
	// cap pe rând — se deosebesc doar prin mărime; cerneala nu alege.
	chord(nt, kind) {
		const S = this.S, r = this.r, hand = this.style !== 'tipar', up = nt.dir === 'sus', wd = this.widths().stem, pw = this.w;
		const th = (-20 + (hand ? r.range(-5, 5) : 0)) * DEG, sc = hand ? r.range(0.95, 1.05) : 1, c = Math.cos(th), s = Math.sin(th);
		const ring = kind === 'inel', pinched = nt.shape === 'ciupit', TOUCH = hand ? 1.8 : 1.9;
		let A, B;
		// (martorul ciupit: doi lobi cu forma unui cap, la nt.size (0.6) din mărimea lui, abia suprapuși (norma 1.95) — o
		// terță micșorată, cât un singur cap; diferă de terța în spații DOAR prin mărime. Crestătura e adâncă: la mărimea
		// asta, rândul și peana, de grosime absolută, ar umple o talie mai largă și cerneala n-ar mai avea doi lobi; pe
		// linie, lobii au mărimea unui cap (1), altfel rândul umple și crestătura adâncă)
		const lk = nt.size || 0.6;
		if (ring) { A = 0.55 * S * sc; B = 0.36 * S * sc; } else if (pinched) { A = lk * 0.6 * S * sc; B = lk * 0.42 * S * sc; } else { A = (hand ? 0.6 : 0.62) * S * sc; B = (hand ? 0.42 : 0.44) * S * sc; }
		const mnorm = (dx, dy, a, b) => Math.hypot((dx * c + dy * s) / a, (-dx * s + dy * c) / b);
		const poss = pinched ? [nt.pos] : nt.chord.slice().sort((p, q) => p - q); // de sus în jos
		// părțile: tija în sus — de jos în sus, normal = stânga; tija în jos — de sus în jos, normal = dreapta
		const order = up ? poss.map((_, i) => poss.length - 1 - i) : poss.map((_, i) => i), wrong = new Array(poss.length).fill(false);
		for (let j = 1; j < order.length; j++) { const i = order[j], p = order[j - 1]; wrong[i] = Math.abs(poss[i] - poss[p]) === 0.5 && !wrong[p]; }
		// scara k: terțele (aceeași parte, la 1 S) se ating
		let k = 1;
		const thirds = poss.some((p, i) => poss.some((q, j) => j > i && q - p === 1 && wrong[i] === wrong[j]));
		if (thirds && !ring) k = Math.max(1, mnorm(0, S, A, B) / TOUCH);
		const ellAt = (cx, cy, a, b) => ellPts(cx, cy, a, b, th);
		const minDist = (P, Q) => { let d = Infinity; for (const [x, y] of P) for (const [u, v] of Q) d = Math.min(d, Math.hypot(x - u, y - v)); return d; };
		if (thirds && ring) {
			let lo = 0.5, hi = 3;
			for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2; if (minDist(ellAt(0, 0, m * A, m * B), ellAt(0, S, m * A, m * B)) > 0.4 * pw) lo = m; else hi = m; }
			k = Math.max(1, hi);
		}
		const a = k * A, b = k * B;
		// forma capului centrată în (0, 0): conturul (axa inelului / marginea petei) și cerneala
		const lobeO = pinched ? 1.95 / mnorm(0, 2, a, b) : 0; // (decalajul lobilor: ±lobeO pe normala portativului)
		const inE = (x, y, cx, cy, aa, bb) => { const u = (x - cx) * c + (y - cy) * s, v = -(x - cx) * s + (y - cy) * c; return (u / aa) ** 2 + (v / bb) ** 2 <= 1; };
		const shape = (cx, cy) => {
			if (ring) return { contour: ellAt(cx, cy, a, b), region: inEll(cx, cy, a + pw / 2, b + pw / 2, th), solid: false, R: Math.max(a, b) + pw / 2 };
			if (pinched) {
				const L1 = ellAt(cx, cy - lobeO, a, b), L2 = ellAt(cx, cy + lobeO, a, b);
				const o1 = L1.filter(([x, y]) => !inE(x, y, cx, cy + lobeO, a, b)), o2 = L2.filter(([x, y]) => !inE(x, y, cx, cy - lobeO, a, b));
				// (lobii, pentru tijă: de sus și de jos, fiecare cu partea lui de contur și centrul lui)
				const lobes = [{ contour: o1, cx, cy: cy - lobeO }, { contour: o2, cx, cy: cy + lobeO }];
				return { contour: [...o1, ...o2], lobes, region: (x, y) => inE(x, y, cx, cy - lobeO, a, b) || inE(x, y, cx, cy + lobeO, a, b), solid: true, R: lobeO + Math.max(a, b) };
			}
			return { contour: ellAt(cx, cy, a, b), region: inEll(cx, cy, a, b, th), solid: true, R: Math.max(a, b) };
		};
		// punctul de atașare al tijei pe o parte a formei: extremul conturului (pata: cu w/2 înăuntru, spre centru). Martorul
		// ciupit: extremul lobului dinspre capătul liber (tija în sus — lobul de sus, în jos — lobul de jos), ca la un cap
		// obișnuit: tija nu traversează rândul din talie lipită de cap
		const attach = (F, cx, cy, side) => {
			if (F.lobes) { const Lb = F.lobes[up ? 0 : 1]; F = { contour: Lb.contour, solid: true }; cx = Lb.cx; cy = Lb.cy; }
			let e = F.contour[0];
			for (const p of F.contour) if (side === 'dreapta' ? p[0] > e[0] : p[0] < e[0]) e = p;
			if (!F.solid) return e;
			const dx = cx - e[0], dy = cy - e[1], L = Math.hypot(dx, dy) || 1;
			return [e[0] + dx / L * wd / 2, e[1] + dy / L * wd / 2];
		};
		const x0 = this.ux(nt.u), side = up ? 'dreapta' : 'stânga';
		const root = up ? poss.length - 1 : 0, ry = this.posY(poss[root], x0), F0 = shape(x0, ry), at = attach(F0, x0, ry, side);
		const centers = poss.map((p) => [x0, this.posY(p, x0)]);
		for (let i = 0; i < poss.length; i++) {
			if (!wrong[i]) continue;
			// pe partea cealaltă: punctul de atașare opus pe axa tijei
			const G = shape(0, 0), e = attach(G, 0, 0, up ? 'stânga' : 'dreapta');
			let cx = at[0] - e[0];
			const nb = order[order.indexOf(i) - 1], dy = this.posY(poss[i], cx) - centers[nb][1];
			if (mnorm(cx - centers[nb][0], dy, a, b) > TOUCH) { // se apropie de vecin până la norma TOUCH
				let lo = 0, hi = Math.abs(cx - centers[nb][0]);
				for (let it = 0; it < 60; it++) { const m = (lo + hi) / 2; if (mnorm(m, dy, a, b) > TOUCH) hi = m; else lo = m; }
				cx = centers[nb][0] + Math.sign(cx - centers[nb][0]) * lo;
			}
			centers[i] = [cx, this.posY(poss[i], cx)];
		}
		// capetele
		const heads = poss.map((p, i) => {
			const tag = pinched ? 'C' + nt.n : `C${nt.n}${i + 1}`, [cx, cy] = centers[i], F = shape(cx, cy);
			this.cv.as(tag);
			if (ring) this.cv.pen(F.contour, pw);
			else if (pinched) this.cv.region(cx - F.R, cy - F.R, cx + F.R, cy + F.R, F.region);
			else this.cv.ellipse(cx, cy, a, b, th, kind === 'gravat' ? { cx, cy, a: 0.46 * S * sc * k, b: 0.23 * S * sc * k, ang: -35 * DEG } : null);
			const H = { contour: F.contour, region: F.region, solid: F.solid, height: 2 * (pinched ? lobeO + b : b), R: F.R, fill: kind === 'plin' ? 'plin' : 'gol', closed: true, holes: kind === 'plin' ? 0 : 1, gap: null };
			Object.assign(H, { tag, kind: 'cap', n: nt.n, style: pinched ? 'ciupit' : kind, cx, cy, pos: p, stem: null, chord: !pinched && poss.length > 1 });
			return this.add(H, this.truth.heads);
		});
		// atingerile cap–cap: elipse identice ⇒ se ating ⇔ norma decalajului < 2; inelele ⇔ axele la cel mult w
		for (let i = 0; i < heads.length; i++) for (let j = i + 1; j < heads.length; j++) {
			const P = heads[i], Q = heads[j];
			const m = ring ? minDist(P.contour, Q.contour) / pw : mnorm(Q.cx - P.cx, Q.cy - P.cy, a, b) / 2;
			if (m > 0.97 && m < 1.03) throw new Error(`${this.id}: ${P.tag}–${Q.tag} la limita atingerii (${m.toFixed(3)}): topologie nedeclarabilă`);
			if (m < 1) this.truth.touches.push([P.tag, Q.tag]);
		}
		// tija: dreaptă, din capul de la capătul opus celui liber, până la pos ∓ 3.5 față de capul cel mai depărtat
		const tag = 'T' + nt.n, endPos = up ? poss[0] - 3.5 : poss[poss.length - 1] + 3.5, end = [at[0], this.posY(endPos, at[0])];
		const path = handPath(r, at, end);
		this.cv.as(tag).pen(path, wd);
		const st = this.add({ tag, kind: 'tijă', n: nt.n, path, head: heads[root].tag, heads: heads.map((H) => H.tag), dir: nt.dir, side, end, tiltDeg: 0, beams: [], beamCount: 0 }, this.truth.stems);
		for (const H of heads) { H.stem = tag; this.truth.touches.push([tag, H.tag]); }
		if (nt.amb) {
			const row = pinched ? nt.pos + 2 : (poss[0] + poss[poss.length - 1]) / 2 + 2;
			if (!Number.isInteger(row)) throw new Error(`${this.id}: ambiguitatea cap-sau-acord cere un rând între lobi`);
			// pozițiile celor două citiri: acordul = lobii în cele două spații vecine rândului, un cap = pe rând
			const rp = row - 2;
			this.truth.ambiguousHeads.push({ heads: heads.map((H) => H.tag), stem: tag, row: 'L' + row, truth: pinched ? 'un cap' : 'acord', readings: ['acord', 'un cap pe L' + row], pos: { acord: [rp - 0.5, rp + 0.5], 'un cap': [rp] } });
		}
		return st;
	}
}

// ------------------------------------------------------------------ conținutul măsurilor
// baza: pătrime (spațiu, tija sus), doime (pe linie, tija jos), două optimi cu grindă (tijele sus, grinda deasupra
// portativului, la ≥ 0.5 S de linia de sus — coincidența cu o linie e doar treaba scenelor P2); bare la început și la
// sfârșit. 1 + 2 + ½ + ½ = 4 pătrimi.
const BASE = [
	{ n: 'q', u: 4.5, pos: 0.5, fill: 'plin', dir: 'sus', dur: 1 },
	{ n: 'h', u: 7.5, pos: -1, fill: 'gol', dir: 'jos', dur: 2 },
	{ n: 'e1', u: 10, pos: 1, fill: 'plin', dir: 'sus', dur: 0.5, beam: 'b' },
	{ n: 'e2', u: 12.5, pos: 0.5, fill: 'plin', dir: 'sus', dur: 0.5, beam: 'b' },
];
// două doimi (pentru capetele goale): 2 + 2 = 4 pătrimi
const HALVES = (p1, p2) => [
	{ n: 'h1', u: 5, pos: p1, fill: 'gol', dir: 'jos', dur: 2 },
	{ n: 'h2', u: 9.5, pos: p2, fill: 'gol', dir: 'sus', dur: 2 },
];
// totul odată: tija pătrimii pe partea greșită, doimea = inel deschis 2 px cu tijă scurtă, tija primei optimi trece prin cap
const P7NOTES = [
	{ n: 'q', u: 4.5, pos: -1, fill: 'plin', dir: 'jos', dur: 1, anti: true },
	{ n: 'h', u: 7.5, pos: 0.5, fill: 'gol', dir: 'sus', dur: 2, hollow: 'deschis', gap: 2, short: true },
	{ n: 'e1', u: 10, pos: 1, fill: 'plin', dir: 'sus', dur: 0.5, beam: 'b', overshoot: [0.3, 0.6] },
	{ n: 'e2', u: 12.5, pos: 0.5, fill: 'plin', dir: 'sus', dur: 0.5, beam: 'b' },
];
const HAND = { bow: 0.2, wobble: 0.05, press: [0.6, 1.5] };
const PIX = { style: 'pix', notes: BASE, bars: [0, 15.5], L: 15.5, hollow: 'inel' };
// acordurile (S1-B, D11): chord = pozițiile capetelor pe o singură tijă (pătrimi / doimi, fără grinzi), shape 'ciupit' = un
// singur cap cu doi lobi lipiți (martorii), amb = ambiguitatea fizică declarată (cap-sau-acord: un rând între lobi). Fiecare
// scenă: un acord cu tija în sus, unul cu tija în jos și (în afară de acordul gol) o doime simplă = 4 pătrimi. Doimea simplă
// și inelele acordului gol stau PE linii: un inel de pix într-un spațiu atinge ambele linii vecine — altă limită (în afara
// D11), pe care nicio scenă nu o cere încă.
const Q = (n, u, dir, x) => Object.assign({ n, u, dir, fill: 'plin', dur: 1 }, x);
const HALF = (u, pos, dir) => ({ n: 'h', u, pos, fill: 'gol', dir, dur: 2 });
const P8V = [
	{ tag: 'terță pe linii', notes: [Q('a', 4.5, 'sus', { chord: [1, 0] }), Q('b', 8, 'jos', { chord: [-2, -1] }), HALF(11.5, -1, 'jos')], bars: [0, 14], L: 14 },
	{ tag: 'terță în spații', notes: [Q('a', 4.5, 'sus', { chord: [1.5, 0.5], amb: true }), Q('b', 8, 'jos', { chord: [-1.5, -0.5], amb: true }), HALF(11.5, -1, 'jos')], bars: [0, 14], L: 14 },
	{ tag: 'secundă sus și jos', notes: [Q('a', 4.5, 'sus', { chord: [1, 0.5] }), Q('b', 8.5, 'jos', { chord: [-1, -0.5] }), HALF(12, 1, 'sus')], bars: [0, 14.5], L: 14.5 },
	{ tag: 'trison', notes: [Q('a', 4.5, 'sus', { chord: [1, 0, -1] }), Q('b', 8, 'jos', { chord: [-2, -1, 0] }), HALF(11.5, -1, 'jos')], bars: [0, 14], L: 14 },
	{ tag: 'acord gol', notes: [Q('a', 5, 'sus', { chord: [1, 0], fill: 'gol', dur: 2 }), Q('b', 10, 'jos', { chord: [-2, -1], fill: 'gol', dur: 2 })], bars: [0, 13], L: 13 },
	{ tag: 'cap ciupit în spațiu', notes: [Q('a', 4.5, 'sus', { shape: 'ciupit', pos: 0.5 }), Q('b', 8, 'jos', { shape: 'ciupit', pos: -0.5 }), HALF(11.5, -1, 'jos')], bars: [0, 14], L: 14 },
	{ tag: 'cap ciupit pe linie', notes: [Q('a', 4.5, 'sus', { shape: 'ciupit', pos: 1, amb: true, size: 1 }), Q('b', 8, 'jos', { shape: 'ciupit', pos: -1, amb: true, size: 1 }), HALF(11.5, 1, 'sus')], bars: [0, 14], L: 14 },
];
// martorul tipografic al acordurilor: terță, secundă și acord gol gravat, cu grosimile tiparului
// (secunda lipită e amânată — decizia B2 (d): C1#3 o păstrează separat, ca martor FAIL onest, iar C1#1 și C1#2 validează
// terțele, trisonul și acordul gol fără ea. În C1#1 acordul gol stă jos (în jurul lui L4), cu tija în jos: altfel trei
// tije și două bare tăiate de aceleași două linii sunt și un portativ perpendicular — D12 iii, „portative-în-conflict”)
const C1V = [
	{ notes: [Q('a', 4.5, 'sus', { chord: [1, 0] }), Q('b', 8.5, 'jos', { chord: [-2, -1] }), Q('c', 12.5, 'jos', { chord: [1.5, 2.5], fill: 'gol', dur: 2 })], bars: [0, 15.5], L: 15.5 },
	{ notes: [Q('a', 4.5, 'jos', { chord: [-1.5, -0.5], amb: true }), Q('b', 8.5, 'sus', { chord: [1, 0, -1] }), Q('c', 12.5, 'jos', { chord: [-2, -1], fill: 'gol', dur: 2 })], bars: [0, 15.5], L: 15.5 },
	{ tag: 'secundă', notes: [Q('a', 4.5, 'jos', { chord: [-1, -0.5] }), Q('b', 8.5, 'sus', { chord: [1, 0.5] }), HALF(12.5, 0, 'sus')], bars: [0, 15.5], L: 15.5 },
];

// grinda P2: unde se opresc tijele optimilor față de linia de sus (L0)
const P2END = {
	'parțial': (sc) => ({ e1: (x) => sc.lineY(0, x), e2: (x) => sc.lineY(0, x) - 0.4 * sc.S }),
	'total': (sc) => ({ e1: (x) => sc.lineY(0, x), e2: (x) => sc.lineY(0, x) }),
	'traversează': (sc) => ({ e1: (x) => sc.lineY(0, x) + 0.4 * sc.S, e2: (x) => sc.lineY(0, x) - 0.5 * sc.S }),
};

const SCENARIOS = [
	{ id: 'C0', name: 'martor tipografic', variants: [{}, {}], cfg: { style: 'tipar', notes: BASE, bars: [0, 15.5], L: 15.5, hollow: 'gravat' } },
	{ id: 'C1', name: 'martor tipografic (acorduri)', variants: C1V, cfg: { style: 'tipar', notes: [], bars: [0, 15.5], L: 15.5, hollow: 'gravat' } },
	{ id: 'P1', name: 'Single-Pen curat', variants: [{}, {}], cfg: PIX },
	{ id: 'P2a', name: 'grindă parțial pe linie', variants: [{}, {}], cfg: Object.assign({}, PIX, { beamMode: 'parțial' }) },
	{ id: 'P2b', name: 'grindă total pe linie', variants: [{}, {}], cfg: Object.assign({}, PIX, { beamMode: 'total' }) },
	{ id: 'P2c', name: 'grindă care taie o linie', variants: [{}, {}], cfg: Object.assign({}, PIX, { beamMode: 'traversează' }) },
	{ id: 'P3', name: 'tije/grinzi de mână', variants: [{ tag: '4–9°', stem: Object.assign({ tilt: [4, 9] }, HAND) }, { tag: '12–18°', stem: Object.assign({ tilt: [12, 18] }, HAND) }], cfg: Object.assign({}, PIX, { beam: HAND }) },
	{ id: 'P4a', name: 'gaură mică', variants: [{}, {}], cfg: Object.assign({}, PIX, { notes: HALVES(-1, 0.5), bars: [0, 13], L: 13, hollow: 'mică' }) },
	{ id: 'P4b', name: 'gaură descentrată', variants: [{}, {}], cfg: Object.assign({}, PIX, { notes: HALVES(-1, 0.5), bars: [0, 13], L: 13, hollow: 'descentrată' }) },
	{ id: 'P4c', name: 'buclă deschisă', variants: [{ tag: '1px', gap: 1 }, { tag: '2px', gap: 2 }, { tag: '3px', gap: 3 }], cfg: Object.assign({}, PIX, { notes: HALVES(-0.5, 0.5), bars: [0, 13], L: 13, hollow: 'deschis' }) },
	{ id: 'P5', name: 'portativ de mână', variants: [{ tag: 'ext', rogue: 'exterior' }, { tag: 'int', rogue: 'interior' }], cfg: Object.assign({}, PIX, { staff: 'mână' }) },
	{ id: 'P6a', name: 'tije scurte', variants: [{}, {}], cfg: Object.assign({}, PIX, { stem: { short: true } }) },
	{ id: 'P6b', name: 'tije care depășesc capul', variants: [{}, {}], cfg: Object.assign({}, PIX, { stem: { overshoot: [0.3, 0.6] } }) },
	{ id: 'P6c', name: 'anti-chiralitate', variants: [{}, {}], cfg: Object.assign({}, PIX, { stem: { anti: true } }) },
	{ id: 'P7', name: 'combinat', variants: [{ tag: 'ext', rogue: 'exterior' }, { tag: 'int', rogue: 'interior' }], cfg: Object.assign({}, PIX, { notes: P7NOTES, staff: 'mână', stem: Object.assign({ tilt: [4, 18] }, HAND), beam: HAND }) },
	{ id: 'P8', name: 'acord', variants: P8V, cfg: Object.assign({}, PIX, { notes: [] }) },
];

// construiește o scenă: pânza, imaginea gri și adevărul
function build(id, label, cfg) {
	const sc = new Score(id, cfg);
	if (cfg.staff === 'mână') sc.staffHand(cfg.rogue); else sc.staffStraight();
	cfg.bars.forEach((u, i) => sc.bar('B' + i, u));
	const ends = cfg.beamMode ? P2END[cfg.beamMode](sc) : null, stems = {};
	for (const nt of cfg.notes) {
		// (acordurile și martorii ciupiți au construcția lor: capete și tijă împreună)
		if (nt.chord || nt.shape) { stems[nt.n] = sc.chord(nt, nt.fill === 'plin' ? 'plin' : (nt.hollow || cfg.hollow)); continue; }
		const anti = nt.anti !== undefined ? nt.anti : !!(cfg.stem && cfg.stem.anti);
		const side = (nt.dir === 'sus') !== anti ? 'dreapta' : 'stânga';
		const kind = nt.fill === 'plin' ? 'plin' : (nt.hollow || cfg.hollow);
		const H = sc.head(Object.assign({ gap: cfg.gap }, nt), kind, side);
		// (tijele scurte doar la notele fără grindă: o grindă coborâtă în portativ ar amesteca factorul P2)
		const o = Object.assign({}, cfg.stem || {});
		o.short = !!(nt.short || (o.short && !nt.beam));
		if (nt.overshoot) o.overshoot = nt.overshoot;
		if (ends && nt.beam) o.endAt = ends[nt.n];
		stems[nt.n] = sc.stem(nt.n, H, nt.dir, side, o);
	}
	const groups = {};
	for (const nt of cfg.notes) if (nt.beam) (groups[nt.beam] = groups[nt.beam] || []).push(stems[nt.n]);
	for (const [b, st] of Object.entries(groups)) {
		sc.beam('G' + b, st, Object.assign({}, cfg.beam || {}, cfg.beamMode === 'total' ? { onLine: 0 } : {}));
		if (cfg.beamMode === 'total') { // aceeași cerneală se citește „grindă” sau „pătrimi”: ambiguitate reală
			sc.truth.ambiguous.push({ stems: st.map((s) => s.tag), readings: ['grindă (optimi)', 'fără grindă (pătrimi)'] });
		}
	}
	// adevărul STRATULUI 4, scris în scenă ÎNAINTE de rulare (nu consumă PRNG-ul: imaginea nu se schimbă): metrul declarat
	// (fapt extern, D-L6), tupletele (niciunul) și măsurile adevărate — între barele consecutive (deschise la margini doar
	// dacă au note), cu notele lor în ordinea u și durata MUZICALĂ a fiecăreia (nt.dur, în pătrimi; în P2b ½: ambiguitatea
	// e a cernelii, nu a muzicii — ea e în truth.ambiguous)
	sc.truth.meter = '4/4';
	sc.truth.tuplets = [];
	sc.truth.measures = [];
	const barU = cfg.bars.map((u, i) => ({ u, tag: 'B' + i }));
	for (let i = -1; i < barU.length; i++) {
		const L = i >= 0 ? barU[i] : null, R = i + 1 < barU.length ? barU[i + 1] : null;
		const notes = cfg.notes.filter((nt) => (!L || nt.u > L.u) && (!R || nt.u < R.u)).sort((a, b) => a.u - b.u).map((nt) => ({ n: nt.n, stem: 'T' + nt.n, head: stems[nt.n].head, dur: nt.dur }));
		if (L && R || notes.length) sc.truth.measures.push({ bars: [L ? L.tag : null, R ? R.tag : null], closed: !!(L && R), notes });
	}
	const gray = sc.cv.render({ bg: 0.95, ink: 0.06, noise: 0.01, seed: hashSeed(VERSION + '|zgomot|' + id) });
	return { id, label, cv: sc.cv, gray, w: sc.cv.w, h: sc.cv.h, truth: sc.truth };
}

// lista scenelor (id-uri stabile): <scenariu>#<variantă>
function list() {
	const out = [];
	for (const s of SCENARIOS) s.variants.forEach((v, i) => {
		const id = `${s.id}#${i + 1}`, cfg = Object.assign({}, s.cfg, v, { stem: v.stem || s.cfg.stem });
		out.push({ id, scenario: s.id, label: `${s.name}${v.tag ? ' ' + v.tag : ''}`, make: () => build(id, `${s.name}${v.tag ? ' ' + v.tag : ''}`, cfg) });
	});
	return out;
}

// ------------------------------------------------------------------ partiturile sintetice de trei măsuri
// Construite cu build(), ca scenele; le servește aplicația ca demo (app/server/demos.js), iar seria P9 o folosește pe cea
// tipografică drept scenă de bază (adevărul ei e verificat acolo de S0, ca la orice scenă P9).
const M3 = 15.5;
const q3 = (n, u, pos, dir, x) => Object.assign({ n, u, pos, fill: 'plin', dir, dur: 1 }, x || {});
const THREE = [
	q3('a1', 4.5, 0.5, 'sus'), { n: 'a2', u: 7.5, pos: -1, fill: 'gol', dir: 'jos', dur: 2 }, q3('a3', 10, 1, 'sus', { dur: 0.5, beam: 'a' }), q3('a4', 12.5, 0.5, 'sus', { dur: 0.5, beam: 'a' }),
	q3('b1', M3 + 3.5, 1.5, 'sus'), q3('b2', M3 + 6.5, 1, 'sus'), q3('b3', M3 + 9.5, 0.5, 'sus'), q3('b4', M3 + 12.5, 0, 'jos'),
	q3('c1', 2 * M3 + 3.5, -0.5, 'jos', { dur: 0.5, beam: 'c' }), q3('c2', 2 * M3 + 6, 0, 'jos', { dur: 0.5, beam: 'c' }), q3('c3', 2 * M3 + 9, -1, 'jos'), { n: 'c4', u: 2 * M3 + 12, pos: 0.5, fill: 'gol', dir: 'sus', dur: 2 },
];
const SYNTH = {
	'tipar-3m': { label: 'partitură tipografică sintetică, 3 măsuri', cfg: { style: 'tipar', notes: THREE, bars: [0, M3, 2 * M3, 3 * M3], L: 3 * M3, hollow: 'gravat' } },
	'pix-3m': { label: 'partitură cu pixul sintetică, 3 măsuri', cfg: { style: 'pix', notes: THREE, bars: [0, M3, 2 * M3, 3 * M3], L: 3 * M3, hollow: 'inel' } },
};
const synth = (k) => build('SINT-' + k, SYNTH[k].label, SYNTH[k].cfg);

// ------------------------------------------------------------------ SERIA P9 · micro-DPI (și invarianța la scară)
/* Aceeași partitură (scena de bază, cu adevărul ei), redesenată la alt pas de portativ S' din predicatele EXACTE ale
   cernelii fiecărui simbol: pixelul nou se integrează pe aria lui (supra-eșantionare 8×8 — exact ce face un scan sau o poză
   la rezoluție mică), cu faza φ a grilei (0 sau ½ pixel nou), zgomot σ 0,01 și cuantizare pe 8 biți (rgba8: cum vine o
   imagine reală). Adevărul se transformă cu aceeași hartă, x' = (x + ½)/k − ½ − φ, k = S/S'; topologia lui nu se schimbă
   (S0 o verifică pe cerneala exactă a imaginii noi). Aceeași hartă cu k < 1 dă mărirea CURATĂ ×2 / ×3 (invarianța la
   scară, fără treptele unei măriri nearest-neighbour).
   Determinism și izolare: scena de bază se construiește din PRNG-ul ei, ca în list(); zgomotul P9 are seed-ul lui
   (VERSION | zgomot | id-ul P9). Seria stă în afara lui list(): cele 39 de scene, imaginile și amprenta lor nu se schimbă.
   Judecata (test/pentest.js): truth.floor = ½ pixel nou — podeaua de eșantionare (regula nearInk): la S de câțiva pixeli,
   o trăsătură îngustă cât o fracțiune de pixel nu se poate localiza în imagine mai fin de atât. */
const P9_SCALE = { bases: ['C0#1', 'P1#1', 'SINT-tipar-3m'], S: [8, 6, 5, 4, 3], phases: [0, 0.5] };
const P9_UP = { bases: ['C0#1', 'SINT-tipar-3m'], factors: [2, 3] };

function rescale(base, id, label, k, ph) {
	const fx = (x) => (x + 0.5) / k - 0.5 - ph, ix = (x) => (x + 0.5 + ph) * k - 0.5, P = (p) => [fx(p[0]), fx(p[1])];
	const cv = new PenCanvas(Math.ceil(base.w / k), Math.ceil(base.h / k));
	const virt = new Set(base.truth.beams.filter((B) => B.virtual).map((B) => B.tag));
	for (const [tag, ops] of base.cv.ops) {
		cv.as(tag, virt.has(tag));
		for (const op of ops) cv._fill(fx(op.bx0), fx(op.by0), fx(op.bx1), fx(op.by1), (x, y) => op.inside(ix(x), ix(y)));
	}
	cv.cur = null; cv.virtual = false;
	const T = base.truth, map = new Map();
	const sym = (s) => {
		if (map.has(s.tag)) return map.get(s.tag);
		const t = Object.assign({}, s);
		for (const f of ['path', 'contour']) if (s[f]) t[f] = s[f].map(P);
		if (Array.isArray(s.end)) t.end = P(s.end);
		if (s.lobes) t.lobes = s.lobes.map((Lb) => Object.assign({}, Lb, { contour: Lb.contour.map(P), cx: fx(Lb.cx), cy: fx(Lb.cy) }));
		for (const f of ['cx', 'cy']) if (typeof s[f] === 'number') t[f] = fx(s[f]);
		for (const f of ['R', 'height', 'gap']) if (typeof s[f] === 'number') t[f] = s[f] / k;
		if (s.region) t.region = (x, y) => s.region(ix(x), ix(y));
		map.set(s.tag, t);
		return t;
	};
	const truth = Object.assign({}, T, { id, S: T.S / k, w: T.w ? T.w / k : T.w, floor: 0.5, base: base.id, k, phase: ph });
	for (const key of ['symbols', 'staff', 'bars', 'heads', 'stems', 'beams']) truth[key] = T[key].map(sym);
	const g = cv.render({ bg: 0.95, ink: 0.06, noise: 0.01, seed: hashSeed(VERSION + '|zgomot|' + id) });
	const rgba = new Uint8ClampedArray(g.length * 4), gray = new Float32Array(g.length);
	for (let i = 0; i < g.length; i++) { const v = Math.round(g[i] * 255); rgba[4 * i] = rgba[4 * i + 1] = rgba[4 * i + 2] = v; rgba[4 * i + 3] = 255; gray[i] = v / 255; }
	return { id, label, cv, gray, rgba, w: cv.w, h: cv.h, truth };
}

// lista seriei P9 (id-uri stabile): P9#<bază>.S<S'>.φ<0|½> (micșorare) și P9#<bază>.×<m> (mărire)
function micro() {
	const pentest = new Map(list().map((s) => [s.id, s]));
	const baseOf = (b) => (b.startsWith('SINT-') ? { label: SYNTH[b.slice(5)].label, make: () => synth(b.slice(5)) } : pentest.get(b));
	const short = (b) => b.replace('#', '-');
	const out = [];
	for (const b of P9_SCALE.bases) for (const S of P9_SCALE.S) for (const ph of P9_SCALE.phases) {
		const id = `P9#${short(b)}.S${S}.φ${ph ? '½' : '0'}`, label = `${b} la S=${S}, φ=${ph ? '½' : '0'}`;
		out.push({ id, series: 'P9', base: b, label, make: () => { const B = baseOf(b).make(); return rescale(B, id, label, B.truth.S / S, ph); } });
	}
	for (const b of P9_UP.bases) for (const m of P9_UP.factors) {
		const id = `P9#${short(b)}.×${m}`, label = `${b} mărită ×${m}`;
		out.push({ id, series: 'P9', base: b, label, make: () => rescale(baseOf(b).make(), id, label, 1 / m, 0) });
	}
	return out;
}

// ------------------------------------------------------------------ SERIA P10 · sisteme cu mai multe portative
/* Pagini cu mai multe portative (pian, cvartet / cor, orchestră densă) și contra-martori, drepte, cu pixul (Single-Pen)
   sau tipărite, desenate cu metodele lui Score (capete, tije, grinzi) pe fiecare portativ, cu ADEVĂRUL lor declarat la
   construcție, înainte de rulare:
     • truth.staves: portativele, de sus în jos, fiecare cu liniile lui (P<k>L<j>, j = 0…4 de sus în jos);
     • truth.bars: fiecare bară cu mulțimea EXACTĂ de portative pe care le atinge (staves) — o bară comună e UN simbol;
     • truth.systems: componentele portativelor legate de bare — sistemul dovedit de CERNEALĂ (o acoladă care nu atinge
       nimic nu leagă: contra-martorul P10d#2); fiecare portativ își are sistemul (staves[k].system);
     • truth.measures: măsurile FIECĂRUI portativ (staff), cu coloana lor (column) — între ultima bară a marginii din stânga
       și prima bară a marginii din dreapta (bara finală dublă e o singură margine, fără măsură între cele două bare);
       truth.columns: măsurile aceluiași sistem din aceeași coloană (portative diferite, aceleași margini);
     • truth.staffAmbiguous: capul din golul dintre două portative, fără nicio atingere cu ele (P10e#1) — apartenența lui
       nu se citește din cerneală: ambele citiri (portativul și poziția față de el) sunt declarate; muzica îl pune pe
       portativul de sus (truth), iar nota lui stă în măsura acelui portativ.
   Conținutul măsurilor: portativele pare au baza celor 39 de scene (pătrime, doime, două optimi cu grindă), cele impare
   două doimi pe linii — ritmuri diferite în aceeași coloană, aceeași durată (4/4). Golul dintre portativele unui grup e
   de 5 S, între grupe de 7 S (doar așezare: adevărul sistemelor e al barelor).
   Determinism și izolare: PRNG-ul și zgomotul fiecărei scene sunt ale seriei (seed = hash(P10_VERSION | id)); seria stă
   în afara lui list() și a lui micro(): cele 39 de scene, seria P9, imaginile și amprentele lor nu se schimbă.
   Paginile de stres (stress(): 1 sistem × 26 de portative, 13 sisteme de pian, 26 de sisteme × 1) au același
   constructor și stau în afara matricei (doar portative / sisteme / timp). */
const P10_VERSION = 'pentest-p10-v1';
const P10_EVEN = BASE, P10_ODD = HALVES(-1, 1);

// cfg: { style ('pix' | 'tipar'), hollow, columns (2), mL (15.5 S), groups: [{ n, initial: [[a, b]…], bars: [[a, b]…],
//        mensur, finalDouble, brace, bracket }], gapHead: { staff, column } } — a, b: portativele grupului (local, inclusiv)
function multi(id, label, cfg) {
	const r = makeRng(P10_VERSION, id), S = r.range(9, 13), style = cfg.style || 'pix';
	const sc = Object.create(Score.prototype);
	Object.assign(sc, { id, r, S, style, w: style === 'tipar' ? null : S * r.range(0.10, 0.14), paths: [], handStrokes: false });
	const M = cfg.columns || 2, mL = cfg.mL || 15.5, gap = 5 * S, groupGap = 7 * S, hollow = cfg.hollow || (style === 'tipar' ? 'gravat' : 'inel');
	sc.X0 = 3.5 * S + r(); sc.X1 = sc.X0 + M * mL * S;
	const tops = [], groupOf = [];
	let y = 3 * S + r();
	cfg.groups.forEach((g, gi) => { for (let k = 0; k < g.n; k++) { tops.push(y); groupOf.push(gi); y += 4 * S + (k + 1 < g.n ? gap : 0); } y += groupGap; });
	sc.cv = new PenCanvas(Math.ceil(sc.X1 + 2.5 * S), Math.ceil(y - groupGap + 3 * S));
	const T = sc.truth = { id, S, w: sc.w, style, symbols: [], staff: [], bars: [], heads: [], stems: [], beams: [], touches: [], ambiguous: [], ambiguousHeads: [], staves: [], systems: [], columns: [], staffAmbiguous: [] };
	const W = sc.widths(), first = (gi) => groupOf.indexOf(gi);
	// portativele: o vedere a lui Score pe fiecare (liniile ei), pe aceeași pânză și același adevăr
	const views = tops.map((top, k) => {
		const v = Object.create(sc), g = cfg.groups[groupOf[k]], lx0 = g.bracket ? sc.X0 - 0.9 * S : sc.X0, lines = [];
		v.paths = []; v.ymid = top + 2 * S;
		for (let j = 0; j < 5; j++) {
			const tag = `P${k}L${j}`, path = handPath(r, [lx0, top + j * S], [sc.X1, top + j * S]);
			sc.cv.as(tag).pen(path, W.staff);
			v.paths.push(path);
			sc.add({ tag, kind: 'linie', k: j, staff: k, path }, T.staff);
			lines.push(tag);
		}
		T.staves.push({ index: k, lines, system: null });
		return v;
	});
	// barele: pe fiecare margine de coloană m (0 … M), grupele de portative ale grupului; Mensurstrich = doar în golurile dintre
	// portative (capetele pe linia de jos a unuia și pe linia de sus a următorului)
	const atBoundary = new Map(); // `${k}|${m}` → barele care ating portativul k la marginea m, în ordinea x
	const drawBar = (tag, x, ka, kb, m, width, gap_) => {
		const p0 = [x, gap_ ? views[ka].lineY(4, x) : views[ka].lineY(0, x)], p1 = [x, gap_ ? views[kb].lineY(0, x) : views[kb].lineY(4, x)];
		const path = handPath(r, p0, p1);
		sc.cv.as(tag).pen(path, width);
		const B = sc.add({ tag, kind: 'bară', path, x, boundary: m, staves: Array.from({ length: kb - ka + 1 }, (_, i) => ka + i), mensur: !!gap_ }, T.bars);
		for (const k of B.staves) { const key = `${k}|${m}`; if (!atBoundary.has(key)) atBoundary.set(key, []); atBoundary.get(key).push(B); }
	};
	cfg.groups.forEach((g, gi) => {
		const k0 = first(gi);
		for (let m = 0; m <= M; m++) {
			const x = sc.X0 + m * mL * S;
			if (m > 0 && g.mensur) { for (let k = 0; k + 1 < g.n; k++) drawBar(`B${gi}.${m}.${k}`, x, k0 + k, k0 + k + 1, m, W.bar, true); continue; }
			const groups = m === 0 ? g.initial || [] : g.bars || [];
			groups.forEach(([a, b], i) => {
				if (m === M && g.finalDouble) { // bara finală dublă (tipar): subțire, apoi groasă cu axa pe capetele liniilor
					// (capetele liniilor stau adânc în cerneala barei groase: nicio atingere la limită)
					drawBar(`B${gi}.${m}.${i}`, x - 0.75 * S, k0 + a, k0 + b, m, W.bar);
					drawBar(`B${gi}.${m}.${i}g`, x, k0 + a, k0 + b, m, 0.5 * S);
				} else drawBar(`B${gi}.${m}.${i}`, x, k0 + a, k0 + b, m, W.bar);
			});
		}
		const yA = tops[k0], yB = tops[k0 + g.n - 1] + 4 * S;
		if (g.brace) { // acolada: o curbă la stânga barei inițiale, fără nicio atingere
			const n = 60, x = sc.X0 - 1.2 * S, path = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [x - 0.8 * S * Math.sin(Math.PI * t), yA - 0.3 * S + (yB - yA + 0.6 * S) * t]; });
			sc.cv.as(`A${gi}`).pen(path, W.staff);
			sc.add({ tag: `A${gi}`, kind: 'acoladă', path });
		}
		if (g.bracket) { // paranteza: o trăsătură la capetele liniilor (care pornesc din ea), dincolo de liniile de margine
			const x = sc.X0 - 0.9 * S, path = handPath(r, [x, yA - 0.6 * S], [x, yB + 0.6 * S]);
			sc.cv.as(`K${gi}`).pen(path, W.bar);
			sc.add({ tag: `K${gi}`, kind: 'paranteză', path });
		}
	});
	// sistemele: componentele portativelor legate de bare (cerneala, nu așezarea)
	const up = tops.map((_, k) => k), root = (k) => { while (up[k] !== k) k = up[k] = up[up[k]]; return k; };
	for (const B of T.bars) for (const k of B.staves) up[root(k)] = root(B.staves[0]);
	const sysOfRoot = new Map();
	for (let k = 0; k < tops.length; k++) {
		if (!sysOfRoot.has(root(k))) { sysOfRoot.set(root(k), T.systems.length); T.systems.push([]); }
		T.staves[k].system = sysOfRoot.get(root(k)); T.systems[T.staves[k].system].push(k);
	}
	// notele: conținutul pe portativ și coloană (n unic pe pagină: p<k>m<c><nume>)
	const notesOf = new Map();
	views.forEach((v, k) => {
		for (let c = 0; c < M; c++) {
			let content = k % 2 ? P10_ODD : P10_EVEN;
			const gh = cfg.gapHead && cfg.gapHead.staff === k && cfg.gapHead.column === c;
			if (gh) content = [P10_EVEN[0], P10_EVEN[1], { n: 'g', u: 11.25, pos: 2 + gap / S / 2, fill: 'plin', dir: 'sus', dur: 1, short: true }];
			const out = [], stems = {};
			for (const nt0 of content) {
				const nt = Object.assign({}, nt0, { n: `p${k}m${c}${nt0.n}`, u: c * mL + nt0.u, beam: nt0.beam ? `p${k}m${c}${nt0.beam}` : undefined });
				const side = nt.dir === 'sus' ? 'dreapta' : 'stânga';
				const H = v.head(nt, nt.fill === 'plin' ? 'plin' : hollow, side);
				stems[nt.n] = v.stem(nt.n, H, nt.dir, side, { short: !!nt.short });
				out.push({ n: nt.n, u: nt.u, stem: 'T' + nt.n, head: H.tag, dur: nt.dur });
				if (gh && nt0.n === 'g') T.staffAmbiguous.push({ head: H.tag, stem: 'T' + nt.n, staves: [k, k + 1], truth: k, pos: { [k]: nt.pos, [k + 1]: -nt.pos }, readings: [`portativul ${k}`, `portativul ${k + 1}`] });
			}
			const beams = {};
			for (const nt0 of content) if (nt0.beam) (beams[nt0.beam] = beams[nt0.beam] || []).push(stems[`p${k}m${c}${nt0.n}`]);
			for (const [b, st] of Object.entries(beams)) v.beam(`Gp${k}m${c}${b}`, st, {});
			notesOf.set(`${k}|${c}`, out);
		}
	});
	// adevărul STRATULUI 4: măsurile fiecărui portativ, pe coloane (nu consumă PRNG-ul)
	T.meter = '4/4'; T.tuplets = []; T.measures = [];
	for (let k = 0; k < tops.length; k++) for (let c = 0; c < M; c++) {
		const Ls = atBoundary.get(`${k}|${c}`) || [], Rs = atBoundary.get(`${k}|${c + 1}`) || [];
		const L = Ls.length ? Ls.reduce((a, b) => (b.x > a.x ? b : a)) : null, R = Rs.length ? Rs.reduce((a, b) => (b.x < a.x ? b : a)) : null;
		const notes = notesOf.get(`${k}|${c}`).slice().sort((a, b) => a.u - b.u).map(({ n, stem, head, dur }) => ({ n, stem, head, dur }));
		if (L && R || notes.length) T.measures.push({ staff: k, system: T.staves[k].system, column: c, bars: [L ? L.tag : null, R ? R.tag : null], closed: !!(L && R), notes });
	}
	T.systems.forEach((st, s) => {
		for (let c = 0; c < M; c++) {
			const ms = T.measures.map((x, i) => (x.system === s && x.column === c ? i : -1)).filter((i) => i >= 0);
			if (ms.length) T.columns.push({ system: s, index: c, measures: ms });
		}
	});
	const gray = sc.cv.render({ bg: 0.95, ink: 0.06, noise: 0.01, seed: hashSeed(P10_VERSION + '|zgomot|' + id) });
	return { id, label, cv: sc.cv, gray, w: sc.cv.w, h: sc.cv.h, truth: T };
}

const P10_ALL = (n) => [[0, n - 1]], P10_EACH = (n) => Array.from({ length: n }, (_, k) => [k, k]);
const P10_FAM = (sizes) => { const o = []; let a = 0; for (const s of sizes) { o.push([a, a + s - 1]); a += s; } return o; };
const P10 = [
	{ id: 'P10a#1', label: 'pian cu pixul, bare comune, acoladă', cfg: { groups: [{ n: 2, initial: P10_ALL(2), bars: P10_ALL(2), brace: true }] } },
	{ id: 'P10a#2', label: 'pian tipărit, bare comune, bară finală dublă', cfg: { style: 'tipar', groups: [{ n: 2, initial: P10_ALL(2), bars: P10_ALL(2), finalDouble: true }] } },
	{ id: 'P10b#1', label: 'cvartet, toate barele comune', cfg: { groups: [{ n: 4, initial: P10_ALL(4), bars: P10_ALL(4) }] } },
	{ id: 'P10b#2', label: 'cvartet, familii 2+2', cfg: { groups: [{ n: 4, initial: P10_ALL(4), bars: P10_FAM([2, 2]) }] } },
	{ id: 'P10b#3', label: 'cvartet, bare pe portativ', cfg: { groups: [{ n: 4, initial: P10_ALL(4), bars: P10_EACH(4) }] } },
	{ id: 'P10c#1', label: '8 portative, familii 3+5', cfg: { groups: [{ n: 8, initial: P10_ALL(8), bars: P10_FAM([3, 5]) }] } },
	{ id: 'P10c#2', label: '12 portative, bare comune', cfg: { groups: [{ n: 12, initial: P10_ALL(12), bars: P10_ALL(12) }] } },
	{ id: 'P10d#1', label: 'două portative independente', cfg: { groups: [{ n: 1, initial: P10_ALL(1), bars: P10_ALL(1) }, { n: 1, initial: P10_ALL(1), bars: P10_ALL(1) }] } },
	{ id: 'P10d#2', label: 'acoladă fără bară inițială', cfg: { groups: [{ n: 2, initial: [], bars: P10_EACH(2), brace: true }] } },
	{ id: 'P10d#3', label: 'pian, bară inițială comună, bare de măsură rupte între portative', cfg: { groups: [{ n: 2, initial: P10_ALL(2), bars: P10_EACH(2) }] } },
	{ id: 'P10d#4', label: 'pian, paranteză la capetele liniilor', cfg: { groups: [{ n: 2, initial: P10_ALL(2), bars: P10_ALL(2), bracket: true }] } },
	{ id: 'P10d#5', label: 'două portative, Mensurstrich (limita)', cfg: { groups: [{ n: 2, initial: P10_ALL(2), mensur: true }] } },
	{ id: 'P10e#1', label: 'pian, cap în golul dintre portative', cfg: { groups: [{ n: 2, initial: P10_ALL(2), bars: P10_ALL(2) }], gapHead: { staff: 0, column: 1 } } },
];
// lista seriei P10 (id-uri stabile)
function p10() { return P10.map((s) => ({ id: s.id, series: 'P10', label: s.label, make: () => multi(s.id, s.label, s.cfg) })); }
// paginile de stres (în afara matricei): un sistem de 26 de portative, 13 sisteme de pian, 26 de sisteme de câte un portativ
function stress() {
	const pages = [
		{ id: 'P10s#1x26', label: '1 sistem × 26 de portative, bare comune', cfg: { groups: [{ n: 26, initial: P10_ALL(26), bars: P10_ALL(26) }] } },
		{ id: 'P10s#13x2', label: '13 sisteme de pian', cfg: { groups: Array.from({ length: 13 }, () => ({ n: 2, initial: P10_ALL(2), bars: P10_ALL(2) })) } },
		{ id: 'P10s#26x1', label: '26 de sisteme × 1 portativ', cfg: { groups: Array.from({ length: 26 }, () => ({ n: 1, initial: P10_ALL(1), bars: P10_ALL(1) })) } },
	];
	return pages.map((s) => ({ id: s.id, series: 'P10s', label: s.label, make: () => multi(s.id, s.label, s.cfg) }));
}

module.exports = { VERSION, SCENARIOS, SYNTH, list, build, micro, P10_VERSION, multi, p10, stress };
module.exports.Score = Score; module.exports.ellPts = ellPts; module.exports.inEll = inEll; module.exports.rescale = rescale;
