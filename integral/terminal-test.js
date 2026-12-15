'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {branches}=require('./terminal')
const seen=new Set()
for(const page of pages){
	const input=require('../data/int-results/integral-span/'+page+'.json')
	const ctx=index(input),{g,r,raw}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const prior=branches(ctx,im)
	if(!prior.length)continue
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	assert.deepEqual(branches(index(input),im),prior)
	for(const c of prior){
		const [a]=c.additions
		seen.add(a.kind)
		const reject=()=>assert(!branches(ctx,im).some(t=>t.stem===c.stem))
		const pts=raw.get(a.line).points
		const [x,y]=pts[Math.floor(pts.length/2)]
		const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
		im.v[k]=0
		reject()
		im.v[k]=saved
		r.heads.push({lineId:a.line})
		reject()
		r.heads.pop()
		const s=r.stems.find(t=>t.id===c.stem)
		const point=s.freePoint
		s.freePoint=s.headPoint
		reject()
		s.freePoint=point
		assert.deepEqual(branches(ctx,im),prior)
	}
}
assert.deepEqual(seen,new Set(['extension','return','fan']))
console.log('terminal OK')
