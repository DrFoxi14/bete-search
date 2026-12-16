'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {shifts}=require('./ledger-shift')
let tested=0,cuts=0
for(const page of pages){
	const input=require('../data/int-results/integral-ledger-stack/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>shifts(index(input),im),base=run()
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
		const reject=()=>assert(!run().some(t=>t.head===c.head))
		function interrupt([x,y]){
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		for(const id of new Set([...c.shaft,c.ledger,...c.arms])){
			const pts=g.edges.find(e=>e.id===id).points
			interrupt(pts[Math.floor(pts.length/2)])
			if(!c.shaft.includes(id)){
				r.symbols.push({edges:[id]})
				reject()
				r.symbols.pop()
			}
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
		r.links.accidentalHead.push({head:c.head})
		reject()
		r.links.accidentalHead.pop()
		const shaft=g.edges.find(e=>e.id===c.shaft[0])
		g.edges.push({...shaft,id:-1})
		reject()
		g.edges.pop()
		const old=g.edges.find(e=>e.id===c.ledger)
		const prior=old.points
		old.points=old.points.slice(1)
		reject()
		old.points=prior
		assert.deepEqual(run(),base)
		tested++
	}
}
assert(tested>0)
console.log({tested,cuts})
