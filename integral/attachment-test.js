'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {decodeGray}=require('../tools/muscima/png')
const {attachments}=require('./beam-attachment')
let n=0
for(const page of pages){
	const input=require('../data/int-results/integral-mass-cut/'+page+'.json')
	const {g,r}=index(input)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>attachments(index(input),im),base=run()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		n++
		const reject=()=>assert(!run().some(t=>t.stem===c.stem))
		for(const id of [...c.edges,...c.shared]){
			const [x,y]=g.edges.find(e=>e.id===id).points[0]
			const k=Math.round(y)*im.width+Math.round(x),saved=im.v[k]
			im.v[k]=0
			reject()
			im.v[k]=saved
		}
		const bar=r.beams.find(b=>b.id===c.beam)
		r.beams.push({...bar,id:1+Math.max(...r.beams.map(t=>t.id))})
		reject()
		r.beams.pop()
		const s=r.stems.find(t=>t.id===c.stem)
		const pt=s.headPoint
		s.headPoint=[g.nodes[c.vertex].x,g.nodes[c.vertex].y]
		reject()
		s.headPoint=pt
		const e=g.edges.find(t=>t.id===c.edges[0])
		g.edges.push({...e,id:1+Math.max(...g.edges.map(t=>t.id))})
		reject()
		g.edges.pop()
		assert.deepEqual(run(),base)
	}
}
assert(n)
console.log('attachment OK',n)
