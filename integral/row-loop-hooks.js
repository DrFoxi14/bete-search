'use strict'
const {evidence}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a

// Between the same two sites, one edge follows the staff and the
// other has its own ink. Require a second loop on the same row.
function hooks(ctx,im){
	const {g,r,rows,free}=ctx,{incident,ink,strokes}=evidence(ctx,im)
	const candidates=[],out=[]
	for(const s of r.stems){
		if(!s.freePoint||!s.heads.length||s.beams.length!==1||s.beamCount!==1)continue
		const b=r.beams.find(b=>b.id===s.beams[0])
		if(!b||b.stems.length<2||!b.stems.includes(s.id))continue
		if(!r.beamGroups.some(a=>a.length===b.stems.length&&b.stems.every(i=>a.includes(i))))continue
		if(!b.stems.every(i=>r.links.beamStem.filter(q=>q.stemId===i&&q.beamId===b.id).length===1))continue
		if(!s.heads.every(i=>r.links.headStem.some(q=>q.stemId===s.id&&q.headId===i)))continue
		const carrier=[...new Set(s.lineIds.flatMap(ink))]
		const sites=[...new Set(carrier.flatMap(ends))].filter(i=>{
			const n=g.nodes[i]
			return n.x===s.freePoint[0]&&n.y===s.freePoint[1]
		})
		if(sites.length!==1)continue
		for(const end of incident[sites[0]].filter(e=>carrier.includes(e))){
			const root=other(end,sites[0])
			if(g.nodes[root].masses.length)continue
			for(const base of incident[root].filter(e=>e!==end)){
				const tip=other(base,root)
				if(tip===root||g.nodes[tip].masses.length)continue
				const levels=base.lineIds.filter(i=>rows.get(i)?.startsWith(s.staff+'/')&&ink(i).includes(base))
				if(levels.length!==1)continue
				const [level]=levels
				const arms=incident[tip].filter(e=>other(e,tip)===root&&!ink(level).includes(e))
				if(arms.length!==1)continue
				const [arm]=arms,lines=arm.lineIds.filter(i=>free(i)&&ink(i).length===1&&ink(i)[0]===arm)
				if(lines.length!==1||r.symbols.some(q=>q.lineIds?.includes(lines[0])||q.edges?.includes(arm.id)))continue
				const records=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges.includes(arm.id))
				if(records.some(u=>!strokes.includes(u)||u.class||u.edges.length!==1))continue
				const shaft=incident[root].filter(e=>e!==end&&e!==arm&&e!==base&&carrier.includes(e))
				if(shaft.length!==1||!incident[tip].some(e=>e!==base&&ink(level).includes(e)))continue
				const paths=[end,...shaft,base,arm]
				if(new Set(paths).size!==paths.length||!paths.every(e=>continuous([sampled(e)],g.nodes,im)))continue
				candidates.push({stem:s.id,primary:b.id,root,tip,line:lines[0],level,paths,
					body:[arm.id],records:records.map(u=>u.id).sort((a,b)=>a-b)})
			}
		}
	}
	for(const {paths,...a} of candidates){
		const peers=candidates.filter(b=>a.primary===b.primary&&a.stem!==b.stem&&a.level===b.level&&a.line!==b.line)
		if(peers.length!==1)continue
		const [b]=peers
		if(candidates.filter(c=>c.primary===a.primary&&c.level===a.level).length!==2)continue
		const route=singlePath(ink(a.level).map(e=>({ends:ends(e),e})),a.root,b.root)
		if(!route)continue
		const bridge=route.route.map(t=>t.e)
		if(!bridge.every(e=>continuous([sampled(e)],g.nodes,im)))continue
		const edges=[...new Set([...paths,...b.paths,...bridge].map(e=>e.id))].sort((a,b)=>a-b)
		out.push({...a,peer:b.stem,edges,rowLoop:true})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.line===q.line))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
