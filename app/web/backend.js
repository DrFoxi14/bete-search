/* IDSR · ce cere pagina de la calculator: citirea unei imagini, judecata ritmului, pagina unui PDF, o imagine pe care browserul n-o
   deschide, fișierele de pe disc. Două gazde, aceeași pagină:
     · serverul Node (app/server/server.js): /v2/citire, /v2/metru, /v2/pdf, /v2/imagine; discul e cel al browserului;
     · IDSR.app (desktop/): window.IDSR_NATIVE; aplicația pornește binarele (/v2/motor, /v2/strat4), ritmul se leagă aici (brain.js),
       iar dialogurile și discul sunt ale sistemului (mesajul nativ „idsr”). */
'use strict';
(function (root) {
	const NATIVE = !!root.IDSR_NATIVE;
	const native = (action, body = {}) => root.webkit.messageHandlers.idsr.postMessage({ action, ...body });
	async function send(url, body) { const r = await fetch(url, { method: 'POST', body }); if (!r.ok) { let e = r.statusText; try { e = (await r.json()).error; } catch (x) { /* fără explicație */ } throw new Error(e || 'eroare ' + r.status); } return r; }
	const json = async (url, body) => { const j = await (await send(url, body)).json(); if (j.ok === false) throw new Error(j.error || 'eroare'); return j; };
	const B = NATIVE ? root.BRAIN.make((q) => send('/v2/strat4', JSON.stringify(q) + '\n').then((r) => r.json())) : null;
	const plain = (v) => JSON.parse(JSON.stringify(v));
	const page = (W, H, meter, v, scribe) => { const h = new TextEncoder().encode(JSON.stringify({ width: W, height: H, format: 'gray8', meter, ...scribe }) + '\n'), b = new Uint8Array(h.length + v.length); b.set(h); b.set(v, h.length); return b; };

	// scribe: ce știe profilul scribului (SCRIBE.ask), sau nimic
	const read = async (W, H, v, meter, scribe) => {
		if (!B) return json('/v2/citire', page(W, H, meter || 'auto', v, scribe));
		const R = await json('/v2/motor', page(W, H, undefined, v, scribe));
		if (R.relations) R.brain = plain(await B.brain(R.relations, meter || null));
		return R;
	};
	const judge = async (relations, meter, carry) => {
		if (!B) return json('/v2/metru', JSON.stringify({ meter, relations, carry }));
		const b = plain(await B.brain(relations, meter, carry));
		if (b.error) throw new Error(b.error);
		return b;
	};
	const pdf = async (data, k) => { const r = await send('/v2/pdf?pagina=' + k, data); return { n: +r.headers.get('X-Pagini'), blob: await r.blob() }; };
	const image = async (data) => (await send('/v2/imagine', data)).blob();

	// --- discul. un fișier deschis: { name, type, data: Uint8Array, path? (IDSR.app), handle? (browserele care dau voie) } ---
	const FILES = [{ description: 'Partitură IDSR', accept: { 'application/x-idsr': ['.idsr'] } }];
	function download(name, data, type) {
		const a = document.createElement('a');
		a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 10000);
	}
	// (IDSR.app: locul îl alege omul în dialogul sistemului; crc = ce era în fișier data trecută, null = nu contează)
	const put = (path, data, crc) => json('/disc/scrie?cale=' + encodeURIComponent(path) + (crc == null ? '' : '&crc=' + crc), data);
	const crcOf = (b) => new DataView(b.buffer, b.byteOffset).getUint32(24, true);
	// scrie fișierul .idsr; where = { path | handle, name, crc } de data trecută, sau null (întreabă unde). Întoarce noul loc ori null
	// (omul a renunțat). Dacă fișierul de pe disc nu mai e cel scris ultima dată, întreabă înainte să-l înlocuiască
	async function save(name, data, where) {
		const crc = crcOf(data), other = 'Fișierul „' + name + '” s-a schimbat pe disc de când l-ai deschis aici. Îl înlocuiesc cu partitura de pe ecran?';
		if (NATIVE) {
			const at = where && where.path ? { path: where.path, name: where.name } : await native('where', { name, kind: 'idsr' });
			if (!at) return null;
			let r = await put(at.path, data, where && where.path ? where.crc : null);
			if (r.conflict) { if (!root.confirm(other)) return null; r = await put(at.path, data, null); }
			return { ...at, crc };
		}
		if (root.showSaveFilePicker) {
			let h = where && where.handle;
			if (h) { const f = await h.getFile().catch(() => null); if (f && f.size > 28 && where.crc != null && crcOf(new Uint8Array(await f.slice(0, 32).arrayBuffer())) !== where.crc && !root.confirm(other)) return null; }
			else { try { h = await root.showSaveFilePicker({ suggestedName: name, types: FILES }); } catch (e) { if (e.name === 'AbortError') return null; throw e; } }
			const w = await h.createWritable(); await w.write(data); await w.close();
			return { handle: h, name: h.name, crc };
		}
		download(name, data, 'application/x-idsr');
		return { name, crc };
	}
	async function exportFile(name, data, type, kind) {
		if (!NATIVE) { download(name, data, type); return { name }; }
		const at = await native('where', { name, kind });
		if (at) await put(at.path, typeof data === 'string' ? new TextEncoder().encode(data) : data, null);
		return at;
	}
	const fromNative = (l) => Promise.all((l || []).map(async (f) => { const r = await fetch('/disc/citeste?cale=' + encodeURIComponent(f.path)); if (!r.ok) throw new Error(`„${f.name}” nu se poate citi`); return { name: f.name, type: '', path: f.path, data: new Uint8Array(await r.arrayBuffer()) }; }));
	const fromBrowser = (l) => Promise.all([...l].map(async (f) => ({ name: f.name || '', type: f.type || '', handle: f.handle || null, data: new Uint8Array(await f.arrayBuffer()) })));
	const pick = NATIVE ? async (kind) => fromNative(await native('open', { kind })) : null; // (în browser, dialogul e al câmpului de fișiere)
	const tell = (state) => { if (NATIVE) native('state', state); };
	const ready = () => (NATIVE ? native('ready').then(fromNative) : Promise.resolve([]));
	root.BACKEND = { NATIVE, read, judge, pdf, image, save, exportFile, pick, fromNative, fromBrowser, tell, ready, native };
})(window);
