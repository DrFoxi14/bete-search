'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse}=require('../tools/muscima/mung')
const {stages,name}=require('./beam-stages').select('ledger-bridge')
const root='data/int-results/',report=[]
const {overlap}=require('./cross-audit')
const totals={pages:pages.length,heads:0,falseHeads:0,stems:0,falseStems:0,ledgers:0,falseLedgers:0,
	correct:0,wrong:0,unverifiable:0,falseDots:0}
function add(obj,n,...keys){
	const updated={...obj}
	for(const k of keys)updated[k]+=n
	return updated
}
for(const page of pages){
	const [old,next]=stages.map(stage=>{
		const dir=root+'integral-'+stage,trace={},e=evalPage(page,dir,trace)
		const input=JSON.parse(fs.readFileSync(dir+'/'+page+'.json','utf8'))
		return {trace,e,input,r:input.relations}
	})
	const {r}=next,changes=r.signals.splice(old.r.signals.length)
	const n=changes.length,a=old.e,b=next.e,H=new Map(next.trace.heads),S=new Map(next.trace.stems)
	for(const [id,ref] of old.trace.heads)assert.equal(H.get(id),ref)
	for(const [id,ref] of old.trace.stems)assert.equal(S.get(id),ref)
	for(const id of old.trace.stemIds)assert(next.trace.stemIds.includes(id))
	assert.equal(H.size,old.trace.heads.length+n)
	assert.equal(S.size,old.trace.stems.length+2*n)
	assert.deepEqual(next.trace.beams,old.trace.beams)
	const {byId}=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const heads=add(a.heads,n,'idsr','tpMain'),pairs=[...a.headStem.foundIds],ledgers=new Set()
	heads.fillConf=structuredClone(heads.fillConf)
	const points=t=>t.edges.flatMap(i=>next.input.res.graph.edges.find(e=>e.id===i).points)
	const hits=(t,q)=>points(t).some(([x,y])=>{
		const u=Math.round(x)-q.left,v=Math.round(y)-q.top
		return u>=0&&u<q.w&&v>=0&&v<q.h&&q.mask[v*q.w+u]
	})
	for(const t of changes.reverse()){
		assert.equal(t.kind,'grindă-ambiguă')
		const {proof:c,before}=t
		const refs=t.heads.map(i=>byId.get(H.get(i))),ss=t.stems.map(i=>byId.get(S.get(i)))
		const newly=refs[1]
		assert(heads.fn.some(h=>h.id===newly.id))
		heads.fn=heads.fn.filter(h=>h.id!==newly.id)
		heads.fillConf[newly.cls]['plin|gol']=(heads.fillConf[newly.cls]['plin|gol']||0)+1
		const record=id=>r.unexplained.find(q=>q.kind==='trăsătură'&&q.id===id)
		const details=[]
		for(const [i,h] of refs.entries()){
			const s=ss[i],id=t.heads[i],sid=t.stems[i]
			assert.equal(h.cls,'noteheadFull')
			assert.equal(s.cls,'stem')
			assert(h.out.includes(s.id)&&s.in.includes(h.id))
			assert(next.trace.stemIds.includes(s.id)&&!old.trace.stemIds.includes(s.id))
			const head=r.heads.find(q=>q.id===id),stem=r.stems.find(q=>q.id===sid)
			assert(head.duration===null&&head.hypothesis&&stem.hypothesis)
			assert.deepEqual(head.stems,[sid])
			assert.deepEqual(stem.heads,[id])
			assert.deepEqual(stem.beams,[])
			assert(r.links.headStem.some(q=>q.headId===id&&q.stemId===sid&&q.contact==='detached'))
			pairs.push(h.id+':'+s.id)
			const assigned=[]
			for(const j of c.arms[i].ledger){
				const q=record(j)
				assert.deepEqual(q.ledgerHeads,[id])
				const matches=h.out.map(k=>byId.get(k)).filter(l=>l.cls==='legerLine'&&l.in.includes(h.id)&&hits(q,l))
				assert.equal(matches.length,1)
				const ref=matches[0].id
				assert(!ledgers.has(ref))
				ledgers.add(ref)
				assigned.push(ref)
			}
			details.push({head:h.id,stem:s.id,ledgers:assigned})
		}
		const witnesses=[...new Set(refs.flatMap(h=>h.out))].map(i=>byId.get(i))
			.filter(q=>q.cls==='beam'&&hits(record(c.bridge),q)).map(q=>({beam:q.id,owners:q.in,overlaps:ss.map(s=>overlap(q,s))}))
		report.push({page,details,witnesses})
		assert.equal(r.heads.pop().id,t.heads[1])
		r.heads[r.heads.findIndex(q=>q.id===c.head)]=before.head
		assert.deepEqual(r.stems.splice(-2).map(s=>s.id),t.stems)
		assert.deepEqual(r.links.headStem.splice(-2).map(l=>l.stemId),t.stems)
		for(const [i,q] of before.signals)r.signals[i]=q
		for(const [i,q] of before.records)r.unexplained[i]=q
	}
	assert.deepEqual(next.input,old.input)
	assert.deepEqual(b.heads,heads)
	assert.deepEqual(b.stems,add(a.stems,2*n,'idsr','tp','found'))
	assert.deepEqual(b.headStem,{...add(a.headStem,2*n,'bothFound','recalled','idsr','ok'),foundIds:pairs})
	assert.deepEqual(b.stemBeam,{...a.stemBeam,beamCount:add(a.stemBeam.beamCount,2*n,'n','ambiguousWithTruth')})
	assert.deepEqual({...b.ledgers,missOwner:a.ledgers.missOwner},add(a.ledgers,ledgers.size,'idsr','tp','found'))
	assert.deepEqual(b.dots.foundIds,a.dots.foundIds)
	assert(b.dots.fp<=a.dots.fp&&b.dots.tp===a.dots.tp)
	for(const k of ['heads','stems','ledgers'])assert.deepEqual(b.cond[k].fp,a.cond[k].fp)
	for(const k of Object.keys(a))if(!['heads','stems','ledgers','dots','cond','headStem','stemBeam'].includes(k))assert.deepEqual(b[k],a[k])
	totals.heads+=b.heads.tpMain
	totals.falseHeads+=b.heads.fp.length
	totals.stems+=b.stems.found
	totals.falseStems+=b.stems.fp.length
	totals.ledgers+=b.ledgers.found
	totals.falseLedgers+=b.ledgers.fp.length
	totals.correct+=b.headStem.recalled
	totals.wrong+=b.headStem.wrong
	totals.unverifiable+=b.headStem.unverifiable
	totals.falseDots+=b.dots.fp
}
assert(report.length)
fs.writeFileSync(root+name+'.json',JSON.stringify({totals,report},null,2))
console.log(totals,JSON.stringify(report))
