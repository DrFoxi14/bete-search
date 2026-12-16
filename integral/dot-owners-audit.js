'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('dot-owners')
const root='data/int-results/'
const [before,after]=stages.map(s=>require('../'+root+'dot-ownership-'+s+'.json'))
// The original individual-signal score is deliberately unchanged.
assert.deepEqual(after,before)
const records=[]
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input}
	})
	assert.deepEqual(next.trace,old.trace)
	assert.deepEqual(next.e,old.e)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const signals=next.input.relations.signals.filter(t=>t.kind==='punct-ambiguu')
	const refs=after.report.filter(t=>t.page===page)
	const used=new Set()
	for(const [i,t] of signals.entries()){
		if(!t.assignments)continue
		const links=t.assignments
		delete t.assignments
		assert.equal(links.length,t.heads.length)
		assert.equal(links.length,t.items.length)
		assert.equal(new Set(links.map(p=>p.head)).size,links.length)
		const matches=refs.filter(q=>q.signals.includes(i))
		assert.equal(matches.length,links.length)
		for(const {mass,head} of links){
			const claims=matches.filter(q=>q.masses.includes(mass))
			assert.equal(claims.length,1)
			const [q]=claims
			assert(!used.has(q.id)&&!q.strict&&q.found&&q.support==='isolated')
			used.add(q.id)
			assert.deepEqual(q.mapped,[head])
			assert.deepEqual(q.signals,[i])
			assert.equal(q.owners.length,1)
			const stem=new Map(old.trace.stems).get(t.stems[0])
			assert(byId.get(q.owners[0]).out.includes(stem))
			const prior=t.proof?.links?.some(p=>p.head===head&&p.mass===mass)||false
			records.push({page,ref:q.id,owner:q.owners[0],mass,head,prior})
		}
	}
	assert.deepEqual(next.input,old.input)
}
const individual=after.totals.strict,prior=records.filter(t=>t.prior).length
const totals={individual,prior,added:records.length-prior,verified:individual+records.length}
assert(totals.added>0)
fs.writeFileSync(root+name+'.json',JSON.stringify({totals,records},null,2))
console.log(totals)
