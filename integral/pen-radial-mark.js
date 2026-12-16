'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	for(const s of r.stems){
		if(s.beams.length||s.beamCount||!s.lineIds?.length||s.alternatives?.length)continue
		const h=r.heads.find(h=>h.id===only(s.heads)&&only(h.stems)===s.id)
		if(!h||h.hollow||r.links.accidentalHead?.some(t=>t.head===h.id))continue
		if(r.signals.some(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id)))continue
		const m=only(g.masses.filter(m=>m.x===h.x&&m.y===h.y))
		if(!m||m.holes||!only(m.through))continue
		const incident=[...new Set(m.nodes.flatMap(arms))]
		const inside=incident.filter(e=>m.nodes.includes(e.a)&&m.nodes.includes(e.b))
		const rays=incident.filter(e=>!inside.includes(e))
		const shaft=rays.filter(e=>edges.get(e.id).some(i=>s.lineIds.includes(i)))
		if(shaft.length!==2||!shaft.every(e=>m.through[0].includes(e.id)))continue
		const ends=rays.map(e=>g.nodes[m.nodes.includes(e.a)?e.b:e.a])
		if(ends.some(n=>n.masses.length||arms(n.id).length!==1))continue
		const ledger=r.unexplained.filter(t=>t.ledgerHeads?.includes(h.id))
		if(!ledger.length||!ledger.every(t=>only(t.ledgerHeads)===h.id&&t.class==='linie-suplimentară'&&
			t.edges.every(k=>incident.includes(g.edges[k])&&!shaft.includes(g.edges[k]))))continue
		const links=new Set(ledger.flatMap(t=>t.edges))
		if(!inside.length||!inside.every(e=>links.has(e.id))||!rays.some(e=>links.has(e.id)))continue
		if(!incident.every(e=>supported([e],g.nodes,im)))continue
		out.push({head:h.id,stem:s.id,mass:m.id,edges:incident.map(e=>e.id),ledger:ledger.map(t=>t.id)})
	}
	return out
}
function apply({relations:r},p){
	const head=r.heads.find(h=>h.id===p.head),stem=r.stems.find(s=>s.id===p.stem)
	const contacts=r.links.headStem.filter(t=>t.stemId===p.stem||t.headId===p.head)
	const strokes=r.unexplained.filter(t=>t.touches?.heads?.includes(p.head)||t.touches?.stems?.includes(p.stem)||t.stemContacts?.some(z=>z.stem===p.stem)||t.ledgerHeads?.includes(p.head))
	const prior=structuredClone({head,stem,contacts,strokes})
	for(const t of strokes){
		if(t.ledgerHeads?.includes(p.head)){
			delete t.ledgerHeads
			delete t.class
		}
		if(t.touches?.heads)t.touches.heads=t.touches.heads.filter(i=>i!==p.head)
		if(t.touches?.stems)t.touches.stems=t.touches.stems.filter(i=>i!==p.stem)
		if(t.stemContacts)t.stemContacts=t.stemContacts.filter(c=>c.stem!==p.stem)
	}
	r.links.headStem=r.links.headStem.filter(t=>!contacts.includes(t))
	r.heads=r.heads.filter(t=>t!==head)
	r.stems=r.stems.filter(t=>t!==stem)
	r.signals.push({source:'pen-radial-mark',kind:'semn-neatribuit',hypothesis:true,prior,proof:p,heads:[],stems:[]})
}
module.exports={candidates,apply}
