'use strict'
// Evaluation only. Source classes and links are never inputs to page processing.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const root='data/int-results/',src=root+'integral-staff-bridge'
const records=[]
for(const page of pages){
	const {relations:r}=JSON.parse(fs.readFileSync(src+'/'+page+'.json'))
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const trace={},e=evalPage(page,src,trace,{useInkPaths:false})
	const heads=new Map(trace.heads),stems=new Map(trace.stems)
	const found=new Set(heads.values())
	const unmatched=e.heads.fp.map(f=>{
		const h=r.heads.find(h=>h.id===f.id)
		const links=r.stems.filter(s=>s.heads.includes(h.id)||h.stems.includes(s.id))
		const shared=links.some(s=>s.heads.some(i=>heads.has(i)))
		const matched=links.some(s=>stems.has(s.id))
		const context=shared?'shared':matched?'matched':links.length?'unmatched':'stemless'
		return {id:h.id,staff:h.staff,source:f.src,reference:f.gt,context,
			stems:links.map(s=>({id:s.id,reference:stems.get(s.id)??null,heads:s.heads,beams:s.beams}))}
	})
	const missing=gt.nodes.filter(n=>/^notehead(Full|Half|Whole)$/.test(n.cls)&&!found.has(n.id)).map(n=>{
		const refs=n.out.filter(i=>gt.byId.get(i).cls==='stem')
		const linked=r.stems.filter(s=>refs.includes(stems.get(s.id)))
		const context=!refs.length?'stemless':!linked.length?'unmatched':linked.some(s=>s.heads.some(i=>heads.has(i)))?'shared':
			linked.some(s=>s.heads.length)?'unmatchedHeads':'empty'
		return {reference:n.id,kind:n.cls,context,stems:linked.map(s=>s.id)}
	})
	assert.equal(missing.length,e.heads.gtMain-e.heads.tpMain)
	assert.equal(unmatched.length+heads.size,r.heads.length)
	records.push({page,main:e.heads.gtMain,matched:e.heads.tpMain,unmatched,missing})
}
const count=(rows,key)=>rows.reduce((a,t)=>{a[t[key]]=(a[t[key]]||0)+1;return a},{})
const fp=records.flatMap(t=>t.unmatched),fn=records.flatMap(t=>t.missing)
assert.equal(records.length,15)
assert.equal(fp.length,157)
assert.equal(fn.length,96)
const stats={falseHeads:count(fp,'context'),missing:count(fn,'context'),sources:count(fp,'source')}
console.log(stats.falseHeads,stats.missing)
fs.writeFileSync(root+'ownership-inventory.json',JSON.stringify({stats,records},null,'\t'))
