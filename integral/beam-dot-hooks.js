'use strict'
const {isolated}=require('./chord-dots')
const {continuous}=require('./beam-sets')
const {evidence}=require('./beam-lanes')

function hooks(ctx,im){
	const {g,r,free}=ctx,out=[]
	const groups=r.signals.filter(t=>t.proof?.gap?.leaf!==undefined&&t.proof.witnesses&&t.proof.ports)
	if(!groups.length)return out
	const {byId,incident,valid,ink,strokes}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const rows=r.staves.flatMap(t=>t.rows)
	const band=p=>rows.filter(l=>V(p)>l.a+l.b*U(p)).length
	for(const {proof:c,beams} of groups){
		const ordered=c.stems.map((id,i)=>{
			const s=r.stems.find(s=>s.id===id)
			return {s,h:r.heads.find(h=>h.id===s.heads[0]),port:c.ports[i]}
		}).sort((a,b)=>U(g.nodes[a.port])-U(g.nodes[b.port]))
		if(!ordered.every(({s,h})=>s.heads.length===1&&h?.stems.length===1&&s.beams.length===1&&s.beams[0]===beams[0]))continue
		for(const [i,{s,h,port}] of ordered.entries()){
			if(!i||s.id===c.loose)continue
			const prev=ordered[i-1],left=U(g.nodes[prev.port]),right=U(g.nodes[port])
			const w=c.witnesses.find(w=>w.stem===prev.s.id)
			const row=w&&r.staves.find(t=>t.id===c.staff).rows[Number(w.row.split('/')[1])]
			const candidates=g.masses.filter(m=>{
				if(!(U(prev.h)<U(m)&&U(m)<U(h))||!isolated(m,im))return false
				if(!row)return band(m)===band(prev.h)
				const pos=rows.filter(l=>l.a+l.b*U(m)<row.a+row.b*U(m)).length
				return band(m)===pos||band(m)===pos+1
			})
			if(candidates.length!==1)continue
			const [m]=candidates
			if(r.symbols.some(t=>t.masses?.includes(m.id)))continue
			const claims=r.signals.filter(t=>t.items?.some(a=>a.kind==='masă'&&a.id===m.id))
			if(claims.length&&!(claims.length===1&&claims[0].kind==='punct-ambiguu'&&claims[0].heads.length===1&&claims[0].heads[0]===prev.h.id))continue
			const mass=s.id===c.other?g.masses[c.mass]:null
			const sites=mass?mass.nodes:[port]
			if(!sites.includes(port))continue
			for(const t of strokes){
				if(t.edges.length!==1||t.class||t.lineIds.length!==1)continue
				const [line]=t.lineIds,e=byId.get(t.edges[0])
				if(!free(line)||!ink(line).includes(e)||!valid([e])||r.symbols.some(a=>a.edges?.includes(e.id)))continue
				if(ink(line).some(a=>a!==e&&!a.lineIds.some(id=>s.lineIds.includes(id))))continue
				const root=sites.includes(e.a)?e.a:e.b,leaf=e.a+e.b-root
				if(!sites.includes(root)||sites.includes(leaf)||incident[leaf].length!==1||g.nodes[leaf].masses.length)continue
				if(!(left<U(g.nodes[leaf])&&U(g.nodes[leaf])<U(g.nodes[root])&&U(g.nodes[root])<=right))continue
				if(mass){
					if(![root,port].every(v=>g.nodes[v].masses.length===1&&g.nodes[v].masses[0]===mass.id))continue
					const points=mass.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
					if(!continuous([{a:port,b:root,points}],g.nodes,im))continue
				}
				out.push({stem:s.id,previous:prev.s.id,head:prev.h.id,dot:m.id,existing:!!claims.length,
					port,root,leaf,edge:e.id,line,stroke:t.id,primary:beams[0],contact:mass?'mass':'joint'})
			}
		}
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.stem===c.stem||t.dot===c.dot||t.line===c.line||t.edge===c.edge)))
}
module.exports={hooks}
