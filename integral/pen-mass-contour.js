'use strict'
const {primitives}=require('./pen-motifs')
const {enclosed}=require('./fill-ink')
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
const contour=require('./pen-whole-contour')
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	const V=p=>p[0]*r.frame.n[0]+p[1]*r.frame.n[1]
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const used=new Set([...r.stems,...r.beams,...r.barlines].flatMap(t=>t.lineIds||[]))
	function trace(v,e){
		const path=[e]
		let w=other(e,v)
		while(at.get(w).length===2&&!g.nodes[w].masses.length){
			e=at.get(w).find(q=>q!==e)
			path.push(e)
			w=other(e,w)
		}
		return {w,path}
	}
	for(const m of g.masses){
		if(m.holes||m.nodes.length!==2||!m.nodes.every(i=>at.get(i)?.length===1&&g.nodes[i].masses.length===1))continue
		const arms=m.nodes.map(i=>trace(i,at.get(i)[0])).sort((a,b)=>U(xy(g.nodes[a.w]))-U(xy(g.nodes[b.w])))
		const joints=arms.map(t=>t.w),[a,b]=joints
		if(a===b||joints.some(i=>at.get(i).length!==4||g.nodes[i].masses.length))continue
		const upper=arms.flatMap(t=>t.path)
		const paths=at.get(a).filter(e=>!upper.includes(e)).map(e=>trace(a,e)).filter(t=>t.w===b)
		if(paths.length!==2)continue
		const body=[...upper,...paths.flatMap(t=>t.path)]
		const tails=joints.map(i=>at.get(i).find(e=>!body.includes(e)))
		if(tails.some(e=>!e)||tails[0]===tails[1])continue
		const owners=r.staves.flatMap(st=>st.rows.flatMap(row=>paths.flatMap(t=>row.lineIds.some(i=>
			[...tails,...t.path].every(e=>edges.get(e.id).includes(i)))?[{staff:st.id,axis:t.path}]:[])))
		if(owners.length!==1)continue
		const {staff,axis}=owners[0]
		const all=[...body,...tails]
		if(all.some(e=>reserved.has(e.id)||edges.get(e.id).some(i=>used.has(i))))continue
		const faces=g.faces.filter(f=>f.boundary.edges.every(i=>all.some(e=>e.id===i))&&axis.every(e=>f.boundary.edges.includes(e.id))&&enclosed(f,im))
		if(faces.length!==2||!faces.some(f=>f.boundary.masses.includes(m.id)&&upper.every(e=>f.boundary.edges.includes(e.id))))continue
		if(!body.every(e=>faces.some(f=>f.boundary.edges.includes(e.id))))continue
		const pixels=[]
		for(const [y,l,h] of m.runs)for(let x=l;x<=h;x++)pixels.push([x,y])
		if(!continuous([...all.map(sampled),{a:m.nodes[0],b:m.nodes[1],points:pixels}],g.nodes,im))continue
		const pts=body.flatMap(e=>e.points).concat(pixels,joints.flatMap(i=>g.nodes[i].pixels)),xs=pts.map(U),ys=pts.map(V)
		if(r.heads.some(h=>U(xy(h))>=Math.min(...xs)&&U(xy(h))<=Math.max(...xs)&&V(xy(h))>=Math.min(...ys)&&V(xy(h))<=Math.max(...ys)))continue
		const [x,y]=xy(g.nodes[a])
		if(!im.v[Math.round(y)*im.width+Math.round(x)])continue
		out.push({x,y,staves:[staff],joints,mass:m.id,strokes:[],faces:faces.map(f=>f.id),edges:all.map(e=>e.id)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.joints.some(v=>q.joints.includes(v))))
}
function apply(input,p){contour.apply(input,p,'pen-mass-contour')}
module.exports={candidates,apply}
