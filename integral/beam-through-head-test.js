'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('beam-through-head')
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
		const reject=()=>assert(!run().some(t=>t.line===c.line))
		function cut(x,y){
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		const sides=c.witnesses.flatMap(w=>w.sides)
		for(const id of new Set([...c.bridges,...c.tracks[0],...c.witnesses.flatMap(w=>[...w.track,w.tail]),...sides])){
			const pts=g.edges.find(e=>e.id===id).points
			cut(...pts[Math.floor(pts.length/2)])
			if(sides.includes(id))continue
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		for(const v of [...c.gates.slice(1,-1),...c.witnesses.flatMap(w=>w.junctions)]){
			const before=g.nodes[v].through
			g.nodes[v].through=[]
			reject()
			g.nodes[v].through=before
		}
		const mass=g.masses[c.mass],nodes=mass.nodes
		for(const v of [c.gates.at(-1),c.ports.at(-1)]){
			mass.nodes=nodes.filter(i=>i!==v)
			reject()
			mass.nodes=nodes
		}
		const [y,x]=mass.runs[0]
		cut(x,y)
		const first=g.nodes[c.gap.tip],old=[first.x,first.y],s=r.stems.find(s=>s.id===c.loose)
		const priorPoint=s.freePoint
		first.x=g.nodes[c.gap.leaf].x
		first.y=g.nodes[c.gap.leaf].y
		s.freePoint=[first.x,first.y]
		reject()
		s.freePoint=priorPoint
		first.x=old[0]
		first.y=old[1]
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested)
console.log({tested,cuts})
