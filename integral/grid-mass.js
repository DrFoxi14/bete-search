'use strict'
const {evidence}=require('./beam-lanes')
const {assignments}=require('./grid-cycle')
const {continuous}=require('./beam-sets')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a+e.b-v
const one=xs=>xs.length===1?xs[0]:undefined
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function massGrids(ctx,im){
	const {g,r,rows}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const taken=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const occupied=new Set(r.symbols.flatMap(t=>t.masses||[]))
	for(const t of r.signals)for(const u of t.items||[]){
		if(u.kind==='masă')occupied.add(u.id)
		if(u.kind==='trăsătură')for(const i of r.unexplained.find(q=>q.kind===u.kind&&q.id===u.id)?.edges||[])taken.add(i)
	}
	const row=e=>e.lineIds.some(i=>rows.has(i))
	const usable=e=>e.a!==e.b&&!taken.has(e.id)
	const options=[]
	for(const h of r.heads){
		const s=r.stems.find(s=>s.id===one(h.stems))
		if(!s||one(s.heads)!==h.id||s.staff!==h.staff||r.links.accidentalHead.some(t=>t.head===h.id))continue
		if(r.signals.some(t=>t.near?.includes(s.id)||((t.stems?.includes(s.id)||t.heads?.includes(h.id))&&
			(t.kind!=='umplere-ambiguă'||one(t.stems)!==s.id||one(t.heads)!==h.id))))continue
		if(r.beams.some(b=>b.stems.includes(s.id)&&b.stems.length<=2))continue
		const m=one(g.masses.filter(t=>t.x===h.x&&t.y===h.y))
		if(!m||occupied.has(m.id))continue
		const inside=i=>m.nodes.includes(i)
		const points=m.runs.flatMap(([y,l,z])=>Array.from({length:z-l+1},(_,i)=>[l+i,y]))
		const lines=e=>e.lineIds.filter(i=>!rows.has(i)&&(s.lineIds.includes(i)||ctx.free(i))&&ink(i).includes(e))
		function close(rim,vs,start,end,staffEdge){
			const arms=vs.map(i=>incident[i].filter(t=>t.a!==t.b&&!vs.includes(other(t,i))&&!inside(other(t,i))))
			if(arms.some(es=>!es.some(e=>!row(e))))return
			const exits=[]
			for(const [i,v] of vs.entries()){
				const pairs=arms[i].filter(t=>g.nodes[v].through.some(pair=>pair.includes(t.id)&&rim.slice(i,i+2).some(e=>pair.includes(e.id))))
				if(!staffEdge&&pairs.length!==2)return
				exits.push(...pairs)
			}
			const all=[...rim,...arms.flat()]
			if(staffEdge){
				if(!exits.length)return
				const labels=staffEdge.lineIds.map(i=>rows.get(i)).filter(t=>t?.startsWith(s.staff+'/'))
				const label=one(labels)
				if(!label)return
				for(const v of [start,end]){
					const exit=one(incident[v].filter(e=>usable(e)&&!inside(other(e,v))&&e.lineIds.some(i=>rows.get(i)===label)&&
						g.nodes[v].through.some(p=>p.includes(e.id)&&p.includes(staffEdge.id))))
					if(!exit)return
					all.push(exit)
				}
				all.push(staffEdge)
			}
			const choices=assignments(rim.map(lines)).filter(a=>s.lineIds.every(i=>a.includes(i)))
			if(!choices.length||all.some(e=>taken.has(e.id)||!valid([e])))return
			const core=staffEdge?[...rim,staffEdge]:rim
			if(!continuous([...core,{a:start,b:end,points}],g.nodes,im))return
			const proof={mass:m.id,rim:ids(core),edges:ids([...new Set(all)]),corners:vs,staffEdge:staffEdge?.id,
				lines:[...new Set(choices.map(a=>a.sort((a,b)=>a-b).join('/')))].sort()}
			options.push({stem:s.id,head:h.id,staff:s.staff,proof})
		}
		for(const u of m.nodes)for(const a of incident[u]){
			const v=other(a,u)
			if(inside(v)||!usable(a)||row(a))continue
			for(const b of incident[v]){
				const w=other(b,v)
				if(inside(w)||!usable(b)||row(b))continue
				for(const d of incident[w]){
					const x=other(d,w)
					if(x===v||!usable(d)||row(d))continue
					if(inside(x)){
						if(x<=u)continue
						const edge=one(incident[x].filter(e=>usable(e)&&row(e)&&other(e,x)===u))
						if(edge)close([a,b,d],[v,w],u,x,edge)
					}else for(const e of incident[x]){
						const z=other(e,x)
						if(z>u&&inside(z)&&usable(e)&&!row(e))close([a,b,d,e],[v,w,x],u,z)
					}
				}
			}
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.stem===c.stem||t.proof.mass===c.proof.mass||t.proof.edges.some(i=>c.proof.edges.includes(i))))).sort((a,b)=>a.head-b.head)
}
// At the staff boundary the open exterior band alone is insufficient.
// Require the next onset to lie inside the sign's rim in staff order.
function attach({g,r},signs){
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const edges=new Map(g.edges.map(e=>[e.id,e]))
	const sites=t=>[...(t.edges||[]).flatMap(i=>ends(edges.get(i)).map(v=>g.nodes[v])),...(t.masses||[]).map(i=>g.masses[i])]
	const out=[]
	for(const t of signs){
		const points=sites(t),staff=r.staves.find(s=>s.id===t.staff)
		const left=Math.min(...points.map(U)),right=Math.max(...points.map(U))
		const band=p=>staff.rows.filter(l=>V(p)>l.a+l.b*U(p)).length
		const hs=r.heads.filter(h=>h.staff===t.staff).sort((a,b)=>U(a)-U(b))
		const h=hs.find(h=>U(h)>right)
		if(!h||one(h.stems)==null||![0,staff.rows.length].includes(band(h)))continue
		if(!points.some(p=>V(p)<V(h))||!points.some(p=>V(p)>V(h)))continue
		const prior=hs.filter(p=>U(p)<left).at(-1)
		if(!prior||hs.some(p=>p!==h&&U(p)>=left&&U(p)<=U(h)))continue
		if(r.barlines.some(b=>b.staves?.includes(t.staff)&&b.U>=U(prior)&&b.U<=U(h)))continue
		if(r.symbols.some(z=>z!==t&&z.staff===t.staff&&sites(z).some(p=>U(p)>=left&&U(p)<=U(h))))continue
		if(r.links.accidentalHead.some(q=>q.head===h.id||q.symbol===t.id))continue
		out.push({symbol:t.id,head:h.id,staff:t.staff,prior:prior.stems,exterior:true,hypothesis:true})
	}
	return out.filter(t=>!out.some(q=>q!==t&&q.head===t.head))
}
module.exports={massGrids,attach}
