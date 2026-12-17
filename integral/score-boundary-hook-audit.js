'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {review,project}=require('./score-boundary-hook')
const {candidates}=require('./pen-boundary-hook')
const {resolve}=require('./score-system')
const {parse}=require('../tools/muscima/mung')
const {decodeGray}=require('../tools/muscima/png')
const {evalPage}=require('../tools/muscima/evaluate')
const root='data/int-results/',src=root+'integral-tip-pair',dest=root+'integral-boundary-hook'
const read=k=>JSON.parse(fs.readFileSync(k+'.json'))
fs.mkdirSync(dest,{recursive:true})
const totals={pages:0,claims:0,cuts:0,found:0,fp:0,links:0,wrong:0}
// Enumerate the complete incidence subsystem. Individual support witnesses
// are insufficient for checking whether all heads can be read together.
function joint(input,trace,gt,group){
	const m=resolve(input,true,true),heads=new Map(trace.heads),stems=new Map(trace.stems)
	const parts=m.independent.filter(c=>c.ids.some(i=>m.vars[i].kind==='stem'&&group.includes(m.vars[i].ref)))
	const ids=parts.flatMap(c=>c.ids),rows=parts.flatMap(c=>c.rows.map(i=>m.rows[i]))
	const notes=ids.filter(i=>m.vars[i].kind==='stem')
	assert.deepEqual(new Set(notes.map(i=>m.vars[i].ref)),new Set(group))
	const refs=notes.flatMap(i=>m.vars[i].heads.map(h=>{
		const n=gt.byId.get(heads.get(h))
		assert(n.out.includes(stems.get(m.vars[i].ref)))
		const marks=n.out.map(j=>gt.byId.get(j).cls)
		return {i,hollow:n.cls==='noteheadHalf',count:marks.filter(t=>t==='beam').length,
			flag:marks.filter(t=>t.startsWith('flag')).length,d:marks.filter(t=>t==='augmentationDot').length}
	}))
	const w=[],result={heads:refs.length,admissible:0,compatible:0}
	function walk(k){
		if(k<ids.length){
			const i=ids[k]
			for(const j of m.vars[i].retained){w[i]=j;walk(k+1)}
			return
		}
		if(!rows.every(row=>row.terms.reduce((s,t)=>s+t.values[w[t.id]],0n)===row.target))return
		result.admissible++
		if(refs.every(({i,...expect})=>{
			const c=m.vars[i].choices[w[i]]
			return c.reading!=='unassigned'&&Object.keys(expect).every(key=>c[key]===expect[key])
		}))result.compatible++
	}
	walk(0)
	return result
}
for(const page of pages){
	const input=read(root+'integral-pen-row-contact/'+page),previous=read(root+'score-pen-row-contact/'+page+'.review')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const base=read(src+'/'+page),prior=JSON.stringify(base.relations),g=base.res.graph
	const trial=previous.boundaryHook
	assert.deepEqual(review(base,im),trial)
	assert(trial.conditional&&!trial.reconstructed)
	const overlay=project(base,trial)
	assert.equal(JSON.stringify(base.relations)===prior,true)
	assert.equal(JSON.stringify(require('./score-review-graph').withBoundaryHook(input,previous,im))===JSON.stringify(overlay),true)
	fs.writeFileSync(dest+'/'+page+'.json',JSON.stringify(overlay))
	fs.copyFileSync(src+'/'+page+'.meta.json',dest+'/'+page+'.meta.json')
	totals.pages++
	for(const useInkPaths of [false,true]){
		const first={ledgerIds:[]},trace={ledgerIds:[]}
		const before=evalPage(page,src,first,{useInkPaths}),after=evalPage(page,dest,trace,{useInkPaths})
		for(const k of ['heads','stems','headStem','flags','ledgers','dots'])assert.deepEqual(after[k],before[k])
		// Releasing the compound carrier can free pixels on a missed bar.
		const bars=b=>({...b,gtMissed:b.gtMissed.map(({own,...t})=>t)})
		assert.deepEqual(bars(after.bars),bars(before.bars))
		for(const [i,t] of after.bars.gtMissed.entries()){
			const old=before.bars.gtMissed[i].own
			assert((t.own.beam||0)<=(old.beam||0))
			assert.equal(t.own.area,old.area)
		}
		const gain=trial.claims.length
		assert.equal(after.beams.found,before.beams.found+gain)
		assert.equal(after.beams.fp.length,before.beams.fp.length-gain)
		assert.equal(after.stemBeam.recalled,before.stemBeam.recalled+gain)
		assert.equal(after.stemBeam.wrong,before.stemBeam.wrong)
		for(const k of ['beams','stemBeam'])assert(before[k].foundIds.every(id=>after[k].foundIds.includes(id)))
		if(useInkPaths)continue
		totals.found+=after.beams.found
		totals.fp+=after.beams.fp.length
		totals.links+=after.stemBeam.recalled
		totals.wrong+=after.stemBeam.wrong
		for(const q of trial.claims){
			totals.claims++
			const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
			const group=base.relations.beamGroups.find(t=>t.includes(q.stem))
			const a=joint(base,first,gt,group),b=joint(overlay,trace,gt,group)
			console.log({a,b})
			assert.equal(a.compatible,0)
			assert.equal(b.compatible,1)
			assert(b.admissible>b.compatible)
			const pts=q.edges.flatMap(i=>g.edges[i].points).concat(base.res.lines.find(l=>l.id===q.line).points)
			const copy={...im,v:im.v.slice()}
			for(const key of new Set(pts.map(([x,y])=>Math.round(x)+im.width*Math.round(y)))){
				assert(copy.v[key])
				copy.v[key]=0
				assert(!candidates(base,copy).some(t=>t.stem===q.stem))
				copy.v[key]=im.v[key]
				totals.cuts++
			}
		}
	}
}
assert.equal(totals.claims,1)
console.log(totals)
