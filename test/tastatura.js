/* IDSR · curățarea unei pagini doar din tastatură, cu taste reale într-un browser adevărat (test/browser.js), pe o pagină scrisă de
   mână (V1, W-27): alegerea variantelor, saltul la următoarea, Înapoi / Înainte, editorul, suma față de metru, ascultarea. */
'use strict';
const fs = require('fs'), path = require('path');
const BROWSER = require('./browser.js');
const SRC = path.join(__dirname, '../data/muscima-pp/images/CVC-MUSCIMA_W-27_N-03_D-ideal.png');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  ✗ ' + m); } };
(async () => {
	if (!fs.existsSync(SRC)) return console.log('tastatura: sărit (lipsesc imaginile V1)');
	const b = await BROWSER.open();
	if (!b) return console.log('tastatura: sărit (niciun Chrome pe calculator)');
	const { key } = b, ev = b.eval;
	const sel = () => ev('IDSRv2.sel'), status = (id) => ev(`IDSRv2.score.byId.get(${JSON.stringify(id)}).status`), todo = () => ev("IDSRv2.score.measures.filter((m) => !['dovedit', 'verificat'].includes(m.status)).length");
	const D = (js) => ev(`(() => { const D = IDSRv2.draft, l = D && D.V[D.v], n = l && l[D.i], h = n && n.heads[D.h || 0]; return ${js}; })()`), toast = () => ev("document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent");
	const calm = () => ev('IDSRapp.settled()');
	try {
		await b.files('#file', [SRC]);
		await b.wait("IDSRv2.doc.pages.length === 1 && IDSRv2.doc.pages[0].state === 'gata'"); await calm();

		console.log('— saltul între portocalii');
		const n0 = await todo();
		await key('Tab'); const a = await sel();
		ok(a && !['dovedit', 'verificat'].includes(await status(a)), 'Tab alege prima măsură nerezolvată');
		await key('Tab'); const c = await sel();
		ok(c && c !== a, 'Tab trece la următoarea');
		await key('Tab', { shift: true });
		ok(await sel() === a, '⇧Tab se întoarce');

		console.log('— alegerea unei variante');
		// (o măsură cu cel puțin două variante și cheia știută)
		const pick = await ev("(IDSRv2.score.measures.find((m) => m.status === 'deschis' && m.options.length > 1 && m.ctx.sure) || {}).id");
		for (let i = 0; i < 80 && await sel() !== pick; i++) await key('Tab');
		ok(await sel() === pick, 'Tab ajunge la orice măsură nerezolvată');
		const second = await ev(`PROPOSE.key(IDSRv2.score.byId.get('${pick}').options[1].notes)`);
		await key('2');
		ok(await status(pick) === 'verificat' && await ev(`PROPOSE.key(IDSRv2.score.byId.get('${pick}').final)`) === second, '2 alege a doua variantă');
		const next = await sel();
		ok(next && next !== pick && !['dovedit', 'verificat'].includes(await status(next)), 'după alegere trece singură la următoarea');
		await key('z', { cmd: true });
		ok(await status(pick) === 'deschis' && await sel() === pick, '⌘Z retrage alegerea și se întoarce la ea');
		await key('z', { cmd: true, shift: true });
		ok(await status(pick) === 'verificat', '⇧⌘Z o pune la loc');
		await key('z', { cmd: true }); await calm();
		ok(await sel() === pick, 'rămâne la măsura retrasă');

		console.log('— ascultarea');
		await key(' '); await b.wait('!!IDSRv2.playing', 3000);
		ok(await ev(`IDSRv2.playing.includes('${pick}')`), 'spațiu redă măsura');

		console.log('— editorul');
		const T = await ev(`IDSRv2.score.byId.get('${pick}').T`);
		await key('Enter');
		ok(await D('!!D && D.i === 0'), 'Enter deschide editorul la prima notă');
		// (de la zero: șterge tot, apoi scrie o măsură întreagă numai din taste)
		for (let i = 0; i < 60 && await D('D.V.length > 1 || l.length > 0'); i++) await key('Backspace');
		ok(await D('l.length === 0'), '⌫ șterge notele');
		ok(await ev("/mai lipsesc/.test(document.querySelector('.sum').textContent) && !!document.querySelector('.sum .gap')"), 'suma arată cât lipsește');
		await key('Enter'); ok(/Mai lipsesc/.test(await toast()) && await D('!!D'), 'Enter nu salvează o măsură neumplută și spune cât lipsește');
		await key('a'); await key('q'); ok(await D('n.dur === 960 && !n.rest'), 'A adaugă o notă, Q o face pătrime');
		const pos = await D('h.pos');
		await key('ArrowUp'); ok(await D('h.pos') === pos - 0.5, '↑ urcă o treaptă'); await key('ArrowDown'); await key('ArrowDown'); ok(await D('h.pos') === pos + 0.5, '↓ coboară o treaptă');
		await key('ArrowUp', { shift: true }); ok(await D('h.pos') === pos - 3, '⇧↑ urcă o octavă');
		for (const [k, v] of [['#', 'diez'], ['b', 'bemol'], ['n', 'becar']]) { await key(k); ok(await D('h.sign') === v, `${k} pune ${v}`); }
		await key('n'); ok(await D('h.sign') === null, 'încă un N scoate becarul');
		await key('+'); ok(await D('n.heads.length === 2'), '+ adaugă un cap în acord');
		await key('['); const lo = await D('h.pos'); await key(']'); ok(await D('h.pos') < lo, '[ și ] aleg capul din acord');
		await key('-'); ok(await D('n.heads.length === 1'), '− scoate capul ales');
		for (const [k, q] of [['w', 4], ['h', 2], ['q', 1], ['e', 0.5], ['s', 0.25], ['1', 4], ['2', 2], ['4', 1], ['8', 0.5], ['6', 0.25], ['3', 0.125]]) { await key(k); ok(await D('n.dur') === q * 960, `${k} = ${q} pătrimi`); }
		await key('q'); await key('.'); ok(await D('n.dur === 1440'), '. pune punctul'); await key('.'); ok(await D('n.dur === 960'), 'încă un . îl scoate');
		await key('r'); ok(await D('n.rest === true'), 'R face pauză'); await key('r'); ok(await D('n.rest === false && n.heads.length === 1'), 'încă un R o face la loc notă');
		await key('w'); await key('.'); ok(await ev("/prea mult/.test(document.querySelector('.sum').textContent) && !!document.querySelector('.sum .over')"), 'suma arată cât e în plus');
		await key('z', { cmd: true }); await key('z', { cmd: true }); ok(await D('n.dur === 960'), '⌘Z în editor merge pas cu pas'); await key('z', { cmd: true, shift: true }); ok(await D('n.dur === 3840'), '⇧⌘Z reface pasul'); await key('z', { cmd: true });
		ok(await ev(`IDSRv2.score.byId.get('${pick}').status`) === 'deschis', 'pașii din editor nu ating partitura');
		await key('Tab'); ok(await D('!!D'), 'Tab nu pierde o corectură începută');
		await key('a'); ok(await D('D.i === 1'), 'A pune nota după cea aleasă'); await key('ArrowLeft'); ok(await D('D.i === 0'), '← nota dinainte'); await key('ArrowRight'); ok(await D('D.i === 1'), '→ nota următoare');
		await key('f'); ok(await D('l.reduce((x, q) => x + q.dur, 0)') === T && await ev("!!document.querySelector('.sum .full')"), 'F umple restul cu pauze, iar suma se închide');
		await key('Enter');
		ok(await status(pick) === 'verificat' && await ev(`IDSRv2.score.byId.get('${pick}').final.length`) >= 2, 'Enter salvează corectura');
		ok(await sel() !== pick && await D('D') === null, 'și trece la următoarea');
		await key('ArrowUp'); ok(await D('!!D'), 'o săgeată începe direct corectarea'); await key('Escape'); ok(await D('D') === null && !!await sel(), 'Esc renunță la corectură, măsura rămâne aleasă');

		console.log('— în câmpurile de text, tastele rămân ale textului');
		await ev("document.querySelector('#hand').open = true; document.querySelector('#handN').focus()");
		const before = await sel(); await key('q'); await key('1');
		ok(await ev("document.querySelector('#handN').value.endsWith('q1')") && await sel() === before && await D('D') === null, 'literele se scriu, măsura nu se schimbă');
		await ev("document.querySelector('#handN').value = ''; document.querySelector('#handN').blur(); document.querySelector('#hand').open = false");

		console.log('— toată pagina, numai din tastatură');
		await calm();
		// (cheia și armura ultimului rând sunt ascunse anume, ca necitite: trebuie spuse din taste)
		await ev("(() => { const l = IDSRv2.doc.pages[0].R.relations.staves, z = l[l.length - 1]; z.clef = null; z.fifths = null; IDSRapp.undo(); IDSRapp.redo(); IDSRv2.sel = null; return true; })()");
		await calm();
		let keys = 0, told = 0; const start = await todo();
		for (let i = 0; i < 400 && await todo(); i++) {
			if (!await sel()) { await key('Tab'); keys++; }
			const id = await sel(), st = await ev(`(() => { const m = IDSRv2.score.byId.get('${id}'); return { o: m.options.length, clef: !m.ctx.clefSure, key: !m.ctx.keySure }; })()`);
			// (cheia și armura necitite se spun o dată pe partidă, tot din taste)
			if (st.clef) { await key('g'); keys++; told++; }
			if (st.key) { await key('k'); keys++; told++; }
			if (await sel() !== id || ['dovedit', 'verificat'].includes(await status(id))) continue;
			if (st.o) { await key('1'); keys++; } else { await key('Enter'); await key('f'); await key('Enter'); keys += 3; }
			if (await sel() === id && !['dovedit', 'verificat'].includes(await status(id))) { ok(false, `${id}: 1 nu a rezolvat-o`); break; }
		}
		await calm();
		ok(await todo() === 0, 'nu mai rămâne nicio portocalie');
		ok(told > 0, 'cheia ori armura necitită se spune din tastatură');
		ok(keys <= 3 * start, `${keys} taste pentru ${start} măsuri`);
		console.log(`  ${n0} nerezolvate la deschidere; ultimele ${start}, din ${keys} taste`);
		ok(await ev('(() => { DOC.check(DOC.write(IDSRv2.doc, IDSRv2.score)); return true; })()'), 'documentul rezultat e un .idsr valid');
		ok(!b.errors.length, 'nicio eroare în pagină: ' + b.errors.join(' | '));
	} finally { await b.close(); }
	console.log(`\ntastatura: ${pass} verificări trecute, ${fail} eșuate`);
	process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
