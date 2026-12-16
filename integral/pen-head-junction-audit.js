'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {candidates,apply}=require('./pen-head-junction')
const stages=require('./pen-flag-stages').pair('pen-head-junction')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const results=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [input,after]=stages.map(k=>read('integral-'+k+'/'+page))
	const proofs=candidates(input,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const p of proofs)apply(input,p)
	if(proofs.length&&input.brain){
		input.priorBrain=input.brain
		delete input.brain
	}
	assert.deepEqual(input,after)
	const [old,current]=stages.map(k=>read('score-'+k+'/'+page+'.evidence'))
	const model=read('score-pen-head-junction/'+page+'.fill')
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const useInkPaths of [true,false]){
		const [a,b]=stages.map(k=>{
			const trace={flagLinks:[],ledgerIds:[]}
			const report=evalPage(page,root+'integral-'+k,trace,{useInkPaths})
			return {trace,...report}
		})
		const {heads:before,...x}=a.trace,{heads:now,...y}=b.trace
		assert.deepEqual(x,y)
		for(const k of ['stems','bars','beams','dots','flags','stemBeam'])assert.deepEqual(a[k],b[k],page+' '+k)
		const H=new Map(now),S=new Map(y.stems)
		for(const [id,k] of before)assert.equal(H.get(id),k)
		assert.equal(a.heads.fp.length-b.heads.fp.length,proofs.length)
		assert.deepEqual(a.headStem.wrongEx,b.headStem.wrongEx)
		for(const id of a.headStem.foundIds)assert(b.headStem.foundIds.includes(id))
		for(const p of proofs){
			const h=byId.get(H.get(p.head)),stem=S.get(p.stem)
			const target=after.relations.heads.find(q=>q.id===p.head)
			assert(maskAt(h,Math.round(target.x),Math.round(target.y)))
			assert.equal(target.pos,null)
			assert.equal(target.duration,null)
			if(useInkPaths||stem!==undefined)assert(h.out.includes(stem))
			const links=y.flagLinks.filter(([id])=>id===p.stem)
			for(const [,flag] of links)assert(h.out.includes(flag))
			const event=current.find(t=>t.stem===p.stem)
			assert(event.conditional&&event.duration===null)
			assert(model.open.some(q=>q.reason==='open-anchor'&&q.ref===p.stem))
			for(const t of old.find(q=>q.stem===p.stem).options)assert(event.options.some(o=>
				['flag','count','hollow','d'].every(k=>t[k]===o[k])))
			results.push({page,useInkPaths,head:h.id,stem:stem??null,flags:links.map(t=>t[1])})
		}
	}
}
console.log(JSON.stringify(results))
