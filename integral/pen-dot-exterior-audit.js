'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-dot-exterior')
const stages=require('./pen-flag-stages').pair('pen-dot-exterior')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const counts={dots:0,interruptions:0}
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
	for(const t of old){
		const after=current.find(q=>q.stem===t.stem)
		for(const opt of t.options)assert(after.options.some(q=>['count','d','flag','hollow','reading','unlinked'].every(k=>q[k]===opt[k])))
	}
	for(const useInkPaths of [true,false]){
		const traces=[{flagLinks:[]},{flagLinks:[]}]
		const [before,after]=stages.map((k,i)=>evalPage(page,root+'integral-'+k,traces[i],{useInkPaths}))
		for(const k of ['heads','stems','bars','beams','ledgers','flags','stemBeam','headStem'])assert.deepEqual(before[k],after[k])
		for(const k of ['heads','stems','flagLinks'])assert.deepEqual(traces[0][k],traces[1][k])
		assert.equal(before.dots.fp,after.dots.fp)
		assert.equal(after.dots.found-before.dots.found,proofs.length)
		for(const id of before.dots.foundIds)assert(after.dots.foundIds.includes(id))
		const H=new Map(traces[1].heads),S=new Map(traces[1].stems)
		for(const p of proofs){
			const h=byId.get(H.get(p.head)),m=g.masses[p.id]
			assert(h.out.includes(S.get(p.stem)))
			const marks=h.out.map(i=>byId.get(i)).filter(n=>n.cls==='augmentationDot')
			assert.equal(marks.length,1)
			assert(maskAt(marks[0],Math.round(m.x),Math.round(m.y)))
			assert(!before.dots.foundIds.includes(marks[0].id)&&after.dots.foundIds.includes(marks[0].id))
			const opts=current.find(q=>q.stem===p.stem).options
			assert(opts.some(t=>t.d===0)&&opts.some(t=>t.d===1))
		}
	}
	for(const p of proofs){
		const supports=[...p.ports.map(i=>g.edges[i].points),...[p.mass,p.id].map(i=>require('./gap-mass').pixels(g.masses[i]))]
		for(const points of supports){
			const v=im.v.slice()
			for(const [x,y] of points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(t=>t.stem===p.stem))
			counts.interruptions++
		}
		apply(a,p)
		counts.dots++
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
