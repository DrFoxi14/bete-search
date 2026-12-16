'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('chord-mass-chain')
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
	const changes=next.r.signals.filter(t=>t.kind==='cap-sau-acord'&&t.before?.signal?.kind==='sens-tijă-nedecis'&&t.proof?.shaft!=null)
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
	for(const k of ['heads','beams'])assert.deepEqual(old.trace[k],next.trace[k])
	if(!n)continue
	for(const k of Object.keys(x))if(!['headStem','cond','stems','stemBeam'].includes(k))assert.deepEqual(y[k],x[k])
	assert.deepEqual(y.stems,{...x.stems,tp:x.stems.tp-n,idsr:x.stems.idsr-n,dup:x.stems.dup-n})
	const count=x.stemBeam.beamCount
	assert.deepEqual(y.stemBeam,{...x.stemBeam,beamCount:{...count,exact:count.exact-n,n:count.n-n}})
	const a=x.headStem,b=y.headStem
	assert.deepEqual(b,{...a,recalled:a.recalled+n,ok:a.ok+n,idsr:a.idsr+n,foundIds:b.foundIds})
	for(const id of a.foundIds)assert(b.foundIds.includes(id))
	const S=new Map(old.trace.stems),H=new Map(old.trace.heads),after=new Map(next.trace.stems)
	for(const [id,value] of S)assert.equal(after.get(changes.find(t=>t.proof.retired===id)?.proof.stem??id),value)
	const restored=structuredClone(next.r)
	for(const signal of changes.reverse()){
		const {proof:c,before}=signal
		const stem=S.get(c.stem),heads=c.heads.map(i=>H.get(i))
		assert(stem!=null&&S.get(c.retired)===stem)
		for(const id of heads)assert(byId.get(id).out.includes(stem))
		assert(!a.foundIds.includes(heads[1]+':'+stem)&&b.foundIds.includes(heads[1]+':'+stem))
		const ref=byId.get(stem)
		const samples=c.shaft.map(id=>{
			const pts=next.input.res.graph.edges.find(t=>t.id===id).points
			const hits=pts.filter(([x,y])=>{
				const u=Math.round(x)-ref.left,v=Math.round(y)-ref.top
				return u>=0&&v>=0&&u<ref.w&&v<ref.h&&ref.mask[u+v*ref.w]
			}).length
			assert(hits)
			return [hits,pts.length]
		})
		for(const h of before.heads){
			const i=restored.heads.findIndex(t=>t.id===h.id)
			assert.equal(restored.heads[i].duration,null)
			assert(restored.heads[i].stems.includes(c.stem))
			restored.heads[i]=h
		}
		restored.stems=restored.stems.filter(t=>t.id!==c.stem)
		for(const [i,t] of before.stems)restored.stems.splice(i,0,t)
		assert.equal(restored.links.headStem.pop().headId,c.heads[1])
		restored.signals[next.r.signals.indexOf(signal)]=before.signal
		report.push({page,heads,stem,samples})
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
