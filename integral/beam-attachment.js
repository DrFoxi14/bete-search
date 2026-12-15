'use strict'
const {supported}=require('./anchor-cycle')
const {disconnected}=require('./beam-span')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const sites=es=>[...new Set(es.flatMap(ends))].sort((a,b)=>a-b)
function attachments({r,g,edges,rows,isolated},im){
	const options=[]
	for(const s of isolated){
		if(!s.headPoint||!s.heads.length)continue
		const shaft=[...new Set(s.lineIds.flatMap(i=>edges.get(i)))]
		const roots=sites(shaft).filter(i=>g.nodes[i].x===s.headPoint[0]&&g.nodes[i].y===s.headPoint[1])
		if(roots.length!==1)continue
		const [head]=roots
		for(const b of r.beams){
			const shared=shaft.filter(e=>e.a!==e.b&&e.lineIds.some(i=>b.lineIds.includes(i)))
			if(!shared.length||disconnected(shared)||!shared.some(e=>!e.lineIds.some(i=>rows.has(i))))continue
			if(r.stems.some(t=>t.lineIds.some(i=>b.lineIds.includes(i))))continue
			const bar=[...new Set(b.lineIds.flatMap(i=>edges.get(i)))]
			const ports=sites(bar)
			if(ports.includes(head)||!supported(bar,g.nodes,im))continue
			const arcs=shaft.filter(e=>!bar.includes(e)).map(e=>({ends:ends(e),e}))
			const routes=[]
			for(const vertex of sites(shared)){
				const path=singlePath(arcs,head,vertex)
				if(!path||path.vertices.slice(0,-1).some(i=>ports.includes(i)))continue
				if(!supported(path.route.map(a=>a.e),g.nodes,im))continue
				routes.push({vertex,edges:path.route.map(a=>a.e.id)})
			}
			if(routes.length!==1)continue
			const groups=r.beamGroups.filter(a=>a.some(i=>b.stems.includes(i)))
			if(groups.length!==1||!b.stems.every(i=>groups[0].includes(i)))continue
			const members=r.stems.filter(t=>groups[0].includes(t.id))
			if(!members.some(t=>t.staff===s.staff&&b.stems.includes(t.id)))continue
			options.push({beam:b.id,stem:s.id,shared:shared.map(e=>e.id).sort((a,b)=>a-b),...routes[0]})
		}
	}
	return options.filter(c=>!options.some(t=>c!==t&&c.stem===t.stem))
}
module.exports={attachments}
