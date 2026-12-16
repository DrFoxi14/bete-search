'use strict'
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const pixels=m=>m.runs.flatMap(([y,l,z])=>Array.from({length:z-l+1},(_,i)=>[l+i,y]))
const {evidence}=require('./beam-lanes')

// Two fragments on the same carrier meet the same ink region at
// different ports. Only one port is a candidate head end.
function masses(ctx,im){
	const {g,r}=ctx,{ink}=evidence(ctx,im)
	const out=[]
	for(const t of r.signals){
		if(t.kind!=='cap-prin-gol'||t.stems.length!==1||t.heads.length!==1)continue
		const [head]=t.heads,[stem]=t.stems,s=r.stems.find(q=>q.id===stem)
		if(!s?.headPoint||s.heads.length!==1||s.heads[0]!==head)continue
		const h=r.heads.find(q=>q.id===head)
		if(h?.stems.length!==1||h.stems[0]!==stem||r.links.accidentalHead.some(q=>q.headId===head))continue
		const links=r.links.headStem.filter(q=>q.headId===head||q.stemId===stem)
		if(links.length!==1||links[0].headId!==head||links[0].stemId!==stem)continue
		const port=pt=>g.nodes.filter(n=>pt&&n.x===pt[0]&&n.y===pt[1])
		const roots=port(s.headPoint)
		if(roots.length!==1||roots[0].masses.length!==1)continue
		const root=roots[0].id,[mass]=roots[0].masses,m=g.masses[mass]
		const u=r.unexplained.find(q=>q.kind==='masă'&&q.id===mass)
		if(!u||u.class||u.touches.heads.length||u.touches.beams.length||u.touches.barlines.length)continue
		if(r.symbols.some(q=>q.mass===mass||q.masses?.includes(mass)))continue
		if(r.signals.some(q=>q.items?.some(i=>i.kind===u.kind&&i.id===mass)))continue
		const heads=u.stemContacts.filter(c=>c.at==='cap'),tips=u.stemContacts.filter(c=>c.at==='liber')
		if(heads.length!==1||heads[0].stem!==stem||tips.length!==1)continue
		const peer=r.stems.find(q=>q.id===tips[0].stem)
		if(!peer||peer===s||peer.staff!==s.staff||peer.beams.length||!peer.heads.length)continue
		if(u.touches.stems.some(i=>i!==stem&&i!==peer.id))continue
		const ports=port(peer.freePoint)
		if(ports.length!==1||ports[0].id===root||!ports[0].masses.includes(mass))continue
		const lines=s.lineIds.filter(i=>peer.lineIds.includes(i))
		if(lines.length!==1)continue
		const shaft=ink(lines[0])
		if(![root,ports[0].id].every(i=>m.nodes.includes(i)&&shaft.some(e=>e.a===i||e.b===i)))continue
		const region={a:root,b:ports[0].id,points:pixels(m)}
		if(!region.points.length||!continuous([...shaft.map(sampled),region],g.nodes,im))continue
		const inside=q=>m.runs.some(([y,l,z])=>Math.round(q.y)===y&&l<=Math.round(q.x)&&Math.round(q.x)<=z)
		if(r.heads.some(inside))continue
		out.push({stem,head,root,mass,peer:peer.id,port:ports[0].id,shaft:shaft.map(e=>e.id).sort((a,b)=>a-b)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(q.mass===p.mass||q.head===p.head))).sort((a,b)=>a.stem-b.stem)
}
module.exports={masses,pixels}
