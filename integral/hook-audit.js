'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const pair=process.argv.includes('--pair')
const stage=pair?'pair':'hook'
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(p+'.json','utf8'))
const totals=[{},{}],report=[]
for(const page of pages){
	const [old,next]=[pair?'hook':'mass',stage].map((name,i)=>{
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
	for(const key of ['staves','beamGroups'])assert.deepEqual(next.relations[key],old.relations[key])
	for(const key of ['heads','stems','stemIds'])assert.deepEqual(next.trace[key],old.trace[key])
	for(const k of Object.keys(old.e))if(!['beams','stemBeam','cond'].includes(k))assert.deepEqual(next.e[k],old.e[k],page+' '+k)
	const r=next.relations,heads=new Map(next.trace.heads),stems=new Map(next.trace.stems),beams=new Map(next.trace.beams)
	for(const [id,gt] of old.trace.beams)assert.deepEqual(beams.get(id),gt)
	assert.deepEqual(r.beams.slice(0,old.relations.beams.length),old.relations.beams)
	assert.deepEqual(r.links.beamStem.slice(0,old.relations.links.beamStem.length),old.relations.links.beamStem)
	assert.deepEqual(r.heads,old.relations.heads.map(h=>changes.some(c=>c.previous.heads.some(t=>t.id===h.id))?{...h,duration:null}:h))
	assert.equal(r.beams.length,old.relations.beams.length+changes.length)
	assert.equal(r.links.beamStem.length,old.relations.links.beamStem.length+changes.length*(pair?2:1))
	const added=[],links=[]
	for(const c of changes){
		const members=c.stems||[c.stem],b=r.beams.find(t=>t.id===c.beam)
		assert.deepEqual(b.stems,members)
		assert.deepEqual(r.links.beamStem.filter(t=>t.beamId===b.id).map(t=>t.stemId),members)
		const primary=beams.get(c.parent)
		assert.equal(primary.length,1)
		const distinct=beams.get(c.beam).filter(i=>!primary.includes(i))
		assert.equal(distinct.length,1)
		const [id]=distinct,n=byId.get(id)
		const group=components.find(t=>t.beams.includes(id))
		assert.deepEqual(group.sb.filter(([,j])=>j===id).map(([i])=>i).sort(),members.map(i=>stems.get(i)).sort())
		for(const i of members){
			const s=r.stems.find(t=>t.id===i),st=stems.get(i)
			for(const j of s.heads){
				const h=byId.get(heads.get(j))
				assert(h.cls==='noteheadFull'&&h.out.includes(st))
			}
			const prior=old.relations.stems.find(t=>t.id===i)
			assert.deepEqual(c.previous.stems.find(t=>t.id===i),prior)
			assert.deepEqual(s.beams,[...prior.beams,c.beam])
			assert.equal(s.beamCount,s.beams.length)
			const expected=group.sb.filter(([k])=>k===st).map(([,j])=>j)
			assert.deepEqual([...new Set(s.beams.flatMap(j=>beams.get(j)))].sort(),expected.sort())
			assert.equal(expected.length,s.beamCount)
			links.push(st+':'+id)
		}
		assert(!old.e.beams.foundIds.includes(id))
		added.push(id)
		const pts=next.res.lines.find(l=>l.id===c.line).points
		const inside=pts.filter(([x,y])=>{
			const i=Math.round(x)-n.left,j=Math.round(y)-n.top
			return i>=0&&i<n.w&&j>=0&&j<n.h&&n.mask[j*n.w+i]
		}).length
		assert(inside>0)
		c.support={id,inside,samples:pts.length,matches:beams.get(c.beam),complete:status(group,r,next).complete}
	}
	assert.deepEqual([...next.e.beams.foundIds].sort(),[...old.e.beams.foundIds,...added].sort())
	assert.deepEqual([...next.e.stemBeam.foundIds].sort(),[...old.e.stemBeam.foundIds,...links].sort())
	assert.deepEqual(next.e.beams.fp,old.e.beams.fp)
	for(const k of ['wrong','unverifiable'])assert.equal(next.e.stemBeam[k],old.e.stemBeam[k])
	assert.equal(next.e.stemBeam.beamCount.wrong,old.e.stemBeam.beamCount.wrong-(pair?0:changes.length))
	report.push({page,improved,remaining,changes:changes.map(({previous,...c})=>c)})
}
console.log(totals)
fs.writeFileSync(root+stage+'.json',JSON.stringify({totals,report},null,'\t'))
