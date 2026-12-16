'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {stages,name}=require('./beam-stages').select('beam-endpoints')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const [old,next]=stages.map(s=>read('rhythm-census-'+s))
const counts=s=>new Set([s.beamCount,...(s.alternatives||[]).map(t=>t.beamCount)])
const report=[]
for(const page of pages){
	const [a,b]=stages.map(s=>{
		const dir='integral-'+s,trace={},e=evalPage(page,root+dir,trace)
		return {e,trace,input:read(dir+'/'+page),rhythm:read('integral-rhythm-'+s+'/'+page)}
	})
	assert.deepEqual(a.e,b.e)
	assert.deepEqual(a.trace,b.trace)
	const r=b.input.relations
	const changes=r.signals.slice(a.input.relations.signals.length)
	const same=t=>g=>g.members.join()===t.stems.join()
	for(const t of changes.reverse()){
		assert.equal(r.signals.pop(),t)
		assert.equal(t.source,name)
		const refs=new Map(a.trace.beams).get(t.proof.beam)
		assert.equal(refs.length,1)
		const component=c=>c.reference.find(g=>g.page===page&&g.beams.includes(refs[0]))
		assert(!component(old).complete&&component(next).complete)
		const before=a.rhythm.groups.find(same(t)),after=b.rhythm.groups.find(same(t))
		assert(old.report.find(g=>g.page===page&&same(t)(g)).issues.includes('count-disagreement'))
		assert.deepEqual(after.issues,['competing-count'])
		assert(!after.events.length)
		for(const key of ['beamDomains','inkDomains']){
			const domains=b.rhythm[key],i=domains.findIndex(same(t))
			assert(i>=0)
			const [d]=domains.splice(i,1)
			assert.equal(d.solutions.length,1)
			assert.equal(d.events.length,t.stems.length)
			assert(d.events.every(v=>v.duration===null&&v.counts.length===1&&v.counts[0]===1))
		}
		b.rhythm.groups.splice(b.rhythm.groups.indexOf(after),1,...(before?[before]:[]))
		for(const s of t.before){
			const i=r.stems.findIndex(q=>q.id===s.id)
			assert.deepEqual(counts(s),counts(r.stems[i]))
			assert.equal(r.stems[i].beamCount,r.stems[i].beams.length)
			r.stems[i]=s
		}
		report.push({page,ref:refs[0],members:t.stems,previous:t.before.map(s=>s.beamCount),route:t.proof.route})
	}
	assert.deepEqual(a.input,b.input)
	assert.deepEqual(a.rhythm,b.rhythm)
}
assert(report.length)
assert.deepEqual(next.sum,{...old.sum,complete:old.sum.complete+report.length})
fs.writeFileSync(root+name+'.json',JSON.stringify(report,null,'\t'))
console.log(report)
