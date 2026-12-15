'use strict'
const {singlePath}=require('./chord-path')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const uniq=xs=>[...new Set(xs)]
const sites=es=>uniq(es.flatMap(ends))
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
const path=(es,a,b)=>singlePath(es.map(e=>({ends:ends(e),e})),a,b)
function incidence(g){
	const incident=g.nodes.map(()=>[])
	for(const e of g.edges)for(const v of ends(e))incident[v].push(e)
	return incident
}

// Each row must be witnessed by a side branch of the path, in staff
// order. The missing row's candidate must be interior to every shaft.
function crossings(route,lanes,incident){
	const es=route.route.map(t=>t.e)
	const visits=lanes.map(l=>route.vertices.filter(v=>incident[v].some(e=>
		!es.includes(e)&&e.lineIds.some(i=>l.includes(i)))))
	if(visits.some(a=>a.length!==1))return
	const vs=visits.flat(),order=vs.map(i=>route.vertices.indexOf(i))
	if(![1,-1].some(d=>order.every((x,i)=>!i||d*(x-order[i-1])>0)))return
	return vs
}
function candidates(ctx,im,incident=incidence(ctx.g)){
	const {r,g,edges}=ctx,out=[]
	for(const b of r.beams){
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.length<2||!ss.every(s=>s?.staff===ss[0].staff&&s.beams.length===1&&s.beams[0]===b.id&&s.beamCount===1))continue
		const st=r.staves.find(t=>t.id===ss[0].staff)
		const empty=st.rows.flatMap((l,i)=>l.lineIds.length?[]:[i])
		if(empty.length!==1||!empty[0]||empty[0]===st.rows.length-1)continue
		const [row]=empty
		const groups=r.beamGroups.filter(a=>a.some(i=>b.stems.includes(i)))
		if(groups.length!==1||groups[0].length!==ss.length||!groups[0].every(i=>b.stems.includes(i)))continue
		for(const line of b.lineIds){
			if(ctx.rows.has(line)||r.beams.some(t=>t!==b&&t.lineIds.includes(line)))continue
			const lanes=st.rows.map((l,i)=>i===row?[line]:l.lineIds)
			const passes=[]
			for(const s of ss){
				const shaft=uniq(s.lineIds.flatMap(i=>edges.get(i))),vs=sites(shaft)
				const a=vs.find(v=>at(g.nodes[v],s.headPoint)),z=vs.find(v=>at(g.nodes[v],s.freePoint))
				if(a===undefined||z===undefined||[a,z].some(v=>incident[v].some(e=>e.lineIds.some(i=>b.lineIds.includes(i)))))continue
				const route=path(shaft,a,z)
				if(!route)continue
				const marks=crossings(route,lanes,incident)
				if(!marks||!supported(route.route.map(t=>t.e),g.nodes,im))continue
				passes.push({id:s.id,marks,vertices:route.vertices,route:route.route.map(t=>t.e.id)})
			}
			if(passes.length===ss.length)out.push({staff:st.id,beam:b.id,row,line,passes,lanes})
		}
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.staff===c.staff||t.line===c.line)))
}
module.exports={candidates}

const pixel=([x,y])=>Math.round(x)+','+Math.round(y)
function hits(ctx,i,e){
	const pixels=new Set(ctx.raw.get(i).points.map(pixel))
	return e.points.some(p=>pixels.has(pixel(p)))
}

// A fan at the end of the shaft must have a single ink-bearing
// continuation, distinct from the arms meeting it at the junction.
function terminal(ctx,incident,line,tip,im){
	const {g,edges,free}=ctx
	const options=[]
	for(const i of uniq(incident[tip].flatMap(e=>e.lineIds.filter(k=>k!==line&&free(k))))){
		const es=edges.get(i)
		if(!es.some(e=>e.lineIds.includes(line))||!supported(es,g.nodes,im))continue
		for(const v of sites(es)){
			const arms=es.filter(e=>ends(e).includes(v)&&incident[other(e,v)].length===1)
			if(arms.length<2||arms.filter(e=>hits(ctx,i,e)).length!==1)continue
			if(v!==tip&&!es.some(e=>ends(e).includes(tip)&&ends(e).includes(v)))continue
			options.push({line:i,center:v,arms:arms.map(e=>e.id).sort((a,b)=>a-b)})
		}
	}
	if(options.length===1)return options[0]
}

