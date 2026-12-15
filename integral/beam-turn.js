'use strict'
const {singlePath}=require('./chord-path')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
const unique=a=>[...new Set(a)]
function turns(ctx,im){
	const {g,r,rows,isolated,edges,free}=ctx,out=[]
	const byId=new Map(g.edges.map(e=>[e.id,e]))
	const incident=g.nodes.map(()=>[])
	for(const e of g.edges)for(const v of ends(e))incident[v].push(e)
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length&&
		!r.signals.some(a=>a.items?.some(u=>u.kind===t.kind&&u.id===t.id)))
	const arc=t=>t.edges.map(i=>byId.get(i))
	const lineOf=es=>{
		const ids=es[0].lineIds.filter(i=>free(i)&&es.every(e=>e.lineIds.includes(i)))
		if(ids.length===1)return ids[0]
	}
	const leaf=i=>incident[i].length===1&&!g.nodes[i].masses.length
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const between=(p,a,b)=>(U(p)-U(a))*(U(p)-U(b))<0
	const lane=(e,s)=>e.lineIds.some(i=>rows.get(i)?.startsWith(s.staff+'/'))
	for(const s of isolated){
		if(s.heads.length!==1||s.lineIds.length!==1||s.alternatives?.length)continue
		const h=r.heads.find(h=>h.id===s.heads[0])
		if(!h||h.stems.length!==1||r.signals.some(a=>a.heads?.includes(h.id)||a.stems?.includes(s.id)))continue
		if(r.links.accidentalHead.some(a=>a.headId===h.id))continue
		const sites=unique(edges.get(s.lineId).flatMap(ends))
		const first=sites.filter(v=>at(g.nodes[v],s.headPoint)),last=sites.filter(v=>at(g.nodes[v],s.freePoint))
		if(first.length!==1||last.length!==1)continue
		const a=first[0],b=last[0]
		const old=g.masses.filter(m=>m.nodes.includes(a)&&m.x===h.x&&m.y===h.y)
		const fresh=g.masses.filter(m=>m.nodes.includes(b))
		if(old.length!==1||fresh.length!==1||old[0]===fresh[0])continue
		const [m]=fresh
		if(!r.unexplained.some(t=>t.kind==='masă'&&t.id===m.id)||r.heads.some(t=>t.x===m.x&&t.y===m.y)||
			r.signals.some(t=>t.items?.some(u=>u.kind==='masă'&&u.id===m.id)))continue
		const path=singlePath(edges.get(s.lineId).filter(e=>!lane(e,s)).map(e=>({ends:ends(e),e})),a,b)
		if(!path||!supported(path.route.map(t=>t.e),g.nodes,im))continue
		const arms=strokes.filter(t=>t.edges.length===1&&t.touches.heads.includes(h.id)&&
			ends(arc(t)[0]).some(v=>old[0].nodes.includes(v))&&ends(arc(t)[0]).some(leaf))
		const hooks=strokes.filter(t=>t.edges.length===1&&t.touches.stems.includes(s.id)&&
			ends(arc(t)[0]).some(v=>path.vertices.slice(1,-1).includes(v))&&ends(arc(t)[0]).some(leaf))
		if(arms.length!==1||hooks.length!==1)continue
		const arm=arc(arms[0])[0],hook=arc(hooks[0])[0],beam=lineOf([arm]),short=lineOf([hook])
		if(beam===undefined||short===undefined||beam===short||!supported([arm],g.nodes,im)||!supported([hook],g.nodes,im))continue
		const end=ends(arm).find(leaf),stub=ends(hook).find(leaf)
		for(const t of strokes){
			const shaft=arc(t),line=lineOf(shaft)
			if(line===undefined||!shaft.some(e=>ends(e).some(leaf)))continue
			const rungs=path.vertices.flatMap(v=>incident[v].filter(e=>lane(e,s)&&e.lineIds.includes(line)&&e.lineIds.includes(s.lineId))
				.map(e=>({v,w:other(e,v),e})))
			if(rungs.length<2||new Set(rungs.map(t=>t.v)).size!==rungs.length)continue
			if(rungs.some(t=>!supported([t.e],g.nodes,im)))continue
			const start=unique(shaft.flatMap(ends)).filter(leaf)
			if(start.length!==1)continue
			const [tip]=start
			const head=unique(shaft.flatMap(ends)).filter(v=>v!==tip&&shaft.filter(e=>ends(e).includes(v)).length===1)
			if(head.length!==1)continue
			const [joint]=head,peer=singlePath(shaft.map(e=>({ends:ends(e),e})),tip,joint)
			if(!peer||peer.route.length!==shaft.length||!supported(shaft,g.nodes,im))continue
			const order=rungs.map(t=>peer.vertices.indexOf(t.w))
			if(order.some((i,k)=>i<=0||i>=(peer.vertices.length-1)||(k&&i<=order[k-1])))continue
			if(!between(g.nodes[stub],g.nodes[end],g.nodes[a])||!between(g.nodes[end],g.nodes[tip],g.nodes[a]))continue
			const hookAt=other(hook,stub)
			if(path.vertices.indexOf(hookAt)>=path.vertices.indexOf(rungs[0].v))continue
			const branches=incident[joint].filter(e=>!shaft.includes(e))
			if(branches.length!==1)continue
			const [branch]=branches,lobe=lineOf([branch]),stop=other(branch,joint)
			if(lobe===undefined||!shaft.some(e=>ends(e).includes(joint)&&e.lineIds.includes(lobe)))continue
			if(incident[stop].filter(e=>lane(e,s)&&e.lineIds.includes(lobe)).length!==2||!supported([...shaft,branch],g.nodes,im))continue
			if(!strokes.some(t=>t.edges.length===1&&t.edges[0]===branch.id))continue
			const lines=[line,lobe,beam,short]
			if(unique(lines).length!==lines.length)continue
			out.push({stem:s.id,head:h.id,staff:s.staff,mass:m.id,old:old[0].id,a,b,tip,joint,stop,line,lobe,beam,short,lines,
				arm:arm.id,hook:hook.id,branch:branch.id,hookStroke:hooks[0].id,armStroke:arms[0].id,
				rungs:rungs.map(t=>t.e.id),shaft:peer.route.map(t=>t.e.id),anchor:path.route.map(t=>t.e.id)})
		}
	}
	return out.filter(c=>!out.some(d=>c!==d&&(c.stem===d.stem||c.mass===d.mass||c.lines.some(i=>d.lines.includes(i)))))
}
module.exports={turns}
