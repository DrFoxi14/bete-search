'use strict'
const {evidence}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]

// A branch from a shaft ends at a fork on the row leading to the
// other shaft. Require independent contact with the common beam.
function hooks(ctx,im){
	const {g,r,rows,free}=ctx,{incident,byId,ink,strokes}=evidence(ctx,im)
	const on=(e,s)=>s.lineIds.some(i=>ink(i).includes(e))
	const out=[]
	let support
	for(const b of r.beams){
		if(b.stems.length!==2||!r.beamGroups.some(a=>a.length===2&&a.every(i=>b.stems.includes(i))))continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(!ss.every(s=>s?.freePoint&&s.heads.length&&s.beams.length===1&&s.beams[0]===b.id&&
			r.links.beamStem.filter(q=>q.stemId===s.id&&q.beamId===b.id).length===1&&
			s.heads.every(h=>r.links.headStem.some(q=>q.stemId===s.id&&q.headId===h))))continue
		for(const s of ss){
			const t=ss.find(v=>v!==s)
			if(!t||s.staff!==t.staff||s.beamCount!==1||!s.alternatives?.some(a=>a.beamCount===2))continue
			const endsOfShaft=[...new Set(s.lineIds.flatMap(ink).flatMap(ends))].filter(v=>at(g.nodes[v],s.freePoint))
			if(endsOfShaft.length!==1)continue
			const [end]=endsOfShaft,atEnd=incident[end].filter(e=>on(e,s))
			if(atEnd.length!==1||g.nodes[end].masses.length>1)continue
			const [shaft]=atEnd,m=g.masses[g.nodes[end].masses[0]]
			const sites=m?m.nodes:[end],beam=[...new Set(sites.flatMap(v=>incident[v]).filter(e=>on(e,b)))]
			if(beam.length!==1||beam[0]===shaft)continue
			if(m){
				support??=portSupport(g,im)
				if(!support(m))continue
			}
			const roots=m?m.nodes.filter(v=>v!==end):[other(shaft,end)]
			for(const root of roots)for(const branch of incident[root]){
				if(branch===shaft||on(branch,s)||on(branch,b))continue
				const fork=other(branch,root)
				if(incident[fork].length!==3||g.nodes[fork].masses.length)continue
				const lines=branch.lineIds.filter(i=>free(i)&&ink(i).includes(branch))
				if(lines.length!==1)continue
				const [line]=lines
				for(const side of incident[fork].filter(e=>e!==branch)){
					const levels=side.lineIds.filter(i=>rows.get(i)?.startsWith(s.staff+'/'))
					if(levels.length!==1)continue
					const [level]=levels,peer=other(side,fork)
					const across=incident[peer].filter(e=>e!==side&&on(e,t)&&!e.lineIds.includes(level))
					if(across.length!==2||!incident[peer].some(e=>e!==side&&ink(level).includes(e)))continue
					const remain=incident[fork].find(e=>e!==side&&e!==branch)
					const tip=other(remain,fork)
					if(m){
						if(!m.nodes.includes(tip)||!ends(beam[0]).includes(tip)||!ink(level).includes(remain)||!ink(level).includes(side))continue
					}else{
						if(!remain.lineIds.includes(line)||incident[tip].length!==1||g.nodes[tip].masses.length)continue
						if(!incident[root].some(e=>e!==branch&&e.lineIds.some(i=>rows.get(i)===rows.get(level)&&ink(i).includes(e))))continue
					}
					const records=strokes.filter(u=>u.edges.includes(branch.id))
					if(records.length!==1||records[0].class||records[0].edges.some(i=>![branch,remain].includes(byId.get(i))))continue
					const body=records[0].edges.slice().sort((a,b)=>a-b)
					if(r.symbols.some(q=>q.lineIds?.includes(line)||q.edges?.some(i=>body.includes(i))))continue
					const paths=[shaft,beam[0],branch,side,remain,...across]
					if(new Set(paths).size!==paths.length||!paths.every(e=>continuous([sampled(e)],g.nodes,im)))continue
					out.push({stem:s.id,peer:t.id,primary:b.id,mass:m?.id,level,root,fork,tip,line,
						records:[records[0].id],body,edges:paths.map(e=>e.id).sort((a,b)=>a-b)})
				}
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.line===q.line))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
