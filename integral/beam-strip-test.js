'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {strips}=require('./beam-strip')
let tested=0
for(const page of pages){
	const input=require('../data/int-results/integral-beam-border/'+page+'.json')
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=strips(index(input),im)
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	for(const m of g.masses)m.nodes.reverse()
	const ctx=index(input)
	assert.deepEqual(strips(ctx,im),base)
	// Transpose the graph and its supporting raster together. This keeps
	// half-pixel rounding intact while exchanging the two page axes.
	if(base.length){
		const copy=structuredClone(input),{r,g,raw}=index(copy)
		const swap=([x,y])=>[y,x]
		for(const v of [...g.nodes,...r.heads]){
			const {x,y}=v
			v.x=y
			v.y=x
		}
		for(const n of g.nodes)n.pixels=n.pixels.map(swap)
		for(const e of [...g.edges,...raw.values()])e.points=e.points.map(swap)
		r.frame.d=swap(r.frame.d)
		r.frame.n=swap(r.frame.n)
		const v=new Uint8Array(im.v.length)
		for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++)v[x*im.height+y]=im.v[y*im.width+x]
		assert.deepEqual(strips(index(copy),{v,width:im.height,height:im.width}),base)
	}
	for(const c of base){
		const reject=()=>assert(!strips(ctx,im).some(t=>t.parts.some(p=>c.parts.some(q=>q.line===p.line))))
		const interrupt=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
		}
		for(const id of [...c.rows.flat(),...c.walls.flatMap(t=>t.trail),...c.parts.flatMap(p=>[...p.shaft,...p.arms]),...c.bars.flatMap(b=>b.edges)]){
			const pts=g.edges.find(e=>e.id===id).points
			interrupt(pts[Math.floor(pts.length/2)])
		}
		for(const i of [...c.bars.map(b=>b.line),...c.parts.flatMap(p=>[p.line,p.head])]){
			ctx.used.add(i)
			reject()
			ctx.used.delete(i)
		}
		for(const p of c.parts){
			const item=r.unexplained.find(t=>t.edges?.includes(p.arms[0]))
			r.signals.push({kind:'occupied',items:[{kind:item.kind,id:item.id}]})
			reject()
			r.signals.pop()
		}
		assert.deepEqual(strips(index(input),im),base)
		tested++
	}
}
assert(tested>0)
console.log({tested})
