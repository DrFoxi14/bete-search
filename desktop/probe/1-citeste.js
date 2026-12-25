await until(() => full(), 85, 'citirea tuturor paginilor');
await until(() => !document.querySelector('#save').disabled, 5, 'butonul Salvează');
// (ce aplicația n-a putut citi la începutul rândurilor, spune omul: cheia sol, armură fără semne)
for (let i = 0; i < 20; i++) {
	const q = [...document.querySelectorAll('select')].find((x) => x.offsetParent && x.selectedOptions[0] && /^necitit/.test(x.selectedOptions[0].textContent));
	if (!q) break;
	q.value = [...q.options].some((o) => o.value === 'sol') ? 'sol' : '0'; q.dispatchEvent(new Event('change', { bubbles: true })); await wait(150);
}
await IDSRapp.settled();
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
await IDSRapp.settled(); // (recitirea cu scrisul învățat din corectură)
const after = count(), fixed = st.score.byId.get(id), learned = Object.keys(st.doc.learned || {}).length, marks = ((st.doc.scribe || {}).marks || []).length;
button('#save'); await until(() => st.disk && !st.disk.dirty, 20, 'salvarea pe disc');
await IDSRapp.xml(); await IDSRapp.midi(); await IDSRapp.idle();
return JSON.stringify({ pages: st.doc.pages.length, before, after, learned, marks, id, status: fixed.status, by: fixed.by, disk: st.disk.name, saved: document.querySelector('#saved').textContent, toast: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent, hash: await digest(state()) });
