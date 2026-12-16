'use strict'
const assert=require('assert/strict')
const root='../data/int-results/'
const old=require(root+'rhythm-census-bridge-head-cycle.json')
const next=require(root+'rhythm-census-row-spur-hooks.json')
const {report}=require(root+'row-spur-hooks.json')
const expected=structuredClone(old.reference)
for(const {page,stem,ink} of report)for(const {ref} of ink){
	const groups=expected.filter(t=>t.page===page&&t.stems.includes(stem)&&t.beams.includes(ref))
	assert.equal(groups.length,1)
	const {absent}=groups[0]
	assert(absent.beams.includes(ref)&&absent.sb.some(([s,b])=>s===stem&&b===ref))
	absent.beams=absent.beams.filter(i=>i!==ref)
	absent.sb=absent.sb.filter(([s,b])=>s!==stem||b!==ref)
}
assert.deepEqual(next.reference,expected)
assert.deepEqual(next.sum,old.sum)
assert.deepEqual(next.report,old.report.map(t=>({...t,prior:t.prior||report.some(q=>q.page===t.page&&t.members.includes(q.prediction))})))
console.log({preserved:next.sum.complete,localized:report.length})
