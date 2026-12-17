'use strict'
const {path}=require('./ink-port-path')
const {pixels}=require('./gap-mass')
const {supported}=require('./anchor-cycle')
const {primitives}=require('./pen-motifs')
function units(input,im,graph=primitives(input.res)){
	const {res,relations:r}=input,g=res.graph,{edges,at}=graph
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const strokes=r.unexplained.filter(t=>t.class==='linie-suplimentară'&&t.ledgerHeads?.length===1&&t.edges.length)
	const groups=[]
	for(const h of r.heads){
		const items=strokes.filter(t=>t.ledgerHeads[0]===h.id)
		if(items.length<2)continue
		const lines=new Map()
		for(const t of items){
			const es=t.edges.map(i=>g.edges[i])
			if(!es.every(e=>supported([e],g.nodes,im)))continue
			const ids=edges.get(es[0].id).filter(i=>es.every(e=>edges.get(e.id).includes(i)))
			for(const id of ids){
				if(!lines.has(id))lines.set(id,[])
				const nodes=new Set(es.flatMap(e=>[e.a,e.b]))
				const masses=new Set([...nodes].flatMap(v=>g.nodes[v].masses))
				lines.get(id).push({id:t.id,nodes,masses})
			}
		}
		for(const [line,parts] of lines){
			const pending=new Set(parts)
			for(const first of pending){
				const group=[first]
				pending.delete(first)
				for(const t of group)for(const u of pending){
					if(![...t.nodes].some(i=>u.nodes.has(i))&&![...t.masses].some(i=>u.masses.has(i)))continue
					pending.delete(u)
					group.push(u)
				}
				if(group.length<2)continue
				const ids=group.map(t=>t.id)
				const es=items.filter(t=>ids.includes(t.id)).flatMap(t=>t.edges.map(i=>g.edges[i]))
				const joint=[...group[0].nodes].find(i=>group.every(t=>t.nodes.has(i)))
				const tips=[...new Set(es.flatMap(e=>[e.a,e.b]))].filter(i=>at.get(i).length===1)
				const bracket=p=>tips.some(i=>U(g.nodes[i])<U(p))&&tips.some(i=>U(g.nodes[i])>U(p))
				if(joint!==undefined){
					const rest=at.get(joint).filter(e=>!es.includes(e))
					const stem=r.stems.find(s=>h.stems.includes(s.id)&&s.heads.includes(h.id)&&
						rest.length===2&&rest.every(e=>edges.get(e.id).some(id=>s.lineIds.includes(id))))
					if(!stem||!bracket(g.nodes[joint])||!supported([...es,...rest],g.nodes,im))continue
					groups.push({head:h.id,line,ids,joint,stem:stem.id})
				}else{
					const mass=g.masses.find(m=>m.x===h.x&&m.y===h.y)
					if(!mass||!group.every(t=>t.masses.has(mass.id))||!bracket(h))continue
					const pts=pixels(mass)
					if(!pts.length||!pts.every(([x,y])=>im.v[y*im.width+x])||!mass.lobes.length)continue
					const centre=[mass.lobes[0].x,mass.lobes[0].y]
					const envelope=pts.concat(es.flatMap(e=>e.points.map(p=>p.map(Math.round))))
					const routes=es.map(e=>path(im,r.frame,envelope,e.points[0].map(Math.round),centre))
					if(routes.some(t=>!t))continue
					groups.push({head:h.id,line,ids,mass:mass.id,routes})
				}
			}
		}
	}
	return groups.filter(t=>!groups.some(u=>u!==t&&u.ids.some(i=>t.ids.includes(i))))
}
module.exports={units}
