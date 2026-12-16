'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {span}=require('./bridge-path')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	const on=(row,k)=>edges.get(k).some(i=>row.lineIds.includes(i))
	for(const b of r.barlines){
		if(b.staves.length!==1||!Number.isFinite(b.U))continue
		const anchor=r.staves.find(s=>s.id===b.staves[0])
		if(!anchor)continue
		const rail=g.edges.filter(e=>edges.get(e.id).some(k=>b.lineIds.includes(k)))
		const nodes=[...new Set(rail.flatMap(e=>[e.a,e.b]))]
		for(const step of [1,-1]){
			const staff=r.staves[r.staves.indexOf(anchor)+step]
			if(!staff||staff.rows.length<3)continue
			const order=s=>step===1?s.rows:[...s.rows].reverse()
			const rows=order(staff),origin=order(anchor).at(-1)
			function contact(row,terminal){
				return only(nodes.filter(j=>{
					if(terminal){
						const side=only(arms(j).filter(e=>!rail.includes(e)))
						return side&&side.lineIds.some(k=>row.lineIds.includes(k))&&!g.nodes[j].masses.length
					}
					return g.nodes[j].through.some(pair=>pair.every(k=>on(row,k))&&pair.some(k=>!rail.includes(g.edges[k])))
				}))
			}
			for(const terminal of [false,true]){
				const wanted=terminal?[...order(anchor),...rows]:[origin,...rows.slice(0,-1)]
				const contacts=wanted.map(row=>contact(row,terminal))
				if(contacts.includes(undefined)||new Set(contacts).size!==contacts.length)continue
				const path=span(rail,[contacts[0],contacts.at(-1)])
				if(!path)continue
				if(path.vertices[0]!==contacts[0]){
					path.vertices.reverse()
					path.route.reverse()
				}
				if(path.vertices.filter(v=>contacts.includes(v)).join()!==contacts.join())continue
				const route=path.route.map(t=>only(t.edges))
				if(route.includes(undefined)||!supported(route,g.nodes,im))continue
				if(!path.vertices.slice(1,-1).every((j,k)=>{
					if(arms(j).length===2||g.nodes[j].through.some(pair=>pair.includes(route[k].id)&&pair.includes(route[k+1].id)))return true
					// At a terminal contact, a split may leave a free spur.
					// Only the continuing path reaches the remaining rows.
					if(!terminal||!contacts.includes(j))return false
					const spur=only(arms(j).filter(e=>rail.includes(e)&&!route.includes(e)))
					if(!spur)return false
					const end=g.nodes[spur.a+spur.b-j]
					return end.degree===1&&!end.masses.length
				}))continue
				if(!terminal&&contacts.some((j,i)=>!g.nodes[j].through.some(pair=>pair.every(k=>on(wanted[i],k)&&!route.includes(g.edges[k])))))continue
				out.push({bar:b.id,staff:staff.id,anchor:anchor.id,terminal,contacts,edges:route.map(e=>e.id)})
			}
		}
	}
	return out.filter(p=>out.every(t=>p===t||p.bar!==t.bar&&!p.edges.some(i=>t.edges.includes(i))))
}
function apply({relations:r},p){
	const b=r.barlines.find(t=>t.id===p.bar),s=r.staves.find(t=>t.id===p.staff)
	if(only(b.staves)!==p.anchor||!s)throw Error('Missing bar anchor')
	const prior=structuredClone(b)
	b.staves=[...b.staves,p.staff].sort((a,b)=>a-b)
	b.u={...b.u,[p.staff]:(b.U-s.U0)/s.S}
	b.multi=true
	r.signals.push({kind:'bară-continuă',source:'pen-bar-link',proof:p,prior,hypothesis:true})
}
module.exports={candidates,apply}
