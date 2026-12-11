/* Corpus de tortură IDSR (scratch) — primitivele de desen ale simbolurilor, în 4 stiluri:
     tipar-curat   — forme tipografice (pline, grosimi gravate), curat
     tipar-greu    — aceleași forme, apoi (în gen.js) rotire 0.8–2.5°, sângerare (blur + gamma), contrast variabil, zgomot
     mână-îngrijit — pix (Single-Pen, mina w), tremur mic, apăsare 0.85–1.15, bucle închise
     mână-rapid    — pix, tremur mare, apăsare 0.6–1.5, tije înclinate, bucle crăpate, găuri umplute, intersecții rupte
   Toate mărimile sunt în S (pasul portativului) și w (mina). Fiecare simbol își are cerneala proprie (PenCanvas.as(tag)). */
'use strict';
const { handPath, pressure } = require('./synth.js');

const DEG = Math.PI / 180;
const isPrint = (sc) => sc.cstyle.startsWith('tipar');
const isRapid = (sc) => sc.cstyle === 'mână-rapid';

// Bézier cubică
function bez(p0, p1, p2, p3, n = 48) {
	const out = [];
	for (let i = 0; i <= n; i++) {
		const t = i / n, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, d = t ** 3;
		out.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
	}
	return out;
}
// lanț de segmente drepte, eșantionat la ~0.4 px
function poly(pts) {
	const out = [pts[0]];
	for (let k = 1; k < pts.length; k++) {
		const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.4));
		for (let i = 1; i <= n; i++) out.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]);
	}
	return out;
}
// colț rotunjit: înlocuiește fiecare colț interior cu o Bézier de raza rr
function rounded(pts, rr) {
	if (pts.length < 3 || !(rr > 0)) return poly(pts);
	const out = [];
	let cur = pts[0];
	for (let k = 1; k < pts.length - 1; k++) {
		const P = pts[k], A = pts[k - 1], B = pts[k + 1];
		const la = Math.hypot(P[0] - A[0], P[1] - A[1]), lb = Math.hypot(B[0] - P[0], B[1] - P[1]), r = Math.min(rr, la / 2, lb / 2);
		const p = [P[0] + (A[0] - P[0]) / la * r, P[1] + (A[1] - P[1]) / la * r], q = [P[0] + (B[0] - P[0]) / lb * r, P[1] + (B[1] - P[1]) / lb * r];
		out.push(...poly([cur, p]).slice(out.length ? 1 : 0));
		out.push(...bez(p, P, P, q, 16).slice(1));
		cur = q;
	}
	out.push(...poly([cur, pts[pts.length - 1]]).slice(1));
	return out;
}
function arcPts(cx, cy, rx, ry, a0, a1, rot = 0) {
	const n = Math.max(12, Math.ceil(Math.abs(a1 - a0) * Math.max(rx, ry) / 0.4)), c = Math.cos(rot), s = Math.sin(rot), out = [];
	for (let i = 0; i <= n; i++) {
		const a = a0 + (a1 - a0) * i / n, u = rx * Math.cos(a), v = ry * Math.sin(a);
		out.push([cx + u * c - v * s, cy + u * s + v * c]);
	}
	return out;
}
// tremurul mâinii pe un drum oarecare: deplasare netedă pe normală (sumă de sinusuri), stinsă la capete
function jitter(r, pts, amp) {
	if (!(amp > 0) || pts.length < 3) return pts;
	const waves = [1, 2, 3].map((f) => ({ f: f + r(), ph: 2 * Math.PI * r(), a: 0.3 + r() })), norm = waves.reduce((s, q) => s + q.a, 0);
	const n = pts.length, out = [];
	for (let i = 0; i < n; i++) {
		const t = i / (n - 1), a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
		const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
		let wv = 0;
		for (const q of waves) wv += q.a * Math.sin(2 * Math.PI * q.f * t + q.ph);
		const off = amp * Math.sin(Math.PI * t) * wv / norm;
		out.push([pts[i][0] - dy / L * off, pts[i][1] + dx / L * off]);
	}
	return out;
}
const rot = (p, c, a) => { const s = Math.sin(a), co = Math.cos(a), dx = p[0] - c[0], dy = p[1] - c[1]; return [c[0] + dx * co - dy * s, c[1] + dx * s + dy * co]; };
// lățimi pe lungimea drumului: f(t) cu t = fracția de lungime
function widthsAlong(pts, f) {
	const L = [0];
	for (let k = 1; k < pts.length; k++) L.push(L[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
	const T = L[L.length - 1] || 1;
	return L.map((l) => f(l / T));
}

// Trăsătura „de mână” a scenei: pix cu tremur și apăsare (mâna-rapid mai tare), sau, la tipar, o lățime dată
function hand(sc, pts, o = {}) {
	const r = sc.r, S = sc.S, rapid = isRapid(sc);
	const amp = (o.wobble !== undefined ? o.wobble : rapid ? 0.045 : 0.02) * S;
	const P = jitter(r, pts, amp);
	const [lo, hi] = o.press || (rapid ? [0.6, 1.5] : [0.85, 1.15]);
	const w = (o.wk || 1) * sc.w;
	sc.cv.pen(P, pressure(r, P.length, w, lo, hi));
	return P;
}
// trăsătura tipografică: lățimea constantă sau un profil f(t)·S
function print(sc, pts, wf) {
	const ws = typeof wf === 'number' ? pts.map(() => wf * sc.S) : widthsAlong(pts, (t) => wf(t) * sc.S);
	sc.cv.pen(pts, ws);
	return pts;
}
// pată plină (disc / elipsă) — tipar sau „punct” de pix
function blob(sc, x, y, a, b, ang = 0) { sc.cv.ellipse(x, y, a, b, ang, null); }

// ------------------------------------------------------------------ STEAG (pe capătul liber al tijei st; k = al câtelea)
// variante: 'tipar-curb' (tipografic, plin, îngustat), 'pix-curb', 'drept', 'unghiular', 'cârlig'
function flag(sc, tag, st, k, variant) {
	const S = sc.S, up = st.dir === 'sus', g = up ? 1 : -1, E = st.end;
	const dirv = [st.end[0] - st.path[0][0], st.end[1] - st.path[0][1]], Ld = Math.hypot(dirv[0], dirv[1]);
	const ux = -dirv[0] / Ld, uy = -dirv[1] / Ld; // de la capătul liber spre cap (de-a lungul tijei)
	const step = (variant === 'tipar-curb' ? 0.8 : 0.85) * S;
	const B = [E[0] + ux * step * k, E[1] + uy * step * k];
	const at = (dx, dy) => [B[0] + dx * S, B[1] + g * dy * S];
	sc.cv.as(tag);
	let pts;
	if (variant === 'tipar-curb') {
		pts = bez(at(0, 0), at(0.1, 0.75), at(1.1, 1.05), at(0.85, 2.55));
		print(sc, pts, (t) => 0.38 * (1 - t) + 0.07 * t);
	} else if (variant === 'pix-curb') {
		pts = bez(at(0, 0), at(0.15, 0.7), at(1.05, 0.95), at(0.8, 2.2));
		hand(sc, pts);
	} else if (variant === 'drept') {
		pts = poly([at(0, 0), at(0.9, 1.35)]);
		hand(sc, pts);
	} else if (variant === 'unghiular') {
		pts = rounded([at(0, 0), at(0.75, 0.65), at(0.85, 1.65)], isRapid(sc) ? 0.05 * S : 0.15 * S);
		hand(sc, pts);
	} else { // cârlig scurt
		pts = bez(at(0, 0), at(0.45, 0.1), at(0.75, 0.5), at(0.5, 0.95));
		hand(sc, pts);
	}
	return sc.add({ tag, kind: 'steag', family: 'steaguri', variant, stem: st.tag, k, path: pts });
}

// ------------------------------------------------------------------ PUNCT (prelungire), STACCATO, PATĂ
function dot(sc, tag, kind, x, y, variant) {
	const S = sc.S;
	sc.cv.as(tag);
	if (variant === 'tipar') blob(sc, x, y, 0.21 * S, 0.21 * S);
	else if (variant === 'pix') { const a = 0.08 * S; sc.cv.pen(poly([[x - a, y - a * 0.3], [x + a, y + a * 0.3]]), 1.7 * sc.w); }
	else if (variant === 'pix-liniuță') { const a = 0.13 * S, an = sc.r.range(-40, 10) * DEG; sc.cv.pen(poly([[x - a * Math.cos(an), y - a * Math.sin(an)], [x + a * Math.cos(an), y + a * Math.sin(an)]]), 1.25 * sc.w); }
	else if (variant === 'pată') { const R = sc.r.range(0.06, 0.13) * S; blob(sc, x, y, R, R * sc.r.range(0.6, 1)); }
	return sc.add({ tag, kind, family: 'puncte', variant, x, y });
}

// ------------------------------------------------------------------ NOTA ÎNTREAGĂ (fără tijă)
// variante: 'tipar' (oval gros, gaura înclinată), 'inel' (pix închis), 'deschis' (pix, crăpat gap px), 'turtit' (pix sau tipar turtit)
function whole(sc, tag, x, y, variant, gap) {
	const S = sc.S, r = sc.r;
	sc.cv.as(tag);
	let holes = 1, region, contour;
	if (variant === 'tipar' || variant === 'tipar-turtit') {
		const flat = variant === 'tipar-turtit', a = 0.8 * S, b = (flat ? 0.34 : 0.5) * S;
		const hole = { cx: x, cy: y, a: (flat ? 0.4 : 0.36) * S, b: (flat ? 0.17 : 0.3) * S, ang: (flat ? 20 : 55) * DEG };
		sc.cv.ellipse(x, y, a, b, 0, hole);
		region = (px, py) => ((px - x) / a) ** 2 + ((py - y) / b) ** 2 <= 1;
		contour = arcPts(x, y, a, b, 0, 2 * Math.PI);
	} else {
		const flat = variant === 'turtit', a = 0.66 * S, b = (flat ? 0.27 : 0.43) * S, th = r.range(-12, 4) * DEG;
		let f0 = 0, f1 = 2 * Math.PI;
		if (variant === 'deschis') {
			// golul de hârtie dintre capetele rotunde = gap px (capătul din dreapta-sus, unde mâna închide bucla)
			const fg = -0.6 + r.range(-0.3, 0.3);
			const P = (f) => [a * Math.cos(f), b * Math.sin(f)];
			const chord = (D) => { const p = P(fg - D / 2), q = P(fg + D / 2); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
			let lo = 0, hi = Math.PI;
			for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (chord(m) < gap + sc.w) lo = m; else hi = m; }
			f0 = fg + hi / 2; f1 = fg + 2 * Math.PI - hi / 2; holes = 0;
		}
		contour = arcPts(x, y, a, b, f0, f1, th);
		hand(sc, contour, { wk: 1.15, wobble: 0.015 });
		region = (px, py) => { const c = Math.cos(th), s = Math.sin(th), u = (px - x) * c + (py - y) * s, v = -(px - x) * s + (py - y) * c; return (u / (a + sc.w)) ** 2 + (v / (b + sc.w)) ** 2 <= 1; };
	}
	return sc.add({ tag, kind: 'întreagă', family: 'întregi', variant, cx: x, cy: y, holes, region, contour, gap: variant === 'deschis' ? gap : null });
}

// ------------------------------------------------------------------ PAUZE
// x = centrul; pozițiile pe liniile reale (lineY). kind: pauză-4 (întreagă), pauză-2, pauză-1, pauză-½, pauză-¼
function rest(sc, tag, kind, x, variant) {
	const S = sc.S, r = sc.r, L = (k) => sc.lineY(k, x), mid = L(2);
	const at = (dx, dy) => [x + dx * S, mid + dy * S];
	sc.cv.as(tag);
	let anchor = mid;
	if (kind === 'pauză-4' || kind === 'pauză-2') {
		const top = kind === 'pauză-4' ? L(1) : L(2) - 0.5 * S, hgt = 0.5 * S, hw = (kind === 'pauză-4' ? 0.62 : 0.58) * S;
		anchor = kind === 'pauză-4' ? L(1) : L(2);
		if (variant === 'tipar') sc.cv.bar(x - hw, top + hgt / 2, x + hw, top + hgt / 2, hgt);
		else if (variant === 'pix-plin') { // trei trăsături orizontale care umplu blocul
			for (let i = 0; i < 3; i++) { const yy = top + hgt * (0.2 + 0.3 * i); hand(sc, poly([[x - hw * 0.9, yy], [x + hw * 0.9, yy + r.range(-0.04, 0.04) * S]]), { wk: 1.6 }); }
		} else { // pix-rapid: o liniuță groasă, puțin înclinată, apăsată
			const yy = top + hgt * 0.5, t = r.range(-6, 6) * DEG;
			hand(sc, poly([[x - hw * Math.cos(t), yy - hw * Math.sin(t)], [x + hw * Math.cos(t), yy + hw * Math.sin(t)]]), { wk: 3.2, press: [0.8, 1.2] });
		}
	} else if (kind === 'pauză-1') {
		if (variant === 'tipar') {
			print(sc, poly([at(-0.22, -1.45), at(0.28, -0.82)]), (t) => 0.1 + 0.1 * t);
			print(sc, poly([at(0.28, -0.82), at(-0.25, -0.12)]), 0.34);
			print(sc, poly([at(-0.25, -0.12), at(0.28, 0.48)]), (t) => 0.2 - 0.1 * t);
			print(sc, bez(at(0.28, 0.48), at(-0.35, 0.22), at(-0.5, 0.95), at(0.05, 1.32)), (t) => 0.1 + 0.18 * t);
		} else if (variant === 'Z') {
			hand(sc, rounded([at(-0.3, -1.25), at(0.3, -0.5), at(-0.3, 0.25), at(0.28, 1.05)], 0.06 * S));
		} else { // '3' întors / cârlig
			const p = poly([at(-0.18, -1.3), at(0.3, -0.5)]);
			const q = bez(at(0.3, -0.5), at(-0.55, -0.1), at(-0.35, 0.65), at(0.2, 0.95)).slice(1);
			hand(sc, [...p, ...q]);
		}
	} else { // pauză-½ / pauză-¼: punct(e) cu cârlig + diagonală
		const n = kind === 'pauză-½' ? 1 : 2;
		const top = [0.38, -0.62 - (n - 1) * 0.0], bottom = [-0.08, 0.85 + (n - 1) * 0.7];
		const diag = poly([at(top[0] + (n - 1) * 0.25, top[1] - (n - 1) * 0.75), at(bottom[0], bottom[1])]);
		if (variant === 'tipar') print(sc, diag, (t) => 0.13 - 0.05 * t);
		else hand(sc, diag);
		for (let i = 0; i < n; i++) {
			// cârligul i: de la pată (stânga) spre diagonală
			const oy = -0.75 * (n - 1 - i), ox = 0.25 * (n - 1 - i);
			const hookEnd = [top[0] + ox - 0.04 * i, top[1] + oy], blobC = [-0.28 + ox, -0.55 + oy];
			if (variant === 'tipar') {
				blob(sc, ...at(...blobC), 0.2 * S, 0.19 * S);
				print(sc, bez(at(blobC[0], blobC[1] + 0.12), at(blobC[0] + 0.15, blobC[1] + 0.3), at(hookEnd[0] - 0.2, hookEnd[1] + 0.15), at(...hookEnd)), (t) => 0.12 - 0.04 * t);
			} else if (variant === 'pix') {
				// bucla mică (pată de pix) + cârlig
				hand(sc, arcPts(...at(...blobC), 0.11 * S, 0.1 * S, 0, 2 * Math.PI), { wk: 1.4 });
				hand(sc, bez(at(blobC[0] + 0.05, blobC[1] + 0.12), at(blobC[0] + 0.2, blobC[1] + 0.3), at(hookEnd[0] - 0.2, hookEnd[1] + 0.15), at(...hookEnd)));
			} else { // pix-rapid: fără pată — un cârlig scurt
				hand(sc, bez(at(blobC[0] - 0.05, blobC[1] - 0.05), at(blobC[0] - 0.05, blobC[1] + 0.3), at(hookEnd[0] - 0.25, hookEnd[1] + 0.2), at(...hookEnd)), { wk: 1.15 });
			}
		}
	}
	return sc.add({ tag, kind, family: 'pauze', variant, x, y: anchor });
}

// ------------------------------------------------------------------ LINII SUPLIMENTARE (pentru un cap la pos, în dreptul x)
function ledgers(sc, n, x, pos) {
	const S = sc.S, r = sc.r, out = [];
	const ks = [];
	if (pos <= -3) for (let p = -3; p >= pos; p--) ks.push(p);
	if (pos >= 3) for (let p = 3; p <= pos; p++) ks.push(p);
	ks.forEach((p, i) => {
		const tag = `S${n}.${i}`, y = sc.posY(p, x);
		sc.cv.as(tag);
		let pts;
		if (isPrint(sc)) { pts = poly([[x - 1.0 * S, y], [x + 1.0 * S, y]]); print(sc, pts, 0.11); }
		else {
			const rapid = isRapid(sc), t = (rapid ? r.range(-5, 5) : r.range(-2, 2)) * DEG, l0 = (rapid ? r.range(0.7, 1.15) : r.range(0.85, 1.05)) * S, l1 = (rapid ? r.range(0.7, 1.15) : r.range(0.85, 1.05)) * S, dy = rapid ? r.range(-0.1, 0.1) * S : 0;
			pts = poly([[x - l0 * Math.cos(t), y + dy - l0 * Math.sin(t)], [x + l1 * Math.cos(t), y + dy + l1 * Math.sin(t)]]);
			hand(sc, pts);
		}
		out.push(sc.add({ tag, kind: 'suplimentară', family: 'suplimentare', variant: sc.cstyle, pos: p, path: pts, note: n }));
	});
	return out;
}

// ------------------------------------------------------------------ ALTERAȚII (x = centrul, y = rândul / spațiul notei)
// diez: 'tipar' | 'pix' | 'pix-rapid' (verticale înclinate inegale, o intersecție ruptă); bemol: 'tipar' | 'închis' |
// 'deschis' | 'umplut'; becar: 'tipar' | 'pix' (colțuri rotunjite)
function accidental(sc, tag, kind, x, y, variant) {
	const S = sc.S, r = sc.r, at = (dx, dy) => [x + dx * S, y + dy * S];
	sc.cv.as(tag);
	let holes = null;
	if (kind === 'diez') {
		if (variant === 'tipar') {
			print(sc, poly([at(-0.22, -1.25), at(-0.22, 1.35)]), 0.09);
			print(sc, poly([at(0.22, -1.35), at(0.22, 1.25)]), 0.09);
			print(sc, poly([at(-0.52, -0.32), at(0.52, -0.58)]), 0.24);
			print(sc, poly([at(-0.52, 0.58), at(0.52, 0.32)]), 0.24);
		} else {
			const rapid = variant === 'pix-rapid', t1 = (rapid ? r.range(6, 13) : r.range(-3, 3)) * DEG, t2 = (rapid ? r.range(2, 12) : r.range(-3, 3)) * DEG;
			const v = (cx, l0, l1, t) => poly([[x + cx * S - Math.sin(t) * l0 * S, y - Math.cos(t) * l0 * S], [x + cx * S + Math.sin(t) * l1 * S, y + Math.cos(t) * l1 * S]]);
			// (rapid: verticala din dreapta pornește sub orizontala de sus — intersecția ruptă)
			hand(sc, v(-0.2, rapid ? r.range(1.0, 1.25) : 1.2, rapid ? r.range(1.0, 1.4) : 1.25, t1));
			hand(sc, v(0.22, rapid ? 0.25 : 1.3, rapid ? r.range(1.2, 1.5) : 1.2, t2));
			hand(sc, poly([at(-0.55, -0.28), at(0.55, -0.55 + (rapid ? r.range(-0.12, 0.12) : 0))]));
			hand(sc, poly([at(-0.55, 0.55), at(0.55, 0.3 + (rapid ? r.range(-0.12, 0.12) : 0))]));
		}
	} else if (kind === 'bemol') {
		const top = at(-0.25, -2.0), foot = at(-0.25, 0.45);
		if (variant === 'tipar') {
			print(sc, poly([top, foot]), 0.1);
			print(sc, bez(foot, at(0.25, 0.1), at(0.75, -0.55), at(-0.25, -0.35)), (t) => 0.1 + 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.3)));
			holes = 1;
		} else {
			const v = poly([top, foot]);
			hand(sc, v);
			if (variant === 'închis') { hand(sc, bez(at(-0.25, -0.32), at(0.75, -0.75), at(0.6, 0.15), foot)); holes = 1; }
			else if (variant === 'deschis') { hand(sc, bez(at(-0.07, -0.42), at(0.75, -0.75), at(0.6, 0.15), foot)); holes = 0; }
			else { // umplut: bucla plină de cerneală
				const bowl = bez(at(-0.25, -0.32), at(0.7, -0.7), at(0.55, 0.12), foot);
				hand(sc, bowl);
				const cx = x + 0.15 * S, cy = y - 0.1 * S;
				sc.cv.region(cx - 0.7 * S, cy - 0.8 * S, cx + 0.8 * S, cy + 0.8 * S, (px, py) => inPoly(px, py, bowl));
				holes = 0;
			}
		}
	} else { // becar
		if (variant === 'tipar') {
			print(sc, poly([at(-0.25, -1.35), at(-0.25, 0.5)]), 0.09);
			print(sc, poly([at(0.25, -0.5), at(0.25, 1.35)]), 0.09);
			print(sc, poly([at(-0.25, -0.3), at(0.25, -0.5)]), 0.24);
			print(sc, poly([at(-0.25, 0.5), at(0.25, 0.3)]), 0.24);
			holes = 1;
		} else {
			const rr = (variant === 'pix-rapid' ? 0.18 : 0.1) * S;
			hand(sc, rounded([at(-0.25, -1.3), at(-0.25, 0.5), at(0.27, 0.3)], rr));
			hand(sc, rounded([at(-0.25, -0.28), at(0.25, -0.48), at(0.25, 1.3)], rr));
			holes = 1;
		}
	}
	return sc.add({ tag, kind, family: 'alterații', variant, x, y, holes });
}
function inPoly(x, y, P) {
	let c = false;
	for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
		const [xi, yi] = P[i], [xj, yj] = P[j];
		if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
	}
	return c;
}

