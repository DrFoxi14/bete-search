'use strict'
const {detect:base,recover}=require('./pen-continuity')
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
// A staff crossing and the shaft can enclose an incidental face.
// Look for an adjacent independent loop at the same attachment.
function adjacentLoop(res,rows,im,n,edges){
	const g=res.graph,f=g.faces.find(t=>t.id===n.head)
	const boundary=f.boundary.edges
	const crossing=g.nodes[n.start]
	const first=g.edges[n.edges[0]]
	const next=g.nodes[first.a+first.b-n.start]
	const through=next.through
	if(!through.some(t=>t.includes(first.id)&&t.includes(n.edges[1])))return
	if(!through.some(t=>t.some(i=>boundary.includes(i))&&t.every(i=>edges.get(i).some(k=>rows.has(k)))))return
	if(!boundary.every(i=>edges.get(i).every(k=>rows.has(k)||k===n.line)))return
	const options=g.faces.filter(q=>q!==f&&!q.boundary.edges.some(i=>n.edges.includes(i))&&q.boundary.edges.some(i=>{
		const e=g.edges[i]
		return boundary.includes(i)&&[e.a,e.b].includes(crossing.id)&&edges.get(i).includes(n.line)
	})&&q.boundary.edges.some(i=>edges.get(i).every(k=>!rows.has(k)&&k!==n.line))&&
		require('./fill-ink').enclosed(q,im))
	if(options.length===1)return options[0]
}
function detect(res,staff,im){
	const raw=base(res,staff,im)
	const {notes,pairs,flags}=raw
	const rows=new Set(staff.flatMap(t=>t.rows.flatMap(r=>r.lineIds)))
	const alternate=[],removed=new Set(),used=new Set(pairs.flatMap(t=>t.notes))
	const active=pairs.slice()
	const {edges}=primitives(res),g=res.graph
	if(flags.length){
		const lines=new Map(res.lines.map(l=>[l.id,l])),byId=new Map(g.edges.map(e=>[e.id,e]))
		const contacts=recover(res,staff,im,true)
		const pending=[]
		for(const f of flags){
			const a=notes[f.note],route=f.edges.map(i=>byId.get(i))
			if(used.has(f.note)||!supported(route,g.nodes,im))continue
			let v=a.tip
			const path=[v]
			for(const e of route){
				v=e.a+e.b-v
				path.push(v)
			}
			const hits=contacts.filter(c=>c.node===v&&c.edge===f.edges.at(-1)&&c.mass!==a.head&&
				c.line!==a.line&&lines.get(c.line).gaps&&!c.indirect)
			if(hits.length!==1)continue
			const [c]=hits,owners=f.edges.map(i=>edges.get(i).filter(k=>!rows.has(k)))
			// A distinct connector, then a chain of overlapping shaft fragments.
			const split=owners.findIndex((ids,i)=>i&&ids.includes(c.line))
			if(split<=0||owners[0].length!==1||[a.line,c.line].includes(owners[0][0]))continue
			if(!owners.slice(0,split).every(ids=>ids.includes(owners[0][0])))continue
			const shaft=owners.slice(split)
			const carried=shaft.every((ids,i)=>ids.includes(c.line)||ids.some(k=>
				route[split+i-1]?.lineIds.includes(k)&&route[split+i+1]?.lineIds.includes(k)))
			if(!carried)continue
			if(path.slice(1).some(i=>g.nodes[i].masses.length)||new Set(path).size!==path.length)continue
			const mass=g.masses.find(m=>m.id===c.mass)
			if(notes.some((n,i)=>n.head===c.mass&&n.type==='mass'&&(used.has(i)||flags.some(t=>t.note===i))))continue
			pending.push({c,f,mass,path,split,v})
		}
		for(const {c,f,mass,path,split,v} of pending){
			if(pending.some(t=>t.f!==f&&(t.c.mass===c.mass||t.f.note===f.note)))continue
			const j=notes.length
			notes.push({type:'mass',head:c.mass,x:mass.x,y:mass.y,line:c.line,start:v,tip:path[split],edges:f.edges.slice(split).reverse()})
			active.push({notes:[f.note,j],edges:f.edges.slice(0,split),contact:c})
			used.add(f.note)
			used.add(j)
			removed.add(f)
			alternate.push({reason:'second-anchor',flag:f})
		}
	}
	// The same head-to-head walk can have several internal cut points.
	const groups=new Map()
	for(const p of active){
		let [a,b]=p.notes.map(i=>notes[i]),middle=p.edges
		if(a.head>b.head){
			;[a,b]=[b,a]
			middle=[...middle].reverse()
		}
		const key=JSON.stringify([a.head,a.line,b.head,b.line,...a.edges,...middle,...[...b.edges].reverse()])
		if(!groups.has(key))groups.set(key,[])
		groups.get(key).push(p)
	}
	const kept=[]
	for(const group of groups.values()){
		const cores=group.filter(p=>group.every(q=>p.edges.every(e=>q.edges.includes(e))))
		if(cores.length!==1){kept.push(...group);continue}
		kept.push(cores[0])
		for(const p of group)if(p!==cores[0])alternate.push({reason:'same-walk',pair:p})
	}
	const rest=flags.filter(f=>!removed.has(f))
	const anchored=new Set([...kept.flatMap(p=>p.notes),...rest.map(f=>f.note)])
	const index=new Map(),out=[]
	const faces=new Map(res.graph.faces.map(f=>[f.id,f.boundary.edges]))
	const cuts=new Set(alternate.flatMap(a=>a.pair?.notes||[]))
	const contacts=new Set(raw.contacts.map(c=>c.node))
	const isolated=n=>[n.start,n.tip].every(v=>res.graph.nodes[v].degree===1)&&
		n.edges.every(i=>[g.edges[i].a,g.edges[i].b].every(v=>g.nodes[v].degree===1))
	for(const [i,n] of notes.entries()){
		if(n.type==='loop'&&notes.some(q=>q.type==='loop'&&q.line===n.line&&q.edges.join()===n.edges.join()&&
			faces.get(q.head).length<faces.get(n.head).length&&faces.get(q.head).every(e=>faces.get(n.head).includes(e)))){
			alternate.push({reason:'nested-boundary',note:i})
			continue
		}
		if(n.type==='mass'&&!anchored.has(i)&&notes.some((q,j)=>q.type===n.type&&q.head===n.head&&q.line===n.line&&
			((cuts.has(i)&&anchored.has(j))||(isolated(n)&&!isolated(q)&&(anchored.has(j)||contacts.has(q.start)))))){
			alternate.push({reason:'shared-anchor',note:i})
			continue
		}
		index.set(i,out.length)
		const neighbor=n.type==='loop'&&adjacentLoop(res,rows,im,n,edges)
		if(neighbor){
			alternate.push({reason:'crossing-face',note:i})
			out.push({...n,head:neighbor.id,x:neighbor.x,y:neighbor.y})
		}else out.push(n)
	}
	return {...raw,notes:out,pairs:kept.map(p=>({...p,notes:p.notes.map(i=>index.get(i))})),
		flags:rest.map(f=>({...f,note:index.get(f.note)})),routeAlternatives:alternate,sourceNotes:alternate.length?notes:undefined}
}
module.exports={detect}
