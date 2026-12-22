/* IDSR · recitirea: când pe pagină rămân măsuri nedovedite (suma nu iese, un semn nu se citește), motorul se uită din nou la
   aceeași pagină — mărită, micșorată, cu pragul cerneală / hârtie mutat — și Stratul 4 judecă fiecare privire de la zero.
   O măsură se corectează doar dacă cel puțin două priviri dovedesc aceeași citire și niciuna alta (ori, de la patru voturi în
   sus, cel mult un sfert o contrazic). Nimic nu se ghicește: fiecare vot e o dovadă întreagă (Σ = metrul, fără cerneală
   neexplicată) făcută pe altă imagine. Se oprește când toate măsurile sunt lămurite ori după ce s-au epuizat privirile.
   Pe scrisul de mână (pagina fără capete identice) regula nu e verificată pe adevăr: votul rămâne doar o sugestie. */
'use strict';
const engine2 = require('./engine2.js');
const { measuresOf } = require('../web/measures.js'), PITCH = require('../web/pitch.js');

// [scara %, pragul %], în runde
const ROUNDS = [
	[[125, 0], [100, 30], [100, -30], [90, 0], [110, 0], [100, 15], [100, -15], [80, 0]],
	[[125, -20], [125, 20], [110, -20], [115, 0], [105, 0], [95, 0], [120, -10], [110, 20]],
];
const MAX_PX = 24e6, PARALLEL = Math.max(2, Math.min(8, require('os').cpus().length - 2));

// citirea unei măsuri ca text, pentru vot: duratele în ordine (pauzele cu „r”)
const reading = (m) => m.list.map((n) => (n.rest ? 'r' : '') + (n.dur || '?')).join(' ');

async function look(px, W, H, meter, [pct, prag]) {
	const k = pct / 100, R = JSON.parse((await engine2.run(W, H, px, 'gray8', { prag, scara: pct })).toString('utf8'));
	R.brain = await engine2.brain(R.relations, meter);
	// semnele citite într-o măsură, pe coordonatele paginii de bază: pagina le desenează în locul celor de la prima citire
	const G = R.relations, ctx = PITCH.contexts(G), at = (p) => [+(p[0] / k).toFixed(1), +(p[1] / k).toFixed(1)], one = (v) => +(v / k).toFixed(2);
	const drawn = (m) => {
		const inside = (x) => x > m.box[0] && x < m.box[2], stems = new Set(), sf = m.m.staff;
		R.stems.forEach((t, i) => { if (G.stems[i].staff === sf && inside((t.a[0] + t.b[0]) / 2)) stems.add(i); });
		return {
			heads: R.heads.filter((h, i) => G.heads[i].staff === sf && inside(h.x)).map((h) => Object.assign({}, h, { x: one(h.x), y: one(h.y), a: one(h.a), b: one(h.b), ring: one(h.ring) })),
			stems: [...stems].map((i) => ({ a: at(R.stems[i].a), b: at(R.stems[i].b), w: one(R.stems[i].w) })),
			beams: R.beams.filter((b) => stems.has(b.stems[0]) || stems.has(b.stems[1])).map((b) => ({ a: at(b.a), b: at(b.b), t: one(b.t) })),
		};
	};
	return measuresOf(R).map((m) => ({
		ok: m.ok, reading: reading(m), x0: m.box[0] / k, x1: m.box[2] / k, y: (m.box[1] + m.box[3]) / 2 / k,
		list: m.list.map((n) => Object.assign({}, n, { x: n.x == null ? null : n.x / k, low: n.low / k })), notes: m.notes, len: m.len, key: ctx[m.m.staff].sure, drawn: m.ok ? drawn(m) : null,
	}));
}

