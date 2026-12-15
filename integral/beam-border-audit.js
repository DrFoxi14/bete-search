'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const stages=['beam-lanes','beam-border']
const counts={groups:0,before:0,after:0},report=[]
function inside(n,[x,y]){
	const u=Math.round(x)-n.left,v=Math.round(y)-n.top
	return u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w]
}
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam'))
	const groups=connected(byId,targets.map(n=>({head:n.id})))
	const changes=next.r.signals.filter(a=>a.proof?.neighbour?.gap!==undefined&&a.proof?.parts)
	const retired=changes.flatMap(a=>a.prior.signals)
	const flags=next.r.signals.filter(a=>a.kind==='steag-ambiguu'&&changes.some(b=>a.stems.includes(b.stems.at(-1))))
	assert.deepEqual(next.r.signals.filter(a=>!changes.includes(a)&&!flags.includes(a)),old.r.signals.filter(a=>!retired.some(b=>JSON.stringify(a)===JSON.stringify(b))))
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
		const mapped=new Map(next.trace[k])
		for(const [id,value] of old.trace[k])assert.deepEqual(mapped.get(id),value)
		const removed=changes.map(a=>a.proof.parts.find(p=>p.stem===a.proof.outer).owner)
		assert.deepEqual(y[k].fp,k==='heads'?x[k].fp.filter(h=>!removed.includes(h.id)):x[k].fp)
	}
	for(const k of Object.keys(x))if(!['heads','stems','beams','headStem','stemBeam','bars','ledgers','flags','coreFP','cond'].includes(k))
		assert.deepEqual(y[k],x[k])
	assert.deepEqual({...next.input,relations:old.r},old.input)
	for(const k of ['staves','columns','systems','keyFragments','symbols','accidentalEvidence','ownershipConflicts'])assert.deepEqual(next.r[k],old.r[k])
	assert.deepEqual(next.r.links.accidentalHead,old.r.links.accidentalHead)
	for(const k of ['headStem','stemBeam']){
		assert.equal(y[k].wrong,x[k].wrong-(k==='headStem'?n:0))
		assert.equal(y[k].unverifiable,x[k].unverifiable-(k==='headStem'?n:0))
		for(const pair of x[k].foundIds)assert(y[k].foundIds.includes(pair))
	}
	assert.equal(y.heads.tpMain,x.heads.tpMain+3*n)
	assert.equal(y.heads.fp.length,x.heads.fp.length-n)
	assert.equal(y.stems.found,x.stems.found+2*n)
	assert.deepEqual(y.beams,x.beams)
	assert.equal(y.headStem.recalled,x.headStem.recalled+4*n)
	assert.equal(y.stemBeam.recalled,x.stemBeam.recalled+3*n)
	assert.deepEqual(x.bars,y.bars)
	const gained=changes.flatMap(a=>a.proof.ledgers),merged=changes.flatMap(a=>a.proof.merged)
	assert.deepEqual(y.ledgers.fp,x.ledgers.fp.filter(t=>!merged.includes(t.id)))
	assert.equal(y.ledgers.found,x.ledgers.found+gained.length)
	assert.equal(y.ledgers.tp,x.ledgers.tp+gained.length)
	assert.equal(y.ledgers.idsr,x.ledgers.idsr+gained.length-merged.length)
	assert.equal(flags.length,n)
	for(const id of x.flags.foundIds)assert(y.flags.foundIds.includes(id))
	for(const k of ['tp','found','levelOk','stemOk','hyp'])assert.equal(y.flags[k],x.flags[k]+flags.length)
	assert.deepEqual(y.flags.fpSrc,x.flags.fpSrc)
	assert.equal(y.flags.fp,x.flags.fp)
	const restored=next.r.unexplained.slice()
	for(const a of changes)for(const {i,t} of a.prior.records)restored[i]=t
	assert.deepEqual(old.r.unexplained,restored)
	assert(y.stemBeam.beamCount.wrong<=x.stemBeam.beamCount.wrong)
	for(const [stage,e] of [['beforeTotals',x],['afterTotals',y]]){
		const sum=counts[stage]??={}
		for(const [k,v] of Object.entries({heads:e.heads.tpMain,stems:e.stems.found,beams:e.beams.found,
			falseHeads:e.heads.fp.length,falseStems:e.stems.fp.length,falseBeams:e.beams.fp.length,
			ledgers:e.ledgers.found,flags:e.flags.found,falseFlags:e.flags.fp,falseLedgers:e.ledgers.fp.length,wrongCounts:e.stemBeam.beamCount.wrong,headStem:e.headStem.recalled,stemBeam:e.stemBeam.recalled})){
			sum[k]=(sum[k]||0)+v
		}
	}
	for(const {proof:c,prior,heads,stems,kind} of changes){
		assert.equal(kind,'grindă-ambiguă')
		for(const key of ['heads','stems'])for(const item of prior[key])assert.deepEqual(item,old.r[key].find(t=>t.id===item.id))
		for(const t of prior.links)assert.deepEqual(t,old.r.links.headStem.find(a=>a.headId===t.headId))
		const refs=heads.map((id,i)=>{
			const staff=y.clefTruth.find(t=>t.staff===(i<c.parts.length?c.staff:c.neighbour.staff))
			assert(staff?.strict)
			const h=next.r.heads.find(h=>h.id===id)
			const ref=byId.get(new Map(next.trace.heads).get(id))
			assert(inside(ref,[h.x,h.y])&&ref.out.includes(staff.gt))
			assert(ref.out.includes(new Map(next.trace.stems).get(stems[i])))
			assert.equal(h.duration,null)
			assert.equal(h.hollow,undefined)
			return ref.id
		})
		const group=groups.find(g=>refs.slice(0,-1).every(i=>g.heads.includes(i)))
		assert(group&&status(group,next.r,next).complete&&!status(group,old.r,old).complete)
		const samples=[...c.parts.map((p,i)=>[p.head,refs[i]]),[c.neighbour.line,new Map(next.trace.stems).get(stems.at(-1))]].map(([line,id])=>{
			const pts=next.input.res.lines.find(v=>v.id===line).points
			assert(pts.every(p=>inside(byId.get(id),p)))
			return {id,samples:pts.length}
		})
		const owner=byId.get(refs.at(-1))
		const extra=owner.out.map(i=>byId.get(i))
		const ledgers=c.ledgers.map(id=>{
			const record=next.r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===id)
			assert.deepEqual(record.ledgerHeads,[c.neighbour.owner])
			const pts=record.edges.flatMap(i=>next.input.res.graph.edges.find(e=>e.id===i).points)
			const hits=extra.filter(n=>n.cls==='legerLine'&&pts.some(p=>inside(n,p)))
			assert.equal(hits.length,1)
			return hits[0].id
		})
		assert.equal(new Set(ledgers).size,ledgers.length)
		const flag=extra.find(t=>y.flags.foundIds.includes(t.id)&&!x.flags.foundIds.includes(t.id))
		assert(flag)
		report.push({page,refs,group,samples,ledgers,flag:flag.id,complete:status(group,next.r,next).complete})
	}
}
fs.writeFileSync(root+'beam-border.json',JSON.stringify({counts,report},null,2))
console.log(counts)
