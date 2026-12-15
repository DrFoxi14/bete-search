'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {lanes}=require('./beam-lanes')
let tested=0
for(const page of pages){
	const input=require('../data/int-results/integral-beam-turn/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=lanes(index(input),im)
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	for(const m of g.masses)m.nodes.reverse()
	const ctx=index(input)
	assert.deepEqual(lanes(ctx,im),base)
	for(const c of base){
		const reject=()=>assert(!lanes(ctx,im).some(t=>t.bar===c.bar))
		const interrupt=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
		}
		for(const id of [c.bridge.direct,...c.bridge.route,...c.joins,...c.shaft,...c.branch]){
			const pts=g.edges.find(e=>e.id===id).points
			interrupt(pts[Math.floor(pts.length/2)])
		}
		for(const i of [c.head,c.line]){
			ctx.used.add(i)
			reject()
			ctx.used.delete(i)
		}
		for(const i of [...c.shaft,...c.branch]){
			const {id}=r.unexplained.find(t=>t.edges?.includes(i))
			r.signals.push({kind:'occupied',items:[{kind:'trăsătură',id}]})
			reject()
			r.signals.pop()
		}
		const bar=r.beams.find(b=>b.id===c.bar)
		const ids=bar.lineIds
		bar.lineIds=[bar.lineId]
		reject()
		bar.lineIds=ids
		assert.deepEqual(lanes(ctx,im),base)
		// Subdivide a branch in the graph without changing any raster samples.
		const copy=structuredClone(input),graph=copy.res.graph
		const e=graph.edges.find(e=>c.branch.includes(e.id)&&e.points.length>2)
		const mid=Math.floor(e.points.length/2),[x,y]=e.points[mid]
		const v=graph.nodes.length,id=1+Math.max(...graph.edges.map(t=>t.id))
		graph.nodes.push({id:v,x,y,pixels:[[x,y]],masses:[],degree:2})
		graph.edges.push({...e,id,a:v,points:e.points.slice(mid)})
		e.b=v
		e.points=e.points.slice(0,mid+1)
		copy.relations.unexplained.find(t=>t.edges?.includes(e.id)).edges.push(id)
		const variant=lanes(index(copy),im).find(t=>t.bar===c.bar)
		assert(variant&&variant.branch.includes(id))
		assert.deepEqual({...variant,branch:c.branch,center:c.center},c)
		tested++
	}
}
assert(tested>0)
console.log({tested})
