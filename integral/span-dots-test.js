'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('span-dots')
let attached=0,isolated=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		if(p.ports)attached++
		else isolated++
		const reject=()=>assert(!run().some(t=>t.stem===p.stem))
		const m=g.masses[p.masses[0]]
		const cut=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			cuts++
		}
		const [y,x]=m.runs[0]
		cut([x,y])
		for(const id of [...p.edges||[],...p.paths?.flat()||[]]){
			const pts=g.edges.find(e=>e.id===id).points
			cut(pts[0])
			pts.reverse()
		}
		r.heads.push({id:-1,staff:r.heads.find(h=>h.id===p.head).staff,x:m.x,y:m.y})
		reject()
		r.heads.pop()
		r.signals.push({items:[{kind:'masă',id:m.id}]})
		reject()
		r.signals.pop()
		for(const field of ['headStem','beamStem']){
			const old=r.links[field]
			for(const link of old.filter(q=>[p.stem,p.nextStem].includes(q.stemId))){
				r.links[field]=old.filter(q=>q!==link)
				reject()
			}
			r.links[field]=old
		}
		assert.deepEqual(run(),base)
	}
}
assert(attached&&isolated)
console.log({attached,isolated,cuts})
