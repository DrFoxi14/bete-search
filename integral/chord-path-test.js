'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {chords,singlePath}=require('./chord-path')
const {ring}=require('./chord-rings')
const arcs=[[1,2],[2,3],[3,4],[2,5]].map(ends=>({ends}))
assert.deepEqual(singlePath(arcs,1,4).vertices,[1,2,3,4])
assert(!singlePath(arcs,1,9))
assert(!singlePath([...arcs,{ends:[5,4]}],1,4))
assert.deepEqual(singlePath([...arcs,{ends:[5,6]},{ends:[6,2]}],1,4).vertices,[1,2,3,4])
let merged=0,rings=0
for(const page of pages){
	const input=JSON.parse(fs.readFileSync('data/int-results/integral-carrier/'+page+'.json','utf8'))
	const ctx=index(input),{r,g,edges}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const cases=chords(ctx,im)
	for(const c of cases){
		merged++
		const reject=()=>assert(!chords(ctx,im).some(t=>t.line===c.line),page+' accepted an ambiguous path')
		const es=edges.get(c.line)
		for(const e of es)[e.a,e.b]=[e.b,e.a]
		assert.deepEqual(chords(ctx,im),cases)
		for(const e of es)[e.a,e.b]=[e.b,e.a]
		edges.set(c.line,es.filter(e=>!c.route.includes(e.id)))
		reject()
		edges.set(c.line,es)
		r.signals.push({kind:'grindă-ambiguă',stems:[c.keep]})
		reject()
		r.signals.pop()
		const h=r.heads.find(h=>h.id===c.heads[0])
		h.stems.push(c.drop)
		reject()
		h.stems.pop()
		const [x,y]=g.edges[c.route[0]].points[0].map(Math.round)
		const k=x+y*im.width,val=im.v[k]
		assert(val)
		im.v[k]=0
		reject()
		im.v[k]=val
		for(const t of c.rings){
			rings++
			const f=g.faces[t.added],m=t.mass
			assert(ring(g,m,f,im))
			const edge=f.boundary.edges.pop()
			assert(!ring(g,m,f,im))
			f.boundary.edges.push(edge)
			const [y,x]=f.runs[0],k=y*im.width+x
			assert(!im.v[k])
			im.v[k]=1
			assert(!ring(g,m,f,im))
			im.v[k]=0
		}
		assert.deepEqual(chords(ctx,im),cases)
	}
}
assert(merged&&rings)
console.log('chord-path-test OK',{merged,rings})
