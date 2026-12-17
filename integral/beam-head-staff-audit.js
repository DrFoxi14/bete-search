'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {forSigns}=require('./beam-head-staff')
const {review,project}=require('./score-island-signs')
const groups=new Set()
const totals={pages:0,withHeads:0,conflict:0,consensus:0,claims:0,cuts:0}
for(const page of pages){
	const input=JSON.parse(fs.readFileSync('data/int-results/integral-sign-order/'+page+'.json'))
	const r=input.relations,old=JSON.stringify(r),{view,evidence}=forSigns(r)
	totals.pages++
	for(const s of r.stems){
		const heads=r.heads.filter(h=>s.heads.includes(h.id))
		if(!heads.length)continue
		totals.withHeads++
		if(heads.some(h=>h.staff!==s.staff))totals.conflict++
	}
	assert.equal(JSON.stringify(r),old)
	if(!evidence.size)continue
	for(const [id,q] of evidence){
		totals.consensus++
		assert.equal(view.stems.find(s=>s.id===id).staff,q.staff)
		assert(q.heads.every(i=>r.heads.find(h=>h.id===i).staff===q.staff))
		groups.add(page+'/'+Math.min(...q.stems))
	}
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const trial=review(input,im)
	assert.deepEqual(project(input,trial).relations.stems,r.stems)
	for(const q of trial.claims.filter(t=>t.groups)){
		totals.claims++
		for(const component of q.groups){
			function check(patch){
				const broken={...input,relations:{...r,...patch}}
				assert.throws(()=>project(broken,trial),/Stale staff consensus/)
				assert(!review(broken,im).claims.some(t=>t.head===q.head&&t.seed===q.seed))
				totals.cuts++
			}
			for(const i of component.heads){
				const other=r.staves.find(t=>t.id!==component.staff)
				check({heads:r.heads.map(h=>h.id===i?{...h,staff:other.id}:h)})
			}
			for(const i of component.beams){
				for(const j of r.beams.find(b=>b.id===i).stems)
					check({beams:r.beams.map(b=>b.id===i?{...b,stems:b.stems.filter(k=>k!==j)}:b)})
			}
		}
	}
	assert.equal(JSON.stringify(r),old)
}
console.log({...totals,groups:groups.size})
