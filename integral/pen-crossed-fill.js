'use strict'
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,out=[]
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(row=>row.lineIds)))
	let pr
	for(const s of r.stems){
		if(s.heads.length!==2||s.beams.length||!s.headPoint||!s.freePoint)continue
		const hs=s.heads.map(i=>r.heads.find(h=>h.id===i))
		if(!hs.every(h=>h&&only(h.stems)===s.id&&h.staff!=null))continue
		const solid=only(hs.filter(t=>t.hollow===false)),ring=only(hs.filter(t=>t.hollow===true))
		if(!solid||!ring)continue
		if(r.links.accidentalHead.some(t=>s.heads.includes(t.head)||s.heads.includes(t.headId)))continue
		const signals=r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.some(i=>s.heads.includes(i)))
		if(signals.some(t=>t.stems?.some(i=>i!==s.id)||t.heads?.some(i=>!s.heads.includes(i))))continue
		const mass=only(g.masses.filter(m=>m.x===solid.x&&m.y===solid.y))
		const tip=point=>only(g.nodes.filter(n=>n.x===point[0]&&n.y===point[1]))
		const a=tip(s.headPoint),b=tip(s.freePoint)
		if(!mass||!a||!b||a===b||!mass.nodes.includes(a.id)||mass.nodes.includes(b.id))continue
		pr??=require('./pen-motifs').primitives(res)
		const direct=only(pr.at.get(a.id).filter(e=>[e.a,e.b].includes(b.id)&&pr.edges.get(e.id).some(i=>s.lineIds.includes(i))))
		if(!direct)continue
		const paths=[]
		for(const pair of mass.through){
			if(pair.length!==2||pair.some(j=>pr.edges.get(j).some(i=>rows.has(i))))continue
			const common=pr.edges.get(pair[0]).filter(i=>pr.edges.get(pair[1]).includes(i))
			if(!common.length||!pair.every(j=>supported([g.edges[j]],g.nodes,im)))continue
			paths.push({pair,common})
		}
		const shaft=only(paths.filter(t=>t.pair.includes(direct.id)&&t.common.some(i=>s.lineIds.includes(i))))
		if(!shaft)continue
		const crossings=paths.filter(t=>t.common.every(i=>!s.lineIds.includes(i))&&t.pair.every(i=>!shaft.pair.includes(i)))
		if(!crossings.length)continue
		const ledgers=r.unexplained.filter(t=>t.ledgerHeads?.some(i=>s.heads.includes(i)))
		if(ledgers.some(t=>t.ledgerHeads.some(i=>!s.heads.includes(i))||!t.edges.some(i=>pr.at.get(a.id).includes(g.edges[i])||
			[g.edges[i].a,g.edges[i].b].some(j=>mass.nodes.includes(j)))))continue
		out.push({heads:s.heads,stem:s.id,mass:mass.id,staves:[...new Set([s.staff,...hs.map(h=>h.staff)])],
			shaft:shaft.pair,crossings:crossings.map(t=>t.pair),ledgers:ledgers.map(t=>t.id)})
	}
	return out
}
module.exports={candidates}
