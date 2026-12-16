'use strict'
const {feedback}=require('./score-feedback')
const {detect}=require('./pen-junction')
const {primitives}=require('./pen-motifs')
const {pixels}=require('./gap-mass')
// A request is scoped to one voice in a complete measure. Never use an
// inferred signature, default page meter, or ground truth to create it.
function review({res,relations:r},im,model,{meter,staff,lo,hi}){
	const st=r.staves.find(t=>t.id===staff)
	if(!st||!Number.isFinite(lo)||!Number.isFinite(hi)||lo>=hi)throw Error('Missing measure bounds')
	const events=model.vars.flatMap((v,i)=>v.kind!=='beam'&&v.staff===staff&&v.lo>lo&&v.hi<hi?[i]:[])
	const result=feedback(model,events,{meter})
	const open=model.open.filter(t=>(t.staff==null||t.staff===staff)&&(!t.range||t.range[1]>=lo&&t.range[0]<=hi))
	const report={...result,staff,lo,hi,meter,events,open,proposals:[],reconstructed:false}
	if(!result.requests.some(w=>w.delta===result.unit))return report
	const g=res.graph,{at,edges}=primitives(res)
	const {notes,pairs,flags}=detect(res,r.staves,im)
	const busy=new Set([...pairs.flatMap(t=>t.notes),...flags.map(t=>t.note)])
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const occupied=new Set([...r.stems,...r.barlines,...r.beams].flatMap(t=>t.lineIds))
	const taken=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const rows=new Set(st.rows.flatMap(row=>row.lineIds))
	const motifs=[]
	for(const [i,n] of notes.entries()){
		if(busy.has(i)||n.type!=='mass'||g.nodes[n.tip].degree!==1)continue
		const mass=g.masses[n.head]
		if(mass.holes||!pixels(mass).every(([x,y])=>im.v[y*im.width+x]))continue
		const contacts=new Set(n.edges.flatMap(k=>[g.edges[k].a,g.edges[k].b]))
		const lines=[...contacts].flatMap(j=>at.get(j)||[]).flatMap(e=>edges.get(e.id))
		if(!lines.some(k=>rows.has(k))||r.staves.some(t=>t!==st&&t.rows.some(row=>row.lineIds.some(k=>lines.includes(k)))))continue
		const onRow=mass.nodes.some(j=>(at.get(j)||[]).some(e=>edges.get(e.id).some(k=>rows.has(k))))
		motifs.push({n,onRow})
	}
	for(const {n,onRow} of motifs){
		if(U(n)<=lo||U(n)>=hi||occupied.has(n.line)||n.edges.some(k=>taken.has(k)))continue
		if(r.symbols.some(t=>t.masses?.includes(n.head))||r.heads.some(h=>h.x===n.x&&h.y===n.y))continue
		const examples=motifs.filter(q=>q.onRow===onRow&&q.n.head!==n.head&&r.stems.some(s=>
			s.staff===staff&&s.lineIds.includes(q.n.line)&&!s.beams.length&&!s.beamCount&&
			!r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id))&&
			r.heads.some(h=>s.heads.includes(h.id)&&h.hollow===false&&h.x===q.n.x&&h.y===q.n.y)))
		if(!examples.length)continue
		report.proposals.push({kind:'quarter-candidate',mass:n.head,edges:n.edges,examples:examples.map(t=>t.n.head),
			ticks:result.unit,remaining:'0',duration:null})
	}
	return report
}
module.exports={review}
