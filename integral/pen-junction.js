'use strict'
const {detect:base}=require('./pen-route')
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const other=(e,v)=>e.a+e.b-v
const prefix=(a,b)=>a.every((x,i)=>x===b[i])
function refine(res,staff,im,raw){
	const g=res.graph,{at,edges}=primitives(res)
	const rows=new Set(staff.flatMap(t=>t.rows.flatMap(r=>r.lineIds)))
	const free=e=>edges.get(e.id).filter(k=>!rows.has(k))
	const paired=new Set(raw.pairs.flatMap(p=>p.notes))
	function crossing(v,incoming){
		const arms=at.get(v)||[]
		if(arms.length!==4||new Set(arms).size!==4||g.nodes[v].masses.length)return
		const row=g.nodes[v].through.filter(pair=>pair.every(k=>k!==incoming)&&
			g.edges[pair[0]].lineIds.some(l=>rows.has(l)&&g.edges[pair[1]].lineIds.includes(l)))
		if(row.length===1)return arms.find(e=>e.id!==incoming&&!row[0].includes(e.id))
		const rest=arms.filter(e=>e.id!==incoming)
		const options=rest.filter(e=>{
			const [a,b]=rest.filter(q=>q!==e)
			return !free(a).length&&!free(b).length&&a.lineIds.some(k=>rows.has(k)&&b.lineIds.includes(k))
		})
		if(options.length===1)return options[0]
		const continuation=options.filter(e=>{
			const arms=at.get(other(e,v))
			return arms.length===2&&arms.some(q=>q!==e&&free(q).some(k=>free(g.edges[incoming]).includes(k)))
		})
		if(continuation.length===1)return continuation[0]
	}
	const notes=raw.notes.map((n,i)=>{
		if(n.type!=='mass')return n
		let v=n.tip
		const path=n.edges.map(i=>g.edges[i]),seen=new Set(path.flatMap(e=>[e.a,e.b]))
		let e=crossing(v,path.at(-1).id)
		if(!e&&!paired.has(i)&&!raw.flags.some(f=>f.note===i)&&at.get(v).length===2){
			const q=at.get(v).find(t=>t!==path.at(-1))
			if(q&&crossing(other(q,v),q.id))e=q
		}
		while(e){
			v=other(e,v)
			if(seen.has(v)||g.nodes[v].masses.length)return n
			seen.add(v)
			path.push(e)
			const arms=at.get(v)
			const q=arms.length===2?arms.find(t=>t!==e):null
			e=q&&(!free(e).length||(!paired.has(i)&&!raw.flags.some(f=>f.note===i)&&crossing(other(q,v),q.id))||free(e).some(k=>free(q).includes(k)))?q:crossing(v,e.id)
		}
		if(v===n.tip||!supported(path,g.nodes,im))return n
		return {...n,tip:v,edges:path.map(e=>e.id)}
	})
	const adjusted=raw.pairs.map(p=>{
		const [a,b]=p.notes
		const left=notes[a].edges.slice(raw.notes[a].edges.length),right=notes[b].edges.slice(raw.notes[b].edges.length)
		if(left.length+right.length===p.edges.length&&notes[a].tip===notes[b].tip){
			const tip=notes[a].tip
			const cuts=[a,b].filter(j=>{
				const n=notes[j],id=n.edges.at(-1),v=other(g.edges[id],tip)
				return n.edges.length>raw.notes[j].edges.length&&
					!g.nodes[v].through.some(pair=>pair.includes(id)&&pair.includes(n.edges.at(-2)))
			})
			if(cuts.length===1&&prefix(left,p.edges)&&prefix(right,[...p.edges].reverse())){
				const j=cuts[0],id=notes[j].edges.at(-1)
				notes[j]={...notes[j],tip:other(g.edges[id],tip),edges:notes[j].edges.slice(0,-1)}
				return {...p,edges:[id]}
			}
		}
		if(!prefix(left,p.edges)||!prefix(right,[...p.edges].reverse())||left.length+right.length>=p.edges.length)return
		return {...p,edges:p.edges.slice(left.length,p.edges.length-right.length)}
	})
	if(adjusted.includes(undefined)){
		for(const i of paired)notes[i]=raw.notes[i]
		adjusted.splice(0,adjusted.length,...raw.pairs)
	}
	const occupied=new Set([...notes.flatMap(n=>n.edges),...raw.pairs.flatMap(p=>p.edges),...raw.flags.flatMap(f=>f.edges)])
	const {enclosed}=require('./fill-ink')
	const faces=new Map()
	for(const f of g.faces)if(!f.boundary.edges.some(k=>{
		const e=g.edges[k]
		return g.nodes[e.a].masses.length||g.nodes[e.b].masses.length
	}))for(const id of f.boundary.edges){
		if(!faces.has(id))faces.set(id,[])
		faces.get(id).push(f)
	}
	for(const node of g.nodes){
		if(node.degree!==1||node.masses.length||notes.some(n=>n.tip===node.id))continue
		let v=node.id,e=at.get(v)[0]
		if(free(e).length!==1)continue
		const [line]=free(e),path=[],seen=new Set([v])
		while(e&&!occupied.has(e.id)&&free(e).includes(line)){
			const w=other(e,v)
			if(seen.has(w)||g.nodes[w].masses.length)break
			seen.add(w)
			path.push(e)
			const through=g.nodes[w].through.find(p=>p.includes(e.id))
			const next=through&&g.edges[through.find(k=>k!==e.id)]
			if(path.length>1&&next&&free(next).includes(line)){
				const loops=(faces.get(next.id)||[]).filter(f=>
					!f.boundary.edges.some(k=>path.includes(g.edges[k]))&&
					f.boundary.edges.some(k=>free(g.edges[k]).some(l=>l!==line))&&enclosed(f,im))
				if(loops.length===1&&supported(path,g.nodes,im)){
					let f=loops[0]
					const end=other(next,w),tail=g.nodes[end].through.find(p=>p.includes(next.id))
					const onward=tail&&tail.find(k=>k!==next.id)
					const adjacent=(faces.get(onward)||[]).filter(q=>q!==f&&
						q.boundary.edges.some(k=>f.boundary.edges.includes(k))&&
						!q.boundary.edges.includes(next.id)&&enclosed(q,im))
					if(adjacent.length===1&&free(g.edges[onward]).includes(line)&&supported([...path,next],g.nodes,im)){
						f=adjacent[0]
						path.push(next)
					}
					notes.push({type:'loop',head:f.id,x:f.x,y:f.y,line,start:f===loops[0]?w:end,tip:node.id,edges:path.map(t=>t.id).reverse()})
					break
				}
			}
			v=w
			e=crossing(v,e.id)
		}
	}
	const candidates=[]
	for(const [i,a] of notes.entries())for(const e of at.get(a.tip)||[]){
		if(paired.has(i)||a.type!=='mass'||!free(e).length||a.edges.includes(e.id)||e.a===e.b)continue
		const w=other(e,a.tip)
		for(const [j,b] of notes.entries()){
			if(j<=i||paired.has(j)||b.type!=='mass'||a.head===b.head)continue
			if(b.edges.includes(e.id)||a.edges.some(k=>b.edges.includes(k)))continue
			const path=[e]
			if(b.tip!==w){
				const links=(at.get(w)||[]).filter(q=>q!==e&&other(q,w)===b.tip&&free(q).some(k=>free(e).includes(k)))
				if(links.length!==1||g.nodes[w].masses.length||[...a.edges,...b.edges].includes(links[0].id))continue
				path.push(links[0])
			}
			if(!supported(path,g.nodes,im))continue
			candidates.push({notes:[i,j],edges:path.map(t=>t.id)})
		}
	}
	const preferred=candidates.filter(p=>!candidates.some(q=>q.edges.length<p.edges.length&&q.edges.every(k=>p.edges.includes(k))&&
		p.notes.every(i=>q.notes.some(j=>notes[i].head===notes[j].head&&notes[i].start===notes[j].start))))
	const anchors=new Set([...paired,...preferred.flatMap(p=>p.notes)])
	const pairs=adjusted.slice(),flags=[],out=[],index=new Map()
	for(const [i,n] of notes.entries()){
		if(n.type==='loop'&&!paired.has(i)&&preferred.some(p=>p.edges.some(k=>n.edges.includes(k))))continue
		if(!anchors.has(i)&&[...anchors].some(j=>{
			const q=notes[j]
			return q.start===n.start&&q.head===n.head&&q.type===n.type&&q.line===n.line&&
				(prefix(q.edges,n.edges)||prefix(n.edges,q.edges))
		}))continue
		const rowArm=g.nodes[n.tip].through.some(pair=>pair.includes(n.edges.at(-1))&&pair.some(k=>k!==n.edges.at(-1)&&!free(g.edges[k]).length))
		if(rowArm&&!paired.has(i)&&notes.some(q=>q!==n&&q.head===n.head&&q.type===n.type&&q.line===n.line&&q.edges.length>n.edges.length&&q.edges.includes(n.edges.at(-1))===false&&q.edges.some(k=>[g.edges[k].a,g.edges[k].b].includes(n.tip))))continue
		const j=out.findIndex(q=>q.start===n.start&&q.head===n.head&&q.type===n.type&&q.edges.join()===n.edges.join())
		index.set(i,j<0?out.push(n)-1:j)
	}
	for(const p of preferred){
		if(!p.notes.every(i=>index.has(i)))continue
		if(!pairs.some(q=>q.edges[0]===p.edges[0]&&q.notes.every(i=>p.notes.some(j=>index.get(i)===index.get(j)))))pairs.push(p)
	}
	for(const f of raw.flags){
		if(!index.has(f.note))continue
		const n=notes[f.note],extra=n.edges.slice(raw.notes[f.note].edges.length)
		if(!prefix(extra,f.edges))continue
		const tail=f.edges.slice(extra.length)
		if(!tail.length||pairs.some(p=>p.notes.some(i=>index.get(i)===index.get(f.note))))continue
		if(!flags.some(q=>q.note===index.get(f.note)&&q.edges.join()===tail.join()))flags.push({...f,note:index.get(f.note),edges:tail})
	}
	return {notes:out,pairs:pairs.map(p=>({...p,notes:p.notes.map(i=>index.get(i))})),flags}
}
function detect(res,staff,im){
	return refine(res,staff,im,base(res,staff,im))
}
module.exports={detect,refine}
