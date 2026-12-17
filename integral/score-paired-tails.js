'use strict'
const {pixels}=require('./gap-mass')
const {continuous}=require('./beam-sets')
// A mass may hide the middle of a sign. Do not infer a crossing or
// a connection from membership in that mass alone.
function rowsOf(r,s){
	const staff=r.staves?.find(t=>t.id===s.staff)
	return staff&&new Set(staff.rows.flatMap(t=>t.lineIds))
}
function tails(g,s,frame,im,rows){
	if(!s.edges?.length)return
	const es=s.edges.map(i=>g.edges[i]),ms=(s.masses||[]).map(i=>g.masses[i])
	const ports=new Set(ms.flatMap(m=>m.nodes)),at=new Map()
	for(const e of es)for(const v of [e.a,e.b]){
		if(!at.has(v))at.set(v,[])
		at.get(v).push(e)
	}
	const tips=[...at.keys()].filter(v=>at.get(v).length===1&&!ports.has(v))
	if(tips.length!==2)return require('./score-tail-cycle').cycle(g,s,frame,im,rows,es,at,tips)
	if(tips.some(v=>g.nodes[v].kind!=='end'))return
	const coord=([a,b])=>v=>a*g.nodes[v].x+b*g.nodes[v].y
	const U=coord(frame.d),V=coord(frame.n)
	tips.sort((a,b)=>V(a)-V(b))
	const [upper,lower]=tips
	const roots=tips.map(v=>{
		const [e]=at.get(v)
		return e.a+e.b-v
	})
	const [a,b]=roots
	if(!(U(upper)<U(lower)&&U(a)<U(b)&&V(a)<V(b)))return
	for(const v of at.keys())if(!tips.includes(v)&&!(V(upper)<V(v)&&V(v)<V(lower)))return
	const paths=new Map([[a,[]]])
	for(const [v,trail] of paths)for(const e of at.get(v)){
		const w=e.a+e.b-v
		if(!paths.has(w))paths.set(w,trail.concat(e.id))
	}
	if(paths.size!==at.size||ms.some(m=>!m.nodes.some(v=>paths.has(v))))return
	// Follow every outgoing incidence, including ports inside masses.
	// Only a continuation on the same staff can remain outside the sign.
	const selected=new Set(es)
	for(const e of g.edges){
		if(selected.has(e))continue
		if(!at.has(e.a)&&!ports.has(e.a)&&!at.has(e.b)&&!ports.has(e.b))continue
		if(g.nodes[e.a].kind==='end'||g.nodes[e.b].kind==='end'||!e.lineIds?.some(i=>rows?.has(i)))return
	}
	const extra=ms.map(m=>({a:es[0].a,b:es[0].a,points:pixels(m)}))
	if(!continuous([...es,...extra],g.nodes,im))return
	return {tips,roots,path:paths.get(b)}
}
// Inspect the subgraph induced by the observed endpoints. Never grow a
// new endpoint or borrow a staff continuation to complete the sign.
function adjacency(g){
	const out=g.nodes.map(()=>[])
	for(const e of g.edges)out[e.a].push(e)
	return out
}
function observe(g,s,frame,im,rows,out){
	const original=tails(g,s,frame,im,rows)
	if(original||!rows||!s.edges?.length)return original
	const nodes=new Set(s.edges.flatMap(i=>[g.edges[i].a,g.edges[i].b]))
	const restored=[]
	for(const v of nodes)for(const e of out[v]){
		if(e.a!==e.b&&nodes.has(e.b)&&!s.edges.includes(e.id)&&e.lineIds&&!e.lineIds.some(i=>rows.has(i)))restored.push(e.id)
	}
	if(!restored.length)return
	const proof=tails(g,{...s,edges:s.edges.concat(restored)},frame,im,rows)
	if(proof)return {...proof,restored}
}
function evidence({relations:r,res:{graph:g}},im){
	const out=[],index=adjacency(g)
	for(const {symbol,head} of r.links.accidentalHead){
		const s=r.symbols.find(t=>t.id===symbol)
		if(!s||!r.heads.some(t=>t.id===head&&t.staff===s.staff))continue
		const proof=observe(g,s,r.frame,im,rowsOf(r,s),index)
		if(proof)out.push({symbol,head,staff:s.staff,kind:'becar',...proof})
	}
	return out
}
function review(input,im){
	const claims=evidence(input,im).filter(q=>input.relations.symbols.some(s=>s.id===q.symbol&&s.kind==='becar-sau-diez'))
	return {claims,conditional:true,reconstructed:false}
}
function project(input,trial){
	if(!trial.claims.length)return input
	const r=input.relations,symbols=r.symbols.slice()
	for(const q of trial.claims){
		const i=symbols.findIndex(s=>s.id===q.symbol&&s.staff===q.staff)
		if(symbols[i]?.kind!=='becar-sau-diez'||q.kind!=='becar'||!q.path?.length||
			!r.links.accidentalHead.some(t=>t.symbol===q.symbol&&t.head===q.head))throw Error('Stale paired tails')
		symbols[i]={...symbols[i],kind:q.kind,hypothesis:true,pairedTails:q}
	}
	return {...input,relations:{...r,symbols}}
}
module.exports={adjacency,observe,rowsOf,tails,evidence,review,project}
