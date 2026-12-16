'use strict'
const {boundary,exclusive}=require('./repeat-boundary')
const {joined}=require('./repeat-joined')
const {supported,sampled}=require('./anchor-cycle')
const {isolated}=require('./chord-dots')
const {detachedEdge}=require('./node-ink')
const {evidence}=require('./beam-lanes')
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
function onMiddleLine(g,m,row,im){
	if(m.holes||m.nodes.length!==1||m.through.length!==1)return false
	const n=g.nodes[m.nodes[0]]
	if(n.degree!==2||n.masses.length!==1||n.masses[0]!==m.id)return false
	const edges=g.edges.filter(e=>e.a===n.id||e.b===n.id)
	if(edges.length!==2||!edges.every(e=>m.through[0].includes(e.id)))return false
	if(!row.lineIds.some(id=>edges.every(e=>e.lineIds.includes(id))))return false
	const points=m.runs.flatMap(([y,l,z])=>Array.from({length:z-l+1},(_,i)=>[l+i,y]))
	return points.length&&supported(edges,g.nodes,im)&&
		supported(points.map(p=>({a:0,b:0,points:[p]})),[n],im)
}
function repeats(ctx,im){
	const {g,r}=ctx,{valid}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const masses=g.masses.filter(m=>isolated(m,im))
	const edges=g.edges.filter(e=>[e.a,e.b].every(v=>g.nodes[v].degree===1&&!g.nodes[v].masses.length))
	const out=[],cache=new Map()
	for(const a of r.barlines)for(const b of r.barlines){
		const shared=a.lineId===b.lineId
		if(shared?a.id>=b.id:a.U>=b.U)continue
		const common=sorted(a.staves.filter(s=>b.staves.includes(s)))
		if(!shared&&!common.length)continue
		if(shared){
			if(common.length||!a.staves.length||!b.staves.length)continue
			const line=ctx.raw.get(a.lineId)
			if(!line||line.gaps||!supported([{a:0,b:0,points:line.points}],[{pixels:[]}],im))continue
		}
		const all=sorted([...a.staves,...b.staves])
		const hs=r.heads.filter(h=>all.includes(h.staff))
		const bars=r.barlines.filter(q=>q!==a&&q!==b&&q.staves.some(i=>all.includes(i)))
		const between=u=>u>=Math.min(a.U,b.U)&&u<=Math.max(a.U,b.U)
		if(hs.some(h=>between(U(h)))||bars.some(q=>between(q.U)))continue
		const system=r.systems.find(s=>all.every(i=>s.staves.includes(i)))
		const extra=shared||!system?[]:system.staves.filter(s=>!all.includes(s))
		for(const side of ['before','after']){
			const pairs=[]
			if(shared&&[...hs.map(U),...bars.map(t=>t.U)].some(u=>side==='before'?u>a.U:u<a.U))continue
			for(const staff of sorted([...all,...extra])){
				const {rows}=r.staves.find(t=>t.id===staff)
				const band=p=>rows.filter(l=>V(p)>l.a+l.b*U(p)).length
				const center=(rows.length-1)/2
				const stops=[...r.heads.filter(h=>h.staff===staff).map(U),...r.barlines.filter(t=>t!==a&&t!==b&&t.staves.includes(staff)).map(t=>t.U)]
				const extended=extra.includes(staff)
				if(extended){
					if(stops.some(between))continue
					const crosses=bar=>{
						const line=ctx.raw.get(bar.lineId)
						if(!line||line.gaps||!supported([{a:0,b:0,points:line.points}],[{pixels:[]}],im))return false
						const bands=sampled(line).points.map(([x,y])=>band({x,y}))
						const lo=Math.min(bands[0],bands.at(-1)),hi=Math.max(bands[0],bands.at(-1))
						return lo<center&&hi>center+1&&bands.includes(center)&&bands.includes(center+1)
					}
					if(!crosses(a)||!crosses(b))continue
				}
				const first=shared&&!a.staves.includes(staff)?b.U:a.U
				const last=shared?first:b.U
				const left=side==='before'?Math.max(...stops.filter(u=>u<first)):last
				const right=side==='after'?Math.min(...stops.filter(u=>u>last)):first
				if(!Number.isFinite(left)||!Number.isFinite(right))continue
				const inside=p=>U(p)>left&&U(p)<right&&band(p)>0&&band(p)<rows.length
				const free=masses.filter(inside)
				if(!free.length)continue
				if(!shared&&!extended&&Number.isInteger(center)){
					for(const m of g.masses)if(m.nodes.length&&inside(m)&&onMiddleLine(g,m,rows[center],im))free.push(m)
				}
				for(const e of edges){
					if(!inside(g.nodes[e.a])||!inside(g.nodes[e.b])||!valid([e]))continue
					if(!cache.has(e.id))cache.set(e.id,detachedEdge(g,e,im))
					const m=cache.get(e.id)
					if(m&&inside(m))free.push(m)
				}
				const items=free.sort((p,q)=>side==='before'?U(q)-U(p):U(p)-U(q)).slice(0,2)
				if(items.length!==2)continue
				// Keep independent readings only when their entire ink precedes
				// the pair in the order towards the bar.
				const bounds=m=>m.runs.flatMap(([y,l,z])=>[U({x:l,y}),U({x:z,y})])
				const outside=free.filter(m=>!items.includes(m))
				if(outside.some(m=>m.sourceEdge!=null||
					!items.every(p=>side==='before'?Math.max(...bounds(m))<Math.min(...bounds(p)):Math.min(...bounds(m))>Math.max(...bounds(p)))||
					!r.signals.some(t=>t.kind==='punct-ambiguu'&&t.items?.length===1&&
						t.items[0].kind==='masă'&&t.items[0].id===m.id)))continue
				items.sort((p,q)=>band(p)-band(q))
				if(items.some((m,i)=>band(m)!==center+i||r.heads.some(h=>h.x===m.x&&h.y===m.y)))continue
				const attached=items.filter(m=>m.nodes.length)
				if(attached.length&&(!items.some(m=>!m.nodes.length&&m.sourceEdge==null)||attached.length!==1))continue
				const marks=items.map(m=>{
					if(m.sourceEdge==null)return {kind:'masă',id:m.id}
					const strokes=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.length===1&&u.edges[0]===m.sourceEdge)
					if(strokes.length===1)return {kind:'trăsătură',id:strokes[0].id,edge:m.sourceEdge}
				})
				if(marks.some(m=>!m||r.symbols.some(t=>m.kind==='masă'?t.masses?.includes(m.id):t.edges?.includes(m.edge))))continue
				const claims=r.signals.filter(t=>t.items?.some(i=>marks.some(m=>i.kind===m.kind&&i.id===m.id)))
				if((extended||shared||attached.length)&&claims.length)continue
				if(claims.some(t=>t.kind!=='punct-ambiguu'||t.items.length!==1))continue
				pairs.push({staff,extended,attached:attached.map(m=>m.id),marks,outside:sorted(outside.map(m=>m.id))})
			}
			if((shared?all:common).every(i=>pairs.some(p=>p.staff===i)))out.push({bars:[a.id,b.id],shared,side,pairs})
		}
	}
	const keys=t=>t.pairs.flatMap(p=>p.marks.map(m=>m.kind+'/'+m.id))
	const accepted=out.filter(t=>!out.some(q=>q!==t&&keys(q).some(k=>keys(t).includes(k)))).sort((a,b)=>a.bars[0]-b.bars[0]||a.side.localeCompare(b.side))
	for(const t of accepted){
		t.joined=joined(ctx,im,t,accepted,U,V)
		t.boundary=boundary(ctx,im,t,U,V)
	}
	exclusive(accepted)
	return accepted
}
module.exports={repeats}
