'use strict'
const {supported}=require('./anchor-cycle')
const only=items=>items.length===1?items[0]:undefined
const end=(p,q)=>p[0]===q[0]&&p[1]===q[1]

// A witness for contact, never a distance tolerance. Failure leaves
// participation open, even when the bridge signal mentions the stem.
function contact(point,path,im){
	for(const edge of path)for(const p of edge.points){
		if(supported([{a:0,b:0,points:[point,p]}],[{pixels:[]}],im))return {edge:edge.id,points:[point,p]}
	}
}
function contains(f,h,byEdge){
	if(f.boundary.edges.length!==2)return false
	const [a,b]=f.boundary.edges.map(i=>byEdge.get(i))
	if(a.a===a.b||![b.a,b.b].includes(a.a)||![b.a,b.b].includes(a.b))return false
	const polygon=a.points.concat(a.b===b.a?b.points:[...b.points].reverse())
	let odd=false,prev=polygon.at(-1)
	for(const [x,y] of polygon){
		const [u,v]=prev
		if((v>h.y)!==(y>h.y)&&h.x<x+(h.y-y)*(u-x)/(v-y))odd=!odd
		prev=[x,y]
	}
	return odd
}
function proposals({res,relations:r},m,im){
	const g=res.graph,byEdge=new Map(g.edges.map(e=>[e.id,e]))
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(row=>row.lineIds)))
	const claimed=new Set([...r.beams,...r.stems,...r.barlines,...r.symbols].flatMap(o=>o.lineIds||[]))
	const out=[]
	for(const pair of m.pairs){
		const ns=pair.notes.map(i=>m.notes[i])
		const path=pair.edges.map(i=>byEdge.get(i))
		if(!path.length||!supported(path,g.nodes,im))continue
		const line=only(path[0].lineIds.filter(id=>!rows.has(id)&&!claimed.has(id)&&path.every(e=>e.lineIds.includes(id))))
		if(line===undefined)continue
		const outer=ns.map(n=>only(r.stems.filter(s=>s.lineIds.includes(n.line))))
		if(!outer.every(Boolean)||outer[0]===outer[1])continue
		const heads=ns.map((n,i)=>only(r.heads.filter(h=>outer[i].heads.includes(h.id)&&h.hollow===false&&h.x===n.x&&h.y===n.y)))
		if(!heads.every(Boolean)||heads[0]===heads[1])continue
		const bridge=only(r.signals.filter(t=>t.kind==='punte-deschisă'&&outer.every(s=>[...t.stems,...(t.near||[])].includes(s.id))))
		if(!bridge)continue
		const all=r.stems.filter(s=>bridge.stems.includes(s.id)||outer.includes(s))
		if(all.some(s=>s.staff!==outer[0].staff||s.beams.length||r.beamGroups.some(a=>a.includes(s.id))))continue
		if(!bridge.stems.every(i=>all.some(s=>s.id===i)))continue
		const tips=ns.map(n=>[g.nodes[n.tip].x,g.nodes[n.tip].y])
		const ports=[],open=[]
		for(const s of all){
			const i=outer.indexOf(s)
			if(i<0&&!s.heads.every(id=>r.heads.some(h=>h.id===id&&h.hollow===false)))break
			if(i>=0&&![s.headPoint,s.freePoint].some(q=>q&&end(q,tips[i])))break
			const incident=i<0?path:path.filter(e=>e.a===ns[i].tip||e.b===ns[i].tip)
			if(i>=0&&incident.length!==1)break
			const witness=contact(i<0?s.freePoint:tips[i],incident,im)
			if(witness)ports.push({stem:s.id,witness})
			else open.push(s.id)
		}
		if(ports.length+open.length!==all.length||!outer.every(s=>ports.some(p=>p.stem===s.id)))continue
		const conflicts=outer.flatMap((s,i)=>s.heads.filter(id=>id!==heads[i].id).map(id=>({id,i})))
		if(conflicts.length>1)continue
		let loop
		if(conflicts.length){
			const [{id,i}]=conflicts,h=r.heads.find(h=>h.id===id)
			if(!h?.hollow||h.stems.length!==1||h.stems[0]!==outer[i].id||r.links.accidentalHead.some(t=>t.headId===id))continue
			const face=only(g.faces.filter(f=>contains(f,h,byEdge)))
			if(!face||!face.boundary.edges.some(k=>pair.edges.includes(k))||
				!face.boundary.edges.every(k=>byEdge.get(k).lineIds.some(j=>rows.has(j))))continue
			loop={id,face:face.id,stem:outer[i].id}
		}
		out.push({line,edges:pair.edges,ports,open,loop,tips,outer:outer.map(s=>s.id),anchors:heads.map(h=>h.id)})
	}
	return out.filter(p=>!out.some(q=>p!==q&&(q.line===p.line||q.ports.some(t=>p.ports.some(u=>u.stem===t.stem)))))
}
function apply(r,p){
	const id=Math.max(-1,...r.beams.map(b=>b.id))+1
	const stems=p.ports.map(t=>t.stem),[[x1,y1],[x2,y2]]=p.tips
	const prior={heads:[],stems:[],links:[]}
	const remove=p.loop?.id
	for(const s of r.stems.filter(s=>stems.includes(s.id))){
		prior.stems.push(structuredClone(s))
		const i=p.outer.indexOf(s.id)
		if(i>=0&&s.headPoint&&end(s.headPoint,p.tips[i])){
			;[s.headPoint,s.freePoint]=[s.freePoint,s.headPoint]
			delete s.dir
		}
		s.heads=s.heads.filter(j=>j!==remove)
		s.hypothesis=true
		s.beams=[id]
		s.beamCount=1
		r.links.beamStem.push({stemId:s.id,beamId:id,contact:'joint',hypothesis:true})
	}
	for(const h of r.heads.filter(h=>h.stems.some(i=>stems.includes(i)||p.open.includes(i)))){
		prior.heads.push(structuredClone(h))
		h.duration=null
		h.hypothesis=true
	}
	r.heads=r.heads.filter(h=>h.id!==remove)
	prior.links=r.links.headStem.filter(t=>stems.includes(t.stemId))
	r.links.headStem=r.links.headStem.filter(t=>t.headId!==remove).map(t=>stems.includes(t.stemId)?
		{headId:t.headId,stemId:t.stemId,hypothesis:true,contact:'branch'}:t)
	r.beams.push({id,lineId:p.line,lineIds:[p.line],edges:p.edges,x1,y1,x2,y2,stems,open:true,hypothesis:true})
	r.beamGroups.push(stems)
	r.signals.push({kind:'grindă-ambiguă',stems:[...stems,...p.open],proof:p,prior,hypothesis:true,
		note:'Traseu între tije. Contactele fără martor continuu rămân deschise, iar lectura anterioară se păstrează separat.'})
}
module.exports={proposals,apply}
