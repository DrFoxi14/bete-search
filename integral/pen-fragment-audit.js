'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {candidates}=require('./pen-fragment')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const totals=[{},{}],changes=[]
assert.equal(pages.length,15)
for(const page of pages){
	const {voices}=require("./score-voice-identity")
	assert.deepEqual(voices("pen-fragment",page),voices("pen-chord-corner",page))
	const [a,b]=['pen-chord-corner','pen-fragment'].map((name,i)=>{
		const dir=root+'integral-'+name
		const trace={},e=evalPage(page,dir,trace)
		const counts={heads:e.heads.tpMain,falseHeads:e.heads.fp.length,headStem:e.headStem.recalled,beams:e.beams.found,falseBeams:e.beams.fp.length,stemBeam:e.stemBeam.recalled,
			wrong:e.stemBeam.wrong,unverified:e.stemBeam.unverifiable}
		for(const [k,v] of Object.entries(counts))totals[i][k]=(totals[i][k]||0)+v
		return {data:read('integral-'+name+'/'+page),e,trace}
	})
	const r=b.data.relations,old=a.data.relations
	const signals=r.signals.slice(old.signals.length)
	const added=signals.filter(t=>t.source==='pen-fragment')
	const paths=signals.filter(t=>t.source==='pen-row-exit')
	assert.equal(signals.length,added.length+paths.length)
	const prior=read('score-pen-chord-corner/'+page+'.evidence'),events=read('score-pen-fragment/'+page+'.evidence')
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
	for(const k of ['heads','beams'])assert.deepEqual(a.e[k].fp,b.e[k].fp)
	for(const k of ['headStem','stemBeam','beams']){
		for(const id of a.e[k].foundIds)assert(b.e[k].foundIds.includes(id))
		for(const key of ['wrong','unverifiable'])assert.equal(b.e[k][key],a.e[k][key])
	}
	assert.equal(b.e.heads.tpMain-a.e.heads.tpMain,added.length)
	assert.equal(b.e.headStem.recalled-a.e.headStem.recalled,added.length)
	assert.deepEqual(a.e.stems,b.e.stems)
	assert.equal(b.e.beams.found-a.e.beams.found,paths.length)
	assert.equal(b.e.stemBeam.recalled-a.e.stemBeam.recalled,paths.reduce((sum,t)=>sum+t.stems.length,0))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const t of added){
		assert(t.hypothesis&&t.proof.gap.length)
		assert.deepEqual(t.prior,old.stems.find(s=>s.id===t.proof.stem))
		assert.equal(r.heads.find(h=>h.id===t.heads[0]).duration,null)
		for(const [x,y] of t.proof.gap)assert.equal(im.v[x+y*im.width],0)
		changes.push({page,proof:t.proof})
	}
	for(const e of a.data.res.graph.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	assert.deepEqual(candidates(a.data,im),added.map(t=>t.proof))
	const replay=structuredClone(a.data)
	for(const t of added)require('./pen-fragment').apply(replay,t.proof)
	assert.deepEqual(require('./pen-row-exit').candidates(replay,im),paths.map(t=>t.proof))
	for(const t of paths){
		assert(t.hypothesis)
		for(const id of t.heads)assert.equal(r.heads.find(h=>h.id===id).duration,null)
		changes.push({page,proof:t.proof})
	}
	for(const t of added)for(const [x,y] of t.proof.gap)im.v[x+y*im.width]=1
	assert.deepEqual(candidates(a.data,im),[])
}
const subset=(after,before)=>{
	for(const t of after)assert(before.some(q=>q.page===t.page&&q.stem===t.stem),JSON.stringify(t))
}
const old=read('score-pen-chord-corner/audit')
for(const [i,t] of read('score-pen-fragment/audit').entries())subset(t.errors,old[i].errors)
const a=read('score-pen-chord-corner/evidence-audit'),b=read('score-pen-fragment/evidence-audit')
assert.equal(b.stats.excluded,0)
subset(b.absent,a.absent)
console.table(totals)
fs.writeFileSync(root+'integral-pen-fragment/audit.json',JSON.stringify({totals,changes},null,'\t'))
