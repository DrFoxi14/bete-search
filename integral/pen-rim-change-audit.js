'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const stage=process.argv[2]||'pen-rim-stem'
assert(['pen-rim-stem','pen-pocket-rim'].includes(stage))
const {candidates,apply}=require('./'+stage)
const stages=require('./pen-flag-stages').pair(stage)
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const counts={pages:0,corrected:0,interruptions:0,unbounded:0}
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
	assert.deepEqual(prev.m.heads.fp,next.m.heads.fp)
	assert.deepEqual(prev.m.stems.fp.filter(t=>!proofs.some(p=>p.stem===t.id)),next.m.stems.fp)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const [oldEvidence]=scores(page+'.evidence'),[,retired]=scores(page+'.retired')
	const [,system]=scores(page+'.systemBars'),[,m]=scores(page+'.fill')
	for(const p of proofs){
		const gt=new Map(prev.t.heads).get(p.head)
		assert.equal(byId.get(gt).cls,'noteheadWhole')
		assert(prev.m.stems.fp.some(t=>t.id===p.stem&&t.gt===gt&&t.src==='noteheadWhole'))
		const h=b.relations.heads.find(q=>q.id===p.head)
		assert.deepEqual(h.stems,[])
		assert.equal(h.duration,null)
		assert(!b.relations.links.headStem.some(t=>t.stemId===p.stem))
		const prior=oldEvidence.find(t=>t.stem===p.stem)
		assert(prior&&prior.heads.includes(p.head))
		assert.deepEqual(retired.find(t=>t.head===p.head&&t.event.stem===p.stem).event,prior)
		const c=system.model.contours.domains.find(t=>t.head===p.head).choices
		assert.deepEqual(c.map(t=>t.staff),[null,p.staff])
		assert.equal(c[1].ticks,String(4n*BigInt(m.unit)))
		if(!c[1].bars){
			assert.deepEqual(c[1].placements,[])
			counts.unbounded++
		}
		for(const i of p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.res.graph.edges[i].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(q=>q.stem===p.stem))
			counts.interruptions++
		}
		counts.corrected++
		apply(a,p)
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
		console.log(prefix,k,prior.size,now.size)
	}
}
console.log(counts)
