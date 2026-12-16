'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('flag-row-cycle')
let pairs=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		pairs++
		const reject=()=>assert(!run().some(t=>t.stem===p.stem))
		const cut=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			cuts++
		}
		for(const id of [p.entry,p.bridge,...p.support,...p.parts.flatMap(q=>q.edges)]){
			const e=g.edges.find(t=>t.id===id)
			cut(e.points[Math.floor(e.points.length/2)])
		}
		r.signals.push({items:[{kind:'trăsătură',id:p.parts[0].items[0]}]})
		reject()
		r.signals.pop()
		const bridge=g.edges.find(e=>e.id===p.bridge),lines=bridge.lineIds
		bridge.lineIds=[]
		reject()
		bridge.lineIds=lines
		const s=r.stems.find(s=>s.id===p.stem),free=s.freePoint
		s.freePoint=s.headPoint
		reject()
		s.freePoint=free
	}
	g.edges.reverse()
	for(const e of g.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	r.stems.reverse()
	assert.deepEqual(run(),base)
}
assert(pairs&&cuts)
console.log({pairs,cuts})
