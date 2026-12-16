'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {separates}=require('./pen-flag-fork')
const end=(e,v)=>e.a+e.b-v
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const owns=(t,e)=>edges.get(e.id).some(i=>t.lineIds?.includes(i))
	for(const s of r.stems){
		if(!s.heads.length||!s.freePoint||!s.beams.length||s.beamCount!==s.beams.length+1||
			!s.alternatives?.some(a=>a.beamCount===s.beams.length))continue
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!tip||tip.masses.length)continue
		const shaft=only(at.get(tip.id)||[])
		if(!shaft||!owns(s,shaft))continue
		const j=end(shaft,tip.id)
		const pair=only(g.nodes[j].through.filter(a=>!a.includes(shaft.id)))
		if(!pair||!g.nodes[j].through.some(a=>a.includes(shaft.id)))continue
		const rails=pair.map(i=>g.edges[i])
		if(!r.staves.find(t=>t.id===s.staff)?.rows.some(row=>rails.every(e=>owns(row,e))))continue
		const group=r.stems.filter(t=>t!==s&&t.staff===s.staff&&s.beams.every(i=>t.beams.includes(i)&&
			r.beams.some(b=>b.id===i&&b.stems.includes(t.id)&&b.stems.includes(s.id))))
		for(const b of r.beams){
			if(b.stems.includes(s.id)||b.optionalRung!=null||b.parent!=null||b.multiplicity)continue
			const sides=rails.map(e=>{
				const v=end(e,j),links=[]
				for(const t of group.filter(q=>b.stems.includes(q.id)&&q.beams.includes(b.id))){
					for(const arm of at.get(v).filter(a=>a!==e&&owns(t,a))){
						const w=end(arm,v)
						if(w!==j)links.push({stem:t.id,v,w,arm})
					}
				}
				return links
			})
			for(const a of sides[0])for(const c of sides[1]){
				if(a.stem===c.stem||new Set([j,a.v,a.w,c.v,c.w]).size!==5)continue
				const edge=only(at.get(a.w).filter(e=>end(e,a.w)===c.w&&owns(b,e)))
				if(!edge)continue
				const path=[...rails,a.arm,c.arm,edge]
				if(!supported([...path,shaft],g.nodes,im))continue
				const paper=separates(path,g,im,tip)
				if(paper)out.push({stem:s.id,beam:b.id,neighbors:[a.stem,c.stem],paper,edges:[shaft,...path].map(e=>e.id)})
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(q.stem===p.stem||q.beam===p.beam)))
}
function apply({relations:r},p){
	const b=r.beams.find(t=>t.id===p.beam),s=r.stems.find(t=>t.id===p.stem)
	const prior=structuredClone({stem:s,beam:b})
	b.stems.push(s.id)
	b.optionalRung=s.id
	s.beams.push(b.id)
	r.links.beamStem.push({stemId:s.id,beamId:b.id,hypothesis:true,contact:'gap'})
	r.signals.push({kind:'grindă-ambiguă',source:'pen-beam-cell',stems:[s.id],proof:p,prior,hypothesis:true})
}
module.exports={candidates,apply}
