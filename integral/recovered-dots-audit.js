'use strict'
const assert=require('assert/strict')
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {stages}=require('./beam-stages').select('recovered-dots')
const root='data/int-results/'
const [before,after]=stages.map(s=>require('../'+root+'dot-ownership-'+s+'.json'))
assert.deepEqual(after.duplicates,before.duplicates)
assert.deepEqual(after.fpSources,before.fpSources)
let added=0,pixels=0,hits=0
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input}
	})
	const changes=next.input.relations.signals.splice(old.input.relations.signals.length)
	assert.deepEqual(next.input,old.input)
	assert.deepEqual(next.trace,old.trace)
	const a=old.e.dots,b=next.e.dots
	const newIds=b.foundIds.filter(i=>!a.foundIds.includes(i))
	assert.equal(newIds.length,changes.reduce((n,t)=>n+t.dots,0))
	assert.deepEqual(b,{...a,foundIds:[...a.foundIds,...newIds],found:a.found+newIds.length,hyp:a.hyp+changes.length,tp:a.tp+changes.length})
	assert.deepEqual(next.e,{...old.e,dots:b})
	const refs=after.report.filter(t=>t.page===page)
	for(const t of before.report.filter(t=>t.page===page&&!newIds.includes(t.id)))assert.deepEqual(refs.find(q=>q.id===t.id),t)
	if(!changes.length)continue
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const g=old.input.res.graph
	const inside=(n,x,y)=>x>=n.left&&x<n.left+n.w&&y>=n.top&&y<n.top+n.h&&n.mask[x-n.left+(y-n.top)*n.w]
	let k=0
	for(const [i,t] of changes.entries())for(const mass of t.proof.masses){
		const id=newIds[k++],q=refs.find(q=>q.id===id)
		assert(q.strict&&q.found&&q.support==='isolated')
		assert.equal(t.kind,'punct-ambiguu')
		assert.deepEqual(q.mapped,t.heads)
		assert(q.masses.includes(mass))
		assert.deepEqual(q.signals,[a.hyp+i])
		const ref=byId.get(id)
		for(const [y,l,z] of g.masses[mass].runs)for(let x=l;x<=z;x++){
			pixels++
			if(inside(ref,x,y))hits++
		}
		if(t.proof.ledgers){
			const lines=old.input.relations.unexplained.filter(u=>u.class==='linie-suplimentară'&&t.proof.ledgers.includes(u.id))
			const points=lines.flatMap(u=>u.edges.flatMap(i=>g.edges.find(e=>e.id===i).points.map(p=>p.map(Math.round))))
			const ledgers=nodes.filter(n=>n.cls==='legerLine'&&points.some(p=>inside(n,...p)))
			assert(ledgers.length)
			const [owner]=q.owners
			assert(ledgers.every(n=>n.in.includes(owner)&&byId.get(owner).out.includes(n.id)))
		}
	}
	added+=newIds.length
}
assert(added)
assert.equal(after.totals.strict,before.totals.strict+added)
console.log({added,pixels,hits,...after.totals})
