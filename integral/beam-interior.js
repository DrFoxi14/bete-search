'use strict'
const {supported}=require('./anchor-cycle')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const key=([x,y])=>Math.round(x)+','+Math.round(y)
const unique=xs=>[...new Set(xs)]
function support(ctx,im){
	const {g,raw}=ctx
	const incident=g.nodes.map(()=>[]),seen=new Map(),sampled=new Map()
	for(const e of g.edges)for(const v of ends(e))incident[v].push(e)
	for(const es of incident)es.sort((a,b)=>a.id-b.id)
	function valid(e){
		if(!seen.has(e.id))seen.set(e.id,supported([e],g.nodes,im))
		return seen.get(e.id)
	}
	function hits(i,e){
		if(!sampled.has(i))sampled.set(i,new Set(raw.get(i).points.map(key)))
		return e.points.some(p=>sampled.get(i).has(key(p)))
	}
	return {incident,valid,hits}
}

// A mass is joined across a staff row to a junction by the same
// stroke. The shaft continues on both sides of the row in raw ink.
function ports(ctx,ink){
	const {g,r,rows,free}=ctx,{incident,valid,hits}=ink,out=[]
	const taken=new Set(r.signals.flatMap(a=>a.items?.filter(t=>t.kind==='masă').map(t=>t.id)||[]))
	for(const m of g.masses){
		if(taken.has(m.id)||!m.nodes.length||!r.unexplained.some(t=>t.kind==='masă'&&t.id===m.id))continue
		if(r.heads.some(h=>h.x===m.x&&h.y===m.y))continue
		for(const start of m.nodes)for(const entry of incident[start]){
			const cross=other(entry,start)
			if(m.nodes.includes(cross)||g.nodes[cross].masses.length)continue
			for(const line of entry.lineIds.filter(free)){
				if(!hits(line,entry)||!valid(entry))continue
				for(const exit of incident[cross]){
					if(exit===entry||!exit.lineIds.includes(line)||!hits(line,exit)||!valid(exit))continue
					const side=incident[cross].filter(e=>e!==entry&&e!==exit&&valid(e))
					const lanes=unique(side.flatMap(e=>e.lineIds.map(i=>rows.get(i)).filter(Boolean)))
						.filter(l=>side.filter(e=>e.lineIds.some(i=>rows.get(i)===l)).length>=2)
					if(lanes.length!==1)continue
					const tip=other(exit,cross)
					if(tip===cross||g.nodes[tip].masses.length)continue
					if(!exit.lineIds.some(i=>i!==line&&free(i)))continue
					out.push({mass:m.id,start,cross,tip,line,lane:lanes[0],entry:entry.id,exit:exit.id})
				}
			}
		}
	}
	return out
}

// Keep one reproducible witness of reachability per primitive.
// Edge IDs only order the search. No path length enters acceptance.
function route(ink,line,a,b,blocked,allowed=new Set([line])){
	const {incident,valid}=ink
	const via=new Map([[a,null]])
	for(const v of via.keys()){
		if(v===b)break
		for(const e of incident[v]){
			const w=other(e,v)
			if(via.has(w)||blocked.has(w)||!e.lineIds.some(i=>allowed.has(i))||!valid(e))continue
			via.set(w,{v,e})
		}
	}
	if(!via.has(b))return
	const path=[]
	for(let v=b;v!==a;v=via.get(v).v)path.unshift(via.get(v).e)
	return path
}
function interior(ctx,im){
	const ink=support(ctx,im),{incident,hits}=ink,{free,rows,g}=ctx,out=[]
	const options=ports(ctx,ink).sort((a,b)=>a.line-b.line)
	for(const [k,a] of options.entries())for(const b of options.slice(k+1)){
		if(a.lane!==b.lane||a.mass===b.mass||a.line===b.line||a.tip===b.tip||a.cross===b.cross)continue
		const join=incident[a.cross].filter(e=>other(e,a.cross)===b.cross&&e.lineIds.some(i=>rows.get(i)===a.lane))
		if(join.length!==1||!ink.valid(join[0]))continue
		const lines=v=>unique(incident[v].flatMap(e=>e.lineIds.filter(i=>free(i)&&i!==a.line&&i!==b.line)))
		const common=lines(a.tip).filter(i=>lines(b.tip).includes(i))
		const paths=[]
		for(const line of common){
			const es=route(ink,line,a.tip,b.tip,new Set([a.cross,b.cross,a.start,b.start]))
			if(!es||!es.some(e=>hits(line,e)))continue
			if(!supported(es,g.nodes,im))continue
			paths.push({line,edges:es.map(e=>e.id),inside:es.slice(1).map((e,j)=>ends(e).find(i=>ends(es[j]).includes(i)))})
		}
		if(paths.length!==2)continue
		const [x,y]=paths
		if(x.edges.some(i=>y.edges.includes(i))||x.inside.some(i=>y.inside.includes(i)))continue
		if(!paths.some(t=>[a,b].every(p=>incident[p.tip].find(e=>e.id===p.exit).lineIds.includes(t.line))))continue
		out.push({parts:[a,b],paths:paths.sort((a,b)=>a.line-b.line),join:join[0].id,staff:Number(a.lane.split('/')[0])})
	}
	return out
}

