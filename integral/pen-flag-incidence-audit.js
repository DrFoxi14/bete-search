'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-flag-incidence')
const {voices}=require('./score-voice-identity')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const stages=['pen-flag-eye','pen-flag-incidence'],totals=[{},{}],found=[]
assert.equal(pages.length,15)
assert.deepEqual(...stages.map(k=>read('integral-'+k+'/ladder')))
for(const page of pages){
	const [a,b]=stages.map((k,i)=>{
		const path=root+'integral-'+k,trace={flagLinks:[],flagMisses:[]},e=evalPage(page,path,trace,{useInkPaths:true})
		for(const key of ['found','fp','stemOk','levelOk'])totals[i][key]=(totals[i][key]||0)+e.flags[key]
		assert.equal(trace.flagMisses.length,e.flags.fp)
		return {trace,e,d:read('integral-'+k+'/'+page),ev:read('score-'+k+'/'+page+'.evidence'),shared:read('score-'+k+'/'+page+'.shared')}
	})
	assert.deepEqual(voices(stages[0],page),voices(stages[1],page))
	assert.deepEqual(a.shared,b.shared)
	for(const k of ['heads','headStem','stems','bars','dots','ledgers','beams','stemBeam'])assert.deepEqual(a.e[k],b.e[k])
	for(const k of ['foundIds','tp','stemOk','levelOk'])assert.deepEqual(a.e.flags[k],b.e.flags[k])
	assert.deepEqual(a.trace.flagLinks,b.trace.flagLinks)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a.d,im)
	assert.equal(b.e.flags.fp,a.e.flags.fp-proofs.length)
	const flags=a.d.relations.signals.filter(t=>t.kind==='steag-ambiguu')
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const p of proofs){
		const index=flags.findIndex(t=>t.stems.includes(p.stem))
		const miss=a.trace.flagMisses.find(m=>m.index===index)
		assert(miss)
		const stem=new Map(a.trace.stems).get(p.stem)
		const owners=nodes.filter(n=>/^notehead/.test(n.cls)&&n.out.includes(stem))
		assert(owners.length&&owners.every(n=>n.out.some(i=>byId.get(i).cls==='beam')&&!n.out.some(i=>/^flag/.test(byId.get(i).cls))))
		for(const id of p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.d.res.graph.edges[id].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v}).some(q=>q.stem===p.stem))
		}
		apply(a.d,p)
		found.push([page,p.stem,p.reason,miss.src])
	}
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
	for(const t of a.ev){
		const u=b.ev.find(q=>q.stem===t.stem)
		assert.equal(u.duration,null)
		const retired=proofs.some(p=>p.stem===t.stem)
		if(retired)assert(!u.options.some(q=>q.flag))
		for(const o of t.options)if(!retired||!o.flag)assert(u.options.some(q=>['count','d','flag','hollow'].every(k=>o[k]===q[k])))
	}
}
console.log({totals,found})
