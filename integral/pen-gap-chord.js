'use strict'
const {pixels}=require('./gap-mass')
const {path}=require('./ink-port-path')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({relations:r,res},im,ledgers){
	const g=res.graph,out=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const point=i=>[g.nodes[i].x,g.nodes[i].y].map(Math.round)
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	for(const q of ledgers.claims){
		const h=r.heads.find(h=>h.id===q.head),s=r.stems.find(s=>s.id===q.stem)
		if(!h||!s?.headPoint||only(s.heads)!==h.id||only(h.stems)!==s.id||h.staff!==q.staff||s.staff!==q.staff)continue
		const outer=only(g.masses.filter(m=>m.x===h.x&&m.y===h.y))
		if(!outer||outer.holes||!outer.nodes.some(i=>point(i).join()===s.headPoint.map(Math.round).join()))continue
		const base=g.edges[q.edge],v=V([h.x,h.y]),sign=Math.sign(V(base.points[0])-v)
		const links=r.unexplained.filter(t=>t.ledgerHeads?.includes(h.id)).flatMap(t=>t.edges.map(j=>g.edges[j]))
		for(const e of links){
			const a=only([e.a,e.b].filter(i=>outer.nodes.includes(i)))
			if(a===undefined)continue
			const b=e.a+e.b-a,inner=only(g.masses.filter(m=>m.nodes.includes(b)))
			if(!inner||inner.holes||inner===outer||!inner.runs.length)continue
			if(r.heads.some(t=>t.x===inner.x&&t.y===inner.y)||r.symbols.some(t=>t.masses?.includes(inner.id)))continue
			const u=U([inner.x,inner.y]),w=V([inner.x,inner.y])
			if(sign*(w-v)<=0||!base.points.every(p=>sign*(V(p)-w)>0)||(U(base.points[0])-u)*(U(base.points.at(-1))-u)>=0)continue
			const arms=[]
			for(const t of r.unexplained){
				if(t.kind!=='trăsătură'||t.class||t.edges.length!==1||reserved.has(t.edges[0]))continue
				const edge=g.edges[t.edges[0]],port=only([edge.a,edge.b].filter(i=>inner.nodes.includes(i)))
				if(port===undefined)continue
				const tip=edge.a+edge.b-port,side=Math.sign(U(point(tip))-u)
				if(g.nodes[tip].degree===1&&edge.points.every(p=>side*(U(p)-u)>0))arms.push({id:t.id,edge:edge.id,tip,port,side})
			}
			if(arms.length!==2||arms[0].side===arms[1].side)continue
			if(!g.edges[arms[0].edge].lineIds.some(i=>g.edges[arms[1].edge].lineIds.includes(i)))continue
			const evidence=[q.edge,e.id,...arms.map(t=>t.edge)]
			if(!evidence.every(i=>supported([g.edges[i]],g.nodes,im)))continue
			const envelope=pixels(inner).concat([b,...arms.map(t=>t.port)].map(point))
			const routes=arms.map(t=>path(im,r.frame,envelope,point(b),point(t.port)))
			if(routes.some(t=>!t))continue
			out.push({outer:h.id,stem:s.id,original:q.staff,staff:q.adjacent,mass:inner.id,
				x:inner.x,y:inner.y,ledger:q.stroke,arms,evidence,routes})
		}
	}
	return out.filter(q=>!out.some(t=>t!==q&&(t.stem===q.stem||t.mass===q.mass)))
}
module.exports={candidates}