// Continue a carrier across a split primitive. The ink sample, not
// every label inherited at a junction, identifies the continuation.
function continuations(ctx,ink,c,a){
	const {free,edges}=ctx,{incident,hits,valid}=ink
	const occupied=new Set(c.paths.flatMap(t=>t.edges))
	const ext=[]
	for(const t of c.paths){
		const starts=incident[a.tip].filter(e=>e.a!==e.b&&!occupied.has(e.id)&&e.id!==a.exit&&
			e.lineIds.includes(t.line)&&hits(t.line,e)&&valid(e))
		if(starts.length!==1)return
		ext.push({line:t.line,first:starts[0]})
	}
	if(ext[0].first===ext[1].first)return
	const extra=unique(ext.flatMap(t=>edges.get(t.line).flatMap(e=>e.lineIds.filter(i=>free(i)&&
		!c.parts.some(p=>p.line===i)&&!c.paths.some(b=>b.line===i)))))
	return {ext,extra}
}

function isolatedMass(m,im){
	if(m.nodes.length||m.holes||!m.runs.length)return false
	const pixels=m.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
	const keys=new Set(pixels.map(([x,y])=>x+y*im.width))
	const seen=new Set([keys.values().next().value])
	for(const k of seen){
		if(!im.v[k])return false
		for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
			const x=k%im.width+dx,j=k+dx+dy*im.width
			if(x<0||x>=im.width||!im.v[j])continue
			if(!keys.has(j))return false
			seen.add(j)
		}
	}
	return seen.size===keys.size
}

function detached(ctx,ink,c,a,v,im,shaft){
	const {r,g,rows}=ctx
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const along=ink.incident[v].filter(e=>!shaft.includes(e)&&e.lineIds.some(i=>rows.get(i)===a.lane)&&ink.valid(e))
	if(along.length!==2)return
	const [l,h]=along.map(e=>U(g.nodes[other(e,v)])).sort((a,b)=>a-b)
	if(!(l<U(g.nodes[v])&&U(g.nodes[v])<h))return
	const st=r.staves.find(s=>s.id===c.staff)
	const band=p=>st.rows.filter(row=>V(p)>row.a+row.b*U(p)).length
	const k=Number(a.lane.split('/')[1])
	const cell=V(g.nodes[a.tip])>st.rows[k].a+st.rows[k].b*U(g.nodes[a.tip])?k:k+1
	if(!cell||cell===st.rows.length)return
	const choices=g.masses.filter(m=>l<U(m)&&U(m)<h&&band(m)===cell&&isolatedMass(m,im))
	if(choices.length!==1)return
	const [m]=choices
	if(r.heads.some(t=>t.x===m.x&&t.y===m.y)||!r.unexplained.some(t=>t.kind==='masă'&&t.id===m.id))return
	const claims=r.signals.filter(t=>t.items?.some(u=>u.kind==='masă'&&u.id===m.id))
	if(claims.some(t=>t.kind!=='punct-ambiguu'||t.items.length!==1))return
	return m.id
}

