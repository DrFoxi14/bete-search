'use strict'
const {component}=require('./node-ink')
const {isolated}=require('./chord-dots')
function nodeDots({g,r},im){
	const dot=(p,v)=>p.x*v[0]+p.y*v[1]
	const U=p=>dot(p,r.frame.d)
	const nodes=g.nodes.filter(n=>!n.degree&&!n.masses.length)
	const masses=g.masses.filter(m=>isolated(m,im))
	const cache=new Map(),out=[]
	for(const s of r.stems){
		const hs=r.heads.filter(h=>s.heads.includes(h.id))
		if(!hs.length||!hs.some(h=>h.hypothesis)||hs.length!==s.heads.length||
			hs.some(h=>h.staff!==s.staff||h.stems.length!==1||h.stems[0]!==s.id))continue
		if(r.signals.some(t=>t.kind==='punct-ambiguu'&&(t.stems?.includes(s.id)||t.heads?.some(i=>s.heads.includes(i)))))continue
		const {rows}=r.staves.find(t=>t.id===s.staff)
		const band=p=>rows.filter(l=>dot(p,r.frame.n)>l.a+l.b*U(p)).length
		const bands=hs.map(band)
		if(new Set(bands).size!==hs.length||bands.some(b=>!b||b===rows.length))continue
		const left=Math.max(...hs.map(U)),start=Math.min(...hs.map(U))
		const stop=Math.min(...r.heads.filter(h=>h.staff===s.staff&&!hs.includes(h)&&U(h)>=start).map(U),
			...r.barlines.filter(t=>t.staves.includes(s.staff)&&t.U>=start).map(t=>t.U))
		if(!Number.isFinite(stop))continue
		const inside=p=>U(p)>left&&U(p)<stop&&band(p)>0&&band(p)<rows.length
		const sites=nodes.filter(inside)
		if(!sites.length)continue
		const items=masses.filter(inside)
		if(items.length+sites.length!==hs.length)continue
		if(items.some(m=>r.signals.some(t=>t.items?.some(i=>i.kind==='masă'&&i.id===m.id))||
			r.symbols.some(t=>t.masses?.includes(m.id))||r.heads.some(h=>h.x===m.x&&h.y===m.y)))continue
		for(const n of sites){
			if(!cache.has(n.id))cache.set(n.id,component(g,n,im))
			const m=cache.get(n.id)
			if(m&&inside(m)&&band(m)===band(n))items.push(m)
		}
		if(items.length!==hs.length||bands.some(b=>items.filter(m=>band(m)===b).length!==1))continue
		for(const h of hs){
			const m=items.find(m=>band(m)===band(h))
			out.push({staff:s.staff,stem:s.id,head:h.id,space:band(h),left,stop,
				...(m.sourceNode==null?{mass:m.id}:{sourceNode:m.sourceNode})})
		}
	}
	const conflicts=new Set(out.filter(t=>out.some(q=>q!==t&&t.mass===q.mass&&t.sourceNode===q.sourceNode)).map(t=>t.stem))
	return out.filter(t=>!conflicts.has(t.stem)).sort((a,b)=>a.head-b.head)
}
module.exports={nodeDots}
