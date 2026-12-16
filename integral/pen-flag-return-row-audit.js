'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {isDeepStrictEqual}=require('node:util')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {compare}=require('./score-sequence-reference')
const {pixels}=require('./gap-mass')
const {candidates,apply}=require('./pen-flag-return-row')
const root='data/int-results/',totals=[{},{}]
assert.equal(pages.length,15)
for(const page of pages){
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const [a,b]=['flag-triangle','flag-return-row'].map((name,i)=>{
		const dir=root+'integral-pen-'+name,trace={flagLinks:[]}
		const e=evalPage(page,dir,trace,{useInkPaths:true})
		const d=JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))
		const read=k=>JSON.parse(fs.readFileSync(root+'score-pen-'+name+'/'+page+'.'+k+'.json'))
		const m=read('fill'),checks=compare(d,trace,gt,m,read('voices'),read('ordered'),{chords:true})
		for(const [k,n] of Object.entries({heads:e.heads.tpMain,headFP:e.heads.fp.length,flags:e.flags.found,flagFP:e.flags.fp,
			stemOk:e.flags.stemOk,levelOk:e.flags.levelOk,links:e.headStem.recalled,wrong:e.headStem.wrong,
			sides:checks.filter(q=>q.matches.length).length}))totals[i][k]=(totals[i][k]||0)+n
		return {trace,e,d,m,checks}
	})
	const proofs=candidates(a.d,im)
	for(const key of ['stems','beams','stemBeam','dots','bars','ledgers'])assert.deepEqual(a.e[key],b.e[key])
	for(const key of ['heads','stems','beams'])for(const [id,ref] of a.trace[key])assert.deepEqual(new Map(b.trace[key]).get(id),ref)
	assert.equal(a.e.headStem.wrong,b.e.headStem.wrong)
	assert.equal(a.e.headStem.recalled,b.e.headStem.recalled)
	assert.equal(a.e.heads.tpMain,b.e.heads.tpMain)
	assert.equal(a.e.heads.fp.length,b.e.heads.fp.length+proofs.length)
	assert.equal(a.e.flags.fp,b.e.flags.fp)
	assert.equal(b.e.flags.found,a.e.flags.found+proofs.length)
	for(const id of a.e.flags.foundIds)assert(b.e.flags.foundIds.includes(id))
	for(const old of a.checks)for(const match of old.matches){
		assert(b.checks[old.side].matches.some(q=>isDeepStrictEqual(q.ids,match.ids)&&q.ticks===match.ticks&&q.staff===match.staff))
	}
	for(const p of proofs){
		const h=gt.byId.get(new Map(b.trace.heads).get(p.head))
		assert(h.out.includes(new Map(b.trace.stems).get(p.stem)))
		const outer=b.trace.flagLinks.filter(([s,id,n])=>s===p.stem&&n===1&&h.out.includes(id))
		assert.equal(outer.length,1)
		assert(gt.byId.get(outer[0][1]).cls.startsWith('flag8th'))
		const pts=pixels(a.d.res.graph.masses[p.mass])
		const hits=gt.nodes.filter(t=>/^(flag|notehead)/.test(t.cls)&&pts.some(([x,y])=>maskAt(t,x,y)))
		assert.equal(hits.length,1)
		assert(hits[0].cls.startsWith('flag16th')&&h.out.includes(hits[0].id))
		for(const path of [pts,...p.edges.map(i=>a.d.res.graph.edges[i].points)]){
			const v=im.v.slice()
			for(const [x,y] of path)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.d,{...im,v}).some(t=>t.stem===p.stem))
		}
		const t=b.m.vars.find(t=>t.kind==='stem'&&t.ref===p.stem)
		assert(t.retained.some(i=>t.choices[i].flag===2&&t.choices[i].innerMass===p.mass))
		assert.deepEqual(t.heads,[p.head])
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
		for(const j of t.retained)assert(q.retained.some(k=>isDeepStrictEqual(
			{heads:t.heads,...t.choices[j]},{heads:q.heads,...q.choices[k]})))
	}
}
console.log(totals)
