/* IDSR · MUSCIMA++ harness · parser MuNG (MUSCIMA++ v2.0): noduri {id, cls, top, left, w, h, mask (Uint8Array w·h,
   decodată din RLE „0:n 1:m …” rând cu rând peste cutie), out[], in[], data{}}. Fără dependențe; regex pe structura
   fixă a fișierelor v2.0 (un <Node> = un obiect). */
'use strict';
const fs = require('fs');

function tag(s, name) {
	const m = s.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
	return m ? m[1].trim() : null;
}

function decodeMask(rle, w, h) {
	const m = new Uint8Array(w * h);
	if (!rle) return m;
	let i = 0;
	for (const tok of rle.split(/\s+/)) {
		if (!tok) continue;
		const [v, n] = tok.split(':').map(Number);
		if (v) m.fill(1, i, i + n);
		i += n;
	}
	if (i !== w * h) throw new Error(`mască RLE: ${i} ≠ ${w}×${h}`);
	return m;
}

function parse(file) {
	const s = fs.readFileSync(file, 'utf8');
	const doc = (s.match(/document="([^"]+)"/) || [])[1];
	const nodes = [];
	const re = /<Node>([\s\S]*?)<\/Node>/g;
	let m;
	while ((m = re.exec(s))) {
		const b = m[1];
		const n = {
			id: +tag(b, 'Id'), cls: tag(b, 'ClassName'),
			top: +tag(b, 'Top'), left: +tag(b, 'Left'), w: +tag(b, 'Width'), h: +tag(b, 'Height'),
			out: (tag(b, 'Outlinks') || '').split(/\s+/).filter(Boolean).map(Number),
			in: (tag(b, 'Inlinks') || '').split(/\s+/).filter(Boolean).map(Number),
			data: {},
		};
		n.mask = decodeMask(tag(b, 'Mask'), n.w, n.h);
		const d = tag(b, 'Data');
		if (d) { const dr = /<DataItem key="([^"]+)" type="([^"]+)">([\s\S]*?)<\/DataItem>/g; let q; while ((q = dr.exec(d))) n.data[q[1]] = q[3]; }
		nodes.push(n);
	}
	const byId = new Map(nodes.map((n) => [n.id, n]));
	return { doc, nodes, byId };
}

// indice spațial pe cutii (celule de 64 px): noduri ale căror cutii ating un punct ± r
function index(nodes, cell = 64) {
	const grid = new Map();
	const key = (cx, cy) => cx + ',' + cy;
	for (const n of nodes) {
		for (let cy = Math.floor(n.top / cell); cy <= Math.floor((n.top + n.h - 1) / cell); cy++)
			for (let cx = Math.floor(n.left / cell); cx <= Math.floor((n.left + n.w - 1) / cell); cx++) {
				const k = key(cx, cy); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(n);
			}
	}
	return {
		near(x, y, r = 0) {
			const out = new Set();
			for (let cy = Math.floor((y - r) / cell); cy <= Math.floor((y + r) / cell); cy++)
				for (let cx = Math.floor((x - r) / cell); cx <= Math.floor((x + r) / cell); cx++)
					for (const n of grid.get(key(cx, cy)) || []) if (x >= n.left - r && x < n.left + n.w + r && y >= n.top - r && y < n.top + n.h + r) out.add(n);
			return [...out];
		},
	};
}

// pixel de mască al nodului la (x, y) întregi (coloană, rând)?
function maskAt(n, x, y) {
	const cx = x - n.left, cy = y - n.top;
	if (cx < 0 || cy < 0 || cx >= n.w || cy >= n.h) return false;
	return n.mask[cy * n.w + cx] === 1;
}
// distanța Chebyshev minimă (≤ r) de la (x, y) la masca nodului; Infinity dacă nu e în rază
function maskDist(n, x, y, r) {
	const xi = Math.round(x), yi = Math.round(y);
	let best = Infinity;
	for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
		const d = Math.max(Math.abs(dx), Math.abs(dy));
		if (d < best && maskAt(n, xi + dx, yi + dy)) best = d;
	}
	return best;
}

module.exports = { parse, index, maskAt, maskDist };
