'use strict'
const {isolated}=require('./chord-dots')
const {detachedEdge}=require('./node-ink')
const {evidence}=require('./beam-lanes')
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
function repeats(ctx,im){
	const {g,r}=ctx,{valid}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const masses=g.masses.filter(m=>isolated(m,im))
	const edges=g.edges.filter(e=>[e.a,e.b].every(v=>g.nodes[v].degree===1&&!g.nodes[v].masses.length))
	const out=[],cache=new Map()
	for(const a of r.barlines)for(const b of r.barlines){
		if(a.U>=b.U)continue
		const common=sorted(a.staves.filter(s=>b.staves.includes(s)))
		if(!common.length)continue
		const all=sorted([...a.staves,...b.staves])
		const hs=r.heads.filter(h=>all.includes(h.staff))
		const bars=r.barlines.filter(q=>q!==a&&q!==b&&q.staves.some(i=>all.includes(i)))
		const between=u=>u>=a.U&&u<=b.U
		if(hs.some(h=>between(U(h)))||bars.some(q=>between(q.U)))continue
		for(const side of ['before','after']){
			const pairs=[]
			for(const staff of all){
				const {rows}=r.staves.find(t=>t.id===staff)
				const band=p=>rows.filter(l=>V(p)>l.a+l.b*U(p)).length
				const center=(rows.length-1)/2
				const stops=[...hs.filter(h=>h.staff===staff).map(U),...bars.filter(t=>t.staves.includes(staff)).map(t=>t.U)]
				const left=side==='before'?Math.max(...stops.filter(u=>u<a.U)):b.U
				const right=side==='after'?Math.min(...stops.filter(u=>u>b.U)):a.U
				if(!Number.isFinite(left)||!Number.isFinite(right))continue
				const inside=p=>U(p)>left&&U(p)<right&&band(p)>0&&band(p)<rows.length
				const free=masses.filter(inside)
				if(!free.length)continue
				for(const e of edges){
					if(!inside(g.nodes[e.a])||!inside(g.nodes[e.b])||!valid([e]))continue
					if(!cache.has(e.id))cache.set(e.id,detachedEdge(g,e,im))
					const m=cache.get(e.id)
					if(m&&inside(m))free.push(m)
				}
				const items=free.filter(m=>band(m)===center||band(m)===center+1)
				if(items.length!==2)continue
				// Other spaces may contain an earlier independent dot reading.
				const outside=free.filter(m=>!items.includes(m))
				if(outside.some(m=>m.sourceEdge!=null||
					!items.every(p=>side==='before'?U(m)<U(p):U(m)>U(p))||
					!r.signals.some(t=>t.kind==='punct-ambiguu'&&t.items?.length===1&&
						t.items[0].kind==='masă'&&t.items[0].id===m.id)))continue
				items.sort((p,q)=>band(p)-band(q))
				if(items.some((m,i)=>band(m)!==center+i||r.heads.some(h=>h.x===m.x&&h.y===m.y)))continue
				const marks=items.map(m=>{
					if(m.sourceEdge==null)return {kind:'masă',id:m.id}
					const strokes=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.length===1&&u.edges[0]===m.sourceEdge)
					if(strokes.length===1)return {kind:'trăsătură',id:strokes[0].id,edge:m.sourceEdge}
				})
				if(marks.some(m=>!m||r.symbols.some(t=>m.kind==='masă'?t.masses?.includes(m.id):t.edges?.includes(m.edge))))continue
				const claims=r.signals.filter(t=>t.items?.some(i=>marks.some(m=>i.kind===m.kind&&i.id===m.id)))
				if(claims.some(t=>t.kind!=='punct-ambiguu'||t.items.length!==1))continue
				pairs.push({staff,marks,outside:sorted(outside.map(m=>m.id))})
			}
			if(common.every(i=>pairs.some(p=>p.staff===i)))out.push({bars:[a.id,b.id],side,pairs})
		}
	}
	const keys=t=>t.pairs.flatMap(p=>p.marks.map(m=>m.kind+'/'+m.id))
	return out.filter(t=>!out.some(q=>q!==t&&keys(q).some(k=>keys(t).includes(k)))).sort((a,b)=>a.bars[0]-b.bars[0]||a.side.localeCompare(b.side))
}
module.exports={repeats}
