'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {compare}=require('./score-sequence-reference')
const {duration}=require('./score-duration-reference')
const {ownership}=require('./score-staff-ownership')
const base='data/int-results/',stage='pen-ledger-branch'
const dir=base+'score-'+stage+'/',graphs=base+'integral-'+stage
const read=p=>JSON.parse(fs.readFileSync(p+'.json'))
const counts={conflicts:0,intervals:0,blocked:0,events:0,verifiedEvents:0,verifiedLines:0,equalTime:0}
assert.equal(pages.length,15)
for(const page of pages){
	const input=read(graphs+'/'+page),m=read(dir+page+'.fill'),v=read(dir+page+'.systemBars').model
	const result=ownership(input.relations,m,v)
	assert.deepEqual(result,read(dir+page+'.review').staffOwnership)
	assert(result.conditional&&!result.reconstructed)
	counts.conflicts+=result.conflicts.length
	const trace={},e=evalPage(page,graphs,trace,{useInkPaths:true})
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	let inspect
	compare(input,trace,gt,m,{sides:[]},{sides:[]},{chords:true,inspect:q=>{inspect=q}})
	for(const q of result.intervals){
		counts.intervals++
		const s=v.sides[q.index]
		assert.deepEqual(q.bars,s.bars)
		assert(q.ids.every(id=>!s.ids.includes(id)))
		if(q.reasons.length){
			assert(!q.readings)
			counts.blocked++
			continue
		}
		const verified=new Set()
		let match=false
		counts.events+=q.ids.length
		for(const [k,t] of q.readings.entries()){
			let total=0n,ok=true
			const picks=q.line.options[k].picks
			assert.deepEqual(t.events.map(x=>x.id),q.ids)
			for(const row of m.rows.filter(a=>a.kind==='incidence'&&a.terms.some(z=>q.line.ids.includes(z.id)))){
				assert.equal(row.terms.reduce((n,z)=>n+BigInt(z.values[picks[q.line.ids.indexOf(z.id)]]),0n),BigInt(row.target))
			}
			for(const event of t.events){
				assert.equal(event.onset,String(total))
				assert.equal(event.pick,picks[q.line.ids.indexOf(event.id)])
				assert.equal(event.ticks,m.vars[event.id].choices[event.pick].ticks)
				total+=BigInt(event.ticks)
				if(inspect.fits(event)&&inspect.groupFor(event).every(n=>e.clefTruth.some(a=>a.strict&&a.staff===s.staff&&n.out.includes(a.gt))&&
					String(duration(gt,n.id,m.unit))===event.ticks))verified.add(event.id)
				else ok=false
			}
			assert.deepEqual(t.differences,s.options.map(o=>String(BigInt(o.ticks)-total)))
			if(ok)match=true
		}
		counts.verifiedEvents+=verified.size
		if(match)counts.verifiedLines++
		if(q.readings.some(t=>t.differences.includes('0')))counts.equalTime++
		console.log(page,q.staff,q.bars,verified.size,q.ids.length)
	}
}
console.log(counts)
