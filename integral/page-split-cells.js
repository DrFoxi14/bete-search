'use strict'
const {boundaries,query}=require('./paper-chord-search')
const {rim,decode}=require('./ink-paper-circuits')
const {distinct,corroborate}=require('./page-cell-profile')
const {pixels}=require('./gap-mass')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
function pairs(g,cells){
	const index=new Map(),out=[]
	for(const c of cells){
		const {edges,masses}=g.faces[c.face].boundary
		const seen=new Set()
		for(const key of [...edges,...masses.map(i=>-1-i)]){
			if(!index.has(key))index.set(key,[])
			for(const a of index.get(key)){
				if(seen.has(a)||a.right<c.left||c.right<a.left)continue
				seen.add(a)
				out.push({face:[a.face,c.face],left:Math.min(a.left,c.left),right:Math.max(a.right,c.right),
					sides:[...a.sides,...c.sides]})
			}
			index.get(key).push(c)
		}
	}
	return out
}
function review(input,encoded,im,profile){
	const {res:{graph:g},relations:r}=input,w=im.width
	const cells=boundaries(r,encoded,w),single=query(r,cells,w).queries
	const candidates=query(r,pairs(g,cells),w).queries.filter(q=>!single.some(t=>t.head===q.head&&q.face.includes(t.face)))
	const at=g.nodes.map(()=>[]),open=[]
	for(const e of g.edges)for(const i of ends(e))at[i].push(e)
	const {d,n}=r.frame,U=p=>p.x*d[0]+p.y*d[1],V=p=>p.x*n[0]+p.y*n[1]
	for(const {face:faces,head,staff} of candidates){
		if(r.links.accidentalHead.some(q=>q.head===head))continue
		const masses=[...new Set(faces.flatMap(i=>g.faces[i].boundary.masses))]
		const core=[...new Set(faces.flatMap(i=>g.faces[i].boundary.edges))]
		const roots=new Set([...core.flatMap(i=>ends(g.edges[i])),...masses.flatMap(i=>g.masses[i].nodes)])
		const tips=[...new Set([...roots].flatMap(i=>at[i].flatMap(ends)))].filter(i=>g.nodes[i].kind==='end')
		const h=r.heads.find(t=>t.id===head)
		if(tips.length<4||tips.some(i=>U(g.nodes[i])>=U(h)))continue
		const edges=[...new Set([...core,...tips.flatMap(i=>at[i].map(e=>e.id))])]
		if(!edges.length||r.symbols.some(s=>s.edges?.some(i=>edges.includes(i))||s.masses?.some(i=>masses.includes(i))))continue
		const es=edges.map(i=>g.edges[i]),extra=masses.map(i=>({a:es[0].a,b:es[0].a,points:pixels(g.masses[i])}))
		if(!continuous([...es,...extra],g.nodes,im))continue
		if(!faces.every(i=>{
			const path=decode(encoded[i].loops.find(t=>t.outer),w)
			return rim(path,w).every(k=>im.v[k])&&path.sides.every(s=>!im.v[Math.floor(s/4)])
		}))continue
		const coords=faces.flatMap(i=>pixels(g.faces[i]).map(([x,y])=>({x,y})))
		const bounds=[U,V].flatMap(fn=>{
			let lo=Infinity,hi=-Infinity
			for(const p of coords){lo=Math.min(lo,fn(p));hi=Math.max(hi,fn(p))}
			return [tips.filter(i=>fn(g.nodes[i])<lo),tips.filter(i=>fn(g.nodes[i])>hi)]
		})
		if(!distinct(bounds))continue
		open.push({faces,head,staff,tips,edges,masses})
	}
	const claims=[]
	for(const q of open){
		if(open.some(t=>t!==q&&(t.head===q.head||t.edges.some(i=>q.edges.includes(i))||t.masses.some(i=>q.masses.includes(i)))))continue
		const sources=corroborate(q,profile)
		if(sources)claims.push({...q,kind:sources[0].kind,sources:[...new Set(sources.map(t=>t.symbol))]})
	}
	return {open,claims,conditional:true,reconstructed:false}
}
module.exports={pairs,review}
