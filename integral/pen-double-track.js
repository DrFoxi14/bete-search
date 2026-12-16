'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {separates}=require('./pen-flag-fork')
const only=a=>a.length===1?a[0]:undefined
const end=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const used=new Set([...r.beams,...r.stems,...r.barlines,...r.symbols].flatMap(t=>t.lineIds||[]))
	for(const t of r.staves)for(const row of t.rows)for(const k of row.lineIds)used.add(k)
	const tip=s=>only(g.nodes.filter(n=>n.x===s.freePoint?.[0]&&n.y===s.freePoint?.[1]))
	const shaft=(v,s)=>only(at.get(v).filter(e=>edges.get(e.id).some(k=>s.lineIds.includes(k))))
	// Follow each rail away from the lens, switching neither primitive
	// nor continuation at a junction. Stop at the first ink mass.
	function trace(v,prev,line){
		const seen=new Set(),walk=[]
		while(!seen.has(v)){
			seen.add(v)
			const pair=only(g.nodes[v].through.filter(t=>t.includes(prev.id)))
			const e=only(at.get(v).filter(e=>e!==prev&&edges.get(e.id).includes(line)&&
				(pair?pair.includes(e.id):g.nodes[v].degree===2)))
			if(!e)return
			v=end(e,v)
			walk.push(e)
			if(g.nodes[v].masses.length)return {mass:only(g.nodes[v].masses),walk}
			prev=e
		}
	}
	for(const b of r.beams){
		if(b.stems.length!==2||b.lineIds.length||b.multiplicity)continue
		const pair=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(!pair.every(s=>s&&only(s.beams)===b.id&&s.beamCount===1&&s.heads.length===1&&tip(s)))continue
		for(const a of pair){
			const z=pair.find(t=>t!==a)
			if(!z)continue
			const v=tip(a).id,w=tip(z).id
			const near=shaft(v,a),far=shaft(w,z)
			if(!near||!far||v===w)continue
			for(const j of new Set(at.get(v).map(e=>end(e,v)))){
				if([v,w].includes(j))continue
				const arcs=at.get(v).filter(e=>end(e,v)===j)
				const tail=only(at.get(j).filter(e=>end(e,j)===w))
				if(arcs.length!==2||!tail)continue
				const lines=arcs.map(e=>only(edges.get(e.id).filter(k=>!used.has(k))))
				if(lines.includes(undefined)||lines[0]===lines[1])continue
				const paths=arcs.map((e,i)=>trace(v,e,lines[i]))
				if(!paths[0]||paths[0].mass===undefined||paths[0].mass!==paths[1]?.mass)continue
				const m=g.masses[paths[0].mass]
				const head=only(r.heads.filter(h=>h.x===m.x&&h.y===m.y))
				if(!head||head.stems.length!==1||r.links.accidentalHead?.some(t=>t.headId===head.id)||
					r.symbols.some(t=>t.heads?.includes(head.id)))continue
				const pivot=r.stems.find(s=>s.id===head.stems[0])
				if(!pivot||pivot.heads.length!==2||pivot.beams.length||pivot.beamCount)continue
				const root=only(m.nodes.flatMap(i=>at.get(i)||[]).filter(e=>edges.get(e.id).some(k=>pivot.lineIds.includes(k))&&
					m.nodes.includes(e.a)!==m.nodes.includes(e.b)))
				const contacts=lines.map((k,i)=>only(m.nodes.flatMap(n=>(at.get(n)||[]).filter(e=>
					!m.nodes.includes(end(e,n))&&edges.get(e.id).includes(k)&&!paths[i].walk.includes(e)).map(e=>({e,node:end(e,n)})))))
				if(!contacts.every(Boolean))continue
				const [l,h]=contacts.map(t=>t.node)
				const join=only(at.get(l).filter(e=>end(e,l)===h))
				if(!join||!root)continue
				const outer=only(r.stems.filter(s=>!s.beams.length&&!s.beamCount&&s.heads.length===1&&
					s.lineIds.some(k=>edges.get(join.id).includes(k))&&[l,h].includes(tip(s)?.id)))
				if(!outer||![outer,pivot,z].every(t=>t.staff===a.staff))continue
				const inside=g.edges.filter(e=>m.nodes.includes(e.a)&&m.nodes.includes(e.b)&&
					edges.get(e.id).some(k=>pivot.lineIds.includes(k)))
				const terminal=only(inside.flatMap(e=>[e.a,e.b]).filter(i=>g.nodes[i].degree===1))
				if(terminal===undefined)continue
				const proof=[near,far,tail,...inside,...arcs,...paths.flatMap(t=>t.walk),root,join,...contacts.map(t=>t.e)]
				const pixels=m.runs.flatMap(([y,x,z])=>Array.from({length:z-x+1},(_,i)=>[x+i,y]))
				const nodes=g.nodes.slice()
				nodes[v]={pixels:[...nodes[v].pixels,...pixels]}
				if(!supported(proof,nodes,im))continue
				const paper=separates(arcs,g,im)
				if(!paper)continue
				out.push({beam:b.id,stems:[outer.id,pivot.id,a.id,z.id],mass:m.id,head:head.id,terminal,lines,paper,
					edges:proof.map(e=>e.id),routes:arcs.map((e,i)=>[contacts[i].e.id,...paths[i].walk.map(t=>t.id).reverse(),e.id,tail.id])})
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stems.some(i=>q.stems.includes(i))||p.lines.some(i=>q.lines.includes(i)))))
}

