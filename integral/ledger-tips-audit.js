'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages}=require('./beam-stages').select('ledger-tips')
const root='data/int-results/'
const [before,after]=stages.map(s=>require('../'+root+'dot-ink-'+s+'.json'))
const [a,b]=stages.map(s=>require('../'+root+'dot-ownership-'+s+'.json'))
assert.deepEqual(a.duplicates,b.duplicates)
assert.deepEqual(a.hits,b.hits)
assert.deepEqual(a.miss,b.miss)
let partitioned=0,retired=0,hits=0,samples=0
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input}
	})
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const r=next.input.relations,removed=[]
	for(const [i,t] of r.signals.entries()){
		if(t.inkPartition){
			const {head,split}=t.inkPartition,owner=new Map(old.trace.heads).get(head)
			assert.equal(t.kind,'punct-ambiguu')
			const rec=before.report.find(q=>q.page===page&&q.index===i)
			const ids=new Set()
			for(const item of rec.items){
				const [e]=r.unexplained.find(u=>u.kind===item.kind&&u.id===item.id).edges
				assert.notEqual(split.dot.includes(e),split.carrier.includes(e))
				assert.equal(item.hits.length,1)
				const [n]=item.hits
				assert.equal(n.cls,split.dot.includes(e)?'augmentationDot':'legerLine')
				assert(byId.get(n.id).in.includes(owner)&&byId.get(owner).out.includes(n.id))
				ids.add(n.id)
			}
			assert.equal(ids.size,2)
			delete t.inkPartition
			partitioned++
		}
		if(t.kind!=='capăt-de-linie-ambiguu')continue
		const rec=before.report.find(q=>q.page===page&&q.index===i)
		assert.equal(rec.items.length,2)
		const owner=new Map(old.trace.heads).get(t.proof.head)
		const refs=new Set()
		for(const item of rec.items){
			assert.equal(item.kind,'trăsătură')
			assert.equal(item.hits.length,1)
			const [n]=item.hits
			assert.equal(n.cls,'legerLine')
			assert(byId.get(n.id).in.includes(owner)&&byId.get(owner).out.includes(n.id))
			refs.add(n.id)
			hits+=n.count
			samples+=item.samples
		}
		assert.equal(refs.size,1)
		removed.push(i)
		r.signals[i]=t.before
	}
	assert.deepEqual(next.input,old.input)
	assert.deepEqual(next.trace,old.trace)
	const n=removed.length
	assert.deepEqual(after.report.filter(t=>t.page===page),before.report.filter(t=>t.page===page&&!removed.includes(t.index)))
	const priorIndices=old.input.relations.signals.map((t,i)=>t.kind==='punct-ambiguu'?i:null).filter(i=>i!=null)
	const remaining=priorIndices.filter(i=>!removed.includes(i))
	for(const q of a.report.filter(t=>t.page===page)){
		const signals=q.signals.map(j=>remaining.indexOf(priorIndices[j]))
		assert(!signals.includes(-1))
		assert.deepEqual(b.report.find(t=>t.page===page&&t.id===q.id),{...q,signals})
	}
	const d=old.e.dots,e=next.e.dots
	assert.deepEqual(e,{...d,hyp:d.hyp-n,fp:d.fp-n,fpSrc:e.fpSrc})
	assert.deepEqual(next.e,{...old.e,dots:e})
	retired+=n
}
assert(retired&&partitioned)
assert.equal(before.counts.noDotMask-after.counts.noDotMask,retired)
assert.equal(a.totals.strict,b.totals.strict)
console.log({partitioned,retired,hits,samples,...b.totals})
