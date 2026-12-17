'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {review,project}=require('./score-frame-face')
const {resolve,models}=require('./score-system')
const {parse,maskAt}=require('../tools/muscima/mung')
const {sampled}=require('./anchor-cycle')
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const root='data/int-results/',src=root+'integral-system-trace',dest=root+'integral-frame-face'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const totals={pages:0,claims:0,cuts:0,bars:0,falseBars:0,heads:0,falseHeads:0,stems:0,falseStems:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations),trial=previous.frameFace
	assert.deepEqual(review(base,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial),gain=trial.claims.length
	assert.equal(JSON.stringify(base.relations)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withFrameFace(input,previous,im))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	totals.pages++
	for(const useInkPaths of [false,true]){
		const first={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,first,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		assert.deepEqual(trace,first)
		for(const k of ['beams','flags','stemBeam','ledgers','dots'])assert.deepEqual(after[k],before[k])
		for(const [k,field] of [['heads','head'],['stems','stem']]){
			const removed=trial.claims.map(q=>q[field])
			assert(removed.every(id=>before[k].fp.some(t=>t.id===id)))
			assert.deepEqual(after[k],{...before[k],idsr:before[k].idsr-gain,fp:before[k].fp.filter(t=>!removed.includes(t.id))})
		}
		assert.deepEqual(after.headStem,{...before.headStem,idsr:before.headStem.idsr-gain,unverifiable:before.headStem.unverifiable-gain})
		assert.equal(after.bars.found,before.bars.found+gain)
		assert.equal(after.bars.tp,before.bars.tp+gain)
		assert.deepEqual(after.bars.fp,before.bars.fp)
		assert(after.bars.gtMissed.every(n=>before.bars.gtMissed.some(t=>t.id===n.id)))
		if(useInkPaths)continue
		totals.bars+=after.bars.found
		totals.falseBars+=after.bars.fp.length
		totals.heads+=after.heads.tpMain
		totals.falseHeads+=after.heads.fp.length
		totals.stems+=after.stems.found
		totals.falseStems+=after.stems.fp.length
		if(!gain)continue
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		for(const q of trial.claims){
			totals.claims++
			const prior=overlay.relations.signals.find(t=>t.source==='pen-frame-face'&&t.proof.head===q.head).prior
			assert.deepEqual(prior.heads,[base.relations.heads.find(h=>h.id===q.head)])
			assert.deepEqual(prior.stems,[base.relations.stems.find(s=>s.id===q.stem)])
			for(const m of models){
				const model=resolve(overlay,m.allowUnlinked,m.reviewFill)
				assert(!model.reconstructed&&model.open.some(t=>t.staff===q.staff&&t.reason==='frame-or-head'&&t.ref===q.stem))
				assert(!model.vars.some(t=>t.kind==='stem'&&t.ref===q.stem))
			}
			const pts=q.edges.flatMap(i=>sampled(base.res.graph.edges[i]).points)
			const refs=before.bars.gtMissed.filter(n=>!after.bars.gtMissed.some(t=>t.id===n.id)).map(n=>gt.byId.get(n.id))
			const hits=refs.map(n=>pts.filter(([x,y])=>maskAt(n,Math.round(x),Math.round(y))).length)
			assert.equal(hits.filter(Boolean).length,1)
			console.log(page,hits,pts.length)
			const copy={...im,v:im.v.slice()}
			for(const k of new Set(pts.map(([x,y])=>Math.round(x)+im.width*Math.round(y)))){
				assert(copy.v[k])
				copy.v[k]=0
				assert(!review(base,copy).claims.some(t=>t.line===q.line))
				copy.v[k]=im.v[k]
				totals.cuts++
			}
		}
	}
}
assert.equal(totals.claims,1)
console.log(totals)
