'use strict'
const {primitives}=require('./pen-motifs')
const {enclosed}=require('./fill-ink')
const {supported}=require('./anchor-cycle')
const xy=n=>[n.x,n.y]
const other=(e,v)=>e.a+e.b-v
function components({res,relations:r},im,onRow){
	const g=res.graph,{at,edges}=primitives(res),out=[],seen=new Set()
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	const V=p=>p[0]*r.frame.n[0]+p[1]*r.frame.n[1]
	const lines=new Set([...r.stems,...r.beams,...r.barlines].flatMap(t=>t.lineIds||[]).concat(onRow?[]:r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds))))
	const used=new Set(r.symbols.flatMap(t=>t.edges||[]))
	for(const [v,es] of at){
		if(seen.has(v)||es.length<3||g.nodes[v].masses.length)continue
		const vertices=new Set([v]),body=new Set()
		for(const i of vertices){
			for(const e of at.get(i)){
				body.add(e)
				vertices.add(other(e,i))
			}
		}
		for(const i of vertices)seen.add(i)
		const vs=[...vertices],all=[...body]
		if(vs.some(i=>g.nodes[i].masses.length&&(!onRow||at.get(i).length!==1))||all.some(e=>e.a===e.b||used.has(e.id)||edges.get(e.id).some(i=>lines.has(i))))continue
		const joints=vs.filter(i=>at.get(i).length>2).sort((a,b)=>U(xy(g.nodes[a]))-U(xy(g.nodes[b])))
		if(joints.length!==2)continue
		const [a,b]=joints,tails=vs.filter(i=>at.get(i).length===1).map(i=>at.get(i)[0])
		if(tails.length<1||tails.length>2||!tails.every(e=>joints.some(i=>[e.a,e.b].includes(i))))continue
		const u=U(xy(g.nodes[a])),w=U(xy(g.nodes[b]))
		if(u>=w||tails.some(e=>[e.a,e.b].includes(a)?U(xy(g.nodes[other(e,a)]))>=u:U(xy(g.nodes[other(e,b)]))<=w))continue
		if(tails.length===2&&!joints.every(i=>tails.some(e=>[e.a,e.b].includes(i))))continue
		const paths=[]
		for(const first of at.get(a).filter(e=>!tails.includes(e))){
			let i=other(first,a),last=first
			const path=[first]
			while(i!==a&&i!==b){
				last=at.get(i).find(e=>e!==last)
				path.push(last)
				i=other(last,i)
			}
			if(i===b)paths.push(path)
		}
		if(paths.flat().length+tails.length!==all.length||paths.length>3||paths.length<2||paths.length===2&&tails.length!==2)continue
		if(!supported(all,g.nodes,im))continue
		const faces=g.faces.filter(f=>f.boundary.edges.length&&f.boundary.edges.every(i=>all.some(e=>e.id===i))&&enclosed(f,im))
		if(faces.length!==paths.length-1)continue
		// At least one exposed end must independently carry the crossing trace.
		const carriers=[...new Set(tails.flatMap(e=>edges.get(e.id)))].filter(i=>tails.every(e=>e.lineIds.includes(i)))
		const crossings=paths.filter(path=>carriers.some(i=>path.every(e=>edges.get(e.id).includes(i))))
		if(!crossings.length)continue
		const points=(onRow?paths.flat():all).flatMap(e=>e.points)
		if(onRow){
			if(paths.length!==3||crossings.length!==1)continue
			const axis=[...tails,...crossings[0]]
			const owners=r.staves.flatMap(st=>st.rows.filter(row=>row.lineIds.some(i=>axis.every(e=>edges.get(e.id).includes(i)))).map(()=>st.id))
			if(owners.length!==1||!faces.every(f=>crossings[0].every(e=>f.boundary.edges.includes(e.id))))continue
			const xs=points.map(U),ys=points.map(V)
			if(r.heads.some(h=>U(xy(h))>=Math.min(...xs)&&U(xy(h))<=Math.max(...xs)&&V(xy(h))>=Math.min(...ys)&&V(xy(h))<=Math.max(...ys)))continue
			const [x,y]=xy(g.nodes[a])
			if(!im.v[Math.round(y)*im.width+Math.round(x)])continue
			out.push({x,y,staves:owners,joints,strokes:[],faces:faces.map(f=>f.id),edges:all.map(e=>e.id)})
			continue
		}
		const above=[],below=[]
		for(const st of r.staves){
			const side=(p,row)=>V(p)-row.a-row.b*U(p)
			if(points.every(p=>side(p,st.rows[0])<0))below.push(st.id)
			else if(points.every(p=>side(p,st.rows.at(-1))>0))above.push(st.id)
		}
		if(above.length+below.length!==r.staves.length)continue
		const staves=[above.at(-1),below[0]].filter(i=>i!==undefined)
		if(!staves.length)continue
		const xs=points.map(U),ys=points.map(V)
		if(r.heads.some(h=>U(xy(h))>=Math.min(...xs)&&U(xy(h))<=Math.max(...xs)&&V(xy(h))>=Math.min(...ys)&&V(xy(h))<=Math.max(...ys)))continue
		const [x,y]=xy(g.nodes[a])
		if(!im.v[Math.round(y)*im.width+Math.round(x)])continue
		const axis=crossings.length===1?[...crossings[0],...tails].map(e=>e.id):[]
		const ledger=axis.length?r.unexplained.filter(t=>t.kind==='trăsătură'&&!t.class&&t.edges.length&&t.edges.every(i=>axis.includes(i))):[]
		const strokes=axis.every(i=>ledger.some(t=>t.edges.includes(i)))?ledger.map(t=>t.id):[]
		out.push({x,y,staves,joints,strokes,faces:faces.map(f=>f.id),paths:paths.map(p=>p.map(e=>e.id)),tails:tails.map(e=>e.id),edges:all.map(e=>e.id)})
	}
	return out
}
function candidates(input,im){return components(input,im,false)}
function onRow(input,im){return components(input,im,true)}
function apply({relations:r},p,source='pen-whole-contour'){
	const id=1+Math.max(-1,...r.heads.map(q=>q.id))
	const staff=p.staves.length===1?p.staves[0]:null
	r.heads.push({id,x:p.x,y:p.y,staff,staves:p.staves,stems:[],size:[0,0],hollow:true,pos:null,
		duration:null,alternatives:[],hypothesis:true,source})
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&p.strokes.includes(t.id))
	const prior=structuredClone(strokes)
	for(const t of strokes){
		t.class='linie-suplimentară'
		t.ledgerHeads=[id]
		t.staves=p.staves
		t.hypothesis=true
	}
	r.signals.push({source,kind:'contur-ambiguu',heads:[id],stems:[],staves:p.staves,hypothesis:true,
		proof:p,prior,readings:['cap fără tijă','semn neatribuit']})
}
module.exports={candidates,apply,onRow}
