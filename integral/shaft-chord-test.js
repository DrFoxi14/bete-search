'use strict'
const assert=require('node:assert/strict')
const {decodeGray}=require('../tools/muscima/png')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {prior,detect}=require('./beam-stages').select('shaft-chord-branches')
let cuts=0,claims=0
for(const page of pages){
	const input=require('../data/int-results/integral-'+prior+'/'+page+'.json')
	const {relations:r,res:{graph:g}}=input
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>detect(index(input),im),base=run()
	g.edges.reverse()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	r.barlines.reverse()
	r.unexplained.reverse()
	assert.deepEqual(run(),base)
	for(const p of base){
		const current=()=>run().find(q=>q.bar===p.bar)
		for(const id of p.edges){
			const edge=g.edges.find(e=>e.id===id)
			const [x,y]=edge.points[Math.floor(edge.points.length/2)].map(Math.round)
			const k=x+y*im.width,v=im.v[k]
			assert(v)
			im.v[k]=0
			const q=current()
			if(q){
				assert(p.heads.some(h=>h.edges.includes(id)))
				assert(!q.edges.includes(id))
				assert(!q.heads.some(h=>p.heads.some(t=>t.edges.includes(id)&&h.line===t.line)))
			}
			im.v[k]=v
			cuts++
			r.symbols.push({edges:[id]})
			assert(!current())
			r.symbols.pop()
			claims++
		}
		for(const h of p.heads){
			r.heads.push({lineId:h.line})
			assert(!current()?.heads.some(t=>t.line===h.line))
			r.heads.pop()
		}
		assert.deepEqual(run(),base)
	}
}
assert(cuts)
console.log({cuts,claims})
