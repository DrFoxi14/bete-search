'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {review,project}=require('./score-gap-dot')
const root='data/int-results/',src=root+'integral-folded-mark',dest=root+'integral-gap-dot'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,claims:0,cuts:0,heads:0,falseHeads:0,stems:0,falseStems:0,links:0,dots:0,falseDots:0,completeLocations:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations)
	const trial=previous.gapDot
	assert.deepEqual(review(base,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial),r=overlay.relations
	assert.equal(JSON.stringify(base.relations)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withGapDot(input,previous,im))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	stats.pages++
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	for(const useInkPaths of [false,true]){
		const first={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,first,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		assert.deepEqual(trace,first)
		for(const k of ['heads','stems','headStem','beams','bars','flags','stemBeam','ledgers'])assert.deepEqual(after[k],before[k])
		for(const id of before.dots.foundIds)assert(after.dots.foundIds.includes(id))
		assert.equal(after.dots.found,before.dots.found+trial.claims.length)
		assert.equal(after.dots.fp,before.dots.fp)
		for(const q of trial.claims){
			const n=gt.byId.get(new Map(trace.heads).get(q.head))
			assert(n.out.includes(new Map(trace.stems).get(q.stem)))
			const pts=require('./gap-mass').pixels(base.res.graph.masses[q.mass])
			const hits=gt.nodes.filter(t=>t.cls==='augmentationDot'&&pts.every(([x,y])=>maskAt(t,x,y)))
			assert.equal(hits.length,1)
			assert(n.out.includes(hits[0].id))
			assert(after.dots.foundIds.includes(hits[0].id))
			assert.equal(q.duration,null)
			assert(q.readings.some(t=>!t.dots))
			const expected=String(require('./score-duration-reference').duration(gt,n.id,Number(q.unit)))
			assert(q.readings.some(t=>t.dots===1&&t.ticks===expected))
			if(useInkPaths)continue
			stats.claims++
			for(const [x,y] of pts){
				const k=y*im.width+x,ink=im.v[k]
				im.v[k]=0
				assert(!review(base,im).claims.some(t=>t.mass===q.mass))
				im.v[k]=ink
				stats.cuts++
			}
		}
		if(useInkPaths)continue
		if(after.heads.gtMain===after.heads.tpMain&&!after.heads.fp.length)stats.completeLocations++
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
assert.deepEqual(stats,{pages:15,claims:1,cuts:46,heads:2446,falseHeads:145,stems:2267,falseStems:151,links:2423,dots:172,falseDots:14,completeLocations:1})
