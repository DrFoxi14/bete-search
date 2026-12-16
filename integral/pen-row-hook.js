'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=n=>at.get(n.id)||[],other=(n,e)=>g.nodes[e.a+e.b-n.id]
	const leaf=n=>n.degree===1&&!n.masses.length
	const pair=(n,a,b)=>n.through.some(p=>p.includes(a.id)&&p.includes(b.id))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1],V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const free=r.unexplained.filter(t=>t.kind==='trăsătură'&&!used.has(t.id)&&!t.class&&t.assignedStem==null&&
		!['heads','stems','beams','barlines'].some(k=>t.touches?.[k]?.length)&&!r.symbols.some(q=>q.edges?.some(i=>t.edges.includes(i))))
	for(const st of r.staves){
		const row=es=>only(st.rows.flatMap((q,i)=>es.every(e=>edges.get(e.id).some(k=>q.lineIds.includes(k)))?[i]:[]))
		const parts=free.filter(t=>t.staves.includes(st.id)),ids=new Set(parts.flatMap(t=>t.edges))
		const hooks=[]
		for(const t of parts){
			const edge=g.edges[only(t.edges)]
			if(!edge)continue
			for(const j of [g.nodes[edge.a],g.nodes[edge.b]]){
				const end=other(j,edge),sides=arms(j).filter(e=>e!==edge)
				if(!leaf(end)||j.masses.length||sides.length!==2||!pair(j,...sides))continue
				const i=row(sides)
				if(i==null)continue
				for(const link of sides){
					const start=other(j,link),path=[]
					let n=start,prev=link
					while(!n.masses.length){
						const next=only(arms(n).filter(e=>e!==prev&&ids.has(e.id)))
						if(!next||path.includes(next))break
						path.push(next)
						n=other(n,next)
						prev=next
					}
					if(!path.length)continue
					const exit=arms(n).filter(e=>e!==prev)
					if(!leaf(n)&&!(exit.length===2&&pair(n,...exit)&&Math.abs(row(exit)-i)===1))continue
					const branch=[edge,...path],owners=parts.filter(q=>q.edges.some(k=>branch.includes(g.edges[k])))
					if(owners.some(q=>q.edges.some(k=>!branch.includes(g.edges[k])))||!supported([...branch,link],g.nodes,im))continue
					hooks.push({i,j,end,start,n,items:owners.map(q=>q.id),edges:[...branch,link].map(e=>e.id)})
				}
			}
		}
		for(const s of r.stems.filter(s=>s.staff===st.id&&s.freePoint&&s.heads.length===1&&!s.beams.length&&!s.beamCount&&!s.alternatives?.length)){
			const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
			const h=r.heads.find(q=>q.id===s.heads[0])
			if(!tip||!leaf(tip)||!h||h.hollow||h.stems.length!==1||r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))continue
			const body=only(arms(tip)),cross=other(tip,body)
			const through=only(arms(cross).filter(e=>e!==body&&pair(cross,e,body)))
			const sides=arms(cross).filter(e=>e!==body&&e!==through)
			if(!through||sides.length!==2||!pair(cross,...sides))continue
			const index=row(sides)
			const bounds=r.heads.filter(q=>q.staff===st.id&&q!==h).map(U).concat(r.barlines.filter(t=>t.staves.includes(st.id)).map(t=>t.U))
			for(const q of hooks){
				if(Math.abs(index-q.i)!==1||(V(q.end)-V(q.j))*(V(q.end)-V(tip))>=0||(V(tip)-V(q.end))*(V(tip)-V(cross))>=0)continue
				if([q.end,q.j,q.start,q.n,tip].some(p=>bounds.some(u=>(U(h)-u)*(U(p)-u)<=0)))continue
				if((U(q.start)-U(q.j))*(U(q.j)-U(h))<=0||!supported([body],g.nodes,im))continue
				out.push({staff:st.id,stem:s.id,head:h.id,items:q.items,edges:[...q.edges,body.id]})
			}
		}
	}
	return out.filter(p=>out.every(t=>p===t||p.stem!==t.stem&&!p.edges.some(i=>t.edges.includes(i))))
}
function apply({relations:r},p){
	r.signals.push({source:'pen-row-hook',kind:'steag-ambiguu',hypothesis:true,stems:[p.stem],heads:[p.head],
		flags:1,items:p.items.map(id=>({kind:'trăsătură',id})),proof:p})
}
module.exports={candidates,apply}
