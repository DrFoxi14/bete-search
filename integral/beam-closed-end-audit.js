'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('beam-closed-end')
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
	const changes=next.r.signals.filter(t=>t.proof?.face!=null&&t.proof?.tracks&&t.proof?.ledger!=null)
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
	for(const k of Object.keys(x))if(!['heads','headStem','beams','stemBeam','ledgers','cond'].includes(k))assert.deepEqual(y[k],x[k])
	if(!n)continue
	const restored=structuredClone(next.r)
	const S=new Map(next.trace.stems),B=new Map(next.trace.beams),H=new Map(next.trace.heads)
	let gained=0
	function inside(n,[x,y]){
		const u=Math.round(x)-n.left,v=Math.round(y)-n.top
		return u>=0&&v>=0&&u<n.w&&v<n.h&&n.mask[u+v*n.w]
	}
	for(const signal of changes.reverse()){
		const {proof:c,before,beams}=signal
		const h=restored.heads.find(t=>t.id===c.head),ref=byId.get(H.get(h.id))
		assert(x.heads.fp.some(t=>t.id===h.id))
		assert(inside(ref,[h.x,h.y])&&ref.out.includes(S.get(c.members[0])))
		assert.deepEqual(h.alternatives,[{fill:'unresolved'}])
		const group=groups.find(g=>g.heads.includes(ref.id))
		assert(group&&!status(group,old.r,old).complete&&status(group,next.r,next).complete)
		const ledger=restored.unexplained.find(t=>t.kind==='trăsătură'&&t.id===c.ledger)
		assert.deepEqual(ledger.ledgerHeads,[h.id])
		const points=ids=>ids.flatMap(i=>next.input.res.graph.edges.find(t=>t.id===i).points)
		const matches=ref.out.map(i=>byId.get(i)).filter(t=>t.cls==='legerLine'&&points(ledger.edges).some(p=>inside(t,p)))
		assert.equal(matches.length,1)
		const contacts=[]
		for(const id of beams.slice().reverse()){
			const b=restored.beams.pop()
			assert.equal(b.id,id)
			const targets=B.get(id)
			assert.equal(targets.length,1)
			const mask=byId.get(targets[0]),samples=points(b.edges)
			assert(!x.beams.foundIds.includes(mask.id)&&y.beams.foundIds.includes(mask.id))
			const links=restored.links.beamStem.splice(-c.members.length)
			for(const [i,sid] of c.members.entries()){
				const key=S.get(sid)+':'+mask.id
				assert(y.stemBeam.foundIds.includes(key))
				assert.equal(links[i].stemId,sid)
				assert.equal(links[i].beamId,id)
				assert(links[i].hypothesis)
				contacts.push({key,contact:links[i].contact})
				gained++
			}
			assert(samples.some(p=>inside(mask,p)))
		}
		assert.deepEqual(restored.beamGroups.pop(),c.members)
		for(const t of before.heads){
			const i=restored.heads.findIndex(q=>q.id===t.id)
			assert.equal(restored.heads[i].duration,null)
			restored.heads[i]=t
		}
		for(const s of before.stems)restored.stems[restored.stems.findIndex(t=>t.id===s.id)]=s
		for(const t of before.links)restored.links.headStem[restored.links.headStem.findIndex(q=>q.headId===t.headId&&q.stemId===t.stemId)]=t
		for(const t of before.records)restored.unexplained[restored.unexplained.findIndex(u=>t.kind===u.kind&&u.id===t.id)]=t
		assert.deepEqual(restored.signals.pop(),signal)
		for(const [i,t] of before.signals)restored.signals.splice(i,0,t)
		report.push({page,ref:ref.id,ledger:matches[0].id,contacts})
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
	for(const [k,d] of [['beams',2*n],['ledgers',n]]){
		assert.deepEqual(y[k].fp,x[k].fp)
		assert.equal(y[k].found,x[k].found+d)
		assert.equal(y[k].tp,x[k].tp+d)
	}
	assert.equal(y.heads.tpMain,x.heads.tpMain+n)
	assert.deepEqual(y.heads.fp,x.heads.fp.filter(t=>!changes.some(q=>q.proof.head===t.id)))
	for(const [k,d] of [['stemBeam',gained],['headStem',n]]){
		assert.equal(y[k].recalled,x[k].recalled+d)
		assert.equal(y[k].wrong,x[k].wrong)
		for(const id of x[k].foundIds)assert(y[k].foundIds.includes(id))
	}
	assert(y.stemBeam.beamCount.wrong<x.stemBeam.beamCount.wrong)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
