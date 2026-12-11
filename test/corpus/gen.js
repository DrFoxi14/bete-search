/* Corpus de tortură IDSR (scratch) — scene complete (portativ, bare, note, măsuri 4/4) cu ADEVĂRUL S0 declarat la
   construcție, pentru cele 3 valuri de simboluri, fiecare în 4 stiluri. Determinist: seed = hash(VERSION | id).
     node gen.js [--png] [--only=F3] [--s0]   → PNG-uri în corpus/png/, verificarea S0 (topologia declarată)
   Familii: F1 grinzi · F2 steaguri · F3 puncte · F4 întregi · F5 pauze · F6 suplimentare · F7 alterații ·
            F8s/F8f/F8d chei (sol/fa/do) · F9 arcușe · F10 articulații */
'use strict';
const fs = require('fs');
const path = require('path');
const { PenCanvas, makeRng, hashSeed, handPath, pressure, inkTopology, writePNG } = require('./lib/synth.js');
const { Score } = require('./lib/scenes.js');
const D = require('./lib/draw.js');

const VERSION = 'sym-corpus-v1';
const STYLES = ['tipar-curat', 'tipar-greu', 'mână-îngrijit', 'mână-rapid'];
const SEEDS = +(process.env.SYM_SEEDS || 3);

// ------------------------------------------------------------------ scena
function newScore(id, cstyle, L) {
	const r = makeRng(VERSION, id), S = r.range(11, 16);
	const sc = Object.create(Score.prototype);
	const pix = !cstyle.startsWith('tipar');
	Object.assign(sc, { id, r, S, cstyle, style: pix ? 'pix' : 'tipar', w: pix ? S * r.range(0.10, 0.14) : null, paths: [], handStrokes: false });
	sc.X0 = 2.5 * S + r(); sc.X1 = sc.X0 + L * S; sc.ymid = 7.5 * S + r();
	sc.cv = new PenCanvas(Math.ceil(sc.X1 + 2.5 * S), Math.ceil(15 * S));
	sc.truth = { id, S, w: sc.w, style: cstyle, symbols: [], staff: [], bars: [], heads: [], stems: [], beams: [], touches: [], ambiguous: [], ambiguousHeads: [], syms: [], measures: [] };
	const add0 = sc.add.bind(sc);
	sc.add = (sym, list) => { add0(sym, list); if (sym.family) sc.truth.syms.push(sym); return sym; };
	return sc;
}
// portativul: drept (tipar, mână-îngrijit) sau tras repede (tremur, arc comun, apăsare)
function staff(sc) {
	if (sc.cstyle !== 'mână-rapid') return sc.staffStraight();
	const S = sc.S, r = sc.r, B = r.sign() * r.range(0.05, 0.15) * S;
	for (let k = 0; k < 5; k++) {
		const y = sc.ymid + (k - 2) * S, path = handPath(r, [sc.X0, y], [sc.X1, y], { bow: B * (1 + r.range(-0.2, 0.2)), wobble: 0.03 * S });
		sc.cv.as('L' + k).pen(path, pressure(r, path.length, sc.w, 0.8, 1.2));
		sc.paths.push(path);
		sc.add({ tag: 'L' + k, kind: 'linie', k, path }, sc.truth.staff);
	}
}
const stemOpts = (sc, beamed) => (sc.cstyle === 'mână-rapid' ? { tilt: beamed ? [1, 5] : [4, 13], bow: 0.12, wobble: 0.04, press: [0.65, 1.4] } : sc.cstyle === 'mână-îngrijit' ? { tilt: [0, 4], wobble: 0.02, press: [0.85, 1.15] } : {});
const flagVariant = (sc, i) => (sc.cstyle.startsWith('tipar') ? 'tipar-curb' : sc.cstyle === 'mână-îngrijit' ? ['pix-curb', 'drept'][i % 2] : ['unghiular', 'cârlig', 'drept'][i % 3]);
const dotVariant = (sc, i) => (sc.cstyle.startsWith('tipar') ? 'tipar' : sc.cstyle === 'mână-îngrijit' ? 'pix' : ['pix', 'pix-liniuță'][i % 2]);

