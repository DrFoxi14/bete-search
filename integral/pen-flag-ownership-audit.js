'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {pair}=require('./pen-flag-stages')
const {candidates,apply}=require('./pen-flag-ownership')
const stages=pair('pen-flag-ownership')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const counts={shaft:0,beam:0,changed:0,found:0,false:0,inside:0,total:0,levels:0,owners:0,raw:0,events:0,addedOptions:0}
assert.equal(pages.length,15)
for(const page of pages){
	const [before,after]=stages.map(k=>read('integral-'+k+'/'+page))
	const proofs=candidates(before,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const p of proofs){
		counts[p.shaft?'shaft':'beam']++
		apply(before,p)
	}
	if(proofs.length&&before.brain){
		before.priorBrain=before.brain
		delete before.brain
	}
	assert.deepEqual(JSON.parse(JSON.stringify(before)),after)
	const changed=proofs.filter(p=>p.arc&&!p.conflict)
	counts.changed+=changed.length
	const vars=read('score-'+stages[1]+'/'+page+'.fill').vars
	for(const p of proofs){
		const v=vars.find(t=>t.kind==='stem'&&t.ref===p.stem)
		assert(v.flagOwnership.some(q=>q.index===p.index))
		assert(!v.choices.some(c=>c.count&&c.flag))
	}
	const [a,b]=stages.map(k=>read('score-'+k+'/'+page+'.evidence'))
	assert.deepEqual(a,b)
	const [initial]=pair(stages[0])
	const baseline=read('score-'+initial+'/'+page+'.evidence')
	const key=t=>JSON.stringify([t.flag,t.count,t.d,t.hollow,t.reading,t.heads])
	for(const t of baseline){
		const current=b.find(q=>q.stem===t.stem).options.map(key),prior=t.options.map(key)
		assert(prior.every(k=>current.includes(k)),page+' lost option on '+t.stem)
		counts.events++
		counts.addedOptions+=current.filter(k=>!prior.includes(k)).length
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const useInkPaths of [true,false]){
		const [old,now]=stages.map(k=>{
			const trace={flagLinks:[],ledgerIds:[]}
			const report=evalPage(page,root+'integral-'+k,trace,{useInkPaths})
			return {trace,report}
		})
		const {flagLinks:previous,...prior}=old.trace,{flagLinks:next,...current}=now.trace
		assert.deepEqual(prior,current)
		for(const k of ['bars','beams','dots','stemBeam','headStem','heads','stems','ledgers'])assert.deepEqual(old.report[k],now.report[k])
		for(const [id,k,l] of previous)assert(next.some(([i,j,n])=>i===id&&j===k&&n===l))
		assert.equal(now.report.flags.found-old.report.flags.found,changed.length)
		assert.equal(old.report.flags.fp-now.report.flags.fp,changed.length)
		if(useInkPaths){
			counts.found+=now.report.flags.found
			counts.owners+=now.report.flags.stemOk
			counts.levels+=now.report.flags.levelOk
			counts.raw+=now.report.flags.hyp
			counts.false+=now.report.flags.fp
		}
		for(const p of changed){
			const flags=next.filter(([id])=>id===p.stem)
			assert.equal(flags.length,1)
			const [,key,level]=flags[0],mark=byId.get(key)
			const h=byId.get(new Map(current.heads).get(after.relations.signals[p.index].heads[0]))
			assert(h.out.includes(key)&&h.out.includes(new Map(current.stems).get(p.stem)))
			assert.equal(level,1)
			assert(mark.cls.startsWith('flag8th'))
			if(useInkPaths)for(const edge of p.arc.arm){
				const pts=after.res.graph.edges[edge].points
				const hits=pts.filter(([x,y])=>maskAt(mark,Math.round(x),Math.round(y))).length
				assert(hits>0)
				const stem=byId.get(new Map(current.stems).get(p.stem))
				for(const [x,y] of pts)assert([mark,stem].some(n=>maskAt(n,Math.round(x),Math.round(y))))
				counts.inside+=hits
				counts.total+=pts.length
			}
		}
	}
}
console.log(counts)
