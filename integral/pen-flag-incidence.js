'use strict'
const {primitives}=require('./pen-motifs')
const {supported,sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
const vertices=es=>new Set(es.flatMap(e=>[e.a,e.b]))
function connected(es,start){
	const seen=new Set([start])
	for(const j of seen)for(const e of es)if(e.a===j||e.b===j)seen.add(e.a+e.b-j)
	return es.every(e=>seen.has(e.a)&&seen.has(e.b))
}
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const shafts=new Map(),byLine=new Map()
	for(const e of g.edges)for(const k of edges.get(e.id)){
		if(!byLine.has(k))byLine.set(k,[])
		byLine.get(k).push(e)
	}
	for(const s of r.stems)shafts.set(s.id,[...new Set(s.lineIds.flatMap(k=>byLine.get(k)||[]))])
	const point=p=>p&&only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
	const flags=r.signals.filter(t=>t.kind==='steag-ambiguu')
	for(const t of flags){
		const s=r.stems.find(s=>s.id===only(t.stems))
		if(!s?.heads.length||!t.items?.length||flags.some(q=>q!==t&&q.stems.includes(s.id)))continue
		const tip=point(s.freePoint),head=point(s.headPoint)
		if(!tip||!head||tip===head)continue
		const strokes=t.items.map(i=>r.unexplained.find(u=>i.kind==='trăsătură'&&i.kind===u.kind&&u.id===i.id))
		if(strokes.some(u=>!u?.edges.length))continue
		const flag=[...new Set(strokes.flatMap(u=>u.edges))].map(i=>g.edges[i])
		const shaft=shafts.get(s.id),nodes=vertices(shaft),contacts=[...vertices(flag)].filter(j=>nodes.has(j))
		const roots=[head,tip].map(n=>at.get(n.id).filter(e=>shaft.includes(e)))
		if(roots.some(a=>!a.length))continue
		const proof=[...flag,...roots.flat()]
		const masses=[]
		let reason,beam
		if(only(contacts)===head.id&&connected(flag,head.id)&&!flag.some(e=>shaft.includes(e))){
			if(!supported([...flag,...roots[0]],g.nodes,im)||!supported(roots[1],g.nodes,im))continue
			reason='head'
		}else{
			const group=only(r.beams.filter(b=>!b.open&&b.stems.length>1&&b.stems.includes(s.id)&&s.beams.includes(b.id)&&b.edges?.length))
			if(!group)continue
			const span=group.edges.map(i=>g.edges[i]),vs=vertices(span)
			if(!connected(span,span[0].a))continue
			const joints=group.stems.map(id=>{
				const ns=vertices((shafts.get(id)||[]).filter(e=>!span.includes(e)))
				const direct=[...ns].filter(j=>vs.has(j))
				if(direct.length)return only(direct)
				const n=point(r.stems.find(z=>z.id===id)?.freePoint)
				if(!n||!ns.has(n.id))return
				const mass=only(n.masses.filter(k=>[...vs].some(j=>g.nodes[j].masses.includes(k))))
				if(mass===undefined)return
				masses.push(mass)
				return n.id
			})
			if(joints.includes(undefined)||new Set(joints).size!==joints.length)continue
			for(const [i,j] of joints.entries())proof.push(...at.get(j).filter(e=>!span.includes(e)&&shafts.get(group.stems[i]).includes(e)))
			proof.push(...span)
			const root=joints[group.stems.indexOf(s.id)]
			const child=only(r.beams.filter(b=>only(b.stems)===s.id&&s.beams.includes(b.id)&&b.edges?.length&&
				b.edges.length===flag.length&&flag.every(e=>b.edges.includes(e.id))))
			if(child&&contacts.length===1&&contacts[0]!==root&&connected(flag,contacts[0])){
				const link=shaft.filter(e=>!flag.includes(e))
				if(!connected(link,root)||!vertices(link).has(contacts[0]))continue
				proof.push(...link)
				reason='secondary'
			}else if(root===tip.id&&connected(flag,root)&&span.some(e=>flag.includes(e)&&(e.a===root||e.b===root))&&
				flag.filter(e=>e.a===root||e.b===root).every(e=>span.includes(e)||shaft.includes(e))){
				reason='span'
			}else continue
			const patches=masses.map(k=>({a:root,b:root,points:pixels(g.masses[k])}))
			if(!continuous([...proof.map(sampled),...patches],g.nodes,im))continue
			beam=group.id
		}
		out.push({stem:s.id,reason,masses,...(beam===undefined?{}:{beam}),edges:[...new Set(proof.map(e=>e.id))]})
	}
	return out
}
function apply({relations:r},p){
	const s=r.stems.find(q=>q.id===p.stem)
	const index=r.signals.findIndex(q=>q.kind==='steag-ambiguu'&&q.stems.includes(s.id))
	const prior={signal:r.signals[index],alternatives:s.alternatives}
	r.signals[index]={kind:'incidență-revizuită',source:'pen-flag-incidence',stems:[s.id],proof:p,prior,hypothesis:true}
	s.alternatives=(s.alternatives||[]).filter(q=>q.source!=='steag')
}
module.exports={candidates,apply}
