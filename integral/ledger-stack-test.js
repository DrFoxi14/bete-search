'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {stacks}=require('./ledger-stack')
let tested=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-beam-lens/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>stacks(index(input),im),base=run()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
		e.lineIds.reverse()
	}
	g.edges.reverse()
	for(const line of input.res.lines)line.points.reverse()
	for(const t of r.unexplained)t.edges?.reverse()
	r.unexplained.reverse()
	r.stems.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		const reject=()=>assert(!run().some(t=>t.line===c.line))
		function interrupt([x,y]){
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		for(const id of new Set([...c.shaft,...c.ledgers,...c.paths.flat()])){
			const pts=g.edges.find(e=>e.id===id).points
			interrupt(pts[Math.floor(pts.length/2)])
			r.symbols.push({edges:[id]})
			reject()
			r.symbols.pop()
		}
		const [y,x]=g.masses[c.mass].runs[0]
		interrupt([x,y])
		r.symbols.push({masses:[c.mass]})
		reject()
		r.symbols.pop()
		const duplicate=g.masses.length
		g.masses.push({...g.masses[c.mass],id:duplicate})
		r.unexplained.push({...r.unexplained.find(t=>t.kind==='masă'&&t.id===c.mass),id:duplicate})
		reject()
		r.unexplained.pop()
		g.masses.pop()
		const prior=c.paired.map(i=>g.nodes[i].through)
		for(const i of c.paired)g.nodes[i].through=[]
		reject()
		c.paired.forEach((v,j)=>g.nodes[v].through=prior[j])
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested>0)
console.log({tested,cuts})
