'use strict'
const {primitives}=require('./pen-motifs')
const {sampled,supported}=require('./anchor-cycle')
const project=d=>p=>d[0]*p[0]+d[1]*p[1]
const xy=n=>[n.x,n.y]
function gaps({res,relations:r},im){
	const g=res.graph,{edges}=primitives(res)
	const U=project(r.frame.d),V=project(r.frame.n)
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds)))
	const stems=new Map(r.stems.map(s=>[s.id,s])),options=[]
	const facing=s=>Math.sign(V(s.freePoint)-V(s.headPoint))
	const pixel=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	const terminals=new Map()
	for(const s of r.stems)if(s.freePoint&&s.headPoint){
		const nodes=g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1])
		if(nodes.length===1)terminals.set(s.id,nodes[0])
	}
	for(const b of r.beams){
		if(b.stems.length<2||b.lineIds.some(k=>rows.has(k)))continue
		const base=b.stems.map(i=>stems.get(i))
		if(!base.every(s=>s.heads.length&&terminals.has(s.id)&&s.staff===base[0].staff&&s.beams.length===1))continue
		const staff=base[0].staff,dir=facing(base[0])
		if(!dir||!base.every(s=>facing(s)===dir))continue
		for(const e of g.edges){
			if(!edges.get(e.id).some(k=>b.lineIds.includes(k)))continue
			const leaf=[e.a,e.b].find(k=>g.nodes[k].degree===1)
			if(leaf===undefined||g.nodes[leaf].masses.length)continue
			const root=e.a+e.b-leaf
			const anchor=base.find(s=>terminals.get(s.id).id===root)
			if(!anchor)continue
			const a=U(anchor.freePoint),z=U(xy(g.nodes[leaf])),side=Math.sign(z-a)
			if(!side||base.some(s=>side*(U(s.freePoint)-a)>0)||!supported([e],g.nodes,im))continue
			const inside=u=>(u-a)*side>0&&(z-u)*side>0
			if(r.barlines.some(t=>t.staves.includes(staff)&&inside(t.U)))continue
			const between=r.stems.filter(s=>s.staff===staff&&s.freePoint&&inside(U(s.freePoint)))
			if(!between.every(s=>s.heads.length&&terminals.has(s.id)&&facing(s)===dir&&!s.beams.length&&
				s.beamCount===0&&!s.alternatives?.length&&!r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id))))continue
			const contacts=[]
			for(const s of between){
				const u=U(s.freePoint),cross=[]
				for(let i=1;i<e.points.length;i++){
					const l=e.points[i-1],h=e.points[i]
					if((U(l)<=u)===(U(h)<=u))continue
					const t=(u-U(l))/(U(h)-U(l))
					cross.push(l.map((x,j)=>x+(h[j]-x)*t))
				}
				if(cross.length!==1||dir*(V(cross[0])-V(s.freePoint))<=0)continue
				const ray=sampled({points:[s.freePoint,cross[0]]}).points
				if(!pixel(ray[0])||!pixel(ray.at(-1)))continue
				const paper=ray.filter(q=>!pixel(q))
				if(!paper.length)continue
				contacts.push({stem:s.id,tip:terminals.get(s.id).id,point:cross[0],paper})
			}
			if(contacts.length&&contacts.length===between.length)options.push({beam:b.id,arm:e.id,anchor:anchor.id,leaf,contacts})
		}
	}
	return options.filter(p=>!options.some(q=>q!==p&&q.contacts.some(t=>p.contacts.some(s=>s.stem===t.stem))))
}
module.exports={gaps}
