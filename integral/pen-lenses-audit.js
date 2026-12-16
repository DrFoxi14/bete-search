'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {candidates}=require('./pen-lenses')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const totals=[{},{}],changes=[]
assert.equal(pages.length,15)
for(const page of pages){
	const {voices}=require("./score-voice-identity")
	const before=voices('pen-fragment',page),after=voices('pen-lenses',page)
	const equal=require('node:util').isDeepStrictEqual
	for(const side of before.sides){
		const now=after.sides.find(t=>t.staff===side.staff&&equal(t.events,side.events)&&equal(t.bars,side.bars))
		assert(now)
		const indices=side.ids.map(id=>now.ids.findIndex(x=>equal(x,id)))
		for(const opt of side.options)assert(now.options.some(q=>equal(opt,{...q,picks:indices.map(i=>q.picks[i])})))
	}
	const [a,b]=['pen-fragment','pen-lenses'].map((name,i)=>{
		const dir=root+'integral-'+name
		const trace={},e=evalPage(page,dir,trace)
		const counts={heads:e.heads.tpMain,falseHeads:e.heads.fp.length,headStem:e.headStem.recalled,beams:e.beams.found,falseBeams:e.beams.fp.length,stemBeam:e.stemBeam.recalled,
			wrong:e.stemBeam.wrong,unverified:e.stemBeam.unverifiable}
		for(const [k,v] of Object.entries(counts))totals[i][k]=(totals[i][k]||0)+v
		return {data:read('integral-'+name+'/'+page),e,trace}
	})
	const r=b.data.relations,old=a.data.relations
	const signals=r.signals.slice(old.signals.length)
	const added=signals.filter(t=>t.source==='pen-lenses')
	const prior=read('score-pen-fragment/'+page+'.evidence'),events=read('score-pen-lenses/'+page+'.evidence')
	for(const t of prior){
		const now=events.find(u=>u.stem===t.stem)
		for(const q of t.options)assert(now.options.some(o=>o.count===q.count&&o.flag===q.flag&&o.d===q.d&&o.hollow===q.hollow))
	}
	if(!signals.length){
		assert.deepEqual(a.data,b.data)
		continue
	}
	assert(!b.data.brain)
	assert.deepEqual(a.data.res,b.data.res)
	assert.deepEqual(old.staves,r.staves)
	assert.deepEqual(a.trace.stems,b.trace.stems)
	for(const [id,gt] of a.trace.heads)assert.equal(new Map(b.trace.heads).get(id),gt)
	for(const k of ['bars','flags','ledgers'])assert.deepEqual(a.e[k],b.e[k],k)
	assert.deepEqual(a.e.beams.fp,b.e.beams.fp)
	for(const fp of b.e.heads.fp)assert(a.e.heads.fp.some(q=>equal(fp,q)))
	for(const k of ['headStem','stemBeam','beams']){
		for(const id of a.e[k].foundIds)assert(b.e[k].foundIds.includes(id))
		if(k!=='beams')for(const key of ['wrong','unverifiable'])assert(b.e[k][key]<=a.e[k][key])
	}
	const n=added.reduce((sum,t)=>sum+t.proof.masses.length,0)
	assert.equal(b.e.heads.tpMain-a.e.heads.tpMain,n)
	assert.equal(a.e.heads.fp.length-b.e.heads.fp.length,n)
	assert.equal(b.e.headStem.recalled-a.e.headStem.recalled,n)
	assert.deepEqual(a.e.stems,b.e.stems)
	assert(b.e.beams.found>a.e.beams.found)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const model=read('score-pen-lenses/'+page+'.fill')
	for(const t of added){
		assert(t.hypothesis)
		for(const id of t.heads)assert.equal(r.heads.find(h=>h.id===id).duration,null)
		const beam=model.vars.findIndex(v=>v.kind==='beam'&&v.ref===t.beam)
		for(const id of t.stems){
			const row=model.rows.find(q=>q.kind==='incidence'&&q.stem===id)
			const [event,carrier]=row.terms
			assert.equal(carrier.id,beam)
			assert.deepEqual(carrier.values,['0','-1','-2'])
			const v=model.vars[event.id]
			assert.deepEqual([...new Set(v.retained.map(i=>v.choices[i].count))].sort(),[0,1,2])
			assert(v.choices.every((o,i)=>!o.unlinked&&Number(event.values[i])===o.count))
		}
		changes.push({page,proof:t.proof})
	}
	for(const e of a.data.res.graph.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	assert.deepEqual(candidates(a.data,im),added.map(t=>t.proof))
	for(const t of added){
		const e=a.data.res.graph.edges[t.proof.bridge]
		for(const [x,y] of e.points)im.v[Math.round(x)+Math.round(y)*im.width]=0
	}
	assert.deepEqual(candidates(a.data,im),[])
}
const subset=(after,before)=>{
	for(const t of after)assert(before.some(q=>q.page===t.page&&q.stem===t.stem),JSON.stringify(t))
}
const old=read('score-pen-fragment/audit')
for(const [i,t] of read('score-pen-lenses/audit').entries())subset(t.errors,old[i].errors)
const a=read('score-pen-fragment/evidence-audit'),b=read('score-pen-lenses/evidence-audit')
assert.equal(b.stats.excluded,0)
subset(b.absent,a.absent)
console.table(totals)
fs.writeFileSync(root+'integral-pen-lenses/audit.json',JSON.stringify({totals,changes},null,'\t'))
