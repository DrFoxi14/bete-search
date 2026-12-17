'use strict'
const {pixels}=require('./gap-mass')
const {continuous}=require('./beam-sets')
// A mass may hide the middle of a sign. Do not infer a crossing or
// a connection from membership in that mass alone.
function tails(g,s,frame,im){
	if(!s.edges?.length)return
	const es=s.edges.map(i=>g.edges[i]),ms=(s.masses||[]).map(i=>g.masses[i])
	const ports=new Set(ms.flatMap(m=>m.nodes)),at=new Map()
	for(const e of es)for(const v of [e.a,e.b]){
		if(!at.has(v))at.set(v,[])
		at.get(v).push(e)
	}
	const tips=[...at.keys()].filter(v=>at.get(v).length===1&&!ports.has(v))
	if(tips.length!==2||tips.some(v=>g.nodes[v].kind!=='end'))return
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
	// Segmentation may have dropped a terminal edge. Check the full page,
	// including ports inside masses, before treating the pair as exhaustive.
	const selected=new Set(es)
	for(const e of g.edges){
		if(selected.has(e))continue
		if((at.has(e.a)||ports.has(e.a))&&g.nodes[e.b].kind==='end')return
		if((at.has(e.b)||ports.has(e.b))&&g.nodes[e.a].kind==='end')return
	}
	const extra=ms.map(m=>({a:es[0].a,b:es[0].a,points:pixels(m)}))
	if(!continuous([...es,...extra],g.nodes,im))return
	return {tips,roots,path:paths.get(b)}
}
function evidence({relations:r,res:{graph:g}},im){
	const out=[]
	for(const {symbol,head} of r.links.accidentalHead){
		const s=r.symbols.find(t=>t.id===symbol)
		if(!s||!r.heads.some(t=>t.id===head&&t.staff===s.staff))continue
		const proof=tails(g,s,r.frame,im)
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
module.exports={tails,evidence,review,project}
