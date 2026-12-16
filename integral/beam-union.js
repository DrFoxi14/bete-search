'use strict'
const {beam}=require('./beam-record')
const {supported}=require('./anchor-cycle')
const {portSupport}=require('./ink-ports')
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const inside=(a,b)=>a.every(i=>b.includes(i))
const same=(a,b)=>a.length===b.length&&inside(a,b)&&inside(b,a)
function hooks({r,g,rows},im){
	const out=[]
	for(const line of sorted(r.beams.map(b=>b.lineId).filter(i=>i!=null))){
		const bars=r.beams.filter(b=>b.lineId===line||b.lineIds?.includes(line))
		if(bars.length<2||rows.has(line)||bars.some(b=>b.lineId!==line||!same(b.lineIds||[],[line])||b.massIds?.length))continue
		const beams=sorted(bars.map(b=>b.id)),stems=sorted(bars.flatMap(b=>b.stems))
		const sites=r.stems.filter(s=>stems.includes(s.id))
		if(stems.length<2||sites.length!==stems.length||new Set(sites.map(s=>s.staff)).size!==1)continue
		const groups=r.beamGroups.filter(a=>a.some(i=>stems.includes(i)))
		if(!same(groups.flat(),stems))continue
		if(r.signals.some(t=>beams.includes(t.beam)||[...t.beams||[],...t.competingBeams||[]].some(i=>beams.includes(i))))continue
		if(sites.some(s=>!same(s.beams,bars.filter(b=>b.stems.includes(s.id)).map(b=>b.id))))continue
		if(bars.some(b=>!same(b.stems,r.links.beamStem.filter(t=>t.beamId===b.id).map(t=>t.stemId))))continue
		const owners=r.unexplained.filter(u=>u.touches.beams.some(i=>beams.includes(i)))
		if(owners.length!==1)continue
		const [owner]=owners
		if(!same(owner.touches.beams,beams)||!inside(owner.touches.stems,stems)||owner.touches.heads.length||owner.touches.barlines.length)continue
		const ports=sorted(owner.stemContacts.filter(t=>t.at==='liber').map(t=>t.stem))
		if(bars.some(b=>!b.stems.some(i=>ports.includes(i))))continue
		const es=g.edges.filter(e=>e.lineIds.includes(line))
		if(!es.length||!es.every(e=>supported([e],g.nodes,im)))continue
		const mass=owner.kind==='masă'?g.masses[owner.id]:null
		if(mass){
			if(!same(ports,stems)||!portSupport(g,im)(mass))continue
		}else if(!same(owner.lineIds,[line])||!inside(owner.edges,es.map(e=>e.id))||!supported(es,g.nodes,im))continue
		// Contract only a witnessed connected component. A repeated
		// line identifier alone is insufficient to join disjoint paths.
		const reached=new Set(mass?mass.nodes:[es[0].a])
		for(const v of reached)for(const e of es)if(e.a===v||e.b===v)reached.add(e.a+e.b-v)
		if(es.some(e=>!reached.has(e.a)))continue
		const contacts=sites.map(s=>{
			const shared=es.filter(e=>e.lineIds.includes(s.lineId))
			const joints=mass?g.edges.filter(e=>e.lineIds.includes(s.lineId)&&supported([e],g.nodes,im)&&
				[e.a,e.b].some(v=>mass.nodes.includes(v)&&es.some(q=>q.a===v||q.b===v))):[]
			return {stem:s.id,edges:sorted([...shared,...joints].map(e=>e.id))}
		}).sort((a,b)=>a.stem-b.stem)
		if(contacts.some(t=>!t.edges.length))continue
		out.push({line,beams,stems,edges:sorted(es.map(e=>e.id)),contacts,owner:{kind:owner.kind,id:owner.id},ports})
	}
	return out
}
function merge({r,raw},proof){
	const {beams,stems,line,owner}=proof,id=beams[0]
	const u=r.unexplained.find(t=>t.kind===owner.kind&&t.id===owner.id)
	const before={touches:u.touches.beams,sites:r.stems.filter(s=>stems.includes(s.id)),fragments:r.beams.filter(b=>beams.includes(b.id)),
		order:r.beams.map(b=>b.id),groups:r.beamGroups,links:r.links.beamStem}
	const bar={...beam(raw,id,line,stems),kind:'linie',massIds:[],strokes:sorted(before.fragments.flatMap(b=>b.strokes||[]))}
	r.beams=r.beams.filter(b=>!beams.includes(b.id)).concat(bar)
	r.stems=r.stems.map(s=>{
		if(!stems.includes(s.id))return s
		const alternatives=[...(s.alternatives||[])]
		if(s.beamCount!==1)alternatives.push({beamCount:s.beamCount,source:'segmentare anterioară'})
		return {...s,beams:[id],beamCount:1,alternatives}
	})
	r.links.beamStem=r.links.beamStem.filter(t=>!beams.includes(t.beamId)).concat(stems.map(stemId=>({beamId:id,stemId})))
	r.beamGroups=r.beamGroups.filter(a=>!a.some(i=>stems.includes(i))).concat([stems])
	u.touches.beams=[id]
	r.signals.push({kind:'grindă-ambiguă',source:'beam-union',stems,beams:[id],proof,before,hypothesis:true,
		note:'Traseu comun cu mai multe segmentări. Multiplicitatea și durata rămân deschise.'})
}
module.exports={hooks,merge}
