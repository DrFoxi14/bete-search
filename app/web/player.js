/* IDSR · redarea PERF cu Web Audio: un sintetizator aditiv simplu (pian electric curat, fără eșantioane), anvelopă ADSR,
   Play / Pause / Stop, tempo ajustabil. Ora fiecărei note vine EXCLUSIV din PERF: onset și durată exacte (Rat, în pătrimi),
   convertite în secunde prin tabelul de tempo al fișierului, scalat de cursorul BPM (factor = BPM / tempoul de la 0).
   Detuning-ul în cenți și velocity-ul vin tot din PERF. Planificare cu fereastră anticipată (lookahead), ca să nu depindă
   de ritmul cadrelor. */
'use strict';
(function (root) {
	const LOOKAHEAD = 0.25, TICK_MS = 30;

	class IDSRPlayer {
		constructor() {
			this.ctx = null; this.master = null;
			this.notes = []; this.end = 0; this.tempos = [{ at: 0, bpm: 120 }]; this.base = 120; this.bpm = 120;
			this.state = 'stopped'; this.q0 = 0; this.anchor = null; this.next = 0; this.voices = []; this.timer = null;
			this.onstate = null;
		}
		// perf: chunk-ul PERF decodat (forma JSON de diagnostic: Rat ca șiruri "n" sau "n/d")
		load(perf) {
			this.stop();
			const R = (s) => root.IDSR.ratValue(s);
			this.notes = perf.notes.map((n) => ({ on: R(n.onset), dur: R(n.duration), midi: n.midi, cents: n.cents, vel: n.velocity, head: n.head })).filter((n) => Number.isFinite(n.on) && n.dur > 0).sort((a, b) => a.on - b.on || a.midi - b.midi);
			this.end = Math.max(R(perf.total) || 0, ...this.notes.map((n) => n.on + n.dur), 0);
			this.tempos = perf.tempos.length ? perf.tempos.map((t) => ({ at: R(t.at), bpm: t.bpm })).sort((a, b) => a.at - b.at) : [{ at: 0, bpm: 120 }];
			this.base = this.tempos[0].bpm;
		}
		// secunde (la tempoul scalat) de la 0 până la pătrimea q, și inversa
		sec(q) {
			const f = this.bpm / this.base, T = this.tempos;
			let s = 0;
			for (let i = 0; i < T.length; i++) {
				const a = i === 0 ? 0 : T[i].at, b = i + 1 < T.length ? T[i + 1].at : Infinity;
				if (q <= a) break;
				s += ((Math.min(q, b) - a) * 60) / (T[i].bpm * f);
			}
			return s;
		}
		quarter(s) {
			const f = this.bpm / this.base, T = this.tempos;
			let acc = 0;
			for (let i = 0; i < T.length; i++) {
				const a = i === 0 ? 0 : T[i].at, b = i + 1 < T.length ? T[i + 1].at : Infinity, k = (T[i].bpm * f) / 60;
				const len = (b - a) / k;
				if (s <= acc + len) return a + (s - acc) * k;
				acc += len;
			}
			return 0;
		}
		position() {
			if (this.state !== 'playing' || !this.anchor) return this.q0;
			return this.quarter(this.anchor.s + (this.ctx.currentTime - this.anchor.t));
		}
		ensure() {
			if (this.ctx) return;
			const AC = root.AudioContext || root.webkitAudioContext;
			this.ctx = new AC();
			const comp = this.ctx.createDynamicsCompressor();
			comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
			this.master = this.ctx.createGain();
			this.master.gain.value = 0.55;
			this.master.connect(comp); comp.connect(this.ctx.destination);
		}
		play() {
			if (!this.notes.length) return;
			this.ensure();
			if (this.ctx.state === 'suspended') this.ctx.resume();
			if (this.q0 >= this.end) this.q0 = 0;
			this.state = 'playing';
			this.rebase(this.q0);
			clearInterval(this.timer);
			this.timer = setInterval(() => this.pump(), TICK_MS);
			this.pump();
			this.emit();
		}
		pause() { if (this.state !== 'playing') return; this.q0 = this.position(); this.halt(); this.state = 'paused'; this.emit(); }
		stop() { this.halt(); this.q0 = 0; this.state = 'stopped'; this.emit(); }
		setBpm(bpm) {
			if (!(bpm > 0)) return;
			if (this.state === 'playing') { const q = this.position(); this.silence(); this.bpm = bpm; this.rebase(q); this.pump(); }
			else this.bpm = bpm;
		}
		emit() { if (this.onstate) this.onstate(this.state); }
		halt() { clearInterval(this.timer); this.timer = null; this.silence(); this.anchor = null; }
		// ancorează pătrimea q la ora curentă a contextului; notele deja începute dinainte de q sună pe restul duratei
		rebase(q) {
			const t = this.ctx.currentTime + 0.04;
			this.anchor = { s: this.sec(q), t };
			this.next = 0;
			while (this.next < this.notes.length && this.notes[this.next].on < q) {
				const n = this.notes[this.next];
				if (n.on + n.dur > q + 1e-9) this.voice(n, t, this.sec(n.on + n.dur) - this.sec(q));
				this.next++;
			}
		}
		pump() {
			if (this.state !== 'playing') return;
			const now = this.ctx.currentTime, horizon = now + LOOKAHEAD;
			while (this.next < this.notes.length) {
				const n = this.notes[this.next], t = this.anchor.t + (this.sec(n.on) - this.anchor.s);
				if (t > horizon) break;
				this.voice(n, Math.max(now, t), this.sec(n.on + n.dur) - this.sec(n.on));
				this.next++;
			}
			this.voices = this.voices.filter((v) => v.stop > now);
			// sfârșitul: notele deja pornite își termină singure release-ul
			if (this.position() >= this.end) { clearInterval(this.timer); this.timer = null; this.anchor = null; this.voices = []; this.q0 = 0; this.state = 'stopped'; this.emit(); }
		}
		// pian electric curat: parțiale armonice cu descreștere proprie + un „clopoțel” scurt la atac; ADSR pe ansamblu
		voice(n, t, dur) {
			const ctx = this.ctx, f0 = 440 * Math.pow(2, (n.midi - 69) / 12);
			const vel = Math.max(0.05, Math.min(1, n.vel / 127)), peak = 0.2 * vel;
			const A = 0.006, D = 0.35, Sus = 0.45, Rel = 0.18;
			const hold = Math.max(A + 0.02, dur * 0.97);
			const env = ctx.createGain();
			env.gain.setValueAtTime(0, t);
			env.gain.linearRampToValueAtTime(peak, t + A);
			env.gain.setTargetAtTime(peak * Sus, t + A, D / 3);
			env.gain.setTargetAtTime(peak * Sus * 0.35, t + A + D, Math.max(0.3, hold));
			env.gain.cancelScheduledValues(t + hold);
			env.gain.setTargetAtTime(0, t + hold, Rel / 4);
			env.connect(this.master);
			const end = t + hold + Rel + 0.05, oscs = [];
			const partial = (mul, amp, decay) => {
				if (f0 * mul > 16000) return;
				const o = ctx.createOscillator(), g = ctx.createGain();
				o.type = 'sine'; o.frequency.value = f0 * mul; o.detune.value = n.cents || 0;
				g.gain.setValueAtTime(amp, t);
				if (decay) g.gain.setTargetAtTime(amp * 0.05, t, decay);
				o.connect(g); g.connect(env);
				o.start(t); o.stop(end);
				oscs.push(o);
			};
			partial(1, 1, 0);
			partial(2, 0.32, 0.9);
			partial(3, 0.12, 0.45);
			partial(4, 0.06, 0.25);
			partial(7.02, 0.05, 0.04);
			partial(14.1, 0.025, 0.02);
			this.voices.push({ env, oscs, start: t, stop: end });
		}
		silence() {
			if (!this.ctx) return;
			const now = this.ctx.currentTime;
			for (const v of this.voices) {
				v.env.gain.cancelScheduledValues(now);
				v.env.gain.setTargetAtTime(0, now, 0.015);
				for (const o of v.oscs) try { o.stop(now + 0.1); } catch (e) { /* oscilator deja oprit */ }
			}
			this.voices = [];
		}
	}
	root.IDSRPlayer = IDSRPlayer;
})(typeof window !== 'undefined' ? window : globalThis);
