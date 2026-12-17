'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const root='data/int-results/',src=root+'integral-pen-row-contact'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
const stats={pages:0,heads:0,unmatched:0,staff:0,ledger:0,covered:0,miss:0,single:0,exact:0,steps:0,comparable:0,admitted:0,unique:0,confirmed:0,forks:0}
const experiments={}
const outside={unmatchedSingles:0,ledgerSingles:0,unverifiedSteps:0,small:0,smallSingle:0}
const legacy={correct:0,wrong:0,absent:0}

for(const page of pages){
	const input=read(src+'/'+page),base=root+'score-pen-row-contact/'+page
	const v=read(base+'.review'),m=read(base+'.fill'),model=v.separated?.model||read(base+'.systemBars').model
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const result=require('./score-position').review(input,im,m,model,v)
	assert.deepEqual(result,v.position)
	assert(result.conditional&&!result.reconstructed)
	const trace={},ev=evalPage(page,src,trace),heads=new Map(trace.heads)
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const positions=new Map()
	function truth(staff,n){
		const s=ev.clefTruth.find(t=>t.staff===staff&&t.strict&&n.out.includes(t.gt))
		if(!s)return null
		const cells=gt.byId.get(s.gt).out.map(i=>gt.byId.get(i))
		const rows=cells.filter(t=>t.cls==='staffLine').sort((a,b)=>a.top-b.top)
		const spaces=cells.filter(t=>t.cls==='staffSpace').sort((a,b)=>a.top-b.top)
		assert.equal(spaces.length,rows.length+1)
		const line=rows.findIndex(t=>n.out.includes(t.id)),space=spaces.findIndex(t=>n.out.includes(t.id))
		if(line!==-1)return 2*line
		if(space!==-1)return 2*space-1
		return undefined
	}
	stats.pages++
	for(const h of result.heads){
		stats.heads++
		const n=gt.byId.get(heads.get(h.head))
		assert(h.unassigned)
		if(!n){
			stats.unmatched++
			if(h.indices.length===1)outside.unmatchedSingles++
			continue
		}
		const step=truth(h.staff,n)
		if(step===null){stats.staff++;continue}
		if(step===undefined){
			stats.ledger++
			if(h.indices.length===1)outside.ledgerSingles++
			continue
		}
		if(n.cls.endsWith('Small'))outside.small++
		positions.set(h.head,step)
		for(const p of h.support){
			const k=p.kind+(p.through?.length?'-through':'')+(p.split?'-split':'')
			const t=experiments[k]??={right:0,wrong:0}
			t[step===p.row*2+Number(p.kind==='space')?'right':'wrong']++
		}
		if(h.indices.includes(step))stats.covered++
		else{
			stats.miss++
			console.log('miss',page,h.head,n.id,h.indices,step)
		}
		if(h.indices.length===1){
			stats.single++
			if(n.cls.endsWith('Small'))outside.smallSingle++
			const head=input.relations.heads.find(t=>t.id===h.head)
			if(!Number.isFinite(head.pos))legacy.absent++
			else if(4+head.pos*2===step)legacy.correct++
			else legacy.wrong++
			if(h.indices[0]===step)stats.exact++
		}
	}
	for(const t of result.steps){
		stats.steps++
		const [a,b]=t.heads.map(id=>positions.get(id))
		if(a===undefined||b===undefined){
			if(t.deltas.length===1)outside.unverifiedSteps++
			continue
		}
		stats.comparable++
		if(t.deltas.includes(a-b))stats.admitted++
		if(t.deltas.length===1){
			stats.unique++
			if(t.deltas[0]===a-b)stats.confirmed++
		}
	}
	for(const q of result.forks){
		const projected=require('./score-row-forks').project(input,v.rowForks.proposals[q.proposal])
		const ids={}
		evalPage(page,root+'integral-row-forks',ids)
		const indices=projected.relations.heads.slice(-2).map(h=>truth(h.staff,gt.byId.get(new Map(ids.heads).get(h.id))))
		assert.deepEqual(q.indices,indices)
		assert.equal(q.delta,indices[0]-indices[1])
		for(const choice of q.spellings){
			const value=s=>Number(s.slice(1))*7+'CDEFGAB'.indexOf(s[0])
			assert.equal(value(choice.names[1])-value(choice.names[0]),q.delta)
		}
		stats.forks++
	}
}
console.log(stats,experiments,outside,legacy)
assert.deepEqual(stats,{pages:15,heads:985,unmatched:24,staff:0,ledger:2,covered:959,miss:0,single:207,exact:207,steps:202,
	comparable:200,admitted:200,unique:14,confirmed:14,forks:1})
assert.deepEqual(outside,{unmatchedSingles:6,ledgerSingles:0,unverifiedSteps:0,small:1,smallSingle:0})
