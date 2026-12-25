/* IDSR · înălțimea notelor din faptele citite: cheia și armura portativului, alterația dinaintea capului.
   Alterația ține până la bara măsurii, pentru aceeași treaptă și aceeași octavă. Necitit = necitit: fără cheie nu există
   înălțime sigură, iar presupunerile (armura luată de la celelalte portative ale paginii) sunt marcate. */
(function (root) {
	const SHARPS = [3, 0, 4, 1, 5, 2, 6]; // fa do sol re la mi si, ca trepte (do = 0)
	const NAMES = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'], SEMI = [0, 2, 4, 5, 7, 9, 11];
	const SIGN = { diez: 1, bemol: -1, becar: 0, 'dublu-diez': 2, 'dublu-bemol': -2 };
	// cheia → treapta liniei de sus (7 · octava + treapta): sol, sol cu octava jos (tenor vocal), fa, do pe linia 3 / 4 / 1
	const TOP = { sol: 38, sol8: 31, fa: 26, do3: 32, do4: 30, do2: 34, do1: 36 };
	// contextul fiecărui portativ: { clef, fifths, sure }
	function contexts(relations) {
		const st = relations.staves, read = st.filter((s) => s.fifths != null).map((s) => s.fifths);
		const same = read.length && read.every((k) => k === read[0]) ? read[0] : null;
		return st.map((s) => ({ clef: s.clef || null, fifths: s.fifths != null ? s.fifths : same, sure: !!s.clef && s.fifths != null }));
	}
	const keyAlter = (fifths, step) => { const i = SHARPS.indexOf(step); return fifths > 0 && i < fifths ? 1 : fifths < 0 && 6 - i < -fifths ? -1 : 0; };
	// notele unei măsuri: heads = capetele (relations.heads) în ordinea timpului; întoarce { midi, name, sure } pentru fiecare
	function measure(ctx, heads) {
		const acc = new Map(), doubt = new Set(); // (doubt: trepte cu o alterație văzută, dar necitită; after = treapta notei respinse chiar dinaintea capului: putea fi alterația lui)
		return heads.map((h) => {
			const k = (TOP[h.clef || ctx.clef] || TOP.sol) - Math.round(2 * h.pos), step = ((k % 7) + 7) % 7, oct = Math.floor(k / 7);
			if (h.sign === 'necitit' || (h.after != null && Math.abs(h.after - h.pos) <= 0.5)) doubt.add(k);
			else if (h.sign) { acc.set(k, SIGN[h.sign]); doubt.delete(k); }
			// (held: nota ținută de o ligatură rămâne pe înălțimea celei dinainte, fără alterația ei pentru notele care urmează)
			const alter = h.held ? h.held.alter : acc.has(k) ? acc.get(k) : keyAlter(ctx.fifths || 0, step);
			return { midi: 12 * (oct + 1) + SEMI[step] + alter, step, alter, oct, name: NAMES[step] + ({ 1: '♯', 2: '𝄪', '-1': '♭', '-2': '𝄫' }[alter] || ''), sure: ctx.sure && (h.held ? h.held.sure && h.sign !== 'necitit' : !doubt.has(k)) && !h.near }; // (near: centrul capului e între două trepte)
		});
	}
	const api = { contexts, measure, keyAlter, TOP, SIGN };
	if (typeof module !== 'undefined') module.exports = api; else root.PITCH = api;
})(this);
