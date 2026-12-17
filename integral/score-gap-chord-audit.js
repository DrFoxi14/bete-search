'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {review,project}=require('./score-gap-chord')
const root='data/int-results/',src=root+'integral-gap-ledger',dest=root+'integral-gap-chord'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,links:0,cuts:0,heads:0,errors:0,ledgers:0,correct:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations)
	const trial=previous.gapChord
	assert.deepEqual(review(base,im,previous.gapLedger),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial,im),g=overlay.res.graph
	assert.equal(JSON.stringify(base.relations)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withGapChord(input,previous,im))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const lines=gt.nodes.filter(n=>n.cls==='legerLine')
	stats.pages++
	for(const useInkPaths of [false,true]){
		const first={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,first,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		const ref=new Map(trace.heads)
		for(const k of ['stems','beams','bars','flags','dots','stemBeam'])assert.deepEqual(after[k],before[k])
		for(const k of ['stems','beams'])assert.deepEqual(trace[k],first[k])
		for(const [id,n] of first.heads)assert.equal(ref.get(id),n)
		for(const id of first.ledgerIds)assert(trace.ledgerIds.includes(id))
		for(const id of before.headStem.foundIds)assert(after.headStem.foundIds.includes(id))
		assert.deepEqual(after.ledgers.fp,before.ledgers.fp)
		assert.deepEqual(after.heads.fp,before.heads.fp)
		assert.equal(after.headStem.wrong,before.headStem.wrong)
		assert.equal(after.headStem.recalled,before.headStem.recalled+trial.claims.length)
		assert.equal(after.heads.tpMain,before.heads.tpMain+trial.claims.length)
		assert.equal(after.ledgers.found,before.ledgers.found+trial.claims.length)
		const onStaff=(n,id)=>after.clefTruth.some(t=>t.staff===id&&t.strict&&n.out.includes(t.gt))
		for(const q of trial.claims){
			const stem=new Map(trace.stems).get(q.stem)
			const notes=[q.outer,q.inner].map(id=>gt.byId.get(ref.get(id)))
			assert.equal(q.duration,null)
			assert(!onStaff(notes[0],q.original))
			for(const n of notes){
				assert(n.out.includes(stem)&&onStaff(n,q.staff))
				assert.deepEqual(q.readings,[String(require('./score-duration-reference').duration(gt,n.id,Number(q.unit)))])
			}
			const interior=g.edges.find(e=>e.between?.join()===q.arms.map(a=>a.edge).join())
			assert(interior)
			const ids=new Set()
			for(const edge of [q.evidence[0],...q.arms.map(a=>a.edge),interior.id]){
				const hits=lines.filter(t=>g.edges[edge].points.some(([x,y])=>maskAt(t,Math.round(x),Math.round(y))))
				assert.equal(hits.length,1)
				assert(notes.every(n=>n.out.includes(hits[0].id)))
				assert(trace.ledgerIds.includes(hits[0].id))
				ids.add(hits[0].id)
			}
			assert.equal(ids.size,2)
			if(useInkPaths)continue
			for(const edge of q.evidence){
				const pts=g.edges[edge].points,[x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
				const k=y*im.width+x,ink=im.v[k]
				assert(ink)
				im.v[k]=0
				assert(!review(base,im,previous.gapLedger).claims.some(t=>t.stem===q.stem))
				im.v[k]=ink
				stats.cuts++
			}
		}
		if(!useInkPaths){
			stats.links+=after.headStem.recalled
			stats.heads+=after.heads.tpMain
			stats.errors+=after.heads.fp.length
			stats.ledgers+=after.ledgers.found
			for(const h of overlay.relations.heads){
				const n=gt.byId.get(ref.get(h.id))
				if(n&&/^notehead(Full|Half|Whole)$/.test(n.cls)&&onStaff(n,h.staff))stats.correct++
			}
		}
	}
}
console.log(stats)
assert.deepEqual(stats,{pages:15,links:2423,cuts:4,heads:2446,errors:157,ledgers:448,correct:2443})
