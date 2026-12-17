'use strict'
// Evaluation only. No reference classes or coordinates flow back to processPage.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const stage=['pen-detached-profile','pen-detached-conflict','pen-header-column','pen-clef-column','pen-prefix-profile','pen-rim-owner','pen-rim-patch','pen-level-projection','pen-ledger-branch','pen-rest-assembly','pen-return-rail','pen-shaft-turn','pen-row-contact','pen-branch-repeat','pen-row-chord-dots','pen-ledger-chord','pen-return-chord','pen-pocket-rim','pen-rim-stem','pen-exterior-contour','pen-mass-contour','pen-space-contour','pen-row-contour','pen-whole-contour','pen-axis-hook','pen-shared-axis','pen-ledger-pivot','pen-row-pivot','pen-beam-return','pen-beam-interior','pen-chord-arms','pen-chord-loops','pen-dot-exterior','pen-row-incidence','pen-rest-split-tip','pen-flat-ports','pen-rest-twins','pen-row-loop','pen-row-echo','pen-row-voices','pen-flag-row-return','pen-flag-polarity','pen-exterior-cycles','pen-beam-row-gap','pen-beam-splice','pen-group-fill','pen-beam-witness','pen-exterior-sign','pen-rest-junction','pen-beam-fringe','pen-bar-row-ends','pen-bar-ports','pen-bar-components','pen-flag-ownership','pen-flag-open-arm','pen-head-junction','pen-flag-crossing','pen-flag-bundle','pen-flag-shared-end','pen-flag-stitch','pen-flag-return-tip','pen-flag-joint'].find(k=>process.argv.includes('--'+k))||'pen-bar-overlap'
const dir='data/int-results/integral-'+stage
const records=[],counts={},shared={}
for(const page of pages){
	const {nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const trace={},report=evalPage(page,dir,trace,{useInkPaths:true})
	const {relations:r}=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
	const H=new Map(trace.heads),S=new Map(trace.stems)
	const at=([x,y])=>nodes.filter(n=>!n.cls.startsWith('staff')&&maskAt(n,Math.round(x),Math.round(y)))
	const start=records.length
	for(const {headId,stemId} of r.links.headStem){
		if(H.has(headId)&&S.has(stemId))continue
		const h=r.heads.find(q=>q.id===headId),s=r.stems.find(q=>q.id===stemId)
		const status=H.has(headId)?'stem':S.has(stemId)?'head':'both'
		counts[status]=(counts[status]||0)+1
		const center=at([h.x,h.y]),anchor=s.headPoint?at(s.headPoint):[],end=s.freePoint?at(s.freePoint):[]
		const common=center.filter(n=>anchor.includes(n)&&end.includes(n))
		if(status==='both'&&common.length===1){
			const k=common[0].cls
			shared[k]=(shared[k]||0)+1
		}
		const ids=a=>a.map(n=>[n.id,n.cls])
		records.push({page,headId,stemId,missing:status,center:ids(center),anchor:ids(anchor),end:ids(end),common:ids(common)})
	}
	assert.equal(records.length-start,report.headStem.unverifiable)
}
console.log({counts,shared})
fs.writeFileSync(dir+'/unverified.json',JSON.stringify({counts,shared,records}))
