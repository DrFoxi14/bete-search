'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(p+'.json','utf8'))
const split=process.argv.includes('--levels')
const stage=split?'levels':'span'
const totals=[{},{}],report=[]
for(const page of pages){
	const [old,next]=[split?'terminal':'pair',stage].map((name,i)=>{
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
	for(const k of Object.keys(old.e))if(!['beams','stemBeam','cond','coreFP','cannib'].includes(k))assert.deepEqual(next.e[k],old.e[k],page+' '+k)
	const released=[]
	for(const [i,n] of old.e.cannib.entries()){
		const after=next.e.cannib[i]
		if(n.cat!==after.cat){
			assert.equal(n.cat,'absorbit-în-nucleu')
			assert(['parțial-neexplicat','curat-neexplicat'].includes(after.cat))
			released.push({id:n.id,cls:n.cls,after:after.cat})
		}
		assert.deepEqual({...n,cat:after.cat},after)
	}
	const r=next.relations,stems=new Map(next.trace.stems),beams=new Map(next.trace.beams)
	for(const [id,gt] of old.trace.beams){
		if(split&&changes.some(c=>c.beam===id))continue
		assert.deepEqual(beams.get(id),gt)
	}
	if(split){
		assert.deepEqual(next.e.stemBeam.beamCount,old.e.stemBeam.beamCount)
		assert.deepEqual(r.beamGroups,old.relations.beamGroups)
		assert.deepEqual(next.e.cannib,old.e.cannib)
	}
	const added=[],links=[],removed=[],support=[]
	for(const c of changes){
		assert.deepEqual(c.previous,old.relations.beams.find(b=>b.id===c.beam))
		for(const i of c.detached||[]){
			const id=stems.get(i),s=r.stems.find(s=>s.id===i)
			assert(id!==undefined&&!components.some(g=>g.stems.includes(id)))
			assert(!s.beams.length&&!r.beamGroups.some(a=>a.includes(i)))
			assert(!r.links.beamStem.some(t=>t.stemId===i))
			assert(s.alternatives.some(a=>a.beamCount===1))
			for(const h of r.heads.filter(h=>s.heads.includes(h.id)))assert.equal(h.duration,null)
		}
		for(const i of c.children||[c.beam]){
			const bar=r.beams.find(t=>t.id===i),line=next.res.lines.find(l=>l.id===bar.lineId)
			assert.deepEqual(bar.lineIds,split?c.tracks[c.children.indexOf(i)]:[line.id])
			assert.equal(bar.thickness,line.thickness)
			for(const [k,v] of Object.entries(line.seg))assert.equal(bar[k],v)
		}
		if(split){
			const ids=c.children.flatMap(i=>beams.get(i))
			assert.equal(new Set(ids).size,c.children.length)
			for(const id of new Map(old.trace.beams).get(c.beam))assert(ids.includes(id))
			for(const h of r.heads.filter(h=>h.stems.some(i=>c.previous.stems.includes(i))))assert.equal(h.duration,null)
		}else{
			if(!old.e.beams.fp.some(t=>t.id===c.beam))continue
			removed.push(c.beam)
		}
		for(const i of c.children||[c.beam]){
			assert.equal(beams.get(i).length,1)
			const [id]=beams.get(i),n=byId.get(id)
			const b=r.beams.find(t=>t.id===i)
			const group=components.find(g=>g.beams.includes(id))
			if(!split)assert(!old.e.beams.foundIds.includes(id))
			if(!old.e.beams.foundIds.includes(id))added.push(id)
			const expected=group.sb.filter(([,j])=>j===id).map(([k])=>k)
			assert.deepEqual(b.stems.map(k=>stems.get(k)).sort(),expected.sort())
			assert.deepEqual(r.links.beamStem.filter(t=>t.beamId===i).map(t=>t.stemId).sort(),[...b.stems].sort())
			for(const k of b.stems){
				assert(r.stems.find(s=>s.id===k).beams.includes(i))
				const key=stems.get(k)+':'+id
				if(!old.e.stemBeam.foundIds.includes(key))links.push(key)
			}
			const pts=b.lineIds.flatMap(j=>next.res.lines.find(l=>l.id===j).points)
			const inside=pts.filter(([x,y])=>{
				const u=Math.round(x)-n.left,v=Math.round(y)-n.top
				return u>=0&&u<n.w&&v>=0&&v<n.h&&n.mask[u+v*n.w]
			}).length
			assert(inside>0)
			support.push({beam:i,id,inside,samples:pts.length})
		}
	}
	assert.deepEqual([...next.e.beams.foundIds].sort(),[...old.e.beams.foundIds,...added].sort())
	assert.deepEqual([...next.e.stemBeam.foundIds].sort(),[...old.e.stemBeam.foundIds,...links].sort())
	assert.deepEqual(next.e.beams.fp,old.e.beams.fp.filter(t=>!removed.includes(t.id)))
	assert.equal(next.e.stemBeam.wrong,old.e.stemBeam.wrong)
	assert(next.e.stemBeam.unverifiable<=old.e.stemBeam.unverifiable)
	assert(next.e.stemBeam.beamCount.wrong<=old.e.stemBeam.beamCount.wrong)
	report.push({page,improved,remaining,support,released,changes:changes.map(({previous,before,...c})=>c)})
}
console.log(totals)
fs.writeFileSync(root+stage+'.json',JSON.stringify({totals,report},null,'\t'))
