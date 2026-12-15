'use strict'
const {supported}=require('./anchor-cycle')
function terminalGroups({r,g,raw,rows,used,edges},im){
	const at=g.nodes.map(()=>new Set())
	for(const e of g.edges)for(const v of [e.a,e.b])for(const i of e.lineIds)at[v].add(i)
	const ends=i=>edges.get(i).flatMap(e=>[e.a,e.b]).filter(v=>g.nodes[v].degree===1)
	const tips=m=>[...new Set(m.nodes.filter(v=>g.nodes[v].degree===1).flatMap(v=>[...at[v]]))]
	const stems=r.stems.filter(s=>s.heads.length===1&&!s.beams.length&&!s.beamCount&&!r.beamGroups.some(a=>a.includes(s.id)))
	const out=[]
	for(const s of stems.filter(s=>s.lineIds.length===2)){
		const h=r.heads.find(t=>t.id===s.heads[0]),x=s.lineIds.find(i=>i!==s.lineId)
		if(!h||h.stems.length!==1||!edges.get(x)?.some(e=>e.lineIds.includes(s.lineId)))continue
		for(const v of ends(s.lineId))for(const j of g.nodes[v].masses){
			const m=g.masses[j]
			if(!m.runs.some(([y,a,b])=>Math.round(h.y)===y&&h.x>=a&&h.x<=b))continue
			for(const beam of tips(m).filter(i=>!used.has(i)&&!rows.has(i))){
				const es=edges.get(beam)
				const others=stems.filter(t=>t.staff===s.staff&&t!==s&&t.lineIds.length===1)
				const direct=others.filter(t=>es.some(e=>e.lineIds.includes(t.lineId)))
				const remote=ends(beam).filter(i=>!m.nodes.includes(i)).flatMap(i=>g.nodes[i].masses)
				const beams=[beam]
				let members
				if(direct.length>=2&&!remote.length){
					if(!direct.some(t=>tips(m).includes(t.lineId))||!ends(x).length)continue
					if(!direct.every(t=>direct.some(u=>u!==t&&edges.get(t.lineId).some(e=>e.lineIds.includes(u.lineId)&&e.lineIds.some(k=>rows.has(k))))))continue
					members=direct.map(t=>t.id)
				}else{
					// Only a reciprocal contact closes the cycle. Ink from a
					// third symbol may touch the beam without returning to x.
					const returns=remote.flatMap(k=>others.filter(t=>tips(g.masses[k]).includes(t.lineId)&&
						edges.get(x).some(e=>e.lineIds.includes(t.lineId)&&e.lineIds.some(i=>rows.has(i)))).map(t=>({t,k})))
					if(returns.length!==1)continue
					const [{t,k}]=returns,far=g.masses[k]
					const hooks=tips(far).filter(i=>!used.has(i)&&rows.get(i)?.startsWith(s.staff+'/')&&ends(i).length===1)
					if(hooks.length!==1)continue
					beams.push(hooks[0])
					members=[t.id]
				}
				if(![s.lineId,x,...beams].every(i=>supported(edges.get(i),g.nodes,im)))continue
				const pts=raw.get(x).points,xy=pts[pts.length>>1].map(Math.round)
				if(!im.v[xy[1]*im.width+xy[0]])continue
				out.push({repair:s.id,members:[...members,s.id],beams,xy})
			}
		}
	}
	return out
}
module.exports={terminalGroups}
