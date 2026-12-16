'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {compare}=require('./score-sequence-reference')
const {duration}=require('./score-duration-reference')
const {dir,source}=require('./score-source')
const reports=[]
assert.equal(pages.length,15)
for(const page of pages){
	const read=k=>JSON.parse(fs.readFileSync(dir+page+'.'+k+'.json'))
	const m=read('fill'),v=read('voices'),o=read('ordered'),data=read('partial')
	const prior=JSON.parse(fs.readFileSync(dir+'coexist/'+page+'.json'))
	const d=JSON.parse(fs.readFileSync(source+'/'+page+'.json')),trace={}
	evalPage(page,source,trace,{useInkPaths:true})
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const checks=compare(d,trace,gt,m,v,o,{chords:true})
	assert(data.conditional&&!data.reconstructed)
	assert.deepEqual(data.results.map(t=>t.id),prior.chains.flatMap(t=>t.pending))
	for(const t of data.results){
		const c=prior.chains.find(c=>c.pending.includes(t.id))
		for(const sol of t.solutions){
			const picks=new Map(),w=c.witnesses[sol.base]
			for(const [k,id] of c.ids.entries()){
				const interval=w.intervals[k]
				if(id===t.id)assert.equal(sol.ticks,interval.ticks)
				if(c.readings.some(q=>q.id===id))assert.deepEqual(sol.options[k],interval.options)
				for(const [j,i] of v.systems[id].sides.entries()){
					const side=v.sides[i],opt=side.options[sol.options[k][j]]
					assert.equal(opt.ticks,interval.ticks)
					if(id===t.id){
						assert(sol.support[j].includes(sol.options[k][j]))
						assert.equal(opt.voices.length,1)
						assert.deepEqual([...opt.voices[0]].sort(),[...side.events].sort())
					}
					for(const [n,x] of side.ids.entries()){
						if(picks.has(x))assert.equal(picks.get(x),opt.picks[n])
						picks.set(x,opt.picks[n])
					}
				}
			}
		}
		for(const [scenario,parts] of [['open',t.parts],['repeated',t.repeated?.parts||[]]]){
			for(const p of parts.filter(p=>p.unique)){
				const [r]=p.readings,match=checks[p.index].matches.find(q=>q.option===r.option)
				if(match){
					let time=0n
					for(const [j,e] of r.events.entries()){
						assert.equal(BigInt(e.onset),time)
						for(const ref of match.ids[j])assert.equal(BigInt(e.ticks),duration(gt,ref,data.unit))
						time+=BigInt(e.ticks)
					}
					assert.equal(String(time),match.ticks)
				}
				reports.push({page,bars:t.bars,scenario,staff:p.staff,allLevels:p.allLevels,events:r.events.length,matched:!!match})
			}
		}
	}
}
console.log(reports)
fs.writeFileSync(dir+'partial-audit.json',JSON.stringify(reports))
