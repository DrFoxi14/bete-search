'use strict'
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a===v?e.b:e.a
function candidates({relations:r,res},im){
	const conflicts=r.signals.filter(t=>t.source==='pen-boundary-beam')
	if(!conflicts.length)return []
	const g=res.graph,at=g.nodes.map(()=>[]),out=[]
	for(const e of g.edges){
		at[e.a].push(e)
		at[e.b].push(e)
	}
	const ink=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	for(const {proof:q} of conflicts){
		const stem=only(q.stems.filter(id=>!q.exclusive.includes(id)))
		const s=r.stems.find(s=>s.id===stem),beam=r.beams.find(b=>b.id===q.beam)
		if(!s||!beam||!s.beams.includes(q.beam)||!q.exclusive.length)continue
		const parent=r.beams.find(b=>b.id===only(s.beams.filter(id=>id!==q.beam)))
		if(!parent||!parent.stems.includes(stem)||!parent.stems.some(id=>id!==stem))continue
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint?.[0]&&n.y===s.freePoint?.[1]))
		if(!tip)continue
		const end=only(at[tip.id])
		const shaft=e=>e.lineIds.some(id=>s.lineIds.includes(id))
		const main=e=>e.lineIds.some(id=>parent.lineIds.includes(id))
		if(!end||!shaft(end)||!main(end))continue
		const corner=other(end,tip.id)
		// Traverse a closed cell by incidence. The spur continues through
		// the fork to the shaft, independently of the boundary carrier.
		for(const side of at[corner].filter(e=>e!==end&&shaft(e)&&!main(e))){
			const root=other(side,corner)
			for(const base of at[corner].filter(e=>e!==end&&main(e))){
				const bridge=other(base,corner)
				for(const join of at[bridge].filter(e=>e!==base&&main(e))){
					const fork=other(join,bridge)
					if(new Set([tip.id,corner,root,bridge,fork]).size!==5)continue
					const arm=only(at[fork].filter(e=>other(e,fork)===root))
					if(!arm)continue
					for(const tail of at[fork].filter(e=>at[other(e,fork)].length===1)){
						if(!g.nodes[fork].through.some(pair=>pair.includes(arm.id)&&pair.includes(tail.id)))continue
						const line=only(tail.lineIds.filter(i=>arm.lineIds.includes(i)&&beam.lineIds.includes(i)&&i!==q.line&&!parent.lineIds.includes(i)&&!s.lineIds.includes(i)))
						const primitive=res.lines.find(l=>l.id===line)
						if(!primitive?.points.length||!primitive.points.every(ink))continue
						const route=[end,side,base,join,arm,tail]
						if(!route.every(e=>e.points.length&&e.points.every(ink)))continue
						out.push({beam:q.beam,bar:q.bar,stem,parent:parent.id,line,exclusive:q.exclusive,edges:route.map(e=>e.id),fork,root,leaf:other(tail,fork)})
					}
				}
			}
		}
	}
	return out.filter(q=>!out.some(t=>t!==q&&(t.beam===q.beam||t.line===q.line||q.edges.some(i=>t.edges.includes(i)))))
}
module.exports={candidates}