// o notă: cap (+ linii suplimentare), tijă, steaguri, punct, alterație, articulație. ev: { n, u, pos, fill, dir, flags,
// dots, acc, accV, beam, levels, ext }
function note(sc, ev, ctx) {
	const S = sc.S, x = sc.ux(ev.u);
	if (Math.abs(ev.pos) >= 3) ctx.ledgers.push(...D.ledgers(sc, ev.n, x, ev.pos));
	const side = ev.dir === 'sus' ? 'dreapta' : 'stânga';
	const kind = ev.fill === 'plin' ? 'plin' : sc.style === 'tipar' ? 'gravat' : 'inel';
	const H = sc.head({ n: ev.n, u: ev.u, pos: ev.pos }, kind, side);
	const o = Object.assign({}, stemOpts(sc, !!ev.beam));
	const extra = 0.75 * Math.max(0, (ev.flags || 0) - 1);
	if (ev.endAt) o.endAt = ev.endAt;
	else if (extra) o.endAt = (xx) => sc.posY(ev.pos + (ev.dir === 'sus' ? -(3.5 + extra) : 3.5 + extra), xx);
	const st = sc.stem(ev.n, H, ev.dir, side, o);
	for (let k = 0; k < (ev.flags || 0); k++) {
		const F = D.flag(sc, `F${ev.n}.${k}`, st, k, ev.flagV || flagVariant(sc, ctx.flagI++));
		sc.truth.touches.push([F.tag, st.tag]);
		if (k > 0 && ev.flagV === 'tipar-curb') {} // (steagurile tipografice consecutive se pot atinge: S0 le declară din cerneală)
	}
	if (ev.dots) {
		const dy = Number.isInteger(ev.pos) ? -0.5 : 0, dx = 1.12 + (ev.dir === 'sus' ? 0.2 : 0);
		const P = D.dot(sc, `P${ev.n}`, 'punct', H.cx + dx * S, sc.posY(ev.pos + dy, H.cx + dx * S), ev.dotV || dotVariant(sc, ctx.dotI++));
		P.note = ev.n;
	}
	if (ev.stacc) { // staccato: pe partea opusă tijei, în spațiul următor
		const off = (Number.isInteger(ev.pos) ? 1.5 : 1) * (ev.dir === 'sus' ? 1 : -1);
		const P = D.dot(sc, `K${ev.n}`, 'staccato', H.cx, sc.posY(ev.pos + off, H.cx), dotVariant(sc, ctx.dotI++));
		P.note = ev.n;
	}
	if (ev.acc) {
		const A = D.accidental(sc, `A${ev.n}`, ev.acc, H.cx - 1.6 * S, H.cy, ev.accV);
		A.note = ev.n; A.pos = ev.pos;
	}
	ev.H = H; ev.st = st;
	const dur = (ev.fill === 'plin' ? 1 / 2 ** ((ev.levels || 0) + (ev.flags || 0)) : 2) * (ev.dots ? 1.5 : 1);
	return { n: ev.n, stem: st.tag, head: H.tag, dur, u: ev.u, lv: (ev.levels || 0) + (ev.flags || 0), fill: ev.fill };
}

// grupul de grinzi: stems (ordinea u), levels[i] = câte grinzi are tija i; linia grinzilor comună (dreaptă, panta mică)
function beamGroup(sc, gtag, evs) {
	const S = sc.S, r = sc.r, up = evs[0].dir === 'sus', g = up ? 1 : -1, print = sc.style === 'tipar';
	const L = Math.max(...evs.map((e) => e.levels));
	const sp = (print ? 0.75 : r.range(0.6, 0.8)) * S, ext = 3.5 + 0.75 * (L - 1);
	const xs = evs.map((e) => sc.ux(e.u) + (up ? 0.6 : -0.6) * S);
	const slope = r.range(-0.06, 0.06);
	// y0: toate tijele au cel puțin lungimea obișnuită (ext pași de la cap)
	let y0 = up ? Infinity : -Infinity;
	evs.forEach((e, i) => { const yStd = sc.posY(e.pos - g * ext, xs[i]) - slope * (xs[i] - xs[0]); y0 = up ? Math.min(y0, yStd) : Math.max(y0, yStd); });
	if (evs.yShift) y0 += evs.yShift * S;
	const lineY = (x) => y0 + slope * (x - xs[0]);
	for (const e of evs) e.endAt = lineY;
	return { draw(notes) {
		const stems = evs.map((e) => e.st), wd = print ? 0.48 * S : null, beams = [];
		for (let l = 1; l <= L; l++) {
			// rulările de tije consecutive cu ≥ l grinzi
			let i = 0;
			while (i < stems.length) {
				if (evs[i].levels < l) { i++; continue; }
				let j = i;
				while (j + 1 < stems.length && evs[j + 1].levels >= l) j++;
				const tag = `G${gtag}.${l}.${i}`, off = g * (l - 1) * sp;
				let a = stems[i].end, b = stems[j].end, touched = stems.slice(i, j + 1);
				if (i === j) { // ciot (grindă fracționară): 1 S spre vecinul din grup
					const dir = i + 1 < stems.length ? 1 : -1;
					b = [a[0] + dir * 1.0 * S, lineY(a[0] + dir * 1.0 * S)];
					if (dir < 0) [a, b] = [b, a];
				}
				const xAt = (s, yy) => { const p = s.path; for (let q = 1; q < p.length; q++) if ((p[q - 1][1] - yy) * (p[q][1] - yy) <= 0) { const t = (yy - p[q - 1][1]) / ((p[q][1] - p[q - 1][1]) || 1); return p[q - 1][0] + t * (p[q][0] - p[q - 1][0]); } return null; };
				const ya = lineY(a[0]) + off, yb = lineY(b[0]) + off;
				const xa = i === j && a !== stems[i].end ? a[0] : xAt(stems[i], ya), xb = i === j && b !== stems[j].end ? b[0] : xAt(stems[j], yb);
				a = [xa !== null ? xa : a[0], ya]; b = [xb !== null ? xb : b[0], yb];
				sc.cv.as(tag);
				let pth;
				if (print) {
					const e = 0.05 * S, Lb = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / Lb, uy = (b[1] - a[1]) / Lb, o2 = g * 0.4 * wd;
					pth = handPath(r, [a[0] - ux * e, a[1] + o2 - uy * e], [b[0] + ux * e, b[1] + o2 + uy * e]);
					sc.cv.pen(pth, wd);
				} else {
					pth = handPath(r, a, b, sc.cstyle === 'mână-rapid' ? { wobble: 0.035 * S } : { wobble: 0.02 * S });
					sc.cv.pen(pth, pressure(r, pth.length, sc.w, sc.cstyle === 'mână-rapid' ? 0.65 : 0.85, sc.cstyle === 'mână-rapid' ? 1.4 : 1.15));
				}
				const B = sc.add({ tag, kind: 'grindă', path: pth, level: l, stems: touched.map((s) => s.tag), stub: i === j, family: 'grinzi', variant: sc.cstyle }, sc.truth.beams);
				for (const s of touched) { s.beams.push(tag); s.beamCount = Math.max(s.beamCount, l); sc.truth.touches.push([tag, s.tag]); }
				beams.push(B);
				i = j + 1;
			}
		}
		return beams;
	} };
}

