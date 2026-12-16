'use strict'
const fs=require('fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('ledger-flag-boundary')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const report=[],counts=stages.map(()=>({stems:0,fp:0,bars:0,barFP:0,flags:0,flagFP:0,hs:0}))
const added=(a,b)=>{
	const delta=b.filter(v=>!a.includes(v))
	assert.equal(delta.length,1)
	assert.deepEqual(new Set([...a,...delta]),new Set(b))
	return delta[0]
}
for(const page of pages){
	const [a,b]=stages.map((s,i)=>{
		const dir='integral-'+s,trace={},e=evalPage(page,root+dir,trace)
		const c=counts[i]
		c.stems+=e.stems.found
		c.fp+=e.stems.fp.length
		c.bars+=e.bars.found
		c.barFP+=e.bars.fp.length
		c.flags+=e.flags.found
		c.flagFP+=e.flags.fp
		c.hs+=e.headStem.recalled
		return {input:read(dir+'/'+page),trace,e}
	})
	const r=b.input.relations,x=a.e,y=b.e
	if(r.signals.at(-1)?.source!==name){assert.deepEqual(a,b);continue}
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const t=r.signals.pop(),{proof:p,before}=t
	assert.equal(t.kind,'steag-ambiguu')
	const stem=added(a.trace.stemIds,b.trace.stemIds),flag=added(x.flags.foundIds,y.flags.foundIds)
	const head=new Map(b.trace.heads).get(p.head),bar=added(y.bars.gtMissed.map(t=>t.id),x.bars.gtMissed.map(t=>t.id))
	assert.equal(new Map(b.trace.stems).get(p.stem),stem)
	assert(byId.get(head).out.includes(stem)&&byId.get(head).out.includes(flag))
	assert.equal(added(x.headStem.foundIds,y.headStem.foundIds),head+':'+stem)
	assert.equal(r.heads.find(h=>h.id===p.head).duration,null)
	assert.equal(r.links.headStem.find(q=>q.headId===p.head).contact,'detached')
	const hits=(ids,ref)=>{
		const pts=ids.flatMap(id=>b.input.res.graph.edges.find(e=>e.id===id).points)
		const n=pts.filter(([x,y])=>maskAt(byId.get(ref),Math.round(x),Math.round(y))).length
		assert(n)
		return [n,pts.length]
	}
	const samples={bar:hits(p.bar.edges,bar)}
	for(const k of ['shaft','flag']){
		const u=r.unexplained.find(q=>q.kind==='trăsătură'&&q.id===p[k])
		samples[k]=hits(u.edges,k==='shaft'?stem:flag)
	}
	report.push({page,head,bar,stem,flag,samples})
	const i=x.stems.fp.findIndex(q=>q.id===p.stem)
	assert(i>=0&&x.stems.fp[i].gt===bar)
	x.stems.fp.splice(i,1)
	x.coreFP=x.coreFP.filter(q=>q.kind!=='stem'||q.id!==p.stem)
	const j=x.cond.stems.fp.findIndex((src,k)=>src!==y.cond.stems.fp[k])
	assert.equal(x.cond.stems.fp[j],'barline')
	x.cond.stems.fp.splice(j,1)
	for(const e of [x,x.cond]){
		e.stems.found++
		e.stems.tp++
		e.bars.idsr++
		e.bars.found++
		e.bars.tp++
		e.headStem.recalled++
	}
	x.staves.signals.push('limită-candidată')
	x.bars.gtMissed=x.bars.gtMissed.filter(q=>q.id!==bar)
	x.headStem.bothFound++
	x.headStem.ok++
	x.headStem.unverifiable--
	x.headStem.foundIds=y.headStem.foundIds
	x.stemBeam.beamCount.n++
	x.stemBeam.beamCount.exact++
	for(const k of ['hyp','tp','found','stemOk','levelOk'])x.flags[k]++
	x.flags.foundIds=y.flags.foundIds
	x.cond.flagsOnOk++
	b.trace.stemIds=b.trace.stemIds.filter(i=>i!==stem)
	b.trace.stems=b.trace.stems.filter(([i])=>i!==p.stem)
	assert.equal(r.staffSignals.pop().barline,r.barlines.pop().id)
	r.stems[r.stems.findIndex(s=>s.id===p.stem)]=before.s
	r.heads[r.heads.findIndex(h=>h.id===p.head)]=before.h
	for(const {i,t} of before.signals)r.signals[i]=t
	for(const u of before.records)r.unexplained[r.unexplained.findIndex(q=>q.kind===u.kind&&q.id===u.id)]=u
	r.links.headStem=before.links
	assert.deepEqual(a,b)
}
assert(report.length)
for(const prefix of ['rhythm-census-','joint-audit-','beam-fill-audit-','contact-readings-']){
	const [a,b]=stages.map(k=>read(prefix+k))
	assert.deepEqual(a,b)
}
fs.writeFileSync(root+name+'.json',JSON.stringify({counts,report},null,'\t'))
console.log(counts,report)
