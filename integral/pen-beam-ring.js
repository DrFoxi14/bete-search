'use strict'
const {supported}=require('./anchor-cycle')
const {enclosed}=require('./fill-ink')
const {primitives}=require('./pen-motifs')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const same=(a,b)=>a.length===b.length&&a.every(i=>b.includes(i))
	for(const f of g.faces){
		const {edges:ids,masses}=f.boundary
		if(ids.length!==2||masses.length!==2||new Set(masses).size!==2)continue
		const arcs=ids.map(i=>g.edges[i])
		if(!arcs.every(e=>same([only(g.nodes[e.a].masses),only(g.nodes[e.b].masses)],masses)&&
			g.nodes[e.a].masses[0]!==g.nodes[e.b].masses[0]))continue
		const beams=ids.map(i=>only(r.beams.filter(b=>b.lineIds.some(k=>edges.get(i).includes(k)))))
		if(!beams.every(b=>b?.stems.length===2&&!b.multiplicity)||beams[0]===beams[1]||!same(beams[0].stems,beams[1].stems))continue
		const ss=beams[0].stems.map(i=>r.stems.find(s=>s.id===i))
		if(!ss.every(s=>s?.freePoint&&s.heads.length&&s.beamCount===2&&same(s.beams,beams.map(b=>b.id))))continue
		const tips=ss.map(s=>only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1])))
		if(!tips.every(Boolean)||!same(masses,tips.map(n=>only(n.masses))))continue
		if(!enclosed(f,im))continue
		const extra=masses.flatMap(i=>g.masses[i].runs.flatMap(([y,l,z])=>Array.from({length:z-l+1},(_,x)=>[x+l,y])))
		const nodes=g.nodes.slice()
		nodes[arcs[0].a]={pixels:[...g.nodes[arcs[0].a].pixels,...extra,...tips.flatMap(n=>n.pixels)]}
		const inside=tips.flatMap((n,j)=>at.get(n.id).filter(e=>edges.get(e.id).some(k=>ss[j].lineIds.includes(k))&&
			g.nodes[e.a+e.b-n.id].masses.includes(n.masses[0])))
		if(!supported([...arcs,...inside],nodes,im))continue
		out.push({face:f.id,inside:inside.map(e=>e.id),edges:ids,masses,beams:beams.map(b=>b.id),stems:ss.map(s=>s.id),tips:tips.map(n=>n.id)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.stems.some(i=>p.stems.includes(i))))
}
function apply({relations:r},p){
	const prior=[]
	for(const id of p.stems){
		const s=r.stems.find(t=>t.id===id)
		if(!s.alternatives.some(a=>a.beamCount===1&&a.source!=='steag'))s.alternatives.push({source:'pen-beam-ring',beamCount:1})
		for(const i of s.heads){
			const h=r.heads.find(t=>t.id===i)
			prior.push([h.id,h.duration??null])
			h.duration=null
		}
	}
	r.signals.push({source:'pen-beam-ring',kind:'grindă-ambiguă',stems:p.stems,proof:p,prior,
		readings:['două grinzi','prima grindă și arc','arc și a doua grindă'],hypothesis:true})
}
module.exports={candidates,apply}
