'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {isDeepStrictEqual:same}=require('node:util')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {candidates,apply}=require('./pen-row-contact')
const stages=require('./pen-flag-stages').pair('pen-row-contact')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const counts={pages:0,contacts:0,cuts:0}
assert.equal(pages.length,15)
for(const page of pages){
	counts.pages++
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const ps=candidates(a,im)
	if(!ps.length){
		assert(same(a,b),page)
		continue
	}
	const m=read('score-'+stages[1]+'/'+page+'.fill')
	for(const p of ps){
		const beam=m.vars.find(t=>t.kind==='beam'&&t.ref===p.beam)
		const stem=m.vars.find(t=>t.kind==='stem'&&t.ref===p.stem)
		assert(beam.choices.some(q=>q.take===1&&q.omitStem===p.stem))
		assert(beam.choices.some(q=>q.take===1&&q.omitStem===undefined))
		assert.deepEqual([...new Set(stem.choices.map(q=>q.count))],[0,1])
		for(const id of p.path){
			const edge=a.res.graph.edges.find(t=>t.id===id)
			const prior=edge.lineIds
			edge.lineIds=[]
			assert(!candidates(a,im).some(q=>q.beam===p.beam))
			edge.lineIds=prior
			counts.cuts++
		}
		apply(a,p)
		counts.contacts++
	}
	if(a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert(same(a,b),page)
	assert.equal(candidates(b,im).length,0)
}
console.log(counts)
for(const prefix of ['','system-bars-','flag-trial-']){
	const [a,b]=stages.map(k=>read('score-'+k+'/'+prefix+'local-audit'))
	for(const mode of ['local','parallel','uniform']){
		let gain=0
		for(const [i,t] of a.reports.entries()){
			const q=b.reports[i]
			assert(q.page===t.page&&q.staff===t.staff&&same(q.bars,t.bars))
			if(t[mode].hit)assert(q[mode].hit)
			else if(q[mode].hit)gain++
			if(q[mode].readings===1&&!q[mode].hit)assert(t[mode].readings===1&&!t[mode].hit)
		}
		assert.equal(a.reports.length,b.reports.length)
		console.log(prefix,mode,gain)
	}
}
