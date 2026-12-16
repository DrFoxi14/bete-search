'use strict'
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const read=(dir,page)=>require('../data/int-results/'+dir+'/'+page+'.json')
const before='pen-ownership',after='pen-continuity'
const old=read(before,'audit'),current=read(after,'audit')
assert.deepEqual(Object.keys(current.coverage),pages)
for(const page of pages){
	const a=read(before,page),b=read(after,page)
	for(const [kind,ids] of Object.entries(old.coverage[page])){
		for(const id of ids)assert(current.coverage[page][kind]?.includes(id),[page,kind,id].join(' '))
	}
	// Compare paths by content, independent of proposal indices.
	for(const kind of ['notes','pairs','flags']){
		const keys=r=>r[kind].map(p=>JSON.stringify(kind==='notes'?p:
			[p.edges,(p.notes||[p.note]).map(i=>r.notes[i])]))
		const available=keys(a)
		for(const id of keys(b)){
			const pos=available.indexOf(id)
			assert(pos>=0,'Review new V1 proposal '+page+' '+kind+' '+id)
			available.splice(pos,1)
		}
	}
}
console.log('V1 coverage retained, no new proposals',pages.length)
