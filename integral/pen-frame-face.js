'use strict'
const {singlePath}=require('./chord-path')
const {sampled}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({relations:r,res},im){
	const g=res.graph,out=[]
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	for(const t of r.signals){
		if(t.kind!=='poziție-contradictorie')continue
		const s=r.stems.find(s=>s.id===only(t.stems)),h=r.heads.find(h=>h.id===only(t.heads))
		if(!s||!h?.hollow||h.staff!==s.staff||only(h.stems)!==s.id||only(s.heads)!==h.id||s.beams.length||s.beamCount)continue
		if(r.links.accidentalHead.some(q=>q.headId===h.id)||r.unexplained.some(q=>q.ledgerHeads?.includes(h.id)))continue
		if(r.signals.some(q=>q!==t&&(q.heads?.includes(h.id)||q.stems?.includes(s.id))))continue
		const staff=r.staves.find(st=>st.id===s.staff)
		const line=only(s.lineIds)
		if(line===undefined||[...r.barlines,...r.beams,...r.symbols,...staff.rows].some(q=>q.lineIds?.includes(line)))continue
		const row=(e,k)=>e.lineIds.some(id=>staff.rows.at(k).lineIds.includes(id))
		const end=g.nodes.find(v=>v.x===s.headPoint?.[0]&&v.y===s.headPoint?.[1])
		if(!end)continue
		for(const f of g.faces){
			const edges=f.boundary.edges.map(i=>g.edges[i])
			const arcs=edges.filter(e=>e.lineIds.includes(line)&&!row(e,0)&&!row(e,-1)).map(e=>({ends:[e.a,e.b],e}))
			if(!arcs.some(a=>a.ends.includes(end.id)))continue
			const sites=new Set(arcs.flatMap(a=>a.ends))
			const tips=[0,-1].map(k=>only([...sites].filter(i=>edges.some(e=>row(e,k)&&(e.a===i||e.b===i)))))
			if(tips.includes(undefined)||!tips.includes(end.id))continue
			const path=singlePath(arcs,...tips)
			if(!path)continue
			const pts=path.route.flatMap(a=>sampled(a.e).points)
			if(!pts.length||!pts.every(([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]))continue
			// A terminal boundary cannot leave another head beyond it on this staff.
			const us=pts.map(([x,y])=>U({x,y})),lo=Math.min(...us),hi=Math.max(...us)
			const others=r.heads.filter(t=>t.staff===s.staff&&t!==h)
			if(!others.length||!(others.every(t=>U(t)<lo)||others.every(t=>U(t)>hi)))continue
			out.push({line,staff:s.staff,stem:s.id,head:h.id,face:f.id,tips,edges:path.route.map(a=>a.e.id)})
		}
	}
	return out.filter(q=>!out.some(t=>t!==q&&(q.stem===t.stem||q.face===t.face||q.line===t.line)))
}
module.exports={candidates}
