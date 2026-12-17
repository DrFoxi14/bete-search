'use strict'
const {pixels}=require('./gap-mass')
const {continuous}=require('./beam-sets')
const {intervenes}=require('./chord-ink-search')
const {rim,decode}=require('./ink-paper-circuits')
const overlap=(a,b)=>a.edges?.some(i=>b.edges.includes(i))||a.masses?.some(i=>b.masses.includes(i))
function incident(g,at,f){
	const {edges:ids,masses}=f.boundary
	const roots=new Set([...ids.flatMap(i=>[g.edges[i].a,g.edges[i].b]),...masses.flatMap(i=>g.masses[i].nodes)])
	const tips=new Set(),es=new Set(ids)
	for(const v of roots)for(const e of at[v]){
		const u=e.a+e.b-v
		if(g.nodes[u].kind==='end'){
			tips.add(u)
			es.add(e.id)
		}
	}
	return {tips,es}
}
function body(g,at,f,im){
	const {tips,es}=incident(g,at,f),{masses}=f.boundary
	if(tips.size<4||!es.size)return
	const edges=[...es],first=g.edges[edges[0]]
	const parts=edges.map(i=>g.edges[i]).concat(masses.map(i=>({a:first.a,b:first.a,points:pixels(g.masses[i])})))
	if(!continuous(parts,g.nodes,im))return
	return {edges,masses,tips:[...tips],face:f.id}
}
function sources(refs,p){
	const other=refs.filter(t=>t.tips.length===p.tips.length&&!overlap(t,p))
	if(other.some(t=>t.signs[0].kind!=='diez'))return
	for(const a of other){
		const b=other.find(t=>t.signs[0].id!==a.signs[0].id&&!overlap(a,t))
		if(b)return [a.signs[0].id,b.signs[0].id]
	}
}
function supplement(input,encoded,im,at,refs,base,extra,prior){
	const {relations:r,res:{graph:g}}=input,w=im.width
	const [dx,dy]=r.frame.d,U=p=>p.x*dx+p.y*dy
	const queries=[...base.map(t=>({...t,faces:[t.face],via:'center'})),...extra]
	// A tip shared by two queried contours cannot be assigned by counting
	// direct ports, even if only one contour has a matching page profile.
	const owners=new Map()
	for(const q of queries)for(const i of q.faces){
		for(const v of incident(g,at,g.faces[i]).tips){
			if(!owners.has(v))owners.set(v,new Set())
			owners.get(v).add(q.head)
		}
	}
	const open=[]
	for(const q of queries){
		if(q.faces.length!==1||r.links.accidentalHead.some(t=>t.head===q.head)||prior.some(t=>t.head===q.head))continue
		const [face]=q.faces
		if(queries.some(t=>t.head!==q.head&&t.faces.includes(face)))continue
		const h=r.heads.find(t=>t.id===q.head)
		if(h.stems.length!==1||!r.stems.some(s=>s.id===h.stems[0]&&s.staff===q.staff&&s.heads.includes(h.id)))continue
		const p=body(g,at,g.faces[face],im)
		if(!p||p.tips.some(v=>owners.get(v).size!==1)||r.symbols.some(t=>overlap(t,p))||prior.some(t=>overlap(t,p)))continue
		const pair=sources(refs,p)
		if(!pair)continue
		const path=decode(encoded[face].loops.find(t=>t.outer),w)
		if(!rim(path,w).every(k=>im.v[k])||!path.sides.every(s=>!im.v[Math.floor(s/4)]))continue
		const pts=p.edges.flatMap(i=>g.edges[i].points).concat(p.masses.flatMap(i=>pixels(g.masses[i])))
		let lo=Infinity,hi=-Infinity
		for(const [x,y] of pts){lo=Math.min(lo,U({x,y}));hi=Math.max(hi,U({x,y}))}
		if(hi>=U(h)||!r.heads.some(t=>t.staff===q.staff&&U(t)<lo))continue
		if(r.barlines.some(t=>t.staves.includes(q.staff)&&intervenes(t,U,lo,U(h))))continue
		open.push({...p,...q,stem:h.stems[0],sources:pair,kind:'diez',directPorts:true})
	}
	return open.filter(q=>!open.some(t=>t!==q&&(t.head===q.head||overlap(t,q))))
}
module.exports={body,sources,supplement}
