await until(() => st.doc.pages.length > 1 && full(), 85, 'citirea tuturor paginilor');
await until(() => !document.querySelector('#save').disabled, 5, 'butonul Salvează');
const before = count();
// corectura cu un click, prin aceleași butoane ca omul: următoarea măsură portocalie, a doua citire propusă
// (dacă măsura mai are un semn necitit, rămâne albastră: Înapoi, și următoarea)
let id = null;
for (let i = 0; i < 60 && !id; i++) {
	button('#next'); await wait(150);
	const m = st.sel, b = document.querySelector('#side [data-pick="1"]');
	if (!b) continue;
	b.click(); await wait(150);
	if (st.score.byId.get(m).status === 'verificat') { id = m; break; }
	button('#undo'); await wait(150); st.sel = m;
}
if (!id) throw new Error('nicio măsură portocalie nu s-a putut verifica cu un click');
const after = count(), fixed = st.score.byId.get(id);
button('#save'); await until(() => st.disk && !st.disk.dirty, 20, 'salvarea pe disc');
await IDSRapp.xml(); await IDSRapp.midi(); await IDSRapp.idle();
return JSON.stringify({ pages: st.doc.pages.length, before, after, id, status: fixed.status, by: fixed.by, disk: st.disk.name, saved: document.querySelector('#saved').textContent, toast: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent, hash: await digest(state()) });
