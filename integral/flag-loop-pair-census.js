'use strict'
const assert=require('assert/strict')
const root='../data/int-results/'
const {prior,name}=require('./beam-stages').select('flag-loop-pair')
const old=require(root+'rhythm-census-'+prior+'.json')
const next=require(root+'rhythm-census-'+name+'.json')
const {report}=require(root+name+'.json')
const issues=item=>['competing-count','grindă-ambiguă',...(item.conflicts?['head-beam-conflict']:[]),'steag-ambiguu']
const resolved=item=>!item.conflicts&&item.ink.every(i=>i.sharedWith==null)
assert.equal(old.reference.length,next.reference.length)
let gained=0
for(const [i,t] of old.reference.entries()){
	const q=next.reference[i],item=report.find(a=>a.page===t.page&&t.stems.includes(a.stems[0]))
	if(!item){
		assert.deepEqual(q,t)
		continue
	}
	assert(!t.complete)
	const complete=resolved(item)
	assert.equal(q.complete,complete)
	assert.deepEqual(t.matches,[])
	assert.deepEqual(new Set(t.absent.beams),new Set(item.ink.map(a=>a.ref)))
	assert.equal(t.absent.sb.length,3)
	assert.deepEqual(q,{...t,complete,matches:[item.members],issues:issues(item),absent:{...t.absent,beams:[],sb:[]}})
	if(item.conflicts){
		assert(t.absent.heads.length&&t.absent.hs.length)
		assert.equal(q.absent.stems.length,0)
	}else assert(Object.values(q.absent).every(v=>!v.length))
	if(complete)gained++
}
assert.equal(gained,report.filter(resolved).length)
const kept=next.report.filter(t=>{
	const found=report.find(a=>a.page===t.page&&a.members.join()===t.members.join())
	if(found){
		assert.equal(t.complete,resolved(found))
		assert.deepEqual(t.issues,issues(found))
	}
	return !found
})
assert.deepEqual(kept,old.report)
assert.deepEqual(next.sum,{...old.sum,complete:old.sum.complete+gained,groups:old.sum.groups+report.length,blocked:old.sum.blocked+report.length})
console.log({preserved:old.sum.complete,gained})
