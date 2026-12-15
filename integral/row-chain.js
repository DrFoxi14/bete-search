'use strict'
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
function chain({r,g,raw:lines,rows,used,edges},im){
	const others=i=>[...new Set(edges.get(i).flatMap(e=>e.lineIds.filter(k=>k!==i&&!used.has(k))))]
	const isolated=s=>s.heads.length===1&&s.lineIds.length===1&&!s.beams.length&&!s.beamCount&&!r.beamGroups.some(a=>a.includes(s.id))
	const heads=new Map(r.heads.map(h=>[h.id,h]))
	const at=(l,h)=>lines.get(l).points.some(([x,y])=>Math.round(x)===Math.round(h.x)&&Math.round(y)===Math.round(h.y))
	const out=[]
	for(const anchor of r.stems.filter(isolated)){
		const a=anchor.lineId
		for(const beam of others(a).filter(i=>!rows.has(i))){
			const pair=others(beam).filter(i=>rows.get(i)?.startsWith(anchor.staff+'/'))
			for(const middle of pair.filter(i=>others(a).includes(i))){
				const last=pair.filter(i=>rows.get(i)===rows.get(middle)&&i!==middle&&others(middle).includes(i)&&!others(a).includes(i))
				if(last.length!==1)continue
				const [line]=last
				const common=edges.get(line).filter(e=>e.lineIds.includes(middle)&&e.lineIds.some(i=>i!==line&&i!==middle&&rows.has(i)))
				if(common.length!==1)continue
				const arms=i=>others(i).filter(k=>!rows.has(k)&&k!==beam&&edges.get(k).flatMap(ends).some(v=>g.nodes[v].degree===1))
				const options=arms(middle).flatMap(k=>r.heads.filter(h=>h.staff===anchor.staff&&at(k,h)).map(h=>({k,h})))
				const tips=arms(line).filter(k=>edges.get(k).every(e=>e.lineIds.includes(line)))
				if(options.length!==1||tips.length!==1)continue
				const [{k,h}]=options,[extension]=tips
				const old=r.stems.find(s=>s.id===h.stems[0])
				if(h.stems.length!==1||!old||!isolated(old)||old===anchor||old.staff!==anchor.staff)continue
				if(edges.get(old.lineId).some(e=>e.lineIds.length!==1)||at(old.lineId,h))continue
				if(![a,beam,middle,line,k,extension].every(i=>supported(edges.get(i),g.nodes,im)))continue
				const pts=lines.get(extension).points,xy=pts[pts.length>>1].map(Math.round)
				if(!im.v[xy[1]*im.width+xy[0]])continue
				out.push({anchor:old.id,unchanged:anchor.id,replace:middle,staff:anchor.staff,known:[h.x,h.y],xy,line,extension,beams:[beam]})
			}
		}
	}
	return out
}
module.exports={chain}
