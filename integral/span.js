'use strict'
const {geometry}=require('./crossings')
module.exports=function span({relations:r,res},im){
	const {shape,meets}=geometry(im)
	const byId=new Map(res.lines.map(l=>[l.id,l]))
	const staff=r.staves.flatMap(t=>t.rows.map((row,i)=>({staff:t.id,index:i,
		parts:row.lineIds.map(id=>byId.get(id)).filter(Boolean).map(l=>shape(l.points))})))
	const claimed=new Set([...r.beams,...r.barlines,...r.staves.flatMap(t=>t.rows)].flatMap(t=>t.lineIds))
	const result=[]
	for(const s of r.stems){
		if(!s.heads.length||claimed.has(s.lineId)||r.stems.some(t=>t!==s&&t.lineIds.includes(s.lineId)))continue
		if(s.heads.some(id=>r.heads.find(h=>h.id===id).stems.length!==1))continue
		const line=byId.get(s.lineId)
		if(!line||line.gaps)continue
		const points=line.points
		const a=[s.x1,s.y1],b=[s.x2,s.y2]
		const full=shape(points),old=shape([a,b])
		const hits=staff.filter(row=>row.parts.some(p=>meets(full,p)))
		if(new Set(hits.map(t=>t.staff)).size!==1)continue
		const retained=hits.filter(row=>row.parts.some(p=>meets(old,p)))
		const extra=hits.filter(row=>!retained.includes(row))
		// New staff spaces have to be bounded by two consecutive crossings.
		const indices=new Set(extra.map(t=>t.index))
		const spaces=extra.filter(t=>indices.has(t.index+1))
		if(!spaces.length)continue
		if(s.heads.length===1&&!spaces.some(t=>indices.has(t.index+2)))continue
		result.push({id:s.id,retained:retained.length,extra:extra.length,heads:s.heads.length,beam:s.beams.length,from:[a,b],to:[points[0],points.at(-1)]})
	}
	return result
}
