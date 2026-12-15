'use strict'
function index({relations:r,res}){
	const g=res.graph,rows=new Map(r.staves.flatMap(t=>t.rows.flatMap((row,i)=>row.lineIds.map(id=>[id,t.id+'/'+i]))))
	const used=new Set([...r.stems,...r.barlines,...r.beams].flatMap(t=>t.lineIds))
	const edges=new Map(res.lines.map(l=>[l.id,[]])),raw=new Map(res.lines.map(l=>[l.id,l]))
	for(const e of g.edges)for(const id of e.lineIds)edges.get(id).push(e)
	const free=i=>!used.has(i)&&!rows.has(i)
	const others=i=>[...new Set(edges.get(i).flatMap(e=>e.lineIds.filter(k=>k!==i&&free(k))))]
	const isolated=r.stems.filter(s=>!s.beams.length&&!s.beamCount&&!r.beamGroups.some(a=>a.includes(s.id)))
	return {r,res,g,raw,rows,used,free,edges,others,isolated}
}
module.exports={index}
