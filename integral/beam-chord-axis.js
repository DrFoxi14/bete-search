'use strict'
const {singlePath}=require('./chord-path')
const {portSupport}=require('./ink-ports')
const {evidence}=require('./beam-lanes')
const node=(g,p)=>g.nodes.find(n=>n.x===p?.[0]&&n.y===p?.[1])?.id
const route=(es,a,b)=>singlePath(es.map(e=>({ends:[e.a,e.b],e})),a,b)?.route.map(q=>q.e)
function hooks(ctx,im){
	const {g,r,isolated,edges,free,rows}=ctx
	const {valid,ink,strokes}=evidence(ctx,im)
	const out=[]
	for(const warning of r.signals){
		if(warning.kind!=='punte-deschisă'||warning.stems?.length!==2)continue
		for(const id of warning.stems){
			const tail=isolated.find(s=>s.id===id)
			const peer=isolated.find(s=>s.id!==id&&warning.stems.includes(s.id))
			if(!tail||!peer||tail.heads.length!==1||tail.lineIds.length!==1||tail.staff!==peer.staff)continue
			const axis=tail.lineIds[0],shared=tail.heads[0]
			const owners=r.stems.filter(s=>s.lineIds.includes(axis)&&s!==tail)
			if(owners.length!==1||rows.has(axis))continue
			const [lead]=owners
			if(!isolated.includes(lead)||lead.staff!==tail.staff||lead.lineIds.length!==1||!lead.heads.includes(shared)||lead.heads.length<2)continue
			if(!warning.near?.includes(lead.id)||r.signals.some(t=>t!==warning&&t.stems?.includes(id)))continue
			const h=r.heads.find(q=>q.id===shared)
			if(h?.stems.length!==2||!h.stems.includes(id)||!h.stems.includes(lead.id)||!peer.heads.length)continue
			if([...lead.heads,...peer.heads].some(i=>i!==shared&&r.heads.find(q=>q.id===i)?.stems.length!==1))continue
			const masses=lead.heads.map(i=>{
				const q=r.heads.find(t=>t.id===i)
				const ms=g.masses.filter(m=>m.runs.some(([y,a,b])=>y===Math.round(q.y)&&a<=Math.round(q.x)&&b>=Math.round(q.x)))
				return ms.length===1?ms[0]:null
			})
			if(masses.includes(null)||new Set(masses).size!==masses.length||!masses.every(portSupport(g,im)))continue
			const core=masses[lead.heads.indexOf(shared)]
			const [start,left,right,end,goal]=[lead.freePoint,lead.headPoint,tail.headPoint,tail.freePoint,peer.freePoint].map(p=>node(g,p))
			if([start,left,right,end,goal].includes(undefined)||left===right||!core.nodes.includes(left)||!core.nodes.includes(right))continue
			const collapse=v=>masses.find(m=>m.nodes.includes(v))??v
			const arcs=edges.get(axis).map(e=>({ends:[collapse(e.a),collapse(e.b)],e})).filter(a=>a.ends[0]!==a.ends[1])
			const path=singlePath(arcs,start,end)
			if(!path||!masses.every(m=>path.vertices.includes(m))||path.vertices.at(-2)!==core)continue
			const shaft=path.route.map(t=>t.e)
			if(!shaft.every(e=>valid([e]))||![shaft.at(-1).a,shaft.at(-1).b].includes(right))continue
			const joins=[]
			for(const [line] of ctx.raw){
				if(!free(line)||!edges.get(line).some(e=>e.a===end||e.b===end))continue
				const rail=route(ink(line),end,goal)
				if(!rail||!valid(rail)||rail.some(e=>shaft.includes(e)||e.lineIds.some(i=>rows.has(i))))continue
				const records=strokes.filter(t=>t.edges.some(i=>rail.some(e=>e.id===i)))
				if(!rail.every(e=>records.some(t=>t.edges.includes(e.id)))||records.some(t=>t.class||t.assignedStem!=null||(t.touches.beams.length||t.touches.barlines.length)&&t.edges.every(i=>rail.some(e=>e.id===i))))continue
				if(r.symbols.some(t=>t.lineIds?.includes(line)||rail.some(e=>t.edges?.includes(e.id))))continue
				joins.push({line,edges:rail.map(e=>e.id),records:records.map(t=>t.id).sort((a,b)=>a-b)})
			}
			if(joins.length===1)out.push({stems:[lead.id,peer.id],tail:id,shared,axis,masses:masses.map(m=>m.id),shaft:shaft.map(e=>e.id),...joins[0]})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.line===q.line||[...p.stems,p.tail].some(i=>q.stems.includes(i)||q.tail===i))))
}
module.exports={hooks}
