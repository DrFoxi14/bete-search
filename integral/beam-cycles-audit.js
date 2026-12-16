'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const counts={groups:0,before:0,after:0},report=[]
function inside(n,[x,y]){
	const u=Math.round(x)-n.left,v=Math.round(y)-n.top
	return u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w]
}
for(const page of pages){
	const [old,next]=['ledger-shift','beam-cycles'].map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam'))
	const groups=connected(byId,targets.map(n=>({head:n.id})))
	for(const group of groups){
		const a=status(group,old.r,old),b=status(group,next.r,next)
		counts.groups++
		if(a.complete){
			counts.before++
			assert(b.complete)
		}
		if(b.complete)counts.after++
		for(const k of ['heads','stems','beams','hs','sb'])for(const pair of a[k])assert(b[k].includes(pair))
	}
	const changes=next.r.signals.filter(t=>t.proof?.lanes&&t.prior?.beam&&t.reservedLines)
	const n=changes.length,x=old.e,y=next.e
	for(const [stage,e] of [['beforeTotals',x],['afterTotals',y]]){
		const sum=counts[stage]??={}
		for(const [k,v] of Object.entries({heads:e.heads.tpMain,falseHeads:e.heads.fp.length,stems:e.stems.found,
			falseStems:e.stems.fp.length,beams:e.beams.found,falseBeams:e.beams.fp.length,headStem:e.headStem.recalled,
			unverified:e.headStem.unverifiable,wrong:e.headStem.wrong,stemBeam:e.stemBeam.recalled,
			wrongLinks:e.stemBeam.wrong,wrongCounts:e.stemBeam.beamCount.wrong}))
			sum[k]=(sum[k]||0)+v
	}
	if(!n){
		assert.deepEqual(old.input,next.input)
		assert.deepEqual(x,y)
		continue
	}
	assert.deepEqual({...next.input,relations:old.r},old.input)
	for(const k of Object.keys(old.r))if(!['heads','stems','beams','links','signals','residual','unexplained'].includes(k))
		assert.deepEqual(next.r[k],old.r[k])
	for(const k of ['unexplained','residual'])assert.deepEqual(next.r[k],old.r[k].map(t=>{
		const updates=changes.filter(a=>t.touches?.beams?.includes(a.proof.beam))
		if(!updates.length)return t
		return {...t,touches:{...t.touches,beams:[...t.touches.beams,...updates.map(a=>a.beams[1])]}}
	}))
	const retired=changes.map(t=>t.proof.retire)
	assert.deepEqual(y.stems.fp,x.stems.fp.filter(t=>!retired.includes(t.id)))
	assert.deepEqual(y.coreFP,x.coreFP.filter(t=>t.kind!=='stem'||!retired.includes(t.id)))
	assert.equal(y.stems.found,x.stems.found)
	assert.deepEqual(y.beams.fp,x.beams.fp)
	assert.deepEqual(y.beams.foundIds.slice().sort(),x.beams.foundIds.slice().sort())
	assert.equal(y.beams.tp,x.beams.tp+n)
	assert.deepEqual({...y.heads,fillConf:x.heads.fillConf},x.heads)
	for(const k of ['heads','stems'])assert.deepEqual(next.trace[k],old.trace[k])
	for(const k of Object.keys(x))if(!['heads','stems','beams','headStem','stemBeam','coreFP','cond'].includes(k))assert.deepEqual(y[k],x[k])
	for(const k of ['headStem','stemBeam']){
		assert.equal(y[k].wrong,x[k].wrong)
		for(const id of x[k].foundIds)assert(y[k].foundIds.includes(id))
	}
	assert.equal(y.headStem.unverifiable,x.headStem.unverifiable-n)
	assert.equal(y.headStem.recalled,x.headStem.recalled+n)
	assert.equal(y.stemBeam.recalled,x.stemBeam.recalled)
	assert.equal(y.stemBeam.unverifiable,x.stemBeam.unverifiable)
	assert(y.stemBeam.beamCount.wrong<=x.stemBeam.beamCount.wrong)
	const ctx=require('./cross-index').index(next.input)
	const edges=new Map(ctx.g.edges.map(e=>[e.id,e]))
	for(const [i,refs] of old.trace.beams)if(!changes.some(a=>a.proof.beam===i))assert.deepEqual(new Map(next.trace.beams).get(i),refs)
	for(const {proof:c,beams,prior,reservedLines} of changes){
		assert(reservedLines.every(i=>!ctx.free(i)))
		assert.deepEqual(prior.beam,old.r.beams.find(b=>b.id===c.beam))
		assert.deepEqual(prior.head,old.r.heads.find(h=>h.id===c.head))
		assert.deepEqual(prior.stems,old.r.stems.filter(s=>c.stems.includes(s.id)||s.id===c.retire))
		const ref=new Map(next.trace.heads).get(c.head),stem=new Map(next.trace.stems).get(c.target)
		const staff=y.clefTruth.find(t=>t.staff===c.staff)
		const h=next.r.heads.find(t=>t.id===c.head)
		assert(staff?.strict&&byId.get(ref).out.includes(staff.gt)&&inside(byId.get(ref),[h.x,h.y]))
		assert(h.hypothesis&&h.hollow===undefined&&h.duration===null)
		assert(x.stems.fp.some(t=>t.id===c.retire&&t.gt===ref))
		assert(!next.r.stems.some(s=>s.id===c.retire))
		assert(!next.r.links.headStem.some(t=>t.stemId===c.retire))
		assert(y.headStem.foundIds.includes(ref+':'+stem))
		assert(next.r.links.headStem.some(t=>t.headId===c.head&&t.stemId===c.target&&t.contact==='detached'))
		const group=groups.find(g=>g.heads.includes(ref))
		assert(!status(group,old.r,old).complete&&status(group,next.r,next).complete)
		const bars=beams.map(i=>new Map(next.trace.beams).get(i))
		assert(bars.every(a=>a.length===1))
		assert.deepEqual(bars.flat().sort(),new Map(old.trace.beams).get(c.beam).slice().sort())
		const loop=c.loop.flatMap(i=>edges.get(i).points)
		assert(loop.length&&loop.every(p=>inside(byId.get(ref),p)))
		const paths=c.lanes.map((lane,j)=>{
			const pts=lane.flatMap(i=>edges.get(i).points)
			const samples=bars.map(([id])=>pts.filter(p=>inside(byId.get(id),p)).length)
			assert(samples[j]>samples[1-j])
			assert(lane.every(i=>edges.get(i).points.some(p=>inside(byId.get(bars[j][0]),p))))
			return {id:bars[j][0],hits:samples[j],other:samples[1-j],total:pts.length}
		})
		report.push({page,ref,stem,loop:loop.length,paths,shared:c.shared})
	}
}
assert(report.length)
fs.writeFileSync(root+'beam-cycles.json',JSON.stringify({counts,report},null,2))
console.log(counts)
