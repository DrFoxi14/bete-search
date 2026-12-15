'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const stages=['beam-turn','beam-lanes']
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
		assert.deepEqual(y[k].fp,x[k].fp)
	}
	for(const k of Object.keys(x))if(!['heads','stems','beams','headStem','stemBeam','bars','ledgers','coreFP','cond'].includes(k))
		assert.deepEqual(y[k],x[k])
	assert.deepEqual({...next.input,relations:old.r},old.input)
	for(const k of ['staves','columns','systems','keyFragments','symbols','accidentalEvidence','ownershipConflicts'])assert.deepEqual(next.r[k],old.r[k])
	assert.deepEqual(next.r.links.accidentalHead,old.r.links.accidentalHead)
	for(const k of ['headStem','stemBeam']){
		assert.equal(y[k].wrong,x[k].wrong)
		assert.equal(y[k].unverifiable,x[k].unverifiable)
		for(const pair of x[k].foundIds)assert(y[k].foundIds.includes(pair))
	}
	assert.equal(y.heads.tpMain,x.heads.tpMain+n)
	assert.equal(y.heads.fp.length,x.heads.fp.length)
	assert.equal(y.stems.found,x.stems.found+n)
	for(const i of x.beams.foundIds)assert(y.beams.foundIds.includes(i))
	assert.equal(y.beams.idsr,x.beams.idsr+n)
	assert.equal(y.beams.tp,x.beams.tp+n)
	assert.equal(new Set(next.trace.beams.flatMap(t=>t[1])).size,new Set(old.trace.beams.flatMap(t=>t[1])).size+n)
	assert.equal(y.headStem.recalled,x.headStem.recalled+n)
	assert.equal(y.stemBeam.recalled,x.stemBeam.recalled+3*n)
	assert.deepEqual(x.bars,y.bars)
	assert.deepEqual(x.ledgers,y.ledgers)
	assert.deepEqual(old.r.unexplained,next.r.unexplained)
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
		assert.deepEqual(prior,old.r.beams.find(b=>b.id===c.bar))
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
		assert(group&&status(group,next.r,next).complete&&!status(group,old.r,old).complete)
		const samples=[c.head,c.line,prior.lineId,c.bridge.extra].map((line,i)=>{
			const b=next.r.beams.find(b=>b.lineId===line)
			const id=i===0?refs[0]:i===1?new Map(next.trace.stems).get(stems[0]):new Map(next.trace.beams).get(b.id)[0]
			const pts=next.input.res.lines.find(v=>v.id===line).points
			const hits=pts.filter(p=>inside(byId.get(id),p)).length
			if(!b)assert.equal(hits,pts.length)
			if(b)assert(group.beams.includes(id))
			return {id,hits,samples:pts.length}
		})
		report.push({page,refs,group,samples,complete:status(group,next.r,next).complete})
	}
}
fs.writeFileSync(root+'beam-lanes.json',JSON.stringify({counts,report},null,2))
console.log(counts)
