'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('row-crossing-bars')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const report=[],counts=stages.map(()=>({bars:0,falseBars:0,falseStems:0,falseHeads:0,falseBeams:0}))
const restore=(list,items,ids)=>{
	const byId=new Map([...list,...items].map(o=>[o.id,o]))
	assert.equal(byId.size,ids.length)
	return ids.map(i=>byId.get(i))
}
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir='integral-'+s,trace={},e=evalPage(page,root+dir,trace)
		const c=counts[i]
		c.bars+=e.bars.found
		c.falseBars+=e.bars.fp.length
		c.falseHeads+=e.heads.fp.length
		c.falseStems+=e.stems.fp.length
		c.falseBeams+=e.beams.fp.length
		return {input:read(dir+'/'+page),trace,e}
	})
	const r=b.input.relations,old=a.input.relations,x=a.e,y=b.e
	assert.deepEqual(a.trace,b.trace)
	const dots=r=>r.signals.filter(t=>t.kind==='punct-ambiguu')
	assert.deepEqual(dots(old),dots(r))
	assert.deepEqual(x.dots,y.dots)
	if(r.barlines.length===old.barlines.length){assert.deepEqual(a,b);continue}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const gained=new Set(x.bars.gtMissed.filter(t=>!y.bars.gtMissed.some(u=>u.id===t.id)).map(t=>t.id))
	assert.equal(gained.size,r.barlines.length-old.barlines.length)
	assert.deepEqual(x.bars.fp,y.bars.fp)
	assert.equal(x.bars.found+gained.size,y.bars.found)
	assert.equal(x.bars.tp+gained.size,y.bars.tp)
	while(r.barlines.length>old.barlines.length){
		const bar=r.barlines.pop(),p=bar.proof,t=r.staffSignals.pop(),{before}=t
		assert.equal(t.source,name)
		assert.equal(t.barline,bar.id)
		const hit=x.stems.fp.find(q=>q.id===p.stem)
		assert(hit&&gained.delete(hit.gt))
		const pts=p.edges.flatMap(i=>b.input.res.graph.edges.find(e=>e.id===i).points)
		const hits=pts.filter(([x,y])=>maskAt(byId.get(hit.gt),Math.round(x),Math.round(y))).length
		assert(hits)
		for(const id of p.heads)assert.equal(x.heads.fp.find(q=>q.id===id).gt,hit.gt)
		for(const id of p.beams)assert.equal(x.beams.fp.find(q=>q.id===id).src,'staffLine')
		report.push({page,ref:hit.gt,staves:p.staves,missing:p.missing,hits,total:pts.length})
		for(const [k,ids] of [['heads',p.heads],['stems',[p.stem]],['beams',p.beams]]){
			x[k].idsr-=ids.length
			x[k].fp=x[k].fp.filter(q=>!ids.includes(q.id))
			x.coreFP=x.coreFP.filter(q=>q.kind+'s'!==k||!ids.includes(q.id))
		}
		x.headStem.idsr-=p.heads.length
		x.headStem.unverifiable-=p.heads.length
		x.staves.signals.push(t.kind)
		if(p.split){
			x.stemBeam.unverifiable-=before.sb.filter(q=>p.beams.includes(q.beamId)).length
			const c=x.stemBeam.beamCount
			assert(c.errs['0→1']>0)
			if(!--c.errs['0→1'])delete c.errs['0→1']
			c.wrong--
			c.ambiguousWithTruth++
			assert.equal(r.signals.pop().source,name)
			assert(r.heads.filter(h=>h.stems.includes(p.split.peer)).every(h=>h.duration===null))
		}
		for(const {i,t} of before.signals){
			if(t.stems?.includes(p.stem)&&t.stems.length===1)r.signals.splice(i,0,t)
			else r.signals[i]=t
		}
		for(const [k,items] of [['unexplained',before.records],['disagree',before.disagreements]]){
			for(const u of items)r[k][r[k].findIndex(t=>t.kind===u.kind&&t.id===u.id)]=u
		}
		r.stems=restore(r.stems,before.sites,before.order.stems)
		r.heads=restore(r.heads,before.notes,before.order.heads)
		r.beams=restore(r.beams,before.bars,before.order.beams)
		r.beamGroups=before.groups
		r.links.headStem=before.hs
		r.links.beamStem=before.sb
	}
	assert(!gained.size)
	assert.deepEqual(a.input,b.input)
	// Ownership of previously missed notes can change when a phantom
	// beam is withdrawn. Their identities must remain the same.
	assert.deepEqual(x.heads.fn.map(q=>q.id),y.heads.fn.map(q=>q.id))
	x.heads.fn=y.heads.fn
	for(const k of ['heads','stems','beams','bars']){
		assert.equal(x.cond[k].tp+(k==='bars'?y.bars.tp-x.bars.tp:0),y.cond[k].tp)
		if(k!=='bars')assert(x.cond[k].fp.length>=y.cond[k].fp.length)
		x.cond[k]=y.cond[k]
	}
	x.cond.fnWhy=y.cond.fnWhy
	x.bars=y.bars
	assert.deepEqual(x,y)
}
assert(report.length)
const [prior,next]=stages.map(k=>read('rhythm-census-'+k))
assert.deepEqual(next.sum,{...prior.sum,groups:prior.sum.groups-1,projected:prior.sum.projected-1,unverified:prior.sum.unverified-1})
for(const [i,t] of prior.reference.entries())if(t.complete)assert.deepEqual(next.reference[i],t)
for(const prefix of ['joint-audit-','beam-fill-audit-','contact-readings-']){
	const [a,b]=stages.map(k=>read(prefix+k))
	assert.deepEqual(a,b)
}
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,'\t'))
console.log(counts,report)
