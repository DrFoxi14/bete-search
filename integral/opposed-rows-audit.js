'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('opposed-rows')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const report=[],counts=stages.map(()=>({heads:0,stems:0,links:0,falseHeads:0,falseStems:0,wrong:0}))
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir='integral-'+s,trace={},e=evalPage(page,root+dir,trace),c=counts[i]
		c.heads+=e.heads.tpMain
		c.stems+=e.stems.found
		c.links+=e.headStem.recalled
		c.falseHeads+=e.heads.fp.length
		c.falseStems+=e.stems.fp.length
		c.wrong+=e.headStem.wrong
		return {input:read(dir+'/'+page),trace,e}
	})
	const r=b.input.relations,x=a.e,y=b.e
	if(r.signals.length===a.input.relations.signals.length){assert.deepEqual(a,b);continue}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const k of ['heads','stems']){
		const now=new Map(b.trace[k])
		for(const [id,ref] of a.trace[k])assert.equal(now.get(id),ref)
	}
	for(const id of a.trace.stemIds)assert(b.trace.stemIds.includes(id))
	for(const k of ['heads','stems','bars','beams'])assert.deepEqual(x[k].fp,y[k].fp)
	for(const k of ['beams','bars','flags','dots','ledgers','coreFP','L4'])assert.deepEqual(x[k],y[k])
	for(const k of ['wrong','unverifiable'])assert.equal(x.headStem[k],y.headStem[k])
	assert.deepEqual(x.stemBeam.beamCount.errs,y.stemBeam.beamCount.errs)
	const n=r.heads.length-a.input.relations.heads.length
	assert.equal(x.heads.tpMain+n,y.heads.tpMain)
	assert.equal(x.headStem.recalled+n,y.headStem.recalled)
	while(r.signals.length>a.input.relations.signals.length){
		const {proof,before,source}=r.signals.pop()
		assert.equal(source,name)
		for(const i of [1,0]){
			const h=r.heads.pop(),s=r.stems.pop(),l=r.links.headStem.pop()
			assert.equal(l.headId,h.id)
			assert.equal(l.stemId,s.id)
			assert.equal(h.duration,null)
			assert.equal(h.alternatives[0].fill,'unresolved')
			const head=new Map(b.trace.heads).get(h.id),stem=new Map(b.trace.stems).get(s.id)
			assert(y.headStem.foundIds.includes(head+':'+stem))
			assert(byId.get(head).out.includes(stem))
			assert(maskAt(byId.get(head),Math.round(h.x),Math.round(h.y)))
			report.push({page,head,stem,previouslyCovered:a.trace.stemIds.includes(stem)})
		}
		r.stems[r.stems.findIndex(t=>t.id===proof.stem)]=before.s
		r.unexplained[r.unexplained.findIndex(t=>t.kind===before.u.kind&&t.id===before.u.id)]=before.u
		for(const {i,t} of before.signals)r.signals[i]=t
	}
	assert.deepEqual(a.input,b.input)
}
assert(report.length)
for(const prefix of ['rhythm-census-','joint-audit-','beam-fill-audit-','contact-readings-']){
	const [a,b]=stages.map(k=>read(prefix+k))
	assert.deepEqual(a,b)
}
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,'\t'))
console.log(counts,report)
