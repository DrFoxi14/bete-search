// node tools/muscima/diag/review-v1.js HEAD K >data/recuperari-v1.html
// Fișierul local include paginile sursă. Nu se publică și nu intră în Git.
'use strict';
const fs = require('fs');
const path = require('path');
const M = require('../mung.js');
const root = path.join(__dirname, '../../../data/muscima-pp');
const [before, after, audit] = process.argv.slice(2);
if (!before || !after) throw Error('Alege cele două rulări');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const items = [], images = [];
const report = audit ? read(audit) : {};
const gains = report.gained || [];
for (const page of read(path.join(root, 'splits.json')).waves.v1.pages) {
	const [a, b] = [before, after].map(tag => read(path.join(root, 'eval', tag, 'v1', page + '.json')));
	const missing = d => d.heads.fn.filter(f => !f.cls.endsWith('Small')).map(f => f.id);
	const diff = (xs, ys) => xs.filter(id => !ys.includes(id));
	const removed = (report.removed || []).filter(f => f.page === page);
	const changes = [
		...removed.map(f => [f.gt, 'Localizare falsă', false, f]),
		...diff(missing(a), missing(b)).map(id => [id, 'Cap', true]),
		...diff(missing(b), missing(a)).map(id => [id, 'Cap', false]),
		...diff(b.beams.foundIds, a.beams.foundIds).map(id => [id, 'Grindă', true]),
		...diff(a.beams.foundIds, b.beams.foundIds).map(id => [id, 'Grindă', false])
	];
	if (!changes.length) continue;
	const gt = M.parse(path.join(root, 'mung/v2.0/data/annotations', page + '.xml'));
	const graphs = [before, after].map(tag => read(path.join(root, 'out', tag, page + '.json')).relations);
	const image = fs.readFileSync(path.join(root, 'images', page + '.png')).toString('base64');
	const ref = 'p' + images.length;
	images.push(`<image id="${ref}" width="${a.meta.W}" height="${a.meta.H}" href="data:image/png;base64,${image}"/>`);
	const short = page.replace('CVC-MUSCIMA_', '').replace('_D-ideal', '');
	for (const [id, label, gained, removedHead] of changes) {
		const n = gt.byId.get(id) || { left: removedHead.x, top: removedHead.y, w: 0, h: 0 };
		const match = gained && label === 'Cap' && gains.find(d => d.page === page && d.id === id);
		const flags = (match?.flags || []).map(i => gt.byId.get(i));
		const width = Math.max(n.w + 130, 300), height = Math.max(n.h + 150, 210);
		const x = n.left + (n.w - width) / 2, y = n.top + (n.h - height) / 2;
		const panel = (name, graph, color) => {
			const marks = flags.map(f => `<rect x="${f.left - 2}" y="${f.top - 2}" width="${f.w + 4}" height="${f.h + 4}" fill="none" stroke="#6441a5" stroke-width="1.5" stroke-dasharray="3 2"/>`);
			if (graph) {
				for (const h of graph.heads) if (h.x >= x && h.x <= x + width && h.y >= y && h.y <= y + height)
					marks.push(`<circle cx="${h.x}" cy="${h.y}" r="6" fill="${color}" stroke="white" stroke-width="2"/>`);
				for (const beam of graph.beams) {
					const { x1, y1, x2, y2 } = beam;
					if (Math.max(x1, x2) < x || Math.min(x1, x2) > x + width || Math.max(y1, y2) < y || Math.min(y1, y2) > y + height) continue;
					marks.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`);
				}
			}
			return `<figure><figcaption>${name}</figcaption><svg viewBox="${x} ${y} ${width} ${height}"><use href="#${ref}" style="filter:invert(1);opacity:${graph ? 0.58 : 1}"/>${marks.join('')}<rect x="${n.left - 3}" y="${n.top - 3}" width="${n.w + 6}" height="${n.h + 6}" fill="none" stroke="#985e00" stroke-width="1.5" stroke-dasharray="5 3"/></svg></figure>`;
		};
		const why = removedHead ? removedHead.src : a.heads.fn.find(f => f.id === id)?.why;
		let detail = '';
		if (match && match.stem === null) {
			detail = `<p style="color:#865400">Inel fără tijă · Poziția ${match.pos} · <strong>Durată necitită</strong></p>`;
		} else if (flags.length) {
			detail = `<p style="color:#604397">Tija ${match.stem} · Poziția ${match.pos} · Steag ${match.flags.join(', ')} în chenar violet · <strong>Durată neconfirmată</strong></p>`;
		} else if (match) {
			const conflict = match.beamCount !== match.annotatedBeams;
			const uncertain = match.beamOptions?.length;
			const extra = uncertain ? ' · Număr alternativ de grinzi ' + match.beamOptions.join(', ') : '';
			detail = `<p style="color:${conflict ? '#962f1c' : uncertain ? '#865400' : '#006d65'}">Tija ${match.stem} · Poziția ${match.pos} · Grinzi pe tijă în motor ${match.beamCount} · În adnotare ${match.annotatedBeams}${extra}${conflict || uncertain ? ' · <strong>Durată de verificat</strong>' : ''}</p>`;
		}
		items.push(`<article><h2>${label} ${id} <small>${short} · ${gained ? 'recuperat' + (label === 'Grindă' ? 'ă' : '') : removedHead ? 'eliminată' : 'pierdere'}${why ? ' · ' + why : ''}</small></h2><section>${panel('Manuscris')}${panel('Înainte', graphs[0], '#b44329')}${panel('După', graphs[1], '#006d65')}</section>${detail}</article>`);
	}
}
console.log(`<!doctype html><html lang="ro"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>IDSR · Comparație V1</title>
<style>body{margin:3rem auto;max-width:1120px;padding:0 4%;background:#f6f5f0;color:#163334;font:17px/1.5 system-ui}h1{font: bold 40px Georgia}p{max-width:760px}article{border-top:1px solid #b1c2bc;margin:30px 0;break-inside:avoid}h2{font-size:21px}small{font-size:14px;color:#536663;margin-left:12px}section{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}figure{margin:0}figcaption{font-size:14px;font-weight:600;margin-bottom:6px}figure svg{width:100%;background:white;border:1px solid #ccd5cf} @media(max-width:680px){section{grid-template-columns:1fr}}</style>
<svg width="0" height="0"><defs>${images.join('')}</defs></svg><header>IDSR / MUSCIMA++ V1</header><h1>${items.length} diferențe în manuscrise</h1>
<p>Chenarul punctat delimitează simbolul adnotat. Cercurile indică centrele capetelor detectate, iar segmentele indică axele grinzilor exportate. Culorile disting versiunile. Oricare dintre ele poate conține erori.</p>
<p>Selecția cuprinde diferențele de localizare pentru capete și grinzi.${report.removed ? ' La o localizare falsă eliminată, chenarul arată simbolul confundat cu o notă.' : ''} Poziția unei axe poate diferi de cerneala găsită prin primitive.${audit ? ' Un cap localizat corect poate avea încă o durată greșită. Diferențele de număr de grinzi sunt marcate cu roșu.' : ''}</p>
${items.join('')}</html>`);
