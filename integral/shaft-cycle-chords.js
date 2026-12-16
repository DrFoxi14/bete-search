'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const sorted=a=>a.sort((a,b)=>a-b)
const path=(es,a,b)=>singlePath(es.map(e=>({ends:ends(e),e})),a,b)
const key=p=>p.map(Math.round).join()
const adjacent=([x,y],[a,b])=>Math.abs(x-a)<=1&&Math.abs(y-b)<=1

// A connected pixel set alone can conceal a jump in the ordered walk.
// Check every original step and both junctions without interpolating
// extra points between pixels that are already neighbours.
function walk(e,g,im){
	const pts=e.points.map(p=>p.map(Math.round))
	if(!pts.length||!continuous([e],g.nodes,im))return false
	if(!ends(e).every(v=>continuous([{a:v,b:v,points:[]}],g.nodes,im)))return false
	if(!pts.every((p,i)=>!i||adjacent(p,pts[i-1])))return false
	const touches=(v,p)=>g.nodes[v].pixels.some(q=>adjacent(p,q))
	return [ends(e),[e.b,e.a]].some(([u,v])=>touches(u,pts[0])&&touches(v,pts.at(-1)))
}

function circuit(body,root,g,im){
	if(!body.every(e=>walk(e,g,im)))return
	const ring=body.filter(e=>e.a===e.b||body.some(q=>q!==e&&ends(q).includes(e.a)&&ends(q).includes(e.b)))
	if(!ring.length)return
	const sites=unique(ring.flatMap(ends))
	if(ring.length!==sites.length||sites.length>2)return
	const junction=new Set(sites.flatMap(v=>g.nodes[v].pixels.map(key)))
	for(const e of ring){
		const claimed=new Set(ring.filter(q=>q!==e).flatMap(q=>q.points.map(key)))
		if(!e.points.some(p=>!junction.has(key(p))&&!claimed.has(key(p))))return
	}
	const rest=body.filter(e=>!ring.includes(e))
	if(sites.includes(root)){
		if(rest.some(e=>!ends(e).includes(root)))return
	}else{
		const joins=sites.filter(v=>path(rest,root,v)?.route.length===rest.length)
		if(joins.length!==1)return
	}
	return sorted(ring.map(e=>e.id))
}

function hooks(ctx,im){
	const {g,r,edges,free,rows}=ctx
	const {ink,incident,valid,strokes}=evidence(ctx,im)
	const onRow=e=>e.lineIds.some(i=>rows.has(i))
	const out=[]
	for(const b of r.barlines){
		if(b.staves.length!==1||b.hypothesis)continue
		const [staff]=b.staves
		const es=unique(b.lineIds.flatMap(i=>edges.get(i))),sites=unique(es.flatMap(ends))
		const pins=[[b.x1,b.y1],[b.x2,b.y2]].map(([x,y])=>sites.filter(v=>g.nodes[v].x===x&&g.nodes[v].y===y))
		if(pins.some(a=>a.length!==1))continue
		const shaft=path(es,...pins.flat())
		if(!shaft)continue
		const route=shaft.route.map(a=>a.e),vs=shaft.vertices
		if(!valid(route)||r.signals.some(t=>t.between?.includes(b.id)))continue
		if(r.columns.some(t=>t.between?.includes(b.id)||t.measures?.some(m=>m.bars.includes(b.id))))continue
		const options=unique(vs.flatMap(v=>incident[v].flatMap(e=>e.lineIds.filter(i=>free(i)&&ink(i).includes(e)))))
		const cycles=[],arms=[]
		function record(line,root,body){
			const ids=sorted(body.map(e=>e.id))
			const uses=strokes.filter(t=>t.edges.some(i=>ids.includes(i)))
			if(!uses.length||uses.some(t=>t.assignedStem!=null||t.touches?.heads?.length))return
			return {line,root,edges:ids,records:sorted(uses.map(t=>t.id))}
		}
		for(const i of options){
			const body=edges.get(i).filter(e=>!route.includes(e)&&!onRow(e))
			const nodes=unique(body.flatMap(ends)),roots=nodes.filter(v=>vs.includes(v))
			if(roots.length!==1||!body.some(e=>ink(i).includes(e)))continue
			const [root]=roots,arm=record(i,root,body)
			if(!arm)continue
			const ring=circuit(body,root,g,im)
			if(ring){
				cycles.push({...arm,ring})
				continue
			}
			const tips=nodes.filter(v=>incident[v].length===1&&!vs.includes(v))
			if(tips.length===1&&path(body,root,tips[0])?.route.length===body.length&&valid(body))
				arms.push({...arm,tip:tips[0]})
		}
		if(cycles.length!==1||arms.length!==1||cycles[0].root===arms[0].root)continue
		const heads=[...cycles,...arms]
		// If the shaft continues through a single bridge to a terminal
		// fork, retain the separate fork as another possible chord member.
		const extra=[]
		for(const root of pins.flat()){
			if(incident[root].length!==2||heads.some(t=>t.root===root))continue
			const relay=incident[root].find(e=>!route.includes(e))
			if(!relay||onRow(relay)||!valid([relay]))continue
			const links=relay.lineIds.filter(i=>free(i)&&ink(i).includes(relay)&&route.some(e=>ends(e).includes(root)&&e.lineIds.includes(i)))
			if(links.length!==1)continue
			const v=ends(relay).find(t=>t!==root)
			if(v==null)continue
			for(const line of unique(incident[v].flatMap(e=>e.lineIds.filter(i=>free(i)&&!links.includes(i))))){
				const body=edges.get(line)
				if(!body.some(e=>ink(line).includes(e))||!valid(body)||body.some(onRow))continue
				const centers=unique(body.flatMap(ends)).filter(t=>t!==v&&incident[t].length===3&&
					body.some(e=>ends(e).includes(t)&&ends(e).includes(v)&&e.lineIds.includes(links[0])))
				if(centers.length!==1)continue
				const [center]=centers
				const tips=unique(body.filter(e=>ends(e).includes(center)).flatMap(ends)).filter(t=>incident[t].length===1)
				if(tips.length!==2)continue
				const fork=body.filter(e=>ends(e).includes(center))
				if(fork.length!==3||!fork.some(e=>ink(line).includes(e)))continue
				const arm=record(line,root,[relay,...fork])
				if(arm)extra.push({...arm,relay:links[0],center,tips:sorted(tips)})
			}
		}
		if(extra.length>1)continue
		heads.push(...extra)
		const all=sorted([...route.map(e=>e.id),...heads.flatMap(t=>t.edges)])
		const lines=[...b.lineIds,...heads.map(t=>t.line),...extra.map(t=>t.relay)]
		if(unique(all).length!==all.length||unique(lines).length!==lines.length)continue
		if(r.heads.some(t=>lines.includes(t.lineId))||r.symbols.some(t=>t.lineIds?.some(i=>lines.includes(i))||t.edges?.some(i=>all.includes(i))))continue
		heads.sort((x,y)=>vs.indexOf(x.root)-vs.indexOf(y.root))
		out.push({bar:b.id,staff,line:b.lineId,heads,edges:all,vertices:vs,columns:[],lines})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.edges.some(i=>q.edges.includes(i))||p.lines.some(i=>q.lines.includes(i))))).sort((a,b)=>a.bar-b.bar)
}
module.exports={hooks,walk}
