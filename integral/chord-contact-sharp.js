'use strict'
const {cells}=require('./score-grid-profile')
const {supports}=require('./chord-ink-search')
const {forSigns}=require('./beam-head-staff')
const {distinct}=require('./page-cell-profile')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')

// One of the eight terminals ends in head ink. Match each of the
// remaining terminals once, including diagonal exits eligible on two sides.
function surround(tips,port,core,U,V){
	if(tips.length!==7||new Set(tips).size!==tips.length)return false
	for(const p of core){
		if(U(port)<=U(p))continue
		const left=tips.filter(t=>U(t)<U(p)),right=tips.filter(t=>U(t)>U(p))
		const above=tips.filter(t=>V(t)<V(p)),below=tips.filter(t=>V(t)>V(p))
		if(distinct([left,left,right,above,above,below,below]))return true
	}
	return false
}
// A graph port can lie outside the compact runs. Walk only toward the
// head within the rectangle spanned by the two observed sites.
function bridge(port,h,m,im){
	const w=im.width,px=Math.round(port.x),py=Math.round(port.y)
	const x=Math.round(h.x),y=Math.round(h.y)
	const dx=Math.sign(x-px),dy=Math.sign(y-py)
	const start=py*w+px
	if(!im.v[start])return
	const parents=new Map([[start,null]])
	for(const k of parents.keys()){
		const i=k%w,j=Math.floor(k/w)
		if(m.runs.some(([row,l,r])=>row===j&&l<=i&&i<=r)){
			const path=[]
			for(let t=k;t!==null;t=parents.get(t))path.push([t%w,Math.floor(t/w)])
			return path.reverse()
		}
		for(const [u,v] of [[dx,0],[0,dy],[dx,dy]]){
			if((i===x&&u)||(j===y&&v))continue
			const next=k+u+v*w
			if(im.v[next]&&!parents.has(next))parents.set(next,k)
		}
	}
}
function claims(input,im){
	const {res:{graph:g},relations}=input,{view:r}=forSigns(relations)
	const {d,n}=r.frame,U=p=>d[0]*p.x+d[1]*p.y,V=p=>n[0]*p.x+n[1]*p.y
	const ports=new Map(),groups=new Map()
	for(const [id,m] of supports(g,r))if(m){
		const h=r.heads.find(t=>t.id===id)
		for(const v of m.nodes)ports.set(v,ports.has(v)?null:{h,m})
	}
	const at=g.nodes.map(()=>[])
	for(const e of g.edges)for(const v of [e.a,e.b])at[v].push(e)
	for(const q of cells(input,im)){
		if(q.signs.length||q.masses.length||q.tips.length!==7)continue
		const sites=new Set(q.edges.flatMap(i=>[g.edges[i].a,g.edges[i].b]))
		const contacts=[]
		for(const v of sites)for(const e of at[v]){
			const w=e.a+e.b-v
			if(sites.has(w)||!ports.get(w))continue
			const {h,m}=ports.get(w)
			if(q.pts.some(p=>U(p)>=U(h))||q.core.some(p=>U(p)>=U(h)))continue
			const levels=q.core.map(V),lo=Math.min(...levels),hi=Math.max(...levels)
			if(!m.runs.some(([y,x,z])=>[x,z].some(x=>lo<V({x,y})&&V({x,y})<hi)))continue
			contacts.push({h,m,e,w})
		}
		if(contacts.length!==1)continue
		const [{h,m,e,w}]=contacts
		if(r.links.accidentalHead.some(t=>t.head===h.id)||r.symbols.some(t=>t.edges?.includes(e.id)))continue
		if(!surround(q.pts,g.nodes[w],q.core,U,V))continue
		const left=Math.min(...q.pts.map(U))
		if(r.heads.some(t=>t!==h&&t.staff===h.staff&&left<=U(t)&&U(t)<=U(g.nodes[w])))continue
		if(r.barlines.some(b=>{
			if(!b.staves.includes(h.staff))return false
			const span=Number.isFinite(b.U)?[b.U]:[U({x:b.x1,y:b.y1}),U({x:b.x2,y:b.y2})]
			return !span.every(Number.isFinite)||Math.min(...span)<=U(h)&&Math.max(...span)>=left
		}))continue
		const path=bridge(g.nodes[w],h,m,im)
		if(!path)continue
		const edges=[...q.edges,e.id]
		if(!continuous([...edges.map(i=>sampled(g.edges[i])),{a:w,b:w,points:pixels(m).concat(path)}],g.nodes,im))continue
		const tips=q.tips.slice().sort((a,b)=>a-b),key=[h.id,e.id,...tips].join('/')
		const proof=groups.get(key)||{head:h.id,stem:h.stems[0],staff:h.staff,mass:m.id,port:w,path,contact:e.id,tips,edges:[],faces:[]}
		proof.faces.push(q.face)
		proof.edges=[...new Set([...proof.edges,...edges])]
		groups.set(key,proof)
	}
	const all=[...groups.values()]
	return all.filter(q=>!all.some(t=>t!==q&&(t.head===q.head||t.edges.some(i=>q.edges.includes(i)))))
}
function review(input,im){
	return {claims:claims(input,im),conditional:true,reconstructed:false}
}
// Retain the full witness in the proof. Boundary edges can run out
// along a staff beyond the sign. Keep only the cycles and paths between
// the sign's terminals in the symbol's own edge inventory.
function body(g,proof){
	const terminals=new Set([...proof.tips,proof.port])
	const at=new Map()
	for(const i of proof.edges){
		const e=g.edges[i]
		for(const v of [e.a,e.b]){
			if(!at.has(v))at.set(v,new Set())
			at.get(v).add(i)
		}
	}
	const edges=new Set(proof.edges)
	const queue=new Set([...at.keys()].filter(v=>at.get(v).size===1))
	for(const v of queue){
		if(terminals.has(v)||at.get(v).size!==1)continue
		const [i]=at.get(v),e=g.edges[i],w=e.a+e.b-v
		if(w===v)continue
		edges.delete(i)
		at.get(w).delete(i)
		if(at.get(w).size===1)queue.add(w)
	}
	return [...edges]
}
function project(input,result,im){
	if(JSON.stringify(review(input,im))!==JSON.stringify(result))throw Error('Stale sharp contact')
	if(!result.claims.length)return input
	const r=input.relations,symbols=r.symbols.slice(),accidentalHead=r.links.accidentalHead.slice()
	let id=Math.max(-1,...symbols.map(t=>t.id))+1
	for(const proof of result.claims){
		const {head,staff}=proof,edges=body(input.res.graph,proof),symbol=id++,source='chord-contact-sharp'
		symbols.push({id:symbol,staff,kind:'diez',edges,masses:[],strokes:[],source,hypothesis:true,proof})
		accidentalHead.push({symbol,head,staff,source,contact:'port',hypothesis:true,proof})
	}
	return {...input,relations:{...r,symbols,links:{...r.links,accidentalHead}}}
}
module.exports={review,project,surround,bridge,body}
