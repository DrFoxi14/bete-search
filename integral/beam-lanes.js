'use strict'
const {supported}=require('./anchor-cycle')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const key=p=>p.map(Math.round).join()
const unique=a=>[...new Set(a)]
function evidence({g,raw,edges,r},im){
	const incident=g.nodes.map(()=>[]),byId=new Map(),sampled=new Map()
	for(const e of g.edges){
		for(const v of ends(e))incident[v].push(e)
		byId.set(e.id,e)
	}
	function ink(i){
		if(!raw.has(i))return []
		if(!sampled.has(i)){
			const pts=new Set(raw.get(i).points.map(key))
			sampled.set(i,edges.get(i).filter(e=>e.points.some(p=>pts.has(key(p)))))
		}
		return sampled.get(i)
	}
	const claimed=new Set(r.signals.flatMap(a=>a.items?.filter(t=>t.kind==='trăsătură').map(t=>t.id)||[]))
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length&&!claimed.has(t.id))
	const valid=es=>supported(es,g.nodes,im)
	return {incident,byId,ink,strokes,valid}
}
function chain(es){
	const sites=unique(es.flatMap(ends))
	const tips=sites.filter(v=>es.filter(e=>ends(e).includes(v)).length===1).sort((a,b)=>a-b)
	if(tips.length!==2)return
	const path=singlePath(es.map(e=>({ends:ends(e),e})),...tips)
	if(path&&path.route.length===es.length)return path.vertices
}
// An open bridge between two stems can share an endpoint with its
// carrier. Require its own samples on a separate path to both shafts.
function split(ctx,w,b){
	const {r,edges}=ctx,{ink,valid}=w
	if(b.lineIds.length!==2)return
	const [extra]=b.lineIds.filter(i=>i!==b.lineId)
	if(extra===undefined)return
	const main=ink(b.lineId),es=ink(extra),path=chain(es)
	if(!path||!valid(es)||es.some(e=>main.includes(e)))return
	const stems=r.stems.filter(s=>b.stems.includes(s.id))
	const touches=(s,v)=>s.lineIds.some(i=>ink(i).some(e=>ends(e).includes(v)))
	if(path.slice(1,-1).some(v=>stems.some(s=>touches(s,v))))return
	const tips=[path[0],path.at(-1)]
	const owners=tips.map(v=>stems.filter(s=>touches(s,v)))
	if(owners.some(a=>a.length!==1))return
	const pair=owners.map(a=>a[0])
	if(pair[0]===pair[1]||pair.some(s=>s.beamCount!==s.beams.length+1))return
	const signals=r.signals.filter(a=>a.kind==='punte-deschisă'&&a.stems.length===pair.length&&pair.every(s=>a.stems.includes(s.id)))
	if(signals.length!==1)return
	const atTip=(s,v)=>ctx.g.nodes[v].x===s.freePoint?.[0]&&ctx.g.nodes[v].y===s.freePoint?.[1]
	const direct=main.filter(e=>pair.every(s=>ends(e).some(v=>atTip(s,v)))&&valid([e]))
	if(direct.length!==1||!pair.every(s=>ends(direct[0]).filter(v=>atTip(s,v)).length===1))return
	for(const [i,s] of pair.entries()){
		const v=ends(direct[0]).find(v=>atTip(s,v))
		if(v!==tips[i]&&!s.lineIds.some(j=>edges.get(j).some(e=>ends(e).includes(v)&&ends(e).includes(tips[i])&&valid([e]))))return
	}
	return {extra,tips,members:pair.map(s=>s.id),route:es.map(e=>e.id).sort((a,b)=>a-b),direct:direct[0].id}
}
function extensions(ctx,w){
	const {r,rows,free,edges,g}=ctx,{incident,byId,ink,strokes,valid}=w,out=[]
	for(const t of strokes){
		const es=t.edges.map(i=>byId.get(i)),path=chain(es)
		if(!path||!valid(es)||path.some(v=>g.nodes[v].masses.length))continue
		const lines=es[0].lineIds.filter(i=>free(i)&&es.every(e=>ink(i).includes(e)))
		if(lines.length!==1)continue
		const [line]=lines
		for(const vs of [path,[...path].reverse()]){
			const [start]=vs,tip=vs.at(-1)
			const bars=r.beams.filter(b=>ink(b.lineId).some(e=>ends(e).includes(tip)&&!es.includes(e)))
			if(bars.length!==1)continue
			const [bar]=bars
			if(!es.some(e=>ends(e).includes(tip)&&e.lineIds.includes(bar.lineId)))continue
			const heads=unique(incident[start].flatMap(e=>e.lineIds.filter(i=>free(i)&&i!==line&&ink(i).includes(e))))
			if(heads.length!==1)continue
			const [head]=heads,branch=ink(head),nodes=chain(branch)
			if(!nodes||!valid(branch)||![nodes[0],nodes.at(-1)].includes(start)||branch.some(e=>es.includes(e)))continue
			if(!branch.every(e=>strokes.some(t=>t.edges.includes(e.id)))||nodes.some(v=>g.nodes[v].masses.length))continue
			// Pick a representative on the ordered path, never gate on its subdivision.
			const ordered=nodes[0]===start?nodes:[...nodes].reverse()
			const center=ordered[Math.floor((ordered.length-1)/2)]
			const groups=r.beamGroups.filter(ids=>ids.some(i=>bar.stems.includes(i)))
			if(groups.length!==1||!bar.stems.every(i=>groups[0].includes(i)))continue
			for(const anchor of r.stems.filter(s=>bar.stems.includes(s.id)&&s.lineIds.length===1)){
				const lane=e=>e.lineIds.some(i=>rows.get(i)?.startsWith(anchor.staff+'/'))
				const joins=vs.slice(0,-1).flatMap(v=>incident[v].filter(e=>!es.includes(e)&&lane(e)&&e.lineIds.includes(anchor.lineId)&&
					edges.get(anchor.lineId).some(f=>f!==e&&ends(f).includes(other(e,v)))).map(e=>({v,e,w:other(e,v)})))
				if(!joins.some(j=>j.v===start)||!joins.some(j=>j.v!==start)||!joins.every(j=>valid([j.e])))continue
				const lanes=unique(joins.flatMap(j=>j.e.lineIds.filter(i=>rows.has(i)).map(i=>rows.get(i))))
				if(lanes.length!==joins.length||unique(joins.map(j=>j.v)).length!==joins.length)continue
				if(!joins.slice(1).every((j,k)=>edges.get(anchor.lineId).some(e=>ends(e).includes(j.w)&&ends(e).includes(joins[k].w)&&valid([e]))))continue
				const bridge=split(ctx,w,bar)
				if(!bridge||bridge.members.includes(anchor.id))continue
				out.push({line,head,start,tip,center,staff:anchor.staff,anchor:anchor.id,bar:bar.id,bridge,
					shaft:t.edges.slice().sort((a,b)=>a-b),branch:branch.map(e=>e.id).sort((a,b)=>a-b),joins:joins.map(j=>j.e.id)})
			}
		}
	}
	return out.filter(c=>!out.some(d=>d!==c&&(c.bar===d.bar||c.line===d.line||c.head===d.head)))
}
function lanes(ctx,im){
	return extensions(ctx,evidence(ctx,im))
}
module.exports={lanes,evidence,chain}
