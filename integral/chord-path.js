'use strict'
const {pair}=require('./chord-rings')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const at=(n,pt)=>pt&&n.x===pt[0]&&n.y===pt[1]
const unique=a=>[...new Set(a)]
function path(arcs,start,goal,skip){
	const via=new Map([[start,null]])
	for(const v of via.keys()){
		if(v===goal)break
		for(const a of arcs){
			if(a===skip||!a.ends.includes(v))continue
			const w=a.ends.find(i=>i!==v)
			if(w!==undefined&&!via.has(w))via.set(w,{v,a})
		}
	}
	if(!via.has(goal))return
	const route=[],vertices=[goal]
	for(let i=goal;i!==start;){
		const {v,a}=via.get(i)
		route.unshift(a)
		vertices.unshift(v)
		i=v
	}
	return {route,vertices}
}
function singlePath(arcs,start,goal){
	const result=path(arcs,start,goal)
	if(!result||!result.route.length||result.route.some(a=>path(arcs,start,goal,a)))return
	return result
}
function proposal({g,edges,r,rows},line,ss,im){
	if(rows.has(line)||ss.length!==2||ss.some(s=>s.lineIds.length!==1||!s.heads.length))return
	const hs=ss.flatMap(s=>s.heads.map(i=>r.heads.find(h=>h.id===i)))
	if(new Set(hs).size!==hs.length||hs.some(h=>!h||h.stems.length!==1||h.hollow===true))return
	const es=edges.get(line),sites=unique(es.flatMap(ends))
	const nodes=pt=>sites.filter(i=>at(g.nodes[i],pt))
	if(r.signals.some(t=>t.kind==='grindă-ambiguă'&&t.stems?.some(i=>ss.some(s=>s.id===i))))return
	const external=r.beams.filter(b=>b.stems.some(i=>ss.some(s=>s.id===i)))
	if(external.length>1)return
	const [bar]=external
	let retire
	if(bar){
		if(bar.lineIds.includes(line)){
			// A putative bridge has no independent carrier if all its other
			// edges are also on this shaft and both ends meet at one vertex.
			if(!bar.stems.length||!bar.stems.every(i=>ss.some(s=>s.id===i)))return
			if(!sites.some(i=>ss.filter(s=>bar.stems.includes(s.id)).every(s=>at(g.nodes[i],s.freePoint))))return
			const extra=bar.lineIds.filter(i=>i!==line).flatMap(i=>edges.get(i))
			if(!extra.length||!extra.every(e=>es.includes(e)&&ends(e).some(i=>g.nodes[i].degree===1&&!g.nodes[i].masses.length)))return
			retire=bar.id
		}else if(!bar.stems.some(i=>!ss.some(s=>s.id===i)))return
	}
	const masses=new Map(),anchors=[]
	for(const h of hs){
		const matches=g.masses.filter(m=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&Math.round(h.x)>=a&&Math.round(h.x)<=b))
		if(matches.length>1)return
		if(matches.length){
			const [m]=matches
			if(masses.has(m.id))return
			masses.set(m.id,h.id)
		}else{
			const s=ss.find(s=>s.heads.includes(h.id))
			const contact=nodes(s.headPoint)
			if(contact.length!==1||!r.signals.some(t=>t.kind==='cap-lipit-sens'&&t.heads?.includes(h.id)&&t.stems?.includes(s.id)))return
			anchors.push(contact[0])
		}
	}
	// Contract only identified head masses. Other contacts on the staff
	// cannot connect separate fragments of the shaft.
	const label=i=>{
		const hits=g.nodes[i].masses.filter(m=>masses.has(m))
		return hits.length?'m'+hits[0]:i
	}
	const arcs=[]
	for(const e of es){
		const pair=ends(e).map(label)
		if(pair[0]===pair[1])continue
		const parallel=arcs.find(a=>pair.every(v=>a.ends.includes(v)))
		if(parallel)parallel.edges.push(e)
		else arcs.push({ends:pair,edges:[e]})
	}
	const required=[...anchors]
	for(const m of masses.keys()){
		if(sites.some(i=>g.nodes[i].masses.includes(m)))required.push('m'+m)
		else{
			const joined=g.nodes.filter(n=>n.masses.includes(m)).flatMap(n=>n.masses.filter(j=>j!==m&&masses.has(j)))
			if(unique(joined).length!==1)return
			required.push('m'+joined[0])
		}
	}
	if(unique(required).length<2)return
	const rings=[...masses].map(([m,h])=>pair(r,g,m,h,im)).filter(Boolean)
	if(rings.length>1||retire!==undefined&&bar.stems.length===1&&!rings.length)return
	const options=[]
	for(const s of ss){
		const other=ss.find(t=>t!==s)
		const tips=nodes(s.freePoint)
		if(retire!==undefined)tips.push(...nodes(s.headPoint))
		for(const tip of unique(tips)){
			if(g.nodes[tip].masses.length)continue
			if(bar&&retire===undefined&&!bar.lineIds.some(i=>edges.get(i).some(e=>es.includes(e)&&ends(e).includes(tip))))continue
			if(retire===undefined&&other.freePoint){
				const contact=nodes(other.freePoint).map(label)
				if(!nodes(s.headPoint).some(i=>contact.includes(label(i))))continue
			}
			for(const start of unique(required)){
				const proof=singlePath(arcs,start,tip)
				if(!proof||!required.every(v=>proof.vertices.includes(v)))continue
				const route=proof.route.flatMap(a=>a.edges)
				if(!route.every(e=>supported([e],g.nodes,im)))continue
				const starts=proof.route[0].edges.flatMap(ends).filter(i=>label(i)===start)
				const first=unique(starts).sort((a,b)=>a-b)
				options.push({line,rings,keep:s.id,drop:other.id,heads:hs.map(h=>h.id),masses:[...masses.keys()],first,tip,
					route:route.map(e=>e.id),retire,beam:retire===undefined?bar?.id:undefined})
			}
		}
	}
	if(options.length===1)return options[0]
}
function chords(ctx,im){
	const lines=new Map(),out=[]
	for(const s of ctx.r.stems){
		if(!lines.has(s.lineId))lines.set(s.lineId,[])
		lines.get(s.lineId).push(s)
	}
	for(const [line,ss] of lines){
		const result=proposal(ctx,line,ss,im)
		if(result)out.push(result)
	}
	return out
}
module.exports={chords,singlePath}
