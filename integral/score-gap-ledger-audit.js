'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {review,project}=require('./score-gap-ledger')
const root='data/int-results/',src=root+'integral-gap-contact',dest=root+'integral-gap-ledger'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,links:0,cuts:0,prior:0,found:0,errors:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations)
	const trial=previous.gapLedger
	assert.deepEqual(review(base,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial),g=overlay.res.graph
	assert.equal(JSON.stringify(base.relations)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withGapLedger(input,previous,im))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const lines=gt.nodes.filter(n=>n.cls==='legerLine')
	stats.pages++
	for(const useInkPaths of [false,true]){
		const first={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,first,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		const ref=new Map(trace.heads)
		for(const k of ['heads','stems','beams','bars','flags','dots','headStem','stemBeam'])assert.deepEqual(after[k],before[k])
		for(const k of ['heads','stems','beams'])assert.deepEqual(trace[k],first[k])
		for(const id of first.ledgerIds)assert(trace.ledgerIds.includes(id))
		assert.deepEqual(after.ledgers.fp,before.ledgers.fp)
		const added=new Set()
		for(const q of trial.claims){
			const pts=g.edges[q.edge].points,n=gt.byId.get(ref.get(q.head))
			const hits=lines.filter(t=>pts.some(([x,y])=>maskAt(t,Math.round(x),Math.round(y))))
			assert.equal(hits.length,1)
			assert(n.out.includes(hits[0].id))
			assert(n.out.includes(new Map(trace.stems).get(q.stem)))
			assert(trace.ledgerIds.includes(hits[0].id))
			if(!first.ledgerIds.includes(hits[0].id))added.add(hits[0].id)
			if(useInkPaths)continue
			stats.links++
			const [x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
			const k=y*im.width+x,ink=im.v[k]
			assert(ink)
			im.v[k]=0
			assert(!review(base,im).claims.some(t=>t.edge===q.edge))
			im.v[k]=ink
			stats.cuts++
		}
		assert.deepEqual(new Set(trace.ledgerIds.filter(i=>!first.ledgerIds.includes(i))),added)
		if(!useInkPaths){
			stats.prior+=before.ledgers.found
			stats.found+=after.ledgers.found
			stats.errors+=after.ledgers.fp.length
		}
	}
}
console.log(stats)
assert.deepEqual(stats,{pages:15,links:6,cuts:6,prior:441,found:447,errors:201})
