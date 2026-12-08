/* IDSR · partitura tipografică din test/relations.js (0° și 19°) prin motorul C++17 (Straturile 1–3, nucleul CP3).
   test/relations.js rulează doar motorul JS (înghețat); aici aceeași imagine trece prin port/cpp17/build/idsr, iar
   verificările privesc numai ce dă nucleul C++: portativele, capetele, tijele, grinzile și semnalele.
     [0] Stratul 1 · funcții pure: build/loop_check (colțul unei bucle închise de schelet, skeleton.cpp)
     [1] partitura la 0° și 19°: fără `rânduri-atinse`, fiecare grindă desenată pe toate tijele ei, niciun cap inventat
   Capetele lipite (D11: terța și secunda din acord) sunt raportate separat: etapa S1-B. */
'use strict';
const path = require('path');
const { spawnSync } = require('child_process');
const EC = require('./parity/engine-cpp.js');
const { score } = require('./relations.js');

let fails = 0;
const check = (ok, msg) => { console.log((ok ? '  ✓ ' : '  ✗ ') + msg); if (!ok) fails++; };
const V = EC.checkFresh();
console.log(`motorul C++: surse ${V.src}`);

// ------------------------------------------------------------------ [0] funcții pure ale Stratului 1
console.log('\n[0] Stratul 1 · funcții pure (build/loop_check)');
{
	const bin = path.join(EC.PORT, 'build', 'loop_check');
	const v = spawnSync(bin, ['--version']);
	check(!v.error && v.status === 0 && JSON.parse(v.stdout.toString()).src === V.src, `loop_check e construit din aceleași surse (${V.src})`);
	const p = spawnSync(bin, []);
	for (const ln of p.stdout.toString().split('\n')) if (ln) console.log('    ' + ln);
	check(!p.error && p.status === 0, `loop_check: ${p.status === 0 ? 'toate cazurile' : 'a ieșit cu codul ' + p.status}`);
}

// ------------------------------------------------------------------ ce e desenat (sistemul muzical al partiturii)
// capetele: [x, poz, portativ, gol?] — sus 17, jos 8 (nota întreagă inclusă); grupurile de grinzi: abscisele tijelor
const SP = 10, MID = [130, 260], HA = 6.2;
const HEADS = [
	[100, 1, 0], [140, -1.5, 0, 1], [175, 0.5, 0], [205, 1.5, 0], [275, -1, 0], [300, -0.5, 0], [325, 0, 0], [350, -1.5, 0],
	[395, 0, 0], [438, 0.5, 0], [475, 2, 0], [475, 1, 0], [540, 1, 0], [551.2, 0.5, 0], [590, -1, 0], [625, -2, 0], [665, -2, 0],
	[90, 0.5, 1, 1], [290, 0.5, 1], [340, -1, 1, 1], [390, 1.5, 1], [440, -0.5, 1], [540, 1, 1], [590, -1, 1], [650, 2, 1],
].map(([x, p, st, hollow]) => ({ x, y: MID[st] + SP * p, st, pos: p, hollow: !!hollow }));
const D11 = new Set(['475,2', '475,1', '540,1', '551.2,0.5'].map((k) => k + ',0')); // terța și secunda (S1-B)
const hk = (H) => `${H.x},${H.pos},${H.st}`;
// grinzile: (tijele în sistemul muzical: x ± 5.6 față de cap) → câte grinzi leagă grupul
// (dir: +1 tijele în jos; banda grinzilor = de la marginea capetelor, from, până dincolo de capătul liber al tijelor, to)
const GROUPS = [
	{ name: 'optimile 175–205 (sus)', stems: [180.6, 210.6], beams: 1, dir: -1, from: MID[0] + SP * 0.5 - 4.4, to: MID[0] + SP * 0.5 - 4.5 * SP },
	{ name: 'șaisprezecimile 275–350 (jos)', stems: [269.4, 294.4, 319.4, 344.4], beams: 2, dir: 1, from: MID[0] + 4.4, to: MID[0] + 4.5 * SP },
	{ name: 'optimile 590–625 (jos)', stems: [584.4, 619.4], beams: 1, dir: 1, from: MID[0] - 2 * SP + 4.4, to: MID[0] + 3 * SP },
];
// alterațiile desenate (sus): armura (diez 55, 70), diez 122, bemol 377, becar 420
const ACC = [[55, -2], [70, -0.5], [122, -1.5], [377, 0], [420, 0.5]].map(([x, p]) => ({ x, y: MID[0] + SP * p, st: 0 }));