// A chord branch shares a shaft or staff segment before it terminates.
// Do not use any residual primitive still claimed by a different beam.
function lateral(ctx,incident,c,pass,im){
	const {g,edges,free,r}=ctx
	const b=r.beams.find(b=>b.id===c.beam)
	const released=i=>b.lineIds.includes(i)&&i!==c.line&&!r.stems.some(s=>s.lineIds.includes(i))&&
		!r.beams.some(t=>t!==b&&t.lineIds.includes(i))&&!ctx.rows.has(i)
	const options=[]
	for(const i of uniq(pass.marks.slice(1,-1).flatMap(v=>incident[v].flatMap(e=>e.lineIds)))){
		if(i===pass.line||!(free(i)||released(i)))continue
		const es=edges.get(i)
		if(!supported(es,g.nodes,im))continue
		const along=e=>c.lanes.some(l=>l.some(j=>e.lineIds.includes(j)))
		const crossed=c.lanes.filter(l=>es.some(e=>l.some(j=>e.lineIds.includes(j))))
		if(crossed.length>1||(!crossed.length&&!sites(es).includes(pass.marks[c.row])))continue
		const witness=es.filter(e=>hits(ctx,i,e)&&!pass.route.includes(e.id)&&!along(e))
		if(!witness.some(e=>ends(e).some(v=>incident[v].length===1)||e.lineIds.includes(pass.line)))continue
		if(es.some(e=>e.lineIds.includes(pass.line)&&pass.route.includes(e.id)&&hits(ctx,i,e)))continue
		const branch=sites(es).filter(v=>!pass.vertices.includes(v)&&incident[v].some(e=>witness.includes(e)))
		if(!branch.length)continue
		if(!es.some(e=>pass.route.includes(e.id)||c.lanes.some(l=>l.some(j=>e.lineIds.includes(j)))))continue
		if(!es.some(e=>ends(e).some(v=>pass.marks.slice(1,-1).includes(v))))continue
		if(r.heads.some(h=>h.lineId===i))continue
		options.push({line:i,witness:witness.map(e=>e.id).sort((a,b)=>a-b)})
	}
	return options
}

function* partnerPaths(ctx,c,mass,im){
	const {g,edges,free}=ctx
	for(const node of mass.nodes)for(const e of c.incident[node]){
		const joint=other(e,node)
		if(mass.nodes.includes(joint))continue
		for(const beam of e.lineIds.filter(i=>free(i)&&edges.get(i).length===1&&hits(ctx,i,e))){
			for(const line of e.lineIds.filter(i=>i!==beam&&free(i))){
				const shaft=edges.get(line)
				for(const end of sites(shaft).filter(v=>v!==node&&shaft.filter(t=>ends(t).includes(v)).length===1)){
					const walk=path(shaft,joint,end)
					if(!walk)continue
					const marks=crossings(walk,c.lanes,c.incident)
					if(!marks)continue
					const second=terminal(ctx,c.incident,line,end,im)
					if(!second)continue
					yield {beam,second,partner:{line,marks,vertices:walk.vertices,route:walk.route.map(t=>t.e.id)}}
				}
			}
		}
	}
}

function hookAt(ctx,incident,c,pass,partner){
	const {edges,free}=ctx
	const start=pass.vertices[0],k=pass.marks.indexOf(start)
	const link=path(uniq(c.lanes[k].flatMap(i=>edges.get(i))),start,partner.marks[k])
	if(!link)return
	const hooks=uniq(incident[start].flatMap(t=>t.lineIds)).filter(i=>{
		if(!free(i))return false
		const es=edges.get(i)
		return link.route.every(t=>es.includes(t.e))&&es.some(t=>!link.route.some(j=>j.e===t)&&ends(t).some(v=>incident[v].length===1)&&hits(ctx,i,t))&&
			hits(ctx,i,link.route[0].e)&&!hits(ctx,i,link.route.at(-1).e)
	})
	if(hooks.length===1)return hooks[0]
}

function pairs(ctx,im){
	const {r,g,edges}=ctx,incident=incidence(g),out=[]
	for(const c of candidates(ctx,im,incident)){
		if(!edges.get(c.line).every(e=>supported([e],g.nodes,im)))continue
		for(const pass of c.passes){
			const s=r.stems.find(s=>s.id===pass.id)
			if(s.heads.length!==1||s.lineIds.length!==1)continue
			const h=r.heads.find(h=>h.id===s.heads[0])
			if(h.stems.length!==1||r.links.accidentalHead.some(a=>a.head===h.id))continue
			const mass=g.masses.find(m=>m.x===h.x&&m.y===h.y)
			const start=pass.vertices[0],tip=pass.vertices.at(-1)
			if(!mass?.nodes.includes(start)||!pass.marks.includes(start))continue
			const first=terminal(ctx,incident,s.lineId,tip,im)
			if(!first)continue
			const nodes=g.nodes.slice()
			const pixels=mass.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
			nodes[start]={...nodes[start],pixels:[...nodes[start].pixels,...pixels]}
			for(const {beam,second,partner} of partnerPaths(ctx,{...c,incident},mass,im)){
				const hook=hookAt(ctx,incident,c,pass,partner)
				if(hook===undefined)continue
				const ink=g.edges.filter(e=>pass.route.includes(e.id)||partner.route.includes(e.id))
				if(!supported([...ink,...edges.get(beam),...edges.get(hook)],nodes,im))continue
				const passes=c.passes.map(p=>({...p,line:r.stems.find(s=>s.id===p.id).lineId}))
				const branches=[...passes,partner].map(p=>[p.id,lateral(ctx,incident,c,p,im)])
				out.push({...c,anchor:s.id,head:h.id,mass:mass.id,partner,first,second,beamLine:beam,hook,branches})
			}
		}
	}
	return out.filter(c=>!out.some(t=>t!==c&&t.staff===c.staff))
}
module.exports.pairs=pairs