// ------------------------------------------------------------------ CHEI (x = abscisa cheii, pe portativul scenei)
// sol: 'tipar' | 'buclă' (pix: o buclă în jurul lui L3 + verticala) | 'spirală' (pix: spirală simplă care urcă și coboară)
// fa: 'tipar' | 'pix'; do: 'tipar' | 'pix'
function posYc(sc, p, x) {
	if (p <= -2 || p >= 2 || Number.isInteger(p) || Number.isInteger(p * 2)) return sc.posY(p, x);
	const k = Math.floor(p + 2), f = p + 2 - k;
	return sc.lineY(k, x) * (1 - f) + sc.lineY(k + 1, x) * f;
}
function clef(sc, tag, kind, x, variant) {
	const S = sc.S, Y = (p) => posYc(sc, p, x), at = (dx, p) => [x + dx * S, Y(p)];
	sc.cv.as(tag);
	if (kind === 'cheie-sol') {
		if (variant === 'tipar' || variant === 'spirală') {
			// spirala din jurul lui L3 (pos 1), apoi urcarea, bucla de sus, coborârea până sub portativ, cârligul
			const c = at(0.1, 1), sp = [];
			for (let i = 0; i <= 80; i++) { const t = i / 80, a = -0.5 * Math.PI + t * 2.3 * Math.PI, rr = (0.18 + 0.72 * t) * S; sp.push([c[0] + rr * Math.cos(a) * 1.0, c[1] - rr * Math.sin(a) * 1.15]); }
			const e = sp[sp.length - 1];
			const up = bez(e, [e[0] + 0.2 * S, e[1] - 1.5 * S], at(0.85, -2.6), at(0.45, -3.9));
			const loop = bez(at(0.45, -3.9), at(0.2, -4.7), at(-0.35, -4.2), at(-0.05, -3.0));
			const down = bez(at(-0.05, -3.0), at(0.15, -1.2), at(0.3, 1.8), at(0.25, 3.4));
			const hook = bez(at(0.25, 3.4), at(0.2, 4.1), at(-0.45, 4.0), at(-0.35, 3.5));
			if (variant === 'tipar') {
				print(sc, sp, (t) => 0.1 + 0.22 * Math.sin(Math.PI * t));
				print(sc, up, (t) => 0.3 - 0.18 * t);
				print(sc, loop, 0.1);
				print(sc, down, (t) => 0.1 + 0.1 * Math.sin(Math.PI * t));
				print(sc, hook, 0.1);
				blob(sc, ...at(-0.32, 3.55), 0.24 * S, 0.22 * S);
			} else hand(sc, [...sp, ...up.slice(1), ...loop.slice(1), ...down.slice(1)]);
		} else { // buclă: verticala + o buclă mare în jurul lui L3 care o taie
			hand(sc, bez(at(0.35, -4.2), at(0.1, -2), at(0.05, 1.5), at(-0.1, 3.6)));
			hand(sc, arcPts(...at(0.0, 0.6), 0.8 * S, 1.25 * S, -0.5 * Math.PI, 1.42 * Math.PI, 0.15));
		}
	} else if (kind === 'cheie-fa') {
		const curve = [...bez(at(-0.35, -1), at(-0.2, -2.15), at(1.05, -2.15), at(0.95, -0.85)), ...bez(at(0.95, -0.85), at(0.9, 0.35), at(0.15, 1.25), at(-0.5, 1.8)).slice(1)];
		if (variant === 'tipar') {
			blob(sc, ...at(-0.32, -1), 0.3 * S, 0.3 * S);
			print(sc, curve, (t) => 0.1 + 0.24 * Math.sin(Math.PI * t));
			blob(sc, ...at(1.45, -1.5), 0.15 * S, 0.15 * S);
			blob(sc, ...at(1.45, -0.5), 0.15 * S, 0.15 * S);
		} else {
			hand(sc, arcPts(...at(-0.3, -1), 0.14 * S, 0.14 * S, 0, 2 * Math.PI), { wk: 1.6 });
			hand(sc, curve);
			dotPen(sc, ...at(1.45, -1.5));
			dotPen(sc, ...at(1.45, -0.5));
		}
	} else { // do (alto: centrul pe L2)
		const upper = [...bez(at(0.1, -0.05), at(0.55, -0.6), at(1.15, -0.95), at(0.9, -1.75)), ...bez(at(0.9, -1.75), at(0.65, -2.25), at(0.15, -2.1), at(0.35, -1.5)).slice(1)];
		const lower = upper.map(([px, py]) => [px, 2 * Y(0) - py]);
		if (variant === 'tipar') {
			print(sc, poly([at(-0.55, -2.05), at(-0.55, 2.05)]), 0.36);
			print(sc, poly([at(-0.15, -2.05), at(-0.15, 2.05)]), 0.1);
			print(sc, upper, (t) => 0.1 + 0.18 * Math.sin(Math.PI * t));
			print(sc, lower, (t) => 0.1 + 0.18 * Math.sin(Math.PI * t));
			blob(sc, ...at(0.38, -1.52), 0.17 * S, 0.17 * S);
			blob(sc, ...at(0.38, 1.52), 0.17 * S, 0.17 * S);
		} else {
			hand(sc, poly([at(-0.4, -2.1), at(-0.4, 2.1)]), { wk: 1.8 });
			hand(sc, poly([at(-0.05, -2.05), at(-0.05, 2.05)]));
			hand(sc, upper);
			hand(sc, lower);
		}
	}
	return sc.add({ tag, kind, family: 'chei', variant, x });
}
function dotPen(sc, x, y) { const a = 0.07 * sc.S; sc.cv.pen(poly([[x - a, y], [x + a, y + 0.02 * sc.S]]), 1.8 * sc.w); }

