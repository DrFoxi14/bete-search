'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const row=process.argv.includes('--row-return')
const stages=row?['pocket','row-return']:['key','pocket']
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
	const changes=next.r.signals.filter(a=>a.kind==='grindă-ambiguă'&&(row?a.proof?.returnPath:a.proof?.bars)).map(a=>{
		if(!row)return a
		const [head]=a.heads,[peer,stem]=a.stems
		assert.equal(a.proof.peer,peer)
		return {...a,proof:{...a.proof,head,stem,bars:[{line:a.proof.beam,stems:a.stems},{line:a.proof.hook,stems:[stem]}]}}
	})
	const n=changes.length
	const moved=row?changes.flatMap(a=>a.proof.detached?[a.proof.detached.head]:[]):[]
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
	for(const k of Object.keys(x))if(!['heads','stems','beams','headStem','stemBeam',row?'flags':'coreFP','cond'].includes(k))
		assert.deepEqual(y[k],x[k])
	assert.deepEqual({...next.input,relations:old.r},old.input)
	for(const k of ['staves','barlines','keyFragments','symbols','accidentalEvidence','ownershipConflicts'])assert.deepEqual(next.r[k],old.r[k])
	assert.deepEqual(next.r.links.accidentalHead,old.r.links.accidentalHead)
	for(const k of ['headStem','stemBeam']){
		assert.equal(y[k].wrong,x[k].wrong)
		for(const pair of x[k].foundIds)assert(y[k].foundIds.includes(pair))
	}
	if(row){
		const removed=changes.flatMap(a=>a.prior.signals).length
		const {fpSrc,...before}=x.flags
		assert.deepEqual({...y.flags,fpSrc:undefined},{...before,fpSrc:undefined,hyp:before.hyp-removed,fp:before.fp-removed})
		for(const [k,v] of Object.entries(y.flags.fpSrc))assert(v<=fpSrc[k])
		assert.deepEqual(y.heads.fp,x.heads.fp.filter(t=>!moved.includes(t.id)))
		for(const k of ['stems','beams'])assert.deepEqual(y[k].fp,x[k].fp)
	}
	const bars=changes.flatMap(a=>a.proof.bars)
	assert.equal(y.heads.tpMain,x.heads.tpMain+n+moved.length)
	assert.equal(y.stems.found,x.stems.found+n)
	assert.equal(y.beams.found,x.beams.found+bars.length)
	assert.equal(y.headStem.recalled,x.headStem.recalled+n+moved.length)
	assert.equal(y.stemBeam.recalled,x.stemBeam.recalled+bars.flatMap(b=>b.stems).length)
	assert(y.stemBeam.beamCount.wrong<=x.stemBeam.beamCount.wrong)
	for(const k of ['heads','stems','beams'])assert.equal(y[k].fp.length,x[k].fp.length-(row?(k==='heads'?moved.length:0):k==='beams'?0:n))
	for(const a of changes){
		const c=a.proof,h=new Map(next.trace.heads).get(c.head),s=new Map(next.trace.stems).get(c.stem)
		if(row){
			assert.deepEqual(a.prior.stem,old.r.stems.find(v=>v.id===c.peer))
			for(const {index,u} of a.prior.ink)assert.deepEqual(u,old.r.unexplained[index])
			for(const {index,a:signal} of a.prior.signals)assert.deepEqual(signal,old.r.signals[index])
			assert(!old.r.heads.some(v=>v.id===c.head))
			assert(!old.r.stems.some(v=>v.id===c.stem))
		}else{
			assert.deepEqual(a.prior.head,old.r.heads.find(v=>v.id===c.head))
			assert.deepEqual(a.prior.stem,old.r.stems.find(v=>v.id===c.stem))
			assert.deepEqual(a.prior.link,old.r.links.headStem.find(v=>v.headId===c.head))
		}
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
		if(row&&c.detached){
			const d=c.detached,t=next.r.heads.find(v=>v.id===d.head)
			const ref=byId.get(new Map(next.trace.heads).get(d.head))
			assert.equal(d.directContact,false)
			assert(x.heads.fp.some(v=>v.id===d.head&&v.src==='stem'&&v.gt===new Map(old.trace.stems).get(c.peer)))
			assert(inside(ref,[t.x,t.y]))
			assert(next.input.res.lines.find(v=>v.id===d.line).points.every(p=>inside(ref,p)))
			assert.deepEqual(a.prior.link,old.r.links.headStem.find(v=>v.headId===d.head))
			assert.deepEqual(a.prior.heads,old.r.heads.filter(v=>v.id===d.head))
			assert(next.r.signals.some(t=>t.kind==='cap-detașat'&&t.heads.includes(d.head)))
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
fs.writeFileSync(root+stages[1]+'.json',JSON.stringify({counts,report},null,2))
console.log(counts)
