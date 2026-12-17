'use strict'
const {pixels}=require('./gap-mass')
const {primitives}=require('./pen-motifs')
function candidates({relations:r,res},im){
	const g=res.graph,free=r.unexplained.filter(t=>t.kind==='masă'&&t.touches?.rows?.length===1&&
		!['heads','stems','beams','barlines'].some(k=>t.touches[k]?.length)&&!r.symbols.some(s=>s.masses?.includes(t.id)))
	const dot=(p,d)=>p.x*d[0]+p.y*d[1],U=p=>dot(p,r.frame.d)
	const seen=new Set(),out=[]
	let graph
	for(const t of free){
		if(seen.has(t.id))continue
		const masses=new Set([t.id]),nodes=new Set()
		for(const id of masses){
			seen.add(id)
			for(const i of g.masses[id].nodes){
				nodes.add(i)
				for(const j of g.nodes[i].masses)masses.add(j)
			}
		}
		if(masses.size<2)continue
		const [staff,index]=t.touches.rows[0],st=r.staves.find(s=>s.id===staff)
		if(!st||index+1!==(st.rows.length-1)/2)continue
		const parts=[...masses].map(id=>g.masses[id])
		if(!parts.every(m=>!m.holes&&m.lobes.length&&free.some(q=>q.id===m.id&&q.touches.rows[0].join()===t.touches.rows[0].join())))continue
		const row=st.rows[index],next=st.rows[index+1],lobes=parts.flatMap(m=>m.lobes)
		if(!lobes.every(p=>dot(p,r.frame.n)>row.a+row.b*U(p)&&dot(p,r.frame.n)<next.a+next.b*U(p)))continue
		graph??=primitives(res)
		const es=[...new Set([...nodes].flatMap(i=>graph.at.get(i)||[]))]
		const exits=es.filter(e=>!nodes.has(e.a)||!nodes.has(e.b))
		if(exits.length!==2||!row.lineIds.some(k=>exits.every(e=>graph.edges.get(e.id).includes(k))))continue
		const ports=exits.map(e=>U(g.nodes[nodes.has(e.a)?e.a:e.b])).sort((a,b)=>a-b)
		if(!lobes.every(p=>ports[0]<U(p)&&U(p)<ports[1]))continue
		const ink=parts.flatMap(pixels)
		if(!ink.length||!ink.every(([x,y])=>im.v[y*im.width+x]))continue
		const us=ink.map(([x,y])=>U({x,y}))
		const bars=r.barlines.filter(b=>b.staves.includes(staff)).sort((a,b)=>a.U-b.U)
		const left=bars.filter(b=>us.every(u=>u>b.U)).at(-1),right=bars.find(b=>us.every(u=>u<b.U))
		if(!left||!right||bars.indexOf(right)!==bars.indexOf(left)+1)continue
		out.push({staff,bars:[left.id,right.id],masses:[...masses],row:index,ports:exits.map(e=>e.id),range:[Math.min(...us),Math.max(...us)]})
	}
	return out
}
module.exports={candidates}
