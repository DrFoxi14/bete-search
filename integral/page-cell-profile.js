'use strict'
const {search}=require('./paper-chord-search')
const {decode,rim}=require('./ink-paper-circuits')
const ends=e=>[e.a,e.b]
// Bipartite matching: a diagonal tip can witness only one side at a time.
function distinct(sides,used=new Set()){
	if(!sides.length)return true
	for(const i of sides[0])if(!used.has(i)&&distinct(sides.slice(1),new Set([...used,i])))return true
	return false
}
function surround(g,encoded,im,face,tips,U,V){
	if(tips.size<4)return
	const w=im.width
	const loop=decode(encoded[face].loops.find(t=>t.outer),w)
	const pixels=rim(loop,w)
	if(!pixels.every(k=>im.v[k])||loop.sides.some(s=>im.v[Math.floor(s/4)]))return
	const bounds=[U,V].flatMap(fn=>{
		let lo=Infinity,hi=-Infinity
		for(const k of pixels){
			const x=fn({x:k%w,y:Math.floor(k/w)})
			lo=Math.min(lo,x)
			hi=Math.max(hi,x)
		}
		return [[...tips].filter(i=>fn(g.nodes[i])<lo),[...tips].filter(i=>fn(g.nodes[i])>hi)]
	})
	if(distinct(bounds))return bounds
}
// A shape exemplar contributes no pitch, owner or key. Its own ink,
// including any shared mass, must connect the four terminal witnesses.
function exemplars(input,encoded,im,symbols,refs){
	const {relations:{frame:{d,n}},res:{graph:g}}=input
	const U=p=>p.x*d[0]+p.y*d[1],V=p=>p.x*n[0]+p.y*n[1]
	const out=[]
	for(const s of symbols){
		if(!['diez','becar','bemol'].includes(s.kind)||refs.some(t=>t.symbol===s.id))continue
		const es=s.edges.map(i=>g.edges[i])
		const tips=new Set(es.flatMap(ends).filter(i=>g.nodes[i].kind==='end'))
		if(tips.size<4)continue
		const masses=(s.masses||[]).map(i=>({a:es[0].a,b:es[0].a,points:require('./gap-mass').pixels(g.masses[i])}))
		if(!require('./beam-sets').continuous([...es,...masses],g.nodes,im))continue
		const faces=g.faces.filter(f=>f.boundary.edges.some(i=>s.edges.includes(i))&&surround(g,encoded,im,f.id,tips,U,V))
		if(faces.length)out.push({symbol:s.id,kind:s.kind,edges:s.edges,faces:faces.map(f=>f.id),tips:[...tips]})
	}
	return out
}
function observations({relations:r,res:{graph:g}},encoded,im){
	const at=g.nodes.map(()=>[])
	for(const e of g.edges)for(const i of ends(e))at[i].push(e)
	const {d,n}=r.frame,w=im.width
	const U=p=>p.x*d[0]+p.y*d[1],V=p=>p.x*n[0]+p.y*n[1]
	const out=[]
	for(const q of search(r,encoded,w).queries){
		const f=g.faces[q.face]
		if(f.boundary.masses.length)continue
		const roots=new Set(f.boundary.edges.flatMap(i=>ends(g.edges[i])))
		const tips=new Set()
		for(const v of roots)for(const e of at[v])for(const i of ends(e))if(g.nodes[i].kind==='end')tips.add(i)
		const bounds=surround(g,encoded,im,q.face,tips,U,V)
		if(!bounds)continue
		const edges=[...new Set([...f.boundary.edges,...[...tips].flatMap(i=>at[i].map(e=>e.id))])]
		if(!edges.every(i=>g.edges[i].points.every(([x,y])=>im.v[Math.round(y)*w+Math.round(x)])))continue
		const head=r.heads.find(h=>h.id===q.head)
		if([...tips].some(i=>U(g.nodes[i])>=U(head)))continue
		out.push({...q,edges,tips:[...tips].sort((a,b)=>a-b),bounds})
	}
	return out
}
function profile(input,encoded,im,omit=new Set()){
	const r=input.relations
	const symbols=r.symbols.filter(s=>!omit.has(s.id))
	const links=r.links.accidentalHead.filter(t=>!omit.has(t.symbol))
	const pool=observations(input,encoded,im),refs=[],open=[]
	for(const q of pool){
		const signs=symbols.filter(s=>s.edges?.some(i=>q.edges.includes(i)))
		const link=links.find(t=>t.head===q.head)
		if(!link&&!signs.length)open.push(q)
		if(signs.length!==1||signs[0].id!==link?.symbol||!['diez','becar','bemol'].includes(signs[0].kind))continue
		refs.push({...q,symbol:link.symbol,kind:signs[0].kind})
	}
	const shapes=refs.length?exemplars(input,encoded,im,symbols,refs):[]
	const claims=[]
	for(const q of open){
		const sources=corroborate(q,{refs,shapes})
		if(!sources)continue
		const siblings=open.filter(t=>t.head===q.head||t.edges.some(i=>q.edges.includes(i)))
		if(siblings.some(t=>t.head!==q.head||t.tips.join()!==q.tips.join())||siblings[0]!==q)continue
		claims.push({staff:q.staff,head:q.head,kind:sources[0].kind,faces:siblings.map(t=>t.face),
			edges:[...new Set(siblings.flatMap(t=>t.edges))],tips:q.tips,sources:[...new Set(sources.map(t=>t.symbol))]})
	}
	return {refs,shapes,open,claims,conditional:true,reconstructed:false}
}
function corroborate(q,{refs,shapes}){
	const anchors=refs.filter(t=>!t.edges.some(i=>q.edges.includes(i)))
	if(!anchors.length)return
	const sources=[...anchors,...shapes.filter(t=>!t.edges.some(i=>q.edges.includes(i)))]
	if(new Set(sources.map(t=>t.kind)).size!==1)return
	if(!anchors.some(a=>sources.some(b=>a.symbol!==b.symbol&&!a.edges.some(i=>b.edges.includes(i)))))return
	return sources
}
module.exports={distinct,observations,profile,corroborate}
