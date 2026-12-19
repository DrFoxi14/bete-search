/* IDSR · partitura tipografică din test/relations.js (0° și 19°) prin motorul C++17 (Straturile 1–3, nucleul CP3).
   test/relations.js rulează doar motorul JS (înghețat); aici aceeași imagine trece prin port/cpp17/build/idsr, iar
   verificările privesc numai ce dă nucleul C++: portativele, capetele, tijele, grinzile și semnalele.
     [0] Stratul 1 · funcții pure: build/loop_check (colțul unei bucle închise de schelet, skeleton.cpp)
     [1] partitura la 0° și 19°: fără `rânduri-atinse`, fiecare grindă desenată pe toate tijele ei, niciun cap inventat
     [2] vârful comun (P-SYM1): pozitiv pe scene ale corpusului de simboluri (steaguri, chei), negativ pe note și acorduri
     [3] inelul cu bară (RBAR) și bucla de contur (SENSD), runda F8d: pozitiv pe corpus, negativ pe note și acorduri
     [4] portativele din imagine (sprint MUSCIMA): pozitiv P10d#5, negativ pagina de stres 26 × 1 și partitura de la [1]
     [5] tija din grindă (sprint MUSCIMA): pozitiv F1.mână-rapid.2, negativ partitura de la [1] și cele 39 de scene PT
     [6] tija curată cu cap prin gol (sprint MUSCIMA): pozitiv F10.tipar-greu.2 + F7.mână-rapid.1, negativ ca la [5]
     [7] o tijă pe o parte · [8] bara prin geometrie + candidat-tijă · [9] inelul traversat (sprint MUSCIMA)
     [10] capul prin gol, bucata separată (sprint MUSCIMA): pozitiv scena desenată aici (4 pătrimi cu capul-liniuță
          despărțit de tijă), negativ geamănul ei (liniuța alături), partitura de la [1] și cele 39 de scene PT
   [11] vârful cu cârlig, sensul răsturnat, b7 „cap-posibil” (sprint MUSCIMA): scene desenate aici cu gemenii lor,
          negativ partitura de la [1] (cu metrul) și cele 39 de scene PT
   [12] ordinea pe linie în portativele din imagine (sprint MUSCIMA): pozitiv linia din mijloc cu goluri de hârtie (și o
          pauză doime pe ea), negativ aceeași scenă fără goluri și un fragment de-a lungul unei linii continue
   [13] capul lipit și capul în afara portativului (sprint MUSCIMA): pozitiv 4 pătrimi cu capul-liniuță lipit de vârf și o
          notă înaintea liniilor, negativ gemenii (steag, trăsătură lungă), partitura de la [1] și cele 39 de scene PT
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
	Object.defineProperty(G, 'drawnFound', { value: matched, enumerable: false }); // (la [9]: capetele goale desenate rămân găsite)
	Object.defineProperty(G, 'graph', { value: r.res.graph, enumerable: false }); // (la [15]: cerneala simbolurilor)
	Object.defineProperty(G, 'mus', { value: mus, enumerable: false });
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
const G0 = run(0), G19 = run(19);

// ------------------------------------------------------------------ [2] Stratul 3 · vârful comun (P-SYM1)
// Regula: o regiune pe care ≥ 2 candidați de tijă se TERMINĂ, plecând de aceeași parte după normala portativului, nu e cap
// (un cap poartă cel mult o tijă pe o parte). Judecata e doar adevărul scenei (votul cernelii, ca în corpus-l4.js).
//   POZITIV — martori din corpusul de simboluri (test/corpus/gen.js, adevărul scris înainte de rulare), fiecare cu petele
//   lui declarate prin simbolurile adevărate care le fac (etichetele generatorului: T<n> tija notei n, F<n>.<k> steagurile
//   ei, Q… cheia): joncțiunea tijă–steag (F2) ori capătul comun al trăsăturilor unei chei (F8f fa, F8d do de mână).
//   (a) pe fiecare pată declarată e emis un semnal `vârf-comun` ale cărui trăsături sunt toate cerneala ei — afară de
//   petele tijă + steag a căror tijă e acum citită (maratonul #2, interiorul rândului: bucata liniei care îi atingea vârful
//   intră în rând): (a′) o tijă detectată e cerneala ei și poartă un cap adevărat; (b) orice semnal
//   `vârf-comun` numește doar cerneală care NU e a unui cap și nu numește capete sau tije; (c) niciun cap detectat nu stă pe
//   cerneala unei pete declarate (fără regulă: capul fals al joncțiunii — verificarea nu depinde de semnal); (d) fiecare
//   bară detectată e o bară adevărată (F8d: coloana cheii do, eliberată de pată, devenea bară fără păstrarea regiunii).
//   (Blocul 2 al sprintului, symbols.cpp) Pe o pată de cheie pe care cheia e recunoscută în imagine (`sym`), trăsăturile ei
//   sunt ale simbolului și nu mai intră în vârful comun: (a) cere atunci simbolul de felul declarat, cu toată cerneala
//   muchiilor lui pe pată (cheile nerecunoscute rămân la vârful comun).
//   NEGATIV — note reale și acorduri pe portativ: partitura de la [1] (0° și 19°: terța și secunda din acord, grinzile,
//   alterațiile) și cele 39 de scene de bază ale Pen Test-ului (acordurile P8 / C1, capetele goale, grinzile — doar rulate
//   aici; matricea și baseline-ul Pen Test-ului nu se ating): niciun semnal `vârf-comun`.
console.log('\n[2] Stratul 3 · vârful comun (P-SYM1): pozitiv pe corpusul de simboluri, negativ pe note reale și acorduri');
{
	const GEN = require('./corpus/gen.js');
	const PS = require('./pentest-scenes.js');
	const VC_POS = [
		{ id: 'F2.tipar-curat.1', at: [['Tm1n8.5', 'Fm1n8.5']], read: ['Tm1n8.5'] },
		{ id: 'F2.tipar-curat.2', at: [['Fm0n15.5']] },
		{ id: 'F2.tipar-greu.0', at: [['Tm1n8.5', 'Fm1n8.5'], ['Fm0n19']], read: ['Tm1n8.5'] },
		{ id: 'F2.mână-rapid.2', at: [['Tm0n19', 'Fm0n19']], read: ['Tm0n19'] },
		{ id: 'F8f.tipar-greu.0', at: [['Qm0c1.8']], sym: 'cheie-fa' },
		{ id: 'F8d.mână-rapid.2', at: [['Qm0c2']], sym: 'cheie-do' },
	];
	const inCusp = (tag, P) => P.some((p) => tag === p || tag.startsWith(p + '.'));
	const cusps = (G) => (G.signals || []).filter((s) => s.kind === 'vârf-comun');
	const byId = new Map(GEN.list().map((s) => [s.id, s]));
	const pos = VC_POS.map((w) => Object.assign(byId.get(w.id).make(), { at: w.at, sym: w.sym, read: w.read || [] }));
	const ptl = PS.list().map((s) => s.make());
	const out = EC.runBatch([
		...pos.map((s) => ({ id: s.id, image: { gray: s.gray, width: s.w, height: s.h }, meter: '4/4' })),
		...ptl.map((s) => ({ id: 'PT-' + s.truth.id, image: { gray: s.gray, width: s.w, height: s.h } })),
	]);
	const seg = (x1, y1, x2, y2, n = 20) => { const p = []; for (let k = 0; k <= n; k++) p.push([x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n]); return p; };
	for (const scn of pos) {
		const r = out.get(scn.id);
		if (!r || !r.ok) { check(false, `${scn.id}: motorul C++ a dat eroare: ${r ? r.error : 'fără răspuns'}`); continue; }
		const G = r.relations, gr = r.res.graph, T = scn.truth;
		const headTags = new Set(T.heads.map((h) => h.tag));
		// votul cernelii: simbolul adevărat cu cele mai multe puncte (filtrat), și câte puncte are
		const vote = (pts, ok) => {
			const cnt = new Map();
			for (const [x, y] of pts) for (const s of T.symbols) if (ok(s.tag) && scn.cv.has(s.tag, x, y)) cnt.set(s.tag, (cnt.get(s.tag) || 0) + 1);
			let t = null, n = 0;
			for (const [k, v] of cnt) if (v > n || (v === n && k < t)) { t = k; n = v; }
			return [t, n];
		};
		// fiecare semnal: trăsăturile lui → simbolul adevărat al cernelii fiecăreia (null: niciunul)
		const sig = cusps(G).map((s) => ({ s, tags: s.strokes.map((z) => {
			const u = (G.unexplained || []).find((x) => x.kind === 'trăsătură' && x.id === z);
			if (!u) return null;
			const pts = [];
			for (const e of u.edges) pts.push(...gr.edges[e].points);
			return vote(pts, (k) => !k.startsWith('L'))[0];
		}) }));
		// (a) pe fiecare pată declarată, un semnal ale cărui trăsături sunt toate cerneala ei
		for (const P of scn.at) {
			if (scn.sym) {
				// cheia recunoscută în imagine: simbolul de felul declarat, cu cerneala tuturor muchiilor lui pe pată
				const sy = (G.symbols || []).filter((y) => y.kind === scn.sym), pts = [];
				for (const y of sy) for (const e of y.edges) pts.push(...gr.edges[e].points);
				const off = pts.filter(([x, yy]) => { const [t] = vote([[x, yy]], (k) => !k.startsWith('L')); return t && !inCusp(t, P); }).length;
				check(sy.length === 1 && pts.length > 0 && !off, `${scn.id}: ${scn.sym} pe pata ${P.join(' + ')} (${sy.length} simboluri, ${pts.length} puncte, ${off} pe altă cerneală)`);
				continue;
			}
			const rd = P.find((p) => scn.read.includes(p));
			if (rd) {
				// (a′) tija petei e citită (interiorul rândului, maratonul #2): o tijă detectată e cerneala ei și poartă un cap
				// adevărat; joncțiunea e partea ei liberă, nu mai e vârf comun (capul fals rămâne verificat la (c))
				//  (votul pe vecinătatea 3 × 3 a coardei: tija sintetică înclinată e subțire, coarda dreaptă o atinge în puține puncte)
				const near3 = (P) => { const q = []; for (const [x, y] of P) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) q.push([x + dx, y + dy]); return q; };
				const vs = G.stems.map((t) => { const [vt] = vote(near3(seg(t.x1, t.y1, t.x2, t.y2)), (k) => !k.startsWith('L')); return { t, vt }; }).filter((x) => x.vt === rd);
				const okH = vs.filter((x) => (x.t.heads || []).some((hid) => { const h = G.heads.find((q) => q.id === hid); if (!h) return false; const [vh] = vote([[h.x, h.y]], (k) => !k.startsWith('L')); return vh && headTags.has(vh); }));
				check(vs.length === 1 && okH.length === 1, `${scn.id}: tija ${rd} citită, cu un cap adevărat (${vs.map((x) => '#' + x.t.id + ' capete ' + JSON.stringify(x.t.heads)).join('; ') || 'nicio tijă'})`);
				continue;
			}
			const hit = sig.filter((x) => x.tags.length >= 2 && x.tags.every((t) => t && inCusp(t, P)));
			check(hit.length === 1, `${scn.id}: vârf-comun pe pata ${P.join(' + ')} (${hit.length ? hit.map((x) => `trăsăturile [${x.s.strokes.join(', ')}] → ${x.tags.join(', ')}`).join('; ') : 'niciun semnal'})`);
		}
		// (b) orice semnal: cerneala numită nu e a unui cap; nu numește capete sau tije
		for (const { s, tags } of sig) {
			const lbl = `${scn.id}: vârf-comun pe trăsăturile [${s.strokes.join(', ')}] (${tags.map((t) => t || '?').join(', ')})`;
			check(tags.every((t) => t && !headTags.has(t)), `${lbl}: cerneala lor nu e a niciunui cap`);
			check(!(s.heads || []).length && !(s.stems || []).length, `${lbl}: nu numește capete sau tije (heads ${JSON.stringify(s.heads)}, stems ${JSON.stringify(s.stems)})`);
		}
		// (c) niciun cap detectat pe cerneala unei pete declarate (discul de ½ S din jurul centrului, votul cernelii)
		const onCusp = [];
		for (const h of G.heads) {
			const R = 0.5 * T.S, P = [];
			for (let a = -R; a <= R; a += 0.5) for (let b = -R; b <= R; b += 0.5) if (a * a + b * b <= R * R) P.push([h.x + a, h.y + b]);
			const [t] = vote(P, (k) => !k.startsWith('L'));
			if (t && !headTags.has(t) && scn.at.some((A) => inCusp(t, A))) onCusp.push(`#${h.id} → ${t}`);
		}
		check(!onCusp.length, `${scn.id}: niciun cap fals pe petele declarate (${G.heads.length} capete detectate, ${T.heads.length} adevărate)${onCusp.length ? ' — ' + onCusp.join('; ') : ''}`);
		// (d) fiecare bară detectată e o bară adevărată (≥ 30% din punctele coardei în cerneala ei)
		const falseBars = [];
		for (const b of G.barlines || []) { const P = seg(b.x1, b.y1, b.x2, b.y2), [t, n] = vote(P, (k) => k.startsWith('B')); if (!t || n < 0.3 * P.length) falseBars.push(`#${b.id}`); }
		check(!falseBars.length, `${scn.id}: nicio bară falsă (${(G.barlines || []).length} detectate, ${T.bars.length} adevărate)${falseBars.length ? ' — ' + falseBars.join(', ') : ''}`);
	}
	// negativ: note reale și acorduri
	for (const [deg, G] of [[0, G0], [19, G19]]) if (G) check(!cusps(G).length, `partitura ${deg}° (note, acorduri, grinzi, alterații): 0 semnale vârf-comun (${cusps(G).length})`);
	let n = 0, chordHeads = 0, bad = [];
	for (const s of ptl) {
		const r = out.get('PT-' + s.truth.id);
		if (!r || !r.ok) { bad.push(`${s.truth.id}: ${r ? r.error : 'fără răspuns'}`); continue; }
		const k = cusps(r.relations).length;
		n += k; if (k) bad.push(`${s.truth.id}: ${k}`);
		chordHeads += s.truth.heads.filter((h) => h.chord).length;
	}
	check(!bad.length && chordHeads > 0, `Pen Test, cele ${ptl.length} de scene de bază (${chordHeads} de capete în acorduri): 0 semnale vârf-comun (${n})${bad.length ? ' — ' + bad.join('; ') : ''}`);
}
// ------------------------------------------------------------------ [3] Stratul 3 · inelul cu bară (RBAR) și SENSD
// RBAR: un inel folosit drept cap, a cărui latură împarte muchii cu o trăsătură citită ca bară de măsură, poartă semnalul
// `inel-cu-bară`, iar Stratul 4 nu dă citire evenimentului tijei lui. Judecata e adevărul scenei (votul cernelii).
//   POZITIV — martorii corpusului de simboluri: hârtia dintre bara de început și coloana cheii (do: F8d; sol: F8s), închisă
//   de bucăți de rând. (a) exact un semnal; (b) capul numit nu stă pe cerneala unui cap adevărat; (c) evenimentul tijei lui
//   n-are durată și are `why` `inel-cu-bară`; (d) F8d.tipar-greu.0: măsura 0 nu afirmă (fără semnal: `parțială 2`, minciuna).
//   (Blocul 2, symbols.cpp) Pe F8s.tipar-curat.0 cheia sol e recunoscută în imagine: hârtia ei închisă de bara de început
//   e acum o regiune a simbolului, nu un cap — niciun semnal `inel-cu-bară`, fiecare cap
//   detectat e cerneala unui cap adevărat, măsura `dovedit`. Martorul RBAR rămâne F8d.tipar-greu.0 (cheia do nerecunoscută).
//   NEGATIV — partitura de la [1] (0° / 19°) și cele 39 de scene de bază ale Pen Test-ului (P8#4: doimea de peniță pe linie,
//   P8#5: acordul gol): niciun semnal `inel-cu-bară`.
// SENSD: o tijă cu regiuni la ambele capete rămâne (`sens-tijă-nedecis`) numai dacă regiunile sunt distincte; aceeași regiune
//   la ambele capete e o bucată din conturul ei. Martorul: F8f.tipar-greu.1 (conturul capului peste linie): nicio tijă
//   SENS, fiecare tijă detectată e cerneala unei tije adevărate, măsura notelor `dovedit` (ori oprită de b7: punctul cheii
//   fa e o masă de mărimea unui cap, neexplicată — verdictul împiedicat rămâne `dovedit`; cu cheia fa recunoscută în
//   imagine, coada ei nu mai e bară și măsura notelor e prima). Ne-vacuitate: SENS rămâne pe F2
//   (F2.tipar-greu.0; pe F2.tipar-curat.0 bucla steag–tijă e acum inel-traversat, la [9]).
console.log('\n[3] Stratul 3 · inelul cu bară (RBAR) și bucla de contur (SENSD), runda F8d');
{
	const GEN = require('./corpus/gen.js');
	const PS = require('./pentest-scenes.js');
	const RB_POS = ['F8d.tipar-greu.0']; // (F8d.tipar-greu.2 / F8d.mână-îngrijit.0: hârtia cheii do e acum inel-traversat, la [9])
	const SD = 'F8f.tipar-greu.1', SENS_ON = 'F2.tipar-greu.0', RB_SYM = 'F8s.tipar-curat.0';
	const CLAIMS = new Set(['dovedit', 'consistent', 'rezolvat-prin-ecuație', 'rezolvat-prin-tuplet-implicit', 'parțială', 'ambiguu']);
	const byId = new Map(GEN.list().map((s) => [s.id, s]));
	const sc = [...RB_POS, SD, SENS_ON, RB_SYM].map((id) => byId.get(id).make());
	const ptl = PS.list().map((s) => s.make());
	const out = EC.runBatch([
		...sc.map((s) => ({ id: s.id, image: { gray: s.gray, width: s.w, height: s.h }, meter: '4/4' })),
		...ptl.map((s) => ({ id: 'PT-' + s.truth.id, image: { gray: s.gray, width: s.w, height: s.h } })),
	]);
	const kindOf = (G, k) => (G.signals || []).filter((s) => s.kind === k);
	const vote = (scn, pts, ok) => {
		const cnt = new Map();
		for (const [x, y] of pts) for (const s of scn.truth.symbols) if (ok(s.tag) && scn.cv.has(s.tag, x, y)) cnt.set(s.tag, (cnt.get(s.tag) || 0) + 1);
		let t = null, n = 0;
		for (const [k, v] of cnt) if (v > n || (v === n && k < t)) { t = k; n = v; }
		return t;
	};
	const disc = (x, y, R) => { const P = []; for (let a = -R; a <= R; a += 0.5) for (let b = -R; b <= R; b += 0.5) if (a * a + b * b <= R * R) P.push([x + a, y + b]); return P; };
	const seg = (x1, y1, x2, y2, n = 20) => { const p = []; for (let k = 0; k <= n; k++) p.push([x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n]); return p; };
	const get = (id) => { const r = out.get(id); if (!r || !r.ok) { check(false, `${id}: motorul C++ a dat eroare: ${r ? r.error : 'fără răspuns'}`); return null; } return r; };
	for (const scn of sc.slice(0, RB_POS.length)) {
		const r = get(scn.id);
		if (!r) continue;
		const G = r.relations, B = r.brain, T = scn.truth;
		const headTags = new Set(T.heads.map((h) => h.tag));
		const sg = kindOf(G, 'inel-cu-bară');
		check(sg.length === 1 && sg[0].heads.length === 1, `${scn.id}: un semnal inel-cu-bară cu un cap (${JSON.stringify(sg.map((s) => s.heads))})`);
		for (const s of sg) for (const h of s.heads) {
			const H = G.heads.find((x) => x.id === h);
			const t = H ? vote(scn, disc(H.x, H.y, 0.5 * T.S), (k) => !k.startsWith('L')) : '?';
			check(H && !headTags.has(t), `${scn.id}: capul #${h} al semnalului nu e cerneala unui cap adevărat (votul: ${t || 'hârtie'})`);
			const ev = (B.events || []).filter((e) => (e.heads || []).includes(h));
			check(ev.length > 0 && ev.every((e) => e.duration === null && (e.why || []).includes('inel-cu-bară')), `${scn.id}: evenimentul capului #${h} n-are citire (${JSON.stringify(ev.map((e) => [e.id, e.duration, e.why]))})`);
			for (const e of ev) { const M = (B.measures || [])[e.measure]; if (M) check(!CLAIMS.has(M.verdict), `${scn.id}: măsura ${e.measure} a capului #${h} nu afirmă (${M.verdict})`); }
		}
	}
	for (const [deg, G] of [[0, G0], [19, G19]]) if (G) check(!kindOf(G, 'inel-cu-bară').length, `partitura ${deg}° (note, acorduri, grinzi, alterații): 0 semnale inel-cu-bară`);
	{
		const bad = [];
		let n = 0;
		for (const s of ptl) {
			const r = out.get('PT-' + s.truth.id);
			if (!r || !r.ok) { bad.push(`${s.truth.id}: ${r ? r.error : 'fără răspuns'}`); continue; }
			const k = kindOf(r.relations, 'inel-cu-bară').length;
			n += k; if (k) bad.push(`${s.truth.id}: ${k}`);
		}
		check(!bad.length && ptl.some((s) => s.truth.id === 'P8#4') && ptl.some((s) => s.truth.id === 'P8#5'), `Pen Test, cele ${ptl.length} de scene de bază (P8#4, P8#5 incluse): 0 semnale inel-cu-bară (${n})${bad.length ? ' — ' + bad.join('; ') : ''}`);
	}
	{
		const scn = sc[RB_POS.length], r = get(scn.id);
		if (r) {
			const G = r.relations, B = r.brain;
			check(!kindOf(G, 'sens-tijă-nedecis').length, `${SD}: nicio tijă SENS (bucla conturului capului peste linie nu e tijă)`);
			const notStem = G.stems.filter((t) => { const v = vote(scn, seg(t.x1, t.y1, t.x2, t.y2), (k) => !k.startsWith('L')); return !(v && v.startsWith('T')); });
			check(!notStem.length, `${SD}: fiecare tijă detectată e cerneala unei tije adevărate (${G.stems.length} tije${notStem.length ? '; altfel: ' + notStem.map((t) => '#' + t.id).join(', ') : ''})`);
			// măsura notelor: cea a evenimentelor cu capete (cu cheia fa recunoscută, coada ei nu mai e bară: prima măsură)
			const ms = [...new Set((B.events || []).filter((e) => (e.heads || []).length).map((e) => e.measure))];
			const M = ms.length === 1 ? (B.measures || [])[ms[0]] : null;
			// (b7, sprint MUSCIMA) punctul cheii fa e o masă de mărimea unui cap, neexplicată: măsura poate fi oprită de b7 —
			// verdictul împiedicat rămâne „dovedit” (costul cunoscut al regulii, nu o regresie a citirii)
			check(M && (M.verdict === 'dovedit' || (M.verdict === 'incomplet' && M.rule === 'b7' && M.blocked === 'dovedit')), `${SD}: măsura notelor (${ms.join(', ')}) dovedit, ori oprită de b7 cu verdictul împiedicat dovedit (${M ? M.verdict + (M.rule ? ' ' + M.rule + ' ← ' + M.blocked : '') : 'lipsă'})`);
		}
		const r2 = get(SENS_ON);
		if (r2) check(kindOf(r2.relations, 'sens-tijă-nedecis').length > 0, `${SENS_ON}: SENS rămâne activ (${kindOf(r2.relations, 'sens-tijă-nedecis').length} semnale sens-tijă-nedecis)`);
	}
	{
		// hârtia cheii sol recunoscute: regiune a simbolului, nu cap
		const scn = sc[sc.length - 1], r = get(RB_SYM);
		if (r) {
			const G = r.relations, B = r.brain, T = scn.truth;
			const headTags = new Set(T.heads.map((h) => h.tag));
			const sy = kindOf(G, 'simbol').filter((x) => x.symbol === 'cheie-sol');
			check(sy.length === 1 && (G.symbols || []).length === 1, `${RB_SYM}: cheia sol recunoscută (${(G.symbols || []).map((x) => x.kind).join(', ')})`);
			check(!kindOf(G, 'inel-cu-bară').length, `${RB_SYM}: niciun semnal inel-cu-bară (hârtia cheii nu e cap)`);
			const notHead = G.heads.filter((h) => !headTags.has(vote(scn, disc(h.x, h.y, 0.5 * T.S), (k) => !k.startsWith('L'))));
			check(G.heads.length === T.heads.length && !notHead.length, `${RB_SYM}: fiecare cap detectat e cerneala unui cap adevărat (${G.heads.length} / ${T.heads.length}${notHead.length ? '; altfel: ' + notHead.map((h) => '#' + h.id).join(', ') : ''})`);
			const M = (B.measures || [])[0];
			check(B.measures.length === 1 && M.verdict === 'dovedit', `${RB_SYM}: măsura ${M ? M.verdict : 'lipsă'} (dovedit)`);
		}
	}
}
// ------------------------------------------------------------------ [4] Stratul 2 · portativele din imagine (sprint MUSCIMA)
// staffImage + fuseImageStaves: θ din energia adimensională a proiecției cernelii, 5 linii echidistante în rulările pe
// normală (t, D calibrate pe pagină), fuziunea cu candidații grafului (direcția lor la ≤ 6° de cea a imaginii; altfel
// imaginea nu se folosește), absorbția trăsăturilor din bandă fără vârf liber în interiorul portativului.
//   POZITIV — P10d#5 (două portative, Mensurstrich: graful nu le găsea): portativele adevărate, cu semnalul
//   `portativ-din-imagine`. NEGATIV — pagina de stres 26 × 1 (latura scurtă a paginii nu câștigă θ: energia e raportată la
//   întinderea proiecției): 26 de portative; imaginea doar completează rândurile grafului (maratonul #2: interiorul
//   rândului primește bucățile subțiri ale liniei — `completat`, nimic scos; înainte, niciun semnal), iar portativele ei
//   sunt cele 26; partitura de la [1] (0° / 19°): 2 portative, niciun portativ `nou` din imagine.
console.log('\n[4] Stratul 2 · portativele din imagine (staffImage + fuseImageStaves)');
{
	const PS = require('./pentest-scenes.js');
	const pos = PS.p10().find((s) => s.id === 'P10d#5').make();
	const neg = PS.stress().find((s) => s.id === 'P10s#26x1').make();
	const out = EC.runBatch([
		{ id: 'pos', image: { gray: pos.gray, width: pos.w, height: pos.h } },
		{ id: 'neg', image: { gray: neg.gray, width: neg.w, height: neg.h } },
	]);
	const img = (G) => (G.staffSignals || []).filter((s) => s.kind === 'portativ-din-imagine');
	const rp = out.get('pos'), rn = out.get('neg');
	if (!rp || !rp.ok) check(false, `P10d#5: motorul C++ a dat eroare: ${rp ? rp.error : 'fără răspuns'}`);
	else {
		const G = rp.relations;
		check(G.staves.length === pos.truth.staves.length, `P10d#5: ${pos.truth.staves.length} portative (${G.staves.length})`);
		check(img(G).length > 0, `P10d#5: semnalul portativ-din-imagine (${img(G).map((s) => s.action).join(', ') || '–'})`);
	}
	if (!rn || !rn.ok) check(false, `P10s#26x1: motorul C++ a dat eroare: ${rn ? rn.error : 'fără răspuns'}`);
	else {
		const G = rn.relations;
		check(G.staves.length === 26, `P10s#26x1: 26 de portative (${G.staves.length})`);
		// (interiorul rândului · maratonul #2) imaginea, cu θ-ul ei, poate doar COMPLETA rândurile grafului cu bucățile subțiri
		// ale liniei din interior (niciun portativ nou ori fără rânduri, nicio trăsătură scoasă), iar portativele ei sunt cele 26
		const IMG = (G.staffSignals || []).filter((s) => s.kind === 'portative-imagine');
		check(img(G).every((s) => s.action === 'completat' && s.dropped === 0) && IMG.every((s) => s.staves === 26),
			`P10s#26x1: imaginea doar completează rândurile (${img(G).map((s) => `${s.action} +${s.added} −${s.dropped}`).join(', ') || 'niciun semnal'}; portative-imagine ${IMG.map((s) => s.staves + ' la θ ' + s.thetaDeg + '°').join(', ') || '–'})`);
	}
	for (const [deg, G] of [[0, G0], [19, G19]]) if (G) {
		const nou = img(G).filter((s) => s.action === 'nou');
		check(G.staves.length === 2 && !nou.length, `${deg}°: 2 portative, niciun portativ nou din imagine (${G.staves.length}, nou ${nou.length})`);
	}
}

// ------------------------------------------------------------------ [5] Stratul 3 · tija din grindă (sprint MUSCIMA, Blocul 3)
// Un candidat de tijă fără regiune, prins la UN capăt de o grindă care leagă capete de tije de aceeași parte, cu o masă la
// ≤ ½ S de celălalt capăt (golul de hârtie tijă–cap), e tijă cu acel cap; semnalul `tijă-din-grindă` {stems, heads}.
//   POZITIV — F1.mână-rapid.2 (grupul de șaisprezecimi de mână, tija ruptă de cap): un semnal; tija lui e cerneala unei
//   tije adevărate (T…), capul lui e cerneala unui cap adevărat (C…), tija poartă grinzi. Judecata: votul cernelii.
//   NEGATIV — partitura de la [1] (0° / 19°: grinzi, alterații, acorduri) și cele 39 de scene de bază ale Pen Test-ului:
//   niciun semnal (acolo tijele își ating capetele).
console.log('\n[5] Stratul 3 · tija din grindă (gol de hârtie tijă–cap)');
{
	const GEN = require('./corpus/gen.js');
	const PS = require('./pentest-scenes.js');
	const scn = GEN.list().find((s) => s.id === 'F1.mână-rapid.2').make();
	const ptl = PS.list().map((s) => s.make());
	const out = EC.runBatch([
		{ id: scn.id, image: { gray: scn.gray, width: scn.w, height: scn.h }, meter: '4/4' },
		...ptl.map((s) => ({ id: 'PT-' + s.truth.id, image: { gray: s.gray, width: s.w, height: s.h } })),
	]);
	const sig = (G) => (G.signals || []).filter((s) => s.kind === 'tijă-din-grindă');
	const vote = (pts, ok) => {
		const cnt = new Map();
		for (const [x, y] of pts) for (const s of scn.truth.symbols) if (ok(s.tag) && scn.cv.has(s.tag, x, y)) cnt.set(s.tag, (cnt.get(s.tag) || 0) + 1);
		let t = null, n = 0;
		for (const [k, v] of cnt) if (v > n || (v === n && k < t)) { t = k; n = v; }
		return t;
	};
	const r = out.get(scn.id);
	if (!r || !r.ok) check(false, `${scn.id}: motorul C++ a dat eroare: ${r ? r.error : 'fără răspuns'}`);
	else {
		const G = r.relations, k = sig(G);
		check(k.length === 1 && k[0].stems.length === 1 && k[0].heads.length === 1, `${scn.id}: un semnal tijă-din-grindă cu o tijă și un cap (${JSON.stringify(k.map((x) => [x.stems, x.heads]))})`);
		if (k.length) {
			const t = G.stems.find((q) => q.id === k[0].stems[0]), h = G.heads.find((q) => q.id === k[0].heads[0]);
			const seg = []; for (let i = 0; i <= 20; i++) seg.push([t.x1 + (t.x2 - t.x1) * i / 20, t.y1 + (t.y2 - t.y1) * i / 20]);
			const vt = vote(seg, (g) => !g.startsWith('L')), vh = vote([[h.x, h.y]], (g) => !g.startsWith('L'));
			check(vt && /^T/.test(vt), `${scn.id}: tija #${t.id} e cerneala unei tije adevărate (votul: ${vt})`);
			check(vh && /^C/.test(vh), `${scn.id}: capul #${h.id} e cerneala unui cap adevărat (votul: ${vh})`);
			check(t.beamCount > 0 && t.heads.includes(h.id), `${scn.id}: tija #${t.id} poartă grinzi (${t.beamCount}) și capul #${h.id}`);
		}
	}
	for (const [deg, G] of [[0, G0], [19, G19]]) if (G) check(!sig(G).length, `${deg}°: niciun semnal tijă-din-grindă (${sig(G).length})`);
	let n = 0;
	const bad = [];
	for (const s of ptl) { const q = out.get('PT-' + s.truth.id); if (!q || !q.ok) continue; const c = sig(q.relations).length; n += c; if (c) bad.push(`${s.truth.id}: ${c}`); }
	check(!bad.length, `Pen Test, cele ${ptl.length} de scene de bază: 0 semnale tijă-din-grindă (${n})${bad.length ? ' — ' + bad.join('; ') : ''}`);
}

// ------------------------------------------------------------------ [6] Stratul 3 · tija curată cu cap prin gol (sprint MUSCIMA)
// Un candidat de tijă fără regiune, curat (în interior îl ating doar rândurile), cu o masă de mărimea unui cap (raza
// discului înscris ≥ 0,2 S) la ≤ ½ S de exact un capăt, care e vârf liber: tijă cu acel cap; semnalul `tijă-curată-gol`.
//   POZITIV — F10.tipar-greu.2 (măsura 0 devine `dovedit`; din gaura 2, împiedicată de b7 cu verdictul împiedicat `dovedit`) și F7.mână-rapid.1: un semnal, tija = cerneala unei tije
//   adevărate (T…), capul = cerneala unui cap adevărat (C…). NEGATIV — partitura de la [1] și cele 39 de scene PT: 0.
//   (Limita cunoscută, doar raportată: F3 tipar — punctul de staccato lângă arcul deschis al unui cap gol.)
console.log('\n[6] Stratul 3 · tija curată cu cap prin gol');
{
	const GEN = require('./corpus/gen.js');
	const PS = require('./pentest-scenes.js');
	const POS = ['F10.tipar-greu.2', 'F7.mână-rapid.1'], SZ = 'F1.tipar-greu.0';
	const sc = GEN.list().filter((s) => POS.includes(s.id) || s.id === SZ || s.id.startsWith('F3.tipar')).map((s) => s.make());
	const ptl = PS.list().map((s) => s.make());
	const out = EC.runBatch([
		...sc.map((s) => ({ id: s.id, image: { gray: s.gray, width: s.w, height: s.h }, meter: '4/4' })),
		...ptl.map((s) => ({ id: 'PT-' + s.truth.id, image: { gray: s.gray, width: s.w, height: s.h } })),
	]);
	const sig = (G) => (G.signals || []).filter((s) => s.kind === 'tijă-curată-gol');
	const vote = (scn, pts, ok) => {
		const cnt = new Map();
		for (const [x, y] of pts) for (const s of scn.truth.symbols) if (ok(s.tag) && scn.cv.has(s.tag, x, y)) cnt.set(s.tag, (cnt.get(s.tag) || 0) + 1);
		let t = null, n = 0;
		for (const [k, v] of cnt) if (v > n || (v === n && k < t)) { t = k; n = v; }
		return t;
	};
	let f3 = 0, gb = 0;
	for (const scn of sc) {
		const r = out.get(scn.id);
		if (!r || !r.ok) { check(false, `${scn.id}: motorul C++ a dat eroare: ${r ? r.error : 'fără răspuns'}`); continue; }
		const G = r.relations, k = sig(G);
		// (sensul din grindă) fiecare cap decis prin colțul grinzii de la celălalt capăt e cerneala unui cap adevărat
		for (const z of (G.signals || []).filter((x) => x.kind === 'sens-din-grindă')) {
			gb++;
			for (const hid of z.heads) { const h = G.heads.find((q) => q.id === hid); const vh = h ? vote(scn, [[h.x, h.y]], (g) => !g.startsWith('L')) : null; check(vh && /^C/.test(vh), `${scn.id}: sens-din-grindă, tija #${z.stems[0]} — capul #${hid} e un cap adevărat (${vh})`); }
		}
		if (scn.id === SZ) {
			// SENS-mărime, martorul pozitiv: la capătul grinzii stă celula închisă de grindă și de tijele vecine (inel atins de
			// alt candidat), nu un cap; capul decis e cerneala unui cap adevărat (C…)
			const zs = (G.signals || []).filter((x) => x.kind === 'sens-din-mărime');
			check(zs.length >= 1, `${SZ}: semnale sens-din-mărime (${zs.length})`);
			for (const z of zs) { const h = G.heads.find((q) => q.id === z.heads[0]); const vh = h ? vote(scn, [[h.x, h.y]], (g) => !g.startsWith('L')) : null; check(vh && /^C/.test(vh), `${SZ}: tija #${z.stems[0]} — capul #${z.heads[0]} e un cap adevărat (${vh})`); }
			continue;
		}
		if (!POS.includes(scn.id)) { f3 += k.length; continue; }
		check(k.length === 1 && k[0].stems.length === 1 && k[0].heads.length === 1, `${scn.id}: un semnal tijă-curată-gol cu o tijă și un cap (${JSON.stringify(k.map((x) => [x.stems, x.heads]))})`);
		if (!k.length) continue;
		const t = G.stems.find((q) => q.id === k[0].stems[0]), h = G.heads.find((q) => q.id === k[0].heads[0]);
		const seg = []; for (let i = 0; i <= 20; i++) seg.push([t.x1 + (t.x2 - t.x1) * i / 20, t.y1 + (t.y2 - t.y1) * i / 20]);
		const vt = vote(scn, seg, (g) => !g.startsWith('L')), vh = vote(scn, [[h.x, h.y]], (g) => !g.startsWith('L'));
		check(vt && /^T/.test(vt) && vh && /^C/.test(vh), `${scn.id}: tija #${t.id} e o tijă adevărată (${vt}), capul #${h.id} un cap adevărat (${vh})`);
		// (gaura 2, 2026-12-18) marcajele de articulație de sub portativ, mase de mărimea unui cap (cap-posibil), sunt acum ale
		// portativului: măsura e împiedicată de b7, verdictul împiedicat rămâne „dovedit” (costul cunoscut, nu o regresie a citirii)
		if (scn.id === 'F10.tipar-greu.2') { const M = (r.brain.measures || [])[0]; check(M && (M.verdict === 'dovedit' || (M.verdict === 'incomplet' && M.rule === 'b7' && M.blocked === 'dovedit')), `${scn.id}: măsura 0 dovedit, ori împiedicată de b7 cu verdictul împiedicat dovedit (${M ? M.verdict + (M.rule ? '/' + M.rule + '→' + M.blocked : '') : 'lipsă'})`); }
	}
	console.log(`    (sensul din grindă) corpusul de simboluri: ${gb} semnale sens-din-grindă, toate pe capete adevărate`);
	console.log(`    (limita cunoscută) F3 tipar: ${f3} semnale tijă-curată-gol (punctul de staccato lângă arcul deschis al unui cap gol; măsurile rămân neafirmate)`);
	for (const [deg, G] of [[0, G0], [19, G19]]) if (G) check(!sig(G).length, `${deg}°: niciun semnal tijă-curată-gol (${sig(G).length})`);
	let n = 0;
	const bad = [];
	for (const s of ptl) { const q = out.get('PT-' + s.truth.id); if (!q || !q.ok) continue; const c = sig(q.relations).length; n += c; if (c) bad.push(`${s.truth.id}: ${c}`); }
	check(!bad.length, `Pen Test, cele ${ptl.length} de scene de bază: 0 semnale tijă-curată-gol (${n})${bad.length ? ' — ' + bad.join('; ') : ''}`);
	// SENS-mărime: o tijă cu regiuni la ambele capete, dintre care exact unul are mărimea unui cap (inel propriu ori masă cu
	// raza înscrisă ≥ 0,2 S), își decide sensul. Pozitiv: F1.tipar-greu.0 (mai sus); negativ: partitura și cele 39 de PT.
	const sz = (G) => (G.signals || []).filter((x) => x.kind === 'sens-din-mărime').length;
	let nz = 0;
	for (const s of ptl) { const q = out.get('PT-' + s.truth.id); if (q && q.ok) nz += sz(q.relations); }
	check(!nz && (!G0 || !sz(G0)) && (!G19 || !sz(G19)), `partitura 0° / 19° și cele ${ptl.length} de scene PT: 0 semnale sens-din-mărime (${nz})`);
	// sensul din grindă: negativ pe partitură și pe cele 39 de PT (capetele lor tipărite au tije curate)
	const sg = (G) => (G.signals || []).filter((x) => x.kind === 'sens-din-grindă').length;
	let ng = 0;
	for (const s of ptl) { const q = out.get('PT-' + s.truth.id); if (q && q.ok) ng += sg(q.relations); }
	check(!ng && (!G0 || !sg(G0)) && (!G19 || !sg(G19)), `partitura 0° / 19° și cele ${ptl.length} de scene PT: 0 semnale sens-din-grindă (${ng})`);
	// talia: capul despicat ambiguu fără talie devine un cap (cap-fără-talie, alternativa „acord”); capetele lipite
	// desenate ale scenelor PT au talie — rămân cap-sau-acord (Pen Test identic), 0 semnale cap-fără-talie
	const ft = (G) => (G.signals || []).filter((x) => x.kind === 'cap-fără-talie');
	let nt = 0, bad2 = [];
	for (const s of ptl) { const q = out.get('PT-' + s.truth.id); if (q && q.ok) { const k = ft(q.relations); nt += k.length; if (k.length) bad2.push(s.truth.id); } }
	check(!nt && (!G0 || !ft(G0).length) && (!G19 || !ft(G19).length), `partitura 0° / 19° și cele ${ptl.length} de scene PT: 0 semnale cap-fără-talie (${nt})${bad2.length ? ' — ' + bad2.join(', ') : ''}`);
	for (const G of [G0, G19]) if (G) for (const x of ft(G)) check(x.heads.length === 1 && x.readings[0] === 'un cap' && x.alternatives[0].reading === 'acord', 'cap-fără-talie: un cap, alternativa acord');
}

// ------------------------------------------------------------------ [7] Stratul 3 · o tijă pe o parte (sprint MUSCIMA)
// Un cap poartă cel mult o tijă pe o parte (după normala portativului): o regiune la care ≥ 2 tije își au capătul liber de
// aceeași parte nu e cap; tijele nu se păstrează (semnalul `tije-pe-aceeași-parte`).
//   POZITIV — F8s.tipar-curat.2: bucla cheii sol (un inel) cu două trăsături care pleacă de aceeași parte: un semnal;
//   „măsura” dinaintea primei bare, făcută doar din cheie, dispare. NEGATIV — partitura de la [1] și cele 39 de scene PT: 0 semnale.
console.log('\n[7] Stratul 3 · o tijă pe o parte');
{
	const GEN = require('./corpus/gen.js');
	const PS = require('./pentest-scenes.js');
	const scn = GEN.list().find((s) => s.id === 'F8s.tipar-curat.2').make();
	const ptl = PS.list().map((s) => s.make());
	const out = EC.runBatch([
		{ id: scn.id, image: { gray: scn.gray, width: scn.w, height: scn.h }, meter: '4/4' },
		...ptl.map((s) => ({ id: 'PT-' + s.truth.id, image: { gray: s.gray, width: s.w, height: s.h } })),
	]);
	const sig = (G) => (G.signals || []).filter((s) => s.kind === 'tije-pe-aceeași-parte');
	const r = out.get(scn.id);
	if (!r || !r.ok) check(false, `${scn.id}: motorul C++ a dat eroare: ${r ? r.error : 'fără răspuns'}`);
	else {
		const k = sig(r.relations);
		// (bucla rămâne „cap” doar prin trăsătura care pleacă de partea cealaltă — tot cerneala cheii; vârful comun nu e aici)
		check(k.length === 1 && k[0].strokes.length === 2, `${scn.id}: un semnal tije-pe-aceeași-parte cu 2 trăsături (${JSON.stringify(k.map((x) => [x.strokes, x.heads]))})`);
		const ms = (r.brain && r.brain.measures) || [];
		check(ms.length === 1 && ms[0].bounds === 'închisă', `${scn.id}: o singură măsură, cea închisă între bare (${ms.map((m) => m.bounds).join(', ')})`);
	}
	for (const [deg, G] of [[0, G0], [19, G19]]) if (G) check(!sig(G).length, `${deg}°: niciun semnal tije-pe-aceeași-parte (${sig(G).length})`);
	let n = 0;
	const bad = [];
	for (const s of ptl) { const q = out.get('PT-' + s.truth.id); if (!q || !q.ok) continue; const c = sig(q.relations).length; n += c; if (c) bad.push(`${s.truth.id}: ${c}`); }
	check(!bad.length, `Pen Test, cele ${ptl.length} de scene de bază: 0 semnale tije-pe-aceeași-parte (${n})${bad.length ? ' — ' + bad.join('; ') : ''}`);
}

// ------------------------------------------------------------------ [8] Stratul 3 · bara prin geometria rândurilor + candidat-tijă (sprint MUSCIMA)
// (a) O trăsătură transversală cu capetele LIBERE (doar rânduri la capete) ale cărei poziții pe portativ trec monoton de la un
//     spațiu exterior la celălalt (|poz| între 1,5 și 2,5) e bară chiar dacă incidența nu vede toate cele 5 rânduri.
//     POZITIV — F1.tipar-curat.0 și F7.tipar-curat.0: toate cele 3 bare adevărate, fiecare pe cerneala unei bare.
//     (limita cunoscută) F8f.mână-rapid.1: coada cheii fa, cu capetele libere, citită bară (măsura dinaintea ei: gol).
// (b) Un candidat de tijă rămas neexplicat (izolat, curat, capetele libere, unul în hârtie) are clasa `candidat-tijă`;
//     Stratul 4 nu afirmă măsura pe care o acoperă (regula b6): poate fi tija unei note necitite.
//     POZITIV — F8d.tipar-greu.2: măsura 0 incomplet/b6 (împiedicat: dovedit) cu un element candidat-tijă (o bucată a
//     cheii do — costul cunoscut, fără modulul de chei; martorul vechi, bucata cheii fa din F8f.mână-îngrijit.2, e citit de la
//     [10] ca notă cu cap prin gol, măsura rămâne incompletă). NEGATIV — cele 39 de scene PT: nicio măsură b6.
console.log('\n[8] Stratul 3 · bara prin geometrie + candidat-tijă');
{
	const GEN = require('./corpus/gen.js');
	const PS = require('./pentest-scenes.js');
	const ids = ['F1.tipar-curat.0', 'F7.tipar-curat.0', 'F8d.tipar-greu.2', 'F8f.mână-rapid.1'];
	const sc = ids.map((id) => GEN.list().find((s) => s.id === id).make());
	const ptl = PS.list().map((s) => s.make());
	const out = EC.runBatch([
		...sc.map((s) => ({ id: s.id, image: { gray: s.gray, width: s.w, height: s.h }, meter: '4/4' })),
		...ptl.map((s) => ({ id: 'PT-' + s.truth.id, image: { gray: s.gray, width: s.w, height: s.h }, meter: s.truth.meter || '4/4' })),
	]);
	const vote = (scn, pts, ok) => {
		const cnt = new Map();
		for (const [x, y] of pts) for (const s of scn.truth.symbols) if (ok(s.tag) && scn.cv.has(s.tag, Math.round(x), Math.round(y))) cnt.set(s.tag, (cnt.get(s.tag) || 0) + 1);
		let t = null, n = 0;
		for (const [k, v] of cnt) if (v > n || (v === n && k < t)) { t = k; n = v; }
		return t;
	};
	for (const scn of sc.slice(0, 2)) {
		const r = out.get(scn.id);
		if (!r || !r.ok) { check(false, `${scn.id}: motorul C++ a dat eroare: ${r ? r.error : 'fără răspuns'}`); continue; }
		const bars = r.relations.barlines;
		const tags = bars.map((b) => { const seg = []; for (let i = 0; i <= 20; i++) seg.push([b.x1 + (b.x2 - b.x1) * i / 20, b.y1 + (b.y2 - b.y1) * i / 20]); return vote(scn, seg, (g) => !g.startsWith('L')); });
		check(bars.length === scn.truth.bars.length && tags.every((t) => t && /^B/.test(t)) && new Set(tags).size === tags.length, `${scn.id}: ${bars.length}/${scn.truth.bars.length} bare, fiecare pe o bară adevărată (${tags.join(', ')})`);
	}
	{
		const scn = sc[2], r = out.get(scn.id);
		if (!r || !r.ok) check(false, `${scn.id}: motorul C++ a dat eroare: ${r ? r.error : 'fără răspuns'}`);
		else {
			const M = (r.brain.measures || [])[0];
			const ci = M ? M.unexplained.filter((u) => u.class === 'candidat-tijă') : [];
			check(M && M.verdict === 'incomplet' && M.rule === 'b6' && M.blocked === 'dovedit' && ci.length >= 1, `${scn.id}: măsura 0 incomplet/b6 (împiedicat ${M ? M.blocked : '-'}), ${ci.length} element(e) candidat-tijă`);
			const L3 = r.relations.unexplained.filter((u) => u.class === 'candidat-tijă');
			const gr = r.res.graph;
			const who = L3.map((u) => { const pts = []; for (const e of u.edges) for (const p of gr.edges[e].points) pts.push(p); return vote(scn, pts, (g) => !g.startsWith('L')); });
			console.log(`    (costul cunoscut) ${scn.id}: candidat-tijă pe ${who.join(', ')} (cheia do nu are încă modul)`);
		}
	}
	{
		const scn = sc[3], r = out.get(scn.id);
		check(r && r.ok && r.relations.barlines.length === scn.truth.bars.length, `${scn.id}: coada cheii Fa nu adaugă o bară`);
	}
	const bad = [];
	let nc = 0;
	for (const s of ptl) {
		const q = out.get('PT-' + s.truth.id); if (!q || !q.ok) continue;
		nc += q.relations.unexplained.filter((u) => u.class === 'candidat-tijă').length;
		if (((q.brain && q.brain.measures) || []).some((m) => m.rule === 'b6')) bad.push(s.truth.id);
	}
	check(!bad.length, `Pen Test, cele ${ptl.length} de scene de bază: nicio măsură b6 (${nc} elemente candidat-tijă)${bad.length ? ' — ' + bad.join(', ') : ''}`);
}

// ------------------------------------------------------------------ [9] Stratul 3 · inelul traversat (sprint MUSCIMA)
// Un inel din care cerneala a ≥ 2 candidați de tijă distincți pleacă de ambele părți (după normala portativului) nu e cap
// gol (semnalul `inel-traversat`, fără capete). POZITIV — corpusul de simboluri: bemolul (F7.tipar-greu.0), hârtia
// cheii do (F8d.tipar-greu.2, F8d.mână-îngrijit.0), buclele steag–tijă (F2.tipar-curat.0) (becarul de pe F7.tipar-greu.1
// e acum recunoscut din imagine ca simbol, la [15]):
// fiecare semnal fără capete, iar cerneala trăsăturilor lui nu e a unui cap. NEGATIV — partitura de la [1] (0° / 19°):
// toate capetele goale desenate rămân găsite (la 19° semnalul scoate un cap inventat); cele 39 de scene PT (P6b: tija care
// depășește capul gol; C1: acordurile gravate): 0 semnale.
console.log('\n[9] Stratul 3 · inelul traversat');
{
	const GEN = require('./corpus/gen.js');
	const PS = require('./pentest-scenes.js');
	const POS = ['F7.tipar-greu.0', 'F8d.tipar-greu.2', 'F8d.mână-îngrijit.0', 'F2.tipar-curat.0'];
	const sc = POS.map((id) => GEN.list().find((s) => s.id === id).make());
	const ptl = PS.list().map((s) => s.make());
	const out = EC.runBatch([
		...sc.map((s) => ({ id: s.id, image: { gray: s.gray, width: s.w, height: s.h }, meter: '4/4' })),
		...ptl.map((s) => ({ id: 'PT-' + s.truth.id, image: { gray: s.gray, width: s.w, height: s.h } })),
	]);
	const sig = (G) => (G.signals || []).filter((s) => s.kind === 'inel-traversat');
	for (const scn of sc) {
		const r = out.get(scn.id);
		if (!r || !r.ok) { check(false, `${scn.id}: motorul C++ a dat eroare: ${r ? r.error : 'fără răspuns'}`); continue; }
		const k = sig(r.relations), gr = r.res.graph;
		const edgesOf = new Map(r.relations.unexplained.filter((u) => u.kind === 'trăsătură').map((u) => [u.id, u.edges]));
		const heads = new Set(scn.truth.heads.map((h) => h.tag));
		const inkOf = (x) => {
			const cnt = new Map();
			for (const z of x.strokes) for (const e of edgesOf.get(z) || []) for (const [px, py] of gr.edges[e].points) for (const sy of scn.truth.symbols) if (!sy.tag.startsWith('L') && scn.cv.has(sy.tag, Math.round(px), Math.round(py))) cnt.set(sy.tag, (cnt.get(sy.tag) || 0) + 1);
			let t = null, n = 0;
			for (const [q, v] of cnt) if (v > n || (v === n && q < t)) { t = q; n = v; }
			return t;
		};
		const tags = k.map(inkOf);
		check(k.length >= 1 && k.every((x) => !x.heads.length && x.strokes.length >= 2) && tags.every((t) => t && !heads.has(t)), `${scn.id}: ${k.length} semnal(e) inel-traversat, fără capete, pe cerneala ${tags.join(', ')}`);
	}
	// partitura: semnalul poate scoate un cap inventat (19°: hârtia de lângă capul (590, −1) al portativului 2, cu tija în jos
	// și două steaguri), dar niciun cap gol desenat nu se pierde
	// (capetele goale (140, −1,5) și (90, 0,5) lipsesc și fără semnal, la 0°: limita de la [1]) — niciun cap gol desenat
	// negăsit nu stă lângă (≤ 2 spații) cerneala unui semnal
	const hollow = HEADS.filter((H) => H.hollow);
	for (const [deg, G] of [[0, G0], [19, G19]]) if (G) {
		const A = score(deg);
		const ue = new Map(G.unexplained.filter((u) => u.kind === 'trăsătură').map((u) => [u.id, u]));
		const at = [];
		for (const x of sig(G)) for (const z of x.strokes) { const u = ue.get(z); if (u) at.push(A.back((u.box[0] + u.box[2]) / 2, (u.box[1] + u.box[3]) / 2)); }
		const lost = hollow.filter((H) => !G.drawnFound.has(hk(H)) && at.some(([x, y]) => Math.hypot(x - H.x, y - H.y) <= 2 * SP));
		check(!lost.length, `partitura ${deg}°: ${sig(G).length} semnal(e) inel-traversat, niciun cap gol desenat pierdut lângă ele${lost.length ? ' — ' + lost.map(hk).join('; ') : ''}`);
	}
	let n = 0;
	const bad = [];
	for (const s of ptl) { const q = out.get('PT-' + s.truth.id); if (!q || !q.ok) continue; const c = sig(q.relations).length; n += c; if (c) bad.push(`${s.truth.id}: ${c}`); }
	check(!bad.length, `Pen Test, cele ${ptl.length} de scene de bază: 0 semnale inel-traversat (${n})${bad.length ? ' — ' + bad.join('; ') : ''}`);
}

// ------------------------------------------------------------------ [10] Stratul 3 · capul prin gol: bucata separată (sprint MUSCIMA)
// Un candidat de tijă curat, cu vârf liber, își ia capul într-o BUCATĂ separată de cerneală (componentă fără rânduri, pe o
// singură poziție care își acoperă treapta: ½ ≤ |Δpoz| < 1, mai mică decât tija) aflată în întregime DINCOLO de vârf pe axa
// tijei, la un gol mai scurt decât tija, reciproc cea mai apropiată (semnalul `cap-prin-gol`).
//   POZITIV — scena desenată aici (S = 24 px, mina 2,5 px): 4 pătrimi cu capul-liniuță despărțit de tijă printr-un gol de
//   hârtie (2 cu tija în sus, 2 în jos): 4 semnale, 4 capete pline pe pozițiile desenate, fiecare cu tija lui, măsura
//   dovedit (4/4). NEGATIV — geamănul ei: aceleași liniuțe, dar ALĂTURI de o verticală (becarul, legato-ul, litera de lângă
//   un cap), nu în prelungirea ei: 0 semnale, 0 capete; partitura de la [1] (0° / 19°) și cele 39 de scene PT: 0 semnale.
//   (costul cunoscut) corpusul: coada cheii fa tăiată de linia de jos (F8f.mână-îngrijit.2) și accentul de deasupra barei
//   inițiale scurte (F10.mână-rapid.1) — notă falsă, măsura rămâne incompletă (a2), nicio afirmație.
console.log('\n[10] Stratul 3 · capul prin gol (bucata separată)');
{
	const NOTES = [[130, 0.5, -1], [220, -0.5, -1], [310, -1.5, 1], [400, -0.5, 1]]; // [x, poz, sensul tijei: −1 sus, +1 jos]
	const gapScene = (beside) => {
		const W = 520, H = 280, S = 24, pw = 2.5, g = new Float32Array(W * H).fill(1);
		const seg = (ax, ay, bx, by) => {
			const x0 = Math.floor(Math.min(ax, bx) - pw), x1 = Math.ceil(Math.max(ax, bx) + pw), y0 = Math.floor(Math.min(ay, by) - pw), y1 = Math.ceil(Math.max(ay, by) + pw);
			const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
			for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
				const t = L2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0, d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
				const c = Math.max(0, Math.min(1, pw / 2 + 0.5 - d));
				if (c > 0) g[y * W + x] = Math.min(g[y * W + x], 1 - c);
			}
		};
		const yOf = (p) => 140 + S * p;
		for (let k = -2; k <= 2; k++) seg(40, yOf(k), 480, yOf(k));
		seg(40, yOf(-2), 40, yOf(2)); seg(480, yOf(-2), 480, yOf(2));
		for (const [x, p, dir] of NOTES) {
			const y = yOf(p), hx = 5, hy = 6.5; // liniuța: de la (x − 5, y + 6,5) la (x + 5, y − 6,5)
			seg(x - hx, y + hy, x + hx, y - hy);
			if (!beside) { const sx = dir < 0 ? x + hx + 1 : x - hx - 1; if (dir < 0) seg(sx, y - hy - 10, sx, y - hy - 82); else seg(sx, y + hy + 10, sx, y + hy + 82); }
			else { const sx = dir < 0 ? x + hx + 12 : x - hx - 12; seg(sx, y + 40, sx, y - 40); }
		}
		return { gray: g, width: W, height: H };
	};
	const PS = require('./pentest-scenes.js');
	const ptl = PS.list().map((s) => s.make());
	const out = EC.runBatch([
		{ id: 'gap', image: gapScene(false), meter: '4/4' },
		{ id: 'beside', image: gapScene(true), meter: '4/4' },
		...ptl.map((s) => ({ id: 'PT-' + s.truth.id, image: { gray: s.gray, width: s.w, height: s.h } })),
	]);
	const sig = (G) => (G.signals || []).filter((s) => s.kind === 'cap-prin-gol');
	{
		const r = out.get('gap');
		if (!r || !r.ok) check(false, `scena capului prin gol: motorul C++ a dat eroare: ${r ? r.error : 'fără răspuns'}`);
		else {
			const G = r.relations, k = sig(G);
			const want = NOTES.map(([x, p]) => `${x}:${p}`).sort().join(' ');
			const got = G.heads.map((h) => `${Math.round(h.x / 10) * 10}:${h.pos}`).sort().join(' ');
			check(k.length === 4, `scena desenată: ${k.length} semnale cap-prin-gol (trebuie 4)`);
			check(G.heads.length === 4 && got === want && G.heads.every((h) => !h.hollow && h.stems.length === 1), `scena desenată: capete ${got} (desenat ${want}), toate pline, fiecare cu o tijă`);
			const M = (r.brain.measures || [])[0];
			check(r.brain.measures.length === 1 && M.verdict === 'dovedit', `scena desenată: măsura ${M ? M.verdict : '-'} (4 pătrimi în 4/4: dovedit)`);
		}
	}
	{
		const r = out.get('beside');
		if (!r || !r.ok) check(false, `geamănul: motorul C++ a dat eroare: ${r ? r.error : 'fără răspuns'}`);
		else check(!sig(r.relations).length && !r.relations.heads.length, `geamănul (liniuța alături de verticală, nu în prelungire): ${sig(r.relations).length} semnale, ${r.relations.heads.length} capete`);
	}
	for (const [deg, G] of [[0, G0], [19, G19]]) if (G) check(!sig(G).length, `partitura ${deg}°: 0 semnale cap-prin-gol (${sig(G).length})`);
	let n = 0;
	const bad = [];
	for (const s of ptl) { const q = out.get('PT-' + s.truth.id); if (!q || !q.ok) continue; const c = sig(q.relations).length; n += c; if (c) bad.push(`${s.truth.id}: ${c}`); }
	check(!bad.length, `Pen Test, cele ${ptl.length} de scene de bază: 0 semnale cap-prin-gol (${n})${bad.length ? ' — ' + bad.join('; ') : ''}`);
}

// ------------------------------------------------------------------ [11] Stratul 3 + 4 · vârful cu cârlig, sensul răsturnat, b7
// (vârful cu cârlig) vârful liber al tijei din regula capului prin gol admite cârligul peniței: o trăsătură moartă care atinge
//   vârful și rămâne pe treapta ei (întinderea pozițiilor pe portativ < ½, adică sub un pas). POZITIV — scena de la [10] cu o
//   liniuță de-a curmezișul fiecărui vârf (serif-ul aterizării peniței): 4 semnale cap-prin-gol, capetele desenate, măsura
//   dovedit. NEGATIV — geamănul: o trăsătură care schimbă treapta taie vârful: 0 semnale, 0 capete.
// (sensul răsturnat) o tijă ale cărei regiuni sunt toate pete mai mici decât un cap (raza înscrisă < 0,2 S) ia capul prin gol
//   de dincolo de vârful ei liber; petele rămân neexplicate (semnalul `cap-prin-gol-sens`). POZITIV — pata de r = 4 px
//   (S = 24) la capătul depărtat al fiecărei tije: 4 semnale, capetele pe liniuțele desenate, măsura nu afirmă (petele
//   neexplicate stau pe tije: a2). NEGATIV — geamănul cu pata de mărimea unui cap (r = 7 px): 0 semnale, capul rămâne pata.
// (b7) o masă neexplicată de mărimea unui cap (raza înscrisă ≥ 0,2 S, nu colț ori vârf comun) poartă clasa `cap-posibil` și
//   oprește orice afirmație a măsurii ei. POZITIV — 4 pătrimi desenate în 4/4 + o pată de cap fără tijă: o masă cap-posibil,
//   măsura incomplet b7 cu verdictul împiedicat dovedit. NEGATIV — geamănul fără pată: dovedit, 0 cap-posibil; partitura de la
//   [1] (0° / 19°, metrul 4/4) și cele 39 de scene PT: 0 semnale cap-prin-gol-sens, 0 mase cap-posibil, 0 măsuri b7.
console.log('\n[11] Stratul 3 + 4 · vârful cu cârlig, sensul răsturnat, b7 „cap-posibil”');
{
	const W = 520, H = 280, S = 24, pw = 2.5;
	const canvas = () => {
		const g = new Float32Array(W * H).fill(1);
		const seg = (ax, ay, bx, by) => {
			const x0 = Math.floor(Math.min(ax, bx) - pw), x1 = Math.ceil(Math.max(ax, bx) + pw), y0 = Math.floor(Math.min(ay, by) - pw), y1 = Math.ceil(Math.max(ay, by) + pw);
			const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
			for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
				const t = L2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0, d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
				const c = Math.max(0, Math.min(1, pw / 2 + 0.5 - d));
				if (c > 0) g[y * W + x] = Math.min(g[y * W + x], 1 - c);
			}
		};
		const ell = (cx, cy, rx, ry, rot) => { // elipsă plină (cap plin ori pată)
			const c = Math.cos(rot), sn = Math.sin(rot), R = Math.max(rx, ry) + 2;
			for (let y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++) for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
				const u = (x - cx) * c + (y - cy) * sn, v = -(x - cx) * sn + (y - cy) * c;
				const cov = Math.max(0, Math.min(1, (1 - Math.hypot(u / rx, v / ry)) * Math.min(rx, ry) + 0.5));
				if (cov > 0) g[y * W + x] = Math.min(g[y * W + x], 1 - cov);
			}
		};
		const yOf = (p) => 140 + S * p;
		for (let k = -2; k <= 2; k++) seg(40, yOf(k), 480, yOf(k));
		seg(40, yOf(-2), 40, yOf(2)); seg(480, yOf(-2), 480, yOf(2));
		return { seg, ell, yOf, img: { gray: g, width: W, height: H } };
	};
	const NOTES = [[130, 0.5, -1], [220, -0.5, -1], [310, -1.5, 1], [400, -0.5, 1]]; // ca la [10]: [x, poz, sensul tijei]
	// tip: 'serif' (cârligul pe treaptă) | 'slash' (trăsătura care schimbă treapta) | null; blob: raza petei de la capătul depărtat
	const gapScene = (tip, blob) => {
		const D = canvas();
		for (const [x, p, dir] of NOTES) {
			const y = D.yOf(p), hx = 5, hy = 6.5, sx = dir < 0 ? x + hx + 1 : x - hx - 1;
			const tipY = dir < 0 ? y - hy - 10 : y + hy + 10, farY = dir < 0 ? y - hy - 82 : y + hy + 82;
			D.seg(x - hx, y + hy, x + hx, y - hy);
			D.seg(sx, tipY, sx, farY);
			if (tip === 'serif') D.seg(sx - 5, tipY, sx + 5, tipY);
			if (tip === 'slash') D.seg(sx - 7, tipY - 13 * dir, sx + 7, tipY + 13 * dir);
			if (blob) D.ell(sx, farY, blob, blob, 0);
		}
		return D.img;
	};
	const b7Scene = (withBlob) => {
		const D = canvas();
		for (const [x, p] of [[110, 0.5], [190, -0.5], [270, 0], [350, 0.5]]) { const y = D.yOf(p); D.ell(x, y, 7.5, 5.5, -0.35); D.seg(x + 6.5, y - 2, x + 6.5, y - 72); }
		if (withBlob) D.ell(420, D.yOf(1), 7.5, 5.5, -0.35);
		return D.img;
	};
	const { score } = require('./relations.js');
	const PS = require('./pentest-scenes.js');
	const ptl = PS.list().map((s) => s.make());
	const P = [0, 19].map((deg) => [deg, score(deg)]);
	const out = EC.runBatch([
		{ id: 'serif', image: gapScene('serif', 0), meter: '4/4' },
		{ id: 'slash', image: gapScene('slash', 0), meter: '4/4' },
		{ id: 'flip', image: gapScene(null, 4), meter: '4/4' },
		{ id: 'noflip', image: gapScene(null, 7), meter: '4/4' },
		{ id: 'b7', image: b7Scene(true), meter: '4/4' },
		{ id: 'b7twin', image: b7Scene(false), meter: '4/4' },
		...P.map(([deg, A]) => ({ id: 'p' + deg, image: { gray: A.g, width: A.w, height: A.h }, meter: '4/4' })),
		...ptl.map((s) => ({ id: 'PT-' + s.truth.id, image: { gray: s.gray, width: s.w, height: s.h } })),
	]);
	const get = (id, what) => { const r = out.get(id); if (!r || !r.ok) { check(false, `${what}: motorul C++ a dat eroare: ${r ? r.error : 'fără răspuns'}`); return null; } return r; };
	const sig = (G, k) => (G.signals || []).filter((s) => s.kind === k);
	const capPos = (G) => (G.unexplained || []).filter((u) => u.class === 'cap-posibil');
	const want = NOTES.map(([x, p]) => `${x}:${p}`).sort().join(' ');
	const got = (G) => G.heads.map((h) => `${Math.round(h.x / 10) * 10}:${h.pos}`).sort().join(' ');
	const mv = (M) => M ? M.verdict + (M.rule ? ` ${M.rule} ← ${M.blocked}` : '') : '-';
	{
		const r = get('serif', 'vârful cu cârlig');
		if (r) {
			const G = r.relations, M = (r.brain.measures || [])[0];
			check(sig(G, 'cap-prin-gol').length === 4, `vârful cu cârlig (liniuța pe treaptă de-a curmezișul vârfului): ${sig(G, 'cap-prin-gol').length} semnale cap-prin-gol (trebuie 4)`);
			check(G.heads.length === 4 && got(G) === want && G.heads.every((h) => !h.hollow && h.stems.length === 1), `vârful cu cârlig: capete ${got(G)} (desenat ${want}), toate pline, fiecare cu o tijă`);
			check(r.brain.measures.length === 1 && M.verdict === 'dovedit', `vârful cu cârlig: măsura ${mv(M)} (4 pătrimi în 4/4: dovedit)`);
		}
	}
	{
		const r = get('slash', 'geamănul vârfului');
		if (r) check(!sig(r.relations, 'cap-prin-gol').length && !r.relations.heads.length, `geamănul (trăsătura care schimbă treapta taie vârful): ${sig(r.relations, 'cap-prin-gol').length} semnale, ${r.relations.heads.length} capete`);
	}
	{
		const r = get('flip', 'sensul răsturnat');
		if (r) {
			const G = r.relations, k = sig(G, 'cap-prin-gol-sens');
			check(k.length === 4 && k.every((s) => s.stems.length === 1 && s.heads.length === 1 && s.masses.length >= 1 && s.masses.every((m) => (G.unexplained || []).some((u) => u.kind === 'masă' && u.id === m))), `sensul răsturnat (pata r = 4 px < 0,2 S la capătul depărtat): ${k.length} semnale cap-prin-gol-sens, fiecare cu tija, capul și pata lăsată neexplicată (trebuie 4)`);
			check(G.heads.length === 4 && got(G) === want && G.heads.every((h) => !h.hollow && h.stems.length === 1), `sensul răsturnat: capete ${got(G)} (desenat ${want}: liniuțele, nu petele)`);
			const CL = new Set(['dovedit', 'consistent', 'rezolvat-prin-ecuație', 'rezolvat-prin-tuplet-implicit', 'parțială', 'ambiguu']);
			check((r.brain.measures || []).every((M) => !CL.has(M.verdict)), `sensul răsturnat: nicio afirmație cu petele neexplicate pe tije (${(r.brain.measures || []).map(mv).join(', ')})`);
		}
	}
	{
		const r = get('noflip', 'geamănul sensului');
		if (r) {
			const G = r.relations;
			check(!sig(G, 'cap-prin-gol-sens').length && !sig(G, 'cap-prin-gol').length, `geamănul (pata de mărimea unui cap, r = 7 px): ${sig(G, 'cap-prin-gol-sens').length} semnale cap-prin-gol-sens, ${sig(G, 'cap-prin-gol').length} cap-prin-gol`);
			check(G.heads.length === 4 && G.heads.every((h) => !NOTES.some(([x, p]) => Math.abs(h.x - x) < 3 && h.pos === p)), `geamănul: capul rămâne pata (capete ${got(G)})`);
		}
	}
	{
		const r = get('b7', 'b7');
		if (r) {
			const M = (r.brain.measures || [])[0];
			check(capPos(r.relations).length === 1, `b7: pata de cap fără tijă e o masă cap-posibil (${capPos(r.relations).length})`);
			check(r.brain.measures.length === 1 && M.verdict === 'incomplet' && M.rule === 'b7' && M.blocked === 'dovedit', `b7: măsura ${mv(M)} (trebuie incomplet b7 ← dovedit)`);
		}
	}
	{
		const r = get('b7twin', 'geamănul b7');
		if (r) {
			const M = (r.brain.measures || [])[0];
			check(!capPos(r.relations).length && r.brain.measures.length === 1 && M.verdict === 'dovedit', `geamănul b7 (fără pată): măsura ${mv(M)}, ${capPos(r.relations).length} mase cap-posibil`);
		}
	}
	const neg = (id) => { const q = out.get(id); if (!q || !q.ok) return `${id}: ${q ? q.error : 'fără răspuns'}`; const a = sig(q.relations, 'cap-prin-gol-sens').length, b = capPos(q.relations).length, c = ((q.brain || {}).measures || []).filter((M) => M.rule === 'b7').length; return a || b || c ? `${id}: sens ${a}, cap-posibil ${b}, b7 ${c}` : null; };
	for (const [deg] of P) { const e = neg('p' + deg); check(!e, `partitura ${deg}° (metrul 4/4): 0 semnale cap-prin-gol-sens, 0 mase cap-posibil, 0 măsuri b7${e ? ' — ' + e : ''}`); }
	const bad = ptl.map((s) => neg('PT-' + s.truth.id)).filter(Boolean);
	check(!bad.length, `Pen Test, cele ${ptl.length} de scene de bază: 0 semnale cap-prin-gol-sens, 0 mase cap-posibil, 0 măsuri b7${bad.length ? ' — ' + bad.join('; ') : ''}`);
}

// ------------------------------------------------------------------ [12] Stratul 2 · ordinea pe linie (portativele din imagine)
// În banda unei linii a pieptenelui, un capăt nu e vârf liber când (a) bucata următoare a aceleiași linii îi stă în față
// peste un gol pe care nicio altă bucată din bandă nu-l acoperă (consecutive pe linie), ori (b) linia nu mai are nicio
// bucată dincolo de el (capătul liniei). POZITIV — un portativ (S = 24 px) cu linia din mijloc ruptă de două goluri de
// hârtie de 4 px (ca liniile tipărite din MUSCIMA, W-38) și, în a doua variantă, cu o pauză doime plină așezată pe ea:
// un portativ, rândurile pe liniile desenate, cele 4 capete citite (fără regulă: rândul din mijloc nu avea nicio bucată —
// `fără-rânduri`, 0 portative). NEGATIV — aceeași scenă fără goluri, cu pauza, și cu un fragment de 40 px la 3 px de o
// linie continuă (în bandă; capetele lui sunt acoperite de bucata liniei): rândurile rămân cele desenate.
console.log('\n[12] Stratul 2 · ordinea pe linie (portativele din imagine)');
{
	const W = 760, H = 220, S = 24, pw = 2.5;
	const yOf = (p) => 110 + S * p;
	const NOTES = [[110, 0.5], [180, -0.5], [560, 1], [640, 0]];
	const scene = (gaps, rest, frag) => {
		const g = new Float32Array(W * H).fill(1);
		const seg = (ax, ay, bx, by, w = pw) => {
			const x0 = Math.floor(Math.min(ax, bx) - w), x1 = Math.ceil(Math.max(ax, bx) + w), y0 = Math.floor(Math.min(ay, by) - w), y1 = Math.ceil(Math.max(ay, by) + w);
			const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
			for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
				const t = L2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0, d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
				const c = Math.max(0, Math.min(1, w / 2 + 0.5 - d));
				if (c > 0) g[y * W + x] = Math.min(g[y * W + x], 1 - c);
			}
		};
		for (let k = -2; k <= 2; k++) {
			if (k !== 0 || !gaps) { seg(40, yOf(k), 720, yOf(k), 2); continue; }
			const cuts = [40, ...gaps.flatMap((x) => [x - 2, x + 2]), 720];
			for (let i = 0; i < cuts.length; i += 2) seg(cuts[i], yOf(k), cuts[i + 1], yOf(k), 2);
		}
		if (frag) seg(frag[0], yOf(frag[2]) - frag[3], frag[1], yOf(frag[2]) - frag[3], 2);
		if (rest) for (let y = yOf(0) - 11; y <= yOf(0); y++) for (let x = rest; x <= rest + 30; x++) g[y * W + x] = 0; // pauza doime pe linie
		for (const [x, p] of NOTES) {
			const y = yOf(p);
			for (let a = -8; a <= 8; a++) for (let b = -6; b <= 6; b++) if ((a / 7.5) ** 2 + (b / 5.5) ** 2 <= 1) g[Math.round(y + b) * W + Math.round(x + a)] = 0;
			seg(x + 7, y - 1, x + 7, y - 70);
		}
		return { gray: g, width: W, height: H };
	};
	const cases = [['goluri', [250, 420], 0, null, true], ['goluri+pauză', [250, 420], 320, null, true], ['fără goluri, cu pauză', null, 320, null, false], ['fragment lângă linia 1', null, 0, [300, 340, -1, 3], false]];
	const out = EC.runBatch(cases.map(([id, gaps, rest, frag]) => ({ id, image: scene(gaps, rest, frag) })));
	const want = NOTES.map(([, p]) => p).sort((a, b) => a - b).join(',');
	for (const [id, , , , pos] of cases) {
		const r = out.get(id);
		if (!r || !r.ok) { check(false, `${id}: motorul C++ a dat eroare: ${r ? r.error : 'fără răspuns'}`); continue; }
		const G = r.relations, St = G.staves[0];
		const rows = St ? St.rows.map((w) => w.a + w.b * 380) : [];
		const okRows = G.staves.length === 1 && rows.every((v, k) => Math.abs(v - yOf(k - 2)) <= 0.5);
		const heads = G.heads.map((h) => h.pos).sort((a, b) => a - b).join(',');
		const noRows = [...(G.staffSignals || []), ...(G.signals || [])].some((s) => s.kind === 'portativ-din-imagine' && s.action === 'fără-rânduri');
		check(okRows && !noRows, `${pos ? 'POZITIV' : 'NEGATIV'} ${id}: ${G.staves.length} portativ(e), rândurile ${rows.map((v) => v.toFixed(1)).join(' ')} (desenat ${[-2, -1, 0, 1, 2].map(yOf).join(' ')})${noRows ? ', semnal fără-rânduri' : ''}`);
		check(heads === want, `${id}: capetele ${heads || '–'} (desenat ${want})`);
	}
}

// ------------------------------------------------------------------ [13] Stratul 3 · capul lipit, capul în afara portativului
// (capul lipit) un candidat curat fără regiune își ia capul în cerneala lipită de vârful lui: izolată în rest (capetele ei
//   ating doar rânduri), în întregime dincolo de vârf pe axa tijei, pe o singură poziție care își acoperă treapta
//   (½ ≤ |Δpoz| < 1), mai mică decât tija, plecând de la vârf, cu celelalte capete în hârtie (peretele buclei deschise a unui
//   cap gol se pierde în linia portativului: D9, fără citire — negativul ei e scena PT P4c). POZITIV — 4 pătrimi în 4/4 cu capul-liniuță LIPIT de vârful tijei (cotul
//   liniuță–tijă, fără masă): 4 semnale cap-lipit, capetele desenate, măsura dovedit. NEGATIV — geamănul STEAG: la vârf, o
//   trăsătură care se întoarce de-a lungul tijei (nu e dincolo de vârf); geamănul LUNG: trăsătura lipită schimbă mai mult de
//   o poziție (|Δpoz| ≥ 1): 0 semnale cap-lipit.
// (capul în afara portativului) POZITIV — o notă desenată înaintea începutului liniilor (ca bucla unei acolade): semnalul
//   cap-în-afara-portativului, niciun cap acolo. NEGATIV (ambele reguli) — partitura de la [1] (0° / 19°) și cele 39 de
//   scene PT: 0 semnale cap-lipit (nici cap-lipit-sens), 0 cap-în-afara-portativului.
console.log('\n[13] Stratul 3 · capul lipit, capul în afara portativului');
{
	const W = 520, H = 280, S = 24, pw = 2.5;
	const canvas = (x0 = 40) => {
		const g = new Float32Array(W * H).fill(1);
		const seg = (ax, ay, bx, by) => {
			const xa = Math.floor(Math.min(ax, bx) - pw), xb = Math.ceil(Math.max(ax, bx) + pw), ya = Math.floor(Math.min(ay, by) - pw), yb = Math.ceil(Math.max(ay, by) + pw);
			const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
			for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
				const t = L2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0, d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
				const c = Math.max(0, Math.min(1, pw / 2 + 0.5 - d));
				if (c > 0) g[y * W + x] = Math.min(g[y * W + x], 1 - c);
			}
		};
		const ell = (cx, cy, rx, ry, rot) => {
			const c = Math.cos(rot), sn = Math.sin(rot), R = Math.max(rx, ry) + 2;
			for (let y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++) for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
				const u = (x - cx) * c + (y - cy) * sn, v = -(x - cx) * sn + (y - cy) * c;
				const cov = Math.max(0, Math.min(1, (1 - Math.hypot(u / rx, v / ry)) * Math.min(rx, ry) + 0.5));
				if (cov > 0) g[y * W + x] = Math.min(g[y * W + x], 1 - cov);
			}
		};
		const yOf = (p) => 140 + S * p;
		for (let k = -2; k <= 2; k++) seg(x0, yOf(k), 480, yOf(k));
		seg(x0, yOf(-2), x0, yOf(2)); seg(480, yOf(-2), 480, yOf(2));
		return { seg, ell, yOf, img: { gray: g, width: W, height: H } };
	};
	const NOTES = [[130, 0.5, -1], [220, -0.5, -1], [310, -1.5, 1], [400, -0.5, 1]]; // [x, poz, sensul tijei]
	// kind: 'cap' (liniuța lipită de vârf) | 'steag' (trăsătura de la vârf se întoarce de-a lungul tijei) | 'lung' (trăsătura
	// lipită trece de o poziție)
	const attScene = (kind) => {
		const D = canvas();
		for (const [x, p, dir] of NOTES) {
			const y = D.yOf(p), hx = 8, hy = 7.5; // liniuța: mai lată decât înaltă (nu e ea însăși candidat), ~0,6 S pe normală
			const tx = dir < 0 ? x + hx : x - hx, ty = dir < 0 ? y - hy : y + hy; // vârful tijei = capătul liniuței
			const far = dir < 0 ? ty - 82 : ty + 82;
			D.seg(tx, ty, tx, far);
			if (kind === 'cap') D.seg(x - hx, y + hy, x + hx, y - hy);
			if (kind === 'steag') D.seg(tx, ty, tx + 9, ty + 16 * dir); // înapoi, spre celălalt capăt al tijei
			if (kind === 'lung') D.seg(tx, ty, tx - 2 * hx * (dir < 0 ? 1 : -1), ty - 30 * dir);
		}
		return D.img;
	};
	const spanScene = () => {
		const D = canvas(90);
		for (const [x, p] of [[150, 0.5], [230, -0.5], [310, 0], [390, 0.5]]) { const y = D.yOf(p); D.ell(x, y, 7.5, 5.5, -0.35); D.seg(x + 6.5, y - 2, x + 6.5, y - 72); }
		const y = D.yOf(1); D.ell(55, y, 7.5, 5.5, -0.35); D.seg(61.5, y - 2, 61.5, y - 72); // înaintea începutului liniilor (x0 = 90)
		return D.img;
	};
	const PS = require('./pentest-scenes.js');
	const ptl = PS.list().map((s) => s.make());
	const P = [0, 19].map((deg) => [deg, score(deg)]);
	const out = EC.runBatch([
		{ id: 'cap', image: attScene('cap'), meter: '4/4' },
		{ id: 'steag', image: attScene('steag'), meter: '4/4' },
		{ id: 'lung', image: attScene('lung'), meter: '4/4' },
		{ id: 'span', image: spanScene(), meter: '4/4' },
		...P.map(([deg, A]) => ({ id: 'p' + deg, image: { gray: A.g, width: A.w, height: A.h }, meter: '4/4' })),
		...ptl.map((s) => ({ id: 'PT-' + s.truth.id, image: { gray: s.gray, width: s.w, height: s.h } })),
	]);
	const get = (id, what) => { const r = out.get(id); if (!r || !r.ok) { check(false, `${what}: motorul C++ a dat eroare: ${r ? r.error : 'fără răspuns'}`); return null; } return r; };
	const sig = (G, k) => (G.signals || []).filter((s) => s.kind === k);
	const want = NOTES.map(([x, p]) => `${x}:${p}`).sort().join(' ');
	const got = (G) => G.heads.map((h) => `${Math.round(h.x / 10) * 10}:${h.pos}`).sort().join(' ');
	const mv = (M) => M ? M.verdict + (M.rule ? ` ${M.rule} ← ${M.blocked}` : '') : '-';
	{
		const r = get('cap', 'capul lipit');
		if (r) {
			const G = r.relations, M = (r.brain.measures || [])[0];
			check(sig(G, 'cap-lipit').length === 4, `capul lipit (liniuța lipită de vârful tijei, cot fără masă): ${sig(G, 'cap-lipit').length} semnale cap-lipit (trebuie 4)`);
			check(G.heads.length === 4 && got(G) === want && G.heads.every((h) => !h.hollow && h.stems.length === 1), `capul lipit: capete ${got(G)} (desenat ${want}), toate pline, fiecare cu o tijă`);
			check(r.brain.measures.length === 1 && M.verdict === 'dovedit', `capul lipit: măsura ${mv(M)} (4 pătrimi în 4/4: dovedit)`);
		}
	}
	for (const [id, what] of [['steag', 'geamănul steag (trăsătura de la vârf se întoarce de-a lungul tijei)'], ['lung', 'geamănul lung (trăsătura lipită trece de o poziție)']]) {
		const r = get(id, what);
		if (r) check(!sig(r.relations, 'cap-lipit').length, `${what}: ${sig(r.relations, 'cap-lipit').length} semnale cap-lipit, ${r.relations.heads.length} capete`);
	}
	{
		const r = get('span', 'capul în afara portativului');
		if (r) {
			const G = r.relations, k = sig(G, 'cap-în-afara-portativului');
			check(k.length === 1, `capul în afara portativului (nota înaintea începutului liniilor): ${k.length} semnale cap-în-afara-portativului (trebuie 1)`);
			check(G.heads.length === 4 && G.heads.every((h) => h.x > 90), `capul în afara portativului: ${G.heads.length} capete, toate pe portativ (${got(G)})`);
		}
	}
	const neg = (id) => { const q = out.get(id); if (!q || !q.ok) return `${id}: ${q ? q.error : 'fără răspuns'}`; const a = sig(q.relations, 'cap-lipit').length + sig(q.relations, 'cap-lipit-sens').length, b = sig(q.relations, 'cap-în-afara-portativului').length, c = sig(q.relations, 'cap-în-cot').length; return a || b || c ? `${id}: cap-lipit(-sens) ${a}, în afară ${b}, în cot ${c}` : null; };
	for (const [deg] of P) { const e = neg('p' + deg); check(!e, `partitura ${deg}°: 0 semnale cap-lipit / cap-lipit-sens, 0 cap-în-afara-portativului, 0 cap-în-cot${e ? ' — ' + e : ''}`); }
	const bad = ptl.map((s) => neg('PT-' + s.truth.id)).filter(Boolean);
	check(!bad.length, `Pen Test, cele ${ptl.length} de scene de bază: 0 semnale cap-lipit / cap-lipit-sens, 0 cap-în-afara-portativului, 0 cap-în-cot${bad.length ? ' — ' + bad.join('; ') : ''}`);
}

// ------------------------------------------------------------------ [14] Stratul 3 · cheile din imagine (symbols.cpp)
// Blocul 2 al sprintului: cheile sol / fa / do recunoscute din cerneala imaginii (liniile portativului scoase, componentele
// conexe, pozițiile în trepte pe normala portativului, găurile, tăieturile spațiilor) — nu „prima componentă”. Cerneala
// cheii iese din candidații de cap / tijă / bară și din cerneala neexplicată și e expusă în `symbols` + semnalul `simbol`.
// Judecata e adevărul scenei (votul cernelii, ca în corpus-l4.js).
//   POZITIV — corpusul de simboluri, familiile F8s (sol), F8f (fa), F8d (do), 12 scene fiecare: (a) fiecare simbol are
//   felul familiei; (b) cerneala muchiilor lui e a cheii (nicio muchie pe cerneala unui cap, a unei tije ori a unei bare);
//   (c) pe o scenă cu cheia recunoscută, niciun cap, nicio tijă și nicio bară detectate nu stau pe cerneala cheii;
//   (d) recunoașterile nu scad sub cele de la introducere (sol 8, fa 7, do 1 din 12; do de mână e rupt de linii în bucăți
//   care nu trec, singure, de ambele margini).
//   NEGATIV — fără chei: celelalte 108 scene ale corpusului (F1–F7, F9, F10: note cu punct și pete deasupra liniei fa —
//   F3.mână-rapid.0 —, alterații, pauze, grinzi), partitura de la [1] (0° / 19°): 0 chei (alterațiile au [15]); cele 39
//   de scene de bază ale Pen Test-ului, seria P9 și seria P10 (sisteme cu acolade și bare comune): 0 simboluri.
console.log('\n[14] Stratul 3 · cheile din imagine (symbols.cpp): pozitiv F8s / F8f / F8d, negativ corpus, PT, P9, P10');
{
	const GEN = require('./corpus/gen.js');
	const PS = require('./pentest-scenes.js');
	const WANT = { F8s: 'cheie-sol', F8f: 'cheie-fa', F8d: 'cheie-do' };
	const MIN = { F8s: 8, F8f: 12, F8d: 1 };
	const sc = GEN.list().map((s) => s.make());
	const neg = [...PS.list().map((s) => s.make()), ...PS.micro().map((s) => s.make()), ...PS.p10().map((s) => s.make())];
	const out = EC.runBatch([
		...sc.map((s) => ({ id: s.id, image: { gray: s.gray, width: s.w, height: s.h }, meter: '4/4' })),
		...neg.map((s, i) => ({ id: 'N' + i + '-' + (s.truth && s.truth.id || s.id), image: { gray: s.gray, width: s.w, height: s.h } })),
	]);
	const tagAt = (scn, x, y) => { for (const q of scn.truth.symbols) if (!q.tag.startsWith('L') && scn.cv.has(q.tag, x, y)) return q.tag; return null; };
	const vote = (scn, pts) => { const cnt = new Map(); for (const [x, y] of pts) { const t = tagAt(scn, x, y); if (t) cnt.set(t, (cnt.get(t) || 0) + 1); } let t = null, n = 0; for (const [k, v] of cnt) if (v > n || (v === n && k < t)) { t = k; n = v; } return t; };
	const disc = (x, y, R) => { const P = []; for (let a = -R; a <= R; a += 0.5) for (let b = -R; b <= R; b += 0.5) if (a * a + b * b <= R * R) P.push([x + a, y + b]); return P; };
	const seg = (x1, y1, x2, y2, n = 20) => { const p = []; for (let k = 0; k <= n; k++) p.push([x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n]); return p; };
	const got = {}, wrong = [], badInk = [], onClef = [], noClef = [];
	for (const scn of sc) {
		const r = out.get(scn.id), fam = scn.id.split('.')[0];
		if (!r || !r.ok) { check(false, `${scn.id}: motorul C++ a dat eroare: ${r ? r.error : 'fără răspuns'}`); continue; }
		const G = r.relations, gr = r.res.graph, sy = G.symbols || [];
		const clefs = sy.filter((y) => y.kind.startsWith('cheie'));
		if (!WANT[fam]) { if (clefs.length) noClef.push(`${scn.id}: ${clefs.map((y) => y.kind).join(', ')}`); continue; }
		for (const y of sy) {
			if (y.kind === WANT[fam]) got[fam] = (got[fam] || 0) + 1; else wrong.push(`${scn.id}: ${y.kind}`);
			for (const e of y.edges) { const t = vote(scn, gr.edges[e].points); if (t && !t.startsWith('Q')) badInk.push(`${scn.id}: muchia ${e} → ${t}`); }
		}
		if (!sy.length) continue;
		for (const h of G.heads) { const t = vote(scn, disc(h.x, h.y, 0.5 * scn.truth.S)); if (t && t.startsWith('Q')) onClef.push(`${scn.id}: capul #${h.id}`); }
		for (const t of G.stems) { const v = vote(scn, seg(t.x1, t.y1, t.x2, t.y2)); if (v && v.startsWith('Q')) onClef.push(`${scn.id}: tija #${t.id}`); }
		for (const b of G.barlines || []) { const v = vote(scn, seg(b.x1, b.y1, b.x2, b.y2)); if (v && v.startsWith('Q')) onClef.push(`${scn.id}: bara #${b.id}`); }
	}
	check(!wrong.length, `corpus F8: fiecare cheie recunoscută are felul familiei${wrong.length ? ' — ' + wrong.join('; ') : ''}`);
	check(!badInk.length, `corpus F8: cerneala cheilor recunoscute e a cheii (nicio muchie pe un cap, o tijă ori o bară)${badInk.length ? ' — ' + badInk.slice(0, 8).join('; ') : ''}`);
	check(!onClef.length, `corpus F8, scenele cu cheia recunoscută: niciun cap, nicio tijă, nicio bară pe cerneala cheii${onClef.length ? ' — ' + onClef.slice(0, 8).join('; ') : ''}`);
	for (const f of Object.keys(WANT)) check((got[f] || 0) >= MIN[f], `${f}: ${got[f] || 0} / 12 chei ${WANT[f].slice(6)} recunoscute (cel puțin ${MIN[f]})`);
	check(!noClef.length, `corpus fără chei (F1–F7, F9, F10; ${sc.filter((s) => !WANT[s.id.split('.')[0]]).length} de scene): 0 chei${noClef.length ? ' — ' + noClef.join('; ') : ''}`);
	for (const [deg, G] of [[0, G0], [19, G19]]) if (G) { const n = (G.symbols || []).filter((y) => y.kind.startsWith('cheie')).length; check(!n, `partitura ${deg}° (note, acorduri, grinzi, alterații): 0 chei (${n})`); }
	const bad = [];
	neg.forEach((s, i) => { const id = 'N' + i + '-' + (s.truth && s.truth.id || s.id), q = out.get(id); if (!q || !q.ok) bad.push(`${id}: ${q ? q.error : 'fără răspuns'}`); else if ((q.relations.symbols || []).length) bad.push(`${id}: ${q.relations.symbols.map((y) => y.kind).join(', ')}`); });
	check(!bad.length, `Pen Test: cele ${PS.list().length} de scene de bază, seria P9 (${PS.micro().length}) și seria P10 (${PS.p10().length}): 0 simboluri${bad.length ? ' — ' + bad.join('; ') : ''}`);
}

// ------------------------------------------------------------------ [15] Stratul 3 · diezii și becarii din imagine (symbols.cpp)
// Blocul 2, familia a doua: o componentă a cernelii (liniile scoase) cu exact o celulă de hârtie în mijlocul ei și șine
// transversale care pornesc din celulă dincolo de ea — „diez” (în sus și în jos de ambele părți) ori „becar-sau-diez” (în
// sus de o parte, în jos de cealaltă). Bemolul e topologic o doime cu tija în sus (P6c): nu e recunoscut, rămâne ipoteză.
//   POZITIV — corpusul F7 (alterații): fiecare alterație recunoscută stă pe cerneala unei alterații desenate de felul
//   compatibil (diez → diez; becar-sau-diez → becar ori diez; niciodată bemol); niciun cap și nicio tijă detectate pe
//   cerneala ei; recunoașterile nu scad sub cele de la introducere (12: becarul m0n13 pe fiecare scenă).
//   NEGATIV — corpusul fără alterații (în afara F7, F8): nicio alterație, în afara limitei documentate a tiparului: la
//   șaisprezecimea tipărită cele două steaguri se ating și închid o lentilă cu tija, citită ca becar cu două șine (vârful
//   steagului în sus, ciotul tijei în jos; capul și restul tijei nu au vârf liber) — F2.tipar-curat.0, F2.tipar-curat.2
//   (două), F5.tipar-curat.1, pe cerneala tijei. Orice altă alterație e o regresie. Partitura de la [1]: fiecare alterație
//   recunoscută stă pe un diez / becar desenat (niciodată pe bemolul de la 377). Pen Test, P9, P10: la [14] (0 simboluri).
console.log('\n[15] Stratul 3 · diezii și becarii din imagine (symbols.cpp): pozitiv F7, negativ corpus, partitura');
{
	const GEN = require('./corpus/gen.js');
	const sc = GEN.list().map((s) => s.make());
	const out = EC.runBatch(sc.map((s) => ({ id: s.id, image: { gray: s.gray, width: s.w, height: s.h }, meter: '4/4' })));
	const isAcc = (y) => y.kind === 'diez' || y.kind === 'becar-sau-diez';
	const OK = { 'diez': ['diez'], 'becar-sau-diez': ['becar', 'diez'] };
	const KNOWN = { 'F2.tipar-curat.0': 1, 'F2.tipar-curat.2': 2, 'F5.tipar-curat.1': 1 };
	const tagAt = (scn, x, y) => { for (const q of scn.truth.symbols) if (!q.tag.startsWith('L') && scn.cv.has(q.tag, x, y)) return q.tag; return null; };
	const vote = (scn, pts) => { const cnt = new Map(); for (const [x, y] of pts) { const t = tagAt(scn, x, y); if (t) cnt.set(t, (cnt.get(t) || 0) + 1); } let t = null, n = 0; for (const [k, v] of cnt) if (v > n || (v === n && k < t)) { t = k; n = v; } return t; };
	const disc = (x, y, R) => { const P = []; for (let a = -R; a <= R; a += 0.5) for (let b = -R; b <= R; b += 0.5) if (a * a + b * b <= R * R) P.push([x + a, y + b]); return P; };
	const seg = (x1, y1, x2, y2, n = 20) => { const p = []; for (let k = 0; k <= n; k++) p.push([x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n]); return p; };
	let got = 0;
	const wrong = [], onAcc = [], extra = [], known = [];
	for (const scn of sc) {
		const r = out.get(scn.id), fam = scn.id.split('.')[0];
		if (!r || !r.ok) { check(false, `${scn.id}: motorul C++ a dat eroare: ${r ? r.error : 'fără răspuns'}`); continue; }
		const G = r.relations, gr = r.res.graph, acc = (G.symbols || []).filter(isAcc);
		const pts = (y) => { const p = []; for (const e of y.edges) for (const q of gr.edges[e].points) p.push(q); return p; };
		if (fam === 'F7') {
			const tags = new Set();
			for (const y of acc) {
				const t = vote(scn, pts(y)), T = t && scn.truth.symbols.find((q) => q.tag === t);
				if (!T || !t.startsWith('A') || !OK[y.kind].includes(T.kind)) { wrong.push(`${scn.id}: ${y.kind} → ${t}${T ? ' (' + T.kind + ')' : ''}`); continue; }
				got++; tags.add(t);
			}
			for (const h of G.heads) { const t = vote(scn, disc(h.x, h.y, 0.5 * scn.truth.S)); if (tags.has(t)) onAcc.push(`${scn.id}: capul #${h.id}`); }
			for (const t of G.stems) { const v = vote(scn, seg(t.x1, t.y1, t.x2, t.y2)); if (tags.has(v)) onAcc.push(`${scn.id}: tija #${t.id}`); }
		} else if (fam !== 'F8s' && fam !== 'F8f' && fam !== 'F8d' && acc.length) {
			const onStem = acc.every((y) => { const t = vote(scn, pts(y)); return t && t.startsWith('T'); });
			if (KNOWN[scn.id] && acc.length <= KNOWN[scn.id] && onStem) known.push(`${scn.id} (${acc.length})`);
			else extra.push(`${scn.id}: ${acc.map((y) => y.kind + ' → ' + vote(scn, pts(y))).join(', ')}`);
		}
	}
	check(!wrong.length, `corpus F7: fiecare alterație recunoscută stă pe o alterație desenată de felul compatibil (niciodată bemol)${wrong.length ? ' — ' + wrong.join('; ') : ''}`);
	check(got >= 12, `corpus F7: ${got} alterații recunoscute (cel puțin 12)`);
	check(!onAcc.length, `corpus F7: niciun cap, nicio tijă pe cerneala unei alterații recunoscute${onAcc.length ? ' — ' + onAcc.join('; ') : ''}`);
	check(!extra.length, `corpus fără alterații (în afara F7, F8): nicio alterație în afara limitei documentate a tiparului [${known.join(', ') || '–'}]${extra.length ? ' — ' + extra.join('; ') : ''}`);
	for (const [deg, G] of [[0, G0], [19, G19]]) if (G) {
		const acc = (G.symbols || []).filter(isAcc), bad = [];
		for (const y of acc) {
			let sx = 0, sy = 0, n = 0;
			for (const e of y.edges) for (const [x, yy] of G.graph.edges[e].points) { const [u, v] = G.mus(x, yy); sx += u; sy += v; n++; }
			const cx = sx / n, cy = sy / n;
			const a = ACC.find((q) => Math.abs(q.x - cx) <= SP && Math.abs(q.y - cy) <= 2.5 * SP);
			if (!a || a.x === 377) bad.push(`${y.kind} la (${cx.toFixed(0)}, ${((cy - MID[0]) / SP).toFixed(1)})${a ? ' pe bemol' : ''}`);
		}
		check(!bad.length, `partitura ${deg}°: ${acc.length} alterații recunoscute, fiecare pe un diez / becar desenat${bad.length ? ' — ' + bad.join('; ') : ''}`);
	}
}

console.log(fails ? `\n${fails} verificări au eșuat` : '\nToate verificările au trecut');
process.exitCode = fails ? 1 : 0;
