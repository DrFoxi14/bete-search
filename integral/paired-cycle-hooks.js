'use strict'
const {evidence}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a

// Two circuits share the candidate arm. One closes through a row and
// the shaft, the other through a separate section of shaft and beam.
// Only the unclaimed stroke contributes to the candidate beam.
function hooks(ctx,im){
	const {g,r,rows,free}=ctx,{incident,byId,ink,strokes}=evidence(ctx,im)
	const on=(e,s)=>s.lineIds.some(i=>ink(i).includes(e))
	const out=[]
	for(const u of strokes){
		if(u.class||![1,2].includes(u.edges.length)||u.touches.stems.length!==1||u.touches.heads.length||u.touches.beams.length)continue
		const s=r.stems.find(s=>s.id===u.touches.stems[0])
		if(!s?.freePoint||s.beams.length!==1||s.beamCount!==1)continue
		const b=r.beams.find(b=>b.id===s.beams[0]&&b.stems.length===2&&b.stems.includes(s.id))
		if(!b||!r.beamGroups.some(a=>a.length===2&&a.every(i=>b.stems.includes(i))))continue
		const t=r.stems.find(t=>t.id!==s.id&&b.stems.includes(t.id)&&t.staff===s.staff&&t.beams.length===1&&t.beams[0]===b.id)
		if(!t||![s,t].every(v=>v.heads.length&&v.heads.every(h=>r.links.headStem.some(q=>q.headId===h&&q.stemId===v.id))&&
			r.links.beamStem.filter(q=>q.stemId===v.id&&q.beamId===b.id).length===1))continue
		const body=u.edges.map(i=>byId.get(i))
		const lines=u.lineIds.filter(i=>free(i)&&body.every(e=>ink(i).includes(e)))
		if(lines.length!==1||r.symbols.some(q=>q.lineIds?.includes(lines[0])||q.edges?.some(i=>u.edges.includes(i))))continue
		const [line]=lines
		const tips=body.flatMap(ends).filter(v=>incident[v].filter(e=>on(e,s)).length===2)
		if(tips.length!==1||body.some(e=>on(e,b)||on(e,s)))continue
		const [root]=tips,arm=body.find(e=>ends(e).includes(root)),fork=other(arm,root)
		if(incident[fork].length!==3||incident[root].length!==3)continue
		const shaft=incident[root].filter(e=>e!==arm)
		const sides=incident[fork].filter(e=>e!==arm)
		const rowsToShaft=sides.filter(e=>shaft.some(q=>other(q,root)===other(e,fork)))
		if(rowsToShaft.length!==1)continue
		const [row]=rowsToShaft,cross=other(row,fork),tail=sides.find(e=>e!==row)
		const levels=row.lineIds.filter(i=>rows.get(i)?.startsWith(s.staff+'/')&&ink(i).includes(row))
		if(levels.length!==1)continue
		const [level]=levels,corner=other(tail,fork)
		const at=(v,p)=>p&&g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
		let back,join,end,extension=[]
		if(body.includes(tail)){
			if(incident[corner].length!==2)continue
			back=incident[corner].find(e=>e!==tail)
			join=other(back,corner)
			if(!back.lineIds.includes(level)||!incident[join].some(e=>on(e,b)&&ink(level).includes(e)))continue
			end=other(shaft.find(e=>other(e,root)!==cross),root)
		}else{
			if(body.length!==1||!ink(level).includes(tail))continue
			const links=incident[corner].filter(e=>on(e,t)&&at(other(e,corner),t.freePoint))
			const exits=incident[cross].filter(e=>on(e,s)&&at(other(e,cross),s.freePoint))
			if(links.length!==1||exits.length!==1)continue
			back=links[0]
			join=other(back,corner)
			end=other(exits[0],cross)
			extension=exits
		}
		if(![root,fork,cross,corner,join,end].every(v=>!g.nodes[v].masses.length)||
			new Set([root,fork,cross,corner,join,end]).size!==6)continue
		if(g.nodes[end].x!==s.freePoint[0]||g.nodes[end].y!==s.freePoint[1])continue
		const span=[...new Set(b.lineIds.flatMap(ink))]
		const path=singlePath(span.map(e=>({ends:ends(e),e})),join,end)
		if(!path||path.vertices.some(v=>[cross,root,corner,fork].includes(v)))continue
		const beam=path.route.map(q=>q.e)
		const paths=[arm,tail,row,back,...shaft,...extension,...beam]
		if(new Set(paths).size!==paths.length||!paths.every(e=>continuous([sampled(e)],g.nodes,im)))continue
		const keys=e=>sampled(e).points.map(p=>p.map(Math.round).join())
		const joints=new Set(paths.flatMap(ends).flatMap(v=>g.nodes[v].pixels.map(p=>p.join())))
		const footprints=paths.map(e=>new Set(keys(e)))
		if(!paths.every((e,i)=>keys(e).some(k=>!joints.has(k)&&!footprints.some((f,j)=>i!==j&&f.has(k)))))continue
		out.push({stem:s.id,peer:t.id,primary:b.id,root,fork,corner,cross,join,end,level,line,
			records:[u.id],body:body.map(e=>e.id).sort((a,b)=>a-b),edges:paths.map(e=>e.id).sort((a,b)=>a-b)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.line===q.line))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
