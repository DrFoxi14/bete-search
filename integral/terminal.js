'use strict'
const {singlePath}=require('./chord-path')
const {supported}=require('./anchor-cycle')
const {arms}=require('./shaft-branches')
const ends=e=>[e.a,e.b]
const has=(e,v)=>e.a===v||e.b===v
const unique=a=>[...new Set(a)]
function terminal(ctx,s,im){
	const {g,edges,free,raw,r,rows}=ctx
	const shaft=unique(s.lineIds.flatMap(i=>edges.get(i)))
	const arcs=shaft.map(e=>({ends:ends(e),e}))
	const sites=unique(shaft.flatMap(ends))
	const locate=p=>sites.filter(i=>p&&g.nodes[i].x===p[0]&&g.nodes[i].y===p[1])
	const starts=locate(s.freePoint),tips=locate(s.headPoint)
	if(starts.length!==1||tips.length!==1)return []
	const [start]=starts,[tip]=tips
	if(start===tip)return []
	const options=[]
	function offer(kind,line,v,extra=[]){
		const path=singlePath(arcs,start,v)
		if(!path||!path.vertices.includes(tip)||!free(line))return
		const lines=[line,...extra]
		if(r.heads.some(h=>lines.includes(h.lineId)))return
		const witness=unique(lines.flatMap(i=>edges.get(i)))
		const rivals=r.stems.filter(t=>t!==s&&witness.some(e=>e.lineIds.some(i=>t.lineIds.includes(i))))
		// A co-labelled row spur is not a second route to the leaf.
		for(const t of rivals){
			if(kind!=='extension'||!t.heads.length||!t.beams.includes(s.beams[0]))return
			const leaves=unique(witness.flatMap(ends)).filter(i=>g.nodes[i].degree===1&&!g.nodes[i].masses.length)
			if(leaves.length!==1)return
			const trail=singlePath(witness.map(e=>({ends:ends(e),e})),v,leaves[0])
			if(!trail||trail.route.some(a=>a.e.lineIds.length!==1))return
			const common=witness.filter(e=>e.lineIds.some(i=>t.lineIds.includes(i)))
			if(common.some(e=>!e.lineIds.some(i=>rows.has(i))||has(e,v)))return
		}
		const pts=raw.get(line).points
		if(!pts.length||!pts.every(([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]))return
		if(!supported(witness,g.nodes,im)||!path.route.every(a=>supported([a.e],g.nodes,im)))return
		options.push({kind,line,vertex:v,stem:s.id,route:path.route.map(a=>a.e.id),extra})
	}
	const choices=arms(ctx,s,im)
	if(choices.length===1&&choices[0].vertex!==tip){
		const {line,vertex}=choices[0]
		if(edges.get(line).some(e=>e.lineIds.some(i=>rows.has(i))))offer('extension',line,vertex)
	}
	for(const line of unique(g.edges.filter(e=>has(e,tip)).flatMap(e=>e.lineIds.filter(free)))){
		const arm=edges.get(line)
		if(arm.length===1&&ends(arm[0]).some(i=>g.nodes[i].degree===1)){
			for(const j of arm[0].lineIds.filter(i=>i!==line&&free(i))){
				const fan=edges.get(j)
				if(fan.every(e=>has(e,tip))&&fan.some(e=>shaft.includes(e))&&
					fan.some(e=>e!==arm[0]&&e.lineIds.length===1&&ends(e).some(i=>g.nodes[i].degree===1)))
					offer('fan',line,tip,[j])
			}
		}
		for(const e of arm.filter(e=>has(e,tip)&&e.lineIds.length===1)){
			const joint=ends(e).find(i=>i!==tip)
			if(joint===undefined||sites.includes(joint))continue
			for(const back of arm.filter(t=>has(t,joint)&&!has(t,tip))){
				const v=ends(back).find(i=>i!==joint)
				if(!shaft.some(t=>has(t,v)&&has(t,tip)&&t.lineIds.some(i=>rows.has(i))))continue
				if(back.lineIds.some(i=>rows.has(i)&&arm.some(t=>t!==back&&has(t,joint)&&t.lineIds.includes(i))))
					offer('return',line,tip)
			}
		}
	}
	return options
}
function branches(ctx,im){
	const {r}=ctx,out=[]
	for(const b of r.beams){
		const ss=r.stems.filter(s=>b.stems.includes(s.id))
		if(ss.length<2||ss.length!==b.stems.length||!ss.every(s=>s.staff===ss[0].staff&&s.beams.includes(b.id)))continue
		const missing=ss.filter(s=>!s.heads.length)
		if(missing.length!==1||missing[0].beams.length!==1)continue
		const [s]=missing,additions=terminal(ctx,s,im)
		if(additions.length===1)out.push({stem:s.id,beam:b.id,additions})
	}
	return out.filter(c=>!out.some(d=>c!==d&&c.additions[0].line===d.additions[0].line))
}
module.exports={terminal,branches}
