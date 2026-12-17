'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const {duration}=require('./score-duration-reference')
const entered=process.argv.includes('--row-entry')
const {project}=require('./score-gap-staff')
const review=require('./score-gap-staff')[entered?'rowEntry':'review']
const recompose=require('./score-review-graph')[entered?'withRowEntry':'withGapStaff']
const root='data/int-results/',src=root+(entered?'integral-gap-staff':'integral-staff-chain')
const dest=root+(entered?'integral-row-entry':'integral-gap-staff')
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,claims:0,cuts:0,prior:0,correct:0,wrong:0,unknown:0,compatible:0,disputed:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const trial=entered?previous.rowEntry:previous.gapStaff
	assert.deepEqual(review(input,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations)
	const overlay=project(base,trial,entered),r=overlay.relations,g=overlay.res.graph
	assert.equal(JSON.stringify(base.relations)===prior,true)
	assert.equal(JSON.stringify(recompose(input,previous,im))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')

	stats.pages++
	for(const useInkPaths of [false,true]){
		const first={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,first,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		const ref=new Map(trace.heads)
		assert.deepEqual(trace,first)
		for(const k of ['heads','stems','beams','bars','flags','dots','headStem','stemBeam','ledgers'])assert.deepEqual(after[k],before[k])
		for(const i of first.ledgerIds)assert(trace.ledgerIds.includes(i))
		assert.deepEqual(after.ledgers.fp,before.ledgers.fp)
		const onStaff=(n,id)=>after.clefTruth.some(t=>t.staff===id&&t.strict&&n.out.includes(t.gt))
		for(const [i,h] of r.heads.entries()){
			const old=base.relations.heads[i],n=gt.byId.get(ref.get(h.id))
			if(h.staff!==old.staff){
				assert(n&&onStaff(n,h.staff)&&!onStaff(n,old.staff))
				assert.equal(h.pos,null)
			}
			if(useInkPaths||!n||!/^notehead(Full|Half|Whole)$/.test(n.cls))continue
			if(onStaff(n,old.staff))stats.prior++
			if(onStaff(n,h.staff))stats.correct++
			else if(after.clefTruth.some(t=>t.strict&&n.out.includes(t.gt)))stats.wrong++
			else stats.unknown++
		}
		for(const q of trial.claims){
			const stem=new Map(trace.stems).get(q.stem),s=r.stems.find(s=>s.id===q.stem)
			const n=gt.byId.get(ref.get(q.head))
			assert.equal(s.staff,q.staff)
			assert.equal(q.duration,null)
			assert.equal(q.position,null)
			assert(onStaff(n,q.staff))
			assert(n.out.includes(stem))
			if(useInkPaths)continue
			stats.claims++
			const ticks=String(duration(gt,n.id,Number(q.unit)))
			if(q.readings.some(v=>v.ticks===ticks))stats.compatible++
			else stats.disputed++
			for(const i of q.evidence){
				const pts=g.edges[i].points,[x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
				const k=y*im.width+x,ink=im.v[k]
				assert(ink)
				im.v[k]=0
				assert(!review(input,im).claims.some(t=>t.stem===q.stem))
				im.v[k]=ink
				stats.cuts++
			}
		}
	}
}
console.log(stats)
if(!entered)assert.deepEqual(stats,{pages:15,claims:10,cuts:11,prior:2415,correct:2425,wrong:20,unknown:0,compatible:9,disputed:1})
else assert.deepEqual(stats,{pages:15,claims:5,cuts:22,prior:2425,correct:2430,wrong:15,unknown:0,compatible:5,disputed:0})
