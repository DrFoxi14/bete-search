'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length)
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const free=new Map()
	for(const t of strokes)if(t.touches&&!t.class&&!used.has(t.id)&&t.assignedStem==null&&
		['stems','heads','rows','beams','barlines'].every(k=>!t.touches[k].length)){
		for(const i of t.edges)free.set(i,free.has(i)?null:t)
	}
	const U=v=>g.nodes[v].x*r.frame.d[0]+g.nodes[v].y*r.frame.d[1]
	function returning(s,es){
		if(!s.freePoint||s.beams.length||s.heads.length!==1)return
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))?.id
		if(tip===undefined||!es.every(e=>e.a===tip||e.b===tip))return
		const rows=r.staves.find(t=>t.id===s.staff)?.rows
		if(!rows)return
		function row(v){
			const pairs=g.nodes[v].through.flatMap(pair=>rows.flatMap((t,i)=>
				pair.every(j=>edges.get(j).some(k=>t.lineIds.includes(k)))?[{i,pair}]:[]))
			return only(pairs)
		}
		const first=row(tip)
		if(!first)return
		const shaft=only(at.get(tip).filter(e=>!es.includes(e)&&edges.get(e.id).some(i=>s.lineIds.includes(i))))
		if(!shaft||!supported([shaft,...es],g.nodes,im))return
		const options=[]
		for(const e of es){
			const v=other(e,tip),next=row(v)
			if(!next||Math.abs(first.i-next.i)!==1||at.get(v).length!==3||next.pair.includes(e.id))continue
			for(const j of next.pair){
				const bridge=g.edges[j],w=other(bridge,v)
				const mass=only(g.nodes[w].masses)
				if(mass===undefined||!supported([bridge],g.nodes,im))continue
				const m=g.masses.find(t=>t.id===mass)
				if(!m?.nodes.includes(w)||!m.runs.length||m.runs.some(([y,a,b])=>{
					for(let x=a;x<=b;x++)if(!im.v[y*im.width+x])return true
					return false
				}))continue
				for(const start of m.nodes)for(const edge of at.get(start)||[]){
					if(!free.get(edge.id))continue
					const path=[],seen=new Set([start])
					let end=start,q=edge
					while(q&&free.get(q.id)){
						const z=other(q,end)
						if(seen.has(z)||g.nodes[z].masses.length)break
						path.push(q)
						seen.add(z)
						end=z
						q=only(at.get(end).filter(t=>t!==q))
					}
					if(!path.length||at.get(end).length!==1||!supported(path,g.nodes,im))continue
					// The free end returns over the same row interval. No
					// invented edge across the paper between it and the stem.
					if((U(end)-U(v))*(U(end)-U(w))>=0)continue
					const ids=path.map(t=>t.id),items=[...new Set(ids.map(i=>free.get(i)))]
					if(items.some(t=>t.edges.some(i=>!ids.includes(i)))||r.symbols.some(t=>t.edges?.some(i=>ids.includes(i))))continue
					options.push({tip,continuation:e.id,bridge:j,mass,arm:ids,gap:[v,end],items:items.map(({id,kind})=>({id,kind}))})
				}
			}
		}
		return only(options)
	}
	for(const [index,t] of r.signals.entries()){
		if(t.kind!=='steag-ambiguu'||t.source!=='separat'||t.items.some(i=>i.kind!=='trăsătură'))continue
		const s=r.stems.find(z=>z.id===only(t.stems))
		if(!s)continue
		const parts=t.items.map(i=>only(strokes.filter(u=>u.id===i.id)))
		if(!parts.length||parts.includes(undefined))continue
		const es=parts.flatMap(u=>u.edges.map(i=>g.edges[i]))
		const beams=r.beams.filter(b=>s.beams.includes(b.id)&&b.stems.includes(s.id)&&b.edges?.some(i=>es.some(e=>e.id===i)))
		const shaft=es.every(e=>edges.get(e.id).length&&edges.get(e.id).every(k=>s.lineIds.includes(k)))
		if(!beams.length&&!shaft)continue
		const proof={index,stem:s.id,shaft,beams:beams.map(b=>b.id),edges:es.map(e=>e.id)}
		const arc=shaft&&t.flags===1&&returning(s,es)
		if(arc)proof.arc=arc
		out.push(proof)
	}
	for(const p of out)if(p.arc&&out.some(q=>q!==p&&q.arc?.arm.some(i=>p.arc.arm.includes(i))))p.conflict=true
	return out
}
function apply({relations:r},p){
	const t=r.signals[p.index]
	t.ownership=p
	if(p.arc&&!p.conflict){
		t.prior=structuredClone({source:t.source,items:t.items,evidence:t.evidence,note:t.note})
		t.source='pen-flag-ownership'
		t.items=p.arc.items
		delete t.evidence
		t.note='Ramură revenită din masa rândului. Golul până la tijă rămâne deschis.'
	}
}
module.exports={candidates,apply}
