'use strict'
const {singlePath}=require('./chord-path')
const {supported}=require('./anchor-cycle')
const {closure:prior}=require('./bridge-closure')
const ends=e=>[e.a,e.b]
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
// Only vertices determine the contact order. Parallel arcs retain all
// their raster witnesses; never select a more convenient edge by length.
function span(edges,tips){
	const links=new Map()
	for(const e of edges){
		const pair=sorted(ends(e))
		if(pair.length!==2)continue
		const key=pair.join()
		if(!links.has(key))links.set(key,{ends:pair,edges:[]})
		links.get(key).edges.push(e)
	}
	const arcs=[...links.values()],paths=[]
	for(const a of tips)for(const b of tips)if(a<b){
		const p=singlePath(arcs,a,b)
		if(p&&tips.every(v=>p.vertices.includes(v)))paths.push(p)
	}
	if(paths.length===1)return paths[0]
}
function spine({r,g,edges,rows,raw},im,t){
	if(t.kind!=='punte-deschisă'||!t.stems?.length||!t.near?.length)return
	const groups=r.beamGroups.filter(a=>t.stems.some(i=>a.includes(i)))
	if(groups.length!==1)return
	const [group]=groups
	if(group.length<2||!t.stems.every(i=>group.includes(i))||!group.every(i=>t.stems.includes(i)||t.near.includes(i)))return
	const bars=r.beams.filter(b=>b.stems.some(i=>group.includes(i)))
	if(bars.length!==1)return
	const [bar]=bars
	if(sorted(bar.stems).join()!==sorted(group).join())return
	const walk=o=>[...new Set(o.lineIds.flatMap(i=>edges.get(i)))]
	const rail=walk(bar).filter(e=>!bar.edges?.length||bar.edges.includes(e.id))
	const nodes=sorted(rail.flatMap(ends)),contacts=[]
	for(const id of sorted(group)){
		const s=r.stems.find(s=>s.id===id)
		if(!s||!s.heads.length||!s.beams.includes(bar.id))return
		if(s.heads.some(i=>{
			const h=r.heads.find(q=>q.id===i)
			return h?.stems.length!==1||h.stems[0]!==id
		}))return
		const tips=nodes.filter(v=>at(g.nodes[v],s.freePoint))
		if(tips.length!==1)return
		contacts.push({stem:id,node:tips[0]})
	}
	const tips=sorted(contacts.map(c=>c.node))
	if(tips.length!==group.length)return
	const p=span(rail,tips)
	if(!p)return
	const route=p.route.flatMap(a=>a.edges)
	const key=p=>p.map(Math.round).join()
	const staff=new Set([...rows.keys()].flatMap(i=>raw.get(i).points.map(key)))
	const independent=e=>e.points.some(p=>!staff.has(key(p)))
	if(!route.every(independent)||!supported(route,g.nodes,im))return
	const boundary=new Set(nodes)
	const touches=e=>ends(e).some(v=>boundary.has(v))
	for(const c of contacts){
		const s=r.stems.find(q=>q.id===c.stem)
		if(p.vertices.some(v=>at(g.nodes[v],s.headPoint)))return
		const legs=walk(s).filter(e=>ends(e).includes(c.node)&&!route.includes(e))
		if(legs.length!==1||!independent(legs[0])||!supported(legs,g.nodes,im))return
		const [leg]=legs
		if(ends(leg).every(v=>p.vertices.includes(v)))return
		for(const v of ends(leg))boundary.add(v)
		c.edges=[leg.id]
	}
	const other=[...r.stems.filter(s=>!group.includes(s.id)),...r.barlines,...r.beams.filter(b=>b!==bar)]
	if(other.some(o=>walk(o).some(touches)||[...boundary].some(v=>at(g.nodes[v],o.freePoint))))return
	if(sorted(contacts.flatMap(c=>c.edges)).length!==contacts.length)return
	return {beam:bar.id,contacts,vertices:p.vertices,route:sorted(route.map(e=>e.id)),
		outside:sorted(t.near.filter(i=>!group.includes(i))),scope:'current-stem-graph'}
}
function closure(ctx,im,t){
	return prior(ctx,im,t)||spine(ctx,im,t)
}
module.exports={spine,closure,span}
