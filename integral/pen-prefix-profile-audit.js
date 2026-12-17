'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-prefix-profile')
const read=p=>JSON.parse(fs.readFileSync('data/int-results/'+p+'.json'))
const stages=require('./pen-flag-stages').pair('pen-prefix-profile')
const stats={pages:0,links:0,cuts:0}
for(const page of pages){
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	stats.pages++
	if(!proofs.length){
		assert.deepEqual(a,b)
		continue
	}
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const history=read('score-'+stages[0]+'/'+page+'.evidence')
	const retired=read('score-'+stages[1]+'/'+page+'.retired')
	for(const useInkPaths of [false,true]){
		const traces=[{},{}]
		const [before,after]=stages.map((k,i)=>evalPage(page,'data/int-results/integral-'+k,traces[i],{useInkPaths}))
		for(const p of proofs){
			assert(before.heads.fp.some(q=>q.id===p.head)&&before.stems.fp.some(q=>q.id===p.stem))
			const h=a.relations.heads.find(q=>q.id===p.head),s=a.relations.stems.find(q=>q.id===p.stem)
			const target=byId.get(new Map(traces[1].heads).get(p.target))
			const masks=nodes.filter(n=>n.cls.startsWith('accidental')&&target.out.includes(n.id)&&
				[[h.x,h.y],s.headPoint,s.freePoint].every(([x,y])=>maskAt(n,Math.round(x),Math.round(y))))
			assert.equal(masks.length,1)
			const saved=retired.find(t=>t.source==='pen-prefix-profile'&&t.head===p.head)
			assert.deepEqual(saved.event,history.find(t=>t.stem===p.stem))
			const symbol=b.relations.symbols.find(t=>t.id===saved.symbol)
			assert(symbol.hypothesis&&symbol.kind==='alterație-nedeterminată'&&symbol.duration===null)
			assert(b.relations.links.accidentalHead.some(t=>t.symbol===symbol.id&&t.head===p.target&&t.hypothesis))
			console.log(page,useInkPaths,masks[0].cls,masks[0].id,target.id)
		}
		assert.equal(before.heads.fp.length-after.heads.fp.length,proofs.length)
		assert.equal(before.stems.fp.length-after.stems.fp.length,proofs.length)
	}
	for(const p of proofs){
		for(const id of p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.res.graph.edges[id].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(q=>q.stem===p.stem))
			stats.cuts++
		}
		stats.links++
	}
	for(const p of proofs)apply(a,p)
	if(a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	assert.deepEqual(candidates(a,im),[])
}
assert.equal(stats.pages,15)
console.log(stats)
