'use strict'
// Evaluation only. Several drawn bars may be one musical boundary.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const extended=process.argv.includes('--system-bars')
const prefix=extended?'system-bars-':''
const {project}=require('./score-system-bars')
const {source,dir}=require('./score-source')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const counts={matchedSeparators:0,expected:0,found:0,missing:0,extra:0,noHit:0,multipleHits:0}
const reports=[]
assert.equal(pages.length,15)
for(const page of pages){
	const {relations}=JSON.parse(fs.readFileSync(source+'/'+page+'.json'))
	const r=extended?project(relations,JSON.parse(fs.readFileSync(dir+page+'.systemBars.json')).links):relations
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const staves=evalPage(page,source,{},{useInkPaths:true}).clefTruth.filter(t=>t.strict)
	const separators=gt.nodes.filter(t=>t.cls==='measureSeparator')
	const seen=new Map()
	for(const b of r.barlines){
		const n=Math.ceil(Math.max(Math.abs(b.x2-b.x1),Math.abs(b.y2-b.y1)))
		const hits=separators.filter(t=>t.out.some(j=>{
			const bar=gt.byId.get(j)
			if(!/^barline/.test(bar.cls))return false
			for(let k=0;k<=n;k++)if(maskAt(bar,Math.round(b.x1+(b.x2-b.x1)*k/n),Math.round(b.y1+(b.y2-b.y1)*k/n)))return true
			return false
		}))
		if(hits.length!==1){
			counts[hits.length?'multipleHits':'noHit']++
			continue
		}
		if(!seen.has(hits[0]))seen.set(hits[0],[])
		seen.get(hits[0]).push(b)
	}
	for(const [sep,bars] of seen){
		const assigned=[...new Set(bars.flatMap(b=>b.staves))]
		const expected=staves.filter(t=>sep.out.includes(t.gt)).map(t=>t.staff)
		const missing=expected.filter(i=>!assigned.includes(i))
		const extra=assigned.filter(i=>!expected.includes(i))
		counts.matchedSeparators++
		counts.expected+=expected.length
		counts.found+=expected.length-missing.length
		counts.missing+=missing.length
		counts.extra+=extra.length
		reports.push({page,separator:sep.id,bars:bars.map(b=>b.id),assigned,expected,missing,extra})
	}
}
console.log(counts)
fs.writeFileSync(dir+prefix+'separator-audit.json',JSON.stringify({counts,reports}))
