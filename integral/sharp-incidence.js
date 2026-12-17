'use strict'
// Strict witness. Four edge-disjoint paths, each crossing both members
// of the other family. A path must continue beyond both intersections.
// Use only the carrier IDs already observed on the symbol's edges.
function grid(g,sign){
	const byLine=new Map()
	for(const i of sign.edges){
		const e=g.edges[i]
		if(e.a===e.b)continue
		for(const id of e.lineIds){
			if(!byLine.has(id))byLine.set(id,new Map())
			const at=byLine.get(id)
			for(const v of [e.a,e.b]){
				if(!at.has(v))at.set(v,[])
				at.get(v).push(e)
			}
		}
	}
	const paths=[]
	for(const [id,at] of byLine){
		const seen=new Set()
		for(const [start,first] of at){
			if(first.length!==1||seen.has(start))continue
			const edges=[],sites=[]
			let v=start
			while(!seen.has(v)){
				sites.push(v)
				seen.add(v)
				const es=at.get(v)
				if(es.length>2)break
				const edge=es.find(t=>t.id!==edges.at(-1))
				if(!edge)break
				edges.push(edge.id)
				v=edge.a+edge.b-v
			}
			if(sites.length>=4&&at.get(v).length===1)paths.push({id,edges,sites})
		}
	}
	const disjoint=(a,b)=>a.id!==b.id&&!a.sites.some(i=>b.sites.includes(i))
	function cross(a,b){
		if(a.id===b.id||a.edges.some(i=>b.edges.includes(i)))return
		const meet=a.sites.filter(i=>b.sites.includes(i))
		if(meet.length!==1||[a,b].some(t=>t.sites[0]===meet[0]||t.sites.at(-1)===meet[0]))return
		return meet[0]
	}
	for(const [i,a] of paths.entries())for(const b of paths.slice(i+1)){
		if(!disjoint(a,b))continue
		const others=paths.filter(t=>cross(a,t)!==undefined&&cross(b,t)!==undefined)
		for(const [j,c] of others.entries())for(const d of others.slice(j+1)){
			if(!disjoint(c,d))continue
			const junctions=[cross(a,c),cross(a,d),cross(b,c),cross(b,d)]
			if(new Set(junctions).size===4)return {families:[[a,b],[c,d]],junctions}
		}
	}
}
// A separately inspectable certificate. Missing carriers do not refute
// a mark and this test alone cannot establish its musical owner.
function inspect({res:{graph:g},relations:r}){
	const out=[]
	for(const s of r.symbols){
		if(!s.edges?.length)continue
		const proof=grid(g,s)
		if(proof)out.push({symbol:s.id,kind:s.kind,proof})
	}
	return out
}
module.exports={grid,inspect}
// A cycle with four forks survives fragmentation of the original carriers.
// It does not assert which pair of edges continues a pen stroke.
function cycles(g){
	const at=g.nodes.map(()=>[])
	for(const e of g.edges)for(const v of [e.a,e.b])at[v].push(e)
	const out=[]
	for(const f of g.faces){
		const ids=new Set(f.boundary.edges)
		if(f.boundary.masses.length||!ids.size)continue
		const vertices=new Set([...ids].flatMap(i=>[g.edges[i].a,g.edges[i].b]))
		const forks=[],tips=new Set(),seen=new Set([vertices.values().next().value])
		for(const v of seen){
			const ring=at[v].filter(e=>ids.has(e.id))
			if(ring.length!==2){seen.clear();break}
			for(const e of ring)seen.add(e.a+e.b-v)
			if(at[v].length===2)continue
			if(at[v].length!==4){seen.clear();break}
			forks.push(v)
			for(const e of at[v])if(!ids.has(e.id)){
				const t=e.a+e.b-v
				if(!vertices.has(t)&&g.nodes[t].kind==='end')tips.add(t)
			}
		}
		if(seen.size===vertices.size&&forks.length===4&&tips.size===8&&
			[...vertices].every(v=>at[v].length===2||forks.includes(v)))
			out.push({face:f.id,forks,tips:[...tips]})
	}
	return out
}
module.exports.cycles=cycles
