'use strict'
const {supportedTrace}=require('./beam-chain')
const ends=e=>[e.a,e.b]
function shaftChains({r,g,raw,rows,edges,others},im){
	const shares=(i,j)=>edges.get(i).some(e=>e.lineIds.includes(j))
	const stems=r.stems.filter(s=>s.heads.length<=1&&s.lineIds.length===1&&!s.beams.length&&!s.beamCount&&!r.beamGroups.some(a=>a.includes(s.id)))
	const out=[]
	for(const stub of stems.filter(s=>!s.heads.length)){
		const a=stub.lineId
		for(const beam of others(a)){
			const group=stems.filter(s=>s.staff===stub.staff&&shares(s.lineId,beam)&&s!==stub)
			if(!group.every(s=>s.heads.length===1))continue
			const neighbors=group.filter(s=>shares(a,s.lineId))
			if(neighbors.length!==1)continue
			const [adjacent]=neighbors
			const shafts=others(a).filter(i=>i!==beam&&edges.get(i).some(e=>e.lineIds.includes(a)&&!e.lineIds.some(k=>rows.has(k))))
			if(shafts.length!==1)continue
			const [shaft]=shafts
			// Single branching point on the continuation with all three
			// arms attributed to that same primitive.
			const es=edges.get(shaft)
			const forks=[...new Set(es.flatMap(ends))].filter(v=>g.nodes[v].degree===3&&es.filter(e=>ends(e).includes(v)).length===3)
			if(forks.length!==1)continue
			const node=g.nodes[forks[0]],xy=[Math.round(node.x),Math.round(node.y)]
			const arms=group.filter(s=>s!==adjacent).flatMap(s=>others(s.lineId).filter(i=>i!==beam&&shares(i,adjacent.lineId)&&
				edges.get(i).some(e=>ends(e).some(v=>g.nodes[v].degree===1))).map(i=>({s,i})))
			if(arms.length!==1)continue
			const [{s,i}]=arms
			const rest=group.filter(t=>t!==s&&t!==adjacent)
			if(!rest.length||!rest.every(t=>shares(t.lineId,s.lineId)))continue
			const pts=raw.get(i).points,known=pts[pts.length>>1].map(Math.round)
			if(![xy,known].every(([x,y])=>im.v[y*im.width+x]))continue
			if(![a,shaft,beam,i,adjacent.lineId,...rest.map(t=>t.lineId)].every(k=>supportedTrace(edges.get(k),g,im)))continue
			// Restrict support to the route from the arm to the beam.
			const route=edges.get(s.lineId).filter(e=>e.lineIds.includes(i)||e.lineIds.includes(beam)||e.lineIds.length===1)
			if(!supportedTrace(route,g,im))continue
			out.push({stub:stub.id,shaft,xy,known,fix:s.id,beams:[beam],members:[stub.id,adjacent.id,s.id,...rest.map(t=>t.id)]})
		}
	}
	return out
}
module.exports={shaftChains}
