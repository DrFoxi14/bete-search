'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {candidates}=require('./pen-lenses')
let tested=0
for(const page of pages){
	const read=stage=>JSON.parse(fs.readFileSync('data/int-results/integral-'+stage+'/'+page+'.json','utf8'))
	const proofs=read('pen-lenses').relations.signals.filter(t=>t.source==='pen-lenses').map(t=>t.proof)
	if(!proofs.length)continue
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const input=read('pen-fragment'),r=input.relations
	r.signals=r.signals.filter(t=>t.kind!=='punte-deschisă')
	r.stems.reverse()
	r.frame.d=r.frame.d.map(x=>-x)
	const canonical=a=>a.slice().sort((x,y)=>x.line-y.line)
	assert.deepEqual(canonical(candidates(input,im)),canonical(proofs))
	for(const p of proofs){
		const items=r.unexplained
		r.unexplained=items.filter(t=>t.kind!=='masă'||t.id!==p.masses[0])
		assert(!candidates(input,im).some(q=>q.line===p.line))
		r.unexplained=items
		const shaft=r.stems.find(s=>s.id===p.stems[1])
		const ids=shaft.lineIds
		shaft.lineIds=[]
		assert(!candidates(input,im).some(q=>q.line===p.line))
		shaft.lineIds=ids
		tested++
	}
}
assert(tested>0)
console.log('Verified independent lens groups',tested)
