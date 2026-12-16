'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=n=>at.get(n.id)||[],other=(n,e)=>g.nodes[e.a+e.b-n.id]
	const leaf=n=>n.degree===1&&!n.masses.length
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const free=r.unexplained.filter(t=>t.kind==='trăsătură'&&!used.has(t.id)&&t.assignedStem==null&&
		!['heads','stems','beams','barlines'].some(k=>t.touches?.[k]?.length)&&!r.symbols.some(q=>q.edges?.some(i=>t.edges.includes(i))))
	const pair=(n,a,b)=>n.through.some(p=>p.includes(a.id)&&p.includes(b.id))
	for(const j of g.nodes){
		if(j.degree!==3||j.masses.length||j.through.length!==1)continue
		const cap=arms(j).filter(e=>j.through[0].includes(e.id))
		const trunk=only(arms(j).filter(e=>!cap.includes(e)))
		if(!trunk||!cap.some(e=>leaf(other(j,e))))continue
		const a=other(j,trunk)
		const follow=(n,e)=>n.degree===4&&!n.masses.length&&only(arms(n).filter(q=>q!==e&&pair(n,e,q)))
		const link=follow(a,trunk)
		if(!link)continue
		const b=other(a,link),tail=follow(b,link)
		if(!tail||!leaf(other(b,tail)))continue
		const path=[trunk,link,tail],proof=[...cap,...path]
		const owner=es=>only(free.filter(t=>t.edges.length===es.length&&es.every(e=>t.edges.includes(e.id))))
		const top=owner(cap),body=owner(path)
		if(!top||!body||!supported(proof,g.nodes,im))continue
		for(const st of r.staves.filter(s=>top.staves.includes(s.id)&&body.staves.includes(s.id))){
			function row(n){
				const sides=arms(n).filter(e=>!proof.includes(e))
				if(sides.length!==2||!pair(n,...sides))return
				return only(st.rows.flatMap((q,i)=>sides.every(e=>edges.get(e.id).some(k=>q.lineIds.includes(k)))?[i]:[]))
			}
			const i=row(a)
			if(row(b)-i!==1)continue
			if(!cap.map(e=>other(j,e)).every(n=>leaf(n)||n.degree===3&&!n.masses.length&&row(n)===i-1))continue
			out.push({kind:'rest',staff:st.id,edges:proof.map(e=>e.id),strokes:[top.id,body.id]})
		}
	}
	return out.filter(p=>out.every(t=>p===t||!p.edges.some(i=>t.edges.includes(i))))
}
module.exports={candidates,apply:(d,p)=>require('./pen-group-review').apply(d,p,'pen-rest-fork')}
