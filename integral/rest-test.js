'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {hooks}=require('./rest-hook')
let cuts=0,tested=0
for(const page of pages){
	const input=JSON.parse(require('fs').readFileSync('data/int-results/integral-grid-cycle/'+page+'.json','utf8'))
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>hooks(index(input),im),base=run()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
		e.lineIds.reverse()
	}
	g.edges.reverse()
	for(const l of input.res.lines)l.points.reverse()
	for(const m of g.masses)m.nodes.reverse()
	assert.deepEqual(run(),base)
	for(const {head,stems,proof:p} of base){
		const reject=()=>assert(!run().some(t=>t.head===head))
		const cut=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		for(const id of [p.arm,...p.joint,...p.shaft]){
			const pts=g.edges.find(e=>e.id===id).points
			cut(pts[Math.floor(pts.length/2)])
			r.symbols.push({kind:'occupied',edges:[id]})
			reject()
			r.symbols.pop()
		}
		const [y,x]=g.masses[p.mass].runs[0]
		cut([x,y])
		r.symbols.push({kind:'occupied',masses:[p.mass]})
		reject()
		r.symbols.pop()
		r.beamGroups.push(stems)
		reject()
		r.beamGroups.pop()
		r.links.accidentalHead.push({head})
		reject()
		r.links.accidentalHead.pop()
		const sides=g.edges.filter(e=>p.crossings.some(t=>t.edges.includes(e.id)))
		const labels=sides.map(e=>e.lineIds)
		for(const e of sides)e.lineIds=[]
		reject()
		sides.forEach((e,i)=>{e.lineIds=labels[i]})
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested>0)
console.log({tested,cuts})
