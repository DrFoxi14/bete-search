'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const path=(es,a,b)=>singlePath(es.map(e=>({ends:ends(e),e})),a,b)

// Witness a second stroke on a C clef using both disjoint rails and
// the ordered row contacts. A nearby stroke alone is insufficient.
function hooks(ctx,im){
	const {r,g,edges,rows}=ctx
	const {valid,incident,byId}=evidence(ctx,im),out=[]
	for(const c of r.symbols){
		if(c.kind!=='cheie-do'||!c.edges?.length)continue
		const staff=r.staves.find(s=>s.id===c.staff)
		const first=r.barlines.filter(b=>b.staves.includes(c.staff)).sort((a,b)=>a.U-b.U)
		const [b]=first
		if(!staff||!b||b.multi||b.staves.length!==1||b.hypothesis||b.lineIds.length!==1||first[1]?.U===b.U)continue
		if(r.signals.some(t=>t.between?.includes(b.id)||t.bars?.some?.(u=>u.bars?.includes(b.id))))continue
		if(r.staffSignals.some(t=>t.barline===b.id))continue
		const columns=r.columns.filter(t=>t.between?.includes(b.id)||t.measures?.some(m=>m.bars.includes(b.id)))
		if(columns.some(t=>t.index!==0||t.measures.length!==1||t.measures[0].staff!==c.staff||t.between[0]!==b.id))continue
		const line=b.lineIds[0],es=edges.get(line)
		if([...r.stems,...r.beams].some(t=>t.lineIds.includes(line)))continue
		const sites=unique(es.flatMap(ends))
		const pins=[[b.x1,b.y1],[b.x2,b.y2]].map(([x,y])=>sites.filter(v=>g.nodes[v].x===x&&g.nodes[v].y===y))
		if(pins.some(a=>a.length!==1))continue
		const outer=path(es,...pins.flat())
		if(!outer)continue
		const rail=outer.route.map(a=>a.e)
		if(!valid(rail)||r.symbols.some(s=>s.edges?.some(i=>rail.some(e=>e.id===i))))continue
		const core=c.edges.map(i=>byId.get(i)),vertices=unique(core.flatMap(ends))
		if(vertices.some(v=>outer.vertices.includes(v)))continue
		const links=[]
		for(const v of outer.vertices)for(const e of incident[v]){
			const w=e.a===v?e.b:e.a
			if(!vertices.includes(w)||!e.lineIds.includes(line))continue
			const labels=unique(e.lineIds.map(i=>rows.get(i)).filter(Boolean))
			if(labels.length===1)links.push({v,w,edge:e.id,row:labels[0]})
		}
		const names=staff.rows.slice(1,-1).map((_,j)=>staff.id+'/'+(j+1))
		const marks=links.filter(t=>names.includes(t.row))
		if(marks.length!==names.length||marks.length<2)continue
		if(marks[0].row!==names[0])marks.reverse()
		if(marks.some((t,j)=>t.row!==names[j]||!valid([byId.get(t.edge)])))continue
		if(['v','w'].some(k=>unique(marks.map(t=>t[k])).length!==marks.length))continue
		const inner=path(core,marks[0].w,marks.at(-1).w)
		if(!inner||!valid(inner.route.map(t=>t.e)))continue
		const order=marks.map(t=>inner.vertices.indexOf(t.w))
		if(order.some((n,i)=>n<0||i&&n<=order[i-1]))continue
		const body=rail.map(e=>e.id)
		const all=[...body,...marks.map(t=>t.edge),...inner.route.map(t=>t.e.id)]
		if(unique(all).length!==all.length)continue
		out.push({bar:b.id,staff:c.staff,symbol:c.id,line,marks,body,edges:all,columns:columns.map(t=>t.id)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.bar===q.bar||p.edges.some(i=>q.edges.includes(i))))).sort((a,b)=>a.bar-b.bar)
}
module.exports={hooks}
