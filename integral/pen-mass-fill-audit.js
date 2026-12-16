'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {candidates,apply}=require('./pen-mass-fill')
const {voices}=require('./score-voice-identity')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const stages=['pen-mass-ring','pen-mass-fill'],totals=[{},{}],found=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map((k,i)=>{
		const path=root+'integral-'+k,trace={flagLinks:[],ledgerIds:[]},e=evalPage(page,path,trace,{useInkPaths:true})
		const counts={ledgers:e.ledgers.found,ledgerFP:e.ledgers.fp.length,heads:e.heads.tpMain,headFP:e.heads.fp.length,stems:e.stems.found,stemFP:e.stems.fp.length,
			flags:e.flags.found,flagFP:e.flags.fp,dots:e.dots.found,dotFP:e.dots.fp,unverified:e.headStem.unverifiable}
		for(const [name,n] of Object.entries(counts))totals[i][name]=(totals[i][name]||0)+n
		return {trace,e,d:read('integral-'+k+'/'+page),ev:read('score-'+k+'/'+page+'.evidence'),shared:read('score-'+k+'/'+page+'.shared')}
	})
	assert.deepEqual(a.shared,b.shared)
	assert.deepEqual(a.trace,b.trace)
	for(const k of ['bars','beams','ledgers','dots','flags','stems','headStem','stemBeam'])assert.deepEqual(a.e[k],b.e[k])
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a.d,im)
	const {byId}=require('../tools/muscima/mung').parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const [old,next]=stages.map(k=>voices(k,page))
	for(const [i,t] of old.sides.entries()){
		const q=next.sides[i]
		assert.deepEqual(q.events,t.events)
		assert.deepEqual(q.ids,t.ids)
		for(const option of t.options)assert(q.options.some(o=>JSON.stringify(o)===JSON.stringify(option)))
	}
	for(const p of proofs){
		for(const id of p.contour){
			const v=im.v.slice()
			for(const [x,y] of a.d.res.graph.edges[id].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v}).some(q=>q.head===p.head&&q.contour.includes(id)))
		}
		const head=byId.get(new Map(b.trace.heads).get(p.head)),stem=new Map(b.trace.stems).get(p.stem)
		assert.equal(head.cls,'noteheadHalf')
		assert(head.out.includes(stem))
		const dots=head.out.filter(i=>byId.get(i).cls==='augmentationDot').length
		const fits=o=>o.hollow&&o.d===dots&&!o.flag&&!o.count&&o.reading!=='unassigned'
		assert(!a.ev.find(t=>t.stem===p.stem).options.some(fits))
		const event=b.ev.find(t=>t.stem===p.stem)
		assert(event.options.some(fits))
		assert.equal(event.duration,null)
		apply(a.d,p)
		assert.equal(a.d.relations.heads.find(h=>h.id===p.head).duration,null)
		found.push([page,head.id,stem,dots])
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
