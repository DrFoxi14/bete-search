'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {review}=require('./white-band')
const root='data/int-results/',src=root+'integral-chord-contacts'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
const stats={pages:0,components:0,shared:0,reduced:0,pinned:0,steps:0,verified:0,unique:0,previous:0,added:0,unknown:0,unknownSingle:0,oldMissing:0}
for(const page of pages){
	const input=read(src+'/'+page),prior=read(root+'score-pen-row-contact/'+page+'.review').contactPosition
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),ink=im.v.slice()
	const paper=require('./paper-row').review(input,im,prior)
	const core=require('./core-row').review(input,im,prior,paper)
	const space=require('./space-cut').review(input,im,prior,paper,core)
	const args=[prior,paper,core,space],saved=JSON.stringify([input,args])
	const result=review(input,im,...args)
	assert.equal(saved,JSON.stringify([input,args]))
	assert.deepEqual(ink,im.v)
	assert(result.conditional&&!result.reconstructed)
	assert(!result.conflicts.length)
	const trace={},ev=evalPage(page,src,trace),mapping=new Map(trace.heads)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const positions=new Map()
	for(const h of input.relations.heads){
		const n=byId.get(mapping.get(h.id))
		const st=ev.clefTruth.find(s=>s.staff===h.staff&&s.strict&&n?.out.includes(s.gt))
		if(!st)continue
		const cells=byId.get(st.gt).out.map(i=>byId.get(i))
		const index=cls=>cells.filter(p=>p.cls===cls).sort((a,b)=>a.top-b.top).findIndex(p=>n.out.includes(p.id))
		const row=index('staffLine'),spaceIndex=index('staffSpace')
		if(row===-1&&spaceIndex===-1)continue
		const actual=row!==-1?2*row:2*spaceIndex-1
		positions.set(h.id,actual)
	}
	const base=root+'score-pen-row-contact/'+page
	const savedReview=read(base+'.review')
	const steps=require('./score-staff-steps').review(input.relations,prior,[paper,core,space,result],
		read(base+'.fill'),savedReview.separated?.model||read(base+'.systemBars').model)
	const initial=new Map(prior.heads.map(t=>[t.head,t.indices]))
	for(const layer of [paper,core,space,result])for(const p of layer.proposals)initial.set(p.head,[p.index])
	for(const c of steps.components){
		stats.components++
		assert(!c.conflict)
		if(result.chordOrder.groups.filter(g=>g.heads.some(id=>c.heads.includes(id))).length>1)stats.shared++
		for(const [i,id] of c.heads.entries()){
			if(!positions.has(id))continue
			assert(c.values[i].includes(positions.get(id)))
			if(c.values[i].length<initial.get(id).length){
				stats.reduced++
				if(c.values[i].length===1)stats.pinned++
			}
		}
	}
	assert(steps.conditional&&!steps.reconstructed)
	for(const t of savedReview.position.steps){
		if(t.deltas.length!==1||!t.heads.every(id=>positions.has(id)))continue
		if(!steps.steps.some(s=>s.staff===t.staff&&s.heads.every((id,i)=>id===t.heads[i])))stats.oldMissing++
	}
	for(const step of steps.steps){
		stats.steps++
		const [a,b]=step.heads
		if(!positions.has(a)||!positions.has(b)){stats.unknown++;if(step.deltas.length===1)stats.unknownSingle++;continue}
		const delta=positions.get(b)-positions.get(a)
		assert(step.deltas.includes(delta),page+'/'+a+'/'+b)
		stats.verified++
		const old=savedReview.position.steps.find(t=>t.staff===step.staff&&t.heads[0]===a&&t.heads[1]===b)
		if(old?.deltas.length===1){
			assert.deepEqual(step.deltas,old.deltas.map(x=>x===0?0:-x))
			stats.previous++
		}
		if(step.deltas.length===1){
			stats.unique++
			if(old?.deltas.length!==1)stats.added++
		}
	}
	stats.pages++
}
assert.equal(stats.pages,pages.length)
console.log(stats)
