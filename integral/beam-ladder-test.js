'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-ladder')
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
		const edges=[...c.support.edges,...c.ports,...c.outer.edges,...c.inner.edges,...c.links.flatMap(t=>t.edges),c.branch,c.twig.edge,c.twig.side,c.twig.forward]
		for(const id of new Set(edges)){
			const e=g.edges.find(t=>t.id===id)
			cut(...e.points[Math.floor(e.points.length/2)])
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		for(const i of [c.mass,...c.masses]){
			const [y,x]=g.masses[i].runs[0]
			cut(x,y)
			r.symbols.push({masses:[i]})
			reject()
			r.symbols.pop()
		}
		for(const v of [c.twig.joint,...c.support.crossings,...c.links.flatMap(t=>t.crossings||[])]){
			const pairs=g.nodes[v].through
			g.nodes[v].through=[]
			reject()
			g.nodes[v].through=pairs
		}
		for(const gap of c.support.gaps){
			const [x,y]=gap.point.map(Math.round)
			assert(!im.v[x+y*im.width])
			for(const pixel of g.nodes[gap.node].pixels)cut(...pixel)
		}
		const extra=structuredClone(g.masses[c.masses[0]])
		extra.id=g.masses.length
		g.masses.push(extra)
		reject()
		g.masses.pop()
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
