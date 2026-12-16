'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-flag-end')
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
		const reject=()=>assert(!run().some(t=>t.anchor===c.anchor))
		function cut(x,y){
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		const edges=[c.leg,...c.track,...c.shaft,...c.tails,...c.crossings.flatMap(t=>t.edges),...c.headEdges,
			...(c.arms||c.rowEdges),...c.intermediate.flatMap(t=>t.edges)]
		for(const id of new Set(edges)){
			const e=g.edges.find(t=>t.id===id)
			cut(...e.points[Math.floor(e.points.length/2)])
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		if(c.mass!==undefined){
			const [y,x]=g.masses[c.mass].runs[0]
			cut(x,y)
			r.symbols.push({masses:[c.mass]})
			reject()
			r.symbols.pop()
		}
		for(const v of [...c.crossings.map(t=>t.v),...c.intermediate.flatMap(t=>t.joints),...(c.joint===undefined?[]:[c.joint])]){
			const pairs=g.nodes[v].through
			g.nodes[v].through=[]
			reject()
			g.nodes[v].through=pairs
		}
		for(const i of c.members){
			const s=r.stems.find(t=>t.id===i),tip=s.freePoint
			s.freePoint=null
			reject()
			s.freePoint=tip
		}
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
