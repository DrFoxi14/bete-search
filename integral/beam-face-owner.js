'use strict'
const {evidence}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const {singlePath}=require('./chord-path')
const other=(e,v)=>e.a+e.b-v
const contains=(m,h)=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&b>=Math.round(h.x))
const at=(p,n)=>p?.[0]===n.x&&p[1]===n.y
function hooks(ctx,im){
	const {g,r,rows,isolated,free}=ctx
	const {byId,incident,valid,ink,strokes}=evidence(ctx,im)
	const out=[]
	let support
	for(const u of strokes){
		if(u.class||u.assignedStem!=null||u.edges.length!==1||u.touches.heads.length!==1||u.touches.stems.length!==1||
			u.touches.barlines.length||u.touches.beams.length)continue
		const e=byId.get(u.edges[0])
		const lines=u.lineIds.filter(i=>free(i)&&ink(i).length===1&&ink(i)[0]===e)
		if(lines.length!==1||!valid([e]))continue
		const [line]=lines,bad=u.touches.heads[0]
		const h=r.heads.find(q=>q.id===bad)
		const a=isolated.find(s=>s.id===u.touches.stems[0])
		const b=isolated.find(s=>s.heads.includes(bad))
		if(!h||!a||!b||a===b||a.staff!==b.staff||h.stems.length!==1||a.heads.length!==1||b.heads.length!==2)continue
		const signals=r.signals.filter(t=>t.heads?.includes(bad))
		if(signals.length!==1||signals[0].kind!=='umplere-ambiguă'||signals[0].heads.length!==1||signals[0].faces?.length!==1)continue
		if(r.links.accidentalHead.some(t=>t.head===bad)||r.symbols.some(t=>t.head===bad||t.heads?.includes(bad)||t.edges?.includes(e.id)||t.lineIds?.includes(line)))continue
		if(r.unexplained.some(t=>t!==u&&t.touches.heads.includes(bad)))continue
		const face=signals[0].faces[0],boundary=g.faces[face].boundary
		if(!boundary.edges.includes(e.id)||boundary.masses.length!==1)continue
		const mass=boundary.masses[0],m=g.masses[mass]
		if(m.holes||!contains(m,h)||r.heads.some(t=>t!==h&&contains(m,t)))continue
		const tip=[e.a,e.b].find(v=>at(a.freePoint,g.nodes[v]))
		if(tip==null||!m.nodes.includes(other(e,tip)))continue
		const joint=m.nodes.find(v=>at(b.headPoint,g.nodes[v]))
		if(joint==null||joint===other(e,tip))continue
		const legs=[tip,joint].map((v,i)=>incident[v].filter(t=>t!==e&&boundary.edges.includes(t.id)&&
			t.lineIds.some(k=>[a,b][i].lineIds.includes(k))&&incident[other(t,v)].length>1&&valid([t])))
		if(legs.some(t=>t.length!==1))continue
		const left=other(legs[0][0],tip),right=other(legs[1][0],joint)
		const bridges=incident[left].filter(t=>other(t,left)===right&&boundary.edges.includes(t.id)&&
			t.lineIds.some(k=>rows.get(k)?.startsWith(a.staff+'/'))&&valid([t]))
		if(bridges.length!==1)continue
		const keep=r.heads.find(q=>q.id!==bad&&b.heads.includes(q.id))
		if(!keep||keep.stems.length!==1||keep.hollow!==false)continue
		const cores=g.masses.filter(q=>q.id!==mass&&contains(q,keep))
		if(cores.length!==1)continue
		const [core]=cores
		const shaft=[...new Set(b.lineIds.flatMap(ink))].filter(t=>!boundary.edges.includes(t.id))
		const roots=[]
		for(const v of core.nodes){
			const path=singlePath(shaft.map(t=>({ends:[t.a,t.b],t})),right,v)
			if(!path||!valid(path.route.map(q=>q.t)))continue
			roots.push({node:v,shaft:path.route.map(q=>q.t.id)})
		}
		if(roots.length!==1)continue
		support??=portSupport(g,im)
		if(!support(m)||!support(core))continue
		out.push({stems:[a.id,b.id],bad,keep:keep.id,face,mass,core:core.id,line,stroke:u.id,edge:e.id,
			legs:legs.map(t=>t[0].id),bridge:bridges[0].id,tip,joint,...roots[0]})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.line===q.line||p.stems.some(i=>q.stems.includes(i))))).sort((a,b)=>a.line-b.line)
}
module.exports={hooks}
