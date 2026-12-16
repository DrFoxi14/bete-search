'use strict'
const {primitives}=require('./pen-motifs')
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).map(i=>i.kind+i.id)))
	const strokes=r.unexplained.filter(u=>u.kind==='trăsătură')
	const taken=new Set([...r.beams,...r.barlines,...r.stems].flatMap(t=>t.lineIds))
	for(const s of r.stems){
		const h=r.heads.find(q=>q.id===only(s.heads)),staff=r.staves.find(t=>t.id===s.staff)
		if(!h||h.hollow||only(h.stems)!==s.id||!staff||!s.freePoint||s.beams.length||s.beamCount)continue
		if(r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))continue
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!tip||tip.degree!==3||tip.masses.length>1)continue
		const cross=only(tip.through)
		if(!cross)continue
		const shaft=only(at.get(tip.id).filter(e=>!cross.includes(e.id)))
		if(!shaft||!edges.get(shaft.id).some(k=>s.lineIds.includes(k)))continue
		const on=(row,e)=>edges.get(e.id).some(k=>row.lineIds.includes(k))
		const row=only(staff.rows.filter(t=>cross.every(k=>on(t,g.edges[k]))))
		if(!row)continue
		const m=g.masses[only(tip.masses)]
		const roots=m?m.nodes.filter(j=>j!==tip.id):[tip.id]
		for(const root of roots)for(const link of at.get(root)||[]){
			if(!on(row,link)||link===shaft||m&&m.nodes.includes(other(link,root)))continue
			const fork=other(link,root),n=g.nodes[fork]
			if(n.degree!==3||n.masses.length)continue
			const pair=only(n.through)
			if(!pair?.includes(link.id))continue
			const along=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
			const start=along(s.freePoint),end=along([n.x,n.y])
			if(r.stems.some(q=>q!==s&&q.staff===s.staff&&q.freePoint&&
				(along(q.freePoint)-start)*(along(q.freePoint)-end)<=0))continue
			const arm=only(at.get(fork).filter(e=>e!==link&&!on(row,e)&&!edges.get(e.id).some(k=>taken.has(k))&&
				(pair.includes(e.id)?at.get(fork).some(q=>!pair.includes(q.id)&&on(row,q)):
					pair.some(i=>edges.get(i).some(k=>edges.get(e.id).includes(k))))))
			if(!arm)continue
			const rest=only(at.get(fork).filter(e=>e!==link&&e!==arm))
			if(!rest||!(on(row,rest)||pair.includes(rest.id)))continue
			if(!m&&!edges.get(link.id).some(k=>!row.lineIds.includes(k)&&edges.get(rest.id).includes(k)))continue
			const path=[arm]
			let j=other(arm,fork)
			while(g.nodes[j].degree===2&&!g.nodes[j].masses.length){
				const next=only(at.get(j).filter(e=>!path.includes(e)))
				if(!next||on(row,next)||edges.get(next.id).some(k=>taken.has(k)))break
				path.push(next)
				j=other(next,j)
			}
			if(g.nodes[j].degree!==1||g.nodes[j].masses.length)continue
			const ids=path.map(e=>e.id)
			if(m)ids.push(link.id)
			const items=strokes.filter(u=>u.edges.some(k=>ids.includes(k)))
			if(!ids.every(k=>items.filter(t=>t.edges.includes(k)).length===1)||
				items.some(u=>used.has(u.kind+u.id)||u.edges.some(k=>!ids.includes(k))))continue
			const proof=[shaft,link,...path]
			const patches=m?[{a:tip.id,b:root,points:pixels(m)}]:[]
			if(!continuous([...proof.map(sampled),...patches],g.nodes,im))continue
			out.push({stem:s.id,head:h.id,strokes:items.map(u=>u.id),edges:proof.map(e=>e.id),masses:m?[m.id]:[]})
		}
	}
	return out.filter(p=>out.every(t=>t===p||t.stem!==p.stem&&!t.strokes.some(k=>p.strokes.includes(k))))
}
function apply({relations:r},p){
	const h=r.heads.find(t=>t.id===p.head)
	r.signals.push({kind:'steag-ambiguu',source:'pen-flag-shared-row',flags:1,heads:[p.head],stems:[p.stem],proof:p,
		items:p.strokes.map(id=>({kind:'trăsătură',id})),readings:['fără steag','1 steag'],hypothesis:true,priorDuration:h.duration})
	h.duration=null
}
module.exports={candidates,apply}
