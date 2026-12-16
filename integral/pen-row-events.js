'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const other=(e,v)=>e.a+e.b-v
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[],node=(e,j)=>g.nodes[other(e,j)]
	const on=(row,e)=>edges.get(e.id).some(k=>row.lineIds.includes(k))
	const leaf=n=>n.degree===1&&!n.masses.length
	const free=new Set(r.unexplained.filter(t=>t.kind==='trăsătură'&&!t.class&&t.assignedStem==null).flatMap(t=>t.edges))
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).map(i=>i.kind+i.id)))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const mark=(st,proof,parts,extra)=>{
		const ids=parts.map(e=>e.id)
		const records=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges.some(i=>ids.includes(i)))
		if(!ids.every(k=>free.has(k))||records.some(t=>used.has(t.kind+t.id)||t.edges.some(i=>!ids.includes(i)))||
			r.symbols.some(t=>t.edges?.some(i=>ids.includes(i)))||!supported(proof,g.nodes,im))return
		const us=proof.flatMap(e=>[U(g.nodes[e.a]),U(g.nodes[e.b])])
		if(extra.mass!=null)us.push(U(g.masses[extra.mass]))
		if(r.barlines.some(b=>b.staves.includes(st.id)&&Math.min(...us)<=b.U&&b.U<=Math.max(...us)))return
		out.push({staff:st.id,edges:ids,proof:proof.map(e=>e.id),strokes:records.map(t=>t.id),...extra})
	}
	for(const st of r.staves)for(const row of st.rows){
		const side=p=>Math.sign(V(p)-row.a-row.b*U(p))
		for(const j of g.nodes.filter(n=>n.degree===3&&!n.masses.length)){
			const pair=only(j.through)
			if(!pair)continue
			const fork=arms(j.id).filter(e=>pair.includes(e.id))
			const trunk=only(arms(j.id).filter(e=>!pair.includes(e.id)))
			if(!trunk||!fork.every(e=>leaf(node(e,j.id)))||on(row,trunk))continue
			const a=node(trunk,j.id)
			if(a.degree!==3)continue
			const link=only(arms(a.id).filter(e=>on(row,e)&&a.through.some(p=>p.includes(e.id)&&p.includes(trunk.id))))
			if(!link)continue
			const b=node(link,a.id)
			if(b.degree!==3)continue
			const tail=only(arms(b.id).filter(e=>!on(row,e)&&b.through.some(p=>p.includes(e.id)&&p.includes(link.id))))
			if(!tail||![a,b].every(n=>arms(n.id).filter(e=>on(row,e)).length===2))continue
			const end=node(tail,b.id)
			const cross=only(end.through.filter(p=>st.rows.some(t=>t!==row&&p.every(k=>on(t,g.edges[k])))))
			if(!cross||side(j)*side(end)!==-1)continue
			const tips=arms(end.id).filter(e=>e!==tail&&!cross.includes(e.id))
			if(!tips.length||!tips.every(e=>leaf(node(e,end.id))))continue
			const path=[...fork,trunk,link,tail,...tips]
			mark(st,path,path,{kind:'rest'})
		}
		for(const j of g.nodes.filter(n=>n.degree===4&&!n.masses.length)){
			const ends=arms(j.id).filter(e=>leaf(node(e,j.id)))
			if(ends.length!==2)continue
			const line=only(edges.get(ends[0].id).filter(k=>edges.get(ends[1].id).includes(k)&&!row.lineIds.includes(k)))
			if(line==null||[...r.stems,...r.beams,...r.barlines].some(t=>t.lineIds.includes(line)))continue
			const links=arms(j.id).filter(e=>!ends.includes(e))
			if(!links.every(e=>on(row,e)))continue
			for(const link of links){
				const a=node(link,j.id)
				if(a.degree!==3)continue
				const first=only(arms(a.id).filter(e=>!on(row,e)&&leaf(node(e,a.id))))
				const bridge=only(arms(a.id).filter(e=>e!==link&&on(row,e)&&a.through.some(p=>p.includes(link.id)&&p.includes(e.id))))
				if(!first||!bridge||!edges.get(first.id).some(k=>edges.get(bridge.id).includes(k)))continue
				const b=node(bridge,a.id)
				if(b.degree!==3||!b.through.some(p=>p.includes(bridge.id)&&p.every(k=>on(row,g.edges[k]))))continue
				const arm=only(arms(b.id).filter(e=>!on(row,e)))
				if(!arm)continue
				const bend=node(arm,b.id)
				if(bend.degree!==2||bend.masses.length)continue
				const back=only(arms(bend.id).filter(e=>e!==arm))
				const start=node(back,bend.id),inner=node(first,a.id)
				if(!leaf(start)||side(inner)*side(start)!==-1||!(U(j)<U(a)&&U(a)<U(b)&&U(start)<U(a)))continue
				const base=only(ends.filter(e=>side(node(e,j.id))===side(inner)))
				const tip=only(ends.filter(e=>side(node(e,j.id))===side(start)))
				if(!base||!tip)continue
				const toward=p=>side(inner)*V(p)
				const mass=only(r.unexplained.filter(t=>t.kind==='masă'&&!used.has(t.kind+t.id)&&t.staves.includes(st.id))
					.map(t=>g.masses[t.id]).filter(m=>!m.holes&&m.through.length&&toward(m)>toward(node(base,j.id))&&U(m)<U(j)&&
						!r.heads.some(h=>h.staff===st.id&&U(m)<=U(h)&&U(h)<=U(b))&&
						!r.symbols.some(t=>t.masses?.includes(m.id))&&pixels(m).every(([x,y])=>im.v[y*im.width+x])))
				if(!mass)continue
				mark(st,[base,tip,link,first,bridge,arm,back],[base,tip,first,arm,back],{kind:'note',mass:mass.id,line,
					headPoint:node(base,j.id).id,freePoint:node(tip,j.id).id})
			}
		}
	}
	return out.filter(p=>out.every(t=>p===t||!p.edges.some(i=>t.edges.includes(i))&&(p.mass==null||p.mass!==t.mass)))
}
module.exports={candidates}
function apply({res,relations:r},p){
	const next=items=>1+Math.max(-1,...items.map(t=>t.id))
	const source='pen-row-events',staff=p.staff,shared={source,hypothesis:true}
	if(p.kind==='rest'){
		const id=next(r.symbols)
		r.symbols.push({...shared,id,staff,kind:'pauză-optime',edges:p.edges,masses:[],strokes:p.strokes,duration:null})
		r.signals.push({...shared,kind:'atribuire-ambiguă',symbol:id,heads:[],stems:[],proof:p})
		return
	}
	const g=res.graph,m=g.masses[p.mass],base=g.nodes[p.headPoint],tip=g.nodes[p.freePoint]
	const head=next(r.heads),stem=next(r.stems),heads=[head],stems=[stem]
	r.heads.push({...shared,id:head,mass:m.id,x:m.x,y:m.y,staff,stems,size:[0,0],hollow:false,pos:null,duration:null,alternatives:[]})
	r.stems.push({...shared,id:stem,staff,heads,lineId:p.line,lineIds:[p.line],beams:[],beamCount:0,alternatives:[],
		x1:tip.x,y1:tip.y,x2:base.x,y2:base.y,headPoint:[base.x,base.y],freePoint:[tip.x,tip.y]})
	r.links.headStem.push({stemId:stem,headId:head,contact:'gap',hypothesis:true})
	r.signals.push({...shared,kind:'ancoră-ambiguă',heads,stems,proof:p})
	for(const flags of [1,2]){
		const ids=flags===1?p.edges.slice(3):[p.edges[2]]
		const items=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges.some(i=>ids.includes(i))).map(t=>({kind:t.kind,id:t.id}))
		r.signals.push({...shared,kind:'steag-ambiguu',heads,stems,flags,items,readings:['fără steag','1 steag','2 steaguri']})
	}
}
module.exports.apply=apply
