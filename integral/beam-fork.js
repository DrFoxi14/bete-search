'use strict'
const {evidence,chain}=require('./beam-lanes')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function forks(ctx,im){
	const {g,r,rows,free}=ctx,{incident,byId,ink,valid,strokes}=evidence(ctx,im)
	const open=new Set(strokes.filter(t=>!t.class).flatMap(t=>t.edges))
	const claimed=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const u=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const out=[]
	for(const t of strokes){
		if(t.touches?.beams?.length!==1||t.touches.stems.length||t.touches.heads.length||t.touches.barlines.length)continue
		const beam=r.beams.find(b=>b.id===t.touches.beams[0])
		if(!beam||r.beamGroups.filter(a=>beam.stems.every(i=>a.includes(i))).length!==1)continue
		const peers=r.stems.filter(s=>beam.stems.includes(s.id))
		if(!peers.length||peers.some(s=>!s.freePoint||s.staff!==peers[0].staff||!s.beams.includes(beam.id)))continue
		const staff=peers[0].staff
		if(!t.staves.includes(staff))continue
		const es=t.edges.map(i=>byId.get(i)),path=chain(es)
		if(!path||path.length<=2||path.some(i=>g.nodes[i].masses.length)||!valid(es))continue
		const common=es[0].lineIds.filter(i=>free(i)&&es.every(e=>ink(i).includes(e))&&ink(i).length===es.length)
		if(common.length!==1)continue
		const carrier=beam.lineIds.flatMap(ink)
		const joints=path.filter(i=>carrier.some(e=>ends(e).includes(i)))
		if(joints.length!==1)continue
		const [tip]=joints
		if(path[0]===tip)path.reverse()
		if(path.at(-1)!==tip)continue
		// The skeleton junctions can lie inside the head and beam.
		// Orient the sampled primitive by its visits to the two terminal edges.
		const key=p=>p.map(Math.round).join()
		const samples=ctx.raw.get(common[0]).points
		const visits=v=>{
			const edge=es.find(e=>ends(e).includes(v))
			const pixels=new Set(edge.points.map(key))
			return samples.flatMap((p,i)=>pixels.has(key(p))?[i]:[])
		}
		const first=visits(path[0]),last=visits(tip)
		if(!first.length||!last.length)continue
		if(first.at(-1)>=last[0]&&last.at(-1)>=first[0])continue
		const segment=[samples[0],samples.at(-1)]
		if(first[0]>last[0])segment.reverse()
		const x=u([g.nodes[tip].x,g.nodes[tip].y])
		if(!peers.some(s=>u(s.freePoint)<x)||!peers.some(s=>u(s.freePoint)>x))continue
		const contacts=[]
		for(const v of path.slice(1,-1)){
			const sides=incident[v].filter(e=>!es.includes(e))
			const across=incident[v].filter(e=>es.includes(e))
			const pair=a=>g.nodes[v].through?.some(p=>a.length===2&&a.every(e=>p.includes(e.id)))
			if(!pair(sides)||!pair(across)||!valid(sides))break
			const lanes=sides[0].lineIds.map(i=>rows.get(i)).filter(k=>k?.startsWith(staff+'/')&&sides[1].lineIds.some(i=>rows.get(i)===k))
			if(new Set(lanes).size!==1)break
			contacts.push({row:lanes[0],edges:ids(sides)})
		}
		if(contacts.length!==path.length-2||new Set(contacts.map(t=>t.row)).size!==contacts.length)continue
		const start=path[0],arms=incident[start].filter(e=>!es.includes(e))
		if(arms.length!==3||!valid(arms)||[...arms,...es].some(e=>!open.has(e.id)||claimed.has(e.id)))continue
		const leaves=arms.filter(e=>incident[other(e,start)].length===1)
		const branch=arms.filter(e=>incident[other(e,start)].length>2)
		if(leaves.length!==2||branch.length!==1||arms.some(e=>g.nodes[other(e,start)].masses.length))continue
		const lines=arms[0].lineIds.filter(i=>free(i)&&arms.every(e=>e.lineIds.includes(i))&&
			ink(i).includes(branch[0])&&leaves.some(e=>ink(i).includes(e)))
		if(lines.length!==1||r.heads.some(h=>h.lineId===lines[0]||h.x===g.nodes[start].x&&h.y===g.nodes[start].y))continue
		out.push({staff,start,tip,segment,line:common[0],fork:ids(arms),shaft:ids(es),contacts,beam:beam.id,stroke:t.id})
	}
	return out.filter(c=>!out.some(t=>t!==c&&[...t.fork,...t.shaft].some(i=>c.fork.includes(i)||c.shaft.includes(i))))
}
module.exports={forks}
