'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {enclosed}=require('./fill-ink')
const contour=require('./pen-whole-contour')
const xy=n=>[n.x,n.y]
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im,windows=null){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	const V=p=>p[0]*r.frame.n[0]+p[1]*r.frame.n[1]
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const used=new Set([...r.stems,...r.beams,...r.barlines].flatMap(t=>t.lineIds||[]))
	const joints=[...at.keys()].filter(v=>at.get(v).length===3&&!g.nodes[v].masses.length)
	const chains=new Map()
	for(const v of joints){
		const paths=[]
		for(const e of at.get(v)){
			let w=other(e,v),last=e
			const path=[e]
			while(at.get(w).length===2&&!g.nodes[w].masses.length){
				last=at.get(w).find(q=>q!==last)
				path.push(last)
				w=other(last,w)
			}
			paths.push({w,path})
		}
		chains.set(v,paths)
	}
	const starts=windows?joints.filter(v=>{
		const u=U(xy(g.nodes[v]))
		return windows.some(([lo,hi])=>lo<u&&u<hi)
	}):joints
	for(const a of starts)for(const ab of chains.get(a)){
		const b=ab.w
		if(b===a||!chains.has(b))continue
		for(const bc of chains.get(b)){
			const c=bc.w
			if(c===a||c===b||!chains.has(c))continue
			for(const cd of chains.get(c)){
				const d=cd.w
				if([a,b,c].includes(d)||!chains.has(d))continue
				const da=chains.get(d).find(t=>t.w===a)
				if(!da)continue
				const vertices=[a,b,c,d]
				const us=vertices.map(i=>U(xy(g.nodes[i])))
				if(us[0]>=us[1]||us[3]>=us[2])continue
				const body=[...ab.path,...bc.path,...cd.path,...da.path]
				if(body.some(e=>reserved.has(e.id)||edges.get(e.id).some(i=>used.has(i))))continue
				const outer=vertices.map(v=>at.get(v).find(e=>!body.includes(e)))
				if(outer.some(e=>!e)||new Set(outer).size!==4)continue
				const row=v=>edges.get(outer[v].id)
				const owners=r.staves.flatMap(st=>st.rows.flatMap((q,i)=>{
					const next=st.rows[i+1]
					return next&&q.lineIds.some(k=>row(0).includes(k)&&row(1).includes(k))&&
						next.lineIds.some(k=>row(2).includes(k)&&row(3).includes(k))?[st.id]:[]
				}))
				if(owners.length!==1)continue
				const turns=vertices.map(v=>g.nodes[v].through.some(ids=>ids.every(i=>body.some(e=>e.id===i))))
				if(!(turns[0]&&turns[1]||turns[2]&&turns[3]))continue
				const face=g.faces.filter(f=>body.every(e=>f.boundary.edges.includes(e.id))&&enclosed(f,im))
				if(face.length!==1||!supported([...body,...outer],g.nodes,im))continue
				const pts=body.flatMap(e=>e.points),xs=pts.map(U),ys=pts.map(V)
				if(r.heads.some(h=>U(xy(h))>=Math.min(...xs)&&U(xy(h))<=Math.max(...xs)&&V(xy(h))>=Math.min(...ys)&&V(xy(h))<=Math.max(...ys)))continue
				const [x,y]=xy(g.nodes[a])
				if(!im.v[Math.round(y)*im.width+Math.round(x)])continue
				out.push({x,y,staves:owners,joints:vertices,strokes:[],faces:[face[0].id],edges:[...body,...outer].map(e=>e.id)})
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.joints.some(v=>q.joints.includes(v))))
}
function apply(input,p){contour.apply(input,p,'pen-space-contour')}
module.exports={candidates,apply}
