'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {stages,name}=require('./beam-stages').select('beam-row-trace')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const changes=[],counts=stages.map(()=>({heads:0,stems:0,beams:0,hs:0,sb:0}))
const restore=(list,items,ids)=>{
	const byId=new Map([...list,...items].map(o=>[o.id,o]))
	assert.equal(byId.size,ids.length)
	return ids.map(i=>byId.get(i))
}
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir='integral-'+s,trace={},e=evalPage(page,root+dir,trace)
		for(const k of ['heads','stems','beams'])counts[i][k]+=e[k].fp.length
		counts[i].hs+=e.headStem.unverifiable
		counts[i].sb+=e.stemBeam.unverifiable
		return {input:read(dir+'/'+page),trace,e}
	})
	const r=b.input.relations,x=a.e,y=b.e
	assert.deepEqual(a.trace,b.trace)
	if(!r.signals.some(t=>t.source===name)){assert.deepEqual(a,b);continue}
	const retire=(k,id)=>{
		const hit=x[k].fp.find(t=>t.id===id)
		assert(hit)
		for(const e of [x,x.cond]){
			const i=e[k].fp.findIndex(t=>t.id===id||t===hit.src)
			if(i<0){assert.equal(e,x.cond);continue}
			e[k].fp.splice(i,1)
			e[k].idsr--
		}
		x.coreFP=x.coreFP.filter(t=>!(t.kind===hit.kind&&t.id===id))
		return hit
	}
	while(r.signals.at(-1)?.source===name){
		const {proof:p,before,heads}=r.signals.pop()
		assert(heads.every(i=>r.heads.find(h=>h.id===i).duration===null))
		const bad=retire('beams',p.beam)
		assert.equal(bad.src,'staffLine')
		assert(!r.links.beamStem.some(t=>t.beamId===p.beam))
		assert(!r.disagree.some(t=>t.touches.beams.includes(p.beam)))
		assert(!r.unexplained.some(t=>t.touches.beams.includes(p.beam)))
		x.stemBeam.unverifiable-=p.arms.length
		for(const l of p.loops){
			assert(!r.links.headStem.some(t=>t.stemId===l.stem||t.headId===l.head))
			assert(!r.links.beamStem.some(t=>t.stemId===l.stem))
			const h=retire('heads',l.head)
			retire('stems',l.stem)
			assert(h.src.startsWith('character'))
			x.headStem.idsr--
			x.headStem.unverifiable--
			x.stemBeam.unverifiable--
			const c=x.cannib.find(t=>t.id===h.gt)
			assert.deepEqual(c.eaten,{head:1,stem:1})
			c.cat='pierdut'
			c.eaten=null
			x.cond.cannib.text.eaten--
		}
		changes.push({page,proof:p,source:bad.src})
		r.beams=restore(r.beams,before.bars,before.order.beams)
		r.stems=restore(r.stems,before.sites,before.order.stems)
		r.heads=restore(r.heads,before.notes,before.order.heads)
		for(const u of before.disagreements)r.disagree[r.disagree.findIndex(t=>t.kind===u.kind&&t.id===u.id)]=u
		for(const u of before.records)r.unexplained[r.unexplained.findIndex(t=>t.kind===u.kind&&t.id===u.id)]=u
		for(const [i,t] of before.signals.entries())r.signals.splice(before.order.signals[i],0,t)
		r.beamGroups=before.groups
		r.links.headStem=before.hs
		r.links.beamStem=before.sb
	}
	for(const q of x.bars.gtMissed){
		const next=y.bars.gtMissed.find(t=>t.id===q.id)
		if(q.own.beam&&!next.own.beam)delete q.own.beam
	}
	const c=x.stemBeam.beamCount,d=y.stemBeam.beamCount
	while(c.wrong>d.wrong){
		assert(c.errs['0→1']>0)
		if(!--c.errs['0→1'])delete c.errs['0→1']
		c.wrong--
		c.ambiguousWithTruth++
	}
	assert.deepEqual(a,b)
}
const [prior,next]=stages.map(k=>read('rhythm-census-'+k))
assert(next.sum.complete>prior.sum.complete)
assert.deepEqual(next.sum,{...prior.sum,complete:next.sum.complete})
for(const [i,t] of prior.reference.entries())if(t.complete)assert.deepEqual(next.reference[i],t)
for(const prefix of ['joint-audit-','beam-fill-audit-']){
	const [a,b]=stages.map(k=>read(prefix+k))
	for(const t of a.rows.filter(t=>t.status==='covered')){
		assert.deepEqual(b.rows.find(q=>q.page===t.page&&q.members.join()===t.members.join()),t)
	}
}
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,changes},null,'\t'))
console.log(counts)
