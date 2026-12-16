'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[],on=(row,e)=>edges.get(e.id).some(k=>row.lineIds.includes(k))
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const strokes=r.unexplained.filter(u=>u.kind==='trăsătură')
	const occupied=new Set([...r.beams,...r.barlines,...r.stems].flatMap(t=>t.lineIds))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const point=([x,y])=>({x,y})
	for(const s of r.stems){
		const st=r.staves.find(t=>t.id===s.staff),h=r.heads.find(q=>q.id===only(s.heads))
		if(!st||h?.hollow!==false||only(h.stems)!==s.id||!s.freePoint||s.beams.length||s.beamCount)continue
		if(r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))continue
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!tip||tip.degree!==1||!on(s,arms(tip.id)[0]))continue
		const mass=g.masses[only(tip.masses)]
		const adjacent=p=>U(tip)<U(p)&&!r.stems.some(q=>q!==s&&q.staff===s.staff&&q.freePoint&&
			U(tip)<=U(point(q.freePoint))&&U(point(q.freePoint))<=U(p))&&
			!r.barlines.some(b=>b.staves.includes(s.staff)&&U(tip)<=b.U&&b.U<=U(p))
		for(const fork of g.nodes){
			if(fork.degree!==3||!adjacent(fork))continue
			const pair=only(fork.through)
			if(!pair)continue
			const row=only(st.rows.filter(t=>pair.every(k=>on(t,g.edges[k]))))
			if(!row)continue
			const branch=only(arms(fork.id).filter(e=>!pair.includes(e.id)))
			if(!branch||on(row,branch))continue
			const root=other(branch,fork.id)
			const parallel=only(arms(fork.id).filter(e=>pair.includes(e.id)&&
				(mass?mass.nodes.includes(other(e,fork.id)):other(e,fork.id)===root)))
			if(!parallel)continue
			if(mass){
				if(!mass.nodes.includes(root)||!pixels(mass).every(([x,y])=>im.v[y*im.width+x]))continue
			}else if(g.nodes[root].degree!==3||!adjacent(g.nodes[root]))continue
			const link=mass?only(arms(fork.id).filter(e=>e!==branch&&e!==parallel)):only(arms(root).filter(e=>e!==branch&&e!==parallel))
			if(!link||!on(row,link))continue
			const joint=g.nodes[other(link,mass?fork.id:root)]
			if(joint.degree!==3||!adjacent(joint))continue
			const tail=only(arms(joint.id).filter(e=>!on(row,e)))
			if(!tail)continue
			const path=[tail]
			let j=other(tail,joint.id)
			while(g.nodes[j].degree===2&&!g.nodes[j].masses.length){
				const next=only(arms(j).filter(e=>!path.includes(e)))
				if(!next||on(row,next))break
				path.push(next)
				j=other(next,j)
			}
			const end=g.nodes[j],side=p=>Math.sign(V(p)-row.a-row.b*U(p))
			if(end.degree!==1||end.masses.length||!adjacent(end)||side(end)!==side(h)||side(tip)!==side(h))continue
			if(!mass&&!joint.through.some(p=>p.includes(link.id)&&p.includes(tail.id)))continue
			const ids=[branch,...path].map(e=>e.id)
			if(ids.some(i=>edges.get(i).some(k=>occupied.has(k))))continue
			const items=strokes.filter(t=>t.edges.some(i=>ids.includes(i)))
			if(!ids.every(i=>items.some(t=>t.edges.includes(i)))||items.some(t=>used.has(t.id)||t.edges.some(i=>!ids.includes(i)&&i!==link.id)))continue
			const proof=[arms(tip.id)[0],parallel,branch,link,...path]
			if(!supported(proof.slice(1),g.nodes,im)||!supported([proof[0]],g.nodes,im))continue
			out.push({stem:s.id,head:h.id,contact:mass?'mass':'open',edges:proof.map(e=>e.id),strokes:items.map(t=>t.id)})
		}
	}
	return out.filter(p=>out.every(t=>p===t||p.stem!==t.stem&&!p.strokes.some(i=>t.strokes.includes(i))))
}
module.exports={candidates}
