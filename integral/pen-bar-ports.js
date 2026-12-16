'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {span}=require('./bridge-path')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const ends=e=>[e.a,e.b]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const reserved=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const used=new Set([...r.stems,...r.barlines,...r.beams,...r.staves.flatMap(t=>t.rows)].flatMap(t=>t.lineIds))
	const claimed=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const strokes=new Map()
	const listed=new Set(r.unexplained.flatMap(t=>t.edges||[]))
	for(const t of r.unexplained)if(t.kind==='trăsătură'&&t.touches&&!t.class&&t.assignedStem==null&&!reserved.has(t.id)&&
		t.staves?.length===1&&['stems','heads','beams','barlines','masses'].every(k=>!t.touches[k].length))
		for(const i of t.edges||[])if(!claimed.has(i))strokes.set(i,strokes.has(i)?null:t)
	const rails=new Map()
	for(const e of g.edges)for(const id of edges.get(e.id))if(!used.has(id)){
		if(!rails.has(id))rails.set(id,[])
		rails.get(id).push(e)
	}
	for(const [id,all] of rails){
		const es=all.filter(e=>strokes.has(e.id))
		if(!es.length)continue
		const stubs=all.filter(e=>!strokes.has(e.id))
		if(stubs.some(e=>listed.has(e.id)||claimed.has(e.id)))continue
		const vs=[...new Set(es.flatMap(ends))]
		if(vs.some(v=>g.nodes[v].masses.length))continue
		const owners=es.map(e=>strokes.get(e.id))
		if(owners.includes(null))continue
		const staff=r.staves.find(t=>owners.every(u=>u.staves[0]===t.id))
		if(!staff||staff.rows.length<3)continue
		const outside=v=>at.get(v).filter(e=>!es.includes(e))
		const crosses=v=>g.nodes[v].through.filter(pair=>pair.every(i=>!es.includes(g.edges[i])))
		// At a staff ending the last row arm can meet a spur instead
		// of the main path. It must terminate solely in that row.
		const arms=new Map()
		for(const e of stubs){
			const site=only(ends(e).filter(v=>vs.includes(v)))
			if(site===undefined||!supported([e],g.nodes,im))continue
			const end=other(e,site)
			const arm=only(at.get(end).filter(t=>t!==e))
			if(!arm||g.nodes[end].masses.length||!staff.rows.some(row=>edges.get(arm.id).some(k=>row.lineIds.includes(k))))continue
			arms.set(e,arm)
		}
		if(arms.size!==stubs.length)continue
		const contacts=staff.rows.map(row=>only(vs.filter(v=>outside(v).some(e=>edges.get((arms.get(e)||e).id).some(k=>row.lineIds.includes(k))))))
		const last=contacts.length-1,missing=contacts.flatMap((v,i)=>v===undefined?[i]:[])
		if(missing.includes(0)&&missing.includes(last))continue
		const unknown=[]
		for(const i of missing.filter(k=>k!==0&&k!==last)){
			const hits=[]
			for(const v of vs)if(!contacts.includes(v))for(const [a,b] of crosses(v)){
				for(const k of edges.get(a))if(edges.get(b).includes(k)&&!used.has(k))hits.push({v,k,i})
			}
			const match=only(hits)
			if(match){contacts[i]=match.v;unknown.push(match)}
		}
		const sites=contacts.filter(v=>v!==undefined)
		if(sites.length<last||new Set(sites).size!==sites.length||contacts.slice(1,-1).includes(undefined))continue
		const path=span(es,[sites[0],sites.at(-1)])
		if(!path)continue
		const order=path.vertices.filter(v=>sites.includes(v))
		if(order.join()!==sites.join()&&order.reverse().join()!==sites.join())continue
		const route=path.route.flatMap(t=>t.edges)
		if(!supported(route,g.nodes,im))continue
		const extra=es.filter(e=>!route.includes(e))
		const leaf=v=>at.get(v).length===1
		const fringe=v=>extra.filter(e=>ends(e).includes(v))
		const fork=v=>!outside(v).length&&fringe(v).filter(e=>leaf(other(e,v))).length>1&&
			only(fringe(v).filter(e=>!leaf(other(e,v))))!==undefined
		if(extra.some(e=>!ends(e).some(v=>leaf(v)||fork(v))))continue
		if(vs.some(v=>!sites.includes(v)&&outside(v).length))continue
		if(sites.some(v=>outside(v).length!==1&&!(outside(v).length===2&&crosses(v).length===1)))continue
		const open=contacts[0]===undefined||contacts[last]===undefined
		const tips=[...sites]
		if(open){
			if(sites.some(v=>crosses(v).length!==1))continue
			const start=contacts[0]===undefined,inner=start?sites[0]:sites.at(-1)
			const ext=only(fringe(inner).filter(e=>fork(other(e,inner))))||only(fringe(inner))
			if(!ext)continue
			const end=other(ext,inner)
			if(!leaf(end)&&!fork(end))continue
			if(supported([ext],g.nodes,im)){
				route.push(ext)
				if(start)tips.unshift(end)
				else tips.push(end)
			}
		}
		if(!supported(route,g.nodes,im))continue
		out.push({staff:staff.id,contacts:tips,sites,edges:route.map(e=>e.id),lines:[id],rowArms:stubs.map(t=>t.id),
			strokes:[...new Set(owners.map(t=>t.id))],unknown,open})
	}
	return out.filter(p=>p.unknown.every(a=>out.some(q=>q!==p&&q.staff===p.staff&&
		q.unknown.some(b=>a.k===b.k&&a.i===b.i&&a.v!==b.v)&&!q.edges.some(i=>p.edges.includes(i))))&&
		!out.some(q=>q!==p&&q.edges.some(i=>p.edges.includes(i))))
}
function apply(input,p){
	require('./pen-bar-components').apply(input,p)
	const signal=input.relations.staffSignals.at(-1)
	signal.source='pen-bar-ports'
	signal.note='Traseu prin rânduri succesive. Funcția de bară rămâne ipotetică.'
}
module.exports={candidates,apply}
