'use strict'
const {supported}=require('./anchor-cycle')
const {enclosed}=require('./fill-ink')
const other=(e,v)=>e.a+e.b-v
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,at=new Map(),faces=new Map(),out=[]
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	for(const e of g.edges)if(e.a!==e.b)for(const v of [e.a,e.b]){
		if(!at.has(v))at.set(v,[])
		at.get(v).push(e)
	}
	for(const f of g.faces)if(!f.boundary.masses.length)for(const i of f.boundary.edges){
		if(!faces.has(i))faces.set(i,[])
		faces.get(i).push(f)
	}
	const adjacent=v=>at.get(v)||[]
	const xy=n=>[n.x,n.y]
	const U=n=>n.x*r.frame.d[0]+n.y*r.frame.d[1]
	const V=n=>n.x*r.frame.n[0]+n.y*r.frame.n[1]
	const through=(v,a,b)=>g.nodes[v].through.some(pair=>pair.includes(a.id)&&pair.includes(b.id))
	// Trace the other side of a paper region, excluding the third
	// vertex of the intervening pocket. Stop on branching or a return.
	function ring(edge,start,end,exclude,gap){
		const rings=[]
		for(const f of faces.get(edge.id)||[]){
			if(f===gap)continue
			const live=new Set(f.boundary.edges.map(i=>g.edges[i]).filter(e=>e.a!==e.b&&e.a!==exclude&&e.b!==exclude))
			let changed=true
			while(changed){
				changed=false
				for(const e of live)if([e.a,e.b].some(v=>adjacent(v).filter(t=>live.has(t)).length<2)){
					live.delete(e)
					changed=true
				}
			}
			if(!live.has(edge))continue
			const seen=new Set([start]),path=[]
			let v=start
			while(v!==end){
				const e=only(adjacent(v).filter(t=>t!==edge&&live.has(t)&&
					other(t,v)!==exclude&&!seen.has(other(t,v))))
				if(!e)break
				path.push(e)
				v=other(e,v)
				seen.add(v)
			}
			if(v!==end||!enclosed(f,im))continue
			rings.push({face:f.id,x:f.x,y:f.y,edges:[edge.id,...path.map(e=>e.id)],nodes:[...seen]})
		}
		return only(rings)
	}
	for(const s of r.stems){
		const h=r.heads.find(t=>t.id===only(s.heads))
		if(!h?.hollow||h.staff!==s.staff||only(h.stems)!==s.id||!s.freePoint||s.beams.length)continue
		const root=only(g.nodes.filter(n=>xy(n).join()===s.freePoint.join()))
		if(!root||root.masses.length)continue
		const v=root.id,shaft=only(adjacent(v).filter(e=>e.lineIds.some(i=>s.lineIds.includes(i))))
		if(!shaft)continue
		const sign=Math.sign(V(root)-V(h)),D=n=>sign*V(n)
		for(const side of adjacent(v)){
			const u=other(side,v)
			if(side===shaft||D(g.nodes[u])<=D(root))continue
			for(const a of adjacent(v)){
				if(a===side||a===shaft)continue
				const w=other(a,v)
				if(w===u||g.nodes[u].masses.length||g.nodes[w].masses.length)continue
				const b=only(adjacent(u).filter(e=>other(e,u)===w))
				if(!b)continue
				const gap=only((faces.get(side.id)||[]).filter(f=>[a,b].every(e=>f.boundary.edges.includes(e.id))&&enclosed(f,im)))
				if(!gap)continue
				const near=ring(a,v,w,u,gap),far=ring(b,u,w,v,gap)
				if(!near||!far||near.nodes.some(i=>i!==w&&far.nodes.includes(i)))continue
				if(!through(u,side,g.edges[far.edges[1]])||!through(w,b,g.edges[far.edges.at(-1)]))continue
				if(!(D(h)<D(near)&&D(near)<D(gap)&&D(gap)<D(far)))continue
				if((U(near)-U(root))*(U(far)-U(g.nodes[u]))<=0)continue
				const evidence=[shaft.id,side.id,...near.edges,...far.edges]
				if(evidence.some(i=>reserved.has(i))||!supported(evidence.map(i=>g.edges[i]),g.nodes,im))continue
				out.push({staff:s.staff,stem:s.id,anchor:h.id,root:v,gap:gap.id,evidence,parts:[near,far]})
			}
		}
	}
	return out.filter(q=>!out.some(t=>q!==t&&(t.stem===q.stem||q.evidence.some(i=>t.evidence.includes(i)))))
}
module.exports={candidates}
