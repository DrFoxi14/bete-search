'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('sign-branches')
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
		const mark=r.symbols.find(t=>t.id===c.symbol)
		const reject=()=>assert(!run().some(t=>t.symbol===mark.id))
		for(const id of c.rim){
			const edge=g.edges.find(e=>e.id===id)
			const [x,y]=edge.points[0].map(Math.round),k=y*im.width+x
			const old=im.v[k]
			im.v[k]=0
			reject()
			im.v[k]=old
			cuts++
		}
		if(c.tips.length>2){
			const ids=[...c.spans,...c.witnesses].map(t=>t.line)
			const saved=input.res.lines
			// Remove the sampled strokes without disturbing the graph or image.
			input.res.lines=saved.map(t=>ids.includes(t.id)?{...t,points:[]}:t)
			reject()
			input.res.lines=saved
			withdrawn++
		}
		tested++
	}
	assert.deepEqual(run(),base)
}
assert(tested&&cuts>=tested&&withdrawn)
console.log({tested,cuts,withdrawn})
