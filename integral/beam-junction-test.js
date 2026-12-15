'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {junctions}=require('./beam-junction')
let tested=0,cuts=0
for(const page of pages){
	const input=JSON.parse(require('fs').readFileSync('data/int-results/integral-flag-cross/'+page+'.json','utf8'))
	const {res:{graph:g},relations:r}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=junctions(index(input),im)
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
		e.lineIds.reverse()
	}
	g.edges.reverse()
	for(const l of input.res.lines)l.points.reverse()
	for(const m of g.masses)m.nodes.reverse()
	for(const s of r.stems)s.heads.reverse()
	r.frame.d=r.frame.d.map(x=>-x)
	const ctx=index(input)
	assert.deepEqual(junctions(ctx,im),base)
	for(const c of base){
		const reject=()=>assert(!junctions(ctx,im).some(t=>t.anchor===c.anchor))
		for(const id of c.edges){
			const pts=g.edges.find(e=>e.id===id).points
			const [x,y]=pts[Math.floor(pts.length/2)]
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			assert(saved)
			im.v[k]=0
			reject()
			im.v[k]=saved
			cuts++
		}
		for(const line of [c.line,c.head,c.short,c.main]){
			ctx.used.add(line)
			reject()
			ctx.used.delete(line)
		}
		for(const id of [c.bridge,...c.rail]){
			const item=r.unexplained.find(t=>t.edges?.includes(id))
			r.signals.push({kind:'occupied',items:[{kind:item.kind,id:item.id}]})
			reject()
			r.signals.pop()
		}
		r.links.accidentalHead.push({head:c.retire})
		reject()
		r.links.accidentalHead.pop()
		for(const [id,mass] of [[c.keep,c.cap],[c.retire,c.mass]]){
			const h=r.heads.find(t=>t.id===id),{x,y}=h
			const [row,a]=g.masses.find(t=>t.id===mass).runs[0]
			h.x=a
			h.y=row
			assert.deepEqual(junctions(ctx,im),base)
			h.x=-1
			reject()
			h.x=x
			h.y=y
		}
		const peer=r.stems.find(s=>s.id===c.peer)
		peer.heads.push(c.keep)
		reject()
		peer.heads.pop()
		assert.deepEqual(junctions(index(input),im),base)
		tested++
	}
}
assert(tested>0)
console.log({tested,cuts})
