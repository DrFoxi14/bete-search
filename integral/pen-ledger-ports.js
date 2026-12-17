'use strict'
const {path}=require('./ink-port-path')
const {pixels}=require('./gap-mass')
const {supported}=require('./anchor-cycle')
const {primitives}=require('./pen-motifs')
function candidates(input,im,graph=primitives(input.res),single=false){
	const {res,relations:r}=input,g=res.graph,{at}=graph
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const exterior=(s,p)=>V(p)<s.rows[0].a+s.rows[0].b*U(p)?-1:V(p)>s.rows.at(-1).a+s.rows.at(-1).b*U(p)?1:0
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const used=new Set(r.signals.flatMap(s=>s.items?.filter(t=>t.kind==='trăsătură').map(t=>t.id)||[]))
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length&&t.assignedStem==null&&
		(!t.class||t.class==='linie-suplimentară')&&t.touches?.heads.length===1&&
		!['rows','beams','barlines','stems'].some(k=>t.touches[k].length)&&
		!used.has(t.id)&&!t.edges.some(i=>claimed.has(i)))
	const out=[]
	for(const h of r.heads){
		const s=r.staves.find(t=>t.id===h.staff)
		const m=g.masses.find(t=>t.x===h.x&&t.y===h.y)
		if(!s||!m||!m.lobes.length)continue
		const side=exterior(s,h)
		if(!side||!m.lobes.every(p=>exterior(s,p)===side))continue
		const fragments=strokes.filter(t=>t.touches.heads[0]===h.id)
		const arms=[]
		for(const t of fragments)for(const id of t.edges){
			const e=g.edges[id],nodes=[g.nodes[e.a],g.nodes[e.b]]
			if(nodes.some(p=>at.get(p.id).length!==1||exterior(s,p)!==side||p.masses.some(i=>i!==m.id)))continue
			if(!nodes.some(p=>p.masses.includes(m.id))||!supported([e],g.nodes,im))continue
			const order=nodes.every(p=>U(p)<U(h))?-1:nodes.every(p=>U(p)>U(h))?1:0
			if(order)arms.push({edge:id,fragment:t.id,order})
		}
		if(single?arms.length!==1:arms.length!==2||arms[0].order===arms[1].order)continue
		const ids=[...new Set(arms.map(t=>t.fragment))]
		const ts=fragments.filter(t=>ids.includes(t.id))
		if(ts.some(t=>t.edges.some(i=>!arms.some(a=>a.edge===i))))continue
		const es=arms.map(t=>t.edge)
		const through=m.through.some(pair=>pair.length===2&&pair.every(i=>es.includes(i)))
		const pts=pixels(m)
		if(!pts.length||!pts.every(([x,y])=>im.v[y*im.width+x]))continue
		const prior=ts.filter(t=>t.class).map(t=>t.id)
		if(prior.length&&prior.length!==ids.length)continue
		if(prior.length&&ids.length===1)continue
		if(ts.some(t=>t.class&&!(t.ledgerHeads?.length===1&&t.ledgerHeads[0]===h.id)))continue
		const shaft=r.stems.find(t=>t.id===h.stems[0])
		if(h.stems.length!==1||shaft?.heads.length!==1||shaft.heads[0]!==h.id||!shaft.freePoint||shaft.staff!==s.id)continue
		const [x,y]=shaft.freePoint
		if(exterior(s,{x,y})===side)continue
		const keys=new Set(pts.map(p=>p.join()))
		const ends=arms.map(t=>{
			const edge=g.edges[t.edge]
			const samples=edge.points.map(p=>p.map(Math.round)).filter(p=>!keys.has(p.join()))
			return samples.sort((a,b)=>t.order*(U({x:b[0],y:b[1]})-U({x:a[0],y:a[1]})))[0]
		})
		if(ends.some(p=>!p))continue
		if(!single&&!through&&(!es.every(i=>g.edges[i].lineIds.length)||m.holes||ts.length!==2))continue
		const centre=[m.lobes[0].x,m.lobes[0].y]
		const envelope=pts.concat(es.flatMap(i=>g.edges[i].points.map(p=>p.map(Math.round))))
		const routes=ends.map(p=>path(im,r.frame,envelope,p,centre))
		if(routes.some(t=>!t))continue
		if(single){
			if(prior.length||!pts.every(([x,y])=>exterior(s,{x,y})===side))continue
			const row=side<0?s.rows[0]:s.rows.at(-1)
			const outward=p=>side*(V(p)-row.b*U(p))
			if(!g.edges[es[0]].points.every(([x,y])=>outward({x,y})<=outward(h)))continue
		}
		out.push({staff:h.staff,head:h.id,mass:m.id,side,arms,through,ids,prior,routes,stem:shaft.id})
	}
	return out
}
module.exports={candidates}
