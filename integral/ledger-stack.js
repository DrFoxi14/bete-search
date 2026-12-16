'use strict'
const {supported}=require('./anchor-cycle')
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
const key=p=>p.map(Math.round).join()
function stacks(ctx,im){
	const {g,r,rows,free,raw}=ctx
	const {incident,byId,ink,valid,strokes}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const u=i=>U(g.nodes[i]),v=i=>V(g.nodes[i])
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const available=strokes.filter(t=>!t.edges.some(i=>claimed.has(i)))
	const floats=available.filter(t=>!t.class&&t.edges.length===1).map(t=>byId.get(t.edges[0]))
		.filter(e=>ends(e).every(i=>incident[i].length===1&&!g.nodes[i].masses.length)&&
			e.lineIds.some(i=>free(i)&&ink(i).includes(e))&&valid([e]))
	const spans=(e,x)=>(u(e.a)-x)*(u(e.b)-x)<0
	const masses=r.unexplained.filter(t=>t.kind==='masă'&&!t.class&&!t.staves.length&&!t.touches.heads.length&&!t.touches.stems.length)
		.map(t=>g.masses[t.id]).filter(m=>!r.symbols.some(s=>s.masses?.includes(m.id))&&!r.signals.some(s=>s.masses?.includes(m.id)||
			s.items?.some(t=>t.kind==='masă'&&t.id===m.id))&&!r.heads.some(h=>h.x===m.x&&h.y===m.y))
	// Follow each arm until the first peer or a competing continuation.
	function routes(bar,departures,tip,peers){
		if(departures.length!==2)return
		const routes=[],targets=[]
		const targetAt=v=>peers.find(s=>s.freePoint[0]===g.nodes[v].x&&s.freePoint[1]===g.nodes[v].y)
		for(const first of departures){
			let edge=first,v=tip
			const used=[]
			while(!used.includes(edge)){
				used.push(edge)
				v=other(edge,v)
				const target=targetAt(v)
				if(target){
					targets.push(target)
					break
				}
				const next=incident[v].filter(e=>e!==edge&&e.lineIds.some(i=>bar.lineIds.includes(i))&&
					!e.lineIds.some(i=>rows.has(i))&&!claimed.has(e.id))
				const direct=next.filter(e=>targetAt(other(e,v)))
				if(next.length!==1&&direct.length!==1)return
				edge=direct[0]||next[0]
			}
			if(!valid(used))return
			routes.push(ids(used))
		}
		if(targets.length!==2||targets[0]!==targets[1]||targets[0].beamCount!==routes.length)return
		if(routes[0].some(i=>routes[1].includes(i)))return
		return routes.sort((a,b)=>a[0]-b[0])
	}
	const options=[]
	for(const t of available){
		if(t.touches.beams.length!==1||t.touches.stems.length||t.touches.heads.length||t.touches.barlines.length)continue
		const base=r.beams.find(b=>b.id===t.touches.beams[0])
		if(!base||!base.stems.length)continue
		const groups=r.beamGroups.filter(a=>base.stems.every(i=>a.includes(i)))
		if(groups.length!==1)continue
		const [group]=groups,peers=r.stems.filter(s=>group.includes(s.id))
		if(!peers.length||peers.some(s=>!s.freePoint||s.staff!==peers[0].staff))continue
		const staff=peers[0].staff
		if(!t.staves.includes(staff))continue
		const es=t.edges.map(i=>byId.get(i)),path=chain(es)
		if(!path||path.length<3||path.some(i=>g.nodes[i].masses.length)||!valid(es))continue
		const lines=es[0].lineIds.filter(i=>free(i)&&es.every(e=>ink(i).includes(e)))
		if(lines.length!==1)continue
		const [line]=lines
		const bars=r.beams.filter(b=>b.stems.some(i=>group.includes(i)))
		const supports=bars.map(b=>[...new Set(b.lineIds.flatMap(ink))].filter(e=>!es.includes(e)))
		for(const vs of [path,[...path].reverse()]){
			const start=vs[0],tip=vs.at(-1),dir=Math.sign(v(start)-v(tip))
			if(!dir||!supports.some(a=>a.some(e=>ends(e).includes(tip))))continue
			const contacts=supports.map(a=>a.filter(e=>vs.some(i=>ends(e).includes(i))))
			if(contacts.some(a=>!a.length||a.some(e=>ends(e).includes(start))))continue
			if(!valid([...es,...contacts.flat()]))continue
			const paths=bars.length===1?routes(base,contacts[0],tip,peers):contacts.map(ids)
			if(!paths||contacts.flat().some(e=>claimed.has(e.id)))continue
			const outer=peers.map(s=>Math.sign(U({x:s.freePoint[0],y:s.freePoint[1]})-u(tip)))
			if(!outer[0]||outer.some(k=>k!==outer[0]))continue
			const extra=incident[start].filter(e=>!es.includes(e)&&e.lineIds.includes(line)&&incident[other(e,start)].length===1)
			if(incident[start].length!==1&&(extra.length!==1||!valid(extra)||!available.some(a=>a.edges.includes(extra[0].id))))continue
			const leaf=extra.length?other(extra[0],start):start
			const paired=vs.slice(1,-1).filter(i=>{
				const across=incident[i].filter(e=>es.includes(e))
				const side=incident[i].filter(e=>!es.includes(e)&&e.lineIds.some(l=>rows.get(l)?.startsWith(staff+'/')))
				const pair=a=>a.length===2&&g.nodes[i].through?.some(p=>a.every(e=>p.includes(e.id)))
				return pair(across)&&pair(side)&&valid(side)
			})
			if(!paired.length)continue
			const samples=raw.get(line).points
			const visits=i=>{
				const pixels=new Set(es.find(e=>ends(e).includes(i)).points.map(key))
				return samples.flatMap((p,j)=>pixels.has(key(p))?[j]:[])
			}
			const a=visits(start),b=visits(tip)
			if(!a.length||!b.length||a.at(-1)>=b[0]&&b.at(-1)>=a[0])continue
			const segment=[samples[0],samples.at(-1)]
			if(a[0]>b[0])segment.reverse()
			const rails=floats.filter(e=>spans(e,u(leaf))&&ends(e).every(i=>dir*(v(i)-v(leaf))>0))
			for(const m of masses){
				if(dir*(V(m)-v(leaf))<=0)continue
				const center=st=>st.rows[Math.floor(st.rows.length/2)]
				if(r.staves.some(st=>{
					const row=center(st),y=row.a+row.b*U(m)
					return (V(m)-y)*(v(leaf)-y)<=0
				}))continue
				const stack=rails.filter(e=>spans(e,U(m))&&ends(e).every(i=>dir*(V(m)-v(i))>0))
				if(stack.length<2)continue
				const ordered=stack.map(e=>ends(e).map(i=>dir*v(i)).sort((a,b)=>a-b)).sort((a,b)=>a[0]-b[0])
				if(ordered.some((a,i)=>i&&a[0]<=ordered[i-1][1]))continue
				if(!supported(m.runs.map(([y,x,z])=>({a:0,b:0,points:[[x,y],[z,y]]})),[{pixels:[]}],im))continue
				options.push({staff,line,segment,mass:m.id,leaf,tip,shaft:ids([...es,...extra]),paired,ledgers:ids(stack),
					beams:bars.map(b=>b.id),paths,contacts:contacts.map(ids)})
			}
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.mass===c.mass||t.line===c.line||t.ledgers.some(i=>c.ledgers.includes(i)))))
}
module.exports={stacks}
