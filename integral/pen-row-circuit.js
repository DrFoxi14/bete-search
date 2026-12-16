'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	const on=(e,ids)=>edges.get(e.id).some(i=>ids.includes(i))
	const owners=new Set([...r.beams,...r.barlines].flatMap(b=>b.lineIds||[]))
	const paths=new Map()
	for(const e of g.edges)for(const k of edges.get(e.id)){
		if(!paths.has(k))paths.set(k,[])
		paths.get(k).push(e)
	}
	for(const staff of r.staves)for(const row of staff.rows)for(const line of row.lineIds){
		const rail=paths.get(line)
		if(owners.has(line)||rail?.length!==2)continue
		const [a,b]=rail
		const mid=only([a.a,a.b].filter(i=>i===b.a||i===b.b))
		if(mid===undefined)continue
		const nodes=[other(a,mid),mid,other(b,mid)]
		if(new Set(nodes).size!==3||!g.nodes[mid].through.some(pair=>pair.includes(a.id)&&pair.includes(b.id)))continue
		const ports=nodes.map(j=>{
			if(arms(j).length!==3||g.nodes[j].masses.length)return
			const e=only(arms(j).filter(e=>!rail.includes(e)&&(j===mid||!on(e,row.lineIds))))
			if(!e)return
			const s=only(r.stems.filter(s=>s.staff===staff.id&&on(e,s.lineIds||[])&&s.heads.length))
			if(!s)return
			return {s,e,v:other(e,j)}
		})
		if(ports.some(t=>!t)||new Set(ports.map(t=>t.s.id)).size!==3)continue
		const loose=only(ports.filter(t=>!t.s.beams.length&&!t.s.beamCount))
		if(!loose||loose===ports[1])continue
		const pair=ports.filter(t=>t!==loose)
		const child=only(r.beams.filter(q=>q.stems.length===2&&pair.every(t=>only(t.s.beams)===q.id&&q.stems.includes(t.s.id))))
		if(!child||!child.lineIds?.length)continue
		const bridge=only(arms(pair[0].v).filter(e=>other(e,pair[0].v)===pair[1].v&&on(e,child.lineIds)))
		if(!bridge||!pair.every(({v,e})=>g.nodes[v].through.some(p=>p.includes(e.id)&&!p.includes(bridge.id))))continue
		const path=[...rail,...ports.map(t=>t.e),bridge]
		if(!supported(path,g.nodes,im))continue
		out.push({line,child:child.id,stems:ports.map(t=>t.s.id),nodes,edges:path.map(e=>e.id)})
	}
	return out.filter(p=>!out.some(q=>p!==q&&q.stems.some(i=>p.stems.includes(i))))
}
function apply({res,relations:r},p){
	const id=1+Math.max(...r.beams.map(b=>b.id)),source='pen-row-circuit'
	const a=res.graph.nodes[p.nodes[0]],b=res.graph.nodes[p.nodes.at(-1)]
	const stems=p.stems.map(i=>r.stems.find(s=>s.id===i))
	const prior=structuredClone(stems)
	const groups=r.beamGroups.filter(group=>group.some(i=>p.stems.includes(i)))
	r.beamGroups=r.beamGroups.filter(group=>!groups.includes(group))
	r.beamGroups.push([...new Set([...groups.flat(),...p.stems])].sort((a,b)=>a-b))
	r.beams.push({id,lineIds:[p.line],massIds:[],x1:a.x,y1:a.y,x2:b.x,y2:b.y,
		stems:p.stems,kind:'linie',strokes:[],source,hypothesis:true})
	for(const s of stems){
		s.beams.push(id)
		const levels=new Set([s.beamCount,...(s.alternatives||[]).filter(t=>t.source!=='steag').map(t=>t.beamCount)])
		s.alternatives??=[]
		if(!levels.has(s.beams.length))s.alternatives.push({beamCount:s.beams.length,source})
		r.links.beamStem.push({beamId:id,stemId:s.id,contact:'junction',hypothesis:true})
	}
	r.signals.push({source,kind:'grindă-pe-rând',stems:p.stems,beam:id,proof:p,prior,groups,hypothesis:true})
}
module.exports={candidates,apply}
