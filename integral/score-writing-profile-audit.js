'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {project,fromPage}=require('./score-writing-profile')
const {models,resolve}=require('./score-system')
const root='data/int-results/'
const read=k=>JSON.parse(fs.readFileSync(root+k+'.json'))
let added=0,constrained=0
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=read('integral-opposed-tails/'+page),prior=JSON.stringify(base.relations)
	const trial=project(base,im)
	assert.equal(JSON.stringify(base.relations)===prior,true)
	if(!trial.added.length)continue
	const direct=fromPage({graph:read('integral-pen-row-contact/'+page),review:read('score-pen-row-contact/'+page+'.review')},im)
	assert.deepEqual(direct.added,trial.added)
	for(const t of direct.intervals){
		console.log(t.id,t.bars,t.reason||[t.unit,t.rest,t.unassigned],t.open?.length)
		if(t.reason)continue
		assert.deepEqual(t.rest.map(BigInt),t.unassigned.map(x=>BigInt(x)+direct.model.unit/2n))
	}
	added+=trial.added.length
	for(const m of models){
		const run=a=>resolve(a,m.allowUnlinked,m.reviewFill)
		const before=run(base),after=run(trial.input)
		if(m.reviewFill)assert.deepEqual(after,direct.model)
		const extra=new Set()
		for(const t of trial.added){
			const i=after.vars.findIndex(v=>v.kind==='rest'&&v.ref===t.id)
			assert(i>=0)
			extra.add(i)
			const v=after.vars[i]
			assert.equal(t.duration,null)
			assert.deepEqual(v.choices.map(c=>c.reading),['rest','unassigned'])
			assert.equal(v.choices[0].ticks*2n,after.unit)
			assert.equal(v.choices[1].ticks,0n)
			if(m.reviewFill){
				assert.deepEqual(v.retained,[0,1])
				if(after.rows.some(r=>r.terms.some(a=>a.id===i)))constrained++
			}
		}
		// Substitution of zero for every optional event recovers every old equation.
		assert.equal(before.unit,after.unit)
		const ids=after.vars.map((v,i)=>i).filter(i=>!extra.has(i))
		assert.deepEqual(ids.map(i=>after.vars[i]),before.vars)
		const reduced=after.rows.map(r=>({...r,terms:r.terms.filter(t=>!extra.has(t.id)).map(t=>({...t,id:ids.indexOf(t.id)}))}))
		assert.deepEqual(reduced,before.rows)
	}
}
assert.equal(added,5)
console.log({added,constrained})
