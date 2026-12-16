'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const {stages,name}=require('./beam-stages').select('chord-rim')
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
	const changes=next.r.signals.filter(t=>t.kind==='contur-de-cap'&&t.proof?.rim&&!old.r.signals.some(z=>z.kind===t.kind&&z.proof?.retired===t.proof.retired))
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
	for(const k of ['heads','stems','beams'])assert.deepEqual(next.trace[k],old.trace[k])
	for(const k of Object.keys(x))if(!['heads','stems','headStem','ledgers','cond','coreFP','cannib'].includes(k))assert.deepEqual(y[k],x[k])
	const lost=changes.filter(t=>t.proof.detached!=null).length
	const ledgers=changes.flatMap(t=>t.before.unexplained.map(([,u])=>u).filter(u=>u.class==='linie-suplimentară'&&u.ledgerHeads?.length===1&&u.ledgerHeads[0]===t.proof.detached))
	for(const [k,ids] of [['heads',changes.map(t=>t.proof.detached).filter(i=>i!=null)],['stems',changes.map(t=>t.proof.retired)],['ledgers',ledgers.map(t=>t.id)]]){
		const fp=x[k].fp.filter(t=>!ids.includes(t.id))
		assert.equal(fp.length,x[k].fp.length-ids.length)
		assert.deepEqual(y[k],{...x[k],idsr:x[k].idsr-ids.length,fp})
	}
	const a=x.headStem,b=y.headStem
	assert.deepEqual(b,{...a,recalled:a.recalled+lost,ok:a.ok+lost,idsr:a.idsr-n,unverifiable:a.unverifiable-n-lost,foundIds:b.foundIds})
	for(const id of a.foundIds)assert(b.foundIds.includes(id))
	const S=new Map(old.trace.stems),H=new Map(old.trace.heads)
	const restored=structuredClone(next.r)
	for(const signal of changes.reverse()){
		const {proof:c,before}=signal
		const stem=S.get(c.stem),head=H.get(c.head),ref=byId.get(head)
		assert(ref.out.includes(stem)&&!S.has(c.retired))
		assert.equal(x.stems.fp.find(t=>t.id===c.retired).gt,head)
		assert.equal(a.foundIds.includes(head+':'+stem),c.detached==null)
		assert(b.foundIds.includes(head+':'+stem))
		if(c.conflict!=null){
			const warning=restored.signals.find(t=>t.rimAlternative?.node===c.conflict)
			assert.equal(warning.kind,'grindă-ambiguă')
			assert.equal(warning.rimAlternative.head,c.head)
			assert(!warning.stems.includes(c.stem))
			assert.deepEqual(warning.stems,before.signals.find(([,t])=>t.kind===warning.kind)[1].stems.filter(i=>i!==c.retired))
		}
		const h=restored.heads.find(t=>t.id===c.head)
		assert.equal(h.duration,null)
		assert.deepEqual(h.stems,[c.stem])
		assert(!restored.stems.some(s=>s.id===c.retired))
		assert(!restored.links.headStem.some(t=>t.stemId===c.retired||t.headId===c.detached))
		for(const t of restored.signals)assert(!t.stems?.includes(c.retired)&&!t.heads?.includes(c.detached))
		for(const t of [...restored.unexplained,...restored.residual])
			assert(!t.touches?.stems?.includes(c.retired)&&!t.stemContacts?.some(z=>z.stem===c.retired)&&!t.ledgerHeads?.includes(c.detached))
		const samples=c.rim.map(id=>{
			const pts=next.input.res.graph.edges.find(t=>t.id===id).points
			const hits=pts.filter(([x,y])=>{
				const u=Math.round(x)-ref.left,v=Math.round(y)-ref.top
				return u>=0&&v>=0&&u<ref.w&&v<ref.h&&ref.mask[u+v*ref.w]
			}).length
			assert(hits)
			return [hits,pts.length]
		})
		assert.deepEqual(restored.signals.pop(),signal)
		for(const [field,entries] of Object.entries(before)){
			const list=restored.links[field]||restored[field]
			for(const [i,t] of entries){
				const removed=field==='heads'&&t.id===c.detached||field==='stems'&&t.id===c.retired||
					field==='headStem'&&t.stemId===c.retired||field==='signals'&&t.heads?.includes(c.detached)
				if(removed)list.splice(i,0,t)
				else list[i]=t
			}
		}
		report.push({page,head,stem,samples,detached:x.heads.fp.find(t=>t.id===c.detached)?.src})
	}
	assert.deepEqual({...next.input,relations:restored},old.input)
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
