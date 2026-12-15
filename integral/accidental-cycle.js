'use strict'
const {supported}=require('./anchor-cycle')
const {disconnected}=require('./beam-span')
const ends=e=>[e.a,e.b]
const sites=es=>[...new Set(es.flatMap(ends))].sort((a,b)=>a-b)
// Peel terminal trees from a symbol hypothesis, preserving all staff
// and symbol edges in the original graph. Reject cycles joined by a bridge.
function cycle(es){
	if(!es.length||disconnected(es))return
	const core=new Set(es)
	const degree=v=>[...core].reduce((n,e)=>n+(e.a===v)+(e.b===v),0)
	const tips=sites(es).filter(v=>degree(v)===1)
	const queue=new Set(tips)
	for(const v of queue){
		for(const e of core)if(ends(e).includes(v)){
			core.delete(e)
			for(const w of ends(e))if(degree(w)===1)queue.add(w)
		}
	}
	const rim=[...core],vertices=sites(rim)
	if(!rim.length||rim.some(e=>e.a===e.b||disconnected(rim.filter(t=>t!==e))))return
	const arms=es.filter(e=>!core.has(e))
	const roots=vertices.filter(v=>arms.some(e=>ends(e).includes(v)))
	return {rim,roots,tips,arms}
}
function signs({r,g,rows},im){
	const byId=new Map(g.edges.map(e=>[e.id,e]))
	const out=[]
	for(const t of r.symbols){
		if(!['becar-sau-diez','diez'].includes(t.kind))continue
		const es=t.edges.map(i=>byId.get(i))
		const c=cycle(es)
		if(!c||!supported(es,g.nodes,im))continue
		const vs=sites(es)
		if(vs.some(v=>g.nodes[v].masses.length))continue
		const external=g.edges.filter(e=>!es.includes(e)&&ends(e).some(v=>vs.includes(v)))
		if(external.some(e=>!e.lineIds.some(i=>rows.has(i))))continue
		const natural=t.kind==='becar-sau-diez'
		if(natural&&(c.roots.length!==2||c.tips.length!==2))continue
		if(!natural&&c.roots.length!==4)continue
		const contacts=[]
		const rim=sites(c.rim)
		for(const e of external){
			const v=ends(e).find(i=>!rim.includes(i))
			if(v===undefined||!ends(e).some(i=>rim.includes(i)))continue
			for(const m of g.nodes[v].masses){
				const runs=g.masses[m].runs.map(([y,x,z])=>({a:v,b:v,points:[[x,y],[z,y]]}))
				if(supported([e,...runs],g.nodes,im))contacts.push({edge:e.id,mass:m})
			}
		}
		contacts.sort((a,b)=>a.edge-b.edge||a.mass-b.mass)
		out.push({contacts,symbol:t.id,staff:t.staff,kind:natural?'becar':'diez',rim:c.rim.map(e=>e.id).sort((a,b)=>a-b),roots:c.roots,tips:c.tips})
	}
	return out
}
module.exports={cycle,signs}
