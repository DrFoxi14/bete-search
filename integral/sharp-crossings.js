'use strict'
const {distinct}=require('./page-cell-profile')
const {continuous}=require('./beam-sets')
const {pixels}=require('./gap-mass')
const ends=e=>[e.a,e.b]
function candidates({res:{graph:g},relations:r},im){
	const at=g.nodes.map(()=>[]),out=[]
	for(const e of g.edges)for(const i of ends(e))at[i].push(e)
	const used=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const {d,n}=r.frame
	const along=p=>p.x*d[0]+p.y*d[1],level=p=>p.x*n[0]+p.y*n[1]
	const occupied=new Set(r.symbols.flatMap(s=>s.masses||[]))
	for(const f of g.faces){
		const {edges:ids,masses}=f.boundary
		if(ids.some(i=>used.has(i))||masses.some(i=>occupied.has(i)))continue
		const roots=new Set([...ids.flatMap(i=>ends(g.edges[i])),...masses.flatMap(i=>g.masses[i].nodes)])
		const tips=[...new Set([...roots].flatMap(i=>at[i].flatMap(ends)))].filter(i=>g.nodes[i].kind==='end')
		if(tips.length<4)continue
		const edges=[...new Set([...ids,...tips.flatMap(i=>at[i].map(e=>e.id))])]
		if(!edges.length||edges.some(i=>used.has(i)))continue
		const es=edges.map(i=>g.edges[i]),extra=masses.map(i=>({a:es[0].a,b:es[0].a,points:pixels(g.masses[i])}))
		if(!continuous([...es,...extra],g.nodes,im))continue
		const bounds=[along,level].flatMap(fn=>{
			let lo=Infinity,hi=-Infinity
			for(const [y,x,z] of f.runs)for(const a of [x,z]){
				const v=fn({x:a,y})
				lo=Math.min(lo,v)
				hi=Math.max(hi,v)
			}
			return [tips.filter(i=>fn(g.nodes[i])<lo),tips.filter(i=>fn(g.nodes[i])>hi)]
		})
		if(!distinct(bounds))continue
		const groups=tips.map(i=>at[i][0].a+at[i][0].b-i)
		const degree=[...roots].map(i=>at[i].length).filter(t=>t>=4).length
		const rank=bounds.map((b,j)=>distinct([...bounds,b,bounds[j^1]]))
		out.push({face:f.id,edges,masses,tips,bounds,groups,degree,rank})
	}
	return out
}
module.exports={candidates}
