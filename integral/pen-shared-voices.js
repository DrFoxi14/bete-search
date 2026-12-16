'use strict'
const {gap}=require('./pen-bridge')
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const same=(a,b)=>a.length===b.length&&a.every(i=>b.includes(i))&&new Set(a).size===a.length
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	const stems=new Map(r.stems.map(s=>[s.id,s])),heads=new Map(r.heads.map(h=>[h.id,h]))
	for(const a of r.beams){
		if(a.stems.length<2||new Set(a.stems).size!==a.stems.length)continue
		const first=a.stems.map(i=>stems.get(i))
		if(!first.every(s=>s&&only(s.beams)===a.id&&s.heads.length===1))continue
		const hs=first.map(s=>heads.get(s.heads[0]))
		if(new Set(hs).size!==hs.length||!hs.every((h,i)=>h&&h.stems.length===2&&h.stems.includes(first[i].id)))continue
		const second=hs.map((h,i)=>stems.get(h.stems.find(id=>id!==first[i].id)))
		if(!second.every((s,i)=>s&&only(s.heads)===hs[i].id&&s.beams.length<=1))continue
		if(![...first,...second].every(s=>r.links.headStem.some(t=>t.stemId===s.id&&t.headId===s.heads[0])))continue
		const other=only([...new Set(second.flatMap(s=>s.beams))])
		const b=r.beams.find(b=>b.id===other)
		if(!b||a===b||!same(b.stems,second.filter(s=>s.beams.length).map(s=>s.id)))continue
		const missing=second.filter(s=>!s.beams.length)
		if(missing.length>1||!missing.length&&b.id<a.id)continue
		const pairs=hs.map((h,i)=>({head:h.id,stems:[first[i].id,second[i].id],u:U([h.x,h.y])})).sort((x,y)=>x.u-y.u)
		if(!pairs.every((t,i)=>Number.isFinite(t.u)&&(!i||t.u>pairs[i-1].u)))continue
		const group={beams:[a.id,b.id],pairs}
		if(missing.length){
			const s=missing[0]
			if(!s.freePoint||s.beamCount||![pairs[0],pairs.at(-1)].some(t=>t.stems.includes(s.id)))continue
			if(!r.signals.some(t=>t.kind==='punte-deschisă'&&same(t.stems,second.map(t=>t.id))))continue
			if(r.openBeamContacts?.some(t=>t.beam===b.id||t.contacts.some(q=>q.stem===s.id)))continue
			const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
			if(tip?.degree!==1)continue
			const shaft=only(at.get(tip.id))
			if(!shaft||!edges.get(shaft.id).some(k=>s.lineIds.includes(k))||!supported([shaft],g.nodes,im))continue
			const path=g.edges.filter(e=>edges.get(e.id).some(k=>b.lineIds.includes(k)))
			if(!path.length||!supported(path,g.nodes,im))continue
			const side=pairs[0].stems.includes(s.id)?-1:1
			const inside=second.filter(t=>t!==s)
			const leaf=only([...new Set(path.flatMap(e=>[e.a,e.b]))].map(i=>g.nodes[i]).filter(n=>n.degree===1&&
				inside.every(t=>t.freePoint&&side*(U([n.x,n.y])-U(t.freePoint))>0)))
			if(!leaf)continue
			const hole=gap(s.freePoint,[leaf.x,leaf.y],im)
			if(!hole)continue
			group.detached={beam:b.id,stem:s.id,tip:tip.id,leaf:leaf.id,hole,edges:[shaft.id,...path.map(e=>e.id)]}
		}
		out.push(group)
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.beams.some(i=>p.beams.includes(i))))
}
function apply({relations:r},p){
	const prior=[]
	for(const {head} of p.pairs){
		const h=r.heads.find(t=>t.id===head)
		prior.push([h.id,h.duration??null])
		h.duration=null
	}
	if(p.detached){
		const {beam,stem}=p.detached
		;(r.openBeamContacts??=[]).push({beam,contacts:[{stem,proof:p.detached}]})
	}
	r.signals.push({kind:'voci-cu-capete-comune',source:'pen-shared-voices',stems:p.pairs.flatMap(t=>t.stems),
		heads:p.pairs.map(t=>t.head),proof:p,prior,hypothesis:true})
}
module.exports={candidates,apply}
