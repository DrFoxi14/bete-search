'use strict'
const {enclosed}=require('./fill-ink')
const {supported}=require('./anchor-cycle')
const {ring}=require('./chord-rings')
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const same=(a,b)=>a.length===b.length&&new Set(a).size===a.length&&a.every(i=>b.includes(i))

// A face touching another mass needs its own return between two
// distinct ports of the owner, through at least one exterior vertex.
function independent(g,edges,f){
	const ms=f.boundary.masses
	if(ms.length!==1)return false
	const [owner]=ms,links=new Map(),ports=new Set()
	let contested=false
	for(const i of f.boundary.edges){
		const {a,b}=edges.get(i)
		if([a,b].some(v=>g.nodes[v].masses.some(j=>j!==owner))){
			contested=true
			continue
		}
		for(const v of [a,b]){
			if(g.nodes[v].masses.includes(owner))ports.add(v)
			if(!links.has(v))links.set(v,[])
			links.get(v).push(v===a?b:a)
		}
	}
	if(!contested)return true
	for(const start of ports){
		const seen=new Set(links.get(start).filter(v=>!ports.has(v)))
		for(const v of seen)for(const w of links.get(v)){
			if(ports.has(w)){
				if(w!==start)return true
			}else seen.add(w)
		}
	}
	return false
}

// Recover independent paper regions from a previously split contour.
// No head can use the same region as its neighbour.
function contours({r,g},im){
	const heads=new Map(r.heads.map(h=>[h.id,h]))
	const edges=new Map(g.edges.map(e=>[e.id,e]))
	const paths=ids=>ids.length&&ids.every(i=>edges.has(i)&&supported([edges.get(i)],g.nodes,im))
	const valid=id=>enclosed(g.faces[id],im)&&paths(g.faces[id].boundary.edges)
	const out=[]
	for(const s of r.stems){
		if(s.heads.length<2||new Set(s.heads).size!==s.heads.length)continue
		const hs=sorted(s.heads).map(i=>heads.get(i))
		if(!same(s.heads,r.links.headStem.filter(a=>a.stemId===s.id).map(a=>a.headId)))continue
		if(hs.some(h=>!h||!same(h.stems,[s.id])||!same(r.links.headStem.filter(a=>a.headId===h.id).map(a=>a.stemId),[s.id])||
			r.stems.some(q=>q!==s&&q.heads.includes(h.id))))continue
		const signals=r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.some(i=>s.heads.includes(i)))
		const anchors=hs.filter(h=>h.hollow===true)
		if(anchors.length!==1||!hs.every(h=>h.hollow||h.alternatives?.some(a=>a.fill==='gol')))continue
		const [anchor]=anchors
		const split=signals.filter(t=>t.kind==='contur-traversat'&&same(t.heads,[anchor.id])&&t.proof?.stem===s.id)
		const paired=signals.filter(t=>t.kind==='acord-pe-traseu'&&same(t.heads,s.heads))
		if(split.length+paired.length!==1)continue
		const parts=[],p=split[0]?.proof.proof
		if(p){
			if(!same(p.faces,anchor.faces||[])||!paths([...p.rim,...p.support,p.arm]))continue
			parts.push({head:anchor.id,faces:sorted(p.faces)})
		}else{
			const face=g.faces[anchor.face],mass=face?.boundary.masses[0]
			if(mass==null||!ring(g,mass,face,im))continue
			const mates=hs.filter(h=>h!==anchor&&h.face!=null&&h.face!==anchor.face&&ring(g,mass,g.faces[h.face],im))
			if(mates.length!==1||g.faces[mates[0].face].boundary.edges.some(i=>face.boundary.edges.includes(i)))continue
			parts.push({head:anchor.id,faces:[anchor.face]})
		}
		for(const h of hs.filter(h=>h!==anchor)){
			const candidates=sorted(h.alternatives.filter(a=>a.fill==='gol').flatMap(a=>a.faces||[]))
			if(!signals.some(t=>t.kind==='umplere-ambiguă'&&same(t.heads,[h.id])&&same(t.faces,candidates)))break
			let faces=candidates.filter(i=>g.faces[i]&&independent(g,edges,g.faces[i]))
			if(p?.other&&hs.length===2&&candidates.some(i=>p.faces.includes(i))){
				if(!p.other.every(i=>g.faces[i]?.boundary.masses.includes(p.mass)))break
				faces=sorted(p.other)
			}
			if(!faces.length||h.face!=null&&!faces.includes(h.face))break
			parts.push({head:h.id,faces,excluded:candidates.filter(i=>!faces.includes(i))})
		}
		const all=parts.flatMap(q=>q.faces)
		if(parts.length!==hs.length||new Set(all).size!==all.length||!all.every(valid))continue
		if(r.heads.some(h=>!s.heads.includes(h.id)&&[h.face,...h.faces||[],...h.alternatives?.flatMap(a=>a.faces||[])||[]].some(i=>all.includes(i))))continue
		const staffConflict=hs.some(h=>h.staff!==s.staff)
		out.push({stem:s.id,anchor:anchor.id,source:(split[0]||paired[0]).kind,parts,staffConflict})
	}
	return out.sort((a,b)=>a.stem-b.stem)
}
module.exports={contours}
