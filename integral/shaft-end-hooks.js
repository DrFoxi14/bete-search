'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
const path=(es,a,b)=>singlePath(es.map(e=>({ends:ends(e),e})),a,b)?.route.map(q=>q.e)

// A separate terminal arm on the last shaft junction before a beam.
// Both head ports must reach the same beam along independent paths.
// The graph alone does not establish whether either head is filled.
function hooks(ctx,im){
	const {g,r,free}=ctx,{incident,byId,ink,strokes}=evidence(ctx,im)
	const carrier=s=>[...new Set(s.lineIds.flatMap(ink))]
	const out=[]
	for(const u of strokes){
		if(u.class||u.edges.length!==1||u.touches.stems.length!==1||u.touches.heads.length||u.touches.beams.length||u.touches.rows.length)continue
		const arm=byId.get(u.edges[0])
		const tip=ends(arm).find(i=>incident[i].length===1&&!g.nodes[i].masses.length)
		if(tip==null)continue
		const root=other(arm,tip)
		if(incident[root].length!==3||g.nodes[root].masses.length)continue
		const lines=arm.lineIds.filter(i=>free(i)&&ink(i).length===1&&ink(i)[0]===arm)
		if(lines.length!==1||r.symbols.some(q=>q.edges?.includes(arm.id)||q.lineIds?.includes(lines[0])))continue
		const s=r.stems.find(s=>s.id===u.touches.stems[0])
		if(!s||s.beams.length!==1)continue
		const b=r.beams.find(b=>b.id===s.beams[0]&&b.stems.length===2&&b.stems.includes(s.id))
		if(!b||!r.beamGroups.some(a=>a.length===2&&a.every(i=>b.stems.includes(i))))continue
		const t=r.stems.find(t=>t.id!==s.id&&b.stems.includes(t.id)&&t.staff===s.staff)
		if(!t||![s,t].every(v=>v.beams.length===1&&v.beams[0]===b.id&&v.beamCount===1&&v.heads.length===1&&
			r.links.headStem.some(q=>q.headId===v.heads[0]&&q.stemId===v.id)&&
			r.links.beamStem.filter(q=>q.stemId===v.id&&q.beamId===b.id).length===1))continue
		const shafts=[]
		for(const v of [s,t]){
			const es=carrier(v),nodes=[...new Set(es.flatMap(ends))]
			const a=nodes.filter(i=>at(g.nodes[i],v.headPoint)),z=nodes.filter(i=>at(g.nodes[i],v.freePoint))
			if(a.length!==1||z.length!==1)break
			const route=path(es,a[0],z[0])
			if(!route||route.includes(arm))break
			shafts.push({end:z[0],route})
		}
		if(shafts.length!==2)continue
		const [a,z]=shafts
		if(a.route.length<2||other(a.route.at(-1),a.end)!==root)continue
		const bridge=path([...new Set([...carrier(b),...carrier(t)])],a.end,z.end)
		if(!bridge||!bridge.some(e=>carrier(b).includes(e))||!carrier(b).includes(bridge[0]))continue
		const proof=[arm,...a.route,...z.route,...bridge]
		if(new Set(proof).size!==proof.length||!proof.every(e=>continuous([sampled(e)],g.nodes,im)))continue
		out.push({stem:s.id,peer:t.id,primary:b.id,root,tip,line:lines[0],body:[arm.id],records:[u.id],edges:proof.map(e=>e.id).sort((a,b)=>a-b)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.line===q.line))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
