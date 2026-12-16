'use strict'
const {isolated}=require('./chord-dots')

// Within a single column there is only one order-preserving bijection.
// Require a staff row separating every consecutive pair of assignments.
function owners({g,r},im){
	const dot=(p,v)=>p.x*v[0]+p.y*v[1]
	const U=p=>dot(p,r.frame.d)
	const V=p=>dot(p,r.frame.n)
	const ordered=(p,q)=>V(p)-V(q)
	const out=[]
	for(const t of r.signals){
		if(t.kind!=='punct-ambiguu'||t.dots!==1||t.stems?.length!==1||!(t.heads?.length>1)||t.items?.length!==t.heads.length)continue
		const stem=t.stems[0],s=r.stems.find(q=>q.id===stem)
		if(!s||s.heads.length!==t.heads.length||s.heads.some(i=>!t.heads.includes(i)))continue
		const hs=r.heads.filter(h=>t.heads.includes(h.id)).sort(ordered)
		if(hs.length!==t.heads.length||hs.some(h=>h.staff!==s.staff||h.stems.length!==1||h.stems[0]!==stem))continue
		const ms=t.items.map(i=>i.kind==='masă'&&g.masses[i.id])
		if(ms.some(m=>!m||!isolated(m,im)||r.symbols.some(q=>q.masses?.includes(m.id))||
			r.signals.some(q=>q!==t&&q.items?.some(i=>i.kind==='masă'&&i.id===m.id))))continue
		ms.sort(ordered)
		const left=Math.max(...hs.map(U)),right=Math.max(...ms.map(U))
		if(ms.some(m=>U(m)<=left)||r.barlines.some(b=>b.staves.includes(s.staff)&&b.U>=left&&b.U<=right))continue
		if(r.heads.some(h=>h.staff===s.staff&&!hs.includes(h)&&U(h)>=left&&U(h)<=right))continue
		const staff=r.staves.find(q=>q.id===s.staff)
		const band=p=>staff.rows.filter(l=>V(p)>l.a+l.b*U(p)).length
		const links=hs.map((h,i)=>({head:h.id,mass:ms[i].id,low:Math.min(band(h),band(ms[i])),high:Math.max(band(h),band(ms[i]))}))
		if(links.some((p,i)=>i&&links[i-1].high>=p.low))continue
		if(t.proof?.links&&!links.every(p=>t.proof.links.some(q=>p.head===q.head&&p.mass===q.mass)))continue
		out.push({stem,links})
	}
	return out.filter(p=>!out.some(q=>p!==q&&p.stem===q.stem)).sort((a,b)=>a.stem-b.stem)
}
module.exports={owners}