// ------------------------------------------------------------------ măsurile: evenimente → desen + adevărul Stratului 4
// ev.t: 'n' notă · 'r' pauză (kind, v) · 'w' întreagă (v, gap) · 'c' cheie (kind, v) · 'm' semn (kind, v, on: nota, side)
function scene(id, family, cstyle, measures, opts = {}) {
	const L = measures.reduce((s, m) => s + m.L, 0);
	const sc = newScore(id, cstyle, L);
	staff(sc);
	const bars = [0];
	for (const m of measures) bars.push(bars[bars.length - 1] + m.L);
	bars.forEach((u, i) => sc.bar('B' + i, u));
	const ctx = { flagI: 0, dotI: 0, ledgers: [] };
	const byN = new Map();
	let u0 = 0;
	measures.forEach((m, mi) => {
		const evs = m.ev.map((e) => Object.assign({}, e, { u: e.u + u0, n: e.n || `m${mi}${e.t}${e.u}` }));
		// grupele de grinzi (înainte de tije: capetele lor libere stau pe linia grinzii)
		const groups = new Map();
		for (const e of evs) if (e.beam) { if (!groups.has(e.beam)) groups.set(e.beam, []); groups.get(e.beam).push(e); }
		const G = [...groups].map(([b, es]) => { if (m.yShift && m.yShift[b] !== undefined) es.yShift = m.yShift[b]; return [b, beamGroup(sc, `${mi}${b}`, es)]; });
		const notes = [];
		for (const e of evs) {
			byN.set(e.n, e);
			if (e.t === 'n') notes.push(note(sc, e, ctx));
			else if (e.t === 'r') { const R = D.rest(sc, `R${e.n}`, e.kind, sc.ux(e.u), e.v); notes.push({ n: e.n, rest: R.tag, dur: { 'pauză-4': 4, 'pauză-2': 2, 'pauză-1': 1, 'pauză-½': 0.5, 'pauză-¼': 0.25 }[e.kind], u: e.u }); }
			else if (e.t === 'w') { const x = sc.ux(e.u); if (Math.abs(e.pos) >= 3) ctx.ledgers.push(...D.ledgers(sc, e.n, x, e.pos)); const W = D.whole(sc, `W${e.n}`, x, sc.posY(e.pos, x), e.v, e.gap); W.pos = e.pos; notes.push({ n: e.n, whole: W.tag, dur: 4, u: e.u }); }
			else if (e.t === 'c') D.clef(sc, `Q${e.n}`, e.kind, sc.ux(e.u), e.v);
		}
		for (const [, g] of G) g.draw(notes);
		// semnele (după note: au nevoie de capete / tije)
		for (const e of evs) if (e.t === 'm') mark(sc, e, byN);
		const barL = 'B' + mi, barR = 'B' + (mi + 1);
		sc.truth.measures.push({ bars: [barL, barR], closed: true, notes: notes.sort((a, b) => a.u - b.u).map(({ n, stem, head, rest: rr, whole: ww, dur, lv, fill }) => ({ n, stem, head, rest: rr, whole: ww, dur, lv, fill })) });
		u0 += m.L;
	});
	if (opts.specks) specks(sc, opts.specks);
	sc.truth.meter = '4/4'; sc.truth.tuplets = [];
	return finish(sc, family);
}
// semnele legate de note: arcușe / accent / marcato deasupra (sau dedesubt), legato între două note, furculiță sub portativ
function mark(sc, e, byN) {
	const S = sc.S, A = byN.get(e.on), v = sc.cstyle.startsWith('tipar') ? 'tipar' : 'pix';
	if (e.kind === 'legato' || e.kind === 'legato-tie') {
		const B = byN.get(e.to), sgn = e.below ? 1 : -1;
		const pa = [A.H.cx + (e.kind === 'legato-tie' ? 0.55 : 0.1) * S, A.H.cy + sgn * 0.75 * S], pb = [B.H.cx - (e.kind === 'legato-tie' ? 0.55 : 0.1) * S, B.H.cy + sgn * 0.75 * S];
		const M = D.mark(sc, `M${e.n}`, e.kind, 0, 0, v, { a: pa, b: pb, h: sgn * (e.kind === 'legato-tie' ? 0.35 : 0.75) * S, notes: [A.n, B.n] });
		return M;
	}
	if (e.kind === 'crescendo') {
		const x = sc.ux(e.u), y = sc.posY(e.pos || 4.2, x);
		return D.mark(sc, `M${e.n}`, e.kind, x, y, v, { L: e.L, o: e.o });
	}
	// deasupra notei: peste capătul liber al tijei (sus) sau peste cap (jos), cu 1.2 S de spațiu liber; minim deasupra portativului
	const x = A.H.cx, top = Math.min(A.st.end[1], A.H.cy - 0.5 * S, sc.lineY(0, x)) - 1.25 * S;
	const bot = Math.max(A.st.end[1], A.H.cy + 0.5 * S, sc.lineY(4, x)) + 1.25 * S;
	const y = e.below ? bot : top;
	const M = D.mark(sc, `M${e.n}`, e.kind, x, y, v, e.kind === 'accent' && e.L ? { L: e.L, h: e.h } : {});
	M.note = A.n;
	return M;
}
// pete de zgomot (contra-martori): discuri mici, în portativ, departe de orice altă cerneală
function specks(sc, n) {
	const S = sc.S, r = sc.r, tags = [...sc.cv.ops.keys()];
	let placed = 0;
	for (let tries = 0; tries < 400 && placed < n; tries++) {
		const x = sc.X0 + r.range(1.5, (sc.X1 - sc.X0) / S - 1.5) * S, y = sc.ymid + r.range(-2.6, 2.6) * S;
		let clear = true;
		for (const t of tags) {
			if (/^L\d$/.test(t)) continue;
			for (let a = 0; a < 16 && clear; a++) { const ang = a * Math.PI / 8; for (const rr of [0, 0.4, 0.8]) if (sc.cv.has(t, x + rr * S * Math.cos(ang), y + rr * S * Math.sin(ang))) { clear = false; break; } }
			if (!clear) break;
		}
		// (nici pe o linie de portativ: o pată pe linie ar fi lipită de ea)
		for (let k = 0; k < 5 && clear; k++) if (Math.abs(sc.lineY(k, x) - y) < 0.35 * S) clear = false;
		if (!clear) continue;
		D.dot(sc, `Z${placed}`, 'pată', x, y, 'pată');
		placed++;
	}
}

