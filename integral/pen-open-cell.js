'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {gap,project}=require('./pen-bridge')
const only=a=>a.length===1?a[0]:undefined
const end=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res)
	const rows=new Map(),tips=new Map(),ports=new Map(),out=[]
	for(const t of r.staves)for(const [i,row] of t.rows.entries())for(const k of row.lineIds)rows.set(k,[t.id,i])
	for(const n of g.nodes){
		const k=xy(n).join()
		tips.set(k,tips.has(k)?null:n)
	}
	const used=new Set([...r.stems,...r.beams,...r.barlines,...r.symbols].flatMap(t=>t.lineIds||[]))
	for(const s of r.stems){
		const tip=tips.get(s.freePoint?.join())
		if(!tip||tip.masses.length||s.beams.length||s.beamCount||s.heads.length!==1)continue
		const shaft=only(at.get(tip.id).filter(e=>edges.get(e.id).some(i=>s.lineIds.includes(i))))
		if(!shaft)continue
		const n=g.nodes[end(shaft,tip.id)]
		const across=only(n.through.filter(p=>p.includes(shaft.id)))
		if(!across||!across.every(id=>edges.get(id).some(i=>s.lineIds.includes(i))))continue
		for(const p of n.through.filter(q=>!q.includes(shaft.id))){
			const row=only(edges.get(p[0]).filter(k=>rows.get(k)?.[0]===s.staff&&edges.get(p[1]).includes(k)))
			if(row===undefined)continue
			for(const id of p){
				if(!ports.has(id))ports.set(id,[])
				ports.get(id).push({s,tip,shaft,n,row})
			}
		}
	}
	for(const [id,pair] of ports){
		if(pair.length!==2)continue
		const a=only(pair.filter(p=>p.tip.degree>1)),b=only(pair.filter(p=>p.tip.degree===1))
		if(!a||!b||a.n===b.n||a.row!==b.row||a.s.staff!==b.s.staff)continue
		const base=[a.shaft,g.edges[id],b.shaft]
		if(!supported(base,g.nodes,im))continue
		for(const first of at.get(a.tip.id).filter(e=>e!==a.shaft)){
			const walk=[],seen=new Set([a.n.id,b.n.id,b.tip.id,a.tip.id])
			let e=first,v=a.tip.id,leaf
			while(e){
				v=end(e,v)
				const n=g.nodes[v]
				if(seen.has(v)||n.masses.length)break
				seen.add(v)
				walk.push(e)
				if(n.degree===1){leaf=n;break}
				const pass=only(n.through.filter(p=>p.includes(e.id)))
				e=only(at.get(v).filter(t=>t!==e&&(pass?pass.includes(t.id):n.degree===2)))
			}
			if(!leaf||!supported(walk,g.nodes,im))continue
			const line=only(edges.get(walk.at(-1).id).filter(k=>!rows.has(k)&&!used.has(k)))
			if(line===undefined)continue
			// A row can share the initial part of a returning arm. The
			// independent primitive must form a single suffix to the leaf.
			const start=walk.findIndex(e=>edges.get(e.id).includes(line))
			if(!walk.slice(start).every(e=>edges.get(e.id).includes(line))||
				!walk.slice(0,start).every(e=>e.lineIds.includes(line)&&edges.get(e.id).some(k=>rows.get(k)?.[0]===a.s.staff)))continue
			// Require the detached tip to be bracketed by the endpoints
			// of the arm in staff order. No distance cutoff on the gap.
			const U=n=>n.x*r.frame.d[0]+n.y*r.frame.d[1]
			if((U(b.tip)-U(a.tip))*(U(b.tip)-U(leaf))>=0)continue
			const hole=gap(xy(leaf),xy(b.tip),im)
			if(!hole)continue
			out.push({stems:[a.s.id,b.s.id],ends:[xy(a.tip),xy(leaf)],holes:[null,hole],line,
				edges:walk.map(e=>e.id),base:base.map(e=>e.id),row:a.row,tips:[a.tip.id,b.tip.id],leaf:leaf.id})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.line===q.line||p.stems.some(i=>q.stems.includes(i)))))
}
function apply({relations:r},p){
	project({r},p)
	r.signals.at(-1).source='pen-open-cell'
	r.beams.at(-1).edges=p.edges
}
module.exports={candidates,apply}
