'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('chord-incidence')
const counts={groups:0,before:0,after:0},report=[]
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam'))
	const groups=connected(byId,targets.map(n=>({head:n.id})))
	const changes=next.r.signals.filter(t=>t.kind==='cap-sau-acord'&&t.before?.signal?.kind==='cap-prin-gol'&&t.proof?.fork!=null)
	const n=changes.length
	if(!n)assert.deepEqual(next.input,old.input)
	for(const g of groups){
		const a=status(g,old.r,old),b=status(g,next.r,next)
		counts.groups++
		if(a.complete){
			counts.before++
			assert(b.complete)
		}
		if(b.complete)counts.after++
		for(const k of ['heads','stems','beams','hs','sb'])for(const t of a[k])assert(b[k].includes(t))
	}
	const x=old.e,y=next.e
	for(const k of ['heads','stems','beams'])assert.deepEqual(old.trace[k],next.trace[k])
	if(!n)continue
	for(const k of Object.keys(x))if(!['headStem','cond'].includes(k))assert.deepEqual(y[k],x[k])
	const a=x.headStem,b=y.headStem
	assert.deepEqual(b,{...a,recalled:a.recalled+n,ok:a.ok+n,unverifiable:a.unverifiable-n,foundIds:b.foundIds})
	for(const id of a.foundIds)assert(b.foundIds.includes(id))
	const S=new Map(old.trace.stems),H=new Map(old.trace.heads)
	const restored=structuredClone(next.r)
	for(const signal of changes){
		const {proof:c,before}=signal
		const head=H.get(c.head),stem=S.get(c.target)
		assert(!S.has(c.source)&&byId.get(head).out.includes(stem))
		assert(!a.foundIds.includes(head+':'+stem)&&b.foundIds.includes(head+':'+stem))
		const h=restored.heads.findIndex(t=>t.id===c.head)
		assert.equal(restored.heads[h].duration,null)
		assert.deepEqual(restored.heads[h].stems,[c.target])
		restored.heads[h]=before.h
		for(const s of before.stems)restored.stems[restored.stems.findIndex(t=>t.id===s.id)]=s
		restored.links.headStem[restored.links.headStem.findIndex(t=>t.headId===c.head)]=before.link
		restored.signals[next.r.signals.indexOf(signal)]=before.signal
		report.push({page,head,stem})
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
