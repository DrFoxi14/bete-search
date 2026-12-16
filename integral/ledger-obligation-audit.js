'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('ledger-obligation')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const report=[],archived=[],counts=stages.map(()=>({heads:0,stems:0,links:0,falseHeads:0,falseStems:0,wrong:0,ledgers:0,falseLedgers:0}))
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir='integral-'+s,trace={},e=evalPage(page,root+dir,trace),c=counts[i]
		c.heads+=e.heads.tpMain
		c.stems+=e.stems.found
		c.links+=e.headStem.recalled
		c.falseHeads+=e.heads.fp.length
		c.falseStems+=e.stems.fp.length
		c.wrong+=e.headStem.wrong
		c.ledgers+=e.ledgers.found
		c.falseLedgers+=e.ledgers.fp.length
		return {input:read(dir+'/'+page),trace,e}
	})
	const r=b.input.relations,x=a.e,y=b.e
	const fixes=r.unexplained.filter(t=>t.previousLedger)
	if(name==='ledger-fragments')for(const u of r.unexplained){
		for(const id of u.ledgerHeads||[])assert(r.heads.some(h=>h.id===id))
	}
	if(!fixes.length&&r.staffSignals.length===a.input.relations.staffSignals.length){assert.deepEqual(a,b);continue}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	assert.deepEqual(a.trace,b.trace)
	for(const t of fixes){
		const active=t.previousLedger.heads.filter(id=>r.heads.some(h=>h.id===id))
		assert(active.length<t.previousLedger.heads.length)
		assert.deepEqual(t.ledgerHeads||[],active)
		if(!active.length){
			assert(!t.class&&x.ledgers.fp.some(u=>u.id===t.id))
			x.ledgers.idsr--
			x.ledgers.fp=x.ledgers.fp.filter(u=>u.id!==t.id)
		}else assert.equal(t.class,t.previousLedger.class)
		archived.push({page,id:t.id,prior:t.previousLedger.heads,active})
		t.class=t.previousLedger.class
		t.ledgerHeads=t.previousLedger.heads
		delete t.previousLedger
	}
	while(r.staffSignals.length>a.input.relations.staffSignals.length){
		const t=r.staffSignals.pop(),{proof:p,before:q}=t
		assert.equal(t.source,name)
		const hit=x.stems.fp.find(u=>u.id===p.stem)
		assert(hit&&hit.gt!=null)
		assert.equal(x.heads.fp.find(u=>u.id===p.head).gt,hit.gt)
		const ref=byId.get(hit.gt),item=y.cannib.find(u=>u.id===hit.gt)
		assert(item&&!item.eaten&&item.cat!=='pierdut',JSON.stringify(item))
		const fragments=p.fragments||[]
		for(const id of fragments){
			assert(x.ledgers.fp.some(u=>u.id===id))
			const line=r.unexplained.find(u=>u.kind==='trăsătură'&&u.id===id)
			assert(line&&!line.class&&!line.ledgerHeads)
			x.ledgers.idsr--
			x.ledgers.fp=x.ledgers.fp.filter(u=>u.id!==id)
		}
		report.push({page,fragments,id:hit.gt,cls:ref.cls,position:p.position,required:p.required,category:item.cat})
		for(const [k,id] of [['heads',p.head],['stems',p.stem]]){
			x[k].idsr--
			x[k].fp=x[k].fp.filter(u=>u.id!==id)
			x.coreFP=x.coreFP.filter(u=>u.kind+'s'!==k||u.id!==id)
		}
		x.headStem.idsr--
		x.headStem.unverifiable--
		x.staves.signals.push(t.kind)
		for(const id of p.edges)assert(r.unexplained.some(u=>u.edges?.includes(id)))
		for(const key of t.released.reverse()){
			const {kind,id,source}=r.unexplained.pop()
			assert.equal(source,name)
			assert.deepEqual({kind,id},key)
		}
		r.heads.splice(q.note,0,q.h)
		r.stems.splice(q.site,0,q.s)
		r.links.headStem.splice(q.link,0,q.hs)
		for(const {i,t} of q.signals)r.signals.splice(i,0,t)
		for(const [k,items] of [['unexplained',q.records],['disagree',q.disagreements]]){
			for(const u of items)r[k][r[k].findIndex(t=>t.kind===u.kind&&t.id===u.id)]=u
		}
	}
	assert.deepEqual(a.input,b.input)
	for(const [i,t] of x.cannib.entries()){
		const u=y.cannib[i]
		assert.equal(t.id,u.id)
		if(t.cat!==u.cat)assert(!u.eaten&&u.cat!=='pierdut')
	}
	for(const k of ['heads','stems','ledgers']){
		assert.equal(x.cond[k].tp,y.cond[k].tp)
		assert.equal(x.cond[k].found,y.cond[k].found)
		assert.equal(x.cond[k].idsr-y.cond[k].idsr,x.cond[k].fp.length-y.cond[k].fp.length)
		assert(x.cond[k].fp.length>=y.cond[k].fp.length)
		x.cond[k]=y.cond[k]
	}
	x.cannib=y.cannib
	x.cond.cannib=y.cond.cannib
	assert.deepEqual(x,y)
}
assert(report.length)
for(const prefix of ['rhythm-census-','joint-audit-','beam-fill-audit-','contact-readings-']){
	const [a,b]=stages.map(k=>read(prefix+k))
	assert.deepEqual(a,b)
}
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report,archived},null,'\t'))
console.log(counts,report)
