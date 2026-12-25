await until(() => st.disk && st.disk.name && full(), 30, 'deschiderea fișierului .idsr');
const hash = await digest(state()), bytes = DOC.bytes(DOC.write(st.doc, st.score)), id = st.doc.id;
const out = JSON.stringify({ pages: st.doc.pages.length, count: count(), disk: st.disk.name, dirty: st.disk.dirty, toast: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent, hash, bytes: bytes.length, sha: [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('') });
await IDSRapp.idle(); const P = PROJECTS.projects(PROJECTS.browserStore()); await P.remove(id); // (proba nu lasă urme în „Partiturile mele”)
return out;
