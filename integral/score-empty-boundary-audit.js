'use strict'
// Reference-only diagnosis. Never merge separators on the basis of silence.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {evalPage}=require('../tools/muscima/evaluate')
const {parse,maskAt}=require('../tools/muscima/mung')
const root='data/int-results/',src=root+'integral-pen-row-contact'
const stats={shared:0,sameStroke:0,unknown:0,distinct:0,missedHeads:0,rests:0}
for(const page of pages){
	const review=JSON.parse(fs.readFileSync(root+'score-pen-row-contact/'+page+'.review.json'))
	const used=new Set(review.singleEvent.groups.flat().map(t=>t.index))
	const slots=review.emptyRest.intervals.filter((s,i)=>!s.evidence&&!used.has(i))
	if(!slots.length)continue
	const {relations:r}=JSON.parse(fs.readFileSync(src+'/'+page+'.json'))
	const gt=parse('data/muscima-pp/mung/v2.0/data/annotations/'+page+'.xml')
	const trace={},evaluation=evalPage(page,src,trace,{useInkPaths:true})
	const U=n=>(n.left+n.w/2)*r.frame.d[0]+(n.top+n.h/2)*r.frame.d[1]
	for(const s of slots){
		const staff=evaluation.clefTruth.find(t=>t.staff===s.staff&&t.strict)?.gt
		assert.notEqual(staff,undefined)
		const hits=s.bars.map(id=>{
			const b=r.barlines.find(t=>t.id===id)
			const dx=b.x2-b.x1,dy=b.y2-b.y1,count=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy)))
			return gt.nodes.filter(n=>{
				if(!/^barline/.test(n.cls))return false
				for(let k=0;k<=count;k++)if(maskAt(n,Math.round(b.x1+dx*k/count),Math.round(b.y1+dy*k/count)))return true
				return false
			})
		})
		const sep=hits.map(a=>gt.nodes.filter(n=>n.cls==='measureSeparator'&&n.out.includes(staff)&&a.some(t=>n.out.includes(t.id))))
		if(sep.some(a=>a.length!==1)){
			stats.unknown++
			continue
		}
		if(sep[0][0]===sep[1][0]){
			stats.shared++
			if(hits[0].some(n=>hits[1].includes(n)))stats.sameStroke++
			continue
		}
		stats.distinct++
		const [lo,hi]=sep.map(([n])=>U(n))
		const marks=gt.nodes.filter(n=>/^(notehead|rest)/.test(n.cls)&&n.out.includes(staff)&&lo<U(n)&&U(n)<hi)
		stats.missedHeads+=marks.filter(n=>n.cls.startsWith('notehead')&&!trace.heads.some(([,id])=>id===n.id)).length
		stats.rests+=marks.filter(n=>n.cls.startsWith('rest')).length
		console.log(page,s.staff,s.bars,marks.map(n=>[n.cls,n.id]))
	}
}
console.log(stats)
assert.deepEqual(stats,{shared:13,sameStroke:1,unknown:1,distinct:1,missedHeads:2,rests:1})
