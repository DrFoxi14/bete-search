'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
// Two branches leave a common junction and end on either side of the
// projection of a stem tip. No physical contact across paper is asserted.
function terminals({relations:r,res},im,refs){
	const out=[],g=res.graph,{at,edges}=primitives(res)
	const [dx,dy]=r.frame.d,U=p=>p.x*dx+p.y*dy
	for(const stem of r.stems){
		if(!refs.has(stem.id)||stem.beams.length!==1||!stem.freePoint)continue
		const base=r.beams.find(b=>b.id===stem.beams[0])
		if(!base||!base.stems.includes(stem.id)||base.stems.length<3)continue
		const peers=base.stems.filter(i=>i!==stem.id)
		const u=stem.freePoint[0]*dx+stem.freePoint[1]*dy
		const tips=peers.map(i=>r.stems.find(s=>s.id===i)?.freePoint)
		if(tips.some(p=>!p))continue
		const us=tips.map(([x,y])=>x*dx+y*dy)
		if(!us.every(v=>v<u)&&!us.every(v=>v>u))continue
		for(const alt of r.beams){
			if(alt.stems.length!==peers.length||!peers.every(i=>alt.stems.includes(i)))continue
			const carries=(e,b)=>edges.get(e.id).some(i=>b.lineIds?.includes(i))
			for(const a of g.edges){
				if(!carries(a,base)||carries(a,alt))continue
				for(const root of [a.a,a.b]){
					const l=a.a+a.b-root
					if(at.get(l).length!==1)continue
					for(const b of at.get(root)){
						if(!carries(b,alt)||carries(b,base))continue
						const h=b.a+b.b-root
						if(at.get(h).length!==1||!(Math.min(U(g.nodes[l]),U(g.nodes[h]))<=u&&u<=Math.max(U(g.nodes[l]),U(g.nodes[h]))))continue
						if(!supported([a,b],g.nodes,im))continue
						out.push({stem:stem.id,base:base.id,extra:alt.id,root,edges:[a.id,b.id]})
					}
				}
			}
		}
	}
	return out
}
module.exports={terminals}