// citirea comună a voturilor care dau aceleași durate. Notele unui acord: cele mai multe voturi (cel puțin două); o privire
// care vede mai puține din aceleași note a pierdut un cap, dar una care vede altă notă lasă „?” pe acord
function agree(top) {
	const bare = (t) => t.replace(/\?$/, '');
	const tones = (i) => {
		const by = new Map(); // acordul (fără „?”) → [voturi, câte dintre ele știu cheia și armura]
		for (const m of top) { const k = m.list[i].tones.map(bare).join(), v = by.get(k) || [0, 0]; v[0]++; v[1] += m.key ? 1 : 0; by.set(k, v); }
		const [k, n] = [...by].sort((a, b) => b[1][0] - a[1][0] || b[0].length - a[0].length)[0], best = k ? k.split(',') : [];
		const inside = (t) => { const left = best.slice(); return t.every((x) => { const q = left.indexOf(bare(x)); if (q >= 0) left.splice(q, 1); return q >= 0; }); };
		if (n[1] < 2 || !top.every((m) => inside(m.list[i].tones))) return best.map((t) => t + '?');
		// („?” dat de o privire care știe cheia: lângă nota aceea e o alterație necitită)
		return best.map((t) => (top.some((m) => m.key && m.list[i].tones.includes(t + '?')) ? t + '?' : t));
	};
	const list = top[0].list.map((n, i) => Object.assign({}, n, { tones: tones(i) }));
	const same = (m) => m.list.every((n, i) => n.tones.length === list[i].tones.length); // (redarea: privirea cu acordurile întregi)
	return Object.assign({}, top.find(same) || top[0], { list });
}

// voturile strânse pentru o măsură → ce se face cu ea: null (nimic) sau { kind: 'corectată' | 'contrazisă', votes, against, … }
function decide(base, votes) {
	const by = new Map();
	for (const v of votes) { if (!by.has(v.reading)) by.set(v.reading, []); by.get(v.reading).push(v); }
	const top = [...by.values()].sort((a, b) => b.length - a.length)[0];
	if (base.ok) {
		const pro = (by.get(base.reading) || []).length, alt = votes.length - pro;
		return alt >= 2 && alt > pro ? { kind: 'contrazisă', votes: pro, against: alt } : null;
	}
	if (!top) return null;
	const against = votes.length - top.length;
	return top.length >= 2 && (!against || (top.length >= 4 && 4 * against <= top.length)) ? { kind: 'corectată', votes: top.length, against, use: agree(top) } : null;
}

// R = ieșirea engine2 pe pagina de bază, cu R.brain; say(k, n) = privirea k din n s-a terminat
async function reread(px, W, H, meter, R, say = () => {}) {
	const base = measuresOf(R).map((m) => ({ staff: m.m.staff, index: m.m.index, ok: m.ok, reading: reading(m), S: R.staves[m.m.staff].S, x0: m.box[0], x1: m.box[2], y: (m.box[1] + m.box[3]) / 2, votes: [] }));
	const sure = !!(R.calib && R.calib.engraved);
	let looks = 0;
	const fits = ([pct]) => W * H * pct * pct / 1e4 <= MAX_PX;
	for (const round of ROUNDS) {
		if (base.every((b) => b.ok || decide(b, b.votes))) break;
		const todo = round.filter(fits), of = looks + todo.length;
		await Promise.all(Array.from({ length: PARALLEL }, async () => {
			while (todo.length) {
				const v = todo.shift();
				let ms = [];
				try { ms = await look(px, W, H, meter, v); } catch (e) { if (!e.engine) throw e; }
				for (const b of base) {
					const m = ms.find((q) => q.ok && Math.abs(q.y - b.y) < b.S && Math.abs(q.x0 - b.x0) < b.S && Math.abs(q.x1 - b.x1) < b.S);
					if (m) b.votes.push(m);
				}
				say(++looks, of);
			}
		}));
	}
	const out = [];
	for (const b of base) {
		const d = decide(b, b.votes);
		if (!d) continue;
		const o = { staff: b.staff, index: b.index, kind: d.kind === 'corectată' && !sure ? 'sugestie' : d.kind, votes: d.votes, against: d.against };
		if (d.use) Object.assign(o, { list: d.use.list, notes: d.use.notes, len: d.use.len, drawn: d.use.drawn });
		out.push(o);
	}
	return { looks, measures: out };
}

module.exports = { reread, decide, ROUNDS };
