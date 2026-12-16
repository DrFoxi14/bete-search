'use strict'
const {primitives}=require('./pen-motifs')
const {sampled,supported}=require('./anchor-cycle')
const project=d=>p=>d[0]*p[0]+d[1]*p[1]
const xy=n=>[n.x,n.y]
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res)
	const U=project(r.frame.d),V=project(r.frame.n)
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds)))
	const claimed=new Set([...rows,...r.beams.flatMap(b=>b.lineIds),...r.stems.flatMap(s=>s.lineIds)])
	const free=e=>edges.get(e.id).length&&edges.get(e.id).every(k=>!claimed.has(k))
	const flags=r.signals.filter(t=>t.kind==='steag-ambiguu')
	const facing=s=>Math.sign(V(s.freePoint)-V(s.headPoint))
	const pixel=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	const terminals=new Map(),options=[]
	for(const s of r.stems){
		if(!s.freePoint||!s.headPoint||!s.heads.length||s.beams.length||s.beamCount)continue
		if(s.alternatives?.some(t=>t.source!=='steag')||r.openBeamContacts?.some(t=>t.contacts.some(q=>q.stem===s.id)))continue
		const v=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!v)continue
		const shaft=only((at.get(v.id)||[]).filter(e=>edges.get(e.id).some(k=>s.lineIds.includes(k))))
		if(shaft&&supported([shaft],g.nodes,im))terminals.set(s.id,{v:v.id,shaft:shaft.id})
	}
	for(const f of flags){
		const anchor=only(f.stems),tip=terminals.get(anchor)
		if(!tip||flags.some(t=>t!==f&&t.stems.includes(anchor)))continue
		const s=r.stems.find(t=>t.id===anchor),dir=facing(s)
		const ids=new Set((f.items||[]).flatMap(t=>r.unexplained.find(q=>q.kind===t.kind&&q.id===t.id)?.edges||[]))
		for(const first of at.get(tip.v)){
			if(!ids.has(first.id)||!free(first))continue
			let e=first,v=tip.v
			const seen=new Set([v]),path=[],points=[]
			while(e&&ids.has(e.id)&&free(e)){
				const w=e.a+e.b-v
				if(seen.has(w)||g.nodes[w].masses.length)break
				seen.add(w)
				path.push(e)
				points.push(...(e.a===v?e.points:[...e.points].reverse()))
				v=w
				const rest=at.get(v).filter(t=>t!==e)
				const pair=only(g.nodes[v].through.filter(t=>t.includes(e.id)))
				e=pair?rest.find(t=>pair.includes(t.id)):only(rest)
			}
			if(v===tip.v||g.nodes[v].degree!==1||!supported(path,g.nodes,im))continue
			const a=U(s.freePoint),end=U(xy(g.nodes[v])),side=Math.sign(end-a)
			const inside=u=>(u-a)*side>0&&(end-u)*side>0
			if(!dir||r.barlines.some(t=>t.staves.includes(s.staff)&&inside(t.U)))continue
			const between=r.stems.filter(t=>t.staff===s.staff&&t.freePoint&&inside(U(t.freePoint)))
			if(!between.length||between.some(t=>!terminals.has(t.id)||facing(t)!==dir||flags.some(q=>q.stems.includes(t.id))))continue
			const contacts=[]
			for(const t of between){
				const u=U(t.freePoint),hits=[]
				for(let i=1;i<points.length;i++){
					const l=points[i-1],h=points[i]
					if((U(l)<=u)===(U(h)<=u))continue
					const ratio=(u-U(l))/(U(h)-U(l))
					hits.push(l.map((x,j)=>x+(h[j]-x)*ratio))
				}
				if(hits.length!==1||dir*(V(hits[0])-V(t.freePoint))<=0)continue
				const paper=sampled({points:[t.freePoint,hits[0]]}).points.filter(pt=>!pixel(pt))
				if(!pixel(t.freePoint)||!pixel(hits[0])||!paper.length)continue
				contacts.push({stem:t.id,...terminals.get(t.id),point:hits[0],paper})
			}
			if(contacts.length!==between.length)continue
			contacts.sort((l,h)=>side*(U(l.point)-U(h.point)))
			options.push({anchor,tip,leaf:v,edges:path.map(t=>t.id),contacts,stems:[anchor,...contacts.map(t=>t.stem)]})
		}
	}
	return options.filter(p=>!options.some(q=>q!==p&&(p.stems.some(i=>q.stems.includes(i))||p.edges.some(i=>q.edges.includes(i)))))
}
module.exports={candidates}

// Only the anchor has a physical incidence. The open model can use
// this carrier jointly with the separated terminals.
function apply({res,relations:r},p){
	const g=res.graph,{edges}=primitives(res)
	const ids=[...new Set(p.edges.flatMap(k=>edges.get(k)))]
	const a=g.nodes[p.tip.v],b=g.nodes[p.leaf]
	const id=Math.max(-1,...r.beams.map(t=>t.id))+1
	const stem=r.stems.find(s=>s.id===p.anchor)
	const heads=r.heads.filter(h=>h.stems.some(i=>p.stems.includes(i)))
	const prior=structuredClone({stem,heads})
	const beam={id,lineId:ids[0],lineIds:ids,edges:p.edges,stems:[p.anchor],hypothesis:true,
		open:true,x1:a.x,y1:a.y,x2:b.x,y2:b.y}
	r.beams.push(beam)
	r.links.beamStem.push({stemId:stem.id,beamId:id,hypothesis:true,contact:'joint'})
	stem.beams=[id]
	stem.hypothesis=true
	for(const h of heads)h.duration=null
	r.signals.push({kind:'grindă-ambiguă',source:'pen-flag-run',beam:id,stems:p.stems,
		heads:heads.map(h=>h.id),hypothesis:true,prior})
	r.openFlagRuns??=[]
	r.openFlagRuns.push({...p,beam:id})
}
module.exports.apply=apply
