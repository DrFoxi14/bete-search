'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const lines=e=>edges.get(e.id),on=(t,e)=>lines(e).some(k=>t.lineIds.includes(k))
	for(const s of r.stems){
		if(!s.freePoint||s.beams.length||s.beamCount||!s.alternatives?.some(a=>a.beamCount===1)||s.alternatives.some(a=>a.beamCount>1))continue
		const h=r.heads.find(q=>q.id===only(s.heads)),st=r.staves.find(t=>t.id===s.staff)
		if(!st||h?.hollow!==false||only(h.stems)!==s.id)continue
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!tip||tip.degree!==4)continue
		const arms=at.get(tip.id),shaft=only(arms.filter(e=>on(s,e)))
		if(!shaft)continue
		const link=only(arms.filter(e=>e!==shaft&&lines(e).some(k=>lines(shaft).includes(k))))
		if(!link)continue
		const joint=g.nodes[other(link,tip.id)]
		if(joint.degree!==3)continue
		const pair=only(joint.through.filter(p=>!p.includes(link.id)))
		if(!pair)continue
		const parent=only(r.beams.filter(b=>b.stems.length>1&&pair.every(i=>on(b,g.edges[i]))))
		if(!parent)continue
		for(const arm of arms.filter(e=>e!==shaft&&e!==link)){
			const fork=g.nodes[other(arm,tip.id)]
			if(fork.degree!==3)continue
			const rim=only(at.get(fork.id).filter(e=>e!==arm&&fork.through.some(p=>p.includes(e.id)&&p.includes(arm.id))))
			if(!rim)continue
			const bridge=only(at.get(fork.id).filter(e=>e!==arm&&e!==rim&&other(e,fork.id)===other(rim,fork.id)))
			if(!bridge)continue
			const row=only(st.rows.filter(t=>on(t,bridge)&&!on(t,rim)&&!on(t,arm)&&arms.some(e=>e!==shaft&&e!==link&&on(t,e))))
			if(!row)continue
			const join=g.nodes[other(rim,fork.id)]
			if(!join.through.some(p=>p.includes(bridge.id)&&p.every(k=>on(row,g.edges[k]))))continue
			const proof=[shaft,link,...pair.map(i=>g.edges[i]),arm,rim,bridge]
			if(!supported(proof,g.nodes,im))continue
			out.push({stem:s.id,head:h.id,parent:parent.id,branch:[arm.id,rim.id],edges:proof.map(e=>e.id)})
		}
	}
	return out.filter(p=>out.every(t=>p===t||p.stem!==t.stem&&!p.branch.some(k=>t.branch.includes(k))))
}
function apply({relations:r},p){
	const s=r.stems.find(t=>t.id===p.stem),h=r.heads.find(t=>t.id===p.head)
	s.alternatives.push({beamCount:2,source:'pen-row-branch'})
	r.signals.push({kind:'grindă-ambiguă',source:'pen-row-branch',stems:[s.id],heads:[h.id],
		proof:p,hypothesis:true,priorDuration:h.duration,readings:['fără grindă','o grindă','două grinzi']})
	h.duration=null
}
module.exports={candidates,apply}
