'use strict'
const {pixels}=require('./gap-mass')
const {continuous}=require('./beam-sets')
const domain=['becar','diez']
const open='becar-sau-diez'
// Compare ordinal relations, never the spacing between successive ends.
// Keep ties explicit so an arbitrary node id cannot select a reading.
function order(points){
	const rank=(a,x)=>a.filter(v=>v<x).length
	const us=points.map(t=>t.u),vs=points.map(t=>t.v)
	return JSON.stringify(points.map(({u,v})=>[rank(us,u),rank(vs,v),Math.sign(v)])
		.sort((a,b)=>a[0]-b[0]||a[1]-b[1]))
}
function index(g){
	const at=g.nodes.map(()=>[])
	for(const e of g.edges)for(const v of [e.a,e.b])at[v].push(e)
	return at
}
function observe({relations:r,res:{graph:g}},im,at=index(g)){
	const coord=([a,b])=>p=>a*p.x+b*p.y
	const U=coord(r.frame.d),V=coord(r.frame.n),out=[]
	for(const {symbol,head} of r.links.accidentalHead){
		const s=r.symbols.find(t=>t.id===symbol)
		const h=r.heads.find(t=>t.id===head&&t.staff===s?.staff)
		if(!h||!s.edges?.length)continue
		const es=s.edges.map(i=>g.edges[i]),ms=(s.masses||[]).map(i=>g.masses[i])
		const extra=ms.map(m=>({a:es[0].a,b:es[0].a,points:pixels(m)}))
		if(!continuous([...es,...extra],g.nodes,im))continue
		const degree=new Map()
		for(const e of es)for(const v of [e.a,e.b])degree.set(v,(degree.get(v)||0)+1)
		if(![...degree.values()].some(n=>n>2))continue
		const staff=r.staves.find(t=>t.id===s.staff)
		if(!staff)continue
		const rows=new Set(staff.rows.flatMap(y=>y.lineIds))
		const sites=new Set([...degree.keys(),...ms.flatMap(m=>m.nodes)])
		if([...sites].some(v=>at[v].some(e=>!es.includes(e)&&
			(g.nodes[e.a+e.b-v].kind==='end'||!e.lineIds.some(i=>rows.has(i))))))continue
		const tips=[...degree.keys()].filter(v=>degree.get(v)===1&&!ms.some(m=>m.nodes.includes(v)))
		const points=tips.map(i=>({u:U(g.nodes[i]),v:V(g.nodes[i])-V(h)}))
		if(!points.some(p=>p.v<0)||!points.some(p=>p.v>0))continue
		const ink=new Set()
		for(const e of [...es,...extra])for(const [x,y] of [...e.points,...g.nodes[e.a].pixels,...g.nodes[e.b].pixels])
			ink.add(Math.round(x)+im.width*Math.round(y))
		out.push({symbol,head,staff:s.staff,kind:s.kind,tips,ink,code:order(points),
			turned:order(points.map(({u,v})=>({u:-u,v:-v}))),derived:!!s.proof?.sources?.length})
	}
	return out
}
function match(pool,q){
	const examples=pool.filter(t=>t.symbol!==q.symbol&&t.head!==q.head&&t.kind!==open&&
		(t.code===q.code||t.code===q.turned)&&![...t.ink].some(k=>q.ink.has(k)))
	const kinds=new Set(examples.map(t=>t.kind))
	if(kinds.size!==1)return
	const [kind]=kinds
	if(!domain.includes(kind))return
	const sources=examples.filter(t=>!t.derived).map(t=>t.symbol)
	if(!sources.length)return
	return {symbol:q.symbol,head:q.head,staff:q.staff,kind,tips:q.tips,code:q.code,sources}
}
function review(input,im){
	const pool=observe(input,im)
	const claims=pool.filter(t=>t.kind===open).map(t=>match(pool,t)).filter(Boolean)
	return {claims,conditional:true,reconstructed:false}
}
function project(input,trial){
	if(!trial.claims.length)return input
	const r=input.relations,symbols=r.symbols.slice()
	for(const q of trial.claims){
		const i=symbols.findIndex(s=>s.id===q.symbol&&s.staff===q.staff)
		if(symbols[i]?.kind!==open||!domain.includes(q.kind)||!q.sources.length||
			!r.links.accidentalHead.some(t=>t.symbol===q.symbol&&t.head===q.head)||
			!q.sources.every(id=>r.symbols.some(s=>s.id===id&&s.kind===q.kind)&&
				r.links.accidentalHead.some(t=>t.symbol===id&&t.head!==q.head)))throw Error('Stale sign order')
		symbols[i]={...symbols[i],kind:q.kind,hypothesis:true,signOrder:q}
	}
	return {...input,relations:{...r,symbols}}
}
module.exports={index,order,observe,match,review,project}
