'use strict'
const {primitives}=require('./pen-motifs')
const {enclosed}=require('./fill-ink')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const contour=require('./pen-whole-contour')
function candidates({res,relations:r},im,windows=null){
	const g=res.graph,{at}=primitives(res),out=[]
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const used=new Set([...r.stems,...r.beams,...r.barlines].flatMap(t=>t.lineIds||[]))
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1],V=p=>p[0]*r.frame.n[0]+p[1]*r.frame.n[1],xy=n=>[n.x,n.y]
	for(const f of g.faces){
		if(f.boundary.masses.length!==1||!enclosed(f,im))continue
		const m=g.masses[f.boundary.masses[0]]
		if(m.holes||m.nodes.length<2)continue
		if(windows&&!windows.some(([lo,hi])=>lo<U(xy(m))&&U(xy(m))<hi))continue
		const vs=new Set(m.nodes),es=new Set()
		for(const v of vs)for(const e of at.get(v)||[]){vs.add(e.a);vs.add(e.b);es.add(e)}
		if([...vs].some(v=>g.nodes[v].masses.some(i=>i!==m.id)))continue
		const all=[...es],pts=all.flatMap(e=>e.points)
		if(all.some(e=>reserved.has(e.id)||e.lineIds.some(i=>used.has(i))))continue
		if(!pts.length||!f.boundary.edges.every(i=>all.some(e=>e.id===i)))continue
		const xs=pts.map(U),ys=pts.map(V),x=U(xy(m))
		if(r.heads.some(h=>U(xy(h))>=Math.min(...xs)&&U(xy(h))<=Math.max(...xs)&&V(xy(h))>=Math.min(...ys)&&V(xy(h))<=Math.max(...ys)))continue
		const tails=[...vs].filter(i=>!g.nodes[i].masses.length&&at.get(i)?.length===1).map(i=>g.nodes[i])
		const ends=tails.filter(n=>!f.boundary.edges.includes(at.get(n.id)[0].id))
		if(!ends.some(n=>U(xy(n))<x)||!ends.some(n=>U(xy(n))>x))continue
		const above=[],below=[]
		for(const st of r.staves){
			const side=(p,row)=>V(p)-row.a-row.b*U(p)
			if(pts.every(p=>side(p,st.rows[0])<0))below.push(st.id)
			else if(pts.every(p=>side(p,st.rows.at(-1))>0))above.push(st.id)
		}
		if(above.length+below.length!==r.staves.length)continue
		const owners=[above.at(-1),below[0]].filter(i=>i!==undefined)
		const pixels=[]
		for(const [y,l,h] of m.runs)for(let x=l;x<=h;x++)pixels.push([x,y])
		if(ends.length!==2||!owners.length||!continuous([...all.map(sampled),{a:m.nodes[0],b:m.nodes[1],points:pixels}],g.nodes,im))continue
		const arms=ends.map(n=>r.unexplained.filter(t=>t.kind==='trăsătură'&&!t.class&&t.edges.includes(at.get(n.id)[0].id)&&
			t.edges.every(i=>all.some(e=>e.id===i))&&t.edges.some(i=>all.some(e=>e.id===i&&(m.nodes.includes(e.a)||m.nodes.includes(e.b))))))
		if(arms.some(t=>t.length!==1)||arms[0][0]===arms[1][0])continue
		const joints=[...vs].filter(i=>!g.nodes[i].masses.length&&at.get(i).length>2&&at.get(i).every(e=>f.boundary.edges.includes(e.id)))
		if(joints.length!==1)continue
		const [u,v]=xy(g.nodes[joints[0]])
		if(!im.v[Math.round(v)*im.width+Math.round(u)])continue
		out.push({x:u,y:v,staves:owners,joints,mass:m.id,strokes:arms.map(t=>t[0].id),faces:[f.id],edges:all.map(e=>e.id)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.mass===p.mass))
}
function apply(input,p){contour.apply(input,p,'pen-exterior-contour')}
module.exports={candidates,apply}
