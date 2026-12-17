'use strict'
const {pixels}=require('./gap-mass')
const {continuous}=require('./beam-sets')
const {cells}=require('./score-grid-profile')
const ends=e=>[e.a,e.b]
// Contract shared ink only in a local incidence map. Retain the original
// attachment vertex at each port, even when both belong to the same mass.
function opposed(g,s,frame,im){
	const es=s.edges.map(i=>g.edges[i]),ms=(s.masses||[]).map(i=>g.masses[i])
	if(!es.length)return
	const extra=ms.map(m=>({a:es[0].a,b:es[0].a,points:pixels(m)}))
	if(!continuous([...es,...extra],g.nodes,im))return
	const port=new Map()
	for(const m of ms)for(const v of m.nodes){
		if(port.has(v))return
		port.set(v,-1-m.id)
	}
	const id=v=>port.get(v)??v
	const at=new Map()
	for(const e of es)for(const v of ends(e)){
		if(!at.has(id(v)))at.set(id(v),[])
		at.get(id(v)).push(e)
	}
	const reached=new Set([id(es[0].a)])
	for(const v of reached)for(const e of at.get(v))for(const w of ends(e))reached.add(id(w))
	if(reached.size!==at.size||ms.some(m=>!reached.has(-1-m.id)))return
	const core=new Set(es),queue=new Set([...at.keys()].filter(v=>v>=0&&at.get(v).length===1))
	for(const v of queue)for(const e of at.get(v))if(core.delete(e)){
		for(const w of ends(e).map(id))if(w>=0&&at.get(w).filter(a=>core.has(a)).length===1)queue.add(w)
	}
	const sites=new Set([...core].flatMap(e=>ends(e).map(id)).concat(ms.map(m=>-1-m.id)))
	if(!core.size||core.size<sites.size)return
	const {d,n}=frame
	const coord=(i,f)=>g.nodes[i].x*f[0]+g.nodes[i].y*f[1]
	const level=i=>coord(i,n)
	let lo=Infinity,hi=-Infinity
	for(const e of [...core,...extra])for(const [x,y] of e.points){
		const v=x*n[0]+y*n[1]
		lo=Math.min(lo,v)
		hi=Math.max(hi,v)
	}
	if(!(lo<hi))return
	const branches=[]
	for(const v of sites)for(const e of at.get(v))if(!core.has(e)){
		const root=ends(e).find(i=>id(i)===v)
		const seen=new Set([e.a+e.b-root])
		for(const k of seen)for(const t of at.get(k))for(const j of ends(t))if(!sites.has(id(j)))seen.add(j)
		const tips=[...seen].filter(i=>at.get(i).length===1)
		if(!tips.length)return
		branches.push({root,tips})
	}
	const roots=[...new Set(branches.map(t=>t.root))].sort((a,b)=>level(a)-level(b))
	if(roots.length!==2)return
	const [a,b]=roots
	if(level(a)>=level(b)||coord(a,d)>=coord(b,d))return
	const tips=v=>branches.filter(t=>t.root===v).flatMap(t=>t.tips)
	const upper=tips(a),lower=tips(b)
	if(branches.filter(t=>t.tips.some(i=>level(i)<lo)).length!==1||
		branches.filter(t=>t.tips.some(i=>level(i)>hi)).length!==1)return
	if(upper.some(i=>level(i)>=hi)||lower.some(i=>level(i)<=lo))return
	return {core:[...core].map(e=>e.id),roots,upper,lower}
}
function evidence(input,im){
	const {relations:r,res:{graph:g}}=input,pool=cells(input,im),out=[]
	for(const {symbol,head} of r.links.accidentalHead){
		const s=r.symbols.find(t=>t.id===symbol)
		if(!s?.edges?.length||!r.heads.some(t=>t.id===head&&t.staff===s.staff))continue
		const vertices=new Set(s.edges.flatMap(i=>ends(g.edges[i])))
		const faces=pool.filter(q=>q.signs.length===1&&q.signs[0]===s&&!q.via.length&&
			q.tips.every(i=>vertices.has(i))).map(q=>q.face)
		const tails=opposed(g,s,r.frame,im)
		if(!!tails===(faces.length>1))continue
		const proof=tails?{kind:'becar',tails}:{kind:'diez',faces}
		out.push({symbol,head,staff:s.staff,...proof})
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
		if(symbols[i]?.kind!=='becar-sau-diez'||!r.links.accidentalHead.some(t=>t.symbol===q.symbol&&t.head===q.head)||
			!['becar','diez'].includes(q.kind))throw Error('Stale sign ports')
		symbols[i]={...symbols[i],kind:q.kind,hypothesis:true,signPorts:q}
	}
	return {...input,relations:{...r,symbols}}
}
module.exports={opposed,evidence,review,project}
