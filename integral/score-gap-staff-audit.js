'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse}=require('../tools/muscima/mung')
const {duration}=require('./score-duration-reference')
const [key,mode,compose,from,to]={
	'--gap-staff':['gapStaff','gap','withGapStaff','staff-chain','gap-staff'],
	'--row-entry':['rowEntry','entry','withRowEntry','gap-staff','row-entry'],
	'--beam-owner':['beamOwner','beam','withBeamOwner','whole-owner','beam-owner'],
	'--gap-contact':['gapContact','gap','withGapContact','beam-owner','gap-contact']
}[process.argv[2]||'--gap-staff']
const beam=mode==='beam',entered=mode==='entry',contact=key==='gapContact'
const {project}=require('./score-gap-staff')
const review=require('./score-gap-staff')[key==='gapStaff'?'review':key]
const recompose=require('./score-review-graph')[compose]
const root='data/int-results/',src=root+'integral-'+from,dest=root+'integral-'+to
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const conflicts=[]
const stats={pages:0,claims:0,cuts:0,prior:0,correct:0,wrong:0,unknown:0,compatible:0,disputed:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const trial=previous[key]
	const source=beam||contact?read(src+'/'+page):input
	assert.deepEqual(review(source,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations)
	const overlay=project(base,trial,mode),r=overlay.relations,g=overlay.res.graph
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
			assert.equal(s.staff,beam?q.original:q.staff)
			assert.equal(q.duration,null)
			assert.equal(q.position,null)
			assert(onStaff(n,q.staff))
			assert(n.out.includes(stem))
			if(contact)for(const id of q.beams)assert(new Map(trace.beams).get(id)?.some(i=>n.out.includes(i)))
			if(useInkPaths)continue
			if(beam){
				assert(q.conflicts.some(t=>t.reason==='chord-ownership'&&t.staff===q.original))
				const peers=q.peers.filter(t=>new Map(trace.beams).get(t.beam)?.some(i=>n.out.includes(i)&&
					t.heads.every(j=>gt.byId.get(ref.get(j))?.out.includes(i))))
				if(!peers.length)conflicts.push([page,q.head])
				for(const t of q.peers){
					for(const id of t.heads)assert(onStaff(gt.byId.get(ref.get(id)),q.staff))
					for(const i of t.path){
						const pts=g.edges[i].points,[x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
						const k=y*im.width+x,ink=im.v[k]
						assert(ink)
						im.v[k]=0
						const retained=review(source,im).claims.find(a=>a.stem===q.stem)
						assert(!retained?.peers.some(a=>a.stem===t.stem))
						im.v[k]=ink
					}
				}
			}
			stats.claims++
			const ticks=String(duration(gt,n.id,Number(q.unit)))
			if(q.readings.some(v=>v.ticks===ticks))stats.compatible++
			else stats.disputed++
			for(const i of q.evidence){
				const pts=g.edges[i].points,[x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
				const k=y*im.width+x,ink=im.v[k]
				assert(ink)
				im.v[k]=0
				assert(!review(source,im).claims.some(t=>t.stem===q.stem))
				im.v[k]=ink
				stats.cuts++
			}
		}
	}
}
console.log(stats)
if(beam){
	console.log(conflicts)
	assert.equal(conflicts.length,2)
	assert.deepEqual(stats,{pages:15,claims:4,cuts:8,prior:2434,correct:2438,wrong:7,unknown:0,compatible:3,disputed:1})
}
else if(contact)assert.deepEqual(stats,{pages:15,claims:3,cuts:5,prior:2438,correct:2441,wrong:4,unknown:0,compatible:3,disputed:0})
else if(!entered)assert.deepEqual(stats,{pages:15,claims:10,cuts:11,prior:2415,correct:2425,wrong:20,unknown:0,compatible:9,disputed:1})
else assert.deepEqual(stats,{pages:15,claims:5,cuts:22,prior:2425,correct:2430,wrong:15,unknown:0,compatible:5,disputed:0})
