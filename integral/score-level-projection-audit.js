'use strict'
const assert=require('node:assert/strict')
const {isDeepStrictEqual:same}=require('node:util')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {compile}=require('./score-system')
const {candidates,apply}=require('./score-level-projection')
const dirs=require('./pen-flag-stages').pair('pen-level-projection').map(k=>'data/int-results/integral-'+k)
let groups=0,changes=0
for(const page of pages){
	const [a,b]=dirs.map(d=>JSON.parse(fs.readFileSync(d+'/'+page+'.json')))
	const ps=candidates(a),m=compile(a,true,true)
	for(const args of [[false,false],[true,false],[true,true]])
		assert(same(compile(a,...args),compile(b,...args)),page+' domain')
	for(const p of ps){
		const picks=new Map()
		for(const {kind,ref,pick} of p.witness){
			const i=m.vars.findIndex(v=>v.kind===kind&&v.ref===ref)
			const q=m.vars[i].choices[pick]
			assert(!picks.has(i))
			picks.set(i,pick)
			if(kind==='beam')assert(q.take===1&&q.omitStem===undefined&&!q.splice&&!q.acrossPaper)
			else{
				const s=b.relations.stems.find(s=>s.id===ref)
				assert(q.count===s.beamCount&&q.count===s.beams.length&&!q.flag&&!q.unlinked&&!q.revise?.length)
			}
		}
		for(const row of m.rows){
			if(row.kind!=='incidence'||!row.terms.some(t=>picks.has(t.id)))continue
			assert(row.terms.every(t=>picks.has(t.id)))
			assert.equal(row.terms.reduce((n,t)=>n+t.values[picks.get(t.id)],0n),row.target)
		}
		apply(a,p)
		groups++
		changes+=p.changes.length
	}
	if(ps.length&&a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert(same(JSON.parse(JSON.stringify(a)),b),page+' replay')
	assert.equal(candidates(b).length,0)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const useInkPaths of [false,true]){
		const trace={}
		const old=evalPage(page,dirs[0],{}, {useInkPaths})
		const next=evalPage(page,dirs[1],trace,{useInkPaths})
		assert.deepEqual(next.stemBeam,old.stemBeam)
		for(const p of ps)for(const c of p.changes){
			const stem=byId.get(new Map(trace.stems).get(c.stem))
			const heads=stem.in.map(i=>byId.get(i)).filter(n=>n.cls.startsWith('notehead'))
			const beams=new Set(heads.flatMap(h=>h.out.filter(i=>byId.get(i).cls==='beam')))
			assert.equal(c.count,beams.size,page+' stem '+c.stem)
		}
	}
}
console.log({pages:pages.length,groups,changes})
