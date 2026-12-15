'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {borders}=require('./beam-border')
let tested=0
for(const page of pages){
	const input=require('../data/int-results/integral-beam-lanes/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=borders(index(input),im)
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	for(const m of g.masses)m.nodes.reverse()
	const ctx=index(input)
	assert.deepEqual(borders(ctx,im),base)
	for(const c of base){
		const reject=()=>assert(!borders(ctx,im).some(t=>t.front===c.front))
		const interrupt=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
		}
		const n=c.neighbour
		for(const id of [n.gap,...n.shaft,...n.steps,c.join,c.reach,c.first,...c.shaft,...c.parts.flatMap(p=>p.branch)]){
			const pts=g.edges.find(e=>e.id===id).points
			interrupt(pts[Math.floor(pts.length/2)])
		}
		for(const i of [n.line,...c.parts.map(p=>p.head),c.parts[1].line]){
			ctx.used.add(i)
			reject()
			ctx.used.delete(i)
		}
		for(const id of c.flag.edges){
			const pts=g.edges.find(e=>e.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			assert(!borders(ctx,im).some(t=>t.front===c.front&&t.flag))
			im.v[k]=saved
		}
		for(const t of r.unexplained)t.touches?.rows?.reverse()
		assert.deepEqual(borders(ctx,im),base)
		for(const t of r.unexplained)t.touches?.rows?.reverse()
		const gap=g.edges.find(e=>e.id===n.gap),id=1+Math.max(...g.edges.map(e=>e.id))
		const nodes=[gap.a,gap.b].map(i=>{
			const id=g.nodes.length
			g.nodes.push({...g.nodes[i],id})
			return id
		})
		g.edges.push({...gap,id,a:nodes[0],b:nodes[1]})
		r.unexplained.push({id:-1,kind:'trăsătură',edges:[id]})
		assert(!borders(index(input),im).some(t=>t.front===c.front))
		r.unexplained.pop()
		g.edges.pop()
		g.nodes.splice(-2)
		assert.deepEqual(borders(index(input),im),base)
		tested++
	}
}
assert(tested>0)
console.log({tested})
