'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const stage=process.argv.includes('--row-gap')?'pen-beam-row-gap':'pen-beam-fringe'
const {candidates,apply}=require('./'+stage)
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const stages=require('./pen-flag-stages').pair(stage)
const pair=path=>stages.map(k=>read('score-'+k+'/'+path))
const coverage=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	const [strict,updated]=pair(page)
	assert.deepEqual(updated,strict)
	const [prior,now]=pair(page+'.evidence')
	assert.equal(prior.length,now.length)
	for(const t of prior){
		const after=now.find(q=>q.stem===t.stem)
		assert.equal(after.duration,null)
		for(const opt of t.options)assert(after.options.some(q=>JSON.stringify(q)===JSON.stringify(opt)))
	}
	if(!proofs.length){
		assert.deepEqual(a,b)
		continue
	}
	const trace={}
	const [before,after]=stages.map((k,i)=>evalPage(page,root+'integral-'+k,i?trace:{},{useInkPaths:true}))
	for(const k of ['heads','stems','bars','headStem','flags','ledgers','dots','beams','stemBeam'])assert.deepEqual(before[k],after[k])
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=new Map(trace.heads),stems=new Map(trace.stems)
	for(const p of proofs){
		if(stage==='pen-beam-row-gap'){
			const g=a.res.graph
			for(const i of p.edges){
				const points=g.edges[i].points
				const v=im.v.slice()
				for(const [x,y] of points)v[Math.round(y)*im.width+Math.round(x)]=0
				assert(!candidates(a,{...im,v}).some(q=>q.beam===p.beam))
			}
			const v=im.v.slice()
			for(const [x,y] of p.contacts[0].paper)v[Math.round(y)*im.width+Math.round(x)]=255
			assert(!candidates(a,{...im,v}).some(q=>q.beam===p.beam))
		}
		apply(a,p)
		const owners=[]
		for(const id of p.stems){
			const event=now.find(q=>q.stem===id)
			assert(event.options.some(o=>o.count===1&&o.unlinked===1&&!o.closedSupport&&
				(p.beam===undefined?o.detachedRun!==undefined:o.acrossPaper===p.beam)))
			for(const h of event.heads){
				assert.equal(b.relations.heads.find(q=>q.id===h).duration,null)
				const n=byId.get(heads.get(h))
				assert(n.out.includes(stems.get(id)))
				owners.push(n)
			}
		}
		if(p.anchor!==undefined)for(const h of a.relations.stems.find(s=>s.id===p.anchor).heads)owners.push(byId.get(heads.get(h)))
		const refs=owners[0].out.filter(id=>byId.get(id).cls==='beam'&&owners.every(n=>n.out.includes(id)))
		assert.equal(refs.length,1)
		const hits=p.edges.map(i=>a.res.graph.edges[i].points.filter(([x,y])=>maskAt(byId.get(refs[0]),Math.round(x),Math.round(y))).length)
		assert(hits.every(Boolean))
		coverage.push({page,beam:refs[0],stems:p.stems,hits})
	}
	if(a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	assert.deepEqual(candidates(a,im),[])
}
for(const prefix of stage==='pen-beam-row-gap'?['','system-bars-']:['']){
	const [prior,now]=pair(prefix+'local-audit')
	assert.equal(prior.reports.length,now.reports.length)
	for(const [i,t] of prior.reports.entries()){
		const q=now.reports[i]
		assert.deepEqual([q.page,q.staff,q.bars,q.events],[t.page,t.staff,t.bars,t.events])
		for(const key of ['local','parallel','uniform'])if(t[key].hit)assert(q[key].hit)
	}
	const [old,current]=pair('evidence-audit')
	assert.equal(current.stats.excluded,0)
	for(const t of current.absent)assert(old.absent.some(q=>q.page===t.page&&q.stem===t.stem))
	console.log({coverage,newlyAvailable:current.stats.available-old.stats.available,
		newIntervals:now.results['all-local'].available-prior.results['all-local'].available})
}
