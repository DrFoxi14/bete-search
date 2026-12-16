'use strict'
const {rimPaths}=require('./ink-rim-paths')
const {evidence}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a

// A trace inside the common row has independent rim contacts with both
// arms of one shaft. The opposite shaft must have neither contact.
function hooks(ctx,im){
	const {r,g,rows,free,raw}=ctx,{incident,ink}=evidence(ctx,im)
	const out=[]
	for(const e of g.edges){
		const sites=ends(e)
		if(sites.some(v=>incident[v].length!==4||g.nodes[v].masses.length))continue
		const carriers=e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e))
		const fragments=e.lineIds.filter(i=>free(i)&&ink(i).length===1&&ink(i)[0]===e)
		if(carriers.length!==1||fragments.length!==1)continue
		const [row]=carriers,[line]=fragments
		if(r.symbols.some(q=>q.edges?.includes(e.id)||q.lineIds?.includes(line)))continue
		const ports=[]
		for(const site of sites){
			const rest=incident[site].filter(q=>q!==e)
			const side=rest.filter(q=>ink(row).includes(q))
			if(side.length!==1)break
			const arms=rest.filter(q=>q!==side[0]).sort((a,b)=>a.id-b.id)
			const candidates=r.stems.filter(s=>s.freePoint&&s.beams.length===1&&s.beamCount===1&&rows.get(row).startsWith(s.staff+'/')&&
				arms.every(q=>s.lineIds.some(l=>ink(l).includes(q)))&&arms.some(q=>{
					const n=g.nodes[other(q,site)]
					return n.x===s.freePoint[0]&&n.y===s.freePoint[1]
				}))
			if(candidates.length!==1)break
			ports.push({site,stem:candidates[0],arms,side:side[0]})
		}
		if(ports.length!==2)continue
		const ss=ports.map(p=>p.stem)
		if(ss[0]===ss[1]||!r.beamGroups.some(a=>a.length===2&&ss.every(s=>a.includes(s.id))))continue
		const b=r.beams.find(b=>b.stems.length===2&&ss.every(s=>s.beams[0]===b.id&&b.stems.includes(s.id)&&
			r.links.beamStem.filter(q=>q.stemId===s.id&&q.beamId===b.id).length===1))
		if(!b||!ss.every(s=>s.heads.length&&s.heads.every(h=>r.links.headStem.some(q=>q.headId===h&&q.stemId===s.id))))continue
		const arcs=ports.flatMap(p=>p.arms)
		const paths=[...arcs,e,...ports.map(p=>p.side)]
		if(!paths.every(q=>continuous([sampled(q)],g.nodes,im)))continue
		const hits=rimPaths(raw.get(row),raw.get(line),arcs,im)
		if(hits.length!==2||hits.some(a=>a.length!==1))continue
		const owners=ports.filter(p=>p.arms.every(q=>hits.some(([i])=>arcs[i]===q)))
		if(owners.length!==1)continue
		const [{site:root,stem:s}]=owners,t=ss.find(v=>v!==s)
		out.push({stem:s.id,peer:t.id,primary:b.id,row,line,root,carrier:e.id,body:[],records:[],
			edges:paths.map(q=>q.id).sort((a,b)=>a-b)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.line===q.line))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
