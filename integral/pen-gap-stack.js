'use strict'
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({relations:r,res},im,ledger){
	const g=res.graph,out=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	for(const id of new Set(ledger.claims.map(q=>q.head))){
		const free=ledger.claims.filter(t=>t.head===id),q=free[0]
		const h=r.heads.find(h=>h.id===id),s=r.stems.find(s=>s.id===q.stem)
		if(!h||h.staff!==q.staff||s?.staff!==q.staff||only(s.heads)!==h.id||only(h.stems)!==s.id)continue
		if(!q.sides.every(side=>side.some(j=>{
			const peer=r.stems.find(t=>t.id===j)
			return peer?.staff===s.staff&&peer.heads.every(i=>r.heads.find(t=>t.id===i)?.staff===q.adjacent)
		})))continue
		const u=U([h.x,h.y]),v=V([h.x,h.y]),sign=Math.sign(V(g.edges[q.edge].points[0])-v)
		const levels=free.map(t=>({stroke:t.stroke,edges:[t.edge]}))
		for(const t of r.unexplained){
			if(t.class||t.kind!=='trăsătură'||t.edges.length!==2||t.edges.some(i=>reserved.has(i)))continue
			const [a,b]=t.edges.map(i=>g.edges[i])
			const joint=only([a.a,a.b].filter(i=>i===b.a||i===b.b))
			if(joint===undefined||!g.nodes[joint].through.some(pair=>pair.includes(a.id)&&pair.includes(b.id)))continue
			const shaft=only(g.edges.filter(e=>(e.a===joint||e.b===joint)&&!t.edges.includes(e.id)&&e.lineIds.some(i=>s.lineIds.includes(i))))
			if(!shaft||!supported([shaft,a,b],g.nodes,im))continue
			const ends=[a,b].map(e=>g.nodes[e.a+e.b-joint])
			if(ends.map(n=>U([n.x,n.y])-u).reduce((a,b)=>a*b)>=0)continue
			if([a,b].every(e=>e.points.every(p=>sign*(V(p)-v)>0)))
				levels.push({stroke:t.id,edges:t.edges,shaft:shaft.id})
		}
		if(levels.length<2)continue
		for(const t of levels){
			const ys=t.edges.flatMap(i=>g.edges[i].points.map(p=>sign*(V(p)-v)))
			t.lo=Math.min(...ys)
			t.hi=Math.max(...ys)
		}
		levels.sort((a,b)=>a.lo-b.lo)
		if(levels.some((t,i)=>t.lo<=0||i&&levels[i-1].hi>=t.lo)||levels.at(-1).shaft!==undefined)continue
		const evidence=levels.flatMap(t=>t.shaft===undefined?t.edges:[...t.edges,t.shaft])
		if(!evidence.every(i=>supported([g.edges[i]],g.nodes,im)))continue
		out.push({head:h.id,stem:s.id,original:q.staff,staff:q.adjacent,prior:h.pos??null,levels,evidence})
	}
	return out.filter(q=>!out.some(t=>t!==q&&t.evidence.some(i=>q.evidence.includes(i))))
}
module.exports={candidates}
