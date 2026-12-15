'use strict'
const {singlePath}=require('./chord-path')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const unique=xs=>[...new Set(xs)]
const sites=es=>unique(es.flatMap(ends))
const other=(e,v)=>e.a===v?e.b:e.a
const path=(es,a,b)=>singlePath(es.map(e=>({ends:ends(e),e})),a,b)
const key=([x,y])=>Math.round(x)+','+Math.round(y)
function hit(raw,line,e){
	const pixels=new Set(raw.get(line).points.map(key))
	return e.points.some(p=>pixels.has(key(p)))
}

function contacts(g){
	const incident=g.nodes.map(()=>[])
	for(const e of g.edges)for(const v of ends(e))incident[v].push(e)
	return incident
}
function traverse(ctx,incident,staff,line,start,end,im){
	const {g,edges}=ctx
	const walk=path(edges.get(line),start,end)
	if(!walk)return
	const route=walk.route.map(a=>a.e)
	if(!supported(route,g.nodes,im))return
	const marks=staff.rows.map(row=>walk.vertices.filter(v=>incident[v].some(e=>
		!route.includes(e)&&e.lineIds.some(i=>row.lineIds.includes(i)))))
	if(marks.some(v=>v.length!==1))return
	const order=marks.flat().map(v=>walk.vertices.indexOf(v))
	if(![1,-1].some(d=>order.every((x,i)=>!i||d*(x-order[i-1])>0)))return
	const crossings=walk.vertices.filter(i=>marks.flat().includes(i))
	if(crossings.includes(start)||crossings.includes(end))return
	return {line,start,end,crossings,vertices:walk.vertices,route:route.map(e=>e.id)}
}

// A candidate bar returns to another shaft through a free primitive
// outside the staff. Both shafts must cross the full staff in order.
function spans(ctx,im,incident=contacts(ctx.g)){
	const {g,r,edges,free,raw}=ctx,out=[]
	for(const b of r.barlines){
		if(b.lineIds.length!==1||b.staves.length!==1)continue
		const staff=r.staves.find(s=>s.id===b.staves[0])
		const [line]=b.lineIds,vs=sites(edges.get(line))
		const pins=[[b.x1,b.y1],[b.x2,b.y2]].map(([x,y])=>vs.find(i=>g.nodes[i].x===x&&g.nodes[i].y===y))
		if(pins.includes(undefined))continue
		for(const start of pins){
			const first=traverse(ctx,incident,staff,line,start,pins.find(v=>v!==start),im)
			if(!first)continue
			for(const beam of unique(incident[start].flatMap(e=>e.lineIds.filter(free)))){
				const bridge=edges.get(beam)
				if(!bridge.some(e=>first.route.includes(e.id)&&ends(e).includes(start)))continue
				const bare=bridge.filter(e=>!first.route.includes(e.id))
				if(!bare.length||!supported(bridge,g.nodes,im))continue
				for(const v of sites(bare).filter(v=>v!==start)){
					const link=path(bare,start,v)
					if(!link||link.route.length!==bare.length)continue
					const joint=link.route.at(-1).e
					if(!hit(raw,beam,joint))continue
					for(const peer of joint.lineIds.filter(i=>free(i)&&i!==beam)){
						const shaft=edges.get(peer)
						const leaves=sites(shaft).filter(w=>!sites(bare).includes(w)&&shaft.filter(e=>ends(e).includes(w)).length===1)
						for(const w of leaves){
							const second=traverse(ctx,incident,staff,peer,v,w,im)
							if(!second||second.vertices.some(i=>first.vertices.includes(i)))continue
							if(!first.crossings.every((i,k)=>incident[i].some(e=>ends(e).includes(second.crossings[k]))))continue
							out.push({bar:b.id,staff:staff.id,first,second,beam,bridge:bridge.map(e=>e.id).sort((a,b)=>a-b)})
						}
					}
				}
			}
		}
	}
	return out
}
module.exports={spans}

// The interior branch has ink of its own off both the staff and the
// shaft. It either ends freely or returns via the next row.
function branches(ctx,incident,p,im){
	const {g,edges,free,rows,raw}=ctx
	const options=[]
	for(const v of p.crossings.slice(1,-1)){
		for(const e of incident[v]){
			if(p.route.includes(e.id)||e.lineIds.some(i=>rows.has(i))||e.a===e.b)continue
			const w=other(e,v)
			for(const line of e.lineIds.filter(free)){
				const es=edges.get(line)
				if(!hit(raw,line,e)||!supported(es,g.nodes,im))continue
				const back=es.some(t=>ends(t).includes(w)&&ends(t).some(i=>p.crossings.includes(i)&&i!==v)&&t.lineIds.some(i=>rows.has(i)))
				if(incident[w].length!==1&&!back)continue
				options.push({line,edge:e.id,fork:v})
			}
		}
	}
	return options
}

// The terminal ink continues into a separate fork beyond the last
// row. Require a real branch with free ends, not a row extension.
function fans({g,edges,free,raw,rows},incident,p,im){
	const options=[]
	for(const line of unique(incident[p.end].flatMap(e=>e.lineIds.filter(free)))){
		if(line===p.line)continue
		const es=edges.get(line)
		if(!supported(es,g.nodes,im)||es.some(e=>e.lineIds.some(i=>rows.has(i))))continue
		const centers=sites(es).filter(v=>v!==p.end&&es.filter(e=>ends(e).includes(v)&&incident[other(e,v)].length===1).length>=2)
		if(centers.length!==1||!es.some(e=>hit(raw,line,e)))continue
		const [center]=centers
		if(!path(es,p.end,center))continue
		options.push({line,center})
	}
	return options
}

function chords(ctx,im){
	const {g,r,edges,free,raw}=ctx,incident=contacts(g),out=[]
	for(const c of spans(ctx,im,incident)){
		const voices=[c.first,c.second]
		const heads=voices.map(p=>[branches(ctx,incident,p,im),fans(ctx,incident,p,im)])
		if(heads.flat().some(a=>a.length!==1))continue
		const hooks=[]
		for(const p of voices){
			for(const v of p.vertices.slice(1,p.vertices.indexOf(p.crossings[0]))){
				for(const e of incident[v]){
					if(!e.lineIds.includes(p.line)||incident[other(e,v)].length!==1)continue
					for(const line of e.lineIds.filter(i=>free(i)&&i!==p.line&&edges.get(i).length===1)){
						if(hit(raw,line,e)&&supported([e],g.nodes,im))hooks.push({line,owner:p.line,edge:e.id})
					}
				}
			}
		}
		if(hooks.length!==1)continue
		const lines=[c.beam,c.second.line,hooks[0].line,...heads.flat(2).map(h=>h.line)]
		if(unique(lines).length!==lines.length||r.heads.some(h=>lines.includes(h.lineId)))continue
		if(r.columns.some(t=>t.between?.includes(c.bar)||t.measures?.some(m=>m.bars.includes(c.bar))))continue
		if(r.signals.some(t=>t.between?.includes(c.bar)))continue
		out.push({...c,hook:hooks[0],parts:voices.map((p,i)=>({...p,heads:heads[i].flat()}))})
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.bar===c.bar||t.beam===c.beam||t.second.line===c.second.line)))
}
module.exports.chords=chords
