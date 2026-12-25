/* IDSR · decoderul formatului binar nativ `.idsr` v1 (docs/idsr-format-v1.md), în JavaScript pur.
   Același cod rulează în browser (window.IDSR) și în Node (require): test/idsr-format.js îl compară, scenă cu scenă, cu
   decoderul C++ (`idsr --decode-idsr`) — aceeași formă JSON, aceleași erori (cod + deplasament).

   Citire STRICTĂ, ca în C++: orice abatere (trunchiere, magic, versiune, CRC, chunk, enumerare, fracție necanonică,
   UTF-8, referință) aruncă IdsrError { code, message, offset } — nimic nu se repară în tăcere. Chunk-urile necunoscute
   se sar (rămân în tabelul `chunks`, cu known: false).

   Forma documentului întors = JSON-ul de diagnostic: fracțiile Rat → șir "n" sau "n/d" (exacte), întregii pe 64 de biți
   → șir zecimal, id-urile „niciunul” (−1) → null, codurile mici → cuvintele lor. */
(function (root, factory) {
	if (typeof module === 'object' && module.exports) module.exports = factory();
	else root.IDSR = factory();
})(typeof self !== 'undefined' ? self : this, function () {
	'use strict';

	const MAJOR = 1, MINOR = 1, HEADER_SIZE = 56, VAL_MAX_DEPTH = 64;
	const TAGS = ['HEAD', 'GEOM', 'MUSC', 'SYST', 'PERF', 'AMBG'];
	const EXTRA = ['SCOR', 'PAGE', 'FILE', 'SCRB']; // (v1.1, după AMBG, în această ordine: SCOR cel mult o dată, PAGE și FILE de câte ori e nevoie, SCRB cel mult o dată)
	const BAR = ['simplă', 'dublă', 'finală'], STATUS = ['dovedită', 'înălțime-nesigură', 'deschisă', 'verificată'], BY = [null, 'aleasă', 'corectată', 'semn-spus'], STATE = ['necitită', 'citită', 'fără-portative'];
	const FLAG_HAS_STAVES = 1, FLAG_L4_OK = 2, FLAG_METER_KNOWN = 4;
	const PRECISION = ['relative_only', 'calibrated_paper', 'exact_pdf'];
	const FILL = ['plin', 'gol', 'mixt', ''];
	const EVENT_KINDS = ['notă', 'pauză', 'nimic', 'nedecis']; // (2f′ H5) MUSC.event.kind
	const BOUNDS = ['închisă', 'deschisă-la-început', 'deschisă-la-sfârșit', 'deschisă'];
	const DIR = [null, 'sus', 'jos'];
	const INT64_MIN = -(2n ** 63n);

	class IdsrError extends Error {
		constructor(code, message, offset) { super(message); this.name = 'IdsrError'; this.code = code; this.offset = offset; }
	}

	// CRC-32 (IEEE, polinomul reflectat 0xEDB88320)
	const CRC_TABLE = (() => {
		const t = new Uint32Array(256);
		for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; }
		return t;
	})();
	function crc32(bytes, crc = 0) {
		crc = ~crc >>> 0;
		for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
		return ~crc >>> 0;
	}

	const UTF8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
	const gcd = (a, b) => { while (b) { const t = a % b; a = b; b = t; } return a; };
	function canonical(n, d) {
		if (d < 1n || n === INT64_MIN) return false;
		if (n === 0n) return d === 1n;
		return gcd(n < 0n ? -n : n, d) === 1n;
	}
	const ratStr = (n, d) => n.toString() + (d === 1n ? '' : '/' + d.toString());

	// ------------------------------------------------------------------ cititorul unui interval (chunk sau antet)
	class Rd {
		constructor(dv, start, n, base) { this.dv = dv; this.start = start; this.n = n; this.base = base; this.i = 0; }
		fail(code, m) { throw new IdsrError(code, m, this.base + this.i); }
		need(k) { if (this.n - this.i < k) this.fail('structură', `chunk-ul se termină înaintea câmpului (lipsesc ${k - (this.n - this.i)} octeți)`); }
		u8() { this.need(1); return this.dv.getUint8(this.start + this.i++); }
		i8() { this.need(1); return this.dv.getInt8(this.start + this.i++); }
		u16() { this.need(2); const v = this.dv.getUint16(this.start + this.i, true); this.i += 2; return v; }
		u32() { this.need(4); const v = this.dv.getUint32(this.start + this.i, true); this.i += 4; return v; }
		i32() { this.need(4); const v = this.dv.getInt32(this.start + this.i, true); this.i += 4; return v; }
		u64() { this.need(8); const v = this.dv.getBigUint64(this.start + this.i, true); this.i += 8; return v; }
		i64() { this.need(8); const v = this.dv.getBigInt64(this.start + this.i, true); this.i += 8; return v; }
		f64() { this.need(8); const v = this.dv.getFloat64(this.start + this.i, true); this.i += 8; return v; }
		count(minSize) {
			const c = this.u32();
			if (minSize && c * minSize > this.n - this.i) { this.i -= 4; this.fail('structură', `lista cere ${c} elemente, mai mult decât încape în chunk`); }
			return c;
		}
		str() {
			const len = this.count(1);
			let s;
			try { s = UTF8.decode(new Uint8Array(this.dv.buffer, this.dv.byteOffset + this.start + this.i, len)); }
			catch (e) { this.fail('utf8', 'șir care nu e UTF-8 valid'); }
			this.i += len;
			return s;
		}
		ratRaw() {
			const at = this.i, n = this.i64(), d = this.i64();
			if (!canonical(n, d)) { this.i = at; this.fail('rat', `fracție necanonică ${n}/${d} (numitor ≥ 1, ireductibilă)`); }
			return [n, d];
		}
		rat() { const [n, d] = this.ratRaw(); return ratStr(n, d); }
		// o fracție nefolosită (flag-ul ei e 0) trebuie să fie 0/1; întoarce null în acest caz
		ratOr(used) {
			const at = this.i, [n, d] = this.ratRaw();
			if (!used && !(n === 0n && d === 1n)) { this.i = at; this.fail('rat', 'fracție nefolosită diferită de 0/1'); }
			return used ? ratStr(n, d) : null;
		}
		e8(max, what) { const at = this.i, v = this.u8(); if (v > max) { this.i = at; this.fail('enum', `${what}: valoare necunoscută ${v}`); } return v; }
		id() { const v = this.i32(); return v === -1 ? null : v; }
		i32s() { const c = this.count(4), a = new Array(c); for (let k = 0; k < c; k++) a[k] = this.i32(); return a; }
		strs() { const c = this.count(4), a = []; for (let k = 0; k < c; k++) a.push(this.str()); return a; }
		rats() { const c = this.count(16), a = []; for (let k = 0; k < c; k++) a.push(this.rat()); return a; }
		val(depth = 0) {
			if (depth > VAL_MAX_DEPTH) this.fail('val', 'arbore de valori prea adânc');
			const at = this.i, t = this.u8();
			switch (t) {
				case 0: return null;
				case 1: return false;
				case 2: return true;
				case 3: return this.f64();
				case 4: return this.str();
				case 5: { const c = this.count(1), a = []; for (let k = 0; k < c; k++) a.push(this.val(depth + 1)); return a; }
				case 6: {
					const c = this.count(5), seen = new Set(), kv = [];
					for (let k = 0; k < c; k++) {
						const ka = this.i, key = this.str();
						if (seen.has(key)) { this.i = ka; this.fail('val', 'cheie dublă în obiect: ' + key); }
						seen.add(key);
						kv.push([key, this.val(depth + 1)]);
					}
					return Object.fromEntries(kv); // (proprietăți proprii, inclusiv o cheie "__proto__")
				}
				default: this.i = at; this.fail('val', `tip de valoare necunoscut ${t}`);
			}
		}
		vals() { const c = this.count(1), a = []; for (let k = 0; k < c; k++) a.push(this.val()); return a; }
	}
	const pt = (x, y) => [x, y];

	// ------------------------------------------------------------------ chunk-urile
	function head(r) {
		const h = { engine: r.str(), src: r.str(), sourceName: r.str(), requestedMeter: r.str(), sourceWidth: r.u32(), sourceHeight: r.u32() };
		const hasFrame = r.e8(1, 'HEAD.hasFrame');
		const theta = r.f64(), thetaStaff = r.f64(), d0x = r.f64(), d0y = r.f64(), n0x = r.f64(), n0y = r.f64(), S = r.f64();
		const at = r.i, sign = r.i8();
		if (sign !== 1 && sign !== -1) { r.i = at; r.fail('enum', `HEAD.sign: valoare necunoscută ${sign}`); }
		h.frame = hasFrame ? { theta, thetaStaff, d0: pt(d0x, d0y), n0: pt(n0x, n0y), S, sign } : null;
		h.staves = [];
		for (let c = r.count(56); c--;) {
			const s = { id: r.i32(), system: r.i32(), S: r.f64(), thickness: r.f64(), U0: r.f64(), U1: r.f64() };
			s.origin = pt(r.f64(), r.f64());
			h.staves.push(s);
		}
		h.systems = [];
		for (let c = r.count(8); c--;) h.systems.push({ id: r.i32(), staves: r.i32s() });
		const known = r.e8(1, 'HEAD.meter.known');
		const m = { known: !!known, source: r.str(), num: r.i32(), den: r.i32() };
		m.T = r.ratOr(known); m.reason = r.str(); m.witnesses = r.i32s();
		m.totals = [];
		for (let c = r.count(20); c--;) m.totals.push({ total: r.rat(), measures: r.i32s() });
		m.candidates = r.rats();
		h.meter = m;
		return h;
	}

	function geom(r) {
		const g = { staffLines: [], bars: [], heads: [], stems: [], beams: [] };
		for (let c = r.count(8); c--;) {
			const sl = { staff: r.i32(), rows: [] };
			for (let k = r.count(20); k--;) {
				const row = { a: r.f64(), b: r.f64(), pieces: [] };
				for (let q = r.count(17); q--;) {
					const p = { lineId: r.id(), kind: r.e8(1, 'GEOM.piece.kind') ? 'curve' : 'straight', thickness: r.f64(), points: [] };
					for (let z = r.count(16); z--;) p.points.push(pt(r.f64(), r.f64()));
					row.pieces.push(p);
				}
				sl.rows.push(row);
			}
			g.staffLines.push(sl);
		}
		for (let c = r.count(56); c--;) {
			const b = { id: r.i32(), lineId: r.id(), x1: r.f64(), y1: r.f64(), x2: r.f64(), y2: r.f64(), thickness: r.f64(), staves: r.i32s(), u: [] };
			for (let k = r.count(12); k--;) b.u.push([r.i32(), r.f64()]);
			g.bars.push(b);
		}
		for (let c = r.count(66); c--;) {
			const x = { id: r.i32(), staff: r.i32(), x: r.f64(), y: r.f64(), rx: r.f64(), ry: r.f64(), angle: r.f64(), u: r.f64(), v: r.f64() };
			x.fill = FILL[r.e8(1, 'GEOM.head.fill')];
			const f = r.e8(3, 'GEOM.head.flags');
			x.split = !!(f & 1); x.fillAmbiguous = !!(f & 2);
			g.heads.push(x);
		}
		for (let c = r.count(78); c--;) {
			const s = { id: r.i32(), staff: r.i32(), lineId: r.id(), x1: r.f64(), y1: r.f64(), x2: r.f64(), y2: r.f64(), thickness: r.f64(), u: r.f64(), vTop: r.f64(), vBottom: r.f64() };
			const at = r.i, he = r.i8();
			if (he < -1 || he > 1) { r.i = at; r.fail('enum', `GEOM.stem.headEnd: valoare necunoscută ${he}`); }
			s.headEnd = he === -1 ? null : he;
			s.dir = DIR[r.e8(2, 'GEOM.stem.dir')];
			g.stems.push(s);
		}
		for (let c = r.count(60); c--;) g.beams.push({ id: r.i32(), lineId: r.id(), x1: r.f64(), y1: r.f64(), x2: r.f64(), y2: r.f64(), thickness: r.f64(), angle: r.f64(), stems: r.i32s() });
		return g;
	}

	function musc(r) {
		const m = { notes: [], events: [], measures: [], headStem: [], beamStem: [], beamGroups: [], tuplets: [] };
		for (let c = r.count(48); c--;) {
			const n = { head: r.i32(), staff: r.i32(), events: r.i32s(), stems: r.i32s(), pos: r.f64() };
			const at = r.i, step = r.i32(), valid = r.e8(1, 'MUSC.note.stepValid');
			if (!valid && step !== 0) { r.i = at; r.fail('structură', 'MUSC.note.step nefolosit diferit de 0'); }
			n.step = valid ? step : null;
			n.alter = r.rat(); n.alterSource = r.e8(1, 'MUSC.note.alterSource') ? 'observată' : 'neobservată';
			n.fill = FILL[r.e8(1, 'MUSC.note.fill')];
			const f = r.e8(3, 'MUSC.note.flags');
			n.split = !!(f & 1); n.fillAmbiguous = !!(f & 2);
			m.notes.push(n);
		}
		for (let c = r.count(112); c--;) {
			const e = { id: r.i32(), stem: r.id(), staff: r.i32(), measure: r.id(), u: r.f64() };
			e.dir = DIR[r.e8(2, 'MUSC.event.dir')]; e.fill = FILL[r.e8(3, 'MUSC.event.fill')];
			const f = r.e8(7, 'MUSC.event.flags');
			e.readable = !!(f & 1);
			e.kind = EVENT_KINDS[r.e8(3, 'MUSC.event.kind')]; e.symbol = r.id(); e.beamCount = r.i32();
			e.flags = r.e8(62, 'MUSC.event.hypFlags'); e.dots = r.e8(62, 'MUSC.event.hypDots'); // (Valul 1) ipotezele steag-ambiguu / punct-ambiguu, 0 = niciuna
			e.duration = r.ratOr(f & 2); e.value = r.ratOr(f & 4); e.factor = r.rat();
			e.heads = r.i32s(); e.tuplets = r.i32s(); e.vars = r.i32s(); e.options = r.rats();
			e.readings = [];
			for (let k = r.count(21); k--;) {
				const x = { duration: r.rat(), ink: !!r.e8(1, 'MUSC.reading.ink'), when: [] };
				for (let q = r.count(5); q--;) x.when.push([r.i32(), r.e8(1, 'MUSC.reading.when')]);
				e.readings.push(x);
			}
			e.sources = r.strs(); e.why = r.strs();
			m.events.push(e);
		}
		for (let c = r.count(25); c--;) {
			const x = { id: r.i32(), staff: r.i32(), index: r.i32() };
			x.bars = [r.id(), r.id()]; x.bounds = BOUNDS[r.e8(3, 'MUSC.measure.bounds')]; x.events = r.i32s();
			m.measures.push(x);
		}
		for (let c = r.count(10); c--;) m.headStem.push({ stem: r.i32(), head: r.i32(), side: r.e8(1, 'MUSC.headStem.side') ? 'dreapta' : 'stânga', end: DIR[r.e8(2, 'MUSC.headStem.end')] });
		for (let c = r.count(8); c--;) m.beamStem.push({ beam: r.i32(), stem: r.i32() });
		for (let c = r.count(4); c--;) m.beamGroups.push(r.i32s());
		for (let c = r.count(65); c--;) {
			const t = { id: r.i32(), measure: r.id(), kind: r.e8(1, 'MUSC.tuplet.kind') ? 'implicit' : 'explicit' };
			const at = r.i, p = r.i64(), q = r.i64();
			if (p < 1n || q < 1n) { r.i = at; r.fail('valoare', 'MUSC.tuplet: p și q trebuie să fie ≥ 1'); }
			t.p = p.toString(); t.q = q.toString(); t.nominal = r.rat(); t.actual = r.rat(); t.stems = r.i32s(); t.events = r.i32s();
			m.tuplets.push(t);
		}
		return m;
	}

	// (M3, D-M5) structura sistemelor: grupele de bare, granițele compuse, coloanele (proveniența alinierii + verificarea
	// Stratului 4), apartenențele ambigue (portativ-ambiguu, bară-sau-paranteză)
	const PROOF = ['cerneală', 'aliniere-prin-ordine'], CHECK = ['egale', 'diferite', 'nedecis', 'neverificat', 'fără-pereche'];
	function sgroups(r) { const a = []; for (let c = r.count(16); c--;) a.push({ id: r.i32(), system: r.i32(), staves: r.i32s(), bars: r.i32s() }); return a; }
	function syst(r) {
		const y = { groups: sgroups(r), compound: sgroups(r), columns: [], staffAmbiguous: [], barOrBracket: [] };
		for (let c = r.count(32); c--;) {
			const x = { id: r.i32(), system: r.i32(), index: r.i32() };
			x.alignment = PROOF[r.e8(1, 'SYST.column.alignment')];
			x.proof = [PROOF[r.e8(1, 'SYST.column.proof')], PROOF[r.e8(1, 'SYST.column.proof')]];
			x.between = [r.id(), r.id()];
			x.check = CHECK[r.e8(4, 'SYST.column.check')]; x.common = r.rats();
			x.measures = [];
			for (let k = r.count(24); k--;) x.measures.push({ staff: r.i32(), bars: [r.i32(), r.i32()], measure: r.id(), totals: r.rats(), excluded: r.str() });
			y.columns.push(x);
		}
		for (let c = r.count(32); c--;) {
			const a = { signal: r.i32(), system: r.i32(), staves: [r.i32(), r.i32()], var: r.id(), heads: r.i32s(), stems: r.i32s(), events: [] };
			for (let k = r.count(12); k--;) a.events.push({ event: r.i32(), measures: [r.id(), r.id()] });
			y.staffAmbiguous.push(a);
		}
		for (let c = r.count(21); c--;) {
			const b = { signal: r.i32(), system: r.i32(), bar: r.i32(), compound: r.i32() };
			b.edge = r.e8(1, 'SYST.barOrBracket.edge') ? 'sfârșit' : 'început'; b.staves = r.i32s();
			y.barOrBracket.push(b);
		}
		return y;
	}

	function perf(r) {
		const p = { clefs: [], basis: null, tempos: [], spans: [], notes: [] };
		for (let c = r.count(9); c--;) { const x = { staff: r.i32(), clef: r.str(), status: null }; r.e8(0, 'PERF.clef.status'); x.status = 'provizorie'; p.clefs.push(x); }
		p.basis = r.str();
		for (let c = r.count(24); c--;) {
			const at = r.rat(), b = r.i, bpm = r.f64();
			if (!(Number.isFinite(bpm) && bpm > 0)) { r.i = b; r.fail('valoare', 'PERF.tempo.bpm trebuie să fie finit și > 0'); }
			p.tempos.push({ at, bpm });
		}
		for (let c = r.count(45); c--;) p.spans.push({ measure: r.i32(), staff: r.i32(), start: r.rat(), length: r.rat(), played: !!r.e8(1, 'PERF.span.played'), reason: r.str() });
		for (let c = r.count(78); c--;) {
			const n = { onset: r.rat(), duration: r.rat(), onsetSec: r.f64(), durationSec: r.f64() };
			const at = r.i, midi = r.i32();
			if (midi < 0 || midi > 127) { r.i = at; r.fail('valoare', 'PERF.note.midi în afara 0…127'); }
			n.midi = midi; n.cents = r.f64(); n.velocity = r.e8(127, 'PERF.note.velocity'); n.channel = r.e8(15, 'PERF.note.channel');
			n.staff = r.i32(); n.event = r.i32(); n.head = r.i32(); n.measure = r.i32();
			p.notes.push(n);
		}
		p.total = r.rat(); p.totalSec = r.f64();
		return p;
	}

	// (2f) un element neexplicat: aceleași chei și enumerări ca JSON-ul C++
	const U_SOURCES = ['trăsătură', 'masă', 'residual', 'disagree'], U_ROLES = ['explicat', 'neexplicat', 'blochează', 'scutit'], U_PLACES = ['liber', 'corp', 'cap', 'nedecis'];
	function uelem(r) {
		const u = { source: U_SOURCES[r.e8(3, 'AMBG.unexplained.source')], id: r.i32(), kind: r.str(), class: r.str(), role: null, contacts: [] };
		u.role = U_ROLES[r.e8(3, 'AMBG.unexplained.role')];
		for (let c = r.count(5); c--;) { const x = { stem: r.i32(), at: null }; x.at = U_PLACES[r.e8(3, 'AMBG.unexplained.contact.at')]; u.contacts.push(x); }
		u.exempt = r.i32s(); u.heads = r.i32s(); u.stems = r.i32s(); u.beams = r.i32s();
		u.var = r.id(); // (Valul 1) variabila steag-ambiguu / punct-ambiguu a ipotezei care cuprinde cerneala
		return u;
	}

	function ambg(r) {
		const a = { ok: !!r.e8(1, 'AMBG.ok'), error: r.str(), measures: [], variables: [] };
		for (let c = r.count(110); c--;) {
			const x = { measure: r.i32(), verdict: r.str() };
			const fAt = r.i, f = r.e8(63, 'AMBG.measure.flags');
			if (!!(f & 8) + !!(f & 16) + !!(f & 32) > 1) { r.i = fAt; r.fail('valoare', 'AMBG.measure.flags: tupletul implicit interzis din mai multe motive (cel mult unul dintre biții 3, 4, 5)'); }
			x.total = r.ratOr(f & 1); x.totals = r.rats();
			x.gapKind = r.str(); x.gap = r.ratOr(x.gapKind !== ''); x.inkContradiction = !!(f & 2);
			x.readings = r.str(); x.solutions = r.str(); x.via = r.str();
			x.vars = r.i32s(); x.unread = r.i32s(); x.sumReadable = r.ratOr(f & 4);
			x.overflow = r.str(); x.search = r.str();
			x.detail = r.val(); x.signals = r.vals();
			x.blocked = r.str(); x.rule = r.str(); x.tupletForbidden = !!(f & 56); x.tupletForbiddenWhy = f & 8 ? 'cerneală-neexplicată' : f & 16 ? 'citiri-multiple' : f & 32 ? 'fără-dovadă-vizuală' : ''; x.unexplained = [];
			for (let k = r.count(34); k--;) x.unexplained.push(uelem(r));
			a.measures.push(x);
		}
		for (let c = r.count(32); c--;) {
			const v = { id: r.i32(), kind: r.str(), stems: r.i32s(), events: r.i32s(), measures: r.i32s(), readings: r.strs(), options: r.i32s() };
			v.value = r.id();
			a.variables.push(v);
		}
		a.layer3Signals = r.vals();
		a.alternatives = [];
		for (let c = r.count(24); c--;) {
			const x = { signal: r.i32(), kind: r.str(), stems: r.i32s(), heads: r.i32s(), readings: r.strs(), altPos: [] };
			for (let k = r.count(8); k--;) x.altPos.push(r.f64());
			a.alternatives.push(x);
		}
		a.staffSignals = r.vals(); a.scoreSignals = r.vals(); a.uncovered = r.strs();
		a.unexplained = [];
		for (let c = r.count(34); c--;) a.unexplained.push(uelem(r));
		return a;
	}

	// ------------------------------------------------------------------ v1.1: partitura, paginile, fișierele de pornire
	const orNull = (s) => (s === '' ? null : s);
	function snotes(r) {
		const a = [];
		for (let c = r.count(54); c--;) {
			const n = { on: r.rat(), duration: r.rat() }, f = r.e8(3, 'SCOR.note.flags');
			n.rest = !!(f & 1); n.unread = !!(f & 2); n.dir = DIR[r.e8(2, 'SCOR.note.dir')]; n.beam = r.id();
			const at = r.i, p = r.u32(), q = r.u32(), group = r.id();
			if ((p === 0) !== (q === 0) || (p === 0 && group !== null)) { r.i = at; r.fail('valoare', 'SCOR.note: tupletul cere p și q ≥ 1'); }
			n.tuplet = p ? { p, q, group } : null; n.heads = [];
			for (let k = r.count(50); k--;) {
				const h = { head: r.id(), pos: r.f64(), sign: orNull(r.str()) }, g = r.e8(7, 'SCOR.head.flags'), after = r.f64(), x = r.f64(), u = r.f64();
				h.after = g & 1 ? after : null; h.near = !!(g & 2); h.place = g & 4 ? [x, u] : null; h.tie = [null, true, false][r.e8(2, 'SCOR.head.tie')];
				const v = r.e8(15, 'SCOR.head.pitch'), step = r.i8(), oct = r.i8(), alter = r.i8(), midi = r.i32();
				h.pitch = v & 1 ? { step, oct, alter, midi, sure: !!(v & 2), tieIn: !!(v & 4), tieOut: !!(v & 8) } : null;
				n.heads.push(h);
			}
			a.push(n);
		}
		return a;
	}
	function sfact(r, o) { o.clef = orNull(r.str()); const has = r.e8(1, 'SCOR.fact.hasKey'), f = r.i8(); o.fifths = has ? f : null; return o; }
	function scor(r) {
		const s = { title: r.str(), cur: r.u32(), meter: orNull(r.str()), per: r.u32(), parts: [], staffFacts: [], rowFacts: [], pages: [], systems: [], measures: [], decisions: [] };
		for (let c = r.count(6); c--;) s.parts.push(sfact(r, {}));
		for (let c = r.count(14); c--;) s.staffFacts.push(sfact(r, { page: r.i32(), staff: r.i32() }));
		for (let c = r.count(12); c--;) s.rowFacts.push({ page: r.i32(), staff: r.i32(), parts: r.i32s() });
		for (let c = r.count(12); c--;) s.pages.push({ originY: r.f64(), staves: r.i32s() });
		for (let c = r.count(17); c--;) {
			const y = { page: r.i32(), staves: r.i32s(), parts: r.i32s(), seatSure: !!r.e8(1, 'SCOR.system.seatSure'), columns: [] };
			for (let k = r.count(31); k--;) {
				const f = r.e8(7, 'SCOR.column.flags'), x = { T: r.ratOr(f & 1), meter: orNull(r.str()), repeatStart: !!(f & 2), repeatEnd: !!(f & 4), bar: BAR[r.e8(2, 'SCOR.column.bar')] };
				const number = r.u32(), v = r.e8(7, 'SCOR.column.volta');
				x.volta = number ? { number, start: !!(v & 1), stop: !!(v & 2), closed: !!(v & 4) } : null;
				x.cells = r.i32s().map((i) => (i === -1 ? null : i));
				y.columns.push(x);
			}
			s.systems.push(y);
		}
		for (let c = r.count(68); c--;) {
			const m = { page: r.i32(), staff: r.i32(), index: r.i32(), measure: r.id(), system: r.i32(), column: r.i32(), part: r.i32(), status: STATUS[r.e8(3, 'SCOR.measure.status')], by: BY[r.e8(3, 'SCOR.measure.by')] };
			const f = r.e8(63, 'SCOR.measure.flags');
			m.resolved = !!(f & 2); m.short = !!(f & 4); m.verdict = r.str(); m.why = r.str(); m.clef = orNull(r.str()); m.clefSure = !!(f & 8);
			const k = r.i8(); m.fifths = f & 16 ? k : null; m.keySure = !!(f & 32); m.T = r.ratOr(f & 1); m.notes = snotes(r); m.options = [];
			for (let q = r.count(13); q--;) { const g = r.e8(3, 'SCOR.option.flags'), cost = r.f64(); m.options.push({ cost: g & 1 ? cost : null, short: !!(g & 2), notes: snotes(r) }); }
			s.measures.push(m);
		}
		for (let c = r.count(22); c--;) {
			const d = { page: r.i32(), staff: r.i32(), index: r.i32() }, at = r.i, b = r.e8(3, 'SCOR.decision.by');
			if (!b) { r.i = at; r.fail('enum', 'SCOR.decision.by: valoare necunoscută 0'); }
			d.by = BY[b]; d.pick = r.id(); d.short = !!r.e8(1, 'SCOR.decision.short'); d.notes = snotes(r);
			s.decisions.push(d);
		}
		return s;
	}
	function blob(r) { const n = r.count(1), b = new Uint8Array(r.dv.buffer, r.dv.byteOffset + r.start + r.i, n).slice(); r.i += n; return b; }
	function page(r) {
		const p = { state: STATE[r.e8(2, 'PAGE.state')], turn: r.e8(3, 'PAGE.turn') }, no = r.i32();
		p.no = no || null; p.file = r.id(); p.carry = orNull(r.str()); p.width = r.f64(); p.height = r.f64(); p.imageType = r.str(); p.image = blob(r); p.reading = r.val();
		return p;
	}
	const file = (r) => ({ name: r.str(), type: r.str(), data: blob(r) });

	// partitura: fiecare referință există, fiecare stare e susținută de ce scrie în fișier (aceleași mesaje ca în C++)
	const sameNotes = (a, b) => a.length === b.length && a.every((n, i) => n.on === b[i].on && n.duration === b[i].duration && n.rest === b[i].rest && n.unread === b[i].unread && n.heads.length === b[i].heads.length
		&& n.heads.every((h, k) => { const g = b[i].heads[k]; return h.head === g.head && h.pos === g.pos && h.sign === g.sign && h.tie === g.tie; }));
	function checkScore(d, at) {
		const s = d.scor, ref = (m) => { throw new IdsrError('referință', m, at); }, bad = (m) => { throw new IdsrError('valoare', m, at); };
		const staves = new Set(d.head.staves.map((x) => x.id)), heads = new Set(d.geom.heads.map((x) => x.id)), measures = new Set(d.musc.measures.map((x) => x.id)), none = (i) => (i === null ? -1 : i);
		if (s.pages.length !== d.pages.length) ref(`SCOR.pages: ${s.pages.length} pagini, dar fișierul are ${d.pages.length} chunk-uri PAGE`);
		if (s.cur && s.cur >= s.pages.length) ref(`SCOR.cur: pagina ${s.cur} nu există`);
		const placed = new Set();
		for (const p of s.pages) for (const k of p.staves) { if (!staves.has(k)) ref(`SCOR.page.staves: id necunoscut ${k}`); if (placed.has(k)) ref(`SCOR.page.staves: portativul ${k} stă pe două pagini`); placed.add(k); }
		if (placed.size !== staves.size) ref(`SCOR.page.staves: ${staves.size - placed.size} portative fără pagină`);
		for (const p of d.pages) if (p.file !== null && (p.file < 0 || p.file >= d.files.length)) ref(`PAGE.file: fișierul ${p.file} nu există`);
		const pageOk = (p, what) => { if (p < 0 || p >= s.pages.length) ref(`${what}: pagina ${p} nu există`); };
		const notesOk = (a, what) => {
			for (const n of a) {
				if (ratParts(n.on)[0] < 0n || ratParts(n.duration)[0] <= 0n) bad(`${what}: o notă începe înaintea măsurii ori nu durează nimic`);
				if (n.rest !== (n.heads.length === 0)) bad(`${what}: o pauză n-are capete, iar o notă are cel puțin unul`);
				for (const h of n.heads) if (h.head !== null && !heads.has(h.head)) ref(`${what}.head: id necunoscut ${h.head}`);
			}
		};
		const endOf = (a) => a.reduce((z, n) => Math.max(z, ratValue(n.on) + ratValue(n.duration)), 0);
		for (const f of s.staffFacts) pageOk(f.page, 'SCOR.staffFact');
		for (const f of s.rowFacts) pageOk(f.page, 'SCOR.rowFact');
		const key = (x) => `${x.page}:${x.staff}:${x.index}`, said = new Map(), seen = new Set();
		for (const x of s.decisions) { pageOk(x.page, 'SCOR.decision'); notesOk(x.notes, 'SCOR.decision'); if (said.has(key(x))) ref(`SCOR.decisions: măsura ${key(x)} are două decizii`); said.set(key(x), x); }
		s.measures.forEach((m, i) => {
			const id = key(m), w = 'SCOR.measure ' + id;
			pageOk(m.page, 'SCOR.measure'); notesOk(m.notes, 'SCOR.measure'); for (const o of m.options) notesOk(o.notes, 'SCOR.option');
			if (seen.has(id)) ref(`SCOR.measures: măsura ${id} apare de două ori`);
			seen.add(id);
			if (m.measure !== null && !measures.has(m.measure)) ref(`${w}: măsura MUSC necunoscută ${m.measure}`);
			const col = (s.systems[m.system] || { columns: [] }).columns[m.column];
			if (!col) ref(`${w}: coloana ei nu există`);
			if (m.part < 0 || m.part >= col.cells.length || col.cells[m.part] !== i) ref(`${w}: nu stă în coloana pe care o numește`);
			if ((m.status === 'deschisă') !== !m.resolved) bad(`${w}: deschisă înseamnă fără note hotărâte, iar orice altă stare cere notele`);
			if (!m.resolved && m.notes.length) bad(`${w}: are note fără să fie hotărâte`);
			const e = said.get(id);
			// (o decizie ale cărei note nu mai umplu măsura — metrul s-a schimbat după ea — rămâne scrisă, iar măsura redevine deschisă)
			if ((m.by !== null) !== !!e || (e && (e.by !== m.by || m.short !== e.short || (m.resolved && !sameNotes(e.notes, m.notes))))) bad(`${w}: nu se potrivește cu decizia omului`);
			if ((m.status === 'dovedită' && m.by !== null) || (m.status === 'verificată' && m.by === null)) bad(`${w}: starea nu se potrivește cu cine a hotărât-o`);
			const sure = m.status === 'dovedită' || m.status === 'verificată';
			if (sure && (!m.clefSure || !m.keySure)) bad(`${w}: sigură fără cheie ori armură sigură`);
			if (sure && m.T !== null) { const T = ratValue(m.T), z = endOf(m.notes); if (m.short ? z > T + 2e-3 : Math.abs(z - T) > 2e-3) bad(`${w}: sigură, dar notele nu umplu măsura`); }
		});
		for (const y of s.systems) {
			pageOk(y.page, 'SCOR.system');
			if (y.staves.length !== y.parts.length) bad('SCOR.system: fiecare portativ are o partidă');
			for (const k of y.staves) if (!staves.has(k)) ref(`SCOR.system.staves: id necunoscut ${k}`);
			for (const c of y.columns) for (const i of c.cells) if (i !== null && (i < 0 || i >= s.measures.length)) ref(`SCOR.column.cells: măsura ${none(i)} nu există`);
		}
	}

	// ------------------------------------------------------------------ referințele dintre chunk-uri
	function checkRefs(d, at) {
		const fail = (m) => { throw new IdsrError('referință', m, at); };
		const ids = (list, f, what) => { const s = new Set(); for (const x of list) { const id = f(x); if (s.has(id)) fail(`${what}: id dublu ${id}`); s.add(id); } return s; };
		const inn = (s, id, what, allowNone = false) => { if (allowNone && id === null) return; if (!s.has(id)) fail(`${what}: id necunoscut ${id === null ? -1 : id}`); };
		const all = (s, a, what) => { for (const x of a) inn(s, x, what); };
		const staves = ids(d.head.staves, (s) => s.id, 'HEAD.staves'), systems = ids(d.head.systems, (s) => s.id, 'HEAD.systems');
		for (const s of d.head.staves) inn(systems, s.system, 'HEAD.staff.system');
		for (const s of d.head.systems) all(staves, s.staves, 'HEAD.system.staves');
		const bars = ids(d.geom.bars, (b) => b.id, 'GEOM.bars'), heads = ids(d.geom.heads, (h) => h.id, 'GEOM.heads');
		const stems = ids(d.geom.stems, (s) => s.id, 'GEOM.stems'), beams = ids(d.geom.beams, (b) => b.id, 'GEOM.beams');
		for (const sl of d.geom.staffLines) inn(staves, sl.staff, 'GEOM.staffLines.staff');
		for (const b of d.geom.bars) { all(staves, b.staves, 'GEOM.bar.staves'); for (const kv of b.u) inn(staves, kv[0], 'GEOM.bar.u'); }
		for (const h of d.geom.heads) inn(staves, h.staff, 'GEOM.head.staff');
		for (const s of d.geom.stems) inn(staves, s.staff, 'GEOM.stem.staff');
		for (const b of d.geom.beams) all(stems, b.stems, 'GEOM.beam.stems');
		const notes = ids(d.musc.notes, (n) => n.head, 'MUSC.notes'), events = ids(d.musc.events, (e) => e.id, 'MUSC.events');
		const measures = ids(d.musc.measures, (m) => m.id, 'MUSC.measures'), vars = ids(d.ambg.variables, (v) => v.id, 'AMBG.variables');
		const varKind = new Map(d.ambg.variables.map((v) => [v.id, v.kind]));
		for (const n of d.musc.notes) { inn(heads, n.head, 'MUSC.note.head'); inn(staves, n.staff, 'MUSC.note.staff'); all(events, n.events, 'MUSC.note.events'); all(stems, n.stems, 'MUSC.note.stems'); }
		for (const e of d.musc.events) {
			inn(stems, e.stem, 'MUSC.event.stem', true); inn(staves, e.staff, 'MUSC.event.staff'); inn(measures, e.measure, 'MUSC.event.measure', true);
			all(notes, e.heads, 'MUSC.event.heads'); all(vars, e.vars, 'MUSC.event.vars');
			for (const x of e.readings) for (const kv of x.when) inn(vars, kv[0], 'MUSC.reading.when');
			// (Valul 1) k steaguri / d puncte ⇔ exact o variabilă steag-ambiguu / punct-ambiguu în vars (ea decide ipoteza)
			for (const [what, kind, k] of [['MUSC.event.hypFlags', 'steag-ambiguu', e.flags], ['MUSC.event.hypDots', 'punct-ambiguu', e.dots]]) {
				const n = e.vars.filter((v) => varKind.get(v) === kind).length;
				if ((k > 0) !== (n === 1) || n > 1) fail(`${what}: evenimentul ${e.id} are ${k} în ipoteză și ${n} variabile ${kind}`);
			}
			// (2f′ H5) o notă n-are simbol; pauza / nimic / nedecis numesc un semnal citire-concurentă al Stratului 3
			if (e.kind === 'notă') { if (e.symbol !== null) throw new IdsrError('valoare', `MUSC.event.symbol: evenimentul ${e.id} e o notă, dar numește simbolul ${e.symbol}`, at); }
			// (tija ori capul care nu e o notă: `nimic`, fără semnal)
			else if (!(e.kind === 'nimic' && e.symbol === null && (e.stem !== null || e.heads.length))) {
				if (e.symbol === null || e.symbol < 0 || e.symbol >= d.ambg.layer3Signals.length) fail(`MUSC.event.symbol: indice în afara semnalelor Stratului 3: ${e.symbol === null ? -1 : e.symbol}`);
				const k = d.ambg.layer3Signals[e.symbol] && d.ambg.layer3Signals[e.symbol].kind;
				// (pauza de măsură · pauza) o pauză fără tijă și fără capete numește semnalul ei pauză-de-măsură ori pauză; `nimic`: cerneala care semăna cu o pauză nu e una
				const rest = k === 'pauză-de-măsură' || k === 'pauză';
				if (rest && ((e.kind !== 'pauză' && !(e.kind === 'nimic' && k === 'pauză')) || e.stem !== null || e.heads.length)) throw new IdsrError('valoare', `MUSC.event.symbol: semnalul ${e.symbol} e o ${k}, dar evenimentul ${e.id} nu e o pauză fără tijă și fără capete`, at);
				if (!rest && k !== 'citire-concurentă') throw new IdsrError('valoare', `MUSC.event.symbol: semnalul ${e.symbol} (evenimentul ${e.id}) nu e o citire-concurentă`, at);
			}
		}
		for (const m of d.musc.measures) { inn(staves, m.staff, 'MUSC.measure.staff'); inn(bars, m.bars[0], 'MUSC.measure.barL', true); inn(bars, m.bars[1], 'MUSC.measure.barR', true); all(events, m.events, 'MUSC.measure.events'); }
		for (const l of d.musc.headStem) { inn(stems, l.stem, 'MUSC.headStem.stem'); inn(heads, l.head, 'MUSC.headStem.head'); }
		for (const l of d.musc.beamStem) { inn(beams, l.beam, 'MUSC.beamStem.beam'); inn(stems, l.stem, 'MUSC.beamStem.stem'); }
		for (const g of d.musc.beamGroups) all(stems, g, 'MUSC.beamGroups');
		for (const t of d.musc.tuplets) { inn(measures, t.measure, 'MUSC.tuplet.measure', true); all(stems, t.stems, 'MUSC.tuplet.stems'); all(events, t.events, 'MUSC.tuplet.events'); }
		// SYST (aceeași ordine a verificărilor ca în C++: prima abatere dă același mesaj)
		const systemOfStaff = new Map(d.head.staves.map((s) => [s.id, s.system]));
		const inSystem = (sys, st, what) => { inn(staves, st, what); if (systemOfStaff.get(st) !== sys) fail(`${what}: portativul ${st} nu e în sistemul ${sys}`); };
		const sgroupRefs = (a, what, wSys, wSt, wBar) => {
			ids(a, (g) => g.id, what);
			for (const g of a) { inn(systems, g.system, wSys); for (const st of g.staves) inSystem(g.system, st, wSt); all(bars, g.bars, wBar); }
		};
		sgroupRefs(d.syst.groups, 'SYST.groups', 'SYST.group.system', 'SYST.group.staves', 'SYST.group.bars');
		sgroupRefs(d.syst.compound, 'SYST.compound', 'SYST.compound.system', 'SYST.compound.staves', 'SYST.compound.bars');
		const compound = ids(d.syst.compound, (g) => g.id, 'SYST.compound');
		const staffOfMeasure = new Map(d.musc.measures.map((m) => [m.id, m.staff]));
		ids(d.syst.columns, (c) => c.id, 'SYST.columns');
		for (const c of d.syst.columns) {
			inn(systems, c.system, 'SYST.column.system');
			const ordered = c.proof[0] !== 'cerneală' || c.proof[1] !== 'cerneală';
			if ((c.alignment !== 'cerneală') !== ordered) throw new IdsrError('valoare', `SYST.column.alignment: „${c.alignment}” nu se potrivește cu proof (coloana ${c.id})`, at);
			inn(bars, c.between[0], 'SYST.column.between', true); inn(bars, c.between[1], 'SYST.column.between', true);
			for (const m of c.measures) {
				inSystem(c.system, m.staff, 'SYST.column.measure.staff');
				inn(bars, m.bars[0], 'SYST.column.measure.barL'); inn(bars, m.bars[1], 'SYST.column.measure.barR');
				inn(measures, m.measure, 'SYST.column.measure.measure', true);
				if (m.measure !== null && staffOfMeasure.get(m.measure) !== m.staff) fail(`SYST.column.measure.measure: măsura ${m.measure} nu e a portativului ${m.staff}`);
			}
		}
		for (const a of d.syst.staffAmbiguous) {
			if (a.signal < 0 || a.signal >= d.ambg.layer3Signals.length) fail(`SYST.staffAmbiguous.signal: indice în afara semnalelor Stratului 3: ${a.signal}`);
			inn(systems, a.system, 'SYST.staffAmbiguous.system');
			inSystem(a.system, a.staves[0], 'SYST.staffAmbiguous.staffA'); inSystem(a.system, a.staves[1], 'SYST.staffAmbiguous.staffB');
			if (a.staves[0] === a.staves[1]) throw new IdsrError('valoare', `SYST.staffAmbiguous: portativele A și B coincid (${a.staves[0]})`, at);
			inn(vars, a.var, 'SYST.staffAmbiguous.var', true);
			all(heads, a.heads, 'SYST.staffAmbiguous.heads'); all(stems, a.stems, 'SYST.staffAmbiguous.stems');
			for (const e of a.events) { inn(events, e.event, 'SYST.staffAmbiguous.event'); inn(measures, e.measures[0], 'SYST.staffAmbiguous.measureA', true); inn(measures, e.measures[1], 'SYST.staffAmbiguous.measureB', true); }
		}
		for (const b of d.syst.barOrBracket) {
			if (b.signal < 0 || b.signal >= d.ambg.layer3Signals.length) fail(`SYST.barOrBracket.signal: indice în afara semnalelor Stratului 3: ${b.signal}`);
			inn(systems, b.system, 'SYST.barOrBracket.system'); inn(bars, b.bar, 'SYST.barOrBracket.bar'); inn(compound, b.compound, 'SYST.barOrBracket.compound');
			for (const st of b.staves) inSystem(b.system, st, 'SYST.barOrBracket.staves');
		}
		// PERF: o cheie pentru fiecare portativ, o singură dată
		{
			const seen = new Set();
			for (const c of d.perf.clefs) { inn(staves, c.staff, 'PERF.clef.staff'); if (seen.has(c.staff)) fail(`PERF.clefs: portativul ${c.staff} are două chei`); seen.add(c.staff); }
			if (seen.size !== staves.size) fail(`PERF.clefs: ${staves.size - seen.size} portative fără cheie`);
		}
		for (const s of d.perf.spans) { inn(measures, s.measure, 'PERF.span.measure'); inn(staves, s.staff, 'PERF.span.staff'); }
		for (const n of d.perf.notes) { inn(staves, n.staff, 'PERF.note.staff'); inn(events, n.event, 'PERF.note.event'); inn(notes, n.head, 'PERF.note.head'); inn(measures, n.measure, 'PERF.note.measure'); }
		for (const m of d.ambg.measures) { inn(measures, m.measure, 'AMBG.measure'); all(vars, m.vars, 'AMBG.measure.vars'); all(events, m.unread, 'AMBG.measure.unread'); }
		const uRefs = (u) => { for (const c of u.contacts) inn(stems, c.stem, 'AMBG.unexplained.contact.stem'); all(stems, u.exempt, 'AMBG.unexplained.exempt'); all(heads, u.heads, 'AMBG.unexplained.heads'); all(stems, u.stems, 'AMBG.unexplained.stems'); all(beams, u.beams, 'AMBG.unexplained.beams');
			inn(vars, u.var, 'AMBG.unexplained.var', true);
			if (u.var !== null && varKind.get(u.var) !== 'steag-ambiguu' && varKind.get(u.var) !== 'punct-ambiguu') fail(`AMBG.unexplained.var: variabila ${u.var} nu e o ipoteză steag-ambiguu / punct-ambiguu`);
		};
		for (const m of d.ambg.measures) m.unexplained.forEach(uRefs);
		d.ambg.unexplained.forEach(uRefs);
		for (const v of d.ambg.variables) { all(stems, v.stems, 'AMBG.variable.stems'); all(events, v.events, 'AMBG.variable.events'); all(measures, v.measures, 'AMBG.variable.measures'); }
		for (const x of d.ambg.alternatives) {
			if (x.signal < 0 || x.signal >= d.ambg.layer3Signals.length) fail(`AMBG.alternative.signal: indice în afara semnalelor Stratului 3: ${x.signal}`);
			all(stems, x.stems, 'AMBG.alternative.stems'); all(heads, x.heads, 'AMBG.alternative.heads');
		}
	}

	// ------------------------------------------------------------------ fișierul
	function decode(input) {
		const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
		const n = bytes.length;
		const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
		if (n < 4) throw new IdsrError('trunchiat', `fișierul are ${n} octeți: lipsește magic-ul`, n);
		if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x53 || bytes[3] !== 0x52) throw new IdsrError('magic', 'magic greșit (aștept "IDSR")', 0);
		if (n < 8) throw new IdsrError('trunchiat', 'fișierul se termină în antetul fix', n);
		const major = dv.getUint16(4, true), minor = dv.getUint16(6, true);
		if (major !== MAJOR) throw new IdsrError('versiune', `versiunea majoră ${major} nu e citită de acest cititor (v${MAJOR})`, 4);
		if (n < HEADER_SIZE) throw new IdsrError('trunchiat', `fișierul se termină în antetul fix (${n} < ${HEADER_SIZE} octeți)`, n);
		const headerSize = dv.getUint32(8, true), flags = dv.getUint32(12, true), fileSize = dv.getBigUint64(16, true), crc = dv.getUint32(24, true);
		const precision = dv.getUint8(28), unit = dv.getUint8(29), reserved = dv.getUint16(30, true);
		const width = dv.getFloat64(32, true), height = dv.getFloat64(40, true), mmPerUnit = dv.getFloat64(48, true);
		const strict = minor <= MINOR;
		if (headerSize < HEADER_SIZE) throw new IdsrError('antet', `dimensiunea antetului ${headerSize} < ${HEADER_SIZE}`, 8);
		if (fileSize > BigInt(n)) throw new IdsrError('trunchiat', `fișierul are ${n} octeți, antetul declară ${fileSize}`, n);
		if (fileSize < BigInt(n)) throw new IdsrError('lungime', `octeți după sfârșitul declarat al fișierului (${n} > ${fileSize})`, Number(fileSize));
		if (headerSize > n) throw new IdsrError('trunchiat', 'antetul declarat depășește fișierul', n);
		{
			const z = new Uint8Array(bytes); // (o copie: slice pe un Buffer ar fi aceeași memorie)
			z[24] = z[25] = z[26] = z[27] = 0;
			const c = crc32(z);
			if (c !== crc) throw new IdsrError('crc', `CRC-32 ${c.toString(16).padStart(8, '0')} ≠ ${crc.toString(16).padStart(8, '0')} declarat`, 24);
		}
		if (precision > 2) throw new IdsrError('antet', `precizia scării necunoscută ${precision}`, 28);
		if (unit !== 0) throw new IdsrError('antet', `unitate necunoscută ${unit}`, 29);
		if (strict && reserved !== 0) throw new IdsrError('antet', 'câmpul rezervat trebuie să fie 0', 30);
		if (precision === 0 ? mmPerUnit !== 0 : !(Number.isFinite(mmPerUnit) && mmPerUnit > 0)) throw new IdsrError('antet', 'mm_per_unit trebuie să fie 0 (relative_only) sau finit și > 0', 48);
		if (!(Number.isFinite(width) && width >= 0 && Number.isFinite(height) && height >= 0)) throw new IdsrError('antet', 'dimensiunile paginii trebuie să fie finite și ≥ 0', 32);
		if (strict && (flags & ~7) >>> 0) throw new IdsrError('antet', `flag-uri necunoscute în v1.${minor}`, 12);

		const doc = {
			ok: true,
			file: { size: Number(fileSize), major, minor, headerSize, flags: { value: flags, hasStaves: !!(flags & FLAG_HAS_STAVES), l4ok: !!(flags & FLAG_L4_OK), meterKnown: !!(flags & FLAG_METER_KNOWN) }, crc: crc.toString(16).padStart(8, '0'), precision: PRECISION[precision], unit: 'pixel-sursă', width, height, mmPerUnit },
			chunks: [],
		};
		let at = headerSize, next = 0, extra = 0;
		const more = { pages: [], files: [] };
		const parsers = [head, geom, musc, syst, perf, ambg], keys = ['head', 'geom', 'musc', 'syst', 'perf', 'ambg'];
		while (at < n) {
			if (n - at < 8) throw new IdsrError('chunk', 'antet de chunk trunchiat la sfârșitul fișierului', at);
			let tag = '';
			for (let k = 0; k < 4; k++) {
				const c = bytes[at + k];
				if (c < 0x20 || c > 0x7E) throw new IdsrError('chunk', 'tag de chunk care nu e ASCII tipăribil', at);
				tag += String.fromCharCode(c);
			}
			const len = dv.getUint32(at + 4, true);
			if (len > n - at - 8) throw new IdsrError('chunk', `chunk-ul ${tag} depășește sfârșitul fișierului`, at);
			const known = TAGS.indexOf(tag);
			if (known >= 0) {
				if (known < next) throw new IdsrError('chunk', `chunk-ul ${tag} e dublu sau în afara ordinii HEAD, GEOM, MUSC, SYST, PERF, AMBG`, at);
				if (known > next) throw new IdsrError('chunk', `lipsește chunk-ul ${TAGS[next]} înaintea lui ${tag}`, at);
				const r = new Rd(dv, at + 8, len, at + 8);
				doc[keys[known]] = parsers[known](r);
				if (strict && r.i !== r.n) r.fail('structură', `octeți în plus la sfârșitul chunk-ului ${tag}`);
				next++;
			}
			const k = minor >= 1 ? EXTRA.indexOf(tag) : -1;
			if (k >= 0) {
				if (next < TAGS.length || k < extra || (k === 0 && more.scor) || (k === 3 && more.scribe !== undefined)) throw new IdsrError('chunk', `chunk-ul ${tag} e dublu sau în afara ordinii AMBG, SCOR, PAGE, FILE, SCRB`, at);
				extra = k;
				const r = new Rd(dv, at + 8, len, at + 8);
				if (k === 0) more.scor = scor(r); else if (k === 1) more.pages.push(page(r)); else if (k === 2) more.files.push(file(r)); else more.scribe = r.val();
				if (strict && r.i !== r.n) r.fail('structură', `octeți în plus la sfârșitul chunk-ului ${tag}`);
			}
			doc.chunks.push({ tag, offset: at, length: len, known: known >= 0 || k >= 0 });
			at += 8 + len;
		}
		if (next < TAGS.length) throw new IdsrError('chunk', `lipsește chunk-ul ${TAGS[next]}`, n);
		if (doc.file.flags.hasStaves !== (doc.head.staves.length > 0) || doc.file.flags.l4ok !== doc.ambg.ok || doc.file.flags.meterKnown !== doc.head.meter.known)
			throw new IdsrError('antet', 'flag-urile antetului nu se potrivesc cu conținutul', 12);
		checkRefs(doc, headerSize);
		if (more.scor) checkScore({ ...doc, ...more }, headerSize);
		else if (more.pages.length || more.files.length || more.scribe !== undefined) throw new IdsrError('chunk', 'lipsește chunk-ul SCOR înaintea paginilor', n);
		// (ordinea cheilor de nivel superior: ca în JSON-ul C++)
		return { ok: doc.ok, file: doc.file, chunks: doc.chunks, head: doc.head, geom: doc.geom, musc: doc.musc, syst: doc.syst, perf: doc.perf, ambg: doc.ambg, ...(more.scor ? { scor: more.scor, pages: more.pages, files: more.files, ...(more.scribe !== undefined ? { scribe: more.scribe } : {}) } : {}) };
	}
	// un chunk scris singur (salvarea automată le ține separat): valoarea lui, fără verificările dintre chunk-uri
	function part(bytes) {
		const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), tag = String.fromCharCode(...bytes.subarray(0, 4)), read = { SCOR: scor, PAGE: page, FILE: file, SCRB: (x) => x.val() }[tag];
		const r = new Rd(dv, 8, dv.getUint32(4, true), 8), v = read(r);
		if (r.i !== r.n || bytes.length !== r.n + 8) r.fail('structură', `octeți în plus la sfârșitul chunk-ului ${tag}`);
		return v;
	}
	// JSON-ul de diagnostic: octeții unei imagini ori ai unui fișier devin mărimea și CRC-ul lor, ca în C++
	const blobInfo = (b) => ({ size: b.length, crc: crc32(b).toString(16).padStart(8, '0') });
	const diagnostic = (d) => (d.scor ? { ...d, pages: d.pages.map((p) => ({ ...p, image: blobInfo(p.image) })), files: d.files.map((f) => ({ ...f, data: blobInfo(f.data) })) } : d);

	// ------------------------------------------------------------------ ajutoare pentru aplicație (fracții exacte)
	// "n" | "n/d" → [BigInt n, BigInt d]; și valoarea aproximativă (doar pentru afișare / redare, niciodată pentru logică)
	function ratParts(s) { const k = s.indexOf('/'); return k < 0 ? [BigInt(s), 1n] : [BigInt(s.slice(0, k)), BigInt(s.slice(k + 1))]; }
	function ratValue(s) { if (s === null || s === undefined) return NaN; const [n, d] = ratParts(s); return Number(n) / Number(d); }

	const WORDS = { PRECISION, FILL, EVENT_KINDS, BOUNDS, DIR, PROOF, CHECK, U_SOURCES, U_ROLES, U_PLACES, BAR, STATUS, BY, STATE };
	return { decode, part, diagnostic, WORDS, IdsrError, crc32, ratParts, ratValue, MAJOR, MINOR, HEADER_SIZE, TAGS };
});
