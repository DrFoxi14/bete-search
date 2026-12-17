'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {review,project}=require('./score-isolated-owner')
const root='data/int-results/',src=root+'integral-staff-bridge',dest=root+'integral-isolated-owner'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,claims:0,cuts:0,heads:0,falseHeads:0,stems:0,falseStems:0,links:0,dots:0,falseDots:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations)
	const trial=previous.isolatedOwner
	assert.deepEqual(review(base,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial),r=overlay.relations
	assert.equal(JSON.stringify(base.relations)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withIsolatedOwner(input,previous,im))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	stats.pages++
	for(const q of trial.claims){
		assert.equal(q.duration,null)
		assert.deepEqual(q.conflicts.map(t=>t.staff),q.staves)
		assert(q.ink.every(k=>im.v[k]))
		const mark=r.signals.find(t=>t.source==='pen-isolated-owner'&&t.prior.heads[0].id===q.head)
		assert.deepEqual(mark.prior.heads,base.relations.heads.filter(h=>h.id===q.head))
		assert.deepEqual(mark.prior.stems,base.relations.stems.filter(s=>s.id===q.stem))
		assert(!r.links.headStem.some(t=>t.headId===q.head||t.stemId===q.stem))
		assert(!r.signals.some(t=>t.heads?.includes(q.head)||t.stems?.includes(q.stem)))
		for(const id of q.edges){
			const pts=base.res.graph.edges[id].points,[x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
			const k=y*im.width+x,ink=im.v[k]
			assert(ink)
			im.v[k]=0
			assert(!require('./pen-isolated-owner').candidates(base,im).some(t=>t.head===q.head))
			im.v[k]=ink
			stats.cuts++
		}
		stats.claims++
	}
	for(const useInkPaths of [false,true]){
		const first={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,first,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		assert.deepEqual(trace,first)
		for(const k of ['beams','bars','flags','stemBeam','ledgers'])assert.deepEqual(after[k],before[k])
		for(const k of ['heads','stems']){
			const key=k==='heads'?'head':'stem'
			const kept=before[k].fp.filter(f=>!trial.claims.some(q=>q[key]===f.id))
			assert.equal(kept.length,before[k].fp.length-trial.claims.length)
			assert.deepEqual(after[k].fp,kept)
		}
		for(const key of ['foundIds','recalled','wrong','ok'])assert.deepEqual(after.headStem[key],before.headStem[key])
		assert.equal(after.headStem.unverifiable,before.headStem.unverifiable-trial.claims.length)
		assert.deepEqual(after.dots.foundIds,before.dots.foundIds)
		assert(after.dots.fp<=before.dots.fp)
		if(useInkPaths)continue
		stats.heads+=after.heads.tpMain
		stats.falseHeads+=after.heads.fp.length
		stats.stems+=after.stems.found
		stats.falseStems+=after.stems.fp.length
		stats.links+=after.headStem.recalled
		stats.dots+=after.dots.found
		stats.falseDots+=after.dots.fp
	}
}
console.log(stats)
assert.deepEqual(stats,{pages:15,claims:7,cuts:18,heads:2446,falseHeads:150,stems:2267,falseStems:154,links:2423,dots:171,falseDots:14})
