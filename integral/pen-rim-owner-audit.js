'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const stage=process.argv.includes('--patch')?'pen-rim-patch':'pen-rim-owner'
const {candidates,apply}=require('./'+stage)
const stages=require('./pen-flag-stages').pair(stage)
const stats={pages:0,changed:0,links:0,chord:0,cuts:0,keys:0}
for(const page of pages){
	const [a,b]=stages.map(k=>JSON.parse(fs.readFileSync('data/int-results/integral-'+k+'/'+page+'.json')))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	stats.pages++
	if(!proofs.length){
		assert.deepEqual(a,b)
		continue
	}
	stats.changed++
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const r=a.relations,g=a.res.graph
	for(const useInkPaths of [false,true]){
		const trace={}
		evalPage(page,'data/int-results/integral-'+stage,trace,{useInkPaths})
		const seen=new Set()
		for(const p of proofs){
			const head=byId.get(new Map(trace.heads).get(p.head))
			const signs=nodes.filter(n=>n.cls.startsWith('accidental')&&p.rim.some(i=>
				g.edges[i].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
			assert.equal(signs.length,1,page)
			const [mark]=signs
			assert(!seen.has(mark.id))
			seen.add(mark.id)
			assert(mark.in.includes(head.id)&&head.out.includes(mark.id))
			assert(!mark.in.some(i=>byId.get(i).cls==='keySignature'))
			assert(head.out.includes(new Map(trace.stems).get(p.stem)))
		}
	}
	for(const p of proofs){
		stats.links++
		if(r.stems.find(s=>s.id===p.stem).heads.length>1)stats.chord++
		const without=im.v.slice()
		for(const i of p.rim)for(const [x,y] of g.edges[i].points)without[Math.round(y)*im.width+Math.round(x)]=0
		assert(!candidates(a,{...im,v:without}).some(t=>t.symbol===p.symbol))
		stats.cuts++
		r.keyFragments.push({members:[{symbol:p.symbol}]})
		assert(!candidates(a,im).some(t=>t.symbol===p.symbol))
		r.keyFragments.pop()
		stats.keys++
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