// ------------------------------------------------------------------ ARCUȘE, ACCENT, MARCATO, LEGATO, FURCULIȚĂ
// (x, y) = centrul simbolului
function mark(sc, tag, kind, x, y, variant, extra = {}) {
	const S = sc.S, r = sc.r, at = (dx, dy) => [x + dx * S, y + dy * S], pr = variant === 'tipar';
	const rapid = isRapid(sc);
	sc.cv.as(tag);
	let family = 'articulații';
	if (kind === 'arcuș-jos') { // ⊓
		family = 'arcușe';
		const hl = rapid ? r.range(0.45, 0.6) : 0.55, hr = rapid ? r.range(0.45, 0.62) : 0.55, ll = rapid ? r.range(0.55, 0.95) : 0.8, lr = rapid ? r.range(0.5, 0.95) : 0.8;
		if (pr) {
			print(sc, poly([at(-0.55, -0.38), at(0.55, -0.38)]), 0.28);
			print(sc, poly([at(-0.5, -0.38), at(-0.5, 0.42)]), 0.09);
			print(sc, poly([at(0.5, -0.38), at(0.5, 0.42)]), 0.09);
		} else hand(sc, rounded([at(-hl, -0.38 + ll), at(-hl, -0.38), at(hr, -0.38), at(hr, -0.38 + lr)], (rapid ? 0.25 : 0.1) * S));
	} else if (kind === 'arcuș-sus') { // V
		family = 'arcușe';
		if (pr) { print(sc, poly([at(-0.42, -0.55), at(0, 0.6)]), 0.09); print(sc, poly([at(0.42, -0.55), at(0, 0.6)]), 0.2); }
		else {
			const lx = rapid ? r.range(0.3, 0.5) : 0.42, rx = rapid ? r.range(0.3, 0.5) : 0.42, ly = rapid ? r.range(-0.7, -0.4) : -0.55;
			hand(sc, rounded([at(-lx, ly), at(0, 0.6), at(rx, -0.55)], (rapid ? 0.12 : 0.04) * S));
		}
	} else if (kind === 'accent') { // >
		const h = extra.h || 0.32, L = extra.L || 0.55;
		if (pr) print(sc, poly([at(-L, -h), at(L, 0), at(-L, h)]), 0.11);
		else hand(sc, rounded([at(-L, -h + (rapid ? r.range(-0.08, 0.08) : 0)), at(L, 0), at(-L + (rapid ? r.range(0, 0.25) : 0), h)], (rapid ? 0.08 : 0.03) * S));
	} else if (kind === 'marcato') { // ∧
		if (pr) { print(sc, poly([at(-0.4, 0.42), at(0, -0.45)]), 0.1); print(sc, poly([at(0, -0.45), at(0.4, 0.42)]), 0.22); }
		else hand(sc, rounded([at(-0.38, 0.42), at(0, -0.45), at(0.4 + (rapid ? r.range(-0.1, 0.1) : 0), 0.4)], (rapid ? 0.1 : 0.03) * S));
	} else if (kind === 'legato' || kind === 'legato-tie') { // de la extra.a la extra.b, arcuit cu extra.h (semn: + jos)
		const [a, b] = [extra.a, extra.b], h = extra.h, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
		const pts = bez(a, [a[0] + (mx - a[0]) * 0.4, my + h * 1.3], [b[0] - (b[0] - mx) * 0.4, my + h * 1.3], b, 64);
		if (pr) print(sc, pts, (t) => 0.05 + 0.15 * Math.sin(Math.PI * t));
		else hand(sc, pts);
		return sc.add({ tag, kind, family, variant, x: mx, y: my, path: pts, notes: extra.notes });
	} else if (kind === 'crescendo') { // < scurt: din vârf (stânga) spre deschidere (dreapta)
		const L = extra.L || 1.6, o = extra.o || 0.4;
		if (pr) { print(sc, poly([at(-L / 2, 0), at(L / 2, -o)]), 0.09); print(sc, poly([at(-L / 2, 0), at(L / 2, o)]), 0.09); }
		else { hand(sc, poly([at(-L / 2, 0), at(L / 2, -o)])); hand(sc, poly([at(-L / 2 + (rapid ? 0.12 : 0.03), 0.02), at(L / 2, o)])); }
	}
	return sc.add({ tag, kind, family, variant, x, y });
}

module.exports = { DEG, isPrint, isRapid, bez, poly, rounded, arcPts, jitter, rot, hand, print, blob, flag, dot, whole, rest, ledgers, accidental, clef, mark, inPoly };
