'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('chord-rim-gap')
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
	const changes=next.r.signals.filter(t=>t.kind==='contur-prin-gol'&&t.proof?.rim)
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
	if(!n)continue
	for(const k of ['heads','beams'])assert.deepEqual(next.trace[k],old.trace[k])
	const S=new Map(next.trace.stems),H=new Map(old.trace.heads)
	for(const [id,value] of old.trace.stems)assert.equal(S.get(id),value)
	for(const k of Object.keys(x))if(!['stems','headStem','stemBeam','cond','coreFP'].includes(k))assert.deepEqual(y[k],x[k])
	const fp=x.stems.fp.filter(t=>!changes.some(z=>z.proof.stem===t.id))
	assert.equal(fp.length,x.stems.fp.length-n)
	assert.deepEqual(y.stems,{...x.stems,tp:x.stems.tp+n,found:x.stems.found+n,fp})
	const a=x.headStem,b=y.headStem
	assert.deepEqual(b,{...a,recalled:a.recalled+n,ok:a.ok+n,bothFound:a.bothFound+n,unverifiable:a.unverifiable-n,foundIds:b.foundIds})
	for(const id of a.foundIds)assert(b.foundIds.includes(id))
	const count=x.stemBeam.beamCount
	assert.deepEqual(y.stemBeam,{...x.stemBeam,beamCount:{...count,exact:count.exact+n,n:count.n+n}})
	const restored=structuredClone(next.r)
	for(const signal of changes.reverse()){
		const {proof:c,before}=signal
		const stem=S.get(c.stem),head=H.get(c.head)
		assert(byId.get(head).out.includes(stem))
		assert.equal(x.stems.fp.find(t=>t.id===c.stem).gt,head)
		assert(!a.foundIds.includes(head+':'+stem)&&b.foundIds.includes(head+':'+stem))
		const i=restored.stems.findIndex(s=>s.id===c.stem),j=restored.heads.findIndex(h=>h.id===c.head)
		const k=restored.links.headStem.findIndex(t=>t.headId===c.head&&t.stemId===c.stem)
		assert.equal(restored.heads[j].duration,null)
		assert.equal(restored.links.headStem[k].contact,'detached')
		assert.equal(restored.stems[i].detachedEnd,c.near)
		const samples=(ids,ref)=>{
			const pts=ids.flatMap(id=>next.input.res.graph.edges.find(t=>t.id===id).points)
			const hits=pts.filter(([x,y])=>{
				const u=Math.round(x)-ref.left,v=Math.round(y)-ref.top
				return u>=0&&v>=0&&u<ref.w&&v<ref.h&&ref.mask[u+v*ref.w]
			}).length
			return [hits,pts.length]
		}
		report.push({page,head,stem,rim:samples([...c.rim,c.leaf],byId.get(head)),shaft:samples([...c.shaft,c.tip],byId.get(stem))})
		assert.deepEqual(restored.signals.pop(),signal)
		restored.heads[j]=before.head
		restored.stems[i]=before.stem
		restored.links.headStem[k]=before.link
		for(const field of ['unexplained','residual'])for(const [index,u] of before[field])restored[field][index]=u
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
