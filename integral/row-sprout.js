'use strict'
const {evidence}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const other=(e,v)=>e.a+e.b-v
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
function sprouts(ctx,im){
	const {g,r,rows,free}=ctx,{strokes,incident,byId,valid}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const out=[]
	let support
	for(const u of strokes){
		if(u.class||u.assignedStem!=null||u.edges.length!==2||u.touches.heads.length!==1||
			u.touches.stems.length||u.touches.beams.length||u.touches.barlines.length)continue
		const h=r.heads.find(q=>q.id===u.touches.heads[0])
		if(!h||h.stems.length!==1||h.hollow)continue
		const s=r.stems.find(t=>t.id===h.stems[0])
		if(!s||s.heads.length!==1||!s.heads.includes(h.id)||!s.beams.length||s.staff!==h.staff)continue
		if(r.signals.some(t=>t.kind.startsWith('punct')&&(t.stems?.includes(s.id)||t.heads?.includes(h.id))))continue
		const es=u.edges.map(i=>byId.get(i))
		const side=es.find(e=>e.lineIds.some(i=>rows.has(i))),arm=es.find(e=>e!==side)
		if(!side||!arm||!arm.lineIds.length||!arm.lineIds.every(free)||!valid(es))continue
		if(r.symbols.some(t=>t.edges?.includes(arm.id)||t.lineIds?.some(i=>arm.lineIds.includes(i))))continue
		const joint=[arm.a,arm.b].find(v=>v===side.a||v===side.b)
		if(joint==null||incident[joint].length!==3||g.nodes[joint].masses.length)continue
		const tip=other(arm,joint),root=other(side,joint)
		if(incident[tip].length!==1||g.nodes[tip].masses.length)continue
		const rail=incident[joint].find(e=>!es.includes(e))
		const lines=side.lineIds.filter(i=>rows.get(i)?.startsWith(h.staff+'/')&&rail.lineIds.includes(i))
		if(lines.length!==1||!valid([rail]))continue
		const end=other(rail,joint)
		const owners=g.nodes[root].masses.filter(i=>g.masses[i].x===h.x&&g.masses[i].y===h.y)
		if(owners.length!==1)continue
		if(!(U(h)<U(g.nodes[root])&&U(g.nodes[root])<U(g.nodes[joint])&&U(g.nodes[joint])<U(g.nodes[end])))continue
		if(r.heads.some(q=>q!==h&&q.staff===h.staff&&U(q)>=U(h)&&U(q)<=U(g.nodes[joint]))||
			r.barlines.some(b=>b.staves.includes(h.staff)&&b.U>=U(h)&&b.U<=U(g.nodes[joint])))continue
		support??=portSupport(g,im)
		if(!support(g.masses[owners[0]]))continue
		out.push({head:h.id,stem:s.id,stroke:u.id,arm:arm.id,root,joint,tip,line:lines[0],mass:owners[0],edges:sorted([arm.id,side.id,rail.id])})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.arm===q.arm))).sort((a,b)=>a.head-b.head)
}
module.exports={sprouts}
