'use strict'
// Reference-only analysis. Would duplicating the current contacts preserve incidence?
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const dir='data/int-results/integral-'+require('./beam-stages').select('beam-terminal-mass').name
const {connected}=require('./group-audit')
const report=[]
function coverage(m,points){
	return points.filter(([x,y])=>{
		const u=Math.round(x)-m.left,v=Math.round(y)-m.top
		return u>=0&&u<m.w&&v>=0&&v<m.h&&m.mask[u+m.w*v]
	}).length
}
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
	const e=evalPage(page,dir,trace)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const {relations:r,res}=require('../'+dir+'/'+page+'.json')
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
		const targets=checks.flatMap(({ref})=>byId.get(ref).in.filter(i=>byId.get(i).cls.startsWith('notehead')).map(head=>({head})))
		const lines=r.beams.find(b=>b.id===id).lineIds.map(i=>res.lines.find(l=>l.id===i))
		const components=connected(byId,targets).map(g=>{
			const additional=g.beams.filter(j=>!refs.includes(j)).map(ref=>{
				const contacts=g.sb.filter(a=>a[1]===ref).map(a=>a[0])
				const missing=contacts.filter(s=>!e.stemBeam.foundIds.includes(s+':'+ref))
				const samples=lines.map(l=>({line:l.id,hits:coverage(byId.get(ref),l.points),total:l.points.length}))
				return {ref,contacts,missing,covered:e.beams.foundIds.includes(ref),samples}
			})
			const counts=g.stems.map(stem=>({stem,expected:g.sb.filter(a=>a[0]===stem).length,
				actual:r.stems.filter(s=>stems.get(s.id)===stem).map(s=>s.beamCount)}))
			return {beams:g.beams,additional,counts}
		})
		report.push({page,id,checks,result,components})
	}
}
console.log(JSON.stringify(report,null,2))
