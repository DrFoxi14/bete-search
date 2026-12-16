'use strict'
const assert=require('assert/strict')
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {stages}=require('./beam-stages').select('recovered-dots')
const root='data/int-results/'
const [before,after]=stages.map(s=>require('../'+root+'dot-ownership-'+s+'.json'))
assert.deepEqual(after.duplicates,before.duplicates)
assert.deepEqual(after.fpSources,before.fpSources)
let added=0
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input}
	})
	const changes=next.input.relations.signals.splice(old.input.relations.signals.length)
	assert.deepEqual(next.input,old.input)
	assert.deepEqual(next.trace,old.trace)
	const a=old.e.dots,b=next.e.dots
	const newIds=b.foundIds.filter(i=>!a.foundIds.includes(i))
	assert.equal(newIds.length,changes.reduce((n,t)=>n+t.dots,0))
	assert.deepEqual(b,{...a,foundIds:[...a.foundIds,...newIds],found:a.found+newIds.length,hyp:a.hyp+changes.length,tp:a.tp+changes.length})
	assert.deepEqual(next.e,{...old.e,dots:b})
	const refs=after.report.filter(t=>t.page===page)
	for(const t of before.report.filter(t=>t.page===page&&!newIds.includes(t.id)))assert.deepEqual(refs.find(q=>q.id===t.id),t)
	let k=0
	for(const [i,t] of changes.entries())for(const mass of t.proof.masses){
		const id=newIds[k++],q=refs.find(q=>q.id===id)
		assert(q.strict&&q.found&&q.support==='isolated')
		assert.equal(t.kind,'punct-ambiguu')
		assert.deepEqual(q.mapped,t.heads)
		assert(q.masses.includes(mass))
		assert.deepEqual(q.signals,[a.hyp+i])
	}
	added+=newIds.length
}
assert(added)
assert.equal(after.totals.strict,before.totals.strict+added)
console.log({added,...after.totals})
