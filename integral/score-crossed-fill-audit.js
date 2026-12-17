'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {review,project}=require('./score-crossed-fill')
const root='data/int-results/',src=root+'integral-isolated-owner',dest=root+'integral-crossed-fill'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,claims:0,cuts:0,heads:0,falseHeads:0,stems:0,falseStems:0,links:0,dots:0,falseDots:0,falseLedgers:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations)
	const trial=previous.crossedFill
	assert.deepEqual(review(base,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial),r=overlay.relations
	assert.equal(JSON.stringify(base.relations)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withCrossedFill(input,previous,im))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	stats.pages++
	for(const q of trial.claims){
		assert.equal(q.duration,null)
		assert.deepEqual(q.conflicts.map(t=>t.staff),q.staves)
		const mark=r.signals.find(t=>t.source==='pen-crossed-fill'&&t.prior.stems[0].id===q.stem)
		assert.deepEqual(mark.prior.heads,base.relations.heads.filter(h=>q.heads.includes(h.id)))
		assert.deepEqual(mark.prior.stems,base.relations.stems.filter(s=>s.id===q.stem))
		assert(!r.links.headStem.some(t=>q.heads.includes(t.headId)||t.stemId===q.stem))
		assert(!r.signals.some(t=>t.heads?.some(i=>q.heads.includes(i))||t.stems?.includes(q.stem)))
		assert.deepEqual(mark.prior.ledgers.map(t=>t.id),q.ledgers)
		for(const id of [...q.shaft,...q.crossings.flat()]){
			const pts=base.res.graph.edges[id].points,[x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
			const k=y*im.width+x,ink=im.v[k]
			assert(ink)
			im.v[k]=0
			const retained=require('./pen-crossed-fill').candidates(base,im).find(t=>t.stem===q.stem)
			if(q.shaft.includes(id))assert(!retained)
			else assert(!retained?.crossings.some(pair=>pair.includes(id)))
			im.v[k]=ink
			stats.cuts++
		}
		stats.claims++
	}
	for(const useInkPaths of [false,true]){
		const first={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,first,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		assert.deepEqual(trace,first)
		for(const k of ['beams','bars','flags','stemBeam','dots'])assert.deepEqual(after[k],before[k])
		for(const k of ['heads','stems','ledgers']){
			const ids=trial.claims.flatMap(q=>k==='heads'?q.heads:k==='stems'?[q.stem]:q.ledgers)
			const kept=before[k].fp.filter(f=>!ids.includes(f.id))
			assert.equal(kept.length,before[k].fp.length-ids.length)
			assert.deepEqual(after[k].fp,kept)
		}
		for(const key of ['foundIds','recalled','wrong','ok'])assert.deepEqual(after.headStem[key],before.headStem[key])
		assert.equal(after.headStem.unverifiable,before.headStem.unverifiable-trial.claims.flatMap(q=>q.heads).length)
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
		stats.falseLedgers+=after.ledgers.fp.length
	}
}
console.log(stats)
assert.deepEqual(stats,{pages:15,claims:2,cuts:10,heads:2446,falseHeads:146,stems:2267,falseStems:152,links:2423,dots:171,falseDots:14,falseLedgers:199})
