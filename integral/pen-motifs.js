'use strict'
const {enclosed}=require('./fill-ink')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const key=p=>p.map(Math.round).join()
const other=(e,v)=>e.a+e.b-v
function primitives(res){
	const g=res.graph,at=new Map(),edges=new Map(),samples=new Map()
	for(const l of res.lines)samples.set(l.id,new Set(l.points.map(key)))
	for(const e of g.edges){
		for(const v of ends(e)){
			if(!at.has(v))at.set(v,[])
			at.get(v).push(e)
		}
		const inside=new Set()
		for(const p of e.points.slice(1,-1)){
			const hits=e.lineIds.filter(i=>samples.get(i)?.has(key(p)))
			if(hits.length===1)inside.add(hits[0])
		}
		const owners=inside.size?[...inside]:e.lineIds
		edges.set(e.id,owners)
	}
	return {at,edges}
}
function motifs(res,staff,im){
	const g=res.graph,{at,edges}=primitives(res)
	const rows=new Set(staff.flatMap(t=>t.rows.flatMap(row=>row.lineIds)))
	const mass=new Map(g.masses.map(m=>[m.id,m]))
	const nodes=new Map(g.nodes.map(n=>[n.id,n]))
	const faces=new Map()
	for(const f of g.faces)for(const id of f.boundary.edges){
		if(!faces.has(id))faces.set(id,[])
		faces.get(id).push(f)
	}
	const notes=[],pairs=[],flags=[]
	const byId=new Map(g.edges.map(e=>[e.id,e]))
	function cycle(f,last){
		if(last.a===last.b)return true
		const seen=new Set([last.a]),allowed=new Set(f.boundary.edges)
		for(const v of seen)for(const e of incident(v)){
			if(e!==last&&allowed.has(e.id))seen.add(other(e,v))
		}
		return seen.has(last.b)
	}
	const incident=v=>at.get(v)||[]
	const next=(v,e)=>{
		const branches=incident(v).filter(t=>t!==e)
		if(branches.length===1)return branches[0]
		const through=nodes.get(v).through.filter(p=>p.includes(e.id)).flat().filter(i=>i!==e.id)
		if(through.length===1)return branches.find(t=>t.id===through[0])
		const rest=branches.filter(t=>!nodes.get(v).through.flat().includes(t.id))
		if(rest.length===1)return rest[0]
		const peers=branches.filter(t=>edges.get(t.id).some(i=>edges.get(e.id).includes(i)&&!rows.has(i)))
		if(peers.length===1)return peers[0]
	}
	// Follow one primitive to its opposite terminal, through junctions
	// but never across an unobserved gap.
	for(const e of g.edges)for(const start of new Set(ends(e))){
		const n=nodes.get(start)
		const anchors=n.masses.map(i=>mass.get(i)).filter(Boolean)
		if(!anchors.length&&n.degree!==1)continue
		for(const line of edges.get(e.id)){
			if(rows.has(line))continue
			const route=[],visited=new Set([start])
			let v=start,t=e
			while(t&&edges.get(t.id).includes(line)){
				const w=other(t,v)
				if(visited.has(w))break
				visited.add(w)
				route.push(t)
				v=w
				t=next(v,t)
				if(anchors.length&&t&&edges.get(t.id).includes(line)&&edges.get(t.id).some(i=>i!==line&&!rows.has(i))&&!nodes.get(v).masses.length&&supported(route,g.nodes,im)){
					for(const m of anchors)notes.push({type:'mass',head:m.id,x:m.x,y:m.y,line,start,tip:v,edges:route.map(a=>a.id)})
				}
			}
			if(!route.length||!supported(route,g.nodes,im))continue
			const ids=route.map(a=>a.id)
			if(anchors.length){
				if(nodes.get(v).masses.length)continue
				for(const m of anchors)notes.push({type:'mass',head:m.id,x:m.x,y:m.y,line,start,tip:v,edges:ids})
			}else{
				if(nodes.get(v).masses.length)continue
				const fs=faces.get(ids.at(-1))||[]
				for(const f of fs)if(cycle(f,byId.get(ids.at(-1)))&&!f.boundary.edges.includes(ids[0])&&enclosed(f,im)){
					notes.push({type:'loop',head:f.id,x:f.x,y:f.y,line,start:v,tip:start,edges:[...ids].reverse()})
				}
			}
		}
	}
	const unique=notes.filter(a=>!notes.some(b=>a!==b&&a.type===b.type&&a.head===b.head&&a.line===b.line&&a.tip===b.tip&&b.edges.length>a.edges.length&&a.edges.every(i=>b.edges.includes(i))))
	const tips=new Map()
	for(const n of unique){
		if(!tips.has(n.tip))tips.set(n.tip,[])
		tips.get(n.tip).push(n)
	}
	for(const [i,n] of unique.entries()){
		if(n.type!=='mass')continue
		const from=incident(n.tip).find(t=>t.id===n.edges.at(-1))
		let v=n.tip,t=next(v,from)
		const route=[],seen=new Set(n.edges)
		while(t&&!seen.has(t.id)){
			seen.add(t.id)
			route.push(t)
			v=other(t,v)
			const peers=(tips.get(v)||[]).filter(q=>q.type==='mass'&&q.head!==n.head&&q.line!==n.line&&!q.edges.some(j=>seen.has(j)))
			if(peers.length){
				for(const q of peers)if(next(v,t)?.id===q.edges.at(-1)&&i<unique.indexOf(q)&&supported(route,g.nodes,im)){
					pairs.push({notes:[i,unique.indexOf(q)],edges:route.map(a=>a.id)})
				}
				break
			}
			if(nodes.get(v).masses.length)break
			if(nodes.get(v).degree===1){
				if(supported(route,g.nodes,im))flags.push({note:i,edges:route.map(a=>a.id)})
				break
			}
			t=next(v,t)
		}
	}
	return {notes:unique,pairs,flags}
}
module.exports={motifs,primitives}

// A reading is conditional on complete segmentation. Keep overlapping
// paths explicit, including a possible loop made by a flag and a row.
function readings({notes,pairs,flags}){
	const proposals=[]
	for(const [i,n] of notes.entries())proposals.push({kind:'note',notes:[i],edges:[...n.edges],base:null})
	for(const p of pairs)proposals.push({kind:'beam',notes:p.notes,edges:[...p.edges,...p.notes.flatMap(i=>notes[i].edges)],base:['1/2','1/2']})
	for(const f of flags)proposals.push({kind:'flag',notes:[f.note],edges:[...f.edges,...notes[f.note].edges],base:['1/2']})
	const byEdge=new Map()
	for(const [i,p] of proposals.entries())for(const e of p.edges){
		if(!byEdge.has(e))byEdge.set(e,new Set())
		byEdge.get(e).add(i)
	}
	return proposals.map((p,i)=>({...p,duration:null,conditional:true,
		shared:[...new Set(p.edges.flatMap(e=>[...byEdge.get(e)]))].filter(j=>j!==i).sort((a,b)=>a-b)}))
}
module.exports.readings=readings
