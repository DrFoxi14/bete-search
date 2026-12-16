'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-bar-crossing')
let tested=0,cuts=0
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
	r.stems.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.bar===c.bar))
		function cut(x,y){
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		const edges=[...c.legs,...c.track,...c.shaft,...c.crossings.flatMap(t=>t.edges),c.headEdge,...c.arms]
		for(const id of new Set(edges)){
			const e=g.edges.find(t=>t.id===id)
			cut(...e.points[Math.floor(e.points.length/2)])
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		for(const v of [c.base,...c.crossings.map(t=>t.v)]){
			const pairs=g.nodes[v].through
			g.nodes[v].through=[]
			reject()
			g.nodes[v].through=pairs
		}
		const full=g.edges
		g.edges=full.filter(e=>e.a!==e.b||!e.lineIds.includes(c.beam))
		assert.deepEqual(run(),base)
		g.edges=full
		const parallel=structuredClone(full.find(e=>e.id===c.track[0]))
		parallel.id=1+Math.max(...full.map(e=>e.id))
		g.edges.push(parallel)
		reject()
		g.edges.pop()
		for(const i of c.members){
			const s=r.stems.find(t=>t.id===i),role=i===c.reverse?'headPoint':'freePoint',tip=s[role]
			s[role]=null
			reject()
			s[role]=tip
		}
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
