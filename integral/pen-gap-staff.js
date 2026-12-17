'use strict'
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const pt=([x,y])=>({x,y})
function candidates({res,relations:r},im){
	const g=res.graph,out=[]
	let graph
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const at=(row,p)=>row.a+row.b*U(p)
	for(const t of r.signals){
		if(t.kind!=='portativ-ambiguu'||!t.incidence||t.incidence.rows.length||t.staves.length!==2)continue
		const s=r.stems.find(s=>s.id===only(t.stems)),h=r.heads.find(h=>h.id===only(t.heads))
		if(!h||!s?.freePoint||!s.headPoint||only(s.heads)!==h.id||only(h.stems)!==s.id||h.staff!==s.staff)continue
		const alt=only(t.alternatives||[])
		if(!alt||alt.staff===h.staff||t.given?.staff!==h.staff||!t.staves.includes(alt.staff))continue
		const F=pt(s.freePoint),P=pt(s.headPoint),sign=Math.sign(V(P)-V(F))
		if(!sign||sign*(V(h)-V(P))<=0)continue
		const staves=r.staves.filter(st=>st.U0<=U(h)&&U(h)<=st.U1).sort((a,b)=>at(a.rows[0],h)-at(b.rows[0],h))
		const i=staves.findIndex(st=>st.id===h.staff)
		if(i<0||staves[i+sign]?.id!==alt.staff)continue
		const top=staves[Math.min(i,i+sign)].rows.at(-1),bottom=staves[Math.max(i,i+sign)].rows[0]
		const between=p=>at(top,p)<V(p)&&V(p)<at(bottom,p)
		if(![F,P,h].every(between))continue
		const root=only(g.nodes.filter(n=>n.x===F.x&&n.y===F.y))
		if(!root)continue
		const beam=r.beams.some(b=>s.beams.includes(b.id)&&b.stems.includes(s.id)&&b.stems.some(i=>i!==s.id))
		const flag=r.signals.some(a=>a.kind==='steag-ambiguu'&&only(a.stems)===s.id)
		if(root.degree!==1&&!beam&&!flag)continue
		if(root.masses.length)continue
		graph??=require('./pen-motifs').primitives(res)
		const es=g.edges.filter(e=>graph.edges.get(e.id).some(i=>s.lineIds.includes(i)))
		const path=[],seen=new Set([root.id])
		let v=root.id
		for(;;){
			const e=only(es.filter(e=>(e.a===v||e.b===v)&&!seen.has(other(e,v))&&
				(!path.length||g.nodes[v].through.some(pair=>pair.includes(e.id)&&pair.includes(path.at(-1).id)))))
			if(!e)break
			path.push(e)
			v=other(e,v)
			seen.add(v)
			if(g.nodes[v].x===P.x&&g.nodes[v].y===P.y)break
		}
		if(!path.length||!path.every(e=>e.points.every(p=>between(pt(p))))||!supported(path,g.nodes,im))continue
		const end=g.nodes[v]
		const exact=end.x===P.x&&end.y===P.y
		if(!exact&&(!beam||!between(end)||sign*(V(h)-V(end))<=0))continue
		out.push({head:h.id,stem:s.id,original:h.staff,staff:alt.staff,root:root.id,end:v,
			evidence:path.map(e=>e.id),beam,flag,exact,prior:t.given,alternative:alt})
	}
	return out.filter(q=>{
		if(q.exact)return true
		const peer=out.find(t=>t.exact&&t.staff===q.staff&&t.original===q.original&&
			r.beams.some(b=>b.stems.includes(q.stem)&&b.stems.includes(t.stem)))
		if(!peer)return false
		q.peer=peer.stem
		return true
	})
}
module.exports={candidates}
