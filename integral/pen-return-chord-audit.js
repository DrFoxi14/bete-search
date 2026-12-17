'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const stage=process.argv[2]||'pen-return-chord'
assert(['pen-return-chord','pen-ledger-chord'].includes(stage))
const {candidates,apply}=require('./'+stage)
const stages=require('./pen-flag-stages').pair(stage)
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json'))
const scores=k=>stages.map(stage=>read('score-'+stage+'/'+k))
const counts={pages:0,chords:0,heads:0,interruptions:0}
assert.equal(pages.length,15)
for(const page of pages){
	counts.pages++
	const [a,b]=stages.map(k=>read('integral-'+k+'/'+page))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(a,im)
	if(!proofs.length){
		assert.deepEqual(a,b)
		continue
	}
	const [prev,next]=stages.map(k=>{
		const t={ledgerIds:[]},m=evalPage(page,root+'integral-'+k,t)
		return {t,m}
	})
	for(const k of ['heads','stems','beams']){
		assert.deepEqual(prev.m[k].fp,next.m[k].fp)
		const map=new Map(next.t[k])
		for(const [id,n] of prev.t[k])assert.deepEqual(map.get(id),n)
	}
	assert.deepEqual(prev.m.ledgers.fp,next.m.ledgers.fp)
	for(const id of prev.t.ledgerIds)assert(next.t.ledgerIds.includes(id))
	const gained=next.t.ledgerIds.filter(i=>!prev.t.ledgerIds.includes(i))
	assert.equal(gained.length,stage==='pen-ledger-chord'?proofs.length:0)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const [,model]=scores(page+'.fill')
	const r=b.relations
	for(const p of proofs){
		const signal=r.signals.find(t=>t.source===stage&&t.proof.line===p.line)
		assert.deepEqual(signal.proof,p)
		const stem=signal.stems[0],gt=new Map(next.t.stems).get(stem)
		assert(gt!==undefined&&!prev.t.stems.some(([,n])=>n===gt))
		const ref=byId.get(gt)
		const found=[]
		for(const id of signal.heads){
			const h=r.heads.find(q=>q.id===id)
			assert(h.hypothesis&&h.duration===null&&h.pos===null)
			const n=byId.get(new Map(next.t.heads).get(id))
			assert(n&&n.out.includes(gt)&&maskAt(n,Math.round(h.x),Math.round(h.y)))
			assert(!prev.t.heads.some(([,i])=>i===n.id))
			assert(next.m.clefTruth.some(t=>t.strict&&t.staff===p.staff&&n.out.includes(t.gt)))
			assert(r.links.headStem.some(t=>t.headId===id&&t.stemId===stem))
			found.push(n.id)
			counts.heads++
		}
		if(p.strokes)assert(gained.some(i=>byId.get(found.at(-1)).out.includes(i)))
		assert.deepEqual(found.sort(),[...ref.in].sort())
		const v=model.vars.find(t=>t.kind==='stem'&&t.ref===stem)
		assert.deepEqual(v.heads,signal.heads)
		assert.equal(v.duration,null)
		assert(v.retained.some(i=>v.choices[i].hollow===found.every(id=>byId.get(id).cls==='noteheadHalf')))
		for(const i of p.edges){
			const ink=im.v.slice()
			for(const [x,y] of a.res.graph.edges[i].points)ink[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a,{...im,v:ink}).some(q=>q.line===p.line))
			counts.interruptions++
		}
		counts.chords++
	}
	for(const p of proofs)apply(a,p)
	if(a.brain){
		a.priorBrain=a.brain
		delete a.brain
	}
	assert.deepEqual(a,b)
	assert.deepEqual(candidates(a,im),[])
}
for(const prefix of ['','system-bars-','flag-trial-']){
	const [old,current]=scores(prefix+'local-audit')
	const key=t=>[t.page,t.staff,...t.bars].join('/')
	for(const k of ['local','parallel','uniform']){
		const hits=a=>new Set(a.reports.filter(t=>t[k].hit).map(key))
		const prior=hits(old),now=hits(current)
		for(const id of prior)assert(now.has(id),id)
		console.log(prefix,k,prior.size,now.size)
	}
}
console.log(counts)
