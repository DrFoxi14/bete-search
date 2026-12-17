'use strict'
const {primitives}=require('./pen-motifs')
const {enclosed}=require('./fill-ink')
const {supported}=require('./anchor-cycle')
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at}=primitives(res),out=[]
	const U=n=>r.frame.d[0]*n.x+r.frame.d[1]*n.y
	for(const t of r.signals){
		if(t.kind!=='tijă-prin-joncțiuni'||t.stems.length!==1)continue
		const s=r.stems.find(z=>z.id===t.stems[0])
		if(!s||s.heads.length!==1||s.heads[0]!==t.proof.terminal)continue
		const staff=r.staves.find(z=>z.id===s.staff)
		for(const id of t.proof.internal){
			const h=r.heads.find(z=>z.id===id)
			if(!h||h.stems.length||h.staff!==s.staff||!staff)continue
			const faces=new Set(h.alternatives.filter(q=>q.fill==='gol').flatMap(q=>q.faces||[]))
			for(const i of faces){
				const f=g.faces[i]
				if(!enclosed(f,im))continue
				const boundary=f.boundary.edges.map(j=>g.edges[j])
				for(const e of boundary){
					const twins=boundary.filter(q=>q!==e&&q.a!==q.b&&[q.a,q.b].includes(e.a)&&[q.a,q.b].includes(e.b))
					if(e.a===e.b||twins.length!==1||e.id>twins[0].id)continue
					const loop=[e,twins[0]]
					const joints=[e.a,e.b].sort((a,b)=>U(g.nodes[a])-U(g.nodes[b]))
					const [left,right]=joints
					if(!t.proof.vertices.includes(right)||!t.proof.shaft.some(j=>[g.edges[j].a,g.edges[j].b].includes(right)))continue
					if(!(U(g.nodes[left])<U(h)&&U(h)<U(g.nodes[right])))continue
					const extra=joints.map(v=>at.get(v).filter(q=>!loop.includes(q)))
					const rows=staff.rows.flatMap((row,index)=>row.lineIds.flatMap(k=>{
						const sides=extra.map((list,j)=>list.filter(q=>q.lineIds.includes(k)&&
							(j?1:-1)*(U(g.nodes[other(q,joints[j])])-U(g.nodes[joints[j]]))>0))
						return sides.every(a=>a.length===1)?[{index,arms:sides.flat()}]:[]
					}))
					if(rows.length!==1)continue
					const {index,arms}=rows[0]
					const rays=extra[1].filter(q=>{
						const n=g.nodes[other(q,right)]
						return !t.proof.shaft.includes(q.id)&&n.degree===1&&!n.masses.length&&U(n)>U(g.nodes[right])&&!arms.includes(q)
					})
					if(!rays.length||!rays[0].lineIds.some(k=>rays.every(q=>q.lineIds.includes(k))))continue
					const items=r.unexplained.filter(u=>u.kind==='trăsătură'&&!u.class&&u.edges.length&&u.edges.every(j=>rays.some(q=>q.id===j)))
					if(rays.some(q=>items.filter(u=>u.edges.includes(q.id)).length!==1))continue
					const edges=[...loop,...arms,...rays]
					if(!supported(edges,g.nodes,im))continue
					out.push({head:h.id,terminal:t.proof.terminal,stem:s.id,staff:s.staff,row:index,face:i,joints,
						edges:edges.map(q=>q.id),rays:rays.map(q=>q.id),strokes:items.map(u=>u.id)})
				}
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(q.head===p.head||q.rays.some(i=>p.rays.includes(i)))))
}
module.exports={candidates}
