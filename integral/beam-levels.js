'use strict'
const {supported}=require('./anchor-cycle')
const {contacts,disconnected}=require('./beam-span')
const sites=es=>[...new Set(es.flatMap(e=>[e.a,e.b]))].sort((a,b)=>a-b)
// Generate subsets in increasing cardinality. A route is minimal only
// when no proper subset already spans the same shafts.
function* subsets(lines,n,from=0){
	if(!n){yield [];return}
	for(let i=from;i<=lines.length-n;i++)
		for(const tail of subsets(lines,n-1,i+1))yield [lines[i],...tail]
}
function levels({r,g,edges,rows},im){
	const changes=[]
	const occupied=new Set([...r.stems,...r.barlines].flatMap(s=>s.lineIds))
	for(const b of r.beams){
		if(b.lineIds.length<2)continue
		const ss=r.stems.filter(s=>b.stems.includes(s.id))
		if(ss.length!==b.stems.length||!ss.every(s=>s.beams.includes(b.id)&&s.staff===ss[0].staff))continue
		const missing=ss.filter(s=>s.beamCount===s.beams.length+1)
		if(missing.length<2||ss.some(s=>!missing.includes(s)&&s.beamCount!==s.beams.length))continue
		if(ss.some(s=>s.alternatives?.some(a=>a.beamCount!==undefined&&a.beamCount!==s.beamCount)))continue
		const tracks=[],available=[]
		for(const line of b.lineIds){
			if(occupied.has(line)||rows.has(line)||r.beams.some(t=>t!==b&&t.lineIds.includes(line)))continue
			const es=edges.get(line)
			if(!es.length||disconnected(es)||!supported(es,g.nodes,im))continue
			available.push(line)
		}
		available.sort((a,b)=>a-b)
		for(let n=1;n<available.length;n++)for(const lines of subsets(available,n)){
			const es=[...new Set(lines.flatMap(i=>edges.get(i)))]
			if(disconnected(es)||!supported(es,g.nodes,im))continue
			const vs=sites(es)
			const ports=s=>sites(s.lineIds.flatMap(i=>edges.get(i))).filter(v=>vs.includes(v))
			const shared=s=>es.some(e=>e.lineIds.some(i=>s.lineIds.includes(i)))
			if(r.stems.some(s=>!ss.includes(s)&&shared(s)))continue
			for(const group of new Set([ss,missing])){
				if(tracks.some(t=>t.group===group&&t.lines.every(i=>lines.includes(i))))continue
				if(ss.some(s=>!group.includes(s)&&shared(s)))continue
				const vertices=contacts(group.map(ports))
				if(vertices)tracks.push({lines,vertices,group,es})
			}
		}
		const options=[]
		for(const a of tracks.filter(t=>t.group===ss)){
			for(const d of tracks.filter(t=>t.group===missing)){
				if(a.lines.some(i=>d.lines.includes(i))||ss.length===missing.length&&a.lines[0]>d.lines[0])continue
				const common=a.es.filter(e=>d.es.includes(e))
				if(common.length){
					if(common.some(e=>!missing.some(s=>e.lineIds.some(i=>s.lineIds.includes(i)))))continue
					if([a,d].some(t=>t.lines.some(i=>edges.get(i).every(e=>common.includes(e)))))continue
					if([a,d].some(t=>b.lineIds.some(i=>!t.lines.includes(i)&&edges.get(i).length&&edges.get(i).every(e=>t.es.includes(e)))))continue
				}
				options.push({beam:b.id,tracks:[a.lines,d.lines],vertices:[a.vertices,d.vertices],stems:missing.map(s=>s.id)})
			}
		}
		if(options.length===1)changes.push(options[0])
	}
	return changes.filter(c=>!changes.some(d=>d!==c&&d.stems.some(i=>c.stems.includes(i))))
}
module.exports={levels}
