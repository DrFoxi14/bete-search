'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {review,project}=require('./score-boundary-beam')
const {resolve}=require('./score-system')
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const root='data/int-results/',src=root+'integral-gap-dot',dest=root+'integral-boundary-beam'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
let groups=0
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations)
	const trial=previous.boundaryBeam
	assert.deepEqual(review(base),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial)
	assert.equal(JSON.stringify(base.relations)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withBoundaryBeam(input,previous,im))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	for(const useInkPaths of [false,true]){
		const first={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,first,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		assert.deepEqual(trace,first)
		const {beamCount:a,...oldLinks}=before.stemBeam,{beamCount:b,...newLinks}=after.stemBeam
		assert.deepEqual(newLinks,oldLinks)
		const gain=trial.claims.flatMap(q=>q.exclusive).length
		const errs={...a.errs}
		if(gain)errs['0→1']-=gain
		assert.deepEqual(b,{...a,wrong:a.wrong-gain,ambiguousWithTruth:a.ambiguousWithTruth+gain,errs})
		for(const k of ['heads','stems','headStem','beams','bars','flags','ledgers','dots'])assert.deepEqual(after[k],before[k])
	}
	if(!trial.claims.length)continue
	const m=resolve(overlay,true,true)
	assert(!m.reconstructed)
	for(const q of trial.claims){
		const b=m.vars.find(v=>v.kind==='beam'&&v.ref===q.beam)
		assert.deepEqual(new Set(b.retained.map(i=>b.choices[i].take)),new Set([0,1]))
		for(const id of q.stems){
			assert(m.open.some(t=>t.ref===id&&t.reason==='beam-or-boundary'))
			const s=m.vars.find(v=>v.kind==='stem'&&v.ref===id)
			assert.deepEqual(new Set(s.retained.map(i=>s.choices[i].count)),new Set(q.exclusive.includes(id)?[0,1]:[1,2]))
		}
		groups++
	}
}
assert.equal(groups,1)
console.log({pages:pages.length,groups})
