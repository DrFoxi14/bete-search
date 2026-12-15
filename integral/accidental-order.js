'use strict'
// Use only order and containment in the detected staff frame. No pitch,
// key or duration is inferred from this provisional association.
function rowContact({r,g,edges,rows},sign,head,bands){
	const staff=r.staves.find(t=>t.id===sign.staff)
	const row=bands.includes(0)?0:staff.rows.length-1
	if(!bands.includes(row)||!bands.includes(row+1))return
	const stems=r.stems.filter(s=>head.stems.includes(s.id)&&s.heads.length===1&&s.heads[0]===head.id)
	if(stems.length!==1)return
	const [s]=stems
	if(!s.headPoint)return
	const matches=sign.contacts.filter(({mass,edge})=>{
		const e=g.edges.find(t=>t.id===edge)
		return e.lineIds.some(i=>rows.get(i)===sign.staff+'/'+row)&&g.masses[mass].nodes.some(i=>
			g.nodes[i].x===s.headPoint[0]&&g.nodes[i].y===s.headPoint[1]&&
			s.lineIds.some(j=>edges.get(j).some(a=>a.a===i||a.b===i)))
	})
	if(matches.length===1)return {...matches[0],row}
}
function associate(ctx,signs){
	const {r,g}=ctx
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const byId=new Map(g.edges.map(e=>[e.id,e]))
	const vertices=ids=>[...new Set(ids.flatMap(i=>[byId.get(i).a,byId.get(i).b]))].map(i=>g.nodes[i])
	const out=[]
	for(const sign of signs){
		const staff=r.staves.find(s=>s.id===sign.staff)
		const band=p=>staff.rows.filter(l=>V(p)>l.a+l.b*U(p)).length
		const rim=vertices(sign.rim)
		const bands=[...new Set(rim.map(band))].sort((a,b)=>a-b)
		const exterior=bands.includes(0)||bands.includes(staff.rows.length)
		const left=Math.min(...rim.map(U)),right=Math.max(...rim.map(U))
		const hs=r.heads.filter(h=>h.staff===sign.staff).sort((a,b)=>U(a)-U(b))
		if(hs.some(h=>U(h)>=left&&U(h)<=right))continue
		const head=hs.find(h=>U(h)>right)
		if(!head||!bands.includes(band(head))||hs.some(h=>h!==head&&U(h)===U(head)))continue
		const contact=exterior?rowContact(ctx,sign,head,bands):undefined
		if(exterior&&!contact)continue
		const bars=r.barlines.filter(b=>b.staves?.includes(sign.staff)).map(b=>b.U)
		const prior=hs.filter(h=>U(h)<left&&!bars.some(u=>u>=U(h)&&u<=U(head)))
		const carrier=h=>r.stems.filter(s=>s.staff===sign.staff&&s.heads.includes(h.id)&&h.stems.includes(s.id))
		if(!prior.length||!carrier(head).length)continue
		const earlier=prior.flatMap(carrier)
		if(!earlier.length)continue
		const measured=bars.some(u=>u<U(prior[0]))
		const beamed=earlier.some(s=>s.beams.some(i=>r.beams.some(b=>b.id===i&&b.stems.includes(s.id)&&b.stems.length>1)))
		if(!measured&&!beamed)continue
		if(r.symbols.some(t=>t.staff===sign.staff&&t.id!==sign.symbol&&t.edges?.length&&
			vertices(t.edges).some(p=>U(p)>U(prior.at(-1))&&U(p)<U(head))))continue
		out.push({symbol:sign.symbol,head:head.id,staff:sign.staff,bands,prior:[...new Set(earlier.map(s=>s.id))],measured,beamed,...(contact?{contact}:{}),hypothesis:true})
	}
	return out.filter(a=>!out.some(b=>a!==b&&a.head===b.head))
}
module.exports={associate}