// ------------------------------------------------------------------ finalizarea: tipar-greu (rotire, sângerare, contrast), randare
function finish(sc, family) {
	const T = sc.truth;
	T.family = family;
	let cv = sc.cv, rot = 0;
	if (sc.cstyle === 'tipar-greu') {
		const r = sc.r;
		rot = r.sign() * r.range(0.8, 2.5) * D.DEG;
		const c = [cv.w / 2, cv.h / 2], fwd = (p) => D.rot(p, c, rot), inv = (x, y) => D.rot([x, y], c, -rot);
		const nc = new PenCanvas(cv.w, cv.h);
		for (const [tag, ops] of cv.ops) {
			nc.as(tag);
			for (const op of ops) {
				const cs = [[op.bx0, op.by0], [op.bx1, op.by0], [op.bx0, op.by1], [op.bx1, op.by1]].map(fwd);
				const xs = cs.map((q) => q[0]), ys = cs.map((q) => q[1]);
				nc._fill(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y) => { const q = inv(x, y); return op.inside(q[0], q[1]); });
			}
		}
		nc.cur = null;
		const mapSym = (s) => {
			for (const f of ['path', 'contour']) if (s[f]) s[f] = s[f].map(fwd);
			if (Array.isArray(s.end)) s.end = fwd(s.end);
			if (typeof s.cx === 'number') { const q = fwd([s.cx, s.cy]); s.cx = q[0]; s.cy = q[1]; }
			if (typeof s.x === 'number' && typeof s.y === 'number') { const q = fwd([s.x, s.y]); s.x = q[0]; s.y = q[1]; }
			if (s.region) { const f = s.region; s.region = (x, y) => { const q = inv(x, y); return f(q[0], q[1]); }; }
		};
		for (const s of T.symbols) mapSym(s);
		cv = nc;
	}
	const seed = hashSeed(VERSION + '|zgomot|' + sc.id);
	let gray;
	if (sc.cstyle === 'tipar-greu') {
		const r = sc.r, ink = r.range(0.1, 0.3), bg = r.range(0.82, 0.93);
		const g0 = cv.render({ bg: 1, ink: 0, noise: 0, seed });
		const W = cv.w, H = cv.h, t = new Float32Array(W * H);
		// sângerarea: acoperirea netezită 3×3, apoi îngroșată (cerneala se întinde în hârtie)
		for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
			let s = 0, k = 0;
			for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
				const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
				const wgt = (dx ? 1 : 2) * (dy ? 1 : 2); s += wgt * (1 - g0[yy * W + xx]); k += wgt;
			}
			t[y * W + x] = Math.min(1, 1.15 * Math.pow(s / k, 0.6));
		}
		let st = seed >>> 0;
		const rnd = () => { st ^= st << 13; st >>>= 0; st ^= st >>> 17; st ^= st << 5; st >>>= 0; return st / 4294967296; };
		const gauss = () => { const u = Math.max(1e-12, rnd()), v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
		const gx = r.range(-0.05, 0.05), gy = r.range(-0.03, 0.03);
		gray = new Float32Array(W * H);
		for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
			const b = bg + gx * (x / W - 0.5) + gy * (y / H - 0.5), v = b + (ink - b) * t[y * W + x] + 0.022 * gauss();
			gray[y * W + x] = Math.round(Math.max(0, Math.min(1, v)) * 255) / 255;
		}
	} else gray = cv.render({ bg: 0.95, ink: 0.06, noise: 0.01, seed });
	T.rotDeg = +(rot / D.DEG).toFixed(2);
	return { id: sc.id, family, style: sc.cstyle, cv, gray, w: cv.w, h: cv.h, truth: T };
}

