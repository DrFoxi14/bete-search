'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {span}=require('./bridge-path')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	for(const b of r.barlines){
		if(b.staves.length<2||!Number.isFinite(b.U))continue
		const rail=g.edges.filter(e=>edges.get(e.id).some(k=>b.lineIds.includes(k)))
		const nodes=[...new Set(rail.flatMap(e=>[e.a,e.b]))]
		function contact(row){
			return only(nodes.filter(j=>g.nodes[j].through.some(pair=>pair.every(k=>
				!rail.includes(g.edges[k])&&edges.get(k).some(id=>row.lineIds.includes(id))))))
		}
		const known=new Set(b.staves)
		for(const step of [1,-1]){
			const order=step===1?r.staves:[...r.staves].reverse()
			for(let i=1;i<order.length;i++){
				const staff=order[i],anchor=order[i-1]
				if(known.has(staff.id)||!known.has(anchor.id)||staff.rows.length<3)continue
				const rows=step===1?staff.rows:[...staff.rows].reverse()
				const start=contact(step===1?anchor.rows.at(-1):anchor.rows[0])
				const contacts=[start,...rows.slice(0,-1).map(contact)]
				if(contacts.includes(undefined)||new Set(contacts).size!==contacts.length)continue
				const path=span(rail,[start,contacts.at(-1)])
				if(!path)continue
				if(path.vertices[0]!==start){
					path.vertices.reverse()
					path.route.reverse()
				}
				if(path.vertices.filter(v=>contacts.includes(v)).join()!==contacts.join())continue
				const route=path.route.map(t=>only(t.edges))
				if(route.includes(undefined)||!supported(route,g.nodes,im))continue
				if(!path.vertices.slice(1,-1).every((j,k)=>at.get(j).length===2||
					g.nodes[j].through.some(pair=>pair.includes(route[k].id)&&pair.includes(route[k+1].id))))continue
				known.add(staff.id)
				out.push({bar:b.id,staff:staff.id,anchor:anchor.id,contacts,edges:route.map(e=>e.id)})
			}
		}
	}
	return out
}
function apply({relations:r},p){
	const b=r.barlines.find(t=>t.id===p.bar),s=r.staves.find(t=>t.id===p.staff)
	if(!b.staves.includes(p.anchor)||b.staves.includes(p.staff))throw Error('Invalid staff extension')
	b.staves=[...b.staves,p.staff].sort((a,b)=>a-b)
	b.u={...b.u,[p.staff]:(b.U-s.U0)/s.S}
	r.signals.push({kind:'bară-continuă',source:'pen-bar-reach',proof:p,hypothesis:true})
}
module.exports={candidates,apply}
