'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[],next=(e,n)=>g.nodes[e.a+e.b-n.id]
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const strokes=r.unexplained.filter(u=>u.kind==='trăsătură')
	for(const n of g.nodes){
		if(n.degree!==3||n.masses.length)continue
		const pair=only(n.through)
		if(!pair)continue
		const leaf=only(pair.map(i=>g.edges[i]).filter(e=>next(e,n).degree===1))
		if(!leaf)continue
		const hook=g.edges[pair.find(i=>i!==leaf.id)],body=only(arms(n.id).filter(e=>!pair.includes(e.id)))
		const a=next(hook,n),b=next(body,n)
		if(a.degree!==3||b.degree!==4)continue
		const pass=only(b.through.filter(p=>p.includes(body.id)))
		if(!pass)continue
		const tail=g.edges[pass.find(i=>i!==body.id)],c=next(tail,b)
		if(c.degree!==3||[a,b,c,next(leaf,n)].some(t=>t.masses.length))continue
		const ink=[leaf,hook,body,tail],ids=ink.map(e=>e.id)
		const records=strokes.filter(t=>t.edges.some(i=>ids.includes(i)))
		if(!ids.every(i=>records.some(t=>t.edges.includes(i)))||records.some(t=>t.class||used.has(t.id)||t.assignedStem!=null||t.edges.some(i=>!ids.includes(i))))continue
		if(r.symbols.some(t=>t.edges?.some(i=>ids.includes(i)))||!supported(ink,g.nodes,im))continue
		for(const st of r.staves){
			const contact=t=>only(st.rows.flatMap((row,i)=>t.through.some(p=>p.every(k=>!ids.includes(k)&&
				edges.get(k).some(l=>row.lineIds.includes(l))))?[i]:[]))
			const rows=[a,b,c].map(contact)
			if(rows[1]-rows[0]!==1||rows[2]-rows[1]!==1)continue
			out.push({staff:st.id,rows,edges:ids,strokes:records.map(t=>t.id)})
		}
	}
	return out.filter(p=>out.every(t=>p===t||!p.edges.some(i=>t.edges.includes(i))))
}
function apply({relations:r},p){
	const id=1+Math.max(-1,...r.symbols.map(t=>t.id))
	const source='pen-rest-three-rows'
	r.symbols.push({id,source,kind:'pauză-optime',staff:p.staff,edges:p.edges,strokes:p.strokes,masses:[],hypothesis:true,duration:null})
	r.signals.push({source,kind:'atribuire-ambiguă',heads:[],stems:[],symbol:id,proof:p,hypothesis:true})
}
module.exports={candidates,apply}
