'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {context}=require('./pen-note-context')
const stage=process.argv.includes('--cycles')?'pen-exterior-cycles':'pen-exterior-sign'
const {candidates,apply}=require('./'+stage)
const stages=require('./pen-flag-stages').pair(stage)
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const counts={prefix:0,loop:0,cycles:0,ablations:0}
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	if(!proofs.length){
		assert.deepEqual(a,b)
		continue
	}
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const g=a.res.graph,old=scores(page+'.evidence')[0],retired=scores(page+'.retired')[1]
	const ctx=context(b)
	for(const useInkPaths of [true,false]){
		const traces=[{},{}]
		const [before,after]=stages.map((k,i)=>evalPage(page,root+'integral-'+k,traces[i],{useInkPaths}))
		for(const k of ['heads','stems'])assert.equal(before[k].fp.length-after[k].fp.length,proofs.length)
		const removedDots=a.relations.signals.filter(t=>t.kind==='punct-ambiguu'&&proofs.some(p=>t.stems.includes(p.stem))).length
		assert.deepEqual(before.dots.foundIds,after.dots.foundIds)
		assert.equal(before.dots.tp,after.dots.tp)
		assert.equal(before.dots.hyp-after.dots.hyp,removedDots)
		assert.equal(before.dots.fp-after.dots.fp,removedDots)
		if(!removedDots)assert.deepEqual(before.dots,after.dots)
		for(const k of ['beams','bars','flags','ledgers','stemBeam'])assert.deepEqual(before[k],after[k])
		for(const k of ['heads','stems'])assert.deepEqual(new Map(traces[0][k]),new Map(traces[1][k]))
		assert.equal(before.headStem.found,after.headStem.found)
		assert.equal(before.headStem.unverifiable-after.headStem.unverifiable,proofs.length)
		const H=new Map(traces[1].heads),S=new Map(traces[1].stems)
		for(const p of proofs){
			assert(!H.has(p.head)&&!S.has(p.stem))
			if(!useInkPaths)continue
			const hits=nodes.filter(n=>!n.cls.startsWith('staff')&&p.edges.every(i=>g.edges[i].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))))
			assert(!hits.some(n=>/^(notehead|stem|rest)/.test(n.cls)))
			const sym=b.relations.signals.find(t=>t.source===stage&&t.proof.stem===p.stem).symbol
			const prior=old.find(t=>t.stem===p.stem)
			assert(prior&&prior.options.length)
			assert.deepEqual(retired.find(t=>t.symbol===sym)?.event,prior)
			if(p.form==='prefix'){
				const flats=hits.filter(n=>n.cls==='accidentalFlat')
				assert.equal(flats.length,1)
				const target=byId.get(H.get(p.target))
				assert(target.out.includes(flats[0].id))
				const sign=ctx.signs.find(t=>t.id===sym)
				assert.deepEqual(sign.targets,[p.target])
				assert(sign.unassigned)
			}else if(p.form==='cycles'){
				const labels=hits.filter(n=>/^(dynamicsText|otherText|tempoText|accidental)/.test(n.cls))
				console.log(page,p.stem,labels.map(n=>n.cls))
				assert(labels.length)
			}else assert(hits.some(n=>['dynamicsText','otherText','tempoText'].includes(n.cls)))
			counts[p.form]++
		}
	}
	for(const p of proofs){
		for(const i of p.edges){
			const v=im.v.slice()
			for(const [x,y] of g.edges[i].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(t=>t.stem===p.stem))
			counts.ablations++
		}
		apply(a,p)
	}
	if(a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	assert.deepEqual(candidates(a,im),[])
}
for(const prefix of ['','system-bars-']){
	const [old,current]=scores(prefix+'local-audit')
	const key=t=>[t.page,t.staff,...t.bars].join('/')
	if(stage==='pen-exterior-cycles'){
		const rejected=a=>new Set(a.reports.filter(t=>t.local.readings===1&&!t.local.hit).map(key))
		const prior=rejected(old)
		for(const t of current.reports){
			if(t.local.readings!==1||t.local.hit||prior.has(key(t)))continue
			const model=scores(t.page+(prefix?'.systemBars':'.local'))[1]
			const v=prefix?model.model:model
			assert(v.conditional&&!v.reconstructed)
			const id=v.sides.findIndex(s=>s.staff===t.staff&&s.bars.join()===t.bars.join())
			assert(id>=0)
			const group=v.uniform.find(g=>g.ids.includes(id))
			assert.deepEqual(group.ticks,[])
			assert.equal(t.uniform.readings,0)
			console.log(prefix,'new local contradiction',key(t),group.ids.map(i=>v.sides[i].options.map(o=>o.ticks)))
		}
	}
	for(const k of ['local','parallel','uniform']){
		const hits=a=>new Set(a.reports.filter(t=>t[k].hit).map(key))
		const prior=hits(old),now=hits(current)
		for(const id of prior)assert(now.has(id),id)
		console.log(prefix,k,[...now].filter(t=>!prior.has(t)))
	}
}
const [prior,current]=scores('evidence-audit')
assert.equal(current.stats.excluded,0)
for(const t of current.absent)assert(prior.absent.some(q=>q.page===t.page&&q.stem===t.stem))
console.log(counts)
