'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {pair}=require('./pen-flag-stages')
const stages=pair(process.argv[2]||'pen-bar-components')
const {candidates,apply}=require('./'+stages[1])
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const counts={found:0,false:0,added:0}
assert.equal(pages.length,15)
for(const page of pages){
	const [before,after]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(before,im)
	for(const p of proofs)apply(before,p)
	if(proofs.length&&before.brain){
		before.priorBrain=before.brain
		delete before.brain
	}
	assert.deepEqual(JSON.parse(JSON.stringify(before)),after)
	assert.deepEqual(candidates(after,im),[])
	const [a,b]=stages.map(k=>read('score-'+k+'/'+page+'.evidence'))
	assert.deepEqual(a,b)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const useInkPaths of [true,false]){
		const [old,now]=stages.map(k=>{
			const trace={flagLinks:[],ledgerIds:[]}
			const report=evalPage(page,root+'integral-'+k,trace,{useInkPaths})
			return {trace,report}
		})
		assert.deepEqual(old.trace,now.trace)
		for(const k of ['beams','dots','stemBeam','headStem','heads','stems','ledgers','flags'])assert.deepEqual(old.report[k],now.report[k])
		const lost=now.report.bars.gtMissed.map(t=>t.id)
		const gained=new Set(old.report.bars.gtMissed.map(t=>t.id).filter(i=>!lost.includes(i)))
		assert.equal(gained.size,proofs.length)
		assert.equal(now.report.bars.found-old.report.bars.found,proofs.length)
		assert.deepEqual(old.report.bars.fp,now.report.bars.fp)
		if(!useInkPaths)continue
		counts.found+=now.report.bars.found
		counts.false+=now.report.bars.fp.length
		counts.added+=proofs.length
		for(const p of proofs){
			const pts=p.edges.flatMap(i=>after.res.graph.edges[i].points)
			const hits=[...gained].filter(i=>pts.some(([x,y])=>maskAt(byId.get(i),Math.round(x),Math.round(y))))
			assert.equal(hits.length,1)
			const [id]=hits,bar=byId.get(id)
			gained.delete(id)
			const staff=now.report.clefTruth.find(t=>t.staff===p.staff&&t.strict)
			assert(staff&&bar.in.some(i=>byId.get(i).cls==='measureSeparator'&&byId.get(i).out.includes(staff.gt)))
			console.log(page,id,pts.filter(([x,y])=>maskAt(bar,Math.round(x),Math.round(y))).length,pts.length)
		}
	}
}
console.log(counts)
