'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-beam-splice')
const stages=require('./pen-flag-stages').pair('pen-beam-splice')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const paths=[],gains=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	const trace={}
	if(proofs.length)evalPage(page,root+'integral-'+stages[1],trace,{useInkPaths:true})
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const H=new Map(trace.heads),S=new Map(trace.stems),B=new Map(trace.beams)
	const [old,current]=scores(page+'.evidence')
	for(const t of old){
		const after=current.find(z=>z.stem===t.stem)
		for(const q of t.options)assert(after.options.some(o=>['count','d','flag','hollow','reading','unlinked'].every(k=>o[k]===q[k])))
	}
	for(const p of proofs){
		const g=a.res.graph
		for(const id of p.edges){
			const e=g.edges[id],prior=e.lineIds
			e.lineIds=[]
			assert(!candidates(a,im).some(q=>q.stem===p.stem))
			e.lineIds=prior
		}
		apply(a,p)
		const {family,heads}=a.relations.signals.at(-1)
		const notes=heads.map(i=>byId.get(H.get(i)))
		assert(notes.every(n=>n.out.includes(S.get(p.stem))))
		const matches=family.filter(i=>B.get(i)?.some(k=>notes.every(n=>n.out.includes(k))))
		assert.equal(matches.length,1)
		const m=scores(page+'.fill')[1]
		const s=m.vars.find(t=>t.kind==='stem'&&t.ref===p.stem)
		const choices=s.retained.map(i=>s.choices[i])
		assert(choices.some(t=>!t.count)&&choices.some(t=>t.unlinked&&t.count===1))
		for(const id of family){
			const beam=m.vars.find(t=>t.kind==='beam'&&t.ref===id)
			assert(beam.retained.some(i=>beam.choices[i].splice?.includes(p.stem)))
		}
		const model=scores(page+'.systemBars')[1].model
		const side=model.sides.find(t=>t.events.includes(m.vars.indexOf(s)))
		const assignments=side.options.map(o=>{
			const selected=side.ids.filter((id,j)=>m.vars[id].choices[o.picks[j]].splice?.includes(p.stem))
			const q=s.choices[o.picks[side.ids.indexOf(m.vars.indexOf(s))]]
			assert.equal(selected.length,q.count)
			return {ticks:o.ticks,beams:selected.map(id=>m.vars[id].ref)}
		})
		assert(assignments.some(t=>!t.beams.length))
		assert(assignments.some(t=>t.beams.length===1&&t.beams[0]===matches[0]))
		paths.push({page,...p,family,matches,assignments})
	}
	if(proofs.length&&a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	assert.deepEqual(candidates(a,im),[])
}
for(const prefix of ['','system-bars-']){
	const [old,current]=scores(prefix+'local-audit')
	const key=t=>[t.page,t.staff,...t.bars].join('/')
	for(const k of ['local','parallel','uniform']){
		const hits=a=>new Set(a.reports.filter(t=>t[k].hit).map(key))
		const prior=hits(old),now=hits(current)
		for(const id of prior)assert(now.has(id),id)
		gains.push({prefix,k,newHits:[...now].filter(t=>!prior.has(t))})
	}
}
console.log(JSON.stringify({paths,gains}))
fs.writeFileSync(root+'score-pen-beam-splice/splice-audit.json',JSON.stringify({paths,gains}))
