'use strict'
const {evidence}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a

// At the free end of a shaft, a separate branch reaches a staff row.
// The row continues to the other shaft. Its contact with the branch
// may be a crossing or a common segment ending on the row.
function hooks(ctx,im){
	const {g,r,rows,free}=ctx,{incident,byId,ink,strokes}=evidence(ctx,im)
	const at=(v,p)=>p&&g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
	const on=(e,s)=>s.lineIds.some(i=>ink(i).includes(e))
	const levels=e=>[...new Set(e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i)))]
	const out=[]
	let supported
	for(const s of r.stems){
		if(!s.freePoint||!s.heads.length||s.beams.length!==1||s.beamCount!==1)continue
		const b=r.beams.find(b=>b.id===s.beams[0]&&b.stems.length===2&&b.stems.includes(s.id))
		if(!b||!r.beamGroups.some(a=>a.length===2&&a.every(i=>b.stems.includes(i))))continue
		const t=r.stems.find(t=>t.id!==s.id&&b.stems.includes(t.id)&&t.staff===s.staff&&t.beams.length===1&&t.beams[0]===b.id)
		if(!t||!t.heads.length||![s,t].every(v=>r.links.beamStem.filter(q=>q.stemId===v.id&&q.beamId===b.id).length===1&&
			v.heads.every(h=>r.links.headStem.some(q=>q.headId===h&&q.stemId===v.id))))continue
		const terminal=g.nodes.filter(n=>at(n.id,s.freePoint))
		if(terminal.length!==1||terminal[0].masses.length!==1)continue
		const [node]=terminal,m=g.masses[node.masses[0]]
		if(incident[node.id].length!==1)continue
		const [end]=incident[node.id],base=other(end,node.id)
		if(!m.nodes.includes(base)||!end.lineIds.some(i=>s.lineIds.includes(i)))continue
		const shaft=incident[base].filter(e=>e!==end&&on(e,s))
		const beam=[...new Set(b.lineIds.flatMap(ink))].filter(e=>ends(e).filter(v=>m.nodes.includes(v)).length===1)
		if(shaft.length!==1||beam.length!==1||r.heads.some(h=>h.x===m.x&&h.y===m.y))continue
		for(const root of m.nodes)for(const branch of incident[root]){
			const fork=other(branch,root)
			if(branch===end||branch===shaft[0]||branch===beam[0]||incident[fork].length<3)continue
			const lines=branch.lineIds.filter(i=>free(i)&&ink(i).includes(branch))
			if(lines.length!==1)continue
			const [line]=lines,body=ink(line)
			if(body.some(e=>!ends(e).includes(fork))||body.includes(beam[0]))continue
			const rest=incident[fork].filter(e=>e!==branch)
			const tips=rest.filter(e=>incident[other(e,fork)].length===1&&e.lineIds.includes(line))
			if(tips.length!==1)continue
			const [tip]=tips,sides=rest.filter(e=>e!==tip)
			if(!sides.length||!sides.every(e=>levels(e).length===1))continue
			const [level]=levels(sides[0])
			if(!level.startsWith(s.staff+'/')||!sides.every(e=>levels(e).includes(level)))continue
			const returns=sides.filter(e=>other(e,fork)===base)
			if(returns.length!==sides.length-1)continue
			const start=sides.find(e=>!returns.includes(e))
			if(!returns.length&&(!body.includes(start)||!levels(tip).includes(level)||root!==base))continue
			if(returns.length&&!at(other(start,fork),t.freePoint))continue
			const route=[start],seen=new Set([fork,base])
			let v=other(start,fork)
			while(!seen.has(v)&&incident[v].length===2){
				seen.add(v)
				const e=incident[v].find(q=>!route.includes(q))
				if(!e||!levels(e).includes(level))break
				route.push(e)
				v=other(e,v)
			}
			if(seen.has(v)||body.some(e=>e!==branch&&!route.includes(e)))continue
			const shared=ends(beam[0]).includes(v)&&levels(beam[0]).includes(level)
			const peer=incident[v].filter(e=>!route.includes(e)&&on(e,t))
			if(!peer.length||!incident[v].some(e=>!route.includes(e)&&levels(e).includes(level)))continue
			const records=strokes.filter(u=>u.edges.includes(branch.id))
			if(records.length!==1||records[0].class||records[0].edges.some(i=>![branch,tip,...body].includes(byId.get(i))))continue
			const ids=[...new Set([...body.map(e=>e.id),...records[0].edges])].sort((a,b)=>a-b)
			if(r.symbols.some(q=>q.lineIds?.includes(line)||q.edges?.some(i=>ids.includes(i))))continue
			const paths=[...new Set([end,...shaft,...beam,branch,tip,...returns,...route,...peer])]
			if(!paths.every(e=>continuous([sampled(e)],g.nodes,im)))continue
			supported??=portSupport(g,im)
			if(!supported(m))continue
			out.push({stem:s.id,peer:t.id,primary:b.id,mass:m.id,level,shared,root,fork,line,tip:other(tip,fork),
				body:ids,records:[records[0].id],edges:paths.map(e=>e.id).sort((a,b)=>a-b)})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stem===q.stem||p.line===q.line))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
