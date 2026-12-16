'use strict'
// Evaluation only. Source labels describe the reference under an
// unmatched prediction. They are never supplied to a detector.
const assert=require('assert/strict')
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {source,suffix}=require('./rhythm-input')
const report=[],counts={}
for(const page of pages){
	const trace={},e=evalPage(page,source,trace)
	const {relations:r}=JSON.parse(fs.readFileSync(source+'/'+page+'.json','utf8'))
	const matched=new Map(trace.heads)
	for(const f of e.heads.fp){
		const h=r.heads.find(t=>t.id===f.id)
		assert(h&&!matched.has(h.id))
		const peers=r.stems.filter(s=>h.stems?.includes(s.id)&&s.heads.some(i=>matched.has(i)))
		const src=f.src.split(':')[0]
		const entry=counts[src]??={total:0,sharedStem:0,sharedBeamedStem:0}
		entry.total++
		if(peers.length)entry.sharedStem++
		if(peers.some(s=>s.beams.length))entry.sharedBeamedStem++
		report.push({page,...f,stems:h.stems,sharedWith:peers.map(s=>s.id)})
	}
}
for(const [src,entry] of Object.entries(counts)){
	const refs=report.filter(f=>f.src.split(':')[0]===src&&f.gt!=null)
	entry.distinctReferences=new Set(refs.map(t=>t.page+'/'+t.gt)).size
}
const total=report.length
const sum=prefix=>Object.entries(counts).filter(([k])=>k.startsWith(prefix)).reduce((n,[,v])=>n+v.total,0)
const summary={total,accidentals:sum('accidental'),rests:sum('rest'),counts}
assert.equal(sum(''),total)
fs.writeFileSync('data/int-results/head-confusions'+suffix+'.json',JSON.stringify({summary,report},null,'\t'))
console.log(summary)
