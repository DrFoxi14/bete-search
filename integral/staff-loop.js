'use strict'
const {singlePath}=require('./chord-path')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const sites=es=>[...new Set(es.flatMap(ends))]
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
const contains=(m,h)=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b)

// Reproduce the upstream rim's coordinate solely to recover its edge ID.
// A centroid need not be a white pixel, even when the rim encloses paper.
function source(e,h){
	if(!e.points.length)return false
	const mean=k=>e.points.reduce((sum,p)=>sum+p[k],0)/e.points.length
	return mean(0)===h.x&&mean(1)===h.y
}
function loops({r,g,edges,rows},im){
	const out=[]
	for(const s of r.stems){
		if(!s.beams.length||s.heads.length!==2||s.lineIds.length!==1)continue
		if(!s.beams.every(i=>r.beams.some(b=>b.id===i&&b.stems.includes(s.id)&&b.stems.length>1)))continue
		const hs=r.heads.filter(h=>s.heads.includes(h.id)&&h.stems.length===1&&h.stems[0]===s.id)
		const hollow=hs.find(h=>h.hollow===true),filled=hs.find(h=>h.hollow===false)
		if(!hollow||!filled||filled.split)continue
		const es=edges.get(s.lineIds[0]),nodes=sites(es)
		const starts=nodes.filter(i=>at(g.nodes[i],s.headPoint)),tips=nodes.filter(i=>at(g.nodes[i],s.freePoint))
		if(starts.length!==1||tips.length!==1)continue
		const mass=g.nodes[starts[0]].masses.filter(i=>contains(g.masses[i],filled))
		if(mass.length!==1)continue
		const path=singlePath(es.map(e=>({ends:ends(e),e})),starts[0],tips[0])
		if(!path)continue
		const candidates=es.filter(e=>e.a===e.b&&source(e,hollow))
		if(candidates.length!==1)continue
		const [loop]=candidates
		if(!path.vertices.slice(1,-1).includes(loop.a)||g.nodes[loop.a].masses.length)continue
		const row=loop.lineIds.filter(i=>rows.get(i)?.startsWith(s.staff+'/'))
		if(row.length!==1||loop.lineIds.length!==2)continue
		if(!supported([loop,...path.route.map(t=>t.e)],g.nodes,im))continue
		out.push({head:hollow,stem:s.id,anchor:filled.id,mass:mass[0],row:row[0],edge:loop.id,route:path.route.map(t=>t.e.id)})
	}
	return out
}
module.exports={loops}
