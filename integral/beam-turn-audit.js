'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const stages=['beam-interior','beam-turn']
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
	const changes=next.r.signals.slice(old.r.signals.length)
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
		const removed=changes.map(a=>a.proof.head)
		assert.deepEqual(y[k].fp,k==='heads'?x[k].fp.filter(h=>!removed.includes(h.id)):x[k].fp)
	}
	for(const k of Object.keys(x))if(!['heads','stems','beams','headStem','stemBeam','bars','ledgers','coreFP','cond'].includes(k))
		assert.deepEqual(y[k],x[k])
	assert.deepEqual({...next.input,relations:old.r},old.input)
	for(const k of ['staves','columns','systems','keyFragments','symbols','accidentalEvidence','ownershipConflicts'])assert.deepEqual(next.r[k],old.r[k])
	assert.deepEqual(next.r.links.accidentalHead,old.r.links.accidentalHead)
	for(const k of ['headStem','stemBeam']){
		assert.equal(y[k].wrong,x[k].wrong)
		assert.equal(y[k].unverifiable,x[k].unverifiable-(k==='headStem'?n:0))
		for(const pair of x[k].foundIds)assert(y[k].foundIds.includes(pair))
	}
	assert.equal(y.heads.tpMain,x.heads.tpMain+2*n)
	assert.equal(y.heads.fp.length,x.heads.fp.length-n)
	assert.equal(y.stems.found,x.stems.found+n)
	assert.equal(y.beams.found,x.beams.found+2*n)
	assert.equal(y.headStem.recalled,x.headStem.recalled+2*n)
	assert.equal(y.stemBeam.recalled,x.stemBeam.recalled+3*n)
	assert.deepEqual(x.bars,y.bars)
	assert.equal(y.ledgers.found,x.ledgers.found)
	assert.deepEqual(y.ledgers.fp,x.ledgers.fp.filter(t=>!changes.some(a=>a.proof.hookStroke===t.id)))
	assert(y.stemBeam.beamCount.wrong<=x.stemBeam.beamCount.wrong)
	for(const [stage,e] of [['beforeTotals',x],['afterTotals',y]]){
		const sum=counts[stage]??={}
		for(const [k,v] of Object.entries({heads:e.heads.tpMain,stems:e.stems.found,beams:e.beams.found,
			falseHeads:e.heads.fp.length,falseStems:e.stems.fp.length,falseBeams:e.beams.fp.length,
			falseLedgers:e.ledgers.fp.length,wrongCounts:e.stemBeam.beamCount.wrong,headStem:e.headStem.recalled,stemBeam:e.stemBeam.recalled})){
			sum[k]=(sum[k]||0)+v
		}
	}
	for(const {proof:c,prior,heads,stems,kind} of changes){
		assert.equal(kind,'grindă-ambiguă')
		assert.deepEqual(prior.head,old.r.heads.find(h=>h.id===c.head))
		assert.deepEqual(prior.stem,old.r.stems.find(s=>s.id===c.stem))
		assert.deepEqual(prior.link,old.r.links.headStem.find(t=>t.headId===c.head))
		for(const {i,t} of prior.records)assert.deepEqual(t,old.r.unexplained[i])
		const staff=y.clefTruth.find(t=>t.staff===c.staff)
		assert(staff?.strict)
		const refs=heads.map((id,i)=>{
			const h=next.r.heads.find(h=>h.id===id)
			const ref=byId.get(new Map(next.trace.heads).get(id))
			assert(inside(ref,[h.x,h.y])&&ref.out.includes(staff.gt))
			assert(ref.out.includes(new Map(next.trace.stems).get(stems[i])))
			assert.equal(h.duration,null)
			assert.equal(h.hollow,undefined)
			return ref.id
		})
		const group=groups.find(g=>refs.every(i=>g.heads.includes(i)))
		assert(group)
		const samples=[c.lobe,c.line,c.beam,c.short].map((line,i)=>{
			const b=next.r.beams.find(b=>b.lineId===line)
			const id=i===0?refs[1]:i===1?new Map(next.trace.stems).get(stems[1]):new Map(next.trace.beams).get(b.id)[0]
			const pts=next.input.res.lines.find(v=>v.id===line).points
			assert(pts.every(p=>inside(byId.get(id),p)))
			if(b)assert(group.beams.includes(id))
			return {id,samples:pts.length}
		})
		report.push({page,refs,group,samples,complete:status(group,next.r,next).complete})
	}
}
fs.writeFileSync(root+'beam-turn.json',JSON.stringify({counts,report},null,2))
console.log(counts)
