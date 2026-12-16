'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	for(const t of r.signals.filter(t=>t.source==='pen-shared-axis')){
		const {proof:p,prior}=t,s=r.stems.find(q=>q.id===p.stem),neighbor=r.stems.find(q=>q.id===p.neighbor)
		if(!s||!neighbor?.freePoint||s.beams.length!==2)continue
		const from=prior.stems.find(q=>q.id===s.id).headPoint
		const m=g.masses.find(q=>q.x===prior.heads.find(h=>h.id===p.head).x&&q.y===prior.heads.find(h=>h.id===p.head).y)
		if(!m||m.through.length!==1)continue
		const root=m.nodes.find(v=>xy(g.nodes[v]).join()===from.join())
		if(root===undefined||!at.get(root).some(e=>m.through[0].includes(e.id)))continue
		const rows=r.staves.find(q=>q.id===s.staff).rows.flatMap(q=>q.lineIds)
		if(!m.through[0].every(id=>edges.get(id).some(i=>rows.includes(i))))continue
		const options=[]
		for(const v of m.nodes)for(const e of at.get(v)||[]){
			const tip=e.a+e.b-v,z=g.nodes[tip]
			if(m.nodes.includes(tip)||z.masses.length||at.get(tip).length!==1||m.through[0].includes(e.id)||p.edges.includes(e.id))continue
			if(edges.get(e.id).some(i=>rows.includes(i)||s.lineIds.includes(i))||r.symbols.some(q=>q.edges?.includes(e.id)))continue
			const u=U(xy(z))
			if((u-U(from))*(u-U(neighbor.freePoint))>=0)continue
			if(!supported([e],g.nodes,im)||!supported([{a:root,b:tip,points:[from,xy(z)]}],g.nodes,im))continue
			options.push({stem:s.id,head:p.head,mass:m.id,root,tip,edge:e.id})
		}
		if(options.length===1)out.push(options[0])
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.tip===p.tip))
}
function apply({res,relations:r},p){
	const s=r.stems.find(t=>t.id===p.stem),id=1+Math.max(...r.beams.map(t=>t.id))
	const prior=structuredClone(s),a=res.graph.nodes[p.root],b=res.graph.nodes[p.tip]
	r.beams.push({id,lineId:null,lineIds:[],x1:a.x,y1:a.y,x2:b.x,y2:b.y,stems:[s.id],hypothesis:true,open:true})
	r.links.beamStem.push({beamId:id,stemId:s.id,contact:'mass',hypothesis:true})
	s.alternatives.push({source:'punte-deschisă',beamCount:s.beamCount})
	s.beamCount++
	s.beams.push(id)
	r.signals.push({kind:'grindă-ambiguă',source:'pen-axis-hook',heads:[p.head],stems:[s.id],proof:p,prior,hypothesis:true})
}
module.exports={candidates,apply}
