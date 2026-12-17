'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {flagSync}=require('./score-flag-sync')
const root='data/int-results/',read=k=>JSON.parse(fs.readFileSync(root+k+'.json'))
const stage='pen-row-contact',base='score-'+stage+'/'
const stats={pages:0,groups:0,compatible:0,excluded:0,disputed:0}
assert.equal(pages.length,15)
for(const page of pages){
	stats.pages++
	const r=read('integral-'+stage+'/'+page).relations
	const m=read(base+page+'.fill'),model=read(base+page+'.systemBars').model
	const result=read(base+page+'.review').flagSync
	assert.deepEqual(result,flagSync(r,m,model))
	assert(result.conditional&&!result.reconstructed)
	for(const group of result.groups){
		stats.groups++
		if(group.support.length)stats.compatible++
		const rows=group.sides.map(t=>{
			const s=model.sides[t.index]
			assert.deepEqual(s.bars,group.bars)
			const allowed=s.options.flatMap((o,i)=>t.required.every(({id,flag})=>{
				const pick=o.picks[s.ids.indexOf(id)]
				return m.vars[id].choices[pick].flag===flag
			})?[i]:[])
			assert.deepEqual(t.options,allowed)
			return allowed.map(i=>({i,ticks:s.options[i].ticks}))
		})
		const times=[...new Set(rows[0].map(t=>t.ticks))].filter(t=>rows.every(a=>a.some(q=>q.ticks===t)))
		assert.deepEqual(group.support.map(s=>s.ticks).sort(),times.sort())
		for(const {ticks,witnesses} of group.support){
			assert.deepEqual(witnesses,rows.map(a=>a.filter(q=>q.ticks===ticks).map(q=>q.i)))
		}
		for(const t of group.sides)for(const rest of t.rests){
			const s=model.sides[t.index]
			for(const a of rest.alternatives){
				assert(a.local.length)
				const compatible=a.local.filter(i=>times.includes(s.options[i].ticks))
				assert.deepEqual([...new Set(compatible.map(i=>s.options[i].ticks))].sort(),a.common.slice().sort())
				if(!a.common.length)stats.excluded++
			}
		}
	}
	const now=read(base+'coexist/'+page),old=read('score-pen-rest-assembly/coexist/'+page)
	const accepted=now.chains.flatMap(c=>c.readings)
	for(const t of old.chains.flatMap(c=>c.readings)){
		const match=accepted.find(a=>a.result.bars.join()===t.result.bars.join())
		assert(match,page+' lost '+t.result.bars)
		const events=a=>a.result.witnesses[0].parts.map(p=>[p.staff,p.readings[0].events.map(e=>[e.kind,e.ref,e.ticks,e.onset])])
		assert.deepEqual(events(match),events(t))
	}
	for(const chain of now.chains)for(const d of chain.diagnostics.filter(t=>t.rests)){
		assert(chain.pending.includes(d.id)&&!chain.readings.some(t=>t.id===d.id))
		assert(d.trial.id===d.id&&d.rests.every(t=>t.units.includes(t.chosen)&&t.units.length>1))
		stats.disputed++
	}
}
console.log(stats)
