'use strict'
// Geometry for display only. Derive the terminals from the ordered walk,
// leaving the uncut carriers and all raw ink in res.
function beamPath(res,id,stems,edges,lineIds){
	const {nodes,edges:graph}=res.graph
	const path=edges.map(i=>graph[i])
	const first=path[0],second=path[1]
	if(!first)throw Error('Expected a nonempty path')
	const start=second&&[second.a,second.b].includes(first.a)?first.b:first.a
	const seen=new Set([start])
	let v=start
	for(const e of path){
		if(e.a!==v&&e.b!==v)throw Error('Disconnected beam')
		v=e.a+e.b-v
		if(seen.has(v))throw Error('Repeated beam vertex')
		seen.add(v)
	}
	const a=nodes[start],b=nodes[v],lineId=lineIds[0]
	const thickness=res.lines.find(l=>l.id===lineId).thickness
	return {id,stems,edges,lineId,lineIds,x1:a.x,y1:a.y,x2:b.x,y2:b.y,thickness,hypothesis:true}
}
module.exports={beamPath}
