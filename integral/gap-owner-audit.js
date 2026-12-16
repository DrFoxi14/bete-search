'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('gap-owner')
const root='data/int-results/',report=[]
const totals={pages:pages.length,correct:0,wrongBefore:0,wrongAfter:0,unverifiable:0}
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	assert.deepEqual(old.trace,next.trace)
	const {r}=next
	const changes=r.signals.splice(old.r.signals.length)
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const before=old.e.headStem,after=next.e.headStem
	assert.deepEqual({...next.e,headStem:before},old.e)
	assert.deepEqual(after.foundIds,before.foundIds)
	assert.equal(after.ok,before.ok)
	assert.equal(after.unverifiable,before.unverifiable)
	assert.equal(before.wrong-after.wrong,changes.length)
	totals.correct+=after.recalled
	totals.wrongBefore+=before.wrong
	totals.wrongAfter+=after.wrong
	totals.unverifiable+=after.unverifiable
	for(const c of changes.reverse()){
		assert.equal(c.kind,'contact-prin-gol')
		const {stem,head,index,link}=c.before
		const h=r.heads.find(t=>t.id===head.id),s=r.stems.find(t=>t.id===stem.id)
		assert.deepEqual(h.stems,[])
		assert.equal(h.duration,null)
		assert.deepEqual(s.heads,[c.proof.direct])
		assert.deepEqual(s.headPoint,stem.freePoint)
		assert.deepEqual(s.freePoint,stem.headPoint)
		const ref=byId.get(S.get(s.id)),direct=byId.get(H.get(c.proof.direct)),other=byId.get(H.get(h.id))
		assert(direct.out.includes(ref.id)&&ref.in.includes(direct.id))
		assert(!other.out.includes(ref.id)&&!ref.in.includes(other.id))
		report.push({page,stem:ref.id,direct:direct.id,detached:other.id})
		for(const {i,t} of c.before.signals){
			assert.deepEqual(r.signals[i].stems,[])
			assert.deepEqual(r.signals[i].heads,[h.id])
			if(t.kind==='punct-ambiguu')assert.deepEqual(r.signals[i].items,t.items)
			r.signals[i]=t
		}
		r.heads[r.heads.indexOf(h)]=head
		r.stems[r.stems.indexOf(s)]=stem
		r.links.headStem.splice(index,0,link)
	}
	assert.deepEqual(next.input,old.input)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({totals,report},null,2))
console.log(totals)
