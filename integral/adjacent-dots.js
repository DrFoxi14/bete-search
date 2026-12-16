'use strict'
const {evidence}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const {columns}=require('./dot-columns')
const {isolated}=require('./chord-dots')

// The source pixel of a recovered head belongs to a node on the row
// separating the two spaces. A displaced centroid is not an incidence.
function adjacent(ctx,im){
	const {g,r,rows}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const dot=(p,v)=>p.x*v[0]+p.y*v[1]
	const U=p=>dot(p,r.frame.d)
	const masses=g.masses.filter(m=>isolated(m,im))
	const claimed=new Set([...r.symbols.flatMap(t=>t.masses||[]),
		...r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='masă').map(i=>i.id))])
	const out=[]
	let support
	for(const h of r.heads){
		const shared=h.stems.length===2
		if(!shared&&(!h.hypothesis||h.stems.length!==1))continue
		const stems=r.stems.filter(s=>h.stems.includes(s.id)).sort((a,b)=>a.id-b.id)
		if(!shared&&stems.length===1&&stems[0].staff===h.staff&&stems[0].heads.includes(h.id)&&stems[0].heads.length===2){
			const proposal=columns(ctx,h,stems[0],masses,claimed,U,true)
			if(proposal)out.push(proposal)
			continue
		}
		if(stems.length!==h.stems.length||stems.some(s=>s.staff!==h.staff||s.heads.length!==1||s.heads[0]!==h.id))continue
		if(r.signals.some(t=>t.kind==='punct-ambiguu'&&(t.heads?.includes(h.id)||t.stems?.some(i=>h.stems.includes(i)))))continue
		const staff=r.staves.find(t=>t.id===h.staff)
		const band=p=>staff.rows.filter(l=>dot(p,r.frame.n)>l.a+l.b*U(p)).length
		const left=U(h)
		const stop=Math.min(...r.heads.filter(q=>q!==h&&q.staff===h.staff&&U(q)>=left).map(U),
			...r.barlines.filter(t=>t.staves.includes(h.staff)&&t.U>=left).map(t=>t.U))
		if(!Number.isFinite(stop))continue
		const free=masses.filter(m=>left<U(m)&&U(m)<stop&&band(m)>0&&band(m)<staff.rows.length)
		if(free.length!==1)continue
		const [m]=free
		if(Math.abs(band(m)-band(h))!==(shared?0:1))continue
		if(r.signals.some(t=>t.items?.some(i=>i.kind==='masă'&&i.id===m.id))||
			r.symbols.some(t=>t.masses?.includes(m.id))||r.heads.some(q=>q.x===m.x&&q.y===m.y))continue
		if(shared){
			const cores=g.masses.filter(q=>q.x===h.x&&q.y===h.y)
			if(cores.length!==1)continue
			const [core]=cores
			support??=portSupport(g,im)
			if(!support(core))continue
			const sites=stems.map(s=>core.nodes.filter(i=>s.headPoint&&g.nodes[i].x===s.headPoint[0]&&
				g.nodes[i].y===s.headPoint[1]&&incident[i].some(e=>valid([e])&&s.lineIds.some(k=>ink(k).includes(e)))))
			if(sites.some(a=>a.length!==1)||sites[0][0]===sites[1][0])continue
			const contacts=core.nodes.filter(i=>!sites.flat().includes(i)).flatMap(i=>incident[i])
			const labels=new Set(contacts.filter(e=>valid([e])).flatMap(e=>e.lineIds.filter(k=>ink(k).includes(e)).map(k=>rows.get(k))).filter(Boolean))
			if(labels.size!==1||![band(m),band(m)-1].some(j=>labels.has(h.staff+'/'+j)))continue
			out.push({head:h.id,staff:h.staff,masses:[m.id],core:core.id,sites:sites.flat(),contextStems:stems.map(s=>s.id),left,stop})
			continue
		}
		const row=Math.min(band(h),band(m))
		const nodes=g.nodes.filter(n=>n.pixels.some(([x,y])=>x===h.x&&y===h.y))
		if(nodes.length!==1)continue
		const node=nodes[0].id
		const es=incident[node].filter(e=>e.lineIds.some(i=>rows.get(i)===h.staff+'/'+row&&ink(i).includes(e)))
		if(!es.length||!es.every(e=>valid([e])))continue
		out.push({head:h.id,stem:stems[0].id,staff:h.staff,masses:[m.id],node,row,edges:es.map(e=>e.id).sort((a,b)=>a-b),left,stop})
	}
	return out.filter(t=>!out.some(q=>q!==t&&q.masses[0]===t.masses[0])).sort((a,b)=>a.head-b.head)
}
module.exports={adjacent}
