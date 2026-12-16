'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const ids=a=>a.map(e=>e.id).sort((a,b)=>a-b)
function sharedFaces(ctx,im){
	const {g,r,raw,isolated}=ctx
	const {byId,valid,ink}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const at=(i,p)=>g.nodes[i].x===p[0]&&g.nodes[i].y===p[1]
	const claimed=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const out=[]
	for(const t of r.signals){
		if(t.kind!=='umplere-ambiguă'||t.faces?.length!==2||t.heads?.length!==1||t.stems?.length!==1)continue
		const [head]=t.heads,[stem]=t.stems,h=r.heads.find(q=>q.id===head)
		const s=isolated.find(q=>q.id===stem)
		if(!h||!s||s.heads.length!==1||s.heads[0]!==head||h.stems.length!==1||h.stems[0]!==stem||s.staff!==h.staff||s.lineIds.length!==1||!s.headPoint||!s.freePoint)continue
		if(r.links.accidentalHead.some(q=>q.head===head)||r.signals.some(q=>q!==t&&(q.heads?.includes(head)||q.stems?.includes(stem))))continue
		const fs=t.faces.map(i=>g.faces[i]).sort((a,b)=>V(a)-V(b))
		if(fs.some(f=>f.boundary.masses.length!==1||!f.runs.length||f.runs.some(([y,x,z])=>im.v.subarray(y*im.width+x,y*im.width+z+1).some(Boolean))))continue
		const mass=fs[0].boundary.masses[0],m=g.masses[mass]
		if(fs[1].boundary.masses[0]!==mass||fs[0].boundary.edges.some(i=>fs[1].boundary.edges.includes(i)))continue
		if(r.symbols.some(z=>z.masses?.includes(mass))||!(V(fs[0])<V(m)&&V(m)<V(fs[1])))continue
		const inside=i=>m.nodes.includes(i),[line]=s.lineIds
		// Retain the path returning to a different port of the same mass.
		// A continuation leaving a terminal branch cannot close a rim.
		const arcs=fs.map(f=>f.boundary.edges.map(i=>byId.get(i)))
		const rims=arcs.map(es=>es.filter(e=>ends(e).some(i=>!inside(i))&&ends(e).every(i=>inside(i)||es.some(q=>q!==e&&ends(q).includes(i)))))
		const paths=rims.map(chain)
		if(paths.some(p=>!p||!inside(p[0])||!inside(p.at(-1))||p.slice(1,-1).some(i=>g.nodes[i].masses.length)))continue
		if(paths[0].some(i=>paths[1].includes(i))||rims.flat().some(e=>claimed.has(e.id)))continue
		const contacts=paths.map((path,k)=>[path[0],path.at(-1)].filter(i=>arcs[k].some(e=>ends(e).includes(i)&&ink(line).includes(e))))
		if(contacts.some(v=>v.length!==1))continue
		const ports=contacts.flat(),near=ports.findIndex(i=>at(i,s.headPoint))
		if(near<0)continue
		const far=ports[1-near],root=ports[near],pts=raw.get(line).points
		const tip=ink(line).flatMap(ends).find(i=>at(i,s.freePoint))
		if(tip==null||!((V(g.nodes[far])-V(g.nodes[root]))*(V(g.nodes[tip])-V(g.nodes[root]))<0))continue
		// The extracted carrier must really reach the other contact in
		// the original raster, even if its old stem interpretation ended early.
		const samples=pts.map(([x,y])=>({x,y})),lo=Math.min(V(g.nodes[far]),V(g.nodes[root])),hi=Math.max(V(g.nodes[far]),V(g.nodes[root]))
		const segment=pts.filter((_,i)=>V(samples[i])>=lo&&V(samples[i])<=hi)
		if(!segment.length||!valid([{a:far,b:root,points:segment}]))continue
		const runs=m.runs.map(([y,x,z])=>({a:far,b:root,points:[[x,y],[z,y]]}))
		if(!valid([...rims.flat(),...runs]))continue
		out.push({head,stem,staff:s.staff,proof:{mass,line,ports,near,tip,faces:fs.map(f=>f.id),rims:rims.map(ids)}})
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.head===c.head||t.stem===c.stem||t.proof.mass===c.proof.mass))).sort((a,b)=>a.head-b.head)
}
module.exports={sharedFaces}
