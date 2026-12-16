'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {candidates,apply}=require('./pen-flag-triangle')
const root='data/int-results/',totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const [a,b]=['port-path','flag-triangle'].map((name,i)=>{
		const dir=root+'integral-pen-'+name,trace={flagLinks:[]}
		const e=evalPage(page,dir,trace,{useInkPaths:true})
		const d=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
		const stage=i?name:'quarter-fork'
		const m=JSON.parse(fs.readFileSync(root+'score-pen-'+stage+'/'+page+'.fill.json'))
		for(const key of ['found','fp','stemOk','levelOk'])totals[i][key]=(totals[i][key]||0)+e.flags[key]
		return {trace,e,d,m}
	})
	const proofs=candidates(a.d,im)
	for(const key of ['heads','stems','headStem','beams','stemBeam','dots','bars','ledgers'])assert.deepEqual(a.e[key],b.e[key])
	assert.equal(a.e.flags.fp,b.e.flags.fp)
	assert.equal(b.e.flags.found,a.e.flags.found+proofs.length)
	for(const id of a.e.flags.foundIds)assert(b.e.flags.foundIds.includes(id))
	for(const p of proofs){
		const h=gt.byId.get(new Map(b.trace.heads).get(p.head))
		assert(h.out.includes(new Map(b.trace.stems).get(p.stem)))
		for(const level of [1,2]){
			const links=b.trace.flagLinks.filter(([s,id,n])=>s===p.stem&&level===n&&h.out.includes(id))
			assert.equal(links.length,1)
			assert(gt.byId.get(links[0][1]).cls.startsWith(level===1?'flag8th':'flag16th'))
		}
		for(const ids of [[p.inner],p.outer]){
			const v=im.v.slice()
			for(const i of ids)for(const [x,y] of a.d.res.graph.edges[i].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v}).some(t=>t.stem===p.stem))
		}
		const t=b.m.vars.find(t=>t.kind==='stem'&&t.ref===p.stem)
		assert(t.retained.some(i=>t.choices[i].flag===2))
		apply(a.d,p)
	}
	if(proofs.length&&a.d.brain){
		assert(!a.d.priorBrain)
		a.d.priorBrain=a.d.brain
		delete a.d.brain
	}
	assert.deepEqual(a.d,b.d)
	assert.equal(a.m.unit,b.m.unit)
	assert.equal(a.m.vars.length,b.m.vars.length)
	for(const [i,t] of a.m.vars.entries()){
		const q=b.m.vars[i]
		assert.equal(q.ref,t.ref)
		assert.equal(q.kind,t.kind)
		for(const j of t.retained)assert(q.retained.some(k=>require('node:util').isDeepStrictEqual(q.choices[k],t.choices[j])))
	}
}
console.log(totals)
