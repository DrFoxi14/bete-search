'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const span=process.argv.includes('--beam-shared-span')
const rung=process.argv.includes('--beam-rungs')
const terminal=process.argv.includes('--beam-terminal-mass')
const continuation=span||rung||terminal||process.argv.includes('--beam-continuation')
const stages=span?['beam-rungs','beam-shared-span']:rung?['beam-terminal-mass','beam-rungs']:terminal?['beam-continuation','beam-terminal-mass']:continuation?['beam-carriers','beam-continuation']:['beam-cycles','beam-carriers']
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
	const changes=next.r.signals.slice(old.r.signals.length).filter(t=>t.kind==='grindă-ambiguă')
	const x=old.e,y=next.e
	if(!changes.length){
		assert.deepEqual(next.input,old.input)
		assert.deepEqual(x,y)
		continue
	}
	const {r}=next,ctx=require('./cross-index').index(next.input)
	const ids=changes.flatMap(a=>a.beams)
	const unaffected=a=>a.filter(t=>!ids.includes(t.beamId))
	assert.deepEqual({...next.input,relations:old.r},old.input)
	const restore={heads:r.heads.slice(),unexplained:r.unexplained.slice(),residual:r.residual.slice()}
	if(continuation)for(const {prior,proof} of changes){
		for(const h of prior.heads){
			const i=r.heads.findIndex(t=>t.id===h.id)
			assert(h.stems.some(id=>proof.stems.includes(id)))
			assert.deepEqual(r.heads[i],{...h,hypothesis:true,duration:null})
			restore.heads[i]=h
		}
		for(const {key,i,beams} of prior.touches){
			const t=restore[key][i]
			restore[key][i]={...t,touches:{...t.touches,beams}}
		}
	}
	assert.deepEqual({...r,...restore,stems:old.r.stems,beams:old.r.beams,signals:r.signals.slice(0,old.r.signals.length),
		links:{...r.links,beamStem:old.r.links.beamStem}},old.r)
	assert.deepEqual(unaffected(r.links.beamStem),unaffected(old.r.links.beamStem))
	assert.deepEqual(r.beams.filter(t=>!ids.includes(t.id)),old.r.beams.filter(t=>!ids.includes(t.id)))
	assert.deepEqual(r.stems.filter(s=>!changes.some(a=>a.stems.includes(s.id))),old.r.stems.filter(s=>!changes.some(a=>a.stems.includes(s.id))))
	assert.deepEqual(y.beams.fp,x.beams.fp)
	const added=changes.flatMap(t=>t.beams.slice(2).flatMap(i=>new Map(next.trace.beams).get(i)))
	const links=changes.flatMap(t=>t.beams.slice(2).flatMap((i,j)=>t.proof.members[j+2].map(s=>new Map(next.trace.stems).get(s)+':'+new Map(next.trace.beams).get(i)[0])))
	assert.deepEqual(y.beams.foundIds.slice().sort(),[...x.beams.foundIds,...added].sort())
	assert.equal(y.beams.tp,x.beams.tp+changes.length+added.length)
	assert.deepEqual(y.stemBeam.foundIds.slice().sort(),[...x.stemBeam.foundIds,...links].sort())
	for(const k of ['wrong','unverifiable','beamCount'])assert.deepEqual(y.stemBeam[k],x.stemBeam[k])
	for(const k of Object.keys(x))if(!['beams','stemBeam','cond'].includes(k))assert.deepEqual(y[k],x[k])
	for(const [i,refs] of old.trace.beams)if(!ids.includes(i))assert.deepEqual(new Map(next.trace.beams).get(i),refs)
	const edges=new Map(ctx.g.edges.map(e=>[e.id,e]))
	for(const {proof:c,beams,prior,reservedLines} of changes){
		assert(reservedLines.every(i=>!ctx.free(i)))
		assert.deepEqual(prior.beam,old.r.beams.find(b=>b.id===c.beam))
		assert.deepEqual(prior.stems,old.r.stems.filter(s=>c.stems.includes(s.id)))
		assert.deepEqual(prior.links,old.r.links.beamStem.filter(t=>t.beamId===c.beam))
		const refs=beams.map(i=>new Map(next.trace.beams).get(i))
		assert(refs.every(a=>a?.length===1))
		assert.deepEqual(refs.slice(0,2).flat().sort(),new Map(old.trace.beams).get(c.beam).slice().sort())
		const group=groups.find(g=>g.beams.includes(refs[0][0]))
		assert(!status(group,old.r,old).complete&&status(group,r,next).complete)
		const staff=y.clefTruth.find(t=>t.staff===c.staff)
		assert(staff?.strict&&group.heads.every(i=>byId.get(i).out.includes(staff.gt)))
		for(const id of c.conflicts||[])assert(r.signals.some(t=>t.kind==='portativ-ambiguu'&&t.stems.includes(id)))
		const paths=c.tracks.map((lane,j)=>{
			const bar=r.beams.find(b=>b.id===beams[j])
			assert.deepEqual(bar.edges,lane)
			if(continuation){
				assert.deepEqual(bar.stems,c.members[j])
				assert.deepEqual(bar.lineIds,c.lines[j])
			}else assert.deepEqual([...bar.edges,...bar.connectors].sort(),c.lanes[j].slice().sort())
			const connectors=(bar.connectors||[]).map(i=>{
				const pts=edges.get(i).points
				return {edge:i,total:pts.length,hits:refs.map(([id])=>pts.filter(p=>inside(byId.get(id),p)).length)}
			})
			const pts=lane.flatMap(i=>edges.get(i).points),own=byId.get(refs[j][0]),others=refs.filter((_,k)=>k!==j).map(([id])=>byId.get(id))
			const hits=pts.filter(p=>inside(own,p)).length
			const overlap=pts.filter(p=>others.some(m=>inside(m,p))).length
			const samples=bar.lineIds.flatMap(i=>ctx.raw.get(i).points)
			assert(hits>overlap&&lane.every(i=>edges.get(i).points.some(p=>inside(own,p))))
			assert(samples.some(p=>inside(own,p))&&!samples.some(p=>others.some(m=>inside(m,p))))
			return {id:own.id,connectors,hits,total:pts.length,overlap,samples:samples.length,covered:samples.filter(p=>inside(own,p)).length}
		})
		let joint
		if(span||terminal){
			const stem=new Map(next.trace.stems).get(c.terminal)
			const mass=ctx.g.masses[c.mass]
			const pts=mass.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
			const labels=[stem,...refs.flat()]
			const hits=labels.map(id=>pts.filter(p=>inside(byId.get(id),p)).length)
			const overlap={}
			for(const pt of pts){
				const key=labels.filter(id=>inside(byId.get(id),pt)).join('+')||'none'
				overlap[key]=(overlap[key]||0)+1
			}
			assert.equal(Object.values(overlap).reduce((a,b)=>a+b,0),pts.length)
			assert(hits[0]>0)
			refs.forEach((_,j)=>assert.equal(hits[j+1]>0,c.members[j].includes(c.terminal)))
			for(const t of c.sharedRows)assert(r.links.beamStem.some(a=>a.stemId===t.stem&&a.contact==='shared-row'))
			joint={stem,hits,overlap,total:pts.length,sharedRows:c.sharedRows}
		}
		report.push({page,paths,conflicts:c.conflicts,members:c.members,partial:c.partial,joint})
	}
}
assert(report.length)
fs.writeFileSync(root+stages[1]+'.json',JSON.stringify({counts,report},null,2))
console.log(counts,report)
