'use strict'
// Complementary connectivity: an 8-connected ink walk bounds 4-connected white.
function enclosed(es,nodes,im,face){
	const w=im.width,wall=new Set()
	for(const e of es)for(const [x,y] of [...e.points,...nodes[e.a].pixels,...nodes[e.b].pixels]){
		const k=Math.round(y)*w+Math.round(x)
		if(!im.v[k])return false
		wall.add(k)
	}
	const xs=[...wall].map(i=>i%w),ys=[...wall].map(i=>Math.floor(i/w))
	const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
	const [y0,x0]=face.runs[0],seen=new Set([y0*w+x0])
	for(const k of seen){
		const x=k%w,y=Math.floor(k/w)
		if(x<=left||x>=right||y<=top||y>=bottom||wall.has(k))return false
		for(const j of [k-1,k+1,k-w,k+w])if(!wall.has(j))seen.add(j)
	}
	for(const [y,a,b] of face.runs)for(let x=a;x<=b;x++){
		if(!seen.has(y*w+x)||im.v[y*w+x])return false
	}
	return true
}
function pockets({r,g,edges},im,changes){
	const out=[]
	for(const c of changes){
		if(!c.parts||!c.parts.every(p=>p.stems.length===2))continue
		const es=c.parts.flatMap(p=>edges.get(p.line))
		if(es.length!==2||new Set(es.flatMap(e=>[e.a,e.b])).size!==2)continue
		for(const id of c.parts[0].stems){
			const s=r.stems.find(t=>t.id===id)
			const hs=r.heads.filter(h=>s.heads.includes(h.id))
			if(!hs.some(h=>h.hollow===false))continue
			for(const h of hs.filter(h=>h.hollow===true&&h.stems.length===1&&h.stems[0]===id)){
				const faces=g.faces.filter(f=>f.runs.some(([y,a,b])=>Math.round(h.y)===y&&Math.round(h.x)>=a&&Math.round(h.x)<=b))
				if(faces.length!==1)continue
				const [f]=faces
				if(f.boundary.masses.length||!es.every(e=>f.boundary.edges.includes(e.id)))continue
				if(!enclosed(es,g.nodes,im,f)||es.some(e=>enclosed([e],g.nodes,im,f)))continue
				out.push({face:f.id,head:h,stem:id,edges:es.map(e=>e.id)})
			}
		}
	}
	return out
}
module.exports={enclosed,pockets}
