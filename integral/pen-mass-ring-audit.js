'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {candidates,apply}=require('./pen-mass-ring')
const {voices}=require('./score-voice-identity')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const stages=['pen-ledger-ring','pen-mass-ring'],totals=[{},{}],found=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map((k,i)=>{
		const path=root+'integral-'+k,trace={flagLinks:[],ledgerIds:[]},e=evalPage(page,path,trace,{useInkPaths:true})
		const counts={ledgers:e.ledgers.found,ledgerFP:e.ledgers.fp.length,heads:e.heads.tpMain,headFP:e.heads.fp.length,stems:e.stems.found,stemFP:e.stems.fp.length,
			flags:e.flags.found,flagFP:e.flags.fp,dots:e.dots.found,dotFP:e.dots.fp,unverified:e.headStem.unverifiable}
		for(const [name,n] of Object.entries(counts))totals[i][name]=(totals[i][name]||0)+n
		return {trace,e,d:read('integral-'+k+'/'+page),ev:read('score-'+k+'/'+page+'.evidence'),shared:read('score-'+k+'/'+page+'.shared')}
	})
	assert.deepEqual(voices(stages[0],page),voices(stages[1],page))
	assert.deepEqual(a.shared,b.shared)
	for(const k of ['beams','ledgers','dots','flags'])assert.deepEqual(a.e[k],b.e[k])
	for(const k of ['heads','stems']){
		for(const [id,ref] of a.trace[k])assert.equal(new Map(b.trace[k]).get(id),ref)
		for(const t of b.e[k].fp)assert(a.e[k].fp.some(q=>q.id===t.id))
	}
	for(const k of ['headStem','stemBeam']){
		assert.equal(a.e[k].wrong,b.e[k].wrong)
		assert(b.e[k].unverifiable<=a.e[k].unverifiable)
		for(const id of a.e[k].foundIds)assert(b.e[k].foundIds.includes(id))
	}
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a.d,im)
	assert.equal(b.e.headStem.recalled,a.e.headStem.recalled+proofs.length)
	const {byId}=require('../tools/muscima/mung').parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const p of proofs){
		for(const id of p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.d.res.graph.edges[id].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v}).some(q=>q.face===p.face))
		}
		apply(a.d,p)
		const r=a.d.relations,s=r.stems.find(t=>t.id===r.signals.at(-1).stems[0]),h=r.heads.find(q=>q.id===s.heads[0])
		const head=byId.get(new Map(b.trace.heads).get(h.id)),stem=new Map(b.trace.stems).get(s.id)
		assert.equal(head.cls,'noteheadHalf')
		assert(head.out.includes(stem))
		assert.equal(h.duration,null)
		const event=b.ev.find(t=>t.stem===s.id)
		assert.equal(event.duration,null)
		const dots=head.out.filter(i=>byId.get(i).cls==='augmentationDot').length
		assert(event.options.some(o=>o.hollow&&o.d===dots&&!o.flag&&!o.count))
		found.push([page,head.id,stem])
	}
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
	for(const t of a.ev){
		const u=b.ev.find(q=>q.stem===t.stem)
		for(const o of t.options)assert(u.options.some(q=>['count','d','flag','hollow','reading'].every(k=>o[k]===q[k])))
	}
}
console.log({totals,found})
