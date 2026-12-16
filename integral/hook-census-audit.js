'use strict'
const assert=require('assert/strict')
const root='../data/int-results/'
const read=s=>require(root+s+'.json')
const prior=read('rhythm-census-flank-dots')
const next=read('rhythm-census-circuit-hooks')
const gained=[]
const changes=['port-hooks','circuit-hooks'].flatMap(s=>read(s).report)
assert.equal(prior.reference.length,next.reference.length)
for(const [i,t] of prior.reference.entries()){
	const q=next.reference[i]
	const match=changes.find(c=>c.page===t.page&&t.stems.includes(c.stem))
	if(!match){
		assert.deepEqual(q,t)
		continue
	}
	assert(!t.complete&&q.complete)
	for(const key of ['heads','stems','beams','matches'])assert.deepEqual(q[key],t[key])
	assert.deepEqual(t.absent.beams,match.ink.map(a=>a.ref))
	assert.deepEqual(t.absent.sb,match.ink.map(a=>[match.stem,a.ref]))
	assert(Object.values(q.absent).every(v=>!v.length))
	assert.deepEqual(q.issues,['competing-count'])
	gained.push({page:q.page,stems:q.stems,beams:q.beams})
}
assert.equal(gained.length,changes.length)
assert.equal(next.sum.complete,prior.sum.complete+gained.length)
for(const key of ['verified','events','missing','ambiguous','wrongValue','conflicts'])assert.equal(next.sum[key],prior.sum[key])
assert.deepEqual(prior.report.filter(g=>g.complete),next.report.filter(g=>g.complete&&!gained.some(t=>t.page===g.page&&t.beams.join()===g.components[0].join())))
console.log({preserved:prior.sum.complete,gained})
