'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {decodeGray}=require('../tools/muscima/png')
const {parse,maskAt}=require('../tools/muscima/mung')
const {review,project}=require('./score-whole-owner')
const root='data/int-results/',src=root+'integral-row-entry',dest=root+'integral-whole-owner'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const stats={pages:0,claims:0,rest:0,ambiguous:0,correct:0,wrong:0,unset:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations)
	const trial=previous.wholeOwner
	assert.deepEqual(review(base,previous.emptyRest),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial),r=overlay.relations
	assert.equal(JSON.stringify(base.relations)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withWholeOwner(input,previous,im))===JSON.stringify(overlay),true)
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
		const onStaff=(n,id)=>after.clefTruth.some(t=>t.staff===id&&t.strict&&n.out.includes(t.gt))
		for(const [i,h] of r.heads.entries()){
			const old=base.relations.heads[i],n=gt.byId.get(ref.get(h.id))
			if(h.staff!==old.staff){
				assert.equal(old.staff,null)
				assert.equal(n.cls,'noteheadWhole')
				assert(onStaff(n,h.staff))
				assert.equal(h.pos,null)
				assert.equal(h.duration,null)
				if(!useInkPaths)stats.claims++
			}
			if(useInkPaths||!n||!/^notehead(Full|Half|Whole)$/.test(n.cls))continue
			if(onStaff(n,h.staff))stats.correct++
			else if(h.staff==null)stats.unset++
			else stats.wrong++
		}
		for(const t of trial.rows){
			const n=gt.byId.get(ref.get(t.head))
			assert(t.possible.some(i=>onStaff(n,i)))
			if(t.possible.length>1){
				if(!useInkPaths)stats.ambiguous++
				assert.equal(r.heads.find(h=>h.id===t.head).staff,null)
				continue
			}
			const blocked=t.options.filter(q=>q.blockers.length)
			for(const q of blocked){
				if(q.blockers.some(([k,id])=>k==='head'&&ref.has(id)&&onStaff(gt.byId.get(ref.get(id)),q.staff)))continue
				const [kind,id]=q.blockers[0]
				assert.equal(kind,'measureRest')
				const slot=previous.emptyRest.intervals[id]
				const hits=gt.nodes.filter(n=>n.cls==='restWhole'&&slot.evidence.claims[0].path.ink.some(k=>maskAt(n,k%im.width,Math.floor(k/im.width))))
				assert.equal(hits.length,1)
				assert(onStaff(hits[0],slot.staff))
				assert.equal(review(base).rows.find(v=>v.head===t.head).possible.length,2)
				const {rests}=require('./pen-empty-rest')
				assert.deepEqual(rests(base,im,[slot]),[slot.evidence])
				for(const edge of slot.evidence.claims[0].edges){
					const pts=base.res.graph.edges[edge].points
					const [x,y]=pts[Math.floor(pts.length/2)].map(Math.round)
					const k=y*im.width+x,ink=im.v[k]
					assert(ink)
					im.v[k]=0
					assert.deepEqual(rests(base,im,[slot]),[])
					im.v[k]=ink
				}
				if(!useInkPaths)stats.rest++
			}
			const free={...base,relations:{...base.relations,barlines:[]}}
			assert(!review(free,previous.emptyRest).claims.some(q=>q.head===t.head))
		}
	}
}
console.log(stats)
assert.deepEqual(stats,{pages:15,claims:4,rest:1,ambiguous:0,correct:2434,wrong:11,unset:0})
