'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const counts={groups:0,before:0,after:0},report=[]
for(const page of pages){
	const [old,next]=['key','pocket'].map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam'))
	const groups=connected(byId,targets.map(n=>({head:n.id})))
	const changes=next.r.signals.filter(a=>a.kind==='grindă-ambiguă'&&a.proof?.bars)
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
	}
	for(const k of Object.keys(x))if(!['heads','stems','beams','headStem','stemBeam','coreFP','cond'].includes(k))
		assert.deepEqual(y[k],x[k])
	assert.deepEqual({...next.input,relations:old.r},old.input)
	for(const k of ['staves','barlines','keyFragments','symbols','accidentalEvidence','ownershipConflicts'])assert.deepEqual(next.r[k],old.r[k])
	assert.deepEqual(next.r.links.accidentalHead,old.r.links.accidentalHead)
	for(const k of ['headStem','stemBeam']){
		assert.equal(y[k].wrong,x[k].wrong)
		for(const pair of x[k].foundIds)assert(y[k].foundIds.includes(pair))
	}
	const bars=changes.flatMap(a=>a.proof.bars)
	assert.equal(y.heads.tpMain,x.heads.tpMain+n)
	assert.equal(y.stems.found,x.stems.found+n)
	assert.equal(y.beams.found,x.beams.found+bars.length)
	assert.equal(y.headStem.recalled,x.headStem.recalled+n)
	assert.equal(y.stemBeam.recalled,x.stemBeam.recalled+bars.flatMap(b=>b.stems).length)
	assert(y.stemBeam.beamCount.wrong<=x.stemBeam.beamCount.wrong)
	for(const k of ['heads','stems','beams'])assert.equal(y[k].fp.length,x[k].fp.length-(k==='beams'?0:n))
	for(const a of changes){
		const c=a.proof,h=new Map(next.trace.heads).get(c.head),s=new Map(next.trace.stems).get(c.stem)
		assert.deepEqual(a.prior.head,old.r.heads.find(v=>v.id===c.head))
		assert.deepEqual(a.prior.stem,old.r.stems.find(v=>v.id===c.stem))
		assert.deepEqual(a.prior.link,old.r.links.headStem.find(v=>v.headId===c.head))
		const g=groups.find(g=>g.hs.some(([i,j])=>i===h&&j===s))
		assert(g&&status(g,next.r,next).complete&&!status(g,old.r,old).complete)
		const inside=(m,[x,y])=>{
			const u=Math.round(x)-m.left,v=Math.round(y)-m.top
			return u>=0&&u<m.w&&v>=0&&v<m.h&&m.mask[u+v*m.w]
		}
		const head=next.r.heads.find(v=>v.id===c.head)
		assert(inside(byId.get(h),[head.x,head.y]))
		assert.equal(head.hollow,undefined)
		for(const id of a.stems){
			const t=next.r.stems.find(v=>v.id===id)
			assert(t.heads.every(i=>next.r.heads.find(v=>v.id===i).duration===null))
		}
		const samples=[]
		for(const b of c.bars){
			const beam=next.r.beams.find(v=>v.lineIds.includes(b.line))
			const [id]=new Map(next.trace.beams).get(beam.id)
			const pts=next.input.res.lines.find(v=>v.id===b.line).points
			assert(pts.every(p=>inside(byId.get(id),p)))
			samples.push({id,count:pts.length})
		}
		report.push({page,h,s,samples,group:g})
	}
}
fs.writeFileSync(root+'pocket.json',JSON.stringify({counts,report},null,2))
console.log(counts)
