'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {retire}=require('./pen-competing')
function candidates({res,relations:r},im){
	const g=res.graph,out=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const span=c=>c.edges.flatMap(i=>g.edges[i].points.map(U))
	const refs=r.symbols.filter(c=>c.kind.startsWith('cheie-')&&c.edges?.length).map(c=>{
		const us=span(c)
		return {id:c.id,staff:c.staff,lo:Math.min(...us),hi:Math.max(...us)}
	})
	if(new Set(refs.map(t=>t.staff)).size<2)return []
	const inColumn=u=>refs.every(t=>t.lo<=u&&u<=t.hi)
	const {edges}=primitives(res)
	for(const st of r.staves){
		const staff=st.id
		if(refs.some(t=>t.staff===staff))continue
		const hs=r.heads.filter(h=>h.staff===staff)
		const first=hs.filter(h=>inColumn(U([h.x,h.y])))
		if(!first.length)continue
		const boundary=Math.max(...refs.map(t=>t.hi))
		if(!hs.some(h=>!first.includes(h))||hs.some(h=>!first.includes(h)&&U([h.x,h.y])<=boundary))continue
		const heads=first.map(h=>h.id),stems=[...new Set(first.flatMap(h=>h.stems))]
		if(first.some(h=>!h.stems.length)||r.links.accidentalHead.some(q=>heads.includes(q.head)||heads.includes(q.headId)))continue
		const linked=r.signals.filter(t=>t.heads?.some(i=>heads.includes(i))||t.stems?.some(i=>stems.includes(i)))
		if(linked.some(t=>t.heads?.some(i=>!heads.includes(i))||t.stems?.some(i=>!stems.includes(i))||
			(t.source&&!['separat','pen-staff-opening'].includes(t.source))))continue
		const roots=[]
		for(const id of stems){
			const s=r.stems.find(t=>t.id===id)
			if(!s||s.staff!==staff||!s.headPoint||!s.freePoint||s.beams.length||s.beamCount||
				!s.heads.every(i=>heads.includes(i))||!inColumn(U(s.headPoint)))break
			const incident=g.edges.filter(e=>edges.get(e.id).some(i=>s.lineIds.includes(i))&&
				[e.a,e.b].some(v=>g.nodes[v].x===s.headPoint[0]&&g.nodes[v].y===s.headPoint[1]))
			if(!incident.length||incident.some(e=>r.symbols.some(t=>t.edges?.includes(e.id)))||!supported(incident,g.nodes,im))break
			roots.push({stem:id,edges:incident.map(e=>e.id)})
		}
		if(roots.length!==stems.length)continue
		out.push({staff,heads,stems,roots,refs})
	}
	return out.filter(p=>!out.some(q=>p!==q&&q.roots.some(t=>p.roots.some(v=>v.edges.some(e=>t.edges.includes(e))))))
}
function apply({relations:r},p){
	const prior=retire(r,p),source='pen-clef-column'
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
	r.symbols.push({id,staff:p.staff,source,kind:'semn-antet',role:'clef-position',hypothesis:true,
		edges:[...new Set(p.roots.flatMap(t=>t.edges))],masses:[],strokes:[],duration:null})
	r.signals.push({source,kind:'antet-ambiguu',heads:[],stems:[],symbol:id,prior,proof:p,
		readings:['cheie nedeterminată','note independente','alt semn de antet'],hypothesis:true})
}
module.exports={candidates,apply}
