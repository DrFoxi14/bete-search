'use strict'
// Reference-only analysis. Would duplicating the current contacts preserve incidence?
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const dir='data/int-results/integral-beam-'+(process.argv.includes('--beam-shared-span')?'shared-span':process.argv.includes('--beam-rungs')?'rungs':'terminal-mass')
const report=[]
function compare(expected,actual){
	const rest=expected.slice(),extra=[]
	for(const id of actual){
		const index=rest.indexOf(id)
		if(index<0)extra.push(id??null)
		else rest.splice(index,1)
	}
	return {missing:rest,extra,exact:!rest.length&&!extra.length}
}
for(const page of pages){
	const trace={}
	evalPage(page,dir,trace)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const r=require('../'+dir+'/'+page+'.json').relations
	const heads=new Map(trace.heads),stems=new Map(trace.stems)
	for(const [id,refs] of trace.beams){
		if(refs.length<2)continue
		const links=r.links.beamStem.filter(a=>a.beamId===id).map(a=>a.stemId)
		const pairs=r.links.headStem.filter(a=>links.includes(a.stemId))
		const actual=pairs.map(a=>[heads.get(a.headId),stems.get(a.stemId)].join('/'))
		const checks=refs.map(ref=>{
			const notes=byId.get(ref).in.filter(i=>byId.get(i).cls.startsWith('notehead'))
			const expected=notes.flatMap(h=>byId.get(h).out.filter(i=>byId.get(i).cls==='stem').map(s=>[h,s]))
			return {ref,stems:compare([...new Set(expected.map(a=>a[1]))],links.map(i=>stems.get(i))),
				pairs:compare(expected.map(a=>a.join('/')),actual),withoutStem:notes.filter(i=>!expected.some(a=>a[0]===i))}
		})
		const result=checks.every(c=>c.stems.exact)?checks.every(c=>c.pairs.exact&&!c.withoutStem.length)?'exact':'heads':'stems'
		report.push({page,id,checks,result})
	}
}
console.log(JSON.stringify(report,null,2))
