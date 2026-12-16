'use strict'
const {isolated}=require('./chord-dots')
const {evidence}=require('./beam-lanes')

function outside(ctx,im){
	const {g,r}=ctx,{byId}=evidence(ctx,im)
	const dot=(p,v)=>p.x*v[0]+p.y*v[1]
	const U=p=>dot(p,r.frame.d)
	const band=(p,rows)=>rows.filter(l=>dot(p,r.frame.n)>l.a+l.b*U(p)).length
	const rows=r.staves.flatMap(t=>t.rows)
	const masses=g.masses.filter(m=>isolated(m,im))
	const out=[]
	for(const h of r.heads){
		if(h.stems.length!==1)continue
		const lines=r.unexplained.filter(t=>t.class==='linie-suplimentară'&&t.ledgerHeads?.includes(h.id))
		if(!lines.length||lines.some(t=>t.ledgerHeads.length!==1||!t.edges?.length))continue
		const s=r.stems.find(s=>s.id===h.stems[0])
		if(!s||s.staff!==h.staff||s.heads.length!==1||s.heads[0]!==h.id)continue
		if(r.signals.some(t=>t.kind==='punct-ambiguu'&&(t.heads?.includes(h.id)||t.stems?.includes(s.id))))continue
		const staff=r.staves.find(t=>t.id===h.staff)
		if(![0,staff.rows.length].includes(band(h,staff.rows)))continue
		const left=U(h),zone=band(h,rows)
		const stop=Math.min(...r.heads.filter(q=>q!==h&&q.staff===h.staff&&U(q)>=left).map(U),
			...r.barlines.filter(t=>t.staves.includes(h.staff)&&t.U>=left).map(t=>t.U))
		if(!Number.isFinite(stop))continue
		const free=masses.filter(m=>left<U(m)&&U(m)<stop&&band(m,rows)===zone)
		if(free.length!==1)continue
		const [m]=free
		if(r.signals.some(t=>t.items?.some(i=>i.kind==='masă'&&i.id===m.id))||
			r.symbols.some(t=>t.masses?.includes(m.id))||r.heads.some(q=>q.x===m.x&&q.y===m.y))continue
		const edges=lines.flatMap(t=>t.edges).map(i=>byId.get(i))
		if(edges.some(e=>!e?.points.length))continue
		const end=Math.max(left,...edges.flatMap(e=>e.points.map(([x,y])=>U({x,y}))))
		// Both extrema suffice on each run since the projection is linear.
		if(!m.runs.every(([y,a,b])=>[a,b].every(x=>end<U({x,y})&&U({x,y})<stop&&band({x,y},rows)===zone)))continue
		out.push({head:h.id,stem:s.id,masses:[m.id],staff:h.staff,ledgers:lines.map(t=>t.id).sort((a,b)=>a-b),left,end,stop})
	}
	return out.filter(t=>!out.some(q=>q!==t&&q.masses[0]===t.masses[0])).sort((a,b)=>a.head-b.head)
}
module.exports={outside}
