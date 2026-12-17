'use strict'
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const {path}=require('./ink-port-path')
const only=a=>a.length===1?a[0]:undefined
function candidates({relations:r,res},im){
	const g=res.graph,out=[]
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const xy=j=>[g.nodes[j].x,g.nodes[j].y].map(Math.round)
	const other=(e,v)=>e.a+e.b-v
	const on=(i,row)=>g.edges[i].lineIds.some(j=>row.lineIds.includes(j))
	for(const s of r.stems){
		if(s.heads.length!==2||!s.headPoint||!s.freePoint)continue
		const hs=s.heads.map(i=>r.heads.find(h=>h.id===i))
		if(!hs.every(h=>h?.staff===s.staff&&only(h.stems)===s.id))continue
		const start=only(g.nodes.filter(n=>n.x===s.headPoint[0]&&n.y===s.headPoint[1]))
		const end=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!start||!end)continue
		const a=only(g.masses.filter(m=>m.nodes.includes(start.id))),b=only(g.masses.filter(m=>m.nodes.includes(end.id)))
		if(!a||!b||a===b||a.holes||b.holes)continue
		const source=only(hs.filter(h=>h.x===a.x&&h.y===a.y)),h=only(hs.filter(t=>t!==source))
		if(!source||!h||!b.runs.some(([y,l,z])=>y===Math.round(h.y)&&l<=Math.round(h.x)&&Math.round(h.x)<=z))continue
		const sign=Math.sign(V(h)-V(source)),at=row=>row.a+row.b*U(h)
		const staves=r.staves.filter(t=>t.U0<U(h)&&U(h)<t.U1).sort((a,b)=>at(a.rows[0])-at(b.rows[0]))
		const i=staves.findIndex(t=>t.id===s.staff),adj=staves[i+sign]
		if(i<0||!sign||!adj)continue
		const near=sign>0?staves[i].rows.at(-1):staves[i].rows[0],far=sign>0?adj.rows[0]:adj.rows.at(-1)
		if(sign*(V(h)-at(near))<=0||sign*(at(far)-V(h))<=0)continue
		const origin=only(a.through.filter(pair=>pair.every(j=>on(j,near))))
		if(!origin)continue
		const pr=require('./pen-motifs').primitives(res)
		const shaft=g.edges.filter(e=>pr.edges.get(e.id).some(j=>s.lineIds.includes(j)))
		const chain=[],seen=new Set()
		let v=start.id
		while(v!==end.id&&!seen.has(v)){
			seen.add(v)
			const e=only(shaft.filter(e=>(e.a===v||e.b===v)&&!seen.has(other(e,v))&&
				(!chain.length||g.nodes[v].through.some(pair=>pair.includes(e.id)&&pair.includes(chain.at(-1))))))
			if(!e)break
			chain.push(e.id)
			v=other(e,v)
		}
		if(v!==end.id)continue
		const exits=[]
		for(const e of shaft){
			const port=only([e.a,e.b].filter(j=>b.nodes.includes(j)))
			if(port===undefined||chain.includes(e.id)||sign*(V(g.nodes[port])-V(h))<=0)continue
			const joint=g.nodes[other(e,port)]
			const crossing=only(joint.through.filter(pair=>pair.includes(e.id)&&pair.every(j=>shaft.includes(g.edges[j]))))
			const row=only(joint.through.filter(pair=>pair.every(j=>on(j,far))))
			if(crossing&&row&&crossing.every(j=>!row.includes(j)))exits.push({port,crossing,row})
		}
		const exit=only(exits)
		if(!exit)continue
		const route=path(im,r.frame,pixels(b).concat([xy(end.id),xy(exit.port)]),xy(end.id),xy(exit.port))
		const evidence=[...origin,...chain,...exit.crossing,...exit.row]
		if(!route||!evidence.every(j=>supported([g.edges[j]],g.nodes,im)))continue
		const arms=[]
		for(const j of b.nodes){
			if(!g.nodes[j].through.some(pair=>pair.every(i=>chain.includes(i))))continue
			const pair=pr.at.get(j).filter(e=>!chain.includes(e.id))
			if(pair.length!==2||!pair.every(e=>g.nodes[other(e,j)].degree===1&&supported([e],g.nodes,im)))continue
			if(pair.map(e=>U(g.nodes[other(e,j)])-U(h)).reduce((x,y)=>x*y)>=0)continue
			const strokes=pair.map(e=>only(r.unexplained.filter(t=>t.kind==='trăsătură'&&!t.class&&only(t.edges)===e.id)))
			if(strokes.every(Boolean))arms.push({edges:pair.map(e=>e.id),strokes:strokes.map(t=>t.id)})
		}
		out.push({head:h.id,arms,stem:s.id,source:source.id,staff:adj.id,original:s.staff,mass:b.id,
			route,evidence,chain,exit,origin})
	}
	return out
}
module.exports={candidates}