function apply({res,relations:r},p){
	const ss=p.stems.map(i=>r.stems.find(s=>s.id===i))
	const original=r.beams.find(b=>b.id===p.beam)
	const heads=r.heads.filter(h=>ss.some(s=>s.heads.includes(h.id)))
	const links=r.links.headStem.filter(t=>t.stemId===ss[1].id)
	const signals=r.signals.filter(t=>t.heads?.includes(p.head))
	const prior=structuredClone({stems:ss,heads,links,signals,beam:original,
		beamLinks:r.links.beamStem.filter(t=>t.beamId===original.id)})
	r.heads=r.heads.filter(h=>h.id!==p.head)
	r.links.headStem=r.links.headStem.filter(t=>t.headId!==p.head)
	r.signals=r.signals.filter(t=>!signals.includes(t))
	const pivot=ss[1],n=res.graph.nodes[p.terminal]
	pivot.heads=pivot.heads.filter(i=>i!==p.head)
	pivot.freePoint=[n.x,n.y]
	delete pivot.dir
	r.links.headStem=r.links.headStem.map(t=>t.stemId===pivot.id?
		{stemId:pivot.id,headId:t.headId,hypothesis:true,contact:'mass'}:t)
	const ids=[original.id,Math.max(...r.beams.map(b=>b.id))+1]
	r.links.beamStem=r.links.beamStem.filter(t=>t.beamId!==original.id)
	const group=p.stems.slice()
	r.beamGroups=r.beamGroups.filter(a=>a.length!==original.stems.length||!original.stems.every(i=>a.includes(i)))
	r.beamGroups.push(group)
	for(const [j,line] of p.lines.entries()){
		const seg=res.lines.find(t=>t.id===line).seg
		const beam={id:ids[j],kind:'linie',lineId:line,lineIds:[line],edges:p.routes[j],stems:group,
			x1:seg.x1,y1:seg.y1,x2:seg.x2,y2:seg.y2,hypothesis:true}
		if(j===0)r.beams[r.beams.indexOf(original)]=beam
		else r.beams.push(beam)
		for(const s of ss)r.links.beamStem.push({stemId:s.id,beamId:beam.id,contact:s===pivot?'mass':'joint',hypothesis:true})
	}
	for(const s of ss){
		s.beams=ids
		s.beamCount=2
		s.alternatives=[...s.alternatives,{source:'pen-double-track',beamCount:1}]
		s.hypothesis=true
	}
	for(const h of heads)if(h.id!==p.head)h.duration=null
	r.signals.push({kind:'grindă-ambiguă',source:'pen-double-track',stems:group,heads:ss.flatMap(s=>s.heads),
		proof:p,prior,hypothesis:true,readings:['două grinzi','o grindă','grupul anterior cu acord']})
}
module.exports={candidates,apply}
