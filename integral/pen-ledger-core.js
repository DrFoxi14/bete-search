'use strict'
const {primitives}=require('./pen-motifs')
const {join}=require('./pen-shaft-path')
const {sampled,supported}=require('./anchor-cycle')
const other=(e,v)=>e.a+e.b-v
function trace(g,im,at,left,right){
	const prev=new Map([[left,null]])
	for(const v of prev.keys()){
		if(v===right)break
		for(const e of at.get(v)){
			const w=other(e,v)
			if(!prev.has(w))prev.set(w,e)
		}
	}
	if(!prev.has(right))return null
	const path=[]
	for(let v=right;v!==left;){
		const e=prev.get(v)
		path.unshift(e)
		v=other(e,v)
	}
	let current=left
	const pixels=[]
	for(const e of path){
		const pts=sampled(e).points.map(p=>p.map(Math.round))
		if(e.b===current)pts.reverse()
		if(!pts.length)return null
		if(pixels.length){
			const bridge=join(pixels.at(-1),pts[0],g.nodes[current],im)
			if(!bridge)return null
			pixels.push(...bridge)
		}
		for(const p of pts)if(!pixels.length||p[0]!==pixels.at(-1)[0]||p[1]!==pixels.at(-1)[1])pixels.push(p)
		current=other(e,current)
	}
	return {edges:path.map(e=>e.id),pixels}
}
function candidates(input,im,graph=primitives(input.res)){
	const {res,relations:r}=input,g=res.graph,{at,edges}=graph
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const used=new Set([...r.unexplained,...r.symbols].flatMap(t=>t.edges||[]))
	const out=[]
	for(const h of r.heads){
		const s=r.staves.find(t=>t.id===h.staff)
		if(!s||h.stems.length!==1||r.unexplained.some(t=>t.ledgerHeads?.includes(h.id)))continue
		const shaft=r.stems.find(t=>t.id===h.stems[0])
		if(shaft?.staff!==s.id||!shaft.heads.includes(h.id))continue
		const side=V(h)<s.rows[0].a+U(h)*s.rows[0].b?-1:V(h)>s.rows.at(-1).a+U(h)*s.rows.at(-1).b?1:0
		if(!side)continue
		const row=side<0?s.rows[0]:s.rows.at(-1)
		const D=p=>side*(V(p)-row.a-U(p)*row.b)
		if(!shaft.freePoint||!shaft.headPoint)continue
		const point=([x,y])=>({x,y})
		if(D(point(shaft.freePoint))>0)continue
		const x=Math.round(h.x),y=Math.round(h.y),start=y*im.width+x
		if(x<0||x>=im.width||y<0||y>=im.height||!im.v[start])continue
		const component=new Set([start])
		let open=false
		for(const k of component){
			const x=k%im.width,y=Math.floor(k/im.width)
			if(D({x,y})<=0){open=true;break}
			for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
				const t=j*im.width+i
				if(i>=0&&i<im.width&&im.v[t])component.add(t)
			}
		}
		if(open)continue
		const inside=p=>component.has(Math.round(p.y)*im.width+Math.round(p.x))
		if(inside(point(shaft.headPoint))||r.heads.some(t=>t!==h&&inside(t)))continue
		const nodes=g.nodes.filter(inside)
		if(nodes.some(t=>t.masses.length))continue
		const es=[...new Set(nodes.flatMap(t=>at.get(t.id)||[]))]
		if(!es.length||es.some(e=>used.has(e.id))||!supported(es,g.nodes,im))continue
		const tips=nodes.filter(t=>at.get(t.id)?.length===1)
		const joints=nodes.filter(t=>at.get(t.id)?.length>2)
		if(!joints.length||es.length!==nodes.length-1||tips.length<3)continue
		tips.sort((a,b)=>U(a)-U(b))
		const l=tips[0],z=tips.at(-1)
		if(![h,...nodes.filter(t=>t!==l&&t!==z)].every(t=>U(l)<U(t)&&U(t)<U(z)))continue
		const route=trace(g,im,at,l.id,z.id)
		if(!route||!route.pixels.every(([i,j])=>component.has(j*im.width+i)))continue
		const through=joints.every(t=>{
			const pair=at.get(t.id).filter(e=>route.edges.includes(e.id))
			return pair.length===2&&t.through.some(ids=>pair.every(e=>ids.includes(e.id)))
		})
		const common=edges.get(route.edges[0]).filter(i=>route.edges.every(id=>edges.get(id).includes(i)))
		if(!through&&!common.length)continue
		out.push({head:h.id,staff:s.id,stem:shaft.id,side,tips:[l.id,z.id],component:es.map(e=>e.id),through,common,...route})
	}
	return out
}
module.exports={candidates,trace}
