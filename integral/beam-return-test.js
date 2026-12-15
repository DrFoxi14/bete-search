'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {returns}=require('./beam-return')
let tested=0
for(const page of pages){
	const input=require('../data/int-results/integral-beam-bay/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=returns(index(input),im)
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	for(const m of g.masses)m.nodes.reverse()
	const ctx=index(input)
	assert.deepEqual(returns(ctx,im),base)
	for(const c of base){
		const reject=()=>assert(!returns(ctx,im).some(t=>t.line===c.line))
		const interrupt=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
		}
		for(const id of [...c.circuit,...c.heads.shared,...c.heads.branch,...c.heads.sign.edges]){
			const pts=g.edges.find(e=>e.id===id).points
			interrupt(pts[Math.floor(pts.length/2)])
		}
		for(const i of [c.line,c.peer,c.main,c.stub.line,c.heads.head]){
			ctx.used.add(i)
			reject()
			ctx.used.delete(i)
		}
		for(const id of [c.heads.mass,c.heads.dot].filter(i=>i!==undefined)){
			const m=g.masses.find(m=>m.id===id)
			g.masses.push({...m,id:-1})
			r.unexplained.push({kind:'masă',id:-1})
			reject()
			g.masses.pop()
			r.unexplained.pop()
			r.signals.push({kind:'occupied',items:[{kind:'masă',id}]})
			reject()
			r.signals.pop()
		}
		const dot=g.masses.find(m=>m.id===c.heads.dot)
		const [[y,x]]=dot.runs
		interrupt([x,y])
		assert.deepEqual(returns(index(input),im),base)
		tested++
	}
}
assert(tested>0)
console.log({tested})
