'use strict'
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function connection(g,b,s,t,im){
	const tip=q=>only(g.nodes.filter(n=>n.x===q.freePoint?.[0]&&n.y===q.freePoint?.[1]))
	const a=tip(s),z=tip(t)
	if(!a||!z||a===z)return
	const edges=g.edges.filter(e=>e.lineIds.some(i=>b.lineIds.includes(i)))
	const paths=new Map([[a.id,[]]])
	for(const [v,path] of paths){
		for(const e of edges){
			if(e.a!==v&&e.b!==v)continue
			const w=e.a+e.b-v
			if(paths.has(w)||!supported([e],g.nodes,im))continue
			paths.set(w,path.concat(e))
		}
	}
	const chain=paths.get(z.id)
	if(chain&&supported(chain,g.nodes,im))return chain.map(e=>e.id)
}
function candidates({relations:r,res},im){
	const g=res.graph,out=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	for(const s of r.stems){
		const h=r.heads.find(h=>h.id===only(s.heads))
		if(!h||h.staff==null||s.staff!==h.staff||only(h.stems)!==s.id||!s.beams.length)continue
		const u=U([h.x,h.y]),v=V([h.x,h.y]),at=t=>t.a+t.b*u
		const staves=r.staves.filter(t=>t.U0<u&&u<t.U1).sort((a,b)=>at(a.rows[0])-at(b.rows[0]))
		const i=staves.findIndex(t=>t.id===h.staff)
		if(i<0)continue
		const rows=staves[i].rows,sign=v<at(rows[0])?-1:v>at(rows.at(-1))?1:0
		const adj=staves[i+sign]
		if(!sign||!adj||sign*(at(sign>0?adj.rows[0]:adj.rows.at(-1))-v)<=0)continue
		const peers=[]
		for(const b of r.beams.filter(b=>s.beams.includes(b.id)&&b.stems.includes(s.id))){
			for(const j of b.stems){
				if(j===s.id)continue
				const t=r.stems.find(t=>t.id===j)
				if(!t?.beams.includes(b.id)||!t.heads.length)continue
				const heads=t.heads.map(id=>r.heads.find(q=>q.id===id))
				if(!heads.every(q=>q?.staff===adj.id&&q.stems.includes(j)))continue
				const path=connection(g,b,s,t,im)
				if(path)peers.push({beam:b.id,stem:j,heads:t.heads,path})
			}
		}
		if(!peers.length)continue
		const m=only(g.masses.filter(m=>m.x===h.x&&m.y===h.y))
		if(!m)continue
		const lines=r.unexplained.filter(t=>t.ledgerHeads?.includes(h.id))
		if(!lines.length||lines.some(t=>t.ledgerHeads.length!==1))continue
		const edges=lines.flatMap(t=>t.edges.map(j=>g.edges[j]))
		if(!edges.every(e=>e.points.every(p=>sign*(V(p)-v)>0)&&supported([e],g.nodes,im)))continue
		const arms=[-1,1].map(d=>edges.filter(e=>[e.a,e.b].some(j=>m.nodes.includes(j))&&e.points.every(p=>d*(U(p)-u)>0)))
		if(arms.some(a=>!a.length)||arms[0].some(a=>arms[1].some(b=>[a.a,a.b].some(j=>j===b.a||j===b.b))))continue
		out.push({head:h.id,stem:s.id,original:h.staff,staff:adj.id,peers,prior:h.pos??null,
			evidence:edges.map(e=>e.id),arms:arms.map(a=>a.map(e=>e.id))})
	}
	return out.filter(q=>q.peers.some(p=>!out.some(t=>t.stem===p.stem)))
}
module.exports={candidates,connection}
