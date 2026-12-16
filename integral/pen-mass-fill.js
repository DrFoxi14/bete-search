'use strict'
const {primitives}=require('./pen-motifs')
const {chain}=require('./beam-lanes')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const {separates}=require('./pen-flag-fork')
const distinct=a=>[...new Set(a)]
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds)))
	const occupied=new Set([...r.beams,...r.barlines,...r.stems].flatMap(t=>t.lineIds))
	const taken=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const row=e=>edges.get(e.id).some(k=>rows.has(k))
	const faces=new Map(),out=[]
	for(const f of g.faces){
		const k=only(f.boundary.masses)
		if(k===undefined||!f.runs.length||r.heads.some(h=>h.faces?.includes(f.id)))continue
		if(!faces.has(k))faces.set(k,[])
		faces.get(k).push(f)
	}
	for(const s of r.stems){
		if(!s.headPoint||s.heads.length!==1||s.beams.length||s.beamCount)continue
		const h=r.heads.find(q=>q.id===s.heads[0])
		if(!h||h.hollow!==false||only(h.stems)!==s.id||h.alternatives?.some(t=>t.fill!=null))continue
		const n=only(g.nodes.filter(t=>t.x===s.headPoint[0]&&t.y===s.headPoint[1]))
		if(!n)continue
		const m=g.masses[only(n.masses)]
		if(!m||!faces.has(m.id)||r.symbols.some(t=>t.masses?.includes(m.id)))continue
		const shaft=only(at.get(n.id).filter(e=>edges.get(e.id).some(k=>s.lineIds.includes(k))))
		if(!shaft)continue
		const nodes=g.nodes.slice()
		for(const j of m.nodes)nodes[j]={...g.nodes[j],pixels:[...nodes[j].pixels,...pixels(m)]}
		const es=faces.get(m.id).map(f=>({f,es:f.boundary.edges.map(i=>g.edges[i])}))
		for(const [i,t] of es.entries())for(const u of [null,...es.slice(i+1)]){
			const shared=u&&only(t.es.filter(e=>u.es.includes(e)&&row(e)))
			if(u&&!shared)continue
			const boundary=[...new Set([...t.es,...(u?.es||[])])].filter(e=>e.a!==e.b)
			const rim=!u&&chain(boundary)?boundary:boundary.filter(e=>!row(e))
			if(!rim.some(e=>!row(e))||rim.some(e=>taken.has(e.id)||edges.get(e.id).some(k=>occupied.has(k))))continue
			const path=chain(rim)
			if(!path||!m.nodes.includes(path[0])||!m.nodes.includes(path.at(-1))||path.slice(1,-1).some(v=>nodes[v].masses.length))continue
			if(shared&&![shared.a,shared.b].some(v=>path.slice(1,-1).includes(v)))continue
			const proof=[shaft,...rim,...(shared?[shared]:[])]
			if(!supported(proof,nodes,im))continue
			const paper=separates(rim,{nodes},im)
			if(!paper)continue
			const fs=[t.f,...(u?[u.f]:[])]
			if(fs.some(f=>f.runs.some(([y,l,z])=>im.v.subarray(y*im.width+l,y*im.width+z+1).some(Boolean))))continue
			const contour=rim.map(e=>e.id).sort((a,b)=>a-b)
			const existing=out.find(q=>q.head===h.id&&q.contour.join()===contour.join())
			if(existing){
				existing.edges=distinct([...existing.edges,...proof.map(e=>e.id)])
				existing.faces=distinct([...existing.faces,...fs.map(f=>f.id)])
			}else out.push({head:h.id,stem:s.id,mass:m.id,faces:fs.map(f=>f.id),paper,contour,edges:proof.map(e=>e.id)})
		}
	}
	// A face bounded partly by a staff line is already represented by
	// the complete outer contour of the two paper regions.
	const complete=out.filter(p=>!out.some(q=>q.head===p.head&&q.faces.length>p.faces.length&&
		p.faces.every(i=>q.faces.includes(i))&&p.contour.every(i=>q.edges.includes(i))))
	return complete.filter(p=>!complete.some(q=>q!==p&&(p.head===q.head||p.mass===q.mass)))
}
function apply({relations:r},p){
	const h=r.heads.find(q=>q.id===p.head)
	const prior=structuredClone(h)
	h.alternatives=[...(h.alternatives||[]),{fill:'gol',source:'pen-mass-fill'}]
	h.duration=null
	h.hypothesis=true
	r.signals.push({kind:'umplere-ambiguă',source:'pen-mass-fill',heads:[p.head],stems:[p.stem],proof:p,
		readings:['cap plin','cap gol'],prior,hypothesis:true})
}
module.exports={candidates,apply}
