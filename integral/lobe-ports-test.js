'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('lobe-ports')
let tested=0,cuts=0,withdrawn=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
		e.lineIds.reverse()
	}
	g.edges.reverse()
	for(const line of input.res.lines)line.points.reverse()
	r.symbols.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.mass===c.mass))
		const m=g.masses[c.mass],saddles=m.saddles
		m.saddles=[]
		reject()
		m.saddles=saddles
		for(const t of c.contacts){
			const stem=r.stems.find(s=>s.id===t.stem)
			const point=stem.headPoint
			stem.headPoint=stem.freePoint
			reject()
			stem.headPoint=point
			withdrawn++
			for(const id of [t.edge,...t.crossing.edges]){
				const e=g.edges.find(e=>e.id===id)
				const [x,y]=e.points[0].map(Math.round),k=y*im.width+x,old=im.v[k]
				im.v[k]=0
				reject()
				im.v[k]=old
				cuts++
			}
		}
		tested++
	}
	assert.deepEqual(run(),base)
}
assert(tested&&cuts>=tested&&withdrawn)
console.log({tested,cuts,withdrawn})
