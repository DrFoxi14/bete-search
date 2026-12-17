'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {review,fromPage}=require('./page-bar-feedback')
const root='data/int-results/',dir=root+'integral-island-signs'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
const counts={pages:0,paths:0,compatible:0,wrong:0,unverified:0,shared:0,assigned:0}
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const input=read(dir+'/'+page),before=JSON.stringify(input.relations)
	const prior=read(root+'score-pen-row-contact/'+page+'.review')
	const report=review(input,prior.barWindows,im)
	assert.deepEqual(report,fromPage({graph:read(root+'integral-pen-row-contact/'+page),review:prior},im))
	assert.equal(JSON.stringify(input.relations)===before,true)
	counts.pages++
	if(!report.observations.length)continue
	const trace={}
	evalPage(page,dir,trace,{useInkPaths:true})
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const q of report.observations){
		counts.paths+=q.paths.length
		if(q.shared.length)counts.shared++
		if(q.assigned)counts.assigned++
		const stem=byId.get(new Map(trace.stems).get(q.stem))
		const beams=new Map(trace.beams).get(q.beam)
		if(!stem||!beams?.length){counts.unverified++;continue}
		const heads=stem.in.map(i=>byId.get(i)).filter(n=>n.cls.startsWith('notehead'))
		const compatible=heads.some(n=>beams.some(i=>n.out.includes(i)))
		counts[compatible?'compatible':'wrong']++
		console.log(page,q.stem,q.beam,compatible,q.shared)
	}
}
assert.equal(counts.assigned,0)
console.log(counts)
