'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {review,cells}=require('./score-grid-profile')
const {project}=require('./score-cell-profile')
let tested=0,extended=0
for(const page of pages){
	const input=JSON.parse(fs.readFileSync('data/int-results/integral-sharp-grid/'+page+'.json'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const {relations:r,res:{graph:g}}=input
	const trial=review(input,im)
	if(!trial.claims.length)continue
	const pool=cells(input,im)
	for(const q of trial.claims){
		const refs=q.sourceFaces.map(id=>pool.find(t=>t.face===id))
		assert.deepEqual(refs.map(t=>t.signs[0].id),q.sources)
		assert.equal(new Set(q.sources).size,2)
		assert(!refs[0].edges.some(i=>refs[1].edges.includes(i)))
		assert(!refs[0].masses.some(i=>refs[1].masses.includes(i)))
		const run=changes=>review({...input,relations:{...r,...changes}},im).claims
		const solo=r.links.accidentalHead.filter(t=>t.symbol===q.sources[0])
		assert(!run({links:{...r.links,accidentalHead:solo}}).some(t=>t.head===q.head))
		assert(!run({symbols:r.symbols.map(t=>t.id===q.sources[0]?{...t,kind:'becar'}:t)}).some(t=>t.head===q.head))
		const h=r.heads.find(t=>t.id===q.head)
		const id=1+Math.max(...r.heads.map(t=>t.id))
		assert(!run({heads:[...r.heads,{...h,id}],stems:r.stems.map(t=>
			t.id===q.stem?{...t,heads:[...t.heads,id]}:t)}).some(t=>t.head===q.head||t.head===id))
		const damaged={...im,v:im.v.slice()}
		for(const i of q.edges)for(const [x,y] of g.edges[i].points)
			damaged.v[Math.round(y)*im.width+Math.round(x)]=0
		assert(!review(input,damaged).claims.some(t=>t.face===q.face))
		if(q.via.length)extended++
		tested++
	}
	const overlay=project(input,trial,'grid-profile')
	assert.throws(()=>project(overlay,trial,'grid-profile'))
}
assert(tested&&extended)
console.log({tested,extended})
