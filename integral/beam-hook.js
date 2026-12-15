'use strict'
const {singlePath}=require('./chord-path')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const sites=es=>[...new Set(es.flatMap(ends))]
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
const contains=(m,h)=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b)

// A composite primary may have several incompatible decompositions.
// Its union must be a single chain before we project a rhythmic count.
function chain(edges){
	const es=[...new Set(edges)],vs=sites(es)
	const degree=v=>es.reduce((n,e)=>n+Number(e.a===v)+Number(e.b===v),0)
	const tips=vs.filter(v=>degree(v)===1)
	if(tips.length!==2||vs.some(v=>degree(v)>2))return false
	const path=singlePath(es.map(endsOf),...tips)
	return path?.route.length===es.length
}
const endsOf=e=>({ends:ends(e),e})

// Walk from the head mass, through the staff, to a fork and on to
// the primary beam. The free tip of the shaft can overshoot that beam.
function hooks({r,g,edges,free,rows},im){
	const incident=g.nodes.map(()=>[])
	for(const e of g.edges)for(const v of ends(e))incident[v].push(e)
	const out=[]
	for(const s of r.stems){
		if(s.beams.length!==1||s.beamCount!==1||s.heads.length!==1)continue
		const h=r.heads.find(v=>v.id===s.heads[0])
		if(h?.hollow!==false||h.stems.length!==1||h.stems[0]!==s.id)continue
		const b=r.beams.find(t=>t.id===s.beams[0])
		if(!b||!b.stems.includes(s.id)||b.stems.length<2)continue
		const es=[...new Set(s.lineIds.flatMap(i=>edges.get(i)))],vs=sites(es)
		const start=vs.filter(v=>at(g.nodes[v],s.headPoint)),tip=vs.filter(v=>at(g.nodes[v],s.freePoint))
		if(start.length!==1||tip.length!==1)continue
		const mass=g.nodes[start[0]].masses.filter(i=>contains(g.masses[i],h))
		if(mass.length>1)continue
		const path=singlePath(es.map(endsOf),start[0],tip[0])
		if(!path)continue
		const route=path.route.map(t=>t.e)
		const beam=b.lineIds.flatMap(i=>edges.get(i)),ports=sites(beam)
		const masses=new Set(ports.flatMap(v=>g.nodes[v].masses))
		const touches=v=>ports.includes(v)||g.nodes[v].masses.some(i=>masses.has(i)&&i!==mass[0])
		const contact=path.vertices.findIndex(touches)
		if(contact<1)continue
		const crossingBefore=k=>path.vertices.slice(0,k).find(v=>es.some(t=>ends(t).includes(v)&&t.lineIds.some(i=>rows.get(i)?.startsWith(s.staff+'/'))))
		const joint=path.vertices[contact],crossing=crossingBefore(contact)
		if(contact<route.length&&crossing!==undefined&&beam.includes(route[contact])){
			const row=e=>e.lineIds.some(i=>rows.get(i)?.startsWith(s.staff+'/'))
			const add=(type,line,tipEdge,branch,extra=[])=>{
				const leaf=ends(tipEdge).find(v=>g.nodes[v].degree===1&&!g.nodes[v].masses.length)
				if(leaf===undefined||r.heads.some(t=>t.lineId===line))return
				if(!supported([...route,...branch,...extra],g.nodes,im))return
				out.push({type,stem:s.id,parent:b.id,head:h.id,line,leaf,joint,crossing,contact:joint,
					edge:tipEdge.id,route:route.map(t=>t.id),branch:branch.map(t=>t.id),extra:extra.map(t=>t.id),
					ambiguous:b.lineIds.length>1&&!chain(beam)})
			}
			for(const arm of incident[joint]){
				if(route.includes(arm)||beam.includes(arm)||arm.a===arm.b)continue
				for(const line of arm.lineIds.filter(free)){
					const branch=edges.get(line)
					if(branch.length!==2||!chain(branch))continue
					const other=branch.find(e=>e!==arm)
					// The row and a private leaf meet the beam at the shaft.
					if(row(arm)&&ends(other).includes(joint)&&other.lineIds.length===1)
						add('row',line,other,branch)
					// A second tracing of the same leaf continues on the
					// primary beam. Only the common part is a candidate.
					if(!es.includes(arm)||row(arm)||ends(other).includes(joint))continue
					const witnesses=other.lineIds.filter(i=>i!==line&&free(i)&&arm.lineIds.includes(i))
					if(witnesses.length!==1)continue
					const extra=edges.get(witnesses[0]).filter(e=>!branch.includes(e))
					if(extra.length===1&&row(extra[0])&&beam.includes(extra[0])&&ends(extra[0]).some(v=>ends(other).includes(v)))
						add('overlap',line,other,branch,extra)
				}
			}
		}
		if(!mass.length)continue
		for(const e of es){
			if(route.includes(e)||e.a===e.b||e.lineIds.some(i=>rows.has(i)))continue
			const leaf=ends(e).find(i=>g.nodes[i].degree===1&&!g.nodes[i].masses.length)
			if(leaf===undefined)continue
			const joint=ends(e).find(i=>i!==leaf),k=path.vertices.indexOf(joint)
			if(k<=0||k>contact||k>=route.length||g.nodes[joint].masses.includes(mass[0]))continue
			const crossing=crossingBefore(k)
			if(crossing===undefined)continue
			const lines=e.lineIds.filter(free)
			if(lines.length!==1||edges.get(lines[0]).length!==1)continue
			const [line]=lines
			if(r.heads.some(t=>t.lineId===line)||r.stems.some(t=>t!==s&&t.lineIds.some(i=>e.lineIds.includes(i))))continue
			if(!supported([e,...route],g.nodes,im))continue
			out.push({type:'shaft',stem:s.id,parent:b.id,head:h.id,line,leaf,joint,crossing,contact:path.vertices[contact],
				edge:e.id,route:route.map(t=>t.id),ambiguous:b.lineIds.length>1&&!chain(beam)})
		}
	}
	return out.filter(c=>!out.some(t=>c!==t&&(c.stem===t.stem||c.line===t.line)))
}
module.exports={hooks,chain}
