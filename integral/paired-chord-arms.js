'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const ids=es=>sorted(es.map(e=>e.id))
function route(es,a,b){
	const path=singlePath(es.map(e=>({ends:ends(e),e})),a,b)
	return path?.route.map(t=>t.e)
}

// Two shafts, a shared beam and an exterior staff row bound a circuit.
// The two rows of contacts have independent evidence on both shafts.
function pairs(ctx,im){
	const {g,r,edges,free,rows}=ctx,{byId,ink,incident}=evidence(ctx,im)
	const at=p=>g.nodes.find(n=>n.x===p[0]&&n.y===p[1])?.id
	const shaft=s=>[...new Set(s.lineIds.flatMap(i=>edges.get(i)))]
	const leaf=(e,v)=>incident[other(e,v)].length===1&&!g.nodes[other(e,v)].masses.length
	const labels=e=>sorted(e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e))).map(i=>rows.get(i))
	const inside=(h,m)=>m.runs.some(([y,l,z])=>Math.round(h.y)===y&&l<=Math.round(h.x)&&Math.round(h.x)<=z)
	const tips=v=>{
		const leaves=incident[v].filter(e=>leaf(e,v))
		const options=sorted(leaves.flatMap(e=>e.lineIds.filter(free))).map(line=>leaves.filter(e=>e.lineIds.includes(line)))
			.filter(es=>es.length===2&&es.every(e=>!labels(e).length))
		return options.length===1?options[0]:null
	}
	const out=[]
	for(const beam of r.beams){
		if(beam.stems.length<2)continue
		const carrier=beam.edges?.length?beam.edges.map(i=>byId.get(i)):[...new Set(beam.lineIds.flatMap(ink))]
		const stems=r.stems.filter(s=>beam.stems.includes(s.id)&&s.beams.includes(beam.id)&&s.heads.length===1&&s.freePoint&&
			r.links.beamStem.some(q=>q.beamId===beam.id&&q.stemId===s.id)&&r.links.headStem.some(q=>q.headId===s.heads[0]&&q.stemId===s.id))
		for(const a of stems){
			const head=r.heads.find(h=>h.id===a.heads[0]),node=a.headPoint&&at(a.headPoint)
			if(!head||node==null||g.nodes[node].masses.length!==1)continue
			const m=g.masses[g.nodes[node].masses[0]]
			if(!inside(head,m)||r.heads.some(h=>h!==head&&inside(h,m)))continue
			const forks=m.nodes.map(i=>({i,arms:tips(i)})).filter(q=>q.arms)
			if(forks.length!==1)continue
			const [{i:root,arms}]=forks,staff=r.staves.find(t=>t.id===a.staff)
			const ledgers=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.class==='linie-suplimentară'&&
				u.ledgerHeads?.length===1&&u.ledgerHeads[0]===head.id&&u.edges.some(i=>ends(byId.get(i)).some(v=>m.nodes.includes(v)))&&
				u.edges.every(i=>!arms.includes(byId.get(i))))
			const supports=sorted(ledgers.flatMap(u=>u.lineIds)).map(i=>ink(i).filter(e=>
				ledgers.some(u=>u.edges.includes(e.id))&&ends(e).filter(v=>m.nodes.includes(v)).length===1))
				.filter(es=>es.length===2&&new Set(es.flatMap(ends)).size===4&&es.some(e=>ends(e).includes(root)))
			if(supports.length!==1)continue
			const ledger=ledgers.filter(u=>u.edges.some(i=>supports[0].includes(byId.get(i)))||
				u.edges.every(i=>{
					const e=byId.get(i)
					return ends(e).includes(root)&&ends(e).every(v=>m.nodes.includes(v))&&
						supports[0].some(q=>ends(q).includes(root)&&q.lineIds.some(j=>e.lineIds.includes(j)))
				}))
			const sa=route(shaft(a),at(a.freePoint),node)
			if(!sa)continue
			for(const b of stems){
				if(b===a||b.staff!==a.staff||b.heads[0]===head.id)continue
				const top=route(carrier,at(a.freePoint),at(b.freePoint))
				if(!top)continue
				const right=shaft(b)
				for(const j of m.nodes)for(const row of incident[j]){
					const v=other(row,j)
					if(m.nodes.includes(v)||g.nodes[v].masses.length)continue
					const levels=labels(row).filter(x=>x===a.staff+'/0'||x===a.staff+'/'+(staff.rows.length-1))
					if(levels.length!==1)continue
					const [level]=levels,back=incident[v].filter(e=>e!==row&&labels(e).includes(level))
					if(back.length!==1)continue
					const sb=route(right.filter(e=>e!==row),at(b.freePoint),v)
					if(!sb)continue
					const rest=incident[v].filter(e=>e!==row&&e!==back[0]&&!sb.includes(e))
					const leaves=rest.filter(e=>leaf(e,v)&&!labels(e).length)
					const beyond=rest.filter(e=>right.includes(e)&&tips(other(e,v)))
					if(leaves.length!==1||beyond.length!==1||rest.length!==2)continue
					const [arm]=leaves,[link]=beyond,w=other(link,v),opposite=tips(w)
					if(!arm.lineIds.some(free)||g.nodes[w].masses.length)continue
					const circuit=[...sa,...top,...sb,row]
					if(new Set(circuit).size!==circuit.length)continue
					const degree=new Map()
					for(const e of circuit)for(const i of ends(e)){
						const k=m.nodes.includes(i)?node:i
						degree.set(k,(degree.get(k)||0)+1)
					}
					if([...degree.values()].some(d=>d!==2))continue
					const internal=g.edges.filter(e=>m.nodes.includes(e.a)&&m.nodes.includes(e.b))
					const es=[...circuit,...back,arm,link,...arms,...opposite,...internal,...supports[0]]
					const region={a:node,b:root,points:pixels(m)}
					if(!continuous([...es.map(sampled),region],g.nodes,im))continue
					const parts=[{stem:a.id,root,body:ids(arms)},{stem:b.id,root:v,body:[arm.id]}]
					const body=parts.flatMap(q=>q.body)
					if(r.symbols.some(q=>q.edges?.some(i=>body.includes(i))))continue
					const records=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.some(i=>body.includes(i)))
					if(records.some(u=>!u.edges.every(i=>body.includes(i))||u.class&&u.class!=='linie-suplimentară'||
						r.signals.some(t=>t.items?.some(q=>q.kind===u.kind&&q.id===u.id))))continue
					if(records.some(u=>u.class&&(!u.ledgerHeads?.includes(head.id)||!u.edges.every(i=>arms.includes(byId.get(i))))))continue
					out.push({ledger:ids(ledger),continuations:ids(supports[0]),beam:beam.id,mass:m.id,level,parts,edges:ids(es),records:ids(records)})
				}
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.parts.some(t=>p.parts.some(u=>t.stem===u.stem)))).sort((a,b)=>a.beam-b.beam)
}
module.exports={pairs}
