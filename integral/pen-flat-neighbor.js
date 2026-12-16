'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const end=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	const on=(e,row)=>edges.get(e.id).some(i=>row.lineIds.includes(i))
	const leaf=j=>arms(j).length===1&&!g.nodes[j].masses.length
	const dot=([a,b],p)=>a*p.x+b*p.y
	const U=p=>dot(r.frame.d,p),V=p=>dot(r.frame.n,p)
	const used=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const points=new Map()
	for(const h of r.heads)points.set([h.x,h.y].join(),h)
	for(const e of g.edges){
		const h=only([...new Set(e.points.map(p=>points.get(p.join())).filter(Boolean))])
		if(!h||r.links.accidentalHead.some(q=>q.head===h.id))continue
		const stem=r.stems.find(s=>s.id===only(h.stems)&&only(s.heads)===h.id)
		if(!stem||!r.links.headStem.some(q=>q.headId===h.id&&q.stemId===stem.id))continue
		const staff=r.staves.find(s=>s.id===h.staff)
		for(const j of [e.a,e.b])for(const pair of g.nodes[j].through){
			if(pair.includes(e.id))continue
			const row=only(staff.rows.filter(q=>pair.every(i=>on(g.edges[i],q))))
			if(!row)continue
			const link=only(pair.map(i=>g.edges[i]).filter(t=>U(g.nodes[end(t,j)])<U(g.nodes[j])))
			if(!link)continue
			const v=end(link,j),mass=only(g.nodes[v].masses),m=g.masses[mass]
			const body=m||g.nodes[v],nodes=m?m.nodes:[v],members=new Set(nodes)
			if(U(body)>=U(h)||r.heads.some(q=>q!==h&&body.x===q.x&&body.y===q.y))continue
			if(link.points.some(p=>points.has(p.join())&&points.get(p.join())!==h))continue
			if(r.barlines.some(b=>b.staves.includes(staff.id)&&U(body)<=b.U&&b.U<=U(h)))continue
			if(m&&(m.holes||r.symbols.some(s=>s.masses?.includes(m.id))))continue
			const all=[...new Set(nodes.flatMap(arms))]
			const internal=all.filter(q=>members.has(q.a)&&members.has(q.b))
			const ports=all.filter(q=>!internal.includes(q)&&q!==link)
			const other=only(ports.filter(q=>on(q,row)&&U(g.nodes[members.has(q.a)?q.b:q.a])<U(body)))
			if(!other||!internal.length)continue
			const upright=only(ports.filter(q=>!on(q,row)))
			if(!upright)continue
			const top=members.has(upright.a)?upright.b:upright.a
			if(V(g.nodes[top])>=V(body))continue
			const sign=[...internal,upright]
			if(!leaf(top)){
				const pair=only(g.nodes[top].through.filter(p=>p.includes(upright.id)))
				const next=pair&&only(arms(top).filter(q=>q!==upright&&pair.includes(q.id)&&leaf(end(q,top))))
				if(!next||V(g.nodes[end(next,top)])>=V(g.nodes[top]))continue
				sign.push(next)
			}
			if(sign.some(q=>used.has(q.id)))continue
			const proof=[e,link,other,...sign]
			if(!proof.every(q=>supported([q],g.nodes,im)))continue
			out.push({staff:h.staff,head:h.id,stem:stem.id,edges:proof.map(q=>q.id),ink:sign.map(q=>q.id),masses:m?[m.id]:[]})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.head===q.head||p.ink.some(i=>q.ink.includes(i)))))
}
function apply({relations:r},p){
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id)),source='pen-flat-neighbor'
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length&&t.edges.every(i=>p.ink.includes(i))).map(t=>t.id)
	r.symbols.push({id,source,staff:p.staff,kind:'bemol',hypothesis:true,edges:p.ink,masses:p.masses,strokes})
	r.links.accidentalHead.push({symbol:id,head:p.head,staff:p.staff,hypothesis:true,contact:'shared-row'})
	r.signals.push({source,staff:p.staff,kind:'atribuire-ambiguă',heads:[p.head],stems:[p.stem],symbol:id,proof:p,hypothesis:true})
}
module.exports={candidates,apply}
