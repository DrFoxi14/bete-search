'use strict'
const {cycle}=require('./accidental-cycle')
const {supported}=require('./anchor-cycle')

// Relations only. Keep the order and staff-row incidences independent
// of pitch, tuning, and the number of expected signs.
function headers({g,r,rows},im){
	const byId=new Map(g.edges.map(e=>[e.id,e]))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const nodes=es=>[...new Set(es.flatMap(e=>[e.a,e.b]))].map(i=>g.nodes[i])
	const edges=t=>t.edges.map(i=>byId.get(i))
	const out=[]
	for(const staff of r.staves){
		const symbols=r.symbols.filter(t=>t.staff===staff.id&&t.edges?.length)
		const hs=r.heads.filter(h=>h.staff===staff.id)
		if(!hs.length)continue
		const limit=Math.min(...hs.map(U),...r.barlines.filter(b=>b.staves.includes(staff.id)&&b.U>staff.U0).map(b=>b.U))
		const prefix=symbols.map(t=>{
			const es=edges(t),core=cycle(es),vs=nodes(core?.rim||es)
			return {t,es,core,vs,left:Math.min(...vs.map(U)),right:Math.max(...vs.map(U))}
		}).filter(a=>a.left<limit).sort((a,b)=>a.left-b.left)
		const marks=[]
		let clef
		for(const {t,es,core,vs,left,right} of prefix){
			if(right>=limit)break
			if(t.kind.startsWith('cheie-')){
				if(clef||marks.length)break
				clef={id:t.id,kind:t.kind,right}
				continue
			}
			if(t.kind!=='diez'||!core||!supported(es,g.nodes,im))break
			if(r.links.accidentalHead.some(a=>a.symbol===t.id))break
			if((marks.at(-1)?.right??clef?.right)>=left)break
			const bands=[...new Set(vs.map(p=>staff.rows.filter(l=>V(p)>l.a+l.b*U(p)).length))].sort((a,b)=>a-b)
			const incidence=new Set()
			for(const e of g.edges){
				if(!vs.includes(g.nodes[e.a])&&!vs.includes(g.nodes[e.b]))continue
				for(const i of e.lineIds)if(rows.get(i)?.startsWith(staff.id+'/'))incidence.add(Number(rows.get(i).split('/')[1]))
			}
			marks.push({symbol:t.id,left,right,bands,rows:[...incidence].sort((a,b)=>a-b),
				rim:core.rim.map(e=>e.id).sort((a,b)=>a-b)})
		}
		if(marks.length)out.push({staff:staff.id,clef,marks})
	}
	return out
}
module.exports={headers}
