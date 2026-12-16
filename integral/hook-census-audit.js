'use strict'
const assert=require('assert/strict')
const root='../data/int-results/'
const read=s=>require(root+s+'.json')
const prior=read('rhythm-census-flank-dots')
const stages=['port-hooks','circuit-hooks']
if(process.argv.includes('--return-hooks')||process.argv.includes('--paired-cycle-hooks'))stages.push('return-hooks')
if(process.argv.includes('--paired-cycle-hooks'))stages.push('paired-cycle-hooks')
const next=read('rhythm-census-'+stages.at(-1))
const gained=[]
const changes=stages.flatMap(s=>read(s).report)
assert.equal(prior.reference.length,next.reference.length)
for(const [i,t] of prior.reference.entries()){
	const q=next.reference[i]
	const match=changes.find(c=>c.page===t.page&&t.stems.includes(c.stem))
	if(!match){
		assert.deepEqual(q,t)
		continue
	}
	assert(!t.complete)
	assert.equal(q.complete,!match.conflict)
	for(const key of ['heads','stems','beams','matches'])assert.deepEqual(q[key],t[key])
	assert.deepEqual(t.absent.beams,match.ink.map(a=>a.ref))
	assert.deepEqual(t.absent.sb,match.ink.map(a=>[match.stem,a.ref]))
	assert(Object.values(q.absent).every(v=>!v.length))
	if(match.conflict){
		assert.deepEqual(q.issues,['competing-count','grindă-ambiguă'])
		assert(t.beams.includes(match.conflict.primary)&&!t.stems.includes(match.conflict.peer))
		continue
	}
	assert.deepEqual(q.issues,['competing-count'])
	gained.push({page:q.page,stems:q.stems,beams:q.beams})
}
assert.equal(gained.length,changes.filter(c=>!c.conflict).length)
assert.equal(next.sum.complete,prior.sum.complete+gained.length)
for(const key of ['verified','events','missing','ambiguous','wrongValue','conflicts'])assert.equal(next.sum[key],prior.sum[key])
assert.deepEqual(prior.report.filter(g=>g.complete),next.report.filter(g=>g.complete&&!gained.some(t=>t.page===g.page&&t.beams.join()===g.components[0].join())))
console.log({preserved:prior.sum.complete,gained})
