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
let added=0,ambiguous=0,pixels=0,hits=0,rowOnly=0
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input}
	})
	const changes=next.input.relations.signals.splice(old.input.relations.signals.length)
	const g=next.input.res.graph
	const extra=g.masses.splice(old.input.res.graph.masses.length)
	for(const m of extra){
		assert(changes.some(t=>t.proof.sourceNode===m.sourceNode&&t.proof.masses.includes(m.id)))
		assert(m.sourceNode!=null&&g.nodes[m.sourceNode].degree===0)
	}
	assert.deepEqual(next.input,old.input)
	assert.deepEqual(next.trace,old.trace)
	const a=old.e.dots,b=next.e.dots
	const newIds=b.foundIds.filter(i=>!a.foundIds.includes(i))
	assert.equal(newIds.length,changes.reduce((n,t)=>n+t.dots,0))
	assert.deepEqual(b,{...a,foundIds:[...a.foundIds,...newIds],found:a.found+newIds.length,hyp:a.hyp+changes.length,tp:a.tp+changes.length})
	assert.deepEqual(next.e,{...old.e,dots:b})
	const refs=after.report.filter(t=>t.page===page)
	const twins=after.duplicates.filter(d=>d.page===page&&d.ids.some(id=>newIds.includes(id)))
	for(const t of before.report.filter(t=>t.page===page&&!newIds.includes(t.id))){
		const q=refs.find(q=>q.id===t.id)
		const twin=twins.find(d=>d.ids.includes(t.id))
		if(!twin){assert.deepEqual(q,t);continue}
		assert.deepEqual(twin.owners[0],twin.owners[1])
		const peer=refs.find(z=>z.id!==t.id&&twin.ids.includes(z.id))
		assert(peer.found&&!peer.strict&&q.relation==='unique')
		assert.deepEqual(q,{...t,signals:peer.signals,relation:peer.relation})
		assert.deepEqual(q.mapped,peer.mapped)
		assert.deepEqual(q.masses,peer.masses)
	}
	if(!changes.length)continue
	const {byId,nodes}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	g.masses.push(...extra)
	const inside=(n,x,y)=>x>=n.left&&x<n.left+n.w&&y>=n.top&&y<n.top+n.h&&n.mask[x-n.left+(y-n.top)*n.w]
	let k=0
	for(const [i,t] of changes.entries())for(const mass of t.proof.masses){
		const id=newIds[k++],q=refs.find(q=>q.id===id)
		assert(q.found&&q.relation==='unique')
		assert.equal(q.support,t.proof.ports?'attached':'isolated')
		if(twins.some(d=>d.ids.includes(id))){
			assert(!q.strict)
			ambiguous++
		}else assert(q.strict)
		assert.equal(t.kind,'punct-ambiguu')
		assert.deepEqual(q.mapped,t.heads)
		assert(q.masses.includes(mass))
		assert.deepEqual(q.signals,[a.hyp+i])
		if(t.proof.peer?.mass!=null&&t.proof.peer.head!=null){
			const peer=refs.filter(v=>v.masses.includes(t.proof.peer.mass))
			assert.equal(peer.length,1)
			assert(peer[0].strict&&peer[0].found)
			assert.deepEqual(peer[0].mapped,[t.proof.peer.head])
			const stems=new Map(old.trace.stems)
			for(const link of [t.proof,t.proof.peer]){
				const owner=link===t.proof?q:peer[0]
				assert(byId.get(owner.owners[0]).out.includes(stems.get(link.stem)))
			}
		}
		const ref=byId.get(id)
		const rows=nodes.filter(n=>n.cls==='staffLine')
		for(const [y,l,z] of g.masses[mass].runs)for(let x=l;x<=z;x++){
			pixels++
			if(inside(ref,x,y))hits++
			else if(t.proof.ports){
				assert(rows.some(n=>inside(n,x,y)))
				rowOnly++
			}
		}
		if(t.proof.base){
			for(const base of t.proof.base){
				const peers=refs.filter(v=>v.masses.includes(base))
				assert.equal(peers.length,1)
				assert(peers[0].strict&&peers[0].found)
				assert.deepEqual(peers[0].mapped,[t.proof.peer])
				const stem=new Map(old.trace.stems).get(t.proof.stem)
				for(const owner of [q.owners[0],peers[0].owners[0]])assert(byId.get(owner).out.includes(stem))
			}
		}
		if(t.proof.contextStems){
			const stems=new Map(old.trace.stems)
			const linked=byId.get(q.owners[0]).out.filter(i=>byId.get(i).cls==='stem')
			assert.deepEqual(t.stems.map(i=>stems.get(i)).sort(),linked.sort())
			assert.equal(new Set(linked).size,2)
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
assert.equal(after.totals.strict,before.totals.strict+added-ambiguous)
console.log({added,ambiguous,pixels,hits,rowOnly,...after.totals})
