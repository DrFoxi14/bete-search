'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const stage=process.argv[2]
assert(['pen-chord-loops','pen-chord-arms','pen-branch-repeat','pen-detached-profile'].includes(stage))
const {candidates,apply}=require('./'+stage)
const stages=require('./pen-flag-stages').pair(stage)
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const counts={heads:0,interruptions:0}
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	if(!proofs.length){
		assert.deepEqual(a,b)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const g=a.res.graph
	for(const useInkPaths of [false,true]){
		const traces=[{},{}]
		const [before,after]=stages.map((k,i)=>evalPage(page,root+'integral-'+k,traces[i],{useInkPaths}))
		const prior=new Map(traces[0].heads),current=new Map(traces[1].heads)
		for(const [id,ref] of prior)assert.equal(current.get(id),ref)
		assert.deepEqual(before.heads.fp,after.heads.fp)
		assert.deepEqual(traces[0].stems,traces[1].stems)
		assert.deepEqual(traces[0].beams,traces[1].beams)
		const refs=new Set(prior.values())
		for(const p of proofs){
			const owner=new Map(traces[1].stems).get(p.stem)
			assert.equal(byId.get(owner).cls,'stem')
			for(const {x,y} of p.heads){
				const h=b.relations.heads.find(q=>q.x===x&&q.y===y)
				assert.deepEqual(h.stems,[p.stem])
				const n=byId.get(current.get(h.id))
				assert(maskAt(n,Math.round(x),Math.round(y)))
				assert(n.out.includes(owner)&&!refs.has(n.id))
				assert(before.heads.fn.some(t=>t.id===n.id))
				refs.add(n.id)
				console.log(page,useInkPaths,h.id,n.id,owner)
			}
		}
	}
	for(const p of proofs){
		const witnesses=p.edges?p.edges:p.shaft?[...p.shaft,...p.heads.flatMap(h=>[h.arm,h.terminal,...h.cross,...h.tips])]:
			[...p.heads.flatMap(h=>h.edges),...p.tips]
		for(const i of witnesses){
			const v=im.v.slice()
			for(const [x,y] of g.edges.find(e=>e.id===i).points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(t=>t.stem===p.stem))
			counts.interruptions++
		}
		apply(a,p)
		counts.heads+=p.heads.length
	}
	if(a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	assert.deepEqual(candidates(a,im),[])
}
for(const prefix of ['','system-bars-','flag-trial-']){
	const [old,current]=scores(prefix+'local-audit')
	const key=t=>[t.page,t.staff,...t.bars].join('/')
	for(const k of ['local','parallel','uniform']){
		const hits=a=>new Set(a.reports.filter(t=>t[k].hit).map(key))
		const prior=hits(old),now=hits(current)
		for(const id of prior)assert(now.has(id),id)
		console.log(prefix,k,[...now].filter(t=>!prior.has(t)))
	}
}
console.log(counts)
