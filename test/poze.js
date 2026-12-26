/* IDSR · pozele de telefon: aceeași pagină scrisă de mână (V1, W-27), ca JPEG cu eticheta EXIF 90° / 180° / 270°, ca HEIC și la
   48 MP. Pe serverul Node, într-un browser adevărat; și prin IDSR.app (Render.swift), dacă există pe calculator. Fiecare trebuie să iasă
   dreaptă, cu aceleași portative, iar ce e sigur pe ea să fie exact ce e sigur pe original.
     node test/poze.js [director]   (păstrează pozele în director) */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const BROWSER = require('./browser.js');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'data/muscima-pp/images/CVC-MUSCIMA_W-27_N-03_D-ideal.png');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  ✗ ' + m); } };
const sips = (...a) => execFileSync('sips', a, { stdio: ['ignore', 'pipe', 'pipe'] });
// eticheta de orientare a aparatului foto (APP1 Exif, doar câmpul 0x0112), pusă imediat după începutul fișierului JPEG
function tag(file, n) {
	const j = fs.readFileSync(file), t = Buffer.from([0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, n, 0, 0, 0, 0, 0, 0]);
	fs.writeFileSync(file, Buffer.concat([j.subarray(0, 2), Buffer.from([0xff, 0xe1, 0, t.length + 2]), t, j.subarray(2)]));
}
function photos(dir) {
	const at = (n) => path.join(dir, n), list = [['original.png', at('original.png')]];
	fs.copyFileSync(SRC, at('original.png'));
	// (poza e ținută culcată: pixelii sunt rotiți, iar eticheta spune cum se îndreaptă — 6: 90° spre dreapta, 3: 180°, 8: 90° spre stânga)
	for (const [n, r] of [[6, 270], [3, 180], [8, 90]]) { const f = at(`exif-${n}.jpg`); sips('-r', String(r), '-s', 'format', 'jpeg', '-s', 'formatOptions', '90', SRC, '--out', f); tag(f, n); list.push([`exif-${n}.jpg`, f]); }
	sips('-s', 'format', 'heic', '-s', 'formatOptions', '85', at('exif-6.jpg'), '--out', at('telefon.heic')); list.push(['telefon.heic', at('telefon.heic')]);
	fs.copyFileSync(at('telefon.heic'), at('telefon.heif')); list.push(['telefon.heif', at('telefon.heif')]);
	sips('-r', '270', '--resampleHeight', '9200', '-s', 'format', 'jpeg', '-s', 'formatOptions', '85', SRC, '--out', at('48mp.jpg')); tag(at('48mp.jpg'), 6); list.push(['48mp.jpg', at('48mp.jpg')]);
	sips('-s', 'format', 'heic', at('48mp.jpg'), '--out', at('48mp.heic')); list.push(['48mp.heic', at('48mp.heic')]);
	return list;
}
(async () => {
	if (!fs.existsSync(SRC) || process.platform !== 'darwin') return console.log('poze: sărit (lipsesc imaginile V1 ori macOS)');
	const keep = process.argv[2], dir = keep || fs.mkdtempSync(path.join(os.tmpdir(), 'idsr-poze-')), list = photos(dir);
	if (keep) fs.mkdirSync(keep, { recursive: true });
	const b = await BROWSER.open();
	if (!b) return console.log('poze: sărit (niciun Chrome pe calculator)');
	try {
		let base = null;
		for (const [name, f] of list) {
			const t0 = Date.now();
			await b.eval('IDSRv2.doc.files.length = 0'); // (ca să nu fie luată drept gata pagina dinainte)
			await b.files('#file', [f]);
			await b.wait(`IDSRv2.doc.files[0] && IDSRv2.doc.files[0].name === ${JSON.stringify(name)} && IDSRv2.doc.pages.length === 1 && ['gata', 'gol', 'eroare'].includes(IDSRv2.doc.pages[0].state)`, 45000);
			await b.eval('IDSRapp.settled()');
			const r = await b.eval(`(() => { const p = IDSRv2.doc.pages[0], R = p.R; return { state: p.state, error: p.error || '', w: R && R.width, h: R && R.height, staves: R ? R.staves.length : 0, S: R ? R.staves[0].S : 0, green: Object.fromEntries(IDSRv2.score.measures.filter((m) => m.status === 'dovedit').map((m) => [m.id, PROPOSE.key(m.final)])) }; })()`);
			if (!base) { base = r; ok(r.staves > 0 && Object.keys(r.green).length > 0, 'originalul se citește'); console.log(`  ${name}: ${r.w}×${r.h}, ${r.staves} portative, ${Object.keys(r.green).length} măsuri sigure`); continue; }
			const mine = Object.keys(r.green), both = mine.filter((k) => base.green[k]), other = both.filter((k) => base.green[k] !== r.green[k]);
			console.log(`  ${name}: ${r.w}×${r.h}, ${r.staves} portative, ${mine.length} măsuri sigure, ${other.length} altfel decât originalul, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
			ok(r.state === 'gata', `${name}: ${r.state} ${r.error}`);
			ok(r.w > r.h && Math.abs(r.w / r.h - base.w / base.h) < 0.01, `${name}: iese dreaptă (${r.w}×${r.h})`);
			ok(r.w * r.h <= 16.1e6, `${name}: cel mult 16 MP`);
			ok(r.staves === base.staves, `${name}: aceleași portative (${r.staves} din ${base.staves})`);
			ok(mine.length >= 0.75 * Object.keys(base.green).length, `${name}: ${mine.length} măsuri sigure față de ${Object.keys(base.green).length}`);
			ok(!other.length, `${name}: ce e sigur e la fel ca pe original (${other.join(' ')})`);
		}
		ok(!b.errors.length, 'nicio eroare în pagină: ' + b.errors.join(' | '));
	} finally { await b.close(); if (!keep) fs.rmSync(dir, { recursive: true, force: true }); }
	console.log(`\npoze: ${pass} verificări trecute, ${fail} eșuate`);
	process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
