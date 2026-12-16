'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-chord-release')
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
		const edges=[...c.prior,...c.primary.edges,...c.inner.edges,...c.shaft,c.bridge,c.touch,...c.ledgers.flatMap(l=>l.edges)]
		for(const id of new Set(edges)){
			const e=g.edges.find(t=>t.id===id)
			cut(...e.points[Math.floor(e.points.length/2)])
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		for(const i of [c.near,c.far,...c.masses]){
			const [y,x]=g.masses[i].runs[0]
			cut(x,y)
			r.symbols.push({masses:[i]})
			reject()
			r.symbols.pop()
		}
		for(const v of [c.base,c.gate,...c.crossings]){
			const pairs=g.nodes[v].through
			g.nodes[v].through=[]
			reject()
			g.nodes[v].through=pairs
		}
		const extra=structuredClone(g.masses[c.masses[1]])
		extra.id=g.masses.length
		g.masses.push(extra)
		reject()
		g.masses.pop()
		const t=r.stems.find(s=>s.id===c.outer),tip=t.freePoint
		t.freePoint=null
		reject()
		t.freePoint=tip
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
