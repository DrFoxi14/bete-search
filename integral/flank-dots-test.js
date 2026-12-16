'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('flank-dots')
let pairs=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		pairs++
		const reject=()=>assert(!run().some(t=>t.edge===p.edge))
		const {d,n}=r.frame
		for(const side of p.flanks){
			const pixels=side.map(([u,v])=>Math.round(u*d[0]+v*n[0])+im.width*Math.round(u*d[1]+v*n[1]))
			const old=pixels.map(k=>im.v[k])
			assert(old.every(Boolean))
			for(const k of pixels)im.v[k]=0
			reject()
			pixels.forEach((k,i)=>im.v[k]=old[i])
			cuts++
		}
		const edge=g.edges.find(e=>e.id===p.edge)
		const [x,y]=edge.points[Math.floor(edge.points.length/2)]
		const k=Math.round(y)*im.width+Math.round(x),value=im.v[k]
		assert(value)
		im.v[k]=0
		reject()
		im.v[k]=value
		cuts++
		edge.points.reverse()
		r.heads.push({...r.heads.find(h=>h.id===p.head),id:-1})
		reject()
		r.heads.pop()
		r.signals.push({items:[{kind:'contur',id:p.edge}]})
		reject()
		r.signals.pop()
		for(const key of ['headStem','beamStem']){
			const old=r.links[key]
			for(const stem of [p.stem,p.nextStem]){
				r.links[key]=old.filter(q=>q.stemId!==stem)
				reject()
			}
			r.links[key]=old
		}
		assert.deepEqual(run(),base)
	}
}
assert(pairs)
console.log({pairs,cuts})
