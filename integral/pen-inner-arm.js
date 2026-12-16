'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {separates}=require('./pen-flag-fork')
const only=a=>a.length===1?a[0]:undefined
const end=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const nodes=new Map()
	for(const n of g.nodes){
		const k=[n.x,n.y].join()
		nodes.set(k,nodes.has(k)?null:n)
	}
	const busy=new Set([...r.stems,...r.barlines,...r.symbols].flatMap(t=>t.lineIds||[]))
	for(const t of r.staves)for(const row of t.rows)for(const k of row.lineIds)busy.add(k)
	const U=n=>n.x*r.frame.d[0]+n.y*r.frame.d[1]
	for(const s of r.stems){
		const b=r.beams.find(t=>t.id===only(s.beams)),tip=nodes.get(s.freePoint?.join())
		if(!b||b.stems.length<2||!b.stems.includes(s.id)||b.multiplicity||!tip||s.beamCount!==1||!s.heads.length||
			s.alternatives.some(t=>t.beamCount!==1)||tip.masses.length)continue
		const shaft=only(at.get(tip.id).filter(e=>edges.get(e.id).some(k=>s.lineIds.includes(k))))
		if(!shaft)continue
		const joint=g.nodes[end(shaft,tip.id)]
		if(joint.degree!==3||joint.masses.length)continue
		const pair=only(joint.through.filter(t=>t.includes(shaft.id)))
		if(!pair||!pair.every(i=>edges.get(i).some(k=>s.lineIds.includes(k))))continue
		const arm=only(at.get(joint.id).filter(e=>!pair.includes(e.id)))
		if(!arm)continue
		const line=only(edges.get(arm.id))
		if(line===undefined||busy.has(line)||r.beams.some(t=>t!==b&&t.lineIds.includes(line)))continue
		const leaf=g.nodes[end(arm,joint.id)]
		if(leaf.masses.length||!b.stems.some(id=>{
			const other=r.stems.find(t=>t.id===id),v=nodes.get(other?.freePoint?.join())
			return id!==s.id&&v&&(U(leaf)-U(joint))*(U(leaf)-U(v))<0
		}))continue
		const rails=at.get(tip.id).filter(e=>e!==shaft&&edges.get(e.id).some(k=>b.lineIds.includes(k)&&k!==line&&!busy.has(k)))
		const proof=[...pair.map(i=>g.edges[i]),arm,...rails]
		let paper
		if(leaf.degree===1){
			// A terminal branch nested inside the span of a through beam.
			if(rails.length!==2||b.lineIds.includes(line))continue
			const [left,right]=rails.map(e=>g.nodes[end(e,tip.id)])
			if((U(left)-U(tip))*(U(right)-U(tip))>=0||
				(U(leaf)-U(left))*(U(leaf)-U(right))>=0)continue
		}else{
			// The secondary branch returns to the main beam without
			// crossing another shaft. Preserve that shared junction.
			const rail=only(rails)
			if(leaf.degree!==2||!rail||!b.lineIds.includes(line))continue
			const merge=end(rail,tip.id)
			const back=only(at.get(leaf.id).filter(e=>e!==arm&&end(e,leaf.id)===merge))
			if(!back||!g.nodes[merge].through.some(t=>t.includes(rail.id)&&t.includes(back.id)))continue
			if(!edges.get(rail.id).some(k=>b.lineIds.includes(k)&&edges.get(back.id).includes(k)))continue
			paper=separates([shaft,arm,rail,back],g,im)
			if(!paper)continue
			proof.push(back)
		}
		if(!supported(proof,g.nodes,im))continue
		out.push({stem:s.id,parent:b.id,line,arm:arm.id,tip:tip.id,joint:joint.id,leaf:leaf.id,
			edges:proof.map(e=>e.id),...(paper?{paper}:{})})
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.line===p.line))
}
function apply({res,relations:r},p){
	const s=r.stems.find(t=>t.id===p.stem),b=r.beams.find(t=>t.id===p.parent)
	const prior=structuredClone({stem:s,beam:b,heads:r.heads.filter(h=>s.heads.includes(h.id))})
	b.lineIds=b.lineIds.filter(k=>k!==p.line)
	if(b.lineId===p.line)b.lineId=b.lineIds[0]
	const id=Math.max(...r.beams.map(t=>t.id))+1
	const [a,z]=[p.joint,p.leaf].map(i=>res.graph.nodes[i])
	r.beams.push({id,lineId:p.line,lineIds:[p.line],edges:[p.arm],stems:[s.id],parent:b.id,
		x1:a.x,y1:a.y,x2:z.x,y2:z.y,hypothesis:true})
	r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:'branch'})
	s.beams.push(id)
	s.alternatives.push({source:'pen-inner-arm',beamCount:2})
	for(const h of r.heads)if(s.heads.includes(h.id))h.duration=null
	r.signals.push({kind:'grindă-ambiguă',source:'pen-inner-arm',stems:[s.id],heads:s.heads,proof:p,prior,hypothesis:true})
}
module.exports={candidates,apply}
