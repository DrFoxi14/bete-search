'use strict'
const {owner}=require('./score-sharp-grid')
const {continuous}=require('./beam-sets')
const {pixels}=require('./gap-mass')
const {distinct}=require('./page-cell-profile')
const ends=e=>[e.a,e.b]
function cells({res:{graph:g},relations:r},im){
	const at=g.nodes.map(()=>[]),out=[]
	for(const e of g.edges)for(const v of ends(e))at[v].push(e)
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(y=>y.lineIds)))
	const onRow=e=>e.lineIds.some(i=>rows.has(i))
	for(const f of g.faces){
		const {edges:ids,masses}=f.boundary
		const roots=new Set([...ids.flatMap(i=>ends(g.edges[i])),...masses.flatMap(i=>g.masses[i].nodes)])
		const es=new Set(ids.map(i=>g.edges[i])),tips=new Set(),via=new Set()
		for(const v of roots)for(const e of at[v]){
			const t=e.a+e.b-v
			if(g.nodes[t].kind==='end'){
				tips.add(t)
				es.add(e)
				continue
			}
			if(roots.has(t)||onRow(e))continue
			for(const a of at[t]){
				const u=a.a+a.b-t
				if(g.nodes[u].kind!=='end'||onRow(a))continue
				tips.add(u)
				es.add(a)
				es.add(e)
				via.add(t)
			}
		}
		if(tips.size<4||!f.runs.length)continue
		const core=f.runs.flatMap(([y,x,z])=>[{x,y},{x:z,y}])
		const pts=[...tips].map(i=>g.nodes[i])
		const bounds=[r.frame.d,r.frame.n].flatMap(([a,b])=>{
			const project=p=>a*p.x+b*p.y
			let lo=Infinity,hi=-Infinity
			for(const p of core){lo=Math.min(lo,project(p));hi=Math.max(hi,project(p))}
			return [pts.filter(p=>project(p)<lo).map(p=>p.id),pts.filter(p=>project(p)>hi).map(p=>p.id)]
		})
		if(!distinct(bounds))continue
		const [first]=es
		const extra=masses.map(i=>({a:first.a,b:first.a,points:pixels(g.masses[i])}))
		if(!continuous([...es,...extra],g.nodes,im))continue
		const edges=[...es].map(e=>e.id)
		const signs=r.symbols.filter(s=>s.edges?.some(i=>es.has(g.edges[i]))||s.masses?.some(i=>masses.includes(i)))
		out.push({face:f.id,edges,masses,tips:[...tips],via:[...via],bounds,signs,pts,core})
	}
	return out
}
function overlap(a,b){
	return a.edges.some(i=>b.edges.includes(i))||a.masses.some(i=>b.masses.includes(i))
}
function review(input,im){
	const r=input.relations,pool=cells(input,im),refs=[],open=[],claims=[]
	for(const q of pool){
		if(q.signs.length===1){
			const [s]=q.signs
			if(['diez','becar','bemol'].includes(s.kind)&&r.links.accidentalHead.some(t=>t.symbol===s.id))
				refs.push({symbol:s.id,kind:s.kind,edges:q.edges,masses:q.masses,face:q.face})
		}
		if(q.signs.length)continue
		const links=r.staves.map(st=>owner(r,st,q.pts,q.core)).filter(Boolean)
		if(links.length!==1)continue
		const {face,edges,masses,tips,via,bounds}=q
		open.push({...links[0],face,edges,masses,tips,via,bounds})
	}
	for(const q of open){
		if(open.some(t=>t!==q&&(t.head===q.head||overlap(t,q))))continue
		const sources=refs.filter(t=>!overlap(t,q))
		if(sources.some(t=>t.kind!=='diez'))continue
		const a=sources.find(t=>sources.some(u=>u.symbol!==t.symbol&&!overlap(t,u)))
		if(!a)continue
		const b=sources.find(u=>u.symbol!==a.symbol&&!overlap(a,u))
		claims.push({...q,kind:'diez',sources:[a.symbol,b.symbol],sourceFaces:[a.face,b.face]})
	}
	return {claims,conditional:true,reconstructed:false}
}
module.exports={cells,review}
