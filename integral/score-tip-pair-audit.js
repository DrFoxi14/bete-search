'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {review,project}=require('./score-tip-pair')
const {candidates}=require('./pen-tip-pair')
const {pixels}=require('./gap-mass')
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const root='data/int-results/',src=root+'integral-boundary-beam',dest=root+'integral-tip-pair'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const totals={pages:0,claims:0,cuts:0,found:0,fp:0,gt:0}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations),g=base.res.graph
	const trial=previous.tipPair
	assert.deepEqual(review(base,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial)
	assert.equal(JSON.stringify(base.relations)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withTipPair(input,previous,im))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	totals.pages++
	for(const useInkPaths of [false,true]){
		const first={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,first,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		assert.deepEqual(trace,first)
		for(const k of ['heads','stems','headStem','beams','bars','stemBeam','ledgers','dots'])assert.deepEqual(after[k],before[k])
		for(const k of ['hyp','tp','found','stemOk','levelOk'])assert.equal(after.flags[k],before.flags[k]+trial.claims.length)
		assert.equal(after.flags.fp,before.flags.fp)
		if(useInkPaths)continue
		for(const k of ['found','fp','gt'])totals[k]+=after.flags[k]
		if(!trial.claims.length)continue
		const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
		for(const q of trial.claims){
			totals.claims++
			assert.equal(q.duration,null)
			assert(q.readings.some(t=>t.flags===2&&!t.beams))
			assert(q.readings.every(t=>!t.flags||!t.beams))
			const s=base.relations.stems.find(s=>s.id===q.stem)
			const arms=[[q.outer],q.inner].map(ids=>ids.flatMap(i=>g.edges[i].points))
			for(const h of s.heads){
				const head=gt.byId.get(new Map(trace.heads).get(h))
				assert(head.out.includes(new Map(trace.stems).get(s.id)))
				const marks=head.out.map(i=>gt.byId.get(i))
				for(const [i,prefix] of ['flag8th','flag16th'].entries()){
					const n=marks.find(t=>t.cls.startsWith(prefix))
					assert(n&&arms[i].some(([x,y])=>maskAt(n,Math.round(x),Math.round(y))))
				}
			}
			const pts=[...arms.flat(),...g.edges[q.shaft].points,...pixels(g.masses[q.mass])]
			const copy={...im,v:im.v.slice()}
			for(const key of new Set(pts.map(([x,y])=>Math.round(x)+im.width*Math.round(y)))){
				assert(copy.v[key])
				copy.v[key]=0
				assert(!candidates(base,copy).some(t=>t.stem===s.id))
				copy.v[key]=im.v[key]
				totals.cuts++
			}
		}
	}
}
assert.equal(totals.claims,1)
console.log(totals)
