'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {separates}=require('./pen-flag-fork')
const only=a=>a.length===1?a[0]:undefined
const end=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const rows=new Map()
	for(const t of r.staves)for(const [i,row] of t.rows.entries())for(const k of row.lineIds)rows.set(k,[t.id,i])
	const row=(e,s)=>only([...new Set(edges.get(e.id).map(k=>rows.get(k)).filter(t=>t?.[0]===s.staff).map(t=>t[1]))])
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const owners=new Set([...r.beams,...r.stems,...r.barlines].flatMap(t=>t.lineIds))
	const free=e=>edges.get(e.id).length&&!edges.get(e.id).some(k=>owners.has(k)||rows.has(k))
	const through=(v,e)=>only(at.get(v).filter(t=>t!==e&&g.nodes[v].through.some(p=>p.includes(e.id)&&p.includes(t.id))))
	for(const u of r.unexplained){
		if(u.kind!=='trăsătură'||used.has(u.id)||u.class||u.assignedStem!=null)continue
		const c=only(u.stemContacts||[])
		if(c?.at!=='liber'||only(u.touches.stems)!==c.stem||u.touches.heads.length||u.touches.beams.length||u.touches.barlines.length)continue
		const s=r.stems.find(s=>s.id===c.stem)
		if(!s?.freePoint||s.beams.length||s.heads.length!==1||r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))continue
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!tip)continue
		const v=tip.id,arms=at.get(v)
		const shaft=only(arms.filter(e=>edges.get(e.id).some(k=>s.lineIds.includes(k))))
		const leaf=only(arms.filter(e=>u.edges.includes(e.id)&&g.nodes[end(e,v)].degree===1))
		if(!shaft||!leaf)continue
		const branch=through(v,leaf)
		if(!branch||!u.edges.includes(branch.id))continue
		const w=end(branch,v)
		if(w===v)continue
		const side=only(arms.filter(e=>e!==branch&&end(e,v)===w))
		const exit=through(w,branch)
		if(!side||!exit||!u.edges.includes(exit.id)||u.edges.length!==3||![leaf,branch,side,exit].every(free))continue
		const a=only(arms.filter(e=>row(e,s)!==undefined))
		const b=only(at.get(w).filter(e=>row(e,s)!==undefined))
		if(!a||!b||row(a,s)!==row(b,s))continue
		const j=end(exit,w),cross=at.get(j).filter(e=>row(e,s)!==undefined)
		if(cross.length!==2||through(j,cross[0])!==cross[1]||row(cross[0],s)!==row(cross[1],s)||row(a,s)===row(cross[0],s))continue
		const proof=[shaft,leaf,branch,side,exit,a,b,...cross]
		if(!supported(proof,g.nodes,im))continue
		const paper=separates([branch,side],g,im)
		if(!paper)continue
		out.push({stem:s.id,head:s.heads[0],tip:v,paper,edges:proof.map(e=>e.id),items:[{kind:u.kind,id:u.id}]})
	}
	return out.filter(p=>!out.some(q=>p!==q&&p.stem===q.stem))
}
function apply(input,p){
	require('./pen-flag-tail').apply(input,p)
	input.relations.signals.at(-1).source='pen-flag-eye'
}
module.exports={candidates,apply}
