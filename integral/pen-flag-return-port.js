'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[],on=(row,e)=>edges.get(e.id).some(k=>row.lineIds.includes(k))
	const strokes=r.unexplained.filter(u=>u.kind==='trăsătură')
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const point=([x,y])=>({x,y})
	for(const s of r.stems){
		const st=r.staves.find(t=>t.id===s.staff),h=r.heads.find(q=>q.id===only(s.heads))
		if(!st||h?.hollow!==false||only(h.stems)!==s.id||!s.freePoint||s.beams.length||s.beamCount)continue
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!tip||tip.masses.length)continue
		const flags=r.signals.filter(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id))
		if(flags.length&&!(flags.length===1&&flags[0].flags===1&&flags[0].stems.length===1))continue
		const shaft=only(arms(tip.id).filter(e=>on(s,e)))
		if(!shaft||tip.degree!==1+flags.length)continue
		const base=g.nodes[other(shaft,tip.id)]
		const inner=arms(tip.id).find(e=>e!==shaft)
		const end=inner&&g.nodes[other(inner,tip.id)]
		if(inner&&(end.degree!==1||!flags[0].items?.some(i=>i.kind==='trăsătură'&&strokes.some(t=>t.id===i.id&&t.edges.includes(inner.id)))))continue
		for(const row of st.rows.filter(t=>arms(base.id).some(e=>on(t,e)))){
			const side=p=>Math.sign(V(p)-row.a-row.b*U(p))
			if(!side(tip)||side(tip)===side(h))continue
			const stop=inner&&only(g.nodes.filter(n=>n.degree===1&&on(row,arms(n.id)[0])&&U(n)>U(end)&&
				!g.nodes.some(t=>t!==n&&U(t)>U(base)&&U(t)<=U(n)&&arms(t.id).some(e=>on(row,e)))))
			if(inner&&!stop)continue
			const anchor=inner?stop:base
			for(const link of arms(anchor.id).filter(e=>on(row,e))){
				const next=g.nodes[other(link,anchor.id)]
				if(next.degree!==3)continue
				const bridge=inner?null:only(arms(next.id).filter(e=>e!==link&&next.through.some(p=>p.includes(e.id)&&!p.includes(link.id))&&on(row,e)&&
					arms(next.id).some(t=>t!==e&&other(t,next.id)!==base.id&&g.nodes[other(t,next.id)].degree===1)))
				if(!inner&&!bridge)continue
				const joint=bridge?g.nodes[other(bridge,next.id)]:next
				if(joint.degree!==3||!joint.through.some(p=>p.includes((bridge||link).id)&&p.every(k=>on(row,g.edges[k]))))continue
				const arm=only(arms(joint.id).filter(e=>!on(row,e)))
				if(!arm||bridge&&!edges.get(arm.id).some(k=>edges.get(bridge.id).includes(k)))continue
				const bend=g.nodes[other(arm,joint.id)]
				if(bend.degree!==2||bend.masses.length)continue
				const back=only(arms(bend.id).filter(e=>e!==arm))
				const start=g.nodes[other(back,bend.id)]
				if(start.degree!==1||start.masses.length||side(start)!==side(tip)||side(bend)!==side(tip))continue
				if(!(U(start)<U(bend)&&U(tip)<U(joint)))continue
				if(inner&&!(U(start)<U(tip)&&U(tip)<U(end)&&U(end)<U(joint)&&side(end)===side(h)))continue
				if(!inner&&!(U(base)<U(start)&&U(start)<U(next)&&U(next)<U(joint)))continue
				const lo=Math.min(U(tip),U(start)),hi=Math.max(U(bend),U(joint))
				if(r.stems.some(q=>q!==s&&q.staff===s.staff&&q.freePoint&&lo<=U(point(q.freePoint))&&U(point(q.freePoint))<=hi)||
					r.barlines.some(b=>b.staves.includes(s.staff)&&lo<=b.U&&b.U<=hi))continue
				const items=strokes.filter(t=>t.edges.some(i=>i===arm.id||i===back.id))
				if(![arm,back].every(e=>items.some(t=>t.edges.includes(e.id)))||items.some(t=>used.has(t.id)||t.class||t.edges.some(i=>i!==arm.id&&i!==back.id)))continue
				const proof=[shaft,link,inner||bridge,arm,back]
				if(inner){
					if(!supported([shaft,inner],g.nodes,im)||!supported([link,arm,back],g.nodes,im))continue
				}else if(!supported(proof,g.nodes,im))continue
				out.push({stem:s.id,head:h.id,contact:inner?'nested':'return',edges:proof.map(e=>e.id),strokes:items.map(t=>t.id)})
			}
		}
	}
	return out.filter(p=>out.every(t=>p===t||p.stem!==t.stem&&!p.strokes.some(i=>t.strokes.includes(i))))
}
module.exports={candidates}
