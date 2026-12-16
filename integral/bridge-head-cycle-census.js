'use strict'
const assert=require('assert/strict')
const root='../data/int-results/'
const old=require(root+'rhythm-census-beam-end-chords.json')
const next=require(root+'rhythm-census-bridge-head-cycle.json')
const {report}=require(root+'bridge-head-cycle.json')
assert.equal(old.reference.length,next.reference.length)
let gained=0
for(const [i,t] of old.reference.entries()){
	const q=next.reference[i],item=report.find(a=>a.page===t.page&&t.heads.includes(a.head.ref))
	if(!item){
		assert.deepEqual(q,t)
		continue
	}
	assert(!t.complete&&q.complete)
	assert.deepEqual(t.matches,[])
	const [shared,arm]=item.ink
	const [s,z]=item.stems
	assert.deepEqual(new Set(t.absent.beams),new Set([shared.ref,arm.ref]))
	assert.deepEqual(new Set(t.absent.sb.map(String)),new Set([[s,shared.ref],[z,shared.ref],[s,arm.ref]].map(String)))
	assert.deepEqual(t.absent.heads,[item.head.ref])
	assert.deepEqual(t.absent.hs,[[item.head.ref,item.owner]])
	assert.deepEqual(q,{...t,complete:true,matches:[item.members],issues:item.issues,absent:{heads:[],stems:[],beams:[],hs:[],sb:[]}})
	gained++
}
assert.equal(gained,report.length)
const kept=next.report.filter(t=>{
	const item=report.find(a=>a.page===t.page&&a.members.join()===t.members.join())
	if(!item)return true
	assert(t.complete)
	assert.deepEqual(t.issues,item.issues)
	return false
})
assert.deepEqual(kept,old.report)
assert.deepEqual(next.sum,{...old.sum,complete:old.sum.complete+gained,groups:old.sum.groups+gained,blocked:old.sum.blocked+gained})
console.log({preserved:old.sum.complete,gained})
