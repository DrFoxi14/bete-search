'use strict'
const {primitives}=require('./pen-motifs')
const only=a=>a.length===1?a[0]:undefined
function openings({res,relations:r}){
	const g=res.graph,{edges}=primitives(res)
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const span=points=>[Math.min(...points.map(U)),Math.max(...points.map(U))]
	const overlap=(a,b)=>a[0]<=b[1]&&b[0]<=a[1]
	const proposals=[]
	for(const system of r.systems){
		const clefs=r.symbols.filter(t=>system.staves.includes(t.staff)&&t.kind.startsWith('cheie-')&&t.edges?.length)
		if(new Set(clefs.map(t=>t.staff)).size<2)continue
		const ranges=clefs.map(c=>span(c.edges.flatMap(i=>g.edges[i].points)))
		const common=[Math.max(...ranges.map(a=>a[0])),Math.min(...ranges.map(a=>a[1]))]
		if(common[0]>common[1])continue
		const boundary=Math.max(...ranges.map(a=>a[1]))
		const columns=[],initial=[]
		for(const staff of system.staves){
			const hs=r.heads.filter(h=>h.staff===staff).sort((a,b)=>U([a.x,a.y])-U([b.x,b.y]))
			const bar=r.barlines.filter(b=>b.staves.includes(staff)&&b.U>boundary).sort((a,b)=>a.U-b.U)[0]
			for(const h of hs){
				const s=r.stems.find(s=>s.id===only(h.stems)),u=U([h.x,h.y])
				if(!s||s.staff!==staff||s.beams.length||s.beamCount||only(s.heads)!==h.id||!s.headPoint||!s.freePoint||!bar||u>=bar.U)break
				if(r.links.accidentalHead.some(t=>t.head===h.id||t.headId===h.id))break
				const m=only(g.masses.filter(m=>m.runs.some(([y,l,z])=>Math.round(h.y)===y&&l<=Math.round(h.x)&&Math.round(h.x)<=z)))
				if(!m)break
				const path=g.edges.filter(e=>edges.get(e.id).length&&edges.get(e.id).every(i=>s.lineIds.includes(i)))
				if(!path.length||!path.some(e=>m.nodes.includes(e.a)||m.nodes.includes(e.b)))break
				const range=span([...m.runs.flatMap(([y,l,z])=>[[l,y],[z,y]]),...path.flatMap(e=>e.points)])
				const mark={head:h.id,stem:s.id,mass:m.id,staff,edges:path.map(e=>e.id),range,side:Math.sign(h.v)}
				if(h===hs[0]&&u>=common[0]&&u<=common[1]&&!clefs.some(t=>t.staff===staff)){
					initial.push(mark)
					continue
				}
				if(range[0]<=boundary||!mark.side)break
				const prev=columns.find(t=>t.staff===staff)
				if(prev&&(!overlap(prev.range,range)||prev.side===mark.side))break
				columns.push(mark)
				if(prev)break
			}
		}
		const stacked=columns.filter(t=>columns.some(q=>q.staff===t.staff&&q.side===-t.side))
		if(!stacked.length)continue
		const members=columns.filter(t=>stacked.some(q=>overlap(q.range,t.range)))
		if(!members.some(t=>clefs.some(c=>c.staff===t.staff))||new Set(members.map(t=>t.staff)).size<2)continue
		if(!members.some(t=>members.every(q=>overlap(q.range,t.range))))continue
		proposals.push({clefs:clefs.map(t=>t.id),initial,members})
	}
	return proposals
}
function apply({relations:r},p){
	const marks=[...p.initial,...p.members]
	const heads=marks.map(t=>t.head),stems=marks.map(t=>t.stem)
	const affected=r.heads.filter(h=>heads.includes(h.id))
	const prior=structuredClone(affected)
	for(const h of affected)h.duration=null
	r.signals.push({kind:'antet-ambiguu',source:'pen-staff-opening',heads,stems,prior,proof:p,hypothesis:true,
		note:'Coloană comună a cheilor și semne suprapuse la început de sistem. Valorile cifrelor și cheile rămân deschise.'})
}
module.exports.openings=openings
module.exports.apply=apply
