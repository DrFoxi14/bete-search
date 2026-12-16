'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {candidates}=require('./pen-chord')
const root='data/int-results/'
const read=p=>JSON.parse(fs.readFileSync(root+p+'.json','utf8'))
const totals=[{},{}],changes=[]
assert.equal(pages.length,15)
for(const page of pages){
	const [a,b]=['pen-reversal','pen-chord'].map((name,i)=>{
		const dir=root+'integral-'+name
		const trace={},e=evalPage(page,dir,trace)
		const counts={stems:e.stems.found,falseStems:e.stems.fp.length,heads:e.heads.tpMain,falseHeads:e.heads.fp.length,headStem:e.headStem.recalled,beams:e.beams.found,falseBeams:e.beams.fp.length,stemBeam:e.stemBeam.recalled,
			wrong:e.headStem.wrong,unverified:e.headStem.unverifiable,falseFlags:e.flags.fp}
		for(const [k,v] of Object.entries(counts))totals[i][k]=(totals[i][k]||0)+v
		return {data:read('integral-'+name+'/'+page),e,trace}
	})
	const r=b.data.relations,old=a.data.relations
	const added=r.signals.filter(t=>t.source==='pen-chord')
	const prior=read('score-pen-reversal/'+page+'.evidence'),events=read('score-pen-chord/'+page+'.evidence')
	for(const t of prior){
		const now=events.find(u=>u.stem===t.stem)
		assert.deepEqual(t.priorAnchor,now.priorAnchor)
		for(const q of t.options)assert(now.options.some(o=>o.count===q.count&&o.flag===q.flag&&o.d===q.d&&o.hollow===q.hollow))
	}
	if(!added.length){
		assert.deepEqual(a.data,b.data)
		continue
	}
	assert(!b.data.brain)
	assert.deepEqual(a.data.res,b.data.res)
	assert.deepEqual(old.staves,r.staves)
	assert.deepEqual(a.trace.stems,b.trace.stems)
	for(const [id,gt] of a.trace.heads)assert.equal(new Map(b.trace.heads).get(id),gt)
	for(const k of ['bars','ledgers','beams','stemBeam','dots','flags'])assert.deepEqual(a.e[k],b.e[k],k)
	for(const id of a.e.headStem.foundIds)assert(b.e.headStem.foundIds.includes(id))
	for(const id of a.trace.stemIds)assert(b.trace.stemIds.includes(id))
	for(const k of ['heads','stems'])assert.deepEqual(a.e[k].fp,b.e[k].fp)
	assert.equal(b.e.headStem.wrong,a.e.headStem.wrong)
	assert.equal(b.e.headStem.unverifiable,a.e.headStem.unverifiable)
	assert.equal(b.e.heads.tpMain-a.e.heads.tpMain,added.length)
	assert.equal(b.e.headStem.recalled-a.e.headStem.recalled,added.length)
	const model=read('score-pen-chord/'+page+'.fill')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),m=read('pen-route/'+page)
	assert.deepEqual(candidates(a.data,m,im),added.map(t=>t.proof))
	for(const {proof:p,prior,heads} of added){
		const h=r.heads.find(t=>t.id===heads[1]),s=r.stems.find(t=>t.id===p.stem)
		assert.deepEqual(prior.head,old.heads.find(t=>t.id===p.head))
		assert.deepEqual(prior.stem,old.stems.find(t=>t.id===p.stem))
		assert.deepEqual(s.headPoint,prior.stem.headPoint)
		assert.deepEqual(s.freePoint,p.free)
		assert(h.hypothesis&&h.duration===null&&h.hollow==null&&s.hypothesis)
		assert(s.heads.every(id=>r.heads.find(t=>t.id===id).duration===null))
		assert(model.open.some(o=>o.reason==='open-chord'&&o.ref===p.stem))
		for(const i of [...p.edges,...p.route]){
			const v=im.v.slice()
			for(const [x,y] of a.data.res.graph.edges[i].points)v[Math.round(y)*im.width+Math.round(x)]=0
			assert(!candidates(a.data,m,{...im,v}).some(q=>q.stem===p.stem))
		}
		changes.push({page,p})
	}
	for(const e of a.data.res.graph.edges){
		;[e.a,e.b]=[e.b,e.a]
		e.points.reverse()
	}
	const reversed=candidates(a.data,m,im)
	assert.deepEqual(reversed.map(p=>[p.stem,p.route,p.faces]),added.map(({proof:p})=>[p.stem,p.route,p.faces]))
}
const subset=(after,before)=>{
	for(const t of after)assert(before.some(q=>q.page===t.page&&q.stem===t.stem),JSON.stringify(t))
}
const old=read('score-pen-reversal/audit')
for(const [i,t] of read('score-pen-chord/audit').entries())subset(t.errors,old[i].errors)
const a=read('score-pen-reversal/evidence-audit'),b=read('score-pen-chord/evidence-audit')
assert.equal(b.stats.excluded,0)
subset(b.absent,a.absent)
console.table(totals)
fs.writeFileSync(root+'integral-pen-chord/audit.json',JSON.stringify({totals,changes},null,'\t'))
