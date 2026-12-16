'use strict'
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
const {isolated}=require('./chord-dots')

// Follow the same ink path through both staves. The order of spaces can
// run either way. A gap outside the witnessed interval is not evidence here.
function boundary(ctx,im,t,U,V){
	const {r,g,raw,edges,free}=ctx
	const bars=t.bars.map(i=>r.barlines.find(b=>b.id===i))
	const staves=t.pairs.map(p=>p.staff)
	const system=r.systems.find(s=>staves.every(i=>s.staves.includes(i)))
	const blank={outer:null,incomplete:[]}
	if(!system)return blank
	const rows=i=>r.staves.find(s=>s.id===i).rows
	const band=(i,p)=>rows(i).filter(l=>V(p)>l.a+l.b*U(p)).length
	function path(line,ids,whole){
		if(!line||line.gaps||line.closed)return
		const vertices=new Set(edges.get(line.id).flatMap(e=>[e.a,e.b]))
		const contacts=new Set(g.edges.filter(e=>vertices.has(e.a)||vertices.has(e.b)).flatMap(e=>e.lineIds))
		const points=sampled(line).points
		let first=points.length,last=-1
		for(const i of ids){
			const ls=rows(i),middle=ls[(ls.length-1)/2]
			if(!middle?.lineIds.some(j=>contacts.has(j)))return
			const crossed=new Set()
			for(const [k,[x,y]] of points.entries()){
				const b=band(i,{x,y})
				if(b<=0||b>=ls.length)continue
				crossed.add(b)
				if(!whole&&b!==(ls.length-1)/2&&b!==(ls.length+1)/2)continue
				first=Math.min(k,first)
				last=Math.max(k,last)
			}
			if(crossed.size!==ls.length-1)return
		}
		const part=whole?points:points.slice(first,last+1)
		if(!continuous([{a:0,b:0,points:part}],[{pixels:[]}],im))return
		const us=part.map(([x,y])=>U({x,y}))
		return {id:line.id,lo:Math.min(...us),hi:Math.max(...us)}
	}
	if(t.shared){
		const base=path(raw.get(bars[0].lineId),staves,true)
		if(!base)return blank
		const candidates=[]
		for(const l of raw.values()){
			if(!free(l.id)||!l.points.length)continue
			const beyond=([x,y])=>t.side==='before'?U({x,y})>base.hi:U({x,y})<base.lo
			if(!l.points.every(beyond))continue
			const es=edges.get(l.id)
			if(r.symbols.some(s=>s.lineIds?.includes(l.id)||es.some(e=>s.edges?.includes(e.id))))continue
			const strokes=r.unexplained.filter(s=>s.kind==='trăsătură'&&s.lineIds?.includes(l.id))
			if(r.signals.some(q=>q.items?.some(m=>strokes.some(s=>s.id===m.id&&s.kind===m.kind))))continue
			if(path(l,staves,true))candidates.push(l.id)
		}
		return {...blank,outer:candidates.length===1?candidates[0]:null}
	}
	const incomplete=[]
	for(const [k,i] of system.staves.entries()){
		if(staves.includes(i)||bars.some(b=>b.staves.includes(i)))continue
		const near=[system.staves[k-1],system.staves[k+1]].filter(j=>staves.includes(j))
		if(near.length!==1)continue
		const [a,b]=bars.map(q=>path(raw.get(q.lineId),[i,near[0]],false))
		if(!a||!b||a.hi>=b.lo)continue
		const stops=[...r.heads.filter(h=>h.staff===i).map(U),...r.barlines.filter(q=>q.staves.includes(i)).map(q=>q.U)]
		if(stops.some(u=>u>=a.lo&&u<=b.hi))continue
		const left=t.side==='before'?Math.max(...stops.filter(u=>u<a.lo)):b.hi
		const right=t.side==='before'?a.lo:Math.min(...stops.filter(u=>u>b.hi))
		if(!Number.isFinite(left)||!Number.isFinite(right))continue
		const mid=(rows(i).length-1)/2
		const marks=g.masses.filter(m=>left<U(m)&&U(m)<right&&[mid,mid+1].includes(band(i,m))&&isolated(m,im))
		if(marks.length!==1)continue
		const [m]=marks
		if(r.symbols.some(s=>s.masses?.includes(m.id))||r.signals.some(s=>s.items?.some(q=>q.kind==='masă'&&q.id===m.id)))continue
		incomplete.push({staff:i,neighbor:near[0],mass:m.id,space:band(i,m)})
	}
	return {...blank,incomplete}
}
// Resolve all conflicts against the same snapshot, including outer
// primitives that might be claimed by more than one terminal boundary.
function exclusive(records){
	const counts=new Map()
	function claim(k){counts.set(k,(counts.get(k)||0)+1)}
	for(const {pairs,boundary:{outer,incomplete}} of records){
		if(outer!=null)claim('line/'+outer)
		for(const p of pairs)for(const m of p.marks)if(m.kind==='masă')claim('mass/'+m.id)
		for(const m of incomplete)claim('mass/'+m.mass)
	}
	for(const {boundary:b} of records){
		if(b.outer!=null&&counts.get('line/'+b.outer)!==1)b.outer=null
		b.incomplete=b.incomplete.filter(m=>counts.get('mass/'+m.mass)===1)
	}
}
module.exports={boundary,exclusive}
