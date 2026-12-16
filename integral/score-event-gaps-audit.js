'use strict'
// Evaluation only. A compatible event in isolation need not be compatible
// with all the others, or exhaust the symbols inside the reference bars.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {source,dir}=require('./score-source')
const {project}=require('./score-system-bars')
const {compare}=require('./score-sequence-reference')
const {duration}=require('./score-duration-reference')
const read=k=>JSON.parse(fs.readFileSync(dir+k+'.json'))
const audit=read('flag-trial-local-audit'),reports=[]
assert.equal(pages.length,15)
for(const page of pages){
	const input=JSON.parse(fs.readFileSync(source+'/'+page+'.json'))
	const m=read(page+'.fill'),ext=read(page+'.systemBars'),v=ext.flagTrial?.model||ext.model
	const r=project(input.relations,ext.links),trace={}
	evalPage(page,source,trace,{useInkPaths:true})
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	let inspect
	const checks=compare({...input,relations:r},trace,gt,m,v,v,{chords:true,inspect:q=>{inspect=q}})
	const stems=new Map(trace.stems)
	for(const [i,s] of v.sides.entries()){
		const report=audit.reports.find(t=>t.page===page&&s.staff===t.staff&&s.bars.join()===t.bars.join())
		assert(report)
		if(report.local.hit)continue
		const gaps=[]
		for(const [j,id] of s.events.entries()){
			const t=m.vars[id],events=s.readings.map(q=>q.events[j])
			assert(events.every(e=>e.id===id))
			const fits=e=>inspect.fits(e)&&inspect.groupFor(e).every(n=>String(duration(gt,n.id,m.unit))===e.ticks)
			if(events.some(fits))continue
			const picks=[...new Set(events.map(e=>e.pick))]
			const marks=picks.map(pick=>inspect.groupFor({id,pick}).map(n=>n&&({
				ref:n.id,kind:n.cls,links:n.out.map(k=>[k,gt.byId.get(k).cls])
			})))
			gaps.push({kind:t.kind,ref:t.ref,stem:t.kind==='stem'?stems.get(t.ref):undefined,marks,choices:picks.map(k=>t.choices[k])})
		}
		reports.push({page,staff:s.staff,bars:s.bars,gaps,matches:checks[i].matches.length})
	}
}
const counts={failed:reports.length,withEventGap:reports.filter(t=>t.gaps.length).length,events:reports.flatMap(t=>t.gaps).length}
assert.equal(counts.failed,audit.reports.filter(t=>!t.local.hit).length)
console.log(counts)
fs.writeFileSync(dir+'event-gaps-audit.json',JSON.stringify({counts,reports}))
