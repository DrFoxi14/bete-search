'use strict'
const {primitives}=require('./pen-motifs')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	for(const h of r.heads){
		if(!h.hollow||h.alternatives?.some(a=>a.fill!=null))continue
		const s=r.stems.find(t=>t.id===only(h.stems)),st=r.staves.find(t=>t.id===h.staff)
		if(!s||!st||only(s.heads)!==h.id||s.beams.length||s.beamCount||!s.headPoint)continue
		const m=only(g.masses.filter(t=>t.x===h.x&&t.y===h.y))
		if(!m||m.holes!==1||!m.saddles.length)continue
		const face=g.faces[only(m.faces)]
		if(!face||face.boundary.edges.length||only(face.boundary.masses)!==m.id)continue
		const ports=m.nodes.flatMap(j=>(at.get(j)||[]).map(e=>({j,e})))
		const shaft=only(ports.filter(({j,e})=>g.nodes[j].x===s.headPoint[0]&&g.nodes[j].y===s.headPoint[1]&&edges.get(e.id).some(i=>s.lineIds.includes(i))))
		if(!shaft)continue
		const rest=ports.filter(t=>t!==shaft)
		if(rest.length!==2||new Set(ports.map(t=>t.j)).size!==3)continue
		const row=only(st.rows.filter(t=>rest.every(({e})=>edges.get(e.id).some(i=>t.lineIds.includes(i)))))
		if(!row||!pixels(m).every(([x,y])=>im.v[y*im.width+x]))continue
		out.push({head:h.id,stem:s.id,mass:m.id,face:face.id,ports:ports.map(t=>t.e.id)})
	}
	return out
}
module.exports={candidates}
function apply({relations:r},p){
	const h=r.heads.find(t=>t.id===p.head)
	r.signals.push({source:'pen-row-void',kind:'umplere-ambiguă',heads:[p.head],stems:[p.stem],proof:p,
		readings:['cap gol','cap plin'],hypothesis:true,priorDuration:h.duration})
	h.duration=null
	h.alternatives=[...(h.alternatives||[]),{fill:'filled',source:'pen-row-void'}]
}
module.exports.apply=apply
