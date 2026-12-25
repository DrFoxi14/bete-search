/* IDSR · verificarea unui MusicXML (score-partwise) fără dependențe: XML bine format, ordinea și felul elementelor pe care
   le scrie exportul (după schema MusicXML 4.0), sumele exacte: fiecare voce în [0, măsura], fiecare măsură la fel de lungă
   în toate partidele, notele acordului egale, înălțimi valide. Întoarce { errors, notes, measures }. */
'use strict';
function parse(xml) {
	const root = { name: '#', kids: [], attr: {}, text: '' }, st = [root];
	const re = /<\?[^]*?\?>|<!DOCTYPE[^>]*>|<!--[^]*?-->|<(\/?)([A-Za-z][\w-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>|([^<]+)|(<)/g;
	let m, end = 0;
	while ((m = re.exec(xml))) {
		if (m.index !== end) throw new Error('XML rupt la ' + end);
		end = re.lastIndex;
		if (m[6]) throw new Error('„<” nescris corect la ' + m.index);
		const top = st[st.length - 1];
		if (m[5]) { if (/&(?!(amp|lt|gt|quot|apos|#\d+);)/.test(m[5])) throw new Error('„&” nescris corect'); top.text += m[5]; continue; }
		if (!m[2]) continue;
		if (m[1]) { if (top.name !== m[2]) throw new Error(`</${m[2]}> închide <${top.name}>`); st.pop(); continue; }
		const n = { name: m[2], kids: [], attr: Object.fromEntries([...m[3].matchAll(/([\w:-]+)="([^"]*)"/g)].map((a) => [a[1], a[2]])), text: '' };
		top.kids.push(n);
		if (!m[4]) st.push(n);
	}
	if (st.length !== 1 || end !== xml.length) throw new Error('element neînchis: ' + st[st.length - 1].name);
	return root.kids[0];
}
const ORDER = {
	'score-partwise': ['work', 'identification', 'part-list', 'part'],
	attributes: ['divisions', 'key', 'time', 'staves', 'clef'], key: ['fifths'], time: ['beats', 'beat-type'], clef: ['sign', 'line', 'clef-octave-change'],
	note: ['chord', 'pitch', 'rest', 'duration', 'tie', 'voice', 'type', 'dot', 'accidental', 'time-modification', 'stem', 'staff', 'notations'], pitch: ['step', 'alter', 'octave'],
	measure: null, part: ['measure'], direction: ['direction-type', 'staff'], barline: ['bar-style', 'ending', 'repeat'], 'time-modification': ['actual-notes', 'normal-notes'], notations: ['tied', 'tuplet'], backup: ['duration'], forward: ['duration'],
};
const TYPE = { whole: 4, half: 2, quarter: 1, eighth: 0.5, '16th': 0.25, '32nd': 0.125, '64th': 0.0625 };
function check(xml) {
	const errors = [], notes = [], bad = (m) => { if (errors.length < 50) errors.push(m); };
	let R;
	try { R = parse(xml); } catch (e) { return { errors: [e.message], notes, measures: 0 }; }
	if (R.name !== 'score-partwise') bad('rădăcina ' + R.name);
	const kid = (n, k) => n.kids.find((x) => x.name === k), num = (n, k) => (kid(n, k) ? Number(kid(n, k).text) : NaN);
	(function walk(n) {
		const o = ORDER[n.name];
		if (o) { let at = 0; for (const k of n.kids) { const i = o.indexOf(k.name); if (i < 0) bad(`<${k.name}> în <${n.name}>`); else if (i < at) bad(`<${k.name}> prea târziu în <${n.name}>`); else at = i; } }
		n.kids.forEach(walk);
	})(R);
	const ids = kid(R, 'part-list').kids.filter((k) => k.name === 'score-part').map((k) => k.attr.id), parts = R.kids.filter((k) => k.name === 'part');
	if (ids.join() !== parts.map((p) => p.attr.id).join()) bad('part-list ≠ part');
	const length = [];
	parts.forEach((p, pi) => {
		let div = 0, T = 0, staves = 1, volta = null, group = new Map();
		const ms = p.kids;
		if (pi && ms.length !== parts[0].kids.length) bad(`partida ${p.attr.id}: ${ms.length} măsuri, prima are ${parts[0].kids.length}`);
		ms.forEach((m, mi) => {
			let t = 0, end = 0, prev = null;
			const w = `${p.attr.id} măsura ${m.attr.number}`, voice = new Map();
			for (const k of m.kids) {
				if (k.name === 'attributes') { if (kid(k, 'divisions')) div = num(k, 'divisions'); if (kid(k, 'time')) T = 4 * div * num(kid(k, 'time'), 'beats') / num(kid(k, 'time'), 'beat-type'); if (kid(k, 'staves')) staves = num(k, 'staves'); if (!mi && k.kids.filter((c) => c.name === 'clef').length !== staves) bad(w + ': o cheie pe fiecare portativ'); }
				const d = num(k, 'duration');
				if (['note', 'backup', 'forward'].includes(k.name) && !(Number.isInteger(d) && d > 0)) bad(w + ': durată ' + d);
				if (k.name === 'backup') t -= d; else if (k.name === 'forward') t += d;
				if (t < 0) bad(w + ': backup înaintea măsurii');
				if (k.name === 'note') {
					const chord = !!kid(k, 'chord'), v = kid(k, 'voice').text, rest = kid(k, 'rest'), pt = kid(k, 'pitch');
					if (!!rest === !!pt) bad(w + ': notă fără înălțime ori pauză');
					if (chord && (!prev || prev.d !== d)) bad(w + ': acord cu durate diferite');
					const on = chord ? prev.on : t;
					if (!chord) { if (on < (voice.get(v) || 0)) bad(`${w}: vocea ${v} se suprapune`); voice.set(v, on + d); t += d; prev = { on, d }; }
					const ty = kid(k, 'type');
					if (ty) { const n = k.kids.filter((c) => c.name === 'dot').length; const tm = kid(k, 'time-modification'), f = tm ? num(tm, 'normal-notes') / num(tm, 'actual-notes') : 1; if (Math.abs(TYPE[ty.text] * (2 - 2 ** -n) * div * f - d) > (tm ? 1 : 1e-6)) bad(`${w}: <type> ${ty.text} ≠ durata ${d / div}`); } else if (!rest || rest.attr.measure !== 'yes') bad(w + ': notă fără <type>');
					if (kid(k, 'staff') && num(k, 'staff') > staves) bad(w + ': portativ inexistent');
					if (pt) { if (!/^[A-G]$/.test(kid(pt, 'step').text) || !(num(pt, 'octave') >= 0 && num(pt, 'octave') <= 9)) bad(w + ': înălțime invalidă'); const ties = k.kids.filter((c) => c.name === 'tie').map((c) => c.attr.type), tied = (kid(k, 'notations') || { kids: [] }).kids.filter((c) => c.name === 'tied').map((c) => c.attr.type); if (ties.join() !== tied.join()) bad(w + ': <tie> ≠ <tied>'); notes.push({ tie: ties, tuplet: !!kid(k, 'time-modification'), part: pi, measure: mi, on: on / div, dur: d / div, midi: 12 * (num(pt, 'octave') + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[kid(pt, 'step').text] + (num(pt, 'alter') || 0) }); }
				}
				if (k.name === 'barline') {
					const e = kid(k, 'ending'), z = kid(k, 'repeat');
					if (z && (z.attr.direction === 'forward') !== (k.attr.location === 'left')) bad(w + ': repetiția pe partea greșită a barei');
					if (e && (e.attr.type === 'start') !== (volta === null)) bad(w + ': voltă nepereche');
					if (e) volta = e.attr.type === 'start' ? e.attr.number : null;
				}
				if (k.name === 'note') for (const z of (kid(k, 'notations') || { kids: [] }).kids) if (z.name === 'tuplet') { const v = kid(k, 'voice').text, on = group.get(v) || 0; if ((z.attr.type === 'start') === !!on) bad(w + ': tuplet nepereche'); group.set(v, z.attr.type === 'start' ? 1 : 0); }
				end = Math.max(end, t);
			}
			if (m.attr.implicit !== 'yes' && end !== T) bad(`${w}: ține ${end / div} pătrimi, metrul cere ${T / div}`);
			if (end > T) bad(w + ': mai lungă decât metrul');
			for (const [v, on] of group) if (on) { bad(`${w}: tuplet deschis în vocea ${v}`); group.set(v, 0); }
			if (pi && length[mi] !== end) bad(w + ': altă lungime decât în prima partidă'); else length[mi] = end;
		});
	});
	return { errors, notes, measures: length.length, parts: parts.length };
}
module.exports = { check, parse };
