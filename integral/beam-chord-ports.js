'use strict'
const {evidence,chain}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const other=(e,v)=>e.a+e.b-v
const contains=(m,h)=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&b>=Math.round(h.x))
function hooks(ctx,im){
	const {g,r,rows,isolated,free}=ctx
	const chords=isolated.filter(s=>s.heads.length>1&&s.heads.every(i=>{
		const h=r.heads.find(q=>q.id===i)
		return h&&h.staff===s.staff&&h.stems.length===1&&h.stems[0]===s.id&&h.hollow!==true&&
			r.links.headStem.some(t=>t.stemId===s.id&&t.headId===i)
	}))
	if(chords.length<2)return []
	const {incident,ink,valid,strokes}=evidence(ctx,im)
	const at=(s,v)=>g.nodes[v].x===s.freePoint?.[0]&&g.nodes[v].y===s.freePoint?.[1]
	const along=(s,e)=>e.lineIds.some(i=>s.lineIds.includes(i))
	const out=[]
	let support
	for(const u of strokes){
		if(u.class||u.assignedStem!=null||u.touches.beams.length||u.touches.barlines.length||u.touches.heads.length)continue
		const lines=u.lineIds.filter(i=>free(i)&&ink(i).length===u.edges.length&&ink(i).every(e=>u.edges.includes(e.id)))
		if(lines.length!==1)continue
		const [line]=lines,es=ink(line),path=chain(es)
		if(!path||!valid(es)||path.slice(1,-1).some(v=>g.nodes[v].masses.length))continue
		if(r.symbols.some(t=>t.lineIds?.includes(line)||t.edges?.some(i=>u.edges.includes(i))))continue
		const ends=[path[0],path.at(-1)]
		const contacts=ends.map(v=>{
			const options=[]
			for(const s of chords){
				const sites=[v,...g.nodes[v].masses.flatMap(i=>g.masses[i].nodes.filter(j=>j!==v&&at(s,j)))]
				for(const site of sites)for(const e of incident[site]){
					if(es.includes(e)||!along(s,e)||!valid([e]))continue
					const joint=other(e,site)
					if(path.includes(joint))continue
					const base={stem:s.id,node:v,site,joint,leg:e.id}
					if(site!==v){
						for(const mass of g.nodes[v].masses.filter(i=>g.masses[i].nodes.includes(site))){
							const m=g.masses[mass]
							if(r.heads.some(h=>contains(m,h))||r.symbols.some(t=>t.mass===mass||t.masses?.includes(mass)))continue
							support??=portSupport(g,im)
							if(support(m))options.push({...base,mass})
						}
						continue
					}
					if(at(s,v)||e.lineIds.includes(line))options.push(base)
					for(const core of g.nodes[joint].masses){
						const m=g.masses[core],heads=s.heads.filter(i=>contains(m,r.heads.find(h=>h.id===i)))
						if(heads.length!==1)continue
						for(const entry of m.nodes.filter(j=>j!==joint)){
							const incoming=incident[entry].filter(q=>along(s,q)&&!es.includes(q)&&valid([q]))
							if(!incoming.length||!at(s,v)&&!at(s,entry))continue
							support??=portSupport(g,im)
							if(!support({...m,nodes:[entry,joint]}))continue
							options.push({...base,core,entry,head:heads[0],incoming:sorted(incoming.map(q=>q.id))})
						}
					}
				}
			}
			return options
		})
		const solutions=[]
		for(const a of contacts[0])for(const b of contacts[1]){
			if(a.stem===b.stem||a.joint===b.joint)continue
			const pair=[a,b],stems=pair.map(t=>t.stem)
			const sites=stems.map(i=>chords.find(s=>s.id===i))
			if(sites[0].staff!==sites[1].staff||u.touches.stems.some(i=>!stems.includes(i)))continue
			let row
			if(pair.every(t=>t.core!=null)){
				if(a.core===b.core||!pair.some((t,i)=>at(sites[i],t.node)))continue
			}else{
				if(pair.some(t=>t.core!=null)||pair.filter(t=>t.mass!=null).length!==1)continue
				const bridges=incident[a.joint].filter(e=>other(e,a.joint)===b.joint&&sites.every(s=>along(s,e))&&
					e.lineIds.some(i=>rows.get(i)?.startsWith(sites[0].staff+'/'))&&valid([e]))
				if(bridges.length!==1)continue
				row=bridges[0].id
			}
			solutions.push({stems,line,stroke:u.id,edges:sorted(u.edges),contacts:pair,...(row==null?{}:{row})})
		}
		if(solutions.length===1)out.push(solutions[0])
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.line===q.line||p.stems.some(i=>q.stems.includes(i))))).sort((a,b)=>a.line-b.line)
}
module.exports={hooks}
