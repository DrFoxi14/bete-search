/* ===========================================================================
   bete-search · lines.js
   ---------------------------------------------------------------------------
   Detector de linii 100% DETERMINIST („prost”): fără AI, fără ML, fără
   învățare, fără date de antrenament. Doar matematică clasică:
     derivate gaussiene → test de centru sub-pixel → urmărire → punți peste
     goluri → clasificare dreaptă / curbă.

   Ideea de bază: o linie = o CONTINUITATE DE PUNCTE, nu de pixeli.
   Un „punct” aici e o poziție geometrică reală (x, y cu zecimale). Pixelii
   sunt doar mostre; o margine anti-aliasată (pixel gri pe jumătate) spune
   unde trece de fapt linia ÎNĂUNTRUL pixelului. Algoritmul folosește exact
   informația asta:
     1. Steger (1998): pe profilul transversal al liniei, derivata întâi
        trece prin zero → centrul liniei, calculat cu zecimale.
     2. Profilul brut de intensitate se integrează (aria = grosime × contrast)
        → grosimea în sub-pixeli, iar centrul de masă al profilului → poziția.

   Fișierul definește o singură funcție-fabrică (LineDetectorFactory), ca să
   poată fi folosită identic în pagină, într-un Web Worker și în Node.
   =========================================================================== */
function LineDetectorFactory() {
	'use strict';

	const DEG = Math.PI / 180;

	// ------------------------------------------------------------------
	// UNITĂȚI. Niciun prag geometric nu e în pixeli ficși. Fiecare prag e una dintre:
	//   (a) un multiplu al scării locale a trăsăturii: grosimea ei măsurată (t) sau scara σ la care a fost văzută;
	//   (b) o PODEA DE EȘANTIONARE: câțiva pași de grilă (PX = distanța dintre două eșantioane), pentru că sub
	//       ~1–3 eșantioane o mărime (o direcție, un gol, un capăt) nu se mai poate măsura. Podelele sunt mici
	//       (≤ 3·PX) și apar doar ca max(…, k·PX) sau ca termen aditiv ≤ 2·PX (cuantizarea poziției).
	// Unghiurile sunt doar RELATIVE (între două direcții), niciodată față de axele imaginii.
	// ------------------------------------------------------------------
	const PX = 1;
	const U = (t) => (t > PX ? t : PX);                       // grosimea, cu podeaua de eșantionare

	// ------------------------------------------------------------------
	// 0. Matematică mică
	// ------------------------------------------------------------------
	function erf(x) { // Abramowitz-Stegun 7.1.26 (eroare < 1.5e-7)
		const s = x < 0 ? -1 : 1; x = Math.abs(x);
		const t = 1 / (1 + 0.3275911 * x);
		const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
		return s * y;
	}
	const Phi = (x) => 0.5 * (1 + erf(x / Math.SQRT2));
	const pdf = (u) => Math.exp(-0.5 * u * u) / Math.sqrt(2 * Math.PI);
	const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
	let _pbuf = new Float64Array(400);
	function percentileN(buf, n, p) { // percentila primelor n valori din buf (inserție, fără alocări)
		if (!n) return 0;
		if (n > _pbuf.length) _pbuf = new Float64Array(2 * n);
		for (let i = 0; i < n; i++) {
			const v = buf[i]; let j = i - 1;
			while (j >= 0 && _pbuf[j] > v) { _pbuf[j + 1] = _pbuf[j]; j--; }
			_pbuf[j + 1] = v;
		}
		return _pbuf[clamp(Math.round(p * (n - 1)), 0, n - 1)];
	}
	function median(arr) {
		const n = arr.length;
		if (!n) return 0;
		const m = n >> 1;
		if (n > 64) {
			const a = Float64Array.from(arr).sort();
			return n % 2 ? a[m] : 0.5 * (a[m - 1] + a[m]);
		}
		for (let i = 0; i < n; i++) { // tablouri mici: inserție într-un tampon refolosit, fără alocări
			const v = arr[i]; let j = i - 1;
			while (j >= 0 && _pbuf[j] > v) { _pbuf[j + 1] = _pbuf[j]; j--; }
			_pbuf[j + 1] = v;
		}
		return n % 2 ? _pbuf[m] : 0.5 * (_pbuf[m - 1] + _pbuf[m]);
	}
	function percentile(arr, p) {
		const n = arr.length;
		if (!n) return 0;
		if (n > 256) {
			const a = Float64Array.from(arr).sort();
			return a[clamp(Math.round(p * (n - 1)), 0, n - 1)];
		}
		// tablouri mici (profile): sortare prin inserție într-un tampon refolosit, fără alocări
		for (let i = 0; i < n; i++) {
			const v = arr[i]; let j = i - 1;
			while (j >= 0 && _pbuf[j] > v) { _pbuf[j + 1] = _pbuf[j]; j--; }
			_pbuf[j + 1] = v;
		}
		return _pbuf[clamp(Math.round(p * (n - 1)), 0, n - 1)];
	}
	function distToSeg(px, py, x1, y1, x2, y2) {
		const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
		const t = L2 > 0 ? clamp(((px - x1) * dx + (py - y1) * dy) / L2, 0, 1) : 0;
		return Math.hypot(px - x1 - t * dx, py - y1 - t * dy);
	}
	function solveN(A, b) { // sistem n×n (eliminare Gauss cu pivot); null dacă e singular
		const n = b.length, M = A.map((row, i) => row.concat([b[i]]));
		for (let c = 0; c < n; c++) {
			let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
			if (Math.abs(M[piv][c]) < 1e-12) return null;
			[M[c], M[piv]] = [M[piv], M[c]];
			for (let r = 0; r < n; r++) { if (r === c) continue; const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
		}
		return M.map((row, i) => row[n] / row[i]);
	}
	function solve3(A, b) { // sistem 3×3 (Cramer); null dacă e singular
		const d = (M) => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
		const D = d(A); if (Math.abs(D) < 1e-12) return null;
		return [0, 1, 2].map((c) => d(A.map((row, i) => row.map((v, j) => (j === c ? b[i] : v)))) / D);
	}
	function angBetween(ax, ay, bx, by) { // unghi între 2 vectori unitari, [0, π]
		return Math.acos(clamp(ax * bx + ay * by, -1, 1));
	}

	// ------------------------------------------------------------------
	// 1. Imagine → tonuri de gri (0 = negru … 1 = alb)
	// ------------------------------------------------------------------
	function toGray(rgba, w, h) {
		const g = new Float32Array(w * h);
		for (let i = 0, j = 0; i < g.length; i++, j += 4) {
			const a = rgba[j + 3] / 255;
			const y = (0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2]) / 255;
			g[i] = y * a + (1 - a); // transparent = alb
		}
		return g;
	}

	// Micșorare prin MEDIE PE ARIE (păstrează informația de acoperire parțială).
	function resampleArea(src, w, h, W, H) {
		function weights(n, N) {
			const f = n / N, list = [];
			for (let X = 0; X < N; X++) {
				const a = X * f, b = Math.min(n, (X + 1) * f), js = [], ws = [];
				for (let j = Math.floor(a); j < Math.ceil(b) && j < n; j++) {
					const ov = Math.min(b, j + 1) - Math.max(a, j);
					if (ov > 1e-9) { js.push(j); ws.push(ov / (b - a)); }
				}
				list.push({ js, ws });
			}
			return list;
		}
		const wx = weights(w, W), wy = weights(h, H);
		const tmp = new Float32Array(W * h);
		for (let y = 0; y < h; y++) {
			const o = y * w, oo = y * W;
			for (let X = 0; X < W; X++) {
				const { js, ws } = wx[X]; let s = 0;
				for (let k = 0; k < js.length; k++) s += src[o + js[k]] * ws[k];
				tmp[oo + X] = s;
			}
		}
		const out = new Float32Array(W * H);
		for (let Y = 0; Y < H; Y++) {
			const { js, ws } = wy[Y], oo = Y * W;
			for (let k = 0; k < js.length; k++) {
				const o = js[k] * W, wk = ws[k];
				for (let X = 0; X < W; X++) out[oo + X] += tmp[o + X] * wk;
			}
		}
		return out;
	}

	function boxDown(src, w, h, d) {
		const W = Math.ceil(w / d), H = Math.ceil(h / d), out = new Float32Array(W * H);
		for (let V = 0; V < H; V++) {
			const y0 = V * d, y1 = Math.min(h, y0 + d);
			for (let U = 0; U < W; U++) {
				const x0 = U * d, x1 = Math.min(w, x0 + d);
				let s = 0;
				for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) s += src[y * w + x];
				out[V * W + U] = s / ((y1 - y0) * (x1 - x0));
			}
		}
		return { img: out, W, H };
	}

	function bilinear(g, w, h, x, y) {
		x = clamp(x, 0, w - 1.0001); y = clamp(y, 0, h - 1.0001);
		const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * w + x0;
		return (g[i] * (1 - fx) + g[i + 1] * fx) * (1 - fy) + (g[i + w] * (1 - fx) + g[i + w + 1] * fx) * fy;
	}

	// ------------------------------------------------------------------
	// 2. Nuclee gaussiene INTEGRATE pe pixel (corecte și la σ mic)
	//    g  = netezire, k1 = derivata 1, k2 = derivata 2 (formă de corelație)
	// ------------------------------------------------------------------
	function makeKernels(sigma) {
		const r = Math.max(2, Math.ceil(3.5 * sigma + 0.5)), n = 2 * r + 1;
		const g = new Float32Array(n), k1 = new Float32Array(n), k2 = new Float32Array(n);
		const ps = (u) => pdf(u / sigma) / sigma;            // densitate
		const dps = (u) => (-u / (sigma * sigma)) * ps(u);  // derivata densității
		for (let i = 0; i < n; i++) {
			const x = i - r;
			g[i] = Phi((x + 0.5) / sigma) - Phi((x - 0.5) / sigma);
			k1[i] = ps(x - 0.5) - ps(x + 0.5);
			k2[i] = dps(x + 0.5) - dps(x - 0.5);
		}
		let sg = 0; for (let i = 0; i < n; i++) sg += g[i];
		for (let i = 0; i < n; i++) g[i] /= sg;
		// normalizări: rampa x → derivata 1 = 1 ; parabola x²/2 → derivata 2 = 1
		let m1 = 0; for (let i = 0; i < n; i++) m1 += (i - r) * k1[i];
		for (let i = 0; i < n; i++) k1[i] /= m1;
		let s2 = 0; for (let i = 0; i < n; i++) s2 += k2[i];
		let m2 = 0;
		for (let i = 0; i < n; i++) { k2[i] -= s2 * g[i]; m2 += (i - r) * (i - r) * k2[i]; }
		for (let i = 0; i < n; i++) k2[i] *= 2 / m2;
		return { r, g, k1, k2 };
	}

	// Nucleele g și k2 sunt simetrice, k1 antisimetric: toate trei se calculează într-o singură trecere,
	// cu perechi (stânga + dreapta) și (dreapta − stânga) — jumătate din înmulțiri, o singură citire.
	function convX3(src, w, h, K, dG, d1, d2) {
		const { r, g, k1, k2 } = K;
		for (let y = 0; y < h; y++) {
			const o = y * w;
			for (let x = 0; x < w; x++) {
				const j = o + x, c = src[j];
				let sg = g[r] * c, s1 = 0, s2 = k2[r] * c;
				if (x >= r && x < w - r) {
					for (let i = 1; i <= r; i++) { const A = src[j + i], B = src[j - i]; sg += g[r + i] * (A + B); s1 += k1[r + i] * (A - B); s2 += k2[r + i] * (A + B); }
				} else {
					for (let i = 1; i <= r; i++) {
						const xa = x + i >= w ? w - 1 : x + i, xb = x - i < 0 ? 0 : x - i, A = src[o + xa], B = src[o + xb];
						sg += g[r + i] * (A + B); s1 += k1[r + i] * (A - B); s2 += k2[r + i] * (A + B);
					}
				}
				if (dG) dG[j] = sg;
				d1[j] = s1;
				if (d2) d2[j] = s2;
			}
		}
	}
	// pe verticală: rx = g*t1, rxy = k1*t1, ry = k1*tG, ryy = k2*tG, rxx = g*t2 (rânduri y+i și y−i odată)
	function convY5(tG, t1, t2, w, h, K, rx, ry, rxx, rxy, ryy) {
		const { r, g, k1, k2 } = K;
		for (let y = 0; y < h; y++) {
			const o = y * w, g0 = g[r], q0 = k2[r];
			for (let x = 0; x < w; x++) {
				rx[o + x] = g0 * t1[o + x]; rxy[o + x] = 0; ry[o + x] = 0; ryy[o + x] = q0 * tG[o + x];
				if (rxx) rxx[o + x] = g0 * t2[o + x];
			}
			for (let i = 1; i <= r; i++) {
				const a = (y + i >= h ? h - 1 : y + i) * w, b = (y - i < 0 ? 0 : y - i) * w, gi = g[r + i], ki = k1[r + i], qi = k2[r + i];
				for (let x = 0; x < w; x++) {
					const A1 = t1[a + x], B1 = t1[b + x], AG = tG[a + x], BG = tG[b + x];
					rx[o + x] += gi * (A1 + B1); rxy[o + x] += ki * (A1 - B1);
					ry[o + x] += ki * (AG - BG); ryy[o + x] += qi * (AG + BG);
					if (rxx) rxx[o + x] += gi * (t2[a + x] + t2[b + x]);
				}
			}
		}
	}

	function convX(src, w, h, k, r, dst) {
		const n = k.length;
		for (let y = 0; y < h; y++) {
			const o = y * w;
			for (let x = 0; x < w; x++) {
				let s = 0;
				if (x >= r && x < w - r) {
					for (let i = 0, j = o + x - r; i < n; i++, j++) s += src[j] * k[i];
				} else {
					for (let i = 0; i < n; i++) {
						let xx = x + i - r; xx = xx < 0 ? 0 : xx >= w ? w - 1 : xx;
						s += src[o + xx] * k[i];
					}
				}
				dst[o + x] = s;
			}
		}
	}
	function convY(src, w, h, k, r, dst) {
		const n = k.length;
		for (let y = 0; y < h; y++) {
			const o = y * w;
			for (let x = 0; x < w; x++) dst[o + x] = 0;
			for (let i = 0; i < n; i++) {
				const kv = k[i]; if (kv === 0) continue;
				let yy = y + i - r; yy = yy < 0 ? 0 : yy >= h ? h - 1 : yy;
				const oo = yy * w;
				for (let x = 0; x < w; x++) dst[o + x] += src[oo + x] * kv;
			}
		}
	}

	// ------------------------------------------------------------------
	// 3a. Puncte de LINIE (creste / văi) — metoda Steger, pe mai multe scări
	// ------------------------------------------------------------------
	function scaleList(minW, maxW) {
		// scara cea mai fină 0.75: separă linii subțiri aflate la 3-4 px de altceva mai închis
		const s0 = Math.max(0.75, minW / 2), s1 = Math.max(s0, maxW / 2) * 1.15, out = [];
		for (let s = s0; s <= s1 + 1e-9; s *= Math.SQRT2) out.push(+s.toFixed(3));
		return out;
	}

	// Două straturi: scările FINE (calculate pe imaginea întreagă) și cele GROSIERE (pe imaginea
	// mediată pe blocuri). Fiecare strat ține, pe pixel, cel mai puternic răspuns al lui. Așa un detaliu
	// mic și puternic (luciu, textură) nu mai „fură” locul unui băț gros care trece prin același pixel.
	function newAcc(N) {
		return {
			S: new Float32Array(N), x: new Float32Array(N), y: new Float32Array(N),
			nx: new Float32Array(N), ny: new Float32Array(N), sig: new Float32Array(N),
			d: new Uint8Array(N), pol: new Int8Array(N), kind: new Uint8Array(N), nz: new Float32Array(N),
			coarse: new Map(),
		};
	}
	function accPut(acc, w, h, X, Y, nx, ny, S, sig, d, pol, kind, nz) {
		const px = Math.round(X), py = Math.round(Y);
		if (px < 0 || py < 0 || px >= w || py >= h) return;
		const k = py * w + px;
		if (d > 1) {
			const c = acc.coarse.get(k);
			if (c && S <= c.S) return;
			acc.coarse.set(k, { S, x: X, y: Y, nx, ny, sig, d, pol, kind, nz });
			return;
		}
		if (S <= acc.S[k]) return;
		acc.S[k] = S; acc.x[k] = X; acc.y[k] = Y; acc.nx[k] = nx; acc.ny[k] = ny;
		acc.sig[k] = sig; acc.d[k] = d; acc.pol[k] = pol; acc.kind[k] = kind; acc.nz[k] = nz;
	}

	// ZGOMOTUL ALB al imaginii (σ), măsurat DOAR pe fundal.
	//  1. Hârtia locală P(x): percentila 90 (sau 10, la cerneală deschisă) pe plăci de mărimea `tile`, netezită pe
	//     3×3 plăci. O primă estimare σ0 vine din CUARTILA INFERIOARĂ a |Laplacianului Immerkær| (nu din mediană):
	//     într-o zonă densă (gravură, portative de orchestră) majoritatea pixelilor sunt atinși de trăsături, dar
	//     sfertul cel mai liniștit e tot fundal. (Pentru zgomot gaussian, |L|/6σ e semi-normal: q25 = 0.3186.)
	//  2. Fundal = pixeli nu mai închiși decât P − max(4σ0, contrastul minim / 2). Cerneala nu intră.
	//  3. Pe perechile de pixeli de fundal la distanța k = 1, 2, 3 (orizontal și vertical) se iau varianțele
	//     ROBUSTE (MAD) ale diferențelor: V(k) = 2σ² + a·k + b·k². Zgomotul alb nu depinde de k; textura hârtiei
	//     (fibre, granulație) crește cu distanța. Extrapolarea la k → 0 îl separă: 2σ² = 3·V1 − 3·V2 + V3.
	//  Fără destule perechi de fundal (pagină aproape plină), rămâne σ0.
	function estimateNoise(g, w, h, opts) {
		const op = opts || {}, N = w * h;
		let pol = op.pol;
		if (pol !== 1 && pol !== -1) {
			const sample = []; for (let i = 0; i < N; i += Math.max(1, (N / 20000) | 0)) sample.push(g[i]);
			pol = median(sample) >= 0.5 ? 1 : -1;
		}
		const sv = (i) => (pol === 1 ? g[i] : 1 - g[i]); // 1 = hârtie … 0 = cerneală
		// 1a. σ0 din cuartila inferioară a |L|
		const lap = [], stepL = Math.max(1, Math.floor(N / 250000));
		for (let k = 0; k < N; k += stepL) {
			const x = k % w, y = (k / w) | 0;
			if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
			const i = y * w + x;
			lap.push(Math.abs(g[i - w - 1] - 2 * g[i - w] + g[i - w + 1] - 2 * g[i - 1] + 4 * g[i] - 2 * g[i + 1] + g[i + w - 1] - 2 * g[i + w] + g[i + w + 1]));
		}
		if (!lap.length) return 0;
		const sigma0 = percentile(lap, 0.25) / 0.3186 / 6;
		// 1b. hârtia locală
		const T = Math.max(8 * PX, Math.round(op.tile || Math.max(8, 0.06 * Math.min(w, h))));
		const tx = Math.ceil(w / T), ty = Math.ceil(h / T), tp = new Float32Array(tx * ty), buf = [];
		for (let j = 0; j < ty; j++) for (let i = 0; i < tx; i++) {
			buf.length = 0;
			for (let y = j * T; y < Math.min(h, (j + 1) * T); y += 2) for (let x = i * T; x < Math.min(w, (i + 1) * T); x += 2) buf.push(sv(y * w + x));
			tp[j * tx + i] = buf.length ? percentile(buf, 0.9) : 1;
		}
		const Pm = new Float32Array(tx * ty);
		for (let j = 0; j < ty; j++) for (let i = 0; i < tx; i++) {
			buf.length = 0;
			for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const jj = j + dj, ii = i + di; if (jj >= 0 && ii >= 0 && jj < ty && ii < tx) buf.push(tp[jj * tx + ii]); }
			Pm[j * tx + i] = Math.max(tp[j * tx + i], median(buf));
		}
		// 2. masca de fundal
		const tau = Math.max(4 * sigma0, 0.5 * (op.contrast !== undefined ? op.contrast : 0.08));
		const bg = new Uint8Array(N);
		for (let y = 0; y < h; y++) {
			const j = Math.min(ty - 1, (y / T) | 0);
			for (let x = 0; x < w; x++) { const i = y * w + x; if (sv(i) >= Pm[j * tx + Math.min(tx - 1, (x / T) | 0)] - tau) bg[i] = 1; }
		}
		// 3. structura diferențelor pe fundal, la distanțele 1, 2, 3
		const V = [0, 0, 0], cap = 200000;
		let enough = true;
		for (let k = 1; k <= 3; k++) {
			const d = [];
			const stride = Math.max(1, Math.floor((N * 2) / (cap * 4)));
			for (let i = 0; i < N && d.length < cap; i += stride) {
				if (!bg[i]) continue;
				const x = i % w;
				if (x + k < w && bg[i + k]) d.push(Math.abs(g[i + k] - g[i]));
				if (i + k * w < N && bg[i + k * w]) d.push(Math.abs(g[i + k * w] - g[i]));
			}
			if (d.length < 500) { enough = false; break; }
			const s = 1.4826 * percentile(d, 0.5); // MAD (diferențele au mediana 0)
			V[k - 1] = s * s;
		}
		if (!enough) return sigma0;
		let two = 3 * V[0] - 3 * V[1] + V[2];
		two = clamp(two, 0, V[0]); // zgomotul alb nu poate depăși varianța la distanța 1
		return Math.sqrt(two / 2);
	}
	// Grosimea celor mai SUBȚIRI trăsături (px): pe masca de cerneală (prag la un sfert din drumul hârtie → cerneală,
	// ca să prindă și liniile fine și palide), distanța până la hârtie pe CREASTA măștii dă jumătate din lățime
	// (chamfer: 1 → 1 px, √2 → ~2 px, 2 → 3 px …). Percentila 10: trăsăturile cele mai fine, nu cele tipice.
	// Folosită doar ca să NU se micșoreze imaginea sub limita lor.
	function thinnestStroke(gray, w, h, o) {
		const N = w * h, sample = []; for (let i = 0; i < N; i += Math.max(1, (N / 20000) | 0)) sample.push(gray[i]);
		const pol = o.polarity === 'light' ? -1 : o.polarity === 'dark' ? 1 : median(sample) >= 0.5 ? 1 : -1;
		const noise = estimateNoise(gray, w, h, { contrast: o.contrast, pol });
		const model = inkModel(gray, w, h, noise, pol, { tile: tileOf(o, w, h), frac: 0.25 });
		if (!model) return null;
		const { W, H, m, dt } = model, vals = [];
		for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
			const i = y * W + x; if (!m[i]) continue;
			const d = dt[i];
			if (dt[i - 1] > d || dt[i + 1] > d || dt[i - W] > d || dt[i + W] > d || dt[i - W - 1] > d || dt[i - W + 1] > d || dt[i + W - 1] > d || dt[i + W + 1] > d) continue;
			vals.push(2 * d - 1);
		}
		return vals.length >= 50 ? percentile(vals, 0.1) : null;
	}
	// mărimea plăcilor pentru nivelul local al hârtiei (iluminare, culoarea hârtiei): 4% din latura mică a imaginii,
	// cel puțin 8 eșantioane pe latură. (O trăsătură mai lată decât o placă e acoperită de vecinele ei: nivelul
	// hârtiei = max(placa, mediana celor 3×3 plăci din jur).)
	// Când punctele detectate sunt cunoscute, placa e și de cel puțin 2.5 × grosimea trăsăturilor celor mai groase
	// găsite (percentila 95 a lățimilor măsurate): o pată nu umple niciodată o placă întreagă.
	function tileOf(o, w, h, det) {
		let T = Math.max(8 * PX, Math.round(0.04 * Math.min(w, h)));
		const p95 = widthP95(det);
		if (p95 > 0) T = Math.max(T, Math.round(2.5 * p95));
		return T;
	}
	// Grosimea trăsăturilor celor mai groase GĂSITE: percentila 95 a lățimilor A / c ale punctelor de linie valide
	// (0 dacă nu există). E o măsură a conținutului imaginii, nu a paginii.
	function widthP95(det) {
		if (!det || !det.P) return 0;
		if (det._p95 !== undefined) return det._p95;
		const { P, G } = det, ws = [];
		for (let i = 0; i < P.n; i++) if (P.kind[i] === 0 && P.c[i] > 0 && isAlive(P, G, i)) ws.push(P.A[i] / P.c[i]);
		return (det._p95 = ws.length ? percentile(ws, 0.95) : 0);
	}
	function kernelNoiseGain(a, b) { // ||a ⊗ b||₂ pentru zgomot alb
		let sa = 0, sb = 0; for (const v of a) sa += v * v; for (const v of b) sb += v * v;
		return Math.sqrt(sa * sb);
	}

	function scanRidgeScale(gray, w, h, sigma, polMode, thrLow, acc, buf, noiseSigma, noiseLow) {
		// Scările mari se calculează pe imaginea micșorată (medie pe bloc d×d).
		const d = sigma >= 3.5 ? Math.max(1, Math.floor(sigma / 1.75)) : 1;
		let img = gray, W = w, H = h;
		if (d > 1) { const b = boxDown(gray, w, h, d); img = b.img; W = b.W; H = b.H; }
		const se = Math.sqrt(Math.max(0.36, (sigma / d) ** 2 - (d > 1 ? 1 / 12 : 0)));
		const K = makeKernels(se), N = W * H;
		const tG = buf[0].subarray(0, N), t1 = buf[1].subarray(0, N), t2 = buf[2].subarray(0, N);
		const rx = buf[3].subarray(0, N), ry = buf[4].subarray(0, N);
		const rxx = buf[5].subarray(0, N), rxy = buf[6].subarray(0, N), ryy = buf[7].subarray(0, N);
		convX3(img, W, H, K, tG, t1, t2);
		convY5(tG, t1, t2, W, H, K, rx, ry, rxx, rxy, ryy);
		const s2 = se * se, half = (d - 1) * 0.5;
		// zgomotul așteptat în răspunsul S la această scară (după mediere pe blocuri d×d)
		const nz = (s2 * kernelNoiseGain(K.k2, K.g) / d) * noiseSigma;
		thrLow = Math.max(thrLow, noiseLow * nz);
		// răspunsul de creastă într-un pixel: polaritatea, tăria, normala și pasul Steger (null sub prag)
		const R = { p: 0, S: 0, nx: 0, ny: 0, ev: 0, iso: 0, ox: 0, oy: 0 }, Rn = Object.assign({}, R);
		const ridgeAt = (i, out) => {
			const a = rxx[i], b = rxy[i], c = ryy[i];
			const m = (a + c) * 0.5, q = Math.sqrt((a - c) * (a - c) * 0.25 + b * b);
			const l1 = m + q, l2 = m - q; // l1 ≥ l2
			// linie ÎNTUNECATĂ = vale în intensitate (curbură +); LUMINOASĂ = creastă (curbură −)
			let p;
			if (polMode === 1) p = 1; else if (polMode === -1) p = -1; else p = l1 >= -l2 ? 1 : -1;
			const lam = p === 1 ? l1 : -l2, lamT = p === 1 ? l2 : -l1, ev = p === 1 ? l1 : l2;
			const S = s2 * lam; // răspuns normalizat la scară (≈ 0.48 × contrast la scara potrivită)
			if (S < thrLow) return null;
			// direcția normalei = vectorul propriu al curburii maxime
			let nx, ny;
			const ax = b, ay = ev - a, bx = ev - c, by = b;
			if (ax * ax + ay * ay >= bx * bx + by * by) { nx = ax; ny = ay; } else { nx = bx; ny = by; }
			let nn = Math.hypot(nx, ny);
			if (nn < 1e-12) { if (Math.abs(a - ev) <= Math.abs(c - ev)) { nx = 1; ny = 0; } else { nx = 0; ny = 1; } nn = 1; }
			nx /= nn; ny /= nn;
			// TESTUL STEGER: unde se anulează derivata 1 de-a lungul normalei? (pasul Taylor t·n)
			const t = -(rx[i] * nx + ry[i] * ny) / ev;
			out.p = p; out.S = S; out.nx = nx; out.ny = ny; out.ev = ev; out.iso = lamT / lam; out.ox = t * nx; out.oy = t * ny;
			return out;
		};
		const inPix = (r) => !(r.ox > 0.5 || r.ox < -0.5 || r.oy > 0.5 || r.oy < -0.5), AXIS = Math.cos(3 * DEG);
		for (let v = 1; v < H - 1; v++) {
			for (let u = 1; u < W - 1; u++) {
				const i = v * W + u;
				const r = ridgeAt(i, R); if (!r) continue;
				const { p, S, nx, ny, ev, iso } = r;
				const a = rxx[i], b = rxy[i], c = ryy[i];
				if (iso <= 0.55) { // ~0 pe o linie, ~1 pe un punct rotund
					if (inPix(r)) { accPut(acc, w, h, (u + r.ox) * d + half, (v + r.oy) * d + half, nx, ny, S, sigma, d, p, 0, nz); continue; }
					// ZONA OARBĂ A PASULUI TAYLOR: pe o bară de lățime pară, aliniată cu grila (centrul la k + 0.5), profilul
					// netezit gaussian nu e o parabolă — t = −f'/f'' ≈ x / (1 − x²/s²) supraevaluează distanța, |t| > 0.5 pe
					// AMBII pixeli vecini și centrul n-ar mai fi revendicat de niciunul. Atunci decide trecerea prin zero a
					// derivatei de-a lungul normalei între pixelul acesta și vecinul spre care arată pasul (interpolare liniară).
					// O singură dată: doar dacă nici vecinul nu-și găsește centrul singur, și doar din pixelul cu indicele mai mic.
					// (zona oarbă e CONTINUĂ doar pe o trăsătură aliniată cu grila — normala la ≤ 3° de o axă; pe una înclinată,
					//  centrul cade la k + 0.5 doar în puncte izolate, pe care urmărirea le trece oricum)
					if (Math.abs(r.ox) > 1 || Math.abs(r.oy) > 1 || Math.max(Math.abs(nx), Math.abs(ny)) < AXIS) continue;
					const ex = r.ox > 0.5 ? 1 : r.ox < -0.5 ? -1 : 0, ey = r.oy > 0.5 ? 1 : r.oy < -0.5 ? -1 : 0;
					const uj = u + ex, vj = v + ey; if (uj < 1 || vj < 1 || uj >= W - 1 || vj >= H - 1) continue;
					const j = vj * W + uj; if (j < i) continue;
					// (semnătura zonei oarbe: cei doi pixeli se arată unul pe altul, fiecare cu pasul dincolo de jumătatea lui)
					const rj = ridgeAt(j, Rn); if (!rj || rj.p !== p || rj.iso > 0.55 || inPix(rj) || Math.abs(rj.nx * nx + rj.ny * ny) < 0.9) continue;
					if (rj.ox * ex + rj.oy * ey > -0.5 || Math.abs(rj.ox) > 1 || Math.abs(rj.oy) > 1) continue;
					const gi = rx[i] * nx + ry[i] * ny, gj = rx[j] * nx + ry[j] * ny;
					if (!(gi * gj < 0)) continue;
					const sc = gi / (gi - gj); // 0..1, de la pixelul acesta spre vecin
					const Sm = Math.min(S, rj.S); // (prudent: tăria celui mai slab dintre cei doi)
					accPut(acc, w, h, (u + sc * ex) * d + half, (v + sc * ey) * d + half, nx, ny, Sm, sigma, d, p, 0, nz);
				} else {
					// PUNCT izolat (pată rotundă): extremul 2D al suprafeței, sub-pixel (Newton)
					const det = a * c - b * b;
					if (Math.abs(det) < 1e-12) continue;
					const dx = -(c * rx[i] - b * ry[i]) / det, dy = -(a * ry[i] - b * rx[i]) / det;
					if (!(dx > 0.5 || dx < -0.5 || dy > 0.5 || dy < -0.5)) { accPut(acc, w, h, (u + dx) * d + half, (v + dy) * d + half, nx, ny, S, sigma, d, p, 1, nz); continue; }
					// aceeași zonă oarbă pentru o pată de lățime pară centrată între pixeli: extremul e revendicat o singură dată,
					// de colțul stânga-sus al celor 2×2 pixeli din jurul lui, dacă niciunul dintre ei nu-l găsește în propriul pixel
					if (Math.abs(dx) > 1 || Math.abs(dy) > 1) continue;
					const u0 = Math.floor(u + dx), v0 = Math.floor(v + dy);
					if (u0 !== u || v0 !== v || u0 + 1 >= W - 1 || v0 + 1 >= H - 1) continue;
					let own = false;
					for (const k of [i + 1, i + W, i + W + 1]) {
						const a2 = rxx[k], b2 = rxy[k], c2 = ryy[k], dt2 = a2 * c2 - b2 * b2; if (Math.abs(dt2) < 1e-12) continue;
						const ddx = -(c2 * rx[k] - b2 * ry[k]) / dt2, ddy = -(a2 * ry[k] - b2 * rx[k]) / dt2;
						if (!(ddx > 0.5 || ddx < -0.5 || ddy > 0.5 || ddy < -0.5)) { own = true; break; }
					}
					if (!own) accPut(acc, w, h, (u + dx) * d + half, (v + dy) * d + half, nx, ny, S, sigma, d, p, 1, nz);
				}
			}
		}
	}

	// ------------------------------------------------------------------
	// 3b. Puncte de MARGINE (contur) — Canny + corecția sub-pixel Devernay
	// ------------------------------------------------------------------
	function scanEdges(gray, w, h, sigma, thrLow, acc, buf, noiseSigma, noiseLow) {
		const K = makeKernels(sigma), N = w * h;
		const nz = sigma * kernelNoiseGain(K.k1, K.g) * noiseSigma;
		thrLow = Math.max(thrLow, noiseLow * nz);
		const tG = buf[0].subarray(0, N), t1 = buf[1].subarray(0, N);
		const gx = buf[2].subarray(0, N), gy = buf[3].subarray(0, N), M = buf[4].subarray(0, N);
		convX(gray, w, h, K.g, K.r, tG); convX(gray, w, h, K.k1, K.r, t1);
		convY(t1, w, h, K.g, K.r, gx); convY(tG, w, h, K.k1, K.r, gy);
		for (let i = 0; i < N; i++) M[i] = Math.hypot(gx[i], gy[i]);
		for (let y = 1; y < h - 1; y++) {
			for (let x = 1; x < w - 1; x++) {
				const i = y * w + x, m = M[i];
				if (sigma * m < thrLow) continue;
				let X = x, Y = y;
				if (Math.abs(gx[i]) >= Math.abs(gy[i])) {
					const ml = M[i - 1], mr = M[i + 1];
					if (!(m > ml && m >= mr)) continue;
					const den = ml - 2 * m + mr; X += den < 0 ? 0.5 * (ml - mr) / den : 0;
				} else {
					const mu = M[i - w], md = M[i + w];
					if (!(m > mu && m >= md)) continue;
					const den = mu - 2 * m + md; Y += den < 0 ? 0.5 * (mu - md) / den : 0;
				}
				accPut(acc, w, h, X, Y, gx[i] / m, gy[i] / m, sigma * m, sigma, 1, 0, 0, nz);
			}
		}
	}

	// ------------------------------------------------------------------
	// 4. Strângerea punctelor + eliminarea dublurilor din „corpul” liniilor groase
	// ------------------------------------------------------------------
	function collect(acc, w, h, thrLow) {
		const pix = [];
		for (let k = 0; k < w * h; k++) if (acc.S[k] >= thrLow) pix.push(k);
		const coarse = [];
		for (const [k, c] of acc.coarse) if (c.S >= thrLow) coarse.push([k, c]);
		const nF = pix.length, n = nF + coarse.length;
		const P = {
			n, pix: new Int32Array(n), layer: new Uint8Array(n),
			x: new Float32Array(n), y: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n),
			S: new Float32Array(n), sig: new Float32Array(n), d: new Uint8Array(n), pol: new Int8Array(n), kind: new Uint8Array(n),
			nz: new Float32Array(n), why: new Uint8Array(n), // why = de ce a fost aruncat punctul (pentru „de ce?”)
		};
		const G = { w, h, maps: [new Int32Array(w * h).fill(-1), new Int32Array(w * h).fill(-1)] };
		for (let i = 0; i < nF; i++) {
			const k = pix[i];
			P.pix[i] = k;
			P.x[i] = acc.x[k]; P.y[i] = acc.y[k]; P.nx[i] = acc.nx[k]; P.ny[i] = acc.ny[k];
			P.S[i] = acc.S[k]; P.sig[i] = acc.sig[k]; P.d[i] = acc.d[k]; P.pol[i] = acc.pol[k]; P.kind[i] = acc.kind[k];
			P.nz[i] = acc.nz[k]; G.maps[0][k] = i;
		}
		coarse.forEach(([k, c], j) => {
			const i = nF + j;
			P.pix[i] = k; P.layer[i] = 1;
			P.x[i] = c.x; P.y[i] = c.y; P.nx[i] = c.nx; P.ny[i] = c.ny; P.S[i] = c.S; P.sig[i] = c.sig;
			P.d[i] = c.d; P.pol[i] = c.pol; P.kind[i] = c.kind; P.nz[i] = c.nz; G.maps[1][k] = i;
		});
		return { P, G };
	}
	const isAlive = (P, G, i) => G.maps[P.layer[i]][P.pix[i]] === i;
	const kill = (P, G, i, why) => { G.maps[P.layer[i]][P.pix[i]] = -1; if (P.why && why && !P.why[i]) P.why[i] = why; };

	function suppress(P, G, w, h, o) {
		const maps = G.maps, inner = o.innerDetail ? 2.5 : 1, cos30 = Math.cos(30 * DEG), cos20 = Math.cos(20 * DEG);
		// grosime ROBUSTĂ: cea mai mică dintre grosimile punctelor vecine de pe aceeași linie (±2.5σ, cel puțin ±2 eșantioane).
		// La o îmbinare (bara unui „A” lipită de diagonală) grosimea locală e umflată de linia alăturată.
		const Wrob = new Float32Array(P.n);
		for (let i = 0; i < P.n; i++) {
			if (!isAlive(P, G, i) || !(P.c && P.c[i] > 0)) continue;
			let m = P.A[i] / P.c[i];
			const cx = Math.round(P.x[i]), cy = Math.round(P.y[i]), Rw = Math.ceil(Math.max(2 * PX, 2.5 * P.sig[i]));
			for (let yy = Math.max(0, cy - Rw); yy <= Math.min(h - 1, cy + Rw); yy++)
				for (let xx = Math.max(0, cx - Rw); xx <= Math.min(w - 1, cx + Rw); xx++) {
					const j = maps[P.layer[i]][yy * w + xx];
					if (j < 0 || j === i || !(P.c[j] > 0) || Math.abs(P.nx[j] * P.nx[i] + P.ny[j] * P.ny[i]) < cos20) continue;
					const dx = P.x[j] - P.x[i], dy = P.y[j] - P.y[i];
					if (Math.abs(dx * P.nx[i] + dy * P.ny[i]) > Math.max(0.75 * PX, 0.3 * P.sig[i])) continue; // pe aceeași linie, nu alături
					m = Math.min(m, P.A[j] / P.c[j]);
				}
			Wrob[i] = m;
		}
		const order = Array.from({ length: P.n }, (_, i) => i).sort((a, b) => P.S[b] - P.S[a]);
		const dead = new Uint8Array(P.n);
		const cos25 = Math.cos(25 * DEG);
		for (let i = 0; i < P.n; i++) if (!isAlive(P, G, i)) dead[i] = 1;
		for (const i of order) {
			if (dead[i]) continue;
			const sx = P.x[i], sy = P.y[i], s = P.sig[i], Si = P.S[i];
			const cx = Math.round(sx), cy = Math.round(sy);
			if (P.kind[i] === 1) {
				// un punct rotund: șterge „spițele” radiale false și dublurile din jur
				const Rcore = 1.2 * s + PX, Rrad = 6 * s + 2 * PX, R = Math.ceil(Rrad);
				for (let yy = Math.max(0, cy - R); yy <= Math.min(h - 1, cy + R); yy++) {
					for (let xx = Math.max(0, cx - R); xx <= Math.min(w - 1, cx + R); xx++) for (const map of maps) {
						const j = map[yy * w + xx];
						if (j < 0 || j === i || dead[j] || P.S[j] >= Si || P.pol[j] !== P.pol[i]) continue;
						const dx = P.x[j] - sx, dy = P.y[j] - sy, dist = Math.hypot(dx, dy);
						if (dist <= Rcore) { dead[j] = 1; continue; }
						// spițele false ale unei pete ajung până la ~1.5·√(σ_spiță² + σ_pată²)
						const reach = 1.5 * Math.hypot(P.sig[j], s) + PX;
						if (dist <= Math.min(Rrad, reach) && P.kind[j] === 0) {
							const c = Math.abs(-P.ny[j] * dx + P.nx[j] * dy) / dist;
							if (c > cos25) dead[j] = 1;
						}
					}
				}
			} else {
				// linie: șterge punctele mai slabe, la scări mai mici, din interiorul grosimii ei.
				// Grosimea e cea MĂSURATĂ pe profil (nu cea presupusă din scară): o linie subțire găsită și
				// la scară mare nu are voie să șteargă alte linii din jurul ei (de ex. una care o traversează).
				// (La fotografii, cu „ignoră detaliile”, zona largă dată de scară rămâne pentru detaliile PARALELE:
				//  luciu, umbră, margini ale aceluiași băț.)
				const Wm = Wrob[i];
				const hwScale = 1.2 * s + 0.5, hwReal = Wm > 0 ? Math.min(hwScale, 0.5 * Wm + 0.25) : hwScale;
				const hw = inner > 1 ? hwScale : hwReal, along = Math.max(1, 0.75 * P.d[i]);
				const R = Math.ceil(Math.max(hw, along) + 0.5), nx = P.nx[i], ny = P.ny[i];
				for (let yy = Math.max(0, cy - R); yy <= Math.min(h - 1, cy + R); yy++) {
					for (let xx = Math.max(0, cx - R); xx <= Math.min(w - 1, cx + R); xx++) for (const map of maps) {
						const j = map[yy * w + xx];
						if (j < 0 || j === i || dead[j] || P.sig[j] > s) continue;
						if (P.striped && P.striped[i] && P.d[j] === 1) continue; // o „linie” cu goluri albe nu șterge liniile fine din ea
						// un detaliu mai puternic din interior (luciu, textură) contează doar dacă nu e paralel
						if (P.S[j] >= Si && (inner === 1 || P.S[j] >= inner * Si || P.sig[j] > 0.5 * s ||
							Math.abs(P.nx[j] * nx + P.ny[j] * ny) < cos30)) continue;
						const dx = P.x[j] - sx, dy = P.y[j] - sy;
						const dn = Math.abs(dx * nx + dy * ny), dt = Math.abs(-dx * ny + dy * nx);
						const lim = Math.abs(P.nx[j] * nx + P.ny[j] * ny) >= cos30 ? hw : hwReal;
						if (dn >= (P.S[j] >= Si ? 0 : 0.75) && dn <= lim && dt <= along) dead[j] = 1;
					}
				}
			}
		}
		let alive = 0;
		for (let i = 0; i < P.n; i++) { if (dead[i]) kill(P, G, i, 7); else if (P.striped && P.striped[i] && isAlive(P, G, i)) kill(P, G, i, 8); else if (isAlive(P, G, i)) alive++; }
		return alive;
	}

	// ------------------------------------------------------------------
	// 5. URMĂRIREA: din punct în punct, de-a lungul tangentei (cu histerezis)
	// ------------------------------------------------------------------
	function link(P, G, w, h, o) {
		const maps = G.maps;
		const used = new Uint8Array(P.n); // 1 = în lanț, 2 = dublură absorbită
		const cosTurn = Math.cos(o.maxTurn * DEG), cos15 = Math.cos(15 * DEG);
		const lowOf = (i) => Math.max(o.thrLow, o.noiseLow * P.nz[i]);
		const highOf = (i) => Math.max(o.thrHigh, o.noiseHigh * P.nz[i]);
		const seeds = [];
		for (let i = 0; i < P.n; i++) if (isAlive(P, G, i) && P.kind[i] === 0 && P.S[i] >= highOf(i)) seeds.push(i);
		seeds.sort((a, b) => P.S[b] - P.S[a]);
		const widOf = (i) => (P.c[i] > 0 ? P.A[i] / P.c[i] : 1);
		let maxD = 1; for (let i = 0; i < P.n; i++) if (P.d[i] > maxD) maxD = P.d[i];

		function follow(seed, sgn) {
			const out = [];
			let cur = seed, dx = -P.ny[seed] * sgn, dy = P.nx[seed] * sgn;
			let widen = 1;
			// grosimea curentă a liniei (medie glisantă): o linie nu se îngroașă brusc de câteva ori.
			// Unde grosimea sare (pată, notă, altă linie lipită de ea), profilul măsoară obiectul alăturat,
			// nu linia: urmărirea se oprește, iar puntea peste gol reface linia dreaptă.
			// referința = mediana ultimelor ~15 grosimi (inerție mare: o rampă de 3-4 pași nu o mută)
			const wHist = [widOf(seed)], cHist = [P.c[seed]];
			let wRun = wHist[0], cRun = cHist[0];
			// memoria de traseu: dacă ultimele ~8 grosimi au fost PERFECT drepte, linia nu se abate brusc lateral
			// (o bară de diez lipită de o linie de portativ o trăgea într-o „cocoașă”)
			const hx = [P.x[seed]], hy = [P.y[seed]];
			let lineFit = null;
			const refit = () => {
				lineFit = null;
				const n = hx.length; if (n < 8) return;
				let mx = 0, my = 0; for (let k = 0; k < n; k++) { mx += hx[k]; my += hy[k]; } mx /= n; my /= n;
				let sxx = 0, syy = 0, sxy = 0;
				for (let k = 0; k < n; k++) { const a = hx[k] - mx, b = hy[k] - my; sxx += a * a; syy += b * b; sxy += a * b; }
				const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th);
				let ss = 0; for (let k = 0; k < n; k++) { const dv = -(hx[k] - mx) * uy + (hy[k] - my) * ux; ss += dv * dv; }
				const span = Math.hypot(hx[n - 1] - hx[0], hy[n - 1] - hy[0]);
				if (span >= 4 * U(wRun) && Math.sqrt(ss / n) < 0.08 + 0.03 * wRun) lineFit = { mx, my, ux, uy };
			};
			for (let guard = 0; guard < 1e6; guard++) {
				// raza de căutare ~ distanța dintre eșantioane la scara punctului; dacă nu se găsește nimic,
				// se mai încearcă o dată cu raza dublă (linia poate continua la o scară mai grosieră)
				const r = (1.2 * P.d[cur] + 1.5 * PX) * widen, R = Math.ceil(r);
				const cx = Math.round(P.x[cur]), cy = Math.round(P.y[cur]);
				const latTol = Math.max(0.8 * PX, 0.5 * widOf(cur));
				let best = -1, bestCost = Infinity;
				const seen = [];
				for (let yy = Math.max(0, cy - R); yy <= Math.min(h - 1, cy + R); yy++) {
					for (let xx = Math.max(0, cx - R); xx <= Math.min(w - 1, cx + R); xx++) for (const map of maps) {
						const q = map[yy * w + xx];
						if (q < 0 || q === cur || P.kind[q] !== 0 || used[q] === 2) continue;
						if (P.pol[q] !== P.pol[cur] || P.S[q] < lowOf(q)) continue;
						const vx = P.x[q] - P.x[cur], vy = P.y[q] - P.y[cur], dist = Math.hypot(vx, vy);
						if (dist > r) continue;
						let c = -P.ny[q] * dx + P.nx[q] * dy;
						if (o.edge) { if (c <= 0) continue; } else c = Math.abs(c);
						const proj = vx * dx + vy * dy, lat = Math.abs(-vx * dy + vy * dx);
						if (!used[q] && c > cos15 && lat < latTol) seen.push(q, proj); // posibilă dublură
						if (c < cosTurn || dist < 1e-3 || proj / dist < 0.5) continue;
						// raza mărită e doar pentru a continua la o scară MAI GROSIERĂ (băț gros), nu pentru a sări
						// peste spațiu gol la aceeași scară
						if (widen > 1 && (P.d[q] <= P.d[cur] || dist > 1.2 * P.d[q] + 1.5 * PX)) continue;
						if (!o.edge && (widOf(q) > 1.8 * wRun + 0.6 * PX || widOf(q) < 0.55 * wRun - 0.3 * PX)) continue;
						// nici contrastul nu sare brusc la jumătate (ar fi o altă linie, mai slabă, care trece pe acolo)
						if (!o.edge && cRun > 0 && P.c[q] > 0 && (P.c[q] < 0.5 * cRun || P.c[q] > 2 * cRun + 0.05)) continue;
						if (lineFit && Math.abs(-(P.x[q] - lineFit.mx) * lineFit.uy + (P.y[q] - lineFit.my) * lineFit.ux) > Math.max(0.6 * PX, 0.3 * wRun)) continue;
						const cost = dist + 2.5 * lat + 6 * (1 - c);
						if (cost < bestCost) { bestCost = cost; best = q; }
					}
				}
				// același traseu eșantionat de 2 ori (scări / pixeli vecini): absoarbe dublurile
				const pb = best >= 0 ? (P.x[best] - P.x[cur]) * dx + (P.y[best] - P.y[cur]) * dy : 0.6;
				for (let k = 0; k < seen.length; k += 2) if (seen[k] !== best && seen[k + 1] > -0.6 && seen[k + 1] < pb + 0.4) used[seen[k]] = 2;
				if (best < 0 && widen === 1 && maxD > 1) { widen = Math.min(2.5, (1.2 * maxD + 1.5 * PX) / (1.2 * P.d[cur] + 1.5 * PX)); if (widen > 1.05) continue; }
				widen = 1;
				if (best < 0 || used[best] === 1) break; // capăt, sau joncțiune cu o altă linie
				used[best] = 1; out.push(best);
				wHist.push(widOf(best)); if (wHist.length > 15) wHist.shift();
				wRun = median(wHist);
				if (P.c[best] > 0) { cHist.push(P.c[best]); if (cHist.length > 15) cHist.shift(); cRun = median(cHist); }
				hx.push(P.x[best]); hy.push(P.y[best]);
				while (hx.length > 3 && Math.hypot(hx[hx.length - 1] - hx[0], hy[hy.length - 1] - hy[0]) > 8 * U(wRun)) { hx.shift(); hy.shift(); }
				refit();
				let tx = -P.ny[best], ty = P.nx[best];
				if (tx * dx + ty * dy < 0) { tx = -tx; ty = -ty; }
				// direcție NETEZITĂ (memorie de ~2 pași): un cârlig brusc nu mai poate fi urmat
				let sx = 0.55 * dx + 0.45 * tx, sy = 0.55 * dy + 0.45 * ty;
				const sl = Math.hypot(sx, sy) || 1;
				dx = sx / sl; dy = sy / sl; cur = best;
			}
			return out;
		}

		const chains = [];
		for (const s of seeds) {
			if (used[s]) continue;
			used[s] = 1;
			const fw = follow(s, 1), bw = follow(s, -1);
			chains.push(bw.reverse().concat([s], fw));
		}
		return { chains, used };
	}

	// ------------------------------------------------------------------
	// 6. Măsurarea profilului transversal: centru + grosime SUB-PIXEL
	//    aria cernelii pe profil = grosime × contrast (merge și la anti-aliasing)
	// ------------------------------------------------------------------
	let _mpV = new Float64Array(2 * 321), _mpL = new Float64Array(321), _mpR = new Float64Array(321);
	function measureProfile(gray, w, h, x, y, nx, ny, sig, pol, searchR = 0.75) {
		// fereastra pe normală: pe măsura scării σ (plus 2 eșantioane de fundal), fără plafon fix
		const step = 0.25 * PX, so = Math.max(1.3 * sig + 1.5 * PX, searchR + 2 * PX), R = so + sig + 2 * PX;
		const nS = Math.ceil(R / step);
		if (2 * nS + 1 > _mpV.length) { _mpV = new Float64Array(2 * nS + 1); _mpL = new Float64Array(nS + 1); _mpR = new Float64Array(nS + 1); }
		const v = _mpV; // tampoane refolosite: funcția se cheamă de sute de mii de ori
		for (let k = -nS; k <= nS; k++) {
			const I = bilinear(gray, w, h, x + k * step * nx, y + k * step * ny);
			v[k + nS] = pol >= 0 ? 1 - I : I; // „cerneală”: valoare mare pe linie
		}
		const kO = Math.ceil(so / step);
		let nL = 0;
		for (let k = kO; k <= nS; k++) { _mpL[nL] = v[nS - k]; _mpR[nL] = v[nS + k]; nL++; }
		// fundalul fiecărei părți: nivelul „hârtiei” (percentila 25), nu media — o linie vecină care intră
		// în fereastră nu trebuie luată drept fundal
		const bgL = percentileN(_mpL, nL, 0.25), bgR = percentileN(_mpR, nL, 0.25);
		const base = (k) => bgL + (bgR - bgL) * (k + nS) / (2 * nS);
		let kc = 0, vc = -Infinity;
		const kS = Math.round(searchR / step);
		for (let k = -kS; k <= kS; k++) { const e = v[k + nS] - base(k); if (e > vc) { vc = e; kc = k; } }
		if (vc <= 0.01) return null;
		function walk(dir) {
			let mn = Infinity, last = kc;
			for (let k = kc; Math.abs(k) <= Math.min(nS, kO + 4); k += dir) {
				const e = v[k + nS] - base(k);
				if (e <= 0.04 * vc) return k;
				if (e > mn + 0.12 * vc + 0.01 && Math.abs(k - kc) * step > 0.5 * PX) return last; // urcă iar → altă linie
				if (e < mn) { mn = e; last = k; }
			}
			return last;
		}
		const kL = walk(-1), kR = walk(1);
		let A = 0, M1 = 0, M2 = 0;
		for (let k = kL; k <= kR; k++) {
			const e = v[k + nS] - base(k);
			if (e > 0) { A += e * step; M1 += e * step * k * step; M2 += e * step * (k * step) ** 2; }
		}
		if (A <= 0) return null;
		const off = M1 / A;
		// var = momentul al doilea al profilului (lățimea lui „reală”, cu tot cu netezirea eșantionării)
		return { off, A, c: vc, v: Math.max(0, M2 / A - off * off) };
	}

	// Contrastul MEDIU al corpului unei linii late W pe imaginea brută: media pe |s| ≤ W/2
	// minus media pe cele două margini exterioare. Nu cere cerneală fix în centru (un băț
	// fotografiat are luciu la mijloc), dar un gol dintre două liniuțe dă ~0.
	function bodyContrast(gray, w, h, x, y, nx, ny, W, pol, frac = 0.4) {
		const hw = Math.max(0.75 * PX, frac * W), o1 = 0.5 * W + PX, o2 = o1 + Math.max(2 * PX, 0.25 * W), st = Math.max(0.25 * PX, hw / 12);
		let b = 0, nb = 0, f = 0, nf = 0;
		for (let s = -o2; s <= o2 + 1e-9; s += st) {
			const a = Math.abs(s);
			if (a > hw && a < o1) continue;
			const I = bilinear(gray, w, h, x + s * nx, y + s * ny), v = pol >= 0 ? 1 - I : I;
			if (a <= hw) { b += v; nb++; } else { f += v; nf++; }
		}
		return nb && nf ? b / nb - f / nf : 0;
	}

	function measureBlob(gray, w, h, x, y, sig, pol) {
		const r = 1.3 * sig + 1.5 * PX, r2 = r + 2 * PX, ring = [];
		const x0 = Math.max(0, Math.floor(x - r2)), x1 = Math.min(w - 1, Math.ceil(x + r2));
		const y0 = Math.max(0, Math.floor(y - r2)), y1 = Math.min(h - 1, Math.ceil(y + r2));
		for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
			const dd = Math.hypot(xx - x, yy - y);
			if (dd >= r && dd <= r2) ring.push(pol >= 0 ? 1 - gray[yy * w + xx] : gray[yy * w + xx]);
		}
		const bg = median(ring);
		let A = 0, mx = 0, my = 0, top = 0, sxx = 0, syy = 0, sxy = 0;
		for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
			if (Math.hypot(xx - x, yy - y) >= r) continue;
			const e = (pol >= 0 ? 1 - gray[yy * w + xx] : gray[yy * w + xx]) - bg;
			if (e > 0) { A += e; mx += e * xx; my += e * yy; sxx += e * xx * xx; syy += e * yy * yy; sxy += e * xx * yy; if (e > top) top = e; }
		}
		if (A <= 0 || top < 0.02) return null;
		// alungirea petei: √(λ₁ / λ₂) a momentelor de ordinul 2 (1 = rotundă)
		const cx = mx / A, cy = my / A, vxx = sxx / A - cx * cx + 1 / 12, vyy = syy / A - cy * cy + 1 / 12, vxy = sxy / A - cx * cy;
		const tr = vxx + vyy, rt = Math.hypot(vxx - vyy, 2 * vxy), l2 = Math.max(1e-9, (tr - rt) / 2);
		return { x: cx, y: cy, A, c: top, elong: Math.sqrt(((tr + rt) / 2) / l2) };
	}

	// ------------------------------------------------------------------
	// 7. Lanțuri → obiecte cu puncte geometrice
	// ------------------------------------------------------------------
	function chainLen(pts) {
		let L = 0;
		for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
		return L;
	}
	// aceeași lungime, ținută minte pentru un tablou care nu se mai schimbă (lanțurile din legarea golurilor)
	const _lenCache = new WeakMap();
	function chainLenC(pts) {
		const c = _lenCache.get(pts);
		if (c && c.n === pts.length && c.a === pts[0] && c.z === pts[pts.length - 1]) return c.L;
		const L = chainLen(pts);
		_lenCache.set(pts, { n: pts.length, a: pts[0], z: pts[pts.length - 1], L });
		return L;
	}

	// Capătul unui lanț: direcția spre exterior = dreapta potrivită (PCA) pe ultimii câțiva px,
	// iar poziția = proiecția capătului pe acea dreaptă (ignoră „cârligele” de la capete).
	function endInfo(ch, end) {
		const pts = ch.pts, n = pts.length;
		const E = end === 1 ? pts[n - 1] : pts[0];
		if (n < 2) return { x: E.x, y: E.y, dx: 0, dy: 0, len: 0, p: E };
		const Ltot = chainLen(pts);
		const Lw = Math.min(8 * Math.max(0.75 * PX, E.sig || 1), Math.max(2 * PX, 0.7 * Ltot)); // ~8σ (σ ≥ 0.75 → ≥ 6 eșantioane)
		const win = [E];
		let acc = 0, i = end === 1 ? n - 1 : 0, prev = E;
		const stepI = end === 1 ? -1 : 1;
		while (true) {
			const ni = i + stepI;
			if (ni < 0 || ni >= n) break;
			acc += Math.hypot(pts[ni].x - prev.x, pts[ni].y - prev.y);
			prev = pts[ni]; i = ni; win.push(prev);
			if (acc >= Lw) break;
		}
		let mx = 0, my = 0;
		for (const p of win) { mx += p.x; my += p.y; }
		mx /= win.length; my /= win.length;
		let sxx = 0, syy = 0, sxy = 0;
		for (const p of win) { const a = p.x - mx, b = p.y - my; sxx += a * a; syy += b * b; sxy += a * b; }
		const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
		let ux = Math.cos(th), uy = Math.sin(th);
		const far = win[win.length - 1];
		if ((E.x - far.x) * ux + (E.y - far.y) * uy < 0) { ux = -ux; uy = -uy; }
		const span = Math.hypot(E.x - far.x, E.y - far.y);
		if (span < 1e-6) return { x: E.x, y: E.y, dx: 0, dy: 0, len: 0, p: E };
		const t = (E.x - mx) * ux + (E.y - my) * uy;
		return { x: mx + t * ux, y: my + t * uy, dx: ux, dy: uy, len: span, p: E };
	}

	// Punctele găsite la scări GROSIERE (bețe groase, fotografii) au poziția mai nesigură: luciul și
	// textura mută centrul de masă cu 1-3 px. Se mediază de-a lungul lanțului, pe o fereastră cât
	// jumătate din grosime. Punctele fine (d = 1) rămân neatinse, cu precizia lor sub-pixel.
	function smoothCoarse(ch) {
		const pts = ch.pts, n = pts.length;
		if (n < 3 || !pts.some((p) => p.d > 1)) return;
		const s = arcLengths(pts), X = pts.map((p) => p.x), Y = pts.map((p) => p.y);
		let lo = 0, hi = 0, sx = 0, sy = 0;
		// fereastră glisantă cu jumătate de lățime variabilă: se recalculează simplu (n mic)
		for (let i = 0; i < n; i++) {
			const p = pts[i];
			if (p.d <= 1) continue;
			const half = Math.max(1.5 * p.d, 0.5 * (p.c > 0 ? p.A / p.c : 0));
			sx = 0; sy = 0; let c = 0;
			for (lo = i; lo > 0 && s[i] - s[lo - 1] <= half; lo--);
			for (hi = i; hi < n - 1 && s[hi + 1] - s[i] <= half; hi++);
			for (let j = lo; j <= hi; j++) { sx += X[j]; sy += Y[j]; c++; }
			p.x = sx / c; p.y = sy / c;
		}
	}

	// Taie „cârligele” de la capete: ultimele puncte care ies lateral din direcția lanțului
	// (apar la capetele drepte/colțurile unei linii groase).
	function trimHooks(ch) {
		// 1) punctele de pe „capacul” liniei: profil transversal mult mai subțire decât linia
		const mw = median(ch.pts.filter((p) => p.wid > 0).map((p) => p.wid));
		if (mw > 0) {
			for (let g = 0; g < 4 && ch.pts.length > 3 && ch.pts[ch.pts.length - 1].wid < 0.55 * mw; g++) ch.pts.pop();
			for (let g = 0; g < 4 && ch.pts.length > 3 && ch.pts[0].wid < 0.55 * mw; g++) ch.pts.shift();
			ch.pts[0] = Object.assign({}, ch.pts[0], { gap: false });
		}
		// 2) cârlige geometrice
		for (let end = 0; end <= 1; end++) {
			for (let guard = 0; guard < 12; guard++) {
				const pts = ch.pts, n = pts.length;
				if (n < 6) break;
				const E = end === 1 ? pts[n - 1] : pts[0];
				const idx = (k) => (end === 1 ? n - 1 - k : k);
				// dreapta de referință: punctele de la ~1 grosime (≥ 2 eșantioane) până la ~6 grosimi de capăt
				const uw = U(mw || E.wid || 0), a0 = Math.max(2 * PX, uw), a1 = Math.max(a0 + 2 * PX, 6 * uw);
				let acc = 0, k = 1; const ref = [];
				for (; k < n; k++) {
					acc += Math.hypot(pts[idx(k)].x - pts[idx(k - 1)].x, pts[idx(k)].y - pts[idx(k - 1)].y);
					if (acc >= a0) ref.push(pts[idx(k)]);
					if (acc >= a1 || k >= n / 2) break;
				}
				if (ref.length < 3) break;
				let mx = 0, my = 0; for (const p of ref) { mx += p.x; my += p.y; } mx /= ref.length; my /= ref.length;
				let sxx = 0, syy = 0, sxy = 0;
				for (const p of ref) { const a = p.x - mx, b = p.y - my; sxx += a * a; syy += b * b; sxy += a * b; }
				const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th);
				const off = Math.abs(-(E.x - mx) * uy + (E.y - my) * ux);
				const lim = 0.3 * PX + 0.25 * U(E.wid || 1);
				if (off <= lim) break;
				if (end === 1) pts.pop(); else { pts.shift(); pts[0] = Object.assign({}, pts[0], { gap: false }); }
			}
		}
	}

	// Elimină trasee duplicate (aceeași linie urmărită de două ori, paralel, la <1 px).
	// Cel mai lung lanț „revendică” pixelii; restul își pierd porțiunile deja revendicate
	// cu aceeași direcție. O linie care doar TRAVERSEAZĂ (altă direcție) nu e afectată.
	function dedupe(objs, w, h) {
		objs.sort((a, b) => chainLen(b.pts) - chainLen(a.pts));
		const claim = new Uint8Array(w * h), cAng = new Float32Array(w * h);
		const out = [];
		const tang = (pts, i) => {
			const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)];
			return Math.atan2(b.y - a.y, b.x - a.x);
		};
		for (const ch of objs) {
			const pts = ch.pts, n = pts.length, dup = new Uint8Array(n);
			let nd = 0;
			for (let i = 0; i < n; i++) {
				const p = pts[i], r = Math.max(1.5 * PX, 0.5 * (p.wid || 0)), R = Math.ceil(r);
				const ta = tang(pts, i), cx = Math.round(p.x), cy = Math.round(p.y);
				search: for (let yy = Math.max(0, cy - R); yy <= Math.min(h - 1, cy + R); yy++) {
					for (let xx = Math.max(0, cx - R); xx <= Math.min(w - 1, cx + R); xx++) {
						const k = yy * w + xx;
						if (!claim[k] || Math.hypot(xx - p.x, yy - p.y) > r) continue;
						let da = Math.abs(ta - cAng[k]) % Math.PI; da = Math.min(da, Math.PI - da);
						if (da < 15 * DEG) { dup[i] = 1; nd++; break search; }
					}
				}
			}
			if (nd > 0.7 * n) continue;
			// păstrează porțiunile nerevendicate
			let run = [];
			const flush = () => { if (run.length >= 2) out.push({ pts: run, closed: false }); run = []; };
			for (let i = 0; i < n; i++) {
				if (dup[i]) { flush(); continue; }
				run.push(run.length === 0 ? Object.assign({}, pts[i], { gap: false }) : pts[i]);
			}
			if (nd === 0 && ch.closed) { out.push(ch); run = []; } else flush();
			for (let i = 0; i < n; i++) {
				if (dup[i]) continue;
				const k = Math.round(pts[i].y) * w + Math.round(pts[i].x);
				if (k >= 0 && k < w * h) { claim[k] = 1; cAng[k] = tang(pts, i); }
			}
		}
		out.claim = claim;
		return out;
	}
	function nearClaim(claim, w, h, x, y, r) {
		const R = Math.ceil(r), cx = Math.round(x), cy = Math.round(y);
		for (let yy = Math.max(0, cy - R); yy <= Math.min(h - 1, cy + R); yy++)
			for (let xx = Math.max(0, cx - R); xx <= Math.min(w - 1, cx + R); xx++)
				if (claim[yy * w + xx] && Math.hypot(xx - x, yy - y) <= r) return true;
		return false;
	}

	// ------------------------------------------------------------------
	// 8. PUNȚI PESTE GOLURI: capete care se continuă unul pe altul
	//    + linii punctate făcute din puncte separate
	// ------------------------------------------------------------------
	function bridge(chains, tokens, o) {
		const baseTol = o.gapAngle * DEG;
		if (!(o.gapRatio > 0)) return chains;
		const G = (t) => gapOf(o, t); // golul maxim pentru o trăsătură de grosime t
		let live = chains.slice();

		const compatible = (a, b) => {
			if (o.edge) return a.p.nx * b.p.nx + a.p.ny * b.p.ny > Math.cos(45 * DEG);
			if (a.p.pol !== b.p.pol) return false;
			// (o linie din puncte are ca „grosime” diametrul punctelor; nu se compară cu grosimea unei linii pline)
			if (!!a.tokenLine !== !!b.tokenLine) return true;
			// (pe două bucăți SCURTE — sub 4 grosimi — grosimea măsurată e prea nesigură ca să le despartă; le leagă doar
			//  dreapta lor comună și ocluzia)
			if (a.pts && b.pts && chainLenC(a.pts) < 4 * U(a.mw) && chainLenC(b.pts) < 4 * U(b.mw)) return true;
			const wa = a.mw, wb = b.mw;
			if (wa > 0 && wb > 0 && Math.max(wa, wb) / Math.min(wa, wb) > 2.2) return false;
			return true;
		};

		// Două capete (a: spre exterior, b: spre exterior) se continuă unul pe altul? Întoarce scorul perechii sau null.
		// (paralele în limita direcției celui mai nesigur capăt, celălalt capăt pe prelungire, fără întoarcere înapoi)
		function alignScore(a, b) {
			if (a.len === 0 || b.len === 0) return null;
			const vx = b.x - a.x, vy = b.y - a.y, dist = Math.hypot(vx, vy);
			const tolA = baseTol + Math.atan2(1, a.len), tolB = baseTol + Math.atan2(1, b.len);
			const par = angBetween(a.dx, a.dy, -b.dx, -b.dy);
			if (par > Math.max(tolA, tolB)) return null;
			if (dist < PX) return { dist, score: dist + par };
			// celălalt capăt trebuie să fie pe prelungire: abatere laterală mică
			// (la goluri scurte contează abaterea în px, la goluri lungi unghiul)
			const latAbs = 0.5 * Math.max(PX, a.mw || 0, b.mw || 0) + 0.5 * PX;
			const latA = Math.abs(-vx * a.dy + vy * a.dx), latB = Math.abs(-vx * b.dy + vy * b.dx);
			const fwdA = vx * a.dx + vy * a.dy, fwdB = -(vx * b.dx + vy * b.dy);
			if (fwdA < -latAbs || fwdB < -latAbs) return null;
			// o bucată SCURTĂ (< 4 grosimi) are direcția nesigură: abaterea laterală nu se măsoară pe direcția ei.
			// Două bucăți scurte: pe direcția MEDIE a celor două (mai sigură decât a fiecăreia), celălalt capăt trebuie să fie
			// chiar pe prelungire (≤ jumătate de grosime + jumătate de eșantion). O bucată scurtă și una lungă: se măsoară doar
			// pe direcția celei lungi.
			const shortA = a.len < 4 * U(a.mw), shortB = b.len < 4 * U(b.mw);
			// (o bucată mai scurtă de 1.5 eșantioane și de 3/4 din grosime nu are direcție deloc: nu se leagă)
			const Lp = (e) => (e.pts ? chainLenC(e.pts) : e.len);
			if (Lp(a) < Math.max(1.5 * PX, 0.75 * U(a.mw)) || Lp(b) < Math.max(1.5 * PX, 0.75 * U(b.mw))) return null;
			const capLat = 3 * U(Math.max(a.mw || 0, b.mw || 0)) + PX;
			const latOK = (lat, tol) => lat <= Math.max(latAbs, Math.min(dist * Math.tan(tol), capLat));
			let latM = 0;
			if (shortA && shortB) {
				let mx = a.dx - b.dx, my = a.dy - b.dy; const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
				latM = Math.abs(-vx * my + vy * mx);
				if (latM > latAbs) return null;
			} else if (shortA) { if (!latOK(latB, tolB)) return null; }
			else if (shortB) { if (!latOK(latA, tolA)) return null; }
			else if (!latOK(latA, tolA) || !latOK(latB, tolB)) return null;
			return { dist, score: dist + 2 * (shortA && shortB ? 2 * latM : (shortA ? 0 : latA) + (shortB ? 0 : latB)) + par * dist };
		}

		// 8a'. LINII ÎNTRERUPTE. Peste hârtie ALBĂ nu se leagă perechi de bucăți (două grinzi vecine, două rânduri de
		// text, două bare coliniare sunt lucruri diferite). Se leagă doar un ȘIR de ≥ 3 liniuțe drepte, coliniare,
		// de aceeași grosime, cu perioadă UNIFORMĂ (±35% din mediana șirului), lungimi asemănătoare (±50%) și capete
		// LIBERE de o parte și de alta a fiecărui gol (doar hârtie dincolo de capăt).
		// Golurile acoperite de cerneală nu intră aici (le leagă joinEnds, ca ocluzii).
		function joinDashes() {
			const it = [];
			live.forEach((ch, ci) => {
				if (ch.closed || ch.tokenLine || ch.pts.length < 2) return;
				const L = chainLenC(ch.pts), mw = median(ch.pts.filter((p) => p.wid > 0).map((p) => p.wid));
				if (!(L > 0) || fitLine(ch.pts).maxDev > tolS(o, L, mw)) return;
				let cx = 0, cy = 0; for (const p of ch.pts) { cx += p.x; cy += p.y; }
				it.push({ ci, L, mw, cx: cx / ch.pts.length, cy: cy / ch.pts.length, e: [0, 1].map((end) => Object.assign({ ci, end, mw, pts: ch.pts }, endInfo(ch, end))) });
			});
			if (it.length < 3) return 0;
			const cell = Math.max(4 * PX, G(median(it.map((d) => d.mw || 0)))), grid = new Map();
			it.forEach((d, k) => d.e.forEach((e, end) => { const key = Math.floor(e.x / cell) + ',' + Math.floor(e.y / cell); if (!grid.has(key)) grid.set(key, []); grid.get(key).push([k, end]); }));
			// cel mai bun succesor al fiecărui capăt, peste un gol ALB
			const best = new Map();
			it.forEach((d, k) => d.e.forEach((a, end) => {
				const gx = Math.floor(a.x / cell), gy = Math.floor(a.y / cell), gr = Math.ceil(G(2.2 * U(d.mw)) / cell);
				let bb = null;
				for (let yy = gy - gr; yy <= gy + gr; yy++) for (let xx = gx - gr; xx <= gx + gr; xx++) for (const [k2, end2] of grid.get(xx + ',' + yy) || []) {
					if (k2 === k) continue;
					const d2 = it[k2], b = d2.e[end2];
					if (a.p.pol !== b.p.pol || !(d.mw > 0 && d2.mw > 0) || Math.max(d.mw, d2.mw) > 1.35 * Math.min(d.mw, d2.mw) + 0.3 * PX) continue;
					const al = alignScore(a, b); if (!al) continue;
					const mw = U(Math.max(d.mw, d2.mw)), mn = Math.min(d.L, d2.L);
					// (golul măsurat între capetele traseelor include capacele liniuțelor; tiparul îl verifică uniformitatea șirului)
					if (al.dist > G(Math.min(d.mw, d2.mw)) || Math.max(0, al.dist - mw - PX) > 2 * Math.max(mw + PX, mn)) continue;
					if (o.covered && o.covered(a, b)) continue;          // ocluzie, nu gol de linie întreruptă
					if (o.freeEnd && !(o.freeEnd(a) && o.freeEnd(b))) continue; // liniuțele se termină în alb (nu o grindă cu tijă)
					// (perioada = distanța dintre centrele a două liniuțe vecine: robustă la capetele scurtate ale traseelor)
					if (!bb || al.score < bb.score) bb = { k2, end2, score: al.score, gap: Math.hypot(d2.cx - d.cx, d2.cy - d.cy) };
				}
				if (bb) best.set(k + ':' + end, bb);
			}));
			// legături reciproce → lanțuri de liniuțe
			const link = new Map();
			for (const [key, bb] of best) {
				const back = best.get(bb.k2 + ':' + bb.end2);
				if (back && back.k2 + ':' + back.end2 === key) link.set(key, bb);
			}
			const seen = new Set(), next = [], consumed = new Set();
			let made = 0;
			it.forEach((d, k) => {
				if (seen.has(k)) return;
				// pornește de la un capăt de șir (o liniuță cu cel mult o legătură)
				const nl = [0, 1].filter((end) => link.has(k + ':' + end)).length;
				if (nl === 2) return;
				const seq = [], gaps = [];
				let cur = k, inEnd = nl === 1 ? [0, 1].find((end) => !link.has(k + ':' + end)) : 0;
				for (let guard = 0; guard < it.length && cur !== undefined && !seen.has(cur); guard++) {
					seen.add(cur); const outEnd = 1 - inEnd; seq.push({ k: cur, outEnd });
					const l = link.get(cur + ':' + outEnd); if (!l) break;
					gaps.push(l.gap); cur = l.k2; inEnd = l.end2;
				}
				if (seq.length < 3) return;
				// uniformitatea, față de mediana șirului: o perioadă (centru–centru) care iese din ±35% sau o liniuță a cărei
				// lungime iese din ±50% (lungimea traseului unei liniuțe scurte e mai puțin precisă decât poziția ei) rupe
				// șirul acolo; se păstrează porțiunile de ≥ 3 liniuțe uniforme
				const Ls = seq.map((q) => it[q.k].L), mL = median(Ls), mG = median(gaps);
				const okL = Ls.map((v) => Math.abs(v - mL) <= 0.5 * mL), okG = gaps.map((v) => Math.abs(v - mG) <= Math.max(PX, 0.35 * mG));
				const runs = []; let run = [];
				seq.forEach((q, j) => {
					if (!okL[j]) { if (run.length) runs.push(run); run = []; return; }
					if (run.length && !okG[j - 1]) { runs.push(run); run = []; }
					run.push(q);
				});
				if (run.length) runs.push(run);
				for (const r of runs) {
					if (r.length < 3) continue;
					let pts = [];
					r.forEach((q, j) => {
						const ch = live[it[q.k].ci], pp = q.outEnd === 1 ? ch.pts : ch.pts.slice().reverse();
						pts = j === 0 ? pp.slice() : pts.concat([Object.assign({}, pp[0], { gap: true })], pp.slice(1));
						consumed.add(it[q.k].ci);
					});
					next.push({ pts, closed: false, dashed: true });
					made++;
				}
			});
			if (made) live = live.filter((_, i) => !consumed.has(i)).concat(next);
			return made;
		}

		// 8a. capăt-cu-capăt, cel mai bun scor primul, repetat până nu mai schimbă nimic
		function joinEnds() {
		let total = 0;
		// după prima tură se verifică doar perechile în care intră un lanț NOU (născut din legarea de la tura
		// trecută): două lanțuri neschimbate au fost deja comparate, iar rezultatul nu se schimbă
		let fresh = null;
		for (let pass = 0; pass < 40; pass++) {
			const ends = [];
			live.forEach((ch, ci) => {
				if (ch.closed || ch.pts.length < 2) return;
				const mw = median(ch.pts.filter((p) => p.wid > 0).map((p) => p.wid)), tl = !!ch.tokenLine;
				ends.push({ ci, end: 0, mw, tokenLine: tl, pts: ch.pts, ...endInfo(ch, 0) });
				ends.push({ ci, end: 1, mw, tokenLine: tl, pts: ch.pts, ...endInfo(ch, 1) });
			});
			// o linie lungă, cu direcție sigură, poate sări un gol mai mare (o porțiune acoperită de
			// altceva) decât o liniuță scurtă: până la 1/4 din lungimea ei, cel mult 3 × golul maxim
			const lens = live.map((ch) => chainLenC(ch.pts));
			const gapLim = (a, b) => { const g = G(Math.max(a.mw || 0, b.mw || 0)); return Math.max(g, Math.min(3 * g, 0.25 * Math.min(lens[a.ci], lens[b.ci]))); };
			// Golurile ACOPERITE de cerneală (ocluzie: o tijă care taie bara, o linie care trece peste) se sar.
			// Peste hârtie ALBĂ nu se leagă perechi: liniile întrerupte sunt legate separat (joinDashes, ≥ 3 liniuțe
			// uniforme), cele din puncte de regula tokenilor. Vechea regulă pentru alb (legacyWhite) rămâne doar cu
			// bridgeWhite: true și în modul margini.
			const whiteOK = (a, b, dist) => {
				const mn = Math.min(lens[a.ci], lens[b.ci]), mw = U(Math.max(a.mw || 0, b.mw || 0));
				// o bucată abia mai lungă decât lată e o pată (cap de notă), nu o bucată de linie: nu se leagă
				// (sub 2 eșantioane de lățime raportul lungime/lățime nu se poate măsura)
				const blob = (e) => !e.tokenLine && (e.mw || 0) > 2 * PX && lens[e.ci] + e.mw < 2.5 * e.mw;
				if (blob(a) || blob(b)) return false;
				// capete lipite (fără gol măsurabil): nu e o punte
				if (dist <= Math.max(PX, 0.5 * mw)) return true;
				// acoperit (ocluzie: cerneală pe tot golul): cât golul maxim al liniei mai subțiri — o linie trece pe sub
				// o masă sau o altă linie și reapare de cealaltă parte, pe aceeași dreaptă
				if (o.covered && o.covered(a, b)) return dist <= G(Math.min(a.mw || 1, b.mw || 1));
				if (o.coveredOnly) return false;
				// o linie din puncte (tokeni: ≥ 3 puncte cu spațiere regulată, deja validată ca tipar) se continuă peste alb
				// cu o altă bucată a aceleiași linii punctate
				const dotted = a.tokenLine || b.tokenLine;
				if (!dotted && !(o.bridgeWhite || o.edge)) return false;
				return legacyWhite(a, b, dist, mn, mw);
			};
			const legacyWhite = (a, b, dist, mn, mw) => {
				if (!o.covered) return true;
				if (mn >= 4 * G(mw)) return true;                        // linii lungi
				// peste alb se sare doar între capete CURATE: dacă cerneala continuă dincolo de capăt (vârful subțire
				// al unui legato pe care urmărirea nu l-a prins), golul nu e între două liniuțe ale aceleiași linii
				if (o.turnsAway && !(a.tokenLine || b.tokenLine) && dist > 2 * PX &&
						(o.turnsAway(a, (b.x - a.x) / dist, (b.y - a.y) / dist) || o.turnsAway(b, (a.x - b.x) / dist, (a.y - b.y) / dist))) return false;
				// peste hârtie albă se leagă doar LINIUȚE (bucăți alungite, de ~4× mai lungi decât late), cu goluri
				// cel mult cât liniuța; barele scurte și groase (diezi) nu se leagă între ele peste alb
				if (mn + mw < 3 * mw && !(a.tokenLine || b.tokenLine)) return false;
				// ... și de ACEEAȘI grosime (în limita preciziei de măsurare): liniuțele aceleiași linii întrerupte nu își
				// schimbă grosimea peste un gol alb (peste un gol acoperit, grosimea de la capete poate fi deranjată)
				if (!(a.tokenLine || b.tokenLine) && a.mw > 0 && b.mw > 0 && Math.max(a.mw, b.mw) > 1.35 * Math.min(a.mw, b.mw) + 0.3 * PX) return false;
				return Math.max(0, dist - mw - PX) <= Math.max(mw + PX, 0.9 * mn);
			};
			// grilă pentru căutare: celula ~ golul maxim al unei trăsături tipice; fiecare capăt caută pe o rază
			// pe măsura LUI (o pereche compatibilă are grosimile în raport ≤ 2.2, deci ambele capete se văd reciproc)
			const reach = (e) => 3 * G(2.2 * U(e.mw || 0));
			const cell = Math.max(4 * PX, 3 * G(median(ends.map((e) => e.mw || 0)))), grid = new Map();
			ends.forEach((e, k) => {
				const key = Math.floor(e.x / cell) + ',' + Math.floor(e.y / cell);
				if (!grid.has(key)) grid.set(key, []);
				grid.get(key).push(k);
			});
			const cands = [];
			const isFresh = (e) => !fresh || fresh.has(live[e.ci]);
			ends.forEach((e0, k0) => {
				if (!isFresh(e0)) return;
				const gx = Math.floor(e0.x / cell), gy = Math.floor(e0.y / cell), gr = Math.ceil(reach(e0) / cell);
				for (let yy = gy - gr; yy <= gy + gr; yy++) for (let xx = gx - gr; xx <= gx + gr; xx++) {
					const lst = grid.get(xx + ',' + yy); if (!lst) continue;
					for (const k1 of lst) {
						if (k1 === k0 || (k1 < k0 && isFresh(ends[k1]))) continue; // perechea se vede o singură dată
						const ka = Math.min(k0, k1), kb = Math.max(k0, k1), a = ends[ka], b = ends[kb];
						if (a.ci === b.ci) {
							// închiderea unei bucle (cerc cu gol)
							if (chainLen(live[a.ci].pts) < 3 * G(a.mw)) continue;
						}
						if (a.len === 0 || b.len === 0) continue;
						const dist = Math.hypot(b.x - a.x, b.y - a.y);
						if (dist > gapLim(a, b)) continue;
						if (!compatible(a, b)) continue;
						const al = alignScore(a, b); if (!al) continue;
						const score = al.score;
						// verificarea pe imagine (golul alb sau acoperit) e cea scumpă: la urmă, doar pentru perechile aliniate
						if (!whiteOK(a, b, dist)) continue;
						cands.push({ ka, kb, score });
					}
				}
			});
			cands.sort((p, q) => p.score - q.score);
			const endUsed = new Set(), chainTouched = new Set();
			let merged = 0;
			const next = [];
			const consumed = new Set();
			for (const c of cands) {
				const a = ends[c.ka], b = ends[c.kb];
				if (endUsed.has(c.ka) || endUsed.has(c.kb)) continue;
				if (chainTouched.has(a.ci) || chainTouched.has(b.ci)) continue; // o fuziune pe lanț pe tură
				endUsed.add(c.ka); endUsed.add(c.kb);
				chainTouched.add(a.ci); chainTouched.add(b.ci);
				if (a.ci === b.ci) { live[a.ci].closed = true; live[a.ci].gapClose = true; merged++; continue; }
				const A = live[a.ci], B = live[b.ci];
				const pa = a.end === 1 ? A.pts : A.pts.slice().reverse();
				const pb = b.end === 0 ? B.pts : B.pts.slice().reverse();
				const first = Object.assign({}, pb[0], { gap: true });
				next.push({ pts: pa.concat([first], pb.slice(1)), closed: false, tokenLine: !!(A.tokenLine && B.tokenLine) });
				consumed.add(a.ci); consumed.add(b.ci);
				merged++;
			}
			live = live.filter((_, i) => !consumed.has(i)).concat(next);
			fresh = new Set(next);
			total += merged;
			if (!merged) break;
		}
		return total;
		}

		const useTok = o.dotted && tokens.length > 0;

		// 8b. puncte izolate absorbite la capetele liniilor (continuă direcția)
		const free = tokens.map(() => true);
		const tcell = Math.max(4 * PX, G(median(tokens.map((t) => t.wid || 0)))), tgrid = new Map();
		tokens.forEach((t, k) => {
			const key = Math.floor(t.x / tcell) + ',' + Math.floor(t.y / tcell);
			if (!tgrid.has(key)) tgrid.set(key, []);
			tgrid.get(key).push(k);
		});
		const nearTokens = (x, y, r) => {
			const gx = Math.floor(x / tcell), gy = Math.floor(y / tcell), gr = Math.max(1, Math.ceil(r / tcell)), out = [];
			for (let yy = gy - gr; yy <= gy + gr; yy++) for (let xx = gx - gr; xx <= gx + gr; xx++) {
				const l = tgrid.get(xx + ',' + yy); if (l) for (const k of l) if (free[k]) out.push(k);
			}
			return out;
		};
		function spacingOf(ch) { // distanța medie între puncte-token consecutive
			const t = ch.pts.filter((p) => p.tok);
			if (t.length < 2) return 0;
			let s = 0; for (let i = 1; i < t.length; i++) s += Math.hypot(t[i].x - t[i - 1].x, t[i].y - t[i - 1].y);
			return s / (t.length - 1);
		}
		function grow(ch) {
			let grew = false;
			for (let end = 0; end <= 1; end++) {
				for (let it = 0; it < 10000; it++) {
					if (ch.closed) break;
					const e = endInfo(ch, end);
					if (e.len === 0) break;
					// la o linie plină, direcția și linia de referință vin DOAR din partea plină (punctele absorbite
					// nu au voie să-i schimbe direcția, altfel linia „cotește” din punct în punct)
					if (!ch.tokenLine) {
						const solid = ch.pts.filter((p) => !p.tok);
						if (solid.length >= 2) {
							const es = endInfo({ pts: solid }, end);
							if (es.len > 0) { e.dx = es.dx; e.dy = es.dy; e.refX = es.x; e.refY = es.y; e.len = es.len; }
						}
					}
					const sp = ch.tokenLine ? spacingOf(ch) : 0;
					// o linie plină care e de fapt o pată (abia mai lungă decât lată, ex. un cap de notă) nu „crește”
					let solidLen = 0, mwS = 0;
					if (!ch.tokenLine) {
						const solid = ch.pts.filter((p) => !p.tok);
						mwS = median(solid.filter((p) => p.wid > 0).map((p) => p.wid));
						solidLen = chainLen(solid);
						if (mwS > 2 * PX && solidLen + mwS < 2.5 * mwS) break;
					}
					const tol = baseTol + Math.atan2(1, e.len);
					let best = -1, bd = Infinity;
					for (const k of nearTokens(e.x, e.y, G(2.2 * U(e.p.wid || 0)))) {
						const t = tokens[k];
						if (!o.edge && t.pol !== e.p.pol) continue;
						const vx = t.x - e.x, vy = t.y - e.y, dist = Math.hypot(vx, vy);
						if (dist > G(Math.max(t.wid || 0, e.p.wid || 0)) || dist < 0.5 * PX) continue;
						if (!ch.tokenLine && dist > Math.max(4 * U(mwS), 0.6 * solidLen)) continue; // un punct nu e mai departe decât linia e de lungă
						if (sp > 0 && (dist > 1.6 * sp || dist < 0.55 * sp)) continue;
						if (ch.tokenLine && Math.max(t.sig, e.p.sig) / Math.min(t.sig, e.p.sig) > 2.01) continue;
						if (angBetween(e.dx, e.dy, vx / dist, vy / dist) > tol) continue;
						// la o linie din puncte se tolerează mai mult; la o linie plină, pata trebuie să fie
						// exact pe prelungire și de aceeași mărime (altfel e o pată de la o intersecție → „cârlig”)
						const mw = U(e.p.wid || 0);
						const latMax = ch.tokenLine ? Math.max(1.5, 0.2 * dist) : Math.max(0.75, 0.35 * mw + 0.5);
						if (Math.abs(-vx * e.dy + vy * e.dx) > latMax) continue;
						if (e.refX !== undefined && Math.abs(-(t.x - e.refX) * e.dy + (t.y - e.refY) * e.dx) > latMax) continue;
						if (!ch.tokenLine && (t.wid > 2.2 * mw + 1 || t.wid < 0.4 * mw)) continue;
						// o linie PLINĂ nu „sare” la un punct peste hârtie albă: doar dacă e lipit de capăt sau golul e cerneală
						if (!ch.tokenLine && dist > 2 * mw + PX && !(o.covered && o.covered(e, { x: t.x, y: t.y }))) continue;
						if (dist < bd) { bd = dist; best = k; }
					}
					if (best < 0) break;
					free[best] = false; grew = true;
					const t = tokens[best];
					const np = { x: t.x, y: t.y, nx: -e.dy, ny: e.dx, S: t.S, sig: t.sig, pol: t.pol, wid: t.wid, A: 0, c: t.c, tok: true, gap: true };
					if (end === 1) ch.pts.push(np);
					else { ch.pts[0].gap = true; np.gap = false; ch.pts.unshift(np); }
				}
			}
			return grew;
		}
		// 8c. linii formate DOAR din puncte: ≥3 puncte coliniare, spațiere regulată
		const order = tokens.map((_, k) => k).sort((a, b) => tokens[b].S - tokens[a].S);
		function seedTokenLines() {
		let made0 = 0;
		for (const ka of order) {
			if (!free[ka]) continue;
			const a = tokens[ka];
			// (o linie PUNCTATĂ are pasul de câteva diametre de punct: cel mult 4 × diametrul; puncte mai rare aliniate —
			//  puncte de prelungire ale unor note vecine — nu sunt o linie peste hârtia dintre ele)
			const gA = Math.min(G(a.wid || 0), 4 * U(a.wid || 0));
			const nb = nearTokens(a.x, a.y, gA).filter((k) => k !== ka)
				.map((k) => ({ k, d: Math.hypot(tokens[k].x - a.x, tokens[k].y - a.y) }))
				.filter((z) => z.d <= gA && z.d >= PX).sort((p, q) => p.d - q.d);
			let made = null;
			for (const { k: kb, d: dab } of nb) {
				const b = tokens[kb];
				if (b.pol !== a.pol || Math.max(a.sig, b.sig) / Math.min(a.sig, b.sig) > 2.01) continue;
				if (Math.max(a.wid, b.wid) / Math.max(0.5, Math.min(a.wid, b.wid)) > 1.7) continue;
				const ux = (b.x - a.x) / dab, uy = (b.y - a.y) / dab;
				let bestC = -1, bestA = Infinity;
				const gB = Math.min(G(b.wid || 0), 4 * U(b.wid || 0));
				for (const kc of nearTokens(b.x, b.y, gB)) {
					if (kc === ka || kc === kb) continue;
					const c = tokens[kc];
					if (c.pol !== a.pol || Math.max(c.sig, b.sig) / Math.min(c.sig, b.sig) > 2.01) continue;
					if (Math.max(c.wid, b.wid) / Math.max(0.5, Math.min(c.wid, b.wid)) > 1.7) continue;
					const vx = c.x - b.x, vy = c.y - b.y, dbc = Math.hypot(vx, vy);
					if (dbc > gB || dbc < 0.6 * dab || dbc > 1.6 * dab) continue;
					const an = angBetween(ux, uy, vx / dbc, vy / dbc);
					if (an > baseTol * 0.7 || Math.abs(-vx * uy + vy * ux) > Math.max(1, 0.15 * dbc)) continue;
					if (an < bestA) { bestA = an; bestC = kc; }
				}
				if (bestC >= 0) { made = [ka, kb, bestC]; break; }
			}
			if (!made) continue;
			made.forEach((k) => { free[k] = false; });
			const pts = made.map((k, i) => {
				const t = tokens[k];
				return { x: t.x, y: t.y, nx: 0, ny: 0, S: t.S, sig: t.sig, pol: t.pol, wid: t.wid, A: 0, c: t.c, tok: true, gap: i > 0 };
			});
			const ch = { pts, closed: false, tokenLine: true };
			grow(ch);
			live.push(ch);
			made0++;
		}
		return made0;
		}

		// întâi liniile întrerupte (șiruri uniforme de liniuțe), apoi bucla principală: punți (ocluzii) → puncte la capete
		// → linii din puncte, până nu se mai schimbă nimic
		if (!o.edge && !o.coveredOnly && !o.bridgeWhite) joinDashes();
		for (let round = 0; round < 8; round++) {
			let changed = joinEnds();
			if (useTok) {
				for (const ch of live) if (grow(ch)) changed++;
				changed += seedTokenLines();
			}
			if (!changed) break;
		}
		return live;
	}

	// ------------------------------------------------------------------
	// 9. Despicare la COLȚURI + clasificare DREAPTĂ / CURBĂ
	// ------------------------------------------------------------------
	function arcLengths(pts) {
		const s = new Float64Array(pts.length);
		for (let i = 1; i < pts.length; i++) s[i] = s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
		return s;
	}
	function pointAt(pts, s, t) {
		if (t <= 0) return pts[0];
		if (t >= s[s.length - 1]) return pts[pts.length - 1];
		let lo = 0, hi = s.length - 1;
		while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m] <= t) lo = m; else hi = m; }
		const f = (t - s[lo]) / Math.max(1e-9, s[hi] - s[lo]);
		return { x: pts[lo].x + f * (pts[hi].x - pts[lo].x), y: pts[lo].y + f * (pts[hi].y - pts[lo].y) };
	}
	function turnAt(pts, s, i, W) {
		const P = pts[i], A = pointAt(pts, s, s[i] - W), B = pointAt(pts, s, s[i] + W);
		const ax = P.x - A.x, ay = P.y - A.y, bx = B.x - P.x, by = B.y - P.y;
		const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
		if (la < 1e-6 || lb < 1e-6) return 0;
		return angBetween(ax / la, ay / la, bx / lb, by / lb);
	}

	function splitCorners(pts, W, thetaC) {
		const n = pts.length, s = arcLengths(pts), L = s[n - 1];
		if (n < 5 || L < 4 * W) return [pts];
		const t1 = new Float64Array(n), cand = [];
		for (let i = 0; i < n; i++) {
			if (s[i] < W || s[i] > L - W) continue;
			t1[i] = turnAt(pts, s, i, W);
			if (t1[i] < thetaC) continue;
			if (s[i] >= 2 * W && s[i] <= L - 2 * W) {
				const t2 = turnAt(pts, s, i, 2 * W);
				if (t2 > 1.6 * t1[i]) continue; // cotitura crește cu fereastra → curbă lină, nu colț
			}
			// un colț adevărat schimbă direcția și pe termen lung (un zig-zag local, de ex. la o
			// intersecție, revine la direcția inițială)
			const Wb = Math.min(4 * W, s[i], L - s[i]);
			if (Wb > W && turnAt(pts, s, i, Wb) < 0.7 * thetaC) continue;
			cand.push(i);
		}
		// păstrează doar maximul local (în ±W)
		const cuts = [];
		for (const i of cand) {
			let isMax = true;
			for (const j of cand) if (j !== i && Math.abs(s[j] - s[i]) <= W && (t1[j] > t1[i] || (t1[j] === t1[i] && j < i))) { isMax = false; break; }
			if (isMax) cuts.push(i);
		}
		if (!cuts.length) return [pts];
		const out = []; let start = 0;
		for (const c of cuts) { out.push(pts.slice(start, c + 1)); start = c; }
		out.push(pts.slice(start));
		return out.map((p, k) => (k > 0 ? [Object.assign({}, p[0], { gap: false })].concat(p.slice(1)) : p));
	}

	// ÎNGUSTAREA spre capete a unei bucăți: lățimea transversală a cernelii (doar cea legată de axă) la 20% și la 80% din
	// lungime, raportată la cea de la mijloc. O BARĂ (dreptunghi, capsulă) are lățimea constantă: raport ≈ 1. O pată OVALĂ
	// (elipsă) se îngustează spre capete: √(1 − 0.6²) = 0.8. Fără unități: un raport de lățimi. inkF(x, y) → 0…1.
	function taperRatio(inkF, x1, y1, x2, y2, thick) {
		const L = Math.hypot(x2 - x1, y2 - y1); if (!(L > 0)) return 1;
		const ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux, R = 1.5 * thick + 2 * PX, st = 0.25 * PX;
		const at = (f) => {
			const cx = x1 + ux * L * f, cy = y1 + uy * L * f;
			let s = Math.max(0, Math.min(1, inkF(cx, cy))) * st;
			for (const sg of [1, -1]) for (let q = st; q <= R; q += st) {
				const v = Math.max(0, Math.min(1, inkF(cx + sg * nx * q, cy + sg * ny * q)));
				if (v < 0.25) break;
				s += v * st;
			}
			return s;
		};
		const w = (f) => (at(f - 0.04) + at(f) + at(f + 0.04)) / 3; // (media pe o fereastră mică: zgomot de pixel)
		const w50 = w(0.5);
		return w50 > 0 ? Math.min(w(0.2), w(0.8)) / w50 : 1;
	}

	function fitLine(pts) {
		const n = pts.length;
		let mx = 0, my = 0;
		for (const p of pts) { mx += p.x; my += p.y; }
		mx /= n; my /= n;
		let sxx = 0, syy = 0, sxy = 0;
		for (const p of pts) { const dx = p.x - mx, dy = p.y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
		const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th);
		let maxDev = 0, ss = 0, tmin = Infinity, tmax = -Infinity;
		for (const p of pts) {
			const dx = p.x - mx, dy = p.y - my, dv = -dx * uy + dy * ux, t = dx * ux + dy * uy;
			ss += dv * dv; if (Math.abs(dv) > maxDev) maxDev = Math.abs(dv);
			if (t < tmin) tmin = t; if (t > tmax) tmax = t;
		}
		// orientează segmentul în sensul lanțului (de la primul la ultimul punct)
		const tf = (pts[0].x - mx) * ux + (pts[0].y - my) * uy, tl = (pts[n - 1].x - mx) * ux + (pts[n - 1].y - my) * uy;
		const t0 = tf <= tl ? tmin : tmax, t1 = tf <= tl ? tmax : tmin;
		return {
			x1: mx + t0 * ux, y1: my + t0 * uy, x2: mx + t1 * ux, y2: my + t1 * uy,
			maxDev, rms: Math.sqrt(ss / n), ux, uy,
		};
	}

	// Cerc prin metoda TAUBIN (1991), varianta Newton a lui Chernov: ajustare algebrică normalizată cu gradientul,
	// fără deplasarea sistematică spre cercuri mici a metodei Kåsa pe arce scurte.
	function fitCircle(pts) {
		const n = pts.length; if (n < 5) return null;
		let mx = 0, my = 0; for (const p of pts) { mx += p.x; my += p.y; } mx /= n; my /= n;
		let Mxx = 0, Myy = 0, Mxy = 0, Mxz = 0, Myz = 0, Mzz = 0;
		for (const p of pts) {
			const X = p.x - mx, Y = p.y - my, Z = X * X + Y * Y;
			Mxy += X * Y; Mxx += X * X; Myy += Y * Y; Mxz += X * Z; Myz += Y * Z; Mzz += Z * Z;
		}
		Mxx /= n; Myy /= n; Mxy /= n; Mxz /= n; Myz /= n; Mzz /= n;
		const Mz = Mxx + Myy, Cov = Mxx * Myy - Mxy * Mxy, Var = Mzz - Mz * Mz;
		const A3 = 4 * Mz, A2 = -3 * Mz * Mz - Mzz;
		const A1 = Var * Mz + 4 * Cov * Mz - Mxz * Mxz - Myz * Myz;
		const A0 = Mxz * (Mxz * Myy - Myz * Mxy) + Myz * (Myz * Mxx - Mxz * Mxy) - Var * Cov;
		let x = 0, y = A0;
		for (let it = 0; it < 99; it++) { // rădăcina cea mai mică a polinomului caracteristic, din 0
			const Dy = A1 + x * (2 * A2 + 3 * A3 * x), xn = x - y / Dy;
			if (xn === x || !Number.isFinite(xn)) break;
			const yn = A0 + xn * (A1 + xn * (A2 + xn * A3));
			if (Math.abs(yn) >= Math.abs(y)) break;
			x = xn; y = yn;
		}
		const DET = x * x - x * Mz + Cov;
		if (!(Math.abs(DET) > 1e-12)) return null;
		const Xc = (Mxz * (Myy - x) - Myz * Mxy) / DET / 2, Yc = (Myz * (Mxx - x) - Mxz * Mxy) / DET / 2;
		const R = Math.sqrt(Xc * Xc + Yc * Yc + Mz), cx = Xc + mx, cy = Yc + my;
		if (!Number.isFinite(R)) return null;
		let ss = 0; for (const p of pts) { const e = Math.hypot(p.x - cx, p.y - cy) - R; ss += e * e; }
		return { cx, cy, r: R, rms: Math.sqrt(ss / n) };
	}

	// ------------------------------------------------------------------
	// 10. Conducta completă
	// ------------------------------------------------------------------
	const DEFAULTS = {
		mode: 'lines',        // 'lines' (trasee) | 'edges' (margini / contururi)
		polarity: 'auto',     // 'auto' | 'dark' | 'light' | 'both'
		minWidth: 1,          // grosime minimă căutată (px) — limita de eșantionare
		maxWidth: 'auto',     // grosime maximă căutată: 'auto' = maxWidthFrac × latura mică a imaginii; sau px expliciți
		maxWidthFrac: 0.2,    // (pentru 'auto': o linie trebuie să încapă în imagine de minAspect ori mai lungă decât groasă)
		contrast: 0.08,       // contrast minim (0..1)
		edgeSigma: 1.2,       // netezire pentru margini (σ, px)
		gapRatio: 12,         // gol maxim peste care se face punte = gapRatio × grosimea liniei; 0 = fără punți
		gapAngle: 12,         // toleranță de unghi la punți (grade)
		bridgeWhite: false,   // punți între PERECHI de bucăți peste hârtie albă (vechea regulă). Implicit nu: peste alb se leagă doar
													// șiruri de ≥ 3 liniuțe uniforme (linii întrerupte); peste goluri acoperite (ocluzii), mereu
		dotted: true,         // linii din puncte separate
		minAspect: 2,         // lungime minimă raportată = minAspect × grosimea (podea: 6σ0, rezoluția detectorului)
		straightTol: 0.75,    // abatere max. de la dreaptă pentru „dreaptă” = straightTol × grosimea (podea 1 px) + 0.5% din lungime
		cornerAngle: 35,      // cotitură bruscă ≥ atât → colț → se despică (grade), 0 = nu
		maxTurn: 30,          // cotitura maximă între 2 puncte vecine la urmărire (grade)
		commonInk: false,     // grosime sub-pixel: presupune aceeași cerneală pentru toate liniile
		maxPixels: 6e6,       // buget de pixeli; peste el imaginea se micșorează DOAR cât trăsătura cea mai subțire
													// rămâne ≥ minStrokePx (altfel se lucrează la rezoluția originală). 0 = niciodată.
		inkRef: true,         // grosimea liniilor sub-eșantionate (< 3 eșantioane): contrastul cernelii din jur
		minStrokePx: 2,       // grosimea minimă pe care o păstrează micșorarea (px de lucru)
		autoNoise: true,      // ridică pragurile automat pe imagini cu zgomot / textură
		innerDetail: false,   // ignoră detaliile (luciu, textură) din interiorul liniilor groase
		peel: true,           // a doua trecere: linii ascunse sub alte linii
		skeleton: true,       // scheletul formelor rămase neexplicate
	};
	// pragurile derivate (toate relative la grosimea t a trăsăturii)
	// σ0 = scara cea mai fină a detectorului (rezoluția lui). O bucată mai scurtă decât suportul filtrului (~±3σ0)
	// nu se poate deosebi de răspunsul unui colț sau al unui capăt: aceasta e podeaua lungimii, nu un prag de domeniu.
	// Rezoluția REALĂ a imaginii poate fi mai grosieră decât grila (o imagine mărită, o fotografie neclară): atunci
	// σ0 urcă la netezirea proprie a imaginii (o.psf, măsurată după validare), ca pragul să urmeze conținutul, nu pixelii.
	const sigma0 = (o) => Math.max(0.75 * PX, (o.minWidth || 1) / 2, o.psf || 0);
	const minLen = (o, t) => Math.max(o.minAspect * (t || 0), 6 * sigma0(o));          // lungimea minimă a unei linii
	const tolS = (o, L, t) => Math.max(PX, o.straightTol * (t || 0)) + 0.005 * L;        // abaterea max. a unei drepte
	const gapOf = (o, t) => o.gapRatio * U(t);                                           // golul maxim

	function detectStage(gray, w, h, o, progress) {
		const N = w * h, acc = newAcc(N), buf = [];
		const noise = o.fixedNoise !== undefined ? o.fixedNoise : o.autoNoise ? estimateNoise(gray, w, h, { contrast: o.contrast, tile: tileOf(o, w, h), pol: o.polarity === 'dark' ? 1 : o.polarity === 'light' ? -1 : 0 }) : 0;
		o.noiseSigma = noise;
		for (let i = 0; i < 8; i++) buf.push(new Float32Array(N));
		let pol = 0, scales = [];
		if (o.mode === 'edges') {
			progress && progress('margini', 0.2);
			scanEdges(gray, w, h, o.edgeSigma, o.thrLow, acc, buf, noise, o.noiseLow);
			scales = [o.edgeSigma];
		} else {
			if (o.polarity === 'dark') pol = 1;
			else if (o.polarity === 'light') pol = -1;
			else if (o.polarity === 'both') pol = 0;
			else { // auto: fundalul e culoarea majoritară
				const sample = []; for (let i = 0; i < N; i += Math.max(1, (N / 20000) | 0)) sample.push(gray[i]);
				pol = median(sample) >= 0.5 ? 1 : -1;
			}
			scales = scaleList(o.minWidth, o.maxWidth);
			scales.forEach((s, k) => {
				progress && progress('scara σ=' + s.toFixed(2), 0.05 + 0.7 * k / scales.length);
				scanRidgeScale(gray, w, h, s, pol, o.thrLow, acc, buf, noise, o.noiseLow);
			});
		}
		progress && progress('curățare', 0.78);
		const { P, G } = collect(acc, w, h, o.thrLow);
		let alive = P.n;
		P.A = new Float32Array(P.n); P.c = new Float32Array(P.n); P.v = new Float32Array(P.n);
		if (o.mode !== 'edges') {
			progress && progress('verificare pe profil brut', 0.8);
			validate(gray, w, h, P, G, o);
			alive = suppress(P, G, w, h, o);
		}
		// NETEZIREA PROPRIE a imaginii (σ al „petei” optice). Varianța profilului unei linii = varianța ei geometrică
		// (lățimea²/12, cu lățimea A/c) + netezirea imaginii + ce adaugă citirea (pixelul 1/12 și interpolarea biliniară
		// 1/6 eșantion²). Din fiecare profil (la scara fină) se scade partea geometrică; ce rămâne e aceeași netezire
		// pentru toate liniile, deci se ia mediana. Pe o imagine mărită de k ori crește de k ori; pe una nativă e mică.
		let psf = 0;
		if (o.mode !== 'edges') {
			const vs = [];
			for (let i = 0; i < P.n; i++) if (P.kind[i] === 0 && P.d[i] === 1 && P.v[i] > 0 && P.c[i] > 0 && isAlive(P, G, i)) {
				const wa = P.A[i] / P.c[i];
				vs.push(P.v[i] - wa * wa / 12);
			}
			if (vs.length >= 50) psf = Math.sqrt(Math.max(0, percentile(vs, 0.5) - PX * PX / 4));
		}
		return { P, G, pol, scales, rawPoints: P.n, alivePoints: alive, noise, psf };
	}

	// Fiecare punct candidat e verificat pe imaginea BRUTĂ (nenetezită): de-a lungul normalei
	// trebuie să existe cerneală cu contrast suficient. Altfel e doar „ceață” de la netezire
	// (prelungiri dincolo de capete, punți false între obiecte apropiate) și dispare.
	// Tot aici se rafinează poziția (centrul de masă al profilului) și se măsoară aria.
	function validate(gray, w, h, P, G, o) {
		const cMin = Math.max(0.6 * o.contrast, 2.5 * (o.noiseSigma || 0));
		const ds = new Map(); // imaginea mediată pe blocuri d×d (textura mai mică de d px dispare)
		const level = (d) => { if (!ds.has(d)) ds.set(d, boxDown(gray, w, h, d)); return ds.get(d); };
		let alive = 0;
		for (let i = 0; i < P.n; i++) {
			if (!isAlive(P, G, i)) continue;
			let ok = false;
			if (P.kind[i] === 0) {
				const d = P.d[i];
				// la scările grosiere poziția inițială poate fi în eroare cu până la d/2 px → caută mai larg
				let m = measureProfile(gray, w, h, P.x[i], P.y[i], P.nx[i], P.ny[i], P.sig[i], P.pol[i], d > 1 ? 0.5 * d + 0.75 : 0.75);
				let fog = false;
				if (d > 1) {
					// la scară mare: măsoară pe imaginea mediată (robust la luciu / textură din interiorul liniei)
					const L = level(d), h2 = (d - 1) / 2;
					const md = measureProfile(L.img, L.W, L.H, (P.x[i] - h2) / d, (P.y[i] - h2) / d, P.nx[i], P.ny[i], P.sig[i] / d, P.pol[i]);
					const mm = md && { off: md.off * d, A: md.A * d, c: md.c, v: md.v * d * d };
					// trebuie să existe cerneală reală și în imaginea brută, pe corpul liniei
					// (altfel e „ceață” de la netezire, de exemplu golul dintre două liniuțe)
					const Wd = mm ? mm.A / mm.c : 0;
					const bc = mm ? bodyContrast(gray, w, h, P.x[i] + mm.off * P.nx[i], P.y[i] + mm.off * P.ny[i], P.nx[i], P.ny[i], Wd, P.pol[i]) : 0;
					// ... și în CENTRUL ei: două linii subțiri paralele, apropiate (ex. liniile unui portativ),
					// la scară mare par o singură linie groasă cu centrul ALB între ele → „fantomă”, se aruncă
					const cc = mm ? bodyContrast(gray, w, h, P.x[i] + mm.off * P.nx[i], P.y[i] + mm.off * P.ny[i], P.nx[i], P.ny[i], Wd, P.pol[i], 0.15) : 0;
					if (!mm || bc < Math.max(0.5 * cMin, 0.4 * mm.c) || cc < 0.15 * mm.c) { m = null; fog = !!mm; }
					// Dacă profilul brut a „văzut” toată cerneala (aceeași arie ca pe imaginea mediată) se crede
					// măsurătoarea brută, inclusiv grosimea: o linie subțire nu trece drept linie groasă.
					// Dacă a văzut doar o parte (luciu, textură care rupe profilul), se folosește cea mediată.
					else if (!(m && m.A >= 0.7 * mm.A)) m = mm;
				}
				// ... și PLINĂ: dacă pe dinăuntru are goluri albe (cerneală, hârtie, cerneală), sunt mai multe linii
				// lipite (grinzile unui grup de note de 1/32, despărțite de câte un pixel alb), nu una groasă
				// (un gol interior se poate vedea doar dacă linia are măcar 3 eșantioane: cerneală, hârtie, cerneală)
				if (m && m.c > 0 && m.A / m.c >= 3 * PX) {
					const Wm = m.A / m.c, cx0 = P.x[i] + m.off * P.nx[i], cy0 = P.y[i] + m.off * P.ny[i];
					const pa = bilinear(gray, w, h, cx0 + P.nx[i] * (Wm / 2 + 1.5 * PX), cy0 + P.ny[i] * (Wm / 2 + 1.5 * PX));
					const pb = bilinear(gray, w, h, cx0 - P.nx[i] * (Wm / 2 + 1.5 * PX), cy0 - P.ny[i] * (Wm / 2 + 1.5 * PX));
					const paper = P.pol[i] >= 0 ? Math.max(pa, pb) : Math.min(pa, pb);
					const inkF = (t) => { const I = bilinear(gray, w, h, cx0 + P.nx[i] * t, cy0 + P.ny[i] * t); return (P.pol[i] >= 0 ? paper - I : I - paper) / m.c; };
					const prof = []; for (let t = -Wm / 2 + 0.5 * PX; t <= Wm / 2 - 0.5 * PX + 1e-9; t += 0.5 * PX) prof.push(inkF(t));
					let gaps = 0, seenInk = false, inGap = false;
					for (let k = 0; k < prof.length; k++) {
						if (prof[k] >= 0.6) { if (inGap) gaps++; seenInk = true; inGap = false; }
						else if (prof[k] < 0.3 && seenInk) inGap = true;
					}
					// (rămâne până după suprimare: mai șterge ceața de scară mare din jur, dar nu și liniile fine din el)
					if (gaps >= 1) { P.striped = P.striped || new Uint8Array(P.n); P.striped[i] = 1; }
				}
				// + grosimea reală trebuie să fie pe măsura scării la care a fost găsit punctul
				//   (o linie subțire „găsită” la scară mare = ceață între obiecte apropiate)
				// (centrul de masă se poate muta față de centrul Steger: mult la linii late cu profil asimetric
				//  — umbră pe o parte, luciu — dar puțin la linii subțiri)
				// la scara fină, o linie apropiată de altceva mai închis împinge centrul Steger cu ~1 px: se mai
				// măsoară o dată în centrul de masă găsit; dacă profilul „converge” acolo, punctul e bun
				if (m && d === 1 && Math.abs(m.off) > 0.75 * PX && Math.abs(m.off) <= 1.6 * PX && m.c >= cMin) {
					const x2 = P.x[i] + m.off * P.nx[i], y2 = P.y[i] + m.off * P.ny[i];
					const m2 = measureProfile(gray, w, h, x2, y2, P.nx[i], P.ny[i], P.sig[i], P.pol[i]);
					if (m2 && Math.abs(m2.off) <= 0.3 * PX) m = { off: m.off + m2.off, A: m2.A, c: m2.c, v: m2.v, conv: true };
				}
				const centered = m && (m.conv || Math.abs(m.off) <= Math.max(0.75 * PX, 0.6 * P.d[i], d > 1 ? 0.3 * m.A / m.c : 0));
				if (m && m.c >= cMin && centered && m.A / m.c >= 0.3 * P.sig[i] - 0.3) {
					P.x[i] += m.off * P.nx[i]; P.y[i] += m.off * P.ny[i]; P.A[i] = m.A; P.c[i] = m.c; P.v[i] = m.v || 0; ok = true;
				} else {
					// 1 fără profil de cerneală · 2 ceață la scară mare · 3 contrast mic · 4 centrul cernelii e în altă parte
					// 5 cerneala e mult mai subțire decât scara la care a fost văzută
					P.why[i] = !m ? (fog ? 2 : 1) : m.c < cMin ? 3 : !centered ? 4 : 5;
					if (m) P.c[i] = m.c;
				}
			} else {
				const m = measureBlob(gray, w, h, P.x[i], P.y[i], P.sig[i], P.pol[i]);
				if (m && m.c >= cMin && Math.hypot(m.x - P.x[i], m.y - P.y[i]) <= Math.max(1.5 * PX, 0.75 * P.sig[i])) {
					P.x[i] = m.x; P.y[i] = m.y; P.A[i] = m.A; P.c[i] = m.c; ok = true;
				} else P.why[i] = m && m.c < cMin ? 3 : 6;
			}
			if (ok) alive++; else kill(P, G, i);
		}
		// centrul măsurat poate fi în alt pixel decât cel în care a fost găsit punctul: indexul se mută acolo
		// (doar dacă pixelul nou e liber — niciun punct bun nu se pierde la o coliziune)
		for (let i = 0; i < P.n; i++) {
			if (!isAlive(P, G, i)) continue;
			const px = Math.round(P.x[i]), py = Math.round(P.y[i]);
			if (px < 0 || py < 0 || px >= w || py >= h) continue;
			const k = py * w + px, M = G.maps[P.layer[i]];
			if (k === P.pix[i] || M[k] >= 0) continue;
			M[P.pix[i]] = -1; M[k] = i; P.pix[i] = k;
		}
		return alive;
	}

	function thresholds(o) {
		const c = Math.max(0.005, o.contrast);
		const thrHigh = o.mode === 'edges' ? 0.35 * c : 0.30 * c;
		// pragurile relative la zgomot: un punct trebuie să iasă de ~5σ (sămânță) / ~3σ (continuare)
		return { thrHigh, thrLow: 0.5 * thrHigh, noiseHigh: 5, noiseLow: 3 };
	}

	// Etapele 5-9 (rapide): pot fi re-rulate când se schimbă doar setările de grupare.
	function groupStage(gray, w, h, det, o) {
		const { P, G } = det;
		if (o.debugHook) o.debugHook('puncte', det);
		// nivelul hârtiei pentru o linie întreagă: din 7 puncte de-a lungul ei (un singur punct poate cădea
		// exact pe o încrucișare cu altă linie)
		const bgLine = (pts) => {
			const n = pts.length, vals = [];
			for (let k = 0; k < 7; k++) vals.push(bgAt(pts[Math.min(n - 1, Math.round((k + 0.5) * n / 7))]));
			return pts[0].pol >= 0 ? Math.max(...vals) : Math.min(...vals);
		};
		// nivelul hârtiei lângă un punct: partea MAI ALBĂ (pentru linii închise) dintre cele două părți, la două
		// distanțe — dacă pe o parte e lipită o pată, cealaltă parte tot arată hârtia
		const bgAt = (p) => {
			if (edge) return 1;
			const nx = p.nx || 0, ny = p.ny || 1, vals = [];
			const hw = 0.5 * (p.wid || 1), gap = Math.max(2 * PX, 0.4 * (p.wid || 1));
			for (const d of [hw + gap, hw + 2 * gap]) {
				vals.push(bilinear(gray, w, h, p.x + d * nx, p.y + d * ny), bilinear(gray, w, h, p.x - d * nx, p.y - d * ny));
			}
			return p.pol >= 0 ? Math.max(...vals) : Math.min(...vals);
		};
		const edge = o.mode === 'edges';
		const { chains, used: usedPts } = link(P, G, w, h, Object.assign({}, o, { edge }));
		// jurnalul bucăților aruncate (doar pentru „de ce nu e linie aici?”)
		const rejected = [];
		const rej = (piece, code, info) => {
			if (!o.logRejects || rejected.length >= 60000) return;
			const st = Math.max(1, Math.ceil(piece.length / 40)), pts = [];
			for (let k = 0; k < piece.length; k += st) pts.push([piece[k].x, piece[k].y]);
			const z = piece[piece.length - 1]; pts.push([z.x, z.y]);
			rejected.push(Object.assign({ code, pts }, info));
		};

		// puncte geometrice + măsurare profil
		const mk = (i) => ({
			x: P.x[i], y: P.y[i], nx: P.nx[i], ny: P.ny[i], S: P.S[i], sig: P.sig[i],
			pol: P.pol[i], d: P.d[i], A: P.A[i], c: P.c[i], v: P.v ? P.v[i] : 0, wid: 0, tok: false, gap: false,
		});
		let objs = [];
		for (const ids of chains) objs.push({ pts: ids.map(mk), closed: false });
		objs.forEach(smoothCoarse);
		// închidere naturală: capătul ajunge înapoi lângă început
		for (const ch of objs) {
			const n = ch.pts.length;
			if (n > 8) {
				const a = ch.pts[0], b = ch.pts[n - 1], sp = 2.5 * Math.max(PX, a.d, b.d);
				if (Math.hypot(a.x - b.x, a.y - b.y) <= sp && chainLen(ch.pts) > 6 * sp) ch.closed = true;
			}
		}

		// grosime: aria / contrastul de referință al liniei
		let globalInk = 0;
		if (!edge && o.commonInk) {
			const cs = []; objs.forEach((ch) => ch.pts.forEach((p) => { if (p.c > 0) cs.push(p.c); }));
			globalInk = percentile(cs, 0.95);
		}
		// Aria cernelii pe profil (A = grosime × contrast) se conservă la eșantionare; contrastul de VÂRF nu: o linie
		// îngustă față de netezirea imaginii (pixel × interpolare × optica scanerului) are vârful mai deschis decât
		// cerneala ei — cu atât mai deschis cu cât e mai subțire și cu cât e mai oblică față de grila de pixeli. Acolo
		// A / vârf ar umfla grosimea (și ar face-o dependentă de rotație). Pentru astfel de linii contrastul de referință
		// e cel al cernelii din JUR, măsurat direct pe pixeli: hârtia plăcii (percentila 90) minus cerneala ei cea mai
		// închisă (percentila 1), maximul pe plăcile vecine — o măsură fotometrică locală, nu un șablon de formă; nu se
		// schimbă când imaginea e mărită sau micșorată.
		// Cât de „sub-eșantionată” e linia se citește din FORMA profilului, nu din pixeli: ρ = √(12·var) / (A / vârf)
		// e 1 pentru un profil cu platou (linie rezolvată: lățimea din moment = lățimea din arie) și crește când profilul
		// e un vârf netezit (platoul nu se mai vede). ρ nu se schimbă când imaginea e mărită sau micșorată (toate
		// lățimile se scalează la fel), deci nici corecția: între ρ = 1.1 și 1.25 se trece lin de la vârful propriu la
		// referința din jur.
		let inkRef = null, paperAt = null;
		if (!edge) {
			const Tc = tileOf(o, w, h, det), tcx = Math.ceil(w / Tc), tcy = Math.ceil(h / Tc), ref = [new Float32Array(tcx * tcy), new Float32Array(tcx * tcy)];
			const pap = [new Float32Array(tcx * tcy), new Float32Array(tcx * tcy)];
			const buf = [];
			for (let j = 0; j < tcy; j++) for (let i = 0; i < tcx; i++) {
				buf.length = 0;
				for (let y = j * Tc; y < Math.min(h, (j + 1) * Tc); y++) for (let x = i * Tc; x < Math.min(w, (i + 1) * Tc); x++) buf.push(gray[y * w + x]);
				const lo = percentile(buf, 0.01), hi = percentile(buf, 0.99), p10 = percentile(buf, 0.1), p90 = percentile(buf, 0.9);
				ref[0][j * tcx + i] = Math.max(0, p90 - lo); // cerneală închisă pe hârtie deschisă
				ref[1][j * tcx + i] = Math.max(0, hi - p10); // cerneală deschisă pe fond închis
				pap[0][j * tcx + i] = p90; pap[1][j * tcx + i] = p10;
			}
			// nivelul hârtiei din plăcile din jur (cea mai „de hârtie” dintre 3×3 plăci): robust și în aglomerație, unde
			// vecinătatea imediată a unui punct e acoperită de alte trăsături
			paperAt = (x, y, pol) => {
				const R = pap[pol >= 0 ? 0 : 1], i0 = clamp((x / Tc) | 0, 0, tcx - 1), j0 = clamp((y / Tc) | 0, 0, tcy - 1);
				let m = pol >= 0 ? -Infinity : Infinity;
				for (let j = Math.max(0, j0 - 1); j <= Math.min(tcy - 1, j0 + 1); j++) for (let i = Math.max(0, i0 - 1); i <= Math.min(tcx - 1, i0 + 1); i++) m = pol >= 0 ? Math.max(m, R[j * tcx + i]) : Math.min(m, R[j * tcx + i]);
				return m;
			};
			inkRef = (x, y, pol) => {
				const R = ref[pol >= 0 ? 0 : 1], i0 = clamp((x / Tc) | 0, 0, tcx - 1), j0 = clamp((y / Tc) | 0, 0, tcy - 1);
				let m = 0;
				for (let j = Math.max(0, j0 - 1); j <= Math.min(tcy - 1, j0 + 1); j++) for (let i = Math.max(0, i0 - 1); i <= Math.min(tcx - 1, i0 + 1); i++) if (R[j * tcx + i] > m) m = R[j * tcx + i];
				return m;
			};
		}
		// Grosimea corectată e folosită PESTE TOT (tokeni, cârlige, punți, lungimi minime, vizibilitate) și raportată:
		// cu vârful propriu, o linie subțire anti-aliasată ar ieși de 1.5–2 ori prea groasă și ar pica filtrele.
		const setWidths = (ch) => {
			if (edge) return;
			const pc = ch.pts.filter((p) => p.c > 0);
			const cs = pc.map((p) => p.c);
			const hOwn = Math.max(percentile(cs, 0.6), globalInk); // robust la punctele din intersecții
			let href = hOwn;
			if (inkRef && o.inkRef !== false && href > 0 && pc.length) {
				const rho = median(pc.map((p) => Math.sqrt(12 * (p.v || 0)) / (p.A / p.c))); // forma profilului
				const wt = clamp((rho - 1.1) / 0.15, 0, 1);                                  // 0 = rezolvată … 1 = netezită
				if (wt > 0) {
					const n = pc.length, rs = [];
					for (let k = 0; k < 5; k++) { const p = pc[Math.min(n - 1, Math.floor((k + 0.5) * n / 5))]; rs.push(inkRef(p.x, p.y, p.pol)); }
					const cRef = median(rs);
					if (cRef > href) href += wt * (cRef - href);
				}
			}
			ch.pts.forEach((p) => { if (!p.tok) { p.wid = p.c > 0 && href > 0 ? p.A / href : 0; p.widC = p.wid; } });
		};
		objs.forEach(setWidths);

		if (!edge) objs.forEach((ch) => { if (!ch.closed) trimHooks(ch); });
		objs = dedupe(objs, w, h);

		// punți peste goluri
		// Golul dintre două capete e ACOPERIT (ocluzie: linia trece pe sub o altă trăsătură) doar dacă e cerneală pe TOT
		// drumul: media cernelii ≥ jumătate din contrastul liniei ȘI nicio porțiune albă mai lungă decât o podea de
		// eșantionare (max(1 eșantion, jumătate din grosime)). Un gol pe jumătate alb (o tijă între două grinzi
		// vecine, apoi hârtie) nu e ocluzie.
		const coveredGap = (a, b) => {
			if (edge) return false;
			const pa = a.p, L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.ceil(2 * L / PX));
			// (hârtia: cea mai albă dintre vecinătatea capătului și plăcile din jur — lângă o masă, vecinătatea e cerneală)
			const bl = bgAt(pa), bp = paperAt ? paperAt(pa.x, pa.y, pa.pol) : bl, bg = pa.pol >= 0 ? Math.max(bl, bp) : Math.min(bl, bp);
			const cRef = pa.c > 0 ? pa.c : 0.3, mw = U(a.mw || pa.wid || 0), st = L / n;
			let ink = 0, run = 0, maxRun = 0;
			for (let j = 1; j < n; j++) {
				const I = bilinear(gray, w, h, a.x + (b.x - a.x) * j / n, a.y + (b.y - a.y) * j / n);
				const v = pa.pol >= 0 ? bg - I : I - bg;
				ink += Math.max(0, v);
				if (v < 0.5 * cRef) { run += st; if (run > maxRun) maxRun = run; } else run = 0;
			}
			return ink / (n - 1) >= 0.5 * cRef && maxRun <= Math.max(PX, 0.5 * mw);
		};
		// dincolo de capăt, spre celălalt capăt: o liniuță se termină drept (hârtie pe direcție și lateral);
		// vârful subțire al unui legato, nepreluat de urmărire, o ia în lateral (cerneală alături, hârtie pe direcție)
		const turnsAway = (e, ux, uy) => {
			if (edge) return false;
			const pa = e.p, cRef = pa.c > 0 ? pa.c : 0.3, bg = bgAt(pa), mw = U(e.mw || 1);
			const inkAt = (x, y) => { const I = bilinear(gray, w, h, x, y); return pa.pol >= 0 ? bg - I : I - bg; };
			let paper = 0;
			// se privește ~3 grosimi dincolo de capăt (cel puțin 3 eșantioane), cu pași de o jumătate de eșantion
			const rMax = Math.max(3 * PX, 3 * mw), st = 0.5 * PX;
			for (let r = PX; r <= rMax + 1e-9; r += st) {
				const x = e.x + ux * r, y = e.y + uy * r, on = inkAt(x, y);
				let off = 0;
				for (const q of [0.5 * mw + PX, 0.5 * mw + 1.5 * PX]) off = Math.max(off, inkAt(x - uy * q, y + ux * q), inkAt(x + uy * q, y - ux * q));
				if (on < 0.5 * cRef && off >= 0.5 * cRef) return true;
				if (on < 0.5 * cRef && off < 0.35 * cRef) { if (++paper >= 2) return false; } else paper = 0;
			}
			return false;
		};
		// capăt LIBER: pe semicercul (±75°) de dincolo de capătul real al cernelii, la 1.5 și 2.5 eșantioane (plus jumătate de
		// grosime spre lateral), e numai hârtie — liniuța unei linii întrerupte se termină în alb; o grindă are o tijă lipită
		const freeEnd = (e) => {
			if (edge) return true;
			const pa = e.p, cRef = pa.c > 0 ? pa.c : 0.3, bl = bgAt(pa), bp = paperAt ? paperAt(pa.x, pa.y, pa.pol) : bl;
			const bg = pa.pol >= 0 ? Math.max(bl, bp) : Math.min(bl, bp), mw = U(e.mw || pa.wid || 0);
			const inkAt = (x, y) => { const I = bilinear(gray, w, h, x, y); return (pa.pol >= 0 ? bg - I : I - bg) >= 0.5 * cRef; };
			// capătul REAL al cernelii, pe axă (traseul se oprește de obicei înainte de capacul liniuței)
			let t0 = 0;
			for (let t = 0; t <= 0.5 * mw + 3 * PX; t += 0.25 * PX) { if (!inkAt(e.x + e.dx * t, e.y + e.dy * t)) break; t0 = t; }
			const cx = e.x + e.dx * t0, cy = e.y + e.dy * t0;
			for (const r of [1.5 * PX, 2.5 * PX]) for (let k = -5; k <= 5; k++) {
				const t = k * 15 * DEG, ux = e.dx * Math.cos(t) - e.dy * Math.sin(t), uy = e.dx * Math.sin(t) + e.dy * Math.cos(t);
				if (inkAt(cx + ux * (r + 0.5 * mw * Math.abs(Math.sin(t))), cy + uy * (r + 0.5 * mw * Math.abs(Math.sin(t))))) return false;
			}
			return true;
		};
		const tolGapOpts = Object.assign({}, o, { edge, covered: coveredGap, turnsAway, freeEnd });
		// ÎNTÂI se reconectează bucățile coliniare peste goluri ACOPERITE (o linie subțire tăiată la fiecare câțiva pixeli de
		// linii transversale se rupe în fragmente scurte, care altfel ar fi luate drept puncte și aruncate ca „lipite” de
		// linia transversală) ...
		if (o.debugHook) o.debugHook('inainte-de-acoperite', objs);
		objs = bridge(objs, [], Object.assign({}, tolGapOpts, { dotted: false, coveredOnly: true }));
		if (o.debugHook) o.debugHook('dupa-acoperite', objs);
		// ... și abia APOI resturile scurte, fără direcție, devin puncte (tokeni) pentru liniile punctate
		// lanțuri minuscule (cam cât sunt de late) → „puncte” (tokeni) pentru linii punctate
		const tokens = [];
		{
			const keep = [];
			for (const ch of objs) {
				const L = chainLen(ch.pts);
				const tw = median(ch.pts.filter((p) => p.wid > 0).map((p) => p.wid));
				// un lanț scurt e „punct” doar dacă nu are o direcție clară (tangentele punctelor nu sunt de
				// acord cu direcția lanțului). O bucată scurtă dar orientată (bara unui diez tăiată de tije)
				// rămâne linie și se poate lega peste tije.
				let directional = false;
				if (ch.pts.length >= 3 && L >= Math.max(1.8 * PX, 0.7 * tw)) { // și măcar cam cât e de lată (nu o pată)
					const a = ch.pts[0], b = ch.pts[ch.pts.length - 1], dl = Math.hypot(b.x - a.x, b.y - a.y) || 1;
					const ux = (b.x - a.x) / dl, uy = (b.y - a.y) / dl;
					const agree = ch.pts.reduce((acc, p) => acc + Math.abs(-p.ny * ux + p.nx * uy), 0) / ch.pts.length;
					directional = agree >= Math.cos(25 * DEG);
				}
				// mărimea unei bucăți fără direcție: grosimea corectată pe profil SAU diametrul ei 2D (din aria cernelii /
				// contrast, ca la o pată) — profilul transversal subestimează o pată mică, care nu e o linie
				let size = tw, m = null, x = 0, y = 0;
				if (!edge) {
					ch.pts.forEach((p) => { x += p.x; y += p.y; }); x /= ch.pts.length; y /= ch.pts.length;
					// (doar pentru bucățile scurte față de lățimea lor APARENTĂ — A / vârf, cât de lată se vede pata —: costul)
					const twA = median(ch.pts.filter((p) => p.c > 0).map((p) => p.A / p.c));
					if (L < Math.max(4 * PX, 3 * U(Math.max(tw, twA)))) {
						m = measureBlob(gray, w, h, x, y, Math.max(PX, 0.5 * Math.max(tw, L)), ch.pts[0].pol);
						if (m && m.c > 0) size = Math.max(tw, 2 * Math.sqrt(m.A / (Math.PI * m.c)));
					}
				}
				// (un PUNCT citit ca o bucată scurtă de linie: diametrul 2D mult peste lățimea profilului și pata ROTUNDĂ —
				//  direcția aparentă a câtorva puncte de pe el nu îl face linie; o liniuță scurtă e alungită, deci rămâne)
				const round = m && m.elong < 1.6 && size > 1.5 * U(tw);
				if (!edge && L < Math.max(2 * PX, size + PX) && (!directional || round)) {
					if (o.dotted) {
						const p0 = ch.pts.reduce((a, b) => (b.S > a.S ? b : a));
						if (m && Math.hypot(m.x - x, m.y - y) <= Math.max(1.5 * PX, 0.5 * size)) { x = m.x; y = m.y; }
						tokens.push({ x, y, S: p0.S, sig: p0.sig, pol: p0.pol, c: p0.c, wid: Math.max(size, L) });
					}
				} else keep.push(ch);
			}
			objs = keep;
		}
		// pixelii revendicați de lanțurile rămase linii (nu și de cele devenite puncte)
		const claim = new Uint8Array(w * h);
		for (const ch of objs) for (const p of ch.pts) { const px = Math.round(p.x), py = Math.round(p.y); if (px >= 0 && py >= 0 && px < w && py < h) claim[py * w + px] = 1; }

		// puncte izolate (pete rotunde) → „tokeni”
		if (!edge && o.dotted) {
			for (let i = 0; i < P.n; i++) {
				if (P.kind[i] !== 1 || !isAlive(P, G, i) || P.S[i] < Math.max(o.thrHigh, o.noiseHigh * P.nz[i])) continue;
				tokens.push({ x: P.x[i], y: P.y[i], S: P.S[i], sig: P.sig[i], pol: P.pol[i], c: P.c[i], wid: 2 * Math.sqrt(P.A[i] / Math.PI / Math.max(0.05, P.c[i])) });
			}
		}
		// Un punct dintr-o linie punctată e IZOLAT: de jur împrejur e hârtie. O pată lipită de altă cerneală
		// (cap de notă lipit de o linie, nodul unei intersecții) nu e „punct”.
		{
			const isolated = (t) => {
				const R = 0.5 * U(t.wid || 1) + 1.5 * PX, n = 24, vals = [];
				for (let rr = R; rr <= R + PX + 0.01; rr += PX) for (let k = 0; k < n; k++) {
					const a = 2 * Math.PI * k / n;
					vals.push(bilinear(gray, w, h, t.x + rr * Math.cos(a), t.y + rr * Math.sin(a)));
				}
				const paper = t.pol >= 0 ? Math.max(...vals) : Math.min(...vals), c = Math.max(0.05, t.c || 0.2);
				const inked = vals.filter((I) => (t.pol >= 0 ? paper - I : I - paper) > 0.4 * c).length;
				return inked <= 0.12 * vals.length;
			};
			for (let k = tokens.length - 1; k >= 0; k--) if (!isolated(tokens[k])) tokens.splice(k, 1);
		}
		// un „punct” lipit de o linie deja găsită e doar o bucată din ea (capăt, colț) → nu contează
		for (let k = tokens.length - 1; k >= 0; k--) {
			const t = tokens[k];
			if (nearClaim(claim, w, h, t.x, t.y, Math.max(2 * PX, 0.75 * (t.wid || 1) + PX))) tokens.splice(k, 1);
		}
		// mai multe detecții pe aceeași pată → una singură (cea mai puternică)
		if (tokens.length > 1) {
			tokens.sort((a, b) => b.S - a.S);
			const kept = [], cell = Math.max(8 * PX, Math.ceil(Math.max(...tokens.map((t) => t.wid || 0)))), grid = new Map();
			for (const t of tokens) {
				const gx = Math.floor(t.x / cell), gy = Math.floor(t.y / cell);
				let clash = false;
				for (let yy = gy - 1; yy <= gy + 1 && !clash; yy++) for (let xx = gx - 1; xx <= gx + 1 && !clash; xx++) {
					for (const u of grid.get(xx + ',' + yy) || []) {
						if (Math.hypot(u.x - t.x, u.y - t.y) < Math.max(2.5 * PX, 1.0 * Math.max(u.wid || 1, t.wid || 1))) { clash = true; break; }
					}
				}
				if (clash) continue;
				kept.push(t);
				const key = gx + ',' + gy; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(t);
			}
			tokens.length = 0; tokens.push(...kept);
		}

		if (o.debugHook) o.debugHook('inainte-de-punti', objs, tokens);
		objs = bridge(objs, tokens, tolGapOpts);

		// Un „gol” peste care trece cerneală (altă linie, o notă, o pată) nu e gol: linia e doar acoperită
		// acolo și se vede continuă. Rămân goluri doar porțiunile peste fundal (hârtie albă).
		for (const ch of objs) {
			const pts = ch.pts, cs = pts.filter((p) => p.c > 0).map((p) => p.c);
			const cRef = cs.length ? median(cs) : 0.3;
			for (let i = 1; i < pts.length; i++) {
				if (!pts[i].gap) continue;
				const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.ceil(2 * L / PX));
				let ink = 0, k = 0;
				for (let j = 1; j < n; j++) {
					const t = j / n, I = bilinear(gray, w, h, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
					const pol = a.pol >= 0 ? 1 : -1;
					ink += pol > 0 ? Math.max(0, bgAt(a) - I) : Math.max(0, I - bgAt(a)); k++;
				}
				if (k && ink / k >= 0.6 * cRef) pts[i] = Object.assign({}, b, { gap: false, covered: true });
			}
		}

		// despicare la colțuri
		function splitChain(ch) {
			let pts = ch.pts;
			const wids = pts.filter((p) => p.wid > 0).map((p) => p.wid);
			const thick = wids.length ? median(wids) : 0;
			const spacing = chainLen(pts) / Math.max(1, pts.length - 1);
			const W = Math.max(3 * PX, 2.5 * thick, 3 * spacing); // fereastra de cotitură: ~2.5 grosimi (≥ 3 eșantioane)
			let pieces = [pts];
			if (o.cornerAngle > 0 && !ch.closed) pieces = splitCorners(pts, W, o.cornerAngle * DEG);
			else if (o.cornerAngle > 0 && ch.closed) {
				// pentru o buclă: despică doar dacă are colțuri reale (poligon)
				const loop = pts.concat([Object.assign({}, pts[0], { gap: !!ch.gapClose })]);
				const parts = splitCorners(loop, W, o.cornerAngle * DEG);
				if (parts.length > 1) {
					// reunește prima și ultima bucată (bucla începe oriunde)
					const firstP = parts.shift(), lastP = parts.pop();
					parts.push(lastP.concat(firstP.slice(1)));
					pieces = parts;
				}
			}
			// a doua șansă pentru colțuri „rotunjite” (de ex. două bețe care se întâlnesc la o încrucișare):
			// o bucată care nu e dreaptă, dar se rupe în DOUĂ drepte care fac între ele un unghi de colț
			if (o.cornerAngle > 0 && !ch.closed) {
				const tolOf = (p) => tolS(o, chainLen(p), thick);
				const out = [];
				for (const piece of pieces) {
					const n = piece.length, f = fitLine(piece);
					if (n < 10 || f.maxDev <= tolOf(piece)) { out.push(piece); continue; }
					const a = piece[0], b = piece[n - 1], cl = Math.hypot(b.x - a.x, b.y - a.y) || 1;
					let k = -1, md = 0;
					for (let i = 1; i < n - 1; i++) {
						const dv = Math.abs(-(piece[i].x - a.x) * (b.y - a.y) + (piece[i].y - a.y) * (b.x - a.x)) / cl;
						if (dv > md) { md = dv; k = i; }
					}
					const A = piece.slice(0, k + 1), B = [Object.assign({}, piece[k], { gap: false })].concat(piece.slice(k + 1));
					const fa = fitLine(A), fb = fitLine(B);
					let ang = Math.acos(Math.min(1, Math.abs(fa.ux * fb.ux + fa.uy * fb.uy))) / DEG;
					if (k > 0 && chainLen(A) >= 4 * W && chainLen(B) >= 4 * W && fa.maxDev <= tolOf(A) && fb.maxDev <= tolOf(B) && ang >= 0.8 * o.cornerAngle) out.push(A, B);
					else out.push(piece);
				}
				pieces = out;
			}
			// a treia șansă: un traseu care nu e drept, dar ÎNCEPE sau SE TERMINĂ cu o porțiune dreaptă lungă
			// (tija unui bemol lipită de burta lui, un băț drept cu capătul îndoit): porțiunea dreaptă se
			// desprinde. Un arc sau o sinusoidă nu au porțiuni drepte atât de lungi, deci rămân întregi.
			if (o.cornerAngle > 0 && !ch.closed) {
				const tolOf = (p) => tolS(o, chainLen(p), thick);
				const isStraight = (p) => p.length >= 3 && fitLine(p).maxDev <= tolOf(p);
				// porțiunea care se desprinde trebuie să fie CURAT dreaptă (jumătate din toleranță),
				// ca să nu ia cu ea și începutul curbei
				const isClean = (p) => p.length >= 3 && fitLine(p).maxDev <= Math.max(0.5 * PX, 0.5 * tolOf(p));
				const longestRun = (piece) => { // cel mai lung prefix drept (căutare binară)
					let lo = 2, hi = piece.length; // prefixul de lungime lo e drept
					if (!isClean(piece.slice(0, 3))) return 0;
					while (hi - lo > 1) { const m = (lo + hi) >> 1; if (isClean(piece.slice(0, m))) lo = m; else hi = m; }
					return lo;
				};
				let out = pieces;
				for (let round = 0; round < 2; round++) {
					const next = [];
					for (const piece of out) {
						const n = piece.length, L = chainLen(piece);
						if (n < 8 || isStraight(piece)) { next.push(piece); continue; }
						const kp = longestRun(piece), ks = longestRun(piece.slice().reverse());
						const lp = kp ? chainLen(piece.slice(0, kp)) : 0, ls = ks ? chainLen(piece.slice(n - ks)) : 0;
						const need = Math.max(minLen(o, thick), 0.4 * L);
						if (Math.max(lp, ls) < need) { next.push(piece); continue; }
						if (lp >= ls) next.push(piece.slice(0, kp), [Object.assign({}, piece[kp - 1], { gap: false })].concat(piece.slice(kp)));
						else next.push(piece.slice(0, n - ks + 1), [Object.assign({}, piece[n - ks], { gap: false })].concat(piece.slice(n - ks + 1)));
					}
					out = next;
				}
				pieces = out.filter((p) => p.length >= 2);
			}
			return pieces;
		}
		const splitAll = (list) => {
			const out = [];
			for (const ch of list) {
				if (ch.pts.length < 2) continue;
				const pieces = splitChain(ch);
				if (pieces.length === 1) out.push({ pts: pieces[0], closed: ch.closed, gapClose: ch.gapClose });
				else for (const q of pieces) out.push({ pts: q, closed: false });
			}
			return out;
		};
		let items = splitAll(objs);
		// După despicare, bucățile se mai leagă o dată între ele: la o intersecție în unghi mic, urmărirea
		// poate trece de pe o linie pe cealaltă; despicarea taie traseul, iar puntea leagă acum arcul de arc
		// și dreapta de dreaptă. (La un colț adevărat, capetele nu sunt paralele, deci nu se reunesc.)
		if (o.cornerAngle > 0 && o.gapRatio > 0 && items.length > objs.length) {
			items = splitAll(bridge(items.map((it) => ({ pts: it.pts, closed: it.closed, gapClose: it.gapClose })), [], Object.assign({}, tolGapOpts, { dotted: false })));
		}

		// Capătul real al unei drepte: de la ultimul punct se merge mai departe pe direcția ei, pe imaginea
		// brută, până unde cerneala scade sub jumătate din contrastul liniei (capetele trăsăturilor groase
		// rămân altfel „scurtate” cu ~o jumătate de grosime). Cel mult jumătate de grosime + 1.5 eșantioane.
		function extendEnd(x, y, ux, uy, wid, cRef, pol, bgRef) {
			if (edge || !(cRef > 0)) return 0;
			const maxE = 0.5 * U(wid) + 1.5 * PX, half = Math.max(0.25 * PX, 0.25 * wid);
			const inkAt = (t) => {
				let v = 0, n = 0;
				for (let q = -half; q <= half + 1e-9; q += Math.max(0.25, half)) {
					const I = bilinear(gray, w, h, x + ux * t - uy * q, y + uy * t + ux * q);
					v += pol >= 0 ? bgRef - I : I - bgRef; n++;
				}
				return v / n;
			};
			let prev = inkAt(0);
			for (let t = 0.25; t <= maxE + 1e-9; t += 0.25) {
				const v = inkAt(t);
				if (v < 0.5 * cRef) { // interpolare liniară a punctului de semi-înălțime
					const f = prev > v ? (prev - 0.5 * cRef) / (prev - v) : 1;
					return Math.max(0, t - 0.25 + 0.25 * f);
				}
				prev = v;
			}
			return maxE; // cerneala continuă: capătul e lipit de altă trăsătură, linia vizibilă ajunge până la ea
		}

		// ---- DREAPTA CA MODEL ----
		// (1) Cârligele de la capete (puncte care deviază brusc de la dreapta formată de mijlocul traseului,
		//     de obicei unde linia atinge o pată) se taie.
		// (1') Cocoașele scurte din INTERIOR (unde o notă, o bară sau o tijă e lipită de linie și trage punctele
		//      lateral) se readuc pe dreaptă, dacă restul liniei e perfect drept.
		function robustStraight(piece, thick) {
			const n = piece.length; if (n < 6) return null;
			const sArc = arcLengths(piece), L = sArc[n - 1], ut = U(thick);
			if (L < 4 * ut) return null;
			const tol = tolS(o, L, thick);
			// (cocoașele mai lungi de ~8 grosimi nu sunt „ceva lipit de linie”, ci altă linie care pleacă de pe ea și
			//  revine: se desprind ca linie separată)
			const snapTol = Math.max(0.6 * PX, 0.3 * thick), maxTrim = Math.max(3 * PX, 1.5 * thick + 2 * PX), maxRun = 8 * ut;
			let inl = piece.filter((p, k) => sArc[k] >= 0.2 * L && sArc[k] <= 0.8 * L);
			if (inl.length < 3) return null;
			let mx = 0, my = 0, f = null;
			for (let it = 0; it < 3; it++) {
				f = fitLine(inl);
				mx = inl.reduce((a, p) => a + p.x, 0) / inl.length; my = inl.reduce((a, p) => a + p.y, 0) / inl.length;
				const nxt = piece.filter((p) => Math.abs(-(p.x - mx) * f.uy + (p.y - my) * f.ux) <= snapTol);
				if (nxt.length < 3) return null;
				inl = nxt;
			}
			if (fitLine(inl).maxDev > tol) return null;
			const res = piece.map((p) => Math.abs(-(p.x - mx) * f.uy + (p.y - my) * f.ux));
			// capete: tăiate (cârlige scurte); un capăt care pleacă lung și clar de pe dreaptă (o legătură care
			// pornește chiar din linia portativului) se desprinde ca linie separată
			let a = 0, b = n - 1;
			while (a < b && res[a] > snapTol) a++;
			while (b > a && res[b] > snapTol) b--;
			const endHooks = [], bigDev = Math.max(1.5 * PX, 0.75 * thick);
			if (a > 0 && sArc[a] > maxTrim) {
				if (!(res[0] > bigDev && sArc[a] >= 4 * ut && sArc[b] - sArc[a] >= 0.6 * L)) return null;
				endHooks.push(piece.slice(0, a + 1).map((p, i) => Object.assign({}, p, { gap: i === 0 ? false : p.gap })));
			}
			if (b < n - 1 && L - sArc[b] > maxTrim) {
				if (!(res[n - 1] > bigDev && L - sArc[b] >= 4 * ut && sArc[b] - sArc[a] >= 0.6 * L)) return null;
				endHooks.push(piece.slice(b).map((p, i) => Object.assign({}, p, { gap: i === 0 ? false : p.gap })));
			}
			if (b - a < 2) return null;
			// sub o cocoașă proiectată pe dreaptă trebuie să fie cerneală (ceva lipit de linie sau trecut peste ea);
			// dacă dedesubt e hârtie albă, linia nu continuă acolo: sunt două lucruri (două legato-uri vecine)
			const cs0 = piece.filter((p) => p.c > 0).map((p) => p.c), cR0 = cs0.length ? median(cs0) : 0;
			const bg0 = cR0 > 0 ? bgLine(piece) : 0, pol0 = piece[0].pol;
			const paperUnder = (pa, pb) => {
				if (edge || !(cR0 > 0)) return false;
				const ta = (pa.x - mx) * f.ux + (pa.y - my) * f.uy, tb = (pb.x - mx) * f.ux + (pb.y - my) * f.uy;
				let run = 0;
				for (let t = Math.min(ta, tb); t <= Math.max(ta, tb) + 1e-9; t += 0.5 * PX) {
					const I = bilinear(gray, w, h, mx + t * f.ux, my + t * f.uy), v = pol0 >= 0 ? bg0 - I : I - bg0;
					if (v < 0.35 * cR0) { run += 0.5 * PX; if (run >= Math.max(1.5 * PX, 0.5 * thick)) return true; } else run = 0;
				}
				return false;
			};
			// interior: rulări scurte de puncte deviate → proiectate pe dreaptă
			const out = [], detached = [];
			let outLen = 0, detLen = 0;
			for (let k = a; k <= b; k++) {
				if (res[k] <= snapTol) { out.push(k === a ? Object.assign({}, piece[k], { gap: false }) : piece[k]); continue; }
				let r = k; while (r < b && res[r + 1] > snapTol) r++;
				const runLen = sArc[Math.min(b, r + 1)] - sArc[Math.max(a, k - 1)];
				if (paperUnder(piece[Math.max(a, k - 1)], piece[Math.min(b, r + 1)])) return null;
				if (runLen > maxRun) {
					// ocolul lung se desprinde (cu punctele de plecare/sosire de pe linie); dreapta continuă pe model
					const run = piece.slice(Math.max(a, k - 1), Math.min(b, r + 1) + 1).map((p, i) => Object.assign({}, p, { gap: i === 0 ? false : p.gap }));
					if (run.length >= 3) detached.push(run);
					detLen += runLen;
					const pa = piece[Math.max(a, k - 1)], pb = piece[Math.min(b, r + 1)];
					const ta = (pa.x - mx) * f.ux + (pa.y - my) * f.uy, tb = (pb.x - mx) * f.ux + (pb.y - my) * f.uy;
					const nn = Math.max(1, Math.round(Math.abs(tb - ta) / PX));
					for (let j = 1; j < nn; j++) {
						const t = ta + (tb - ta) * j / nn;
						out.push(Object.assign({}, pa, { x: mx + t * f.ux, y: my + t * f.uy, snapped: true, gap: false, c: 0, A: 0 }));
					}
					k = r;
					continue;
				}
				outLen += runLen;
				for (let j = k; j <= r; j++) {
					const p = piece[j], t = (p.x - mx) * f.ux + (p.y - my) * f.uy;
					out.push(Object.assign({}, p, { x: mx + t * f.ux, y: my + t * f.uy, snapped: true }));
				}
				k = r;
			}
			if (outLen > 0.25 * L || detLen > 0.5 * L || out.length < 3) return null;
			if (fitLine(out).maxDev > tol) return null;
			out.detached = detached.concat(endHooks);
			return out;
		}
		const isClosedPiece = (piece) => false;
		// (2) Prelungire pe model: de la capăt se merge EXACT pe direcția dreptei, cât timp sub ea e cerneală.
		//     „Vizibil” = cerneală pe linie și hârtie albă măcar pe o parte; „acoperit” = cerneală și de o parte
		//     și de alta (trece pe sub un cap de notă, o grindă, o pauză). Se oprește la hârtie albă; dacă
		//     ultima porțiune era doar acoperită și linia nu mai reapare, capătul rămâne la marginea obiectului.
		// (3) Vârfuri care se estompează: capetele unui legato se subțiază și se deschid la culoare, iar urmărirea
		//     (care cere grosime și contrast continue) se oprește înaintea lor. De la capăt se merge pe imagine,
		//     pas cu pas, pe centrul cernelii (cotituri ≤ 10° pe pas, ≤ 45° în total), cât timp linia se vede (hârtie de ambele
		//     părți) și nu se lățește. Se păstrează doar dacă e într-adevăr un vârf care se stinge (cerneală mai
		//     slabă decât linia pe cel puțin jumătate din drum), nu o altă trăsătură plină lipită de capăt.
		function fadeTip(piece, end, thick, cRef, pol, bgRef) {
			if (edge || !(cRef > 0) || piece.length < 3) return [];
			const n = piece.length, E = end ? piece[n - 1] : piece[0];
			let r = E, acc = 0;
			const back = Math.max(3 * PX, 2.5 * thick); // direcția de la capăt: pe ~2.5 grosimi
			const path = [E]; // drumul, de la capăt înapoi (apoi se adaugă pașii noi în față)
			for (let k = 1; k < n && acc < back; k++) { const q = end ? piece[n - 1 - k] : piece[k]; acc += Math.hypot(q.x - r.x, q.y - r.y); r = q; path.push(q); }
			path.reverse();
			let dx = E.x - r.x, dy = E.y - r.y; const dl = Math.hypot(dx, dy); if (dl < 1e-6) return [];
			dx /= dl; dy /= dl;
			// direcția drumului într-un punct = coarda pe ultimele 2 eșantioane. Un singur pas (1 eșantion, recentrat
			// lateral cu până la ½ eșantion) se poate roti zeci de grade doar din discretizare; pe 2 eșantioane, o curbură
			// lină se vede lină, iar un colț (sau intrarea în altă trăsătură) tot se vede.
			const cBase = 2 * PX;
			const chord = (px, py) => {
				let ax = path[path.length - 1].x, ay = path[path.length - 1].y, s = Math.hypot(px - ax, py - ay);
				for (let k = path.length - 2; k >= 0 && s < cBase; k--) { s += Math.hypot(path[k].x - ax, path[k].y - ay); ax = path[k].x; ay = path[k].y; }
				const l = Math.hypot(px - ax, py - ay);
				return l > 1e-6 ? { x: (px - ax) / l, y: (py - ay) / l } : null;
			};
			const ink = (x, y) => { const I = bilinear(gray, w, h, x, y); return pol >= 0 ? bgRef - I : I - bgRef; };
			const hw = 0.5 * thick + 0.75 * PX, so = 0.5 * thick + 1.5 * PX, maxL = 7 * U(thick); // un vârf: cel mult ~7 grosimi
			let x = E.x, y = E.y, faint = 0, faded = false;
			const d0x = dx, d0y = dy;
			const out = [];
			for (let s = 0; s < maxL; s += PX) {
				let best = null;
				for (let a = -10; a <= 10; a += 2.5) { // cotitură lină (un vârf continuă curbura), nu un colț
					const ca = Math.cos(a * DEG), sa = Math.sin(a * DEG), ux = dx * ca - dy * sa, uy = dx * sa + dy * ca;
					let px = x + ux * PX, py = y + uy * PX;
					// centrul cernelii pe normală
					let sw = 0, sq = 0;
					for (let q = -hw; q <= hw + 1e-9; q += 0.25 * PX) { const v = Math.max(0, ink(px - uy * q, py + ux * q)); sw += v; sq += v * q; }
					if (sw > 0) { const off = clamp(sq / sw, -0.5 * PX, 0.5 * PX); px -= uy * off; py += ux * off; }
					const v = ink(px, py);
					if (!best || v > best.v + 1e-6 || (Math.abs(v - best.v) <= 1e-6 && Math.abs(a) < Math.abs(best.a))) best = { v, x: px, y: py, a, sw };
				}
				if (!best || best.v < 0.3 * cRef) { faded = true; break; }
				const ux = best.x - x, uy = best.y - y, ul = Math.hypot(ux, uy) || 1, nx = -uy / ul, ny = ux / ul;
				if (Math.max(ink(best.x + nx * so, best.y + ny * so), ink(best.x - nx * so, best.y - ny * so)) >= 0.35 * cRef) break; // nu se mai vede ca linie
				if (best.sw * 0.25 * PX > 1.3 * thick * cRef) break; // se lățește: altă trăsătură
				// cotitura reală (cu tot cu corecția laterală), pe coardă: față de pasul de dinainte și față de capăt
				const c0 = chord(x, y) || { x: dx, y: dy }, c1 = chord(best.x, best.y) || { x: ux / ul, y: uy / ul };
				// (pe pas: 15°, sau mai mult la liniile subțiri — o curbă lină are raza de curbură ≥ grosimea ei, adică
				//  o rotire de până la PX/grosime radiani pe un pas de un eșantion)
				if (angBetween(c0.x, c0.y, c1.x, c1.y) > Math.max(15 * DEG, Math.atan(PX / Math.max(PX, thick))) || angBetween(d0x, d0y, c1.x, c1.y) > 45 * DEG) break;
				if (best.v < 0.85 * cRef) faint++;
				dx = c1.x; dy = c1.y; x = best.x; y = best.y; path.push({ x, y });
				out.push(Object.assign({}, E, { x, y, gap: false, ext: true, A: 0, c: best.v }));
			}
			// un vârf adevărat se STINGE (cerneala se termină); dacă drumul s-a oprit în altceva (o tijă, o pată,
			// o cotitură mare) sau a mers prea departe, nu era vârful liniei
			if (!faded || out.length < 2 || faint < 0.5 * out.length) return [];
			return out;
		}

		function modelExtend(end, u, thick, cRef, pol, bgRef, base) {
			if (edge || !(cRef > 0)) return [];
			const nx = -u.y, ny = u.x, step = 0.5 * PX;
			const ink = (x, y) => { const I = bilinear(gray, w, h, x, y); return pol >= 0 ? bgRef - I : I - bgRef; };
			const hc = Math.max(0.35 * PX, 0.3 * thick), so = 0.5 * thick + 1.5 * PX, hw = 0.5 * thick + 0.75 * PX;
			// acoperită continuu cel mult cât 3 goluri maxime ale liniei (o linie trece pe sub un obiect, nu prin zeci de ele)
			const maxCover = 3 * gapOf(o, thick), maxLat = Math.max(0.75 * PX, 0.4 * thick);
			let x = end.x, y = end.y, lat = 0, white = 0, cover = 0, lastVis = 0, visRun = 0, wasCovered = false;
			const trail = [], tEnd = Math.hypot(w, h);
			for (let t = step; t < tEnd; t += step) {
				x += u.x * step; y += u.y * step;
				if (x < 0 || y < 0 || x > w - 1 || y > h - 1) break;
				let c = 0, k = 0;
				for (let q = -hc; q <= hc + 1e-9; q += 0.25 * PX) { c += ink(x + nx * q, y + ny * q); k++; }
				c /= k;
				if (c < 0.5 * cRef) { if (++white >= 2) break; continue; }
				white = 0;
				const sL = 0.5 * (ink(x - nx * so, y - ny * so) + ink(x - nx * (so + 0.5 * PX), y - ny * (so + 0.5 * PX)));
				const sR = 0.5 * (ink(x + nx * so, y + ny * so) + ink(x + nx * (so + 0.5 * PX), y + ny * (so + 0.5 * PX)));
				// vizibil = cerneală pe linie și hârtie albă de AMBELE părți (marginea unei pete negre nu e o linie)
				const visible = Math.max(sL, sR) < 0.35 * cRef;
				// ... iar o linie groasă nu continuă pe o linie mult mai subțire: marginile ei dinăuntru trebuie să fie
				// tot cerneală (are sens doar dacă linia are măcar 3 eșantioane de lățime: margine, centru, margine)
				if (visible && thick >= 3 * PX) {
					const e = 0.5 * thick - 0.5 * PX;
					if (Math.max(ink(x + nx * e, y + ny * e), ink(x - nx * e, y - ny * e)) < 0.35 * cRef) break;
				}
				if (visible) {
					// urmărește linia lateral (scanări ușor înclinate), dar fără să plece de pe model
					let sw = 0, sq = 0;
					for (let q = -hw; q <= hw + 1e-9; q += 0.25 * PX) { const v = Math.max(0, ink(x + nx * q, y + ny * q)); sw += v; sq += v * q; }
					if (sw > 0) {
						let d = clamp(sq / sw, -0.25 * PX, 0.25 * PX);
						d = clamp(lat + d, -maxLat, maxLat) - lat;
						x += nx * d; y += ny * d; lat += d;
					}
					cover = 0; visRun++;
					// după o porțiune acoperită, linia trebuie să reapară clar (≥ 2 eșantioane, ≥ o grosime) ca să conteze
					if (!wasCovered || visRun * step >= Math.max(2 * PX, thick)) { lastVis = t; wasCovered = false; }
				} else { visRun = 0; wasCovered = true; if ((cover += step) > maxCover) break; }
				trail.push({ t, x, y, vis: visible });
			}
			const pts = [];
			let nextT = PX;
			for (const q of trail) {
				if (q.t > lastVis + 1e-9) break;
				if (q.t + 1e-9 < nextT && q.t !== lastVis) continue;
				nextT = q.t + PX;
				pts.push(Object.assign({}, base, { x: q.x, y: q.y, gap: false, ext: true, A: 0, c: q.vis ? cRef : 0 }));
			}
			return pts;
		}

		// un lanț care trece dintr-o trăsătură groasă într-una subțire (o grindă care se suprapune la capăt cu linia
		// portativului și continuă pe ea) se taie unde grosimea sare brusc; doar între porțiuni drepte (o legătură
		// de expresie se îngroașă treptat spre mijloc și e curbă, deci rămâne întreagă)
		const oneSided = (pts, a, b, f, wThin) => {
			const cs = pts.filter((p) => p.c > 0).map((p) => p.c), cRef = cs.length ? median(cs) : 0;
			if (!(cRef > 0)) return false;
			const pol = pts[0].pol, bg = bgLine(pts), nx = -f.uy, ny = f.ux;
			const ink = (x, y) => { const I = bilinear(gray, w, h, x, y); return (pol >= 0 ? bg - I : I - bg) >= 0.5 * cRef; };
			let A = 0, B = 0, n = 0;
			for (let k = Math.min(a, b); k <= Math.max(a, b); k++) {
				// (de o parte și de alta a liniei SUBȚIRI, nu a punctului: acesta stă în mijlocul ciotului)
				const t = (pts[k].x - f.x1) * f.ux + (pts[k].y - f.y1) * f.uy, p = { x: f.x1 + t * f.ux, y: f.y1 + t * f.uy }; n++;
				let sa = false, sb = false;
				for (const d of [wThin / 2 + 1.2 * PX, wThin / 2 + 2.2 * PX]) { if (ink(p.x + nx * d, p.y + ny * d)) sa = true; if (ink(p.x - nx * d, p.y - ny * d)) sb = true; }
				if (sa) A++; if (sb) B++;
			}
			return n >= 3 && Math.max(A, B) >= 0.7 * n && Math.min(A, B) <= 0.25 * n;
		};
		const splitByWidth = (pts) => {
			const n = pts.length;
			if (n < 8) return [pts];
			const s = arcLengths(pts.map((p) => ({ x: p.x, y: p.y })));
			const wd = pts.map((p) => p.wid || 0);
			for (let i = 0; i < n; i++) if (!(wd[i] > 0)) { let j = 1; while (j < n && !(wd[i - j] > 0) && !(wd[i + j] > 0)) j++; wd[i] = wd[i - j] > 0 ? wd[i - j] : wd[i + j] || 0; }
			const win = (i, a, b) => { const v = []; for (let j = 0; j < n; j++) if (s[j] - s[i] >= a && s[j] - s[i] <= b) v.push(wd[j]); return v.length ? median(v) : 0; };
			// grosimea locală = mediana pe ±1.5 grosimi (cel puțin ±2 eșantioane)
			const ws = wd.map((v, i) => { const r = Math.max(2 * PX, 1.5 * v); return win(i, -r, r); });
			// (porțiunea groasă poate fi o mică parte din lanț: un ciot scurt și gros culcat pe o linie lungă și subțire)
			const wLo = percentile(ws, 0.15), wHi = Math.max(...ws);
			if (!(wLo > 0) || wHi < 1.6 * wLo) return [pts];
			const T = Math.sqrt(wLo * wHi), minRun = Math.max(3 * PX, 1.2 * T + 2 * PX);
			let lab = ws.map((v) => (v >= T ? 1 : 0));
			// porțiunile prea scurte se lipesc de vecine
			for (let pass = 0; pass < 3; pass++) {
				let i = 0;
				while (i < n) {
					let j = i; while (j + 1 < n && lab[j + 1] === lab[i]) j++;
					if (s[j] - s[i] < minRun && (i > 0 || j < n - 1)) for (let k = i; k <= j; k++) lab[k] = 1 - lab[k];
					i = j + 1;
				}
			}
			const runs = [];
			for (let i = 0; i < n;) { let j = i; while (j + 1 < n && lab[j + 1] === lab[i]) j++; runs.push([i, j]); i = j + 1; }
			if (runs.length < 2) return [pts];
			const fitOf = (a, b) => { const f = fitLine(pts.slice(a, b + 1)); return f.maxDev <= tolS(o, s[b] - s[a], wLo) + 0.1 * wHi ? f : null; };
			const out = [];
			let start = runs[0][0];
			for (let r = 1; r < runs.length; r++) {
				const near = Math.max(3 * PX, 4 * U(wLo)), cut = runs[r][0], before = win(cut, -near, -PX), after = win(cut, PX, near);
				const sharp = Math.max(before, after) >= 1.45 * Math.min(before, after);
				// ... și aproape în prelungire (≤ 20°): grinda pe portativ; nu spatele gros al unui „S” care trece în arcul subțire
				// (fiecare bucată rămâne o linie în toată regula: destul de lungă față de grosimea ei;
				//  bucata groasă poate fi scurtă — un ciot de ~1.5 grosimi culcat pe linie —, cea subțire nu)
				const longEnough = (a, b, thick) => s[b] - s[a] >= (thick ? Math.max(minLen(o, 0), 1.5 * wHi)
					: Math.max(minLen(o, wLo), 6 * U(wLo), 2.5 * win(Math.round((a + b) / 2), -2 * U(wLo), 2 * U(wLo))));
				let fa = sharp && longEnough(start, cut - 1, lab[cut - 1] === 1) && longEnough(cut, runs[r][1], lab[cut] === 1) && fitOf(start, cut - 1);
				const fb = fa && fitOf(cut, runs[r][1]);
				// o porțiune groasă SCURTĂ trebuie să fie un ciot culcat pe linie, de o singură parte a ei (grinda scurtă);
				// o trăsătură care doar traversează linia (conturul unei doimi, burta unui bemol) are cerneală de ambele părți
				if (fa && fb) {
					const [ta, tb] = lab[cut] === 1 ? [cut, runs[r][1]] : [start, cut - 1];
					if (Math.abs(s[tb] - s[ta]) < 4 * wHi && !oneSided(pts, ta, tb, lab[cut] === 1 ? fa : fb, wLo)) fa = null;
				}
				if (fa && fb && Math.abs(fa.ux * fb.uy - fa.uy * fb.ux) <= Math.sin(20 * DEG)) { out.push(pts.slice(start, cut)); start = cut; }
			}
			out.push(pts.slice(start));
			return out.filter((q) => q.length >= 2).map((q) => (q[0].gap ? [Object.assign({}, q[0], { gap: false })].concat(q.slice(1)) : q));
		};
		// clasificare
		const lines = [];
		for (const it of items) {
			const pieces = edge || it.closed ? [it.pts] : splitByWidth(it.pts), ch = it;
			for (let piece of pieces) {
				let raw0 = piece;
				let L = chainLen(piece);
				let pwP = piece.filter((p) => p.wid > 0), pw = pwP.map((p) => p.wid);
				let thick = pw.length ? median(pw) : 0;
				let fit = fitLine(piece);
				const isClosed = pieces.length === 1 && ch.closed;
				let straight = !isClosed && fit.maxDev <= tolS(o, L, thick);
				if (!isClosed && !edge) {
					const rs = robustStraight(piece, thick);
					if (rs) {
						// ocolurile desprinse se clasifică separat (după bucla curentă)
						for (const d of rs.detached || []) items.push({ pts: d, closed: false });
						piece = rs; straight = true; fit = fitLine(piece); L = chainLen(piece); raw0 = rs;
						// (grosimea, din ce a rămas: un capăt desprins — un bloc de grinzi — nu o mai umflă)
						if (rs.detached && rs.detached.length) { pwP = piece.filter((p) => p.wid > 0 && !p.snapped); if (!pwP.length) pwP = piece.filter((p) => p.wid > 0); pw = pwP.map((p) => p.wid); thick = pw.length ? median(pw) : 0; }
					}
					// direcție sigură: destul de lungă, SAU scurtă dar cu toate punctele orientate la fel (tija unui diez
					// tăiată de bare, bara tăiată de tije)
					// (un singur punct zgomotos — pe o tijă foarte palidă — nu strică direcția)
					const agreeDir = piece.length >= 4 && piece.filter((p) => Math.abs(-p.ny * fit.ux + p.nx * fit.uy) >= Math.cos(12 * DEG)).length >= Math.max(piece.length - 1, Math.ceil(0.85 * piece.length));
					// (o bucată scurtă — ≥ 3 grosimi — dar curată, cu direcție consistentă, pornește și ea: așa trece peste
					//  liniile transversale care o taie la fiecare câțiva pixeli)
					const clean = agreeDir || fit.rms <= Math.max(0.25 * PX, 0.1 * thick);
					const longEnough = L >= Math.max(3 * PX, 5 * U(thick)) || (clean && L >= 3 * U(thick)) || (agreeDir && L >= Math.max(3 * PX, 1.2 * thick));
					if (straight && longEnough && fit.rms <= Math.max(0.35 * PX, 0.15 * thick)) {
						const cs = piece.filter((p) => p.c > 0).map((p) => p.c), cRef = cs.length ? median(cs) : 0;
						const bgRef = bgLine(piece), pol = piece[0].pol;
						const ul = Math.hypot(fit.x2 - fit.x1, fit.y2 - fit.y1) || 1;
						const u = { x: (fit.x2 - fit.x1) / ul, y: (fit.y2 - fit.y1) / ul };
						const pe = piece[piece.length - 1], ps = piece[0];
						// pornește din capătul proiectat pe model (nu din ultimul punct, care poate fi ușor lateral)
						const proj = (p) => ({ x: fit.x1 + u.x * ((p.x - fit.x1) * u.x + (p.y - fit.y1) * u.y), y: fit.y1 + u.y * ((p.x - fit.x1) * u.x + (p.y - fit.y1) * u.y) });
						const extE = modelExtend(proj(pe), u, thick, cRef, pol, bgRef, pe);
						const extS = modelExtend(proj(ps), { x: -u.x, y: -u.y }, thick, cRef, pol, bgRef, ps);
						if (extE.length || extS.length) {
							piece = extS.reverse().concat(piece, extE);
							fit = fitLine(piece); L = chainLen(piece);
							straight = fit.maxDev <= tolS(o, L, thick);
						}
					}
				}
				if (!edge && !isClosed && thick > 0 && !o.innerDetail) {
					const cs = piece.filter((p) => p.c > 0).map((p) => p.c), cRef = cs.length ? median(cs) : 0;
					if (cRef > 0) {
						const pol = piece[0].pol, bgRef = bgLine(piece);
						const t1 = fadeTip(piece, 1, thick, cRef, pol, bgRef), t0 = fadeTip(piece, 0, thick, cRef, pol, bgRef);
						if (t1.length || t0.length) {
							piece = t0.reverse().concat(piece, t1);
							fit = fitLine(piece); L = chainLen(piece);
							straight = fit.maxDev <= tolS(o, L, thick) && fit.rms <= Math.max(0.35 * PX, 0.15 * thick);
						}
					}
				}
				if (!straight && L + thick < minLen(o, thick)) { rej(piece, 'scurta', { len: L + thick, thick }); continue; } // dreptele: filtrul e după prelungirea capetelor
				if (straight && !edge) {
					const cs = piece.filter((p) => p.c > 0).map((p) => p.c), cRef = cs.length ? median(cs) : 0;
					const pol = piece[0].pol, bgRef = bgLine(piece);
					const ux = (fit.x2 - fit.x1) / (Math.hypot(fit.x2 - fit.x1, fit.y2 - fit.y1) || 1), uy = (fit.y2 - fit.y1) / (Math.hypot(fit.x2 - fit.x1, fit.y2 - fit.y1) || 1);
					const e2 = extendEnd(fit.x2, fit.y2, ux, uy, thick, cRef, pol, bgRef), e1 = extendEnd(fit.x1, fit.y1, -ux, -uy, thick, cRef, pol, bgRef);
					fit.x1 -= ux * e1; fit.y1 -= uy * e1; fit.x2 += ux * e2; fit.y2 += uy * e2;
				}
				const segLen = Math.hypot(fit.x2 - fit.x1, fit.y2 - fit.y1);
				if (straight && segLen < minLen(o, thick)) { rej(piece, 'scurta', { len: segLen, thick }); continue; }
				// un traseu făcut în mare parte din puncte de scară MARE trebuie să fie și gros pe măsură; unul subțire
				// e o „punte” de ceață între două pete apropiate (grindă + bară), nu o linie
				if (!edge && !o.innerDetail) {
					const coarse = piece.filter((p) => p.d > 1);
					if (coarse.length > 0.6 * piece.length) {
						const sg = median(coarse.map((p) => p.sig));
						if (thick > 0 && thick < 0.55 * 2 * sg) { rej(piece, 'ceata', { len: L, thick, scale: 2 * sg }); continue; }
					}
				}
				// o linie adevărată se VEDE ca linie pe o bună parte din lungime: cerneală pe ea și hârtie albă de
				// ambele părți. Un traseu tras prin interiorul unor pete (între o grindă și o bară) nu se vede așa.
				if (!edge && !o.innerDetail && thick > 0) {
					const cs = piece.filter((p) => p.c > 0).map((p) => p.c), cRef = cs.length ? median(cs) : 0;
					if (cRef > 0) {
						const pol = piece[0].pol, bgRef = bgLine(piece);
						const ink = (x, y) => { const I = bilinear(gray, w, h, x, y); return pol >= 0 ? bgRef - I : I - bgRef; };
						const so = 0.5 * thick + 1.5 * PX;
						let vis = 0, tot = 0, onInk = 0;
						for (let k = 1; k < piece.length; k++) {
							const a = piece[k - 1], b = piece[k], dl = Math.hypot(b.x - a.x, b.y - a.y);
							if (dl < 1e-6 || b.gap) continue; // golurile (linii întrerupte / punctate) nu se socotesc
							const nx = -(b.y - a.y) / dl, ny = (b.x - a.x) / dl, n = Math.max(1, Math.round(dl / PX));
							for (let j = 0; j < n; j++) {
								const x = a.x + (b.x - a.x) * (j + 0.5) / n, y = a.y + (b.y - a.y) * (j + 0.5) / n;
								tot++;
								if (ink(x, y) < 0.5 * cRef) continue;
								onInk++;
								const sA = ink(x + nx * so, y + ny * so), sB = ink(x - nx * so, y - ny * so);
								// hârtie de ambele părți = 1; doar de o parte (linie care merge pe lângă o pată) = 1/2
								vis += Math.max(sA, sB) < 0.35 * cRef ? 1 : Math.min(sA, sB) < 0.35 * cRef ? 0.5 : 0;
							}
						}
						if (tot > 0 && vis < 0.3 * tot) { rej(piece, 'nevazuta', { len: L, thick, vis: vis / tot }); continue; }
						// un traseu făcut mai ales din puncte de scară mare, care pe lungimea lui trece cerneală–hârtie–cerneală
						// (de-a curmezișul literelor unui cuvânt), e ceață, nu o linie groasă
						if (tot > 0 && onInk < 0.7 * tot && piece.filter((p) => p.d > 1).length > 0.6 * piece.length) { rej(piece, 'ceata', { len: L, thick, scale: 0 }); continue; }
					}
				}
				// o linie e mai lungă decât lată: o pată alungită nu e linie. Un singur raport, la orice grosime
				// (fără reguli care depind de mărimea absolută a trăsăturii)
				if (!edge && thick > 0 && (straight ? segLen : L + thick) < o.minAspect * thick) { rej(piece, 'pata', { len: straight ? segLen : L + thick, thick, need: o.minAspect }); continue; }
				// ... iar o bucată SCURTĂ (sub 3 grosimi) și groasă (≥ 3 eșantioane de lățime, ca variația lățimii să se poată
				// măsura) e o bară doar dacă are lățimea CONSTANTĂ: o pată ovală alungită (de ~2:1) are raportul lungime/grosime
				// al unei bare scurte, dar se îngustează spre capete. (Pe dreaptă se măsoară între capetele reale ale cernelii;
				// pe curbă, între capetele traseului prelungite cu câte o jumătate de grosime.)
				if (!edge && thick >= 3 * PX && (straight ? segLen : L + thick) < 3 * thick) {
					const cs = piece.filter((p) => p.c > 0).map((p) => p.c), cR = cs.length ? median(cs) : 0;
					if (cR > 0) {
						const pol = piece[0].pol, bgR = bgLine(piece);
						const inkF = (x, y) => { const I = bilinear(gray, w, h, x, y); return (pol >= 0 ? bgR - I : I - bgR) / cR; };
						const e = straight ? 0 : 0.5 * thick;
						const sgn = Math.sign((fit.x2 - fit.x1) * fit.ux + (fit.y2 - fit.y1) * fit.uy) || 1;
						const ax = fit.x1 - sgn * fit.ux * e, ay = fit.y1 - sgn * fit.uy * e, bx = fit.x2 + sgn * fit.ux * e, by = fit.y2 + sgn * fit.uy * e;
						const tr = taperRatio(inkF, ax, ay, bx, by, thick);
						if (tr < 0.9) { rej(piece, 'pata', { len: straight ? segLen : L + thick, thick, need: o.minAspect, taper: tr }); continue; }
					}
				}
				// ... iar la o trăsătură scurtă (< 3.5 grosimi), direcția locală a punctelor trebuie să fie chiar
				// direcția ei (o bară reală); într-o pată, direcțiile locale sar în toate părțile (zigzag).
				// (sub 2 eșantioane de lățime, direcțiile locale nu se pot compara)
				if (!edge && thick > 2 * PX && (straight ? segLen : L + thick) < 3.5 * thick) {
					const agree = piece.reduce((acc, p) => acc + Math.abs(-p.ny * fit.ux + p.nx * fit.uy), 0) / piece.length;
					if (agree < Math.cos(25 * DEG)) { rej(piece, 'zigzag', { len: straight ? segLen : L + thick, thick }); continue; }
				}
				let gaps = 0, gapLen = 0;
				for (let i = 1; i < piece.length; i++) if (piece[i].gap) { gaps++; gapLen += Math.hypot(piece[i].x - piece[i - 1].x, piece[i].y - piece[i - 1].y); }
				if (isClosed && ch.gapClose) gaps++;
				const ang = ((Math.atan2(-(fit.y2 - fit.y1), fit.x2 - fit.x1) / DEG) % 180 + 180) % 180;
				const line = {
					type: straight ? 'straight' : 'curve',
					closed: isClosed,
					polarity: edge ? 'edge' : piece[0].pol > 0 ? 'dark' : 'light',
					length: straight ? segLen : L + (isClosed ? Math.hypot(piece[0].x - piece[piece.length - 1].x, piece[0].y - piece[piece.length - 1].y) : 0),
					angle: ang,
					thickness: pwP.length ? median(pwP.map((p) => p.widC || p.wid)) : 0,
					contrast: median(piece.filter((p) => p.c > 0).map((p) => p.c)),
					maxDev: fit.maxDev, rms: fit.rms,
					gaps, gapLength: gapLen,
					tokens: piece.filter((p) => p.tok).length,
					seg: { x1: fit.x1, y1: fit.y1, x2: fit.x2, y2: fit.y2 },
					points: piece.map((p) => [p.x, p.y]),
					gapFlags: piece.map((p) => (p.gap ? 1 : 0)),
				};
				if (!straight) {
					const c = fitCircle(piece);
					if (c && c.r < 1e4 && c.rms <= Math.max(0.75, 0.03 * c.r)) line.circle = c;
				}
				if (!edge && !isClosed) line._raw = raw0;
				lines.push(line);
			}
		}
		// două bucăți scurte (4 … 35 grosimi) care se ating cap la cap și împreună fac un arc de cerc (o curbă
		// ruptă într-un punct) se unesc într-o curbă
		{
			const EG = 8 * PX, endGrid = new Map();
			const endsOf = (Ln) => [Ln._raw[0], Ln._raw[Ln._raw.length - 1]];
			for (const Ln of lines) if (Ln._raw) for (const e of endsOf(Ln)) { const k = Math.floor(e.x / EG) + ',' + Math.floor(e.y / EG); if (!endGrid.has(k)) endGrid.set(k, []); endGrid.get(k).push([Ln, e]); }
			const endsNear = (e, r) => { const out = []; for (let gy = Math.floor((e.y - r) / EG); gy <= Math.floor((e.y + r) / EG); gy++) for (let gx = Math.floor((e.x - r) / EG); gx <= Math.floor((e.x + r) / EG); gx++) for (const it of endGrid.get(gx + ',' + gy) || []) if (Math.hypot(it[1].x - e.x, it[1].y - e.y) <= r) out.push(it); return out; };
			const dirAt = (pts, fromEnd, dd) => { const n = pts.length, a = fromEnd ? pts[n - 1] : pts[0]; let b = a; for (let i = 1; i < n; i++) { const q = fromEnd ? pts[n - 1 - i] : pts[i]; b = q; if (Math.hypot(q.x - a.x, q.y - a.y) >= dd) break; } const l = Math.hypot(a.x - b.x, a.y - b.y) || 1; return [(a.x - b.x) / l, (a.y - b.y) / l]; };
			const shortPiece = (Ln, len) => len >= 4 * U(Ln.thickness) && len <= 35 * U(Ln.thickness);
			const gone = new Set(), merged = [];
			for (const A of lines) {
				if (!A._raw || gone.has(A)) continue;
				const la = chainLen(A._raw); if (!shortPiece(A, la)) continue;
				for (const ea of endsOf(A)) {
					const near = endsNear(ea, U(A.thickness) + PX).filter(([M]) => M !== A && !gone.has(M));
					if (near.length !== 1) continue; // o singură altă bucată se termină aici (nu o îmbinare de trei)
					const [B, eb] = near[0];
					if (B.polarity !== A.polarity) continue;
					const lb = chainLen(B._raw); if (!shortPiece(B, lb)) continue;
					if (Math.max(A.thickness, B.thickness) > 1.6 * Math.min(A.thickness, B.thickness)) continue;
					const pa = ea === A._raw[A._raw.length - 1] ? A._raw : A._raw.slice().reverse();
					const pb = eb === B._raw[0] ? B._raw : B._raw.slice().reverse();
					const da = dirAt(pa, true, 3 * U(A.thickness)), db = dirAt(pb, false, 3 * U(B.thickness));
					const turn = Math.acos(clamp(da[0] * -db[0] + da[1] * -db[1], -1, 1)); // 0 = continuă drept înainte
					if (turn < 8 * DEG || turn > 70 * DEG) continue;
					const pts = pa.concat(pb.slice(1)), th = median([A.thickness, B.thickness]);
					const c = fitCircle(pts), chord = Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);
					// (… sau s-a rupt chiar unde o TRAVERSEAZĂ o dreaptă mai lungă decât amândouă la un loc — ocluzie — și se
					//  îndoaie puțin acolo: nu e un arc perfect, dar e aceeași trăsătură; niciuna nu merge de-a lungul dreptei)
					const angTo = (M, d) => { const ml = Math.hypot(M.seg.x2 - M.seg.x1, M.seg.y2 - M.seg.y1) || 1; return Math.abs((M.seg.x2 - M.seg.x1) / ml * d[1] - (M.seg.y2 - M.seg.y1) / ml * d[0]); };
					const crossed = turn <= 45 * DEG && lines.some((M) => M !== A && M !== B && M.type === 'straight' && M.length >= la + lb &&
						distToSeg(ea.x, ea.y, M.seg.x1, M.seg.y1, M.seg.x2, M.seg.y2) <= M.thickness / 2 + 1.5 * PX && angTo(M, da) >= Math.sin(15 * DEG) && angTo(M, db) >= Math.sin(15 * DEG));
					if (!c || c.r < 0.4 * chord || c.rms > (crossed ? Math.max(PX, 0.03 * chord) : Math.max(0.3 * PX, 0.1 * th))) continue;
					const f = fitLine(pts), Lc = chainLen(pts);
					merged.push({
						type: 'curve', closed: false, polarity: A.polarity, length: Lc,
						angle: ((Math.atan2(-(f.y2 - f.y1), f.x2 - f.x1) / DEG) % 180 + 180) % 180,
						thickness: th, contrast: median([A.contrast, B.contrast]), maxDev: f.maxDev, rms: f.rms, gaps: 0, gapLength: 0, tokens: 0,
						seg: { x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2 }, points: pts.map((p) => [p.x, p.y]), gapFlags: pts.map(() => 0), circle: c,
					});
					gone.add(A); gone.add(B);
					break;
				}
			}
			if (gone.size) { for (let i = lines.length - 1; i >= 0; i--) if (gone.has(lines[i])) lines.splice(i, 1); lines.push(...merged); }
			for (const Ln of lines) delete Ln._raw;
		}
		lines.sort((a, b) => b.length - a.length);
		// dubluri finale: (1) o dreaptă scurtă aflată în întregime pe o dreaptă mai lungă, cu aceeași direcție;
		// (2) o linie scurtă ale cărei puncte stau TOATE pe alte linii, mai lungi (rest dintr-o intersecție)
		const keepL = [];
		const distToLine = (M, x, y) => {
			if (M.type === 'straight') return distToSeg(x, y, M.seg.x1, M.seg.y1, M.seg.x2, M.seg.y2);
			let b = Infinity; const q = M.points;
			for (let k = 1; k < q.length; k++) b = Math.min(b, distToSeg(x, y, q[k - 1][0], q[k - 1][1], q[k][0], q[k][1]));
			return b;
		};
		const bbOf = (L) => L.points.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
		for (const L of lines) L._bb = bbOf(L);
		const thMax = lines.reduce((a, L) => Math.max(a, L.thickness || 0), 0);
		// grilă grosieră de cutii, ca să nu se compare fiecare linie cu toate celelalte
		const GC = 64, bgrid = new Map();
		const cellsOf = (b, pad) => {
			const out = [];
			for (let gy = Math.floor((b[1] - pad) / GC); gy <= Math.floor((b[3] + pad) / GC); gy++)
				for (let gx = Math.floor((b[0] - pad) / GC); gx <= Math.floor((b[2] + pad) / GC); gx++) out.push(gx + ',' + gy);
			return out;
		};
		const nearKept = (b, pad) => {
			const seen = new Set(), out = [];
			for (const k of cellsOf(b, pad)) for (const M of bgrid.get(k) || []) if (!seen.has(M)) { seen.add(M); out.push(M); }
			return out.filter((M) => M._bb[0] <= b[2] + pad && M._bb[2] >= b[0] - pad && M._bb[1] <= b[3] + pad && M._bb[3] >= b[1] - pad);
		};
		for (const L of lines) {
			let dup = false;
			// vecinătatea: cât un gol maxim al liniei (punctele unei linii vecine nu sunt mai rare de atât)
			const pad = Math.max(gapOf(o, L.thickness), 0.5 * thMax + 1.5 * PX);
			const cand = nearKept(L._bb, pad);
			if (L.type === 'straight') {
				for (const M of cand) {
					if (M.type !== 'straight' || M.length < L.length) continue;
					if (L.thickness > 1.5 * M.thickness + 0.5 * PX && L.length < 0.5 * M.length) continue; // o linie mult mai groasă, culcată pe una lungă, nu e dublura ei
					let da = Math.abs(M.angle - L.angle) % 180; da = Math.min(da, 180 - da);
					if (da > 15) continue;
					const tol = Math.max(PX, 0.5 * Math.max(M.thickness, L.thickness)) + 0.5 * PX;
					const s = M.seg;
					if (L.points.every(([x, y]) => distToSeg(x, y, s.x1, s.y1, s.x2, s.y2) <= tol)) { dup = true; break; }
				}
			}
			if (!dup && L.length < 10 * U(L.thickness) && cand.length) {
				const [x0, y0, x1, y1] = L._bb;
				// doar linii cu aceeași direcție (±25°): restul unei intersecții e o bucată din una dintre ele; o bară
				// perpendiculară pe două tije (becar, diez) nu e rest
				const near = cand.filter((M) => {
					if (!M.points.some(([x, y]) => x > x0 - pad && x < x1 + pad && y > y0 - pad && y < y1 + pad)) return false;
					if (L.thickness > 1.5 * M.thickness + 0.5 * PX) return false;
					if (M.type !== 'straight' || L.type !== 'straight') return true;
					let da = Math.abs(M.angle - L.angle) % 180; da = Math.min(da, 180 - da);
					return da <= 25;
				});
				if (near.length) dup = L.points.every(([x, y]) => near.some((M) => distToLine(M, x, y) <= Math.max(PX, 0.5 * Math.max(M.thickness, L.thickness)) + 0.5 * PX));
			}
			if (dup && o.logRejects) rej(L.points.map(([x, y]) => ({ x, y })), 'dublura', { len: L.length, thick: L.thickness });
			if (!dup) {
				keepL.push(L);
				for (const k of cellsOf(L._bb, 0)) { if (!bgrid.has(k)) bgrid.set(k, []); bgrid.get(k).push(L); }
			}
		}
		for (const L of keepL) delete L._bb;
		return { lines: keepL, chains: chains.length, tokens: tokens.length, rejected, usedPts };
	}

	// ------------------------------------------------------------------
	// 11. A DOUA TRECERE („decojire”): linii ascunse sub alte linii
	//     Unde trei linii se suprapun în aceeași pată de cerneală (bara unui diez pusă peste o linie de
	//     portativ și tăiată de două tije), prima trecere vede doar o pată. Se șterg părțile VIZIBILE ale
	//     dreptelor găsite (unde au hârtie de ambele părți) și se caută din nou, doar în zonele mici unde a
	//     rămas cerneală lipită de ce s-a șters.
	// ------------------------------------------------------------------
	function peelPass(gray, w, h, lines, o, noise, model) {
		const res = Float32Array.from(gray), peeled = new Uint8Array(w * h), occTh = new Float32Array(w * h);
		const out = { extra: [], res, any: false };
		// „cât de închis față de hârtia DIN JUR” (hârtia poate fi crem, gri sau umbrită): cu modelul cernelii,
		// nivelul local al hârtiei; fără el, albul pur
		const paperAt = (x, y) => (model ? model.Pat(x, y) : 1);
		const darkness = (I, x, y, dk) => { const P = paperAt(x, y); return dk ? P - I : I - (1 - P); };
		if (o.mode === 'edges' || !o.peel || o.innerDetail) return out;
		const bil = (x, y) => bilinear(gray, w, h, x, y);
		let any = false;
		const occList = [];
		for (const L of lines) {
			// se șterg dreptele sigure (alungite: ≥ 4 grosimi), de orice grosime: oricare poate ascunde o trăsătură
			// mai groasă decât ea, care trece pe sub ea
			if (L.type !== 'straight' || L.polarity === 'edge' || L.length < Math.max(3 * PX, 4 * U(L.thickness))) continue;
			const dark = L.polarity !== 'light', c = Math.max(0.05, L.contrast || 0.3), th = U(L.thickness);
			const { x1, y1, x2, y2 } = L.seg, len = Math.hypot(x2 - x1, y2 - y1);
			if (len < PX) continue;
			const ux = (x2 - x1) / len, uy = (y2 - y1) / len, nx = -uy, ny = ux, hw = th / 2 + 0.9 * PX, so = th / 2 + PX;
			// unde e linia vizibilă singură (hârtie de ambele părți)? se șterge doar pe porțiuni vizibile de ≥ o grosime
			// (≥ 3 eșantioane) la rând: o singură probă „vizibilă” în mijlocul unei pete nu înseamnă că linia e liberă acolo
			const st = 0.5 * PX, nT = Math.floor(len / st) + 1, vis = new Uint8Array(nT), papers = new Float32Array(nT);
			const sAs = new Float32Array(nT), sBs = new Float32Array(nT);
			for (let k = 0; k < nT; k++) {
				const cx = x1 + ux * k * st, cy = y1 + uy * k * st;
				sAs[k] = bil(cx + nx * so, cy + ny * so); sBs[k] = bil(cx - nx * so, cy - ny * so);
			}
			// nivelul hârtiei pentru TOATĂ linia (nu punct cu punct: pe o pată neagră ambele părți sunt la fel de
			// negre, iar o comparație locală ar spune „vizibilă”)
			const sideBest = Array.from(sAs, (a, k) => (dark ? Math.max(a, sBs[k]) : Math.min(a, sBs[k])));
			const paperRef = percentile(sideBest, dark ? 0.9 : 0.1);
			for (let k = 0; k < nT; k++) {
				papers[k] = paperRef;
				vis[k] = dark ? (Math.min(sAs[k], sBs[k]) >= paperRef - 0.35 * c ? 1 : 0) : (Math.max(sAs[k], sBs[k]) <= paperRef + 0.35 * c ? 1 : 0);
			}
			const minRun = Math.max(3 * PX, th);
			for (let k = 0; k < nT; k++) {
				if (!vis[k]) continue;
				let a = k, b = k;
				while (a > 0 && vis[a - 1]) a--;
				while (b < nT - 1 && vis[b + 1]) b++;
				if ((b - a + 1) * st < minRun) { k = b; continue; }
				for (let j = a; j <= b; j++) vis[j] = 2;
				k = b;
			}
			let used = false;
			for (let k = 0; k < nT; k++) {
				if (vis[k] !== 2) continue;
				const t = k * st, cx = x1 + ux * t, cy = y1 + uy * t, paper = papers[k];
				for (let q = -hw; q <= hw + 1e-9; q += st) {
					const px = Math.round(cx + nx * q), py = Math.round(cy + ny * q);
					if (px < 0 || py < 0 || px >= w || py >= h) continue;
					const k = py * w + px;
					res[k] = paper; peeled[k] = 1; if (th > occTh[k]) occTh[k] = th; any = true; used = true;
				}
			}
			if (used) occList.push(th);
		}
		if (!any) return out;
		out.any = true;
		// grosimea liniei șterse din apropiere (dilatare cu 2 eșantioane: cerneala ascunsă e chiar lângă ce s-a șters)
		const RN = 2 * PX, nearTh = new Float32Array(w * h), tmp = new Float32Array(w * h);
		for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
			let m = 0; for (let d = -RN; d <= RN; d++) { const xx = x + d; if (xx >= 0 && xx < w && occTh[y * w + xx] > m) m = occTh[y * w + xx]; }
			tmp[y * w + x] = m;
		}
		for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
			let m = 0; for (let d = -RN; d <= RN; d++) { const yy = y + d; if (yy >= 0 && yy < h && tmp[yy * w + x] > m) m = tmp[yy * w + x]; }
			nearTh[y * w + x] = m;
		}
		const inkThr = 0.6; // cerneală clară (pentru linii închise); pentru linii deschise invers
		const lightMode = lines.length && lines.filter((L) => L.polarity === 'light').length > lines.length / 2;
		// cerneală = mai închisă decât jumătatea drumului dintre hârtia locală și cerneală (aceeași regulă ca masca
		// modelului); fără model, pragul fix
		const isInk = model
			? (k) => { const x = k % w, y = (k / w) | 0, P = model.Pat(x, y); if (P - model.Q < model.minC) return false; return (model.dark ? res[k] : 1 - res[k]) < 0.5 * (P + model.Q); }
			: (k) => (lightMode ? res[k] > 1 - inkThr : res[k] < inkThr);
		// distanța până la hârtie în imaginea DECOJITĂ (jumătate din grosimea cernelii rămase)
		const W2 = w + 2, H2 = h + 2, dtR = new Float32Array(W2 * H2);
		chamferDT(W2, H2, (i) => { const x = (i % W2) - 1, y = ((i / W2) | 0) - 1; return x >= 0 && y >= 0 && x < w && y < h && !peeled[y * w + x] && isInk(y * w + x); }, dtR);
		const dtAt = (x, y) => dtR[(y + 1) * W2 + x + 1];
		// zone de lucru, pe o grilă de celule de ~10 grosimi ale liniilor șterse:
		// cell = 2: cerneală rămasă, lipită de o linie ștearsă și MAI GROASĂ decât ea → punct de pornire;
		// cell = 1: cerneală de măcar 3 eșantioane grosime, prin care zona se extinde (o trăsătură lungă nu e tăiată
		//  în două de granița dintre celule)
		const C = Math.max(8 * PX, Math.round(10 * median(occList))), gw = Math.ceil(w / C), gh = Math.ceil(h / C), cell = new Uint8Array(gw * gh);
		const cellTh = new Float32Array(gw * gh).fill(Infinity), cellTx = new Float32Array(gw * gh);
		for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
			const k = y * w + x;
			if (peeled[k]) continue;
			const d = dtAt(x, y);
			if (d < 1.5 * PX) continue; // (chamfer: ≥ 2 ⇔ cerneala are ≥ 3 eșantioane de jur împrejur)
			const ci = Math.floor(y / C) * gw + Math.floor(x / C), tn = nearTh[k];
			if (tn > 0 && d >= Math.max(1.5 * PX, 0.8 * tn)) {
				cell[ci] = 2;
				if (tn < cellTh[ci]) cellTh[ci] = tn;
				if (tn > cellTx[ci]) cellTx[ci] = tn;
			} else if (!cell[ci]) cell[ci] = 1;
		}
		// componente conexe de celule → cutii (fiecare cu grosimea liniilor șterse din ea)
		const seen = new Uint8Array(gw * gh), boxes = [];
		for (let i = 0; i < gw * gh; i++) {
			if (cell[i] !== 2 || seen[i]) continue;
			let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1, tMin = Infinity, tMax = 0;
			const st = [i]; seen[i] = 1;
			while (st.length) {
				const j = st.pop(), cx = j % gw, cy = (j / gw) | 0;
				x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy);
				if (cell[j] === 2) { tMin = Math.min(tMin, cellTh[j]); tMax = Math.max(tMax, cellTx[j]); }
				for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
					const ax = cx + dx, ay = cy + dy, a = ay * gw + ax;
					if (ax >= 0 && ay >= 0 && ax < gw && ay < gh && cell[a] && !seen[a]) { seen[a] = 1; st.push(a); }
				}
			}
			// se caută trăsături MAI GROASE decât liniile șterse (1.6× … 8×); marginea cutiei acoperă suportul filtrelor
			const minW = Math.max(o.minWidth, 1.6 * tMin), maxW = Math.max(minW, Math.min(o.maxWidth, 8 * tMax));
			const M = Math.ceil(1.2 * maxW + 2 * PX);
			boxes.push({ bx0: Math.max(0, x0 * C - M), by0: Math.max(0, y0 * C - M), bx1: Math.min(w, (x1 + 1) * C + M), by1: Math.min(h, (y1 + 1) * C + M), minW, maxW });
		}
		const extra = [];
		for (const { bx0, by0, bx1, by1, minW, maxW } of boxes) {
			const cw = bx1 - bx0, ch = by1 - by0;
			const o2 = Object.assign({}, o, { peel: false, logRejects: false, fixedNoise: noise || 0, gapRatio: 0, minWidth: minW, maxWidth: maxW });
			const sub = new Float32Array(cw * ch);
			for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) sub[y * cw + x] = res[(by0 + y) * w + bx0 + x];
			const det = detectStage(sub, cw, ch, o2, null);
			const r = groupStage(sub, cw, ch, det, o2);
			for (const L of r.lines) {
				// se caută doar trăsături mai groase decât linia ștearsă, drepte, întregi (restul e deja găsit sau e zgomot)
				if (L.type !== 'straight' || L.thickness < minW || L.gaps > 0 || L.length < o.minAspect * L.thickness) continue;
				// ... care se văd ca bară în imaginea ORIGINALĂ: hârtie deasupra și dedesubt pe cel puțin jumătate din
				// lungime (un nod unde se întâlnesc mai multe linii are linii care pleacă din el în toate părțile)
				{
					const sg = L.seg, ll = Math.hypot(sg.x2 - sg.x1, sg.y2 - sg.y1) || 1, ux = (sg.x2 - sg.x1) / ll, uy = (sg.y2 - sg.y1) / ll;
					const so2 = L.thickness / 2 + 1.2 * PX, dk = L.polarity !== 'light', cc = Math.max(0.05, L.contrast || 0.3);
					let vs = 0, nt = 0;
					for (let t = 0.5; t < ll; t += 1) {
						const px = sg.x1 + bx0 + ux * t, py = sg.y1 + by0 + uy * t;
						const a = bil(px - uy * so2, py + ux * so2), b = bil(px + uy * so2, py - ux * so2);
						const paperA = darkness(a, px, py, dk), paperB = darkness(b, px, py, dk); // „cerneală” față de hârtia locală
						const wa = paperA < 0.35 * cc, wb = paperB < 0.35 * cc;
						vs += wa && wb ? 1 : wa || wb ? 0.5 : 0; nt++;
					}
					if (nt && vs < 0.5 * nt) continue;
					// ... și e GROASĂ și în original, pe lungimea ei (mediana grosimii transversale), nu doar în imaginea decojită
					const wsamp = [], R = L.thickness / 2 + 1.5 * PX, cent = [];
					for (let t = 0.5; t < ll; t += 1) {
						const px = sg.x1 + bx0 + ux * t, py = sg.y1 + by0 + uy * t, I0 = bil(px, py);
						cent.push(darkness(I0, px, py, dk));
						let a = 0;
						for (let q = -R; q <= R + 1e-9; q += 0.5) { const I = bil(px - uy * q, py + ux * q); a += Math.max(0, darkness(I, px, py, dk)) * 0.5; }
						wsamp.push(a);
					}
					const c0 = Math.max(0.05, percentile(cent, 0.9)); // contrastul cernelii în ORIGINAL
					for (let k = 0; k < wsamp.length; k++) wsamp[k] /= c0;
					if (wsamp.length && median(wsamp) < 0.7 * L.thickness) continue;
					// ... și de lățime CONSTANTĂ pe porțiunea din mijloc: o linie nu are gâtuiri (două mase lipite au o „talie”)
					if (wsamp.length >= 5) {
						const mid = wsamp.slice(Math.floor(0.2 * wsamp.length), Math.ceil(0.8 * wsamp.length));
						if (Math.min(...mid) < 0.6 * median(wsamp)) continue;
					}
					// ... și, dacă e scurtă (sub 3 grosimi), de lățime constantă până la capete, ca o bară — nu o pată ovală care se
					// îngustează (aceeași regulă ca în prima trecere; pe imaginea ORIGINALĂ)
					if (ll < 3 * L.thickness && L.thickness >= 3 * PX) {
						const inkO = (x, y) => darkness(bil(x, y), x, y, dk) / c0;
						const sgx = sg.x1 + bx0, sgy = sg.y1 + by0;
						if (taperRatio(inkO, sgx, sgy, sgx + ux * ll, sgy + uy * ll, L.thickness) < 0.9) continue;
					}
					// ... și cu MARGINI DREPTE, paralele cu axa: abaterea tipică (MAD, robustă la ce traversează bara) a
					// fiecărei margini de la o dreaptă ≤ max(0.5 eșantioane, 6% din grosime). Două pete lipite au margini bombate.
					// (măsurat pe imaginea decojită)
					{
						const Rm = 1.5 * L.thickness + 2 * PX, sides = [[], []];
						for (let t = 0.1 * ll; t <= 0.9 * ll + 1e-9; t += PX) {
							const px = sg.x1 + bx0 + ux * t, py = sg.y1 + by0 + uy * t;
							[1, -1].forEach((sgn, si) => {
								let e = null;
								// (pe imaginea DECOJITĂ: liniile subțiri șterse nu mai deformează marginile barei)
								for (let q = 0; q <= Rm; q += 0.25 * PX) { const I = bilinear(res, w, h, px - sgn * uy * q, py + sgn * ux * q); if (darkness(I, px, py, dk) < 0.5 * c0) { e = q; break; } }
								if (e !== null) sides[si].push([t, e]);
							});
						}
						let bad = false;
						for (const sd of sides) {
							if (sd.length < 5) continue;
							let mt = 0, me = 0; for (const [t, e] of sd) { mt += t; me += e; } mt /= sd.length; me /= sd.length;
							let stt = 0, ste = 0; for (const [t, e] of sd) { stt += (t - mt) ** 2; ste += (t - mt) * (e - me); }
							const k = stt > 0 ? ste / stt : 0, res = sd.map(([t, e]) => Math.abs(e - me - k * (t - mt)));
							if (1.4826 * median(res) > Math.max(0.5 * PX, 0.06 * L.thickness)) bad = true;
						}
						if (bad) continue;
					}
				}
				// o bucată tăiată de marginea cutiei e un fragment al unui obiect mai mare: nu se ia
				const touches = L.points.some(([x, y]) => (x < 1.5 * PX && bx0 > 0) || (y < 1.5 * PX && by0 > 0) || (x > cw - 2.5 * PX && bx1 < w) || (y > ch - 2.5 * PX && by1 < h));
				if (touches) continue;
				L.points = L.points.map(([x, y]) => [x + bx0, y + by0]);
				L.seg = { x1: L.seg.x1 + bx0, y1: L.seg.y1 + by0, x2: L.seg.x2 + bx0, y2: L.seg.y2 + by0 };
				if (L.circle) L.circle = Object.assign({}, L.circle, { cx: L.circle.cx + bx0, cy: L.circle.cy + by0 });
				L.hidden = true;
				extra.push(L);
			}
		}
		// dubluri față de prima trecere: o linie nouă care stă (aproape) toată pe una veche, cu aceeași direcție
		const GC = 32, grid = new Map();
		lines.forEach((L, li) => {
			const seen2 = new Set();
			for (const [x, y] of L.points) {
				const key = Math.floor(x / GC) + ',' + Math.floor(y / GC);
				if (seen2.has(key)) continue; seen2.add(key);
				if (!grid.has(key)) grid.set(key, []); grid.get(key).push(li);
			}
		});
		const dSeg = (L, x, y) => {
			if (L.type === 'straight') return distToSeg(x, y, L.seg.x1, L.seg.y1, L.seg.x2, L.seg.y2);
			let b = Infinity; const q = L.points;
			for (let k = 1; k < q.length; k++) b = Math.min(b, distToSeg(x, y, q[k - 1][0], q[k - 1][1], q[k][0], q[k][1]));
			return b;
		};
		out.extra = extra.filter((N) => {
			const cand = new Set();
			for (const [x, y] of N.points) for (const li of grid.get(Math.floor(x / GC) + ',' + Math.floor(y / GC)) || []) cand.add(li);
			for (const li of cand) {
				const M = lines[li];
				// dublură = aceeași direcție (±8°) ȘI grosime asemănătoare; o bară groasă pusă peste o linie subțire nu e dublură
				if (Math.max(M.thickness, N.thickness) > 1.6 * Math.max(0.5, Math.min(M.thickness, N.thickness))) continue;
				if (M.type === 'straight' && N.type === 'straight') {
					let da = Math.abs(M.angle - N.angle) % 180; da = Math.min(da, 180 - da);
					if (da > 8) continue;
				}
				const tol = Math.max(1, 0.5 * Math.max(M.thickness, N.thickness)) + 0.75;
				const onIt = N.points.filter(([x, y]) => dSeg(M, x, y) <= tol).length;
				if (onIt >= 0.6 * N.points.length) return false;
			}
			return true;
		});
		return out;
	}

	// ------------------------------------------------------------------
	// 12. SCHELET: literele, cheile și orice trăsătură rămasă neexplicată
	//     Unde trăsăturile se unesc într-o pată (un „A” mic și gros), profilul transversal nu mai e bun.
	//     Cerneala se „subțiază” uniform din margini (Zhang–Suen) până rămâne scheletul de 1 px; scheletul se
	//     taie în ramuri la îmbinări, mustățile scurte se taie, ramurile care se continuă drept prin îmbinare
	//     se unesc, colțurile se despart, iar fiecare punct se rafinează sub-pixel pe imaginea reală.
	//     Se păstrează doar ramurile pe care nu le-a găsit deja prima trecere.
	// ------------------------------------------------------------------
	// distanța până la hârtie (chamfer 1 / √2) pe o mască cu chenar de 1 px
	function chamferDT(W, H, src, dst) {
		for (let i = 0; i < W * H; i++) dst[i] = src(i) ? 1e6 : 0;
		for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (dst[i]) dst[i] = Math.min(dst[i], dst[i - 1] + 1, dst[i - W] + 1, dst[i - W - 1] + 1.414, dst[i - W + 1] + 1.414); }
		for (let y = H - 2; y >= 1; y--) for (let x = W - 2; x >= 1; x--) { const i = y * W + x; if (dst[i]) dst[i] = Math.min(dst[i], dst[i + 1] + 1, dst[i + W] + 1, dst[i + W + 1] + 1.414, dst[i + W - 1] + 1.414); }
	}

	// Modelul cernelii: nivelul hârtiei pe plăci (local), nivelul cernelii (global), masca binară la jumătatea
	// drumului hârtie → cerneală (păstrează aria) și distanța fiecărui pixel de cerneală până la hârtie.
	// Îl folosesc scheletul, petele și explicația „de ce nu e linie aici?”.
	function inkModel(gray, w, h, noise, pol, opt) {
		const dark = pol !== -1, frac = (opt && opt.frac) || 0.5;
		const sv = (x, y) => { const v = bilinear(gray, w, h, x, y); return dark ? v : 1 - v; }; // 1 hârtie … 0 cerneală
		const svi = (i) => (dark ? gray[i] : 1 - gray[i]);

		// 1. hârtia (locală, pe plăci) și cerneala (globală)
		// (plăcile: de 2 ori grosimea maximă căutată — o trăsătură nu acoperă o placă întreagă)
		const T = Math.max(8 * PX, Math.round((opt && opt.tile) || 48)), tx = Math.ceil(w / T), ty = Math.ceil(h / T), tp = new Float32Array(tx * ty), tmin = new Float32Array(tx * ty);
		const buf = [];
		for (let j = 0; j < ty; j++) for (let i = 0; i < tx; i++) {
			buf.length = 0;
			for (let y = j * T; y < Math.min(h, (j + 1) * T); y += 2) for (let x = i * T; x < Math.min(w, (i + 1) * T); x += 2) buf.push(svi(y * w + x));
			buf.sort((a, b) => a - b);
			tp[j * tx + i] = buf[Math.floor(0.9 * (buf.length - 1))];
			tmin[j * tx + i] = buf[Math.min(buf.length - 1, 2)];
		}
		const Pm = new Float32Array(tx * ty), inkT = [];
		for (let j = 0; j < ty; j++) for (let i = 0; i < tx; i++) {
			buf.length = 0;
			for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
				const jj = j + dj, ii = i + di; if (jj >= 0 && ii >= 0 && jj < ty && ii < tx) buf.push(tp[jj * tx + ii]);
			}
			Pm[j * tx + i] = Math.max(tp[j * tx + i], median(buf));
			if (tmin[j * tx + i] < Pm[j * tx + i] - 0.2) inkT.push(tmin[j * tx + i]);
		}
		if (!inkT.length) return null;
		const Q = median(inkT), minC = Math.max(0.15, 6 * (noise || 0));
		const Pat = (x, y) => {
			const fx = clamp((x + 0.5) / T - 0.5, 0, tx - 1), fy = clamp((y + 0.5) / T - 0.5, 0, ty - 1);
			const i0 = Math.floor(fx), j0 = Math.floor(fy), i1 = Math.min(tx - 1, i0 + 1), j1 = Math.min(ty - 1, j0 + 1), ax = fx - i0, ay = fy - j0;
			return (Pm[j0 * tx + i0] * (1 - ax) + Pm[j0 * tx + i1] * ax) * (1 - ay) + (Pm[j1 * tx + i0] * (1 - ax) + Pm[j1 * tx + i1] * ax) * ay;
		};
		// cât de „cerneală” e un punct: 0 hârtie … 1 cerneală plină
		const inkAt = (x, y) => { const P = Pat(x, y); return P - Q < minC ? 0 : clamp((P - sv(x, y)) / (P - Q), 0, 1); };

		// 2. masca binară (prag la jumătatea drumului hârtie → cerneală: păstrează aria), cu chenar de 1 px
		const W = w + 2, H = h + 2, m = new Uint8Array(W * H);
		let nInk = 0;
		for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
			const P = Pat(x, y); if (P - Q < minC) continue;
			if (svi(y * w + x) < P - frac * (P - Q)) { m[(y + 1) * W + x + 1] = 1; nInk++; }
		}
		if (!nInk) return null;
		// distanța până la hârtie (chamfer 1 / √2): jumătate din grosimea locală
		const dt = new Float32Array(W * H);
		chamferDT(W, H, (i) => m[i], dt);
		return { dark, sv, svi, Pat, Q, minC, inkAt, W, H, m, dt };
	}

	function skeletonPass(gray, w, h, lines, o, noise, pol, model, store) {
		const none = { add: [], drop: new Set() };
		if (o.mode === 'edges' || o.innerDetail || o.skeleton === false) return none;
		if (!model) model = inkModel(gray, w, h, noise, pol, { tile: tileOf(o, w, h) });
		if (!model) return none;
		const { dark, Pat, Q, inkAt, W, H, dt } = model;
		// grosimea de lucru a scheletului (plafonată după grosimile măsurate la detecție; altfel grosimea maximă căutată)
		const mW = o.skMaxWidth || o.maxWidth;
		// subțierea depinde doar de imagine și de grosimea de lucru: se ține minte
		const thinKey = mW;
		let m, cand;
		if (store && store.thin && store.thin.key === thinKey) { m = store.thin.m.slice(); cand = store.thin.cand.slice(); }
		else {
		m = model.m.slice();
		// pete mai groase decât grosimea maximă nu sunt linii: se scot (și grăbesc subțierea)
		const core = coreOf(model, mW);
		if (core) for (let i = 0; i < W * H; i++) if (core[i]) m[i] = 0;

		// 3. subțiere Zhang–Suen
		cand = [];
		for (let i = 0; i < W * H; i++) if (m[i]) cand.push(i);
		const del = [];
		// (fiecare iterație coaje un strat de 1 px; petele mai groase decât grosimea maximă s-au scos deja)
		for (let it = 0, itMax = Math.ceil(mW / PX) + 8; it < itMax; it++) {
			let changed = 0;
			for (let step = 0; step < 2; step++) {
				del.length = 0;
				for (let k = 0; k < cand.length; k++) {
					const i = cand[k]; if (!m[i]) continue;
					const p0 = m[i - W], p1 = m[i - W + 1], p2 = m[i + 1], p3 = m[i + W + 1], p4 = m[i + W], p5 = m[i + W - 1], p6 = m[i - 1], p7 = m[i - W - 1];
					const B = p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7;
					if (B < 2 || B > 6) continue;
					const A = (1 - p0) * p1 + (1 - p1) * p2 + (1 - p2) * p3 + (1 - p3) * p4 + (1 - p4) * p5 + (1 - p5) * p6 + (1 - p6) * p7 + (1 - p7) * p0;
					if (A !== 1) continue;
					if (step === 0 ? p0 * p2 * p4 || p2 * p4 * p6 : p0 * p2 * p6 || p0 * p4 * p6) continue;
					del.push(i);
				}
				for (const i of del) m[i] = 0;
				changed += del.length;
			}
			cand = cand.filter((i) => m[i]);
			if (!changed) break;
		}
		if (store) store.thin = { key: thinKey, m: m.slice(), cand: cand.slice() };
		}
		const sk = cand;
		if (!sk.length) return Object.assign({}, none, { raw: { m, mW } });

		// 4. noduri: capete (o singură trecere) și îmbinări (≥ 3 treceri), grupate pe insule
		const NB = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1];
		const node = new Uint8Array(W * H), jid = new Int32Array(W * H).fill(-1);
		const crossN = (i) => { let A = 0; for (let j = 0; j < 8; j++) A += (1 - m[i + NB[j]]) * m[i + NB[(j + 1) & 7]]; return A; };
		for (const i of sk) {
			let B = 0; for (let j = 0; j < 8; j++) B += m[i + NB[j]];
			if (!B) { m[i] = 0; continue; }
			const c = crossN(i);
			if (c <= 1) node[i] = 1; else if (c >= 3) node[i] = 2;
		}
		let nJ = 0;
		for (const i of sk) {
			if (node[i] !== 2 || jid[i] >= 0) continue;
			const st = [i]; jid[i] = nJ;
			while (st.length) { const a = st.pop(); for (const d of NB) { const b = a + d; if (node[b] === 2 && jid[b] < 0) { jid[b] = nJ; st.push(b); } } }
			nJ++;
		}
		const adj = (a, b) => Math.abs((a % W) - (b % W)) <= 1 && Math.abs(((a / W) | 0) - ((b / W) | 0)) <= 1;

		// 5. ramuri: drumuri de la nod la nod
		const vis = new Uint8Array(W * H), branches = [];
		const trace = (a, b) => {
			const p = [a, b]; let prev = a, cur = b;
			if (!node[b]) vis[b] = 1;
			for (let guard = 0; guard < W * H && !node[cur]; guard++) {
				const cs = [];
				for (const d of NB) {
					const q = cur + d;
					if (!m[q] || q === prev) continue;
					if (node[q]) { if (p.length < 4 && (q === a || (node[q] === 2 && jid[q] === jid[a]))) continue; cs.push(q); }
					else if (!vis[q]) cs.push(q);
				}
				if (!cs.length) break;
				let nx = cs.find((q) => node[q]);
				if (nx === undefined) {
					const far = cs.filter((q) => !adj(q, prev));
					nx = far.length ? far[0] : cs[0];
					// colțul unei trepte (vecin doar cu cur și nx) nu mai pornește o ramură separată
					for (const q of cs) {
						if (q === nx || node[q]) continue;
						let only = true;
						for (const d of NB) { const r = q + d; if (m[r] && r !== cur && r !== nx && r !== prev) { only = false; break; } }
						if (only) vis[q] = 1;
					}
				}
				p.push(nx); if (!node[nx]) vis[nx] = 1; prev = cur; cur = nx;
			}
			return p;
		};
		const seen = new Set();
		for (const i of sk) {
			if (!node[i] || !m[i]) continue;
			for (const d of NB) {
				const q = i + d; if (!m[q]) continue;
				if (node[q]) {
					if (node[i] === 2 && node[q] === 2 && jid[i] === jid[q]) continue;
					const key = Math.min(i, q) * (W * H) + Math.max(i, q);
					if (!seen.has(key)) { seen.add(key); branches.push([i, q]); }
					continue;
				}
				if (vis[q]) continue;
				branches.push(trace(i, q));
			}
		}
		for (const i of sk) { // bucle fără niciun nod („o”, „0”)
			if (node[i] || vis[i] || !m[i]) continue;
			const q = NB.map((d) => i + d).find((r) => m[r] && !vis[r] && !node[r]);
			if (q === undefined) continue;
			node[i] = 3; vis[i] = 1;
			branches.push(trace(i, q));
		}
		// scheletul subțiat (nimic din ce urmează nu-l mai schimbă): din el se face graful trăsăturilor (strokeGraph)
		const raw = { m, mW };

		// 6. curățare: mustățile (ramuri scurte cu un capăt liber, născute din colțurile unei trăsături groase)
		const BR = branches.filter((p) => p.length >= 2).map((p) => ({ p, alive: true }));
		const endJ = (i) => (node[i] === 2 ? jid[i] : node[i] === 3 ? -2 - i : -1);
		const tipAt = new Map(), tipDir = new Map();
		const dirFrom = (b, e, J) => { // direcția ramurii plecând din îmbinare, pe primii ~2 grosimi (un vârf oprește)
			const p = b.p, n = p.length, at = (k) => (e ? p[n - 1 - k] : p[k]);
			const Lmax = Math.max(3 * PX, 4 * dt[J] + PX);
			let k = 1, acc = 0;
			for (; k < n; k++) {
				const a = at(k - 1), c = at(k);
				acc += Math.hypot((c % W) - (a % W), ((c / W) | 0) - ((a / W) | 0));
				if (acc > Lmax && k > 1) { k--; break; }
				if (tipDir.has(c)) break;
			}
			k = Math.min(k, n - 1);
			const a = at(0), c = at(k), dx = (c % W) - (a % W), dy = ((c / W) | 0) - ((a / W) | 0), l = Math.hypot(dx, dy) || 1;
			return [dx / l, dy / l];
		};
		const endsMap = () => {
			const M = new Map();
			for (const b of BR) if (b.alive) for (const e of [0, 1]) {
				const j = endJ(e ? b.p[b.p.length - 1] : b.p[0]); if (j < 0) continue;
				if (!M.has(j)) M.set(j, []); M.get(j).push({ b, e });
			}
			return M;
		};
		// vârful unui colț gros (vârful lui „A”, „V”): scheletul face un „Y” — două brațe și o mustață spre vârf.
		// Mustața se scoate, iar brațele se vor uni prin vârf (colțul se desparte apoi în două linii).
		for (let pass = 0; pass < 2; pass++) {
			const M = endsMap();
			for (const b of BR) {
				if (!b.alive) continue;
				const a = b.p[0], z = b.p[b.p.length - 1], fa = node[a] === 1, fz = node[z] === 1;
				if (fa === fz) continue;
				const J = fa ? z : a, j = endJ(J);
				const refs = j >= 0 ? (M.get(j) || []).filter((r) => r.b.alive && r.b !== b) : [];
				if (refs.length < 2) continue; // nu se taie ramura care ține îmbinarea în viață
				const E = fa ? a : z;
				if (refs.length === 2 && b.p.length <= 1.2 * dt[J] + 2 * PX && !tipAt.has(j)) {
					const JA = refs[0].e ? refs[0].b.p[refs[0].b.p.length - 1] : refs[0].b.p[0], JB = refs[1].e ? refs[1].b.p[refs[1].b.p.length - 1] : refs[1].b.p[0];
					const d1 = dirFrom(refs[0].b, refs[0].e, JA), d2 = dirFrom(refs[1].b, refs[1].e, JB), ds = dirFrom(b, fa ? 1 : 0, J);
					const sx = d1[0] + d2[0], sy = d1[1] + d2[1], sl = Math.hypot(sx, sy);
					// mustața stă pe bisectoarea brațelor (nu e continuarea unuia dintre ele, ca piciorul unui „A” sub bară)
					const a1 = Math.acos(clamp(-(ds[0] * d1[0] + ds[1] * d1[1]), -1, 1)), a2 = Math.acos(clamp(-(ds[0] * d2[0] + ds[1] * d2[1]), -1, 1));
					if (refs[0].b !== refs[1].b && d1[0] * d2[0] + d1[1] * d2[1] > Math.cos(80 * DEG) && sl > 1e-6 &&
							-(ds[0] * sx + ds[1] * sy) / sl >= Math.cos(40 * DEG) && Math.abs(a1 - a2) < 35 * DEG) {
						b.alive = false; tipAt.set(j, E); tipDir.set(E, [-sx / sl, -sy / sl]); continue;
					}
				}
				// cât iese mustața din discul îmbinării: un colț de trăsătură groasă iese puțin, o trăsătură adevărată mult
				const prot = Math.hypot((E % W) - (J % W), ((E / W) | 0) - ((J / W) | 0)) + dt[E] - dt[J];
				if (prot < Math.max(1.2 * PX, 0.6 * dt[J])) b.alive = false;
			}
		}

		// 7. unire prin îmbinări: două ramuri care se continuă (singurele rămase, sau cele mai drepte)
		const endsAt = endsMap();
		for (const [j, refs] of endsAt) {
			for (let guard = 0; guard < 20; guard++) {
				const list = refs.filter((r) => r.b.alive);
				if (list.length < 2) break;
				let best = null;
				for (let a = 0; a < list.length; a++) for (let c = a + 1; c < list.length; c++) {
					const A = list[a], C = list[c]; if (A.b === C.b) continue;
					const JA = A.e ? A.b.p[A.b.p.length - 1] : A.b.p[0], JC = C.e ? C.b.p[C.b.p.length - 1] : C.b.p[0];
					const da = dirFrom(A.b, A.e, JA), dc = dirFrom(C.b, C.e, JC);
					const ang = Math.acos(clamp(-(da[0] * dc[0] + da[1] * dc[1]), -1, 1));
					if (!best || ang < best.ang) best = { A, C, ang };
				}
				if (!best || best.ang > (list.length > 2 ? 45 : tipAt.has(j) ? 180 : 150) * DEG) break;
				const { A, C } = best;
				let pa = A.e ? A.b.p : A.b.p.slice().reverse(), pc = C.e ? C.b.p.slice().reverse() : C.b.p;
				let joined;
				if (list.length === 2 && tipAt.has(j)) { // colț cu vârf: brațele merg până în vârf, nu doar până la îmbinare
					const J = pa[pa.length - 1], k = Math.max(1, Math.round(dt[J]));
					pa = pa.slice(0, Math.max(2, pa.length - k)); pc = pc.slice(Math.min(pc.length - 2, k));
					joined = pa.concat([tipAt.get(j)], pc);
				} else joined = pa.concat(pc.slice(adj(pa[pa.length - 1], pc[0]) && pa[pa.length - 1] !== pc[0] ? 0 : 1));
				const nb = { p: joined, alive: true };
				A.b.alive = false; C.b.alive = false; BR.push(nb);
				// celelalte capete ale ramurilor unite arată acum spre ramura nouă
				for (const [old, oe, ne] of [[A.b, 1 - A.e, 0], [C.b, 1 - C.e, 1]]) {
					const jj = endJ(oe ? old.p[old.p.length - 1] : old.p[0]);
					if (jj >= 0 && endsAt.has(jj)) endsAt.get(jj).push({ b: nb, e: ne });
				}
			}
		}

		// 8. ramuri → puncte sub-pixel (centrul cernelii pe normală) și grosime (aria cernelii / contrast)
		const toX = (i) => (i % W) - 1, toY = (i) => ((i / W) | 0) - 1;
		const pieces = [];
		for (const b of BR) {
			if (!b.alive) continue;
			const p = b.p, n = p.length;
			if (n < 3) continue;
			const free0 = node[p[0]] === 1, free1 = node[p[n - 1]] === 1;
			const closed = p[0] === p[n - 1];
			const nrm = [], offs = [], wids = [];
			for (let k = 0; k < n; k++) {
				const a = p[Math.max(0, k - 3)], c = p[Math.min(n - 1, k + 3)];
				let dx = toX(c) - toX(a), dy = toY(c) - toY(a); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
				const x = toX(p[k]), y = toY(p[k]), nx = -dy, ny = dx, R = dt[p[k]] + 1.5 * PX;
				// doar cerneala legată de centru (fără o trăsătură vecină, despărțită de hârtie)
				let sw = inkAt(x, y), sq = 0;
				for (const sg of [1, -1]) for (let t = 0.25; t <= R + 1e-9; t += 0.25) {
					const v = inkAt(x + sg * nx * t, y + sg * ny * t); if (v < 0.25) break;
					sw += v; sq += sg * v * t;
				}
				const lim = Math.max(1.2 * PX, 0.75 * dt[p[k]]);
				nrm.push([nx, ny]); offs.push(sw > 0 ? clamp(sq / sw, -lim, lim) : 0); wids.push(sw * 0.25);
			}
			// lângă o îmbinare profilul e stricat de cealaltă trăsătură: se păstrează abaterea primului punct curat
			const z0 = free0 || closed ? 0 : Math.min(Math.round(dt[p[0]]), Math.floor((n - 1) / 3));
			const z1 = free1 || closed ? 0 : Math.min(Math.round(dt[p[n - 1]]), Math.floor((n - 1) / 3));
			for (let k = 0; k < z0; k++) offs[k] = offs[z0];
			for (let k = n - z1; k < n; k++) offs[k] = offs[n - 1 - z1];
			let pts = p.map((i, k) => ({ x: toX(i) + nrm[k][0] * offs[k], y: toY(i) + nrm[k][1] * offs[k], w: k < z0 || k >= n - z1 ? undefined : wids[k] }));
			// vârfurile colțurilor groase: punctul merge până unde se termină cerneala, în direcția vârfului
			p.forEach((i, k) => {
				const d = tipDir.get(i); if (!d || k === 0 || k === n - 1) return;
				let t = 0;
				for (let s2 = 0.25 * PX; s2 <= dt[i] + 2.5 * PX; s2 += 0.25 * PX) { if (inkAt(toX(i) + d[0] * s2, toY(i) + d[1] * s2) < 0.5) break; t = s2; }
				pts[k] = { x: toX(i) + d[0] * t, y: toY(i) + d[1] * t, tip: true, w: undefined };
			});
			// netezire ușoară a treptelor de pixel
			if (n >= 5) pts = pts.map((q, k) => (k === 0 || k === n - 1 || q.tip ? q : { x: 0.25 * pts[k - 1].x + 0.5 * q.x + 0.25 * pts[k + 1].x, y: 0.25 * pts[k - 1].y + 0.5 * q.y + 0.25 * pts[k + 1].y, w: q.w }));
			const inK = (k) => k >= Math.min(n / 3, dt[p[0]]) && k <= n - 1 - Math.min(n / 3, dt[p[n - 1]]);
			const inner = wids.filter((_, k) => inK(k));
			// grosimea cernelii în jurul ramurii, din distanța până la hârtie (2·dt − 1 eșantion, pe chamfer): o ramură
			// trasă prin interiorul unei pete are dt mare, oricât de îngust ar ieși profilul ei pe normală
			const dIn = p.filter((_, k) => inK(k)).map((i) => dt[i]), wdDT = Math.max(0, 2 * median(dIn.length ? dIn : p.map((i) => dt[i])) - PX);
			const wd = Math.max(0.5, median(inner.length ? inner : wids));
			// capetele libere: scheletul se oprește cu ~o jumătate de grosime înaintea capătului real
			const extend = (atEnd) => {
				const q = atEnd ? pts[pts.length - 1] : pts[0], r = atEnd ? pts[Math.max(0, pts.length - 5)] : pts[Math.min(pts.length - 1, 4)];
				let ux = q.x - r.x, uy = q.y - r.y; const l = Math.hypot(ux, uy); if (l < 1e-6) return;
				ux /= l; uy /= l;
				let t = 0;
				for (let s = 0.25 * PX; s <= wd / 2 + 2 * PX; s += 0.25 * PX) { if (inkAt(q.x + ux * s, q.y + uy * s) < 0.5) break; t = s; }
				if (t >= 0.25) { const e = { x: q.x + ux * t, y: q.y + uy * t }; if (atEnd) pts.push(e); else pts.unshift(e); }
			};
			if (!closed) { if (free1) extend(true); if (free0) extend(false); }
			const dense = [pts[0]];
			for (const q of pts.slice(1)) {
				if (Math.hypot(q.x - dense[dense.length - 1].x, q.y - dense[dense.length - 1].y) >= 0.5) dense.push(q);
				else if (q.tip) dense[dense.length - 1] = q;
			}
			if (dense.length < 2) continue;
			// o buclă cu colțuri (un dreptunghi) se deschide în colțul cel mai ascuțit și se tratează ca un drum
			let closedLoop = closed;
			if (closed && o.cornerAngle > 0 && dense.length >= 8) {
				const N = dense.length - 1, m = Math.max(2, Math.round(wd / PX + 1));
				let bk = -1, bt = 0;
				for (let k = 0; k < N; k++) {
					const a = dense[(k - m + N) % N], q = dense[k], c = dense[(k + m) % N];
					const l1 = Math.hypot(q.x - a.x, q.y - a.y) || 1, l2 = Math.hypot(c.x - q.x, c.y - q.y) || 1;
					const t = angBetween((q.x - a.x) / l1, (q.y - a.y) / l1, (c.x - q.x) / l2, (c.y - q.y) / l2);
					if (t > bt) { bt = t; bk = k; }
				}
				if (bt >= o.cornerAngle * DEG) {
					const rot = dense.slice(bk, N).concat(dense.slice(0, bk + 1));
					dense.length = 0; dense.push(...rot); closedLoop = false;
				}
			}
			// întâi la vârfurile știute, apoi la colțurile găsite pe formă
			const byTip = [];
			let st = 0;
			dense.forEach((q, k) => { if (q.tip && k > st && k < dense.length - 1) { byTip.push(dense.slice(st, k + 1)); st = k; } });
			byTip.push(dense.slice(st));
			const parts = [];
			for (const bt of byTip) for (const pc of (o.cornerAngle > 0 && !closedLoop ? splitCorners(bt, Math.max(2.5 * PX, 0.8 * wd + PX), o.cornerAngle * DEG) : [bt])) parts.push(pc);
			parts.forEach((pc, k) => {
				if (pc.length < 2) return;
				// grosimea bucății, din punctele ei (lângă vârful unui „A” picioarele se lipesc: acolo nu se măsoară)
				// grosimea = aria cernelii / contrastul trăsăturii (o linie gri nu e mai subțire decât una neagră)
				const cpk = Math.max(0.3, percentile(pc.map((q) => inkAt(q.x, q.y)), 0.9));
				const ws = pc.filter((q) => q.w !== undefined).map((q) => q.w / cpk);
				const tipEnd = (q) => !!q.tip;
				const free = [(k === 0 && free0 && !closed) || tipEnd(pc[0]), (k === parts.length - 1 && free1 && !closed) || tipEnd(pc[pc.length - 1])];
				// între două îmbinări profilul e ușor „umflat” de trăsăturile vecine: se ia secțiunea mai îngustă
				const wq = ws.length >= 2 ? (free[0] || free[1] || closed ? median(ws) : percentile(ws, ws.length <= 5 ? 0 : 0.3)) : wd;
				pieces.push({ pts: pc, wd: Math.max(0.5, wq), wdDT, closed: closedLoop && parts.length === 1, free });
			});
		}

		// 9. ce a găsit deja prima trecere: un punct e „acoperit” dacă o linie veche trece prin el ÎN ACEEAȘI direcție
		//    (o bară care doar atinge un picior nu e acoperită de picior)
		const GC = 8, grid = new Map();
		const addSeg = (L, ax, ay, bx, by, dx, dy) => {
			const r = U(L.thickness || 1) / 2 + PX, l = Math.hypot(bx - ax, by - ay), dl = Math.hypot(dx, dy); if (l < 1e-6 || dl < 1e-6) return;
			const e = [L, ax, ay, bx, by, r, dx / dl, dy / dl];
			for (let cy = Math.floor((Math.min(ay, by) - r) / GC); cy <= Math.floor((Math.max(ay, by) + r) / GC); cy++)
				for (let cx = Math.floor((Math.min(ax, bx) - r) / GC); cx <= Math.floor((Math.max(ax, bx) + r) / GC); cx++) {
					const key = cx + ',' + cy; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(e);
				}
		};
		for (const L of lines) {
			const p = L.points, n = p.length, st = L.type === 'straight' && L.seg;
			for (let k = 1; k < n; k++) {
				const a = p[Math.max(0, k - 3)], c = p[Math.min(n - 1, k + 2)];
				if (L.gapFlags && L.gapFlags[k]) continue; // golurile albe nu „acoperă” nimic
				addSeg(L, p[k - 1][0], p[k - 1][1], p[k][0], p[k][1], st ? L.seg.x2 - L.seg.x1 : c[0] - a[0], st ? L.seg.y2 - L.seg.y1 : c[1] - a[1]);
			}
		}
		const COS = Math.cos(30 * DEG);
		const dirAtPt = (pc, k) => {
			const a = pc[Math.max(0, k - 2)], c = pc[Math.min(pc.length - 1, k + 2)], l = Math.hypot(c.x - a.x, c.y - a.y) || 1;
			return [(c.x - a.x) / l, (c.y - a.y) / l];
		};
		// o bucată se VEDE ca trăsătură unde are hârtie măcar de o parte (în interiorul unei pete, nu)
		const sideOf = (pc, k, wd, extra = 1.2) => {
			const [ux, uy] = dirAtPt(pc, k), q = pc[k], so = wd / 2 + extra;
			return [inkAt(q.x - uy * so, q.y + ux * so), inkAt(q.x + uy * so, q.y - ux * so)];
		};
		// lungime minimă: ca la orice linie, minAspect × grosimea (lungimea ramurii include deja capetele: cele libere
		// sunt prelungite până la capătul cernelii, cele prinse ajung până în centrul îmbinării). O ramură prinsă între
		// două trăsături (bara unui „A”) nu are nevoie de podeaua de lungime a detectorului, dar tot trebuie să fie
		// mai lungă decât lată și să se vadă cu hârtie de ambele părți.
		const longEnough = (pc, wd, free) => {
			const L = chainLen(pc);
			if (P_isFree(free)) return L >= minLen(o, wd);
			if (L < Math.max(2 * PX, o.minAspect * wd)) return false;
			for (let k = 1; k < pc.length - 1; k++) { const [a, b] = sideOf(pc, k, wd, 0.7); if (Math.max(a, b) < 0.5) return true; }
			return false;
		};
		const P_isFree = (free) => free[0] || free[1];
		// toate liniile vechi care acoperă un punct (în aceeași direcție)
		const coverersAt = (x, y, ux, uy) => {
			const out = [];
			for (const e of grid.get(Math.floor(x / GC) + ',' + Math.floor(y / GC)) || []) {
				if (out.includes(e[0])) continue;
				if (Math.abs(ux * e[6] + uy * e[7]) >= COS && distToSeg(x, y, e[1], e[2], e[3], e[4]) <= e[5]) out.push(e[0]);
			}
			return out;
		};
		// o linie veche e doar o bucată din trăsătura nouă: (aproape) toată stă pe ea, în aceeași direcție
		const containedIn = (M, q, wd) => {
			// liniile lungi (≥ 40 grosimi) ale primei treceri rămân; o trăsătură groasă culcată pe ele nu le înlocuiește
			if ((M.length || 0) > 40 * U(wd) || chainLen(q) + 2 * PX < (M.length || 0)) return false;
			const tr = Math.max(M.thickness || 1, wd) / Math.max(0.5 * PX, Math.min(M.thickness || 1, wd));
			if (tr > 1.6) return false;
			const tol = U(wd) / 2 + PX;
			let inside = 0;
			for (let k = 0; k < M.points.length; k++) {
				const [x, y] = M.points[k];
				let best = Infinity, bk = 0;
				for (let j = 1; j < q.length; j++) { const d = distToSeg(x, y, q[j - 1].x, q[j - 1].y, q[j].x, q[j].y); if (d < best) { best = d; bk = j; } }
				if (best > tol) continue;
				const a = M.points[Math.max(0, k - 1)], c = M.points[Math.min(M.points.length - 1, k + 1)];
				const l = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = l ? (c[0] - a[0]) / l : 0, uy = l ? (c[1] - a[1]) / l : 0;
				const [vx, vy] = dirAtPt(q, bk);
				if (!l || Math.abs(ux * vx + uy * vy) >= COS) inside++;
			}
			return inside >= 0.8 * M.points.length;
		};
		const add = [], drop = new Set();
		// scheletul unei trăsături groase se clatină cu până la ~jumătate de grosime (ocolește găurile mici)
		// sau: aproape toate punctele pe o dreaptă, iar abaterile sunt cocoașe scurte și mici (unde o bară groasă
		// taie trăsătura, scheletul e tras lateral), ca la „dreapta ca model” din prima trecere
		const robustLine = (pc, wd, L) => {
			const n = pc.length; if (n < 6 || L < Math.max(3 * PX, 5 * U(wd))) return false;
			const snap = Math.max(0.6 * PX, 0.3 * wd), maxRun = 8 * U(wd);
			let inl = pc, f = null, mx = 0, my = 0;
			for (let it = 0; it < 3; it++) {
				f = fitLine(inl); mx = inl.reduce((a, q) => a + q.x, 0) / inl.length; my = inl.reduce((a, q) => a + q.y, 0) / inl.length;
				const nx = pc.filter((q) => Math.abs(-(q.x - mx) * f.uy + (q.y - my) * f.ux) <= snap);
				if (nx.length < 3) return false;
				inl = nx;
			}
			if (inl.length < 0.7 * n) return false;
			const dev = pc.map((q) => Math.abs(-(q.x - mx) * f.uy + (q.y - my) * f.ux));
			// (ca la „dreapta ca model” din prima trecere: contează lungimea cocoașelor, nu cât de departe ies — o tijă lipită
			//  de un ciot de grindă e trasă lateral cu 1–2 px pe câțiva pixeli, dar rămâne dreaptă)
			if (Math.max(...dev) > Math.max(2 * PX, 2 * wd)) return false;
			const sa = arcLengths(pc);
			for (let k = 0; k < n;) {
				if (dev[k] <= snap) { k++; continue; }
				let e = k; while (e + 1 < n && dev[e + 1] > snap) e++;
				if (k === 0 || e === n - 1 || sa[Math.min(n - 1, e + 1)] - sa[Math.max(0, k - 1)] > maxRun) return false;
				k = e + 1;
			}
			return true;
		};
		const isStraight = (pc, wd, f = fitLine(pc), L = chainLen(pc)) =>
			(f.maxDev <= Math.min(tolS(o, L, wd), 0.3 * PX + 0.12 * L) && f.rms <= Math.max(0.35 * PX, 0.15 * wd)) ||
			(wd >= 2 * PX && L >= 3 * wd && f.maxDev <= 0.5 * wd && f.rms <= 0.25 * wd) || robustLine(pc, wd, L);
		// (aceeași regulă ca în prima trecere: o bucată scurtă și groasă trebuie să aibă lățimea constantă, ca o bară)
		const ovalBlob = (pc, wd) => {
			const L = chainLen(pc);
			if (wd < 3 * PX || L >= 3 * wd || pc.length < 2) return false;
			const f = fitLine(pc);
			return taperRatio((x, y) => inkAt(x, y), f.x1, f.y1, f.x2, f.y2, wd) < 0.9;
		};
		const emit = (pc, wd, closedP) => {
			const L = chainLen(pc), f = fitLine(pc);
			const straight = !closedP && isStraight(pc, wd, f, L);
			const ang = ((Math.atan2(-(f.y2 - f.y1), f.x2 - f.x1) / DEG) % 180 + 180) % 180;
			const cs = pc.map((q) => inkAt(q.x, q.y) * (Pat(q.x, q.y) - Q));
			add.push({
				type: straight ? 'straight' : 'curve', closed: !!closedP, polarity: dark ? 'dark' : 'light',
				length: straight ? Math.hypot(f.x2 - f.x1, f.y2 - f.y1) : L, angle: ang, thickness: wd, contrast: median(cs), maxDev: f.maxDev, rms: f.rms,
				gaps: 0, gapLength: 0, tokens: 0, seg: { x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2 },
				points: pc.map((q) => [q.x, q.y]), gapFlags: pc.map(() => 0), skeleton: true,
			});
		};
		const skRej = [];
		const skLog = (pc, code, info) => {
			if (!o.logRejects || skRej.length >= 20000) return;
			const st2 = Math.max(1, Math.ceil(pc.length / 30)), pts = [];
			for (let k = 0; k < pc.length; k += st2) pts.push([pc[k].x, pc[k].y]);
			pts.push([pc[pc.length - 1].x, pc[pc.length - 1].y]);
			skRej.push(Object.assign({ code, pts }, info));
		};
		for (const P of pieces) {
			// (raportul lungime/grosime cu grosimea cea mai mare dintre profil și distanța până la hârtie)
			if (P.wd > mW || !longEnough(P.pts, Math.max(P.wd, P.wdDT), P.free)) { skLog(P.pts, 'sk_scurta', { len: chainLen(P.pts), thick: Math.max(P.wd, P.wdDT) }); continue; }
			if (!P.closed && ovalBlob(P.pts, Math.max(P.wd, P.wdDT))) { skLog(P.pts, 'sk_scurta', { len: chainLen(P.pts), thick: Math.max(P.wd, P.wdDT) }); continue; }
			const pc = P.pts, n = pc.length;
			const cov = pc.map((q, k) => { const [ux, uy] = dirAtPt(pc, k); return coverersAt(q.x, q.y, ux, uy); });
			// ce aduce nou: puncte neacoperite de nicio linie veche și vizibile ca trăsătură (hârtie măcar de o parte)
			const freshK = pc.map((q, k) => {
				if (cov[k].length) return 0;
				const [a, b] = sideOf(pc, k, P.wd);
				return Math.min(a, b) < 0.3 ? (k ? Math.hypot(q.x - pc[k - 1].x, q.y - pc[k - 1].y) : 0.5) : 0;
			});
			const fresh = freshK.reduce((a, b) => a + b, 0);
			// o bucată pe care n-o atinge nicio linie veche e nouă cu totul: ajunge să se vadă undeva
			if (fresh < (cov.some((c) => c.length) ? Math.max(2 * PX, 0.6 * P.wd) : 0.5 * PX)) continue; // deja găsită
			// liniile vechi care sunt doar bucăți din ea se înlocuiesc; cele care o depășesc (un portativ care
			// trece prin literă) rămân, iar din ramura nouă se păstrează doar porțiunile pe care nu le acoperă
			const coverers = new Set(); cov.forEach((c) => c.forEach((M) => coverers.add(M)));
			// o dreaptă veche se înlocuiește doar cu o dreaptă (nu cu o grindă care face cârlig în tijă)
			const pStraight = !P.closed && isStraight(pc, P.wd);
			// (o buclă închisă poate înlocui și drepte: laturile unui contur închis găsite separat de prima trecere)
			const contained = new Set([...coverers].filter((M) => (pStraight || P.closed || M.type !== 'straight') && containedIn(M, pc, P.wd)));
			const pers = cov.map((c) => c.some((M) => !contained.has(M)));
			for (let k = 0; k < n;) {
				if (pers[k]) { k++; continue; }
				let e = k; while (e + 1 < n && !pers[e + 1]) e++;
				const a = Math.max(0, k - 1), z = Math.min(n - 1, e + 1), run = pc.slice(a, z + 1);
				const whole = a === 0 && z === n - 1, free = [P.free[0] && a === 0, P.free[1] && z === n - 1];
				let rf = 0; for (let j = a; j <= z; j++) rf += freshK[j];
				if (run.length >= 2 && longEnough(run, Math.max(P.wd, P.wdDT), free) && !ovalBlob(run, Math.max(P.wd, P.wdDT)) && (whole || (chainLen(run) >= Math.max(3 * PX, 1.5 * P.wd) && rf >= Math.max(2 * PX, 0.6 * P.wd)))) {
					emit(run, P.wd, whole && P.closed);
					for (const M of contained) if (!drop.has(M) && containedIn(M, run, P.wd)) drop.add(M);
				}
				k = e + 1;
			}
		}
		if (!add.length) return Object.assign({}, none, { rejected: skRej, raw });

		// 10. capăt la capăt: o bucată nouă care continuă o linie veche scurtă (cotitură mai mică decât un colț,
		//     aceeași grosime) devine o singură linie cu ea — piciorul unui „A” prins pe jumătate de prima trecere
		const endDir = (pts, atEnd, th) => { // direcția spre exterior la un capăt (pe ~3 grosimi)
			const n = pts.length, q = atEnd ? pts[n - 1] : pts[0], dd = 3 * U(th);
			let r = q, acc = 0;
			for (let k = 1; k < n; k++) {
				const c = atEnd ? pts[n - 1 - k] : pts[k], pr = atEnd ? pts[n - k] : pts[k - 1];
				acc += Math.hypot(c[0] - pr[0], c[1] - pr[1]); r = c;
				if (acc >= dd) break;
			}
			const l = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1;
			return [(q[0] - r[0]) / l, (q[1] - r[1]) / l];
		};
		const EG = 16 * PX, ends = new Map();
		for (const M of lines) {
			if (drop.has(M) || M.closed || (M.length || 0) > 40 * U(M.thickness)) continue;
			for (const e of [0, 1]) {
				const q = e ? M.points[M.points.length - 1] : M.points[0], key = Math.floor(q[0] / EG) + ',' + Math.floor(q[1] / EG);
				if (!ends.has(key)) ends.set(key, []); ends.get(key).push({ M, e });
			}
		}
		for (const N of add) {
			if (N.closed) continue; // o buclă nu se lipește de nimic la o „cusătură” oarecare
			for (const atEnd of [1, 0]) {
				const q = atEnd ? N.points[N.points.length - 1] : N.points[0], dN = endDir(N.points, atEnd, N.thickness);
				const tol = Math.max(1.5 * PX, N.thickness / 2 + PX);
				let best = null;
				for (let gy = Math.floor((q[1] - tol) / EG); gy <= Math.floor((q[1] + tol) / EG); gy++)
					for (let gx = Math.floor((q[0] - tol) / EG); gx <= Math.floor((q[0] + tol) / EG); gx++)
						for (const r of ends.get(gx + ',' + gy) || []) {
							if (drop.has(r.M)) continue;
							const m = r.e ? r.M.points[r.M.points.length - 1] : r.M.points[0], d = Math.hypot(m[0] - q[0], m[1] - q[1]);
							if (d > tol) continue;
							const tr = Math.max(r.M.thickness || 1, N.thickness) / Math.max(0.5, Math.min(r.M.thickness || 1, N.thickness));
							if (tr > 1.6) continue;
							const dM = endDir(r.M.points, r.e, r.M.thickness); // spre exterior, la capătul liniei vechi
							const turn = Math.acos(clamp(-(dN[0] * dM[0] + dN[1] * dM[1]), -1, 1));
							if (turn > o.cornerAngle * DEG) continue;
							if (!best || turn < best.turn) best = { ...r, turn };
						}
				if (!best) continue;
				const mp = best.e ? best.M.points.slice().reverse() : best.M.points.slice(); // pleacă din capătul lipit
				const pts = atEnd ? N.points.concat(mp) : mp.reverse().concat(N.points);
				const pc = pts.map(([x, y]) => ({ x, y })), L = chainLen(pc), f = fitLine(pc);
				const straight = isStraight(pc, N.thickness, f, L);
				// (ca la înlocuire: o dreaptă veche se prelungește doar dacă rămâne dreaptă — cârligul scheletului care intră
				//  într-un cap de notă nu transformă tija dreaptă de lângă el într-o curbă; cârligul rămâne linie separată)
				if (best.M.type === 'straight' && !straight) {
					// (iar dacă e doar un ciot — sub 3 grosimi — e coada scheletului în pata capului, nu o trăsătură: se scoate,
					//  altfel ar „explica” o felie din cerneala capului și l-ar tăia în două)
					if (chainLen(N.points.map(([x, y]) => ({ x, y }))) < Math.max(3 * U(N.thickness), 4 * PX)) N.stub = true;
					continue;
				}
				drop.add(best.M);
				Object.assign(N, {
					type: straight ? 'straight' : 'curve', length: straight ? Math.hypot(f.x2 - f.x1, f.y2 - f.y1) : L,
					angle: ((Math.atan2(-(f.y2 - f.y1), f.x2 - f.x1) / DEG) % 180 + 180) % 180, maxDev: f.maxDev, rms: f.rms,
					seg: { x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2 }, points: pts, gapFlags: pts.map(() => 0),
				});
			}
		}
		return { add: add.filter((N) => !N.stub), drop, rejected: skRej, raw };
	}

	// pixelii de cerneală prea groși pentru grosimea de lucru (petele 2D): exact cei pe care trecerea de schelet îi scoate
	function coreOf(model, mW) {
		const { W, H, m, dt } = model, R0 = mW / 2 + PX;
		let any = false;
		for (let i = 0; i < W * H; i++) if (dt[i] > R0) { any = true; break; }
		if (!any) return null;
		const d2 = new Float32Array(W * H), core = new Uint8Array(W * H);
		chamferDT(W, H, (i) => !(dt[i] > R0), d2);
		for (let i = 0; i < W * H; i++) if (m[i] && d2[i] <= R0 + PX) core[i] = 1;
		return core;
	}

	// ------------------------------------------------------------------
	// 13b. GRAFUL TRĂSĂTURILOR (res.graph) — numai cerneală, nicio interpretare muzicală.
	//     Scheletul BRUT (pașii 4–5 de mai sus, înainte de curățările și unificările cu praguri de unghi) devine graf:
	//       noduri — capete libere, îmbinări, colțuri, atașări la o masă, bucle fără nod, puncte izolate;
	//       muchii — lanțuri de pixeli de schelet între două noduri (deci mereu pe cerneală), cu grosimea locală;
	//       mase   — petele 2D, prea groase ca să fie trăsături (scoase din schelet), cu nodurile care le ating;
	//       fețe   — hârtia închisă de cerneală (componente 4-conexe mărginite), cu elementele care o mărginesc.
	//     Invarianții (toți de conexitate sau incluziune, relativi la grosimea locală a cernelii):
	//       • o mustață (ramură cu capăt liber) al cărei disc de la capăt stă în discul înscris al îmbinării (plus un
	//         eșantion) e colțul petei de îmbinare, nu o trăsătură;
	//       • două îmbinări legate de o punte care stă în pata lor (reuniunea discurilor înscrise ale pixelilor lor) sunt o
	//         singură îmbinare (încrucișarea întinsă pe o pată groasă);
	//       • colțul (L) n-are nod în schelet (o singură trecere): nodul lui e granița dintre porțiunile revendicate pe
	//         aceeași ramură de două primitive diferite din res.lines (cea mai apropiată primitivă a fiecărui pixel), dacă
	//         ramura iese de ambele părți din revendicarea celeilalte (într-o suprapunere nu e colț);
	//       • gaura unei mase = hârtia închisă de masă împreună cu coardele ei proprii (muchii cu ambele capete pe masă
	//         care nu sunt bucata unei trăsături ce trece mai departe): un buzunar dintre cap și o linie nu e gaura capului;
	//       • `through`: două muchii dintr-un nod (sau de pe o masă) revendicate de aceeași primitivă sunt aceeași
	//         trăsătură care trece mai departe.
	//     Nimic nu depinde de orientare, de unghiuri, de raporturi fixe sau de grosimi comparate între trăsături.
	// ------------------------------------------------------------------
	// Pata 2D LOCALĂ (amendamentul D10 la Pasul 1). Scheletul brut a scos înainte de subțiere doar petele mai groase
	// decât grosimea de lucru a paginii (coreOf, fixată de res.lines): pe o pagină cu trăsături groase (grinzi tipărite)
	// un cap plin trece sub ea și se strânge într-un nod. Aici pata se recunoaște LOCAL:
	//   • cerneala EXPLICATĂ = în banda unei primitive din res.lines (aceeași bandă care revendică pixelii la colțuri,
	//     U(t)/2 + PX, fără golurile ei albe); o încrucișare X/T și o grindă groasă sunt explicate în întregime de benzile
	//     propriilor trăsături — n-au cerneală neexplicată;
	//   • o componentă de cerneală NEEXPLICATĂ e pată dacă ține un disc mai lat decât cea mai lată trăsătură care o atinge
	//     (raza ei + un eșantion): o bucată de trăsătură neurmărită, o așchie de la o îmbinare, nu;
	//   • pata = reuniunea discurilor ei: pixelii legați de sămânță care sunt mai groși decât raza de referință și decât
	//     orice primitivă care îi explică (linia care trece prin cap e a petei, grinda lipită de ea nu), plus raza lor.
	// Nicio statistică a paginii și nicio comparație între trăsături: referința e trăsătura care atinge pata.
	function localCore(model, lines, core0) {
		const { W, H, m: ink, dt } = model, N = W * H;
		const claimed = new Uint8Array(N), halfW = new Float32Array(N);
		lines.forEach((L) => {
			const p = L.points || [], hw = U(L.thickness) / 2, r = hw + PX;
			const seg = (ax, ay, bx, by) => {
				const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r)), x1 = Math.min(W - 3, Math.ceil(Math.max(ax, bx) + r));
				const y0 = Math.max(0, Math.floor(Math.min(ay, by) - r)), y1 = Math.min(H - 3, Math.ceil(Math.max(ay, by) + r));
				for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
					const i = (y + 1) * W + x + 1; if (!ink[i] || distToSeg(x, y, ax, ay, bx, by) > r) continue;
					claimed[i] = 1; if (hw > halfW[i]) halfW[i] = hw;
				}
			};
			for (let k = 1; k < p.length; k++) if (!(L.gapFlags && L.gapFlags[k])) seg(p[k - 1][0], p[k - 1][1], p[k][0], p[k][1]);
			if (L.closed && p.length > 2) seg(p[p.length - 1][0], p[p.length - 1][1], p[0][0], p[0][1]);
		});
		const NB = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1], CH = [1, 1.414, 1, 1.414, 1, 1.414, 1, 1.414];
		const free = (i) => ink[i] && !claimed[i] && !(core0 && core0[i]);
		const seen = new Uint8Array(N), out = new Uint8Array(N);
		let any = false;
		for (let i0 = 0; i0 < N; i0++) {
			if (seen[i0] || !free(i0)) continue;
			const C = [i0]; seen[i0] = 1;
			for (let h = 0; h < C.length; h++) for (const d of NB) { const b = C[h] + d; if (!seen[b] && free(b)) { seen[b] = 1; C.push(b); } }
			// referința: cea mai lată trăsătură care atinge componenta (fără niciuna: doar podeaua de eșantionare)
			let ref = 0;
			for (const a of C) for (const d of NB) { const b = a + d; if (claimed[b] && halfW[b] > ref) ref = halfW[b]; }
			const R0 = ref + PX, G = C.filter((a) => dt[a] > R0);
			if (!G.length) continue;
			// reuniunea discurilor: miezul (mai gros decât R0 și decât orice primitivă care îl explică) …
			const inG = new Set(G);
			for (let h = 0; h < G.length; h++) for (const d of NB) {
				const b = G[h] + d;
				if (inG.has(b) || !ink[b] || !(dt[b] > R0) || (claimed[b] && !(dt[b] > halfW[b] + PX))) continue;
				inG.add(b); G.push(b);
			}
			// … plus raza (R0 + PX), pe cerneală (distanța de șanfren, ca în coreOf)
			const lim = R0 + PX, dist = new Map(), q = [];
			for (const a of G) { dist.set(a, 0); q.push(a); }
			for (let h = 0; h < q.length; h++) {
				const a = q[h], da = dist.get(a);
				for (let k = 0; k < 8; k++) {
					const b = a + NB[k], nd = da + CH[k];
					if (!ink[b] || nd > lim || (dist.has(b) && dist.get(b) <= nd)) continue;
					dist.set(b, nd); q.push(b);
				}
			}
			for (const a of dist.keys()) out[a] = 1;
			any = true;
		}
		return any ? out : null;
	}

	function strokeGraph(model, raw, lines) {
		const { W, H, m: ink, dt } = model, N = W * H;
		// petele: cele scoase din schelet înainte de subțiere (coreOf, grosimea de lucru a paginii) și cele LOCALE
		// (localCore); pixelii de schelet din petele locale ies din graf, ca și cum ar fi fost scoși înainte de subțiere
		const core0 = coreOf(model, raw.mW), loc = localCore(model, lines, core0);
		let core = core0, sk = raw.m;
		if (loc) {
			core = core0 ? core0.slice() : new Uint8Array(N);
			if (sk) sk = sk.slice();
			for (let i = 0; i < N; i++) if (loc[i]) { core[i] = 1; if (sk) sk[i] = 0; }
		}
		const NB = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1];
		const toX = (i) => (i % W) - 1, toY = (i) => ((i / W) | 0) - 1;
		const dist = (a, b) => Math.hypot((a % W) - (b % W), ((a / W) | 0) - ((b / W) | 0));
		const adj = (a, b) => a !== b && Math.abs((a % W) - (b % W)) <= 1 && Math.abs(((a / W) | 0) - ((b / W) | 0)) <= 1;
		const rest = (i) => ink[i] && !(core && core[i]);

		// 1. masele: componentele 8-conexe ale petelor 2D
		const massOf = new Int32Array(N).fill(-1), masses = [];
		if (core) for (let i = 0; i < N; i++) {
			if (!core[i] || massOf[i] >= 0) continue;
			const px = [i]; massOf[i] = masses.length;
			for (let h = 0; h < px.length; h++) for (const d of NB) { const b = px[h] + d; if (core[b] && massOf[b] < 0) { massOf[b] = masses.length; px.push(b); } }
			masses.push({ px, nodes: new Set(), holes: 0, faces: [] });
		}

		// 2. graful pixelilor de schelet: vecinii pe latură, plus vecinii pe diagonală care nu au deja un vecin comun pe latură
		//    (trei pixeli vecini între ei ar închide un „ciclu” fără hârtie în el; la fel un pătrat 2×2, care pierde o latură);
		//    conexitatea rămâne aceeași. Nodurile = pixelii cu alt număr de vecini decât 2 (capete 1, îmbinări ≥ 3, grupate
		//    când se ating; 0 = punct izolat), muchiile = lanțurile dintre ele, iar un lanț închis fără niciun nod e o buclă.
		const nodes = [], edges = [];
		const mkNode = (kind, px) => { nodes.push({ kind, px, alive: true, masses: new Set(), lineIds: null }); return nodes.length - 1; };
		const mkEdge = (p, a, b, extra) => { edges.push({ p, a, b, alive: true, extra: extra || [] }); return edges.length - 1; };
		// tăierea unei muchii în noduri noi (colțuri, atașări); o buclă fără nod se rotește ca să înceapă din prima tăietură
		const splitEdge = (k, cuts) => {
			const e = edges[k];
			let p = e.p, a = e.a, b = e.b;
			cuts = cuts.slice().sort((u, v) => u.at - v.at);
			if (a === b && nodes[a].kind === 'loop') {
				const c0 = cuts[0].at;
				nodes[a].alive = false;
				p = p.slice(c0).concat(p.slice(1, c0 + 1));
				cuts = cuts.map((c) => ({ at: c.at - c0, id: c.id }));
				a = b = cuts[0].id; cuts = cuts.slice(1);
			}
			e.alive = false;
			const made = [];
			let s = 0, from = a;
			for (const c of cuts) { made.push(mkEdge(p.slice(s, c.at + 1), from, c.id)); s = c.at; from = c.id; }
			made.push(mkEdge(p.slice(s), from, b));
			for (const i of e.extra) { // pixelii absorbiți merg la bucata cea mai apropiată
				let bk = made[0], bd = Infinity;
				for (const mk of made) for (const j of edges[mk].p) { const dd = dist(i, j); if (dd < bd) { bd = dd; bk = mk; } }
				edges[bk].extra.push(i);
			}
		};

		if (sk) {
			const E4 = [-W, 1, W, -1], DG = [[-W + 1, -W, 1], [W + 1, W, 1], [W - 1, W, -1], [-W - 1, -W, -1]];
			const block = (i) => sk[i + W] && sk[i + W + 1]; // latura de sus (i, i + 1) a unui pătrat 2×2 plin
			const nbr = (i) => {
				const out = [];
				for (const d of E4) {
					if (!sk[i + d]) continue;
					if ((d === 1 && block(i)) || (d === -1 && block(i - 1))) continue;
					out.push(i + d);
				}
				for (const [d, u, v] of DG) if (sk[i + d] && !sk[i + u] && !sk[i + v]) out.push(i + d);
				return out;
			};
			const deg = new Uint8Array(N), nodeOf = new Int32Array(N).fill(-1), pxs = [];
			for (let i = 0; i < N; i++) if (sk[i]) { pxs.push(i); deg[i] = nbr(i).length; }
			for (const i of pxs) {
				if (deg[i] === 2 || nodeOf[i] >= 0) continue;
				if (deg[i] < 3) { nodeOf[i] = mkNode(deg[i] === 1 ? 'end' : 'dot', [i]); continue; }
				const id = mkNode('junction', []), st = [i];
				nodeOf[i] = id;
				while (st.length) { const c = st.pop(); nodes[id].px.push(c); for (const q of nbr(c)) if (deg[q] >= 3 && nodeOf[q] < 0) { nodeOf[q] = id; st.push(q); } }
			}
			const vis = new Uint8Array(N), seen = new Set();
			const walk = (a, b) => {
				const p = [a, b];
				for (let prev = a, cur = b; nodeOf[cur] < 0;) { vis[cur] = 1; const nx = nbr(cur).find((q) => q !== prev); p.push(nx); prev = cur; cur = nx; }
				return p;
			};
			for (const i of pxs) {
				if (nodeOf[i] < 0) continue;
				for (const q of nbr(i)) {
					if (nodeOf[q] >= 0) { // două noduri vecine: o muchie de doi pixeli (nu în interiorul aceleiași îmbinări)
						const key = Math.min(i, q) * N + Math.max(i, q);
						if (nodeOf[q] !== nodeOf[i] && !seen.has(key)) { seen.add(key); mkEdge([i, q], nodeOf[i], nodeOf[q]); }
						continue;
					}
					if (vis[q]) continue;
					const p = walk(i, q);
					mkEdge(p, nodeOf[i], nodeOf[p[p.length - 1]]);
				}
			}
			for (const i of pxs) { // lanțuri închise fără niciun nod: o buclă
				if (nodeOf[i] >= 0 || vis[i]) continue;
				nodeOf[i] = mkNode('loop', [i]);
				const p = walk(i, nbr(i)[0]);
				mkEdge(p, nodeOf[i], nodeOf[i]);
			}
		}
		const incidence = () => {
			const A = nodes.map(() => []);
			edges.forEach((e, k) => { if (e.alive) { A[e.a].push(k); A[e.b].push(k); } });
			return A;
		};
		const endAt = (e, id) => (e.a === id ? e.p[0] : e.p[e.p.length - 1]);

		// 3. mustățile: ramura cu capăt liber care nu iese din pata îmbinării se topește în îmbinare
		for (let changed = true; changed;) {
			changed = false;
			const A = incidence();
			nodes.forEach((J, id) => {
				if (!J.alive || J.kind !== 'junction' || A[id].length < 3) return;
				const spurs = A[id].filter((k) => {
					const e = edges[k]; if (e.a === e.b) return false;
					const o = e.a === id ? e.b : e.a; if (nodes[o].kind !== 'end' || A[o].length !== 1) return false;
					const j = endAt(e, id), E = endAt(e, o);
					return dist(E, j) + dt[E] <= dt[j] + PX;
				});
				if (!spurs.length || spurs.length === A[id].length) return; // o stea doar din mustăți rămâne cum e
				for (const k of spurs) {
					const e = edges[k], o = e.a === id ? e.b : e.a;
					e.alive = false; nodes[o].alive = false;
					for (const i of e.p) if (J.px.indexOf(i) < 0) J.px.push(i);
				}
				changed = true;
			});
		}

		// 4. punțile: două îmbinări legate de o ramură care stă în pata lor (reuniunea discurilor înscrise ale pixelilor
		//    lor) sunt o singură îmbinare
		for (let changed = true; changed;) {
			changed = false;
			for (const e of edges) {
				if (!e.alive || e.a === e.b || nodes[e.a].kind !== 'junction' || nodes[e.b].kind !== 'junction') continue;
				const A = nodes[e.a], B = nodes[e.b], gone = e.b, inDisc = (i, px) => px.some((q) => dist(i, q) <= dt[q]);
				if (!e.p.every((i) => inDisc(i, A.px) || inDisc(i, B.px))) continue;
				e.alive = false; B.alive = false;
				for (const i of e.p.concat(B.px)) if (A.px.indexOf(i) < 0) A.px.push(i);
				for (const f of edges) if (f.alive) { if (f.a === gone) f.a = e.a; if (f.b === gone) f.b = e.a; }
				changed = true;
			}
		}

		// 5. îmbinările rămase cu două ramuri (după mustăți) nu mai sunt noduri: ramurile se leagă prin pata lor
		const linkIn = (px, s, t) => { // drumul (fără capete) de la s la t prin pixelii nodului
			if (s === t || adj(s, t)) return [];
			const set = new Set(px), prev = new Map([[s, -1]]), q = [s];
			for (let h = 0; h < q.length && !prev.has(t); h++) for (const d of NB) { const b = q[h] + d; if (set.has(b) && !prev.has(b)) { prev.set(b, q[h]); q.push(b); } }
			if (!prev.has(t)) return [];
			const out = []; for (let c = prev.get(t); c !== s; c = prev.get(c)) out.push(c);
			return out.reverse();
		};
		for (let changed = true; changed;) {
			changed = false;
			const A = incidence();
			for (let id = 0; id < nodes.length && !changed; id++) {
				const J = nodes[id]; if (!J.alive || J.kind !== 'junction') continue;
				const d = A[id].length;
				if (d === 0) J.kind = 'dot';
				else if (d === 1) J.kind = 'end';
				else if (d === 2 && A[id][0] === A[id][1]) J.kind = 'loop';
				else if (d === 2) {
					const e1 = edges[A[id][0]], e2 = edges[A[id][1]];
					const p1 = e1.b === id ? e1.p : e1.p.slice().reverse(), p2 = e2.a === id ? e2.p : e2.p.slice().reverse();
					const c1 = p1[p1.length - 1], c2 = p2[0], mid = linkIn(J.px, c1, c2);
					const p = p1.concat(mid, c1 === c2 ? p2.slice(1) : p2), on = new Set(p);
					const extra = e1.extra.concat(e2.extra, J.px.filter((i) => !on.has(i)));
					e1.alive = false; e2.alive = false; J.alive = false;
					mkEdge(p, e1.b === id ? e1.a : e1.b, e2.a === id ? e2.b : e2.a, extra);
					changed = true;
				}
			}
		}

		// 6. colțurile: ce primitivă (din res.lines) revendică fiecare pixel al ramurilor
		const want = new Uint8Array(N);
		for (const e of edges) if (e.alive) for (const i of e.p) want[i] = 1;
		const bestL = new Int32Array(N).fill(-1), bestD = new Float32Array(N).fill(Infinity), claims = new Map();
		lines.forEach((L, li) => {
			const p = L.points, r = U(L.thickness) / 2 + PX;
			const seg = (ax, ay, bx, by) => {
				const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r)), x1 = Math.min(W - 3, Math.ceil(Math.max(ax, bx) + r));
				const y0 = Math.max(0, Math.floor(Math.min(ay, by) - r)), y1 = Math.min(H - 3, Math.ceil(Math.max(ay, by) + r));
				for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
					const i = (y + 1) * W + x + 1; if (!want[i]) continue;
					const d = distToSeg(x, y, ax, ay, bx, by); if (d > r) continue;
					if (!claims.has(i)) claims.set(i, new Set());
					claims.get(i).add(li);
					if (d < bestD[i]) { bestD[i] = d; bestL[i] = li; }
				}
			};
			for (let k = 1; k < p.length; k++) if (!(L.gapFlags && L.gapFlags[k])) seg(p[k - 1][0], p[k - 1][1], p[k][0], p[k][1]);
			if (L.closed && p.length > 2) seg(p[p.length - 1][0], p[p.length - 1][1], p[0][0], p[0][1]);
		});
		const claimedBy = (i, li) => claims.has(i) && claims.get(i).has(li);
		for (let k = 0, nE = edges.length; k < nE; k++) {
			const e = edges[k]; if (!e.alive) continue;
			const p = e.p, n = p.length, inJ = (j, end) => nodes[end].kind === 'junction' && dist(p[j], end === e.a ? p[0] : p[n - 1]) <= dt[end === e.a ? p[0] : p[n - 1]];
			const runs = [];
			for (let j = 0; j < n; j++) {
				const l = bestL[p[j]]; if (l < 0 || inJ(j, e.a) || inJ(j, e.b)) continue;
				if (runs.length && runs[runs.length - 1].l === l) runs[runs.length - 1].k1 = j;
				else runs.push({ l, k0: j, k1: j });
			}
			// granița A|B e colț numai dacă ramura ajunge, de partea lui A, undeva unde B nu revendică și, de partea lui B,
			// undeva unde A nu revendică (într-o suprapunere ambele revendică tot: pâlpâirea dintre ele nu e colț)
			const cuts = [];
			for (let r = 1; r < runs.length; r++) {
				const R = runs[r - 1], S = runs[r];
				let ownR = false, ownS = false;
				for (let j = 0; j <= R.k1 && !ownR; j++) if (!claimedBy(p[j], S.l)) ownR = true;
				for (let j = S.k0; j < n && !ownS; j++) if (!claimedBy(p[j], R.l)) ownS = true;
				if (!ownR || !ownS) continue;
				const at = Math.round((R.k1 + S.k0) / 2);
				if (at <= 0 || at >= n - 1 || (cuts.length && cuts[cuts.length - 1].at === at)) continue;
				const id = mkNode('corner', [p[at]]); nodes[id].lineIds = [R.l, S.l];
				cuts.push({ at, id });
			}
			if (cuts.length) splitEdge(k, cuts);
		}

		// 7. cui aparține fiecare pixel de cerneală subțire: celui mai apropiat pixel de schelet (pe cerneală); bucățile
		//    fără schelet (un punct, un pătrățel șters de subțiere) devin un nod izolat
		const own = new Int32Array(N).fill(-1), q = [];
		if (sk) for (let i = 0; i < N; i++) if (sk[i]) { own[i] = i; q.push(i); }
		for (let h = 0; h < q.length; h++) for (const d of NB) { const b = q[h] + d; if (own[b] < 0 && rest(b)) { own[b] = own[q[h]]; q.push(b); } }
		for (let i = 0; i < N; i++) {
			if (own[i] >= 0 || !rest(i)) continue;
			const comp = [i]; own[i] = i;
			for (let h = 0; h < comp.length; h++) for (const d of NB) { const b = comp[h] + d; if (own[b] < 0 && rest(b)) { own[b] = i; comp.push(b); } }
			let c = i; for (const j of comp) if (dt[j] > dt[c]) c = j;
			for (const j of comp) own[j] = c;
			mkNode('dot', [c]);
		}
		// pixelii de schelet care nu țin de nicio ramură și nu ating niciuna (o bucățică de sine stătătoare): un nod izolat
		if (sk) {
			const on = new Uint8Array(N), seenL = new Uint8Array(N);
			for (const e of edges) if (e.alive) for (const i of e.p.concat(e.extra)) on[i] = 1;
			for (const v of nodes) if (v.alive) for (const i of v.px) on[i] = 1;
			for (let i = 0; i < N; i++) {
				if (!sk[i] || on[i] || seenL[i]) continue;
				const g = [i]; let touches = false;
				seenL[i] = 1;
				for (let h = 0; h < g.length; h++) for (const d of NB) { const b = g[h] + d; if (!sk[b]) continue; if (on[b]) touches = true; else if (!seenL[b]) { seenL[b] = 1; g.push(b); } }
				if (!touches) mkNode('dot', g);
			}
		}
		const elAt = new Int32Array(N); // muchia k → k + 1, nodul id → −(id + 1)
		const buildEl = () => {
			elAt.fill(0);
			edges.forEach((e, k) => { if (!e.alive) return; for (let j = 1; j < e.p.length - 1; j++) elAt[e.p[j]] = k + 1; for (const i of e.extra) elAt[i] = k + 1; });
			nodes.forEach((v, id) => { if (v.alive) for (const i of v.px) elAt[i] = -(id + 1); });
			let left = []; // pixelii de schelet rămași în afara ramurilor (colțul unei trepte): elementul unui vecin
			if (sk) for (let i = 0; i < N; i++) if (sk[i] && !elAt[i]) left.push(i);
			while (left.length) {
				const next = left.filter((i) => { for (const d of NB) if (elAt[i + d] && sk[i + d]) { elAt[i] = elAt[i + d]; return false; } return true; });
				if (next.length === left.length) break;
				left = next;
			}
		};
		buildEl();

		// 8. atașările la mase: cerneala subțire care atinge o masă își dă pixelul de schelet; pe muchie, contactul devine
		//    capătul ei (dacă e în discul capătului) sau un nod nou de atașare
		const cutsOf = new Map();
		masses.forEach((M, mi) => {
			const seen = new Set(), hits = new Map();
			for (const a of M.px) for (const d of NB) {
				const c = a + d; if (!rest(c) || seen.has(c)) continue;
				seen.add(c);
				const s = own[c], el = elAt[s];
				if (el < 0) { nodes[-el - 1].masses.add(mi); continue; }
				if (!el) continue;
				const k = el - 1, p = edges[k].p;
				let j = p.indexOf(s);
				if (j < 0) { let bd = Infinity; p.forEach((t, jj) => { const dd = dist(s, t); if (dd < bd) { bd = dd; j = jj; } }); }
				if (!hits.has(k)) hits.set(k, new Map());
				hits.get(k).set(j, (hits.get(k).get(j) || 0) + 1);
			}
			for (const [k, hj] of [...hits].sort((u, v) => u[0] - v[0])) {
				const e = edges[k], p = e.p, n = p.length, ks = [...hj.keys()].sort((u, v) => u - v), groups = [];
				for (const j of ks) { const g = groups[groups.length - 1]; if (g && j - g[g.length - 1] <= 1 + dt[p[g[g.length - 1]]]) g.push(j); else groups.push([j]); }
				for (const g of groups) {
					const n0 = g.some((j) => dist(p[j], p[0]) <= dt[p[0]] + PX), n1 = g.some((j) => dist(p[j], p[n - 1]) <= dt[p[n - 1]] + PX);
					if (n0) nodes[e.a].masses.add(mi);
					if (n1) nodes[e.b].masses.add(mi);
					if (n0 || n1) continue;
					let at = g[0]; for (const j of g) if (hj.get(j) > hj.get(at)) at = j;
					if (!cutsOf.has(k)) cutsOf.set(k, []);
					const cs = cutsOf.get(k);
					const old = cs.find((c) => c.at === at);
					if (old) { nodes[old.id].masses.add(mi); continue; }
					const id = mkNode('attach', [p[at]]); nodes[id].masses.add(mi);
					cs.push({ at, id });
				}
			}
		});
		for (const [k, cs] of [...cutsOf].sort((u, v) => u[0] - v[0])) splitEdge(k, cs);
		nodes.forEach((v) => { if (v.alive && v.kind === 'end' && v.masses.size) v.kind = 'attach'; });
		buildEl();
		const inc = incidence();

		// pixelii unei regiuni ca șiruri pe rânduri: [y, x0, x1]
		const runsOf = (px) => {
			const rows = new Map(), runs = [];
			for (const a of px) { const y = toY(a), r = rows.get(y); if (!r) rows.set(y, [toX(a)]); else r.push(toX(a)); }
			for (const y of [...rows.keys()].sort((u, v) => u - v)) {
				const xs = rows.get(y).sort((u, v) => u - v);
				let x0 = xs[0];
				for (let j = 1; j <= xs.length; j++) if (j === xs.length || xs[j] !== xs[j - 1] + 1) { runs.push([y, x0, xs[j - 1]]); x0 = xs[j]; }
			}
			return runs;
		};
		// 9. fețele: hârtia 4-conexă închisă (componenta care atinge chenarul e hârtia de afară)
		const fid = new Int32Array(N).fill(-1), faces = [];
		for (let i = 0, comp = 0; i < N; i++) {
			if (ink[i] || fid[i] >= 0) continue;
			const px = [i]; fid[i] = comp;
			for (let h = 0; h < px.length; h++) {
				const a = px[h], x = a % W;
				for (const b of [x > 0 ? a - 1 : -1, x < W - 1 ? a + 1 : -1, a - W, a + W]) if (b >= 0 && b < N && !ink[b] && fid[b] < 0) { fid[b] = comp; px.push(b); }
			}
			if (comp++ === 0) continue;
			const E = new Set(), Ms = new Set();
			let sx = 0, sy = 0;
			for (const a of px) {
				sx += toX(a); sy += toY(a);
				for (const d of NB) {
					const c = a + d; if (!ink[c]) continue;
					if (core && core[c]) { Ms.add(massOf[c]); continue; }
					const el = elAt[own[c]];
					if (el > 0) E.add(el - 1); else if (el < 0) for (const k of inc[-el - 1]) E.add(k);
				}
			}
			faces.push({ x: sx / px.length, y: sy / px.length, area: px.length, runs: runsOf(px), E: [...E].sort((u, v) => u - v), Ms: [...Ms].sort((u, v) => u - v) });
		}
		// gaura unei mase: hârtia închisă de masă împreună cu coardele ei PROPRII — muchii cu ambele capete pe masă care nu
		// sunt bucata unei trăsături ce trece mai departe (aceeași primitivă revendică în primul rând și o muchie vecină ori
		// atașată masei). O linie care atinge capul în două locuri închide cu el un buzunar, nu o gaură a lui; o linie care
		// taie gaura unui inel nu o împarte în două.
		const lineIdsOf = (e) => {
			const cnt = new Map();
			for (const i of e.p) if (bestL[i] >= 0) cnt.set(bestL[i], (cnt.get(bestL[i]) || 0) + 1);
			return [...cnt].sort((u, v) => v[1] - u[1] || u[0] - v[0]).map(([l]) => l);
		};
		const lid = new Map(); edges.forEach((e, k) => { if (e.alive) lid.set(k, lineIdsOf(e)); });
		const elPix = new Map();
		for (let i = 0; i < N; i++) if (rest(i)) { const el = elAt[own[i]]; if (el) { if (!elPix.has(el)) elPix.set(el, []); elPix.get(el).push(i); } }
		masses.forEach((M, mi) => {
			const on = (id) => nodes[id].masses.has(mi), att = [];
			edges.forEach((e, k) => { if (e.alive && (on(e.a) || on(e.b))) att.push(k); });
			const wall = M.px.slice();
			for (const k of att) {
				const e = edges[k], l = lid.get(k)[0];
				if (!on(e.a) || !on(e.b)) continue;
				if (l !== undefined && att.concat(inc[e.a], inc[e.b]).some((f) => f !== k && lid.get(f)[0] === l)) continue;
				for (const el of [k + 1, -(e.a + 1), -(e.b + 1)]) for (const i of elPix.get(el) || []) wall.push(i);
			}
			let x0 = W, y0 = H, x1 = 0, y1 = 0;
			for (const i of wall) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
			x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(W - 1, x1 + 1); y1 = Math.min(H - 1, y1 + 1);
			const bw = x1 - x0 + 1, bh = y1 - y0 + 1, st = new Uint8Array(bw * bh), q = []; // 1 perete, 2 hârtie de afară, 3 gaură
			for (const i of wall) st[(((i / W) | 0) - y0) * bw + (i % W) - x0] = 1;
			const go = (c, v) => { if (!st[c]) { st[c] = v; q.push(c); } };
			for (let x = 0; x < bw; x++) { go(x, 2); go((bh - 1) * bw + x, 2); }
			for (let y = 0; y < bh; y++) { go(y * bw, 2); go(y * bw + bw - 1, 2); }
			const fill = () => {
				for (let h = 0; h < q.length; h++) {
					const c = q[h], x = c % bw, v = st[c];
					if (x > 0) go(c - 1, v); if (x < bw - 1) go(c + 1, v); if (c >= bw) go(c - bw, v); if (c + bw < bw * bh) go(c + bw, v);
				}
				q.length = 0;
			};
			fill();
			const fs = new Set();
			let holes = 0;
			for (let c = 0; c < bw * bh; c++) { // componentele închise care au și hârtie (nu doar cerneala altor trăsături)
				if (st[c]) continue;
				const comp = [c];
				st[c] = 3;
				for (let h = 0; h < comp.length; h++) {
					const d = comp[h], x = d % bw;
					for (const b of [x > 0 ? d - 1 : -1, x < bw - 1 ? d + 1 : -1, d >= bw ? d - bw : -1, d + bw < bw * bh ? d + bw : -1]) if (b >= 0 && !st[b]) { st[b] = 3; comp.push(b); }
				}
				let paper = false;
				for (const d of comp) { const i = (y0 + ((d / bw) | 0)) * W + x0 + (d % bw); if (!ink[i]) { paper = true; if (fid[i] > 0) fs.add(fid[i] - 1); } }
				if (paper) holes++;
			}
			M.holes = holes; M.faces = [...fs].sort((u, v) => u - v);
		});
		// 10. ieșirea: id-uri compacte; primitivele care revendică fiecare muchie (cea mai revendicată întâi); `through`
		const nodeId = new Map(), edgeId = new Map();
		nodes.forEach((v, id) => { if (v.alive) nodeId.set(id, nodeId.size); });
		edges.forEach((e, k) => { if (e.alive) edgeId.set(k, edgeId.size); });
		const pairs = (ks) => { // muchiile (distincte) revendicate în primul rând de aceeași primitivă, câte două
			const by = new Map();
			for (const k of new Set(ks)) { const l = lid.get(k)[0]; if (l === undefined) continue; if (!by.has(l)) by.set(l, []); by.get(l).push(k); }
			return [...by.values()].filter((g) => g.length === 2).map((g) => g.map((k) => edgeId.get(k)).sort((u, v) => u - v));
		};
		const pos = (px) => {
			let sx = 0, sy = 0; for (const i of px) { sx += toX(i); sy += toY(i); }
			sx /= px.length; sy /= px.length;
			let c = px[0], bd = Infinity; for (const i of px) { const dd = (toX(i) - sx) ** 2 + (toY(i) - sy) ** 2; if (dd < bd) { bd = dd; c = i; } }
			return c;
		};
		// punctele muchiilor: centrul cernelii pe normala locală — mijlocul porțiunii continue cu cel puțin jumătate de
		// cerneală (pragul măștii), deci tot pe cerneală; pixelul de schelet e doar o eșantionare a ei
		const { inkAt } = model, ref = new Map();
		const centerOn = (p, j) => {
			const i = p[j], x = toX(i), y = toY(i), a = p[Math.max(0, j - 2)], b = p[Math.min(p.length - 1, j + 2)];
			let ux = toX(b) - toX(a), uy = toY(b) - toY(a);
			const l = Math.hypot(ux, uy);
			if (l < 1e-9) return [x, y];
			ux /= l; uy /= l;
			const nx = -uy, ny = ux, smax = dt[i] + PX, st = PX / 4;
			const side = (sg) => {
				let prev = inkAt(x, y), s = 0;
				for (; s + st <= smax; s += st) {
					const v = inkAt(x + sg * (s + st) * nx, y + sg * (s + st) * ny);
					if (v < 0.5) return s + st * (prev - 0.5) / Math.max(1e-9, prev - v);
					prev = v;
				}
				return s;
			};
			const c = (side(1) - side(-1)) / 2;
			return [x + c * nx, y + c * ny];
		};
		const outEdges = [];
		edges.forEach((e, k) => {
			if (!e.alive) return;
			const points = e.p.map((i, j) => { const q = centerOn(e.p, j); if (!ref.has(i)) ref.set(i, q); return q; });
			let len = 0; for (let j = 1; j < points.length; j++) len += Math.hypot(points[j][0] - points[j - 1][0], points[j][1] - points[j - 1][1]);
			outEdges.push({ id: edgeId.get(k), a: nodeId.get(e.a), b: nodeId.get(e.b), points, widths: e.p.map((i) => Math.max(PX, 2 * dt[i] - PX)), length: len, lineIds: lid.get(k).map((l) => l + 1) });
		});
		const outNodes = [];
		nodes.forEach((v, id) => {
			if (!v.alive) return;
			const c = pos(v.px), [x, y] = ref.get(c) || [toX(c), toY(c)];
			const o = { id: nodeId.get(id), kind: v.kind, x, y, pixels: v.px.map((i) => [toX(i), toY(i)]), degree: inc[id].length, width: Math.max(PX, 2 * dt[c] - PX), through: inc[id].length >= 3 ? pairs(inc[id].filter((k, j, s) => s.indexOf(k) === j && edges[k].a !== edges[k].b)) : [], masses: [...v.masses].sort((u, w) => u - w) };
			if (v.lineIds) o.lineIds = v.lineIds.map((l) => l + 1);
			outNodes.push(o);
		});
		const outMasses = masses.map((M, mi) => {
			let sx = 0, sy = 0; for (const i of M.px) { sx += toX(i); sy += toY(i); }
			const ns = [], ks = [];
			nodes.forEach((v, id) => { if (v.alive && v.masses.has(mi)) { ns.push(nodeId.get(id)); for (const k of inc[id]) ks.push(k); } });
			return { id: mi, x: sx / M.px.length, y: sy / M.px.length, area: M.px.length, runs: runsOf(M.px), nodes: ns, holes: M.holes, faces: M.faces, through: pairs(ks.filter((k) => edges[k].a !== edges[k].b)) };
		});
		const outFaces = faces.map((F, fi) => ({ id: fi, x: F.x, y: F.y, area: F.area, runs: F.runs, boundary: { edges: F.E.map((k) => edgeId.get(k)), masses: F.Ms } }));
		// golurile primitivelor (hârtie sau cerneala altcuiva): `ink` = cât din gol stă pe cerneală
		const gaps = [];
		lines.forEach((L, li) => {
			if (!L.gapFlags) return;
			for (let k = 1; k < L.points.length; k++) {
				if (!L.gapFlags[k]) continue;
				const [ax, ay] = L.points[k - 1], [bx, by] = L.points[k], n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / PX) + 1);
				let on = 0;
				for (let j = 0; j < n; j++) { const x = Math.round(ax + (bx - ax) * j / (n - 1)), y = Math.round(ay + (by - ay) * j / (n - 1)); if (x >= 0 && y >= 0 && x < W - 2 && y < H - 2 && ink[(y + 1) * W + x + 1]) on++; }
				gaps.push({ line: li + 1, k, a: [ax, ay], b: [bx, by], ink: on / n });
			}
		});
		return { nodes: outNodes, edges: outEdges, masses: outMasses, faces: outFaces, gaps };
	}

	// coordonatele grafului: aceeași transformare ca liniile — P puncte, S mărimi fără direcție, A arii; R (la rotunjire)
	// se aplică și lungimilor și fracțiilor; fără R, lungimea muchiei se măsoară din nou pe punctele transformate
	function mapGraph(g, P, S, A, R) {
		for (const v of g.nodes) { [v.x, v.y] = P([v.x, v.y]); v.pixels = v.pixels.map(P); v.width = S(v.width); }
		for (const e of g.edges) {
			e.points = e.points.map(P); e.widths = e.widths.map(S);
			let len = 0; for (let j = 1; j < e.points.length; j++) len += Math.hypot(e.points[j][0] - e.points[j - 1][0], e.points[j][1] - e.points[j - 1][1]);
			e.length = R ? R(e.length) : len;
		}
		const runs = (rs) => rs.map(([y, x0, x1]) => [P([x0, y])[1], P([x0, y])[0], P([x1, y])[0]]);
		for (const M of g.masses) { [M.x, M.y] = P([M.x, M.y]); M.area = A(M.area); M.runs = runs(M.runs); }
		for (const F of g.faces) { [F.x, F.y] = P([F.x, F.y]); F.area = A(F.area); F.runs = runs(F.runs); }
		for (const G of g.gaps) { G.a = P(G.a); G.b = P(G.b); if (R) G.ink = R(G.ink); }
		return g;
	}

	// ------------------------------------------------------------------
	// 14. „DE CE NU E LINIE AICI?” — explicația pentru un punct ales de utilizator
	//     Se folosește ce s-a ținut minte la ultima rulare: punctele de creastă (și de ce au fost aruncate),
	//     bucățile urmărite și aruncate (cu motivul), ramurile scheletului, petele și liniile găsite.
	// ------------------------------------------------------------------
	const KILL_TXT = {
		1: ['Pe imaginea brută nu e profil de cerneală', 'Punctele de linie găsite aici (pe imaginea netezită) nu au, pe imaginea brută, o „vale” de cerneală pe normală.'],
		2: ['Ceață la scară mare', 'La scară mare cerneala de aici pare o linie, dar pe imaginea brută nu e cerneală în centrul ei: e spațiul dintre două trăsături apropiate.'],
		3: ['Contrast prea mic', ''],
		4: ['Centrul cernelii e în altă parte', 'Centrul cernelii măsurat pe imaginea brută e prea departe de locul unde părea linia (o trăsătură vecină mai închisă trage punctul).'],
		5: ['Prea subțire pentru scara la care a fost văzută', 'Cerneala e mult mai subțire decât scara la care a apărut punctul: e o urmă a unei trăsături vecine, nu o linie.'],
		6: ['Punct izolat slab', 'Aici e doar o pată mică și slabă, nu un punct de linie.'],
		7: ['Dublura unei linii mai groase', 'Punctele de aici stau în corpul unei linii mai groase care trece pe aici și au fost scoase ca dubluri.'],
		8: ['Mai multe linii lipite, nu una groasă', 'La scară mare, aici pare o singură linie groasă, dar pe imaginea brută are goluri albe pe dinăuntru: sunt mai multe linii paralele apropiate (de exemplu grinzile unui grup de note).'],
	};
	function explainAt(ctx, X, Y) {
		const { gray, w, h, f, o, det, res, model } = ctx;
		const fx = ctx.fx || f, fy = ctx.fy || f;
		const toWx = (v) => (v + 0.5) / fx - 0.5, toWy = (v) => (v + 0.5) / fy - 0.5;
		const r1 = (v) => (Math.round(v * 10) / 10).toString(), pc = (v) => Math.round(v * 100) + '%';
		const out = { x: X, y: Y, kind: '', title: '', facts: [], hint: '', mark: null };
		const dPoly = (pts, x, y) => { let b = Infinity; for (let k = 1; k < pts.length; k++) b = Math.min(b, distToSeg(x, y, pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1])); return pts.length === 1 ? Math.hypot(x - pts[0][0], y - pts[0][1]) : b; };
		// 1. o linie găsită trece chiar pe aici
		let bestL = null, bd = Infinity;
		for (const L of res.lines) { const d = dPoly(L.points, X, Y); if (d < bd) { bd = d; bestL = L; } }
		if (bestL && bd <= Math.max(1.2, bestL.thickness / 2 + 0.8)) {
			const L = bestL;
			out.kind = 'linie'; out.lineId = L.id;
			out.title = `Aici e linia #${L.id}`;
			out.facts.push(`${L.type === 'straight' ? 'Dreaptă' : 'Curbă'} de ${r1(L.length)} px, groasă de ${r1(L.thickness)} px${L.type === 'straight' ? `, la ${r1(L.angle)}°` : ''}.`);
			if (L.skeleton) out.facts.push('A găsit-o scheletul (trăsătură lipită de altele: literă, cheie).');
			else if (L.hidden) out.facts.push('A găsit-o a doua trecere (era ascunsă sub linii subțiri).');
			return out;
		}
		// 3. e cerneală aici? (se ia cel mai închis punct din jur: degetul nu nimerește exact)
		const svAt = (x, y) => { const v = bilinear(gray, w, h, x, y); return model && !model.dark ? 1 - v : v; };
		let paper = null, inkAt = model && model.inkAt;
		if (!inkAt) { // fără model (fotografie): hârtia = percentila 90 în jur
			const xs = [];
			for (let yy = -10; yy <= 10; yy += 2) for (let xx = -10; xx <= 10; xx += 2) xs.push(svAt(toWx(X) + xx, toWy(Y) + yy));
			paper = percentile(xs, 0.9); const lo = percentile(xs, 0.02);
			inkAt = (x, y) => (paper - lo < 0.05 ? 0 : clamp((paper - svAt(x, y)) / (paper - lo), 0, 1));
		}
		let x = toWx(X), y = toWy(Y), best = inkAt(x, y);
		for (let dy = -1.5; dy <= 1.5; dy += 0.5) for (let dx = -1.5; dx <= 1.5; dx += 0.5) { const v = inkAt(toWx(X) + dx, toWy(Y) + dy); if (v > best + 1e-6) { best = v; x = toWx(X) + dx; y = toWy(Y) + dy; } }
		const P0 = model ? model.Pat(x, y) : paper, Q0 = model ? model.Q : null;
		const nearEnd = () => { // cel mai apropiat capăt de linie (o linie care „nu continuă”)
			let bl = null, be = Infinity;
			for (const L of res.lines) for (const q of [L.points[0], L.points[L.points.length - 1]]) { const d = Math.hypot(q[0] - X, q[1] - Y); if (d < be) { be = d; bl = L; } }
			if (bl && be <= 8) out.facts.push(`Cea mai apropiată linie, #${bl.id}, se termină la ${r1(be)} px de aici.`);
		};
		if (best < 0.25) {
			out.kind = 'hartie'; out.title = 'Aici e hârtie, nu cerneală';
			out.facts.push(`Cel mai închis punct din jur are doar ${pc(best)} din contrastul cernelii de pe pagină.`);
			if (P0 !== null && Q0 !== null) out.facts.push(`Hârtia aici: ${r1(P0 * 255)}/255 · cerneala tipică: ${r1(Q0 * 255)}/255.`);
			nearEnd();
			return out;
		}
		// 4. forma cernelii din jur: direcție, alungire, grosime
		const R = 4;
		let A = 0, mx = 0, my = 0;
		const smp = [];
		for (let dy = -R; dy <= R; dy += 0.5) for (let dx = -R; dx <= R; dx += 0.5) {
			if (dx * dx + dy * dy > R * R) continue;
			const v = inkAt(x + dx, y + dy); if (v <= 0.1) continue;
			smp.push(dx, dy, v); A += v; mx += v * dx; my += v * dy;
		}
		mx /= A; my /= A;
		let sxx = 0, syy = 0, sxy = 0;
		for (let k = 0; k < smp.length; k += 3) { const a = smp[k] - mx, b = smp[k + 1] - my, v = smp[k + 2]; sxx += v * a * a; syy += v * b * b; sxy += v * a * b; }
		const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), qq = Math.sqrt(Math.max(0, (sxx - syy) ** 2 / 4 + sxy * sxy));
		const l1 = (sxx + syy) / 2 + qq, l2 = Math.max(1e-6, (sxx + syy) / 2 - qq), elong = Math.sqrt(l1 / l2);
		const ux = Math.cos(th), uy = Math.sin(th);
		let wid = inkAt(x, y) * 0.25;
		for (const sg of [1, -1]) for (let t = 0.25; t <= 12; t += 0.25) { const v = inkAt(x - sg * uy * t, y + sg * ux * t); if (v < 0.2) break; wid += v * 0.25; }
		const ang = ((Math.atan2(-uy, ux) / DEG) % 180 + 180) % 180;
		const geo = `Cerneală: ${pc(best)} din contrastul paginii · groasă de ~${r1(wid * f)} px${elong >= 1.6 ? ` · direcție ~${Math.round(ang)}°` : ' · fără o direcție clară (la fel de lată în toate părțile)'}.`;
		// 5. bucăți urmărite și aruncate, aproape
		const near = (list) => {
			let bb = null, dd = Infinity;
			for (const r of list || []) { const d = dPoly(r.pts, x, y); if (d < dd) { dd = d; bb = r; } }
			return bb && dd <= Math.max(2, (bb.thick || 1) / 2 + 1.5) ? bb : null;
		};
		const rj = near(ctx.rejected), sk = near(ctx.skRejected);
		const markOf = (r) => r.pts.map(([px, py]) => [(px + 0.5) * fx - 0.5, (py + 0.5) * fy - 0.5]);
		if (rj || sk) {
			const r = rj || sk, L = r1((r.len || 0) * f), T = r1((r.thick || 0) * f), minL = minLen(o, r.thick || 0) * f;
			out.kind = 'aruncata'; out.mark = markOf(r);
			const txt = {
				scurta: ['Bucată prea scurtă', `Am urmărit aici o bucată de ${L} px, dar lungimea minimă e ${r1(minL)} px.`, `Lungimea minimă e ${o.minAspect} × grosimea (cel puțin 6σ0 = ${r1(6 * sigma0(o) * f)} px, rezoluția detectorului): o poți scădea din „Lungime minimă (× grosimea)” în Setări.`],
				ceata: ['Punte de ceață, nu linie', `Bucata e făcută din puncte văzute la scară mare (~${r1((r.scale || 0) * f)} px), dar cerneala de sub ea e subțire (${T} px): seamănă cu o punte între două pete apropiate.`, ''],
				nevazuta: ['Nu se vede ca linie', `Doar ${pc(r.vis || 0)} din lungimea ei are hârtie albă de ambele părți (trebuie cel puțin 30%): trece prin interiorul unei pete sau printre alte trăsături.`, ''],
				pata: ['Prea groasă față de cât e de lungă', `${L} px lungime la ${T} px grosime. O linie trebuie să fie de cel puțin ${r1(r.need || 1.5)}× mai lungă decât groasă; altfel e o pată.`, ''],
				zigzag: ['Pată, nu bară', 'Bucată scurtă și groasă în care direcțiile locale sar în toate părțile: e o pată, nu o bară.', ''],
				dublura: ['Dublură', `Bucata (${L} px) stă în întregime pe o linie mai lungă găsită deja.`, ''],
				sk_scurta: ['Scheletul: ramură prea scurtă', `Ramura scheletului de aici are ${L} px la ${T} px grosime: prea scurtă sau prea groasă ca să fie linie.`, `Lungimea minimă e ${o.minAspect} × grosimea (cel puțin 6σ0 = ${r1(6 * sigma0(o) * f)} px, rezoluția detectorului): o poți scădea din „Lungime minimă (× grosimea)” în Setări.`],
			}[r.code] || ['Bucată aruncată', '', ''];
			out.title = txt[0]; if (txt[1]) out.facts.push(txt[1]); out.hint = txt[2];
			out.facts.push(geo);
			return out;
		}
		// 6. punctele de creastă de aici
		const P = det && det.P, used = ctx.usedPts;
		const rr = Math.max(1.5, wid / 2 + 1);
		let nAll = 0, nAlive = 0, nUsed = 0, bestS = 0, bestSeed = 0, cMax = 0;
		const why = {};
		if (P) for (let i = 0; i < P.n; i++) {
			const dx = P.x[i] - x, dy = P.y[i] - y; if (dx > rr || dx < -rr || dy > rr || dy < -rr || dx * dx + dy * dy > rr * rr) continue;
			nAll++;
			if (isAlive(P, det.G, i)) {
				nAlive++; if (used && used[i]) nUsed++;
				// pragul de pornire al FIECĂRUI punct crește cu zgomotul de la scara lui
				const seedI = Math.max(o.thrHigh, o.noiseHigh * P.nz[i]);
				if (!bestSeed || P.S[i] / seedI > bestS / bestSeed) { bestS = P.S[i]; bestSeed = seedI; }
			}
			else if (P.why[i]) { why[P.why[i]] = (why[P.why[i]] || 0) + 1; if (P.why[i] === 3 && P.c[i] > cMax) cMax = P.c[i]; }
		}
		out.facts.push(geo);
		if (!nAll) {
			out.kind = 'nimic';
			out.title = elong < 1.6 ? 'Cerneală fără direcție: o pată, nu o linie' : 'Nicio linie nu a fost văzută aici';
			out.facts.push(elong < 1.6
				? 'Detectorul caută „văi” de cerneală alungite (Hessiana, mai multe scări); aici cerneala e rotundă, deci nu dă puncte de linie.'
				: `Nu a apărut niciun punct de linie: trăsătura e fie prea groasă (peste grosimea maximă de ${r1(o.maxWidth * f)} px), fie prea scurtă ca să dea un răspuns de linie.`);
			if (elong >= 1.6 && wid * f > o.maxWidth * f * 0.8) out.hint = 'Mărește „Grosime maximă” în Setări.';
			nearEnd();
			return out;
		}
		if (nAlive) {
			out.kind = 'puncte';
			if (nUsed) {
				out.title = 'Punctele de aici au fost legate de o linie vecină';
				out.facts.push(`${nAlive} puncte de linie bune aici, ${nUsed} folosite într-un traseu. Traseul a devenit o linie care trece pe lângă punctul ăsta (de exemplu se oprește înaintea unui vârf gros sau e tăiată la un colț), iar bucata de aici n-a mai ieșit separat.`);
			} else {
				out.title = 'Puncte bune, dar nicio linie nu a pornit de aici';
				out.facts.push(`${nAlive} puncte de linie, dar niciunul destul de puternic ca să pornească o linie: cel mai apropiat de prag are ~${pc(bestS / 0.48)} contrast, pragul lui de pornire (cu zgomotul imaginii) e ~${pc(bestSeed / 0.48)}.`);
				out.hint = 'Scade „Contrast minim” în Setări.';
			}
			nearEnd();
			return out;
		}
		const top = Object.keys(why).sort((a, b) => why[b] - why[a])[0];
		out.kind = 'puncte';
		const kt = KILL_TXT[top] || ['Punctele de aici au fost aruncate', ''];
		out.title = kt[0];
		if (+top === 3) {
			const cMin = Math.max(0.6 * o.contrast, 2.5 * ((det && det.noise) || 0));
			out.facts.push(`Contrastul cernelii măsurat pe imaginea brută e ~${pc(cMax)}, sub minimul de ${pc(cMin)}.`);
			out.hint = 'Scade „Contrast minim” în Setări.';
		} else if (kt[1]) out.facts.push(kt[1]);
		out.facts.push(`${nAll} puncte de linie au apărut aici și toate au fost aruncate (${Object.entries(why).map(([k, v]) => `${v} × ${(KILL_TXT[k] || ['?'])[0].toLowerCase()}`).join(', ')}).`);
		nearEnd();
		return out;
	}

	// Intrare: { data: RGBA, width, height } (ImageData sau echivalent) sau { gray, width, height }.
	// SCARA E TRATATĂ EXPLICIT: implicit se lucrează la rezoluția originală. Doar dacă imaginea depășește bugetul
	// de pixeli (maxPixels) se micșorează — și atunci NUMAI cât trăsăturile cele mai subțiri rămân de cel puțin
	// minStrokePx px. Dacă bugetul ar cere mai mult, se lucrează la scara permisă de trăsături (peste buget), nu se
	// strivesc liniile fine. Decizia și motivul ei apar în statistici (stats.scale, stats.scaleReason).
	function prepare(image, opts) {
		const o = Object.assign({}, DEFAULTS, opts || {});
		let w = image.width, h = image.height;
		let gray = image.gray ? Float32Array.from(image.gray) : toGray(image.data, w, h);
		if (o.maxWidth === 'auto' || !(o.maxWidth > 0)) o.maxWidth = Math.max(3 * o.minWidth, (o.maxWidthFrac || 0.2) * Math.min(w, h));
		let f = 1, fx = 1, fy = 1;
		const scaleInfo = { reason: 'rezoluția originală', thinnest: null, budgetExceeded: false };
		if (o.maxPixels > 0 && w * h > o.maxPixels) {
			const fBudget = Math.sqrt(w * h / o.maxPixels);
			const thin = thinnestStroke(gray, w, h, o);
			scaleInfo.thinnest = thin;
			const fFeat = thin ? Math.max(1, thin / Math.max(PX, o.minStrokePx)) : 1;
			f = Math.min(fBudget, fFeat);
			if (f < 1.05) {
				f = 1; scaleInfo.budgetExceeded = true;
				scaleInfo.reason = thin ? `rezoluția originală: cele mai subțiri trăsături au ~${thin.toFixed(1)} px, o micșorare le-ar duce sub ${o.minStrokePx} px`
					: 'rezoluția originală: grosimea trăsăturilor fine nu s-a putut măsura, deci nu se micșorează';
			} else {
				scaleInfo.budgetExceeded = f < fBudget;
				scaleInfo.reason = `micșorată de ${f.toFixed(2)}× (buget ${(o.maxPixels / 1e6).toFixed(1)} MP; cele mai subțiri trăsături ~${thin.toFixed(1)} px → ~${(thin / f).toFixed(1)} px)`;
			}
		}
		if (f > 1) {
			const W = Math.max(8, Math.round(w / f)), H = Math.max(8, Math.round(h / f));
			gray = resampleArea(gray, w, h, W, H);
			// factori separați pe orizontală și verticală (rotunjirea lui W și H îi face ușor diferiți)
			fx = w / W; fy = h / H; f = Math.sqrt(fx * fy); w = W; h = H;
		}
		return { gray, w, h, f, fx, fy, o, scaleInfo };
	}

	// Setările în pixeli (grosimi, netezirea marginilor) sunt în pixelii imaginii ORIGINALE. Dacă imaginea e
	// micșorată de f ori, se convertesc în pixeli de lucru. Celelalte praguri sunt deja relative la grosime.
	function toWorking(o, f) {
		if (f === 1) return o;
		const r = Object.assign({}, o);
		r.minWidth = Math.max(0.5, o.minWidth / f); r.maxWidth = Math.max(r.minWidth, o.maxWidth / f);
		r.edgeSigma = Math.max(0.6, o.edgeSigma / f);
		return r;
	}

	const needModel = (o) => o.mode !== 'edges' && !o.innerDetail;
	function mapBack(res, fx, fy) {
		if (fx === 1 && fy === 1) return res;
		const f = Math.sqrt(fx * fy); // mărimile fără direcție (grosime, abatere, rază)
		const X = (v) => (v + 0.5) * fx - 0.5, Y = (v) => (v + 0.5) * fy - 0.5;
		for (const L of res.lines) {
			L.points = L.points.map(([x, y]) => [X(x), Y(y)]);
			L.seg = { x1: X(L.seg.x1), y1: Y(L.seg.y1), x2: X(L.seg.x2), y2: Y(L.seg.y2) };
			L.thickness *= f; L.maxDev *= f; L.rms *= f; L.gapLength *= f;
			if (L.type === 'straight') {
				const g = L.seg;
				L.length = Math.hypot(g.x2 - g.x1, g.y2 - g.y1);
				L.angle = ((Math.atan2(-(g.y2 - g.y1), g.x2 - g.x1) / DEG) % 180 + 180) % 180;
			} else L.length = chainLen(L.points.map(([x, y]) => ({ x, y }))) + (L.closed ? Math.hypot(L.points[0][0] - L.points[L.points.length - 1][0], L.points[0][1] - L.points[L.points.length - 1][1]) : 0);
			if (L.circle) L.circle = { cx: X(L.circle.cx), cy: Y(L.circle.cy), r: L.circle.r * f, rms: L.circle.rms * f };
		}
		if (res.graph) mapGraph(res.graph, ([x, y]) => [X(x), Y(y)], (v) => v * f, (v) => v * fx * fy, null);
		return res;
	}

	// Punctele unei drepte: abaterea față de dreaptă se netezește cu mediana pe o fereastră scurtă (câțiva
	// pixeli). O cocoașă locală (unde o bară sau o tijă taie linia și trage centrul lateral) dispare, iar o
	// curbură lentă și reală pe sute de pixeli (o pagină fotografiată ușor curbată) rămâne.
	function smoothStraight(L, f) { // (după mapBack: pasul grilei de lucru, în pixeli originali, e f)
		const p = L.points, n = p.length;
		if (n < 3 || !L.seg) return;
		const ox = L.seg.x1, oy = L.seg.y1, ll = Math.hypot(L.seg.x2 - ox, L.seg.y2 - oy);
		if (ll < 1e-6) return;
		const ux = (L.seg.x2 - ox) / ll, uy = (L.seg.y2 - oy) / ll;
		const t = p.map(([x, y]) => (x - ox) * ux + (y - oy) * uy), d = p.map(([x, y]) => -(x - ox) * uy + (y - oy) * ux);
		// fereastra: jumătate din linie, între 2.5 și 15 grosimi (o dreaptă scurtă devine dreaptă de tot)
		const ut = Math.max(f * PX, L.thickness || 0), Wt = clamp(0.5 * (L.length || 0), 2.5 * ut, 15 * ut), win = [];
		L.points = p.map((_, k) => {
			win.length = 0;
			for (let j = k; j >= 0 && Math.abs(t[j] - t[k]) <= Wt; j--) win.push(d[j]);
			for (let j = k + 1; j < n && Math.abs(t[j] - t[k]) <= Wt; j++) win.push(d[j]);
			const dm = median(win);
			return [ox + t[k] * ux - dm * uy, oy + t[k] * uy + dm * ux];
		});
	}

	function finalize(res, f) {
		const r3 = (v) => Math.round(v * 1000) / 1000;
		res.lines.forEach((L, i) => {
			L.id = i + 1;
			if (L.type === 'straight') smoothStraight(L, f);
			L.points = L.points.map(([x, y]) => [r3(x), r3(y)]);
			L.seg = { x1: r3(L.seg.x1), y1: r3(L.seg.y1), x2: r3(L.seg.x2), y2: r3(L.seg.y2) };
			['length', 'angle', 'thickness', 'contrast', 'maxDev', 'rms', 'gapLength'].forEach((k) => { L[k] = r3(L[k]); });
		});
		if (res.graph) mapGraph(res.graph, ([x, y]) => [r3(x), r3(y)], r3, r3, r3);
		return res;
	}

	// Etapele de după găsirea punctelor (aceleași pentru detect() și pentru sesiune). `store` ține minte între
	// rulări ce depinde doar de imagine (modelul cernelii, scheletul subțiat), ca sliderele de grupare să fie rapide.
	function laterStages(gray, w, h, det, o0, store, progress) {
		const o = Object.assign({}, o0, { psf: det.psf || 0 }); // rezoluția reală a imaginii, măsurată la detecție
		progress && progress('urmărire și grupare', 0.85);
		const res = groupStage(gray, w, h, det, o);
		let model = null;
		if (needModel(o)) {
			if (store && store.model !== undefined) model = store.model;
			else { model = inkModel(gray, w, h, det.noise, det.pol, { tile: tileOf(o, w, h, det) }); if (store) store.model = model; }
		}
		progress && progress('a doua trecere', 0.93);
		const pp = peelPass(gray, w, h, res.lines, o, det.noise, model);
		res.lines = res.lines.concat(pp.extra);
		progress && progress('schelet', 0.96);
		// Scheletul lucrează doar până la de 2 ori grosimea celor mai groase profiluri măsurate la detecție (p95), nu până
		// la grosimea maximă căutată (în modul automat, 20% din latura paginii): un chenar sau o pată uriașă nu mai cer
		// sute de pixeli de rază și sute de iterații de subțiere.
		const p95 = widthP95(det), skMaxWidth = p95 > 0 ? Math.min(o.maxWidth, Math.max(3 * PX, 2 * p95)) : o.maxWidth;
		const sk = skeletonPass(gray, w, h, res.lines, Object.assign({}, o, { skMaxWidth }), det.noise, det.pol, model, store);
		res.lines = res.lines.filter((L) => !sk.drop.has(L)).concat(sk.add).sort((a, b) => b.length - a.length);
		res.coveragePct = coverageOf(res, model);
		// graful trăsăturilor (numai cerneală): scheletul brut + masele 2D + fețele, legate de primitivele de mai sus
		res.graph = sk.raw && model ? strokeGraph(model, sk.raw, res.lines) : null;
		return { res, model, sk };
	}

	// Cât din cerneală explică LINIILE: procentul pixelilor de cerneală ai modelului aflați pe corpul unei linii
	// (fără goluri). Ce rămâne neexplicat îl analizează, separat, inspect.js.
	function coverageOf(res, model) {
		if (!model) return null;
		const { W, H, m } = model, cov = new Uint8Array(W * H);
		for (const L of res.lines) {
			const p = L.points, r = L.thickness / 2 + 0.5;
			const seg = (ax, ay, bx, by) => {
				const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r)), x1 = Math.min(W - 3, Math.ceil(Math.max(ax, bx) + r));
				const y0 = Math.max(0, Math.floor(Math.min(ay, by) - r)), y1 = Math.min(H - 3, Math.ceil(Math.max(ay, by) + r));
				for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (distToSeg(x, y, ax, ay, bx, by) <= r) cov[(y + 1) * W + x + 1] = 1;
			};
			for (let k = 1; k < p.length; k++) if (!(L.gapFlags && L.gapFlags[k])) seg(p[k - 1][0], p[k - 1][1], p[k][0], p[k][1]);
			if (L.closed && p.length > 2) seg(p[p.length - 1][0], p[p.length - 1][1], p[0][0], p[0][1]);
		}
		let ink = 0, got = 0;
		for (let i = 0; i < W * H; i++) if (m[i]) { ink++; if (cov[i]) got++; }
		return ink ? Math.round(1000 * got / ink) / 10 : null;
	}

	function statsOf(image, w, h, prep, o, det, res, t0, t1, t2) {
		return {
			width: image.width, height: image.height, processedWidth: w, processedHeight: h, scale: prep.f, scaleX: prep.fx, scaleY: prep.fy,
			scaleReason: prep.scaleInfo && prep.scaleInfo.reason, thinnestStroke: prep.scaleInfo && prep.scaleInfo.thinnest,
			budgetExceeded: !!(prep.scaleInfo && prep.scaleInfo.budgetExceeded), maxWidth: o.maxWidth,
			polarity: o.mode === 'edges' ? 'edge' : det.pol === 1 ? 'dark' : det.pol === -1 ? 'light' : 'both',
			scales: det.scales, rawPoints: det.rawPoints, points: det.alivePoints, noise: det.noise, psf: det.psf * prep.f,
			chains: res.chains, tokens: res.tokens, coveragePct: res.coveragePct,
			msDetect: t1 - t0, msGroup: t2 - t1,
		};
	}

	// API simplu, totul într-un singur apel
	function detect(image, opts, progress) {
		const t0 = Date.now();
		const prep = prepare(image, opts), { gray, w, h, f, o: o0 } = prep;
		Object.assign(o0, thresholds(o0));
		const o = toWorking(o0, f);
		const det = detectStage(gray, w, h, o, progress);
		const t1 = Date.now();
		const { res } = laterStages(gray, w, h, det, o, null, progress);
		const cov = res.coveragePct;
		delete res.rejected; delete res.usedPts; delete res.coveragePct;
		const t2 = Date.now();
		mapBack(res, prep.fx, prep.fy);
		finalize(res, f);
		res.stats = statsOf(image, w, h, prep, o0, det, Object.assign({}, res, { coveragePct: cov }), t0, t1, t2);
		return res;
	}

	// Varianta cu memorie: re-folosește punctele (și modelul cernelii, scheletul) dacă s-au schimbat doar setări
	// de grupare.
	function makeSession() {
		let cache = null, last = null;
		run.explain = (x, y) => (last ? explainAt(last, x, y) : null);
		return run;
		function run(image, imageKey, opts, progress) {
			const t0 = Date.now();
			const o0 = Object.assign({}, DEFAULTS, opts || {});
			Object.assign(o0, thresholds(o0));
			const dkey = JSON.stringify([imageKey, o0.mode, o0.polarity, o0.minWidth, o0.maxWidth, o0.maxWidthFrac, o0.contrast, o0.edgeSigma, o0.maxPixels, o0.minStrokePx, o0.autoNoise, o0.innerDetail]);
			if (!cache || cache.key !== dkey) {
				const prep = prepare(image, o0);
				const det = detectStage(prep.gray, prep.w, prep.h, toWorking(prep.o, prep.f), progress);
				cache = { key: dkey, prep, det };
			}
			const t1 = Date.now();
			const prep = cache.prep, { gray, w, h, f } = prep;
			const o = Object.assign({}, o0, { maxWidth: prep.o.maxWidth }); // grosimea maximă rezolvată ('auto' → px)
			const ow = toWorking(o, f);
			ow.logRejects = true;
			const { res, model, sk } = laterStages(gray, w, h, cache.det, ow, cache, progress);
			const t2 = Date.now();
			const cov = res.coveragePct;
			mapBack(res, prep.fx, prep.fy);
			finalize(res, f);
			// ce trebuie pentru „de ce nu e linie aici?” rămâne aici (nu pleacă spre pagină)
			last = { gray, w, h, f, fx: prep.fx, fy: prep.fy, o: ow, det: cache.det, res, model, rejected: res.rejected, usedPts: res.usedPts, skRejected: sk.rejected };
			delete res.rejected; delete res.usedPts; delete res.coveragePct;
			res.stats = statsOf(image, w, h, prep, o, cache.det, Object.assign({}, res, { coveragePct: cov }), t0, t1, t2);
			return res;
		}
	}

	// Funcții pure (nu țin stare, nu modifică argumentele), refolosite de inspect.js.
	const helpers = { PX, bilinear, median, percentile, chamferDT, inkModel, estimateNoise, tileOf, fitLine, fitCircle, distToSeg };
	return { DEFAULTS, detect, makeSession, toGray, resampleArea, makeKernels, scaleList, estimateNoise, helpers };
}

if (typeof self !== 'undefined') self.LineDetectorFactory = LineDetectorFactory;
if (typeof module !== 'undefined' && module.exports) module.exports = LineDetectorFactory;
