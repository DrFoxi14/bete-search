'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {proposals}=require('./beam-interior')
let tested=0
for(const page of pages){
	const input=require('../data/int-results/integral-open-pair/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=proposals(index(input),im)
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	for(const m of g.masses)m.nodes.reverse()
	const ctx=index(input)
	assert.deepEqual(proposals(ctx,im),base)
	for(const c of base){
		const reject=()=>assert(!proposals(ctx,im).some(t=>t.join===c.join))
		const interrupt=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
		}
		const third=c.parts.find(p=>p.links)
		for(const id of [c.join,...c.paths.flatMap(t=>t.edges),...third.shaft,...third.links.flatMap(t=>t.route),
			...c.parts.filter(p=>p!==third).flatMap(p=>[p.entry,p.exit])]){
			const pts=g.edges.find(e=>e.id===id).points
			interrupt(pts[Math.floor(pts.length/2)])
		}
		const m=g.masses.find(m=>m.id===third.mass)
		const [[y,x]]=m.runs
		interrupt([x,y])
		g.masses.push({...m,id:-1})
		reject()
		g.masses.pop()
		for(const p of c.parts){
			r.signals.push({kind:'occupied',items:[{kind:'masă',id:p.mass}]})
			reject()
			r.signals.pop()
		}
		for(const i of c.lines){
			assert(!ctx.used.has(i))
			ctx.used.add(i)
			reject()
			ctx.used.delete(i)
		}
		assert.deepEqual(proposals(ctx,im),base)
		tested++
	}
}
assert(tested>0)
console.log({tested})