function chords(ctx,im){
	const {r,g}=ctx
	return pairs(ctx,im).flatMap(c=>{
		const heads=[]
		for(const [id,options] of c.branches){
			const s=r.stems.find(s=>s.id===id)
			if(s&&s.heads.length!==1)continue
			const eligible=options.filter(a=>a.line!==c.partner.line&&a.line!==c.first.line&&a.line!==c.second.line)
			if(eligible.length!==1)continue
			const [branch]=eligible
			const otherOwners=c.passes.filter(p=>p.id!==id).concat(s?[c.partner]:[])
			if(branch.witness.some(i=>ends(g.edges.find(e=>e.id===i)).some(v=>otherOwners.some(p=>p.vertices.includes(v)))))continue
			if(id===undefined||id===c.anchor||r.beams.find(b=>b.id===c.beam).lineIds.includes(branch.line))
				heads.push({owner:id??null,...branch})
		}
		if(!heads.some(h=>h.owner===c.anchor)||!heads.some(h=>h.owner===null))return []
		const lines=[c.beamLine,c.hook,c.partner.line,c.first.line,c.second.line,...heads.map(t=>t.line)]
		if(uniq(lines).length!==lines.length)return []
		const {branches,...proof}=c
		return [{...proof,heads}]
	})
}
module.exports.chords=chords

// Independently supported arms at an exterior fan may also be a ledger.
// Retain the shared edges rather than consuming them as head-only ink.
function ledgerArms(ctx,c,fan,im){
	const {g,r,edges,free}=ctx
	const es=g.edges.filter(e=>fan.arms.includes(e.id))
	const arms=es.filter(e=>!hits(ctx,fan.line,e)&&e.lineIds.some(i=>i!==fan.line&&free(i)&&
		edges.get(i).length===1&&hits(ctx,i,e)))
	if(arms.length!==2||!supported(arms,g.nodes,im))return
	const st=r.staves.find(s=>s.id===c.staff)
	const pass=c.passes.find(p=>p.id===c.anchor)
	const first=pass.marks.indexOf(pass.vertices[0])
	const row=first===0?st.rows.at(-1):st.rows[0]
	const outside=i=>{
		const p=g.nodes[i],u=p.x*r.frame.d[0]+p.y*r.frame.d[1],v=p.x*r.frame.n[0]+p.y*r.frame.n[1]
		return first===0?v>row.a+row.b*u:v<row.a+row.b*u
	}
	if(!sites(arms).every(outside))return
	return arms.map(e=>e.id).sort((a,b)=>a-b)
}

// A boundary traverses every row of both adjacent staves and has
// an uninterrupted path between their exterior rows.
function boundaries(ctx,im){
	const {r,g,edges,free}=ctx,incident=incidence(g),out=[]
	for(let k=1;k<r.staves.length;k++){
		const pair=r.staves.slice(k-1,k+1)
		const lanes=pair.flatMap(s=>s.rows.map(l=>l.lineIds))
		if(lanes.some(l=>!l.length))continue
		const outer=lanes.map(l=>new Set(sites(l.flatMap(i=>edges.get(i)))))
		for(const [line,es] of edges){
			if(!free(line)||!es.length)continue
			const vs=sites(es)
			if(!outer.every(set=>vs.some(v=>set.has(v))))continue
			for(const a of vs.filter(v=>outer[0].has(v))){
				for(const b of vs.filter(v=>outer.at(-1).has(v))){
					const route=path(es,a,b)
					if(!route)continue
					const marks=crossings(route,lanes,incident)
					if(!marks||marks[0]!==a||marks.at(-1)!==b||!supported(route.route.map(t=>t.e),g.nodes,im))continue
					if(es.some(e=>!route.route.some(t=>t.e===e)&&!lanes.some(l=>l.some(i=>e.lineIds.includes(i)))))continue
					out.push({line,staves:pair.map(s=>s.id),marks,route:route.route.map(t=>t.e.id)})
				}
			}
		}
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.line===c.line||t.marks.some(i=>c.marks.includes(i)))))
}
module.exports.ledgerArms=ledgerArms
module.exports.boundaries=boundaries
