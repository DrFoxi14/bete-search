'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-row-incidence')
const stages=require('./pen-flag-stages').pair('pen-row-incidence')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const counts={end:0,loop:0,interruptions:0}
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
	const g=a.res.graph,[old,current]=scores(page+'.evidence')
	assert(scores(page+'.fill')[1].assumptions.includes('shared-row-as-intersection'))
	for(const t of old){
		const after=current.find(q=>q.stem===t.stem)
		const p=proofs.find(q=>q.stem===t.stem)
		if(p){
			assert.deepEqual(after.priorChord,{head:p.head,event:t})
			assert.deepEqual(after.heads,[p.keep])
		}else{
			for(const opt of t.options)assert(after.options.some(q=>['count','d','flag','hollow','reading','unlinked'].every(k=>q[k]===opt[k])))
		}
	}
	for(const useInkPaths of [true,false]){
		const traces=[{flagLinks:[]},{flagLinks:[]}]
		const [before,after]=stages.map((k,i)=>evalPage(page,root+'integral-'+k,traces[i],{useInkPaths}))
		for(const k of ['stems','bars','dots','beams','ledgers','flags','stemBeam'])assert.deepEqual(before[k],after[k])
		for(const k of ['heads','stems','flagLinks'])assert.deepEqual(traces[0][k],traces[1][k])
		assert.equal(before.headStem.wrong,after.headStem.wrong)
		assert.equal(before.headStem.unverifiable-after.headStem.unverifiable,proofs.length)
		assert.deepEqual(before.heads.fp.filter(t=>!proofs.some(p=>p.head===t.id)),after.heads.fp)
		const H=new Map(traces[1].heads),S=new Map(traces[1].stems)
		for(const p of proofs){
			assert(before.heads.fp.some(t=>t.id===p.head))
			const h=byId.get(H.get(p.keep)),s=byId.get(S.get(p.stem))
			assert(h.out.includes(s.id))
			const point=g.nodes[p.point]
			assert(maskAt(s,Math.round(point.x),Math.round(point.y)))
			assert(after.clefTruth.some(q=>q.strict&&q.staff===p.staff&&h.out.includes(q.gt)))
		}
	}
	for(const p of proofs){
		for(const i of p.edges){
			const v=im.v.slice()
			for(const [x,y] of g.edges[i].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(t=>t.stem===p.stem))
			counts.interruptions++
		}
		apply(a,p)
		counts[p.form]++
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
