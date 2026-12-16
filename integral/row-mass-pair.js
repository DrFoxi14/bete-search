'use strict'
const {evidence}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const ids=a=>[...new Set(a.map(e=>e.id))].sort((a,b)=>a-b)
function massPairs(ctx,im){
	const {g,r,isolated,rows}=ctx
	const {byId,incident,ink,valid}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const occupied=new Set(r.symbols.flatMap(q=>q.edges||[]))
	const out=[]
	for(const t of r.signals){
		if(t.kind!=='umplere-ambiguă'||t.faces?.length!==1||t.heads?.length!==1||t.stems?.length!==1)continue
		const [head]=t.heads,[stem]=t.stems,h=r.heads.find(q=>q.id===head)
		const s=isolated.find(q=>q.id===stem)
		if(!h||!s||s.heads.length!==1||s.heads[0]!==head||h.stems.length!==1||h.stems[0]!==stem||h.staff!==s.staff||!s.headPoint||!s.freePoint)continue
		const inner=g.faces[t.faces[0]]
		if(inner.boundary.masses.length!==1)continue
		const [mass]=inner.boundary.masses,m=g.masses[mass],inside=i=>m.nodes.includes(i)
		if(r.symbols.some(z=>z.masses?.includes(mass)))continue
		const starts=m.nodes.filter(i=>g.nodes[i].x===s.headPoint[0]&&g.nodes[i].y===s.headPoint[1])
		if(starts.length!==1)continue
		const [start]=starts
		const arms=incident[start].filter(e=>s.lineIds.some(j=>ink(j).includes(e))&&!ends(e).every(inside))
		if(arms.length!==1||incident[start].some(e=>e!==arms[0]&&ends(e).some(i=>!inside(i))))continue
		const [arm]=arms,tip=ends(arm).find(i=>i!==start)
		const staff=r.staves.find(q=>q.id===s.staff)
		const band=f=>staff.rows.filter(l=>V(f)>l.a+l.b*U(f)).length
		const labels=e=>e.lineIds.filter(i=>rows.get(i)?.startsWith(s.staff+'/')&&ink(i).includes(e)).map(i=>rows.get(i))
		const edges=inner.boundary.edges.map(i=>byId.get(i))
		for(const outer of g.faces){
			if(outer.boundary.masses.length||outer.boundary.edges.length!==2||!outer.boundary.edges.every(i=>inner.boundary.edges.includes(i)))continue
			const rim=outer.boundary.edges.map(i=>byId.get(i))
			const ports=ends(rim[0]).sort((a,b)=>U(g.nodes[a])-U(g.nodes[b]))
			if(ports[0]===ports[1]||!ports.every(i=>ends(rim[1]).includes(i)))continue
			const between=p=>U(g.nodes[ports[0]])<U(p)&&U(p)<U(g.nodes[ports[1]])
			if(!between(outer)||!between(inner))continue
			const direction=Math.sign(V(inner)-V(outer))
			if((V(h)-V(inner))*direction<=0||(V(g.nodes[tip])-V(h))*direction<=0)continue
			const levels=[...new Set(rim.flatMap(labels))]
			if(levels.length!==1||band(inner)-band(outer)!==direction)continue
			const [row]=levels
			if(Number(row.split('/')[1])!==Math.min(band(inner),band(outer)))continue
			const sides=ports.flatMap(v=>incident[v].filter(e=>!rim.includes(e)&&labels(e).includes(row)))
			if(sides.length!==2||!ports.every(v=>sides.some(e=>ends(e).includes(v))))continue
			const returns=ports.map(v=>edges.filter(e=>!rim.includes(e)&&!sides.includes(e)&&ends(e).includes(v)&&ends(e).some(i=>i!==v&&inside(i))))
			if(!returns.every(a=>a.length===1)||returns[0][0]===returns[1][0])continue
			const lower=g.faces.filter(f=>f!==inner&&f.boundary.masses.length===1&&f.boundary.masses[0]===mass&&between(f)&&(V(f)-V(h))*direction>0)
			const shared=lower.flatMap(f=>f.boundary.edges.filter(i=>lower.some(q=>q!==f&&q.boundary.edges.includes(i)))).map(i=>byId.get(i))
			const witnesses=[...new Set(shared.filter(e=>labels(e).some(l=>Number(l.split('/')[1])===Number(row.split('/')[1])+direction)))]
			if(witnesses.length!==1)continue
			const faces=[inner,outer,...lower.filter(f=>f.boundary.edges.includes(witnesses[0].id))]
			if(faces.length!==4||faces.some(f=>!f.runs.length||f.runs.some(([y,l,z])=>im.v.subarray(y*im.width+l,y*im.width+z+1).some(Boolean))))continue
			if(r.heads.some(q=>q!==h&&(faces.some(f=>q.face===f.id)||between(q)&&(V(q)-V(outer))*(V(q)-V(h))<=0)))continue
			const body=[...rim,...returns.flat(),...witnesses,arm]
			const runs=m.runs.map(([y,x,z])=>({a:start,b:start,points:[[x,y],[z,y]]}))
			if([...body,...sides].some(e=>occupied.has(e.id))||!valid([...body,...runs])||!valid([...body,...sides,...runs]))continue
			out.push({staff:h.staff,stem,proof:{mass,ports,faces:[outer.id,inner.id],other:ids(faces.slice(2)),rim:ids(body.filter(e=>e!==arm)),support:ids(sides),arm:arm.id,root:start,tip}})
		}
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.stem===c.stem||t.proof.mass===c.proof.mass))).sort((a,b)=>a.stem-b.stem)
}
module.exports={massPairs}
