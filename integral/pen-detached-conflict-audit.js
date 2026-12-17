'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-detached-conflict')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const stages=require('./pen-flag-stages').pair('pen-detached-conflict')
const stats={pages:0,conflicts:0,cuts:0}
for(const page of pages){
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	stats.pages++
	if(proofs.length){
		const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const history=read('score-'+stages[0]+'/'+page+'.evidence')
		const retired=read('score-'+stages[1]+'/'+page+'.retired')
		for(const useInkPaths of [false,true]){
			const traces=[{},{}]
			const [before,after]=stages.map((k,i)=>evalPage(page,root+'integral-'+k,traces[i],{useInkPaths}))
			for(const p of proofs){
				assert(before.heads.fp.some(q=>q.id===p.head))
				assert(before.stems.fp.some(q=>q.id===p.other))
				const h=b.relations.heads.find(q=>q.source==='pen-detached-conflict'&&q.stems.includes(p.stem))
				const match=byId.get(new Map(traces[1].heads).get(h.id))
				assert(before.heads.fn.some(t=>t.id===match.id))
				assert(maskAt(match,Math.round(h.x),Math.round(h.y)))
				assert(match.out.includes(new Map(traces[1].stems).get(p.stem)))
				assert.equal(h.duration,null)
				const saved=retired.find(t=>t.source===h.source&&t.head===p.head)
				assert.deepEqual(saved.event,history.find(e=>e.stem===p.other))
				console.log(page,useInkPaths,h.id,match.id,p.stem)
			}
			assert.equal(before.heads.fp.length-after.heads.fp.length,proofs.length)
			assert.equal(before.stems.fp.length-after.stems.fp.length,proofs.length)
		}
	}
	for(const p of proofs){
		for(const id of p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.res.graph.edges.find(e=>e.id===id).points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(t=>t.stem===p.stem))
			stats.cuts++
		}
		const prior=structuredClone(a.relations.stems.find(t=>t.id===p.other))
		apply(a,p)
		assert.deepEqual(a.relations.signals.at(-1).competing.stems,[prior])
		stats.conflicts++
	}
	if(proofs.length&&a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	assert.deepEqual(candidates(a,im),[])
}
assert.equal(stats.pages,15)
console.log(stats)