function run(deg) {
	const A = score(deg);
	const r = EC.runBatch([{ id: 'p' + deg, image: { gray: A.g, width: A.w, height: A.h } }]).get('p' + deg);
	if (!r.ok) { check(false, `${deg}°: motorul C++ a dat eroare: ${r.error}`); return null; }
	const G = r.relations, mus = (x, y) => A.back(x, y);
	console.log(`  ${deg}°: ${A.w}×${A.h} · ${G.staves.length} portative · capete ${G.heads.length}, tije ${G.stems.length}, cap–tijă ${G.links.headStem.length}, grindă–tijă ${G.links.beamStem.length}`);
	// portativele și semnalul rândurilor atinse
	check(G.staves.length === 2, `${deg}°: două portative (${G.staves.length})`);
	const touched = [...(G.staffSignals || []), ...(G.signals || [])].filter((s) => s.kind === 'rânduri-atinse');
	check(!touched.length, `${deg}°: niciun semnal \`rânduri-atinse\`${touched.length ? ' — ' + touched.map((s) => `rândurile ${s.rows} (primitive ${JSON.stringify(s.lineIds)})`).join('; ') : ''}`);
	// tijele: capătul liber în sistemul muzical; o tijă desenată = cea mai apropiată tijă detectată de abscisa ei
	const stems = G.stems.map((s) => { const [x, y] = mus(...s.freePoint); return { s, x, y }; });
	// (după abscisă și după capătul liber, în banda grupului: o tijă cu aceeași abscisă poate sta pe celălalt portativ)
	const stemAt = (x, Gr) => {
		const lo = Math.min(Gr.from, Gr.to) - SP, hi = Math.max(Gr.from, Gr.to) + SP;
		let b = null;
		for (const q of stems) if (Math.abs(q.x - x) < 0.4 * SP && q.y >= lo && q.y <= hi && (!b || Math.abs(q.x - x) < Math.abs(b.x - x))) b = q;
		return b;
	};
	for (const Gr of GROUPS) {
		const ids = Gr.stems.map((x) => stemAt(x, Gr));
		const per = ids.map((q) => (q ? G.links.beamStem.filter((l) => l.stemId === q.s.id).length : null));
		const ok = per.every((n) => n === Gr.beams);
		check(ok, `${deg}°: ${Gr.name}: grinzi pe tije [${per.map((n) => (n === null ? '–' : n)).join(', ')}] (desenat: ${Gr.beams} pe fiecare din cele ${Gr.stems.length})`);
	}
	check(G.links.beamStem.length === 12, `${deg}°: legături grindă–tijă ${G.links.beamStem.length} (desenat: 12)`);
	// capetele: fiecare cap detectat se potrivește cu cel mai apropiat cap desenat (aria lui + ½ S) sau cade pe o alterație
	// (nucleul C++ nu are încă alterațiile: diezii și bemolul ies capete — în afara S1-A); restul sunt capete inventate
	const matched = new Set(), invented = [], onAcc = [];
	for (const h of G.heads) {
		const [x, y] = mus(h.x, h.y);
		let b = null, bd = Infinity;
		for (const H of HEADS) { const d = Math.hypot(H.x - x, H.y - y); if (d < bd) { bd = d; b = H; } }
		const tag = `#${h.id} (${x.toFixed(1)}, ${y.toFixed(1)}) ${h.hollow ? 'gol' : 'plin'}`;
		if (b && bd <= HA + 0.5 * SP) matched.add(hk(b));
		else if (ACC.some((a) => a.st === 0 && Math.abs(a.x - x) <= SP && Math.abs(a.y - y) <= 2.5 * SP)) onAcc.push(tag);
		else invented.push({ tag, x, y });
	}
	// capul fantomă dintre grinzi: un cap inventat în dreptunghiul grupului de grinzi (între tijele lui, dincolo de capete)
	for (const Gr of GROUPS) {
		const ph = invented.filter((q) => q.x >= Gr.stems[0] && q.x <= Gr.stems[Gr.stems.length - 1] && (Gr.dir > 0 ? q.y > Gr.from && q.y <= Gr.to : q.y < Gr.from && q.y >= Gr.to));
		check(!ph.length, `${deg}°: niciun cap între grinzile grupului ${Gr.name}${ph.length ? ' — ' + ph.map((q) => q.tag).join('; ') : ''}`);
	}
	const missing = HEADS.filter((H) => !matched.has(hk(H)));
	const m1 = missing.filter((H) => !D11.has(hk(H))), m2 = missing.filter((H) => D11.has(hk(H)));
	console.log(`    (în afara S1-A) capete pe alterații: ${onAcc.join('; ') || '–'} · alte capete inventate: ${invented.filter((q) => !GROUPS.some((Gr) => q.x >= Gr.stems[0] && q.x <= Gr.stems[Gr.stems.length - 1] && (Gr.dir > 0 ? q.y > Gr.from && q.y <= Gr.to : q.y < Gr.from && q.y >= Gr.to))).map((q) => q.tag).join('; ') || '–'}`);
	console.log(`    (în afara S1-A) capete desenate negăsite: ${m1.map((H) => `(${H.x}, poz ${H.pos}, portativul ${H.st + 1})`).join('; ') || '–'}`);
	console.log(`    (S1-B · D11) capete lipite găsite: ${4 - m2.length} din 4${m2.length ? ' — lipsă: ' + m2.map((H) => `(${H.x}, poz ${H.pos})`).join('; ') : ''}`);
	// semnalele nucleului, pentru raport
	const sig = new Map();
	for (const s of G.signals || []) sig.set(s.kind, (sig.get(s.kind) || 0) + 1);
	console.log(`    semnale: ${[...sig].map(([k, n]) => `${k} ×${n}`).join(', ') || '–'}`);
	return G;
}

console.log('\n[1] partitura tipografică prin motorul C++');
run(0);
run(19);
console.log(fails ? `\n${fails} verificări au eșuat` : '\nToate verificările au trecut');
process.exitCode = fails ? 1 : 0;
