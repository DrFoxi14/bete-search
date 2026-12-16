'use strict'
const assert=require('assert/strict')
const root='../data/int-results/'
const old=require(root+'rhythm-census-loop-chord-arm.json')
const next=require(root+'rhythm-census-flag-loop-pair.json')
const {report}=require(root+'flag-loop-pair.json')
const issues=['competing-count','grindă-ambiguă','steag-ambiguu']
assert.equal(old.reference.length,next.reference.length)
let gained=0
for(const [i,t] of old.reference.entries()){
	const q=next.reference[i],item=report.find(a=>a.page===t.page&&t.stems.includes(a.stems[0]))
	if(!item){
		assert.deepEqual(q,t)
		continue
	}
	assert(!t.complete&&q.complete)
	assert.deepEqual(t.matches,[])
	assert.deepEqual(new Set(t.absent.beams),new Set(item.ink.map(a=>a.ref)))
	assert.equal(t.absent.sb.length,3)
	assert.deepEqual(q,{...t,complete:true,matches:[item.members],issues,absent:{...t.absent,beams:[],sb:[]}})
	assert(Object.values(q.absent).every(v=>!v.length))
	gained++
}
assert.equal(gained,report.length)
const prior=next.report.filter(t=>{
	const found=report.some(a=>a.page===t.page&&a.members.join()===t.members.join())
	if(found){
		assert(t.complete)
		assert.deepEqual(t.issues,issues)
	}
	return !found
})
assert.deepEqual(prior,old.report)
assert.deepEqual(next.sum,{...old.sum,complete:old.sum.complete+gained,groups:old.sum.groups+gained,blocked:old.sum.blocked+gained})
console.log({preserved:old.sum.complete,gained})
