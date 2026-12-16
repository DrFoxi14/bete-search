'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {candidates,apply}=require('./pen-bar-overlap')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const stages=['pen-flat-neighbor','pen-bar-overlap']
const delta={heads:0,stems:0,flags:0,unverifiable:0}
assert.equal(pages.length,15)
for(const page of pages){
	const [input,after]=stages.map(k=>read('integral-'+k+'/'+page))
	const proofs=candidates(input,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const p of proofs)apply(input,p)
	if(proofs.length&&input.brain){
		input.priorBrain=input.brain
		delete input.brain
	}
	assert.deepEqual(input,after)
	const model=read('score-pen-bar-overlap/'+page+'.fill')
	const retired=read('score-pen-bar-overlap/'+page+'.retired')
	for(const t of after.relations.signals.filter(t=>t.source==='pen-bar-overlap')){
		assert(retired.some(q=>q.bars&&q.event.stem===t.proof.stem))
		for(const id of t.staves)assert(model.open.some(q=>q.staff===id&&q.reason==='bar-or-note'&&q.ref===t.proof.stem))
		assert(!model.vars.some(q=>q.kind==='stem'&&q.ref===t.proof.stem))
	}
	for(const useInkPaths of [true,false]){
		const [a,b]=stages.map(k=>{
			const trace={flagLinks:[],ledgerIds:[]}
			const report=evalPage(page,root+'integral-'+k,trace,{useInkPaths})
			return {trace,...report}
		})
		assert.deepEqual(a.trace,b.trace,page)
		for(const k of ['bars','beams','dots','stemBeam'])assert.deepEqual(a[k],b[k],page+' '+k)
		assert.deepEqual(a.headStem.foundIds,b.headStem.foundIds)
		assert.deepEqual(a.headStem.wrongEx,b.headStem.wrongEx)
		for(const k of ['heads','stems','flags','unverifiable']){
			const count=e=>k==='unverifiable'?e.headStem.unverifiable:k==='flags'?e.flags.fp:e[k].fp.length
			assert(count(a)>=count(b))
			if(useInkPaths)delta[k]+=count(a)-count(b)
		}
	}
}
console.log({pages:pages.length,delta})
