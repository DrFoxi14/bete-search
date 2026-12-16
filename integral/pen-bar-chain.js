'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	const on=(ids,k)=>edges.get(k).some(i=>ids.includes(i))
	function walk(start,first,rows){
		const route=[],contacts=[start],seen=new Set(contacts)
		let j=start,e=first
		while(e){
			route.push(e)
			j=e.a+e.b-j
			const n=g.nodes[j]
			if(seen.has(j)||n.masses.length)return
			seen.add(j)
			const rest=arms(j).filter(q=>q!==e)
			if(rest.length===1){
				e=rest[0]
				continue
			}
			const cross=only(n.through.filter(p=>!p.includes(e.id)&&p.every(k=>on(rows[contacts.length].lineIds,k))))
			if(!cross)return
			contacts.push(j)
			if(contacts.length===rows.length){
				if(!rest.every(q=>cross.includes(q.id))||!supported(route,g.nodes,im))return
				return {contacts,edges:route.map(q=>q.id)}
			}
			const pair=only(n.through.filter(p=>p.includes(e.id)))
			if(!pair||rest.length!==3)return
			e=only(rest.filter(q=>pair.includes(q.id)&&!cross.includes(q.id)))
		}
	}
	for(const b of r.barlines){
		if(b.staves.length!==1||!Number.isFinite(b.U))continue
		const i=r.staves.findIndex(s=>s.id===b.staves[0])
		if(i<0)continue
		for(const step of [1,-1]){
			const staff=r.staves[i+step]
			if(!staff)continue
			const order=s=>step===1?s.rows:[...s.rows].reverse()
			const rows=[...order(r.staves[i]),...order(staff)]
			for(const n of g.nodes){
				if(arms(n.id).length!==3||n.masses.length)continue
				const cross=only(n.through.filter(p=>p.every(k=>on(rows[0].lineIds,k))))
				if(!cross)continue
				const first=only(arms(n.id).filter(e=>!cross.includes(e.id)&&on(b.lineIds,e.id)))
				const path=first&&walk(n.id,first,rows)
				if(path)out.push({bar:b.id,anchor:b.staves[0],staff:staff.id,...path})
			}
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.bar===q.bar||p.edges.some(i=>q.edges.includes(i)))))
}
function apply(d,p){
	require('./pen-bar-link').apply(d,p)
	d.relations.signals.at(-1).source='pen-bar-chain'
}
module.exports={candidates,apply}
