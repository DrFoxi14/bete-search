'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const loop=process.argv.includes('--pen-flag-row-loop')
const sharedRow=loop||process.argv.includes('--pen-flag-shared-row')
const cell=sharedRow||process.argv.includes('--pen-flag-cell')
const {candidates,apply}=require(loop?'./pen-flag-row-loop':sharedRow?'./pen-flag-shared-row':cell?'./pen-flag-cell':'./pen-flag-chain')
const {voices}=require('./score-voice-identity')
const root='data/int-results/',read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const stages=loop?['pen-flag-shared-row','pen-flag-row-loop']:sharedRow?['pen-flag-cell','pen-flag-shared-row']:cell?['pen-flag-chain','pen-flag-cell']:['pen-row-dot','pen-flag-chain'],totals=[{},{}],found=[]
assert.equal(pages.length,15)

for(const page of pages){
	const [a,b]=stages.map((k,i)=>{
		const path=root+'integral-'+k,trace={flagLinks:[],flagMisses:[]},e=evalPage(page,path,trace,{useInkPaths:true})
		for(const key of ['found','fp','stemOk','levelOk'])totals[i][key]=(totals[i][key]||0)+e.flags[key]
		assert.equal(trace.flagMisses.length,e.flags.fp)
		return {trace,e,d:read('integral-'+k+'/'+page),ev:read('score-'+k+'/'+page+'.evidence'),shared:read('score-'+k+'/'+page+'.shared')}
	})
	const [old,next]=stages.map(k=>voices(k,page))
	for(const [i,t] of old.sides.entries()){
		const q=next.sides[i]
		assert.deepEqual(q.events,t.events)
		assert.deepEqual(q.ids,t.ids)
		for(const option of t.options)assert(q.options.some(o=>JSON.stringify(o)===JSON.stringify(option)))
	}
	assert.deepEqual(a.shared,b.shared)
	for(const k of ['heads','headStem','stems','bars','dots','ledgers','beams','stemBeam'])assert.deepEqual(a.e[k],b.e[k])
	assert.equal(a.e.flags.fp,b.e.flags.fp)

	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a.d,im)
	assert.equal(b.e.flags.levelOk,a.e.flags.levelOk+proofs.length)
	const expected=a.trace.flagLinks.map(([id,f,k])=>[id,f,proofs.some(p=>p.stem===id)?1:k])
	if(cell){
		for(const k of ['tp','stemOk','found'])assert.equal(a.e.flags[k]+proofs.length,b.e.flags[k])
		assert.deepEqual(a.trace.flagLinks,b.trace.flagLinks.filter(([id])=>!proofs.some(p=>p.stem===id)))
		for(const id of a.e.flags.foundIds)assert(b.e.flags.foundIds.includes(id))
	}else{
		for(const k of ['foundIds','tp','stemOk'])assert.deepEqual(a.e.flags[k],b.e.flags[k])
		assert.deepEqual(expected,b.trace.flagLinks)
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const p of proofs){
		const stem=new Map(a.trace.stems).get(p.stem)
		const link=b.trace.flagLinks.find(t=>t[0]===p.stem)
		assert(link&&/^flag8th/.test(byId.get(link[1]).cls))
		const s=b.d.relations.stems.find(t=>t.id===p.stem)
		assert.equal(s.heads.length,1)
		const h=byId.get(new Map(b.trace.heads).get(s.heads[0]))
		assert(h.out.includes(stem)&&h.out.includes(link[1]))
		const dots=h.out.filter(i=>byId.get(i).cls==='augmentationDot').length
		const fits=o=>!o.hollow&&o.flag===1&&!o.count&&o.d===dots
		assert(!a.ev.find(t=>t.stem===p.stem).options.some(fits))
		assert(b.ev.find(t=>t.stem===p.stem).options.some(fits))
		for(const id of p.edges){
			const v=im.v.slice()
			for(const [x,y] of a.d.res.graph.edges[id].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v}).some(q=>q.stem===p.stem))
		}
		apply(a.d,p)
		found.push([page,p.stem,link[1],p.prior??0])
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
		for(const o of t.options)assert(u.options.some(q=>['count','d','flag','hollow'].every(k=>o[k]===q[k])))
	}
}
console.log({totals,found})
