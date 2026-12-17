'use strict'
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({relations:r,res},im){
	const g=res.graph,out=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	let graph
	for(const s of r.stems){
		const h=r.heads.find(h=>h.id===only(s.heads))
		if(!h||s.staff!==h.staff||only(h.stems)!==s.id||s.headPoint)continue
		if(!r.links.headStem.some(t=>t.stemId===s.id&&t.headId===h.id&&t.contact==='graph'))continue
		const u=U([h.x,h.y]),v=V([h.x,h.y]),at=t=>t.a+t.b*u
		const staves=r.staves.filter(t=>t.U0<u&&u<t.U1).sort((a,b)=>at(a.rows[0])-at(b.rows[0]))
		const i=staves.findIndex(t=>t.id===h.staff)
		if(i<0)continue
		const rows=staves[i].rows,sign=v<at(rows[0])?-1:v>at(rows.at(-1))?1:0
		const adj=staves[i+sign]
		if(!sign||!adj||sign*(at(sign>0?adj.rows[0]:adj.rows.at(-1))-v)<=0)continue
		graph??=require('./pen-motifs').primitives(res)
		const owns=(j,ids)=>graph.edges.get(j).some(k=>ids.includes(k))
		const edges=g.edges.filter(e=>owns(e.id,s.lineIds))
		if(!edges.length||!supported(edges,g.nodes,im))continue
		const vertices=[...new Set(edges.flatMap(e=>[e.a,e.b]))]
		const incident=(j,ids)=>graph.at.get(j).some(e=>owns(e.id,ids))
		const onRow=j=>rows.some(row=>incident(j,row.lineIds))
		if(vertices.some(j=>onRow(j)&&g.nodes[j].through.some(pair=>pair.every(k=>owns(k,s.lineIds)))))continue
		const border=sign>0?rows.at(-1):rows[0]
		const terminal=vertices.find(j=>g.nodes[j].through.some(pair=>pair.every(k=>owns(k,border.lineIds)&&!owns(k,s.lineIds))))
		const beams=r.beams.filter(b=>s.beams.includes(b.id)&&b.stems.includes(s.id)&&vertices.some(j=>incident(j,b.lineIds)))
		out.push({head:h.id,stem:s.id,original:h.staff,staff:adj.id,prior:h.pos??null,
			terminal:terminal??null,beams:beams.map(b=>b.id),evidence:edges.map(e=>e.id)})
	}
	return out.filter(q=>q.terminal!==null||out.some(t=>t!==q&&t.staff===q.staff&&t.original===q.original&&t.beams.some(i=>q.beams.includes(i))))
}
module.exports={candidates}
