'use strict'
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const walk=(item,edges)=>[...new Set(item.lineIds.flatMap(i=>edges.get(i)))]
const touches=(e,v)=>e.a===v||e.b===v
const incident=(b,s)=>s.beams.includes(b.id)&&b.stems.includes(s.id)

// A stem free endpoint and the end of one existing beam share a vertex.
// Never attach via a staff edge, a second stem, or the head endpoint.
function terminals({g,r,edges,rows,isolated},im){
	const out=[]
	for(const s of isolated){
		if(!s.freePoint||!s.headPoint||!s.heads.length)continue
		if(s.heads.some(i=>r.heads.find(h=>h.id===i)?.hollow!==false))continue
		if(r.signals.some(t=>t.stems?.includes(s.id)&&/ambigu|contradic|punte-deschisă/.test(t.kind)))continue
		const at=pt=>v=>g.nodes[v].x===pt[0]&&g.nodes[v].y===pt[1]
		const sites=[...new Set(walk(s,edges).flatMap(ends))].filter(at(s.freePoint))
		if(sites.length!==1)continue
		const [v]=sites
		const bs=r.beams.filter(b=>walk(b,edges).some(e=>touches(e,v)))
		if(bs.length!==1)continue
		const [b]=bs,es=walk(b,edges),contact=es.filter(e=>touches(e,v))
		if(b.stems.length<2||contact.length!==1||es.flatMap(ends).some(at(s.headPoint)))continue
		if(contact[0].lineIds.some(i=>rows.has(i)))continue
		if(r.stems.some(t=>t!==s&&t.lineIds.some(i=>contact[0].lineIds.includes(i))))continue
		const groups=r.beamGroups.filter(a=>a.some(i=>b.stems.includes(i)))
		if(groups.length!==1||!b.stems.every(i=>groups[0].includes(i)))continue
		if(!b.stems.every(i=>r.stems.some(t=>t.id===i&&t.staff===s.staff&&incident(b,t))))continue
		if(!supported(es,g.nodes,im))continue
		out.push({stem:s.id,beam:b.id,node:v,edge:contact[0].id})
	}
	return out.filter(p=>!out.some(q=>p!==q&&q.node===p.node))
}

// Verify that the former warning concerns a now closed set of contacts.
// A different group's mere proximity never supplies a missing link.
function closure({g,r,edges},im,signal){
	if(signal.kind!=='punte-deschisă'||!signal.near?.length||!signal.stems?.length)return
	const groups=r.beamGroups.filter(a=>signal.stems.some(i=>a.includes(i)))
	if(groups.length!==1)return
	const [group]=groups
	if(![...signal.stems,...signal.near].every(i=>group.includes(i)))return
	if(!group.every(i=>signal.stems.includes(i)||signal.near.includes(i)))return
	const bars=r.beams.filter(b=>b.stems.some(i=>group.includes(i)))
	if(bars.length!==1)return
	const [b]=bars,es=walk(b,edges)
	if(!supported(es,g.nodes,im)||!b.stems.every(i=>group.includes(i)))return
	const vertices=new Set(es.flatMap(ends)),contacts=[]
	for(const s of r.stems){
		const member=group.includes(s.id)
		if(!member&&walk(s,edges).some(e=>ends(e).some(i=>vertices.has(i))))return
		if(!member)continue
		if(!incident(b,s))return
		const shared=es.filter(e=>s.lineIds.some(i=>e.lineIds.includes(i)))
		if(!shared.length)return
		contacts.push({stem:s.id,edges:shared.map(e=>e.id)})
	}
	if(contacts.length!==group.length)return
	const used=new Set()
	for(const c of contacts){
		for(const id of c.edges){
			if(used.has(id))return
			used.add(id)
		}
	}
	return {beam:b.id,contacts}
}
module.exports={terminals,closure}
