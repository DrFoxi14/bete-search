'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {pairs}=require('./open-pair')
let tested=0
for(const page of pages){
	const input=require('../data/int-results/integral-bar-chords/'+page+'.json')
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
		const reject=()=>assert(!pairs(ctx,im).some(t=>t.bar===c.bar))
		const interrupt=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
		}
		for(const id of [...c.rungs,...c.ink])interrupt(g.edges.find(e=>e.id===id).points[0])
		for(const id of [c.mass,c.otherMass]){
			const m=g.masses.find(m=>m.id===id)
			const [[y,x]]=m.runs
			interrupt([x,y])
			g.masses.push({...m,id:-1})
			r.unexplained.push({id:-1,kind:'masă'})
			reject()
			g.masses.pop()
			r.unexplained.pop()
		}
		for(const i of [c.beam,c.peer,c.line,c.branch]){
			ctx.used.add(i)
			reject()
			ctx.used.delete(i)
		}
		const points=ctx.raw.get(c.branch).points
		ctx.raw.get(c.branch).points=[]
		reject()
		ctx.raw.get(c.branch).points=points
		r.symbols.push({edges:[c.ink[0]]})
		reject()
		r.symbols.pop()
		assert.deepEqual(pairs(ctx,im),base)
		tested++
	}
}
assert(tested)
console.log({tested})
