'use strict'
const {primitives}=require('./pen-motifs')
const {chain}=require('./beam-lanes')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const {separates}=require('./pen-flag-fork')
const {retire}=require('./pen-competing')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds)))
	const claimed=new Set([...r.beams,...r.barlines].flatMap(t=>t.lineIds))
	const taken=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const row=e=>edges.get(e.id).some(k=>rows.has(k))
	const loc=p=>p&&only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
	for(const h of r.heads){
		if(h.stems.length!==2)continue
		const pair=r.stems.filter(s=>h.stems.includes(s.id))
		if(pair.length!==2||pair.some(s=>s.staff!==h.staff||only(s.heads)!==h.id||s.beams.length||s.beamCount))continue
		for(const s of pair){
			const keep=pair.find(t=>t!==s)
			const a=loc(s.headPoint),b=loc(s.freePoint),n=loc(keep.headPoint)
			if(!a||!b||!n||b.masses.length||a===n)continue
			const m=g.masses[only(a.masses)]
			if(!m||!m.nodes.includes(n.id)||r.symbols.some(t=>t.masses?.includes(m.id)))continue
			if(r.signals.some(t=>t.stems?.includes(s.id)&&t.kind!=='cap-fără-talie'))continue
			const shaft=g.edges.filter(e=>edges.get(e.id).some(k=>s.lineIds.includes(k)))
			const tail=only(at.get(n.id).filter(e=>edges.get(e.id).some(k=>keep.lineIds.includes(k))))
			if(!tail||!shaft.length||!chain(shaft))continue
			const ns=g.nodes.slice()
			for(const j of m.nodes)ns[j]={...g.nodes[j],pixels:[...ns[j].pixels,...pixels(m)]}
			const faces=g.faces.filter(f=>only(f.boundary.masses)===m.id&&f.runs.length)
			for(const [i,t] of faces.entries())for(const u of faces.slice(i+1)){
				const shared=only(t.boundary.edges.filter(k=>u.boundary.edges.includes(k)&&row(g.edges[k])))
				if(shared===undefined)continue
				const rim=[...new Set([...t.boundary.edges,...u.boundary.edges])].map(k=>g.edges[k]).filter(e=>!row(e))
				if(rim.includes(tail)||!shaft.every(e=>rim.includes(e))||rim.some(e=>taken.has(e.id)||edges.get(e.id).some(k=>claimed.has(k))))continue
				const path=chain(rim)
				if(!path||!path.includes(b.id)||!m.nodes.includes(path[0])||!m.nodes.includes(path.at(-1))||
					path.slice(1,-1).some(v=>ns[v].masses.length))continue
				const chord=g.edges[shared]
				if(![chord.a,chord.b].some(v=>m.nodes.includes(v))||![chord.a,chord.b].some(v=>path.slice(1,-1).includes(v)))continue
				const proof=[...rim,tail,chord]
				if(!supported(proof,ns,im))continue
				const paper=[t,u].map(f=>separates(f.boundary.edges.map(k=>g.edges[k]),{nodes:ns},im))
				if(paper.some(q=>!q)||paper[0].join()===paper[1].join())continue
				out.push({head:h.id,stem:s.id,keep:keep.id,faces:[t.id,u.id],mass:m.id,paper,edges:proof.map(e=>e.id)})
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.head===q.head||p.mass===q.mass)))
}
function apply({relations:r},p){
	const h=r.heads.find(q=>q.id===p.head)
	const prior=retire(r,{heads:[],stems:[p.stem]})
	prior.head=structuredClone(h)
	h.stems=[p.keep]
	h.alternatives=[...(h.alternatives||[]),{fill:'gol',source:'pen-rim-shaft'}]
	h.duration=null
	h.hypothesis=true
	r.signals.push({kind:'umplere-ambiguă',source:'pen-rim-shaft',proof:p,prior,heads:[p.head],stems:[p.keep],
		readings:['cap plin','cap gol'],hypothesis:true})
}
module.exports={candidates,apply}
