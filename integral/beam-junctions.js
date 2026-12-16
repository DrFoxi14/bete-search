'use strict'
const {singlePath}=require('./chord-path')
const {evidence}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)

// A single beam has two exterior junctions. At every other stem
// junction the beam must leave by both sides of the same path.
function junctions(ctx,im,groups){
	const {g,r,edges}=ctx,{valid,incident}=evidence(ctx,im)
	const carrier=t=>[...new Set(t.lineIds.flatMap(i=>edges.get(i)))]
	const out=[]
	for(const group of groups){
		const ids=group.members
		if(ids.length<2||!group.events.length)continue
		const bars=r.beams.filter(b=>b.stems.some(i=>ids.includes(i)))
		if(bars.length!==1)continue
		const [b]=bars,ss=ids.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s.freePoint||s.staff!==ss[0].staff))continue
		const heads=ss.flatMap(s=>s.heads)
		if(r.heads.some(h=>heads.includes(h.id)&&h.staff!==ss[0].staff))continue
		const signals=r.signals.filter(t=>t.stems?.some(i=>ids.includes(i))||t.heads?.some(i=>heads.includes(i)))
		if(signals.some(t=>t.kind!=='umplere-ambiguă'))continue
		const beam=carrier(b)
		if(!valid(beam))continue
		const sites=[]
		for(const s of ss){
			const shaft=carrier(s)
			if(!valid(shaft))break
			const tips=sorted(shaft.flatMap(ends)).filter(i=>{
				const n=g.nodes[i]
				return n.x===s.freePoint[0]&&n.y===s.freePoint[1]
			})
			if(tips.length!==1)break
			const [v]=tips,arms=incident[v]
			if(arms.length!==2&&arms.length!==3)break
			sites.push({stem:s.id,node:v,shaft,arms})
		}
		if(sites.length!==ss.length||sorted(sites.map(q=>q.node)).length!==ss.length)continue
		const tips=sites.filter(q=>q.arms.length===2)
		if(tips.length!==2)continue
		const path=singlePath(beam.map(e=>({ends:ends(e),e})),...tips.map(q=>q.node))
		if(!path||sites.some(q=>!path.vertices.includes(q.node)))continue
		const route=path.route.map(a=>a.e)
		if(!valid(route))continue
		const proof=[]
		for(const {stem,node,shaft,arms} of sites){
			const down=arms.filter(e=>!route.includes(e))
			if(down.length!==1||!shaft.includes(down[0]))break
			proof.push({stem,node,shaft:down[0].id,beam:sorted(arms.filter(e=>route.includes(e)).map(e=>e.id))})
		}
		if(proof.length===sites.length)out.push({beam:b.id,sites:proof,route:route.map(e=>e.id)})
	}
	return out
}
module.exports={junctions}
