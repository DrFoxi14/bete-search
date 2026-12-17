'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {enclosed}=require('./fill-ink')
const contour=require('./pen-whole-contour')
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=contour.onRow({res,relations:r},im)
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	const V=p=>p[0]*r.frame.n[0]+p[1]*r.frame.n[1]
	const used=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const lines=new Set([...r.stems,...r.beams,...r.barlines].flatMap(t=>t.lineIds||[]).concat(r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds))))
	for(const f of g.faces){
		if(f.boundary.edges.length!==2||!enclosed(f,im))continue
		const pair=f.boundary.edges.map(i=>g.edges[i])
		const {a,b}=pair[0]
		if(a===b||pair[0]===pair[1]||![pair[1].a,pair[1].b].every(v=>v===a||v===b))continue
		if(![a,b].every(v=>at.get(v).length===3&&!g.nodes[v].masses.length&&g.nodes[v].through.some(ids=>pair.every(e=>ids.includes(e.id)))))continue
		const sides=[a,b].map(v=>at.get(v).find(e=>!pair.includes(e)))
		if(sides[0]===sides[1]||[...sides,...pair].some(e=>used.has(e.id)))continue
		if(!edges.get(pair[0].id).some(i=>!lines.has(i)&&edges.get(pair[1].id).includes(i)))continue
		const rows=r.staves.flatMap(st=>st.rows.filter(row=>row.lineIds.some(i=>sides.every(e=>edges.get(e.id).includes(i)))).map(row=>st.id))
		if(rows.length!==1||!supported([...sides,...pair],g.nodes,im))continue
		const us=[other(sides[0],a),a,b,other(sides[1],b)].map(v=>U(xy(g.nodes[v])))
		if(!us.slice(1).every((u,i)=>(u-us[i])*(us[2]-us[1])>0))continue
		const pts=pair.flatMap(e=>e.points),xs=pts.map(U),ys=pts.map(V)
		if(r.heads.some(h=>U(xy(h))>=Math.min(...xs)&&U(xy(h))<=Math.max(...xs)&&V(xy(h))>=Math.min(...ys)&&V(xy(h))<=Math.max(...ys)))continue
		const [x,y]=xy(g.nodes[us[1]<us[2]?a:b])
		if(!im.v[Math.round(y)*im.width+Math.round(x)])continue
		out.push({x,y,staves:rows,joints:[a,b],faces:[f.id],edges:[...pair,...sides].map(e=>e.id),strokes:[]})
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.joints.some(v=>q.joints.includes(v))))
}
function apply(input,p){contour.apply(input,p,'pen-row-contour')}
module.exports={candidates,apply}
