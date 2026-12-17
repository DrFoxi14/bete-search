'use strict'
const {sampled}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({relations:r,res},im){
	const g=res.graph,at=g.nodes.map(()=>[]),out=[]
	for(const e of g.edges){
		at[e.a].push(e)
		at[e.b].push(e)
	}
	for(const s of r.stems){
		const h=r.heads.find(h=>h.id===only(s.heads))
		if(!h?.hollow||h.staff!==s.staff||only(h.stems)!==s.id||s.beams.length||s.beamCount)continue
		if(r.links.accidentalHead.some(q=>q.headId===h.id)||r.unexplained.some(q=>q.ledgerHeads?.includes(h.id)))continue
		if(r.signals.some(q=>q.heads?.includes(h.id)||q.stems?.includes(s.id)))continue
		const [v,w]=[s.headPoint,s.freePoint].map(p=>p&&only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1])))
		if(!v||!w||v===w||w.masses.length!==1)continue
		const mass=g.masses[w.masses[0]]
		if(!mass.nodes.includes(w.id)||!mass.nodes.some(i=>i!==w.id&&at[i].length))continue
		const shaft=only(at[v.id].filter(e=>at[w.id].includes(e)&&e.lineIds.some(i=>s.lineIds.includes(i))))
		if(!shaft)continue
		const rows=r.staves.find(t=>t.id===s.staff).rows
		const peers=new Set(at[v.id].flatMap(e=>[e.a,e.b]).filter(i=>i!==v.id&&i!==w.id))
		for(const u of peers){
			const loop=at[v.id].filter(e=>at[u].includes(e))
			if(loop.length!==2)continue
			const row=only(rows.filter(t=>loop.some(e=>e.lineIds.some(i=>t.lineIds.includes(i)))))
			if(!row)continue
			const edges=[shaft,...loop]
			if(!edges.every(e=>e.points.length&&sampled(e).points.every(([x,y])=>im.v[Math.round(x)+im.width*Math.round(y)])))continue
			out.push({staff:s.staff,head:h.id,stem:s.id,mass:mass.id,row:rows.indexOf(row),edges:edges.map(e=>e.id)})
		}
	}
	// Repetition is evidence for an alternative only. It cannot identify a clef.
	const unique=out.filter(q=>!out.some(t=>t!==q&&(t.stem===q.stem||t.mass===q.mass||t.edges.some(i=>q.edges.includes(i)))))
	return unique.filter(q=>unique.some(t=>t.staff!==q.staff))
}
module.exports={candidates}
