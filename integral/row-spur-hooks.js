'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const sorted=a=>a.sort((a,b)=>a-b)

// A separately traced prefix on a staff row ends before the neighbouring
// shaft. The row itself continues. Neither reading fixes the duration.
function hooks(ctx,im){
	const {r,rows,free,raw}=ctx,{ink,incident,valid,strokes}=evidence(ctx,im),out=[]
	const linked=(s,b)=>s.beams.length===1&&s.beams[0]===b.id&&s.beamCount===1&&
		b.stems.includes(s.id)&&r.links.beamStem.filter(t=>t.stemId===s.id&&t.beamId===b.id).length===1
	for(const line of raw.keys()){
		if(!free(line))continue
		const es=ink(line),path=chain(es)
		if(!path)continue
		const carriers=es[0].lineIds.filter(i=>rows.has(i)&&es.every(e=>e.lineIds.includes(i)))
		if(carriers.length!==1||!valid(es))continue
		const [row]=carriers,body=sorted(es.map(e=>e.id))
		if(r.symbols.some(t=>t.lineIds?.includes(line)||t.edges?.some(i=>body.includes(i))))continue
		for(const [root,tip] of [[path[0],path.at(-1)],[path.at(-1),path[0]]]){
			const rest=incident[tip].filter(e=>!es.includes(e))
			if(rest.length!==1||!rest[0].lineIds.includes(row)||!valid(rest))continue
			const arm=incident[root].find(e=>es.includes(e))
			const owners=r.stems.filter(s=>s.lineIds.some(i=>arm.lineIds.includes(i)&&
				incident[root].some(e=>!es.includes(e)&&e.lineIds.includes(i))))
			if(owners.length!==1)continue
			const [s]=owners,b=r.beams.find(t=>t.id===s.beams[0])
			if(!b||!linked(s,b)||!s.heads.length||!s.heads.every(i=>r.links.headStem.some(t=>t.headId===i&&t.stemId===s.id)))continue
			const peers=r.stems.filter(t=>t!==s&&t.lineIds.some(i=>rest[0].lineIds.includes(i)))
			if(peers.length!==1||!linked(peers[0],b))continue
			const shaft=incident[root].filter(e=>!es.includes(e)&&s.lineIds.some(i=>arm.lineIds.includes(i)&&e.lineIds.includes(i)))
			if(!shaft.every(e=>valid([e])))continue
			const records=sorted(strokes.filter(t=>t.edges.some(i=>body.includes(i))).map(t=>t.id))
			out.push({stem:s.id,peer:peers[0].id,primary:b.id,row,line,root,tip,body,records,rowSpur:true,
				edges:sorted([...es,...rest,...shaft].map(e=>e.id))})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.line===q.line||p.body.some(i=>q.body.includes(i))))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
