'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {compare}=require('./score-sequence-reference')
const {candidates,apply}=require('./pen-curl-levels')
const {pixels}=require('./gap-mass')
const root='data/int-results/',totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const [a,b]=['row-curl','curl-levels'].map((name,i)=>{
		const dir=root+'integral-pen-'+name,trace={flagLinks:[]}
		const e=evalPage(page,dir,trace,{useInkPaths:true})
		const d=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
		const read=k=>JSON.parse(fs.readFileSync(root+'score-pen-'+name+'/'+page+'.'+k+'.json'))
		const m=read('fill'),checks=compare(d,trace,gt,m,read('voices'),read('ordered'),{chords:true})
		for(const k of ['found','fp','stemOk','levelOk'])totals[i][k]=(totals[i][k]||0)+e.flags[k]
		totals[i].sides=(totals[i].sides||0)+checks.filter(t=>t.matches.length).length
		return {trace,e,d,m,checks}
	})
	const proofs=candidates(a.d,im)
	for(const key of ['heads','stems','beams','headStem','stemBeam','bars','ledgers','dots'])assert.deepEqual(a.e[key],b.e[key])
	assert.equal(a.e.flags.fp,b.e.flags.fp)
	assert.equal(b.e.flags.found,a.e.flags.found+proofs.reduce((sum,p)=>sum+p.paths.length-Number(!!p.prior),0))
	for(const id of a.e.flags.foundIds)assert(b.e.flags.foundIds.includes(id))
	for(const old of a.checks)for(const match of old.matches){
		const now=b.checks.find(q=>q.staff===old.staff&&q.bars.join()===old.bars.join())
		assert(now.matches.some(q=>JSON.stringify(q.ids)===JSON.stringify(match.ids)&&q.ticks===match.ticks&&q.staff===match.staff))
	}
	for(const p of proofs){
		const signal=b.d.relations.signals.find(t=>t.source==='pen-curl-levels'&&t.stems.includes(p.stem)&&t.history)
		assert.deepEqual(signal.history.signal,a.d.relations.signals.find(t=>t.kind==='steag-ambiguu'&&t.stems.includes(p.stem)))
		const h=gt.byId.get(new Map(b.trace.heads).get(p.head))
		assert(h.out.includes(new Map(b.trace.stems).get(p.stem)))
		const v=b.m.vars.find(t=>t.kind==='stem'&&t.ref===p.stem)
		assert.equal(v.duration,null)
		assert(v.retained.some(i=>!v.choices[i].flag))
		const refs=b.trace.flagLinks.filter(([id])=>id===p.stem)
		assert.equal(refs.length,p.paths.length)
		for(const [i] of p.paths.entries()){
			const matches=refs.filter(([,id,k])=>k===i+1&&h.out.includes(id))
			assert.equal(matches.length,1)
			assert(gt.byId.get(matches[0][1]).cls.startsWith(i?'flag16th':'flag8th'))
			assert(v.retained.some(j=>v.choices[j].flag===i+1))
		}
		const g=a.d.res.graph
		const erase=pts=>{
			const ink=im.v.slice()
			for(const [x,y] of pts)ink[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v:ink}).some(t=>t.stem===p.stem))
		}
		for(const k of p.edges)erase(g.edges[k].points)
		if(p.mass!=null)erase(pixels(g.masses[p.mass]))
	}
	for(const p of proofs)apply(a.d,p)
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
}
console.log(totals)
