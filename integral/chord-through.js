'use strict'
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
// A shaft may pass through a head inside the chord. A second through
// pair or a beam contact leaves the compact junction unresolved.
function inside(g,r,s,m,incident,im){
	if(m.through?.length!==1||!s.heads.length||s.lineId==null)return
	if(!s.heads.every(i=>r.heads.some(h=>h.id===i&&h.staff===s.staff&&h.stems.includes(s.id))))return
	const pair=m.through[0]
	const shaft=incident.filter(e=>e.lineIds.includes(s.lineId)&&m.nodes.includes(e.a)!==m.nodes.includes(e.b))
	if(shaft.length!==2||!shaft.every(e=>pair.includes(e.id)))return
	for(const id of s.beams){
		const b=r.beams.find(t=>t.id===id)
		if(!b?.stems.includes(s.id)||!b.lineIds?.length||
			incident.some(e=>e.lineIds.some(i=>b.lineIds.includes(i))))return
	}
	const {n}=r.frame,V=p=>p.x*n[0]+p.y*n[1]
	const opposite=(a,b)=>(V(a)-V(m))*(V(b)-V(m))<0
	if(!opposite({x:s.x1,y:s.y1},{x:s.x2,y:s.y2}))return
	const roots=shaft.map(e=>m.nodes.includes(e.a)?e.a:e.b)
	if(roots[0]===roots[1]||!opposite(...shaft.map((e,i)=>g.nodes[e.a+e.b-roots[i]])))return
	if(r.symbols.some(t=>t.masses?.includes(m.id)||shaft.some(e=>t.edges?.includes(e.id))))return
	if(r.heads.some(h=>m.runs.some(([y,x,z])=>y===Math.round(h.y)&&x<=Math.round(h.x)&&Math.round(h.x)<=z)))return
	if(!continuous([...shaft.map(sampled),{a:roots[0],b:roots[1],points:pixels(m)}],g.nodes,im))return
	return {via:'through',x:m.x,y:m.y,stem:s.id,staff:s.staff,mass:m.id,roots,edges:shaft.map(e=>e.id),crossings:[]}
}
function through(g,r,at,im){
	const byLine=new Map(),out=[]
	for(const s of r.stems){
		if(!byLine.has(s.lineId))byLine.set(s.lineId,[])
		byLine.get(s.lineId).push(s)
	}
	for(const m of g.masses){
		if(m.through?.length!==1)continue
		const incident=[...new Set(m.nodes.flatMap(v=>at[v]))]
		const pair=incident.filter(t=>m.through[0].includes(t.id))
		if(pair.length!==2)continue
		const stems=new Set(pair[0].lineIds.flatMap(i=>byLine.get(i)||[]))
		for(const s of stems){
			const q=inside(g,r,s,m,incident,im)
			if(q)out.push(q)
		}
	}
	return out
}
module.exports={inside,through}
