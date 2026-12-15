'use strict'
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
// Subpixel endpoint estimates can round outside the support of a node.
// Use the original node pixels for both endpoints and all interior samples.
function supportedTrace(es,g,im){
	return supported(es.map(e=>({...e,points:e.points.slice(1,-1)})),g.nodes,im)
}
function chainGroups({r,g,raw,rows,free,edges,others},im){
	const nodes=i=>new Set(edges.get(i).flatMap(ends))
	const masses=i=>new Set([...nodes(i)].flatMap(j=>g.nodes[j].masses))
	const stems=r.stems.filter(s=>s.heads.length===1&&s.lineIds.length===1&&!s.beams.length&&!s.beamCount&&!r.beamGroups.some(a=>a.includes(s.id)))
	const head=s=>r.heads.find(h=>h.id===s.heads[0])
	const center=i=>{const pts=raw.get(i).points;return pts[pts.length>>1].map(Math.round)}
	const out=[]
	for(const anchor of stems){
		const a=anchor.lineId
		for(const beam of others(a)){
			// Two unclaimed shafts share the main beam at the far end.
			const pair=others(beam)
			if(pair.length!==2||!edges.get(beam).some(e=>pair.every(i=>e.lineIds.includes(i))))continue
			const middle=pair.filter(i=>edges.get(i).some(e=>e.lineIds.includes(beam)&&!e.lineIds.includes(pair.find(j=>j!==i))))
			if(middle.length!==1)continue
			const [y]=middle,x=pair.find(i=>i!==y)
			const hooks=others(y).filter(i=>i!==x&&i!==beam&&edges.get(i).length===1&&[...nodes(i)].some(v=>g.nodes[v].degree===1))
			if(hooks.length!==1)continue
			const rowIds=i=>new Set(edges.get(i).flatMap(e=>e.lineIds.filter(k=>rows.get(k)?.startsWith(anchor.staff+'/'))))
			const common=[...rowIds(a)].filter(k=>rowIds(x).has(k)&&rowIds(y).has(k))
			if(common.length!==1)continue
			const [row]=common
			const base=[...masses(beam)].filter(i=>masses(a).has(i)===false)
			for(const mid of base){
				const m=g.masses[mid],touch=i=>[...nodes(i)].some(v=>m.nodes.includes(v))
				const near=stems.filter(s=>s.staff===anchor.staff&&touch(s.lineId)&&edges.get(s.lineId).some(e=>e.lineIds.includes(a)&&e.lineIds.includes(row)))
				if(near.length!==1)continue
				const [end]=near,h=head(end)
				if(h.stems.length!==1||!m.runs.some(([j,l,u])=>Math.round(h.y)===j&&h.x>=l&&h.x<=u))continue
				const loose=g.edges.filter(e=>ends(e).some(v=>m.nodes.includes(v))&&ends(e).every(v=>g.nodes[v].degree===1))
					.flatMap(e=>e.lineIds.filter(i=>i!==beam&&free(i)&&edges.get(i).length===1))
				if(loose.length!==1)continue
				const continuation=stems.filter(s=>s!==anchor&&s!==end&&s.staff===anchor.staff&&
					[...nodes(s.lineId)].some(v=>nodes(end.lineId).has(v)&&!m.nodes.includes(v))&&
					[...masses(s.lineId)].some(i=>masses(a).has(i)))
				if(continuation.length!==1||head(continuation[0]).stems.length!==1)continue
				const commonArm=others(y).filter(i=>i!==beam&&others(a).includes(i)&&others(x).includes(i))
				const outerArm=others(x).filter(i=>i!==beam&&i!==y&&!others(y).includes(i))
				if(commonArm.length!==1||outerArm.length!==1)continue
				const ids=[x,y,a,end.lineId,continuation[0].lineId,beam,...loose,...hooks,...commonArm,...outerArm]
				if(new Set(ids).size!==ids.length||!ids.every(i=>supportedTrace(edges.get(i),g,im)))continue
				const xy=[center(outerArm[0]),center(commonArm[0])]
				if(!xy.every(([u,v])=>im.v[v*im.width+u]))continue
				out.push({anchor:anchor.id,end:end.id,continuation:continuation[0].id,staff:anchor.staff,xy,lines:[x,y],beams:[beam,...hooks,...loose]})
			}
		}
	}
	return out
}
module.exports={chainGroups,supportedTrace}
