'use strict'
const {pixels}=require('./gap-mass')
const {path}=require('./ink-port-path')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,out=[]
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const point=i=>[g.nodes[i].x,g.nodes[i].y].map(Math.round)
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	for(const s of r.stems){
		if(!s.beams.length||!s.headPoint||!s.freePoint)continue
		const hs=s.heads.map(i=>r.heads.find(h=>h.id===i))
		if(hs.some(h=>!h||only(h.stems)!==s.id)||new Set(hs.map(h=>h.staff)).size!==2)continue
		const sign=Math.sign(V({x:s.headPoint[0],y:s.headPoint[1]})-V({x:s.freePoint[0],y:s.freePoint[1]}))
		if(!sign)continue
		hs.sort((a,b)=>sign*(V(a)-V(b)))
		const target=r.staves.find(t=>t.id===hs.at(-1).staff)
		if(!target||target.id===s.staff||hs[0].staff!==s.staff)continue
		const row=sign>0?target.rows[0]:target.rows.at(-1)
		const outside=p=>sign*(row.a+row.b*U(p)-V(p))
		const masses=hs.map(h=>only(g.masses.filter(m=>m.x===h.x&&m.y===h.y)))
		if(masses.some(m=>!m||m.holes||!m.runs.length)||!masses[0].nodes.some(i=>point(i).join()===s.headPoint.map(Math.round).join()))continue
		const shaft=g.edges.filter(e=>e.lineIds.some(i=>s.lineIds.includes(i)))
		const inside=(m,e)=>[e.a,e.b].filter(i=>m.nodes.includes(i))
		const entry=(i,e)=>only(inside(masses[i],e).filter(j=>!i||!masses[i-1].nodes.includes(j)))
		const links=masses.map((_,i)=>only(shaft.filter(e=>{
			const v=entry(i,e)
			return v!==undefined&&(i?masses[i-1].nodes.includes(e.a+e.b-v):point(v).join()===s.headPoint.map(Math.round).join())
		})))
		if(links.some(e=>!e)||new Set(links).size!==links.length)continue
		const border=only(masses.at(-1).through.filter(pair=>pair.length===2&&pair.every(i=>g.edges[i].lineIds.some(j=>row.lineIds.includes(j)))))
		if(!border)continue
		const evidence=[...links.map(e=>e.id),...border],routes=[],lines=[]
		for(const [i,m] of masses.entries()){
			const start=entry(i,links[i]),pts=pixels(m)
			const ports=border.map(j=>only(inside(m,g.edges[j])))
			if(i<masses.length-1){
				if(outside(m)<=0||!m.through.some(pair=>pair.includes(links[i].id)&&pair.includes(links[i+1].id)))break
				const arms=[]
				for(const t of r.unexplained){
					if(t.kind!=='trăsătură'||t.edges?.length!==1||only(t.touches?.heads||[])!==hs[i].id)continue
					if(t.class&&!['pinten','linie-suplimentară'].includes(t.class))continue
					const e=g.edges[t.edges[0]]
					if(links.includes(e)||reserved.has(e.id)||!inside(m,e).length)continue
					const tips=[e.a,e.b].filter(j=>g.nodes[j].degree===1)
					const tip=tips.sort((a,b)=>Math.abs(U(g.nodes[b])-U(m))-Math.abs(U(g.nodes[a])-U(m)))[0]
					if(tip===undefined||![e.a,e.b].every(j=>outside(g.nodes[j])>0))continue
					const side=Math.sign(U(g.nodes[tip])-U(m))
					if(!side||![e.a,e.b].every(j=>side*(U(g.nodes[j])-U(m))>0))continue
					arms.push({id:t.id,edge:e.id,side,tip})
				}
				if(arms.length!==2||arms[0].side===arms[1].side)break
				ports.splice(0,ports.length,...arms.map(a=>a.tip),only(inside(m,links[i+1])))
				evidence.push(...arms.map(t=>t.edge))
				lines.push({arms,heads:hs.slice(0,i+1).map(h=>h.id)})
			}
			if(ports.includes(undefined))break
			const envelope=pts.concat([start,...ports].map(point))
			const paths=ports.map(j=>path(im,r.frame,envelope,point(start),point(j)))
			if(paths.some(p=>!p))break
			routes.push(paths)
		}
		if(routes.length!==hs.length||evidence.some(i=>!supported([g.edges[i]],g.nodes,im)))continue
		out.push({stem:s.id,staff:target.id,original:s.staff,heads:hs.map(h=>h.id),lines,evidence,routes})
	}
	return out.filter(q=>!out.some(t=>q!==t&&q.evidence.some(i=>t.evidence.includes(i))))
}
module.exports={candidates}
