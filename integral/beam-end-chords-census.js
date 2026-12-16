'use strict'
const assert=require('assert/strict')
const root='../data/int-results/'
const old=require(root+'rhythm-census-beam-end-conflict.json')
const next=require(root+'rhythm-census-beam-end-chords.json')
const {groups,report}=require(root+'beam-end-chords.json')
const gained=[]
assert.equal(old.reference.length,next.reference.length)
for(const [i,t] of old.reference.entries()){
	const q=next.reference[i],items=report.filter(a=>a.page===t.page&&t.heads.includes(a.ref))
	if(!items.length){
		assert.deepEqual(q,t)
		continue
	}
	assert(!t.complete&&q.complete)
	const matching=groups.filter(a=>a.page===t.page&&a.beams.includes(t.beams[0]))
	assert.equal(matching.length,1)
	for(const key of ['heads','stems','beams'])assert.deepEqual([...matching[0][key]].sort(),[...t[key]].sort())
	assert.deepEqual(new Set(t.absent.heads),new Set(items.map(a=>a.ref)))
	assert.deepEqual(new Set(t.absent.hs.map(String)),new Set(items.map(a=>String([a.ref,a.stem]))))
	assert.deepEqual(q,{...t,complete:true,absent:{...t.absent,heads:[],hs:[]}})
	assert(Object.values(q.absent).every(v=>!v.length))
	gained.push(q)
}
assert.equal(gained.length,groups.length)
assert.deepEqual(next.sum,{...old.sum,complete:old.sum.complete+gained.length})
assert.deepEqual(next.report,old.report.map(t=>gained.some(g=>g.page===t.page&&g.matches.some(m=>m.join()===t.members.join()))?
	{...t,complete:true}:t))
console.log({preserved:old.sum.complete,gained:gained.length})
