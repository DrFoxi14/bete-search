'use strict'
// Check identities across an entire series, including unchanged pages.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {evalPage}=require('../tools/muscima/evaluate')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const stages=process.argv.slice(2)
assert.equal(stages.length,2)
assert.equal(pages.length,15)
for(const name of stages)require('./pen-flag-stages').pair(name)
const root='data/int-results/'
function inventory(page,k,useInkPaths){
	const t={ledgerIds:[]},m=evalPage(page,root+'integral-'+k,t,{useInkPaths})
	const found={heads:t.heads.map(([i,j])=>i+'/'+j),stems:t.stems.map(([i,j])=>i+'/'+j),ledgers:t.ledgerIds}
	for(const key of ['beams','headStem','stemBeam','dots','flags'])found[key]=m[key].foundIds
	const errors={}
	for(const key of ['heads','stems','beams','bars','ledgers'])errors[key]=m[key].fp.map(q=>q.id)
	errors.barMisses=m.bars.gtMissed.map(q=>q.id)
	return {found,errors,m}
}
const subset=(a,b,key)=>{
	const ids=new Set(b)
	for(const id of a)assert(ids.has(id),key+'/'+id)
}
for(const useInkPaths of [false,true]){
	const gains={},removed={}
	for(const page of pages){
		const [a,b]=stages.map(k=>inventory(page,k,useInkPaths))
		for(const [key,items] of Object.entries(a.found)){
			subset(items,b.found[key],page+'/'+key)
			gains[key]=(gains[key]||0)+new Set(b.found[key]).size-new Set(items).size
		}
		for(const [key,items] of Object.entries(b.errors)){
			subset(items,a.errors[key],page+'/'+key)
			removed[key]=(removed[key]||0)+a.errors[key].length-items.length
		}
		for(const key of ['flags','dots'])assert(b.m[key].fp<=a.m[key].fp)
		for(const key of ['headStem','stemBeam'])assert(b.m[key].wrong<=a.m[key].wrong)
	}
	console.log({useInkPaths,gains,removed})
}
for(const prefix of ['','system-bars-','flag-trial-']){
	const [a,b]=stages.map(k=>JSON.parse(fs.readFileSync(root+'score-'+k+'/'+prefix+'local-audit.json')))
	for(const kind of ['local','parallel','uniform']){
		const hits=z=>z.reports.filter(t=>t[kind].hit).map(t=>[t.page,t.staff,...t.bars].join('/'))
		subset(hits(a),hits(b),prefix+kind)
		console.log(prefix+kind,hits(a).length,hits(b).length)
	}
}
