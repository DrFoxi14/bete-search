'use strict'
const {pixels}=require('./gap-mass')
const {continuous}=require('./beam-sets')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,out=[]
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).map(i=>i.kind+i.id)))
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	for(const s of r.stems){
		if(!s.beams.length||s.heads.length!==1||!s.headPoint)continue
		const h=r.heads.find(h=>h.id===s.heads[0]),staff=r.staves.find(t=>t.id===s.staff)
		if(!staff||h?.staff!==s.staff||only(h.stems)!==s.id)continue
		const dot=only(g.masses.filter(m=>m.x===h.x&&m.y===h.y))
		if(!dot||dot.nodes.length||dot.holes||!dot.runs.length||used.has('masă'+dot.id)||r.symbols.some(t=>t.masses?.includes(dot.id)))continue
		const tip=only(g.nodes.filter(n=>n.x===s.headPoint[0]&&n.y===s.headPoint[1]))
		if(!tip||tip.degree!==1||U(tip)>=U(dot))continue
		const at=v=>g.edges.filter(e=>e.a===v||e.b===v)
		const end=only(at(tip.id))
		if(!end)continue
		const root=g.nodes[other(end,tip.id)]
		const shaft=only(at(root.id).filter(e=>e!==end&&root.through.some(t=>t.includes(e.id)&&t.includes(end.id))))
		if(!shaft||![shaft,end].every(e=>e.lineIds.some(i=>s.lineIds.includes(i))))continue
		const ink=pixels(dot)
		if(!continuous([{a:0,b:0,points:ink}],[{pixels:[]}],im))continue
		for(const t of r.unexplained){
			if(t.kind!=='trăsătură'||t.class||!t.edges?.length||used.has(t.kind+t.id)||t.assignedStem!=null)continue
			if(only(t.touches?.stems||[])!==s.id||t.touches.heads.length||t.touches.beams.length||t.touches.barlines.length)continue
			const row=only(t.touches.rows)
			if(!row||row[0]!==staff.id)continue
			const line=staff.rows[row[1]],D=p=>V(p)-line.a-line.b*U(p)
			const es=t.edges.map(i=>g.edges[i])
			if(es.some(e=>reserved.has(e.id))||!supported([shaft,end,...es],g.nodes,im))continue
			const path=[],vs=[root.id]
			while(path.length<es.length){
				const v=vs.at(-1),e=only(es.filter(e=>!path.includes(e)&&(e.a===v||e.b===v)))
				if(!e||vs.includes(other(e,v)))break
				if(path.length&&!g.nodes[v].through.some(pair=>pair.includes(path.at(-1).id)&&pair.includes(e.id)))break
				path.push(e)
				vs.push(other(e,v))
			}
			const tail=g.nodes[vs.at(-1)]
			if(path.length!==es.length||tail.degree!==1||D(root)*D(tail)>=0||D(root)*D(dot)<=0)continue
			if(!vs.slice(1).every(i=>U(g.nodes[i])<U(root))||!ink.every(([x,y])=>U({x,y})>U(tip)))continue
			const crossings=path.filter(e=>D(g.nodes[e.a])*D(g.nodes[e.b])<=0)
			const cross=only(crossings)
			if(!cross||!cross.points.length)continue
			const points=cross.points.map(([x,y])=>({x,y})).sort((a,b)=>Math.abs(D(a))-Math.abs(D(b))||U(a)-U(b))
			out.push({staff:s.staff,stem:s.id,head:h.id,dot:dot.id,row:row[1],point:points[0],fragment:t.id,
				path:path.map(e=>e.id),evidence:[shaft.id,end.id,...t.edges],root:root.id,tip:tip.id})
		}
	}
	return out.filter(q=>!out.some(t=>t!==q&&(t.stem===q.stem||t.dot===q.dot||t.fragment===q.fragment)))
}
module.exports={candidates}
