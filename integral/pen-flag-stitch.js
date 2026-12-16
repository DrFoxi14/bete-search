'use strict'
const {span}=require('./bridge-path')
const {supported}=require('./anchor-cycle')
const {primitives}=require('./pen-motifs')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const reserved=new Set([...r.symbols,...r.beams].flatMap(t=>t.edges||[]))
	const free=new Map()
	for(const q of r.unexplained){
		if(q.kind!=='trăsătură'||q.class||q.assignedStem!=null||used.has(q.id)||!q.edges?.length)continue
		if(q.touches.heads.length||q.touches.beams.length||q.touches.barlines.length||q.touches.masses.length)continue
		for(const i of q.edges)if(!reserved.has(i))free.set(i,free.has(i)?null:q)
	}
	for(const s of r.stems){
		if(!s.freePoint||!s.headPoint||s.beams.length||s.beamCount||s.heads.length!==1)continue
		if(r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))continue
		const h=r.heads.find(q=>q.id===s.heads[0]),staff=r.staves.find(t=>t.id===s.staff)
		if(!staff||!h||only(h.stems)!==s.id||h.staff!==s.staff)continue
		const site=p=>only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))?.id
		const tip=site(s.freePoint),base=site(s.headPoint)
		if(tip===undefined||base===undefined||base===tip)continue
		const starts=at.get(tip)?.filter(e=>free.get(e.id)?.stemContacts?.some(t=>t.stem===s.id&&t.at==='liber'))
		if(!starts?.length)continue
		const rail=g.edges.filter(e=>edges.get(e.id).some(i=>s.lineIds.includes(i)))
		const shaft=span(rail,[tip,base])
		if(!shaft)continue
		const trunk=shaft.route.map(t=>only(t.edges))
		if(trunk.includes(undefined)||!supported(trunk,g.nodes,im))continue
		if(shaft.vertices[0]!==tip)shaft.vertices.reverse()
		const row=e=>only(staff.rows.flatMap((t,i)=>t.lineIds.some(k=>edges.get(e.id).includes(k))?[i]:[]))
		const rows=(vs,path)=>{
			const seq=[]
			for(const j of vs){
				const hits=new Set(at.get(j).filter(e=>!path.includes(e)).map(row).filter(i=>i!==undefined))
				if(hits.size>1)return []
				for(const i of hits)if(i!==seq.at(-1))seq.push(i)
			}
			return seq
		}
		for(const first of starts){
			const path=[],vs=[tip],parts=new Set()
			let next=first
			while(next){
				const v=next.a+next.b-vs.at(-1)
				if(shaft.vertices.includes(v)||vs.includes(v)||g.nodes[v].masses.length)break
				const part=free.get(next.id)
				if(part){
					if(part.touches.stems.some(i=>i!==s.id))break
					parts.add(part)
				}
				path.push(next)
				vs.push(v)
				const rest=at.get(v).filter(e=>e!==next)
				if(!rest.length)break
				const choices=rest.filter(e=>free.get(e.id))
				if(!choices.length&&part){
					// The stroke inventory stops at a staff edge. Only cross
					// that edge if the next vertex resumes a free stroke.
					for(const e of rest){
						if(free.has(e.id)||reserved.has(e.id)||trunk.includes(e))continue
						const j=e.a+e.b-v
						if(shaft.vertices.includes(j)||vs.includes(j))continue
						const shared=only(staff.rows.flatMap((t,i)=>t.lineIds.some(k=>e.lineIds.includes(k))?[i]:[]))
						if(shared===undefined||![v,j].every(z=>at.get(z).some(q=>q!==e&&row(q)===shared)))continue
						if(at.get(j).some(q=>free.get(q.id)))choices.push(e)
					}
				}
				next=only(choices)
			}
			if(parts.size<2||at.get(vs.at(-1)).length!==1)continue
			if([...parts].some(t=>!t.edges.every(i=>path.includes(g.edges[i]))))continue
			const contacts=rows(vs,path),owner=rows(shaft.vertices,trunk)
			if(contacts.length<2||!contacts.every((i,k)=>i===owner[k]))continue
			if(![1,-1].some(d=>contacts.every((v,i)=>!i||d*(v-contacts[i-1])>0)))continue
			if(!supported(path,g.nodes,im))continue
			out.push({stem:s.id,head:h.id,shaft:trunk.map(e=>e.id),contacts,arm:{edges:path.map(e=>e.id),sites:vs},
				items:[...parts].map(({id,kind})=>({id,kind}))})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||q.arm.edges.some(i=>p.arm.edges.includes(i)))))
}
function apply(input,p){
	require('./pen-flag-return').apply(input,p)
	input.relations.signals.at(-1).source='pen-flag-stitch'
}
module.exports={candidates,apply}
