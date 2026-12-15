'use strict'
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {decodeGray}=require('../tools/muscima/png')
const {cuts,partitions}=require('./beam-mass-cut')
const sets=[[1,2],[3,4],[1,3],[2,4]].map(stems=>({stems}))
assert.equal(partitions(sets,[1,2,3,4]).length,2)
assert.equal(partitions(sets.slice(1),[1,2,3,4]).length,1)
assert.equal(partitions(sets.slice(0,1),[1,2,3,4]).length,0)
let count=0
for(const page of pages){
	const input=require('../data/int-results/integral-levels/'+page+'.json')
	const {g,r,edges}=index(input)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const run=()=>cuts(index(input),im),base=run()
	for(const b of r.beams)b.lineIds.reverse()
	for(const e of g.edges){
		const a=e.a
		e.a=e.b
		e.b=a
		e.points.reverse()
	}
	g.edges.reverse()
	assert.deepEqual(run(),base)
	for(const c of base){
		count++
		const reject=()=>assert(!run().some(t=>t.beam===c.beam))
		for(const p of c.parts){
			for(const m of p.masses){
				const [y,x]=g.masses[m].runs[0],k=y*im.width+x,v=im.v[k]
				im.v[k]=0
				reject()
				im.v[k]=v
			}
			for(const t of [p,p.secondary].filter(Boolean)){
				const [x,y]=edges.get(t.line)[0].points[0],k=Math.round(y)*im.width+Math.round(x),v=im.v[k]
				im.v[k]=0
				reject()
				im.v[k]=v
				r.barlines.push({lineIds:[t.line]})
				reject()
				r.barlines.pop()
			}
			const s=r.stems.find(s=>s.id===p.stems[0])
			const pt=s.freePoint
			s.freePoint=undefined
			reject()
			s.freePoint=pt
			assert.deepEqual(run(),base)
		}
	}
}
assert(count)
console.log('mass-cut OK',count)
