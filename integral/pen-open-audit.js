'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {index}=require('./cross-index')
const {candidates}=require('./pen-open')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const totals=[{},{}],changes=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['pen-bridge','pen-open'].map((name,i)=>{
		const dir=root+'integral-'+name
		const trace={},e=evalPage(page,dir,trace)
		const counts={beams:e.beams.found,falseBeams:e.beams.fp.length,stemBeam:e.stemBeam.recalled,
			wrong:e.stemBeam.wrong,unverified:e.stemBeam.unverifiable}
		for(const [k,v] of Object.entries(counts))totals[i][k]=(totals[i][k]||0)+v
		return {data:read('integral-'+name+'/'+page),e,trace}
	})
	const r=b.data.relations,old=a.data.relations
	const added=r.signals.slice(old.signals.length)
	const prior=read('score-pen-bridge/'+page+'.evidence'),events=read('score-pen-open/'+page+'.evidence')
	for(const t of prior){
		const now=events.find(u=>u.stem===t.stem)
		for(const q of t.options)assert(now.options.some(o=>o.count===q.count&&o.flag===q.flag&&o.d===q.d&&o.hollow===q.hollow))
	}
	if(!added.length){
		assert.deepEqual(a.data,b.data)
		continue
	}
	assert(!b.data.brain)
	assert.deepEqual(a.data.res,b.data.res)
	assert.deepEqual(old.staves,r.staves)
	for(const k of ['heads','stems'])assert.deepEqual(a.trace[k],b.trace[k])
	for(const k of ['bars','headStem','flags','ledgers'])assert.deepEqual(a.e[k],b.e[k],k)
	for(const k of ['beams','stemBeam'])assert.deepEqual(a.e[k].foundIds,b.e[k].foundIds)
	for(const k of ['wrong','unverifiable'])assert(b.e.stemBeam[k]<=a.e.stemBeam[k])
	const ids=added.map(t=>t.proof.beam)
	assert.deepEqual(b.e.beams.fp,a.e.beams.fp.filter(t=>!ids.includes(t.id)))
	assert.equal(a.e.beams.fp.length-b.e.beams.fp.length,added.length)
	const model=read('score-pen-open/'+page+'.fill')
	for(const {proof:p,source,prior} of added){
		assert.equal(source,'pen-open')
		assert.deepEqual(prior.beam,old.beams.find(b=>b.id===p.beam))
		assert(!r.links.beamStem.some(t=>t.beamId===p.beam))
		assert(!r.signals.some(t=>t.incidence?.beams?.includes(p.beam)))
		for(const list of ['unexplained','residual','disagree'])
			assert(!(r[list]||[]).some(t=>t.touches?.beams?.includes(p.beam)))
		for(const id of p.stems){
			const s=r.stems.find(s=>s.id===id)
			assert(s.hypothesis&&!s.beams.length)
			assert(s.alternatives.some(q=>q.source==='punte-deschisă'&&q.beamCount===old.stems.find(t=>t.id===id).beamCount))
			assert(model.open.some(o=>o.reason==='open-bridge'&&o.ref===id))
			assert(s.heads.every(j=>r.heads.find(h=>h.id===j).duration===null))
		}
		changes.push({page,proof:p})
	}
	const ctx=index(a.data)
	for(const e of ctx.g.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	assert.deepEqual(candidates(ctx),added.map(t=>t.proof))
}
const subset=(after,before)=>{
	for(const t of after)assert(before.some(q=>q.page===t.page&&q.stem===t.stem),JSON.stringify(t))
}
const old=read('score-pen-bridge/audit')
for(const [i,t] of read('score-pen-open/audit').entries())subset(t.errors,old[i].errors)
const a=read('score-pen-bridge/evidence-audit'),b=read('score-pen-open/evidence-audit')
assert.equal(b.stats.excluded,0)
subset(b.absent,a.absent)
console.table(totals)
fs.writeFileSync(root+'integral-pen-open/audit.json',JSON.stringify({totals,changes},null,'\t'))
