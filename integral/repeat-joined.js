'use strict'
const {supported}=require('./anchor-cycle')

// Two free arms of one unresolved stroke meet the middle staff line.
// Keep the two tips and a single ink support, without cutting the junction.
function joined({r,g},im,t,others,U,V){
	if(t.shared||others.some(q=>q!==t&&q.bars.join()===t.bars.join()))return []
	const side=t.side==='before'?'after':'before'
	const bar=t.bars[side==='before'?0:1],anchor=r.barlines.find(b=>b.id===bar)
	const out=[]
	for(const {staff} of t.pairs){
		if(!anchor.staves.includes(staff))continue
		const stops=[...r.heads.filter(h=>h.staff===staff).map(U),
			...r.barlines.filter(b=>b.staves.includes(staff)).map(b=>b.U)]
		const left=side==='before'?Math.max(...stops.filter(u=>u<anchor.U)):anchor.U
		const right=side==='after'?Math.min(...stops.filter(u=>u>anchor.U)):anchor.U
		if(!Number.isFinite(left)||!Number.isFinite(right))continue
		const {rows}=r.staves.find(s=>s.id===staff),mid=(rows.length-1)/2
		const band=p=>rows.filter(l=>V(p)>l.a+l.b*U(p)).length
		const inside=p=>left<U(p)&&U(p)<right
		const central=p=>band(p)===mid||band(p)===mid+1
		const boundary=r.heads.filter(h=>h.staff===staff&&U(h)===(side==='before'?left:right))
		const owns=m=>boundary.some(h=>m.runs.some(([y,l,z])=>Math.round(h.y)===y&&l<=Math.round(h.x)&&Math.round(h.x)<=z))
		if(!Number.isInteger(mid)||g.masses.some(m=>inside(m)&&central(m)&&!owns(m)))continue
		const candidates=[]
		for(const s of r.unexplained){
			if(s.kind!=='trăsătură'||s.edges?.length!==2||!s.staves?.includes(staff))continue
			if(r.signals.some(q=>q.items?.some(m=>m.kind===s.kind&&m.id===s.id)))continue
			if(r.symbols.some(q=>q.edges?.some(i=>s.edges.includes(i))))continue
			const arms=g.edges.filter(e=>s.edges.includes(e.id))
			if(arms.length!==2)continue
			const vs=[...new Set(arms.flatMap(e=>[e.a,e.b]))].map(i=>g.nodes[i])
			if(vs.length!==3||vs.some(n=>n.masses.length||!inside(n)))continue
			const root=vs.find(n=>n.degree===4)
			const tips=vs.filter(n=>n.degree===1).sort((a,b)=>band(a)-band(b))
			if(!root||tips.length!==2||tips.some((n,i)=>band(n)!==mid+i))continue
			const around=g.edges.filter(e=>e.a===root.id||e.b===root.id)
			const rest=around.filter(e=>!arms.includes(e))
			if(rest.length!==2||!rows[mid].lineIds.some(i=>rest.every(e=>e.lineIds.includes(i))))continue
			if(!supported(around,g.nodes,im))continue
			candidates.push({staff,bar,side,stroke:s.id,junction:root.id,tips:tips.map(n=>n.id),edges:[...s.edges].sort((a,b)=>a-b)})
		}
		if(candidates.length===1)out.push(candidates[0])
	}
	return out
}
module.exports={joined}
