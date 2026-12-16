'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {beamPath}=require('./pen-beam-path')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{edges,at}=primitives(res),options=[]
	const owns=(e,id)=>edges.get(e.id).includes(id)
	const free=[]
	for(const s of r.stems){
		if(!s.freePoint||!s.heads.length||s.beams.length||s.beamCount||s.alternatives?.length)continue
		if(!s.heads.every(id=>r.heads.some(h=>h.id===id&&h.stems.includes(s.id))))continue
		if(r.beamGroups.some(q=>q.includes(s.id))||r.links.beamStem.some(t=>t.stemId===s.id))continue
		if(r.openBeamContacts?.some(p=>p.contacts.some(t=>t.stem===s.id)))continue
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!tip)continue
		const shaft=only((at.get(tip.id)||[]).filter(e=>s.lineIds.some(k=>owns(e,k))))
		if(shaft)free.push({s,tip,shaft})
	}
	for(const {s,tip,shaft} of free)for(const e of at.get(tip.id)){
		if(e===shaft||e.a===e.b)continue
		const line=only(edges.get(e.id))
		if(line===undefined||r.beams.some(b=>b.lineIds.includes(line)))continue
		const row=only(r.staves.find(t=>t.id===s.staff)?.rows.filter(q=>q.lineIds.includes(line))||[])
		if(!row)continue
		const w=g.nodes[e.a+e.b-tip.id]
		for(const id of w.masses){
			const mass=g.masses.find(m=>m.id===id)
			const branch=only(mass.through.filter(q=>q.includes(e.id)))
			if(!branch)continue
			const end=g.edges[branch.find(k=>k!==e.id)]
			if(!end||!owns(end,line)||![end.a,end.b].includes(w.id)||g.nodes[end.a+end.b-w.id].degree!==1)continue
			for(const {s:b,tip:u,shaft:second} of free){
				if(s===b||s.staff!==b.staff||u===w||!u.masses.includes(id)||s.heads.some(h=>b.heads.includes(h)))continue
				// The second path through the mass carries the same row
				// on both sides, independently of the terminating branch.
				const paths=[]
				for(const pair of mass.through){
					if(pair.some(k=>branch.includes(k)))continue
					const arms=pair.map(k=>g.edges[k])
					if(![u,w].every(v=>arms.some(t=>[t.a,t.b].includes(v.id))))continue
					for(const k of row.lineIds)if(k!==line&&arms.every(t=>owns(t,k))){
						const outer=only(at.get(tip.id).filter(t=>t!==shaft&&t!==e&&owns(t,k)))
						if(outer)paths.push({row:k,arms:[...pair,outer.id]})
					}
				}
				if(paths.length!==1)continue
				const path=[shaft,e,end,second,...paths[0].arms.map(k=>g.edges[k])]
				if(new Set(path).size!==path.length||!mass.runs?.length)continue
				// Interior runs belong to the contracted mass, not to
				// the endpoints of its individual skeleton edges.
				const pixels=mass.runs.flatMap(([y,l,z])=>Array.from({length:z-l+1},(_,i)=>[l+i,y]))
				const nodes=g.nodes.slice()
				nodes[w.id]={...w,pixels:[...w.pixels,...pixels]}
				if(!supported(path,nodes,im))continue
				options.push({line,stems:[s.id,b.id],tips:[tip.id,u.id],mass:id,edges:[e.id,end.id],
					shafts:[shaft.id,second.id],...paths[0]})
			}
		}
	}
	return options.filter(p=>!options.some(q=>q!==p&&(p.line===q.line||p.stems.some(i=>q.stems.includes(i)))))
}
function apply(r,p,res){
	const id=Math.max(-1,...r.beams.map(t=>t.id))+1
	const ss=p.stems.map(i=>r.stems.find(s=>s.id===i))
	const hs=r.heads.filter(h=>ss.some(s=>s.heads.includes(h.id)))
	const prior=structuredClone({stems:ss,heads:hs,incidences:[]})
	r.beams.push(beamPath(res,id,p.stems,p.edges,[p.line]))
	r.beamGroups.push([...p.stems])
	for(const [i,s] of ss.entries()){
		s.alternatives=[{source:'pen-shared-tip',beamCount:s.beamCount}]
		Object.assign(s,{hypothesis:true,beams:[id],beamCount:1})
		r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:i?'mass':'joint'})
	}
	for(const [i,t] of r.signals.entries())if(t.incidence&&t.stems?.some(k=>p.stems.includes(k))){
		prior.incidences.push({i,incidence:structuredClone(t.incidence)})
		t.incidence.beams.push(id)
		t.incidence.beamStems=[...new Set([...t.incidence.beamStems,...p.stems])]
	}
	for(const h of hs)h.duration=null
	r.signals.push({kind:'grindă-ambiguă',source:'pen-shared-tip',proof:p,beam:id,stems:p.stems,heads:hs.map(h=>h.id),prior,hypothesis:true})
}
module.exports={candidates,apply}
