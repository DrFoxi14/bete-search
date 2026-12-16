'use strict'
const {evidence,chain}=require('./beam-lanes')
const {routes}=require('./ink-route')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a+e.b-v
const unique=a=>[...new Set(a)]
function circuits(ctx,im){
	const {g,r,rows,free,isolated}=ctx
	const {byId,incident,ink,valid}=evidence(ctx,im),route=routes(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const at=(v,p)=>p&&g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
	const through=(v,a,b)=>g.nodes[v].through.some(pair=>pair.includes(a.id)&&pair.includes(b.id))
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const options=[]
	for(const anchor of isolated){
		if(!anchor.freePoint||anchor.heads.length!==1)continue
		const shaft=unique(anchor.lineIds.flatMap(ink)),staff=anchor.staff
		const tips=unique(shaft.flatMap(ends)).filter(v=>at(v,anchor.freePoint))
		if(tips.length!==1)continue
		const [tip]=tips
		for(const span of incident[tip]){
			const gate=other(span,tip)
			if(gate===tip||!shaft.includes(span)||!valid([span]))continue
			const short=span.lineIds.filter(i=>free(i)&&ink(i).length===1&&ink(i)[0]===span)
			if(short.length!==1)continue
			for(const line of span.lineIds.filter(free)){
				const path=route(line)
				if(!path)continue
				const vs=path.vertices.slice()
				if(vs.at(-1)===gate)vs.reverse()
				if(vs[0]!==gate||vs.includes(tip))continue
				const arm=path.edges.map(i=>byId.get(i))
				const first=arm.find(e=>ends(e).includes(gate))
				if(!first||arm.includes(span))continue
				const labels=e=>unique(e.lineIds.map(i=>rows.get(i)).filter(Boolean))
				const crossings=vs.slice(1,-1).filter(v=>incident[v].some(e=>!arm.includes(e)))
				if(!crossings.length||!crossings.every(v=>{
					const inside=incident[v].filter(e=>arm.includes(e)),outside=incident[v].filter(e=>!arm.includes(e))
					const sides=unique(outside.flatMap(labels))
					return inside.length===2&&through(v,...inside)&&outside.length===2&&through(v,...outside)&&
						sides.length===1&&sides[0].startsWith(staff+'/')&&outside.every(e=>labels(e).length&&valid([e]))
				}))continue
				const tail=vs.at(-1),extensions=incident[tail].filter(e=>!arm.includes(e)&&e.lineIds.includes(line))
				if(incident[tail].length!==2||extensions.length!==1)continue
				const [extension]=extensions,end=other(extension,tail)
				if(!valid([extension])||vs.includes(end))continue
				const sides=incident[end].filter(e=>labels(e).length),endRows=unique(sides.flatMap(labels))
				if(sides.length!==2||!through(end,...sides)||!valid(sides)||endRows.length!==1||!endRows[0].startsWith(staff+'/'))continue
				for(const start of incident[gate].filter(e=>through(gate,first,e))){
					for(const primary of start.lineIds.filter(i=>free(i)&&i!==line)){
						const track=ink(primary),nodes=chain(track)
						if(!nodes||!track.includes(start)||!valid(track)||track.includes(span)||track.some(e=>arm.includes(e)))continue
						if(nodes.at(-1)===gate)nodes.reverse()
						const leaf=nodes.at(-1)
						if(nodes[0]!==gate||nodes.includes(tip)||incident[leaf].length!==1||g.nodes[leaf].masses.length)continue
						const links=shaft.filter(e=>ends(e).includes(tip)&&nodes.slice(1,-1).includes(other(e,tip)))
						if(links.length!==1||!valid(links))continue
						const [link]=links,joint=other(link,tip),pass=incident[joint].filter(e=>track.includes(e))
						if(pass.length!==2||!through(joint,...pass))continue
						const sign=Math.sign(U(g.nodes[gate])-U(g.nodes[leaf]))
						const pos=v=>sign*U(g.nodes[v])
						if(!(pos(leaf)<pos(tip)&&pos(tip)<pos(joint)&&pos(joint)<pos(gate)))continue
						const ordered=r.stems.filter(s=>s.staff===staff&&s.freePoint).sort((a,b)=>sign*(U({x:a.freePoint[0],y:a.freePoint[1]})-U({x:b.freePoint[0],y:b.freePoint[1]})))
						const j=ordered.indexOf(anchor),outer=ordered[j-1],next=ordered[j+1]
						if(!outer||!isolated.includes(outer)||outer.heads.length!==1||!next)continue
						// A missing tip must not permit skipping its note.
						const heads=r.heads.filter(h=>h.staff===staff).sort((a,b)=>sign*(U(a)-U(b)))
						const k=heads.findIndex(h=>h.id===anchor.heads[0])
						if(k<1||heads[k-1].id!==outer.heads[0]||!next.heads.includes(heads[k+1]?.id))continue
						if(!(sign*U(heads[k-1])<sign*U(heads[k])&&sign*U(heads[k])<pos(end)))continue
						const terminals=unique(outer.lineIds.flatMap(ink).flatMap(ends)).filter(v=>at(v,outer.freePoint)&&incident[v].length===1&&!g.nodes[v].masses.length)
						if(terminals.length!==1||pos(terminals[0])>=pos(leaf)||!valid(incident[terminals[0]]))continue
						const bound=Math.min(sign*U(heads[k+1]),sign*U({x:next.freePoint[0],y:next.freePoint[1]}))
						if(!(pos(end)<bound&&pos(gate)<bound))continue
						const masses=g.masses.filter(m=>pos(end)<sign*U(m)&&sign*U(m)<bound&&m.nodes.length===2&&m.nodes.every(v=>incident[v].length===1&&g.nodes[v].masses.includes(m.id)))
						const eligible=masses.filter(m=>{
							const roads=m.nodes.flatMap(v=>incident[v]),row=unique(roads.flatMap(labels))
							if(row.length!==1||!row[0].startsWith(staff+'/')||row[0]===endRows[0]||!roads.every(e=>labels(e).length)||!roads.every(e=>valid([e])))return false
							const points=m.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
							return points.length&&continuous([{a:m.nodes[0],b:m.nodes[1],points}],g.nodes,im)
						})
						if(eligible.length!==1)continue
						const mass=eligible[0]
						if(r.symbols.some(s=>s.masses?.includes(mass.id))||r.signals.some(t=>t.items?.some(a=>a.kind==='masă'&&a.id===mass.id)))continue
						const all=[...arm,extension,...track,link,span]
						if(all.some(e=>claimed.has(e.id)))continue
						options.push({staff,anchor:anchor.id,outer:outer.id,tip,gate,end,joint,leaf,mass:mass.id,line,primary,secondary:short[0],
							shaft:[...path.edges,extension.id],tracks:[track.map(e=>e.id).sort((a,b)=>a-b),[span.id]],link:link.id,
							contacts:path.contacts,gap:{tip:terminals[0],leaf},crossings})
					}
				}
			}
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&([t.primary,t.secondary,t.line].some(i=>[c.primary,c.secondary,c.line].includes(i))||
		[t.anchor,t.outer].some(i=>[c.anchor,c.outer].includes(i))||t.mass===c.mass)))
}
module.exports={circuits}
