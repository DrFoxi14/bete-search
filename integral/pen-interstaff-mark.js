'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=j=>at.get(j)||[]
	const on=(e,ids)=>edges.get(e.id).some(i=>ids.includes(i))
	for(const s of r.stems){
		const b=r.beams.find(b=>b.id===only(s.beams)&&b.stems.includes(s.id))
		const h=r.heads.find(h=>h.id===only(s.heads)&&only(h.stems)===s.id)
		if(!h?.hollow||!b||b.stems.length<3||!b.lineIds?.length||!s.lineIds?.length)continue
		const peers=r.stems.filter(t=>b.stems.includes(t.id)&&t!==s)
		if(peers.length!==b.stems.length-1||peers.some(t=>t.staff===s.staff||t.staff!==peers[0].staff||!t.heads.length))continue
		const claims=r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id))
		if(!claims.some(t=>t.kind==='contradicție-umplere')||claims.some(t=>only(t.stems)!==s.id||
			!['grindă-din-punte','contradicție-umplere'].includes(t.kind)))continue
		if(r.links.accidentalHead.some(t=>t.head===h.id))continue
		const rail=g.edges.filter(e=>on(e,b.lineIds))
		if(!rail.length||!supported(rail,g.nodes,im))continue
		const anchors=new Set(rail.flatMap(e=>[e.a,e.b]))
		if(!peers.every(t=>[...anchors].some(j=>arms(j).some(e=>!rail.includes(e)&&on(e,t.lineIds||[])))))continue
		const shaft=g.edges.filter(e=>on(e,s.lineIds))
		if(!shaft.length)continue
		const nodes=new Set([shaft[0].a]),component=new Set()
		for(const j of nodes)for(const e of arms(j)){
			nodes.add(e.a)
			nodes.add(e.b)
			component.add(e)
		}
		if(shaft.some(e=>!component.has(e))||[...nodes].some(j=>anchors.has(j)||g.nodes[j].masses.length))continue
		const cycles=component.size-nodes.size+1
		if(cycles<2||!supported([...component],g.nodes,im))continue
		out.push({beam:b.id,stem:s.id,head:h.id,cycles,edges:[...component,...rail].map(e=>e.id)})
	}
	return out.filter(p=>!out.some(q=>p!==q&&q.edges.some(k=>p.edges.includes(k))))
}
function apply({relations:r},p){
	const stem=r.stems.find(t=>t.id===p.stem),head=r.heads.find(t=>t.id===p.head),beam=r.beams.find(t=>t.id===p.beam)
	const signals=r.signals.filter(t=>t.stems?.includes(stem.id)||t.heads?.includes(head.id))
	const headStem=r.links.headStem.filter(t=>t.stemId===stem.id||t.headId===head.id)
	const beamStem=r.links.beamStem.filter(t=>t.stemId===stem.id)
	const groups=r.beamGroups.filter(t=>t.includes(stem.id))
	const prior=structuredClone({stem,head,beam,signals,headStem,beamStem,groups})
	r.heads=r.heads.filter(t=>t!==head)
	r.stems=r.stems.filter(t=>t!==stem)
	r.links.headStem=r.links.headStem.filter(t=>!headStem.includes(t))
	r.links.beamStem=r.links.beamStem.filter(t=>!beamStem.includes(t))
	beam.stems=beam.stems.filter(i=>i!==stem.id)
	r.beamGroups=r.beamGroups.map(t=>t.filter(i=>i!==stem.id)).filter(t=>t.length)
	r.signals=r.signals.filter(t=>!signals.includes(t))
	r.signals.push({source:'pen-interstaff-mark',kind:'semn-neatribuit',hypothesis:true,prior,proof:p,heads:[],stems:[]})
}
module.exports={candidates,apply}
