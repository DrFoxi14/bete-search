'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const {stages,name}=require('./beam-stages').select('row-chord-leaves')
const root='data/int-results/'
const counts=stages.map(()=>({heads:0,total:0,fp:0,links:0,wrong:0,unverified:0,ledgerFP:0}))
const report=[],groups=[]
for(const page of pages){
	const [old,next]=stages.map((stage,k)=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const c=counts[k],{heads:h,headStem:s}=e
		c.ledgerFP+=e.ledgers.fp.length
		c.heads+=h.tpMain
		c.total+=h.gtMain
		c.fp+=h.fp.length
		c.links+=s.recalled
		c.wrong+=s.wrong
		c.unverified+=s.unverifiable
		return {trace,e,input:JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8')),
			reading:require('../'+root+'integral-rhythm-'+stage+'/'+page+'.json')}
	})
	const r=next.input.relations,g=next.input.res.graph
	const signals=r.signals.slice(old.input.relations.signals.length)
	if(!signals.length){
		assert.deepEqual(next.reading,old.reading)
		assert.deepEqual(next.input,old.input)
		assert.deepEqual(next.e,old.e)
		continue
	}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const H=new Map(next.trace.heads),S=new Map(next.trace.stems)
	assert.deepEqual(next.trace,{...old.trace,heads:next.trace.heads})
	for(const [id,ref] of old.trace.heads)assert.equal(H.get(id),ref)
	const a=old.e,b=next.e
	for(const i of a.headStem.foundIds)assert(b.headStem.foundIds.includes(i))
	const added=signals.flatMap(t=>t.heads).length
	assert.equal(b.heads.tpMain-a.heads.tpMain,added)
	assert.deepEqual(b.heads.fp,a.heads.fp)
	assert.equal(b.headStem.recalled-a.headStem.recalled,added)
	for(const k of ['wrong','unverifiable'])assert.equal(b.headStem[k],a.headStem[k])
	const retired=signals.flatMap(t=>t.before.records.filter(u=>u.class==='linie-suplimentară'&&t.proof.records.includes(u.id)).map(u=>u.id))
	assert.equal(a.ledgers.fp.length-b.ledgers.fp.length,retired.length)
	assert.deepEqual(b.ledgers,{...a.ledgers,idsr:a.ledgers.idsr-retired.length,fp:a.ledgers.fp.filter(q=>!retired.includes(q.id))})
	assert.deepEqual(b,{...a,heads:b.heads,headStem:b.headStem,ledgers:b.ledgers,
		cond:{...a.cond,heads:b.cond.heads,headStem:b.cond.headStem,ledgers:b.cond.ledgers,fnWhy:b.cond.fnWhy}})
	const targets=[]
	const overlap=(edges,n)=>{
		const points=edges.flatMap(i=>g.edges.find(e=>e.id===i).points.map(p=>p.map(Math.round)))
		const hits=points.filter(([x,y])=>n.left<=x&&x<n.left+n.w&&n.top<=y&&y<n.top+n.h&&n.mask[x-n.left+(y-n.top)*n.w]).length
		assert(hits)
		return {hits,total:points.length}
	}
	for(const t of signals){
		for(const [k,id] of t.heads.entries()){
			const h=r.heads.find(q=>q.id===id),ref=byId.get(H.get(id)),stem=S.get(t.proof.parts[k].stem)
			assert(h.hypothesis&&h.duration===null&&h.alternatives[0].fill==='unresolved')
			assert.equal(ref.cls,'noteheadFull')
			assert(ref.out.includes(stem))
			assert(h.x>=ref.left&&h.x<ref.left+ref.w&&h.y>=ref.top&&h.y<ref.top+ref.h)
			targets.push({head:ref.id,stem})
			report.push({page,id,ref:ref.id,stem,...overlap(t.proof.parts[k].body,ref)})
		}
	}
	for(const component of connected(byId,targets)){
		assert(!status(component,old.input.relations,old).complete)
		const after=status(component,r,next)
		for(const k of ['heads','stems','beams','hs','sb'])assert.deepEqual(after[k],component[k])
		if(!after.complete){
			const shared=next.trace.beams.filter(([,ids])=>ids.length>1&&ids.some(id=>component.beams.includes(id)))
			assert(shared.length)
			assert.deepEqual(shared,old.trace.beams.filter(([,ids])=>ids.length>1&&ids.some(id=>component.beams.includes(id))))
		}
		for(const id of component.heads)assert.equal(byId.get(id).cls,'noteheadFull')
		groups.push({page,complete:after.complete,heads:component.heads,stems:component.stems,beams:component.beams})
	}
	for(const t of signals.reverse()){
		assert.equal(r.signals.pop(),t)
		for(const id of [...t.heads].reverse()){
			assert.equal(r.heads.pop().id,id)
			assert.equal(r.links.headStem.pop().headId,id)
		}
		for(const field of ['stems','heads'])for(const q of t.before[field])r[field][r[field].findIndex(x=>x.id===q.id)]=q
		for(const u of t.before.records)r.unexplained[r.unexplained.findIndex(q=>q.kind===u.kind&&q.id===u.id)]=u
	}
	assert.deepEqual(next.input,old.input)
}
const [prior,next]=stages.map(s=>require('../'+root+'rhythm-census-'+s+'.json'))
assert(report.length&&groups.some(g=>g.complete))
assert.equal(next.sum.complete,prior.sum.complete+groups.filter(g=>g.complete).length)
assert(next.sum.verified>=prior.sum.verified)
for(const k of ['wrongValue','missing','conflicts'])assert.equal(next.sum[k],prior.sum[k])
for(const [i,t] of prior.reference.entries()){
	const q=next.reference[i],match=groups.find(g=>g.page===t.page&&g.beams.some(b=>t.beams.includes(b)))
	if(!match)assert.deepEqual(q,t)
	else{
		assert.equal(match.complete,q.complete)
		assert(Object.values(q.absent).every(a=>a.length===0))
	}
}
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report,groups},null,2))
console.log(counts,report,groups)
