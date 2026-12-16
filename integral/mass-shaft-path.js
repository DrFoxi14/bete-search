'use strict'
const {evidence,chain}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const ends=e=>[e.a,e.b]
function hooks(ctx,im){
	const {g,r}=ctx,{incident,ink,valid}=evidence(ctx,im),out=[]
	let support
	for(const b of r.beams){
		if(b.lineIds.length<2||b.stems.length!==2||b.stems[0]===b.stems[1])continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(!ss.every(s=>s?.freePoint&&s.beams.includes(b.id)&&r.links.beamStem.filter(t=>t.stemId===s.id&&t.beamId===b.id).length===1))continue
		const tips=ss.map(s=>g.nodes.flatMap((n,i)=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]?[i]:[]))
		if(tips.some(a=>a.length!==1))continue
		const vs=tips.flat(),options=[]
		for(const line of b.lineIds){
			const es=ink(line),path=chain(es)
			if(!path||!valid(es))continue
			for(const [a,z] of [[path[0],path.at(-1)],[path.at(-1),path[0]]])for(const j of [0,1]){
				if(path.some(v=>vs.includes(v)))continue
				const masses=g.nodes[a].masses.filter(m=>g.nodes[vs[j]].masses.includes(m))
				if(masses.length!==1)continue
				const tail=incident[z].filter(e=>ends(e).includes(vs[1-j])&&e.lineIds.some(k=>ss[1-j].lineIds.includes(k)))
				if(tail.length!==1||!valid(tail))continue
				support??=portSupport(g,im)
				const [mass]=masses
				if(!support(g.masses[mass]))continue
				options.push({id:b.id,line,mass,ports:[vs[j],a,z,vs[1-j]],tail:tail[0].id,body:es.map(e=>e.id).sort((a,b)=>a-b)})
			}
		}
		if(options.length!==1)continue
		const [p]=options
		if(p.line===b.lineId||r.symbols.some(t=>t.lineIds?.includes(p.line)||t.edges?.some(i=>p.body.includes(i))))continue
		if(r.beams.some(t=>t!==b&&t.lineIds.includes(p.line)))continue
		out.push(p)
	}
	return out.sort((a,b)=>a.id-b.id)
}
module.exports={hooks}
