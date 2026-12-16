'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {span}=require('./bridge-path')
const only=a=>a.length===1?a[0]:undefined
function* groups({res,relations:r}){
	const g=res.graph,{at,edges}=primitives(res)
	const reserved=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const used=new Set([...r.stems,...r.barlines,...r.beams].flatMap(t=>t.lineIds))
	const claimed=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const strokes=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.touches&&u.edges?.length&&!u.class&&u.assignedStem==null&&
		!reserved.has(u.id)&&u.staves?.length===1&&['stems','heads','beams','barlines','masses'].every(k=>!u.touches[k].length)&&
		u.edges.every(i=>!claimed.has(i)&&!edges.get(i).some(k=>used.has(k))))
	const bySite=new Map(),sites=u=>u.edges.flatMap(i=>[g.edges[i].a,g.edges[i].b])
	for(const u of strokes)for(const v of sites(u)){
		if(!bySite.has(v))bySite.set(v,new Set())
		bySite.get(v).add(u)
	}
	const pending=new Set(strokes)
	for(const first of pending){
		const group=new Set([first])
		for(const u of group){
			pending.delete(u)
			for(const v of sites(u))for(const t of bySite.get(v))group.add(t)
		}
		const staff=r.staves.find(s=>s.id===first.staves[0])
		if(!staff||staff.rows.length<2||[...group].some(t=>t.staves[0]!==staff.id))continue
		const vertices=[...new Set([...group].flatMap(sites))]
		if(vertices.some(i=>g.nodes[i].masses.length))continue
		const es=[...new Set([...group].flatMap(u=>u.edges))].map(i=>g.edges[i])
		yield {g,at,edges,staff,vertices,es,group}
	}
}
function candidates(input,im){
	const out=[]
	for(const {g,at,edges,staff,vertices,es,group} of groups(input)){
		const contacts=staff.rows.map(row=>only(vertices.filter(v=>g.nodes[v].through.some(pair=>
			pair.every(i=>!es.includes(g.edges[i])&&edges.get(i).some(k=>row.lineIds.includes(k)))))))
		if(contacts.includes(undefined)||new Set(contacts).size!==contacts.length)continue
		const path=span(es,[contacts[0],contacts.at(-1)])
		if(!path)continue
		const order=path.vertices.filter(i=>contacts.includes(i))
		if(order.join()!==contacts.join()&&order.reverse().join()!==contacts.join())continue
		const rail=path.route.flatMap(t=>t.edges),extra=es.filter(e=>!rail.includes(e))
		if(extra.some(e=>![e.a,e.b].some(v=>at.get(v).length===1)))continue
		if(!supported(rail,g.nodes,im))continue
		const rows=new Set(staff.rows.flatMap(row=>row.lineIds))
		const ids=[...new Set(rail.flatMap(e=>edges.get(e.id)).filter(i=>!rows.has(i)))]
		if(!ids.length||rail.some(e=>!edges.get(e.id).some(i=>ids.includes(i))))continue
		out.push({staff:staff.id,contacts,edges:rail.map(e=>e.id),lines:ids,strokes:[...group].map(u=>u.id),spurs:extra.map(e=>e.id)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.lines.some(i=>p.lines.includes(i))))
}
module.exports={candidates,groups}
function apply({res,relations:r},p){
	const staff=r.staves.find(t=>t.id===p.staff)
	const [a,b]=[p.contacts[0],p.contacts.at(-1)].map(i=>res.graph.nodes[i])
	const U=((a.x+b.x)*r.frame.d[0]+(a.y+b.y)*r.frame.d[1])/2
	const id=1+Math.max(-1,...r.barlines.map(t=>t.id))
	const lineId=p.lines[0],thickness=res.lines.find(t=>t.id===lineId).thickness
	r.barlines.push({id,lineId,lineIds:p.lines,edges:p.edges,staves:[staff.id],x1:a.x,y1:a.y,x2:b.x,y2:b.y,
		U,u:{[staff.id]:(U-staff.U0)/staff.S},thickness,multi:false,hypothesis:true})
	r.staffSignals.push({kind:'limită-candidată',source:'pen-bar-components',barline:id,staves:[staff.id],proof:p,
		hypothesis:true,note:'Traseu continuu între rândurile exterioare. Delimitarea rămâne condiționată.'})
}
module.exports.apply=apply
