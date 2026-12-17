'use strict'
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
const {pathToTip}=require('./white-terminal')

// Follow the same shaft through a staff junction. Never switch to the row.
function crossing(input,im,h,t){
	const {relations:r,res:{graph:g}}=input
	if(h.stems.length!==1)return
	const s=r.stems.find(s=>s.id===h.stems[0])
	if(!s?.lineIds?.length||!s.heads.includes(h.id))return
	const {n,d}=r.frame,i=(t.index-1)/2
	const rows=r.staves.find(p=>p.id===t.staff).rows.slice(i,i+2)
	const shaft=g.edges.filter(e=>e.lineIds.some(id=>s.lineIds.includes(id)))
		.map(sampled).filter(e=>continuous([e],g.nodes,im))
	const endpoints=new Set(shaft.flatMap(e=>[e.a,e.b]))
	for(const tip of endpoints){
		const p=g.nodes[tip]
		if(p.kind!=='end'||p.degree!==1)continue
		const u=p.x*d[0]+p.y*d[1],v=p.x*n[0]+p.y*n[1]
		const row=rows.find((q,j)=>j?v>q.a+q.b*u:v<q.a+q.b*u)
		if(!row)continue
		const joins=new Map()
		for(const e of g.edges){
			if(!e.lineIds.some(k=>row.lineIds.includes(k))||e.lineIds.some(k=>s.lineIds.includes(k)))continue
			for(const id of [e.a,e.b])if(endpoints.has(id)&&continuous([sampled(e)],g.nodes,im))joins.set(id,e.id)
		}
		const paths=new Map([[tip,[]]])
		for(const [id,route] of paths){
			for(const e of shaft){
				if(e.a!==id&&e.b!==id)continue
				const next=e.a===id?e.b:e.a
				if(paths.has(next))continue
				const chain=[...route,e]
				paths.set(next,chain)
				if(!route.length||!joins.has(id))continue
				for(const [x,y] of e.points){
					const path=pathToTip(input,im,h,t,{x,y})
					if(!path||!continuous([...chain,{a:id,b:id,points:path}],g.nodes,im))continue
					return {stem:s.id,tip,contact:id,row:joins.get(id),route:chain.map(a=>a.id),path}
				}
			}
		}
	}
}
module.exports={crossing}
