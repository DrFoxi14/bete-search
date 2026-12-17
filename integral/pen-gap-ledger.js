'use strict'
const {supported}=require('./anchor-cycle')
function candidates({relations:r,res},im){
	const g=res.graph,claims=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const heads=new Map(r.heads.map(h=>[h.id,h]))
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const free=r.unexplained.filter(t=>t.kind==='trăsătură'&&!t.class&&t.edges.length===1&&!reserved.has(t.edges[0])&&
		!r.signals.some(q=>q.items?.some(j=>j.kind===t.kind&&j.id===t.id))).filter(t=>{
		const e=g.edges[t.edges[0]]
		return e.a!==e.b&&[e.a,e.b].every(j=>g.nodes[j].degree===1&&!g.nodes[j].masses.length)
	})
	for(const s of r.stems){
		if(s.heads.length!==1)continue
		const h=heads.get(s.heads[0])
		if(!h||h.staff!==s.staff||h.stems.length!==1||h.stems[0]!==s.id)continue
		const u=U([h.x,h.y]),v=V([h.x,h.y]),at=(row,x)=>row.a+row.b*x
		const staves=r.staves.filter(t=>t.U0<u&&u<t.U1).sort((a,b)=>at(a.rows[0],u)-at(b.rows[0],u))
		const i=staves.findIndex(t=>t.id===h.staff)
		if(i<0)continue
		const rows=staves[i].rows,sign=v<at(rows[0],u)?-1:v>at(rows.at(-1),u)?1:0
		const adj=staves[i+sign]
		if(!sign||!adj)continue
		const border=sign>0?adj.rows[0]:adj.rows.at(-1)
		if(sign*(at(border,u)-v)<=0)continue
		const peers=r.stems.filter(t=>t.staff===s.staff&&t.heads.length&&t.heads.every(id=>{
			const q=heads.get(id)
			return q?.staff===adj.id&&q.stems.includes(t.id)
		}))
		const common=peers.filter(t=>r.beams.some(b=>s.beams.includes(b.id)&&t.beams.includes(b.id)&&b.stems.includes(s.id)&&b.stems.includes(t.id)))
		const sides=[-1,1].map(d=>peers.filter(t=>t.heads.every(id=>{
			const q=heads.get(id)
			return d*(U([q.x,q.y])-u)>0
		})))
		if(!common.length&&!sides.every(a=>a.length))continue
		for(const t of free){
			const e=g.edges[t.edges[0]],p=e.points
			if((U(p[0])-u)*(U(p.at(-1))-u)>=0)continue
			if(!p.every(q=>sign*(V(q)-v)>0&&sign*(at(border,U(q))-V(q))>0))continue
			if(!supported([e],g.nodes,im))continue
			claims.push({head:h.id,stem:s.id,staff:h.staff,adjacent:adj.id,stroke:t.id,edge:e.id,
				common:common.map(t=>t.id),sides:sides.map(a=>a.map(t=>t.id))})
		}
	}
	return claims.filter(q=>!claims.some(t=>t!==q&&t.edge===q.edge))
}
module.exports={candidates}