// ------------------------------------------------------------------ familiile (programele măsurilor, în S de la bara stângă)
const n = (u, pos, dir, x) => Object.assign({ t: 'n', u, pos, dir, fill: 'plin' }, x || {});
const half = (u, pos, dir, x) => Object.assign({ t: 'n', u, pos, dir, fill: 'gol' }, x || {});
const pick = (sc, arr, i) => arr[i % arr.length];

const FAMILIES = {
	// Valul 1 · grinzi duble / șaisprezecimi / 32-imi (D-S1-2: grinzile interioare trec prin liniile portativului)
	F1: (st, k) => [
		{ L: 26, ev: [
			n(2.5, 1, 'sus', { beam: 'a', levels: 2 }), n(4.5, 0.5, 'sus', { beam: 'a', levels: 2 }), n(6.5, 1.5, 'sus', { beam: 'a', levels: 2 }), n(8.5, 1, 'sus', { beam: 'a', levels: 2 }),
			n(11.5, -1, 'jos', { beam: 'b', levels: 1 }), n(13.5, -0.5, 'jos', { beam: 'b', levels: 1 }),
			n(16.5, -1.5, 'jos', { beam: 'c', levels: 2 }), n(18.5, -1, 'jos', { beam: 'c', levels: 2 }), n(20.5, -0.5, 'jos', { beam: 'c', levels: 1 }),
			n(23.5, 0.5, 'sus'),
		], yShift: k % 2 ? { a: 1.1 } : {} },
		{ L: 27, ev: [
			n(2.5, 0.5, 'sus', { beam: 'd', levels: 3 }), n(4.3, 1, 'sus', { beam: 'd', levels: 3 }), n(6.1, 0.5, 'sus', { beam: 'd', levels: 3 }), n(7.9, 0, 'sus', { beam: 'd', levels: 3 }), n(9.7, 0.5, 'sus', { beam: 'd', levels: 2 }), n(11.5, 1, 'sus', { beam: 'd', levels: 2 }),
			n(14.5, -1, 'jos', { beam: 'e', levels: 1 }), n(16.5, -0.5, 'jos', { beam: 'e', levels: 2 }), n(18.5, -1.5, 'jos', { beam: 'e', levels: 2 }),
			half(22.5, -1, 'jos'),
		] },
	],
	// Valul 1 · steaguri (1, 2, 3), sus și jos
	F2: (st, k) => [
		{ L: 22, ev: [half(2.5, -1, 'jos'), n(6, 0.5, 'sus'), n(9, 1, 'sus', { flags: 1 }), n(12, -1, 'jos', { flags: 2 }), n(15.5, 1.5, 'sus', { flags: 3 }), n(19, -1.5, 'jos', { flags: 3 })] },
		{ L: 22, ev: [n(2.5, 1, 'sus', { flags: 1 }), n(5.5, -1, 'jos', { flags: 1 }), n(8.5, 0.5, 'sus', { flags: 2 }), n(11.5, -0.5, 'jos', { flags: 2 }), half(15, 1, 'sus'), n(19, -1.5, 'jos', { flags: 1 })] },
	],
	// Valul 1 · puncte de prelungire + contra-martori (staccato, pete)
	F3: (st, k) => [
		{ L: 16, ev: [half(3, 0, 'sus', { dots: 1 }), n(10.5, -0.5, 'jos', { stacc: true })] },
		{ L: 22, ev: [n(2.5, 0.5, 'sus', { dots: 1 }), n(7.5, 1, 'sus', { flags: 1 }), n(11, -1, 'jos', { stacc: true }), n(15.5, 0.5, 'sus', { stacc: true }), n(19, -1, 'jos', { dots: k % 2 ? 0 : 0 })] },
		{ L: 18, ev: [n(3, 1, 'sus', { dots: 1 }), n(7.5, -1.5, 'jos', { flags: 1 }), half(11.5, -0.5, 'jos', { stacc: true })] },
	],
	// Valul 1 · note întregi (tipar / inel / deschis / turtit) + o măsură de control
	F4: (st, k) => {
		const v = st.startsWith('tipar') ? ['tipar', 'tipar-turtit', 'tipar'] : st === 'mână-îngrijit' ? ['inel', 'turtit', 'inel'] : ['deschis', 'inel', 'turtit'];
		return [
			{ L: 10, ev: [{ t: 'w', u: 5, pos: [0, -1, 1][k % 3], v: v[0], gap: 2 }] },
			{ L: 10, ev: [{ t: 'w', u: 5, pos: [0.5, -0.5, 1.5][k % 3], v: v[1], gap: 2.5 }] },
			{ L: 10, ev: [{ t: 'w', u: 5, pos: [-1.5, 1.5, -0.5][k % 3], v: v[2], gap: 1.5 }] },
			{ L: 12, ev: [half(3, -1, 'jos'), half(8, 1, 'sus')] },
		];
	},
	// Valul 1 · pauze: întreagă, doime, pătrime (3 alografe de mână), optime, șaisprezecime
	F5: (st, k) => {
		const P = st.startsWith('tipar'), q = P ? ['tipar', 'tipar'] : ['Z', '3'], blk = P ? 'tipar' : st === 'mână-îngrijit' ? 'pix-plin' : 'pix-rapid', fl = P ? 'tipar' : st === 'mână-îngrijit' ? 'pix' : 'pix-rapid';
		return [
			{ L: 10, ev: [{ t: 'r', u: 5, kind: 'pauză-4', v: blk }] },
			{ L: 14, ev: [{ t: 'r', u: 3, kind: 'pauză-2', v: blk }, { t: 'r', u: 7, kind: 'pauză-1', v: q[k % 2] }, n(10.5, 0.5, 'sus')] },
			{ L: 24, ev: [{ t: 'r', u: 2.5, kind: 'pauză-½', v: fl }, n(5.5, 1, 'sus', { flags: 1 }), { t: 'r', u: 9, kind: 'pauză-¼', v: fl }, n(12, -1, 'jos', { flags: 2 }), { t: 'r', u: 15.5, kind: 'pauză-1', v: q[(k + 1) % 2] }, { t: 'r', u: 18.5, kind: 'pauză-½', v: fl }, n(21.5, 0.5, 'sus')] },
		];
	},
	// Valul 2 · linii suplimentare (1–3, deasupra / dedesubt)
	F6: (st, k) => [
		{ L: 18, ev: [n(3, -3, 'jos'), n(7, -3.5, 'jos'), n(11, -4, 'jos'), n(15, -5, 'jos')] },
		{ L: 18, ev: [n(3, 3, 'sus'), n(7, 3.5, 'sus'), n(11, 4, 'sus'), n(15, [5, 4.5, 5][k % 3], 'sus')] },
	],
	// Valul 2 · alterații ♯ ♭ ♮ (variante pe stil)
	F7: (st, k) => {
		const P = st.startsWith('tipar'), sh = P ? 'tipar' : st === 'mână-rapid' ? 'pix-rapid' : 'pix', fl = P ? ['tipar', 'tipar', 'tipar'] : ['închis', 'deschis', 'umplut'], na = P ? 'tipar' : st === 'mână-rapid' ? 'pix-rapid' : 'pix';
		return [
			{ L: 20, ev: [n(4, 0.5, 'sus', { acc: 'diez', accV: sh }), n(8.5, -1, 'jos', { acc: 'bemol', accV: fl[k % 3] }), n(13, 1, 'sus', { acc: 'becar', accV: na }), n(17.5, -0.5, 'jos', { acc: 'diez', accV: sh })] },
			{ L: 20, ev: [n(4, 0, 'sus', { acc: 'bemol', accV: fl[(k + 1) % 3] }), n(8.5, 1.5, 'sus', { acc: 'diez', accV: sh }), n(13, -1.5, 'jos', { acc: 'becar', accV: na }), n(17.5, 0.5, 'sus', { acc: 'bemol', accV: fl[(k + 2) % 3] })] },
		];
	},
	// Valul 2 · chei (sol / fa / do), la începutul primei măsuri
	F8s: (st, k) => [{ L: 22, ev: [{ t: 'c', u: 2, kind: 'cheie-sol', v: st.startsWith('tipar') ? 'tipar' : ['buclă', 'spirală'][k % 2] }, n(7, 0.5, 'sus'), n(10.5, -1, 'jos'), n(14, 1, 'sus'), n(17.5, -0.5, 'jos')] }],
	F8f: (st, k) => [{ L: 22, ev: [{ t: 'c', u: 1.8, kind: 'cheie-fa', v: st.startsWith('tipar') ? 'tipar' : 'pix' }, n(7, 0.5, 'sus'), n(10.5, -1, 'jos'), n(14, 1, 'sus'), n(17.5, -0.5, 'jos')] }],
	F8d: (st, k) => [{ L: 22, ev: [{ t: 'c', u: 2, kind: 'cheie-do', v: st.startsWith('tipar') ? 'tipar' : 'pix' }, n(7, 0.5, 'sus'), n(10.5, -1, 'jos'), n(14, 1, 'sus'), n(17.5, -0.5, 'jos')] }],
	// Valul 3 · arcușe ⊓ / V
	F9: (st, k) => [
		{ L: 18, ev: [n(3, -0.5, 'jos', { n: 'a1' }), n(7, 0, 'jos', { n: 'a2' }), n(11, -1, 'jos', { n: 'a3' }), n(15, 0.5, 'jos', { n: 'a4' }),
			{ t: 'm', u: 3, n: 'v1', kind: 'arcuș-jos', on: 'a1' }, { t: 'm', u: 7, n: 'v2', kind: 'arcuș-sus', on: 'a2' }, { t: 'm', u: 11, n: 'v3', kind: 'arcuș-jos', on: 'a3' }, { t: 'm', u: 15, n: 'v4', kind: 'arcuș-sus', on: 'a4' }] },
		{ L: 18, ev: [n(3, 1, 'sus', { n: 'b1' }), n(7, 0.5, 'sus', { n: 'b2' }), n(11, 1.5, 'sus', { n: 'b3' }), n(15, 1, 'sus', { n: 'b4' }),
			{ t: 'm', u: 3, n: 'v5', kind: 'arcuș-sus', on: 'b1' }, { t: 'm', u: 7, n: 'v6', kind: 'arcuș-jos', on: 'b2' }, { t: 'm', u: 11, n: 'v7', kind: 'arcuș-sus', on: 'b3' }, { t: 'm', u: 15, n: 'v8', kind: 'arcuș-jos', on: 'b4' }] },
	],
	// Valul 3 · accent > / marcato ∧ / legato / tie / furculiță scurtă
	F10: (st, k) => [
		{ L: 18, ev: [n(3, -0.5, 'jos', { n: 'c1' }), n(7, 1, 'sus', { n: 'c2' }), n(11, -1, 'jos', { n: 'c3' }), n(15, 0.5, 'sus', { n: 'c4' }),
			{ t: 'm', n: 'x1', kind: 'accent', on: 'c1' }, { t: 'm', n: 'x2', kind: 'marcato', on: 'c2' }, { t: 'm', n: 'x3', kind: 'marcato', on: 'c3' }, { t: 'm', n: 'x4', kind: 'accent', on: 'c4', below: true }] },
		{ L: 22, ev: [n(3, 0.5, 'jos', { n: 'd1' }), n(7.5, 0.5, 'jos', { n: 'd2' }), n(12, -0.5, 'jos', { n: 'd3' }), n(17, 0, 'jos', { n: 'd4' }),
			{ t: 'm', n: 'x5', kind: 'legato-tie', on: 'd1', to: 'd2' }, { t: 'm', n: 'x6', kind: 'legato', on: 'd3', to: 'd4' },
			{ t: 'm', n: 'x7', kind: 'crescendo', u: 4.5, pos: 4.6, L: 2.4, o: 0.38 }, { t: 'm', n: 'x8', kind: 'accent', on: 'd3', below: true }] },
	],
};
const FAM_INFO = {
	F1: { wave: 1, name: 'grinzi duble / 16-imi / 32-imi' }, F2: { wave: 1, name: 'steaguri' }, F3: { wave: 1, name: 'puncte + staccato + pete', specks: 3 },
	F4: { wave: 1, name: 'note întregi' }, F5: { wave: 1, name: 'pauze' }, F6: { wave: 2, name: 'linii suplimentare' }, F7: { wave: 2, name: 'alterații' },
	F8s: { wave: 2, name: 'cheia sol' }, F8f: { wave: 2, name: 'cheia fa' }, F8d: { wave: 2, name: 'cheia do' }, F9: { wave: 3, name: 'arcușe' }, F10: { wave: 3, name: 'articulații / conectori' },
};

