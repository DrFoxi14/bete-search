'use strict'
const {evidence}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
const sorted=a=>a.map(e=>e.id).sort((a,b)=>a-b)

// Follow the row back to the common beam. The independent stroke
// must instead end in a free fork, with no contact on the peer shaft.
function hooks(ctx,im){
	const {g,r,rows,free}=ctx,{incident,ink,strokes}=evidence(ctx,im)
	const on=(e,s)=>s.lineIds.some(i=>ink(i).includes(e))
	const out=[]
	let support
	for(const b of r.beams){
		if(b.stems.length!==2||new Set(b.stems).size!==2||!r.beamGroups.some(a=>a.length===2&&b.stems.every(i=>a.includes(i))))continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(!ss.every(s=>s?.freePoint&&s.heads.length&&s.beams.length===1&&s.beams[0]===b.id&&
			s.beamCount===2&&s.alternatives?.some(a=>a.beamCount===1)&&
			r.links.beamStem.filter(q=>q.stemId===s.id&&q.beamId===b.id).length===1&&
			s.heads.every(h=>r.links.headStem.some(q=>q.stemId===s.id&&q.headId===h))))continue
		for(const s of ss){
			const t=ss.find(v=>v!==s)
			if(s.staff!==t.staff)continue
			const sites=[...new Set(s.lineIds.flatMap(ink).flatMap(ends))].filter(v=>at(g.nodes[v],s.freePoint))
			if(sites.length!==1)continue
			const [end]=sites,shaft=incident[end].filter(e=>on(e,s))
			if(shaft.length!==1||g.nodes[end].masses.length!==1)continue
			const m=g.masses[g.nodes[end].masses[0]]
			const beams=m.nodes.flatMap(v=>incident[v]).filter(e=>on(e,b))
			if(beams.length!==1)continue
			const [beam]=beams,join=ends(beam).find(v=>!m.nodes.includes(v))
			if(join==null||!at(g.nodes[join],t.freePoint))continue
			support??=portSupport(g,im)
			if(!support(m))continue
			for(const back of incident[join].filter(e=>on(e,t))){
				const peer=other(back,join)
				for(const side of incident[peer].filter(e=>e!==back&&!on(e,t))){
					const fork=other(side,peer)
					if(incident[fork].length!==3||g.nodes[fork].masses.length)continue
					for(const branch of incident[fork].filter(e=>e!==side)){
						const root=other(branch,fork)
						if(!m.nodes.includes(root)||on(branch,s)||on(branch,b))continue
						const levels=branch.lineIds.filter(i=>rows.get(i)?.startsWith(s.staff+'/')&&[branch,side,back].every(e=>ink(i).includes(e)))
						if(levels.length!==1)continue
						const stem=incident[fork].find(e=>e!==side&&e!==branch),tip=other(stem,fork)
						const leaves=incident[tip].filter(e=>e!==stem)
						if(g.nodes[tip].masses.length||leaves.length!==2||!leaves.every(e=>{
							const v=other(e,tip)
							return incident[v].length===1&&!g.nodes[v].masses.length
						}))continue
						const body=sorted([branch,stem,...leaves])
						const lines=branch.lineIds.filter(i=>free(i)&&sorted(ink(i)).join()===body.join())
						if(lines.length!==1)continue
						const [line]=lines,records=strokes.filter(u=>u.edges.some(i=>body.includes(i)))
						if(records.some(u=>u.class)||records.flatMap(u=>u.edges).sort((a,b)=>a-b).join()!==body.join())continue
						if(r.symbols.some(q=>q.lineIds?.includes(line)||q.edges?.some(i=>body.includes(i))))continue
						const paths=[...shaft,beam,back,side,branch,stem,...leaves]
						if(new Set(paths).size!==paths.length||!paths.every(e=>continuous([sampled(e)],g.nodes,im)))continue
						out.push({stem:s.id,peer:t.id,primary:b.id,mass:m.id,level:levels[0],root,fork,tip,line,
							records:sorted(records),body,edges:sorted(paths),normalizePeer:true})
					}
				}
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.primary===q.primary||p.line===q.line))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
