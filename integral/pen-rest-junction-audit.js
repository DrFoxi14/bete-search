'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {candidates,apply}=require('./pen-rest-junction')
const stages=require('./pen-flag-stages').pair('pen-rest-junction')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const counts={rest8th:0,restQuarter:0,ablations:0}
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	if(!proofs.length){
		assert.deepEqual(a,b)
		continue
	}
	const [before,after]=stages.map(k=>evalPage(page,root+'integral-'+k,{},{useInkPaths:true}))
	for(const k of ['heads','stems','bars','headStem','flags','ledgers','dots','beams','stemBeam'])assert.deepEqual(before[k],after[k])
	const {nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const notes=nodes.filter(n=>/^(notehead|rest)/.test(n.cls)),ids=new Set()
	const g=a.res.graph,model=scores(page+'.fill')[1]
	const hits=(n,i)=>g.edges[i].points.some(([x,y])=>maskAt(n,Math.round(x),Math.round(y)))
	for(const p of proofs){
		const refs=notes.filter(n=>p.edges.every(i=>hits(n,i)))
		assert.equal(refs.length,1)
		const [n]=refs
		assert.equal(n.cls,{'pauză-optime':'rest8th','pauză-pătrime':'restQuarter'}[p.kind])
		assert(after.clefTruth.some(t=>t.staff===p.staff&&t.strict&&n.out.includes(t.gt)))
		assert(!ids.has(n.id))
		ids.add(n.id)
		assert(!a.relations.symbols.some(t=>t.edges?.length&&t.edges.every(i=>hits(n,i))))
		assert(!a.relations.heads.some(h=>maskAt(n,Math.round(h.x),Math.round(h.y))))
		for(const i of p.edges){
			const v=im.v.slice()
			for(const [x,y] of g.edges[i].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v}).some(t=>t.edges.includes(i)))
			counts.ablations++
		}
		apply(a,p)
		const sym=a.relations.symbols.at(-1)
		assert(sym.hypothesis&&sym.duration===null)
		const event=model.vars.find(t=>t.kind==='rest'&&t.ref===sym.id)
		assert.deepEqual(event.retained.map(i=>event.choices[i].reading),['rest','unassigned'])
		assert.equal(BigInt(event.choices[0].ticks)*(n.cls==='rest8th'?2n:1n),BigInt(model.unit))
		assert.equal(event.choices[1].ticks,'0')
		counts[n.cls]++
	}
	if(a.brain){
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
		console.log(prefix,k,[...now].filter(t=>!prior.has(t)))
	}
}
const [prior,current]=scores('evidence-audit')
assert.equal(current.stats.excluded,0)
for(const t of current.absent)assert(prior.absent.some(q=>q.page===t.page&&q.stem===t.stem))
console.log(counts)
