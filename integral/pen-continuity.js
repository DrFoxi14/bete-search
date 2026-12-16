'use strict'
const {primitives,motifs}=require('./pen-motifs')
const {select}=require('./pen-ownership')
const {supported}=require('./anchor-cycle')
const key=p=>p.map(Math.round).join()
function recover(res,staff,im,allowGaps=false){
	const g=res.graph,{edges,at}=primitives(res)
	const rows=new Set(staff.flatMap(t=>t.rows.flatMap(row=>row.lineIds)))
	const lines=new Map(res.lines.map(l=>[l.id,l])),runs=new Map()
	for(const m of g.masses)for(const [y,l,h] of m.runs){
		if(!runs.has(y))runs.set(y,[])
		runs.get(y).push({l,h,id:m.id})
	}
	function inside(p){
		const [x,y]=p.map(Math.round)
		return (runs.get(y)||[]).filter(r=>r.l<=x&&x<=r.h).map(r=>r.id)
	}
	const witnesses=new Map()
	for(const e of g.edges){
		const ids=edges.get(e.id)
		if(ids.length!==1)continue
		if(!witnesses.has(ids[0]))witnesses.set(ids[0],[])
		for(const v of [e.a,e.b])for(const mass of g.nodes[v].masses){
			witnesses.get(ids[0]).push({edge:e.id,mass})
		}
	}
	function terminal(p,id,e){
		const direct=inside(p)
		if(direct.length)return direct
		const adjacent=new Set()
		for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
			for(const m of inside([p[0]+dx,p[1]+dy]))adjacent.add(m)
		}
		const witnessesHere=(witnesses.get(id)||[]).filter(t=>t.edge!==e.id)
		return adjacent.size===1&&witnessesHere.length&&witnessesHere.every(t=>adjacent.has(t.mass))?[...adjacent]:[]
	}
	const contacts=[]
	for(const n of g.nodes){
		if(n.degree!==1||n.masses.length)continue
		const [e]=at.get(n.id)
		const end=e.a===n.id?e.points[0]:e.points.at(-1)
		const options=[]
		for(const id of edges.get(e.id)){
			const line=lines.get(id)
			if(rows.has(id)||(!allowGaps&&line.gaps)||line.closed)continue
			for(const points of [line.points,[...line.points].reverse()]){
				const owners=terminal(points[0],id,e)
				if(owners.length!==1)continue
				const index=points.findIndex(p=>key(p)===key(end))
				if(index<=0)continue
				const interior=new Set(e.points.slice(1,-1).map(key))
				if(points.slice(0,index).some(p=>interior.has(key(p))))continue
				const prefix=points.slice(0,index+1)
				if(prefix.some(p=>inside(p).some(i=>i!==owners[0])))continue
				const samples=new Set(points.slice(index+1).map(key))
				if(!e.points.slice(1,-1).some(p=>samples.has(key(p))))continue
				if(!supported([{a:n.id,b:n.id,points:prefix}],g.nodes,im))continue
				options.push({node:n.id,edge:e.id,line:id,mass:owners[0],indirect:!inside(points[0]).length,prefix})
			}
		}
		if(options.length===1)contacts.push(options[0])
	}
	return contacts
}
function assemble(res,staff,im,contacts){
	const byNode=new Map(contacts.map(t=>[t.node,t]))
	const nodes=res.graph.nodes.map(n=>byNode.has(n.id)?{...n,masses:[byNode.get(n.id).mass]}:n)
	const view={...res,graph:{...res.graph,nodes}}
	const raw=motifs(view,staff,im)
	const result=select(view,staff,raw)
	const shared=require('./pen-shared-row').sharedRow(view,staff,im,result)
	return {...result,pairs:[...result.pairs,...shared],contacts}
}
function detect(res,staff,im){
	let contacts=recover(res,staff,im)
	const unresolved=[]
	for(;;){
		const result=assemble(res,staff,im,contacts)
		const paired=new Set(result.pairs.flatMap(p=>p.notes.map(i=>result.notes[i].start)))
		const isolated=contacts.filter(c=>c.indirect&&!paired.has(c.node))
		if(!isolated.length)return {...result,unresolved}
		unresolved.push(...isolated)
		contacts=contacts.filter(c=>!isolated.includes(c))
	}
}
module.exports={recover,detect}
