'use strict'
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('flag-shaft-gap')
let cuts=0,pairs=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const ctx=index(input),run=()=>detect(ctx,im),base=run()
	for(const p of base){
		pairs++
		const reject=()=>assert(!run().some(t=>t.line===p.line))
		const cut=([x,y])=>{
			const k=Math.round(y)*im.width+Math.round(x),value=im.v[k]
			assert(value)
			im.v[k]=0
			reject()
			im.v[k]=value
			cuts++
		}
		for(const id of new Set([...p.edges,...p.branches,...p.body,...(p.sides||[]),p.bridge,p.headEdge].filter(i=>i!=null))){
			const points=g.edges.find(t=>t.id===id).points
			cut(points[Math.floor(points.length/2)])
		}
		for(const id of [p.head,p.flag].filter(i=>i!=null)){
			const [y,x]=g.masses[id].runs[0]
			cut([x,y])
			r.symbols.push({masses:[id]})
			reject()
			r.symbols.pop()
		}
		r.symbols.push({edges:p.body})
		reject()
		r.symbols.pop()
		if(p.headEdge!=null){
			r.symbols.push({edges:[p.headEdge]})
			reject()
			r.symbols.pop()
		}
		if(p.crossing){
			const rows=ctx.rows
			ctx.rows=new Map([...rows].filter(([,label])=>label!==p.crossing))
			reject()
			ctx.rows=rows
		}
		assert.deepEqual(run(),base)
	}
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	r.unexplained.reverse()
	assert.deepEqual(detect(index(input),im),base)
}
assert(cuts&&pairs)
console.log({cuts,pairs})
