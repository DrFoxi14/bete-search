'use strict'
const {primitives}=require('./pen-motifs')
const {span}=require('./bridge-path')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function paths({res,relations:r},im,ambiguous=false){
	const g=res.graph,{edges}=primitives(res),out=[]
	const heads=new Map(r.heads.map(h=>[h.id,h]))
	const points=new Map()
	for(const n of g.nodes){
		const key=[n.x,n.y].join()
		points.set(key,points.has(key)?null:n.id)
	}
	function walk(t,a,b){
		if(a==null||b==null||a===b)return
		const route=span(g.edges.filter(e=>edges.get(e.id).some(i=>t.lineIds.includes(i))),[a,b])
		if(!route)return
		const ink=route.route.flatMap(u=>u.edges)
		if(supported(ink,g.nodes,im))return ink.map(e=>e.id)
	}
	const shafts=new Map()
	function shaft(s){
		if(shafts.has(s.id))return shafts.get(s.id)
		const first=points.get(s.headPoint?.join()),last=points.get(s.freePoint?.join())
		const path=walk(s,first,last)
		const result=path&&{first,last,path}
		shafts.set(s.id,result)
		return result
	}
	function reciprocal(s,b){
		return s&&s.heads.length&&s.heads.every(i=>{
			const h=heads.get(i)
			return h?.staff===s.staff&&only(h.stems)===s.id&&only(r.links.headStem.filter(t=>t.stemId===s.id&&t.headId===i))
		})&&s.beams.includes(b.id)&&only(r.links.beamStem.filter(t=>t.beamId===b.id&&t.stemId===s.id))
	}
	for(const s of r.stems){
		const disputed=s.heads.filter(i=>ambiguous?heads.get(i)?.alternatives?.some(a=>a.fill):heads.get(i)?.hollow===true)
		if(!disputed.length||!s.beams.length||!shaft(s))continue
		const a=shaft(s)
		for(const b of r.beams.filter(t=>t.stems.includes(s.id)&&t.stems.length>1)){
			if(!reciprocal(s,b)||b.optionalRung===s.id)continue
			for(const id of b.stems){
				const peer=r.stems.find(t=>t.id===id)
				if(peer===s||!reciprocal(peer,b)||s.staff!==peer.staff||!peer.heads.every(i=>heads.get(i).hollow===false||ambiguous&&heads.get(i).alternatives?.some(a=>a.fill)))continue
				const z=shaft(peer)
				if(!z)continue
				const bridge=walk(b,a.last,z.last)
				if(!bridge)continue
				const ids=[...a.path,...bridge,...z.path]
				if(new Set(ids).size!==ids.length||!supported(ids.map(i=>g.edges[i]),g.nodes,im))continue
				out.push({stem:s.id,heads:disputed,peer:id,beam:b.id,shaft:a.path,bridge,other:z.path})
			}
		}
	}
	return out
}
module.exports={paths}
