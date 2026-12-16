'use strict'
const {groups,apply:project}=require('./pen-bar-components')
const {supported}=require('./anchor-cycle')
const {span}=require('./bridge-path')
const only=a=>a.length===1?a[0]:undefined
const ends=e=>[e.a,e.b]
function candidates(input,im){
	const out=[]
	for(const {g,at,edges,staff,vertices,es,group} of groups(input)){
		const on=(row,e)=>edges.get(e.id).some(i=>row.lineIds.includes(i))
		const outside=v=>at.get(v).filter(e=>!es.includes(e)&&(at.get(e.a+e.b-v).length!==1||rows.some(row=>on(row,e))))
		const rows=staff.rows
		if(rows.length<3)continue
		const seen=vertices.filter(v=>outside(v).length)
		const contacts=rows.map(row=>only(seen.filter(v=>outside(v).every(e=>on(row,e)))))
		const sites=contacts.filter(v=>v!==undefined)
		if(sites.length!==seen.length||new Set(sites).size!==sites.length||
			sites.length<rows.length-1||contacts.slice(1,-1).includes(undefined))continue
		// A terminal spur alone cannot establish one row in a mixed crossing.
		if(sites.some(v=>outside(v).every(e=>at.get(e.a+e.b-v).length===1))&&
			!sites.every(v=>outside(v).length===1))continue
		const open=sites.length!==rows.length
		if(open){
			const first=contacts[0]===undefined
			const inner=first?sites[0]:sites.at(-1)
			const leaf=only(vertices.filter(v=>at.get(v).length===1&&ends(at.get(v)[0]).includes(inner)))
			if(leaf===undefined)continue
			contacts[first?0:contacts.length-1]=leaf
		}
		const path=span(es,[contacts[0],contacts.at(-1)])
		if(!path)continue
		const order=path.vertices.filter(i=>contacts.includes(i))
		if(order.join()!==contacts.join()&&order.reverse().join()!==contacts.join())continue
		const rail=path.route.flatMap(t=>t.edges)
		const extra=es.filter(e=>!rail.includes(e))
		if(extra.some(e=>!ends(e).some(v=>at.get(v).length===1)||
			!ends(e).some(v=>v===contacts[0]||v===contacts.at(-1))))continue
		if(!supported(rail,g.nodes,im))continue
		const labels=new Set(rows.flatMap(row=>row.lineIds))
		const ids=[...new Set(rail.flatMap(e=>edges.get(e.id)).filter(i=>!labels.has(i)))]
		if(!ids.length||rail.some(e=>!edges.get(e.id).some(i=>ids.includes(i))))continue
		out.push({staff:staff.id,contacts,sites,edges:rail.map(e=>e.id),lines:ids,open,strokes:[...group].map(u=>u.id)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.lines.some(i=>p.lines.includes(i))))
}
function apply(input,p){
	project(input,p)
	const signal=input.relations.staffSignals.at(-1)
	signal.source='pen-bar-row-ends'
	signal.note='Traseu prin contacte ordonate, inclusiv terminații de rând. Funcția de bară rămâne ipotetică.'
}
module.exports={candidates,apply}
