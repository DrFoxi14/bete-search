'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {candidates,apply}=require('./pen-bar-choice')
const {voices}=require('./score-voice-identity')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const stages=['pen-flag-incidence','pen-bar-choice'],totals=[{},{}],found=[]
assert.equal(pages.length,15)
assert.deepEqual(...stages.map(k=>read('integral-'+k+'/ladder')))
for(const page of pages){
	const [a,b]=stages.map((k,i)=>{
		const path=root+'integral-'+k,trace={flagLinks:[]},e=evalPage(page,path,trace,{useInkPaths:true})
		const counts={heads:e.heads.tpMain,headFP:e.heads.fp.length,stems:e.stems.found,stemFP:e.stems.fp.length,
			flags:e.flags.found,flagFP:e.flags.fp,dots:e.dots.found,dotFP:e.dots.fp,unverified:e.headStem.unverifiable}
		for(const [name,n] of Object.entries(counts))totals[i][name]=(totals[i][name]||0)+n
		return {trace,e,d:read('integral-'+k+'/'+page),ev:read('score-'+k+'/'+page+'.evidence'),shared:read('score-'+k+'/'+page+'.shared')}
	})
	assert.deepEqual(voices(stages[0],page),voices(stages[1],page))
	assert.deepEqual(a.shared,b.shared)
	for(const k of ['beams','stemBeam','ledgers'])assert.deepEqual(a.e[k],b.e[k])
	for(const k of ['bars','flags','dots']){
		assert.equal(a.e[k].found,b.e[k].found)
		assert.equal(a.e[k].tp,b.e[k].tp)
		if(k!=='bars'){
			assert.deepEqual(a.e[k].foundIds.toSorted(),b.e[k].foundIds.toSorted())
			assert(b.e[k].fp<=a.e[k].fp)
		}
	}
	for(const k of ['flagLinks','heads','stems'])assert.deepEqual(a.trace[k],b.trace[k])
	assert.deepEqual(a.e.headStem.foundIds,b.e.headStem.foundIds)
	assert.equal(a.e.headStem.wrong,b.e.headStem.wrong)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a.d,im)
	const model=read('score-'+stages[1]+'/'+page+'.fill')
	const retired=read('score-'+stages[1]+'/'+page+'.retired')
	assert.deepEqual(b.e.heads.fp,a.e.heads.fp.filter(h=>!proofs.some(p=>p.head===h.id)))
	assert.deepEqual(b.e.stems.fp,a.e.stems.fp.filter(s=>!proofs.some(p=>p.stem===s.id)))
	for(const p of proofs){
		assert(a.e.heads.fp.some(h=>h.id===p.head)&&a.e.stems.fp.some(s=>s.id===p.stem))
		assert(!a.e.bars.fp.some(t=>t.id===p.bar))
		assert(model.open.some(t=>t.reason==='bar-or-note'&&t.ref===p.bar))
		assert.deepEqual(retired.find(t=>t.bar===p.bar).event,a.ev.find(t=>t.stem===p.stem))
		for(const id of p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.d.res.graph.edges[id].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v}).some(q=>q.stem===p.stem))
		}
		apply(a.d,p)
		found.push([page,p.bar,p.stem,p.head])
	}
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
	for(const t of a.ev){
		const u=b.ev.find(q=>q.stem===t.stem)
		if(proofs.some(p=>p.stem===t.stem)){assert(!u);continue}
		assert.equal(u.duration,null)
		for(const o of t.options)assert(u.options.some(q=>['count','d','flag','hollow'].every(k=>o[k]===q[k])))
	}
}
console.log({totals,found})
