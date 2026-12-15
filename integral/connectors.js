'use strict'
module.exports=function connectors({relations:r,res}){
	const graph=res.graph
	const edges=new Map(graph.edges.map(e=>[e.id,e]))
	const result=[]
	for(const u of r.unexplained){
		const t=u.touches
		if(u.kind!=='masă'||u.class!=='cap-posibil'||t.heads.length||t.stems.length>1||t.beams.length||t.barlines.length)continue
		const links=r.unexplained.filter(v=>v.kind!=='masă'&&v.touches.masses.includes(u.id)&&v.touches.stems.length)
		const owners=new Set(links.flatMap(v=>v.touches.stems))
		if(owners.size!==1||links.some(v=>v.touches.heads.length||v.touches.beams.length||v.touches.barlines.length||v.touches.masses.length!==1))continue
		const s=r.stems.find(s=>owners.has(s.id))
		if(!s||s.beams.length)continue
		if(t.stems.length&&(s.heads.length||s.id!==t.stems[0]))continue
		const m=graph.masses.find(m=>m.id===u.id)
		if(!t.stems.length){
			const internal=links.flatMap(v=>v.edges).map(i=>edges.get(i))
			const ends=pathEnds(internal)
			const stemNodes=new Set(graph.edges.filter(e=>e.lineIds.includes(s.lineId)).flatMap(e=>[e.a,e.b]))
			if(!ends.some(i=>m.nodes.includes(i)||stemNodes.has(i)))continue
		}
		const xy=[m.x,m.y].map(Math.round)
		if(!m.runs.some(([y,a,b])=>xy[1]===y&&xy[0]>=a&&xy[0]<=b))continue
		result.push({mass:m.id,id:s.id,xy,direct:!!t.stems.length,connector:links.map(v=>v.id)})
	}
	return result
}

function pathEnds(edges){
	const adj=new Map()
	for(const {a,b} of edges){
		for(const [i,j] of [[a,b],[b,a]]){
			if(!adj.has(i))adj.set(i,[])
			adj.get(i).push(j)
		}
	}
	const ends=[...adj.keys()].filter(i=>adj.get(i).length===1)
	if(ends.length!==2||adj.size!==edges.length+1)return []
	const seen=new Set([ends[0]])
	for(const i of seen)for(const j of adj.get(i))seen.add(j)
	return seen.size===adj.size?ends:[]
}
module.exports.pathEnds=pathEnds
