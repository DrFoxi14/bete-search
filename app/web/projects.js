/* IDSR · salvarea automată: plasa de siguranță a partiturilor deschise. Locul lor e fișierul `.idsr` de pe disc (disk.js); aici stă,
   după fiecare schimbare, același fișier `.idsr`, ținut pe bucăți (paginile citite și fișierele de pornire nu se rescriu la fiecare
   corectură) și lipit la loc, octet cu octet, la redeschidere. Totul rămâne pe calculatorul omului (IndexedDB).
   depozitul: { get(tabel, cheie), write([[tabel, cheie, valoare | undefined = șterge]]) într-o singură tranzacție, all(tabel) } */
'use strict';
(function (root) {
	const node = typeof module !== 'undefined', DOC = node ? require('./document.js') : root.DOC, ENC = node ? require('./idsr-encoder.js') : root.IDSR_ENCODER;
	const TABLES = ['proiecte', 'pagini', 'fisiere', 'bucati', 'scribi']; // (pagini, fisiere: proiectele vechi, dinainte de .idsr; se citesc și se mută)
	function browserStore(name = 'idsr') {
		let db = null;
		const open = () => (db = db || new Promise((ok, no) => {
			const q = indexedDB.open(name, 3);
			q.onupgradeneeded = () => { for (const t of TABLES) if (!q.result.objectStoreNames.contains(t)) q.result.createObjectStore(t); };
			q.onsuccess = () => { q.result.onversionchange = () => { q.result.close(); db = null; }; ok(q.result); };
			q.onerror = () => { db = null; no(q.error); }; q.onblocked = () => { db = null; no(new Error('partiturile sunt deschise și în altă fereastră, cu o versiune mai veche: închide-o')); };
		}));
		// (gata = tranzacția e scrisă, nu doar cererea primită)
		const run = async (t, mode, f) => { const d = await open(); return new Promise((ok, no) => { const x = d.transaction(t, mode), r = f(x); x.oncomplete = () => ok(r && r.result); x.onerror = x.onabort = () => no(x.error || new Error('scrierea a fost oprită')); }); };
		return { get: (t, k) => run(t, 'readonly', (x) => x.objectStore(t).get(k)), all: (t) => run(t, 'readonly', (x) => x.objectStore(t).getAll()),
			write: (l) => run([...new Set(l.map((w) => w[0]))], 'readwrite', (x) => { for (const [t, k, v] of l) if (v === undefined) x.objectStore(t).delete(k); else x.objectStore(t).put(v, k); }) };
	}
	function memoryStore() {
		const M = Object.fromEntries(TABLES.map((t) => [t, new Map()])), copy = (v) => (v === undefined ? v : structuredClone(v));
		return { get: async (t, k) => copy(M[t].get(k)), all: async (t) => [...M[t].values()].map(copy), write: async (l) => { for (const [t, k, v] of l) if (v === undefined) M[t].delete(k); else M[t].set(k, copy(v)); } };
	}
	const raw = async (b) => (b == null ? null : b instanceof Uint8Array ? b : new Uint8Array(await b.arrayBuffer()));
	function projects(store, now = Date.now) {
		let line = Promise.resolve(), waiting = 0, failed = null;
		const kept = new Map(); // (bucățile scrise deja: cheia → octeții)
		// (scrierile merg una după alta: ultima schimbare e ultima scrisă)
		const queue = (f) => { waiting++; const p = line.then(f); line = p.catch(() => {}).then(() => { waiting--; }); return p.then((v) => { failed = null; return v; }, (e) => { failed = e; throw e; }); };
		const gone = (r) => [['proiecte', r.id, undefined], ...(r.v === 2 ? [['bucati', r.id + ':partitura', undefined], ['bucati', r.id + ':scrib', undefined]] : []), ...[...Array(r.n).keys()].map((k) => [r.v === 2 ? 'bucati' : 'pagini', r.id + ':' + (r.v === 2 ? 'p' : '') + k, undefined]), ...[...Array(r.files).keys()].map((i) => [r.v === 2 ? 'bucati' : 'fisiere', r.id + ':' + (r.v === 2 ? 'f' : '') + i, undefined])];
		return {
			// written = DOC.write(doc, score); info = { stats, disk: { path, name, crc, dirty } | null }: starea pe scurt, pentru listă
			save: (doc, written, info = {}) => {
				const id = doc.id = doc.id || now().toString(36) + Math.random().toString(36).slice(2, 7);
				const rec = structuredClone({ id, v: 2, title: doc.title, n: written.pages.length, files: written.files.length, file: written.file, saved: now(), ...info });
				const l = [...written.pages.map((b, k) => ['bucati', id + ':p' + k, b]), ...written.files.map((b, i) => ['bucati', id + ':f' + i, b])];
				return queue(async () => {
					const fresh = l.filter(([, k, b]) => kept.get(k) !== b);
					await store.write([...fresh, ['bucati', id + ':partitura', written.core], ['bucati', id + ':scrib', written.tail && written.tail.length ? written.tail : undefined], ['proiecte', id, rec]]);
					for (const [, k, b] of fresh) kept.set(k, b);
				});
			},
			list: async () => (await store.all('proiecte')).sort((a, b) => b.saved - a.saved),
			// întoarce { doc, score, changed, disk } (doc.id = proiectul), sau null
			load: async (id) => {
				await line;
				const r = await store.get('proiecte', id);
				if (!r) return null;
				if (r.v === 2) {
					const get = async (k) => { const b = await store.get('bucati', id + ':' + k); if (!b) throw new Error('salvarea automată e incompletă'); return b; };
					const core = await get('partitura'), pages = [], files = [];
					for (let k = 0; k < r.n; k++) pages.push(await get('p' + k));
					for (let i = 0; i < r.files; i++) files.push(await get('f' + i));
					const o = DOC.read(ENC.assemble(r.file, [...core, ...pages, ...files, ...((await store.get('bucati', id + ':scrib')) || [])]));
					o.doc.id = id;
					return { ...o, disk: r.disk || null };
				}
				// (un proiect vechi: tabelele dinainte de .idsr; la prima salvare devine .idsr)
				const files = [], pages = [];
				for (let i = 0; i < r.files; i++) { const f = await store.get('fisiere', id + ':' + i); files.push({ name: (f && f.name) || r.title, type: (f && f.type) || '', data: (await raw(f)) || new Uint8Array(0) }); }
				for (let k = 0; k < r.n; k++) { const p = await store.get('pagini', id + ':' + k); if (p) pages.push({ ...p, imageType: 'image/jpeg', image: await raw(p.image) }); }
				const doc = { title: r.title, cur: Math.min(r.cur || 0, Math.max(0, pages.length - 1)), meter: r.meter, per: r.per, facts: { parts: [], staves: {}, rows: {}, ...r.facts }, edits: r.edits, files, pages };
				return { doc, score: DOC.buildScore(doc), changed: 0, disk: null, old: id };
			},
			remove: (id) => queue(async () => { const r = await store.get('proiecte', id); if (r) { await store.write(gone(r)); for (const k of [...kept.keys()]) if (k.startsWith(id + ':')) kept.delete(k); } }),
			// profilurile de scrib ținute minte, după nume
			scribes: async () => (await store.all('scribi')).sort((a, b) => a.name.localeCompare(b.name)),
			keepScribe: (P) => queue(() => store.write([['scribi', P.name, structuredClone(P)]])),
			dropScribe: (name) => queue(() => store.write([['scribi', name, undefined]])),
			idle: () => line, busy: () => waiting > 0, error: () => failed,
		};
	}
	const api = { projects, browserStore, memoryStore };
	if (node) module.exports = api; else root.PROJECTS = api;
})(this);
