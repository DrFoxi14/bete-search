'use strict'
const {primitives}=require('./pen-motifs')
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const occupied=new Set([...r.stems,...r.beams,...r.barlines].flatMap(t=>t.lineIds))
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).map(i=>i.kind+i.id)))
	const strokes=r.unexplained.filter(u=>u.kind==='trăsătură')
	for(const s of r.stems){
		const h=r.heads.find(q=>q.id===only(s.heads)),staff=r.staves.find(t=>t.id===s.staff)
		if(!h||h.hollow||only(h.stems)!==s.id||!staff||!s.freePoint||s.beams.length||s.beamCount)continue
		if(r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))continue
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!tip)continue
		const m=g.masses[only(tip.masses)],shaft=only(at.get(tip.id)||[])
		if(!m||used.has('masă'+m.id)||!shaft||!s.lineIds.includes(only(edges.get(shaft.id))))continue
		const a=other(shaft,tip.id)
		for(const j of m.nodes){
			if(j===tip.id)continue
			const arm=only(at.get(j)||[])
			if(!arm||edges.get(arm.id).length!==1||occupied.has(only(edges.get(arm.id))))continue
			const u=only(strokes.filter(t=>only(t.edges)===arm.id))
			if(!u||used.has(u.kind+u.id))continue
			const b=other(arm,j)
			if(a===b||m.nodes.includes(a)||m.nodes.includes(b))continue
			const bridge=only(at.get(a).filter(e=>other(e,a)===b))
			if(!bridge)continue
			const on=(row,e)=>edges.get(e.id).some(k=>row.lineIds.includes(k))
			const row=only(staff.rows.filter(t=>on(t,bridge)&&!on(t,arm)&&at.get(b).some(e=>e!==bridge&&on(t,e))))
			if(!row||![a,b].every(v=>g.nodes[v].through.some(pair=>pair.includes(bridge.id)&&
				pair.some(k=>k!==bridge.id&&on(row,g.edges[k])))))continue
			const extra=new Set(m.nodes.flatMap(v=>at.get(v)||[]).filter(e=>e!==shaft&&e!==arm))
			const through=m.through.filter(pair=>pair.every(k=>extra.has(g.edges[k]))&&
				staff.rows.some(t=>pair.every(k=>on(t,g.edges[k]))))
			if([...extra].some(e=>through.filter(pair=>pair.includes(e.id)).length!==1))continue
			const path=[shaft,bridge,arm],patch={a:j,b:tip.id,points:pixels(m)}
			if(!continuous([...path.map(sampled),patch],g.nodes,im))continue
			out.push({stem:s.id,head:h.id,mass:m.id,stroke:u.id,edges:path.map(e=>e.id)})
		}
	}
	return out.filter(p=>out.every(t=>t===p||t.stem!==p.stem&&t.stroke!==p.stroke&&t.mass!==p.mass))
}
function apply({relations:r},p){
	const h=r.heads.find(t=>t.id===p.head)
	r.signals.push({kind:'steag-ambiguu',source:'pen-flag-cell',flags:1,heads:[p.head],stems:[p.stem],proof:p,
		items:[{kind:'trăsătură',id:p.stroke},{kind:'masă',id:p.mass}],readings:['fără steag','1 steag'],hypothesis:true,priorDuration:h.duration})
	h.duration=null
}
module.exports={candidates,apply}
