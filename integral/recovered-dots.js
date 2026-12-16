'use strict'
const {columns}=require('./dot-columns')
const {isolated}=require('./chord-dots')

// Revisit the open interval created when a recovered head enters the graph.
// A second island in another space can be a competing multi-dot symbol.
function recovered({g,r},im){
	const dot=(p,v)=>p.x*v[0]+p.y*v[1]
	const U=p=>dot(p,r.frame.d)
	const masses=g.masses.filter(m=>isolated(m,im))
	const claimed=new Set([...r.symbols.flatMap(t=>t.masses||[]),
		...r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='masă').map(i=>i.id))])
	const out=[]
	for(const h of r.heads){
		if(!h.hypothesis||h.stems.length!==1)continue
		const s=r.stems.find(s=>s.id===h.stems[0])
		if(!s||s.staff!==h.staff||!s.heads.includes(h.id))continue
		if(s.heads.length>1){
			const proposal=columns({g,r},h,s,masses,claimed,U)
			if(proposal)out.push(proposal)
			continue
		}
		if(r.signals.some(t=>t.kind==='punct-ambiguu'&&(t.heads?.includes(h.id)||t.stems?.includes(s.id))))continue
		const {rows}=r.staves.find(t=>t.id===h.staff)
		const band=p=>rows.filter(l=>dot(p,r.frame.n)>l.a+l.b*U(p)).length
		const inside=p=>band(p)>0&&band(p)<rows.length
		if(!inside(h))continue
		const left=U(h)
		const stop=Math.min(...r.heads.filter(q=>q!==h&&q.staff===h.staff&&U(q)>=left).map(U),
			...r.barlines.filter(t=>t.staves.includes(h.staff)&&t.U>=left).map(t=>t.U))
		if(!Number.isFinite(stop))continue
		const islands=masses.filter(m=>left<U(m)&&U(m)<stop&&inside(m))
		if(islands.length!==1)continue
		const [m]=islands
		if(band(m)!==band(h)||claimed.has(m.id)||r.heads.some(q=>q.x===m.x&&q.y===m.y))continue
		out.push({head:h.id,stem:s.id,masses:[m.id],staff:h.staff,space:band(h),left,stop})
	}
	return out.filter(t=>!out.some(q=>q!==t&&q.masses.some(i=>t.masses.includes(i)))).sort((a,b)=>a.head-b.head)
}
module.exports={recovered}
