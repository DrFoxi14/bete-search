'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const eye=process.argv.includes('--pen-flag-eye'),tail=process.argv.includes('--pen-flag-tail'),fork=process.argv.includes('--pen-flag-fork')
const {candidates,apply}=require(eye?'./pen-flag-eye':tail?'./pen-flag-tail':fork?'./pen-flag-fork':'./pen-flag-return')
const root='data/int-results/',stages=eye?['pen-flag-tail','pen-flag-eye']:tail?['pen-beam-rungs','pen-flag-tail']:fork?['pen-flag-return','pen-flag-fork']:['pen-rest-walk','pen-flag-return']
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const [before,after]=stages.map(k=>read('integral-'+k+'/ladder').rows)
assert.equal(before.length,after.length)
const changes=[]
const totals=stages.map(()=>({found:0,fp:0}))
for(const [i,row] of before.entries()){
	const {missing,...key}=row
	const {missing:next,...now}=after[i]
	assert.deepEqual(key,now)
	if(next.length)assert.deepEqual(next,missing)
	else if(missing.length){
		assert.deepEqual(missing,['flag'])
		changes.push(key)
	}
}
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map((k,i)=>{
		const dir=root+'integral-'+k,trace={flagLinks:[]},e=evalPage(page,dir,trace,{useInkPaths:tail||eye})
		for(const key of ['found','fp'])totals[i][key]+=e.flags[key]
		return {trace,e,d:read('integral-'+k+'/'+page),ev:read('score-'+k+'/'+page+'.evidence')}
	})
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a.d,im)
	assert.equal(proofs.length,changes.filter(t=>t.page===page).length)
	assert.deepEqual(b.trace.flagLinks.slice(0,a.trace.flagLinks.length),a.trace.flagLinks)
	for(const k of ['heads','stems','beams','bars','headStem','stemBeam','dots','ledgers'])assert.deepEqual(b.e[k],a.e[k])
	for(const k of ['found','tp','stemOk','levelOk'])assert.equal(b.e.flags[k],a.e.flags[k]+proofs.length)
	assert.equal(b.e.flags.fp,a.e.flags.fp)
	for(const p of proofs){
		const trunk=new Map(a.trace.stems).get(p.stem)
		const ref=changes.find(q=>q.page===page&&q.stems[0]===trunk)
		assert(ref&&b.trace.flagLinks.some(([id,f,k])=>id===p.stem&&f===ref.extra&&k===1))
		for(const k of (fork?p.proof:p.edges)){
			const copy=im.v.slice()
			for(const [x,y] of a.d.res.graph.edges[k].points)copy[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v:copy}).some(q=>q.stem===p.stem))
		}
		apply(a.d,p)
		assert.equal(b.d.relations.heads.find(h=>h.id===p.head).duration,null)
		assert(b.ev.find(t=>t.stem===p.stem).options.some(q=>q.flag===1))
	}
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
	for(const t of a.ev){
		const u=b.ev.find(q=>q.stem===t.stem)
		for(const o of t.options)assert(u.options.some(q=>['count','d','flag','hollow'].every(k=>o[k]===q[k])))
	}
}
console.log({totals,recovered:changes.length})
