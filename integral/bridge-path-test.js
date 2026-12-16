'use strict'
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {decodeGray}=require('../tools/muscima/png')
const {source}=require('./rhythm-input')
const {spine,span}=require('./bridge-path')
const edge=(a,b)=>({a,b})
const chain=[edge(0,1),edge(1,2),edge(2,3)]
assert.deepEqual(span(chain,[0,3,2]).vertices,[0,1,2,3])
assert(!span([...chain,edge(1,3)],[0,2,3]))
assert(!span([...chain,edge(1,4)],[0,3,4]))
assert.equal(span([...chain,edge(2,1)],[0,3]).route[1].edges.length,2)
const swap=([x,y])=>[y,x]
let cuts=0,proofs=0
for(const page of pages){
	const input=JSON.parse(require('fs').readFileSync(source+'/'+page+'.json','utf8')),ctx=index(input),{g,r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>r.signals.map(t=>spine(ctx,im,t)).filter(Boolean)
	const before=run()
	for(const p of before){
		proofs++
		const reject=()=>assert(!run().some(t=>t.beam===p.beam))
		for(const id of [...p.route,...p.contacts.flatMap(c=>c.edges)]){
			const e=g.edges.find(t=>t.id===id)
			const [x,y]=e.points[Math.floor(e.points.length/2)].map(Math.round)
			const k=y*im.width+x,old=im.v[k]
			assert(old)
			im.v[k]=0
			reject()
			im.v[k]=old
			cuts++
		}
		const site=r.stems.find(s=>s.id===p.contacts[0].stem)
		r.stems.push({...site,id:-1})
		reject()
		r.stems.pop()
		const old=site.freePoint
		site.freePoint=site.headPoint
		reject()
		site.freePoint=old
		const shaft=g.edges.find(e=>e.id===p.contacts[0].edges[0])
		ctx.rows.set(-1,'staff')
		ctx.raw.set(-1,{points:shaft.points})
		reject()
		ctx.raw.delete(-1)
		ctx.rows.delete(-1)
		assert.deepEqual(run(),before)
	}
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points=e.points.map(swap).reverse()
	}
	for(const l of ctx.raw.values())l.points=l.points.map(swap)
	for(const n of g.nodes){
		const x=n.x
		n.x=n.y
		n.y=x
		n.pixels=n.pixels.map(swap)
	}
	for(const s of [...r.stems,...r.barlines,...r.beams]){
		for(const k of ['freePoint','headPoint'])if(s[k])s[k]=swap(s[k])
	}
	r.stems.reverse()
	const {width,height}=im,v=new Uint8Array(width*height)
	for(let y=0;y<height;y++)for(let x=0;x<width;x++)v[x*height+y]=im.v[y*width+x]
	Object.assign(im,{v,width:height,height:width})
	assert.deepEqual(run(),before)
}
assert(cuts&&proofs)
console.log({cuts,proofs,transposed:pages.length})
