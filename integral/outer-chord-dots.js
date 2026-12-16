'use strict'
const {isolated}=require('./chord-dots')
const {evidence}=require('./beam-lanes')
const {pixels}=require('./gap-mass')
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a

// In the open interval between two chords, use the through stroke at
// the shaft end to separate the two outer spaces occupied by the heads.
function dots(ctx,im){
	const {g,r,free}=ctx,{incident,valid,ink}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const rows=r.staves.flatMap(t=>t.rows)
	const band=p=>rows.filter(l=>V(p)>l.a+l.b*U(p)).length
	const occupied=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='masă').map(i=>i.id)))
	const out=[]
	for(const group of r.beamGroups){
		const stems=r.stems.filter(s=>group.includes(s.id))
		if(stems.length!==group.length||stems.some(s=>!s.heads.length||s.staff!==stems[0].staff))continue
		const ordered=stems.map(s=>{
			const hs=r.heads.filter(h=>s.heads.includes(h.id))
			return {s,hs,left:Math.min(...hs.map(U)),right:Math.max(...hs.map(U))}
		}).sort((a,b)=>a.left-b.left)
		for(const [i,{s,hs,right}] of ordered.entries()){
			const next=ordered[i+1]
			if(!next||hs.length!==2||hs.length!==s.heads.length||next.hs.length<2||right>=next.left)continue
			if(hs.some(h=>h.stems.length!==1||h.stems[0]!==s.id))continue
			const beams=s.beams.filter(id=>next.s.beams.includes(id)&&r.beams.some(b=>b.id===id&&[s,next.s].every(q=>
				b.stems.includes(q.id)&&r.links.beamStem.some(t=>t.stemId===q.id&&t.beamId===id))))
			if(!beams.length||r.signals.some(t=>t.kind==='punct-ambiguu'&&(t.stems.includes(s.id)||t.heads.some(j=>s.heads.includes(j)))))continue
			const staff=r.staves.find(t=>t.id===s.staff)
			const side=h=>staff.rows.filter(l=>V(h)>l.a+l.b*U(h)).length
			const space=band(hs[0])
			if(![0,staff.rows.length].includes(side(hs[0]))||hs.some(h=>band(h)!==space||side(h)!==side(hs[0])))continue
			const inside=p=>U(p)>right&&U(p)<next.left&&band(p)===space
			if(r.barlines.some(b=>b.staves.includes(s.staff)&&b.U>=right&&b.U<=next.left)||r.heads.some(inside))continue
			if(g.nodes.some(n=>!n.degree&&!n.masses.length&&inside(n)))continue
			const ms=g.masses.filter(m=>inside(m)&&isolated(m,im))
			if(ms.length!==hs.length||ms.some(m=>occupied.has(m.id)||r.symbols.some(t=>t.masses?.includes(m.id))||
				!r.unexplained.some(t=>t.kind==='masă'&&t.id===m.id&&!t.class&&!t.touches.heads.length&&!t.touches.stems.length)))continue
			const shaft=[...new Set(s.lineIds.flatMap(ink))]
			const options=[]
			for(const root of sorted(shaft.flatMap(ends))){
				const n=g.nodes[root]
				if(n.masses.length||incident[root].filter(e=>shaft.includes(e)).length!==1)continue
				const leaves=incident[root].filter(e=>!shaft.includes(e)&&incident[other(e,root)].length===1)
				for(const line of sorted(leaves.flatMap(e=>e.lineIds.filter(free)))){
					const arms=ink(line)
					if(arms.length!==2||!arms.every(e=>leaves.includes(e)))continue
					const [a,b]=arms.map(e=>g.nodes[other(e,root)])
					if((U(a)-U(n))*(U(b)-U(n))>=0||!valid([...arms,...shaft]))continue
					if((V(hs[0])-V(n))*(V(hs[1])-V(n))>=0)continue
					const support=arms.flatMap(e=>e.points.map(([x,y])=>V({x,y})))
					const offsets=ms.map(m=>pixels(m).map(([x,y])=>V({x,y})))
					const links=hs.map(h=>{
						const below=V(h)>V(n)
						const j=offsets.findIndex(v=>below?Math.min(...v)>Math.max(...support):Math.max(...v)<Math.min(...support))
						return j<0?null:{head:h.id,mass:ms[j].id}
					})
					if(links.includes(null))continue
					options.push({stem:s.id,next:next.s.id,root,line,beams:sorted(beams),edges:sorted([...arms,...shaft].map(e=>e.id)),
						links:links.sort((a,b)=>a.head-b.head)})
				}
			}
			if(options.length===1)out.push(options[0])
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.links.some(t=>p.links.some(u=>u.mass===t.mass||u.head===t.head)))).sort((a,b)=>a.stem-b.stem)
}
module.exports={dots}
