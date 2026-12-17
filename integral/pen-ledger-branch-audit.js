'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {isDeepStrictEqual:same}=require('node:util')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-ledger-branch')
const stages=require('./pen-flag-stages').pair('pen-ledger-branch')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const counts={pages:0,attached:0,detached:0,cuts:0}
assert.equal(pages.length,15)
for(const page of pages){
	counts.pages++
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const ps=candidates(a,im)
	if(ps.length){
		const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		for(const useInkPaths of [false,true]){
			const [before,after]=stages.map(k=>{
				const t={}
				evalPage(page,root+'integral-'+k,t,{useInkPaths})
				return {heads:new Map(t.heads),stems:new Map(t.stems)}
			})
			for(const p of ps){
				assert(!before.heads.has(p.head))
				const n=byId.get(after.heads.get(p.head))
				assert(n&&n.cls==='noteheadFull'&&maskAt(n,...p.point.map(Math.round)))
				assert(n.out.includes(after.stems.get(p.stem)))
				assert(n.out.some(i=>byId.get(i).cls==='legerLine'))
			}
		}
	}
	for(const p of ps){
		for(const id of p.edges){
			const pts=a.res.graph.edges[id].points
			const [x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
			const k=x+y*im.width,old=im.v[k]
			im.v[k]=0
			assert(!candidates(a,im).some(q=>q.junction===p.junction))
			im.v[k]=old
			counts.cuts++
		}
		apply(a,p)
		counts[p.detached?'detached':'attached']++
	}
	if(ps.length&&a.brain){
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
			assert.equal(q[mode].readings,t[mode].readings)
			if(t[mode].hit)assert(q[mode].hit)
			else if(q[mode].hit)gain++
		}
		assert.equal(a.reports.length,b.reports.length)
		console.log(prefix,mode,gain)
	}
}
