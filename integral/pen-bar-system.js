'use strict'
const {primitives}=require('./pen-motifs')
const {span}=require('./bridge-path')
const {supported}=require('./anchor-cycle')
function candidates({res,relations:r},im){
	const g=res.graph,{edges,at}=primitives(res),out=[]
	for(const b of r.barlines){
		const rail=g.edges.filter(e=>edges.get(e.id).some(i=>b.lineIds.includes(i)))
		const same=r.barlines.filter(q=>q.lineIds.some(k=>b.lineIds.includes(k)))
		const nodes=[...new Set(rail.flatMap(e=>[e.a,e.b]))]
		// An arc can carry a row label at a junction where the row
		// itself continues on both sides. Retain the original label.
		const rows=r.staves.flatMap(t=>t.rows)
		for(const v of nodes)for(const e of at.get(v)){
			const w=e.a+e.b-v
			if(rail.includes(e)||!nodes.includes(w))continue
			const row=rows.find(q=>edges.get(e.id).some(i=>q.lineIds.includes(i)))
			if(row&&g.nodes[v].through.some(pair=>pair.every(k=>k!==e.id&&edges.get(k).some(i=>row.lineIds.includes(i)))))rail.push(e)
		}
		const contacts=r.staves.map(s=>s.rows.map(row=>nodes.filter(v=>
			at.get(v).some(e=>!rail.includes(e)&&edges.get(e.id).some(i=>row.lineIds.includes(i))))))
		for(const [i,s] of r.staves.entries()){
			if(same.some(q=>q.staves.includes(s.id))||s.rows.length<3)continue
			// A system opening may be a grouping bracket.
			if(!r.heads.some(h=>h.staff===s.id&&h.x*r.frame.d[0]+h.y*r.frame.d[1]<b.U))continue
			for(const step of [-1,1]){
				let j=i+step
				while(r.staves[j]&&!b.staves.includes(r.staves[j].id))j+=step
				if(!r.staves[j])continue
				const seq=contacts.slice(Math.min(i,j),Math.max(i,j)+1)
				const required=[],uncertain=[]
				for(const rows of seq)for(const [k,vs] of rows.entries()){
					if(vs.length)required.push(vs)
					else{
						uncertain.push({staff:r.staves[Math.min(i,j)+seq.indexOf(rows)].id,row:k})
						if(k&&k<rows.length-1)required.push(nodes.filter(v=>at.get(v).some(e=>!rail.includes(e))&&
							!contacts.some(staff=>staff.some(c=>c.includes(v)))))
					}
				}
				if(required.some(t=>!t.length))continue
				if(seq.some(rows=>!rows[0].length&&!rows.at(-1).length))continue
				const labels=new Map()
				for(const [k,vs] of required.entries())for(const v of vs)labels.set(v,k)
				const ambiguous=new Set(required.flat().filter((v,i,a)=>a.indexOf(v)!==i))
				const walks=[]
				for(const first of required[0])for(const last of required.at(-1)){
					const path=span(rail,[first,last])
					if(!path||path.vertices.some(v=>ambiguous.has(v)))continue
					const order=path.vertices.filter(v=>labels.has(v))
					if(order[0]!==first){order.reverse();path.route.reverse()}
					const visits=order.map(v=>labels.get(v)).filter((k,i,a)=>!i||a[i-1]!==k)
					if(visits.length!==required.length||visits.some((k,i)=>i!==k))continue
					const es=path.route.flatMap(t=>t.edges)
					if(supported(es,g.nodes,im))walks.push({order,edges:es.map(e=>e.id)})
				}
				if(!walks.length)continue
				out.push({bar:b.id,staff:s.id,anchor:r.staves[j].id,uncertain,walks})
				break
			}
		}
	}
	// Multiple fragments of one carrier cannot create two boundaries.
	return out.filter(p=>{
		const b=r.barlines.find(t=>t.id===p.bar)
		const peers=out.filter(q=>q.staff===p.staff&&r.barlines.find(t=>t.id===q.bar).lineIds.some(i=>b.lineIds.includes(i)))
		const pos=id=>r.staves.findIndex(t=>t.id===id)
		const prior=peers.filter(q=>pos(q.anchor)<pos(p.staff))
		const nearest=prior.length?Math.max(...prior.map(q=>pos(q.anchor))):Math.min(...peers.map(q=>pos(q.anchor)))
		return pos(p.anchor)===nearest&&peers.filter(q=>pos(q.anchor)===nearest).length===1
	})
}
module.exports={candidates}
