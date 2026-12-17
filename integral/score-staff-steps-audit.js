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
const chords={direction:0,blocks:0,partial:0,comparisons:0,positions:0,owned:0,unique:0,unverifiedUnique:0,translations:0,checked:0,constant:0,excluded:0,ambiguous:0}
const stats={linked:0,linkedUnique:0,linkedDirection:0,direction:0,outer:0,pages:0,components:0,shared:0,reduced:0,pinned:0,steps:0,verified:0,unique:0,previous:0,added:0,unknown:0,unknownSingle:0,oldMissing:0}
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
	const outer=require('./outer-row').review(input,im,prior,[paper,core,space,result])
	for(const p of outer.proposals){
		assert.equal(positions.get(p.head),p.index)
		const h=input.relations.heads.find(h=>h.id===p.head)
		const copy={...im,v:im.v.slice()}
		copy.v[Math.round(h.x)+im.width*Math.round(h.y)]=0
		assert(!require('./outer-row').review(input,copy,prior,[paper,core,space,result]).proposals.some(t=>t.head===p.head))
		stats.outer++
	}
	const fill=read(base+'.fill'),stems=new Map(trace.stems)
	const steps=require('./score-staff-steps').review(input.relations,prior,[paper,core,space,result,outer],
		fill,savedReview.separated?.model||read(base+'.systemBars').model)
	const initial=new Map(prior.heads.map(t=>[t.head,t.indices]))
	for(const layer of [paper,core,space,result,outer])for(const p of layer.proposals)initial.set(p.head,[p.index])
	for(const c of steps.components){
		stats.components++
		assert(!c.conflict)
		if(outer.chordOrder.groups.filter(g=>g.heads.some(id=>c.heads.includes(id))).length>1)stats.shared++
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
		if(step.deltas.every(d=>Math.sign(d)===Math.sign(delta)))stats.direction++
		if(step.heads.every((id,i)=>{
			const h=byId.get(mapping.get(id)),s=byId.get(stems.get(fill.vars[step.events[i]].ref))
			return h&&s&&h.out.includes(s.id)&&s.in.includes(h.id)
		})){
			stats.linked++
			if(step.deltas.length===1)stats.linkedUnique++
			if(step.deltas.every(d=>Math.sign(d)===Math.sign(delta)))stats.linkedDirection++
		}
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
	for(const block of steps.chords){
		chords.blocks++
		if(block.partial)chords.partial++
		const owned=(id,i)=>{
			const h=byId.get(mapping.get(id)),s=byId.get(stems.get(block.stems[i]))
			return !!(s&&h&&h.out.includes(s.id)&&s.in.includes(h.id))
		}
		for(const {heads,deltas} of block.comparisons){
			chords.comparisons++
			const [a,b]=heads
			const comparable=heads.every(id=>positions.has(id))
			if(comparable){
				chords.positions++
				assert(deltas.includes(positions.get(b)-positions.get(a)),page+'/'+a+'/'+b)
			}
			if(comparable&&heads.every(owned)){
				if(deltas.every(d=>Math.sign(d)===Math.sign(positions.get(b)-positions.get(a))))chords.direction++
				chords.owned++
				if(deltas.length===1)chords.unique++
			}else if(deltas.length===1)chords.unverifiedUnique++
		}
		if(!block.translation)continue
		chords.translations++
		const {ordered,shifts,canDiffer,conflict}=block.translation
		assert(!conflict&&!block.partial)
		if(!ordered.every((xs,i)=>xs.every(id=>positions.has(id)&&owned(id,i))))continue
		chords.checked++
		const ds=ordered[0].map((id,i)=>positions.get(ordered[1][i])-positions.get(id))
		if(ds.every(d=>d===ds[0]))assert(shifts.includes(ds[0]))
		else assert(canDiffer)
		if(!canDiffer)chords.constant++
		else if(!shifts.length)chords.excluded++
		else chords.ambiguous++
	}
	stats.pages++
}
assert.equal(stats.pages,pages.length)
console.log(stats,chords)
