'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {review,project}=require('./score-system-trace')
const {resolve,models}=require('./score-system')
const {parse,maskAt}=require('../tools/muscima/mung')
const {sampled}=require('./anchor-cycle')
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const root='data/int-results/',src=root+'integral-boundary-hook',dest=root+'integral-system-trace'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const totals={pages:0,interior:0,claims:0,cuts:0,found:0,fp:0,gt:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations),trial=previous.systemTrace
	assert.deepEqual(review(base,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial)
	assert.equal(JSON.stringify(base.relations)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withSystemTrace(input,previous,im))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	totals.pages++
	for(const useInkPaths of [false,true]){
		const first={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,first,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		assert.deepEqual(trace,first)
		for(const k of ['heads','stems','headStem','beams','flags','stemBeam','ledgers','dots'])assert.deepEqual(after[k],before[k])
		const gain=trial.claims.length
		assert.equal(after.bars.found,before.bars.found+gain)
		assert.equal(after.bars.tp,before.bars.tp+gain)
		assert.deepEqual(after.bars.fp,before.bars.fp)
		assert(after.bars.gtMissed.every(n=>before.bars.gtMissed.some(t=>t.id===n.id)))
		if(useInkPaths)continue
		totals.found+=after.bars.found
		totals.fp+=after.bars.fp.length
		totals.gt+=after.bars.gt
		if(!gain)continue
		for(const m of models){
			const run=a=>resolve(a,m.allowUnlinked,m.reviewFill)
			assert.deepEqual(run(overlay),run(base))
		}
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		const refs=before.bars.gtMissed.filter(n=>!after.bars.gtMissed.some(t=>t.id===n.id)).map(n=>gt.byId.get(n.id))
		for(const q of trial.claims){
			if(q.bracketingBars){
				totals.interior++
				assert.equal(q.staves.length,1)
				const owners=q.bracketingBars.map(id=>{
					const b=base.relations.barlines.find(t=>t.id===id)
					const mid=[Math.round((b.x1+b.x2)/2),Math.round((b.y1+b.y2)/2)]
					const hits=gt.nodes.filter(n=>n.cls==='barline'&&maskAt(n,...mid))
					assert.equal(hits.length,1)
					return hits[0].id
				})
				assert.equal(new Set([...owners,...refs.map(n=>n.id)]).size,owners.length+refs.length)
				const independent={...base,relations:{...base.relations,heads:[]}}
				assert.deepEqual(review(independent,im),trial)
			}else totals.claims++
			const l=base.res.lines.find(l=>l.id===q.line)
			const pts=sampled(l).points
			const hits=refs.map(n=>pts.filter(([x,y])=>maskAt(n,Math.round(x),Math.round(y))).length)
			assert.equal(hits.filter(Boolean).length,1)
			console.log(page,q.marks.length,q.missing,hits,pts.length)
			const copy={...im,v:im.v.slice()}
			const cuts=new Set([pts[0],pts.at(-1),...q.edges.map(id=>base.res.graph.edges[id].points[0])]
				.map(([x,y])=>Math.round(x)+im.width*Math.round(y)))
			const keys=new Set(pts.map(([x,y])=>Math.round(x)+im.width*Math.round(y)))
			cuts.add([...keys][Math.floor(keys.size/2)])
			for(const k of cuts)if(keys.has(k)){
				assert(copy.v[k])
				copy.v[k]=0
				assert(!review(base,copy).claims.some(t=>t.line===q.line))
				copy.v[k]=im.v[k]
				totals.cuts++
			}
		}
	}
}
assert.equal(totals.claims,2)
assert.equal(totals.interior,1)
console.log(totals)
