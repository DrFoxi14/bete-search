'use strict'
// Evaluation only. Keep all overlapping annotations and centres outside masks.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const dir='data/int-results/integral-pen-detached-conflict'
const counts=new Map(),reports=[]
for(const page of pages){
	const {nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const {relations:r}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
	const result=evalPage(page,dir)
	const falseStems=new Set(result.stems.fp.map(t=>t.id))
	const unmatched=new Set(result.heads.fn.map(t=>t.id))
	const at=p=>nodes.filter(n=>!n.cls.startsWith('staff')&&maskAt(n,Math.round(p[0]),Math.round(p[1])))
	const events=[]
	for(const {id} of result.heads.fp){
		const h=r.heads.find(q=>q.id===id)
		const owners=at([h.x,h.y])
		const category=[...new Set(owners.map(n=>n.cls))].sort().join('+')||'outside'
		const stems=h.stems.map(i=>{
			const s=r.stems.find(t=>t.id===i)
			const ink=s.headPoint&&s.freePoint?at(s.headPoint).filter(n=>at(s.freePoint).includes(n)):[]
			return {id:i,falseStem:falseStems.has(i),beams:s.beams,common:ink.map(n=>({id:n.id,cls:n.cls,missed:unmatched.has(n.id)}))}
		})
		const row=counts.get(category)||{centres:0,pair:0,sameMask:0,missedAtStem:0}
		row.centres++
		if(stems.some(s=>s.falseStem))row.pair++
		if(stems.some(s=>s.falseStem&&s.common.some(t=>owners.some(n=>t.id===n.id))))row.sameMask++
		if(stems.some(s=>s.falseStem&&s.common.some(t=>t.missed)))row.missedAtStem++
		counts.set(category,row)
		events.push({id,category,owners:owners.map(n=>n.id),stems})
	}
	assert.equal(new Set(events.map(t=>t.id)).size,result.heads.fp.length)
	reports.push({page,events})
}
assert.equal(reports.length,15)
const rows=Object.fromEntries([...counts.entries()].sort((a,b)=>b[1].centres-a[1].centres))
console.table(rows)
console.log(Object.fromEntries(Object.keys(Object.values(rows)[0]).map(k=>[k,Object.values(rows).reduce((n,t)=>n+t[k],0)])))
fs.writeFileSync('data/int-results/page-confusions.json',JSON.stringify({rows,reports}))
