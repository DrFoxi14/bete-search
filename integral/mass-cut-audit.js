'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(p+'.json','utf8'))
const stage='mass-cut'
const totals=[{},{}],report=[]
for(const page of pages){
	const [old,next]=['levels',stage].map((name,i)=>{
		const dir=root+'integral-'+name,trace={},e=evalPage(page,dir,trace)
		const measures={heads:e.heads.tpMain,fpHeads:e.heads.fp.length,hs:e.headStem.recalled,wrongHS:e.headStem.wrong,
			stems:e.stems.found,fpStems:e.stems.fp.length,beams:e.beams.found,fpBeams:e.beams.fp.length,
			sb:e.stemBeam.recalled,wrongSB:e.stemBeam.wrong,unverifiedSB:e.stemBeam.unverifiable,
			exact:e.stemBeam.beamCount.exact,ambiguous:e.stemBeam.beamCount.ambiguousWithTruth,wrong:e.stemBeam.beamCount.wrong}
		for(const [k,v] of Object.entries(measures))totals[i][k]=(totals[i][k]||0)+v
		return {...read(dir+'/'+page),trace,e}
	})
	const changes=read(root+'integral-'+stage+'/'+page+'.changes')
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam')).map(n=>({head:n.id}))
	const components=connected(byId,targets),improved=[],remaining=[]
	for(const c of components){
		const before=status(c,old.relations,old),after=status(c,next.relations,next)
		for(const [i,v] of [before,after].entries())totals[i].complete=(totals[i].complete||0)+Number(v.complete)
		assert(!before.complete||after.complete,page+' lost component '+c.heads)
		if(!before.complete&&after.complete)improved.push(c.heads)
		if(!after.complete)remaining.push({heads:c.heads,missing:['heads','stems','beams'].filter(k=>after[k].length<c[k].length).join('+')||'relations'})
	}
	for(const key of ['brain','res'])assert.deepEqual(next[key],old[key])
	assert.deepEqual(next.relations.staves,old.relations.staves)
	for(const key of ['heads','stems','stemIds'])assert.deepEqual(next.trace[key],old.trace[key])
	for(const k of Object.keys(old.e))if(!['beams','stemBeam','cond','coreFP'].includes(k))assert.deepEqual(next.e[k],old.e[k],page+' '+k)
	const r=next.relations,oldR=old.relations,beams=new Map(next.trace.beams),stems=new Map(next.trace.stems)
	const retired=changes.flatMap(c=>c.prior)
	const support=[],added=new Set(old.e.beams.foundIds),links=new Set(old.e.stemBeam.foundIds)
	for(const [id,gt] of old.trace.beams)if(!retired.includes(id))assert.deepEqual(beams.get(id),gt)
	for(const c of changes){
		assert.deepEqual(c.before.bars,oldR.beams.filter(b=>c.prior.includes(b.id)))
		assert.deepEqual(c.before.links,oldR.links.beamStem.filter(t=>c.prior.includes(t.beamId)))
		assert.deepEqual(c.before.stems,oldR.stems.filter(s=>c.before.group.includes(s.id)))
		assert.deepEqual(c.parts.flatMap(p=>p.stems).sort(),[...c.before.group].sort())
		for(const p of c.parts){
			const ids=p.stems.map(i=>stems.get(i))
			const group=components.find(t=>t.stems.includes(ids[0]))
			assert.deepEqual(ids.sort(),[...group.stems].sort())
			assert(!status(group,oldR,old).complete)
			assert(status(group,r,next).complete)
			for(const t of [p,p.secondary].filter(Boolean)){
				const bar=r.beams.find(b=>b.id===t.id)
				assert.deepEqual(bar.lineIds,[t.line])
				assert.deepEqual(bar.massIds,t.masses)
				assert.equal(beams.get(t.id).length,1)
				const [id]=beams.get(t.id),n=byId.get(id)
				assert(group.beams.includes(id))
				added.add(id)
				for(const s of t.stems)links.add(stems.get(s)+':'+id)
				const points=next.res.lines.find(l=>l.id===t.line).points
				assert(points.length)
				for(const [x,y] of points){
					const u=Math.round(x)-n.left,v=Math.round(y)-n.top
					assert(u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w])
				}
				support.push({beam:t.id,id,samples:points.length})
			}
		}
		for(const s of c.before.stems){
			const current=r.stems.find(t=>t.id===s.id)
			assert.deepEqual(current,{...s,beams:current.beams,hypothesis:true})
		}
		for(const h of c.before.heads)assert.deepEqual(r.heads.find(t=>t.id===h.id),{...h,duration:null})
	}
	for(const u of r.unexplained){
		assert(!u.touches?.beams?.some(i=>retired.includes(i)))
		if(u.kind==='masă')for(const c of changes)for(const t of c.parts.flatMap(p=>[p,p.secondary].filter(Boolean)))
			assert.equal(u.touches.beams.includes(t.id),t.masses.includes(u.id))
	}
	assert(!r.links.beamStem.some(t=>retired.includes(t.beamId)))
	assert(!r.stems.some(s=>s.beams.some(i=>retired.includes(i))))
	assert.deepEqual([...next.e.beams.foundIds].sort(),[...added].sort())
	assert.deepEqual([...next.e.stemBeam.foundIds].sort(),[...links].sort())
	assert.deepEqual(next.e.beams.fp,old.e.beams.fp.filter(t=>!retired.includes(t.id)))
	assert.deepEqual(next.e.stemBeam.beamCount,old.e.stemBeam.beamCount)
	for(const k of ['wrong','unverifiable'])assert(next.e.stemBeam[k]<=old.e.stemBeam[k])
	report.push({page,improved,remaining,support,changes:changes.map(({before,...proof})=>proof)})
}
console.log(totals)
fs.writeFileSync(root+stage+'.json',JSON.stringify({totals,report},null,'\t'))