function terminal(ctx,ink,c,a,im){
	const {g,edges,rows}=ctx,{incident,hits,valid}=ink,out=[]
	const exits=continuations(ctx,ink,c,a)
	if(!exits)return out
	const {ext,extra}=exits
	for(const join of incident[a.cross].filter(e=>e.id!==c.join&&e.lineIds.some(i=>rows.get(i)===a.lane))){
		const v=other(join,a.cross)
		for(const line of join.lineIds.filter(i=>rows.has(i)&&rows.get(i)!==a.lane)){
			if(ctx.used.has(line))continue
			const arcs=edges.get(line).filter(e=>e!==join&&valid(e)&&hits(line,e)).map(e=>({ends:ends(e),e}))
			for(const tip of unique(arcs.flatMap(t=>t.ends))){
				if(!incident[tip].some(e=>e.lineIds.some(i=>extra.includes(i))))continue
				const path=singlePath(arcs,v,tip)
				if(!path||path.vertices.some(w=>c.parts.some(p=>[p.start,p.tip,p.cross].includes(w))))continue
				const shaft=path.route.map(t=>t.e)
				if(!supported(shaft,g.nodes,im))continue
				const mass=detached(ctx,ink,c,a,v,im,shaft)
				if(mass===undefined)continue
				for(const split of extra){
					const links=[]
					for(const t of ext){
						const allowed=new Set([t.line,split])
						const usable=e=>valid(e)&&e.lineIds.some(i=>allowed.has(i)&&hits(i,e))&&
							!c.paths.some(b=>b.edges.includes(e.id))&&!shaft.includes(e)
						const walk=route({...ink,valid:usable},split,a.tip,tip,new Set(c.parts.flatMap(p=>[p.cross,p.start])),allowed)
						if(!walk||walk.slice(0,-1).some(e=>ends(e).some(v=>path.vertices.includes(v)))||walk[0]!==t.first||!supported(walk,g.nodes,im))continue
						links.push({line:t.line,route:walk.map(e=>e.id),inside:unique(walk.flatMap(ends)).filter(i=>i!==tip&&i!==a.tip)})
					}
					if(links.length!==2||links[0].inside.some(i=>links[1].inside.includes(i)))continue
					const carriers=links.filter(t=>t.route.some(i=>{
						const e=edges.get(split).find(e=>e.id===i)
						return e&&hits(split,e)&&!e.lineIds.includes(t.line)
					}))
					out.push({mass,start:v,tip,line,split,links,carriers:carriers.map(t=>t.line),shaft:shaft.map(e=>e.id).sort((a,b)=>a-b)})
				}
			}
		}
	}
	return out
}
function groups(ctx,im){
	const ink=support(ctx,im)
	return interior(ctx,im).map(c=>({...c,extensions:c.parts.map(a=>terminal(ctx,ink,c,a,im))}))
}
// Promote only a unique third port. Do not assign the shared split
// primitive to a beam, or infer membership past the open boundary.
function proposals(ctx,im){
	const options=[]
	for(const c of groups(ctx,im)){
		if(c.extensions.flat().length!==1)continue
		const [third]=c.extensions.flat()
		if(c.parts.some(p=>p.mass===third.mass)||third.carriers.length!==2)continue
		const side=c.extensions.findIndex(es=>es.length)
		const blocked=new Set([...c.paths.flatMap(t=>t.inside),c.parts[1-side].tip])
		if(third.links.some(t=>t.inside.some(v=>blocked.has(v))))continue
		const parts=side?[...c.parts,third]:[third,...c.parts]
		const lines=[...parts.map(p=>p.line),...c.paths.map(t=>t.line),third.split]
		options.push({staff:c.staff,join:c.join,paths:c.paths,parts,lines})
	}
	return options.filter(c=>!options.some(d=>c!==d&&(c.lines.some(i=>d.lines.includes(i))||
		c.parts.some(p=>d.parts.some(q=>p.mass===q.mass||p.tip===q.tip)))))
}
module.exports={proposals}
