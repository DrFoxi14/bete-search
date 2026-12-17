'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {parse,maskAt}=require('../tools/muscima/mung')
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {review,project}=require('./score-folded-mark')
const root='data/int-results/',src=root+'integral-crossed-fill',dest=root+'integral-folded-mark'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,claims:0,cuts:0,heads:0,falseHeads:0,stems:0,falseStems:0,links:0,dots:0,falseDots:0,completeLocations:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations)
	const trial=previous.foldedMark
	assert.deepEqual(review(base,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial),r=overlay.relations
	assert.equal(JSON.stringify(base.relations)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withFoldedMark(input,previous,im))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	stats.pages++
	for(const q of trial.claims){
		assert.equal(q.duration,null)
		assert.deepEqual(q.readings,[{kind:'rest',ticks:q.unit},{kind:'note',ticks:q.unit}])
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const pts=q.edges.flatMap(i=>base.res.graph.edges[i].points)
		const hits=gt.nodes.filter(n=>n.cls==='restQuarter'&&pts.every(([x,y])=>maskAt(n,Math.round(x),Math.round(y))))
		assert.equal(hits.length,1)
		const symbol=r.symbols.find(t=>t.id===q.symbol)
		assert.equal(symbol.duration,null)
		assert.equal(symbol.kind,'pauză-pătrime')
		assert(symbol.competingNote)
		const mark=r.signals.find(t=>t.source==='pen-folded-mark'&&t.prior.heads[0].id===q.head)
		assert.deepEqual(mark.prior.heads,base.relations.heads.filter(h=>h.id===q.head))
		assert.deepEqual(mark.prior.stems,base.relations.stems.filter(s=>s.id===q.stem))
		assert(!r.links.headStem.some(t=>t.headId===q.head||t.stemId===q.stem))
		assert(!r.signals.some(t=>t.heads?.includes(q.head)||t.stems?.includes(q.stem)))
		for(const id of q.evidence){
			const pts=base.res.graph.edges[id].points,[x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
			const k=y*im.width+x,ink=im.v[k]
			assert(ink)
			im.v[k]=0
			assert(!require('./pen-folded-mark').candidates(base,im).some(t=>t.head===q.head))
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
assert.deepEqual(stats,{pages:15,claims:1,cuts:9,heads:2446,falseHeads:145,stems:2267,falseStems:151,links:2423,dots:171,falseDots:14,completeLocations:1})
