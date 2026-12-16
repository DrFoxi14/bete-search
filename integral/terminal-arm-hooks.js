'use strict'
const {evidence}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a

// A terminal side branch is an incidence hypothesis. The other end
// of the shaft may lack a path to the common beam or have other owners.
function hooks(ctx,im){
	const {g,r,free}=ctx,{incident,ink,byId,strokes}=evidence(ctx,im)
	const out=[]
	let support
	for(const u of strokes){
		if(u.class&&u.class!=='linie-suplimentară')continue
		const t=u.touches
		if(u.edges.length!==1||t.stems.length!==1||t.heads.length||t.beams.length||t.rows.length||t.barlines.length)continue
		const s=r.stems.find(s=>s.id===t.stems[0])
		if(!s?.freePoint||!s.heads.length||s.beams.length!==1||s.beamCount!==1)continue
		const b=r.beams.find(b=>b.id===s.beams[0])
		if(!b||b.stems.length<2||!b.stems.includes(s.id)||new Set(b.stems).size!==b.stems.length)continue
		if(!r.beamGroups.some(a=>a.length===b.stems.length&&b.stems.every(i=>a.includes(i))))continue
		if(!b.stems.every(i=>r.links.beamStem.filter(q=>q.stemId===i&&q.beamId===b.id).length===1))continue
		if(!s.heads.every(i=>r.links.headStem.some(q=>q.stemId===s.id&&q.headId===i)))continue
		const arm=byId.get(u.edges[0])
		const tip=ends(arm).find(i=>incident[i].length===1&&!g.nodes[i].masses.length)
		if(tip==null)continue
		const root=other(arm,tip),shaft=incident[root].filter(e=>e!==arm)
		if(shaft.length!==2||g.nodes[root].masses.length>1)continue
		const [mass]=g.nodes[root].masses
		if(mass!=null){
			support??=portSupport(g,im)
			if(!support(g.masses[mass]))continue
		}
		if(!s.lineIds.some(i=>shaft.every(e=>e.lineIds.includes(i))&&shaft.some(e=>ink(i).includes(e))))continue
		const ports=shaft.map(e=>other(e,root)).filter(i=>{
			const n=g.nodes[i]
			return n.x===s.freePoint[0]&&n.y===s.freePoint[1]
		})
		if(ports.length!==1)continue
		const lines=arm.lineIds.filter(i=>free(i)&&ink(i).length===1&&ink(i)[0]===arm)
		if(lines.length!==1||r.symbols.some(q=>q.lineIds?.includes(lines[0])||q.edges?.includes(arm.id)))continue
		const paths=[arm,...shaft]
		if(!paths.every(e=>continuous([sampled(e)],g.nodes,im)))continue
		out.push({stem:s.id,primary:b.id,root,tip,mass,port:ports[0],line:lines[0],body:[arm.id],records:[u.id],
			edges:paths.map(e=>e.id).sort((a,b)=>a-b),terminalArm:true,alternative:u.class})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.line===q.line))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
