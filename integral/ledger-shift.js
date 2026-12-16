'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const key=(x,y)=>x+'/'+y
const center=a=>key(...[0,1].map(i=>a.reduce((s,p)=>s+p[i],0)/a.length))
function shifts(ctx,im){
	const {g,r,free}=ctx
	const {incident,valid,ink,strokes}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const u=i=>U(g.nodes[i]),v=i=>V(g.nodes[i])
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const open=new Set(strokes.filter(t=>!t.class).flatMap(t=>t.edges))
	const freeMass=r.unexplained.filter(t=>t.kind==='masă'&&!t.class&&!t.staves.length&&!t.touches.heads.length&&!t.touches.stems.length)
		.map(t=>g.masses[t.id]).filter(m=>!r.symbols.some(s=>s.masses?.includes(m.id))&&!r.signals.some(s=>s.masses?.includes(m.id)||
			s.items?.some(t=>t.kind==='masă'&&t.id===m.id))&&!r.heads.some(h=>h.x===m.x&&h.y===m.y))
	const isolated=g.edges.filter(e=>!claimed.has(e.id)&&ends(e).every(i=>incident[i].length===1&&!g.nodes[i].masses.length)&&
		e.lineIds.some(i=>free(i)&&ink(i).includes(e)))
	const options=[]
	for(const h of r.heads){
		if(h.stems?.length!==1||r.links.accidentalHead.some(t=>t.head===h.id))continue
		const s=r.stems.find(s=>s.id===h.stems[0])
		if(!s?.beams.length||s.heads.length!==1||s.heads[0]!==h.id||!s.headPoint||!s.freePoint||s.staff!==h.staff)continue
		if(!r.signals.some(t=>t.kind==='tijă-din-punte'&&t.heads?.includes(h.id)&&t.stems?.includes(s.id)))continue
		const origin=key(h.x,h.y)
		const sources=isolated.filter(e=>center(e.points)===origin||center([...e.points].reverse())===origin)
		if(sources.length!==1)continue
		const [e]=sources
		if(!valid([e])||r.unexplained.some(t=>t.edges?.includes(e.id)))continue
		const point=([x,y])=>({x,y})
		const start=point(s.headPoint),tip=point(s.freePoint),side=Math.sign(V(start)-V(tip))
		const spans=x=>(x-u(e.a))*(x-u(e.b))<0
		if(!spans(U(start))||ends(e).some(i=>side*(v(i)-V(start))<=0))continue
		const edges=[...new Set(s.lineIds.flatMap(i=>ctx.edges.get(i)))]
		const vertices=[...new Set(edges.flatMap(ends))]
		const sites=[start,tip].map(p=>vertices.filter(i=>key(g.nodes[i].x,g.nodes[i].y)===key(p.x,p.y)))
		if(sites.some(a=>a.length!==1))continue
		const shaft=singlePath(edges.map(e=>({ends:ends(e),e})),...sites.flat())
		if(!shaft||!valid(shaft.route.map(t=>t.e)))continue
		const bars=r.beams.filter(b=>s.beams.includes(b.id))
		if(bars.length!==s.beams.length||bars.some(b=>!b.stems.includes(s.id)))continue
		const members=r.stems.filter(t=>t.id!==s.id&&t.freePoint&&bars.every(b=>b.stems.includes(t.id)))
		const before=members.some(t=>U(point(t.freePoint))<U(tip)),after=members.some(t=>U(point(t.freePoint))>U(tip))
		if(!before||!after)continue
		const choices=freeMass.filter(m=>spans(U(m))&&ends(e).every(i=>side*(V(m)-v(i))>0)&&
			!r.staves.some(st=>{
				const row=st.rows[Math.floor(st.rows.length/2)],y=row.a+row.b*U(m)
				return (V(m)-y)*(V(start)-y)<=0
			}))
		if(choices.length!==1)continue
		const [m]=choices
		const arms=[...new Set(m.nodes.flatMap(i=>incident[i]))]
		if(arms.some(a=>claimed.has(a.id)||!open.has(a.id)||!valid([a])||ends(a).some(i=>incident[i].length!==1)))continue
		if(!supported(m.runs.map(([y,x,z])=>({a:0,b:0,points:[[x,y],[z,y]]})),[{pixels:[]}],im))continue
		// Opposed arms of a second ledger, plus independent ink on both
		// sides of it. Require distinct witnesses for the four branches.
		const witnesses=[]
		for(const a of arms)for(const b of arms){
			if(a===b||!ends(a).every(i=>u(i)<U(m))||!ends(b).every(i=>u(i)>U(m)))continue
			const levels=[...ends(a),...ends(b)].map(v)
			const rest=arms.filter(t=>t!==a&&t!==b)
			if(rest.some(t=>ends(t).every(i=>v(i)<Math.min(...levels)))&&rest.some(t=>ends(t).every(i=>v(i)>Math.max(...levels))))witnesses.push([a.id,b.id])
		}
		if(witnesses.length!==1)continue
		options.push({staff:h.staff,head:h.id,stem:s.id,shaft:shaft.route.map(t=>t.e.id),mass:m.id,ledger:e.id,arms:arms.map(a=>a.id).sort((a,b)=>a-b),cross:witnesses[0]})
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.ledger===c.ledger||t.mass===c.mass)))
}
module.exports={shifts}
