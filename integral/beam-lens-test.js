'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {lenses}=require('./beam-lens')
let tested=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-beam-fork/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>lenses(index(input),im),base=run()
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
		for(const id of [...new Set([...c.network,...c.runs.flat()])]){
			const pts=g.edges.find(e=>e.id===id).points
			interrupt(pts[Math.floor(pts.length/2)])
			if(!c.runs.flat().includes(id)){
				r.symbols.push({edges:[id]})
				reject()
				r.symbols.pop()
			}
		}
		for(const mass of c.masses){
			const [y,x]=g.masses[mass].runs[0]
			interrupt([x,y])
			r.symbols.push({masses:[mass]})
			reject()
			r.symbols.pop()
		}
		for(const id of c.peers){
			r.beamGroups.push([id])
			reject()
			r.beamGroups.pop()
		}
		for(const v of [c.bars[0].b,c.bars[0].c]){
			const prior=g.nodes[v].through
			g.nodes[v].through=[]
			reject()
			g.nodes[v].through=prior
		}
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested>0)
console.log({tested,cuts})
