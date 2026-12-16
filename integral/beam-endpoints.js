'use strict'
const {paths}=require('./beam-port-paths')
const sorted=xs=>[...xs].sort((a,b)=>a-b)
// Keep the incidence count and the competing ink interpretation distinct.
// A through-contact on a shaft does not close its outer boundary.
function hooks(ctx,im){
	const {g,r}=ctx
	const candidates=[]
	for(const members of r.beamGroups){
		if(members.length<2||new Set(members).size!==members.length)continue
		if(r.beamGroups.some(m=>m!==members&&m.some(i=>members.includes(i))))continue
		const sites=r.stems.filter(s=>members.includes(s.id))
		if(sites.length!==members.length||!sites.some(s=>s.beamCount!==s.beams.length))continue
		if(sites.some(s=>!s.heads.length||s.detachedEnd!=null||s.heads.some(i=>{
			const h=r.heads.find(q=>q.id===i)
			return !h||h.hollow===true||h.stems.length!==1||h.stems[0]!==s.id
		})))continue
		if(r.signals.some(t=>t.stems?.some(i=>members.includes(i))&&
			['punte-deschisă','grindă-ambiguă','steag-ambiguu','contradicție-umplere'].includes(t.kind)))continue
		if(sites.some(s=>!Number.isSafeInteger(s.beamCount)||s.beamCount<1))continue
		const bars=r.beams.filter(b=>b.stems.some(i=>members.includes(i)))
		if(sites.some(s=>s.beams.length!==1||s.beamCount!==s.beams.length&&
			!s.alternatives?.some(a=>a.beamCount===s.beams.length&&a.source!=='steag')))continue
		if(bars.length!==1||bars[0].stems.length!==members.length||!members.every(i=>bars[0].stems.includes(i)))continue
		const links=r.links.beamStem.filter(t=>members.includes(t.stemId)||t.beamId===bars[0].id)
		if(links.length!==members.length||!members.every(i=>links.some(t=>t.stemId===i&&t.beamId===bars[0].id)))continue
		candidates.push(bars[0].id)
	}
	if(!candidates.length)return []
	const traces=paths(ctx,im,candidates)
	return traces.filter(p=>{
		if(traces.some(q=>q!==p&&q.beam===p.beam))return false
		return p.ports.every(({stem,node})=>{
			const s=r.stems.find(t=>t.id===stem),v=g.nodes[node]
			return s.freePoint?.[0]===v.x&&s.freePoint[1]===v.y
		})
	}).map(p=>({...p,stems:sorted(p.ports.map(t=>t.stem))}))
}
function merge({r},proof){
	const {stems}=proof
	const before=r.stems.filter(s=>stems.includes(s.id))
	r.stems=r.stems.map(s=>{
		if(!stems.includes(s.id)||s.beamCount===s.beams.length)return s
		const alternatives=s.alternatives.filter(a=>a.beamCount!==s.beams.length||a.source==='steag')
		alternatives.push({beamCount:s.beamCount,source:'citire anterioară a punții'})
		return {...s,beamCount:s.beams.length,alternatives}
	})
	r.signals.push({kind:'contact-terminal-comun',source:'beam-endpoints',stems,proof,before,hypothesis:true,
		note:'Numărul de incidențe este condiționat de segmentare. Citirea alternativă a punții rămâne deschisă.'})
}
module.exports={hooks,merge}
