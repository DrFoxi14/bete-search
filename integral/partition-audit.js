'use strict'
const assert=require('assert/strict')
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const circuit=process.argv.includes('--circuit')
const rejoin=process.argv.includes('--rejoin')
const loop=process.argv.includes('--staff-loop')
const stage=loop?'staff-loop':rejoin?'rejoin':circuit?'circuit':'partition'
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(p+'.json','utf8'))
const sum={groups:0,before:0,after:0,splits:0,individualLinks:0,primaryCorrections:0}
const totals=[{},{}],report=[]
for(const page of pages){
	const [old,next]=[loop?'integral-rejoin':rejoin?'integral-circuit':circuit?'integral-shaft':'integral-incidence','integral-'+stage].map((name,i)=>{
		const dir=root+name,trace={},e=evalPage(page,dir,trace)
		const metrics={heads:e.heads.tpMain,stems:e.stems.found,beams:e.beams.found,hs:e.headStem.recalled,sb:e.stemBeam.recalled,
			fpHeads:e.heads.fp.length,fpStems:e.stems.fp.length,fpBeams:e.beams.fp.length,wrongHS:e.headStem.wrong,
			wrongSB:e.stemBeam.wrong,wrongCounts:e.stemBeam.beamCount.wrong,ambiguous:e.stemBeam.beamCount.ambiguousWithTruth}
		for(const [k,v] of Object.entries(metrics))totals[i][k]=(totals[i][k]||0)+v
		return {...read(dir+'/'+page),trace,e}
	})
	const changes=read(root+'integral-'+stage+'/'+page+'.changes')
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const targets=nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.some(i=>byId.get(i).cls==='beam')).map(n=>({head:n.id}))
	const components=connected(byId,targets)
	const improved=[]
	for(const c of components){
		const before=status(c,old.relations,old).complete,after=status(c,next.relations,next).complete
		sum.groups++
		if(before)sum.before++
		if(after)sum.after++
		assert(!before||after,page+' lost component '+c.heads)
		if(!before&&after)improved.push(c.heads)
	}
	for(const key of ['brain','res'])assert.deepEqual(next[key],old[key])
	for(const key of rejoin?['staves']:['staves','beamGroups'])assert.deepEqual(next.relations[key],old.relations[key])
	for(const k of ['L4','staves','bars','flags','dots','ledgers','clefTruth','stems'])assert.deepEqual(next.e[k],old.e[k],page+' '+k)
	for(const k of rejoin?['beams']:['beams','stemBeam'])assert.deepEqual([...next.e[k].foundIds].sort(),[...old.e[k].foundIds].sort())
	const retired=changes.filter(c=>c.pocket).map(c=>c.pocket.head.id)
	for(const id of retired)assert(old.e.heads.fp.some(f=>f.id===id&&f.src===(loop?'stem':'beam')))
	const reset=new Set(changes.flatMap(c=>c.previous?.heads.map(h=>h.id)||[]))
	assert.deepEqual(next.relations.heads,old.relations.heads.filter(h=>!retired.includes(h.id)).map(h=>reset.has(h.id)?{...h,duration:null}:h))
	assert.deepEqual(next.relations.signals,old.relations.signals.filter(t=>!t.heads?.some(i=>retired.includes(i))))
	assert.deepEqual(next.trace.heads,old.trace.heads)
	assert.deepEqual(next.e.heads.fp,old.e.heads.fp.filter(h=>!retired.includes(h.id)))
	assert.deepEqual(next.e.headStem.foundIds,old.e.headStem.foundIds)
	for(const k of ['wrong','unverifiable'])assert(next.e.headStem[k]<=old.e.headStem[k])
	assert.deepEqual(next.e.beams.fp,old.e.beams.fp)
	for(const k of ['wrong','unverifiable'])assert(next.e.stemBeam[k]<=old.e.stemBeam[k])
	assert(next.e.stemBeam.beamCount.wrong<=old.e.stemBeam.beamCount.wrong)
	const stems=new Map(next.trace.stems),beams=new Map(next.trace.beams)
	const truth=i=>nodes.filter(n=>n.cls.startsWith('notehead')&&n.out.includes(stems.get(i))).flatMap(n=>n.out.filter(j=>byId.get(j).cls==='beam'))
	for(const c of changes){
		if(rejoin){
			for(const prior of c.previous.stems){
				const s=next.relations.stems.find(t=>t.id===prior.id)
				assert.deepEqual(prior,old.relations.stems.find(t=>t.id===s.id))
				assert.equal(s.beamCount,s.beams.length)
				assert.equal(s.beamCount,new Set(truth(s.id)).size)
				assert(s.alternatives.some(a=>a.beamCount===prior.beamCount))
				sum.individualLinks+=s.beams.length-prior.beams.length
			}
			const group=components.find(g=>g.stems.includes(stems.get(c.stem)))
			assert(group&&status(group,next.relations,next).complete&&!status(group,old.relations,old).complete)
			continue
		}
		if(c.pocket){
			if(loop){
				const {stem,head,anchor}=c.pocket
				const s=next.relations.stems.find(t=>t.id===stem)
				assert.deepEqual(s.heads,[anchor])
				assert(!next.relations.links.headStem.some(t=>t.headId===head.id))
				for(const key of ['unexplained','residual','disagree'])assert(!next.relations[key].some(t=>t.touches?.heads?.includes(head.id)))
				assert(improved.some(ids=>ids.includes(new Map(next.trace.heads).get(anchor))))
			}
			continue
		}
		if(c.parts){
			sum.splits++
			const children=c.children.map(i=>next.relations.beams.find(b=>b.id===i))
			const parent=old.relations.beams.find(b=>b.id===c.parent)
			assert.deepEqual(children.flatMap(b=>b.lineIds),parent.lineIds)
			assert.deepEqual(c.children.flatMap(i=>beams.get(i)).sort(),[...new Map(old.trace.beams).get(c.parent)].sort())
			for(const b of children){
				assert.equal(beams.get(b.id).length,1)
				const [id]=beams.get(b.id)
				const expected=byId.get(id).in.flatMap(i=>byId.get(i).out.filter(j=>byId.get(j).cls==='stem'))
				assert.deepEqual(b.stems.map(i=>stems.get(i)).sort(),[...new Set(expected)].sort())
				assert.deepEqual(next.relations.links.beamStem.filter(t=>t.beamId===b.id).map(t=>t.stemId).sort(),[...b.stems].sort())
				for(const i of b.stems)assert(next.relations.stems.find(s=>s.id===i).beams.includes(b.id))
				sum.individualLinks+=b.stems.length
			}
		}else for(const i of c.stems){
			const s=next.relations.stems.find(t=>t.id===i),ids=[...new Set(truth(i))]
			assert.deepEqual(s.beams.flatMap(j=>beams.get(j)).sort(),ids.sort())
			assert.equal(s.beamCount,ids.length)
			assert(s.alternatives.some(a=>a.beamCount===old.relations.stems.find(t=>t.id===i).beamCount))
			sum.primaryCorrections++
		}
	}
	if(rejoin){
		assert.deepEqual(next.trace.beams,old.trace.beams)
		assert.deepEqual(next.trace.stems,old.trace.stems)
		const expected=changes.flatMap(c=>[{beam:c.beam,stems:[c.stem]},...c.extensions].flatMap(t=>
				t.stems.map(i=>stems.get(i)+':'+beams.get(t.beam)[0])))
		assert.deepEqual([...next.e.stemBeam.foundIds].sort(),[...old.e.stemBeam.foundIds,...expected].sort())
		assert.equal(next.e.stemBeam.recalled,old.e.stemBeam.recalled+expected.length)
	}
	if(circuit||rejoin||loop)assert.equal(improved.length,changes.length)
	const support=[]
	// Report raw sample membership separately from the evaluator's segment match.
	if(circuit||rejoin)for(const c of changes)for(const id of c.children||c.extensions.map(t=>t.beam)){
		const [truth]=beams.get(id),n=byId.get(truth)
		const line=next.relations.beams.find(b=>b.id===id).lineId
		const pts=next.res.lines.find(v=>v.id===line).points
		const inside=pts.filter(([x,y])=>{
			const i=Math.round(x)-n.left,j=Math.round(y)-n.top
			return i>=0&&i<n.w&&j>=0&&j<n.h&&n.mask[j*n.w+i]
		}).length
		assert(inside>0)
		support.push({id,line,truth,inside,samples:pts.length})
	}
	report.push({page,improved,changes,...(circuit||rejoin?{support}:{})})
}
console.log({sum,totals})
fs.writeFileSync(root+stage+'.json',JSON.stringify({sum,totals,report},null,'\t'))
