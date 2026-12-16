'use strict'
const {supported}=require('./anchor-cycle')
const {retire}=require('./pen-competing')
const only=a=>a?.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,out=[]
	for(const b of r.barlines){
		const p=b.proof,staff=r.staves.find(t=>t.id===only(b.staves))
		if(!staff||!p?.tips||!p.marks||!p.edges?.length||!b.lineIds.includes(p.line))continue
		const s=r.stems.find(t=>t.id===only(p.shafts))
		if(!s||s.staff!==staff.id||only(s.lineIds)!==p.line||s.beams.length||s.beamCount||!s.headPoint||!s.freePoint)continue
		const h=r.heads.find(q=>q.id===only(s.heads))
		if(!h||h.staff!==s.staff||only(h.stems)!==s.id||!h.hypothesis)continue
		const links=r.links.headStem.filter(t=>t.headId===h.id||t.stemId===s.id)
		if(only(links)?.headId!==h.id||links[0].stemId!==s.id)continue
		if(Object.entries(r.links).some(([k,a])=>k!=='headStem'&&Array.isArray(a)&&a.some(q=>q.headId===h.id||q.stemId===s.id)))continue
		if(r.signals.some(t=>(t.stems?.includes(s.id)||t.heads?.includes(h.id))&&
			(t.stems?.some(i=>i!==s.id)||t.heads?.some(i=>i!==h.id))))continue
		if(r.beams.some(q=>q.stems.includes(s.id))||r.beamGroups.some(a=>a.includes(s.id)))continue
		const path=p.edges.map(i=>g.edges[i]),sites=[p.tips[0]]
		let v=sites[0]
		while(sites.length<=path.length){
			const e=only(path.filter(e=>(e.a===v||e.b===v)&&!sites.includes(e.a+e.b-v)))
			if(!e)break
			v=e.a+e.b-v
			sites.push(v)
		}
		if(sites.length!==path.length+1||v!==p.tips[1])continue
		const site=pt=>only(sites.filter(i=>g.nodes[i].x===pt[0]&&g.nodes[i].y===pt[1]))
		const a=site(s.headPoint),z=site(s.freePoint)
		if(a===undefined||z===undefined||a===z)continue
		const interior=staff.rows.slice(1,-1).map((_,i)=>only(p.marks.filter(m=>m.row===staff.id+'/'+(i+1))))
		if(!interior.length||interior.some(m=>!m||m.branches?.length!==2))continue
		const order=interior.map(m=>sites.indexOf(m.site))
		if(order.some(i=>i<0)||![1,-1].some(d=>order.every((n,i)=>!i||d*(n-order[i-1])>0)))continue
		if(interior.some(m=>!m.branches.every(i=>[g.edges[i].a,g.edges[i].b].includes(m.site))))continue
		const proof=[...path,...interior.flatMap(m=>m.branches.map(i=>g.edges[i]))]
		if(!supported(proof,g.nodes,im))continue
		out.push({bar:b.id,staff:s.staff,stem:s.id,head:h.id,sites,edges:proof.map(e=>e.id)})
	}
	return out.filter(p=>!out.some(q=>p!==q&&p.stem===q.stem))
}
function apply({relations:r},p){
	const prior=retire(r,{stems:[p.stem],heads:[p.head]})
	for(const t of prior.signals.filter(t=>t.kind==='punct-ambiguu')){
		r.signals.push({kind:t.kind,items:structuredClone(t.items),source:'pen-unassigned-dot',heads:[],stems:[],
			bar:p.bar,staff:p.staff,hypothesis:true,readings:['punct fără ancoră','pată']})
	}
	r.signals.push({kind:'atribuire-ambiguă',source:'pen-bar-choice',heads:[],stems:[],bar:p.bar,staff:p.staff,prior,proof:p,
		readings:['bară','notă'],hypothesis:true})
}
module.exports={candidates,apply}
