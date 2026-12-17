'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-row-chord-dots')
const stages=require('./pen-flag-stages').pair('pen-row-chord-dots')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const counts={pages:0,chords:0,dots:0,interruptions:0}
assert.equal(pages.length,15)
for(const page of pages){
	counts.pages++
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	if(!proofs.length){
		assert.deepEqual(a,b)
		continue
	}
	const [prev,next]=stages.map(k=>{
		const t={ledgerIds:[]},m=evalPage(page,root+'integral-'+k,t)
		return {t,m}
	})
	assert.deepEqual(prev.t,next.t)
	assert.equal(prev.m.dots.fp,next.m.dots.fp)
	const old=prev.m.dots.foundIds,now=next.m.dots.foundIds
	assert(old.every(id=>now.includes(id)))
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const [,model]=scores(page+'.fill')
	const found=new Set()
	for(const p of proofs){
		const stem=new Map(next.t.stems).get(p.stem)
		for(const mark of p.marks){
			const n=byId.get(new Map(next.t.heads).get(mark.head))
			assert(n.out.includes(stem))
			const dots=n.out.map(i=>byId.get(i)).filter(q=>q.cls==='augmentationDot')
			assert.equal(dots.length,1)
			const m=a.res.graph.masses[mark.id]
			assert(maskAt(dots[0],Math.round(m.x),Math.round(m.y)))
			assert(!old.includes(dots[0].id)&&now.includes(dots[0].id)&&!found.has(dots[0].id))
			found.add(dots[0].id)
			counts.dots++
			for(const part of [m.runs.map(([y,x])=>[x,y]),...mark.edges.map(i=>a.res.graph.edges[i].points)]){
				const v=im.v.slice()
				for(const [x,y] of part)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(q=>q.marks.some(t=>t.id===mark.id)))
				counts.interruptions++
			}
		}
		const event=model.vars.find(t=>t.kind==='stem'&&t.ref===p.stem)
		const options=event.retained.map(i=>event.choices[i])
		assert(options.every(c=>c.d===0||c.d===1))
		assert(options.some(c=>c.d===1&&options.some(t=>t.d===0&&3n*BigInt(t.ticks)===2n*BigInt(c.ticks))))
		assert.equal(event.duration,null)
		counts.chords++
	}
	assert.equal(now.length-old.length,found.size)
	for(const p of proofs)apply(a,p)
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
		console.log(prefix,k,prior.size,now.size)
	}
}
console.log(counts)
