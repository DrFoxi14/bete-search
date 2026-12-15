'use strict'
const {singlePath}=require('./chord-path')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const sites=es=>[...new Set(es.flatMap(ends))]
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
const sameEnds=(a,b)=>a.a!==a.b&&ends(a).every(i=>ends(b).includes(i))

// A free arm can also share the staff. In that case the two paths
// between its junctions must be distinct, one continuing on the row.
function arms({g,edges,raw,rows,used,r},s,im){
	const es=[...new Set(s.lineIds.flatMap(i=>edges.get(i)))]
	const starts=sites(es).filter(i=>at(g.nodes[i],s.freePoint))
	if(starts.length!==1)return []
	const [start]=starts
	const arcs=es.map(e=>({ends:ends(e),e}))
	const out=[]
	for(const line of new Set(es.flatMap(e=>e.lineIds))){
		if(used.has(line)||r.heads.some(h=>h.lineId===line))continue
		const arm=edges.get(line)
		const shared=arm.filter(e=>es.includes(e)&&e.a!==e.b)
		const spare=arm.filter(e=>!es.includes(e)&&e.lineIds.length===1)
		if(!spare.length)continue
		const leaf=spare.some(e=>ends(e).some(i=>g.nodes[i].degree===1&&!g.nodes[i].masses.length))
		for(const e of shared){
			const parallel=arm.some(t=>t!==e&&sameEnds(e,t)&&t.lineIds.some(i=>i!==line&&rows.has(i)))
			if(rows.has(line)&&!(parallel&&leaf))continue
			const cut=e.lineIds.some(i=>i!==line&&rows.has(i))
			const cycle=spare.some(t=>ends(t).some(i=>ends(e).includes(i))&&arm.some(u=>u!==e&&u!==t&&
				ends(u).some(i=>ends(t).includes(i)&&!ends(e).includes(i))&&ends(u).some(i=>ends(e).includes(i)&&!ends(t).includes(i))))
			if(!parallel&&!(cut?cycle:leaf))continue
			const targets=ends(e).filter(i=>spare.some(t=>ends(t).includes(i)))
			if(!targets.length)continue
			if(!raw.get(line).points.length||!raw.get(line).points.every(([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]))continue
			if(!supported(arm,g.nodes,im))continue
			for(const vertex of targets){
				const path=singlePath(arcs,start,vertex)
				if(!path||!path.route.every(a=>supported([a.e],g.nodes,im)))continue
				if(!out.some(t=>t.line===line&&t.vertex===vertex))
					out.push({line,vertex,route:path.route.map(a=>a.e.id),shared:e.id,parallel,cycle,leaf})
			}
		}
	}
	return out
}
function branches(ctx,im){
	const {r,g,edges,rows}=ctx,out=[]
	for(const b of r.beams){
		const ss=r.stems.filter(s=>b.stems.includes(s.id))
		if(ss.length<2||ss.length!==b.stems.length)continue
		if(!ss.every(s=>s.staff===ss[0].staff&&s.beams.length===1&&s.beams[0]===b.id&&s.heads.length<=1))continue
		const empty=ss.filter(s=>!s.heads.length)
		if(empty.length!==1)continue
		const [s]=empty
		const choices=ss.map(t=>arms(ctx,t,im))
		if(choices.some((a,i)=>a.length+ss[i].heads.length!==2))continue
		const [near,far]=choices[ss.indexOf(s)].sort((a,b)=>a.route.length-b.route.length)
		if(!near.route.every((id,i)=>far.route[i]===id))continue
		const route=far.route.map(id=>g.edges.find(e=>e.id===id))
		if(!route[0].lineIds.some(i=>b.lineIds.includes(i)))continue
		if(!route.slice(0,near.route.length).some(e=>ends(e).some(i=>at(g.nodes[i],s.headPoint))))continue
		if(!route.slice(near.route.length,-1).some(e=>e.lineIds.some(i=>rows.get(i)?.startsWith(s.staff+'/'))))continue
		const additions=choices.flatMap((a,i)=>a.map(t=>({...t,stem:ss[i].id})))
		if(new Set(additions.map(a=>a.line)).size!==additions.length)continue
		out.push({beam:b.id,stem:s.id,proof:{fork:far.vertex,route:far.route},additions})
	}
	return out.filter(c=>!out.some(d=>d!==c&&d.additions.some(a=>c.additions.some(t=>t.line===a.line))))
}
module.exports={arms,branches}
