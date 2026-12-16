'use strict'
const assert=require('assert/strict')
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt,maskDist}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {sampled}=require('./anchor-cycle')
const {stages}=require('./beam-stages').select('ledger-cross')
const root='data/int-results/'
const [before,after]=stages.map(s=>require('../'+root+'dot-ownership-'+s+'.json'))
const normalize=report=>report.map(({signals,...q})=>({...q,count:signals.length}))
assert.deepEqual(normalize(after.report),normalize(before.report))
assert.deepEqual(before.duplicates,after.duplicates)
const report=[],collisions=[],strokes=[]
for(const page of pages){
	const [old,next]=stages.map(s=>{
		const dir=root+'integral-'+s,trace={},e=evalPage(page,dir,trace)
		return {trace,e,input:JSON.parse(fs.readFileSync(dir+'/'+page+'.json'))}
	})
	const {nodes,byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const {relations:r,res:{graph:g}}=next.input
	const points=id=>sampled(g.edges.find(e=>e.id===id)).points.map(p=>p.map(Math.round))
	const hit=(n,p)=>maskAt(n,...p)
	const changes=r.signals.filter(t=>t.kind==='contact-ambiguu')
	for(const t of changes){
		const p=t.proof,h=byId.get(new Map(old.trace.heads).get(p.head))
		assert(h.out.includes(new Map(old.trace.stems).get(p.stem)))
		const pts=p.edges.flatMap(points),arm=points(p.arm),contact=points(p.contact)
		const unique=(cls,ps)=>{
			const matches=nodes.filter(n=>n.cls===cls&&ps.some(q=>hit(n,q)))
			assert.equal(matches.length,1)
			const [n]=matches
			assert(h.out.includes(n.id)&&n.in.includes(h.id))
			assert(ps.every(q=>hit(n,q)))
			return n
		}
		const cross=unique('accidentalDoubleSharp',pts),ledger=unique('legerLine',arm)
		assert(contact.every(q=>hit(cross,q)||hit(ledger,q)))
		assert(!nodes.some(n=>n.cls==='augmentationDot'&&pts.some(q=>hit(n,q))))
		report.push({page,head:h.id,cross:cross.id,ledger:ledger.id,samples:pts.length,arm:arm.length,contact:contact.length})
		assert.equal(r.signals[p.signal],t)
		r.signals[p.signal]=t.before
	}
	assert.deepEqual(next.input,old.input)
	assert.deepEqual(next.trace,old.trace)
	const a=old.e.dots,b=next.e.dots
	assert.deepEqual(next.e,{...old.e,dots:{...a,fpSrc:b.fpSrc,fp:a.fp-changes.length,hyp:a.hyp-changes.length}})
	if(!changes.length)assert.deepEqual(a.fpSrc,b.fpSrc)
	// Replay the original evaluator's search radius solely to audit ID collisions.
	const dots=nodes.filter(n=>n.cls==='augmentationDot')
	for(const t of r.signals.filter(t=>t.kind==='punct-ambiguu')){
		for(const i of t.items.filter(i=>i.kind==='trăsătură')){
			const m=g.masses.find(m=>m.id===i.id)
			const u=r.unexplained.find(q=>q.id===i.id&&q.kind===i.kind)
			const pts=u.edges.flatMap(points)
			const refs=dots.filter(n=>pts.some(p=>hit(n,p))).map(n=>n.id)
			strokes.push({page,id:i.id,refs})
			if(!m)continue
			assert(!dots.some(n=>maskDist(n,m.x,m.y,2)<=2))
			collisions.push({page,id:i.id,refs})
		}
	}
}
assert(report.length)
assert.deepEqual(after.totals,{...before.totals,fp:before.totals.fp-report.length})
fs.writeFileSync(root+'ledger-cross.json',JSON.stringify({report,collisions,strokes},null,'\t'))
console.log({report,collisions,items:strokes.length,dotInk:strokes.filter(t=>t.refs.length),...after.totals})
