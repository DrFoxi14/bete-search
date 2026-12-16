'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('beam-row-fork')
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
	const changes=next.r.signals.filter(t=>t.kind==='grindă-ambiguă'&&t.proof?.ports&&t.proof?.leaf!=null)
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
	for(const k of ['heads','stems','beams']){
		const after=new Map(next.trace[k])
		for(const [id,value] of old.trace[k])assert.deepEqual(after.get(id),value)
	}
	for(const k of Object.keys(x))if(!['beams','stemBeam','cond'].includes(k))assert.deepEqual(y[k],x[k])
	if(!n)continue
	const restored=structuredClone(next.r)
	const S=new Map(next.trace.stems),B=new Map(next.trace.beams)
	let gained=0
	for(const signal of changes.reverse()){
		const {proof:c,before,beams:[id]}=signal
		const refs=B.get(id)
		assert.equal(refs.length,1)
		const ref=byId.get(refs[0]),bar=restored.beams.pop()
		assert(bar.open&&bar.hypothesis&&bar.id===id)
		assert(!x.beams.foundIds.includes(ref.id)&&y.beams.foundIds.includes(ref.id))
		const group=groups.find(g=>g.beams.includes(ref.id))
		assert(group&&!status(group,old.r,old).complete&&status(group,next.r,next).complete)
		const links=restored.links.beamStem.splice(-c.members.length)
		for(const [i,sid] of c.members.entries()){
			assert.deepEqual(links[i],{beamId:id,stemId:sid,contact:c.contact[i],hypothesis:true})
			assert(y.stemBeam.foundIds.includes(S.get(sid)+':'+ref.id))
			gained++
		}
		const samples=c.track.flatMap(i=>next.input.res.graph.edges.find(t=>t.id===i).points)
		const hits=samples.filter(([x,y])=>{
			const u=Math.round(x)-ref.left,v=Math.round(y)-ref.top
			return u>=0&&v>=0&&u<ref.w&&v<ref.h&&ref.mask[u+v*ref.w]
		}).length
		assert(hits>0)
		for(const h of before.heads){
			const i=restored.heads.findIndex(t=>t.id===h.id)
			assert.equal(restored.heads[i].duration,null)
			restored.heads[i]=h
		}
		for(const s of before.stems)restored.stems[restored.stems.findIndex(t=>t.id===s.id)]=s
		for(const t of before.records)restored.unexplained[restored.unexplained.findIndex(u=>t.kind===u.kind&&u.id===t.id)]=t
		assert.deepEqual(restored.signals.pop(),signal)
		report.push({page,ref:ref.id,stems:c.members.map(i=>S.get(i)),hits,samples:samples.length})
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
	assert.deepEqual(y.beams.fp,x.beams.fp)
	assert.equal(y.beams.found,x.beams.found+n)
	assert.equal(y.beams.tp,x.beams.tp+n)
	assert.equal(y.stemBeam.recalled,x.stemBeam.recalled+gained)
	assert.equal(y.stemBeam.wrong,x.stemBeam.wrong)
	assert.equal(y.stemBeam.unverifiable,x.stemBeam.unverifiable)
	assert(y.stemBeam.beamCount.wrong<x.stemBeam.beamCount.wrong)
	for(const id of x.stemBeam.foundIds)assert(y.stemBeam.foundIds.includes(id))
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
