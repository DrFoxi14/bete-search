'use strict'
const {extend}=require('./fill-chords')
// Under the beam hypothesis all attached ordinary heads must be full.
// Missing chord members and competing flags still prevent duration claims.
function exteriorReadings(ctx,im,base){
	const result=extend(ctx,im,base),{r}=ctx
	const records=[]
	for(const t of r.signals.filter(t=>t.kind==='grindă-ambiguă'&&t.proof?.shafts)){
		const group=result.groups.find(g=>g.members.includes(t.stems[0]))
		if(!group||group.events.length)throw Error('Missing rhythm block')
		const stems=t.stems.map(i=>r.stems.find(s=>s.id===i))
		const beams=t.beams.map(i=>r.beams.find(b=>b.id===i))
		const parts=[]
		for(const s of stems){
			const incident=beams.filter(b=>b.stems.includes(s.id))
			if(!incident.length||incident.length!==s.beams.length||!incident.every(b=>s.beams.includes(b.id)&&
				r.links.beamStem.some(q=>q.stemId===s.id&&q.beamId===b.id)))break
			const heads=r.heads.filter(h=>s.heads.includes(h.id))
			if(!heads.length||heads.length!==s.heads.length||heads.some(h=>h.stems.length!==1||h.stems[0]!==s.id||
				!r.links.headStem.some(q=>q.headId===h.id&&q.stemId===s.id)))break
			parts.push({stem:s.id,heads:s.heads,beams:incident.map(b=>b.id),requiresFull:heads.filter(h=>h.hollow!==false).map(h=>h.id)})
		}
		if(parts.length===stems.length)records.push({status:'conditional',assumption:'beamed-chords',parts,
			fill:'plin',duration:null,issues:group.issues})
	}
	return {...result,exterior:records}
}
module.exports={exteriorReadings}
