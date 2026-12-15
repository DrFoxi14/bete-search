'use strict'
// A common edge supports an existing group. Never infer a new duration here.
module.exports=function commonEdge({relations:r,res}){
	const used=new Set([...r.stems,...r.beams,...r.barlines,...r.staves.flatMap(t=>t.rows)].flatMap(t=>t.lineIds))
	const index=new Map()
	for(const e of res.graph.edges)for(const id of e.lineIds){
		if(!index.has(id))index.set(id,[])
		index.get(id).push(e)
	}
	const proposals=[]
	for(const l of res.lines){
		if(used.has(l.id)||l.gaps)continue
		const edges=index.get(l.id)||[]
		const ns=new Set(edges.flatMap(e=>[e.a,e.b]))
		if(!ns.size)continue
		const stems=r.stems.filter(s=>(index.get(s.lineId)||[]).some(e=>ns.has(e.a)||ns.has(e.b)))
		if(stems.length<2||stems.some(s=>!s.heads.length))continue
		const groups=r.beams.filter(b=>stems.every(s=>b.stems.includes(s.id)))
		if(groups.length!==1)continue
		const [beam]=groups
		if(stems.some(s=>s.beamCount!==stems[0].beamCount||!(s.beamCount>beam.lineIds.length)))continue
		const owners=new Set(stems.flatMap(s=>s.lineIds))
		if(edges.some(e=>e.lineIds.some(id=>used.has(id)&&!owners.has(id))))continue
		const common=edges.filter(e=>stems.every(s=>e.lineIds.includes(s.lineId)))
		if(!common.length)continue
		proposals.push({line:l.id,beamId:beam.id,stems:stems.map(s=>s.id),edges:common.map(e=>e.id)})
	}
	return proposals.filter(z=>!proposals.some(t=>t!==z&&t.beamId===z.beamId))
}
