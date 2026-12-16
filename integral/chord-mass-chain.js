'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const one=a=>a.length===1?a[0]:undefined
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
const inside=(m,h)=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b)
function chains(ctx,im){
	const {g,r,isolated}=ctx,{ink,valid}=evidence(ctx,im)
	const result=[],claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	for(const signal of r.signals.filter(t=>t.kind==='sens-tijă-nedecis'&&t.heads?.length===2)){
		const s=isolated.find(t=>t.id===one(signal.stems))
		if(!s||s.heads.length||s.lineIds.length!==1||r.links.headStem.some(t=>t.stemId===s.id))continue
		const mentions=t=>t.stems?.includes(s.id)||t.near?.includes(s.id)||t.touches?.stems?.includes(s.id)||
			t.stemContacts?.some(z=>z.stem===s.id)||t.assignedStem===s.id
		if([...r.signals,...r.unexplained,...r.residual,...r.symbols].some(t=>t!==signal&&mentions(t)))continue
		const anchor=one(r.stems.filter(t=>t!==s&&t.lineIds.includes(s.lineId)))
		if(!anchor||!isolated.includes(anchor)||anchor.staff!==s.staff||anchor.lineIds.length!==1)continue
		const h=r.heads.find(t=>t.id===one(anchor.heads))
		if(!h||!signal.heads.includes(h.id)||!h.stems.includes(anchor.id))continue
		const k=r.heads.find(t=>t.id===signal.heads.find(i=>i!==h.id))
		if(!k||k.stems.includes(anchor.id)||[h,k].some(t=>t.staff!==s.staff))continue
		const start=one(g.nodes.filter(n=>at(n,anchor.freePoint))),entry=one(g.nodes.filter(n=>at(n,anchor.headPoint)))
		if(!start||!entry)continue
		const mass=one(g.masses.filter(m=>m.nodes.includes(entry.id)&&inside(m,h)))
		const last=one(g.masses.filter(m=>inside(m,k)))
		if(!mass||!last||last===mass||[mass,last].some(m=>!one(r.heads.filter(t=>inside(m,t)))))continue
		const es=ink(s.lineId),tail=one(es.filter(e=>[e.a,e.b].some(v=>mass.nodes.includes(v))&&[e.a,e.b].some(v=>last.nodes.includes(v))))
		if(!tail)continue
		const exit=one([tail.a,tail.b].filter(v=>mass.nodes.includes(v)))
		const end=one([tail.a,tail.b].filter(v=>last.nodes.includes(v)))
		if(exit==null||end==null||entry.id===exit||![[s.x1,s.y1],[s.x2,s.y2]].some(p=>at(g.nodes[end],p)))continue
		const path=singlePath(es.map(e=>({ends:[e.a,e.b],e})),start.id,entry.id)
		if(!path||path.vertices.includes(end))continue
		const internal=g.edges.filter(e=>mass.nodes.includes(e.a)&&mass.nodes.includes(e.b))
		const shaft=[...path.route.map(a=>a.e),tail]
		const runs=mass.runs.map(([y,x,z])=>({a:entry.id,b:exit,points:[[x,y],[z,y]]}))
		if([...shaft,...internal].some(e=>claimed.has(e.id))||!valid([...shaft,...internal,...runs]))continue
		result.push({stem:anchor.id,retired:s.id,heads:[h.id,k.id],entry:entry.id,exit,end,mass:mass.id,last:last.id,
			shaft:shaft.map(e=>e.id),internal:internal.map(e=>e.id).sort((a,b)=>a-b)})
	}
	return result.filter(c=>!result.some(t=>t!==c&&t.heads.some(i=>c.heads.includes(i)))).sort((a,b)=>a.stem-b.stem)
}
module.exports={chains}
