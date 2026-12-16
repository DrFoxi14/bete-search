'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
const xy=n=>[n.x,n.y]
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds)))
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	const node=p=>only(g.nodes.filter(t=>xy(t).join()===p.join()))
	const valid=es=>es.length&&es.every(e=>!reserved.has(e.id))&&supported(es,g.nodes,im)
	function path(a,b,line){
		const seen=new Map([[a,[]]])
		for(const [v,trail] of seen){
			if(v===b)return trail
			for(const e of at.get(v)||[]){
				const w=other(e,v)
				if(!seen.has(w)&&edges.get(e.id).includes(line))seen.set(w,[...trail,e])
			}
		}
		return []
	}
	for(const h of r.heads.filter(t=>t.stems.length===2)){
		const pair=r.stems.filter(t=>h.stems.includes(t.id))
		if(pair.length!==2||!pair.every(s=>s.staff===h.staff&&s.headPoint&&s.freePoint&&only(s.heads)===h.id))continue
		const base=only(pair.filter(t=>t.beams.length===1)),extra=only(pair.filter(t=>!t.beams.length))
		if(!base||!extra||base.headPoint.join()!==extra.headPoint.join())continue
		const axis=only(base.lineIds.filter(i=>extra.lineIds.includes(i)))
		if(axis===undefined||rows.has(axis)||r.links.accidentalHead.some(t=>t.headId===h.id))continue
		const m=only(g.masses.filter(q=>q.x===h.x&&q.y===h.y)),root=node(base.headPoint),tip=node(extra.freePoint),end=node(base.freePoint)
		if(!m||!root||!tip||!end||!m.nodes.includes(root.id)||tip.masses.length||r.symbols.some(t=>t.masses?.includes(m.id)||t.heads?.includes(h.id)))continue
		const joint=g.masses.find(q=>q.id===only(end.masses))
		if(!joint||m===joint||![m,joint].every(q=>q.runs.length&&pixels(q).every(([x,y])=>im.v[y*im.width+x])))continue
		const shaft=path(tip.id,end.id,axis)
		if(!valid(shaft)||!shaft.some(e=>[e.a,e.b].includes(root.id)))continue
		const related=r.signals.filter(t=>t.heads?.includes(h.id)||t.stems?.some(i=>h.stems.includes(i)))
		const flag=only(related.filter(t=>t.kind==='steag-ambiguu'&&only(t.stems)===extra.id))
		const bridge=only(related.filter(t=>t.kind==='punte-deschisă'&&t.stems.includes(base.id)&&t.near?.includes(extra.id)))
		if(!flag||!bridge||related.some(t=>t!==flag&&t!==bridge&&t.kind!=='sens-din-mărime'))continue
		const arm=flag.items.flatMap(i=>r.unexplained.find(q=>q.kind===i.kind&&q.id===i.id)?.edges||[]).map(id=>g.edges.find(e=>e.id===id))
		if(!valid(arm)||!arm.some(e=>[e.a,e.b].includes(tip.id)))continue
		const b=r.beams.find(t=>t.id===base.beams[0])
		if(!b||b.stems.length!==2||b.lineIds.length||!b.stems.includes(base.id))continue
		const partner=only(r.stems.filter(t=>bridge.stems.includes(t.id)&&!b.stems.includes(t.id)&&t.staff===h.staff&&t.freePoint&&!t.beams.length&&t.heads.length))
		const neighbor=r.stems.find(t=>t.id===only(b.stems.filter(i=>i!==base.id)))
		if(!partner||!neighbor?.freePoint||!only(r.beamGroups.filter(q=>q.length===b.stems.length&&q.every(i=>b.stems.includes(i)))))continue
		if((U(partner.freePoint)-U(base.freePoint))*(U(neighbor.freePoint)-U(base.freePoint))>=0)continue
		const anchor=node(partner.freePoint)
		if(!anchor)continue
		const secondary=only(joint.through.flatMap(ids=>edges.get(ids[0]).filter(i=>!rows.has(i)&&ids.every(id=>edges.get(id).includes(i))&&at.get(anchor.id).some(e=>edges.get(e.id).includes(i)))))
		if(secondary===undefined||r.beams.some(q=>q.lineIds.includes(secondary)))continue
		const lower=only(joint.nodes.map(i=>path(anchor.id,i,secondary)).filter(valid))
		if(!lower)continue
		const primary=only([...new Set(at.get(end.id).flatMap(e=>edges.get(e.id)))].filter(i=>i!==axis&&i!==secondary&&!rows.has(i)&&g.edges.some(e=>edges.get(e.id).includes(i)&&
			[e.a,e.b].some(v=>at.get(v).some(k=>edges.get(k.id).some(l=>partner.lineIds.includes(l)))))))
		if(primary===undefined)continue
		const cross=only(g.nodes.filter(v=>at.get(v.id)?.some(e=>edges.get(e.id).includes(primary)&&!edges.get(e.id).some(i=>partner.lineIds.includes(i)))&&at.get(v.id).some(e=>!edges.get(e.id).includes(primary)&&edges.get(e.id).some(i=>partner.lineIds.includes(i)))))
		if(!cross)continue
		const upper=path(cross.id,end.id,primary),join=only(partner.lineIds.map(i=>path(cross.id,anchor.id,i)).filter(valid))
		if(!valid(upper)||!join)continue
		out.push({head:h.id,stem:base.id,extra:extra.id,partner:partner.id,neighbor:neighbor.id,beam:b.id,primary,secondary,
			tip:tip.id,end:end.id,anchor:anchor.id,x:tip.x,y:tip.y,edges:[...shaft,...arm,...upper,...join,...lower].map(e=>e.id)})
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.secondary===q.secondary||p.beam===q.beam)))
}
function apply({relations:r,res},p){
	const s=r.stems.find(t=>t.id===p.stem),extra=r.stems.find(t=>t.id===p.extra),partner=r.stems.find(t=>t.id===p.partner)
	const b=r.beams.find(t=>t.id===p.beam),h=r.heads.find(t=>t.id===p.head)
	const heads=r.heads.filter(t=>partner.heads.includes(t.id)||t===h)
	const group=r.beamGroups.find(t=>t.length===b.stems.length&&t.every(i=>b.stems.includes(i)))
	const signals=r.signals.filter(t=>t.heads?.includes(h.id)||t.stems?.some(i=>h.stems.includes(i)))
	const links=r.links.headStem.filter(t=>t.headId===h.id)
	const strokes=r.unexplained.filter(t=>t.touches?.stems?.some(i=>h.stems.includes(i)))
	const prior=structuredClone({stems:[s,extra,partner],heads,links,signals,beam:b,group,strokes})
	for(const t of strokes){
		t.touches.stems=[...new Set(t.touches.stems.map(i=>i===extra.id?s.id:i))]
		for(const c of t.stemContacts||[]){
			if(c.stem===extra.id){
				c.stem=s.id
				c.at=c.at==='liber'?'cap':'corp'
			}else if(c.stem===s.id&&c.at==='cap')c.at='corp'
		}
		if(t.stemContacts)t.stemContacts=t.stemContacts.filter((c,i,a)=>a.findIndex(q=>q.stem===c.stem&&q.at===c.at)===i)
	}
	r.signals=r.signals.filter(t=>!signals.includes(t))
	r.stems=r.stems.filter(t=>t!==extra)
	r.heads[r.heads.indexOf(h)]={id:h.id,x:p.x,y:p.y,staff:s.staff,stems:[s.id],
		size:[0,0],hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]}
	r.links.headStem=r.links.headStem.filter(t=>!links.includes(t))
	r.links.headStem.push({stemId:s.id,headId:h.id,hypothesis:true,contact:'branch'})
	s.headPoint=[p.x,p.y]
	s.x1=p.x
	s.y1=p.y
	;[s.x2,s.y2]=s.freePoint
	for(const k of ['dir','u','vTop','vBottom','length','inkPath'])delete s[k]
	const id=1+Math.max(...r.beams.map(t=>t.id))
	b.stems=b.stems[0]===s.id?[partner.id,...b.stems]:[...b.stems,partner.id]
	b.hypothesis=true
	b.lineId=p.primary
	b.lineIds=[p.primary]
	;[b.x1,b.y1]=r.stems.find(t=>t.id===b.stems[0]).freePoint
	;[b.x2,b.y2]=r.stems.find(t=>t.id===b.stems.at(-1)).freePoint
	r.beamGroups[r.beamGroups.indexOf(group)]=[...b.stems]
	const a=res.graph.nodes[p.anchor],z=res.graph.nodes[p.end]
	r.beams.push({id,lineId:p.secondary,lineIds:[p.secondary],x1:a.x,y1:a.y,x2:z.x,y2:z.y,stems:[partner.id,s.id],hypothesis:true,open:true})
	r.links.beamStem.push({beamId:b.id,stemId:partner.id,contact:'joint',hypothesis:true})
	for(const t of [partner,s]){
		t.hypothesis=true
		t.beams=[b.id,id]
		t.beamCount=2
		t.alternatives=[{source:'punte-deschisă',beamCount:0},{source:'punte-deschisă',beamCount:1}]
		r.links.beamStem.push({beamId:id,stemId:t.id,contact:t===s?'mass':'joint',hypothesis:true})
	}
	for(const q of heads)if(q!==h)q.duration=null
	r.signals.push({kind:'ancoră-ambiguă',source:'pen-shared-axis',stems:[s.id,partner.id],heads:heads.map(t=>t.id),proof:p,prior,hypothesis:true})
}
module.exports={candidates,apply}
