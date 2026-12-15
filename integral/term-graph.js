'use strict'
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
function splitRoute(es,beams,nodes){
	const contacts=beams.map(i=>es.filter(e=>e.lineIds.includes(i)))
	if(contacts.some(a=>a.length!==1)||contacts[0][0]===contacts[1][0])return
	const [a,b]=contacts.map(t=>t[0])
	const joints=ends(a).filter(i=>ends(b).includes(i))
	const tips=es.flatMap(e=>ends(e).filter(v=>nodes[v].degree===1))
	if(joints.length!==1||tips.length!==1)return
	const [joint]=joints,[tip]=tips
	const exit=es.find(e=>ends(e).includes(tip))
	const fork=ends(exit).find(i=>i!==tip)
	if(fork===undefined||nodes[fork].degree<3)return
	const shaft=es.filter(e=>ends(e).includes(fork)&&ends(e).includes(joint))
	if(shaft.length!==1||[a,b].includes(shaft[0]))return
	return {fork,joint,tip}
}
function repairs({relations:r,res},im){
	const g=res.graph,rows=new Map(r.staves.flatMap(t=>t.rows.flatMap((row,i)=>row.lineIds.map(id=>[id,t.id+'/'+i]))))
	const used=new Set([...r.stems,...r.barlines,...r.beams].flatMap(t=>t.lineIds))
	const lines=new Map(res.lines.map(l=>[l.id,l])),edges=new Map(res.lines.map(l=>[l.id,[]]))
	for(const e of g.edges)for(const id of e.lineIds)edges.get(id).push(e)
	const valid=i=>supported(edges.get(i),g.nodes,im)
	const point=v=>[g.nodes[v].x,g.nodes[v].y]
	const proposals=[]
	for(const b of r.beams){
		const ss=b.stems.map(id=>r.stems.find(s=>s.id===id))
		if(ss.length<2||!ss.every(s=>s.staff===ss[0].staff&&s.beams.length===1&&s.beams[0]===b.id&&s.heads.length<=1))continue
		const groups=r.beamGroups.filter(a=>a.some(i=>b.stems.includes(i)))
		if(groups.length!==1||groups[0].length!==ss.length||!b.stems.every(i=>groups[0].includes(i)))continue
		if(b.lineIds.length===2&&ss.filter(s=>!s.heads.length).length===1){
			const s=ss.find(s=>!s.heads.length)
			const route=splitRoute(edges.get(s.lineId),b.lineIds,g.nodes)
			if(!route||!b.lineIds.every(valid)||!valid(s.lineId))continue
			const onTip=edges.get(s.lineId).find(e=>ends(e).includes(route.tip))
			const xy=onTip.points[onTip.points.length>>1].map(Math.round)
			if(!im.v[xy[1]*im.width+xy[0]])continue
			proposals.push({kind:'split',beam:b.id,id:s.id,xy,from:point(route.fork),to:point(route.joint)})
		}
		// A partial second band ends on the old group. Only the band
		// sharing a terminal ink region can extend to another stem.
		if(b.lineIds.length===2&&ss.every(s=>s.heads.length===1&&s.beamCount===2)){
			for(const line of b.lineIds){
				const other=b.lineIds.find(i=>i!==line)
				if(!edges.get(other).some(e=>ss.every(s=>e.lineIds.includes(s.lineId))))continue
				if(!edges.get(line).some(e=>ss.every(s=>e.lineIds.includes(s.lineId))))continue
				const tips=edges.get(line).flatMap(ends).filter(v=>g.nodes[v].degree===1&&g.nodes[v].masses.length)
				if(tips.length!==1||g.nodes[tips[0]].masses.length!==1)continue
				const m=g.masses[g.nodes[tips[0]].masses[0]]
				for(const s of r.stems){
					if(s.staff!==ss[0].staff||s.beams.length||s.beamCount||s.heads.length!==2||s.lineIds.length!==2)continue
					if(r.beamGroups.some(a=>a.includes(s.id)))continue
					const es=edges.get(s.lineId),x=s.lineIds.find(i=>i!==s.lineId)
					const touches=[...new Set(es.flatMap(ends).filter(v=>m.nodes.includes(v)))]
					if(touches.length!==1||!es.some(e=>e.lineIds.includes(x)))continue
					const heads=s.heads.map(i=>r.heads.find(h=>h.id===i))
					if(heads.some(h=>h.stems.length!==1||h.stems[0]!==s.id))continue
					const atBeam=heads.filter(h=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&h.x>=a&&h.x<=b))
					if(atBeam.length!==1)continue
					const loopHead=heads.find(h=>h!==atBeam[0])
					const loops=es.filter(e=>e.a===e.b&&e.lineIds.some(i=>rows.has(i))&&
						e.points.some(([u,v])=>Math.round(u)===Math.round(loopHead.x)&&Math.round(v)===Math.round(loopHead.y)))
					if(loops.length!==1||!edges.get(x).some(e=>ends(e).includes(loops[0].a)))continue
					if(![line,other,s.lineId,x].every(valid))continue
					const pts=lines.get(x).points,xy=pts[pts.length>>1].map(Math.round)
					if(!im.v[xy[1]*im.width+xy[0]])continue
					const {x1,y1,x2,y2}=lines.get(s.lineId).seg
					proposals.push({kind:'join',beam:b.id,id:s.id,xy,from:[x1,y1],to:[x2,y2],extend:line,
						head:loopHead.id,retired:atBeam[0].id})
				}
			}
		}
		if(ss.length!==2||b.lineIds.length!==1||!ss.every(s=>s.heads.length===1&&s.beamCount===1))continue
		for(const s of ss.filter(v=>v.lineIds.length===2)){
			const t=ss.find(v=>s!==v),x=s.lineIds.find(i=>i!==s.lineId),ex=edges.get(x)
			const row=i=>(ex||[]).filter(e=>e.lineIds.includes(i)).flatMap(e=>e.lineIds.filter(k=>rows.has(k)).map(k=>rows.get(k)))
			if(!row(s.lineId).some(k=>k.startsWith(s.staff+'/')&&row(t.lineId).includes(k)))continue
			if(!ex||r.heads.find(h=>h.id===s.heads[0])?.stems.length!==1)continue
			if(ex.flatMap(ends).filter(i=>g.nodes[i].degree===1).length!==1)continue
			const hooks=edges.get(t.lineId).flatMap(e=>e.lineIds.filter(i=>!used.has(i)&&!rows.has(i)&&edges.get(i).length===1&&ends(e).some(v=>g.nodes[v].degree===1)))
			if(hooks.length!==1||![x,s.lineId,t.lineId,b.lineId,hooks[0]].every(valid))continue
			const pts=lines.get(x).points,xy=pts[pts.length>>1].map(Math.round)
			if(!im.v[xy[1]*im.width+xy[0]])continue
			const {x1,y1,x2,y2}=lines.get(s.lineId).seg
			proposals.push({kind:'fork',beam:b.id,id:s.id,head:s.heads[0],xy,from:[x1,y1],to:[x2,y2],hook:hooks[0],anchor:t.id})
		}
	}
	return proposals.filter(p=>!proposals.some(q=>p!==q&&(p.id===q.id||p.beam===q.beam||p.hook!==undefined&&p.hook===q.hook)))
}
module.exports={repairs,splitRoute}