function list() {
	const out = [];
	for (const fam of Object.keys(FAMILIES)) for (const st of STYLES) for (let k = 0; k < SEEDS; k++) {
		const id = `${fam}.${st}.${k}`;
		out.push({ id, family: fam, style: st, k, make: () => scene(id, fam, st, FAMILIES[fam](st, k), { specks: FAM_INFO[fam].specks }) });
	}
	return out;
}

// ------------------------------------------------------------------ S0: topologia declarată, pe cerneala exactă
// (1) determinism (a doua construcție = aceeași imagine); (2) atingerile dintre simbolurile care nu sunt linii de portativ =
// exact cele declarate (cele ale corpusului: tijă–cap, steag–tijă, grindă–tijă; plus cap–linie suplimentară; plus perechile
// declarate „touchOK”); (3) găurile declarate (întreagă, bemol, becar) pe cerneala proprie.
function s0(scn) {
	const { cv, truth } = scn, issues = [];
	const tags = truth.symbols.filter((s) => s.kind !== 'linie').map((s) => s.tag);
	const declared = new Set(truth.touches.map(([a, b]) => [a, b].sort().join('~')));
	// atingeri permise implicit: linia suplimentară cu capul ei, grinzile între ele (același grup), steagurile între ele
	const allow = (a, b) => {
		const A = truth.symbols.find((s) => s.tag === a), B = truth.symbols.find((s) => s.tag === b);
		if ((A.kind === 'suplimentară' && B.kind === 'cap') || (B.kind === 'suplimentară' && A.kind === 'cap')) return true;
		if ((A.kind === 'suplimentară' && B.kind === 'tijă') || (B.kind === 'suplimentară' && A.kind === 'tijă')) return true;
		if (A.kind === 'grindă' && B.kind === 'grindă') return true;
		if (A.kind === 'steag' && B.kind === 'steag') return true;
		if ((A.kind === 'grindă' && B.kind === 'tijă') || (B.kind === 'grindă' && A.kind === 'tijă')) return true; // (tijele trec prin grinzile interioare)
		if ((A.kind === 'cheie-sol' || B.kind === 'cheie-sol') && (A.kind === 'bară' || B.kind === 'bară')) return false;
		return false;
	};
	// măștile, pe grila supra-eșantionată: perechi care se suprapun
	const box = new Map(tags.map((t) => [t, cv.symbolMask(t)]));
	for (let i = 0; i < tags.length; i++) for (let j = i + 1; j < tags.length; j++) {
		const a = box.get(tags[i]), b = box.get(tags[j]);
		const x0 = Math.max(a.X0, b.X0), x1 = Math.min(a.X0 + a.W, b.X0 + b.W), y0 = Math.max(a.Y0, b.Y0), y1 = Math.min(a.Y0 + a.H, b.Y0 + b.H);
		if (x0 >= x1 || y0 >= y1) continue;
		let hit = false;
		for (let y = y0; y < y1 && !hit; y++) for (let x = x0; x < x1; x++) if (a.bits[(y - a.Y0) * a.W + x - a.X0] && b.bits[(y - b.Y0) * b.W + x - b.X0]) { hit = true; break; }
		const key = [tags[i], tags[j]].sort().join('~');
		if (hit && !declared.has(key) && !allow(tags[i], tags[j])) issues.push(`atingere nedeclarată ${key}`);
		if (!hit && declared.has(key)) issues.push(`atingere declarată lipsă ${key}`);
	}
	for (const s of truth.syms) if (s.holes !== undefined && s.holes !== null) {
		const m = cv.symbolMask(s.tag), t = { holes: holesFloor(m) };
		if (t.holes !== s.holes) issues.push(`${s.tag} (${s.kind} ${s.variant}): ${t.holes} găuri (declarat ${s.holes})`);
	}
	return issues;
}

