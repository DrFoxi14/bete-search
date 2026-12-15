'use strict'
const {supported}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
function staffCycles({g,r,raw,edges,free,rows,isolated},im){
	const byNode=g.nodes.map(()=>[])
	for(const e of g.edges)for(const v of ends(e))byNode[v].push(e)
	const at=(v,i)=>byNode[v].filter(e=>e.lineIds.includes(i))
	const proposals=[]
	for(const anchor of isolated){
		if(anchor.heads.length!==1||anchor.lineIds.length!==2)continue
		const a=anchor.lineId,x=anchor.lineIds.find(i=>i!==a),h=r.heads.find(v=>v.id===anchor.heads[0])
		if(!h||h.stems.length!==1||edges.get(x)?.length!==1)continue
		const [arm]=edges.get(x)
		if(!arm.lineIds.includes(a)||!ends(arm).some(v=>g.nodes[v].degree===1))continue
		const joint=ends(arm).find(v=>g.nodes[v].degree>1)
		if(joint===undefined)continue
		const bridges=at(joint,a).filter(e=>e.lineIds.some(k=>rows.get(k)?.startsWith(anchor.staff+'/')))
		if(!bridges.length)continue
		for(const bridge of bridges){
			const far=ends(bridge).find(v=>v!==joint)
			if(far===undefined)continue
			const tips=edges.get(a).flatMap(ends).filter(v=>g.nodes[v].degree===1&&g.nodes[v].masses.some(i=>
				g.masses[i].runs.some(([y,l,u])=>Math.round(h.y)===y&&h.x>=l&&h.x<=u)))
			for(const v of tips){
				const [start]=at(v,a),split=ends(start).find(i=>i!==v)
				if(split===undefined||!at(split,a).some(e=>ends(e).includes(joint)))continue
				const hooks=at(split,a).filter(e=>ends(e).some(i=>g.nodes[i].degree===1)).flatMap(e=>e.lineIds.filter(free))
				if(hooks.length!==1)continue
				for(const m of g.nodes[v].masses)for(const u of g.masses[m].nodes){
					if(g.nodes[u].degree!==1||byNode[u].length!==1)continue
					const [e]=byNode[u],j=ends(e).find(i=>i!==u)
					if(j===undefined||e.lineIds.length!==2)continue
					const mains=e.lineIds.filter(i=>free(i)&&edges.get(i).length===1)
					if(mains.length!==1)continue
					const connector=e.lineIds.find(i=>i!==mains[0])
					if(!free(connector))continue
					const shafts=at(j,connector).flatMap(b=>b.lineIds.filter(i=>i!==connector&&i!==mains[0]&&free(i)&&at(far,i).length))
					if(shafts.length!==1)continue
					const [line]=shafts
					const exits=at(far,line).flatMap(b=>b.lineIds.filter(i=>free(i)&&i!==line&&!b.lineIds.some(k=>rows.has(k))))
					if(exits.length!==1)continue
					const [extension]=exits,ids=[line,extension,x,...mains,...hooks]
					if(new Set(ids).size!==ids.length||!ids.every(i=>supported(edges.get(i),g.nodes,im)))continue
					if(!supported([...at(split,a),bridge,arm],g.nodes,im)||!supported(at(j,connector),g.nodes,im))continue
					const ink=g.masses[m].runs.flatMap(([y,l,r])=>Array.from({length:r-l+1},(_,k)=>[l+k,y]))
					if(!continuous([{a:v,b:u,points:ink}],g.nodes,im))continue
					const mid=i=>{const pts=raw.get(i).points;return pts[pts.length>>1].map(Math.round)}
					const xy=mid(extension),known=mid(x)
					if(![xy,known].every(([x,y])=>im.v[y*im.width+x]))continue
					proposals.push({anchor:anchor.id,staff:anchor.staff,line,extension,xy,known,beams:[...mains,...hooks],single:true})
				}
			}
		}
	}
	return proposals
}
module.exports={staffCycles}
