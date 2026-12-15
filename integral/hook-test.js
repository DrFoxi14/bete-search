'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {hooks,chain}=require('./beam-hook')
const first={a:1,b:2},last={a:3,b:2}
assert(chain([first,last,first]))
assert(!chain([first,last,{a:2,b:4}]))
assert(!chain([first,last,{a:3,b:1}]))
assert(!chain([first,{a:3,b:4}]))
const counts={}
for(const page of pages){
	const ctx=index(JSON.parse(fs.readFileSync('data/int-results/integral-mass/'+page+'.json')))
	const {r,g,edges,used}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const cases=hooks(ctx,im)
	if(!cases.length)continue
	const reverse=()=>{
		for(const e of g.edges)[e.a,e.b]=[e.b,e.a]
	}
	reverse()
	assert.deepEqual(hooks(ctx,im),cases)
	reverse()
	for(const c of cases){
		counts[c.type]=(counts[c.type]||0)+1
		const reject=()=>assert(!hooks(ctx,im).some(t=>t.stem===c.stem),page+' '+c.stem)
		const s=r.stems.find(t=>t.id===c.stem)
		const leaf=g.nodes[c.leaf]
		const [x,y]=leaf.pixels[0],k=y*im.width+x,ink=im.v[k]
		assert(ink)
		im.v[k]=0
		reject()
		im.v[k]=ink
		leaf.degree++
		reject()
		leaf.degree--
		used.add(c.line)
		reject()
		used.delete(c.line)
		const b=r.beams.find(t=>t.id===c.parent),prior=b.lineIds
		b.lineIds=[]
		reject()
		b.lineIds=prior
		const before=s.lineIds.map(i=>edges.get(i))
		for(const id of c.route){
			s.lineIds.forEach((i,j)=>edges.set(i,before[j].filter(e=>e.id!==id)))
			reject()
			s.lineIds.forEach((i,j)=>edges.set(i,before[j]))
		}
		const rows=[...ctx.rows]
		ctx.rows.clear()
		reject()
		for(const [i,row] of rows)ctx.rows.set(i,row)
		assert.deepEqual(hooks(ctx,im),cases)
	}
}
assert(counts.shaft&&counts.row&&counts.overlap)
console.log('hook-test OK',counts)

const {pairs}=require('./beam-pair')
let count=0
for(const page of pages){
	const ctx=index(JSON.parse(fs.readFileSync('data/int-results/integral-hook/'+page+'.json')))
	const {r,g,edges,used}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const cases=pairs(ctx,im)
	if(!cases.length)continue
	for(const e of g.edges)[e.a,e.b]=[e.b,e.a]
	assert.deepEqual(pairs(ctx,im),cases)
	for(const e of g.edges)[e.a,e.b]=[e.b,e.a]
	for(const c of cases){
		count++
		const reject=()=>assert(!pairs(ctx,im).some(t=>t.parent===c.parent),page+' '+c.parent)
		const es=edges.get(c.line)
		const [x,y]=g.nodes[es[0].a].pixels[0],k=y*im.width+x,ink=im.v[k]
		assert(ink)
		im.v[k]=0
		reject()
		im.v[k]=ink
		used.add(c.line)
		reject()
		used.delete(c.line)
		const parent=r.beams.find(b=>b.id===c.parent)
		const rival=r.stems.find(s=>parent.stems.includes(s.id)&&!c.stems.includes(s.id))
		es[0].lineIds.push(rival.lineIds[0])
		reject()
		es[0].lineIds.pop()
		const duplicate=1+Math.max(...edges.keys())
		edges.set(duplicate,es)
		reject()
		edges.delete(duplicate)
		for(const id of c.stems){
			const s=r.stems.find(t=>t.id===id)
			s.beamCount--
			reject()
			s.beamCount++
		}
		assert.deepEqual(pairs(ctx,im),cases)
	}
}
assert(count)
console.log('pair-test OK',count)
