'use strict'
const {span}=require('./bridge-path')
const {supported}=require('./anchor-cycle')
const {primitives}=require('./pen-motifs')
const only=a=>a.length===1?a[0]:undefined
function crossing(res,r,s,im){
	const g=res.graph,{at,edges}=primitives(res)
	const site=p=>only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))?.id
	const rail=g.edges.filter(e=>edges.get(e.id).includes(s.lineId))
	const ends=[site(s.headPoint),site(s.freePoint)]
	if(ends.includes(undefined)||ends[0]===ends[1])return
	const path=span(rail,ends)
	if(!path)return
	const route=path.route.map(t=>only(t.edges))
	if(route.includes(undefined)||!supported(route,g.nodes,im))return
	const contacts=[]
	for(const staff of r.staves){
		const rows=staff.rows.slice(1,-1)
		if(!rows.length)continue
		const hits=rows.map((row,i)=>{
			const sites=path.vertices.filter(v=>at.get(v).some(e=>!rail.includes(e)&&
				edges.get(e.id).some(id=>row.lineIds.includes(id))))
			return {row:i+1,sites}
		}).filter(t=>t.sites.length)
		if(hits[0]?.row===1&&hits.at(-1)?.row===rows.length)contacts.push({staff:staff.id,hits})
	}
	if(contacts.length<2)return
	const positions=contacts.flatMap(t=>t.hits.map(h=>h.sites.map(v=>path.vertices.indexOf(v))))
	if(![1,-1].some(d=>positions.every((p,i)=>!i||p.every(a=>positions[i-1].every(b=>d*(a-b)>0)))))return
	if(!contacts.some((t,i)=>i&&r.staves.findIndex(a=>a.id===t.staff)===1+r.staves.findIndex(a=>a.id===contacts[i-1].staff)))return
	return {contacts,edges:route.map(e=>e.id)}
}
function candidates({res,relations:r},im){
	const out=[]
	for(const s of r.stems){
		if(s.lineId==null||!s.headPoint||!s.freePoint||!s.heads.length||s.beams.length||s.beamCount||only(s.lineIds)!==s.lineId)continue
		const bars=r.barlines.filter(t=>only(t.lineIds)===s.lineId)
		if(!bars.length||!bars.every(b=>Number.isFinite(b.U))||r.beams.some(q=>q.stems.includes(s.id))||r.beamGroups.some(a=>a.includes(s.id)))continue
		if(!s.heads.every(id=>{
			const h=r.heads.find(q=>q.id===id)
			return h&&only(h.stems)===s.id
		}))continue
		const links=r.links.headStem.filter(t=>s.heads.includes(t.headId)||t.stemId===s.id)
		if(links.length!==s.heads.length||!s.heads.every(i=>links.some(t=>t.stemId===s.id&&t.headId===i)))continue
		if(Object.entries(r.links).some(([k,a])=>k!=='headStem'&&Array.isArray(a)&&a.some(q=>s.heads.includes(q.headId)||q.stemId===s.id)))continue
		if(r.signals.some(t=>(t.stems?.includes(s.id)||t.heads?.some(i=>s.heads.includes(i)))&&
			(t.stems?.some(i=>i!==s.id)||t.heads?.some(i=>!s.heads.includes(i)))))continue
		const proof=crossing(res,r,s,im)
		if(proof)out.push({bars:bars.map(b=>b.id),stem:s.id,heads:s.heads,staff:s.staff,...proof})
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.bars.some(i=>p.bars.includes(i))))
}
function apply({relations:r},p){
	const prior=require('./pen-competing').retire(r,{stems:[p.stem],heads:p.heads})
	const staves=[...new Set([p.staff,...prior.heads.map(h=>h.staff),...p.contacts.map(t=>t.staff)])]
	r.signals.push({kind:'atribuire-ambiguă',source:'pen-bar-overlap',heads:[],stems:[],bars:p.bars,staff:p.staff,staves,
		prior,proof:p,readings:['bară','notă','traseu comun'],hypothesis:true})
}
module.exports={candidates,apply}
