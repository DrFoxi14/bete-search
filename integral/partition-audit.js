'use strict'
const assert=require('assert/strict')
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(p+'.json','utf8'))
const sum={groups:0,before:0,after:0,splits:0,individualLinks:0,primaryCorrections:0}
const totals=[{},{}],report=[]
for(const page of pages){
	const [old,next]=['integral-incidence','integral-partition'].map((name,i)=>{
		const dir=root+name,trace={},e=evalPage(page,dir,trace)
		const metrics={heads:e.heads.tpMain,stems:e.stems.found,beams:e.beams.found,hs:e.headStem.recalled,sb:e.stemBeam.recalled,
			fpHeads:e.heads.fp.length,fpStems:e.stems.fp.length,fpBeams:e.beams.fp.length,wrongHS:e.headStem.wrong,
			wrongSB:e.stemBeam.wrong,wrongCounts:e.stemBeam.beamCount.wrong,ambiguous:e.stemBeam.beamCount.ambiguousWithTruth}
		for(const [k,v] of Object.entries(metrics))totals[i][k]=(totals[i][k]||0)+v
		return {...read(dir+'/'+page),trace,e}
	})
	const changes=read(root+'integral-partition/'+page+'.changes')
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
	for(const key of ['staves','beamGroups'])assert.deepEqual(next.relations[key],old.relations[key])
	for(const k of ['L4','staves','bars','flags','dots','ledgers','clefTruth','stems'])assert.deepEqual(next.e[k],old.e[k],page+' '+k)
	for(const k of ['beams','stemBeam'])assert.deepEqual([...next.e[k].foundIds].sort(),[...old.e[k].foundIds].sort())
	const retired=changes.filter(c=>c.pocket).map(c=>c.pocket.head.id)
	for(const id of retired)assert(old.e.heads.fp.some(f=>f.id===id&&f.src==='beam'))
	assert.deepEqual(next.relations.heads,old.relations.heads.filter(h=>!retired.includes(h.id)))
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
		if(c.pocket)continue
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
	report.push({page,improved,changes})
}
console.log({sum,totals})
fs.writeFileSync(root+'partition.json',JSON.stringify({sum,totals,report},null,'\t'))
