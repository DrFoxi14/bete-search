'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {pairs}=require('./ledger-pair')
let tested=0
for(const page of pages){
	const input=require('../data/int-results/integral-beam-return/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=pairs(index(input),im)
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	for(const m of g.masses)m.nodes.reverse()
	const ctx=index(input)
	assert.deepEqual(pairs(ctx,im),base)
	for(const c of base){
		const reject=()=>assert(!pairs(ctx,im).some(t=>t.mass===c.mass))
		const interrupt=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
		}
		for(const id of [c.link,c.arm,...c.rungs,...c.parts.flatMap(p=>p.shaft),...c.bars[0].edges]){
			const pts=g.edges.find(e=>e.id===id).points
			interrupt(pts[Math.floor(pts.length/2)])
		}
		for(const i of [c.head,...c.parts.map(p=>p.line),c.bars[0].line]){
			ctx.used.add(i)
			reject()
			ctx.used.delete(i)
		}
		const m=g.masses.find(m=>m.id===c.mass)
		g.masses.push({...m,id:-1})
		r.unexplained.push({kind:'masă',id:-1})
		reject()
		g.masses.pop()
		r.unexplained.pop()
		const [[y,x]]=m.runs
		interrupt([x,y])
		for(const id of c.ledgers.flat(2)){
			const pts=g.edges.find(e=>e.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			assert(!pairs(ctx,im).some(t=>t.ledgers.flat(2).includes(id)))
			im.v[k]=saved
		}
		assert.deepEqual(pairs(index(input),im),base)
		tested++
	}
}
assert(tested>0)
console.log({tested})
