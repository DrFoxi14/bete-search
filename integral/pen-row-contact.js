'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const owns=(ids,lines)=>ids.some(i=>lines.includes(i))
function candidates({res,relations:r},im){
	const {at,edges}=primitives(res),g=res.graph,out=[]
	const tips=new Map()
	for(const n of g.nodes){
		const key=[n.x,n.y].join()
		tips.set(key,tips.has(key)?null:n.id)
	}
	for(const b of r.beams){
		if(b.stems.length!==2||!b.lineIds?.length||b.optionalRung!=null||b.multiplicity||b.parent!=null)continue
		const pair=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(pair.some(s=>!s?.heads.length||s.beams.length!==1||s.beams[0]!==b.id||s.beamCount!==1||s.alternatives?.length))continue
		if(pair[0].staff!==pair[1].staff||r.openBeamContacts?.some(t=>t.beam===b.id)||r.signals.some(t=>t.source==='pen-beam-splice'&&t.family.includes(b.id)))continue
		for(const s of pair){
			const peer=pair.find(t=>t!==s)
			const start=tips.get(s.freePoint?.join()),end=tips.get(peer?.freePoint?.join())
			if(start==null||end==null||start===end)continue
			const has=(e,ls)=>owns(edges.get(e.id),ls)
			const incident=at.get(start)||[]
			if(incident.some(e=>has(e,b.lineIds))||!at.get(end)?.some(e=>has(e,b.lineIds)))continue
			for(const row of r.staves.find(t=>t.id===s.staff).rows){
				if(!incident.some(e=>has(e,row.lineIds))||owns(row.lineIds,b.lineIds))continue
				// Follow only the two carriers, never traversing an unrelated row edge.
				const path=[],seen=new Set()
				let v=end
				while(!seen.has(v)&&v!==start){
					seen.add(v)
					const next=at.get(v).filter(e=>e!==path.at(-1)&&(has(e,b.lineIds)||(path.length&&has(e,s.lineIds))))
					if(next.length!==1)break
					path.push(next[0])
					v=next[0].a+next[0].b-v
				}
				if(v!==start||!path.some(e=>has(e,b.lineIds)&&has(e,row.lineIds))||!supported(path,g.nodes,im))continue
				out.push({beam:b.id,stem:s.id,peer:peer.id,start,end,row:row.lineIds,path:path.map(e=>e.id)})
			}
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.beam===q.beam))
}
function apply({relations:r},proof){
	const s=r.stems.find(t=>t.id===proof.stem),b=r.beams.find(t=>t.id===proof.beam)
	b.optionalContact=proof.stem
	s.alternatives??=[]
	s.alternatives.push({source:'pen-row-contact',beamCount:0})
	r.signals.push({source:'pen-row-contact',kind:'contact-pe-portativ-ambiguu',hypothesis:true,stems:[s.id],proof})
}
module.exports={candidates,apply}
