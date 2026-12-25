await until(() => st.doc.pages.some((p) => p.state === 'citesc'), 20, 'începutul citirii');
await wait(700); await IDSRapp.idle(); const id = st.doc.id; const P = PROJECTS.projects(PROJECTS.browserStore()); await P.remove(id);
return JSON.stringify({ states: st.doc.pages.map((p) => p.state) }); // (se închide cu motoarele pornite)
