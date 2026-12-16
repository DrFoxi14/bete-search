'use strict'
const {evidence}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a

// At a staff crossing, the shaft and row continue independently.
// A loop on the row and a free arm share the junction. The chord
// on the peer shaft supports, but cannot prove, chord membership.
function hooks(ctx,im){
	const {g,r,rows,free}=ctx,{incident,byId,ink,strokes}=evidence(ctx,im)
	const out=[]
	const linked=(s,b)=>s.heads.every(h=>r.links.headStem.filter(t=>t.stemId===s.id&&t.headId===h).length===1)&&
		r.links.beamStem.filter(t=>t.stemId===s.id&&t.beamId===b.id).length===1
	for(const u of strokes){
		const t=u.touches
		if(u.class||u.edges.length!==1||t.stems.length!==1||t.heads.length||t.beams.length||t.barlines.length)continue
		const s=r.stems.find(s=>s.id===t.stems[0])
		if(!s||s.heads.length!==1||!s.beams.length)continue
		const beams=r.beams.filter(b=>s.beams.includes(b.id)&&b.stems.includes(s.id)&&b.stems.length>1)
		if(beams.length!==1)continue
		const [b]=beams
		const peers=r.stems.filter(q=>q.id!==s.id&&q.staff===s.staff&&b.stems.includes(q.id)&&q.beams.includes(b.id)&&q.heads.length>1)
		if(!linked(s,b)||!peers.some(q=>linked(q,b)))continue
		const arm=byId.get(u.edges[0])
		const tip=ends(arm).find(i=>incident[i].length===1&&!g.nodes[i].masses.length)
		if(tip==null)continue
		const root=other(arm,tip)
		if(g.nodes[root].masses.length)continue
		const paths=[...new Set(incident[root])]
		const loops=paths.filter(e=>e.a===e.b)
		if(loops.length!==1)continue
		const [loop]=loops,levels=loop.lineIds.filter(i=>rows.get(i)?.startsWith(s.staff+'/')&&ink(i).includes(loop))
		if(levels.length!==1)continue
		const [level]=levels,line=arm.lineIds.filter(i=>free(i)&&ink(i).length===1&&ink(i)[0]===arm)
		if(line.length!==1||ink(level).includes(arm)||r.symbols.some(q=>q.lineIds?.includes(line[0])||q.edges?.includes(arm.id)))continue
		const shaft=paths.filter(e=>s.lineIds.some(i=>ink(i).includes(e)))
		if(shaft.length!==2||shaft.includes(arm)||shaft.includes(loop))continue
		const row=paths.filter(e=>e!==loop&&e!==arm&&!shaft.includes(e))
		if(row.length!==2||!row.every(e=>ink(level).includes(e)))continue
		if(new Set([...row,...shaft].map(e=>other(e,root))).size!==4)continue
		if(!paths.every(e=>continuous([sampled(e)],g.nodes,im)))continue
		out.push({beam:b.id,parts:[{stem:s.id,root,body:[arm.id]}],level,loop:loop.id,line:line[0],
			records:[u.id],ledger:[],continuations:[],edges:paths.map(e=>e.id).sort((a,b)=>a-b)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.line===q.line||p.beam===q.beam))).sort((a,b)=>a.beam-b.beam)
}
module.exports={hooks}
