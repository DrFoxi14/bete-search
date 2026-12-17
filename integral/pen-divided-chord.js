'use strict'
const {enclosed}=require('./fill-ink')
const {supported}=require('./anchor-cycle')
const {divided}=require('./pen-ledger-order')
function candidates(input,im){
	const {res,relations:r}=input,g=res.graph,out=[]
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	for(const q of divided(input,im)){
		const h=r.heads.find(h=>h.id===q.inner),s=r.stems.find(s=>s.id===q.stem)
		const mass=g.masses.find(m=>m.x===h.x&&m.y===h.y)
		if(!mass||!mass.nodes.some(i=>{
			const n=g.nodes[i]
			return n.x===s.headPoint[0]&&n.y===s.headPoint[1]
		}))continue
		const staff=r.staves.find(t=>t.id===q.staff),row=q.side<0?staff.rows[0]:staff.rows.at(-1)
		const D=p=>q.side*(V(p)-row.a-row.b*U(p))
		const dots=q.dots.map(i=>g.masses[i]).sort((a,b)=>D(a)-D(b))
		const fragments=r.unexplained.filter(t=>t.kind==='trăsătură'&&q.ids.includes(t.id))
		const faces=g.faces.filter(f=>f.boundary.masses.length===1&&f.boundary.masses[0]===mass.id&&enclosed(f,im))
			.map(f=>{
				const pts=f.runs.flatMap(([y,l,z])=>[{x:l,y},{x:z,y}])
				return {id:f.id,edges:f.boundary.edges,left:Math.min(...pts.map(U)),right:Math.max(...pts.map(U)),
					lo:Math.min(...pts.map(D)),hi:Math.max(...pts.map(D))}
			})
		const pairs=[]
		for(const a of faces)for(const b of faces){
			if(a.hi>=b.lo)continue
			const shared=a.edges.filter(i=>b.edges.includes(i))
			const left=Math.max(a.left,b.left),right=Math.min(a.right,b.right)
			if(left>right)continue
			for(const i of shared){
				const e=g.edges[i],staffEdge=e.lineIds.some(id=>row.lineIds.includes(id))
				const ledger=fragments.find(t=>t.edges.includes(i))
				if(staffEdge===!!ledger||!supported([e],g.nodes,im))continue
				if(staffEdge?!(a.hi<0&&b.lo>0):a.lo<=0)continue
				const ink=e.points.map(([x,y])=>({x,y})).filter(p=>U(p)>=left&&U(p)<=right&&D(p)>a.hi&&D(p)<b.lo)
				if(!ink.length)continue
				ink.sort((a,b)=>U(a)-U(b)||D(a)-D(b))
				pairs.push({faces:[a.id,b.id],edge:i,ledger:ledger?.id??null,left,right,lo:a.lo,hi:b.hi,point:ink[Math.floor(ink.length/2)]})
			}
		}
		const matches=[]
		for(const a of pairs.filter(t=>t.ledger===null))for(const b of pairs.filter(t=>t.ledger!==null)){
			if(a.hi>=b.lo||Math.max(a.left,b.left)>Math.min(a.right,b.right))continue
			if(![a,b].every((t,i)=>U(dots[i])>t.right))continue
			matches.push({staff:q.staff,stem:q.stem,inner:q.inner,mass:mass.id,side:q.side,
				parts:[a,b].map((t,i)=>({...t,dot:dots[i].id}))})
		}
		if(matches.length===1)out.push(matches[0])
	}
	return out.filter(q=>!out.some(t=>t!==q&&(t.stem===q.stem||t.parts.some(p=>q.parts.some(a=>a.dot===p.dot)))))
}
module.exports={candidates}
