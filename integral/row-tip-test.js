'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('row-tip')
let tips=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const p of base){
		tips++
		const reject=()=>assert(!run().some(t=>t.tip===p.tip))
		for(const id of p.edges){
			const pts=g.edges.find(e=>e.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			const k=Math.round(y)*im.width+Math.round(x),v=im.v[k]
			assert(v)
			im.v[k]=0
			reject()
			im.v[k]=v
			cuts++
			pts.reverse()
		}
		r.heads.push({...r.heads.find(h=>h.id===p.head),id:-1})
		reject()
		r.heads.pop()
		r.signals.push({items:[{kind:'trăsătură',id:p.stroke}]})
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
assert(tips)
console.log({tips,cuts})
