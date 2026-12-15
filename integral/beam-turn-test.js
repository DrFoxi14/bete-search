'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {turns}=require('./beam-turn')
let tested=0
for(const page of pages){
	const input=require('../data/int-results/integral-beam-interior/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=turns(index(input),im)
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	for(const m of g.masses)m.nodes.reverse()
	const ctx=index(input)
	assert.deepEqual(turns(ctx,im),base)
	for(const c of base){
		const reject=()=>assert(!turns(ctx,im).some(t=>t.stem===c.stem))
		const interrupt=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
		}
		for(const id of [c.hook,c.arm,c.branch,...c.anchor,...c.shaft,...c.rungs]){
			const pts=g.edges.find(e=>e.id===id).points
			interrupt(pts[Math.floor(pts.length/2)])
		}
		for(const i of c.lines){
			assert(!ctx.used.has(i))
			ctx.used.add(i)
			reject()
			ctx.used.delete(i)
		}
		const m=g.masses.find(m=>m.id===c.mass)
		g.masses.push({...m,id:-1})
		reject()
		g.masses.pop()
		for(const item of [{kind:'masă',id:c.mass},{kind:'trăsătură',id:c.armStroke},{kind:'trăsătură',id:c.hookStroke}]){
			r.signals.push({kind:'occupied',items:[item]})
			reject()
			r.signals.pop()
		}
		assert.deepEqual(turns(ctx,im),base)
		tested++
	}
}
assert(tested>0)
console.log({tested})
