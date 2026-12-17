'use strict'
const {maskAt}=require('../tools/muscima/mung')
function referenceBoundary({evaluation,separators,marks,gt,r,U}){
	function boundaries(s,q){
		if(!evaluation.clefTruth.some(t=>t.staff===s.staff&&t.strict&&t.gt===q.staff))return false
		const all=separators.filter(n=>n.out.includes(q.staff)).sort((a,b)=>U(a)-U(b))
		const ids=s.bars.map(id=>{
			const b=r.barlines.find(t=>t.id===id)
			const n=Math.ceil(Math.max(Math.abs(b.x2-b.x1),Math.abs(b.y2-b.y1)))
			const hits=all.filter(t=>t.out.some(j=>{
				const bar=gt.byId.get(j)
				if(!/^barline/.test(bar.cls))return false
				for(let k=0;k<=n;k++)if(maskAt(bar,Math.round(b.x1+(b.x2-b.x1)*k/n),Math.round(b.y1+(b.y2-b.y1)*k/n)))return true
				return false
			}))
			return hits.length===1?all.indexOf(hits[0]):-1
		})
		if(ids[0]<0||ids[1]!==ids[0]+1)return false
		const [lo,hi]=ids.map(i=>U(all[i]))
		const expected=marks.filter(t=>t.out.includes(q.staff)&&lo<U(t)&&U(t)<hi)
		const actual=q.ids.flat()
		return expected.length===actual.length&&expected.every(t=>actual.includes(t.id))
	}
	return boundaries
}
module.exports={referenceBoundary}
