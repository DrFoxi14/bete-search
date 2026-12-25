// (partea comună a probelor: se lipește în fața fiecăreia)
const st = IDSRv2, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, s, what) => { for (const end = Date.now() + s * 1000; Date.now() < end; await wait(100)) if (f()) return; throw new Error('nu s-a întâmplat: ' + what + ' · ' + document.querySelector('#toast').textContent + ' · ' + JSON.stringify(st.disk)); };
const full = () => st.doc.pages.length && st.doc.pages.every((p) => p.state === 'gata' || p.state === 'gol' || p.state === 'eroare');
const button = (sel) => { const b = document.querySelector(sel); if (!b || b.disabled) throw new Error('butonul lipsește: ' + sel); b.click(); };
// tot ce știe partitura, ca text: paginile, măsurile cu notele și înălțimile lor, semnele, faptele, corecturile
const state = () => JSON.stringify({ title: st.doc.title, meter: st.doc.meter, facts: st.doc.facts, edits: st.doc.edits, pages: st.doc.pages.map((p) => [p.state, p.no, p.turn, p.image && p.image.length]), files: st.doc.files.map((f) => [f.name, f.data.length]),
	systems: st.score.systems.map((s) => s.staves), measures: st.score.measures.map((m) => [m.id, m.status, m.T, m.final, m.pitch, m.options && m.options.map((o) => o.notes), m.by, m.short, m.ctx.clef, m.ctx.fifths, [...m.tieOut]]), cols: st.score.systems.map((s) => s.cols.map((c) => [c.T, c.left, c.right])) });
const count = () => { const c = {}; for (const m of st.score.measures) c[m.status] = (c[m.status] || 0) + 1; return c; };
const digest = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
