'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('terminal-shaft')
const root='data/int-results/',report=[]
const totals={pages:pages.length,correct:0,wrongBefore:0,wrongAfter:0,unverifiable:0}
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {r}=next,changes=r.signals.splice(old.r.signals.length)
	const retired=changes.flatMap(t=>t.proof.members.slice(0,-1)),n=retired.length
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems),prior=new Map(old.trace.stems)
	assert.deepEqual(next.trace,{...old.trace,stems:old.trace.stems.filter(([i])=>!retired.includes(i))})
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const a=old.e,b=next.e
	const reduced=(obj,...keys)=>({...obj,...Object.fromEntries(keys.map(k=>[k,obj[k]-n]))})
	assert.deepEqual(b.stems,reduced(a.stems,'idsr','tp','dup'))
	assert.deepEqual(b.stemBeam,{...a.stemBeam,beamCount:reduced(a.stemBeam.beamCount,'exact','n')})
	assert.deepEqual(b.cond,{...a.cond,stems:reduced(a.cond.stems,'idsr','tp')})
	assert.deepEqual({...b.headStem,wrongEx:a.headStem.wrongEx},reduced(a.headStem,'idsr','wrong'))
	assert.deepEqual({...b,headStem:a.headStem,stemBeam:a.stemBeam,stems:a.stems,cond:a.cond},a)
	totals.correct+=b.headStem.recalled
	totals.wrongBefore+=a.headStem.wrong
	totals.wrongAfter+=b.headStem.wrong
	totals.unverifiable+=b.headStem.unverifiable
	totals.duplicatesBefore=(totals.duplicatesBefore||0)+a.stems.dup
	totals.duplicatesAfter=(totals.duplicatesAfter||0)+b.stems.dup
	for(const t of changes.reverse()){
		assert.equal(t.kind,'tijă-prin-joncțiuni')
		const {proof:c,before}=t,id=c.members.at(-1),ref=byId.get(S.get(id))
		const owner=byId.get(H.get(c.terminal))
		assert(owner.out.includes(ref.id)&&ref.in.includes(owner.id))
		for(const i of c.members)assert.equal(prior.get(i),ref.id)
		for(const i of c.internal){
			const h=r.heads.find(q=>q.id===i),other=byId.get(H.get(i))
			assert(!other.out.includes(ref.id)&&!ref.in.includes(other.id))
			assert.deepEqual(h.stems,[])
			assert.equal(h.duration,null)
		}
		report.push({page,stem:ref.id,head:owner.id,internal:c.internal.map(i=>H.get(i)),duplicates:before.links.length})
		const gone=i=>c.members.includes(i)&&i!==id
		assert(!r.unexplained.some(q=>q.touches?.stems?.some(gone)||q.stemContacts?.some(z=>gone(z.stem))))
		assert(!r.signals.some(q=>q.stems?.some(gone)||q.near?.some(gone)))
		r.stems=r.stems.filter(s=>s.id!==id)
		for(const [i,s] of before.stems)r.stems.splice(i,0,s)
		for(const [i,l] of before.links)r.links.headStem.splice(i,0,l)
		for(const [i,h] of before.heads)r.heads[i]=h
		for(const [i,q] of before.signals)r.signals[i]=q
		for(const [i,q] of before.records)r.unexplained[i]=q
	}
	assert.deepEqual(next.input,old.input)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({totals,report},null,2))
console.log(totals)
