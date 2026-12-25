/* IDSR · scriitorul formatului nativ `.idsr` (docs/idsr-format-v1.md): documentul de diagnostic al cititorului
   (idsr-decoder.js: aceleași chei, aceleași cuvinte) → octeți. Codarea unui document e una singură: decodare → codare dă exact
   aceiași octeți, la fel ca `idsr --recode-idsr` (C++). Fără DOM.
     IDSR_ENCODER.encode(doc)                 → Uint8Array (fișierul întreg)
     IDSR_ENCODER.chunk(tag, valoare)         → Uint8Array (un chunk, cu antetul lui)
     IDSR_ENCODER.assemble(fișier, chunk-uri) → fișierul din chunk-uri gata scrise */
'use strict';
(function (root) {
	const IDSR = typeof module !== 'undefined' ? require('./idsr-decoder.js') : root.IDSR;
	const UTF8 = new TextEncoder();
	const at = (list, what) => { const m = new Map(list.map((x, i) => [x, i])); return (x) => { const v = x === undefined ? null : x; if (!m.has(v)) throw new Error(`codare: ${what}: valoare necunoscută „${v}”`); return m.get(v); }; };
	const W1 = IDSR.WORDS, dir = at(W1.DIR, 'sensul'), fill = at(W1.FILL, 'umplerea'), kind = at(W1.EVENT_KINDS, 'felul evenimentului'), bounds = at(W1.BOUNDS, 'granițele');
	const proof = at(W1.PROOF, 'proveniența'), checked = at(W1.CHECK, 'verificarea'), source = at(W1.U_SOURCES, 'sursa'), role = at(W1.U_ROLES, 'rolul'), place = at(W1.U_PLACES, 'locul');
	const status = at(W1.STATUS, 'starea'), by = at(W1.BY, 'cine a hotărât'), bar = at(W1.BAR, 'bara'), state = at(W1.STATE, 'starea paginii'), precision = at(W1.PRECISION, 'precizia');

	class W {
		constructor(n = 1 << 12) { this.b = new Uint8Array(n); this.dv = new DataView(this.b.buffer); this.n = 0; }
		room(k) {
			if (this.n + k <= this.b.length) return;
			const b = new Uint8Array(Math.max(2 * this.b.length, this.n + k));
			b.set(this.b.subarray(0, this.n)); this.b = b; this.dv = new DataView(b.buffer);
		}
		u8(v) { this.room(1); this.b[this.n++] = v; }
		flag(v) { this.u8(v ? 1 : 0); }
		i8(v) { this.u8(v & 0xFF); }
		u16(v) { this.room(2); this.dv.setUint16(this.n, v, true); this.n += 2; }
		u32(v) { this.room(4); this.dv.setUint32(this.n, v, true); this.n += 4; }
		i32(v) { this.room(4); this.dv.setInt32(this.n, v, true); this.n += 4; }
		id(v) { this.i32(v == null ? -1 : v); }
		i64(v) { this.room(8); this.dv.setBigInt64(this.n, BigInt(v), true); this.n += 8; }
		f64(v) { this.room(8); this.dv.setFloat64(this.n, v == null ? NaN : v, true); this.n += 8; }
		raw(b) { this.room(b.length); this.b.set(b, this.n); this.n += b.length; }
		str(s) { const b = UTF8.encode(s || ''); this.u32(b.length); this.raw(b); }
		blob(b) { b = b || new Uint8Array(0); this.u32(b.length); this.raw(b); }
		rat(s) { const [n, d] = IDSR.ratParts(s == null ? '0' : s); this.i64(n); this.i64(d); }
		list(l, f) { this.u32(l.length); for (const x of l) f(x); }
		ids(l) { this.list(l, (x) => this.id(x)); }
		strs(l) { this.list(l, (x) => this.str(x)); }
		rats(l) { this.list(l, (x) => this.rat(x)); }
		val(v) {
			if (v == null) return this.u8(0);
			if (typeof v === 'boolean') return this.u8(v ? 2 : 1);
			if (typeof v === 'number') { this.u8(3); return this.f64(v); }
			if (typeof v === 'string') { this.u8(4); return this.str(v); }
			if (Array.isArray(v)) { this.u8(5); this.u32(v.length); for (const x of v) this.val(x); return undefined; }
			this.u8(6);
			const k = Object.keys(v).filter((x) => v[x] !== undefined);
			this.u32(k.length); for (const x of k) { this.str(x); this.val(v[x]); }
			return undefined;
		}
		vals(l) { this.list(l, (x) => this.val(x)); }
		done() { return this.b.slice(0, this.n); }
	}

	function head(w, h) {
		w.str(h.engine); w.str(h.src); w.str(h.sourceName); w.str(h.requestedMeter); w.u32(h.sourceWidth); w.u32(h.sourceHeight);
		const F = h.frame || { theta: 0, thetaStaff: 0, d0: [0, 0], n0: [0, 0], S: 0, sign: 1 };
		w.flag(h.frame); for (const x of [F.theta, F.thetaStaff, ...F.d0, ...F.n0, F.S]) w.f64(x);
		w.i8(F.sign);
		w.list(h.staves, (s) => { w.i32(s.id); w.i32(s.system); for (const x of [s.S, s.thickness, s.U0, s.U1, ...s.origin]) w.f64(x); });
		w.list(h.systems, (s) => { w.i32(s.id); w.ids(s.staves); });
		const m = h.meter;
		w.flag(m.known); w.str(m.source); w.i32(m.num); w.i32(m.den); w.rat(m.T); w.str(m.reason); w.ids(m.witnesses);
		w.list(m.totals, (t) => { w.rat(t.total); w.ids(t.measures); }); w.rats(m.candidates);
	}
	function geom(w, g) {
		w.list(g.staffLines, (sl) => { w.i32(sl.staff); w.list(sl.rows, (r) => { w.f64(r.a); w.f64(r.b); w.list(r.pieces, (p) => { w.id(p.lineId); w.flag(p.kind === 'curve'); w.f64(p.thickness); w.list(p.points, (q) => { w.f64(q[0]); w.f64(q[1]); }); }); }); });
		w.list(g.bars, (b) => { w.i32(b.id); w.id(b.lineId); for (const x of [b.x1, b.y1, b.x2, b.y2, b.thickness]) w.f64(x); w.ids(b.staves); w.list(b.u, (q) => { w.i32(q[0]); w.f64(q[1]); }); });
		w.list(g.heads, (h) => { w.i32(h.id); w.i32(h.staff); for (const x of [h.x, h.y, h.rx, h.ry, h.angle, h.u, h.v]) w.f64(x); w.u8(fill(h.fill)); w.u8((h.split ? 1 : 0) | (h.fillAmbiguous ? 2 : 0)); });
		w.list(g.stems, (s) => { w.i32(s.id); w.i32(s.staff); w.id(s.lineId); for (const x of [s.x1, s.y1, s.x2, s.y2, s.thickness, s.u, s.vTop, s.vBottom]) w.f64(x); w.i8(s.headEnd == null ? -1 : s.headEnd); w.u8(dir(s.dir)); });
		w.list(g.beams, (b) => { w.i32(b.id); w.id(b.lineId); for (const x of [b.x1, b.y1, b.x2, b.y2, b.thickness, b.angle]) w.f64(x); w.ids(b.stems); });
	}
	function musc(w, m) {
		w.list(m.notes, (n) => { w.i32(n.head); w.i32(n.staff); w.ids(n.events); w.ids(n.stems); w.f64(n.pos); w.i32(n.step == null ? 0 : n.step); w.flag(n.step != null); w.rat(n.alter); w.flag(n.alterSource === 'observată'); w.u8(fill(n.fill)); w.u8((n.split ? 1 : 0) | (n.fillAmbiguous ? 2 : 0)); });
		w.list(m.events, (e) => {
			w.i32(e.id); w.id(e.stem); w.i32(e.staff); w.id(e.measure); w.f64(e.u); w.u8(dir(e.dir)); w.u8(fill(e.fill)); w.u8((e.readable ? 1 : 0) | (e.duration != null ? 2 : 0) | (e.value != null ? 4 : 0));
			w.u8(kind(e.kind)); w.id(e.symbol); w.i32(e.beamCount); w.u8(e.flags); w.u8(e.dots); w.rat(e.duration); w.rat(e.value); w.rat(e.factor); w.ids(e.heads); w.ids(e.tuplets); w.ids(e.vars); w.rats(e.options);
			w.list(e.readings, (r) => { w.rat(r.duration); w.flag(r.ink); w.list(r.when, (q) => { w.i32(q[0]); w.u8(q[1]); }); }); w.strs(e.sources); w.strs(e.why);
		});
		w.list(m.measures, (x) => { w.i32(x.id); w.i32(x.staff); w.i32(x.index); w.id(x.bars[0]); w.id(x.bars[1]); w.u8(bounds(x.bounds)); w.ids(x.events); });
		w.list(m.headStem, (l) => { w.i32(l.stem); w.i32(l.head); w.flag(l.side === 'dreapta'); w.u8(dir(l.end)); });
		w.list(m.beamStem, (l) => { w.i32(l.beam); w.i32(l.stem); });
		w.list(m.beamGroups, (g) => w.ids(g));
		w.list(m.tuplets, (t) => { w.i32(t.id); w.id(t.measure); w.flag(t.kind === 'implicit'); w.i64(t.p); w.i64(t.q); w.rat(t.nominal); w.rat(t.actual); w.ids(t.stems); w.ids(t.events); });
	}
	function syst(w, y) {
		for (const l of [y.groups, y.compound]) w.list(l, (g) => { w.i32(g.id); w.i32(g.system); w.ids(g.staves); w.ids(g.bars); });
		w.list(y.columns, (c) => {
			w.i32(c.id); w.i32(c.system); w.i32(c.index); w.u8(proof(c.alignment)); w.u8(proof(c.proof[0])); w.u8(proof(c.proof[1])); w.id(c.between[0]); w.id(c.between[1]); w.u8(checked(c.check)); w.rats(c.common);
			w.list(c.measures, (m) => { w.i32(m.staff); w.i32(m.bars[0]); w.i32(m.bars[1]); w.id(m.measure); w.rats(m.totals); w.str(m.excluded); });
		});
		w.list(y.staffAmbiguous, (a) => { w.i32(a.signal); w.i32(a.system); w.i32(a.staves[0]); w.i32(a.staves[1]); w.id(a.var); w.ids(a.heads); w.ids(a.stems); w.list(a.events, (e) => { w.i32(e.event); w.id(e.measures[0]); w.id(e.measures[1]); }); });
		w.list(y.barOrBracket, (b) => { w.i32(b.signal); w.i32(b.system); w.i32(b.bar); w.i32(b.compound); w.flag(b.edge === 'sfârșit'); w.ids(b.staves); });
	}
	function perf(w, p) {
		w.list(p.clefs, (c) => { w.i32(c.staff); w.str(c.clef); w.u8(0); }); w.str(p.basis); w.list(p.tempos, (t) => { w.rat(t.at); w.f64(t.bpm); });
		w.list(p.spans, (s) => { w.i32(s.measure); w.i32(s.staff); w.rat(s.start); w.rat(s.length); w.flag(s.played); w.str(s.reason); });
		w.list(p.notes, (n) => { w.rat(n.onset); w.rat(n.duration); w.f64(n.onsetSec); w.f64(n.durationSec); w.i32(n.midi); w.f64(n.cents); w.u8(n.velocity); w.u8(n.channel); w.i32(n.staff); w.i32(n.event); w.i32(n.head); w.i32(n.measure); });
		w.rat(p.total); w.f64(p.totalSec);
	}
	function ambg(w, a) {
		const uelem = (u) => { w.u8(source(u.source)); w.i32(u.id); w.str(u.kind); w.str(u.class); w.u8(role(u.role)); w.list(u.contacts, (c) => { w.i32(c.stem); w.u8(place(c.at)); }); w.ids(u.exempt); w.ids(u.heads); w.ids(u.stems); w.ids(u.beams); w.id(u.var); };
		const WHY = { 'cerneală-neexplicată': 8, 'citiri-multiple': 16, 'fără-dovadă-vizuală': 32 };
		w.flag(a.ok); w.str(a.error);
		w.list(a.measures, (m) => {
			w.i32(m.measure); w.str(m.verdict); w.u8((m.total != null ? 1 : 0) | (m.inkContradiction ? 2 : 0) | (m.sumReadable != null ? 4 : 0) | (WHY[m.tupletForbiddenWhy] || 0));
			w.rat(m.total); w.rats(m.totals); w.str(m.gapKind); w.rat(m.gap); w.str(m.readings); w.str(m.solutions); w.str(m.via); w.ids(m.vars); w.ids(m.unread); w.rat(m.sumReadable); w.str(m.overflow); w.str(m.search); w.val(m.detail); w.vals(m.signals); w.str(m.blocked); w.str(m.rule); w.list(m.unexplained, uelem);
		});
		w.list(a.variables, (v) => { w.i32(v.id); w.str(v.kind); w.ids(v.stems); w.ids(v.events); w.ids(v.measures); w.strs(v.readings); w.ids(v.options); w.id(v.value); });
		w.vals(a.layer3Signals); w.list(a.alternatives, (x) => { w.i32(x.signal); w.str(x.kind); w.ids(x.stems); w.ids(x.heads); w.strs(x.readings); w.list(x.altPos, (p) => w.f64(p)); });
		w.vals(a.staffSignals); w.vals(a.scoreSignals); w.strs(a.uncovered); w.list(a.unexplained, uelem);
	}

	// --- v1.1: partitura, paginile, fișierele de pornire ---
	function snotes(w, l) {
		w.list(l, (n) => {
			w.rat(n.on); w.rat(n.duration); w.u8((n.rest ? 1 : 0) | (n.unread ? 2 : 0)); w.u8(dir(n.dir)); w.id(n.beam); w.u32(n.tuplet ? n.tuplet.p : 0); w.u32(n.tuplet ? n.tuplet.q : 0); w.id(n.tuplet ? n.tuplet.group : null);
			w.list(n.heads, (h) => {
				const p = h.pitch, x = h.place || [0, 0];
				w.id(h.head); w.f64(h.pos); w.str(h.sign); w.u8((h.after != null ? 1 : 0) | (h.near ? 2 : 0) | (h.place ? 4 : 0)); w.f64(h.after == null ? 0 : h.after); w.f64(x[0]); w.f64(x[1]); w.u8(h.tie == null ? 0 : h.tie ? 1 : 2);
				w.u8(p ? 1 | (p.sure ? 2 : 0) | (p.tieIn ? 4 : 0) | (p.tieOut ? 8 : 0) : 0); w.i8(p ? p.step : 0); w.i8(p ? p.oct : 0); w.i8(p ? p.alter : 0); w.i32(p ? p.midi : 0);
			});
		});
	}
	function scor(w, s) {
		const fact = (f) => { w.str(f.clef); w.flag(f.fifths != null); w.i8(f.fifths == null ? 0 : f.fifths); };
		w.str(s.title); w.u32(s.cur); w.str(s.meter); w.u32(s.per); w.list(s.parts, fact);
		w.list(s.staffFacts, (f) => { w.i32(f.page); w.i32(f.staff); fact(f); }); w.list(s.rowFacts, (f) => { w.i32(f.page); w.i32(f.staff); w.ids(f.parts); });
		w.list(s.pages, (p) => { w.f64(p.originY); w.ids(p.staves); });
		w.list(s.systems, (y) => {
			w.i32(y.page); w.ids(y.staves); w.ids(y.parts); w.flag(y.seatSure);
			w.list(y.columns, (c) => { const v = c.volta; w.u8((c.T != null ? 1 : 0) | (c.repeatStart ? 2 : 0) | (c.repeatEnd ? 4 : 0)); w.rat(c.T); w.str(c.meter); w.u8(bar(c.bar)); w.u32(v ? v.number : 0); w.u8(v ? (v.start ? 1 : 0) | (v.stop ? 2 : 0) | (v.closed ? 4 : 0) : 0); w.ids(c.cells); });
		});
		w.list(s.measures, (m) => {
			w.i32(m.page); w.i32(m.staff); w.i32(m.index); w.id(m.measure); w.i32(m.system); w.i32(m.column); w.i32(m.part); w.u8(status(m.status)); w.u8(by(m.by));
			w.u8((m.T != null ? 1 : 0) | (m.resolved ? 2 : 0) | (m.short ? 4 : 0) | (m.clefSure ? 8 : 0) | (m.fifths != null ? 16 : 0) | (m.keySure ? 32 : 0));
			w.str(m.verdict); w.str(m.why); w.str(m.clef); w.i8(m.fifths == null ? 0 : m.fifths); w.rat(m.T); snotes(w, m.notes);
			w.list(m.options, (o) => { w.u8((o.cost != null ? 1 : 0) | (o.short ? 2 : 0)); w.f64(o.cost == null ? 0 : o.cost); snotes(w, o.notes); });
		});
		w.list(s.decisions, (d) => { w.i32(d.page); w.i32(d.staff); w.i32(d.index); w.u8(by(d.by)); w.id(d.pick); w.flag(d.short); snotes(w, d.notes); });
	}
	function page(w, p) { w.u8(state(p.state)); w.u8(p.turn); w.i32(p.no || 0); w.id(p.file); w.str(p.carry); w.f64(p.width); w.f64(p.height); w.str(p.imageType); w.blob(p.image); w.val(p.reading); }
	function file(w, f) { w.str(f.name); w.str(f.type); w.blob(f.data); }

	const WRITE = { HEAD: head, GEOM: geom, MUSC: musc, SYST: syst, PERF: perf, AMBG: ambg, SCOR: scor, PAGE: page, FILE: file, SCRB: (w, v) => w.val(v) };
	function chunk(tag, v) {
		const w = new W(v && v.data ? v.data.length + 1024 : 1 << 14);
		w.raw(UTF8.encode(tag)); w.u32(0); WRITE[tag](w, v); w.dv.setUint32(4, w.n - 8, true);
		return w.done();
	}
	// antetul fix + chunk-urile gata scrise: lungimea și CRC-ul se completează la sfârșit
	function assemble(F, chunks) {
		const w = new W(IDSR.HEADER_SIZE), size = chunks.reduce((a, c) => a + c.length, IDSR.HEADER_SIZE);
		w.raw(UTF8.encode('IDSR')); w.u16(1); w.u16(F.minor); w.u32(IDSR.HEADER_SIZE); w.u32((F.flags.hasStaves ? 1 : 0) | (F.flags.l4ok ? 2 : 0) | (F.flags.meterKnown ? 4 : 0)); w.i64(size); w.u32(0);
		w.u8(precision(F.precision)); w.u8(0); w.u16(0); w.f64(F.width); w.f64(F.height); w.f64(F.mmPerUnit);
		const b = new Uint8Array(size);
		b.set(w.done());
		let n = IDSR.HEADER_SIZE;
		for (const c of chunks) { b.set(c, n); n += c.length; }
		new DataView(b.buffer).setUint32(24, IDSR.crc32(b), true);
		return b;
	}
	const encode = (d) => assemble(d.file, [chunk('HEAD', d.head), chunk('GEOM', d.geom), chunk('MUSC', d.musc), chunk('SYST', d.syst), chunk('PERF', d.perf), chunk('AMBG', d.ambg), ...(d.scor ? [chunk('SCOR', d.scor)] : []), ...(d.pages || []).map((p) => chunk('PAGE', p)), ...(d.files || []).map((f) => chunk('FILE', f)), ...(d.scribe !== undefined ? [chunk('SCRB', d.scribe)] : [])]);
	const api = { encode, chunk, assemble };
	if (typeof module !== 'undefined') module.exports = api; else root.IDSR_ENCODER = api;
})(typeof self !== 'undefined' ? self : this);
