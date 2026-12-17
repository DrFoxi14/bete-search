'use strict'
// Post-evaluation diagnosis. Never use these reference totals in the solver.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {compare}=require('./score-sequence-reference')
const {duration}=require('./score-duration-reference')
const {project}=require('./score-system-bars')
const {dir,source}=require('./score-source')
const read=k=>JSON.parse(fs.readFileSync(dir+k+'.json'))
const groups=read('system-bars-parallel-reference')
const complete=groups.filter(q=>q.common!==null)
const reports=[]
for(const group of complete.filter(q=>!q.common.length)){
	const {page,bars,sides,unit}=group
	assert(pages.includes(page))
	const input=JSON.parse(fs.readFileSync(source+'/'+page+'.json'))
	const m=read(page+'.fill'),{model,links}=read(page+'.systemBars')
	assert.equal(m.unit,unit)
	const r=project(input.relations,links),trace={}
	evalPage(page,source,trace,{useInkPaths:true})
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const check=compare({...input,relations:r},trace,gt,m,model,model,{chords:true})
	const explanations=[]
	for(const side of sides){
		const peers=sides.filter(t=>t!==side)
		const targets=peers[0].totals.filter(t=>peers.every(q=>q.totals.includes(t)))
		const i=model.sides.findIndex(t=>t.staff===side.staff&&t.bars.join()===bars.join())
		const s=model.sides[i]
		for(const match of check[i].matches){
			if(!side.totals.includes(match.ticks))continue
			const ref=s.readings[match.option]
			if(!match.ids.every((group,j)=>group.every(id=>String(duration(gt,id,unit))===ref.events[j].ticks)))continue
			for(const trial of s.readings){
				const total=s.options[trial.option].ticks
				if(!targets.includes(total)||trial.events.length!==ref.events.length)continue
				if(trial.events.some((e,j)=>e.id!==ref.events[j].id))continue
				const diff=trial.events.flatMap((e,j)=>e.pick!==ref.events[j].pick?[j]:[])
				if(diff.length!==1)continue
				const j=diff[0],before=ref.events[j],after=trial.events[j],v=m.vars[before.id]
				const x=v.choices[before.pick],y=v.choices[after.pick]
				if(v.kind!=='stem'||x.count===y.count||x.flag!==y.flag||x.d!==y.d||x.hollow!==y.hollow)continue
				assert.equal(BigInt(total)-BigInt(match.ticks),BigInt(after.ticks)-BigInt(before.ticks))
				const origin=new Map(trace.stems).get(v.ref)
				const beams=match.ids[j].map(id=>gt.byId.get(id).out.filter(k=>gt.byId.get(k).cls==='beam'))
				const visible=r.beams.filter(b=>b.stems.includes(v.ref)).flatMap(b=>new Map(trace.beams).get(b.id)||[])
				explanations.push({staff:s.staff,stem:v.ref,referenceStem:origin,heads:match.ids[j],beams,visible,
					before:{total:match.ticks,count:x.count,ticks:before.ticks},after:{total,count:y.count,ticks:after.ticks}})
			}
		}
	}
	reports.push({page,bars,unit,sides,explanations})
}
console.log(JSON.stringify({groups:groups.length,complete:complete.length,reports}))
fs.writeFileSync(dir+'parallel-beam-audit.json',JSON.stringify(reports))
