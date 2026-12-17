'use strict'
const {supported}=require('./anchor-cycle')
const {primitives}=require('./pen-motifs')
function candidates(input,im,graph=primitives(input.res)){
	const {res,relations:r}=input,g=res.graph,{at}=graph
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const out=[]
	for(const t of r.unexplained){
		if(t.kind!=='trăsătură'||t.edges?.length!==2||t.ledgerHeads?.length||t.assignedStem!=null||
			t.touches?.stems.length!==1||t.stemContacts?.length!==1||t.stemContacts[0].at!=='corp')continue
		const shaft=r.stems.find(s=>s.id===t.touches.stems[0])
		if(!shaft||shaft.id!==t.stemContacts[0].stem)continue
		const staff=r.staves.find(s=>s.id===shaft.staff)
		if(!staff)continue
		const [a,b]=t.edges.map(i=>g.edges[i])
		const joints=[a.a,a.b].filter(v=>v===b.a||v===b.b)
		if(joints.length!==1)continue
		const v=g.nodes[joints[0]],arms=[a,b].map(e=>e.a+e.b-v.id)
		if(arms[0]===arms[1]||!arms.some(i=>at.get(i).length===1))continue
		if(!v.through.some(pair=>pair.includes(a.id)&&pair.includes(b.id)))continue
		const proof=t.ledgerCrossing
		let chain
		if(proof){
			if(t.class!=='linie-suplimentară'||proof.entered!==staff.id||proof.stem!==shaft.id||proof.joint!==v.id)continue
			chain=[...proof.head.path,...proof.staff.path]
		}else{
			if(t.class||t.edges.some(i=>reserved.has(i))||t.touches.rows.length||t.touches.barlines.length||t.touches.beams.length)continue
			const rest=at.get(v.id).filter(e=>e!==a&&e!==b)
			if(rest.length!==2||!rest.every(e=>e.lineIds.some(id=>shaft.lineIds.includes(id))))continue
			chain=rest.map(e=>e.id)
		}
		if(!supported([a,b,...chain.map(i=>g.edges[i])],g.nodes,im))continue
		const side=V(v)<staff.rows[0].a+U(v)*staff.rows[0].b?-1:V(v)>staff.rows.at(-1).a+U(v)*staff.rows.at(-1).b?1:0
		if(!side)continue
		const row=side<0?staff.rows[0]:staff.rows.at(-1)
		const outside=p=>side*(V(p)-row.a-U(p)*row.b)
		const heads=shaft.heads.map(i=>r.heads.find(h=>h.id===i))
		if(heads.some(h=>!h||h.staff!==staff.id||!h.stems.includes(shaft.id)))continue
		const owners=heads.filter(h=>outside(h)>outside(v))
		if(owners.length!==1)continue
		out.push({staff:staff.id,stem:shaft.id,head:owners[0].id,side,joint:v.id,chain,ids:[t.id],prior:proof?[t.id]:[]})
	}
	return out
}
module.exports={candidates}
