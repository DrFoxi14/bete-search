'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {connected,status}=require('./group-audit')
const {stages,name}=require('./beam-stages').select('exterior-arms')
const root='data/int-results/'
const counts=stages.map(()=>({heads:0,total:0,fp:0,links:0,wrong:0,unverified:0}))
const report=[],groups=[]
for(const page of pages){
	const [old,next]=stages.map((stage,k)=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const c=counts[k],{heads:h,headStem:s}=e
		c.heads+=h.tpMain
		c.total+=h.gtMain
		c.fp+=h.fp.length
		c.links+=s.recalled
		c.wrong+=s.wrong
		c.unverified+=s.unverifiable
		return {trace,e,input:JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8')),
			reading:require('../'+root+'integral-rhythm-'+stage+'/'+page+'.json')}
	})
	assert.deepEqual(next.reading.chords,old.reading.chords)
	assert.deepEqual(next.reading.groups,old.reading.groups)
	const r=next.input.relations,g=next.input.res.graph
	const signals=r.signals.slice(old.input.relations.signals.length)
	if(!signals.length){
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
	assert.equal(b.heads.tpMain-a.heads.tpMain,signals.length)
	assert.deepEqual(b.heads.fp,a.heads.fp)
	assert.equal(b.headStem.recalled-a.headStem.recalled,signals.length)
	for(const k of ['wrong','unverifiable'])assert.equal(b.headStem[k],a.headStem[k])
	for(const k of ['stems','bars','beams','stemBeam','dots','flags','ledgers'])assert.deepEqual(b[k],a[k])
	const targets=[]
	for(const t of signals){
		const id=t.heads[0],h=r.heads.find(q=>q.id===id),ref=byId.get(H.get(id)),stem=S.get(t.stems[0])
		assert.equal(h.duration,null)
		assert.equal(ref.cls,'noteheadFull')
		assert(ref.out.includes(stem))
		assert(h.x>=ref.left&&h.x<ref.left+ref.w&&h.y>=ref.top&&h.y<ref.top+ref.h)
		targets.push({head:ref.id,stem})
		const points=t.proof.body.flatMap(i=>g.edges.find(e=>e.id===i).points.map(p=>p.map(Math.round)))
		const hits=points.filter(([x,y])=>ref.left<=x&&x<ref.left+ref.w&&ref.top<=y&&y<ref.top+ref.h&&ref.mask[x-ref.left+(y-ref.top)*ref.w]).length
		assert(hits)
		report.push({page,id,ref:ref.id,stem,hits,total:points.length})
	}
	for(const component of connected(byId,targets)){
		assert(!status(component,old.input.relations,old).complete)
		assert(status(component,r,next).complete)
		const reading=next.reading.exterior.find(t=>t.parts.some(p=>component.stems.includes(S.get(p.stem))))
		assert(reading&&reading.status==='conditional'&&reading.duration===null)
		assert.deepEqual(reading.parts.flatMap(p=>p.heads.map(i=>H.get(i))).sort(),component.heads.slice().sort())
		for(const id of component.heads)assert.equal(byId.get(id).cls,'noteheadFull')
		groups.push({page,heads:component.heads,stems:component.stems,beams:component.beams})
	}
	// Undo in reverse order when multiple heads were attached to one stem.
	for(const t of signals.reverse()){
		assert.equal(r.signals.pop(),t)
		assert.equal(r.heads.pop().id,t.heads[0])
		assert.equal(r.links.headStem.pop().headId,t.heads[0])
		r.stems[r.stems.findIndex(s=>s.id===t.before.id)]=t.before
	}
	assert.deepEqual(next.input,old.input)
}
assert(report.length&&groups.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report,groups},null,2))
console.log(counts,report,groups)
