'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {span}=require('./bridge-path')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{edges,at}=primitives(res),out=[]
	const site=p=>only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
	for(const signal of r.signals.filter(t=>t.kind==='cap-prin-gol')){
		const s=r.stems.find(q=>q.id===only(signal.stems))
		if(!s?.headPoint||!s.freePoint||s.heads.length!==1)continue
		const h=r.heads.find(q=>q.id===s.heads[0]),staff=r.staves.find(q=>q.id===s.staff)
		if(!h||!staff||h.staff!==s.staff||only(h.stems)!==s.id||only(signal.heads)!==h.id)continue
		const link=only(r.links.headStem.filter(t=>t.stemId===s.id||t.headId===h.id))
		if(link?.headId!==h.id||link.stemId!==s.id)continue
		if(r.links.accidentalHead.some(q=>q.head===h.id))continue
		const base=site(s.headPoint),tip=site(s.freePoint)
		if(!base||!tip||base===tip||at.get(base.id)?.length!==3)continue
		const pair=only(base.through)
		if(!pair||pair.length!==2||!pair.every(i=>at.get(base.id).includes(g.edges[i])))continue
		const rows=staff.rows.flatMap((row,i)=>row.lineIds.flatMap(k=>pair.every(e=>edges.get(e).includes(k))?[{i,k}]:[]))
		const row=only(rows)
		if(!row)continue
		const arm=only(at.get(base.id).filter(e=>!pair.includes(e.id)))
		if(!arm||edges.get(arm.id).includes(row.k))continue
		const trunk=only(s.lineIds.filter(k=>k!==row.k&&edges.get(arm.id).includes(k)&&pair.every(i=>edges.get(i).includes(k))))
		if(trunk===undefined)continue
		const rail=g.edges.filter(e=>!pair.includes(e.id)&&edges.get(e.id).some(k=>s.lineIds.includes(k)))
		const path=span(rail,[tip.id,base.id])
		if(!path)continue
		const shaft=path.route.map(t=>only(t.edges))
		if(!shaft.includes(arm)||shaft.includes(undefined))continue
		const proof=[...shaft,...pair.map(i=>g.edges[i])]
		if(!supported(proof,g.nodes,im))continue
		if(r.heads.some(q=>q!==h&&q.x===base.x&&q.y===base.y))continue
		const u=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
		if(r.barlines.some(b=>b.staves.includes(staff.id)&&Math.min(u(base),u(h))<=b.U&&b.U<=Math.max(u(base),u(h))))continue
		out.push({stem:s.id,head:h.id,staff:s.staff,site:base.id,row,trunk,pair,edges:proof.map(e=>e.id)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.site===q.site)))
}
function apply({res,relations:r},p){
	const i=r.heads.findIndex(q=>q.id===p.head),j=r.links.headStem.findIndex(q=>q.headId===p.head)
	const k=r.signals.findIndex(q=>q.kind==='cap-prin-gol'&&q.stems.includes(p.stem))
	const prior={head:r.heads[i],link:r.links.headStem[j],signal:r.signals[k]}
	const {x,y}=res.graph.nodes[p.site],source='pen-head-junction'
	r.heads[i]={id:p.head,staff:p.staff,stems:[p.stem],source,x,y,hypothesis:true,size:[0,0],
		pos:null,duration:null,alternatives:[{fill:'unresolved'}]}
	r.links.headStem[j]={headId:p.head,stemId:p.stem,source,hypothesis:true,contact:'shared-row'}
	r.signals[k]={kind:'ancoră-ambiguă',heads:[p.head],stems:[p.stem],source,hypothesis:true,proof:p,prior,
		readings:['contact pe rând','cap desprins']}
}
module.exports={candidates,apply}
