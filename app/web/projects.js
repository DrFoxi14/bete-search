/* IDSR · partiturile salvate: fiecare partitură deschisă e un proiect — paginile citite, imaginile lor, fișierul de pornire,
   metrul, cheile spuse de om și toate corecțiile. Se scrie singur, după fiecare schimbare, în browserul omului (IndexedDB):
   nimic nu ajunge pe server. O pagină încă necitită se citește la redeschidere, din fișierul păstrat.
   depozitul: { get(tabel, cheie), put(tabel, cheie, valoare), del(tabel, cheie), all(tabel) }, promisiuni; în teste, unul din memorie. */
'use strict';
(function (root) {
	const TABLES = ['proiecte', 'pagini', 'fisiere'];
	function browserStore(name = 'idsr') {
		let db = null;
		const open = () => (db = db || new Promise((ok, no) => {
			const q = indexedDB.open(name, 1);
			q.onupgradeneeded = () => { for (const t of TABLES) if (!q.result.objectStoreNames.contains(t)) q.result.createObjectStore(t); };
			q.onsuccess = () => ok(q.result); q.onerror = () => { db = null; no(q.error); };
		}));
		// (gata = tranzacția e scrisă, nu doar cererea primită)
		const run = async (t, mode, f) => { const d = await open(); return new Promise((ok, no) => { const x = d.transaction(t, mode), r = f(x.objectStore(t)); x.oncomplete = () => ok(r.result); x.onerror = x.onabort = () => no(x.error || new Error('scrierea a fost oprită')); }); };
		return { get: (t, k) => run(t, 'readonly', (s) => s.get(k)), put: (t, k, v) => run(t, 'readwrite', (s) => s.put(v, k)), del: (t, k) => run(t, 'readwrite', (s) => s.delete(k)), all: (t) => run(t, 'readonly', (s) => s.getAll()) };
	}
	function memoryStore() {
		const M = Object.fromEntries(TABLES.map((t) => [t, new Map()])), copy = (v) => (v === undefined ? v : structuredClone(v));
		return { get: async (t, k) => copy(M[t].get(k)), put: async (t, k, v) => { M[t].set(k, copy(v)); }, del: async (t, k) => { M[t].delete(k); }, all: async (t) => [...M[t].values()].map(copy) };
	}
	function projects(store, now = Date.now) {
		let line = Promise.resolve(), waiting = 0, failed = null;
		// (scrierile merg una după alta: ultima schimbare e ultima scrisă)
		const queue = (f) => { waiting++; const p = line.then(f); line = p.catch(() => {}).then(() => { waiting--; }); return p.then((v) => { failed = null; return v; }, (e) => { failed = e; throw e; }); };
		const pageOf = (p) => ({ state: ['gata', 'gol'].includes(p.state) ? p.state : 'asteapta', turn: p.turn || 0, no: p.no || null, f: p.f, carry: p.carry || null, R: p.R || null, image: p.image || null });
		return {
			// proiectul întreg, la deschiderea fișierelor
			create: (doc, files) => {
				const id = doc.id = now().toString(36) + Math.random().toString(36).slice(2, 7);
				return queue(async () => { for (let i = 0; i < files.length; i++) await store.put('fisiere', id + ':' + i, files[i]); });
			},
			// ce a hotărât omul și starea pe scurt (pentru lista de proiecte)
			save: (doc, stats) => {
				const rec = structuredClone({ id: doc.id, v: 1, title: doc.title, cur: doc.cur, meter: doc.meter, per: doc.per, facts: doc.facts, edits: doc.edits, n: doc.pages.length, files: doc.files, stats, saved: now() });
				return queue(() => store.put('proiecte', rec.id, rec));
			},
			savePage: (doc, k) => { const p = pageOf(doc.pages[k]), key = doc.id + ':' + k; return queue(() => store.put('pagini', key, p)); },
			list: async () => (await store.all('proiecte')).sort((a, b) => b.saved - a.saved),
			load: async (id) => {
				await line;
				const r = await store.get('proiecte', id);
				if (!r) return null;
				const files = [];
				for (let i = 0; i < r.files; i++) files.push(await store.get('fisiere', id + ':' + i));
				const pages = [];
				for (let k = 0; k < r.n; k++) { const p = await store.get('pagini', id + ':' + k); if (p) pages.push({ ...p, file: files[p.f] || null }); }
				return { id, title: r.title, cur: Math.min(r.cur || 0, Math.max(0, pages.length - 1)), meter: r.meter, per: r.per, facts: { parts: [], staves: {}, rows: {}, ...r.facts }, edits: r.edits, files: r.files, pages };
			},
			remove: (id) => queue(async () => {
				const r = await store.get('proiecte', id);
				if (!r) return;
				await store.del('proiecte', id);
				for (let k = 0; k < r.n; k++) await store.del('pagini', id + ':' + k);
				for (let i = 0; i < r.files; i++) await store.del('fisiere', id + ':' + i);
			}),
			idle: () => line, busy: () => waiting > 0, error: () => failed,
		};
	}
	const api = { projects, browserStore, memoryStore };
	if (typeof module !== 'undefined') module.exports = api; else root.PROJECTS = api;
})(this);
