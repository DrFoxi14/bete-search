'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {decodeGray}=require('../tools/muscima/png')
const {conflicts}=require('./ownership')
const seen=new Set()
for(const page of pages){
	const input=require('../data/int-results/integral-attachment/'+page+'.json')
	const {g,r}=index(input)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>conflicts(index(input),im),base=run()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		seen.add(c.proof.kind)
		const reject=()=>assert(!run().some(t=>t.head===c.head))
		const h=r.heads.find(h=>h.id===c.head),alt=h.alternatives
		h.alternatives=[]
		reject()
		h.alternatives=alt
		const e=g.edges.find(t=>t.id===c.proof.edge)
		const [x,y]=e.points[0],k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
		im.v[k]=0
		reject()
		im.v[k]=saved
		const line=c.proof.bridge?.[0]??c.proof.line
		r.barlines.push({lineIds:[line]})
		reject()
		r.barlines.pop()
		const s=r.stems.find(s=>s.id===c.stems[0])
		s.beams.push(-1)
		reject()
		s.beams.pop()
		assert.deepEqual(run(),base)
	}
}
assert.deepEqual(seen,new Set(['shared-route','shared-boundary']))
console.log('ownership OK')
