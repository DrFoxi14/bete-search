'use strict'
const {evidence}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
// Distinct edges joining the same vertices give the same incidence.
// All are retained and checked against the raster.
function incidence(ctx,im){
	const {g,r,edges,rows}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const U=s=>s.freePoint[0]*r.frame.d[0]+s.freePoint[1]*r.frame.d[1]
	const out=[]
	for(const group of r.beamGroups){
		const ss=group.map(i=>r.stems.find(s=>s.id===i))
		const bars=r.beams.filter(b=>b.stems.some(i=>group.includes(i)))
		if(bars.length!==2||ss.some(s=>!s?.freePoint||s.staff!==ss[0].staff||s.beamCount!==bars.length))continue
		const base=bars.find(b=>b.stems.length===group.length&&group.every(i=>b.stems.includes(i)))
		if(!base)continue
		const b=bars.find(t=>t!==base)
		if(b.stems.length<2||b.stems.length>=ss.length||b.lineIds.length!==1||!b.stems.every(i=>group.includes(i)))continue
		if(ss.some(s=>!s.beams.includes(base.id)||s.beams.includes(b.id)!==b.stems.includes(s.id)))continue
		const [line]=b.lineIds
		if(rows.has(line)||!ink(line).length||base.lineIds.includes(line))continue
		ss.sort((a,b)=>U(a)-U(b))
		if(ss.some((s,j)=>j&&U(s)===U(ss[j-1])))continue
		const arcs=new Map()
		for(const e of edges.get(line)){
			if(e.a===e.b||e.lineIds.some(i=>rows.has(i)))continue
			const key=ends(e).sort().join('/')
			if(!arcs.has(key))arcs.set(key,{ends:ends(e),es:[]})
			arcs.get(key).es.push(e)
		}
		const nodes=unique([...arcs.values()].flatMap(a=>a.ends))
		const gates=[],masses=[],anchors=[]
		for(const s of ss){
			const shaft=unique(s.lineIds.flatMap(i=>edges.get(i)))
			const tips=unique(shaft.flatMap(ends)).filter(v=>g.nodes[v].x===s.freePoint[0]&&g.nodes[v].y===s.freePoint[1])
			if(tips.length!==1)break
			const [tip]=tips
			let v=tip
			if(!nodes.includes(tip)){
				const shared=g.nodes[tip].masses.flatMap(i=>{
					const mass=g.masses[i]
					if(!mass.nodes.includes(tip)||incident[tip].length!==1||r.symbols.some(t=>t.masses?.includes(i)))return []
					return mass.nodes.filter(w=>nodes.includes(w)&&incident[w].length===1).map(w=>({mass,w}))
				})
				if(!shared.length&&!g.nodes[tip].masses.length){
					gates.push(null)
					continue
				}
				if(shared.length!==1)break
				const [{mass,w}]=shared,points=[]
				for(const [y,l,h] of mass.runs)for(let x=l;x<=h;x++)points.push([x,y])
				if(!points.length||!continuous([{a:tip,b:w,points}],g.nodes,im))break
				const other=unique(base.lineIds.flatMap(ink).flatMap(ends)).filter(j=>mass.nodes.includes(j))
				if(other.length!==1||other[0]===w)break
				masses.push({mass:mass.id,stem:s.id,tip,site:w,other:other[0]})
				v=w
			}
			const arms=shaft.filter(e=>ends(e).includes(tip)&&!ink(line).includes(e)&&s.lineIds.some(i=>ink(i).includes(e)))
			if(!arms.length)break
			anchors.push(...arms)
			gates.push(v)
		}
		if(gates.length!==ss.length||gates.slice(1,-1).includes(null))continue
		const sites=gates.filter(v=>v!==null),members=ss.filter((s,i)=>gates[i]!==null).map(s=>s.id)
		if(!b.stems.every(i=>members.includes(i))||members.length<=b.stems.length||unique(sites).length!==sites.length)continue
		const path=singlePath([...arcs.values()],sites[0],sites.at(-1))
		if(!path||sites.some((v,i)=>i&&path.vertices.indexOf(v)<=path.vertices.indexOf(sites[i-1])))continue
		const track=path.route.flatMap(a=>a.es)
		// Duplicated samples are not independent routes around a face.
		if(path.route.some(a=>unique(a.es.map(e=>e.points.map(p=>p.join(',')).sort().join('/'))).length!==a.es.length))continue
		if(!valid(track)||[...anchors,...track].some(e=>claimed.has(e.id))||anchors.some(e=>!valid([e])))continue
		if(sites.slice(1).some((v,i)=>!path.route.slice(path.vertices.indexOf(sites[i]),path.vertices.indexOf(v)).some(a=>a.es.some(e=>ink(line).includes(e)))))continue
		if(sites.slice(1,-1).some(v=>{
			const j=path.vertices.indexOf(v)
			return !g.nodes[v].through.some(pair=>[path.route[j-1],path.route[j]].every(a=>a.es.some(e=>pair.includes(e.id))))
		}))continue
		const added=members.filter(i=>!b.stems.includes(i))
		out.push({beam:b.id,base:base.id,stems:ss.map(s=>s.id),members,added,gates,masses,tracks:[ids(track)],lines:[[line]],bridges:ids(unique(anchors)),rowProof:[]})
	}
	return out
}
module.exports={incidence}
