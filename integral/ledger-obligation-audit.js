'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('ledger-obligation')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const report=[],counts=stages.map(()=>({heads:0,stems:0,links:0,falseHeads:0,falseStems:0,wrong:0}))
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir='integral-'+s,trace={},e=evalPage(page,root+dir,trace),c=counts[i]
		c.heads+=e.heads.tpMain
		c.stems+=e.stems.found
		c.links+=e.headStem.recalled
		c.falseHeads+=e.heads.fp.length
		c.falseStems+=e.stems.fp.length
		c.wrong+=e.headStem.wrong
		return {input:read(dir+'/'+page),trace,e}
	})
	const r=b.input.relations,x=a.e,y=b.e
	if(r.staffSignals.length===a.input.relations.staffSignals.length){assert.deepEqual(a,b);continue}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	assert.deepEqual(a.trace,b.trace)
	while(r.staffSignals.length>a.input.relations.staffSignals.length){
		const t=r.staffSignals.pop(),{proof:p,before:q}=t
		assert.equal(t.source,name)
		const hit=x.stems.fp.find(u=>u.id===p.stem)
		assert(hit&&hit.gt!=null)
		assert.equal(x.heads.fp.find(u=>u.id===p.head).gt,hit.gt)
		const ref=byId.get(hit.gt),item=y.cannib.find(u=>u.id===hit.gt)
		assert(item&&!item.eaten&&item.cat!=='pierdut',JSON.stringify(item))
		report.push({page,id:hit.gt,cls:ref.cls,position:p.position,required:p.required,category:item.cat})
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
	for(const k of ['heads','stems']){
		assert.equal(x.cond[k].tp,y.cond[k].tp)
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
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,'\t'))
console.log(counts,report)
