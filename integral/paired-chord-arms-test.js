'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('paired-chord-arms')
let pairs=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		pairs++
		const reject=()=>assert(!run().some(t=>t.beam===p.beam))
		const cut=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			cuts++
		}
		for(const id of p.edges){
			const e=g.edges.find(t=>t.id===id)
			cut(e.points[Math.floor(e.points.length/2)])
		}
		if(p.loop!=null){
			const loop=g.edges.find(e=>e.id===p.loop)
			const original=loop.lineIds
			loop.lineIds=original.filter(i=>i!==p.level)
			reject()
			loop.lineIds=original
		}else{
			const [y,x]=g.masses[p.mass].runs[0]
			cut([x,y])
		}
		for(const id of p.continuations||[]){
			const u=r.unexplained.find(t=>t.kind==='trăsătură'&&t.edges.includes(id))
			const owners=u.ledgerHeads
			u.ledgerHeads=[]
			reject()
			u.ledgerHeads=owners
		}
		for(const part of p.parts){
			r.symbols.push({edges:part.body})
			reject()
			r.symbols.pop()
			for(const field of ['beamStem','headStem']){
				const old=r.links[field]
				r.links[field]=old.filter(t=>t.stemId!==part.stem)
				reject()
				r.links[field]=old
			}
		}
	}
	g.edges.reverse()
	for(const e of g.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	r.stems.reverse()
	r.heads.reverse()
	assert.deepEqual(run(),base)
}
assert(pairs&&cuts)
console.log({pairs,cuts})
