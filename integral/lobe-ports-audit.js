'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('lobe-ports')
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
	assert.equal(before.wrong-after.wrong,changes.length*2)
	totals.correct+=after.recalled
	totals.wrongBefore+=before.wrong
	totals.wrongAfter+=after.wrong
	totals.unverifiable+=after.unverifiable
	for(const c of changes.reverse()){
		assert.equal(c.kind,'contact-prin-alt-lob')
		for(const t of c.indirect.slice().sort((a,b)=>a.index-b.index)){
			const h=r.heads.find(z=>z.id===t.head),s=r.stems.find(z=>z.id===t.stem)
			assert.deepEqual(h.stems,[s.id])
			assert.deepEqual(s.heads,[h.id])
			const ref=byId.get(S.get(s.id)),direct=byId.get(H.get(h.id)),other=byId.get(H.get(t.link.headId))
			assert(direct.out.includes(ref.id)&&ref.in.includes(direct.id))
			assert(!other.out.includes(ref.id)&&!ref.in.includes(other.id))
			report.push({page,stem:ref.id,direct:direct.id,indirect:other.id})
			h.stems=t.stems
			s.heads=t.heads
			r.links.headStem.splice(t.index,0,t.link)
		}
	}
	assert.deepEqual(next.input,old.input)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({totals,report},null,2))
console.log(totals)
