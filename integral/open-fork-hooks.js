'use strict'
const {evidence}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const sorted=a=>a.map(e=>e.id).sort((a,b)=>a-b)

// A fork on a shaft whose common beam is reported by the ink bridge
// alone. Keep the untraced bridge explicit, even with a complete arm.
function hooks(ctx,im){
	const {g,r,free}=ctx,{incident,ink,strokes,byId}=evidence(ctx,im)
	const out=[]
	const terminal=v=>incident[v].length===1&&!g.nodes[v].masses.length
	for(const u of strokes){
		if(u.class||u.edges.length!==1||u.touches.stems.length!==1||u.touches.heads.length||u.touches.beams.length||u.touches.rows.length)continue
		const s=r.stems.find(s=>s.id===u.touches.stems[0])
		if(!s?.freePoint||!s.heads.length||s.beams.length!==1||s.beamCount!==1)continue
		if(!r.signals.some(q=>q.kind==='grindă-din-punte'&&q.stems.includes(s.id)&&q.skeleton===0&&q.count===1))continue
		const b=r.beams.find(b=>b.id===s.beams[0]&&b.stems.includes(s.id))
		if(!b||b.stems.length<2||!r.beamGroups.some(a=>a.length===b.stems.length&&b.stems.every(i=>a.includes(i))))continue
		if(!b.stems.every(i=>r.links.beamStem.filter(q=>q.stemId===i&&q.beamId===b.id).length===1))continue
		if(!s.heads.every(i=>r.links.headStem.some(q=>q.stemId===s.id&&q.headId===i)))continue
		const branch=byId.get(u.edges[0])
		for(const root of ends(branch)){
			const tip=other(branch,root)
			if(![root,tip].every(v=>incident[v].length===3&&!g.nodes[v].masses.length))continue
			const leaves=incident[tip].filter(e=>e!==branch)
			if(!leaves.every(e=>terminal(other(e,tip))))continue
			const body=sorted([branch,...leaves])
			const lines=branch.lineIds.filter(i=>free(i)&&sorted(ink(i)).join()===body.join())
			if(lines.length!==1)continue
			const [line]=lines,records=strokes.filter(q=>q.edges.some(i=>body.includes(i)))
			if(records.some(q=>q.class)||records.flatMap(q=>q.edges).sort((a,b)=>a-b).join()!==body.join())continue
			if(r.symbols.some(q=>q.lineIds?.includes(line)||q.edges?.some(i=>body.includes(i))))continue
			const shaft=incident[root].filter(e=>e!==branch)
			if(!s.lineIds.some(i=>shaft.every(e=>e.lineIds.includes(i))&&shaft.some(e=>ink(i).includes(e))))continue
			const ports=shaft.map(e=>other(e,root)).filter(terminal)
			if(ports.length!==1)continue
			const v=g.nodes[ports[0]]
			if(v.x!==s.freePoint[0]||v.y!==s.freePoint[1])continue
			const paths=[...shaft,branch,...leaves]
			if(!paths.every(e=>continuous([sampled(e)],g.nodes,im)))continue
			out.push({stem:s.id,primary:b.id,root,tip,line,records:sorted(records),body,edges:sorted(paths),openBridge:true})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.line===q.line))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