// găurile unei măști supra-eșantionate, cu podeaua de eșantionare: o componentă de hârtie mai mică de ¼ px² (16 sub-pixeli
// la 8×8) e un artefact al reuniunii segmentelor, nu o gaură a simbolului
function holesFloor(m) {
	const W = m.W, H = m.H, bits = m.bits, seen = new Uint8Array(W * H);
	let holes = 0;
	for (let st = 0; st < W * H; st++) {
		if (seen[st] || bits[st]) continue;
		const stack = [st]; let border = false, n = 0; seen[st] = 1;
		while (stack.length) {
			const p = stack.pop(), x = p % W, y = (p - x) / W; n++;
			if (x === 0 || y === 0 || x === W - 1 || y === H - 1) border = true;
			for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const q = yy * W + xx; if (seen[q] || bits[q]) continue; seen[q] = 1; stack.push(q); }
		}
		if (!border && n >= 16) holes++;
	}
	return holes;
}
module.exports = { VERSION, STYLES, holesFloor, FAMILIES, FAM_INFO, list, s0 };

if (require.main === module) {
	const argv = process.argv.slice(2), ONLY = (argv.find((a) => a.startsWith('--only=')) || '').slice(7), PNG = argv.includes('--png');
	const out = path.join(__dirname, 'png');
	if (PNG) fs.mkdirSync(out, { recursive: true });
	let bad = 0, n = 0;
	for (const s of list()) {
		if (ONLY && !s.id.startsWith(ONLY)) continue;
		const scn = s.make();
		n++;
		const iss = argv.includes('--s0') ? s0(scn) : [];
		if (argv.includes('--s0')) { const again = s.make(); if (Buffer.compare(Buffer.from(again.gray.buffer), Buffer.from(scn.gray.buffer))) iss.push('nedeterminist'); }
		if (iss.length) { bad++; console.log(`✗ ${s.id}: ${iss.join('; ')}`); }
		if (PNG) {
			const rgba = new Uint8ClampedArray(scn.w * scn.h * 4);
			for (let i = 0; i < scn.w * scn.h; i++) { const v = Math.round(scn.gray[i] * 255); rgba[4 * i] = rgba[4 * i + 1] = rgba[4 * i + 2] = v; rgba[4 * i + 3] = 255; }
			writePNG(path.join(out, s.id + '.png'), rgba, scn.w, scn.h);
		}
	}
	console.log(`${n} scene${argv.includes('--s0') ? `, S0: ${bad} cu probleme` : ''}`);
}
