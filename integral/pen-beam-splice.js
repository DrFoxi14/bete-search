'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
function candidates({res,relations:r},im){
	const g=res.graph,{edges,at}=primitives(res)
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds)))
	const points=new Map(),out=[]
	for(const n of g.nodes){
		const k=[n.x,n.y].join()
		points.set(k,points.has(k)?null:n.id)
	}
	const tip=s=>points.get(s.freePoint?.join())
	const used=new Set([...(r.openBeamContacts||[]).flatMap(p=>p.contacts.map(t=>t.stem)),
		...(r.detachedRuns||[]).flatMap(t=>t.stems),...(r.openFlagRuns||[]).flatMap(t=>t.stems),
		...r.signals.filter(t=>t.kind==='steag-ambiguu').flatMap(t=>t.stems)])
	for(const t of r.signals)if(t.source==='pen-beam-splice')used.add(t.proof.stem)
	const free=r.stems.filter(s=>tip(s)!=null&&!used.has(s.id)&&!s.beams.length&&!s.beamCount&&!s.alternatives?.length&&s.heads.length)
	const reserved=new Set([...r.stems,...r.beams,...r.barlines].flatMap(t=>t.lineIds))
	const tips=new Set(r.stems.map(tip))
	const same=(a,b)=>a.some(k=>b.includes(k)&&!rows.has(k))
	for(const b of r.beams){
		if(b.stems.length<2||b.multiplicity||b.optionalRung!==undefined||r.openBeamContacts?.some(t=>t.beam===b.id))continue
		const base=r.stems.filter(s=>b.stems.includes(s.id))
		if(!base.length||base.some(s=>s.staff!==base[0].staff||!s.beams.includes(b.id)))continue
		for(const a of base){
			if(tip(a)==null)continue
			for(const e of at.get(tip(a))||[]){
				const lines=edges.get(e.id)
				if(!same(lines,b.lineIds))continue
				// A beam edge may end on the stem tip itself, or share
				// a carrier with a continuation of that stem.
				const path=[e]
				let v=e.a+e.b-tip(a)
				for(const line of [null,...lines.filter(k=>!reserved.has(k)&&!rows.has(k))]){
					path.length=1
					v=e.a+e.b-tip(a)
					let shaft
					while(line!==null&&!tips.has(v)){
						const next=at.get(v).filter(t=>!path.includes(t)&&edges.get(t.id).includes(shaft??line))
						if(next.length!==1)break
						const t=next[0],owners=edges.get(t.id)
						if(owners.some(i=>rows.has(i)))break
						if(shaft===undefined){
							const linked=owners.filter(i=>reserved.has(i))
							if(linked.length>1)break
							shaft=linked[0]
						}
						path.push(t)
						v=t.a+t.b-v
					}
					const hits=free.filter(s=>tip(s)===v&&s.staff===a.staff&&(line===null||s.lineIds.includes(shaft)))
					if(hits.length!==1||!supported(path,g.nodes,im))continue
					const [s]=hits
					if(!s.heads.every(i=>r.heads.some(h=>h.id===i&&h.staff===s.staff&&h.stems.length===1&&h.stems[0]===s.id)))continue
					out.push({beam:b.id,anchor:a.id,stem:s.id,edges:path.map(t=>t.id),line})
				}
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.edges.some(i=>q.edges.includes(i)))))
}
function apply({relations:r},p){
	const b=r.beams.find(t=>t.id===p.beam)
	const family=r.beams.filter(t=>t.stems.length===b.stems.length&&t.stems.every(i=>b.stems.includes(i))&&
		!t.multiplicity&&t.optionalRung===undefined&&!r.openBeamContacts?.some(z=>z.beam===t.id)).map(t=>t.id)
	const heads=r.heads.filter(h=>h.stems.includes(p.stem))
	const prior=structuredClone(heads)
	for(const h of heads)h.duration=null
	r.signals.push({kind:'grindă-ambiguă',source:'pen-beam-splice',stems:[p.stem],heads:heads.map(h=>h.id),family,prior,proof:p,hypothesis:true})
}
module.exports={candidates,apply}
